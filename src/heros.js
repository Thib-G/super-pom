// Les héros : une fiche par peluche. Tout ce qui les distingue est ici ; les règles des pouvoirs sont dans race.js.
// Ajouter un héros : son modèle dans public/models/<id>.glb, sa fiche ci-dessous, et son kart dans karts.js (style).

// Ce que lance un héros. un : article ; depart, max : réserve (sinon ammo et ammoMax de race.js) ; rayon, tue : portée de l'explosion ; cri, rire : ce qu'il dit
// en le lançant, puis s'il touche quelqu'un ; champignon : grosse explosion. forme : objet 3D (bananas.js) ; lance, eclate : bruits (audio.js) ; eclats : couleurs et réglages de l'explosion
export const MUNITIONS = {
  banane: { nom: 'banane', pluriel: 'bananes', icone: '🍌', forme: 'banane', couleur: 0xffe14d, lance: 'throw', eclate: 'explode', mot: ['BOUM !', '#ffd426'], eclats: [[0xffe14d, 0xfff3b0], 22, 10, 0.24] },
  noisette: { nom: 'noisette', pluriel: 'noisettes', icone: '🌰', forme: 'noisette', couleur: 0xff9a4d, lance: 'nut', eclate: 'crack', mot: ['CRAC !', '#ff9a4d'], eclats: [[0x8a4a1c, 0xe0b070], 26, 11, 0.24] },
  capsule: { nom: 'capsule', pluriel: 'capsules', icone: '🪙', forme: 'capsule', couleur: 0xffd98a, lance: 'cap', eclate: 'pop', mot: ['POP !', '#ffc23d'], eclats: [[0xffc23d, 0xfff3d6], 26, 11, 0.22] },
  missile: { nom: 'missile', pluriel: 'missiles', un: 'un', sorte: 'atomique', icone: '🚀', forme: 'missile', couleur: 0xffb03d, lance: 'missile', eclate: 'atome', mot: ['KABOUM !', '#ff7a2e'], eclats: [[0xff8a1f, 0xffe14d], 30, 14, 0.28], depart: 2, max: 2, rayon: 6.4, tue: 4.6, champignon: true, cri: 'J’vais t’buter', rire: 'Whraha hahaha' },
};

// Les attaques possibles. type : coup (LB, V) ou special (RB, N) ; aide : clavier et manette ; doigt : aide au doigt ; plus : ligne d'aide en plus
export const POUVOIRS = {
  pieds: { type: 'coup', icone: '🦶', nom: 'Pieds', aide: 'gros pieds, au sol ou en l’air', doigt: 'écrase, au sol ou en l’air', plus: ['Super Gros Pied', 'après 3 sauts + écrasements : écrase même les piquants'] },
  gloup: { type: 'coup', icone: '😋', nom: 'Manger', aide: 'Gloup ! manger les monstres, mordre les karts', doigt: 'mange les monstres, mord les karts', plus: ['Limace', 'un cœur, qui protège d’un coup'] },
  biere: { type: 'coup', icone: '🍺', nom: 'Bière', aide: 'verser sa bière tout autour : ça colle les karts, et turbo si elle en touche un', doigt: 'colle les karts autour, turbo si elle touche', plus: ['Verre', '3 bières ; il se vide à vue et se remplit à chaque tour'] },
  epee: { type: 'coup', icone: '🗡️', nom: 'Épée', aide: 'grand coup d’épée devant lui et sur les côtés', doigt: 'balaie devant et sur les côtés', plus: ['Missiles', '2 au plus, visibles sur le kart ; un de plus par caisse'] },
  posto: { type: 'special', icone: '💤', nom: 'Posto', aide: 'posto : invincible, 3 fois par tour', doigt: 'invincible, 3 fois par tour' },
};

// gestes : ce que font les trois commandes d'attaque, qui sont aussi les trois boutons au doigt. Valeurs : « lancer », « derriere »
//   (lancer derrière soi) ou un pouvoir. Sans « derriere », on lance derrière soi en freinant, et « derriere » n'a pas de bouton.
//   fire : bouton du milieu, à côté de Saut ; power : bouton du haut ; drop : bouton entre les deux.
// scale, radius, height, skill : taille dans le kart, encombrement, et adresse quand l'ordinateur conduit.
// camera : recul, hauteur, point regardé. point : couleur sur la carte. vue, centre : page singe.html.
export const HEROS = {
  pom: {
    name: 'Pom', style: 'banane', scale: 0.8, radius: 1.15, height: 1.9, skill: 0.99,
    munition: 'banane', gestes: { fire: 'lancer', power: 'pieds', drop: 'derriere' },
    camera: { back: 7.2, up: 3.5, look: 1.5 }, point: '#ffd426', vue: [2, 1.9, 4.6], centre: 0.9,
  },
  riri: {
    name: 'Riri', style: 'rondin', scale: 0.78, radius: 1.45, height: 2.5, skill: 0.965,
    munition: 'noisette', gestes: { fire: 'gloup', power: 'posto', drop: 'lancer' },
    camera: { back: 8.6, up: 4.4, look: 1.9 }, point: '#c79a6b', vue: [3.4, 2.7, 6.6], centre: 1.1,
  },
  orva: {
    name: 'Orva', style: 'bouteille', scale: 0.8, radius: 1.25, height: 2.4, skill: 0.975,
    munition: 'capsule', gestes: { fire: 'lancer', power: 'biere', drop: 'derriere' },
    camera: { back: 8, up: 4.1, look: 1.8 }, point: '#ff8a2e', vue: [2.6, 2.3, 5.6], centre: 1.05,
  },
  dictateur: {
    name: 'Monservan', style: 'char', scale: 0.775, radius: 1.15, height: 1.9, skill: 0.98,
    munition: 'missile', gestes: { fire: 'lancer', power: 'epee', drop: 'derriere' },
    camera: { back: 7.8, up: 3.9, look: 1.7 }, point: '#e8553a', vue: [2, 1.9, 4.8], centre: 0.95,
  },
};
export const IDS = Object.keys(HEROS), PREMIER = IDS[0];
export const existe = (id) => typeof id === 'string' && Object.hasOwn(HEROS, id);

// Ce héros a-t-il ce pouvoir ? Toujours faux pour un monstre
export const peut = (id, pouvoir) => existe(id) && Object.values(HEROS[id].gestes).includes(pouvoir);
// La commande (fire, power, drop) qui déclenche ce geste, ou undefined
export const commande = (id, geste) => Object.keys(HEROS[id].gestes).find((c) => HEROS[id].gestes[c] === geste);
export const pouvoir = (id, type) => Object.values(HEROS[id].gestes).find((g) => POUVOIRS[g]?.type === type);

// La grille de départ : six pilotes, les joueurs aux places 3 et 4. Seul, on court contre les autres héros (quatre au plus en tout),
// qui prennent la place de monstres. À deux, les autres sont des monstres : rien de plus à charger.
export function grille(joueurs) { // joueurs : [héros de la place 3 ou null, héros de la place 4]
  const autres = joueurs.includes(null) ? IDS.filter((id) => !joueurs.includes(id)).slice(0, 3) : [];
  const g = ['epineux', 'rond', joueurs[0] ?? autres.shift() ?? 'limace', joueurs[1], 'sauteur', 'limace'];
  for (const place of [5, 1]) if (autres.length) g[place] = autres.shift();
  return g;
}
