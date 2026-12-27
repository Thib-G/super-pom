// Construit le monde d'un circuit : ciel, lumière, terrain, route, plantes, bâtiments.
import * as THREE from 'three';
import * as N from './nature.js';
import * as X from './textures.js';
import * as C from './ville.js';
import { TRACES } from './traces.js';
import { createTrack, ribbon, smooth, terrainGeometry } from './track.js';

const { LOW, rng } = X;
const up = new THREE.Vector3(0, 1, 0);

const AMBIANCE = {
  jungle: { top: 0x2f86d6, horizon: 0xd3ecd9, fog: 0xbfe0cc, near: 70, far: 300, sun: 0xfff0cf, power: 3, dir: [50, 80, -35], sky: 0xdff2ff, ground: 0x6d8a45, ambient: 1.5, clouds: 0.5 },
  foret: { top: 0x5b93c9, horizon: 0xffe3b8, fog: 0xecd6b2, near: 55, far: 270, sun: 0xffdca0, power: 3.3, dir: [-60, 52, 45], sky: 0xffeed8, ground: 0x7a5f3c, ambient: 1.35, clouds: 0.45 },
  charleroi: { top: 0x6d86a3, horizon: 0xffd0a0, fog: 0xd9c0a8, near: 80, far: 340, sun: 0xffcf98, power: 3, dir: [65, 46, 50], sky: 0xeae6ee, ground: 0x71655c, ambient: 1.45, clouds: 0.72 },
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
  group.add(new THREE.HemisphereLight(amb.sky, amb.ground, amb.ambient));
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
  function road(tex, f0 = 0, f1 = 1, tile = 15) {
    const m = new THREE.MeshStandardMaterial({ ...tex, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const w = half + 1, profile = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; profile.push([(u - 0.5) * 2 * w, i === 0 || i === 8 ? -0.22 : 0.02, u]); }
    // La route s'interrompt sur les ponts, qui ont leur propre plancher
    let from = f0;
    for (const [a, b] of [...track.bridges.filter(([a, b]) => a < f1 && b > f0), [f1, f1]]) {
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
    const { box } = track, w = mesh(new THREE.PlaneGeometry(box.x1 - box.x0, box.z1 - box.z0).rotateX(-Math.PI / 2), m, { cast: false });
    w.position.set((box.x0 + box.x1) / 2, def.water, (box.z0 + box.z1) / 2);
    movers.push((t) => n.offset.set(t * 0.12, t * 0.05));
  };

  // Tremplins, accélérateurs, arrivée et flèches : communs aux trois circuits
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
      g.fillStyle = '#ffe14d'; g.strokeStyle = '#2b1a0e'; g.lineWidth = 14; g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "Trebuchet MS", sans-serif';
      const text = `★ ${def.name.toUpperCase()} ★`; g.strokeText(text, bw / 2, h / 2 + 6); g.fillText(text, bw / 2, h / 2 + 6);
    });
    const flag = new THREE.PlaneGeometry(w * 1.9, 2.3, 24, 4).rotateY(Math.PI).translate(0, 5.75, 0), fp = flag.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setXYZ(i, fp.getX(i), fp.getY(i) - 0.25 * (1 - (fp.getX(i) / w) ** 2), 0.16 * Math.sin(fp.getX(i) * 1.4) + 0.12);
    flag.computeVertexNormals();
    mesh(flag, new THREE.MeshStandardMaterial({ map: label, side: THREE.DoubleSide, roughness: 0.9 }), { parent: gate });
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
      if (Math.abs(k) < 1 / 30 || s - last < 11 || track.bridgeAt(s)) continue;
      last = s;
      const lat = -Math.sign(k) * (edge + 0.9), p = track.point(s, lat), o = new THREE.Group();
      o.position.set(p.x, track.terrain(p.x, p.z) + 1.4, p.z);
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
    id, track, group, sunDir, far: amb.far + 10, // au-delà, tout est dans la brume
    update(dt, focus, camera) {
      time += dt;
      N.wind.value = time;
      for (const f of movers) f(time, dt);
      for (const w of spin) w.rotation.z += dt * 0.9;
      for (const q of smoke) {
        const k = (q.k + time * 0.045) % 1;
        q.s.position.set(q.x + k * k * 16, q.y + k * 17, q.z + k * 5);
        q.s.scale.setScalar(q.size * (0.6 + 3 * k));
        q.s.material.opacity = 0.7 * Math.min(1, k * 6) * (1 - k);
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
    const { N, X, C, mesh, scatter, spots, deal, many, edge, half, track, def, r, group, THREE: T } = q;
    const slag = X.rough([58, 53, 51], [112, 102, 94], { freq: 9, seed: 17, relief: 4 }), grass = X.grass([70, 78, 42], [138, 138, 76], 18);
    const plain = shader(q, { patch: 0.4, tint: [0.97, 0.96, 0.92], shadeFrom: 60 });
    q.ground(grass, slag, (x, z, y, d) => { const s = plain(x, z, y, d); return { color: s.color, blend: Math.max(s.blend, smooth(4, 12, y) * (0.6 + 0.6 * X.hills(x, z, 18, 9))) }; });
    // Pavés en ville et sur les quais, asphalte dans la zone industrielle
    q.road(X.settRoad(), 0, 0.32, 9); q.road(X.asphaltRoad(), 0.32, 0.72, 15); q.road(X.settRoad(24), 0.72, 1, 9);
    q.water(0x4d5a50, 0.93);
    const pave = std(X.paving()), concrete = std(X.rough([128, 124, 118], [178, 172, 162], { freq: 4, seed: 19, relief: 1.6 })), iron = std(X.rust(20, [52, 58, 62], [96, 92, 88]), { metalness: 0.4, roughness: 0.7 });
    // Trottoirs, en ville seulement
    const L = track.length;
    for (const [a, b] of [[0, 0.235], [0.285, 0.32], [0.81, 1]]) for (const s of [-1, 1]) {
      const p = [[s * (half + 0.4), 0, 0], [s * (half + 0.45), 0.14, 0.05], [s * (half + 5.4), 0.14, 1.1], [s * (half + 5.6), -0.5, 1.3]];
      mesh(ribbon(track, a * L, b * L, s > 0 ? p : p.reverse(), 4.5), pave, { cast: false });
    }
    const railM = std(X.rust(25, [40, 66, 62], [58, 92, 84]), { metalness: 0.4, roughness: 0.6 });
    q.bridge(std(X.rough([96, 94, 92], [132, 128, 124], { freq: 8, seed: 26 })), null, ropeRails(q, railM, railM, 1.3));
    q.furniture({ wood: std(X.planks([92, 86, 82], [138, 130, 124], 27, 8), { metalness: 0.2 }), cloth: { post: iron, color: '#2a2f45' } });

    // --- Corons
    const h = C.house(), brickBase = [[132, 80, 66], [150, 104, 82], [112, 68, 60], [168, 134, 108]], doors = [[46, 84, 62], [120, 34, 32], [38, 58, 96], [90, 62, 40]];
    const brick = std(X.bricks([128, 80, 66])), tiles = std(X.roofTiles([112, 72, 60])), trim = std(X.stone([196, 188, 172]));
    const homes = [], taken = [], free = (x, z, rad) => !taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + rad) ** 2);
    const reserve = (x, z, rad) => taken.push({ x, z, r: rad });
    // Monuments d'abord : ils réservent leur place
    const put = (f, lat, rad, turn = 0) => { const p = q.beside(f, lat, turn), g = new T.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry; reserve(p.x, p.z, rad); group.add(g); return g; };
    const at = (g, x, z, y = 0) => { const v = new T.Vector3(x, y, z).applyEuler(g.rotation).add(g.position); return v; };

    const bell = put(0.055, -(edge + 13), 15), b = C.belfry(), glass = new T.MeshStandardMaterial({ color: 0x27323b, roughness: 0.25, metalness: 0.3, envMapIntensity: 2 });
    mesh(b.stone, std(X.stone([206, 196, 176], 37)), { parent: bell }); mesh(b.dark, glass, { parent: bell }); mesh(b.copper, std(X.rust(38, [78, 128, 112], [124, 172, 148]), { roughness: 0.6 }), { parent: bell });
    const clock = X.panel(256, 256, (g) => {
      g.fillStyle = '#f3ead2'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#2b2620'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillStyle = '#2b2620'; g.fillRect(-5, -106, 10, 22); g.restore(); }
      g.lineCap = 'round'; g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(166, 92); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(112, 38); g.stroke();
    });
    for (let i = 0; i < 4; i++) { const c = mesh(new T.CircleGeometry(2.3, 32), new T.MeshStandardMaterial({ map: clock, roughness: 0.6, emissive: 0x55482c }), { parent: bell }); c.position.set(Math.sin(i * Math.PI / 2) * 3.96, b.clock, Math.cos(i * Math.PI / 2) * 3.96); c.rotation.y = i * Math.PI / 2; }

    const mine = put(0.465, -(edge + 17), 17, 0.4), hf = C.headframe();
    mesh(hf.steel, std(X.rust(39, [60, 74, 70], [110, 104, 88]), { metalness: 0.35, roughness: 0.7 }), { parent: mine });
    for (const x of [-1, 1]) { const w = mesh(hf.wheel, iron, { parent: mine }); w.position.set(0, hf.wheelY, x * 1.3); q.spin.push(w); }
    const hallGeo = C.hall(4), slate = std(X.rust(40, [70, 70, 74], [104, 100, 98]), { metalness: 0.2 });
    const halls = [[0.5, -(edge + 13)], [0.4, edge + 12], [0.605, edge + 13], [0.665, -(edge + 12)]];
    for (const [f, lat] of halls) { const g = put(f, lat, 15); mesh(hallGeo.walls, brick, { parent: g }); mesh(hallGeo.roof, slate, { parent: g }); mesh(hallGeo.glass, glass, { parent: g }); }
    const works = put(0.555, -(edge + 20), 24, 0.3), rusty = std(X.rust(41, [66, 44, 38], [150, 82, 50]), { metalness: 0.3, roughness: 0.78 });
    mesh(C.furnace(), rusty, { parent: works });
    { const p = at(works, 0, 0, 37); q.plume(p.x, p.y, p.z, 4.5, 0xcbbdb2); }
    const stack = C.chimney(28);
    for (const [f, lat] of [[0.43, edge + 9], [0.635, edge + 20], [0.7, -(edge + 11)], [0.345, edge + 17]]) {
      const g = put(f, lat, 4); mesh(stack, brick, { parent: g }); q.plume(g.position.x, g.position.y + 28, g.position.z, 2.6);
    }
    // Métro léger : deux viaducs au-dessus de la piste, avec une rame qui passe
    const vt = C.tram(), cream = new T.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.35 }), yellow = new T.MeshStandardMaterial({ color: 0xf2b11f, roughness: 0.4 });
    for (const f of [0.115, 0.9]) {
      const s = f * L, p = track.point(s), g = new T.Group();
      g.position.copy(p); g.rotation.y = track.heading(s); group.add(g);
      mesh(C.viaduct(170, 9.5, [-66, -44, -22, 22, 44, 66].map((x) => x * 0.9)), concrete, { parent: g });
      for (const x of [-60, -40, -20, 20, 40, 60]) { const w = at(g, x, 0); reserve(w.x, w.z, 6); }
      for (let x = -80; x <= 80; x += 10) { const w = at(g, x, 0); reserve(w.x, w.z, 5); }
      const t = new T.Group(); t.position.y = 10.1; g.add(t);
      mesh(vt.body, cream, { parent: t }); mesh(vt.dark, glass, { parent: t }); mesh(vt.band, yellow, { parent: t });
      q.movers.push((time) => { t.position.x = 68 * Math.sin(time * 0.17 + f * 9); });
    }
    const stand = put(0.965, edge + 3.4, 4.5), cs = C.chipStand();
    mesh(cs.body, new T.MeshStandardMaterial({ color: 0xc62f2a, roughness: 0.45 }), { parent: stand }); mesh(cs.fries, new T.MeshStandardMaterial({ color: 0xf6c744, roughness: 0.6 }), { parent: stand });
    const stripes = X.panel(64, 16, (g) => { for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#d6322c' : '#fbf5e6'; g.fillRect(i * 32, 0, 32, 16); } });
    mesh(cs.awning, new T.MeshStandardMaterial({ map: stripes, side: T.DoubleSide, roughness: 0.9 }), { parent: stand });
    const chips = X.panel(512, 96, (g, w, hh) => { g.fillStyle = '#fbf1d8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#c62f2a'; g.font = '900 70px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FRITERIE', w / 2, hh / 2 + 4); });
    const chipSign = mesh(new T.PlaneGeometry(4.4, 0.8), new T.MeshStandardMaterial({ map: chips, roughness: 0.6 }), { parent: stand }); chipSign.position.set(0, 3.75, 1.3);

    // Rangées de maisons le long des rues
    const rows = (a, b2, side, gapEvery = 9) => {
      for (let s = a * L, i = 0; s < b2 * L; i++) {
        const lat = side * (edge + 6.7), inner = 1 - lat * track.curvature(s); // la rue s'ouvre à l'extérieur des virages
        s += 6.03 / Math.max(0.35, inner);
        if (i % gapEvery === gapEvery - 1) continue;
        const p = q.beside(s / L, lat);
        if (Math.abs(track.curvature(s)) > 1 / 42 || track.distance(p.x, p.z) < edge + 6.2 || p.y < -0.9 || !free(p.x, p.z, 3.4)) continue;
        homes.push({ ...p, y: p.y - 0.15, sy: 0.94 + 0.13 * r() }); reserve(p.x, p.z, 1);
      }
    };
    rows(0.0, 0.235, 1); rows(0.0, 0.235, -1); rows(0.285, 0.34, 1); rows(0.285, 0.34, -1); rows(0.815, 1, 1); rows(0.815, 0.995, -1); rows(0.36, 0.39, -1); rows(0.71, 0.74, 1);
    deal(homes, 4).forEach((list, i) => scatter(h.facade, std(X.facade(brickBase[i], doors[i], 80 + i)), list, { tint: 0.18 }));
    scatter(h.walls, brick, homes, { tint: 0.2 }); scatter(h.roof, tiles, homes, { tint: 0.3 }); scatter(h.trim, trim, homes);
    // Fresques de bande dessinée sur des pignons aveugles
    ['BOUM !', 'POM !', 'POSTO !', 'GLOUP !'].forEach((word, i) => {
      const art = X.panel(512, 384, (g, w, hh) => {
        g.fillStyle = ['#2d7fb8', '#e9b52c', '#b83a66', '#3f9a5c'][i]; g.fillRect(0, 0, w, hh);
        g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) { g.beginPath(); g.arc(x * 17 + (y % 2) * 8, y * 17, 4.5, 0, 7); g.fill(); }
        g.save(); g.translate(w / 2, hh / 2); g.beginPath();
        for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.283, d = k % 2 ? 1 : 0.72; g.lineTo(Math.cos(a) * 235 * d, Math.sin(a) * 172 * d); }
        g.closePath(); g.fillStyle = '#fff6da'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#1b1716'; g.stroke();
        g.rotate(-0.12); g.font = '900 92px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 20; g.lineJoin = 'round'; g.strokeText(word, 0, 0); g.fillStyle = '#e4392f'; g.fillText(word, 0, 0); g.restore();
      });
      const f = [0.135, 0.205, 0.875, 0.31][i], g = put(f, (i % 2 ? 1 : -1) * (edge + 3.2), 2);
      const wall = mesh(C.block(9.6, 7.4, 0.7, 0, 3.6, 0), brick, { parent: g }); wall.castShadow = true;
      const pic = mesh(new T.PlaneGeometry(8.4, 6.2), new T.MeshStandardMaterial({ map: art, roughness: 0.95 }), { parent: g }); pic.position.set(0, 3.8, 0.37);
    });
    // Réverbères
    const lm = C.lamp(), lamps = [];
    for (const [a, b2] of [[0.01, 0.23], [0.29, 0.72], [0.82, 0.995]]) for (let s = a * L, i = 0; s < b2 * L; s += 26, i++) lamps.push({ ...q.beside(s / L, (i % 2 ? 1 : -1) * (edge + 0.5)) });
    scatter(lm.post, iron, lamps); scatter(lm.bulb, new T.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc56a, emissiveIntensity: 1.6 }), lamps, { cast: false });
    // Péniches sur la Sambre
    const bg = C.barge();
    for (const [x, col] of [[-78, 0x2b4a6b], [15, 0x6b2b2b], [92, 0x2f5a44]]) {
      const g = new T.Group(); g.position.set(x, def.water + 0.35, 2 + 9 * Math.sin(x / 70)); g.rotation.y = -Math.atan(9 / 70 * Math.cos(x / 70)); group.add(g);
      mesh(bg.hull, std(X.rust(42 + (x & 3), [30, 32, 36], [60, 58, 58]), { color: new T.Color(col).lerp(new T.Color(0xffffff), 0.35) }), { parent: g }); mesh(bg.cabin, cream, { parent: g });
      q.movers.push((t) => { g.position.y = def.water + 0.35 + 0.07 * Math.sin(t * 0.8 + x); g.rotation.z = 0.008 * Math.sin(t * 0.6 + x); });
    }
    // Bouleaux et buissons, qui recolonisent les terrils
    const ok = (x, z) => free(x, z, 3), birch = N.solid(X.bark([196, 192, 184], [238, 234, 226], 9)), leaf = N.foliage(X.leafCluster([[128, 142, 62], [156, 160, 74], [104, 122, 56]], { seed: 75, len: 34, count: 110 }));
    deal(spots(230 * many, edge + 5, 95, { gap: 5, s: [0.7, 1.25], ok }), 3).forEach((list, i) => {
      const t = N.broadTree(160 + i, { h: 8.5 + i, radius: 0.22, spread: 2.3, blobs: 6, cards: 26, size: 1.9 });
      scatter(t.wood, birch, list); scatter(t.leaves, leaf, list, { tint: 0.3 });
    });
    deal(spots(280 * many, edge + 1.5, 70, { gap: 2.4, s: [0.6, 1.3], ok }), 3).forEach((list, i) => scatter(N.bush(170 + i, { radius: 1.1 }), leaf, list, { tint: 0.35 }));
    const wild = (x, z, y, d) => ok(x, z) && (d > half + 6.2 || track.project(x, z).s / L > 0.33 && track.project(x, z).s / L < 0.8);
    scatter(N.grassTuft(1, 0.7), N.foliage(X.tuft([[134, 138, 70], [168, 156, 92]], { seed: 76 }), { sway: 0.16 }), spots(4500 * many, half + 1, 34, { s: [0.55, 1.25], ok: wild }), { cast: false, tint: 0.35 });
    scatter(N.grassTuft(1, 0.95), N.foliage(X.tuft([[122, 132, 66]], { seed: 77, blades: 26, flowers: [[246, 214, 70], [200, 120, 210]] }), { sway: 0.16 }), spots(350 * many, half + 1.6, 34, { ok: wild }), { cast: false });
    // Bordures en pierre le long de la zone industrielle
    const kerbs = [];
    for (let s = 0.33 * L; s < 0.735 * L; s += 2.1) for (const side of [-1, 1]) kerbs.push(q.beside(s / L, side * (edge + 0.2)));
    scatter(C.block(1.9, 0.6, 0.35, 0, 0.2, 0, { r: 0.1 }), concrete, kerbs, { tint: 0.25 });
  },
};
