// La piste : une boucle lisse, son terrain, ses tremplins et ses ponts.
// Un point de la piste se repère par s (mètres depuis la ligne d'arrivée) et lat (mètres à droite du milieu).
import * as THREE from 'three';

const CELL = 2.5, BORDER = 95, DEEP = 17;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createTrack(def) {
  const curve = new THREE.CatmullRomCurve3(def.points.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z)), true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  const length = curve.getLength(), n = Math.round(length), step = length / n, half = def.half;
  const pts = curve.getSpacedPoints(n);
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), TX = new Float32Array(n), TZ = new Float32Array(n), K = new Float32Array(n);
  const mod = (i) => ((i % n) + n) % n, wrapS = (s) => ((s % length) + length) % length;
  for (let i = 0; i < n; i++) { X[i] = pts[i].x; Y[i] = def.magasin ? Math.max(0, pts[i].y) : pts[i].y; Z[i] = pts[i].z; }
  for (let i = 0; i < n; i++) {
    const a = mod(i - 1), b = mod(i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], d = Math.hypot(dx, dz);
    TX[i] = dx / d; TZ[i] = dz / d;
  }
  for (let i = 0; i < n; i++) { // courbure moyenne sur 12 m, positive à droite
    const a = mod(i - 6), b = mod(i + 6);
    K[i] = Math.asin(Math.max(-1, Math.min(1, TX[a] * TZ[b] - TZ[a] * TX[b]))) / (12 * step);
  }

  const inside = (s, [a, b], pad = 0) => s > a * length + pad && s < b * length - pad;
  const bridges = def.bridges ?? [];
  const bridgeAt = (s) => bridges.some((b) => inside(s, b));
  // Tunnels : [début, fin] de la partie couverte ; en tranchée, la route est sous la ville, entre deux murs
  const tunnels = def.tunnels ?? [], cut = Uint8Array.from(Y, (y, i) => (def.roof ? tunnels.some((t) => inside(i * step, t)) : tunnels.length && y < -0.8 && !bridgeAt(i * step)) ? 1 : 0);
  const cutAt = (s) => cut[mod(Math.round(s / step))] === 1, tunnelAt = (s) => tunnels.some((t) => inside(s, t));
  // Crevasses : le vide entre a et b, précédé d'un tremplin sur toute la largeur
  const gaps = (def.gaps ?? []).map((g) => ({ a: g.at * length, b: g.at * length + g.len }));
  const gapAt = (s) => gaps.find((g) => s > g.a && s < g.b), iceAt = (s) => (def.ice ?? []).some((i) => inside(s, i));
  const ramps = [...(def.ramps ?? []), ...(def.gaps ?? []).map((g) => ({ at: g.at - 10 / length, h: g.h ?? 2.3, w: half * 2 }))].map((r) => ({ len: 10, h: 1.8, lat: 0, w: half * 1.1, ...r, s: r.at * length }));

  // Projette un point sur la piste. hint : dernier indice connu, pour chercher seulement à côté
  function project(x, z, hint) {
    let best = 0, bd = Infinity;
    const from = hint === undefined ? 0 : hint - 12, to = hint === undefined ? n - 1 : hint + 12;
    for (let k = from; k <= to; k++) {
      const i = mod(k), dx = x - X[i], dz = z - Z[i], d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    const dx = x - X[best], dz = z - Z[best], along = (dx * TX[best] + dz * TZ[best]) / step;
    const t = Math.max(-1, Math.min(1, along)), next = mod(best + (t < 0 ? -1 : 1));
    return { i: best, s: wrapS((best + t) * step), lat: -dx * TZ[best] + dz * TX[best], y: Y[best] + (Y[next] - Y[best]) * Math.abs(t) };
  }
  function point(s, lat = 0, out = new THREE.Vector3()) {
    const f = wrapS(s) / step, i = mod(Math.floor(f)), j = mod(i + 1), t = f - Math.floor(f);
    const tx = TX[i] + (TX[j] - TX[i]) * t, tz = TZ[i] + (TZ[j] - TZ[i]) * t;
    return out.set(X[i] + (X[j] - X[i]) * t - tz * lat, Y[i] + (Y[j] - Y[i]) * t, Z[i] + (Z[j] - Z[i]) * t + tx * lat);
  }
  const heading = (s) => { const i = mod(Math.round(s / step)); return Math.atan2(TX[i], TZ[i]); };
  const curvature = (s) => K[mod(Math.round(s / step))];

  const [side0, side1] = def.gapSide ?? [15, 46];
  // --- Terrain : relief naturel, qui rejoint la route en douceur
  const box = { x0: Math.min(...X) - BORDER, x1: Math.max(...X) + BORDER, z0: Math.min(...Z) - BORDER, z1: Math.max(...Z) + BORDER };
  const nx = Math.ceil((box.x1 - box.x0) / CELL), nz = Math.ceil((box.z1 - box.z0) / CELL);
  const H = new Float32Array((nx + 1) * (nz + 1)), D = new Float32Array(H.length);
  const near = [], fall = def.fall ?? 18;
  for (let i = 0; i < n; i += 2) near.push([X[i], Y[i], Z[i], bridges.some((b) => inside(i * step, b)), bridges.some((b) => inside(i * step, b, 5)), cut[i]]);
  for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = box.x0 + i * CELL, z = box.z0 + j * CELL;
    let sum = 0, weight = 0, d2 = Infinity, all = Infinity, under = Infinity, wall = 0;
    for (const [px, py, pz, bridge, deep, trench] of near) {
      const q = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (q < all) all = q;
      if (bridge) { if (deep && q < (half + 3) * (half + 3)) under = Math.min(under, py - 1.4); continue; }
      const w = 1 / ((q + 1) * (q + 1));
      sum += w * py; weight += w;
      if (q < d2) { d2 = q; wall = trench; }
    }
    const d = Math.sqrt(d2), t = wall ? smooth(half + 4, half + 6.2, d) : smooth(half + 2, half + 2 + fall, d), dip = (def.dip ?? 0.35) * (1 - smooth(half - 0.5, half + 3, d));
    let wild = def.natural(x, z);
    if (def.roof) for (const [px, py, pz, , , trench] of near) if (trench) { const q = Math.hypot(x - px, z - pz); if (q < 40) wild = Math.max(wild, py + def.roof - 0.55 * Math.max(0, q - 17)); }
    let h = (sum / weight - dip) * (1 - t) + wild * t;
    for (const { a, b } of gaps) { // la crevasse se prolonge des deux côtés de la route
      const p = point((a + b) / 2), i = mod(Math.round((a + b) / 2 / step)), dx = x - p.x, dz = z - p.z, side = Math.abs(dz * TX[i] - dx * TZ[i]);
      if (side < side1 && Math.abs(dx * TX[i] + dz * TZ[i]) < (b - a) / 2 + 1.5) h -= DEEP * (1 - smooth(side0, side1, side));
    }
    H[k] = Math.min(under, h);
    D[k] = Math.sqrt(all);
  }
  function sample(grid, x, z) {
    const fx = Math.max(0, Math.min(nx - 0.001, (x - box.x0) / CELL)), fz = Math.max(0, Math.min(nz - 0.001, (z - box.z0) / CELL));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * (nx + 1) + i;
    // Mêmes triangles que le maillage affiché : diagonale de (0,1) à (1,0)
    const a = grid[k], b = grid[k + 1], c = grid[k + nx + 1], d = grid[k + nx + 2];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  const narrow = [...gaps.map((g) => [g.a - 12, g.b + 3]), ...tunnels.map(([a, b]) => [a * length, b * length]), ...bridges.map(([a, b]) => [a * length, b * length])];
  const terrain = (x, z) => sample(H, x, z);
  const distance = (x, z) => sample(D, x, z); // distance au milieu de la route la plus proche

  // Hauteur d'un tremplin en ce point de la piste, 0 ailleurs
  function rampAt(s, lat) {
    for (const r of ramps) {
      const t = wrapS(s - r.s) / r.len;
      if (t <= 1 && Math.abs(lat - r.lat) < r.w / 2) return r.h * t * (0.35 + 0.65 * t);
    }
    return 0;
  }
  // Sol sous un objet dont la base est à la hauteur y
  function ground(p, x, z, y = Infinity) {
    if (gapAt(p.s)) return p.y - DEEP;
    const a = Math.abs(p.lat);
    if (a <= half + 0.8 || bridgeAt(p.s) || cutAt(p.s)) { const r = rampAt(p.s, p.lat); return y > p.y + r - 1 ? p.y + r : p.y; }
    const t = smooth(half + 0.8, half + 2.2, a);
    return p.y * (1 - t) + terrain(x, z) * t;
  }
  const groundAt = (x, z, y) => ground(project(x, z), x, z, y);
  // Jusqu'où l'on peut s'écarter du milieu
  const limit = (s) => {
    if (bridgeAt(s)) return half - 1.1;
    let k = cutAt(s) ? 0 : 1;
    // Le bord se resserre peu à peu avant une crevasse ou un tunnel sous la glace
    if (def.roof || def.serre) for (const [a, b] of narrow) k = Math.min(k, smooth(0, 16, Math.max(a - s, s - b)));
    return half + def.margin * k;
  };

  // Hauteur du plafond du magasin en ce point ; Infinity dehors
  const m = def.magasin, ceiling = (x, z) => (m && x > m.x0 && x < m.x1 && z > m.z0 && z < m.z1 ? m.h : Infinity);

  return { ceiling, clear: def.dark === false || !!(def.roof && !def.dark), def, length, n, step, half, X, Y, Z, TX, TZ, K, box, nx, nz, CELL, H, ramps, bridges, project, point, heading, curvature, terrain, distance, ground, groundAt, limit, wrapS, bridgeAt, tunnels, cutAt, tunnelAt, gaps, gapAt, iceAt };
}

// --- Maillages
export function terrainGeometry(track, shade) {
  const { nx, nz, box, H, CELL: c } = track, count = (nx + 1) * (nz + 1);
  const pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), col = new Float32Array(count * 3), blend = new Float32Array(count), index = [];
  for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = box.x0 + i * c, z = box.z0 + j * c;
    pos.set([x, H[k], z], k * 3);
    uv.set([x / 9, z / 9], k * 2);
    const s = shade(x, z, H[k], track.distance(x, z));
    col.set(s.color, k * 3);
    blend[k] = s.blend;
    if (i < nx && j < nz) index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('blend', new THREE.BufferAttribute(blend, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Ruban qui suit la piste entre s0 et s1. profile : [lat, hauteur, u] ; tile : longueur de la texture en mètres
export function ribbon(track, s0, s1, profile, tile, lift = () => 0) {
  const rows = Math.max(1, Math.round((s1 - s0) / track.step)), whole = s1 - s0 > track.length - 0.01;
  const tiles = Math.max(1, Math.round((s1 - s0) / tile)), m = profile.length;
  const pos = [], uv = [], index = [], v = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    const s = s0 + ((whole && r === rows ? 0 : r) / rows) * (s1 - s0);
    for (const [lat, y, u] of profile) {
      track.point(s, lat, v);
      pos.push(v.x, v.y + y + lift(r / rows), v.z);
      uv.push(u, (r / rows) * tiles);
    }
    if (r < rows) for (let j = 0; j < m - 1; j++) {
      const a = r * m + j, b = a + m;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
