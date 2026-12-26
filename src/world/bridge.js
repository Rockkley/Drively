window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

  function makeDeckRibbon(width, height, xOffset, yOffset, worldZ, baseY, mat) {
    const CH = C.CHUNK_LEN;
    const Z_SEGS = 8;
    const getH = window.CityDrive.terrain.getRoadHeight;
    const geo = new THREE.BoxGeometry(width, height, CH, 1, 1, Z_SEGS);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lz = pos.getZ(i);
      pos.setY(i, pos.getY(i) + (getH(worldZ + lz) - baseY));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(xOffset, yOffset, 0);
    return mesh;
  }

  function buildBridgeDeckProps(props, sharedTex, worldZ, isTowerChunk) {
    const deckMat = sharedTex.steelBridgeMat;
    const cableMat = sharedTex.cableMat;
    const railMat = sharedTex.guardrailMat;
    const waterMat = sharedTex.waterMat;
    const CH = C.CHUNK_LEN;
    const getH = window.CityDrive.terrain.getRoadHeight;
    const baseY = getH(worldZ);

    // River / sea water plane far below the bridge
    const water = new THREE.Mesh(new THREE.PlaneGeometry(290, CH + 2), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -11.5 - baseY;
    props.add(water);

    // Continuous ribbons (only 5 draw calls total instead of 18+!)
    props.add(
      makeDeckRibbon(0.58, 1.05, -11.35, 0.52, worldZ, baseY, deckMat),
      makeDeckRibbon(0.58, 1.05,  11.35, 0.52, worldZ, baseY, deckMat),
      makeDeckRibbon(0.20, 0.16, -11.35, 1.48, worldZ, baseY, railMat),
      makeDeckRibbon(0.20, 0.16,  11.35, 1.48, worldZ, baseY, railMat),
      makeDeckRibbon(23.4, 1.35,  0.0,  -0.72, worldZ, baseY, deckMat)
    );

    // Bridge piers dropping into the water
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 26, 4.2), deckMat);
    pier.position.set(-7.5, -13.5, 0);
    const pierR = pier.clone();
    pierR.position.x = 7.5;
    props.add(pier, pierR);

    // Cable-stayed pylons & diagonal cables on tower chunks
    if (isTowerChunk) {
      const pylonH = 38;
      [-12.2, 12.2].forEach(px => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, pylonH, 3.0), deckMat);
        tower.position.set(px, pylonH * 0.5 - 6, 0);
        props.add(tower);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 5, 5), sharedTex.beaconMat);
        beacon.position.set(px, pylonH - 5.5, 0);
        props.add(beacon);

        for (let k = 1; k <= 4; k++) {
          [-1, 1].forEach(dir => {
            const topY = pylonH - 9 - k * 2.4;
            const endZ = dir * (k * 6.2);
            const endY = (getH(worldZ + endZ) - baseY) + 0.8;
            const dz = endZ;
            const dy = topY - endY;
            const len = Math.hypot(dz, dy);
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 4), cableMat);
            cable.position.set(px, (topY + endY) * 0.5, endZ * 0.5);
            cable.rotation.x = Math.atan2(dz, dy);
            props.add(cable);
          });
        }
      });

      const cross = new THREE.Mesh(new THREE.BoxGeometry(26.4, 2.2, 2.2), deckMat);
      cross.position.set(0, 26.5, 0);
      props.add(cross);
    }
  }

  window.CityDrive.bridge = { buildBridgeDeckProps };
})();
