import { THREE } from './three.js';

// One unit cube and one material per colour, shared by every box
const unit = new THREE.BoxGeometry(1, 1, 1);
unit.userData.shared = true;
const materials = new Map();

export function box(w, h, d, color, x, y, z) {
  let material = materials.get(color);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    material.userData.shared = true;
    materials.set(color, material);
  }
  const m = new THREE.Mesh(unit, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}
