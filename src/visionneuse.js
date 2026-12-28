import './polices.js';
// Page de contrôle des modèles : tourner autour d'une peluche et jouer ses animations. singe.html?perso=riri montre Riri.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PERSOS = {
  pom: { nom: 'Pom', vue: [2, 1.9, 4.6], centre: 0.9 },
  riri: { nom: 'Riri', vue: [3.4, 2.7, 6.6], centre: 1.1 },
};
const wanted = new URLSearchParams(location.search).get('perso');
const id = Object.hasOwn(PERSOS, wanted ?? '') ? wanted : 'pom', perso = PERSOS[id];
document.title = `${perso.nom} en 3D`;
for (const [k, p] of Object.entries(PERSOS)) {
  const a = Object.assign(document.createElement('a'), { href: `?perso=${k}`, textContent: p.nom });
  if (k === id) a.setAttribute('aria-current', 'page');
  document.getElementById('persos').append(a);
}

const LABELS = { Idle: 'Repos', Run: 'Bonds', Jump: 'Saut', Fall: 'Chute', Land: 'Atterrissage', Throw: 'Lancer', Stomp: 'Écrasement assis', Pound: 'Écrasement en l\'air', Eat: 'Gloup !', Posto: 'Posto' };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaab4c4);
scene.add(new THREE.HemisphereLight(0xffffff, 0xf0e8dc, 2)); // clair aussi par en dessous, pour voir le ventre
const sun = new THREE.DirectionalLight(0xfff2e0, 1.9);
sun.position.set(3, 6, 5);
sun.castShadow = true;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ color: 0x8c97aa, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
const lamp = new THREE.DirectionalLight(0xffffff, 0.7); // suit la caméra
camera.add(lamp, lamp.target);
lamp.target.position.z = -1;
scene.add(camera);
camera.position.set(...perso.vue);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, perso.centre, 0);
controls.enableDamping = true;

const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${id}.glb`);
gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
scene.add(gltf.scene);
const mixer = new THREE.AnimationMixer(gltf.scene);
let current = null;

const bar = document.getElementById('anims');
function play(name) {
  const next = mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, name));
  if (current && current !== next) next.reset().crossFadeFrom(current, 0.15);
  current = next.play();
  for (const b of bar.children) b.setAttribute('aria-pressed', b.dataset.name === name);
}
for (const [name, label] of Object.entries(LABELS)) {
  if (!THREE.AnimationClip.findByName(gltf.animations, name)) continue;
  const b = document.createElement('button');
  b.textContent = label;
  b.dataset.name = name;
  b.onclick = () => play(name);
  bar.append(b);
}
play('Idle');

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 62 : 40; // téléphone tenu droit
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  mixer.update(Math.min(0.1, (now - last) / 1000));
  last = now;
  controls.update();
  renderer.render(scene, camera);
});

if (import.meta.env.DEV) window.__viewer = { THREE, gltf, renderer, camera, controls };
