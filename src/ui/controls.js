window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const state = window.CityDrive.state;
  const audio = window.CityDrive.audio;

  function bindControls(actions) {
    document.addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F3'].includes(e.code)) {
        e.preventDefault();
      }
      state.keys[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'KeyC') actions.cycleCamera();
      if (e.code === 'KeyE') actions.cycleWeather();
      if (e.code === 'KeyT') actions.cycleTime();
      if (e.code === 'KeyM') actions.toggleMute();
      if (e.code === 'KeyP' || e.code === 'Escape') actions.togglePause();
      if (e.code === 'F3') actions.toggleProfiler();
      if (e.code === 'KeyF' && actions.chaseAction) actions.chaseAction();
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && state.nitro > 1) state.nitroActive = true;
      if (e.code === 'Space') state.braking = true;
    });

    document.addEventListener('keyup', e => {
      state.keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.nitroActive = false;
      if (e.code === 'Space') state.braking = false;
    });

    function bindHold(el, onDown, onUp) {
      if (!el) return;
      const down = e => { e.preventDefault(); el.classList.add('pressed'); onDown(); };
      const up = e => { e.preventDefault(); el.classList.remove('pressed'); onUp(); };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    }

    bindHold(document.getElementById('btn-left'), () => state.touch.left = true, () => state.touch.left = false);
    bindHold(document.getElementById('btn-right'), () => state.touch.right = true, () => state.touch.right = false);
    bindHold(document.getElementById('btn-gas'), () => state.touch.gas = true, () => state.touch.gas = false);
    bindHold(document.getElementById('btn-brake'), () => state.touch.brake = true, () => state.touch.brake = false);
    bindHold(document.getElementById('btn-handbrake'), () => state.touch.handbrake = true, () => state.touch.handbrake = false);
    bindHold(document.getElementById('btn-nitro'), () => { if (state.nitro > 1) state.nitroActive = true; }, () => state.nitroActive = false);

    // Virtual steering wheel
    const wheelWrap = document.getElementById('wheel-wrap');
    const wheelGraphic = document.getElementById('wheel-graphic');
    let wheelDragging = false;
    function updateWheel(ev) {
      const rect = wheelWrap.getBoundingClientRect();
      const dx = ev.clientX - (rect.left + rect.width / 2);
      const dy = ev.clientY - (rect.top + rect.height / 2);
      let ang = Math.max(-1.2, Math.min(1.2, Math.atan2(dx, -dy)));
      state.wheelSteer = ang / 1.2;
      wheelGraphic.style.transform = `rotate(${ang}rad)`;
    }
    wheelWrap.addEventListener('pointerdown', e => {
      audio.init();
      wheelDragging = true;
      wheelWrap.setPointerCapture(e.pointerId);
      updateWheel(e);
    });
    wheelWrap.addEventListener('pointermove', e => { if (wheelDragging) updateWheel(e); });
    const resetWheel = () => { wheelDragging = false; state.wheelSteer = 0; wheelGraphic.style.transform = 'rotate(0rad)'; };
    wheelWrap.addEventListener('pointerup', resetWheel);
    wheelWrap.addEventListener('pointercancel', resetWheel);

    window.addEventListener('deviceorientation', e => {
      if (state.controlMode !== 'tilt' || e.gamma == null) return;
      state.tiltSteer = Math.max(-1, Math.min(1, e.gamma / 30));
    });

    // Gamepad API connect/disconnect notifications
    window.addEventListener('gamepadconnected', e => {
      if (window.CityDrive.hud) window.CityDrive.hud.showToast(`🎮 Геймпад подключён: ${e.gamepad.id.slice(0, 26)}`, 'warm');
    });
    window.addEventListener('gamepaddisconnected', () => {
      if (window.CityDrive.hud) window.CityDrive.hud.showToast('🎮 Геймпад отключён');
    });

    // Prevent unintended pinch-zoom / scroll gestures on game canvas
    const gameCanvas = document.getElementById('game-canvas');
    if (gameCanvas) {
      gameCanvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
      gameCanvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    }
  }

  let gpPrevPause = false;
  let gpPrevCam = false;
  function pollGamepad(actions) {
    if (!navigator.getGamepads) return 0;
    const pads = navigator.getGamepads();
    let gp = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    }
    if (!gp) return 0;

    let steer = Math.abs(gp.axes[0] || 0) > 0.14 ? gp.axes[0] : 0;
    if (gp.buttons[14]?.pressed) steer = -1; // D-pad Left
    if (gp.buttons[15]?.pressed) steer = 1;  // D-pad Right

    // Triggers: R2/RT gas, L2/LT brake
    state.touch.gas = (gp.buttons[7]?.value || 0) > 0.2;
    state.touch.brake = (gp.buttons[6]?.value || 0) > 0.2;
    // Buttons: A (0) nitro, X (2) handbrake, Y (3) camera, Start (9) pause
    state.nitroActive = !!gp.buttons[0]?.pressed && state.nitro > 1;
    state.touch.handbrake = !!gp.buttons[2]?.pressed;

    const camNow = !!gp.buttons[3]?.pressed;
    if (camNow && !gpPrevCam && actions?.cycleCamera) actions.cycleCamera();
    gpPrevCam = camNow;

    const pauseNow = !!gp.buttons[9]?.pressed;
    if (pauseNow && !gpPrevPause && actions?.togglePause) actions.togglePause();
    gpPrevPause = pauseNow;

    return steer;
  }

  function computeSteerInput(dt, actions) {
    let input = 0;
    if (state.keys['KeyA'] || state.keys['ArrowLeft'] || state.touch.left) input -= 1;
    if (state.keys['KeyD'] || state.keys['ArrowRight'] || state.touch.right) input += 1;
    const gpSteer = pollGamepad(actions);
    if (gpSteer !== 0) input = gpSteer;
    else if (state.controlMode === 'wheel') input = state.wheelSteer;
    else if (state.controlMode === 'tilt') input = state.tiltSteer;
    if (Math.abs(input) < 0.035) input = 0;
    const clamped = Math.max(-1, Math.min(1, input));
    // Crisp, snappy arcade steering response
    state.steerTarget = clamped;
    const returning = Math.abs(state.steerTarget) < Math.abs(state.steerInput);
    const stiffness = returning ? 19.5 : 16.5;
    const response = 1 - Math.exp(-stiffness * Math.max(0, dt));
    state.steerInput += (state.steerTarget - state.steerInput) * response;
  }

  window.CityDrive.controls = { bindControls, computeSteerInput };
})();
