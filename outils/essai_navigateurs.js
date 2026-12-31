// Même graine et mêmes commandes dans deux navigateurs : la suite d'empreintes doit être la même (page de développement).
// const { trace } = await import('/outils/essai_navigateurs.js'); await trace('foret', 'pom')
export async function trace(circuit, hero, seed = 12345) {
  const g = window.__pom, normal = g.input.control, marks = [];
  g.renderer.setAnimationLoop(null);
  g.chooseHero(hero); await g.chooseCircuit(circuit);
  let n = 0, all = 0;
  g.input.control = () => { // aucune commande au hasard ici
    const k = g.race.player, t = g.race.track; n++;
    const to = t.point(k.proj.s + 8 + Math.max(0, k.speed) * 0.5, Math.sin(n / 300) * 4), d = Math.atan2(to.x - k.pos.x, to.z - k.pos.z) - k.heading;
    return { steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(d), Math.cos(d)) * 2.8)), gas: g.race.started || g.race.countdown < 1.9, brake: false, back: n % 700 > 500, jump: n % 400 === 301 || (k.flight && k.air > 0.2), hold: n % 400 > 300, fire: n % 130 === 0, power: n % 210 === 0, drop: n % 170 === 0, item: n % 90 === 0 };
  };
  g.go(seed);
  while (g.game.state === 'race' && n < 30000) { g.step(1 / 60); all = Math.imul(all ^ g.race.digest(), 16777619) >>> 0; if (n % 200 === 0) marks.push(all.toString(36)); }
  g.input.control = normal;
  return { circuit, hero, pas: n, fin: all.toString(36), marks: marks.join(' ') };
}
export async function tout() {
  const out = [];
  for (const c of ['jungle', 'foret', 'charleroi', 'chamonix', 'abbaye', 'supermarche', 'dystopie']) for (const h of ['pom', 'riri', 'orva', 'dictateur']) out.push(await trace(c, h));
  return out;
}
