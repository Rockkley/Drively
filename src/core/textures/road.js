import { THREE } from '../../engine/three.js';

export function createAsphaltTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 512);
  const img = ctx.getImageData(0, 0, 512, 512); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  // Subtle fine asphalt cracks & weathered streaks
  ctx.strokeStyle = 'rgba(10,12,16,0.3)'; ctx.lineWidth = 1.1;
  for (let i = 0; i < 6; i++) {
    let cx = Math.random() * 512, cy = Math.random() * 512;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) { cx += (Math.random() - 0.5) * 22; cy += Math.random() * 24; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(8, 10, 14, 0.28)';
  [76, 196, 316, 436].forEach(lx => { ctx.fillRect(lx - 26, 0, 19, 512); ctx.fillRect(lx + 8, 0, 19, 512); });
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(220,226,232,0.75)' : 'rgba(239,68,68,0.6)';
    ctx.fillRect(0, y, 8, 64); ctx.fillRect(504, y, 8, 64);
  }
  ctx.fillStyle = '#dce2e8'; ctx.fillRect(14, 0, 5, 512); ctx.fillRect(493, 0, 5, 512);
  ctx.fillStyle = '#eab308'; ctx.fillRect(249, 0, 5, 512); ctx.fillRect(258, 0, 5, 512);
  ctx.fillStyle = '#e2e8f0';
  for (let y = 0; y < 512; y += 128) { ctx.fillRect(132, y + 18, 5, 62); ctx.fillRect(375, y + 18, 5, 62); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowyAsphaltTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // Snowy road base
  ctx.fillStyle = '#dce6f0'; ctx.fillRect(0, 0, 512, 512);
  // Drifted snow patches
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = Math.random() > 0.4 ? 'rgba(248, 252, 255, 0.55)' : 'rgba(182, 198, 214, 0.4)';
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, Math.random() * 512, 18 + Math.random() * 44, 30 + Math.random() * 60, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dark packed asphalt tire tracks in all 4 lanes
  [76, 196, 316, 436].forEach(lx => {
    [-18, 18].forEach(off => {
      const g = ctx.createLinearGradient(lx + off - 18, 0, lx + off + 18, 0);
      g.addColorStop(0, 'rgba(60, 72, 88, 0)');
      g.addColorStop(0.25, 'rgba(48, 58, 72, 0.72)');
      g.addColorStop(0.5, 'rgba(38, 46, 58, 0.88)');
      g.addColorStop(0.75, 'rgba(48, 58, 72, 0.72)');
      g.addColorStop(1, 'rgba(60, 72, 88, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(lx + off - 18, 0, 36, 512);
    });
  });
  // Slightly buried lane markings
  ctx.fillStyle = 'rgba(234, 179, 8, 0.45)';
  ctx.fillRect(249, 0, 5, 512); ctx.fillRect(258, 0, 5, 512);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let y = 0; y < 512; y += 128) { ctx.fillRect(132, y + 18, 5, 62); ctx.fillRect(375, y + 18, 5, 62); }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWetRoughnessTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#555555'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 16 + Math.random() * 38;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(12,12,12,0.85)');
    g.addColorStop(1, 'rgba(85,85,85,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6); return tex;
}

export function createCrosswalkTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(235, 240, 245, 0.78)';
  for (let x = 22; x < 490; x += 42) ctx.fillRect(x, 12, 24, 104);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

// Weathered granite/concrete curb block texture (expansion joints, aggregate grain, edge wear, grime base)
export function createCurbTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  const baseG = ctx.createLinearGradient(0, 0, 0, 128);
  baseG.addColorStop(0.0, '#b9c1cc'); // slightly sun-bleached upper bevel
  baseG.addColorStop(0.18, '#9ea7b4');
  baseG.addColorStop(0.75, '#868f9c');
  baseG.addColorStop(1.0, '#5a626d'); // road grime / tire dust along gutter base
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, 512, 128);

  // Individual granite curb block tone variation + vertical mortar joints
  const blocks = 4;
  const bw = 512 / blocks;
  for (let bi = 0; bi < blocks; bi++) {
    const bx = bi * bw;
    const shade = (Math.random() - 0.5) * 18;
    ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(15,20,28,${-shade / 255})`;
    ctx.fillRect(bx + 2, 0, bw - 4, 128);
    // Dark recessed expansion joint
    ctx.fillStyle = 'rgba(28,33,40,0.72)';
    ctx.fillRect(bx, 0, 3, 128);
    ctx.fillStyle = 'rgba(235,240,248,0.28)';
    ctx.fillRect(bx + 3, 0, 2, 128);
  }

  // Fine concrete / granite mineral speckle & pores
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512, y = Math.random() * 128;
    const sz = Math.random() > 0.85 ? 2 : 1;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(240,245,252,0.16)' : 'rgba(30,36,44,0.20)';
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle rain streak drips & tire scuffs near lower gutter
  for (let i = 0; i < 38; i++) {
    const x = Math.random() * 512;
    const w = 3 + Math.random() * 8;
    const h = 18 + Math.random() * 54;
    ctx.fillStyle = 'rgba(26,30,36,0.14)';
    ctx.fillRect(x, 128 - h, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = 4;
  return tex;
}

export function createCurbNormalTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 512, 128);
  const blocks = 4;
  const bw = 512 / blocks;
  for (let bi = 0; bi < blocks; bi++) {
    const bx = bi * bw;
    // Normal slope at vertical slab joint
    ctx.fillStyle = '#3880ff'; ctx.fillRect(bx, 0, 2, 128);
    ctx.fillStyle = '#c880ff'; ctx.fillRect(bx + 2, 0, 2, 128);
  }
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512, y = Math.random() * 128;
    const nx = 112 + Math.floor(Math.random() * 32);
    const ny = 112 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${nx},${ny},250)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  return tex;
}
