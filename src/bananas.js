import * as THREE from 'three';
import { Shape } from './nature.js';

const GRAVITY = 24, LINGER = 14;
const V = (x, y) => new THREE.Vector3(x, y, 0);
let geo;
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x3a2a00 });

export function bananaMesh(scale = 1) {
  if (!geo) {
    const pts = [], radii = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * 2.5 + 0.32; pts.push(V(Math.cos(a) * 0.42, 0.3 - Math.sin(a) * 0.42)); radii.push(i === 0 || i === 12 ? 0.035 : 0.05 + 0.085 * Math.sin((i / 12) * Math.PI) ** 0.6); }
    geo = new Shape().tube(pts, radii, 10, { caps: true, swell: (k, a) => 1 + 0.07 * Math.cos(a * 5), shade: (k) => (k < 0.06 || k > 0.92 ? [0.22, 0.13, 0.05] : [1, 0.76, 0.05]) }).build();
  }
  const m = new THREE.Mesh(geo, skin);
  m.castShadow = true;
  m.scale.setScalar(scale);
  return m;
}

export function createBananas(scene, track) {
  const list = [];
  const add = (b, from) => { b.object = bananaMesh(1.5); b.object.position.copy(from); b.age = 0; b.hint = track.project(from.x, from.z).i; scene.add(b.object); list.push(b); };
  return {
    list,
    clear() { for (const b of list) scene.remove(b.object); list.length = 0; },
    // Lance en cloche pour retomber sur target au bout de T secondes ; mine : attend sur la piste
    launch(owner, from, target, T, mine = false) {
      const vel = target.clone().sub(from).divideScalar(T);
      vel.y += 0.5 * GRAVITY * T;
      add({ vel, owner, mine, resting: false }, from);
    },
    // targets : monstres et karts, avec pos, radius et height
    update(dt, targets, onExplode) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i], p = b.object.position;
        b.age += dt;
        if (!b.resting) {
          b.vel.y -= GRAVITY * dt;
          p.addScaledVector(b.vel, dt);
          b.object.rotation.x += 14 * dt;
          b.object.rotation.z += 9 * dt;
        } else b.object.rotation.y += dt * 1.5;
        const at = track.project(p.x, p.z, b.hint), g = track.ground(at, p.x, p.z);
        b.hint = at.i;
        const hit = targets.some((m) => (m !== b.owner || b.age > (b.mine ? 1.2 : 9)) && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < m.radius + 0.35 && p.y > m.pos.y - 0.4 && p.y < m.pos.y + m.height + 0.3);
        const down = !b.resting && p.y <= g + 0.15;
        if (down && b.mine && !hit) { // déposée derrière : elle attend sur la piste
          b.resting = true;
          p.y = g + 0.15;
          b.object.rotation.set(0, 0, 0);
        } else if (hit || down || b.age > LINGER) {
          p.y = Math.max(p.y, g + 0.1);
          scene.remove(b.object);
          list.splice(i, 1);
          onExplode(p.clone(), b.owner);
        }
      }
    },
  };
}
