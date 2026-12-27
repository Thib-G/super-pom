// Clavier, souris et tactile.
// e.code désigne la position physique : WASD y vaut ZQSD sur un clavier AZERTY.
const STICK_RADIUS = 56, DEAD_ZONE = 0.18, TOUCH_LOOK = 2.3;

export function createInput(canvas) {
  const held = new Set(), pressed = new Set();
  const input = { enabled: false, lookX: 0, lookY: 0, touch: false, looking: false };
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
    if (document.pointerLockElement !== canvas) input.lock();
    if (e.button === 0) down('throw');
    if (e.button === 2) down('pound');
  });
  addEventListener('mouseup', (e) => {
    if (input.touch) return;
    if (e.button === 0) held.delete('throw');
    if (e.button === 2) held.delete('pound');
  });
  addEventListener('mousemove', (e) => {
    if (!input.enabled || input.touch) return;
    input.lookX += e.movementX;
    input.lookY += e.movementY;
  });
  addEventListener('contextmenu', (e) => e.preventDefault());

  // --- Tactile : joystick là où se pose le pouce gauche, caméra en glissant ailleurs
  const layer = document.getElementById('touch'), stick = document.getElementById('stick'), knob = stick.firstElementChild;
  const fingers = new Map(); // pointerId -> { kind: 'move' | 'look', x, y, action, button }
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
    const force = Math.min(1, d / STICK_RADIUS);
    move.x = force < DEAD_ZONE ? 0 : dx / STICK_RADIUS;
    move.y = force < DEAD_ZONE ? 0 : -dy / STICK_RADIUS;
  }
  function release(id) {
    const f = fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    if (f.action) {
      held.delete(f.action);
      f.button.classList.remove('on');
    }
    if (f.kind === 'move') {
      move.x = move.y = 0;
      stick.hidden = true;
    }
    input.looking = [...fingers.values()].some((o) => o.kind === 'look');
  }
  layer.addEventListener('pointerdown', (e) => {
    if (!input.enabled || e.pointerType !== 'touch' || e.target.closest('#pause')) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    const button = e.target.closest('[data-action]');
    const moving = [...fingers.values()].some((f) => f.kind === 'move');
    const f = { kind: !button && !moving && e.clientX < innerWidth / 2 ? 'move' : 'look', x: e.clientX, y: e.clientY };
    fingers.set(e.pointerId, f);
    if (button) {
      // Glisser depuis un bouton tourne aussi la caméra : on peut tirer et viser du même pouce
      f.action = button.dataset.action;
      f.button = button;
      button.classList.add('on');
      down(f.action);
    } else if (f.kind === 'move') {
      stick.hidden = false;
      stick.style.left = `${f.x}px`;
      stick.style.top = `${f.y}px`;
      moveStick(f, f.x, f.y);
    }
    if (f.kind === 'look') input.looking = true;
  });
  layer.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (f.kind === 'move') return moveStick(f, e.clientX, e.clientY);
    input.lookX += (e.clientX - f.x) * TOUCH_LOOK;
    input.lookY += (e.clientY - f.y) * TOUCH_LOOK;
    f.x = e.clientX;
    f.y = e.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(type, (e) => release(e.pointerId));

  // Direction voulue, x vers la droite et y vers l'avant, longueur 1 au maximum
  input.axis = () => {
    const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + move.x;
    const y = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0) + move.y;
    const d = Math.max(1, Math.hypot(x, y));
    return { x: x / d, y: y / d };
  };
  input.held = (a) => held.has(a);
  input.take = (a) => pressed.delete(a); // vrai une seule fois par appui
  input.reset = () => {
    for (const id of [...fingers.keys()]) release(id);
    held.clear();
    pressed.clear();
    input.lookX = input.lookY = 0;
  };
  // Le navigateur peut refuser de capturer la souris : le jeu reste jouable sans
  input.lock = () => (input.touch ? undefined : Promise.resolve(canvas.requestPointerLock?.()).catch(() => {}));
  return input;
}
