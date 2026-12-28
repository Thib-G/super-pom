// Les karts : leur carrosserie et leur conduite. Un kart regarde vers +Z quand heading vaut 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Shape, solid } from './nature.js';
import { bark, panel, rough } from './textures.js';

export const D = {
  speed: 26, accel: 1.15, brake: 34, reverse: -8, turn: 1.75, grip: 7.5, driftGrip: 2.6, ice: 0.5, slowed: 0.6, gravity: 28, jump: 9,
  boostGain: 1.36, offroad: 0.56, driftMin: 11, driftLate: 0.3, // on peut encore commencer à tourner juste après le saut
  sparks: [[0.7, 0.7], [1.6, 1.3], [2.8, 2]], // paliers du dérapage : [secondes de dérapage, secondes de turbo]
  trickTime: 0.5,
};

// Palier atteint par le dérapage en cours : 0 (rien) à 3
export const sparkOf = (k) => (k.drift ? D.sparks.filter(([t]) => k.driftTime > t).length : 0);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const paint = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15, envMapIntensity: 1.8, ...o });
const gilt = (o) => new THREE.MeshStandardMaterial({ color: 0xffa800, metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9, emissive: 0x5a3000, ...o });
let shared;
function parts() {
  if (shared) return shared;
  const tread = new THREE.TorusGeometry(0.3, 0.17, 12, 28).rotateY(Math.PI / 2);
  const hub = new THREE.LatheGeometry([[0, -0.15], [0.2, -0.13], [0.24, 0], [0.2, 0.13], [0.07, 0.15], [0, 0.19]].map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateZ(-Math.PI / 2);
  return shared = { tread, hub, rubber: new THREE.MeshStandardMaterial({ ...rough([26, 26, 28], [48, 47, 46], { freq: 12, seed: 91 }), roughness: 0.95 }), steel: paint(0xb9bcc2, { metalness: 0.8, roughness: 0.3 }) };
}

// style : banane (Pom), rondin (Riri), wagonnet (monstres)
// second : kart du deuxième joueur qui a pris le même personnage, d'une autre couleur
// gold : kart doré, gagné au championnat
export function buildKart(style, color = 0xffffff, second = false, gold = false) {
  const { tread, hub, rubber, steel } = parts(), body = new THREE.Group(), wheels = [], fronts = [];
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; body.add(m); return m; };
  const shine = gold && gilt(); // jantes et pots dorés aussi
  let width = 0.85, axle = 0.95, seat = 0.8;
  if (style === 'banane') {
    const pts = [], radii = [];
    for (let i = 0; i <= 16; i++) { const t = i / 8 - 1; pts.push(V(0, 0.4 + 0.95 * Math.abs(t) ** 2.4, t * 2 - 0.12)); radii.push(0.075 + 0.4 * (1 - Math.abs(t) ** 2.3)); }
    const skin = panel(256, 256, (g, w, h) => {
      g.fillStyle = second ? '#8fd13f' : '#ffd426'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { g.fillStyle = second ? 'rgba(60,120,20,.4)' : 'rgba(196,140,10,.35)'; g.fillRect(i * w / 5 - 3, 0, 6, h); }
      for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(110,66,14,${0.15 + (i % 5) * 0.09})`; g.beginPath(); g.ellipse((i * 97.3) % w, (i * 57.7) % h, 1 + (i % 4), 2 + (i % 7), 0, 0, 7); g.fill(); }
    });
    const hull = new Shape().tube(pts, radii, 20, { scale: 3.4, swell: (k, a) => 1 + 0.06 * Math.cos(a * 5), shade: (k) => { const e = Math.min(k, 1 - k); return e < 0.05 ? [0.32, 0.2, 0.1] : [1, 1, 1]; }, caps: true }).build().scale(1.35, 1, 1);
    add(hull, gold ? gilt() : new THREE.MeshStandardMaterial({ map: skin, vertexColors: true, roughness: 0.45, envMapIntensity: 1.4 }));
    seat = 0.72;
  } else if (style === 'rondin') {
    width = 1.22; axle = 1.15; seat = 0.98;
    const pts = [], radii = [];
    for (let i = 0; i <= 8; i++) { const t = i / 4 - 1; pts.push(V(0.05 * Math.sin(t * 3), 0.55, t * 1.9)); radii.push(0.56 + 0.035 * Math.sin(t * 7)); }
    add(new Shape().tube(pts, radii, 20, { turns: 3, scale: 2.2, swell: (k, a) => 1 + 0.035 * Math.sin(a * 7 + k * 6) }).build().scale(1.6, 1, 1), gold ? gilt({ normalMap: bark([76, 58, 44], [146, 118, 90], 92).normalMap }) : solid(second ? bark([96, 100, 104], [214, 212, 204], 92) : bark([76, 58, 44], [146, 118, 90], 92)));
    const cut = new THREE.MeshStandardMaterial({ roughness: 0.9, map: panel(128, 128, (g) => { g.fillStyle = '#cfa26b'; g.fillRect(0, 0, 128, 128); for (let i = 9; i > 0; i--) { g.strokeStyle = i % 2 ? '#a5743f' : '#dfba88'; g.lineWidth = 4; g.beginPath(); g.ellipse(61, 67, i * 7, i * 6.6, 0, 0, 7); g.stroke(); } }) });
    for (const s of [-1, 1]) { const m = add(new THREE.CircleGeometry(0.55, 24).scale(1.6, 1, 1), cut, s * 0.02, 0.55, s * 1.905); if (s < 0) m.rotation.y = Math.PI; }
    const cushion = add(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshStandardMaterial({ color: gold ? 0x9c1f3c : second ? 0x2f7fd0 : 0x3e7d4c, roughness: 1 }), 0, 1.02, -0.1); // sa place : un coussin de mousse
    cushion.scale.set(0.98, 0.16, 1.05);
  } else {
    width = 0.92; axle = 0.85; seat = 0.62;
    const tex = rough([170, 165, 160], [255, 250, 245], { freq: 5, seed: 93, relief: 1.4 });
    add(new RoundedBoxGeometry(1.55, 0.62, 2.35, 5, 0.26), new THREE.MeshStandardMaterial({ ...tex, color, roughness: 0.5, metalness: 0.25, envMapIntensity: 1.4 }), 0, 0.58, 0);
    add(new THREE.TorusGeometry(0.72, 0.09, 10, 36).rotateX(Math.PI / 2).scale(1, 1, 1.35), steel, 0, 0.9, 0);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff3c8, emissive: 0xffd98a, emissiveIntensity: 0.8 }), s * 0.45, 0.62, 1.15);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const w = new THREE.Group(), k = z < 0 ? 1.12 : 1;
    w.position.set(x * width, 0.45 * k, z * axle);
    const roll = new THREE.Group();
    roll.scale.set(1.25, k, k);
    const t = new THREE.Mesh(tread, rubber), h = new THREE.Mesh(hub, gold ? shine : steel);
    t.castShadow = true;
    if (x < 0) h.rotation.y = Math.PI;
    roll.add(t, h); w.add(roll); body.add(w);
    wheels.push(roll);
    if (z > 0) fronts.push(w);
  }
  add(new THREE.CylinderGeometry(0.06, 0.06, width * 2, 8).rotateZ(Math.PI / 2), steel, 0, 0.45, axle);
  add(new THREE.CylinderGeometry(0.06, 0.06, width * 2, 8).rotateZ(Math.PI / 2), steel, 0, 0.48, -axle);
  const exhaust = [-1, 1].map((s) => { const m = add(new THREE.CylinderGeometry(0.09, 0.12, 0.5, 12, 1, true).rotateX(Math.PI / 2 - 0.25), gold ? gilt({ side: THREE.DoubleSide }) : steel, s * width * 0.45, 0.5, -axle - 0.75); return m.position; });
  return { object: body, wheels, fronts, seat, exhaust };
}

// Avance un kart. c : { steer (droite = 1), gas, brake, jump (appui), hold (maintenu) }
// Renvoie ce qui vient de se passer : { land, jump, boost, wall, spark : palier de dérapage atteint }
export function drive(k, c, dt, track) {
  const ev = {}, stunned = k.spin > 0, p = k.proj;
  const off = Math.abs(p.lat) > track.half + 0.7 && k.grounded;
  k.boost = Math.max(0, k.boost - dt);
  k.steer += ((stunned ? 0 : c.steer) - k.steer) * (1 - Math.exp(-11 * dt));

  let fx = Math.sin(k.heading), fz = Math.cos(k.heading), v = k.vel.x * fx + k.vel.z * fz;
  // Dérapage : sauter en tournant, puis garder la touche
  if (k.drift && (!c.hold || v < D.driftMin * 0.7 || stunned)) {
    const spark = sparkOf(k);
    if (!stunned && spark) { k.boost = Math.max(k.boost, D.sparks[spark - 1][1]); ev.boost = true; }
    k.drift = 0; k.driftTime = 0;
  }
  const startDrift = () => { k.drift = Math.sign(c.steer); k.driftTime = k.late = 0; };
  const canDrift = c.hold && Math.abs(c.steer) > 0.25 && v > D.driftMin && !stunned;
  k.late = c.hold ? Math.max(0, k.late - dt) : 0;
  if (k.late > 0 && k.grounded && !k.drift && canDrift) startDrift();
  if (k.drift && k.grounded) {
    const spark = sparkOf(k);
    k.driftTime += dt * (0.75 + 0.5 * Math.max(0, k.steer * k.drift));
    if (sparkOf(k) > spark) ev.spark = spark + 1;
  }
  const grip = Math.min(1, Math.abs(v) / 8) * Math.sign(v || 1), turn = k.drift ? k.drift * (1.5 + 0.95 * k.steer * k.drift) : k.steer * D.turn * (k.turn ?? 1);
  k.heading -= turn * grip * dt * (k.grounded ? 1 : 0.55);
  fx = Math.sin(k.heading); fz = Math.cos(k.heading);
  v = k.vel.x * fx + k.vel.z * fz;
  let side = -k.vel.x * fz + k.vel.z * fx; // vitesse vers la droite

  const top = D.speed * k.pace * (k.boost > 0 ? D.boostGain : 1) * (k.slow > 0 ? D.slowed : 1) * (off ? (k.boost > 0 ? 0.85 : D.offroad) : 1);
  if (k.grounded || k.boost > 0) {
    if (stunned) v *= Math.exp(-2.2 * dt);
    else if (c.brake) v = Math.max(D.reverse, v - (v > 0 ? D.brake : 9) * dt);
    else if (c.gas || k.boost > 0) v += (top - v) * (1 - Math.exp(-(k.boost > 0 ? 4.5 : v > top ? 2.4 : D.accel) * dt));
    else v *= Math.exp(-0.8 * dt);
  }
  const hold = Math.exp(-(k.grounded ? (k.drift ? D.driftGrip : D.grip) * (track.iceAt(p.s) || k.slip > 0 ? D.ice : 1) : 0.2) * dt);
  if (k.drift) v += Math.abs(side) * (1 - hold) * 0.45; // déraper ne coûte presque pas de vitesse
  side *= hold;
  k.vel.x = fx * v - fz * side; k.vel.z = fz * v + fx * side;
  k.speed = v;

  if (c.jump && k.grounded && !stunned) { k.vel.y = D.jump; k.grounded = false; ev.jump = true; }
  const gravity = k.pound === 1 ? 0 : D.gravity;
  k.vel.y -= gravity * dt;
  const before = k.ground;
  k.pos.addScaledVector(k.vel, dt);
  k.proj = track.project(k.pos.x, k.pos.z, k.proj.i);

  // Bord de la piste : on glisse le long
  const max = track.limit(k.proj.s) - k.radius * 0.5, over = Math.abs(k.proj.lat) - max;
  if (over > 0) {
    const i = k.proj.i, s = Math.sign(k.proj.lat), rx = -track.TZ[i] * s, rz = track.TX[i] * s, out = k.vel.x * rx + k.vel.z * rz;
    k.pos.x -= rx * over; k.pos.z -= rz * over;
    if (out > 0) { const e = out > 4 ? 1.35 : 1; k.vel.x -= rx * out * e; k.vel.z -= rz * out * e; if (out > 4) ev.wall = out; }
    k.vel.x *= 1 - 0.7 * dt; k.vel.z *= 1 - 0.7 * dt;
    k.proj.lat = s * max;
  }

  const g = track.ground(k.proj, k.pos.x, k.pos.z, k.pos.y), rise = (g - before) / dt;
  k.ground = g;
  if (k.pos.y <= g || (k.grounded && k.vel.y <= 0.5 && k.pos.y - g < 0.16)) {
    const fall = k.vel.y;
    k.pos.y = g;
    if (!k.grounded) {
      ev.land = -fall;
      if (canDrift) startDrift(); else if (c.hold) k.late = D.driftLate;
    }
    k.vel.y = Math.abs(rise) < 14 ? Math.max(-6, rise) : 0; // garde l'élan de la pente : c'est ce qui fait décoller des tremplins
    k.grounded = true;
  } else k.grounded = false;
  return ev;
}

// Place le kart et l'incline selon le terrain, les virages et les chocs
export function pose(k, dt, track, time) {
  const { object, tilt, kart } = k, fx = Math.sin(k.heading), fz = Math.cos(k.heading), a = 1 - Math.exp(-12 * dt);
  object.position.copy(k.pos);
  object.rotation.y = k.heading;
  let pitch = 0, roll = 0;
  if (k.grounded) {
    const h = (x, z) => track.ground(track.project(x, z, k.proj.i), x, z, k.pos.y + 0.6);
    pitch = -Math.atan((h(k.pos.x + fx, k.pos.z + fz) - h(k.pos.x - fx, k.pos.z - fz)) / 2);
    roll = Math.atan((h(k.pos.x + fz, k.pos.z - fx) - h(k.pos.x - fz, k.pos.z + fx)) / 2);
  } else pitch = THREE.MathUtils.clamp(-k.vel.y * 0.028, -0.3, 0.35);
  if (k.stomp) pitch += 0.12 * Math.sin(Math.min(1, k.stomp / 0.5) * Math.PI);
  k.pitch += (pitch - k.pitch) * a;
  k.roll += (roll + k.steer * 0.06 * Math.min(1, Math.abs(k.speed) / 20) - k.roll) * a;
  k.yaw += ((k.drift ? -k.drift * 0.42 : 0) - k.yaw) * (1 - Math.exp(-9 * dt));
  const spin = k.spin > 0 ? (1 - (k.spin * k.spin) / (k.spinTime * k.spinTime)) * Math.PI * 4 : 0;
  const t = k.trick > 0 ? Math.min(1, k.trick / D.trickTime) : 0, flip = t * t * (3 - 2 * t) * Math.PI * 2 * k.trickSide; // figure : un tour complet en l'air
  tilt.rotation.set(k.pitch, k.yaw + spin + flip, k.roll);
  k.press += ((k.spin > 0 && k.squashed ? 0.45 : 1) - k.press) * a;
  tilt.scale.set(1 + (1 - k.press) * 0.4, k.press, 1 + (1 - k.press) * 0.4);
  tilt.position.y = k.grounded ? Math.abs(Math.sin(time * 31 + k.pos.x)) * 0.02 * Math.min(1, Math.abs(k.speed) / 15) : 0;
  for (const w of kart.wheels) w.rotation.x += k.speed * dt / 0.47;
  for (const f of kart.fronts) f.rotation.y = -k.steer * 0.42 - (k.drift ? k.drift * -0.35 : 0);
}
