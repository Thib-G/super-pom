// Pom : charge le modèle et choisit l'animation selon ce que fait le joueur.
// Origine au sol sous ses fesses, regarde vers +Z, 1,85 de haut.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ONCE = ['Jump', 'Land', 'Pound', 'Stomp'];
const SPEED = { Run: 1.15, Land: 1.3 };
const THROW_SPEED = 1.3;
const THROW_BONES = /^(chest|head|armR|armL|forearmR|forearmL)\./;

export async function createMonkey(url = `${import.meta.env.BASE_URL}models/pom.glb`) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const object = gltf.scene;
  object.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false; // la boîte englobante ne suit pas les os
    }
  });
  const mixer = new THREE.AnimationMixer(object), actions = {};
  for (const clip of gltf.animations) {
    if (clip.name === 'Throw') {
      // Le lancer s'ajoute par-dessus les autres animations : Pom peut lancer en plein bond
      clip.tracks = clip.tracks.filter((t) => THROW_BONES.test(t.name) && t.name.endsWith('.quaternion'));
      THREE.AnimationUtils.makeClipAdditive(clip);
    }
    const a = actions[clip.name] = mixer.clipAction(clip);
    if (ONCE.includes(clip.name) || clip.name === 'Throw') a.setLoop(THREE.LoopOnce);
    a.clampWhenFinished = ONCE.includes(clip.name);
    a.timeScale = SPEED[clip.name] ?? 1;
  }
  actions.Throw.timeScale = THROW_SPEED;

  let current = 'Idle', landing = 0;
  actions.Idle.play();

  function play(name, fade = 0.1, restart = false) {
    if (name === current && !restart) return;
    const next = actions[name];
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
    throwBanana() { actions.Throw.reset().play(); },
    jump() { play('Jump', 0.05, true); },
    land() { landing = 0.2; },
    update(dt, { moving, grounded, vy, pounding, stomping }) {
      landing -= dt;
      if (pounding) play('Pound', 0.05);
      else if (stomping) play('Stomp', 0.05);
      else if (!grounded) play(vy > 0 ? 'Jump' : 'Fall', 0.12);
      else if (moving) play('Run', 0.06);
      else if (hopPhase() > 0.1 && hopPhase() < 0.88) { /* il termine son bond avant de s'arrêter */ }
      else if (landing > 0) play('Land', 0.04);
      else if (current !== 'Land' || actions.Land.paused) play('Idle', 0.12);
      mixer.update(dt);
    },
  };
}
