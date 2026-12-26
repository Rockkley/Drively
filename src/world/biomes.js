window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;
  const terrain = window.CityDrive.terrain;
  const bridge = window.CityDrive.bridge;

  function createWorldSystem(scene, sharedTex) {
    const CH = C.CHUNK_LEN;
    const Z_SEGS = 8;
    const HALF_ROAD = C.ROAD_WIDTH * 0.5; // 11.0
    const SIDE_W = 135;
    const chunks = [];
    let chunkSeq = 0;
    const trafficLights = [];
    const windRotors = [];
    const ferrisRotors = [];

    // Shared base geometries
    const roadBaseGeo = new THREE.PlaneGeometry(C.ROAD_WIDTH, CH, 1, Z_SEGS);
    roadBaseGeo.rotateX(-Math.PI / 2);

    // Side terrain planes start STRICTLY OUTSIDE the road (x = ±11.0) so terrain can NEVER clip onto asphalt!
    const sideBaseGeo = new THREE.PlaneGeometry(SIDE_W, CH, 5, Z_SEGS);
    sideBaseGeo.rotateX(-Math.PI / 2);

    const bldgBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.25, 2.2, 5);
    const foliageGeo = new THREE.DodecahedronGeometry(1.5, 0);
    const pineGeo = new THREE.ConeGeometry(1.85, 5.4, 5);
    const logGeo = new THREE.CylinderGeometry(0.28, 0.32, 4.2, 5);
    logGeo.rotateZ(Math.PI / 2);
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6.2, 5);
    const armGeo = new THREE.BoxGeometry(2.6, 0.1, 0.1);
    const bulbGeo = new THREE.BoxGeometry(0.65, 0.14, 0.34);
    const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);
    const studGeo = new THREE.BoxGeometry(0.16, 0.05, 0.32);
    const hayGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.35, 7);
    hayGeo.rotateZ(Math.PI / 2);
    const houseBodyGeo = new THREE.BoxGeometry(6.8, 3.6, 6.2);
    const houseRoofGeo = new THREE.ConeGeometry(5.6, 2.8, 4);
    houseRoofGeo.rotateY(Math.PI / 4);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    // 3 sharp faceted rock variants preserving the crisp angular edges of the original mountain models!
    function createDetailedRockGeo(seed) {
      const base = new THREE.DodecahedronGeometry(1, 1);
      const geo = base.toNonIndexed ? base.toNonIndexed() : base;
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);
        const n1 = Math.sin(x * 2.8 + seed * 1.7) * Math.cos(y * 2.4 - seed * 1.1) * Math.sin(z * 2.6 + seed * 2.3);
        const n2 = Math.cos(x * 5.1 - z * 4.5 + seed * 3.1);
        const disp = 1.0 + n1 * 0.18 + n2 * 0.05;
        x *= disp * (0.92 + 0.16 * Math.sin(seed * 2.5));
        y *= disp * (y < -0.25 ? 0.76 : 1.06);
        z *= disp * (0.92 + 0.16 * Math.cos(seed * 1.9));
        pos.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    const detailedRockGeos = [
      createDetailedRockGeo(1.1),
      createDetailedRockGeo(3.4),
      createDetailedRockGeo(6.7)
    ];


    const chimneyGeo = new THREE.BoxGeometry(0.85, 1.9, 0.85);
    const gantryPostGeo = new THREE.CylinderGeometry(0.22, 0.24, 9.2, 6);
    const gantryBeamGeo = new THREE.BoxGeometry(24.0, 0.42, 0.42);
    const welcomeBoardGeo = new THREE.BoxGeometry(15.2, 3.8, 0.32);
    const signBoardGeo = new THREE.BoxGeometry(10.5, 2.3, 0.22);
    const billboardGeo = new THREE.PlaneGeometry(7.8, 2.9);
    const signPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.8, 5);
    const signFaceGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const chevronGeo = new THREE.PlaneGeometry(1.1, 0.55);
    const crossRoadGeo = new THREE.PlaneGeometry(92, 12);
    const tlPoleGeo = new THREE.CylinderGeometry(0.11, 0.13, 5.8, 5);
    const tlBoxGeo = new THREE.BoxGeometry(0.55, 1.45, 0.42);
    const tlBulbGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const bladeGeo = new THREE.BoxGeometry(0.65, 10.5, 0.18);
    const towerGeo = new THREE.CylinderGeometry(0.35, 0.95, 18, 6);
    const siloGeo = new THREE.CylinderGeometry(2.1, 2.1, 10, 8);
    const fenceRailGeo = new THREE.BoxGeometry(0.12, 0.16, 10);
    const fencePostGeo = new THREE.BoxGeometry(0.18, 1.15, 0.18);
    const tallPineBaseGeo = new THREE.ConeGeometry(2.6, 5.8, 6);
    const tallPineMidGeo = new THREE.ConeGeometry(2.0, 5.0, 6);
    const tallPineTopGeo = new THREE.ConeGeometry(1.3, 4.2, 5);
    const cowBodyGeo = new THREE.BoxGeometry(0.95, 0.78, 1.75);
    const cowHeadGeo = new THREE.BoxGeometry(0.55, 0.52, 0.62);
    const cowLegGeo = new THREE.BoxGeometry(0.2, 0.62, 0.2);
    const ferrisWheelGeo = new THREE.TorusGeometry(9.5, 0.35, 6, 18);
    const ferrisCabGeo = new THREE.BoxGeometry(1.4, 1.4, 1.2);
    const fountainBasinGeo = new THREE.CylinderGeometry(4.2, 4.6, 0.9, 12);
    const fountainJetGeo = new THREE.ConeGeometry(0.65, 3.8, 8);

    const sharedGeoms = new Set([
      bldgBoxGeo, trunkGeo, foliageGeo, pineGeo, logGeo, poleGeo, armGeo, bulbGeo,
      poolGeo, studGeo, hayGeo, houseBodyGeo, houseRoofGeo, rockGeo, ...detailedRockGeos, chimneyGeo,
      gantryPostGeo, gantryBeamGeo, welcomeBoardGeo, signBoardGeo, billboardGeo,
      signPostGeo, signFaceGeo, chevronGeo, crossRoadGeo, tlPoleGeo, tlBoxGeo, tlBulbGeo,
      bladeGeo, towerGeo, siloGeo, fenceRailGeo, fencePostGeo,
      tallPineBaseGeo, tallPineMidGeo, tallPineTopGeo, cowBodyGeo, cowHeadGeo, cowLegGeo,
      ferrisWheelGeo, ferrisCabGeo, fountainBasinGeo, fountainJetGeo
    ]);

    const meshPool = [], ribbonPool = new Map();
    function takeMesh(geometry, material) {
      const m = meshPool.pop();
      if (!m) return new THREE.Mesh(geometry, material);
      m.geometry = geometry; m.material = material;
      m.position.set(0, 0, 0); m.rotation.set(0, 0, 0, 'XYZ'); m.scale.set(1, 1, 1);
      m.visible = m.frustumCulled = m.matrixAutoUpdate = true;
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 0; m.name = ''; m.userData = {}; m.layers.set(0);
      return m;
    }
    // Detach a mesh and return it (and its ribbon geometry) for reuse
    function releaseMesh(m) {
      if (m.parent) m.parent.remove(m);
      const g = m.geometry, key = g.userData.ribbonKey;
      if (key) {
        if (!ribbonPool.has(key)) ribbonPool.set(key, []);
        ribbonPool.get(key).push(g);
      } else if (!sharedGeoms.has(g) && !m.userData.keepGeom) g.dispose();
      if (m.constructor === THREE.Mesh && !m.children.length && !m.customDepthMaterial && meshPool.length < 2000) meshPool.push(m);
    }

    // Merge remaining static meshes of a chunk by material
    function mergeStatic(props) {
      const moving = new Set([...windRotors, ...ferrisRotors].map(r => r.rotor));
      const bulbs = new Set(trafficLights.flatMap(t => [t.rBulb, t.yBulb, t.gBulb]));
      const groups = new Map();
      props.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(props.matrixWorld).invert(), rel = new THREE.Matrix4();
      (function walk(o) {
        if (!o.visible || moving.has(o) || o.isLOD || o.userData.noBake || o.userData.dynamic) return;
        const g = o.geometry, mat = o.material;
        if (o.constructor === THREE.Mesh && !o.children.length && !bulbs.has(o) && !o.renderOrder && !o.customDepthMaterial &&
            !Array.isArray(mat) && !mat.transparent && !g.userData.ribbonKey && !g.attributes.color && !g.morphAttributes.position &&
            g.attributes.position && o.matrixWorld.determinant() > 0) {
          const key = [mat.uuid, o.castShadow, o.receiveShadow, !!g.attributes.uv].join();
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(o);
        }
        o.children.forEach(walk);
      })(props);
      groups.forEach(list => {
        if (list.length < 2) return;
        const geos = list.map(o => {
          const c = o.geometry.clone().applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
          if (!c.attributes.normal) c.computeVertexNormals();
          return c;
        });
        const merged = window.CityDrive.mudlockTech.mergeGeometries(geos);
        geos.forEach(g => g.dispose());
        if (!merged) return;
        merged.computeBoundingSphere();
        const mesh = takeMesh(merged, list[0].material);
        mesh.castShadow = list[0].castShadow;
        mesh.receiveShadow = list[0].receiveShadow;
        list.forEach(releaseMesh);
        props.add(mesh);
      });
    }

    function clearGroup(group) {
      sharedGeoms.add(crossAvenueGeo).add(interBoxGeo).add(sideCrosswalkGeo).add(mainCrosswalkGeo)
        .add(shrubCardGeo).add(leafCardGeo).add(spruceTrunkGeo).add(branchLimbGeo);
      while (group.children.length > 0) {
        const child = group.children[0];
        const meshes = [];
        child.traverse(obj => { if (obj.geometry) meshes.push(obj); });
        meshes.forEach(obj => {
          if (obj.isInstancedMesh) obj.dispose();
          if (obj.isMesh) releaseMesh(obj);
          else if (!sharedGeoms.has(obj.geometry)) obj.geometry.dispose();
        });
        group.remove(child);
      }
    }

    // Build a single continuous ribbon mesh along Z for curb/sidewalk/guardrail -> 1 draw call per side!
    function buildSideRibbon(width, height, xOffset, worldZ, baseY, mat) {
      const baseCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ) : 0;
      const key = width + 'x' + height;
      let geo = ribbonPool.has(key) ? ribbonPool.get(key).pop() : null;
      if (!geo) {
        geo = new THREE.BoxGeometry(width, height, CH, 1, 1, Z_SEGS);
        geo.userData = { ribbonKey: key, base: geo.attributes.position.array.slice() };
      }
      const pos = geo.attributes.position;
      pos.array.set(geo.userData.base);
      for (let i = 0; i < pos.count; i++) {
        const lz = pos.getZ(i);
        const h = terrain.getRoadHeight(worldZ + lz) - baseY;
        const cx = (terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ + lz) : 0) - baseCurveX;
        pos.setX(i, pos.getX(i) + cx);
        pos.setY(i, pos.getY(i) + h);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      geo.boundingBox = null;
      const mesh = takeMesh(geo, mat);
      mesh.position.set(xOffset, height * 0.5, 0);
      mesh.userData.isCurveDeformed = true;
      return mesh;
    }

    const flatMat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
    const newGround = { port: flatMat(0x4b5563), desert: flatMat(0xd2a56d), neon: flatMat(0x16121f), coast: flatMat(0x8a9a5b) };

    // ---------- Decorative models (beside, above or below the road, never on it) ----------
    const unitGeo = [new THREE.BoxGeometry(1, 1, 1), new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
      new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateZ(Math.PI / 2), new THREE.ConeGeometry(0.5, 1, 7), new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), null];
    const paints = new Map();
    function paint(c, glow) {
      if (typeof c === 'string') return texMat(c);
      const key = c + ':' + glow;
      if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, flatShading: true, emissive: glow ? c : 0 }));
      return paints.get(key);
    }
    // part: [width, height, depth, x, y, z, colour, shape (0 box, 1 post, 2 wheel, 3 cone), glow]
    const wheels = (dx, dz, r) => [-1, 1].flatMap(i => [-1, 1].map(k => [0.4, r, r, i * dx, r / 2, k * dz, 0x111827, 2]));
    const MODELS = {
      garbage: () => [[2.4,2.2,4,0,2,0.8,0x15803d],[2.3,1.9,1.8,0,1.8,-2.3,0xf8fafc],[2.35,0.7,0.1,0,2.2,-3.2,0x1e293b],...wheels(1.1,2.2,1)],
      moped: () => [[0.35,0.5,1.4,0,0.6,0,0xf59e0b],[0.5,0.8,0.4,0,1.3,0.1,0x1d4ed8],[0.35,0.35,0.35,0,1.9,0,0xf1f5f9],[0.7,0.7,0.6,0,1.3,0.7,0x16a34a],...wheels(0,0.6,0.55)],
      tractor: () => [[1.6,1,2.6,0,1.3,0,0x16a34a],[1.4,1.3,1.2,0,2.4,0.5,0x93c5fd],[2,1.1,3,0,1.2,3.8,0x92400e],...wheels(1,0.9,1.5),[0.4,0.9,0.9,1,0.45,4.3,0x111827,2],[0.4,0.9,0.9,-1,0.45,4.3,0x111827,2]],
      combine: () => [[3,2,3.6,0,2.1,0,0x3f7d3a],[1.6,1.4,1.4,0,3.7,-0.8,0x93c5fd],[5,1.1,1.1,0,0.9,-2.8,0xfacc15,2],...wheels(1.7,1,1.6)],
      haycart: () => [[2.2,0.3,3.4,0,1,0,0x78350f],[2.4,1.8,3,0,2.1,0,0xeab308],[1.6,0.8,2,0,3.3,0,0xfacc15],...wheels(1.2,1.1,1.2)],
      watertower: () => [[0.4,9,0.4,-2,4.5,-2,0x64748b],[0.4,9,0.4,2,4.5,-2,0x64748b],[0.4,9,0.4,-2,4.5,2,0x64748b],[0.4,9,0.4,2,4.5,2,0x64748b],[6,4,6,0,11,0,0x94a3b8,1],[6.4,2,6.4,0,14,0,0x7f1d1d,3]],
      church: () => [[6,5,9,0,2.5,0,0xf8fafc],[5,2.5,9.2,0,6,0,0x7f1d1d,3],[3,9,3,0,4.5,-5,0xf8fafc],[4,4,4,0,11,-5,0x1d4ed8,3],[0.2,1.6,0.2,0,13.6,-5,0xfacc15],[0.9,0.2,0.2,0,13.8,-5,0xfacc15]],
      logtruck: () => [[2.4,2,2,0,1.9,-3.4,0x1d4ed8],[2.4,0.4,6,0,1.1,1,0x1f2937],...[[-0.7,1.7],[0,1.7],[0.7,1.7],[-0.35,2.35],[0.35,2.35]].map(p=>[0.7,0.7,6.4,p[0],p[1],1,0x92400e]),...wheels(1.1,3,1.1)],
      moose: () => [[0.9,1,1.9,0,1.7,0,0x5b3a1e],[0.5,0.6,0.8,0,2.5,-1.2,0x5b3a1e],[1.8,0.15,0.3,0,3,-1.1,0xd6c7a1],...[[-0.3,-0.7],[0.3,-0.7],[-0.3,0.7],[0.3,0.7]].map(p=>[0.2,1.3,0.2,p[0],0.65,p[1],0x3f2a16])],
      waterfall: () => [[14,18,6,0,9,0,0x57534e],[4,18,0.4,0,9,3.2,0x7dd3fc,0,1],[7,0.6,4,0,0.3,5,0xe0f2fe]],
      cableway: () => [[1,22,1,-30,11,0,0x64748b],[1,22,1,30,11,0,0x64748b],[60,0.12,0.12,0,22,0,0x111827],[0.1,3,0.1,6,20.5,0,0x111827],[3,2.4,2.4,6,18,0,0xdc2626]],
      snowplow: () => [[2.4,1.8,4,0,1.8,0,0xf97316],[3.4,1.3,0.4,0,0.8,-2.8,0xfacc15],[0.6,0.3,0.6,0,2.9,0,0xfbbf24,0,1],...wheels(1.1,1.4,1.1)],
      fan: () => [[2,2,2.4,0,0,0,0x64748b],[1.5,1.5,2.6,0,0,0,0x0f172a],[0.2,1.3,2.7,0,0,0,0x94a3b8]],
      repair: () => [[2.2,1.2,4,0,1.3,0,0xfacc15],[0.5,4,0.5,0,3.8,0.6,0xfacc15],[1.6,0.8,1.4,0,6,0.6,0xf97316],...wheels(1.1,1.4,1)],
      ship: () => [[9,3,28,0,1.5,0,0x1e3a8a],[9.2,0.6,28.2,0,3.2,0,0xdc2626],[6,4,6,0,5.5,9,0xf8fafc],[1.6,3,1.6,0,9,9,0x111827,1],[7,2.4,12,0,4.7,-4,0xc2410c]],
      gulls: () => [0,1,2,3].flatMap(i => [[1.1,0.08,0.35,i*3,i%2,i*2,0xf8fafc],[0.3,0.25,0.7,i*3,i%2,i*2,0xcbd5e1]]),
      containers: () => [0xc2410c,0x1d4ed8,0x15803d,0xb91c1c,0xca8a04].map((c,i) => [2.6,2.6,6.2,(i%3)*2.8,1.3+Math.floor(i/3)*2.65,0,c]),
      portcrane: () => [[1,18,1,-5,9,-4,0x1d4ed8],[1,18,1,5,9,-4,0x1d4ed8],[1,18,1,-5,9,4,0x1d4ed8],[1,18,1,5,9,4,0x1d4ed8],[24,1.4,9,-5,19,0,0x2563eb],[2.6,2.6,6,-12,12,0,0xc2410c],[0.1,5.4,0.1,-12,16,0,0x111827]],
      mesa: () => [[16,9,14,0,4.5,0,0xc2703d],[11,6,10,1,11,0,0xd9895a]],
      cactus: () => [[0.8,5,0.8,0,2.5,0,0x3f7d3a,1],[2.2,0.5,0.5,0,2.8,0,0x3f7d3a],[0.5,1.8,0.5,1.1,3.7,0,0x3f7d3a,1],[0.5,1.4,0.5,-1.1,3.5,0,0x3f7d3a,1]],
      dune: () => [[18,3.5,18,0,1.6,0,0xe0b47a,3]],
      neonblock: () => { const c = [0xd946ef,0x06b6d4,0xf43f5e,0x84cc16][Math.floor(Math.random()*4)], h = 10 + Math.random()*16;
        return [[9,h,14,0,h/2,0,0x1e1b2e],[9.3,0.4,14.3,0,h,0,c,0,1],[9.3,0.3,14.3,0,h*0.55,0,c,0,1],[9.3,0.3,14.3,0,3,0,0x06b6d4,0,1]]; },
      sea: () => [[60,0.1,42.5,0,0.05,0,0x0e7490],[1.2,0.9,42.5,30,0.45,0,0xa8a29e]],
      warehouse: () => [[14,7,26,0,3.5,0,0x64748b],[14.4,0.6,26.4,0,7.3,0,0x7f1d1d],...[-8,0,8].map(z=>[14.2,4,4,0,2,z,0x1f2937])],
      forklift: () => [[1.4,1,2,0,1,0,0xfacc15],[1.2,1.2,0.9,0,2.1,0.3,0x1f2937],[0.15,2.8,0.15,0,1.6,-1.1,0x111827],[1.3,0.15,1,0,0.5,-1.6,0x111827],[1.2,1,0.9,0,1.1,-1.6,0x92400e],...wheels(0.8,0.7,0.6)],
      tanks: () => [-7,0,7].flatMap(z=>[[5.5,8,5.5,0,4,z,0xe2e8f0,1],[5.7,0.5,5.7,0,6,z,0xc2410c,1]]),
      gasstation: () => [[10,0.6,12,0,5.5,0,0xdc2626],[0.5,5.5,0.5,-3,2.7,-4,0xe2e8f0],[0.5,5.5,0.5,-3,2.7,4,0xe2e8f0],[0.9,1.6,0.6,-2,0.8,0,0xf8fafc],[5,4,9,6,2,0,0xfde68a],[0.4,9,0.4,-4,4.5,8,0x475569],[0.4,2,3,-4,9,8,0x22d3ee,0,1]],
      oilpump: () => [[3,0.5,6,0,0.3,0,0x44403c],[0.6,5,0.6,0,2.8,0,0x1c1917],[0.6,0.6,8,0,5.4,0,0xb45309],[1,1.8,1.2,0,5,-4.2,0x1c1917],[1.8,1.8,1,0,1.5,3,0xb45309,2]],
      bones: () => [[0.4,0.3,4,0,0.3,0,0xf5f5dc],...[-1.4,-0.5,0.4,1.3].map(z=>[2.4,0.15,0.2,0,0.5,z,0xf5f5dc]),[1,0.8,1.2,0,0.5,-2.6,0xf5f5dc]],
      noodles: () => [[4,3,6,0,1.5,0,0x3b0764],[5,0.4,6.6,0,3.2,0,0xdc2626],[0.2,1.2,4,-2.2,4,0,0xfde047,0,1],...[-2,0,2].map(z=>[0.5,0.7,0.5,-2.6,2.5,z,0xfb923c,1,1])],
      billboard: () => [[0.5,9,0.5,0,4.5,0,0x1e293b],[0.4,5,9,0,11,0,0xd946ef,0,1],[0.5,0.4,7,0,12,0,0x06b6d4,0,1],[0.5,0.4,5,0,10,0,0xfde047,0,1]],
      monorail: () => [[1.4,12,1.4,0,6,0,0x334155],[2,0.8,42,0,12.4,0,0x475569],[2.4,2.2,14,0,14,0,0xe2e8f0],[2.5,0.6,13,0,14.2,0,0x06b6d4,0,1]],
      yacht: () => [[3,1.2,9,0,0.6,0,0xf8fafc],[2,1.2,3,0,1.8,1,0x93c5fd],[0.2,9,0.2,0,5,-1,0x78350f],[0.1,6,3.5,0,6,0.8,0xf8fafc]],
      palm: () => [[0.5,7,0.5,0,3.5,0,0x92400e,1],[4.5,0.2,1,0,7.1,0,0x15803d],[1,0.2,4.5,0,7.2,0,0x16a34a],[1,0.7,1,0,6.8,0,0x78350f]],
      cafe: () => [[5,3,7,0,1.5,0,0xfef3c7],[5.6,1.2,7.6,0,3.6,0,0xea580c,3],[0.15,2.4,0.15,-4,1.2,3,0x475569],[2.4,0.7,2.4,-4,2.7,3,0xef4444,3]],
      lighthouse: () => [[4,16,4,0,8,0,0xf8fafc,1],[4.1,3,4.1,0,9,0,0xdc2626,1],[3,2,3,0,17,0,0xfde047,1,1],[4,2,4,0,19,0,0xdc2626,3]]
    };
    // biome: [model, chance per chunk, distance from road centre, height, side (-1 left, 1 right, 0 any)]
    const DECOR = {
      city: [['moped',.3,12.5,0]],
      fields: [['tractor',.14,17,0],['combine',.14,26,0],['haycart',.12,16,0],['watertower',.08,28,0]],
      village: [['church',.08,30,0],['watertower',.06,32,0],['tractor',.1,14,0],['haycart',.1,14,0]],
      forest: [['moose',.18,16,0],['waterfall',.07,36,0]],
      mountains: [['waterfall',.1,34,0],['cableway',.08,0,0]],
      tunnel: [['fan',.3,7,8.2],],
      bridge: [['ship',.14,34,-9],['gulls',.25,14,12],],
      port: [['containers',.7,18,0,-1],['containers',.5,19,0,1],['portcrane',.14,36,0,0],['ship',.1,55,-1,0],['gulls',.2,16,12,0]],
      desert: [['cactus',.8,15,0],['cactus',.5,24,0],['dune',.4,34,0],['mesa',.15,55,0]],
      neon: [['neonblock',1,21,0,-1],['neonblock',1,21,0,1],['moped',.3,12.5,0,0]],
      coast: [['sea',1,46,0,-1],['lighthouse',.07,22,0,1],['mesa',.35,30,0,1],['gulls',.25,20,9,-1],['ship',.06,55,-1,-1]]
    };
    DECOR.port.push(['warehouse',.5,50,0],['forklift',.3,28,0],['tanks',.2,32,0],['containers',.8,27,0],['portcrane',.12,42,0,1]);
    DECOR.desert.push(['cactus',.9,19,0],['cactus',.6,38,0],['gasstation',.09,24,0],['oilpump',.2,30,0],['bones',.25,15,0],['mesa',.3,90,0],['dune',.6,60,0]);
    DECOR.neon.push(['noodles',.45,14.5,0],['billboard',.4,13,0],['monorail',1,32,0,-1],['neonblock',1,42,0,-1],['neonblock',1,42,0,1]);
    DECOR.coast.push(['palm',.9,14,0],['palm',.5,14,0,1],['yacht',.3,34,0,-1],['cafe',.22,20,0,1],['mesa',.5,48,0,1],['palm',.5,22,0,1]);
    // ---------- Detailed work vehicles, each on its own site away from the pavement ----------
    const wheel = (x, z, r) => [[0.55, r, r, x, r / 2, z, 0x0b0f17, 2], [0.6, r * 0.55, r * 0.55, x, r / 2, z, 0xcbd5e1, 2], [0.66, r * 0.18, r * 0.18, x, r / 2, z, 0x475569, 2]];
    const axles = (dx, r, zs) => zs.flatMap(z => [...wheel(-dx, z, r), ...wheel(dx, z, r)]);
    // cab facing -z: body, glazing, grille, lamps, bumper, mirrors, exhaust, beacon
    const cab = (z, paintCol) => [[2.5,1.5,2,0,1.75,z,paintCol],[2.35,0.9,1.8,0,2.95,z+0.05,paintCol],[2.1,0.65,0.08,0,3,z-0.88,0x7dd3fc],
      ...[-1,1].flatMap(k => [[0.08,0.6,1.2,k*1.19,3,z,0x7dd3fc],[0.05,1.3,0.06,k*1.27,1.8,z+0.45,0x1e293b],[0.08,0.5,0.3,k*1.55,2.8,z-0.8,0x111827],[0.35,0.06,0.06,k*1.35,2.8,z-0.8,0x111827],
        [0.4,0.25,0.08,k*0.85,1.35,z-1.03,0xfff7c2,0,1],[0.25,0.2,0.08,k*1.1,1.65,z-1.03,0xf97316]]),
      [1.3,0.6,0.08,0,1.7,z-1.02,0x1f2937],...[1.5,1.7,1.9].map(y=>[1.25,0.05,0.1,0,y,z-1.04,0x94a3b8]),[2.6,0.35,0.3,0,0.9,z-1.05,0x334155],
      [0.22,1.8,0.22,1.05,3,z+1.15,0x94a3b8,1],[0.9,0.12,0.3,0,3.47,z,0x1f2937],[0.3,0.2,0.3,-0.25,3.6,z,0xfbbf24,0,1],[0.3,0.2,0.3,0.25,3.6,z,0xfbbf24,0,1]];
    const lift = (parts, y) => parts.map(p => { const q = p.slice(); q[4] += y; return q; });
    const pad = (top, col, len) => [[7,2.2,len,0,top-1.1,0,col],[0.15,0.18,len,-3.4,top+0.09,0,0x9ca3af]];
    const logs = (x, z, y, len) => [[-0.66,0],[0,0],[0.66,0],[-0.33,0.58],[0.33,0.58],[0,1.16]].flatMap(p => [[0.64,0.64,len,x+p[0],y+p[1],z,0x7c4a21],[0.5,0.5,len+0.06,x+p[0],y+p[1],z,0xd9a66c]]);
    const cone = (x, z) => [[0.5,0.08,0.5,x,0.2,z,0x111827],[0.36,0.75,0.36,x,0.6,z,0xf97316,3],[0.2,0.12,0.2,x,0.62,z,0xf8fafc,1]];
    const truck = () => [...cab(-3.6,0x1d4ed8),[1.2,0.3,7.4,0,1.05,0.4,0x111827],...[-0.9,1.6,4].flatMap(z=>[[2.5,0.18,0.22,0,1.3,z,0x334155],...[-1,1].map(k=>[0.12,1.9,0.16,k*1.2,2.2,z,0xdc2626])]),
      ...logs(0,1.6,1.7,6),[0.7,0.6,1.2,-1,1,-1.6,0x94a3b8,2],[2.4,0.2,0.1,0,1.1,4.25,0xef4444],...axles(1.05,1.1,[-3.8,1.9,3.2])];
    const plow = () => [...cab(-1.6,0xf97316),[1.4,0.3,5.6,0,1.05,0.2,0x111827],[2.5,1.3,2.8,0,2,1.3,0xf97316],[2.2,0.4,2.5,0,2.75,1.3,0xe0f2fe],[2.6,0.12,2.9,0,2.68,1.3,0x1f2937],
      [3.8,1.2,0.3,0,0.85,-3.5,0xfacc15],[3.85,0.18,0.34,0,0.3,-3.5,0x334155],...[-1.4,-0.5,0.4,1.3].map(x=>[0.35,1,0.06,x,0.9,-3.68,0x111827]),
      ...[-1,1].map(k=>[0.18,0.18,1.2,k*0.8,0.9,-2.9,0x475569]),...axles(1.15,1.25,[-1.8,1.7])];
    Object.assign(MODELS, {
      logsite: () => [...pad(0.15,0x6b5a45,15),...lift([...truck()],0.1),...logs(2.5,-3,0.5,4),...logs(2.5,2.5,0.5,4),[0.7,0.8,0.7,-2.6,0.55,6,0x7c4a21,1]],
      plowsite: () => [...pad(1.1,0x57534e,11),...lift(plow(),1.05),[2.6,1.4,2.6,2,1.7,3.8,0xf1f5f9,3],[1.8,1,1.8,2.6,1.5,2.2,0xe2e8f0,3],[0.12,2,0.12,-2.9,2.1,-4.8,0x94a3b8],[0.8,0.8,0.08,-2.9,3.3,-4.8,0x1d4ed8]],
      worksite: () => [...pad(0.12,0x8b8378,13),[2.3,0.5,5.4,0,1.2,0,0x334155],...cab(-2.4,0xfacc15),[2.4,0.8,3,0,1.8,1,0xfacc15],[0.9,0.5,0.9,0,2.45,1.4,0x1f2937,1],
        [0.45,3.6,0.45,0,4,1.4,0xfacc15],[0.35,0.35,3.6,0,5.8,0,0xfacc15],[0.12,2.4,0.12,0,4.4,0.3,0xcbd5e1],[1.3,0.9,1,0,5.4,-2,0xf97316],...axles(1.1,1.05,[-2.4,1.9]),
        ...[-5.5,-4,4,5.5].flatMap(z=>cone(-2.6,z)),[1.6,0.9,1.6,2.3,0.55,4,0xc2a878,3],...[0,0.3,0.6].map(y=>[1.6,0.22,2.6,2.3,0.25+y,-3,0x9ca3af])],
      forksite: () => [...pad(0.1,0x52525b,9),[1.5,0.9,2.1,0,0.95,0.6,0xfacc15],[1.55,0.6,0.5,0,1.2,1.7,0x1f2937],...[-0.68,0.68].flatMap(x=>[[0.1,1.4,0.1,x,2.1,-0.2,0x1f2937],[0.1,1.4,0.1,x,2.1,1.2,0x1f2937],[0.12,2.8,0.16,x*0.8,1.7,-0.7,0x334155],[0.16,0.1,1.3,x*0.5,0.4,-1.45,0x111827]]),
        [1.5,0.1,1.55,0,2.85,0.5,0x1f2937],[0.5,0.5,0.5,0,1.65,0.7,0x111827],[0.45,0.6,0.35,0,2.05,0.85,0xf97316],[0.3,0.3,0.3,0,2.5,0.8,0xf1c27d],[0.25,0.2,0.25,0,3,0.5,0xfbbf24,0,1],...axles(0.8,0.75,[-0.15,1.35]),
        [1.3,0.14,1.1,0,0.53,-1.6,0x92400e],[1.2,0.8,1,0,1,-1.6,0xb45309],...[0,0.18,0.36].map(y=>[1.3,0.14,1.1,2.4,0.2+y,-2,0x92400e]),[1.2,0.9,1,2.4,0.55,1.5,0xb45309],[1.1,0.8,1,2.4,1.4,1.5,0xa16207]]
    });
    DECOR.forest.push(['logsite',.1,20,0]);
    DECOR.mountains.push(['plowsite',.1,20,0]);
    DECOR.fields.push(['worksite',.08,21,0]);
    DECOR.port.push(['forksite',.35,22,0]);

    // ---------- Art pass: painted textures and sprite cards for port, desert, neon, coast ----------
    const R = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
    const fx = window.CityDrive.biomeFx = { cards: [], water: null };
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return t;
    }
    const oval = (g, col, x, y, rx, ry, a) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a || 0, 0, 7); g.fill(); };
    const shape = (g, col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); };
    const speckle = (g, w, h, n, cols, s) => { for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.fillRect(R(0, w), R(0, h), R(1, s), R(1, s)); } };
    const stroke = (g, col, lw, fn) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); fn(); g.stroke(); };

    const palm = lean => (g, w, h) => {
      const tx = 256 + lean * 90, ty = 170;
      for (let i = 0; i < 26; i++) {
        const u = i / 26, x = 256 + lean * 90 * u * u, y = h - (h - ty) * u;
        oval(g, i % 2 ? '#8a6238' : '#6f4c2a', x, y, 17 - 8 * u, 13);
      }
      for (let f = 0; f < 11; f++) {
        const a = Math.PI * (0.95 + f * 0.11) + R(-0.1, 0.1), L = R(170, 235);
        const at = u => [tx + Math.cos(a) * L * u, ty + Math.sin(a) * L * u * 0.7 + 150 * u * u];
        for (let k = 2; k < 30; k++) {
          const p = at(k / 30), q = at((k + 1) / 30), d = Math.atan2(q[1] - p[1], q[0] - p[0]), len = 46 * Math.sin(Math.PI * k / 31) + 8;
          for (const s of [-1, 1]) stroke(g, f % 3 ? (s > 0 ? '#2f8f3a' : '#1f6b2c') : '#4cae45', 5, () => { g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(d + s * 0.95) * len, p[1] + Math.sin(d + s * 0.95) * len + 8); });
        }
        stroke(g, '#a3c95a', 4, () => { g.moveTo(tx, ty); g.quadraticCurveTo(...at(0.5), ...at(1)); });
      }
      for (const dx of [-14, 4, 18]) oval(g, '#6b4423', tx + dx, ty + 14, 12, 14);
    };
    const saguaro = (g, w, h) => {
      const arm = (pts, lw) => { for (const [col, k, off] of [['#24512c', 1, 0], ['#3c7a3f', 0.75, -3], ['#62a05a', 0.22, -lw * 0.18]]) stroke(g, col, lw * k, () => pts.forEach((p, i) => i ? g.lineTo(p[0] + off, p[1]) : g.moveTo(p[0] + off, p[1]))); };
      arm([[128, 500], [128, 60]], 62); arm([[128, 300], [55, 290], [55, 170]], 40); arm([[128, 240], [205, 225], [205, 110]], 36);
      speckle(g, w, h, 0, ['#fff'], 2);
      for (let y = 60; y < 490; y += 14) for (const x of [108, 128, 148]) { g.fillStyle = '#e8e3b0'; g.fillRect(x, y, 2, 4); }
      oval(g, '#f472b6', 128, 30, 11, 8);
    };
    const bush = (cols, flowers) => (g, w, h) => {
      for (let i = 0; i < 260; i++) { const a = R(3.14, 6.28), r = Math.sqrt(Math.random()); oval(g, pick(cols), 128 + Math.cos(a) * r * 110, h - 8 + Math.sin(a) * r * 100, R(6, 16), R(4, 9), R(0, 3)); }
      for (let i = 0; i < (flowers ? 45 : 0); i++) oval(g, pick(flowers), R(40, 216), R(h - 90, h - 20), 4, 4);
    };
    const rock = (base, light, dark) => (g, w, h) => {
      const top = [[20, h], [60, h * 0.55], [95, h * 0.5], [130, h * 0.12], [250, h * 0.08], [285, h * 0.4], [340, h * 0.3], [400, h * 0.34], [450, h * 0.7], [500, h]];
      shape(g, base, top);
      g.save(); g.clip();
      for (let y = 0; y < h; y += R(9, 22)) { g.fillStyle = pick([light, dark, base]); g.globalAlpha = 0.6; g.fillRect(0, y, w, R(3, 10)); }
      for (let i = 0; i < 60; i++) { g.globalAlpha = 0.35; g.fillStyle = dark; g.fillRect(R(0, w), R(0, h), R(3, 8), R(20, 70)); }
      g.globalAlpha = 0.3; shape(g, '#000', [[300, 0], [512, 0], [512, h], [380, h]]); g.restore();
    };
    const sailboat = (g, w, h) => {
      shape(g, '#ffffff', [[128, 20], [128, 195], [45, 195]]); shape(g, '#e2e8f0', [[136, 50], [136, 195], [215, 195]]);
      shape(g, '#1e3a8a', [[25, 208], [232, 208], [200, 248], [60, 248]]); g.fillStyle = '#78350f'; g.fillRect(128, 14, 6, 196);
    };
    const neonSign = (text, col) => (g, w, h) => {
      g.fillStyle = '#0d0820'; g.fillRect(8, 8, w - 16, h - 16);
      g.shadowColor = col; g.shadowBlur = 24;
      stroke(g, col, 7, () => g.rect(16, 16, w - 32, h - 32));
      g.fillStyle = '#fff'; g.font = 'bold 74px sans-serif'; g.textAlign = 'center';
      [...text].forEach((ch, i) => g.fillText(ch, w / 2, 100 + i * 96));
    };
    const lamp = col => (g, w, h) => {
      g.fillStyle = '#334155'; g.fillRect(60, 60, 8, h - 60);
      const gr = g.createRadialGradient(64, 55, 0, 64, 55, 58); gr.addColorStop(0, '#fff'); gr.addColorStop(0.2, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 120);
    };
    const CARDS = {
      palmL: [512, 640, palm(-1)], palmR: [512, 640, palm(1)], cactus: [256, 512, saguaro],
      drybush: [256, 160, bush(['#9a7b3f', '#b89a55', '#6f5a2c'])], flowers: [256, 160, bush(['#2f7d32', '#43a047', '#1b5e20'], ['#f472b6', '#fb7185', '#fde047'])],
      redrock: [512, 320, rock('#b4572f', '#e08a52', '#7a3420')], searock: [512, 320, rock('#6b6f76', '#9aa0a8', '#44484f')],
      sail: [256, 256, sailboat], sign1: [128, 512, neonSign('ラーメン', '#ff2bd6')], sign2: [128, 512, neonSign('HOTEL', '#22d3ee')], sign3: [128, 512, neonSign('ネオン街', '#a3e635')],
      lampP: [128, 512, lamp('#ff4fd8')], lampC: [128, 512, lamp('#38e8ff')], lampW: [128, 512, lamp('#ffd27a')]
    };
    const SURF = {
      sand: [256, 256, g => { g.fillStyle = '#d9a866'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 1800, ['#c8945a', '#eabd7c', '#b98650'], 3); for (let y = 8; y < 256; y += 22) stroke(g, 'rgba(120,70,30,0.22)', 3, () => { g.moveTo(0, y); g.bezierCurveTo(80, y - 12, 170, y + 12, 256, y); }); }],
      concrete: [256, 256, g => { g.fillStyle = '#5b6270'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 1500, ['#4b5260', '#6b7280', '#3f4550'], 4); g.fillStyle = '#343a45'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); g.fillStyle = '#d9a406'; g.fillRect(120, 0, 6, 256); }],
      cyber: [256, 256, g => { g.fillStyle = '#100b1e'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 500, ['#1d1438', '#2a1b4d'], 6); g.fillStyle = '#7c3aed'; g.fillRect(0, 0, 256, 3); g.fillStyle = '#0e7490'; g.fillRect(0, 0, 3, 256); }],
      meadow: [256, 256, g => { g.fillStyle = '#7f9a4e'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 2600, ['#6b8a3c', '#97b060', '#c9b27a'], 4); }],
      water: [256, 256, g => { g.fillStyle = '#0f7396'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const x = R(0, 256), y = R(0, 256); stroke(g, pick(['#1691b5', '#0a5874', '#7fd4e8']), R(1, 2.5), () => { g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 18, y); }); } }],
      shed: [256, 128, g => { g.fillStyle = '#8796a8'; g.fillRect(0, 0, 256, 128); for (let x = 0; x < 256; x += 8) { g.fillStyle = '#6f7e91'; g.fillRect(x, 0, 3, 128); } g.fillStyle = '#9f2d20'; g.fillRect(0, 0, 256, 14); for (const x of [20, 105, 190]) { g.fillStyle = '#2b3442'; g.fillRect(x, 50, 48, 78); for (let y = 56; y < 128; y += 9) { g.fillStyle = '#44506a'; g.fillRect(x, y, 48, 2); } } }],
      villa: [256, 192, g => { g.fillStyle = '#f7ead3'; g.fillRect(0, 0, 256, 192); speckle(g, 256, 192, 500, ['#ecdcc0', '#fff6e3'], 4); for (const y of [30, 112]) for (const x of [26, 108, 190]) { g.fillStyle = '#1e5f8a'; g.fillRect(x, y, 40, 50); g.fillStyle = '#9fd3ee'; g.fillRect(x + 5, y + 5, 30, 40); g.fillStyle = '#c2410c'; g.fillRect(x - 6, y + 52, 52, 6); } }]
    };
    for (const [i, col] of ['#b5432a', '#1f5f99', '#27704a', '#c58a12', '#6d3a8c'].entries()) SURF['cont' + i] = [256, 128, g => {
      g.fillStyle = col; g.fillRect(0, 0, 256, 128);
      for (let x = 6; x < 256; x += 14) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 6, 5, 116); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + 5, 6, 3, 116); }
      g.fillStyle = '#e5e7eb'; g.font = 'bold 34px sans-serif'; g.fillText(['CITY LINE', 'NORDSEA', 'DRIVE CO', 'PACIFIC', 'ORBITA'][i], 30, 60);
      speckle(g, 256, 128, 120, ['rgba(90,45,20,0.6)'], 6); stroke(g, '#111827', 6, () => g.rect(0, 0, 256, 128));
    }];
    for (const [i, col] of ['#ff2bd6', '#22d3ee', '#fde047'].entries()) SURF['tower' + i] = [128, 512, g => {
      g.fillStyle = '#171130'; g.fillRect(0, 0, 128, 512);
      for (let y = 10; y < 500; y += 18) for (let x = 8; x < 120; x += 16) if (Math.random() < 0.55) { g.fillStyle = pick([col, '#fef3c7', '#7dd3fc', col]); g.globalAlpha = R(0.35, 1); g.fillRect(x, y, 10, 9); }
      g.globalAlpha = 1; g.fillStyle = col; g.fillRect(0, 0, 128, 7); g.fillRect(2, 0, 4, 512);
    }];
    const texMats = {};
    function texMat(key) {
      if (texMats[key]) return texMats[key];
      const card = CARDS[key], [w, h, draw] = card || SURF[key], map = canvasTex(w, h, draw);
      const m = new THREE.MeshBasicMaterial({ map, alphaTest: card ? 0.45 : 0, side: card ? THREE.DoubleSide : THREE.FrontSide });
      // neon and lamps keep glowing at night, everything else dims with the daylight
      if (!/^(sign|lamp|tower|cyber)/.test(key)) fx.cards.push(m);
      if (key === 'water') { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(5, 3); fx.water = map; }
      return (texMats[key] = m);
    }
    function groundMat(key, rx, ry) {
      const [w, h, draw] = SURF[key], map = canvasTex(w, h, draw);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(rx, ry);
      return new THREE.MeshStandardMaterial({ map, roughness: key === 'cyber' ? 0.35 : 0.95, metalness: key === 'cyber' ? 0.4 : 0 });
    }
    Object.assign(newGround, { port: groundMat('concrete', 10, 3), desert: groundMat('sand', 9, 2), neon: groundMat('cyber', 14, 3), coast: groundMat('meadow', 10, 3) });

    // part: [w, h, d, x, y, z, texture, shape]  shape 4 = facing card, 5 = crossed card (both stand on y)
    const card = (key, w, h, x = 0, y = 0, z = 0, cross = true) => [w, h, w, x, y, z, key, cross ? 5 : 4];
    const cluster = (key, n, w, h, spread) => Array.from({ length: n }, () => { const k = R(0.7, 1.25); return card(key, w * k, h * k, R(-spread, spread), 0, R(-spread * 2, spread * 2)); });
    Object.assign(MODELS, {
      aPalms: () => [card(pick(['palmL', 'palmR']), 8, R(9, 12)), card(pick(['palmL', 'palmR']), 6, R(6, 8), R(2, 3), 0, R(3, 6)), ...cluster('flowers', 3, 2.4, 1.5, 2)],
      aFlowers: () => cluster('flowers', 5, 2.6, 1.6, 2.5),
      aVilla: () => [[8,6,9,0,3,0,'villa'],[9,2.6,10,0,7.3,0,0xc2410c,3],[5,3.6,5,1,1.8,7,'villa'],[5.8,1.8,5.8,1,4.5,7,0xb45309,3],card('palmR',6,8,-5,0,4),...cluster('flowers',3,3,1.8,3).map(p=>(p[3]-=5,p))],
      aBeach: () => [card('searock',R(6,11),R(3,6),0,-0.3),card('searock',4,2,5,-0.2,6),card('sail',7,7,-14,0,R(-9,9),false)],
      aCactus: () => [card('cactus', 3, R(5, 8)), ...cluster('drybush', 3, 2.2, 1.3, 3)],
      aScrub: () => [...cluster('drybush', 4, 2, 1.2, 2.5), card('redrock', 3, 1.6, 1, -0.1, 3)],
      aRocks: () => [card('redrock', R(18, 30), R(10, 18), 0, -0.3), card('redrock', 9, 5, R(-8, 8), -0.2, 9), card('cactus', 2.4, 5, -9, 0, 6)],
      aArch: () => [[6,13,7,-17,6.5,0,0xa84e2c],[6,13,7,17,6.5,0,0xa84e2c],[42,3.6,6,0,14.5,0,0xb4572f],[30,2,5,-2,17,0,0xc2673a],card('redrock',13,9,-20,0,3.6,false),card('redrock',13,9,20,0,3.6,false)],
      aContainers: () => Array.from({ length: 8 }, (_, i) => [2.6,2.6,6.2,(i%3)*2.7-2.7,1.3+Math.floor(i/3)*2.6,R(-0.3,0.3),'cont'+Math.floor(R(0,5))]).filter((p,i)=>i<3||Math.random()<0.75),
      aShed: () => [[13,7,24,0,3.5,0,'shed'],[14,2.4,25,0,8.1,0,0x475569,3],card('lampW',1.6,9,-8,0,10,false)],
      aLamp: () => [card('lampW', 2, 10, 0, 0, 0, false), [0.8,1,0.8,1.5,0.5,2,0x1f2937,1], [0.8,1,0.8,2.4,0.5,3,0xb91c1c,1]],
      aGantry: () => [[1.4,15,1.6,-18,7.5,0,0xf59e0b],[1.4,15,1.6,18,7.5,0,0xf59e0b],[38,1.6,2.4,0,15.6,0,0xf59e0b],[38,0.2,2.6,0,14.7,0,0x111827],[3,1.6,3,-5,14,0,0x1f2937],[0.12,2.6,0.12,-5,12,0,0x111827],[2.6,2.4,6,-5,10.6,0,'cont1'],...[-18,18].flatMap(x=>[[2.4,1,4,x,0.5,0,0x1f2937],card('lampW',1.4,3,x,15.6,0,false)])],
      aTower: () => { const h = R(18, 40), w = R(7, 11), k = 'tower' + Math.floor(R(0, 3)); return [[w,h,w+3,0,h/2,0,k],[w*0.7,6,w*0.7,0,h+3,0,k],[0.25,7,0.25,0,h+9,0,0x64748b],card(pick(['sign1','sign2','sign3']),2.4,9.6,0,h*0.25,w/2+1.8,false)]; },
      aStreet: () => [card(pick(['lampP', 'lampC']), 2.4, 7, 0, 0, -6, false), card(pick(['sign1', 'sign2', 'sign3']), 1.8, 7.2, 1.5, 1.5, 4, false), [3,2.6,4,3,1.3,8,0x2e1065],[3.4,0.3,4.4,3,2.8,8,0xec4899,0,1]],
      aGate: () => [[0.8,11,0.8,-15,5.5,0,0x1e1b4b],[0.8,11,0.8,15,5.5,0,0x1e1b4b],[31,0.35,0.35,0,11,0,0x22d3ee,0,1],[31,0.2,0.2,0,9.6,0,0xd946ef,0,1],...[-15,15].map(x=>[0.3,11,0.3,x*0.95,5.5,0,0xd946ef,0,1]),card('sign2',1.6,6.4,-8,11,0,false),card('sign1',1.6,6.4,8,11,0,false)]
    });
    // near layer on every chunk, mid landmarks at intervals, far silhouettes; "every" = landmark over the road
    DECOR.port = [['aLamp',.8,13.5,0,-1],['aLamp',.5,13.5,0,1],['aContainers',.9,21,0,-1],['aContainers',.8,22,0,1],['aContainers',.5,31,0],['aShed',.3,45,0],['portcrane',.14,40,0,1],['ship',.12,66,-1,-1],['gulls',.25,18,13],['forksite',.18,23,0]];
    DECOR.desert = [['aScrub',1,16,0,-1],['aScrub',1,16,0,1],['aCactus',.7,22,0,-1],['aCactus',.7,22,0,1],['aRocks',.35,48,0],['gasstation',.05,26,0],['oilpump',.12,32,0],['bones',.12,15,0]];
    DECOR.neon = [['aStreet',.9,13,0,-1],['aStreet',.9,13,0,1],['aTower',1,24,0,-1],['aTower',1,24,0,1],['aTower',.8,44,0],['monorail',1,35,0,-1]];
    DECOR.coast = [['sea',1,48,0,-1],['aBeach',.5,30,0,-1],['aPalms',.8,15,0,-1],['aPalms',.6,16,0,1],['aFlowers',.9,14,0,1],['aVilla',.3,27,0,1],['aRocks',.2,55,0,1],['lighthouse',.05,26,0,1],['gulls',.2,20,10,-1],['cafe',.1,21,0,1]];
    const LANDMARK = { port: ['aGantry', 8], desert: ['aArch', 11], neon: ['aGate', 5] };

    function decorate(props, biome, chunkNo) {
      const lm = LANDMARK[biome];
      for (const [name, chance, dist, y, fixed] of [...(DECOR[biome] || []), ...(lm && chunkNo % lm[1] === 0 ? [[lm[0], 1, 0, 0, 1]] : [])]) {
        if (Math.random() > chance) continue;
        const side = fixed || (Math.random() < 0.5 ? -1 : 1), model = new THREE.Group();
        for (const [w, h, d, x, py, z, color, shape, glow] of MODELS[name]()) {
          const m = takeMesh(unitGeo[shape || 0], paint(color, glow || 0));
          m.scale.set(w, h, d); m.position.set(x * (name === 'portcrane' ? side : 1), py, z); m.castShadow = !y && w < 12 && !(shape >= 4);
          model.add(m);
        }
        model.position.set(side * dist, y, (Math.random() - 0.5) * (name === 'sea' || (lm && name === lm[0]) ? 0 : 24));
        if (name.endsWith('site')) {
          // clear whatever stands where the site goes
          for (const o of props.children.slice()) {
            if (o.position.x * side > 15 && o.position.x * side < 28 && Math.abs(o.position.z - model.position.z) < 9) props.remove(o);
          }
        }
        props.add(model);
      }
    }

    // Mountain body around the tunnel; its front face forms the portal
    let hillGeo = null;
    function addTunnelHill(props) {
      if (!hillGeo) {
        const pts = [[-75,-1],[-48,20],[-30,18],[-14,32],[2,24],[18,36],[38,19],[75,-1],[12.3,-1],[12.3,10.2],[-12.3,10.2],[-12.3,-1]];
        hillGeo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: CH, bevelEnabled: false }).translate(0, 0, -CH / 2);
        sharedGeoms.add(hillGeo);
      }
      const hill = takeMesh(hillGeo, paint(0x5f665c, 0));
      hill.userData.noBake = true;
      props.add(hill);
    }

    function updateRoadAndSides(chunk, worldZ, biome) {
      if (!unitGeo[5]) unitGeo[5] = window.CityDrive.mudlockTech.mergeGeometries([unitGeo[4].clone(), unitGeo[4].clone().rotateY(Math.PI / 2)]);
      unitGeo.forEach(g => sharedGeoms.add(g));
      const baseY = terrain.getRoadHeight(worldZ);
      const baseCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ) : 0;
      const { road, groundL, groundR } = chunk.userData;
      road.material = (biome === 'tunnel') ? tunnelRoadMat : sharedTex.roadMat;

      // Deform road mesh vertices cleanly in Y (elevation) and X (smooth curve)
      const rPos = road.geometry.attributes.position;
      if (!road.userData.baseX) {
        road.userData.baseX = new Float32Array(rPos.count);
        for (let i = 0; i < rPos.count; i++) road.userData.baseX[i] = rPos.getX(i);
      }
      const rBaseX = road.userData.baseX;
      for (let i = 0; i < rPos.count; i++) {
        const lz = rPos.getZ(i);
        const h = terrain.getRoadHeight(worldZ + lz) - baseY;
        const cx = (terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ + lz) : 0) - baseCurveX;
        rPos.setX(i, rBaseX[i] + cx);
        rPos.setY(i, h + 0.02);
      }
      rPos.needsUpdate = true;
      road.geometry.computeVertexNormals();

      const showGround = biome !== 'bridge' && biome !== 'broken_bridge';
      const cPos = terrain.getCyclePos ? terrain.getCyclePos(worldZ) : 0;
      const isGapChunk = biome === 'broken_bridge' && cPos >= (terrain.RAMP_END - 8) && cPos <= (terrain.GAP_END + 2);
      if (chunk.userData.road) chunk.userData.road.visible = !isGapChunk;
      road.visible = !isGapChunk;
      groundL.visible = showGround;
      groundR.visible = showGround;
      if (!showGround) return;

      const gMat =
        newGround[biome] ? newGround[biome] :
        biome === 'city' ? sharedTex.groundCityMat :
        biome === 'tunnel' ? tunnelCeilMat :
        biome === 'fields' ? sharedTex.groundFieldMat :
        biome === 'village' ? sharedTex.groundVillageMat :
        biome === 'forest' ? sharedTex.groundForestMat :
        sharedTex.groundMountainMat;
      groundL.material = gMat;
      groundR.material = gMat;

      // Update left & right terrain planes (guaranteed ZERO overlap with road!)
      [groundL, groundR].forEach((mesh, idx) => {
        const side = idx === 0 ? -1 : 1;
        const pos = mesh.geometry.attributes.position;
        if (!mesh.userData.baseX) {
          mesh.userData.baseX = new Float32Array(pos.count);
          for (let i = 0; i < pos.count; i++) mesh.userData.baseX[i] = pos.getX(i);
        }
        const gBaseX = mesh.userData.baseX;
        for (let i = 0; i < pos.count; i++) {
          const origLx = gBaseX[i]; // local [-SIDE_W/2, +SIDE_W/2]
          const lz = pos.getZ(i);
          const cx = (terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ + lz) : 0) - baseCurveX;
          pos.setX(i, origLx + cx);
          const worldX = mesh.position.x + origLx;
          const distFromEdge = Math.max(0, Math.abs(worldX) - HALF_ROAD);
          let y = terrain.getRoadHeight(worldZ + lz) - baseY - 0.14;

          if (biome === 'mountains' && distFromEdge > 4) {
            y += Math.pow(distFromEdge - 4, 1.3) * 0.14;
          } else if ((biome === 'fields' || biome === 'forest') && distFromEdge > 6) {
            y += Math.sin((worldZ + lz) * 0.035 + worldX * 0.025) * 1.4 + (distFromEdge - 6) * 0.028;
          }
          // Keep immediate edge strictly below asphalt even after hills
          if (distFromEdge < 2.2) {
            y = Math.min(y, terrain.getRoadHeight(worldZ + lz) - baseY - 0.12);
          }
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      });
    }

    function buildChunk() {
      const g = new THREE.Group();

      const road = takeMesh(roadBaseGeo.clone(), sharedTex.roadMat);
      road.receiveShadow = true;
      road.userData.keepGeom = true;
      g.add(road);

      // Left ground covers [-146.1, -11.1], Right covers [+11.1, +146.1]
      const groundL = takeMesh(sideBaseGeo.clone(), sharedTex.groundCityMat);
      groundL.position.x = -(HALF_ROAD + 0.1 + SIDE_W * 0.5);
      groundL.userData.keepGeom = true;
      g.add(groundL);

      const groundR = takeMesh(sideBaseGeo.clone(), sharedTex.groundCityMat);
      groundR.position.x = (HALF_ROAD + 0.1 + SIDE_W * 0.5);
      groundR.userData.keepGeom = true;
      g.add(groundR);

      const props = new THREE.Group();
      g.add(props);

      g.userData = { road, groundL, groundR, props, biome: 'city' };
      return g;
    }

    // Lightweight geometry batcher: merges many tree/bough/sprite transforms into ONE Mesh per material!
    // Cuts draw calls in a dense forest chunk from ~2,200 down to ~7-9!
    function createForestBatch() {
      const buckets = new Map(); // material -> { pos:[], nrm:[], uv:[], idx:[], vOff:0 }
      const _mat4 = new THREE.Matrix4();
      const _nrm3 = new THREE.Matrix3();
      const _v = new THREE.Vector3();
      const _n = new THREE.Vector3();
      const _q = new THREE.Quaternion();
      const _s = new THREE.Vector3();
      const _p = new THREE.Vector3();
      const _e = new THREE.Euler();

      function pushGeo(mat, geo, px, py, pz, rx, ry, rz, sx, sy, sz, order) {
        let b = buckets.get(mat);
        if (!b) { b = { pos: [], nrm: [], uv: [], idx: [], vOff: 0 }; buckets.set(mat, b); }
        _e.set(rx || 0, ry || 0, rz || 0, order || 'XYZ');
        _q.setFromEuler(_e);
        _p.set(px, py, pz);
        _s.set(sx, sy, sz);
        _mat4.compose(_p, _q, _s);
        _nrm3.getNormalMatrix(_mat4);

        const gPos = geo.attributes.position;
        const gNrm = geo.attributes.normal;
        const gUv = geo.attributes.uv;
        const gIdx = geo.index;
        const off = b.vOff;

        for (let i = 0; i < gPos.count; i++) {
          _v.fromBufferAttribute(gPos, i).applyMatrix4(_mat4);
          b.pos.push(_v.x, _v.y, _v.z);
          if (gNrm) {
            _n.fromBufferAttribute(gNrm, i).applyMatrix3(_nrm3).normalize();
            b.nrm.push(_n.x, _n.y, _n.z);
          } else {
            b.nrm.push(0, 1, 0);
          }
          if (gUv) b.uv.push(gUv.getX(i), gUv.getY(i));
          else b.uv.push(0, 0);
        }
        if (gIdx) {
          for (let i = 0; i < gIdx.count; i++) b.idx.push(gIdx.getX(i) + off);
        } else {
          for (let i = 0; i < gPos.count; i++) b.idx.push(i + off);
        }
        b.vOff += gPos.count;
      }

      function flush(parent) {
        buckets.forEach((b, mat) => {
          if (b.pos.length === 0) return;
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
          g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
          g.setIndex(b.idx);
          g.computeBoundingSphere();
          const m = takeMesh(g, mat);
          m.matrixAutoUpdate = false;
          m.updateMatrix();
          parent.add(m);
        });
      }
      return { pushGeo, flush };
    }

    // Tapered drooping conifer bough card (full needle coverage without boxy width)
    const boughCardGeo = new THREE.PlaneGeometry(1.90, 2.40, 1, 2);
    boughCardGeo.translate(0, 1.38, 0);
    {
      const bp = boughCardGeo.attributes.position;
      for (let i = 0; i < bp.count; i++) {
        const y = bp.getY(i);
        const t = Math.max(0, Math.min(1, y / 2.85));
        bp.setZ(i, -t * t * 0.54); // natural heavy spruce droop
      }
      boughCardGeo.computeVertexNormals();
    }
    // Crossed full-tree sprite card (only 2 triangles per plane, 4 tris per tree!)
    const coniferSpriteGeo = new THREE.PlaneGeometry(7.2, 11.4, 1, 1);
    coniferSpriteGeo.translate(0, 5.6, 0);

    const coniferLimbGeo = new THREE.CylinderGeometry(0.03, 0.10, 1.65, 5);
    coniferLimbGeo.translate(0, 0.82, 0);
    const shrubCardGeo = new THREE.PlaneGeometry(2.5, 1.75, 1, 1);
    shrubCardGeo.translate(0, 0.82, 0);
    const treelineWallGeo = new THREE.PlaneGeometry(48, 17, 1, 1);
    treelineWallGeo.translate(0, 7.6, 0);

    const leafCardGeo = new THREE.PlaneGeometry(3.2, 3.2, 1, 1);
    const branchLimbGeo = new THREE.CylinderGeometry(0.08, 0.18, 2.8, 6);
    branchLimbGeo.translate(0, 1.4, 0);
    const spruceTrunkGeo = new THREE.CylinderGeometry(0.08, 0.34, 1.0, 6);
    spruceTrunkGeo.translate(0, 0.5, 0);

    // Fast batched crossed conifer sprite (used for Row 2, Row 3 & young understory saplings)
    function pushConiferSprite(batch, x, y, z, scale, species) {
      const mat = species === 2 ? sharedTex.pineSpriteMat : (species === 1 ? sharedTex.firSpriteMat : sharedTex.spruceSpriteMat);
      const sx = scale * (species === 2 ? (0.94 + Math.random() * 0.24) : (0.78 + Math.random() * 0.28));
      const sy = scale * (species === 2 ? (1.02 + Math.random() * 0.30) : (0.92 + Math.random() * 0.38));
      const yaw = Math.random() * Math.PI;
      // Two perpendicular planes -> full 3D silhouette from every driving angle, only 4 triangles!
      batch.pushGeo(mat, coniferSpriteGeo, x, y, z, 0, yaw, 0, sx, sy, 1);
      batch.pushGeo(mat, coniferSpriteGeo, x, y, z, 0, yaw + Math.PI * 0.5, 0, sx * 0.94, sy, 1);
    }

    // Fast batched understory shrub (2 crossed planes = 4 tris!)
    function addUnderstoryShrub(targetOrBatch, x, y, z, scale = 1) {
      const s = scale * (0.78 + Math.random() * 0.48);
      const yaw0 = Math.random() * Math.PI;
      if (targetOrBatch.pushGeo) {
        targetOrBatch.pushGeo(sharedTex.understoryMat, shrubCardGeo, x, y, z, 0, yaw0, 0, s, s, 1);
        targetOrBatch.pushGeo(sharedTex.understoryMat, shrubCardGeo, x, y, z, 0, yaw0 + Math.PI * 0.5, 0, s * 0.92, s * 0.95, 1);
        return;
      }
      const g = new THREE.Group();
      for (let i = 0; i < 2; i++) {
        const c = takeMesh(shrubCardGeo, sharedTex.understoryMat);
        c.rotation.y = yaw0 + i * Math.PI * 0.5;
        c.scale.set(s, s, s);
        g.add(c);
      }
      g.position.set(x, y, z);
      targetOrBatch.add(g);
    }

    // Optimized Hero 3D Conifer (Row 1 roadside):
    //   kind 0 = Norway Spruce (ель), kind 1 = Silver Fir (пихта), kind 2 = Scots Pine (сосна)
    //   Uses narrow drooping bough cards + real 3D wooden branches, batched directly when `batch` is passed!
    function addTallSpruce(props, x, y, z, scale = 1, kind, batch) {
      const k = kind !== undefined ? kind : (Math.random() < 0.45 ? 0 : (Math.random() < 0.55 ? 2 : 1));
      const sc = scale * (0.86 + Math.random() * 0.44);
      const push = (mat, geo, px, py, pz, rx, ry, rz, sx, sy, sz, order) => {
        if (batch) {
          batch.pushGeo(mat, geo, x + px, y + py, z + pz, rx, ry, rz, sx, sy, sz, order);
        } else {
          const m = takeMesh(geo, mat);
          m.position.set(x + px, y + py, z + pz);
          m.rotation.order = order || 'XYZ';
          m.rotation.set(rx || 0, ry || 0, rz || 0);
          m.scale.set(sx, sy, sz);
          props.add(m);
        }
      };

      if (k === 2) {
        // ---- SCOTS PINE (СОСНА): bare cinnamon trunk + lush upper core + 4 real wooden limbs + needle tufts ----
        const totalH = (11.2 + Math.random() * 4.4) * sc;
        push(sharedTex.pineTrunkRedMat, spruceTrunkGeo, 0, 0, 0, 0, 0, 0, sc * 0.96, totalH * 0.90, sc * 0.96);

        // Ultra-cheap 4-tri crossed pine silhouette core for dense natural crown volume (0 extra draw calls!)
        const coreYaw = Math.random() * Math.PI;
        const coreSy = totalH / 11.4;
        push(sharedTex.pineSpriteMat, coniferSpriteGeo, 0, 0, 0, 0, coreYaw, 0, sc * 0.96, coreSy, 1);
        push(sharedTex.pineSpriteMat, coniferSpriteGeo, 0, 0, 0, 0, coreYaw + Math.PI * 0.5, 0, sc * 0.92, coreSy, 1);

        const pMat = Math.random() > 0.45 ? sharedTex.pineBranchMat : sharedTex.pineBranchWarmMat;
        const limbCount = 4;
        for (let li = 0; li < limbCount; li++) {
          const tf = li / (limbCount - 1);
          const ang = li * 2.15 + Math.random() * 0.55;
          const attachY = totalH * (0.56 + tf * 0.28);
          const limbTilt = 0.95 + (1 - tf) * 0.30;
          const limbLen = sc * (1.42 - tf * 0.36);

          // Real visible sturdy wooden pine limb
          push(sharedTex.pineTrunkRedMat, coniferLimbGeo, 0, attachY, 0, limbTilt, ang, 0, sc * 1.05, limbLen, sc * 1.05, 'YXZ');

          const rOut = Math.sin(limbTilt) * limbLen * 1.38;
          const yOut = attachY + Math.cos(limbTilt) * limbLen * 1.25;
          const lx = Math.sin(ang) * rOut;
          const lz = Math.cos(ang) * rOut;
          push(pMat, boughCardGeo, lx, yOut, lz, 1.36, ang - 0.65, 0, sc * 1.05, sc * 0.96, sc * 1.0);
          push(sharedTex.pineBranchDarkMat, boughCardGeo, lx, yOut - 0.08 * sc, lz, 1.40, ang + 0.78, 0, sc * 0.98, sc * 0.90, sc * 0.96);
        }
        // Rich crown cap tufts at top
        push(pMat, boughCardGeo, 0, totalH * 0.88, 0, 1.18, coreYaw, 0, sc * 1.02, sc * 0.92, sc * 1.0);
        push(sharedTex.pineBranchDarkMat, boughCardGeo, 0, totalH * 0.90, 0, 1.24, coreYaw + 2.1, 0, sc * 0.96, sc * 0.88, sc * 0.96);
      } else {
        // ---- NORWAY SPRUCE (ЕЛЬ, k=0) OR SILVER FIR (ПИХТА, k=1) ----
        const isFir = (k === 1);
        const totalH = (isFir ? (9.4 + Math.random() * 3.8) : (10.5 + Math.random() * 4.4)) * sc;
        const bMat = isFir ? sharedTex.pineBranchBlueMat : (Math.random() > 0.35 ? sharedTex.pineBranchMat : sharedTex.pineBranchDarkMat);
        const altMat = sharedTex.pineBranchDarkMat;

        push(sharedTex.treeTrunkMat, spruceTrunkGeo, 0, 0, 0, 0, 0, 0, sc * 0.95, totalH * 0.96, sc * 0.95);

        // Ultra-cheap 4-tri inner silhouette core (matches Row 2/3 sprites so Row 1 NEVER looks bald!)
        const coreMat = isFir ? sharedTex.firSpriteMat : sharedTex.spruceSpriteMat;
        const coreYaw = Math.random() * Math.PI;
        const coreSy = totalH / 11.4;
        const coreSx = sc * (isFir ? 0.88 : 0.82);
        push(coreMat, coniferSpriteGeo, 0, 0, 0, 0, coreYaw, 0, coreSx, coreSy, 1);
        push(coreMat, coniferSpriteGeo, 0, 0, 0, 0, coreYaw + Math.PI * 0.5, 0, coreSx * 0.96, coreSy, 1);

        // 4 crisp conical tiers of protruding 3D drooping boughs + visible wooden branches around the dense 4-tri core!
        const tierCount = 4;
        const startH = totalH * (isFir ? 0.16 : 0.20);
        const droopBase = isFir ? 1.14 : 1.08;

        for (let ti = 0; ti < tierCount; ti++) {
          const tf = ti / (tierCount - 1);
          const ty = startH + tf * (totalH * 0.66);
          const branchCount = 3;
          const bScale = sc * (isFir ? 1.14 : 1.08) * (1.0 - tf * 0.62);
          const yawOff = ti * 0.68 + Math.random() * 0.32;
          const droop = droopBase - tf * 0.20;
          const useMat = (ti % 2 === 0) ? bMat : altMat;

          // 3 visible wooden branch stubs on lower 3 tiers
          if (ti < 3) {
            for (let wi = 0; wi < 3; wi++) {
              const wang = yawOff + (wi / 3) * Math.PI * 2;
              push(sharedTex.treeTrunkMat, coniferLimbGeo, 0, ty - 0.14 * sc, 0, droop + 0.10, wang, 0, sc * (0.90 - tf * 0.35), bScale * 0.78, sc * (0.90 - tf * 0.35), 'YXZ');
            }
          }

          for (let bi = 0; bi < branchCount; bi++) {
            const ang = yawOff + (bi / branchCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
            push(useMat, boughCardGeo, 0, ty, 0, droop, ang, 0, bScale, bScale * 1.06, bScale, 'YXZ');
          }
        }
        // Sharp crossed apex spire
        push(bMat, boughCardGeo, 0, totalH * 0.84, 0, 0, 0, 0, sc * 0.42, sc * 0.78, sc * 0.42);
        push(bMat, boughCardGeo, 0, totalH * 0.84, 0, 0, Math.PI * 0.5, 0, sc * 0.42, sc * 0.78, sc * 0.42);
      }
    }

        // Realistic broadleaf / deciduous tree (oak, white-bark birch, golden autumn maple)
    function addDeciduousTree(props, x, y, z, scale = 1, kind) {
      const g = new THREE.Group();
      const sc = scale * (0.82 + Math.random() * 0.52);
      const k = kind !== undefined ? kind : Math.floor(Math.random() * 3); // 0=oak, 1=birch, 2=autumn maple
      const barkMat = k === 1 ? sharedTex.birchBarkMat : sharedTex.treeTrunkMat;
      const leafMat = k === 1 ? sharedTex.leafBirchMat : (k === 2 ? sharedTex.leafAutumnMat : sharedTex.leafOakMat);
      const trunkH = (k === 1 ? 4.8 : 4.2) * sc;

      const trunk = takeMesh(spruceTrunkGeo, barkMat);
      trunk.scale.set(sc * (k === 1 ? 0.78 : 1.18), trunkH, sc * (k === 1 ? 0.78 : 1.18));
      g.add(trunk);

      // 3 angled real wooden limbs radiating from upper trunk
      const limbCount = 3;
      const crownCenters = [[0, trunkH + 1.4 * sc, 0]];
      for (let li = 0; li < limbCount; li++) {
        const ang = (li / limbCount) * Math.PI * 2 + Math.random() * 0.6;
        const limb = takeMesh(branchLimbGeo, barkMat);
        limb.position.set(0, trunkH * 0.74, 0);
        limb.rotation.order = 'YXZ';
        limb.rotation.y = ang;
        limb.rotation.x = 0.55 + Math.random() * 0.25;
        limb.scale.set(sc * 0.85, sc * (0.75 + Math.random() * 0.35), sc * 0.85);
        g.add(limb);

        const tipR = 1.6 * sc;
        crownCenters.push([
          Math.sin(ang) * tipR,
          trunkH * 0.92 + (1.0 + Math.random() * 0.7) * sc,
          Math.cos(ang) * tipR
        ]);
      }

      // Crossed alpha-cutout leaf cluster cards around each branch tip (airborne sunlit canopy with real sky gaps!)
      for (const [cx, cy, cz] of crownCenters) {
        const cScale = sc * (0.95 + Math.random() * 0.45);
        for (let ci = 0; ci < 3; ci++) {
          const card = takeMesh(leafCardGeo, leafMat);
          card.position.set(
            cx + (Math.random() - 0.5) * 0.65 * sc,
            cy + (Math.random() - 0.5) * 0.55 * sc,
            cz + (Math.random() - 0.5) * 0.65 * sc
          );
          card.rotation.set(
            (Math.random() - 0.5) * 0.55,
            (ci * Math.PI) / 3 + Math.random() * 0.4,
            (Math.random() - 0.5) * 0.35
          );
          card.scale.set(cScale, cScale, cScale);
          g.add(card);
        }
      }

      g.position.set(x, y, z);
      props.add(g);
    }

    function addCow(props, x, y, z) {
      const cow = new THREE.Group();
      const bodyMat = Math.random() > 0.3 ? sharedTex.cowWhiteMat : sharedTex.cowBrownMat;
      const body = takeMesh(cowBodyGeo, bodyMat);
      body.position.y = 0.92;
      const head = takeMesh(cowHeadGeo, bodyMat);
      head.position.set(0, 1.12, -1.05);
      const spot = takeMesh(bldgBoxGeo, sharedTex.cowSpotMat);
      spot.scale.set(0.99, 0.46, 0.65);
      spot.position.set(0, 1.0, 0.15);
      [[-0.32, -0.58], [0.32, -0.58], [-0.32, 0.58], [0.32, 0.58]].forEach(([lx, lz]) => {
        const leg = takeMesh(cowLegGeo, sharedTex.cowSpotMat);
        leg.position.set(lx, 0.31, lz);
        cow.add(leg);
      });
      cow.add(body, head, spot);
      cow.position.set(x, y, z);
      cow.rotation.y = Math.random() * Math.PI * 2;
      props.add(cow);
    }

    function addShoppingMall(props, side, worldZ, baseY) {
      const bx = side * 30;
      const ly = terrain.getRoadHeight(worldZ) - baseY;
      const mall = takeMesh(bldgBoxGeo, getCityMatsByIndex(terrain.getCityTypeIndexAtZ(worldZ))[0]);
      mall.scale.set(18, 16, 30);
      mall.position.set(bx, ly + 8, 0);
      const canopy = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
      canopy.scale.set(6, 0.6, 16);
      canopy.position.set(bx - side * 10.5, ly + 4.8, 0);
      const sign = takeMesh(welcomeBoardGeo, sharedTex.mallSignMat);
      sign.scale.set(0.75, 0.72, 1);
      sign.position.set(bx - side * 9.3, ly + 11.5, 0);
      sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      props.add(mall, canopy, sign);
    }

    function addAmusementPark(props, side, worldZ, baseY) {
      const bx = side * 32;
      const ly = terrain.getRoadHeight(worldZ) - baseY;
      // A-frame support legs
      const legL = takeMesh(bldgBoxGeo, sharedTex.steelBridgeMat);
      legL.scale.set(0.9, 14, 0.9);
      legL.position.set(bx, ly + 6.5, -3.5); legL.rotation.x = 0.25;
      const legR = legL.clone(); legR.position.z = 3.5; legR.rotation.x = -0.25;
      const rotor = new THREE.Group();
      rotor.position.set(bx, ly + 13.5, 0);
      rotor.rotation.y = Math.PI / 2;
      const rim = takeMesh(ferrisWheelGeo, sharedTex.ferrisRimMat);
      rotor.add(rim);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const spoke = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
        spoke.scale.set(0.22, 19, 0.22);
        spoke.rotation.z = ang;
        rotor.add(spoke);
        const cab = takeMesh(ferrisCabGeo, sharedTex.ferrisCabColors[i % sharedTex.ferrisCabColors.length]);
        cab.position.set(Math.cos(ang) * 9.5, Math.sin(ang) * 9.5, 0);
        rotor.add(cab);
      }
      props.add(legL, legR, rotor);
      ferrisRotors.push({ rotor, spd: 0.42 });
    }

    function addCityPlaza(props, side, worldZ, baseY) {
      const bx = side * 26;
      const ly = terrain.getRoadHeight(worldZ) - baseY;
      const tile = takeMesh(new THREE.PlaneGeometry(18, 28), sharedTex.plazaTileMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(bx, ly + 0.08, 0);
      const basin = takeMesh(fountainBasinGeo, sharedTex.curbMat);
      basin.position.set(bx, ly + 0.45, 0);
      const water = takeMesh(new THREE.CylinderGeometry(3.6, 3.6, 0.2, 12), sharedTex.fountainWaterMat);
      water.position.set(bx, ly + 0.85, 0);
      const jet = takeMesh(fountainJetGeo, sharedTex.fountainWaterMat);
      jet.position.set(bx, ly + 2.6, 0);
      props.add(tile, basin, water, jet);
    }

    function addSawmill(props, side, worldZ, baseY) {
      const bx = side * 28;
      const ly = terrain.getRoadHeight(worldZ) - baseY;
      const shed = takeMesh(bldgBoxGeo, sharedTex.sawmillWoodMat);
      shed.scale.set(10, 5.2, 14);
      shed.position.set(bx, ly + 2.6, 0);
      const roof = takeMesh(houseRoofGeo, sharedTex.roofSlateMat);
      roof.scale.set(1.6, 0.8, 2.3);
      roof.position.set(bx, ly + 6.3, 0);
      props.add(shed, roof);
      // Stacked log piles
      for (let i = 0; i < 4; i++) {
        const log = takeMesh(logGeo, sharedTex.treeTrunkMat);
        log.position.set(bx - side * 7.2, ly + 0.35 + (i > 1 ? 0.52 : 0), (i % 2 === 0 ? -2.2 : 2.2));
        props.add(log);
      }
    }

    function addRoadSign(props, x, y, z, mat) {
      const post = takeMesh(signPostGeo, sharedTex.lampPoleMat);
      post.position.set(x, y + 1.4, z);
      const face = takeMesh(signFaceGeo, mat);
      face.position.set(x, y + 2.85, z + 0.08);
      props.add(post, face);
    }

    const crossAvenueGeo = new THREE.PlaneGeometry(160, 22);
    const interBoxGeo = new THREE.PlaneGeometry(22.4, 22.4);
    const sideCrosswalkGeo = new THREE.PlaneGeometry(21.2, 4.4);
    const mainCrosswalkGeo = new THREE.PlaneGeometry(21.4, 4.6);
    const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x151921, roughness: 0.86, metalness: 0.10 });
    const tunnelCeilMat = new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.90, metalness: 0.08 });
    const tunnelPortalMat = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.78, metalness: 0.16 });
    const tunnelStripMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
    const tunnelReflectorMat = new THREE.MeshBasicMaterial({ color: 0xffa726 });
    const tunnelCurbMat = new THREE.MeshStandardMaterial({ color: 0x6c7785, map: sharedTex.curbMat.map, normalMap: sharedTex.curbNormalTex || null, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.82, metalness: 0.08, envMapIntensity: 0.3 });
    const tunnelRoadMat = new THREE.MeshStandardMaterial({
      map: sharedTex.asphaltTex,
      normalMap: sharedTex.asphaltNormalTex || null,
      roughness: 0.86,
      metalness: 0.08,
      envMapIntensity: 0.18,
      color: 0xd8dde6
    });
    const busShelterGlassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.42, roughness: 0.12, metalness: 0.35 });
    const pedJacketMats = [
      new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 })
    ];
    const pedSkinMat = new THREE.MeshStandardMaterial({ color: 0xd4a684, roughness: 0.82 });
    const pedPantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.90 });


    const hydrantRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
    const hydrantYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.35 });
    const kioskGlassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0xffe49e, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.2 });

    function addFireHydrant(props, x, y, z, cityId) {
      const h = new THREE.Group();
      const mat = cityId === 'oldtown' ? hydrantRedMat : (Math.random() > 0.35 ? hydrantRedMat : hydrantYellowMat);
      const body = takeMesh(new THREE.CylinderGeometry(0.16, 0.19, 0.72, 8), mat);
      body.position.y = 0.36; h.add(body);
      const cap = takeMesh(new THREE.SphereGeometry(0.18, 8, 6), mat);
      cap.position.y = 0.74; h.add(cap);
      const noz = takeMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.48, 6), mat);
      noz.rotation.z = Math.PI * 0.5; noz.position.y = 0.46; h.add(noz);
      const base = takeMesh(new THREE.CylinderGeometry(0.24, 0.26, 0.10, 8), mat);
      base.position.y = 0.05; h.add(base);
      h.position.set(x, y, z);
      props.add(h);
    }

    const kioskCache = {};
    function getKioskAssets(cityId) {
      if (kioskCache[cityId]) return kioskCache[cityId];

      const isNeon = cityId === 'neon';
      const isOld = cityId === 'oldtown';

      // 1) Interior lit showcase window (shelves, bottles, coffee cups, magazines, snacks, glass sheen)
      const dc = document.createElement('canvas');
      dc.width = 256; dc.height = 128;
      const dctx = dc.getContext('2d');
      const ig = dctx.createLinearGradient(0, 0, 0, 128);
      ig.addColorStop(0, isNeon ? '#2d1b69' : (isOld ? '#ffe9be' : '#fff5db'));
      ig.addColorStop(1, isNeon ? '#140b30' : (isOld ? '#9c6b3a' : '#8b6a48'));
      dctx.fillStyle = ig; dctx.fillRect(0, 0, 256, 128);

      // Shelves
      dctx.fillStyle = isNeon ? '#4c1d95' : '#4a2e19';
      [40, 74, 108].forEach(sy => dctx.fillRect(8, sy, 240, 5));

      // Stocked items (bottles, boxes, magazines, coffee cups)
      const itemCols = isNeon
        ? ['#22d3ee', '#f472b6', '#a78bfa', '#34d399', '#facc15']
        : ['#ef4444', '#f59e0b', '#38bdf8', '#22c55e', '#f8fafc', '#fb7185'];
      for (let row = 0; row < 3; row++) {
        const sy = 40 + row * 34;
        for (let x = 14; x < 238; x += 14) {
          const h = 12 + ((x * 7 + row * 13) % 14);
          dctx.fillStyle = itemCols[(x + row * 3) % itemCols.length];
          dctx.fillRect(x, sy - h, 9, h);
          dctx.fillStyle = 'rgba(255,255,255,0.45)';
          dctx.fillRect(x + 1, sy - h + 2, 2, Math.max(3, h - 5));
        }
      }

      // Warm hanging lamp glow
      const lg = dctx.createRadialGradient(128, 12, 4, 128, 18, 110);
      lg.addColorStop(0, isNeon ? 'rgba(232,121,249,0.55)' : 'rgba(255,244,196,0.65)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      dctx.fillStyle = lg; dctx.fillRect(0, 0, 256, 128);

      // Glass window frame & diagonal specular sheen
      dctx.strokeStyle = isNeon ? '#ec4899' : '#262626';
      dctx.lineWidth = 6; dctx.strokeRect(3, 3, 250, 122);
      dctx.fillStyle = 'rgba(255,255,255,0.16)';
      dctx.beginPath(); dctx.moveTo(28, 0); dctx.lineTo(68, 0); dctx.lineTo(18, 128); dctx.lineTo(-10, 128); dctx.closePath(); dctx.fill();
      dctx.beginPath(); dctx.moveTo(155, 0); dctx.lineTo(180, 0); dctx.lineTo(130, 128); dctx.lineTo(105, 128); dctx.closePath(); dctx.fill();

      const dispTex = new THREE.CanvasTexture(dc);
      const dispMat = new THREE.MeshStandardMaterial({
        map: dispTex, roughness: 0.22, metalness: 0.15,
        emissiveMap: dispTex, emissive: new THREE.Color(isNeon ? 0xe879f9 : 0xffdf9e),
        emissiveIntensity: isNeon ? 0.85 : 0.55
      });

      // 2) Striped awning texture
      const ac = document.createElement('canvas');
      ac.width = 256; ac.height = 64;
      const actx = ac.getContext('2d');
      const sA = isNeon ? '#ec4899' : isOld ? '#991b1b' : cityId === 'sakura' ? '#e11d48' : cityId === 'oasis' ? '#d97706' : cityId === 'industrial' ? '#ea580c' : '#ea580c';
      const sB = isNeon ? '#1e1b4b' : isOld ? '#fef3c7' : cityId === 'sakura' ? '#fff1f2' : cityId === 'oasis' ? '#fef3c7' : cityId === 'industrial' ? '#292524' : '#f8fafc';
      for (let i = 0; i < 16; i++) {
        actx.fillStyle = i % 2 === 0 ? sA : sB;
        actx.fillRect(i * 16, 0, 16, 52);
        actx.beginPath(); actx.arc(i * 16 + 8, 52, 8, 0, Math.PI); actx.fill();
      }
      const awnTex = new THREE.CanvasTexture(ac);
      const awnMat = new THREE.MeshStandardMaterial({
        map: awnTex, roughness: 0.72,
        emissive: isNeon ? 0x831843 : 0x000000, emissiveIntensity: isNeon ? 0.35 : 0
      });

      // 3) Illuminated sign fascia texture
      const sc = document.createElement('canvas');
      sc.width = 256; sc.height = 48;
      const sctx = sc.getContext('2d');
      sctx.fillStyle = isNeon ? '#0f172a' : (isOld ? '#3b1d12' : '#0f2942');
      sctx.fillRect(0, 0, 256, 48);
      sctx.strokeStyle = isNeon ? '#22d3ee' : (isOld ? '#f59e0b' : '#fb923c');
      sctx.lineWidth = 4; sctx.strokeRect(3, 3, 250, 42);
      sctx.fillStyle = isNeon ? '#f0abfc' : (isOld ? '#fde68a' : '#ffffff');
      sctx.font = 'bold 24px sans-serif'; sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
      const _kTitle = isNeon ? 'CYBER MART 24'
        : isOld ? 'ПРЕССА • КОФЕ'
        : cityId === 'sakura' ? 'РАМЕН • ЧАЙ'
        : cityId === 'oasis' ? 'ОАЗИС • КАФЕ'
        : cityId === 'industrial' ? 'ДОК • БУФЕТ'
        : 'КИОСК 24/7';
      sctx.fillText(_kTitle, 128, 25);
      const signTex = new THREE.CanvasTexture(sc);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex, roughness: 0.35,
        emissiveMap: signTex, emissive: new THREE.Color(0xffffff),
        emissiveIntensity: isNeon ? 1.15 : 0.65
      });

      const bodyCol = isNeon ? 0x1e1b4b : (isOld ? 0xecd8b6 : 0x1e3a5f);
      const trimCol = isNeon ? 0x22d3ee : (isOld ? 0x7c2d12 : 0x334155);
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.62 });
      const trimMat = new THREE.MeshStandardMaterial({
        color: trimCol, roughness: 0.42, metalness: 0.25,
        emissive: isNeon ? 0x0891b2 : 0x000000, emissiveIntensity: isNeon ? 0.45 : 0
      });
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
      const binMat = new THREE.MeshStandardMaterial({ color: isNeon ? 0x312e81 : 0x1e293b, roughness: 0.55, metalness: 0.4 });
      const counterMat = new THREE.MeshStandardMaterial({ color: isOld ? 0x78350f : 0xcbd5e1, roughness: 0.5 });

      kioskCache[cityId] = { dispMat, awnMat, signMat, bodyMat, trimMat, plinthMat, binMat, counterMat };
      return kioskCache[cityId];
    }

    function addStreetKiosk(props, side, y, z, cityId) {
      const a = getKioskAssets(cityId);
      const k = new THREE.Group();

      // Sidewalk concrete plinth base
      const plinth = takeMesh(new THREE.BoxGeometry(2.75, 0.16, 4.15), a.plinthMat);
      plinth.position.y = 0.08; k.add(plinth);

      // Main kiosk cabin
      const box = takeMesh(new THREE.BoxGeometry(2.35, 2.45, 3.65), a.bodyMat);
      box.position.y = 1.38; k.add(box);

      // Corner trim pilasters
      for (const cz of [-1.78, 1.78]) {
        for (const cx of [-1.14, 1.14]) {
          const pil = takeMesh(new THREE.BoxGeometry(0.16, 2.52, 0.16), a.trimMat);
          pil.position.set(cx, 1.40, cz); k.add(pil);
        }
      }

      // Recessed warm-lit display window facing road
      const win = takeMesh(new THREE.PlaneGeometry(3.0, 1.25), a.dispMat);
      win.position.set(-side * 1.19, 1.68, 0);
      win.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      k.add(win);

      // Protruding service counter shelf + tiny coffee machine silhouette
      const counter = takeMesh(new THREE.BoxGeometry(0.55, 0.10, 3.25), a.counterMat);
      counter.position.set(-side * 1.36, 1.04, 0); k.add(counter);
      const coffeeBox = takeMesh(new THREE.BoxGeometry(0.28, 0.34, 0.36), a.trimMat);
      coffeeBox.position.set(-side * 1.25, 1.26, -0.85); k.add(coffeeBox);

      // Striped awning + side support brackets
      const awning = takeMesh(new THREE.BoxGeometry(1.18, 0.12, 3.92), a.awnMat);
      awning.position.set(-side * 1.50, 2.38, 0);
      awning.rotation.z = side * 0.30; k.add(awning);
      for (const bz of [-1.62, 1.62]) {
        const br = takeMesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), a.trimMat);
        br.position.set(-side * 1.38, 2.18, bz); k.add(br);
      }

      // Roof cornice + glowing fascia sign box + AC unit
      const roof = takeMesh(new THREE.BoxGeometry(2.72, 0.22, 3.98), a.trimMat);
      roof.position.y = 2.72; k.add(roof);
      const fascia = takeMesh(new THREE.BoxGeometry(0.16, 0.56, 3.55), a.trimMat);
      fascia.position.set(-side * 1.24, 3.08, 0); k.add(fascia);
      const signFace = takeMesh(new THREE.PlaneGeometry(3.40, 0.48), a.signMat);
      signFace.position.set(-side * 1.33, 3.08, 0);
      signFace.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      k.add(signFace);
      const acUnit = takeMesh(new THREE.BoxGeometry(0.85, 0.48, 1.15), a.counterMat);
      acUnit.position.set(side * 0.35, 3.06, 0.65); k.add(acUnit);

      // Small sidewalk trash bin next to kiosk
      const bin = takeMesh(new THREE.CylinderGeometry(0.24, 0.20, 0.72, 8), a.binMat);
      bin.position.set(-side * 1.05, 0.36, 2.38); k.add(bin);

      k.position.set(side * 12.25, y, z);
      props.add(k);
    }

    function addBusStop(props, side, y, z) {
      const g = new THREE.Group();
      const baseX = side * 13.6;
      const roof = takeMesh(new THREE.BoxGeometry(2.1, 0.14, 5.4), sharedTex.trimMat);
      roof.position.set(0, 2.75, 0);
      const back = takeMesh(new THREE.BoxGeometry(0.12, 2.55, 5.1), busShelterGlassMat);
      back.position.set(side * 0.92, 1.38, 0);
      const sideP1 = takeMesh(new THREE.BoxGeometry(1.85, 2.4, 0.1), busShelterGlassMat);
      sideP1.position.set(0, 1.35, -2.55);
      const sideP2 = sideP1.clone();
      sideP2.position.z = 2.55;
      const bench = takeMesh(new THREE.BoxGeometry(0.62, 0.14, 3.2), sharedTex.woodWallMat);
      bench.position.set(side * 0.45, 0.56, 0);
      const pole = takeMesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), sharedTex.lampPoleMat);
      pole.position.set(-side * 0.85, 1.7, -3.1);
      const sign = takeMesh(new THREE.BoxGeometry(0.12, 0.72, 0.72), sharedTex.shopMarketMat);
      sign.position.set(-side * 0.85, 3.3, -3.1);
      g.add(roof, back, sideP1, sideP2, bench, pole, sign);
      g.position.set(baseX, y, z);
      props.add(g);
    }

    function addRoadsideBillboard(props, side, y, z) {
      const g = new THREE.Group();
      const mat = sharedTex.billboardMats[Math.floor(Math.random() * sharedTex.billboardMats.length)];
      const pole = takeMesh(new THREE.CylinderGeometry(0.18, 0.24, 5.8, 6), sharedTex.lampPoleMat);
      pole.position.set(0, 2.9, 0);
      const frame = takeMesh(new THREE.BoxGeometry(7.2, 3.0, 0.28), sharedTex.trimMat);
      frame.position.set(0, 6.2, 0);
      const faceF = takeMesh(new THREE.PlaneGeometry(6.9, 2.7), mat);
      faceF.position.set(0, 6.2, 0.16);
      const faceB = faceF.clone();
      faceB.position.z = -0.16;
      faceB.rotation.y = Math.PI;
      g.add(pole, frame, faceF, faceB);
      g.position.set(side * 14.8, y, z);
      // Angle slightly toward the oncoming player camera for instant readability!
      g.rotation.y = side > 0 ? -0.26 : 0.26;
      props.add(g);
    }

    function addPedestrianCluster(props, side, y, z, count = 3) {
      for (let i = 0; i < count; i++) {
        const p = new THREE.Group();
        const jm = pedJacketMats[Math.floor(Math.random() * pedJacketMats.length)];
        const hScale = 0.88 + Math.random() * 0.22;
        const legs = takeMesh(new THREE.BoxGeometry(0.32, 0.78, 0.24), pedPantsMat);
        legs.position.y = 0.39;
        const torso = takeMesh(new THREE.BoxGeometry(0.42, 0.62, 0.28), jm);
        torso.position.y = 1.08;
        const head = takeMesh(new THREE.SphereGeometry(0.18, 6, 6), pedSkinMat);
        head.position.y = 1.56;
        p.add(legs, torso, head);
        p.scale.setScalar(hScale);
        p.position.set(side * (13.1 + Math.random() * 4.4), y, z + (Math.random() - 0.5) * 4.6);
        p.rotation.y = Math.random() * Math.PI * 2;
        props.add(p);
      }
    }

    const vWallPalette = [
      new THREE.MeshStandardMaterial({ color: 0xa89b86, roughness: 0.90 }),
      new THREE.MeshStandardMaterial({ color: 0x96836d, roughness: 0.90 }),
      new THREE.MeshStandardMaterial({ color: 0x7c8a96, roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ color: 0x987f74, roughness: 0.90 }),
      new THREE.MeshStandardMaterial({ color: 0x7f8e72, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4b31, roughness: 0.92 })
    ];
    const vRoofPalette = [
      new THREE.MeshStandardMaterial({ color: 0x9c3d2c, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.76 }),
      new THREE.MeshStandardMaterial({ color: 0x3f5d42, roughness: 0.80 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.84 })
    ];
    const vWindowMat = new THREE.MeshStandardMaterial({ color: 0x262e3a, emissive: 0xffc66b, emissiveIntensity: 0.30, roughness: 0.28, metalness: 0.45 });

    function addVillageHouse(props, x, y, z, rotY = 0) {
      const style = Math.floor(Math.random() * 4); // 0: cottage, 1: 2-story farmhouse, 2: cabin with shed, 3: chalet with balcony
      const wallMat = vWallPalette[Math.floor(Math.random() * vWallPalette.length)];
      const roofMat = vRoofPalette[Math.floor(Math.random() * vRoofPalette.length)];
      const h = new THREE.Group();

      if (style === 0) {
        const body = takeMesh(new THREE.BoxGeometry(6.2, 3.6, 7.6), wallMat);
        body.position.y = 1.8;
        const roof = takeMesh(new THREE.ConeGeometry(5.6, 3.0, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 5.05;
        const chim = takeMesh(new THREE.BoxGeometry(0.85, 2.1, 0.85), sharedTex.roofSlateMat);
        chim.position.set(1.5, 5.4, -1.4);
        const porch = takeMesh(new THREE.BoxGeometry(1.6, 0.16, 3.2), sharedTex.woodWallMat);
        porch.position.set(-3.7, 2.25, 0);
        const door = takeMesh(new THREE.BoxGeometry(0.18, 2.0, 1.1), sharedTex.treeTrunkMat);
        door.position.set(-3.12, 1.0, 0);
        h.add(body, roof, chim, porch, door);
        [-2.0, 2.0].forEach(wz => {
          const w1 = takeMesh(new THREE.BoxGeometry(0.16, 0.95, 1.15), vWindowMat);
          w1.position.set(-3.12, 1.9, wz);
          const w2 = w1.clone();
          w2.position.x = 3.12;
          h.add(w1, w2);
        });
      } else if (style === 1) {
        const body = takeMesh(new THREE.BoxGeometry(7.8, 5.6, 9.2), wallMat);
        body.position.y = 2.8;
        const roof = takeMesh(new THREE.ConeGeometry(6.8, 3.2, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.scale.set(1.05, 1.0, 1.18);
        roof.position.y = 7.15;
        const wing = takeMesh(new THREE.BoxGeometry(4.2, 3.4, 5.4), wallMat);
        wing.position.set(4.5, 1.7, 1.2);
        const wingRoof = takeMesh(new THREE.ConeGeometry(3.8, 2.0, 4), roofMat);
        wingRoof.rotation.y = Math.PI / 4;
        wingRoof.position.set(4.5, 4.35, 1.2);
        const door = takeMesh(new THREE.BoxGeometry(0.18, 2.1, 1.25), sharedTex.treeTrunkMat);
        door.position.set(-3.92, 1.05, -0.4);
        h.add(body, roof, wing, wingRoof, door);
        [-2.4, 0, 2.4].forEach(wz => {
          [1.85, 4.15].forEach(wy => {
            const win = takeMesh(new THREE.BoxGeometry(0.16, 0.9, 1.1), vWindowMat);
            win.position.set(-3.92, wy, wz);
            h.add(win);
          });
        });
      } else {
        const body = takeMesh(new THREE.BoxGeometry(5.6, 3.4, 6.8), wallMat);
        body.position.y = 1.7;
        const roof = takeMesh(new THREE.ConeGeometry(5.2, 3.8, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 5.2;
        const shed = takeMesh(new THREE.BoxGeometry(3.0, 2.4, 3.4), sharedTex.woodWallMat);
        shed.position.set(0.4, 1.2, 4.9);
        const shedRoof = takeMesh(new THREE.BoxGeometry(3.4, 0.28, 3.8), roofMat);
        shedRoof.position.set(0.4, 2.5, 4.9);
        shedRoof.rotation.z = -0.14;
        const door = takeMesh(new THREE.BoxGeometry(0.18, 1.9, 1.0), sharedTex.treeTrunkMat);
        door.position.set(-2.82, 0.95, -0.6);
        const win = takeMesh(new THREE.BoxGeometry(0.16, 0.95, 1.2), vWindowMat);
        win.position.set(-2.82, 1.9, 1.4);
        h.add(body, roof, shed, shedRoof, door, win);
      }

      if (style === 3) {
        const base = takeMesh(new THREE.BoxGeometry(6.8, 3.0, 8.2), vWallPalette[2]);
        base.position.y = 1.5;
        const upper = takeMesh(new THREE.BoxGeometry(7.2, 2.8, 8.6), sharedTex.woodWallMat);
        upper.position.y = 4.4;
        const roof = takeMesh(new THREE.ConeGeometry(6.6, 2.8, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 7.15;
        const balcony = takeMesh(new THREE.BoxGeometry(1.4, 0.2, 5.4), sharedTex.treeTrunkMat);
        balcony.position.set(-4.0, 3.1, 0);
        const rail = takeMesh(new THREE.BoxGeometry(0.16, 0.8, 5.4), vWallPalette[0]);
        rail.position.set(-4.62, 3.55, 0);
        const door = takeMesh(new THREE.BoxGeometry(0.18, 2.0, 1.2), sharedTex.treeTrunkMat);
        door.position.set(-3.42, 1.0, 0);
        h.add(base, upper, roof, balcony, rail, door);
        [-2.2, 2.2].forEach(wz => {
          const wL = takeMesh(new THREE.BoxGeometry(0.16, 0.9, 1.15), vWindowMat);
          wL.position.set(-3.42, 1.65, wz);
          const wU = takeMesh(new THREE.BoxGeometry(0.16, 0.95, 1.2), vWindowMat);
          wU.position.set(-3.62, 4.45, wz);
          h.add(wL, wU);
        });
      }
      // Small front garden shrubs for lived-in village charm
      [-3.9, 3.9].forEach(sz => {
        const bush = takeMesh(new THREE.DodecahedronGeometry(0.75 + Math.random() * 0.25, 0), sharedTex.treeFoliageMat);
        bush.position.set(-4.2, 0.55, sz * 0.65);
        bush.scale.y = 0.72;
        h.add(bush);
      });
      h.position.set(x, y, z);
      h.rotation.y = rotY;
      props.add(h);
    }

    function addIntersectionWithLights(props, worldZ, baseY, isVillage = false) {
      const gy = terrain.getRoadHeight(worldZ) - baseY;

      // Continuous wide 4-lane cross avenue running LEFT <-> RIGHT seamlessly through the junction
      const crossL = takeMesh(crossAvenueGeo, sharedTex.crossRoadMat);
      crossL.rotation.x = -Math.PI / 2;
      crossL.position.set(-91, gy + 0.032, 0);
      const crossR = crossL.clone();
      crossR.position.x = 91;
      props.add(crossL, crossR);

      // True central 4-way junction asphalt box (stop bars, yellow box grid, corner radii!)
      const centerBox = takeMesh(interBoxGeo, sharedTex.intersectionBoxMat);
      centerBox.rotation.x = -Math.PI / 2;
      centerBox.position.set(0, gy + 0.048, 0);
      props.add(centerBox);

      // 4-way zebra crosswalks framing ALL FOUR approaches of the intersection
      [-13.4, 13.4].forEach(cz => {
        const cw = takeMesh(mainCrosswalkGeo, sharedTex.crosswalkMat);
        cw.rotation.x = -Math.PI / 2;
        cw.position.set(0, gy + 0.064, cz);
        props.add(cw);
      });
      [-13.4, 13.4].forEach(cx => {
        const cwS = takeMesh(sideCrosswalkGeo, sharedTex.crosswalkMat);
        cwS.rotation.x = -Math.PI / 2;
        cwS.rotation.z = Math.PI / 2;
        cwS.position.set(cx, gy + 0.064, 0);
        props.add(cwS);
      });

      // Corner poles + overhead cantilever gantry arms with traffic lights for ALL 4 approaches
      [-12.6, 12.6].forEach(sideX => {
        [-12.2, 12.2].forEach(sideZ => {
          const pole = takeMesh(new THREE.CylinderGeometry(0.16, 0.2, 7.2, 8), sharedTex.lampPoleMat);
          pole.position.set(sideX, gy + 3.6, sideZ);
          props.add(pole);

          // Cantilever arm extending over the main highway on the far side (sideZ < 0) and near side
          if (sideZ < 0) {
            const armDir = sideX < 0 ? 1 : -1;
            const arm = takeMesh(new THREE.BoxGeometry(8.2, 0.22, 0.22), sharedTex.lampPoleMat);
            arm.position.set(sideX + armDir * 4.1, gy + 6.9, sideZ);
            props.add(arm);
            [2.4, 6.0].forEach(dist => {
              const sx = sideX + armDir * dist;
              const box = takeMesh(tlBoxGeo, sharedTex.trimMat);
              box.position.set(sx, gy + 6.1, sideZ);
              const rBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightOffMat);
              rBulb.position.set(sx, gy + 6.5, sideZ + 0.28);
              const yBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightOffMat);
              yBulb.position.set(sx, gy + 6.1, sideZ + 0.28);
              const gBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightGreenMat);
              gBulb.position.set(sx, gy + 5.7, sideZ + 0.28);
              props.add(box, rBulb, yBulb, gBulb);
              trafficLights.push({ rBulb, yBulb, gBulb, offset: Math.abs(worldZ) * 0.05 });
            });
          } else {
            // Side-avenue signal box facing perpendicular cross-traffic!
            const box = takeMesh(tlBoxGeo, sharedTex.trimMat);
            box.position.set(sideX, gy + 4.8, sideZ);
            box.rotation.y = Math.PI / 2;
            const rBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightRedMat);
            rBulb.position.set(sideX + (sideX < 0 ? 0.28 : -0.28), gy + 5.2, sideZ);
            const yBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightOffMat);
            yBulb.position.set(sideX + (sideX < 0 ? 0.28 : -0.28), gy + 4.8, sideZ);
            const gBulb = takeMesh(tlBulbGeo, sharedTex.trafficLightOffMat);
            gBulb.position.set(sideX + (sideX < 0 ? 0.28 : -0.28), gy + 4.4, sideZ);
            props.add(box, rBulb, yBulb, gBulb);
            trafficLights.push({ rBulb, yBulb, gBulb, offset: Math.abs(worldZ) * 0.05 + Math.PI });
          }
        });
      });

      // Horizontal rows along BOTH sides of the cross avenue: village houses in village, city buildings in city!
      if (isVillage) {
        [-1, 1].forEach(sideX => {
          [-1, 1].forEach(sideZ => {
            [36, 56, 76, 98].forEach(distX => {
              const hz = sideZ * (19.5 + Math.random() * 4.5);
              addVillageHouse(props, sideX * distX, gy, hz, sideZ > 0 ? Math.PI / 2 : -Math.PI / 2);
            });
          });
        });
      } else {
        const cityTypeIdx = terrain.getCityTypeIndexAtZ(worldZ);
        const cMats = getCityMatsByIndex(cityTypeIdx);
        [-1, 1].forEach(sideX => {
          [-1, 1].forEach(sideZ => {
            [42, 62, 84, 108].forEach(distX => {
              const bw = 14 + Math.random() * 6;
              const bd = 12 + Math.random() * 5;
              const bh = getCityHeight(cityTypeIdx);
              const mat = cMats[Math.floor(Math.random() * cMats.length)];
              const cb = takeMesh(bldgBoxGeo, mat);
              cb.scale.set(bw, bh, bd);
              cb.position.set(sideX * distX, gy + bh * 0.5 - 0.1, sideZ * (15.5 + bd * 0.5 + 2.5));
              props.add(cb);
            });
          });
        });
      }
    }

    function addWindTurbine(props, x, y, z) {
      const tower = takeMesh(towerGeo, sharedTex.windmillBladeMat);
      tower.position.set(x, y + 9, z);
      const rotor = new THREE.Group();
      rotor.position.set(x, y + 18, z + 0.6);
      for (let i = 0; i < 3; i++) {
        const b = takeMesh(bladeGeo, sharedTex.windmillBladeMat);
        b.rotation.z = (i * Math.PI * 2) / 3;
        b.position.y = Math.cos((i * Math.PI * 2) / 3) * 4.5;
        b.position.x = -Math.sin((i * Math.PI * 2) / 3) * 4.5;
        rotor.add(b);
      }
      props.add(tower, rotor);
      windRotors.push({ rotor, spd: 0.9 + Math.random() * 0.7 });
    }

    function addFenceSegment(props, side, worldZ, baseY) {
      const x = side * 12.6;
      const y = terrain.getRoadHeight(worldZ) - baseY;
      const rail = takeMesh(fenceRailGeo, sharedTex.fenceWoodMat);
      rail.position.set(x, y + 0.78, 0);
      const p1 = takeMesh(fencePostGeo, sharedTex.fenceWoodMat);
      p1.position.set(x, y + 0.55, -4.5);
      const p2 = p1.clone();
      p2.position.z = 4.5;
      props.add(rail, p1, p2);
    }

    function addCityWelcomeGantry(props, worldZ, baseY, cityTypeIdx) {
      const gy = terrain.getRoadHeight(worldZ - 6) - baseY;
      const gL = takeMesh(gantryPostGeo, sharedTex.lampPoleMat);
      gL.position.set(-11.5, gy + 4.6, -6);
      const gR = takeMesh(gantryPostGeo, sharedTex.lampPoleMat);
      gR.position.set(11.5, gy + 4.6, -6);
      const beam = takeMesh(gantryBeamGeo, sharedTex.lampPoleMat);
      beam.position.set(0, gy + 8.9, -6);
      const board = takeMesh(welcomeBoardGeo, sharedTex.welcomeMats[cityTypeIdx]);
      board.position.set(0, gy + 8.9, -5.65);
      props.add(gL, gR, beam, board);
    }

    function addHighwaySign(props, worldZ, baseY, signIdx) {
      const gy = terrain.getRoadHeight(worldZ - 8) - baseY;
      const gL = takeMesh(gantryPostGeo, sharedTex.lampPoleMat);
      gL.position.set(-11.4, gy + 4.6, -8);
      const gR = takeMesh(gantryPostGeo, sharedTex.lampPoleMat);
      gR.position.set(11.4, gy + 4.6, -8);
      const beam = takeMesh(gantryBeamGeo, sharedTex.lampPoleMat);
      beam.position.set(0, gy + 8.6, -8);
      const board = takeMesh(signBoardGeo, sharedTex.signMats[signIdx % sharedTex.signMats.length]);
      board.position.set(0, gy + 8.6, -7.7);
      props.add(gL, gR, beam, board);
    }

    function addStreetLamps(props, worldZ, baseY, sparse = false) {
      const zs = sparse ? [0] : [-10.5, 10.5];
      [-11.8, 11.8].forEach(sideX => {
        const dir = sideX < 0 ? 1 : -1;
        zs.forEach(lz => {
          const ly = terrain.getRoadHeight(worldZ + lz) - baseY;
          const pole = takeMesh(poleGeo, sharedTex.lampPoleMat);
          pole.position.set(sideX, ly + 3.1, lz);
          const arm = takeMesh(armGeo, sharedTex.lampPoleMat);
          arm.position.set(sideX + dir * 1.25, ly + 6.15, lz);
          const bulb = takeMesh(bulbGeo, sharedTex.lampBulbMat);
          bulb.position.set(sideX + dir * 2.35, ly + 6.08, lz);
          const pool = takeMesh(poolGeo, sharedTex.lampPoolMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(sideX + dir * 2.8, ly + 0.06, lz);
          props.add(pole, arm, bulb, pool);
        });
      });
    }

    function addSimpleTree(props, x, y, z, isPine, scale = 1) {
      if (isPine) {
        const trunk = takeMesh(trunkGeo, sharedTex.treeTrunkMat);
        trunk.position.set(x, y + 1.0 * scale, z);
        trunk.scale.setScalar(scale * 0.85);
        const c1 = takeMesh(pineGeo, Math.random() > 0.45 ? sharedTex.pineMat : sharedTex.pineDarkMat);
        c1.position.set(x, y + 3.6 * scale, z);
        c1.scale.setScalar(scale);
        props.add(trunk, c1);
      } else {
        const trunk = takeMesh(trunkGeo, sharedTex.treeTrunkMat);
        trunk.position.set(x, y + 1.1 * scale, z);
        trunk.scale.setScalar(scale * 0.9);
        const crown = takeMesh(foliageGeo, sharedTex.treeFoliageMat);
        crown.position.set(x, y + 3.15 * scale, z);
        crown.scale.setScalar(scale);
        props.add(trunk, crown);
      }
    }

    // Rich procedural Canvas2D building facade + emissive window textures for new city types
    function makeFacadeMat(opts) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 512;
      const ctx = c.getContext('2d');
      const ec = document.createElement('canvas');
      ec.width = 256; ec.height = 512;
      const ectx = ec.getContext('2d');

      ctx.fillStyle = opts.wall;
      ctx.fillRect(0, 0, 256, 512);
      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, 256, 512);

      // Subtle horizontal floor bands / brickwork / steel panels
      ctx.fillStyle = opts.band;
      for (let y = 0; y < 512; y += opts.rowH) {
        ctx.fillRect(0, y, 256, opts.bandH || 4);
      }
      if (opts.style === 'industrial') {
        // Vertical corrugated seams & brick texture
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 2, 512);
        for (let y = 0; y < 512; y += 14) {
          ctx.fillRect(0, y, 256, 1);
          for (let x = (y % 28 === 0 ? 0 : 12); x < 256; x += 24) {
            ctx.fillRect(x, y, 1, 14);
          }
        }
      } else if (opts.style === 'sakura') {
        // Subtle vertical timber/shoji mullions
        ctx.fillStyle = opts.trim || 'rgba(120,20,40,0.35)';
        for (let x = 0; x < 256; x += 64) ctx.fillRect(x, 0, 5, 512);
      } else if (opts.style === 'oasis') {
        // Warm sandstone ashlar joints & geometric arches
        ctx.fillStyle = 'rgba(90,55,20,0.14)';
        for (let y = 0; y < 512; y += 32) ctx.fillRect(0, y, 256, 2);
      }

      // Windows + glowing night emissive map
      let seed = opts.seed || 7;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const padX = opts.padX || 10;
      const padY = opts.padY || 12;
      const colW = 256 / opts.cols;

      for (let y = padY; y < 500; y += opts.rowH) {
        for (let col = 0; col < opts.cols; col++) {
          const x = col * colW + padX;
          const w = colW - padX * 2;
          const h = opts.rowH - padY * 1.65;
          if (w < 6 || h < 6) continue;
          const lit = rnd() < (opts.litChance || 0.42);
          ctx.fillStyle = lit ? opts.winLit : opts.winDark;
          ctx.fillRect(x, y, w, h);

          // Window frame / mullion
          ctx.strokeStyle = opts.frame || 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, w, h);

          if (lit) {
            const glow = rnd() > 0.25 ? opts.winGlow : opts.winGlowAlt;
            ectx.fillStyle = glow;
            ectx.fillRect(x + 2, y + 2, w - 4, h - 4);
          }
        }
      }

      // Optional bright neon/accent cornice line for sakura/industrial
      if (opts.accentLine) {
        ctx.fillStyle = opts.accentLine;
        ectx.fillStyle = opts.accentLine;
        [24, 248, 480].forEach(ay => {
          ctx.fillRect(0, ay, 256, 4);
          ectx.fillRect(0, ay, 256, 4);
        });
      }

      const map = new THREE.CanvasTexture(c);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.needsUpdate = true;
      const emMap = new THREE.CanvasTexture(ec);
      emMap.wrapS = emMap.wrapT = THREE.RepeatWrapping;
      emMap.needsUpdate = true;

      return new THREE.MeshStandardMaterial({
        map,
        emissiveMap: emMap,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: opts.emInt || 0.85,
        roughness: opts.rough !== undefined ? opts.rough : 0.58,
        metalness: opts.metal !== undefined ? opts.metal : 0.18
      });
    }

    function getCityMatsByIndex(idx) {
      if (!sharedTex.extraCityMats) {
        sharedTex.extraCityMats = {
          sakura: [
            // Realistic Tokyo-inspired architectural concrete, dark cedar & smoked glass (restrained cherry-blossom accents)
            makeFacadeMat({ style: 'sakura', wall: '#b8b0aa', band: '#4f3a36', trim: '#2e2422', cols: 5, rowH: 46, padX: 8, padY: 10, winDark: '#121922', winLit: '#ffecd0', winGlow: '#ffd29a', winGlowAlt: '#fce4e8', litChance: 0.44, accentLine: '#b85c6c', seed: 101, emInt: 0.78, rough: 0.76, metal: 0.16 }),
            makeFacadeMat({ style: 'sakura', wall: '#282c34', band: '#1a1d24', trim: '#3b2c2e', cols: 6, rowH: 42, padX: 6, padY: 9, winDark: '#0c121a', winLit: '#fff0d8', winGlow: '#ffd79e', winGlowAlt: '#e8a8b6', litChance: 0.48, accentLine: '#d17b8c', seed: 202, emInt: 0.84, rough: 0.32, metal: 0.58 }),
            makeFacadeMat({ style: 'sakura', wall: '#cdc4bc', band: '#57463e', trim: '#3a302c', cols: 5, rowH: 48, padX: 8, padY: 11, winDark: '#181d26', winLit: '#fff2d8', winGlow: '#f5cb86', winGlowAlt: '#f2c6ce', litChance: 0.40, seed: 303, emInt: 0.72, rough: 0.82, metal: 0.08 })
          ],
          oasis: [
            makeFacadeMat({ style: 'oasis', wall: '#bfa782', band: '#7d684c', cols: 5, rowH: 46, padX: 8, padY: 11, winDark: '#111d28', winLit: '#fff0cf', winGlow: '#f4c26c', winGlowAlt: '#fff5df', litChance: 0.42, seed: 404, emInt: 0.74, rough: 0.84, metal: 0.08 }),
            makeFacadeMat({ style: 'oasis', wall: '#9f7250', band: '#63432b', cols: 4, rowH: 50, padX: 10, padY: 12, winDark: '#141920', winLit: '#fde8be', winGlow: '#e8a94a', winGlowAlt: '#fff2d6', litChance: 0.44, seed: 505, emInt: 0.72, rough: 0.88, metal: 0.06 }),
            makeFacadeMat({ style: 'oasis', wall: '#b8a994', band: '#524b42', cols: 6, rowH: 44, padX: 6, padY: 9, winDark: '#102436', winLit: '#d8f0ff', winGlow: '#f7d38a', winGlowAlt: '#b8d8f8', litChance: 0.46, accentLine: '#c99342', seed: 606, emInt: 0.78, rough: 0.28, metal: 0.54 })
          ],
          industrial: [
            makeFacadeMat({ style: 'industrial', wall: '#4e423b', band: '#24201e', cols: 4, rowH: 54, padX: 9, padY: 13, winDark: '#121316', winLit: '#ffd8a8', winGlow: '#f09e54', winGlowAlt: '#fde4b8', litChance: 0.34, seed: 707, emInt: 0.76, rough: 0.90, metal: 0.14 }),
            makeFacadeMat({ style: 'industrial', wall: '#353d47', band: '#1a212b', cols: 4, rowH: 56, padX: 10, padY: 14, winDark: '#0c1118', winLit: '#d8e4f0', winGlow: '#6bb8e8', winGlowAlt: '#f09d58', litChance: 0.32, accentLine: '#c76c2a', seed: 808, emInt: 0.78, rough: 0.58, metal: 0.56 }),
            makeFacadeMat({ style: 'industrial', wall: '#663c2d', band: '#2e1d17', cols: 5, rowH: 50, padX: 8, padY: 11, winDark: '#141210', winLit: '#ffe2b0', winGlow: '#e89d42', winGlowAlt: '#f8be80', litChance: 0.38, seed: 909, emInt: 0.74, rough: 0.92, metal: 0.10 })
          ]
        };
      }
      if (idx === 0) return sharedTex.metroMats;
      if (idx === 1) return sharedTex.oldTownMats;
      if (idx === 2) return sharedTex.neonMats;
      if (idx === 3) return sharedTex.extraCityMats.sakura;
      if (idx === 4) return sharedTex.extraCityMats.oasis;
      return sharedTex.extraCityMats.industrial;
    }

    function getCityHeight(idx) {
      if (idx === 0) return 32 + Math.random() * 44;  // Metropolis: tall glass skyscrapers
      if (idx === 1) return 12 + Math.random() * 14;  // Old Town: low historic European
      if (idx === 2) return 24 + Math.random() * 34;  // Neon City: dense mid/high cyberpunk
      if (idx === 3) return 16 + Math.random() * 22;  // Sakura City: mixed East-Asian mid-rise
      if (idx === 4) return 10 + Math.random() * 16;  // Oasis Plaza: sunlit low/mid terraced
      return 8 + Math.random() * 12;                  // Port Industry: low wide warehouses
    }

    // New civic landmarks: City Park, Hospital (+), School
    function addCityPark(props, side, worldZ, baseY) {
      const g = new THREE.Group();
      const gy = terrain.getRoadHeight(worldZ) - baseY + 0.14;
      const lawn = takeMesh(new THREE.BoxGeometry(26, 0.24, 34), sharedTex.groundVillageMat);
      lawn.position.set(0, 0.12, 0);
      g.add(lawn);
      const path = takeMesh(new THREE.BoxGeometry(4.2, 0.28, 34), sharedTex.sidewalkMat);
      path.position.set(-2, 0.14, 0);
      g.add(path);
      const path2 = takeMesh(new THREE.BoxGeometry(26, 0.28, 3.8), sharedTex.sidewalkMat);
      path2.position.set(0, 0.14, 0);
      g.add(path2);
      // Park benches
      [-6, 6].forEach(bz => {
        const bench = takeMesh(new THREE.BoxGeometry(0.75, 0.48, 2.6), sharedTex.woodWallMat);
        bench.position.set(-5.2, 0.42, bz);
        g.add(bench);
      });
      // Trees arranged neatly around park corners
      [[-8, -11], [6, -11], [-8, 11], [7, 11], [8, 0]].forEach(([tx, tz]) => {
        addSimpleTree(g, tx, 0.22, tz, Math.random() > 0.55, 1.0 + Math.random() * 0.25);
      });
      if (window.CityDrive.mudlockTech && window.CityDrive.mudlockTech.bake) window.CityDrive.mudlockTech.bake(g);
      g.position.set(side * 31, gy, 0);
      props.add(g);
    }

    function addCityHospital(props, side, worldZ, baseY) {
      const g = new THREE.Group();
      const gy = terrain.getRoadHeight(worldZ) - baseY;
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
      const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9, roughness: 0.35 });
      const winMat = sharedTex.metroMats[0];
      const main = takeMesh(bldgBoxGeo, whiteMat);
      main.scale.set(22, 18, 26); main.position.set(0, 9, 0);
      const band = takeMesh(bldgBoxGeo, winMat);
      band.scale.set(22.3, 10, 22); band.position.set(0, 10.2, 0);
      // Red cross sign on front facade & rooftop sign box
      const crossV = takeMesh(new THREE.BoxGeometry(0.35, 3.8, 1.15), redCrossMat);
      crossV.position.set(-side * 11.2, 14.5, 0);
      const crossH = takeMesh(new THREE.BoxGeometry(0.35, 1.15, 3.8), redCrossMat);
      crossH.position.set(-side * 11.2, 14.5, 0);
      const roofV = takeMesh(new THREE.BoxGeometry(1.1, 3.6, 3.6), redCrossMat);
      roofV.position.set(-side * 4, 20.0, 0);
      const canopy = takeMesh(new THREE.BoxGeometry(5.5, 0.35, 9.0), whiteMat);
      canopy.position.set(-side * 13.0, 4.1, 0);
      g.add(main, band, crossV, crossH, roofV, canopy);
      if (window.CityDrive.mudlockTech && window.CityDrive.mudlockTech.bake) window.CityDrive.mudlockTech.bake(g);
      g.position.set(side * 33, gy, 0);
      props.add(g);
    }

    function addCitySchool(props, side, worldZ, baseY) {
      const g = new THREE.Group();
      const gy = terrain.getRoadHeight(worldZ) - baseY;
      const brickMat = makeFacadeMat({ style: 'industrial', wall: '#b86a46', band: '#d6c3a5', cols: 5, rowH: 64, padX: 9, padY: 14, winDark: '#1e293b', winLit: '#fef3c7', winGlow: '#fde68a', winGlowAlt: '#fed7aa', litChance: 0.65, seed: 333, emInt: 0.55, rough: 0.72 });
      const body = takeMesh(bldgBoxGeo, brickMat);
      body.scale.set(20, 10.5, 28); body.position.set(0, 5.25, 0);
      const roof = takeMesh(new THREE.BoxGeometry(21.2, 0.85, 29.2), sharedTex.roofSlateMat);
      roof.position.set(0, 10.8, 0);
      const porch = takeMesh(new THREE.BoxGeometry(4.2, 6.2, 7.5), sharedTex.trimMat);
      porch.position.set(-side * 10.5, 3.1, 0);
      // Courtyard lawn & flagpole
      const yard = takeMesh(new THREE.BoxGeometry(8.5, 0.16, 26), sharedTex.groundVillageMat);
      yard.position.set(-side * 14.2, 0.08, 0);
      const flagPole = takeMesh(new THREE.CylinderGeometry(0.08, 0.11, 8.5, 6), sharedTex.lampPoleMat);
      flagPole.position.set(-side * 14.5, 4.25, -8);
      const flag = takeMesh(new THREE.BoxGeometry(0.08, 1.1, 1.9), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.6 }));
      flag.position.set(-side * 14.5, 7.8, -7.0);
      g.add(body, roof, porch, yard, flagPole, flag);
      if (window.CityDrive.mudlockTech && window.CityDrive.mudlockTech.bake) window.CityDrive.mudlockTech.bake(g);
      g.position.set(side * 33, gy, 0);
      props.add(g);
    }

    function populateCity(props, worldZ, baseY) {
      const cityTypeIdx = terrain.getCityTypeIndexAtZ(worldZ);
      const isMetro = cityTypeIdx === 0;
      const isOldTown = cityTypeIdx === 1;
      const isNeon = cityTypeIdx === 2;
      const isSakura = cityTypeIdx === 3;
      const isOasis = cityTypeIdx === 4;
      const isIndustrial = cityTypeIdx === 5;
      const mats = getCityMatsByIndex(cityTypeIdx);

      const isIntersectionChunk = !terrain.isCityEntryChunk(worldZ) && (Math.round(-worldZ / CH) % 6 === 0);
      if (!isIntersectionChunk) {
        // Continuous curbs and sidewalks only between intersections
        props.add(
          buildSideRibbon(9.4, 0.24, -15.8, worldZ, baseY, sharedTex.sidewalkMat),
          buildSideRibbon(9.4, 0.24, 15.8, worldZ, baseY, sharedTex.sidewalkMat),
          buildSideRibbon(0.32, 0.28, -11.1, worldZ, baseY, sharedTex.curbMat),
          buildSideRibbon(0.32, 0.28, 11.1, worldZ, baseY, sharedTex.curbMat)
        );
      } else {
        // Split sidewalk pads at the 4 corners of the junction!
        [-1, 1].forEach(sx => {
          [-1, 1].forEach(sz => {
            const pad = takeMesh(new THREE.BoxGeometry(9.4, 0.24, 9.2), sharedTex.sidewalkMat);
            pad.position.set(sx * 15.8, 0.12, sz * 16.2);
            props.add(pad);
          });
        });
      }
      addStreetLamps(props, worldZ, baseY, false);

      if (terrain.isCityEntryChunk(worldZ)) {
        addCityWelcomeGantry(props, worldZ, baseY, cityTypeIdx);
        addRoadSign(props, 12.2, terrain.getRoadHeight(worldZ - 4) - baseY, -4, sharedTex.signSpeed60Mat);
        // Wide flanking urban wall at city entrance so you approach a sprawling metropolis!
        [-1, 1].forEach(sideX => {
          [38, 56, 76, 98].forEach(dx => {
            const bw = 15 + Math.random() * 6;
            const bd = 13 + Math.random() * 6;
            const bh = getCityHeight(cityTypeIdx);
            const mat = mats[Math.floor(Math.random() * mats.length)];
            const eb = takeMesh(bldgBoxGeo, mat);
            eb.scale.set(bw, bh, bd);
            eb.position.set(sideX * dx, terrain.getRoadHeight(worldZ) - baseY + bh * 0.5 - 0.1, -6 + (Math.random() - 0.5) * 14);
            props.add(eb);
          });
        });
      } else if (isIntersectionChunk) {
        addIntersectionWithLights(props, worldZ, baseY);
      }

      // Special city landmarks: Shopping Mall, Amusement Park (Ferris Wheel), Plaza with Fountain, Shops
      const landMod = chunkSeq % 6;
      if (!terrain.isCityEntryChunk(worldZ) && !isIntersectionChunk) {
        if (landMod === 0) { addCityPlaza(props, 1, worldZ, baseY); }
        else if (landMod === 1) { addCityPark(props, -1, worldZ, baseY); }
        else if (landMod === 2) { addCityHospital(props, 1, worldZ, baseY); }
        else if (landMod === 3) { addCitySchool(props, -1, worldZ, baseY); }
        else if (landMod === 4) { addShoppingMall(props, 1, worldZ, baseY); }
        else if (landMod === 5) { addAmusementPark(props, -1, worldZ, baseY); }
      }
      [-1, 1].forEach(side => {
        let curZ = -CH / 2 + 2;
        while (curZ < CH / 2 - 9) {
          const depth = 10 + Math.random() * 8;
          const width = 10 + Math.random() * 7;
          const height = getCityHeight(cityTypeIdx);
          const bx = side * (21.2 + width * 0.5 + Math.random() * 2.5);
          const bz = curZ + depth * 0.5;
          // On intersection chunks, NEVER place buildings on the wide 4-lane cross avenue (|z| < 15.5)!
          if (isIntersectionChunk && (bz - depth * 0.5) < 13.8 && (bz + depth * 0.5) > -13.8) {
            curZ += depth + 2.5;
            continue;
          }
          const ly = terrain.getRoadHeight(worldZ + bz) - baseY;
          const mat = mats[Math.floor(Math.random() * mats.length)];

          const arch = Math.floor(Math.random() * 5);
          if (isOldTown) {
            const otStyle = Math.floor(Math.random() * 4);
            const b = takeMesh(bldgBoxGeo, mat);
            b.scale.set(width, height, depth);
            b.position.set(bx, ly + height * 0.5 - 0.1, bz);
            const parapet = takeMesh(bldgBoxGeo, sharedTex.trimMat);
            parapet.scale.set(width + 0.72, 0.95, depth + 0.72);
            parapet.position.set(bx, ly + height + 0.32, bz);
            const midLedge = takeMesh(bldgBoxGeo, sharedTex.trimMat);
            midLedge.scale.set(width + 0.42, 0.45, depth + 0.42);
            midLedge.position.set(bx, ly + 4.2, bz);
            props.add(b, parapet, midLedge);
            if (otStyle === 0) {
              // Classical wrought-iron style balconies across facade
              [7.2, 10.6].forEach(by => {
                if (by < height - 2) {
                  const bal = takeMesh(bldgBoxGeo, sharedTex.trimMat);
                  bal.scale.set(0.95, 0.25, depth * 0.76);
                  bal.position.set(bx - side * (width * 0.5 + 0.42), ly + by, bz);
                  const rail = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
                  rail.scale.set(0.14, 0.75, depth * 0.76);
                  rail.position.set(bx - side * (width * 0.5 + 0.85), ly + by + 0.45, bz);
                  props.add(bal, rail);
                }
              });
            } else if (otStyle === 1) {
              // Stepped mansard attic cap with dormers
              const mansard = takeMesh(bldgBoxGeo, sharedTex.roofSlateMat);
              mansard.scale.set(width * 0.86, 2.8, depth * 0.86);
              mansard.position.set(bx, ly + height + 1.9, bz);
              props.add(mansard);
            } else if (otStyle === 2) {
              // Corner decorative pilasters + warm awning canopy
              [-depth * 0.44, depth * 0.44].forEach(pz => {
                const pil = takeMesh(bldgBoxGeo, sharedTex.trimMat);
                pil.scale.set(0.55, height + 0.4, 0.85);
                pil.position.set(bx - side * (width * 0.5 + 0.16), ly + height * 0.5, bz + pz);
                props.add(pil);
              });
              const aw = takeMesh(new THREE.BoxGeometry(1.6, 0.2, depth * 0.72), sharedTex.roofRedMat);
              aw.position.set(bx - side * (width * 0.5 + 0.75), ly + 3.65, bz);
              aw.rotation.z = side > 0 ? 0.22 : -0.22;
              props.add(aw);
            } else {
              // Historic clock/turret crown tower on corner
              const turret = takeMesh(new THREE.CylinderGeometry(1.9, 2.1, 4.6, 8), mat);
              turret.position.set(bx - side * (width * 0.3), ly + height + 2.3, bz - depth * 0.28);
              const dome = takeMesh(new THREE.ConeGeometry(2.25, 3.0, 8), sharedTex.roofSlateMat);
              dome.position.set(bx - side * (width * 0.3), ly + height + 6.0, bz - depth * 0.28);
              props.add(turret, dome);
            }
          } else if (arch === 0) {
            // Style 0: Stepped podium + slender glass tower + spire
            const podH = Math.min(8.5, height * 0.22);
            const pod = takeMesh(bldgBoxGeo, mat);
            pod.scale.set(width * 1.12, podH, depth * 1.12);
            pod.position.set(bx, ly + podH * 0.5 - 0.1, bz);
            const shaft = takeMesh(bldgBoxGeo, mat);
            shaft.scale.set(width * 0.78, height - podH, depth * 0.78);
            shaft.position.set(bx, ly + podH + (height - podH) * 0.5, bz);
            const crown = takeMesh(bldgBoxGeo, sharedTex.trimMat);
            crown.scale.set(width * 0.52, 5.2, depth * 0.52);
            crown.position.set(bx, ly + height + 2.4, bz);
            const spire = takeMesh(new THREE.CylinderGeometry(0.12, 0.34, 10.0, 6), sharedTex.trimMat);
            spire.position.set(bx, ly + height + 9.8, bz);
            props.add(pod, shaft, crown, spire);
          } else if (arch === 1) {
            // Style 1: Wide modern commercial slab with horizontal architectural fins
            const b = takeMesh(bldgBoxGeo, mat);
            b.scale.set(width * 0.92, height * 0.88, depth * 1.18);
            b.position.set(bx, ly + height * 0.44 - 0.1, bz);
            props.add(b);
            for (let fi = 1; fi <= 3; fi++) {
              const fin = takeMesh(bldgBoxGeo, sharedTex.trimMat);
              fin.scale.set(width * 0.98, 0.48, depth * 1.24);
              fin.position.set(bx, ly + (height * 0.88) * (fi / 3.2), bz);
              props.add(fin);
            }
          } else if (arch === 2) {
            // Style 2: Twin-wing modern complex with recessed core
            const wingW = width * 0.46;
            const wingD = depth * 0.42;
            const wA = takeMesh(bldgBoxGeo, mat);
            wA.scale.set(width, height * 0.95, wingD);
            wA.position.set(bx, ly + height * 0.475 - 0.1, bz - depth * 0.28);
            const wB = takeMesh(bldgBoxGeo, mat);
            wB.scale.set(width, height * 0.72, wingD);
            wB.position.set(bx, ly + height * 0.36 - 0.1, bz + depth * 0.28);
            const bridgeBar = takeMesh(bldgBoxGeo, sharedTex.trimMat);
            bridgeBar.scale.set(wingW * 1.4, 2.6, depth * 0.56);
            bridgeBar.position.set(bx, ly + height * 0.56, bz);
            props.add(wA, wB, bridgeBar);
          } else if (arch === 3) {
            // Style 3: Sleek cylindrical/faceted glass tower
            const rad = Math.min(width, depth) * 0.48;
            const cyl = takeMesh(new THREE.CylinderGeometry(rad * 0.9, rad, height, 10), mat);
            cyl.position.set(bx, ly + height * 0.5 - 0.1, bz);
            const ring = takeMesh(new THREE.CylinderGeometry(rad * 0.96, rad * 0.96, 1.2, 10), sharedTex.trimMat);
            ring.position.set(bx, ly + height + 0.4, bz);
            props.add(cyl, ring);
          } else {
            // Style 4: Tapered corporate high-rise with rooftop mechanical deck
            const b = takeMesh(bldgBoxGeo, mat);
            b.scale.set(width, height * 0.65, depth);
            b.position.set(bx, ly + height * 0.325 - 0.1, bz);
            const mid = takeMesh(bldgBoxGeo, mat);
            mid.scale.set(width * 0.82, height * 0.35, depth * 0.82);
            mid.position.set(bx, ly + height * 0.825, bz);
            const hvac = takeMesh(bldgBoxGeo, sharedTex.trimMat);
            hvac.scale.set(width * 0.38, 2.8, depth * 0.38);
            hvac.position.set(bx + side * 0.8, ly + height + 1.3, bz);
            props.add(b, mid, hvac);
          }
          // Restrained architectural neon accent rails (thin crisp edges, NOT chunky plastic blocks)
          if (isNeon) {
            const neonOpts = [sharedTex.neonMagentaMat, sharedTex.neonCyanMat, sharedTex.lampBulbMat];
            const stripMat = neonOpts[Math.floor(Math.random() * neonOpts.length)];
            const strip = takeMesh(bldgBoxGeo, stripMat);
            strip.scale.set(0.12, height * 0.82, 0.14);
            strip.position.set(bx - side * (width * 0.5 + 0.06), ly + height * 0.50, bz - depth * 0.36);
            props.add(strip);
            if (Math.random() > 0.45) {
              const roofBar = takeMesh(bldgBoxGeo, neonOpts[Math.floor(Math.random() * neonOpts.length)]);
              roofBar.scale.set(0.16, 0.36, depth * 0.84);
              roofBar.position.set(bx - side * (width * 0.49), ly + height + 0.25, bz);
              props.add(roofBar);
            }
          }
          // Ground-floor architectural ENTRANCE GROUP on every city building!
          {
            const faceX = bx - side * (width * 0.5);
            const entW = Math.min(4.6, depth * 0.42);
            // Concrete threshold step
            const step = takeMesh(bldgBoxGeo, sharedTex.curbMat);
            step.scale.set(1.6, 0.28, entW + 1.2);
            step.position.set(faceX - side * 0.72, ly + 0.14, bz);
            // Glowing recessed glass vestibule / double entry doors
            const vestibule = takeMesh(bldgBoxGeo, vWindowMat);
            vestibule.scale.set(0.24, 3.1, entW);
            vestibule.position.set(faceX - side * 0.10, ly + 1.72, bz);
            // Dark aluminum center door mullion & header frame
            const doorMullion = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
            doorMullion.scale.set(0.32, 3.15, 0.16);
            doorMullion.position.set(faceX - side * 0.18, ly + 1.74, bz);
            // Cantilevered architectural canopy awning overhanging sidewalk
            const canopy = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
            canopy.scale.set(1.95, 0.24, entW + 1.4);
            canopy.position.set(faceX - side * 0.92, ly + 3.45, bz);
            // Twin slender support columns anchoring canopy to step
            [-entW * 0.52, entW * 0.52].forEach(cz => {
              const col = takeMesh(bldgBoxGeo, sharedTex.lampPoleMat);
              col.scale.set(0.18, 3.35, 0.18);
              col.position.set(faceX - side * 1.65, ly + 1.75, bz + cz);
              props.add(col);
            });
            props.add(step, vestibule, doorMullion, canopy);
          }

          // Billboards (more frequent in Neon City & Metropolis)
          if (isOldTown && Math.random() > 0.5) {
            const shopMat = [sharedTex.shopCafeMat, sharedTex.shopMarketMat, sharedTex.shopAutoMat][Math.floor(Math.random() * 3)];
            const aw = takeMesh(new THREE.PlaneGeometry(5.8, 1.8), shopMat);
            aw.position.set(bx - side * (width * 0.5 + 0.2), ly + 3.4, bz);
            aw.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            props.add(aw);
          }
          if (Math.random() > 0.38 && height > 12) {
            const bb = takeMesh(billboardGeo, sharedTex.billboardMats[Math.floor(Math.random() * sharedTex.billboardMats.length)]);
            bb.position.set(bx - side * (width * 0.5 + 0.22), ly + 10 + Math.random() * 6, bz);
            bb.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
            props.add(bb);
          }

          curZ += depth + 2.8 + Math.random() * 2.5;
        }

        // Secondary outer row of city buildings for dense urban horizon depth
        if (!isIntersectionChunk) {
          [-13, 0, 13].forEach(bz2 => {
            const bw2 = 15 + Math.random() * 9;
            const bd2 = 11 + Math.random() * 7;
            const bh2 = isMetro
              ? (40 + Math.random() * 52)
              : isOldTown ? (14 + Math.random() * 16)
              : (30 + Math.random() * 44);
            const ly2 = terrain.getRoadHeight(worldZ + bz2) - baseY;
            const mat2 = mats[Math.floor(Math.random() * mats.length)];
            const b2 = takeMesh(bldgBoxGeo, mat2);
            b2.scale.set(bw2, bh2, bd2);
            b2.position.set(side * (45 + Math.random() * 12), ly2 + bh2 * 0.5 - 0.2, bz2);
            props.add(b2);
          });
        }

        // Bus stops & living sidewalk crowds on non-intersection city blocks
        if (!isIntersectionChunk) {
          const baseSideY = terrain.getRoadHeight(worldZ) - baseY;
          if (Math.random() > 0.58) {
            addBusStop(props, side, baseSideY + 0.18, (Math.random() > 0.5 ? 1 : -1) * 9.5);
            const _ctId = (terrain.getCityTypeAtZ ? terrain.getCityTypeAtZ(worldZ).id : 'metro');
            if (Math.random() > 0.32) addStreetKiosk(props, side, baseSideY + 0.18, (Math.random() - 0.5) * 14, _ctId);
            addFireHydrant(props, side * 10.35, baseSideY + 0.18, (Math.random() > 0.5 ? 1 : -1) * 14.2, _ctId);
          }
          if (Math.random() > 0.42) {
            addRoadsideBillboard(props, side, baseSideY + 0.18, (Math.random() > 0.5 ? -1 : 1) * (5 + Math.random() * 8));
          }
          if (Math.random() > 0.28) {
            addPedestrianCluster(props, side, baseSideY + 0.18, (Math.random() - 0.5) * 20, 2 + Math.floor(Math.random() * 4));
          }
          // Boulevard 3D trees — strictly on sidewalks of non-intersection blocks (never on cross-roads!)
          if (Math.random() > 0.25) {
            addSimpleTree(props, side * 14.8, baseSideY + 0.18, (Math.random() - 0.5) * 8, false, 0.92);
          }
        }
      });
    }

    function populateTunnel(props, worldZ, baseY) {
      const m = terrain.getCyclePos(worldZ);
      const isEntrance = m >= 2394 && m < 2394 + CH;
      const isExit = m >= 2898 - CH && m < 2898;

      // Continuous concrete walls, ceiling & low safety curbs following the smooth road curve
      props.add(
        buildSideRibbon(1.4, 9.6, -11.9, worldZ, baseY, tunnelWallMat),
        buildSideRibbon(1.4, 9.6, 11.9, worldZ, baseY, tunnelWallMat),
        buildSideRibbon(0.55, 0.55, -10.9, worldZ, baseY, tunnelCurbMat),
        buildSideRibbon(0.55, 0.55, 10.9, worldZ, baseY, tunnelCurbMat)
      );

      // Vaulted ceiling slab shifted up to y = 9.4
      const ceil = buildSideRibbon(25.2, 1.1, 0, worldZ, baseY, tunnelCeilMat);
      ceil.position.y += 9.4;
      props.add(ceil);

      // Structural concrete ribs, warm overhead LED strip lights & side reflector strips
      for (let sz = -CH / 2 + 7; sz < CH / 2; sz += 14) {
        const ly = terrain.getRoadHeight(worldZ + sz) - baseY;
        const leftRib = takeMesh(new THREE.BoxGeometry(0.65, 9.4, 0.75), tunnelPortalMat);
        leftRib.position.set(-11.05, ly + 4.7, sz);
        const rightRib = leftRib.clone();
        rightRib.position.x = 11.05;
        const topRib = takeMesh(new THREE.BoxGeometry(22.8, 0.7, 0.75), tunnelPortalMat);
        topRib.position.set(0, ly + 9.0, sz);

        // Triple warm sodium/LED ceiling fixtures (housing + bright diffuser) every 14m
        [-5.2, 0.0, 5.2].forEach(lx => {
          const housing = takeMesh(new THREE.BoxGeometry(0.76, 0.12, 4.9), tunnelPortalMat);
          housing.position.set(lx, ly + 8.82, sz);
          const strip = takeMesh(new THREE.BoxGeometry(0.52, 0.14, 4.4), tunnelStripMat);
          strip.position.set(lx, ly + 8.70, sz);
          props.add(housing, strip);
        });
        // Warm overhead light pool painted on the asphalt under each fixture (leaving short ~4.8m dim gaps between!)
        if (sharedTex.lampPoolMat) {
          const pool = takeMesh(new THREE.PlaneGeometry(18.5, 9.2), sharedTex.lampPoolMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(0, ly + 0.06, sz);
          props.add(pool);
        }
        // Lower curb hazard reflectors
        [-10.55, 10.55].forEach(rx => {
          const refl = takeMesh(new THREE.BoxGeometry(0.16, 0.24, 1.4), tunnelReflectorMat);
          refl.position.set(rx, ly + 0.55, sz);
          props.add(refl);
        });
        // Emergency exit door + backlit green ВЫХОД/EXIT sign on alternating chunks
        if (sz > -CH / 2 + 12 && sz < CH / 2 - 12 && (chunkSeq % 2 === 0)) {
          const eSide = (chunkSeq % 4 === 0) ? -1 : 1;
          const eFrame = takeMesh(new THREE.BoxGeometry(0.32, 3.0, 1.85), tunnelPortalMat);
          eFrame.position.set(eSide * 11.12, ly + 1.5, sz);
          const eDoor = takeMesh(new THREE.BoxGeometry(0.24, 2.55, 1.38), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55, metalness: 0.35 }));
          eDoor.position.set(eSide * 11.08, ly + 1.3, sz);
          const eSign = takeMesh(new THREE.PlaneGeometry(2.15, 0.8), sharedTex.exitSignMat);
          eSign.position.set(eSide * 10.95, ly + 3.45, sz);
          eSign.rotation.y = eSide > 0 ? -Math.PI / 2 : Math.PI / 2;
          // Roadside overhead arrow marker facing oncoming traffic so it's readable at speed!
          const eSignFace = takeMesh(new THREE.PlaneGeometry(1.85, 0.7), sharedTex.exitSignMat);
          eSignFace.position.set(eSide * 10.15, ly + 3.45, sz + 0.45);
          props.add(eFrame, eDoor, eSign, eSignFace);
        }
        props.add(leftRib, rightRib, topRib);
      }

      // Entrance / Exit concrete portal frames
      if (isEntrance || isExit) {
        const pz = isEntrance ? CH / 2 - 2 : -CH / 2 + 2;
        const py = terrain.getRoadHeight(worldZ + pz) - baseY;
        const pTop = takeMesh(new THREE.BoxGeometry(28.0, 3.6, 2.8), tunnelPortalMat);
        pTop.position.set(0, py + 11.1, pz);
        const pLeft = takeMesh(new THREE.BoxGeometry(3.2, 12.8, 2.8), tunnelPortalMat);
        pLeft.position.set(-13.2, py + 6.4, pz);
        const pRight = pLeft.clone();
        pRight.position.x = 13.2;
        props.add(pTop, pLeft, pRight);
      }
    }

    function populateFields(props, worldZ, baseY) {
      props.add(
        buildSideRibbon(0.22, 0.62, -11.35, worldZ, baseY, sharedTex.guardrailMat),
        buildSideRibbon(0.22, 0.62, 11.35, worldZ, baseY, sharedTex.guardrailMat)
      );
      addStreetLamps(props, worldZ, baseY, true);
      if (chunkSeq % 11 === 0) addHighwaySign(props, worldZ, baseY, 0);
      addRoadSign(props, 12.0, terrain.getRoadHeight(worldZ + 6) - baseY, 6, sharedTex.signSpeed90Mat);
      if (chunkSeq % 2 === 0) {
        addFenceSegment(props, -1, worldZ, baseY);
        addFenceSegment(props, 1, worldZ, baseY);
      }
      if (chunkSeq % 3 === 0) {
        const side = Math.random() > 0.5 ? 1 : -1;
        addWindTurbine(props, side * (42 + Math.random() * 20), terrain.getRoadHeight(worldZ) - baseY, (Math.random() - 0.5) * 14);
      }

      // Grazing cow herds in fields
      if (Math.random() > 0.35) {
        const cSide = Math.random() > 0.5 ? 1 : -1;
        for (let ci = 0; ci < 3; ci++) {
          const cz = (Math.random() - 0.5) * 20;
          addCow(props, cSide * (18 + Math.random() * 18), terrain.getRoadHeight(worldZ + cz) - baseY, cz);
        }
      }
      [-1, 1].forEach(side => {
        for (let i = 0; i < 4; i++) {
          const lz = (Math.random() - 0.5) * (CH - 6);
          const lx = side * (17 + Math.random() * 34);
          const hay = takeMesh(hayGeo, sharedTex.hayMat);
          hay.position.set(lx, terrain.getRoadHeight(worldZ + lz) - baseY + 0.85, lz);
          hay.rotation.y = Math.random() * Math.PI;
          props.add(hay);
        }
        if (Math.random() > 0.35) {
          addSimpleTree(props, side * (16 + Math.random() * 8), terrain.getRoadHeight(worldZ + 8) - baseY, 8, false, 1.05);
        }
        if (Math.random() > 0.72) {
          const barn = new THREE.Group();
          const body = takeMesh(bldgBoxGeo, sharedTex.roofRedMat);
          body.scale.set(9.4, 5.8, 13.6); body.position.y = 2.9;
          const roof = takeMesh(houseRoofGeo, sharedTex.roofSlateMat);
          roof.scale.set(1.62, 1.05, 2.3); roof.position.y = 7.15;
          const barnDoor = takeMesh(new THREE.BoxGeometry(0.22, 3.6, 3.8), vWallPalette[0]);
          barnDoor.position.set(side > 0 ? -4.75 : 4.75, 1.8, 0);
          const loftWin = takeMesh(new THREE.BoxGeometry(0.22, 1.3, 1.5), vWindowMat);
          loftWin.position.set(side > 0 ? -4.75 : 4.75, 4.65, 0);
          const silo = takeMesh(new THREE.CylinderGeometry(2.1, 2.1, 10.2, 10), sharedTex.trimMat);
          silo.position.set(0, 5.1, -8.8);
          const siloCap = takeMesh(new THREE.SphereGeometry(2.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), sharedTex.roofSlateMat);
          siloCap.position.set(0, 10.2, -8.8);
          barn.add(body, roof, barnDoor, loftWin, silo, siloCap);
          barn.position.set(side * (36 + Math.random() * 14), 0, (Math.random() - 0.5) * 12);
          props.add(barn);
        }
      });
    }

    function populateVillage(props, worldZ, baseY) {
      props.add(
        buildSideRibbon(0.22, 0.62, -11.35, worldZ, baseY, sharedTex.guardrailMat),
        buildSideRibbon(0.22, 0.62, 11.35, worldZ, baseY, sharedTex.guardrailMat)
      );
      addStreetLamps(props, worldZ, baseY, true);
      if (chunkSeq % 5 === 0) {
        addIntersectionWithLights(props, worldZ, baseY, true);
      }
      addRoadSign(props, 12.0, terrain.getRoadHeight(worldZ - 4) - baseY, -4, sharedTex.signSpeed40Mat);
      addFenceSegment(props, -1, worldZ, baseY);
      addFenceSegment(props, 1, worldZ, baseY);

      // Village pasture cows
      if (Math.random() > 0.45) {
        const cSide = Math.random() > 0.5 ? 1 : -1;
        addCow(props, cSide * (16 + Math.random() * 8), terrain.getRoadHeight(worldZ) - baseY, (Math.random() - 0.5) * 14);
      }
      [-1, 1].forEach(side => {
        for (let i = 0; i < 2; i++) {
          const lz = -CH / 2 + 11 + i * 20;
          const lx = side * (20 + Math.random() * 11);
          const ly = terrain.getRoadHeight(worldZ + lz) - baseY;

          if (chunkSeq % 5 === 0 && Math.abs(lz) < 14) continue;
          addVillageHouse(props, lx, ly - 0.1, lz, (side > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.18);
        }
        addSimpleTree(props, side * 14.8, terrain.getRoadHeight(worldZ - 6) - baseY, -6, Math.random() > 0.5, 0.95);
        addSimpleTree(props, side * 15.6, terrain.getRoadHeight(worldZ + 12) - baseY, 12, Math.random() > 0.5, 1.0);
      });
    }

    // Russian triangular warning sign: "ОСТОРОЖНО, ОЛЕНИ" (deer crossing)
    let deerSignMat = null;
    function getDeerSignMat() {
      if (deerSignMat) return deerSignMat;
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);

      // Outer red warning triangle
      ctx.beginPath();
      ctx.moveTo(128, 16);
      ctx.lineTo(240, 224);
      ctx.lineTo(16, 224);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.strokeStyle = '#dc2626';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Stylized leaping deer silhouette inside triangle
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(126, 152, 34, 15, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(148, 142); ctx.lineTo(162, 108); ctx.lineTo(174, 114); ctx.lineTo(156, 150);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(172, 110, 12, 7, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // Antlers
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(166, 104); ctx.lineTo(154, 80); ctx.moveTo(160, 92); ctx.lineTo(146, 88); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(172, 103); ctx.lineTo(182, 82); ctx.moveTo(177, 92); ctx.lineTo(188, 90); ctx.stroke();
      // Leaping legs
      ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(146, 160); ctx.lineTo(164, 198); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(104, 162); ctx.lineTo(82, 200); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(98, 154); ctx.lineTo(74, 182); ctx.stroke();

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      deerSignMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      return deerSignMat;
    }

    function addDeerWarningSign(props, side, y, z) {
      const g = new THREE.Group();
      const pole = takeMesh(new THREE.CylinderGeometry(0.06, 0.07, 3.3, 6), sharedTex.lampPoleMat);
      pole.position.y = 1.65;
      const plate = takeMesh(new THREE.PlaneGeometry(1.55, 1.55), getDeerSignMat());
      plate.position.set(0, 3.35, 0.05);
      // Small sub-plate text "ОЛЕНИ 500м"
      const bg = takeMesh(new THREE.BoxGeometry(1.15, 0.42, 0.05), sharedTex.trimMat);
      bg.position.set(0, 2.38, 0.04);
      g.add(pole, plate, bg);
      g.position.set(side * 10.9, y, z);
      props.add(g);
    }

    function populateForest(props, worldZ, baseY) {
      if (chunkSeq % 5 === 0) {
      }
      // Narrower two-lane forest road feel via closer wooden guardrails & mossy shoulder verge
      props.add(
        buildSideRibbon(2.6, 0.08, -9.85, worldZ, baseY, sharedTex.groundForestMat),
        buildSideRibbon(2.6, 0.08,  9.85, worldZ, baseY, sharedTex.groundForestMat),
        buildSideRibbon(0.24, 0.68, -8.9, worldZ, baseY, sharedTex.fenceWoodMat),
        buildSideRibbon(0.24, 0.68,  8.9, worldZ, baseY, sharedTex.fenceWoodMat)
      );
      if (chunkSeq % 11 === 0) addHighwaySign(props, worldZ, baseY, 1);
      if (chunkSeq % 3 === 0) {
      }
      // Occasional roadside sawmill with timber shed & log stacks
      if (chunkSeq % 4 === 0) {
        addSawmill(props, Math.random() > 0.5 ? 1 : -1, worldZ, baseY);
      }

      // Alternating forest biome variant: even cycle = Batched Conifer Forest, odd cycle = Deciduous Broadleaf Forest!
      const isDeciduousForest = (terrain.getCycleIndex ? terrain.getCycleIndex(worldZ) : 0) % 2 === 1;
      const batch = createForestBatch();

      [-1, 1].forEach(side => {
        // Distant conifer treeline silhouette wall (1 plane per side, batched!)
        batch.pushGeo(
          sharedTex.treelineWallMat, treelineWallGeo,
          side * 37.0, terrain.getRoadHeight(worldZ) - baseY - 0.4, 0,
          0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 1, 1, 1
        );

        // ROW 1 (Hero roadside trees — SAFE clearance well behind wooden guardrail at ±8.9!)
        for (let tz = -CH / 2 + 3.5; tz < CH / 2 - 2.0; tz += 7.2) {
          const y = terrain.getRoadHeight(worldZ + tz) - baseY;
          const jz = tz + (Math.random() - 0.5) * 1.6;
          if (isDeciduousForest) {
            const k1 = Math.random() > 0.62 ? 2 : (Math.random() > 0.42 ? 1 : 0);
            addDeciduousTree(props, side * (13.8 + Math.random() * 3.0), y, jz, 0.94 + Math.random() * 0.32, k1);
          } else {
            const spKind = Math.random() < 0.46 ? 0 : (Math.random() < 0.56 ? 2 : 1);
            addTallSpruce(props, side * (14.2 + Math.random() * 3.0), y, jz, 0.90 + Math.random() * 0.32, spKind, batch);
          }
        }

        // ROW 2 (Mid forest): ultra-fast crossed conifer sprites (only 4 tris per tree, batched!)
        for (let tz = -CH / 2 + 2.5; tz < CH / 2 - 1.5; tz += 6.8) {
          const y = terrain.getRoadHeight(worldZ + tz) - baseY;
          const jz = tz + (Math.random() - 0.5) * 2.0;
          if (isDeciduousForest) {
            addDeciduousTree(props, side * (19.0 + Math.random() * 5.2), y + 0.12, jz, 1.06 + Math.random() * 0.38);
          } else {
            const spKind2 = Math.random() < 0.52 ? 0 : (Math.random() < 0.52 ? 1 : 2);
            pushConiferSprite(batch, side * (19.0 + Math.random() * 5.5), y + 0.10, jz, 0.96 + Math.random() * 0.36, spKind2);
          }
        }

        // ROW 3 (Deep forest wall): taller crossed conifer sprites blocking all sky gaps!
        for (let tz = -CH / 2 + 4.0; tz < CH / 2 - 2.0; tz += 8.6) {
          const y = terrain.getRoadHeight(worldZ + tz) - baseY;
          const jz = tz + (Math.random() - 0.5) * 2.4;
          if (!isDeciduousForest) {
            pushConiferSprite(batch, side * (27.0 + Math.random() * 8.5), y + 0.25, jz, 1.16 + Math.random() * 0.42, Math.random() < 0.65 ? 0 : 1);
          }
        }

        // UNDERSTORY: low shrubs + young spruce saplings safely behind guardrail!
        for (let tz = -CH / 2 + 2.5; tz < CH / 2 - 1.5; tz += 6.4) {
          const y = terrain.getRoadHeight(worldZ + tz) - baseY;
          addUnderstoryShrub(batch, side * (12.4 + Math.random() * 3.8), y, tz + (Math.random() - 0.5) * 1.6, 0.86 + Math.random() * 0.32);
          if (!isDeciduousForest && Math.random() > 0.58) {
            pushConiferSprite(batch, side * (14.6 + Math.random() * 4.2), y, tz + (Math.random() - 0.5) * 1.8, 0.34 + Math.random() * 0.16, 0);
          }
        }

        if (Math.random() > 0.55) {
          const lz = (Math.random() - 0.5) * 24;
          const log = takeMesh(logGeo, sharedTex.treeTrunkMat);
          log.position.set(side * (13.8 + Math.random() * 5), terrain.getRoadHeight(worldZ + lz) - baseY + 0.22, lz);
          log.rotation.y = (Math.random() - 0.5) * 1.4;
          props.add(log);
        }
      });
      batch.flush(props);
    }

    function populateMountains(props, worldZ, baseY) {
      if (chunkSeq % 6 === 0) {
      }
      props.add(
        buildSideRibbon(0.22, 0.62, -11.35, worldZ, baseY, sharedTex.guardrailMat),
        buildSideRibbon(0.22, 0.62, 11.35, worldZ, baseY, sharedTex.guardrailMat)
      );
      if (chunkSeq % 11 === 0) addHighwaySign(props, worldZ, baseY, 2);
      if (chunkSeq % 2 === 0) {
        if (Math.abs(terrain.getRoadCurveAngle(worldZ - 60) - terrain.getRoadCurveAngle(worldZ)) > 0.1) addRoadSign(props, 12.0, terrain.getRoadHeight(worldZ) - baseY, 0, sharedTex.signWarnCurveMat);
        [-11.45, 11.45].forEach(cx => {
          const ch = takeMesh(chevronGeo, sharedTex.chevronMat);
          ch.position.set(cx, terrain.getRoadHeight(worldZ - 10) - baseY + 1.05, -10);
          ch.rotation.y = cx > 0 ? -Math.PI * 0.1 : Math.PI * 0.1;
          props.add(ch);
        });
      }

      const mtMat = sharedTex.alpinePeakMat || sharedTex.groundMountainMat;
      [-1, 1].forEach(side => {
        for (let i = 0; i < 3; i++) {
          const lz = -CH / 2 + 7 + i * 13;
          const s = 5.5 + Math.random() * 9.5;
          // Exact safe clearance outside road & guardrail (zero road intrusion!)
          const lx = side * (24 + s * 0.55 + Math.random() * 20);
          const ly = terrain.getRoadHeight(worldZ + lz) - baseY;
          const rGeo = detailedRockGeos[(chunkSeq + i + (side > 0 ? 1 : 0)) % detailedRockGeos.length];
          const rock = takeMesh(rGeo, mtMat);
          rock.scale.set(s * 1.1, s * 1.55, s * 1.2);
          rock.position.set(lx, ly + s * 0.65, lz);
          rock.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.35);
          rock.castShadow = false;
          rock.receiveShadow = true;
          props.add(rock);
          // Soft organic snow cap blended onto tallest original rock formations
          if (s > 9.5) {
            const cap = takeMesh(detailedRockGeos[(i + 2) % detailedRockGeos.length], sharedTex.snowCapMat);
            cap.scale.set(s * 0.64, s * 0.36, s * 0.68);
            cap.position.set(lx, ly + s * 1.72, lz);
            cap.rotation.set(0, Math.random() * Math.PI * 2, 0);
            props.add(cap);
          }
        }
        // Scattered smaller angular stones & earthy soil patches (darken in rain, cover with snow!)
        const soilMat = sharedTex.alpineSoilMat || sharedTex.groundMountainMat;
        for (let si = 0; si < 3; si++) {
          const sz = -CH / 2 + 8 + si * 13 + (Math.random() - 0.5) * 4;
          const sx = side * (13.6 + Math.random() * 6.8);
          const sy = terrain.getRoadHeight(worldZ + sz) - baseY;
          const patch = takeMesh(new THREE.CircleGeometry(2.6 + Math.random() * 2.4, 8), soilMat);
          patch.rotation.x = -Math.PI / 2;
          patch.position.set(sx, sy + 0.03, sz);
          props.add(patch);

          const stGeo = detailedRockGeos[(chunkSeq + si) % detailedRockGeos.length];
          const stS = 0.65 + Math.random() * 1.35;
          const stone = takeMesh(stGeo, mtMat);
          stone.scale.set(stS * 1.25, stS * 0.72, stS * 1.05);
          stone.position.set(sx + (Math.random() - 0.5) * 1.8, sy + stS * 0.28, sz + (Math.random() - 0.5) * 1.8);
          stone.rotation.set(Math.random() * 0.4, Math.random() * Math.PI * 2, Math.random() * 0.4);
          props.add(stone);
        }
                for (let tz = -CH / 2 + 6; tz < CH / 2; tz += 13) {
          addSimpleTree(props, side * (14.5 + Math.random() * 5), terrain.getRoadHeight(worldZ + tz) - baseY, tz, true, 0.95 + Math.random() * 0.4);
        }
      });
    }


    const rampDeckMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15, roughness: 0.45, metalness: 0.55, envMapIntensity: 0.65
    });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, roughness: 0.6, metalness: 0.25
    });
    const rubbleMat = sharedTex.groundMountainMat;

    function populateBrokenBridge(props, worldZ, baseY) {
      // Deep water below chasm
      const water = takeMesh(new THREE.PlaneGeometry(240, CH + 2), sharedTex.waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, -16 - baseY * 0.2, 0);
      props.add(water);

      const cPosStart = terrain.getCyclePos(worldZ + CH * 0.5);
      const cPosEnd = terrain.getCyclePos(worldZ - CH * 0.5);

      // Broken / tilted bridge barriers & rusted piers
      for (let side of [-1, 1]) {
        for (let dz = -CH / 2 + 5; dz < CH / 2; dz += 14) {
          const mLocal = terrain.getCyclePos(worldZ + dz);
          if (mLocal > terrain.RAMP_END && mLocal < terrain.GAP_END) continue;
          const sy = terrain.getRoadHeight(worldZ + dz) - baseY;
          const rail = takeMesh(new THREE.BoxGeometry(0.55, 1.1, 10.5), sharedTex.steelBridgeMat);
          rail.position.set(side * 10.6, sy + 0.55, dz);
          rail.rotation.z = side * (0.04 + Math.random() * 0.22);
          rail.rotation.x = (Math.random() - 0.5) * 0.1;
          props.add(rail);
        }
        // Massive concrete support pier beneath
        const pier = takeMesh(new THREE.BoxGeometry(2.6, 26, 2.6), sharedTex.curbMat);
        pier.position.set(side * 9.8, -13, 0); props.add(pier);
      }

      // Damaged crooked street lamps
      if (chunkSeq % 2 === 0) {
        const lamp = takeMesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6), sharedTex.lampPoleMat);
        lamp.position.set(-10.5, 3.0, -6);
        lamp.rotation.z = -0.28;
        props.add(lamp);
      }

      // Concrete rubble chunks along the shoulder
      for (let i = 0; i < 4; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const mLocal = terrain.getCyclePos(worldZ + (i - 1.5) * 8);
        if (mLocal > terrain.RAMP_END && mLocal < terrain.GAP_END) continue;
        const rb = takeMesh(new THREE.DodecahedronGeometry(0.55 + Math.random() * 0.65, 0), rubbleMat);
        rb.position.set(side * (9.2 + Math.random() * 0.9), 0.35, (i - 1.5) * 8);
        props.add(rb);
      }

      // Hazard warning sign before the ramp!
      if (cPosStart < terrain.RAMP_START && cPosEnd > terrain.RAMP_START - 60) {
        const sign = takeMesh(new THREE.PlaneGeometry(5.8, 1.8), sharedTex.chevronMat);
        sign.position.set(0, 6.4, 0); props.add(sign);
      }

      // Build the LAUNCH RAMP (трамплин!) right at RAMP_START..RAMP_END
      const rampCenterM = (terrain.RAMP_START + terrain.RAMP_END) * 0.5;
      const rampDz = -(rampCenterM - terrain.getCyclePos(worldZ));
      if (Math.abs(rampDz) < CH * 0.85) {
        const rampLen = terrain.RAMP_END - terrain.RAMP_START;
        const rampHeight = 3.4;
        const rampGroup = new THREE.Group();
        const deck = takeMesh(new THREE.BoxGeometry(19.6, 0.55, rampLen + 1.0), sharedTex.steelBridgeMat);
        const angle = Math.atan2(rampHeight, rampLen);
        deck.position.set(0, rampHeight * 0.5, 0);
        deck.rotation.x = angle;
        rampGroup.add(deck);
        // Bright yellow hazard rails on ramp edges
        [-9.6, 9.6].forEach(rx => {
          const rbar = takeMesh(new THREE.BoxGeometry(0.42, 0.65, rampLen + 1.0), rampDeckMat);
          rbar.position.set(rx, rampHeight * 0.5 + 0.4, 0);
          rbar.rotation.x = angle;
          rampGroup.add(rbar);
        });
        // Glowing hazard stripe near lip
        const lip = takeMesh(new THREE.BoxGeometry(19.4, 0.32, 1.6), hazardMat);
        lip.position.set(0, rampHeight + 0.1, -rampLen * 0.46);
        rampGroup.add(lip);
        rampGroup.position.set(0, 0, rampDz);
        props.add(rampGroup);
      }

      // Rebar/broken deck edges sticking out into the chasm
      const gapCenterM = (terrain.RAMP_END + terrain.GAP_END) * 0.5;
      const gapDz = -(gapCenterM - terrain.getCyclePos(worldZ));
      if (Math.abs(gapDz) < CH * 0.9) {
        [-1, 1].forEach(endSide => {
          for (let rx = -8; rx <= 8; rx += 3.2) {
            const bar = takeMesh(new THREE.BoxGeometry(0.18, 0.18, 3.6), sharedTex.steelBridgeMat);
            bar.position.set(rx, -0.35, gapDz + endSide * 18.2);
            bar.rotation.x = endSide * 0.25;
            props.add(bar);
          }
        });
      }
    }


    function instanceStatic(props) {
      const groups = new Map();
      for (const o of props.children) {
        if (!o.isMesh || o.isInstancedMesh || o.children.length || !o.visible || o.renderOrder) continue;
        if (!sharedGeoms.has(o.geometry) || Array.isArray(o.material) || o.material.transparent) continue;
        if (o.userData.noBake || o.userData.dynamic) continue;
        const key = o.geometry.uuid + o.material.uuid + o.castShadow + o.receiveShadow;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      }
      groups.forEach(list => {
        if (list.length < 3) return;
        const im = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length);
        im.castShadow = list[0].castShadow;
        im.receiveShadow = list[0].receiveShadow;
        list.forEach((o, i) => { o.updateMatrix(); im.setMatrixAt(i, o.matrix); props.remove(o); });
        im.computeBoundingSphere();
        props.add(im);
      });
    }

    // 2: rebuild is split in two frames: road first, props next
    let pendingChunk = null, pendingZ = 0, mergeChunk = null;
    function flushPending() {
      if (pendingChunk) { fillChunk(pendingChunk, pendingZ); mergeChunk = pendingChunk; pendingChunk = null; }
      else if (mergeChunk) { mergeStatic(mergeChunk.userData.props); mergeChunk = null; }
    }
    function populateChunk(chunk, worldZ) {
      prepareChunk(chunk, worldZ);
      fillChunk(chunk, worldZ);
      mergeStatic(chunk.userData.props);
      if (mergeChunk === chunk) mergeChunk = null;
    }

    function prepareChunk(chunk, worldZ) {
      chunkSeq++;
      const biome = terrain.getBiomeAtZ(worldZ);
      const baseY = terrain.getRoadHeight(worldZ);
      const baseCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ) : 0;
      chunk.position.set(baseCurveX, baseY, worldZ);
      chunk.userData.biome = biome;
      chunk.userData.cityTypeIdx = terrain.getCityTypeIndexAtZ(worldZ);

      updateRoadAndSides(chunk, worldZ, biome);
      chunk.visible = !window.CityDrive.forks.inZone(-worldZ);

      const props = chunk.userData.props;
      clearGroup(props);
      // Prune detached traffic lights / windmill rotors
      for (let i = trafficLights.length - 1; i >= 0; i--) {
        if (!trafficLights[i].rBulb.parent || !trafficLights[i].rBulb.parent.parent) trafficLights.splice(i, 1);
      }
      for (let i = windRotors.length - 1; i >= 0; i--) {
        if (!windRotors[i].rotor.parent || !windRotors[i].rotor.parent.parent) windRotors.splice(i, 1);
      }
      for (let i = ferrisRotors.length - 1; i >= 0; i--) {
        if (!ferrisRotors[i].rotor.parent || !ferrisRotors[i].rotor.parent.parent) ferrisRotors.splice(i, 1);
      }

    }

    function fillChunk(chunk, worldZ) {
      const biome = chunk.userData.biome;
      const baseY = terrain.getRoadHeight(worldZ);
      const baseCurveX = terrain.getRoadCurveX ? terrain.getRoadCurveX(worldZ) : 0;
      const props = chunk.userData.props;

      if (!chunk.visible) return;

      // Center road studs (single clean pass)
      for (let sz = -CH / 2 + 4; sz < CH / 2; sz += 14) {
        const sy = terrain.getRoadHeight(worldZ + sz) - baseY;
        const stud = takeMesh(studGeo, sharedTex.studMat);
        stud.position.set(0, sy + 0.045, sz);
        props.add(stud);
      }

      if (biome === 'city') populateCity(props, worldZ, baseY);
      else if (biome === 'fields') populateFields(props, worldZ, baseY);
      else if (biome === 'village') populateVillage(props, worldZ, baseY);
      else if (biome === 'forest') populateForest(props, worldZ, baseY);
      else if (biome === 'mountains') populateMountains(props, worldZ, baseY);
      else if (biome === 'tunnel') { populateTunnel(props, worldZ, baseY); addTunnelHill(props); }
      else if (biome === 'bridge') {
        bridge.buildBridgeDeckProps(props, sharedTex, worldZ, chunkSeq % 3 === 0);
        addStreetLamps(props, worldZ, baseY, true);
      } else if (biome === 'broken_bridge') {
        populateBrokenBridge(props, worldZ, baseY);
      }

      // Align every discrete prop along the horizontal road curve
      // Never Euler-rotate flat horizontal meshes (rotation.x ~ -PI/2), or they tilt upward into the air!
      decorate(props, biome, Math.round(-worldZ / CH));

      if (biome !== 'city' && terrain.getRoadCurveX && Math.abs(baseCurveX) + Math.abs(terrain.getRoadCurveAngle(worldZ)) > 0.0001) {
        for (let i = 0; i < props.children.length; i++) {
          const ch = props.children[i];
          if (ch.userData && (ch.userData.isCurveDeformed || ch.userData.noCurveRotate)) continue;
          const wz = worldZ + ch.position.z;
          ch.position.x += terrain.getRoadCurveX(wz) - baseCurveX;
          if (Math.abs(ch.rotation.x) < 0.25 && Math.abs(ch.rotation.z) < 0.25) {
            ch.rotation.y += terrain.getRoadCurveAngle(wz);
          }
        }
      }
      instanceStatic(props);
    }

    for (let i = 0; i < C.CHUNK_COUNT; i++) {
      const ch = buildChunk();
      populateChunk(ch, -i * CH + CH);
      scene.add(ch);
      chunks.push(ch);
    }

    function reset() {
      pendingChunk = mergeChunk = null;
      chunkSeq = 0;
      for (let i = 0; i < chunks.length; i++) {
        populateChunk(chunks[i], -i * CH + CH);
      }
    }

    function update(playerZ, dt = 0.016, timeSec = 0) {
      // Spin wind turbines in fields
      for (let i = 0; i < windRotors.length; i++) {
        windRotors[i].rotor.rotation.z -= windRotors[i].spd * dt;
      }
      for (let i = 0; i < ferrisRotors.length; i++) {
        ferrisRotors[i].rotor.rotation.z += ferrisRotors[i].spd * dt;
      }
      // Cycle traffic lights smoothly (green -> yellow -> red)
      for (let i = 0; i < trafficLights.length; i++) {
        const tl = trafficLights[i];
        const phase = (timeSec + tl.offset) % 10;
        if (phase < 5.5) {
          tl.gBulb.material = sharedTex.trafficLightGreenMat;
          tl.yBulb.material = sharedTex.trafficLightOffMat;
          tl.rBulb.material = sharedTex.trafficLightOffMat;
        } else if (phase < 7.0) {
          tl.gBulb.material = sharedTex.trafficLightOffMat;
          tl.yBulb.material = sharedTex.trafficLightYellowMat;
          tl.rBulb.material = sharedTex.trafficLightOffMat;
        } else {
          tl.gBulb.material = sharedTex.trafficLightOffMat;
          tl.yBulb.material = sharedTex.trafficLightOffMat;
          tl.rBulb.material = sharedTex.trafficLightRedMat;
        }
      }
      if (pendingChunk || mergeChunk) { flushPending(); return; }
      for (let i = 0; i < chunks.length; i++) {
        const ch = chunks[i];
        if (ch.position.z > playerZ + CH * 2) {
          pendingZ = ch.position.z - CH * C.CHUNK_COUNT;
          pendingChunk = ch;
          prepareChunk(ch, pendingZ);
          break;
        }
      }
    }

    function rebuildAhead(fromZ) {
      flushPending();
      flushPending();
      for (let i = 0; i < chunks.length; i++) {
        if (chunks[i].position.z < fromZ) {
          populateChunk(chunks[i], chunks[i].position.z);
        }
      }
    }


    return { chunks, reset, update, rebuildAhead };
  }

  window.CityDrive.world = { createWorldSystem };
})();
