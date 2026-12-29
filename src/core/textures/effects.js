import { THREE } from '../../engine/three.js';

export function createEnvTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#0f2557');
  grad.addColorStop(0.28, '#2563eb');
  grad.addColorStop(0.45, '#7dd3fc');
  grad.addColorStop(0.495, '#f8fafc');
  grad.addColorStop(0.515, '#1e293b');
  grad.addColorStop(0.58, '#0f172a');
  grad.addColorStop(1.00, '#050811');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Bright studio-like softbox cloud streaks for crisp car paint & glass reflections
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const x = 40 + i * 82;
    const y = 38 + (i % 3) * 24;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 58);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.5, 'rgba(224,242,254,0.22)');
    g.addColorStop(1, 'rgba(224,242,254,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, 64, 16, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Warm sun hotspot for sharp specular clearcoat glints
  const sg = ctx.createRadialGradient(170, 74, 3, 170, 74, 52);
  sg.addColorStop(0.0, 'rgba(255,252,235,1.0)');
  sg.addColorStop(0.25, 'rgba(255,232,175,0.78)');
  sg.addColorStop(1.0, 'rgba(255,200,120,0.0)');
  ctx.fillStyle = sg; ctx.fillRect(110, 14, 120, 120);
  // Crisp horizon specular strip
  const hg = ctx.createLinearGradient(0, 118, 0, 134);
  hg.addColorStop(0, 'rgba(255,248,225,0)');
  hg.addColorStop(0.45, 'rgba(255,250,235,0.85)');
  hg.addColorStop(0.55, 'rgba(30,41,59,0.92)');
  hg.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.fillStyle = hg; ctx.fillRect(0, 118, 512, 16);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLightPoolTexture(color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, color); g.addColorStop(0.45, color.replace('1)', '0.3)')); g.addColorStop(1, color.replace('1)', '0)'));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createBeamTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255, 252, 232, 0.62)'); g.addColorStop(0.55, 'rgba(220, 240, 255, 0.22)');
  g.addColorStop(1, 'rgba(200, 230, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(46, 256); ctx.lineTo(82, 256); ctx.lineTo(126, 0); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
  return new THREE.CanvasTexture(c);
}

export function createCloudTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  [[64, 70, 42], [112, 54, 48], [164, 64, 44], [198, 76, 32]].forEach(([x, y, r]) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.68)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
  return new THREE.CanvasTexture(c);
}
