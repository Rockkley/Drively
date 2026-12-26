window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

  const DEFAULT_GFX = {
    normalMaps: true,
    ibl: true,
    contactShadows: true,
    skyShader: true,
    fxaa: !C.IS_MOBILE,
    windFoliage: true,
    wetReflections: !C.IS_MOBILE,
    carReflections: !C.IS_MOBILE,
    volumetricLight: !C.IS_MOBILE,
    motionBlur: false,
    colorGrading: true,
    celShading: false,
    pixelArt: false,
    webgl2: true
  };

  function getSavedBest() {
    try { return parseInt(localStorage.getItem('city_drive_best_v4') || localStorage.getItem('city_drive_best_v3') || '0', 10) || 0; }
    catch { return 0; }
  }

  function saveBest(val) {
    try { localStorage.setItem('city_drive_best_v4', String(Math.floor(val))); } catch {}
  }

  function getSavedGfx() {
    try {
      const raw = localStorage.getItem('city_drive_gfx_v4');
      if (!raw) return { ...DEFAULT_GFX };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_GFX, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
    } catch {
      return { ...DEFAULT_GFX };
    }
  }

  function saveGfx(gfx) {
    try { localStorage.setItem('city_drive_gfx_v4', JSON.stringify(gfx)); } catch {}
  }

  function getLeaderboard() {
    try {
      const raw = localStorage.getItem('city_drive_leaderboard_v1');
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function saveLeaderboardEntry(entry) {
    try {
      const list = getLeaderboard();
      list.push(entry);
      list.sort((a, b) => (b.score || 0) - (a.score || 0));
      const trimmed = list.slice(0, 8);
      localStorage.setItem('city_drive_leaderboard_v1', JSON.stringify(trimmed));
      return trimmed;
    } catch { return []; }
  }

  function getLastPlayerName() {
    try { return localStorage.getItem('city_drive_player_name') || 'ACE'; } catch { return 'ACE'; }
  }

  function saveLastPlayerName(name) {
    try { localStorage.setItem('city_drive_player_name', name); } catch {}
  }

  function getSteerScale() {
    try {
      const v = parseInt(localStorage.getItem('city_drive_steer_scale') || '100', 10);
      return Number.isFinite(v) ? Math.max(70, Math.min(160, v)) : 100;
    } catch { return 100; }
  }

  function saveSteerScale(v) {
    try { localStorage.setItem('city_drive_steer_scale', String(v)); } catch {}
  }

  function getSteerSens() {
    try {
      const v = parseInt(localStorage.getItem('city_drive_steer_sens') || '112', 10);
      return Number.isFinite(v) ? Math.max(70, Math.min(160, v)) : 112;
    } catch { return 112; }
  }
  function saveSteerSens(v) {
    try { localStorage.setItem('city_drive_steer_sens', String(v)); } catch {}
  }
  function getVibration() {
    try {
      const v = localStorage.getItem('city_drive_vibration');
      return v === null ? true : v === '1';
    } catch { return true; }
  }
  function saveVibration(v) {
    try { localStorage.setItem('city_drive_vibration', v ? '1' : '0'); } catch {}
  }

  window.CityDrive.storage = { getSavedBest, saveBest, getSavedGfx, saveGfx, getLeaderboard, saveLeaderboardEntry, getLastPlayerName, saveLastPlayerName, getSteerScale, saveSteerScale, getSteerSens, saveSteerSens, getVibration, saveVibration, DEFAULT_GFX };

  window.CityDrive.state = {
    phase: 'menu',
    controlMode: 'buttons',
    steerScale: getSteerScale(),
    steerSensitivity: getSteerSens(),
    vibrationEnabled: getVibration(),
    quality: C.IS_MOBILE ? 'med' : 'high',
    shaderPreset: 'natural',
    profilerVisible: false,
    autoGas: true,
    autoCycle: true,
    bloomEnabled: !C.IS_MOBILE,
    gfx: getSavedGfx(),
    webglVersion: 'WebGL',
    muted: false,
    vehicleType: 'car',
    gameMode: 'classic', // 'classic' | 'escape' | 'cop'
    chaseWeapon: 0,
    oilAmmo: 0,
    spikeAmmo: 0,
    crimeScore: 0,
    damagePenalty: 0,
    chaseScore: 0,
    suspectHp: 100,
    chaseTime: 0,
    airY: 0,
    airVy: 0,
    airborne: false,
    jumpBonusGiven: false,
    paintHex: 0xe11d48,
    trafficDensity: 40,
    trafficMode: 'manual', // 'manual' | 'progression' | 'random'
    progressionDist: 0,
    legendTrophies: 0,
    randomTrafficTimer: 18,
    savedCurrentRun: false,
    trafficSpawnTimer: 0,

    // Player kinematics
    x: C.PLAYER_START_X,
    y: 0,
    z: 0,
    vx: 0,
    speed: 0,
    roadSlope: 0,
    steerInput: 0,
    steerTarget: 0,
    tiltSteer: 0,
    wheelSteer: 0,
    wheelSpin: 0,
    slipAngle: 0,
    pitch: 0,
    roll: 0,
    gear: 1,
    prevGear: 1,
    shiftFlash: 0,
    nitro: 100,
    nitroActive: false,
    braking: false,
    handbrake: false,
    health: 100,
    invulnTimer: 0,

    // Screen shake (trauma-based)
    shakeTrauma: 0,
    shakeTime: 0,
    shakeAmp: 0,
    hitFlash: 0,
    curbTimer: 0,
    wiperPhase: 0,

    // Progress
    distance: 0,
    score: 0,
    bestScore: getSavedBest(),
    nearMisses: 0,
    combo: 0,
    comboTimer: 0,
    maxKmh: 0,
    driftTimer: 0,
    driftScore: 0,
    driftAngle: 0,
    driftActive: false,
    slipstreamTime: 0,
    speedBoost: 0,
    timeScale: 1,
    slowMoTimer: 0,
    currentBiome: 'city',
    achieved: {},

    // Camera
    camMode: 0,
    camX: C.PLAYER_START_X,
    camY: 2.95,
    camZ: 7.2,
    camRoll: 0,
    fovBase: 64,
    fovTarget: 64,

    // Environment
    timeOfDay: 0.52,
    daySpeed: 1 / 160,
    weather: 'clear',
    weatherBlend: { rain: 0, fog: 0, snow: 0, storm: 0 },
    weatherTimer: 36,
    lightningAlpha: 0,
    nextLightning: 4.5,

    // Police
    policeActive: false,
    policeTimer: 0,
    policeSpawnCooldown: 8,

    // Adaptive DPR
    dprScale: 1.0,
    currentFps: 60,

    // Input
    keys: {},
    touch: { left: false, right: false, gas: false, brake: false, handbrake: false, nitro: false }
  };
})();
