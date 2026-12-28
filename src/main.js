import * as THREE from 'three';
import { engine, initAudio, mute, sounds } from './audio.js';
import { createEffects } from './effects.js';
import { semer } from './hasard.js';
import { createInput } from './input.js';
import { D } from './karts.js';
import { createWorld } from './monde.js';
import { createHero } from './monkey.js';
import { policesPretes } from './polices.js';
import { T, createRace } from './race.js';
import { VUES, createDirector } from './replay.js';
import { LOW } from './textures.js';
import { TRACES } from './traces.js';

const STEP = 1 / 60, CIRCUITS = Object.keys(TRACES);
const CAMERA = { pom: { back: 7.2, up: 3.5, look: 1.5 }, riri: { back: 8.6, up: 4.4, look: 1.9 } };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.5 : 2)); // ménage les téléphones
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping; // garde les couleurs des peluches
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 700);
const effects = createEffects(scene), input = createInput();
const ui = Object.fromEntries(['place', 'lap', 'time', 'items', 'hearts', 'map', 'banner', 'toast', 'menu', 'title', 'result', 'board', 'heroes', 'circuits', 'choices', 'help', 'astuce', 'credit', 'play', 'again', 'quit', 'pause', 'hud', 'review', 'replay', 'rseek', 'rplay', 'rspeed', 'rview', 'rkart', 'rclose'].map((id) => [id, document.getElementById(id)]));

const game = { state: 'menu', hero: 'pom', circuit: 'jungle', shake: 0, yaw: 0, fov: 62, fly: 0, endTimer: 0, bannerTimer: 0, toastTimer: 0, wrong: 0 };
let world = null, race = null, heroes = {}, busy = true;
let tape = null; // la dernière course : { seed, inputs }, une commande par pas de temps
let replay = null; // replay en cours : { i, goal, paused, speed, view, kart, director }
const viewed = () => (replay ? race.karts[replay.kart] : race.player);

// --- Messages
function say(text) {
  const big = /^(\d|Partez|Tour|Dernier)/.test(text), el = big ? ui.banner : ui.toast;
  if (replay && (!big || replay.goal)) return;
  el.textContent = text;
  if (big) game.bannerTimer = 1.1; else game.toastTimer = 1.6;
}
const shake = (v) => { if (replay && (replay.goal || viewed() !== race.player)) return; game.shake = Math.max(game.shake, v); };
const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;

// --- Plan du circuit, au menu et pendant la course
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
const DOT = { pom: '#ffd426', riri: '#c79a6b', rond: '#e5567a', sauteur: '#2fb7a8', epineux: '#f08a24', limace: '#a8623a' };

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
  drawTrack(ui.map, outlines[game.circuit], { dots: [...race.karts].sort((a, b) => (a === k) - (b === k)).map((o) => ({ x: o.pos.x, z: o.pos.z, color: DOT[o.id], r: o === k ? 8 : 5 })) });
}
function showItems(k) {
  const row = (icon, n, total) => `<span>${icon.repeat(n)}<i>${icon.repeat(Math.max(0, total - n))}</i></span>`;
  const items = k.id === 'pom' ? row('🍌', k.ammo, T.ammo) + (k.charge >= T.superHits ? '<b>🦶 Super Gros Pied !</b>' : row('🦶', k.charge, T.superHits)) : row('🌰', k.ammo, T.ammo) + row('💤', k.postos, T.postos);
  if (shown.items !== items) { shown.items = items; ui.items.innerHTML = items; document.querySelector('.pad[data-action=pound]').classList.toggle('super', k.id === 'pom' && k.charge >= T.superHits); }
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
function startRace(seed) {
  race?.dispose();
  semer(seed);
  for (const h of Object.values(heroes)) h.reset();
  race = createRace({ scene, world, heroes, heroId: game.hero, effects, say, shake });
  Object.assign(game, { shake: 0, endTimer: 0, wrong: 0, bannerTimer: 0, toastTimer: 0, yaw: race.player.heading, fov: 62 });
  focus.copy(race.player.pos);
}

// --- Caméra
const focus = new THREE.Vector3(), want = new THREE.Vector3();
function chase(dt) {
  const k = viewed(), c = CAMERA[k.id] ?? CAMERA.pom, portrait = camera.aspect < 0.8;
  if (k.finished) game.yaw += dt * 0.5; // tourne autour du vainqueur
  else {
    const goal = k.spin > 0 ? game.yaw : k.heading, diff = Math.atan2(Math.sin(goal - game.yaw), Math.cos(goal - game.yaw));
    game.yaw += diff * (1 - Math.exp(-(k.drift ? 4 : 6.5) * dt));
  }
  focus.x = k.pos.x; focus.z = k.pos.z;
  focus.y += (k.pos.y - focus.y) * (1 - Math.exp(-(k.grounded ? 12 : 5) * dt));
  const back = c.back * (portrait ? 1.15 : 1) + (k.boost > 0 ? 0.6 : 0), dx = Math.sin(game.yaw), dz = Math.cos(game.yaw);
  want.set(focus.x - dx * back, focus.y + c.up, focus.z - dz * back);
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

function step(dt) {
  const control = replay ? tape.inputs[replay.i++] : input.control();
  if (game.state === 'race') tape.inputs.push(control);
  race.step(dt, control);
  effects.update(dt);
  game.shake = Math.max(0, game.shake - 1.8 * dt);
  const k = race.player, along = Math.cos(k.heading - world.track.heading(k.proj.s));
  game.wrong = race.started && !k.finished && along < -0.4 && k.speed > 3 ? game.wrong + dt : 0;
  if (game.wrong > 1) { ui.toast.textContent = 'Demi-tour !'; game.toastTimer = 0.3; }
  if (replay) { if (replay.i >= tape.inputs.length) closeReplay(); }
  else if (k.finished && game.state === 'race' && (game.endTimer += dt) > 2.6) finish();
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
  const paused = state === 'pause', over = state === 'over';
  ui.menu.classList.toggle('over', over);
  ui.choices.hidden = ui.help.hidden = ui.astuce.hidden = ui.credit.hidden = paused || over;
  ui.board.hidden = !over;
  ui.quit.hidden = state === 'menu';
  ui.again.hidden = state === 'menu';
  ui.review.hidden = !over;
  ui.title.textContent = paused ? 'Pause' : over ? 'Arrivée !' : 'Super Pom Kart';
  if (!over) ui.result.textContent = '';
  ui.play.textContent = paused ? 'Reprendre' : over ? 'Circuit suivant' : 'Course !';
}
function finish() {
  const k = race.player, best = readBest(), record = !best || k.finished < best;
  if (record) try { localStorage.setItem(recordKey(), k.finished); } catch { /* stockage indisponible */ }
  showMenu('over');
  ui.result.textContent = `${k.name} termine ${k.place}${k.place === 1 ? 'er' : 'e'} en ${clockText(k.finished)}. ${record ? 'Nouveau record !' : `Record : ${clockText(best)}`}`;
  ui.board.replaceChildren(...race.results().map(({ k: o, time }) => {
    const li = document.createElement('li');
    if (o === k) li.className = 'moi';
    li.append(Object.assign(document.createElement('span'), { textContent: o.name }), Object.assign(document.createElement('time'), { textContent: clockText(time) }));
    return li;
  }));
}
async function run(task, label = 'Chargement…') {
  if (busy) return;
  busy = ui.play.disabled = true;
  const text = ui.play.textContent;
  ui.play.textContent = label;
  try { await task(); ui.play.textContent = text; } catch (e) { console.error(e); ui.play.textContent = 'Le chargement a échoué, réessaie'; }
  busy = ui.play.disabled = false;
}
function mark() {
  for (const b of ui.heroes.children) b.setAttribute('aria-pressed', b.dataset.hero === game.hero);
  for (const b of ui.circuits.children) b.setAttribute('aria-pressed', b.dataset.circuit === game.circuit);
  document.body.classList.toggle('riri', game.hero === 'riri');
  ui.credit.textContent = TRACES[game.circuit].credit ?? '';
  document.querySelector('.pad[data-action=throw]').setAttribute('aria-label', game.hero === 'riri' ? 'Manger' : 'Lancer une banane');
}
function chooseHero(id) { game.hero = id; mark(); }
const chooseCircuit = (id) => run(async () => { await loadWorld(id); mark(); });
function go() {
  const sound = initAudio();
  Object.keys(shown).forEach((k) => delete shown[k]);
  tape = { seed: Math.floor(Math.random() * 2 ** 32), inputs: [] };
  startRace(tape.seed);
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
// --- Replay : on refait la course avec les mêmes commandes et la même graine
const JUMP = 5 / STEP, SPEEDS = [1, 0.5, 0.25, 2];
function openReplay() {
  if (busy || !tape?.inputs.length) return;
  initAudio();
  Object.keys(shown).forEach((k) => delete shown[k]);
  startRace(tape.seed);
  replay = { i: 0, goal: 0, paused: false, speed: 1, view: 'tele', kart: race.karts.indexOf(race.player), director: createDirector(world.track, camera) };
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
  if (to <= replay.i) { startRace(tape.seed); replay.i = 0; }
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

function pause() { if (game.state === 'race' && !race.player.finished) showMenu('pause'); }
function toMenu() { race?.dispose(); race = null; showMenu('menu'); mark(); }

ui.heroes.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) chooseHero(b.dataset.hero); });
ui.circuits.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) chooseCircuit(b.dataset.circuit); });
ui.play.addEventListener('click', async () => {
  if (busy) return;
  initAudio();
  if (game.state === 'pause') return resume();
  if (game.state === 'over') await chooseCircuit(CIRCUITS[(CIRCUITS.indexOf(game.circuit) + 1) % CIRCUITS.length]);
  if (world) go();
});
ui.again.addEventListener('click', () => { if (!busy) go(); });
ui.quit.addEventListener('click', () => { if (!busy) toMenu(); });
ui.pause.addEventListener('click', pause);
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (replay && !replay.paused) act('rplay'); engine(false); } });
addEventListener('keydown', (e) => { if (e.code === 'Escape') { if (game.state === 'pause') resume(); else pause(); } });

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
  if (!isFull() && !leaving) pause(); // sorti avec Échap, que le navigateur garde pour lui
  leaving = false;
  labelFull();
}
full.hidden = !canFull;
labelFull();
document.body.classList.toggle('peut-plein', canFull);
full.addEventListener('click', (e) => { toggleFull(); if (e.detail) full.blur(); });
for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, fullChanged);
addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull(); });

// --- Menus à la manette : on déplace le bouton visé
let opened = 0;
const targets = () => [...ui.menu.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent);
function aimed() {
  const all = targets(), b = document.activeElement;
  if (all.includes(b)) return b;
  if (!busy && all.includes(ui.play)) { ui.play.focus(); return ui.play; }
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
  menu(a) {
    if (performance.now() - opened < 700) return; // on appuyait peut-être encore pour la course
    if (replay) return act(...{ ok: ['rplay'], back: ['rclose'], left: ['jump', -1], right: ['jump', 1], up: ['rview', 1], down: ['rview', -1] }[a]);
    const b = aimed();
    if (a === 'back') { if (game.state === 'pause') resume(); else if (game.state === 'over' && !busy) toMenu(); }
    else if (b && a === 'ok') b.click();
    else if (b) moveAim(b, a);
  },
  start() {
    if (game.state === 'race') pause();
    else if (game.state === 'pause') resume();
    else if (replay) act('rplay');
    else if (!busy && performance.now() - opened > 700) ui.play.click();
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
    if (replay && replay.view !== 'suivi') { game.fov = replay.director.update(dt, viewed(), replay.view); focus.copy(viewed().pos); } else chase(dt);
    showHud();
  } else flyover(dt);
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
  if (input.pad && !ui.menu.hidden) { const b = aimed(); for (const o of ui.menu.querySelectorAll('button')) o.classList.toggle('cible', o === b); }
  if (replay) { if (!playReplay(dt)) return; } else if (race && game.state !== 'pause') {
    acc += dt;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
    if (game.state === 'race') { const k = race.player; engine(true, k.speed, k.boost > 0, !!k.drift && k.grounded); }
  }
  render(dt);
});

for (const id of CIRCUITS) drawTrack(ui.circuits.querySelector(`[data-circuit=${id}] canvas`), outlines[id], { width: 7 });
try {
  [heroes.pom, heroes.riri] = await Promise.all([createHero('pom'), createHero('riri')]);
} catch (e) {
  ui.play.textContent = 'Le chargement a échoué, recharge la page';
  throw e;
}
busy = false;
await chooseCircuit('jungle');
ui.play.textContent = 'Course !';
for (const b of document.querySelectorAll('#heroes button, #circuits button')) b.disabled = false;

// Accès pour les tests en développement
if (import.meta.env.DEV) window.__pom = { THREE, T, D, game, input, scene, camera, renderer, step, render, go, openReplay, closeReplay, seek, playReplay, act, get tape() { return tape; }, get replay() { return replay; }, chooseHero, chooseCircuit, get race() { return race; }, get world() { return world; } };
