// Visite libre : la caméra qui vole. Rien ici ne compte pour une course.
import * as THREE from 'three';

const V = { slow: 13, fast: 46, warm: 2.5, turn: 1.5, tilt: 1.1, rise: 13, drag: 0.0042, low: 1, high: 120 }; // m/s, radians/s, mètres

// far : au-delà, tout est dans la brume. camera : elle part d'où elle est
export function createVol(track, camera, far) {
  const { def, half, box } = track, pos = camera.position.clone(), dir = camera.getWorldDirection(new THREE.Vector3());
  const top = Math.min(V.high, far * 0.2), x1 = box.x0 + track.nx * track.CELL, z1 = box.z0 + track.nz * track.CELL;
  let yaw = Math.atan2(dir.x, dir.z), pitch = Math.asin(dir.y), run = 0, go = 0, rise = 6, spin = 0;

  // Garde la caméra au-dessus du sol. Sous un pont ou dans un tunnel, elle reste dessous ; au-dessus, elle passe par-dessus
  function keep() {
    pos.x = THREE.MathUtils.clamp(pos.x, box.x0 + 4, x1 - 4); pos.z = THREE.MathUtils.clamp(pos.z, box.z0 + 4, z1 - 4);
    const p = track.project(pos.x, pos.z), a = Math.abs(p.lat), land = Math.max(track.terrain(pos.x, pos.z), def.water ?? -1e3);
    let floor = a < half + 0.8 && !track.bridgeAt(p.s) ? p.y : land, roof = floor + top;
    if (track.tunnelAt(p.s) && a < half + 3) {
      if (pos.y < p.y + 6.6) {
        if (a > half - 0.8) { const { y } = pos; track.point(p.s, Math.sign(p.lat) * (half - 0.8), pos).setY(y); }
        floor = p.y; roof = p.y + 6.2;
      } else floor = Math.max(land, p.y + (def.roof ?? 7));
    } else if (track.bridgeAt(p.s) && a < half + 1.5) {
      if (pos.y > p.y - 0.5) floor = p.y; else roof = p.y - 2;
    }
    // Dans le magasin, sous le plafond ; dehors, au-dessus du toit
    const h = track.ceiling(pos.x, pos.z);
    if (h < Infinity) { if (pos.y < h) roof = Math.min(roof, h - 1.5); else floor = h + 2; }
    pos.y = Math.max(floor + V.low, Math.min(roof, pos.y));
  }

  return {
    pos,
    get yaw() { return yaw; },
    // c : { avance, tourne, monte, leve } de -1 à 1 ; glisse : { x, y }, doigt ou souris, en pixels
    update(dt, c) {
      const ease = 1 - Math.exp(-5 * dt);
      run = c.avance ? Math.min(1, run + dt / V.warm) : 0; // plus on avance longtemps, plus on va vite
      go += (c.avance * (V.slow + (V.fast - V.slow) * run * run) - go) * ease;
      rise += (c.monte * V.rise - rise) * ease * 0.6;
      spin += (c.tourne * V.turn - spin) * ease * 1.6;
      yaw -= spin * dt + c.glisse.x * V.drag;
      pitch = THREE.MathUtils.clamp(pitch + c.leve * V.tilt * dt - c.glisse.y * V.drag, -1.35, 1.1);
      pos.x += Math.sin(yaw) * go * dt; pos.z += Math.cos(yaw) * go * dt; pos.y += rise * dt;
      keep();
      camera.position.copy(pos);
      const flat = Math.cos(pitch);
      camera.lookAt(pos.x + Math.sin(yaw) * flat, pos.y + Math.sin(pitch), pos.z + Math.cos(yaw) * flat);
    },
    // Autour de quoi calculer les ombres : le sol, un peu devant
    look(out) { return out.set(pos.x + Math.sin(yaw) * 14, track.terrain(pos.x, pos.z), pos.z + Math.cos(yaw) * 14); },
  };
}
