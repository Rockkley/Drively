import { THREE } from '../../engine/three.js';
import { createFacadeNormalTexture } from './normalMaps.js';

function createBuildingFacade(palette, cols, rows) {
  const diffC = document.createElement('canvas'); diffC.width = 256; diffC.height = 512;
  const dctx = diffC.getContext('2d');
  const emisC = document.createElement('canvas'); emisC.width = 256; emisC.height = 512;
  const ectx = emisC.getContext('2d');
  const roughC = document.createElement('canvas'); roughC.width = 256; roughC.height = 512;
  const rctx = roughC.getContext('2d');
  dctx.fillStyle = palette.bg; dctx.fillRect(0, 0, 256, 512);
  // Subtle concrete / brick micro-grain on wall
  for (let i = 0; i < 1800; i++) {
    const gx = Math.random() * 256, gy = Math.random() * 512;
    dctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    dctx.fillRect(gx, gy, 3 + Math.random() * 4, 2 + Math.random() * 2);
  }
  ectx.fillStyle = '#000'; ectx.fillRect(0, 0, 256, 512);
  rctx.fillStyle = '#cfcfcf'; rctx.fillRect(0, 0, 256, 512); // Matte concrete/brick wall
  const cw = 256 / cols; const rh = (512 - 58) / rows;
  for (let r = 0; r < rows; r++) {
    const y = 8 + r * rh;
    // Floor ledge + subtle ambient shadow beneath
    dctx.fillStyle = palette.frame; dctx.fillRect(0, y + rh - 5, 256, 4);
    dctx.fillStyle = 'rgba(0,0,0,0.22)'; dctx.fillRect(0, y + rh - 1, 256, 3);
    for (let c = 0; c < cols; c++) {
      const x = c * cw + 6, ww = cw - 12, wh = rh - 10;
      dctx.fillStyle = palette.frame; dctx.fillRect(x - 2, y - 2, ww + 4, wh + 4);
      // Glossy window glass gradient (sky reflection top, dark interior bottom)
      const wg = dctx.createLinearGradient(x, y, x, y + wh);
      wg.addColorStop(0, '#9bd0ff');
      wg.addColorStop(0.28, palette.glass);
      wg.addColorStop(1, '#0b1220');
      dctx.fillStyle = wg; dctx.fillRect(x, y, ww, wh);
      // Window mullion divider
      dctx.fillStyle = palette.frame;
      dctx.fillRect(x + ww * 0.5 - 1, y, 2, wh);
      // Glossy glass roughness (dark = shiny reflection!)
      rctx.fillStyle = '#181818'; rctx.fillRect(x, y, ww, wh);
      const rnd = Math.random();
      if (rnd > 0.48) {
        ectx.fillStyle = palette.neon ? palette.neon : (rnd > 0.85 ? '#ccebff' : rnd > 0.68 ? '#ffd899' : '#ffbe6b');
        ectx.globalAlpha = 0.45 + Math.random() * 0.55;
        ectx.fillRect(x + 1, y + 1, ww - 2, wh - 2);
        ectx.globalAlpha = 1;
      }
    }
  }
  dctx.fillStyle = '#141a22'; dctx.fillRect(0, 458, 256, 54);
  for (let s = 0; s < 3; s++) {
    const sx = 12 + s * 82;
    dctx.fillStyle = '#ffe5b4'; dctx.fillRect(sx, 474, 68, 32);
    rctx.fillStyle = '#242424'; rctx.fillRect(sx, 474, 68, 32);
    ectx.fillStyle = s === 1 ? palette.shop : '#ffd089'; ectx.fillRect(sx, 474, 68, 32);
    dctx.fillStyle = palette.shop; dctx.fillRect(sx, 462, 68, 9);
  }
  const diffTex = new THREE.CanvasTexture(diffC); diffTex.colorSpace = THREE.SRGBColorSpace; diffTex.anisotropy = 4;
  const emisTex = new THREE.CanvasTexture(emisC); emisTex.colorSpace = THREE.SRGBColorSpace;
  const roughTex = new THREE.CanvasTexture(roughC); roughTex.anisotropy = 4;
  return { diffTex, emisTex, roughTex };
}

export function createBillboardTexture(idx) {
  const msgs = [
    { bg: '#0f172a', fg: '#84cc16', sub: 'ЭНЕРГЕТИК · ЗАРЯДИ НОЧЬ', title: 'VOLT-X ENERGY' },
    { bg: '#3b0a0a', fg: '#facc15', sub: 'ДОСТАВКА ЗА 15 МИНУТ', title: 'ПИЦЦА 24' },
    { bg: '#1e1b4b', fg: '#38bdf8', sub: 'БЕСПРОВОДНЫЕ НАУШНИКИ', title: 'SOUNDWAVE PRO' },
    { bg: '#1c1917', fg: '#fb923c', sub: 'КРОССОВКИ ДЛЯ СКОРОСТИ', title: 'KROX RUN' },
    { bg: '#0c261c', fg: '#34d399', sub: 'СИНТЕТИЧЕСКОЕ МАСЛО', title: 'TURBO LUBE' },
    { bg: '#2a0e36', fg: '#e879f9', sub: 'ХИТЫ 80-Х И СИНТВЕЙВ', title: 'РАДИО 104.2 FM' },
    { bg: '#082f49', fg: '#22d3ee', sub: 'НОВЫЙ ЭЛЕКТРОКАР', title: 'APEX GT-E' },
    { bg: '#2e1a05', fg: '#fbbf24', sub: 'КЛУБ АВТОМАТОВ ДО УТРА', title: 'PIXEL ARCADE' }
  ];
  const m = msgs[idx % msgs.length];
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const ctx = c.getContext('2d');
  const bgG = ctx.createLinearGradient(0, 0, 512, 192);
  bgG.addColorStop(0, m.bg); bgG.addColorStop(1, '#0b0f1a');
  ctx.fillStyle = bgG; ctx.fillRect(0, 0, 512, 192);
  // Subtle decorative diagonal stripes
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let sx = -40; sx < 560; sx += 56) {
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 24, 0); ctx.lineTo(sx - 40, 192); ctx.lineTo(sx - 64, 192); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = m.fg; ctx.lineWidth = 7; ctx.strokeRect(6, 6, 500, 180);

  // Custom vector illustration on the left side of each billboard
  ctx.save();
  ctx.translate(78, 96);
  const k = idx % msgs.length;
  if (k === 0) {
    // VOLT-X ENERGY: glowing lightning bolt & energy aura
    ctx.fillStyle = 'rgba(132,204,22,0.22)'; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bef264';
    ctx.beginPath(); ctx.moveTo(8, -46); ctx.lineTo(-24, 6); ctx.lineTo(-2, 6); ctx.lineTo(-10, 46); ctx.lineTo(26, -8); ctx.lineTo(4, -8); ctx.closePath(); ctx.fill();
  } else if (k === 1) {
    // ПИЦЦА 24: appetizing illustrated pizza slice with pepperoni
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.moveTo(-36, -24); ctx.lineTo(42, 0); ctx.lineTo(-36, 36); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a16207'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-36, -26); ctx.quadraticCurveTo(-48, 6, -36, 38); ctx.stroke();
    ctx.fillStyle = '#dc2626';
    [[-12, -2], [8, 2], [-14, 16]].forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill(); });
  } else if (k === 2) {
    // SOUNDWAVE PRO: neon equalizer bars & arc
    [-28,-14,0,14,28].forEach((bx, bi) => {
      const bh = [26, 52, 68, 44, 30][bi];
      ctx.fillStyle = bi % 2 === 0 ? '#38bdf8' : '#818cf8';
      ctx.fillRect(bx - 4, -bh * 0.5, 8, bh);
    });
  } else if (k === 3) {
    // KROX RUN: dynamic speed chevron & wing
    ctx.fillStyle = '#fb923c';
    [-22, 0, 22].forEach((ox) => {
      ctx.beginPath(); ctx.moveTo(ox - 16, -28); ctx.lineTo(ox + 12, 0); ctx.lineTo(ox - 16, 28); ctx.lineTo(ox - 4, 28); ctx.lineTo(ox + 24, 0); ctx.lineTo(ox - 4, -28); ctx.closePath(); ctx.fill();
    });
  } else if (k === 4) {
    // TURBO LUBE: glowing oil drop & gauge arc
    ctx.strokeStyle = '#34d399'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 4, 38, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
    ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(26, 8, 0, 32); ctx.quadraticCurveTo(-26, 8, 0, -34); ctx.fill();
  } else if (k === 5) {
    // РАДИО 104.2 FM: retro synthwave striped sun
    const sg = ctx.createLinearGradient(0, -40, 0, 40);
    sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#e879f9');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = m.bg;
    for (let sy = 8; sy < 36; sy += 9) ctx.fillRect(-42, sy, 84, 3.5);
  } else if (k === 6) {
    // APEX GT-E: sleek electric sports coupe silhouette
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath(); ctx.moveTo(-42, 16); ctx.lineTo(-34, -2); ctx.lineTo(-10, -22); ctx.lineTo(24, -20); ctx.lineTo(44, 4); ctx.lineTo(44, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-24, 18, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 18, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.fillRect(36, 0, 8, 5);
  } else {
    // PIXEL ARCADE: crisp joystick & star
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-30, 12, 60, 16);
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-4, -22, 8, 36);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -28, 14, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText(m.sub, 146, 70);
  ctx.fillStyle = m.fg; ctx.font = '900 44px Inter, sans-serif';
  ctx.fillText(m.title, 146, 130);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createShopAwningTexture(label, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 16, 96);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 32px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeFacadeMat(palette, cols, rows) {
  const { diffTex, emisTex, roughTex } = createBuildingFacade(palette, cols, rows);
  const normTex = createFacadeNormalTexture(cols, rows);
  const mat = new THREE.MeshStandardMaterial({
    map: diffTex,
    roughnessMap: roughTex,
    normalMap: normTex,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.92,
    metalness: 0.32,
    envMapIntensity: 1.05,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: emisTex,
    emissiveIntensity: 0.14
  });
  mat.userData.defaultNormalMap = normTex;
  return mat;
}
