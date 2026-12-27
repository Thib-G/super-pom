import * as THREE from 'three';

export const ARENA_RADIUS = 26;

// Souches : obstacles cylindriques sur lesquels on peut sauter
const STUMPS = [
  { x: 8, z: 6, r: 1.8, h: 1.4 }, { x: -9, z: 8, r: 2.2, h: 2 }, { x: -6, z: -9, r: 1.6, h: 1.2 },
  { x: 11, z: -8, r: 2.4, h: 1.8 }, { x: 0, z: 16, r: 2, h: 1.5 },
];

// Hauteur du sol sous un point, pour un objet dont les pieds sont à la hauteur y
export function groundAt(x, z, y) {
  for (const s of STUMPS) {
    if (Math.hypot(x - s.x, z - s.z) < s.r && y > s.h - 0.5) return s.h;
  }
  return 0;
}

// Repousse un objet hors des souches et le garde dans l'arène
export function collide(pos, radius) {
  for (const s of STUMPS) {
    if (pos.y > s.h - 0.5) continue;
    const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz) || 0.001, min = s.r + radius;
    if (d < min) {
      pos.x = s.x + (dx / d) * min;
      pos.z = s.z + (dz / d) * min;
    }
  }
  const d = Math.hypot(pos.x, pos.z), max = ARENA_RADIUS - radius;
  if (d > max) {
    pos.x *= max / d;
    pos.z *= max / d;
  }
}

export function createArena(scene) {
  scene.background = new THREE.Color(0x9fd8ef);
  scene.fog = new THREE.Fog(0x9fd8ef, 45, 95);
  scene.add(new THREE.HemisphereLight(0xe8f6ff, 0x8a9a5a, 2.1));

  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(14, 30, -18);
  sun.castShadow = true;
  const shadow = matchMedia('(pointer: coarse)').matches ? 1024 : 2048; // ménage les téléphones
  sun.shadow.mapSize.set(shadow, shadow);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun);

  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const add = (geo, material, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  add(new THREE.CircleGeometry(100, 64), mat(0x5f9e3c), 0, -0.03, 0, false).rotation.x = -Math.PI / 2;
  add(new THREE.CircleGeometry(ARENA_RADIUS, 64), mat(0x8cc152), 0, 0, 0, false).rotation.x = -Math.PI / 2;

  // Touffes d'herbe : donnent un repère de vitesse
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.35, 4), mat(0x6fa83c), 260);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 260; i++) {
    const a = i * 2.39996, r = Math.sqrt(i / 260) * (ARENA_RADIUS - 1);
    m4.makeTranslation(Math.cos(a) * r, 0.15, Math.sin(a) * r);
    tufts.setMatrixAt(i, m4);
  }
  scene.add(tufts);

  const bark = mat(0x8a5a33), wood = mat(0xd9ab72);
  for (const s of STUMPS) {
    add(new THREE.CylinderGeometry(s.r, s.r * 1.08, s.h, 28), bark, s.x, s.h / 2, s.z);
    add(new THREE.CylinderGeometry(s.r * 0.88, s.r * 0.88, 0.04, 28), wood, s.x, s.h + 0.01, s.z, false);
  }

  // Bordure et jungle
  const rock = mat(0x9a9186), leaf = [mat(0x3f8a3a), mat(0x2f7436)];
  const rockGeo = new THREE.IcosahedronGeometry(1, 0), trunkGeo = new THREE.CylinderGeometry(0.4, 0.6, 7, 8), leafGeo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, R = ARENA_RADIUS + 1.1;
    const m = add(rockGeo, rock, Math.cos(a) * R, 0.3, Math.sin(a) * R);
    m.scale.setScalar(1.1 + 0.4 * Math.sin(i * 7.3));
    m.rotation.set(i, i * 2, 0);
  }
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + 0.1, R = ARENA_RADIUS + 8 + 5 * Math.sin(i * 5.1);
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    add(trunkGeo, bark, x, 3.5, z, false);
    add(leafGeo, leaf[i % 2], x, 8, z, false).scale.set(3.4, 2.6, 3.4);
  }
}
