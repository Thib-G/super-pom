// Le Dictateur : une cité dystopique d'après « 1984 » de George Orwell, gouvernée par une peluche. Ministères et slogans inventés.
// Coordonnées du monde : x vers l'est, z vers le sud, comme le tracé dans TRACES.dystopie.
import * as THREE from 'three';
import { block, pipe } from './ville.js';
import { ribbon } from './track.js';
import { merge, tone, colored, box, text, disc, car } from './supermarche.js';

const ROUGE = '#a3211c', CREME = '#efe4c8', NOIR = '#17130f';
const lathe = (profile, seg = 16) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const ball = (rx, ry, rz, x, y, z, n = 10) => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)).scale(rx, ry, rz).translate(x, y, z);

// --- Le portrait officiel, d'après la photo d'une peluche (photos/dictateur), dans un carré de 200 centré sur (0, 0)
// Demandes de l'utilisateur : stylisé, sans usure, tout du même beige, l'air gentil, et son nom n'est écrit nulle part.
function chef(g, x, y, k = 1) {
  let n = 4242; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  // Contour lisse
  const mid = (p, q, u = 0.5) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
  const path = (pts) => {
    const m = pts.length; g.beginPath(); g.moveTo(...mid(pts[m - 1], pts[0]));
    pts.forEach((p, i) => g.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % m]))); g.closePath();
  };
  const bord = (pts) => pts.flatMap((p, i) => { const m = pts.length, A = mid(p, pts[(i + m - 1) % m]), B = mid(p, pts[(i + 1) % m]), l = Math.hypot(A[0] - B[0], A[1] - B[1]), k = Math.ceil(l / 5); return Array.from({ length: k }, (_, j) => { const u = j / k; return mid(mid(A, p, u), mid(p, B, u), u); }); });
  const fourrure = (pts, base, tones, count) => { // touffes au bord, puis bouclettes
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const touffes = bord(pts).map(([u, v]) => [u + (rnd() - 0.5) * 3, v + (rnd() - 0.5) * 3, 4 + rnd() * 2.4]);
    for (const [u, v, q] of touffes) disc(g, u, v, q + 2.6, '#46331f');
    path(pts); g.fillStyle = base; g.fill(); for (const [u, v, q] of touffes) disc(g, u, v, q, base);
    g.save(); path(pts); g.clip(); g.lineCap = 'round'; g.lineWidth = 1.7;
    for (let i = 0; i < count; i++) { const px = x0 + rnd() * (x1 - x0), py = y0 + rnd() * (y1 - y0), w = rnd() * 6; g.strokeStyle = tones[Math.floor(rnd() * tones.length)]; g.beginPath(); g.arc(px, py, 1.8 + rnd() * 2, w, w + 2.4); g.stroke(); }
    g.restore();
  };
  const POIL = '#cdb48c', MECHES = ['#b0966e', '#dec9a5', '#bda37b', '#e6d4b4'];
  g.save(); g.translate(x, y); g.scale(k, k);
  // Uniforme, col et médailles
  g.fillStyle = '#26303a'; g.beginPath(); g.moveTo(-92, 104); g.quadraticCurveTo(-84, 70, -36, 62); g.lineTo(36, 62); g.quadraticCurveTo(84, 70, 92, 104); g.fill();
  g.fillStyle = '#a3211c'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 6, 104); g.lineTo(s * 34, 66); g.lineTo(s * 52, 74); g.lineTo(s * 30, 104); g.fill(); }
  for (let i = 0; i < 3; i++) { disc(g, 52 + i * 11, 95 - i * 2, 5, '#e8b52a'); disc(g, 52 + i * 11, 95 - i * 2, 2.4, '#a3211c'); }
  g.save(); g.translate(0, 4); g.scale(0.98, 0.98); // la tête
  for (const s of [-1, 1]) { fourrure([[s * 56, -26], [s * 84, -26], [s * 95, 0], [s * 84, 28], [s * 60, 26]], POIL, MECHES, 26); } // petites oreilles basses
  fourrure([[-34, -98], [34, -98], [74, -74], [80, -26], [70, 14], [50, 40], [-50, 40], [-70, 14], [-80, -26], [-74, -74]], POIL, MECHES, 120);
  g.strokeStyle = '#a58a60'; g.lineWidth = 4; g.lineCap = 'round'; for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(s * 13, -88); g.quadraticCurveTo(s * 17 + 5, -76, s * 11, -64 - Math.abs(s) * 6); g.stroke(); } // la houppe
  g.restore(); g.save(); g.translate(0, 8); g.scale(0.84, 0.84); // le masque et ce qu'il contient
  fourrure([[-30, -56], [0, -44], [30, -56], [62, -42], [62, 2], [44, 22], [54, 58], [32, 90], [-32, 90], [-54, 58], [-44, 22], [-62, 2], [-62, -42]], POIL, MECHES, 60); // le masque : il contient les yeux et le long museau, comme chez Pom
  for (const s of [-1, 1]) {
    disc(g, s * 29, -6, 14.5, '#121315'); disc(g, s * 29 - 4, -12, 5, '#fff'); disc(g, s * 29 + 5, 0, 2.4, 'rgba(255,255,255,.6)');
    g.strokeStyle = '#a58a60'; g.lineWidth = 4; g.beginPath(); g.moveTo(s * 20, -31); g.quadraticCurveTo(s * 31, -35, s * 40, -26); g.stroke(); // sourcils doux
  }
  path([[-18, 18], [0, 14], [18, 18], [20, 36], [8, 48], [-8, 48], [-20, 36]]); g.fillStyle = '#5b463a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2c1f19'; g.stroke();
  g.fillStyle = 'rgba(255,240,220,.35)'; g.beginPath(); g.ellipse(-6, 23, 6, 3, -0.3, 0, 7); g.fill();
  g.strokeStyle = '#46331f'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(-16, 60); g.quadraticCurveTo(0, 71, 16, 60); g.stroke(); // petit sourire : il garde son air gentil
  g.restore();
  g.restore();
}
// Derrière lui, sur certaines images (dans un cadre de 512 x 516) : un missile qui décolle, ou un champignon atomique
function missile(g) {
  g.save(); g.translate(366, 262); g.rotate(0.2); g.scale(0.88, 0.88);
  for (const [rx, ry, y, c] of [[74, 150, 290, '#f0a030'], [50, 118, 275, '#ffd95a'], [26, 80, 262, '#fff6d0']]) { g.fillStyle = c; g.beginPath(); g.moveTo(-rx, 215); g.quadraticCurveTo(-rx, y + ry * 0.4, 0, y + ry); g.quadraticCurveTo(rx, y + ry * 0.4, rx, 215); g.fill(); }
  g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#2b1a14';
  g.fillStyle = '#2f3a42'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 50, 110); g.lineTo(s * 112, 190); g.lineTo(s * 112, 236); g.lineTo(s * 46, 214); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(s * 54, -120); g.lineTo(s * 88, -72); g.lineTo(s * 54, -72); g.closePath(); g.fill(); g.stroke(); }
  g.fillStyle = '#d9d6c8'; g.beginPath(); g.moveTo(-54, 216); g.lineTo(-54, -140); g.quadraticCurveTo(-46, -240, 0, -290); g.quadraticCurveTo(46, -240, 54, -140); g.lineTo(54, 216); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#26303a'; g.beginPath(); g.moveTo(-51, -160); g.quadraticCurveTo(-42, -242, 0, -290); g.quadraticCurveTo(42, -242, 51, -160); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#e8b52a'; g.fillRect(-50, -134, 100, 18); g.fillStyle = 'rgba(40,30,20,.18)'; g.fillRect(16, -130, 34, 342); g.restore();
}
function champignon(g) {
  const nuage = (list, c, e = 0) => { for (const [x, y, q] of list) disc(g, x, y, q + e, c); };
  const k = g.createRadialGradient(256, 170, 20, 256, 200, 380); k.addColorStop(0, '#fff3b8'); k.addColorStop(0.4, '#ffb43c'); k.addColorStop(1, 'rgba(200,50,20,0)'); g.fillStyle = k; g.fillRect(0, 0, 512, 516);
  const pied = () => { g.beginPath(); g.moveTo(196, 130); g.quadraticCurveTo(226, 320, 130, 516); g.lineTo(382, 516); g.quadraticCurveTo(286, 320, 316, 130); g.closePath(); };
  const chapeau = [[70, 128, 50], [128, 82, 62], [200, 62, 58], [274, 58, 60], [348, 72, 62], [424, 106, 58], [456, 142, 36], [150, 142, 46], [250, 138, 54], [356, 144, 46]], base = [[30, 480, 54], [100, 462, 50], [412, 462, 50], [484, 480, 54], [160, 500, 44], [350, 500, 44]];
  g.lineWidth = 14; g.strokeStyle = '#4a1a10'; pied(); g.stroke(); nuage(chapeau, '#4a1a10', 7); nuage(base, '#4a1a10', 7);
  g.fillStyle = '#e07a2c'; pied(); g.fill(); nuage(base, '#d9662a'); nuage(chapeau, '#e07a2c'); // du sombre au clair, vers le haut
  nuage(chapeau.slice(0, 7).map(([x, y, q]) => [x - 6, y - 10, q * 0.72]), '#f7a83c'); nuage(chapeau.slice(1, 6).map(([x, y, q]) => [x - 10, y - 18, q * 0.42]), '#ffe08a'); nuage(base.map(([x, y, q]) => [x - 4, y - 10, q * 0.62]), '#f29a3a');
  g.strokeStyle = '#ffd97a'; g.lineWidth = 12; g.beginPath(); g.ellipse(256, 232, 128, 24, 0, 0, 7); g.stroke();
}
const oeil = (g, x, y, k, c = CREME, iris = NOIR) => { // l'œil des télécrans
  g.fillStyle = c; g.beginPath(); g.moveTo(x - 60 * k, y); g.quadraticCurveTo(x, y - 62 * k, x + 60 * k, y); g.quadraticCurveTo(x, y + 62 * k, x - 60 * k, y); g.fill();
  disc(g, x, y, 23 * k, iris); disc(g, x - 7 * k, y - 8 * k, 6 * k, c);
};
// L'emblème des drapeaux : une banane sinistre au regard inquisiteur, haute de 150 k
export function banane(g, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
  const corps = () => { g.beginPath(); g.moveTo(24, -66); g.bezierCurveTo(-42, -52, -66, 10, -10, 52); g.quadraticCurveTo(12, 68, 40, 62); g.lineTo(42, 52); g.bezierCurveTo(16, 44, 14, 18, 22, -10); g.quadraticCurveTo(28, -40, 36, -62); g.closePath(); };
  corps(); g.lineWidth = 9; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = '#f0c22c'; g.fill();
  g.save(); corps(); g.clip(); g.fillStyle = 'rgba(150,90,10,.4)'; g.beginPath(); g.moveTo(24, -66); g.bezierCurveTo(-10, -40, -34, 20, 40, 62); g.lineTo(-10, 80); g.lineTo(-80, 20); g.lineTo(-30, -70); g.fill(); g.fillStyle = '#5a3a14'; g.fillRect(28, 44, 20, 24); for (const [u, v, q] of [[-16, 34, 3], [4, 46, 2.4], [2, -44, 2.6], [-32, 6, 2.4]]) disc(g, u, v, q, '#5a3a14'); g.restore();
  g.fillStyle = '#5a3a14'; g.beginPath(); g.moveTo(22, -62); g.lineTo(26, -78); g.lineTo(40, -77); g.lineTo(38, -60); g.fill(); g.lineWidth = 4; g.stroke();
  for (const s of [-1, 1]) { // yeux plissés
    const u = -9 + s * 13, v = -14;
    g.save(); g.beginPath(); g.moveTo(u - 14, v - (s < 0 ? 9 : -2)); g.lineTo(u + 14, v - (s < 0 ? -2 : 9)); g.quadraticCurveTo(u + 12, v + 14, u, v + 14); g.quadraticCurveTo(u - 12, v + 14, u - 14, v - (s < 0 ? 9 : -2)); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = NOIR; g.stroke(); g.clip(); disc(g, u, v + 4, 8, '#c8281c'); disc(g, u, v + 4, 4, NOIR); g.restore();
    g.lineWidth = 6; g.strokeStyle = NOIR; g.beginPath(); g.moveTo(u - 14, v - (s < 0 ? 12 : -1)); g.lineTo(u + 14, v - (s < 0 ? -1 : 12)); g.stroke();
  }
  g.lineWidth = 4; g.beginPath(); g.moveTo(-24, 26); g.quadraticCurveTo(-8, 18, 8, 22); g.stroke();
  g.restore();
}

export function dystopie(q, { std }) {
  const { X, mesh, scatter, track, r, group, movers, half, edge, LOW } = q, T = THREE, L = track.length;
  const flat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), dark = flat(0x25282a), steel = flat(0x767c7e, { metalness: 0.5, roughness: 0.5 });
  const put = (geo, mat, x, y, z, ry = 0, o) => { const m = mesh(geo, mat, o); m.position.set(x, y, z); m.rotation.y = ry; return m; };
  const grime = (g, w, h, n = 60, a = 0.1) => { // coulures et poussière
    for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h * 0.7, l = h * (0.08 + r() * 0.3), k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, `rgba(30,26,20,${a * (0.4 + r())})`); k.addColorStop(1, 'rgba(30,26,20,0)'); g.fillStyle = k; g.fillRect(x, y, 2 + r() * w * 0.025, l); }
  };

  // --- Sol : dalles de béton fatiguées, terre battue loin de la route
  q.ground(X.rough([112, 110, 104], [146, 143, 134], { freq: 8, seed: 301 }), X.rough([86, 78, 62], [120, 110, 86], { freq: 7, seed: 302 }), (x, z, y, d) => ({ blend: 0.75 * Math.max(0, Math.min(1, (d - 16) / 22)) * (0.4 + X.hills(x, z, 18, 21)), color: [1, 1, 1] }));
  const pave = X.settRoad(303), asphalt = X.asphaltRoad(304);
  q.road(pave, 0, 0.1); q.road(asphalt, 0.1, 0.93); q.road(pave, 0.93, 1);
  const beton = X.rough([150, 147, 138], [184, 181, 170], { freq: 6, seed: 305 }), concrete = std(beton);
  const plate = X.panel(256, 256, (g, w, h) => { g.fillStyle = '#6a7072'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.save(); g.translate(x + 16, y + 16); g.rotate((x + y) % 64 ? 0.78 : -0.78); g.fillStyle = '#868d8f'; g.fillRect(-10, -3, 20, 6); g.restore(); } grime(g, w, h, 30, 0.3); });
  q.furniture({ wood: new T.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.3 }), cloth: { post: steel, color: ROUGE } });

  // --- Affiches, slogans et télécrans
  const sheet = (w, h, draw, o = {}) => new T.MeshStandardMaterial({ map: X.panel(w, h, draw), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, ...o });
  const affiches = [['Whraha', 'hahaha', champignon], ["J'vais", "t'buter", missile], ['Whraha', 'hahaha', missile], ["J'vais", "t'buter", champignon], ['Whraha', 'hahaha'], ["J'vais", "t'buter"]].map(([mot, suite, fond]) => sheet(512, 720, (g, w, h) => {
    g.fillStyle = '#b8281f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9583a'; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, 290); g.lineTo(w / 2 + Math.cos(a) * 900, 290 + Math.sin(a) * 900); g.lineTo(w / 2 + Math.cos(a + 0.26) * 900, 290 + Math.sin(a + 0.26) * 900); g.fill(); }
    fond?.(g); chef(g, fond === missile ? 200 : w / 2, fond === missile ? 356 : fond ? 340 : 292, fond === missile ? 1.62 : fond ? 1.78 : 2.35);
    g.fillStyle = NOIR; g.fillRect(0, h - 204, w, 204); [mot, suite].forEach((m, k) => text(g, m, w / 2, h - 148 + k * 88, 104, w - 60, k ? '#fff' : '#f2d9a0'));
    g.strokeStyle = CREME; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
  }));
  const slogan = (lines, bg = ROUGE, fg = CREME) => sheet(1024, 384, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(18, 18, w - 36, h - 36); lines.forEach((l, i) => text(g, l, w / 2, h * (i + 0.5) / lines.length * 0.86 + h * 0.07, lines.length > 1 ? 138 : 220, w - 90, fg)); grime(g, w, h, 40, 0.16); });
  const SLOGANS = [slogan(['LA SIESTE,', "C'EST LE TRAVAIL"]), slogan(['LE DÉSORDRE,', "C'EST LE RANGEMENT"], '#22282b', '#f2d9a0'), slogan(["L'OUBLI,", "C'EST LA MÉMOIRE"]), slogan(['2 + 2 = 5'], CREME, ROUGE), slogan(["Mais ch'te plaîît!", 'Pitchié!'], '#22282b', '#f2d9a0')];
  const banniere = sheet(192, 640, (g, w, h) => { g.fillStyle = ROUGE; g.fillRect(0, 0, w, h); g.fillStyle = NOIR; g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); banane(g, w / 2 + 7, h * 0.29, 1.62); for (let i = 0; i < 3; i++) { g.fillStyle = CREME; g.fillRect(40, h * 0.55 + i * 44, w - 80, 16); } grime(g, w, h, 20, 0.2); }, { side: T.DoubleSide });
  // Quatre images côte à côte, les écrans passent de l'une à l'autre
  const ecran = X.panel(2048, 384, (g, w, h) => {
    const k = w / 4;
    ['#1d4a4c', '#17393f', '#1d4a4c', '#3f1512'].forEach((c, i) => { const d = g.createRadialGradient((i + 0.5) * k, h / 2, 20, (i + 0.5) * k, h / 2, k * 0.6); d.addColorStop(0, i === 3 ? '#a8372b' : '#7fc7bd'); d.addColorStop(1, c); g.fillStyle = d; g.fillRect(i * k, 0, k, h); });
    for (const [i, fond] of [[0, champignon], [3, missile]]) { g.save(); g.beginPath(); g.rect(i * k, 0, k, h); g.clip(); g.translate((i + 0.5) * k - 0.72 * 256, -22); g.scale(0.72, 0.72); fond(g); g.restore(); }
    chef(g, k * 0.5, h * 0.46, 1); text(g, 'Whraha hahaha', k * 0.5, h * 0.87, 66, k - 40, '#eafff6', '#12303a');
    text(g, 'SOURIEZ !', k * 1.5, h * 0.36, 100, k - 60, '#eafff6'); text(g, "C'EST OBLIGATOIRE", k * 1.5, h * 0.66, 60, k - 60, '#eafff6');
    oeil(g, k * 2.5, h / 2, 3.2, '#eafff6', '#123');
    chef(g, k * 3.5 - 62, h * 0.48, 1); text(g, "J'vais t'buter", k * 3.5, h * 0.87, 66, k - 40, '#ffe9c0', '#3a120e');
    g.fillStyle = 'rgba(0,20,20,.22)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  });
  ecran.repeat.x = 0.25;
  movers.push((t) => { ecran.offset.x = Math.floor(t / 3.2) % 4 / 4; });
  const screenMat = new T.MeshBasicMaterial({ map: ecran });

  // --- Immeubles : façades de béton, quelques fenêtres allumées
  const F = 8, facadeDraw = (seed, wall, lights) => (g, w, h) => {
    let n = seed; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, s = w / F;
    if (!lights) { g.fillStyle = wall; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '40,36,30'},.05)`; g.fillRect(r() * w, r() * h, 20 + r() * 70, 8 + r() * 30); } } else { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < F; i++) for (let j = 0; j < F; j++) {
      const x = i * s, y = j * s, on = rnd() < 0.2, c = rnd(), blind = rnd();
      if (lights) { if (on) { g.fillStyle = c < 0.7 ? '#c98d3a' : '#5fa79c'; g.fillRect(x + s * 0.24, y + s * 0.22, s * 0.52, s * 0.5); } continue; }
      g.strokeStyle = 'rgba(30,28,24,.28)'; g.lineWidth = 2; g.strokeRect(x, y, s, s); // joints des panneaux
      g.fillStyle = 'rgba(20,18,15,.4)'; g.fillRect(x + s * 0.2, y + s * 0.17, s * 0.6, s * 0.6);
      g.fillStyle = on ? (c < 0.7 ? '#e9b765' : '#8fd0c4') : ['#2b3437', '#36423f', '#22292b'][Math.floor(c * 3)]; g.fillRect(x + s * 0.24, y + s * 0.22, s * 0.52, s * 0.5);
      if (blind < 0.35) { g.fillStyle = '#a49c88'; g.fillRect(x + s * 0.24, y + s * 0.22, s * 0.52, s * 0.5 * (0.3 + blind)); }
      g.fillStyle = '#4c4a45'; g.fillRect(x + s * 0.49, y + s * 0.22, s * 0.025, s * 0.5); g.fillStyle = 'rgba(235,230,215,.5)'; g.fillRect(x + s * 0.18, y + s * 0.75, s * 0.64, s * 0.045);
    }
    if (!lights) grime(g, w, h, 110, 0.16);
  };
  const size = LOW ? 512 : 1024, TILE = 24;
  const walls = ['#a7a294', '#948f86', '#a8977f'].map((c, i) => new T.MeshStandardMaterial({ map: X.panel(size, size, facadeDraw(77 + i * 31, c)), emissiveMap: X.panel(size / 2, size / 2, facadeDraw(77 + i * 31, c, true)), emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.95 }));
  const bodies = [[], [], []], trims = [], extras = [], posters = [], screens = [], frames = [], banners = [], slog = SLOGANS.map(() => []), fumees = [];
  let deco = 0, phrase = 0;
  const near = (x, z, w, d, m) => { for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) if (track.distance(x + (i / 6 - 0.5) * w, z + (j / 6 - 0.5) * d) < m) return true; return false; };
  // Accroche une affiche, un écran, une bannière ou un slogan sur une façade qui donne sur la route
  function dress(x, z, w, d, h) {
    for (const [nx, nz, wide, deep] of [[0, 1, w, d], [0, -1, w, d], [1, 0, d, w], [-1, 0, d, w]]) {
      const fx = x + nx * (deep / 2 + 0.34), fz = z + nz * (deep / 2 + 0.34), ry = Math.atan2(nx, nz);
      let seen = false; for (const k of [6, 11, 16, 21]) if (track.distance(fx + nx * k, fz + nz * k) < 6) seen = true;
      if (!seen) continue;
      const at = (dx, y) => ({ x: fx + nz * dx, y, z: fz - nx * dx, ry, s: 1 });
      const kind = deco++ % 5;
      if (kind === 0 || kind === 3) { const k = Math.min(1.35, (h - 5) / 13); posters.push({ ...at(0, 4 + 6.6 * k), s: k }); } else if (kind === 1) { screens.push(at(0, 9)); frames.push(at(0, 9)); } else if (kind === 2) slog[phrase++ % slog.length].push(at(0, 10)); else for (const s of wide > 12 ? [-0.3, 0, 0.3] : [0]) banners.push(at(s * wide, Math.min(h - 7, 12)));
      if (wide > 17 && kind !== 4 && kind !== 2) for (const s of [-1, 1]) banners.push(at(s * (wide / 2 - 1.8), Math.min(h - 7, 12)));
    }
  }
  function bloc(x, z, w, d, h, bare) {
    if (near(x, z, w, d, 12.4)) return false;
    bodies[Math.floor(r() * 3)].push(new T.BoxGeometry(w, h, d).translate(x, h / 2, z));
    trims.push(block(w + 0.9, 1.1, d + 0.9, x, h + 0.3, z, { r: 0.12, tile: 8 }), block(w + 0.5, 2.6, d + 0.5, x, 1.3, z, { r: 0.1, tile: 8 }));
    for (let y = 9; y < h - 3; y += 9) trims.push(block(w + 0.5, 0.35, d + 0.5, x, y, z, { r: 0.08, tile: 8 }));
    const k = r(); // toits : citerne, antennes, conduits
    if (k < 0.4) { extras.push(tone(lathe([[0, 5], [1.9, 4], [1.9, 1.2], [0, 1.2]]).translate(x + w * 0.2, h + 0.8, z), 0x5a4636)); for (const a of [0, 1.6, 3.1, 4.7]) extras.push(tone(pipe([[x + w * 0.2 + Math.cos(a) * 1.5, h, z + Math.sin(a) * 1.5], [x + w * 0.2 + Math.cos(a) * 1.3, h + 2.2, z + Math.sin(a) * 1.3]], 0.13, 5), 0x33302c)); }
    else if (k < 0.75) for (let i = 0; i < 3; i++) { const ax = x + (r() - 0.5) * w * 0.7, az = z + (r() - 0.5) * d * 0.7, t = 3 + r() * 4; extras.push(tone(pipe([[ax, h, az], [ax, h + t, az]], 0.09, 5), 0x3a3c3c)); for (let j = 1; j < 4; j++) extras.push(tone(box(1.9 - j * 0.35, 0.08, 0.08, ax, h + t - j * 0.5, az), 0x3a3c3c)); }
    else { extras.push(tone(block(3, 2.2, 2.4, x, h + 1.4, z, { r: 0.1 }), 0x77736a)); if (fumees.length < 5) fumees.push([x, h + 2.4, z]); }
    if (!bare) dress(x, z, w, d, h);
    return true;
  }
  const H = () => 17 + Math.floor(r() * 5) * 3;
  for (let z = -46; z < 96; z += 23) bloc(-27, z + 6, 12, 18, 21 + (z % 2 ? 3 : 0)); // ouest de l'avenue
  for (let z = 18; z < 100; z += 22) bloc(20.5, z, 11.5, 18, 24); // est de l'avenue
  for (const [x, z, w, d] of [[70, 36, 15, 24], [36, 119, 22, 22], [66, 100, 20, 20], [66, 127, 20, 16], [14, 128, 12, 18]]) bloc(x, z, w, d, H());
  for (let z = -92; z < 172; z += 24) { bloc(118, z, 18, 20, H() + 6); bloc(-124, z, 18, 20, H() + 9); bloc(-76, z, 15, 19, 12 + Math.floor(r() * 3) * 3); }
  for (let x = -112; x < 118; x += 24) if (x < -80 || x > -14) bloc(x, 176, 20, 18, H() + 6);
  for (const x of [66, 90, 114, -62, -86, -110]) bloc(x, x > 0 ? -94 : -88, 20, 18, H() + 6);
  // Au loin, des silhouettes dans la brume
  for (let i = 0; i < (LOW ? 16 : 30); i++) { const a = i / 30 * Math.PI * 2, x = Math.cos(a) * 172, z = 40 + Math.sin(a) * 185; if (Math.abs(x) < 60 && z < -80) continue; bodies[i % 3].push(new T.BoxGeometry(24, 30 + r() * 26, 20).translate(x, 15, z)); }
  // La texture suit les mètres : huit fenêtres pour 24 m
  for (const list of bodies) for (const g of list) { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / TILE, p.getY(i) / TILE); }
  bodies.forEach((l, i) => mesh(merge(l), walls[i]));
  mesh(merge(trims), concrete); mesh(colored(extras), paint);
  for (const f of fumees.slice(0, LOW ? 2 : 5)) q.plume(...f, 2.6, 0x8b867c);
  const plan = (w, h) => new T.PlaneGeometry(w, h);
  affiches.forEach((m, i) => scatter(plan(9, 12.6), m, posters.filter((_, k) => k % affiches.length === i), { cast: false })); scatter(plan(2.7, 9), banniere, banners, { cast: false });
  slog.forEach((l, i) => l.length && scatter(plan(13, 4.9), SLOGANS[i], l, { cast: false }));
  scatter(plan(10.6, 7.9).translate(0, 0, 0.42), screenMat, screens, { cast: false, receive: false });
  scatter(merge([block(11.6, 0.6, 0.9, 0, 4.2, 0.1, { r: 0.1 }), block(11.6, 0.6, 0.9, 0, -4.2, 0.1, { r: 0.1 }), block(0.6, 9, 0.9, -5.55, 0, 0.1, { r: 0.1 }), block(0.6, 9, 0.9, 5.55, 0, 0.1, { r: 0.1 })]), dark, frames);

  // --- Le ministère du Boudi : une pyramide en terrasses, au bout de l'avenue
  const blanc = std(X.rough([196, 192, 180], [222, 219, 208], { freq: 5, seed: 306 }));
  const slits = new T.MeshStandardMaterial({ roughness: 0.9, map: X.panel(256, 256, (g, w, h) => { g.fillStyle = '#cfcabb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = '#8d887c'; g.fillRect(i * 64 + 18, 26, 28, 204); g.fillStyle = '#262c2e'; g.fillRect(i * 64 + 23, 32, 18, 192); if (i === 2) { g.fillStyle = '#d9a552'; g.fillRect(i * 64 + 23, 150, 18, 40); } } grime(g, w, h, 40, 0.14); }) });
  const tiers = [], ledges = [], MZ = -118;
  for (let i = 0; i < 7; i++) { const w = 92 - i * 13, d = 58 - i * 8, h = 8.4; tiers.push(block(w, h, d, 0, 4.2 + i * 9, 0, { r: 0, tile: 8.4 })); ledges.push(block(w + 1.6, 0.9, d + 1.6, 0, 8.7 + i * 9, 0, { r: 0.12, tile: 8 })); }
  ledges.push(lathe([[1.1, 0], [0.7, 9], [0.2, 20], [0, 21]], 10).translate(0, 63, 0));
  put(merge(tiers), slits, 0, 0, MZ); put(merge(ledges), blanc, 0, 0, MZ);
  put(plan(44, 7), sheet(1408, 224, (g, w, h) => { g.fillStyle = '#e4dfd0'; g.fillRect(0, 0, w, h); text(g, 'MINISTÈRE DU BOUDI', w / 2, h / 2 + 6, 170, w - 60, '#201c18'); }), 0, 4.6, MZ + 29.3, 0, { cast: false });
  put(plan(15, 21), affiches[0], 0, 21, MZ + 25.9, 0, { cast: false });
  SLOGANS.slice(0, 3).forEach((m, i) => put(plan(17.3, 6.5), m, (i - 1) * 25, 13.4, MZ + 25.4 + (i === 1 ? -9 : 0), 0, { cast: false }));
  // Projecteurs qui balaient le ciel
  const beamT = X.panel(8, 128, (g, w, h) => { const k = g.createLinearGradient(0, h, 0, 0); k.addColorStop(0, '#6e6856'); k.addColorStop(0.4, '#2c2a22'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(0, 0, w, h); });
  const beam = new T.MeshBasicMaterial({ map: beamT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, opacity: 0.5 }), ray = new T.CylinderGeometry(7, 0.8, 90, 20, 1, true).translate(0, 45, 0);
  [[-38, 9, -95, 0], [38, 9, -95, 2], [-45, 31, 152, 4], [118, 30, 30, 1]].forEach(([x, y, z, k]) => { const m = put(ray, beam, x, y, z, 0, { cast: false, receive: false }); m.renderOrder = 6; movers.push((t) => { m.rotation.set(0.45 * Math.sin(t * 0.31 + k), 0, 0.5 * Math.cos(t * 0.23 + k * 2)); }); });

  // --- La place : un œil géant sur sa colonne, qui ne quitte pas les karts des yeux
  const EX = 47, EZ = -30;
  put(merge([block(17, 1, 17, 0, 0.5, 0, { r: 0.12, tile: 6 }), block(13, 1, 13, 0, 1.5, 0, { r: 0.12, tile: 6 }), block(9, 4, 9, 0, 4, 0, { r: 0.2, tile: 6 }), lathe([[3.4, 6], [2.5, 8], [2.1, 16], [3, 17.4], [4.4, 18.2], [4.6, 19], [3.6, 19.6], [0, 19.6]], 28)]), concrete, EX, 0, EZ);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; put(plan(7, 2.6), SLOGANS[3], EX + Math.sin(a) * 4.55, 4.1, EZ + Math.cos(a) * 4.55, a, { cast: false }); }
  const globe = new T.Group(); globe.position.set(EX, 24, EZ); group.add(globe);
  const cornea = new T.MeshStandardMaterial({ roughness: 0.12, envMapIntensity: 1.6, map: X.panel(1024, 512, (g, w, h) => {
    g.fillStyle = '#ece5d6'; g.fillRect(0, 0, w, h); const x = w / 4, y = h / 2;
    for (let i = 0; i < 90; i++) { const a = r() * 7, d = 90 + r() * 30; g.strokeStyle = `rgba(170,40,30,${0.15 + r() * 0.3})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 210, y + Math.sin(a) * 210); g.quadraticCurveTo(x + Math.cos(a + 0.2) * 160, y + Math.sin(a + 0.2) * 160, x + Math.cos(a) * d, y + Math.sin(a) * d); g.stroke(); }
    disc(g, x, y, 82, '#5a1410'); disc(g, x, y, 76, '#c8381f');
    for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283; g.strokeStyle = i % 2 ? '#f0923a' : '#8e1f14'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * 36, y + Math.sin(a) * 36); g.lineTo(x + Math.cos(a) * 72, y + Math.sin(a) * 72); g.stroke(); }
    disc(g, x, y, 38, '#0d0a09'); disc(g, x - 24, y - 26, 13, '#fff');
  }) });
  mesh(new T.SphereGeometry(5, 40, 28), cornea, { parent: globe });
  const lidGeo = new T.SphereGeometry(5.28, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat = flat(0x8a857a, { side: T.DoubleSide, roughness: 0.9 });
  const up = mesh(lidGeo, lidMat, { parent: globe }), low = mesh(lidGeo.clone().rotateX(Math.PI), lidMat, { parent: globe });
  const wish = new T.Object3D(); wish.position.copy(globe.position);
  movers.push((t, dt, camera) => {
    if (camera) { wish.lookAt(camera.position); globe.quaternion.slerp(wish.quaternion, 1 - Math.exp(-4 * dt)); }
    const k = t % 6.5, shut = k < 0.36 ? Math.sin(k / 0.36 * Math.PI) : 0; // il cligne
    up.rotation.x = -0.52 * (1 - shut); low.rotation.x = 0.66 * (1 - shut);
  });

  // --- « Mon épée! » : l'épée en briques de l'utilisateur, d'après ses images : une plaque blanche de 1 x 8 pour la lame,
  // deux rondelles rouges translucides pour la garde. Unité : un plot (8 mm en vrai), agrandie K fois ; la lame monte, les plots sont vers +X
  {
    const K = 2.5, o = new T.Group(); o.position.set(25, 0, -41); o.rotation.y = -0.64; group.add(o);
    mesh(merge([block(9, 0.9, 9, 0, 0.45, 0, { r: 0.12, tile: 6 }), block(7.2, 0.9, 7.2, 0, 1.35, 0, { r: 0.12, tile: 6 }), block(5, 5.2, 5, 0, 4.3, 0, { r: 0.15, tile: 6 }), block(6, 0.8, 6, 0, 7.2, 0, { r: 0.15, tile: 6 })]), concrete, { parent: o });
    const e = new T.Group(); e.position.y = 7.5; e.rotation.y = -0.28; e.scale.setScalar(K); o.add(e);
    const plot = (y) => lathe([[0, 0.21], [0.28, 0.21], [0.3, 0.19], [0.3, 0]], 28).rotateZ(-Math.PI / 2).translate(0.2, y, 0);
    const lame = [box(0.12, 8, 1, 0.14, 4, 0), box(0.4, 8, 0.15, 0, 4, 0.425), box(0.4, 8, 0.15, 0, 4, -0.425), box(0.4, 0.15, 1, 0, 0.075, 0), box(0.4, 0.15, 1, 0, 7.925, 0)];
    for (let i = 0; i < 8; i++) { lame.push(plot(i + 0.5)); if (i) lame.push(new T.CylinderGeometry(0.1, 0.1, 0.32, 14).rotateZ(Math.PI / 2).translate(-0.02, i, 0)); }
    mesh(merge(lame), flat(0xf4f4f1, { roughness: 0.25, envMapIntensity: 1.3 }), { parent: e });
    const ronde = lathe([[0.27, 0], [0.4, 0], [0.4, 0.2], [0.48, 0.2], [0.5, 0.22], [0.5, 0.38], [0.48, 0.4], [0.3, 0.4], [0.3, 0.6], [0.2, 0.6], [0.2, 0.3], [0.27, 0.3], [0.27, 0]], 36).rotateZ(-Math.PI / 2);
    mesh(merge([ronde.clone().translate(0.2, 2.5, 0), ronde.translate(-0.6, 2.5, 0)]), flat(0xd8101c, { roughness: 0.06, envMapIntensity: 1.8, emissive: 0x4a0206, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }), { parent: e });
    mesh(merge([-3.4, 3.4].map((x) => box(0.45, 7.4, 0.35, x, 3.7, 5.2)).concat(block(9.6, 3.7, 0.3, 0, 5.6, 5.4, { r: 0.1, tile: 6 }))), flat(0x6b4526, { roughness: 0.9 }), { parent: o });
    const m = mesh(plan(9.2, 3.3), sheet(1024, 367, (g, w, h) => {
      g.fillStyle = '#d9b27a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(110,66,26,${0.1 + (i % 5) * 0.05})`; g.lineWidth = 2 + i % 3; const y = (i * 83) % h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (i % 7) * 4 - 12, w * 0.7, y - (i % 5) * 4 + 8, w, y); g.stroke(); }
      g.fillStyle = 'rgba(70,38,14,.55)'; for (const k of [1, 2]) g.fillRect(0, h * k / 3 - 2, w, 5); for (const x of [135, w - 135]) for (const y of [30, h - 30]) disc(g, x, y, 9, '#3a2614');
      text(g, 'Mon épée!', w / 2, h / 2 + 8, 210, w - 90, '#2b1608');
    }), { parent: o, cast: false }); m.position.set(0, 5.6, 5.57);
  }

  // --- Le défilé : des peluches grises bien rangées, et une rose qui danse
  const teddy = (suit, fur, muzzle) => colored([tone(ball(0.62, 0.78, 0.5, 0, 1.15, 0), suit), tone(ball(0.52, 0.5, 0.48, 0, 2.25, 0), fur), tone(ball(0.24, 0.19, 0.2, 0, 2.14, 0.42, 7), muzzle), tone(ball(0.09, 0.07, 0.07, 0, 2.2, 0.6, 6), 0x17130f),
    ...[-1, 1].flatMap((s) => [tone(ball(0.19, 0.19, 0.11, s * 0.4, 2.66, 0, 7), fur), tone(ball(0.17, 0.5, 0.18, s * 0.66, 1.25, 0.05, 7), suit), tone(ball(0.24, 0.34, 0.27, s * 0.29, 0.3, 0.05, 7), suit), tone(ball(0.055, 0.075, 0.05, s * 0.19, 2.36, 0.44, 5), 0x17130f)])]);
  const rang = [];
  for (let z = -46; z < -3; z += LOW ? 3.4 : 2.3) for (const x of [14.4, 17, 19.6]) rang.push({ x, y: 0.02, z, ry: -Math.PI / 2, s: 1.12 });
  for (let z = -34; z < 90; z += LOW ? 4.6 : 3.1) rang.push({ x: -14.6, y: 0.02, z, ry: Math.PI / 2, s: 1.12 });
  const rose = rang.splice(Math.floor(rang.length * 0.14), 1)[0];
  scatter(teddy(0x4a565e, 0x8a867e, 0xb5b0a4), paint, rang);
  const star = put(teddy(0xe8559a, 0xff9cc6, 0xffe3ee), paint, rose.x - 0.9, 0, rose.z); star.scale.setScalar(1.2);
  movers.push((t) => { star.position.y = Math.abs(Math.sin(t * 5)) * 0.9; star.rotation.set(0, -Math.PI / 2 + Math.sin(t * 2.5) * 1.3, Math.sin(t * 5) * 0.2); });

  // --- Lampadaires à haut-parleurs et caméras au bord de la route
  const horn = (s) => lathe([[0.1, 0], [0.16, 0.5], [0.34, 0.95], [0.66, 1.25], [0.6, 1.25], [0.1, 0.7]], 14).rotateX(Math.PI / 2).rotateY(s * 0.7).translate(s * 0.15, 6.4, 0.1);
  const mats = [], bulbs = [], cams = [];
  let side = 1;
  for (let s = 12; s < L - 10; s += 26) {
    const f = s / L; if (track.bridgeAt(s) || track.tunnelAt(s) || track.gaps.some((g) => s > g.a - 22 && s < g.b + 16) || track.tunnels.some(([a, b]) => f > a - 0.012 && f < b + 0.012)) continue;
    side = -side; const p = q.beside(f, side * (edge + 1.3)); if (track.distance(p.x, p.z) < edge + 0.6) continue;
    mats.push(p); if (cams.length < (LOW ? 5 : 11) && mats.length % 2) cams.push(p);
  }
  scatter(merge([lathe([[0.42, 0], [0.36, 0.6], [0.17, 1], [0.13, 8.4]], 12), pipe([[0, 8.3, 0], [0, 9, 0.4], [0, 9.1, 2.4]], 0.1, 7), lathe([[0, 0.4], [0.35, 0.3], [0.62, 0]], 14).translate(0, 8.75, 2.5), horn(-1), horn(1)]), dark, mats);
  scatter(ball(0.36, 0.2, 0.36, 0, 8.72, 2.5), new T.MeshBasicMaterial({ color: 0xffdf9e }), mats, { cast: false, receive: false });
  const cctv = colored([tone(block(0.6, 0.5, 1.5, 0, 0, 0.3, { r: 0.08 }), 0xd9d5c8), tone(block(0.72, 0.08, 1.7, 0, 0.3, 0.35, { r: 0.03 }), 0x6b6d6a), tone(new T.CylinderGeometry(0.2, 0.23, 0.3, 14).rotateX(Math.PI / 2).translate(0, 0, 1.15), 0x15181a), tone(ball(0.07, 0.07, 0.05, 0.2, 0.15, 1.07, 6), 0xff2a1a)]);
  for (const p of cams) { const m = put(cctv, paint, p.x, 5.2, p.z); movers.push((t, dt, camera) => { if (camera) m.lookAt(camera.position); }); }

  // --- L'encre de la censure, renversée sur la route : ça glisse
  const [i0, i1] = track.def.ice[0].map((f) => f * L);
  const ink = X.panel(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#18206b'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.4, h * 0.42, 0, 0, 7); g.fill();
    for (let i = 0; i < 60; i++) { const a = r() * 7, d = 0.36 + r() * 0.1; g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * w * d, h / 2 + Math.sin(a) * h * d, 8 + r() * 34, 8 + r() * 34, 0, 0, 7); g.fill(); }
  });
  mesh(ribbon(track, i0, i1, [[-half, 0.06, 0], [0, 0.06, 0.5], [half, 0.06, 1]], i1 - i0), new T.MeshStandardMaterial({ map: ink, transparent: true, depthWrite: false, roughness: 0.4, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -4 }), { cast: false }).renderOrder = 2;
  const pot = track.point((i0 + i1) / 2 - 3, edge + 2.4), bottle = put(lathe([[0, 0], [2, 0], [2.2, 0.4], [2.2, 3.4], [1.5, 4.2], [0.9, 4.4], [0.9, 5.2], [1.1, 5.3], [1.1, 5.7], [0.8, 5.7]], 24).rotateZ(-1.5).translate(-2.6, 2.2, 0), flat(0x16202e, { roughness: 0.12, envMapIntensity: 2.4 }), pot.x, 0, pot.z, -Math.PI / 2);
  bottle.rotation.y = track.heading((i0 + i1) / 2) + Math.PI;

  // --- Le trou de mémoire : la route saute par-dessus la fournaise
  const gap = track.gaps[0], A = track.point(gap.a), B = track.point(gap.b), gx = (A.x + B.x) / 2, gw = Math.abs(A.x - B.x);
  const lining = new T.MeshStandardMaterial({ map: plate, roughness: 0.6, metalness: 0.4 });
  mesh(merge([block(0.8, 14, 27, gx + gw / 2 + 0.4, -7.05, A.z, { r: 0, tile: 5 }), block(0.8, 14, 27, gx - gw / 2 - 0.4, -7.05, A.z, { r: 0, tile: 5 }), block(gw, 14, 0.8, gx, -7.05, A.z - 13.4, { r: 0, tile: 5 }), block(gw, 14, 0.8, gx, -7.05, A.z + 13.4, { r: 0, tile: 5 })]), lining);
  const stripes = X.panel(128, 32, (g, w, h) => { g.fillStyle = '#e8b52a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1a18'; for (let x = -32; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } });
  const lip = block(0.9, 0.5, 5.2, 0, 0.2, 0, { r: 0.08, tile: 2 }), lips = []; for (const x of [gx + gw / 2 + 0.5, gx - gw / 2 - 0.5]) for (const s of [-1, 1]) lips.push({ x, y: 0, z: A.z + s * 11, s: 1 });
  for (const s of [-1, 1]) lips.push({ x: gx - 2.8, y: 0, z: A.z + s * 13.6, ry: Math.PI / 2, s: 1 }, { x: gx + 2.8, y: 0, z: A.z + s * 13.6, ry: Math.PI / 2, s: 1 });
  scatter(lip, new T.MeshStandardMaterial({ map: stripes, roughness: 0.7 }), lips);
  const feu = X.panel(256, 256, (g, w, h) => { g.fillStyle = '#c23a0c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, d = 10 + r() * 34, k = g.createRadialGradient(x, y, 0, x, y, d); k.addColorStop(0, r() < 0.5 ? 'rgba(255,226,110,.7)' : 'rgba(255,130,30,.6)'); k.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = k; g.fillRect(x - d, y - d, d * 2, d * 2); } });
  feu.repeat.set(1, 2.4); movers.push((t) => { feu.offset.set(Math.sin(t * 0.4) * 0.2, t * 0.12); });
  const braise = mesh(plan(gw, 26.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: feu }), { cast: false, receive: false }); braise.position.set(gx, -9, A.z);
  const lueur = new T.PointLight(0xff7a2a, 160, 34, 1.6); lueur.position.set(gx, -4, A.z); group.add(lueur); movers.push((t) => { lueur.intensity = 150 + 40 * Math.sin(t * 9) * Math.sin(t * 5.3); });
  const NP = LOW ? 16 : 34, sheets = new T.InstancedMesh(plan(0.85, 1.15), new T.MeshStandardMaterial({ color: 0xf2ecda, side: T.DoubleSide, roughness: 0.9 }), NP), seeds = Array.from({ length: NP }, () => [r(), (r() - 0.5) * gw * 0.8, (r() - 0.5) * 24, r() * 6]), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
  sheets.frustumCulled = false; group.add(sheets);
  movers.push((t) => { seeds.forEach(([k, x, z, a], i) => { const u = (k + t * 0.09) % 1; sheets.setMatrixAt(i, M.compose(P.set(gx + x + Math.sin(t + a) * 1.5, 13 - u * 21, A.z + z * (1 - u * 0.5) + Math.cos(t * 0.8 + a)), Q.setFromEuler(E.set(t * 1.3 + a, t + a, a)), ONE)); }); sheets.instanceMatrix.needsUpdate = true; }); // les vieux journaux tombent au feu
  { // portique avant le saut
    const s = gap.a - 26, p = track.point(s), o = new T.Group(); o.position.copy(p); o.rotation.y = track.heading(s) + Math.PI; group.add(o);
    mesh(merge([-1, 1].flatMap((k) => [block(0.9, 11, 0.9, k * (edge + 1), 5.5, 0, { r: 0.1 }), block(1.8, 0.7, 1.8, k * (edge + 1), 0.35, 0, { r: 0.1 })]).concat(block(edge * 2 + 3, 0.7, 0.9, 0, 11, 0, { r: 0.1 }))), steel, { parent: o });
    const m = mesh(plan(17, 3.6), sheet(1024, 218, (g, w, h) => { g.fillStyle = '#22282b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8b52a'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); text(g, 'TROU DE MÉMOIRE', w / 2, h / 2 + 4, 130, w - 70, '#f2d9a0'); }, { side: T.DoubleSide }), { parent: o }); m.position.set(0, 9, 0.5);
  }

  // --- Le ministère des Michiles : on le traverse par le couloir des archives, devant la salle 101
  {
    const [a, b] = track.tunnels[0].map((f) => track.point(f * L)), len = Math.abs(a.x - b.x), w = half + 1.4, top = 8.4, cx = (a.x + b.x) / 2, z = a.z, o = new T.Group(); o.position.set(cx, 0, z); group.add(o);
    const drawers = X.panel(512, 512, (g, pw, h) => {
      g.fillStyle = '#59645c'; g.fillRect(0, 0, pw, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const x = i * 128, y = j * 102.4, k = 0.9 + r() * 0.2; g.fillStyle = `rgb(${112 * k | 0},${126 * k | 0},${112 * k | 0})`; g.fillRect(x + 5, y + 5, 118, 92); g.strokeStyle = 'rgba(20,28,22,.6)'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, 118, 92); g.fillStyle = CREME; g.fillRect(x + 36, y + 20, 56, 24); g.fillStyle = '#30352f'; g.fillRect(x + 42, y + 28, 40, 3); g.fillRect(x + 42, y + 35, 26, 3); g.fillStyle = '#c9b268'; g.fillRect(x + 44, y + 58, 40, 9); }
      grime(g, pw, h, 40, 0.16);
    });
    const file = new T.MeshStandardMaterial({ map: drawers, roughness: 0.55 });
    for (const s of [-1, 1]) mesh(block(len, top, 0.7, 0, top / 2, s * w, { r: 0, tile: 8.4 }), file, { parent: o });
    mesh(block(len, 0.7, w * 2 + 0.7, 0, top + 0.3, 0, { r: 0, tile: 8 }), concrete, { parent: o });
    const lamps = []; for (let x = -len / 2 + 4; x < len / 2; x += 8) lamps.push(box(0.6, 0.16, 6, x, top - 0.12, 0)); mesh(merge(lamps), new T.MeshBasicMaterial({ color: 0xf6ffe6 }), { parent: o, cast: false });
    const tubes = []; for (const s of [-1, 1]) for (const y of [6.9, 7.6]) tubes.push(pipe([[-len / 2, y, s * (w - 0.7)], [len / 2, y, s * (w - 0.7)]], 0.26, 10)); mesh(merge(tubes), flat(0xb8893c, { metalness: 0.7, roughness: 0.3 }), { parent: o }); // pneumatiques
    const porte = (n) => sheet(256, 420, (g, pw, h) => { g.fillStyle = n === 101 ? '#7d1a15' : '#4a4038'; g.fillRect(0, 0, pw, h); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 8; g.strokeRect(24, 190, pw - 48, 200); g.strokeRect(24, 24, pw - 48, 150); text(g, String(n), pw / 2, 102, 104, pw - 70, CREME); disc(g, pw - 34, 246, 13, '#d8b45a'); });
    [99, 100, 101, 102].forEach((n, i) => { for (const s of i % 2 ? [1] : [-1]) { const m = mesh(plan(3.7, 6), porte(n), { parent: o, cast: false }); m.position.set((1.5 - i) * len / 4.6, 3, s * (w - 0.42)); m.rotation.y = s > 0 ? Math.PI : 0; } });
    // L'enveloppe : deux ailes, l'étage au-dessus, deux portails
    const wing = 10, hw = 19, HT = 30, shell = [block(len, HT, wing, 0, HT / 2, -(w + 0.4 + wing / 2), { r: 0, tile: 8.4 }), block(len, HT, wing, 0, HT / 2, w + 0.4 + wing / 2, { r: 0, tile: 8.4 }), block(len, HT - top - 0.7, w * 2 + 1, 0, (HT + top + 0.7) / 2, 0, { r: 0, tile: 8.4 })];
    mesh(merge(shell), slits, { parent: o });
    const E2 = [block(len + 1.6, 1.2, hw * 2 + 2.4, 0, HT + 0.4, 0, { r: 0.15, tile: 8 }), block(len * 0.6, 8, hw * 1.2, 0, HT + 4.8, 0, { r: 0.1, tile: 8 })];
    for (const s of [-1, 1]) { E2.push(block(2.2, 1.6, w * 2 + 4, s * (len / 2 + 0.6), top + 1.3, 0, { r: 0.15, tile: 8 })); for (const k of [-1, 1]) E2.push(block(2.2, top + 1, 1.8, s * (len / 2 + 0.6), (top + 1) / 2, k * (w + 1), { r: 0.15, tile: 8 }), block(1.6, HT, 1.6, s * (len / 2 + 0.3), HT / 2, k * (hw - 0.4), { r: 0.1, tile: 8 })); }
    mesh(merge(E2), blanc, { parent: o });
    const nom = sheet(1408, 220, (g, pw, h) => { g.fillStyle = '#22282b'; g.fillRect(0, 0, pw, h); text(g, 'MINISTÈRE DES MICHILES', pw / 2, h / 2 + 6, 170, pw - 60, '#f2d9a0'); });
    for (const s of [-1, 1]) { let m = mesh(plan(26, 4.1), nom, { parent: o, cast: false }); m.position.set(s * (len / 2 + 0.3), 13.6, 0); m.rotation.y = s * Math.PI / 2; m = mesh(plan(8.6, 12), affiches[s > 0 ? 1 : 0], { parent: o, cast: false }); m.position.set(s * (len / 2 + 0.35), 22.4, 0); m.rotation.y = s * Math.PI / 2; for (const k of [-1, 1]) { m = mesh(plan(3.6, 12), banniere, { parent: o, cast: false }); m.position.set(s * (len / 2 + 0.35), 19, k * 14); m.rotation.y = s * Math.PI / 2; } }
  }

  // --- Le viaduc
  const dalle = X.panel(256, 256, (g, w, h) => { g.fillStyle = '#8b877d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,235,.07)' : 'rgba(30,26,20,.1)'; g.fillRect(r() * w, r() * h, 1 + r() * 6, 1 + r() * 6); } g.fillStyle = 'rgba(25,24,22,.7)'; g.fillRect(0, 0, w, 5); g.fillStyle = CREME; g.fillRect(w / 2 - 3, 50, 6, 130); g.fillStyle = ROUGE; g.fillRect(4, 0, 9, h); g.fillRect(w - 13, 0, 9, h); });
  q.bridge(new T.MeshStandardMaterial({ map: dalle, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), null, (s0, s1, w) => {
    for (const k of [-1, 1]) mesh(ribbon(track, s0, s1, [[k * (w + 0.25), -0.7, 0], [k * (w + 0.25), 0.95, 0.4], [k * (w - 0.25), 0.95, 0.5], [k * (w - 0.25), 0, 0.9]].map(([a, y, u]) => [a, y, u]), 5), new T.MeshStandardMaterial({ ...beton, roughness: 0.95, side: T.DoubleSide }));
    const piers = [];
    for (let s = s0 + 14; s < s1 - 10; s += 17) { const p = track.point(s), t = p.y - 0.7, a = track.heading(s); if (t < 2) continue; piers.push(block(3, t, 2, 0, t / 2, 0, { r: 0.15, tile: 6 }).rotateY(a).translate(p.x, 0, p.z), block(w * 1.7, 1.1, 2.4, 0, t - 0.5, 0, { r: 0.15, tile: 6 }).rotateY(a).translate(p.x, 0, p.z)); }
    mesh(merge(piers), concrete);
  });

  // --- Hélicoptères de surveillance et berlines noires
  const heli = colored([tone(ball(1.5, 1.4, 2.3, 0, 0, 0.4, 16), 0x30363a), tone(ball(1.1, 0.95, 1.1, 0, 0.25, 1.7, 12), 0x8fb3b0), tone(pipe([[0, 0.3, -1.5], [0, 0.7, -6]], 0.3, 8), 0x30363a), tone(block(0.2, 1.8, 1.1, 0, 1.3, -6, { r: 0.06 }), 0xa3211c), tone(pipe([[0, 1, 0.2], [0, 2, 0.2]], 0.16, 6), 0x1b1d1f), ...[-1, 1].flatMap((s) => [tone(pipe([[s * 1.2, -1.9, -1.6], [s * 1.2, -1.95, 2.2], [s * 1.2, -1.6, 2.8]], 0.1, 6), 0x1b1d1f), tone(pipe([[s * 0.8, -1, 0], [s * 1.2, -1.9, 0]], 0.08, 5), 0x1b1d1f)])]);
  const blade = colored([tone(block(11, 0.08, 0.5, 0, 0, 0, { r: 0.03 }), 0x1b1d1f), tone(block(0.5, 0.08, 11, 0, 0, 0, { r: 0.03 }), 0x1b1d1f)]);
  for (const [x, z, R, y, v, k] of [[40, -18, 34, 34, 0.22, 0], [-74, 40, 40, 31, -0.18, 2]]) {
    const o = new T.Group(); group.add(o); mesh(heli, paint, { parent: o }); const m = mesh(blade, paint, { parent: o, cast: false }); m.position.set(0, 2, 0.2);
    const l = mesh(new T.CylinderGeometry(4.5, 0.4, 26, 18, 1, true).rotateX(Math.PI).translate(0, -14, 0), beam, { parent: o, cast: false, receive: false }); l.renderOrder = 6;
    movers.push((t) => { const a = t * v + k; o.position.set(x + Math.cos(a) * R, y + Math.sin(t * 0.7 + k), z + Math.sin(a) * R); o.rotation.set(0.12, -a + (v < 0 ? Math.PI : 0), 0); m.rotation.y = t * 26; l.rotation.set(0.35 * Math.sin(t * 0.9), 0, 0.3 * Math.cos(t * 0.7)); });
  }
  const c = car(), k = 0.24, parked = []; for (const f of [0.135, 0.165, 0.29, 0.34, 0.405, 0.94]) for (const s of [-1, 1]) if (r() < 0.75) { const p = q.beside(f, s * (edge + 2.6)); if (track.distance(p.x, p.z) > edge + 1.8) parked.push({ ...p, ry: track.heading(f * L) + (r() < 0.5 ? Math.PI : 0) }); }
  for (const g of Object.values(c)) g.scale(k, k * 1.12, k);
  scatter(c.body, flat(0x1c1e21, { roughness: 0.22, envMapIntensity: 2 }), parked); scatter(c.glass, flat(0x3b4648, { roughness: 0.1, envMapIntensity: 2 }), parked); scatter(c.dark, dark, parked); scatter(c.shiny, steel, parked);
}
