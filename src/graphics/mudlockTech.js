window.CityDrive = window.CityDrive || {};

/**
 * Mudlock-63 Rendering & Optimization Architecture for Three.js r180:
 * 1. bake(group) — per-material static BufferGeometry merger to slash draw calls
 * 2. createSkyDome() — procedural atmospheric Rayleigh/Mie sky dome with animated FBM clouds
 * 3. createPlanarReflection() — HalfFloat WebGLRenderTarget mirror with oblique near-plane clipping
 * 4. createContactShadowSystem() — dynamic occlusion contact patches under chassis + all wheels
 * 5. createPassScheduler() — staggered shadow & planar-reflection pass scheduler
 */
(function () {
  'use strict';

  // ==================== 1. GEOMETRY BAKE MERGER ====================
  function mergeBufferGeometriesSimple(geos) {
    if (!geos || geos.length === 0) return null;
    if (geos.length === 1) return geos[0];

    let totalVerts = 0;
    let totalIndices = 0;
    let hasUV = true;
    let hasNormal = true;

    for (let i = 0; i < geos.length; i++) {
      const g = geos[i];
      const pos = g.attributes.position;
      if (!pos) continue;
      totalVerts += pos.count;
      if (!g.attributes.uv) hasUV = false;
      if (!g.attributes.normal) hasNormal = false;
      totalIndices += g.index ? g.index.count : pos.count;
    }

    const positions = new Float32Array(totalVerts * 3);
    const normals = hasNormal ? new Float32Array(totalVerts * 3) : null;
    const uvs = hasUV ? new Float32Array(totalVerts * 2) : null;
    const indices = new Uint32Array(totalIndices);

    let vOff = 0;
    let iOff = 0;
    for (let i = 0; i < geos.length; i++) {
      const g = geos[i];
      const pos = g.attributes.position;
      if (!pos) continue;
      positions.set(pos.array, vOff * 3);
      if (normals && g.attributes.normal) normals.set(g.attributes.normal.array, vOff * 3);
      if (uvs && g.attributes.uv) uvs.set(g.attributes.uv.array, vOff * 2);

      if (g.index) {
        const idx = g.index.array;
        for (let j = 0; j < idx.length; j++) indices[iOff + j] = idx[j] + vOff;
        iOff += idx.length;
      } else {
        for (let j = 0; j < pos.count; j++) indices[iOff + j] = vOff + j;
        iOff += pos.count;
      }
      vOff += pos.count;
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    if (normals) merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    merged.setIndex(new THREE.BufferAttribute(indices, 1));
    merged.computeBoundingSphere();
    return merged;
  }

  function bake(root, opts) {
    if (!root) return root;
    const o = opts || {};
    root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const groups = new Map();
    const toRemove = [];
    const relMat = new THREE.Matrix4();

    root.traverse(obj => {
      if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
      if (obj.userData && (obj.userData.noBake || obj.userData.dynamic)) return;
      if (Array.isArray(obj.material)) return;
      const mat = obj.material;
      if (!mat) return;

      let bucket = groups.get(mat);
      if (!bucket) {
        bucket = { geos: [], castShadow: false, receiveShadow: false };
        groups.set(mat, bucket);
      }

      const geo = obj.geometry.clone();
      relMat.multiplyMatrices(invRoot, obj.matrixWorld);
      geo.applyMatrix4(relMat);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      bucket.geos.push(geo);
      if (obj.castShadow) bucket.castShadow = true;
      if (obj.receiveShadow) bucket.receiveShadow = true;
      toRemove.push(obj);
    });

    if (toRemove.length <= 1) return root;

    let saved = 0;
    groups.forEach((bucket, mat) => {
      if (bucket.geos.length < 2) {
        bucket.geos.forEach(g => g.dispose());
        return;
      }
      const merged = mergeBufferGeometriesSimple(bucket.geos);
      bucket.geos.forEach(g => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.userData.baked = true;
      root.add(mesh);
      saved += bucket.geos.length - 1;
    });

    if (saved > 0) {
      // Only remove meshes whose material bucket actually merged (>= 2)
      const mergedMats = new Set();
      groups.forEach((b, m) => { if (b.geos.length >= 2) mergedMats.add(m); });
      for (let i = 0; i < toRemove.length; i++) {
        const obj = toRemove[i];
        if (!mergedMats.has(obj.material)) continue;
        if (obj.parent) obj.parent.remove(obj);
        if (o.dispose && obj.geometry) obj.geometry.dispose();
      }
    }
    return root;
  }

  // ==================== 2. PROCEDURAL SKY DOME WITH FBM CLOUDS ====================
  function makeStarTexture() {
    const small = window.innerWidth * (window.devicePixelRatio || 1) < 1400;
    const W = small ? 2048 : 4096, H = W / 4, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, color) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const band = x => H * (0.66 + 0.2 * Math.sin(x / W * Math.PI * 2 + 0.6));
    const spread = () => (Math.random() + Math.random() + Math.random() - 1.5) * H * 0.13;
    // Milky Way: soft clouds and dense faint stars
    for (let i = 0; i < 420; i++) { const x = Math.random() * W; glow(x, band(x) + spread(), H * (0.03 + Math.random() * 0.07), ['rgba(90,110,190,0.07)', 'rgba(150,100,170,0.055)', 'rgba(190,170,150,0.045)'][i % 3]); }
    for (let i = 0; i < W * 2.2; i++) { const x = Math.random() * W; g.fillStyle = 'rgba(200,210,255,' + (0.12 + Math.random() * 0.3) + ')'; g.fillRect(x, band(x) + spread(), 1, 1); }
    const tints = ['255,255,255', '190,210,255', '255,232,200', '255,205,170'];
    for (let i = 0; i < W * 0.9; i++) {
      const x = Math.random() * W, y = Math.random() * H, tint = tints[Math.floor(Math.random() * 4)];
      const big = Math.random();
      glow(x, y, big > 0.985 ? 4 : big > 0.9 ? 2.4 : 1.4, 'rgba(' + tint + ',' + (0.45 + Math.random() * 0.55) + ')');
      if (big > 0.997) {
        glow(x, y, 11, 'rgba(' + tint + ',0.28)');
        g.fillStyle = 'rgba(' + tint + ',0.45)'; g.fillRect(x - 9, y, 18, 1); g.fillRect(x, y - 9, 1, 18);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function createSkyDome(useScattering) {
    const skyGeo = new THREE.SphereGeometry(490, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x2563eb) },
        midColor: { value: new THREE.Color(0x7dd3fc) },
        bottomColor: { value: new THREE.Color(0xe0f2fe) },
        sunDir: { value: new THREE.Vector3(0.4, 0.6, -0.5).normalize() },
        sunColor: { value: new THREE.Color(0xfff7d6) },
        uUseScattering: { value: useScattering ? 1.0 : 0.0 },
        uTime: { value: 0.0 },
        uNight: { value: 0.0 },
        uStars: { value: makeStarTexture() },
        uStarAmt: { value: 1 },
        uOvercast: { value: 0.0 },
        uCloudCover: { value: 0.42 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float uUseScattering;
        uniform float uTime;
        uniform float uNight;
        uniform sampler2D uStars;
        uniform float uStarAmt;
        uniform float uOvercast;
        uniform float uCloudCover;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float s = 0.0;
          float a = 0.52;
          mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            s += a * vnoise(p);
            p = m * p * 2.04 + vec2(11.3, 7.1);
            a *= 0.48;
          }
          return s;
        }

        void main() {
          vec3 dir = normalize(vWorldPos - cameraPosition);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.24, 0.90, h));

          float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
          float dayFactor = 1.0 - smoothstep(0.35, 0.85, uNight);

          if (uUseScattering > 0.5) {
            float horizonBand = pow(1.0 - h, 4.2);
            col = mix(col, mix(bottomColor, sunColor, 0.32 * dayFactor), horizonBand * (0.42 * dayFactor + 0.12));
            float mie = pow(sunAmt, 5.0) * 0.28 + pow(sunAmt, 24.0) * 0.34;
            col += sunColor * mie * (0.45 + 0.55 * horizonBand) * (0.18 + 0.82 * dayFactor);
            col += sunColor * pow(sunAmt, 240.0) * (1.85 * dayFactor + 0.12);
          } else {
            col += sunColor * pow(sunAmt, 140.0) * (1.1 * dayFactor + 0.08);
          }

          // Moon disc & cool lunar glow at night
          if (uNight > 0.25) {
            vec3 moonDir = normalize(vec3(0.17, 0.23, -1.0));
            float moonAmt = max(dot(dir, moonDir), 0.0);
            float moonSee = uNight * (1.0 - uOvercast * 0.85);
            vec2 starUv = vec2(atan(dir.x, -dir.z) / 6.2831853 + 0.5, clamp(asin(clamp(dir.y, 0.0, 1.0)) / 1.5707963, 0.0, 1.0));
            col += texture2D(uStars, starUv).rgb * moonSee * uStarAmt * smoothstep(0.015, 0.14, dir.y);
            col += vec3(0.55, 0.68, 0.95) * (pow(moonAmt, 60.0) * 0.16 + pow(moonAmt, 600.0) * 0.38) * moonSee;
            vec3 moonU = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
            vec2 mp = vec2(dot(dir, moonU), dot(dir, cross(moonU, moonDir))) / 0.043;
            float mr = length(mp);
            if (moonAmt > 0.9 && mr < 1.03) {
              vec2 w = mp + 0.07 * sin(mp.yx * 9.0) + 0.03 * sin(mp.yx * 23.0 + 1.7);
              float shade = 0.78 + 0.22 * sqrt(max(0.0, 1.0 - mr * mr));
              // dark "seas"
              shade -= 0.20 * smoothstep(0.42, 0.18, length(w - vec2(-0.30, 0.30)));
              shade -= 0.17 * smoothstep(0.33, 0.12, length(w - vec2(0.18, 0.42)));
              shade -= 0.19 * smoothstep(0.30, 0.10, length(w - vec2(0.32, 0.02)));
              shade -= 0.13 * smoothstep(0.38, 0.12, length(w - vec2(-0.48, -0.12)));
              // craters with bright rims
              for (int k = 0; k < 14; k++) {
                float fk = float(k);
                vec2 cc = vec2(sin(fk * 12.9), cos(fk * 7.3)) * (0.25 + 0.6 * fract(fk * 0.37));
                float cr = 0.035 + 0.06 * fract(fk * 0.61);
                float cd = length(w - cc) / cr;
                shade += 0.11 * smoothstep(0.35, 0.0, abs(cd - 1.0)) - 0.07 * smoothstep(1.0, 0.2, cd);
              }
              vec3 moonCol = mix(vec3(0.80, 0.84, 0.90), vec3(1.0, 0.98, 0.93), shade) * shade * 0.9;
              col = mix(col, moonCol, smoothstep(1.02, 0.98, mr) * moonSee);
            }
          }

          // Procedural drifting volumetric FBM clouds (muted and dark at night)
          if (dir.y > 0.025 && uUseScattering > 0.5) {
            float skyPlane = 1.0 / (dir.y + 0.14);
            vec2 cUv = dir.xz * skyPlane * 0.52 + vec2(uTime * 0.0085, -uTime * 0.015);
            float c1 = fbm(cUv);
            float c2 = fbm(cUv * 1.85 + vec2(uTime * 0.005, 4.2));
            float density = c1 * 0.68 + c2 * 0.32;
            float thresh = mix(0.62, 0.34, clamp(uCloudCover + uOvercast * 0.40, 0.0, 1.0));
            float cloud = smoothstep(thresh, thresh + 0.26, density);
            float horizonFade = smoothstep(0.025, 0.22, dir.y);

            // Directional cloud lighting (bright silver/gold rim toward sun, cool slate underside)
            float litSample = fbm(cUv + normalize(sunDir).xz * 0.11);
            float selfShade = clamp(0.62 + (c1 - litSample) * 1.9, 0.22, 1.0);
            vec3 dayLit = mix(vec3(0.68, 0.75, 0.86), vec3(1.0, 0.97, 0.92), selfShade);
            vec3 dayCloud = mix(dayLit, sunColor * 1.05, pow(sunAmt, 4.0) * 0.38);
            vec3 nightCloud = mix(vec3(0.015, 0.022, 0.042), vec3(0.055, 0.075, 0.125), selfShade);
            vec3 cloudCol = mix(dayCloud, nightCloud, smoothstep(0.15, 0.92, uNight));
            cloudCol = mix(cloudCol, mix(vec3(0.32, 0.36, 0.42), vec3(0.03, 0.04, 0.06), uNight), uOvercast * 0.68);

            float alpha = cloud * horizonFade * mix(0.46, 0.78, uOvercast) * mix(1.0, 0.42, uNight);
            col = mix(col, cloudCol, alpha);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    return { skyGeo, skyMat, skyMesh };
  }

  // ==================== 3. PLANAR REFLECTION WITH OBLIQUE CLIP PLANE ====================
  function createPlanarReflection(renderer, scene, mainCamera, opts) {
    const o = opts || {};
    const rtW = o.width || (window.CityDrive.CONFIG.IS_MOBILE ? 320 : 512);
    const rtH = o.height || (window.CityDrive.CONFIG.IS_MOBILE ? 180 : 288);

    const rtParams = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: (renderer.capabilities && renderer.capabilities.isWebGL2) ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false
    };
    const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, rtParams);

    const reflCamera = new THREE.PerspectiveCamera();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const normal = new THREE.Vector3(0, 1, 0);
    const reflectorWorldPos = new THREE.Vector3(0, 0, 0);
    const camWorldPos = new THREE.Vector3();
    const rotationMatrix = new THREE.Matrix4();
    const lookAtPos = new THREE.Vector3(0, 0, -1);
    const clipPlane = new THREE.Vector4();
    const view = new THREE.Vector3();
    const target = new THREE.Vector3();
    const q = new THREE.Vector4();
    const textureMatrix = new THREE.Matrix4();

    function render(planeY, hideList) {
      reflectorWorldPos.set(0, planeY, 0);
      normal.set(0, 1, 0);
      camWorldPos.setFromMatrixPosition(mainCamera.matrixWorld);
      if (camWorldPos.y <= planeY + 0.05) return;

      // Mirror camera across horizontal plane y = planeY
      view.subVectors(reflectorWorldPos, camWorldPos);
      view.reflect(normal).negate();
      view.add(reflectorWorldPos);

      rotationMatrix.extractRotation(mainCamera.matrixWorld);
      lookAtPos.set(0, 0, -1).applyMatrix4(rotationMatrix).add(camWorldPos);
      target.subVectors(reflectorWorldPos, lookAtPos);
      target.reflect(normal).negate();
      target.add(reflectorWorldPos);

      reflCamera.position.copy(view);
      reflCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
      reflCamera.fov = mainCamera.fov;
      reflCamera.aspect = mainCamera.aspect;
      reflCamera.near = mainCamera.near;
      reflCamera.far = mainCamera.far;
      reflCamera.lookAt(target);
      reflCamera.updateMatrixWorld();
      reflCamera.projectionMatrix.copy(mainCamera.projectionMatrix);

      // Update projection-to-UV matrix for sampling in world shaders
      textureMatrix.set(
        0.5, 0.0, 0.0, 0.5,
        0.0, 0.5, 0.0, 0.5,
        0.0, 0.0, 0.5, 0.5,
        0.0, 0.0, 0.0, 1.0
      );
      textureMatrix.multiply(reflCamera.projectionMatrix);
      textureMatrix.multiply(reflCamera.matrixWorldInverse);

      // Eric Lengyel oblique near-plane clipping (eliminates geometry below road/water plane)
      plane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPos);
      plane.applyMatrix4(reflCamera.matrixWorldInverse);
      clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant + 0.02);

      const pm = reflCamera.projectionMatrix;
      q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
      q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
      q.z = -1.0;
      q.w = (1.0 + pm.elements[10]) / pm.elements[14];
      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      pm.elements[2] = clipPlane.x;
      pm.elements[6] = clipPlane.y;
      pm.elements[10] = clipPlane.z + 1.0 - 0.002;
      pm.elements[14] = clipPlane.w;

      // Temporarily hide reflectors during mirror render
      const prevVis = [];
      if (hideList && hideList.length) {
        for (let i = 0; i < hideList.length; i++) {
          const obj = hideList[i];
          if (obj) { prevVis.push(obj.visible); obj.visible = false; }
          else prevVis.push(false);
        }
      }

      const prevRT = renderer.getRenderTarget();
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      const prevTone = renderer.toneMapping;
      renderer.shadowMap.autoUpdate = false;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setRenderTarget(renderTarget);
      renderer.clear();
      renderer.render(scene, reflCamera);
      renderer.setRenderTarget(prevRT);
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.toneMapping = prevTone;

      if (hideList && hideList.length) {
        for (let i = 0; i < hideList.length; i++) {
          if (hideList[i]) hideList[i].visible = prevVis[i];
        }
      }
    }

    function resize(w, h) {
      const scale = window.CityDrive.CONFIG.IS_MOBILE ? 0.35 : 0.45;
      const nw = Math.max(128, Math.min(640, Math.floor(w * scale)));
      const nh = Math.max(72, Math.min(360, Math.floor(h * scale)));
      renderTarget.setSize(nw, nh);
    }

    function dispose() {
      renderTarget.dispose();
    }

    return { renderTarget, texture: renderTarget.texture, textureMatrix, render, resize, dispose };
  }

  // ==================== 4. CONTACT OCCLUSION SHADOWS (CHASSIS + 4 WHEELS) ====================
  function createSoftShadowTex(size, hardness) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08 * hardness, size * 0.5, size * 0.5, size * 0.5);
    g.addColorStop(0.0, 'rgba(0,0,0,0.88)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.52)');
    g.addColorStop(0.78, 'rgba(0,0,0,0.16)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  function createContactShadowSystem(scene) {
    const group = new THREE.Group();
    group.name = 'MudlockContactShadows';
    const bodyTex = createSoftShadowTex(128, 1.4);
    const wheelTex = createSoftShadowTex(64, 1.0);

    const bodyMat = new THREE.MeshBasicMaterial({
      map: bodyTex,
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const bodyPatch = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 5.45), bodyMat);
    bodyPatch.rotation.x = -Math.PI / 2;
    group.add(bodyPatch);

    const wheelPatches = [];
    const wheelGeo = new THREE.PlaneGeometry(0.95, 1.35);
    for (let i = 0; i < 4; i++) {
      const wm = new THREE.MeshBasicMaterial({
        map: wheelTex,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      });
      const wp = new THREE.Mesh(wheelGeo, wm);
      wp.rotation.x = -Math.PI / 2;
      group.add(wp);
      wheelPatches.push(wp);
    }

    scene.add(group);

    const carOffsets = [
      [-0.98, -1.48], [0.98, -1.48],
      [-0.98, 1.42], [0.98, 1.42]
    ];
    const motoOffsets = [
      [0, -0.92], [0, 0.88]
    ];

    function update(worldX, worldY, worldZ, heading, slopePitch, airY, isMoto, enabled) {
      group.visible = !!enabled;
      if (!enabled) return;
      const lift = Math.max(0, airY || 0);
      const airFade = Math.max(0.08, 1.0 - lift * 0.22);
      const scaleSpread = 1.0 + lift * 0.16;

      group.position.set(worldX, worldY + 0.048, worldZ);
      group.rotation.set(slopePitch || 0, heading || 0, 0);

      bodyPatch.scale.set((isMoto ? 0.56 : 1.0) * scaleSpread, (isMoto ? 0.52 : 1.0) * scaleSpread, 1);
      bodyMat.opacity = 0.28 * airFade;

      const offs = isMoto ? motoOffsets : carOffsets;
      for (let i = 0; i < 4; i++) {
        const wp = wheelPatches[i];
        if (i < offs.length) {
          wp.visible = true;
          wp.position.set(offs[i][0], 0.008, offs[i][1]);
          wp.scale.set(scaleSpread, scaleSpread, 1);
          wp.material.opacity = (isMoto ? 0.44 : 0.48) * airFade;
        } else {
          wp.visible = false;
        }
      }
    }

    return { group, update };
  }

  // ==================== 5. STAGGERED PASS SCHEDULER ====================
  function createPassScheduler() {
    let frame = 0;
    let lastShadowZ = 99999;

    return {
      tick() { frame++; },
      shouldRenderReflection(quality, rainAmt, inTunnel) {
        if (inTunnel || rainAmt < 0.04) return false;
        if (quality === 'low') return false;
        const interval = quality === 'ultra' ? 2 : 3;
        return (frame % interval) === 0;
      },
      shouldUpdateShadow(quality, playerZ) {
        if (quality === 'low' || quality === 'med') return false;
        if (Math.abs(playerZ - lastShadowZ) > 1.8 || (frame % 2) === 0) {
          lastShadowZ = playerZ;
          return true;
        }
        return false;
      },
      getFrame() { return frame; }
    };
  }

  window.CityDrive.mudlockTech = {
    bake,
    mergeGeometries: mergeBufferGeometriesSimple,
    createSkyDome,
    createPlanarReflection,
    createContactShadowSystem,
    createPassScheduler
  };
})();
