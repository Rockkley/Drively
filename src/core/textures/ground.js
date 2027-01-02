import { THREE } from '../../engine/three.js';

export function createSidewalkTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c727c'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.36)'; ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
  for (let y = 0; y <= 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 14); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createFieldTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4f7d35'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(145, 182, 62, 0.42)' : 'rgba(62, 98, 34, 0.35)';
    ctx.fillRect(0, y, 256, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 10); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createForestFloorTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#263d24'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = Math.random() > 0.4 ? 'rgba(56, 88, 42, 0.38)' : 'rgba(72, 52, 34, 0.35)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 10, 6 + Math.random() * 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 8); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createRockTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#525b66';
  ctx.fillRect(0, 0, 512, 512);

  // Geological horizontal/diagonal strata bands with granite & warm ochre mineral variation
  for (let y = 0; y < 512; y += 3) {
    const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.13) * 8;
    const base = 70 + Math.round(Math.sin(y * 0.075) * 18 + (Math.random() - 0.5) * 16);
    const warm = Math.round(Math.max(0, Math.sin(y * 0.031 + 1.2)) * 18);
    ctx.fillStyle = `rgba(${base + warm},${base + Math.round(warm * 0.6) + 2},${base + 6},0.65)`;
    ctx.fillRect(0, y, 512, 4 + Math.floor(Math.random() * 5));
    if (y % 18 === 0) {
      ctx.strokeStyle = 'rgba(28,33,40,0.48)';
      ctx.lineWidth = 1.5 + Math.random() * 1.5;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 24) {
        const yy = y + Math.sin(x * 0.025 + wave) * 6 + (Math.random() - 0.5) * 3;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  // Angular cliff fracture veins & vertical crevices
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 28 + Math.random() * 90;
    ctx.strokeStyle = Math.random() > 0.35 ? 'rgba(24,29,36,0.42)' : 'rgba(148,158,170,0.28)';
    ctx.lineWidth = 1 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 28, y + len * 0.6);
    ctx.lineTo(x + (Math.random() - 0.5) * 44, y + len);
    ctx.stroke();
  }

  // Fine granite grain speckle
  for (let i = 0; i < 3200; i++) {
    const s = 45 + Math.floor(Math.random() * 115);
    ctx.fillStyle = `rgba(${s},${s + 2},${s + 5},0.22)`;
    const sz = 1 + Math.random() * 2.5;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
