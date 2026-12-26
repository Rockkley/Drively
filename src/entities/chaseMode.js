window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const terrain = window.CityDrive.terrain;

  const WEAPON_NAMES = ['Пистолет', 'Автомат', 'Ракеты'];
  const WEAPON_ICONS = ['🔫', '💥', '🚀'];

  function createChaseSystem(scene, sharedTex, state, callbacks) {
    let activeUnit = null; // In 'escape': the pursuing cop. In 'cop': the fleeing suspect.
    const projectiles = [];
    const traps = []; // Oil slicks & spike strips dropped by player in 'escape' mode
    const pickups = []; // Tactical pickups (oil, spikes, weapons)
    let shootTimer = 0;
    let pickupSpawnTimer = 4.5;
    let weaponUpgradeTimer = 18;
    let sirenTimer = 0;
    let flashPhase = 0;

    // Shared materials
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const rocketMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const rocketGlowMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    const oilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.88, depthWrite: false });
    const oilRimMat = new THREE.MeshBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.42, depthWrite: false });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });
    const spikeBaseMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const tracerGeo = new THREE.BoxGeometry(0.14, 0.14, 1.35);
    const rocketGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.25, 6);
    rocketGeo.rotateX(Math.PI / 2);
    const oilGeo = new THREE.CircleGeometry(1.9, 14);
    oilGeo.rotateX(-Math.PI / 2);
    const spikeBaseGeo = new THREE.BoxGeometry(3.4, 0.1, 0.55);
    const spikeConeGeo = new THREE.ConeGeometry(0.12, 0.45, 5);
    const pickupGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);

    function buildUnitMesh(isCop) {
      const g = new THREE.Group();
      const bodyColor = isCop ? 0xf8fafc : 0xf97316;
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.22, metalness: 0.72 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.54, 4.45), bodyMat);
      body.position.y = 0.56;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.48, 2.2), bodyMat);
      cab.position.set(0, 1.02, 0.18);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.34, 1.8), sharedTex.glassMat);
      glass.position.set(0, 1.04, 0.18);
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.2, 0.25), sharedTex.trimMat);
      bumper.position.set(0, 0.36, -2.25);
      g.add(body, cab, glass, bumper);

      let sirenL = null, sirenR = null;
      if (isCop) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.26, 4.1), new THREE.MeshBasicMaterial({ color: 0x1d4ed8 }));
        stripe.position.y = 0.58;
        sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.24), new THREE.MeshBasicMaterial({ color: 0xff1e1e }));
        sirenL.position.set(-0.44, 1.38, 0.12);
        sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.24), new THREE.MeshBasicMaterial({ color: 0x1e90ff }));
        sirenR.position.set(0.44, 1.38, 0.12);
        g.add(stripe, sirenL, sirenR);
      } else {
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.45), sharedTex.trimMat);
        spoiler.position.set(0, 1.08, 2.02);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 4.46), new THREE.MeshBasicMaterial({ color: 0x111827 }));
        stripe.position.y = 0.58;
        g.add(spoiler, stripe);
      }

      // Wheels
      const wGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 10);
      wGeo.rotateZ(Math.PI / 2);
      const wheels = [];
      [[-1.0, -1.42], [1.0, -1.42], [-1.0, 1.42], [1.0, 1.42]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wGeo, sharedTex.tireMat);
        w.position.set(wx, 0.35, wz);
        g.add(w);
        wheels.push(w);
      });

      return { mesh: g, sirenL, sirenR, wheels };
    }

    function clearAll() {
      if (activeUnit) {
        scene.remove(activeUnit.mesh);
        activeUnit = null;
      }
      while (projectiles.length > 0) scene.remove(projectiles.pop().mesh);
      while (traps.length > 0) scene.remove(traps.pop().mesh);
      while (pickups.length > 0) scene.remove(pickups.pop().mesh);
    }

    function reset() {
      clearAll();
      shootTimer = 1.6;
      pickupSpawnTimer = 3.5;
      weaponUpgradeTimer = 18;
      sirenTimer = 0.5;
      state.chaseWeapon = 0; // 0: pistol, 1: auto, 2: rockets
      state.oilAmmo = state.gameMode === 'escape' ? 2 : 0;
      state.spikeAmmo = state.gameMode === 'escape' ? 1 : 0;
      state.crimeScore = 0;
      state.damagePenalty = 0;
      state.chaseScore = 0;
      state.suspectHp = 100;
      state.chaseTime = 0;

      if (state.gameMode === 'escape') {
        const built = buildUnitMesh(true);
        const startZ = state.z + 18;
        built.mesh.position.set(terrain.getRoadCurveX ? terrain.getRoadCurveX(startZ) : 0, terrain.getRoadHeight(startZ), startZ);
        scene.add(built.mesh);
        activeUnit = {
          ...built,
          isCop: true,
          localX: state.x,
          z: startZ,
          speed: 22,
          stunTimer: 0,
          slowTimer: 0,
          spinPhase: 0,
          hp: 100
        };
      } else if (state.gameMode === 'cop') {
        const built = buildUnitMesh(false);
        const startZ = state.z - 28;
        built.mesh.position.set(terrain.getRoadCurveX ? terrain.getRoadCurveX(startZ) : 0, terrain.getRoadHeight(startZ), startZ);
        scene.add(built.mesh);
        activeUnit = {
          ...built,
          isCop: false,
          localX: 2.5,
          targetLocalX: 2.5,
          laneTimer: 2.2,
          z: startZ,
          speed: 32,
          stunTimer: 0,
          slowTimer: 0,
          spinPhase: 0,
          hp: 100
        };
      }
      updateHudBadge();
    }

    function updateHudBadge() {
      const bar = document.getElementById('chase-hud-bar');
      if (!bar) return;
      if (state.gameMode === 'classic') {
        bar.classList.add('hidden');
        return;
      }
      bar.classList.remove('hidden');
      const titleEl = document.getElementById('chase-hud-title');
      const valEl = document.getElementById('chase-hud-val');
      const hpFill = document.getElementById('chase-hp-fill');
      const actBtn = document.getElementById('btn-chase-action');
      const actLbl = document.getElementById('chase-action-label');

      if (state.gameMode === 'escape') {
        titleEl.textContent = `🚨 ПОГОНЯ · Коп: ${WEAPON_ICONS[state.chaseWeapon]} ${WEAPON_NAMES[state.chaseWeapon]}`;
        valEl.textContent = `Уход: ${Math.floor(state.chaseScore)} · Крим: ${state.crimeScore}`;
        if (hpFill) hpFill.style.width = `${Math.max(0, Math.min(100, state.health))}%`;
        if (actBtn) {
          actBtn.classList.remove('hidden');
          const total = state.oilAmmo + state.spikeAmmo;
          actLbl.textContent = state.oilAmmo > 0 ? `🛢 МАСЛО (${state.oilAmmo})` : (state.spikeAmmo > 0 ? `🦔 ШИПЫ (${state.spikeAmmo})` : 'ПУСТО');
          actBtn.disabled = total <= 0;
        }
      } else {
        titleEl.textContent = `🚔 ЗА КОПА · ${WEAPON_ICONS[state.chaseWeapon]} ${WEAPON_NAMES[state.chaseWeapon]}`;
        valEl.textContent = `Поимка: ${Math.floor(state.chaseScore)} · Ущерб: ${state.damagePenalty}`;
        if (hpFill) hpFill.style.width = `${Math.max(0, Math.min(100, state.suspectHp))}%`;
        if (actBtn) {
          actBtn.classList.remove('hidden');
          actLbl.textContent = `${WEAPON_ICONS[state.chaseWeapon]} ОГОНЬ`;
          actBtn.disabled = false;
        }
      }
    }

    function fireProjectile(fromX, fromZ, dirZ, weaponTier, fromPlayer) {
      const isRocket = weaponTier >= 2;
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(isRocket ? rocketGeo : tracerGeo, isRocket ? rocketMat : tracerMat);
      g.add(mesh);
      if (isRocket) {
        const glow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), rocketGlowMat);
        glow.position.z = dirZ < 0 ? 0.65 : -0.65;
        g.add(glow);
      }
      const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(fromZ) : 0;
      g.position.set(cx + fromX, terrain.getRoadHeight(fromZ) + 0.88, fromZ);
      scene.add(g);

      projectiles.push({
        mesh: g,
        localX: fromX,
        z: fromZ,
        speed: isRocket ? 68 : 98,
        dirZ, // -1 forward, +1 backward
        damage: isRocket ? 26 : (weaponTier === 1 ? 7 : 11),
        isRocket,
        fromPlayer
      });
      if (callbacks.onShoot) callbacks.onShoot(isRocket);
    }

    function dropTrap(type) {
      const z = state.z + 3.1;
      const g = new THREE.Group();
      if (type === 'oil') {
        const puddle = new THREE.Mesh(oilGeo, oilMat);
        puddle.position.y = 0.06;
        const rim = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.9, 14), oilRimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.position.y = 0.065;
        g.add(puddle, rim);
      } else {
        const base = new THREE.Mesh(spikeBaseGeo, spikeBaseMat);
        base.position.y = 0.06;
        g.add(base);
        for (let i = -3; i <= 3; i++) {
          const sp = new THREE.Mesh(spikeConeGeo, spikeMat);
          sp.position.set(i * 0.48, 0.28, 0);
          g.add(sp);
        }
      }
      const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
      g.position.set(cx + state.x, terrain.getRoadHeight(z), z);
      scene.add(g);
      traps.push({ mesh: g, type, localX: state.x, z, triggered: false });
      if (callbacks.onToast) {
        callbacks.onToast(type === 'oil' ? '🛢 Масло сброшено!' : '🦔 Шипы на дороге!', 'warm');
      }
    }

    function triggerPlayerAction() {
      if (state.gameMode === 'escape') {
        if (state.oilAmmo > 0) {
          state.oilAmmo--;
          dropTrap('oil');
          updateHudBadge();
        } else if (state.spikeAmmo > 0) {
          state.spikeAmmo--;
          dropTrap('spikes');
          updateHudBadge();
        }
      } else if (state.gameMode === 'cop') {
        if (shootTimer <= 0) {
          fireProjectile(state.x, state.z - 2.6, -1, state.chaseWeapon, true);
          shootTimer = state.chaseWeapon === 1 ? 0.14 : (state.chaseWeapon === 2 ? 0.55 : 0.28);
        }
      }
    }

    function spawnPickup() {
      const lane = Math.floor(Math.random() * 4);
      const localX = C.LANE_X[lane];
      const z = state.z - 155 - Math.random() * 40;
      let kind = 'oil';
      if (state.gameMode === 'escape') {
        kind = Math.random() < 0.58 ? 'oil' : 'spikes';
      } else {
        kind = Math.random() < 0.5 ? 'auto' : 'rocket';
      }
      const color = kind === 'oil' ? 0x6366f1 : kind === 'spikes' ? 0xf97316 : kind === 'auto' ? 0xfacc15 : 0xef4444;
      const g = new THREE.Group();
      const box = new THREE.Mesh(pickupGeo, new THREE.MeshBasicMaterial({ color }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sharedTex.powerupGlowTex, color, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending
      }));
      glow.scale.set(2.8, 2.8, 1);
      g.add(box, glow);
      const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
      g.position.set(cx + localX, terrain.getRoadHeight(z) + 1.15, z);
      scene.add(g);
      pickups.push({ mesh: g, box, kind, localX, z, phase: Math.random() * 6 });
    }

    function update(dt, trafficPool) {
      if (state.gameMode === 'classic' || !activeUnit) return;
      state.chaseTime += dt;
      shootTimer = Math.max(0, shootTimer - dt);
      flashPhase += dt * 10;

      // Spawn tactical pickups on road
      pickupSpawnTimer -= dt;
      if (pickupSpawnTimer <= 0 && pickups.length < 3) {
        pickupSpawnTimer = 5.5 + Math.random() * 4.5;
        spawnPickup();
      }

      // Escalate weapon tier over time in 'escape' mode (cop picks up bigger guns!)
      if (state.gameMode === 'escape') {
        state.chaseScore += dt * (8 + state.speed * 0.25);
        weaponUpgradeTimer -= dt;
        if (weaponUpgradeTimer <= 0 && state.chaseWeapon < 2) {
          state.chaseWeapon++;
          weaponUpgradeTimer = 22;
          if (callbacks.onToast) {
            callbacks.onToast(`⚠️ Коп вооружился: ${WEAPON_ICONS[state.chaseWeapon]} ${WEAPON_NAMES[state.chaseWeapon]}!`, 'danger');
          }
        }

        // Pursue player from behind
        activeUnit.stunTimer = Math.max(0, activeUnit.stunTimer - dt);
        activeUnit.slowTimer = Math.max(0, activeUnit.slowTimer - dt);
        let targetDz = 13.5;
        if (activeUnit.stunTimer > 0) targetDz = 26;
        else if (activeUnit.slowTimer > 0) targetDz = 34;

        activeUnit.z += ((state.z + targetDz) - activeUnit.z) * Math.min(1, dt * (activeUnit.slowTimer > 0 ? 1.1 : 2.2));
        if (activeUnit.stunTimer > 0) {
          activeUnit.spinPhase += dt * 11;
          activeUnit.localX += Math.sin(activeUnit.spinPhase) * 6.5 * dt;
        } else {
          activeUnit.localX += (state.x - activeUnit.localX) * Math.min(1, dt * 3.1);
        }
        activeUnit.localX = Math.max(-8.2, Math.min(8.2, activeUnit.localX));

        const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(activeUnit.z) : 0;
        const ca = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(activeUnit.z) : 0;
        activeUnit.mesh.position.set(cx + activeUnit.localX, terrain.getRoadHeight(activeUnit.z), activeUnit.z);
        activeUnit.mesh.rotation.y = ca + (activeUnit.stunTimer > 0 ? Math.sin(activeUnit.spinPhase) * 0.65 : 0);
        activeUnit.mesh.rotation.x = Math.atan(terrain.getRoadSlope(activeUnit.z));

        // Police siren lights & audio
        if (activeUnit.sirenL && activeUnit.sirenR) {
          const leftHot = Math.sin(flashPhase) > 0;
          activeUnit.sirenL.material.color.setHex(leftHot ? 0xff1e1e : 0x550000);
          activeUnit.sirenR.material.color.setHex(leftHot ? 0x001a55 : 0x1e90ff);
        }
        sirenTimer -= dt;
        if (sirenTimer <= 0 && callbacks.onEmergencySiren) {
          sirenTimer = 0.78;
          callbacks.onEmergencySiren(Math.max(-1, Math.min(1, (activeUnit.localX - state.x) / 10)), 0.72, 1.0);
        }

        // Cop shoots at player when not stunned/slowed
        if (activeUnit.stunTimer <= 0 && activeUnit.slowTimer <= 0 && shootTimer <= 0 && Math.abs(activeUnit.z - state.z) < 30) {
          fireProjectile(activeUnit.localX, activeUnit.z - 2.3, -1, state.chaseWeapon, false);
          shootTimer = state.chaseWeapon === 1 ? 0.32 : (state.chaseWeapon === 2 ? 1.9 : 1.15);
        }

        // Ramming check
        if (activeUnit.stunTimer <= 0 && Math.abs(activeUnit.z - state.z) < 4.2 && Math.abs(activeUnit.localX - state.x) < 1.95) {
          if (state.invulnTimer <= 0 && callbacks.onDamage) callbacks.onDamage(14, 0.55);
          activeUnit.z += 5.5;
        }
      } else if (state.gameMode === 'cop') {
        // Suspect flees ahead of player
        activeUnit.laneTimer -= dt;
        if (activeUnit.laneTimer <= 0) {
          activeUnit.laneTimer = 1.6 + Math.random() * 2.2;
          activeUnit.targetLocalX = C.LANE_X[Math.floor(Math.random() * 4)];
        }
        activeUnit.localX += (activeUnit.targetLocalX - activeUnit.localX) * Math.min(1, dt * 3.0);
        const dzGoal = state.z - 24;
        activeUnit.z += (dzGoal - activeUnit.z) * Math.min(1, dt * 1.45);
        const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(activeUnit.z) : 0;
        const ca = terrain.getRoadCurveAngle ? terrain.getRoadCurveAngle(activeUnit.z) : 0;
        activeUnit.mesh.position.set(cx + activeUnit.localX, terrain.getRoadHeight(activeUnit.z), activeUnit.z);
        activeUnit.mesh.rotation.y = ca;
        activeUnit.mesh.rotation.x = Math.atan(terrain.getRoadSlope(activeUnit.z));

        // Ramming takedown!
        if (Math.abs(activeUnit.z - state.z) < 4.5 && Math.abs(activeUnit.localX - state.x) < 2.1) {
          state.suspectHp -= 24;
          state.chaseScore += 180;
          state.score += 180;
          activeUnit.z -= 12;
          if (callbacks.onToast) callbacks.onToast('💥 ТАРАН! +180', 'gold');
          if (callbacks.onImpact) callbacks.onImpact();
          if (state.suspectHp <= 0) handleSuspectTakedown();
        }
      }

      // Spin unit wheels
      const spin = -(state.speed * dt) / 0.35;
      for (let w = 0; w < activeUnit.wheels.length; w++) activeUnit.wheels[w].rotation.x += spin;

      // Update traps (oil / spikes hit by pursuing cop)
      for (let i = traps.length - 1; i >= 0; i--) {
        const tr = traps[i];
        if (!tr.triggered && state.gameMode === 'escape' && Math.abs(tr.z - activeUnit.z) < 3.4 && Math.abs(tr.localX - activeUnit.localX) < 2.6) {
          tr.triggered = true;
          if (tr.type === 'oil') {
            activeUnit.stunTimer = 3.2;
            state.chaseScore += 180;
            state.score += 180;
            if (callbacks.onToast) callbacks.onToast('🛢 КОП В ЗАНОСЕ! +180', 'gold');
          } else {
            activeUnit.slowTimer = 4.6;
            state.chaseScore += 220;
            state.score += 220;
            if (callbacks.onToast) callbacks.onToast('🦔 КОП НА ШИПАХ! +220', 'gold');
          }
          if (callbacks.onImpact) callbacks.onImpact();
          scene.remove(tr.mesh);
          traps.splice(i, 1);
          continue;
        }
        if (tr.z > state.z + 55) {
          scene.remove(tr.mesh);
          traps.splice(i, 1);
        }
      }

      // Update projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        pr.z += pr.dirZ * pr.speed * dt;
        const px = terrain.getRoadCurveX ? terrain.getRoadCurveX(pr.z) : 0;
        pr.mesh.position.set(px + pr.localX, terrain.getRoadHeight(pr.z) + 0.88, pr.z);

        let remove = false;
        if (!pr.fromPlayer && Math.abs(pr.z - state.z) < 2.4 && Math.abs(pr.localX - state.x) < 1.35) {
          if (callbacks.onDamage) callbacks.onDamage(pr.damage, pr.isRocket ? 0.85 : 0.35);
          remove = true;
        } else if (pr.fromPlayer && activeUnit && Math.abs(pr.z - activeUnit.z) < 2.8 && Math.abs(pr.localX - activeUnit.localX) < 1.55) {
          state.suspectHp -= pr.damage;
          state.chaseScore += pr.isRocket ? 140 : 45;
          state.score += pr.isRocket ? 140 : 45;
          if (callbacks.onImpact) callbacks.onImpact();
          if (state.suspectHp <= 0) handleSuspectTakedown();
          remove = true;
        }
        // Check civilian traffic hits in cop mode (karma penalty!)
        if (!remove && pr.fromPlayer && trafficPool) {
          for (let t = 0; t < trafficPool.length; t++) {
            const c = trafficPool[t];
            if (Math.abs(pr.z - c.mesh.position.z) < c.len * 0.5 + 0.8 && Math.abs(pr.localX - (c.localX || 0)) < c.w * 0.5 + 0.6) {
              state.damagePenalty += 80;
              state.score = Math.max(0, state.score - 80);
              if (callbacks.onToast) callbacks.onToast('⚠️ Зацепил гражданского! -80', 'danger');
              remove = true;
              break;
            }
          }
        }
        if (remove || pr.z > state.z + 45 || pr.z < state.z - 160) {
          scene.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      }

      // Update tactical pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.phase += dt * 4;
        pk.box.rotation.y += dt * 2.5;
        const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(pk.z) : 0;
        pk.mesh.position.set(cx + pk.localX, terrain.getRoadHeight(pk.z) + 1.15 + Math.sin(pk.phase) * 0.25, pk.z);

        if (Math.abs(pk.z - state.z) < 2.8 && Math.abs(pk.localX - state.x) < 1.8) {
          if (pk.kind === 'oil') { state.oilAmmo = Math.min(5, state.oilAmmo + 1); callbacks.onToast && callbacks.onToast('🛢 +1 Масло (жми F / кнопку)', 'warm'); }
          else if (pk.kind === 'spikes') { state.spikeAmmo = Math.min(5, state.spikeAmmo + 1); callbacks.onToast && callbacks.onToast('🦔 +1 Шипы (жми F / кнопку)', 'warm'); }
          else if (pk.kind === 'auto') { state.chaseWeapon = 1; callbacks.onToast && callbacks.onToast('💥 Автомат активен!', 'gold'); }
          else if (pk.kind === 'rocket') { state.chaseWeapon = 2; callbacks.onToast && callbacks.onToast('🚀 Ракеты активны!', 'gold'); }
          if (callbacks.onPickup) callbacks.onPickup();
          scene.remove(pk.mesh);
          pickups.splice(i, 1);
          continue;
        }
        if (pk.z > state.z + 30) {
          scene.remove(pk.mesh);
          pickups.splice(i, 1);
        }
      }

      updateHudBadge();
    }

    function handleSuspectTakedown() {
      state.suspectHp = 100;
      state.chaseScore += 600;
      state.score += 600;
      if (callbacks.onToast) callbacks.onToast('🚔 НАРУШИТЕЛЬ ЗАДЕРЖАН! +600', 'gold');
      if (callbacks.onPickup) callbacks.onPickup();
      if (activeUnit) {
        activeUnit.z = state.z - 52;
        activeUnit.localX = C.LANE_X[Math.floor(Math.random() * 4)];
      }
    }

    return { reset, clearAll, update, triggerPlayerAction, updateHudBadge };
  }

  window.CityDrive.chaseMode = { createChaseSystem };
})();
