// Bâtiments et ouvrages du circuit inspiré de Charleroi : corons, beffroi, chevalement, haut-fourneau, métro, péniche.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Shape } from './nature.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Boîte dont la texture garde la même échelle partout ; r : arêtes adoucies
export function block(w, h, d, x = 0, y = 0, z = 0, { tile = 3, r = 0.06, ry = 0, rx = 0, rz = 0 } = {}) {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3)) : new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, uv = [];
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay > ax && ay > az) uv.push(p.getX(i) / tile, p.getZ(i) / tile);
    else if (ax > az) uv.push(p.getZ(i) / tile, p.getY(i) / tile);
    else uv.push(p.getX(i) / tile, p.getY(i) / tile);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
}
const merge = (list) => mergeGeometries(list.map((g) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
  return o;
}));
export const pipe = (points, r, seg = 10, scale = 3) => new Shape().tube(points.map((p) => V(...p)), points.map(() => r), seg, { scale, turns: 2 }).build();
const lathe = (profile, seg = 32) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// Maison : façade vers +Z, posée au sol, largeur 6
export function house() {
  const w = 6, h = 6.4, d = 8, top = 3.1, eave = 0.35;
  const facade = new THREE.PlaneGeometry(w, h).translate(0, h / 2, d / 2 + 0.01);
  const gable = new THREE.BufferGeometry(); // pignons
  const gp = [], gu = [];
  for (const s of [-1, 1]) {
    const pts = [[s * w / 2, h, d / 2], [s * w / 2, h, -d / 2], [s * w / 2, h + top, 0]];
    if (s < 0) pts.reverse();
    for (const p of pts) { gp.push(...p); gu.push(p[2] / 3, p[1] / 3); }
  }
  gable.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gable.setAttribute('uv', new THREE.Float32BufferAttribute(gu, 2)); gable.computeVertexNormals();
  const walls = merge([block(w, h, d, 0, h / 2, 0, { r: 0 }), gable, block(0.9, 1.9, 0.9, w * 0.3, h + top * 0.9, -1.2), block(1.1, 0.2, 1.1, w * 0.3, h + top * 0.9 + 1, -1.2)]);
  const slope = Math.atan2(top, d / 2), len = Math.hypot(top, d / 2) + eave * 1.4, roofs = [];
  for (const s of [-1, 1]) roofs.push(block(w + 0.1, 0.16, len, 0, h + top / 2 - 0.02, s * (d / 4 + 0.12), { rx: s * slope, tile: 2.4, r: 0.04 }));
  const trim = merge([
    pipe([[-w / 2, h - 0.05, d / 2 + 0.42], [w / 2, h - 0.05, d / 2 + 0.42]], 0.11, 6), pipe([[w / 2 - 0.12, h - 0.1, d / 2 + 0.3], [w / 2 - 0.12, 0, d / 2 + 0.12]], 0.07, 6),
    block(1.6, 0.14, 0.3, -1.52, 3.62, d / 2 + 0.12, { r: 0 }), block(1.6, 0.14, 0.3, 1.52, 3.62, d / 2 + 0.12, { r: 0 }), block(1.8, 0.14, 0.3, -1.5, 0.94, d / 2 + 0.12, { r: 0 }), block(1.5, 0.22, 0.7, 1.45, 0.08, d / 2 + 0.3, { r: 0 }), // appuis et seuil
    block(1.6, 0.26, 0.16, -1.52, 5.6, d / 2 + 0.06, { r: 0 }), block(1.6, 0.26, 0.16, 1.52, 5.6, d / 2 + 0.06, { r: 0 }), block(1.8, 0.26, 0.16, -1.5, 2.9, d / 2 + 0.06, { r: 0 }), block(1.5, 0.26, 0.16, 1.45, 3, d / 2 + 0.06, { r: 0 }),
    lathe([[0.2, 0], [0.24, 0.1], [0.17, 0.5], [0.2, 0.7]], 10).translate(w * 0.3, h + top * 0.9 + 1.1, -1.2),
  ]);
  return { facade, walls, roof: merge(roofs), trim };
}

// Beffroi : haute tour de pierre à étages, horloge et couronnement de cuivre vert
export function belfry() {
  const stone = [block(26, 9, 16, 0, 4.5, -2, { tile: 6, r: 0.3 }), block(27, 0.9, 17, 0, 9.2, -2, { tile: 6, r: 0.25 })], dark = [], copper = [];
  for (let i = -2; i <= 2; i++) if (i) { dark.push(block(2, 4.4, 0.3, i * 4.6, 4.6, 6.05, { r: 0.1 }), block(2, 2.4, 0.3, i * 4.6, 1, 6.02, { r: 0.1 })); stone.push(block(0.8, 8.4, 0.8, i * 4.6 + 2.3, 4.2, 6.2, { tile: 6, r: 0.25 })); }
  let y = 0;
  for (const [w, h] of [[8.4, 26], [7.4, 9], [6, 6]]) {
    stone.push(block(w, h, w, 0, y + h / 2, 0, { tile: 6, r: 0.35 }), block(w + 0.7, 0.7, w + 0.7, 0, y + h, 0, { tile: 6, r: 0.3 }));
    for (const a of [0, 1, 2, 3]) for (const x of [-1, 0, 1]) dark.push(block(w * 0.13, h * 0.7, 0.2, x * w * 0.27, 0, w / 2 + 0.02, { r: 0.08 }).rotateY(a * Math.PI / 2).translate(0, y + h * 0.52, 0));
    y += h;
  }
  copper.push(lathe([[3.3, 0], [3.1, 0.6], [2.6, 1], [2.4, 2.4], [1.5, 3.4], [1.2, 4.8], [0.5, 5.8], [0.3, 7.4], [0.08, 10.5], [0, 10.6]], 20).translate(0, y, 0));
  dark.push(block(3, 5, 0.4, 0, 2.4, 4.3 + 1.9, { r: 0.2 }));
  return { stone: merge(stone), dark: merge(dark), copper: merge(copper), clock: 30.6 };
}

// Chevalement de mine : jambes en treillis et deux molettes (roues) qui tournent
export function headframe() {
  const steel = [], H = 24, leg = (a, b, r = 0.28) => steel.push(pipe([a, b], r, 8));
  const at = (t, sx, sz) => [sx * (3.2 - 1.3 * t), H * t, sz * (3 - 1.2 * t)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    leg(at(0, sx, sz), at(1, sx, sz));
    leg([sx * 3.4, 0, -13], [sx * 1.9, H, -1.6], 0.34); // jambes de force
  }
  for (let k = 0; k < 6; k++) {
    const a = k / 6, b = (k + 1) / 6;
    for (const s of [-1, 1]) {
      leg(at(a, -1, s), at(b, 1, s), 0.1); leg(at(a, 1, s), at(b, -1, s), 0.1); leg(at(a, s, -1), at(b, s, 1), 0.1); leg(at(a, s, 1), at(b, s, -1), 0.1);
      leg(at(b, -1, s), at(b, 1, s), 0.14); leg(at(b, s, -1), at(b, s, 1), 0.14);
    }
    if (k) leg([-3.4 + 1.5 * a, H * a, -13 + 11.4 * a], [3.4 - 1.5 * a, H * a, -13 + 11.4 * a], 0.12);
  }
  steel.push(block(6, 0.3, 6.4, 0, H, 0), block(4.6, 0.25, 5, 0, H + 6.4, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg([sx * 2, H, sz * 2.2], [sx * 2, H + 6.4, sz * 2.2], 0.12);
  const wheel = [new THREE.TorusGeometry(2.3, 0.16, 8, 40), new THREE.CylinderGeometry(0.3, 0.3, 0.6, 12).rotateX(Math.PI / 2)];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; wheel.push(pipe([[0, 0, 0], [Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0]], 0.055, 5)); }
  return { steel: merge(steel), wheel: merge(wheel), wheelY: H + 3 };
}

// Haut-fourneau, cowpers et tuyauterie
export function furnace() {
  const g = [lathe([[0, 0], [5.4, 0], [5.4, 3], [4.2, 3.4], [4.6, 8], [5, 11], [3.4, 22], [3.4, 24], [2.2, 27], [2.2, 30], [0, 30.4]], 28)];
  for (const y of [6, 11, 16, 23]) g.push(new THREE.TorusGeometry(y < 12 ? 5.4 : 4.6, 0.28, 8, 36).rotateX(Math.PI / 2).translate(0, y, 0), lathe([[4, 0], [6.6, 0], [6.6, 0.16], [4, 0.16]], 28).translate(0, y + 0.4, 0));
  for (let i = 0; i < 3; i++) g.push(lathe([[0, 0], [2.3, 0], [2.3, 15], [2.1, 16.4], [1.2, 17.6], [0, 18]], 22).translate(11 + i * 5.6, 0, -1), pipe([[11 + i * 5.6, 4, 1], [11 + i * 5.6, 4, 4.5], [5, 5, 4.6]], 0.55, 10));
  g.push(pipe([[0, 29, 0], [0, 35, 0], [3, 37, 0], [8, 32, -4], [13, 17, -8], [13, 6, -9]], 0.95, 14), pipe([[-2, 27, 0], [-12, 16, 3], [-24, 2, 6]], 1.1, 6));
  for (const [x, z] of [[-10, 3], [-18, 5]]) g.push(pipe([[x, 0, z], [x, 26 + x, z]], 0.3, 6));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.push(pipe([[Math.cos(a) * 6.2, 0, Math.sin(a) * 6.2], [Math.cos(a) * 5.6, 24, Math.sin(a) * 5.6]], 0.22, 6)); }
  return merge(g);
}
export const chimney = (h = 26) => merge([lathe([[1.9, 0], [1.75, 2], [1.7, 2.3], [1.15, h - 1.6], [1.42, h - 1.2], [1.42, h - 0.4], [1.2, h], [0.8, h], [0.8, h - 2]], 24)]);

// Halle industrielle à toit en dents de scie
export function hall(bays = 4) {
  const walls = [], roof = [], glass = [], w = 14, b = 7, h = 7;
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * b;
    walls.push(block(b, h, w, x, h / 2, 0, { r: 0 }));
    roof.push(block(Math.hypot(b, 3) + 0.2, 0.2, w + 0.6, x, h + 1.5, 0, { rz: Math.atan2(3, b), tile: 4 }));
    glass.push(block(0.16, 2.6, w - 0.6, x + b / 2 - 0.1, h + 1.4, 0));
    const tri = new THREE.BufferGeometry(), p = [], u = [];
    for (const s of [-1, 1]) { const q = [[x - b / 2, h, s * w / 2], [x + b / 2, h, s * w / 2], [x + b / 2, h + 3, s * w / 2]]; if (s < 0) q.reverse(); for (const v of q) { p.push(...v); u.push(v[0] / 3, v[1] / 3); } }
    tri.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); tri.computeVertexNormals();
    walls.push(tri);
    for (const s of [-1, 1]) glass.push(block(3.4, 3.6, 0.2, x, 3.8, s * (w / 2 + 0.02)));
  }
  return { walls: merge(walls), roof: merge(roof), glass: merge(glass) };
}
// Viaduc du métro léger, le long de X ; et sa rame
export function viaduct(length, y, spans) {
  const g = [block(length, 1.1, 7, 0, y, 0, { tile: 5, r: 0.2 }), block(length, 0.9, 0.25, 0, y + 0.9, 3.4, { tile: 5 }), block(length, 0.9, 0.25, 0, y + 0.9, -3.4, { tile: 5 })];
  for (const x of spans) g.push(lathe([[1.3, -8], [1.05, y * 0.6], [1.3, y - 1.4], [2.6, y - 0.5]], 18).translate(x, 0, 0));
  return merge(g);
}
export function tram() {
  const body = [], dark = [], band = [];
  for (const x of [-7.2, 7.2]) {
    body.push(block(13.6, 3, 2.6, x, 2, 0, { r: 0.45 }));
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) dark.push(block(2.1, 1.15, 0.08, x + i * 2.5, 2.45, s * 1.31));
    band.push(block(13.3, 0.5, 2.68, x, 1.15, 0, { r: 0.1 }));
    dark.push(block(11, 0.6, 2, x, 0.45, 0));
  }
  dark.push(block(1.4, 2.6, 2.2, 0, 1.9, 0), block(0.1, 1.2, 2.1, 14.02, 2.4, 0), block(0.1, 1.2, 2.1, -14.02, 2.4, 0));
  return { body: merge(body), dark: merge(dark), band: merge(band) };
}
export function barge() {
  const hull = new Shape(), pts = [], radii = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(V((t - 0.5) * 34, 0.1 + 1.1 * Math.max(0, Math.abs(t - 0.5) * 2 - 0.75), 0)); radii.push(2.6 * Math.min(1, Math.sin(Math.PI * (0.03 + t * 0.94)) * 3.2) ** 0.7); }
  hull.tube(pts, radii, 16, { scale: 4, turns: 2 });
  return { hull: hull.build().scale(1, 0.62, 1), cabin: merge([block(5, 2.3, 3.6, -12, 2.2, 0, { r: 0.25 }), block(5.6, 0.2, 4.2, -12, 3.45, 0, { r: 0.09 }), block(20, 0.7, 3.5, 2.4, 1.6, 0, { r: 0.3 })]) };
}
export function lamp() {
  return { post: merge([lathe([[0.28, 0], [0.24, 0.5], [0.12, 0.9], [0.09, 5]], 12), pipe([[0, 4.9, 0], [0, 5.7, 0.2], [0, 5.95, 0.9], [0, 5.8, 1.6]], 0.07, 8), lathe([[0, 0.3], [0.2, 0.25], [0.46, 0]], 14).translate(0, 5.6, 1.6)]), bulb: new THREE.SphereGeometry(0.24, 12, 8).translate(0, 5.55, 1.6) };
}
// Baraque à frites
export function chipStand() {
  const awning = new Shape();
  for (let i = 0; i <= 6; i++) { const t = i / 6; for (const s of [-1, 1]) awning.vert(V(s * 2.7, 3.15 - 0.75 * t * t - 0.1 * t, 1.25 + 1.5 * t), V(0, 0.9, 0.4), s > 0 ? 5 : 0, t); }
  for (let i = 0; i < 6; i++) awning.i.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  const cone = lathe([[0, 0], [0.42, 0.1], [0.72, 1.5]], 16).translate(0, 3.4, 0), fries = [];
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.13 * Math.sqrt(i); fries.push(block(0.15, 1.3, 0.15, Math.cos(a) * r, 5 + (i % 4) * 0.13, Math.sin(a) * r, { rx: Math.sin(a) * 0.2, rz: -Math.cos(a) * 0.02 })); }
  return {
    body: merge([block(5, 1.35, 2.4, 0, 0.95, 0, { r: 0.2 }), block(5, 3, 0.2, 0, 1.75, -1.15), block(0.25, 2.9, 2.4, 2.4, 1.75, 0), block(0.25, 2.9, 2.4, -2.4, 1.75, 0), block(5.2, 0.25, 2.7, 0, 3.25, 0, { r: 0.1 }), block(5.2, 0.12, 0.7, 0, 1.68, 1.4), cone]),
    awning: awning.build(), fries: merge(fries),
  };
}

// --- Lieux de Charleroi vus du ring, évoqués à grands traits. Façade vers +Z.
// Église Saint-Christophe : façade baroque et grande coupole
export function church() {
  const stone = [block(17, 12, 24, 0, 6, -4, { tile: 6, r: 0.3 }), block(19, 0.9, 4, 0, 12.2, 7, { tile: 6, r: 0.2 }), block(9, 7, 2.6, 0, 15.8, 7.4, { tile: 6, r: 0.4 }), block(10, 0.7, 3.2, 0, 19.4, 7.4, { tile: 6, r: 0.2 })], dark = [];
  for (const x of [-8, -4.6, 4.6, 8]) stone.push(lathe([[0.75, 0], [0.75, 0.5], [0.55, 0.8], [0.5, 10.6], [0.8, 11.4]], 14).translate(x, 0, 8.6));
  dark.push(block(3, 5.6, 0.4, 0, 2.8, 8.05, { r: 0.2 }), block(2.6, 3.4, 0.4, 0, 15.6, 8.7, { r: 0.4 }));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) dark.push(block(0.3, 5, 2, s * 8.45, 6.4, -13 + i * 5.2, { r: 0.1 }));
  stone.push(lathe([[8.6, 11], [8.6, 17], [9.2, 17.4], [9.2, 18]], 28).translate(0, 0, -5));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; dark.push(block(1.5, 3.6, 0.4, 0, 14.6, 8.6, { r: 0.2 }).rotateY(a).translate(0, 0, -5)); }
  const copper = [lathe([[9.1, 18], [8.9, 20], [8, 22.8], [6.2, 25.4], [3.8, 27.2], [1.7, 28], [1.7, 30.4], [2, 30.6], [1.5, 32], [0.3, 33], [0.12, 36], [0, 36]], 32).translate(0, 0, -5)];
  return { stone: merge(stone), dark: merge(dark), copper: merge(copper) };
}
// Palais des Beaux-Arts : grand bloc de pierre claire et hautes colonnes carrées
export function artsPalace() {
  const stone = [block(34, 14, 22, 0, 7, -4, { tile: 6, r: 0.25 }), block(18, 20, 16, 0, 10, -8, { tile: 6, r: 0.25 }), block(36, 1.3, 5, 0, 13.6, 8.4, { tile: 6, r: 0.2 }), block(38, 1, 7, 0, 0.5, 9, { tile: 6, r: 0.2 })], dark = [];
  for (let i = 0; i < 9; i++) { stone.push(block(1.1, 12.4, 1.1, -16 + i * 4, 6.9, 10, { tile: 6, r: 0.12 })); if (i < 8) dark.push(block(2.4, 9.6, 0.3, -14 + i * 4, 6.2, 7.05, { r: 0.1 })); }
  return { stone: merge(stone), dark: merge(dark) };
}
// BPS22 : halle de verre et de fer entre deux ailes de brique
export function bps22() {
  const brick = [block(9, 11, 20, -13.5, 5.5, 0, { r: 0.1 }), block(9, 11, 20, 13.5, 5.5, 0, { r: 0.1 })], glass = [], iron = [];
  const arch = new THREE.CylinderGeometry(9.2, 9.2, 20, 28, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.72, 1).translate(0, 8, 0);
  glass.push(arch, block(18, 8, 19.6, 0, 4, 0, { r: 0 }));
  for (let i = 0; i <= 6; i++) iron.push(pipe(Array.from({ length: 13 }, (_, k) => [Math.cos(k * Math.PI / 12) * 9.3, 8 + Math.sin(k * Math.PI / 12) * 6.7, -10 + i * 3.35]), 0.2, 6));
  for (let i = -4; i <= 4; i++) iron.push(pipe([[i * 2, 0, 10.05], [i * 2, 8 + 6.6 * Math.sqrt(Math.max(0, 1 - (i * 2 / 9.3) ** 2)), 10.05]], 0.13, 6));
  iron.push(block(18.6, 0.4, 0.4, 0, 4, 10.1), block(18.6, 0.5, 0.5, 0, 8, 10.1));
  for (const x of [-13.5, 13.5]) for (const y of [3, 7.6]) for (const d of [-2.6, 0, 2.6]) glass.push(block(1.7, 2.8, 0.2, x + d, y, 10.05, { r: 0 }));
  return { brick: merge(brick), glass: merge(glass), iron: merge(iron) };
}
// Tour Bleue : tour de police elliptique qui s'affine et s'évase vers le sommet
export function blueTower() {
  const H = 50, profile = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18; profile.push([6.6 - 4.6 * t + 2.3 * t * t, H * t]); }
  const body = lathe([...profile, [0, H]], 40), uv = body.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 13);
  return { body: body.scale(1.25, 1, 0.9), base: merge([block(26, 6.5, 13, 5, 3.25, 0, { r: 0.2 })]), mast: pipe([[0, H, 0], [0, H + 9, 0]], 0.16, 6) };
}
// Stade : quatre tribunes couvertes et leurs pylônes
export function stadium() {
  const seats = [], roof = [], mast = [], lights = [];
  for (const [w, d, turn, h] of [[44, 19, 0, 13], [44, 19, Math.PI, 11], [30, 27, Math.PI / 2, 15], [30, 27, -Math.PI / 2, 11]]) {
    const len = 11, tilt = Math.atan2(h - 2, len);
    seats.push(block(w, 0.7, Math.hypot(len, h - 2), 0, h / 2 + 0.6, d + len / 2, { rx: -tilt, tile: 7, r: 0 }).rotateY(turn));
    roof.push(block(w, h + 3, 0.6, 0, (h + 3) / 2, d + len + 0.4, { r: 0 }).rotateY(turn), block(w + 1.5, 0.5, len + 1, 0, h + 4, d + len / 2 + 0.8, { rx: 0.09, r: 0.1 }).rotateY(turn));
    for (let i = -2; i <= 2; i++) mast.push(pipe([[i * w * 0.23, 0, d + len + 1], [i * w * 0.23, h + 6.5, d + len + 1], [i * w * 0.23, h + 4.4, d + 1]], 0.22, 6).rotateY(turn));
  }
  for (const x of [-30, 30]) for (const z of [-29, 29]) { mast.push(pipe([[x, 0, z], [x, 30, z]], 0.42, 8)); lights.push(block(5.4, 3.2, 0.5, 0, 0, 0, { r: 0.1 }).rotateY(Math.atan2(-x, -z)).translate(x, 31, z)); }
  return { seats: merge(seats), roof: merge(roof), mast: merge(mast), lights: merge(lights), field: new THREE.PlaneGeometry(38, 30).rotateX(-Math.PI / 2).translate(0, 0.9, 0) };
}
// Gare de Charleroi-Central : pavillon à horloge et longues ailes, mêmes façades devant et derrière
export function station() {
  const stone = [block(16, 13, 13, 0, 6.5, 0, { tile: 6, r: 0.25 }), block(17.4, 1, 14.4, 0, 13, 0, { tile: 6, r: 0.2 }), block(54, 7.6, 10, 0, 3.8, 0, { tile: 6, r: 0.2 }), block(55, 0.6, 11, 0, 7.8, 0, { tile: 6, r: 0.15 })], glass = [], roof = [];
  for (const s of [-1, 1]) {
    stone.push(block(6.4, 4.4, 0.8, 0, 15.4, s * 6.2, { tile: 6, r: 0.3 }));
    for (const x of [-4.8, 0, 4.8]) glass.push(block(3, 8.4, 0.3, x, 5.4, s * 6.5, { r: 0.12 }), new THREE.CylinderGeometry(1.5, 1.5, 0.3, 18).rotateX(Math.PI / 2).translate(x, 9.6, s * 6.5));
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) glass.push(block(2, 4.6, 0.3, side * (10.6 + i * 3.7), 3.4, s * 5.02, { r: 0.1 }));
    roof.push(block(38, 0.3, 4.4, 0, 4.6, s * 9.2, { r: 0.1 }));
  }
  for (const side of [-1, 1]) for (const s of [-1, 1]) roof.push(block(19, 0.25, 6, side * 17.6, 9.4, s * 2.7, { rx: s * 0.52, tile: 4 }));
  roof.push(new THREE.CylinderGeometry(3.4, 8.6, 5, 4, 1).rotateY(Math.PI / 4).scale(1.32, 1, 1.08).translate(0, 16, 0));
  return { stone: merge(stone), glass: merge(glass), roof: merge(roof) };
}
// Immeuble de la ville basse, à agrandir en hauteur ; et la voiture d'un train
export const tower = () => ({ body: block(13, 14, 11, 0, 7, 0, { tile: 6.5, r: 0 }), top: merge([block(13.5, 0.7, 11.5, 0, 14.2, 0), block(4, 2, 3.4, 2, 15.3, -1), block(1.2, 1.4, 1.2, -4, 15.2, 2)]) });
export function wagon() {
  const dark = [block(15.4, 0.8, 2.3, 0, 0.75, 0)];
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) dark.push(block(1.6, 1.1, 0.08, i * 2.15, 2.75, s * 1.46));
  return { body: block(16.4, 3.1, 2.9, 0, 2.5, 0, { r: 0.35 }), dark: merge(dark), band: block(16, 0.5, 2.96, 0, 1.6, 0, { r: 0.08 }) };
}
// La grande banane dorée
export function goldenBanana() {
  const s = new Shape(), pts = [], radii = [];
  for (let i = 0; i <= 18; i++) { const t = (i / 18) * 2 - 1; pts.push(V(t * 3.1, 2.9 + 1.9 * t * t, 0)); radii.push(0.16 + 0.85 * (1 - Math.abs(t) ** 2.4)); }
  s.tube(pts, radii, 20, { caps: true, swell: (k, a) => 1 + 0.06 * Math.cos(a * 5) });
  return { gold: s.build(), base: merge([block(4.6, 1.2, 3, 0, 0.6, 0, { r: 0.2 }), block(2.6, 1.3, 1.8, 0, 1.6, 0, { r: 0.2 })]) };
}
// Palais des Expositions : deux halles de béton (30 x 22 m) reliées par une structure d'acier et de verre.
// Vu du ring : « BISOUS » à gauche, « M' CHOU » à droite ; les façades peintes se posent en z = 0,06.
export const EXPO = { hall: 30, link: 9, high: 22 };
export function expoHalls() {
  const { hall, link, high } = EXPO, mid = (hall + link) / 2, walls = [], fins = [], roof = [], steel = [], glass = [];
  for (const x of [-mid, mid]) {
    walls.push(block(hall, high, 24, x, high / 2, -12, { tile: 7, r: 0 }));
    // Toit en dents de scie : de grandes crêtes, exagérées pour se voir en roulant
    for (let k = 0; k < 6; k++) {
      const w = hall / 6, saw = new THREE.CylinderGeometry(1, 1, 24, 3, 1).rotateX(-Math.PI / 2).translate(0, 0.5, 0).scale(w / 1.732, 1.9, 1);
      roof.push(saw.translate(x - hall / 2 + (k + 0.5) * w, high, -12));
    }
    for (let k = 0; k <= 12; k++) fins.push(block(0.16, 8.6, 0.5, x - 12.6 + k * 2.1, 8.3, 0.2, { r: 0 }));
    fins.push(block(26, 0.3, 0.6, x, 12.7, 0.2, { r: 0 }), block(26, 0.3, 0.6, x, 3.9, 0.2, { r: 0 }));
  }
  for (const y of [0.3, 5.6, 10.9, 16.2]) steel.push(block(link + 0.4, 0.4, 16, 0, y, -10, { r: 0 }));
  for (let k = 0; k < 4; k++) for (const z of [-2.2, -10, -17.8]) steel.push(block(0.32, 16.4, 0.32, -link / 2 + 0.4 + k * (link - 0.8) / 3, 8.2, z, { r: 0 }));
  glass.push(block(link, 15.6, 10, 0, 8.2, -12, { r: 0 }));
  return { walls: merge(walls), fins: merge(fins), roof: merge(roof), steel: merge(steel), glass: merge(glass) };
}
