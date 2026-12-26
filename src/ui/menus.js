window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const state = window.CityDrive.state;
  const audio = window.CityDrive.audio;

  function syncChipActive(groupName, val) {
    document.querySelectorAll(`.chip-row[data-group="${groupName}"] .chip`).forEach(ch => {
      ch.classList.toggle('active', ch.dataset.val === String(val));
    });
  }

  function initMenus(actions) {
    // Car paint swatches
    ['swatch-start', 'swatch-pause'].forEach(cid => {
      const box = document.getElementById(cid);
      if (!box) return;
      C.CAR_PAINTS.forEach(p => {
        const d = document.createElement('div');
        d.className = 'swatch' + (p.hex === state.paintHex ? ' active' : '');
        d.style.background = p.css;
        d.dataset.hex = String(p.hex);
        d.addEventListener('click', () => {
          audio.init(); audio.playClick();
          actions.setPaint(p.hex);
        });
        box.appendChild(d);
      });
    });

    // HUD buttons
    document.getElementById('btn-cam').addEventListener('click', () => { audio.init(); actions.cycleCamera(); });
    document.getElementById('btn-time').addEventListener('click', () => { audio.init(); audio.playClick(); actions.cycleTime(); });
    document.getElementById('btn-weather').addEventListener('click', () => { audio.init(); audio.playClick(); actions.cycleWeather(); });
    document.getElementById('btn-audio').addEventListener('click', () => { audio.init(); actions.toggleMute(); });
    document.getElementById('btn-pause').addEventListener('click', () => { audio.init(); actions.togglePause(); });
    document.getElementById('badge-cam').addEventListener('click', actions.cycleCamera);
    document.getElementById('badge-time').addEventListener('click', actions.cycleTime);
    document.getElementById('badge-weather').addEventListener('click', actions.cycleWeather);

    // Main menu buttons
    document.getElementById('btn-start').addEventListener('click', actions.startGame);
    document.getElementById('btn-retry').addEventListener('click', actions.startGame);
    document.getElementById('btn-resume').addEventListener('click', actions.togglePause);
    document.getElementById('btn-restart-pause').addEventListener('click', () => {
      document.getElementById('pause-overlay').classList.add('hidden');
      actions.startGame();
    });
    const saveBtn = document.getElementById('btn-save-score');
    if (saveBtn) saveBtn.addEventListener('click', () => {
      audio.init(); audio.playClick();
      if (actions.saveCurrentScore) actions.saveCurrentScore();
    });
    const chaseActBtn = document.getElementById('btn-chase-action');
    if (chaseActBtn) chaseActBtn.addEventListener('click', () => {
      audio.init();
      if (actions.chaseAction) actions.chaseAction();
    });
    document.getElementById('btn-menu').addEventListener('click', () => {
      document.getElementById('gameover-overlay').classList.add('hidden');
      document.getElementById('start-overlay').classList.remove('hidden');
      document.getElementById('hud').classList.remove('active');
      document.getElementById('minimap').classList.remove('active');
      document.getElementById('speedo-wrap').classList.remove('active');
      state.phase = 'menu';
    });

    // Settings category tabs
    document.querySelectorAll('.settings-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        audio.init(); audio.playClick();
        const key = tab.dataset.tab;
        document.querySelectorAll('.settings-tab').forEach(t => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.settings-pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== key));
      });
    });

    // Steer sensitivity slider
    document.querySelectorAll('[data-steer-sens-slider]').forEach(slider => {
      slider.addEventListener('input', e => {
        if (actions.setSteerSensitivity) actions.setSteerSensitivity(e.currentTarget.value);
      });
    });

    // Vibration toggle
    const vibEl = document.getElementById('toggle-vibration');
    if (vibEl) {
      vibEl.classList.toggle('on', !!state.vibrationEnabled);
      vibEl.addEventListener('click', () => {
        audio.init(); audio.playClick();
        if (actions.toggleVibration) actions.toggleVibration(vibEl);
      });
    }

    // Steer button scale slider
    document.querySelectorAll('[data-steer-scale-slider]').forEach(slider => {
      slider.addEventListener('input', e => {
        if (actions.setSteerScale) actions.setSteerScale(e.currentTarget.value);
      });
    });

    // Traffic slider
    document.querySelectorAll('[data-traffic-slider]').forEach(slider => {
      slider.addEventListener('input', e => actions.setTrafficDensity(e.currentTarget.value));
      slider.addEventListener('change', () => { audio.init(); audio.playClick(); });
    });

    // Chip rows
    document.querySelectorAll('.chip-row .chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const group = chip.parentElement.dataset.group;
        const val = chip.dataset.val;
        audio.init(); audio.playClick();
        syncChipActive(group, val);
        if (group === 'controlMode' || group === 'controlModePause') actions.applyControlMode(val);
        else if (group === 'quality') actions.applyQuality(val);
        else if (group === 'shaderPreset') actions.applyShaderPreset(val);
        else if (group === 'vehicleType' || group === 'vehicleTypePause') actions.setVehicle(val);
        else if (group === 'setTime' || group === 'startTime') actions.setTimeOfDay(val, false);
        else if (group === 'setWeather' || group === 'startWeather') actions.setWeather(val, false);
        else if (group === 'orientationMode' && actions.applyOrientation) actions.applyOrientation(val);
        else if ((group === 'trafficMode' || group === 'trafficModePause') && actions.setTrafficMode) actions.setTrafficMode(val);
        else if (group === 'gameMode' && actions.setGameMode) actions.setGameMode(val);
      });
    });

    // Toggles
    document.getElementById('toggle-autogas').addEventListener('click', e => {
      state.autoGas = !state.autoGas;
      e.currentTarget.classList.toggle('on', state.autoGas);
      document.getElementById('gas-label').textContent = state.autoGas ? 'АВТО' : 'ГАЗ';
    });
    document.getElementById('toggle-autocycle').addEventListener('click', e => {
      state.autoCycle = !state.autoCycle;
      e.currentTarget.classList.toggle('on', state.autoCycle);
    });
    document.getElementById('toggle-bloom').addEventListener('click', e => {
      actions.toggleBloom(e.currentTarget);
    });
    document.getElementById('toggle-profiler').addEventListener('click', e => {
      actions.toggleProfiler(e.currentTarget);
    });
    document.querySelectorAll('[data-gfx-key]').forEach(el => {
      el.addEventListener('click', () => {
        audio.init(); audio.playClick();
        actions.toggleGfx(el.dataset.gfxKey, el);
      });
    });
  }

  window.CityDrive.menus = { initMenus, syncChipActive };
})();
