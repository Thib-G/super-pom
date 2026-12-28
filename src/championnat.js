// Le championnat : les quatre circuits à la suite, des points à chaque arrivée, une coupe à la fin.
// Ne fait que compter et garder en mémoire ; les écrans sont dans main.js, le podium dans podium.js.
export const POINTS = [15, 12, 10, 8, 7, 6];
export const COUPES = { or: { nom: 'or', icon: '🥇', couleur: 0xffc21f }, argent: { nom: 'argent', icon: '🥈', couleur: 0xd5dce6 }, bronze: { nom: 'bronze', icon: '🥉', couleur: 0xc9783a } };
const METAUX = Object.keys(COUPES); // de la meilleure à la moins bonne
const EN_COURS = 'super-pom-championnat', GAGNEES = 'super-pom-coupes', DORE = 'super-pom-dore';

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage indisponible */ } };

// Classement général ; à égalité, le mieux placé de la dernière course passe devant
const ranking = (scores) => [...scores].sort((a, b) => b.total - a.total || a.place - b.place);

export const nouveau = (hero) => ({ hero, courses: 0, scores: [] });

// Le championnat commencé, ou null. Ce qui est en mémoire peut être abîmé ou venir d'une autre version : on vérifie tout
export function enCours(heros, total) {
  const c = read(EN_COURS), int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (!c || !heros.includes(c.hero) || !int(c.courses, total) || c.courses < 1 || !Array.isArray(c.scores) || c.scores.length !== POINTS.length) return null;
  const scores = c.scores.map((s) => ({ id: String(s?.id), nom: String(s?.nom).slice(0, 20), total: s?.total, gain: s?.gain, place: s?.place }));
  if (new Set(scores.map((s) => s.id)).size !== POINTS.length || !scores.some((s) => s.id === c.hero) || !scores.every((s) => int(s.total, total * POINTS[0]) && int(s.gain, POINTS[0]) && int(s.place, POINTS.length))) return null;
  return { hero: c.hero, courses: c.courses, scores: ranking(scores) };
}
export const oublier = () => write(EN_COURS, null);

// arrivee : [{ id, nom }] du premier au dernier. Compte les points et garde le tout en mémoire
export function marquer(c, arrivee) {
  const before = new Map(c.scores.map((s) => [s.id, s.total]));
  c.scores = ranking(arrivee.map(({ id, nom }, i) => ({ id, nom, gain: POINTS[i], place: i + 1, total: (before.get(id) ?? 0) + POINTS[i] })));
  c.courses++;
  write(EN_COURS, c);
}
// La coupe du joueur, ou null s'il n'est pas dans les trois premiers
export const coupe = (c) => METAUX[c.scores.findIndex((s) => s.id === c.hero)] ?? null;

// Coupes gagnées : la meilleure de chaque héros
export const gagnees = () => { const g = read(GAGNEES); return g && typeof g === 'object' ? g : {}; };
export const meilleure = (hero) => (METAUX.includes(gagnees()[hero]) ? gagnees()[hero] : null);
export function gagner(hero, metal) { // renvoie vrai si c'est la première coupe d'or de ce héros
  const old = meilleure(hero);
  if (!metal || (old && METAUX.indexOf(old) <= METAUX.indexOf(metal))) return false;
  write(GAGNEES, { ...gagnees(), [hero]: metal });
  return metal === 'or';
}

// Kart doré : débloqué par une coupe d'or, on le met ou non
export const dore = (hero) => meilleure(hero) === 'or' && !(read(DORE) ?? []).includes?.(hero);
export function basculerDore(hero) {
  const off = [read(DORE) ?? []].flat();
  write(DORE, off.includes(hero) ? off.filter((h) => h !== hero) : [...off, hero]);
}
