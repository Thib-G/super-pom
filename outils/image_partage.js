// Fabrique l'image affichée quand on partage le lien du jeu (public/partage.jpg, 1200 x 630).
// Dans la page de développement : (await import('/outils/image_partage.js')).image() renvoie un Blob JPEG.
const W = 1200, H = 630;

export async function image({ s = 900, cam = [11.4, 0, 2.9], look = [0.4, 0.1, 2.15], fov = 42, light = 1.3, quality = 0.86 } = {}) {
  const g = window.__pom, { THREE } = g;
  g.renderer.setAnimationLoop(null);
  g.chooseHero('pom');
  await g.chooseCircuit('jungle');
  g.go();
  const race = g.race, track = g.world.track;
  race.countdown = 0.01;
  g.step(1 / 60);
  race.monsters.clear();
  // Les héros devant, les monstres derrière, tous tournés un peu vers le milieu
  const places = { pom: [s + 1.2, 4.3, 0.25], dictateur: [s + 1.4, 1.4, 0.1], riri: [s - 1.3, -1.5, -0.05], orva: [s + 1, -4.4, -0.3], rond: [s - 9, 0.1, 0], epineux: [s - 8, 5.6, -0.1], sauteur: [s - 5, -3.6, 0] };
  for (const k of race.karts) {
    const [at, lat, turn] = places[k.id];
    k.pos.copy(track.point(at, lat));
    k.heading = track.heading(at) + turn;
    k.vel.set(0, 0, 0);
    k.proj = track.project(k.pos.x, k.pos.z);
    k.ground = k.pos.y; k.grounded = true; k.dist = at; k.spin = k.boost = 0; k.auto = false;
  }
  g.step(1 / 60);

  // cam et look : mètres devant les héros, mètres à droite, hauteur
  const at = ([d, lat, up]) => { const p = track.point(s + d, lat); p.y += up; return p; };
  const camera = new THREE.PerspectiveCamera(fov, W / H, 0.15, 700), target = at(look);
  camera.position.copy(at(cam));
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const { renderer } = g, ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(W * 2, H * 2, false); // double taille, puis réduction : bords plus lisses
  g.world.update(1 / 60, at([0, 0, 0]), camera);
  const exposure = renderer.toneMappingExposure;
  renderer.toneMappingExposure = exposure * light;
  renderer.render(g.scene, camera);
  renderer.toneMappingExposure = exposure;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(renderer.domElement, 0, 0, W, H);
  renderer.setPixelRatio(ratio);
  dispatchEvent(new Event('resize'));

  await document.fonts.load('400 130px "Darumadrop One"');
  const shade = x.createLinearGradient(0, 0, 0, 230);
  shade.addColorStop(0, 'rgba(43,26,14,.6)'); shade.addColorStop(1, 'rgba(43,26,14,0)');
  x.fillStyle = shade; x.fillRect(0, 0, W, 230);
  x.font = '400 132px "Darumadrop One"'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = x.fillStyle = '#3b2413';
  x.strokeText('Super Pom Kart', W / 2, 94); x.fillText('Super Pom Kart', W / 2, 102); x.strokeText('Super Pom Kart', W / 2, 100);
  x.fillStyle = '#ffe14d'; x.fillText('Super Pom Kart', W / 2, 92);
  return new Promise((done) => c.toBlob(done, 'image/jpeg', quality));
}
