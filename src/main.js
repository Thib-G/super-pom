import './maths.js'; // en premier : tous les calculs en dépendent
import * as THREE from 'three';
import { engine, initAudio, mute, sounds } from './audio.js';
import * as championnat from './championnat.js';
import { createEffects } from './effects.js';
import { semer } from './hasard.js';
import { createInput } from './input.js';
import { D } from './karts.js';
import { createWorld } from './monde.js';
import { HEROS, IDS, MUNITIONS, POUVOIRS, PREMIER, grille, peut, pouvoir } from './heros.js';
import { createHero } from './monkey.js';
import { policesPretes } from './polices.js';
import { RACERS, T, createRace } from './race.js';
import { createPodium } from './podium.js';
import { VUES, createDirector } from './replay.js';
import { CODE, cleanCode, cleanName } from './reseau.js';
import { createSalon } from './salon.js';
import { LOW } from './textures.js';
import { TRACES } from './traces.js';
import { createVol } from './visite.js';
import { OBJETS } from './objets.js';

const STEP = 1 / 60, CIRCUITS = Object.keys(TRACES);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.5 : 2)); // ménage les téléphones
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping; // garde les couleurs des peluches
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 700);
const effects = createEffects(scene), input = createInput();
const ui = Object.fromEntries(['place', 'lap', 'time', 'items', 'hearts', 'map', 'banner', 'toast', 'menu', 'title', 'result', 'board', 'heroes', 'circuits', 'choices', 'ou', 'source', 'help', 'astuce', 'credit', 'play', 'again', 'quit', 'pause', 'hud', 'review', 'replay', 'rseek', 'rplay', 'rspeed', 'rview', 'rkart', 'rclose', 'adeux', 'duo', 'entree', 'prenom', 'creer', 'code', 'rejoindre', 'appel', 'lecode', 'partager', 'etat', 'lieu', 'objet', 'coupe', 'dore', 'libre', 'voler'].map((id) => [id, document.getElementById(id)]));

const game = { state: 'menu', hero: PREMIER, circuit: 'jungle', shake: 0, yaw: 0, fov: 62, fly: 0, libre: false, tour: 0, penche: 0, endTimer: 0, bannerTimer: 0, toastTimer: 0, wrong: 0, hold: 0, stalled: 0, idle: 0, hints: 0 };
const heroes = {}; // exemplaires chargés : { pom: [un, deux], … }
let world = null, race = null, busy = true;
let vol = null; // visite libre : la caméra qui vole, ou null en kart
let cup = null, podium = null, souhait = null; // souhait : le héros choisi au menu, pour repartir de zéro ; championnat en cours (championnat.js), et son podium
let salon = null; // partie en ligne en cours (salon.js)
let tape = null; // la dernière course : { seed, players, me, inputs }, les commandes de chaque joueur à chaque pas de temps
let replay = null; // replay en cours : { i, goal, paused, speed, view, kart, director }
const viewed = () => (replay ? race.karts[replay.kart] : race.player);

// --- Messages
function say(text) {
  const big = /^(\d|Partez|Tour|Dernier)/.test(text), el = big ? ui.banner : ui.toast;
  if (replay && (!big || replay.goal)) return;
  if (!big && game.toastTimer > 1.7) return; // un message plus important est affiché
  el.textContent = text;
  if (big) game.bannerTimer = 1.1; else game.toastTimer = 1.6;
}
const shake = (v) => { if (replay && (replay.goal || viewed() !== race.player)) return; game.shake = Math.max(game.shake, v); };
const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;

// --- Plan du circuit, pendant la course
function drawTrack(canvas, points, { color = '#fff', width = 5, dots = [] } = {}) {
  const g = canvas.getContext('2d'), xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), pad = 14, k = Math.min((canvas.width - pad * 2) / (x1 - x0), (canvas.height - pad * 2) / (z1 - z0));
  const at = (x, z) => [canvas.width / 2 - (x - (x0 + x1) / 2) * k, canvas.height / 2 - (z - (z0 + z1) / 2) * k];
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.lineJoin = g.lineCap = 'round';
  for (const [w, c] of [[width + 5, '#2b1a0eb0'], [width, color]]) {
    g.lineWidth = w; g.strokeStyle = c; g.beginPath();
    for (const p of points) g.lineTo(...at(p[0], p[1]));
    g.closePath(); g.stroke();
  }
  for (const d of dots) { const [x, y] = at(d.x, d.z); g.fillStyle = d.color; g.strokeStyle = '#2b1a0e'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, d.r, 0, 7); g.fill(); g.stroke(); }
}
const outline = (def) => new THREE.CatmullRomCurve3(def.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal').getSpacedPoints(110).map((p) => [p.x, p.z]);
const outlines = Object.fromEntries(CIRCUITS.map((id) => [id, outline(TRACES[id])]));
const DOT = { rond: '#e5567a', sauteur: '#2fb7a8', epineux: '#f08a24', limace: '#a8623a' };

// --- Affichage pendant la course ; n'écrit que ce qui change
const shown = {};
function put(key, el, text) { if (shown[key] !== text) { shown[key] = text; el.textContent = text; } }
function showHud() {
  const k = viewed();
  put('place', ui.place, `${k.place}${k.place === 1 ? 'er' : 'e'}`);
  put('lap', ui.lap, `Tour ${Math.min(T.laps, Math.max(1, k.lap))}/${T.laps}`);
  put('time', ui.time, clockText(k.finished || race.time));
  put('hearts', ui.hearts, '♥'.repeat(k.hearts));
  if (!replay) showItems(k);
  drawTrack(ui.map, outlines[game.circuit], { dots: [...(vol ? [{ x: vol.pos.x, z: vol.pos.z, color: '#fff', r: 8 }] : []), ...[...race.karts].sort((a, b) => (a === k) - (b === k)).map((o) => ({ x: o.pos.x, z: o.pos.z, color: o.human && o !== race.player ? '#ff5fd2' : HEROS[o.id]?.point ?? DOT[o.id], r: o === k ? 8 : o.human ? 7 : 5 }))] });
}
function showItems(k) {
  const row = (icon, n, total) => `<span>${icon.repeat(n)}<i>${icon.repeat(Math.max(0, total - n))}</i></span>`;
  const pied = k.pieds && k.charge >= T.superHits;
  const items = (k.munition ? row(k.munition.icone, k.ammo, k.munition.depart ?? T.ammo) : '') + (pied ? '<b>🦶 Super Gros Pied !</b>' : k.pieds ? row('🦶', k.charge, T.superHits) : '') + (k.sieste ? row('💤', k.postos, T.postos) : '') + (k.biere ? row('🍺', k.bieres, T.bieres) : '');
  if (shown.objet !== k.item) { // sans objet, l'emplacement reste visible, avec un « ? »
    shown.objet = k.item;
    const o = OBJETS[k.item], pad = document.querySelector('.pad[data-action=item]'), name = o?.nom ?? 'Pas d’objet';
    for (const el of [ui.objet, pad]) { el.classList.toggle('vide', !o); el.querySelector('b').textContent = o?.icon ?? '?'; }
    ui.objet.querySelector('span').textContent = o?.nom ?? '';
    pad.setAttribute('aria-label', name);
    if (o && game.hints++ < 2) { // les deux premières fois, on explique comment s'en servir
      const key = input.touch ? 'touche le bouton jaune' : input.pad ? `bouton ${ui.objet.querySelector('.a-manette').textContent}` : 'touche C';
      ui.toast.textContent = `${o.icon} ${name} : ${key} !`; game.toastTimer = 2.5;
    }
  }
  if (shown.items !== items) { shown.items = items; ui.items.innerHTML = items; document.querySelector('.pad[data-action=pound]').classList.toggle('super', pied); }
}

// --- Records : meilleur temps par circuit et par personnage
const recordKey = () => `super-pom-course-${TRACES[game.circuit].record ?? game.circuit}-${game.hero}`;
function readBest() { try { return Number(localStorage.getItem(recordKey())) || 0; } catch { return 0; } }

// --- Mondes et courses
const frame = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); setTimeout(r, 120); }); // laisse le message de chargement s'afficher
async function loadWorld(id) {
  if (world?.id === id) return;
  race?.dispose(); race = null;
  world?.dispose();
  world = null;
  await frame();
  await policesPretes;
  world = createWorld(id, scene, renderer);
  camera.far = world.far;
  game.circuit = id;
}
function startRace({ seed, players, me, libre }) {
  race?.dispose();
  semer(seed);
  for (const h of Object.values(heroes).flat()) h.reset();
  race = createRace({ scene, world, heroes, players, me, effects, say, shake, libre });
  setVol(false);
  Object.assign(game, { tour: 0, penche: 0, shake: 0, hold: 0, stalled: 0, endTimer: 0, endTimer2: 0, wrong: 0, bannerTimer: 0, toastTimer: 0, yaw: race.player.heading, fov: 62 });
  focus.copy(race.player.pos);
}

// --- Caméra
const focus = new THREE.Vector3(), want = new THREE.Vector3();
function chase(dt) {
  const k = viewed(), c = (HEROS[k.id] ?? HEROS[PREMIER]).camera, portrait = camera.aspect < 0.8;
  if (k.finished) game.yaw += dt * 0.5; // tourne autour du vainqueur
  else {
    const goal = k.spin > 0 ? game.yaw : k.heading, diff = Math.atan2(Math.sin(goal - game.yaw), Math.cos(goal - game.yaw));
    game.yaw += diff * (1 - Math.exp(-(k.drift ? 4 : 6.5) * dt));
  }
  focus.x = k.pos.x; focus.z = k.pos.z;
  focus.y += (k.pos.y - focus.y) * (1 - Math.exp(-(k.grounded ? 12 : 5) * dt));
  const back = c.back * (portrait ? 1.15 : 1) + (k.boost > 0 ? 0.6 : 0), stick = input.camera(), free = !replay && game.state === 'race' && !k.finished;
  // Stick droit : tourne autour du kart, monte ou descend ; tout revient en place quand on le lâche
  game.tour += ((free ? stick.rx * 2.7 : 0) - game.tour) * (1 - Math.exp(-7 * dt));
  game.penche += ((free ? stick.ry : 0) - game.penche) * (1 - Math.exp(-7 * dt));
  const angle = game.yaw - game.tour + (free && input.looking() ? Math.PI : 0), dx = Math.sin(angle), dz = Math.cos(angle), up = c.up - game.penche * (game.penche > 0 ? 2.2 : 4.5);
  want.set(focus.x - dx * back, focus.y + up, focus.z - dz * back);
  want.y = Math.max(want.y, world.track.groundAt(want.x, want.z) + 1.2);
  { // Entre les murs d'une tranchée ou d'un tunnel, la caméra reste au-dessus de la route
    const { track } = world, p = track.project(want.x, want.z), max = track.half - 0.4;
    if (track.cutAt(p.s) && Math.abs(p.lat) > max) { const y = want.y; track.point(p.s, Math.sign(p.lat) * max, want).setY(y); }
    if (track.tunnelAt(p.s)) want.y = Math.min(want.y, p.y + 6.3);
  }
  camera.position.copy(want);
  camera.lookAt(focus.x + dx * 5, focus.y + c.look, focus.z + dz * 5);
  const s = game.shake ** 2 * 0.7;
  camera.position.x += (Math.random() - 0.5) * s;
  camera.position.y += (Math.random() - 0.5) * s;
  const fov = (portrait ? 78 : 62) + 9 * Math.min(1.35, Math.max(0, k.speed) / D.speed) - 5 + (k.boost > 0 ? 7 : 0);
  game.fov += (fov - game.fov) * (1 - Math.exp(-5 * dt));
}
// --- Visite libre : on roule seul, et on décolle quand on veut
const HOW = { // les commandes en vol
  clavier: () => 'En volant : ↑ ↓ pour avancer et reculer, ← → pour tourner, Espace pour monter, C pour descendre, V et B ou la souris pour regarder en haut et en bas.',
  manette: () => `En volant : stick gauche pour avancer et tourner, stick droit pour regarder, ${document.querySelector('[data-touche=gas]').textContent} pour monter, ${document.querySelector('[data-touche=brake]').textContent} pour descendre.`,
  doigt: () => 'En volant : pouce gauche pour avancer et tourner, glisse à droite pour regarder.',
};
let taught = false;
function setVol(on) {
  if (!on === !vol) return;
  vol = on ? createVol(world.track, camera, world.far) : null;
  document.body.classList.toggle('vol', on);
  ui.voler.querySelector('span').textContent = on ? '↩ Revenir au kart' : '🕊️ Voler';
  if (!on) { game.tour = game.penche = 0; return; }
  if (!taught) { taught = true; ui.toast.textContent = HOW[input.touch ? 'doigt' : input.pad ? 'manette' : 'clavier'](); game.toastTimer = 7; }
}
function flying(dt) {
  if (game.state === 'race') vol.update(dt, input.fly());
  vol.look(focus);
  game.fov += ((camera.aspect < 0.8 ? 78 : 64) - game.fov) * (1 - Math.exp(-5 * dt));
}
// Derrière le menu : survol du circuit
function flyover(dt) {
  game.fly = (game.fly + dt * 9) % world.track.length;
  const p = world.track.point(game.fly, 0), q = world.track.point(game.fly + 26, 0);
  // Baisse la tête près de l'arrivée pour passer sous la banderole
  const gap = Math.min(game.fly, world.track.length - game.fly), low = THREE.MathUtils.smoothstep(gap, 4, 20);
  camera.position.set(p.x, p.y + 2.6 + 2.9 * low, p.z);
  camera.lookAt(q.x, q.y + 2.2, q.z);
  focus.copy(q);
  game.fov = camera.aspect < 0.8 ? 80 : 64;
}

// Les commandes des deux joueurs en ligne, ou null tant que celles de l'autre ne sont pas arrivées
const AUTO = { auto: true }, REST = { steer: 0 };
function myControl() {
  const k = race.player;
  return input.control({ hero: k.id, started: race.started, item: !!k.item && !(k.item === 'coeur' && k.hearts >= T.heartsMax) }); // cœurs au maximum : on lance plutôt une banane
}
function onlineControls() {
  const other = race.karts.find((k) => k.human && k !== race.player);
  const pair = salon.sync.take(myControl, salon.lost ? AUTO : other.finished ? REST : null);
  return pair && (tape.me ? [pair[1], pair[0]] : pair);
}
// Renvoie faux s'il faut attendre l'autre joueur
function step(dt) {
  const online = !replay && salon?.live;
  if (game.libre && input.take('voler')) setVol(!vol);
  const controls = replay ? tape.inputs[replay.i++] : online ? onlineControls() : salon ? [AUTO, AUTO] : [vol ? { steer: 0, brake: race.player.speed > 1 } : myControl()];
  if (!controls) return false;
  if (online || (game.state === 'race' && !game.libre)) tape.inputs.push(controls);
  race.step(dt, controls);
  if (online) {
    salon.sync.stepped(race.digest);
    if ((salon.lost ? race.player.finished : race.over) && (game.endTimer2 += dt) > 2.6) { salon.live = false; showDuo(); }
  }
  effects.update(dt);
  game.shake = Math.max(0, game.shake - 1.8 * dt);
  const k = race.player, along = Math.cos(k.heading - world.track.heading(k.proj.s));
  game.wrong = race.started && !game.libre && !k.finished && along < -0.4 && k.speed > 3 ? game.wrong + dt : 0;
  if (game.wrong > 1) { ui.toast.textContent = 'Demi-tour !'; game.toastTimer = 0.3; }
  if (replay) { if (replay.i >= tape.inputs.length) closeReplay(); }
  else if (k.finished && game.state === 'race' && (game.endTimer += dt) > 2.6) finish();
  return true;
}

// --- Menus
function showMenu(state) {
  game.state = state;
  opened = state === 'over' ? performance.now() : 0;
  input.enabled = false;
  input.reset();
  engine(false);
  ui.menu.hidden = false;
  ui.hud.hidden = state !== 'pause';
  document.body.classList.remove('course');
  const paused = state === 'pause', over = state === 'over', duo = state === 'duo';
  ui.menu.classList.toggle('over', over);
  ui.choices.hidden = ui.help.hidden = ui.astuce.hidden = ui.credit.hidden = paused || over || duo;
  ui.adeux.hidden = ui.coupe.hidden = ui.libre.hidden = ui.source.hidden = state !== 'menu';
  document.body.classList.toggle('podium', state === 'podium');
  ui.play.hidden = false;
  ui.play.disabled = busy; ui.again.disabled = ui.review.disabled = false;
  ui.quit.textContent = 'Menu'; ui.again.textContent = 'Recommencer';
  ui.board.hidden = !over;
  ui.quit.hidden = state === 'menu';
  ui.again.hidden = state === 'menu';
  ui.review.hidden = !over;
  ui.title.textContent = paused ? 'Pause' : over ? 'Arrivée !' : duo ? 'Jouer à deux' : 'Super Pom Kart';
  if (!over) ui.result.textContent = '';
  ui.play.textContent = paused ? 'Reprendre' : over ? 'Circuit suivant' : 'Course !';
  ui.again.hidden ||= duo;
  showDuo();
  showCup();
  if (paused && game.libre) {
    ui.again.hidden = true;
    ui.title.textContent = TRACES[game.circuit].name;
    ui.etat.textContent = `Visite libre. ${HOW[input.touch ? 'doigt' : input.pad ? 'manette' : 'clavier']()}`;
  }
}
const ordinal = (n) => `${n}${n === 1 ? 'er' : 'e'}`;
function finish() {
  if (salon) { showMenu('over'); return; }
  const k = race.player, best = readBest(), record = !best || k.finished < best;
  if (record) try { localStorage.setItem(recordKey(), k.finished); } catch { /* stockage indisponible */ }
  if (cup) championnat.marquer(cup, race.results().map(({ k: o }) => ({ id: o.id, nom: o.name })));
  showMenu('over');
  if (cup) { ui.result.textContent = `${k.name} termine ${ordinal(k.place)} : +${championnat.POINTS[k.place - 1]} points.${record ? ' Nouveau record !' : ''}`; return; }
  ui.result.textContent = `${k.name} termine ${ordinal(k.place)} en ${clockText(k.finished)}. ${record ? 'Nouveau record !' : `Record : ${clockText(best)}`}`;
  fillBoard();
}

// --- Championnat : les écrans. Rien ici pendant une partie en ligne
const lireCup = () => championnat.enCours(IDS, CIRCUITS.length);
function openCup() {
  souhait = game.hero;
  cup = lireCup() ?? championnat.nouveau(game.hero);
  game.hero = cup.hero;
  mark();
  showMenu('coupe');
}
function closeCup() { podium?.dispose(); podium = null; cup = null; }
function showCup() {
  const { state } = game, saved = lireCup();
  ui.coupe.textContent = saved ? `Championnat (${saved.courses}/${CIRCUITS.length})` : 'Championnat';
  ui.coupe.disabled = busy;
  if (!cup) return;
  const n = cup.courses, name = RACERS[cup.hero].name;
  if (state === 'pause') {
    ui.again.hidden = true;
    ui.etat.textContent = `Championnat, course ${n + 1} sur ${CIRCUITS.length}. Si tu retournes au menu, cette course sera à refaire.`;
    return;
  }
  ui.choices.hidden = ui.help.hidden = ui.astuce.hidden = ui.credit.hidden = true;
  ui.play.textContent = n < CIRCUITS.length ? `Course ${n + 1} : ${TRACES[CIRCUITS[n]].name}` : 'Le podium !';
  ui.play.hidden = state === 'podium';
  ui.board.hidden = state === 'podium' || !n;
  ui.again.hidden = state === 'over' || (state === 'coupe' && !n);
  ui.again.textContent = state === 'podium' ? 'Nouveau championnat' : souhait === cup.hero ? 'Repartir de zéro' : `Repartir de zéro avec ${RACERS[souhait].name}`;
  if (state === 'coupe') {
    ui.title.textContent = 'Championnat';
    ui.result.textContent = n ? `${name} a couru ${n} course${n > 1 ? 's' : ''} sur ${CIRCUITS.length}.` : `${name} court sur les ${CIRCUITS.length} circuits à la suite. Le premier marque ${championnat.POINTS[0]} points, le dernier ${championnat.POINTS.at(-1)}. Les trois meilleurs gagnent une coupe !`;
  }
  ui.board.replaceChildren(...cup.scores.map((s) => {
    const li = document.createElement('li');
    if (s.id === cup.hero) li.className = 'moi';
    li.append(Object.assign(document.createElement('span'), { textContent: s.nom }), Object.assign(document.createElement('time'), { textContent: `+${s.gain}   ${s.total} pts` }));
    return li;
  }));
}
function openPodium() {
  const metal = championnat.coupe(cup), first = championnat.gagner(cup.hero, metal), [best] = cup.scores, mine = cup.scores.findIndex((s) => s.id === cup.hero), me = cup.scores[mine];
  championnat.oublier();
  race?.dispose(); race = null;
  for (const h of Object.values(heroes).flat()) h.reset();
  podium = createPodium({ scene, world, heroes, trois: cup.scores.slice(0, 3), metal, rang: mine, effects });
  showMenu('podium');
  mark();
  ui.title.textContent = metal ? `Coupe d${metal === 'bronze' ? 'e ' : '’'}${metal} !` : 'Le podium';
  ui.result.textContent = `${metal === 'or' ? `${me.nom} gagne le championnat avec ${me.total} points !` : `${me.nom} termine ${ordinal(mine + 1)} avec ${me.total} points. ${best.nom} gagne avec ${best.total} points.`}${first ? ' Tu as débloqué le kart doré !' : ''}`;
  sounds.finish(metal ? 1 : 6);
}
async function playCup() {
  souhait = cup.hero;
  if (cup.courses >= CIRCUITS.length) return openPodium();
  const id = CIRCUITS[cup.courses];
  await chooseCircuit(id);
  if (cup && world?.id === id) go();
}
function restartCup() { closeCup(); championnat.oublier(); game.hero = souhait; cup = championnat.nouveau(souhait); mark(); showMenu('coupe'); }
ui.coupe.addEventListener('click', () => { if (!busy) openCup(); });
ui.dore.addEventListener('click', () => { championnat.basculerDore(game.hero); mark(); });

function fillBoard() {
  const { player } = race;
  ui.board.replaceChildren(...race.results().map(({ k: o, time }) => {
    const li = document.createElement('li'), racing = o.human && !o.finished; // en ligne, l'autre roule peut-être encore
    if (o === player) li.className = 'moi';
    li.append(Object.assign(document.createElement('span'), { textContent: salon && o === player ? `${o.name} (toi)` : o.name }), Object.assign(document.createElement('time'), { textContent: racing ? 'en course…' : clockText(time) }));
    return li;
  }));
}
async function run(task, label = 'Chargement…') {
  if (busy) return;
  busy = ui.play.disabled = true;
  const text = ui.play.textContent;
  ui.play.textContent = label;
  try { await task(); ui.play.textContent = text; } catch (e) { console.error(e); ui.play.textContent = 'Le chargement a échoué, réessaie'; }
  busy = ui.play.disabled = ui.coupe.disabled = false;
  showDuo();
}
// Aide et boutons au doigt du héros choisi, écrits d'après sa fiche (heros.js)
function showHero(id) {
  const { gestes, munition } = HEROS[id], arme = MUNITIONS[munition], coup = POUVOIRS[pouvoir(id, 'coup')], special = POUVOIRS[pouvoir(id, 'special')], tir = `${arme.nom} ${arme.sorte ?? 'explosive'}`;
  const fill = (name, text) => { for (const el of document.querySelectorAll(`[data-fiche=${name}]`)) { el.textContent = text ?? ''; if (el.tagName === 'DD') el.hidden = el.previousElementSibling.hidden = !text; } };
  fill('munition', arme.nom); fill('tir', `${arme.un ?? 'une'} ${tir}`); fill('coup', coup?.aide); fill('special', special?.aide);
  for (const c of ['fire', 'power', 'drop']) fill(c, gestes[c] === 'lancer' ? `${tir} (stick vers le bas : derrière toi)` : POUVOIRS[gestes[c]]?.aide); // manette
  const lines = (box, rows) => { for (const el of document.querySelectorAll('.ligne-' + box)) el.remove(); for (const dl of document.querySelectorAll(`dl[data-${box}]`)) { const end = dl.querySelector(`[data-avant=${box}]`); for (const [t, d] of rows) for (const [tag, text] of [['dt', t], ['dd', d]]) dl.insertBefore(Object.assign(document.createElement(tag), { textContent: text, className: 'ligne-' + box }), end); } };
  lines('plus', [coup, special].flatMap((p) => (p?.plus ? [p.plus] : [])));
  const pads = ['fire', 'drop', 'power'].filter((c) => gestes[c] && gestes[c] !== 'derriere').map((c) => ({ c, p: gestes[c] === 'lancer' ? { icone: arme.icone, nom: `Lancer ${arme.un ?? 'une'} ${arme.nom}`, doigt: tir } : POUVOIRS[gestes[c]] }));
  lines('boutons', pads.map(({ c, p }) => [c === 'power' ? p.nom : p.icone, p.doigt]));
  for (const [c, action] of [['fire', 'throw'], ['drop', 'drop'], ['power', 'pound']]) {
    const el = document.querySelector(`.pad[data-action=${action}]`), p = pads.find((o) => o.c === c)?.p;
    el.hidden = !p;
    if (!p) continue;
    el.querySelector('b').textContent = p.icone; el.setAttribute('aria-label', p.nom);
    const name = el.querySelector('span'); if (name) name.textContent = p.nom;
  }
}
// Les héros qui courent quand on joue seul avec celui-ci. Un modèle n'est chargé que lorsqu'on en a besoin.
const besoin = (id) => grille([null, id]).filter((h) => HEROS[h] && !heroes[h]);
const loadHeroes = (ids) => Promise.all(ids.map(async (id) => { const h = await createHero(id); heroes[id] ??= [h]; }));
function mark() {
  for (const b of ui.heroes.querySelectorAll('[data-hero]')) {
    const metal = championnat.meilleure(b.dataset.hero);
    b.setAttribute('aria-pressed', b.dataset.hero === game.hero);
    b.lastChild.textContent = `${RACERS[b.dataset.hero].name}${metal ? ` ${championnat.COUPES[metal].icon}` : ''}`;
  }
  ui.dore.hidden = championnat.meilleure(game.hero) !== 'or';
  ui.dore.setAttribute('aria-pressed', championnat.dore(game.hero));
  ui.dore.textContent = championnat.dore(game.hero) ? '✨ Kart doré' : 'Kart doré';
  for (const b of ui.circuits.children) b.setAttribute('aria-pressed', b.dataset.circuit === game.circuit);
  showHero(game.hero);
  ui.credit.textContent = TRACES[game.circuit].credit ?? '';
}
function chooseHero(id) {
  if (salon && salon.starting) return;
  game.hero = id; mark(); salon?.changed();
  if (!salon && !busy && besoin(id).length) return run(() => loadHeroes(besoin(game.hero)));
}
const chooseCircuit = (id) => run(async () => { await loadWorld(id); mark(); });
function go(seed = Math.floor(Math.random() * 2 ** 32), players = [{ hero: game.hero, gold: championnat.dore(game.hero) }], me = 0, libre = false) {
  const sound = initAudio();
  Object.keys(shown).forEach((k) => delete shown[k]);
  tape = { seed, players, me, libre, inputs: [] };
  game.libre = libre;
  document.body.classList.toggle('libre', libre);
  startRace(tape);
  resume();
  if (!sound) { ui.toast.textContent = document.body.classList.contains('touch') ? 'Touche l’écran pour avoir le son' : 'Clique ou appuie sur une touche pour avoir le son'; game.toastTimer = 5; }
}
function resume() {
  input.reset();
  input.enabled = true;
  ui.menu.hidden = true;
  ui.hud.hidden = false;
  document.body.classList.add('course');
  game.state = 'race';
  acc = 0;
}

// --- Partie en ligne : les écrans ; le reste est dans salon.js
const NAME_KEY = 'super-pom-prenom', pauseMs = (ms) => new Promise((r) => setTimeout(r, ms));
try { ui.prenom.value = cleanName(localStorage.getItem(NAME_KEY)); } catch { /* stockage indisponible */ }
let wanted = null; // circuit choisi par celui qui a créé la partie
async function follow(id) {
  wanted = id;
  while (salon && wanted && (busy || world?.id !== wanted)) { if (busy) await pauseMs(50); else await chooseCircuit(wanted); }
}
function openDuo(code = '') {
  salon = createSalon(() => ({ name: ui.prenom.value, hero: game.hero, circuit: game.circuit }), CIRCUITS, {
    change: showDuo,
    circuit: follow,
    async load(circuit, players) {
      await follow(circuit);
      if (world?.id !== circuit) throw new Error('circuit non chargé');
      const id = players[0].hero;
      await loadHeroes(players.map((p) => p.hero).filter((h, i, all) => !heroes[h] && all.indexOf(h) === i));
      if (players[1].hero === id) heroes[id][1] ??= await createHero(id);
    },
    launch({ seed, players, me }) { if (replay) closeReplay(); go(seed, players, me); },
    pause() { if (game.state === 'race' && !race.player.finished) showMenu('pause'); },
    resume() { if (game.state === 'pause') resumeDuo(); },
    left(wasPaused) { if (wasPaused && game.state === 'pause') resumeDuo(); ui.toast.textContent = `${salon.otherName()} est parti, l’ordinateur prend le volant`; game.toastTimer = 4; showDuo(); },
    broken() { race?.dispose(); race = null; showMenu('duo'); },
  });
  ui.code.value = cleanCode(code);
  showMenu('duo');
}
function resumeDuo() { resume(); game.hold = 3; }
function leaveDuo() { salon?.leave(); salon = null; }
// Met à jour tout ce qui dépend de la partie en ligne
function showDuo() {
  const { state } = game, inDuo = !!salon && state === 'duo';
  ui.duo.hidden = !inDuo;
  ui.etat.textContent = '';
  for (const b of ui.circuits.children) b.classList.toggle('fixe', inDuo && !salon.host);
  ui.ou.textContent = inDuo && !salon.host ? 'Le circuit, choisi par l’autre joueur' : 'Choisis ton circuit';
  if (!salon) return;
  const { stage, other } = salon, name = salon.otherName(), together = stage === 'salon';
  let status = salon.note;
  if (inDuo) {
    ui.entree.hidden = stage !== 'entree';
    ui.appel.hidden = stage !== 'attente';
    ui.lecode.textContent = salon.code;
    ui.choices.hidden = ui.play.hidden = !together;
    ui.quit.textContent = stage === 'entree' ? 'Menu' : 'Quitter la partie';
    if (stage === 'appel') status = 'Connexion…';
    if (stage === 'attente') status = 'Envoie ce code à l’autre joueur. On attend son arrivée…';
    if (together) status = `${salon.note ? `${salon.note} ` : ''}${other.name ? `${name} joue ${HEROS[other.hero].name}` : `L’autre joueur a pris ${name}`}${other.ready ? ', c’est prêt !' : ' et choisit encore.'}${salon.host ? ' C’est toi qui choisis le circuit.' : ` Circuit choisi par ${other.name || 'l’autre joueur'}.`}`;
    if (!busy) ui.play.textContent = salon.starting ? 'Départ…' : salon.ready ? `On attend ${name}…` : 'Prêt !';
  } else if (state === 'pause') {
    ui.again.hidden = true;
    ui.quit.textContent = 'Quitter la partie';
    status = salon.paused === 'autre' ? `${name} a mis la course en pause.` : 'La course est en pause pour vous deux.';
  } else if (state === 'over') {
    const k = race?.player;
    if (k) { ui.result.textContent = `Tu termines ${ordinal(k.place)} en ${clockText(k.finished)}.`; fillBoard(); }
    ui.play.hidden = ui.again.hidden = salon.lost;
    ui.again.textContent = 'Changer';
    ui.quit.textContent = salon.lost ? 'Menu' : 'Quitter la partie';
    ui.play.disabled = ui.again.disabled = salon.live || busy;
    ui.review.disabled = salon.live;
    ui.play.textContent = salon.starting ? 'Départ…' : salon.ready ? `On attend ${name}…` : 'Revanche !';
    if (!status) status = salon.live && !salon.lost ? `${name} roule encore…` : other?.ready ? `${name} veut une revanche !` : salon.lost ? `${name} est parti.` : '';
  }
  ui.etat.textContent = status;
}
function backToSalon() { race?.dispose(); race = null; salon.sync = null; salon.toggle(false); showMenu('duo'); mark(); }
const invite = () => `${location.origin}${location.pathname}?partie=${salon.code}`;
ui.libre.addEventListener('click', async () => {
  if (busy || !world) return;
  initAudio();
  if (besoin(game.hero).length) { await run(() => loadHeroes(besoin(game.hero))); if (besoin(game.hero).length) return; }
  go(undefined, undefined, 0, true);
  ui.toast.textContent = `Roule où tu veux ! Pour voler : ${input.touch ? 'touche 🕊️' : ui.voler.querySelector(input.pad ? '.a-manette' : '.souris').textContent}`; game.toastTimer = 5;
});
ui.voler.addEventListener('click', () => { if (game.libre && game.state === 'race') setVol(!vol); ui.voler.blur(); });
ui.adeux.addEventListener('click', () => { if (!busy) openDuo(); });
ui.prenom.addEventListener('change', () => { ui.prenom.value = cleanName(ui.prenom.value); try { localStorage.setItem(NAME_KEY, ui.prenom.value); } catch { /* stockage indisponible */ } });
ui.creer.addEventListener('click', () => salon.create());
function joinDuo() {
  const code = ui.code.value = cleanCode(ui.code.value);
  if (code.length === CODE) salon.join(code); else { ui.etat.textContent = `Le code compte ${CODE} lettres.`; ui.code.focus(); }
}
ui.rejoindre.addEventListener('click', joinDuo);
ui.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinDuo(); });
ui.partager.addEventListener('click', async () => {
  const url = invite();
  try {
    if (navigator.share && input.touch) return await navigator.share({ title: 'Super Pom Kart', text: 'Viens faire une course avec moi !', url });
    await navigator.clipboard.writeText(url);
    ui.partager.textContent = 'Lien copié !';
  } catch (e) { if (e.name !== 'AbortError') ui.partager.textContent = url; }
  setTimeout(() => { ui.partager.textContent = 'Partager le lien'; }, 4000);
});
addEventListener('pagehide', () => salon?.leave());
// La boucle de la course en ligne : on n'avance que si les commandes des deux joueurs sont là
function runDuo(dt) {
  if (salon.live) salon.pump();
  if (!race || !salon) return;
  if (salon.paused || game.state === 'pause') { acc = 0; return; }
  if (game.hold > 0) {
    const before = Math.ceil(game.hold);
    game.hold -= dt; acc = 0;
    if (before === 3 || Math.ceil(game.hold) < before) say(game.hold > 0 ? String(Math.ceil(game.hold)) : 'Partez !');
    return;
  }
  acc = Math.min(acc + dt * (salon.live ? salon.sync.pace() : 1), 0.25);
  let moved = false;
  while (acc >= STEP && race && salon) {
    if (!step(STEP)) { acc = Math.min(acc, STEP); break; }
    acc -= STEP; moved = true;
  }
  game.stalled = moved || !salon?.live ? 0 : game.stalled + dt;
  if (game.stalled > 1 && game.state === 'race') { ui.toast.textContent = `On attend ${salon.otherName()}…`; game.toastTimer = 0.4; }
  if (game.state === 'over' && salon?.live && (game.refresh = (game.refresh ?? 0) - dt) < 0) { game.refresh = 0.5; fillBoard(); }
}

// --- Replay : on refait la course avec les mêmes commandes et la même graine
const JUMP = 5 / STEP, SPEEDS = [1, 0.5, 0.25, 2];
function openReplay() {
  if (busy || !tape?.inputs.length || salon?.live || salon?.starting) return;
  if (salon?.ready) salon.toggle(false);
  initAudio();
  Object.keys(shown).forEach((k) => delete shown[k]);
  startRace(tape);
  replay = { i: 0, goal: 0, paused: false, speed: 1, view: 'tele', kart: race.karts.indexOf(race.player), director: createDirector(world.track, camera) };
  race.aide = false; game.toastTimer = 0;
  game.state = 'replay';
  opened = performance.now();
  acc = 0;
  ui.menu.hidden = true;
  ui.hud.hidden = ui.replay.hidden = false;
  ui.rseek.max = tape.inputs.length;
  document.body.classList.add('replay');
  showReplay();
}
function closeReplay() {
  const ended = replay.i >= tape.inputs.length;
  replay = null;
  mute(false);
  ui.replay.hidden = true;
  document.body.classList.remove('replay');
  if (!ended) { race.dispose(); race = null; } // quitté en route : le circuit défile derrière le classement
  showMenu('over');
}
function showReplay() {
  ui.rplay.textContent = replay.paused ? 'Lecture' : 'Pause';
  ui.rspeed.textContent = `Vitesse ×${String(replay.speed).replace('.', ',')}`;
  ui.rview.textContent = `Caméra : ${VUES[replay.view]}`;
  ui.rkart.textContent = `Kart : ${viewed().name}`;
}
function recut() { // nouveau plan, sans glisser depuis l'ancien
  const k = viewed();
  replay.director.reset();
  game.yaw = k.heading; game.fov = 62; game.shake = 0;
  focus.copy(k.pos);
}
function seek(to) {
  to = Math.max(1, Math.min(tape.inputs.length - 1, Math.round(to)));
  if (to <= replay.i) { startRace(tape); replay.i = 0; }
  replay.goal = to;
  engine(false);
}
const controls = {
  rplay() { replay.paused = !replay.paused; },
  rspeed() { replay.speed = SPEEDS[(SPEEDS.indexOf(replay.speed) + 1) % SPEEDS.length]; },
  rview(by = 1) { const all = Object.keys(VUES); replay.view = all[(all.indexOf(replay.view) + by + all.length) % all.length]; recut(); },
  rkart() { replay.kart = (replay.kart + 1) % race.karts.length; recut(); },
  jump(by) { seek((replay.goal || replay.i) + by * JUMP); },
  rclose: closeReplay,
};
function act(name, arg) { if (!replay) return; controls[name](arg); if (replay) showReplay(); }
for (const id of ['rplay', 'rspeed', 'rview', 'rkart', 'rclose']) ui[id].addEventListener('click', (e) => { act(id); if (e.detail) ui[id].blur(); }); // après un clic, Espace reste la pause
let dragging = false;
ui.rseek.addEventListener('input', () => { dragging = true; });
ui.rseek.addEventListener('change', () => { dragging = false; if (replay) seek(Number(ui.rseek.value)); });
ui.review.addEventListener('click', openReplay);
const REPLAY_KEYS = { Space: ['rplay'], ArrowLeft: ['jump', -1], ArrowRight: ['jump', 1], KeyC: ['rview'], KeyK: ['rkart'], KeyV: ['rspeed'], Escape: ['rclose'] };
addEventListener('keydown', (e) => {
  const todo = replay && !e.ctrlKey && !e.metaKey && !e.altKey && REPLAY_KEYS[e.code];
  if (!todo || (e.code === 'Space' && e.target.tagName === 'BUTTON')) return;
  e.preventDefault();
  if (e.code === 'Escape') e.stopImmediatePropagation();
  if (!e.repeat || todo[0] === 'jump') act(...todo);
});
// Un pas du replay ; faux tant qu'on rejoint l'instant demandé, sans rien dessiner
function playReplay(dt) {
  if (replay.goal) {
    const until = performance.now() + 14;
    mute(true);
    while (replay.i < replay.goal && performance.now() < until) step(STEP);
    if (replay.i < replay.goal) return false;
    mute(false);
    replay.goal = acc = 0;
    recut();
  } else if (!replay.paused) {
    acc += dt * replay.speed;
    while (replay && acc >= STEP) { step(STEP); acc -= STEP; }
    if (!replay) return true;
  }
  const k = viewed();
  engine(!replay.paused, k.speed, k.boost > 0, !!k.drift && k.grounded);
  if (!dragging) ui.rseek.value = replay.i;
  return true;
}

function pause() {
  if (game.state !== 'race' || race.player.finished) return;
  salon?.pause();
  showMenu('pause');
}
function unpause() { if (salon) { salon.resume(); resumeDuo(); } else resume(); }
function toMenu() { leaveDuo(); closeCup(); setVol(false); game.libre = false; document.body.classList.remove('libre'); race?.dispose(); race = null; showMenu('menu'); mark(); }

ui.heroes.addEventListener('click', (e) => { const b = e.target.closest('[data-hero]'); if (b && b.dataset.hero !== game.hero) chooseHero(b.dataset.hero); });
ui.circuits.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || busy || (salon && (!salon.host || salon.starting))) return;
  await chooseCircuit(b.dataset.circuit);
  salon?.changed();
});
ui.play.addEventListener('click', async () => {
  if (busy) return;
  initAudio();
  if (game.state === 'pause') return unpause();
  if (salon) return salon.toggle();
  if (besoin(cup?.hero ?? game.hero).length) { await run(() => loadHeroes(besoin(cup?.hero ?? game.hero))); if (besoin(cup?.hero ?? game.hero).length) return; }
  if (cup) return playCup();
  if (game.state === 'over') await chooseCircuit(CIRCUITS[(CIRCUITS.indexOf(game.circuit) + 1) % CIRCUITS.length]);
  if (world) go();
});
ui.again.addEventListener('click', () => { if (busy) return; if (salon) backToSalon(); else if (cup) restartCup(); else go(); });
ui.quit.addEventListener('click', () => { if (!busy) toMenu(); });
ui.pause.addEventListener('click', pause);
addEventListener('blur', () => { if (!salon) pause(); }); // en ligne, on ne gêne pas l'autre pour si peu
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (replay && !replay.paused) act('rplay'); engine(false); } });
addEventListener('keydown', (e) => { if (e.code === 'Escape') { if (game.state === 'pause') unpause(); else pause(); } });

// --- Plein écran : bouton des menus ou touche F. Absent sur iPhone, où le navigateur ne le permet pas
const page = document.documentElement, full = document.getElementById('full'), isFull = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
const askFull = page.requestFullscreen ?? page.webkitRequestFullscreen, canFull = !!askFull && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? false);
let leaving = false;
function labelFull() { // sur un petit écran, seul le symbole s'affiche
  const text = isFull() ? 'Quitter le plein écran' : 'Plein écran';
  full.innerHTML = `${isFull() ? '✕' : '⛶'}<span> ${text}</span>`;
  full.setAttribute('aria-label', text);
}
async function toggleFull() {
  if (!canFull) return;
  leaving = isFull();
  try { await (leaving ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : askFull.call(page, { navigationUI: 'hide' })); } catch { // refusé depuis une manette : il faut un clic ou une touche
    leaving = false;
    full.textContent = 'Clique ici ou touche F';
    setTimeout(labelFull, 2500);
  }
}
function fullChanged() {
  if (!isFull() && !leaving) { awake(); pause(); } // sorti avec Échap, que le navigateur garde pour lui
  leaving = false;
  labelFull();
}
full.hidden = !canFull;
labelFull();
document.body.classList.toggle('peut-plein', canFull);
full.addEventListener('click', (e) => { toggleFull(); if (e.detail) full.blur(); });
for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, fullChanged);
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && e.target.tagName !== 'INPUT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull(); });

// --- Visite : sans rien toucher pendant 10 s, le menu s'efface et on regarde défiler le circuit choisi
const IDLE = 10;
let visiting = false, focused = null, swallow = false; // swallow : le clic qui a réveillé le menu ne doit rien choisir
const mouse = { x: 0, y: 0 };
function visit(on) {
  if (visiting === on) return;
  visiting = on;
  game.idle = 0;
  if (on) {
    ui.lieu.textContent = TRACES[game.circuit].name;
    focused = ui.menu.contains(document.activeElement) ? document.activeElement : null;
  }
  document.body.classList.toggle('visite', on);
  if (!on) { opened = performance.now(); focused?.focus({ preventScroll: true }); }
}
function watchIdle(dt) {
  const still = game.state === 'menu' && !busy && !race && world;
  game.idle = still ? game.idle + dt : 0;
  if (!still) visit(false); else if (game.idle > IDLE) visit(true);
}
function awake() { game.idle = 0; visit(false); }
addEventListener('keydown', (e) => {
  swallow = false;
  if (!visiting) { game.idle = 0; return; }
  if (e.code === 'KeyF' && canFull && !e.ctrlKey && !e.metaKey && !e.altKey) return; // le plein écran n'interrompt pas la visite
  awake();
  e.stopImmediatePropagation();
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d/.test(e.key)) e.preventDefault();
}, true);
addEventListener('pointerdown', () => { swallow = visiting; awake(); }, true);
addEventListener('click', (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('pointermove', (e) => { // position sur l'écran : la page peut se décaler sous une souris immobile
  if (Math.hypot(e.screenX - mouse.x, e.screenY - mouse.y) < 3) return;
  mouse.x = e.screenX; mouse.y = e.screenY;
  awake();
}, true);
addEventListener('wheel', awake, { capture: true, passive: true });

// --- Menus à la manette : on déplace le bouton visé
let opened = 0;
const targets = () => [...ui.menu.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent);
function aimed() {
  const all = targets(), b = document.activeElement;
  if (all.includes(b)) return b;
  const first = all.includes(ui.play) ? ui.play : all.find((o) => ui.duo.contains(o) || o === ui.again);
  if (!busy && first) { first.focus(); return first; }
}
function moveAim(from, dir) {
  const box = (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const [x, y] = box(from), side = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1;
  let best = null, least = Infinity;
  for (const b of targets()) {
    const [u, v] = box(b), along = sign * (side ? u - x : v - y), across = Math.abs(side ? v - y : u - x);
    if (along < 8 || (side && across > along)) continue;
    const d = along + across * (side ? 3 : 0.5);
    if (d < least) { least = d; best = b; }
  }
  best?.focus();
}
input.onPad = {
  any: awake, // n'importe quel bouton ; menu et start sont ignorés juste après le réveil
  menu(a) {
    if (performance.now() - opened < 700) return; // on appuyait peut-être encore pour la course
    if (replay) return act(...{ ok: ['rplay'], back: ['rclose'], left: ['jump', -1], right: ['jump', 1], up: ['rview', 1], down: ['rview', -1] }[a]);
    const b = aimed();
    if (a === 'back') { if (game.state === 'pause') unpause(); else if (['over', 'duo', 'coupe', 'podium'].includes(game.state)) ui.quit.click(); }
    else if (b && a === 'ok') b.click();
    else if (b) moveAim(b, a);
  },
  start() {
    if (game.state === 'race') pause();
    else if (game.state === 'pause') unpause();
    else if (replay) act('rplay');
    else if (!busy && performance.now() - opened > 700 && !ui.play.hidden) ui.play.click();
  },
  lost: pause,
};
for (const type of ['click', 'keydown']) addEventListener(type, () => { if (race) initAudio(); });

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now(), acc = 0;
function render(dt) {
  if (!world) return;
  if (replay) dt = replay.paused ? 0 : dt * replay.speed;
  if (race) {
    if (replay && replay.view !== 'suivi') { game.fov = replay.director.update(dt, viewed(), replay.view); focus.copy(viewed().pos); } else if (vol) flying(dt); else chase(dt);
    showHud();
  } else if (podium) { game.fov = podium.update(dt, camera) * (camera.aspect < 0.8 ? 1.2 : 1); focus.copy(podium.focus); } else flyover(dt);
  camera.fov = game.fov;
  camera.updateProjectionMatrix();
  game.bannerTimer -= dt; game.toastTimer -= dt;
  ui.banner.style.opacity = Math.max(0, Math.min(1, game.bannerTimer * 3));
  ui.toast.style.opacity = Math.max(0, Math.min(1, game.toastTimer * 3));
  world.update(game.state === 'pause' ? 0 : dt, focus, camera);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  input.poll(now);
  watchIdle(dt);
  if (input.pad && !ui.menu.hidden && !visiting) { const b = aimed(); for (const o of ui.menu.querySelectorAll('button')) o.classList.toggle('cible', o === b); }
  if (replay) { if (!playReplay(dt)) return; } else if (salon) runDuo(dt); else if (race && game.state !== 'pause') {
    acc += dt;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
  }
  if (race && game.state === 'race') { const k = race.player; engine(!vol && (k.stall <= 0 || !race.started), race.started ? k.speed : k.rev > T.startTwo ? 40 + 6 * Math.sin(now / 25) : k.rev ? 22 : 0, k.boost > 0, !!k.drift && k.grounded); }
  render(dt);
});

for (const el of document.querySelectorAll('.objets')) el.textContent = Object.values(OBJETS).map((o) => o.icon).join(' ');
ui.dore.before(...IDS.map((id) => { const b = Object.assign(document.createElement('button'), { disabled: true }); b.append(Object.assign(document.createElement('span'), { textContent: HEROS[id].name })); b.dataset.hero = id; b.setAttribute('aria-pressed', id === game.hero); return b; }));
// Images des cartes, fabriquées par outils/vignettes.js
for (const b of ui.choices.querySelectorAll('[data-hero], [data-circuit]')) {
  b.classList.add('carte');
  b.prepend(Object.assign(new Image(400, 260), { alt: '', draggable: false, src: `${import.meta.env.BASE_URL}vignettes/${b.dataset.hero ?? b.dataset.circuit}.webp` }));
}
try {
  await loadHeroes(besoin(game.hero)); // un deuxième exemplaire s'ajoute si deux joueurs prennent le même
} catch (e) {
  ui.play.textContent = 'Le chargement a échoué, recharge la page';
  throw e;
}
busy = false;
await chooseCircuit('jungle');
ui.play.textContent = 'Course !';
showCup();
for (const b of document.querySelectorAll('#heroes button, #circuits button, #adeux, #coupe, #libre')) b.disabled = false;
{ // Invitation reçue : on ouvre le salon avec le code déjà rempli
  const code = cleanCode(new URLSearchParams(location.search).get('partie') ?? '');
  if (code) { history.replaceState(null, '', location.pathname); openDuo(code); ui.etat.textContent = 'Tu es invité à une course : entre ton prénom si tu veux, puis rejoins la partie.'; }
}

// Accès pour les tests en développement
if (import.meta.env.DEV) window.__pom = { THREE, T, D, game, input, scene, camera, renderer, step, render, go, openReplay, closeReplay, seek, playReplay, act, get tape() { return tape; }, get replay() { return replay; }, chooseHero, chooseCircuit, get cup() { return cup; }, get podium() { return podium; }, get race() { return race; }, get salon() { return salon; }, openDuo, get world() { return world; }, get vol() { return vol; }, setVol };
