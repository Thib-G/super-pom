// Manette (Gamepad API), à lire une fois par image avec poll().
// Boutons par position, comme sur une manette Xbox : 0 bas, 1 droite, 2 gauche, 3 haut.
const DEAD_ZONE = 0.18, TRIGGER = 0.25;
const RACE = { 0: 'jump', 5: 'jump', 2: 'throw', 1: 'pound', 3: 'alt', 4: 'item' };
const DIRS = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const NAMES = {
  xbox: { gas: 'RT', brake: 'LT', jump: 'A', throw: 'X', pound: 'B', alt: 'Y', item: 'LB', start: 'Menu' },
  playstation: { gas: 'R2', brake: 'L2', jump: 'Croix', throw: 'Carré', pound: 'Rond', alt: 'Triangle', item: 'L1', start: 'Options' },
  nintendo: { gas: 'ZR', brake: 'ZL', jump: 'B', throw: 'Y', pound: 'A', alt: 'X', item: 'L', start: '+' },
};
const brand = (id) => (/054c|playstation|dualshock|dualsense/i.test(id) ? 'playstation' : /057e|nintendo|joy-con/i.test(id) ? 'nintendo' : 'xbox');

// on : use(names) la manette sert, any() on y touche, press(a) / release(a) en course, menu(a) dans les menus, start(), lost()
export function createPad(on) {
  const pad = { active: false, steer: 0, gas: false, brake: false };
  let index = -1, before = [], dir = null, repeat = 0;
  const value = (g, i) => { const b = g.buttons[i]; return b ? Math.max(b.value, b.pressed ? 1 : 0) : 0; };
  const list = () => [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected);
  const rest = () => { pad.steer = 0; pad.gas = pad.brake = false; dir = null; };

  pad.stop = () => { pad.active = false; rest(); };
  pad.poll = (racing, now) => {
    const all = list();
    let g = all.find((o) => o.index === index);
    if (!g && index >= 0) {
      index = -1; before = [];
      const used = pad.active;
      pad.stop();
      if (used) on.lost();
    }
    // La dernière manette dont on appuie un bouton prend la main
    const other = all.find((o) => o.index !== index && o.buttons.some((b) => b.pressed));
    if (other && (!g || !g.buttons.some((b) => b.pressed))) { g = other; index = g.index; before = []; pad.active = false; }
    if (!g) return;

    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, held = g.buttons.map((_, i) => value(g, i) > TRIGGER);
    const hit = held.map((b, i) => b && !before[i]);
    const wake = !pad.active;
    if (wake && (hit.includes(true) || Math.hypot(x, y) > 0.6)) { pad.active = true; on.use(NAMES[brand(g.id)]); }
    if (hit.includes(true) || Math.hypot(x, y) > 0.6) on.any();
    const up = before.map((b, i) => b && !held[i]);
    before = held;
    if (!pad.active || (wake && !racing)) return; // au menu, le premier appui ne fait que réveiller la manette

    const a = Math.abs(x), soft = a < DEAD_ZONE ? 0 : Math.sign(x) * Math.min(1, (a - DEAD_ZONE) / (0.95 - DEAD_ZONE));
    pad.steer = Math.max(-1, Math.min(1, soft + (held[15] ? 1 : 0) - (held[14] ? 1 : 0)));
    pad.gas = !!held[7]; pad.brake = !!held[6];
    for (const i in RACE) {
      if (up[i] && !Object.keys(RACE).some((j) => RACE[j] === RACE[i] && held[j])) on.release(RACE[i]);
      if (racing && hit[i]) on.press(RACE[i]);
    }
    if (hit[9]) return on.start();
    if (racing) { dir = null; return; }

    // Menus : croix ou stick pour se déplacer, avec répétition si on garde appuyé
    const cross = Object.keys(DIRS).find((i) => held[i]);
    const d = cross ? DIRS[cross] : Math.hypot(x, y) < 0.55 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
    if (d && (d !== dir || now > repeat)) { on.menu(d); repeat = now + (d === dir ? 160 : 420); }
    dir = d;
    const ok = brand(g.id) === 'nintendo' ? 1 : 0; // chez Nintendo, on valide avec A, à droite
    if (hit[ok]) on.menu('ok');
    else if (hit[1 - ok]) on.menu('back');
  };
  return pad;
}
