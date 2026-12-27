import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // chemins relatifs : GitHub Pages sert le jeu sous /super-pom/
  build: {
    rolldownOptions: { input: ['index.html', 'singe.html'] },
    chunkSizeWarningLimit: 900, // Three.js
  },
});
