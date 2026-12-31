# Super Pom

Jeu de course 3D, style kart, dont les héros sont les peluches de l'utilisateur, modélisées d'après photos : Pom le singe et Riri le hérisson ; Orva, un verre de bière, qui n'est pas une peluche ; et Monservan, un petit singe.
Pom lance des bananes qui explosent et écrase avec ses gros pieds ; Riri mange les monstres et fait « posto ».

Répondre en français.

## État

- **Modèle de Pom : version 7, assis**, squelette et 8 animations. Validé par l'utilisateur pour passer au jeu.
- **Jeu de course « Super Pom Kart »** (demandé le 27/12/2026, remplace l'arène à vagues ; dernière version de l'arène : commit `f112d2f`) : sept circuits (jungle, forêt, Pays Noir, Mont-Blanc, Ruines Orva, INTER, Le Dictateur ; dans le code et plus bas : `charleroi`, `chamonix`, `abbaye`, `supermarche`, `dystopie`, à ne pas renommer, les records en dépendent), 3 tours, 6 karts, classement et records. Testé avec des touches, des doigts et une manette simulés ; pas encore avec une vraie manette ni sur un vrai téléphone.
- **Circuit Charleroi : le petit ring R9**, demandé et mis en ligne le 28/12/2026 (boucle réelle réduite à 0,22, virages et relief accentués ; remplace l'ancien circuit). À faire valider par l'utilisateur, qui connaît la ville : façades évoquées de mémoire.
- **Circuit Chamonix** (demandé et mis en ligne le 28/12/2026) : crevasses à sauter, tunnels de glace, sommets du massif du Mont-Blanc à l'horizon, petit train du Montenvers. À faire valider par l'utilisateur.
- **Circuit Ruines Orva** (`abbaye` dans le code, demandé le 29/12/2026, avec la fontaine bien visible) : ruines inspirées d'Orval. En ligne depuis le 29/12/2026, avis de l'utilisateur attendu.
- **Circuit INTER** (`supermarche` dans le code, demandé le 31/12/2026 : « un supermarché "INTER" ») : en ligne depuis le 31/12/2026, avis de l'utilisateur attendu.
- **Circuit Le Dictateur** (`dystopie` dans le code, demandé le 31/12/2026 : « inspiré d'un monde dystopique comme dans 1984 ») : en ligne depuis le 31/12/2026, avis de l'utilisateur attendu. Le chef est une peluche de l'utilisateur, « le plus grand dictateur du monde », dessinée d'après `photos/dictateur/` (`chef` dans `dystopie.js`), toute du même beige, stylisée, sans usure et à l'air gentil, bouche toujours fermée, yeux à l'intérieur du masque comme Pom, à sa demande. **Ne jamais écrire son nom dans ce circuit** (le personnage jouable, lui, le porte ; ne pas dire que c'est le même) ; il dit « Whraha hahaha » et « J'vais t'buter » (textes de l'utilisateur), avec derrière lui, sur certaines images, un missile ou une explosion nucléaire de dessin animé. Nom du circuit choisi sans l'utilisateur, à confirmer ; slogans choisis sans l'utilisateur, à confirmer.
- **Replay** (demandé et mis en ligne le 28/12/2026) : « Revoir la course » sur l'écran d'arrivée. Pas encore essayé avec une vraie manette ni sur un vrai téléphone.
- **Jouer à deux en ligne** (demandé le 28/12/2026) : mis en ligne le 28/12/2026, testé entre Edge et Firefox sur ce PC. Relais coturn installé le 28/12/2026 sur le VPS de l'utilisateur ; le jeu s'en sert (essayé en forçant le relais, sur les deux ports). Essayé par l'utilisateur le 28/12/2026 : PC contre iPhone en 5G, en connexion directe, ça marche. Reste à essayer : Mac, et un vrai réseau qui bloque la connexion directe.
- **Passage au VPS** (demandé le 28/12/2026, plan approuvé, l'utilisateur veut dire oui à chaque étape et lance lui-même les commandes `sudo`) : le site répond sur https://super-pom.goelff.be. Déploiement automatique en place, ancienne adresse redirigée par une page HTML (choix de l'utilisateur).
- **Grand chantier** (plan approuvé le 28/12/2026), une étape à la fois, publiée après accord : 1. conduite (en ligne depuis le 28/12/2026, avis de l’utilisateur attendu), 2. objets à garder (en ligne depuis le 28/12/2026, avis attendu), 3. championnat (en ligne depuis le 28/12/2026, solo ; avis attendu), 4. voix enregistrées par la famille, 5. fiches de héros (`heros.js` ; faites le 29/12/2026, le jeu se comporte exactement comme avant), 6. nouvelles peluches. Photos et enregistrements viendront plus tard : gameplay d'abord.
- Autre piste : musique.
- **Orva (troisième personnage, elle)**, un verre de bière avec des yeux : demandée et ajoutée au jeu le 29/12/2026, modèle version 4. En ligne depuis le 29/12/2026 (règles plus bas).
- **Monservan (quatrième personnage, il)** : demandé le 31/12/2026, modèle version 3 (trous de la fourrure visibles, plus dodu, même taille que Pom, à la demande de l'utilisateur), jouable. Modèle validé et personnage en ligne dans le jeu depuis le 31/12/2026 ; avis de l'utilisateur sur le jeu attendu (règles plus bas).
- **Riri (deuxième personnage) : modèle version 5 validé, et jouable** (choix au menu, règles plus bas).

Mettre cette section à jour à chaque étape terminée.

## Code du jeu (`src/`)

- `main.js` : boucle, menus, caméra, affichage, records (localStorage `super-pom-course-<circuit>-<héros>`).
- `race.js` : une course (karts, attaques, monstres sur la piste, caisses, tours, classement, pilotage automatique dans `pilot`). Réglages des attaques : objet `T` ; pilotes : `RACERS` (les monstres ; les héros viennent de `heros.js`).
- `heros.js` : une fiche par héros (nom, taille, kart, caméra, munition, pouvoirs), et les tables `MUNITIONS` et `POUVOIRS`. **Jamais de test sur « pom » ou « riri » ailleurs** : dans `race.js`, `k.pieds`, `k.gloup`, `k.sieste` (posto) ; l'aide, les boutons du menu et ceux au doigt sont écrits d'après la fiche (`showHero` dans `main.js`). `grille` : seul, les autres héros prennent la place de monstres (quatre héros au plus) ; à deux, seulement des monstres. Ajouter un héros : `public/models/<id>.glb`, sa fiche, son kart dans `karts.js`. Un nouveau pouvoir se programme dans `attack` et `pilot` (`race.js`), sans changer l'ordre des `hasard()` existants.
- `karts.js` : carrosseries (`buildKart` : banane pour Pom, rondin pour Riri, bouteille pour Orva, char pour Monservan, wagonnet pour les monstres) et conduite (`drive`, réglages dans `D`).
- `track.js` : la piste. Un point se repère par `s` (mètres depuis l'arrivée) et `lat` (mètres à droite du milieu) ; `project`, `point`, `ground`. Le terrain rejoint la route tout seul.
- `traces.js` : tracés, relief, ponts, tremplins, accélérateurs et caisses de chaque circuit (positions de 0 à 1). Deux tronçons doivent rester à plus de 30 m l'un de l'autre. `tunnels` : parties couvertes ; la route y passe sous -0,8 m, en tranchée (`cutAt`), et la caméra reste sous le plafond (`tunnelAt`). `river` : l'eau suit cette ligne au lieu de couvrir toute la carte. `record` : clé des records, à changer si le tracé change.
- `monde.js` : ciel, lumière, route et décor de chaque circuit (`DECOR`). `nature.js` : plantes et rochers. `ville.js` : bâtiments de Charleroi. `textures.js` : toutes les textures, peintes par le code au chargement (aucun fichier image) ; `LOW` allège tout sur téléphone.
- `montagne.js` : tout le décor de Chamonix. Horizon : `CHAINES`, des crêtes décrites par [cap, hauteur, neige] ; caps réels d'après OpenStreetMap (mention par `credit`), mais sommets rapprochés, écartés et grandis, silhouettes faites de mémoire. `SOMMETS` : panneaux jaunes au bord de la route.
- `abbaye.js` : tout le décor de l'abbaye, évocation d'après des descriptions, pas un relevé. Bâtiments en coordonnées du monde (x vers l'est, z vers le sud, nef sur z = 0), donc à déplacer avec le tracé. La route sort sous la rosace et tourne autour de la fontaine Mathilde, qui doit rester dégagée. `wall`, `ogive`, `weather` : murs en ruine, arcs brisés, mousse. Pas de statue de la Vierge. `fontaine.js` : la fontaine Mathilde d'après les photos de l'utilisateur (bassin rond, margelle, mur en moellons, baie à grille) et la truite qui saute avec l'anneau d'or, demandée par lui le 29/12/2026 : c'est la légende ; ne jamais en faire un dessin ressemblant au logo d'Orval.
- `supermarche.js` : tout le décor d'INTER, vu à l'échelle des peluches (environ 5 fois trop grand). Coordonnées du monde, bâtiment dans `magasin` (`traces.js`). `PRODUITS` : 32 emballages dessinés sur une seule planche ; `RAYONS` : ce qu'il y a sur les étagères ; `row` pose une rangée de meubles et saute les places trop proches de la route. **Enseigne et marques inventées** : ne jamais imiter le logo ou les couleurs d'une vraie enseigne (jeu public). Le carrelage est un plan à y = 0, le terrain passe dessous. `ceiling` (`track.js`) garde les caméras sous le plafond.
- `dystopie.js` : tout le décor du Dictateur, en coordonnées du monde. `bloc` pose un immeuble (refusé s'il est à moins de 12,4 m de la route) et `dress` y accroche affiche, télécran, bannière ou slogan sur les façades qui donnent sur la piste. Œil géant et caméras tournés vers la caméra du jeu. « Ministère du Boudi », « Ministère des Michiles » et « Mais ch'te plaîît! Pitchié! » : textes de l'utilisateur, fautes voulues, ne pas les corriger. Statue de la place : l'épée en briques de l'utilisateur (plaque blanche 1 x 8, garde en deux rondelles rouges), pancarte « Mon épée! » (son texte) ; ne pas écrire la marque des briques. Slogans inventés, dans l'esprit du roman : ne pas recopier ceux du livre. Drapeaux : une banane sinistre au regard inquisiteur (`banane`, demandée par l'utilisateur), jamais un symbole de vrai régime.
- Dans `traces.js`, propres à Chamonix et à l'abbaye : `gaps` (crevasses ; tremplin ajouté tout seul ; tomber dedans fait ressortir de l'autre côté, `rescue` dans `race.js`), `ice` (tronçons glissants, adhérence `D.ice`), `roof` (tunnels sous une butte, sans tranchée ; `dark` : il y fait sombre).
- Charleroi : tracé et position des lieux d'après OpenStreetMap (mention obligatoire, affichée au menu par `credit`). **Ni Spirou ni Marsupilami** (personnages protégés, jeu public) : fresques de Pom et Riri et banane dorée à la place.
- Palais des Expositions (`expoHalls`), à gauche après la Porte des Piges, refait d'après des images Street View fournies par l'utilisateur : deux halles de béton à toit en dents de scie, « BISOUS » puis « M' CHOU » (fresque de Steve Powers, redessinée). Glissières du viaduc bleu-gris, comme en vrai.
- Replay : la course est refaite avec la même graine (`hasard.js`) et les commandes enregistrées à chaque pas (`tape` dans `main.js`). **Dans `race.js` et `monsters.js`, tout hasard qui change la course passe par `hasard()`, jamais `Math.random`** (réservé aux effets visuels), et rien n'y dépend de l'heure ni de l'image affichée. `replay.js` : caméras. Contrôle : `outils/essai_replay.js`, `ecart` doit valoir -1.
- **Partie en ligne** (choix de l'utilisateur : 2 joueurs, même personnage possible, toujours 6 karts, prénom facultatif, pause pour les deux, PeerJS public). Les deux appareils calculent la même course et n'échangent que les commandes, avec un petit retard. `reseau.js` : échange des commandes (`createSync`) et mise en relation (`connect`). `salon.js` : qui est là, prêt, pause, départ de l'autre. Écrans et boucle dans `main.js` (`showDuo`, `runDuo`). Les temps en ligne ne comptent pas dans les records.
- **Tout ce qui change la course doit donner le même résultat sur les deux appareils** : `maths.js` remplace sin, exp, atan2… de `Math` ; ne pas employer `**` dans ces calculs (`vite.config.js` empêche aussi la compilation d'en remettre). Dans `race.js`, `k.human` pour les règles, `isPlayer` et `player` seulement pour l'affichage et le son.
- Relais : coturn sur le VPS (`RELAY` et `NETWORK` dans `reseau.js` ; réglages dans `serveur/`), en UDP 3478, sinon en TLS 8443. Il ne sert que si la connexion directe est bloquée ; environ 0,35 Mbit/s par partie quand les deux joueurs y passent. Son mot de passe est public (site statique), les limites sont sur le serveur.
- Essais : `node outils/essai_maths.mjs`, `node outils/essai_reseau.mjs` (pertes et retards simulés), `outils/essai_navigateurs.js` (mêmes empreintes dans deux navigateurs). Firefox refuse les connexions directes depuis `localhost` : essayer à l'adresse réseau du PC.
- `monkey.js` : `createHero(id)` donne un nouvel exemplaire de `<id>.glb` (chargé seulement si la course en a besoin : `besoin` dans `main.js`) et choisit l'animation ; le lancer est additif.
- `monsters.js` : `TYPES` rond, sauteur, épineux (piquants sortis 2 s, rentrés 2 s ; `m.spiky`), limace (`harmless`, sur la piste seulement avec Riri). Ils traversent la piste ; ils servent aussi de pilotes adverses.
- Cartes du menu (demandées le 29/12/2026) : images `public/vignettes/<id>.webp`, une par héros et par circuit, fabriquées par `outils/vignettes.js` (cadrages en tête du fichier). À refaire quand un modèle ou un décor change ; tout nouveau héros ou circuit doit avoir la sienne.
- Plein écran (`toggleFull` dans `main.js`) : bouton des menus ou touche F ; en sortir avec Échap met la course en pause. Bouton caché si le navigateur ne le permet pas (iPhone).
- Visite (`visit`, `watchIdle` dans `main.js`) : au menu principal, 10 s sans rien toucher effacent le menu et laissent voir le survol du circuit choisi (`flyover`). Le geste qui réveille le menu n'active aucun bouton ; F garde la visite.
- Visite libre (demandée le 29/12/2026, « en kart et en volant ») : bouton du menu, `go(…, libre)`. `libre` dans `race.js` : seul, déjà parti, ni tours ni monstres, rien d'enregistré. `setVol` dans `main.js` et `visite.js` : la caméra qui vole ; commandes dans `input.fly`. `body.libre` et `body.vol` règlent l'affichage.
- Conduite façon Mario Kart (`karts.js`, réglages `D` et `T`) : dérapage à trois paliers (`sparks`), départ canon (accélérer juste après le « 2 » et garder appuyé ; avant, le moteur explose 1,5 s : `liftOff`, `T.start…` ; au doigt, garder Saut appuyé ; **c'est un secret, demandé par l'utilisateur : ne pas l'expliquer dans le jeu** ; le README peut en parler), aspiration (`draft`), figures sur un tremplin (`trick` ; Saut un peu avant de décoller ou en l'air). Équilibre à contrôler avec `outils/mesure_courses.js` : un pilote « expert » doit faire mieux que « simple », sans que « simple » finisse toujours dernier.
- Objets des caisses (`objets.js` : liste, chances selon la place, réglages `O`) : un seul à la fois, touche C, LB à la manette, bouton jaune au doigt. `wantsItem` dans `race.js` décide quand l'ordinateur s'en sert. Une caisse donne aussi 1 banane ou noisette, mais plus de posto.
- Championnat : `championnat.js` (points, coupes, sauvegarde dans localStorage `super-pom-championnat`, `super-pom-coupes`, `super-pom-dore`), `podium.js` (scène de fin), écrans dans `main.js` (`openCup`, `showCup`, `playCup`, `openPodium`). `cup` vaut null hors championnat. Kart doré (`gold`) : apparence seulement, jamais en ligne.
- Commandes (manette choisie par l'utilisateur le 29/12/2026, après deux essais façon Mario Kart avec l'accélérateur sous le pouce, refusés : **RT accélère, LT freine**, ne pas y revenir). Par **position** des boutons, noms affichés selon la marque. Manette Xbox : A ou RB saute, dérape et fait les figures, X banane ou manger, B gros pieds ou posto, Y noisette (gros pieds pour Pom), LB l'objet, stick gauche vers le bas : lancer derrière, stick droit : tourner la caméra autour du kart (affichage seulement, revient en place quand on lâche), enfoncé : regarder derrière, Vue : voler, en visite libre. Clavier : flèches, Espace saut, C attaque, V gros pieds ou manger, B banane ou noisette, N posto, X regarder derrière, F plein écran. Ni ZQSD ni souris. Tout est traduit dans `input.control`.
- Attaques lisibles (`effects.js`) : `word` (mots de bande dessinée), `puff` (fumée, flammes), `fly` (traînées), viseur dans `race.js` (`showAim`, coupé pendant le replay). Un bruit par attaque dans `audio.js`. Ce qui est transparent et près du sol a besoin d'un `renderOrder`, sinon la route le cache.
- `input.js` : clavier et tactile (accélération automatique au doigt). `manette.js` : manette (Xbox, PlayStation, Switch ; `input.poll` à chaque image, `input.onPad` pour les menus). Le dernier appareil utilisé prend la main. `bananas.js`, `effects.js`, `audio.js` (bruitages et moteur synthétisés). `visionneuse.js` : page `singe.html` (Pom), `singe.html?perso=riri` (Riri), `singe.html?perso=orva` (Orva, avec le niveau de bière), `singe.html?perso=dictateur` ; personnages décrits dans `heros.js`.
- `polices.js` : Darumadrop One pour le titre, Fredoka pour tout le reste, textures comprises (choix de l'utilisateur, qui n'aimait pas Crimson Text) ; `taille` réduit un texte peint trop large ; paquets `@fontsource`, aucun appel à Google.
- Style voulu par l'utilisateur : décor peu géométrique et texturé. Pas de cônes ni de boules nues.
- `outils/planche.js` : planche d'images d'un circuit (caméra de course ou libre), pour vérifier le décor.
- Tests : en développement, `window.__pom` expose `go()`, `step(1/60)`, `render(1/60)` et `race` ; `race.player.auto = true` fait conduire le joueur par l'ordinateur, une course complète se simule en moins d'une seconde. Le panneau de prévisualisation plafonne vers 32 images/s : ne pas y mesurer les performances.

## Publication

- Dépôt : `Thib-G/super-pom` (public), jeu sur https://super-pom.goelff.be. L'ancienne adresse, https://thib.goelff.be/super-pom/, ne contient plus que `ancienne-adresse/` : des pages qui renvoient vers la nouvelle en gardant la fin du lien (`?partie=CODE`), publiées par `.github/workflows/pages.yml` seulement quand ce dossier change (Pages doit avoir « GitHub Actions » comme source, et aucun domaine personnalisé).
- Chaque push sur `main` met à jour https://super-pom.goelff.be : `.github/workflows/vps.yml` se connecte au VPS avec une clé SSH qui ne peut lancer que `serveur/deploy.sh` (compile dans `~/dev/super-pom`, copie dans `/var/www/super-pom.goelff.be/public_html`). Mode d'emploi : `serveur/README.md`. Ne rien modifier à la main dans `~/dev/super-pom` sur le VPS : le déploiement s'arrêterait.
- Chemins relatifs seulement : aucun chemin absolu, passer par `import.meta.env.BASE_URL`.
- Partage du lien : balises `og:` dans `index.html` et image `public/partage.jpg` (1200 x 630), fabriquée par `outils/image_partage.js` dans la page de développement. Quand l'image change, augmenter le numéro `?v=` de son adresse (ici et dans `ancienne-adresse/`), sinon les messageries gardent l'ancienne. Leurs adresses sont complètes, à changer si le site déménage.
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

- Il reste **assis**, comme sur les photos, dans son kart. (Dans l'arène, il se déplaçait par bonds.)
- Attaque : il tend ses jambes et écrase avec ses gros pieds.
- Piquants sortis, un épineux blesse Pom dans tous ses écrasements ; rentrés, il s'écrase normalement. Les bananes marchent toujours.
- **Super Gros Pied** : gagné après 3 sauts + écrasements réussis (l'écrasement assis ne compte pas), il permet d'écraser une fois les épineux piquants sortis, puis il faut en refaire 3. Il n'est dépensé que sur des piquants sortis.
- Ses pieds ont la taille des photos ; ils ne grossissent (x 1,28) que pendant les deux écrasements, Stomp et Pound, et x 1,5 de plus en l'air ou en écrasant quand le Super Gros Pied est prêt.

## Riri, le hérisson

- Voulu par l'utilisateur : « il », **beaucoup plus grand que Pom**, conduit un kart plus gros. Attaques : **« posto »**, sa place, où il est invincible ; et il **mange les monstres** (il mange des limaces).
- Règles données par l'utilisateur : **3 postos par tour** (de piste), invincible pendant le posto ; il mange les monstres, mais les épineux seulement piquants rentrés, sinon il perd une vie ; **manger une limace lui donne un cœur**.
- Choix faits sans lui, à confirmer : le posto dure 3 s, le kart continue de rouler et ce qui le touche part en tête-à-queue ; une bouchée avale jusqu'à 3 monstres et mord le kart devant lui ; tomber sur un monstre l'assomme sans le tuer.
- **Noisettes** (demandées et mises en ligne le 28/12/2026, « idem que les bananes ») : 3 au départ, +1 par caisse, 6 au maximum, elles explosent comme les bananes (`bananas.js` gère les deux, `k.ammo` les compte). Touches C et B, bouton du haut à la manette, 🌰 au doigt ; en freinant, elle part derrière. Le geste (`pawThrow` dans `monkey.js`) est fait par le code, pas dans le modèle. L'ordinateur s'en sert aussi.
- Un cœur (3 au maximum, pour les deux héros) encaisse un coup à la place du tête-à-queue. Écraser ou manger donne un petit turbo.
- Photos dans `photos/riri/`. Source : `modele/build_riri.py`, avec les fonctions communes de `modele/outils.py` (`build_pom.py` garde sa propre copie). Historique : `build_riri_v1.py`, `build_riri_v2.py`, `build_riri_v3.py`, `patch_riri_v2.py`, `patch_riri_v3.py`, `patch_riri_v4.py`, `build_riri_v4.py`, `patch_riri_v5.py` (chaque patch part du `build` précédent). Anciens rendus : `modele/rendus_riri_v3/`, `modele/rendus_riri_v4/`. Pas de Python sur ce PC : lancer aussi les patchs avec Blender.
- Sorties : `modele/riri.blend`, `modele/textures/riri_*`, `modele/rendus_riri/`, `public/models/riri.glb` (6,5 Mo, 96 000 triangles). Il mesure environ 2,4 unités de haut et regarde vers +Z dans Three.js.
- Le pelage est fait de vraies mèches (5 600 cônes fins), pas seulement d'une texture.
- Animations : Idle, Run (bond, hauteur comprise), Jump, Fall, Land, Eat (bouchée à la frame 7, soit 0,23 s), Posto (boucle, yeux clos). Bouche ouverte et paupières sont des pièces cachées, agrandies par les os `mouth`, `lidR` et `lidL`.
- Son identité, à garder : pointe de poils au milieu du front, petit bout beige dans l'oreille gauche, étiquette à l'arrière, ventre ivoire d'une main à l'autre, qui s'arrête à l'arrière des pieds (tout le reste du dessous est en poils). Les fils sombres sous le nez et à la main droite, visibles sur les photos, ont été enlevés à la demande de l'utilisateur : ne pas les remettre.

## Orva, le verre de bière

- Voulu par l'utilisateur : « elle », un verre avec des yeux, kart en bouteille couchée ; elle lance sa **capsule** (mêmes règles que la banane) et **verse sa bière tout autour d'elle, 3 fois par tour** : les karts touchés collent, et elle reçoit un turbo. **Le niveau dans le verre montre ce qui reste.**
- **Étiquette inventée « ORVA »** (choix de l'utilisateur) : jamais le nom ni le logo d'Orval (poisson à l'anneau), le jeu est public. Le reste suit sa photo, à sa demande (29/12/2026) : bouteille brun très foncé en quille, losange mauve à liseré blanc et lettres dorées avec un épi d'orge (`orvaLabel` dans `karts.js`), capsule argentée ; sur le verre, nom bleu nuit, pied à deux anneaux de métal, filet sombre au bord.
- Choix faits sans lui, à confirmer : portée 6 m, collé 1,5 s, turbo seulement si elle touche au moins un kart, monstres assommés, posto et kart qui vient d'être touché protégés. Réglages : `T.biere…` dans `race.js`, `splash`.
- Source : `modele/build_orva.py`. Historique : `build_orva_v1.py`, `patch_orva_v2.py`, `build_orva_v2.py`, `patch_orva_v3.py`, `build_orva_v3.py`, `patch_orva_v4.py`. Sorties : `modele/orva.blend`, `modele/textures/orva_*`, `modele/rendus_orva/`, `public/models/orva.glb` (3 Mo).
- Niveau : os `beer` (réduit en hauteur, et au rayon du verre en largeur) et `foam` (descend) ; `createVerre` dans `monkey.js`, dont la table `VERRE` reprend le profil du verre. Si le profil change dans Blender, la changer aussi. Les coulures sont une pièce à part, qui reste au bord.
- Animations : Idle, Run, Jump, Fall, Land, Throw, Pour (un tour penchée ; la bière gicle à 0,2 s).

## Monservan, le petit singe (`dictateur` dans le code, à ne pas renommer)

- Voulu par l'utilisateur (31/12/2026), d'après dix photos (`photos/dictateur/`). « Ses attaques sont un coup de son épée et un lancement de missile atomique ». Il s'appelle **Monservan** comme personnage ; le circuit Le Dictateur, lui, ne change pas : ni son nom, ni ses trous sur les affiches. Même taille que Pom (`scale` dans `heros.js`). Bouche cousue toujours fermée, air gentil, yeux dans le masque.
- **« Il faut qu'on voie ses trous »** : chaque zone usée, trame crème, couture et accroc est relevé sur les photos (`FACE`, `DOS`, `COTE`, `ACCROCS`, `TOUFFES` dans `build_dictateur.py`), ne pas les « réparer ».
- **Épée** (pouvoir `epee`, `slash` dans `race.js`, réglages `T.epee…`) : celle de la statue, en briques, garde en rondelles rouges translucides ; ne pas écrire la marque. Balaie devant lui et sur les côtés, sans réserve.
- **Missile** (munition `missile` dans `heros.js`, avec ses propres `depart`, `max`, `rayon`, `tue`) : part du flanc du kart (`kart.missiles`, on voit ceux qui restent), champignon de dessin animé (`effects.champignon`). Il dit « J'vais t'buter » en tirant et « Whraha hahaha » s'il touche.
- Choix faits sans l'utilisateur, à confirmer : petit char vert avec le drapeau à la banane, 2 missiles au plus, portée 4,8 m pour l'épée et 6,4 m pour l'explosion, piquants sortis repoussés sans le blesser.
- Source : `modele/build_dictateur.py` ; versions passées : `build_dictateur_v1.py` (sans usure), `build_dictateur_v2.py` (trop maigre) ; `patch_dictateur_v3.mjs` (node) fait la 3. Les trous sont dessinés sur le corps mince, `mince` y ramène chaque point. Sorties : `modele/dictateur.blend`, `modele/textures/dictateur_*`, `modele/rendus_dictateur/`, `public/models/dictateur.glb` (4,3 Mo). Os `epee` : agrandi pendant le coup.
- Animations : Idle, Run, Jump, Fall, Land, Throw, Epee.
