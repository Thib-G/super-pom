# Super Pom Kart

Un jeu de kart en 3D dont les héros sont deux vraies peluches : Pom le singe et Riri le hérisson.

**Jouer : https://super-pom.goelff.be/** (gratuit, dans le navigateur, sur ordinateur ou téléphone)

## Règles du jeu

**Le but :** finir premier après 3 tours, contre 5 autres karts. Quatre circuits : jungle, forêt, Charleroi (le petit ring R9) et Chamonix, avec sa glace et ses crevasses. Le meilleur temps est gardé pour chaque circuit et chaque personnage, et on peut revoir la course à l'arrivée. Au menu, sans rien toucher pendant 10 secondes, on visite le circuit choisi.

**Seul ou à deux :** en ligne, l'un crée une partie et envoie le code de 5 lettres ou le lien à l'autre. L'ordinateur conduit les 4 karts restants. Ces temps-là ne comptent pas dans les records.

### Championnat

Les quatre circuits à la suite, en solo. À chaque arrivée, les six karts marquent 15, 12, 10, 8, 7 ou 6 points ; à égalité, le mieux placé de la dernière course passe devant. Les trois premiers montent sur le podium et gagnent une coupe d'or, d'argent ou de bronze, affichée au menu à côté du personnage. La coupe d'or débloque un kart doré : il ne va pas plus vite.

On peut s'arrêter entre deux courses et reprendre plus tard, sur le même appareil. Une course quittée en route est à refaire.

### Sur la piste

- **Déraper :** garder le saut enfoncé en tournant, puis relâcher. Un arc sous le kart et la couleur des étincelles montrent la charge : bleu, orange, violet. Plus elle est haute, plus le turbo dure.
- **Départ canon :** se mettre à accélérer juste après l'apparition du « 2 », et garder appuyé. Un peu plus tard, le turbo est plus petit ; avant le « 2 », le moteur explose et on perd une seconde et demie. Au doigt, c'est le bouton Saut qu'il faut garder appuyé.
- **Aspiration :** rester juste derrière un kart pendant un peu plus d'une seconde donne un petit turbo.
- **Figures :** appuyer sur saut au bout d'un tremplin ou juste après ; le turbo vient à l'atterrissage.
- **Viseur jaune :** il montre ce que la banane ou la noisette va toucher. Rouge, c'est le kart que poursuit ton abeille.
- **Caisses :** une banane ou une noisette, et un objet que l'on garde pour s'en servir au bon moment. On n'en porte qu'un ; les derniers reçoivent les plus forts.
- **Cœurs :** on part avec 1, et on en garde 3 au plus. Un cœur encaisse un coup ; sans cœur, c'est le tête-à-queue.
- **Accélérateurs** au sol : un turbo. **Hors de la route :** on ralentit. **Crevasses :** il faut les sauter ; si on tombe, on ressort de l'autre côté, presque arrêté.
- **Monstres :** les toucher fait mal, sauf en plein turbo ; seules les limaces, présentes avec Riri, sont inoffensives. Les épineux sortent leurs piquants 2 secondes, puis les rentrent 2 secondes : piquants sortis, même le turbo ne protège pas.

### Pom

- **Bananes :** 3 au départ, 6 au plus. Elles explosent, et peuvent se poser derrière soi.
- **Gros pieds :** il écrase ce qui est devant lui, ou tout autour s'il attaque en l'air. Écraser donne un petit turbo.
- **Super Gros Pied :** après 3 sauts + écrasements réussis, il peut écraser une fois un épineux aux piquants sortis. Sinon, c'est lui qui se pique.

### Riri

- **Gloup ! :** il mange jusqu'à 3 monstres d'un coup et mord les karts, ce qui donne un petit turbo. Manger une limace lui donne un cœur. Les épineux ne se mangent que piquants rentrés.
- **Posto :** sa place, où il est invincible pendant 3 secondes. Les monstres qu'il touche sont éjectés et les karts partent en tête-à-queue. Il en a 3, rendus à chaque tour.
- **Noisettes :** comme les bananes de Pom, 3 au départ et 6 au plus.

### Objets

| Objet | Effet |
|---|---|
| 🌶️ Piment | un gros turbo |
| ❤️ Cœur | protège d'un coup |
| 🍯 Miel | une flaque derrière soi, qui ralentit et fait glisser |
| 🐝 Abeille | poursuit le kart juste devant ; un cœur, le posto ou la grosse voix en protègent |
| 📢 Grosse voix | repousse les karts et les monstres proches, chasse les abeilles, les projectiles et le miel |
| ⛈️ Orage | ralentit tous ceux qui sont devant ; seulement pour les derniers |

### Commandes

Sur manette, les boutons sont aux mêmes places que dans Mario Kart 8 Deluxe, quelle que soit la marque. Les attaques sont sur les gâchettes et les boutons de derrière, pour ne jamais lâcher l'accélérateur.

| | Clavier | Xbox | Switch | PlayStation | Téléphone |
|---|---|---|---|---|---|
| Tourner | ← → | stick | stick | stick | pouce gauche |
| Accélérer | ↑ | B | A | Rond | automatique |
| Freiner, reculer | ↓ | A | B | Croix | pouce vers le bas |
| Sauter, déraper, figure | Espace | RT | ZR | R2 | Saut |
| Attaque : l'objet, sinon une banane ou une noisette | C | LT | ZL | L2 | bouton « ? » pour l'objet, 🍌 ou 🌰 |
| Banane ou noisette, en gardant l'objet | B | X | Y | Carré | 🍌 ou 🌰 |
| Gros pieds (Pom), manger (Riri) | V | LB | L | L1 | Pieds ou 😋 |
| Posto (Riri) | N | RB | R | R1 | Posto |
| Regarder derrière | X | Y | X | Triangle | |
| Pause | Échap | Menu | + | Options | bouton pause |
| Plein écran | F | | | | |

Pour lancer derrière soi : stick vers le bas, ou en freinant.

## Où sont les circuits ?

Nulle part sous forme de fichiers 3D ou d'images : le jeu les fabrique au chargement. Un circuit est une liste de points avec quelques réglages (relief, ponts, tremplins, tunnels), et le code en tire la route, le terrain, les arbres, les bâtiments et les montagnes. Même les textures (herbe, écorce, glace) sont peintes par le code.

Les quatre circuits et tout le code du jeu tiennent ainsi dans environ 72 Ko compressés. Les deux peluches pèsent presque tout le reste : environ 10 Mo de modèles, car chaque tache et chaque mèche ont été refaites dans Blender d'après des photos.

| Fichier | Contenu |
|---|---|
| `src/traces.js` | le tracé et les réglages de chaque circuit |
| `src/track.js` | la route et le terrain |
| `src/monde.js`, `nature.js`, `ville.js`, `montagne.js` | les décors |
| `src/textures.js` | les textures |
| `src/race.js` | les règles de la course |
| `modele/build_pom.py`, `modele/build_riri.py` | les peluches |

## Lancer le jeu chez soi

`npm install`, puis `npm run dev`. L'installation du serveur est décrite dans `serveur/README.md`.

Tracé du ring de Charleroi et position des sommets : © contributeurs OpenStreetMap.
