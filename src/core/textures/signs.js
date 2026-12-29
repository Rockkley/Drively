import { THREE } from '../../engine/three.js';

export function createCityWelcomeTexture(cityType) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, cityType.bg); grad.addColorStop(1, '#070b14');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = cityType.accent; ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 1000, 232);
  // Decorative emblem circle
  ctx.fillStyle = cityType.accent;
  ctx.beginPath(); ctx.arc(106, 128, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#070b14'; ctx.font = '900 40px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('90', 106, 130);
  // Subtitle & City Name
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 32px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(cityType.subtitle, 186, 86);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 68px Inter, sans-serif';
  ctx.fillText(cityType.name, 186, 158);
  // Right arrow
  ctx.fillStyle = cityType.accent; ctx.font = '900 64px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('↑', 974, 132);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createRoadSignTexture(label) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f4c3a'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 36px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 256, 66);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createSpeedSignTexture(num) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#0f172a'; ctx.font = '900 48px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 66);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createWarningSignTexture(symbol) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(64, 10); ctx.lineTo(118, 110); ctx.lineTo(10, 110); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 12; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(64, 14); ctx.lineTo(114, 108); ctx.lineTo(14, 108); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#0f172a'; ctx.font = '800 46px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 64, 80);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createChevronTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(54, 0); ctx.lineTo(86, 32); ctx.lineTo(54, 64); ctx.lineTo(24, 64); ctx.lineTo(56, 32);
  ctx.closePath(); ctx.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createCrossRoadTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 256);
  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const gx = Math.random() * 512, gy = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  // White edge lines
  ctx.fillStyle = '#dce2e8';
  ctx.fillRect(0, 8, 512, 6);
  ctx.fillRect(0, 242, 512, 6);
  // Double yellow center line
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 122, 512, 4);
  ctx.fillRect(0, 130, 512, 4);
  // Dashed lane dividers for 4-lane cross avenue
  ctx.fillStyle = '#e2e8f0';
  for (let x = 16; x < 512; x += 64) {
    ctx.fillRect(x, 64, 34, 4);
    ctx.fillRect(x, 188, 34, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIntersectionBoxTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 512);
  // Asphalt grain matching main road
  for (let i = 0; i < 3200; i++) {
    const gx = Math.random() * 512, gy = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  // Subtle yellow criss-cross junction box markings ("do not block box")
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.34)';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 464, 464);
  ctx.beginPath();
  for (let i = -512; i < 1024; i += 64) {
    ctx.moveTo(i, 24); ctx.lineTo(i + 464, 488);
    ctx.moveTo(i, 488); ctx.lineTo(i + 464, 24);
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(24, 24, 464, 464); ctx.clip();
  ctx.stroke();
  ctx.restore();
  // Crisp white stop bars on ALL 4 approaches
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(26, 6, 460, 10);
  ctx.fillRect(26, 496, 460, 10);
  ctx.fillRect(6, 26, 10, 460);
  ctx.fillRect(496, 26, 10, 460);
  // Curved corner radius markings
  ctx.strokeStyle = '#dce2e8'; ctx.lineWidth = 6;
  [[0,0,0,Math.PI/2],[512,0,Math.PI/2,Math.PI],[512,512,Math.PI,Math.PI*1.5],[0,512,Math.PI*1.5,Math.PI*2]].forEach(([x,y,a1,a2]) => {
    ctx.beginPath(); ctx.arc(x, y, 22, a1, a2); ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMallSignTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 128);
  g.addColorStop(0, '#0f294a'); g.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 44px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ТЦ ГАЛЕРЕЯ', 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
