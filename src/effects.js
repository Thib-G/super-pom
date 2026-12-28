import * as THREE from 'three';

import { LOW } from './textures.js';

const MAX = 500;

export function createEffects(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, LOW ? 1 : 2), new THREE.MeshBasicMaterial(), MAX);
  mesh.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color();
  const parts = [];
  for (let i = 0; i < MAX; i++) {
    parts.push({ life: 0, max: 1, size: 0, p: new THREE.Vector3(), v: new THREE.Vector3() });
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, color);
  }
  scene.add(mesh);

  // Lumière permanente (éteinte) : en ajouter une en jeu recompilerait les shaders
  const light = new THREE.PointLight(0xffc040, 0, 18);
  scene.add(light);

  const rings = [], sphereGeo = new THREE.SphereGeometry(1, 20, 14), ringGeo = new THREE.TorusGeometry(1, 0.07, 6, 40);
  ringGeo.rotateX(Math.PI / 2);
  const zig = new THREE.CatmullRomCurve3([[0, 5], [0.9, 2.6], [-0.7, 1.4], [0.6, -1.2], [-0.5, -2.4], [0.1, -5]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.05), boltGeo = new THREE.TubeGeometry(zig, 30, 0.14, 6);
  let next = 0;
  const m4 = new THREE.Matrix4(), stretch = new THREE.Vector3();

  function burst(pos, colors, count, speed, size, up = 1) {
    for (let i = 0; i < count; i++) {
      const id = next++ % MAX, q = parts[id];
      q.p.copy(pos);
      q.floor = pos.y - 1;
      q.v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      q.v.y = Math.abs(q.v.y) * up;
      q.life = q.max = 0.4 + Math.random() * 0.5;
      q.size = size * (0.5 + Math.random()); q.long = 0;
      mesh.setColorAt(id, color.set(colors[i % colors.length]));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function expand(geo, pos, radius, duration, hex) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.copy(pos);
    m.scale.setScalar(0.1);
    scene.add(m);
    rings.push({ m, radius, duration, t: 0 });
  }

  // Trait de vent, dans le sens de vel
  function wind(pos, vel) {
    const id = next++ % MAX, q = parts[id];
    q.p.copy(pos); q.floor = -1e9;
    q.v.copy(vel).multiplyScalar(0.45);
    q.life = q.max = 0.3; q.size = 0.035; q.long = 34; q.turn = Math.atan2(vel.x, vel.z);
    mesh.setColorAt(id, color.set(0xffffff));
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    burst, wind,
    explosion(pos, radius) {
      burst(pos, [0xffe14d, 0xff9a2e, 0xffffff, 0xf2c200], 46, 13, 0.2);
      burst(pos, [0x6b5a4a, 0x8f8070], 14, 5, 0.4);
      expand(sphereGeo, pos, radius * 0.7, 0.22, 0xfff0a0);
      expand(ringGeo, pos, radius, 0.35, 0xffb52e);
      light.position.copy(pos).y += 1;
      light.intensity = 220;
    },
    // Éclair : une colonne claire et mince, sans éblouir tout l'écran
    bolt(pos) {
      const p = pos.clone();
      p.y += 5;
      expand(boltGeo, p, 1, 0.45, 0xe8f4ff);
      burst(pos, [0xffffff, 0x9fd0ff], 16, 7, 0.16);
    },
    shockwave(pos, radius) {
      const p = pos.clone();
      p.y += 0.15;
      expand(ringGeo, p, radius, 0.4, 0xffffff);
      expand(ringGeo, p, radius * 0.65, 0.4, 0xffe9b0);
      burst(p, [0xcbb58a, 0xa68f63, 0x8cc152], 40, 10, 0.18, 0.5);
    },
    update(dt) {
      light.intensity *= Math.exp(-12 * dt);
      parts.forEach((q, i) => {
        if (q.life <= 0) return;
        q.life -= dt;
        if (!q.long) q.v.y -= 20 * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.p.y < q.floor) { q.p.y = q.floor; q.v.multiplyScalar(0.6); q.v.y = Math.abs(q.v.y) * 0.4; }
        const s = q.size * Math.max(0, q.life / q.max);
        if (q.long) m4.makeRotationY(q.turn).scale(stretch.set(s, s, s * q.long)); else m4.makeScale(s, s, s);
        mesh.setMatrixAt(i, m4.setPosition(q.p));
      });
      mesh.instanceMatrix.needsUpdate = true;
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += dt / r.duration;
        if (r.t >= 1) {
          scene.remove(r.m);
          r.m.material.dispose();
          rings.splice(i, 1);
          continue;
        }
        r.m.scale.setScalar(r.radius * (1 - (1 - r.t) ** 3));
        r.m.material.opacity = 0.8 * (1 - r.t);
      }
    },
  };
}
