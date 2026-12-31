// Caméras du replay. La course elle-même est rejouée par main.js, à partir des commandes enregistrées.
import * as THREE from 'three';

export const VUES = { tele: 'télé', suivi: 'poursuite', face: 'de face', ciel: 'du ciel' };
const V = () => new THREE.Vector3(), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createDirector(track, camera) {
  const spot = V(), look = V(), aim = V(), a = V();
  let shot = null, age = 0, since = 0, turn = 0, yaw = 0, flank = 1, snap = true, fov = 60;

  // Garde un point au-dessus de la route : dehors, il y a les murs, les arbres et les maisons
  function confine(v, room = 0.6) {
    const p = track.project(v.x, v.z), max = track.limit(p.s) - room, y = v.y;
    if (Math.abs(p.lat) > max) { track.point(p.s, Math.sign(p.lat) * max, v); v.y = y; }
    const g = track.groundAt(v.x, v.z);
    v.y = Math.max(v.y, g + 0.8);
    if (track.tunnelAt(p.s)) v.y = Math.min(v.y, p.y + 6);
    return v;
  }
  // Le kart se voit-il depuis ce point ? La ligne de visée doit rester au-dessus de la route
  function sees(from, k) {
    const d = from.distanceTo(k.pos), n = Math.ceil(d / 2.5);
    for (let i = 1; i < n; i++) {
      a.lerpVectors(from, k.pos, i / n); a.y += (i / n) * 1.2;
      const p = track.project(a.x, a.z);
      if (Math.abs(p.lat) > track.limit(p.s) + 1.2 || a.y < track.groundAt(a.x, a.z) + 0.2) return false;
    }
    return true;
  }
  // Prochain plan : une caméra au bord de la piste, et de temps en temps un plan embarqué
  function cut(k) {
    age = since = 0; snap = true; turn++;
    if (turn % 3 !== 0 && Math.abs(k.speed) > 4) for (const d of [44, 36, 28, 20]) for (const side of turn % 2 ? [1, -1] : [-1, 1]) {
      const s = k.proj.s + d;
      const tight = track.bridgeAt(s) || track.cutAt(s); // entre deux murs, les karts frôlent la caméra : on la monte
      track.point(s, side * (track.limit(s) + (tight ? -0.4 : 0.4)), spot);
      spot.y = Math.max(spot.y, track.groundAt(spot.x, spot.z)) + (turn % 4 === 1 && !tight ? 1.2 : 3.9);
      if (sees(spot, k)) { shot = 'bord'; return; }
    }
    shot = turn % 2 ? 'face' : 'cote';
  }

  return {
    confine,
    reset() { shot = null; snap = true; },
    // Renvoie l'angle de vue
    update(dt, k, mode) {
      const wide = camera.aspect < 0.8 ? 1.25 : 1;
      if (snap) { yaw = k.heading; flank = k.proj.lat > 0 ? -1 : 1; } // du côté où il y a de la place
      let kind = mode;
      if (mode === 'tele') {
        age += dt; since += dt;
        const past = track.wrapS(k.proj.s - track.project(spot.x, spot.z).s), gone = past < track.length / 2 && past > 24;
        let lost = false;
        if (shot === 'bord' && since > 0.15) { since = 0; lost = age > 0.8 && !sees(spot, k); }
        if (!shot || (shot === 'bord' ? gone || lost || age > 8 : age > 3.6)) { cut(k); yaw = k.heading; flank = k.proj.lat > 0 ? -1 : 1; }
        kind = shot;
      } else if (mode === 'ciel' && (track.tunnelAt(k.proj.s) || track.ceiling(k.pos.x, k.pos.z) !== track.ceiling(k.pos.x - Math.sin(yaw) * 15, k.pos.z - Math.cos(yaw) * 15))) kind = 'face'; // à la porte du magasin, le mur cacherait le kart

      yaw += angle(k.heading - yaw) * (1 - Math.exp(-5 * dt));
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      look.copy(k.pos).y += 1.1;
      let goal = 58;
      if (kind === 'bord') {
        camera.position.copy(spot);
        goal = THREE.MathUtils.clamp(2 * Math.atan(5.5 / spot.distanceTo(k.pos)) * 57.3, 20, 62);
      } else if (kind === 'ciel') {
        camera.position.set(k.pos.x - fx * 15, Math.min(k.pos.y + 27, track.ceiling(k.pos.x, k.pos.z) - 2), k.pos.z - fz * 15);
        look.x += fx * 5; look.z += fz * 5;
      } else {
        const [front, side, up] = kind === 'cote' ? [2.2, flank * (3 + 1.2 * k.height), 1.5] : [6.8, flank * 1.2, 1.9];
        camera.position.set(k.pos.x + fx * front - fz * side, k.pos.y + up, k.pos.z + fz * front + fx * side);
        confine(camera.position);
        // Collé contre un bord, le kart n'a plus de place autour de lui : on le regarde d'en haut
        const near = Math.hypot(camera.position.x - k.pos.x, camera.position.z - k.pos.z);
        if (near < 4) camera.position.y = Math.max(camera.position.y, k.pos.y + 1.5 + (4 - near) * 1.4);
      }
      // Au bord de la piste, le cadreur suit avec un léger retard
      if (snap || kind !== 'bord') aim.copy(look); else aim.lerp(look, 1 - Math.exp(-14 * dt));
      fov = snap ? goal * wide : fov + (goal * wide - fov) * (1 - Math.exp(-6 * dt));
      snap = false;
      camera.lookAt(aim);
      return fov;
    },
  };
}
