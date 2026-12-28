// Vérifie que le replay refait exactement la course (page de développement).
// const { essai } = await import('/outils/essai_replay.js'); await essai('foret', 'pom')
export function conduire(g) { // commandes d'un joueur imaginaire : virages, dérapages, attaques
  let n = 0;
  g.input.control = () => {
    const k = g.race.player, t = g.race.track; n++;
    const to = t.point(k.proj.s + 8 + Math.max(0, k.speed) * 0.5, Math.sin(n / 300) * 4), d = Math.atan2(to.x - k.pos.x, to.z - k.pos.z) - k.heading;
    return { steer: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(d), Math.cos(d)) * 2.8 + Math.random() * 0.05)), gas: true, brake: false, back: n % 700 > 500, jump: n % 400 === 301 || (!g.race.started && g.race.countdown < 0.2) || (k.flight && k.air > 0.2), hold: n % 400 > 300, fire: n % 130 === 0, power: n % 210 === 0, drop: n % 170 === 0, item: n % 90 === 0 };
  };
}
export async function essai(circuit, hero) {
  const g = window.__pom, normal = g.input.control, A = [];
  const photo = () => g.race.karts.map((k) => [k.pos.x, k.pos.y, k.pos.z, k.heading, k.hearts, k.ammo, k.place, k.spin].join()).join('|') + g.race.monsters.list.map((m) => m.pos.x).join() + '#' + g.race.bananas.list.map((b) => b.object.position.x).join();
  g.renderer.setAnimationLoop(null);
  g.chooseHero(hero); await g.chooseCircuit(circuit);
  conduire(g); g.go();
  while (g.game.state === 'race' && A.length < 30000) { g.step(1 / 60); A.push(photo()); }
  g.openReplay();
  let ecart = -1, i = 0;
  while (g.replay && i < 40000) { g.step(1 / 60); if (ecart < 0 && photo() !== A[i]) ecart = i; i++; }
  g.input.control = normal;
  return { circuit, hero, pas: A.length, rejoues: i, ecart }; // ecart : premier pas différent, -1 si aucun
}
