// Une course : six karts, les attaques des héros (qui a quoi : heros.js), les méchants sur la piste, les caisses et le classement.
import * as THREE from 'three';
import { TEXTE } from './polices.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createBananas } from './bananas.js';
import { D, buildKart, drive, pose, sparkOf } from './karts.js';
import { buildMesh, createMonsters, updateSpikes } from './monsters.js';
import { near as volume, sounds } from './audio.js';
import { hasard } from './hasard.js';
import { HEROS, MUNITIONS, commande, grille, peut } from './heros.js';
import { NOMS, OBJETS, createObjets } from './objets.js';
import { panel } from './textures.js';

// Réglages des attaques et des règles
export const T = {
  laps: 3, countdown: 3.4,
  hitTime: 1.15, safeTime: 2.4, heartsMax: 3,
  ammo: 3, ammoMax: 6, // bananes ou noisettes
  throwDelay: 0.14, throwCooldown: 0.45, aimRange: 50, blastRadius: 4.6, blastKill: 3,
  stompImpact: 0.3, stompEnd: 0.56, stompRest: 0.4, stompSafe: 0.4, stompReach: 2.6, stompKill: 2.6, stompRadius: 4,
  poundHover: 0.14, poundSpeed: 30, poundKill: 3.4, poundRadius: 6.5, bounce: 8, superHits: 3,
  eatBite: 0.18, eatSafe: 0.3, eatEnd: 0.42, eatRest: 0.12, eatReach: 6, eatMax: 3,
  postos: 3, postoTime: 3, // postos par tour, et leur durée
  bieres: 3, biereSplash: 0.2, biereEnd: 0.68, biereRadius: 6, biereSlow: 1.5, biereBoost: 1.1, // bières par tour ; elle gicle, puis fin du geste ; portée ; effets
  epeeImpact: 0.2, epeeSafe: 0.32, epeeEnd: 0.56, epeeRest: 0.45, epeeReach: 4.8, // coup d'épée : il touche, il est à l'abri des monstres jusque-là, fin du geste ; portée
  crushBoost: 0.8, eatBoost: 0.5, padBoost: 1.1,
  // Départ canon, comme dans Mario Kart : accélérer juste après l'apparition du « 2 » et garder appuyé. Avant, le moteur explose.
  // En secondes avant « Partez ! » : startTwo, le « 2 » (un cheveu de marge) ; jusqu'à startFull, turbo complet ; jusqu'à startLate, petit turbo
  startTwo: 2.06, startFull: 1.3, startLate: 0.35, startBoost: 1.2, startSmall: 0.5, startStall: 1.5,
  // Aspiration : rester dans le sillage d'un kart, entre near et far mètres derrière lui
  draftNear: 2.5, draftFar: 13, draftWide: 1.7, draftSpeed: 14, draftTime: 1.2, draftBoost: 0.9, draftRest: 2.5,
  trickAir: 0.12, trickBoost: 0.8, trickEarly: 0.35, // figure après un tremplin ; Saut appuyé juste avant de décoller compte aussi
  boxBack: 5, monsterBack: 7,
};
export const RACERS = {
  ...HEROS,
  rond: { name: 'Rondouille', color: 0x9b5de5, radius: 1.1, height: 1.8, skill: 0.97 },
  sauteur: { name: 'Saute-Souris', color: 0x2fb7a8, radius: 1.1, height: 1.6, skill: 0.965 },
  epineux: { name: 'Pic-Pic', color: 0xf08a24, radius: 1.2, height: 2, skill: 0.95 },
  limace: { name: 'Baveuse', color: 0xc98a5b, radius: 1.1, height: 1.6, skill: 0.93 },
};
export const SKIN = { rond: 0xe5567a, sauteur: 0x2fb7a8, epineux: 0xf08a24, limace: 0xc98a5b };
const angleTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const clamp = THREE.MathUtils.clamp;
const de = (nom) => (nom.startsWith('Le ') ? `du ${nom.slice(3)}` : `de ${nom}`);

// Karts, pilotes monstres et caisses servent à toutes les courses : on ne les fabrique qu'une fois
const number = new Float64Array(1), words = new Uint32Array(number.buffer);
const REST = { steer: 0 };
const garage = {};
let crate;
function makeCrate() {
  const face = panel(128, 128, (g) => {
    const c = g.createLinearGradient(0, 0, 128, 128); c.addColorStop(0, '#ffb13d'); c.addColorStop(0.5, '#ff5f8f'); c.addColorStop(1, '#6b7bff');
    g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(60,20,60,.55)'; g.lineWidth = 9; g.font = `700 110px ${TEXTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('?', 64, 70); g.fillText('?', 64, 70);
  });
  return { geo: new RoundedBoxGeometry(1.35, 1.35, 1.35, 4, 0.22), mat: new THREE.MeshStandardMaterial({ map: face, roughness: 0.2, transparent: true, opacity: 0.86, envMapIntensity: 2 }) };
}
// Bulle du posto : transparente au milieu, dorée au bord, avec des reflets qui tournent
const makeBubble = () => new THREE.Mesh(new THREE.SphereGeometry(2.25, 40, 26), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 n, v, p; void main() { vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -m.xyz; p = position; gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying vec3 n, v, p; uniform float time; void main() { float r = pow(1. - abs(dot(normalize(n), normalize(v))), 1.7), b = .5 + .5 * sin(p.y * 5. + atan(p.x, p.z) * 2. - time * 6.); gl_FragColor = vec4(mix(vec3(1., .78, .2), vec3(1., .97, .8), r * b), .14 + .1 * b + .75 * r); }',
}));
// Viseur : quatre coins autour de ce que la banane va toucher
function makeAim(color) {
  const map = panel(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[20, '#3b2413'], [11, color]]) { g.lineWidth = w; g.strokeStyle = c; for (let i = 0; i < 4; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(-50, -22); g.lineTo(-50, -50); g.lineTo(-22, -50); g.stroke(); g.restore(); } } });
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
  m.renderOrder = 9; m.visible = false;
  return m;
}
let sights;

// Arc de charge du dérapage, au sol autour du kart du joueur
const TINTS = [0xffffff, 0x4fc3ff, 0xff9a1f, 0xc46bff], ARC = 48;
let arc;
function gauge() {
  if (!arc) {
    arc = new THREE.Mesh(new THREE.RingGeometry(1.95, 2.25, ARC, 1, -Math.PI * 0.8, Math.PI * 1.6).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    arc.position.y = 0.24;
    arc.renderOrder = 2; // après la route, dont les bords sont transparents
  }
  arc.visible = false;
  return arc;
}
function showGauge(k) {
  const spark = sparkOf(k), from = spark ? D.sparks[spark - 1][0] : 0, to = D.sparks[spark]?.[0];
  k.gauge.visible = !!k.drift && k.air < 0.15;
  if (!k.gauge.visible) return;
  const half = Math.ceil(ARC / 2 * (to ? Math.min(1, (k.driftTime - from) / (to - from)) : 1)); // s'ouvre depuis l'arrière, vers la caméra
  k.gauge.geometry.setDrawRange(6 * (ARC / 2 - half), 12 * half);
  k.gauge.material.color.setHex(TINTS[Math.min(3, spark + 1)]);
}

// Le prénom, au-dessus du kart de l'autre joueur
function label(name) {
  const map = panel(512, 128, (g) => { g.clearRect(0, 0, 512, 128); g.font = `700 76px ${TEXTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#3b2413'; g.strokeText(name, 256, 66, 490); g.fillStyle = '#ffe14d'; g.fillText(name, 256, 66, 490); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false }));
  s.scale.set(0.24, 0.06, 1); s.renderOrder = 10;
  return s;
}

// players : [{ hero, name, gold }], un ou deux (gold : kart doré) ; me : lequel joue sur cet appareil ; heroes : { pom: [exemplaires], riri: [...]… }
// Tout ce qui dépend de me ne concerne que l'affichage et le son : en ligne, les deux appareils calculent la même course.
export function createRace({ scene, world, heroes, players, me = 0, effects, say, shake, libre = false }) { // libre : visite, seul sur la piste, sans départ, ni tours, ni monstres
  const { track } = world, L = track.length, group = new THREE.Group();
  scene.add(group);
  const monsters = createMonsters(scene, track), bananas = createBananas(scene, track, effects);
  const race = { track, monsters, bananas, karts: [], player: null, tags: [], time: 0, countdown: T.countdown, started: false, over: false, laps: T.laps };
  let clock = 0;
  const lift = (v, y) => v.clone().setY(v.y + y);
  const ahead = (from, to) => { const d = track.wrapS(to - from); return d > L / 2 ? d - L : d; }; // distance le long de la piste

  // --- Grille de départ
  const duo = players.length > 1, swap = duo && hasard() < 0.5 ? 1 : 0; // à deux, l'ordre est tiré au sort
  const seats = duo ? [swap, 1 - swap] : [-1, 0];
  grille(seats.map((j) => players[j]?.hero ?? null)).forEach((id, i) => {
    const seat = i === 2 || i === 3 ? seats[i - 2] : -1, human = seat >= 0;
    if (libre && !human) return;
    const copy = duo && seat === 1 && players[0].hero === id ? 1 : 0;
    const def = RACERS[id], s = -7 - i * 4.2, gold = human && !!players[seat].gold, own = garage[id + (gold ? 'or' : copy)] ??= { kart: buildKart(def.style ?? 'wagonnet', def.color, copy === 1, gold), rider: heroes[id] ? null : buildMesh(id, SKIN[id]), bubble: peut(id, 'posto') ? makeBubble() : null }, { kart } = own, object = new THREE.Group(), tilt = new THREE.Group();
    object.add(tilt); tilt.add(kart.object);
    const hero = heroes[id]?.[copy] ?? null, rider = hero ? hero.object : own.rider;
    rider.position.set(0, kart.seat, hero ? -0.1 : -0.12); rider.rotation.set(0, 0, 0); rider.visible = true;
    rider.scale.setScalar(def.scale ?? 1.12);
    tilt.add(rider); group.add(object);
    const pos = track.point(s, i % 2 ? 2.8 : -2.8);
    const k = {
      id, pieds: peut(id, 'pieds'), gloup: peut(id, 'gloup'), sieste: peut(id, 'posto'), biere: peut(id, 'biere'), epee: peut(id, 'epee'), munition: MUNITIONS[def.munition], // ses pouvoirs
      seat, human, name: (human && players[seat].name) || def.name, hero, rider, kart, object, tilt, pos, vel: new THREE.Vector3(), heading: track.heading(s), proj: track.project(pos.x, pos.z),
      radius: def.radius, height: def.height, skill: def.skill, pace: 1, grounded: true, ground: pos.y, air: 0, steer: 0, speed: 0, boost: 0, drift: 0, driftTime: 0,
      spin: 0, spinTime: 1, squashed: false, safe: 0, press: 1, pitch: 0, roll: 0, yaw: 0,
      hearts: human ? 1 : 0, ammo: heroes[id] ? MUNITIONS[def.munition].depart ?? T.ammo : 0, throwTimer: 0, throwBack: false, cooldown: 0, charge: 0,
      stomp: 0, stompRest: 0, pound: 0, poundTimer: 0, strike: { hit: false, super: false }, eat: 0, eatRest: 0, posto: 0, postos: peut(id, 'posto') ? T.postos : 0, bieres: peut(id, 'biere') ? T.bieres : 0, verse: 0, verseRest: 0, sabre: 0, sabreRest: 0,
      item: null, slow: 0, slip: 0, // objet gardé ; ralenti par le miel ou l'orage ; qui glisse
      late: 0, stall: 0, rev: 0, early: 0, hot: 0, draft: 0, draftRest: 0, flight: false, trick: 0, trickSide: 1,
      dist: s, lap: 1, place: i + 1, finished: 0, auto: !human,
      ai: { lane: (hasard() - 0.5) * 6, timer: 1 + hasard() * 2, fire: 6 + hasard() * 6, nut: 8 + hasard() * 6, stuck: 0, trick: false, item: 0, held: 0 },
      spikes: id === 'epineux' ? { spikeTime: 1, spikeOut: 1, age: 0, object: rider } : null,
    };
    if (k.sieste) {
      k.bubble = own.bubble;
      k.bubble.renderOrder = 4; k.bubble.position.y = 1.3; k.bubble.visible = false; object.add(k.bubble);
    }
    race.karts.push(k);
    if (human && seat === me) { race.player = k; k.gauge = gauge(); tilt.add(k.gauge); }
    else if (human) { const tag = label(k.name); tag.position.y = def.height + 0.7; object.add(tag); race.tags.push(tag); }
  });
  const { player, karts } = race, humans = karts.filter((k) => k.human);
  const isPlayer = (k) => k === player && !player.finished;
  // Un bruit fait par le kart k : plus faible s'il est loin
  const loud = (k, name, ...a) => { const d = k.pos.distanceTo(player.pos); if (d > 55) return; volume(1 - 0.8 * d / 55); sounds[name](...a); volume(1); };
  sights ??= { mine: makeAim('#ffe14d'), bee: makeAim('#ff5a4d') };
  group.add(sights.mine, sights.bee); sights.mine.visible = sights.bee.visible = false;
  race.aide = true; // le viseur ; éteint pendant le replay
  const objets = race.objets = createObjets({ group, track, effects, karts, monsters, bananas, ahead, say, shake, isPlayer, loud, heartsMax: T.heartsMax, turbo: (...a) => turbo(...a), hit: (...a) => hit(...a) });
  const superReady = (k) => k.charge >= T.superHits;

  // --- Méchants : répartis sur la piste, hors du départ, des caisses et des tremplins
  const clear = (s) => s > 70 && s < L - 25 && !track.def.boxes.some((b) => Math.abs(b * L - s) < 12) && !track.ramps.some((r) => s > r.s - 14 && s < r.s + 34);
  const cast = ['rond', 'sauteur', 'rond', 'epineux', 'rond', 'sauteur', 'epineux'];
  const populate = () => {
    const n = 14;
    for (let i = 0; i < n; i++) {
      let s = 80 + (i + hasard() * 0.5) / n * (L - 110);
      while (!clear(s) && s < L - 25) s += 4;
      if (clear(s)) monsters.spawn(s, (hasard() - 0.5) * track.half, cast[i % cast.length]);
    }
    if (players.some((p) => peut(p.hero, 'gloup'))) for (const f of [0.17, 0.47, 0.86]) { let s = f * L; while (track.gaps.length && !clear(s)) s += 4; monsters.spawn(s, 0, 'limace'); }
  };
  if (libre) { race.started = true; race.countdown = 0; } else populate();
  const waiting = [];
  const gone = (m) => waiting.push({ type: m.type, s: m.home, t: T.monsterBack });

  // --- Caisses à surprises
  crate ??= makeCrate();
  const boxes = [];
  for (const f of track.def.boxes) for (const lat of [-4.8, -1.6, 1.6, 4.8]) {
    const m = new THREE.Mesh(crate.geo, crate.mat);
    m.position.copy(track.point(f * L, lat)).y += 1.15;
    m.castShadow = true; group.add(m);
    boxes.push({ m, y: m.position.y, s: f * L, lat, off: 0 });
  }
  // Une caisse : un objet à garder si on n'en a pas déjà un, et une banane ou une noisette
  function openBox(k) {
    const ammo = k.hero && k.ammo < (k.munition.max ?? T.ammoMax), had = k.item;
    if (ammo) k.ammo++;
    if (!had) { k.item = objets.draw(k); k.ai.item = 1 + hasard() * 4; k.ai.held = 0; }
    if (!isPlayer(k) || (had && !ammo)) return;
    if (!had) say(`${OBJETS[k.item].icon} ${OBJETS[k.item].nom}`);
    sounds.box();
  }
  function turbo(k, time, text) {
    k.boost = Math.max(k.boost, time);
    if (isPlayer(k)) sounds.boost();
    if (text) say(text);
  }

  // --- Coups reçus et donnés
  // Renvoie vrai si le kart part en tête-à-queue. Un cœur encaisse le coup à sa place.
  // what : ce qu'on dit au joueur touché
  function hit(k, { squashed = false, by = null, what = null } = {}) {
    if (k.posto > 0 || k.safe > 0 || k.finished) return false;
    effects.burst(lift(k.pos, 1), [0xffffff, 0xffe14d], 14, 7, 0.16);
    k.stomp = k.eat = k.verse = k.sabre = k.pound = k.throwTimer = k.trick = k.draft = 0; k.flight = false;
    if (isPlayer(k)) shake(0.6);
    if (k.hearts > 0) {
      k.hearts--; k.safe = 1.4;
      if (isPlayer(k)) { say('Le cœur t’a protégé !'); sounds.ward(); }
      else if (by === player) say(`${k.name} avait un cœur !`);
      return false;
    }
    k.slow = k.slip = 0; k.spin = k.spinTime = T.hitTime; k.safe = T.safeTime; k.squashed = squashed; k.boost = 0; k.drift = 0;
    k.vel.multiplyScalar(0.45);
    if (!squashed) { k.vel.y = 5; k.grounded = false; }
    loud(k, 'hurt');
    if (isPlayer(k) && what) say(what);
    if (isPlayer(by) && k !== player) { say(`${k.name} est touché !`); sounds.hit(); }
    return true;
  }
  // Tombé dans une crevasse : il ressort de l'autre côté, presque arrêté
  function rescue(k) {
    const s = track.gapAt(k.proj.s).b + 5, s0 = k.proj.s;
    effects.burst(lift(k.pos, 1), [0xffffff, 0xbfe4ff], 24, 8, 0.2);
    if (isPlayer(k)) { say('Oups, la crevasse !'); shake(0.5); }
    loud(k, 'hurt');
    k.pos.copy(track.point(s)).y += 2.2; k.proj = track.project(k.pos.x, k.pos.z); k.heading = track.heading(s);
    k.vel.set(Math.sin(k.heading) * 7, 0, Math.cos(k.heading) * 7);
    k.dist += ahead(s0, k.proj.s);
    k.ground = k.proj.y; k.grounded = false; k.flight = false; k.pound = k.trick = k.stomp = k.drift = k.driftTime = k.boost = k.spin = 0; k.safe = Math.max(k.safe, 1.4);
  }
  const spiky = (m) => m.spiky || m.spikes?.spiky;
  // Peut-il écraser ça ? Piquants sortis, il faut dépenser le Super Gros Pied (une fois par attaque)
  function canCrush(k, m, strike) {
    if (!spiky(m) || strike.super) return true;
    if (!superReady(k)) return false;
    strike.super = true; k.charge = 0;
    effects.burst(lift(k.pos, 1), [0xffe14d, 0xffffff], 30, 10, 0.2);
    if (isPlayer(k)) say('Super Gros Pied !');
    return true;
  }
  function addCharge(k) { // un saut + écrasement réussi
    if (!k.pieds || superReady(k)) return;
    if (++k.charge >= T.superHits && isPlayer(k)) { sounds.super(); say('Super Gros Pied prêt !'); }
  }
  function squash(k, m) {
    effects.burst(lift(m.pos, 0.4), [m.color, 0xffffff], 16, 7, 0.14);
    monsters.flatten(m); gone(m);
    loud(k, 'squash', 1);
    turbo(k, T.crushBoost);
  }
  function explode(pos, owner) {
    const d = pos.distanceTo(player.pos), { nom, un = 'une', mot, eclate, eclats, rayon = T.blastRadius, tue = T.blastKill, champignon, rire } = owner.munition;
    let touche = false;
    effects.explosion(pos, rayon);
    if (champignon) effects.champignon(pos, rayon);
    effects.burst(pos, ...eclats);
    effects.word(lift(pos, champignon ? 1 : 2.2), ...mot, champignon ? 1.6 : 1.25);
    if (d < 60) { volume(1 - 0.75 * d / 60); sounds[eclate](); volume(1); }
    shake((champignon ? 0.8 : 0.55) * Math.max(0, 1 - d / 28));
    for (const m of monsters.list) {
      const q = m.pos.distanceTo(pos);
      if (!monsters.isAlive(m) || q > rayon) continue;
      const lethal = q < tue;
      if (lethal) gone(m);
      monsters.fling(m, pos, 6 + 7 * (1 - q / rayon), lethal);
    }
    for (const k of karts) if (k !== owner && k.pos.distanceTo(pos) < rayon && hit(k, { by: owner, what: `Touché par ${un} ${nom} ${de(owner.name)} !` })) touche = true;
    if (touche && rire) effects.word(lift(owner.pos, 4), rire, '#ffd98a', 1.2);
  }
  function crushZone(k, at, kill, radius, strike) {
    let stung = false;
    for (const m of monsters.list) {
      if (!monsters.isAlive(m)) continue;
      const d = Math.hypot(m.pos.x - at.x, m.pos.z - at.z);
      if (d < kill + m.radius) {
        if (canCrush(k, m, strike)) { squash(k, m); strike.hit = true; } else stung = true;
      } else if (d < radius + m.radius) monsters.fling(m, k.pos, 5, false);
    }
    for (const o of karts) {
      if (o === k || Math.hypot(o.pos.x - at.x, o.pos.z - at.z) > radius) continue;
      const near = Math.hypot(o.pos.x - at.x, o.pos.z - at.z) < kill + 0.6;
      if (near && !canCrush(k, o, strike)) stung = true;
      else if (hit(o, { squashed: near, by: k, what: `Écrasé par ${k.name} !` })) { strike.hit = true; turbo(k, T.crushBoost); }
    }
    if (stung) { if (isPlayer(k)) say('Aïe, les piquants !'); hit(k); }
  }
  const front = (k, d) => new THREE.Vector3(k.pos.x + Math.sin(k.heading) * d, k.pos.y, k.pos.z + Math.cos(k.heading) * d);

  // Cible devant : le kart ou le monstre le mieux placé
  function aim(k) {
    let best = null, score = 0.75;
    for (const m of [...karts, ...monsters.list]) {
      if (m === k || m.finished || (m.home !== undefined && !monsters.isAlive(m))) continue;
      const ds = ahead(k.proj.s, m.proj.s), dx = m.pos.x - k.pos.x, dz = m.pos.z - k.pos.z;
      if (ds < 3 || ds > T.aimRange) continue;
      const s = Math.abs(angleTo(Math.atan2(dx, dz), k.heading)) + ds * 0.006 - (m.kart ? 0.12 : 0);
      if (s < score) { score = s; best = m; }
    }
    return best;
  }
  function release(k) {
    const from = (k.kart.missiles?.[Math.min(k.ammo, k.kart.missiles.length - 1)] ?? k.hero.hand).getWorldPosition(new THREE.Vector3()); // un missile part du flanc du kart
    if (k.throwBack) bananas.launch(k, from, track.point(k.proj.s - 7, k.proj.lat), 0.35, true);
    else {
      const m = aim(k);
      if (m) {
        // Vise où la cible sera : elle suit la piste, virages compris
        const time = clamp(m.pos.distanceTo(from) / 26, 0.35, 1.2), to = m.kart ? track.point(m.proj.s + m.speed * time, m.proj.lat) : m.pos.clone().addScaledVector(m.vel, time);
        bananas.launch(k, from, lift(to, 0.5), time);
      } else bananas.launch(k, from, track.point(k.proj.s + Math.max(0, k.speed) * 1.1 + 20, k.proj.lat), 1.1);
    }
    loud(k, k.throwBack ? 'drop' : k.munition.lance);
    if (k.munition.cri) effects.word(lift(k.pos, 4), k.munition.cri, '#ffd98a', 1.2);
  }
  // Gloup ! Avale jusqu'à trois monstres devant lui et mord le kart qui le précède
  function bite(k) {
    const food = [], dx = Math.sin(k.heading), dz = Math.cos(k.heading), mouth = front(k, 1.6).setY(k.pos.y + 1.7);
    let stung = false, bitten = false;
    const inMouth = (m) => { const x = m.pos.x - k.pos.x, z = m.pos.z - k.pos.z, d = Math.hypot(x, z); return Math.abs(m.pos.y - k.pos.y) < 2.5 && d < T.eatReach && (x * dx + z * dz > 0.55 * d || d < 2) ? d : 0; };
    for (const m of monsters.list) {
      const d = monsters.isAlive(m) && inMouth(m);
      if (!d) continue;
      if (!m.spiky) food.push([d, m]); else if (d < 4) stung = true;
    }
    for (const [, m] of food.sort((a, b) => a[0] - b[0]).slice(0, T.eatMax)) {
      effects.burst(lift(m.pos, 0.4), [m.color, 0xffffff], 12, 6, 0.13);
      monsters.eat(m, mouth); gone(m);
      if (m.harmless) heart(k, mouth);
      else turbo(k, T.eatBoost);
    }
    for (const o of karts) {
      if (o === k || bitten || !inMouth(o)) continue;
      if (spiky(o)) { stung = true; continue; }
      bitten = hit(o, { by: k, what: `Croqué par ${k.name} !` });
      if (bitten) { if (o.id === 'limace') heart(k, mouth); turbo(k, T.eatBoost); }
    }
    if (food.length || bitten) { loud(k, 'eat'); effects.word(lift(mouth, 1.6), 'GLOUP !', '#ff8fb1', 1.1); effects.burst(mouth, [0xffffff, 0xffc2d4, 0xff8fb1], 18, 7, 0.16); }
    else if (stung) { if (isPlayer(k)) say('Aïe, les piquants !'); hit(k); } else { effects.word(lift(mouth, 1.2), 'Clac !', '#ffffff', 0.7); if (isPlayer(k)) sounds.miss(); }
  }
  function heart(k, at) {
    effects.burst(at, [0xff4d5e, 0xffb3bb], 24, 7, 0.16);
    if (k.hearts < T.heartsMax) k.hearts++;
    if (isPlayer(k)) { sounds.heart(); say('♥ +1 cœur'); }
  }
  function land(k) {
    k.pound = 0;
    effects.shockwave(k.pos, T.poundRadius);
    effects.ring(k.pos, T.poundKill, 0.5, 0xff9a2e, 0.06);
    effects.word(lift(k.pos, 3), 'SPLAF !', '#ff8a3d', 1.35);
    loud(k, 'pound');
    if (isPlayer(k)) shake(0.7);
    crushZone(k, k.pos, T.poundKill, T.poundRadius, k.strike);
    if (k.strike.hit && !k.strike.super) addCharge(k);
  }

  // Banane ou noisette ; back : déposée derrière lui
  function toss(k, back) {
    if (k.cooldown > 0) return;
    if (k.ammo > 0) { k.ammo--; k.cooldown = T.throwCooldown; k.throwTimer = T.throwDelay; k.throwBack = back; k.hero.toss(); }
    else if (k.human) { k.cooldown = 0.6; if (!isPlayer(k)) return; sounds.miss(); say(`Plus de ${k.munition.pluriel} : vise une caisse !`); }
  }
  // La bière gicle tout autour : les karts touchés collent, les monstres sont assommés. Turbo si au moins un kart est touché
  function splash(k) {
    let n = 0;
    effects.shockwave(k.pos, T.biereRadius);
    effects.ring(k.pos, T.biereRadius, 0.6, 0xffb03d, 0.06);
    effects.word(lift(k.pos, 3.8), 'SPLASH !', '#ffb03d', 1.3);
    for (let i = 0; i < 12; i++) { // gerbes de bière et de mousse
      const a = (i / 12) * Math.PI * 2, at = (d, y) => new THREE.Vector3(k.pos.x + Math.sin(a) * d, k.pos.y + y, k.pos.z + Math.cos(a) * d);
      effects.fly(at(1, 2.4), at(T.biereRadius * 0.55, 2.2), i % 3 ? 0xf08a1e : 0xfff3d6, 0.34, 0.4);
      effects.burst(at(T.biereRadius * 0.7, 0.8), i % 2 ? [0xf08a1e, 0xffc04d] : [0xfff3d6, 0xffffff], 5, 5, 0.2);
      effects.puff(at(T.biereRadius * 0.6, 0.3), 0xfff3d6, 1, 1.2, 0.6, 1);
    }
    loud(k, 'splash');
    for (const m of monsters.list) if (monsters.isAlive(m) && Math.hypot(m.pos.x - k.pos.x, m.pos.z - k.pos.z) < T.biereRadius) monsters.fling(m, k.pos, 6, false);
    for (const o of karts) {
      if (o === k || Math.hypot(o.pos.x - k.pos.x, o.pos.z - k.pos.z) > T.biereRadius || Math.abs(o.pos.y - k.pos.y) > 4 || !objets.slow(o, T.biereSlow, T.biereSlow)) continue;
      n++;
      effects.word(lift(o.pos, 2.8), 'ÇA COLLE !', '#ffd98a');
      effects.burst(lift(o.pos, 1.6), [0xf08a1e, 0xfff3d6], 18, 6, 0.2);
      if (isPlayer(o)) { say(`${k.name} t’a arrosé, ça colle !`); shake(0.3); }
    }
    if (n) turbo(k, T.biereBoost);
    if (isPlayer(k)) { say(n > 1 ? `${n} karts arrosés !` : n ? 'Arrosé !' : 'Personne à arroser !'); if (n) sounds.hit(); }
  }
  // Coup d'épée : tout ce qui est devant lui et sur ses côtés, jusqu'à portée. L'épée est longue : les piquants ne le blessent pas, mais ils ne tombent pas
  function slash(k) {
    const dx = Math.sin(k.heading), dz = Math.cos(k.heading);
    const inReach = (m, more) => { const x = m.pos.x - k.pos.x, z = m.pos.z - k.pos.z, d = Math.hypot(x, z); return d < T.epeeReach + more && Math.abs(m.pos.y - k.pos.y) < 2.5 && x * dx + z * dz > -0.2 * d; };
    let n = 0;
    effects.tranche(lift(k.pos, 1.35), k.heading, T.epeeReach);
    for (const m of monsters.list) {
      if (!monsters.isAlive(m) || !inReach(m, m.radius * 0.5)) continue;
      n++;
      effects.burst(lift(m.pos, 0.6), [m.color, 0xffffff], 14, 7, 0.14);
      if (m.spiky) monsters.fling(m, k.pos, 7, false); else { monsters.fling(m, k.pos, 11, true); gone(m); }
    }
    for (const o of karts) if (o !== k && inReach(o, 0.4) && hit(o, { by: k, what: `Un coup d’épée ${de(k.name)} !` })) n++;
    if (n) { loud(k, 'tchac'); effects.word(lift(front(k, 3), 2.8), 'TCHAC !', '#ffffff', 1.2); turbo(k, T.crushBoost); if (isPlayer(k)) shake(0.3); }
  }
  // c.fire, c.power, c.drop : ce qu'elles font dépend du héros (gestes dans heros.js) ; c.back : lance vers l'arrière
  const veut = (k, c, geste) => !!c[commande(k.id, geste)];
  function attack(k, c, dt) {
    k.cooldown -= dt; k.stompRest -= dt; k.eatRest -= dt; k.posto = Math.max(0, k.posto - dt);
    const stunned = k.spin > 0;
    if (k.throwTimer > 0 && (k.throwTimer -= dt) <= 0) release(k);
    if (k.hero) {
      const derriere = veut(k, c, 'derriere');
      if ((derriere || veut(k, c, 'lancer')) && !k.pound && !k.stomp && !k.eat && !stunned) toss(k, !!(c.back || derriere));
    }
    if (k.pieds) {
      if (veut(k, c, 'pieds') && !k.pound && !k.stomp && !stunned) {
        if (!k.grounded) { k.pound = 1; loud(k, 'whistle'); k.poundTimer = T.poundHover; k.strike = { hit: false, super: false }; } else if (k.stompRest <= 0) k.stomp = 1e-6;
      }
      if (k.stomp) {
        const before = k.stomp;
        k.stomp += dt;
        if (before < T.stompImpact && k.stomp >= T.stompImpact) {
          const at = front(k, T.stompReach);
          at.y = track.ground(track.project(at.x, at.z, k.proj.i), at.x, at.z);
          effects.shockwave(at, T.stompRadius); effects.ring(at, T.stompKill, 0.45, 0xff9a2e, 0.05); effects.word(lift(at, 2.2), 'POUM !', '#ffb03d', 1.15); loud(k, 'stomp');
          if (isPlayer(k)) shake(0.5);
          crushZone(k, at, T.stompKill, T.stompRadius, { hit: false, super: false });
        }
        if (k.stomp > T.stompEnd) { k.stomp = 0; k.stompRest = T.stompRest; }
      }
      if (k.pound === 1) { k.vel.y = 1.5; if ((k.poundTimer -= dt) <= 0) k.pound = 2; } else if (k.pound === 2) k.vel.y = -T.poundSpeed;
    }
    if (k.gloup) {
      if (veut(k, c, 'gloup') && !k.eat && k.eatRest <= 0 && !stunned) { k.eat = 1e-6; loud(k, 'suck'); }
      if (k.eat) {
        const before = k.eat;
        k.eat += dt;
        if (before < T.eatBite) for (let i = 0; i < 4; i++) { // il aspire ce qui est devant lui
          const a = k.heading + (Math.random() - 0.5) * 1.7, d = T.eatReach * (0.5 + 0.5 * Math.random()), mouth = front(k, 1.4).setY(k.pos.y + 1.6);
          effects.fly(new THREE.Vector3(k.pos.x + Math.sin(a) * d, k.pos.y + 0.3 + Math.random() * 2, k.pos.z + Math.cos(a) * d), mouth, i % 2 ? 0xffffff : 0xffc2d4, 0.17, 0.16);
        }
        if (before < T.eatBite && k.eat >= T.eatBite) bite(k);
        if (k.eat > T.eatEnd) { k.eat = 0; k.eatRest = T.eatRest; }
      }
    }
    if (k.biere) {
      k.verseRest -= dt;
      if (veut(k, c, 'biere') && !k.verse && k.verseRest <= 0 && !stunned) {
        if (k.bieres > 0) { k.bieres--; k.verse = 1e-6; loud(k, 'pour'); }
        else { k.verseRest = 0.6; if (isPlayer(k)) { sounds.miss(); say('Verre vide ! Il se remplit au prochain tour'); } }
      }
      if (k.verse) {
        const before = k.verse;
        k.verse += dt;
        if (before < T.biereSplash && k.verse >= T.biereSplash) splash(k);
        if (k.verse > T.biereEnd) { k.verse = 0; k.verseRest = 0.3; }
      }
    }
    if (k.epee) {
      k.sabreRest -= dt;
      if (veut(k, c, 'epee') && !k.sabre && k.sabreRest <= 0 && !stunned) { k.sabre = 1e-6; loud(k, 'sabre'); }
      if (k.sabre) {
        const before = k.sabre;
        k.sabre += dt;
        if (k.sabre > 0.12 && before < T.epeeSafe) for (let i = 3; i < 5; i++) { // la trace de la lame, de sa droite à sa gauche
          const a = k.heading - 1.6 + 3.2 * Math.min(1, (k.sabre - 0.12 + i * dt / 5) / 0.2), d = T.epeeReach * (0.45 + 0.13 * i), p = new THREE.Vector3(k.pos.x + Math.sin(a) * d, k.pos.y + 1.5, k.pos.z + Math.cos(a) * d);
          effects.fly(p, p, i > 3 ? 0xffe9b0 : 0xffffff, 0.12, 0.2);
        }
        if (before < T.epeeImpact && k.sabre >= T.epeeImpact) slash(k);
        if (k.sabre > T.epeeEnd) { k.sabre = 0; k.sabreRest = T.epeeRest; }
      }
    }
    if (k.sieste) {
      if (veut(k, c, 'posto') && k.posto <= 0 && k.postos > 0) { k.postos--; k.posto = T.postoTime; k.spin = 0; loud(k, 'posto'); effects.word(lift(k.pos, 4), 'POSTO !', '#ffe14d', 1.15); effects.ring(k.pos, 4.5, 0.6, 0xffe14d); effects.burst(lift(k.pos, 1.5), [0xffe14d, 0xffffff], 26, 8, 0.16); }
    }
    // Le saut du sauteur, seule malice des pilotes monstres avec les piquants de Pic-Pic
    if (k.spikes) { k.spikes.age += dt; updateSpikes(k.spikes, dt); }
  }

  // --- Contacts
  function touchMonsters(k) {
    for (const m of monsters.list) {
      if (!monsters.isAlive(m) || m.state === 'flung') continue;
      const d = Math.hypot(k.pos.x - m.pos.x, k.pos.z - m.pos.z), top = m.pos.y + m.height;
      if (d > m.radius + k.radius * 0.85 || k.pos.y > top || k.pos.y + k.height < m.pos.y) continue;
      if (k.posto > 0) { monsters.fling(m, k.pos, 10, true); gone(m); loud(k, 'ward'); effects.burst(lift(m.pos, 0.8), [0xffe14d, 0xffffff], 14, 8, 0.16); continue; }
      if (!k.grounded && k.vel.y < 0 && k.pos.y > m.pos.y + m.height * 0.2) {
        const strike = k.pound ? k.strike : { hit: false, super: false };
        if (k.pieds) {
          if (!canCrush(k, m, strike)) { if (isPlayer(k)) say('Aïe, les piquants !'); hit(k); monsters.fling(m, k.pos, 4, false); continue; }
          squash(k, m); strike.hit = true;
          if (!k.pound) { if (!strike.super) addCharge(k); k.vel.y = T.bounce; k.hero.jump(); }
        } else { monsters.fling(m, k.pos, 3, false); loud(k, 'bump'); k.vel.y = T.bounce; }
        continue;
      }
      if (k.pound || (k.stomp && k.stomp < T.stompSafe) || (k.eat && k.eat < T.eatSafe) || (k.sabre && k.sabre < T.epeeSafe)) continue;
      if (m.harmless) { if (!k.gloup) squash(k, m); continue; }
      gone(m);
      monsters.fling(m, k.pos, 9, true);
      if (k.boost > 0 && !m.spiky) loud(k, 'bump'); // lancé à pleine vitesse, il bouscule tout sauf les piquants
      else hit(k);
    }
  }
  function touchKarts() {
    for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, min = a.radius + b.radius;
      if (d > min) continue;
      const dy = b.pos.y - a.pos.y;
      // Retomber sur un kart l'aplatit
      if (Math.abs(dy) > 0.75) {
        const [over, under] = dy > 0 ? [b, a] : [a, b];
        if (over.vel.y < 0 && !over.grounded && Math.abs(dy) < under.height && !over.pound) {
          const strike = { hit: false, super: false };
          if (!canCrush(over, under, strike)) hit(over);
          else if (hit(under, { squashed: true, by: over, what: `${over.name} t’a sauté dessus !` })) { if (!strike.super) addCharge(over); turbo(over, T.crushBoost); loud(over, 'squash', 2); }
          over.vel.y = T.bounce;
          over.hero?.jump();
        }
        continue;
      }
      const nx = dx / d, nz = dz / d, wa = b.radius / min, wb = a.radius / min, push = min - d;
      a.pos.x -= nx * push * wa; a.pos.z -= nz * push * wa; b.pos.x += nx * push * wb; b.pos.z += nz * push * wb;
      const rel = (a.vel.x - b.vel.x) * nx + (a.vel.z - b.vel.z) * nz;
      if (rel > 0) {
        const e = rel * 1.3;
        a.vel.x -= nx * e * wa; a.vel.z -= nz * e * wa; b.vel.x += nx * e * wb; b.vel.z += nz * e * wb;
        if (rel > 3 && (a === player || b === player)) sounds.bump();
      }
      for (const [k, o] of [[a, b], [b, a]]) {
        if (k.posto > 0 && !o.posto) { if (hit(o, { by: k, what: `Le posto de ${k.name} t’a repoussé !` })) loud(k, 'ward'); }
        else if (k.spikes?.spiky && k.spin <= 0 && !o.finished) hit(o, { by: k, what: 'Aïe, les piquants !' });
      }
    }
  }

  // Aspiration : dans le sillage d'un kart, l'élan monte ; au bout, un petit turbo
  function draft(k, dt) {
    k.draftRest = Math.max(0, k.draftRest - dt);
    const inWake = !k.draftRest && !k.boost && !k.spin && !k.finished && k.speed > T.draftSpeed && karts.some((o) => {
      if (o === k || o.speed < T.draftSpeed || Math.abs(o.proj.lat - k.proj.lat) > T.draftWide || Math.abs(o.pos.y - k.pos.y) > 2) return false;
      const d = ahead(k.proj.s, o.proj.s);
      return d > T.draftNear && d < T.draftFar;
    });
    k.draft = inWake ? k.draft + dt : Math.max(0, k.draft - 2 * dt);
    if (k.draft > T.draftTime) { k.draft = 0; k.draftRest = T.draftRest; turbo(k, T.draftBoost, isPlayer(k) && 'Aspiration !'); }
  }
  // Figure : Saut en l'air, après un tremplin. Le turbo vient à l'atterrissage.
  const onRamp = (k) => track.ramps.some((r) => { const d = ahead(r.s, k.proj.s); return d > r.len * 0.4 && d < r.len + 5 && Math.abs(k.proj.lat - r.lat) < r.w / 2 + 1; });
  function trick(k, c, dt) {
    k.early = c.jump && k.grounded && onRamp(k) ? T.trickEarly : Math.max(0, k.early - dt);
    if (k.trick) k.trick += dt;
    else if (k.flight && (c.jump || k.early) && k.air > T.trickAir && !k.pound && !k.spin) {
      k.trick = 1e-6; k.early = 0; k.trickSide = c.steer < 0 ? 1 : -1;
      k.hero?.jump(); loud(k, 'trick');
    }
  }
  // Départ : tout dépend du moment où il s'est mis à accélérer (k.rev, en secondes avant « Partez ! »)
  function liftOff(k) {
    if (k.rev > T.startTwo) {
      k.stall = T.startStall;
      effects.explosion(lift(k.pos, 0.9), 2.6);
      effects.word(lift(k.pos, 2.6), 'PAF !', '#ff8a5c');
      loud(k, 'burst');
      if (isPlayer(k)) { say('Trop tôt, le moteur a explosé !'); shake(0.6); }
    } else if (k.rev >= T.startFull) { turbo(k, T.startBoost, isPlayer(k) && 'Départ canon !'); effects.puff(lift(k.pos, 0.4), 0xe8dcc6, 6, 1.1); }
    else if (k.rev > T.startLate) turbo(k, T.startSmall, isPlayer(k) && 'Bon départ !');
  }

  // --- Pilotage automatique
  let lead = 0; // le joueur le mieux placé
  function pilot(k, dt) {
    const { ai } = k, s = k.proj.s, half = track.half;
    if ((ai.timer -= dt) <= 0) { ai.timer = 1.4 + hasard() * 2.6; ai.lane = (hasard() - 0.5) * half * 1.3; }
    const look = 8 + Math.max(0, k.speed) * 0.5, bend = track.curvature(s + look * 1.2);
    let lat = ai.lane * 0.65 + clamp(bend * 80, -1, 1) * half * 0.5;
    for (const p of track.def.pads) { const d = ahead(s, p.at * L); if (d > 4 && d < 38 && k.skill > 0.95) lat = p.lat; }
    for (const b of boxes) { const d = ahead(s, b.s); if (!b.off && d > 4 && d < 30 && Math.abs(b.lat - lat) < 1.7) { lat = b.lat; break; } }
    const dodge = (m, reach) => { const d = ahead(s, m.proj.s); if (d > 0 && d < reach && Math.abs(m.proj.lat - lat) < 2.4) lat = m.proj.lat + (m.proj.lat > lat ? -2.8 : 2.8); };
    if (!k.gloup) for (const m of monsters.list) if (monsters.isAlive(m)) dodge(m, 20);
    for (const o of karts) if (o !== k && o.speed < k.speed - 1) dodge(o, 11);
    for (const b of bananas.list) if (b.resting) dodge({ proj: track.project(b.object.position.x, b.object.position.z, b.hint) }, 18);
    for (const p of objets.puddles) dodge({ proj: p }, 22);
    lat = clamp(lat, 1.5 - half, half - 1.5);
    const to = track.point(s + look, lat), diff = angleTo(Math.atan2(to.x - k.pos.x, to.z - k.pos.z), k.heading);
    let sharp = 0;
    for (let d = 4; d < 26; d += 4) sharp = Math.max(sharp, Math.abs(track.curvature(s + d)));
    const vmax = sharp > 0 ? (D.turn * 0.98) / sharp : 99;
    // L'écart avec le joueur se resserre un peu, dans les deux sens
    k.pace = k.human ? 0.96 : k.skill + clamp((lead - k.dist) / 500, -0.1, 0.06);
    ai.stuck = race.started && k.speed < 2 && k.spin <= 0 ? ai.stuck + dt : 0;
    if (ai.stuck > 1.6) { ai.stuck = 0; k.pos.copy(track.point(s, 0)); k.heading = track.heading(s); k.vel.set(0, 0, 0); k.proj = track.project(k.pos.x, k.pos.z); }

    const c = { steer: clamp(-diff * 2.8, -1, 1), gas: k.speed < vmax, brake: k.speed > vmax + 4 };
    if (k.finished) return c;
    c.item = wantsItem(k, dt, sharp);
    if (k.flight && ai.trick && k.air > 0.25) { ai.trick = false; c.jump = true; }
    ai.fire -= dt;
    if (k.hero) { // l'ordre des tirages au sort compte : le replay et la partie à deux en dépendent
      const fait = (geste, oui = true) => { c[commande(k.id, geste)] = oui; };
      if (k.gloup) fait('gloup', k.eatRest < -0.8 && monsters.list.some((m) => monsters.isAlive(m) && !m.spiky && m.pos.distanceTo(front(k, 3)) < 2.6));
      if (k.sieste && ai.fire <= 0 && karts.some((o) => o !== k && o.pos.distanceTo(k.pos) < 5)) { fait('posto'); ai.fire = 12 + hasard() * 10; }
      if (k.biere && (ai.nut -= dt) <= 0 && k.bieres > 0 && karts.some((o) => o !== k && !o.safe && !objets.immune(o) && o.pos.distanceTo(k.pos) < T.biereRadius - 1)) { fait('biere'); ai.nut = 5 + hasard() * 7; }
      // Avec un posto, le lancer a son propre minuteur
      if (k.sieste) ai.nut -= dt;
      if ((k.sieste ? ai.nut : ai.fire) <= 0 && k.ammo > 0 && aim(k)?.kart) { fait('lancer'); if (k.sieste) ai.nut = 7 + hasard() * 8; else ai.fire = 6 + hasard() * 7; }
      if (k.epee && k.sabreRest < -1) {
        const near = front(k, 2.4);
        if ([...monsters.list.filter((m) => monsters.isAlive(m) && !m.spiky), ...karts.filter((o) => o !== k && !o.safe && !objets.immune(o))].some((m) => m.pos.distanceTo(near) < 2.4)) fait('epee', hasard() < 0.05);
      }
      if (k.pieds) {
        const near = front(k, T.stompReach);
        if (k.stompRest < -2 && [...monsters.list.filter((m) => monsters.isAlive(m) && !m.spiky), ...karts.filter((o) => o !== k && !o.safe && !spiky(o))].some((m) => m.pos.distanceTo(near) < 2)) fait('pieds', hasard() < 0.05);
      }
    } else if (k.id === 'sauteur' && ai.fire <= 0) { c.jump = true; ai.fire = 2 + hasard() * 3; }
    return c;
  }

  // Quand l'ordinateur se sert-il de son objet ? Il le garde un moment, puis attend une bonne occasion
  function wantsItem(k, dt, sharp) {
    const { ai } = k;
    if (!k.item) return false;
    ai.held += dt;
    if ((ai.item -= dt) > 0 || k.spin > 0) return false;
    if (ai.held > 14) return true;
    const near = (from, to) => karts.some((o) => { const d = ahead(k.proj.s, o.proj.s); return o !== k && d > from && d < to; });
    switch (k.item) {
      case 'piment': return !k.boost && sharp < 0.03 && k.grounded;
      case 'coeur': return k.hearts < T.heartsMax;
      case 'miel': return near(-16, -4);
      case 'abeille': { const o = objets.target(k); return !!o && ahead(k.proj.s, o.proj.s) < 90; }
      case 'voix': return objets.threat(k) || near(-6, 6);
      default: return k.place > 3;
    }
  }

  function trail(k, dt) {
    if (k.pos.distanceTo(player.pos) > 60) return;
    const back = (x, y, z) => new THREE.Vector3(x, y, z).applyEuler(new THREE.Euler(0, k.heading + k.yaw, 0)).add(k.pos);
    if (k.boost > 0) for (const e of k.kart.exhaust) if (Math.random() < 20 * dt) effects.puff(back(e.x, e.y + 0.05, e.z - 0.35), (k.biere ? [0xffffff, 0xfff3d6, 0xf5b04a] : [0xffe14d, 0xff8a1f, 0xff5722])[Math.floor(Math.random() * 3)], 1, 1.1, 0.8, 1, 0.45);
    if (k.drift && k.grounded && Math.random() < 50 * dt) {
      const spark = sparkOf(k), c = [[0xd8cbb4], [0x4fc3ff, 0xffffff], [0xff8a1f, 0xffe14d], [0xb44dff, 0xff8df2]][spark];
      for (const s of [-1, 1]) effects.burst(back(s * 1.05, 0.12, -1.15), c, 1, 4 + spark, 0.11 + 0.025 * spark);
    }
    if (!race.started && k.rev) { // moteur qui monte : fumée claire ; trop tôt : noire
      const hot = k.rev > T.startTwo;
      if (Math.random() < (hot ? 30 : 14) * dt) effects.puff(back(0, 0.6, -1.7), hot ? 0x2e2622 : 0xf0ebe0, 1, hot ? 1.5 : 0.9, 1.4, 1);
    }
    if (k.stall > 0 && race.started && Math.random() < 22 * dt) effects.puff(lift(k.pos, 1), 0x2e2622, 1, 2, 3, 1.5);
    if (k.hot > 0) for (const e of k.kart.exhaust) if (Math.random() < 32 * dt) effects.puff(back(e.x, e.y + 0.1, e.z - 0.5), [0xff4a1a, 0xff8a1f, 0xffd23d][Math.floor(Math.random() * 3)], 1, 1.7, 1.2, 1.5, 0.55); // flammes du piment
    if (k.spin > 0) for (let i = 0; i < 3; i++) { // il voit des étoiles
      const a = clock * 7 + i * 2.1, p = k.pos.clone().add(new THREE.Vector3(Math.cos(a) * 1.1, k.height + 0.7, Math.sin(a) * 1.1));
      effects.fly(p, p, i ? 0xffe14d : 0xffffff, 0.2, 0.16);
    }
    if (k.posto > 0 && Math.random() < 3 * dt) effects.word(lift(k.pos, 3.6), 'ZZZ', '#bfe4ff', 0.7);
    if (k.slow > 0 && Math.random() < 26 * dt) effects.burst(lift(k.pos, k.slip > 0 ? 0.3 : 2.4), k.slip > 0 ? [0xffb52e, 0xd98200] : [0x8fa3b8, 0xbfe4ff], 1, 2, 0.18);
    if (k.trick && Math.random() < 40 * dt) effects.burst(lift(k.pos, 0.8), [0xffe14d, 0xff8df2, 0x7fe0ff], 1, 4, 0.14);
    if (k.draft > 0.25 && Math.random() < 90 * dt) effects.wind(back((Math.random() - 0.5) * 3.4, 0.4 + Math.random() * 2, 2.5 + Math.random() * 2), k.vel);
    if (k.grounded && Math.abs(k.proj.lat) > track.half && Math.abs(k.speed) > 6 && Math.random() < 26 * dt) effects.burst(back((Math.random() - 0.5) * 1.8, 0.1, -1.2), track.def.dust ?? [0x8a7350, 0x6f8a45], 1, 4, 0.2);
  }

  // controls : une commande par joueur ; { auto: true } laisse l'ordinateur conduire à la place d'un joueur parti
  race.step = (dt, controls) => {
    clock += dt;
    if (!race.started) {
      const before = Math.ceil(race.countdown);
      race.countdown -= dt;
      if (race.countdown <= 0) { race.started = true; sounds.go(); say('Partez !');
        for (const k of karts) {
          if (k.auto) k.rev = hasard() < 0.25 ? T.startFull : 0; // l'ordinateur en réussit parfois un
          liftOff(k);
        }
      } else if (Math.ceil(race.countdown) < before && race.countdown < 3) { sounds.beep(); say(String(Math.ceil(race.countdown))); }
    } else race.time += dt;

    lead = Math.max(...humans.map((k) => k.dist));
    for (const k of karts) {
      k.spin = Math.max(0, k.spin - dt); k.safe = Math.max(0, k.safe - dt);
      const control = controls[k.seat] ?? REST;
      let c = k.auto || k.finished || control.auto ? pilot(k, dt) : control;
      if (!race.started) k.rev = c.gas && !k.auto && !control.auto ? k.rev || race.countdown : 0; // moment où il s'est mis à accélérer
      if (!race.started) c = { steer: c.steer, gas: false };
      else if (k.stall > 0) { k.stall -= dt; c = { ...c, gas: false, jump: false }; }
      trick(k, c, dt);
      const flying = !k.grounded;
      attack(k, race.started ? c : {}, dt);
      k.slow = Math.max(0, k.slow - dt); k.slip = Math.max(0, k.slip - dt); k.hot = Math.max(0, k.hot - dt);
      if (race.started && c.item && !k.spin && !k.finished) objets.use(k);
      const s0 = k.proj.s, ev = drive(k, race.started ? c : { steer: 0, brake: Math.abs(k.speed) > 0.1 }, dt, track);
      k.dist += ahead(s0, k.proj.s);
      k.air = k.grounded ? 0 : k.air + dt;
      if (track.gapAt(k.proj.s) && k.pos.y < k.proj.y - 1.4) rescue(k);
      if (k.grounded) k.flight = false;
      else if (!flying && onRamp(k)) { k.flight = true; k.ai.trick = k.auto && hasard() < 0.45; }
      if (ev.land !== undefined && k.trick) { k.trick = 0; if (!k.pound && !k.spin) turbo(k, T.trickBoost, isPlayer(k) && 'Belle figure !'); }
      if (ev.spark && isPlayer(k)) sounds.spark(ev.spark);
      draft(k, dt);
      if (ev.jump) { k.hero?.jump(); if (isPlayer(k)) sounds.jump(); }
      if (ev.boost && isPlayer(k)) sounds.boost();
      if (ev.wall && isPlayer(k)) { sounds.bump(); shake(Math.min(0.4, ev.wall / 25)); }
      if (ev.land !== undefined) { if (k.pound) land(k); else if (ev.land > 9) { k.hero?.land(); if (isPlayer(k)) shake(0.2); } }
      if (k.pound && k.grounded) land(k);

      for (const p of track.def.pads) { const d = ahead(p.at * L, k.proj.s); if (k.grounded && d >= 0 && d < 6 && Math.abs(k.proj.lat - p.lat) < 2.3 && k.boost < T.padBoost - 0.1) turbo(k, T.padBoost); }
      for (const b of boxes) if (!b.off && Math.abs(k.pos.y + 1 - b.y) < 2.4 && Math.hypot(k.pos.x - b.m.position.x, k.pos.z - b.m.position.z) < k.radius + 0.9) {
        b.off = T.boxBack; b.m.visible = false;
        effects.burst(b.m.position, [0xffb13d, 0xff5f8f, 0x6b7bff, 0xffffff], 18, 8, 0.17);
        if (!k.finished) openBox(k);
      }
      touchMonsters(k);

      // Tours : les postos et les bières reviennent à chaque passage de la ligne
      const lap = Math.floor(k.dist / L) + 1;
      if (lap > k.lap && !k.finished) {
        k.lap = lap;
        if (k.sieste) k.postos = T.postos;
        if (k.biere) k.bieres = T.bieres;
        if (libre) { /* on tourne tant qu'on veut */ } else if (lap > T.laps) {
          k.finished = race.time;
          k.posto = 0;
          if (k.human) { k.auto = true; race.over = humans.every((o) => o.finished); }
          if (k === player) sounds.finish(k.place);
          else if (k.human) say(`${k.name} est à l’arrivée !`);
        } else if (k === player) { say(lap === T.laps ? 'Dernier tour !' : `Tour ${lap}`); sounds.wave(); }
      }
      trail(k, dt);
    }
    touchKarts();
    [...karts].sort((a, b) => (a.finished || 1e9) - (b.finished || 1e9) || (a.finished ? a.place - b.place : b.dist - a.dist)).forEach((k, i) => { k.place = i + 1; });

    for (const b of boxes) {
      if (b.off > 0 && (b.off -= dt) <= 0) { b.off = 0; b.m.visible = true; }
      b.m.rotation.set(0.25 * Math.sin(clock * 1.3 + b.s), clock * 1.4 + b.lat, 0);
      b.m.position.y = b.y + 0.12 * Math.sin(clock * 2.4 + b.lat);
    }
    for (let i = waiting.length - 1; i >= 0; i--) if ((waiting[i].t -= dt) <= 0 && !karts.some((k) => Math.abs(ahead(k.proj.s, waiting[i].s)) < 30)) { monsters.spawn(waiting[i].s, (hasard() - 0.5) * track.half, waiting[i].type); waiting.splice(i, 1); }
    objets.update(dt);
    monsters.update(dt, (m) => effects.burst(lift(m.pos, 0.4), [m.color, 0xffffff], 22, 8, 0.18));
    bananas.update(dt, [...monsters.list.filter(monsters.isAlive), ...karts.filter((k) => k.posto <= 0)], explode);

    for (const k of karts) {
      pose(k, dt, track, clock);
      k.object.visible = k.safe <= 0 || k.spin > 0 || Math.floor(k.safe * 14) % 2 === 0;
      if (k.stall > 0 && race.started) k.tilt.rotation.z += 0.05 * Math.sin(clock * 60);
      if (k.gauge) showGauge(k);
      if (k.bubble) k.bubble.material.uniforms.time.value = clock;
      if (k.bubble) k.bubble.visible = k.posto > 0 && (k.posto > 0.7 || Math.floor(k.posto * 12) % 2 === 0); // clignote avant la fin
      k.hero?.update(dt, { moving: false, grounded: k.air < 0.12, vy: k.vel.y, pounding: k.pound > 0, stomping: k.stomp > 0, eating: k.eat > 0, posto: k.posto > 0, pouring: k.verse > 0, slashing: k.sabre > 0, fill: k.biere ? k.bieres / T.bieres : 1, superFoot: superReady(k) || (k.pound > 0 && k.strike.super) });
      k.kart.missiles?.forEach((m, i) => { m.visible = i < k.ammo; }); // on voit ce qui lui reste
      if (!k.hero) { const b = 1 + 0.05 * Math.sin(clock * 9 + k.radius * 40); k.rider.scale.set(1.12 / b, 1.12 * b, 1.12 / b); k.rider.rotation.z = -k.steer * 0.2; }
      if (superReady(k) && Math.random() < 10 * dt) effects.burst(lift(k.pos, 1), [0xffe14d, 0xfff3b0], 1, 3, 0.1);
    }
    showAim();
  };
  // Viseur jaune : ce que visera ta banane ou ta noisette. Rouge : le kart que poursuit ton abeille
  let aimed = null, look = 0;
  function showAim() {
    const { mine, bee } = sights, on = race.aide && race.started && !player.finished && !player.auto;
    if (!(look++ % 6)) aimed = on && player.ammo > 0 && player.spin <= 0 ? aim(player) : null;
    if (aimed?.home !== undefined && !monsters.isAlive(aimed)) aimed = null;
    const chased = on ? objets.bees.find((b) => b.owner === player)?.to : null;
    for (const [sight, to] of [[mine, aimed === chased ? null : aimed], [bee, chased]]) {
      sight.visible = !!to;
      if (!to) continue;
      sight.position.copy(to.pos).y += to.height * 0.5;
      sight.scale.setScalar(Math.max(2.6, camDistance(to) * 0.085) * (1 + 0.06 * Math.sin(clock * 8)));
      sight.material.rotation = sight === bee ? clock * 2 : 0;
    }
  }
  const camDistance = (o) => o.pos.distanceTo(player.pos) + 6;

  // Classement final ; ceux qui roulent encore reçoivent un temps estimé
  race.results = () => { let least = 0; return karts.map((k) => ({ k, time: k.finished || race.time + (T.laps * L - k.dist) / (D.speed * 0.93) })).sort((a, b) => a.k.place - b.k.place).map((o) => { o.time = least = Math.max(least, o.time); return o; }); };
  // Résumé de l'état de la course en un nombre : deux appareils qui calculent la même course obtiennent le même
  race.digest = () => {
    let h = 2166136261;
    const add = (v) => { number[0] = v; h = Math.imul(h ^ words[0], 16777619); h = Math.imul(h ^ words[1], 16777619); };
    for (const k of karts) { add(k.pos.x); add(k.pos.y); add(k.pos.z); add(k.heading); add(k.speed); add(k.hearts * 64 + k.ammo * 8 + k.place); add(k.spin); add(NOMS.indexOf(k.item)); add(k.slow); if (k.biere) add(k.bieres + k.verse); if (k.epee) add(k.sabre); }
    for (const b of objets.bees) add(b.s);
    for (const p of objets.puddles) add(p.s);
    for (const m of monsters.list) { add(m.pos.x); add(m.pos.z); }
    for (const b of bananas.list) add(b.object.position.x);
    return h >>> 0;
  };
  race.dispose = () => {
    monsters.clear(); bananas.clear(); objets.clear();
    for (const t of race.tags) { t.material.map.dispose(); t.material.dispose(); }
    scene.remove(group);
  };
  race.step(0, []);
  return race;
}
