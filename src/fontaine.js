// La fontaine Mathilde, d'après des photos : bassin rond à large margelle, eau turquoise et pièces au fond,
// dallage irrégulier, coin de murs en moellons avec une baie à grille. Et la truite de la légende, son anneau d'or dans la bouche.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

// La truite, tête vers +z, 2,6 m : une vraie truite est plus petite, mais on doit la voir du kart
function truite({ N, X, r }) {
  const g = new THREE.Group(), body = new N.Shape(), stations = [[-1.2, 0.1], [-0.95, 0.15], [-0.6, 0.27], [-0.15, 0.39], [0.3, 0.42], [0.68, 0.36], [0.95, 0.27], [1.12, 0.17], [1.2, 0.09]];
  const flat = (k, a) => 1 / Math.hypot(Math.cos(a) / 0.62, Math.sin(a)); // plus haute que large
  body.tube(stations.map(([z]) => V(0, 0.05 * Math.cos(z * 1.6), z)), stations.map(([, d]) => d), 18, { scale: 2.42, swell: flat, caps: true });
  const skin = X.panel(256, 512, (c, w, h) => { // u : tour du corps, le dos à 0,25 ; la tête en haut
    const k = c.createLinearGradient(0, 0, w, 0);
    for (const [u, col] of [[0, '#c99a3c'], [0.12, '#7d7a34'], [0.25, '#4b5226'], [0.38, '#7d7a34'], [0.5, '#c99a3c'], [0.62, '#f0d58c'], [0.75, '#fff3d2'], [0.88, '#f0d58c'], [1, '#c99a3c']]) k.addColorStop(u, col);
    c.fillStyle = k; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const u = 0.02 + r() * 0.46, v = 0.16 + r() * 0.76; c.fillStyle = '#2a2a18'; c.beginPath(); c.arc(u * w, v * h, 3 + r() * 4, 0, 7); c.fill(); }
    for (let i = 0; i < 9; i++) for (const u of [0.965, 0.535]) { const y = (0.24 + i * 0.075) * h, x = (u + (i % 2 ? 0.02 : -0.02)) * w; c.fillStyle = '#ffe9b8'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = '#d8321e'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(60,50,20,.55)'; c.lineWidth = 4; for (const u of [0, 0.5, 1]) { c.beginPath(); c.arc(u * w, 0.1 * h, 44, 0.5, 2.6); c.stroke(); } // ouïes
  });
  const add = (geo, mat, parent = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m; };
  add(body.build(), new THREE.MeshStandardMaterial({ map: skin, roughness: 0.25, metalness: 0.15, envMapIntensity: 1.6 }));
  const fin = new THREE.MeshStandardMaterial({ color: 0xc08a34, roughness: 0.45, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x5a1f1a, roughness: 0.6 }), lip = new THREE.MeshStandardMaterial({ color: 0xb98a3e, roughness: 0.35 });
  // Nageoires dans le plan yz ; pts : [z, y]
  const plate = (pts) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 1 }).translate(0, 0, -0.015).rotateY(-Math.PI / 2); };
  add(plate([[0.35, 0.36], [0.22, 0.74], [-0.02, 0.66], [-0.2, 0.33]]), fin); add(plate([[-0.62, 0.22], [-0.8, 0.4], [-0.85, 0.17]]), fin); add(plate([[-0.4, -0.25], [-0.68, -0.6], [-0.8, -0.2]]), fin);
  for (const s of [-1, 1]) { const m = add(plate([[0.62, -0.12], [0.3, -0.5], [0.12, -0.42], [0.4, -0.1]]), fin); m.position.x = s * 0.2; m.rotation.z = s * 0.75; }
  const tail = new THREE.Group(); tail.position.z = -1.15; g.add(tail);
  add(plate([[0.08, 0.1], [-0.3, 0.3], [-0.72, 0.62], [-0.5, 0.02], [-0.72, -0.56], [-0.3, -0.26], [0.08, -0.08]]), fin, tail);
  // Gueule ouverte, qui serre l'anneau
  const jaw = (y, tilt, k) => { const m = add(new THREE.SphereGeometry(0.17, 14, 10).scale(0.8, 0.36, 1.35 * k), lip); m.position.set(0, y, 1.2); m.rotation.x = tilt; };
  jaw(0.12, -0.28, 1); jaw(-0.12, 0.42, 0.92); add(new THREE.SphereGeometry(0.13, 12, 9).scale(0.8, 0.8, 1), dark).position.set(0, 0, 1.17);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.115, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.2 })).position.set(s * 0.17, 0.15, 0.93);
    add(new THREE.SphereGeometry(0.07, 12, 9), new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.1 })).position.set(s * 0.232, 0.16, 0.97);
  }
  const ring = add(new THREE.TorusGeometry(0.4, 0.085, 12, 36).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc62e, metalness: 0.9, roughness: 0.16, emissive: 0x8a5200, emissiveIntensity: 0.75, envMapIntensity: 3 }));
  ring.position.set(0, 0, 1.68);
  return { g, tail };
}

// cx, cz : centre du bassin ; outils : formes communes de abbaye.js
export function fontaine(q, { std, weather, join, lathe, box, wall, ogive, cx, cz }) {
  const { N, X, mesh, scatter, track, r, group, movers, LOW } = q, T = THREE, g = new T.Group(), y0 = track.terrain(cx, cz);
  g.position.set(cx, y0, cz); group.add(g);
  const add = (geo, mat, o) => mesh(geo, mat, { parent: g, ...o });
  const rubble = N.solid(X.cells([[214, 186, 128], [190, 164, 116], [160, 146, 118], [226, 200, 146], [140, 130, 112]], [196, 182, 150], { fx: 9, fy: 16, gap: 0.11, seed: 131 }), { side: T.DoubleSide });
  const flags = N.solid(X.cells([[206, 188, 148], [190, 174, 140], [220, 204, 164]], [236, 222, 188], { fx: 5, fy: 5, gap: 0.05, seed: 132, relief: 1.4 })), cut = N.solid(X.rough([168, 156, 130], [222, 210, 180], { freq: 6, seed: 133, relief: 1.6 }));

  // --- Dallage, puis bassin : marche basse, margelle arrondie, paroi qui descend sous l'eau
  const R = 3.75;
  add(weather(lathe([[6.9, -0.8], [6.8, 0.1], [6.7, 0.14], [0, 0.14]], 40), { moss: 0.12, tile: 6 }), flags, { cast: false });
  add(weather(lathe([[R + 1.15, 0], [R + 1.15, 0.42], [R + 1.08, 0.5], [R + 0.86, 0.52], [R + 0.84, 0.72], [R + 0.74, 0.88], [R + 0.5, 0.96], [R + 0.22, 0.93], [R + 0.05, 0.8], [R, 0.6], [R, 0.1]], 48), { moss: 0.45 }), cut);
  const joints = []; for (let i = 0; i < 18; i++) joints.push(box(0.5, 0.02, 0.03, R + 0.44, 0.945, 0).rotateY(i / 18 * TAU)); // pierres de la margelle
  add(join(joints, { moss: 0 }), new T.MeshStandardMaterial({ color: 0x8d8168, roughness: 1 }), { cast: false });
  const bed = X.panel(512, 512, (c, w, h) => {
    const k = c.createRadialGradient(w * 0.55, h * 0.42, 20, w / 2, h / 2, w / 2);
    k.addColorStop(0, '#86ecd9'); k.addColorStop(0.45, '#46b9a6'); k.addColorStop(0.8, '#2f8069'); k.addColorStop(1, '#1f4c3a'); c.fillStyle = k; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { c.fillStyle = ['rgba(28,80,58,.3)', 'rgba(150,250,230,.28)', 'rgba(120,130,60,.28)'][i % 3]; c.beginPath(); c.ellipse(r() * w, r() * h, 2 + r() * 11, 2 + r() * 6, r() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 170; i++) { const a = r() * TAU, d = Math.sqrt(r()) * w * 0.4; c.fillStyle = ['#ffe08a', '#e8a35a', '#f4f4ea'][i % 3]; c.beginPath(); c.ellipse(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 3.6, 2.8, a, 0, 7); c.fill(); } // pièces jetées par les visiteurs
  });
  add(new T.CircleGeometry(R + 0.02, 40).rotateX(-Math.PI / 2).translate(0, 0.2, 0), new T.MeshStandardMaterial({ map: bed, roughness: 0.8, emissive: 0xffffff, emissiveMap: bed, emissiveIntensity: 0.22 }), { cast: false });
  const n = X.waterNormals(), level = 0.62; n.repeat.set(2, 2);
  const water = add(new T.CircleGeometry(R + 0.02, 40).rotateX(-Math.PI / 2).translate(0, level, 0), new T.MeshStandardMaterial({ color: 0x9fe6dc, roughness: 0.06, normalMap: n, normalScale: new T.Vector2(0.35, 0.35), transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 2.4 }), { cast: false }); water.renderOrder = 3;

  // --- Le coin de murs, au nord et à l'est : ouvert vers la route qui arrive du cloître
  const zN = -6.7, xE = 7, H = 6.6, at = (geo, x, z, ry, mat) => { const m = add(geo, mat); m.position.set(x, 0, z); m.rotation.y = ry; return m; };
  const bay = (w, y) => [[-w, y], [-w, 4], ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [Math.cos(a) * w, 4 + Math.sin(a) * w * 0.8]; }), [w, 4], [w, y]].map(([x, h]) => [x - 0.8, h]);
  at(weather(wall(-6.4, xE + 0.5, (x) => H + 0.4 * Math.sin(x), 1, { holes: [bay(1.8, 1.7)], seed: 31 }), { tile: 3.6, moss: 0.35 }), 0, zN, 0, rubble);
  at(weather(wall(-6.8, 1.2, (x) => H - 0.2 - (x > -3 ? (x + 3) * 0.7 : 0), 1, { holes: [ogive(0.32, 4, 4.4, 3, -3)], seed: 32 }), { tile: 3.6, moss: 0.35 }), xE, 0, -Math.PI / 2, rubble);
  // Encadrement en pierre de taille, appui et banc
  const frame = new T.Shape(), out = bay(2.3, 1.4), hole = new T.Path(); out.forEach(([x, y], i) => frame[i ? 'lineTo' : 'moveTo'](x, y)); bay(1.8, 1.7).forEach(([x, y], i) => hole[i ? 'lineTo' : 'moveTo'](x, y)); frame.closePath(); hole.closePath(); frame.holes.push(hole);
  at(join([new T.ExtrudeGeometry(frame, { depth: 1.3, bevelEnabled: false }).translate(0, 0, -0.62), box(4.9, 0.28, 1.6, -0.8, 1.5, 0.15), box(5, 1.35, 1.35, -0.8, 0.6, 0.1)]), 0, zN, 0, cut);
  at(join([box(1, 0.75, 4.6, 0, 0.35, 0)]), xE - 0.95, -3.6, 0, cut);
  const iron = new T.MeshStandardMaterial({ color: 0x22262a, metalness: 0.6, roughness: 0.5 }), bars = [];
  for (const x of [-0.9, 0, 0.9]) bars.push(box(0.1, 3.75 + (x ? 0 : 0.2), 0.1, x - 0.8, 3.5, 0));
  for (const y of [2.35, 3.2, 4.05, 4.9]) { bars.push(box(y > 4.5 ? 2.7 : 3.5, 0.1, 0.1, -0.8, y, 0)); for (const x of [-0.9, 0, 0.9]) bars.push(new T.OctahedronGeometry(0.13).translate(x - 0.8, y, 0.06)); }
  at(join(bars, { moss: 0 }), 0, zN + 0.3, 0, iron);
  // Verdure derrière la grille, herbes au sommet des murs
  const green = X.panel(256, 256, (c, w, h) => { c.fillStyle = '#29491a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = ['#4f8a2a', '#7fb63c', '#36641f', '#a4cc52'][i % 4]; c.beginPath(); c.ellipse(r() * w, r() * h, 3 + r() * 6, 2 + r() * 3, r() * 3, 0, 7); c.fill(); } });
  at(new T.PlaneGeometry(3.7, 4.2).translate(-0.8, 3.6, 0), 0, zN - 0.35, 0, new T.MeshStandardMaterial({ map: green, roughness: 1, side: T.DoubleSide }));
  const tufts = [], blades = N.foliage(X.tuft([[122, 146, 62], [176, 164, 92]], { seed: 134, flowers: [[250, 214, 70]] }), { sway: 0.14 });
  for (let i = 0; i < 26; i++) tufts.push({ x: cx - 6 + i * 0.52, y: y0 + H - 0.1 + 0.4 * Math.sin(-6 + i * 0.52), z: cz + zN + (r() - 0.5) * 0.5, ry: r() * 6, s: 0.55 + r() * 0.4 });
  for (let i = 0; i < 9; i++) tufts.push({ x: cx + xE + (r() - 0.5) * 0.4, y: y0 + H - 0.4, z: cz - 6.4 + i * 0.42, ry: r() * 6, s: 0.55 + r() * 0.4 });
  for (let i = 0; i < 16; i++) { const a = r() * TAU; tufts.push({ x: cx + Math.cos(a) * 5.05, y: y0 + 0.1, z: cz + Math.sin(a) * 5.05, ry: r() * 6, s: 0.25 + r() * 0.25 }); }
  scatter(N.grassTuft(1, 0.9), blades, tufts, { cast: false });

  // --- La truite : un bond toutes les trois secondes et demie, chaque fois dans une autre direction
  const { g: fish, tail } = truite(q), leap = new T.Group(); leap.add(fish); g.add(leap); fish.scale.setScalar(1.25);
  const CYCLE = 3.4, AIR = 1.55, HIGH = 4.3, FAR = 2.15, dirs = [0.65, 1.35, 0.15, -2.2, 0.95], drops = LOW ? 10 : 18;
  const wave = [0, 1, 2].map(() => { const m = add(new T.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xe8fffb, transparent: true, depthWrite: false }), { cast: false, receive: false }); m.renderOrder = 4; return m; });
  const spray = new T.InstancedMesh(new T.SphereGeometry(0.1, 7, 6), new T.MeshStandardMaterial({ color: 0xd9fbff, roughness: 0.05, envMapIntensity: 2.5 }), drops * 2); spray.frustumCulled = false; g.add(spray);
  const jet = Array.from({ length: drops * 2 }, () => [r() * TAU, 0.5 + r() * 1.3, 3.2 + r() * 3.4]), M = new T.Matrix4();
  movers.push((t) => {
    n.offset.set(t * 0.03, t * 0.045);
    const turn = Math.floor(t / CYCLE), u = t - turn * CYCLE, dir = dirs[turn % dirs.length], k = u / AIR, s = Math.sin(dir), c = Math.cos(dir);
    leap.rotation.y = dir;
    fish.visible = k < 1;
    if (k < 1) { // une parabole, le nez dans le sens du mouvement
      fish.position.set(0, level - 1 + (HIGH + 1) * 4 * k * (1 - k), FAR * (2 * k - 1));
      fish.rotation.set(-Math.atan2((HIGH + 1) * 4 * (1 - 2 * k), FAR * 2), 0, 0.25 * Math.sin(k * 9));
      tail.rotation.y = 0.55 * Math.sin(t * 21);
    }
    // Éclaboussures à la sortie de l'eau, puis au plongeon
    const t0 = 0.06 * AIR, t1 = 0.94 * AIR;
    for (let i = 0; i < drops * 2; i++) {
      const last = i >= drops, a = u - (last ? t1 : t0), [ang, out, up] = jet[i], z = (last ? 1 : -1) * FAR * 0.86, y = level + up * a - 6.5 * a * a, on = a > 0 && y > level;
      M.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).setPosition(s * z + Math.cos(ang) * out * a, on ? y : 0, c * z + Math.sin(ang) * out * a); spray.setMatrixAt(i, M);
    }
    spray.instanceMatrix.needsUpdate = true;
    wave.forEach((m, i) => {
      const a = u - (i ? t1 + (i - 1) * 0.28 : t0), z = (i ? 1 : -1) * FAR * 0.86, size = 0.3 + a * 1.25; m.visible = a > 0 && size < R - FAR * 0.86;
      m.position.set(s * z, level + 0.02, c * z); m.scale.set(size, 1, size); m.material.opacity = 0.75 * Math.max(0, 1 - a / 1.15);
    });
  });
}
