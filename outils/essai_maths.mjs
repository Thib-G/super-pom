// Compare src/maths.js aux fonctions du navigateur ou de Node. Lancer : node outils/essai_maths.mjs
import { maths as m, native as n } from '../src/maths.js';
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = { sin: 200, cos: 200, tan: 200, asin: 1, acos: 1, atan: 50, exp: 30 };
const err = (a, b) => (Object.is(a, b) ? 0 : Math.abs(a - b) / Math.max(Math.abs(b), 1e-3));
let bad = 0;
for (const k in m) {
  let worst = 0;
  for (let i = 0; i < 400000; i++) {
    const s = () => (rnd() * 2 - 1) * (span[k] ?? 100);
    const a = k === 'log' ? [rnd() * 1000] : k === 'pow' ? [rnd() * 20, (rnd() * 2 - 1) * 5] : k === 'atan2' || k === 'hypot' ? [s(), s()] : [s()];
    worst = Math.max(worst, err(m[k](...a), n[k](...a)));
  }
  if (!(worst < 3e-13)) bad++;
  console.log(k.padEnd(6), worst.toExponential(1));
}
const edge = [0, -0, 1, -1, 0.5, 2, Infinity, -Infinity, NaN, 1e-300, 5e-324, 1e300, 710, -746];
for (const k in m) for (const a of edge) for (const b of k === 'pow' || k === 'atan2' || k === 'hypot' ? edge : [0]) {
  if (['sin', 'cos', 'tan'].includes(k) && Math.abs(a) > 1e6) continue;
  if (k === 'pow' && a === -Infinity) continue; // jamais dans le jeu
  if (k === 'hypot' && [a, b].some((v) => Math.abs(v) > 1e150 || (v && Math.abs(v) < 1e-150))) continue;
  const x = b === 0 && !['pow', 'atan2', 'hypot'].includes(k) ? [m[k](a), n[k](a)] : [m[k](a, b), n[k](a, b)];
  if (!(err(...x) < 1e-12)) { bad++; console.log('ÉCART', k, a, b, ...x); }
}
for (let i = -1074; i < 1024; i++) if (m.pow(2, i) !== n.pow(2, i)) { bad++; console.log('2^', i, m.pow(2, i)); break; }
console.log(bad ? `${bad} problème(s)` : 'tout va bien');
process.exitCode = bad ? 1 : 0;
