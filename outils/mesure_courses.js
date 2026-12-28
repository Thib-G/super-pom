// Équilibre du jeu : simule des courses et relève le temps et la place du joueur (page de développement).
// const { mesure } = await import('/outils/mesure_courses.js'); await mesure('foret', 'pom', 'expert', [1, 2, 3])
// pilote : 'auto' (l'ordinateur), 'simple' (tourne sans déraper ni sauter), 'expert' (dérapages, départ canon, figures, objets)
export function pilote(g, sorte) {
  let hop = 0, coince = 0;
  return () => {
    const k = g.race.player, t = g.race.track, s = k.proj.s, look = 8 + Math.max(0, k.speed) * 0.5;
    const near = t.curvature(s + 8), bend = t.curvature(s + look * 1.2), lat = Math.max(-1, Math.min(1, bend * 80)) * t.half * 0.45;
    const to = t.point(s + look, lat), d = Math.atan2(to.x - k.pos.x, to.z - k.pos.z) - k.heading, diff = Math.atan2(Math.sin(d), Math.cos(d));
    const c = { steer: Math.max(-1, Math.min(1, -diff * 2.8)), gas: true, brake: false, jump: false, hold: false };
    let sharp = 0;
    for (let e = 4; e < 26; e += 4) sharp = Math.max(sharp, Math.abs(t.curvature(s + e)));
    if (sharp * k.speed > 2.1 && !k.drift) { c.gas = false; c.brake = sharp * k.speed > 2.6; }
    coince = g.race.started && Math.abs(k.speed) < 2 && !k.spin ? coince + 1 : Math.max(0, coince - 1);
    if (coince > 60) coince = 160;
    if (coince > 70) return { ...c, gas: false, brake: true, steer: -c.steer }; // face à un mur : recule un peu
    if (sorte !== 'expert') return c;
    if (!g.race.started) { c.jump = g.race.countdown < 0.12 && !hop; if (c.jump) hop = 1; return c; }
    // Dérapage : la vitesse de rotation va de 0,55 à 2,45 rad/s ; on relâche quand le virage n'en demande plus autant
    const want = Math.max(-1.8, Math.min(1.8, -diff * 2.8)) * 1.75, next = t.curvature(s + 14);
    if (k.drift) { const w = want * k.drift; c.hold = w > 0.35 && Math.abs(t.curvature(s + 6)) > 0.008; c.steer = Math.max(-1, Math.min(1, (w - 1.5) / 0.95)) * k.drift; } else if (k.grounded) {
      c.jump = c.hold = k.speed > 17 && !k.spin && !k.flight && Math.min(near * Math.sign(next), Math.abs(next)) * k.speed > 0.6 && want * near > 0;
      hop = c.jump ? 2 : 1;
    } else if (hop === 2) { c.hold = true; c.steer = Math.abs(c.steer) < 0.3 ? 0.3 * Math.sign(near) : c.steer; } else c.jump = k.air > 0.15;
    c.item = true;
    return c;
  };
}
export async function mesure(circuit, hero, sorte, graines) {
  const g = window.__pom, normal = g.input.control, out = [];
  g.renderer.setAnimationLoop(null);
  g.chooseHero(hero); await g.chooseCircuit(circuit);
  for (const graine of graines) {
    if (sorte !== 'auto') g.input.control = pilote(g, sorte);
    g.go(graine);
    if (sorte === 'auto') g.race.player.auto = true;
    let n = 0, turbo = 0, bas = 0;
    while (!g.race.player.finished && n++ < 30000) { g.step(1 / 60); const k = g.race.player; if (k.boost > 0) turbo++; for (const o of g.race.karts) if (g.race.started && o.ai.stuck > 1.5) bas++; }
    const k = g.race.player;
    out.push({ temps: +k.finished.toFixed(1), place: k.place, turbo: +(turbo / 60).toFixed(1), bloques: bas, ecart: +(Math.max(...g.race.karts.filter((o) => o !== k).map((o) => o.dist)) - k.dist).toFixed(0) });
  }
  g.input.control = normal;
  return out;
}
