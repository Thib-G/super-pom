// Végétation et rochers : troncs courbes, feuillages découpés, formes irrégulières.
import * as THREE from 'three';
import { noise, rng } from './textures.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const wind = { value: 0 }; // temps partagé par tous les feuillages

// Accumule des surfaces dans une seule géométrie
export class Shape {
  p = []; n = []; u = []; c = []; i = [];
  vert(p, n, u, v, shade = 1) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v);
    if (typeof shade === 'number') this.c.push(shade, shade, shade); else this.c.push(...shade);
    return this.p.length / 3 - 1;
  }
  // Tube le long de points, avec un rayon par point ; swell(k, angle) déforme le contour
  tube(points, radii, seg = 8, { shade = 1, turns = 1, scale = 2, swell = null, caps = false } = {}) {
    const rows = [];
    let side = V(1, 0, 0), run = 0;
    points.forEach((p, k) => {
      const t = points[Math.min(points.length - 1, k + 1)].clone().sub(points[Math.max(0, k - 1)]).normalize();
      side = side.clone().addScaledVector(t, -side.dot(t));
      if (side.lengthSq() < 1e-4) side = V(0, 0, 1).addScaledVector(t, -t.z);
      side.normalize();
      const up = t.clone().cross(side), row = [];
      if (k) run += p.distanceTo(points[k - 1]);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, d = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const r = radii[k] * (swell ? swell(k / (points.length - 1), a) : 1);
        row.push(this.vert(p.clone().addScaledVector(d, r), d, (j / seg) * turns, run / scale, typeof shade === 'function' ? shade(k / (points.length - 1)) : shade));
      }
      rows.push(row);
    });
    for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < seg; j++) {
      const a = rows[k][j], b = rows[k][j + 1], c = rows[k + 1][j], d = rows[k + 1][j + 1];
      this.i.push(a, b, c, b, d, c);
    }
    if (caps) for (const k of [0, rows.length - 1]) {
      const n = points[k].clone().sub(points[k ? k - 1 : 1]).normalize(), s = typeof shade === 'function' ? shade(k ? 1 : 0) : shade;
      const c = this.vert(points[k], n, 0.5, 0.5, s), ring = rows[k].map((q, j) => { const a = (j / seg) * 6.283; return this.vert(V(...this.p.slice(q * 3, q * 3 + 3)), n, 0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2, s); });
      for (let j = 0; j < seg; j++) k ? this.i.push(c, ring[j], ring[j + 1]) : this.i.push(c, ring[j + 1], ring[j]);
    }
    return this;
  }
  // Rectangle centré, orienté par right et up ; normal arrondit l'éclairage
  card(center, right, up, normal, shade = 1) {
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => this.vert(center.clone().addScaledVector(right, a).addScaledVector(up, b), normal, (a + 1) / 2, (b + 1) / 2, shade));
    this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  // Bande courbe (palme) : part de base vers dir, retombe de droop ; pliée en V au milieu
  blade(base, dir, len, wide, rise, droop, { seg = 5, fold = 0.25, shade = 1 } = {}) {
    const side = V(-dir.z, 0, dir.x), rows = [];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, c = base.clone().addScaledVector(dir, len * t * (1 - 0.18 * droop * t));
      c.y += len * (rise * t - droop * t * t);
      const n = V(-dir.x * (rise - 2 * droop * t), 1, -dir.z * (rise - 2 * droop * t)).normalize(), s = shade * (0.72 + 0.35 * t);
      rows.push([-1, 0, 1].map((a) => this.vert(c.clone().addScaledVector(side, a * wide).add(V(0, -Math.abs(a) * fold * wide, 0)), n.clone().addScaledVector(side, a * 0.35).normalize(), (a + 1) / 2, t, s)));
    }
    for (let k = 0; k < seg; k++) for (let a = 0; a < 2; a++) this.i.push(rows[k][a], rows[k][a + 1], rows[k + 1][a + 1], rows[k][a], rows[k + 1][a + 1], rows[k + 1][a]);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
}

// Feuillage : éclairage doux des deux côtés, et balancement au vent
export function foliage(tex, { sway = 0.05, color = 0xffffff, cut = 0.42 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: tex.map, vertexColors: true, side: THREE.DoubleSide, alphaTest: cut, color });
  m.onBeforeCompile = (s) => {
    s.uniforms.wind = wind;
    s.vertexShader = `uniform float wind;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
      #else
        float phase = 0.0;
      #endif
      float bend = ${sway.toFixed(3)} * max(0.0, transformed.y);
      transformed.x += bend * (sin(wind * 1.6 + phase) + 0.4 * sin(wind * 4.3 + phase * 2.0 + transformed.y));
      transformed.z += bend * 0.6 * cos(wind * 1.3 + phase);`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  m.customProgramCacheKey = () => `feuilles${sway}`;
  return m;
}
export const solid = (tex, opts = {}) => new THREE.MeshStandardMaterial({ ...tex, roughness: 0.95, vertexColors: true, ...opts });

const bentTrunk = (r, h, bend, steps = 6) => {
  const a = r() * 6.28, b = r() * 6.28;
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = k / steps;
    return V(Math.cos(a) * bend * t * t + Math.sin(t * 5 + b) * bend * 0.12, h * t - 0.6 * (1 - t), Math.sin(a) * bend * t * t + Math.cos(t * 4 + b) * bend * 0.12);
  });
};
function crown(leaves, r, center, radius, flat, cards, size) {
  for (let i = 0; i < cards; i++) {
    const d = V(r() - 0.5, r() * 0.9 - 0.32, r() - 0.5).normalize(), k = 0.62 + r() * 0.42;
    const p = V(d.x * radius * k, d.y * radius * flat * k, d.z * radius * k).add(center);
    const out = d.clone().lerp(V(r() - 0.5, r() - 0.2, r() - 0.5).normalize(), 0.55).normalize();
    const right = V(-out.z, 0, out.x).normalize(), up = out.clone().cross(right).negate(), a = r() * 6.28, s = size * (0.75 + r() * 0.5) / 2;
    const R = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).multiplyScalar(s), U = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, -Math.sin(a)).multiplyScalar(s);
    leaves.card(p, R, U, d.clone().add(V(0, 0.45, 0)).normalize(), (0.55 + 0.32 * (d.y + 0.35) + 0.2 * k) * (0.88 + r() * 0.2));
  }
}

// Arbre à feuilles : tronc, branches, puis plusieurs boules de feuillage
export function broadTree(seed, { h = 9, radius = 0.42, spread = 3.4, blobs = 5, cards = 26, size = 2.5, bend = 0.8, roots = 0, vines = 0, bare = 0.5 } = {}) {
  const r = rng(seed), wood = new Shape(), leaves = new Shape(), trunk = bentTrunk(r, h * 0.82, bend);
  const flare = trunk.map((_, k) => radius * (1.12 - 0.72 * k / 6) * (k === 0 ? 1.55 : 1));
  wood.tube(trunk, flare, 10, { turns: 2, scale: 2.4, swell: (k, a) => 1 + (roots ? roots * Math.max(0, 1 - k * 4.5) * (0.5 + 0.5 * Math.cos(a * 5)) : 0) + 0.08 * Math.sin(a * 3 + seed), shade: (k) => 0.65 + 0.35 * k });
  for (let b = 0; b < blobs; b++) {
    const a = (b / blobs) * 6.28 + r(), out = b === 0 ? 0 : spread * (0.55 + r() * 0.35), top = trunk[6];
    const c = V(top.x + Math.cos(a) * out, h * (b === 0 ? 1.02 : 0.74 + r() * 0.2), top.z + Math.sin(a) * out);
    const from = trunk[0].clone().lerp(trunk[6], 0).copy(trunk[Math.max(2, Math.round(6 * (bare + r() * (1 - bare) * 0.6)))]);
    wood.tube([from, from.clone().lerp(c, 0.5).add(V(0, -0.35, 0)), c], [radius * 0.42, radius * 0.27, radius * 0.1], 6, { scale: 2 });
    crown(leaves, r, c, spread * (0.62 + r() * 0.22), 0.72, cards, size);
    for (let v = 0; v < vines; v++) { // lianes
      const p = c.clone().add(V((r() - 0.5) * spread, -0.5, (r() - 0.5) * spread)), l = h * (0.25 + r() * 0.4);
      wood.tube([p, p.clone().add(V(0.15, -l * 0.5, 0.1)), p.clone().add(V(0.05, -l, 0))], [0.05, 0.045, 0.03], 4, { shade: [0.5, 0.75, 0.35] });
    }
  }
  return { wood: wood.build(), leaves: leaves.build() };
}
export function palm(seed, { h = 8, fronds = 12, len = 4, wide = 0.75, radius = 0.24, bend = 2.4, droop = 0.75 } = {}) {
  const r = rng(seed), wood = new Shape(), leaves = new Shape(), trunk = bentTrunk(r, h, bend, 9), top = trunk[9];
  wood.tube(trunk, trunk.map((_, k) => radius * (k === 0 ? 1.7 : 1.1 - 0.035 * k)), 8, { turns: 1, scale: 0.9, swell: (k) => 1 + 0.07 * Math.sin(k * 90) });
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * 6.28 * 1.618 * 2 + r() * 0.3, d = V(Math.cos(a), 0, Math.sin(a)), k = i / fronds;
    leaves.blade(top, d, len * (0.8 + r() * 0.3), wide, 0.75 - 0.65 * k, droop * (0.75 + r() * 0.4), { shade: 1.05 - 0.3 * k });
  }
  return { wood: wood.build(), leaves: leaves.build() };
}
export function firTree(seed, { h = 12, spread = 2.9, layers = 11, radius = 0.26 } = {}) {
  const r = rng(seed), wood = new Shape(), leaves = new Shape(), trunk = bentTrunk(r, h, 0.25);
  wood.tube(trunk, trunk.map((_, k) => radius * (1.25 - 0.19 * k)), 8, { scale: 2 });
  for (let l = 0; l < layers; l++) {
    const k = l / (layers - 1), y = h * (0.14 + 0.83 * k), len = spread * (1 - k * 0.86) * (0.9 + r() * 0.2), count = Math.round(8 - 3 * k);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.28 + l * 2.4 + r() * 0.4;
      leaves.blade(V(0, y + r() * 0.3, 0), V(Math.cos(a), 0, Math.sin(a)), len, len * 0.42 + 0.2, 0.05 + 0.25 * k, 0.42, { seg: 3, fold: 0.35, shade: 0.72 + 0.35 * k });
    }
  }
  return { wood: wood.build(), leaves: leaves.build() };
}
export function bush(seed, { radius = 1.2, cards = 22, size = 1.3, lumps = 2 } = {}) {
  const r = rng(seed), leaves = new Shape();
  for (let i = 0; i < lumps; i++) crown(leaves, r, V((r() - 0.5) * radius * 1.4, radius * 0.5, (r() - 0.5) * radius * 1.4), radius * (0.75 + r() * 0.4), 0.75, cards, size);
  return leaves.build();
}
// Fougère, bananier au ras du sol, agave… : des feuilles en rosette
export function rosette(seed, { count = 9, len = 1.3, wide = 0.28, rise = 1, droop = 0.9, y = 0 } = {}) {
  const r = rng(seed), leaves = new Shape();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 6.28 + r() * 0.5;
    leaves.blade(V(0, y, 0), V(Math.cos(a), 0, Math.sin(a)), len * (0.75 + r() * 0.5), wide, rise * (0.7 + r() * 0.6), droop, { seg: 4, shade: 0.8 + r() * 0.25 });
  }
  return leaves.build();
}
export function grassTuft(w = 0.9, h = 0.7) {
  const s = new Shape(), up = V(0, 1, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    s.card(V(0, h / 2 - 0.04, 0), V(Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2), V(0, h / 2, 0), up, 1);
  }
  return s.build();
}
export function rock(seed, { moss = 0.5, detail = 4 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, col = [], d = V();
  const flat = rng(seed), squash = 0.6 + flat() * 0.3;
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const big = noise(d.x * 1.6 + 20 + seed * 3, d.y * 1.6 + d.z * 1.9 + 20, 3), mid = noise(d.x * 4 + 40 + d.z * 2, d.y * 4 + d.z * 3 + 40 + seed, 5);
    const k = 0.72 + 0.62 * big + 0.16 * mid;
    p.setXYZ(i, d.x * k, d.y * k * squash, d.z * k);
    const green = moss * Math.max(0, Math.min(1, (d.y - 0.25 + mid * 0.5) * 1.8)), dark = 0.6 + 0.4 * Math.min(1, d.y + 0.9);
    col.push((1 - green * 0.6) * dark, (1 - green * 0.22) * dark, (1 - green * 0.75) * dark);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.deleteAttribute('normal');
  return smoothNormals(g);
}
// L'icosaèdre a ses sommets séparés : moyenne des normales aux points communs, pour des formes douces
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map(), key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sums.get(k) ?? V(); sums.set(k, v.add(V(n.getX(i), n.getY(i), n.getZ(i)))); }
  for (let i = 0; i < p.count; i++) { const v = sums.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
export function mushroom() {
  const stem = new Shape().tube([V(0, -0.1), V(0.03, 0.25), V(0, 0.5)], [0.13, 0.09, 0.1], 8, { shade: [0.95, 0.9, 0.8] });
  const cap = [], steps = 7;
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * Math.PI / 2; cap.push(V(0, 0.42 + Math.sin(a) * 0.3)); }
  stem.tube(cap, cap.map((_, i) => Math.max(0.001, Math.cos((i / steps) * Math.PI / 2) * 0.38)), 14, { shade: [0.78, 0.12, 0.08] });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, e = 0.35 + (i % 3) * 0.32, n = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), p = V(n.x * 0.38, 0.42 + n.y * 0.3, n.z * 0.38);
    stem.tube([p, p.clone().addScaledVector(n, 0.02)], [0.06, 0.03], 6, { shade: [1, 0.97, 0.9], caps: true });
  }
  return stem.build();
}
