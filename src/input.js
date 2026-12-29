// Clavier, tactile et manette.
// e.code désigne la position physique ; X, C, V, B, N et F sont au même endroit en AZERTY et en QWERTY.
import { createPad } from './manette.js';
import { HEROS, commande, pouvoir } from './heros.js';

const STICK_RADIUS = 56, DEAD_ZONE = 0.14;

export function createInput() {
  const held = new Set(), pressed = new Set();
  const input = { enabled: false, touch: false, pad: false };
  const map = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    Space: 'jump', KeyC: 'attaque', KeyV: 'coup', KeyB: 'munition', KeyN: 'posto', KeyX: 'regard', Enter: 'voler',
  };
  const down = (a) => { held.add(a); pressed.add(a); };

  addEventListener('keydown', (e) => {
    const a = map[e.code];
    if (!a || !input.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) down(a);
  });
  addEventListener('keyup', (e) => held.delete(map[e.code]));
  addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });

  // --- Manette : elle prend la main dès qu'on s'en sert, et la rend dès qu'on touche autre chose
  // input.onPad : { any(), menu(a), start(), lost() }, fourni par le menu
  const names = document.querySelectorAll('[data-touche]');
  const pad = createPad({
    use(labels) {
      setTouch(false);
      input.pad = true;
      document.body.classList.add('manette');
      for (const el of names) el.textContent = labels[el.dataset.touche];
    },
    press: down, release: (a) => held.delete(a),
    any: () => input.onPad?.any(), menu: (a) => input.onPad?.menu(a), start: () => input.onPad?.start(),
    lost() { dropPad(); input.onPad?.lost(); },
  });
  function dropPad() {
    pad.stop();
    input.pad = false;
    document.body.classList.remove('manette');
  }
  input.poll = (now) => pad.poll(input.enabled, now);
  addEventListener('keydown', () => { if (input.pad) dropPad(); }, true);
  addEventListener('pointerdown', () => { if (input.pad) dropPad(); }, true);

  // --- Tactile : le volant là où se pose le pouce gauche ; le kart accélère tout seul
  const layer = document.getElementById('touch'), stick = document.getElementById('stick'), knob = stick.firstElementChild;
  const fingers = new Map(); // pointerId -> { move, x, y, action, button }
  const move = { x: 0, y: 0 };
  // Visite libre : un doigt sur le reste de l'écran, ou la souris bouton enfoncé, tourne la caméra
  const slide = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { if (input.enabled && e.pointerType === 'mouse' && e.buttons & 1) { slide.x += e.movementX; slide.y += e.movementY; } });

  function setTouch(on) {
    input.touch = on;
    document.body.classList.toggle('touch', on);
  }
  setTouch(matchMedia('(pointer: coarse)').matches);
  // Un PC à écran tactile bascule selon ce qu'on utilise vraiment
  addEventListener('pointerdown', (e) => {
    const on = e.pointerType === 'touch';
    if (on !== input.touch) { input.reset(); setTouch(on); }
  }, true);

  function moveStick(f, x, y) {
    let dx = x - f.x, dy = y - f.y;
    const d = Math.hypot(dx, dy);
    if (d > STICK_RADIUS) { dx *= STICK_RADIUS / d; dy *= STICK_RADIUS / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const soft = (v) => { const a = Math.abs(v / STICK_RADIUS); return a < DEAD_ZONE ? 0 : Math.sign(v) * Math.min(1, (a - DEAD_ZONE) / (0.85 - DEAD_ZONE)); };
    move.x = soft(dx);
    move.y = -soft(dy);
  }
  function release(id) {
    const f = fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    if (f.action) {
      held.delete(f.action);
      f.button.classList.remove('on');
    }
    if (f.move) {
      move.x = move.y = 0;
      stick.hidden = true;
    }
  }
  layer.addEventListener('pointerdown', (e) => {
    if (!input.enabled || e.pointerType !== 'touch' || e.target.closest('#pause')) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    const button = e.target.closest('[data-action]');
    const f = { move: !button && e.clientX < innerWidth * 0.55 && ![...fingers.values()].some((o) => o.move), x: e.clientX, y: e.clientY };
    fingers.set(e.pointerId, f);
    if (button) {
      f.action = button.dataset.action;
      f.button = button;
      button.classList.add('on');
      down(f.action);
    } else if (f.move) {
      stick.hidden = false;
      stick.style.left = `${f.x}px`;
      stick.style.top = `${f.y}px`;
      moveStick(f, f.x, f.y);
    }
  });
  layer.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (f?.move) moveStick(f, e.clientX, e.clientY);
    else if (f && !f.action) { slide.x += e.clientX - f.x; slide.y += e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(type, (e) => release(e.pointerId));

  // Ce que veut le joueur pour ce pas de temps. started : la course est partie ; item : il tient un objet dont il peut se servir.
  // Le clavier a quatre actions : attaque (l'objet, sinon une banane ou une noisette), munition (banane ou noisette,
  // en gardant l'objet), coup (gros pieds ou bouchée) et posto. Au doigt et à la manette, chaque bouton a son rôle
  // (throw, pound, drop, item) ; alt, bouton du haut de la manette : la troisième attaque, ou la deuxième si le héros n'en a que deux.
  // gestes : ce que font fire, power et drop pour ce héros (heros.js)
  input.control = ({ started = true, item = false, hero }) => {
    const { gestes } = HEROS[hero];
    const behind = commande(hero, 'derriere'), lancer = commande(hero, 'lancer'), hitKey = commande(hero, pouvoir(hero, 'coup')), special = commande(hero, pouvoir(hero, 'special')) ?? hitKey;
    const [attaque, munition, coup, posto, thrown, pound, drop, used, alt] = ['attaque', 'munition', 'coup', 'posto', 'throw', 'pound', 'drop', 'item', 'alt'].map(input.take);
    const does = { fire: thrown, power: pound, drop };
    if (alt) does[gestes.drop && gestes.drop !== 'derriere' ? 'drop' : 'power'] = true;
    const y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0) + move.y, brake = pad.brake || y < (input.touch ? -0.7 : -0.3);
    let shoot = munition || (attaque && !item);
    if (pad.back && does[lancer]) { does[lancer] = false; shoot = true; } // stick vers le bas : derrière soi
    const back = brake || pad.back, away = shoot && back && !behind; // sans geste « derriere », on lance derrière soi en freinant
    // Au doigt, le kart accélère tout seul ; avant le départ, c'est le bouton Saut qui accélère
    const gas = pad.gas || y > 0.2 || (input.touch && (started || held.has('jump')));
    if (shoot) does[back && behind ? behind : lancer] = true;
    if (coup) does[hitKey ?? special] = true;
    if (posto) does[special] = true;
    return {
      steer: Math.max(-1, Math.min(1, (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + move.x + pad.steer)),
      gas: !brake && !away && gas, brake: brake || away, back: brake || away,
      jump: input.take('jump'), hold: held.has('jump'),
      ...does, item: used || (attaque && item),
    };
  };
  input.looking = () => held.has('regard'); // regarder derrière
  // Stick droit : tourne la caméra autour du kart
  input.camera = () => pad;
  // La caméra qui vole (visite.js)
  input.fly = () => {
    const lim = (v) => Math.max(-1, Math.min(1, v)), on = (a) => (held.has(a) ? 1 : 0), glisse = { ...slide };
    slide.x = slide.y = 0;
    return {
      avance: lim(on('up') - on('down') + move.y + pad.y),
      tourne: lim(on('right') - on('left') + move.x + pad.steer + pad.rx),
      monte: lim(on('jump') + (pad.gas ? 1 : 0) - (pad.brake ? 1 : 0) - on('attaque') - on('descendre')),
      leve: lim(on('coup') - on('munition') + pad.ry), glisse,
    };
  };
  input.take = (a) => pressed.delete(a); // vrai une seule fois par appui
  input.reset = () => {
    for (const id of [...fingers.keys()]) release(id);
    held.clear();
    pressed.clear();
    slide.x = slide.y = 0;
  };
  return input;
}
