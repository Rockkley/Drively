window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const terrain = window.CityDrive.terrain;

  function createRoadEventSystem(scene, sharedTex, state, callbacks) {
    const events = [];
    let spawnTimer = 10;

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

    function spawnDeerCrossing(forcedZ) {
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
      if (callbacks.onToast) callbacks.onToast('🦌 Осторожно! Животное перебегает дорогу!', 'warm');
    }

    function removeEvent(ev) {
      if (ev && ev.mesh) scene.remove(ev.mesh);
      if (ev && ev.sign) scene.remove(ev.sign);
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
      clearSky();
      clearFork();
    }

    // ---------- Level script: intro -> develop -> harder -> peak -> rest ----------
    const fired = new Set();
    const BEATS = [[0.14, 1], [0.34, 1], [0.54, 1], [0.72, 2]]; // [segment progress, threats]; after 0.86 is rest
    const signTex = {};

    function box(w, h, d, color, x, y, z) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
      m.position.set(x, y, z);
      return m;
    }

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
      sign.position.set(terrain.getRoadCurveX(z) + 12, terrain.getRoadHeight(z), z);
      scene.add(sign);
      return sign;
    }

    // Something crossing the road, timed to meet the player
    function spawnCrossing(z, kind) {
      spawnDeerCrossing(z);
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
      scene.remove(ev.mesh);
      ev.mesh = g;
      g.position.set(terrain.getRoadCurveX(z) + ev.x, terrain.getRoadHeight(z), z);
      scene.add(g);
    }

    function spawnRockfall(z, count) {
      const group = new THREE.Group(), barriers = [];
      const first = Math.random() < 0.5 ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const lane = i === 0 ? first : 5 - first, rz = z - i * 70, x = C.LANE_X[lane];
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), new THREE.MeshStandardMaterial({ color: 0x6b6259, roughness: 0.95, flatShading: true }));
        rock.position.set(terrain.getRoadCurveX(rz) + x, terrain.getRoadHeight(rz) + 0.8, rz);
        rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        group.add(rock);
        barriers.push({ mesh: rock, x, z: rz, hit: false });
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
        if (terrain.getBiomeAtZ(z) !== 'city' || terrain.isCityEntryChunk(z) || window.CityDrive.forks.inZone(-z) || state.z - z > 290) return false;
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

    // ---------- Physical fork: the road splits into two branches ----------
    const NAMES = { city: '🏙️ Город', fields: '🌾 Поля', village: '🏡 Деревня', forest: '🌲 Лес', mountains: '🏔️ Горы', tunnel: '🚇 Туннель', port: '⚓ Порт', desert: '🏜️ Пустыня', neon: '🌃 Неон', coast: '🌊 Море' };
    const GROUND = { city: 'groundCityMat', fields: 'groundFieldMat', village: 'groundVillageMat', forest: 'groundForestMat', mountains: 'groundMountainMat', tunnel: 'groundCityMat', port: 'groundCityMat', desert: 'groundFieldMat', neon: 'groundCityMat', coast: 'groundFieldMat' };
    // Roadside preview of the destination: [colour, width, height, sides]
    const PREVIEW = { city: [0x64748b, 4, 13, 4], fields: [0xd4a942, 1.6, 1.4, 10], village: [0xb45309, 3, 3.2, 4], forest: [0x1e4d36, 2.2, 7, 6], mountains: [0x78716c, 4, 6, 5], tunnel: [0x475569, 1.2, 6, 8], port: [0xc2410c, 4, 5, 4], desert: [0xd9a066, 5, 3, 5], neon: [0xd946ef, 2, 11, 4], coast: [0x0ea5e9, 3, 2, 10] };
    const ss = (a, b, x) => terrain.smoothstep(a, b, x);
    let fork = null, asphalt = null;

    function clearFork() {
      if (fork) {
        scene.remove(fork.group);
        fork.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      }
      fork = null;
      window.CityDrive.forks.limits = null;
      window.CityDrive.forks.bend = null;
    }

    // Distance of a branch centre from the middle, s metres after the split starts
    function offset(t, side, chosenSide = fork.side) {
      const out = 5.5 + 22.5 * ss(0, 180, t);
      if (!chosenSide) return out;
      return side === chosenSide ? out - 22.5 * ss(240, 420, t) : out + 30 * ss(240, 420, t);
    }

    function strip(mat, x1, y1, x2, y2, from) {
      const pos = [], uv = [], idx = [], N = 84;
      for (let i = 0; i <= N; i++) {
        const t = from + (420 - from) * i / N;
        pos.push(x1(t), y1, -(fork.a + t), x2(t), y2, -(fork.a + t));
        uv.push(0, t / 14, 1, t / 14);
        if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      return m;
    }

    function buildRoads() {
      if (!asphalt) {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        const g = c.getContext('2d');
        g.fillStyle = '#343a44'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < 0.5 ? '#2b3039' : '#414855'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
        g.fillStyle = '#e5e7eb'; g.fillRect(8, 0, 6, 256); g.fillRect(242, 0, 6, 256); g.fillRect(125, 0, 6, 110);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
        asphalt = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.1 });
      }
      if (fork.roads) { fork.group.remove(fork.roads); fork.roads.children.forEach(o => o.geometry.dispose()); }
      const roads = fork.roads = new THREE.Group();
      const rail = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
      for (const side of [-1, 1]) {
        const c = t => side * offset(t, side);
        roads.add(strip(asphalt, t => c(t) - 5.5, side < 0 ? 0.02 : 0.021, t => c(t) + 5.5, side < 0 ? 0.02 : 0.021, 0));
        for (const edge of [-1, 1]) {
          const x = t => c(t) + edge * 5.7;
          // inner rails start only where the two branches have parted
          roads.add(strip(rail, x, 0.45, x, 0.95, edge === -side ? 55 : 0));
        }
      }
      fork.group.add(roads);
    }

    function buildFork(f, options) {
      fork = { a: f.a, b: f.b, key: f.key, options, side: 0, group: new THREE.Group() };
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 420), sharedTex[GROUND[f.slot.biome] || 'groundCityMat']);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.08, -(f.a + 210));
      ground.receiveShadow = true;
      fork.group.add(ground);
      buildRoads();
      options.forEach((biome, i) => {
        const side = i ? 1 : -1, [color, w, h, seg] = PREVIEW[biome];
        const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(biome === 'forest' || biome === 'mountains' ? 0 : w / 2, w / 2, h, seg),
          new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }), 20);
        const o = new THREE.Object3D();
        for (let k = 0; k < 20; k++) {
          const t = 50 + k * 18;
          o.position.set(side * (5.5 + 22.5 * ss(0, 180, t) + 10 + (k % 3) * 2.5), h / 2, -(f.a + t));
          o.updateMatrix(); im.setMatrixAt(k, o.matrix);
        }
        im.computeBoundingSphere();
        fork.group.add(im);
        const c = document.createElement('canvas'); c.width = 256; c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = i ? '#1d4ed8' : '#15803d'; g.fillRect(0, 0, 256, 128);
        g.fillStyle = '#fff'; g.textAlign = 'center';
        g.font = 'bold 36px sans-serif'; g.fillText(NAMES[biome], 128, 56);
        g.font = 'bold 48px sans-serif'; g.fillText(i ? '➡' : '⬅', 128, 112);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: tex }));
        board.position.set(side * 5.5, 6.5, -(f.a + 4));
        fork.group.add(board);
      });
      const zs = -(f.a + 4);
      fork.group.add(box(24, 0.35, 0.35, 0x64748b, 0, 8.4, zs - 0.3), box(0.4, 8.4, 0.4, 0x64748b, -12, 4.2, zs), box(0.4, 8.4, 0.4, 0x64748b, 12, 4.2, zs));
      // crash cushion on the island nose
      fork.group.add(box(1.2, 1.3, 1.2, 0xfacc15, 0, 0.65, -(f.a + 62)), box(1.3, 0.3, 1.3, 0x111827, 0, 0.9, -(f.a + 62)));
      scene.add(fork.group);
    }

    function updateFork() {
      const forks = window.CityDrive.forks;
      const d = Math.max(0, -state.z);
      if (!fork) {
        const f = forks.zone(d);
        if (!f || d < f.a - 500 || d > f.a) return;
        const pool = Object.keys(NAMES).filter(b => b !== f.slot.biome);
        const options = [0, 1].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        buildFork(f, options);
        if (callbacks.onToast) callbacks.onToast('🔀 Развилка: ' + NAMES[options[0]] + ' ⬅  ➡ ' + NAMES[options[1]], 'warm');
        return;
      }
      const t = d - fork.a;
      if (!fork.side && t >= 25) {
        fork.side = state.x < 0 ? -1 : 1;
        const pick = fork.options[fork.side < 0 ? 0 : 1];
        forks.chosen.set(fork.key, pick);
        buildRoads();
        const chosenFork = fork, sd = fork.side;
        forks.bend = dist => {
          const u = dist - chosenFork.a;
          return u > 25 && u < 420 ? sd * (offset(u, sd, sd) - 5.5) * ss(25, 80, u) : 0;
        };
        if (forks.rebuild) forks.rebuild(-fork.b);
        if (callbacks.onToast) callbacks.onToast('Курс: ' + NAMES[pick], 'warm');
      }
      forks.limits = null;
      if (fork.side && t < 420) {
        const k = ss(25, 80, t), c = fork.side * 5.5, max = C.MAX_STEER_X;
        forks.limits = [-max + (c - 4.4 + max) * k, max + (c + 4.4 - max) * k];
      }
      // Traffic does not drive through the island
      if (callbacks.getTraffic) {
        for (const car of callbacks.getTraffic()) {
          const cd = -car.mesh.position.z;
          if (!car.isPolice && cd > fork.a - 30 && cd < fork.b) car.mesh.position.z = -(fork.b + 30 + Math.random() * 120);
        }
      }
      if (d > fork.b + 70) clearFork();
    }

    // ---------- Sky life: an occasional fly-by, chosen by biome and time of day ----------
    let sky = null, skyTimer = 6;
    const SKY = { city: ['heli', 'plane', 'birds'], neon: ['heli', 'plane'], port: ['birds', 'heli', 'plane'], coast: ['birds', 'balloon', 'plane'],
      desert: ['plane', 'balloon', 'birds'], fields: ['balloon', 'birds', 'plane'], village: ['birds', 'balloon'], forest: ['birds', 'heli'], mountains: ['birds', 'heli'], bridge: ['birds', 'plane'] };

    const skyTex = {};
    function skyTexture(name, dir) {
      const key = name + dir;
      if (skyTex[key]) return skyTex[key];
      if (name.startsWith('heli')) return (skyTex[key] = heliFrame(+name[4], dir));
      const plane = name === 'plane', c = document.createElement('canvas');
      c.width = plane ? 1024 : 512; c.height = plane ? 256 : 640;
      const g = c.getContext('2d');
      const grad = (x1, y1, x2, y2, stops) => {
        const gr = g.createLinearGradient(x1, y1, x2, y2);
        stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
        return gr;
      };
      const shape = (fill, draw) => { g.fillStyle = fill; g.beginPath(); draw(); g.closePath(); g.fill(); };
      const poly = pts => () => pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      if (plane) {
        if (dir < 0) { g.translate(1024, 0); g.scale(-1, 1); }
        // contrails fading behind
        for (const y of [150, 166]) { g.fillStyle = grad(0, 0, 640, 0, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)']); g.fillRect(0, y, 640, 5); }
        shape('#9aa7b8', poly([[800, 120], [720, 72], [748, 70], [860, 122]]));
        shape(grad(640, 60, 700, 130, ['#1e40af', '#3b82f6']), poly([[660, 118], [640, 52], [672, 52], [730, 116]]));
        shape(grad(0, 100, 0, 158, ['#ffffff', '#e8eef6', '#8a99ad']), () => {
          g.moveTo(636, 122); g.lineTo(930, 108); g.bezierCurveTo(975, 108, 1004, 128, 1004, 134); g.bezierCurveTo(990, 150, 960, 154, 920, 154); g.lineTo(730, 150);
        });
        g.fillStyle = '#334155';
        for (let x = 730; x < 935; x += 13) g.fillRect(x, 123, 6, 6);
        shape('#1e293b', poly([[955, 116], [978, 123], [954, 126]]));
        shape(grad(0, 140, 0, 200, ['#d5dde8', '#64748b']), poly([[800, 138], [870, 138], [760, 204], [728, 204]]));
        shape(grad(0, 152, 0, 176, ['#cbd5e1', '#475569']), () => g.ellipse(835, 168, 32, 12, 0, 0, 7));
      } else {
        const envelope = () => {
          g.moveTo(226, 455); g.bezierCurveTo(170, 390, 30, 330, 30, 215); g.bezierCurveTo(30, 90, 130, 14, 256, 14);
          g.bezierCurveTo(382, 14, 482, 90, 482, 215); g.bezierCurveTo(482, 330, 342, 390, 286, 455);
        };
        g.save(); g.beginPath(); envelope(); g.closePath(); g.clip();
        const colors = ['#b8332b', '#f3e4c4', '#d9822b', '#f3e4c4', '#1f5f8b'];
        // gores: nested lens shapes give the round volume
        [226, 188, 140, 88, 34].forEach((w, i) => shape(colors[i], () => g.ellipse(256, 232, w, 236, 0, 0, 7)));
        g.strokeStyle = 'rgba(60,30,20,0.35)'; g.lineWidth = 2;
        [188, 140, 88, 34].forEach(w => { g.beginPath(); g.ellipse(256, 232, w, 236, 0, 0, 7); g.stroke(); });
        const light = g.createRadialGradient(175, 130, 20, 256, 225, 270);
        light.addColorStop(0, 'rgba(255,248,230,0.45)'); light.addColorStop(0.45, 'rgba(255,255,255,0)'); light.addColorStop(1, 'rgba(20,10,40,0.55)');
        g.fillStyle = light; g.fillRect(0, 0, 512, 470);
        g.restore();
        g.strokeStyle = '#3b2a1c'; g.lineWidth = 3;
        for (const [x1, x2] of [[228, 222], [244, 240], [268, 272], [284, 290]]) { g.beginPath(); g.moveTo(x1, 455); g.lineTo(x2, 560); g.stroke(); }
        shape('#ffb347', () => g.ellipse(256, 500, 9, 18, 0, 0, 7));
        shape(grad(215, 0, 297, 0, ['#a8743c', '#7a4f26', '#4a2e15']), poly([[214, 556], [298, 556], [286, 622], [226, 622]]));
        g.fillStyle = '#3b2412'; g.fillRect(208, 550, 96, 12);
        for (let y = 572; y < 618; y += 11) g.fillRect(224, y, 64, 2);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return (skyTex[key] = tex);
    }

    function heliFrame(f, dir) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      if (dir < 0) { g.translate(512, 0); g.scale(-1, 1); }
      const fill = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
      const line = (col, w, x1, y1, x2, y2) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      const oval = (col, x, y, rx, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
      const body = g.createLinearGradient(0, 80, 0, 190);
      body.addColorStop(0, '#e2e8f0'); body.addColorStop(0.45, '#b91c1c'); body.addColorStop(1, '#450a0a');
      fill(body, [[60, 120], [260, 112], [260, 148], [62, 132]]);           // tail boom
      fill('#991b1b', [[52, 130], [34, 66], [62, 66], [96, 122]]);          // fin
      g.fillStyle = body; g.beginPath(); g.moveTo(222, 112); g.bezierCurveTo(250, 76, 380, 74, 430, 120); g.bezierCurveTo(466, 154, 420, 186, 360, 186); g.lineTo(270, 184); g.bezierCurveTo(226, 176, 210, 140, 222, 112); g.fill();
      const glass = g.createLinearGradient(330, 90, 440, 160);
      glass.addColorStop(0, '#e0f2fe'); glass.addColorStop(0.5, '#38bdf8'); glass.addColorStop(1, '#0c4a6e');
      g.fillStyle = glass; g.beginPath(); g.moveTo(352, 94); g.bezierCurveTo(398, 98, 440, 124, 444, 148); g.lineTo(366, 146); g.closePath(); g.fill();
      fill('#0c4a6e', [[296, 104], [340, 101], [344, 140], [298, 140]]);
      line('#f8fafc', 5, 232, 156, 436, 158);
      line('#1f2937', 7, 286, 182, 270, 212); line('#1f2937', 7, 378, 182, 394, 212); line('#111827', 9, 236, 214, 438, 212);
      line('#334155', 12, 318, 90, 318, 62);
      // spinning rotors: blur disc plus blades whose length changes per frame
      oval('rgba(30,41,59,0.16)', 318, 60, 186, 9);
      const reach = 186 * Math.abs(Math.cos(f * Math.PI / 4 + 0.2));
      line('#1f2937', 6, 318 - reach, 60, 318 + reach, 60);
      line('rgba(31,41,55,0.45)', 4, 318 - (186 - reach * 0.6), 64, 318 + (186 - reach * 0.6), 56);
      oval('rgba(30,41,59,0.18)', 48, 90, 34, 34);
      const an = f * Math.PI / 4;
      line('#1f2937', 5, 48 - Math.cos(an) * 34, 90 - Math.sin(an) * 34, 48 + Math.cos(an) * 34, 90 + Math.sin(an) * 34);
      if (f < 2) { oval('rgba(255,60,60,0.35)', 300, 190, 14, 14); oval('#ff5252', 300, 190, 6, 6); }
      else oval('#ffffff', 40, 64, 6, 6);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    // ---------- UFO: metal saucer, glass dome, chasing lights and a tractor beam ----------
    function glowTexture() {
      if (!skyTex.glow) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        skyTex.glow = new THREE.CanvasTexture(c);
      }
      return skyTex.glow;
    }

    function buildUfo(g, parts) {
      const hull = document.createElement('canvas'); hull.width = 1024; hull.height = 256;
      const h = hull.getContext('2d');
      h.fillStyle = '#aab4c3'; h.fillRect(0, 0, 1024, 256);
      for (let i = 0; i < 260; i++) { h.fillStyle = 'rgba(' + (i % 2 ? '255,255,255' : '20,30,50') + ',0.09)'; h.fillRect(Math.random() * 1024, Math.floor(Math.random() * 6) * 43, 20 + Math.random() * 70, 43); }
      h.fillStyle = 'rgba(30,41,59,0.65)';
      for (let x = 0; x < 1024; x += 64) h.fillRect(x, 0, 3, 256);
      for (const y of [40, 92, 128, 170, 216]) h.fillRect(0, y, 1024, 3);
      const tex = new THREE.CanvasTexture(hull); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
      const put = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y || 0; g.add(m); return m; };
      const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 64);
      put(lathe([[0.01, -1.5], [2.2, -1.45], [3.4, -1.05], [6.2, -0.55], [7.6, -0.12], [7.7, 0.12], [6.3, 0.55], [4, 1.1], [2.7, 1.45]]),
        new THREE.MeshStandardMaterial({ map: tex, metalness: 0.65, roughness: 0.28, emissive: 0x2a3550, side: THREE.DoubleSide }));
      const dome = put(new THREE.SphereGeometry(2.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x7ee7ff, emissive: 0x1d8fb0, metalness: 0.3, roughness: 0.08, transparent: true, opacity: 0.82 }), 1.35);
      dome.scale.y = 0.9;
      for (const [r, y] of [[7.66, 0], [2.75, 1.4], [2.3, -1.44]]) put(new THREE.TorusGeometry(r, 0.13, 8, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2, emissive: 0x334155 }), y);
      put(new THREE.CircleGeometry(2.1, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbdfcff, fog: false }), -1.52);
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * Math.PI * 2;
        const lamp = put(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ fog: false }));
        lamp.position.set(Math.cos(a) * 7.05, -0.42, Math.sin(a) * 7.05);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
        halo.position.copy(lamp.position); g.add(halo);
        parts.push({ lamp, halo });
      }
      const beam = put(new THREE.CylinderGeometry(1.7, 5.4, 1, 48, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uA: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT, uA; varying vec2 vUv; void main(){ float rings = 0.75 + 0.25 * sin(vUv.y * 34.0 + uT * 9.0); float rays = 0.8 + 0.2 * sin(vUv.x * 120.0 + sin(uT * 2.0) * 6.0); gl_FragColor = vec4(vec3(0.45, 0.95, 1.0), uA * (0.08 + 0.3 * vUv.y * vUv.y) * rings * rays); }'
      }), -1.5);
      const spot = put(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x67e8f9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      sky_ufo = { beam, spot };
    }

    let sky_ufo = null;
    // Comes in from far ahead, hovers low in front of the car, then sweeps over the player's head
    function flyUfo() {
      const t = sky.t, arrive = ss(0, 3, t), leave = ss(9.5, 13, t);
      const ahead = 220 - 176 * arrive - 90 * leave;
      const z = state.z - ahead, road = terrain.getRoadHeight(z);
      const y = 55 - 42 * arrive + Math.sin(t * 2.1) * 0.7 + 14 * leave;
      sky.g.position.set(terrain.getRoadCurveX(z) + state.x * 0.5 + Math.sin(t * 0.9) * 5 * (1 - leave), road + y, z);
      sky.g.rotation.set(Math.sin(t * 1.7) * 0.05, t * 0.7, Math.cos(t * 1.3) * 0.07);
      sky.parts.forEach((p, i) => {
        const on = Math.max(0, Math.sin(t * 9 - i * 1.05));
        p.lamp.material.color.setHSL((i % 3) * 0.33 + 0.02, 1, 0.35 + 0.55 * on);
        p.halo.material.color.copy(p.lamp.material.color);
        p.halo.scale.setScalar(0.8 + 2.6 * on);
      });
      const power = ss(2.4, 3.4, t) * (1 - ss(9, 10, t));
      const { beam, spot } = sky_ufo;
      beam.material.uniforms.uT.value = t;
      beam.material.uniforms.uA.value = power;
      beam.scale.y = Math.max(0.1, y - 1.5);
      spot.position.y = 0.12 - y;
      spot.material.opacity = 0.75 * power;
    }

    const views = {};
    function panorama(biome) {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
      const g = c.getContext('2d'), R = (a, b) => a + Math.random() * (b - a);
      const ridge = (col, base, lo, hi, step, flatTop) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, 256);
        for (let x = 0; x <= 2048; x += step) { const y = base - R(lo, hi); g.lineTo(x, y); g.lineTo(x + step * flatTop, y); }
        g.lineTo(2048, 256); g.fill();
      };
      const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      if (biome === 'desert') { ridge('#c98e76', 232, 20, 130, 170, 0.55); ridge('#b56d4c', 248, 8, 80, 130, 0.6); ridge('#d59a62', 256, 6, 30, 90, 0.2); }
      if (biome === 'coast') {
        ridge('#8fb3c9', 236, 0, 60, 160, 0.2); rect('#2b86a8', 0, 226, 2048, 30);
        for (let i = 0; i < 260; i++) rect('rgba(255,255,255,0.45)', R(0, 2048), R(228, 254), R(4, 20), 1);
        g.fillStyle = '#4f7f6a'; for (const x of [260, 900, 1600]) { g.beginPath(); g.ellipse(x, 228, R(90, 190), R(25, 55), 0, Math.PI, 0); g.fill(); }
      }
      if (biome === 'port') {
        for (let x = 0; x < 2048; x += R(20, 60)) rect('#8393a8', x, 256 - R(20, 60), R(18, 50), 80);
        for (let x = 60; x < 2048; x += R(150, 290)) { const h = R(110, 170); rect('#4f6180', x, 256 - h, 7, h); rect('#4f6180', x + 50, 256 - h, 7, h); rect('#4f6180', x - 40, 256 - h, 150, 9); rect('#4f6180', x + 25, 232 - h, 5, 26); rect('#4f6180', x - 22, 256 - h, 2, 46); }
        for (let x = 140; x < 2048; x += 520) { rect('#37465f', x, 222, 230, 34); rect('#cbd5e1', x + 170, 190, 40, 32); }
      }
      if (biome === 'neon') for (const [col, top] of [['#2a1550', 190], ['#140a2c', 140]]) for (let x = 0; x < 2048; x += R(30, 70)) {
        const w = R(26, 60), h = R(40, top); rect(col, x, 256 - h, w, h); rect(['#ff2bd6', '#22d3ee', '#a78bfa'][Math.floor(R(0, 3))], x, 256 - h, w, 3);
        for (let i = 0; i < 26; i++) rect(Math.random() < 0.5 ? '#fde68a' : '#67e8f9', x + R(2, w - 5), 256 - R(4, h), 3, 3);
      }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1100, 137).translate(0, 68, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
      scene.add(m);
      return m;
    }

    function updateViews(dt) {
      const night = state.night || 0, fx = window.CityDrive.biomeFx;
      if (['port', 'desert', 'neon', 'coast'].includes(state.currentBiome) && !views[state.currentBiome]) views[state.currentBiome] = panorama(state.currentBiome);
      for (const [biome, m] of Object.entries(views)) {
        const want = biome === state.currentBiome ? 1 : 0;
        m.material.opacity = m.visible ? m.material.opacity + (want - m.material.opacity) * Math.min(1, dt * 1.5) : want * 0.02;
        m.visible = want > 0 || m.material.opacity > 0.02;
        m.material.color.setScalar(biome === 'neon' ? 1 : 1 - 0.82 * night);
        m.position.set(terrain.getRoadCurveX(state.z) + state.x, terrain.getRoadHeight(state.z) - 6, state.z - 430);
      }
      if (fx) {
        for (const mat of fx.cards) mat.color.setScalar(1 - 0.75 * night);
        if (fx.water) { fx.water.offset.y += dt * 0.05; fx.water.offset.x = Math.sin(performance.now() * 0.0004) * 0.03; }
      }
    }

    function updateSky(dt) {
      if (!sky) {
        skyTimer -= dt;
        const list = SKY[state.currentBiome];
        if (skyTimer > 0 || !list) return;
        const pool = state.night > 0.2 ? list.filter(k => k !== 'balloon' && k !== 'plane') : list;
        const kind = Math.random() < 0.14 ? 'ufo' : state.night > 0.6 && Math.random() < 0.65 ? 'star' : pool[Math.floor(Math.random() * pool.length)];
        if (!kind) return;
        const g = new THREE.Group(), dir = Math.random() < 0.5 ? 1 : -1, parts = [];
        const mat = c => new THREE.MeshBasicMaterial({ color: c, fog: false, transparent: true });
        const add = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); g.add(m); return m; };
        const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
        let life = 14, vx = 16 * dir, vy = 0, y = 50 + Math.random() * 20;
        const sprite = (name, d) => {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: skyTexture(name, d), transparent: true, depthWrite: false, fog: false }));
          g.add(sp); return sp;
        };
        if (kind === 'ufo') {
          buildUfo(g, parts); life = 13; vx = 0;
        } else if (kind === 'heli') {
          const sp = sprite('heli0', dir); sp.scale.set(30, 15, 1);
          parts.push(sp); vx = 15 * dir;
        } else if (kind === 'plane') {
          const sp = sprite('plane', dir); sp.scale.set(64, 16, 1);
          y += 22; vx = 17 * dir; life = 18;
        } else if (kind === 'birds') {
          for (let i = 0; i < 9; i++) {
            const row = Math.ceil(i / 2), x = -row * 3 * dir, z = (i % 2 ? 1 : -1) * row * 2;
            for (const w of [-1, 1]) {
              const geo = B(0.5, 0.15, 1.5).translate(0, 0, w * 0.75);
              parts.push(add(geo, 0x1f2937, x, 0, z)); parts[parts.length - 1].userData.w = w;
            }
          }
          y -= 20; vx = 11 * dir;
        } else if (kind === 'balloon') {
          sprite('balloon', 1).scale.set(14, 17.5, 1);
          y += 6; vx = 3 * dir; vy = 0.5; life = 30;
        } else {
          const tail = add(B(26, 0.35, 0.35), 0xfff7d6, -13 * dir, 6.5, 0);
          tail.rotation.z = -0.46 * dir; add(B(1.4, 1.4, 1.4), 0xffffff, 0, 0, 0);
          y += 45; vx = 130 * dir; vy = -65; life = 1.4;
        }
        g.scale.setScalar(kind === 'ufo' ? 1 : kind === 'star' || kind === 'plane' || kind === 'heli' ? 1.2 : 1.9);
        if (kind === 'birds' || kind === 'balloon' || kind === 'heli') y -= 14;
        sky = { g, parts, kind, vx, vy, life, t: 0, x: -vx * life / 2, y };
        scene.add(g);
      }
      sky.t += dt;
      sky.g.position.set(state.x + sky.x + sky.vx * sky.t, sky.y + sky.vy * sky.t, state.z - 230);
      if (sky.kind === 'heli') {
        sky.parts[0].material.map = skyTexture('heli' + (Math.floor(sky.t * 24) % 4), sky.vx > 0 ? 1 : -1);
        sky.parts[0].material.color.setScalar(1 - 0.55 * (state.night || 0));
        sky.g.position.y += Math.sin(sky.t * 2.2) * 0.6;
      }
      if (sky.kind === 'ufo') flyUfo();
      if (sky.kind === 'birds') for (const p of sky.parts) p.rotation.x = p.userData.w * Math.sin(sky.t * 9) * 0.6;
      const fade = Math.min(1, sky.t * 3, (sky.life - sky.t) * 3);
      if (sky.kind !== 'ufo') sky.g.children.forEach(m => { m.material.opacity = Math.max(0, fade); });
      // no sky inside the tunnel
      sky.g.visible = state.currentBiome !== 'tunnel';
      if (sky.t > sky.life || ((sky.kind === 'balloon' || sky.kind === 'plane') && state.night > 0.2)) clearSky();
    }

    function clearSky() {
      if (sky) {
        scene.remove(sky.g);
        sky.g.children.forEach(m => { if (!m.isSprite) m.geometry.dispose(); m.material.dispose(); });
      }
      sky = null;
      skyTimer = 8 + Math.random() * 14;
    }

    function update(dt) {
      updateSky(dt);
      updateViews(dt);
      updateFork();
      const biome = state.currentBiome;
      const seg = terrain.getBiomeAtZ(state.z);
      if (seg !== 'broken_bridge' && -state.z > 200) {
        let start = state.z, end = state.z;
        while (start < 0 && terrain.getBiomeAtZ(start + 21) === seg) start += 21;
        while (end > state.z - 2500 && terrain.getBiomeAtZ(end - 21) === seg) end -= 21;
        const progress = (start - state.z) / Math.max(1, start - end);
        for (let i = BEATS.length - 1; i >= 0; i--) {
          if (progress < BEATS[i][0]) continue;
          const key = Math.round(start / 42) + ':' + i;
          if (progress < 0.86 && !(fork && -state.z > fork.a - 150 && -state.z < fork.b) && !fired.has(key) && runBeat(seg, BEATS[i][1])) fired.add(key);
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
              state.speed *= 0.65;
              if (callbacks.onDamage) callbacks.onDamage(18, 0.72);
            }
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

  window.CityDrive.roadEvents = { createRoadEventSystem };
})();
