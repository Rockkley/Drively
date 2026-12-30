import { disposeObject3D } from '../engine/dispose.js';
import { THREE } from '../engine/three.js';
import { CONFIG as C } from '../core/config.js';
import { terrain, forks } from '../world/terrain.js';
import { box } from '../engine/primitives.js';
import { createFork } from './fork.js';
import { createSkyLife } from './skyLife.js';

function createRoadEventSystem(scene, sharedTex, state, callbacks) {
  const events = [];

  // Shared procedural stripe texture for construction barriers
  function makeHazardStripeTex() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#f8fafc';
    for (let x = -64; x < 192; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 48, 64); ctx.lineTo(x + 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeRoadworkSignTex() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚧', 64, 66);
    return new THREE.CanvasTexture(cv);
  }

  const hazardTex = makeHazardStripeTex();
  const barrierMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.45, metalness: 0.1 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, metalness: 0.08 });
  const coneStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const signMat = new THREE.MeshBasicMaterial({ map: makeRoadworkSignTex() });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.7 });
  const beaconOffMat = new THREE.MeshBasicMaterial({ color: 0x78350f });
  const beaconOnMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const deerBodyMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85, metalness: 0.02 });
  const deerBellyMat = new THREE.MeshStandardMaterial({ color: 0xd2b48c, roughness: 0.9, metalness: 0.0 });
  const deerDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8, metalness: 0.05 });

  const ambBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.45 });
  const ambStripeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const fireBodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26, metalness: 0.52 });
  const fireStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const ladderMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.8 });

  const coneGeo = new THREE.ConeGeometry(0.26, 0.72, 8);
  const coneRingGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.12, 8);
  const coneBaseGeo = new THREE.BoxGeometry(0.56, 0.08, 0.56);
  const barrierBoardGeo = new THREE.BoxGeometry(3.2, 0.56, 0.18);
  const barrierLegGeo = new THREE.BoxGeometry(0.14, 0.95, 0.14);
  const beaconGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const twGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10);
  twGeo.rotateZ(Math.PI / 2);

  function createConeMesh() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(coneBaseGeo, coneMat);
    base.position.y = 0.04;
    const body = new THREE.Mesh(coneGeo, coneMat);
    body.position.y = 0.42;
    const ring = new THREE.Mesh(coneRingGeo, coneStripeMat);
    ring.position.y = 0.46;
    g.add(base, body, ring);
    return g;
  }

  const rampDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const rampCabMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.55 });
  const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const rampGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  function spawnRampTruck() {
    const lane = Math.random() < 0.5 ? 2 : 3;
    const localX = C.LANE_X[lane];
    const startZ = state.z - 185 - Math.random() * 45;
    const g = new THREE.Group();

    // Heavy truck cab at front (-Z)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.05, 2.4), rampCabMat);
    cab.position.set(0, 1.38, -3.5);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.12), sharedTex.glassMat);
    glass.position.set(0, 1.75, -4.72);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.35, 0.25), poleMat);
    bumper.position.set(0, 0.52, -4.75);
    g.add(cab, glass, bumper);

    // Sloped launch ramp deck extending toward rear (+Z)
    const deckLen = 7.4;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.24, deckLen), rampDeckMat);
    deck.position.set(0, 1.05, 0.9);
    deck.rotation.x = 0.22; // Lower at rear (+Z), higher at front (-Z)
    g.add(deck);

    // Bright yellow side guardrails & glowing launch chevrons for instant readability
    [-1.18, 1.18].forEach(sx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, deckLen), rampStripeMat);
      rail.position.set(sx, 1.24, 0.9);
      rail.rotation.x = 0.22;
      g.add(rail);
    });
    for (let k = 0; k < 3; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.35), k === 2 ? rampGlowMat : rampStripeMat);
      bar.position.set(0, 0.56 + k * 0.42, 3.3 - k * 1.9);
      bar.rotation.x = 0.22;
      g.add(bar);
    }

    // Wheels
    [[-1.15, -3.5], [1.15, -3.5], [-1.15, 0.8], [1.15, 0.8], [-1.15, 3.1], [1.15, 3.1]].forEach(([wx, wz]) => {
      const wMesh = new THREE.Mesh(twGeo, sharedTex.tireMat);
      wMesh.position.set(wx, 0.38, wz);
      g.add(wMesh);
    });

    g.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(startZ) : 0) + localX, terrain.getRoadHeight(startZ), startZ);
    g.rotation.y = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(startZ) : 0;
    scene.add(g);

    events.push({
      type: 'ramp_truck',
      mesh: g,
      lane,
      localX,
      speed: 14.5 + Math.random() * 4.5,
      launched: false
    });
    if (callbacks.onToast) callbacks.onToast('🚚 Впереди грузовик-трамплин! Прыгай!', 'gold');
  }

  function spawnConstruction(forcedZ) {
    const lane = Math.random() < 0.5 ? 2 : 3; // Player's direction lanes
    const lx = C.LANE_X[lane];
    const baseZ = forcedZ !== undefined ? forcedZ : state.z - 165 - Math.random() * 55;
    const group = new THREE.Group();
    const cones = [];
    const barriers = [];
    const beacons = [];

    // Warning sign on right shoulder / lane edge ahead of the zone
    const signGroup = new THREE.Group();
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6), poleMat);
    signPole.position.y = 1.25;
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.08), signMat);
    signBoard.position.y = 2.65;
    signBoard.rotation.z = Math.PI / 4;
    signGroup.add(signPole, signBoard);
    const signZ = baseZ + 28;
    signGroup.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(signZ) : 0) + (lane === 3 ? lx + 2.2 : lx - 2.2), terrain.getRoadHeight(signZ), signZ);
    group.add(signGroup);

    // Tapering line of traffic cones
    const taperDir = lane === 3 ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      const cz = baseZ + 22 - i * 4.2;
      const cx = lx + (i < 3 ? (3 - i) * 0.68 * taperDir : 0);
      const cone = createConeMesh();
      cone.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(cz) : 0) + cx, terrain.getRoadHeight(cz), cz);
      group.add(cone);
      cones.push({ mesh: cone, x: cx, z: cz, hit: false, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0 });
    }

    // Two heavy striped A-frame barriers with flashing amber beacons
    for (let b = 0; b < 2; b++) {
      const bz = baseZ - b * 14;
      const bg = new THREE.Group();
      const board = new THREE.Mesh(barrierBoardGeo, barrierMat);
      board.position.y = 0.85;
      const legL = new THREE.Mesh(barrierLegGeo, poleMat);
      legL.position.set(-1.35, 0.48, 0);
      const legR = legL.clone();
      legR.position.x = 1.35;
      const beacon = new THREE.Mesh(beaconGeo, beaconOffMat.clone());
      beacon.position.set(0, 1.28, 0);
      bg.add(board, legL, legR, beacon);
      bg.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(bz) : 0) + lx, terrain.getRoadHeight(bz), bz);
      group.add(bg);
      barriers.push({ mesh: bg, x: lx, z: bz, hit: false });
      beacons.push(beacon);
    }

    scene.add(group);
    events.push({
      type: 'construction',
      mesh: group,
      lane,
      baseZ,
      cones,
      barriers,
      beacons,
      phase: 0
    });
    if (callbacks.onToast) callbacks.onToast('🚧 Ремонт дороги — перестройтесь!', 'warm');
  }

  function spawnEmergencyVehicle() {
    const isFire = Math.random() < 0.42;
    const oncoming = Math.random() < 0.55;
    const lane = oncoming ? (Math.random() < 0.5 ? 0 : 1) : (Math.random() < 0.5 ? 2 : 3);
    const startZ = oncoming ? (state.z - 190) : (state.z - 185);
    const g = new THREE.Group();

    const bodyMat = isFire ? fireBodyMat : ambBodyMat;
    const stripeMat = isFire ? fireStripeMat : ambStripeMat;
    const w = isFire ? 2.42 : 2.22;
    const h = isFire ? 2.35 : 2.05;
    const len = isFire ? 7.2 : 5.4;

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(w, h, len * 0.72), bodyMat);
    cargo.position.set(0, h * 0.5 + 0.45, len * 0.14);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.65, len * 0.28), bodyMat);
    cab.position.set(0, 1.22, -len * 0.36);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.58, 0.1), sharedTex.glassMat);
    glass.position.set(0, 1.62, -len * 0.50);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.26, len * 0.96), stripeMat);
    stripe.position.set(0, 0.95, 0);
    g.add(cargo, cab, glass, stripe);

    if (isFire) {
      // Roof ladder
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, len * 0.62), ladderMat);
      railL.position.set(-0.36, h + 0.55, len * 0.12);
      const railR = railL.clone();
      railR.position.x = 0.36;
      g.add(railL, railR);
    } else {
      // Red cross on sides of ambulance
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.22, 0.75), ambStripeMat);
      crossH.position.set(0, 1.68, len * 0.14);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.75, 0.22), ambStripeMat);
      crossV.position.set(0, 1.68, len * 0.14);
      g.add(crossH, crossV);
    }

    // Flashing red/blue roof lightbar
    const barY = h + 0.56;
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.3), poleMat);
    barBase.position.set(0, barY - 0.05, -len * 0.32);
    const sirenLMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const sirenRMat = new THREE.MeshBasicMaterial({ color: 0x1e90ff });
    const sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.26), sirenLMat);
    sirenL.position.set(-0.44, barY + 0.06, -len * 0.32);
    const sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.26), sirenRMat);
    sirenR.position.set(0.44, barY + 0.06, -len * 0.32);
    g.add(barBase, sirenL, sirenR);

    // Additive light glow sprites
    const redGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sharedTex.redHaloTex, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    redGlow.position.copy(sirenL.position);
    redGlow.scale.set(3.2, 2.2, 1);
    const blueGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sharedTex.haloTex, color: 0x38bdf8, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    blueGlow.position.copy(sirenR.position);
    blueGlow.scale.set(3.2, 2.2, 1);
    g.add(redGlow, blueGlow);

    const wheels = [];
    [[-w * 0.48, -len * 0.32], [w * 0.48, -len * 0.32], [-w * 0.48, len * 0.32], [w * 0.48, len * 0.32]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(twGeo, sharedTex.tireMat);
      wheel.position.set(wx, 0.38, wz);
      g.add(wheel);
      wheels.push(wheel);
    });

    const emLocalX = C.LANE_X[lane];
    g.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(startZ) : 0) + emLocalX, terrain.getRoadHeight(startZ), startZ);
    g.rotation.y = (oncoming ? Math.PI : 0) + (terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(startZ) : 0);
    scene.add(g);

    events.push({
      type: 'emergency',
      mesh: g,
      isFire,
      oncoming,
      lane,
      localX: emLocalX,
      w, len,
      speed: oncoming ? 30 : 28,
      sirenPhase: 0,
      sirenTimer: 0.25,
      wheels,
      sirenLMat, sirenRMat, redGlow, blueGlow,
      prevDz: startZ - state.z,
      hit: false,
      passedSound: false
    });

    if (callbacks.onToast) {
      callbacks.onToast(isFire ? '🚒 Пожарная машина с сиреной!' : '🚑 Скорая помощь — уступите полосу!', 'danger');
    }
  }

  function spawnDeerCrossing(forcedZ, silent) {
    const fromLeft = Math.random() < 0.5;
    const startX = fromLeft ? -11.5 : 11.5;
    const zPos = forcedZ !== undefined ? forcedZ : state.z - 125 - Math.random() * 35;

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.62, 0.52), deerBodyMat);
    body.position.set(0, 1.05, 0);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.46), deerBellyMat);
    belly.position.set(0, 0.72, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.28), deerBodyMat);
    neck.position.set(0.62, 1.48, 0);
    neck.rotation.z = -0.35;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.28), deerBodyMat);
    head.position.set(0.88, 1.82, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), deerDarkMat);
    snout.position.set(1.12, 1.78, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.18), deerBellyMat);
    tail.position.set(-0.72, 1.15, 0);
    g.add(body, belly, neck, head, snout, tail);

    // Antlers
    [-0.1, 0.1].forEach(az => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.52, 5), deerDarkMat);
      ant.position.set(0.82, 2.15, az);
      ant.rotation.x = az * 1.4;
      ant.rotation.z = -0.18;
      g.add(ant);
    });

    // Articulated legs
    const legs = [];
    [[-0.45, -0.16], [-0.45, 0.16], [0.45, -0.16], [0.45, 0.16]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), deerBodyMat);
      leg.position.set(lx, 0.39, lz);
      g.add(leg);
      legs.push(leg);
    });

    g.rotation.y = fromLeft ? 0 : Math.PI;
    g.position.set(startX, terrain.getRoadHeight(zPos), zPos);
    scene.add(g);

    events.push({
      type: 'deer',
      mesh: g,
      x: startX,
      z: zPos,
      dir: fromLeft ? 1 : -1,
      speed: 4.8 + Math.random() * 2.2,
      trotPhase: 0,
      legs,
      hit: false,
      startled: false
    });
    if (!silent && callbacks.onToast) callbacks.onToast('🦌 Осторожно! Животное перебегает дорогу!', 'warm');
  }

  // Created once for all events: never dispose these
  const sharedRes = new Set([...Object.values(sharedTex), barrierMat, coneMat, coneStripeMat, signMat, poleMat, beaconOffMat, beaconOnMat, deerBodyMat, deerBellyMat, deerDarkMat, ambBodyMat, ambStripeMat, fireBodyMat, fireStripeMat, ladderMat, coneGeo, coneRingGeo, coneBaseGeo, barrierBoardGeo, barrierLegGeo, beaconGeo, twGeo, rampDeckMat, rampCabMat, rampStripeMat, rampGlowMat]);

  function discard(obj) {
    if (!obj) return;
    scene.remove(obj);
    disposeObject3D(obj, sharedRes);
  }

  function removeEvent(ev) {
    if (!ev) return;
    discard(ev.mesh);
    discard(ev.sign);
  }

  function trimEmergency() {
    if (state.trafficDensity > 0) return;
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].type === 'emergency') {
        removeEvent(events[i]);
        events.splice(i, 1);
      }
    }
  }

  function reset() {
    while (events.length > 0) removeEvent(events.pop());
    fired.clear();
    sky.clear();
    fork.clear();
  }

  // ---------- Level script: intro -> develop -> harder -> peak -> rest ----------
  const fork = createFork(scene, sharedTex, state, callbacks);
  const sky = createSkyLife(scene, state);
  const fired = new Set();
  const BEATS = [[0.14, 1], [0.34, 1], [0.54, 1], [0.72, 2]]; // [segment progress, threats]; after 0.86 is rest
  const signTex = {};


  function makeSign(icon, z) {
    if (!signTex[icon]) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#facc15'; g.strokeStyle = '#b91c1c'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 116); g.lineTo(6, 116); g.closePath(); g.fill(); g.stroke();
      g.font = '52px sans-serif'; g.textAlign = 'center'; g.fillText(icon, 64, 100);
      signTex[icon] = new THREE.CanvasTexture(c);
      signTex[icon].colorSpace = THREE.SRGBColorSpace;
    }
    const sign = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: signTex[icon], transparent: true }));
    face.position.y = 3.2;
    sign.add(face, box(0.14, 2.4, 0.14, 0x94a3b8, 0, 1.2, -0.05));
    const inTunnel = terrain.getBiomeAtZ(z) === 'tunnel';
    if (inTunnel) sign.scale.setScalar(0.6);
    sign.position.set(terrain.getRoadCurveX(z) + (inTunnel ? 9.9 : 12), terrain.getRoadHeight(z), z);
    scene.add(sign);
    return sign;
  }

  // Something crossing the road, timed to meet the player
  function spawnCrossing(z, kind) {
    spawnDeerCrossing(z, kind === 'car');
    if (kind === 'car' && callbacks.onToast) callbacks.onToast('🚗 Машина на перекрёстке!', 'warm');
    const ev = events[events.length - 1];
    const time = Math.max(1.4, (state.z - z) / Math.max(20, state.speed));
    const target = C.LANE_X[2 + Math.floor(Math.random() * 2)];
    ev.x = Math.max(-21, Math.min(21, target - ev.dir * (kind === 'cow' ? 4 : 9) * time));
    ev.speed = Math.max(1.5, Math.min(14, Math.abs(target - ev.x) / time));
    if (kind === 'deer') return;
    const g = new THREE.Group();
    if (kind === 'cow') {
      g.add(box(1.9, 0.95, 0.9, 0xf1f5f9, 0, 1.15, 0), box(0.7, 0.55, 0.92, 0x1f2937, -0.3, 1.25, 0),
        box(0.6, 0.6, 0.6, 0xf1f5f9, ev.dir * 1.15, 1.55, 0));
      ev.legs = [[0.7, 0.3], [0.7, -0.3], [-0.7, 0.3], [-0.7, -0.3]].map(p => box(0.22, 0.75, 0.22, 0x1f2937, p[0], 0.38, p[1]));
      g.add(...ev.legs);
    } else {
      g.add(box(4.2, 0.8, 1.9, 0xf59e0b, 0, 0.75, 0), box(2.2, 0.65, 1.75, 0x1e293b, -ev.dir * 0.3, 1.45, 0),
        box(0.1, 0.25, 1.5, 0xfff7c2, ev.dir * 2.12, 0.85, 0));
      for (const x of [-1.4, 1.4]) g.add(box(0.75, 0.6, 2.05, 0x0b0f17, x, 0.35, 0));
      ev.legs = [];
    }
    discard(ev.mesh); // the deer model being replaced
    ev.mesh = g;
    g.position.set(terrain.getRoadCurveX(z) + ev.x, terrain.getRoadHeight(z), z);
    scene.add(g);
  }

  function spawnRockfall(z, count) {
    const group = new THREE.Group(), barriers = [];
    const first = Math.random() < 0.5 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const lane = i === 0 ? first : 5 - first, rz = z - i * 70, x = C.LANE_X[lane];
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), new THREE.MeshStandardMaterial({ color: 0x8a7f72, emissive: 0x2e2a26, roughness: 0.95, flatShading: true }));
      rock.position.set(terrain.getRoadCurveX(rz) + x, terrain.getRoadHeight(rz) + 0.8, rz);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      group.add(rock);
      barriers.push({ mesh: rock, x, z: rz, hit: false, rock: true });
    }
    scene.add(group);
    events.push({ type: 'construction', mesh: group, cones: [], barriers, beacons: [], phase: 0, baseZ: z - (count - 1) * 70 });
  }

  function runBeat(biome, threats) {
    const lead = Math.max(120, state.speed * 3.0);
    let z = state.z - lead, icon = null;
    const before = events.length;
    if (biome === 'city') {
      z = -Math.ceil((lead - state.z) / 252) * 252;
      if (terrain.getBiomeAtZ(z) !== 'city' || terrain.isCityEntryChunk(z) || forks.inZone(-z) || state.z - z > 290) return false;
      spawnCrossing(z, 'car'); icon = '🚗';
    } else if (biome === 'fields') {
      spawnRampTruck();
    } else if (biome === 'village') {
      spawnCrossing(z, 'cow'); icon = '🐄';
      if (threats > 1) spawnCrossing(z - 45, 'cow');
    } else if (biome === 'forest') {
      spawnCrossing(z, 'deer'); icon = '🦌';
      if (threats > 1) spawnCrossing(z - 55, 'deer');
    } else if (biome === 'mountains') {
      spawnRockfall(z, threats); icon = '🪨';
    } else if (biome === 'tunnel') {
      spawnConstruction(z); icon = '🚧';
      if (threats > 1) spawnConstruction(z - 110);
    } else if (biome === 'bridge') {
      if (state.trafficDensity > 0) spawnEmergencyVehicle();
      else { spawnConstruction(z); icon = '🚧'; }
    } else if (biome === 'port') {
      spawnConstruction(z); icon = '🚧';
      if (threats > 1) spawnConstruction(z - 110);
    } else if (biome === 'desert') {
      spawnConstruction(z); icon = '🚧';
      if (threats > 1) spawnConstruction(z - 110);
    } else if (biome === 'neon') {
      if (threats > 1) spawnEmergencyVehicle();
      else { spawnConstruction(z); icon = '🚧'; }
    } else if (biome === 'coast') {
      if (threats > 1) spawnRampTruck(); else { spawnConstruction(z); icon = '🚧'; }
    } else return true;
    if (icon && events[before]) events[before].sign = makeSign(icon, state.z - Math.max(28, state.speed * 0.8));
    return true;
  }

  function update(dt) {
    sky.update(dt);
    fork.update();
    const seg = terrain.getBiomeAtZ(state.z);
    if (seg !== 'broken_bridge' && -state.z > 200) {
      let start = state.z, end = state.z;
      while (start < 0 && terrain.getBiomeAtZ(start + 21) === seg) start += 21;
      while (end > state.z - 2500 && terrain.getBiomeAtZ(end - 21) === seg) end -= 21;
      const progress = (start - state.z) / Math.max(1, start - end);
      for (let i = BEATS.length - 1; i >= 0; i--) {
        if (progress < BEATS[i][0]) continue;
        const key = Math.round(start / 42) + ':' + i;
        if (progress < 0.86 && !fork.blocks(-state.z) && !fired.has(key) && runBeat(seg, BEATS[i][1])) fired.add(key);
        break;
      }
    }

    const isMoto = state.vehicleType === 'moto';
    const carHalfW = isMoto ? 0.56 : 1.08;
    const carHalfL = isMoto ? 1.15 : 2.0;
    const airborneClear = state.airY > 2.2;

    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i];

      if (ev.type === 'construction') {
        ev.phase += dt * 7.5;
        const flashOn = Math.sin(ev.phase) > 0;
        for (let b = 0; b < ev.beacons.length; b++) {
          ev.beacons[b].material.color.setHex(flashOn ? 0xfbbf24 : 0x78350f);
        }

        // Check cone collisions (light knockback, no heavy damage)
        for (let c = 0; c < ev.cones.length; c++) {
          const cn = ev.cones[c];
          if (!cn.hit) {
            if (!airborneClear && Math.abs(cn.z - state.z) < carHalfL + 0.35 && Math.abs(cn.x - state.x) < carHalfW + 0.35) {
              cn.hit = true;
              cn.vx = (cn.x >= state.x ? 1 : -1) * (6 + Math.random() * 5);
              cn.vy = 5.5 + Math.random() * 2.5;
              cn.vz = -state.speed * 0.65;
              cn.rx = (Math.random() - 0.5) * 14;
              cn.rz = (Math.random() - 0.5) * 14;
              if (callbacks.onConeHit) callbacks.onConeHit(cn.x, terrain.getRoadHeight(cn.z), cn.z);
            }
          } else {
            cn.vy -= 18 * dt;
            cn.mesh.position.x += cn.vx * dt;
            cn.mesh.position.y += cn.vy * dt;
            cn.mesh.position.z += cn.vz * dt;
            cn.mesh.rotation.x += cn.rx * dt;
            cn.mesh.rotation.z += cn.rz * dt;
            if (cn.mesh.position.y < terrain.getRoadHeight(cn.mesh.position.z)) {
              cn.mesh.position.y = terrain.getRoadHeight(cn.mesh.position.z);
              cn.vy *= -0.35;
            }
          }
        }

        // Check heavy barrier collisions
        for (let b = 0; b < ev.barriers.length; b++) {
          const br = ev.barriers[b];
          if (!br.hit && !airborneClear && Math.abs(br.z - state.z) < carHalfL + 0.4 && Math.abs(br.x - state.x) < carHalfW + 1.5) {
            br.hit = true;
            br.mesh.rotation.x = -0.65;
            if (br.rock) br.flyX = br.x >= state.x ? 1 : -1;
            state.speed *= 0.65;
            if (callbacks.onDamage) callbacks.onDamage(18, 0.72);
          }
        }
        for (const br of ev.barriers) {
          if (!br.flyX) continue;
          br.mesh.position.x += br.flyX * 22 * dt;
          br.mesh.position.y += 4 * dt;
          br.mesh.rotation.z += 9 * dt;
        }

        if (ev.baseZ - 26 > state.z + 55) {
          removeEvent(ev);
          events.splice(i, 1);
        }
      } else if (ev.type === 'emergency') {
        ev.mesh.position.z += (ev.oncoming ? ev.speed : -ev.speed) * dt;
        const cz = ev.mesh.position.z;
        const emCx = terrain.getRoadCurveX ? terrain.getRoadCurveX(cz) : 0;
        const emCa = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(cz) : 0;
        ev.mesh.position.x = emCx + ev.localX;
        ev.mesh.position.y = terrain.getRoadHeight(cz);
        const pitch = Math.atan(terrain.getRoadSlope(cz));
        ev.mesh.rotation.x = ev.oncoming ? -pitch : pitch;
        ev.mesh.rotation.y = (ev.oncoming ? Math.PI : 0) + emCa;

        const spinDelta = -(ev.speed * dt) / 0.38;
        for (let w = 0; w < ev.wheels.length; w++) ev.wheels[w].rotation.x += spinDelta;

        ev.sirenPhase += dt * 11;
        const leftHot = Math.sin(ev.sirenPhase) > 0;
        ev.sirenLMat.color.setHex(leftHot ? 0xff1e1e : 0x550000);
        ev.sirenRMat.color.setHex(leftHot ? 0x001a55 : 0x1e90ff);
        ev.redGlow.material.opacity = leftHot ? 0.9 : 0.12;
        ev.blueGlow.material.opacity = leftHot ? 0.12 : 0.9;

        const dz = cz - state.z;
        const dxp = ev.localX - state.x;
        const dist = Math.hypot(dxp, dz);

        // Doppler-shifted stereo siren pulses when within audible distance
        ev.sirenTimer -= dt;
        if (dist < 115 && ev.sirenTimer <= 0) {
          ev.sirenTimer = 0.68;
          const pan = Math.max(-1, Math.min(1, dxp / 14));
          const prox = Math.max(0.1, 1 - dist / 115);
          const approaching = ev.oncoming ? (dz < 0) : (dz < 0 && state.speed > ev.speed);
          const doppler = approaching ? 1.08 : 0.90;
          if (callbacks.onEmergencySiren) callbacks.onEmergencySiren(pan, prox, doppler);
        }

        // Pass-by Doppler whoosh
        if (!ev.passedSound && ((ev.prevDz < 0 && dz >= 0) || (ev.prevDz > 0 && dz <= 0)) && Math.abs(dxp) < 12) {
          ev.passedSound = true;
          if (callbacks.onDopplerPass) {
            const relSpd = ev.oncoming ? (state.speed + ev.speed) : Math.abs(state.speed - ev.speed);
            callbacks.onDopplerPass(relSpd, Math.max(-1, Math.min(1, dxp / 10)), ev.oncoming);
          }
        }
        ev.prevDz = dz;

        if (!ev.hit && !airborneClear && Math.abs(dz) < ev.len * 0.5 + carHalfL && Math.abs(dxp) < ev.w * 0.5 + carHalfW) {
          ev.hit = true;
          state.speed *= 0.5;
          if (callbacks.onDamage) callbacks.onDamage(24, 0.85);
        }

        if (cz > state.z + 65 || cz < state.z - 280) {
          removeEvent(ev);
          events.splice(i, 1);
        }
      } else if (ev.type === 'ramp_truck') {
        ev.mesh.position.z -= ev.speed * dt;
        const rz = ev.mesh.position.z;
        const rCx = terrain.getRoadCurveX ? terrain.getRoadCurveX(rz) : 0;
        const rCa = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(rz) : 0;
        ev.mesh.position.x = rCx + ev.localX;
        ev.mesh.position.y = terrain.getRoadHeight(rz);
        ev.mesh.rotation.y = rCa;
        ev.mesh.rotation.x = Math.atan(terrain.getRoadSlope(rz));

        const dz = rz - state.z;
        const dxp = ev.localX - state.x;
        if (!ev.launched && !airborneClear && Math.abs(dxp) < 1.55 && dz < 4.5 && dz > -2.6) {
          ev.launched = true;
          if (callbacks.onRampJump) callbacks.onRampJump();
        }
        if (rz > state.z + 65 || rz < state.z - 280) {
          removeEvent(ev);
          events.splice(i, 1);
        }
      } else if (ev.type === 'deer') {
        ev.x += ev.dir * ev.speed * dt;
        ev.mesh.position.x = (terrain.getRoadCurveX ? terrain.getRoadCurveX(ev.z) : 0) + ev.x;
        ev.mesh.position.y = terrain.getRoadHeight(ev.z) + Math.abs(Math.sin(ev.trotPhase)) * 0.14;
        ev.trotPhase += dt * (ev.startled ? 16 : 10);
        for (let l = 0; l < ev.legs.length; l++) {
          const sign = (l === 0 || l === 3) ? 1 : -1;
          ev.legs[l].rotation.z = Math.sin(ev.trotPhase) * 0.42 * sign;
        }

        const dz = ev.z - state.z;
        const dxp = ev.x - state.x;
        if (!ev.hit && !airborneClear && Math.abs(dz) < carHalfL + 0.6 && Math.abs(dxp) < carHalfW + 0.72) {
          ev.hit = true;
          ev.startled = true;
          ev.speed = 13;
          state.speed *= 0.68;
          if (callbacks.onDamage) callbacks.onDamage(16, 0.65);
        }

        if (ev.z > state.z + 55 || Math.abs(ev.x) > 22) {
          removeEvent(ev);
          events.splice(i, 1);
        }
      }
    }
  }

  return { events, reset, update, trimEmergency };
}

export const roadEvents = { createRoadEventSystem };
