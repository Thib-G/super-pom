// Construit le monde d'un circuit : ciel, lumière, terrain, route, plantes, bâtiments.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { taille } from './polices.js';
import * as N from './nature.js';
import * as X from './textures.js';
import * as C from './ville.js';
import { chamonix } from './montagne.js';
import { abbaye } from './abbaye.js';
import { supermarche } from './supermarche.js';
import { dystopie } from './dystopie.js';
import { TRACES, toLine } from './traces.js';
import { createTrack, ribbon, smooth, terrainGeometry } from './track.js';

const { LOW, rng } = X;
const up = new THREE.Vector3(0, 1, 0);

const AMBIANCE = {
  jungle: { top: 0x2f86d6, horizon: 0xd3ecd9, fog: 0xbfe0cc, near: 70, far: 300, sun: 0xfff0cf, power: 3, dir: [50, 80, -35], sky: 0xdff2ff, ground: 0x6d8a45, ambient: 1.5, clouds: 0.5 },
  foret: { top: 0x5b93c9, horizon: 0xffe3b8, fog: 0xecd6b2, near: 55, far: 270, sun: 0xffdca0, power: 3.3, dir: [-60, 52, 45], sky: 0xffeed8, ground: 0x7a5f3c, ambient: 1.35, clouds: 0.45 },
  charleroi: { top: 0x6d86a3, horizon: 0xffd0a0, fog: 0xd9c0a8, near: 110, far: 390, sun: 0xffcf98, power: 3, dir: [65, 46, 50], sky: 0xeae6ee, ground: 0x71655c, ambient: 1.45, clouds: 0.72 },
  chamonix: { top: 0x1c5cb4, horizon: 0xc4dcf2, fog: 0xcfdfee, near: 170, far: 640, view: 1300, sun: 0xffe9c8, power: 2.7, dir: [-70, 56, -34], sky: 0xdfecff, ground: 0x9fb2c8, ambient: 1.15, clouds: 0.3 },
  abbaye: { top: 0x4a8fd0, horizon: 0xffe9c4, fog: 0xe6dfc0, near: 95, far: 360, sun: 0xffe2ac, power: 3.2, dir: [-48, 58, 56], sky: 0xf4f0ea, ground: 0x8a7f52, ambient: 1.35, clouds: 0.45 },
  supermarche: { top: 0x3f8fd8, horizon: 0xe6f1f6, fog: 0xe4ecee, near: 130, far: 430, sun: 0xfff3dc, power: 2.3, dir: [-34, 78, 46], sky: 0xffffff, ground: 0xa9a294, ambient: 1.6, clouds: 0.45 },
  dystopie: { top: 0x38444e, horizon: 0xc9a77c, fog: 0x9f9785, near: 70, far: 330, sun: 0xffcf98, power: 2.1, dir: [58, 44, 52], sky: 0xdfe4e6, ground: 0x6d675c, ambient: 1.5, clouds: 0.55 },
};

function createSky(a) {
  const color = (c) => new THREE.Color(c);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: color(a.top) }, horizon: { value: color(a.horizon) }, fogC: { value: color(a.fog) }, sun: { value: new THREE.Vector3(...a.dir).normalize() }, sunC: { value: color(a.sun) }, cover: { value: a.clouds }, time: N.wind },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `
      varying vec3 d; uniform vec3 top, horizon, fogC, sun, sunC; uniform float cover, time;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
      void main(){
        vec3 v = normalize(d); float h = max(v.y, 0.0);
        vec3 c = mix(horizon, top, pow(smoothstep(0.0, 0.62, h), 0.75));
        float s = max(dot(v, sun), 0.0);
        c += sunC * (0.32 * pow(s, 14.0) + 1.4 * smoothstep(0.9988, 0.9994, s));
        if (v.y > 0.015) {
          vec2 q = v.xz / (v.y + 0.12) * 1.15 + time * 0.006;
          float n = fbm(q), lit = fbm(q + sun.xz * 0.16);
          float k = smoothstep(1.0 - cover, 1.28 - cover, n + 0.12) * smoothstep(0.015, 0.2, v.y);
          vec3 cloud = mix(vec3(1.0), top * 0.75 + 0.28, clamp((n - 0.35) * 1.3 + (lit - n) * 2.5, 0.0, 0.75)) * mix(vec3(1.0), sunC, 0.35);
          c = mix(c, cloud, k * 0.9);
        }
        c = mix(fogC, c, smoothstep(-0.01, 0.13, v.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// Deux textures de sol mélangées selon l'attribut blend, chacune relue à deux échelles pour casser la répétition
function groundMaterial(a, b) {
  const m = new THREE.MeshStandardMaterial({ map: a.map, normalMap: a.normalMap, vertexColors: true, roughness: 1 });
  m.mapB = b.map; // rangée ici pour être libérée avec le reste
  m.onBeforeCompile = (s) => {
    s.uniforms.mapB = { value: b.map };
    s.vertexShader = `attribute float blend; varying float vBlend;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlend = blend;');
    s.fragmentShader = `uniform sampler2D mapB; varying float vBlend;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
      vec3 ga = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv * 0.27 + 0.4).rgb, 0.45);
      vec3 gb = mix(texture2D(mapB, vMapUv * 0.9).rgb, texture2D(mapB, vMapUv * 0.23 + 0.2).rgb, 0.45);
      float wide = texture2D(map, vMapUv * 0.045).g * 2.0;
      float gk = smoothstep(0.36, 0.64, vBlend + (ga.g - gb.r) * 0.35);
      diffuseColor.rgb *= mix(ga, gb, gk) * (0.72 + 0.36 * wide);`);
  };
  return m;
}

export function createWorld(id, scene, renderer) {
  const def = TRACES[id], track = createTrack(def), amb = { ...AMBIANCE[id] }, group = new THREE.Group(), r = rng(id.length * 31);
  const { half } = track, spin = [], movers = [], smoke = [];
  if (LOW) { amb.near *= 0.7; amb.far *= 0.66; }
  scene.add(group);
  scene.fog = new THREE.Fog(amb.fog, amb.near, amb.far);

  const sky = createSky(amb);
  sky.scale.setScalar(500);
  // Reflets et lumière d'ambiance tirés du ciel
  const pm = new THREE.PMREMGenerator(renderer), skyScene = new THREE.Scene();
  skyScene.add(sky);
  const env = pm.fromScene(skyScene, 0, 1, 1000);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.35;
  pm.dispose();
  group.add(sky);
  const hemi = new THREE.HemisphereLight(amb.sky, amb.ground, amb.ambient);
  group.add(hemi);
  let shade = 0;
  const sun = new THREE.DirectionalLight(amb.sun, amb.power), sunDir = new THREE.Vector3(...amb.dir).normalize(), reach = LOW ? 34 : 46;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LOW ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 220 });
  sun.shadow.normalBias = 0.06;
  sun.shadow.bias = -0.0004;
  group.add(sun, sun.target);

  // --- Outils de placement
  const mesh = (geo, mat, { cast = true, receive = true, parent = group } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast; m.receiveShadow = receive;
    parent.add(m);
    return m;
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  // Copies d'une forme, groupées par zones pour ne dessiner que ce qui est visible
  function scatter(geo, mat, spots, { cast = true, receive = true, tint = 0 } = {}) {
    const cells = new Map(), cell = LOW ? 100 : 75;
    for (const p of spots) { const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`; cells.has(k) ? cells.get(k).push(p) : cells.set(k, [p]); }
    const c = new THREE.Color();
    for (const list of cells.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => {
        const s = p.s ?? 1;
        im.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), new THREE.Vector3(s, p.sy ?? s, s)));
        if (tint) { const k = 1 - tint * r(); im.setColorAt(i, c.setRGB(k * (1 - tint * 0.4 * r()), k, k * (1 - tint * 0.5 * r()))); }
      });
      im.castShadow = cast; im.receiveShadow = receive;
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  // Points au hasard entre dMin et dMax mètres du milieu de la route
  function spots(count, dMin, dMax, { gap = 0, s = [0.8, 1.25], sink = 0, ok = () => true } = {}) {
    const out = [], { box } = track;
    for (let tries = 0; out.length < count && tries < count * 40; tries++) {
      const x = box.x0 + 6 + r() * (box.x1 - box.x0 - 12), z = box.z0 + 6 + r() * (box.z1 - box.z0 - 12), d = track.distance(x, z);
      if (d < dMin || d > dMax || r() < (d - dMin) / (dMax - dMin) * 0.55) continue; // plus dense près de la route
      const y = track.terrain(x, z);
      if (y < def.water + 0.25 || !ok(x, z, y, d)) continue;
      if (gap && out.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < gap * gap)) continue;
      out.push({ x, y: y - sink, z, ry: r() * 6.28, s: s[0] + r() * (s[1] - s[0]) });
    }
    return out;
  }
  const deal = (list, n) => Array.from({ length: n }, (_, k) => list.filter((_, i) => i % n === k));
  const many = LOW ? 0.55 : 1, edge = half + def.margin;
  // Pose un objet au bord : s en fraction de tour, lat signé, face à la route
  const beside = (f, lat, turn = 0) => {
    const s = f * track.length, p = track.point(s, lat);
    p.y = track.terrain(p.x, p.z);
    return { x: p.x, y: p.y, z: p.z, ry: track.heading(s) + (lat > 0 ? Math.PI / 2 : -Math.PI / 2) + turn, s: 1, f };
  };

  // --- Sol et route
  function ground(a, b, shade) { mesh(terrainGeometry(track, shade), groundMaterial(a, b), { cast: false }); }
  function road(tex, f0 = 0, f1 = 1, tile = 15, tint = null) {
    const m = new THREE.MeshStandardMaterial({ ...tex, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    if (tint) m.color.setRGB(...tint);
    const w = half + 1, profile = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; profile.push([(u - 0.5) * 2 * w, i === 0 || i === 8 ? -0.22 : 0.02, u]); }
    // La route s'interrompt sur les ponts, qui ont leur propre plancher
    let from = f0;
    for (const [a, b] of [...[...track.bridges, ...track.gaps.map((g) => [g.a / track.length, g.b / track.length])].sort((p, q) => p[0] - q[0]).filter(([a, b]) => a < f1 && b > f0), [f1, f1]]) {
      if (a > from) mesh(ribbon(track, from * track.length, a * track.length, profile, tile), m, { cast: false }).renderOrder = 1;
      from = Math.max(from, b);
    }
  }
  function bridge(deck, side, rails) {
    for (const [a, b] of track.bridges) {
      const s0 = a * track.length - 2, s1 = b * track.length + 2, w = half;
      mesh(ribbon(track, s0, s1, [[-w, -0.7, 0], [-w, 0.05, 0.02], [-w / 2, 0.06, 0.25], [0, 0.06, 0.5], [w / 2, 0.06, 0.75], [w, 0.05, 0.98], [w, -0.7, 1]], 7), deck).renderOrder = 2;
      mesh(ribbon(track, s0, s1, [[w, -0.7, 1], [-w, -0.7, 0]], 7), deck);
      rails(s0, s1, w - 0.3, side);
    }
  }
  const water = (color, opacity = 0.86) => {
    const n = X.waterNormals();
    n.repeat.set(60, 60);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.1, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), transparent: true, opacity, envMapIntensity: 2.4 });
    const { box } = track, sx = box.x1 - box.x0, sz = box.z1 - box.z0, cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
    const geo = def.river ? new THREE.BufferGeometry() : new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2);
    if (def.river) { // un ruban le long de la rivière : un plan entier inonderait les tunnels
      const pos = [], uv = [], index = [], line = def.river;
      line.forEach(([x, z], i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d * 16, nz = (b[0] - a[0]) / d * 16;
        for (const k of [1, -1]) { const u = x + nx * k - cx, v = z + nz * k - cz; pos.push(u, 0, v); uv.push(u / sx, v / sz); }
        if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
      });
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index); geo.computeVertexNormals();
    }
    const w = mesh(geo, m, { cast: false });
    w.position.set(cx, def.water, cz);
    movers.push((t) => n.offset.set(t * 0.12, t * 0.05));
  };

  // Tremplins, accélérateurs, arrivée et flèches : communs à tous les circuits
  function furniture({ wood, cloth }) {
    for (const p of track.ramps) {
      const w = p.w / 2, a = p.lat - w, b = p.lat + w, lift = (t) => p.h * t * (0.35 + 0.65 * t);
      mesh(ribbon(track, p.s, p.s + p.len, [[a, 0.04, 0], [(a + b) / 2, 0.05, 0.5], [b, 0.04, 1]], 4, lift), wood).renderOrder = 2;
      const wall = new N.Shape(), v = new THREE.Vector3(), at = (t, lat, y) => { track.point(p.s + t * p.len, lat, v); return v.clone().setY(v.y + y); };
      for (const lat of [a, b]) for (let i = 0; i < 8; i++) {
        const t = i / 8, t2 = (i + 1) / 8, q = [at(t, lat, -0.1), at(t2, lat, -0.1), at(t2, lat, lift(t2)), at(t, lat, lift(t))], n = new THREE.Vector3(0, 0, 1);
        const k = q.map((c, j) => wall.vert(c, n, (j === 1 || j === 2 ? t2 : t) * 3, j > 1 ? 0.4 : 0));
        wall.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      }
      const q = [at(1, a, -0.2), at(1, b, -0.2), at(1, b, p.h), at(1, a, p.h)], k = q.map((c, j) => wall.vert(c, up, j === 1 || j === 2 ? 1 : 0, j > 1 ? 0.3 : 0));
      wall.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
      const back = wood.clone(); back.side = THREE.DoubleSide; back.color.multiplyScalar(0.6);
      const g = wall.build(); g.computeVertexNormals();
      mesh(g, back);
    }
    const arrows = X.panel(128, 256, (g, w, h) => {
      g.fillStyle = 'rgba(20,14,40,.55)'; g.fillRect(6, 0, w - 12, h);
      g.lineWidth = 20; g.lineJoin = 'round';
      for (let i = 0; i < 2; i++) { const y = 34 + i * 128; g.strokeStyle = i ? '#ffd21f' : '#ff8a1f'; g.beginPath(); g.moveTo(26, y + 52); g.lineTo(w / 2, y); g.lineTo(w - 26, y + 52); g.stroke(); }
    });
    const glow = new THREE.MeshBasicMaterial({ map: arrows, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    movers.push((t) => { arrows.offset.y = -(t * 1.6) % 1; });
    for (const p of def.pads) mesh(ribbon(track, p.at * track.length, p.at * track.length + 6, [[p.lat - 1.7, 0.09, 0], [p.lat + 1.7, 0.09, 1]], 6), glow, { cast: false, receive: false }).renderOrder = 3;

    const checks = X.panel(256, 64, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#f4f0e6' : '#1d1a1a'; g.fillRect(x * w / 16, y * h / 4, w / 16, h / 4); } });
    mesh(ribbon(track, 0, 3, [[-half, 0.07, 0], [0, 0.07, 0.5], [half, 0.07, 1]], 3), new THREE.MeshStandardMaterial({ map: checks, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }), { cast: false }).renderOrder = 3;
    // Portique d'arrivée : deux mâts et une banderole gonflée par le vent
    const gate = new THREE.Group(), p0 = track.point(1.5), w = half + 1.2;
    gate.position.copy(p0); gate.rotation.y = track.heading(0);
    const posts = new N.Shape();
    for (const s of [-1, 1]) posts.tube([new THREE.Vector3(s * w, -1.5, 0), new THREE.Vector3(s * w * 1.01, 3, 0.1), new THREE.Vector3(s * w * 0.99, 7.6, 0)], [0.38, 0.32, 0.28], 12, { caps: true });
    posts.tube([-1, -0.5, 0, 0.5, 1].map((x) => new THREE.Vector3(x * w * 1.05, 7.1 - 0.25 * (1 - x * x), 0)), [0.2, 0.2, 0.2, 0.2, 0.2], 10, { caps: true });
    mesh(posts.build(), cloth.post, { parent: gate });
    const label = X.panel(1024, 192, (g, bw, h) => {
      g.fillStyle = cloth.color; g.fillRect(0, 0, bw, h);
      for (let x = 0; x < 64; x++) for (const y of [0, 1, 10, 11]) if ((x + y) % 2) { g.fillStyle = '#f7f1e2'; g.fillRect(x * 16, y * 16, 16, 16); }
      g.fillStyle = '#ffe14d'; g.strokeStyle = '#2b1a0e'; g.lineWidth = 14; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; const text = `★ ${def.name.toUpperCase()} ★`; taille(g, text, 112, bw - 90); g.strokeText(text, bw / 2, h / 2 + 6); g.fillText(text, bw / 2, h / 2 + 6);
    });
    const flag = new THREE.PlaneGeometry(w * 1.9, 2.3, 24, 4).rotateY(Math.PI).translate(0, 5.75, 0), fp = flag.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setXYZ(i, fp.getX(i), fp.getY(i) - 0.25 * (1 - (fp.getX(i) / w) ** 2), 0.16 * Math.sin(fp.getX(i) * 1.4) + 0.12);
    flag.computeVertexNormals();
    mesh(flag, new THREE.MeshStandardMaterial({ map: label, roughness: 0.9 }), { parent: gate });
    const verso = flag.clone(), fu = verso.attributes.uv; // le texte se lit aussi de derrière : le replay la filme des deux côtés
    for (let i = 0; i < fu.count; i++) fu.setX(i, 1 - fu.getX(i));
    mesh(verso, new THREE.MeshStandardMaterial({ map: label, side: THREE.BackSide, roughness: 0.9 }), { parent: gate, cast: false });
    group.add(gate);

    // Flèches à l'extérieur des virages serrés
    const sign = (dir) => X.panel(256, 128, (g, sw, h) => {
      g.fillStyle = '#c8322b'; g.fillRect(0, 0, sw, h); g.strokeStyle = '#fff'; g.lineWidth = 22; g.lineJoin = 'miter';
      for (const x of [50, 122, 194]) { g.beginPath(); g.moveTo(x - dir * 20, 22); g.lineTo(x + dir * 20, 64); g.lineTo(x - dir * 20, 106); g.stroke(); }
    });
    // Le panneau est vu de face, donc sa droite est la gauche du monde
    const mats = { 1: new THREE.MeshStandardMaterial({ map: sign(1), roughness: 0.7 }), [-1]: new THREE.MeshStandardMaterial({ map: sign(-1), roughness: 0.7 }) };
    const board = new THREE.PlaneGeometry(3.2, 1.6), legs = new N.Shape();
    for (const x of [-1.1, 1.1]) legs.tube([new THREE.Vector3(x, -1.4, -0.08), new THREE.Vector3(x, 1.3, -0.08)], [0.09, 0.08], 8, { caps: true });
    const legGeo = legs.build();
    let last = -99;
    for (let i = 0; i < track.n; i++) {
      const k = track.K[i], s = i * track.step;
      if (Math.abs(k) < 1 / 30 || s - last < 11) continue;
      last = s;
      const high = track.bridgeAt(s) || track.cutAt(s); // sur un pont ou entre deux murs : sur la glissière
      const lat = -Math.sign(k) * (high ? half + 0.55 : edge + 0.9), p = track.point(s, lat), o = new THREE.Group();
      o.position.set(p.x, high ? p.y + 2 : track.terrain(p.x, p.z) + 1.4, p.z);
      // Tourné vers les karts qui arrivent, un peu vers l'intérieur
      o.rotation.y = track.heading(s - 6) + Math.PI;
      mesh(board, mats[Math.sign(k)], { parent: o });
      mesh(legGeo, cloth.post, { parent: o });
      group.add(o);
    }
  }

  // Fumée : quelques bouffées qui montent et se dissipent
  function plume(x, y, z, size = 3, color = 0xd8d2cc) {
    const tex = plume.tex ??= X.puff();
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color }));
      group.add(s);
      smoke.push({ s, x, y, z, size, k: i / 7 });
    }
  }
  const quality = { N, X, C, THREE, track, def, r, mesh, scatter, spots, deal, many, edge, half, beside, ground, road, bridge, water, furniture, plume, spin, movers, group, LOW };
  DECOR[id](quality);

  let time = 0;
  return {
    id, track, group, sunDir, far: amb.view ?? amb.far + 10, // au-delà, tout est dans la brume
    update(dt, focus, camera) {
      time += dt;
      N.wind.value = time;
      for (const f of movers) f(time, dt, camera);
      for (const w of spin) w.rotation.z += dt * 0.9;
      for (const q of smoke) {
        const k = (q.k + time * 0.045) % 1;
        q.s.position.set(q.x + k * k * 16, q.y + k * 17, q.z + k * 5);
        q.s.scale.setScalar(q.size * (0.6 + 3 * k));
        q.s.material.opacity = 0.7 * Math.min(1, k * 6) * (1 - k);
      }
      if (track.tunnels.length) { // il fait plus sombre sous la ville
        shade += ((track.tunnelAt(track.project(focus.x, focus.z).s) ? 1 : 0) - shade) * (1 - Math.exp(-5 * dt));
        hemi.intensity = amb.ambient * (1 - (track.clear ? 0.15 : 0.5) * shade);
        scene.environmentIntensity = 0.35 * (1 - (track.clear ? 0 : 0.6) * shade);
      }
      // L'ombre suit le joueur, calée sur sa grille pour ne pas scintiller
      const texel = (reach * 2) / sun.shadow.mapSize.x * 4;
      sun.target.position.set(Math.round(focus.x / texel) * texel, Math.round(focus.y), Math.round(focus.z / texel) * texel);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 110);
      sky.position.copy(camera.position);
    },
    dispose() {
      scene.remove(group);
      plume.tex = null;
      group.traverse((o) => {
        o.geometry?.dispose();
        if (o.isInstancedMesh) o.dispose();
        for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
      });
      sun.dispose();
      env.dispose();
    },
  };
}

const std = (tex, o = {}) => new THREE.MeshStandardMaterial({ ...tex, roughness: 0.92, ...o });
// Mélange du sol et teinte : a = herbe, b = terre selon la pente, l'eau et la route
const shader = ({ track, def }, { bank = 2.2, patch = 0.35, tint = [1, 1, 1], shadeFrom = 14 }) => (x, z, y, d) => {
  const e = 2, slope = Math.hypot(track.terrain(x + e, z) - track.terrain(x - e, z), track.terrain(x, z + e) - track.terrain(x, z - e)) / (2 * e);
  const n = X.hills(x, z, 16, 20);
  const wet = 1 - smooth(def.water, def.water + bank, y);
  const under = 1 - 0.32 * smooth(shadeFrom, shadeFrom + 12, d) + 0.16 * (n - 0.5); // sous-bois plus sombre
  return { blend: Math.max(wet, smooth(0.5, 1, slope), patch * smooth(0.45, 0.7, n) * 1.6), color: tint.map((t) => t * under * (1 - 0.35 * (1 - smooth(def.water - 1, def.water + 0.6, y)))) };
};
function ropeRails({ mesh, track, N, THREE: T }, postMat, ropeMat, tall = 1.25) {
  return (s0, s1, w) => {
    const posts = new N.Shape(), ropes = new N.Shape(), v = (s, lat, y) => { const p = track.point(s, lat); return new T.Vector3(p.x, p.y + y, p.z); };
    const n = Math.round((s1 - s0) / 4);
    for (const lat of [-w, w]) {
      const line = [[], []];
      for (let i = 0; i <= n; i++) {
        const s = s0 + (i / n) * (s1 - s0);
        posts.tube([v(s, lat, -5.5), v(s, lat, tall * 0.5), v(s, lat, tall + 0.15)], [0.2, 0.17, 0.15], 8, { caps: true });
        for (const k of [0, 1]) { line[k].push(v(s, lat, tall * (k ? 0.5 : 0.95))); if (i < n) line[k].push(v(s + (s1 - s0) / n / 2, lat, tall * (k ? 0.5 : 0.95) - 0.2)); }
      }
      for (const l of line) ropes.tube(l, l.map(() => 0.06), 6, { scale: 0.5 });
    }
    mesh(posts.build(), postMat); mesh(ropes.build(), ropeMat);
  };
}

const DECOR = {
  chamonix: (q) => chamonix(q, { std, shader, ropeRails }),
  abbaye: (q) => abbaye(q, { std, shader }),
  supermarche: (q) => supermarche(q, { std }),
  dystopie: (q) => dystopie(q, { std }),
  jungle(q) {
    const { N, X, mesh, scatter, spots, deal, many, edge, half, THREE: T } = q;
    const earth = X.rough([92, 62, 38], [150, 106, 66], { freq: 7, seed: 12 }), green = X.grass([44, 82, 26], [128, 168, 62], 3);
    q.ground(green, earth, shader(q, { tint: [0.95, 1, 0.9] }));
    q.road(X.dirtRoad([126, 82, 48], [184, 134, 84], { leaves: [[92, 122, 40], [150, 128, 52]], seed: 13 }));
    q.water(0x2f7f78);
    const barkT = X.bark([70, 52, 38], [140, 112, 84]), barkM = N.solid(barkT), palmM = N.solid(X.bark([98, 78, 56], [170, 146, 112], 6));
    const plank = std(X.planks([104, 72, 44], [164, 122, 78]));
    q.bridge(plank, null, ropeRails(q, barkM, new T.MeshStandardMaterial({ color: 0xb59a68, roughness: 1 })));
    q.furniture({ wood: plank, cloth: { post: barkM, color: '#1f7a45' } });

    const canopy = N.foliage(X.leafCluster([[54, 116, 38], [84, 146, 48], [40, 92, 40]], { seed: 61, len: 62, wide: 0.3 })), big = deal(spots(300 * many, edge + 4.5, 85, { gap: 5.5, s: [0.8, 1.35] }), 3);
    big.forEach((list, i) => {
      const t = N.broadTree(70 + i, { h: 15 + i * 1.5, radius: 0.85, spread: 5.4, blobs: 6, cards: 30, size: 3.9, roots: 1.1, vines: 2, bare: 0.7 });
      scatter(t.wood, barkM, list); scatter(t.leaves, canopy, list, { tint: 0.3 });
    });
    const palmLeaf = N.foliage(X.frond([88, 146, 48], { seed: 62 }), { sway: 0.025 });
    deal(spots(300 * many, edge + 1.6, 55, { gap: 3.6, s: [0.8, 1.25] }), 3).forEach((list, i) => {
      const t = N.palm(80 + i, { h: 7 + i * 1.6, bend: 1.5 + i });
      scatter(t.wood, palmM, list); scatter(t.leaves, palmLeaf, list, { tint: 0.25 });
    });
    const banana = N.foliage(X.bananaLeaf([104, 168, 52]), { sway: 0.04 });
    deal(spots(420 * many, edge + 0.9, 36, { gap: 2.2, s: [0.8, 1.3] }), 2).forEach((list, i) => scatter(N.rosette(90 + i, { count: 8, len: 3, wide: 0.55, rise: 1.25, droop: 1.1 }), banana, list, { tint: 0.25 }));
    const fern = N.foliage(X.frond([72, 138, 46], { seed: 63, pairs: 34, wide: 0.05 }), { sway: 0.05 });
    deal(spots(900 * many, half + 1.6, 38, { s: [0.7, 1.35] }), 3).forEach((list, i) => scatter(N.rosette(100 + i, { count: 9, len: 1.35, wide: 0.32 }), fern, list, { cast: false, tint: 0.3 }));
    const shrub = N.foliage(X.leafCluster([[60, 130, 44], [104, 160, 56], [150, 60, 74]], { seed: 64, len: 48 }));
    deal(spots(420 * many, edge + 0.8, 60, { gap: 2, s: [0.7, 1.4] }).concat(spots(420 * many, edge + 3, edge + 11, { gap: 1.7, s: [1, 1.9] })), 3).forEach((list, i) => scatter(N.bush(110 + i, { radius: 1.25 }), shrub, list, { tint: 0.3 }));
    const blades = N.foliage(X.tuft([[86, 142, 46], [120, 168, 62]], { seed: 65 }), { sway: 0.16 }), flowers = N.foliage(X.tuft([[86, 142, 46]], { seed: 66, blades: 30, flowers: [[255, 92, 120], [255, 170, 60], [236, 110, 220]] }), { sway: 0.16 });
    scatter(N.grassTuft(1.1, 0.75), blades, spots(9000 * many, half + 0.7, 32, { s: [0.6, 1.3] }), { cast: false, tint: 0.35 });
    scatter(N.grassTuft(1.1, 1), flowers, spots(420 * many, half + 1.4, 26, { s: [0.7, 1.1] }), { cast: false });
    const rockM = N.solid(X.rough([92, 92, 86], [160, 156, 144], { freq: 5, seed: 67 }));
    deal(spots(150, edge + 0.7, 60, { s: [0.5, 2.1], sink: 0.25 }), 3).forEach((list, i) => scatter(N.rock(i + 1, { moss: 0.8 }), rockM, list));
  },

  foret(q) {
    const { N, X, mesh, scatter, spots, deal, many, edge, half, THREE: T } = q;
    const autumn = [[186, 104, 38], [204, 142, 52], [150, 74, 34], [120, 92, 50]];
    q.ground(X.litter([82, 62, 42], autumn, 14), X.grass([58, 74, 34], [132, 142, 66], 15), shader(q, { patch: 0.75, tint: [1, 0.97, 0.92] }));
    q.road(X.dirtRoad([104, 82, 60], [160, 132, 98], { leaves: autumn, seed: 16, stones: 560 }));
    q.water(0x47606a);
    const oak = N.solid(X.bark([72, 58, 46], [142, 122, 100], 8)), plank = std(X.planks([92, 68, 46], [146, 114, 78], 24));
    q.furniture({ wood: plank, cloth: { post: oak, color: '#8c3b1c' } });
    const birchT = X.bark([206, 202, 192], [236, 232, 222], 9), birch = N.solid(birchT);
    [[[204, 128, 40], [222, 162, 58], [178, 88, 34]], [[150, 150, 52], [118, 128, 48], [196, 166, 60]], [[182, 70, 36], [208, 104, 44], [140, 56, 36]]].forEach((colors, i) => {
      const leaf = N.foliage(X.leafCluster(colors, { seed: 68 + i, len: 44, count: 90, wide: 0.3 })), pair = deal(spots(150 * many, edge + 2.2, 75, { gap: 4.8, s: [0.8, 1.3] }), 2);
      pair.forEach((list, j) => {
        const pale = i === 1 && j === 1, t = N.broadTree(120 + i * 2 + j, { h: 11 + j * 2, radius: pale ? 0.26 : 0.46, spread: pale ? 2.6 : 4.1, blobs: 6, cards: 30, size: 2.9, roots: pale ? 0 : 0.35, bare: 0.45 });
        scatter(t.wood, pale ? birch : oak, list); scatter(t.leaves, leaf, list, { tint: 0.25 });
      });
    });
    const firLeaf = N.foliage(X.fir([74, 108, 52]), { sway: 0.015, cut: 0.35 });
    deal(spots(420 * many, edge + 3, 90, { gap: 4, s: [0.75, 1.45] }), 3).forEach((list, i) => {
      const t = N.firTree(130 + i, { h: 11 + i * 2.5, spread: 2.9 + i * 0.4 });
      scatter(t.wood, oak, list); scatter(t.leaves, firLeaf, list, { tint: 0.3 });
    });
    const fern = N.foliage(X.frond([128, 136, 52], { seed: 71, pairs: 34, wide: 0.05 }));
    deal(spots(800 * many, half + 1.6, 40, { s: [0.6, 1.2] }), 3).forEach((list, i) => scatter(N.rosette(140 + i, { count: 9, len: 1.2, wide: 0.3 }), fern, list, { cast: false, tint: 0.35 }));
    const shrub = N.foliage(X.leafCluster([[98, 112, 44], [160, 120, 44], [122, 60, 36]], { seed: 72, len: 36, count: 110 }));
    deal(spots(260 * many, edge + 0.6, 45, { gap: 2.2, s: [0.6, 1.3] }), 3).forEach((list, i) => scatter(N.bush(150 + i, { radius: 1.15 }), shrub, list, { tint: 0.3 }));
    scatter(N.grassTuft(1, 0.65), N.foliage(X.tuft([[126, 132, 58], [164, 150, 76]], { seed: 73 }), { sway: 0.16 }), spots(7000 * many, half + 0.7, 30, { s: [0.55, 1.2] }), { cast: false, tint: 0.35 });
    const rockM = N.solid(X.rough([98, 94, 88], [162, 156, 146], { freq: 5, seed: 74 }));
    deal(spots(140, edge + 0.7, 65, { s: [0.5, 2], sink: 0.25 }), 3).forEach((list, i) => scatter(N.rock(i + 11, { moss: 1 }), rockM, list));
    const cap = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), rings = [];
    for (const p of spots(70, half + 1.6, 26)) for (let i = 0; i < 4; i++) { const x = p.x + (q.r() - 0.5) * 1.8, z = p.z + (q.r() - 0.5) * 1.8; rings.push({ x, z, y: q.track.terrain(x, z), ry: q.r() * 6, s: 0.5 + q.r() * 0.9, rz: (q.r() - 0.5) * 0.3 }); }
    scatter(N.mushroom(), cap, rings);
    // Troncs couchés et souches
    const V3 = (x, y, z) => new T.Vector3(x, y, z), log = new N.Shape().tube([V3(-3, 0, 0), V3(-1, 0.06, 0.1), V3(1.2, 0, -0.05), V3(3, 0.1, 0.1)], [0.5, 0.45, 0.43, 0.38], 14, { turns: 2, scale: 2.4, swell: (k, a) => 1 + 0.06 * Math.sin(a * 4 + k * 5) }).build();
    const cut = std({ map: X.panel(128, 128, (g) => { g.fillStyle = '#c99c66'; g.fillRect(0, 0, 128, 128); for (let i = 9; i > 0; i--) { g.strokeStyle = i % 2 ? '#a5743f' : '#dcb684'; g.lineWidth = 4; g.beginPath(); g.ellipse(62, 66, i * 7, i * 6.6, 0, 0, 7); g.stroke(); } }) });
    const disc = new T.CircleGeometry(1, 16);
    const logs = spots(34, edge + 1.2, 40, { gap: 9, s: [0.8, 1.3], sink: -0.35 });
    scatter(log, oak, logs);
    scatter(disc.clone().scale(0.38, 0.38, 1).rotateY(Math.PI / 2).translate(3.001, 0.1, 0.1), cut, logs); scatter(disc.clone().scale(0.5, 0.5, 1).rotateY(-Math.PI / 2).translate(-3.001, 0, 0), cut, logs);
    const stumps = spots(40, edge + 0.9, 40, { gap: 6, s: [0.8, 1.4] });
    scatter(new N.Shape().tube([V3(0, -0.4, 0), V3(0, 0.15, 0), V3(0, 0.8, 0)], [0.85, 0.62, 0.52], 14, { turns: 2, swell: (k, a) => 1 + 0.16 * (1 - k) * Math.sin(a * 5) }).build(), oak, stumps);
    scatter(disc.scale(0.53, 0.53, 1).rotateX(-Math.PI / 2).translate(0, 0.8, 0), cut, stumps);
  },

  charleroi(q) {
    const { N, X, C, mesh, scatter, spots, deal, many, edge, half, track, def, r, group, movers, THREE: T } = q, L = track.length;
    const slag = X.rough([58, 53, 51], [112, 102, 94], { freq: 9, seed: 17, relief: 4 }), grass = X.grass([70, 78, 42], [138, 138, 76], 18);
    const plain = shader(q, { patch: 0.4, tint: [0.97, 0.96, 0.92], shadeFrom: 60 });
    q.ground(grass, slag, (x, z, y, d) => { const s = plain(x, z, y, d); return { color: s.color, blend: Math.max(s.blend, smooth(4, 12, y) * (0.6 + 0.6 * X.hills(x, z, 18, 9))) }; });
    const asphalt = X.asphaltRoad(22, { ring: true });
    q.road(asphalt, 0, 1, 15);
    q.water(0x4d5a50, 0.93);
    const pave = std(X.paving(), { side: T.DoubleSide }), concrete = std(X.rough([128, 124, 118], [178, 172, 162], { freq: 4, seed: 19, relief: 1.6 }), { side: T.DoubleSide }), iron = std(X.rust(20, [52, 58, 62], [96, 92, 88]), { metalness: 0.4, roughness: 0.7 });
    const bronze = std(X.rough([112, 90, 66], [146, 120, 88], { freq: 5, seed: 26, relief: 1.4 })), red = new T.MeshStandardMaterial({ color: 0xc4261d, roughness: 0.55 }), black = new T.MeshStandardMaterial({ color: 0x1d1c1e, roughness: 0.6 }), steel = new T.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.7, roughness: 0.4, side: T.DoubleSide });
    const glass = new T.MeshStandardMaterial({ color: 0x27323b, roughness: 0.25, metalness: 0.3, envMapIntensity: 2 });
    const brick = std(X.bricks([128, 80, 66])), tiles = std(X.roofTiles([112, 72, 60])), trim = std(X.stone([196, 188, 172])), slate = std(X.rust(40, [70, 70, 74], [104, 100, 98]), { metalness: 0.2 });
    const cream = new T.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.35 }), yellow = new T.MeshStandardMaterial({ color: 0xf2b11f, roughness: 0.4 });
    // Rubans découpés, pour ne dessiner que les morceaux visibles
    const strip = (s0, s1, profile, tile, mat, o) => { const n = Math.max(1, Math.round((s1 - s0) / 75)); for (let i = 0; i < n; i++) mesh(ribbon(track, s0 + (i / n) * (s1 - s0), s0 + ((i + 1) / n) * (s1 - s0), profile, tile), mat, o); };
    q.furniture({ wood: std(X.planks([92, 86, 82], [138, 130, 124], 27, 8), { metalness: 0.2 }), cloth: { post: iron, color: '#2a2f45' } });

    const taken = [], free = (x, z, rad) => !taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + rad) ** 2);
    const reserve = (x, z, rad) => taken.push({ x, z, r: rad });
    const river = (x, z) => toLine(x, z, def.river);
    // Voies de chemin de fer, au sud
    const rail = new T.CatmullRomCurve3([[-270, 148], [-190, 152], [-88, 165], [-34, 172], [6, 192], [40, 232], [70, 290]].map(([x, z]) => new T.Vector3(x, 0.55, z))), railPts = rail.getSpacedPoints(130), nearRail = (x, z) => railPts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 42);

    const railing = new T.MeshStandardMaterial({ color: 0x86a5b3, metalness: 0.35, roughness: 0.5, side: T.DoubleSide }); // bleu-gris, comme en vrai
    // --- Viaduc : tablier, poutres, glissières et piles
    const [b0, b1] = def.bridges[0].map((f, i) => f * L + (i ? 2 : -2)), w = half;
    const deck = std(asphalt, { side: T.DoubleSide });
    strip(b0, b1, [[-w, 0.05, 0.03], [-w / 2, 0.06, 0.25], [0, 0.06, 0.5], [w / 2, 0.06, 0.75], [w, 0.05, 0.97]], 15, deck, { cast: false });
    strip(b0, b1, [[-w, 0.06, 0], [-w - 0.5, 0.06, 0.2], [-w - 0.5, -1.1, 0.5], [-w + 1.6, -1.3, 0.8], [0, -1.3, 1.6], [w - 1.6, -1.3, 2.4], [w + 0.5, -1.1, 2.7], [w + 0.5, 0.06, 3], [w, 0.06, 3.2]], 5, concrete);
    for (const s of [-1, 1]) {
      strip(b0, b1, [[s * (w - 0.25), 0, 0], [s * (w - 0.18), 0.55, 0.3], [s * (w + 0.15), 0.55, 0.45], [s * (w + 0.4), 0, 0.7]], 5, concrete);
      for (const y of [0.78, 1.08]) strip(b0, b1, [[s * w, y - 0.09, 0], [s * (w - 0.08), y, 0.5], [s * w, y + 0.09, 1]], 4, railing, { receive: false });
    }
    const posts = [], piers = [], caps = [];
    for (let s = b0 + 2; s < b1; s += 5) for (const k of [-1, 1]) { const p = track.point(s, k * w); posts.push({ x: p.x, y: p.y + 0.5, z: p.z, ry: track.heading(s) }); }
    scatter(C.block(0.14, 0.75, 0.14, 0, 0.35, 0, { r: 0 }), railing, posts, { cast: false });
    for (let s = b0 + 26, i = 0; s < b1 - 12; s += 23, i++) {
      const p = track.point(s), y = track.terrain(p.x, p.z), h = p.y - y - 1.3;
      if (h < 2 || nearRail(p.x, p.z)) continue;
      caps.push({ x: p.x, y: p.y - 1.75, z: p.z, ry: track.heading(s), i });
      for (const k of [-4.4, 4.4]) { const o = track.point(s, k); piers.push({ x: o.x, y: y - 1, z: o.z, ry: track.heading(s), s: 1, sy: h + 1 }); reserve(o.x, o.z, 2); }
    }
    scatter(new T.CylinderGeometry(1.05, 0.85, 1, 16).translate(0, 0.5, 0), bronze, piers);
    const cap = C.block(15, 1, 2.3, 0, 0, 0, { r: 0.25 });
    scatter(cap, bronze, caps.filter((c) => c.i % 4 === 1 || c.i % 4 === 3)); scatter(cap, red, caps.filter((c) => c.i % 4 === 0)); scatter(cap, black, caps.filter((c) => c.i % 4 === 2));

    // --- Tranchées et tunnels
    const tileWall = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.35, map: X.panel(256, 256, (g, W, H) => {
      g.fillStyle = '#6f675c'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = 205 + r() * 30; g.fillStyle = x === 4 ? `rgb(${c * 0.88},${c * 0.4},${c * 0.12})` : `rgb(${c},${c * 0.94},${c * 0.8})`; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); }
    }) });
    const light = new T.MeshBasicMaterial({ color: 0xffb04a, side: T.DoubleSide }), wall = half + 1.1, TOP = 0.8;
    const level = (s0, s1, y) => (t) => y - track.point(s0 + t * (s1 - s0)).y; // hauteur absolue le long du ruban
    const flat = (s0, s1, y, profile, tile, mat, o) => { const n = Math.max(1, Math.round((s1 - s0) / 60)); for (let i = 0; i < n; i++) { const a = s0 + (i / n) * (s1 - s0), b = s0 + ((i + 1) / n) * (s1 - s0); mesh(ribbon(track, a, b, profile, tile, level(a, b, y)), mat, o); } };
    const cuts = [], walls = [], tiled = [], lamps0 = [];
    for (let i = 0, from = -1; i <= track.n; i++) { const c = i < track.n && track.cutAt(i * track.step); if (c && from < 0) from = i; if (!c && from >= 0) { cuts.push([from * track.step, i * track.step]); from = -1; } }
    for (const [c0, c1] of cuts) for (const k of [-1, 1]) {
      // Carrelage en bas, béton jusqu'au niveau de la ville, quelle que soit la profondeur
      const quad = (P, lo, hi, s0, tile, out) => {
        const v = [[0, lo], [1, lo], [1, hi], [0, lo], [1, hi], [0, hi]], g = new T.BufferGeometry().setFromPoints(v.map(([i, f]) => P[i].clone().setY(f(P[i].y))));
        g.setAttribute('uv', new T.Float32BufferAttribute(v.flatMap(([i, f]) => [(s0 + i * 2) / tile, (f(P[i].y) - P[i].y) / tile]), 2)); g.computeVertexNormals(); out.push(g);
      };
      for (let s = c0; s < c1 - 0.5; s += 2) {
        const P = [track.point(s, k * wall), track.point(Math.min(c1, s + 2), k * wall)], mid = (y) => Math.min(TOP, y + 4);
        quad(P, (y) => y - 0.4, mid, s, 4, tiled); quad(P, mid, () => TOP, s, 4, walls);
      }
      flat(c0, c1, TOP, [[k * wall, 0, 0], [k * wall, 0.55, 0.1], [k * (wall + 0.45), 0.55, 0.2], [k * (wall + 0.45), -0.15, 0.35], [k * (half + 6.6), -0.15, 1.4], [k * (half + 7), -1.8, 1.8]], 4.5, pave);
    }
    mesh(mergeGeometries(walls), concrete); walls.forEach((g) => g.dispose());
    mesh(mergeGeometries(tiled), tileWall); tiled.forEach((g) => g.dispose());
    ['TUNNEL DE LA PAIX', 'TUNNEL HIERNAUX'].forEach((name, i) => {
      const [s0, s1] = def.tunnels[i].map((f) => f * L);
      strip(s0, s1, [[-wall, 7, 0], [0, 7, 1.5], [wall, 7, 3]], 5, concrete, { cast: false });
      flat(s0, s1, TOP, [[-half - 7, 0.1, 0], [0, 0.1, 3.4], [half + 7, 0.1, 6.8]], 4.5, pave);
      for (const k of [-1, 1]) for (let s = s0 + 3; s < s1 - 3; s += 7) lamps0.push(ribbon(track, s, s + 3.6, [[k * 4 - 0.22, 6.9, 0], [k * 4 + 0.22, 6.9, 1]], 4), ribbon(track, s, s + 3.6, [[k * (wall - 0.06), 4.5, 0], [k * (wall - 0.06), 4.72, 1]], 4));
      const plate = X.panel(1024, 128, (g, W, H) => { g.fillStyle = '#16181c'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb648'; taille(g, name, 84, W - 60); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, W / 2, H / 2 + 6); });
      for (const [s, turn] of [[s0, Math.PI], [s1, 0]]) {
        const p = track.point(s), g = new T.Group(), low = p.y + 6.7; g.position.set(p.x, 0, p.z); g.rotation.y = track.heading(s) + turn; group.add(g);
        mesh(C.block(wall * 2 + 2, 2.6 - low, 1.2, 0, (2.6 + low) / 2, 0, { r: 0.1 }), concrete, { parent: g });
        const m = mesh(new T.PlaneGeometry(13, 1.62), new T.MeshStandardMaterial({ map: plate, emissive: 0xffffff, emissiveMap: plate, emissiveIntensity: 0.5 }), { parent: g, cast: false }); m.position.set(0, (2.6 + low) / 2, 0.62);
      }
    });
    mesh(mergeGeometries(lamps0), light, { cast: false, receive: false }); lamps0.forEach((g) => g.dispose());

    // --- Trottoirs des boulevards, au niveau de la ville
    for (const [a, b] of [[0, 0.064], [0.971, 1], [0.754, 0.815]]) for (const s of [-1, 1]) {
      const p = [[s * (half + 0.4), 0, 0], [s * (half + 0.45), 0.14, 0.05], [s * (half + 5.4), 0.14, 1.1], [s * (half + 5.6), -0.5, 1.3]];
      mesh(ribbon(track, a * L, b * L, p, 4.5), pave, { cast: false });
    }

    // --- Lieux : [x, z] à leur vraie place, tournés vers le ring
    const place = (x, z, rad, ry = 0, y = track.terrain(x, z)) => { const g = new T.Group(); g.position.set(x, y - 0.2, z); g.rotation.y = ry; reserve(x, z, rad); group.add(g); return g; };
    const put = (f, lat, rad, turn = 0) => { const p = q.beside(f, lat, turn); return place(p.x, p.z, rad, p.ry); };
    const pale = std(X.stone([206, 196, 176], 37)), copper = std(X.rust(38, [78, 128, 112], [124, 172, 148]), { roughness: 0.6 });
    const clock = X.panel(256, 256, (g) => {
      g.fillStyle = '#f3ead2'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#2b2620'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillStyle = '#2b2620'; g.fillRect(-5, -106, 10, 22); g.restore(); }
      g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(166, 92); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(112, 38); g.stroke();
    }), dial = new T.MeshStandardMaterial({ map: clock, roughness: 0.6, emissive: 0x55482c });
    const parts = (g, geo, mats) => { for (const k in geo) if (mats[k]) mesh(geo[k], mats[k], { parent: g }); return g; };

    const b = C.belfry(), bell = parts(place(-19, -32, 25, Math.PI), b, { stone: pale, dark: glass, copper }); bell.scale.setScalar(1.75);
    for (let i = 0; i < 4; i++) { const c = mesh(new T.CircleGeometry(2.3, 32), dial, { parent: bell }); c.position.set(Math.sin(i * Math.PI / 2) * 3.96, b.clock, Math.cos(i * Math.PI / 2) * 3.96); c.rotation.y = i * Math.PI / 2; }
    parts(place(24, -6, 24, Math.PI), C.church(), { stone: pale, dark: glass, copper }).scale.setScalar(1.45);
    parts(place(-40, -78, 24, -Math.PI / 2), C.artsPalace(), { stone: std(X.stone([214, 206, 190], 44)), dark: glass }).scale.setScalar(1.2);
    { // Palais des Expositions, d'après les images de l'utilisateur : parallèle au ring, à gauche après la Porte des Piges
      const beton = std(X.rough([146, 143, 138], [178, 175, 169], { freq: 3, seed: 47, relief: 1.2 }));
      const expo = parts(place(-88.5, -39.7, 0, -2.56), C.expoHalls(), { walls: beton, fins: iron, roof: beton, steel: new T.MeshStandardMaterial({ color: 0xc9ced0, roughness: 0.5 }), glass });
      expo.updateMatrixWorld();
      for (const x of [-30, -18, -6, 6, 18, 30]) for (const z of [4, -8, -20]) { const p = expo.localToWorld(new T.Vector3(x, 0, z)); reserve(p.x, p.z, 9); }
      const font = { B: ['####.', '#...#', '####.', '#...#', '####.'], I: ['#', '#', '#', '#', '#'], S: ['#####', '#....', '#####', '....#', '#####'], O: ['#####', '#...#', '#...#', '#...#', '#####'], U: ['#...#', '#...#', '#...#', '#...#', '#####'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], C: ['#####', '#....', '#....', '#....', '#####'], H: ['#...#', '#...#', '#####', '#...#', '#...#'], "'": ['#', '#', '.', '.', '.'], ' ': ['.', '.', '.', '.', '.'] };
      const facade = (word, stripe) => X.panel(1024, 751, (g, W, H) => {
        const u = W / C.EXPO.hall; // pixels par mètre
        g.fillStyle = '#a19e98'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 2600; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,38,36' : '235,232,225'},.05)`; g.fillRect(r() * W, r() * H, 5 + r() * 26, 3 + r() * 9); }
        g.fillStyle = 'rgba(60,56,52,.10)'; for (let k = 0; k < 40; k++) g.fillRect(r() * W, 0, 2 + r() * 5, 60 + r() * 260); // coulures
        // Grands panneaux clairs entre les montants, puis un rang de petites fenêtres
        g.fillStyle = '#4b4d50'; g.fillRect(2 * u, H - 12.8 * u, 26 * u, 9 * u);
        for (let k = 0; k < 12; k++) { g.fillStyle = k % 3 ? '#e9e7e0' : '#dcdad3'; g.fillRect((2.55 + k * 2.1) * u, H - 12.4 * u, 1.8 * u, 8.2 * u); if (stripe) { g.fillStyle = '#c2453c'; g.fillRect((2.55 + k * 2.1) * u, H - 12.4 * u, 0.3 * u, 8.2 * u); } }
        for (let k = 0; k < 13; k++) { const x = (2.1 + k * 2.1) * u; g.fillStyle = '#d8d5ce'; g.fillRect(x - 3, H - 14.6 * u - 3, 0.75 * u + 6, 0.75 * u + 6); g.fillStyle = '#2c3338'; g.fillRect(x, H - 14.6 * u, 0.75 * u, 0.75 * u); }
        for (let k = 0; k < 9; k++) { g.fillStyle = '#33383c'; g.fillRect((2.3 + k * 3) * u, H - 3 * u, 1.9 * u, 1.9 * u); }
        // Lettres carrées, blanches, avec une ombre tantôt bleue, tantôt rouge
        const cells = [...word].reduce((t, c) => t + font[c][0].length + 1, -1), a = Math.min(28 * u / cells, 1.2 * u), top = H - 21.6 * u, tall = 1.24 * u;
        for (const pass of [0, 1]) {
          let x = (W - cells * a) / 2;
          [...word].forEach((c, n) => {
            const color = n % 2 ? '#c2392e' : '#2f86ad';
            font[c].forEach((row, y) => [...row].forEach((v, k) => {
              if (v !== '#') return;
              const X0 = x + k * a, Y0 = top + y * tall;
              if (pass) { g.fillStyle = '#fbfaf5'; g.fillRect(X0, Y0, a + 0.8, tall + 0.8); } else { g.fillStyle = color; const d = 0.42 * u * (n % 2 ? 1 : -1); for (let e = 0; e <= 1; e += 0.125) g.fillRect(X0 + d * e, Y0 + 0.36 * u * e, a + 0.8, tall + 0.8); }
            }));
            x += (font[c][0].length + 1) * a;
          });
        }
      });
      for (const [x, word, stripe] of [[-1, 'BISOUS', false], [1, "M' CHOU", true]]) {
        const art = facade(word, stripe), m = mesh(new T.PlaneGeometry(C.EXPO.hall, C.EXPO.high), new T.MeshStandardMaterial({ map: art, roughness: 0.92, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.22 }), { parent: expo, cast: false }); // tournée au nord : un peu de lumière propre
        m.position.set(x * (C.EXPO.hall + C.EXPO.link) / 2, C.EXPO.high / 2, 0.06);
      }
    }
    parts(place(14, -146, 20, Math.PI), C.bps22(), { brick, glass: new T.MeshStandardMaterial({ color: 0x5d7f88, roughness: 0.15, metalness: 0.35, envMapIntensity: 2.6 }), iron });
    const blue = X.panel(256, 256, (g, W, H) => {
      g.fillStyle = '#1d3f8f'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.fillStyle = r() < 0.16 ? '#ffdf94' : ['#0f2355', '#16306c', '#2a57b4'][Math.floor(r() * 3)]; g.fillRect(x * 42.7 + 9, y * 64 + 16, 24, 34); }
    });
    parts(place(124, -20, 12, Math.PI / 2), C.blueTower(), { body: new T.MeshStandardMaterial({ map: blue, roughness: 0.28, metalness: 0.25, envMapIntensity: 1.6 }), base: brick, mast: iron });
    const crowd = X.panel(512, 512, (g, W, H) => { g.fillStyle = '#3b3d42'; g.fillRect(0, 0, W, H); for (let y = 0; y < 22; y++) for (let x = 0; x < 36; x++) { if (r() < 0.12) continue; const cx = x * 14.2 + 7, cy = y * 23.3 + 12; g.fillStyle = ['#111214', '#f2f2ee', '#17181a', '#e9e9e4', '#c4261d', '#8d8f94'][Math.floor(r() * 6)]; g.fillRect(cx - 5, cy, 10, 11); g.fillStyle = ['#e8b995', '#c98f68', '#8a5a3c'][Math.floor(r() * 3)]; g.beginPath(); g.arc(cx, cy - 3, 4.2, 0, 7); g.fill(); } });
    const pitch = X.panel(512, 384, (g, W, H) => { for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#4f8a3a' : '#5b9a44'; g.fillRect(i * W / 10, 0, W / 10, H); } g.strokeStyle = '#f4f4ee'; g.lineWidth = 5; g.strokeRect(22, 22, W - 44, H - 44); g.beginPath(); g.moveTo(W / 2, 22); g.lineTo(W / 2, H - 22); g.moveTo(W / 2 + 50, H / 2); g.arc(W / 2, H / 2, 50, 0, 7); g.stroke(); for (const x of [22, W - 92]) g.strokeRect(x, H / 2 - 85, 70, 170); });
    parts(place(118, -84, 34, Math.PI / 2), C.stadium(), { seats: new T.MeshStandardMaterial({ map: crowd, roughness: 0.95 }), roof: std(X.rough([188, 188, 186], [222, 222, 218], { freq: 3, seed: 45 }), { metalness: 0.2 }), mast: black, lights: new T.MeshBasicMaterial({ color: 0xfff6dc }), field: new T.MeshStandardMaterial({ map: pitch, roughness: 1 }) });
    const gare = parts(place(-86, 145, 28, 0.1), C.station(), { stone: std(X.stone([198, 176, 146], 46)), glass, roof: slate });
    for (const s of [-1, 1]) { const c = mesh(new T.CircleGeometry(1.6, 28), dial, { parent: gare }); c.position.set(0, 15.6, s * 6.65); c.rotation.y = s > 0 ? 0 : Math.PI; }

    // Voies, train
    const sleepers = [], lines = new N.Shape();
    rail.getSpacedPoints(240).forEach((p, i, all) => { const n = all[Math.min(240, i + 1)], m = all[Math.max(0, i - 1)]; reserve(p.x, p.z, 4.5); sleepers.push({ x: p.x, y: Math.max(0.12, track.terrain(p.x, p.z)), z: p.z, ry: Math.atan2(n.x - m.x, n.z - m.z) }); });
    for (const k of [-0.75, 0.75]) lines.tube(sleepers.map((p) => new T.Vector3(p.x + Math.cos(p.ry) * k, p.y + 0.36, p.z - Math.sin(p.ry) * k)), sleepers.map(() => 0.09), 5, { scale: 3 });
    scatter(C.block(3, 0.3, 0.7, 0, 0.12, 0, { r: 0 }), concrete, sleepers, { cast: false, tint: 0.3 }); mesh(lines.build(), iron, { cast: false });
    const wg = C.wagon(), train = [0, 1, 2].map(() => { const g = new T.Group(); group.add(g); return parts(g, wg, { body: new T.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.35, metalness: 0.3 }), dark: glass, band: new T.MeshStandardMaterial({ color: 0x20489a, roughness: 0.4 }) }); }), dirV = new T.Vector3();
    movers.push((time) => { const u = 0.5 + 0.43 * Math.sin(time * 0.09 - 0.6); train.forEach((g, i) => { const t = Math.max(0.005, Math.min(0.995, u + (i - 1) * 17.2 / rail.getLength())); rail.getPointAt(t, g.position); rail.getTangentAt(t, dirV); g.rotation.y = Math.atan2(dirV.x, dirV.z) + Math.PI / 2; }); });

    // Sidérurgie et mine, à l'ouest
    const rusty = std(X.rust(41, [66, 44, 38], [150, 82, 50]), { metalness: 0.3, roughness: 0.78 });
    const works = place(-196, 4, 24, 0.5); mesh(C.furnace(), rusty, { parent: works }); q.plume(-196, 37, 4, 4.5, 0xcbbdb2);
    const hallGeo = C.hall(4);
    for (const [x, z, ry] of [[-172, -28, 0.7], [-190, 44, 1.2], [-214, 112, 0.2], [70, 208, 0.4]]) parts(place(x, z, 16, ry), hallGeo, { walls: brick, roof: slate, glass });
    const stack = C.chimney(30);
    for (const [x, z] of [[-170, -4], [-206, 34], [-216, 128], [88, 214]]) { const g = place(x, z, 4); mesh(stack, brick, { parent: g }); q.plume(x, g.position.y + 30, z, 2.6); }
    const hf = C.headframe(), mine = place(-124, -142, 16, 2.2); mesh(hf.steel, std(X.rust(39, [60, 74, 70], [110, 104, 88]), { metalness: 0.35, roughness: 0.7 }), { parent: mine });
    for (const x of [-1, 1]) { const m = mesh(hf.wheel, iron, { parent: mine }); m.position.set(0, hf.wheelY, x * 1.3); q.spin.push(m); }

    // Métro léger : son viaduc passe au-dessus du ring
    { const s = 0.236 * L, p = track.point(s), g = new T.Group(), H = p.y + 9.2, spans = [-88, -66, -44, -20, 20, 44, 66, 88], turn = track.heading(s), vt = C.tram();
      g.position.set(p.x, 0, p.z); g.rotation.y = turn; group.add(g);
      mesh(C.viaduct(210, H, spans), concrete, { parent: g });
      for (let x = -104; x <= 104; x += 8) reserve(p.x + Math.cos(turn) * x, p.z - Math.sin(turn) * x, 5);
      for (const x of [-108, 108]) { mesh(C.block(9, H + 5, 12, x, (H + 5) / 2 - 1, 0, { r: 0.2 }), brick, { parent: g }); mesh(C.block(9.2, 2.6, 9, x, H + 2.2, 0), glass, { parent: g }); }
      const t = new T.Group(); t.position.y = H + 0.6; g.add(t); parts(t, vt, { body: cream, dark: glass, band: yellow });
      movers.push((time) => { t.position.x = 86 * Math.sin(time * 0.15); }); }

    // Friterie et banane dorée, près des boulevards
    const stand = put(0.985, -(edge + 3.4), 4.5), cs = C.chipStand();
    const stripes = X.panel(64, 16, (g) => { for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#d6322c' : '#fbf5e6'; g.fillRect(i * 32, 0, 32, 16); } });
    parts(stand, cs, { body: new T.MeshStandardMaterial({ color: 0xc62f2a, roughness: 0.45 }), fries: new T.MeshStandardMaterial({ color: 0xf6c744, roughness: 0.6 }), awning: new T.MeshStandardMaterial({ map: stripes, side: T.DoubleSide, roughness: 0.9 }) });
    const chips = X.panel(512, 96, (g, W, H) => { g.fillStyle = '#fbf1d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#c62f2a'; taille(g, 'FRITERIE', 78, W - 40); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FRITERIE', W / 2, H / 2 + 4); });
    const chipSign = mesh(new T.PlaneGeometry(4.4, 0.8), new T.MeshStandardMaterial({ map: chips, roughness: 0.6 }), { parent: stand }); chipSign.position.set(0, 3.75, 1.3);
    parts(put(0.803, edge + 5, 6), C.goldenBanana(), { gold: new T.MeshStandardMaterial({ color: 0xf0b428, metalness: 0.75, roughness: 0.28, envMapIntensity: 2.2 }), base: pale });

    // --- Portiques bleus, avec les vraies portes du ring
    const blueSign = (lines) => X.panel(768, 224, (g, W, H) => {
      g.fillStyle = '#f5f7fa'; g.beginPath(); g.roundRect(0, 0, W, H, 20); g.fill(); g.fillStyle = '#1450a8'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 15); g.fill();
      g.fillStyle = '#ff9c1a'; g.beginPath(); g.roundRect(26, 62, 100, 100, 14); g.fill(); g.fillStyle = '#16181c'; g.textAlign = 'center'; g.textBaseline = 'middle'; taille(g, lines[0], 72, 84); g.fillText(lines[0], 76, 118);
      g.fillStyle = '#fff'; g.textAlign = 'left'; taille(g, lines[1], 68, W - 186); g.fillText(lines[1], 156, 74); taille(g, lines[2], 52, W - 186, 400); g.fillText(lines[2], 156, 154);
    });
    const beam = C.block(half * 2 + 2.4, 0.45, 0.45, 0, 7.9, 0), leg = C.block(0.42, 9, 0.42, 0, 3.6, 0);
    for (const [f, ...text] of [[0.05, '1', 'Porte des Palais', 'Ville haute'], [0.112, '2', 'Porte des Piges', 'Dampremy'], [0.302, '4', 'Porte des Rivages', 'Ville basse'], [0.4, '5', 'Porte de la Villette', 'Gare Centrale'], [0.505, '7', 'Porte de Couillet', 'Philippeville'], [0.612, '9', 'Porte de Neuville', 'Montignies'], [0.788, '10', 'Porte de Gilly', 'Ville haute'], [0.972, '12', 'Porte de Bruxelles', 'A54 Nivelles']]) {
      const s = f * L, p = track.point(s), g = new T.Group(); g.position.copy(p); g.rotation.y = track.heading(s) + Math.PI; group.add(g);
      mesh(beam, steel, { parent: g }); for (const k of [-1, 1]) { const m = mesh(leg, steel, { parent: g }); m.position.x = k * (half + 0.95); }
      const m = mesh(new T.PlaneGeometry(8.6, 2.5), new T.MeshStandardMaterial({ map: blueSign(text), roughness: 0.5, transparent: true, emissive: 0x223344, emissiveIntensity: 0.4 }), { parent: g }); m.position.set(-2, 7.9, 0.3);
      mesh(C.block(8.5, 2.4, 0.12, -2, 7.9, 0.2), iron, { parent: g });
    }

    // --- Ville : corons au bord du ring, immeubles au centre
    const h = C.house(), homes = [], flats = [], brickBase = [[132, 80, 66], [150, 104, 82], [112, 68, 60], [168, 134, 108]], doors = [[46, 84, 62], [120, 34, 32], [38, 58, 96], [90, 62, 40]];
    const rows = (a, b2, off, gapEvery = 9) => {
      for (let s = a * L, i = 0; s < b2 * L; i++) {
        const inner = 1 - off * track.curvature(s); // la rue s'ouvre à l'extérieur des virages
        s += 6.03 / Math.max(0.35, inner);
        if (i % gapEvery === gapEvery - 1) continue;
        const p = q.beside(s / L, off);
        if (Math.abs(track.curvature(s)) > 1 / 30 || track.distance(p.x, p.z) < Math.abs(off) - 0.8 || p.y < -0.9 || river(p.x, p.z) < 20 || !free(p.x, p.z, 3.4)) continue;
        homes.push({ ...p, y: p.y - 0.15, sy: 0.94 + 0.13 * r() }); reserve(p.x, p.z, 1);
      }
    };
    const street = edge + 6.7;
    for (const k of [-1, 1]) { rows(0, 0.05, k * street); rows(0.975, 1, k * street); rows(0.756, 0.77, k * street); }
    rows(0.785, 0.81, -street); rows(0.09, 0.2, -(half + 17), 12); rows(0.13, 0.2, half + 17, 12); rows(0.4, 0.52, -(half + 15), 7); rows(0.71, 0.75, street + 4); rows(0.83, 0.95, -(street + 5)); rows(0.83, 0.95, street + 5);
    for (let x = -204; x <= 246; x += 21) for (let z = -250; z <= 270; z += 24) {
      const u = x + (r() - 0.5) * 6, v = z + (r() - 0.5) * 7;
      const outside = track.project(u, v).lat > 0; // plus clairsemé hors du ring
      if ((outside && (r() > 0.4 || track.distance(u, v) > 80)) || track.distance(u, v) < half + 21 || river(u, v) < 24 || track.terrain(u, v) > 3 || !free(u, v, 9)) continue;
      flats.push({ x: u, y: track.terrain(u, v) - 0.3, z: v, ry: Math.round(r() * 3) * Math.PI / 2 + (r() - 0.5) * 0.2, s: 1, sy: 0.6 + (outside ? 0.45 : 0.6) * r() }); reserve(u, v, 7);
    }
    deal(homes, 4).forEach((list, i) => scatter(h.facade, std(X.facade(brickBase[i], doors[i], 80 + i)), list, { tint: 0.18 }));
    scatter(h.walls, brick, homes, { tint: 0.2 }); scatter(h.roof, tiles, homes, { tint: 0.3 }); scatter(h.trim, trim, homes);
    const tw = C.tower();
    [[186, 172, 150], [150, 100, 80], [170, 170, 168]].forEach((c, i) => {
      const m = X.panel(256, 256, (g, W, H) => { g.fillStyle = `rgb(${c})`; g.fillRect(0, 0, W, H); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(r() * W, r() * H, 14, 5); } for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) { g.fillStyle = 'rgba(245,240,228,.9)'; g.fillRect(x * 85 + 16, y * 128 + 26, 54, 80); g.fillStyle = r() < 0.2 ? '#e8c987' : '#34414c'; g.fillRect(x * 85 + 21, y * 128 + 31, 44, 70); g.fillStyle = 'rgba(245,240,228,.9)'; g.fillRect(x * 85 + 41, y * 128 + 31, 4, 70); } });
      const list = flats.filter((_, k) => k % 3 === i); scatter(tw.body, new T.MeshStandardMaterial({ map: m, roughness: 0.9 }), list, { tint: 0.15 });
    });
    scatter(tw.top, slate, flats.map((p) => ({ ...p, y: p.y + 14 * (p.sy - 1), sy: 1 })), { tint: 0.2 });

    // Fresques : Pom, Riri et leurs cris
    const face = { pom(g) { g.fillStyle = '#6b3a1f'; for (const x of [-92, 92]) { g.beginPath(); g.arc(x, 0, 34, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, 96, 0, 7); g.fill(); g.fillStyle = '#eccfae'; g.beginPath(); g.ellipse(0, 26, 66, 58, 0, 0, 7); g.fill(); g.fillStyle = '#f3e6c4'; g.beginPath(); g.ellipse(-22, -62, 32, 18, -0.4, 0, 7); g.fill(); g.fillStyle = '#1b1716'; for (const x of [-32, 32]) { g.beginPath(); g.arc(x, -8, 12, 0, 7); g.fill(); } g.fillStyle = '#5a3326'; g.beginPath(); g.ellipse(0, 22, 17, 13, 0, 0, 7); g.fill(); g.strokeStyle = '#5a3326'; g.lineWidth = 6; g.beginPath(); g.arc(0, 30, 34, 0.3, 2.84); g.stroke(); },
      riri(g) { g.strokeStyle = '#6a4c35'; g.lineWidth = 9; for (let i = 0; i < 40; i++) { const a = Math.PI + (i / 39) * Math.PI * 1.3 - 0.47; g.beginPath(); g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(Math.cos(a) * 122, Math.sin(a) * 122); g.stroke(); } g.fillStyle = '#f4ead6'; g.beginPath(); g.arc(0, 8, 86, 0, 7); g.fill(); g.fillStyle = '#4a2a1c'; for (const x of [-66, 66]) { g.beginPath(); g.arc(x, -56, 20, 0, 7); g.fill(); } g.fillStyle = '#dcb98f'; g.beginPath(); g.ellipse(0, 28, 44, 36, 0, 0, 7); g.fill(); g.fillStyle = '#1b1716'; for (const x of [-36, 36]) { g.beginPath(); g.arc(x, -18, 12, 0, 7); g.fill(); } g.fillStyle = '#4a2a1c'; g.beginPath(); g.ellipse(0, 12, 24, 17, 0, 0, 7); g.fill(); g.strokeStyle = '#4a2a1c'; g.lineWidth = 5; g.beginPath(); g.arc(0, 26, 28, 0.35, 2.8); g.stroke(); } };
    ['BOUM !', 'pom', 'riri', 'GLOUP !'].forEach((word, i) => {
      const art = X.panel(512, 384, (g, W, H) => {
        g.fillStyle = ['#2d7fb8', '#e9b52c', '#b83a66', '#3f9a5c'][i]; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) { g.beginPath(); g.arc(x * 17 + (y % 2) * 8, y * 17, 4.5, 0, 7); g.fill(); }
        g.save(); g.translate(W / 2, H / 2); g.beginPath();
        for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.283, d = k % 2 ? 1 : 0.72; g.lineTo(Math.cos(a) * 235 * d, Math.sin(a) * 172 * d); }
        g.closePath(); g.fillStyle = '#fff6da'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#1b1716'; g.stroke();
        if (face[word]) { g.translate(0, 8); face[word](g); }
        else { g.rotate(-0.12); taille(g, word, 100, 330); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 20; g.lineJoin = 'round'; g.strokeText(word, 0, 0); g.fillStyle = '#e4392f'; g.fillText(word, 0, 0); }
        g.restore();
      });
      const g = put([0.012, 0.034, 0.768, 0.99][i], (i % 2 ? 1 : -1) * (edge + 3.2), 2);
      mesh(C.block(9.6, 7.4, 0.7, 0, 3.6, 0), brick, { parent: g });
      const pic = mesh(new T.PlaneGeometry(8.4, 6.2), new T.MeshStandardMaterial({ map: art, roughness: 0.95 }), { parent: g }); pic.position.set(0, 3.8, 0.37);
    });
    // Réverbères : au bord des boulevards, et sur le viaduc
    const lm = C.lamp(), lamps = [];
    for (let s = 6, i = 0; s < L; s += 26, i++) {
      if (track.cutAt(s) || track.ramps.some((o) => Math.abs(o.s - s) < 3)) continue;
      const k = i % 2 ? 1 : -1, high = track.bridgeAt(s), p = q.beside(s / L, k * (high ? half + 0.35 : edge + 0.5));
      if (high) p.y = track.point(s).y;
      lamps.push(p);
    }
    scatter(lm.post, iron, lamps); scatter(lm.bulb, new T.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc56a, emissiveIntensity: 1.6 }), lamps, { cast: false });
    // Péniches sur la Sambre
    const bg = C.barge();
    for (const [i, t, col] of [[2, 0.55, 0x2b4a6b], [3, 0.45, 0x6b2b2b], [4, 0.2, 0x2f5a44]]) {
      const [ax, az] = def.river[i], [bx, bz] = def.river[i + 1], x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = new T.Group();
      g.position.set(x, def.water + 0.35, z); g.rotation.y = -Math.atan2(bz - az, bx - ax); group.add(g);
      parts(g, bg, { hull: std(X.rust(42 + i, [30, 32, 36], [60, 58, 58]), { color: new T.Color(col).lerp(new T.Color(0xffffff), 0.35) }), cabin: cream });
      movers.push((time) => { g.position.y = def.water + 0.35 + 0.07 * Math.sin(time * 0.8 + x); g.rotation.z = 0.008 * Math.sin(time * 0.6 + x); });
    }
    // Bouleaux et buissons, qui recolonisent les terrils
    const ok = (x, z) => free(x, z, 3), birch = N.solid(X.bark([196, 192, 184], [238, 234, 226], 9)), leaf = N.foliage(X.leafCluster([[128, 142, 62], [156, 160, 74], [104, 122, 56]], { seed: 75, len: 34, count: 110 }));
    deal(spots(210 * many, edge + 7, 95, { gap: 5, s: [0.7, 1.25], ok }), 3).forEach((list, i) => {
      const t = N.broadTree(160 + i, { h: 8.5 + i, radius: 0.22, spread: 2.3, blobs: 6, cards: 26, size: 1.9 });
      scatter(t.wood, birch, list); scatter(t.leaves, leaf, list, { tint: 0.3 });
    });
    const open = (x, z) => ok(x, z) && !track.cutAt(track.project(x, z).s);
    deal(spots(260 * many, edge + 5, 70, { gap: 2.4, s: [0.6, 1.3], ok: open }), 3).forEach((list, i) => scatter(N.bush(170 + i, { radius: 1.1 }), leaf, list, { tint: 0.35 }));
    scatter(N.grassTuft(1, 0.7), N.foliage(X.tuft([[134, 138, 70], [168, 156, 92]], { seed: 76 }), { sway: 0.16 }), spots(3200 * many, half + 6.2, 40, { s: [0.55, 1.25], ok: open }), { cast: false, tint: 0.35 });
    scatter(N.grassTuft(1, 0.95), N.foliage(X.tuft([[122, 132, 66]], { seed: 77, blades: 26, flowers: [[246, 214, 70], [200, 120, 210]] }), { sway: 0.16 }), spots(300 * many, half + 6.4, 40, { ok: open }), { cast: false });
  },
};
