// Un héros : charge le modèle et choisit l'animation selon ce que fait le joueur.
// Origine au sol, regarde vers +Z. Pom : 1,85 de haut ; Riri : 2,4. Os attendus : handR ; footL et footR si ses pieds grossissent.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const ONCE = ['Jump', 'Land', 'Pound', 'Stomp', 'Eat'];
const SPEED = { Run: 1.15, Land: 1.3, Eat: 1.3 };
const THROW_SPEED = 1.3;
const SUPER_FOOT = 1.5; // Super Gros Pied : taille des pieds en l'air et pendant l'écrasement
const THROW_BONES = /^(chest|head|armR|armL|forearmR|forearmL)\./;

// Riri n'a pas de lancer dans son modèle : la patte droite s'arme en arrière, puis part en avant (temps multipliés par THROW_SPEED)
function pawThrow() {
  const times = [0, 0.1, 0.19, 0.3, 0.55], x = new THREE.Vector3(1, 0, 0);
  const turn = (name, angles) => new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, angles.flatMap((a) => new THREE.Quaternion().setFromAxisAngle(x, a).toArray()));
  return new THREE.AnimationClip('Throw', 0.55, [
    turn('handR', [0, -1.7, -0.7, 0.3, 0]), turn('body', [0, -0.13, 0.1, 0.12, 0]),
    new THREE.VectorKeyframeTrack('handR.position', times, [0, 0, 0, -0.12, 0.55, -0.2, -0.05, 0.5, 0.3, 0.1, 0.05, 0.25, 0, 0, 0]),
  ], THREE.AdditiveAnimationBlendMode);
}

const models = {};
async function load(id) {
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${id}.glb`);
  for (const clip of gltf.animations) if (clip.name === 'Throw') {
    // Le lancer s'ajoute par-dessus les autres animations : Pom peut lancer en plein bond
    clip.tracks = clip.tracks.filter((t) => THROW_BONES.test(t.name) && t.name.endsWith('.quaternion'));
    THREE.AnimationUtils.makeClipAdditive(clip);
  }
  return gltf;
}

// Chaque appel donne un nouvel exemplaire, avec ses propres os : deux joueurs peuvent prendre le même personnage
export async function createHero(id) {
  const gltf = await (models[id] ??= load(id).catch((e) => { delete models[id]; throw e; }));
  const object = clone(gltf.scene);
  object.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false; // la boîte englobante ne suit pas les os
    }
  });
  const mixer = new THREE.AnimationMixer(object), actions = {};
  for (const clip of gltf.animations) {
    const a = actions[clip.name] = mixer.clipAction(clip);
    if (ONCE.includes(clip.name) || clip.name === 'Throw') a.setLoop(THREE.LoopOnce);
    a.clampWhenFinished = ONCE.includes(clip.name);
    a.timeScale = SPEED[clip.name] ?? 1;
  }
  actions.Throw ??= mixer.clipAction(pawThrow()).setLoop(THREE.LoopOnce);
  actions.Throw.timeScale = THROW_SPEED;

  const feet = ['footL', 'footR'].map((n) => object.getObjectByName(n)).filter(Boolean).map((bone) => ({ bone, base: bone.scale.clone() }));
  let current = 'Idle', landing = 0, footSize = 1;
  actions.Idle.play();

  function play(name, fade = 0.1, restart = false) {
    if (name === current && !restart) return;
    const next = actions[name];
    if (!next) return; // ce modèle n'a pas cette animation
    if (name !== current) actions[current].fadeOut(fade);
    next.reset().play();
    if (name !== current) next.fadeIn(fade);
    current = name;
  }
  const hopPhase = () => (current === 'Run' ? actions.Run.time / actions.Run.getClip().duration : -1);

  return {
    object,
    hand: object.getObjectByName('handR'),
    // Avancement du bond en cours (0 à 1), ou -1 s'il ne se déplace pas
    get hopPhase() { return hopPhase(); },
    get animation() { return current; },
    toss() { actions.Throw.reset().play(); },
    jump() { play('Jump', 0.05, true); },
    land() { landing = 0.2; },
    // Repart exactement du même état : le replay en dépend, car le projectile part de la main
    reset() { mixer.stopAllAction(); mixer.time = 0; for (const f of feet) f.base.copy(f.bone.scale); landing = 0; footSize = 1; current = 'Idle'; actions.Idle.reset().play(); },
    update(dt, { moving, grounded, vy, pounding, stomping, superFoot, eating, posto }) {
      landing -= dt;
      if (posto) play('Posto', 0.12);
      else if (eating) play('Eat', 0.04);
      else if (pounding) play('Pound', 0.05);
      else if (stomping) play('Stomp', 0.05);
      else if (!grounded) play(vy > 0 ? 'Jump' : 'Fall', 0.12);
      else if (moving) play('Run', 0.06);
      else if (hopPhase() > 0.1 && hopPhase() < 0.88) { /* il termine son bond avant de s'arrêter */ }
      else if (landing > 0) play('Land', 0.04);
      else if (current !== 'Land' || actions.Land.paused) play('Idle', 0.12);
      // Agrandit les pieds par-dessus l'animation, qui ne réécrit l'échelle que lorsqu'elle change
      for (const f of feet) f.bone.scale.copy(f.base);
      mixer.update(dt);
      footSize += ((superFoot && (!grounded || stomping) ? SUPER_FOOT : 1) - footSize) * (1 - Math.exp(-18 * dt));
      for (const f of feet) { f.base.copy(f.bone.scale); f.bone.scale.multiplyScalar(footSize); }
    },
  };
}
