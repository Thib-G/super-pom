import * as THREE from 'three';
import { ARENA_RADIUS, collide, groundAt } from './arena.js';

const GRAVITY = 28;
// Piquants : sortis 2 s, rentrés 2 s ; ils frémissent juste avant de ressortir
const SPIKES_OUT = 2, SPIKES_IN = 2, SPIKES_WARN = 0.45;

// radius et height servent aux collisions ; points : gain de base quand Pom l'écrase
export const TYPES = {
  // Marche droit sur Pom
  rond: { radius: 0.7, height: 1.2, speed: [2.2, 3.8], points: 100, colors: [0x9b5de5, 0xe5567a] },
  // Petit et rapide, avance par grands sauts : peut monter sur les souches
  sauteur: { radius: 0.55, height: 0.95, speed: [4.6, 5.6], points: 150, colors: [0x2fb7a8], hop: 11.5 },
  // Lent. Piquants sortis, il blesse les pieds de Pom (sauf Super Gros Pied) ; rentrés, il s'écrase comme les autres
  epineux: { radius: 0.8, height: 1.4, speed: [1.7, 2.3], points: 200, colors: [0xf08a24], spikes: true },
  // Inoffensive, fuit Riri : la manger rend un cœur
  limace: { radius: 0.5, height: 0.6, speed: [1.3, 1.8], points: 50, colors: [0xc98a5b], harmless: true },
};

const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
const skins = {}, white = mat(0xffffff), dark = mat(0x1c1220), red = mat(0xff4d5e), horn = mat(0xffe9c0);
const sphere = new THREE.SphereGeometry(1, 20, 14), cone = new THREE.ConeGeometry(0.12, 0.35, 8), brow = new THREE.BoxGeometry(1, 1, 1);

function buildMesh(type, color) {
  const skin = skins[color] ??= mat(color);
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, sx, sy = sx, sz = sx) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.castShadow = true;
    g.add(o);
    return o;
  };
  if (type === 'sauteur') {
    add(sphere, skin, 0, 0.5, 0, 0.42, 0.46, 0.4);
    for (const s of [-1, 1]) {
      add(sphere, white, s * 0.17, 0.92, 0.14, 0.17); // yeux de grenouille
      add(sphere, dark, s * 0.17, 0.94, 0.27, 0.075);
      add(sphere, skin, s * 0.36, 0.16, -0.05, 0.16, 0.2, 0.3);
      add(sphere, skin, s * 0.34, 0.05, 0.2, 0.15, 0.06, 0.24);
    }
    add(sphere, dark, 0, 0.5, 0.36, 0.2, 0.05, 0.07);
    return g;
  }
  if (type === 'limace') {
    add(sphere, skin, 0, 0.2, -0.1, 0.27, 0.2, 0.62);
    add(sphere, skin, 0, 0.32, 0.36, 0.2, 0.24, 0.22);
    for (const s of [-1, 1]) {
      add(sphere, skin, s * 0.11, 0.58, 0.45, 0.035, 0.16, 0.035);
      add(sphere, white, s * 0.12, 0.74, 0.46, 0.085);
      add(sphere, dark, s * 0.12, 0.75, 0.53, 0.042);
      add(sphere, red, s * 0.08, 1.2, 0, 0.11, 0.11, 0.07); // petit cœur au-dessus d'elle
    }
    add(cone, red, 0, 1.06, 0, 1.35, 0.75, 0.6).rotation.x = Math.PI;
    add(sphere, dark, 0, 0.3, 0.57, 0.08, 0.02, 0.03);
    return g;
  }
  const big = type === 'epineux' ? 1.12 : 1;
  add(sphere, skin, 0, 0.55 * big, 0, 0.68 * big, 0.6 * big, 0.64 * big);
  for (const s of [-1, 1]) {
    add(sphere, white, s * 0.23, 0.75 * big, 0.47 * big, 0.18);
    add(sphere, dark, s * 0.21, 0.74 * big, 0.62 * big, 0.08);
    add(sphere, skin, s * 0.32, 0.08, 0.12, 0.22, 0.12, 0.3);
    if (type === 'rond') add(cone, horn, s * 0.32, 1.2, 0, 1).rotation.z = -s * 0.35;
    else add(brow, dark, s * 0.23, 0.98, 0.6, 0.3, 0.07, 0.08).rotation.z = s * 0.4; // sourcils fâchés
  }
  add(sphere, dark, 0, 0.42 * big, 0.58 * big, 0.24, 0.09, 0.08);
  if (type === 'epineux') {
    // Groupe centré dans le corps : le réduire fait rentrer les piquants
    const spikes = g.userData.spikes = new THREE.Group();
    spikes.position.y = 0.62;
    g.add(spikes);
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    for (const [tilt, count] of [[0, 1], [0.6, 6], [1.2, 9]]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + tilt;
        dir.set(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a));
        if (dir.z > 0.55) continue; // laisse le visage dégagé
        const spike = add(cone, horn, dir.x * 0.82, dir.y * 0.74, dir.z * 0.78, 1.15, 1.3, 1.15);
        spike.quaternion.setFromUnitVectors(up, dir);
        spikes.add(spike);
      }
    }
  }
  return g;
}

export function createMonsters(scene) {
  const list = [];

  function spawn(x, z, type = 'rond', pace = 1) {
    const def = TYPES[type], color = def.colors[Math.floor(Math.random() * def.colors.length)];
    const m = {
      type, color, radius: def.radius, height: def.height, spiky: !!def.spikes, points: def.points, hop: def.hop, harmless: !!def.harmless,
      object: buildMesh(type, color),
      pos: new THREE.Vector3(x, 0, z), vel: new THREE.Vector3(),
      state: 'walk', // walk | flung | stunned | dying (projeté, mort) | flat | eaten
      spikeTime: Math.random() * SPIKES_OUT, spikeOut: 1,
      timer: 0, hopTimer: Math.random() * 0.6, age: Math.random() * 10,
      speed: (def.speed[0] + Math.random() * (def.speed[1] - def.speed[0])) * pace,
    };
    m.object.position.copy(m.pos);
    scene.add(m.object);
    list.push(m);
    return m;
  }

  function walk(m, dt, player, grounded) {
    const dx = player.x - m.pos.x, dz = player.z - m.pos.z, d = Math.hypot(dx, dz) || 1;
    const angle = Math.atan2(dx, dz) + (m.harmless ? Math.PI + Math.sin(m.age * 0.7) * 1.2 : d > 5 ? Math.sin(m.age * 1.3) * 0.5 : 0);
    if (m.hop) {
      if (grounded) {
        m.vel.x = m.vel.z = 0;
        m.object.rotation.set(0, angle, 0);
        m.hopTimer -= dt;
        if (m.hopTimer <= 0) {
          m.hopTimer = 0.45 + Math.random() * 0.25;
          m.vel.set(Math.sin(angle) * m.speed, m.hop, Math.cos(angle) * m.speed);
        }
      }
    } else {
      m.vel.x = Math.sin(angle) * m.speed;
      m.vel.z = Math.cos(angle) * m.speed;
      m.object.rotation.set(0, angle, Math.sin(m.age * 9) * 0.1);
    }
    m.pos.x += m.vel.x * dt;
    m.pos.z += m.vel.z * dt;
  }

  // m.spiky : les piquants sont sortis, donc dangereux
  function updateSpikes(m, dt) {
    m.spikeTime = (m.spikeTime + dt) % (SPIKES_OUT + SPIKES_IN);
    m.spiky = m.spikeTime < SPIKES_OUT;
    const warn = m.spikeTime > SPIKES_OUT + SPIKES_IN - SPIKES_WARN;
    const goal = m.spiky ? 1 : warn ? 0.72 + 0.06 * Math.sin(m.age * 60) : 0.5;
    m.spikeOut += (goal - m.spikeOut) * (1 - Math.exp(-22 * dt));
    m.object.userData.spikes.scale.setScalar(m.spikeOut);
  }

  const monsters = {
    list,
    spawn,
    clear() {
      for (const m of list) scene.remove(m.object);
      list.length = 0;
    },
    spawnAwayFrom(p, type, pace) {
      let x, z;
      do {
        const a = Math.random() * Math.PI * 2, r = ARENA_RADIUS - 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      } while (Math.hypot(x - p.x, z - p.z) < 12);
      return spawn(x, z, type, pace);
    },
    isAlive: (m) => m.state === 'walk' || m.state === 'flung' || m.state === 'stunned',
    flatten(m) {
      m.state = 'flat';
      m.timer = 1.1;
      m.pos.y = groundAt(m.pos.x, m.pos.z, m.pos.y);
    },
    // Avalé : il file vers la bouche en rapetissant
    eat(m, mouth) {
      m.state = 'eaten';
      m.timer = 0.16;
      m.mouth = mouth;
    },
    // Projette un monstre depuis un point ; lethal : il éclate en retombant
    fling(m, from, power, lethal) {
      const dx = m.pos.x - from.x, dz = m.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
      m.vel.set((dx / d) * power, 5 + power * 0.6, (dz / d) * power);
      m.state = lethal ? 'dying' : 'flung';
      m.timer = 2.5;
    },
    update(dt, player, onPop) {
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i], o = m.object;
        m.age += dt;
        m.timer -= dt;
        let gone = false;
        if (TYPES[m.type].spikes && monsters.isAlive(m)) updateSpikes(m, dt);

        if (m.state === 'flat') {
          const k = Math.min(1, (1.1 - m.timer) / 0.07), fade = Math.min(1, m.timer / 0.25);
          o.rotation.set(0, o.rotation.y, 0);
          o.scale.set((1 + 0.8 * k) * fade, 1 - 0.92 * k, (1 + 0.8 * k) * fade);
          gone = m.timer <= 0;
        } else if (m.state === 'eaten') {
          m.pos.lerp(m.mouth, 1 - Math.exp(-20 * dt));
          o.scale.setScalar(Math.max(0.01, m.timer / 0.16));
          gone = m.timer <= 0;
        } else if (m.state === 'flung' || m.state === 'dying') {
          m.vel.y -= GRAVITY * dt;
          m.pos.addScaledVector(m.vel, dt);
          o.rotation.x += 11 * dt;
          const g = groundAt(m.pos.x, m.pos.z, m.pos.y);
          if (m.pos.y <= g && m.vel.y < 0) {
            m.pos.y = g;
            if (m.state === 'dying') { gone = true; onPop(m); }
            else { m.state = 'stunned'; m.timer = 1.6; }
          }
        } else {
          let g = groundAt(m.pos.x, m.pos.z, m.pos.y);
          const grounded = m.pos.y <= g + 0.001 && m.vel.y <= 0;
          if (m.state === 'stunned') {
            o.rotation.set(0, o.rotation.y, Math.sin(m.age * 18) * 0.25);
            if (m.timer <= 0) m.state = 'walk';
          } else walk(m, dt, player, grounded);
          g = groundAt(m.pos.x, m.pos.z, m.pos.y);
          m.vel.y -= GRAVITY * dt;
          m.pos.y += m.vel.y * dt;
          if (m.pos.y <= g) { m.pos.y = g; m.vel.y = 0; }
          // Dandinement ; les sauteurs s'étirent en l'air et se tassent au sol
          const hop = m.hop ? (grounded ? 0.85 : 1 + Math.abs(m.vel.y) * 0.015) : 1 + Math.sin(m.age * 9) * 0.07;
          o.scale.set(1 / hop, hop, 1 / hop);
          for (const n of list) { // ne pas s'empiler
            if (n === m || n.state !== 'walk') continue;
            const min = m.radius + n.radius;
            const dx = m.pos.x - n.pos.x, dz = m.pos.z - n.pos.z, d = Math.hypot(dx, dz) || 0.01;
            if (d < min) { m.pos.x += (dx / d) * (min - d) * 0.5; m.pos.z += (dz / d) * (min - d) * 0.5; }
          }
        }
        collide(m.pos, m.radius);
        o.position.copy(m.pos);
        if (gone) {
          scene.remove(o);
          list.splice(i, 1);
        }
      }
    },
  };
  return monsters;
}
