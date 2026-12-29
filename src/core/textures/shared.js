import { THREE } from '../../engine/three.js';
import { CONFIG as C } from '../config.js';
import { createAsphaltNormalTexture, createSidewalkNormalTexture, createRockNormalTexture, createGroundNormalTexture, createRoofNormalTexture, createNoiseBumpTexture, createCarFlakeNormalTexture } from './normalMaps.js';
import { createTireTextures, createCarbonTextures, createBarkTextures, createFoliageTextures, createWoodPlankTextures, createSteelTextures, createHayTextures, createRoofShingleTexture } from './materials.js';
import { createAsphaltTexture, createSnowyAsphaltTexture, createWetRoughnessTexture, createCrosswalkTexture, createCurbTexture, createCurbNormalTexture } from './road.js';
import { createCityWelcomeTexture, createRoadSignTexture, createSpeedSignTexture, createWarningSignTexture, createChevronTexture, createCrossRoadTexture, createIntersectionBoxTexture, createMallSignTexture } from './signs.js';
import { createSidewalkTexture, createFieldTexture, createForestFloorTexture, createRockTexture } from './ground.js';
import { createBillboardTexture, createShopAwningTexture, makeFacadeMat } from './buildings.js';
import { createEnvTexture, createLightPoolTexture, createBeamTexture, createCloudTexture } from './effects.js';
import { attachAtmosphereRim, attachRoadShader, attachClearcoatHorizon, attachCurbWeatherShader, attachMountainShader } from './shaders.js';
import { createPineBranchTex, createConiferSpriteTex, createPineTrunkRedTexture, createForestUnderstoryTex, createTreelineWallTex, createLeafClusterTex, createBirchBarkTexture } from './vegetation.js';

function createAllShared() {
  // Fast MeshLambertMaterial for ALL static world meshes -> huge FPS gain vs MeshStandardMaterial!
  const metroMats = [
    makeFacadeMat({ bg: '#1e3148', frame: '#0f1824', glass: '#5d93c4', shop: '#38bdf8' }, 6, 14),
    makeFacadeMat({ bg: '#283645', frame: '#161f29', glass: '#74a2cc', shop: '#22c55e' }, 6, 14),
    makeFacadeMat({ bg: '#18363a', frame: '#0b1e21', glass: '#4ca6a8', shop: '#2dd4bf' }, 7, 16),
    makeFacadeMat({ bg: '#3b332b', frame: '#1f1a15', glass: '#9d876d', shop: '#f59e0b' }, 5, 12)
  ];
  metroMats.forEach(fm => {
    fm.metalness = 0.56;
    fm.roughness = 0.28;
    attachAtmosphereRim(fm);
  });
  const oldTownMats = [
    makeFacadeMat({ bg: '#7d4a3a', frame: '#4a281e', glass: '#2d3748', shop: '#f59e0b' }, 4, 8),
    makeFacadeMat({ bg: '#8a7a62', frame: '#524636', glass: '#334155', shop: '#ef4444' }, 4, 8),
    makeFacadeMat({ bg: '#6b5e50', frame: '#3d342c', glass: '#2a3441', shop: '#fbbf24' }, 4, 7),
    makeFacadeMat({ bg: '#8d6c58', frame: '#543c2e', glass: '#374151', shop: '#fb923c' }, 4, 8)
  ];
  // Photorealistic smoked-glass Neon City / Tokyo curtain-wall skyscrapers (no cheap plastic pink boxes!)
  function makeCyberTowerMat(accentHex, tintBg, shopHex, cols, rows) {
    const W = 512, H = 1024;
    const diffC = document.createElement('canvas'); diffC.width = W; diffC.height = H;
    const emisC = document.createElement('canvas'); emisC.width = W; emisC.height = H;
    const roughC = document.createElement('canvas'); roughC.width = W; roughC.height = H;
    const d = diffC.getContext('2d'), e = emisC.getContext('2d'), r = roughC.getContext('2d');

    d.fillStyle = tintBg; d.fillRect(0, 0, W, H);
    e.fillStyle = '#000000'; e.fillRect(0, 0, W, H);
    r.fillStyle = '#888888'; r.fillRect(0, 0, W, H);

    const retailH = 92;
    const cw = W / cols;
    const rh = (H - retailH - 18) / rows;

    for (let row = 0; row < rows; row++) {
      const y = 14 + row * rh;
      const isMechFloor = (row > 2 && row % 11 === 0);
      // Dark brushed aluminum floor spandrel band
      d.fillStyle = '#11161f';
      d.fillRect(0, y + rh - 6, W, 6);
      r.fillStyle = '#686868';
      r.fillRect(0, y + rh - 6, W, 6);

      if (isMechFloor) {
        // Mechanical louver floor (dark ribbed steel vents)
        d.fillStyle = '#0d121a';
        d.fillRect(0, y, W, rh - 5);
        for (let ly = y + 3; ly < y + rh - 6; ly += 4) {
          d.fillStyle = '#1b2432';
          d.fillRect(0, ly, W, 2);
        }
        // Restrained thin horizontal architectural LED accent strip
        e.fillStyle = accentHex;
        e.globalAlpha = 0.78;
        e.fillRect(0, y + rh * 0.5, W, 3);
        e.globalAlpha = 1.0;
        continue;
      }

      const floorBusy = Math.random() > 0.25 ? 0.48 : 0.76; // realistic occupied vs empty floors
      for (let col = 0; col < cols; col++) {
        const x = col * cw + 3;
        const ww = cw - 6;
        const wh = rh - 8;

        // Deep smoked reflective curtain-wall pane
        const wg = d.createLinearGradient(x, y, x, y + wh);
        wg.addColorStop(0.0, '#1e3046');
        wg.addColorStop(0.35, '#101a28');
        wg.addColorStop(1.0, '#070b12');
        d.fillStyle = wg;
        d.fillRect(x, y, ww, wh);
        // Mirror-smooth glass roughness
        r.fillStyle = '#161616';
        r.fillRect(x, y, ww, wh);

        // Interior office lighting (~45% lit, realistic warm/cool mix — NOT flat pink!)
        const rnd = Math.random();
        if (rnd > floorBusy) {
          const warm = rnd > 0.72;
          const cool = rnd > 0.90;
          const litCol = cool ? '#bfe6ff' : (warm ? '#ffdba6' : '#ffe9c9');
          e.fillStyle = litCol;
          e.globalAlpha = 0.35 + Math.random() * 0.52;
          e.fillRect(x + 2, y + 2, ww - 4, wh - 4);
          // Subtle venetian blinds / ceiling strip texture inside lit office
          e.fillStyle = 'rgba(10,14,22,0.45)';
          if (Math.random() > 0.45) e.fillRect(x + 2, y + 2, ww - 4, wh * (0.28 + Math.random() * 0.25));
          e.fillStyle = 'rgba(255,255,255,0.22)';
          e.fillRect(x + 4, y + 3, ww - 8, 3);
          e.globalAlpha = 1.0;
        }
        // Vertical curtain-wall mullion
        d.fillStyle = '#090d14';
        d.fillRect(x + ww, y, 3, wh);
      }
    }

    // Vertical thin architectural neon edge rails (authentic cyberpunk skyline accent!)
    e.fillStyle = accentHex;
    e.globalAlpha = 0.82;
    e.fillRect(2, 12, 4, H - retailH - 20);
    e.fillRect(W - 6, 12, 4, H - retailH - 20);
    e.fillRect(0, 8, W, 5); // crisp rooftop crown strip
    e.globalAlpha = 1.0;

    // Ground-floor glowing retail storefront level
    d.fillStyle = '#0b0f16';
    d.fillRect(0, H - retailH, W, retailH);
    for (let s = 0; s < 4; s++) {
      const sx = 12 + s * 124;
      const sw = 108;
      d.fillStyle = '#182230';
      d.fillRect(sx, H - retailH + 24, sw, 60);
      r.fillStyle = '#181818';
      r.fillRect(sx, H - retailH + 24, sw, 60);
      e.fillStyle = s % 2 === 0 ? '#ffe0aa' : shopHex;
      e.globalAlpha = 0.65;
      e.fillRect(sx + 4, H - retailH + 28, sw - 8, 52);
      e.globalAlpha = 1.0;
      // Thin signage fascia bar above storefront
      d.fillStyle = shopHex;
      d.fillRect(sx, H - retailH + 10, sw, 8);
      e.fillStyle = shopHex;
      e.fillRect(sx, H - retailH + 10, sw, 8);
    }

    const diffTex = new THREE.CanvasTexture(diffC); diffTex.colorSpace = THREE.SRGBColorSpace; diffTex.anisotropy = 4;
    const emisTex = new THREE.CanvasTexture(emisC); emisTex.colorSpace = THREE.SRGBColorSpace;
    const roughTex = new THREE.CanvasTexture(roughC); roughTex.anisotropy = 4;

    const mat = new THREE.MeshStandardMaterial({
      map: diffTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: emisTex,
      emissiveIntensity: 0.92,
      roughnessMap: roughTex,
      roughness: 0.20,
      metalness: 0.72,
      envMapIntensity: 1.55
    });
    attachAtmosphereRim(mat);
    return mat;
  }

  const neonMats = [
    makeCyberTowerMat('#22d3ee', '#0e1520', '#22d3ee', 10, 24),
    makeCyberTowerMat('#e879f9', '#14121f', '#f43f5e', 8, 22),
    makeCyberTowerMat('#38bdf8', '#0c131d', '#f59e0b', 12, 26),
    makeCyberTowerMat('#f43f5e', '#17111c', '#e879f9', 9, 20)
  ];
  const allBuildingMats = [...metroMats, ...oldTownMats, ...neonMats];

  const billboardMats = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
    const bt = createBillboardTexture(i);
    return new THREE.MeshBasicMaterial({ map: bt });
  });

  function createExitSignTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f7640';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 86);
    // White running-man door icon
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(22, 20, 28, 56);
    ctx.fillStyle = '#0f7640';
    ctx.beginPath(); ctx.arc(36, 36, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(31, 44, 10, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('ВЫХОД', 66, 40);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('EXIT  →', 68, 70);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const exitSignMat = new THREE.MeshBasicMaterial({ map: createExitSignTexture() });
  const welcomeMats = C.CITY_TYPES.map(ct => new THREE.MeshBasicMaterial({ map: createCityWelcomeTexture(ct) }));

  const signMats = [
    createRoadSignTexture('ДОЛИНА ПОЛЕЙ ↑'),
    createRoadSignTexture('ЛЕСНАЯ ТРАССА ↑'),
    createRoadSignTexture('ГОРНЫЙ ПЕРЕВАЛ ↗'),
    createRoadSignTexture('ВАНТОВЫЙ МОСТ ↑')
  ].map(t => new THREE.MeshBasicMaterial({ map: t }));

  const tirePack = createTireTextures();
  const carbonPack = createCarbonTextures();
  const barkPack = createBarkTextures();
  const foliagePack = createFoliageTextures('#2a6338', '#448a4e');
  const pinePack = createFoliageTextures('#1a4530', '#2b6144');
  const woodPack = createWoodPlankTextures('#d6c7b2');
  const sawmillPack = createWoodPlankTextures('#9e6424');
  const steelPack = createSteelTextures();
  const hayPack = createHayTextures();
  const carFlakeNormalTex = createCarFlakeNormalTexture();
  const roofRedTex = createRoofShingleTexture('#99352c', '#631f19', '#b24237');
  const roofSlateTex = createRoofShingleTexture('#3b4454', '#232934', '#4a5568');

  const shared = {
    carFlakeNormalTex,
    tireNormalTex: tirePack.normalMap,
    carbonNormalTex: carbonPack.normalMap,
    barkNormalTex: barkPack.normalMap,
    foliageNormalTex: foliagePack.normalMap,
    pineNormalTex: pinePack.normalMap,
    woodNormalTex: woodPack.normalMap,
    sawmillNormalTex: sawmillPack.normalMap,
    steelNormalTex: steelPack.normalMap,
    hayNormalTex: hayPack.normalMap,
    haloTex: createLightPoolTexture('rgba(255, 245, 210, 1)'),
    redHaloTex: createLightPoolTexture('rgba(255, 45, 45, 1)'),
    shadowTex: createLightPoolTexture('rgba(0, 0, 0, 1)'),
    cloudTex: createCloudTexture(),
    powerupGlowTex: createLightPoolTexture('rgba(255, 255, 255, 1)'),

    // Road keeps slight sheen (fast StandardMaterial ONLY on road)
    asphaltTex: createAsphaltTexture(),
    snowyAsphaltTex: createSnowyAsphaltTexture(),
    wetRoughTex: createWetRoughnessTexture(),
    asphaltNormalTex: createAsphaltNormalTexture(),
    worldBumpTex: createNoiseBumpTexture(256, 0.9),
    roadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.08,
      envMapIntensity: 0.25
    }),
    sidewalkMat: attachCurbWeatherShader(new THREE.MeshStandardMaterial({ map: createSidewalkTexture(), roughness: 0.86, metalness: 0.04, envMapIntensity: 0.28 })),
    curbMat: attachCurbWeatherShader(new THREE.MeshStandardMaterial({ map: createCurbTexture(), roughness: 0.84, metalness: 0.06, envMapIntensity: 0.34 })),
    groundCityMat: new THREE.MeshStandardMaterial({ color: 0x202936, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.18 }),
    groundFieldMat: new THREE.MeshStandardMaterial({ map: createFieldTexture(), roughness: 0.92, metalness: 0.02, envMapIntensity: 0.12 }),
    groundVillageMat: new THREE.MeshStandardMaterial({ color: 0x456b32, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.12 }),
    groundForestMat: new THREE.MeshStandardMaterial({ map: createForestFloorTexture(), roughness: 0.94, metalness: 0.02, envMapIntensity: 0.1 }),
    groundMountainMat: new THREE.MeshStandardMaterial({ map: createRockTexture(), roughness: 0.88, metalness: 0.06, envMapIntensity: 0.18 }),
    waterMat: new THREE.MeshLambertMaterial({ color: 0x0e588a, transparent: true, opacity: 0.9 }),
    crosswalkMat: new THREE.MeshBasicMaterial({ map: createCrosswalkTexture(), transparent: true, opacity: 0.9, depthWrite: false }),

    lampPoleMat: new THREE.MeshStandardMaterial({ color: 0x3b485c, map: steelPack.map, normalMap: steelPack.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.42, metalness: 0.72, envMapIntensity: 0.9 }),
    lampBulbMat: new THREE.MeshBasicMaterial({ color: 0xfff3c4 }),
    lampPoolMat: new THREE.MeshBasicMaterial({ map: createLightPoolTexture('rgba(255, 224, 150, 1)'), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }),
    beamMat: new THREE.MeshBasicMaterial({ map: createBeamTexture(), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    beaconMat: new THREE.MeshBasicMaterial({ color: 0xff2222 }),
    neonMagentaMat: new THREE.MeshBasicMaterial({ color: 0xe879f9 }),
    neonCyanMat: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),

    treeTrunkMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: barkPack.map, normalMap: barkPack.normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.92, metalness: 0.02, envMapIntensity: 0.15 }),
    treeFoliageMat: new THREE.MeshStandardMaterial({ color: 0x2f6b3e, map: foliagePack.map, normalMap: foliagePack.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.88, metalness: 0.02, envMapIntensity: 0.2 }),
    pineMat: new THREE.MeshStandardMaterial({ color: 0x1e4d36, map: pinePack.map, normalMap: pinePack.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.88, metalness: 0.02, envMapIntensity: 0.2 }),
    pineDarkMat: new THREE.MeshStandardMaterial({ color: 0x163b29, map: pinePack.map, normalMap: pinePack.normalMap, normalScale: new THREE.Vector2(0.65, 0.65), roughness: 0.9, metalness: 0.02, envMapIntensity: 0.18 }),
    hayMat: new THREE.MeshStandardMaterial({ color: 0xd4a942, map: hayPack.map, normalMap: hayPack.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.94, metalness: 0.02, envMapIntensity: 0.12 }),
    woodWallMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodPack.map, normalMap: woodPack.normalMap, normalScale: new THREE.Vector2(0.72, 0.72), roughness: 0.86, metalness: 0.02, envMapIntensity: 0.18 }),
    roofRedMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofRedTex, roughness: 0.66, metalness: 0.1, envMapIntensity: 0.35 }),
    roofSlateMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofSlateTex, roughness: 0.62, metalness: 0.16, envMapIntensity: 0.4 }),
    steelBridgeMat: new THREE.MeshStandardMaterial({ color: 0xd0d9e4, map: steelPack.map, normalMap: steelPack.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.45, metalness: 0.74, envMapIntensity: 0.95 }),
    cableMat: new THREE.MeshBasicMaterial({ color: 0xcbd5e1 }),
    guardrailMat: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, map: steelPack.map, normalMap: steelPack.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.38, metalness: 0.82, envMapIntensity: 1.0 }),
    benchMat: new THREE.MeshLambertMaterial({ color: 0x92400e }),
    snowCapMat: new THREE.MeshLambertMaterial({ color: 0xe8f1f8 }),
    studMat: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
    crossRoadMat: new THREE.MeshStandardMaterial({ map: createCrossRoadTexture(), roughness: 0.84, metalness: 0.08, envMapIntensity: 0.25 }),
    intersectionBoxMat: new THREE.MeshStandardMaterial({ map: createIntersectionBoxTexture(), roughness: 0.84, metalness: 0.08, envMapIntensity: 0.25 }),
    signSpeed40Mat: new THREE.MeshBasicMaterial({ map: createSpeedSignTexture(40), transparent: true }),
    signSpeed60Mat: new THREE.MeshBasicMaterial({ map: createSpeedSignTexture(60), transparent: true }),
    signSpeed90Mat: new THREE.MeshBasicMaterial({ map: createSpeedSignTexture(90), transparent: true }),
    signWarnCurveMat: new THREE.MeshBasicMaterial({ map: createWarningSignTexture('!'), transparent: true }),
    signWarnDeerMat: new THREE.MeshBasicMaterial({ map: createWarningSignTexture('🦌'), transparent: true }),
    signWarnCrossMat: new THREE.MeshBasicMaterial({ map: createWarningSignTexture('🚶'), transparent: true }),
    chevronMat: new THREE.MeshBasicMaterial({ map: createChevronTexture() }),
    trafficLightRedMat: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    trafficLightYellowMat: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    trafficLightGreenMat: new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    trafficLightOffMat: new THREE.MeshBasicMaterial({ color: 0x1e293b }),
    fenceWoodMat: new THREE.MeshStandardMaterial({ color: 0x9c724c, map: sawmillPack.map, normalMap: sawmillPack.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.9, metalness: 0.02, envMapIntensity: 0.12 }),
    windmillBladeMat: new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }),
    siloMat: new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
    mallSignMat: new THREE.MeshBasicMaterial({ map: createMallSignTexture() }),
    shopCafeMat: new THREE.MeshBasicMaterial({ map: createShopAwningTexture('КОФЕ', '#b45309') }),
    shopMarketMat: new THREE.MeshBasicMaterial({ map: createShopAwningTexture('МАРКЕТ', '#047857') }),
    shopAutoMat: new THREE.MeshBasicMaterial({ map: createShopAwningTexture('АВТО', '#1d4ed8') }),
    cowWhiteMat: new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }),
    cowSpotMat: new THREE.MeshLambertMaterial({ color: 0x1e1b18 }),
    cowBrownMat: new THREE.MeshLambertMaterial({ color: 0x85583a }),
    ferrisRimMat: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    ferrisCabColors: [
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      new THREE.MeshBasicMaterial({ color: 0x22c55e }),
      new THREE.MeshBasicMaterial({ color: 0xe879f9 })
    ],
    fountainWaterMat: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    sawmillWoodMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: sawmillPack.map, normalMap: sawmillPack.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.84, metalness: 0.02, envMapIntensity: 0.18 }),
    plazaTileMat: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.08, envMapIntensity: 0.28 }),
    headlightPoolMat: new THREE.MeshBasicMaterial({ map: createLightPoolTexture('rgba(255, 248, 215, 1)'), transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }),

    metroMats, oldTownMats, neonMats, exitSignMat, buildingMaterials: allBuildingMats,
    billboardMats, welcomeMats, signMats,

    // Hero/car materials
    glassMat: attachClearcoatHorizon(new THREE.MeshPhysicalMaterial({
      color: 0x0c1e34,
      metalness: 0.86,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 2.45
    })),
    trimMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: carbonPack.map, normalMap: carbonPack.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.38, metalness: 0.45, envMapIntensity: 0.85 }),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }),
    tireMat: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tirePack.map, normalMap: tirePack.normalMap, normalScale: new THREE.Vector2(0.95, 0.95), roughness: 0.86, metalness: 0.05, envMapIntensity: 0.25 }),
    caliperMat: new THREE.MeshBasicMaterial({ color: 0xef4444 })
  };
  shared.sidewalkNormalTex = createSidewalkNormalTexture();
  shared.rockNormalTex = createRockNormalTexture();
  shared.fieldNormalTex = createGroundNormalTexture(14, 10);
  shared.forestNormalTex = createGroundNormalTexture(12, 8);
  shared.roofNormalTex = createRoofNormalTexture();

  shared.roadMat.map = shared.asphaltTex;
  shared.roadMat.roughnessMap = shared.wetRoughTex;
  shared.roadMat.normalMap = shared.asphaltNormalTex;
  shared.roadMat.normalScale = new THREE.Vector2(0.58, 0.58);
  attachRoadShader(shared.roadMat);
  shared.roadMat.needsUpdate = true;
  shared.crossRoadMat.roughnessMap = shared.wetRoughTex;
  shared.crossRoadMat.normalMap = shared.asphaltNormalTex;
  shared.crossRoadMat.normalScale = new THREE.Vector2(0.58, 0.58);
  attachRoadShader(shared.crossRoadMat);
  shared.crossRoadMat.needsUpdate = true;
  shared.intersectionBoxMat.roughnessMap = shared.wetRoughTex;
  shared.intersectionBoxMat.normalMap = shared.asphaltNormalTex;
  shared.intersectionBoxMat.normalScale = new THREE.Vector2(0.58, 0.58);
  attachRoadShader(shared.intersectionBoxMat);
  shared.intersectionBoxMat.needsUpdate = true;

  shared.sidewalkMat.normalMap = shared.sidewalkNormalTex;
  shared.sidewalkMat.normalScale = new THREE.Vector2(0.65, 0.65);
  shared.plazaTileMat.normalMap = shared.sidewalkNormalTex;
  shared.plazaTileMat.normalScale = new THREE.Vector2(0.55, 0.55);
  shared.curbNormalTex = createCurbNormalTexture();
  shared.curbMat.normalMap = shared.curbNormalTex;
  shared.curbMat.normalScale = new THREE.Vector2(0.75, 0.75);
  shared.groundCityMat.normalMap = shared.asphaltNormalTex;
  shared.groundCityMat.normalScale = new THREE.Vector2(0.3, 0.3);
  shared.groundFieldMat.normalMap = shared.fieldNormalTex;
  shared.groundFieldMat.normalScale = new THREE.Vector2(0.55, 0.55);
  shared.groundVillageMat.normalMap = shared.fieldNormalTex;
  shared.groundVillageMat.normalScale = new THREE.Vector2(0.5, 0.5);
  shared.groundForestMat.normalMap = shared.forestNormalTex;
  shared.groundForestMat.normalScale = new THREE.Vector2(0.6, 0.6);
  shared.groundMountainMat.normalMap = shared.rockNormalTex;
  shared.groundMountainMat.normalScale = new THREE.Vector2(0.95, 0.95);
  shared.alpinePeakMat = attachMountainShader(new THREE.MeshStandardMaterial({ map: createRockTexture(), normalMap: shared.rockNormalTex, normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.84, metalness: 0.06, envMapIntensity: 0.30, flatShading: true }), false);
  shared.alpineSoilMat = attachMountainShader(new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.14 }), true);
  // Lush alpha-cutout conifer boughs, Scots pine bark, understory ferns & treeline wall
  shared.pineBranchMat = new THREE.MeshStandardMaterial({
    map: createPineBranchTex([14, 44, 22], [54, 116, 52]),
    alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.18
  });
  shared.pineBranchDarkMat = new THREE.MeshStandardMaterial({
    map: createPineBranchTex([10, 32, 18], [34, 80, 40]),
    alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.16
  });
  shared.pineBranchBlueMat = new THREE.MeshStandardMaterial({
    map: createPineBranchTex([15, 48, 46], [52, 114, 102]),
    alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.20
  });
  shared.pineBranchWarmMat = new THREE.MeshStandardMaterial({
    map: createPineBranchTex([20, 48, 18], [72, 112, 42]),
    alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.18
  });
  shared.pineTrunkRedMat = new THREE.MeshStandardMaterial({
    map: createPineTrunkRedTexture(), roughness: 0.92, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.understoryMat = new THREE.MeshStandardMaterial({
    map: createForestUnderstoryTex(),
    alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.treelineWallMat = new THREE.MeshStandardMaterial({
    map: createTreelineWallTex(),
    alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.10
  });
  shared.spruceSpriteMat = new THREE.MeshStandardMaterial({
    map: createConiferSpriteTex('spruce'),
    alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.firSpriteMat = new THREE.MeshStandardMaterial({
    map: createConiferSpriteTex('fir'),
    alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.pineSpriteMat = new THREE.MeshStandardMaterial({
    map: createConiferSpriteTex('pine'),
    alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.leafOakMat = new THREE.MeshStandardMaterial({
    map: createLeafClusterTex([26, 62, 22], [58, 116, 38], [116, 158, 54]),
    alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.20
  });
  shared.leafBirchMat = new THREE.MeshStandardMaterial({
    map: createLeafClusterTex([46, 86, 26], [108, 148, 42], [182, 198, 72]),
    alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.80, metalness: 0.02, envMapIntensity: 0.22
  });
  shared.leafAutumnMat = new THREE.MeshStandardMaterial({
    map: createLeafClusterTex([112, 46, 18], [186, 98, 28], [234, 178, 52]),
    alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.22
  });
  shared.birchBarkMat = new THREE.MeshStandardMaterial({
    map: createBirchBarkTexture(), roughness: 0.90, metalness: 0.02, envMapIntensity: 0.14
  });
  shared.roofRedMat.normalMap = shared.roofNormalTex;
  shared.roofRedMat.normalScale = new THREE.Vector2(0.55, 0.55);
  shared.roofSlateMat.normalMap = shared.roofNormalTex;
  shared.roofSlateMat.normalScale = new THREE.Vector2(0.55, 0.55);

  // Upgrade glass to physical-like reflections + Rayleigh/Mie Fresnel sky sheen
  shared.glassMat = attachAtmosphereRim(new THREE.MeshStandardMaterial({
    color: 0x0e192b, transparent: true, opacity: 0.88,
    roughness: 0.10, metalness: 0.72, envMapIntensity: 1.65
  }));
  return shared;
}

export const textures = {
  attachClearcoatHorizon,
  attachRoadShader, attachMountainShader, createEnvTexture, createAllShared, attachAtmosphereRim };
