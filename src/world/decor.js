import { THREE } from '../engine/three.js';
import { biomeFx } from './biomeFx.js';

// Roadside scenery: models, sprite cards, painted textures and per-biome placement rules.
export function createDecor({ takeMesh }) {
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
  const fx = biomeFx;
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

  return { newGround, unitGeo, paint, decorate };
}
