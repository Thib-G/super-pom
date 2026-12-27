import * as THREE from 'three';
import { collide, createArena, groundAt } from './arena.js';
import { initAudio, sounds } from './audio.js';
import { createBananas } from './bananas.js';
import { createEffects } from './effects.js';
import { createInput } from './input.js';
import { createHero } from './monkey.js';
import { createMonsters } from './monsters.js';

// Réglages de la sensation de jeu
const T = {
  accel: 14, airAccel: 6, gravity: 32, jump: 13, bounce: 12, bounceHeld: 15.5,
  poundHover: 0.14, poundSpeed: 30, poundRadius: 5.5, poundKillRadius: 2.4,
  throwDelay: 0.14, throwCooldown: 0.38, throwRange: 13, aimRange: 24, aimCone: 0.22, aimConeTouch: 0.6,
  blastRadius: 4.2, blastKillRadius: 2.6,
  // Écrasement assis : impact quand les pieds touchent le sol dans l'animation Stomp
  stompImpact: 0.3, stompEnd: 0.56, stompSafe: 0.4, stompRest: 0.4, // protégé jusqu'à l'impact, puis temps de repos avant le suivant
  stompReach: 1.25, stompKillRadius: 1.5, stompRadius: 3.2, stompAim: 4,
  superHits: 3, // sauts + écrasements réussis pour gagner le Super Gros Pied
  lives: 5, hurtTime: 1.6, stunTime: 0.3, comboTime: 2, comboMax: 10,
  sensitivity: 0.0024,
  cameraFollow: 1.5, // tactile : la caméra tourne seule vers le côté où va Pom
};
// Riri : manger et posto
Object.assign(T, {
  eatBite: 0.18, eatSafe: 0.26, eatEnd: 0.42, eatRest: 0.08, eatAim: 5, eatReach: 3.5, eatSting: 2.5, eatMax: 3,
  postos: 3, postoTime: 3, // par vague, et durée en secondes
});
const HEROES = {
  pom: { name: 'Pom', radius: 0.6, height: 1.8, speed: 9, camera: 8.5, look: 1.9, record: 'super-pom-record',
    hints: { 1: 'Écrase-les tous !', 2: 'Attention, ça saute !', 3: 'Attends que les piquants rentrent !' } },
  riri: { name: 'Riri', radius: 1, height: 2.3, speed: 8.4, camera: 10, look: 2.2, record: 'super-pom-record-riri',
    hints: { 1: 'Mange-les tous !', 2: 'Attention, ça saute !', 3: 'Attends que les piquants rentrent !' } },
};
let heroId = 'pom', hero = HEROES.pom;
const STEP = 1 / 60;

// Contenu d'une vague : les sauteurs arrivent à la 2, les épineux à la 3
function waveMonsters(n) {
  const total = Math.min(30, 3 + 2 * n), list = [];
  for (let i = 0; i < total; i++) {
    const r = Math.random();
    list.push(n >= 3 && r < 0.25 ? 'epineux' : n >= 2 && r < 0.55 ? 'sauteur' : 'rond');
  }
  // Une nouveauté se voit toujours dès sa première vague
  if (n === 2) list[1] = 'sauteur';
  if (n === 3) list[1] = 'epineux';
  return list;
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2)); // ménage les téléphones
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

createArena(scene);
const effects = createEffects(scene), monsters = createMonsters(scene), bananas = createBananas(scene);
const input = createInput(renderer.domElement), loaded = { pom: await createHero('pom') };
let monkey = loaded.pom; // le personnage joué
scene.add(monkey.object);

// Bulle du posto
const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.9, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.28, depthWrite: false }));
bubble.visible = false;
scene.add(bubble);

const player = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), facing: Math.PI + 0.5, grounded: true, // face à la caméra au départ
  coyote: 0, jumpBuffer: 0, pound: 0, // pound : 0 non, 1 suspendu, 2 en chute
  stompRest: 0, stomp: 0, // temps écoulé dans l'écrasement assis, 0 si inactif
  eat: 0, eatRest: 0, eatFacing: 0, // temps écoulé dans la bouchée, 0 si inactif
  posto: 0, postos: 0, // temps restant de posto, et combien il en reste pour cette vague
  charge: 0, // vers le Super Gros Pied, prêt à T.superHits
  strike: { hit: false, super: false }, // ce que l'attaque en l'air en cours a déjà fait
  poundTimer: 0, throwTimer: 0, cooldown: 0, hurt: 0,
};
const game = { playing: false, started: false, score: 0, combo: 0, yaw: 0, pitch: 0.32, shake: 0, freeze: 0, spawnTimer: 0, comboTimer: 0,
  lives: T.lives, wave: 0, queue: [], nextWave: 0, slugTimer: 0, bannerTimer: 0, dying: 0, over: false };
const ui = Object.fromEntries(['score', 'combo', 'menu', 'play', 'lives', 'wave', 'banner', 'title', 'result', 'pause', 'super', 'heroes'].map((id) => [id, document.getElementById(id)]));
const poundPad = document.querySelector('.pad[data-action=pound]');
const focus = new THREE.Vector3(0, 1.6, 0);

function showBanner(text, hint = '') {
  ui.banner.textContent = text;
  if (hint) ui.banner.append(Object.assign(document.createElement('small'), { textContent: hint }));
  game.bannerTimer = 2.4;
}

function showLives() {
  ui.lives.textContent = '♥'.repeat(game.lives);
  ui.lives.append(Object.assign(document.createElement('i'), { textContent: '♥'.repeat(T.lives - game.lives) }));
  ui.lives.setAttribute('aria-label', `${game.lives} vies`);
}

const superReady = () => player.charge >= T.superHits;

function showIcons(icon, n, total) {
  ui.super.replaceChildren(...Array.from({ length: total }, (_, i) => Object.assign(document.createElement('i'), { textContent: icon, className: i < n ? 'on' : '' })));
}

function setPostos(n) {
  player.postos = n;
  showIcons('💤', n, T.postos);
  ui.super.classList.remove('ready');
  ui.super.setAttribute('aria-label', `Postos restants : ${n}`);
  poundPad.classList.remove('super');
}

function setCharge(n) {
  player.charge = n;
  if (heroId !== 'pom') return;
  showIcons('🦶', n, T.superHits);
  if (superReady()) ui.super.append(' Super Gros Pied !');
  ui.super.classList.toggle('ready', superReady());
  ui.super.setAttribute('aria-label', superReady() ? 'Super Gros Pied prêt' : `Super Gros Pied : ${n} sur ${T.superHits}`);
  poundPad.classList.toggle('super', superReady());
}

// Un saut + écrasement réussi, quel que soit le nombre de monstres écrasés d'un coup
function addCharge() {
  if (superReady()) return;
  setCharge(player.charge + 1);
  if (superReady()) sounds.super();
}

// Peut-il écraser ce monstre ? Piquants sortis, il faut dépenser le Super Gros Pied (une fois par attaque)
function canCrush(m, strike) {
  if (!m.spiky || strike.super) return true;
  if (!superReady()) return false;
  strike.super = true;
  setCharge(0);
  effects.burst(m.pos.clone().setY(m.pos.y + 0.8), [0xffe14d, 0xffffff], 30, 10, 0.2);
  game.shake = Math.max(game.shake, 0.7);
  return true;
}

function startWave(n) {
  game.wave = n;
  game.queue = waveMonsters(n);
  game.spawnTimer = 0.8;
  if (heroId === 'riri') { setPostos(T.postos); game.slugTimer = 3 + Math.random() * 5; }
  ui.wave.textContent = `Vague ${n}`;
  showBanner(`Vague ${n}`, hero.hints[n]);
  sounds.wave();
}

function updateWave(dt) {
  if (game.lives <= 0) return;
  const alive = monsters.list.filter((m) => monsters.isAlive(m) && !m.harmless).length;
  // Une limace par vague, si la précédente a été mangée
  if (game.slugTimer > 0 && (game.slugTimer -= dt) <= 0 && !monsters.list.some((m) => m.harmless)) monsters.spawnAwayFrom(player.pos, 'limace', 1);
  if (game.nextWave > 0) {
    if ((game.nextWave -= dt) <= 0) startWave(game.wave + 1);
  } else if (game.queue.length) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0 && alive < Math.min(18, 4 + game.wave)) {
      monsters.spawnAwayFrom(player.pos, game.queue.shift(), Math.min(1.8, 1 + 0.06 * (game.wave - 1)));
      game.spawnTimer = 0.6;
    }
  } else if (!alive) {
    game.nextWave = 2.6;
    const heal = game.lives < T.lives;
    if (heal) { game.lives++; showLives(); }
    showBanner('Vague terminée !', heal ? '+1 vie' : '');
  }
}

function hurtPlayer(m) {
  const p = player, dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 0.01;
  p.hurt = T.hurtTime;
  p.vel.set((dx / d) * 9, 7, (dz / d) * 9);
  p.grounded = false;
  p.stomp = p.pound = p.eat = 0;
  game.combo = 0;
  game.shake = Math.max(game.shake, 0.45);
  game.lives--;
  showLives();
  if (game.lives > 0) return sounds.hurt();
  sounds.over();
  game.dying = 1.6;
  input.enabled = false;
  input.reset();
}

function kill(m, points) {
  game.combo = Math.min(T.comboMax, game.combo + 1);
  game.score += points * game.combo;
  ui.score.textContent = game.score;
  if (game.combo > 1) {
    ui.combo.textContent = `Combo ×${game.combo} !`;
  }
  game.comboTimer = T.comboTime;
  effects.burst(m.pos.clone().setY(m.pos.y + 0.4), [m.color, 0xffffff], 16, 7, 0.14);
}

function squash(m) {
  kill(m, m.points);
  monsters.flatten(m);
  sounds.squash(game.combo);
  game.freeze = 0.05;
}

function explode(pos) {
  effects.explosion(pos, T.blastRadius);
  sounds.explode();
  const toPlayer = pos.distanceTo(player.pos);
  game.shake = Math.max(game.shake, 0.6 * Math.max(0.2, 1 - toPlayer / 25));
  for (const m of monsters.list) {
    if (!monsters.isAlive(m)) continue;
    const d = m.pos.distanceTo(pos);
    if (d > T.blastRadius) continue;
    const lethal = d < T.blastKillRadius;
    if (lethal) kill(m, m.points / 2);
    monsters.fling(m, pos, 6 + 7 * (1 - d / T.blastRadius), lethal);
  }
}

// Écrase autour de at et projette plus loin ; touch : distance où les pieds touchent les piquants
function crushZone(at, killRadius, radius, touch, strike) {
  let stung = null;
  for (const m of monsters.list) {
    if (!monsters.isAlive(m)) continue;
    const d = m.pos.distanceTo(at);
    if (d < killRadius && canCrush(m, strike)) { squash(m); strike.hit = true; }
    else if (d < touch + m.radius && m.spiky && player.hurt <= 0) stung ??= m;
    else if (d < radius) monsters.fling(m, player.pos, 5, false);
  }
  if (stung && game.lives > 0) hurtPlayer(stung);
}

function poundLand() {
  effects.shockwave(player.pos, T.poundRadius);
  sounds.pound();
  game.shake = 0.8;
  const { strike } = player;
  crushZone(player.pos, T.poundKillRadius, T.poundRadius, hero.radius, strike);
  if (strike.hit && !strike.super) addCharge();
}

// Direction du monstre le plus proche devant la caméra, ou null
function aimAhead(range, wanted = () => true) {
  let best = null, bestD = range;
  for (const m of monsters.list) {
    if (!monsters.isAlive(m) || !wanted(m)) continue;
    const dx = m.pos.x - player.pos.x, dz = m.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d < bestD && dx * Math.sin(game.yaw) + dz * Math.cos(game.yaw) > -0.3 * d) { bestD = d; best = Math.atan2(dx, dz); }
  }
  return best;
}

function startStomp() {
  player.stomp = 1e-6;
  player.stompFacing = aimAhead(T.stompAim) ?? game.yaw;
}

// Gloup : Riri vise de préférence ce qui se mange sans danger
function startEat() {
  player.eat = 1e-6;
  player.eatFacing = aimAhead(T.eatAim, (m) => !m.spiky) ?? aimAhead(T.eatAim) ?? game.yaw;
}

function bite() {
  const p = player, dirX = Math.sin(p.eatFacing), dirZ = Math.cos(p.eatFacing), food = [];
  let stung = null;
  for (const m of monsters.list) {
    if (!monsters.isAlive(m) || Math.abs(m.pos.y - p.pos.y) > 2) continue;
    const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > T.eatReach || dx * dirX + dz * dirZ < 0.4 * d) continue;
    if (!m.spiky) food.push([d, m]);
    else if (d < T.eatSting) stung ??= m;
  }
  if (!food.length) {
    if (stung && p.hurt <= 0 && game.lives > 0) hurtPlayer(stung); // piquants sortis : aïe
    else sounds.miss();
    return;
  }
  const mouth = new THREE.Vector3(p.pos.x + dirX * 1.3, p.pos.y + 1.1, p.pos.z + dirZ * 1.3);
  for (const [, m] of food.sort((a, b) => a[0] - b[0]).slice(0, T.eatMax)) {
    kill(m, m.points);
    monsters.eat(m, mouth);
    if (m.harmless) gainHeart(mouth);
  }
  sounds.eat();
  game.freeze = 0.04;
}

function gainHeart(at) {
  effects.burst(at, [0xff4d5e, 0xffb3bb], 24, 7, 0.16);
  sounds.heart();
  if (game.lives >= T.lives) return;
  game.lives++;
  showLives();
  showBanner('+1 cœur');
}

function updateRiri(dt, stunned) {
  const p = player;
  p.eatRest -= dt;
  if (p.posto > 0) p.posto -= dt;
  const pressed = input.take('pound');
  if (pressed && p.posto > 0) p.posto = 0; // un deuxième appui le fait repartir
  else if (pressed && p.postos > 0 && p.grounded && !p.eat && !stunned) {
    p.posto = T.postoTime;
    p.vel.set(0, 0, 0);
    setPostos(p.postos - 1);
    sounds.posto();
  }
  const wantsEat = input.take('throw') || input.held('throw');
  if (wantsEat && !p.eat && p.eatRest <= 0 && p.posto <= 0 && !stunned) startEat();
  if (p.eat) {
    const before = p.eat;
    p.eat += dt;
    if (before < T.eatBite && p.eat >= T.eatBite) bite();
    if (p.eat > T.eatEnd) { p.eat = 0; p.eatRest = T.eatRest; }
  }
  bubble.visible = p.posto > 0 && (p.posto > 0.7 || Math.floor(p.posto * 12) % 2 === 0); // clignote avant la fin
  bubble.position.copy(p.pos).y += 1;
}

function stompImpact() {
  const at = player.pos.clone();
  at.x += Math.sin(player.facing) * T.stompReach;
  at.z += Math.cos(player.facing) * T.stompReach;
  effects.shockwave(at, T.stompRadius);
  sounds.pound();
  game.shake = Math.max(game.shake, 0.6);
  crushZone(at, T.stompKillRadius, T.stompRadius, 0.5, { hit: false, super: false });
}

function throwBanana() {
  const from = monkey.hand.getWorldPosition(new THREE.Vector3());
  const dirX = Math.sin(game.yaw), dirZ = Math.cos(game.yaw);
  // Aide à la visée : le monstre le plus proche de l'axe de la caméra
  let best = null, bestScore = input.touch ? T.aimConeTouch : T.aimCone;
  for (const m of monsters.list) {
    if (!monsters.isAlive(m)) continue;
    const dx = m.pos.x - player.pos.x, dz = m.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > T.aimRange || d < 0.5) continue;
    const angle = Math.acos(THREE.MathUtils.clamp((dx * dirX + dz * dirZ) / d, -1, 1));
    // Un monstre proche occupe un angle plus large à l'écran
    const score = angle - Math.atan(m.radius / d);
    if (score < bestScore) { bestScore = score; best = m; }
  }
  if (best) {
    bananas.launch(from, best.pos.clone().setY(best.pos.y + 0.5), best.state === 'walk' ? best.vel : null);
  } else {
    const range = T.throwRange * THREE.MathUtils.clamp(1.6 - game.pitch * 1.8, 0.4, 1.7);
    const x = player.pos.x + dirX * range, z = player.pos.z + dirZ * range;
    bananas.launch(from, new THREE.Vector3(x, groundAt(x, z, Infinity), z));
  }
  sounds.throw();
}

function updatePlayer(dt) {
  const p = player, { x: right, y: fwd } = input.axis();
  const s = Math.sin(game.yaw), c = Math.cos(game.yaw);
  const wishX = (s * fwd - c * right) * hero.speed, wishZ = (c * fwd + s * right) * hero.speed;
  p.hurt -= dt;
  const stunned = p.hurt > T.hurtTime - T.stunTime || game.lives <= 0, moving = (right !== 0 || fwd !== 0) && !stunned && !p.stomp && p.posto <= 0;
  // Par bonds : il file en l'air et ralentit quand il touche le sol
  const hop = monkey.hopPhase, pace = !p.grounded || hop < 0 ? 1 : hop < 0.12 || hop > 0.86 ? 0.45 : 1.2;
  if (!stunned && !p.pound) {
    const k = 1 - Math.exp(-(p.grounded ? T.accel : T.airAccel) * dt);
    const go = moving ? pace : 0;
    p.vel.x += (wishX * go - p.vel.x) * k;
    p.vel.z += (wishZ * go - p.vel.z) * k;
  }

  p.coyote = p.grounded ? 0.1 : p.coyote - dt;
  p.jumpBuffer = input.take('jump') ? 0.12 : p.jumpBuffer - dt;
  if (p.jumpBuffer > 0 && p.coyote > 0 && !stunned && !p.stomp && p.posto <= 0) {
    p.vel.y = T.jump;
    p.grounded = false;
    p.coyote = p.jumpBuffer = 0;
    monkey.jump();
    sounds.jump();
  }

  if (heroId === 'riri') updateRiri(dt, stunned);
  else if (input.take('pound') && !p.pound && !p.stomp && !stunned) {
    if (p.grounded) {
      if (p.stompRest <= 0) startStomp();
    } else {
      p.pound = 1;
      p.strike = { hit: false, super: false };
      p.poundTimer = T.poundHover;
    }
  }
  p.stompRest -= dt;
  if (p.stomp) {
    const before = p.stomp;
    p.stomp += dt;
    if (before < T.stompImpact && p.stomp >= T.stompImpact) stompImpact();
    if (p.stomp > T.stompEnd) { p.stomp = 0; p.stompRest = T.stompRest; }
  }
  if (p.pound === 1) {
    p.vel.set(0, 1.5, 0);
    p.poundTimer -= dt;
    if (p.poundTimer <= 0) p.pound = 2;
  } else if (p.pound === 2) p.vel.y = -T.poundSpeed;
  else p.vel.y -= T.gravity * dt * (p.vel.y > 0 && !input.held('jump') ? 1.5 : 1); // appui court : petit saut

  const prevY = p.pos.y;
  p.pos.addScaledVector(p.vel, dt);
  collide(p.pos, hero.radius);
  const ground = groundAt(p.pos.x, p.pos.z, prevY), wasGrounded = p.grounded;
  if (p.pos.y <= ground && p.vel.y <= 0) {
    p.pos.y = ground;
    if (!wasGrounded) monkey.land();
    p.vel.y = 0;
    p.grounded = true;
    if (p.pound) { p.pound = 0; poundLand(); }
  } else p.grounded = false;

  // Contact avec les monstres
  for (const m of monsters.list) {
    if (!monsters.isAlive(m) || m.harmless) continue;
    const dx = p.pos.x - m.pos.x, dz = p.pos.z - m.pos.z, d = Math.hypot(dx, dz) || 0.01, top = m.pos.y + m.height;
    if (d > m.radius + hero.radius || p.pos.y > top || p.pos.y + hero.height < m.pos.y) continue;
    if (p.posto > 0) { // invincible : ce qui le touche rebondit
      if (m.state === 'walk') { monsters.fling(m, p.pos, 5, false); sounds.bump(); }
      continue;
    }
    if (p.vel.y < 0 && prevY > m.pos.y + m.height * 0.45) {
      const strike = p.pound ? p.strike : { hit: false, super: false };
      if (!canCrush(m, strike)) { // aïe, les piquants
        if (p.hurt <= 0 && game.lives > 0) hurtPlayer(m);
        else { p.pound = 0; p.vel.y = T.bounce; }
        break;
      }
      if (heroId === 'riri') { // il rebondit dessus et l'assomme, puis peut le manger
        monsters.fling(m, p.pos, 3, false);
        sounds.bump();
        p.vel.y = input.held('jump') ? T.bounceHeld : T.bounce;
        monkey.jump();
        break;
      }
      squash(m);
      strike.hit = true;
      if (!p.pound) {
        if (!strike.super) addCharge();
        p.vel.y = input.held('jump') ? T.bounceHeld : T.bounce;
        monkey.jump();
        break; // un seul rebond par pas
      }
    } else if (p.hurt <= 0 && m.state === 'walk' && !p.pound && !(p.stomp && p.stomp < T.stompSafe) && !(p.eat && p.eat < T.eatSafe) && game.lives > 0) {
      hurtPlayer(m);
      break;
    }
  }

  // Lancer : la banane part quand le bras est lancé vers l'avant
  p.cooldown -= dt;
  if (heroId === 'pom' && (input.take('throw') || input.held('throw')) && p.cooldown <= 0 && !p.pound && !p.stomp && !stunned) {
    p.cooldown = T.throwCooldown;
    p.throwTimer = T.throwDelay;
    monkey.throwBanana();
  }
  let turn = null;
  if (p.stomp) turn = p.stompFacing;
  else if (p.eat) turn = p.eatFacing;
  else if (p.cooldown > 0) turn = game.yaw;
  else if (Math.hypot(p.vel.x, p.vel.z) > 0.8 && !stunned) turn = Math.atan2(p.vel.x, p.vel.z);
  if (turn !== null) {
    const diff = Math.atan2(Math.sin(turn - p.facing), Math.cos(turn - p.facing));
    p.facing += diff * (1 - Math.exp(-(p.stomp || p.eat || p.cooldown > 0 ? 30 : 14) * dt));
  }

  monkey.object.position.copy(p.pos);
  monkey.object.rotation.y = p.facing;
  monkey.object.visible = p.hurt <= 0 || game.lives <= 0 || Math.floor(p.hurt * 14) % 2 === 0;
  monkey.update(dt, { moving, grounded: p.grounded, vy: p.vel.y, pounding: p.pound > 0, stomping: p.stomp > 0, eating: p.eat > 0, posto: p.posto > 0, superFoot: superReady() || (p.pound > 0 && p.strike.super) });
  if (superReady() && Math.random() < 10 * dt) effects.burst(p.pos.clone().setY(p.pos.y + 0.3), [0xffe14d, 0xfff3b0], 1, 3, 0.1); // étincelles aux pieds
  if (p.throwTimer > 0 && (p.throwTimer -= dt) <= 0) throwBanana();
}

function step(dt) {
  if (game.freeze > 0) { game.freeze -= dt; return; } // micro-pause à l'impact
  updatePlayer(dt);
  monsters.update(dt, player.pos, (m) => effects.burst(m.pos.clone().setY(m.pos.y + 0.4), [m.color, 0xffffff], 22, 8, 0.18));
  bananas.update(dt, monsters.list.filter(monsters.isAlive), explode);
  effects.update(dt);
  game.shake = Math.max(0, game.shake - 1.8 * dt);
  game.comboTimer -= dt;
  if (game.comboTimer <= 0 && player.grounded) game.combo = 0; // en l'air, le combo continue
  game.bannerTimer -= dt;
  updateWave(dt);
  if (game.dying > 0 && (game.dying -= dt) <= 0) endGame();
}

function updateCamera(dt) {
  game.yaw -= input.lookX * T.sensitivity;
  if (input.touch && game.playing && !input.looking) game.yaw -= input.axis().x * T.cameraFollow * dt;
  game.pitch = THREE.MathUtils.clamp(game.pitch + input.lookY * T.sensitivity, 0.02, 1.2);
  input.lookX = input.lookY = 0;
  const k = 1 - Math.exp(-14 * dt);
  focus.x += (player.pos.x - focus.x) * k;
  focus.z += (player.pos.z - focus.z) * k;
  focus.y += (player.pos.y + hero.look - focus.y) * (1 - Math.exp(-6 * dt));
  const h = Math.cos(game.pitch) * hero.camera;
  camera.position.set(focus.x - Math.sin(game.yaw) * h, focus.y + Math.sin(game.pitch) * hero.camera, focus.z - Math.cos(game.yaw) * h);
  camera.lookAt(focus);
  const shake = game.shake ** 2 * 0.6;
  camera.position.x += (Math.random() - 0.5) * shake;
  camera.position.y += (Math.random() - 0.5) * shake;
  ui.banner.style.opacity = Math.max(0, Math.min(1, game.bannerTimer * 2));
  ui.combo.style.opacity = Math.max(0, Math.min(1, game.comboTimer * 2));
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 74 : 60; // en portrait, élargit la vue
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function newGame() {
  monsters.clear();
  bananas.clear();
  player.pos.set(0, 0, 0);
  player.vel.set(0, 0, 0);
  Object.assign(player, { grounded: true, coyote: 0, jumpBuffer: 0, pound: 0, stomp: 0, stompRest: 0, eat: 0, eatRest: 0, posto: 0, throwTimer: 0, cooldown: 0, hurt: 0 });
  Object.assign(game, { started: true, over: false, score: 0, combo: 0, comboTimer: 0, freeze: 0, shake: 0, lives: T.lives, nextWave: 0, slugTimer: 0, dying: 0 });
  bubble.visible = false;
  ui.score.textContent = 0;
  showLives();
  setCharge(0);
  startWave(1);
}

function readBest() {
  try { return Number(localStorage.getItem(hero.record)) || 0; } catch { return 0; }
}

function endGame() {
  const best = readBest(), record = game.score > best;
  if (record) try { localStorage.setItem(hero.record, game.score); } catch { /* stockage indisponible */ }
  game.over = true;
  pause();
  ui.heroes.hidden = false;
  ui.title.textContent = 'Partie terminée';
  ui.result.textContent = `Vague ${game.wave}, ${game.score} points. ${record ? 'Nouveau record !' : `Record : ${best}`}`;
  ui.play.textContent = 'Rejouer';
  // Évite de relancer par erreur en cliquant pour une banane
  ui.play.disabled = true;
  setTimeout(() => { ui.play.disabled = choosing; }, 900);
}

// Choix du personnage, au menu et entre deux parties. Riri n'est chargé que si on le choisit.
let choosing = false;
async function chooseHero(id) {
  if (choosing || id === heroId) return;
  choosing = ui.play.disabled = true;
  const label = ui.play.textContent;
  ui.play.textContent = 'Chargement…';
  try {
    loaded[id] ??= await createHero(id);
    scene.remove(monkey.object);
    monkey = loaded[id];
    heroId = id;
    hero = HEROES[id];
    monkey.object.position.copy(player.pos);
    monkey.object.rotation.y = player.facing;
    monkey.object.visible = true;
    monkey.update(0, { grounded: true });
    scene.add(monkey.object);
    document.body.classList.toggle('riri', id === 'riri');
    document.querySelector('.pad[data-action=throw]').setAttribute('aria-label', id === 'riri' ? 'Manger' : 'Lancer une banane');
    if (!game.over) ui.title.textContent = `Super ${hero.name}`;
    for (const b of ui.heroes.children) b.setAttribute('aria-pressed', b.dataset.hero === id);
    ui.play.textContent = label;
  } catch {
    ui.play.textContent = 'Riri ne se charge pas, réessaie';
  }
  choosing = ui.play.disabled = false;
}
ui.heroes.addEventListener('click', (e) => {
  e.stopPropagation(); // le reste du menu lance la partie
  const b = e.target.closest('button');
  if (b) chooseHero(b.dataset.hero);
});

function play() {
  if (game.playing || ui.play.disabled) return;
  initAudio();
  input.reset();
  if (!game.started || game.over) newGame();
  game.playing = ui.menu.hidden = ui.heroes.hidden = true;
  input.enabled = game.lives > 0;
  input.lock();
}
function pause() {
  if (!game.playing) return;
  game.playing = input.enabled = ui.menu.hidden = false;
  input.reset();
  ui.title.textContent = 'Pause';
  ui.result.textContent = '';
  ui.play.textContent = 'Reprendre';
  if (document.pointerLockElement) document.exitPointerLock();
}
ui.menu.addEventListener('click', play);
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
ui.pause.addEventListener('click', pause);
addEventListener('keydown', (e) => { if (e.code === 'Escape') pause(); });

for (const [x, z, type] of [[-3, 5, 'sauteur'], [3, 6, 'rond'], [-1, 9, 'epineux']]) monsters.spawn(x, z, type);
monsters.update(0, player.pos, () => {});
monkey.object.rotation.y = player.facing;

let last = performance.now(), acc = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.playing) {
    acc += dt;
    while (acc >= STEP) { step(STEP); acc -= STEP; }
  } else if (!game.started) monkey.update(dt, { grounded: true }); // il respire derrière le menu
  updateCamera(dt);
  renderer.render(scene, camera);
});

ui.play.disabled = false;
ui.play.textContent = 'Jouer';
for (const b of ui.heroes.children) b.disabled = false;

// Accès pour les tests en développement
if (import.meta.env.DEV) window.__pom = { THREE, game, player, monsters, bananas, input, get monkey() { return monkey; }, chooseHero, step, updateCamera, newGame, startWave, camera, scene, renderer, T };
