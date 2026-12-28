// Clavier, souris, tactile et manette.
// e.code désigne la position physique : WASD y vaut ZQSD sur un clavier AZERTY.
import { createPad } from './manette.js';

const STICK_RADIUS = 56, DEAD_ZONE = 0.14;

export function createInput(canvas) {
  const held = new Set(), pressed = new Set();
  const input = { enabled: false, touch: false, pad: false };
  const map = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right', Space: 'jump', KeyF: 'throw', KeyE: 'pound',
  };
  const down = (a) => { held.add(a); pressed.add(a); };

  addEventListener('keydown', (e) => {
    const a = map[e.code];
    if (!a || !input.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) down(a);
  });
  addEventListener('keyup', (e) => held.delete(map[e.code]));
  canvas.addEventListener('mousedown', (e) => {
    if (!input.enabled || input.touch) return;
    if (e.button === 0) down('throw');
    if (e.button === 2) down('pound');
  });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // --- Manette : elle prend la main dès qu'on s'en sert, et la rend dès qu'on touche autre chose
  // input.onPad : { menu(a), start(), lost() }, fourni par le menu
  const names = document.querySelectorAll('[data-touche]');
  const pad = createPad({
    use(labels) {
      setTouch(false);
      input.pad = true;
      document.body.classList.add('manette');
      for (const el of names) el.textContent = labels[el.dataset.touche];
    },
    press: down, release: (a) => held.delete(a),
    menu: (a) => input.onPad?.menu(a), start: () => input.onPad?.start(),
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
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(type, (e) => release(e.pointerId));

  // Ce que veut le joueur pour ce pas de temps
  input.control = () => {
    const y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0) + move.y, brake = pad.brake || y < (input.touch ? -0.7 : -0.3);
    return {
      steer: Math.max(-1, Math.min(1, (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + move.x + pad.steer)),
      gas: !brake && (input.touch || pad.gas || y > 0.2), brake, back: brake,
      jump: input.take('jump'), hold: held.has('jump'),
      fire: input.take('throw'), power: input.take('pound'),
    };
  };
  input.take = (a) => pressed.delete(a); // vrai une seule fois par appui
  input.reset = () => {
    for (const id of [...fingers.keys()]) release(id);
    held.clear();
    pressed.clear();
  };
  addEventListener('mouseup', () => { if (!input.touch) { held.delete('throw'); held.delete('pound'); } });
  return input;
}
