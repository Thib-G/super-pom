// Hasard de la course : la même graine redonne la même course, ce qui permet de la revoir.
// Tout ce qui change le déroulement passe par ici ; les effets purement visuels gardent Math.random.
let state = 1;
export const semer = (seed) => { state = seed >>> 0; };
export function hasard() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), state | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
