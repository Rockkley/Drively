import { THREE } from '../../engine/three.js';
import { normalFromHeight } from './normalMaps.js';

export function createTireTextures() {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c22'; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const groove = (x % 16 < 3) || ((y + (x > 64 ? 6 : 0)) % 14 < 3);
      h[y * size + x] = groove ? 0.12 : 0.88 + (Math.random() - 0.5) * 0.1;
      if (groove) { ctx.fillStyle = '#0c0f14'; ctx.fillRect(x, y, 1, 1); }
    }
  }
  const diff = new THREE.CanvasTexture(c);
  diff.wrapS = THREE.RepeatWrapping; diff.wrapT = THREE.RepeatWrapping;
  diff.repeat.set(2, 4); diff.colorSpace = THREE.SRGBColorSpace;
  return { map: diff, normalMap: normalFromHeight(h, size, 2.2, 2, 4) };
}

export function createCarbonTextures() {
  const size = 64;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0);
      const shade = weave ? 26 : 16;
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x, y, 1, 1);
      h[y * size + x] = weave ? 0.72 : 0.34;
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 1.4, 4, 4) };
}

export function createBarkTextures() {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a4132'; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ridge = Math.sin(x * 0.55 + Math.sin(y * 0.14) * 2.1) * 0.5 + 0.5;
      h[y * size + x] = ridge * 0.75 + Math.random() * 0.25;
      const v = Math.floor(ridge * 38 - 18);
      ctx.fillStyle = `rgb(${Math.max(20, 86 + v)},${Math.max(15, 62 + v)},${Math.max(12, 46 + v)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 2.4, 2, 3) };
}

export function createFoliageTextures(baseHex, tipHex) {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let i = 0; i < 360; i++) {
    const px = Math.random() * size, py = Math.random() * size, r = 4 + Math.random() * 7;
    ctx.fillStyle = Math.random() > 0.45 ? tipHex : baseHex;
    ctx.globalAlpha = 0.65;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < h.length; i++) h[i] = Math.random();
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 1.9, 3, 3) };
}

export function createWoodPlankTextures(baseColor) {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const seam = (y % 16 < 2);
    for (let x = 0; x < size; x++) {
      const grain = Math.sin(x * 0.22 + Math.sin(y * 0.45) * 3.0) * 0.14;
      h[y * size + x] = seam ? 0.12 : 0.68 + grain + (Math.random() - 0.5) * 0.1;
      if (seam) { ctx.fillStyle = 'rgba(20,12,6,0.45)'; ctx.fillRect(x, y, 1, 1); }
      else if (grain > 0.08) { ctx.fillStyle = 'rgba(255,235,205,0.12)'; ctx.fillRect(x, y, 1, 1); }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 2.2, 3, 2) };
}

export function createSteelTextures() {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#738296'; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const brush = (Math.random() - 0.5) * 16;
    ctx.fillStyle = `rgba(${115 + brush},${130 + brush},${150 + brush},0.35)`;
    ctx.fillRect(0, y, size, 1);
    for (let x = 0; x < size; x++) {
      const rivet = ((x % 32 === 4 || x % 32 === 28) && (y % 32 === 4 || y % 32 === 28));
      h[y * size + x] = rivet ? 0.98 : 0.5 + (Math.random() - 0.5) * 0.08;
      if (rivet) {
        ctx.fillStyle = 'rgba(220,232,245,0.7)';
        ctx.fillRect(x - 1, y - 1, 3, 3);
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 1.8, 4, 2) };
}

export function createHayTextures() {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c89e3c'; ctx.fillRect(0, 0, size, size);
  const h = new Float32Array(size * size);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const len = 10 + Math.random() * 18, ang = (Math.random() - 0.5) * 0.6;
    ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(232,196,92,0.75)' : 'rgba(148,108,32,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();
  }
  for (let i = 0; i < h.length; i++) h[i] = Math.random();
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2); map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap: normalFromHeight(h, size, 1.8, 3, 2) };
}

export function createRoofShingleTexture(baseHex, darkHex, hiHex) {
  const size = 128;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    const off = (row % 2) * 8;
    for (let col = -1; col < 9; col++) {
      const x = col * 16 + off;
      ctx.fillStyle = Math.random() > 0.5 ? hiHex : baseHex;
      ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = darkHex;
      ctx.fillRect(x, y + 14, 16, 2);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4); map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
