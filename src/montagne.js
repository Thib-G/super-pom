// Décor du circuit de Chamonix : l'horizon de sommets, la Mer de Glace, ses crevasses et ses tunnels, le petit train.
// Les sommets sont dans leur vraie direction vue de la Mer de Glace, mais rapprochés, écartés et grandis pour se reconnaître en roulant.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from './ville.js';
import { taille } from './polices.js';
import { ribbon, smooth } from './track.js';
import { hills, noise } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;

// Chaque chaîne : r, distance ; crete, [cap en degrés depuis le nord, hauteur, neige de -1 (paroi nue) à 1 (tout blanc)] ;
// dent, irrégularité de la crête ; rock, teinte de la roche
const CHAINES = [
  { r: 780, dent: 4, rock: [0.5, 0.46, 0.44], crete: [ // mont Blanc du Tacul, mont Maudit, mont Blanc, dôme et aiguille du Goûter, aiguille de Bionnassay
    [172, 20, 0.6], [178, 70, 0.6], [183, 150, 0.4], [186, 196, 0.5], [188, 212, 0.6], [190.5, 186, 0.7], [193, 205, 0.6], [196, 248, 0.6], [197.5, 252, 0.8], [200, 224, 0.9], [203, 262, 1], [206, 300, 1], [208, 306, 1], [210, 298, 1], [213, 264, 1], [216, 246, 1], [219.5, 250, 1], [223, 226, 0.8], [226, 186, 0.6], [229, 168, 0.8], [232, 186, 0.9], [235, 150, 0.7], [242, 80, 0.5], [250, 20, 0.4]] },
  { r: 650, dent: 7, rock: [0.36, 0.34, 0.36], crete: [ // Grandes Jorasses : pointes Walker, Whymper, Croz, Elena, Marguerite, Young ; puis Rochefort et la dent du Géant
    [108, 20, 0], [113, 84, 0.1], [118, 122, 0], [122, 150, -0.1], [125, 196, -0.4], [127.6, 246, -0.5], [128.6, 247, -0.5], [130.2, 230, -0.6], [132, 248, -0.6], [133.8, 224, -0.6], [135.6, 239, -0.6], [137.2, 218, -0.6], [138.8, 231, -0.6], [140.4, 214, -0.6], [142, 227, -0.6], [143.8, 204, -0.5], [145.5, 213, -0.4], [148, 150, 0.1], [151, 136, 0.6], [155, 166, 0.5], [159, 174, 0.4], [163, 150, 0.4], [166, 142, 0.4], [168.2, 146, 0.2], [168.7, 178, -0.9], [169.1, 214, -0.9], [169.4, 221, -0.9], [169.8, 206, -0.9], [170.5, 150, -0.6], [172, 134, 0.4], [176, 96, 0.6], [181, 62, 0.8], [188, 20, 0.8]] },
  { r: 540, dent: 5, rock: [0.55, 0.43, 0.35], crete: [ // les Drus, l'aiguille Verte, les Droites, les Courtes, Triolet
    [24, 16, 0.1], [31, 62, 0], [36, 100, -0.2], [38.5, 122, -0.6], [40, 178, -1], [41, 214, -1], [41.8, 226, -1], [42.5, 218, -1], [43.3, 233, -1], [44.2, 216, -0.9], [45.4, 176, -0.8], [47, 164, -0.2], [50, 196, 0.2], [53, 236, 0.4], [55.5, 256, 0.8], [57.5, 252, 0.8], [60, 220, 0.4], [63, 186, 0.2], [66, 202, 0], [69, 222, 0.1], [71, 210, 0], [73, 218, 0], [76, 186, 0.1], [80, 172, 0.1], [83, 194, 0.1], [86, 178, 0.2], [90, 146, 0.3], [94, 160, 0.3], [97, 184, 0.3], [100, 152, 0.4], [105, 110, 0.4], [112, 58, 0.5], [120, 16, 0.5]] },
  { r: 520, dent: 7, rock: [0.52, 0.42, 0.35], crete: [ // aiguille du Midi, puis les aiguilles de Chamonix : Plan, Blaitière, Grépon, Charmoz, l'M
    [226, 14, 0.5], [230, 62, 0.4], [233, 112, 0.2], [235, 158, -0.2], [236, 206, -0.6], [236.6, 218, -0.6], [237.4, 202, -0.6], [239, 160, 0], [242, 134, 0.5], [245, 150, 0.2], [247.4, 184, -0.3], [248.4, 188, -0.3], [250, 154, -0.1], [253, 142, 0], [255.4, 176, -0.4], [256.6, 182, -0.4], [258.4, 156, -0.4], [261, 146, -0.4], [263, 172, -0.7], [264.4, 180, -0.8], [265.6, 170, -0.8], [266.8, 176, -0.8], [268.4, 152, -0.6], [270.4, 164, -0.7], [271.6, 160, -0.7], [274, 124, -0.3], [277, 96, -0.1], [279.6, 112, -0.4], [282, 78, 0], [288, 40, 0], [298, 14, 0]] },
  { r: 720, dent: 6, rock: [0.5, 0.36, 0.31], crete: [ // les Aiguilles Rouges, de l'autre côté de la vallée
    [286, 14, 0], [296, 46, 0], [303, 84, -0.1], [308, 104, -0.1], [313, 90, 0], [319, 110, 0], [325, 138, -0.1], [329, 118, 0], [334, 126, -0.1], [339, 142, -0.1], [345, 110, 0], [351, 122, 0], [356, 134, 0], [362, 104, 0.1], [369, 112, 0.1], [376, 86, 0.1], [384, 52, 0.1], [394, 14, 0.1]] },
];

// Une paroi vue de face : de la crête vers le bas, avec éperons et couloirs
function wall({ r, dent, rock, crete }, k) {
  const a0 = crete[0][0], a1 = crete.at(-1)[0], cols = Math.round((a1 - a0) * 6), rows = 34, pos = [], snow = [], tint = [], index = [];
  let j = 0;
  for (let i = 0; i <= cols; i++) {
    const a = a0 + (i / cols) * (a1 - a0);
    while (j < crete.length - 2 && a > crete[j + 1][0]) j++;
    const [b0, h0, s0] = crete[j], [b1, h1, s1] = crete[j + 1], t = (a - b0) / (b1 - b0), bare = 1 - Math.max(0, s0 + (s1 - s0) * t);
    const top = h0 + (h1 - h0) * t + dent * bare * 1.6 * (noise(a * 2.2 + 40, k * 7, 3) - 0.5) + dent * bare * (noise(a * 0.9 + 9, k * 5, 4) - 0.5);
    for (let q = 0; q <= rows; q++) {
      const f = (q / rows) ** 1.25, drop = f * (top + 70), y = top - drop;
      // Raide en haut, puis de plus en plus couché ; les éperons avancent, les couloirs reculent
      const steep = 0.34 + 0.24 * (1 - bare), out = drop * steep + 70 * f ** 3;
      const lean = 5 * (noise(a * 0.22 + 70, y * 0.012 + 70, 18) - 0.5) + 2.4 * (noise(a * 0.7 + 10, y * 0.035 + 90, 19) - 0.5), w = a + lean, spur = 1 - Math.abs(2 * noise(w * 0.62 + 30, y * 0.004 + 5, 11) - 1), rib = 1 - Math.abs(2 * noise(w * 1.5 + 60, y * 0.03 + 9, 12) - 1), bump = noise(w * 2.6 + 20, y * 0.08 + 40, 13), step = noise(a * 0.5 + 80, y * 0.045 + 20, 20);
      const relief = Math.min(1, drop / 26) * ((38 * spur + 13 * rib + 14 * bump + 13 * step) * (0.35 + 0.65 * bare));
      const d = r - out - relief, c = a * RAD;
      pos.push(Math.sin(c) * d, y, -Math.cos(c) * d);
      snow.push(s0 + (s1 - s0) * t); tint.push(...rock);
      if (i < cols && q < rows) { const v = i * (rows + 1) + q; index.push(v, v + 1, v + rows + 1, v + 1, v + rows + 2, v + rows + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('snow', new THREE.Float32BufferAttribute(snow, 1));
  g.setAttribute('rock', new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
function summitMaterial(grain, haze) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, fog: false, map: grain.map });
  m.onBeforeCompile = (s) => {
    s.uniforms.haze = { value: new THREE.Color(haze) };
    s.vertexShader = `attribute float snow; attribute vec3 rock; varying float vSnow; varying vec3 vRock, vAt, vUp;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = snow; vRock = rock; vAt = position; vUp = normal;');
    s.fragmentShader = `uniform vec3 haze; varying float vSnow; varying vec3 vRock, vAt, vUp;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        float side = atan(vAt.x, -vAt.z) * 9.0;
        float g1 = texture2D(map, vec2(side, vAt.y * 0.011)).g, g2 = texture2D(map, vec2(side * 3.7, vAt.y * 0.034)).g, g3 = texture2D(map, vec2(side * 0.6 + 0.3, vAt.y * 0.004)).g;
        float ledge = texture2D(map, vec2(side * 1.3 + vAt.y * 0.012, vAt.y * 0.019 - side * 0.7)).g;
        float lay = vUp.y * 1.15 + (ledge - 0.5) * 0.62 + (g1 - 0.5) * 0.75 + (g2 - 0.5) * 0.5 + vSnow * 0.42 + (vAt.y - 90.0) * 0.0006;
        float k = smoothstep(0.47, 0.57, lay);
        vec3 stone = vRock * (0.42 + 1.05 * g1 * (0.55 + 0.9 * g2)) * (0.75 + 0.5 * g3);
        diffuseColor.rgb = mix(stone, vec3(0.86, 0.9, 0.97) * (0.9 + 0.14 * g2), k);`)
      .replace('#include <opaque_fragment>', `
        float mist = 0.13 + 0.87 * (1.0 - smoothstep(-25.0, 95.0, vAt.y + (g3 - 0.5) * 40.0)) * 0.95;
        outgoingLight = mix(outgoingLight, haze, clamp(mist, 0.0, 1.0));
        #include <opaque_fragment>`);
  };
  return m;
}

// Bloc de glace anguleux (sérac)
function serac(seed) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 5, 3).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), n = (q) => noise(x * 2.3 + 20 + q * 7 + seed * 3, y * 3.1 + z * 2.7 + 20 + q, seed + q) - 0.5, thin = 1 - 0.42 * y;
    p.setXYZ(i, x * thin + n(1) * 0.42 + y * 0.12 * Math.sin(seed), y * (1.5 + 0.5 * n(2)) - 0.2, z * thin + n(3) * 0.42);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.6 + p.getZ(i) * 0.5, p.getY(i) * 0.6);
  return g;
}

export function chamonix(q, { std, shader, ropeRails }) {
  const { N, X, C, mesh, scatter, spots, deal, many, edge, half, track, def, r, group, movers, LOW } = q, T = THREE, L = track.length;
  const iceDist = (x, z) => { let best = 1e9; const l = def.glacier; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return best; };
  const inIce = (x, z) => iceDist(x, z) < 30;

  // --- Horizon
  const grain = X.rough([70, 70, 70], [225, 225, 225], { freq: 6, seed: 81, relief: 0 }), peaks = new T.Group(), rockFace = summitMaterial(grain, 0xc3d6ea);
  CHAINES.forEach((c, i) => { const m = mesh(wall(c, i), rockFace, { cast: false, receive: false, parent: peaks }); m.frustumCulled = false; });
  { // Antenne de l'aiguille du Midi
    const a = 236.6 * RAD, s = new N.Shape(), x = Math.sin(a) * 519, z = -Math.cos(a) * 519;
    s.tube([V(x, 210, z), V(x, 226, z)], [2.4, 2], 10, { shade: [0.75, 0.72, 0.68] }); s.tube([V(x, 226, z), V(x, 234, z)], [1, 0.9], 8, { shade: [0.95, 0.95, 0.95] }); s.tube([V(x, 234, z), V(x, 246, z)], [0.8, 0.3], 8, { shade: [0.85, 0.3, 0.15] });
    mesh(s.build(), new T.MeshStandardMaterial({ vertexColors: true, fog: false }), { cast: false, receive: false, parent: peaks });
  }
  group.add(peaks);
  movers.push((t, dt, camera) => { peaks.position.set(camera.position.x * 0.5, 0, camera.position.z * 0.5); }); // glisse peu : il paraît loin

  // --- Sol : neige, roche dans les pentes, glacier bleuté à bandes sombres (les ogives de la Mer de Glace)
  const snowT = X.rough([206, 219, 236], [250, 252, 255], { freq: 5, seed: 82, relief: 1.3 }), rockT = X.rough([84, 80, 78], [156, 148, 140], { freq: 6, seed: 83, relief: 3.4 });
  const base = shader(q, { patch: 0, shadeFrom: 400 });
  q.ground(snowT, rockT, (x, z, y, d) => {
    const s = base(x, z, y, d), g = iceDist(x, z) + 9 * (hills(x, z, 18, 31) - 0.5), k = 1 - smooth(17, 27, g), band = 0.5 + 0.5 * Math.sin((z + g * g * 0.03) * 0.42), n = hills(x, z, 13, 33);
    const moraine = smooth(20, 25, g) * (1 - smooth(27, 34, g)) * 0.7 * smooth(8, 12, d), low = 1 - smooth(5, 10, y);
    const c = [0.93, 0.96, 1].map((v, i) => v * (1 - k * [0.5, 0.26, 0.1][i] * (0.45 + 0.55 * band)) * (0.93 + 0.12 * n));
    return { color: c, blend: Math.min(1, Math.max((s.blend - 0.05) * (1 - k) * (0.55 + 0.9 * n), moraine, low * 0.5 * smooth(0.52, 0.66, n) * smooth(9, 14, d))) };
  });
  const snowRoad = X.dirtRoad([202, 216, 235], [246, 250, 255], { stones: 30, stone: [150, 158, 170], seed: 84 }), iceRoad = X.ice([84, 156, 206], [186, 224, 242], { seed: 85, road: true });
  let from = 0;
  for (const [a, b] of [...def.ice, [1, 1]]) { if (a > from) q.road(snowRoad, from, a, 15); if (b > a) q.road(iceRoad, a, b, 15); from = b; }

  // --- Matières communes
  const wood = std(X.planks([92, 62, 40], [156, 112, 72])), barkM = N.solid(X.bark([72, 56, 44], [138, 116, 94])), rope = new T.MeshStandardMaterial({ color: 0xc8b98e, roughness: 1 });
  const snow = std({ map: snowT.map }, { side: T.DoubleSide, emissive: 0x3a4652 }), granite = std(X.stone([148, 142, 136], 86)), iceT = X.ice([54, 128, 190], [168, 216, 240], { seed: 87 });
  const iceM = new T.MeshStandardMaterial({ ...iceT, roughness: 0.28, side: T.DoubleSide, emissive: 0x1c5f94, emissiveIntensity: 0.34, envMapIntensity: 1.6 });
  const cave = iceM.clone(); cave.emissive.set(0x4aa6de); cave.emissiveIntensity = 0.5; cave.emissiveMap = iceT.map; // la lumière traverse la glace
  q.bridge(wood, null, ropeRails(q, barkM, rope, 1.35));
  q.furniture({ wood, cloth: { post: barkM, color: '#1d4f9c' } });

  // --- Crevasses : deux falaises de glace, coiffées d'une lèvre de neige
  const taken = [], reserve = (x, z, rad) => taken.push([x, z, rad]), free = (x, z, m = 0) => !taken.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (c + m) ** 2);
  const seracs = [];
  for (const { a, b } of track.gaps) {
    const mid = (a + b) / 2, c = track.point(mid), h = track.heading(mid), tx = Math.sin(h), tz = Math.cos(h), W = 48, cliff = [], lips = [];
    for (let v = -W; v <= W; v += 8) reserve(c.x - tz * v, c.z + tx * v, 9);
    for (const side of [-1, 1]) {
      const s = side < 0 ? a : b, road = track.point(s).y, rows = [];
      for (let v = -W; v <= W; v += 2) {
        const at = (u) => [c.x + tx * u - tz * v, c.z + tz * u + tx * v], out = side * ((b - a) / 2 + (Math.abs(v) < half + 1 ? 0 : 1.1 * (noise(v * 0.3 + 50, s, 14) - 0.5)));
        const [fx, fz] = at(out), [gx, gz] = at(out + side * 4.4), k = smooth(half + 0.5, half + 5, Math.abs(v)), far = track.terrain(gx, gz) + 0.04, y = (road - 0.03) * (1 - k) + (far + 0.25) * k;
        rows.push({ v, fx, fz, y, gx, gz, far: Math.abs(v) < half + 1 ? track.point(s + side * 4.4).y - 0.06 : far, at, out });
      }
      const grid = (list, fn, n, flip) => { const g = new T.BufferGeometry(), p = [], uv = [], ix = []; rows.forEach((o, i) => { for (let j = 0; j <= n; j++) { p.push(...fn(o, j / n)); uv.push(o.v / (flip ? 9 : 6), (j / n) * (flip ? 0.5 : 3)); if (i < rows.length - 1 && j < n) { const e = i * (n + 1) + j; ix.push(e, e + 1, e + n + 1, e + 1, e + n + 2, e + n + 1); } } }); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); list.push(g); };
      grid(cliff, (o, f) => { const [x, z] = o.at(o.out - side * (f * 1.5 + (f > 0 ? 1.6 * (noise(o.v * 0.35 + 30, f * 5 + s, 15) - 0.5) : 0))); return [x, o.y - f * 18, z]; }, 7);
      grid(lips, (o, f) => [o.fx + (o.gx - o.fx) * f, o.y + (o.far - o.y) * f, o.fz + (o.gz - o.fz) * f], 1, true);
      for (const v of [-1, 1]) for (let i = 0; i < 7; i++) { // séracs dressés de part et d'autre du saut
        const lat = v * (half + 4.2 + i * 4.4 + r() * 2), u = side * ((b - a) / 2 + 2.6 + r() * 5), x = c.x + tx * u - tz * lat, z = c.z + tz * u + tx * lat;
        seracs.push({ x, z, y: track.terrain(x, z) - 0.4, ry: r() * 6, s: 1.7 + r() * 2.2, sy: 1.6 + r() * 3 });
      }
    }
    mesh(mergeGeometries(cliff), iceM); mesh(mergeGeometries(lips), snow);
  }

  // --- Tunnels creusés sous la glace
  const lamp = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }), lamps = [], w = half + 1.1, roof = def.roof;
  const arch = Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (i / 14), x = -Math.cos(a); return [Math.sign(x) * w * Math.abs(x) ** 0.62, 7.5 * Math.sin(a) ** 0.62 - 0.5, i / 3.2]; });
  def.tunnels.map((t) => t.map((f) => f * L)).forEach(([s0, s1], n) => {
    const parts = Math.max(1, Math.round((s1 - s0) / 25));
    for (let i = 0; i < parts; i++) {
      const a = s0 + (i / parts) * (s1 - s0), b = s0 + ((i + 1) / parts) * (s1 - s0), g = ribbon(track, a, b, arch, 6), p = g.attributes.position, m = arch.length, rows = p.count / m;
      for (let j = 0; j < rows; j++) for (let e = 1; e < m - 1; e++) { // parois ondulées, comme fondues ; la route reste dégagée
        const s = a + (j / (rows - 1)) * (b - a), o = track.point(s), v = j * m + e, k = 1 + 0.16 * noise(e * 0.8 + 20, s * 0.22, 16 + n);
        p.setXYZ(v, o.x + (p.getX(v) - o.x) * k, p.getY(v) + (k - 1) * 3, o.z + (p.getZ(v) - o.z) * k);
      }
      g.computeVertexNormals(); mesh(g, cave, { cast: false });
      mesh(ribbon(track, a, b, [[-half - 12, roof - 3.6, 0], [-half - 7, roof - 0.1, 0.9], [-half - 3, roof + 0.7, 1.6], [0, roof + 1.2, 2.4], [half + 3, roof + 0.7, 3.2], [half + 7, roof - 0.1, 3.9], [half + 12, roof - 3.6, 4.8]], 6), snow);
    }
    // Éclairage de couleur, comme dans la grotte de glace du Montenvers
    const hues = [[0.25, 0.85, 1], [0.62, 0.42, 1], [1, 0.42, 0.78], [0.3, 1, 0.75]];
    for (let s = s0 + 3, i = 0; s < s1 - 4; s += 8, i++) for (const k of [-1, 1]) {
      const g = ribbon(track, s, s + 4, [[k * (w - 0.12), 0.35, 0], [k * (w - 0.12), 0.75, 1]], 4), c = hues[Math.floor(i / 2) % 4];
      g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c).flat(), 3)); lamps.push(g);
    }
    // Entrées : une façade de glace percée
    for (const [s, dir] of [[s0, -1], [s1, 1]]) {
      const p = track.point(s), shape = new T.Shape(), W = half + 17;
      shape.moveTo(-W, -3);
      for (let i = 0; i <= 24; i++) { const x = -W + (i / 24) * 2 * W, a = Math.abs(x) / W; shape.lineTo(x, (roof + 2.2) * (1 - a ** 3 * 0.75) + 2.2 * (noise(i * 0.9 + 30, s, 17) - 0.5)); }
      shape.lineTo(W, -3); shape.closePath();
      const hole = new T.Path(); arch.forEach(([x, y], i) => hole[i ? 'lineTo' : 'moveTo'](x, Math.max(-0.5, y))); hole.closePath(); shape.holes.push(hole);
      const g = new T.ExtrudeGeometry(shape, { depth: 2.6, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.5, bevelSegments: 2 }), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
      const m = mesh(g, iceM); m.position.copy(p); m.rotation.y = track.heading(s) + (dir > 0 ? 0 : Math.PI);
      for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const o = track.point(s + dir * (2 + r() * 4), k * (half + 5.5 + i * 3.2)); seracs.push({ x: o.x, z: o.z, y: track.terrain(o.x, o.z) - 0.4, ry: r() * 6, s: 2 + r() * 2, sy: 2 + r() * 2.6 }); }
    }
    for (let s = s0 - 6; s < s1 + 6; s += 6) { const p = track.point(s); reserve(p.x, p.z, 20); }
  });
  mesh(mergeGeometries(lamps), lamp, { cast: false, receive: false });

  // --- Panneaux jaunes de randonnée : le sommet que l'on a en face
  const plate = std(X.planks([80, 54, 36], [130, 94, 62], 88, 3));
  for (const [f, side, name, alt, arrow] of SOMMETS) {
    const art = X.panel(512, 176, (g, bw, h) => {
      g.fillStyle = '#f2c21a'; g.fillRect(0, 0, bw, h); g.strokeStyle = '#2b2620'; g.lineWidth = 10; g.strokeRect(9, 9, bw - 18, h - 18);
      g.fillStyle = '#231d18'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const text = arrow < 0 ? `◄ ${name}` : arrow > 0 ? `${name} ►` : name; taille(g, text, 74, bw - 60); g.fillText(text, bw / 2, 66); taille(g, alt, 48, bw - 80, 400); g.fillText(alt, bw / 2, 130);
    });
    const s = f * L, p = track.point(s, side * (edge + 2.2)), o = new T.Group(); o.position.set(p.x, track.terrain(p.x, p.z), p.z); o.rotation.y = track.heading(s - 8) + Math.PI; group.add(o); reserve(p.x, p.z, 4);
    mesh(C.block(5.5, 1.95, 0.14, 0, 3.1, 0), plate, { parent: o }); const m = mesh(new T.PlaneGeometry(5.3, 1.8), new T.MeshStandardMaterial({ map: art, roughness: 0.7 }), { parent: o, cast: false }); m.position.set(0, 3.1, 0.09);
    for (const x of [-2, 2]) mesh(C.block(0.2, 5, 0.2, x, 1.5, -0.14), barkM, { parent: o });
  }

  // --- Le Montenvers : petit train rouge à crémaillère, gare et refuge
  const line = new T.CatmullRomCurve3([[-236, -96], [-196, -72], [-164, -40], [-150, 0], [-152, 44], [-170, 92], [-206, 128], [-238, 150]].map(([x, z]) => V(x, 0, z))), pts = line.getSpacedPoints(220);
  pts.forEach((p) => { let y = 0; for (const [i, j] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) y = Math.max(y, track.terrain(p.x + i, p.z + j)); p.y = y + 0.35; });
  for (let n = 0; n < 12; n++) for (let i = 1; i < pts.length - 1; i++) pts[i].y = Math.max((pts[i - 1].y + pts[i].y + pts[i + 1].y) / 3, pts[i].y - 0.05);
  const railway = new T.CatmullRomCurve3(pts), sleepers = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; reserve(p.x, p.z, 4.5); return { x: p.x, y: p.y, z: p.z, ry: Math.atan2(b.x - a.x, b.z - a.z) }; });
  const steel = new T.MeshStandardMaterial({ color: 0x6e6a68, metalness: 0.5, roughness: 0.5 }), rails = new N.Shape();
  for (const k of [-0.7, 0, 0.7]) rails.tube(sleepers.map((p) => V(p.x + Math.cos(p.ry) * k, p.y + 0.24, p.z - Math.sin(p.ry) * k)), sleepers.map(() => (k ? 0.08 : 0.12)), 5, { scale: 3 });
  mesh(rails.build(), steel, { cast: false }); scatter(C.block(2.6, 0.24, 0.5, 0, 0, 0, { r: 0 }), wood, sleepers, { cast: false });
  scatter(C.block(4.6, 3, 2.4, 0, -1.62, 0, { r: 0 }), granite, sleepers, { cast: false }); // ballast et murets
  const red = new T.MeshStandardMaterial({ color: 0xc8281f, roughness: 0.4 }), cream = new T.MeshStandardMaterial({ color: 0xf0e8d6, roughness: 0.5 }), glass = new T.MeshStandardMaterial({ color: 0x24323d, roughness: 0.2, metalness: 0.3, envMapIntensity: 2 });
  const boxes = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)));
  const carRed = boxes([C.block(2.5, 1.35, 8.6, 0, 1.25, 0, { r: 0.2 }), C.block(2.5, 0.3, 8.6, 0, 2.95, 0, { r: 0.12 })]), carRoof = C.block(2.6, 0.26, 8.8, 0, 3.2, 0, { r: 0.12 }), carGlass = C.block(2.42, 1.1, 8.4, 0, 2.35, 0, { r: 0.1 });
  const posts = boxes([-4, -2.4, -0.8, 0.8, 2.4, 4].map((z) => C.block(2.54, 1.1, 0.24, 0, 2.35, z, { r: 0 }))), train = [0, 1].map(() => { const g = new T.Group(); group.add(g); mesh(carRed, red, { parent: g }); mesh(carRoof, cream, { parent: g }); mesh(carGlass, glass, { parent: g, cast: false }); mesh(posts, red, { parent: g, cast: false }); return g; }), dir = V();
  const long = railway.getLength();
  movers.push((t) => { const u = 0.5 + 0.42 * Math.sin(t * 0.085); train.forEach((g, i) => { const k = u + (i - 0.5) * 9.1 / long; railway.getPointAt(k, g.position); railway.getTangentAt(k, dir); g.rotation.set(-Math.asin(dir.y), Math.atan2(dir.x, dir.z), 0, 'YXZ'); }); });

  const shutter = X.panel(256, 256, (g, W, H) => { // travée de façade : fenêtre à volets rouges
    g.fillStyle = '#a49c92'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 90; k++) { const c = 130 + r() * 60; g.fillStyle = `rgb(${c},${c * 0.95},${c * 0.9})`; g.beginPath(); g.roundRect(r() * W - 12, r() * H - 8, 26 + r() * 34, 16 + r() * 18, 5); g.fill(); g.strokeStyle = 'rgba(70,64,58,.5)'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = '#e8dfcf'; g.fillRect(84, 66, 88, 126); g.fillStyle = '#27343d'; g.fillRect(92, 74, 72, 110); g.fillStyle = '#efe8da'; g.fillRect(125, 74, 6, 110); g.fillRect(92, 122, 72, 6);
    for (const x of [44, 174]) { g.fillStyle = '#a8261f'; g.fillRect(x, 70, 38, 118); g.fillStyle = 'rgba(60,8,6,.5)'; for (let y = 78; y < 182; y += 10) g.fillRect(x + 5, y, 28, 3); }
  });
  const house = (x, z, ry, [bw, floors, bd]) => { // corps de granit, étage de bois, grand toit enneigé
    const g = new T.Group(), h = floors * 3.4, y = Math.min(...[[0, 0], [bw / 2, bd / 2], [-bw / 2, bd / 2], [bw / 2, -bd / 2], [-bw / 2, -bd / 2]].map(([i, j]) => track.terrain(x + i, z + j))) - 0.3;
    g.position.set(x, y, z); g.rotation.y = ry; group.add(g); reserve(x, z, Math.hypot(bw, bd) / 2 + 2);
    const map = shutter, front = new T.MeshStandardMaterial({ map, roughness: 0.9 });
    mesh(C.block(bw, h + 1.5, bd, 0, h / 2 - 0.2, 0, { r: 0 }), granite, { parent: g });
    for (const s of [-1, 1]) { const f = new T.PlaneGeometry(bw, h), uv = f.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(bw / 3.6), uv.getY(i) * floors); const m = mesh(f, front, { parent: g, cast: false }); m.position.set(0, h / 2 + 0.5, s * (bd / 2 + 0.03)); if (s < 0) m.rotation.y = Math.PI; }
    const top = bd * 0.42, slope = Math.atan2(top, bd / 2), len = Math.hypot(top, bd / 2) + 1.5, gable = new T.Shape([new T.Vector2(-bd / 2, 0), new T.Vector2(bd / 2, 0), new T.Vector2(0, top)]);
    mesh(new T.ExtrudeGeometry(gable, { depth: bw - 0.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-bw / 2 + 0.1, h + 0.5, 0), wood, { parent: g });
    for (const s of [-1, 1]) for (const [dy, t, mat, m] of [[0, 0.25, wood, 0], [0.32, 0.5, snow, 0.35]]) mesh(C.block(bw + 1.8 - m, t, len - m, 0, h + 0.5 + top / 2 + dy, s * (bd / 4 + 0.35), { rx: s * slope, r: 0.12 }), mat, { parent: g });
    for (const s of [-0.3, 0.28]) mesh(C.block(1.1, 2.6, 1.1, bw * s, h + top + 0.6, 0.6), granite, { parent: g });
    return g;
  };
  house(-172, 10, Math.PI / 2, [26, 3, 11]); house(-170, -24, Math.PI / 2 - 0.35, [11, 1, 8]); house(-196, 52, 0.7, [13, 2, 9]); house(-90, 6, -Math.PI / 2, [14, 2, 9]); house(172, -20, -Math.PI / 2, [12, 1, 8]); // la dernière : le refuge
  q.plume(-172, track.terrain(-172, 10) + 17, 12, 1.6, 0xeef2f6); q.plume(172, track.terrain(172, -20) + 9, -18, 1.3, 0xeef2f6);

  // --- Télécabines par grappes de trois, au-dessus de la vallée Blanche
  { const A = V(-196, 66, 196), B = V(196, 96, 60), cable = new N.Shape(), at = (t, k) => A.clone().lerp(B, t).add(V(0, -34 * t * (1 - t) * 1.6, k * 2.2));
    for (const k of [-1, 1]) cable.tube(Array.from({ length: 25 }, (_, i) => at(i / 24, k)), Array(25).fill(0.09), 5);
    mesh(cable.build(), steel, { cast: false });
    const cabin = boxes([C.block(1.9, 0.9, 1.9, 0, -3.3, 0, { r: 0.3 }), C.block(1.9, 0.3, 1.9, 0, -1.7, 0, { r: 0.14 })]), hanger = C.block(0.1, 1.8, 0.1, 0, -0.8, 0, { r: 0 }), pane = C.block(1.8, 1.3, 1.8, 0, -2.4, 0, { r: 0.2 }), blue = new T.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 });
    for (let i = 0; i < 12; i++) { const g = new T.Group(), k = i < 6 ? 1 : -1, off = Math.floor((i % 6) / 3) * 0.5 + (i % 3) * 0.011 + (k < 0 ? 0.25 : 0); group.add(g); mesh(cabin, i % 3 === 1 ? red : blue, { parent: g, cast: false }); mesh(hanger, steel, { parent: g, cast: false }); mesh(pane, glass, { parent: g, cast: false }); movers.push((t) => { const u = (off + t * 0.012) % 1; g.position.copy(at(k > 0 ? u : 1 - u, k)); }); }
  }

  // --- Seracs sur le glacier, rochers de granit, sapins enneigés
  const ok = (x, z) => free(x, z, 2);
  for (const p of spots(110 * many, edge + 5, 80, { gap: 6, ok: (x, z) => ok(x, z) && iceDist(x, z) < 22 })) seracs.push({ ...p, y: p.y - 0.4, s: 1.4 + r() * 2.4, sy: 1 + r() * 3 });
  deal(seracs, 2).forEach((list, i) => scatter(serac(i + 1), iceM, list));
  const rockM = N.solid(X.rough([96, 90, 88], [170, 160, 150], { freq: 5, seed: 89 }));
  deal(spots(190 * many, edge + 1, 85, { s: [0.5, 2.6], sink: 0.3, gap: 3, ok: (x, z) => ok(x, z) && iceDist(x, z) > 20 }), 3).forEach((list, i) => scatter(N.rock(i + 31, { moss: 0, detail: 3 }), rockM, list));
  const capped = N.solid(snowT);
  deal(spots(60 * many, edge + 3, 90, { s: [2.4, 5], sink: 0.8, gap: 13, ok: (x, z) => free(x, z, 7) && iceDist(x, z) > 27 }), 2).forEach((list, i) => { const g = N.rock(i + 41, { moss: 0, detail: 3 }); scatter(g, rockM, list); scatter(g, capped, list.map((p) => ({ ...p, y: p.y + p.s * 0.2, s: p.s * 0.93, sy: p.s * 0.86 })), { cast: false }); });
  const lower = (x, z, y) => ok(x, z) && !inIce(x, z) && y < 19 - 5 * hills(x, z, 40, 35); // la limite des arbres
  for (const [n, color, white] of [[230, [62, 96, 62], 1], [170, [56, 90, 58], 0.45]]) {
    const leaf = N.foliage(X.fir(color, 90 + n, white), { sway: 0.012, cut: 0.35 });
    deal(spots(n * many, edge + 2.6, 95, { gap: 4.4, s: [0.6, 1.35], ok: lower }), 2).forEach((list, i) => { const t = N.firTree(n + i, { h: 11 + i * 3, spread: 2.7 + i * 0.4 }); scatter(t.wood, barkM, list); scatter(t.leaves, leaf, list, { tint: 0.2 }); });
  }

  // --- Marmottes, qui regardent passer la course
  { const s = new N.Shape(), fur = [0.52, 0.38, 0.25], pale = [0.78, 0.64, 0.44], dark = [0.16, 0.12, 0.1];
    s.tube([V(0, 0, 0), V(0, 0.3, 0.02), V(0, 0.75, 0.02), V(0, 1.05, 0.05), V(0, 1.2, 0.08)], [0.3, 0.46, 0.38, 0.26, 0.2], 14, { shade: fur, caps: true });
    s.tube([V(0, 0.2, 0.2), V(0, 0.5, 0.3), V(0, 0.9, 0.2)], [0.2, 0.26, 0.16], 12, { shade: pale, caps: true });
    s.tube([V(0, 1.28, -0.18), V(0, 1.32, 0), V(0, 1.3, 0.22), V(0, 1.24, 0.42)], [0.14, 0.27, 0.23, 0.1], 14, { shade: fur, caps: true }); s.tube([V(0, 1.27, 0.4), V(0, 1.27, 0.48)], [0.08, 0.05], 8, { shade: dark, caps: true });
    for (const x of [-1, 1]) { s.tube([V(x * 0.17, 1.42, 0.2), V(x * 0.2, 1.43, 0.24)], [0.05, 0.03], 8, { shade: dark, caps: true }); s.tube([V(x * 0.17, 1.5, -0.04), V(x * 0.2, 1.6, -0.05)], [0.09, 0.05], 8, { shade: fur, caps: true }); s.tube([V(x * 0.3, 0.9, 0.08), V(x * 0.28, 0.72, 0.3), V(x * 0.12, 0.72, 0.4)], [0.1, 0.09, 0.06], 8, { shade: fur, caps: true }); s.tube([V(x * 0.22, 0.05, 0), V(x * 0.24, 0.05, 0.42)], [0.13, 0.1], 8, { shade: dark, caps: true }); }
    s.tube([V(0, 0.15, -0.3), V(0, 0.12, -0.7), V(0, 0.2, -0.95)], [0.13, 0.13, 0.05], 8, { shade: dark, caps: true });
    const list = [];
    for (const f of [0.045, 0.08, 0.125, 0.35, 0.5, 0.53, 0.65, 0.79, 0.86, 0.95]) for (let i = 0; i < 2; i++) { const at = f * L + i * 1.6, side = f * 100 % 2 > 1 ? 1 : -1, p = track.point(at, side * (edge + 1.1 + i * 0.5)), q0 = track.point(at - 10); list.push({ x: p.x, y: track.terrain(p.x, p.z) - 0.05, z: p.z, ry: Math.atan2(q0.x - p.x, q0.z - p.z), s: 1.15 - i * 0.3 }); }
    scatter(s.build(), N.solid(X.fur()), list);
  }
}

// [position sur la boucle, côté, nom, altitude, flèche : -1 à gauche, 1 à droite, 0 en face]
const SOMMETS = [
  [0.036, 1, 'Mont Blanc', '4 806 m', 1], [0.135, -1, 'Grandes Jorasses', '4 208 m', -1], [0.325, 1, 'Les Droites', '4 000 m', 0], [0.345, -1, 'Aiguille Verte', '4 121 m', 0], [0.405, 1, 'Les Drus', '3 754 m', 1], [0.485, 1, 'Les Drus', '3 754 m', 1],
  [0.64, 1, 'Mont Blanc', '4 806 m', 0], [0.745, 1, 'Aiguille du Midi', '3 842 m', 0], [0.775, 1, 'Grépon et Charmoz', '3 482 m', 0], [0.9, -1, 'Aiguilles Rouges', '2 965 m', 1], [0.985, -1, 'Dent du Géant', '4 013 m', -1],
];
