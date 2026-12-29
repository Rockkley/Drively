import { disposeObject3D } from '../engine/dispose.js';
import { THREE } from '../engine/three.js';
import { CONFIG as C } from '../core/config.js';
import { terrain } from '../world/terrain.js';
import { forks } from '../world/terrain.js';
import { box } from '../engine/primitives.js';

// Physical road fork: two diverging branches, the chosen one decides the next biome.
export function createFork(scene, sharedTex, state, callbacks) {
  // ---------- Physical fork: the road splits into two branches ----------
  const NAMES = { city: '🏙️ Город', fields: '🌾 Поля', village: '🏡 Деревня', forest: '🌲 Лес', mountains: '🏔️ Горы', tunnel: '🚇 Туннель', port: '⚓ Порт', desert: '🏜️ Пустыня', neon: '🌃 Неон', coast: '🌊 Море' };
  const GROUND = { city: 'groundCityMat', fields: 'groundFieldMat', village: 'groundVillageMat', forest: 'groundForestMat', mountains: 'groundMountainMat', tunnel: 'groundCityMat', port: 'groundCityMat', desert: 'groundFieldMat', neon: 'groundCityMat', coast: 'groundFieldMat' };
  // Roadside preview of the destination: [colour, width, height, sides]
  const PREVIEW = { city: [0x64748b, 4, 13, 4], fields: [0xd4a942, 1.6, 1.4, 10], village: [0xb45309, 3, 3.2, 4], forest: [0x1e4d36, 2.2, 7, 6], mountains: [0x78716c, 4, 6, 5], tunnel: [0x475569, 1.2, 6, 8], port: [0xc2410c, 4, 5, 4], desert: [0xd9a066, 5, 3, 5], neon: [0xd946ef, 2, 11, 4], coast: [0x0ea5e9, 3, 2, 10] };
  const ss = (a, b, x) => terrain.smoothstep(a, b, x);
  let fork = null, asphalt = null;

  function clearFork() {
    if (fork) {
      scene.remove(fork.group);
      disposeObject3D(fork.group, new Set(Object.values(sharedTex).concat(asphalt || [])));
    }
    fork = null;
    forks.limits = null;
    forks.bend = null;
  }

  // Distance of a branch centre from the middle, s metres after the split starts
  function offset(t, side, chosenSide = fork.side) {
    const out = 5.5 + 22.5 * ss(0, 180, t);
    if (!chosenSide) return out;
    return side === chosenSide ? out - 22.5 * ss(240, 420, t) : out + 30 * ss(240, 420, t);
  }

  function strip(mat, x1, y1, x2, y2, from) {
    const pos = [], uv = [], idx = [], N = 84;
    for (let i = 0; i <= N; i++) {
      const t = from + (420 - from) * i / N;
      pos.push(x1(t), y1, -(fork.a + t), x2(t), y2, -(fork.a + t));
      uv.push(0, t / 14, 1, t / 14);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }

  function buildRoads() {
    if (!asphalt) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#343a44'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? '#2b3039' : '#414855'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
      g.fillStyle = '#e5e7eb'; g.fillRect(8, 0, 6, 256); g.fillRect(242, 0, 6, 256); g.fillRect(125, 0, 6, 110);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
      asphalt = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.1 });
    }
    if (fork.roads) { fork.group.remove(fork.roads); fork.roads.children.forEach(o => o.geometry.dispose()); }
    const roads = fork.roads = new THREE.Group();
    const rail = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const c = t => side * offset(t, side);
      roads.add(strip(asphalt, t => c(t) - 5.5, side < 0 ? 0.02 : 0.021, t => c(t) + 5.5, side < 0 ? 0.02 : 0.021, 0));
      for (const edge of [-1, 1]) {
        const x = t => c(t) + edge * 5.7;
        // inner rails start only where the two branches have parted
        roads.add(strip(rail, x, 0.45, x, 0.95, edge === -side ? 55 : 0));
      }
    }
    fork.group.add(roads);
  }

  function buildFork(f, options) {
    fork = { a: f.a, b: f.b, key: f.key, options, side: 0, group: new THREE.Group() };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 420), sharedTex[GROUND[f.slot.biome] || 'groundCityMat']);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.08, -(f.a + 210));
    ground.receiveShadow = true;
    fork.group.add(ground);
    buildRoads();
    options.forEach((biome, i) => {
      const side = i ? 1 : -1, [color, w, h, seg] = PREVIEW[biome];
      const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(biome === 'forest' || biome === 'mountains' ? 0 : w / 2, w / 2, h, seg),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }), 20);
      const o = new THREE.Object3D();
      for (let k = 0; k < 20; k++) {
        const t = 50 + k * 18;
        o.position.set(side * (5.5 + 22.5 * ss(0, 180, t) + 10 + (k % 3) * 2.5), h / 2, -(f.a + t));
        o.updateMatrix(); im.setMatrixAt(k, o.matrix);
      }
      im.computeBoundingSphere();
      fork.group.add(im);
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = i ? '#1d4ed8' : '#15803d'; g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = 'bold 36px sans-serif'; g.fillText(NAMES[biome], 128, 56);
      g.font = 'bold 48px sans-serif'; g.fillText(i ? '➡' : '⬅', 128, 112);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: tex }));
      board.position.set(side * 5.5, 6.5, -(f.a + 4));
      fork.group.add(board);
    });
    const zs = -(f.a + 4);
    fork.group.add(box(24, 0.35, 0.35, 0x64748b, 0, 8.4, zs - 0.3), box(0.4, 8.4, 0.4, 0x64748b, -12, 4.2, zs), box(0.4, 8.4, 0.4, 0x64748b, 12, 4.2, zs));
    // crash cushion on the island nose
    fork.group.add(box(1.2, 1.3, 1.2, 0xfacc15, 0, 0.65, -(f.a + 62)), box(1.3, 0.3, 1.3, 0x111827, 0, 0.9, -(f.a + 62)));
    scene.add(fork.group);
  }

  function updateFork() {
    const d = Math.max(0, -state.z);
    if (!fork) {
      const f = forks.zone(d);
      if (!f || d < f.a - 500 || d > f.a) return;
      const pool = Object.keys(NAMES).filter(b => b !== f.slot.biome);
      const options = [0, 1].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      buildFork(f, options);
      if (callbacks.onToast) callbacks.onToast('🔀 Развилка: ' + NAMES[options[0]] + ' ⬅  ➡ ' + NAMES[options[1]], 'warm');
      return;
    }
    const t = d - fork.a;
    if (!fork.side && t >= 25) {
      fork.side = state.x < 0 ? -1 : 1;
      const pick = fork.options[fork.side < 0 ? 0 : 1];
      forks.chosen.set(fork.key, pick);
      buildRoads();
      const chosenFork = fork, sd = fork.side;
      forks.bend = dist => {
        const u = dist - chosenFork.a;
        return u > 25 && u < 420 ? sd * (offset(u, sd, sd) - 5.5) * ss(25, 80, u) : 0;
      };
      if (forks.rebuild) forks.rebuild(-fork.b);
      if (callbacks.onToast) callbacks.onToast('Курс: ' + NAMES[pick], 'warm');
    }
    forks.limits = null;
    if (fork.side && t < 420) {
      const k = ss(25, 80, t), c = fork.side * 5.5, max = C.MAX_STEER_X;
      forks.limits = [-max + (c - 4.4 + max) * k, max + (c + 4.4 - max) * k];
    }
    // Traffic does not drive through the island
    if (callbacks.getTraffic) {
      for (const car of callbacks.getTraffic()) {
        const cd = -car.mesh.position.z;
        if (!car.isPolice && cd > fork.a - 30 && cd < fork.b) car.mesh.position.z = -(fork.b + 30 + Math.random() * 120);
      }
    }
    if (d > fork.b + 70) clearFork();
  }

  return {
    update: updateFork,
    clear: clearFork,
    blocks: d => !!fork && d > fork.a - 150 && d < fork.b
  };
}
