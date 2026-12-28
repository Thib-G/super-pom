// Polices (Google Fonts), servies avec le jeu : Darumadrop One pour le titre, Fredoka pour le reste
import '@fontsource/darumadrop-one/latin.css';
import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-700.css';

export const TEXTE = 'Fredoka, "Trebuchet MS", sans-serif';
// Choisit la taille (px) d'un texte peint dans une texture, réduite s'il dépasse max pixels de large
export function taille(g, text, size, max, weight = 700) {
  g.font = `${weight} ${size}px ${TEXTE}`;
  const w = g.measureText(text).width;
  if (w > max) g.font = `${weight} ${Math.floor(size * max / w)}px ${TEXTE}`;
}
// À attendre avant de peindre du texte dans une texture ; une police absente ne bloque pas le jeu
export const policesPretes = Promise.all(['700 96px Fredoka', '400 56px Fredoka', '400 72px "Darumadrop One"'].map((f) => document.fonts.load(f))).catch(() => {});
