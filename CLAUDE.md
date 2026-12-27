# Super Pom

Jeu 3D dont le héros est le singe en peluche de l'utilisateur, modélisé d'après photos.
Il lance des bananes qui explosent et écrase des monstres avec ses gros pieds.

Répondre en français.

## État

- **Modèle de Pom : version 7, assis**, squelette et 8 animations. Validé par l'utilisateur pour passer au jeu.
- **Jeu : étapes 1 à 4 faites** et testées dans le navigateur avec des touches simulées : bonds, saut, bananes, écrasements, vagues, trois sortes de monstres, 5 vies, fin de partie et record (localStorage `super-pom-record`).
- **Étape 5 en cours** : version mobile faite (commandes tactiles, testées avec des doigts simulés, pas encore sur un vrai téléphone). Restent : musique, manette, décor plus vivant, et le retour de l'utilisateur sur la difficulté.
- **Riri (deuxième personnage) : modèle version 5 validé, et jouable** (choix Pom ou Riri au menu, règles plus bas). Testé avec des touches simulées ; reste à recueillir l'avis de l'utilisateur sur l'équilibre.
- Gameplay ajusté à la demande de l'utilisateur : piquants rétractables et Super Gros Pied (voir « Comportement de Pom »).

Mettre cette section à jour à chaque étape terminée.

## Code du jeu (`src/`)

- `main.js` : boucle, joueur, combats, vagues (`waveMonsters`), vies, menus, caméra. Tous les réglages de sensation sont dans l'objet `T` en haut du fichier.
- `monkey.js` : `createHero(id)` charge `pom.glb` ou `riri.glb` et choisit l'animation. Le lancer est additif : il se superpose aux bonds. `hopPhase` sert à ralentir le héros au contact du sol. Réglages propres à chaque héros : `HEROES` dans `main.js`. Riri n'est chargé que si on le choisit.
- `monsters.js` : les sortes de monstres sont décrites dans `TYPES`. Rond (marche), sauteur (dès la vague 2, atteint les souches pour qu'elles ne soient pas un refuge), épineux (dès la vague 3 ; piquants sortis 2 s puis rentrés 2 s, ils frémissent avant de ressortir ; `m.spiky` = sortis), limace (`harmless`, seulement avec Riri, une par vague, ne compte pas pour finir la vague).
- L'écrasement assis protège Pom jusqu'à l'impact seulement, puis impose un repos : sans cela, le répéter rend invincible.
- `input.js` : clavier, souris et tactile. `input.axis()` donne la direction. En tactile (classe `touch` sur `body`) : joystick là où se pose le pouce gauche, caméra en glissant ailleurs ou depuis un bouton, visée des bananes plus large (`aimConeTouch`), caméra qui suit Pom (`cameraFollow`). Le mode bascule selon le dernier appui, doigt ou souris.
- `bananas.js`, `effects.js`, `arena.js`, `audio.js` (bruitages synthétisés). `visionneuse.js` : page `singe.html` (Pom), `singe.html?perso=riri` (Riri) ; personnages décrits dans `PERSOS`.
- Tests : en développement, `window.__pom` expose `step(1/60)` pour avancer le jeu pas à pas. Le panneau de prévisualisation plafonne vers 32 images/s : ne pas y mesurer les performances.

## Publication

- Dépôt : `Thib-G/super-pom` (public), jeu sur https://thib.goelff.be/super-pom/. Chaque push sur `main` publie via `.github/workflows/pages.yml` (dans les réglages du dépôt, Pages doit avoir « GitHub Actions » comme source).
- Le site est servi sous `/super-pom/` : aucun chemin absolu, passer par `import.meta.env.BASE_URL`.
- `photos/` et les rendus sont exclus par `.gitignore` : ne jamais les envoyer sur GitHub sans accord explicite.

## Contraintes

- Pas de compte Adobe : ne pas utiliser Mixamo.
- Squelette et animations : Blender, piloté par scripts Python. L'utilisateur ne doit pas avoir à manipuler Blender.
- Ne pas envoyer les photos à un service tiers sans accord explicite.
- Tous les fichiers sources restent dans ce répertoire, rien dans un dossier temporaire.
- Garder les scripts `.py` intermédiaires dans `modele/` : ne pas les supprimer ni les écraser. Archiver la version courante (`build_pom_vN.py`) avant de la modifier.

## Outils sur ce PC (Windows)

- Blender 5.1.0, absent du PATH : `C:\Program Files\Blender Foundation\Blender 5.1\blender.exe`
- Node 24
- Lancer un script Blender :

  ```powershell
  & "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python-exit-code 1 --python <script.py>
  ```

## Choix techniques

- Jeu web avec Three.js et Vite, jouable dans le navigateur : `npm run dev`, puis http://localhost:5173/ (jeu) ou http://localhost:5173/singe.html (visionneuse du modèle).
- Pom est modélisé dans Blender d'après les photos, sans IA image-vers-3D.
- Garder le modèle séparé de la logique du jeu.

## Pipeline du singe

- `photos/pom/` : originaux HEIC ; `photos/pom/jpg/` : copies réduites, lisibles par les outils.
- `modele/build_pom.py` fait tout (forme, texture, squelette, animations, export, rendus). C'est la source : ne pas retoucher `pom.blend` à la main, il est régénéré.
- Historique : chaque `patch_vN.py` transforme `build_pom_v(N-1).py` en version N. Versions 1 et 2 debout, à partir de la 3 assis. Les rendus de la version 2 sont dans `modele/rendus_v2/`.
- Sorties : `modele/pom.blend`, `modele/textures/`, `modele/rendus/`, `public/models/pom.glb`.
- Animations : Idle, Run (bond sur place, à répéter ; la hauteur du bond est dans l'animation), Jump, Fall, Land, Throw, Stomp (attaque assise, impact à 0,30 s, pieds jusqu'à 1,5 unité devant lui), Pound (attaque en l'air, plantes de pieds à l'origine). La banane part de l'os `handR`. Pom assis mesure 1,85 unité et regarde vers +Z dans Three.js.

L'usure de la fourrure (trame crème apparente) est l'identité de Pom : chaque tache est relevée sur les photos, ne pas la « réparer ». Seuls les trous du torse et la colle sous la truffe ont été omis.

Après chaque modification, regarder les rendus et les comparer aux photos avant de les montrer à l'utilisateur.

## Comportement de Pom (demandé par l'utilisateur)

- Il reste **assis**, comme sur les photos, et se déplace **par bonds sans se lever**.
- Attaque : il tend ses jambes et écrase avec ses gros pieds.
- Piquants sortis, un épineux blesse Pom dans tous ses écrasements ; rentrés, il s'écrase normalement. Les bananes marchent toujours.
- **Super Gros Pied** : gagné après 3 sauts + écrasements réussis (l'écrasement assis ne compte pas), il permet d'écraser une fois les épineux piquants sortis, puis il faut en refaire 3. Il n'est dépensé que sur des piquants sortis.
- Ses pieds ont la taille des photos ; ils ne grossissent (x 1,28) que pendant les deux écrasements, Stomp et Pound, et x 1,5 de plus en l'air ou en écrasant quand le Super Gros Pied est prêt.

## Riri, le hérisson

- Voulu par l'utilisateur : « il », **beaucoup plus grand que Pom**, se déplace aussi **par bonds**. Attaques : **« posto »**, sa place, où il est invincible ; et il **mange les monstres** (il mange des limaces).
- Règles données par l'utilisateur : **3 postos par tour** (compris comme : par vague), invincible pendant le posto ; il mange les monstres, mais les épineux seulement piquants rentrés, sinon il perd une vie ; **manger une limace lui donne un cœur** (5 au maximum).
- Choix faits sans lui, à confirmer : posto n'importe où au sol, 3 s, un deuxième appui l'arrête, ce qui le touche rebondit ; une bouchée avale jusqu'à 3 monstres ; tomber sur un monstre l'assomme sans le tuer.
- Photos dans `photos/riri/`. Source : `modele/build_riri.py`, avec les fonctions communes de `modele/outils.py` (`build_pom.py` garde sa propre copie). Historique : `build_riri_v1.py`, `build_riri_v2.py`, `build_riri_v3.py`, `patch_riri_v2.py`, `patch_riri_v3.py`, `patch_riri_v4.py`, `build_riri_v4.py`, `patch_riri_v5.py` (chaque patch part du `build` précédent). Anciens rendus : `modele/rendus_riri_v3/`, `modele/rendus_riri_v4/`. Pas de Python sur ce PC : lancer aussi les patchs avec Blender.
- Sorties : `modele/riri.blend`, `modele/textures/riri_*`, `modele/rendus_riri/`, `public/models/riri.glb` (6,5 Mo, 96 000 triangles). Il mesure environ 2,4 unités de haut et regarde vers +Z dans Three.js.
- Le pelage est fait de vraies mèches (5 600 cônes fins), pas seulement d'une texture.
- Animations : Idle, Run (bond, hauteur comprise), Jump, Fall, Land, Eat (bouchée à la frame 7, soit 0,23 s), Posto (boucle, yeux clos). Bouche ouverte et paupières sont des pièces cachées, agrandies par les os `mouth`, `lidR` et `lidL`.
- Son identité, à garder : pointe de poils au milieu du front, petit bout beige dans l'oreille gauche, étiquette à l'arrière, ventre ivoire d'une main à l'autre, qui s'arrête à l'arrière des pieds (tout le reste du dessous est en poils). Les fils sombres sous le nez et à la main droite, visibles sur les photos, ont été enlevés à la demande de l'utilisateur : ne pas les remettre.

## Étapes du jeu

1. Base : arène, caméra à la 3e personne, se déplacer par bonds et sauter.
2. Bananes : lancer en cloche, explosion, dégâts de zone, monstres projetés.
3. Gros pieds : retomber sur un monstre l'aplatit et fait rebondir le singe ; jambes tendues, il écrase devant lui (assis) ou sous lui (en l'air, avec onde de choc).
4. Monstres : 2 ou 3 types, par vagues, avec score et vies.
5. Finitions : sons, particules, tremblement de caméra, manette ou mobile.

Après l'étape 3, faire tester à l'utilisateur : lancer et écraser doivent déjà être amusants avant de continuer.
