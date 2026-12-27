import * as THREE from 'three';
import { groundAt } from './arena.js';

const GRAVITY = 24;
const yellow = new THREE.MeshStandardMaterial({ color: 0xffd21f, roughness: 0.6, emissive: 0x553c00 });
const tip = new THREE.MeshStandardMaterial({ color: 0x4a3212 });
const bodyGeo = new THREE.TorusGeometry(0.3, 0.1, 8, 14, Math.PI * 0.9), tipGeo = new THREE.SphereGeometry(0.09, 8, 6);

function buildMesh() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(bodyGeo, yellow);
  b.castShadow = true;
  g.add(b);
  for (const a of [0, Math.PI * 0.9]) {
    const t = new THREE.Mesh(tipGeo, tip);
    t.position.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0);
    g.add(t);
  }
  return g;
}

export function createBananas(scene) {
  const list = [];
  return {
    list,
    clear() {
      for (const b of list) scene.remove(b.object);
      list.length = 0;
    },
    // Lance en cloche pour retomber sur target ; lead : vitesse de la cible à anticiper
    launch(from, target, lead) {
      const T = THREE.MathUtils.clamp(Math.hypot(target.x - from.x, target.z - from.z) / 19, 0.3, 1.1);
      const vel = target.clone().sub(from).divideScalar(T);
      if (lead) { vel.x += lead.x; vel.z += lead.z; }
      vel.y += 0.5 * GRAVITY * T;
      const object = buildMesh();
      object.position.copy(from);
      scene.add(object);
      list.push({ object, vel });
    },
    update(dt, monsters, onExplode) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i], p = b.object.position;
        const before = p.y;
        b.vel.y -= GRAVITY * dt;
        p.addScaledVector(b.vel, dt);
        b.object.rotation.x += 14 * dt;
        b.object.rotation.z += 9 * dt;
        const g = groundAt(p.x, p.z, before);
        // Flanc de souche : le sol « vu d'en haut » est au-dessus de la banane
        const wall = groundAt(p.x, p.z, Infinity) > p.y;
        const hit = monsters.some((m) => Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < m.radius + 0.25
          && p.y > m.pos.y - 0.2 && p.y < m.pos.y + m.height + 0.2);
        if (p.y <= g + 0.1 || wall || hit) {
          p.y = Math.max(p.y, g + 0.1);
          scene.remove(b.object);
          list.splice(i, 1);
          onExplode(p.clone());
        }
      }
    },
  };
}
