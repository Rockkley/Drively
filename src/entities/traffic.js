import { THREE } from '../engine/three.js';
import { CONFIG as C } from '../core/config.js';
import { lod as lodLib } from '../graphics/lod.js';
import { terrain } from '../world/terrain.js';
import { textures } from '../core/textures.js';

function createTrafficSystem(scene, sharedTex, state, callbacks) {
  const trafficPool = [];
  const trafficHeadMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const trafficTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const headHaloMat = new THREE.SpriteMaterial({
    map: sharedTex.haloTex, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const tailGlowMat = new THREE.SpriteMaterial({
    map: sharedTex.redHaloTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: sharedTex.shadowTex, transparent: true, opacity: 0.56, depthWrite: false
  });
  const twGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
  twGeo.rotateZ(Math.PI / 2);

  const sharedMats = new Set([
    sharedTex.glassMat, sharedTex.trimMat, sharedTex.tireMat, sharedTex.rimMat,
    trafficHeadMat, trafficTailMat, headHaloMat, tailGlowMat, shadowMat, sharedTex.headlightPoolMat
  ]);

  // Finished cars wait here and are reused instead of being rebuilt
  const spare = { sedan: [], suv: [], van: [], truck: [] };
  const SPARE_PER_TYPE = 8;
  const pickColor = type => type === 'truck' ? (Math.random() > 0.5 ? 0xe2e8f0 : 0x3b82f6)
    : C.TRAFFIC_COLORS[Math.floor(Math.random() * C.TRAFFIC_COLORS.length)];

  function takeTrafficCar(type) {
    const car = spare[type].pop();
    if (!car) {
      const fresh = createTrafficMesh(type, false);
      fresh.initial = { ...fresh };
      return fresh;
    }
    // Drop everything gameplay added during the previous life
    const { initial } = car;
    for (const key of Object.keys(car)) delete car[key];
    Object.assign(car, initial, { initial, laneChangeTimer: 4 + Math.random() * 6 });
    car.paint.color.setHex(pickColor(type));
    car.mesh.rotation.set(0, 0, 0);
    car.mesh.visible = true;
    return car;
  }

  function createTrafficMesh(type, isPolice) {
    const g = new THREE.Group();
    const isTruck = type === 'truck';
    const isVan = type === 'van';
    const isSuv = type === 'suv';
    const w = isTruck ? 2.45 : isVan ? 2.18 : 1.98;
    const h = isTruck ? 2.55 : isVan ? 1.85 : isSuv ? 1.48 : 1.15;
    const len = isTruck ? 7.6 : isVan ? 5.1 : isSuv ? 4.75 : 4.35;
    const color = isPolice ? 0xf8fafc : pickColor(type);
    const paint = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.20,
      metalness: 0.72,
      normalMap: sharedTex.carFlakeNormalTex || null,
      normalScale: new THREE.Vector2(0.24, 0.24),
      envMapIntensity: 2.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08
    });
    if (textures.attachAtmosphereRim) textures.attachAtmosphereRim(paint);

    // Detailed LOD 0 group
    const hi = new THREE.Group();
    if (isTruck) {
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(w, h, len * 0.72), paint);
      cargo.position.set(0, h * 0.5 + 0.45, len * 0.14);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.65, len * 0.26), sharedTex.trimMat);
      cab.position.set(0, 1.25, -len * 0.36);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.58, 0.1), sharedTex.glassMat);
      glass.position.set(0, 1.62, -len * 0.49);
      hi.add(cargo, cab, glass);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.46, len), paint);
      body.position.set(0, 0.50, 0);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(w * 1.01, 0.18, 0.2), sharedTex.trimMat);
      bumperF.position.set(0, 0.35, -len * 0.5);
      const bumperR = bumperF.clone();
      bumperR.position.z = len * 0.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, h * 0.45, len * (isVan ? 0.80 : isSuv ? 0.64 : 0.48)), paint);
      top.position.set(0, 0.48 + h * 0.42, isVan ? 0.12 : 0.20);
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.32, len * (isVan ? 0.68 : 0.42)), sharedTex.glassMat);
      win.position.set(0, 0.48 + h * 0.44, isVan ? 0.12 : 0.20);
      hi.add(body, bumperF, bumperR, top, win);

      // Side mirrors on passenger vehicles
      [-1, 1].forEach(s => {
        const mr = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.14), paint);
        mr.position.set(s * (w * 0.52), 0.88, -len * 0.14);
        hi.add(mr);
      });
    }

    // Low-poly LOD 1 box for far distance
    const lo = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.88, len), paint);
    lo.position.set(0, h * 0.44 + 0.3, 0);

    g.add(lodLib.createCarLOD(hi, lo, 90));

    // Police lightbar
    let sirenL = null, sirenR = null;
    if (isPolice) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 0.26), sharedTex.trimMat);
      bar.position.set(0, h + 0.12, 0.1);
      sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.22), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
      sirenL.position.set(-0.42, h + 0.16, 0.1);
      sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.22), new THREE.MeshBasicMaterial({ color: 0x0080ff }));
      sirenR.position.set(0.42, h + 0.16, 0.1);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.99, 0.28, len * 0.9), new THREE.MeshBasicMaterial({ color: 0x1e3a8a }));
      stripe.position.set(0, 0.65, 0);
      g.add(bar, sirenL, sirenR, stripe);
    }

    const blinkLMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.0 });
    const blinkRMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.0 });
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.1), blinkLMat);
    bl.position.set(-w * 0.45, 0.68, len * 0.5 + 0.02);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.1), blinkRMat);
    br.position.set(w * 0.45, 0.68, len * 0.5 + 0.02);
    g.add(bl, br);

    [-w * 0.34, w * 0.34].forEach(lx => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), trafficHeadMat);
      hl.position.set(lx, 0.68, -len * 0.5 - 0.01);
      const halo = new THREE.Sprite(headHaloMat);
      halo.position.set(lx, 0.68, -len * 0.5 - 0.18);
      halo.scale.set(2.2, 1.4, 1);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), trafficTailMat);
      tl.position.set(lx, 0.68, len * 0.5 + 0.01);
      const th = new THREE.Sprite(tailGlowMat);
      th.position.set(lx, 0.68, len * 0.5 + 0.14);
      th.scale.set(1.3, 0.75, 1);
      g.add(hl, halo, tl, th);
    });

    const wheels = [];
    [[-w * 0.48, -len * 0.32], [w * 0.48, -len * 0.32], [-w * 0.48, len * 0.32], [w * 0.48, len * 0.32]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(twGeo, sharedTex.tireMat);
      wheel.position.set(wx, 0.34, wz);
      g.add(wheel);
      wheels.push(wheel);
    });

    // Projected headlight illumination pool on the asphalt ahead of the car
    const hlPool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 13.5), sharedTex.headlightPoolMat);
    hlPool.rotation.x = -Math.PI / 2;
    hlPool.position.set(0, 0.06, -len * 0.5 - 6.2);
    g.add(hlPool);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.8, len + 0.9), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    g.add(sh);

    return {
      type, paint, mesh: g, w, len, lane: 0, targetLane: 0, laneChangeTimer: 4 + Math.random() * 6,
      speed: 15, nearMissed: false, overtaken: false, oncoming: false, prevDz: 0,
      blinkLMat, blinkRMat, wheels, isPolice, sirenL, sirenR, sirenPhase: 0
    };
  }

  function removeTrafficCar(car) {
    if (!car || !car.mesh) return;
    scene.remove(car.mesh);
    if (!car.isPolice && car.initial && spare[car.type].length < SPARE_PER_TYPE) {
      spare[car.type].push(car);
      return;
    }
    const geoms = new Set();
    const mats = new Set();
    car.mesh.traverse(obj => {
      if (obj.geometry && obj.geometry !== twGeo) geoms.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => mats.add(m));
        else mats.add(obj.material);
      }
    });
    geoms.forEach(geo => geo.dispose());
    mats.forEach(m => { if (!sharedMats.has(m)) m.dispose(); });
  }

  function targetCount() {
    return Math.round((state.trafficDensity / 100) * 26);
  }

  function spawnCar(zPos, forcedLane = null) {
    const r = Math.random();
    const type = r > 0.86 ? 'truck' : r > 0.72 ? 'van' : r > 0.48 ? 'suv' : 'sedan';
    const lane = forcedLane !== null ? forcedLane : Math.floor(Math.random() * 4);
    const car = takeTrafficCar(type);
    car.lane = lane; car.targetLane = lane; car.oncoming = lane < 2;
    car.speed = car.oncoming ? (16 + Math.random() * 11) : (12 + Math.random() * 10);
    car.localX = C.LANE_X[lane];
    const spCx = terrain.getRoadCurveX ? terrain.getRoadCurveX(zPos) : 0;
    const spCa = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(zPos) : 0;
    car.mesh.position.set(spCx + car.localX, terrain.getRoadHeight(zPos), zPos);
    car.mesh.rotation.y = (car.oncoming ? Math.PI : 0) + spCa;
    car.prevDz = zPos - state.z;
    scene.add(car.mesh);
    trafficPool.push(car);
  }

  function spawnPoliceCar() {
    const car = createTrafficMesh('sedan', true);
    car.isPolice = true;
    car.lane = Math.max(0, Math.min(3, Math.floor((state.x + 10) / 5)));
    car.targetLane = car.lane;
    car.oncoming = false;
    car.speed = Math.max(state.speed * 0.92, 25);
    const zPos = state.z + 25;
    car.localX = state.x;
    car.mesh.position.set((terrain.getRoadCurveX ? terrain.getRoadCurveX(zPos) : 0) + car.localX, terrain.getRoadHeight(zPos), zPos);
    scene.add(car.mesh);
    trafficPool.push(car);
    return car;
  }

  function trimToDensity() {
    const t = targetCount();
    const normal = trafficPool.filter(c => !c.isPolice);
    normal.sort((a, b) => Math.abs(b.mesh.position.z - state.z) - Math.abs(a.mesh.position.z - state.z));
    while (normal.length > t) {
      const c = normal.shift();
      const idx = trafficPool.indexOf(c);
      if (idx >= 0) trafficPool.splice(idx, 1);
      removeTrafficCar(c);
    }
    if (state.trafficDensity === 0) {
      while (trafficPool.length > 0) removeTrafficCar(trafficPool.pop());
      state.policeActive = false;
      state.policeTimer = 0;
    }
  }

  function reset() {
    while (trafficPool.length > 0) removeTrafficCar(trafficPool.pop());
    const count = targetCount();
    for (let i = 0; i < count; i++) {
      spawnCar(-52 - Math.floor(i / 4) * 38 - Math.random() * 7, i % 4);
    }
    state.trafficSpawnTimer = 0.45;
  }

  function update(dt) {
    if (state.slowMoTimer > 0) {
      state.slowMoTimer -= dt * 4;
      state.timeScale = state.slowMoTimer > 0 ? 0.35 : 1;
    } else {
      state.timeScale = 1;
    }

    for (let i = trafficPool.length - 1; i >= 0; i--) {
      const c = trafficPool[i];

      if (c.isPolice && state.policeActive) {
        if (c.localX === undefined) c.localX = state.x;
        const dx = state.x - c.localX;
        c.localX += Math.max(-0.15, Math.min(0.15, dx * 6 * dt));
        const dz = (state.z + 12) - c.mesh.position.z;
        c.mesh.position.z += dz * dt * 1.2;
        const pz = c.mesh.position.z;
        c.mesh.position.x = (terrain.getRoadCurveX ? terrain.getRoadCurveX(pz) : 0) + c.localX;
        c.mesh.position.y = terrain.getRoadHeight(pz);
        c.mesh.rotation.x = Math.atan(terrain.getRoadSlope(pz));
        c.mesh.rotation.y = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(pz) : 0;
        c.sirenPhase += dt * 8;
        if (c.sirenL && c.sirenR) {
          const p = Math.sin(c.sirenPhase) * 0.5 + 0.5;
          c.sirenL.material.color.setHex(p > 0.5 ? 0xff0000 : 0x660000);
          c.sirenR.material.color.setHex(p > 0.5 ? 0x001166 : 0x0080ff);
        }
        if (Math.abs(pz - state.z) < 3.2 && Math.abs(c.localX - state.x) < 1.8) {
          if (state.invulnTimer <= 0) callbacks.onDamage(30, 0.72);
        }
        continue;
      }

      // Move & align to road elevation + slope
      c.mesh.position.z += (c.oncoming ? c.speed : -c.speed) * dt;
      const cz = c.mesh.position.z;
      const cCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(cz) : 0;
      const cCurveAng = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(cz) : 0;
      c.mesh.position.x = cCurveX + c.localX;
      c.mesh.position.y = terrain.getRoadHeight(cz);
      const pitch = Math.atan(terrain.getRoadSlope(cz));
      c.mesh.rotation.x = c.oncoming ? -pitch : pitch;
      c.mesh.rotation.y = (c.oncoming ? Math.PI : 0) + cCurveAng;

      // Spin traffic wheels forward
      const spinDelta = -(c.speed * dt) / 0.34;
      for (let w = 0; w < c.wheels.length; w++) c.wheels[w].rotation.x += spinDelta;

      // Lane changes within own direction pair
      c.laneChangeTimer -= dt;
      if (c.laneChangeTimer <= 0 && !c.isPolice) {
        c.laneChangeTimer = 4.5 + Math.random() * 8;
        if (Math.random() < 0.28) {
          const laneMin = c.oncoming ? 0 : 2;
          const newLane = c.lane === laneMin ? laneMin + 1 : laneMin;
          const safeGap = trafficPool.every(other => other === c || other.isPolice ||
            (other.targetLane !== newLane && other.lane !== newLane) ||
            Math.abs(other.mesh.position.z - cz) > 23);
          if (safeGap) c.targetLane = newLane;
        }
      }

      const dx = C.LANE_X[c.targetLane] - c.localX;
      if (Math.abs(dx) < 0.05) {
        c.lane = c.targetLane;
        c.blinkLMat.opacity = 0;
        c.blinkRMat.opacity = 0;
      } else {
        c.localX += Math.sign(dx) * Math.min(Math.abs(dx), dt * 4);
        c.mesh.position.x = cCurveX + c.localX;
        const bl = Math.sin(performance.now() * 0.01) > 0 ? 1 : 0.2;
        c.blinkLMat.opacity = c.targetLane < c.lane ? bl : 0;
        c.blinkRMat.opacity = c.targetLane > c.lane ? bl : 0;
      }

      // Continuous (swept) collision check prevents high-speed tunneling; moto gets narrower hitbox
      const dz = cz - state.z;
      const dxp = c.localX - state.x;
      const isMoto = state.vehicleType === 'moto';
      const hitDist = c.len * 0.5 + (isMoto ? 1.15 : 2.0);
      const clearance = c.w * 0.5 + (isMoto ? 0.56 : 1.08);
      const sweptHit = (c.prevDz !== undefined) && ((c.prevDz < -hitDist && dz > hitDist) || (c.prevDz > hitDist && dz < -hitDist));
      const airborneClear = state.airY > 2.2;

      if (!airborneClear && (Math.abs(dz) < hitDist || sweptHit) && Math.abs(dxp) < clearance) {
        if (state.invulnTimer <= 0) {
          callbacks.onDamage(22, 0.85);
          state.speed *= 0.55;
          state.vx += Math.sign(dxp || 1) * 8;
          c.mesh.position.z += 3;
        }
      } else if (!c.nearMissed && Math.abs(dz) < Math.min(4.8, c.len * 0.5 + 1.4) &&
        Math.abs(dxp) >= clearance + 0.12 && Math.abs(dxp) < clearance + 1.05) {
        if (state.speed > 15) {
          c.nearMissed = true;
          callbacks.onNearMiss(c.oncoming);
        }
      }

      if (!c.isPolice && c.prevDz < 0 && dz >= 0 && state.speed > 12 && Math.abs(dxp) < 11.5) {
        const relSpd = c.oncoming ? (state.speed + c.speed) : Math.abs(state.speed - c.speed);
        if (relSpd > 8 && callbacks.onDopplerPass) {
          callbacks.onDopplerPass(relSpd, Math.max(-1, Math.min(1, dxp / 9.5)), c.oncoming);
        }
      }

      if (!c.oncoming && !c.isPolice && !c.overtaken && c.prevDz < 0 && dz >= 0 && state.speed > c.speed + 5) {
        c.overtaken = true;
        callbacks.onOvertake(state.speed - c.speed, Math.abs(dxp) > clearance + 0.1);
      }
      c.prevDz = dz;

      if (cz > state.z + 60) {
        trafficPool.splice(i, 1);
        removeTrafficCar(c);
      }
    }

    // Maintain target traffic density
    state.trafficSpawnTimer = Math.max(0, state.trafficSpawnTimer - dt);
    const normalCount = trafficPool.reduce((n, car) => n + (car.isPolice ? 0 : 1), 0);
    if (normalCount < targetCount() && state.trafficSpawnTimer <= 0) {
      const counts = [0, 0, 0, 0];
      trafficPool.forEach(car => { if (!car.isPolice) counts[car.targetLane]++; });
      const minC = Math.min(...counts);
      const lanes = [0, 1, 2, 3].filter(l => counts[l] === minC);
      spawnCar(state.z - 170 - Math.random() * 90, lanes[Math.floor(Math.random() * lanes.length)]);
      state.trafficSpawnTimer = Math.max(0.18, 0.82 - state.trafficDensity * 0.0055);
    }
  }

  reset();
  return {
    pool: trafficPool,
    headHaloMat,
    shadowMat,
    reset,
    update,
    trimToDensity,
    spawnPoliceCar,
    targetCount,
    removeTrafficCar
  };
}

export const traffic = { createTrafficSystem };
