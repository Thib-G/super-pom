// Polices (Google Fonts), servies avec le jeu : Darumadrop One pour le titre, Crimson Text pour le reste
import '@fontsource/darumadrop-one/latin.css';
import '@fontsource/crimson-text/latin-400.css';
import '@fontsource/crimson-text/latin-700.css';

export const TEXTE = '"Crimson Text", Georgia, serif';
// À attendre avant de peindre du texte dans une texture ; une police absente ne bloque pas le jeu
export const policesPretes = Promise.all(['700 96px "Crimson Text"', '400 72px "Darumadrop One"'].map((f) => document.fonts.load(f))).catch(() => {});
