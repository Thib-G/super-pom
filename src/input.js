// Clavier et souris. e.code désigne la position physique : WASD y vaut ZQSD sur un clavier AZERTY.
export function createInput(canvas) {
  const held = new Set(), pressed = new Set();
  const input = { enabled: false, lookX: 0, lookY: 0 };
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
    if (!input.enabled) return;
    if (document.pointerLockElement !== canvas) input.lock();
    if (e.button === 0) down('throw');
    if (e.button === 2) down('pound');
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0) held.delete('throw');
    if (e.button === 2) held.delete('pound');
  });
  addEventListener('mousemove', (e) => {
    if (!input.enabled) return;
    input.lookX += e.movementX;
    input.lookY += e.movementY;
  });
  addEventListener('contextmenu', (e) => e.preventDefault());

  input.held = (a) => held.has(a);
  input.take = (a) => pressed.delete(a); // vrai une seule fois par appui
  input.reset = () => { held.clear(); pressed.clear(); input.lookX = input.lookY = 0; };
  // Le navigateur peut refuser de capturer la souris : le jeu reste jouable sans
  input.lock = () => Promise.resolve(canvas.requestPointerLock()).catch(() => {});
  return input;
}
