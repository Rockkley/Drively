window.CityDrive = window.CityDrive || {};

(function () {
  const C = window.CityDrive.CONFIG;

    function normalFromHeight(h, size, strength, rx, ry) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const mask = size - 1;
    for (let y = 0; y < size; y++) {
      const ym = (y + mask) & mask, yp = (y + 1) & mask;
      for (let x = 0; x < size; x++) {
        const xm = (x + mask) & mask, xp = (x + 1) & mask;
        const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
        const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
        const len = Math.sqrt(dx * dx + dy * dy + 1.0);
        const idx = (y * size + x) * 4;
        d[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.floor(((1.0 / len) * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 4;
    return tex;
  }

  function createAsphaltNormalTexture() {
    const size = 256;
    const h = new Float32Array(size * size);
    for (let i = 0; i < h.length; i++) h[i] = Math.random() * 0.72 + (Math.random() > 0.92 ? 0.28 : 0.0);
    // Fine high-frequency repeat (10x20 per chunk -> realistic small asphalt aggregate!)
    return normalFromHeight(h, size, 1.35, 10, 20);
  }

  function createSidewalkNormalTexture() {
    const size = 256;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const edge = (x % 32 < 2 || y % 32 < 2) ? -0.65 : 0.0;
        h[y * size + x] = 0.6 + edge + (Math.random() - 0.5) * 0.18;
      }
    }
    return normalFromHeight(h, size, 2.2, 4, 14);
  }

  function createRockNormalTexture() {
    const size = 256;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const strata = Math.sin(y * 0.18 + Math.sin(x * 0.07) * 2.5) * 0.35;
        const crack = Math.sin(x * 0.12 + y * 0.05) * 0.22;
        h[y * size + x] = 0.5 + strata + crack + (Math.random() - 0.5) * 0.25;
      }
    }
    return normalFromHeight(h, size, 2.1, 12, 8);
  }

  function createGroundNormalTexture(rx, ry) {
    const size = 256;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const patch = Math.sin(x * 0.11) * Math.cos(y * 0.11) * 0.25;
        h[y * size + x] = 0.5 + patch + (Math.random() - 0.5) * 0.45;
      }
    }
    return normalFromHeight(h, size, 1.5, rx, ry);
  }

  function createRoofNormalTexture() {
    const size = 128;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const row = (y % 16) / 16;
        const col = ((x + Math.floor(y / 16) * 8) % 16) < 2 ? -0.35 : 0.0;
        h[y * size + x] = row * 0.55 + col + (Math.random() - 0.5) * 0.08;
      }
    }
    return normalFromHeight(h, size, 2.0, 4, 4);
  }

  function createFacadeNormalTexture(cols, rows) {
    const size = 256;
    const h = new Float32Array(size * size);
    const cw = size / cols;
    const rh = (size - 28) / rows;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let val = 0.72 + (Math.random() - 0.5) * 0.06;
        if (y >= 4 && y < size - 28) {
          const ly = (y - 4) % rh;
          const lx = x % cw;
          if (lx > 4 && lx < cw - 4 && ly > 4 && ly < rh - 5) val = 0.2; // recessed window glass
        }
        h[y * size + x] = val;
      }
    }
    return normalFromHeight(h, size, 2.2, 1, 1);
  }

  function createNoiseBumpTexture(scale = 256, contrast = 1.0) {
    const c = document.createElement('canvas'); c.width = scale; c.height = scale;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(scale, scale);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.max(0, Math.min(255, Math.floor(128 + (Math.random() - 0.5) * 180 * contrast)));
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    return tex;
  }

  
  function createCarFlakeNormalTexture() {
    const size = 128;
    const h = new Float32Array(size * size);
    for (let i = 0; i < h.length; i++) h[i] = Math.random();
    return normalFromHeight(h, size, 0.32, 6, 6);
  }

  function createTireTextures() {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181c22'; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const groove = (x % 16 < 3) || ((y + (x > 64 ? 6 : 0)) % 14 < 3);
        h[y * size + x] = groove ? 0.12 : 0.88 + (Math.random() - 0.5) * 0.1;
        if (groove) { ctx.fillStyle = '#0c0f14'; ctx.fillRect(x, y, 1, 1); }
      }
    }
    const diff = new THREE.CanvasTexture(c);
    diff.wrapS = THREE.RepeatWrapping; diff.wrapT = THREE.RepeatWrapping;
    diff.repeat.set(2, 4); diff.colorSpace = THREE.SRGBColorSpace;
    return { map: diff, normalMap: normalFromHeight(h, size, 2.2, 2, 4) };
  }

  function createCarbonTextures() {
    const size = 64;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const weave = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0);
        const shade = weave ? 26 : 16;
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
        ctx.fillRect(x, y, 1, 1);
        h[y * size + x] = weave ? 0.72 : 0.34;
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 4); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 1.4, 4, 4) };
  }

  function createBarkTextures() {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a4132'; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const ridge = Math.sin(x * 0.55 + Math.sin(y * 0.14) * 2.1) * 0.5 + 0.5;
        h[y * size + x] = ridge * 0.75 + Math.random() * 0.25;
        const v = Math.floor(ridge * 38 - 18);
        ctx.fillStyle = `rgb(${Math.max(20, 86 + v)},${Math.max(15, 62 + v)},${Math.max(12, 46 + v)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 3); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 2.4, 2, 3) };
  }

  function createFoliageTextures(baseHex, tipHex) {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let i = 0; i < 360; i++) {
      const px = Math.random() * size, py = Math.random() * size, r = 4 + Math.random() * 7;
      ctx.fillStyle = Math.random() > 0.45 ? tipHex : baseHex;
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < h.length; i++) h[i] = Math.random();
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 3); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 1.9, 3, 3) };
  }

  function createWoodPlankTextures(baseColor) {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseColor; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const seam = (y % 16 < 2);
      for (let x = 0; x < size; x++) {
        const grain = Math.sin(x * 0.22 + Math.sin(y * 0.45) * 3.0) * 0.14;
        h[y * size + x] = seam ? 0.12 : 0.68 + grain + (Math.random() - 0.5) * 0.1;
        if (seam) { ctx.fillStyle = 'rgba(20,12,6,0.45)'; ctx.fillRect(x, y, 1, 1); }
        else if (grain > 0.08) { ctx.fillStyle = 'rgba(255,235,205,0.12)'; ctx.fillRect(x, y, 1, 1); }
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 2); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 2.2, 3, 2) };
  }

  function createSteelTextures() {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#738296'; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const brush = (Math.random() - 0.5) * 16;
      ctx.fillStyle = `rgba(${115 + brush},${130 + brush},${150 + brush},0.35)`;
      ctx.fillRect(0, y, size, 1);
      for (let x = 0; x < size; x++) {
        const rivet = ((x % 32 === 4 || x % 32 === 28) && (y % 32 === 4 || y % 32 === 28));
        h[y * size + x] = rivet ? 0.98 : 0.5 + (Math.random() - 0.5) * 0.08;
        if (rivet) {
          ctx.fillStyle = 'rgba(220,232,245,0.7)';
          ctx.fillRect(x - 1, y - 1, 3, 3);
        }
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 2); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 1.8, 4, 2) };
  }

  function createHayTextures() {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c89e3c'; ctx.fillRect(0, 0, size, size);
    const h = new Float32Array(size * size);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * size, y = Math.random() * size;
      const len = 10 + Math.random() * 18, ang = (Math.random() - 0.5) * 0.6;
      ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(232,196,92,0.75)' : 'rgba(148,108,32,0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();
    }
    for (let i = 0; i < h.length; i++) h[i] = Math.random();
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 2); map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap: normalFromHeight(h, size, 1.8, 3, 2) };
  }

  function createRoofShingleTexture(baseHex, darkHex, hiHex) {
    const size = 128;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex; ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      const off = (row % 2) * 8;
      for (let col = -1; col < 9; col++) {
        const x = col * 16 + off;
        ctx.fillStyle = Math.random() > 0.5 ? hiHex : baseHex;
        ctx.fillRect(x + 1, y + 1, 14, 14);
        ctx.fillStyle = darkHex;
        ctx.fillRect(x, y + 14, 16, 2);
      }
    }
    const map = new THREE.CanvasTexture(c);
    map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 4); map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function createAsphaltTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 512);
    const img = ctx.getImageData(0, 0, 512, 512); const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 18;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    // Subtle fine asphalt cracks & weathered streaks
    ctx.strokeStyle = 'rgba(10,12,16,0.3)'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      let cx = Math.random() * 512, cy = Math.random() * 512;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) { cx += (Math.random() - 0.5) * 22; cy += Math.random() * 24; ctx.lineTo(cx, cy); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(8, 10, 14, 0.28)';
    [76, 196, 316, 436].forEach(lx => { ctx.fillRect(lx - 26, 0, 19, 512); ctx.fillRect(lx + 8, 0, 19, 512); });
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(220,226,232,0.75)' : 'rgba(239,68,68,0.6)';
      ctx.fillRect(0, y, 8, 64); ctx.fillRect(504, y, 8, 64);
    }
    ctx.fillStyle = '#dce2e8'; ctx.fillRect(14, 0, 5, 512); ctx.fillRect(493, 0, 5, 512);
    ctx.fillStyle = '#eab308'; ctx.fillRect(249, 0, 5, 512); ctx.fillRect(258, 0, 5, 512);
    ctx.fillStyle = '#e2e8f0';
    for (let y = 0; y < 512; y += 128) { ctx.fillRect(132, y + 18, 5, 62); ctx.fillRect(375, y + 18, 5, 62); }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }


  function createSnowyAsphaltTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    // Snowy road base
    ctx.fillStyle = '#dce6f0'; ctx.fillRect(0, 0, 512, 512);
    // Drifted snow patches
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(248, 252, 255, 0.55)' : 'rgba(182, 198, 214, 0.4)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * 512, Math.random() * 512, 18 + Math.random() * 44, 30 + Math.random() * 60, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dark packed asphalt tire tracks in all 4 lanes
    [76, 196, 316, 436].forEach(lx => {
      [-18, 18].forEach(off => {
        const g = ctx.createLinearGradient(lx + off - 18, 0, lx + off + 18, 0);
        g.addColorStop(0, 'rgba(60, 72, 88, 0)');
        g.addColorStop(0.25, 'rgba(48, 58, 72, 0.72)');
        g.addColorStop(0.5, 'rgba(38, 46, 58, 0.88)');
        g.addColorStop(0.75, 'rgba(48, 58, 72, 0.72)');
        g.addColorStop(1, 'rgba(60, 72, 88, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(lx + off - 18, 0, 36, 512);
      });
    });
    // Slightly buried lane markings
    ctx.fillStyle = 'rgba(234, 179, 8, 0.45)';
    ctx.fillRect(249, 0, 5, 512); ctx.fillRect(258, 0, 5, 512);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let y = 0; y < 512; y += 128) { ctx.fillRect(132, y + 18, 5, 62); ctx.fillRect(375, y + 18, 5, 62); }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createWetRoughnessTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#555555'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 16 + Math.random() * 38;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(12,12,12,0.85)');
      g.addColorStop(1, 'rgba(85,85,85,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6); return tex;
  }

  function createCrosswalkTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(235, 240, 245, 0.78)';
    for (let x = 22; x < 490; x += 42) ctx.fillRect(x, 12, 24, 104);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createCityWelcomeTexture(cityType) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1024, 256);
    grad.addColorStop(0, cityType.bg); grad.addColorStop(1, '#070b14');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = cityType.accent; ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 1000, 232);
    // Decorative emblem circle
    ctx.fillStyle = cityType.accent;
    ctx.beginPath(); ctx.arc(106, 128, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#070b14'; ctx.font = '900 40px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('90', 106, 130);
    // Subtitle & City Name
    ctx.fillStyle = '#e2e8f0'; ctx.font = '700 32px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cityType.subtitle, 186, 86);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 68px Inter, sans-serif';
    ctx.fillText(cityType.name, 186, 158);
    // Right arrow
    ctx.fillStyle = cityType.accent; ctx.font = '900 64px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('↑', 974, 132);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createRoadSignTexture(label) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f4c3a'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#ffffff'; ctx.font = '800 36px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 256, 66);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createSidewalkTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#6c727c'; ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.36)'; ctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    for (let y = 0; y <= 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 14); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createFieldTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4f7d35'; ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(145, 182, 62, 0.42)' : 'rgba(62, 98, 34, 0.35)';
      ctx.fillRect(0, y, 256, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 10); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createForestFloorTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#263d24'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = Math.random() > 0.4 ? 'rgba(56, 88, 42, 0.38)' : 'rgba(72, 52, 34, 0.35)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 10, 6 + Math.random() * 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 8); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createRockTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#525b66';
    ctx.fillRect(0, 0, 512, 512);

    // Geological horizontal/diagonal strata bands with granite & warm ochre mineral variation
    for (let y = 0; y < 512; y += 3) {
      const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.13) * 8;
      const base = 70 + Math.round(Math.sin(y * 0.075) * 18 + (Math.random() - 0.5) * 16);
      const warm = Math.round(Math.max(0, Math.sin(y * 0.031 + 1.2)) * 18);
      ctx.fillStyle = `rgba(${base + warm},${base + Math.round(warm * 0.6) + 2},${base + 6},0.65)`;
      ctx.fillRect(0, y, 512, 4 + Math.floor(Math.random() * 5));
      if (y % 18 === 0) {
        ctx.strokeStyle = 'rgba(28,33,40,0.48)';
        ctx.lineWidth = 1.5 + Math.random() * 1.5;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 24) {
          const yy = y + Math.sin(x * 0.025 + wave) * 6 + (Math.random() - 0.5) * 3;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }

    // Angular cliff fracture veins & vertical crevices
    for (let i = 0; i < 95; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const len = 28 + Math.random() * 90;
      ctx.strokeStyle = Math.random() > 0.35 ? 'rgba(24,29,36,0.42)' : 'rgba(148,158,170,0.28)';
      ctx.lineWidth = 1 + Math.random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 28, y + len * 0.6);
      ctx.lineTo(x + (Math.random() - 0.5) * 44, y + len);
      ctx.stroke();
    }

    // Fine granite grain speckle
    for (let i = 0; i < 3200; i++) {
      const s = 45 + Math.floor(Math.random() * 115);
      ctx.fillStyle = `rgba(${s},${s + 2},${s + 5},0.22)`;
      const sz = 1 + Math.random() * 2.5;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, sz, sz);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createBuildingFacade(palette, cols, rows) {
    const diffC = document.createElement('canvas'); diffC.width = 256; diffC.height = 512;
    const dctx = diffC.getContext('2d');
    const emisC = document.createElement('canvas'); emisC.width = 256; emisC.height = 512;
    const ectx = emisC.getContext('2d');
    const roughC = document.createElement('canvas'); roughC.width = 256; roughC.height = 512;
    const rctx = roughC.getContext('2d');
    dctx.fillStyle = palette.bg; dctx.fillRect(0, 0, 256, 512);
    // Subtle concrete / brick micro-grain on wall
    for (let i = 0; i < 1800; i++) {
      const gx = Math.random() * 256, gy = Math.random() * 512;
      dctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      dctx.fillRect(gx, gy, 3 + Math.random() * 4, 2 + Math.random() * 2);
    }
    ectx.fillStyle = '#000'; ectx.fillRect(0, 0, 256, 512);
    rctx.fillStyle = '#cfcfcf'; rctx.fillRect(0, 0, 256, 512); // Matte concrete/brick wall
    const cw = 256 / cols; const rh = (512 - 58) / rows;
    for (let r = 0; r < rows; r++) {
      const y = 8 + r * rh;
      // Floor ledge + subtle ambient shadow beneath
      dctx.fillStyle = palette.frame; dctx.fillRect(0, y + rh - 5, 256, 4);
      dctx.fillStyle = 'rgba(0,0,0,0.22)'; dctx.fillRect(0, y + rh - 1, 256, 3);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 6, ww = cw - 12, wh = rh - 10;
        dctx.fillStyle = palette.frame; dctx.fillRect(x - 2, y - 2, ww + 4, wh + 4);
        // Glossy window glass gradient (sky reflection top, dark interior bottom)
        const wg = dctx.createLinearGradient(x, y, x, y + wh);
        wg.addColorStop(0, '#9bd0ff');
        wg.addColorStop(0.28, palette.glass);
        wg.addColorStop(1, '#0b1220');
        dctx.fillStyle = wg; dctx.fillRect(x, y, ww, wh);
        // Window mullion divider
        dctx.fillStyle = palette.frame;
        dctx.fillRect(x + ww * 0.5 - 1, y, 2, wh);
        // Glossy glass roughness (dark = shiny reflection!)
        rctx.fillStyle = '#181818'; rctx.fillRect(x, y, ww, wh);
        const rnd = Math.random();
        if (rnd > 0.48) {
          ectx.fillStyle = palette.neon ? palette.neon : (rnd > 0.85 ? '#ccebff' : rnd > 0.68 ? '#ffd899' : '#ffbe6b');
          ectx.globalAlpha = 0.45 + Math.random() * 0.55;
          ectx.fillRect(x + 1, y + 1, ww - 2, wh - 2);
          ectx.globalAlpha = 1;
        }
      }
    }
    dctx.fillStyle = '#141a22'; dctx.fillRect(0, 458, 256, 54);
    for (let s = 0; s < 3; s++) {
      const sx = 12 + s * 82;
      dctx.fillStyle = '#ffe5b4'; dctx.fillRect(sx, 474, 68, 32);
      rctx.fillStyle = '#242424'; rctx.fillRect(sx, 474, 68, 32);
      ectx.fillStyle = s === 1 ? palette.shop : '#ffd089'; ectx.fillRect(sx, 474, 68, 32);
      dctx.fillStyle = palette.shop; dctx.fillRect(sx, 462, 68, 9);
    }
    const diffTex = new THREE.CanvasTexture(diffC); diffTex.colorSpace = THREE.SRGBColorSpace; diffTex.anisotropy = 4;
    const emisTex = new THREE.CanvasTexture(emisC); emisTex.colorSpace = THREE.SRGBColorSpace;
    const roughTex = new THREE.CanvasTexture(roughC); roughTex.anisotropy = 4;
    return { diffTex, emisTex, roughTex };
  }

  function createBillboardTexture(idx) {
    const msgs = [
      { bg: '#0f172a', fg: '#84cc16', sub: 'ЭНЕРГЕТИК · ЗАРЯДИ НОЧЬ', title: 'VOLT-X ENERGY' },
      { bg: '#3b0a0a', fg: '#facc15', sub: 'ДОСТАВКА ЗА 15 МИНУТ', title: 'ПИЦЦА 24' },
      { bg: '#1e1b4b', fg: '#38bdf8', sub: 'БЕСПРОВОДНЫЕ НАУШНИКИ', title: 'SOUNDWAVE PRO' },
      { bg: '#1c1917', fg: '#fb923c', sub: 'КРОССОВКИ ДЛЯ СКОРОСТИ', title: 'KROX RUN' },
      { bg: '#0c261c', fg: '#34d399', sub: 'СИНТЕТИЧЕСКОЕ МАСЛО', title: 'TURBO LUBE' },
      { bg: '#2a0e36', fg: '#e879f9', sub: 'ХИТЫ 80-Х И СИНТВЕЙВ', title: 'РАДИО 104.2 FM' },
      { bg: '#082f49', fg: '#22d3ee', sub: 'НОВЫЙ ЭЛЕКТРОКАР', title: 'APEX GT-E' },
      { bg: '#2e1a05', fg: '#fbbf24', sub: 'КЛУБ АВТОМАТОВ ДО УТРА', title: 'PIXEL ARCADE' }
    ];
    const m = msgs[idx % msgs.length];
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const ctx = c.getContext('2d');
    const bgG = ctx.createLinearGradient(0, 0, 512, 192);
    bgG.addColorStop(0, m.bg); bgG.addColorStop(1, '#0b0f1a');
    ctx.fillStyle = bgG; ctx.fillRect(0, 0, 512, 192);
    // Subtle decorative diagonal stripes
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let sx = -40; sx < 560; sx += 56) {
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx + 24, 0); ctx.lineTo(sx - 40, 192); ctx.lineTo(sx - 64, 192); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = m.fg; ctx.lineWidth = 7; ctx.strokeRect(6, 6, 500, 180);

    // Custom vector illustration on the left side of each billboard
    ctx.save();
    ctx.translate(78, 96);
    const k = idx % msgs.length;
    if (k === 0) {
      // VOLT-X ENERGY: glowing lightning bolt & energy aura
      ctx.fillStyle = 'rgba(132,204,22,0.22)'; ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.moveTo(8, -46); ctx.lineTo(-24, 6); ctx.lineTo(-2, 6); ctx.lineTo(-10, 46); ctx.lineTo(26, -8); ctx.lineTo(4, -8); ctx.closePath(); ctx.fill();
    } else if (k === 1) {
      // ПИЦЦА 24: appetizing illustrated pizza slice with pepperoni
      ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.moveTo(-36, -24); ctx.lineTo(42, 0); ctx.lineTo(-36, 36); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-36, -26); ctx.quadraticCurveTo(-48, 6, -36, 38); ctx.stroke();
      ctx.fillStyle = '#dc2626';
      [[-12, -2], [8, 2], [-14, 16]].forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill(); });
    } else if (k === 2) {
      // SOUNDWAVE PRO: neon equalizer bars & arc
      [-28,-14,0,14,28].forEach((bx, bi) => {
        const bh = [26, 52, 68, 44, 30][bi];
        ctx.fillStyle = bi % 2 === 0 ? '#38bdf8' : '#818cf8';
        ctx.fillRect(bx - 4, -bh * 0.5, 8, bh);
      });
    } else if (k === 3) {
      // KROX RUN: dynamic speed chevron & wing
      ctx.fillStyle = '#fb923c';
      [-22, 0, 22].forEach((ox) => {
        ctx.beginPath(); ctx.moveTo(ox - 16, -28); ctx.lineTo(ox + 12, 0); ctx.lineTo(ox - 16, 28); ctx.lineTo(ox - 4, 28); ctx.lineTo(ox + 24, 0); ctx.lineTo(ox - 4, -28); ctx.closePath(); ctx.fill();
      });
    } else if (k === 4) {
      // TURBO LUBE: glowing oil drop & gauge arc
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 4, 38, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke();
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.moveTo(0, -34); ctx.quadraticCurveTo(26, 8, 0, 32); ctx.quadraticCurveTo(-26, 8, 0, -34); ctx.fill();
    } else if (k === 5) {
      // РАДИО 104.2 FM: retro synthwave striped sun
      const sg = ctx.createLinearGradient(0, -40, 0, 40);
      sg.addColorStop(0, '#fde047'); sg.addColorStop(1, '#e879f9');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = m.bg;
      for (let sy = 8; sy < 36; sy += 9) ctx.fillRect(-42, sy, 84, 3.5);
    } else if (k === 6) {
      // APEX GT-E: sleek electric sports coupe silhouette
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.moveTo(-42, 16); ctx.lineTo(-34, -2); ctx.lineTo(-10, -22); ctx.lineTo(24, -20); ctx.lineTo(44, 4); ctx.lineTo(44, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(-24, 18, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(24, 18, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(36, 0, 8, 5);
    } else {
      // PIXEL ARCADE: crisp joystick & star
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-30, 12, 60, 16);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-4, -22, 8, 36);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, -28, 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0'; ctx.font = '700 20px Inter, sans-serif';
    ctx.fillText(m.sub, 146, 70);
    ctx.fillStyle = m.fg; ctx.font = '900 44px Inter, sans-serif';
    ctx.fillText(m.title, 146, 130);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createEnvTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.00, '#0f2557');
    grad.addColorStop(0.28, '#2563eb');
    grad.addColorStop(0.45, '#7dd3fc');
    grad.addColorStop(0.495, '#f8fafc');
    grad.addColorStop(0.515, '#1e293b');
    grad.addColorStop(0.58, '#0f172a');
    grad.addColorStop(1.00, '#050811');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Bright studio-like softbox cloud streaks for crisp car paint & glass reflections
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 82;
      const y = 38 + (i % 3) * 24;
      const g = ctx.createRadialGradient(x, y, 4, x, y, 58);
      g.addColorStop(0, 'rgba(255,255,255,0.68)');
      g.addColorStop(0.5, 'rgba(224,242,254,0.22)');
      g.addColorStop(1, 'rgba(224,242,254,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, 64, 16, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Warm sun hotspot for sharp specular clearcoat glints
    const sg = ctx.createRadialGradient(170, 74, 3, 170, 74, 52);
    sg.addColorStop(0.0, 'rgba(255,252,235,1.0)');
    sg.addColorStop(0.25, 'rgba(255,232,175,0.78)');
    sg.addColorStop(1.0, 'rgba(255,200,120,0.0)');
    ctx.fillStyle = sg; ctx.fillRect(110, 14, 120, 120);
    // Crisp horizon specular strip
    const hg = ctx.createLinearGradient(0, 118, 0, 134);
    hg.addColorStop(0, 'rgba(255,248,225,0)');
    hg.addColorStop(0.45, 'rgba(255,250,235,0.85)');
    hg.addColorStop(0.55, 'rgba(30,41,59,0.92)');
    hg.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, 118, 512, 16);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createLightPoolTexture(color) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, color); g.addColorStop(0.45, color.replace('1)', '0.3)')); g.addColorStop(1, color.replace('1)', '0)'));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function createBeamTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255, 252, 232, 0.62)'); g.addColorStop(0.55, 'rgba(220, 240, 255, 0.22)');
    g.addColorStop(1, 'rgba(200, 230, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(46, 256); ctx.lineTo(82, 256); ctx.lineTo(126, 0); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
    return new THREE.CanvasTexture(c);
  }

  function createCloudTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    [[64, 70, 42], [112, 54, 48], [164, 64, 44], [198, 76, 32]].forEach(([x, y, r]) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.68)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
    return new THREE.CanvasTexture(c);
  }


  function createSpeedSignTexture(num) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.font = '900 48px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 64, 66);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createWarningSignTexture(symbol) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(64, 10); ctx.lineTo(118, 110); ctx.lineTo(10, 110); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 12; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(64, 14); ctx.lineTo(114, 108); ctx.lineTo(14, 108); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#0f172a'; ctx.font = '800 46px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 64, 80);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createChevronTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(54, 0); ctx.lineTo(86, 32); ctx.lineTo(54, 64); ctx.lineTo(24, 64); ctx.lineTo(56, 32);
    ctx.closePath(); ctx.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  function createCrossRoadTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 256);
    // Subtle asphalt grain
    for (let i = 0; i < 2400; i++) {
      const gx = Math.random() * 512, gy = Math.random() * 256;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    // White edge lines
    ctx.fillStyle = '#dce2e8';
    ctx.fillRect(0, 8, 512, 6);
    ctx.fillRect(0, 242, 512, 6);
    // Double yellow center line
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 122, 512, 4);
    ctx.fillRect(0, 130, 512, 4);
    // Dashed lane dividers for 4-lane cross avenue
    ctx.fillStyle = '#e2e8f0';
    for (let x = 16; x < 512; x += 64) {
      ctx.fillRect(x, 64, 34, 4);
      ctx.fillRect(x, 188, 34, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(4, 1); tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createIntersectionBoxTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#23272e'; ctx.fillRect(0, 0, 512, 512);
    // Asphalt grain matching main road
    for (let i = 0; i < 3200; i++) {
      const gx = Math.random() * 512, gy = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    // Subtle yellow criss-cross junction box markings ("do not block box")
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.34)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.beginPath();
    for (let i = -512; i < 1024; i += 64) {
      ctx.moveTo(i, 24); ctx.lineTo(i + 464, 488);
      ctx.moveTo(i, 488); ctx.lineTo(i + 464, 24);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(24, 24, 464, 464); ctx.clip();
    ctx.stroke();
    ctx.restore();
    // Crisp white stop bars on ALL 4 approaches
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(26, 6, 460, 10);
    ctx.fillRect(26, 496, 460, 10);
    ctx.fillRect(6, 26, 10, 460);
    ctx.fillRect(496, 26, 10, 460);
    // Curved corner radius markings
    ctx.strokeStyle = '#dce2e8'; ctx.lineWidth = 6;
    [[0,0,0,Math.PI/2],[512,0,Math.PI/2,Math.PI],[512,512,Math.PI,Math.PI*1.5],[0,512,Math.PI*1.5,Math.PI*2]].forEach(([x,y,a1,a2]) => {
      ctx.beginPath(); ctx.arc(x, y, 22, a1, a2); ctx.stroke();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }


  function createMallSignTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 128);
    g.addColorStop(0, '#0f294a'); g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 44px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ТЦ ГАЛЕРЕЯ', 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function createShopAwningTexture(label, color) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 16, 96);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 32px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function makeFacadeMat(palette, cols, rows) {
    const { diffTex, emisTex, roughTex } = createBuildingFacade(palette, cols, rows);
    const normTex = createFacadeNormalTexture(cols, rows);
    const mat = new THREE.MeshStandardMaterial({
      map: diffTex,
      roughnessMap: roughTex,
      normalMap: normTex,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.92,
      metalness: 0.32,
      envMapIntensity: 1.05,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: emisTex,
      emissiveIntensity: 0.14
    });
    mat.userData.defaultNormalMap = normTex;
    return mat;
  }

  // Shared atmospheric uniforms for Rayleigh/Mie Fresnel reflections on vehicles & glass
  window.CityDrive.atmoUniforms = window.CityDrive.atmoUniforms || {
    uAtmoSunDir: { value: new THREE.Vector3(0.4, 0.55, -0.6).normalize() },
    uAtmoSunCol: { value: new THREE.Color(0xfff1d6) },
    uAtmoSkyCol: { value: new THREE.Color(0x60a5fa) },
    uAtmoStrength: { value: 1.0 },
    uRoadWetness: { value: 0.0 },
    uRoadOffsetZ: { value: 0.0 },
    uSnowAmt: { value: 0.0 },
    uInTunnel: { value: 0.0 },
    uLampOn: { value: 0.0 },
    uUseCubeRefl: { value: 0.0 }
  };

  function attachAtmosphereRim(mat) {
    const au = window.CityDrive.atmoUniforms;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
      shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
      shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
      shader.uniforms.uAtmoStrength = au.uAtmoStrength;
      shader.uniforms.uAtmoStrength = au.uAtmoStrength;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vAtmoWorldPos;
varying vec3 vAtmoWorldNorm;`
      ).replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vAtmoWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vAtmoWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vAtmoWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vAtmoWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uAtmoStrength;
varying vec3 vAtmoWorldPos;
varying vec3 vAtmoWorldNorm;`
      ).replace(
        '#include <dithering_fragment>',
        `vec3 _atmoV = normalize(cameraPosition - vAtmoWorldPos);
        vec3 _atmoN = normalize(vAtmoWorldNorm);
        float _fresnel = pow(1.0 - max(dot(_atmoN, _atmoV), 0.0), 3.2);
        vec3 _refl = reflect(-_atmoV, _atmoN);
        float _rayleigh = clamp(_refl.y * 0.5 + 0.5, 0.0, 1.0);
        float _mie = pow(max(dot(_refl, uAtmoSunDir), 0.0), 10.0);
        vec3 _atmoCol = uAtmoSkyCol * _fresnel * (0.42 + 0.62 * _rayleigh) + uAtmoSunCol * _mie * (_fresnel * 1.15 + 0.18);
        gl_FragColor.rgb += _atmoCol * uAtmoStrength;
        #include <dithering_fragment>`
      );
    };
    mat.customProgramCacheKey = () => 'citydrive-atmo-rim-v1';
    return mat;
  }

  function attachRoadShader(mat) {
    const au = window.CityDrive.atmoUniforms;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
      shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
      shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
      shader.uniforms.uRoadWetness = au.uRoadWetness;
      shader.uniforms.uSnowAmt = au.uSnowAmt;
      shader.uniforms.uRoadOffsetZ = au.uRoadOffsetZ;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vRdWPos;
varying vec3 vRdWNorm;`
      ).replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vRdWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vRdWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vRdWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vRdWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uRoadWetness;
uniform float uRoadOffsetZ;
uniform float uSnowAmt;
varying vec3 vRdWPos;
varying vec3 vRdWNorm;
float _rdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float _rdNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(_rdHash(i), _rdHash(i + vec2(1.0, 0.0)), f.x),
             mix(_rdHash(i + vec2(0.0, 1.0)), _rdHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`
      ).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uSnowAmt > 0.002) {
          float _swx = vRdWPos.x;
          float _swz = vRdWPos.z + uRoadOffsetZ;
          float _snN = _rdNoise(vec2(_swx * 0.28, _swz * 0.11)) * 0.6 + _rdNoise(vec2(_swx * 0.72, _swz * 0.34)) * 0.4;
          // Tires carve dark slushy tracks in the center lanes while shoulders & median build thick snow
          float _laneTr = exp(-pow(abs(abs(_swx) - 2.2) / 0.92, 2.0)) + exp(-pow(abs(abs(_swx) - 6.0) / 0.92, 2.0));
          float _edgeBias = smoothstep(5.5, 10.6, abs(_swx)) * 0.55 + smoothstep(0.95, 0.0, abs(_swx)) * 0.35;
          float _cov = clamp((_snN * 0.75 + _edgeBias - _laneTr * 0.42) * 1.45, 0.0, 1.0);
          float _snowMask = smoothstep(0.0, 1.0, uSnowAmt) * mix(0.28, 0.96, _cov);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.95), _snowMask);
        }`
      ).replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Mudlock-63 asphalt micro-variation: polished tire tracks + damp FBM patches
        float _wx = vRdWPos.x;
        float _wz = vRdWPos.z + uRoadOffsetZ;
        float _patch = _rdNoise(vec2(_wx * 0.22, _wz * 0.06)) * 0.65 + _rdNoise(vec2(_wx * 0.55, _wz * 0.16)) * 0.35;
        float _track = exp(-pow(abs(abs(_wx) - 2.2) / 0.85, 2.0)) + exp(-pow(abs(abs(_wx) - 6.0) / 0.85, 2.0));
        float _dampMask = smoothstep(0.46, 0.78, _patch) * (0.28 + 0.72 * uRoadWetness);
        roughnessFactor = clamp(roughnessFactor - _track * 0.18 - _dampMask * 0.52 - uRoadWetness * 0.22 + uSnowAmt * 0.45, 0.07, 0.96);`
      ).replace(
        '#include <dithering_fragment>',
        `// Wet darkening + crisp grazing Fresnel sky/sun sheen along polished asphalt lanes
        vec3 _rdV = normalize(cameraPosition - vRdWPos);
        vec3 _rdN = normalize(vRdWNorm);
        float _rdFres = pow(1.0 - max(dot(_rdN, _rdV), 0.0), 3.6);
        vec3 _rdRefl = reflect(-_rdV, _rdN);
        float _rdSun = pow(max(dot(_rdRefl, normalize(uAtmoSunDir)), 0.0), 22.0);
        float _rdWx = vRdWPos.x;
        float _rdWz = vRdWPos.z + uRoadOffsetZ;
        float _rdP = smoothstep(0.48, 0.80, _rdNoise(vec2(_rdWx * 0.22, _rdWz * 0.06)));
        float _rdTr = clamp(exp(-pow(abs(abs(_rdWx) - 2.2) / 0.9, 2.0)) + exp(-pow(abs(abs(_rdWx) - 6.0) / 0.9, 2.0)), 0.0, 1.0);
        float _wetAmt = max(uRoadWetness * 0.92, _rdP * 0.22);
        gl_FragColor.rgb *= (1.0 - _wetAmt * 0.30);
        float _sheen = _rdFres * (0.14 + _rdTr * 0.18 + _wetAmt * 0.36);
        gl_FragColor.rgb += (uAtmoSkyCol * _sheen * 0.55 + uAtmoSunCol * _rdSun * (0.12 + _rdTr * 0.18 + _wetAmt * 0.45));
        #include <dithering_fragment>`
      );
    };
    mat.customProgramCacheKey = () => 'citydrive-mudlock-road-v2';
    return mat;
  }

  function attachClearcoatHorizon(mat) {
    const au = window.CityDrive.atmoUniforms;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
      shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
      shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
      shader.uniforms.uAtmoStrength = au.uAtmoStrength;
      shader.uniforms.uRoadWetness = au.uRoadWetness;
      shader.uniforms.uRoadOffsetZ = au.uRoadOffsetZ;
      shader.uniforms.uInTunnel = au.uInTunnel;
      shader.uniforms.uLampOn = au.uLampOn;
      shader.uniforms.uUseCubeRefl = au.uUseCubeRefl;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vCcWPos;
varying vec3 vCcWNorm;`
      ).replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vCcWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vCcWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vCcWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vCcWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uAtmoStrength;
uniform float uRoadWetness;
uniform float uRoadOffsetZ;
uniform float uInTunnel;
uniform float uLampOn;
uniform float uUseCubeRefl;
varying vec3 vCcWPos;
varying vec3 vCcWNorm;`
      ).replace(
        '#include <dithering_fragment>',
        `// Glossy dual-lobe automotive clearcoat + live scrolling overhead lamp/tunnel bar reflections!
        vec3 _ccV = normalize(cameraPosition - vCcWPos);
        vec3 _ccN = normalize(vCcWNorm);
        float _ccNdotV = max(dot(_ccN, _ccV), 0.0);
        float _ccF = 0.06 + 0.94 * pow(1.0 - _ccNdotV, 3.2);
        vec3 _ccR = reflect(-_ccV, _ccN);

        // 1) Daylight sky, sharp horizon band & crisp sun specular glint (gated by uAtmoStrength)
        float _ccHoriz = exp(-pow((_ccR.y - 0.05) / 0.10, 2.0));
        float _ccSky = smoothstep(-0.02, 0.48, _ccR.y);
        float _ccSunTight = pow(max(dot(_ccR, normalize(uAtmoSunDir)), 0.0), 110.0);
        float _ccSunWide  = pow(max(dot(_ccR, normalize(uAtmoSunDir)), 0.0), 18.0);
        vec3 _ccEnv = mix(vec3(0.03, 0.05, 0.09), uAtmoSkyCol * 1.45, _ccSky);
        _ccEnv += mix(uAtmoSkyCol, vec3(1.0, 0.97, 0.90), 0.65) * _ccHoriz * 0.95;
        vec3 _dayCoat = (_ccEnv * _ccF * 0.68 + uAtmoSunCol * (_ccSunTight * 1.8 + _ccSunWide * 0.32)) * clamp(uAtmoStrength, 0.0, 1.0);

        // 2) Live rolling overhead Tunnel ceiling lamp bars (14m pitch) stretching over the glossy hood & roof!
        float _upRefl = smoothstep(0.05, 0.75, _ccR.y);
        float _zPhaseTun = fract(vCcWPos.z / 14.0 + 0.5) - 0.5;
        float _tunBar = exp(-pow(_zPhaseTun * 4.8, 2.0));
        float _tunLane = smoothstep(0.75, 0.1, abs(fract((_ccR.x + 0.5) * 1.2) - 0.5));
        vec3 _tunCoat = vec3(1.0, 0.76, 0.42) * _tunBar * _upRefl * (0.55 + 0.85 * _ccF) * (0.65 + 0.55 * _tunLane) * uInTunnel;

        // 3) Night / Rain city streetlight ribbons gliding over curved paint
        float _zPhaseCity = fract(vCcWPos.z / 20.0 + 0.5) - 0.5;
        float _cityBar = exp(-pow(_zPhaseCity * 4.2, 2.0));
        vec3 _cityCoat = vec3(1.0, 0.82, 0.52) * _cityBar * _upRefl * (0.45 + 0.75 * _ccF) * uLampOn * (1.0 - uInTunnel) * 0.68;

        // 4) Extra crisp wet clearcoat sheen in rain
        float _wetSheen = uRoadWetness * _ccF * 0.28 * clamp(uAtmoStrength + uLampOn + uInTunnel, 0.0, 1.0);
        float _fakeScale = mix(1.0, 0.22, clamp(uUseCubeRefl, 0.0, 1.0));
        gl_FragColor.rgb += (_dayCoat * _fakeScale + _tunCoat * _fakeScale + _cityCoat * _fakeScale + vec3(0.78, 0.88, 1.0) * _wetSheen);
        #include <dithering_fragment>`
      );
    };
    mat.customProgramCacheKey = () => 'citydrive-mudlock-clearcoat-v4';
    return mat;
  }

  // Weathered granite/concrete curb block texture (expansion joints, aggregate grain, edge wear, grime base)
  function createCurbTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    const baseG = ctx.createLinearGradient(0, 0, 0, 128);
    baseG.addColorStop(0.0, '#b9c1cc'); // slightly sun-bleached upper bevel
    baseG.addColorStop(0.18, '#9ea7b4');
    baseG.addColorStop(0.75, '#868f9c');
    baseG.addColorStop(1.0, '#5a626d'); // road grime / tire dust along gutter base
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 0, 512, 128);

    // Individual granite curb block tone variation + vertical mortar joints
    const blocks = 4;
    const bw = 512 / blocks;
    for (let bi = 0; bi < blocks; bi++) {
      const bx = bi * bw;
      const shade = (Math.random() - 0.5) * 18;
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(15,20,28,${-shade / 255})`;
      ctx.fillRect(bx + 2, 0, bw - 4, 128);
      // Dark recessed expansion joint
      ctx.fillStyle = 'rgba(28,33,40,0.72)';
      ctx.fillRect(bx, 0, 3, 128);
      ctx.fillStyle = 'rgba(235,240,248,0.28)';
      ctx.fillRect(bx + 3, 0, 2, 128);
    }

    // Fine concrete / granite mineral speckle & pores
    for (let i = 0; i < 3600; i++) {
      const x = Math.random() * 512, y = Math.random() * 128;
      const sz = Math.random() > 0.85 ? 2 : 1;
      const bright = Math.random() > 0.5;
      ctx.fillStyle = bright ? 'rgba(240,245,252,0.16)' : 'rgba(30,36,44,0.20)';
      ctx.fillRect(x, y, sz, sz);
    }

    // Subtle rain streak drips & tire scuffs near lower gutter
    for (let i = 0; i < 38; i++) {
      const x = Math.random() * 512;
      const w = 3 + Math.random() * 8;
      const h = 18 + Math.random() * 54;
      ctx.fillStyle = 'rgba(26,30,36,0.14)';
      ctx.fillRect(x, 128 - h, w, h);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    tex.anisotropy = 4;
    return tex;
  }

  function createCurbNormalTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, 512, 128);
    const blocks = 4;
    const bw = 512 / blocks;
    for (let bi = 0; bi < blocks; bi++) {
      const bx = bi * bw;
      // Normal slope at vertical slab joint
      ctx.fillStyle = '#3880ff'; ctx.fillRect(bx, 0, 2, 128);
      ctx.fillStyle = '#c880ff'; ctx.fillRect(bx + 2, 0, 2, 128);
    }
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 512, y = Math.random() * 128;
      const nx = 112 + Math.floor(Math.random() * 32);
      const ny = 112 + Math.floor(Math.random() * 32);
      ctx.fillStyle = `rgb(${nx},${ny},250)`;
      ctx.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 1);
    return tex;
  }

  // Weather-reactive shader for concrete curbs & sidewalks (wet darkening/sheen in rain, snow cap on top!)
  function attachCurbWeatherShader(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRoadWetness = window.CityDrive.atmoUniforms.uRoadWetness;
      shader.uniforms.uSnowAmt = window.CityDrive.atmoUniforms.uSnowAmt;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
varying vec3 vCurbWN;
varying vec3 vCurbWP;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vCurbWN = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vCurbWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif

vCurbWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vCurbWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif
`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uRoadWetness;
uniform float uSnowAmt;
varying vec3 vCurbWN;
varying vec3 vCurbWP;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Subtle world-space tonal break so curbs never look like flat repeating plastic
          float cwN = fract(sin(dot(floor(vCurbWP.xz * 0.45), vec2(12.9898, 78.233))) * 43758.5453);
          diffuseColor.rgb *= (0.93 + 0.14 * cwN);
          // Rain: darken porous stone & concrete realistically
          diffuseColor.rgb *= mix(1.0, 0.50, uRoadWetness);
          // Snow: blanket upward-facing curb tops & sidewalks with patchy snow
          float upFace = smoothstep(0.45, 0.85, vCurbWN.y);
          float sPatch = smoothstep(0.18, 0.78, fract(sin(dot(vCurbWP.xz * 0.35, vec2(41.1, 17.7))) * 14375.8));
          float snowMask = uSnowAmt * upFace * (0.68 + 0.32 * sPatch);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), snowMask);
          // Slight frost dust along vertical upper lip
          float frostEdge = uSnowAmt * smoothstep(0.0, 0.45, vCurbWN.y) * 0.25;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.95), frostEdge);
        `)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float upR = smoothstep(0.45, 0.85, vCurbWN.y);
          // Wet stone gleams in rain (especially horizontal top)
          roughnessFactor = mix(roughnessFactor, mix(0.28, 0.12, upR), uRoadWetness);
          // Snow is matte powdery diffuse
          roughnessFactor = mix(roughnessFactor, 0.92, uSnowAmt * upR);
        `);
    };
    mat.customProgramCacheKey = () => 'curbWeatherV1';
    return mat;
  }

  function attachMountainShader(mat, isSoil) {
    const au = window.CityDrive.atmoUniforms;
    mat.onBeforeCompile = shader => {
      shader.uniforms.uRoadWetness = au.uRoadWetness;
      shader.uniforms.uSnowAmt = au.uSnowAmt;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
varying vec3 vMtWPos;
varying vec3 vMtWNorm;
varying float vMtLocalY;`
      ).replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vMtLocalY = transformed.y;
vMtWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vMtWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vMtWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vMtWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform float uRoadWetness;
uniform float uSnowAmt;
varying vec3 vMtWPos;
varying vec3 vMtWNorm;
varying float vMtLocalY;
float _mtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float _mtNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(_mtHash(i), _mtHash(i + vec2(1.0, 0.0)), f.x),
             mix(_mtHash(i + vec2(0.0, 1.0)), _mtHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`
      ).replace(
        '#include <color_fragment>',
        isSoil ? `#include <color_fragment>
        vec3 _sN = normalize(vMtWNorm);
        float _sUp = clamp(_sN.y, 0.0, 1.0);
        float _sn1 = _mtNoise(vMtWPos.xz * 0.28);
        vec3 _soilBase = mix(vec3(0.26, 0.20, 0.14), vec3(0.36, 0.29, 0.21), _sn1);
        float _sWet = uRoadWetness * (1.0 - uSnowAmt * 0.8);
        _soilBase *= (1.0 - _sWet * 0.42); // dark rich wet mud/earth during rain!
        float _sSnow = clamp(uSnowAmt * smoothstep(0.15, 0.55, _sUp + (_sn1 - 0.5) * 0.2), 0.0, 1.0);
        diffuseColor.rgb = mix(_soilBase, vec3(0.88, 0.92, 0.97), _sSnow * 0.92);`
        : `#include <color_fragment>
        vec3 _mN = normalize(vMtWNorm);
        float _up = clamp(_mN.y, 0.0, 1.0);
        float _n1 = _mtNoise(vMtWPos.xz * 0.16);
        float _n2 = _mtNoise(vMtWPos.xz * 0.48 + vec2(4.1, 7.3));
        float _strata = 0.5 + 0.5 * sin(vMtWPos.y * 0.72 + _n1 * 4.0);
        vec3 _cliffDark = vec3(0.22, 0.26, 0.31);
        vec3 _cliffWarm = vec3(0.41, 0.38, 0.34);
        vec3 _rockCol = mix(_cliffDark, _cliffWarm, _strata * 0.5 + _n2 * 0.35);
        float _mossMask = smoothstep(0.50, 0.84, _up) * smoothstep(1.2, -0.2, vMtLocalY);
        vec3 _mossCol = mix(vec3(0.17, 0.27, 0.14), vec3(0.28, 0.36, 0.16), _n2);
        float _wxSnow = clamp(uSnowAmt * smoothstep(0.18, 0.65, _up + (_n2 - 0.5) * 0.22), 0.0, 1.0);
        vec3 _finalMt = mix(diffuseColor.rgb * 0.90, _rockCol, 0.60);
        _finalMt = mix(_finalMt, _mossCol, _mossMask * 0.55);
        _finalMt = mix(_finalMt, vec3(0.90, 0.94, 0.99), _wxSnow * 0.90);
        // Dark wet stone during rain!
        _finalMt *= (1.0 - uRoadWetness * (1.0 - _wxSnow * 0.85) * 0.36);
        diffuseColor.rgb = _finalMt;`
      ).replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - uRoadWetness * 0.40, 0.24, 0.95);`
      );
    };
    mat.customProgramCacheKey = () => isSoil ? 'citydrive-mudlock-soil-v1' : 'citydrive-mudlock-mountain-v2';
    return mat;
  }

  // Crisp, narrow, sharp-tipped conifer bough texture (reads unmistakably as spruce/pine, NOT broadleaf!)
  function createPineBranchTex(baseRgb, tipRgb) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const shadowCol = `rgb(${Math.max(4, Math.round(baseRgb[0] * 0.50))},${Math.max(9, Math.round(baseRgb[1] * 0.54))},${Math.max(6, Math.round(baseRgb[2] * 0.54))})`;
    ctx.lineCap = 'round';

    // Narrow arrow-tapered conifer bough silhouette
    for (let i = 0; i < 16; i++) {
      const t = i / 15; // 0=base, 1=sharp tip
      const by = 240 - t * 214;
      const span = (1.0 - t * 0.84) * 86; // noticeably narrower than before!
      [-1, 1].forEach(side => {
        const tx2 = 128 + side * span * (0.85 + Math.random() * 0.20);
        const ty2 = by - (10 + Math.random() * 10) * (1.0 - t * 0.3);
        ctx.strokeStyle = shadowCol;
        ctx.lineWidth = Math.max(5, 13 * (1.0 - t * 0.55));
        ctx.beginPath(); ctx.moveTo(128, by); ctx.lineTo(tx2, ty2); ctx.stroke();
      });
    }

    // Clearly visible central woody spine
    ctx.strokeStyle = '#3a2415';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(128, 252); ctx.lineTo(128, 26); ctx.stroke();

    // Fine radiating spruce/pine needles
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const by = 240 - t * 214;
      const span = (1.0 - t * 0.84) * 88;
      [-1, 1].forEach(side => {
        const tx2 = 128 + side * span * (0.85 + Math.random() * 0.22);
        const ty2 = by - (10 + Math.random() * 10) * (1.0 - t * 0.3);
        ctx.strokeStyle = '#4a2e1c';
        ctx.lineWidth = Math.max(2, 4.5 * (1 - t * 0.6));
        ctx.beginPath(); ctx.moveTo(128, by); ctx.lineTo(tx2, ty2); ctx.stroke();

        const steps = Math.max(6, Math.floor((1.0 - t * 0.55) * 16));
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const nx = 128 + (tx2 - 128) * u;
          const ny = by + (ty2 - by) * u;
          const nLen = (11 + Math.random() * 9) * (1.0 - t * 0.45);
          for (let ns = -1; ns <= 1; ns += 2) {
            const ang = Math.atan2(ty2 - by, tx2 - 128) + ns * (0.52 + Math.random() * 0.42);
            const bright = Math.min(1, 0.14 + u * 0.56 + t * 0.30);
            const r = Math.round(baseRgb[0] + (tipRgb[0] - baseRgb[0]) * bright);
            const g = Math.round(baseRgb[1] + (tipRgb[1] - baseRgb[1]) * bright);
            const b = Math.round(baseRgb[2] + (tipRgb[2] - baseRgb[2]) * bright);
            ctx.strokeStyle = `rgb(${r},${g},${b})`;
            ctx.lineWidth = 3.2 + (1 - t) * 1.2;
            ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + Math.cos(ang) * nLen, ny + Math.sin(ang) * nLen); ctx.stroke();
          }
        }
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Crisp full-tree conifer sprite texture for fast Mid/Deep Forest rows (4 tris per tree!)
  // species: 'spruce' (ель), 'fir' (пихта), 'pine' (сосна)
  function createConiferSpriteTex(species) {
    const W = 256, H = 384;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.5;
    ctx.lineCap = 'round';

    const drawNeedleFan = (x0, y0, x1, y1, darkRgb, midRgb, lightRgb, width) => {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      // Dark under-bough shadow
      ctx.strokeStyle = `rgb(${darkRgb[0]},${darkRgb[1]},${darkRgb[2]})`;
      ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x0, y0 + 2); ctx.lineTo(x1, y1 + 3); ctx.stroke();
      // Woody branch spine peeking inside
      ctx.strokeStyle = '#3d281a';
      ctx.lineWidth = Math.max(2, width * 0.25);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + dx * 0.82, y0 + dy * 0.82); ctx.stroke();
      // Fine serrated drooping needles
      const steps = Math.max(5, Math.floor(len / 5));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const px = x0 + dx * u;
        const py = y0 + dy * u;
        const nLen = (11 + Math.random() * 10) * (1.0 - u * 0.35);
        for (let s = -1; s <= 1; s += 2) {
          const na = ang + s * (0.58 + Math.random() * 0.45) + (s === 1 ? 0.18 : 0);
          const col = u > 0.65 ? lightRgb : (u > 0.28 ? midRgb : darkRgb);
          ctx.strokeStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
          ctx.lineWidth = 3.2 + (1 - u) * 1.4;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(na) * nLen, py + Math.sin(na) * nLen); ctx.stroke();
        }
      }
    };

    if (species === 'pine') {
      // SCOTS PINE (СОСНА): bare warm reddish-brown trunk + gnarled upper limbs + flat pine needle pads
      const tg = ctx.createLinearGradient(0, 48, 0, H);
      tg.addColorStop(0.0, '#965630');
      tg.addColorStop(0.55, '#6d4026');
      tg.addColorStop(1.0, '#3a271b');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(cx - 5, 76); ctx.lineTo(cx + 5, 76);
      ctx.lineTo(cx + 13, H); ctx.lineTo(cx - 13, H);
      ctx.closePath(); ctx.fill();

      // Sturdy angled wooden limbs in upper 42%
      const limbs = [
        { y: 178, side: -1, dx: -72, dy: -22 },
        { y: 162, side:  1, dx:  76, dy: -26 },
        { y: 132, side: -1, dx: -64, dy: -32 },
        { y: 118, side:  1, dx:  58, dy: -28 },
        { y:  88, side: -1, dx: -44, dy: -24 },
        { y:  84, side:  1, dx:  46, dy: -24 },
        { y:  62, side:  0, dx:   0, dy: -34 }
      ];
      limbs.forEach(l => {
        ctx.strokeStyle = '#6c3e24';
        ctx.lineWidth = l.side === 0 ? 7 : 8;
        ctx.beginPath(); ctx.moveTo(cx, l.y); ctx.lineTo(cx + l.dx, l.y + l.dy); ctx.stroke();
      });
      // Layered dark pine needle crowns on each limb
      limbs.forEach(l => {
        const lx = cx + l.dx, ly = l.y + l.dy;
        const padW = l.side === 0 ? 48 : (36 + Math.random() * 14);
        drawNeedleFan(lx - padW, ly + 8, lx + padW, ly + 6, [12, 30, 16], [28, 62, 28], [56, 98, 42], 14);
        drawNeedleFan(lx - padW * 0.72, ly - 4, lx + padW * 0.72, ly - 6, [16, 38, 18], [34, 74, 32], [68, 114, 48], 11);
      });
    } else {
      // NORWAY SPRUCE (ЕЛЬ) OR SILVER FIR (ПИХТА)
      const isFir = species === 'fir';
      const darkRgb  = isFir ? [10, 34, 32] : [10, 28, 16];
      const midRgb   = isFir ? [22, 66, 60] : [22, 58, 28];
      const lightRgb = isFir ? [46, 108, 94] : [48, 96, 46];

      // Straight tapered dark trunk
      ctx.fillStyle = '#332217';
      ctx.beginPath();
      ctx.moveTo(cx - 2, 16); ctx.lineTo(cx + 2, 16);
      ctx.lineTo(cx + 12, H); ctx.lineTo(cx - 12, H);
      ctx.closePath(); ctx.fill();

      // 11-12 crisp downward-drooping conifer whorls (classic sharp triangular silhouette!)
      const tiers = isFir ? 11 : 12;
      const topY = 22;
      const botY = isFir ? 350 : 340;
      for (let t = 0; t < tiers; t++) {
        const tf = t / (tiers - 1); // 0=top spire, 1=lowest wide skirt
        const y = topY + tf * (botY - topY);
        const halfW = 10 + Math.pow(tf, 0.92) * (isFir ? 104 : 96);
        const droop = isFir ? (12 + tf * 18) : (16 + tf * 28);
        const bW = 8 + tf * 10;

        // Left & right drooping boughs
        drawNeedleFan(cx, y, cx - halfW * (0.90 + Math.random() * 0.16), y + droop, darkRgb, midRgb, lightRgb, bW);
        drawNeedleFan(cx, y, cx + halfW * (0.90 + Math.random() * 0.16), y + droop, darkRgb, midRgb, lightRgb, bW);
        // Inner center bough filler for depth
        drawNeedleFan(cx - halfW * 0.28, y + droop * 0.35, cx + halfW * 0.28, y + droop * 0.35, darkRgb, midRgb, lightRgb, bW * 0.85);
      }
      // Sharp needle leader apex
      drawNeedleFan(cx, 38, cx, 8, darkRgb, midRgb, lightRgb, 7);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

    // Warm reddish-brown Scots pine bark texture (distinctive upper & mid trunk color!)
  function createPineTrunkRedTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#9c5b34'); // upper warm cinnamon pine bark
    grad.addColorStop(0.45, '#7e4829');
    grad.addColorStop(0.78, '#4e3526');
    grad.addColorStop(1.0, '#36261d'); // darker rough lower bark
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 190; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 256;
      const h = 14 + Math.random() * 44;
      const w = 2 + Math.random() * 5;
      ctx.fillStyle = y > 170 ? 'rgba(30,20,14,0.42)' : (Math.random() > 0.4 ? 'rgba(182,110,64,0.28)' : 'rgba(54,28,16,0.34)');
      ctx.fillRect(x, y, w, h);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Dense alpha-cutout understory fern / low evergreen shrub texture
  function createForestUnderstoryTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 192);
    // Dark base mound so shrubs feel grounded
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI + (i / 15) * Math.PI;
      const len = 85 + Math.random() * 78;
      const bx = 128 + (Math.random() - 0.5) * 44;
      const by = 188;
      const ex = bx + Math.cos(ang) * len;
      const ey = by + Math.sin(ang) * len * 0.92;
      const dark = i % 2 === 0;
      ctx.strokeStyle = dark ? '#1a381d' : '#265026';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
      for (let k = 1; k <= 10; k++) {
        const u = k / 10;
        const px = bx + (ex - bx) * u;
        const py = by + (ey - by) * u;
        const fLen = (16 + Math.random() * 14) * (1.1 - u * 0.55);
        for (let s = -1; s <= 1; s += 2) {
          const fa = ang + s * 0.95;
          const bright = 0.25 + u * 0.65;
          ctx.strokeStyle = `rgb(${Math.round(18 + bright * 34)},${Math.round(48 + bright * 68)},${Math.round(22 + bright * 22)})`;
          ctx.lineWidth = 4.2;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(fa) * fLen, py + Math.sin(fa) * fLen); ctx.stroke();
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Continuous jagged distant conifer treeline wall (seals sky gaps deep behind the forest!)
  function createTreelineWallTex() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 192);
    // Solid shadowed pine-forest base
    const baseG = ctx.createLinearGradient(0, 96, 0, 192);
    baseG.addColorStop(0, '#0e2416');
    baseG.addColorStop(1, '#08150d');
    ctx.fillStyle = baseG;
    ctx.fillRect(0, 108, 512, 84);
    // Overlapping jagged conifer silhouettes across the full width (seamlessly tileable!)
    for (let i = 0; i < 28; i++) {
      const cx = (i / 28) * 512 + (Math.random() - 0.5) * 14;
      const topY = 14 + Math.random() * 68;
      const w = 18 + Math.random() * 24;
      const shade = Math.random();
      ctx.fillStyle = shade > 0.6 ? '#14331f' : (shade > 0.3 ? '#102918' : '#0b1e12');
      const tiers = 5 + Math.floor(Math.random() * 3);
      for (let t = 0; t < tiers; t++) {
        const tf = t / tiers;
        const ty = topY + tf * (150 - topY);
        const tw = w * (0.28 + tf * 0.92);
        const th = 22 + tf * 20;
        [-512, 0, 512].forEach(ox => {
          ctx.beginPath();
          ctx.moveTo(cx + ox, ty);
          ctx.lineTo(cx + ox - tw, ty + th);
          ctx.lineTo(cx + ox + tw, ty + th);
          ctx.closePath();
          ctx.fill();
        });
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

    // High-detail alpha-cutout broadleaf twig cluster texture (oak/birch/maple canopy cards!)
  function createLeafClusterTex(darkRgb, midRgb, lightRgb) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    // Delicate inner twigs
    ctx.strokeStyle = '#3b2b1e';
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.5 + (i - 2.5) * 0.42;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(128, 224);
      ctx.lineTo(128 + Math.cos(ang) * 92, 190 + Math.sin(ang) * 105);
      ctx.stroke();
    }

    // 95 overlapping individual leaves with natural gaps & sunlit outer rims
    for (let i = 0; i < 95; i++) {
      const rRad = Math.pow(Math.random(), 0.65) * 96;
      const rAng = Math.random() * Math.PI * 2;
      const lx = 128 + Math.cos(rAng) * rRad * 1.04;
      const ly = 124 + Math.sin(rAng) * rRad * 0.92;
      const lw = 11 + Math.random() * 11;
      const lh = lw * (1.25 + Math.random() * 0.45);
      const rot = Math.random() * Math.PI * 2;

      const lit = Math.max(0, Math.min(1, (1.0 - ly / 240) * 0.65 + (rRad / 96) * 0.35 + (Math.random() - 0.5) * 0.25));
      const cA = lit < 0.5 ? darkRgb : midRgb;
      const cB = lit < 0.5 ? midRgb : lightRgb;
      const f = lit < 0.5 ? lit * 2 : (lit - 0.5) * 2;
      const cr = Math.round(cA[0] + (cB[0] - cA[0]) * f);
      const cg = Math.round(cA[1] + (cB[1] - cA[1]) * f);
      const cb = Math.round(cA[2] + (cB[2] - cA[2]) * f);

      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath();
      ctx.moveTo(0, -lh * 0.5);
      ctx.quadraticCurveTo(lw * 0.72, 0, 0, lh * 0.5);
      ctx.quadraticCurveTo(-lw * 0.72, 0, 0, -lh * 0.5);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createBirchBarkTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e6e2d8'; ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 60; i++) {
      const y = Math.random() * 256;
      const w = 14 + Math.random() * 44;
      const h = 2 + Math.random() * 4;
      ctx.fillStyle = Math.random() > 0.3 ? 'rgba(42,38,34,0.82)' : 'rgba(92,86,78,0.55)';
      ctx.fillRect(Math.random() * 128, y, w, h);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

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

  window.CityDrive.textures = {
    attachClearcoatHorizon,
    attachRoadShader, attachMountainShader, createEnvTexture, createAllShared, attachAtmosphereRim };
})();
