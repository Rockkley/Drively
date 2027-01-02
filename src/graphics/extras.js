// Effects added on top of the base renderer: AO, depth of field, water, particles, decals, foliage, game feel.
import { THREE } from '../engine/three.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { terrain } from '../world/terrain.js';

const time = { value: 0 };

const waterShader = {
  vertexShader: `uniform float uTime; varying vec3 vPos; varying vec3 vN;
    void gerstner(vec2 d, float len, float steep, vec3 p, inout vec3 o, inout vec3 t, inout vec3 b) {
      float k = 6.2831 / len, f = k * (dot(d, p.xz) - sqrt(9.8 / k) * uTime), a = steep / k;
      o += vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
      t += vec3(-d.x * d.x * steep * sin(f), d.x * steep * cos(f), -d.x * d.y * steep * sin(f));
      b += vec3(-d.x * d.y * steep * sin(f), d.y * steep * cos(f), -d.y * d.y * steep * sin(f));
    }
    void main() {
      vec3 p = (modelMatrix * vec4(position, 1.0)).xyz, o = p, t = vec3(1, 0, 0), b = vec3(0, 0, 1);
      gerstner(normalize(vec2(1.0, 0.4)), 13.0, 0.16, p, o, t, b);
      gerstner(normalize(vec2(0.6, -1.0)), 7.0, 0.13, p, o, t, b);
      gerstner(normalize(vec2(-0.3, 1.0)), 4.0, 0.08, p, o, t, b);
      vPos = o; vN = normalize(cross(b, t));
      gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.0);
    }`,
  fragmentShader: `uniform float uTime, uLight; varying vec3 vPos; varying vec3 vN;
    float caustic(vec2 p) {
      for (int i = 0; i < 3; i++) p += vec2(sin(p.y * 1.3 + uTime), cos(p.x * 1.1 - uTime * 0.8));
      return pow(1.0 - abs(sin(p.x) * cos(p.y)), 8.0);
    }
    void main() {
      float fresnel = pow(1.0 - max(dot(normalize(cameraPosition - vPos), vN), 0.0), 4.0);
      vec3 col = mix(vec3(0.02, 0.28, 0.38), vec3(0.4, 0.66, 0.85), fresnel * 0.8);
      col += vec3(0.5, 0.9, 0.85) * caustic(vPos.xz * 0.35) * 0.3;
      gl_FragColor = vec4(col * uLight, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
};

// Wind sway (vertex animation) and back light through leaves (cheap subsurface scattering)
function patchFoliage(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer);
    shader.uniforms.uWind = time;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.x += sin(uWind * 1.8 + position.y * 2.0 + position.z) * 0.06 * clamp(position.y, 0.0, 2.0);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.9, 1.0, 0.45) * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0) * 0.18;');
  };
  material.customProgramCacheKey = () => 'foliage' + material.uuid;
  material.needsUpdate = true;
}

export function createExtras({ scene, camera, renderer, pipeline, state, player, sharedTex }) {
  for (const [name, m] of Object.entries(sharedTex)) {
    if (/leaf|grass|foliage|bough|shrub|^pine(?!Trunk)/i.test(name) && m && m.isMeshStandardMaterial) patchFoliage(m);
  }

  // Optional post passes, off by default because they are expensive on phones
  let ao = null, dof = null;
  if (pipeline.composer) {
    ao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
    dof = new BokehPass(scene, camera, { focus: 12, aperture: 0.0006, maxblur: 0.006 });
    pipeline.composer.insertPass(ao, 1);
    pipeline.composer.insertPass(dof, 2);
  }
  const options = { ao: false, dof: false };
  try { Object.assign(options, JSON.parse(localStorage.getItem('drively-fx'))); } catch { /* storage unavailable */ }
  const apply = () => { if (ao) { ao.enabled = options.ao; dof.enabled = options.dof; } };
  apply();

  // Gerstner water with fresnel and caustics along the coast
  const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 420, 60, 280).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ ...waterShader, uniforms: { uTime: time, uLight: { value: 1 } } }));
  water.frustumCulled = false;
  scene.add(water);

  // GPU particles: motion is computed entirely in the vertex shader
  const seeds = new Float32Array(600 * 3).map(() => Math.random());
  const dustGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: time, uCar: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() } },
    vertexShader: `uniform float uTime; uniform vec3 uCar;
      void main() {
        vec3 p = vec3((position.x - 0.5) * 50.0 + sin(uTime + position.z * 40.0), position.y * 7.0 + sin(uTime * 0.7 + position.x * 30.0) * 0.5, 0.0);
        p.z = uCar.z + 20.0 - mod(position.z * 100.0 + uCar.z, 100.0);
        p.x += uCar.x; p.y += uCar.y;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = 60.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'uniform vec3 uColor; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.0, d) * 0.7); }'
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  // Decals: scorch marks left on the road after impacts (one instanced draw call)
  const spot = document.createElement('canvas'); spot.width = spot.height = 64;
  const g = spot.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 24);
  decals.count = 0; decals.frustumCulled = false;
  scene.add(decals);
  const dummy = new THREE.Object3D();
  let decalNo = 0;

  // Secondary motion: a whip antenna on a damped spring
  const antenna = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.1, 5).translate(0, 0.55, 0), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d }));
  tip.position.y = 1.1;
  antenna.add(rod, tip);
  antenna.position.set(-0.7, 1.1, 1.5);

  const spring = { y: 0, v: 0, bend: 0, bendV: 0 };
  let freeze = 0, coyote = 0, wasAir = false, lastX = 0, lastSpeed = 0;
  window.addEventListener('keydown', e => {
    // Coyote time: a short grace window after leaving a ramp to still boost the jump
    if (e.code === 'Space' && coyote > 0) { state.airVy += 3.5; coyote = 0; }
  });
  document.getElementById('btn-handbrake')?.addEventListener('pointerdown', () => {
    if (coyote > 0) { state.airVy += 3.5; coyote = 0; }
  });

  return {
    options,
    set(key, on) {
      options[key] = on; apply();
      try { localStorage.setItem('drively-fx', JSON.stringify(options)); } catch { /* storage unavailable */ }
    },
    // Hitstop plus a scorch decal
    hit() {
      freeze = 0.09;
      const i = decalNo++ % 24;
      dummy.position.set(terrain.getRoadCurveX(state.z) + state.x, terrain.getRoadHeight(state.z) + 0.06, state.z - 1.5);
      dummy.scale.set(3.2, 1, 5);
      dummy.updateMatrix();
      decals.setMatrixAt(i, dummy.matrix);
      decals.count = Math.min(24, decalNo);
      decals.instanceMatrix.needsUpdate = true;
    },
    // dt is real time; returns the time factor for gameplay
    update(dt) {
      time.value += dt;
      const night = state.night || 0, biome = state.currentBiome;
      water.visible = biome === 'coast';
      water.position.set(terrain.getRoadCurveX(state.z) - 76, 0.5, state.z - 150);
      water.material.uniforms.uLight.value = 1 - 0.75 * night;

      dust.visible = biome !== 'tunnel';
      dustMat.uniforms.uCar.value.set(terrain.getRoadCurveX(state.z) + state.x, terrain.getRoadHeight(state.z) + 0.4, state.z);
      dustMat.uniforms.uColor.value.set(night > 0.5 ? 0xd9f99d : biome === 'forest' ? 0x86efac : biome === 'desert' ? 0xfbbf24 : 0x94a3b8);

      // Squash and stretch: stretch in the air, squash on landing
      const car = player().root;
      if (!antenna.parent || antenna.parent !== car) car.add(antenna);
      const air = !!state.airborne;
      if (air && !wasAir) { coyote = 0.18; spring.v += 2.4; }
      if (!air && wasAir) spring.v -= 4.5;
      wasAir = air;
      coyote = Math.max(0, coyote - dt);
      const step = Math.min(dt, 1 / 30);
      spring.v += (-220 * spring.y - 14 * spring.v) * step;
      spring.y += spring.v * step;
      car.scale.set(1 - spring.y * 0.35, 1 + spring.y, 1 - spring.y * 0.2);

      const side = (state.x - lastX) / Math.max(step, 0.001), accel = (state.speed - lastSpeed) / Math.max(step, 0.001);
      lastX = state.x; lastSpeed = state.speed;
      spring.bendV += (-90 * (spring.bend - Math.max(-0.5, Math.min(0.5, side * 0.03))) - 5 * spring.bendV) * step;
      spring.bend += spring.bendV * step;
      antenna.rotation.set(0.25 + Math.max(-0.3, Math.min(0.3, accel * 0.01)), 0, spring.bend);

      if (freeze > 0) { freeze -= dt; return 0.08; }
      return 1;
    },
    renderer
  };
}
