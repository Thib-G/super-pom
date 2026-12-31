import './polices.js';
// Page de contrôle des modèles : tourner autour d'une peluche et jouer ses animations. singe.html?perso=riri montre Riri, ?perso=orva Orva, ?perso=dictateur Monservan.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HEROS, PREMIER } from './heros.js';
import { createVerre } from './monkey.js';

// Monservan se montre ici avant d'entrer dans le jeu : sa fiche n'est pas encore dans heros.js
const PERSOS = { ...HEROS, dictateur: { name: 'Monservan', vue: [2, 1.9, 4.8], centre: 0.95 } };
const wanted = new URLSearchParams(location.search).get('perso');
const id = wanted && Object.hasOwn(PERSOS, wanted) ? wanted : PREMIER, perso = PERSOS[id];
document.title = `${perso.name} en 3D`;
for (const [k, p] of Object.entries(PERSOS)) {
  const a = Object.assign(document.createElement('a'), { href: `?perso=${k}`, textContent: p.name });
  if (k === id) a.setAttribute('aria-current', 'page');
  document.getElementById('persos').append(a);
}

const LABELS = { Idle: 'Repos', Run: 'Bonds', Jump: 'Saut', Fall: 'Chute', Land: 'Atterrissage', Throw: 'Lancer', Stomp: 'Écrasement assis', Pound: 'Écrasement en l\'air', Eat: 'Gloup !', Posto: 'Posto', Pour: 'Verser', Epee: 'Coup d’épée' };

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

// Orva : un bouton par bière qui reste, pour voir le verre se vider et se remplir
const verre = createVerre(gltf.scene);
let fill = 1;
if (verre) {
  const levels = [3, 2, 1, 0].map((n) => {
    const b = document.createElement('button');
    b.textContent = n ? '🍺'.repeat(n) : 'Vide';
    b.setAttribute('aria-label', n ? `Il reste ${n} bière${n > 1 ? 's' : ''}` : 'Verre vide');
    b.onclick = () => { fill = n / 3; for (const o of levels) o.setAttribute('aria-pressed', o === b); };
    b.setAttribute('aria-pressed', n === 3);
    return b;
  });
  const row = document.createElement('div');
  row.id = 'niveau'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Niveau de bière'); row.append(...levels);
  bar.after(row);
}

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
  const dt = Math.min(0.1, (now - last) / 1000);
  mixer.update(dt);
  verre?.update(dt, fill);
  last = now;
  controls.update();
  renderer.render(scene, camera);
});

if (import.meta.env.DEV) window.__viewer = { THREE, gltf, renderer, camera, controls };
