// Frees the GPU resources owned by an object that is leaving the scene.
// Resources listed in `shared` or flagged userData.shared stay alive. Textures are cached elsewhere.
export function disposeObject3D(root, shared = new Set()) {
  const keep = r => shared.has(r) || r.userData.shared;
  root.traverse(obj => {
    if (obj.isInstancedMesh) obj.dispose();
    // Sprites share one geometry inside Three.js
    if (obj.geometry && !obj.isSprite && !keep(obj.geometry)) obj.geometry.dispose();
    for (const m of [].concat(obj.material || [])) if (!keep(m)) m.dispose();
  });
}
