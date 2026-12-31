// Fabrique les images du menu (public/vignettes/*.webp) : un portrait par héros, une vue par circuit.
// Dans la page de développement : (await import('/outils/vignettes.js')).vignettes() renvoie { id: image en data URL }.
// Point : [x, y, z] du monde, ou { s, lat, up } sur la piste (s en fraction de tour, up au-dessus de la route).
export const CIRCUITS = {
  jungle: { cam: { s: 0.455, lat: 25, up: 1.5 }, look: { s: 0.492, lat: 0, up: 3 }, fov: 50 },
  foret: { cam: { s: 0.69, lat: 0, up: 8 }, look: { s: 0.735, lat: 0, up: 3 }, fov: 46 },
  charleroi: { cam: [-112, 18, -80], look: [-87.6, 11.5, -40], fov: 54 },
  chamonix: { cam: { s: 0.03, lat: 0, up: 5 }, look: { s: 0.07, lat: 0, up: 9 }, fov: 50 },
  supermarche: { cam: { s: 0.387, lat: 0, up: 5 }, look: { s: 0.42, lat: 0, up: 5 }, fov: 60 },
  dystopie: { cam: [15, 13, 0], look: [43, 18.5, -28], fov: 50 },
  abbaye: { cam: [54, 9, -4], look: [56, 14.5, -46], fov: 52 },
};
// Les héros posent dans leur kart, de trois quarts, sur un circuit qui leur va
export const PORTRAITS = {
  pom: { circuit: 'jungle', s: 0.36, cam: [5.2, 2.5, 2.2], look: [0.1, 0, 1.45], fov: 24 },
  riri: { circuit: 'foret', s: 0.36, cam: [6.4, 3, 2.7], look: [0.2, 0, 1.75], fov: 25 },
  orva: { circuit: 'abbaye', s: 0.96, cam: [5.6, 2.7, 2.3], look: [0.2, 0, 1.75], fov: 25 },
  dictateur: { circuit: 'dystopie', s: 0.96, cam: [5.8, 2.7, 2.6], look: [0, 0, 1.6], fov: 27 },
};
const W = 400, H = 260;

function photo(g, camera, light = 1.12) {
  const { renderer } = g, exposure = renderer.toneMappingExposure, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  renderer.setPixelRatio(1); renderer.setSize(W * 3, H * 3, false); // trois fois trop grand, puis réduit : bords lisses
  renderer.toneMappingExposure = exposure * light;
  renderer.render(g.scene, camera);
  renderer.toneMappingExposure = exposure;
  x.imageSmoothingQuality = 'high'; x.drawImage(renderer.domElement, 0, 0, W, H);
  return c.toDataURL('image/webp', 0.8);
}
export async function vignettes({ circuits = CIRCUITS, portraits = PORTRAITS } = {}) {
  const g = window.__pom, { THREE } = g, out = {};
  g.renderer.setAnimationLoop(null);
  for (const [id, v] of Object.entries(circuits)) {
    await g.chooseCircuit(id);
    const t = g.world.track, at = (p) => { if (Array.isArray(p)) return new THREE.Vector3(...p); const o = t.point(p.s * t.length, p.lat); o.y += p.up; return o; };
    const camera = new THREE.PerspectiveCamera(v.fov, W / H, 0.15, g.world.far), look = at(v.look);
    camera.position.copy(at(v.cam)); camera.lookAt(look); camera.updateMatrixWorld();
    for (let i = 0; i < 30; i++) g.world.update(0.05, look, camera);
    out[id] = photo(g, camera);
  }
  for (const [id, v] of Object.entries(portraits)) {
    await g.chooseHero(id); await g.chooseCircuit(v.circuit);
    g.go(5, [{ hero: id }], 0, true); // visite libre : ni monstres ni adversaires
    const k = g.race.player, t = g.world.track, s = v.s * t.length;
    k.pos.copy(t.point(s)); k.heading = t.heading(s); k.vel.set(0, 0, 0); k.proj = t.project(k.pos.x, k.pos.z); k.ground = k.pos.y;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    const h = k.heading, at = ([d, lat, up]) => new THREE.Vector3(k.pos.x + Math.sin(h) * d - Math.cos(h) * lat, k.pos.y + up, k.pos.z + Math.cos(h) * d + Math.sin(h) * lat);
    const camera = new THREE.PerspectiveCamera(v.fov, W / H, 0.15, g.world.far);
    camera.position.copy(at(v.cam)); camera.lookAt(at(v.look)); camera.updateMatrixWorld();
    g.world.update(1 / 60, k.pos, camera);
    out[id] = photo(g, camera, 1.2);
  }
  dispatchEvent(new Event('resize'));
  return out;
}
