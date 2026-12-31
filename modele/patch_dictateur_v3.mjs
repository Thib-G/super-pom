// Transforme build_dictateur_v2.py en version 3 : plus dodu (« il est trop maigre »). À lancer avec node depuis la racine.
import { readFileSync, writeFileSync } from 'node:fs';
let t = readFileSync('modele/build_dictateur_v2.py', 'utf8').replaceAll('\r\n', '\n');
const R = (a, b, n = 1) => { if (t.split(a).length !== n + 1) throw new Error(t.split(a).length - 1 + ' ' + a); t = t.replaceAll(a, () => b); };
R('(version 2 ; la 1 était sans usure)', "(version 3, plus dodue ; la 1 était sans usure, la 2 trop maigre)");
R('ell(p, (0, 0.05, 0.42), (0.43, 0.40, 0.42)), ell(p, (0, 0.03, 0.85), (0.285, 0.25, 0.33)), 0.16)', 'ell(p, (0, 0.05, 0.43), (0.515, 0.475, 0.43)), ell(p, (0, 0.03, 0.85), (0.375, 0.325, 0.37)), 0.18)');
R('(s * 0.23, 0.02, 0.98), (s * 0.46, -0.04, 0.74), 0.085, 0.085), cap(p, (s * 0.46, -0.04, 0.74), (s * 0.60, -0.24, 0.55), 0.085, 0.095), 0.05)', '(s * 0.29, 0.02, 0.98), (s * 0.54, -0.04, 0.74), 0.118, 0.115), cap(p, (s * 0.54, -0.04, 0.74), (s * 0.66, -0.24, 0.55), 0.115, 0.12), 0.05)');
R('(s * 0.625, -0.29, 0.51), (0.125, 0.135, 0.13)', '(s * 0.68, -0.29, 0.51), (0.15, 0.155, 0.15)');
R('(s * 0.21, -0.12, 0.25), (s * 0.36, -0.60, 0.20), 0.215, 0.175)', '(s * 0.25, -0.12, 0.27), (s * 0.40, -0.60, 0.235), 0.265, 0.225)');
R('(s * 0.395, -0.74, 0.225), (0.200, 0.180, 0.225)', '(s * 0.43, -0.75, 0.25), (0.245, 0.195, 0.25)');
R('TAIL[0], TAIL[1], 0.075, 0.105), cap(p, TAIL[1], TAIL[2], 0.105, 0.115)', 'TAIL[0], TAIL[1], 0.09, 0.12), cap(p, TAIL[1], TAIL[2], 0.12, 0.13)');
// Squelette
R('(_s * 0.25, 0.02, 0.97), (_s * 0.46, -0.04, 0.74)', '(_s * 0.30, 0.02, 0.97), (_s * 0.54, -0.04, 0.74)');
R('(_s * 0.46, -0.04, 0.74), (_s * 0.58, -0.21, 0.58)', '(_s * 0.54, -0.04, 0.74), (_s * 0.64, -0.21, 0.58)');
R('(_s * 0.58, -0.21, 0.58), (_s * 0.66, -0.36, 0.46)', '(_s * 0.64, -0.21, 0.58), (_s * 0.72, -0.36, 0.46)');
R('(_s * 0.21, -0.14, 0.25), (_s * 0.36, -0.58, 0.21)', '(_s * 0.25, -0.14, 0.27), (_s * 0.40, -0.58, 0.24)');
R('(_s * 0.36, -0.58, 0.21), (_s * 0.40, -0.88, 0.21)', '(_s * 0.40, -0.58, 0.24), (_s * 0.43, -0.88, 0.24)');
R('np.array([s * 0.25, 0.02, 0.97])) @ (np.array([s * 0.38, -0.31, -0.46]) / 0.673)', 'np.array([s * 0.30, 0.02, 0.97])) @ (np.array([s * 0.38, -0.31, -0.46]) / 0.673)');
// Les trous sont relevés sur le corps mince : on y ramène chaque point
R('def worn(p, n, g=None):', `def mince(p, names):
    """Ramène un point du corps dodu à sa place sur le corps mince, où les trous sont dessinés."""
    q = p * np.where(names == "torso", 1, 0)[:, None] * np.array([0.78, 0.78, 1]) + p * (names != "torso")[:, None]
    for s, n in SIDES:
        q[:, 0] -= s * (0.065 * (names == "arm" + n) + 0.035 * (names == "leg" + n))
    return q


def worn(p, n, g=None):`);
R('    snout = (part == 0) & (p[:, 1] < -0.27)\n', '    snout = (part == 0) & (p[:, 1] < -0.27)\n    m = mince(p, names)\n');
R('views(FACE, p[:, [0, 2]]', 'views(FACE, m[:, [0, 2]]');
R('views(DOS, p[:, [0, 2]]', 'views(DOS, m[:, [0, 2]]');
R('views(COTE[s], p[:, [1, 2]]', 'views(COTE[s], m[:, [1, 2]]');
R('np.minimum(d, cap(p, a, b, r, r * 0.8))', 'np.minimum(d, cap(m, a, b, r + 0.022, r * 0.8 + 0.022))');
R('r - np.linalg.norm(p - np.array(c), axis=1) + (noise(p * 40)', 'r - np.linalg.norm(m - np.array(c), axis=1) + (noise(p * 40)');
R('q = np.linalg.norm(p - np.array(c), axis=1) + (noise(p * 70)', 'q = np.linalg.norm(p * np.array([0.78, 0.78, 1]) - np.array(c), axis=1) + (noise(p * 70)');
R('for x0, back in ((0.07, False), (-0.11, True), (0.24, True))', 'for x0, back in ((0.09, False), (-0.14, True), (0.29, True))');
// Bande usée au-dessus de l'œil gauche, bien visible sur la photo de face
R('    "museau": [[(-0.24, 1.21)', '    "museau": [[(0.02, 1.595), (0.13, 1.625), (0.24, 1.615), (0.30, 1.56), (0.29, 1.50), (0.265, 1.555), (0.21, 1.59), (0.12, 1.595)],      # au-dessus de l\'œil gauche\n               [(-0.24, 1.21)');
R('Vector((-0.635, -0.33, 0.52))', 'Vector((-0.69, -0.34, 0.52))');
writeFileSync('modele/build_dictateur.py', t);
