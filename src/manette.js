// Manette (Gamepad API), à lire une fois par image avec poll().
// Boutons par position (0 bas, 1 droite, 2 gauche, 3 haut), aux mêmes places que Mario Kart 8 sur Switch :
// accélérer à droite, freiner en bas, sauter et déraper avec la gâchette droite, regarder derrière en haut.
// Le pouce reste sur l'accélérateur : toutes les attaques sont donc derrière, sous les index.
const DEAD_ZONE = 0.18, TRIGGER = 0.25;
const GAS = 1, BRAKE = 0;
const RACE = { 7: 'jump', 6: 'attaque', 4: 'coup', 5: 'posto', 2: 'munition', 3: 'regard', 11: 'regard' };
const DIRS = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const NAMES = {
  xbox: { gas: 'B', brake: 'A', jump: 'RT', attaque: 'LT', munition: 'X', coup: 'LB', posto: 'RB', regard: 'Y', start: 'Menu' },
  playstation: { gas: 'Rond', brake: 'Croix', jump: 'R2', attaque: 'L2', munition: 'Carré', coup: 'L1', posto: 'R1', regard: 'Triangle', start: 'Options' },
  nintendo: { gas: 'A', brake: 'B', jump: 'ZR', attaque: 'ZL', munition: 'Y', coup: 'L', posto: 'R', regard: 'X', start: '+' },
};
const brand = (id) => (/054c|playstation|dualshock|dualsense/i.test(id) ? 'playstation' : /057e|nintendo|joy-con/i.test(id) ? 'nintendo' : 'xbox');

// Manette PlayStation que le navigateur ne reconnaît pas (mapping vide) : il donne Carré, Croix, Rond, Triangle au lieu de l'ordre par position
const RAW_PS = [1, 2, 0];
const place = (g, i) => (g.mapping !== 'standard' && brand(g.id) === 'playstation' ? RAW_PS[i] ?? i : i);

// on : use(names) la manette sert, any() on y touche, press(a) / release(a) en course, menu(a) dans les menus, start(), lost()
export function createPad(on) {
  const pad = { active: false, steer: 0, gas: false, brake: false, back: false, look: false };
  let index = -1, before = [], dir = null, repeat = 0;
  const value = (g, i) => { const b = g.buttons[i]; return b ? Math.max(b.value, b.pressed ? 1 : 0) : 0; };
  const list = () => [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected);
  const rest = () => { pad.steer = 0; pad.gas = pad.brake = pad.back = pad.look = false; dir = null; };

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

    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, held = g.buttons.map((_, i) => value(g, place(g, i)) > TRIGGER);
    const hit = held.map((b, i) => b && !before[i]);
    const wake = !pad.active;
    if (wake && (hit.includes(true) || Math.hypot(x, y) > 0.6)) { pad.active = true; on.use(NAMES[brand(g.id)]); }
    if (hit.includes(true) || Math.hypot(x, y) > 0.6) on.any();
    const up = before.map((b, i) => b && !held[i]);
    before = held;
    if (!pad.active || (wake && !racing)) return; // au menu, le premier appui ne fait que réveiller la manette

    const a = Math.abs(x), soft = a < DEAD_ZONE ? 0 : Math.sign(x) * Math.min(1, (a - DEAD_ZONE) / (0.95 - DEAD_ZONE));
    pad.steer = Math.max(-1, Math.min(1, soft + (held[15] ? 1 : 0) - (held[14] ? 1 : 0)));
    pad.gas = !!held[GAS]; pad.brake = !!held[BRAKE];
    pad.back = y > 0.55 || !!held[13]; // stick vers le bas : l'attaque part derrière
    pad.look = (g.axes[3] ?? 0) > 0.6;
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
