// Planche d'images d'un circuit, pour vérifier le décor (page de développement).
// vues : { s } caméra de course à s (fraction de tour) ; { p, a, fov } caméra libre en p qui regarde a.
export async function planche(circuit, vues, cols = 3) {
  const g = window.__pom, { THREE } = g;
  g.renderer.setAnimationLoop(null);
  await g.chooseCircuit(circuit);
  document.getElementById('planche')?.remove();
  document.getElementById('menu').hidden = true;
  const o = Object.assign(document.createElement('div'), { id: 'planche' });
  o.style = `position:fixed;inset:0;z-index:99;background:#000;display:grid;grid-template-columns:repeat(${cols},1fr);align-content:start;gap:3px`;
  const t = g.world.track, W = 960, H = 600;
  g.renderer.setPixelRatio(1); g.renderer.setSize(W, H, false);
  for (const v of vues) {
    const c = new THREE.PerspectiveCamera(v.fov ?? 66, W / H, 0.15, v.far ?? g.world.far);
    let look;
    if (v.s !== undefined) { const s = v.s * t.length; c.position.copy(t.point(s - 7, v.lat ?? 0)); c.position.y = t.point(s).y + (v.up ?? 3.6); look = t.point(s + 5, v.lat ?? 0); look.y += 1.5; }
    else { c.position.set(...v.p); look = new THREE.Vector3(...v.a); }
    c.lookAt(look); c.updateMatrixWorld();
    const fog = g.scene.fog; if (v.far) g.scene.fog = null;
    for (let i = 0; i < 20; i++) g.world.update(0.05, look, c);
    g.renderer.render(g.scene, c);
    g.scene.fog = fog;
    const i = new Image(); i.src = g.renderer.domElement.toDataURL('image/jpeg', 0.8); i.style = 'width:100%;display:block'; o.append(i);
  }
  document.body.append(o);
  dispatchEvent(new Event('resize'));
}
