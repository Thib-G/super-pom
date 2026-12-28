// Échange des commandes avec un réseau simulé : retards, pertes, désordre, blocages. Lancer : node outils/essai_reseau.mjs
// Les deux appareils doivent appliquer exactement les mêmes paires de commandes, pas après pas.
import { cleanCode, cleanName, createSync, decode, encode, newCode } from '../src/reseau.js';
let bad = 0;
const ok = (test, text) => { if (!test) { bad++; console.log('ÉCHEC', text); } };
function game({ lag, jitter, loss, drift = 0, freeze = 0, steps = 6000 }) {
  let t = 0;
  const wire = [], logs = [[], []], stops = [0, 0];
  const side = [0, 1].map((i) => createSync({ race: 7, now: () => t + i * 5e8, send: (b) => { if (Math.random() >= loss) wire.push({ at: t + lag + Math.random() * jitter, to: 1 - i, b }); } }));
  const acc = [0, 0], clock = [0, 0];
  while (Math.min(...logs.map((l) => l.length)) < steps && t < steps * 60) {
    t++;
    for (let i = wire.length - 1; i >= 0; i--) if (wire[i].at <= t) side[wire[i].to].receive(wire.splice(i, 1)[0].b);
    for (const i of [0, 1]) {
      const frame = i ? 1000 / 60 : 1000 / 60 + drift;
      if (t < clock[i] || (freeze && i && t % 9000 < freeze)) continue;
      clock[i] = t + frame; acc[i] += frame * side[i].pace();
      while (acc[i] >= 1000 / 60 && logs[i].length < steps) {
        const c = side[i].take(() => ({ steer: Math.random() * 2 - 1, gas: Math.random() < 0.8, jump: Math.random() < 0.1, fire: Math.random() < 0.05, hold: Math.random() < 0.5 }));
        if (!c) { stops[i]++; acc[i] = Math.min(acc[i], 17); break; }
        logs[i].push(JSON.stringify(i ? [c[1], c[0]] : c));
        side[i].stepped(() => logs[i].length * 3 >>> 0);
        acc[i] -= 1000 / 60;
      }
      side[i].pump();
    }
  }
  const same = logs[0].every((x, n) => x === logs[1][n]) && logs[0].length === steps;
  ok(same && side.every((s) => s.broken < 0), JSON.stringify({ lag, jitter, loss }));
  console.log(`aller ${lag}+${jitter} ms, pertes ${loss * 100} %, gel ${freeze} : ${same ? 'identique' : 'DIFFÉRENT'}, retard ${side.map((s) => s.delay)} pas, aller-retour mesuré ${side.map((s) => Math.round(s.rtt))} ms, attentes ${stops.map((s) => (100 * s / steps).toFixed(1) + ' %')}, durée x${(t / (steps * 16.667)).toFixed(3)}`);
}
game({ lag: 2, jitter: 2, loss: 0 });
game({ lag: 15, jitter: 10, loss: 0.01 });
game({ lag: 40, jitter: 20, loss: 0.05, drift: 0.4 });
game({ lag: 80, jitter: 60, loss: 0.1 });
game({ lag: 150, jitter: 150, loss: 0.1 });
game({ lag: 20, jitter: 10, loss: 0.02, freeze: 1500 });
for (let i = 0; i < 2000; i++) { const c = decode(encode({ steer: Math.random() * 2.4 - 1.2, gas: i & 1, brake: i & 2, drop: i & 4 })); ok(encode(c) === encode(decode(encode(c))) && Math.abs(c.steer) <= 1, 'commande'); }
{ // Une course différente doit se voir ; un paquet abîmé doit être ignoré
  let q = []; const a = createSync({ race: 1, now: () => 0, send: (b) => q.push(b) }), b = createSync({ race: 1, now: () => 0, send: () => {} });
  for (let i = 0; i < 60; i++) { a.take(() => ({}), { steer: 0 }); a.stepped(() => 5); b.take(() => ({}), { steer: 0 }); b.stepped(() => 6); }
  a.flush(); b.receive(new ArrayBuffer(3)); b.receive('x'); b.receive(new ArrayBuffer(40)); b.receive(new Uint8Array(44).fill(255).buffer); ok(b.broken < 0 && !b.theirs.length, 'paquet abîmé'); b.receive(q.at(-1)); ok(b.broken === 60, 'écart non vu');
}
ok(cleanCode(' ab-c2dé f') === 'ABCDF' && /^[A-Z]{5}$/.test(newCode()), 'code ' + cleanCode(' ab-c2dé f'));
ok(cleanName('  Zoé \n\t la   grande malice ') === 'Zoé la grand', 'prénom ' + cleanName('  Zoé \n\t la   grande malice '));
console.log(bad ? `${bad} échec(s)` : 'tout va bien'); process.exitCode = bad ? 1 : 0;
