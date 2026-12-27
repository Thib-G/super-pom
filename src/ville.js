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
