window.CityDrive = window.CityDrive || {};

(function () {
  function createTreeLOD(highGroup, lowGroup, nearDist = 110) {
    const lod = new THREE.LOD();
    lod.addLevel(highGroup, 0);
    lod.addLevel(lowGroup, nearDist);
    return lod;
  }

  function createBuildingLOD(highMesh, lowMesh, nearDist = 175) {
    const lod = new THREE.LOD();
    lod.addLevel(highMesh, 0);
    lod.addLevel(lowMesh, nearDist);
    return lod;
  }

  function createCarLOD(highGroup, lowGroup, nearDist = 85) {
    const lod = new THREE.LOD();
    lod.addLevel(highGroup, 0);
    lod.addLevel(lowGroup, nearDist);
    return lod;
  }

  window.CityDrive.lod = { createTreeLOD, createBuildingLOD, createCarLOD };
})();
