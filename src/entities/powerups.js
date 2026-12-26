window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const terrain = window.CityDrive.terrain;

  function createPowerupSystem(scene, sharedTex, state, onCollect) {
    const items = [];
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    const mats = {
      health: new THREE.MeshBasicMaterial({ color: 0x10b981 }),
      nitro: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      score: new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    };
    const colors = { health: 0x10b981, nitro: 0x38bdf8, score: 0xf59e0b };
    const types = ['health', 'nitro', 'score'];

    function spawn(z) {
      const type = types[Math.floor(Math.random() * types.length)];
      const g = new THREE.Group();
      const core = new THREE.Mesh(geo, mats[type]);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sharedTex.powerupGlowTex, transparent: true, opacity: 0.55,
        depthWrite: false, blending: THREE.AdditiveBlending, color: colors[type]
      }));
      glow.scale.set(2.6, 2.6, 1);
      g.add(core, glow);
      const localX = C.LANE_X[Math.floor(Math.random() * 4)];
      const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
      g.position.set(cx + localX, terrain.getRoadHeight(z) + 1.4, z);
      scene.add(g);
      items.push({ mesh: g, core, type, localX, phase: Math.random() * Math.PI * 2 });
    }

    function reset() {
      while (items.length > 0) scene.remove(items.pop().mesh);
      for (let i = 0; i < 5; i++) spawn(-80 - i * 55 - Math.random() * 20);
    }

    function update(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const p = items[i];
        p.phase += dt * 3;
        p.core.rotation.y += dt * 2;
        p.core.rotation.x += dt * 1.2;
        const pz = p.mesh.position.z;
        const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(pz) : 0;
        p.mesh.position.x = cx + p.localX;
        p.mesh.position.y = terrain.getRoadHeight(pz) + 1.4 + Math.sin(p.phase) * 0.25;

        const dx = p.localX - state.x;
        const dz = p.mesh.position.z - state.z;
        if (Math.abs(dx) < 1.45 && Math.abs(dz) < 2.3) {
          onCollect(p.type);
          scene.remove(p.mesh);
          items.splice(i, 1);
          spawn(state.z - 110 - Math.random() * 55);
          continue;
        }
        if (p.mesh.position.z > state.z + 30) {
          scene.remove(p.mesh);
          items.splice(i, 1);
          if (state.phase === 'playing') spawn(state.z - 110 - Math.random() * 55);
        }
      }
    }

    reset();
    return { items, reset, update };
  }

  window.CityDrive.powerups = { createPowerupSystem };
})();
