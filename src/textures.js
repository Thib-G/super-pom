// Textures peintes par le code au chargement : aucun fichier image à télécharger.
import * as THREE from 'three';

export const LOW = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches; // ménage les téléphones
const SIZE = LOW ? 256 : 512;

export function rng(seed) {
  let a = seed * 0x9e3779b1 | 0;
  return () => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// --- Bruit : périodique, donc raccordable
const table = new Float32Array(65536);
{ const r = rng(7); for (let i = 0; i < table.length; i++) table[i] = r(); }
const at = (x, y, seed) => table[((y & 255) * 256 + (x & 255) + seed * 7919) & 65535];
const wrap = (i, p) => ((i % p) + p) % p;
export function noise(x, y, seed = 0, px = 256, py = 256) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = wrap(ix, px), x1 = wrap(ix + 1, px), y0 = wrap(iy, py), y1 = wrap(iy + 1, py);
  const a = at(x0, y0, seed), b = at(x1, y0, seed), c = at(x0, y1, seed), d = at(x1, y1, seed);
  return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}
// u et v de 0 à 1 ; fu et fv : nombre de taches dans la texture
function fbm(u, v, fu, fv = fu, octaves = 4, seed = 0) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(u * fu, v * fv, seed + o, fu, fv);
    total += amp; amp *= 0.5; fu *= 2; fv *= 2;
  }
  return sum / total;
}
// Relief du terrain, en mètres
export function hills(x, z, scale, seed = 0) {
  let sum = 0, amp = 0.5;
  for (let o = 0, f = 1 / scale; o < 4; o++, f *= 2, amp *= 0.5) sum += amp * noise(x * f + 100, z * f + 100, seed + o);
  return sum / 0.9375;
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixRgb = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const css = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const vary = (c, r, amount) => { const k = 1 + (r() - 0.5) * amount; return [c[0] * k, c[1] * k * (1 + (r() - 0.5) * amount * 0.3), c[2] * k]; };

function canvas(w = SIZE, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  return { c, g, w, h };
}
function pixels({ g, w, h }, fn) {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const p = fn(x / w, y / h);
    d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] ?? 255;
  }
  g.putImageData(img, 0, 0);
}
// Dessine aussi de l'autre côté du bord, pour que la texture se raccorde
function tiled({ g, w, h }, x, y, reach, draw) {
  for (const ox of [0, x < reach ? w : x > w - reach ? -w : null]) for (const oy of [0, y < reach ? h : y > h - reach ? -h : null]) {
    if (ox === null || oy === null) continue;
    g.save(); g.translate(x + ox, y + oy); draw(g); g.restore();
  }
}

// Transforme le dessin en texture ; relief : force de la carte de normales déduite de la luminosité
function finish({ g, w, h }, { relief = 0, clampU = false, cutout = null } = {}) {
  const src = g.getImageData(0, 0, w, h).data, data = new Uint8Array(src.length), lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, j = ((h - 1 - y) * w + x) * 4, a = src[i + 3];
    // Pixels transparents : couleur de feuille, sinon un liseré noir apparaît au loin
    const from = cutout && a < 90 ? cutout : null;
    data[j] = from ? from[0] : src[i]; data[j + 1] = from ? from[1] : src[i + 1]; data[j + 2] = from ? from[2] : src[i + 2]; data[j + 3] = a;
    lum[j / 4] = (src[i] * 0.3 + src[i + 1] * 0.6 + src[i + 2] * 0.1) / 255;
  }
  const texture = (d, srgb) => {
    const t = new THREE.DataTexture(d, w, h);
    t.wrapS = clampU ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = LOW ? 4 : 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const out = { map: texture(data, true) };
  if (relief) {
    const n = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (lum[y * w + (x + 1) % w] - lum[y * w + (x + w - 1) % w]) * relief;
      const dy = (lum[((y + 1) % h) * w + x] - lum[((y + h - 1) % h) * w + x]) * relief;
      const l = 127.5 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      n[i] = 127.5 - dx * l; n[i + 1] = 127.5 - dy * l; n[i + 2] = 127.5 + l; n[i + 3] = 255;
    }
    out.normalMap = texture(n, false);
  }
  return out;
}

// --- Sols
export function grass(dark, light, seed = 1) {
  const t = canvas(), r = rng(seed), k = SIZE / 512;
  pixels(t, (u, v) => mixRgb(dark, light, fbm(u, v, 5, 5, 5, seed) * 0.8));
  for (let i = 0; i < 9000 * k; i++) {
    const c = css(vary(mixRgb(dark, light, r() * 1.15), r, 0.35), 0.75), a = r() * 7, len = (7 + r() * 13) * k;
    tiled(t, r() * SIZE, r() * SIZE, 22, (g) => {
      g.strokeStyle = c; g.lineWidth = 1.6 * k; g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(Math.cos(a) * len * 0.5 + 3, Math.sin(a) * len * 0.5, Math.cos(a) * len, Math.sin(a) * len); g.stroke();
    });
  }
  return finish(t, { relief: 2.2 });
}

function leafPath(g, len, wide) {
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.3, -wide, len * 0.75, -wide * 0.8, len, 0);
  g.bezierCurveTo(len * 0.75, wide * 0.8, len * 0.3, wide, 0, 0);
}
export function litter(soil, leaves, seed = 2, count = 2600) {
  const t = canvas(), r = rng(seed), k = SIZE / 512;
  pixels(t, (u, v) => { const n = fbm(u, v, 8, 8, 5, seed); return soil.map((c) => c * (0.6 + 0.8 * n)); });
  for (let i = 0; i < count * k; i++) {
    const c = vary(leaves[Math.floor(r() * leaves.length)], r, 0.6), a = r() * 7, len = (12 + r() * 14) * k;
    tiled(t, r() * SIZE, r() * SIZE, 30, (g) => {
      g.rotate(a);
      leafPath(g, len, len * 0.3); g.fillStyle = css(c); g.fill();
      g.strokeStyle = css(c.map((x) => x * 0.6)); g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, 0); g.stroke();
    });
  }
  return finish(t, { relief: 2.5 });
}
export function rough(a, b, { freq = 6, seed = 3, relief = 3, stretch = 1 } = {}) {
  const t = canvas();
  pixels(t, (u, v) => {
    const n = fbm(u, v, freq * stretch, freq, 6, seed), fine = fbm(u, v, 64, 64, 2, seed + 9);
    return mixRgb(a, b, clamp(n * 1.5 - 0.25)).map((c) => c * (0.78 + 0.44 * fine));
  });
  return finish(t, { relief });
}
export function bark(a, b, seed = 4) {
  const t = canvas(SIZE / 2, SIZE);
  pixels(t, (u, v) => {
    const warp = fbm(u, v, 4, 4, 3, seed) * 0.12, n = fbm(u + warp, v, 14, 3, 5, seed + 3);
    return mixRgb(a, b, smooth(0.3, 0.68, n)).map((c) => c * (0.75 + 0.5 * fbm(u, v, 48, 48, 2, seed)));
  });
  return finish(t, { relief: 4 });
}
export const fur = () => {
  const t = canvas(256);
  pixels(t, (u, v) => { const n = 150 + 105 * fbm(u, v, 48, 20, 3, 5); return [n, n, n]; });
  return finish(t, { relief: 2.5 });
};

// --- Routes : u en travers, v dans la longueur. Le bord se fond dans le sol.
export function dirtRoad(a, b, { stones = 420, stone = [150, 135, 115], seed = 11, leaves = null } = {}) {
  const t = canvas(), r = rng(seed), k = SIZE / 512;
  pixels(t, (u, v) => {
    const n = fbm(u, v, 6, 6, 6, seed), rut = Math.exp(-(((Math.abs(u - 0.5) - 0.17 - (fbm(0.3, v, 1, 5, 2, seed) - 0.5) * 0.05) / 0.055) ** 2));
    return mixRgb(a, b, clamp(n * 1.4 - 0.2)).map((c) => c * (0.8 + 0.4 * fbm(u, v, 64, 64, 2, seed + 4)) * (1 - 0.24 * rut));
  });
  for (let i = 0; i < stones * k; i++) {
    const side = r() < 0.6, x = side ? (r() < 0.5 ? r() * 0.26 : 1 - r() * 0.26) : r(), s = (1.5 + r() ** 3 * 8) * k, c = vary(stone, r, 0.5), a2 = r() * 3;
    tiled(t, x * SIZE, r() * SIZE, 14, (g) => {
      g.rotate(a2);
      g.fillStyle = css([30, 22, 15], 0.45); g.beginPath(); g.ellipse(1, 2, s * 1.1, s * 0.85, 0, 0, 7); g.fill();
      g.fillStyle = css(c); g.beginPath(); g.ellipse(0, 0, s, s * 0.72, 0, 0, 7); g.fill();
      g.fillStyle = css(c.map((x2) => x2 * 1.25), 0.6); g.beginPath(); g.ellipse(-s * 0.2, -s * 0.2, s * 0.5, s * 0.3, 0, 0, 7); g.fill();
    });
  }
  if (leaves) for (let i = 0; i < 260 * k; i++) {
    const x = r() < 0.75 ? (r() < 0.5 ? r() * 0.3 : 1 - r() * 0.3) : r(), c = vary(leaves[Math.floor(r() * leaves.length)], r, 0.5), a2 = r() * 7;
    tiled(t, x * SIZE, r() * SIZE, 20, (g) => { g.rotate(a2); leafPath(g, 15 * k, 4.5 * k); g.fillStyle = css(c); g.fill(); });
  }
  fadeEdges(t, seed, 0.035, 0.12, 0.13);
  return finish(t, { relief: 2.6, clampU: true });
}
function fadeEdges({ g, w, h }, seed, from, to, wobble) {
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, edge = Math.min(u, 1 - u);
    if (edge < to + wobble) d[(y * w + x) * 4 + 3] = 255 * smooth(from, to, edge - (fbm(u, y / h, 12, 12, 4, seed + 20) - 0.35) * wobble);
  }
  g.putImageData(img, 0, 0);
}
function setts(t, r, { x0 = 0, x1 = 1, size = 22, colors, joint }) { // pavés
  const { g, w, h } = t, rows = Math.round(h / size), ph = h / rows, cols = Math.max(1, Math.round((x1 - x0) * w / (size * 1.35))), pw = (x1 - x0) * w / cols;
  g.fillStyle = css(joint); g.fillRect(x0 * w, 0, (x1 - x0) * w, h);
  g.save(); g.beginPath(); g.rect(x0 * w, 0, (x1 - x0) * w, h); g.clip();
  for (let y = 0; y < rows; y++) for (let x = -1; x <= cols; x++) {
    const c = vary(colors[Math.floor(r() * colors.length)], r, 0.35), px = x0 * w + (x + (y % 2) * 0.5) * pw, py = y * ph;
    g.fillStyle = css(c); g.beginPath(); g.roundRect(px + 1.2, py + 1.2, pw - 2.4, ph - 2.4, 5); g.fill();
    g.fillStyle = css(c.map((k) => k * 1.18), 0.7); g.beginPath(); g.roundRect(px + 3, py + 2.5, pw - 8, ph * 0.4, 4); g.fill();
  }
  g.restore();
}
const GREY_SETTS = [[104, 102, 104], [122, 117, 114], [90, 90, 96], [128, 118, 106]];
export function settRoad(seed = 21) {
  const t = canvas(), r = rng(seed), k = SIZE / 512;
  setts(t, r, { size: 21 * k, colors: GREY_SETTS, joint: [52, 48, 44] });
  setts(t, r, { x0: 0, x1: 0.06, size: 42 * k, colors: [[150, 148, 144], [138, 136, 134]], joint: [60, 58, 55] }); // bordures
  setts(t, r, { x0: 0.94, x1: 1, size: 42 * k, colors: [[150, 148, 144], [138, 136, 134]], joint: [60, 58, 55] });
  return finish(t, { relief: 2.6, clampU: true });
}
export function asphaltRoad(seed = 22, { ring = false } = {}) {
  const t = canvas(), r = rng(seed), k = SIZE / 512, { g } = t;
  pixels(t, (u, v) => {
    const n = fbm(u, v, 5, 5, 4, seed), s = fbm(u, v, 128, 128, 1, seed + 2), wear = Math.exp(-(((Math.abs(u - 0.5) - 0.2) / 0.08) ** 2));
    const c = 64 + 26 * n + 20 * (s - 0.5) + 10 * wear;
    return [c, c, c * 1.03];
  });
  for (let i = 0; i < 5; i++) { // rustines et fissures
    g.fillStyle = css([48, 48, 51], 0.4); g.beginPath(); g.roundRect((0.12 + r() * 0.6) * SIZE, r() * 0.8 * SIZE, (40 + r() * 50) * k, (30 + r() * 60) * k, 6); g.fill();
    g.strokeStyle = css([28, 28, 30], 0.8); g.lineWidth = 1.6 * k; g.beginPath();
    let x = (0.1 + r() * 0.8) * SIZE, y = r() * 0.6 * SIZE; g.moveTo(x, y);
    for (let j = 0; j < 9; j++) { x += (r() - 0.5) * 34 * k; y += r() * 18 * k; g.lineTo(x, y); }
    g.stroke();
  }
  const paint = (x, y, w, h) => { for (let i = 0; i < w * h * 0.5; i++) { g.fillStyle = css([222, 218, 205], 0.35 + r() * 0.4); g.fillRect(x + r() * w, y + r() * h, 2.4 * k, 2.4 * k); } };
  for (const x of ring ? [0.28, 0.492, 0.704] : [0.488]) paint(x * SIZE, 0.1 * SIZE, (ring ? 0.015 : 0.022) * SIZE, 0.5 * SIZE); // ring : quatre bandes
  for (const x of [0.075, 0.91]) paint(x * SIZE, 0, 0.013 * SIZE, SIZE);
  for (const x0 of [0, 0.95]) setts(t, r, { x0, x1: x0 + 0.05, size: 40 * k, colors: [[150, 148, 144], [134, 132, 130]], joint: [60, 58, 55] });
  return finish(t, { relief: 2, clampU: true });
}
// Glace : bleue, veinée de fissures blanches. road : bords fondus dans la neige
export function ice(a = [92, 158, 204], b = [196, 228, 242], { seed = 24, road = false } = {}) {
  const t = canvas(), r = rng(seed), k = SIZE / 512;
  pixels(t, (u, v) => {
    const warp = 0.1 * fbm(u, v, 4, 4, 3, seed + 3), n = fbm(u, v + warp, 3, 12, 5, seed), frost = fbm(u, v, 7, 7, 5, seed + 6); // couches de glace, puis givre
    return mixRgb(mixRgb(a, b, clamp(n * 1.7 - 0.35)), [240, 247, 253], 0.7 * smooth(0.5, 0.78, frost)).map((c) => c * (0.93 + 0.14 * fbm(u, v, 64, 64, 1, seed)));
  });
  for (let i = 0; i < 15 * k; i++) { // fractures : lignes brisées, fines
    let x = 0, y = 0, d = r() * 6.28; const line = [[0, 0]], thick = (0.6 + r() * 1.1) * k, light = 0.35 + r() * 0.4;
    for (let j = 0; j < 7; j++) { d += (r() - 0.5) * 1.1; x += Math.cos(d) * 22 * k; y += Math.sin(d) * 22 * k; line.push([x, y]); }
    tiled(t, r() * SIZE, r() * SIZE, 160 * k, (g) => { g.lineJoin = 'round'; for (const [o, c, wd] of [[1.6 * k, `rgba(40,95,145,${light * 0.6})`, thick * 2], [0, `rgba(246,251,255,${light})`, thick]]) { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); line.forEach((p) => g.lineTo(p[0] + o, p[1] + o)); g.stroke(); } });
  }
  for (let i = 0; i < 26 * k; i++) { // bulles et givre
    const s = (6 + r() * 26) * k;
    tiled(t, r() * SIZE, r() * SIZE, 34, (g) => { const c = g.createRadialGradient(0, 0, 0, 0, 0, s); c.addColorStop(0, 'rgba(250,253,255,.5)'); c.addColorStop(1, 'rgba(250,253,255,0)'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); });
  }
  if (road) fadeEdges(t, seed, 0.03, 0.12, 0.13);
  return finish(t, { relief: 1.6, clampU: road });
}
export function planks(a, b, seed = 23, count = 14) {
  const t = canvas(), r = rng(seed), tone = Array.from({ length: count }, () => 0.75 + r() * 0.45), { g } = t;
  pixels(t, (u, v) => {
    const i = Math.floor(v * count), n = fbm(u, v, 3, count * 6, 4, seed + i % 5);
    return mixRgb(a, b, n).map((c) => c * tone[i]);
  });
  for (let i = 0; i < count; i++) {
    const y = i / count * SIZE;
    g.fillStyle = 'rgba(18,10,5,.85)'; g.fillRect(0, y, SIZE, 0.008 * SIZE);
    g.fillStyle = 'rgba(30,25,22,.9)';
    for (const x of [0.05, 0.95]) { g.beginPath(); g.arc(x * SIZE, y + SIZE / count / 2, 0.006 * SIZE, 0, 7); g.fill(); }
  }
  return finish(t, { relief: 3 });
}

// --- Ville
export function paving(seed = 31) {
  const t = canvas(), r = rng(seed), n = 8, s = SIZE / n, { g } = t;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = css(vary([136, 131, 124], r, 0.22)); g.fillRect(x * s, y * s, s, s);
    g.strokeStyle = 'rgba(50,46,42,.75)'; g.lineWidth = 2; g.strokeRect(x * s, y * s, s, s);
  }
  speckle(t, r, 7000);
  return finish(t, { relief: 2 });
}
function speckle({ g, w, h }, r, count) {
  for (let i = 0; i < count; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,16,12,.13)' : 'rgba(255,245,230,.09)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
}
function drawBricks({ g, w, h }, r, base, rows = 32, cols = 10) {
  g.fillStyle = css([134, 120, 108]); g.fillRect(0, 0, w, h);
  const bh = h / rows, bw = w / cols;
  for (let y = 0; y < rows; y++) for (let x = -1; x <= cols; x++) {
    g.fillStyle = css(vary(base, r, r() < 0.12 ? 0.9 : 0.35));
    g.fillRect((x + (y % 2) * 0.5) * bw + 0.8, y * bh + 0.8, bw - 1.6, bh - 1.6);
  }
}
export function bricks(base, seed = 32) {
  const t = canvas(), r = rng(seed);
  drawBricks(t, r, base);
  speckle(t, r, 3000);
  return finish(t, { relief: 2 });
}
// Façade de coron : deux fenêtres à l'étage, une fenêtre et une porte en bas
export function facade(base, door, seed = 33) {
  const t = canvas(512), r = rng(seed), { g } = t;
  drawBricks(t, r, base, 44, 15);
  g.fillStyle = 'rgba(30,24,22,.35)'; g.fillRect(0, 462, 512, 50); // soubassement noirci
  const opening = (x, y, w, h, isDoor) => {
    g.fillStyle = css([206, 196, 178]); g.fillRect(x - 12, y - 20, w + 24, 20); g.fillRect(x - 10, y + h, w + 20, isDoor ? 0 : 11);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - 4, y - 2, w + 8, h + 4);
    if (isDoor) {
      g.fillStyle = css(door); g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4;
      g.strokeRect(x + 12, y + 68, w - 24, 50); g.strokeRect(x + 12, y + 130, w - 24, h - 145);
      g.fillStyle = '#26323a'; g.fillRect(x + 12, y + 12, w - 24, 44);
      g.fillStyle = '#e8c860'; g.beginPath(); g.arc(x + w - 12, y + 124, 4, 0, 7); g.fill();
      return;
    }
    const glass = g.createLinearGradient(x, y, x + w, y + h);
    glass.addColorStop(0, '#6f8391'); glass.addColorStop(0.5, '#2a3841'); glass.addColorStop(1, '#47545c');
    g.fillStyle = glass; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(244,238,224,.8)'; // rideaux
    for (const s of [0, 1]) { g.beginPath(); g.moveTo(x + s * w, y); g.quadraticCurveTo(x + w * (s ? 0.6 : 0.4), y + h * 0.45, x + s * w, y + h * 0.95); g.fill(); }
    g.strokeStyle = '#efe9dc'; g.lineWidth = 7; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    g.lineWidth = 5; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * 0.35); g.lineTo(x + w, y + h * 0.35); g.stroke();
  };
  opening(74, 74, 104, 138); opening(334, 74, 104, 138); opening(66, 288, 124, 142); opening(332, 278, 96, 234, true);
  const soot = g.createLinearGradient(0, 0, 0, 512);
  soot.addColorStop(0, 'rgba(25,20,18,.4)'); soot.addColorStop(0.18, 'rgba(25,20,18,0)'); soot.addColorStop(1, 'rgba(25,20,18,.12)');
  g.fillStyle = soot; g.fillRect(0, 0, 512, 512);
  speckle(t, r, 3500);
  return finish(t, { relief: 1.6 });
}
export function roofTiles(base, seed = 34) {
  const t = canvas(256), r = rng(seed), { g } = t;
  g.fillStyle = css(base.map((c) => c * 0.4)); g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 12; y++) for (let x = -1; x < 12; x++) {
    const px = (x + (y % 2) * 0.5) * 256 / 11, py = y * 256 / 12, c = vary(base, r, 0.4), grad = g.createLinearGradient(0, py, 0, py + 22);
    grad.addColorStop(0, css(c.map((k) => k * 0.65))); grad.addColorStop(1, css(c.map((k) => k * 1.15)));
    g.fillStyle = grad; g.beginPath(); g.roundRect(px + 1, py, 21, 20, [0, 0, 8, 8]); g.fill();
  }
  return finish(t, { relief: 3 });
}
export function stone(base, seed = 35) {
  const t = canvas(), r = rng(seed), { g } = t;
  pixels(t, (u, v) => { const n = 0.82 + 0.36 * fbm(u, v, 6, 6, 5, seed); return base.map((c) => c * n); });
  const rows = 10, h = SIZE / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < 5; x++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '40,34,26' : '255,250,235'},${r() * 0.12})`; g.fillRect((x + (y % 2) * 0.5) * SIZE / 5, y * h, SIZE / 5, h);
    g.strokeStyle = 'rgba(60,50,40,.45)'; g.lineWidth = 1.5; g.strokeRect((x + (y % 2) * 0.5) * SIZE / 5, y * h, SIZE / 5, h);
  }
  return finish(t, { relief: 2 });
}
// Pierres irrégulières jointoyées : moellons d'un mur, dalles d'un sol. fx, fy : nombre de pierres ; gap : largeur du joint
export function cells(colors, mortar, { fx = 8, fy = 14, gap = 0.08, seed = 39, relief = 2.6 } = {}) {
  const t = canvas(), r = rng(seed), pts = Array.from({ length: fx * fy }, () => [0.12 + r() * 0.76, 0.12 + r() * 0.76, vary(colors[Math.floor(r() * colors.length)], r, 0.22)]);
  pixels(t, (u, v) => {
    const x = u * fx, y = v * fy, ix = Math.floor(x), iy = Math.floor(y);
    let a = 9, b = 9, best = null;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = pts[wrap(iy + j, fy) * fx + wrap(ix + i, fx)], d = Math.hypot(ix + i + p[0] - x, iy + j + p[1] - y);
      if (d < a) { b = a; a = d; best = p; } else if (d < b) b = d;
    }
    const n = 0.8 + 0.4 * fbm(u, v, 12, 12, 4, seed), k = smooth(gap * 0.4, gap * 1.6, b - a) * n;
    return mixRgb(mortar.map((c) => c * 0.72 * n), best[2].map((c) => c * n), Math.min(1, k * 1.15));
  });
  return finish(t, { relief });
}
export function rust(seed = 36, a = [74, 48, 38], b = [156, 84, 46]) {
  const t = canvas();
  pixels(t, (u, v) => {
    const n = fbm(u, v, 5, 5, 6, seed), drip = fbm(u, v, 40, 3, 3, seed + 5), seam = (v * 6) % 1 < 0.02 || (u * 6) % 1 < 0.012 ? 0.6 : 1;
    return mixRgb(a, b, clamp(n * 1.2 + drip * 0.6 - 0.5)).map((c) => c * seam);
  });
  return finish(t, { relief: 2.4 });
}

// --- Feuillages découpés
function drawLeaf(g, x, y, a, len, wide, c) {
  g.save(); g.translate(x, y); g.rotate(a);
  leafPath(g, len, wide);
  const grad = g.createLinearGradient(0, -wide, 0, wide);
  grad.addColorStop(0, css(c.map((k) => k * 1.22))); grad.addColorStop(0.5, css(c)); grad.addColorStop(1, css(c.map((k) => k * 0.72)));
  g.fillStyle = grad; g.fill();
  g.strokeStyle = css(c.map((k) => k * 1.4), 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();
  g.restore();
}
export function leafCluster(colors, { seed = 41, count = 70, len = 54, wide = 0.27 } = {}) {
  const t = canvas(256), r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(1 - i / count) * 78, c = vary(colors[Math.floor(r() * colors.length)], r, 0.3), l = len * (0.7 + r() * 0.5);
    drawLeaf(t.g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (r() - 0.5) * 1.8, l * 0.85, l * wide, c.map((k) => k * (0.62 + 0.4 * i / count)));
  }
  return finish(t, { cutout: colors[0] });
}
// Palme, fougère ou branche de sapin : la tige monte de v = 0 à v = 1
export function frond(color, { seed = 42, pairs = 26, wide = 0.075, reach = 0.47, droop = 0.55, stem = [120, 110, 60] } = {}) {
  const t = canvas(256, 512), r = rng(seed), { g } = t;
  for (let i = 0; i < pairs; i++) {
    const k = i / pairs, y = 506 - k * 470, len = 256 * reach * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.92)) ** 0.6;
    for (const s of [-1, 1]) drawLeaf(g, 128, y, s > 0 ? -droop - r() * 0.12 : Math.PI + droop + r() * 0.12, len, len * wide + 2, vary(color, r, 0.35));
  }
  g.strokeStyle = css(stem); g.lineWidth = 5; g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 26); g.stroke();
  return finish(t, { cutout: color });
}
export function fir(color, seed = 43, snow = 0) {
  const t = canvas(256, 512), r = rng(seed), { g } = t;
  const needles = (x0, y0, x1, y1) => {
    const n = 24, a = Math.atan2(y1 - y0, x1 - x0);
    g.strokeStyle = css([84, 62, 42]); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let i = 0; i < n * 3; i++) {
      const k = r(), s = r() < 0.5 ? -1 : 1, b = a + s * (0.5 + r() * 0.6), l = 13 + r() * 11, x = mix(x0, x1, k), y = mix(y0, y1, k);
      g.strokeStyle = css(vary(color, r, 0.6)); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke();
    }
  };
  for (let i = 0; i < 11; i++) {
    const k = i / 11, y = 490 - k * 420, l = 112 * (1 - k * 0.75);
    for (const s of [-1, 1]) needles(128, y, 128 + s * l, y - l * 0.62);
  }
  needles(128, 508, 128, 20);
  if (snow) for (let i = 0; i < 11; i++) { // neige posée sur les branches
    const k = i / 11, y = 490 - k * 420, l = 112 * (1 - k * 0.75);
    for (const s of [-1, 1]) for (let j = 0; j < 26 * snow; j++) { const q = r(); g.fillStyle = css([232, 240, 250], 0.9); g.beginPath(); g.ellipse(128 + s * l * q, y - l * 0.62 * q - 4, 5 + r() * 7, 3 + r() * 4, -s * 0.55, 0, 7); g.fill(); }
  }
  return finish(t, { cutout: color });
}
export function bananaLeaf(color, seed = 44) {
  const t = canvas(256, 512), r = rng(seed), { g } = t;
  for (let y = 0; y < 512; y += 3) {
    const k = 1 - y / 512, half = 104 * Math.sin(Math.PI * Math.min(1, 0.08 + k * 0.93)) ** 0.55;
    for (const s of [-1, 1]) {
      if (noise(y / 26, s * 5 + 9, seed) < 0.24) continue; // déchirures
      g.strokeStyle = css(vary(color, r, 0.22)); g.lineWidth = 4.6; g.beginPath(); g.moveTo(128, y); g.lineTo(128 + s * half, y - half * 0.35); g.stroke();
    }
  }
  g.strokeStyle = css([196, 206, 120]); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 10); g.stroke();
  return finish(t, { cutout: color });
}
export function tuft(colors, { seed = 45, flowers = null, blades = 46 } = {}) {
  const t = canvas(256), r = rng(seed), { g } = t;
  for (let i = 0; i < blades; i++) {
    const x = 40 + r() * 176, lean = (r() - 0.5) * 120, h = 110 + r() * 130, c = vary(colors[Math.floor(r() * colors.length)], r, 0.35);
    const grad = g.createLinearGradient(0, 256, 0, 256 - h);
    grad.addColorStop(0, css(c.map((k) => k * 0.62))); grad.addColorStop(1, css(c.map((k) => k * 1.2)));
    g.fillStyle = grad; g.beginPath(); g.moveTo(x - 5, 256);
    g.quadraticCurveTo(x - 3 + lean * 0.25, 256 - h * 0.6, x + lean, 256 - h);
    g.quadraticCurveTo(x + 5 + lean * 0.25, 256 - h * 0.5, x + 6, 256); g.fill();
  }
  if (flowers) for (let i = 0; i < 9; i++) {
    const x = 40 + r() * 176, y = 30 + r() * 100, c = flowers[Math.floor(r() * flowers.length)];
    for (let p = 0; p < 6; p++) { g.fillStyle = css(vary(c, r, 0.15)); g.beginPath(); g.ellipse(x + Math.cos(p * 1.05) * 8, y + Math.sin(p * 1.05) * 8, 7, 5, p * 1.05, 0, 7); g.fill(); }
    g.fillStyle = '#ffe58a'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
  }
  return finish(t, { cutout: colors[0] });
}

// --- Panneaux dessinés : banderole, flèches, enseignes. draw(g, w, h)
export function panel(w, h, draw) {
  const t = canvas(w, h);
  draw(t.g, w, h);
  return finish(t).map;
}
export function waterNormals() {
  const t = canvas(256);
  pixels(t, (u, v) => { const n = 255 * fbm(u, v, 7, 7, 4, 50); return [n, n, n]; });
  return finish(t, { relief: 5 }).normalMap;
}
export function puff() {
  const t = canvas(128);
  pixels(t, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2, c = 190 + 65 * fbm(u, v, 5, 5, 4, 51);
    return [c, c, c, 255 * clamp(1 - d) ** 1.2 * clamp(fbm(u, v, 5, 5, 4, 52) * 1.9 - 0.2)];
  });
  return finish(t, { cutout: [215, 215, 215] }).map;
}
