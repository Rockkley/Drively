import { THREE } from '../../engine/three.js';

export function normalFromHeight(h, size, strength, rx, ry) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y + mask) & mask, yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x + mask) & mask, xp = (x + 1) & mask;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);
      const idx = (y * size + x) * 4;
      d[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.floor(((1.0 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}

export function createAsphaltNormalTexture() {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = Math.random() * 0.72 + (Math.random() > 0.92 ? 0.28 : 0.0);
  // Fine high-frequency repeat (10x20 per chunk -> realistic small asphalt aggregate!)
  return normalFromHeight(h, size, 1.35, 10, 20);
}

export function createSidewalkNormalTexture() {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = (x % 32 < 2 || y % 32 < 2) ? -0.65 : 0.0;
      h[y * size + x] = 0.6 + edge + (Math.random() - 0.5) * 0.18;
    }
  }
  return normalFromHeight(h, size, 2.2, 4, 14);
}

export function createRockNormalTexture() {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const strata = Math.sin(y * 0.18 + Math.sin(x * 0.07) * 2.5) * 0.35;
      const crack = Math.sin(x * 0.12 + y * 0.05) * 0.22;
      h[y * size + x] = 0.5 + strata + crack + (Math.random() - 0.5) * 0.25;
    }
  }
  return normalFromHeight(h, size, 2.1, 12, 8);
}

export function createGroundNormalTexture(rx, ry) {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const patch = Math.sin(x * 0.11) * Math.cos(y * 0.11) * 0.25;
      h[y * size + x] = 0.5 + patch + (Math.random() - 0.5) * 0.45;
    }
  }
  return normalFromHeight(h, size, 1.5, rx, ry);
}

export function createRoofNormalTexture() {
  const size = 128;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const row = (y % 16) / 16;
      const col = ((x + Math.floor(y / 16) * 8) % 16) < 2 ? -0.35 : 0.0;
      h[y * size + x] = row * 0.55 + col + (Math.random() - 0.5) * 0.08;
    }
  }
  return normalFromHeight(h, size, 2.0, 4, 4);
}

export function createFacadeNormalTexture(cols, rows) {
  const size = 256;
  const h = new Float32Array(size * size);
  const cw = size / cols;
  const rh = (size - 28) / rows;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let val = 0.72 + (Math.random() - 0.5) * 0.06;
      if (y >= 4 && y < size - 28) {
        const ly = (y - 4) % rh;
        const lx = x % cw;
        if (lx > 4 && lx < cw - 4 && ly > 4 && ly < rh - 5) val = 0.2; // recessed window glass
      }
      h[y * size + x] = val;
    }
  }
  return normalFromHeight(h, size, 2.2, 1, 1);
}

export function createNoiseBumpTexture(scale = 256, contrast = 1.0) {
  const c = document.createElement('canvas'); c.width = scale; c.height = scale;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(scale, scale);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.floor(128 + (Math.random() - 0.5) * 180 * contrast)));
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

export function createCarFlakeNormalTexture() {
  const size = 128;
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = Math.random();
  return normalFromHeight(h, size, 0.32, 6, 6);
}
