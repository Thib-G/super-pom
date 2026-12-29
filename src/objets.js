// Les objets des caisses : on en garde un seul, et on s'en sert quand on veut.
// Tout hasard passe par hasard() ; seuls les effets visuels utilisent Math.random.
import * as THREE from 'three';
import { Shape } from './nature.js';
import { hasard } from './hasard.js';
import { sounds } from './audio.js';

// chances : selon la place, [1er, 2e et 3e, 4e et 5e, 6e]
export const OBJETS = {
  piment: { icon: '🌶️', nom: 'Piment', chances: [1, 3, 4, 5] },
  coeur: { icon: '❤️', nom: 'Cœur', chances: [3, 2, 1, 1] },
  miel: { icon: '🍯', nom: 'Miel', chances: [4, 2, 1, 0] },
  abeille: { icon: '🐝', nom: 'Abeille', chances: [0, 3, 3, 3] },
  voix: { icon: '📢', nom: 'Grosse voix', chances: [3, 1.5, 1, 1] },
  orage: { icon: '⛈️', nom: 'Orage', chances: [0, 0, 0.6, 2] },
};
export const NOMS = Object.keys(OBJETS);

// Réglages. slow : le kart va moins vite ; slip : il glisse. En secondes, sauf mention
export const O = {
  piment: 1.8,
  honeySlow: 1.5, honeySlip: 1.9, honeyLife: 16, honeyRadius: 2.1, honeyMax: 12,
  beeSpeed: 43, beeLife: 9, beeWarn: 60, // vitesse en m/s, avertissement en mètres
  shoutRadius: 13, shoutPush: 11, shoutBee: 26,
  stormSlow: 2.2,
};

let bee, honey;
function beeMesh() {
  if (!bee) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), body = new Shape(), pts = [], radii = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push(V(0, 0.06 * Math.sin(t * 3), 0.62 - 1.3 * t)); radii.push(t < 0.3 ? 0.02 + 0.31 * Math.sin((t / 0.3) * 2.75) ** 0.6 : t > 0.96 ? 0.02 : 0.06 + 0.4 * Math.sin(((t - 0.3) / 0.7) * 2.75 + 0.35)); }
    body.tube(pts, radii, 30, { caps: true, swell: (k, a) => 1 + 0.035 * Math.sin(a * 11 + k * 40), shade: (k) => (k > 0.94 ? [0.1, 0.06, 0.03] : k < 0.3 ? [0.9, 0.55, 0.12] : Math.sin(k * 27) > 0.1 ? [0.12, 0.07, 0.04] : [1, 0.72, 0.08]) });
    for (const s of [-1, 1]) { // antennes
      const a = [], r = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; a.push(V(s * (0.08 + 0.16 * t), 0.2 + 0.32 * Math.sin(t * 1.7), 0.42 + 0.26 * t)); r.push(i === 8 ? 0.045 : 0.018); }
      body.tube(a, r, 6, { caps: true, shade: 0.1 });
    }
    const wing = new Shape(), w = [], q = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; w.push(V(0.1 + 0.85 * t, 0.12 * Math.sin(t * 2.6), -0.18 * t)); q.push(0.04 + 0.23 * Math.sin(t * 2.9) ** 0.8); }
    wing.tube(w, q, 14, { caps: true });
    const eye = new THREE.SphereGeometry(0.095, 14, 10).scale(0.8, 1.15, 0.7);
    bee = { body: body.build(), wing: wing.build().scale(1, 0.12, 1), eye, fur: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), film: new THREE.MeshStandardMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.6, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide }), black: new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.15 }) };
  }
  const g = new THREE.Group(), body = new THREE.Mesh(bee.body, bee.fur);
  body.castShadow = true;
  g.add(body);
  g.wings = [-1, 1].map((s) => { const m = new THREE.Mesh(bee.wing, bee.film); m.position.set(s * 0.1, 0.3, 0); m.scale.x = s; g.add(m); return m; });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(bee.eye, bee.black); m.position.set(s * 0.19, 0.1, 0.5); g.add(m); }
  g.scale.setScalar(1.1);
  return g;
}
// Flaque aux bords irréguliers, qui épouse la route
function honeyMesh(track, s, lat, turn) {
  honey ??= new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, clearcoat: 0.6, transparent: true, opacity: 0.94, emissive: 0x2e1200, envMapIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -5 });
  const rings = 6, seg = 40, p = [], tint = [], index = [], at = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * Math.PI * 2, k = i / rings, r = O.honeyRadius * k * (1 + k * (0.13 * Math.sin(a * 3 + turn) + 0.09 * Math.sin(a * 5 - turn * 2)));
    track.point(s + Math.sin(a) * r, lat + Math.cos(a) * r, at);
    p.push(at.x, track.ground(track.project(at.x, at.z), at.x, at.z) + 0.05 + 0.13 * Math.sqrt(Math.max(0, 1 - k * k)), at.z);
    const c = 1 - 0.62 * k * k * k; tint.push(0.95 * c + 0.05, 0.42 * c * c, 0.015);
    if (i < rings && j < seg) { const b = i * (seg + 1) + j; index.push(b, b + 1, b + seg + 1, b + 1, b + seg + 2, b + seg + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(index); g.computeVertexNormals();
  const n = g.attributes.normal;
  if (n.getY(seg + 2) < 0) { for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]]; g.setIndex(index); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, honey);
  m.receiveShadow = true; m.renderOrder = 4;
  return m;
}

// game : ce que la course prête aux objets
export function createObjets({ group, track, effects, karts, monsters, bananas, ahead, turbo, hit, say, shake, isPlayer, loud, heartsMax }) {
  const bees = [], puddles = [];
  const lift = (v, y) => v.clone().setY(v.y + y);
  const drop = (list, i) => { const [o] = list.splice(i, 1); group.remove(o.mesh); if (list === puddles) o.mesh.geometry.dispose(); return o; };
  const immune = (k) => k.posto > 0 || k.finished > 0;
  // Le kart juste devant au classement
  const target = (k) => karts.find((o) => o.place === k.place - 1 && !o.finished) ?? null;

  function slow(k, time, slip = 0) {
    if (immune(k) || k.safe > 0) return false;
    k.slow = Math.max(k.slow, time); k.slip = Math.max(k.slip, slip); k.boost = 0;
    return true;
  }

  const use = {
    piment(k) {
      turbo(k, O.piment, isPlayer(k) && 'Ça piiique !');
      k.hot = O.piment;
      loud(k, 'fire');
      effects.word(lift(k.pos, 3.2), 'ÇA PIQUE !', '#ff5a3d', 1.1);
      effects.burst(lift(k.pos, 1), [0xff3b1f, 0xff8a1f, 0xffe14d], 26, 8, 0.2);
    },
    coeur(k) {
      if (k.hearts >= heartsMax) { if (isPlayer(k)) { say('Tu as déjà 3 cœurs'); sounds.miss(); } return false; }
      k.hearts++;
      effects.burst(lift(k.pos, 1.5), [0xff4d5e, 0xffb3bb], 20, 6, 0.16);
      if (isPlayer(k)) { say('♥ +1 cœur'); sounds.heart(); }
    },
    miel(k) {
      let s = k.proj.s - 5.5;
      for (let i = 0; i < 20 && [-2.5, 0, 2.5].some((d) => track.gapAt(track.wrapS(s + d))); i++) s -= 2; // jamais au-dessus d'une crevasse
      s = track.wrapS(s);
      const lat = Math.max(-track.half + 1.6, Math.min(track.half - 1.6, k.proj.lat)), pos = track.point(s, lat);
      if (puddles.length >= O.honeyMax) drop(puddles, 0);
      const mesh = honeyMesh(track, s, lat, s);
      group.add(mesh);
      puddles.push({ mesh, s, lat, pos, age: 0, owner: k });
      loud(k, 'honey');
      effects.word(lift(pos, 1.4), 'SPLOTCH !', '#ffb52e');
    },
    abeille(k) {
      const to = target(k);
      if (!to) { if (isPlayer(k)) { say('Personne à poursuivre !'); sounds.miss(); } return false; }
      const mesh = beeMesh();
      mesh.position.copy(k.pos).y += 2.4;
      group.add(mesh);
      bees.push({ mesh, owner: k, to, s: k.proj.s + 2, lat: k.proj.lat, y: k.pos.y + 2.4, age: 0, buzz: 0, warned: false });
      loud(k, 'release');
      effects.word(lift(k.pos, 3.6), 'BZZZ !', '#ffe14d');
      if (isPlayer(k)) say(`🐝 Attaque ${to.name} !`);
    },
    voix(k) {
      effects.shockwave(k.pos, O.shoutRadius);
      effects.waves(lift(k.pos, 1.2), O.shoutRadius, 0x7fe0ff);
      effects.word(lift(k.pos, 3.8), 'HÉÉÉ HO !', '#7fe0ff', 1.5);
      effects.burst(lift(k.pos, 1.5), [0xffffff, 0x7fe0ff, 0xffe14d], 18, 13, 0.12);
      loud(k, 'shout');
      if (isPlayer(k)) shake(0.5);
      const far = (p) => Math.hypot(p.x - k.pos.x, p.z - k.pos.z);
      for (const o of karts) {
        const d = far(o.pos);
        if (o === k || d > O.shoutRadius || immune(o)) continue;
        const f = O.shoutPush * (1.2 - d / O.shoutRadius) / Math.max(1, d);
        o.vel.x += (o.pos.x - k.pos.x) * f; o.vel.z += (o.pos.z - k.pos.z) * f;
        o.boost = 0; o.slip = Math.max(o.slip, 0.5);
      }
      for (const m of monsters.list) if (monsters.isAlive(m) && far(m.pos) < O.shoutRadius) monsters.fling(m, k.pos, 9, false);
      for (let i = bees.length - 1; i >= 0; i--) if (bees[i].owner !== k && far(bees[i].mesh.position) < (bees[i].to === k ? O.shoutBee : O.shoutRadius)) pop(i);
      for (let i = puddles.length - 1; i >= 0; i--) if (far(puddles[i].pos) < O.shoutRadius) drop(puddles, i);
      bananas.sweep(k.pos, O.shoutRadius, k, (p) => effects.burst(p, [0xffe14d, 0xffffff], 10, 6, 0.14));
    },
    orage(k) {
      let n = 0;
      for (const o of karts) if (o.place < k.place && slow(o, O.stormSlow)) {
        n++;
        effects.bolt(o.pos);
        effects.puff(lift(o.pos, 6), 0x59617a, 7, 4, 0.2, 3);
        effects.word(lift(o.pos, 3), 'CRAC !!', '#9fd0ff', 1.2);
        if (isPlayer(o)) { say('Un orage !'); shake(0.4); }
      }
      if (isPlayer(k)) say(n ? 'Orage sur les premiers !' : 'L’orage n’a touché personne');
      sounds.thunder();
    },
  };
  function pop(i) {
    const b = drop(bees, i);
    effects.burst(b.mesh.position, [0xffd426, 0x2b1a0e, 0xffffff], 18, 7, 0.14);
  }

  return {
    bees, puddles, target, slow, immune,
    // Tire un objet au sort, selon la place
    draw(k) {
      const rank = k.place === 1 ? 0 : k.place < 4 ? 1 : k.place < 6 ? 2 : 3, all = NOMS.map((id) => (id === 'coeur' && k.hearts >= heartsMax ? 0 : OBJETS[id].chances[rank]));
      let r = hasard() * all.reduce((a, b) => a + b, 0);
      return NOMS[Math.max(0, all.findIndex((w) => (r -= w) < 0))];
    },
    use(k) {
      if (!k.item) return;
      if (use[k.item](k) !== false) k.item = null;
    },
    // Ce qui menace ce kart : sert à l'ordinateur
    threat: (k) => bees.some((b) => b.to === k && ahead(b.s, k.proj.s) < 18),
    update(dt) {
      for (let i = puddles.length - 1; i >= 0; i--) {
        const p = puddles[i];
        p.age += dt;
        if (p.age > O.honeyLife) { drop(puddles, i); continue; }
        for (const k of karts) {
          if (!k.grounded || k.slip > 0 || (k === p.owner && p.age < 1) || Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) > O.honeyRadius + 0.5 || Math.abs(k.pos.y - p.pos.y) > 2) continue;
          if (!slow(k, O.honeySlow, O.honeySlip)) continue;
          effects.burst(lift(k.pos, 0.4), [0xffb52e, 0xd98200], 16, 5, 0.18);
          loud(k, 'honey');
          effects.word(lift(k.pos, 2.6), 'SPLOTCH !', '#ffb52e');
          if (isPlayer(p.owner) && k !== p.owner) { say(`${k.name} est englué !`); sounds.hit(); }
          if (isPlayer(k)) say('Beurk, ça colle !');
        }
      }
      for (let i = bees.length - 1; i >= 0; i--) {
        const b = bees[i], k = b.to, d = ahead(b.s, k.proj.s);
        b.age += dt;
        if (b.age > O.beeLife || k.finished) { pop(i); continue; }
        b.s = track.wrapS(b.s + (d < -12 ? 1 : Math.max(-1, Math.min(1, d / 2))) * O.beeSpeed * dt); // toujours dans le sens de la course
        const close = 1 - Math.exp(-(d < 20 ? 7 : 2.5) * dt), spot = track.point(b.s, b.lat += (k.proj.lat - b.lat) * close);
        b.y += ((d < 12 ? k.pos.y : spot.y) + 1.7 - b.y) * (1 - Math.exp(-8 * dt));
        const p = b.mesh.position;
        b.mesh.rotation.set(0.1, Math.atan2(spot.x - p.x, spot.z - p.z), 0.18 * Math.sin(b.age * 9));
        if (Math.random() < 40 * dt) effects.fly(p, p, 0xffe14d, 0.16, 0.35);
        p.set(spot.x, b.y + 0.18 * Math.sin(b.age * 11), spot.z);
        b.mesh.wings.forEach((w, j) => { w.rotation.z = (j ? 1 : -1) * (0.35 + 0.55 * Math.sin(b.age * 75)); });
        if (isPlayer(k) && d < O.beeWarn) {
          if (!b.warned) { b.warned = true; say('🐝 Une abeille arrive !'); }
          if ((b.buzz -= dt) <= 0) { b.buzz = 0.32; sounds.buzz(Math.max(0.25, 1 - d / O.beeWarn)); }
        }
        if (Math.abs(d) < 1.6 && Math.hypot(k.pos.x - p.x, k.pos.z - p.z) < k.radius + 1.3 && p.y < k.pos.y + k.height + 1.2) { const { owner } = b; pop(i); loud(k, 'sting'); effects.word(lift(k.pos, 2.8), 'AÏE !', '#ff5a4d', 1.1); hit(k, { by: owner, what: `Piqué par l’abeille de ${owner.name} !` }); }
      }
    },
    clear() { while (bees.length) drop(bees, 0); while (puddles.length) drop(puddles, 0); },
  };
}
