import { THREE } from '../../engine/three.js';

// Crisp, narrow, sharp-tipped conifer bough texture (reads unmistakably as spruce/pine, NOT broadleaf!)
export function createPineBranchTex(baseRgb, tipRgb) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const shadowCol = `rgb(${Math.max(4, Math.round(baseRgb[0] * 0.50))},${Math.max(9, Math.round(baseRgb[1] * 0.54))},${Math.max(6, Math.round(baseRgb[2] * 0.54))})`;
  ctx.lineCap = 'round';

  // Narrow arrow-tapered conifer bough silhouette
  for (let i = 0; i < 16; i++) {
    const t = i / 15; // 0=base, 1=sharp tip
    const by = 240 - t * 214;
    const span = (1.0 - t * 0.84) * 86; // noticeably narrower than before!
    [-1, 1].forEach(side => {
      const tx2 = 128 + side * span * (0.85 + Math.random() * 0.20);
      const ty2 = by - (10 + Math.random() * 10) * (1.0 - t * 0.3);
      ctx.strokeStyle = shadowCol;
      ctx.lineWidth = Math.max(5, 13 * (1.0 - t * 0.55));
      ctx.beginPath(); ctx.moveTo(128, by); ctx.lineTo(tx2, ty2); ctx.stroke();
    });
  }

  // Clearly visible central woody spine
  ctx.strokeStyle = '#3a2415';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(128, 252); ctx.lineTo(128, 26); ctx.stroke();

  // Fine radiating spruce/pine needles
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const by = 240 - t * 214;
    const span = (1.0 - t * 0.84) * 88;
    [-1, 1].forEach(side => {
      const tx2 = 128 + side * span * (0.85 + Math.random() * 0.22);
      const ty2 = by - (10 + Math.random() * 10) * (1.0 - t * 0.3);
      ctx.strokeStyle = '#4a2e1c';
      ctx.lineWidth = Math.max(2, 4.5 * (1 - t * 0.6));
      ctx.beginPath(); ctx.moveTo(128, by); ctx.lineTo(tx2, ty2); ctx.stroke();

      const steps = Math.max(6, Math.floor((1.0 - t * 0.55) * 16));
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const nx = 128 + (tx2 - 128) * u;
        const ny = by + (ty2 - by) * u;
        const nLen = (11 + Math.random() * 9) * (1.0 - t * 0.45);
        for (let ns = -1; ns <= 1; ns += 2) {
          const ang = Math.atan2(ty2 - by, tx2 - 128) + ns * (0.52 + Math.random() * 0.42);
          const bright = Math.min(1, 0.14 + u * 0.56 + t * 0.30);
          const r = Math.round(baseRgb[0] + (tipRgb[0] - baseRgb[0]) * bright);
          const g = Math.round(baseRgb[1] + (tipRgb[1] - baseRgb[1]) * bright);
          const b = Math.round(baseRgb[2] + (tipRgb[2] - baseRgb[2]) * bright);
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = 3.2 + (1 - t) * 1.2;
          ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + Math.cos(ang) * nLen, ny + Math.sin(ang) * nLen); ctx.stroke();
        }
      }
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Crisp full-tree conifer sprite texture for fast Mid/Deep Forest rows (4 tris per tree!)
// species: 'spruce' (ель), 'fir' (пихта), 'pine' (сосна)
export function createConiferSpriteTex(species) {
  const W = 256, H = 384;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const cx = W * 0.5;
  ctx.lineCap = 'round';

  const drawNeedleFan = (x0, y0, x1, y1, darkRgb, midRgb, lightRgb, width) => {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    // Dark under-bough shadow
    ctx.strokeStyle = `rgb(${darkRgb[0]},${darkRgb[1]},${darkRgb[2]})`;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x0, y0 + 2); ctx.lineTo(x1, y1 + 3); ctx.stroke();
    // Woody branch spine peeking inside
    ctx.strokeStyle = '#3d281a';
    ctx.lineWidth = Math.max(2, width * 0.25);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx * 0.82, y0 + dy * 0.82); ctx.stroke();
    // Fine serrated drooping needles
    const steps = Math.max(5, Math.floor(len / 5));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const px = x0 + dx * u;
      const py = y0 + dy * u;
      const nLen = (11 + Math.random() * 10) * (1.0 - u * 0.35);
      for (let s = -1; s <= 1; s += 2) {
        const na = ang + s * (0.58 + Math.random() * 0.45) + (s === 1 ? 0.18 : 0);
        const col = u > 0.65 ? lightRgb : (u > 0.28 ? midRgb : darkRgb);
        ctx.strokeStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.lineWidth = 3.2 + (1 - u) * 1.4;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(na) * nLen, py + Math.sin(na) * nLen); ctx.stroke();
      }
    }
  };

  if (species === 'pine') {
    // SCOTS PINE (СОСНА): bare warm reddish-brown trunk + gnarled upper limbs + flat pine needle pads
    const tg = ctx.createLinearGradient(0, 48, 0, H);
    tg.addColorStop(0.0, '#965630');
    tg.addColorStop(0.55, '#6d4026');
    tg.addColorStop(1.0, '#3a271b');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(cx - 5, 76); ctx.lineTo(cx + 5, 76);
    ctx.lineTo(cx + 13, H); ctx.lineTo(cx - 13, H);
    ctx.closePath(); ctx.fill();

    // Sturdy angled wooden limbs in upper 42%
    const limbs = [
      { y: 178, side: -1, dx: -72, dy: -22 },
      { y: 162, side:  1, dx:  76, dy: -26 },
      { y: 132, side: -1, dx: -64, dy: -32 },
      { y: 118, side:  1, dx:  58, dy: -28 },
      { y:  88, side: -1, dx: -44, dy: -24 },
      { y:  84, side:  1, dx:  46, dy: -24 },
      { y:  62, side:  0, dx:   0, dy: -34 }
    ];
    limbs.forEach(l => {
      ctx.strokeStyle = '#6c3e24';
      ctx.lineWidth = l.side === 0 ? 7 : 8;
      ctx.beginPath(); ctx.moveTo(cx, l.y); ctx.lineTo(cx + l.dx, l.y + l.dy); ctx.stroke();
    });
    // Layered dark pine needle crowns on each limb
    limbs.forEach(l => {
      const lx = cx + l.dx, ly = l.y + l.dy;
      const padW = l.side === 0 ? 48 : (36 + Math.random() * 14);
      drawNeedleFan(lx - padW, ly + 8, lx + padW, ly + 6, [12, 30, 16], [28, 62, 28], [56, 98, 42], 14);
      drawNeedleFan(lx - padW * 0.72, ly - 4, lx + padW * 0.72, ly - 6, [16, 38, 18], [34, 74, 32], [68, 114, 48], 11);
    });
  } else {
    // NORWAY SPRUCE (ЕЛЬ) OR SILVER FIR (ПИХТА)
    const isFir = species === 'fir';
    const darkRgb  = isFir ? [10, 34, 32] : [10, 28, 16];
    const midRgb   = isFir ? [22, 66, 60] : [22, 58, 28];
    const lightRgb = isFir ? [46, 108, 94] : [48, 96, 46];

    // Straight tapered dark trunk
    ctx.fillStyle = '#332217';
    ctx.beginPath();
    ctx.moveTo(cx - 2, 16); ctx.lineTo(cx + 2, 16);
    ctx.lineTo(cx + 12, H); ctx.lineTo(cx - 12, H);
    ctx.closePath(); ctx.fill();

    // 11-12 crisp downward-drooping conifer whorls (classic sharp triangular silhouette!)
    const tiers = isFir ? 11 : 12;
    const topY = 22;
    const botY = isFir ? 350 : 340;
    for (let t = 0; t < tiers; t++) {
      const tf = t / (tiers - 1); // 0=top spire, 1=lowest wide skirt
      const y = topY + tf * (botY - topY);
      const halfW = 10 + Math.pow(tf, 0.92) * (isFir ? 104 : 96);
      const droop = isFir ? (12 + tf * 18) : (16 + tf * 28);
      const bW = 8 + tf * 10;

      // Left & right drooping boughs
      drawNeedleFan(cx, y, cx - halfW * (0.90 + Math.random() * 0.16), y + droop, darkRgb, midRgb, lightRgb, bW);
      drawNeedleFan(cx, y, cx + halfW * (0.90 + Math.random() * 0.16), y + droop, darkRgb, midRgb, lightRgb, bW);
      // Inner center bough filler for depth
      drawNeedleFan(cx - halfW * 0.28, y + droop * 0.35, cx + halfW * 0.28, y + droop * 0.35, darkRgb, midRgb, lightRgb, bW * 0.85);
    }
    // Sharp needle leader apex
    drawNeedleFan(cx, 38, cx, 8, darkRgb, midRgb, lightRgb, 7);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

  // Warm reddish-brown Scots pine bark texture (distinctive upper & mid trunk color!)
export function createPineTrunkRedTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#9c5b34'); // upper warm cinnamon pine bark
  grad.addColorStop(0.45, '#7e4829');
  grad.addColorStop(0.78, '#4e3526');
  grad.addColorStop(1.0, '#36261d'); // darker rough lower bark
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 190; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 256;
    const h = 14 + Math.random() * 44;
    const w = 2 + Math.random() * 5;
    ctx.fillStyle = y > 170 ? 'rgba(30,20,14,0.42)' : (Math.random() > 0.4 ? 'rgba(182,110,64,0.28)' : 'rgba(54,28,16,0.34)');
    ctx.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Dense alpha-cutout understory fern / low evergreen shrub texture
export function createForestUnderstoryTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 192);
  // Dark base mound so shrubs feel grounded
  for (let i = 0; i < 16; i++) {
    const ang = -Math.PI + (i / 15) * Math.PI;
    const len = 85 + Math.random() * 78;
    const bx = 128 + (Math.random() - 0.5) * 44;
    const by = 188;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len * 0.92;
    const dark = i % 2 === 0;
    ctx.strokeStyle = dark ? '#1a381d' : '#265026';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
    for (let k = 1; k <= 10; k++) {
      const u = k / 10;
      const px = bx + (ex - bx) * u;
      const py = by + (ey - by) * u;
      const fLen = (16 + Math.random() * 14) * (1.1 - u * 0.55);
      for (let s = -1; s <= 1; s += 2) {
        const fa = ang + s * 0.95;
        const bright = 0.25 + u * 0.65;
        ctx.strokeStyle = `rgb(${Math.round(18 + bright * 34)},${Math.round(48 + bright * 68)},${Math.round(22 + bright * 22)})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(fa) * fLen, py + Math.sin(fa) * fLen); ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Continuous jagged distant conifer treeline wall (seals sky gaps deep behind the forest!)
export function createTreelineWallTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 192);
  // Solid shadowed pine-forest base
  const baseG = ctx.createLinearGradient(0, 96, 0, 192);
  baseG.addColorStop(0, '#0e2416');
  baseG.addColorStop(1, '#08150d');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 108, 512, 84);
  // Overlapping jagged conifer silhouettes across the full width (seamlessly tileable!)
  for (let i = 0; i < 28; i++) {
    const cx = (i / 28) * 512 + (Math.random() - 0.5) * 14;
    const topY = 14 + Math.random() * 68;
    const w = 18 + Math.random() * 24;
    const shade = Math.random();
    ctx.fillStyle = shade > 0.6 ? '#14331f' : (shade > 0.3 ? '#102918' : '#0b1e12');
    const tiers = 5 + Math.floor(Math.random() * 3);
    for (let t = 0; t < tiers; t++) {
      const tf = t / tiers;
      const ty = topY + tf * (150 - topY);
      const tw = w * (0.28 + tf * 0.92);
      const th = 22 + tf * 20;
      [-512, 0, 512].forEach(ox => {
        ctx.beginPath();
        ctx.moveTo(cx + ox, ty);
        ctx.lineTo(cx + ox - tw, ty + th);
        ctx.lineTo(cx + ox + tw, ty + th);
        ctx.closePath();
        ctx.fill();
      });
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

  // High-detail alpha-cutout broadleaf twig cluster texture (oak/birch/maple canopy cards!)
export function createLeafClusterTex(darkRgb, midRgb, lightRgb) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Delicate inner twigs
  ctx.strokeStyle = '#3b2b1e';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const ang = -Math.PI * 0.5 + (i - 2.5) * 0.42;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 224);
    ctx.lineTo(128 + Math.cos(ang) * 92, 190 + Math.sin(ang) * 105);
    ctx.stroke();
  }

  // 95 overlapping individual leaves with natural gaps & sunlit outer rims
  for (let i = 0; i < 95; i++) {
    const rRad = Math.pow(Math.random(), 0.65) * 96;
    const rAng = Math.random() * Math.PI * 2;
    const lx = 128 + Math.cos(rAng) * rRad * 1.04;
    const ly = 124 + Math.sin(rAng) * rRad * 0.92;
    const lw = 11 + Math.random() * 11;
    const lh = lw * (1.25 + Math.random() * 0.45);
    const rot = Math.random() * Math.PI * 2;

    const lit = Math.max(0, Math.min(1, (1.0 - ly / 240) * 0.65 + (rRad / 96) * 0.35 + (Math.random() - 0.5) * 0.25));
    const cA = lit < 0.5 ? darkRgb : midRgb;
    const cB = lit < 0.5 ? midRgb : lightRgb;
    const f = lit < 0.5 ? lit * 2 : (lit - 0.5) * 2;
    const cr = Math.round(cA[0] + (cB[0] - cA[0]) * f);
    const cg = Math.round(cA[1] + (cB[1] - cA[1]) * f);
    const cb = Math.round(cA[2] + (cB[2] - cA[2]) * f);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.5);
    ctx.quadraticCurveTo(lw * 0.72, 0, 0, lh * 0.5);
    ctx.quadraticCurveTo(-lw * 0.72, 0, 0, -lh * 0.5);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createBirchBarkTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e6e2d8'; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 60; i++) {
    const y = Math.random() * 256;
    const w = 14 + Math.random() * 44;
    const h = 2 + Math.random() * 4;
    ctx.fillStyle = Math.random() > 0.3 ? 'rgba(42,38,34,0.82)' : 'rgba(92,86,78,0.55)';
    ctx.fillRect(Math.random() * 128, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
