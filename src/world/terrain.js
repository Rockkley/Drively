window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const CH = C.CHUNK_LEN || 42;

  const RAMP_START = 13860;
  const RAMP_END = 13882;
  const GAP_END = 13920;

  // Repeating world biome cycle along -Z (total = C.BIOME_CYCLE_LEN = 3780m = 90 chunks)
  const BIOME_SEGMENTS = [
    { startD: 0, endD: 1890, biome: 'city' },
    { startD: 1890, endD: 3150, biome: 'fields' },
    { startD: 3150, endD: 4410, biome: 'village' },
    { startD: 4410, endD: 5670, biome: 'forest' },
    { startD: 5670, endD: 6930, biome: 'mountains' },
    { startD: 6930, endD: 8190, biome: 'tunnel' },
    { startD: 8190, endD: 9450, biome: 'port' },
    { startD: 9450, endD: 10710, biome: 'desert' },
    { startD: 10710, endD: 11970, biome: 'neon' },
    { startD: 11970, endD: 13230, biome: 'coast' },
    { startD: 13230, endD: 14490, biome: 'bridge' }
  ];

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function getCycleIndex(z) {
    const d = Math.max(0, -z);
    return Math.floor(d / C.BIOME_CYCLE_LEN);
  }

  function getCyclePos(z) {
    const d = Math.max(0, -z);
    return d % C.BIOME_CYCLE_LEN;
  }

  // Deterministic seeded pseudo-random [0, 1) per world cycle + salt
  function cycleRand(cycleIdx, salt) {
    let x = ((cycleIdx + 1) * 374761393 + salt * 668265263) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  }

  // Player-chosen route: slot number (cycle * 7 + index) -> biome
  const chosen = new Map();
  function getSlot(d) {
    const cycle = Math.floor(d / C.BIOME_CYCLE_LEN), cp = d - cycle * C.BIOME_CYCLE_LEN;
    let i = BIOME_SEGMENTS.findIndex(sg => cp >= sg.startD && cp < sg.endD);
    if (i < 0) i = 0;
    const key = cycle * BIOME_SEGMENTS.length + i, base = BIOME_SEGMENTS[i];
    const biome = chosen.get(key) || base.biome;
    return { key, biome, end: cycle * C.BIOME_CYCLE_LEN + base.endD, base };
  }
  function zone(d) {
    const slot = getSlot(d);
    if (![2, 6].includes(slot.key % BIOME_SEGMENTS.length)) return null; // only two forks per cycle
    return { a: slot.end - 441, b: slot.end - 21, key: slot.key + 1, slot };
  }
  const inZone = d => { const z = zone(d); return !!z && d > z.a && d < z.b; };
  const flat = z => { const d = Math.max(0, -z), f = zone(d); return f ? 1 - smoothstep(f.a - 100, f.a, d) : 1; };
  window.CityDrive.forks = { chosen, getSlot, zone, inZone, flat, limits: null, rebuild: null, bend: null };

  function getSegmentAtD(d) {
    const slot = getSlot(d);
    return slot.biome === slot.base.biome ? slot.base : { startD: slot.base.startD, endD: slot.base.endD, biome: slot.biome };
  }

  function getBiomeAtZ(z) {
    const d = Math.max(0, -z);
    const seg = getSegmentAtD(d);
    if (seg.biome === 'bridge') {
      // Alternate classic suspension bridge & broken bridge with jump ramp every cycle!
      return (getCycleIndex(z) % 2 === 1) ? 'broken_bridge' : 'bridge';
    }
    return seg.biome;
  }

  function getHorizonBiomeAtZ(z) {
    // Look ahead 280m so horizon panorama smoothly transitions to the upcoming biome
    return getBiomeAtZ(z - 280);
  }

  function getCityTypeIndexAtZ(z) {
    return getCycleIndex(z) % C.CITY_TYPES.length;
  }

  function getCityTypeAtZ(z) {
    return C.CITY_TYPES[getCityTypeIndexAtZ(z)];
  }

  function isCityEntryChunk(z) {
    const d = Math.max(0, -z);
    if (d < CH * 1.1) return true;
    const seg = getSegmentAtD(d);
    return seg.biome === 'city' && ((d % C.BIOME_CYCLE_LEN) - seg.startD) < CH * 1.1;
  }

  function getRoadHeight(z) { return rawHeight(z) * window.CityDrive.forks.flat(z); }
  function rawHeight(z) {
    const d = Math.max(0, -z);
    if (d < 80) return 0;
    const ci = getCycleIndex(z);
    const seg = getSegmentAtD(d);
    const localD = (d % C.BIOME_CYCLE_LEN) - seg.startD;
    const segLen = seg.endD - seg.startD;
    const fade = smoothstep(0, 140, localD) * (1 - smoothstep(segLen - 140, segLen, localD));
    const hVar = 0.72 + cycleRand(ci, 11) * 0.62;
    const hFreq = 0.85 + cycleRand(ci, 17) * 0.35;
    const hSign = cycleRand(ci, 23) > 0.5 ? 1 : -1;

    if (seg.biome === 'city' || seg.biome === 'tunnel') return 0;
    if (seg.biome === 'fields' || seg.biome === 'village') {
      return fade * hSign * hVar * (Math.sin(localD * 0.0085 * hFreq) * 4.5 + Math.sin(localD * 0.017 * hFreq) * 1.6);
    }
    if (seg.biome === 'forest') {
      return fade * hSign * hVar * (Math.sin(localD * 0.009 * hFreq) * 5.6 + Math.cos(localD * 0.018 * hFreq) * 1.8);
    }
    if (seg.biome === 'mountains') {
      return fade * (8.5 + hVar * (Math.sin(localD * 0.012 * hFreq) * 11.5 * hSign + Math.cos(localD * 0.006 * hFreq) * 4.5));
    }
    if (seg.biome === 'bridge') {
      const arch = Math.sin((localD / Math.max(1, segLen)) * Math.PI);
      const isBroken = (ci % 2 === 1);
      const peak = isBroken ? 5.2 : (4.8 + cycleRand(ci, 31) * 3.8);
      return fade * (5.2 + arch * peak);
    }
    return 0;
  }

  function getRoadCurveX(z) { const f = window.CityDrive.forks; const d = Math.max(0, -z), sl = f.getSlot(d); const wave = sl.biome === 'coast' ? 17 * Math.sin((d - sl.end) * 0.021) * smoothstep(0, 160, d - sl.end + 1260) * smoothstep(0, 160, sl.end - d) : 0; return wave + rawCurveX(z) * f.flat(z) + (f.bend ? f.bend(Math.max(0, -z)) : 0); }
  function rawCurveX(z) {
    const d = Math.max(0, -z);
    if (d < 90) return 0;
    const ci = getCycleIndex(z);
    const seg = getSegmentAtD(d);
    const localD = (d % C.BIOME_CYCLE_LEN) - seg.startD;
    const segLen = seg.endD - seg.startD;
    const fade = smoothstep(0, 140, localD) * (1 - smoothstep(segLen - 140, segLen, localD));
    const cSign = cycleRand(ci, 41) > 0.5 ? 1 : -1;
    const cAmp = 0.78 + cycleRand(ci, 47) * 0.44;
    const cFreq = 0.82 + cycleRand(ci, 53) * 0.36;

    if (seg.biome === 'city' || seg.biome === 'bridge') return 0;
    if (seg.biome === 'fields' || seg.biome === 'village') {
      return fade * cSign * cAmp * Math.sin(localD * 0.0075 * cFreq) * 15.0;
    }
    if (seg.biome === 'forest') {
      return fade * cSign * cAmp * (Math.sin(localD * 0.0095 * cFreq) * 19.5 + Math.cos(localD * 0.0048 * cFreq) * 5.2);
    }
    if (seg.biome === 'mountains') {
      return fade * cSign * cAmp * (Math.sin(localD * 0.0102 * cFreq) * 24.0 + Math.sin(localD * 0.0051 * cFreq + 0.9) * 6.0);
    }
    if (seg.biome === 'tunnel') {
      const t = Math.max(0, Math.min(1, localD / Math.max(1, segLen)));
      return fade * cSign * Math.sin(t * Math.PI * (cycleRand(ci, 59) > 0.5 ? 2 : 1)) * (14.0 + cycleRand(ci, 61) * 10.0);
    }
    return 0;
  }

  function getRoadCurveAngle(z) {
    const eps = 2.0;
    const dx = getRoadCurveX(z - eps) - getRoadCurveX(z + eps);
    return -Math.atan2(dx, 2 * eps);
  }

  function getRoadCurvature(z) {
    const eps = 4.0;
    const a1 = getRoadCurveAngle(z - eps);
    const a2 = getRoadCurveAngle(z + eps);
    return (a1 - a2) / (2 * eps);
  }

  function getRoadSlope(z) {
    const eps = 1.5;
    return (getRoadHeight(z - eps) - getRoadHeight(z + eps)) / (2 * eps);
  }

  // Real working jump ramp & chasm gap on broken_bridge cycles!
  function getRampInfo(z) {
    if (getBiomeAtZ(z) !== 'broken_bridge') {
      return { onRamp: false, t: 0, rampHeight: 0, isGap: false };
    }
    const cp = getCyclePos(z);
    if (cp >= RAMP_START && cp <= RAMP_END) {
      const t = (cp - RAMP_START) / (RAMP_END - RAMP_START);
      return { onRamp: true, t, rampHeight: t * t * 3.8, isGap: false };
    }
    if (cp > RAMP_END && cp < GAP_END) {
      return { onRamp: false, t: 0, rampHeight: 0, isGap: true };
    }
    return { onRamp: false, t: 0, rampHeight: 0, isGap: false };
  }

  window.CityDrive.terrain = {
    getBiomeAtZ,
    getHorizonBiomeAtZ,
    getCityTypeIndexAtZ,
    getCityTypeAtZ,
    isCityEntryChunk,
    getRoadHeight,
    getRoadSlope,
    getRoadCurveX,
    getRoadCurveAngle,
    getRoadCurvature,
    getRampInfo,
    getCycleIndex,
    getCyclePos,
    smoothstep,
    RAMP_START,
    RAMP_END,
    GAP_END
  };
})();
