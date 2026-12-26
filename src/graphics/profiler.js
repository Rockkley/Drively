window.CityDrive = window.CityDrive || {};

(function () {
  const panelEl = () => document.getElementById('profiler-panel');
  const fpsBadgeEl = () => document.getElementById('fps-badge');

  const stats = {
    acc: 0,
    frames: 0,
    fps: 60,
    frameMs: 16.6,
    physicsMs: 0,
    trafficMs: 0,
    envMs: 0,
    renderMs: 0,
    marks: {}
  };

  function begin(name) {
    stats.marks[name] = performance.now();
  }

  function end(name) {
    const start = stats.marks[name];
    if (start !== undefined) {
      const elapsed = performance.now() - start;
      // Exponential smoothing for readable telemetry
      stats[name + 'Ms'] = (stats[name + 'Ms'] || 0) * 0.85 + elapsed * 0.15;
    }
  }

  function update(dt, renderer, state) {
    stats.acc += dt;
    stats.frames++;
    stats.frameMs = stats.frameMs * 0.9 + (dt * 1000) * 0.1;

    if (stats.acc < 0.5) return;
    stats.fps = Math.round(stats.frames / stats.acc);
    state.currentFps = stats.fps;
    stats.acc = 0;
    stats.frames = 0;

    const badge = fpsBadgeEl();
    if (badge) {
      badge.textContent = `${stats.fps} FPS`;
      badge.style.color = stats.fps >= 50 ? 'rgba(34,197,94,0.85)' : stats.fps >= 30 ? 'rgba(245,158,11,0.9)' : 'rgba(239,68,68,0.95)';
    }

    const panel = panelEl();
    if (panel && state.profilerVisible) {
      const info = renderer.info;
      panel.innerHTML =
        `<div class="prof-title">ПРОФАЙЛЕР (F3)</div>` +
        `<div class="prof-row"><span>FPS / Кадр</span><span class="prof-val">${stats.fps} / ${stats.frameMs.toFixed(1)} ms</span></div>` +
        `<div class="prof-row"><span>DPR / Кач.</span><span class="prof-val">${renderer.getPixelRatio().toFixed(2)} / ${state.quality}</span></div>` +
        `<div class="prof-row"><span>Draw Calls</span><span class="prof-val">${info.render.calls}</span></div>` +
        `<div class="prof-row"><span>Треугольники</span><span class="prof-val">${info.render.triangles.toLocaleString('ru-RU')}</span></div>` +
        `<div class="prof-row"><span>Геом. / Текст.</span><span class="prof-val">${info.memory.geometries} / ${info.memory.textures}</span></div>` +
        `<div class="prof-row"><span>Физика / Траф.</span><span class="prof-val">${stats.physicsMs.toFixed(2)} / ${stats.trafficMs.toFixed(2)} ms</span></div>` +
        `<div class="prof-row"><span>Мир / Рендер</span><span class="prof-val">${stats.envMs.toFixed(2)} / ${stats.renderMs.toFixed(2)} ms</span></div>`;
    }
  }

  function setVisible(visible) {
    window.CityDrive.state.profilerVisible = visible;
    const panel = panelEl();
    if (panel) panel.classList.toggle('visible', visible);
  }

  window.CityDrive.profiler = { begin, end, update, setVisible, stats };
})();
