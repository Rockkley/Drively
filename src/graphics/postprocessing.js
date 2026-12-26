window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

  // Lightweight single-pass FXAA shader (smooths jagged lines on wires, guardrails, car edges inside EffectComposer)
  const FXAAShader = {
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      varying vec2 vUv;

      void main() {
        vec2 invRes = 1.0 / max(uResolution, vec2(1.0));
        vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * invRes).rgb;
        vec3 rgbNE = texture2D(tDiffuse, vUv + vec2( 1.0, -1.0) * invRes).rgb;
        vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0,  1.0) * invRes).rgb;
        vec3 rgbSE = texture2D(tDiffuse, vUv + vec2( 1.0,  1.0) * invRes).rgb;
        vec3 rgbM  = texture2D(tDiffuse, vUv).rgb;

        const vec3 luma = vec3(0.299, 0.587, 0.114);
        float lumaNW = dot(rgbNW, luma);
        float lumaNE = dot(rgbNE, luma);
        float lumaSW = dot(rgbSW, luma);
        float lumaSE = dot(rgbSE, luma);
        float lumaM  = dot(rgbM,  luma);

        float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
        float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));

        vec2 dir;
        dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
        dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = min(vec2(8.0), max(vec2(-8.0), dir * rcpDirMin)) * invRes;

        vec3 rgbA = 0.5 * (
          texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
          texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tDiffuse, vUv + dir * -0.5).rgb +
          texture2D(tDiffuse, vUv + dir *  0.5).rgb
        );

        float lumaB = dot(rgbB, luma);
        vec3 outCol = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
        gl_FragColor = vec4(outCol, 1.0);
      }
    `
  };

  // SweetFX / ReShade-inspired GLSL Shader Pass with ACESFilmic tone mapping, sRGB gamma,
  // biome-aware LUT tinting, vignette, chromatic aberration & speed-reactive radial motion blur!
  const SweetFXShader = {
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uContrast: { value: 1.07 },
      uSaturation: { value: 1.08 },
      uVibrance: { value: 0.14 },
      uSharpen: { value: 0.22 },
      uVignette: { value: 0.22 },
      uChroma: { value: 0.001 },
      uLift: { value: 0.0 },
      uGain: { value: 1.02 },
      uExposure: { value: 1.04 },
      uMotionBlur: { value: 0.0 },
      uNitro: { value: 0.0 },
      uColorGradeEnabled: { value: 1.0 },
      uCelShading: { value: 0.0 },
      uPixelArt: { value: 0.0 },
      uGrain: { value: 0.0 },
      uTime: { value: 0.0 },
      uPresetTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
      uLutTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uResolution;
      uniform float uContrast;
      uniform float uSaturation;
      uniform float uVibrance;
      uniform float uSharpen;
      uniform float uVignette;
      uniform float uChroma;
      uniform float uLift;
      uniform float uGain;
      uniform float uExposure;
      uniform float uMotionBlur;
      uniform float uNitro;
      uniform float uColorGradeEnabled;
      uniform float uCelShading;
      uniform float uPixelArt;
      uniform float uGrain;
      uniform float uTime;
      uniform vec3 uPresetTint;
      uniform vec3 uLutTint;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 pUv = vUv;
        if (uPixelArt > 0.5) {
          float aspect = max(0.5, uResolution.x / max(1.0, uResolution.y));
          vec2 grid = vec2(380.0, floor(380.0 / aspect));
          pUv = (floor(vUv * grid) + 0.5) / grid;
        }
        vec2 center = pUv - 0.5;
        float dist = length(center);

        // Chromatic Aberration near screen edges (boosted dynamically during Nitro!)
        float nitroEdge = uNitro * smoothstep(0.18, 0.82, dist);
        float effChroma = uChroma * uColorGradeEnabled + nitroEdge * 0.011;
        vec2 caOffset = center * effChroma * (0.4 + dist * 2.0);
        vec3 col;
        if (effChroma > 0.0001) {
          col.r = texture2D(tDiffuse, clamp(pUv + caOffset, 0.0, 1.0)).r;
          col.g = texture2D(tDiffuse, pUv).g;
          col.b = texture2D(tDiffuse, clamp(pUv - caOffset, 0.0, 1.0)).b;
        } else {
          col = texture2D(tDiffuse, pUv).rgb;
        }

        // Combined speed-reactive radial edge Motion Blur + explosive Nitro Zoom Blur
        float totalBlur = max(uMotionBlur * 0.55, uNitro * 1.35);
        if (totalBlur > 0.004 && dist > 0.08) {
          vec2 zoomPivot = pUv - vec2(0.5, 0.53);
          float mbStrength = totalBlur * smoothstep(0.10, 0.76, dist);
          vec2 dir = zoomPivot * mbStrength * 0.072;
          vec3 acc = col * 0.26;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 0.22, 0.0, 1.0)).rgb * 0.18;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 0.48, 0.0, 1.0)).rgb * 0.16;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 0.78, 0.0, 1.0)).rgb * 0.14;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 1.12, 0.0, 1.0)).rgb * 0.12;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 1.50, 0.0, 1.0)).rgb * 0.08;
          acc += texture2D(tDiffuse, clamp(pUv - dir * 1.92, 0.0, 1.0)).rgb * 0.06;
          col = acc;
        }

        // Crisp 5-tap LumaSharpen in linear space
        if (uSharpen > 0.001 && uColorGradeEnabled > 0.5) {
          vec2 px = 1.0 / max(uResolution, vec2(1.0));
          vec3 blur = (
            texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb +
            texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb +
            texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb +
            texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb
          ) * 0.25;
          float lumaSharp = dot(col - blur, vec3(0.299, 0.587, 0.114));
          col = max(vec3(0.0), col + vec3(clamp(lumaSharp * uSharpen * 1.4, -0.07, 0.07)));
        }

        // Apply Lift / Gain & ACES tone mapping BEFORE gamma conversion
        if (uColorGradeEnabled > 0.5) {
          col = max(vec3(0.0), col * uGain + uLift);
        }
        col = acesFilm(col * uExposure);

        // Exact Linear -> sRGB transfer curve for Three.js r180 parity
        vec3 sLo = col * 12.92;
        vec3 sHi = 1.055 * pow(max(col, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
        col = mix(sLo, sHi, step(vec3(0.0031308), col));

        // Biome LUT tint + Contrast + Vibrance/Saturation + Vignette
        if (uColorGradeEnabled > 0.5) {
          col *= uLutTint * uPresetTint;
          col = (col - 0.5) * uContrast + 0.5;
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = maxC - minC;
          float vibFactor = 1.0 + (uVibrance * (1.0 - sign(uVibrance) * sat));
          col = mix(vec3(luma), col, vibFactor * uSaturation);

          float vig = smoothstep(0.98, 0.35, dist * (1.0 + uVignette * 0.55));
          col *= mix(1.0, vig, uVignette);
        }

        // Balanced Soft-Toon shading (gentle stepped highlights + subtle soft contours, no harsh crushed blacks!)
        if (uCelShading > 0.5) {
          vec2 px = 1.0 / max(uResolution, vec2(1.0));
          vec3 lumaW = vec3(0.299, 0.587, 0.114);
          float cL = dot(col, lumaW);
          float n1 = dot(pow(acesFilm(texture2D(tDiffuse, pUv + vec2(px.x, 0.0)).rgb * 1.04), vec3(1.0 / 2.2)), lumaW);
          float n2 = dot(pow(acesFilm(texture2D(tDiffuse, pUv - vec2(px.x, 0.0)).rgb * 1.04), vec3(1.0 / 2.2)), lumaW);
          float n3 = dot(pow(acesFilm(texture2D(tDiffuse, pUv + vec2(0.0, px.y)).rgb * 1.04), vec3(1.0 / 2.2)), lumaW);
          float n4 = dot(pow(acesFilm(texture2D(tDiffuse, pUv - vec2(0.0, px.y)).rgb * 1.04), vec3(1.0 / 2.2)), lumaW);
          float edge = abs(n1 - n2) + abs(n3 - n4);
          float ink = smoothstep(0.22, 0.44, edge) * 0.36;

          float band = floor(cL * 8.0 + 0.5) / 8.0;
          float smoothBand = mix(cL, band, 0.42);
          float ratio = smoothBand / max(cL, 0.02);
          col = clamp(col * ratio, 0.0, 1.0);
          float cl = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(cl), col, 1.16);
          col = mix(col, col * 0.38, ink);
        }

        // Subtle CRT retro scanlines + warm palette quantization for OutRun / PS1 vibe
        if (uPixelArt > 0.5) {
          col = floor(col * 14.0 + 0.5) / 14.0;
          float scan = 0.94 + 0.06 * sin(vUv.y * uResolution.y * 1.45);
          col *= scan;
        }

        // Subtle film grain (Driver 2 / Driver 3 cinematic patina)
        if (uGrain > 0.001) {
          float g = fract(sin(dot(vUv * vec2(1280.0, 720.0) + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
          col += (g - 0.5) * uGrain;
        }

        // Racing-game Nitro FX: radial wind/energy speed lines + cool-cyan edge pulse + tunnel vignette
        if (uNitro > 0.005) {
          vec2 nC = vUv - vec2(0.5, 0.53);
          float nR = length(nC);
          float ang = atan(nC.y, nC.x);
          // Layered high-frequency radial streaks driven by time
          float s1 = pow(max(0.0, sin(ang * 38.0 + uTime * 3.0) * sin(ang * 19.0 - uTime * 7.5)), 6.0);
          float s2 = pow(max(0.0, sin(ang * 64.0 - uTime * 11.0 + sin(ang * 9.0) * 1.8)), 8.0);
          float radialMask = smoothstep(0.30, 0.76, nR);
          float streakPulse = 0.65 + 0.35 * sin(uTime * 28.0 + ang * 7.0);
          float lines = (s1 * 0.65 + s2 * 0.9) * radialMask * streakPulse * uNitro;
          col += vec3(0.55, 0.85, 1.0) * lines * 0.42;
          // Subtle cyan-white peripheral adrenaline glow & darkened extreme corners
          float rimVig = smoothstep(0.42, 0.88, nR);
          col = mix(col, col * vec3(0.84, 0.94, 1.06) + vec3(0.02, 0.08, 0.14), rimVig * uNitro * 0.38);
          col *= 1.0 - smoothstep(0.56, 1.02, nR) * uNitro * 0.24;
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `
  };

  function createPipeline(renderer, scene, camera) {
    let composer = null;
    let bloomPass = null;
    let gradePass = null;
    let fxaaPass = null;

    if (THREE.EffectComposer && THREE.RenderPass && THREE.ShaderPass) {
      const _isW2 = renderer.capabilities && renderer.capabilities.isWebGL2;
      const _rt = new THREE.WebGLRenderTarget(
        Math.max(1, window.innerWidth),
        Math.max(1, window.innerHeight),
        {
          type: _isW2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
          format: THREE.RGBAFormat,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: true,
          stencilBuffer: false
        }
      );
      composer = new THREE.EffectComposer(renderer, _rt);
      composer.addPass(new THREE.RenderPass(scene, camera));

      if (THREE.UnrealBloomPass) {
        const w = Math.max(1, Math.floor(window.innerWidth * 0.5));
        const h = Math.max(1, Math.floor(window.innerHeight * 0.5));
        bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.42, 0.86);
        composer.addPass(bloomPass);
      }

      gradePass = new THREE.ShaderPass(SweetFXShader);
      composer.addPass(gradePass);

      fxaaPass = new THREE.ShaderPass(FXAAShader);
      composer.addPass(fxaaPass);
    }

    function applyPreset(presetName) {
      if (!gradePass) return;
      const p = C.SHADER_PRESETS[presetName] || C.SHADER_PRESETS.off;
      gradePass.uniforms.uContrast.value = p.contrast;
      gradePass.uniforms.uSaturation.value = p.saturation;
      gradePass.uniforms.uVibrance.value = p.vibrance;
      gradePass.uniforms.uSharpen.value = p.sharpen;
      gradePass.uniforms.uVignette.value = p.vignette;
      gradePass.uniforms.uChroma.value = p.chroma;
      gradePass.uniforms.uLift.value = p.lift;
      gradePass.uniforms.uGain.value = p.gain;
      gradePass.uniforms.uGrain.value = p.grain || 0.0;
      const t = p.tint || [1.0, 1.0, 1.0];
      gradePass.uniforms.uPresetTint.value.set(t[0], t[1], t[2]);
      if (bloomPass && typeof p.bloom === 'number') {
        bloomPass.strength = p.bloom;
      }
      // Always keep gradePass enabled inside composer so sRGB gamma + ACES tone mapping run!
      gradePass.enabled = true;
    }

    function setFeatures(gfx) {
      if (fxaaPass) fxaaPass.enabled = !!gfx.fxaa;
      if (gradePass) {
        gradePass.uniforms.uColorGradeEnabled.value = gfx.colorGrading ? 1.0 : 0.0;
        gradePass.uniforms.uCelShading.value = gfx.celShading ? 1.0 : 0.0;
        gradePass.uniforms.uPixelArt.value = gfx.pixelArt ? 1.0 : 0.0;
      }
    }

    function resize(w, h, pixelRatio) {
      if (!composer) return;
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      if (bloomPass) {
        bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
      if (gradePass) {
        gradePass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
      }
      if (fxaaPass) {
        fxaaPass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
      }
    }

    const st = window.CityDrive.state;
    applyPreset(st.shaderPreset || 'natural');
    setFeatures(st.gfx || {});

    return { composer, bloomPass, gradePass, fxaaPass, applyPreset, setFeatures, resize };
  }

  window.CityDrive.postprocessing = { createPipeline };
})();
