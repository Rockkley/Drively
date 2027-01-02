import { THREE } from '../engine/three.js';
import { terrain } from '../world/terrain.js';

// Soft radial Canvas2D smoke puff texture (same smooth falloff principle as neon glows)
function createSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(218, 224, 234, 0.72)');
  g.addColorStop(0.32, 'rgba(176, 186, 200, 0.44)');
  g.addColorStop(0.68, 'rgba(128, 138, 152, 0.16)');
  g.addColorStop(1.0, 'rgba(90, 98, 110, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Soft dark rubber tire-skid mark texture (feathered edges for crisp asphalt look)
function createTireMarkTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const ctx = c.getContext('2d');
  const gx = ctx.createLinearGradient(0, 0, 64, 0);
  gx.addColorStop(0.0, 'rgba(8, 10, 14, 0.0)');
  gx.addColorStop(0.18, 'rgba(8, 10, 14, 0.85)');
  gx.addColorStop(0.42, 'rgba(10, 12, 16, 0.65)');
  gx.addColorStop(0.58, 'rgba(10, 12, 16, 0.65)');
  gx.addColorStop(0.82, 'rgba(8, 10, 14, 0.85)');
  gx.addColorStop(1.0, 'rgba(8, 10, 14, 0.0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// Zero-allocation pooled particle & tire-mark manager
function createParticleSystem(scene) {
  const sparkPool = [];
  const sprayPool = [];
  const exhaustPool = [];
  const markPool = [];

  const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.28);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const smokeTex = createSmokeTexture();
  const markTex = createTireMarkTexture();

  const sprayMat = new THREE.SpriteMaterial({
    map: smokeTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  });

  const markGeo = new THREE.PlaneGeometry(0.46, 1.55);
  markGeo.rotateX(-Math.PI / 2);

  function initMeshPool(pool, count, geo, mat) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      pool.push({ mesh: m, active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, grav: 0 });
    }
  }

  initMeshPool(sparkPool, 36, sparkGeo, sparkMat);

  // Pooled soft sprites for wheel spray
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Sprite(sprayMat);
    m.visible = false;
    scene.add(m);
    sprayPool.push({ mesh: m, active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, grav: 0, baseScale: 0.7 });
  }

  // Pooled soft volumetric exhaust smoke sprites (per-sprite material for silky opacity fade)
  for (let i = 0; i < 32; i++) {
    const em = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xb6c2d1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const m = new THREE.Sprite(em);
    m.visible = false;
    scene.add(m);
    exhaustPool.push({ mesh: m, mat: em, active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, grav: 0, baseScale: 0.42, maxAlpha: 0.42 });
  }

  // Pooled tire skid marks (polygonOffset + roadCurveX so ALWAYS crisp & visible on asphalt!)
  const MARKS = 72;
  const markAlpha = new THREE.InstancedBufferAttribute(new Float32Array(MARKS), 1);
  markAlpha.setUsage(THREE.DynamicDrawUsage);
  markGeo.setAttribute('aAlpha', markAlpha);
  const markMat = new THREE.MeshBasicMaterial({
    map: markTex, color: 0x05070a, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
  });
  markMat.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float aAlpha;\nvarying float vAlpha;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlpha = aAlpha;');
    shader.fragmentShader = 'varying float vAlpha;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vAlpha;');
  };
  const marks = new THREE.InstancedMesh(markGeo, markMat, MARKS);
  marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  marks.frustumCulled = false;
  marks.renderOrder = 2;
  const markDummy = new THREE.Object3D();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MARKS; i++) {
    marks.setMatrixAt(i, hidden);
    markPool.push({ active: false, life: 0, maxLife: 1 });
  }
  scene.add(marks);

  function hideMark(i) {
    markPool[i].active = false;
    marks.setMatrixAt(i, hidden);
    marks.instanceMatrix.needsUpdate = true;
  }

  let sparkIdx = 0, sprayIdx = 0, exhaustIdx = 0, markIdx = 0;

  function spawnSparks(x, y, z, count = 6) {
    const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
    for (let i = 0; i < count; i++) {
      const p = sparkPool[sparkIdx];
      sparkIdx = (sparkIdx + 1) % sparkPool.length;
      p.active = true;
      p.life = 0.32 + Math.random() * 0.22;
      p.maxLife = p.life;
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = 3 + Math.random() * 7;
      p.vz = (Math.random() - 0.5) * 12;
      p.grav = 22;
      p.mesh.position.set(cx + x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
    }
  }

  function spawnWheelSpray(x, y, z, wet) {
    const p = sprayPool[sprayIdx];
    sprayIdx = (sprayIdx + 1) % sprayPool.length;
    const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
    p.active = true;
    p.life = wet ? 0.38 : 0.30;
    p.maxLife = p.life;
    p.vx = (Math.random() - 0.5) * 2.2;
    p.vy = 0.7 + Math.random() * (wet ? 1.9 : 1.1);
    p.vz = 3.5 + Math.random() * 3.0;
    p.grav = 1.2;
    p.baseScale = wet ? 0.85 : 0.65;
    p.mesh.position.set(cx + x + (Math.random() - 0.5) * 0.25, y + 0.22, z + 1.5);
    p.mesh.scale.setScalar(p.baseScale);
    p.mesh.visible = true;
  }

  function spawnExhaust(x, y, z) {
    const p = exhaustPool[exhaustIdx];
    exhaustIdx = (exhaustIdx + 1) % exhaustPool.length;
    const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
    p.active = true;
    p.life = 0.62 + Math.random() * 0.18;
    p.maxLife = p.life;
    p.vx = (Math.random() - 0.5) * 0.9;
    p.vy = 0.35 + Math.random() * 0.45;
    p.vz = 2.6 + Math.random() * 2.2;
    p.grav = -0.85;
    p.baseScale = 0.34 + Math.random() * 0.16;
    p.maxAlpha = 0.30 + Math.random() * 0.12;
    p.mesh.position.set(cx + x + (Math.random() - 0.5) * 0.08, y, z);
    p.mesh.scale.setScalar(p.baseScale);
    p.mat.opacity = p.maxAlpha;
    p.mesh.visible = true;
  }

  function spawnTireMark(x, z, yaw) {
    const i = markIdx;
    const p = markPool[i];
    markIdx = (markIdx + 1) % markPool.length;
    p.active = true;
    p.life = 4.2;
    p.maxLife = 4.2;
    const y = terrain.getRoadHeight(z);
    const slope = terrain.getRoadSlope(z);
    const cx = terrain.getRoadCurveX ? terrain.getRoadCurveX(z) : 0;
    markDummy.position.set(cx + x, y + 0.085, z);
    markDummy.rotation.set(Math.atan(slope), yaw, 0);
    markDummy.updateMatrix();
    marks.setMatrixAt(i, markDummy.matrix);
    marks.instanceMatrix.needsUpdate = true;
    markAlpha.setX(i, 0.68);
    markAlpha.needsUpdate = true;
  }

  function update(dt) {
    for (let i = 0; i < sparkPool.length; i++) {
      const p = sparkPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.mesh.visible = false; continue; }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= p.grav * dt;
      const gy = terrain.getRoadHeight(p.mesh.position.z);
      if (p.mesh.position.y < gy + 0.05) { p.mesh.position.y = gy + 0.05; p.vy *= -0.3; }
      p.mesh.scale.setScalar(Math.max(0.05, (p.life / p.maxLife) * 1.15));
    }

    for (let i = 0; i < sprayPool.length; i++) {
      const p = sprayPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.mesh.visible = false; continue; }
      const t = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= p.grav * dt;
      p.mesh.scale.setScalar(p.baseScale * (1 + t * 1.45));
    }

    for (let i = 0; i < exhaustPool.length; i++) {
      const p = exhaustPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.mesh.visible = false; continue; }
      const t = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= p.grav * dt;
      // Softly expands like real smoke and fades cleanly
      const s = p.baseScale * (1 + t * 3.1);
      p.mesh.scale.setScalar(s);
      const fade = t < 0.15 ? (t / 0.15) : Math.pow(1 - (t - 0.15) / 0.85, 1.4);
      p.mat.opacity = p.maxAlpha * Math.max(0, fade);
    }

    for (let i = 0; i < markPool.length; i++) {
      const p = markPool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { hideMark(i); continue; }
      const lr = p.life / p.maxLife;
      markAlpha.setX(i, lr < 0.4 ? (0.68 * (lr / 0.4)) : 0.68);
      markAlpha.needsUpdate = true;
    }
  }

  function clearMarks() {
    for (let i = 0; i < markPool.length; i++) hideMark(i);
  }

  return { spawnSparks, spawnWheelSpray, spawnExhaust, spawnTireMark, update, clearMarks };
}

export const particles = { createParticleSystem };
