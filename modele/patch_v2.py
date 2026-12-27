"""Étape intermédiaire : passe build_pom_v1.py en version 2 et écrit build_pom.py.
Exécuté une fois (blender --background --python modele/patch_v2.py) ; gardé pour l'historique."""
import os

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v1.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


# Oreilles : plus fines, plus en arrière, moins « casque »
sub('ell(p, (-0.47, 0.03, 1.76), (0.07, 0.15, 0.20)), ell(p, (0.47, 0.03, 1.76), (0.07, 0.15, 0.20))',
    'ell(p, (-0.475, 0.06, 1.75), (0.075, 0.075, 0.18)), ell(p, (0.475, 0.06, 1.75), (0.075, 0.075, 0.18))')
sub('g["head"] = smin(smin(skull, cheeks, 0.07), ears, 0.025)', 'g["head"] = smin(smin(skull, cheeks, 0.07), ears, 0.035)')
sub('''    ear = head & (g["ears"] < 0.012) & (np.abs(p[:, 0]) > 0.455)
    pink[ear] = fine[ear][:, 1] < 0.03
    put(ear, 0.03 - q[ear][:, 1] + 0.04 * np.sin(q[ear][:, 2] * 40))
''', '''    # Oreilles : devant rose, dos et tranche usés jusqu'à la trame
    ear = head & (g["ears"] < 0.022) & (np.abs(p[:, 0]) > 0.44)
    pink[ear] = fine[ear][:, 1] < 0.055
    bare[ear] = np.maximum(0.03 - q[ear][:, 1], 0.455 - np.abs(q[ear][:, 0]))
''')
# Joues : anneau de trame autour d'un îlot rose (photo 120317), bande épaisse sous la bouche
sub('''    [(455, 895), (500, 875), (560, 873), (590, 890), (580, 925), (545, 938), (505, 932), (497, 965), (530, 1003), (575, 1008),
     (600, 985), (612, 985), (615, 1012), (690, 1000), (735, 960), (738, 922), (753, 918), (750, 970), (705, 1030), (610, 1050), (520, 1030), (465, 975), (448, 930)],
)]''', ''')]
CHEEK_R = FACE([(446, 905), (500, 873), (560, 871), (596, 890), (604, 990), (604, 1056), (520, 1040), (462, 985)])
CHEEK_R_FUR = FACE([(503, 938), (545, 932), (582, 950), (586, 990), (565, 1006), (525, 1002), (500, 970)])
CHEEK_L = FACE([(618, 1000), (660, 1000), (706, 965), (733, 918), (758, 912), (758, 975), (710, 1040), (618, 1060)])''')
sub('put(front, region_sd(xz[front], BARE_HEAD_FRONT))', '''put(front, region_sd(xz[front], BARE_HEAD_FRONT))
        put(front, np.maximum(poly_sd(xz[front], CHEEK_R), -poly_sd(xz[front], CHEEK_R_FUR)))
        put(front, poly_sd(xz[front], CHEEK_L))
        bare[front] = np.maximum(bare[front], q[front][:, 1] + 0.10)''')
# Limites avant/arrière : les taches s'arrêtent dans la fourrure au lieu d'être coupées net
sub('bare[back] = np.maximum(bare[back], -region_sd(xz[back], FUR_HEAD_BACK))',
    'bare[back] = np.maximum(np.maximum(bare[back], -region_sd(xz[back], FUR_HEAD_BACK)), 0.14 - q[back][:, 1])')
sub('bare[tb] = np.maximum(bare[tb], -region_sd(xz[tb], FUR_BACK))',
    'bare[tb] = np.maximum(np.maximum(bare[tb], -region_sd(xz[tb], FUR_BACK)), 0.12 - q[tb][:, 1])')
sub('put(tf, region_sd(xz[tf], BARE_BELLY))', 'put(tf, np.maximum(region_sd(xz[tf], BARE_BELLY), q[tf][:, 1] + 0.07))')
sub('''pink |= front & (g["muzzle"] < g["torso"]) & (p[:, 2] < 1.50) & (p[:, 1] < -0.16) & (np.abs(p[:, 0]) < 0.36)''',
    '''pink |= front & (g["muzzle"] < 0.018) & (fine[:, 1] < -0.17)''')
sub('BARE_SIDE = [[(-0.12, 1.24), (0.12, 1.26), (0.10, 1.05), (0.02, 0.98), (-0.05, 0.86), (-0.13, 0.90), (-0.07, 1.02)]]',
    'BARE_SIDE = [[(-0.05, 1.22), (0.07, 1.22), (0.07, 1.05), (0.03, 0.98), (-0.03, 0.88), (-0.09, 0.92), (-0.03, 1.02)]]')
# Couleur et poil : brun chocolat, mèches plus fines, moins de tourbillons
sub('BROWN, PINK, CREAM = np.array([124, 66, 36]) / 255, np.array([206, 150, 130]) / 255, np.array([229, 218, 189]) / 255',
    'BROWN, PINK, CREAM = np.array([108, 60, 38]) / 255, np.array([203, 151, 135]) / 255, np.array([230, 220, 194]) / 255')
sub('np.array([105, 105, 20])', 'np.array([120, 120, 42])')
sub('= (20, 105, 105)', '= (42, 120, 120)')
sub('= (95, 26, 95)', '= (115, 48, 115)')
sub('= (105, 34, 34)', '= (120, 52, 52)')
sub('for o in (3, 33, 63)], 1) * 0.07', 'for o in (3, 33, 63)], 1) * 0.035')
sub('np.where(stretch > 50, 24, 9)', 'np.where(stretch > 100, 40, 18)')
sub('np.where(pink, 0.34, 0.85)', 'np.where(pink, 0.26, 0.62)')
# Un rendu du lancer vu du côté du bras qui lance
sub('        shot(f"anim_{name.lower()}_{frame}", 40)', '        shot(f"anim_{name.lower()}_{frame}", -40 if name == "Throw" else 40)')

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
