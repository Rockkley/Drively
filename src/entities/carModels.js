window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

  // Soft volumetric additive afterburner plume texture (white-hot core -> cyan -> sapphire -> transparent)
  function createPlumeTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 48, 4, 64, 118, 128);
    g.addColorStop(0.00, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.18, 'rgba(186, 240, 255, 0.92)');
    g.addColorStop(0.42, 'rgba(56, 189, 248, 0.62)');
    g.addColorStop(0.72, 'rgba(37, 99, 235, 0.22)');
    g.addColorStop(1.00, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeGlowFlameGroup(plumeTex, mat, scaleX, scaleLen) {
    const grp = new THREE.Group();
    const geo = new THREE.PlaneGeometry(scaleX, scaleLen);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, scaleLen * 0.42);
    const p1 = new THREE.Mesh(geo, mat);
    const p2 = new THREE.Mesh(geo, mat);
    p2.rotation.z = Math.PI / 2;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: plumeTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    halo.scale.set(scaleX * 1.15, scaleX * 1.15, 1);
    halo.position.set(0, 0, 0.08);
    grp.add(p1, p2, halo);
    grp.userData.haloMat = halo.material;
    return grp;
  }

  function buildPlayerCar(scene, sharedTex, initialPaintHex) {
    const playerCar = new THREE.Group();
    const playerBodyPivot = new THREE.Group();
    playerCar.add(playerBodyPivot);

    const playerPaintMat = new THREE.MeshPhysicalMaterial({
      color: initialPaintHex,
      metalness: 0.62,
      roughness: 0.11,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0,
      ior: 1.62,
      normalMap: sharedTex.carFlakeNormalTex || null,
      normalScale: new THREE.Vector2(0.05, 0.05),
      envMapIntensity: 2.35
    });
    if (window.CityDrive.textures.attachClearcoatHorizon) window.CityDrive.textures.attachClearcoatHorizon(playerPaintMat);
    const glassMat = sharedTex.glassMat;
    const trimMat = sharedTex.trimMat;
    const rimMat = sharedTex.rimMat;
    const tireMat = sharedTex.tireMat;
    const caliperMat = sharedTex.caliperMat;

    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xaa1111 });
    const tailHaloMat = new THREE.SpriteMaterial({
      map: sharedTex.redHaloTex,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    // ==================== SMOOTH BEVELED GT SUPERCAR BODY ====================
    // Extrude aerodynamic side profile along X for silky rounded edges (zero boxy slabs!)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.12, 0.34);                        // front lower lip
    bodyShape.quadraticCurveTo(-2.30, 0.44, -2.26, 0.62); // rounded nose curve
    bodyShape.quadraticCurveTo(-2.06, 0.78, -1.52, 0.86); // low sweeping front hood
    bodyShape.quadraticCurveTo(-1.05, 0.90, -0.78, 0.86); // cowl base of windshield
    bodyShape.lineTo(-0.62, 0.48);                        // open recessed cockpit tub front wall
    bodyShape.lineTo(1.06, 0.48);                         // sunken cabin floor (never cuts steering wheel!)
    bodyShape.lineTo(1.22, 0.90);                         // rear bulkhead up to deck
    bodyShape.quadraticCurveTo(1.78, 0.94, 2.12, 0.84);   // muscular rear haunch & deck
    bodyShape.quadraticCurveTo(2.30, 0.76, 2.28, 0.48);   // rounded tail curve
    bodyShape.lineTo(2.14, 0.34);                         // diffuser tuck
    bodyShape.lineTo(-2.12, 0.34);

    const bodyExtrude = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.78,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.09,
      bevelSegments: 4,
      curveSegments: 16
    });
    // Center along X (extrusion happened along +Z) and rotate so profile runs along +Z
    bodyExtrude.translate(0, 0, -0.89);
    bodyExtrude.rotateY(-Math.PI / 2);
    bodyExtrude.computeVertexNormals();

    const chassis = new THREE.Mesh(bodyExtrude, playerPaintMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    playerBodyPivot.add(chassis);

    // Dark recessed front grille mouth with multi-slat radiator vanes & intercooler core
    const frontGrillRecess = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.12), trimMat);
    frontGrillRecess.position.set(0, 0.44, -2.31);
    playerBodyPivot.add(frontGrillRecess);
    for (let gi = -2; gi <= 2; gi++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.018, 0.04), rimMat);
      slat.position.set(0, 0.44 + gi * 0.042, -2.375);
      playerBodyPivot.add(slat);
    }
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.055, 0.46), trimMat);
    splitter.position.set(0, 0.25, -2.22);
    playerBodyPivot.add(splitter);
    // Rounded front splitter corner caps
    const capGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.055, 10);
    [-0.98, 0.98].forEach(cx => {
      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.position.set(cx, 0.25, -2.28);
      playerBodyPivot.add(cap);
    });

    // Side skirts, sculpted intakes, rounded fender arches & aerodynamic teardrop mirrors
    const archGeo = new THREE.TorusGeometry(0.46, 0.075, 10, 20, Math.PI * 1.05);
    archGeo.rotateY(Math.PI / 2);
    const mirrorCapGeo = new THREE.SphereGeometry(0.105, 12, 10);
    mirrorCapGeo.scale(1.25, 0.56, 0.85);
    const mirrorTurnMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });

    [-1, 1].forEach(side => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 2.72), trimMat);
      skirt.position.set(side * 1.06, 0.30, 0.0);
      playerBodyPivot.add(skirt);

      // Sculpted recessed side air intake behind door
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.78), trimMat);
      intake.position.set(side * 1.02, 0.62, 0.52);
      playerBodyPivot.add(intake);

      // Smooth curved fender arches around front & rear wheels
      [-1.32, 1.32].forEach(az => {
        const arch = new THREE.Mesh(archGeo, playerPaintMat);
        arch.position.set(side * 1.02, 0.39, az);
        arch.rotation.z = -0.02;
        arch.castShadow = true;
        playerBodyPivot.add(arch);
      });

      // Sleek rounded teardrop wing mirrors on angled stalks + LED turn signal strip
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.22, 8), trimMat);
      stalk.position.set(side * 0.99, 0.93, -0.58);
      stalk.rotation.z = side * -1.05;
      const mirror = new THREE.Mesh(mirrorCapGeo, playerPaintMat);
      mirror.position.set(side * 1.15, 0.99, -0.55);
      mirror.castShadow = true;
      const turnStrip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.025), mirrorTurnMat);
      turnStrip.position.set(side * 1.17, 0.99, -0.63);
      playerBodyPivot.add(stalk, mirror, turnStrip);
    });

    // Smooth curved carbon hood vent
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.038, 0.58), trimMat);
    hoodVent.position.set(0, 0.895, -1.36);
    hoodVent.rotation.x = 0.08;
    playerBodyPivot.add(hoodVent);

    // ==================== VISIBLE DETAILED INTERIOR CABIN ====================
    const cabinDarkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, metalness: 0.12 });
    const seatBolsterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.08 });
    const seatAccentMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, metalness: 0.1 });
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 1.85), cabinDarkMat);
    cabinFloor.position.set(0, 0.68, 0.12);
    const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 1.48), cabinDarkMat);
    centerConsole.position.set(0, 0.82, 0.05);
    playerBodyPivot.add(cabinFloor, centerConsole);

    // Two sculpted sport bucket seats with side bolsters & headrests
    [-0.42, 0.42].forEach(sx => {
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.50), seatBolsterMat);
      seatBase.position.set(sx, 0.77, 0.20);
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.12), seatBolsterMat);
      seatBack.position.set(sx, 1.02, 0.46);
      seatBack.rotation.x = -0.22;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.10), seatAccentMat);
      headrest.position.set(sx, 1.32, 0.52);
      headrest.rotation.x = -0.18;
      playerBodyPivot.add(seatBase, seatBack, headrest);
    });

    // ==================== OPEN GREENHOUSE: PILLARS + TRANSPARENT GLASS ====================
    const pillarMat = trimMat;
    // Sleek curved roof panel
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.46, 0.0);
    roofShape.quadraticCurveTo(0.18, 0.07, 0.86, 0.0);
    roofShape.lineTo(0.86, -0.055);
    roofShape.quadraticCurveTo(0.18, 0.01, -0.46, -0.055);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 1.30, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3
    });
    roofGeo.translate(0, 0, -0.65);
    roofGeo.rotateY(-Math.PI / 2);
    roofGeo.computeVertexNormals();
    const roofCap = new THREE.Mesh(roofGeo, playerPaintMat);
    roofCap.position.set(0, 1.44, 0.08);
    roofCap.castShadow = true;
    playerBodyPivot.add(roofCap);

    // Dedicated tint-ready reflective automotive glass material for player car (supports future color tinting)
    const playerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c1e34,
      metalness: 0.90,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 2.55
    });
    if (window.CityDrive.textures.attachClearcoatHorizon) {
      window.CityDrive.textures.attachClearcoatHorizon(playerGlassMat);
    }

    // Slim A, B, and C pillars framing the transparent glass (angles verified: +X rot tilts top toward +Z!)
    const pillars = [];
    [-1, 1].forEach(side => {
      // A-pillar slopes from lower front (-0.98, 0.89) UP & BACK to roof (-0.42, 1.37) -> rotX = +0.82
      const aPil = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 0.72, 8), pillarMat);
      aPil.position.set(side * 0.75, 1.17, -0.68);
      aPil.rotation.x = 0.82;
      aPil.rotation.z = side * 0.14;
      // B-pillar (door center, tilts inward toward roof)
      const bPil = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.46, 0.075), pillarMat);
      bPil.position.set(side * 0.74, 1.13, 0.24);
      bPil.rotation.z = side * 0.20;
      // C-pillar slopes from lower rear (+1.38, 0.89) UP & FORWARD to roof (+0.78, 1.37) -> rotX = -0.92
      const cPil = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.82, 8), playerPaintMat);
      cPil.position.set(side * 0.74, 1.18, 1.25);
      cPil.rotation.x = -0.89;
      cPil.rotation.z = side * 0.14;
      playerBodyPivot.add(aPil, bPil, cPil);
      pillars.push(aPil, bPil, cPil);
    });

    // Windshield: bottom at front hood, top tilted BACKWARD (+Z) to meet front roof header (rotX = +0.82)
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.72), playerGlassMat);
    windshield.position.set(0, 1.17, -0.68);
    windshield.rotation.x = 0.82;
    playerBodyPivot.add(windshield);

    // Rear fastback glass with subtle dark frit border so it reads clearly from rear chase view
    const rearGlassGroup = new THREE.Group();
    rearGlassGroup.position.set(0, 1.18, 1.25);
    rearGlassGroup.rotation.x = -0.89;
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.84), playerGlassMat);
    const rgBorderTop = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.045, 0.015), trimMat);
    rgBorderTop.position.set(0, 0.42, 0.005);
    const rgBorderBot = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 0.015), trimMat);
    rgBorderBot.position.set(0, -0.42, 0.005);
    const rgBorderL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.86, 0.015), trimMat);
    rgBorderL.position.set(-0.72, 0, 0.005);
    const rgBorderR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.86, 0.015), trimMat);
    rgBorderR.position.set(0.72, 0, 0.005);
    rearGlassGroup.add(rearGlass, rgBorderTop, rgBorderBot, rgBorderL, rgBorderR);
    playerBodyPivot.add(rearGlassGroup);

    // Side windows: pre-rotated around Y in geometry so rotation.z tilts TOP cleanly INWARD toward roof!
    const sideWinShape = new THREE.Shape();
    sideWinShape.moveTo(-0.88, -0.22); // front lower corner
    sideWinShape.lineTo(1.06, -0.22);  // rear lower corner
    sideWinShape.lineTo(0.74, 0.23);   // rear upper corner (matches fastback C-pillar)
    sideWinShape.lineTo(-0.46, 0.23);  // front upper corner (matches A-pillar)
    sideWinShape.closePath();
    const sideWinGeoL = new THREE.ShapeGeometry(sideWinShape);
    sideWinGeoL.rotateY(Math.PI / 2);
    const sideWinGeoR = new THREE.ShapeGeometry(sideWinShape);
    sideWinGeoR.rotateY(-Math.PI / 2);

    const sideWinL = new THREE.Mesh(sideWinGeoL, playerGlassMat);
    sideWinL.position.set(-0.77, 1.13, 0.16);
    sideWinL.rotation.z = -0.20; // left side tilts inward (+X)
    const sideWinR = new THREE.Mesh(sideWinGeoR, playerGlassMat);
    sideWinR.position.set(0.77, 1.13, 0.16);
    sideWinR.rotation.z = 0.20;  // right side tilts inward (-X)
    playerBodyPivot.add(sideWinL, sideWinR);

    // Keep glass & pillars VISIBLE in cockpit view so player sees real tinted glass & frame from inside!
    const exteriorCabinMeshes = [];

    // Rear diffuser with fins & quad exhaust pipes
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.20, 0.26), trimMat);
    diffuser.position.set(0, 0.34, 2.24);
    playerBodyPivot.add(diffuser);
    [-0.4, -0.14, 0.14, 0.4].forEach(fx => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.28), trimMat);
      fin.position.set(fx, 0.29, 2.3);
      playerBodyPivot.add(fin);
    });
    const pipeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.2, 8);
    pipeGeo.rotateX(Math.PI / 2);
    [-0.72, -0.56, 0.56, 0.72].forEach(ex => {
      const pipe = new THREE.Mesh(pipeGeo, rimMat);
      pipe.position.set(ex, 0.36, 2.32);
      playerBodyPivot.add(pipe);
    });

    // GT rear wing with swan-neck struts & side endplates
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.055, 0.36), trimMat);
    spoiler.position.set(0, 1.14, 2.12);
    spoiler.rotation.x = 0.08;
    playerBodyPivot.add(spoiler);
    [-0.99, 0.99].forEach(ep => {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.42), playerPaintMat);
      endplate.position.set(ep, 1.12, 2.14);
      playerBodyPivot.add(endplate);
    });
    [-0.64, 0.64].forEach(sx => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.16), trimMat);
      strut.position.set(sx, 0.98, 2.08);
      playerBodyPivot.add(strut);
    });

    // LED DRL & Tail light bar + halos
    const drlBar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.07, 0.08), headlightMat);
    drlBar.position.set(0, 0.68, -2.30);
    playerBodyPivot.add(drlBar);
    // Ground light comes strictly from real dynamic headlight SpotLights (no flat sprite beams)

    // Extra detail: roof aero fin, rear louvers & front intake LED strips
    const roofFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.58), playerPaintMat);
    roofFin.position.set(0, 1.38, 0.42);
    playerBodyPivot.add(roofFin);
    [-0.4, 0.0, 0.4].forEach(lz => {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.03, 0.09), trimMat);
      louver.position.set(0, 0.94, 1.28 + lz * 0.45);
      louver.rotation.x = 0.28;
      playerBodyPivot.add(louver);
    });
    [-0.78, 0.78].forEach(fx => {
      const fogLed = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.06), headlightMat);
      fogLed.position.set(fx, 0.36, -2.35);
      playerBodyPivot.add(fogLed);
    });

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.10, 0.08), taillightMat);
    tailBar.position.set(0, 0.71, 2.26);
    playerBodyPivot.add(tailBar);
    // Extra GT exterior details: rear license plate, F1 rain brake light, exhaust inner bores,
    // front canards, flush door handles, fuel filler cap, racing center stripe & side skirt winglets!
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 256; plateCanvas.height = 64;
    const pctx = plateCanvas.getContext('2d');
    pctx.fillStyle = '#f1f5f9'; pctx.fillRect(0, 0, 256, 64);
    pctx.fillStyle = '#1d4ed8'; pctx.fillRect(0, 0, 34, 64);
    pctx.strokeStyle = '#0f172a'; pctx.lineWidth = 4; pctx.strokeRect(2, 2, 252, 60);
    pctx.fillStyle = '#facc15'; pctx.font = 'bold 14px sans-serif'; pctx.textAlign = 'center';
    pctx.fillText('GT', 17, 26); pctx.fillStyle = '#ffffff'; pctx.fillText('77', 17, 46);
    pctx.fillStyle = '#0f172a'; pctx.font = 'bold 34px monospace'; pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
    pctx.fillText('APEX-777', 146, 34);
    const plateTex = new THREE.CanvasTexture(plateCanvas);
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35, emissiveMap: plateTex, emissive: 0xffffff, emissiveIntensity: 0.18 });
    const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.04), trimMat);
    plateFrame.position.set(0, 0.56, 2.25);
    const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
    plateMesh.position.set(0, 0.56, 2.275);
    playerBodyPivot.add(plateFrame, plateMesh);

    // Recessed F1-style center diffuser rain/brake light
    const f1Light = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.04), taillightMat);
    f1Light.position.set(0, 0.31, 2.38);
    playerBodyPivot.add(f1Light);

    // Dark recessed inner bores inside the 4 exhaust pipes
    const boreMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
    const boreGeo = new THREE.CircleGeometry(0.050, 10);
    [-0.72, -0.56, 0.56, 0.72].forEach(ex => {
      const bore = new THREE.Mesh(boreGeo, boreMat);
      bore.position.set(ex, 0.36, 2.425);
      playerBodyPivot.add(bore);
    });

    // Subtle dual center racing pinstripes along hood & rear deck
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.35 });
    [-0.14, 0.14].forEach(sx => {
      const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 1.56), stripeMat);
      hStripe.position.set(sx, 0.935, -1.24);
      hStripe.rotation.x = 0.095;
      const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.62), stripeMat);
      rStripe.position.set(sx, 0.805, 1.88);
      playerBodyPivot.add(hStripe, rStripe);
    });

    // Side details: flush door handles, carbon aero skirt winglets & front dive-plane canards
    [-1, 1].forEach(side => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.20), trimMat);
      handle.position.set(side * 1.045, 0.75, 0.32);
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.24), trimMat);
      winglet.position.set(side * 1.08, 0.38, 0.98);
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.22), trimMat);
      canard.position.set(side * 1.08, 0.42, -2.14);
      canard.rotation.x = 0.22;
      playerBodyPivot.add(handle, winglet, canard);
    });

    // Fuel filler cap on right rear quarter panel
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10), trimMat);
    fuelCap.rotation.z = Math.PI / 2;
    fuelCap.position.set(1.038, 0.76, 1.38);
    playerBodyPivot.add(fuelCap);

    // Front tow-hook ring & rear bumper corner air vents
    const towMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.5 });
    const towRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), towMat);
    towRing.position.set(0.55, 0.36, -2.38);
    playerBodyPivot.add(towRing);
    [-0.86, 0.86].forEach(vx => {
      const rVent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.05), trimMat);
      rVent.position.set(vx, 0.54, 2.24);
      playerBodyPivot.add(rVent);
    });

    const tailHaloL = new THREE.Sprite(tailHaloMat);
    tailHaloL.position.set(-0.68, 0.71, 2.38);
    tailHaloL.scale.set(1.5, 0.8, 1);
    const tailHaloR = new THREE.Sprite(tailHaloMat);
    tailHaloR.position.set(0.68, 0.71, 2.38);
    tailHaloR.scale.set(1.5, 0.8, 1);
    playerBodyPivot.add(tailHaloL, tailHaloR);

    // Smooth additive volumetric nitro afterburner plumes (zero hard cones!)
    const _plumeTex = createPlumeTexture();
    const flameMat = new THREE.MeshBasicMaterial({
      map: _plumeTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flameL = makeGlowFlameGroup(_plumeTex, flameMat, 0.44, 1.55);
    flameL.position.set(-0.64, 0.36, 2.38);
    const flameR = makeGlowFlameGroup(_plumeTex, flameMat, 0.44, 1.55);
    flameR.position.set(0.64, 0.36, 2.38);
    playerBodyPivot.add(flameL, flameR);

    // Detailed wheels with multi-spoke rims + stationary brake calipers
    // Separate steerPivot (rotates around Y) and spinGroup (rotates around X) -> zero wobble!
    const playerWheels = [];
    const wheelGeo = new THREE.CylinderGeometry(C.WHEEL_RADIUS, C.WHEEL_RADIUS, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rotorGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
    rotorGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.30, 0.46, 0.045);

    function makePlayerWheel(wx, wy, wz, isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);

      // Brake caliper stays fixed to steerPivot (doesn't spin with tire)
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), caliperMat);
      caliper.position.set(wx > 0 ? -0.05 : 0.05, 0.04, 0.18);
      steerPivot.add(caliper);

      const spinGroup = new THREE.Group();
      spinGroup.add(new THREE.Mesh(wheelGeo, tireMat));
      spinGroup.add(new THREE.Mesh(rotorGeo, rimMat));
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.rotation.x = (s * Math.PI) / 3;
        spinGroup.add(spoke);
      }
      steerPivot.add(spinGroup);
      playerCar.add(steerPivot);
      return { steerPivot, spinGroup, front: isFront };
    }

    playerWheels.push(makePlayerWheel(-1.04, C.WHEEL_RADIUS, -1.28, true));
    playerWheels.push(makePlayerWheel( 1.04, C.WHEEL_RADIUS, -1.28, true));
    playerWheels.push(makePlayerWheel(-1.04, C.WHEEL_RADIUS,  1.32, false));
    playerWheels.push(makePlayerWheel( 1.04, C.WHEEL_RADIUS,  1.32, false));

    // ==================== SCULPTED GT COCKPIT (visible only in camMode === 3) ====================
    const cockpitGroup = new THREE.Group();

    // Helper: silky rounded beveled box (zero sharp Lego edges!)
    function makeRoundedBox(w, h, d, r, bevel = 0.018, segs = 3) {
      const rr = Math.min(r, w * 0.42, h * 0.42);
      const s = new THREE.Shape();
      const hw = w * 0.5, hh = h * 0.5;
      s.moveTo(-hw + rr, -hh);
      s.lineTo(hw - rr, -hh);
      s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
      s.lineTo(hw, hh - rr);
      s.quadraticCurveTo(hw, hh, hw - rr, hh);
      s.lineTo(-hw + rr, hh);
      s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
      s.lineTo(-hw, -hh + rr);
      s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: Math.max(0.005, d - bevel * 2),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: segs,
        curveSegments: 8
      });
      g.center();
      return g;
    }

    // Procedural leather grain texture
    const leatherCanvas = document.createElement('canvas');
    leatherCanvas.width = 256; leatherCanvas.height = 256;
    const lCtx = leatherCanvas.getContext('2d');
    lCtx.fillStyle = '#151922';
    lCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 256, y = Math.random() * 256;
      const v = 16 + Math.floor(Math.random() * 22);
      lCtx.fillStyle = `rgba(${v},${v + 3},${v + 8},0.35)`;
      lCtx.fillRect(x, y, 2, 2);
    }
    const leatherTex = new THREE.CanvasTexture(leatherCanvas);
    leatherTex.wrapS = leatherTex.wrapT = THREE.RepeatWrapping;
    leatherTex.repeat.set(3, 2);
    leatherTex.colorSpace = THREE.SRGBColorSpace;

    // Procedural 2x2 twill carbon fiber weave
    const carbonCanvas = document.createElement('canvas');
    carbonCanvas.width = 128; carbonCanvas.height = 128;
    const cCtx = carbonCanvas.getContext('2d');
    cCtx.fillStyle = '#0e1118';
    cCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) {
      for (let x = 0; x < 128; x += 8) {
        const checker = ((x + y) / 8) % 2 === 0;
        cCtx.fillStyle = checker ? '#1f2633' : '#12161f';
        cCtx.fillRect(x, y, 7, 4);
        cCtx.fillStyle = checker ? '#151a25' : '#262f3f';
        cCtx.fillRect(x, y + 4, 7, 4);
      }
    }
    const carbonTex = new THREE.CanvasTexture(carbonCanvas);
    carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping;
    carbonTex.repeat.set(4, 2);
    carbonTex.colorSpace = THREE.SRGBColorSpace;

    // Procedural brushed dark aluminum
    const alumCanvas = document.createElement('canvas');
    alumCanvas.width = 128; alumCanvas.height = 128;
    const aCtx = alumCanvas.getContext('2d');
    aCtx.fillStyle = '#9aa5b6';
    aCtx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      const a = 0.08 + Math.random() * 0.14;
      aCtx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,28,38,${a})`;
      aCtx.fillRect(0, y, 128, 1);
    }
    const alumTex = new THREE.CanvasTexture(alumCanvas);
    alumTex.wrapS = alumTex.wrapT = THREE.RepeatWrapping;
    alumTex.colorSpace = THREE.SRGBColorSpace;

    // High-res modern GT Infotainment UI texture (GPS map, music player, clock, dock icons!)
    const navUiCanvas = document.createElement('canvas');
    navUiCanvas.width = 512; navUiCanvas.height = 256;
    const nCtx = navUiCanvas.getContext('2d');
    const bgG = nCtx.createLinearGradient(0, 0, 512, 256);
    bgG.addColorStop(0, '#07111e');
    bgG.addColorStop(1, '#0c1c30');
    nCtx.fillStyle = bgG;
    nCtx.fillRect(0, 0, 512, 256);
    // Top status bar
    nCtx.fillStyle = 'rgba(255,255,255,0.06)';
    nCtx.fillRect(0, 0, 512, 30);
    nCtx.fillStyle = '#cbd5e1';
    nCtx.font = 'bold 15px system-ui, sans-serif';
    nCtx.fillText('21.5°C', 16, 21);
    nCtx.fillText('5G ●●●●', 392, 21);
    nCtx.fillText('23:45', 456, 21);
    // Left GPS Map Card
    nCtx.fillStyle = '#0d2138';
    nCtx.fillRect(14, 42, 266, 162);
    nCtx.strokeStyle = 'rgba(56,189,248,0.22)';
    nCtx.lineWidth = 2;
    for (let gx = 40; gx < 280; gx += 46) { nCtx.beginPath(); nCtx.moveTo(gx, 42); nCtx.lineTo(gx, 204); nCtx.stroke(); }
    for (let gy = 68; gy < 204; gy += 38) { nCtx.beginPath(); nCtx.moveTo(14, gy); nCtx.lineTo(280, gy); nCtx.stroke(); }
    // Glowing route path
    nCtx.strokeStyle = '#38bdf8';
    nCtx.lineWidth = 7;
    nCtx.lineCap = 'round';
    nCtx.beginPath(); nCtx.moveTo(96, 198); nCtx.lineTo(146, 128); nCtx.lineTo(188, 92); nCtx.lineTo(240, 58); nCtx.stroke();
    nCtx.fillStyle = '#38bdf8';
    nCtx.beginPath(); nCtx.arc(146, 128, 9, 0, Math.PI * 2); nCtx.fill();
    nCtx.fillStyle = '#ffffff';
    nCtx.beginPath(); nCtx.arc(146, 128, 4, 0, Math.PI * 2); nCtx.fill();
    nCtx.fillStyle = '#e2e8f0';
    nCtx.font = 'bold 14px system-ui, sans-serif';
    nCtx.fillText('↗ 1.2 км  МАГИСТРАЛЬ', 26, 66);
    // Right Media Player Card
    const medG = nCtx.createLinearGradient(294, 42, 498, 204);
    medG.addColorStop(0, '#132642');
    medG.addColorStop(1, '#1d1838');
    nCtx.fillStyle = medG;
    nCtx.fillRect(294, 42, 204, 104);
    const albG = nCtx.createLinearGradient(308, 56, 366, 114);
    albG.addColorStop(0, '#0ea5e9');
    albG.addColorStop(1, '#a855f7');
    nCtx.fillStyle = albG;
    nCtx.fillRect(308, 56, 58, 58);
    nCtx.fillStyle = '#ffffff';
    nCtx.font = 'bold 16px system-ui, sans-serif';
    nCtx.fillText('Night Drive', 378, 78);
    nCtx.fillStyle = '#94a3b8';
    nCtx.font = '13px system-ui, sans-serif';
    nCtx.fillText('Synthwave FM', 378, 98);
    // Audio visualizer bars
    for (let bi = 0; bi < 10; bi++) {
      const bh = 8 + Math.abs(Math.sin(bi * 0.9)) * 20;
      nCtx.fillStyle = '#38bdf8';
      nCtx.fillRect(308 + bi * 18, 136 - bh * 0.6, 10, bh * 0.6);
    }
    // Climate card bottom-right
    nCtx.fillStyle = '#0e1d31';
    nCtx.fillRect(294, 156, 204, 48);
    nCtx.fillStyle = '#38bdf8';
    nCtx.font = 'bold 18px system-ui, sans-serif';
    nCtx.fillText('21.0°   AUTO   21.5°', 312, 186);
    // Bottom dock bar
    nCtx.fillStyle = 'rgba(255,255,255,0.08)';
    nCtx.fillRect(0, 214, 512, 42);
    const dockCols = ['#38bdf8', '#cbd5e1', '#a78bfa', '#34d399', '#fbbf24'];
    const dockLabels = ['⌂', '⌖', '♪', '❄', '⚙'];
    for (let di = 0; di < 5; di++) {
      const dx = 62 + di * 97;
      nCtx.fillStyle = dockCols[di];
      nCtx.font = 'bold 22px system-ui, sans-serif';
      nCtx.fillText(dockLabels[di], dx - 8, 243);
    }
    const navUiTex = new THREE.CanvasTexture(navUiCanvas);
    navUiTex.colorSpace = THREE.SRGBColorSpace;
    navUiTex.anisotropy = 4;

    // Luxury interior PBR materials
    const ckLeather = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.68, metalness: 0.08, envMapIntensity: 0.35 });
    const ckCarbon = new THREE.MeshStandardMaterial({ map: carbonTex, roughness: 0.26, metalness: 0.32, envMapIntensity: 0.85 });
    const ckAlum = new THREE.MeshStandardMaterial({ map: alumTex, color: 0xdbe4f0, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.0 });
    const ckGlossBlack = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.08, metalness: 0.65, envMapIntensity: 1.3 });
    const ckRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.2, emissive: 0x550000 });
    const ckScreenGlass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, transparent: true, opacity: 0.14,
      roughness: 0.03, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.04,
      depthWrite: false, envMapIntensity: 1.8
    });
    const ambientStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // --- 1) Sculpted rounded upper dashboard + carbon inlay + glowing ambient light pipe ---
    const dashMain = new THREE.Mesh(makeRoundedBox(1.70, 0.25, 0.48, 0.06, 0.025, 3), ckLeather);
    dashMain.position.set(0, 0.84, -0.78);
    cockpitGroup.add(dashMain);

    const dashInlay = new THREE.Mesh(makeRoundedBox(1.62, 0.065, 0.06, 0.02, 0.01, 2), ckCarbon);
    dashInlay.position.set(0, 0.925, -0.56);
    cockpitGroup.add(dashInlay);

    const ambientPipeGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.62, 10);
    ambientPipeGeo.rotateZ(Math.PI / 2);
    const ambientStrip = new THREE.Mesh(ambientPipeGeo, ambientStripMat);
    ambientStrip.position.set(0, 0.958, -0.535);
    cockpitGroup.add(ambientStrip);

    // Subtle red contrast stitch line running along the leather dashboard crest
    const stitchLine = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.004, 0.008), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    stitchLine.position.set(0, 0.968, -0.60);
    cockpitGroup.add(stitchLine);

    // --- 2) Digital Instrument Cluster + Glass Lens + Rounded Hooded Brow ---
    const dashCanvas = document.createElement('canvas');
    dashCanvas.width = 256; dashCanvas.height = 96;
    const dashCtx = dashCanvas.getContext('2d');
    const dashTex = new THREE.CanvasTexture(dashCanvas);
    dashTex.colorSpace = THREE.SRGBColorSpace;
    const clusterFrame = new THREE.Mesh(makeRoundedBox(0.52, 0.185, 0.032, 0.028, 0.008, 2), ckGlossBlack);
    clusterFrame.position.set(-0.32, 0.99, -0.555);
    clusterFrame.rotation.x = -0.32;
    const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.155), new THREE.MeshBasicMaterial({ map: dashTex }));
    cluster.position.set(-0.32, 0.99, -0.535);
    cluster.rotation.x = -0.32;
    const clusterGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.49, 0.165), ckScreenGlass);
    clusterGlass.position.set(-0.32, 0.99, -0.528);
    clusterGlass.rotation.x = -0.32;
    cockpitGroup.add(clusterFrame, cluster, clusterGlass);

    // Rounded hooded binnacle brow hugging top of digital cluster
    const cowl = new THREE.Mesh(makeRoundedBox(0.54, 0.032, 0.18, 0.015, 0.012, 3), ckLeather);
    cowl.position.set(-0.32, 1.078, -0.56);
    cockpitGroup.add(cowl);

    // --- 3) Sculpted Multi-Function GT Steering Wheel ---
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(-0.32, 0.94, -0.38);
    steeringWheelGroup.rotation.x = -0.34;
    // Smooth high-segment leather rim
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.022, 14, 42), ckLeather);
    steeringWheelGroup.add(wheelRim);
    // Red 12-o'clock motorsport centering band
    const topMark = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.0235, 10, 8, 0.16), ckRed);
    topMark.rotation.z = Math.PI * 0.5 - 0.08;
    steeringWheelGroup.add(topMark);
    // Rounded carbon horizontal spokes + bottom split spoke
    const spokeH = new THREE.Mesh(makeRoundedBox(0.30, 0.036, 0.024, 0.012, 0.006, 2), ckCarbon);
    const spokeB = new THREE.Mesh(makeRoundedBox(0.048, 0.14, 0.024, 0.012, 0.006, 2), ckAlum);
    spokeB.position.y = -0.075;
    steeringWheelGroup.add(spokeH, spokeB);
    // Thumb button pods on left & right spokes
    [-0.105, 0.105].forEach(bx => {
      const pod = new THREE.Mesh(makeRoundedBox(0.062, 0.046, 0.028, 0.01, 0.005, 2), ckGlossBlack);
      pod.position.set(bx, 0, 0.008);
      steeringWheelGroup.add(pod);
      [-0.015, 0.015].forEach(dy => {
        const btnDot = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.008, 8), ambientStripMat);
        btnDot.rotation.x = Math.PI / 2;
        btnDot.position.set(bx, dy, 0.022);
        steeringWheelGroup.add(btnDot);
      });
    });
    // Rounded sculpted airbag hub + brushed aluminum ring emblem
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.072, 0.044, 24), ckLeather);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.015;
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0035, 10, 24), ckAlum);
    hubRing.position.z = 0.038;
    const hubDot = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.008, 16), ckGlossBlack);
    hubDot.rotation.x = Math.PI / 2;
    hubDot.position.z = 0.036;
    steeringWheelGroup.add(hub, hubRing, hubDot);
    // Brushed-aluminum shift paddles behind rim
    [-0.135, 0.135].forEach(px => {
      const paddle = new THREE.Mesh(makeRoundedBox(0.036, 0.095, 0.012, 0.012, 0.003, 2), ckAlum);
      paddle.position.set(px, 0.03, -0.034);
      steeringWheelGroup.add(paddle);
    });
    cockpitGroup.add(steeringWheelGroup);

    // Tapered rounded steering column stalks (turn signal & wipers)
    [-0.18, 0.18].forEach(sx => {
      const stalkGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.12, 10);
      stalkGeo.rotateZ(Math.PI / 2);
      const stalk = new THREE.Mesh(stalkGeo, ckLeather);
      stalk.position.set(sx - 0.32, 0.96, -0.45);
      cockpitGroup.add(stalk);
    });

    // Windshield wipers
    const wiperL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.018, 0.018), ckGlossBlack);
    wiperL.position.set(0.24, 0, 0);
    const wiperLPivot = new THREE.Group();
    wiperLPivot.position.set(-0.55, 0.98, -0.82);
    wiperLPivot.add(wiperL);
    const wiperRPivot = new THREE.Group();
    wiperRPivot.position.set(0.08, 0.98, -0.82);
    wiperRPivot.add(wiperL.clone());
    cockpitGroup.add(wiperLPivot, wiperRPivot);

    // --- 4) Glass Center Infotainment Screen with Rich GT UI ---
    const navBezel = new THREE.Mesh(makeRoundedBox(0.36, 0.195, 0.028, 0.022, 0.008, 3), ckGlossBlack);
    navBezel.position.set(0.11, 1.005, -0.555);
    navBezel.rotation.x = -0.22;
    const navDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.328, 0.164), new THREE.MeshBasicMaterial({ map: navUiTex }));
    navDisplay.position.set(0.11, 1.005, -0.538);
    navDisplay.rotation.x = -0.22;
    const navGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.176), ckScreenGlass);
    navGlass.position.set(0.11, 1.005, -0.531);
    navGlass.rotation.x = -0.22;
    cockpitGroup.add(navBezel, navDisplay, navGlass);

    // --- 5) Rounded Brushed-Aluminum AC Vents with Horizontal Louvers ---
    [-0.64, 0.44].forEach(vx => {
      const ventRing = new THREE.Mesh(makeRoundedBox(0.19, 0.058, 0.032, 0.020, 0.006, 2), ckAlum);
      ventRing.position.set(vx, 0.96, -0.535);
      const ventRecess = new THREE.Mesh(makeRoundedBox(0.165, 0.042, 0.024, 0.014, 0.002, 2), ckGlossBlack);
      ventRecess.position.set(vx, 0.96, -0.528);
      cockpitGroup.add(ventRing, ventRecess);
      [-0.010, 0.0, 0.010].forEach(ly => {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.004, 0.008), ckAlum);
        louver.position.set(vx, 0.96 + ly, -0.514);
        cockpitGroup.add(louver);
      });
    });

    // --- 6) Frameless Rounded Rearview Mirror (live rear traffic texture preserved!) ---
    const mirrorCanvas = document.createElement('canvas');
    mirrorCanvas.width = 160; mirrorCanvas.height = 48;
    const mirrorCtx = mirrorCanvas.getContext('2d');
    const mirrorTex = new THREE.CanvasTexture(mirrorCanvas);
    mirrorTex.colorSpace = THREE.SRGBColorSpace;
    const rvHousing = new THREE.Mesh(makeRoundedBox(0.32, 0.088, 0.032, 0.022, 0.008, 3), ckGlossBlack);
    rvHousing.position.set(0.0, 1.37, -0.48);
    const rvGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.064), new THREE.MeshBasicMaterial({ map: mirrorTex }));
    rvGlass.position.set(0.0, 1.37, -0.460);
    const rvStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.075, 8), ckGlossBlack);
    rvStalk.position.set(0.0, 1.415, -0.49);
    cockpitGroup.add(rvHousing, rvGlass, rvStalk);

    // --- 7) Sloped Sculpted Center Console, Carbon Trim, Knurled Dials & Tactile Buttons ---
    const consoleBox = new THREE.Mesh(makeRoundedBox(0.38, 0.30, 0.96, 0.045, 0.022, 3), ckLeather);
    consoleBox.position.set(0.06, 0.64, -0.22);
    const consoleTop = new THREE.Mesh(makeRoundedBox(0.31, 0.032, 0.88, 0.03, 0.008, 3), ckCarbon);
    consoleTop.position.set(0.06, 0.795, -0.24);
    cockpitGroup.add(consoleBox, consoleTop);

    // Sloped climate/button waterfall panel connecting console up toward screen
    const waterfall = new THREE.Mesh(makeRoundedBox(0.30, 0.16, 0.045, 0.02, 0.008, 2), ckGlossBlack);
    waterfall.position.set(0.09, 0.86, -0.50);
    waterfall.rotation.x = -0.52;
    cockpitGroup.add(waterfall);

    // 3 knurled aluminum rotary climate dials with glowing LED rings
    [-0.085, 0.0, 0.085].forEach((dx, di) => {
      const dialCol = di === 0 ? 0x38bdf8 : (di === 2 ? 0xf59e0b : 0xe2e8f0);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.022, 18), ckAlum);
      dial.position.set(0.09 + dx, 0.865, -0.478);
      dial.rotation.x = Math.PI * 0.5 - 0.52;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0028, 8, 20), new THREE.MeshBasicMaterial({ color: dialCol }));
      ring.position.set(0.09 + dx, 0.869, -0.472);
      ring.rotation.x = -0.52;
      cockpitGroup.add(dial, ring);
    });

    // Row of 5 tactile metallic buttons (Hazard red + white/cyan illuminated keys)
    const btnColors = [0x94a3b8, 0x38bdf8, 0xef4444, 0xfbbf24, 0x94a3b8];
    for (let bi = 0; bi < 5; bi++) {
      const bx = 0.09 + (bi - 2) * 0.044;
      const btn = new THREE.Mesh(makeRoundedBox(0.032, 0.018, 0.016, 0.004, 0.002, 1), ckAlum);
      btn.position.set(bx, 0.818, -0.445);
      btn.rotation.x = -0.52;
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: btnColors[bi] }));
      led.position.set(bx, 0.822, -0.436);
      led.rotation.x = -0.52;
      cockpitGroup.add(btn, led);
    }

    // Illuminated red ENGINE START/STOP button on brushed bezel
    const startBezel = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0035, 8, 20), ckAlum);
    startBezel.position.set(-0.04, 0.818, -0.395);
    startBezel.rotation.x = -Math.PI * 0.5;
    const ckStartBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16), ckRed);
    ckStartBtn.position.set(-0.04, 0.816, -0.395);
    cockpitGroup.add(startBezel, ckStartBtn);

    // Sculpted electronic gear selector + leather boot + brushed aluminum gate
    const shifterGate = new THREE.Mesh(makeRoundedBox(0.11, 0.018, 0.16, 0.018, 0.005, 2), ckAlum);
    shifterGate.position.set(0.06, 0.816, -0.28);
    const shiftBoot = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.075, 16), ckLeather);
    shiftBoot.position.set(0.06, 0.85, -0.28);
    const shiftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.075, 14), ckAlum);
    shiftStalk.position.set(0.06, 0.90, -0.28);
    const shiftKnob = new THREE.Mesh(makeRoundedBox(0.052, 0.036, 0.062, 0.014, 0.008, 3), ckLeather);
    shiftKnob.position.set(0.06, 0.935, -0.28);
    cockpitGroup.add(shifterGate, shiftBoot, shiftStalk, shiftKnob);

    // Dual chrome-rimmed cupholders
    [-0.058, 0.058].forEach(cx => {
      const cupWell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.032, 0.016, 18), ckGlossBlack);
      cupWell.position.set(0.06 + cx, 0.812, -0.05);
      const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.004, 8, 22), ckAlum);
      cupRim.rotation.x = Math.PI / 2;
      cupRim.position.set(0.06 + cx, 0.819, -0.05);
      cockpitGroup.add(cupWell, cupRim);
    });

    // --- 8) Sculpted Door Cards, Padded Armrests, Curved Handles & Rounded Sun Visors ---
    [-1, 1].forEach(side => {
      const dx = side * 0.82;
      const door = new THREE.Mesh(makeRoundedBox(0.075, 0.42, 0.98, 0.032, 0.015, 2), ckLeather);
      door.position.set(dx, 0.78, -0.22);
      const doorCarbon = new THREE.Mesh(makeRoundedBox(0.025, 0.055, 0.86, 0.012, 0.005, 2), ckCarbon);
      doorCarbon.position.set(side * 0.775, 0.89, -0.22);
      const doorStripGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.84, 8);
      doorStripGeo.rotateX(Math.PI / 2);
      const doorStrip = new THREE.Mesh(doorStripGeo, ambientStripMat);
      doorStrip.position.set(side * 0.76, 0.915, -0.22);
      const armrest = new THREE.Mesh(makeRoundedBox(0.11, 0.068, 0.74, 0.025, 0.014, 2), ckLeather);
      armrest.position.set(side * 0.72, 0.82, 0.04);
      const handle = new THREE.Mesh(makeRoundedBox(0.035, 0.026, 0.14, 0.010, 0.006, 2), ckAlum);
      handle.position.set(side * 0.74, 0.935, -0.26);
      cockpitGroup.add(door, doorCarbon, doorStrip, armrest, handle);
    });

    // Rounded leather sun visors hugging roof header
    [-0.40, 0.40].forEach(vx => {
      const visor = new THREE.Mesh(makeRoundedBox(0.46, 0.032, 0.15, 0.012, 0.008, 2), ckLeather);
      visor.position.set(vx, 1.425, -0.36);
      visor.rotation.x = 0.25;
      cockpitGroup.add(visor);
    });

    cockpitGroup.visible = false;
    playerBodyPivot.add(cockpitGroup);

    const contactShadowGroup = new THREE.Group();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.35, 5.85),
      new THREE.MeshBasicMaterial({ map: sharedTex.shadowTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.035;
    contactShadowGroup.add(contactShadow);
    // Tight wheel-contact AO pads under each tire
    const wheelAoMat = new THREE.MeshBasicMaterial({ map: sharedTex.shadowTex, transparent: true, opacity: 0.85, depthWrite: false });
    [[-1.02, -1.42], [1.02, -1.42], [-1.02, 1.42], [1.02, 1.42]].forEach(([wx, wz]) => {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.25), wheelAoMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(wx, 0.04, wz);
      contactShadowGroup.add(pad);
    });
    playerCar.add(contactShadowGroup);

    // Volumetric headlight scatter shafts (God Rays — toggled via volumetricLight)
    const volumetricGroup = new THREE.Group();
    const volumetricBeamMat = new THREE.MeshBasicMaterial({
      map: sharedTex.beamMat.map,
      color: 0xe6f3ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    [-0.88, 0.88].forEach(hx => {
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(3.4, 24, 14, 1, true), volumetricBeamMat);
      // Negative tilt pitches the forward (-Z) open cone end DOWN toward the asphalt!
      shaft.rotation.x = Math.PI / 2 - 0.055;
      shaft.position.set(hx, 0.42, -13.8);
      volumetricGroup.add(shaft);
    });
    volumetricGroup.visible = false;
    playerCar.add(volumetricGroup);

    // REAL dynamic headlights positioned at car outer edges, aimed forward & DOWN onto the road
    const headlightSpots = [];
    [-0.86, 0.86].forEach(hx => {
      const spot = new THREE.SpotLight(0xffeed6, 1.4, 110, Math.PI * 0.27, 0.68, 0.85);
      spot.position.set(hx, 0.64, -2.22);
      spot.castShadow = false;
      const target = new THREE.Object3D();
      target.position.set(hx * 1.05, -0.55, -20);
      playerCar.add(target);
      spot.target = target;
      spot.userData.baseX = hx * 1.05;
      playerCar.add(spot);
      headlightSpots.push(spot);
    });
    // Subtle road bounce PointLight right ahead of bumper so hood/asphalt edge always shows illumination
    const frontBounce = new THREE.PointLight(0xeef6ff, 0.6, 22, 1.2);
    frontBounce.position.set(0, 0.72, -5.2);
    playerCar.add(frontBounce);
    headlightSpots.push(frontBounce);

    scene.add(playerCar);

    let lastDashKmh = -1;
    function updateRearviewMirror(trafficPool, playerX, playerZ, nightAmt) {
      mirrorCtx.fillStyle = nightAmt > 0.5 ? '#070b14' : '#334c69';
      mirrorCtx.fillRect(0, 0, 160, 22);
      mirrorCtx.fillStyle = nightAmt > 0.5 ? '#11161f' : '#2f3640';
      mirrorCtx.fillRect(0, 22, 160, 26);
      mirrorCtx.strokeStyle = 'rgba(234,179,8,0.6)';
      mirrorCtx.beginPath(); mirrorCtx.moveTo(80, 22); mirrorCtx.lineTo(80, 48); mirrorCtx.stroke();
      for (let i = 0; i < trafficPool.length; i++) {
        const c = trafficPool[i];
        const dz = c.mesh.position.z - playerZ; // positive = behind us
        if (dz > 2 && dz < 85) {
          const sx = 80 - ((c.mesh.position.x - playerX) / 22) * 120;
          const sy = 44 - (dz / 85) * 18;
          const sz = Math.max(2, 11 * (1 - dz / 90));
          mirrorCtx.fillStyle = c.isPolice ? (Math.sin(performance.now() * 0.02) > 0 ? '#ef4444' : '#38bdf8') : '#fff6d6';
          mirrorCtx.fillRect(sx - sz, sy - 2, sz * 2, 4);
        }
      }
      mirrorTex.needsUpdate = true;
    }

    function updateDashCluster(kmh, gear, nitroActive, braking) {
      if (kmh === lastDashKmh) return;
      lastDashKmh = kmh;
      dashCtx.fillStyle = '#070c16';
      dashCtx.fillRect(0, 0, 256, 96);
      dashCtx.fillStyle = nitroActive ? '#38bdf8' : '#f8fafc';
      dashCtx.font = '900 44px Inter, sans-serif';
      dashCtx.textAlign = 'center';
      dashCtx.fillText(String(kmh), 116, 56);
      dashCtx.fillStyle = '#38bdf8';
      dashCtx.font = '800 22px Inter, sans-serif';
      dashCtx.fillText(`D${gear}`, 202, 54);
      dashCtx.fillStyle = '#1e293b';
      dashCtx.fillRect(16, 70, 224, 10);
      dashCtx.fillStyle = nitroActive ? '#38bdf8' : (kmh > 190 ? '#ef4444' : '#22c55e');
      dashCtx.fillRect(16, 70, 224 * Math.min(1, kmh / 250), 10);
      dashTex.needsUpdate = true;
      ambientStripMat.color.setHex(nitroActive ? 0x0ea5e9 : braking ? 0xef4444 : 0x38bdf8);
    }

    return {
      root: playerCar,
      bodyPivot: playerBodyPivot,
      paintMat: playerPaintMat,
      taillightMat,
      tailHaloMat,
      flameMat,
      flameL,
      flameR,
      wheels: playerWheels,
      headlightSpots,
      contactShadowGroup,
      volumetricGroup,
      volumetricBeamMat,
      exteriorCabinMeshes,
      glassMat: playerGlassMat,
      setGlassTint: (hex, opacity) => {
        playerGlassMat.color.setHex(hex);
        if (typeof opacity === 'number') playerGlassMat.opacity = opacity;
      },
      cockpitGroup,
      steeringWheelGroup,
      wiperLPivot,
      wiperRPivot,
      updateDashCluster,
      updateRearviewMirror
    };
  }

  
  function buildMotorcycle(scene, sharedTex, initialPaintHex) {
    const motoRoot = new THREE.Group();
    const motoBodyPivot = new THREE.Group();
    motoRoot.add(motoBodyPivot);

    const paintMat = new THREE.MeshPhysicalMaterial({
      color: initialPaintHex,
      metalness: 0.86,
      roughness: 0.13,
      clearcoat: 1.0,
      clearcoatRoughness: 0.035,
      normalMap: sharedTex.carFlakeNormalTex || null,
      normalScale: new THREE.Vector2(0.28, 0.28),
      envMapIntensity: 1.95
    });
    if (window.CityDrive.textures.attachClearcoatHorizon) window.CityDrive.textures.attachClearcoatHorizon(paintMat);
    const trimMat = sharedTex.trimMat;
    const rimMat = sharedTex.rimMat;
    const tireMat = sharedTex.tireMat;
    const glassMat = sharedTex.glassMat;

    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xaa1111 });
    const tailHaloMat = new THREE.SpriteMaterial({
      map: sharedTex.redHaloTex, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending
    });

    // Narrow sporty chassis frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.55), trimMat);
    frame.position.set(0, 0.62, 0.0);
    motoBodyPivot.add(frame);

    // Sculpted fuel tank & front aerodynamic fairing
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.72), paintMat);
    tank.position.set(0, 0.90, -0.22);
    tank.rotation.x = -0.14;
    motoBodyPivot.add(tank);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.66), paintMat);
    fairing.position.set(0, 0.86, -0.78);
    fairing.rotation.x = 0.28;
    motoBodyPivot.add(fairing);

    // Tinted windscreen
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.38), glassMat);
    screen.position.set(0, 1.14, -0.78);
    screen.rotation.x = -0.58;
    motoBodyPivot.add(screen);

    // Sharp sport tail cowl
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.78), paintMat);
    tail.position.set(0, 0.88, 0.72);
    tail.rotation.x = 0.22;
    motoBodyPivot.add(tail);

    // Rider seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.62), trimMat);
    seat.position.set(0, 0.84, 0.22);
    motoBodyPivot.add(seat);

    // Exhaust muffler & flame
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.92, 10), rimMat);
    exhaust.rotation.x = Math.PI / 2 - 0.18;
    exhaust.position.set(0.28, 0.52, 0.76);
    motoBodyPivot.add(exhaust);

    const _mPlumeTex = createPlumeTexture();
    const flameMat = new THREE.MeshBasicMaterial({
      map: _mPlumeTex, color: 0xe0f2fe, transparent: true, opacity: 0.0,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const flameL = makeGlowFlameGroup(_mPlumeTex, flameMat, 0.26, 0.85);
    flameL.position.set(0.28, 0.60, 1.18);
    motoBodyPivot.add(flameL);
    const flameR = makeGlowFlameGroup(_mPlumeTex, flameMat, 0.26, 0.85);
    flameR.visible = false;
    motoBodyPivot.add(flameR);

    // Front LED headlight & rear taillight
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), headlightMat);
    hl.position.set(0, 0.90, -1.12);
    motoBodyPivot.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.06), taillightMat);
    tl.position.set(0, 0.96, 1.12);
    motoBodyPivot.add(tl);
    const tailHalo = new THREE.Sprite(tailHaloMat);
    tailHalo.scale.set(0.85, 0.85, 1);
    tailHalo.position.set(0, 0.96, 1.22);
    motoBodyPivot.add(tailHalo);

    // Front fender & rear swingarm + monoshock spring
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.52), paintMat);
    fender.position.set(0, 0.72, -0.96);
    fender.rotation.x = 0.2;
    motoBodyPivot.add(fender);

    [-0.14, 0.14].forEach(sx => {
      const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.86), rimMat);
      swingarm.position.set(sx, 0.42, 0.56);
      swingarm.rotation.x = -0.10;
      motoBodyPivot.add(swingarm);
    });
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    shock.position.set(0, 0.62, 0.44);
    shock.rotation.x = 0.48;
    motoBodyPivot.add(shock);

    // Dual fairing side mirrors
    [-0.36, 0.36].forEach(mx => {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), trimMat);
      stalk.position.set(mx * 0.78, 1.06, -0.82);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.04), paintMat);
      mir.position.set(mx, 1.10, -0.82);
      motoBodyPivot.add(stalk, mir);
    });

    // Digital LCD gauge cluster behind windscreen (visible from centered rider camera!)
    const lcdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.04), trimMat);
    lcdFrame.position.set(0, 1.08, -0.68);
    lcdFrame.rotation.x = -0.42;
    const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.08), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    lcdScreen.position.set(0, 1.085, -0.656);
    lcdScreen.rotation.x = -0.42;
    motoBodyPivot.add(lcdFrame, lcdScreen);

    // Tank pad & rear license plate bracket
    const tankPad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.24), trimMat);
    tankPad.position.set(0, 1.06, 0.02);
    motoBodyPivot.add(tankPad);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 0.02), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
    plate.position.set(0, 0.78, 1.14);
    plate.rotation.x = -0.35;
    motoBodyPivot.add(plate);

    // Rider silhouette + aerodynamic racing helmet + arms reaching to grips + tucked legs
    const riderMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.1 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.36), riderMat);
    torso.position.set(0, 1.16, 0.12);
    torso.rotation.x = -0.45; // crouched sportbike tuck
    motoBodyPivot.add(torso);
    [-0.24, 0.24].forEach(sideX => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.58), riderMat);
      arm.position.set(sideX, 1.10, -0.30);
      arm.rotation.x = -0.22;
      arm.rotation.y = sideX > 0 ? 0.16 : -0.16;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.28), riderMat);
      leg.position.set(sideX * 0.92, 0.74, 0.02);
      leg.rotation.x = 0.28;
      motoBodyPivot.add(arm, leg);
    });

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), paintMat);
    helmet.position.set(0, 1.48, -0.10);
    motoBodyPivot.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.10, 0.14), glassMat);
    visor.position.set(0, 1.49, -0.24);
    motoBodyPivot.add(visor);

    // Steerable front handlebars group
    const steeringWheelGroup = new THREE.Group();
    steeringWheelGroup.position.set(0, 1.06, -0.62);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), trimMat);
    bar.rotation.z = Math.PI / 2;
    steeringWheelGroup.add(bar);
    // Front fork legs
    [-0.14, 0.14].forEach(fx => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.78, 8), rimMat);
      fork.position.set(fx, -0.34, -0.22);
      fork.rotation.x = 0.34;
      steeringWheelGroup.add(fork);
    });
    motoBodyPivot.add(steeringWheelGroup);

    // Dual spoked wheels (front & rear)
    const wheels = [];
    const tireGeo = new THREE.TorusGeometry(0.30, 0.10, 10, 20);
    tireGeo.rotateY(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14);
    rimGeo.rotateZ(Math.PI / 2);
    [
      { z: -0.96, front: true },
      { z: 0.94, front: false }
    ].forEach(cfg => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(0, 0.39, cfg.z);
      const spinGroup = new THREE.Group();
      steerPivot.add(spinGroup);
      spinGroup.add(new THREE.Mesh(tireGeo, tireMat));
      spinGroup.add(new THREE.Mesh(rimGeo, rimMat));
      [-0.08, 0.08].forEach(rx => {
        const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 14), rimMat);
        rotor.rotation.z = Math.PI / 2;
        rotor.position.x = rx;
        spinGroup.add(rotor);
      });
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.09), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      cal.position.set(0, 0.08, 0.14);
      steerPivot.add(cal);
      motoBodyPivot.add(steerPivot);
      wheels.push({ steerPivot, spinGroup, front: cfg.front });
    });

    // Contact shadow
    const contactShadowGroup = new THREE.Group();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 3.1),
      new THREE.MeshBasicMaterial({ map: sharedTex.shadowTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.035;
    contactShadowGroup.add(contactShadow);
    motoRoot.add(contactShadowGroup);

    // Headlight SpotLights + bounce + volumetric cone
    const headlightSpots = [];
    const spot = new THREE.SpotLight(0xf2f8ff, 1.4, 125, Math.PI * 0.23, 0.55, 0.82);
    spot.position.set(0, 0.92, -1.16);
    const target = new THREE.Object3D();
    target.position.set(0, -0.45, -34);
    motoRoot.add(target);
    spot.target = target;
    motoRoot.add(spot);
    headlightSpots.push(spot);

    const frontBounce = new THREE.PointLight(0xeef6ff, 0.6, 22, 1.2);
    frontBounce.position.set(0, 0.72, -4.4);
    motoRoot.add(frontBounce);
    headlightSpots.push(frontBounce);

    const volumetricGroup = new THREE.Group();
    const volumetricBeamMat = new THREE.MeshBasicMaterial({
      map: sharedTex.beamMat.map, color: 0xe6f3ff, transparent: true, opacity: 0.0,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(2.2, 24, 12, 1, true), volumetricBeamMat);
    shaft.rotation.x = Math.PI / 2 + 0.08;
    shaft.position.set(0, 0.65, -13.6);
    volumetricGroup.add(shaft);
    motoRoot.add(volumetricGroup);

    // Minimal cockpit stub for camMode 3 compatibility
    const cockpitGroup = new THREE.Group();
    cockpitGroup.visible = false;
    const wiperLPivot = new THREE.Object3D();
    const wiperRPivot = new THREE.Object3D();

    motoRoot.visible = false;
    scene.add(motoRoot);

    return {
      root: motoRoot,
      bodyPivot: motoBodyPivot,
      paintMat,
      taillightMat,
      tailHaloMat,
      flameMat,
      flameL,
      flameR,
      wheels,
      headlightSpots,
      contactShadowGroup,
      volumetricGroup,
      volumetricBeamMat,
      cockpitGroup,
      steeringWheelGroup,
      wiperLPivot,
      wiperRPivot,
      isMoto: true,
      updateDashCluster: () => {},
      updateRearviewMirror: () => {}
    };
  }

  window.CityDrive.carModels = { buildPlayerCar, buildMotorcycle };
})();
