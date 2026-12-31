// Tracés des circuits. points : [x, z, altitude] dans le sens de la course ; l'arrivée est au premier point.
// at, bridges, segments : position sur la boucle, de 0 à 1.
// gaps : crevasses à sauter (at : bord de départ, len : largeur en mètres) ; un tremplin est ajouté juste avant. ice : tronçons glissants.
// gapSide : largeur de la crevasse de chaque côté de la route [pleine, fondue]. serre : le bord se resserre avant les ponts, tunnels et crevasses, comme avec roof.
// magasin : bâtiment couvert { x0, x1, z0, z1, h } ; les caméras restent sous son plafond h. dark : false, les tunnels restent clairs.
// roof : épaisseur au-dessus des tunnels ; ils traversent alors une butte au lieu de passer sous la ville. dark : il y fait sombre.
import { hills } from './textures.js';

const bump = (x, z, cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) / r, e = 1 - d * d; return d < 1 ? h * e * e : 0; };

// Distance d'un point à une ligne brisée
export const toLine = (x, z, line) => {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
};

export const TRACES = {
  jungle: {
    name: 'Jungle', half: 7.5, margin: 5, fall: 17, water: -3.2,
    bridges: [[0.455, 0.53]], ramps: [{ at: 0.262 }, { at: 0.7, h: 2 }], pads: [{ at: 0.05, lat: 3 }, { at: 0.37, lat: -3 }, { at: 0.49, lat: 0 }, { at: 0.88, lat: 3 }], boxes: [0.1, 0.34, 0.6, 0.82],
    points: [[0, -120, 1], [50, -122, 1], [98, -108, 2], [120, -68, 5], [98, -32, 7], [92, 6, 5], [124, 40, 2], [130, 84, 1.5], [96, 112, 1.5], [52, 98, 2], [30, 58, 2.5], [-8, 36, 2.5], [-46, 52, 2.5], [-66, 92, 4], [-106, 104, 7], [-136, 72, 8], [-124, 30, 6], [-88, 4, 3], [-84, -34, 1.5], [-118, -66, 1], [-108, -106, 1], [-60, -120, 1]],
    natural: (x, z) => 1 + 13 * (hills(x, z, 70, 1) - 0.42) - bump(x, z, 12, 30, 62, 11) - bump(x, z, 30, -40, 45, 9) + bump(x, z, 175, -20, 80, 26) + bump(x, z, -180, 120, 90, 30) + bump(x, z, 60, 185, 80, 24),
  },
  foret: {
    name: 'Forêt', half: 7, margin: 5, fall: 20, water: -6,
    ramps: [{ at: 0.3, h: 2 }, { at: 0.66 }], pads: [{ at: 0.07, lat: -3 }, { at: 0.44, lat: 3 }, { at: 0.54, lat: 0 }, { at: 0.76, lat: -2.5 }], boxes: [0.1, 0.33, 0.5, 0.74],
    points: [[0, 110, 2], [-52, 112, 2], [-98, 96, 4], [-122, 56, 8], [-98, 18, 11], [-54, 14, 12], [-30, -16, 10], [-52, -52, 6], [-98, -62, 3], [-118, -98, 2], [-82, -126, 2], [-34, -116, 3], [4, -88, 6], [44, -72, 10], [86, -92, 13], [126, -72, 13], [130, -28, 9], [94, -4, 5], [48, 4, 3], [40, 40, 3], [78, 58, 3], [96, 92, 2.5], [58, 112, 2]],
    natural: (x, z) => 3 + 20 * (hills(x, z, 60, 11) - 0.45) + bump(x, z, -190, 0, 100, 34) + bump(x, z, 190, 60, 100, 28) + bump(x, z, 0, -200, 100, 30) - bump(x, z, 0, 60, 34, 12),
  },
  // Le petit ring (R9), dans son vrai sens, réduit à 0,22 et aux virages accentués.
  // Tracé et position des lieux : © contributeurs OpenStreetMap (licence ODbL).
  charleroi: {
    name: 'Pays Noir', record: 'charleroi-r9', credit: 'Tracé du ring : © contributeurs OpenStreetMap', half: 8.5, margin: 3, fall: 9, water: -2.6,
    bridges: [[0.066, 0.624]], tunnels: [[0.677, 0.716], [0.862, 0.93]],
    ramps: [{ at: 0.257, h: 1.8 }, { at: 0.446, h: 2 }, { at: 0.758, h: 1.8 }], pads: [{ at: 0.024, lat: 3 }, { at: 0.17, lat: -3 }, { at: 0.42, lat: 0 }, { at: 0.64, lat: 0 }, { at: 0.94, lat: -3 }], boxes: [0.045, 0.205, 0.395, 0.56, 0.795],
    points: [[0, -184, 0], [-36, -187, 0], [-58, -169, 1.5], [-61, -142, 4], [-83, -116, 6.5], [-84, -83, 8], [-110, -58, 8.5], [-133, -32, 8], [-130, 2, 7], [-150, 34, 8], [-171, 66, 8.5], [-161, 100, 7], [-174, 132, 7], [-160, 164, 7.5], [-128, 176, 8], [-92, 178, 9], [-56, 190, 7.5], [-22, 180, 9], [12, 188, 7.5], [38, 168, 7.5], [52, 136, 7.5], [82, 122, 5], [94, 92, 1], [104, 66, -4.5], [124, 44, -8.5], [134, 16, -8.5], [155, -5, -5.5], [158, -34, 0], [173, -60, 0.5], [168, -88, 0], [174, -112, -2], [162, -133, -6], [134, -139, -8.5], [116, -160, -8.5], [92, -182, -8.5], [62, -190, -5], [32, -184, 0]],
    river: [[-324, -1], [-272, 33], [-235, 66], [-199, 99], [-4, 145], [86, 174], [177, 220], [536, 357]],
    // La Sambre au sud, le terril des Piges à l'ouest, d'autres à l'horizon
    natural: (x, z) => {
      const cone = (cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) + 7 * (hills(x, z, 14, 4) - 0.5); return Math.max(0, h * (1 - d / r)) * (1 - 0.12 * bump(x, z, cx, cz, 9, 1)); };
      const river = toLine(x, z, TRACES.charleroi.river), bed = river < 11 ? -5.5 : river < 13.5 ? -5.5 + (river - 11) * 2.2 : 0;
      return bed + (bed < 0 ? 0 : 0.7 * (hills(x, z, 40, 6) - 0.5)) + Math.max(cone(-178, -108, 60, 46), cone(-232, -48, 44, 27), cone(-120, -238, 52, 34), cone(238, 40, 44, 32), cone(-118, 262, 50, 36));
    },
  },
  // Haute montagne autour de la Mer de Glace. Les sommets de l'horizon sont dans leur vraie direction (voir montagne.js).
  // Position des sommets : © contributeurs OpenStreetMap (licence ODbL).
  chamonix: {
    name: 'Mont-Blanc', credit: 'Position des sommets : © contributeurs OpenStreetMap', half: 7.5, margin: 3.5, fall: 15, water: -60, roof: 9.5, dust: [0xffffff, 0xd9e8f8],
    bridges: [[0.411, 0.474]], tunnels: [[0.155, 0.222], [0.672, 0.735]], gaps: [{ at: 0.0585, len: 10 }, { at: 0.262, len: 11 }, { at: 0.6045, len: 11 }], ice: [[0.15, 0.3], [0.585, 0.635]],
    ramps: [{ at: 0.836, h: 1.9 }], pads: [{ at: 0.026, lat: 0 }, { at: 0.236, lat: 0 }, { at: 0.38, lat: -3 }, { at: 0.582, lat: 0 }, { at: 0.905, lat: 3 }], boxes: [0.1, 0.34, 0.5, 0.75, 0.88],
    points: [[-120, -20, 2], [-122, 30, 2], [-128, 80, 4], [-108, 118, 7], [-66, 126, 10], [-30, 104, 12], [8, 96, 14], [48, 112, 16], [90, 122, 18], [130, 104, 20], [142, 64, 22], [124, 28, 24], [128, -14, 26], [146, -54, 27], [130, -96, 26], [92, -116, 23], [52, -100, 20], [30, -62, 17], [36, -22, 14], [14, 14, 11], [-28, 22, 8], [-52, -10, 6], [-44, -54, 4], [-64, -92, 3], [-102, -94, 2], [-120, -60, 2]],
    glacier: [[35, 260], [30, 180], [40, 105], [62, 60], [70, 0], [66, -60], [72, -108], [60, -170], [30, -260]], // la Mer de Glace, qui descend vers le nord
    natural: (x, z) => {
      const g = toLine(x, z, TRACES.chamonix.glacier), ice = Math.max(0, 1 - g / 34), base = 1 + Math.max(0, Math.min(265, x + 125)) * 0.085;
      const edge = Math.max(0, Math.max(Math.abs(x - 10) - 172, Math.abs(z) - 150)) / 45; // moraines au bord de la carte
      return base + 9 * (hills(x, z, 46, 5) - 0.45) * (1 - 0.7 * ice) - 3 * Math.min(1, ice * 1.6) - bump(x, z, 124, 12, 44, 26) + (1 - Math.min(1, ice * 2)) * Math.min(1, edge) * (4 + 16 * hills(x, z, 30, 8));
    },
  },
  // Ruines d'une abbaye de Gaume, d'après celles d'Orval : nef, rosace du transept nord, étang, caves voûtées, cloître.
  // x va vers l'est, z vers le sud ; la nef est sur l'axe z = 0. Bâtiments dans abbaye.js, aux mêmes coordonnées.
  abbaye: {
    name: 'Ruines Orva', half: 7.5, margin: 3, fall: 13, water: -3.4, roof: 9.5, dark: true,
    bridges: [[0.448, 0.486]], tunnels: [[0.516, 0.578]], gaps: [{ at: 0.357, len: 11 }],
    ramps: [{ at: 0.232, h: 1.9 }], pads: [{ at: 0.022, lat: 0 }, { at: 0.17, lat: -3 }, { at: 0.334, lat: 0 }, { at: 0.55, lat: 0 }, { at: 0.8, lat: -3 }], boxes: [0.105, 0.3, 0.495, 0.695, 0.845],
    points: [[-22, 0, 1.5], [6, 0, 1.5], [32, -1, 1.5], [50, -12, 1.6], [56, -34, 1.8], [56, -60, 2.5], [66, -92, 4.5], [98, -114, 8], [134, -110, 11], [156, -82, 12], [148, -48, 11], [126, -22, 9], [130, 10, 7], [146, 38, 5], [146, 72, 4], [132, 106, 3], [100, 124, 1.8], [64, 118, 1.6], [32, 112, 1.5], [0, 114, 1.5], [-40, 114, 1.5], [-84, 114, 1.5], [-98, 108, 1.5], [-104, 94, 1.5], [-98, 80, 1.5], [-84, 74, 1.5], [-40, 74, 1.5], [6, 74, 1.5], [20, 68.5, 1.5], [26, 55, 1.5], [20, 41.5, 1.5], [6, 36, 1.5], [-40, 36, 1.5], [-102, 36, 1.5], [-115, 31, 1.5], [-120.5, 18, 1.5], [-115, 5, 1.5], [-102, 0, 1.5], [-60, 0, 1.5]],
    stream: [[210, 40], [150, 57], [104, 66], [84, 88], [72, 120], [60, 160], [40, 230]],
    natural: (x, z) => {
      const f = Math.hypot(Math.max(0, Math.abs(x + 20) - 120), Math.max(0, Math.abs(z - 40) - 85)) / 60, far = Math.min(1, f * f); // fond de vallée plat, coteaux autour
      const pond = bump(x, z, 78, 104, 46, 8), bed = Math.max(0, 1 - toLine(x, z, TRACES.abbaye.stream) / 11);
      return 1.2 + 1.2 * (hills(x, z, 34, 9) - 0.5) + far * (5 + 24 * (hills(x, z, 60, 12) - 0.25)) + bump(x, z, 112, -66, 56, 13) - pond - 5.5 * bed * (1 - far);
    },
  },
  // Un supermarché vu par des peluches : tout y est géant. x va vers l'est, z vers le sud ; magasin dans supermarche.js, aux mêmes coordonnées.
  // Parking, primeurs, produits frais, épicerie, surgelés, caisses, tapis roulant, mezzanine, réserve, quai de livraison.
  supermarche: {
    name: 'INTER', half: 7.5, margin: 3, fall: 5, dip: 0.06, water: -60, serre: true, dark: false, gapSide: [11, 13.5], magasin: { x0: -126, x1: 142, z0: -106, z1: 80, h: 25 },
    bridges: [[0.657, 0.843]], tunnels: [[0.847, 0.881]], gaps: [{ at: 0.4645, len: 11 }], ice: [[0.43, 0.452]],
    ramps: [{ at: 0.296 }, { at: 0.574, h: 1.9 }, { at: 0.89, h: 1.8 }], pads: [{ at: 0.03, lat: 3 }, { at: 0.165, lat: -3 }, { at: 0.446, lat: 0 }, { at: 0.666, lat: 0 }, { at: 0.725, lat: 0 }, { at: 0.862, lat: 0 }], boxes: [0.14, 0.332, 0.553, 0.71, 0.874],
    points: [[33, 112, 0], [16, 112, 0], [-1, 112, 0], [-18.5, 112, 0], [-35.5, 112, 0], [-53, 112, 0], [-70, 112, 0], [-78.5, 110.5, 0], [-85.5, 105.5, 0], [-90.5, 98.5, 0], [-92, 90, 0], [-89.5, 73.5, 0], [-88, 56.5, 0], [-88.5, 40, 0], [-90.5, 23.5, 0], [-93.5, 6.5, 0], [-95.5, -10, 0], [-96, -26.5, 0], [-94.5, -43.5, 0], [-92, -60, 0], [-90.5, -67.5, 0], [-86, -74, 0], [-79.5, -78.5, 0], [-72, -80, 0], [-52.5, -83.5, 0], [-33, -80, 0], [-13.5, -76.5, 0], [6, -80, 0], [17.5, -77.5, 0], [27, -71, 0], [33.5, -61.5, 0], [36, -50, 0], [36, -30, 0], [36, -10, 0], [34.5, -3, 0], [30.5, 2.5, 0], [25, 6.5, 0], [18, 8, 0], [-1, 8, 0], [-19.5, 8, 0], [-38.5, 8, 0], [-46, 9.5, 0], [-52.5, 13.5, 0], [-56.5, 20, 0], [-58, 28.5, 0], [-56.5, 36, 0], [-52.5, 42.5, 0], [-46, 46.5, 0], [-38.5, 48, 0], [-20, 51.5, 0], [-1.5, 50, 0], [17, 46, 0], [35.5, 44.5, 0], [54, 48, 0], [65.5, 45.5, 0], [75, 39, 0], [81.5, 29.5, 0], [84, 18, 0.6], [84, -1, 3.7], [84, -19.5, 6], [84, -38.5, 6], [84, -57, 6], [85.5, -64.5, 6], [89.5, -70.5, 6], [95.5, -74.5, 6], [103, -76, 6], [110.5, -74.5, 6], [116.5, -70.5, 6], [120.5, -64.5, 6], [122, -57, 6], [122, -40.5, 6], [122, -24, 4.2], [122, -7.5, 1.4], [122, 9, 0], [122, 25.5, 0], [122, 42.5, 0], [122, 59, 0], [122, 75.5, 0], [122, 92, 0], [120.5, 99.5, 0], [116, 106, 0], [109.5, 110.5, 0], [102, 112, 0], [85, 112, 0], [67.5, 112, 0], [50.5, 112, 0]],
    natural: (x, z) => { const { x0, x1, z0, z1 } = TRACES.supermarche.magasin; return x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1 ? -0.4 : 0; }, // sous le carrelage
  },
  // Une cité dystopique d'après « 1984 », gouvernée par une peluche. Décor dans dystopie.js, aux mêmes coordonnées : x vers l'est, z vers le sud.
  // Avenue du défilé, place de l'Œil, quartiers gris, trou de mémoire, ministère des Michiles, viaduc, encre de la censure.
  dystopie: {
    name: 'Le Dictateur', half: 7.5, margin: 3, fall: 5, dip: 0.06, water: -60, serre: true, dark: false, gapSide: [12, 14.5],
    bridges: [[0.606, 0.86]], tunnels: [[0.506, 0.548]], gaps: [{ at: 0.476, len: 11 }], ice: [[0.424, 0.441]],
    ramps: [{ at: 0.203 }, { at: 0.383, h: 1.9 }, { at: 0.872 }], pads: [{ at: 0.03, lat: 3 }, { at: 0.06, lat: -3 }, { at: 0.15, lat: 0 }, { at: 0.452, lat: 0 }, { at: 0.53, lat: 0 }, { at: 0.69, lat: 0 }, { at: 0.83, lat: 0 }], boxes: [0.07, 0.258, 0.365, 0.715, 0.895],
    points: [[0, 55.5, 0], [0, 38.5, 0], [0, 21.5, 0], [0, 4.5, 0], [0, -12, 0], [0, -29, 0], [0, -46, 0], [2, -55, 0], [7, -63, 0], [15, -68, 0], [24, -70, 0], [47.5, -70, 0], [71, -70, 0], [80, -68, 0], [88, -63, 0], [93, -55, 0], [95, -46, 0], [95, -18, 0], [93, -7.5, 0], [87, 1, 0], [78.5, 7, 0], [68, 9, 0], [57.5, 11, 0], [49, 17, 0], [43, 25.5, 0], [41, 37, 0], [43, 48, 0], [49, 57, 0], [58, 63, 0], [68, 65, 0], [78.5, 67, 0], [87, 73, 0], [93, 81.5, 0], [95, 92, 0], [95, 110, 0], [95, 128, 0], [93, 137, 0], [88, 145, 0], [80, 150, 0], [71, 152, 0], [55, 152, 0], [39, 152, 0], [22.5, 152, 0], [6.5, 152, 0], [-9.5, 152, 0], [-25.5, 152, 0], [-42, 152, 0], [-58, 152, 0], [-74, 152, 0], [-84, 150, 0], [-92.5, 144.5, 0], [-98, 136, 0], [-100, 126, 0], [-100, 109.5, 0], [-100, 93.5, 1.5], [-100, 77, 4.6], [-100, 61, 7.7], [-100, 44.5, 9], [-100, 28, 9], [-100, 12, 9], [-100, -4.5, 9], [-100, -21, 9], [-100, -37, 9], [-98, -46.5, 9], [-92.5, -54.5, 9], [-84.5, -60, 9], [-75, -62, 9], [-65.5, -60, 9], [-57.5, -54.5, 9], [-52, -46.5, 9], [-50, -37, 9], [-52.5, -19.5, 8.6], [-53.5, -2, 5.7], [-51.5, 15.5, 2], [-48.5, 33, 0], [-46.5, 51, 0], [-47.5, 68.5, 0], [-50, 86, 0], [-48, 95, 0], [-43, 103, 0], [-35, 108, 0], [-26, 110, 0], [-21, 110, 0], [-13, 108.5, 0], [-6, 104, 0], [-1.5, 97, 0], [0, 89, 0], [0, 72, 0]],
    natural: () => 0,
  },
};
