window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

  // Procedural Canvas2D alpha-cutout curved multi-blade grass tuft texture
  function createGrassTuftTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const blades = [
      { x: 18, h: 74, w: 9, lean: -16, c0: '#1f3618', c1: '#5a8234' },
      { x: 34, h: 98, w: 10, lean: -12, c0: '#233c19', c1: '#6e963d' },
      { x: 48, h: 112, w: 11, lean: -5, c0: '#26431c', c1: '#7fa846' },
      { x: 64, h: 120, w: 12, lean: 3, c0: '#1d3415', c1: '#8db24d' },
      { x: 80, h: 104, w: 11, lean: 11, c0: '#25411a', c1: '#729b40' },
      { x: 96, h: 88, w: 10, lean: 16, c0: '#1f3717', c1: '#618836' },
      { x: 110, h: 68, w: 8, lean: 20, c0: '#1b2f13', c1: '#557b30' },
      { x: 41, h: 64, w: 8, lean: -22, c0: '#2e3e1c', c1: '#9aa44d' },
      { x: 88, h: 60, w: 8, lean: 24, c0: '#2a3c19', c1: '#919f47' }
    ];

    for (const b of blades) {
      const g = ctx.createLinearGradient(b.x, 128, b.x + b.lean, 128 - b.h);
      g.addColorStop(0.0, b.c0);
      g.addColorStop(0.55, b.c1);
      g.addColorStop(1.0, '#b7c96a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(b.x - b.w * 0.5, 128);
      ctx.quadraticCurveTo(b.x - b.w * 0.25 + b.lean * 0.35, 128 - b.h * 0.55, b.x + b.lean, 128 - b.h);
      ctx.quadraticCurveTo(b.x + b.w * 0.25 + b.lean * 0.4, 128 - b.h * 0.52, b.x + b.w * 0.5, 128);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createGrassSystem(scene) {
    const terrain = window.CityDrive.terrain;
    const COUNT = C.IS_MOBILE ? 360 : 720;
    const WRAP_SPAN = 180;
    const tuftTex = createGrassTuftTexture();

    // 3-plane star crossed card tuft (no harsh green triangles!)
    const positions = [];
    const uvs = [];
    const indices = [];
    function addCard(angle, w, h) {
      const base = positions.length / 3;
      const dx = Math.cos(angle) * w * 0.5;
      const dz = Math.sin(angle) * w * 0.5;
      positions.push(-dx, 0, -dz, dx, 0, dz, dx, h, dz, -dx, h, -dz);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    addCard(0.0, 1.15, 0.92);
    addCard(Math.PI / 3, 1.10, 0.86);
    addCard((2 * Math.PI) / 3, 1.12, 0.88);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tuftTex },
        uTime: { value: 0 },
        uWindStrength: { value: 1.0 },
        uSnowAmt: { value: 0.0 },
        uFogColor: { value: new THREE.Color(0xbadcf8) },
        uFogDensity: { value: 0.0028 }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uWindStrength;
        varying vec2 vUv;
        varying float vFogDepth;
        varying float vShade;
        void main() {
          vUv = uv;
          vec4 instPos = instanceMatrix * vec4(position, 1.0);
          float h = uv.y * uv.y;
          float worldSeed = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.19;
          float gust = sin(uTime * 2.1 + worldSeed) * 0.18 + sin(uTime * 3.7 + worldSeed * 1.4) * 0.07;
          instPos.x += gust * h * uWindStrength;
          instPos.z += cos(uTime * 1.6 + worldSeed) * 0.09 * h * uWindStrength;
          vShade = 0.72 + 0.28 * fract(sin(worldSeed * 12.9898) * 43758.5453);
          vec4 mvPos = modelViewMatrix * instPos;
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uSnowAmt;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec2 vUv;
        varying float vFogDepth;
        varying float vShade;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          if (tex.a < 0.38) discard;
          // Root AO darkening at bottom of tuft so grass blends naturally into ground
          float ao = mix(0.42, 1.08, smoothstep(0.0, 0.85, vUv.y));
          vec3 col = tex.rgb * ao * vShade;
          col = mix(col, vec3(0.84, 0.90, 0.96), uSnowAmt * (0.38 + 0.50 * vUv.y));
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);

    const dummy = new THREE.Object3D();
    const seeds = new Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const distFromRoad = 11.4 + Math.pow(Math.random(), 0.72) * 20.0;
      seeds[i] = {
        x: side * distFromRoad,
        zPhase: Math.random() * WRAP_SPAN, // FIXED world-Z lattice position! Zero sliding!
        scale: 0.78 + Math.random() * 0.88,
        rotY: Math.random() * Math.PI * 2
      };
    }

    let lastBucket = -99999;

    function update(playerZ, timeSec, snowAmt, fogColor, fogDensity, isEnabled) {
      mesh.visible = isEnabled;
      if (!isEnabled) return;

      mat.uniforms.uTime.value = timeSec;
      mat.uniforms.uSnowAmt.value = snowAmt;
      mat.uniforms.uFogColor.value.copy(fogColor);
      mat.uniforms.uFogDensity.value = fogDensity;

      // Update ONLY when player moves >= 1.5m to avoid matrix thrashing, and anchor EVERY tuft to fixed world Z!
      const bucket = Math.floor(playerZ / 1.5);
      if (bucket === lastBucket) return;
      lastBucket = bucket;

      const minZ = playerZ - 155;
      for (let i = 0; i < COUNT; i++) {
        const s = seeds[i];
        // Snap deterministically into [minZ, minZ + WRAP_SPAN) — tuft stays pinned to the exact ground coordinate!
        const wz = minZ + (((s.zPhase - minZ) % WRAP_SPAN) + WRAP_SPAN) % WRAP_SPAN;

        const biome = terrain.getBiomeAtZ(wz);
        const allowGrass = biome === 'fields' || biome === 'village' || biome === 'forest' || biome === 'mountains';
        if (!allowGrass || window.CityDrive.forks.inZone(-wz)) {
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const y = terrain.getRoadHeight(wz);
        const xOff = biome === 'forest' ? (s.x < 0 ? Math.min(-10.4, s.x) : Math.max(10.4, s.x)) : s.x;
        const sc = biome === 'mountains' ? s.scale * 0.68 : biome === 'fields' ? s.scale * 1.18 : s.scale;
        const gCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(wz) : 0;
        dummy.position.set(gCurveX + xOff, y + 0.01, wz);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    function forceRefresh() { lastBucket = -99999; }

    return { mesh, mat, update, forceRefresh };
  }

  window.CityDrive.grassSystem = { createGrassSystem };
})();
