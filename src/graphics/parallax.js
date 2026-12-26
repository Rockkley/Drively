window.CityDrive = window.CityDrive || {};

(function () {
  function createCitySkylineTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 192);
    for (let x = 0; x < 512; ) {
      const w = 14 + Math.floor(Math.random() * 28);
      const h = 42 + Math.floor(Math.random() * 128);
      ctx.fillStyle = '#243248';
      ctx.fillRect(x, 192 - h, w, h);
      // Spire antenna on tall towers
      if (h > 120 && Math.random() > 0.45) {
        ctx.fillRect(x + w * 0.5 - 1, 192 - h - 22, 2, 22);
      }
      // Lit window strips
      ctx.fillStyle = 'rgba(255, 225, 160, 0.72)';
      for (let wy = 192 - h + 8; wy < 184; wy += 9) {
        for (let wx = x + 3; wx < x + w - 4; wx += 6) {
          if (Math.random() > 0.48) ctx.fillRect(wx, wy, 3, 4);
        }
      }
      x += w + 2;
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }


  function createBiomeSplitTexture(biome) {
    const W = 512, H = 224;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Deterministic pseudo-random helper for rich repeatable artwork
    let seed = biome.charCodeAt(0) * 997 + biome.charCodeAt(1) * 131 + 7;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    // Soft base mist gradient along the horizon line
    const baseMist = ctx.createLinearGradient(0, H * 0.45, 0, H);
    baseMist.addColorStop(0, 'rgba(180,200,225,0)');
    baseMist.addColorStop(1, 'rgba(180,200,225,0.22)');
    ctx.fillStyle = baseMist;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);

    if (biome === 'city') {
      // 3 receding skyline depth layers (atmospheric perspective)
      const layers = [
        { col: '#6b7f99', minH: 50, maxH: 130, minW: 16, maxW: 32, lit: 0.25 },
        { col: '#44556e', minH: 42, maxH: 145, minW: 14, maxW: 30, lit: 0.55 },
        { col: '#263347', minH: 34, maxH: 118, minW: 18, maxW: 38, lit: 0.80 }
      ];
      layers.forEach((L, li) => {
        for (let x = -4; x < W + 4; ) {
          const w = L.minW + rnd() * (L.maxW - L.minW);
          const h = L.minH + rnd() * (L.maxH - L.minH) * (0.65 + 0.35 * Math.sin((x / W) * Math.PI));
          const top = H - h;
          ctx.fillStyle = L.col;
          ctx.fillRect(x, top, w, h);
          // Stepped crown / spire / sloped roof accents
          if (rnd() > 0.55) {
            ctx.fillRect(x + w * 0.18, top - 10, w * 0.64, 10);
            if (rnd() > 0.5) {
              ctx.fillRect(x + w * 0.5 - 1, top - 28, 2, 18);
              if (li >= 1) {
                ctx.fillStyle = 'rgba(255,70,70,0.85)';
                ctx.beginPath(); ctx.arc(x + w * 0.5, top - 29, 2, 0, Math.PI * 2); ctx.fill();
              }
            }
          }
          // Glowing window matrices
          if (li >= 1) {
            for (let wy = top + 7; wy < H - 8; wy += 7) {
              for (let wx = x + 3; wx < x + w - 4; wx += 5) {
                if (rnd() < L.lit * 0.45) {
                  ctx.fillStyle = rnd() > 0.25 ? 'rgba(255,222,148,0.82)' : 'rgba(155,220,255,0.68)';
                  ctx.fillRect(wx, wy, 2.5, 3.2);
                }
              }
            }
          }
          x += w + 2 + rnd() * 5;
        }
      });
    } else if (biome === 'mountains') {
      // 4 layered alpine mountain ranges with sunlit/shadowed rock facets
      const ranges = [
        { col: '#7d95b5', cap: '#eef5fc', baseY: H - 18, amp: 138, segs: 9 },
        { col: '#5b7394', cap: '#e4effa', baseY: H - 12, amp: 152, segs: 8 },
        { col: '#3e5370', cap: '#cbdcf0', baseY: H - 4,  amp: 118, segs: 7 },
        { col: '#28364d', cap: null,      baseY: H,      amp: 72,  segs: 8 }
      ];
      ranges.forEach((R) => {
        const pts = [];
        for (let i = 0; i <= R.segs; i++) {
          const px = (i / R.segs) * W;
          const env = 0.45 + 0.55 * Math.sin((i / R.segs) * Math.PI);
          const py = R.baseY - (0.35 + rnd() * 0.65) * R.amp * env;
          pts.push([px, py]);
        }
        ctx.fillStyle = R.col;
        ctx.beginPath(); ctx.moveTo(0, H);
        pts.forEach(([px, py]) => ctx.lineTo(px, py));
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        // Crisp ridge highlights & snow caps
        if (R.cap) {
          for (let i = 1; i < pts.length - 1; i++) {
            const [cx, cy] = pts[i];
            if (cy < pts[i-1][1] && cy < pts[i+1][1]) {
              const sL = [cx - (cx - pts[i-1][0]) * 0.36, cy + (pts[i-1][1] - cy) * 0.36];
              const sR = [cx + (pts[i+1][0] - cx) * 0.36, cy + (pts[i+1][1] - cy) * 0.36];
              ctx.fillStyle = R.cap;
              ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(sL[0], sL[1]); ctx.lineTo(cx, cy + 28); ctx.lineTo(sR[0], sR[1]); ctx.closePath(); ctx.fill();
            }
          }
        }
      });
    } else if (biome === 'forest') {
      // 4 misty layered pine ridge ranges
      const fLayers = [
        { col: '#4a6f67', hMin: 56, hMax: 92, step: 14 },
        { col: '#31544a', hMin: 48, hMax: 98, step: 16 },
        { col: '#1e3e34', hMin: 40, hMax: 84, step: 18 },
        { col: '#112921', hMin: 28, hMax: 66, step: 20 }
      ];
      fLayers.forEach((F) => {
        ctx.fillStyle = F.col;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W + F.step; x += F.step) {
          const ridge = H - (F.hMin + rnd() * (F.hMax - F.hMin)) * (0.65 + 0.35 * Math.sin((x / W) * Math.PI));
          ctx.lineTo(x - F.step * 0.38, ridge + 14 + rnd() * 12);
          ctx.lineTo(x, ridge);
          ctx.lineTo(x + F.step * 0.38, ridge + 12 + rnd() * 14);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      });
    } else if (biome === 'fields') {
      // Layered golden wheat & meadow pastoral hills with distant wind turbines
      const hills = [
        { col: '#9aa85a', base: H - 56, amp: 32, freq: 0.011, ph: 0.4 },
        { col: '#849642', base: H - 38, amp: 26, freq: 0.014, ph: 2.1 },
        { col: '#697d31', base: H - 20, amp: 18, freq: 0.017, ph: 4.0 }
      ];
      hills.forEach((Hl) => {
        ctx.fillStyle = Hl.col;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 12) {
          const y = Hl.base - Math.sin(x * Hl.freq + Hl.ph) * Hl.amp * (0.6 + 0.4 * Math.sin((x / W) * Math.PI));
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      });
      // Delicate distant wind turbines
      ctx.strokeStyle = 'rgba(235,242,248,0.68)'; ctx.lineWidth = 1.6;
      [120, 260, 390].forEach((tx, idx) => {
        const ty = H - 58 - (idx === 1 ? 14 : 0);
        ctx.beginPath(); ctx.moveTo(tx, ty + 34); ctx.lineTo(tx, ty); ctx.stroke();
        for (let a = 0; a < 3; a++) {
          const ang = idx + a * (Math.PI * 2 / 3);
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + Math.cos(ang) * 14, ty + Math.sin(ang) * 14); ctx.stroke();
        }
      });
    } else if (biome === 'village') {
      // Soft rolling green hills, cozy clustered roofs, church steeple & glowing windows
      const vh = [
        { col: '#5a7852', base: H - 54, amp: 28, ph: 0.8 },
        { col: '#3e5c39', base: H - 34, amp: 22, ph: 2.5 },
        { col: '#284027', base: H - 14, amp: 12, ph: 4.2 }
      ];
      vh.forEach((v) => {
        ctx.fillStyle = v.col;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 12) {
          ctx.lineTo(x, v.base - Math.sin(x * 0.012 + v.ph) * v.amp);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      });
      // Clustered cottages & central church bell tower
      for (let i = 0; i < 11; i++) {
        const hx = 68 + i * 35 + rnd() * 8;
        const hw = 18 + rnd() * 14;
        const hh = i === 5 ? 36 : 16 + rnd() * 12;
        const hy = H - 30 - hh;
        ctx.fillStyle = i === 5 ? '#4f463d' : '#5e4b3c';
        ctx.fillRect(hx, hy, hw, hh + 24);
        ctx.fillStyle = i === 5 ? '#352e27' : '#7a3f31';
        ctx.beginPath();
        ctx.moveTo(hx - 3, hy);
        ctx.lineTo(hx + hw * 0.5, hy - (i === 5 ? 34 : 13 + rnd() * 5));
        ctx.lineTo(hx + hw + 3, hy); ctx.closePath(); ctx.fill();
        if (rnd() > 0.3) {
          ctx.fillStyle = 'rgba(255,214,132,0.82)';
          ctx.fillRect(hx + hw * 0.35, hy + 6, 4, 5);
        }
      }
    } else if (biome === 'tunnel') {
      // Dramatic rocky mountain massif rising over a warmly lit recessed tunnel arch
      const tGrad = ctx.createLinearGradient(0, 30, 0, H);
      tGrad.addColorStop(0, '#5a6678'); tGrad.addColorStop(0.55, '#363f4d'); tGrad.addColorStop(1, '#1d222b');
      ctx.fillStyle = tGrad;
      ctx.beginPath(); ctx.moveTo(0, H);
      ctx.lineTo(42, H - 78); ctx.lineTo(118, H - 126); ctx.lineTo(205, H - 168);
      ctx.lineTo(295, H - 162); ctx.lineTo(392, H - 120); ctx.lineTo(474, H - 74); ctx.lineTo(W, H);
      ctx.closePath(); ctx.fill();
      // Glowing amber tunnel portal
      const pGlow = ctx.createRadialGradient(W * 0.5, H - 22, 6, W * 0.5, H - 22, 64);
      pGlow.addColorStop(0, 'rgba(255,188,92,0.75)');
      pGlow.addColorStop(0.45, 'rgba(255,140,48,0.22)');
      pGlow.addColorStop(1, 'rgba(255,140,48,0)');
      ctx.fillStyle = pGlow;
      ctx.fillRect(W * 0.5 - 70, H - 86, 140, 86);
      ctx.fillStyle = '#0c0f14';
      ctx.beginPath(); ctx.arc(W * 0.5, H - 2, 38, Math.PI, 0); ctx.fill();
    } else if (biome === 'bridge') {
      // Coastal bay water, distant misty islands, cable-stayed twin pylons & sparkling deck lights
      const water = ctx.createLinearGradient(0, H - 48, 0, H);
      water.addColorStop(0, '#2a6f9c'); water.addColorStop(1, '#113a5e');
      ctx.fillStyle = water; ctx.fillRect(0, H - 48, W, 48);
      ctx.fillStyle = 'rgba(72,96,122,0.65)';
      ctx.beginPath(); ctx.moveTo(0, H - 48); ctx.quadraticCurveTo(95, H - 84, 185, H - 48); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(325, H - 48); ctx.quadraticCurveTo(420, H - 90, 512, H - 48); ctx.closePath(); ctx.fill();
      // Deck
      ctx.fillStyle = '#334155'; ctx.fillRect(0, H - 52, W, 6);
      // Graceful pylons + radiating stay cables
      [152, 360].forEach((px) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(px - 6, H - 156, 5, 114);
        ctx.fillRect(px + 2, H - 156, 5, 114);
        ctx.fillRect(px - 6, H - 134, 13, 5);
        ctx.strokeStyle = 'rgba(205,222,240,0.45)'; ctx.lineWidth = 1;
        for (let k = 1; k <= 7; k++) {
          ctx.beginPath(); ctx.moveTo(px, H - 148 + k * 8); ctx.lineTo(px - k * 14, H - 50); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px, H - 148 + k * 8); ctx.lineTo(px + k * 14, H - 50); ctx.stroke();
        }
      });
      // Deck light dots
      ctx.fillStyle = 'rgba(255,224,150,0.85)';
      for (let lx = 24; lx < W - 24; lx += 22) {
        ctx.beginPath(); ctx.arc(lx, H - 54, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Soft horizontal alpha feathering so left & right biome halves melt smoothly into sky (ZERO hard seam!)
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, W, 0);
    mask.addColorStop(0.0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.14, 'rgba(0,0,0,1)');
    mask.addColorStop(0.86, 'rgba(0,0,0,1)');
    mask.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function createParallaxLayers(scene, sharedTex) {
    const group = new THREE.Group();

    // Layer 1: Drifting clouds
    const cloudGroup = new THREE.Group();
    const cloudMat = new THREE.SpriteMaterial({
      map: sharedTex.cloudTex, transparent: true, opacity: 0.55, depthWrite: false
    });
    const clouds = [];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(cloudMat);
      sp.position.set((Math.random() - 0.5) * 440, 96 + Math.random() * 48, -190 - Math.random() * 230);
      sp.scale.set(82 + Math.random() * 88, 28 + Math.random() * 22, 1);
      cloudGroup.add(sp);
      clouds.push({ sp, spd: 2.0 + Math.random() * 3.8 });
    }
    group.add(cloudGroup);

    // Layer 2: CITY PANORAMA — Layered lit skyscraper silhouettes
    const cityGroup = new THREE.Group();
    const cityMatFar = new THREE.MeshBasicMaterial({
      map: createCitySkylineTexture(), transparent: true, opacity: 0.75, fog: false, depthWrite: false
    });
    const cityBand = new THREE.Mesh(new THREE.PlaneGeometry(860, 175), cityMatFar);
    cityBand.position.set(0, 68, -285);
    cityGroup.add(cityBand);
    group.add(cityGroup);

    // Seeded pseudo-random for deterministic painterly silhouettes
    function makeRng(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }

    // Painterly multi-layer alpine mountain ridge texture (sunlit snow faces, shadow facets, valley mist)
    function createMountainLayerTex(layerIdx) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 384;
      const ctx = c.getContext('2d');
      const rng = makeRng(1337 + layerIdx * 97);

      const palettes = [
        { baseTop: '#8aa7c7', baseBot: '#536f92', snowLight: '#f8fbff', snowShadow: '#bdd0e6', rockDark: '#3f5675', mist: 'rgba(205,222,240,0.45)', minH: 0.30, maxH: 0.78, peaks: 11 },
        { baseTop: '#5e7999', baseBot: '#334861', snowLight: '#eef6ff', snowShadow: '#9db4cf', rockDark: '#26374c', mist: 'rgba(175,198,220,0.36)', minH: 0.22, maxH: 0.62, peaks: 14 },
        { baseTop: '#3e586d', baseBot: '#20303e', snowLight: '#d8e7f5', snowShadow: '#738ca6', rockDark: '#172430', mist: 'rgba(145,172,194,0.28)', minH: 0.14, maxH: 0.44, peaks: 17 }
      ];
      const p = palettes[layerIdx];

      // Build jagged ridgeline points across canvas
      const ridge = [];
      const peakPts = [];
      for (let i = 0; i <= p.peaks; i++) {
        const px = (i / p.peaks) * c.width;
        const isValley = i % 2 === 1;
        const t = isValley ? (0.12 + rng() * 0.24) : (0.55 + rng() * 0.45);
        const py = c.height * (1 - (p.minH + (p.maxH - p.minH) * t));
        peakPts.push({ x: px, y: py, isPeak: !isValley });
      }
      for (let i = 0; i < peakPts.length - 1; i++) {
        const a = peakPts[i], b = peakPts[i + 1];
        const steps = 10;
        for (let k = 0; k < steps; k++) {
          const u = k / steps;
          const jag = Math.sin(u * Math.PI) * (rng() - 0.5) * (layerIdx === 0 ? 22 : 16);
          ridge.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + jag });
        }
      }
      ridge.push(peakPts[peakPts.length - 1]);

      // Main ridge fill gradient
      const bg = ctx.createLinearGradient(0, c.height * (1 - p.maxH), 0, c.height);
      bg.addColorStop(0, p.baseTop);
      bg.addColorStop(0.68, p.baseBot);
      bg.addColorStop(1, p.rockDark);
      ctx.beginPath();
      ctx.moveTo(0, c.height);
      ridge.forEach(pt => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(c.width, c.height);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();

      // Sunlit / shaded rock facets & glacial snow caps drawn from each peak downward
      ctx.save();
      ctx.clip();
      for (let i = 0; i < peakPts.length; i++) {
        const pk = peakPts[i];
        if (!pk.isPeak) continue;
        const leftX = i > 0 ? peakPts[i - 1].x : -60;
        const rightX = i < peakPts.length - 1 ? peakPts[i + 1].x : c.width + 60;
        const baseY = c.height;

        // Shadowed right-hand mountain face
        const shGrad = ctx.createLinearGradient(pk.x, pk.y, rightX, baseY);
        shGrad.addColorStop(0, 'rgba(20,34,54,0.34)');
        shGrad.addColorStop(0.5, 'rgba(18,30,48,0.18)');
        shGrad.addColorStop(1, 'rgba(12,22,36,0.0)');
        ctx.beginPath();
        ctx.moveTo(pk.x, pk.y);
        ctx.lineTo(pk.x + (rightX - pk.x) * 0.25, pk.y + 72);
        ctx.lineTo(pk.x + (rightX - pk.x) * 0.12, pk.y + 150);
        ctx.lineTo(rightX, baseY);
        ctx.lineTo(pk.x - 10, baseY);
        ctx.closePath();
        ctx.fillStyle = shGrad;
        ctx.fill();

        // Sunlit left-hand snow slope
        const snLen = layerIdx === 0 ? 115 : (layerIdx === 1 ? 84 : 52);
        if (snLen > 45) {
          ctx.beginPath();
          ctx.moveTo(pk.x, pk.y);
          ctx.lineTo(pk.x - (pk.x - leftX) * 0.42, pk.y + snLen * 0.85);
          ctx.lineTo(pk.x - (pk.x - leftX) * 0.22, pk.y + snLen * 0.62);
          ctx.lineTo(pk.x - 4, pk.y + snLen * 0.92);
          ctx.lineTo(pk.x + (rightX - pk.x) * 0.16, pk.y + snLen * 0.56);
          ctx.closePath();
          ctx.fillStyle = p.snowLight;
          ctx.globalAlpha = layerIdx === 0 ? 0.92 : (layerIdx === 1 ? 0.78 : 0.48);
          ctx.fill();

          // Shaded snow right facet
          ctx.beginPath();
          ctx.moveTo(pk.x, pk.y);
          ctx.lineTo(pk.x + (rightX - pk.x) * 0.34, pk.y + snLen * 0.74);
          ctx.lineTo(pk.x + (rightX - pk.x) * 0.15, pk.y + snLen * 0.52);
          ctx.lineTo(pk.x + 2, pk.y + snLen * 0.82);
          ctx.closePath();
          ctx.fillStyle = p.snowShadow;
          ctx.globalAlpha = layerIdx === 0 ? 0.85 : (layerIdx === 1 ? 0.65 : 0.35);
          ctx.fill();
          ctx.globalAlpha = 1.0;
        }
      }

      // Soft valley mist along lower ridge
      const mistG = ctx.createLinearGradient(0, c.height * 0.62, 0, c.height);
      mistG.addColorStop(0, 'rgba(255,255,255,0)');
      mistG.addColorStop(0.65, p.mist);
      mistG.addColorStop(1, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = mistG;
      ctx.fillRect(0, c.height * 0.62, c.width, c.height * 0.38);
      ctx.restore();

      // Subtle atmospheric soft fade at far left/right/bottom edges
      ctx.globalCompositeOperation = 'destination-in';
      const vMask = ctx.createLinearGradient(0, 0, 0, c.height);
      vMask.addColorStop(0, 'rgba(255,255,255,1)');
      vMask.addColorStop(0.84, 'rgba(255,255,255,1)');
      vMask.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = vMask;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    }

    // Painterly layered conifer forest horizon texture (tiered pines, ridges, creeping mist)
    function createForestLayerTex(layerIdx) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 320;
      const ctx = c.getContext('2d');
      const rng = makeRng(4242 + layerIdx * 131);

      const palettes = [
        { ridge: '#3d6b5e', dark: '#274c44', mist: 'rgba(182,214,206,0.44)', base: 0.34, treeCount: 82, minTH: 30, maxTH: 68 },
        { ridge: '#275440', dark: '#18382c', mist: 'rgba(142,186,170,0.30)', base: 0.24, treeCount: 68, minTH: 44, maxTH: 96 },
        { ridge: '#183b2a', dark: '#0d251b', mist: 'rgba(105,148,128,0.18)', base: 0.14, treeCount: 54, minTH: 60, maxTH: 126 }
      ];
      const p = palettes[layerIdx];

      // Rolling forested hill base
      ctx.beginPath();
      ctx.moveTo(0, c.height);
      for (let x = 0; x <= c.width; x += 16) {
        const u = x / c.width;
        const h = p.base + Math.sin(u * Math.PI * 3.0 + layerIdx * 1.4) * 0.08 + Math.cos(u * Math.PI * 7.0 + layerIdx) * 0.04;
        ctx.lineTo(x, c.height * (1 - h));
      }
      ctx.lineTo(c.width, c.height);
      ctx.closePath();
      const rg = ctx.createLinearGradient(0, c.height * 0.4, 0, c.height);
      rg.addColorStop(0, p.ridge);
      rg.addColorStop(1, p.dark);
      ctx.fillStyle = rg;
      ctx.fill();

      // Detailed tiered spruce/pine silhouettes along the hill crest
      const drawSpruce = (cx, baseY, h, w, col) => {
        ctx.fillStyle = col;
        const tiers = 5;
        for (let t = 0; t < tiers; t++) {
          const frac = t / tiers;
          const ty = baseY - h * (0.16 + frac * 0.72);
          const tw = w * (1.0 - frac * 0.66) * (0.9 + rng() * 0.22);
          const th = h * 0.34 * (1.0 - frac * 0.25);
          ctx.beginPath();
          ctx.moveTo(cx, ty - th);
          ctx.lineTo(cx - tw * 0.52, ty + 2);
          ctx.lineTo(cx - tw * 0.18, ty - th * 0.08);
          ctx.lineTo(cx + tw * 0.18, ty - th * 0.08);
          ctx.lineTo(cx + tw * 0.52, ty + 2);
          ctx.closePath();
          ctx.fill();
        }
        // Subtle trunk hint at base
        ctx.fillRect(cx - w * 0.045, baseY - h * 0.22, w * 0.09, h * 0.26);
      };

      for (let i = 0; i < p.treeCount; i++) {
        const cx = (i / p.treeCount) * c.width + (rng() - 0.5) * 18;
        const u = Math.max(0, Math.min(1, cx / c.width));
        const hillH = p.base + Math.sin(u * Math.PI * 3.0 + layerIdx * 1.4) * 0.08 + Math.cos(u * Math.PI * 7.0 + layerIdx) * 0.04;
        const baseY = c.height * (1 - hillH) + 18 + rng() * 14;
        const th = p.minTH + rng() * (p.maxTH - p.minTH);
        const tw = th * (0.34 + rng() * 0.14);
        drawSpruce(cx, baseY, th, tw, i % 3 === 0 ? p.dark : p.ridge);
      }

      // Soft mist band drifting across the bottom of the forest ridge
      const mg = ctx.createLinearGradient(0, c.height * 0.60, 0, c.height);
      mg.addColorStop(0, 'rgba(255,255,255,0)');
      mg.addColorStop(0.65, p.mist);
      mg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(0, c.height * 0.60, c.width, c.height * 0.40);

      // Smooth bottom fade so horizon meets ground seamlessly
      ctx.globalCompositeOperation = 'destination-in';
      const vMask = ctx.createLinearGradient(0, 0, 0, c.height);
      vMask.addColorStop(0, 'rgba(255,255,255,1)');
      vMask.addColorStop(0.84, 'rgba(255,255,255,1)');
      vMask.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = vMask;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'source-over';

      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    }

    // Layer 3: MOUNTAINS PANORAMA — 3-layer painterly alpine range with glacial snow & valley mist
    const mtnGroup = new THREE.Group();
    const farMtnMat = new THREE.MeshBasicMaterial({ map: createMountainLayerTex(0), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const midMtnMat = new THREE.MeshBasicMaterial({ map: createMountainLayerTex(1), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const snowPeakMat = new THREE.MeshBasicMaterial({ map: createMountainLayerTex(2), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const mtnFarPlane = new THREE.Mesh(new THREE.PlaneGeometry(920, 265), farMtnMat);
    mtnFarPlane.position.set(0, 92, -328);
    const mtnMidPlane = new THREE.Mesh(new THREE.PlaneGeometry(860, 225), midMtnMat);
    mtnMidPlane.position.set(0, 68, -292);
    const mtnFrontPlane = new THREE.Mesh(new THREE.PlaneGeometry(820, 185), snowPeakMat);
    mtnFrontPlane.position.set(0, 48, -258);
    mtnGroup.add(mtnFarPlane, mtnMidPlane, mtnFrontPlane);
    group.add(mtnGroup);

    // Layer 4: FOREST PANORAMA — 3-layer painterly misty pine ridges
    const forestGroup = new THREE.Group();
    const forestMatBack = new THREE.MeshBasicMaterial({ map: createForestLayerTex(0), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const forestMatMid = new THREE.MeshBasicMaterial({ map: createForestLayerTex(1), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const forestMatFront = new THREE.MeshBasicMaterial({ map: createForestLayerTex(2), transparent: true, opacity: 0.0, fog: false, depthWrite: false });
    const fBackPlane = new THREE.Mesh(new THREE.PlaneGeometry(880, 185), forestMatBack);
    fBackPlane.position.set(0, 56, -304);
    const fMidPlane = new THREE.Mesh(new THREE.PlaneGeometry(840, 165), forestMatMid);
    fMidPlane.position.set(0, 46, -270);
    const fFrontPlane = new THREE.Mesh(new THREE.PlaneGeometry(800, 145), forestMatFront);
    fFrontPlane.position.set(0, 36, -238);
    forestGroup.add(fBackPlane, fMidPlane, fFrontPlane);
    group.add(forestGroup);

    // Layer 5: FIELDS & VILLAGE PANORAMA — Rolling pastoral golden/green hills + distant silhouettes
    const hillGroup = new THREE.Group();
    const hillMat = new THREE.MeshBasicMaterial({ color: 0x6f8a36, transparent: true, opacity: 0.0, fog: false });
    const hillGeo = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    for (let i = 0; i < 20; i++) {
      const hill = new THREE.Mesh(hillGeo, hillMat);
      hill.scale.set(56 + Math.random() * 48, 22 + Math.random() * 34, 28);
      hill.position.set(-340 + i * 36 + Math.random() * 8, -8, -260 - Math.random() * 20);
      hillGroup.add(hill);
    }
    group.add(hillGroup);

    // Layer 6: VILLAGE ACCENTS — Distant village spire & cottage gables
    const villageGroup = new THREE.Group();
    const vilMat = new THREE.MeshBasicMaterial({ color: 0x6b788a, transparent: true, opacity: 0.0, fog: false });
    for (let i = -3; i <= 3; i++) {
      const bx = i * 68 + (Math.random() - 0.5) * 20;
      const cottage = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 10), vilMat);
      cottage.position.set(bx, 2, -295);
      villageGroup.add(cottage);
      if (i === 0) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(4.5, 34, 4), vilMat);
        spire.position.set(bx + 18, 17, -300);
        villageGroup.add(spire);
      }
    }
    group.add(villageGroup);

    // Layer 7: BRIDGE / SEA PANORAMA — Shimmering bay horizon & distant coastal suspension towers
    const bridgeGroup = new THREE.Group();
    const seaBandMat = new THREE.MeshBasicMaterial({ color: 0x1f6fa3, transparent: true, opacity: 0.0, fog: false });
    const seaBand = new THREE.Mesh(new THREE.PlaneGeometry(900, 72), seaBandMat);
    seaBand.position.set(0, -14, -295);
    bridgeGroup.add(seaBand);
    const towerSilMat = new THREE.MeshBasicMaterial({ color: 0x3a4a63, transparent: true, opacity: 0.0, fog: false });
    [-140, 140].forEach(tx => {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 98, 6), towerSilMat);
      tw.position.set(tx, 38, -275);
      bridgeGroup.add(tw);
    });
    group.add(bridgeGroup);




    scene.add(group);

    function update(dt, playerX, playerY, playerZ, biome, night, overcast, bottomSkyColor) {
      group.position.z = playerZ;
      group.position.y = playerY * 0.35;

      // Differential lateral parallax rates for depth perception
      cloudGroup.position.x = playerX * 0.92;
      mtnGroup.position.x = playerX * 0.78;
      bridgeGroup.position.x = playerX * 0.72;
      forestGroup.position.x = playerX * 0.58;
      hillGroup.position.x = playerX * 0.54;
      villageGroup.position.x = playerX * 0.48;
      cityGroup.position.x = playerX * 0.42;

      cloudMat.color.copy(bottomSkyColor).lerp(new THREE.Color(0xffffff), 0.35 - night * 0.25);
      cloudMat.opacity = (0.36 + overcast * 0.44) * (1 - night * 0.4);
      for (let i = 0; i < clouds.length; i++) {
        clouds[i].sp.position.x += clouds[i].spd * dt;
        if (clouds[i].sp.position.x > 220) clouds[i].sp.position.x = -220;
      }

      const isBridge = biome === 'bridge' || biome === 'broken_bridge';
      const inTunnel = biome === 'tunnel';
      const k = Math.min(1, dt * 1.6);
      const singleMask = 1.0;
      const cityTarget = inTunnel ? 0.0 : (biome === 'city' ? 0.95 * singleMask : 0.0);
      const mtnTarget = (biome === 'mountains') ? 0.96 * singleMask : 0.0;
      const snowTarget = (biome === 'mountains') ? 0.92 * singleMask : 0.0;
      const forestTarget = (biome === 'forest') ? 0.96 * singleMask : (biome === 'village' ? 0.32 * singleMask : 0.0);
      const hillTarget = (biome === 'fields') ? 0.95 * singleMask : (biome === 'village' ? 0.86 * singleMask : 0.0);
      const villageTarget = (biome === 'village') ? 0.88 * singleMask : 0.0;
      const bridgeTarget = isBridge ? 0.92 * singleMask : 0.0;

      cityMatFar.opacity += (cityTarget - cityMatFar.opacity) * k;
      const nDim = Math.max(0.14, 1.0 - night * 0.86);
      const cityTargetCol = new THREE.Color(0xcbd5e1).lerp(new THREE.Color(0x0b1220), night);
      cityMatFar.color.copy(bottomSkyColor).lerp(cityTargetCol, 0.48 - night * 0.24);
      farMtnMat.opacity += (mtnTarget - farMtnMat.opacity) * k;
      midMtnMat.opacity += (mtnTarget * 0.9 - midMtnMat.opacity) * k;
      snowPeakMat.opacity += (snowTarget - snowPeakMat.opacity) * k;
      forestMatBack.opacity += (forestTarget - forestMatBack.opacity) * k;
      forestMatMid.opacity += (forestTarget * 0.96 - forestMatMid.opacity) * k;
      forestMatFront.opacity += (forestTarget - forestMatFront.opacity) * k;
      hillMat.opacity += (hillTarget - hillMat.opacity) * k;
      vilMat.opacity += (villageTarget - vilMat.opacity) * k;
      seaBandMat.opacity += (bridgeTarget - seaBandMat.opacity) * k;
      towerSilMat.opacity += (bridgeTarget * 0.8 - towerSilMat.opacity) * k;

      const hillTint = biome === 'fields' ? 0x8ea338 : biome === 'village' ? 0x457038 : 0x3b4856;
      hillMat.color.setHex(hillTint).multiplyScalar(nDim).lerp(bottomSkyColor, 0.26 + night * 0.20);
      farMtnMat.color.setScalar(0.95 * nDim + 0.14).lerp(bottomSkyColor, 0.34 + night * 0.24);
      midMtnMat.color.setScalar(0.92 * nDim + 0.10).lerp(bottomSkyColor, 0.24 + night * 0.24);
      snowPeakMat.color.setScalar(0.90 * nDim + 0.08).lerp(bottomSkyColor, 0.16 + night * 0.24);
      forestMatBack.color.setScalar(0.94 * nDim + 0.12).lerp(bottomSkyColor, 0.30 + night * 0.22);
      forestMatMid.color.setScalar(0.90 * nDim + 0.09).lerp(bottomSkyColor, 0.22 + night * 0.22);
      forestMatFront.color.setScalar(0.86 * nDim + 0.07).lerp(bottomSkyColor, 0.14 + night * 0.20);
      seaBandMat.color.setHex(0x0e5e94).multiplyScalar(0.30 + 0.70 * nDim).lerp(bottomSkyColor, 0.26 + night * 0.20);
      vilMat.color.setHex(0x3a3228).multiplyScalar(nDim).lerp(bottomSkyColor, 0.22 + night * 0.25);
    }

    return { group, update };
  }

  window.CityDrive.parallax = { createParallaxLayers };
})();
