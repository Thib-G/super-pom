// Projectiles qui explosent : bananes, noisettes, capsules (MUNITIONS dans heros.js)
import * as THREE from 'three';
import { Shape } from './nature.js';
import { HEROS, MUNITIONS } from './heros.js';
import { TEXTE } from './polices.js';
import { panel } from './textures.js';

const GRAVITY = 24, LINGER = 14, HAUT = new THREE.Vector3(0, 1, 0);
const V = (x, y) => new THREE.Vector3(x, y, 0);
let geo, nut;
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

const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide, emissive: 0x1c0e04 });

// Noisette : coque striée et pointue, dessous clair, collerette de feuilles
export function nutMesh(scale = 1) {
  if (!nut) {
    const s = new Shape(), pts = [], radii = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(V(0, -0.27 + 0.6 * t)); radii.push(0.015 + 0.285 * Math.sin(Math.PI * t ** 0.8) ** 0.62 * (1 - 0.35 * t * t)); }
    s.tube(pts, radii, 20, { caps: true, swell: (k, a) => 1 + 0.018 * Math.cos(a * 10), shade: (k) => (k < 0.2 ? [0.86, 0.68, 0.42] : k > 0.93 ? [0.8, 0.62, 0.38] : [0.46 - 0.1 * k, 0.19 - 0.05 * k, 0.055]) });
    // La collerette : une coupe dont le bord est découpé en pointes
    const first = s.p.length / 3, seg = 36, rows = 6, cup = [], wide = [];
    for (let i = 0; i < rows; i++) { const t = i / (rows - 1); cup.push(V(0, -0.31 + 0.27 * t)); wide.push(0.07 + 0.27 * Math.sin(t * 1.5) ** 0.8 + 0.03 * t * t); }
    s.tube(cup, wide, seg, { shade: (k) => [0.3 + 0.22 * k, 0.42 + 0.26 * k, 0.1 + 0.08 * k] });
    for (let i = 3; i < rows; i++) for (let j = 0; j <= seg; j++) s.p[(first + i * (seg + 1) + j) * 3 + 1] += [0.03, 0.07, 0.13][i - 3] * Math.cos((j / seg) * Math.PI * 2 * 9) * (1 + 0.3 * Math.cos((j / seg) * Math.PI * 6));
    nut = s.build();
  }
  const m = new THREE.Mesh(nut, shell);
  m.castShadow = true;
  m.scale.setScalar(scale);
  return m;
}

// Capsule : dessus bombé au nom d'Orva, bord cranté. cap : la forme seule, pour les roues de son kart
let cap, capMat;
export function capGeometry() {
  if (cap) return cap;
  const seg = 126, rows = [[0, 0.07], [0.16, 0.068], [0.27, 0.05], [0.305, 0.015], [0.325, -0.04], [0.35, -0.085], [0.335, -0.09], [0.29, 0], [0, 0.03]];
  cap = new THREE.LatheGeometry(rows.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const p = cap.attributes.position, uv = cap.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const row = i % rows.length, a = Math.floor(i / rows.length) / seg * Math.PI * 2, k = 1 + [0, 0, 0, 0.02, 0.05, 0.075, 0.075, 0, 0][row] * Math.cos(a * 21);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    uv.setXY(i, 0.5 + p.getX(i) / 0.76, 0.5 - p.getZ(i) / 0.76);
  }
  cap.computeVertexNormals();
  return cap;
}
export function capMaterial() {
  return capMat ??= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 0.45, roughness: 0.32, envMapIntensity: 1.5, emissive: 0x15161a, map: panel(256, 256, (g) => {
    g.fillStyle = '#c9cdd4'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#f4f5f7'; g.beginPath(); g.arc(128, 128, 82, 0, 7); g.fill();
    g.strokeStyle = '#8d83a8'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 72, 0, 7); g.stroke();
    g.fillStyle = '#1b2568'; g.font = `700 46px ${TEXTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ORVA', 128, 131);
  }) });
}
export function capMesh(scale = 1) {
  const m = new THREE.Mesh(capGeometry(), capMaterial());
  m.castShadow = true;
  m.scale.setScalar(scale);
  return m;
}

// Missile atomique, pointe vers le haut : corps blanc, nez rouge, ailerons, et un trèfle jaune et noir. Un groupe, pour pouvoir le tourner dans son vol
let rocket;
export function missileMesh(scale = 1) {
  if (!rocket) {
    const V2 = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), fin = new THREE.Shape(V2([[0.1, -0.36], [0.27, -0.46], [0.27, -0.3], [0.12, -0.08]]));
    const skin = panel(512, 256, (g, w, h) => {
      g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8281c'; g.fillRect(0, h * 0.86, w, h);
      g.fillStyle = '#17130f'; g.fillRect(0, h * 0.2, w, 10); g.fillRect(0, h * 0.8, w, 10);
      for (const u of [0.25, 0.75]) { // trèfle radioactif de chaque côté
        g.save(); g.translate(u * w, h * 0.5); g.scale(0.62, 1); g.fillStyle = '#17130f'; g.beginPath(); g.arc(0, 0, 66, 0, 7); g.fill(); g.fillStyle = '#ffd426'; g.beginPath(); g.arc(0, 0, 57, 0, 7); g.fill(); g.fillStyle = '#17130f';
        for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 0.5236; g.beginPath(); g.arc(0, 0, 47, a, a + 1.0472); g.arc(0, 0, 17, a + 1.0472, a, true); g.fill(); }
        g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.restore();
      }
    });
    rocket = {
      body: new THREE.LatheGeometry(V2([[0, -0.4], [0.1, -0.4], [0.13, -0.33], [0.155, -0.18], [0.16, 0.08], [0.145, 0.22]]), 24), nose: new THREE.LatheGeometry(V2([[0.147, 0.22], [0.128, 0.31], [0.09, 0.4], [0.045, 0.46], [0, 0.48]]), 24),
      fin: new THREE.ExtrudeGeometry(fin, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015),
      white: new THREE.MeshStandardMaterial({ map: skin, roughness: 0.35, envMapIntensity: 1.3 }), red: new THREE.MeshStandardMaterial({ color: 0xd8281c, roughness: 0.35, envMapIntensity: 1.3, emissive: 0x2a0402 }),
    };
  }
  const o = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; o.add(m); return m; };
  add(rocket.body, rocket.white); add(rocket.nose, rocket.red);
  for (let i = 0; i < 4; i++) add(rocket.fin, rocket.red).rotation.y = i * Math.PI / 2 + Math.PI / 4;
  o.scale.setScalar(scale);
  return o;
}

// Halo autour du projectile, pour le suivre des yeux ; posé sur la route, il palpite
const FORMES = { banane: bananaMesh, noisette: nutMesh, capsule: capMesh, missile: missileMesh }, glow = {};
const halo = (color) => {
  glow[color] ??= new THREE.SpriteMaterial({ map: panel(64, 64, (g) => { g.clearRect(0, 0, 64, 64); const c = g.createRadialGradient(32, 32, 4, 32, 32, 32); c.addColorStop(0, 'rgba(255,255,255,.95)'); c.addColorStop(0.45, 'rgba(255,255,255,.4)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64); }), color, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
  const m = new THREE.Sprite(glow[color]);
  m.renderOrder = 4;
  return m;
};

// effects : pour la traînée
export function createBananas(scene, track, effects) {
  const list = [];
  const add = (b, from) => { b.kind = MUNITIONS[HEROS[b.owner.id].munition]; b.object = FORMES[b.kind.forme](2.1); b.halo = halo(b.kind.couleur); b.object.add(b.halo); b.object.position.copy(from); b.age = 0; b.hint = track.project(from.x, from.z).i; scene.add(b.object); list.push(b); };
  return {
    list,
    // Balaie tout ce qui est près de pos, sauf ce qui vient de keep
    sweep(pos, radius, keep, onGone) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i], p = b.object.position;
        if (b.owner === keep || Math.hypot(p.x - pos.x, p.z - pos.z) > radius) continue;
        scene.remove(b.object); list.splice(i, 1); onGone(p.clone());
      }
    },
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
          if (b.kind.champignon) { // le missile file le nez devant, en crachant des flammes
            const dir = b.vel.clone().normalize(); b.object.quaternion.setFromUnitVectors(HAUT, dir); b.halo.scale.setScalar(0.9);
            if (Math.random() < 60 * dt) effects.puff(p.clone().addScaledVector(dir, -1), [0xff8a1f, 0xffe14d, 0xe8e0d4][Math.floor(Math.random() * 3)], 1, 1.2, 0.3, 0.8, 0.7);
          } else { b.object.rotation.x += 14 * dt; b.object.rotation.z += 9 * dt; b.halo.scale.setScalar(1.3); }
          for (let j = 0; j < 4; j++) { const q = p.clone().addScaledVector(b.vel, -dt * j / 4); effects.fly(q, q, b.kind.couleur, 0.2, 0.3); }
        } else { b.object.rotation.y += dt * 1.5; b.halo.scale.setScalar(1.35 + 0.35 * Math.sin(b.age * 7)); }
        const at = track.project(p.x, p.z, b.hint), g = track.ground(at, p.x, p.z);
        b.hint = at.i;
        const hit = targets.some((m) => (m !== b.owner || b.age > (b.mine ? 1.2 : 9)) && Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < m.radius + 0.35 && p.y > m.pos.y - 0.4 && p.y < m.pos.y + m.height + 0.3);
        const down = !b.resting && p.y <= g + 0.15;
        if (down && b.mine && !hit) { // déposée derrière : elle attend sur la piste
          b.resting = true;
          p.y = g + 0.15;
          b.object.rotation.set(0, 0, 0);
          if (b.kind.champignon) for (const m of b.object.children) if (m !== b.halo) m.position.y = 0.42; // debout sur ses ailerons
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
