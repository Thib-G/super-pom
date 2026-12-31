// Le supermarché INTER, vu par des peluches : tout y est environ cinq fois trop grand.
// Coordonnées du monde : x vers l'est, z vers le sud. Bâtiment : TRACES.supermarche.magasin. Enseigne et marques inventées.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block, pipe } from './ville.js';
import { TEXTE, taille } from './polices.js';
import { ribbon } from './track.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const KEEP = ['position', 'normal', 'uv'];
export const merge = (list, keep = KEEP) => mergeGeometries(list.map((g) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!keep.includes(k)) o.deleteAttribute(k);
  return o;
}));
// Donne une couleur unie à une forme (material vertexColors)
export const tone = (geo, hex) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
export const colored = (list) => merge(list, ['position', 'normal', 'color']);
export const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function text(g, s, x, y, size, max, fill, stroke = null, line = 0.16) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  taille(g, s, size, max);
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = size * line; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
}

// --- Les produits : une planche de 32 emballages dessinés (8 x 4), que toutes les formes se partagent
export const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const eyes = (g, x, y, d, r) => { for (const s of [-1, 1]) { disc(g, x + s * d, y, r, '#fff'); disc(g, x + s * d * 0.9, y + r * 0.1, r * 0.5, '#1b1512'); } };
const DESSINS = {
  pom(g) { for (const s of [-1, 1]) disc(g, 128 + s * 52, 160, 18, '#e8b48c'); disc(g, 128, 160, 52, '#7a4526'); g.fillStyle = '#f0c39a'; g.beginPath(); g.ellipse(128, 174, 38, 34, 0, 0, 7); g.fill(); for (const s of [-1, 1]) disc(g, 128 + s * 17, 156, 6, '#17100c'); disc(g, 128, 173, 7, '#5a2f22'); g.strokeStyle = '#5a2f22'; g.lineWidth = 5; g.beginPath(); g.arc(128, 178, 15, 0.4, 2.7); g.stroke(); },
  riri(g) { g.fillStyle = '#6b4a30'; g.beginPath(); for (let i = 0; i < 44; i++) { const a = i / 44 * TAU, r = i % 2 ? 48 : 66; g.lineTo(128 + Math.cos(a) * r, 160 + Math.sin(a) * r); } g.fill(); g.fillStyle = '#f5e6c8'; g.beginPath(); g.ellipse(128, 172, 36, 32, 0, 0, 7); g.fill(); for (const s of [-1, 1]) disc(g, 128 + s * 17, 158, 6, '#17100c'); disc(g, 128, 176, 11, '#2c1a12'); },
  banane(g) { g.save(); g.translate(128, 150); g.rotate(-0.35); g.fillStyle = '#ffd92e'; g.strokeStyle = '#8a6312'; g.lineWidth = 6; g.beginPath(); g.moveTo(-66, -24); g.quadraticCurveTo(0, 56, 68, -26); g.quadraticCurveTo(66, 40, 0, 46); g.quadraticCurveTo(-60, 40, -66, -24); g.closePath(); g.fill(); g.stroke(); g.restore(); },
  noisette(g) { for (const [x, y] of [[96, 172], [160, 172], [128, 146]]) { disc(g, x, y, 32, '#9a5a28'); g.fillStyle = '#e2b983'; g.beginPath(); g.ellipse(x, y - 17, 24, 13, 0, 0, 7); g.fill(); } },
  monstre(g, c = '#e5567a') { disc(g, 128, 164, 50, c); eyes(g, 128, 150, 20, 17); g.fillStyle = '#2a1016'; g.beginPath(); g.ellipse(128, 186, 20, 10, 0, 0, 7); g.fill(); },
  epineux(g) { g.fillStyle = '#fff2cf'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 44 : 68; g.lineTo(128 + Math.cos(a) * r, 162 + Math.sin(a) * r); } g.fill(); disc(g, 128, 162, 46, '#f08a24'); eyes(g, 128, 152, 18, 14); },
  tomate(g) { disc(g, 128, 166, 48, '#e23c2a'); g.fillStyle = '#3f8f3a'; for (let i = 0; i < 6; i++) { g.save(); g.translate(128, 126); g.rotate(i * 1.05); g.beginPath(); g.ellipse(15, 0, 18, 6, 0, 0, 7); g.fill(); g.restore(); } },
  pois(g) { for (let i = 0; i < 19; i++) disc(g, 76 + (i % 5) * 26 + (Math.floor(i / 5) % 2) * 12, 130 + Math.floor(i / 5) * 23, 14, i % 3 ? '#6fb83e' : '#8fd257'); },
  mais(g) { g.fillStyle = '#5aa13c'; g.beginPath(); g.ellipse(128, 172, 48, 40, 0, 0, 7); g.fill(); for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) disc(g, 101 + x * 18, 116 + y * 17, 9.5, '#ffd23c'); },
  poisson(g) { g.fillStyle = '#5fa6d8'; g.beginPath(); g.ellipse(120, 162, 58, 28, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(170, 162); g.lineTo(206, 134); g.lineTo(206, 190); g.fill(); disc(g, 88, 154, 9, '#fff'); disc(g, 87, 154, 4.5, '#111'); },
  pizza(g) { disc(g, 128, 164, 56, '#d99a4a'); disc(g, 128, 164, 47, '#ffd76a'); for (const [x, y] of [[108, 144], [146, 150], [122, 180], [154, 184], [98, 172]]) disc(g, x, y, 11, '#cf3a2a'); },
  frites(g) { g.fillStyle = '#ffd35a'; for (let i = 0; i < 8; i++) g.fillRect(82 + i * 12, 106 + (i * 37 % 22), 9, 70); g.fillStyle = '#d8362a'; g.beginPath(); g.moveTo(74, 150); g.lineTo(182, 150); g.lineTo(168, 214); g.lineTo(88, 214); g.fill(); },
  glace(g) { g.fillStyle = '#d99a52'; g.beginPath(); g.moveTo(92, 164); g.lineTo(164, 164); g.lineTo(128, 222); g.fill(); disc(g, 106, 146, 28, '#f7a8c4'); disc(g, 150, 146, 28, '#8a5636'); disc(g, 128, 122, 28, '#fff3d0'); },
  goutte(g, c = '#3aa0e8') { g.fillStyle = c; g.beginPath(); g.moveTo(128, 106); g.bezierCurveTo(184, 170, 168, 214, 128, 214); g.bezierCurveTo(88, 214, 72, 170, 128, 106); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(110, 178, 8, 16, 0.4, 0, 7); g.fill(); },
  bulles(g) { for (const [x, y, r] of [[100, 170, 30], [150, 184, 24], [146, 136, 27], [104, 124, 15]]) { disc(g, x, y, r, 'rgba(255,255,255,.55)'); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } },
  etoile(g, c = '#ffe14d') { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 34 : 62; g.lineTo(128 + Math.cos(a) * r, 162 + Math.sin(a) * r); } g.fill(); },
  ble(g) { g.strokeStyle = '#a8741c'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 216); g.lineTo(128, 116); g.stroke(); g.fillStyle = '#e9b13c'; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { g.save(); g.translate(128 + s * 13, 126 + i * 16); g.rotate(s * 0.6); g.beginPath(); g.ellipse(0, 0, 8, 15, 0, 0, 7); g.fill(); g.restore(); } },
  coeur(g) { g.fillStyle = '#ef4a6b'; g.beginPath(); g.moveTo(128, 206); g.bezierCurveTo(40, 150, 90, 96, 128, 138); g.bezierCurveTo(166, 96, 216, 150, 128, 206); g.fill(); },
  orange(g) { disc(g, 128, 164, 52, '#f58a1c'); disc(g, 128, 164, 43, '#ffd9a0'); for (let i = 0; i < 8; i++) { g.fillStyle = '#ff9d2e'; g.beginPath(); g.moveTo(128, 164); g.arc(128, 164, 39, i * 0.785 + 0.07, i * 0.785 + 0.71); g.fill(); } },
};
// [nom, fond, bande, dessin, couleur du dessin]
const PRODUITS = [
  ['POMPOPS', '#2f8fd8', '#ffe14d', 'pom'], ['RIRI KRISP', '#f0a030', '#7a3d18', 'riri'], ['GLOUP', '#7b4bb0', '#ffe14d', 'monstre'], ['PÂTES', '#1f5fa8', '#f4f0e0', 'ble'], ['RIZ', '#e8e2cc', '#c23a2c', 'etoile', '#c23a2c'], ['BISCOTTO', '#d8492f', '#ffe9b0', 'coeur'], ['PURÉE', '#f2d15a', '#2f7a44', 'etoile', '#fff7d6'], ['THÉ TERRIL', '#2f6d52', '#f0dca0', 'goutte', '#c9803a'],
  ['TOMATO', '#fff0d0', '#c62f22', 'tomate'], ['PETITS POIS', '#e9f3d2', '#3d7f32', 'pois'], ['MAÏS', '#2d7d46', '#ffe14d', 'mais'], ['THON', '#e7f1f7', '#1d5c94', 'poisson'], ['SOUPE PIQUANTE', '#3a2030', '#ff9a2e', 'epineux'], ['NOISETTO', '#fbe7c6', '#7a3d18', 'noisette'], ['RAVIOLI', '#f6d9a8', '#b5321f', 'coeur'], ['CONFITURE', '#f7dfe4', '#a82848', 'orange'],
  ['BANANA COLA', '#5a2412', '#ffe14d', 'banane'], ['ORVA', '#3a1d10', '#8f6bb0', 'ble'], ['EAU DES CIMES', '#bfe4f6', '#1f78b8', 'goutte'], ['BOUM', '#e8452e', '#fff3b0', 'etoile'], ['JUS D’ORANGE', '#ffb52e', '#e8641c', 'orange'], ['LAIT', '#f6f9fc', '#2f78c8', 'goutte', '#dfeaf6'], ['LIMONADE', '#d9f06a', '#3f9a44', 'bulles'], ['SIROP', '#c8285a', '#ffd6e2', 'coeur'],
  ['POSTO', '#1f9ab0', '#ffffff', 'bulles'], ['SPLASH', '#f06a2c', '#fff', 'goutte', '#fff'], ['DOUDOU', '#f3b6cf', '#7a4a98', 'riri'], ['PELUCHES', '#7cc6e8', '#e5567a', 'pom'], ['FRITES', '#1c5da0', '#ffe14d', 'frites'], ['PIZZA', '#2c7a40', '#fff', 'pizza'], ['GLACES', '#8fd6e6', '#d8487e', 'glace'], ['POISSON PANÉ', '#1f6fae', '#ffd23c', 'poisson'],
];
const COLS = 8, ROWS = 4;
function planche(X, LOW) {
  const k = LOW ? 0.5 : 1, t = 256;
  return X.panel(COLS * t * k, ROWS * t * k, (g) => {
    g.scale(k, k);
    PRODUITS.forEach(([nom, fond, bande, dessin, c], i) => {
      g.save(); g.translate((i % COLS) * t, Math.floor(i / COLS) * t);
      g.beginPath(); g.rect(0, 0, t, t); g.clip();
      g.fillStyle = fond; g.fillRect(0, 0, t, t);
      const glow = g.createRadialGradient(128, 160, 10, 128, 160, 105); glow.addColorStop(0, 'rgba(255,255,255,.6)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow; g.fillRect(24, 70, 208, 180);
      g.fillStyle = bande; g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(128, 2, 256, 18); g.lineTo(256, 84); g.quadraticCurveTo(128, 100, 0, 84); g.fill();
      DESSINS[dessin](g, c);
      text(g, nom, 128, 51, 56, 224, fond, null);
      g.fillStyle = bande; g.fillRect(0, 236, 256, 20);
      g.restore();
    });
  });
}
// Coin et taille d'un emballage dans la planche ; edge : un peu de fond uni, pour les côtés
const tile = (i) => { const c = i % COLS, r = Math.floor(i / COLS); return (u, v) => [(c + 0.012 + u * 0.976) / COLS, 1 - (r + 1 - 0.012 - v * 0.976) / ROWS]; };

// Boîte : la face avant porte le dessin ; ni dos ni dessous, qu'on ne voit jamais
function pack(i, w, h, d) {
  const uv = tile(i), p = [], n = [], u = [], x = w / 2, z = d / 2;
  const quad = (pts, nn, uvs) => { for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...pts[k]); n.push(...nn); u.push(...uv(...uvs[k])); } };
  quad([[-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const plain = [[0.02, 0.12], [0.08, 0.12], [0.08, 0.6], [0.02, 0.6]];
  quad([[x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z]], [1, 0, 0], plain);
  quad([[-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]], [-1, 0, 0], plain);
  quad([[-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]], [0, 1, 0], plain);
  return build(p, n, u);
}
function build(p, n, u) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return g;
}
// Demi-objet rond, vu de devant. profile : [rayon, hauteur, v] ; v : hauteur dans l'emballage, ou null pour la couleur du fond
function round(i, profile, seg = 9) {
  const uv = tile(i), p = [], n = [], u = [];
  for (let k = 1; k < profile.length; k++) {
    const [r0, y0, v0] = profile[k - 1], [r1, y1, v1] = profile[k], slope = Math.atan2(r0 - r1, y1 - y0 || 1e-6), plain = v0 === null || v1 === null;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg - 0.5) * 3.5, b = ((j + 1) / seg - 0.5) * 3.5;
      const at = (r, y, c) => [Math.sin(c) * r, y, Math.cos(c) * r], nn = (c) => [Math.sin(c) * Math.cos(slope), Math.sin(slope), Math.cos(c) * Math.cos(slope)];
      const uu = (t, v) => (plain ? uv(0.05, 0.4) : uv(t, v));
      for (const [r, y, c, t, v] of [[r0, y0, a, j / seg, v0], [r0, y0, b, (j + 1) / seg, v0], [r1, y1, b, (j + 1) / seg, v1], [r0, y0, a, j / seg, v0], [r1, y1, b, (j + 1) / seg, v1], [r1, y1, a, j / seg, v1]]) { p.push(...at(r, y, c)); n.push(...nn(c)); u.push(...uu(t, v)); }
    }
  }
  return build(p, n, u);
}
const can = (i, r = 0.62, h = 1.55) => round(i, [[r, 0, 0], [r, h, 1], [r * 0.94, h + 0.05, null], [0, h + 0.05, null]]);
const bottle = (i, r = 0.52, h = 2.3) => round(i, [[r, 0, null], [r, h * 0.08, 0], [r, h * 0.52, 1], [r * 0.98, h * 0.6, null], [r * 0.45, h * 0.8, null], [r * 0.36, h * 0.93, null], [r * 0.42, h * 0.94, null], [r * 0.42, h, null], [0, h, null]]);
const jug = (i) => round(i, [[0.7, 0, null], [0.74, 0.15, 0], [0.74, 1.4, 1], [0.6, 1.65, null], [0.3, 1.8, null], [0.3, 2.1, null], [0, 2.1, null]]);
const FORMES = {
  boite: [(i) => pack(i, 1.5, 2.1, 0.75), 1.62], etui: [(i) => pack(i, 1.15, 1.6, 0.8), 1.25], gros: [(i) => pack(i, 2.3, 2.1, 1.4), 2.45], conserve: [(i) => can(i), 1.32], bocal: [(i) => can(i, 0.55, 1.75), 1.2], bouteille: [(i) => bottle(i), 1.14], brique: [(i) => pack(i, 0.95, 2.05, 0.9), 1.03], bidon: [(i) => jug(i), 1.6],
};
// Un rayon : sur quatre étages, [forme, produits]
const RAYONS = {
  petitdej: [['gros', [0, 1]], ['boite', [1, 5, 0]], ['boite', [0, 6]], ['bocal', [13, 15]]],
  epicerie: [['conserve', [8, 14]], ['boite', [3, 4]], ['etui', [6, 7, 4]], ['boite', [5, 2]]],
  conserves: [['conserve', [9, 10]], ['conserve', [8, 12, 11]], ['conserve', [14, 9]], ['bocal', [15, 13]]],
  boissons: [['gros', [17, 18]], ['bouteille', [16, 17, 19]], ['brique', [20, 21]], ['bouteille', [22, 23, 18]]],
  menage: [['gros', [24, 25]], ['bidon', [24, 25]], ['etui', [25, 24]], ['bidon', [25, 24]]],
  jouets: [['gros', [27, 26]], ['boite', [27, 2]], ['gros', [26, 27]], ['boite', [26, 0]]],
  surgeles: [['gros', [28, 30]], ['boite', [29, 31]], ['etui', [28, 30, 31]], ['boite', [30, 29]]],
};
const BAY = 8, DEEP = 6.4, TALL = 10.6, ETAGES = [0.7, 3.15, 5.6, 8.05];
function products(kind, r) {
  const out = [];
  for (const side of [0, 1]) RAYONS[kind].forEach(([forme, list], e) => {
    const [make, step] = FORMES[forme], n = Math.floor((BAY - 0.5) / step), turn = side ? Math.floor(r() * list.length) : 0;
    for (let k = 0; k < n; k++) {
      if (r() < 0.05) continue; // une place vide
      const i = list[(Math.floor(k / n * list.length) + turn) % list.length], g = make(i);
      g.rotateY((r() - 0.5) * 0.12).translate((k - (n - 1) / 2) * step, ETAGES[e], DEEP / 2 - 1 + (r() - 0.5) * 0.16);
      out.push(side ? g.rotateY(Math.PI) : g);
    }
  });
  return merge(out);
}
// Le meuble : montants, tablettes, fond et réglettes de prix
function gondola(metal, back, rail) {
  const g = [tone(box(BAY, TALL, 0.5, 0, TALL / 2, 0), back), tone(box(BAY, 0.6, DEEP, 0, 0.3, 0), 0x3b4046)];
  for (const x of [-1, 1]) g.push(tone(box(0.16, TALL, DEEP * 0.94, x * (BAY / 2 - 0.08), TALL / 2, 0), metal));
  for (const y of ETAGES) { g.push(tone(box(BAY, 0.12, DEEP, 0, y - 0.06, 0), metal)); for (const s of [-1, 1]) g.push(tone(box(BAY - 0.2, 0.3, 0.1, 0, y - 0.12, s * (DEEP / 2 + 0.03)), rail)); }
  g.push(tone(box(BAY, 0.14, DEEP * 0.9, 0, TALL, 0), metal));
  return colored(g);
}

// --- Primeurs : fruits tournés, un peu irréguliers, à la couleur changeante
function fruit(profile, color, { seg = 10, wobble = 0.05, ribs = 0 } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg), p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + wobble * Math.sin(a * 2 + y * 3) + ribs * Math.cos(a * 5);
    p.setXYZ(i, x * k, y, z * k);
    c.set(color(y, a)); const s = 0.86 + 0.14 * Math.sin(a * 3 + y * 5); col.push(c.r * s, c.g * s, c.b * s);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g.toNonIndexed();
}
const globe = (r, flat = 1, n = 7) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * Math.PI; return [Math.max(0.001, Math.sin(a) * r), (-Math.cos(a) * flat + flat) * r]; });
function banana() { // une main de bananes
  const out = [];
  for (let i = 0; i < 5; i++) {
    const pts = Array.from({ length: 6 }, (_, k) => { const t = k / 5; return V(Math.sin(t * 2.2) * 0.75 + 0.05, 0.16 + 0.95 * t * t, 0).applyAxisAngle(V(0, 1, 0), (i - 2) * 0.34); });
    out.push(tone(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.17, 6), i % 2 ? 0xffd72e : 0xf7c51e));
  }
  return colored(out);
}
function pineapple() {
  const out = [fruit([[0.001, 0], [0.38, 0.05], [0.52, 0.4], [0.5, 0.9], [0.34, 1.25], [0.001, 1.3]], (y, a) => ((Math.floor(y * 7) + Math.floor(a * 3)) % 2 ? '#c98a22' : '#e0aa3a'), { seg: 12 })];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, k = 0.12 + (i % 3) * 0.1; out.push(tone(new THREE.ConeGeometry(0.1, 0.8, 4).scale(1, 1, 0.4).translate(0, 0.4, 0).rotateX(k * 3).rotateY(a).translate(0, 1.22, 0), i % 2 ? 0x3f8a3c : 0x5aa648)); }
  return colored(out);
}
const FRUITS = {
  orange: [() => fruit(globe(0.44), () => '#f58a1c', { wobble: 0.02 }), 0.86], pomme: [() => fruit([[0.001, 0.08], [0.26, 0], [0.45, 0.3], [0.44, 0.58], [0.25, 0.78], [0.001, 0.68]], (y, a) => (Math.sin(a * 2) + y > 1 ? '#e2b03a' : '#cf2a22')), 0.86],
  verte: [() => fruit([[0.001, 0.08], [0.26, 0], [0.45, 0.3], [0.44, 0.58], [0.25, 0.78], [0.001, 0.68]], () => '#8cc63a'), 0.86], citron: [() => fruit([[0.001, 0], [0.12, 0.06], [0.33, 0.3], [0.36, 0.55], [0.2, 0.85], [0.08, 0.95], [0.001, 1]], () => '#ffe03c'), 0.76],
  tomate: [() => fruit(globe(0.46, 0.8), (y) => (y > 0.68 ? '#3f8f3a' : '#dc3322'), { ribs: 0.04 }), 0.9], aubergine: [() => fruit([[0.001, 0], [0.3, 0.1], [0.38, 0.45], [0.27, 0.95], [0.2, 1.15], [0.08, 1.25], [0.001, 1.4]], (y) => (y > 1.08 ? '#4f8a3a' : '#4a2358')), 0.8],
  pasteque: [() => fruit(globe(0.85, 0.88, 9), (y, a) => (Math.sin(a * 9 + Math.sin(y * 7) * 0.6) > 0.15 ? '#2f6d34' : '#8cc261'), { seg: 24, wobble: 0.01 }), 1.62], banane: [banana, 1.25], ananas: [pineapple, 1.1],
};
// Une cagette pleine, 2,6 x 2,2 m
function crate(name, r) {
  const [make, step] = FRUITS[name], w = 2.6, d = 2.2, out = [tone(box(w, 0.1, d, 0, 0.05, 0), 0x9a6d3e)];
  for (const s of [-1, 1]) for (const y of [0.22, 0.52]) out.push(tone(box(w, 0.22, 0.08, 0, y, s * d / 2), y > 0.4 ? 0xc89a62 : 0xb5854e), tone(box(0.08, 0.22, d, s * w / 2, y, 0), y > 0.4 ? 0xc08f56 : 0xab7c47));
  const nx = Math.max(1, Math.floor((w - 0.1) / step)), nz = Math.max(1, Math.floor((d - 0.1) / step));
  for (let l = 0; l < 2; l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz - l; j++) out.push(make().rotateY(r() * 6).translate((i - (nx - l - 1) / 2) * step, 0.12 + l * step * 0.72, (j - (nz - l - 1) / 2) * step));
  return colored(out);
}

// --- Lettres de l'enseigne, en relief
const LETTRES = {
  I: [[[0, 0], [2.2, 0], [2.2, 9], [0, 9]]], N: [[[0, 0], [2.1, 0], [2.1, 5.2], [5, 0], [7, 0], [7, 9], [4.9, 9], [4.9, 3.9], [2, 9], [0, 9]]], T: [[[2.5, 0], [4.7, 0], [4.7, 7], [7.2, 7], [7.2, 9], [0, 9], [0, 7], [2.5, 7]]],
  E: [[[0, 0], [6.2, 0], [6.2, 2], [2.2, 2], [2.2, 3.6], [5.6, 3.6], [5.6, 5.4], [2.2, 5.4], [2.2, 7], [6.2, 7], [6.2, 9], [0, 9]]],
  R: [[[0, 0], [2.2, 0], [2.2, 3.2], [2.9, 3.2], [4.7, 0], [7.2, 0], [5.1, 3.6], [6.4, 4.5], [6.9, 6], [6.6, 7.6], [5.5, 8.7], [4, 9], [0, 9]], [[2.2, 5], [3.8, 5], [4.6, 5.5], [4.7, 6.2], [4.4, 6.9], [3.7, 7.2], [2.2, 7.2]]],
};
function sign3d(word) {
  const out = []; let x = 0;
  for (const c of word) {
    const [outer, ...holes] = LETTRES[c], s = new THREE.Shape(outer.map((p) => new THREE.Vector2(...p)));
    for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p))));
    out.push(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.25, bevelSegments: 3 }).translate(x, 0, 0));
    x += Math.max(...outer.map((p) => p[0])) + 1.6;
  }
  return merge(out).translate(-(x - 1.6) / 2, 0, 0);
}

// --- Dehors : voiture (22 m, avant vers +z) et caddie
export function car() {
  const slab = (pts, w, bevel) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(w - bevel * 2) / 2).rotateY(-Math.PI / 2); };
  const wheel = (z, x, r, w) => new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2).translate(x, 1.75, z), dark = [], shiny = [];
  const body = [slab([[-10, 1.5], [10, 1.5], [10.4, 3], [10, 4.4], [5, 5.2], [-9, 5.4], [-10.4, 4.6], [-10.4, 2.6]], 9, 0.5), slab([[-7.2, 8.4], [-1.4, 8.6], [0.2, 8.3], [0, 8.15], [-1.4, 8.3], [-7.2, 8.1]], 7.2, 0.35)];
  for (const z of [6.3, -6.4]) for (const x of [-4.1, 4.1]) { dark.push(wheel(z, x, 1.8, 1.2)); shiny.push(wheel(z, x * 1.03, 1.05, 1.1)); }
  dark.push(box(9.2, 0.7, 0.6, 0, 1.9, 10.6), box(9.2, 0.7, 0.6, 0, 1.9, -10.7));
  for (const x of [-3.1, 3.1]) shiny.push(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 16).rotateX(Math.PI / 2).translate(x, 3.4, 10.7));
  shiny.push(box(2.8, 0.8, 0.1, 0, 2.7, 10.95), box(2.8, 0.8, 0.1, 0, 3, -10.98));
  return { body: merge(body), glass: merge([slab([[-9, 5.2], [4, 5.1], [0.3, 8.1], [-7.4, 8.1]], 7.7, 0.3)]), dark: merge(dark), shiny: merge(shiny) };
}
function trolley() { // 5 m de long, poignée vers -z
  const quad = (a, b, c, d) => { const n = V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(), l = V(...a).distanceTo(V(...b)), h = V(...a).distanceTo(V(...d)), p = [], nn = [], u = [], uv = [[0, 0], [l, 0], [l, h], [0, h]]; for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...[a, b, c, d][k]); nn.push(n.x, n.y, n.z); u.push(uv[k][0] * 0.8, uv[k][1] * 0.8); } return build(p, nn, u); };
  const A = [[-1.1, 2.3, 2.3], [1.1, 2.3, 2.3], [1.25, 2.1, -1.9], [-1.25, 2.1, -1.9]], B = [[-1.35, 4.3, 2.8], [1.35, 4.3, 2.8], [1.65, 4.9, -2.3], [-1.65, 4.9, -2.3]];
  const wire = [quad(A[0], A[1], B[1], B[0]), quad(A[1], A[2], B[2], B[1]), quad(A[2], A[3], B[3], B[2]), quad(A[3], A[0], B[0], B[3]), quad(A[3], A[2], A[1], A[0])];
  const steel = [pipe([...B, B[0]], 0.09, 6)], dark = [];
  for (const s of [-1, 1]) {
    steel.push(pipe([[s * 1.55, 4.8, -2.3], [s * 1.5, 2.2, -2.1], [s * 1.35, 0.75, -1.9], [s * 1.05, 0.75, 2.2]], 0.1, 6));
    for (const z of [-1.8, 2.1]) dark.push(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14).rotateZ(Math.PI / 2).translate(s * 1.15, 0.42, z));
  }
  return { wire: merge(wire), steel: merge(steel), dark: merge(dark), handle: pipe([[-1.65, 5.15, -2.75], [1.65, 5.15, -2.75]], 0.17, 8) };
}

export function supermarche(q, { std }) {
  const { N, X, mesh, scatter, track, def, r, group, movers, half, LOW } = q, T = THREE, L = track.length, { x0, x1, z0, z1, h: H } = def.magasin;
  const inside = (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
  const free = (x, z, m = 11.2) => track.distance(x, z) > m;
  const flat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), steel = flat(0xb9c0c6, { metalness: 0.6, roughness: 0.35 }), dark = flat(0x24272b), white = flat(0xf2f4f3);
  const BLEU = '#123f8c', JAUNE = '#ffd62e';
  const put = (geo, mat, x, y, z, ry = 0, o) => { const m = mesh(geo, mat, o); m.position.set(x, y, z); m.rotation.y = ry; return m; };
  const poster = (w, h, pw, ph, draw, o = {}) => ({ geo: new T.PlaneGeometry(w, h), mat: new T.MeshStandardMaterial({ map: X.panel(pw, ph, draw), roughness: 0.7, ...o }) });
  // Au bord de la piste, face à elle : f, fraction de tour ; lat, mètres à droite
  const beside = (f, lat, y = 0) => { const p = track.point(f * L, lat); return { x: p.x, y, z: p.z, ry: track.heading(f * L) + (lat > 0 ? Math.PI / 2 : -Math.PI / 2), s: 1 }; };

  // --- Sols : bitume et pelouse dehors, carrelage dedans, percé au bac à surgelés
  const lot = (x, z) => x > -128 && x < 168 && z > 60 && z < 186;
  q.ground(X.rough([74, 74, 78], [104, 103, 104], { freq: 9, seed: 201 }), X.grass([54, 100, 38], [134, 172, 70], 202), (x, z) => ({ blend: lot(x, z) || inside(x, z) ? 0 : 1, color: [1, 1, 1] }));
  const gap = track.gaps[0], pit = { x1: track.point(gap.a).x, x0: track.point(gap.b).x, z: track.point(gap.a).z };
  const floor = new T.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new T.Vector2(x, -z)));
  floor.holes.push(new T.Path([[pit.x0, pit.z - 13], [pit.x1, pit.z - 13], [pit.x1, pit.z + 13], [pit.x0, pit.z + 13]].map(([x, z]) => new T.Vector2(x, -z))));
  const tiles = X.panel(512, 512, (g, w) => {
    const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = 1 + (r() - 0.5) * 0.05, c = (i + j) % 2 ? [236, 231, 219] : [218, 214, 204];
      g.fillStyle = `rgb(${c.map((v) => Math.round(v * k))})`; g.fillRect(i * s, j * s, s, s);
      for (let d = 0; d < 26; d++) { g.fillStyle = `rgba(90,80,70,${0.05 + r() * 0.1})`; g.fillRect(i * s + r() * s, j * s + r() * s, 1 + r() * 3, 1 + r() * 2); }
      g.strokeStyle = 'rgba(120,112,100,.55)'; g.lineWidth = 1.6; g.strokeRect(i * s, j * s, s, s);
    }
  });
  tiles.repeat.set(1 / 14, 1 / 14);
  mesh(new T.ShapeGeometry(floor).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tiles, roughness: 0.38, envMapIntensity: 1.3 }), { cast: false });

  // --- Route : bitume, puis lino bleu-gris entre deux bandes jaunes
  const lino = X.panel(512, 512, (g, w, h) => {
    g.fillStyle = '#8fa9b8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(40,60,80,.08)'; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(40,45,55,${0.07 + r() * 0.1})`; g.lineWidth = 5 + r() * 6; const x = 110 + r() * 290; g.beginPath(); g.moveTo(x, -10); g.bezierCurveTo(x + 30 * (r() - 0.5), 170, x + 60 * (r() - 0.5), 340, x, h + 10); g.stroke(); } // traces de pneus
    g.fillStyle = '#ffcf2a'; g.fillRect(26, 0, 14, h); g.fillRect(w - 40, 0, 14, h);
    g.fillStyle = '#f4f7f8'; g.fillRect(w / 2 - 5, 60, 10, 190);
    g.fillStyle = '#5c7484'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  });
  lino.wrapS = T.ClampToEdgeWrapping;
  const zAt = (from, to) => { for (let f = from; f < to; f += 0.0005) { const a = track.point(f * L).z < z1, b = track.point((f + 0.0005) * L).z < z1; if (a !== b) return f; } return from; };
  const porte = zAt(0.09, 0.2), quai = zAt(0.88, 0.94);
  const asphalt = X.asphaltRoad(203);
  q.road(asphalt, 0, porte); q.road({ map: lino }, porte, quai); q.road(asphalt, quai, 1);

  // --- Tapis roulant et mezzanine
  const ribs = X.panel(256, 256, (g, w, h) => {
    g.fillStyle = '#3f454b'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#5b636b'; g.fillRect(x, 0, 4, h); }
    g.fillStyle = 'rgba(20,22,25,.8)'; g.fillRect(0, 0, w, 7); g.fillRect(0, 128, w, 7);
    g.fillStyle = '#ffcf2a'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  });
  movers.push((t) => { ribs.offset.y = -(t * 0.5) % 1; });
  const glass = new T.MeshStandardMaterial({ color: 0xbfe3ee, transparent: true, opacity: 0.28, roughness: 0.08, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2.5 });
  q.bridge(new T.MeshStandardMaterial({ map: ribs, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), null, (s0, s1, w) => {
    for (const lat of [-w, w]) {
      mesh(ribbon(track, s0, s1, [[lat, 0.1, 0], [lat, 1.35, 1]], 6), glass, { cast: false, receive: false }).renderOrder = 4;
      const top = [], n = Math.round((s1 - s0) / 3); for (let i = 0; i <= n; i++) { const p = track.point(s0 + (i / n) * (s1 - s0), lat); top.push([p.x, p.y + 1.42, p.z]); }
      mesh(pipe(top, 0.13, 7), dark);
    }
    const posts = [], beams = [];
    for (let s = s0 + 12; s < s1 - 10; s += 13) { const a = track.point(s, -w + 0.6), b = track.point(s, w - 0.6), top = a.y - 0.7; if (top < 1.2) continue; for (const p of [a, b]) posts.push(new T.CylinderGeometry(0.38, 0.45, top + 0.1, 12).translate(p.x, top / 2, p.z)); beams.push(pipe([[a.x, top - 0.2, a.z], [b.x, top - 0.2, b.z]], 0.32, 6)); }
    mesh(merge(posts), steel); mesh(merge(beams), steel);
  });

  // --- Tremplins, arrivée, flèches
  const pallet = std(X.planks([150, 112, 70], [206, 166, 112], 204));
  q.furniture({ wood: pallet, cloth: { post: N.solid(X.rough([190, 194, 198], [222, 225, 228], { freq: 4, seed: 205 })), color: BLEU } });

  // --- Bâtiment : murs, portes, plafond, toit
  const doorA = track.point(porte * L).x, doorB = track.point(quai * L).x, DOOR = 14, HOLE = 15, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0;
  const inner = std({ map: X.panel(256, 256, (g, w, h) => { g.fillStyle = '#e6e3d9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '255,255,255' : '170,160,140'},.03)`; g.fillRect(r() * w, r() * h, 20 + r() * 40, 6 + r() * 20); } g.strokeStyle = 'rgba(130,125,115,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }) }), clad = X.panel(256, 256, (g, w, h) => { g.fillStyle = '#e9ecec'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = '#d3d8da'; g.fillRect(x, 0, 6, h); g.fillStyle = '#f7f9f9'; g.fillRect(x + 6, 0, 3, h); } });
  const outer = new T.MeshStandardMaterial({ map: clad, roughness: 0.55, metalness: 0.15 });
  const wall = [block(1, H, D, x0 - 0.5, H / 2, cz, { r: 0, tile: 9 }), block(1, H, D, x1 + 0.5, H / 2, cz, { r: 0, tile: 9 }), block(W, H, 1, cx, H / 2, z0 - 0.5, { r: 0, tile: 9 })];
  const south = [[x0, doorA - HOLE], [doorA + HOLE, doorB - HOLE], [doorB + HOLE, x1]], front = [];
  for (const [a, b] of south) if (b > a) { wall.push(block(b - a, H, 0.5, (a + b) / 2, H / 2, z1, { r: 0, tile: 9 })); front.push(block(b - a, H + 1.5, 0.6, (a + b) / 2, (H + 1.5) / 2, z1 + 0.6, { r: 0, tile: 9 })); }
  for (const d of [doorA, doorB]) { const w = Math.min(HOLE * 2, 2 * Math.min(d + HOLE - x0, HOLE)); wall.push(block(w, H - DOOR, 0.5, d, (H + DOOR) / 2, z1, { r: 0, tile: 9 })); front.push(block(w, H + 1.5 - DOOR, 0.6, d, (H + 1.5 + DOOR) / 2, z1 + 0.6, { r: 0, tile: 9 })); }
  mesh(merge(wall), inner, { cast: false });
  mesh(merge([...front, block(0.4, H + 1.5, D + 1, x0 - 1.2, (H + 1.5) / 2, cz, { r: 0, tile: 9 }), block(0.4, H + 1.5, D + 1, x1 + 1.2, (H + 1.5) / 2, cz, { r: 0, tile: 9 }), block(W + 2, H + 1.5, 0.4, cx, (H + 1.5) / 2, z0 - 1.2, { r: 0, tile: 9 })]), outer, { cast: false });
  const slabs = X.panel(256, 256, (g, w, h) => { g.fillStyle = '#eceff0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c3cacd'; g.lineWidth = 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.strokeRect(i * 64, j * 64, 64, 64); for (let d = 0; d < 16; d++) { g.fillStyle = 'rgba(120,130,135,.25)'; g.fillRect(i * 64 + 6 + r() * 52, j * 64 + 6 + r() * 52, 2, 2); } } });
  slabs.repeat.set(W / 24, D / 24);
  put(new T.PlaneGeometry(W, D).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: slabs, color: 0xdfe4e6 }), cx, H, cz, 0, { cast: false, receive: false });
  const gravel = X.rough([150, 152, 152], [182, 184, 184], { freq: 5, seed: 207 }); for (const t of Object.values(gravel)) t.repeat.set(16, 11);
  put(new T.PlaneGeometry(W + 2, D + 2).rotateX(-Math.PI / 2), std(gravel), cx, H + 1, cz, 0, { cast: false });
  mesh(merge(south.filter(([a, b]) => b > a).map(([a, b]) => box(b - a, 1.6, 0.5, (a + b) / 2, 0, z1 + 1.1))), flat(0x5b656c));
  // Néons et poutres
  const lamps = [], trusses = [], posts = [];
  for (let z = z0 + 14; z < z1 - 4; z += 23) { trusses.push({ x: cx, y: H - 1.1, z: z + 11.5, s: 1 }); for (let x = x0 + 12; x < x1 - 6; x += 20) lamps.push({ x, y: H - 2.2, z, s: 1 }); }
  scatter(new T.BoxGeometry(11, 0.3, 1.1), new T.MeshBasicMaterial({ color: 0xffffff }), lamps, { cast: false, receive: false });
  const truss = [box(W, 0.35, 0.5, 0, 0.8, 0), box(W, 0.35, 0.5, 0, -0.9, 0)]; for (let x = -W / 2; x < W / 2 - 4; x += 8) truss.push(pipe([[x, -0.9, 0], [x + 4, 0.8, 0], [x + 8, -0.9, 0]], 0.13, 5));
  scatter(merge(truss), white, trusses, { cast: false });
  for (let x = x0 + 22; x < x1 - 10; x += 34) for (let z = z0 + 18; z < z1 - 8; z += 34) if (free(x, z, 12.5)) posts.push({ x, y: 0, z, s: 1 });
  scatter(merge([block(1.5, H, 1.5, 0, H / 2, 0, { r: 0.15 })]), white, posts); scatter(merge([block(1.7, 3, 1.7, 0, 1.5, 0, { r: 0.15 })]), flat(0xffcf2a), posts);
  // Frise colorée en haut des murs
  const frieze = X.panel(1024, 128, (g, w, h) => { g.fillStyle = BLEU; g.fillRect(0, 0, w, h); g.fillStyle = JAUNE; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); for (let i = 0; i < 4; i++) text(g, ['INTER', 'TOUT EN GRAND', 'INTER', 'BANANES À GOGO'][i], 128 + i * 256, h / 2 + 4, 44, 226, i % 2 ? '#fff' : JAUNE); });
  const band = (w, x, z, ry) => { const g = new T.PlaneGeometry(w, 5), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * Math.max(1, Math.round(w / 42))); put(g, friezeM, x, H - 6.5, z, ry, { cast: false }); }, friezeM = new T.MeshStandardMaterial({ map: frieze, roughness: 0.7 });
  band(W, cx, z0 + 0.1, 0); band(D, x0 + 0.1, cz, Math.PI / 2); band(D, x1 - 0.1, cz, -Math.PI / 2); band(W, cx, z1 - 0.4, Math.PI);

  // --- Façade : enseigne, vitrines, portes coulissantes
  put(new T.PlaneGeometry(74, 13.5), flat(0x123f8c, { roughness: 0.45 }), -28, H - 5.4, z1 + 1.02, 0, { cast: false });
  put(sign3d('INTER').scale(1.12, 1.12, 1), new T.MeshStandardMaterial({ color: 0xffd62e, roughness: 0.35, emissive: 0xc98a00, emissiveIntensity: 0.35 }), -28, H - 10.6, z1 + 1.1);
  const vitrine = poster(26, 11, 1024, 432, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, w, h); k.addColorStop(0, '#9fc9dc'); k.addColorStop(0.5, '#dff0f5'); k.addColorStop(1, '#86b4ca'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,90,110,.35)'; for (let i = 0; i < 9; i++) { g.fillRect(40 + i * 112, 230, 80, 202); g.fillStyle = `hsla(${i * 47},60%,50%,.35)`; }
    [['BANANES', '−50 %', '#e8452e'], ['NOISETTES', '2 + 1', '#2f8f4a'], ['POSTO', 'PROPRE !', '#1f7fb0']].forEach(([a, b, c], i) => { const x = 180 + i * 330; g.fillStyle = c; g.beginPath(); g.roundRect(x - 125, 50, 250, 210, 18); g.fill(); text(g, a, x, 105, 50, 220, '#fff'); text(g, b, x, 190, 86, 220, JAUNE); });
    g.strokeStyle = '#6d7b84'; g.lineWidth = 16; g.strokeRect(0, 0, w, h); for (const x of [345, 675]) g.strokeRect(0, 0, x, h);
  }, { roughness: 0.25, envMapIntensity: 1.6 });
  for (const x of [-58, -28, 2, 32, 62]) { put(vitrine.geo, vitrine.mat, x, 7, z1 + 1.05, 0, { cast: false }); put(vitrine.geo, vitrine.mat, x, 7, z1 - 0.35, Math.PI, { cast: false }); }
  const frame = merge([box(1.4, DOOR, 2.2, -HOLE + 0.7, DOOR / 2, 0), box(1.4, DOOR, 2.2, HOLE - 0.7, DOOR / 2, 0), box(HOLE * 2, 1.4, 2.2, 0, DOOR + 0.3, 0)]);
  put(frame, flat(0x123f8c), doorA, 0, z1 + 0.3); put(frame, flat(0xffcf2a), doorB, 0, z1 + 0.3);
  const enter = poster(20, 3.2, 640, 102, (g, w, h) => { g.fillStyle = JAUNE; g.fillRect(0, 0, w, h); text(g, 'ENTRÉE', w / 2, h / 2 + 4, 78, w, BLEU); }), out = poster(20, 3.2, 640, 102, (g, w, h) => { g.fillStyle = '#e8452e'; g.fillRect(0, 0, w, h); text(g, 'SORTIE', w / 2, h / 2 + 4, 78, w, '#fff'); });
  put(enter.geo, enter.mat, doorA, DOOR + 2.7, z1 + 1.1); put(out.geo, out.mat, doorB, DOOR + 2.7, z1 - 0.4, Math.PI);
  // Deux vantaux de verre, qui s'ouvrent quand la caméra approche
  const leaf = merge([box(0.35, DOOR - 0.6, 0.2, -5.4, DOOR / 2, 0), box(0.35, DOOR - 0.6, 0.2, 5.4, DOOR / 2, 0), box(11, 0.35, 0.2, 0, 0.4, 0), box(11, 0.35, 0.2, 0, DOOR - 0.6, 0)]);
  const leaves = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(doorA + s * 5.6, 0, z1 - 1); mesh(leaf, steel, { parent: g }); mesh(new T.PlaneGeometry(10.6, DOOR - 1).translate(0, DOOR / 2, 0), glass, { parent: g, cast: false, receive: false }).renderOrder = 4; group.add(g); return [g, s]; });
  let open = 0;
  movers.push((t, dt, camera) => { const near = Math.hypot(camera.position.x - doorA, camera.position.z - z1) < 95 ? 1 : 0; open += (near - open) * (1 - Math.exp(-3 * dt)); for (const [g, s] of leaves) g.position.x = doorA + s * (5.6 + 9.2 * open); });

  // --- Les rayons
  const goods = new T.MeshStandardMaterial({ map: planche(X, LOW), roughness: 0.45, envMapIntensity: 1.2 });
  const bays = Object.fromEntries(Object.keys(RAYONS).map((k) => [k, []])), shells = [], freezers = [], ends = [[], [], [], []];
  let endId = 0;
  // Une rangée de meubles de (xa, za) à (xb, zb), interrompue là où passe la route
  function row(xa, za, xb, zb, kinds, { skip = [] } = {}) {
    const d = Math.hypot(xb - xa, zb - za), ux = (xb - xa) / d, uz = (zb - za) / d, n = Math.floor(d / BAY), ry = Math.atan2(-uz, ux);
    const ok = (i) => { if (i < 0 || i >= n || skip.includes(i)) return false; for (const e of [-1, 0, 1]) for (const w of [-1, 1]) { const x = xa + ux * (i + 0.5 + e * 0.5) * BAY - uz * w * DEEP / 2, z = za + uz * (i + 0.5 + e * 0.5) * BAY + ux * w * DEEP / 2; if (!free(x, z)) return false; } return true; };
    for (let i = 0; i < n; i++) {
      if (!ok(i)) continue;
      const kind = kinds[Math.floor(i / n * kinds.length)], p = { x: xa + ux * (i + 0.5) * BAY, y: 0, z: za + uz * (i + 0.5) * BAY, ry, s: 1 };
      bays[kind].push(p); (kind === 'surgeles' ? freezers : shells).push(p);
      for (const e of [-1, 1]) if (!ok(i + e)) { const k = e * (BAY / 2 + 0.25); ends[endId++ % 4].push({ x: p.x + ux * k, y: 0, z: p.z + uz * k, ry: ry + e * Math.PI / 2, s: 1 }); }
    }
  }
  row(-72, 68, -72, -66, ['petitdej', 'epicerie', 'boissons'], { skip: [3, 4, 9, 13] });
  row(-60, -62.5, 20, -62.5, ['conserves', 'epicerie', 'menage'], { skip: [4] });
  for (const [z, k, s] of [[-50, ['jouets', 'epicerie'], [3]], [-36, ['menage', 'conserves'], [6]], [-22, ['petitdej', 'jouets'], [2, 5]]]) row(-58, z, 10, z, k, { skip: s });
  row(20.5, -58, 20.5, 0, ['jouets', 'petitdej'], { skip: [4] });
  row(-40, -7.5, 30, -7.5, ['surgeles']); row(-36, 23.5, 66, 23.5, ['surgeles', 'surgeles', 'conserves']);
  row(-40, 33.5, 70, 33.5, ['boissons', 'epicerie', 'boissons'], { skip: [5] });
  row(52, -92, 52, 20, ['jouets', 'petitdej', 'menage'], { skip: [5, 9] }); row(67.5, -96, 67.5, 24, ['epicerie', 'conserves', 'boissons'], { skip: [7] });
  row(98.6, -44, 98.6, 60, ['menage', 'jouets', 'epicerie']);
  for (const [k, list] of Object.entries(bays)) scatter(products(k, r), goods, list);
  scatter(gondola(0xd9dde0, 0xc9b78e, 0xffd62e), paint, shells);
  scatter(gondola(0xe9f4fa, 0x9fd4ec, 0x2f8fd8), paint, freezers);
  { // portes vitrées des congélateurs, et leur lumière
    const doors = [], frames = [], lights = [];
    for (const s of [-1, 1]) { doors.push(new T.PlaneGeometry(BAY, TALL - 0.9).translate(0, TALL / 2 + 0.3, 0).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0, s * (DEEP / 2 + 0.3))); for (const x of [-4, -1.35, 1.35]) frames.push(box(0.16, TALL - 0.6, 0.2, x, TALL / 2 + 0.2, s * (DEEP / 2 + 0.32))); lights.push(box(BAY - 0.3, 0.24, 0.24, 0, TALL - 0.3, s * (DEEP / 2 - 0.2))); }
    scatter(merge(frames), steel, freezers); scatter(merge(lights), new T.MeshBasicMaterial({ color: 0xeaf8ff }), freezers, { cast: false });
    scatter(merge(doors), new T.MeshStandardMaterial({ color: 0xcdeaf6, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, envMapIntensity: 3 }), freezers, { cast: false, receive: false });
  }
  [['BANANES', '−50 %', '#e8452e', 'banane'], ['NOISETTES', '2 + 1', '#7a3d18', 'noisette'], ['POMPOPS', 'MIAM !', '#1f7fc8', 'pom'], ['PROMO', 'GLOUP !', '#7b4bb0', 'monstre']].forEach(([a, b, c, d], i) => { // têtes de gondole
    const p = X.panel(384, 640, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(w / 2, 380); g.arc(w / 2, 380, 620, k * 0.449, k * 0.449 + 0.22); g.fill(); } text(g, a, w / 2, 84, 84, w - 50, '#fff', '#2b1a0e'); text(g, b, w / 2, 205, 116, w - 50, JAUNE, '#2b1a0e'); g.save(); g.translate(w / 2 - 128 * 2.1, 420 - 160 * 2.1); g.scale(2.1, 2.1); DESSINS[d](g); g.restore(); g.fillStyle = JAUNE; g.fillRect(0, h - 40, w, 40); });
    scatter(new T.PlaneGeometry(DEEP, TALL).translate(0, TALL / 2, 0.29), new T.MeshStandardMaterial({ map: p, roughness: 0.6 }), ends[i]);
    scatter(box(DEEP + 0.3, TALL + 0.3, 0.5, 0, TALL / 2 + 0.15, 0), white, ends[i]);
  });

  // --- Primeurs, le long de l'entrée
  const crates = Object.fromEntries(Object.keys(FRUITS).map((k) => [k, []])), stalls = [], names = Object.keys(FRUITS);
  for (let i = 0; i < 12; i++) {
    const p = beside(0.142 + i * 0.0088, -14.6), c = Math.cos(p.ry), s = Math.sin(p.ry);
    if (!free(p.x + s * 3, p.z + c * 3)) continue;
    stalls.push(p);
    for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) { const u = (k - 1) * 2.8, v = 2.1 - e * 2.15; crates[names[(i * 2 + (k + e > 2 ? 1 : 0) + (e === 2 ? 3 : 0)) % names.length]].push({ x: p.x + c * u + s * v, y: 1 + e * 1.35, z: p.z - s * u + c * v, ry: p.ry, s: 1 }); }
  }
  for (const k of names) scatter(crate(k, r), paint, crates[k]);
  scatter(colored([tone(box(8.7, 0.9, 6.6, 0, 0.45, 0), 0x3f7f4a), tone(box(8.7, 2.3, 4.4, 0, 1.15, -1.1), 0x4a9156), tone(box(8.7, 3.65, 2.2, 0, 1.82, -2.2), 0x3f7f4a), tone(box(8.7, 0.5, 0.15, 0, 0.75, 3.35), 0xffd62e)]), paint, stalls);

  // --- Frais, contre le mur du fond : quatre étals sous leur store rayé
  const loaf = N.solid(X.rough([178, 110, 48], [226, 168, 92], { freq: 8, seed: 208 })), iceM = std(X.ice([150, 200, 226], [226, 242, 250], { seed: 209 }), { roughness: 0.25 });
  const tube = (pts, rad, o) => new N.Shape().tube(pts.map((p) => V(...p)), rad, 10, { caps: true, ...o }).build();
  const fish = colored([tone(tube([[-1.5, 0, 0], [-1, 0, 0], [-0.2, 0.05, 0], [0.7, 0.02, 0], [1.3, 0, 0]], [0.12, 0.2, 0.46, 0.4, 0.12]), 0x7fa6b8), tone(new T.ConeGeometry(0.5, 0.8, 4).scale(1, 1, 0.2).rotateZ(-Math.PI / 2).translate(-1.8, 0, 0), 0x4f7688), tone(new T.SphereGeometry(0.1, 8, 6).translate(0.95, 0.12, 0.27), 0x111111)]);
  const wheelC = colored([tone(new T.CylinderGeometry(1, 1, 0.8, 24, 1, false, 0.5, 5.4).translate(0, 0.4, 0), 0xe9a62c), tone(box(0.98, 0.78, 0.02, 0.49, 0.4, 0).rotateY(-0.5 + Math.PI / 2 - Math.PI), 0xffe08a), tone(box(0.98, 0.78, 0.02, 0.49, 0.4, 0).rotateY(-5.9 + Math.PI / 2 - Math.PI), 0xffe08a)]);
  const ham = colored([tone(new T.LatheGeometry([[0.001, 0], [0.7, 0.15], [0.9, 0.7], [0.7, 1.3], [0.35, 1.8], [0.2, 2]].map((p) => new T.Vector2(...p)), 14), 0xc4574a), tone(new T.CylinderGeometry(0.13, 0.16, 0.8, 8).translate(0, 2.3, 0), 0xf3e8d2)]);
  const counters = [
    ['BOULANGERIE', 0.268, '#a8642a', tube([[-1.5, 0.25, 0], [-0.8, 0.3, 0], [0, 0.32, 0], [0.8, 0.3, 0], [1.5, 0.25, 0]], [0.1, 0.3, 0.34, 0.3, 0.1]), loaf],
    ['FROMAGERIE', 0.293, '#d99a1c', wheelC, paint], ['POISSONNERIE', 0.318, '#1f7fb0', fish, paint], ['BOUCHERIE', 0.343, '#b8322b', ham, paint],
  ];
  const counter = colored([tone(box(23, 2.6, 4.4, 0, 1.3, 0), 0xf2f2ee), tone(box(23.3, 0.3, 4.8, 0, 2.7, 0), 0x8d979d), tone(box(23, 0.5, 0.1, 0, 0.6, 2.25), 0x5b656c)]);
  for (const [name, f, color, geo, mat] of counters) {
    const o = new T.Group(), p = beside(f + 0.006, -14.8); o.position.set(p.x, 0, p.z); o.rotation.y = p.ry; group.add(o);
    mesh(counter, paint, { parent: o });
    if (name === 'POISSONNERIE') { const bed = new T.PlaneGeometry(22, 4, 44, 8).rotateX(-Math.PI / 2), a = bed.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, 2.95 + 0.35 * r()); bed.computeVertexNormals(); mesh(bed, iceM, { parent: o }); }
    const goodsI = new T.InstancedMesh(geo, mat, 22), M = new T.Matrix4(); goodsI.castShadow = true;
    for (let i = 0; i < 22; i++) goodsI.setMatrixAt(i, M.compose(V((i % 11 - 5) * 2, name === 'POISSONNERIE' ? 3.5 : 2.86, i < 11 ? 1.1 : -1), new T.Quaternion().setFromEuler(new T.Euler(0, (name === 'BOULANGERIE' || name === 'POISSONNERIE' ? 1.2 : 0) + (r() - 0.5) * 0.5, 0)), V(1, 1, 1)));
    goodsI.computeBoundingSphere(); o.add(goodsI);
    const stripes = X.panel(512, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#fbf7ee' : color; g.fillRect(i * 32, 0, 32, h); } });
    const awn = new T.PlaneGeometry(24, 4.4, 32, 6), a = awn.attributes.position; for (let i = 0; i < a.count; i++) { const v = a.getY(i) / 4.4 + 0.5; a.setXYZ(i, a.getX(i), 7 + 2.4 * v + 0.25 * Math.sin(v * 3), 3 - 4.6 * v); } awn.computeVertexNormals();
    mesh(awn, new T.MeshStandardMaterial({ map: stripes, roughness: 0.85, side: T.DoubleSide }), { parent: o });
    mesh(colored([-11.6, 11.6].map((x) => tone(new T.CylinderGeometry(0.16, 0.16, 7.2, 8).translate(x, 3.6, 2.8), 0xd9dde0))), paint, { parent: o });
    const s = poster(17, 3.4, 768, 154, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20); text(g, name, w / 2, h / 2 + 5, 96, w - 70, '#fff', '#2b1a0e', 0.12); });
    mesh(s.geo, s.mat, { parent: o }).position.set(0, 11.6, 0); mesh(box(17.4, 3.8, 0.3, 0, 11.6, -0.2), white, { parent: o });
  }

  // --- Le bac à surgelés : la route saute par-dessus
  {
    const w = pit.x1 - pit.x0, px = (pit.x0 + pit.x1) / 2, deep = 15;
    const lining = new T.BoxGeometry(w + 0.1, deep, 26.2), u = lining.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * 1.2);
    const liner = new T.MeshStandardMaterial({ ...X.ice([96, 160, 204], [206, 234, 246], { seed: 210 }), side: T.BackSide, roughness: 0.35, emissive: 0x2a6f9c, emissiveIntensity: 0.4 });
    put(lining, liner, px, -deep / 2 - 0.05, pit.z, 0, { cast: false });
    const lid = put(new T.PlaneGeometry(w, 26).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.32, depthWrite: false }), px, -6, pit.z, 0, { cast: false, receive: false }); lid.renderOrder = 1;
    movers.push((t) => { lid.position.y = -5.6 + 0.4 * Math.sin(t * 0.8); });
    const list = [28, 29, 30, 31].map(() => []); for (let i = 0; i < 44; i++) list[i % 4].push({ x: pit.x0 + 1 + r() * (w - 2), y: -9.6 + r() * 2.2, z: pit.z - 12 + r() * 24, rx: (r() - 0.5) * 2, ry: r() * 6.28, rz: (r() - 0.5) * 1.6, s: 1.25 });
    [28, 29, 30, 31].forEach((k, i) => scatter(pack(k, 1.8, 2.2, 0.8), goods, list[i]));
    const rim = X.panel(256, 64, (g, rw, h) => { g.fillStyle = JAUNE; g.fillRect(0, 0, rw, h); g.fillStyle = '#23262a'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 48, 0); g.lineTo(i * 32 + 32, 0); g.fill(); } }), rimM = new T.MeshStandardMaterial({ map: rim, roughness: 0.6 });
    for (const x of [pit.x0 - 0.35, pit.x1 + 0.35]) put(block(0.7, 0.5, 27, 0, 0, 0, { r: 0, tile: 4 }), rimM, x, -0.2, pit.z);
    for (const s of [-1, 1]) { put(block(w + 1.4, 1.6, 0.8, 0, 0, 0, { r: 0.1, tile: 4 }), white, px, 0.7, pit.z + s * 13.2); put(block(w + 1.4, 0.4, 0.9, 0, 0, 0, { r: 0, tile: 4 }), rimM, px, 1.6, pit.z + s * 13.2); }
  }

  // --- Caisses
  const belts = X.panel(64, 128, (g, w, h) => { g.fillStyle = '#2c2f33'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b3f44'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 5); }); belts.repeat.set(1, 4);
  movers.push((t) => { belts.offset.y = (t * 0.35) % 1; });
  const tills = []; for (let x = -68; x < 74; x += 11.5) if (free(x, 61)) tills.push({ x, y: 0, z: 67.5, s: 1 });
  scatter(colored([tone(box(3.6, 2.7, 12, 0, 1.35, 0), 0xe8ebec), tone(box(3.7, 0.5, 12.1, 0, 0.9, 0), 0x123f8c), tone(box(0.3, 0.5, 12, -1.75, 2.9, 0), 0x8d979d), tone(box(0.3, 0.5, 12, 1.75, 2.9, 0), 0x8d979d), tone(box(2.2, 1.6, 0.5, 2.6, 4.6, 3.4), 0x24272b), tone(box(0.3, 2.2, 0.3, 2.6, 3.4, 3.4), 0x8d979d), tone(box(0.3, 9, 0.3, -2.1, 4.5, -4.6), 0xb9c0c6)]), paint, tills);
  scatter(new T.PlaneGeometry(3.2, 11.8).rotateX(-Math.PI / 2).translate(0, 2.74, 0), new T.MeshStandardMaterial({ map: belts, roughness: 0.7 }), tills, { cast: false });
  tills.forEach((p, i) => { const s = poster(2.6, 2.6, 128, 128, (g, w, h) => { g.fillStyle = i % 3 === 1 ? '#c8322b' : '#2f9a4a'; g.beginPath(); g.roundRect(0, 0, w, h, 20); g.fill(); g.fillRect(0, 0, w, h); text(g, String(i + 1), w / 2, h / 2 + 6, 96, w, '#fff'); }, { emissive: 0xffffff, emissiveIntensity: 0 }); mesh(box(2.7, 2.7, 0.3, p.x - 2.1, 9.6, p.z - 4.6), white); put(s.geo, s.mat, p.x - 2.1, 9.6, p.z - 4.78, Math.PI, { cast: false }); });
  [0, 13, 16, 24, 27].forEach((k, i) => scatter([pack(k, 1.5, 2.1, 0.8), pack(k, 1.4, 1.4, 1.4), bottle(k), jug(k), pack(k, 1.8, 1.8, 1.4)][i], goods, tills.filter((_, j) => (j + i) % 2).map((p) => ({ x: p.x + (r() - 0.5) * 1.2, y: 2.75, z: p.z - 4.6 + i * 2 + r(), ry: Math.PI + (r() - 0.5) * 1.4, s: 1 }))));

  // --- Réserve : cloison, palettiers, chambre froide
  put(merge([block(0.8, H, 132, 0, H / 2, 0, { r: 0, tile: 9 })]), inner, 103, 0, 14, 0, { cast: false });
  const carton = (label) => new T.MeshStandardMaterial({ roughness: 0.9, map: X.panel(256, 256, (g, w, h) => { g.fillStyle = '#c0935c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,60,30' : '235,200,150'},.12)`; g.fillRect(r() * w, r() * h, 10 + r() * 30, 1.5); } g.fillStyle = 'rgba(232,214,170,.85)'; g.fillRect(w / 2 - 18, 0, 36, h); text(g, label, w / 2, 96, 60, 220, '#4a2c12'); text(g, '▲ ▲', w / 2, 180, 50, 220, '#4a2c12'); g.strokeStyle = 'rgba(80,50,20,.7)'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); }) });
  const racks = [], boxes = [[], [], []];
  for (const x of [107.4, 137]) for (let z = -42; z < 74; z += 10.4) { if (!free(x + (x < 120 ? 2 : -2), z, 11)) continue; racks.push({ x, y: 0, z, ry: Math.PI / 2, s: 1 }); for (const y of [0.3, 5.3, 10.3]) for (const k of [-1, 0, 1]) if (r() < 0.86) boxes[Math.floor(r() * 3)].push({ x, y: y + 0.05, z: z + k * 3.2, ry: (r() - 0.5) * 0.14 + (x < 120 ? 1 : -1) * Math.PI / 2, s: 0.92 + r() * 0.12 }); }
  const rack = []; for (const x of [-5.1, 5.1]) for (const z of [-1.9, 1.9]) rack.push(tone(box(0.3, 15.5, 0.3, x, 7.75, z), 0x1f5fa8)); for (const y of [0.15, 5.1, 10.1]) for (const z of [-1.9, 1.9]) rack.push(tone(box(10.3, 0.4, 0.25, 0, y, z), 0xf07a1c)); for (const y of [0.2, 5.2, 10.2]) rack.push(tone(box(10, 0.12, 3.6, 0, y, 0), 0xb58a55));
  scatter(colored(rack), paint, racks);
  ['BANANES', 'POSTO', 'FRAGILE'].forEach((l, i) => scatter(merge([box(2.9, 3.6, 3.2, 0, 1.8, 0)]), carton(l), boxes[i]));
  {
    const [ta, tb] = track.tunnels[0].map((f) => f * L), a = track.point(ta), b = track.point(tb), len = Math.abs(b.z - a.z), w = half + 1.4, top = 8.4, o = new T.Group(); o.position.set(a.x, 0, (a.z + b.z) / 2); group.add(o);
    const panels = new T.MeshStandardMaterial({ map: X.panel(256, 256, (g, pw, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#dff1fa'); k.addColorStop(1, '#b4dcf0'); g.fillStyle = k; g.fillRect(0, 0, pw, h); g.fillStyle = '#9cc4d8'; g.fillRect(0, 0, 5, h); for (let i = 0; i < 260; i++) disc(g, r() * pw, h - r() * r() * h, 1 + r() * 5, 'rgba(255,255,255,.5)'); }), roughness: 0.35 });
    mesh(merge([block(0.7, top, len, -w, top / 2, 0, { r: 0, tile: 8 }), block(0.7, top, len, w, top / 2, 0, { r: 0, tile: 8 }), block(w * 2 + 0.7, 0.7, len, 0, top + 0.3, 0, { r: 0, tile: 8 })]), panels, { parent: o });
    mesh(merge(Array.from({ length: 5 }, (_, i) => box(7, 0.16, 0.7, 0, top - 0.12, (i - 2) * len / 5))), new T.MeshBasicMaterial({ color: 0xffffff }), { parent: o, cast: false });
    mesh(merge([-1, 1].flatMap((e) => [box(0.9, top + 1.2, 1, -w - 0.1, top / 2, e * len / 2), box(0.9, top + 1.2, 1, w + 0.1, top / 2, e * len / 2), box(w * 2 + 1.1, 1, 1, 0, top + 0.6, e * len / 2)])), flat(0x1f7fb0), { parent: o });
    const strip = new T.MeshStandardMaterial({ color: 0xd4eef8, transparent: true, opacity: 0.4, roughness: 0.15, side: T.DoubleSide, depthWrite: false }), strips = []; // lanières de l'entrée
    for (const e of [-1, 1]) for (let i = 0; i < 15; i++) { const m = mesh(new T.PlaneGeometry(1, 2.6).translate(0, -1.3, 0), strip, { parent: o, cast: false, receive: false }); m.position.set((i - 7) * 1.05, top, e * len / 2); m.renderOrder = 4; strips.push([m, i + e]); }
    movers.push((t) => { for (const [m, k] of strips) m.rotation.x = 0.12 * Math.sin(t * 2.2 + k * 0.8); });
    const s = poster(15, 3.6, 768, 184, (g, pw, h) => { g.fillStyle = '#1f7fb0'; g.fillRect(0, 0, pw, h); text(g, '❄ CHAMBRE FROIDE ❄', pw / 2, h / 2 + 5, 86, pw - 50, '#fff'); });
    const m = mesh(s.geo, s.mat, { parent: o }); m.position.set(0, top + 3, -len / 2 - 0.2); m.rotation.y = Math.PI;
    const cubes = []; for (let i = 0; i < 16; i++) { const k = i % 2 ? 1 : -1; cubes.push(block(1.4 + r(), 1 + r() * 1.6, 1.4 + r(), k * (w - 1), 0.6, (Math.floor(i / 2) - 3.5) * len / 8.6, { r: 0.22, ry: r() * 3, tile: 4 })); }
    mesh(merge(cubes), iceM, { parent: o });
  }

  // --- Pancartes suspendues au plafond
  const cable = [];
  for (const [f, name, sub, c] of [[0.135, 'FRUITS & LÉGUMES', 'du jardin', '#2f8f4a'], [0.262, 'PRODUITS FRAIS', 'miam', '#c8552e'], [0.386, 'PETIT-DÉJEUNER', 'et jouets', '#7b4bb0'], [0.44, 'SURGELÉS', 'attention, ça glisse', '#1f7fb0'], [0.5, 'BOISSONS', 'et bulles', '#c8285a'], [0.553, 'CAISSES', 'merci, à bientôt', '#123f8c'], [0.655, 'TAPIS ROULANT', 'vers la mezzanine', '#e0761c'], [0.75, 'RÉSERVE', 'peluches autorisées', '#5b656c']]) {
    const p = track.point(f * L), y = p.y + 11.4, s = poster(17, 4.6, 768, 208, (g, w, h) => { g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, w, h, 26); g.fill(); g.fillRect(0, 0, w, h); g.fillStyle = JAUNE; g.fillRect(0, h - 16, w, 16); text(g, name, w / 2, 78, 98, w - 50, '#fff'); text(g, sub, w / 2, 158, 42, w - 50, '#ffe9a0'); });
    const ry = track.heading(f * L) + Math.PI; put(s.geo, s.mat, p.x, y, p.z, ry, { cast: false }); put(s.geo, s.mat, p.x - Math.sin(ry) * 0.3, y, p.z - Math.cos(ry) * 0.3, ry + Math.PI, { cast: false });
    for (const k of [-7, 7]) cable.push(pipe([[p.x + Math.cos(ry) * k, y + 2.2, p.z - Math.sin(ry) * k], [p.x + Math.cos(ry) * k, H, p.z - Math.sin(ry) * k]], 0.07, 5));
  }
  mesh(merge(cable), dark, { cast: false });

  // --- Caddies, voitures, camion, arbres
  const wire = new T.MeshStandardMaterial({ map: X.panel(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#c3cad0'; g.fillRect(0, 0, w, 9); for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h); }), alphaTest: 0.4, side: T.DoubleSide, metalness: 0.5, roughness: 0.4 });
  const carts = []; for (let i = 0; i < 9; i++) carts.push({ x: -52 + i * 1.6, y: 0, z: 90, ry: Math.PI / 2, s: 1 });
  for (const [x, z, ry] of [[-20, 93, 0.6], [22, 90, 2.4], [70, 92, -0.7], [-112, 96, 1.9], [-62.5, 73, 0.2], [30, 74, 3], [63, 60.5, 1.7], [-3, -32, 1], [-40, -14.5, 1.4], [-116, 72, 2.6], [8, -52, 0.4], [60, 34, 2], [-112, -84, 0.9]]) if (free(x, z, 13)) carts.push({ x, y: 0, z, ry, s: 1 });
  const tr = trolley(); scatter(tr.wire, wire, carts); scatter(tr.steel, steel, carts); scatter(tr.dark, dark, carts); scatter(tr.handle, flat(0xe8452e), carts);
  const shape = car(), cars = [0xd8362a, 0x2f78c8, 0xf0b428, 0xf1f3f3, 0x3f8f5a].map((c) => [c, []]), all = [];
  for (const [z, turn] of [[138, Math.PI], [170, 0]]) for (let x = -96; x < 134; x += 14.4) if (r() < 0.78 && free(x, z - 12, 12)) { const p = { x: x + (r() - 0.5), y: 0, z: z + (r() - 0.5) * 2, ry: turn + (r() - 0.5) * 0.06, s: 1 }; all.push(p); cars[Math.floor(r() * cars.length)][1].push(p); }
  for (const [c, list] of cars) scatter(shape.body, flat(c, { roughness: 0.25, metalness: 0.2, envMapIntensity: 1.8 }), list);
  scatter(shape.glass, flat(0x1d2a33, { roughness: 0.08, envMapIntensity: 2.6 }), all); scatter(shape.dark, dark, all); scatter(shape.shiny, flat(0xe6eaec, { metalness: 0.7, roughness: 0.25, envMapIntensity: 2 }), all);
  const lines = []; for (const z of [138, 170]) for (let x = -103.2; x < 140; x += 14.4) lines.push({ x, y: 0.03, z, s: 1 });
  scatter(new T.PlaneGeometry(0.5, 26).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), lines, { cast: false });
  { // le camion de livraison, à côté du quai
    const o = new T.Group(); o.position.set(154, 0, 104); o.rotation.y = 0.08; group.add(o);
    const s = poster(34, 11, 1024, 332, (g, w, h) => { g.fillStyle = '#f4f6f6'; g.fillRect(0, 0, w, h); g.fillStyle = BLEU; g.fillRect(0, h - 90, w, 90); text(g, 'INTER', w * 0.34, 122, 190, 560, BLEU); g.save(); g.translate(w * 0.72 - 128 * 1.3, 130 - 160 * 1.3); g.scale(1.3, 1.3); DESSINS.banane(g); g.restore(); text(g, 'TOUT EN GRAND', w / 2, h - 42, 58, w - 60, JAUNE); });
    mesh(colored([tone(box(11, 11.4, 34.4, 0, 9.5, 0), 0xf4f6f6), tone(box(10, 1.4, 46, 0, 2.9, 4), 0x33383d), tone(block(10.6, 10, 9.4, 0, 8, 23.4, { r: 0.8 }), 0x123f8c), tone(box(9.6, 4.2, 0.3, 0, 10, 28.05), 0x1d2a33), tone(box(9.4, 1.6, 0.4, 0, 4.4, 28.1), 0xd9dde0), ...[-13, -8.4, 20].flatMap((z) => [-4.9, 4.9].map((x) => tone(new T.CylinderGeometry(2.1, 2.1, 1.7, 20).rotateZ(Math.PI / 2).translate(x, 2.1, z), 0x1f2225)))]), paint, { parent: o });
    for (const k of [-1, 1]) { const m = mesh(s.geo, s.mat, { parent: o }); m.position.set(k * 5.6, 9.5, 0); m.rotation.y = k * Math.PI / 2; }
  }
  const leavesT = N.foliage(X.leafCluster([[70, 128, 48], [98, 156, 60], [52, 104, 40]], { seed: 211 })), bark = N.solid(X.bark([84, 66, 48], [128, 104, 78], 212));
  const wood = q.spots(LOW ? 46 : 80, 24, 130, { gap: 9, s: [1.3, 2.1], sink: 0.3, ok: (x, z) => !lot(x, z) && (x < x0 - 16 || x > x1 + 16) && Math.abs(x - 154) > 12 });
  for (let i = 0; i < 2; i++) { const t = N.broadTree(213 + i, { h: 9, spread: 3.6 }), list = q.deal(wood, 2)[i]; scatter(t.wood ?? t.trunk, bark, list); scatter(t.leaves, leavesT, list, { tint: 0.25 }); }
}
