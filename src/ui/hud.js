window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const state = window.CityDrive.state;

  const rainGlass = document.getElementById('rain-glass');
  const rgCtx = rainGlass.getContext('2d');
  const speedCanvas = document.getElementById('speed-lines');
  const slCtx = speedCanvas.getContext('2d');
  const minimapCanvas = document.getElementById('minimap');
  const mmCtx = minimapCanvas.getContext('2d');
  const speedoCanvas = document.getElementById('speedo');
  const spCtx = speedoCanvas.getContext('2d');

  const drops = Array.from({ length: 58 }, () => ({
    x: Math.random(), y: Math.random(), l: 0.02 + Math.random() * 0.045, s: 0.25 + Math.random() * 0.58
  }));
  const sLines = Array.from({ length: 24 }, () => ({
    a: Math.random() * Math.PI * 2, r: 0.32 + Math.random() * 0.25, l: 0.14 + Math.random() * 0.22
  }));

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    // Screen FX canvases at capped DPR for crispness + FPS
    const fxDpr = Math.min(dpr, 1.25);
    rainGlass.width = Math.max(1, Math.floor(w * fxDpr));
    rainGlass.height = Math.max(1, Math.floor(h * fxDpr));
    speedCanvas.width = Math.max(1, Math.floor(w * fxDpr));
    speedCanvas.height = Math.max(1, Math.floor(h * fxDpr));

    // HiDPI minimap & speedometer
    minimapCanvas.width = Math.floor(92 * dpr);
    minimapCanvas.height = Math.floor(150 * dpr);
    mmCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    speedoCanvas.width = Math.floor(164 * dpr);
    speedoCanvas.height = Math.floor(164 * dpr);
    spCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }


  function showToast(text, cls = '') {
    const wrap = document.getElementById('toast-wrap');
    if (!wrap) return;
    // Remove duplicate message if already on screen
    for (let i = wrap.children.length - 1; i >= 0; i--) {
      if (wrap.children[i].textContent === text) wrap.removeChild(wrap.children[i]);
    }
    // Keep at most 2 compact notifications at once so the view stays clear
    while (wrap.children.length >= 2) wrap.removeChild(wrap.firstChild);
    const el = document.createElement('div');
    el.className = 'toast' + (cls ? ' ' + cls : '');
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1180);
  }

  function updateHpBar() {
    const bar = document.getElementById('hud-hp');
    const hp = Math.max(0, Math.min(100, state.health));
    bar.style.width = `${hp}%`;
    bar.style.background = hp > 55
      ? 'linear-gradient(90deg, #10b981, #34d399)'
      : hp > 28 ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
      : 'linear-gradient(90deg, #ef4444, #f87171)';
  }

  function updateBiomeBadge(biome, customLabel) {
    const el = document.getElementById('badge-biome');
    if (el) el.textContent = `${C.BIOME_ICONS[biome] || '🌍'} ${customLabel || C.BIOME_NAMES[biome] || biome}`;
  }

  function updateRainGlass(dt, amount) {
    rainGlass.style.opacity = (amount * (state.camMode >= 2 ? 0.9 : 0.42)).toFixed(2);
    if (amount < 0.05) return;
    const w = rainGlass.width, h = rainGlass.height;
    rgCtx.clearRect(0, 0, w, h);
    rgCtx.strokeStyle = 'rgba(215, 238, 255, 0.38)';
    rgCtx.lineWidth = 1.6;
    rgCtx.beginPath();
    for (let i = 0; i < drops.length; i++) {
      const dr = drops[i];
      dr.y += dr.s * dt * (1.25 + state.speed * 0.032);
      if (dr.y > 1.05) { dr.y = -0.05; dr.x = Math.random(); }
      rgCtx.moveTo(dr.x * w, dr.y * h);
      rgCtx.lineTo(dr.x * w + state.steerInput * 8, (dr.y + dr.l) * h);
    }
    rgCtx.stroke();
  }

  function updateSpeedLines(intensity) {
    speedCanvas.style.opacity = intensity.toFixed(2);
    if (intensity < 0.05) return;
    const w = speedCanvas.width, h = speedCanvas.height, cx = w / 2, cy = h / 2, maxR = Math.hypot(cx, cy);
    slCtx.clearRect(0, 0, w, h);
    slCtx.strokeStyle = state.nitroActive ? 'rgba(125, 211, 252, 0.45)' : 'rgba(255, 255, 255, 0.26)';
    slCtx.lineWidth = state.nitroActive ? 2.1 : 1.4;
    slCtx.beginPath();
    for (let i = 0; i < sLines.length; i++) {
      const l = sLines[i];
      l.r += 0.035;
      if (l.r > 1.05) { l.r = 0.28 + Math.random() * 0.2; l.a = Math.random() * Math.PI * 2; }
      slCtx.moveTo(cx + Math.cos(l.a) * l.r * maxR, cy + Math.sin(l.a) * l.r * maxR);
      slCtx.lineTo(cx + Math.cos(l.a) * (l.r + l.l) * maxR, cy + Math.sin(l.a) * (l.r + l.l) * maxR);
    }
    slCtx.stroke();
  }

  function drawMinimap(trafficPool, powerupItems) {
    const w = 92, h = 150;
    mmCtx.clearRect(0, 0, w, h);
    mmCtx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    mmCtx.fillRect(w * 0.15, 0, w * 0.7, h);
    mmCtx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    mmCtx.lineWidth = 1;
    mmCtx.setLineDash([4, 4]);
    for (let i = 1; i < 4; i++) {
      mmCtx.beginPath();
      mmCtx.moveTo(w * (0.15 + 0.7 * i / 4), 0);
      mmCtx.lineTo(w * (0.15 + 0.7 * i / 4), h);
      mmCtx.stroke();
    }
    mmCtx.setLineDash([]);

    const range = 120;
    const scale = h / range;
    for (let i = 0; i < trafficPool.length; i++) {
      const c = trafficPool[i];
      const dz = c.mesh.position.z - state.z;
      if (dz < -range || dz > 10) continue;
      const y = (range + dz) * scale;
      const cx = w * (0.15 + 0.7 * ((c.mesh.position.x + 11) / 22));
      if (c.isPolice) {
        mmCtx.fillStyle = '#ef4444';
        mmCtx.beginPath(); mmCtx.arc(cx, y, 3.2, 0, Math.PI * 2); mmCtx.fill();
      } else {
        mmCtx.fillStyle = c.oncoming ? '#f59e0b' : '#94a3b8';
        mmCtx.fillRect(cx - 2, y - 3.5, 4, 6.5);
      }
    }

    for (let i = 0; i < powerupItems.length; i++) {
      const p = powerupItems[i];
      const dz = p.mesh.position.z - state.z;
      if (dz < -range || dz > 5) continue;
      const y = (range + dz) * scale;
      const cx = w * (0.15 + 0.7 * ((p.mesh.position.x + 11) / 22));
      mmCtx.fillStyle = p.type === 'health' ? '#10b981' : p.type === 'nitro' ? '#38bdf8' : '#f59e0b';
      mmCtx.beginPath(); mmCtx.arc(cx, y, 2.5, 0, Math.PI * 2); mmCtx.fill();
    }

    const px = w * (0.15 + 0.7 * ((state.x + 11) / 22));
    const py = 7;
    mmCtx.fillStyle = '#38bdf8';
    mmCtx.beginPath();
    mmCtx.moveTo(px, py + 5);
    mmCtx.lineTo(px - 3.5, py - 2.5);
    mmCtx.lineTo(px + 3.5, py - 2.5);
    mmCtx.closePath();
    mmCtx.fill();
  }

  function drawSpeedometer() {
    const w = 164, h = 164, cx = w / 2, cy = h / 2, R = w * 0.41;
    spCtx.clearRect(0, 0, w, h);
    const startAng = Math.PI * 0.75, endAng = Math.PI * 2.25;
    spCtx.lineWidth = 7;
    spCtx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    spCtx.beginPath(); spCtx.arc(cx, cy, R, startAng, endAng); spCtx.stroke();

    const kmh = state.speed * 3.6;
    const norm = Math.min(1, kmh / 320);
    const curAng = startAng + (endAng - startAng) * norm;
    const grad = spCtx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#22c55e');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(0.78, '#f59e0b');
    grad.addColorStop(1, '#ef4444');
    spCtx.strokeStyle = state.nitroActive ? '#7dd3fc' : grad;
    spCtx.beginPath(); spCtx.arc(cx, cy, R, startAng, curAng); spCtx.stroke();

    for (let i = 0; i <= 8; i++) {
      const a = startAng + (endAng - startAng) * (i / 8);
      spCtx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      spCtx.lineWidth = 1.4;
      spCtx.beginPath();
      spCtx.moveTo(cx + Math.cos(a) * (R - 9), cy + Math.sin(a) * (R - 9));
      spCtx.lineTo(cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2));
      spCtx.stroke();
    }

    spCtx.save();
    spCtx.translate(cx, cy);
    spCtx.rotate(curAng);
    spCtx.strokeStyle = '#ef4444';
    spCtx.lineWidth = 2.2;
    spCtx.lineCap = 'round';
    spCtx.beginPath(); spCtx.moveTo(-R * 0.14, 0); spCtx.lineTo(R * 0.80, 0); spCtx.stroke();
    spCtx.restore();

    spCtx.fillStyle = '#0f172a';
    spCtx.beginPath(); spCtx.arc(cx, cy, 7, 0, Math.PI * 2); spCtx.fill();
    spCtx.fillStyle = state.nitroActive ? '#7dd3fc' : '#38bdf8';
    spCtx.beginPath(); spCtx.arc(cx, cy, 3.5, 0, Math.PI * 2); spCtx.fill();

    spCtx.fillStyle = '#f8fafc';
    spCtx.font = '900 22px Inter, sans-serif';
    spCtx.textAlign = 'center';
    spCtx.textBaseline = 'middle';
    spCtx.fillText(String(Math.floor(kmh)), cx, cy + R * 0.52);
    spCtx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    spCtx.font = '700 8px Inter, sans-serif';
    spCtx.fillText('КМ/Ч', cx, cy + R * 0.78);
  }

  const hudEls = {}, hudVals = {};
  function put(id, prop, value) {
    const key = id + prop;
    if (hudVals[key] === value) return;
    hudVals[key] = value;
    const el = hudEls[id] || (hudEls[id] = document.getElementById(id));
    if (prop === 'text') el.textContent = value; else el.style[prop] = value;
  }

  function updateHUD() {
    const kmh = Math.floor(state.speed * 3.6);
    put('hud-speed', 'text', String(kmh));
    put('hud-gear', 'text', `D${state.gear}`);
    const rpm = Math.min(1, ((kmh % 45) / 45) * 0.8 + (state.nitroActive ? 0.25 : 0) + 0.1);
    put('hud-rpm', 'width', `${Math.max(8, rpm * 100)}%`);
    put('hud-score', 'text', Math.floor(state.score).toLocaleString('ru-RU'));
    put('hud-dist', 'text', `${(state.distance / 1000).toFixed(2)} км`);
    put('nitro-fill', 'height', `${state.nitro}%`);
    put('gas-label', 'text', state.autoGas ? 'АВТО' : 'ГАЗ');

    const speedNorm = Math.min(1, state.speed / 75);
    put('speed-vignette', 'opacity', (Math.max(0, speedNorm - 0.55) * 1.45).toFixed(2));
    updateSpeedLines(Math.min(1, Math.max(0, speedNorm - 0.5) * 1.2 + (state.nitroActive ? 0.4 : 0)));
  }

  window.CityDrive.hud = {
    resizeCanvases,
    showToast,
    updateHpBar,
    updateBiomeBadge,
    updateRainGlass,
    updateSpeedLines,
    drawMinimap,
    drawSpeedometer,
    updateHUD
  };
})();
