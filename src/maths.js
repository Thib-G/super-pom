// Mêmes calculs sur tous les navigateurs.
// Math.sin, exp, atan2… peuvent différer d'un navigateur à l'autre sur les dernières décimales. En ligne, les deux
// appareils calculent chacun la course : le moindre écart donnerait deux courses différentes. Ces versions n'utilisent que
// + - * / et Math.sqrt, dont le résultat est imposé par la norme. Elles remplacent celles de Math, aussi pour Three.js.
// L'opérateur ** y échappe : ne pas l'employer dans les calculs de la course.
//
// D'après fdlibm. Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
// Developed at SunSoft, a Sun Microsystems, Inc. business. Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice is preserved.

const { sqrt, abs, floor } = Math;
const PI = Math.PI, PI_LO = 1.2246467991473532e-16, HALF = PI / 2, HALF_LO = PI_LO / 2;

// --- Sinus, cosinus, tangente
const sinK = (x, y) => { const z = x * x, v = z * x, r = 8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))); return x - ((z * (0.5 * y - v * r) - y) + v * 1.66666666666666324348e-1); };
const cosK = (x, y) => { const z = x * x, r = z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11))))), h = 0.5 * z, w = 1 - h; return w + (((1 - w) - h) + (z * r - x * y)); };
// Ramène x entre -π/4 et π/4 : quart de tour q, reste y0 + y1
let y0 = 0, y1 = 0;
function reduce(x) {
  if (abs(x) <= 0.7853981633974483) { y0 = x; y1 = 0; return 0; }
  if (abs(x) > 1e6) x %= 2 * PI; // jamais atteint dans le jeu ; peu précis, mais identique partout
  const n = floor(x * 6.36619772367581382433e-1 + 0.5), t = x - n * 1.57079632673412561417, w0 = n * 6.07710050630396597660e-11, r = t - w0, w = n * 2.02226624879595063154e-21 - ((t - r) - w0);
  y0 = r - w; y1 = (r - y0) - w;
  return ((n % 4) + 4) % 4;
}
function sin(x) {
  x = +x;
  if (!(abs(x) < Infinity)) return NaN;
  if (x === 0) return x;
  const q = reduce(x);
  return q === 0 ? sinK(y0, y1) : q === 1 ? cosK(y0, y1) : q === 2 ? -sinK(y0, y1) : -cosK(y0, y1);
}
function cos(x) {
  x = +x;
  if (!(abs(x) < Infinity)) return NaN;
  const q = reduce(x);
  return q === 0 ? cosK(y0, y1) : q === 1 ? -sinK(y0, y1) : q === 2 ? -cosK(y0, y1) : sinK(y0, y1);
}
function tan(x) {
  x = +x;
  if (!(abs(x) < Infinity)) return NaN;
  if (x === 0) return x;
  const q = reduce(x), s = sinK(y0, y1), c = cosK(y0, y1);
  return q % 2 ? -c / s : s / c;
}

// --- Réciproques
const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
const AT_HI = [4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1, 1.57079632679489655800], AT_LO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
function atan(x) {
  x = +x;
  if (x !== x || x === 0) return x;
  const neg = x < 0;
  let a = abs(x), id = -1;
  if (a >= 1e19) return neg ? -HALF : HALF;
  if (a >= 0.4375) {
    if (a < 1.1875) { if (a < 0.6875) { id = 0; a = (2 * a - 1) / (2 + a); } else { id = 1; a = (a - 1) / (a + 1); } } else if (a < 2.4375) { id = 2; a = (a - 1.5) / (1 + 1.5 * a); } else { id = 3; a = -1 / a; }
  }
  const z = a * a, w = z * z, s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10]))))), s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  const r = id < 0 ? a - a * (s1 + s2) : AT_HI[id] - ((a * (s1 + s2) - AT_LO[id]) - a);
  return neg ? -r : r;
}
function atan2(y, x) {
  y = +y; x = +x;
  if (x !== x || y !== y) return NaN;
  const back = x < 0 || Object.is(x, -0), under = y < 0 || Object.is(y, -0);
  let r;
  if (y === 0) r = back ? PI : 0;
  else if (x === 0) r = HALF;
  else if (abs(x) === Infinity) r = abs(y) === Infinity ? (back ? 3 * PI / 4 : PI / 4) : back ? PI : 0;
  else { const z = atan(abs(y / x)); r = back ? PI - (z - PI_LO) : z; }
  return under ? -r : r;
}
const ratio = (z) => z * (1.66666666666666657415e-1 + z * (-3.25565818622400915405e-1 + z * (2.01212532134862925881e-1 + z * (-4.00555345006794114027e-2 + z * (7.91534994289814532176e-4 + z * 3.47933107596021167570e-5))))) / (1 + z * (-2.40339491173441421878 + z * (2.02094576023350569471 + z * (-6.88283971605453293030e-1 + z * 7.70381505559019352791e-2))));
function asin(x) {
  x = +x;
  const a = abs(x);
  if (!(a <= 1)) return NaN;
  if (a < 0.5) return a < 1e-8 ? x : x + x * ratio(x * x);
  const z = (1 - a) * 0.5, s = sqrt(z), r = HALF - (2 * (s + s * ratio(z)) - HALF_LO);
  return x < 0 ? -r : r;
}
function acos(x) {
  x = +x;
  if (!(abs(x) <= 1)) return NaN;
  if (abs(x) < 0.5) return HALF - (x - (HALF_LO - x * ratio(x * x)));
  const z = (1 - abs(x)) * 0.5, s = sqrt(z), r = 2 * (s + s * ratio(z));
  return x < 0 ? PI - r + PI_LO : r;
}

// --- Exponentielle, logarithme, puissance
const LN2_HI = 6.93147180369123816490e-1, LN2_LO = 1.90821492927058770002e-10;
const TWO = new Float64Array(2099); // 2 puissance (i - 1075)
{ let v = 1; for (let i = 1075; i < 2099; i++) { TWO[i] = v; v *= 2; } v = 1; for (let i = 1075; i >= 0; i--) { TWO[i] = v; v /= 2; } }
function exp(x) {
  x = +x;
  if (x !== x) return x;
  if (x > 709.782712893384) return Infinity;
  if (x < -745.1332191019411) return 0;
  const k = floor(x * 1.44269504088896338700 + 0.5), hi = x - k * LN2_HI, lo = k * LN2_LO, r = hi - lo, t = r * r;
  const c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.65339022054652515390e-6 + t * 4.13813679705723846039e-8))));
  const y = 1 - ((lo - (r * c) / (2 - c)) - hi);
  return k > 1023 ? y * 2 * TWO[k + 1074] : y * TWO[k + 1075];
}
const word = new Float64Array(1), bits = new Uint32Array(word.buffer); // tous les appareils visés rangent l'octet faible en premier
function log(x) {
  x = +x;
  if (x !== x || x === Infinity) return x;
  if (x <= 0) return x === 0 ? -Infinity : NaN;
  let k = 0;
  if (x < 2.2250738585072014e-308) { x *= TWO[1075 + 54]; k = -54; }
  word[0] = x;
  k += (bits[1] >>> 20) - 1023;
  bits[1] = (bits[1] & 0xfffff) | 0x3ff00000;
  let m = word[0];
  if (m > 1.4142135623730951) { m /= 2; k++; }
  const f = m - 1;
  if (f === 0) return k * LN2_HI + k * LN2_LO;
  const s = f / (2 + f), z = s * s, w = z * z, h = 0.5 * f * f;
  const r = w * (3.999999999940941908e-1 + w * (2.222219843214978396e-1 + w * 1.531383769920937332e-1)) + z * (6.666666666666735130e-1 + w * (2.857142874366239149e-1 + w * (1.818357216161805012e-1 + w * 1.479819860511658591e-1)));
  return k * LN2_HI - ((h - (s * (h + r) + k * LN2_LO)) - f);
}
export function pow(x, y) {
  x = +x; y = +y;
  if (y === 0) return 1;
  if (x !== x || y !== y) return NaN;
  if (y === 0.5 && x >= 0) return sqrt(x);
  const whole = floor(y) === y;
  if (whole && abs(y) <= 1074) { // exact pour les puissances de deux
    const flip = y < -1000; // évite de passer par l'infini
    let r = 1;
    for (let n = abs(y), b = flip ? 1 / x : x; n > 0; n = floor(n / 2), b *= b) if (n % 2) r *= b;
    return y > 0 || flip ? r : 1 / r;
  }
  if (x < 0) return whole || abs(y) === Infinity ? (abs(y) < Infinity && y % 2 ? -1 : 1) * pow(-x, y) : NaN;
  if (abs(y) === Infinity) return x === 1 ? NaN : (x > 1) === (y > 0) ? Infinity : 0;
  return exp(y * log(x));
}
function hypot(...v) { let s = 0; for (const a of v) { if (abs(a) === Infinity) return Infinity; s += a * a; } return sqrt(s); }
function hypotFast(a, b, c) { // presque tous les appels ont deux ou trois valeurs
  return arguments.length === 2 ? sqrt(a * a + b * b) : arguments.length === 3 ? sqrt(a * a + b * b + c * c) : hypot(...arguments);
}

export const maths = { sin, cos, tan, asin, acos, atan, atan2, exp, log, pow, hypot: hypotFast };
export const native = Object.fromEntries(Object.keys(maths).map((k) => [k, Math[k]])); // pour comparer, dans les essais
Object.assign(Math, maths);
