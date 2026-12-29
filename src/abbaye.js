// Ruines de l'abbaye : évocation stylisée d'Orval (Gaume), d'après des descriptions, pas un relevé.
// Coordonnées du monde : x vers l'est, z vers le sud ; l'église est sur l'axe z = 0, chœur à l'est.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './textures.js';
import { TRACES } from './traces.js';
import { ribbon, smooth } from './track.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

// Pierre dorée : texture à la même échelle partout, mousse en haut des murs, pied assombri
function weather(geo, { tile = 5, moss = 0.8 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const p = g.attributes.position, n = g.attributes.normal, uv = [], col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    uv.push((ay > ax && ay > az ? x : ax > az ? z : x) / tile, (ay > ax && ay > az ? z : y) / tile);
    const spot = noise(x * 0.35 + 60, y * 0.35 + z * 0.3 + 60, 5), green = moss * Math.min(1, Math.max(0, n.getY(i)) * (0.4 + spot) + 0.55 * smooth(1.6, 0, y) * spot), grey = smooth(0.45, 0.75, noise(x * 0.16 + 30, y * 0.22 + z * 0.16 + 30, 6)), k = (0.7 + 0.42 * spot) * (1 - 0.2 * grey) * (0.78 + 0.22 * smooth(-0.5, 1.5, y));
    col.push(k * (1 - green * 0.55), k * (1 - green * 0.25) * (1 + 0.04 * grey), k * (1 - green * 0.62) * (1 + 0.22 * grey));
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const join = (list, o) => weather(mergeGeometries(list.map((g) => { const h = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(h.attributes)) if (!['position', 'normal'].includes(k)) h.deleteAttribute(k); return h; })), o);
const lathe = (profile, seg = 16) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Contour d'une ouverture en arc brisé : largeur 2w, départ de l'arc à la hauteur spring, pointe à top
function ogive(w, spring, top, base = -1, x = 0) {
  const pts = [[x - w, base], [x - w, spring]], n = 10;
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; pts.push([x - w * Math.cos(a) ** 1.25, spring + (top - spring) * Math.sin(a) ** 0.95]); }
  for (let i = n - 1; i >= 0; i--) { const a = (i / n) * Math.PI / 2; pts.push([x + w * Math.cos(a) ** 1.25, spring + (top - spring) * Math.sin(a) ** 0.95]); }
  pts.push([x + w, base]);
  return pts;
}
const trace = (pts, path = new THREE.Path()) => { pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath(); return path; };
// Mur percé. top(x) : hauteur du haut du mur ; doors : ouvertures posées au sol ; holes : fenêtres
function wall(x0, x1, top, depth, { doors = [], holes = [], step = 1.1, seed = 1 } = {}) {
  const pts = [[x0, -1.5]], cut = [...doors].sort((a, b) => a[0][0] - b[0][0]);
  for (const d of cut) pts.push([d[0][0], -1.5], ...d.slice(1, -1), [d.at(-1)[0], -1.5]);
  pts.push([x1, -1.5]);
  const n = Math.max(2, Math.round((x1 - x0) / step));
  for (let i = n; i >= 0; i--) { // assises cassées : le haut monte et descend par marches
    const x = x0 + (i / n) * (x1 - x0), y = Math.round((top(x) + 1.5 * (noise(x * 0.55 + 70, seed * 3.7, 8) - 0.5)) / 0.55) * 0.55;
    if (i < n) pts.push([x + (x1 - x0) / n * 0.5, y]);
    if (i > 0) pts.push([x - (x1 - x0) / n * 0.5 + 0.02, y]); else pts.push([x, y]);
  }
  const s = trace(pts, new THREE.Shape());
  for (const h of holes) s.holes.push(trace(h));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -depth / 2);
}
const circle = (x, y, r, n = 40) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, y + Math.sin(i / n * 6.2832) * r]);
// Nervure d'arc brisé, en pierre, dans le plan xy
function rib(w, spring, top, r) {
  const pts = ogive(w, spring, top, spring).slice(1, -1).map(([x, y]) => V(x, y, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, r, 7);
}

// La grande rosace : un cercle, douze rayons et deux couronnes de cercles
function rose(R) {
  const g = [new THREE.TorusGeometry(R, 0.5, 8, 56), new THREE.TorusGeometry(R * 0.93, 0.24, 7, 56), new THREE.TorusGeometry(R * 0.24, 0.24, 7, 24)];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832, c = Math.cos(a), s = Math.sin(a), b = a + Math.PI / 12;
    g.push(new THREE.CylinderGeometry(0.17, 0.2, R * 0.44, 7).translate(0, R * 0.46, 0).rotateZ(a), new THREE.TorusGeometry(R * 0.165, 0.15, 6, 20).translate(-Math.sin(b) * R * 0.79, Math.cos(b) * R * 0.79, 0));
    if (i % 2) g.push(new THREE.SphereGeometry(0.34, 10, 8).translate(c * R * 0.93, s * R * 0.93, 0));
  }
  return mergeGeometries(g.map((q) => q.toNonIndexed()));
}
const PILIER = [[1.75, -1.5], [1.75, 0.5], [1.55, 0.62], [1.5, 0.95], [1.12, 1.15], [1.02, 1.4]];
// Pilier : fût rond, quatre colonnettes, chapiteau à feuilles
function pillar(h, whole = true) {
  const g = [lathe([...PILIER, [1, h - 1.5], ...(whole ? [[1.12, h - 1.35], [1.05, h - 1.2], [1.45, h - 0.35], [1.62, h - 0.3], [1.62, h], [0, h]] : [[0.8, h - 1.3], [0, h - 1.4]])], 18)];
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, x = Math.cos(a) * 1.08, z = Math.sin(a) * 1.08; g.push(new THREE.CylinderGeometry(0.27, 0.27, h - (whole ? 2 : 2 + i * 0.35), 9).translate(x, h / 2 - (whole ? 0 : 0.5 + i * 0.17), z)); }
  if (whole) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; g.push(new THREE.SphereGeometry(0.24, 7, 6).scale(1, 1.6, 1).translate(Math.cos(a) * 1.27, h - 0.78, Math.sin(a) * 1.27)); }
  return join(g);
}

export function abbaye(q, { std, shader }) {
  const { N, X, mesh, scatter, spots, deal, many, edge, half, track, def, r, group, movers, LOW } = q, T = THREE, L = track.length;
  const at = (x, z) => track.terrain(x, z);
  const taken = [], reserve = (x0, x1, z0, z1) => taken.push([x0, x1, z0, z1]), free = (x, z, m = 0) => !taken.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m);
  const site = (x, z) => x > -112 && x < 104 && z > -44 && z < 88; // l'enclos des ruines : pelouse, pas de forêt

  // --- Sol, routes, eau
  const earth = X.rough([104, 86, 58], [160, 136, 96], { freq: 7, seed: 101 }), green = X.grass([54, 92, 34], [140, 168, 70], 102);
  const base = shader(q, { patch: 0.25, tint: [1, 1, 0.92], shadeFrom: 22 });
  q.ground(green, earth, (x, z, y, d) => { const s = base(x, z, y, d); return site(x, z) || (x < 30 && x > -70 && z > 80 && z < 112) ? { blend: s.blend * 0.4, color: [1.02, 1.04, 0.92].map((k) => k * (0.92 + 0.12 * X.hills(x, z, 9, 21))) } : s; });
  const setts = X.settRoad(103), dirt = X.dirtRoad([128, 104, 72], [184, 158, 116], { leaves: [[112, 128, 50], [176, 140, 60]], seed: 104 });
  const warm = [2.3, 1.95, 1.45]; // pavés de la même pierre que les murs
  q.road(setts, 0, 0.098, 15, warm); q.road(dirt, 0.098, 0.43); q.road(setts, 0.43, 1, 15, warm);
  q.water(0x4f7a78, 0.88);

  // --- Matières
  const stoneT = X.stone([226, 194, 134], 105), gold = N.solid(stoneT, { side: T.DoubleSide }), pale = N.solid(X.stone([236, 214, 168], 106), { side: T.DoubleSide });
  const slate = std(X.roofTiles([92, 96, 108], 107)), wood = std(X.planks([98, 70, 44], [156, 116, 74], 108)), dark = new T.MeshStandardMaterial({ color: 0x241d18, roughness: 0.8 });
  const iron = new T.MeshStandardMaterial({ color: 0x2c2a2a, metalness: 0.6, roughness: 0.5 }), copper = new T.MeshStandardMaterial({ color: 0xc8703c, metalness: 0.75, roughness: 0.28, envMapIntensity: 2.2 });
  const flame = new T.MeshBasicMaterial({ color: 0xffb95a });
  q.furniture({ wood, cloth: { post: gold, color: '#5a4a8c' } });
  // Pose une forme faite dans le plan xy : ry la tourne, y suit le terrain ou est donné
  const put = (geo, x, z, ry = 0, mat = gold, y = at(x, z), o) => { const m = mesh(geo, mat, o); m.position.set(x, y, z); m.rotation.y = ry; return m; };

  // --- L'église : nef entre deux rangées de piliers, arcades en partie tombées
  const bay = 9, x0 = -92, side = half + def.margin + 2.9, floor = 1.45, whole = [], stumps = [], arches = [];
  // 1 : pilier entier ; l'arcade i relie les piliers i et i + 1
  const up = { [-1]: [1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1], 1: [0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1] };
  for (const k of [-1, 1]) up[k].forEach((full, i) => {
    (full ? whole : stumps).push({ x: x0 + i * bay, y: floor, z: k * side, ry: (i % 4) * Math.PI / 2, s: 1, sy: full ? 1 : 0.55 + r() * 0.6 });
    if (full && up[k][i + 1]) arches.push([k, i]);
  });
  const H = 7.6;
  scatter(pillar(H), gold, whole); scatter(pillar(4.6, false), gold, stumps);
  for (const [k, i] of arches) { // l'arc, et ce qui reste du mur au-dessus
    const c = x0 + (i + 0.5) * bay, lone = !up[k][i - 1] || !up[k][i + 2], h = lone ? 13.4 : 15.5 + (i % 3) * 1.6, w = bay / 2;
    const shape = [[-w, H], ...ogive(w - 0.95, H + 0.5, H + 4.4, H).slice(0), [w, H]], n = 8;
    for (let j = 0; j <= n; j++) { const x = w - (j / n) * bay, slope = lone ? (!up[k][i - 1] ? -1 : 1) * x * -0.42 : 0; shape.push([x, Math.max(H + 4.9, h + slope + 1.7 * (noise(j * 0.8 + 40, i * 2 + k, 9) - 0.5))]); }
    const s = trace(shape, new T.Shape());
    if (!lone) s.holes.push(trace(ogive(0.75, h - 2.6, h - 1.5, H + 5.2))); // fenêtre haute
    const g = new T.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 1 }).translate(0, 0, -0.75);
    put(weather(g), c, k * side, 0, gold, floor);
    put(join([rib(w - 0.95, H + 0.5, H + 4.4, 0.24)]), c, k * (side - 0.85), 0, pale, floor);
  }
  // Doubleaux restés debout en travers de la nef : on passe dessous
  for (const i of [1, 7, 12]) put(join([rib(side, H, 17.6, 0.62), rib(side - 0.4, H - 0.2, 17, 0.36)]), x0 + i * bay, 0, Math.PI / 2, pale, floor);
  // Murs des bas-côtés, ruinés
  for (const [k, a, b, h, seed] of [[-1, -92, -52, 7, 2], [-1, -40, 26, 5.2, 3], [1, -84, -30, 5, 4], [1, -18, 30, 7.4, 5]]) {
    const windows = []; for (let x = a + 5; x < b - 3; x += bay) windows.push(ogive(1.1, 3.4, 4.6, 1.7, x));
    const top = (x) => h * (0.72 + 0.5 * noise(x * 0.13 + 30, seed, 11));
    put(weather(wall(a, b, (x) => Math.max(top(x), windows.some((o) => x > o[0][0] - 1.6 && x < o.at(-1)[0] + 1.6) ? 6 : 0), 1.1, { holes: windows, seed })), 0, k * 21, 0, gold, floor - 0.1);
  }
  // Façade ouest, par où l'on entre dans la nef
  put(weather(wall(-15.4, 23, (x) => 21 - Math.abs(x) * 0.62 - (x < -9 ? (-9 - x) * 1.5 : 0), 2, { doors: [ogive(11.6, 6.5, 13.8, -1.5)], holes: [ogive(1.3, 5.2, 7, 1.5, 17.4), circle(0, 16.9, 1.7, 24)], seed: 6 })), x0 - 4, 0, Math.PI / 2, gold, floor);
  put(join([rib(11.7, 6.5, 13.9, 0.42)]), x0 - 5.2, 0, Math.PI / 2, pale, floor);
  // Transept nord : la rosace, au-dessus de la porte par où sort la route
  { const x = 56, z = -46, R = 6.2, y = 1.7, cy = 21.2;
    put(weather(wall(-19, 19, (u) => 31.5 - Math.abs(u) * 0.75 - (u < -9 ? (-9 - u) * 0.9 : 0), 2.4, { doors: [ogive(11.8, 6.4, 13.2, -1.5)], holes: [circle(0, cy, R), ogive(0.9, 9, 10.4, 5, -15.4), ogive(0.9, 9, 10.4, 5, 15.4)], seed: 7 })), x, z, 0, gold, y);
    const w = join([rose(R)], { moss: 0.2 }).translate(0, cy, 0); put(w, x, z + 0.5, 0, pale, y);
    put(join([rib(11.9, 6.4, 13.3, 0.45)]), x, z + 1.3, 0, pale, y); put(join([rib(11.9, 6.4, 13.3, 0.45)]), x, z - 1.3, 0, pale, y);
    // Murs du transept, est et ouest, qui rejoignent la nef
    put(weather(wall(-13, 11, (u) => 17 - (u + 13) * 0.42, 1.6, { holes: [ogive(1.3, 9, 11, 4, -7), ogive(1.3, 8, 10, 4, 0)], seed: 8 })), x - 17.5, z + 14, -Math.PI / 2, gold, y);
    put(weather(wall(-13, 7, (u) => 15 - (u + 13) * 0.5, 1.6, { holes: [ogive(1.3, 8.4, 10.4, 4, -7)], seed: 9 })), x + 17.5, z + 14, -Math.PI / 2, gold, y);
    reserve(x - 21, x + 21, z - 5, z + 28);
  }
  // Chœur : cinq pans de murs percés de hautes fenêtres
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.62, R = 14.5, cx = 78, x = cx + Math.cos(a) * R, z = Math.sin(a) * R + 2;
    put(weather(wall(-4.7, 4.7, () => [13, 18.5, 20, 17, 9.5][i], 1.5, { holes: [ogive(1.35, [9, 13, 14, 12, 6][i], [10.6, 15.6, 16.8, 14.4, 7.4][i], 3.2)], seed: 10 + i })), x, z, Math.PI / 2 - a, gold, at(cx, 2));
    if (i < 4) { const b = a + 0.31; put(join([lathe([[1.3, -1.5], [1.3, 0.6], [0.95, 0.9], [0.85, 12], [1.15, 12.6], [0.4, 14.4], [0, 14.5]], 8)]), cx + Math.cos(b) * (R + 1), Math.sin(b) * (R + 1) + 2, b, gold, at(cx, 2)); }
  }
  put(join([box(5, 1.1, 2.2, 0, 0.55, 0), box(5.6, 0.3, 2.8, 0, 1.2, 0), box(9, 0.4, 7, 0, 0, 0)]), 82, 2, Math.PI / 2, pale); // l'autel
  reserve(64, 97, -17, 21); reserve(-100, 34, -23, 23);

  // --- La fontaine Mathilde : la route en fait le tour avant d'entrer dans la nef
  { const x = -104.5, z = 18, y = at(x, z) - 0.05, g = new T.Group(); g.position.set(x, y, z); g.scale.set(1.15, 1.6, 1.15); group.add(g); reserve(x - 6.6, x + 6.6, z - 6.6, z + 6.6);
    const oct = (R, h, y0) => new T.CylinderGeometry(R, R * 1.04, h, 8).translate(0, y0 + h / 2, 0), ring = lathe([[3.7, -0.5], [4.5, -0.5], [4.5, 0.95], [4.72, 1], [4.72, 1.25], [3.62, 1.25], [3.62, 1], [3.7, 0.95], [3.7, -0.5]], 8).toNonIndexed();
    ring.computeVertexNormals();
    mesh(join([oct(5.7, 0.35, -0.2), ring, lathe([[1.1, -0.2], [0.75, 0.5], [0.5, 1.3], [0.46, 2.5], [0.8, 2.75], [1.9, 3.05], [2.05, 3.35], [1.85, 3.35], [1.6, 3.15], [0.4, 3.05], [0.34, 4.1], [0.55, 4.3], [1.02, 4.5], [1.1, 4.72], [0.95, 4.7], [0.2, 4.55], [0.24, 5.2], [0, 5.3]], 20)], { moss: 0.55 }), pale, { parent: g });
    const n = X.waterNormals(); n.repeat.set(3, 3);
    const water = new T.MeshStandardMaterial({ color: 0x5fb4c4, roughness: 0.08, normalMap: n, normalScale: new T.Vector2(0.7, 0.7), transparent: true, opacity: 0.9, envMapIntensity: 2.6 });
    for (const [R, h] of [[3.8, 0.98], [1.88, 3.27], [0.96, 4.66]]) { const m = mesh(new T.CircleGeometry(R, 24).rotateX(-Math.PI / 2), water, { parent: g, cast: false }); m.position.y = h; }
    // Filets d'eau : ils tombent de vasque en vasque, la texture défile
    const flow = X.panel(64, 128, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(${225 + r() * 30},250,255,${0.25 + r() * 0.6})`; c.fillRect(r() * w, r() * h, 1.5 + r() * 4, 14 + r() * 34); } });
    flow.wrapS = flow.wrapT = T.RepeatWrapping; flow.repeat.set(1, 1);
    const jet = new T.MeshBasicMaterial({ map: flow, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0.85 }), falls = [];
    const arc = (a, r0, h0, r1, h1, w) => { const pos = [], uv = [], ix = [], c = Math.cos(a), s = Math.sin(a); for (let i = 0; i <= 8; i++) { const t = i / 8, d = r0 + (r1 - r0) * t, h = h0 + 0.18 * Math.sin(t * Math.PI) * (h0 - h1) * 0.4 + (h1 - h0) * t * t; for (const k of [-1, 1]) { pos.push(c * d - s * k * w, h, s * d + c * k * w); uv.push((k + 1) / 2, 1 - t); } if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); } const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); f.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); f.setIndex(ix); return f; };
    for (let i = 0; i < 8; i++) falls.push(arc(i / 8 * 6.2832, 1.98, 3.36, 3, 1, 0.24));
    for (let i = 0; i < 6; i++) falls.push(arc(i / 6 * 6.2832 + 0.3, 1.05, 4.72, 1.55, 3.3, 0.16), arc(i / 6 * 6.2832, 0, 5.9, 0.75, 4.68, 0.13), arc(i / 6 * 6.2832, 0, 5.9, 0.02, 5.2, 0.13));
    const m = mesh(mergeGeometries(falls), jet, { parent: g, cast: false, receive: false }); m.renderOrder = 4;
    movers.push((t) => { flow.offset.y = (t * 1.5) % 1; n.offset.set(t * 0.08, t * 0.11); });
    // Panneau, tourné vers les karts qui sortent du cloître
    const plate = X.panel(512, 128, (c, w, h) => { c.fillStyle = '#5a4a8c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f0dfae'; c.lineWidth = 9; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#ffe9a8'; c.font = '600 54px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Fontaine Mathilde', w / 2, h / 2 + 4, w - 50); });
    const sign = new T.Group(), p = track.point(0.87 * L, -half - def.margin - 1.6); sign.position.set(p.x, at(p.x, p.z), p.z); sign.rotation.y = Math.PI / 2 + 0.3; group.add(sign);
    mesh(new T.PlaneGeometry(5.2, 1.3).translate(0, 2.7, 0.09), new T.MeshStandardMaterial({ map: plate, roughness: 0.7 }), { parent: sign }); mesh(mergeGeometries([box(5.4, 1.5, 0.14, 0, 2.7, 0), box(0.2, 4, 0.2, -2, 1, -0.1), box(0.2, 4, 0.2, 2, 1, -0.1)]), wood, { parent: sign });
  }

  // --- Le cloître : la route fait la galerie, l'arcade borde le jardin intérieur
  const gx0 = -78, gx1 = 4, gz0 = 47.2, gz1 = 62.8, cell = 4.1;
  const module = (() => { // une travée : deux petits arcs et un quatre-feuilles sous un arc brisé
    const s = trace([[-cell / 2, 0.9], [cell / 2, 0.9], [cell / 2, 5.9], [-cell / 2, 5.9]], new T.Shape());
    for (const x of [-0.88, 0.88]) s.holes.push(trace(ogive(0.72, 3, 3.95, 1.05, x)));
    s.holes.push(trace(circle(0, 4.55, 0.52, 18)));
    const wallet = new T.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1 }).translate(0, 0, -0.25);
    const g = [wallet, box(cell, 2, 0.8, 0, 0, 0), box(cell, 0.35, 0.95, 0, 6.05, 0), box(0.7, 6.4, 1.25, -cell / 2, 2.8, 0)];
    for (const x of [-1.72, 0, 1.72]) g.push(new T.CylinderGeometry(0.15, 0.15, 1.9, 9).translate(x, 2.05, 0.3), new T.SphereGeometry(0.22, 8, 6).translate(x, 3, 0.3));
    return join(g);
  })();
  const row = [], low = [], nx = Math.round((gx1 - gx0) / cell), nz = Math.round((gz1 - gz0) / cell);
  const gone = new Set([4, 5, 11, 27, 28, 33]); let id = 0; // travées tombées
  const add = (x, z, ry) => (gone.has(id++) ? low : row).push({ x, y: 1.35, z, ry, s: 1 });
  for (let i = 0; i < nx; i++) add(gx0 + (i + 0.5) * cell, gz0, Math.PI);
  for (let i = 0; i < nx; i++) add(gx0 + (i + 0.5) * cell, gz1, 0);
  for (let i = 0; i < nz; i++) { add(gx0, gz0 + (i + 0.5) * cell, -Math.PI / 2); add(gx1, gz0 + (i + 0.5) * cell, Math.PI / 2); }
  scatter(module, gold, row); scatter(join([box(cell, 2, 0.8, 0, 0, 0), box(0.7, 3.4, 1.2, -cell / 2, 0.9, 0), box(0.9, 0.6, 0.7, 0.6, 1.25, 0)]), gold, low);
  // Mur extérieur des galeries, avec des enfeus, et la salle capitulaire à l'est
  for (const [a, b, z, seed] of [[-74, -40, 87.5, 21], [-30, 4, 87.5, 22]]) {
    const holes = []; for (let x = a + 5; x < b - 3; x += 8) holes.push(ogive(1.7, 3, 4.8, 0.4, x));
    put(weather(wall(a, b, (x) => 6.6 + 2.6 * noise(x * 0.12 + 20, seed, 12), 1.2, { doors: [], holes, seed })), 0, z, 0, gold, 1.3); reserve(a - 1, b + 1, z - 2, z + 2);
  }
  // Jardin des simples : carrés de buis, allées de gravier, puits au milieu
  { const gravel = std(X.rough([176, 158, 124], [216, 200, 166], { freq: 9, seed: 109 })), plan = [], hedge = [];
    const cx = (gx0 + gx1) / 2, cz = (gz0 + gz1) / 2;
    plan.push(box(gx1 - gx0 - 3, 0.1, 1.7, cx, 1.42, cz), box(1.7, 0.1, gz1 - gz0 - 2, cx, 1.42, cz), box(1.5, 0.1, gz1 - gz0 - 2, cx - 20, 1.42, cz), box(1.5, 0.1, gz1 - gz0 - 2, cx + 20, 1.42, cz));
    mesh(join(plan, { moss: 0 }), gravel, { cast: false });
    const box1 = N.foliage(X.leafCluster([[58, 98, 40], [84, 124, 50]], { seed: 110, len: 24, count: 170 }), { sway: 0.01 });
    for (const bx of [-30, -10, 10, 30]) for (const s of [-1, 1]) for (let i = 0; i <= 15; i++) for (const e of [-1, 1]) hedge.push({ x: cx + bx - 7.5 + i, y: 1.3, z: cz + s * 3.9 + e * 2.3, ry: r() * 6, s: 0.55, sy: 0.5 });
    scatter(N.bush(111, { radius: 1, cards: 12, size: 1.3, lumps: 1 }), box1, hedge, { cast: false });
    const beds = []; for (let i = 0; i < 260 * many; i++) beds.push({ x: cx + [-30, -10, 10, 30][i % 4] + (r() - 0.5) * 14, y: 1.35, z: cz + (i % 8 < 4 ? 1 : -1) * 3.9 + (r() - 0.5) * 3.4, ry: r() * 6, s: 0.7 + r() * 0.5 });
    [[[214, 120, 220], [150, 110, 220]], [[250, 214, 80], [250, 250, 240]], [[232, 96, 90], [250, 170, 190]]].forEach((flowers, i) => scatter(N.grassTuft(1, 1), N.foliage(X.tuft([[92, 130, 60]], { seed: 112 + i, blades: 22, flowers }), { sway: 0.1 }), beds.filter((_, j) => j % 3 === i), { cast: false }));
    put(join([lathe([[1.5, -0.5], [1.5, 1], [1.65, 1.05], [1.65, 1.3], [1.15, 1.3], [1.15, 0.2], [0, 0.2]], 18)]), cx, cz, 0, pale, 1.4);
    const hoop = [new T.TorusGeometry(1.35, 0.07, 6, 20, Math.PI).translate(0, 1.4 + 1.3, 0)]; mesh(mergeGeometries(hoop), iron).position.set(cx, 0, cz);
    reserve(gx0 - 2, gx1 + 2, gz0 - 2, gz1 + 2);
  }

  // --- Les caves voûtées : un tunnel de pierre sous la butte
  const w = half + 1.1, [s0, s1] = def.tunnels[0].map((f) => f * L), roof = def.roof;
  const arch = Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (i / 16), x = -Math.cos(a); return [Math.sign(x) * w * Math.abs(x) ** 0.5, 7.4 * Math.sin(a) ** 0.55 - 0.5, i / 2.6]; });
  const brick = std(X.bricks([196, 150, 96], 113), { side: T.DoubleSide, emissive: 0x4a2c10, emissiveIntensity: 0.55 }), ribs = [], lights = [], brackets = [];
  const turf = std({ map: green.map }, { side: T.DoubleSide }), parts = Math.round((s1 - s0) / 25);
  for (let i = 0; i < parts; i++) {
    const a = s0 + i / parts * (s1 - s0), b = s0 + (i + 1) / parts * (s1 - s0);
    mesh(ribbon(track, a, b, arch, 5), brick, { cast: false });
    mesh(ribbon(track, a, b, [[-half - 12, roof - 3.6, 0], [-half - 7, roof - 0.1, 0.9], [-half - 3, roof + 0.7, 1.6], [0, roof + 1.2, 2.4], [half + 3, roof + 0.7, 3.2], [half + 7, roof - 0.1, 3.9], [half + 12, roof - 3.6, 4.8]], 9), turf);
  }
  for (let s = s0 + 5; s < s1 - 3; s += 8) ribs.push(ribbon(track, s, s + 1.1, arch.map(([x, y, u]) => [x * 0.955, y * 0.955, u]), 4), ribbon(track, s - 0.01, s + 0.04, arch.flatMap(([x, y, u]) => [[x * 0.955, y * 0.955, u]]), 4));
  mesh(mergeGeometries(ribs), std(stoneT, { side: T.DoubleSide, emissive: 0x5a3c18, emissiveIntensity: 0.6 }), { cast: false });
  
  const barrel = (() => { const k = lathe([[0, 0], [0.82, 0], [0.86, 0.02], [1.05, 0.7], [1.1, 1.2], [1.05, 1.7], [0.86, 2.38], [0.82, 2.4], [0, 2.4]], 18), h = [0.25, 0.75, 1.65, 2.15].map((y) => new T.TorusGeometry(y < 0.5 || y > 2 ? 0.95 : 1.07, 0.05, 5, 22).rotateX(Math.PI / 2).translate(0, y, 0)); return { body: k.rotateX(Math.PI / 2), hoops: mergeGeometries(h).rotateX(Math.PI / 2) }; })(); // couché, le fond vers -z
  const casks = [];
  for (let s = s0 + 9.5; s < s1 - 4; s += 8) for (const k of [-1, 1]) {
    const p = track.point(s, k * (w - 1)), h = track.heading(s); lights.push({ x: p.x, y: p.y + 4.9, z: p.z, s: 1 }); brackets.push({ x: p.x, y: p.y + 4.5, z: p.z, ry: h });
    for (let i = 0; i < 2; i++) { const b = track.point(s + 1.6 + i * 2.3, k * (w + 1.95)); casks.push({ x: b.x, y: b.y + 1, z: b.z, ry: h + k * Math.PI / 2 }); }
  }
  scatter(new T.SphereGeometry(0.26, 10, 8), flame, lights, { cast: false, receive: false }); scatter(mergeGeometries([box(0.5, 0.08, 0.5, 0, 0, 0), box(0.06, 0.9, 0.06, 0.2, 0.4, 0.2), box(0.06, 0.9, 0.06, -0.2, 0.4, -0.2), box(0.5, 0.08, 0.5, 0, 0.85, 0)]), iron, brackets, { cast: false });
  for (const [s, dir] of [[s0, -1], [s1, 1]]) { // entrées : façade de pierre et enseigne
    const p = track.point(s), h = track.heading(s) + (dir > 0 ? 0 : Math.PI), W = half + 16;
    const door = arch.map(([x, y]) => [x, Math.max(-1.5, y)]); door.unshift([-w, -1.5]); door.push([w, -1.5]);
    put(weather(wall(-W, W, (x) => 13 * (1 - (Math.abs(x) / W) ** 2.6 * 0.72), 2.2, { doors: [door], holes: [ogive(1, 4.4, 5.8, 2, -14), ogive(1, 4.4, 5.8, 2, 14)], seed: 30 + dir })), p.x, p.z, h, gold, p.y);
    const g = new T.Group(); g.position.copy(p); g.rotation.y = h; group.add(g);
    const plate = X.panel(1024, 200, (c, bw, bh) => { c.fillStyle = '#2c1c12'; c.fillRect(0, 0, bw, bh); c.strokeStyle = '#d8a94a'; c.lineWidth = 12; c.strokeRect(14, 14, bw - 28, bh - 28); c.fillStyle = '#ffd878'; c.font = '600 112px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LES CAVES D’ORVA', bw / 2, bh / 2 + 8, bw - 90); });
    const m = mesh(new T.PlaneGeometry(10.4, 2.03), new T.MeshStandardMaterial({ map: plate, roughness: 0.7, emissive: 0xffffff, emissiveMap: plate, emissiveIntensity: 0.25 }), { parent: g, cast: false }); m.position.set(0, 8.9, 1.36);
    // Tonneaux empilés de part et d'autre
    for (const k of [-1, 1]) for (const [u, y] of [[0, 1], [2.2, 1], [4.4, 1], [1.1, 2.9], [3.3, 2.9], [2.2, 4.8]]) { const b = track.point(s + dir * 3.8, k * (edge + 2.4 + u)); casks.push({ x: b.x, y: at(b.x, b.z) + y, z: b.z, ry: h }); }
  }
  scatter(barrel.body, wood, casks); scatter(barrel.hoops, iron, casks, { cast: false });
  { const a = track.point(s0), b = track.point(s1); reserve(Math.min(a.x, b.x) - 9, Math.max(a.x, b.x) + 9, 92, 138); }
  // Cuves de cuivre de la brasserie, à la sortie des caves
  for (const [x, z] of [[-84, 94], [-76, 96]]) { put(lathe([[2.6, -0.4], [2.6, 1.6], [2.75, 1.7], [2.6, 2.4], [1.9, 3.3], [0.8, 4], [0.5, 4.6], [0.46, 7], [0.62, 7.1], [0, 7.2]], 28), x, z, 0, copper); reserve(x - 4, x + 4, z - 4, z + 4); }

  // --- Pont de pierre sur l'étang
  { const [a, b] = def.bridges[0].map((f, i) => f * L + (i ? 2 : -2)), deck = std(setts, { side: T.DoubleSide }), rail = [], piers = [];
    mesh(ribbon(track, a, b, [[-half, 0.05, 0.03], [-half / 2, 0.06, 0.25], [0, 0.06, 0.5], [half / 2, 0.06, 0.75], [half, 0.05, 0.97]], 15), deck, { cast: false }).renderOrder = 2;
    deck.color.setRGB(...warm);
    const plain = std(stoneT, { side: T.DoubleSide });
    for (const k of [-1, 1]) mesh(ribbon(track, a, b, [[k * (half - 0.35), 0, 0], [k * (half - 0.35), 0.95, 0.25], [k * (half - 0.45), 1.05, 0.3], [k * (half + 0.45), 1.05, 0.5], [k * (half + 0.3), 0.95, 0.55], [k * (half + 0.3), -1.1, 1]], 5), plain);
    mesh(ribbon(track, a, b, [[-half - 0.3, -1.1, 0], [half + 0.3, -1.1, 3]], 5), plain);
    for (let s = a + 7; s < b - 3; s += 7.5) { const p = track.point(s); piers.push({ x: p.x, y: p.y - 9, z: p.z, ry: track.heading(s) }); for (const k of [-1, 1]) rail.push({ x: track.point(s, k * half).x, y: p.y + 0.9, z: track.point(s, k * half).z, ry: track.heading(s) }); }
    scatter(join([box(half * 2 + 1.4, 8, 1.7, 0, 4, 0), box(half * 2 + 2.2, 0.5, 2.3, 0, 7.8, 0)]), gold, piers); scatter(join([box(1.2, 1.5, 1.2, 0, 0, 0), new T.SphereGeometry(0.5, 12, 9).translate(0, 1.1, 0)]), gold, rail);
  }
  // Le pont écroulé : deux culées de pierre au bord du ruisseau
  for (const { a, b } of track.gaps) for (const [s, dir] of [[a, -1], [b, 1]]) {
    const p = track.point(s + dir * 0.7), h = track.heading(s);
    put(join([box(half * 2 + 7, 15, 2.6, 0, -7.65, 0), box(1.5, 2.4, 2.4, -half - 2.6, 0.9, 0), box(1.5, 1.5, 2.4, half + 2.6, 0.5, 0), box(3, 0.8, 1.2, -4, -1, -dir * 1.2 * -1), box(2.4, 0.7, 1.4, 3, -2, -dir * -1.3)]), p.x, p.z, h, gold, p.y);
  }

  // --- L'abbaye neuve, dorée, au fond à l'ouest : longue façade, pignon à grande baie, clocher
  { const g = new T.Group(), bx = -178, bz = 26; g.position.set(bx, at(-171, bz) + 0.3, bz); g.rotation.y = Math.PI / 2; group.add(g); reserve(bx - 26, bx + 24, bz - 62, bz + 62);
    const big = [], windows = [], roofs = [];
    const gable = (W, h, top, z, depth, holes) => new T.ExtrudeGeometry((() => { const s = trace([[-W, -2], [W, -2], [W, h], [0, top], [-W, h]], new T.Shape()); for (const o of holes) s.holes.push(trace(o)); return s; })(), { depth, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 1 }).translate(0, 0, z);
    big.push(gable(10.5, 20, 31, 1, 4, [ogive(3.6, 17, 22, 3)]));
    for (const x of [-8.6, 8.6]) big.push(box(2.2, 24, 3.4, x, 11, 4.4), lathe([[1.5, 0], [0, 4.6]], 4).rotateY(Math.PI / 4).translate(x, 23, 4.4));
    for (const k of [-1, 1]) { big.push(box(42, 12, 14, k * 31, 5, -4)); for (let i = 0; i < 9; i++) { windows.push(box(1.5, 2.6, 0.3, k * (13.5 + i * 4.4), 8, 3.05), box(1.7, 3, 0.3, k * (13.5 + i * 4.4), 2.8, 3.05)); big.push(box(0.9, 11, 0.8, k * (15.7 + i * 4.4), 4.5, 3.2)); }
      const s = trace([[-8, 0], [8, 0], [0, 7.5]], new T.Shape()); roofs.push(new T.ExtrudeGeometry(s, { depth: 43, bevelEnabled: false }).rotateY(Math.PI / 2).translate(k * 31 - 21.5, 11, -4)); }
    big.push(box(8, 38, 8, 15, 17, -13)); windows.push(...[-1, 1].map((k) => box(1.5, 6, 0.3, 15 + k * 1.8, 30, -8.85))); roofs.push(lathe([[6.3, 36], [0, 49]], 4).rotateY(Math.PI / 4).translate(15, 0, -13));
    windows.push(box(7, 20, 0.3, 0, 12, 1.6), box(4, 5, 0.4, 0, 1, 5.2));
    mesh(join(big, { moss: 0.12, tile: 6 }), pale, { parent: g }); mesh(mergeGeometries(windows), new T.MeshStandardMaterial({ color: 0x2c3a48, roughness: 0.2, metalness: 0.3, envMapIntensity: 2 }), { parent: g, cast: false });
    mesh(mergeGeometries(roofs.map((o) => { const u = o.index ? o.toNonIndexed() : o, p = u.attributes.position, uv = u.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getY(i) / 4); u.computeVertexNormals(); return u; })), slate, { parent: g });
  }

  // --- Pierres tombées, le long des murs
  const rubble = []; for (let i = 0; i < 190 * many; i++) { const k = i % 2 ? 1 : -1, x = -92 + r() * 124, z = k * (half + def.margin + 3.2 + r() * 6.5); rubble.push({ x, y: at(x, z) + 0.1, z, ry: r() * 6, rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7, s: 0.35 + r() * 0.75 }); }
  scatter(join([new T.BoxGeometry(1.5, 0.9, 1)]), gold, rubble);
  scatter(join([lathe([[0, 0], [1, 0], [1, 1.3], [0, 1.3]], 14).rotateZ(Math.PI / 2)]), gold, [[-40, -16.5], [-37, -17.4], [2, 16.8], [-62, 16.6], [74, 24], [70, 26], [40, 22], [-10, -16.8]].map(([x, z]) => ({ x, y: at(x, z) + 0.8, z, ry: r() * 6, s: 0.95 })));

  // --- Lierre sur les murs, puis la forêt de Gaume
  const ivyT = X.leafCluster([[52, 92, 36], [78, 118, 44], [104, 128, 52]], { seed: 116, len: 34, count: 130 }), ivy = N.foliage(ivyT, { sway: 0.01 }), climb = [];
  const hang = (x, z, y0, y1, nx, nz, n) => { for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * r() ** 0.8, spread = 2.6 * (1.1 - (y - y0) / (y1 - y0 + 4)); climb.push({ x: x + nz * (r() - 0.5) * spread * 2 + nx * 0.2, y, z: z + nx * (r() - 0.5) * spread * 2 + nz * 0.2, ry: Math.atan2(nx, nz) + (r() - 0.5) * 0.5, rx: (r() - 0.5) * 0.4, rz: r() * 6, s: 1.1 + r() * 0.9 }); } };
  hang(-95, -17, 1, 11, -1, 0, 26); hang(-97.2, 13.6, 1, 8, -1, 0, 16); hang(40.5, -44.4, 2, 19, 0, 1, 40); hang(72.5, -44.4, 2, 13, 0, 1, 26); hang(41, -47.6, 2, 17, 0, -1, 26); hang(72, -47.6, 2, 13, 0, -1, 20);
  for (const o of whole.filter((_, i) => i % 4 === 1)) hang(o.x, o.z - Math.sign(o.z) * 1.1, 1, 8, 0, -Math.sign(o.z), 9);
  for (const [s, dir] of [[s0, -1], [s1, 1]]) { const h = track.heading(s) + (dir > 0 ? 0 : Math.PI); for (const k of [-1, 1]) { const p = track.point(s + dir * 1.3, k * 13); hang(p.x, p.z, 2, 11, Math.sin(h), Math.cos(h), 22); } }
  const sprig = new T.PlaneGeometry(1.5, 1.5); sprig.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(0.85), 3));
  scatter(sprig, ivy, climb, { cast: false, tint: 0.3 });

  const wild = (x, z) => free(x, z, 3) && !site(x, z) && !(x < -124 && z > -12 && z < 64), bark = N.solid(X.bark([84, 74, 62], [150, 138, 120], 117));
  [[[78, 122, 44], [108, 146, 54], [62, 102, 40]], [[126, 150, 56], [156, 160, 62], [98, 128, 48]], [[170, 146, 54], [196, 158, 62], [120, 128, 50]]].forEach((colors, i) => {
    const leaf = N.foliage(X.leafCluster(colors, { seed: 118 + i, len: 46, count: 90, wide: 0.32 })), list = spots((i === 2 ? 90 : 210) * many, edge + 3.5, 95, { gap: 5.6, s: [0.85, 1.4], ok: wild });
    const t = N.broadTree(190 + i, { h: 13 + i * 1.5, radius: 0.5, spread: 4.8, blobs: 6, cards: 32, size: 3.3, roots: 0.4, bare: 0.5 });
    scatter(t.wood, bark, list); scatter(t.leaves, leaf, list, { tint: 0.25 });
  });
  const firLeaf = N.foliage(X.fir([64, 100, 56]), { sway: 0.015, cut: 0.35 });
  deal(spots(230 * many, edge + 6, 95, { gap: 4.6, s: [0.85, 1.5], ok: wild }), 2).forEach((list, i) => { const t = N.firTree(196 + i, { h: 13 + i * 3, spread: 3 }); scatter(t.wood, bark, list); scatter(t.leaves, firLeaf, list, { tint: 0.3 }); });
  // Quelques grands arbres isolés dans l'enclos, sur la butte des caves et derrière le chœur
  { const list = [[104, 34], [96, 46], [58, 40], [44, 56], [62, 62], [-2, -34], [-34, -36], [-70, -38], [-104, -26], [-48, 133], [-22, 97], [-10, 132], [6, 97], [48, 88]].map(([x, z]) => ({ x, y: at(x, z) - 0.1, z, ry: r() * 6, s: 0.8 + r() * 0.3 })), t = N.broadTree(199, { h: 13, radius: 0.55, spread: 5, blobs: 7, cards: 32, size: 3.2, roots: 0.4, bare: 0.45 });
    scatter(t.wood, bark, list); scatter(t.leaves, N.foliage(X.leafCluster([[92, 134, 50], [130, 156, 60], [72, 110, 42]], { seed: 122, len: 44, count: 95 })), list, { tint: 0.2 }); }
  const shrub = N.foliage(X.leafCluster([[84, 122, 48], [124, 140, 58], [66, 98, 42]], { seed: 123, len: 34, count: 110 }));
  deal(spots(230 * many, edge + 1, 45, { gap: 2.4, s: [0.6, 1.3], ok: wild }), 2).forEach((list, i) => scatter(N.bush(200 + i, { radius: 1.15 }), shrub, list, { tint: 0.3 }));
  deal(spots(420 * many, half + 1.6, 40, { s: [0.6, 1.2], ok: wild }), 2).forEach((list, i) => scatter(N.rosette(204 + i, { count: 9, len: 1.2, wide: 0.3 }), N.foliage(X.frond([92, 136, 52], { seed: 124, pairs: 34, wide: 0.05 })), list, { cast: false, tint: 0.35 }));
  const lawn = (x, z) => free(x, z, 0) || (Math.abs(z) < 23 && x > -90 && x < 34); // l'herbe pousse aussi dans l'église
  const inTunnel = (x, z) => track.cutAt(track.project(x, z).s) && track.distance(x, z) < half + 6;
  scatter(N.grassTuft(1, 0.55), N.foliage(X.tuft([[84, 126, 48], [142, 164, 74]], { seed: 125 }), { sway: 0.14 }), spots(6500 * many, half + 0.8, 30, { s: [0.5, 1.1], ok: (x, z) => lawn(x, z) && !inTunnel(x, z) }), { cast: false, tint: 0.3 });
  scatter(N.grassTuft(1, 0.8), N.foliage(X.tuft([[96, 134, 54]], { seed: 126, blades: 24, flowers: [[252, 250, 240], [250, 216, 84]] }), { sway: 0.14 }), spots(420 * many, half + 1.2, 30, { ok: (x, z) => lawn(x, z) && !inTunnel(x, z) }), { cast: false });
  deal(spots(90, edge + 1, 60, { s: [0.5, 1.8], sink: 0.25, ok: wild }), 2).forEach((list, i) => scatter(N.rock(i + 41, { moss: 0.9 }), N.solid(X.rough([140, 124, 96], [196, 178, 140], { freq: 5, seed: 127 })), list));
  // Nénuphars et roseaux de l'étang
  const pads = [], reeds = []; for (let i = 0; i < 900 && pads.length < 90; i++) { const x = 46 + r() * 64, z = 74 + r() * 62; if (at(x, z) < def.water - 0.5 && track.distance(x, z) > half + 1.5) pads.push({ x, y: def.water + 0.05, z, ry: r() * 6, s: 0.5 + r() * 0.7 }); }
  for (let i = 0; i < 2500 && reeds.length < 130; i++) { const x = 40 + r() * 80, z = 66 + r() * 80, y = at(x, z); if (y > def.water - 0.6 && y < def.water + 0.35 && track.distance(x, z) > edge + 1) reeds.push({ x, y, z, ry: r() * 6, s: 0.9 + r() * 0.7 }); }
  scatter(new T.CircleGeometry(1, 16, 0.3, 5.7).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x5f9a48, roughness: 0.6 }), pads, { cast: false, tint: 0.3 }); scatter(N.grassTuft(1.2, 2.2), N.foliage(X.tuft([[112, 140, 64], [150, 150, 84]], { seed: 128 }), { sway: 0.08 }), reeds, { tint: 0.2 });
}
