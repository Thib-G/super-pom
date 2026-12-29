// Tracés des circuits. points : [x, z, altitude] dans le sens de la course ; l'arrivée est au premier point.
// at, bridges, segments : position sur la boucle, de 0 à 1.
// gaps : crevasses à sauter (at : bord de départ, len : largeur en mètres) ; un tremplin est ajouté juste avant. ice : tronçons glissants.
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
};
