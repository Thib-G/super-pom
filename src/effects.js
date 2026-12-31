import * as THREE from 'three';

import { TEXTE } from './polices.js';
import { LOW, panel, puff as puffMap } from './textures.js';

const MAX = 700, PUFFS = LOW ? 36 : 80;

export function createEffects(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, LOW ? 1 : 2), new THREE.MeshBasicMaterial(), MAX);
  mesh.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color();
  const parts = [];
  for (let i = 0; i < MAX; i++) {
    parts.push({ life: 0, max: 1, size: 0, p: new THREE.Vector3(), v: new THREE.Vector3() });
    mesh.setMatrixAt(i, zero);
    mesh.setColorAt(i, color);
  }
  scene.add(mesh);

  // Lumière permanente (éteinte) : en ajouter une en jeu recompilerait les shaders
  const light = new THREE.PointLight(0xffc040, 0, 18);
  scene.add(light);

  const rings = [], sphereGeo = new THREE.SphereGeometry(1, 20, 14), ringGeo = new THREE.TorusGeometry(1, 0.07, 6, 40);
  ringGeo.rotateX(Math.PI / 2);
  // Croissant de lame, à plat, tourné vers +Z : large au milieu, en pointe aux deux bouts
  const lame = new THREE.Shape(), CROC = 1.75;
  for (let i = 0; i <= 40; i++) { const a = -CROC + CROC * i / 20; lame[i ? 'lineTo' : 'moveTo'](Math.sin(a), Math.cos(a)); }
  for (let i = 40; i >= 0; i--) { const a = -CROC + CROC * i / 20, r = 1 - 0.42 * Math.cos(a / CROC * Math.PI / 2); lame.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
  const lameGeo = new THREE.ShapeGeometry(lame).rotateX(Math.PI / 2);
  const zig = new THREE.CatmullRomCurve3([[0, 5], [0.9, 2.6], [-0.7, 1.4], [0.6, -1.2], [-0.5, -2.4], [0.1, -5]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.05), boltGeo = new THREE.TubeGeometry(zig, 30, 0.14, 6);
  let next = 0;
  const m4 = new THREE.Matrix4(), stretch = new THREE.Vector3();

  // Nuages de fumée : des images toujours tournées vers la caméra
  const smoke = puffMap(), clouds = Array.from({ length: PUFFS }, () => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false, opacity: 0 }));
    m.visible = false; m.renderOrder = 5; scene.add(m);
    return { m, t: 1, max: 1, size: 1, v: new THREE.Vector3() };
  });
  let cloud = 0;
  function puff(pos, hex, count, size, rise = 1.6, spread = 3, life = 1) {
    for (let i = 0; i < (LOW ? Math.ceil(count / 2) : count); i++) {
      const c = clouds[cloud++ % PUFFS];
      c.t = 0; c.max = (0.55 + Math.random() * 0.5) * life; c.size = size * (0.7 + Math.random() * 0.6);
      c.v.randomDirection().multiplyScalar(spread * Math.random()); c.v.y = Math.abs(c.v.y) * 0.5 + rise;
      c.m.position.copy(pos); c.m.material.color.set(hex); c.m.material.rotation = Math.random() * 6.3;
      c.m.visible = true;
    }
  }

  // Champignon atomique de dessin animé, peint une fois : base, pied, collerette et gros chapeau, cernés de brun
  let atome; const bombes = [];
  const peindre = () => panel(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    const ronds = [[90, 468, 34], [150, 455, 46], [215, 462, 44], [297, 462, 44], [362, 455, 46], [422, 468, 34], [256, 205, 120], [120, 215, 74], [392, 215, 74], [165, 140, 82], [347, 140, 82], [256, 105, 92], [75, 235, 46], [437, 235, 46]];
    const pied = () => { g.beginPath(); g.moveTo(196, 250); g.quadraticCurveTo(232, 360, 178, 470); g.lineTo(334, 470); g.quadraticCurveTo(280, 360, 316, 250); g.closePath(); }, col = () => { g.beginPath(); g.ellipse(256, 345, 88, 24, 0, 0, 7); };
    const disque = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    g.lineJoin = 'round'; g.strokeStyle = '#3b2413'; g.lineWidth = 22;
    pied(); g.stroke(); col(); g.stroke(); for (const [x, y, r] of ronds) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    for (const [x, y, r] of ronds.slice(0, 6)) { disque(x, y, r, '#d98a4a'); disque(x - r * 0.12, y - r * 0.16, r * 0.8, '#f2c08a'); }
    pied(); g.fillStyle = '#ff8a2e'; g.fill(); g.save(); pied(); g.clip(); g.fillStyle = '#ffd23d'; g.beginPath(); g.ellipse(250, 360, 30, 150, 0, 0, 7); g.fill(); g.restore();
    col(); g.fillStyle = '#ffb35c'; g.fill();
    for (const [x, y, r] of ronds.slice(6)) disque(x, y, r, '#e8641e');
    for (const [x, y, r] of ronds.slice(6)) disque(x - r * 0.08, y - r * 0.14, r * 0.84, '#ff9a35');
    for (const [x, y, r] of ronds.slice(9, 12)) disque(x - r * 0.15, y - r * 0.25, r * 0.55, '#ffd76a');
    g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#c24c12'; for (const [x, y, r, a] of [[190, 190, 46, 0.3], [322, 200, 50, 0.6], [256, 160, 40, 0.2], [118, 225, 34, 0.5], [398, 228, 34, 0.2]]) { g.beginPath(); g.arc(x, y, r, a, a + 1.9); g.stroke(); }
  });

  // Mots de bande dessinée : BOUM !, GLOUP !... Chaque image n'est peinte qu'une fois
  const painted = {}, words = [];
  function word(pos, text, color, size = 1) {
    if (words.length > 7) return;
    const map = painted[text] ??= panel(512, 192, (g) => {
      g.clearRect(0, 0, 512, 192); g.translate(256, 100); g.rotate(-0.07);
      g.font = `700 116px ${TEXTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 34; g.strokeStyle = '#3b2413'; g.strokeText(text, 0, 0, 440); g.lineWidth = 14; g.strokeStyle = '#fff'; g.strokeText(text, 0, 0, 440); g.fillStyle = color; g.fillText(text, 0, 0, 440);
    });
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    const o = { m, t: 0, size: 2.9 * size, s: 0.01 };
    m.renderOrder = 12; m.position.copy(pos);
    // Taille à l'écran presque constante : ni géant de près, ni illisible de loin
    m.onBeforeRender = (a, b, camera) => { const d = m.position.distanceTo(camera.position) / 11, s = o.s * (d < 1 ? d : Math.sqrt(d)); m.scale.set(s, s * 0.375, 1); m.updateMatrixWorld(); };
    scene.add(m);
    words.push(o);
  }

  // Grain de lumière qui va tout droit de from à to, en time secondes
  function fly(from, to, hex, size, time) {
    const id = next++ % MAX, q = parts[id];
    q.p.copy(from); q.v.copy(to).sub(from).divideScalar(time);
    q.free = true; q.long = 0; q.floor = -1e9; q.life = q.max = time; q.size = size;
    mesh.setColorAt(id, color.set(hex));
    mesh.instanceColor.needsUpdate = true;
  }

  function burst(pos, colors, count, speed, size, up = 1) {
    for (let i = 0; i < count; i++) {
      const id = next++ % MAX, q = parts[id];
      q.p.copy(pos);
      q.floor = pos.y - 1;
      q.v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      q.v.y = Math.abs(q.v.y) * up;
      q.life = q.max = 0.4 + Math.random() * 0.5;
      q.size = size * (0.5 + Math.random()); q.long = 0; q.free = false;
      mesh.setColorAt(id, color.set(colors[i % colors.length]));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function expand(geo, pos, radius, duration, hex, wait = 0) { // wait : départ retardé, en secondes
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.8, depthWrite: false }));
    m.position.copy(pos);
    m.scale.setScalar(0.1);
    m.visible = !wait; m.renderOrder = 3;
    scene.add(m);
    rings.push({ m, radius, duration, t: -wait / duration });
  }

  // Trait de vent, dans le sens de vel
  function wind(pos, vel) {
    const id = next++ % MAX, q = parts[id];
    q.p.copy(pos); q.floor = -1e9;
    q.v.copy(vel).multiplyScalar(0.45);
    q.life = q.max = 0.3; q.size = 0.035; q.long = 34; q.free = false; q.turn = Math.atan2(vel.x, vel.z);
    mesh.setColorAt(id, color.set(0xffffff));
    mesh.instanceColor.needsUpdate = true;
  }

  return {
    burst, wind, puff, word, fly,
    // Anneau au sol
    ring(pos, radius, duration, hex, wait) { const p = pos.clone(); p.y += 0.15; expand(ringGeo, p, radius, duration, hex, wait); },
    // Onde de voix : des bulles et des anneaux qui se suivent
    waves(pos, radius, hex) { for (let i = 0; i < 3; i++) { expand(ringGeo, pos, radius, 0.55, hex, i * 0.13); expand(sphereGeo, pos, radius * 0.8, 0.5, 0xffffff, i * 0.13); rings.at(-1).dim = 0.22; } },
    explosion(pos, radius) {
      puff(pos, 0xffa53d, 6, radius * 0.62, 1.5, 6);
      puff(pos, 0x6e6258, 7, radius * 0.75, 3.2, 5);
      burst(pos, [0xffe14d, 0xff9a2e, 0xffffff, 0xf2c200], 46, 13, 0.2);
      burst(pos, [0x6b5a4a, 0x8f8070], 14, 5, 0.4);
      expand(sphereGeo, pos, radius * 0.7, 0.22, 0xfff0a0);
      expand(ringGeo, pos, radius, 0.35, 0xffb52e);
      light.position.copy(pos).y += 1;
      light.intensity = 220;
    },
    // Coup d'épée : deux croissants, blanc et rouge, dans la direction heading
    tranche(pos, heading, radius) { for (const [k, c, w, y] of [[1, 0xffffff, 0, 0], [0.86, 0xff5a4d, 0.05, -0.12]]) { expand(lameGeo, pos, radius * k, 0.34, c, w); const { m } = rings.at(-1); m.material.side = THREE.DoubleSide; m.rotation.y = heading; m.position.y += y; } },
    // Champignon atomique de dessin animé : un pied, un anneau à la base et un gros chapeau qui monte
    champignon(pos, radius) {
      atome ??= peindre();
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: atome, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
      m.center.set(0.5, 0.06); m.position.copy(pos).y -= 0.4; m.renderOrder = 6;
      scene.add(m); bombes.push({ m, t: 0, size: radius * 1.55 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; puff(new THREE.Vector3(pos.x + Math.cos(a) * radius * 0.6, pos.y + 0.4, pos.z + Math.sin(a) * radius * 0.6), 0xe8cfa6, 1, 2.2, 0.5, 1.5, 1.4); }
      const p = pos.clone(); p.y += 0.3; expand(ringGeo, p, radius * 1.15, 0.6, 0xffffff, 0.08);
    },
    // Éclair : une colonne claire et mince, sans éblouir tout l'écran
    bolt(pos) {
      const p = pos.clone();
      p.y += 5;
      expand(boltGeo, p, 1, 0.45, 0xe8f4ff);
      burst(pos, [0xffffff, 0x9fd0ff], 16, 7, 0.16);
    },
    shockwave(pos, radius) {
      const p = pos.clone();
      p.y += 0.15;
      expand(ringGeo, p, radius, 0.4, 0xffffff);
      expand(ringGeo, p, radius * 0.65, 0.4, 0xffe9b0);
      burst(p, [0xcbb58a, 0xa68f63, 0x8cc152], 40, 10, 0.18, 0.5);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; puff(p.clone().add(new THREE.Vector3(Math.cos(a) * radius * 0.45, 0.3, Math.sin(a) * radius * 0.45)), 0xd9c7a0, 1, radius * 0.34, 1.2, 2); }
    },
    update(dt) {
      light.intensity *= Math.exp(-12 * dt);
      for (const c of clouds) {
        if (!c.m.visible) continue;
        c.t += dt / c.max;
        if (c.t >= 1) { c.m.visible = false; continue; }
        c.m.position.addScaledVector(c.v, dt); c.v.multiplyScalar(Math.exp(-2.5 * dt));
        c.m.scale.setScalar(c.size * (0.45 + 0.9 * Math.sqrt(c.t)));
        c.m.material.opacity = 0.9 * (1 - c.t) ** 1.3;
      }
      for (let i = bombes.length - 1; i >= 0; i--) { // pousse d'un coup, gonfle encore un peu, puis s'efface
        const o = bombes[i]; o.t += dt;
        if (o.t > 1.7) { scene.remove(o.m); o.m.material.dispose(); bombes.splice(i, 1); continue; }
        const k = Math.min(1, o.t / 0.28), s = o.size * (k * (1.8 - 0.8 * k) + 0.1 * o.t);
        o.m.scale.set(s * (0.75 + 0.25 * k), s, 1); o.m.material.opacity = Math.min(1, o.t * 14, (1.7 - o.t) * 2.2);
      }
      for (let i = words.length - 1; i >= 0; i--) { // surgit, dépasse un peu, puis s'efface en montant
        const o = words[i];
        o.t += dt;
        if (o.t > 0.95) { scene.remove(o.m); o.m.material.dispose(); words.splice(i, 1); continue; }
        const k = Math.min(1, o.t / 0.16);
        o.s = o.size * (k < 1 ? k * (1.9 - 0.65 * k) : 1 + 0.25 * Math.exp(-(o.t - 0.16) * 16));
        o.m.position.y += 1.3 * dt;
        o.m.material.opacity = Math.min(1, (0.95 - o.t) * 4);
      }
      parts.forEach((q, i) => {
        if (q.life <= 0) return;
        q.life -= dt;
        if (!q.long && !q.free) q.v.y -= 20 * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.p.y < q.floor) { q.p.y = q.floor; q.v.multiplyScalar(0.6); q.v.y = Math.abs(q.v.y) * 0.4; }
        const s = q.size * Math.max(0, q.life / q.max);
        if (q.long) m4.makeRotationY(q.turn).scale(stretch.set(s, s, s * q.long)); else m4.makeScale(s, s, s);
        mesh.setMatrixAt(i, m4.setPosition(q.p));
      });
      mesh.instanceMatrix.needsUpdate = true;
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += dt / r.duration;
        if (r.t < 0) continue;
        r.m.visible = true;
        if (r.t >= 1) {
          scene.remove(r.m);
          r.m.material.dispose();
          rings.splice(i, 1);
          continue;
        }
        r.m.scale.setScalar(r.radius * (1 - (1 - r.t) ** 3));
        r.m.material.opacity = (r.dim ?? 0.8) * (1 - r.t);
      }
    },
  };
}
