import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// La compilation change Math.pow(a, b) en a ** b, qui échappe à src/maths.js et peut différer d'un navigateur à l'autre.
// Three.js s'en sert pour la courbe de la piste : on appelle donc directement notre version.
const maths = fileURLToPath(new URL('src/maths.js', import.meta.url)).replaceAll('\\', '/');
const memeCalcul = {
  name: 'meme-calcul', apply: 'build',
  transform(code, id) {
    if (!/\.js(\?|$)/.test(id) || id.replaceAll('\\', '/').startsWith(maths) || !code.includes('Math.pow(')) return;
    return { code: `import { pow as __pow } from ${JSON.stringify(maths)};\n${code.replaceAll('Math.pow(', '__pow(')}`, map: null };
  },
};

export default defineConfig({
  plugins: [memeCalcul],
  // En ligne, les deux joueurs doivent avoir exactement la même version
  define: { __VERSION__: JSON.stringify(process.env.NODE_ENV === 'development' ? 'dev' : process.env.GITHUB_SHA ?? String(Date.now())) },
  base: './', // chemins relatifs : le jeu marche dans n'importe quel dossier
  build: {
    rolldownOptions: { input: ['index.html', 'singe.html'] },
    chunkSizeWarningLimit: 900, // Three.js
  },
});
