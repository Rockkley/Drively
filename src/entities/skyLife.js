import { THREE } from '../engine/three.js';
import { terrain } from '../world/terrain.js';
import { biomeFx } from '../world/biomeFx.js';

// Sky fly-bys (birds, plane, balloon, helicopter, UFO) and painted horizon panoramas.
export function createSkyLife(scene, state) {
  const ss = (a, b, x) => terrain.smoothstep(a, b, x);

  // ---------- Sky life: an occasional fly-by, chosen by biome and time of day ----------
  let sky = null, skyTimer = 6;
  const SKY = { city: ['heli', 'plane', 'birds'], neon: ['heli', 'plane'], port: ['birds', 'heli', 'plane'], coast: ['birds', 'balloon', 'plane'],
    desert: ['plane', 'balloon', 'birds'], fields: ['balloon', 'birds', 'plane'], village: ['birds', 'balloon'], forest: ['birds', 'heli'], mountains: ['birds', 'heli'], bridge: ['birds', 'plane'] };

  const skyTex = {};
  function skyTexture(name, dir) {
    const key = name + dir;
    if (skyTex[key]) return skyTex[key];
    if (name.startsWith('heli')) return (skyTex[key] = heliFrame(+name[4], dir));
    const plane = name === 'plane', c = document.createElement('canvas');
    c.width = plane ? 1024 : 512; c.height = plane ? 256 : 640;
    const g = c.getContext('2d');
    const grad = (x1, y1, x2, y2, stops) => {
      const gr = g.createLinearGradient(x1, y1, x2, y2);
      stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
      return gr;
    };
    const shape = (fill, draw) => { g.fillStyle = fill; g.beginPath(); draw(); g.closePath(); g.fill(); };
    const poly = pts => () => pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
    if (plane) {
      if (dir < 0) { g.translate(1024, 0); g.scale(-1, 1); }
      // contrails fading behind
      for (const y of [150, 166]) { g.fillStyle = grad(0, 0, 640, 0, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)']); g.fillRect(0, y, 640, 5); }
      shape('#9aa7b8', poly([[800, 120], [720, 72], [748, 70], [860, 122]]));
      shape(grad(640, 60, 700, 130, ['#1e40af', '#3b82f6']), poly([[660, 118], [640, 52], [672, 52], [730, 116]]));
      shape(grad(0, 100, 0, 158, ['#ffffff', '#e8eef6', '#8a99ad']), () => {
        g.moveTo(636, 122); g.lineTo(930, 108); g.bezierCurveTo(975, 108, 1004, 128, 1004, 134); g.bezierCurveTo(990, 150, 960, 154, 920, 154); g.lineTo(730, 150);
      });
      g.fillStyle = '#334155';
      for (let x = 730; x < 935; x += 13) g.fillRect(x, 123, 6, 6);
      shape('#1e293b', poly([[955, 116], [978, 123], [954, 126]]));
      shape(grad(0, 140, 0, 200, ['#d5dde8', '#64748b']), poly([[800, 138], [870, 138], [760, 204], [728, 204]]));
      shape(grad(0, 152, 0, 176, ['#cbd5e1', '#475569']), () => g.ellipse(835, 168, 32, 12, 0, 0, 7));
    } else {
      const envelope = () => {
        g.moveTo(226, 455); g.bezierCurveTo(170, 390, 30, 330, 30, 215); g.bezierCurveTo(30, 90, 130, 14, 256, 14);
        g.bezierCurveTo(382, 14, 482, 90, 482, 215); g.bezierCurveTo(482, 330, 342, 390, 286, 455);
      };
      g.save(); g.beginPath(); envelope(); g.closePath(); g.clip();
      const colors = ['#b8332b', '#f3e4c4', '#d9822b', '#f3e4c4', '#1f5f8b'];
      // gores: nested lens shapes give the round volume
      [226, 188, 140, 88, 34].forEach((w, i) => shape(colors[i], () => g.ellipse(256, 232, w, 236, 0, 0, 7)));
      g.strokeStyle = 'rgba(60,30,20,0.35)'; g.lineWidth = 2;
      [188, 140, 88, 34].forEach(w => { g.beginPath(); g.ellipse(256, 232, w, 236, 0, 0, 7); g.stroke(); });
      const light = g.createRadialGradient(175, 130, 20, 256, 225, 270);
      light.addColorStop(0, 'rgba(255,248,230,0.45)'); light.addColorStop(0.45, 'rgba(255,255,255,0)'); light.addColorStop(1, 'rgba(20,10,40,0.55)');
      g.fillStyle = light; g.fillRect(0, 0, 512, 470);
      g.restore();
      g.strokeStyle = '#3b2a1c'; g.lineWidth = 3;
      for (const [x1, x2] of [[228, 222], [244, 240], [268, 272], [284, 290]]) { g.beginPath(); g.moveTo(x1, 455); g.lineTo(x2, 560); g.stroke(); }
      shape('#ffb347', () => g.ellipse(256, 500, 9, 18, 0, 0, 7));
      shape(grad(215, 0, 297, 0, ['#a8743c', '#7a4f26', '#4a2e15']), poly([[214, 556], [298, 556], [286, 622], [226, 622]]));
      g.fillStyle = '#3b2412'; g.fillRect(208, 550, 96, 12);
      for (let y = 572; y < 618; y += 11) g.fillRect(224, y, 64, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return (skyTex[key] = tex);
  }

  function heliFrame(f, dir) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    if (dir < 0) { g.translate(512, 0); g.scale(-1, 1); }
    const fill = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
    const line = (col, w, x1, y1, x2, y2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    const oval = (col, x, y, rx, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    const body = g.createLinearGradient(0, 80, 0, 190);
    body.addColorStop(0, '#e2e8f0'); body.addColorStop(0.45, '#b91c1c'); body.addColorStop(1, '#450a0a');
    fill(body, [[60, 120], [260, 112], [260, 148], [62, 132]]);           // tail boom
    fill('#991b1b', [[52, 130], [34, 66], [62, 66], [96, 122]]);          // fin
    g.fillStyle = body; g.beginPath(); g.moveTo(222, 112); g.bezierCurveTo(250, 76, 380, 74, 430, 120); g.bezierCurveTo(466, 154, 420, 186, 360, 186); g.lineTo(270, 184); g.bezierCurveTo(226, 176, 210, 140, 222, 112); g.fill();
    const glass = g.createLinearGradient(330, 90, 440, 160);
    glass.addColorStop(0, '#e0f2fe'); glass.addColorStop(0.5, '#38bdf8'); glass.addColorStop(1, '#0c4a6e');
    g.fillStyle = glass; g.beginPath(); g.moveTo(352, 94); g.bezierCurveTo(398, 98, 440, 124, 444, 148); g.lineTo(366, 146); g.closePath(); g.fill();
    fill('#0c4a6e', [[296, 104], [340, 101], [344, 140], [298, 140]]);
    line('#f8fafc', 5, 232, 156, 436, 158);
    line('#1f2937', 7, 286, 182, 270, 212); line('#1f2937', 7, 378, 182, 394, 212); line('#111827', 9, 236, 214, 438, 212);
    line('#334155', 12, 318, 90, 318, 62);
    // spinning rotors: blur disc plus blades whose length changes per frame
    oval('rgba(30,41,59,0.16)', 318, 60, 186, 9);
    const reach = 186 * Math.abs(Math.cos(f * Math.PI / 4 + 0.2));
    line('#1f2937', 6, 318 - reach, 60, 318 + reach, 60);
    line('rgba(31,41,55,0.45)', 4, 318 - (186 - reach * 0.6), 64, 318 + (186 - reach * 0.6), 56);
    oval('rgba(30,41,59,0.18)', 48, 90, 34, 34);
    const an = f * Math.PI / 4;
    line('#1f2937', 5, 48 - Math.cos(an) * 34, 90 - Math.sin(an) * 34, 48 + Math.cos(an) * 34, 90 + Math.sin(an) * 34);
    if (f < 2) { oval('rgba(255,60,60,0.35)', 300, 190, 14, 14); oval('#ff5252', 300, 190, 6, 6); }
    else oval('#ffffff', 40, 64, 6, 6);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ---------- UFO: metal saucer, glass dome, chasing lights and a tractor beam ----------
  function glowTexture() {
    if (!skyTex.glow) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      skyTex.glow = new THREE.CanvasTexture(c);
    }
    return skyTex.glow;
  }

  function buildUfo(g, parts) {
    const hull = document.createElement('canvas'); hull.width = 1024; hull.height = 256;
    const h = hull.getContext('2d');
    h.fillStyle = '#aab4c3'; h.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 260; i++) { h.fillStyle = 'rgba(' + (i % 2 ? '255,255,255' : '20,30,50') + ',0.09)'; h.fillRect(Math.random() * 1024, Math.floor(Math.random() * 6) * 43, 20 + Math.random() * 70, 43); }
    h.fillStyle = 'rgba(30,41,59,0.65)';
    for (let x = 0; x < 1024; x += 64) h.fillRect(x, 0, 3, 256);
    for (const y of [40, 92, 128, 170, 216]) h.fillRect(0, y, 1024, 3);
    const tex = new THREE.CanvasTexture(hull); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
    const put = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y || 0; g.add(m); return m; };
    const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 64);
    put(lathe([[0.01, -1.5], [2.2, -1.45], [3.4, -1.05], [6.2, -0.55], [7.6, -0.12], [7.7, 0.12], [6.3, 0.55], [4, 1.1], [2.7, 1.45]]),
      new THREE.MeshStandardMaterial({ map: tex, metalness: 0.65, roughness: 0.28, emissive: 0x2a3550, side: THREE.DoubleSide }));
    const dome = put(new THREE.SphereGeometry(2.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x7ee7ff, emissive: 0x1d8fb0, metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.82 }), 1.35);
    dome.scale.y = 0.9;
    for (const [r, y] of [[7.66, 0], [2.75, 1.4], [2.3, -1.44]]) put(new THREE.TorusGeometry(r, 0.13, 8, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2, emissive: 0x334155 }), y);
    put(new THREE.CircleGeometry(2.1, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbdfcff, fog: false }), -1.52);
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      const lamp = put(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ fog: false }));
      lamp.position.set(Math.cos(a) * 7.05, -0.42, Math.sin(a) * 7.05);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.position.copy(lamp.position); g.add(halo);
      parts.push({ lamp, halo });
    }
    const beam = put(new THREE.CylinderGeometry(1.7, 5.4, 1, 48, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT, uA; varying vec2 vUv; void main(){ float rings = 0.75 + 0.25 * sin(vUv.y * 34.0 + uT * 9.0); float rays = 0.8 + 0.2 * sin(vUv.x * 120.0 + sin(uT * 2.0) * 6.0); gl_FragColor = vec4(vec3(0.45, 0.95, 1.0), uA * (0.08 + 0.3 * vUv.y * vUv.y) * rings * rays); }'
    }), -1.5);
    const spot = put(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x67e8f9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sky_ufo = { beam, spot };
  }

  let sky_ufo = null;
  // Comes in from far ahead, hovers low in front of the car, then sweeps over the player's head
  function flyUfo() {
    const t = sky.t, arrive = ss(0, 3, t), leave = ss(9.5, 13, t);
    const ahead = 220 - 176 * arrive - 90 * leave;
    const z = state.z - ahead, road = terrain.getRoadHeight(z);
    const y = 55 - 42 * arrive + Math.sin(t * 2.1) * 0.7 + 14 * leave;
    sky.g.position.set(terrain.getRoadCurveX(z) + state.x * 0.5 + Math.sin(t * 0.9) * 5 * (1 - leave), road + y, z);
    sky.g.rotation.set(Math.sin(t * 1.7) * 0.05, t * 0.7, Math.cos(t * 1.3) * 0.07);
    sky.parts.forEach((p, i) => {
      const on = Math.max(0, Math.sin(t * 9 - i * 1.05));
      p.lamp.material.color.setHSL((i % 3) * 0.33 + 0.02, 1, 0.35 + 0.55 * on);
      p.halo.material.color.copy(p.lamp.material.color);
      p.halo.scale.setScalar(0.8 + 2.6 * on);
    });
    const power = ss(2.4, 3.4, t) * (1 - ss(9, 10, t));
    const { beam, spot } = sky_ufo;
    beam.material.uniforms.uT.value = t;
    beam.material.uniforms.uA.value = power;
    beam.scale.y = Math.max(0.1, y - 1.5);
    spot.position.y = 0.12 - y;
    spot.material.opacity = 0.75 * power;
  }

  const views = {};
  function panorama(biome) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
    const g = c.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
    const ridge = (col, base, lo, hi, step, flatTop) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 256);
      for (let x = 0; x <= 2048; x += step) { const y = base - R(lo, hi); g.lineTo(x, y); g.lineTo(x + step * flatTop, y); }
      g.lineTo(2048, 256); g.fill();
    };
    const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (biome === 'desert') { ridge('#c98e76', 232, 20, 130, 170, 0.55); ridge('#b56d4c', 248, 8, 80, 130, 0.6); ridge('#d59a62', 256, 6, 30, 90, 0.2); }
    if (biome === 'coast') {
      ridge('#8fb3c9', 236, 0, 60, 160, 0.2); rect('#2b86a8', 0, 226, 2048, 30);
      for (let i = 0; i < 260; i++) rect('rgba(255,255,255,0.45)', R(0, 2048), R(228, 254), R(4, 20), 1);
      g.fillStyle = '#4f7f6a'; for (const x of [260, 900, 1600]) { g.beginPath(); g.ellipse(x, 228, R(90, 190), R(25, 55), 0, Math.PI, 0); g.fill(); }
    }
    if (biome === 'port') {
      for (let x = 0; x < 2048; x += R(20, 60)) rect('#8393a8', x, 256 - R(20, 60), R(18, 50), 80);
      for (let x = 60; x < 2048; x += R(150, 290)) { const h = R(110, 170); rect('#4f6180', x, 256 - h, 7, h); rect('#4f6180', x + 50, 256 - h, 7, h); rect('#4f6180', x - 40, 256 - h, 150, 9); rect('#4f6180', x + 25, 232 - h, 5, 26); rect('#4f6180', x - 22, 256 - h, 2, 46); }
      for (let x = 140; x < 2048; x += 520) { rect('#37465f', x, 222, 230, 34); rect('#cbd5e1', x + 170, 190, 40, 32); }
    }
    if (biome === 'neon') for (const [col, top] of [['#2a1550', 190], ['#140a2c', 140]]) for (let x = 0; x < 2048; x += R(30, 70)) {
      const w = R(26, 60), h = R(40, top); rect(col, x, 256 - h, w, h); rect(['#ff2bd6', '#22d3ee', '#a78bfa'][Math.floor(R(0, 3))], x, 256 - h, w, 3);
      for (let i = 0; i < 26; i++) rect(Math.random() < 0.5 ? '#fde68a' : '#67e8f9', x + R(2, w - 5), 256 - R(4, h), 3, 3);
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1100, 137).translate(0, 68, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    scene.add(m);
    return m;
  }

  function updateViews(dt) {
    const night = state.night || 0, fx = biomeFx;
    if (['port', 'desert', 'neon', 'coast'].includes(state.currentBiome) && !views[state.currentBiome]) views[state.currentBiome] = panorama(state.currentBiome);
    for (const [biome, m] of Object.entries(views)) {
      const want = biome === state.currentBiome ? 1 : 0;
      m.material.opacity = m.visible ? m.material.opacity + (want - m.material.opacity) * Math.min(1, dt * 1.5) : want * 0.02;
      m.visible = want > 0 || m.material.opacity > 0.02;
      m.material.color.setScalar(biome === 'neon' ? 1 : 1 - 0.82 * night);
      m.position.set(terrain.getRoadCurveX(state.z) + state.x, terrain.getRoadHeight(state.z) - 6, state.z - 430);
    }
    if (fx) {
      for (const mat of fx.cards) mat.color.setScalar(1 - 0.75 * night);
      if (fx.water) { fx.water.offset.y += dt * 0.05; fx.water.offset.x = Math.sin(performance.now() * 0.0004) * 0.03; }
    }
  }

  function updateSky(dt) {
    if (!sky) {
      skyTimer -= dt;
      const list = SKY[state.currentBiome];
      if (skyTimer > 0 || !list) return;
      const pool = state.night > 0.2 ? list.filter(k => k !== 'balloon' && k !== 'plane') : list;
      const kind = Math.random() < 0.14 ? 'ufo' : state.night > 0.6 && Math.random() < 0.65 ? 'star' : pool[Math.floor(Math.random() * pool.length)];
      if (!kind) return;
      const g = new THREE.Group(), dir = Math.random() < 0.5 ? 1 : -1, parts = [];
      const mat = c => new THREE.MeshBasicMaterial({ color: c, fog: false, transparent: true });
      const add = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); g.add(m); return m; };
      const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
      let life = 14, vx = 16 * dir, vy = 0, y = 50 + Math.random() * 20;
      const sprite = (name, d) => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: skyTexture(name, d), transparent: true, depthWrite: false, fog: false }));
        g.add(sp); return sp;
      };
      if (kind === 'ufo') {
        buildUfo(g, parts); life = 13; vx = 0;
      } else if (kind === 'heli') {
        const sp = sprite('heli0', dir); sp.scale.set(30, 15, 1);
        parts.push(sp); vx = 15 * dir;
      } else if (kind === 'plane') {
        const sp = sprite('plane', dir); sp.scale.set(64, 16, 1);
        y += 22; vx = 17 * dir; life = 18;
      } else if (kind === 'birds') {
        for (let i = 0; i < 9; i++) {
          const row = Math.ceil(i / 2), x = -row * 3 * dir, z = (i % 2 ? 1 : -1) * row * 2;
          for (const w of [-1, 1]) {
            const geo = B(0.5, 0.15, 1.5).translate(0, 0, w * 0.75);
            parts.push(add(geo, 0x1f2937, x, 0, z)); parts[parts.length - 1].userData.w = w;
          }
        }
        y -= 20; vx = 11 * dir;
      } else if (kind === 'balloon') {
        sprite('balloon', 1).scale.set(14, 17.5, 1);
        y += 6; vx = 3 * dir; vy = 0.5; life = 30;
      } else {
        const tail = add(B(26, 0.35, 0.35), 0xfff7d6, -13 * dir, 6.5, 0);
        tail.rotation.z = -0.46 * dir; add(B(1.4, 1.4, 1.4), 0xffffff, 0, 0, 0);
        y += 45; vx = 130 * dir; vy = -65; life = 1.4;
      }
      g.scale.setScalar(kind === 'ufo' ? 1 : kind === 'star' || kind === 'plane' || kind === 'heli' ? 1.2 : 1.9);
      if (kind === 'birds' || kind === 'balloon' || kind === 'heli') y -= 14;
      sky = { g, parts, kind, vx, vy, life, t: 0, x: -vx * life / 2, y };
      scene.add(g);
    }
    sky.t += dt;
    sky.g.position.set(state.x + sky.x + sky.vx * sky.t, sky.y + sky.vy * sky.t, state.z - 230);
    if (sky.kind === 'heli') {
      sky.parts[0].material.map = skyTexture('heli' + (Math.floor(sky.t * 24) % 4), sky.vx > 0 ? 1 : -1);
      sky.parts[0].material.color.setScalar(1 - 0.55 * (state.night || 0));
      sky.g.position.y += Math.sin(sky.t * 2.2) * 0.6;
    }
    if (sky.kind === 'ufo') flyUfo();
    if (sky.kind === 'birds') for (const p of sky.parts) p.rotation.x = p.userData.w * Math.sin(sky.t * 9) * 0.6;
    const fade = Math.min(1, sky.t * 3, (sky.life - sky.t) * 3);
    if (sky.kind !== 'ufo') sky.g.children.forEach(m => { m.material.opacity = Math.max(0, fade); });
    // no sky inside the tunnel
    sky.g.visible = state.currentBiome !== 'tunnel';
    if (sky.t > sky.life || ((sky.kind === 'balloon' || sky.kind === 'plane') && state.night > 0.2)) clearSky();
  }

  function clearSky() {
    if (sky) {
      scene.remove(sky.g);
      sky.g.children.forEach(m => { if (!m.isSprite) m.geometry.dispose(); m.material.dispose(); });
    }
    sky = null;
    skyTimer = 8 + Math.random() * 14;
  }

  return {
    update(dt) { updateSky(dt); updateViews(dt); },
    clear: clearSky
  };
}
