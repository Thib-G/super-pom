// Le podium de fin de championnat, monté sur la ligne d'arrivée du circuit. Rien ici ne compte pour la course.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildMesh } from './monsters.js';
import { SKIN } from './race.js';
import { COUPES } from './championnat.js';
import { TEXTE } from './polices.js';
import { bark, panel } from './textures.js';

const PLACES = [[0, 1.7, '#ffe14d'], [2.9, 1.15, '#e4e9f0'], [-2.9, 0.75, '#e09a5c']]; // côté, hauteur, couleur du chiffre
const CONFETTI = [0xffe14d, 0xff5f8f, 0x6b7bff, 0x5fd38a, 0xffffff];

function trophy(color) {
  const metal = new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.2, envMapIntensity: 2.4, side: THREE.DoubleSide }), g = new THREE.Group();
  const add = (geo) => { const m = new THREE.Mesh(geo, metal); m.castShadow = true; g.add(m); return m; };
  add(new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.35, 0.07], [0.26, 0.12], [0.1, 0.2], [0.075, 0.34], [0.12, 0.42], [0.3, 0.52], [0.43, 0.72], [0.48, 1], [0.5, 1.06], [0.46, 1.06], [0.4, 0.74], [0.26, 0.58], [0, 0.54]].map(([x, y]) => new THREE.Vector2(x, y)), 40));
  for (const s of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.44, 0.96], [0.68, 1], [0.76, 0.8], [0.62, 0.62], [0.38, 0.62]].map(([x, y]) => new THREE.Vector3(s * x, y, 0))), 24, 0.04, 10));
  return g;
}

// trois : [{ id }] du premier au troisième ; metal : la coupe du joueur (or, argent, bronze) ou null
export function createPodium({ scene, world, heroes, trois, metal, rang, effects }) {
  const { track } = world, group = new THREE.Group(), spot = track.point(9, 0), turn = track.heading(9) , side = new THREE.Vector3(-Math.cos(turn), 0, Math.sin(turn)), out = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
  const wood = bark([120, 82, 48], [196, 150, 98], 77), wear = new THREE.MeshStandardMaterial({ ...wood, roughness: 0.9 }), own = [];
  const riders = trois.map(({ id }, i) => {
    const [x, h, color] = PLACES[i], block = new THREE.Mesh(new RoundedBoxGeometry(2.75, h + 0.6, 2.6, 4, 0.12), wear), base = spot.clone().addScaledVector(side, x);
    block.position.copy(base).y += h / 2 - 0.3; block.rotation.y = turn; block.castShadow = block.receiveShadow = true;
    const map = panel(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.font = `700 112px ${TEXTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#3b2413'; g.strokeText(i + 1, 64, 70); g.fillStyle = color; g.fillText(i + 1, 64, 70); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    sign.position.copy(base).addScaledVector(out, 1.32).y += Math.max(0.42, h * 0.5); sign.rotation.y = turn;
    own.push(block.geometry, sign.geometry, sign.material, map);
    const hero = heroes[id]?.[0], rider = hero ? hero.object : buildMesh(id, SKIN[id]);
    rider.position.copy(base).y += h; rider.rotation.set(0, turn, 0); rider.scale.setScalar(hero ? 1 : 1.35); rider.visible = true;
    group.add(block, sign, rider);
    return { hero, rider, y: rider.position.y };
  });
  let cup = null;
  if (metal) {
    cup = trophy(COUPES[metal].couleur);
    cup.position.copy(riders[rang].rider.position).addScaledVector(side, rang === 0 ? 1.0 : 1.05).addScaledVector(out, 0.75);
    group.add(cup);
  }
  scene.add(group);
  let time = 0, next = 0;
  return {
    focus: spot,
    update(dt, camera) {
      time += dt;
      riders.forEach(({ hero, rider, y }, i) => {
        if (hero) hero.update(dt, { moving: i === 0, grounded: true, vy: 0 }); // le vainqueur bondit sur place
        else { const j = i === 0 ? Math.abs(Math.sin(time * 5)) : 0; rider.position.y = y + j * 0.6; rider.scale.set(1.35 - j * 0.08, 1.35 + (j - 0.5) * 0.12, 1.35 - j * 0.08); }
      });
      if (cup) cup.rotation.y += dt * 1.4;
      if ((next -= dt) < 0) { next = 0.16; effects.burst(spot.clone().addScaledVector(side, (Math.random() - 0.5) * 10).setY(spot.y + 6.5), CONFETTI, 5, 3, 0.09, 0.4); }
      effects.update(dt);
      const a = turn + 0.3 * Math.sin(time * 0.25), far = camera.aspect < 0.8 ? 15 : 10.5, low = camera.aspect < 0.8 ? 0.2 : -0.2;
      camera.position.set(spot.x + Math.sin(a) * far, spot.y + 3.1, spot.z + Math.cos(a) * far);
      camera.position.y = Math.max(camera.position.y, track.groundAt(camera.position.x, camera.position.z) + 1);
      camera.lookAt(spot.x, spot.y + 1.6 + low, spot.z);
      return 50;
    },
    dispose() {
      for (const { rider } of riders) group.remove(rider);
      scene.remove(group);
      for (const o of own) o.dispose();
    },
  };
}
