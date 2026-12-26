(function () {
  'use strict';

  const C = window.CityDrive.CONFIG;
  const state = window.CityDrive.state;
  const audio = window.CityDrive.audio;
  const terrain = window.CityDrive.terrain;
  const hud = window.CityDrive.hud;
  const controls = window.CityDrive.controls;
  const menus = window.CityDrive.menus;
  const profiler = window.CityDrive.profiler;
  const storage = window.CityDrive.storage;

  // ==================== RENDERER & SCENE ====================
  const canvas = document.getElementById('game-canvas');
  let webglCtx = null;
  const _g = state.gfx;
  const _usesPost = (state.bloomEnabled || _g.fxaa || _g.motionBlur || _g.colorGrading || _g.celShading || _g.pixelArt || state.shaderPreset !== 'off') &&
    (state.quality !== 'low' || _g.fxaa || _g.motionBlur || _g.celShading || _g.pixelArt);
  const _msaa = !C.IS_MOBILE && !_usesPost;
  if (state.gfx.webgl2) {
    try {
      webglCtx = canvas.getContext('webgl2', { antialias: _msaa, powerPreference: 'high-performance' });
    } catch {}
  }
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: webglCtx || undefined,
    antialias: _msaa,
    powerPreference: 'high-performance'
  });
  state.webglVersion = renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1';

  // WebGL context loss & recovery handling
  let webglLost = false;
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    webglLost = true;
    if (window.CityDrive.hud) window.CityDrive.hud.showToast('⚠️ Контекст WebGL потерян — восстанавливаем...', 'danger');
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    webglLost = false;
    applyDPR();
    applyGfxFlags();
    if (window.CityDrive.hud) window.CityDrive.hud.showToast('✅ Графика WebGL восстановлена', 'warm');
  }, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !C.IS_MOBILE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x9bc4e8, 0.0028);
  const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 540);

  let envMapTex = null;
  try {
    const envTex = window.CityDrive.textures.createEnvTexture();
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMapTex = pmrem.fromEquirectangular(envTex).texture;
    scene.environment = state.gfx.ibl ? envMapTex : null;
    envTex.dispose();
    pmrem.dispose();
  } catch {}

  const sharedTex = window.CityDrive.textures.createAllShared();

  // Half-res Bloom + SweetFX/ReShade-style GLSL shader pipeline
  const pipeline = window.CityDrive.postprocessing.createPipeline(renderer, scene, camera);

  // ==================== LIGHTING & SKY ====================
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e2530, 0.56);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d1, 2.45);
  sunLight.position.set(45, 75, 25);
  sunLight.castShadow = !C.IS_MOBILE;
  sunLight.shadow.mapSize.width = C.IS_MOBILE ? 1024 : 2048;
  sunLight.shadow.mapSize.height = C.IS_MOBILE ? 1024 : 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 165;
  sunLight.shadow.camera.left = -32;
  sunLight.shadow.camera.right = 32;
  sunLight.shadow.camera.top = 32;
  sunLight.shadow.camera.bottom = -32;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Mudlock-63 Procedural Sky Dome (Rayleigh/Mie + moon + animated FBM volumetric clouds)
  const mlTech = window.CityDrive.mudlockTech;
  const _skyObj = mlTech.createSkyDome(state.gfx.skyShader);
  const skyGeo = _skyObj.skyGeo;
  const skyMat = _skyObj.skyMat;
  const skyMesh = _skyObj.skyMesh;
  scene.add(skyMesh);

  // Mudlock-63 Staggered Pass Scheduler (shadow maps + planar reflections)
  const passSched = mlTech.createPassScheduler();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // Mudlock-63 Planar Reflection Mirror (oblique near-plane clipping HalfFloat target)
  const planarRefl = mlTech.createPlanarReflection(renderer, scene, camera);

  // Mudlock-63 Contact Occlusion Shadows (chassis + all 4 car / 2 moto wheels)
  const contactShadowSys = mlTech.createContactShadowSystem(scene);
  // Live dynamic CubeCamera reflection probe for real-time car body & glass reflections!
  const _cubeSize = C.IS_MOBILE ? 64 : 128;
  const carCubeRT = new THREE.WebGLCubeRenderTarget(_cubeSize, {
    type: (renderer.capabilities && renderer.capabilities.isWebGL2) ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter
  });
  const carCubeCam = new THREE.CubeCamera(1.4, 320, carCubeRT);
  let _cubeBudget = 0, _cubeFace = 0, _cubeReady = false;
  // Moving overhead PointLights simulating real tunnel ceiling lamps & city streetlights sweeping over the car!
  const overheadLampA = new THREE.PointLight(0xffb866, 0, 26, 1.35);
  const overheadLampB = new THREE.PointLight(0xffb866, 0, 26, 1.35);
  scene.add(overheadLampA, overheadLampB);

  // Stars
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 470;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 28;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xe2f0ff, size: 1.9, transparent: true, opacity: 0, depthWrite: false });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Multi-layer parallax horizon (clouds, far mountains, mid hills, skyline)
  const parallax = window.CityDrive.parallax.createParallaxLayers(scene, sharedTex);

  // Soft feathered radial snowflake bokeh texture (no pixelated squares!)
  function createSnowflakeTexture() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.35, 'rgba(240,248,255,0.78)');
    g.addColorStop(0.7, 'rgba(215,232,255,0.22)');
    g.addColorStop(1.0, 'rgba(215,232,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  // Realistic angled falling rain streaks (LineSegments) + soft feathered snowflakes (Points + radial map)
  const PRECIP_COUNT = C.IS_MOBILE ? 360 : 620;
  const precipGeo = new THREE.BufferGeometry();
  const precipPos = new Float32Array(PRECIP_COUNT * 3);
  for (let i = 0; i < PRECIP_COUNT; i++) {
    precipPos[i * 3] = (Math.random() - 0.5) * 48;
    precipPos[i * 3 + 1] = Math.random() * 24;
    precipPos[i * 3 + 2] = -Math.random() * 58 + 8;
  }
  precipGeo.setAttribute('position', new THREE.BufferAttribute(precipPos, 3));
  const snowTex = createSnowflakeTexture();
  const snowMat = new THREE.PointsMaterial({
    color: 0xf4f9ff,
    map: snowTex,
    size: 0.68,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    alphaTest: 0.01
  });
  const snowPoints = new THREE.Points(precipGeo, snowMat);

  // GPU-tapered rain ribbon quads (variable width, feathered head-to-tail alpha, speed slant — 1 draw call!)
  const RAIN_COUNT = C.IS_MOBILE ? 360 : 620;
  const rainLineGeo = new THREE.BufferGeometry();
  const rainPosArr = new Float32Array(RAIN_COUNT * 4 * 3);
  const rainUvArr = new Float32Array(RAIN_COUNT * 4 * 2);
  const rainSeedArr = new Float32Array(RAIN_COUNT * 4);
  const rainIdxArr = new Uint32Array(RAIN_COUNT * 6);
  const rainSeeds = new Float32Array(RAIN_COUNT * 4); // x, y, z, random scale/speed
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (Math.random() - 0.5) * 44;
    const y = Math.random() * 22;
    const z = -Math.random() * 54 + 8;
    const rnd = 0.55 + Math.random() * 0.85;
    rainSeeds[i * 4] = x; rainSeeds[i * 4 + 1] = y; rainSeeds[i * 4 + 2] = z; rainSeeds[i * 4 + 3] = rnd;
    const v0 = i * 4;
    rainUvArr[v0 * 2] = 0; rainUvArr[v0 * 2 + 1] = 0;
    rainUvArr[(v0 + 1) * 2] = 1; rainUvArr[(v0 + 1) * 2 + 1] = 0;
    rainUvArr[(v0 + 2) * 2] = 0; rainUvArr[(v0 + 2) * 2 + 1] = 1;
    rainUvArr[(v0 + 3) * 2] = 1; rainUvArr[(v0 + 3) * 2 + 1] = 1;
    for (let k = 0; k < 4; k++) rainSeedArr[v0 + k] = rnd;
    const idx0 = i * 6;
    rainIdxArr[idx0] = v0; rainIdxArr[idx0 + 1] = v0 + 1; rainIdxArr[idx0 + 2] = v0 + 2;
    rainIdxArr[idx0 + 3] = v0 + 1; rainIdxArr[idx0 + 4] = v0 + 3; rainIdxArr[idx0 + 5] = v0 + 2;
  }
  rainLineGeo.setAttribute('position', new THREE.BufferAttribute(rainPosArr, 3));
  rainLineGeo.setAttribute('uv', new THREE.BufferAttribute(rainUvArr, 2));
  rainLineGeo.setAttribute('aSeed', new THREE.BufferAttribute(rainSeedArr, 1));
  rainLineGeo.setIndex(new THREE.BufferAttribute(rainIdxArr, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uOpacity: { value: 0.0 },
      uColor: { value: new THREE.Color(0xd2e8ff) }
    },
    vertexShader: `
      attribute float aSeed;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float distFade = 1.0 - smoothstep(18.0, 56.0, -mv.z);
        float nearFade = smoothstep(1.6, 5.5, -mv.z);
        vAlpha = distFade * nearFade * (0.45 + 0.55 * aSeed);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        // Soft ribbon across width + bright glistening lower droplet tip fading smoothly to tail!
        float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
        across = smoothstep(0.0, 0.85, across);
        float along = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float tipGlint = smoothstep(0.35, 0.05, vUv.y) * 0.55;
        float a = (across * along * 0.72 + across * tipGlint * 0.5) * vAlpha * uOpacity;
        if (a < 0.01) discard;
        vec3 col = mix(uColor, vec3(0.96, 0.99, 1.0), tipGlint);
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const rainPoints = new THREE.Mesh(rainLineGeo, rainMat);
  rainPoints.frustumCulled = false;
  scene.add(rainPoints, snowPoints);

  // ==================== WORLD & ENTITIES ====================
  const world = window.CityDrive.world.createWorldSystem(scene, sharedTex);
  const grassSystem = window.CityDrive.grassSystem ? window.CityDrive.grassSystem.createGrassSystem(scene) : null;
  const playerCar = window.CityDrive.carModels.buildPlayerCar(scene, sharedTex, state.paintHex);
  const playerMoto = window.CityDrive.carModels.buildMotorcycle(scene, sharedTex, state.paintHex);
  let player = state.vehicleType === 'moto' ? playerMoto : playerCar;
  playerCar.root.visible = state.vehicleType !== 'moto';
  playerMoto.root.visible = state.vehicleType === 'moto';
  if (playerCar && playerCar.contactShadowGroup) playerCar.contactShadowGroup.visible = false;
  if (playerMoto && playerMoto.contactShadowGroup) playerMoto.contactShadowGroup.visible = false;

  // Mudlock-63 Real-Time Planar Wet Asphalt Reflection Overlay (samples oblique-clipped HalfFloat RT)
  const wetReflectMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uRainAmt: { value: 0 },
      uNightAmt: { value: 0 },
      uSkyColor: { value: new THREE.Color(0x60a5fa) },
      uOffsetZ: { value: 0 },
      tPlanarRefl: { value: planarRefl.texture },
      uReflMatrix: { value: planarRefl.textureMatrix }
    },
    vertexShader: `
      uniform mat4 uReflMatrix;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec4 vReflUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vReflUv = uReflMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRainAmt;
      uniform float uNightAmt;
      uniform vec3 uSkyColor;
      uniform float uOffsetZ;
      uniform sampler2D tPlanarRefl;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec4 vReflUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 wp = vec2(vWorldPos.x * 0.16, (vWorldPos.z + uOffsetZ) * 0.07);
        float puddle = smoothstep(0.36, 0.72, noise(wp) * 0.65 + noise(wp * 2.4) * 0.35);
        float r1 = sin((vWorldPos.z * 1.15 - uTime * 7.5) + noise(wp * 5.2) * 6.0);
        float r2 = cos((vWorldPos.x * 2.2 + uTime * 4.2) + noise(wp * 6.0) * 5.0);
        vec2 distort = vec2(r1 * 0.008, r2 * 0.006) * (0.4 + 0.6 * puddle);

        vec2 rUv = (vReflUv.xy / max(vReflUv.w, 0.001)) + distort;
        rUv = clamp(rUv, 0.002, 0.998);
        vec3 mirrorCol = texture2D(tPlanarRefl, rUv).rgb;

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = clamp(pow(1.0 - max(V.y, 0.0), 3.0), 0.15, 1.0);
        vec3 skyFallback = mix(uSkyColor, vec3(1.0, 0.88, 0.68), uNightAmt * 0.45);
        vec3 reflCol = mix(skyFallback * 0.35, mirrorCol * 1.15, 0.82);

        float laneFade = smoothstep(10.8, 2.2, abs(vWorldPos.x)) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float streaks = pow(abs(sin(vWorldPos.x * 0.68 + uNightAmt * 1.1)), 6.0) * uNightAmt * 0.28;
        float alpha = uRainAmt * (0.28 + 0.72 * puddle) * laneFade * fresnel * (0.42 + streaks);
        gl_FragColor = vec4(reflCol, clamp(alpha, 0.0, 0.62));
      }
    `
  });
  const wetReflectMesh = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 120), wetReflectMat);
  wetReflectMesh.rotation.x = -Math.PI / 2;
  wetReflectMesh.position.set(0, 0.052, -48);
  wetReflectMesh.visible = false;
  scene.add(wetReflectMesh);
  // Soft feathered CanvasTexture for blurred nighttime red taillight smear trails
  function createTaillightTrailTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      // v=0 is front (attached to taillight), v=1 is tail fade
      const v = y / (c.height - 1);
      // Soft ramp-in right at lamp, long smooth exponential fade behind
      const lenFade = Math.min(1, v / 0.08) * Math.pow(1 - v, 2.35);
      for (let x = 0; x < c.width; x++) {
        // Soft Gaussian falloff across width so edges are blurry, never boxy
        const u = (x / (c.width - 1)) * 2 - 1;
        const spread = 0.55 + v * 0.55; // widens gently as smear disperses
        const wFade = Math.exp(-(u * u) / (0.28 * spread));
        const a = Math.max(0, Math.min(1, lenFade * wFade));
        const idx = (y * c.width + x) * 4;
        // Hot coral-red core fading to deep crimson halo
        img.data[idx] = 255;
        img.data[idx + 1] = Math.round(58 * wFade * (1 - v * 0.7));
        img.data[idx + 2] = Math.round(68 * wFade * (1 - v * 0.8));
        img.data[idx + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }
  const tailTrailTex = createTaillightTrailTexture();
  const tailTrailMat = new THREE.MeshBasicMaterial({
    map: tailTrailTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const tailTrailHaloMat = new THREE.MeshBasicMaterial({
    map: tailTrailTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  // Horizontal ribbon + gentle vertical ribbon per lamp so smear looks blurred from every camera angle
  const tailTrailGeoH = new THREE.PlaneGeometry(0.58, 1.0);
  tailTrailGeoH.rotateX(-Math.PI / 2);
  const tailTrailGeoV = new THREE.PlaneGeometry(0.32, 1.0);
  tailTrailGeoV.rotateX(-Math.PI / 2);
  tailTrailGeoV.rotateZ(Math.PI / 2);
  function makeTrailLamp() {
    const g = new THREE.Group();
    const coreH = new THREE.Mesh(tailTrailGeoH, tailTrailMat);
    const coreV = new THREE.Mesh(tailTrailGeoV, tailTrailMat);
    const haloH = new THREE.Mesh(tailTrailGeoH, tailTrailHaloMat);
    haloH.scale.set(2.15, 1.0, 1.0);
    haloH.position.y = -0.02;
    g.add(coreH, coreV, haloH);
    return g;
  }
  const tailTrailL = makeTrailLamp();
  const tailTrailR = makeTrailLamp();
  const tailTrailGroup = new THREE.Group();
  tailTrailGroup.add(tailTrailL, tailTrailR);
  // Lock directly to player bodyPivot so trails always follow exact taillight positions on curves, steering & lean
  player.bodyPivot.add(tailTrailGroup);
  const particles = window.CityDrive.particles.createParticleSystem(scene);

  function unlockAchievement(id, title, cls = 'gold') {
    if (state.achieved[id]) return;
    state.achieved[id] = true;
    hud.showToast(`🏆 ${title}`, cls);
  }

  function addShake(trauma) {
    state.shakeTrauma = Math.min(1.0, state.shakeTrauma + trauma);
  }

  function damagePlayer(amount, shakeTrauma = 0.7) {
    if (state.invulnTimer > 0) return;
    state.health -= amount;
    state.invulnTimer = 1.2;
    state.hitFlash = 1.0;
    addShake(shakeTrauma);
    audio.playCrash();
    audio.playScrape(0.95);
    if (state.vibrationEnabled) { try { if (navigator.vibrate) navigator.vibrate([80, 40, 120]); } catch {} }
    if (state.health <= 0) {
      state.health = 0;
      hud.updateHpBar();
      triggerGameOver();
    } else {
      hud.updateHpBar();
      document.getElementById('damage-vignette').style.opacity = '0.85';
      setTimeout(() => { document.getElementById('damage-vignette').style.opacity = '0'; }, 200);
    }
  }

  const traffic = window.CityDrive.traffic.createTrafficSystem(scene, sharedTex, state, {
    onDamage: (amt, shake) => {
      if (state.gameMode === 'escape') {
        state.crimeScore += 100;
        hud.showToast('🚨 ПРЕСТУПЛЕНИЕ +100', 'danger');
      } else if (state.gameMode === 'cop') {
        state.damagePenalty += 120;
        state.score = Math.max(0, state.score - 120);
        hud.showToast('⚠️ Ущерб гражданским -120', 'danger');
      }
      damagePlayer(amt, shake);
    },
    onNearMiss: oncoming => {
      state.nearMisses++;
      state.combo++;
      state.comboTimer = 2.6;
      const mult = 1 + (state.combo - 1) * 0.25;
      const points = Math.floor(35 * mult * (oncoming ? 1.5 : 1));
      state.score += points;
      audio.playWhoosh();
      addShake(0.24);
      hud.showToast(`💫 ОПАСНЫЙ ОБГОН +${points}${state.combo > 1 ? ' ×' + state.combo : ''}`, 'warm');
      const badge = document.getElementById('combo-badge');
      badge.textContent = `🔥 ×${state.combo}`;
      badge.classList.add('show');
      if (state.combo >= 3) unlockAchievement('combo3', 'Комбо ×3!', 'gold');
    },
    onOvertake: (diffSpd, showMsg) => {
      const bonus = Math.floor(18 + Math.min(30, diffSpd));
      state.score += bonus;
      if (showMsg) hud.showToast(`Обгон +${bonus}`, 'warm');
    },
    onDopplerPass: (relSpd, panX, oncoming) => {
      audio.playDopplerPass(relSpd, panX, oncoming);
    }
  });

  const powerups = window.CityDrive.powerups.createPowerupSystem(scene, sharedTex, state, type => {
    audio.playPickup();
    if (type === 'health') {
      state.health = Math.min(100, state.health + 22);
      hud.updateHpBar();
      hud.showToast('💚 +22 HP', 'warm');
    } else if (type === 'nitro') {
      state.nitro = Math.min(100, state.nitro + 45);
      hud.showToast('⚡ +45 Нитро', 'warm');
    } else {
      state.score += 250;
      hud.showToast('💰 +250 очков', 'gold');
    }
  });

  const roadEvents = window.CityDrive.roadEvents.createRoadEventSystem(scene, sharedTex, state, {
    getTraffic: () => traffic.pool,
    onDamage: damagePlayer,
    onToast: (msg, cls) => hud.showToast(msg, cls),
    onConeHit: (cx, cy, cz) => {
      addShake(0.10);
      audio.playConeHit();
      audio.playScrape(0.35);
      particles.spawnSparks(cx, cy + 0.3, cz, 5);
    },
    onDopplerPass: (relSpd, panX, oncoming) => audio.playDopplerPass(relSpd, panX, oncoming),
    onEmergencySiren: (panX, prox, doppler) => audio.playEmergencySiren(panX, prox, doppler),
    onRampJump: () => {
      state.airborne = true;
      state.airY = 0.7;
      state.airVy = Math.max(10.2, Math.min(13.6, state.speed * 0.25));
      state.jumpBonusGiven = true;
      state.score += 350;
      state.nitro = Math.min(100, state.nitro + 35);
      addShake(0.28);
      audio.playShiftPop();
      audio.playPickup();
      hud.showToast('🚀 ПРЫЖОК С ТРАМПЛИНА +350 · ⚡+35', 'gold');
    }
  });

  const chaseMode = window.CityDrive.chaseMode.createChaseSystem(scene, sharedTex, state, {
    onDamage: damagePlayer,
    onToast: (msg, cls) => hud.showToast(msg, cls),
    onPickup: () => audio.playPickup(),
    onShoot: isRocket => isRocket ? audio.playShiftPop() : audio.playClick(),
    onImpact: () => { addShake(0.32); audio.playCrash(); },
    onEmergencySiren: (panX, prox, doppler) => audio.playEmergencySiren(panX, prox, doppler)
  });

  // ==================== ACTIONS & SETTINGS ====================
  function syncTrafficLabels() {
    const t = traffic.targetCount();
    document.querySelectorAll('[data-traffic-slider]').forEach(el => { el.value = String(state.trafficDensity); });
    document.querySelectorAll('[data-traffic-label]').forEach(el => { el.textContent = `${state.trafficDensity}% · ${t} авто`; });
  }

  function setSteerSensitivity(val) {
    const pct = Math.max(70, Math.min(160, Math.round(Number(val) / 2) * 2));
    state.steerSensitivity = pct;
    storage.saveSteerSens(pct);
    document.querySelectorAll('[data-steer-sens-slider]').forEach(el => { el.value = String(pct); });
    document.querySelectorAll('[data-steer-sens-label]').forEach(el => { el.textContent = `${pct}%`; });
  }

  function toggleVibration(toggleEl) {
    state.vibrationEnabled = !state.vibrationEnabled;
    storage.saveVibration(state.vibrationEnabled);
    if (toggleEl) toggleEl.classList.toggle('on', state.vibrationEnabled);
    if (state.vibrationEnabled) { try { if (navigator.vibrate) navigator.vibrate(35); } catch {} }
  }

  function setSteerScale(val) {
    const pct = Math.max(70, Math.min(160, Math.round(Number(val) / 5) * 5));
    state.steerScale = pct;
    storage.saveSteerScale(pct);
    document.documentElement.style.setProperty('--steer-scale', String(pct / 100));
    document.querySelectorAll('[data-steer-scale-slider]').forEach(el => { el.value = String(pct); });
    document.querySelectorAll('[data-steer-scale-label]').forEach(el => { el.textContent = `${pct}%`; });
  }

  function applyDPR() {
    const baseDpr = window.devicePixelRatio || 1;
    const cap = state.quality === 'ultra' ? 2.0 : state.quality === 'high' ? 1.75 : state.quality === 'med' ? 1.25 : 1.0;
    const effective = Math.max(0.75, Math.min(cap, baseDpr) * state.dprScale);
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(effective);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    pipeline.resize(w, h, effective);
    hud.resizeCanvases();
  }

  function syncGfxToggles() {
    Object.keys(state.gfx).forEach(k => {
      const el = document.getElementById(`toggle-gfx-${k}`);
      if (el) el.classList.toggle('on', !!state.gfx[k]);
    });
    const badge = document.getElementById('webgl-badge');
    if (badge) badge.textContent = state.webglVersion;
  }

  function applyGfxFlags() {
    const g = state.gfx;
    // 1. Normal maps across ALL world surfaces (asphalt, sidewalks, ground, roofs, wood, building facades)
    const normalPairs = [
      ['roadMat', 'asphaltNormalTex'],
      ['crossRoadMat', 'asphaltNormalTex'],
      ['intersectionBoxMat', 'asphaltNormalTex'],
      ['sidewalkMat', 'sidewalkNormalTex'],
      ['plazaTileMat', 'sidewalkNormalTex'],
      ['curbMat', 'asphaltNormalTex'],
      ['groundCityMat', 'asphaltNormalTex'],
      ['groundFieldMat', 'fieldNormalTex'],
      ['groundVillageMat', 'fieldNormalTex'],
      ['groundForestMat', 'forestNormalTex'],
      ['groundMountainMat', 'rockNormalTex'],
      ['roofRedMat', 'roofNormalTex'],
      ['roofSlateMat', 'roofNormalTex'],
      ['woodWallMat', 'woodNormalTex'],
      ['sawmillWoodMat', 'sawmillNormalTex'],
      ['fenceWoodMat', 'sawmillNormalTex'],
      ['treeTrunkMat', 'barkNormalTex'],
      ['treeFoliageMat', 'foliageNormalTex'],
      ['pineMat', 'pineNormalTex'],
      ['pineDarkMat', 'pineNormalTex'],
      ['hayMat', 'hayNormalTex'],
      ['steelBridgeMat', 'steelNormalTex'],
      ['guardrailMat', 'steelNormalTex'],
      ['lampPoleMat', 'steelNormalTex'],
      ['trimMat', 'carbonNormalTex'],
      ['tireMat', 'tireNormalTex']
    ];
    normalPairs.forEach(([matKey, texKey]) => {
      const m = sharedTex[matKey];
      if (!m) return;
      m.normalMap = g.normalMaps ? (sharedTex[texKey] || null) : null;
      m.needsUpdate = true;
    });
    if (sharedTex.buildingMaterials) {
      sharedTex.buildingMaterials.forEach(m => {
        m.normalMap = g.normalMaps ? (m.userData.defaultNormalMap || null) : null;
        m.envMapIntensity = g.ibl ? 1.05 : 0.0;
        m.needsUpdate = true;
      });
    }
    [playerCar, playerMoto].forEach(veh => {
      if (veh.paintMat) {
        veh.paintMat.normalMap = g.normalMaps ? (sharedTex.carFlakeNormalTex || null) : null;
        veh.paintMat.envMapIntensity = g.ibl ? 1.35 : 0.0;
        veh.paintMat.needsUpdate = true;
      }
      if (veh.contactShadowGroup) veh.contactShadowGroup.visible = !!g.contactShadows;
      if (veh.volumetricGroup) veh.volumetricGroup.visible = false;
    });
    // 2. IBL environment reflections
    scene.environment = g.ibl ? envMapTex : null;
    sharedTex.glassMat.envMapIntensity = g.ibl ? 1.35 : 0.0;
    sharedTex.rimMat.envMapIntensity = g.ibl ? 1.0 : 0.0;
    // 3. Contact shadows (Fake AO)
    if (player.contactShadowGroup) player.contactShadowGroup.visible = !!g.contactShadows;
    if (traffic.shadowMat) traffic.shadowMat.opacity = g.contactShadows ? 0.56 : 0.0;
    // 4. Procedural Rayleigh/Mie sky shader
    skyMat.uniforms.uUseScattering.value = g.skyShader ? 1.0 : 0.0;
    // 5. FXAA, Color Grading, Motion Blur
    pipeline.setFeatures(g);
    // 6. Wind foliage / grass
    if (grassSystem) grassSystem.mesh.visible = !!g.windFoliage;
    // 7. Wet reflections
    wetReflectMesh.visible = !!g.wetReflections && state.weatherBlend.rain > 0.04;
    if (!g.carReflections) {
      [playerCar, playerMoto].forEach(veh => {
        if (veh && veh.paintMat && veh.paintMat.envMap === carCubeRT.texture) {
          veh.paintMat.envMap = null; veh.paintMat.needsUpdate = true;
        }
        if (veh && veh.glassMat && veh.glassMat.envMap === carCubeRT.texture) {
          veh.glassMat.envMap = null; veh.glassMat.needsUpdate = true;
        }
      });
    }
    // 8. Volumetric light shafts
    if (player.volumetricGroup) player.volumetricGroup.visible = false;
    syncGfxToggles();
  }

  function applyQuality(q) {
    state.quality = q;
    state.dprScale = 1.0;
    const isUltra = q === 'ultra';
    renderer.shadowMap.enabled = isUltra || q === 'high';
    renderer.shadowMap.type = isUltra ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    sunLight.castShadow = isUltra || q === 'high';
    if (isUltra) {
      sunLight.shadow.mapSize.width = C.IS_MOBILE ? 1024 : 2048;
      sunLight.shadow.mapSize.height = C.IS_MOBILE ? 1024 : 2048;
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
      renderer.toneMappingExposure = 1.14;
      if (state.shaderPreset === 'off') applyShaderPreset('cinematic');
    }
    if (pipeline.bloomPass) {
      pipeline.bloomPass.enabled = state.bloomEnabled && q !== 'low';
      pipeline.bloomPass.strength = isUltra ? 0.42 : q === 'med' ? 0.22 : 0.30;
      pipeline.bloomPass.radius = isUltra ? 0.62 : 0.5;
    }
    if (q === 'ultra') {
      Object.assign(state.gfx, {
        normalMaps: true, ibl: true, contactShadows: true, skyShader: true,
        fxaa: true, windFoliage: true, wetReflections: true, carReflections: true, volumetricLight: true,
        motionBlur: true, colorGrading: true
      });
    } else if (q === 'high') {
      Object.assign(state.gfx, {
        normalMaps: true, ibl: true, contactShadows: true, skyShader: true,
        fxaa: true, windFoliage: true, wetReflections: true, carReflections: true, volumetricLight: true,
        motionBlur: false, colorGrading: true
      });
    } else if (q === 'med') {
      Object.assign(state.gfx, {
        normalMaps: true, ibl: true, contactShadows: true, skyShader: true,
        fxaa: false, windFoliage: true, wetReflections: false, carReflections: false, volumetricLight: false,
        motionBlur: false, colorGrading: true
      });
    } else {
      Object.assign(state.gfx, {
        normalMaps: false, ibl: false, contactShadows: true, skyShader: false,
        fxaa: false, windFoliage: false, wetReflections: false, carReflections: false, volumetricLight: false,
        motionBlur: false, colorGrading: false
      });
    }
    storage.saveGfx(state.gfx);
    applyGfxFlags();
    menus.syncChipActive('quality', q);
    applyDPR();
  }

  function applyShaderPreset(preset) {
    state.shaderPreset = preset;
    pipeline.applyPreset(preset);
    menus.syncChipActive('shaderPreset', preset);
    hud.showToast(`🎨 Шейдер: ${C.SHADER_PRESETS[preset]?.label || preset}`);
  }

  function setWeather(w, toast = true) {
    state.weather = w;
    document.getElementById('badge-weather').textContent = C.WEATHER_NAMES[w];
    document.getElementById('btn-weather').textContent = C.WEATHER_ICONS[w];
    menus.syncChipActive('setWeather', w);
    menus.syncChipActive('startWeather', w);
    if (toast) hud.showToast(`${C.WEATHER_ICONS[w]} Погода: ${C.WEATHER_NAMES[w]}`);
  }

  function setTimeOfDay(val, toast = true) {
    state.timeOfDay = parseFloat(val);
    if (toast) {
      const lbl = state.timeOfDay < 0.2 ? 'Ночь' : state.timeOfDay < 0.35 ? 'Рассвет' : state.timeOfDay < 0.65 ? 'День' : 'Закат';
      hud.showToast(`🕒 ${lbl}`);
    }
  }

  function syncCabinVisibility() {
    const inCabin = state.camMode === 3;
    playerCar.cockpitGroup.visible = inCabin && state.vehicleType !== 'moto';
    const _sw = document.getElementById('speedo-wrap');
    if (_sw) _sw.style.opacity = (inCabin && state.vehicleType !== 'moto') ? '0' : '1';
    if (playerCar.exteriorCabinMeshes) {
      playerCar.exteriorCabinMeshes.forEach(m => { m.visible = !inCabin; });
    }
  }

  function cycleCamera() {
    state.camMode = (state.camMode + 1) % 4;
    syncCabinVisibility();
    document.getElementById('badge-cam').textContent = C.CAM_NAMES[state.camMode];
    hud.showToast(`📷 Камера: ${C.CAM_NAMES[state.camMode]}`);
    audio.playClick();
  }

  function resetRun() {
    state.x = C.PLAYER_START_X;
    state.y = 0;
    state.z = 0;
    state.vx = 0; state.yaw = 0; state.yawRate = 0; state.vLong = 0; state.vLat = 0; state.steerAngle = 0; state.steerAngleTarget = 0; state._prevVLong = 0; state.carHeading = 0; state.carYawRate = 0; state.suspRoll = 0; state.suspPitch = 0;
    state.speed = 0;
    state.roadSlope = 0;
    state.airY = 0; state.airVy = 0; state.airborne = false; state.jumpBonusGiven = false;
    state.steerInput = 0;
    state.steerTarget = 0;
    state.wheelSteer = 0;
    state.tiltSteer = 0;
    state.wheelSpin = 0;
    state.slipAngle = 0;
    state.handbrake = false;
    state.braking = false;
    state.pitch = 0;
    state.roll = 0;
    state.gear = 1;
    state.prevGear = 1;
    state.shiftFlash = 0;
    state.nitro = 100;
    state.nitroActive = false;
    state.health = 100;
    state.invulnTimer = 0;
    state.shakeTrauma = 0;
    state.distance = 0;
    state.score = 0;
    state.nearMisses = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.maxKmh = 0;
    state.driftTimer = 0;
    state.driftScore = 0;
    state.driftAngle = 0;
    state.driftActive = false;
    state.slipstreamTime = 0;
    state.speedBoost = 0;
    state.timeScale = 1;
    state.slowMoTimer = 0;
    state.hitFlash = 0;
    state.currentBiome = 'city';
    state.policeActive = false;
    state.policeTimer = 0;
    state.policeSpawnCooldown = 10;
    state.achieved = {};
    state.progressionDist = 0;
    state.legendTrophies = 0;
    state.randomTrafficTimer = 18;
    state.savedCurrentRun = false;
    if (state.trafficMode === 'progression') {
      state.trafficDensity = 10;
      syncTrafficLabels();
    setSteerScale(state.steerScale);
    setSteerSensitivity(state.steerSensitivity);
    }

    hud.updateHpBar();
    hud.updateBiomeBadge('city', C.CITY_TYPES[0].name);
    document.getElementById('combo-badge').classList.remove('show');
    player.root.position.set(state.x, 0, 0);
    player.root.rotation.set(0, 0, 0);
    window.CityDrive.forks.chosen.clear();
    window.CityDrive.forks.limits = null;
    window.CityDrive.forks.rebuild = z => world.rebuildAhead(z);
    world.reset();
    traffic.reset();
    powerups.reset();
    roadEvents.reset();
    chaseMode.reset();
    particles.clearMarks();
  }

  function startGame() {
    audio.init();
    audio.playClick();
    resetRun();
    state.phase = 'playing';
    document.getElementById('start-overlay').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('gameover-overlay').classList.add('hidden');
    document.getElementById('hud').classList.add('active');
    document.getElementById('minimap').classList.add('active');
    document.getElementById('speedo-wrap').classList.add('active');
    document.getElementById('fps-badge').style.opacity = '1';
    hud.showToast('Поехали! Впереди поля, деревня, лес, горы и мост');
  }

  function togglePause() {
    if (state.phase === 'playing') {
      state.phase = 'paused';
      document.getElementById('pause-overlay').classList.remove('hidden');
      audio.playClick();
    } else if (state.phase === 'paused') {
      state.phase = 'playing';
      document.getElementById('pause-overlay').classList.add('hidden');
      audio.playClick();
    }
  }

  function renderLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');
    if (!tbody) return;
    const list = storage.getLeaderboard();
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:8px 0;">Пока пусто — сохрани первый рекорд!</td></tr>';
      return;
    }
    tbody.innerHTML = list.map((row, idx) =>
      `<tr><td>${idx + 1}</td><td>${String(row.name || 'ACE').replace(/[<>]/g, '')}</td><td>${Math.floor(row.score || 0).toLocaleString('ru-RU')}</td><td>${Number(row.distKm || 0).toFixed(1)}</td><td>${row.trophies || 0}</td></tr>`
    ).join('');
  }

  function saveCurrentScore() {
    if (state.savedCurrentRun) return;
    const inp = document.getElementById('go-player-name');
    const name = ((inp && inp.value.trim()) || storage.getLastPlayerName() || 'ACE').toUpperCase().slice(0, 10);
    storage.saveLastPlayerName(name);
    storage.saveLeaderboardEntry({
      name,
      score: Math.floor(state.score),
      distKm: +(state.distance / 1000).toFixed(2),
      trophies: state.legendTrophies || 0,
      mode: state.trafficMode,
      vehicle: state.vehicleType
    });
    state.savedCurrentRun = true;
    const btn = document.getElementById('btn-save-score');
    if (btn) { btn.disabled = true; btn.textContent = 'Сохранено!'; }
    renderLeaderboard();
    hud.showToast('🏆 Результат сохранён в таблицу!', 'gold');
  }

  function setTrafficMode(mode) {
    state.trafficMode = mode;
    menus.syncChipActive('trafficMode', mode);
    menus.syncChipActive('trafficModePause', mode);
    if (mode === 'progression') {
      state.progressionDist = 0;
      state.trafficDensity = 10;
      traffic.trimToDensity();
      hud.showToast('📈 Трафик: Прогрессия (10% → 100%)', 'warm');
    } else if (mode === 'random') {
      state.randomTrafficTimer = 14;
      hud.showToast('🎲 Трафик: Случайный режим', 'warm');
    } else {
      hud.showToast('🎚 Трафик: Ручная настройка');
    }
    syncTrafficLabels();
  }

  function triggerGameOver() {
    state.phase = 'gameover';
    audio.playCrash();
    if (state.score > state.bestScore) {
      state.bestScore = Math.floor(state.score);
      storage.saveBest(state.bestScore);
    }
    document.getElementById('go-score').textContent = Math.floor(state.score).toLocaleString('ru-RU');
    document.getElementById('go-best').textContent = state.bestScore.toLocaleString('ru-RU');
    document.getElementById('go-dist').textContent = `${(state.distance / 1000).toFixed(2)} км`;
    document.getElementById('go-stats').textContent = `🏆 ${state.legendTrophies || 0} / ${Math.floor(state.maxKmh)} км/ч`;
    document.getElementById('menu-best').textContent = state.bestScore.toLocaleString('ru-RU');
    const nameInp = document.getElementById('go-player-name');
    if (nameInp) nameInp.value = storage.getLastPlayerName();
    const saveBtn = document.getElementById('btn-save-score');
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Сохранить'; }
    state.savedCurrentRun = false;
    renderLeaderboard();
    document.getElementById('gameover-overlay').classList.remove('hidden');
  }

  async function applyOrientation(mode) {
    state.orientationMode = mode;
    menus.syncChipActive('orientationMode', mode);
    const el = document.documentElement;
    try {
      if (mode === 'auto') {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
        hud.showToast('🔄 Ориентация: Авто');
      } else {
        if (!document.fullscreenElement && el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
        } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
          try { el.webkitRequestFullscreen(); } catch {}
        }
        if (screen.orientation && screen.orientation.lock) {
          await screen.orientation.lock(mode === 'landscape' ? 'landscape' : 'portrait');
          hud.showToast(mode === 'landscape' ? '📱 Горизонтальный режим' : '📱 Вертикальный режим', 'warm');
        } else {
          hud.showToast('⚠️ Браузер не поддерживает автоповорот экрана', 'danger');
        }
      }
    } catch {
      hud.showToast('ℹ️ Поверните телефон вручную или откройте на весь экран', 'warm');
    }
    setTimeout(applyDPR, 160);
    setTimeout(applyDPR, 450);
  }


  function setGameMode(mode) {
    state.gameMode = mode;
    menus.syncChipActive('gameMode', mode);
    if (mode === 'cop') {
      actions.setPaint(0x1d4ed8);
      hud.showToast('🚔 Режим «За копа» — догоняй нарушителя! (F — огонь)', 'warm');
    } else if (mode === 'escape') {
      hud.showToast('🚨 Режим «Погоня» — уходи от копа! (F — сброс масла/шипов)', 'danger');
    } else {
      hud.showToast('🛣 Свободный заезд');
    }
    chaseMode.updateHudBadge();
  }

  function chaseAction() {
    if (state.phase === 'playing' && chaseMode.triggerPlayerAction) chaseMode.triggerPlayerAction();
  }

  const actions = {
    startGame,
    togglePause,
    cycleCamera,
    cycleWeather: () => setWeather(C.WEATHER_LIST[(C.WEATHER_LIST.indexOf(state.weather) + 1) % C.WEATHER_LIST.length]),
    cycleTime: () => setTimeOfDay((state.timeOfDay + 0.18) % 1, false),
    toggleMute: () => {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      document.getElementById('btn-audio').textContent = state.muted ? '🔇' : '🔊';
    },
    toggleProfiler: toggleEl => {
      const next = !state.profilerVisible;
      profiler.setVisible(next);
      const el = toggleEl || document.getElementById('toggle-profiler');
      if (el) el.classList.toggle('on', next);
    },
    toggleBloom: toggleEl => {
      state.bloomEnabled = !state.bloomEnabled;
      if (toggleEl) toggleEl.classList.toggle('on', state.bloomEnabled);
      if (pipeline.bloomPass) pipeline.bloomPass.enabled = state.bloomEnabled;
    },
    toggleGfx: (key, toggleEl) => {
      state.gfx[key] = !state.gfx[key];
      storage.saveGfx(state.gfx);
      applyGfxFlags();
      if (toggleEl) toggleEl.classList.toggle('on', !!state.gfx[key]);
      if (key === 'webgl2') {
        hud.showToast('⚡ WebGL2 применится после перезагрузки страницы');
      }
    },
    setPaint: hex => {
      state.paintHex = hex;
      playerCar.paintMat.color.setHex(hex);
      playerMoto.paintMat.color.setHex(hex);
      document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('active', parseInt(s.dataset.hex, 10) === hex));
    },
    setVehicle: type => {
      state.vehicleType = type === 'moto' ? 'moto' : 'car';
      const isMoto = state.vehicleType === 'moto';
      playerCar.root.visible = !isMoto;
      playerMoto.root.visible = isMoto;
      player = isMoto ? playerMoto : playerCar;
      player.root.position.set(state.x, state.y + state.airY, state.z);
      syncCabinVisibility();
      applyGfxFlags();
      menus.syncChipActive('vehicleType', state.vehicleType);
      menus.syncChipActive('vehicleTypePause', state.vehicleType);
      hud.showToast(isMoto ? '🏍 Выбран мотоцикл' : '🚗 Выбран автомобиль');
    },
    setSteerScale,
    setSteerSensitivity,
    toggleVibration,
    setGameMode,
    chaseAction,
    setTrafficMode,
    saveCurrentScore,
    setTrafficDensity: val => {
      state.trafficDensity = Math.max(0, Math.min(100, Math.round(Number(val) / 5) * 5));
      traffic.trimToDensity();
      if (roadEvents.trimEmergency) roadEvents.trimEmergency();
      syncTrafficLabels();
    },
    applyControlMode: mode => {
      state.controlMode = mode;
      document.getElementById('steer-buttons').classList.toggle('hidden', mode !== 'buttons');
      document.getElementById('wheel-wrap').classList.toggle('visible', mode === 'wheel');
      menus.syncChipActive('controlMode', mode);
      menus.syncChipActive('controlModePause', mode);
    },
    applyQuality,
    applyShaderPreset,
    applyOrientation,
    setTimeOfDay,
    setWeather
  };

  controls.bindControls(actions);
  menus.initMenus(actions);
  window.addEventListener('resize', applyDPR);

  // ==================== ENVIRONMENT UPDATE ====================
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  function lerpCol(a, b, t, out) { tmpA.setHex(a); tmpB.setHex(b); return out.copy(tmpA).lerp(tmpB, t); }

  const _tmpCol = new THREE.Color(), _snowCol = new THREE.Color(0xdceaf5), _sunDir = new THREE.Vector3();
  const _lightningEl = document.getElementById('lightning-flash');
  let _lastFlash = '', _storm = 0, _neon = 0, _starsRolled = false;

  function updateEnvironment(dt) {
    if (state.autoCycle && state.phase === 'playing') {
      state.timeOfDay = (state.timeOfDay + state.daySpeed * dt) % 1;
      state.weatherTimer -= dt;
      if (state.weatherTimer <= 0) {
        setWeather(C.WEATHER_LIST[(C.WEATHER_LIST.indexOf(state.weather) + 1 + Math.floor(Math.random() * 2)) % C.WEATHER_LIST.length], false);
        state.weatherTimer = 32 + Math.random() * 18;
      }
    }

    const spB = Math.min(1, dt * 0.72);
    ['rain', 'fog', 'snow', 'storm'].forEach(k => {
      const target = (state.weather === k || (k === 'rain' && state.weather === 'storm')) ? 1 : 0;
      state.weatherBlend[k] += (target - state.weatherBlend[k]) * spB;
    });

    const t = state.timeOfDay;
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const sunY = Math.sin(sunAngle), sunX = Math.cos(sunAngle) * 0.65;
    const sunDir = _sunDir.set(sunX, sunY, -0.58).normalize();
    skyMat.uniforms.sunDir.value.copy(sunDir);

    const night = Math.max(0, Math.min(1, (-sunY + 0.12) / 0.45));
    state.night = night;
    if (night < 0.05) _starsRolled = false;
    else if (!_starsRolled) { _starsRolled = true; skyMat.uniforms.uStarAmt.value = Math.random() < 0.6 ? 1 : 0; }
    const sunset = Math.max(0, 1 - Math.abs(sunY - 0.08) / 0.28) * (1 - night * 0.3);
    const overcast = Math.max(state.weatherBlend.rain * 0.75, state.weatherBlend.fog * 0.65, state.weatherBlend.snow * 0.55);

    if (skyMat.uniforms.uTime) skyMat.uniforms.uTime.value = (performance.now() * 0.001);
    if (skyMat.uniforms.uNight) skyMat.uniforms.uNight.value = night;
    if (skyMat.uniforms.uOvercast) skyMat.uniforms.uOvercast.value = overcast;
    if (skyMat.uniforms.uCloudCover) skyMat.uniforms.uCloudCover.value = Math.min(1.0, 0.35 + (state.weatherBlend.rain || 0) * 0.45 + (state.weatherBlend.snow || 0) * 0.35);

    lerpCol(0x1744a6, 0x010205, night, skyMat.uniforms.topColor.value);
    lerpCol(0x60a5fa, 0x03060f, night, skyMat.uniforms.midColor.value);
    lerpCol(0xbadcf8, 0x050914, night, skyMat.uniforms.bottomColor.value);
    if (sunset > 0.01) {
      skyMat.uniforms.topColor.value.lerp(_tmpCol.set(0x3b2f63), sunset * 0.6);
      skyMat.uniforms.midColor.value.lerp(_tmpCol.set(0xd97706), sunset * 0.72);
      skyMat.uniforms.bottomColor.value.lerp(_tmpCol.set(0xfdba74), sunset * 0.78);
    }
    if (overcast > 0.01) {
      const ov = night > 0.5 ? 0x04070e : 0x64748b;
      skyMat.uniforms.topColor.value.lerp(_tmpCol.set(ov), overcast * 0.72);
      skyMat.uniforms.midColor.value.lerp(_tmpCol.set(ov), overcast * 0.66);
      skyMat.uniforms.bottomColor.value.lerp(_tmpCol.set(night > 0.5 ? 0x080e1a : 0x94a3b8), overcast * 0.76);
    }

    if (state.weather === 'storm' && state.phase !== 'paused') {
      state.nextLightning -= dt;
      if (state.nextLightning <= 0) {
        state.lightningAlpha = 0.88;
        state.nextLightning = 3.5 + Math.random() * 6.5;
        addShake(0.28);
        audio.playThunder();
      }
    }
    if (state.lightningAlpha > 0) state.lightningAlpha = Math.max(0, state.lightningAlpha - dt * 2.8);
    const _flash = state.lightningAlpha.toFixed(2);
    if (_flash !== _lastFlash) { _lightningEl.style.opacity = _flash; _lastFlash = _flash; }

    sunLight.position.set(player.root.position.x + sunDir.x * 80, player.root.position.y + Math.max(18, Math.abs(sunDir.y) * 85), player.root.position.z + sunDir.z * 80);
    sunLight.target.position.set(player.root.position.x, player.root.position.y, player.root.position.z - 20);
    const _inTun = state.currentBiome === 'tunnel';
    sunLight.intensity = _inTun ? 0.02 : (Math.max(0.11, (1 - night) * 2.45 * (1 - overcast * 0.52)) + state.lightningAlpha * 3.0);
    sunLight.color.setHex(night > 0.6 ? 0x93c5fd : sunset > 0.3 ? 0xffb36b : 0xfff5e0);
    if (window.CityDrive.atmoUniforms) {
      window.CityDrive.atmoUniforms.uAtmoSunDir.value.copy(sunDir);
      window.CityDrive.atmoUniforms.uAtmoSunCol.value.copy(sunLight.color);
      window.CityDrive.atmoUniforms.uAtmoSkyCol.value.copy(skyMat.uniforms.midColor.value);
      window.CityDrive.atmoUniforms.uAtmoStrength.value = _inTun ? 0.0 : (state.gfx.skyShader ? (0.48 + (1 - night) * 0.62) * (1 - overcast * 0.35) : 0.0);
      window.CityDrive.atmoUniforms.uRoadWetness.value = state.weatherBlend.rain || 0;
      if (window.CityDrive.atmoUniforms.uSnowAmt) window.CityDrive.atmoUniforms.uSnowAmt.value = state.weatherBlend.snow || 0;
      if (window.CityDrive.atmoUniforms.uInTunnel) window.CityDrive.atmoUniforms.uInTunnel.value = _inTun ? 1.0 : 0.0;
      if (window.CityDrive.atmoUniforms.uLampOn) window.CityDrive.atmoUniforms.uLampOn.value = ((state.currentBiome === 'city' || state.currentBiome === 'bridge') ? Math.max(night, (state.weatherBlend.rain || 0) * 0.58, (state.weatherBlend.fog || 0) * 0.52) : 0.0);
      window.CityDrive.atmoUniforms.uRoadOffsetZ.value = state.z;
    }

    // Dynamically dim daylight sky IBL reflections at night & inside tunnels so real lamps shine vividly!
    const envDayFactor = _inTun ? 0.14 : (Math.max(0.18, (1 - night * 0.78) * (1 - overcast * 0.32)) + state.lightningAlpha * 0.75);
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = state.gfx.ibl ? envDayFactor : 0.0;
    }
    const _useCube = !!state.gfx.carReflections && !!carCubeRT;
    if (window.CityDrive.atmoUniforms && window.CityDrive.atmoUniforms.uUseCubeRefl) {
      window.CityDrive.atmoUniforms.uUseCubeRefl.value = _useCube ? 1.0 : 0.0;
    }
    if (player && player.paintMat) {
      player.paintMat.envMapIntensity = state.gfx.ibl ? (_useCube ? 1.45 : (envDayFactor * 2.05)) : 0.0;
    }
    if (player && player.glassMat) {
      player.glassMat.envMapIntensity = state.gfx.ibl ? (_useCube ? 1.65 : (envDayFactor * 2.40)) : 0.0;
    }

    // Sweep real overhead PointLights across the car when driving under tunnel lamps or city/bridge streetlights
    const _carX = (terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0) + state.x;
    const _hasStreetlamps = (state.currentBiome === 'city' || state.currentBiome === 'bridge') && Math.max(night, (state.weatherBlend.rain || 0) * 0.58, (state.weatherBlend.fog || 0) * 0.52) > 0.06;
    if (_inTun) {
      // Exact 14m sync with populateTunnel ceiling fixtures (short shadowed gaps between lit pools!)
      const sp = 14.0;
      const baseZ = Math.round(state.z / sp) * sp;
      overheadLampA.color.setHex(0xffc878);
      overheadLampB.color.setHex(0xffc878);
      overheadLampA.distance = 16;
      overheadLampB.distance = 16;
      overheadLampA.decay = 1.65;
      overheadLampB.decay = 1.65;
      overheadLampA.position.set(_carX, state.y + 7.4, baseZ);
      overheadLampB.position.set(_carX, state.y + 7.4, baseZ - sp);
      overheadLampA.intensity = 28.0;
      overheadLampB.intensity = 28.0;
      if (sharedTex.lampPoolMat) sharedTex.lampPoolMat.opacity = 0.62;
    } else if (_hasStreetlamps) {
      const sp = 20.0;
      const baseZ = Math.round(state.z / sp) * sp;
      const lOn = Math.max(night, (state.weatherBlend.rain || 0) * 0.58, (state.weatherBlend.fog || 0) * 0.52);
      const lInt = lOn * 22.0;
      const sideX = (Math.floor(Math.abs(baseZ) / sp) % 2 === 0 ? -1 : 1) * 7.2;
      overheadLampA.color.setHex(0xffd28a);
      overheadLampB.color.setHex(0xffd28a);
      overheadLampA.position.set(_carX - state.x + sideX, state.y + 7.6, baseZ);
      overheadLampB.position.set(_carX - state.x - sideX, state.y + 7.6, baseZ - sp);
      overheadLampA.distance = 26;
      overheadLampB.distance = 26;
      overheadLampA.decay = 1.35;
      overheadLampB.decay = 1.35;
      overheadLampA.intensity = lInt;
      overheadLampB.intensity = lInt;
    } else {
      overheadLampA.intensity = 0;
      overheadLampB.intensity = 0;
    }

    hemiLight.intensity = _inTun ? 0.06 : (0.11 + (1 - night) * 0.48 + state.lightningAlpha * 0.5);
    hemiLight.intensity *= 1 - 0.3 * _neon;
    hemiLight.color.copy(skyMat.uniforms.midColor.value);
    if (_inTun) { scene.fog.color.setHex(0x141210); } else { scene.fog.color.copy(skyMat.uniforms.bottomColor.value); }
    scene.fog.density = 0.0024 + state.weatherBlend.fog * 0.011 + state.weatherBlend.rain * 0.0026 + state.weatherBlend.snow * 0.0032 + night * 0.001;
    _storm += ((state.currentBiome === 'desert' ? 1 : 0) - _storm) * Math.min(1, dt * 0.8);
    _neon += ((state.currentBiome === 'neon' ? 1 : 0) - _neon) * Math.min(1, dt * 0.8);
    if (_storm > 0.01) {
      const gust = terrain.smoothstep(0.55, 0.95, Math.sin(performance.now() * 0.00018));
      scene.fog.color.lerp(_tmpCol.set(0xd7a870), _storm * (0.3 + 0.5 * gust));
      scene.fog.density += _storm * gust * 0.005;
      skyMat.uniforms.topColor.value.lerp(_tmpCol.set(0xb08456), _storm * (0.25 + 0.4 * gust));
      skyMat.uniforms.bottomColor.value.lerp(_tmpCol.set(0xd9b07a), _storm * (0.35 + 0.4 * gust));
    }
    if (_neon > 0.01) {
      scene.fog.color.lerp(_tmpCol.set(0x1a0b2e), _neon);
      skyMat.uniforms.topColor.value.lerp(_tmpCol.set(0x050214), _neon);
      skyMat.uniforms.bottomColor.value.lerp(_tmpCol.set(0x3b1259), _neon);
      sunLight.intensity *= 1 - 0.75 * _neon;
    }
    renderer.toneMappingExposure = 1.04 - night * 0.16 - overcast * 0.06;
    if (pipeline.gradePass && pipeline.gradePass.uniforms.uExposure) pipeline.gradePass.uniforms.uExposure.value = renderer.toneMappingExposure;
    starMat.opacity = Math.max(0, (night - 0.22) * 1.48 * (1 - overcast));
    stars.position.set(0, state.y * 0.2, state.z);

    const rainAmt = state.weatherBlend.rain;
    const snowAmt = state.weatherBlend.snow;
    const fogAmt = state.weatherBlend.fog;
    // Ambient city lights turn on at dusk/night/bad weather
    const lightOn = Math.max(night, rainAmt * 0.58, fogAmt * 0.52);
    // Realistic headlights: LOW BEAM in dusk/dawn, brighter LONG-THROW HIGH BEAM at night!
    const tunnelBeam = _inTun ? 1.0 : 0.0;
    const lowBeam = Math.max(terrain.smoothstep(0.18, 0.36, night), tunnelBeam * 0.9);
    const highBeam = Math.max(terrain.smoothstep(0.56, 0.78, night), tunnelBeam * 0.85);
    const headOn = Math.max(lowBeam * 0.68, highBeam);

    sharedTex.buildingMaterials.forEach(m => { m.emissiveIntensity = 0.08 + lightOn * 1.15; });
    sharedTex.lampPoolMat.opacity = _inTun ? 0.62 : (lightOn * (0.58 + rainAmt * 0.34));
    sharedTex.beamMat.opacity = 0;
    traffic.headHaloMat.opacity = lowBeam * 0.30 + highBeam * 0.28;
    sharedTex.headlightPoolMat.opacity = lowBeam * (0.48 + rainAmt * 0.22) + highBeam * (0.55 + rainAmt * 0.16);

    if (player.headlightSpots) {
      // Three.js r180 physical light decay=2 dims headlights sharply; tune decay=0.85 + luminous intensity for 70-160m throw!
      const spotIntensity = lowBeam * 14.0 + highBeam * 22.0 + state.lightningAlpha * 0.8;
      const spotDist = 72 + highBeam * 92;
      const targetZ = -22 - highBeam * 28;
      const targetY = -0.75 + highBeam * 0.25;
      const bounceIntensity = lowBeam * 2.4 + highBeam * 2.2;
      for (let i = 0; i < player.headlightSpots.length; i++) {
        const l = player.headlightSpots[i];
        if (typeof l.decay === 'number') l.decay = 0.85;
        if (l.isPointLight) {
          l.intensity = bounceIntensity;
          l.distance = 22;
        } else {
          l.intensity = spotIntensity;
          l.distance = spotDist;
          l.angle = Math.max(l.angle || 0.45, 0.50);
          l.penumbra = 0.68;
          l.color.setHex(0xfff1d6).lerp(_tmpCol.set(0xf4f9ff), highBeam * 0.8);
          if (l.target) {
            l.target.position.y = targetY;
            l.target.position.z = targetZ;
          }
        }
      }
    }

    // Dynamic snowy road with tire tracks + snow-covered biomes!
    const inTunnelNow = state.currentBiome === 'tunnel';
    // Smooth shader-based snow & rain cross-fade (zero hard texture popping!)
    if (sharedTex.roadMat.map !== sharedTex.asphaltTex) {
      sharedTex.roadMat.map = sharedTex.asphaltTex;
      sharedTex.roadMat.needsUpdate = true;
    }
    const useSnowRoad = snowAmt > 0.5;
    const snowCol = _snowCol;
    sharedTex.groundCityMat.color.setHex(0x202936).lerp(snowCol, snowAmt * 0.78);
    sharedTex.groundFieldMat.color.setHex(0xffffff).lerp(snowCol, snowAmt * 0.85);
    sharedTex.groundVillageMat.color.setHex(0x456b32).lerp(snowCol, snowAmt * 0.88);
    sharedTex.groundForestMat.color.setHex(0xffffff).lerp(snowCol, snowAmt * 0.82);
    sharedTex.groundMountainMat.color.setHex(0xffffff).lerp(snowCol, snowAmt * 0.62);
    sharedTex.treeFoliageMat.color.setHex(0x2f6b3e).lerp(snowCol, snowAmt * 0.65);
    sharedTex.pineMat.color.setHex(0x1e4d36).lerp(snowCol, snowAmt * 0.58);
    sharedTex.pineDarkMat.color.setHex(0x163b29).lerp(snowCol, snowAmt * 0.58);
    sharedTex.roofRedMat.color.setHex(0xffffff).lerp(snowCol, snowAmt * 0.72);
    sharedTex.roofSlateMat.color.setHex(0xffffff).lerp(snowCol, snowAmt * 0.72);
    sharedTex.hayMat.color.setHex(0xd4a942).lerp(snowCol, snowAmt * 0.68);

    // Wet reflective & snowy asphalt in rain/snow — UNIFIED across main road & city intersections!
    const roadRough = 0.86 - rainAmt * 0.71 - (useSnowRoad ? 0.08 : 0);
    const effRainRoad = rainAmt;
    const effSnowRoad = snowAmt;
    const roadRoughEff = roadRough;
    const roadMetal = 0.08 + effRainRoad * 0.52;
    const roadEnv = state.gfx.ibl ? (0.25 + effRainRoad * 1.45) : 0.0;
    [sharedTex.roadMat, sharedTex.crossRoadMat, sharedTex.intersectionBoxMat].forEach(rm => {
      if (!rm) return;
      rm.roughness = roadRoughEff;
      rm.metalness = roadMetal;
      rm.envMapIntensity = roadEnv;
      rm.color.setHex(0xffffff).lerp(_tmpCol.set(0x8896a8), effRainRoad * 0.65);
      if (rm !== sharedTex.roadMat) {
        rm.color.lerp(snowCol, effSnowRoad * 0.68);
      }
    });
    sharedTex.roofRedMat.roughness = 0.66 - rainAmt * 0.42;
    sharedTex.roofSlateMat.roughness = 0.62 - rainAmt * 0.40;

    // Nighttime blurred red taillight smear trails (parented to active vehicle bodyPivot)
    if (tailTrailGroup.parent !== player.bodyPivot) {
      player.bodyPivot.add(tailTrailGroup);
    }
    const trailOpacity = terrain.smoothstep(0.26, 0.62, night) * Math.min(1, state.speed / 22) * (state.braking ? 0.62 : 0.38);
    tailTrailMat.opacity = trailOpacity;
    tailTrailHaloMat.opacity = trailOpacity * 0.42;
    tailTrailGroup.visible = trailOpacity > 0.015;
    if (tailTrailGroup.visible) {
      const trailLen = 1.8 + Math.min(9.5, state.speed * 0.13) + (state.nitroActive ? 3.2 : 0);
      const isMotoT = state.vehicleType === 'moto';
      const lampY = isMotoT ? 0.96 : 0.71;
      const lampZ = isMotoT ? 1.14 : 2.30;
      const spreadX = isMotoT ? 0.0 : 0.68;
      tailTrailGroup.position.set(0, lampY, lampZ + trailLen * 0.5);
      tailTrailGroup.rotation.set(0, 0, 0);
      tailTrailL.position.set(-spreadX, 0, 0);
      tailTrailR.position.set(spreadX, 0, 0);
      tailTrailR.visible = !isMotoT;
      tailTrailL.scale.set(isMotoT ? 0.72 : 1.0, 1, trailLen);
      tailTrailR.scale.set(1.0, 1, trailLen);
    }
    if (pipeline.gradePass && pipeline.gradePass.uniforms.uTime) {
      pipeline.gradePass.uniforms.uTime.value = performance.now() * 0.001;
    }

    // Volumetric headlight God Rays (night / fog / rain / snow)
    if (player.volumetricBeamMat) {
      const volStr = state.gfx.volumetricLight
        ? headOn * (0.14 + fogAmt * 0.24 + rainAmt * 0.14 + snowAmt * 0.16)
        : 0;
      player.volumetricBeamMat.opacity = volStr;
    }

    // Wet puddle reflection overlay
    wetReflectMesh.visible = !inTunnelNow && !!state.gfx.wetReflections && rainAmt > 0.04;
    if (wetReflectMesh.visible) {
      wetReflectMesh.position.set(terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z - 42) : 0, state.y + 0.055, state.z - 42);
      wetReflectMesh.rotation.x = -Math.PI / 2 + Math.atan(state.roadSlope);
      wetReflectMat.uniforms.uTime.value = performance.now() * 0.001;
      wetReflectMat.uniforms.uRainAmt.value = rainAmt;
      wetReflectMat.uniforms.uNightAmt.value = night;
      wetReflectMat.uniforms.uSkyColor.value.copy(skyMat.uniforms.midColor.value);
      wetReflectMat.uniforms.uOffsetZ.value = state.z;
    }

    // Biome LUT tint & speed-reactive radial motion blur
    if (pipeline.gradePass) {
      const lut = pipeline.gradePass.uniforms.uLutTint.value;
      if (state.currentBiome === 'fields') lut.set(1.04, 1.02, 0.94);
      else if (state.currentBiome === 'village') lut.set(1.03, 1.01, 0.96);
      else if (state.currentBiome === 'forest') lut.set(0.96, 1.03, 0.97);
      else if (state.currentBiome === 'mountains') lut.set(0.95, 0.99, 1.05);
      else if (state.currentBiome === 'tunnel') lut.set(1.04, 0.96, 0.86);
      else if (state.currentBiome === 'bridge') lut.set(0.98, 1.01, 1.04);
      else lut.set(1.0, 1.0, 1.02);
      const speedNormMb = Math.max(0, Math.min(1, (state.speed - 18) / 58));
      const nitroTarget = state.nitroActive ? 1.0 : 0.0;
      state.nitroVisual = (state.nitroVisual || 0) + (nitroTarget - (state.nitroVisual || 0)) * Math.min(1, dt * (state.nitroActive ? 7.5 : 3.6));
      if (pipeline.gradePass.uniforms.uNitro) {
        pipeline.gradePass.uniforms.uNitro.value = state.nitroVisual;
      }
      pipeline.gradePass.uniforms.uMotionBlur.value = state.gfx.motionBlur
        ? speedNormMb * (state.nitroActive ? 1.0 : 0.62)
        : 0.0;
    }

    // Instanced swaying grass
    if (grassSystem) {
      grassSystem.update(state.z, performance.now() * 0.001, snowAmt, scene.fog.color, scene.fog.density, !!state.gfx.windFoliage);
    }
    sharedTex.beaconMat.color.setHex(Math.sin(performance.now() * 0.006) > 0.2 ? 0xff1f1f : 0x440000);

    if (pipeline.bloomPass && state.bloomEnabled) {
      pipeline.bloomPass.strength = (state.quality === 'ultra' ? 0.28 : state.quality === 'med' ? 0.16 : 0.22) + night * 0.42 + state.lightningAlpha * 0.5 + (state.nitroVisual || 0) * 0.18;
    }

    // Parallax update
    const horizonBiome = terrain.getHorizonBiomeAtZ ? terrain.getHorizonBiomeAtZ(state.z) : state.currentBiome;
    parallax.update(dt, (terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0) + state.x, state.y, state.z, horizonBiome, night, overcast, skyMat.uniforms.bottomColor.value);

    // Precipitation
    const pArr = precipGeo.attributes.position.array;
    const isRain = state.weatherBlend.rain > 0.05, isSnow = state.weatherBlend.snow > 0.05;
    rainMat.uniforms.uOpacity.value = inTunnelNow ? 0 : state.weatherBlend.rain * (0.72 + state.weatherBlend.storm * 0.24);
    rainMat.uniforms.uColor.value.setHex(night > 0.45 ? 0x9ab8df : 0xdaf0ff);
    snowMat.opacity = inTunnelNow ? 0 : state.weatherBlend.snow * 0.88;
    if (isSnow) {
      const nowS = performance.now() * 0.0018;
      for (let i = 0; i < PRECIP_COUNT; i++) {
        pArr[i * 3 + 1] -= 4.2 * dt;
        pArr[i * 3 + 2] += state.speed * 0.14 * dt;
        pArr[i * 3] += Math.sin(nowS + i * 0.73) * 1.55 * dt;
        if (pArr[i * 3 + 1] < 0) { pArr[i * 3 + 1] = 24; pArr[i * 3] = (Math.random() - 0.5) * 48; }
        if (pArr[i * 3 + 2] > 10) pArr[i * 3 + 2] = -52;
      }
      precipGeo.attributes.position.needsUpdate = true;
    }
    if (isRain && !inTunnelNow) {
      const rlArr = rainLineGeo.attributes.position.array;
      const streakZ = Math.min(3.4, 0.22 + state.speed * 0.048);
      const streakX = -0.10 - state.steerInput * 0.25;
      const fallBase = 36 + state.weatherBlend.storm * 12;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const s4 = i * 4;
        const rnd = rainSeeds[s4 + 3];
        let rx = rainSeeds[s4];
        let ry = rainSeeds[s4 + 1] - fallBase * (0.78 + rnd * 0.35) * dt;
        let rz = rainSeeds[s4 + 2] + (state.speed * 0.42 + 4.0) * dt;
        if (ry < -0.5) { ry = 21 + Math.random() * 4; rx = (Math.random() - 0.5) * 44; }
        if (rz > 10) { rz = -50 - Math.random() * 6; rx = (Math.random() - 0.5) * 44; }
        rainSeeds[s4] = rx; rainSeeds[s4 + 1] = ry; rainSeeds[s4 + 2] = rz;

        const w = 0.022 + rnd * 0.026; // crisp variable thickness (never 1px flat wires!)
        const h = (1.15 + rnd * 1.15);
        const tx = rx + streakX * rnd, ty = ry + h, tz = rz - streakZ * rnd;
        const b = i * 12;
        // Head (bottom leading tip, uv.y=0)
        rlArr[b]     = rx - w; rlArr[b + 1] = ry; rlArr[b + 2] = rz;
        rlArr[b + 3] = rx + w; rlArr[b + 4] = ry; rlArr[b + 5] = rz;
        // Tail (top trailing edge, uv.y=1)
        rlArr[b + 6] = tx - w * 0.55; rlArr[b + 7] = ty; rlArr[b + 8] = tz;
        rlArr[b + 9] = tx + w * 0.55; rlArr[b + 10] = ty; rlArr[b + 11] = tz;
      }
      rainLineGeo.attributes.position.needsUpdate = true;
    }
    const envCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0;
    rainPoints.visible = !inTunnelNow && rainAmt > 0.02;
    snowPoints.visible = !inTunnelNow && snowAmt > 0.02;
    rainPoints.position.set(envCurveX + state.x, state.y, state.z);
    snowPoints.position.set(envCurveX + state.x, state.y, state.z);
    skyMesh.position.set(envCurveX + state.x, state.y, state.z);

    if (isRain && !inTunnelNow && state.camMode === 3) {
      state.wiperPhase += dt * (4.2 + state.weatherBlend.storm * 2.2);
      const sw = (Math.sin(state.wiperPhase) * 0.5 + 0.5) * 1.35;
      player.wiperLPivot.rotation.z = sw;
      player.wiperRPivot.rotation.z = sw;
    }
    hud.updateRainGlass(dt, inTunnelNow ? 0 : state.weatherBlend.rain);

    const hrs = Math.floor(t * 24), mins = Math.floor((t * 24 - hrs) * 60);
    const period = t < 0.2 || t > 0.83 ? 'Ночь' : t < 0.34 ? 'Рассвет' : t < 0.67 ? 'День' : 'Закат';
    document.getElementById('badge-time').textContent = `${period} ${String(hrs).padStart(2, '0')}:${String(Math.floor(mins / 10) * 10).padStart(2, '0')}`;
    document.getElementById('btn-time').textContent = night > 0.55 ? '🌙' : sunset > 0.35 ? '🌅' : '☀️';
  }

  // ==================== PHYSICS & CAMERA ====================
  let frameCount = 0;

  function updatePhysics(dt) {
    const gasHeld = state.keys['KeyW'] || state.keys['ArrowUp'] || state.touch.gas || state.autoGas;
    const brakeHeld = state.keys['KeyS'] || state.keys['ArrowDown'] || state.touch.brake;
    const handbrakeHeld = !!state.keys['Space'] || !!state.touch.handbrake;
    state.handbrake = handbrakeHeld;
    state.braking = brakeHeld || handbrakeHeld;

    player.taillightMat.color.setHex(state.braking ? 0xff2525 : 0xaa1111);
    player.tailHaloMat.opacity = state.braking ? 0.9 : 0.35;

    if (state.nitroActive && state.nitro > 0.5) {
      state.nitro = Math.max(0, state.nitro - dt * 22);
      addShake(0.025 * dt * 60);
    } else {
      state.nitro = Math.min(100, state.nitro + dt * 5.2);
      if (state.nitro <= 0.5) state.nitroActive = false;
    }

    // Slope gravity effect (slightly slows uphill, accelerates downhill)
    const slopeGravity = -state.roadSlope * 11.5;

    const nitroMult = state.nitroActive ? 1.28 : 1.0;
    const maxSpeed = (state.nitroActive ? 94 : 76) + state.speedBoost * 3.0;
    if (brakeHeld) {
      state.speed = Math.max(0, state.speed - dt * 18.5);
    } else if (gasHeld) {
      const accel = (state.speed < 18 ? 9.4 : 6.4) * nitroMult;
      state.speed = Math.min(maxSpeed, Math.max(0, state.speed + (accel + slopeGravity * 0.25) * dt));
    } else {
      state.speed = Math.max(0, state.speed - (2.2 + state.speed * 0.035) * dt + slopeGravity * 0.3 * dt);
    }
    if (handbrakeHeld) state.speed = Math.max(0, state.speed - dt * 5.8);
    state.speed = Math.max(0, state.speed - state.speed * 0.008 * dt);

    // Lateral grip, speed- & surface-dependent drift physics
    const wetLoss = state.currentBiome === 'tunnel' ? 0 : (state.weatherBlend.rain * 0.28 + state.weatherBlend.storm * 0.14 + state.weatherBlend.snow * 0.44);
    const onCurb = !window.CityDrive.forks.limits && Math.abs(state.x) > C.CURB_X;
    const surfaceGrip = Math.max(0.32, 1 - wetLoss - (onCurb ? 0.18 : 0));
    const speedNorm = Math.min(1, state.speed / 76);
    const isDriftSlip = !state.airborne && state.speed > 18 && Math.abs(state.steerInput) > 0.35 && (handbrakeHeld || Math.abs(state.vx) > (surfaceGrip < 0.78 ? 3.2 : 6.2));

    const motoBonus = state.vehicleType === 'moto' ? 1.22 : 1.0;
    const sensMult = (state.steerSensitivity || 112) / 100;
    const isMotoPhys = state.vehicleType === 'moto';
    const curveForce = (terrain.getRoadCurvature ? terrain.getRoadCurvature(state.z) : 0) * state.speed * state.speed * 0.036;

    if (isMotoPhys) {
      // Motorcycle physics (100% preserved untouched!)
      const steerAccel = (34.0 + speedNorm * 22.0) * motoBonus * sensMult * state.steerInput * Math.max(0.62, surfaceGrip) * (handbrakeHeld ? 1.35 : 1);
      state.vx += (steerAccel + curveForce) * dt;
      const lateralDamping = handbrakeHeld ? 1.25 : (isDriftSlip ? (2.2 * surfaceGrip) : (5.4 * surfaceGrip));
      state.vx *= Math.exp(-lateralDamping * dt);
      const maxVx = (13.8 + speedNorm * 14.5) * (handbrakeHeld ? 1.36 : isDriftSlip ? 1.18 : 1);
      state.vx = Math.max(-maxVx, Math.min(maxVx, state.vx));
    } else {
      // ==================== CAR BICYCLE MODEL (grip-limited, grounded highway feel) ====================
      const WHEELBASE = 2.85;       // Car wheelbase (m)
      const STEER_SMOOTH = 12.5;    // Crisp steering rack response
      const MAX_STEER_LOW = 0.46;   // Visual/low-speed front wheel lock (~26 deg)
      const MAX_STEER_HIGH = 0.13;  // High-speed wheel lock (~7.4 deg)
      const MAX_LAT_ACCEL = 22.5;   // Peak cornering grip (arcade-sporty highway feel)
      const YAW_SMOOTH = 10.5;      // Responsive chassis yaw-rate inertia
      const BASE_GRIP = 0.94;       // Base tire grip
      const LAT_DAMP_K = 10.0;      // Tire lateral traction damping
      const HB_YAW_KICK = 1.05;     // Controlled handbrake rotation kick
      const MAX_YAW_NORMAL = 0.24;  // Grounded highway heading limit (~13.8 deg)
      const MAX_YAW_HB = 0.42;      // Controlled drift heading limit (~24 deg)
      const RETURN_YAW_K = 6.8;     // Natural self-aligning torque when wheel released

      if (typeof state.yaw !== 'number') {
        state.yaw = 0; state.yawRate = 0;
        state.vLong = state.speed; state.vLat = 0;
        state.steerAngle = 0; state.steerAngleTarget = 0;
        state._prevVLong = state.speed;
      }

      // 1) Keep longitudinal speed synced with throttle/brake/slope update
      let vLong = state.speed;
      const cosY0 = Math.cos(state.yaw);
      const sinY0 = Math.sin(state.yaw);
      const vzWorld = -state.speed;
      let vLat = state.vx * cosY0 - vzWorld * sinY0;

      // 2) Tire grip modifiers (computed BEFORE yaw rate so grip actually limits turning!)
      let grip = BASE_GRIP;
      const inTun = state.currentBiome === 'tunnel';
      if (handbrakeHeld) grip *= 0.48;
      if (!inTun && state.weatherBlend.rain > 0.2) grip *= (1 - 0.22 * state.weatherBlend.rain);
      if (!inTun && state.weatherBlend.snow > 0.2) grip *= (1 - 0.42 * state.weatherBlend.snow);
      if (!inTun && state.weatherBlend.storm > 0.2) grip *= (1 - 0.26 * state.weatherBlend.storm);
      if (state.braking) grip *= 1.06;
      if (state.nitroActive) grip *= 0.94;
      if (onCurb) grip *= 0.85;

      // 3) Speed-sensitive front wheel steering angle (visual & bicycle input)
      const kmh = Math.abs(vLong) * 3.6;
      const spdN = Math.min(1, kmh / 220);
      const maxSteerAngle = THREE.MathUtils.lerp(MAX_STEER_LOW, MAX_STEER_HIGH, Math.pow(spdN, 0.72)) * sensMult;
      // Faster counter-steer response when actively straightening out / dodging curb
      // (Three.js signs: left input -1 corresponds to positive yaw)
      const isCounterSteer = state.steerInput * state.yaw > 0.015;
      const steerLerp = 1 - Math.exp(-dt * (isCounterSteer ? STEER_SMOOTH * 1.6 : STEER_SMOOTH));
      // Invert sign for Three.js (+Y CCW): left input (-1) -> positive wheel angle
      state.steerAngleTarget = -state.steerInput * maxSteerAngle;
      state.steerAngle += (state.steerAngleTarget - state.steerAngle) * steerLerp;

      // 4) Grip-limited bicycle model yaw rate (prevents 10G instant snapping at highway speed!)
      const rawYawRate = (vLong / WHEELBASE) * Math.tan(state.steerAngle);
      const maxYawRateFromGrip = (MAX_LAT_ACCEL * grip) / Math.max(4.5, Math.abs(vLong));
      const clampedYawRate = Math.max(-maxYawRateFromGrip, Math.min(maxYawRateFromGrip, rawYawRate));
      const yawLerp = 1 - Math.exp(-dt * (isCounterSteer ? YAW_SMOOTH * 1.65 : YAW_SMOOTH));
      state.yawRate += (clampedYawRate - state.yawRate) * yawLerp;

      // Handbrake kicks rear out into a controlled drift (without unrecoverable spinout)
      if (handbrakeHeld && kmh > 40) {
        state.yawRate += state.steerAngle * HB_YAW_KICK * dt * Math.min(1.5, vLong / 35);
      }

      // Apply yaw when steering, and self-align straight cleanly when released
      if (Math.abs(state.steerInput) > 0.03) {
        state.yaw += state.yawRate * dt;
      } else if (!handbrakeHeld) {
        state.yaw *= Math.exp(-dt * RETURN_YAW_K);
        state.yawRate *= Math.exp(-dt * (RETURN_YAW_K + 1.5));
      } else {
        state.yaw += state.yawRate * dt;
        state.yaw *= Math.exp(-dt * 1.8);
      }
      const yawCap = handbrakeHeld ? MAX_YAW_HB : MAX_YAW_NORMAL;
      state.yaw = Math.max(-yawCap, Math.min(yawCap, state.yaw));

      // 5) Lateral tire traction damping (keeps car planted, slight slip only on wet/snow/handbrake)
      const latDamp = 1 - Math.exp(-dt * LAT_DAMP_K * grip);
      vLat *= (1 - latDamp);
      // Couple lateral scrub into slight longitudinal drag
      vLong *= Math.max(0, 1 - (Math.abs(vLat) / 480) * dt * grip);

      // 6) Local axes -> road-frame velocity (car actually tracks the direction its nose points!)
      const cosY1 = Math.cos(state.yaw);
      const sinY1 = Math.sin(state.yaw);
      const vxNew = (-vLong * sinY1 + vLat * cosY1) + curveForce * dt * 0.35;
      const maxVx = (16.5 + speedNorm * 10.5) * (handbrakeHeld ? 1.25 : 1.0);
      state.vx = Math.max(-maxVx, Math.min(maxVx, vxNew));
      state.vLong = vLong;
      state.vLat = vLat;
      state.speed = Math.abs(vLong);
      // Sync visual heading alias
      state.carHeading = state.yaw;
      state.carYawRate = state.yawRate;

      // 7) Suspension roll from real lateral acceleration (a_y = vLong * yawRate) -> outside of turn
      // Left turn: yawRate > 0 -> negative rotation.z leans roof right (left side rises)
      const latAccel = vLong * state.yawRate;
      const targetSuspRoll = THREE.MathUtils.clamp(-latAccel * 0.0028, -0.048, 0.048);
      const accelLong = (vLong - (state._prevVLong || vLong)) / Math.max(0.004, dt);
      state._prevVLong = vLong;
      const targetSuspPitch = THREE.MathUtils.clamp(accelLong * 0.0035, -0.030, 0.025);
      state.suspRoll = (state.suspRoll || 0) + (targetSuspRoll - (state.suspRoll || 0)) * (1 - Math.exp(-dt * 9));
      state.suspPitch = (state.suspPitch || 0) + (targetSuspPitch - (state.suspPitch || 0)) * (1 - Math.exp(-dt * 8));
    }

    state.x += state.vx * dt;
    const minSteerX = -(state.currentBiome === 'forest' ? 8.15 : C.MAX_STEER_X);
    const maxSteerX = (state.currentBiome === 'forest' ? 8.15 : C.MAX_STEER_X);
    const lim = window.CityDrive.forks.limits;
    if (lim) { state.x = Math.max(lim[0], Math.min(lim[1], state.x)); }
    else if (state.x < minSteerX) { state.x = minSteerX; state.vx = Math.max(0, state.vx); if (state.yaw > 0) state.yaw *= 0.4; state.vLat *= 0.5; addShake(0.15); }
    if (!lim && state.x > maxSteerX) { state.x = maxSteerX; state.vx = Math.min(0, state.vx); if (state.yaw < 0) state.yaw *= 0.4; state.vLat *= 0.5; addShake(0.15); }

    if (onCurb && state.speed > 12) {
      state.speed = Math.max(0, state.speed - dt * 15);
      addShake(0.08);
      state.curbTimer += dt;
      if (state.curbTimer > 0.11) {
        state.curbTimer = 0;
        particles.spawnSparks(state.x, state.y + 0.1, state.z - 1.3, 3);
        audio.playScrape(0.55);
      }
    } else {
      state.curbTimer = 0;
    }

    // Forward movement + terrain height/slope sampling
    state.z -= state.speed * dt;
    state.distance += state.speed * dt;
    if (state.trafficMode === 'progression') {
      state.progressionDist += state.speed * dt;
      const pct = state.progressionDist / C.BIOME_CYCLE_LEN;
      if (pct >= 1.0) {
        state.progressionDist = 0;
        state.legendTrophies++;
        state.score += 500;
        state.trafficDensity = 10;
        traffic.trimToDensity();
        syncTrafficLabels();
        audio.playPickup();
        hud.showToast(`🏆 КУБОК ЛЕГЕНДЫ ×${state.legendTrophies}! +500`, 'gold');
      } else {
        const nextD = Math.min(100, Math.round((10 + pct * 90) / 5) * 5);
        if (nextD !== state.trafficDensity) {
          state.trafficDensity = nextD;
          traffic.trimToDensity();
          syncTrafficLabels();
        }
      }
    } else if (state.trafficMode === 'random') {
      state.randomTrafficTimer -= dt;
      if (state.randomTrafficTimer <= 0) {
        state.randomTrafficTimer = 18 + Math.random() * 8;
        const rDens = (2 + Math.floor(Math.random() * 18)) * 5; // 10..95%
        state.trafficDensity = rDens;
        traffic.trimToDensity();
        syncTrafficLabels();
        hud.showToast(`🎲 Трафик: ${rDens}%`, 'warm');
      }
    }
    const roadBaseY = terrain.getRoadHeight(state.z);
    const ramp = terrain.getRampInfo ? terrain.getRampInfo(state.z) : { onRamp: false, rampHeight: 0, isGap: false };
    let targetGroundY = roadBaseY + (ramp.onRamp ? ramp.rampHeight : 0);

    if (ramp.onRamp && !state.airborne && ramp.t > 0.82) {
      state.airborne = true;
      state.airVy = Math.max(10.8, Math.min(14.2, state.speed * 0.27));
      state.jumpBonusGiven = false;
      addShake(0.18);
      audio.playShiftPop();
    } else if (ramp.isGap && !state.airborne) {
      // Safety spring launch if entering chasm slowly
      state.airborne = true;
      state.airVy = Math.max(10.6, Math.min(13.8, state.speed * 0.26));
      state.speed = Math.max(state.speed, 38);
      state.jumpBonusGiven = false;
    }

    if (state.airborne) {
      state.airVy -= 26.5 * dt;
      state.airY += state.airVy * dt;
      if (!ramp.isGap && state.airY <= 0) {
        state.airY = 0;
        state.airVy = 0;
        state.airborne = false;
        addShake(0.45);
        particles.spawnSparks(state.x, roadBaseY + 0.12, state.z, 8);
        if (!state.jumpBonusGiven) {
          state.jumpBonusGiven = true;
          state.score += 300;
          hud.showToast('🚀 ПРЫЖОК ЧЕРЕЗ ПРОПАСТЬ +300!', 'gold');
          unlockAchievement('jump1', 'Прыжок над бездной!', 'gold');
        }
      }
      if (state.airY < -14) {
        state.airY = 0; state.airVy = 0; state.airborne = false;
      }
    } else {
      state.airY = ramp.onRamp ? ramp.rampHeight : 0;
    }

    state.y = roadBaseY + state.airY;
    state.roadSlope = ramp.onRamp ? 0.15 : terrain.getRoadSlope(state.z);

    // Biome transition notification (shows actual city name when entering city biomes)
    const newBiome = terrain.getBiomeAtZ(state.z);
    if (newBiome !== state.currentBiome) {
      state.currentBiome = newBiome;
      if (newBiome === 'city') {
        const ct = terrain.getCityTypeAtZ(state.z);
        hud.updateBiomeBadge('city', ct.name);
        hud.showToast(`🏙 ${ct.subtitle}: «${ct.name}»`, 'gold');
      } else {
        hud.updateBiomeBadge(newBiome);
        hud.showToast(`${C.BIOME_ICONS[newBiome]} ${C.BIOME_NAMES[newBiome]}`, newBiome === 'bridge' ? 'warm' : '');
      }
      if (newBiome === 'bridge') unlockAchievement('bridge1', 'Поездка по мосту', 'warm');
      if (newBiome === 'mountains') unlockAchievement('mtn1', 'Горный перевал', 'warm');
      if (newBiome === 'forest') unlockAchievement('forest1', 'Лесная трасса', 'warm');
      if (newBiome === 'broken_bridge') hud.showToast('🚧 Впереди трамплин через пропасть!', 'danger');
    }

    const kmh = state.speed * 3.6;
    state.maxKmh = Math.max(state.maxKmh, kmh);

    // Gear simulation
    const gearSpeeds = [0, 45, 90, 140, 190, 250, 999];
    let newGear = 1;
    for (let i = 0; i < gearSpeeds.length - 1; i++) {
      if (kmh >= gearSpeeds[i] && kmh < gearSpeeds[i + 1]) { newGear = i + 1; break; }
    }
    if (newGear !== state.gear) {
      state.prevGear = state.gear;
      state.gear = newGear;
      state.shiftFlash = 0.28;
      addShake(0.08);
      audio.playShiftPop();
    }
    if (state.shiftFlash > 0) state.shiftFlash -= dt;

    // Drift detection & marks
    const lateralSpeed = Math.abs(state.vx);
    const slipTarget = Math.atan2(state.vx, Math.max(8, state.speed));
    state.slipAngle += (slipTarget - state.slipAngle) * Math.min(1, dt * (handbrakeHeld ? 2.8 : 6.5));
    state.driftAngle = Math.abs(state.slipAngle) * 1.7;
    const isDrifting = state.speed > 22 && lateralSpeed > 3.2 && (Math.abs(state.steerInput) > 0.28 || handbrakeHeld);
    if (isDrifting) {
      state.driftActive = true;
      state.driftTimer += dt;
      const slipBonus = 1 + (1 - surfaceGrip) * 1.35;
      state.driftScore += dt * 48 * (0.6 + state.driftAngle) * slipBonus;
      if (state.driftTimer > 0.4 && frameCount % 3 === 0) {
        particles.spawnTireMark(state.x - 1.04, state.z + 1.4, -state.steerInput * 0.25);
        particles.spawnTireMark(state.x + 1.04, state.z + 1.4, -state.steerInput * 0.25);
      }
      if (state.driftTimer > 1.2 && frameCount % 5 === 0) {
        particles.spawnWheelSpray(state.x - 1.04, state.y, state.z, state.weatherBlend.rain > 0.1);
        particles.spawnWheelSpray(state.x + 1.04, state.y, state.z, state.weatherBlend.rain > 0.1);
      }
    } else {
      if (state.driftTimer > 0.8) {
        const bonus = Math.floor(state.driftScore);
        if (bonus > 20) {
          state.score += bonus;
          hud.showToast(`💨 ДРИФТ +${bonus}`, 'violet');
          unlockAchievement('drift1', 'Первый дрифт', 'violet');
        }
      }
      state.driftTimer = 0;
      state.driftScore = 0;
      state.driftActive = false;
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        document.getElementById('combo-badge').classList.remove('show', 'drift');
      }
    }

    // ==================== FIXED WHEELS ====================
    // Moving forward (-Z) rolls the wheel forward around -X.
    // Steering LEFT (steerInput = -1) MUST rotate front wheels by POSITIVE Y (+0.52 rad) in Three.js!
    state.wheelSpin -= (state.speed * dt) / C.WHEEL_RADIUS;
    const steerAngle = state.vehicleType === 'moto' ? (-state.steerInput * 0.52) : (state.steerAngle || 0);
    for (let i = 0; i < player.wheels.length; i++) {
      const w = player.wheels[i];
      w.spinGroup.rotation.x = state.wheelSpin;
      w.steerPivot.rotation.y = w.front ? steerAngle : 0;
    }

    // Body roll / pitch + slope alignment (grounded sports coupe on car; moto untouched!)
    const roadPitch = Math.atan(state.roadSlope);
    if (state.vehicleType === 'moto') {
      state.pitch += ((-state.steerInput * speedNorm * 0.085) - state.pitch) * Math.min(1, dt * 8);
      state.roll += ((state.steerInput * speedNorm * 0.045) - state.roll) * Math.min(1, dt * 8);
      const leanTarget = -state.steerInput * (0.28 + speedNorm * 0.32);
      player.bodyPivot.rotation.z += (leanTarget - player.bodyPivot.rotation.z) * Math.min(1, dt * 10);
      player.bodyPivot.rotation.x = state.airborne ? THREE.MathUtils.clamp(state.airVy * 0.022, -0.25, 0.35) : (state.braking ? -0.045 : state.nitroActive ? 0.035 : 0);
      player.steeringWheelGroup.rotation.y = -state.steerInput * 0.38;
    } else {
      player.bodyPivot.rotation.z = state.suspRoll || 0;
      player.bodyPivot.rotation.x = state.airborne ? THREE.MathUtils.clamp(state.airVy * 0.018, -0.22, 0.28) : (state.suspPitch || 0);
      // Tiny road micro-suspension heave at speed (keeps chassis alive on asphalt/bridges)
      const microBump = (!state.airborne && state.speed > 8) ? Math.sin(state.z * 0.55) * 0.008 * speedNorm : 0;
      player.bodyPivot.position.y = microBump;
    }

    // Smooth additive exhaust glow plumes & wispy volumetric smoke trail
    const flameTarget = state.nitroActive ? 0.92 : (state.shiftFlash > 0 ? 0.55 : 0.0);
    const flameRate = flameTarget > player.flameMat.opacity ? 12.0 : 4.2;
    player.flameMat.opacity += (flameTarget - player.flameMat.opacity) * Math.min(1, dt * flameRate);
    const _tNow = performance.now() * 0.018;
    const _fPulse = 0.84 + Math.sin(_tNow * 2.1) * 0.14 + Math.sin(_tNow * 4.7) * 0.08;
    const _fLen = Math.max(0.15, (0.35 + player.flameMat.opacity * 0.95) * _fPulse);
    const _fWid = 0.65 + player.flameMat.opacity * 0.45;
    player.flameL.scale.set(_fWid, _fWid, _fLen);
    player.flameR.scale.set(_fWid, _fWid, _fLen);
    if (player.flameL.userData && player.flameL.userData.haloMat) {
      player.flameL.userData.haloMat.opacity = player.flameMat.opacity * 0.65;
    }
    if (player.flameR.userData && player.flameR.userData.haloMat) {
      player.flameR.userData.haloMat.opacity = player.flameMat.opacity * 0.65;
    }
    const _visFlame = player.flameMat.opacity > 0.015;
    player.flameL.visible = _visFlame;
    if (state.vehicleType !== 'moto') player.flameR.visible = _visFlame;

    if (frameCount % 3 === 0 && state.speed > 10) {
      particles.spawnExhaust(state.x - 0.64, state.y + 0.36, state.z + 2.48);
      particles.spawnExhaust(state.x + 0.64, state.y + 0.36, state.z + 2.48);
    }

    // Player root transform on curved terrain
    const roadCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0;
    const roadCurveAng = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(state.z) : 0;
    player.root.position.set(roadCurveX + state.x, state.y, state.z);
    player.root.rotation.x = roadPitch;
    if (state.vehicleType === 'moto') {
      const driftYawBoost = isDrifting ? 1.35 : 0.85;
      const targetYaw = roadCurveAng + THREE.MathUtils.clamp(-Math.atan2(state.vx, Math.max(8, state.speed)) * driftYawBoost - state.steerInput * 0.06, -0.44, 0.44);
      player.root.rotation.y += (targetYaw - player.root.rotation.y) * (1 - Math.exp(-11.0 * dt));
    } else {
      const targetYaw = roadCurveAng + (state.carHeading || 0);
      player.root.rotation.y += (targetYaw - player.root.rotation.y) * (1 - Math.exp(-14.0 * dt));
    }

    // Subtle high-speed rumble on bridge expansion joints
    if (state.currentBiome === 'bridge' && state.speed > 20 && Math.abs((state.z % 21)) < 0.8) {
      addShake(0.035);
    }

    // Trauma-based screen shake decay
    state.shakeTrauma = Math.max(0, state.shakeTrauma - dt * 1.9);
    const shakePow = state.shakeTrauma * state.shakeTrauma;
    const tNow = performance.now() * 0.001;
    const sx = shakePow * Math.sin(tNow * 47.3) * 0.38;
    const sy = shakePow * Math.cos(tNow * 53.7) * 0.28;
    const sRoll = shakePow * Math.sin(tNow * 39.1) * 0.025;

    // Camera stays locked smoothly to the road curve (local camX avoids lag/orbiting behind on bends!)
    const camLocalTarget = state.x - state.steerInput * 0.65;
    state.camX += (camLocalTarget - state.camX) * (1 - Math.exp(-6.5 * dt));
    state.camY += (state.y - state.camY) * (1 - Math.exp(-7.5 * dt));
    const lookAheadY = terrain.getRoadHeight(state.z - 12);
    const curveDeltaNear = ((terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z - 10) : 0) - roadCurveX) * 0.55;
    const curveDeltaFar = ((terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z - 22) : 0) - roadCurveX) * 0.65;
    const camBehindX = roadCurveX + state.camX - Math.sin(roadCurveAng) * 2.4;

    if (state.camMode === 0) {
      camera.position.set(camBehindX + sx, state.camY + 2.95 + sy, state.z + 7.2);
      camera.lookAt(roadCurveX + curveDeltaNear + state.x, state.y + 1.25 + (lookAheadY - state.y) * 0.25, state.z - 8);
      camera.rotation.z += -state.steerInput * 0.018 - state.vx * 0.0012 + sRoll;
    } else if (state.camMode === 1) {
      camera.position.set(camBehindX + sx, state.camY + 4.8 + sy, state.z + 11.5);
      camera.lookAt(roadCurveX + curveDeltaNear + state.x, state.y + 1.0 + (lookAheadY - state.y) * 0.3, state.z - 12);
      camera.rotation.z += sRoll * 0.7;
    } else if (state.camMode === 2) {
      camera.position.set(roadCurveX + state.x + sx * 0.3, state.y + 1.15 + sy * 0.3, state.z - 1.2);
      camera.lookAt(roadCurveX + curveDeltaFar + state.x, lookAheadY + 1.1, state.z - 20);
      camera.rotation.z += sRoll * 0.4;
    } else {
      if (state.vehicleType === 'moto') {
        // Centered first-person motorcycle rider view (straight over tank & LCD dash!)
        camera.position.set(roadCurveX + state.x + sx * 0.18, state.y + 1.46 + sy * 0.18, state.z - 0.12);
        camera.lookAt(roadCurveX + curveDeltaFar + state.x, lookAheadY + 1.15, state.z - 26);
        camera.rotation.z += (-state.steerInput * 0.08) + sRoll * 0.25;
      } else {
        // Cockpit camera rigidly follows car heading yaw + subtle driver head-turn into curves!
        const _carYaw = player.root.rotation.y;
        const _cosY = Math.cos(_carYaw);
        const _sinY = Math.sin(_carYaw);
        const _lx = -0.32;
        const _lz = -0.02;
        const _camX = roadCurveX + state.x + (_lx * _cosY + _lz * _sinY) + sx * 0.14;
        const _camZ = state.z + (-_lx * _sinY + _lz * _cosY);
        const _lookYaw = _carYaw + state.steerInput * 0.18;
        const _fwdX = -Math.sin(_lookYaw);
        const _fwdZ = -Math.cos(_lookYaw);
        camera.position.set(_camX, state.y + 1.21 + sy * 0.14, _camZ);
        camera.lookAt(_camX + _fwdX * 26, lookAheadY + 1.03, _camZ + _fwdZ * 26);
        camera.rotation.z += sRoll * 0.25 - state.steerInput * 0.02;
      }
    }

    const baseFov = state.camMode === 3 ? 72 : 60;
    const nVis = state.nitroVisual || 0;
    state.fovTarget = baseFov + speedNorm * 14 + nVis * 12;
    camera.fov += (state.fovTarget - camera.fov) * Math.min(1, dt * (state.nitroActive ? 6.5 : 4.2));
    // Subtle high-energy boost micro-shake on Nitro
    if (nVis > 0.05) {
      const sh = nVis * 0.055;
      camera.position.x += (Math.random() - 0.5) * sh;
      camera.position.y += (Math.random() - 0.5) * sh * 0.65;
    }
    camera.updateProjectionMatrix();

    // Police spawn
    state.policeSpawnCooldown -= dt;
    if (state.gameMode === 'classic' && state.trafficDensity > 0 && !state.policeActive && state.policeSpawnCooldown <= 0 && state.score > 450 && Math.random() < 0.25 * dt) {
      traffic.spawnPoliceCar();
      state.policeActive = true;
      state.policeTimer = 18;
      audio.playSiren();
      hud.showToast('🚨 ПОЛИЦИЯ! Уходи от погони!', 'danger');
    }
    if (state.policeActive) {
      state.policeTimer -= dt;
      if (state.policeTimer <= 0) {
        state.policeActive = false;
        state.policeSpawnCooldown = 30 + Math.random() * 25;
        for (let i = traffic.pool.length - 1; i >= 0; i--) {
          if (traffic.pool[i].isPolice) {
            traffic.removeTrafficCar(traffic.pool[i]);
            traffic.pool.splice(i, 1);
          }
        }
      }
    }

    if (state.invulnTimer > 0) state.invulnTimer -= dt;
    state.score += dt * (state.speed * 0.25 + (state.nitroActive ? 8 : 0));
    if (kmh > 150) unlockAchievement('speed1', 'Скорость 150 км/ч', 'warm');
    if (kmh > 200) unlockAchievement('speed2', 'Скорость 200 км/ч!', 'warm');
    if (state.distance > 5000) unlockAchievement('dist1', '5 км пройдено', 'warm');

    if (state.hitFlash > 0) {
      state.hitFlash -= dt * 4;
      document.getElementById('hit-flash').style.opacity = Math.max(0, state.hitFlash * 0.55).toFixed(2);
    }
  }

  // ==================== MAIN LOOP ====================
  let lastT = performance.now();
  let adaptiveTimer = 0;

  function renderFrame() {
    if (webglLost) return;
    profiler.begin('render');
    passSched.tick();
    const _inTun = state.currentBiome === 'tunnel';
    const _rainA = state.weatherBlend.rain || 0;
    const _qual = state.quality || 'high';

    // Mudlock-63 staggered shadow map refresh
    if (renderer.shadowMap.enabled && passSched.shouldUpdateShadow(_qual, state.z)) {
      renderer.shadowMap.needsUpdate = true;
    }

    // Mudlock-63 real-time planar wet asphalt reflection pass (oblique near-plane clip)
    if (state.gfx.wetReflections && passSched.shouldRenderReflection(_qual, _rainA, _inTun)) {
      const _roadY = terrain.getRoadHeight(state.z);
      const _rcx = terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z - 22) : 0;
      wetReflectMesh.position.set(_rcx, _roadY + 0.052, state.z - 46);
      wetReflectMat.uniforms.uOffsetZ.value = state.z;
      wetReflectMat.uniforms.uTime.value = (performance.now() * 0.001);
      wetReflectMat.uniforms.uRainAmt.value = _rainA;
      wetReflectMat.uniforms.uNightAmt.value = Math.max(0, Math.min(1, (state.timeOfDay < 0.24 || state.timeOfDay > 0.78) ? 1 : 0));
      planarRefl.render(_roadY, [wetReflectMesh, rainPoints, snowPoints]);
    }
    wetReflectMesh.visible = !!(state.gfx.wetReflections && _rainA > 0.04 && !_inTun);
    if (state.gfx.carReflections && player && player.root && state.camMode !== 3) {
      const _cubeStride = _qual === 'ultra' ? 3 : (_qual === 'high' ? 5 : 8);
      _cubeBudget = Math.min(2, _cubeBudget + 6 / _cubeStride); // faces per frame, same refresh rate
      if (_cubeBudget >= 1) {
        const _cx = (terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0) + state.x;
        const _wasPlayerVis = player.root.visible;
        const _wasWetVis = wetReflectMesh.visible;
        const _wasRainVis = rainPoints.visible;
        const _wasSnowVis = snowPoints.visible;
        player.root.visible = false;
        wetReflectMesh.visible = false;
        rainPoints.visible = false;
        snowPoints.visible = false;
        if (!_cubeReady) {
          carCubeCam.position.set(_cx, state.y + 1.45, state.z);
          carCubeCam.update(renderer, scene);
          _cubeReady = true;
          _cubeBudget = 0;
        }
        const _prevRT = renderer.getRenderTarget();
        while (_cubeBudget >= 1) {
          if (_cubeFace === 0) {
            carCubeCam.position.set(_cx, state.y + 1.45, state.z);
            carCubeCam.updateMatrixWorld(true);
          }
          carCubeRT.texture.generateMipmaps = _cubeFace === 5;
          renderer.setRenderTarget(carCubeRT, _cubeFace);
          renderer.render(scene, carCubeCam.children[_cubeFace]);
          if (_cubeFace === 5) carCubeRT.texture.needsPMREMUpdate = true;
          _cubeFace = (_cubeFace + 1) % 6;
          _cubeBudget -= 1;
        }
        carCubeRT.texture.generateMipmaps = true;
        renderer.setRenderTarget(_prevRT);
        player.root.visible = _wasPlayerVis;
        wetReflectMesh.visible = _wasWetVis;
        rainPoints.visible = _wasRainVis;
        snowPoints.visible = _wasSnowVis;
        if (player.paintMat && player.paintMat.envMap !== carCubeRT.texture) {
          player.paintMat.envMap = carCubeRT.texture;
          player.paintMat.needsUpdate = true;
        }
        if (player.glassMat && player.glassMat.envMap !== carCubeRT.texture) {
          player.glassMat.envMap = carCubeRT.texture;
          player.glassMat.needsUpdate = true;
        }
      }
    }

    // Mudlock-63 contact occlusion shadows under chassis + all 4 car / 2 moto wheels
    if (contactShadowSys && player) {
      const _cRoadX = terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0;
      const _cRoadY = terrain.getRoadHeight(state.z);
      const _cSlope = terrain.getRoadSlope ? terrain.getRoadSlope(state.z) : 0;
      contactShadowSys.update(
        _cRoadX + state.x, _cRoadY, state.z,
        player.root.rotation.y, Math.atan(_cSlope),
        state.airY || 0, state.vehicleType === 'moto',
        !!state.gfx.contactShadows
      );
    }
    const needComposer = state.bloomEnabled || state.gfx.fxaa || state.gfx.motionBlur || state.gfx.colorGrading || state.gfx.celShading || state.gfx.pixelArt || state.shaderPreset !== 'off';
    if (pipeline.composer && needComposer && (state.quality !== 'low' || state.gfx.fxaa || state.gfx.motionBlur || state.gfx.celShading || state.gfx.pixelArt)) {
      pipeline.composer.render();
    } else {
      renderer.render(scene, camera);
    }
    profiler.end('render');
  }

  function animate(now) {
    requestAnimationFrame(animate);
    let dt = (now - lastT) / 1000;
    lastT = now;
    dt = Math.min(dt, 0.05);
    frameCount++;

    profiler.update(dt, renderer, state);

    if (webglLost) return;
    if (state.phase === 'playing') {
      controls.computeSteerInput(dt, actions);
      const scaledDt = dt * state.timeScale;

      profiler.begin('physics');
      updatePhysics(scaledDt);
      particles.update(scaledDt);
      powerups.update(scaledDt);
      roadEvents.update(scaledDt);
      chaseMode.update(scaledDt, traffic.pool);
      profiler.end('physics');

      profiler.begin('traffic');
      traffic.update(scaledDt);
      profiler.end('traffic');

      profiler.begin('env');
      updateEnvironment(dt);
      world.update(state.z, dt, performance.now() * 0.001);
      profiler.end('env');

      // Throttle 2D UI redraws for smoother frame pacing
      if (frameCount % 3 === 0) hud.updateHUD();
      else if (frameCount % 3 === 1) hud.drawMinimap(traffic.pool, powerups.items);
      else hud.drawSpeedometer();
      if (state.camMode === 3 && frameCount % 3 === 0) {
        player.updateDashCluster(Math.floor(state.speed * 3.6), state.gear, state.nitroActive, state.braking);
        player.updateRearviewMirror(traffic.pool, state.x, state.z, state.timeOfDay < 0.22 || state.timeOfDay > 0.8 ? 1 : 0);
      }
      if (state.vehicleType !== 'moto') player.steeringWheelGroup.rotation.z = -state.steerInput * 1.5;

      // Turbo blow-off flutter & subtle exhaust pop when lifting off throttle at high speed
      const _thrNow = state.accelerating ? 1 : 0;
      if (state._prevThr === 1 && _thrNow === 0 && state.speed > 24 && (!state._turboCd || state._turboCd <= 0)) {
        if (audio.playTurboFlutter) audio.playTurboFlutter(Math.min(1.0, state.speed / 55));
        state._turboCd = 0.55;
      }
      state._prevThr = _thrNow;
      if (state._turboCd > 0) state._turboCd -= dt;

      // Stereo-panned Doppler whoosh when a traffic car passes close by
      if (traffic && traffic.cars && audio.playPassBy) {
        if (state._passCd > 0) state._passCd -= dt;
        else {
          const _px = (terrain.getRoadCurveX ? terrain.getRoadCurveX(state.z) : 0) + state.x;
          for (let ti = 0; ti < traffic.cars.length; ti++) {
            const tc = traffic.cars[ti];
            if (!tc || !tc.mesh || !tc.mesh.visible) continue;
            const dz = tc.mesh.position.z - state.z;
            const dx = tc.mesh.position.x - _px;
            if (dz > -4.5 && dz < 4.5 && Math.abs(dx) < 6.8 && Math.abs(dx) > 1.2) {
              if (!tc._passedOnce) {
                tc._passedOnce = true;
                audio.playPassBy(Math.max(-0.95, Math.min(0.95, dx / 6.0)), Math.min(1.0, (state.speed + Math.abs(tc.speed || 18)) / 70));
                state._passCd = 0.22;
                break;
              }
            } else if (Math.abs(dz) > 14) {
              tc._passedOnce = false;
            }
          }
        }
      }

      // Dynamic Resolution Scaling (DRS): gently adjusts pixel ratio if FPS dips or climbs
      if (dt > 0 && dt < 0.25) {
        state._drsFpsAcc = (state._drsFpsAcc || 60) * 0.96 + (1 / dt) * 0.04;
        state._drsTimer = (state._drsTimer || 0) + dt;
        if (state._drsTimer > 2.6) {
          state._drsTimer = 0;
          const _before = state.dprScale;
          const prevScale = state.dprScale || 1.0;
          if (state._drsFpsAcc < 44 && prevScale > 0.76) {
            state.dprScale = Math.max(0.75, +(prevScale - 0.10).toFixed(2));
            applyDPR();
          } else if (state._drsFpsAcc > 57 && prevScale < 0.99) {
            state.dprScale = Math.min(1.0, +(prevScale + 0.05).toFixed(2));
            applyDPR();
          }
          if (state.dprScale !== _before) state._drsTimer = -2.6; // cooldown
        }
      }

      audio.update(state.speed * 3.6, state.gear, state.nitroActive, state.weatherBlend.rain,
        state.braking, state.steerInput, Math.abs(state.x) > C.CURB_X, true,
        { snowAmt: state.weatherBlend.snow, biome: state.currentBiome });
    } else if (state.phase === 'paused') {
      audio.update(0, 1, false, 0, false, 0, false, false);
    } else if (state.phase === 'gameover') {
      updateEnvironment(dt);
      audio.update(0, 1, false, state.weatherBlend.rain, false, 0, false, false);
    } else if (state.phase === 'menu') {
      updateEnvironment(dt);
      const t = now * 0.0003;
      camera.position.set(Math.cos(t) * 8.6, 2.8, Math.sin(t) * 8.6 + 1.5);
      camera.lookAt(0, 1.0, 0);
      player.root.position.set(0, 0, 0);
      player.root.rotation.set(0, 0, 0);
      player.bodyPivot.rotation.set(0, 0, 0);
    }

    // Paused: the picture is static, redraw only after input (plus a rare safety frame)
    if (state.phase !== 'paused' || pauseRedraw > 0 || frameCount % 30 === 0) {
      renderFrame();
      if (pauseRedraw > 0) pauseRedraw--;
    }
  }

  let pauseRedraw = 3;
  ['pointerdown', 'pointerup', 'click', 'input', 'keydown', 'keyup', 'resize'].forEach(type =>
    window.addEventListener(type, () => { pauseRedraw = 3; }, true));

  // Init
  const savedGfxSnapshot = { ...state.gfx };
  applyQuality(state.quality);
  state.gfx = savedGfxSnapshot;
  storage.saveGfx(state.gfx);
  applyGfxFlags();
  syncTrafficLabels();
  menus.syncChipActive('shaderPreset', state.shaderPreset);
  document.getElementById('menu-best').textContent = state.bestScore.toLocaleString('ru-RU');
  document.getElementById('toggle-bloom').classList.toggle('on', state.bloomEnabled);

  camera.position.set(8.6, 2.8, 8.6);
  camera.lookAt(0, 1.0, 0);
  requestAnimationFrame(animate);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'playing') togglePause();
    else lastT = performance.now(); // Prevent delta-time spike after resuming tab
  });
})();
