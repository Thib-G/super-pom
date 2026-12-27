"""Étape intermédiaire : passe build_pom_v2.py en version 3 (Pom assis) et écrit build_pom.py.
Gardé pour l'historique."""
import os
import re

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v2.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


sub("Unité : Pom mesure ~2,3.", "Pom est assis et mesure ~1,85.")
sub("CELL = 0.02   # finesse du maillage", """CELL = 0.02   # finesse du maillage
# Le haut du corps est décrit dans un repère « debout » ; assis, il descend de SIT.
# Les jambes, elles, sont décrites directement en position assise.
SIT = 0.44
UP = np.array([0, 0, SIT])""")

# --- forme : jambes vers l'avant, plantes de pieds face à nous
sub("    g = {}\n    skull", "    legs, p = p, p + UP\n    g = {}\n    skull")
sub("""        leg = cap(p, (s * 0.25, 0.02, 0.70), (s * 0.28, 0.0, 0.30), 0.22, 0.20)
        foot = ell(p, (s * 0.30, -0.17, 0.205), (0.265, 0.42, 0.205))
""", """        leg = cap(legs, (s * 0.24, -0.06, 0.25), (s * 0.34, -0.52, 0.245), 0.23, 0.20)
        foot = ell(legs, (s * 0.36, -0.66, 0.285), (0.285, 0.25, 0.285))
""")
sub('0.085, 0.085, 1.3)', '0.085, 0.085, 1.6)')
sub('0.09, 0.115, 1.3)', '0.09, 0.115, 1.5)')
sub("lo = np.array([-1.2, -0.72, -0.08])", "lo = np.array([-1.2, -1.04, -0.10])")
sub("np.array([1.2, 1.12, 2.42])", "np.array([1.2, 1.12, 1.98])")

# --- taches des jambes : plantes de pieds relevées sur la photo 120256
sub("BARE_THIGH = [[(-0.16, 0.66), (-0.02, 0.74), (0.05, 0.60), (-0.02, 0.47), (-0.10, 0.45), (-0.08, 0.57)]]",
    "BARE_THIGH = [[(-0.10, 0.34), (-0.20, 0.45), (-0.33, 0.42), (-0.42, 0.33), (-0.36, 0.22), (-0.28, 0.29), (-0.18, 0.20)]]")
src, n = re.subn(r"_f = lambda pts:.*?\n\)\]\n", '''_f = lambda pts: [((x - 868) / 292 * 0.57, (1230 - y) / 260 * 0.57) for x, y in pts]
BARE_FOOT = [_f(p) for p in (                                                                                      # photo 120256
    [(850, 1045), (890, 1022), (950, 1012), (1002, 1030), (1016, 1095), (985, 1122), (940, 1132), (925, 1096), (880, 1104), (848, 1096)],
    [(722, 1118), (768, 1084), (800, 1094), (786, 1128), (806, 1158), (790, 1192), (735, 1162)],
)]
''', src, flags=re.S)
assert n == 1
sub('''    w = np.stack([noise(p * 26 + o)''', '''    p = np.where(((part == 4) | (part == 5))[:, None], p, p + UP)
    w = np.stack([noise(p * 26 + o)''')
sub("lx = s * p[m][:, 0] - 0.30", "lx = s * p[m][:, 0] - 0.36")
sub("q2 = np.stack([s * q[m][:, 0] - 0.30, q[m][:, 2]], 1)", "q2 = np.stack([s * q[m][:, 0] - 0.36, q[m][:, 2]], 1)")
sub('''foot = (g["foot" + "RL"[l - 4]][m] < 0.02) & (fine[m][:, 2] < 0.36 - 0.25 * np.clip(p[m][:, 1] + 0.12, 0, 0.5))''',
    '''foot = fine[m][:, 1] < -0.50''')
sub("np.maximum(0, p[m][:, 1] + 0.30)", "np.maximum(0, p[m][:, 1] + 0.62)")
sub("np.where(lx > 0.05, region_sd", "np.where(lx > -0.04, region_sd")
sub("& pink] = (115, 48, 115)", "& pink] = (115, 115, 48)")
sub("    x, z = p[:, 0], p[:, 2]\n", "    x, z = p[:, 0], p[:, 2] + SIT\n")

# --- squelette
sub('(_s * 0.25, 0.02, 0.66), (_s * 0.28, 0.0, 0.32))', '(_s * 0.24, -0.10, 0.27), (_s * 0.34, -0.50, 0.27))')
sub('(_s * 0.28, 0.0, 0.32), (_s * 0.30, -0.45, 0.15))', '(_s * 0.34, -0.50, 0.27), (_s * 0.36, -0.90, 0.28))')
sub("        e.head, e.tail = a, b\n", '''        drop = Vector((0, 0, 0 if name == "root" or name[:3] in ("leg", "foo") else -SIT))
        e.head, e.tail = Vector(a) + drop, Vector(b) + drop
''')
sub("    c = sm(p[:, 2], 0.80, 1.10)", "    c = sm(p[:, 2] + SIT, 0.80, 1.10)")
sub("        f = np.maximum(1 - sm(p[:, 2], 0.26, 0.42), sm(-p[:, 1], 0.20, 0.32))\n",
    "        f = sm(-p[:, 1], 0.16, 0.56)              # fondu long : la jambe s'étire quand le pied avance\n")
sub("np.maximum(0, p[:, 2] - 0.8)", "np.maximum(0, p[:, 2] + SIT - 0.8)")
sub("    def ball(x, z, r, mat, sink):\n", "    def ball(x, z, r, mat, sink):\n        z -= SIT\n")

# --- animations
sub("def pose(arm, frame, rot, loc=(0, 0, 0), squash=1.0):", "def pose(arm, frame, rot, loc=(0, 0, 0), squash=1.0, reach=0.0):")
sub('X négatif = vers l\'avant pour un membre qui pend."""', 'X négatif = vers l\'avant pour un membre qui pend, vers le haut pour une jambe.\n    reach : allongement des jambes, le long de la jambe."""')
sub('''        if b.name == "root":''', '''        if b.name.startswith("foot"):
            axis = b.parent.bone.tail_local - b.parent.bone.head_local
            b.location = rest.inverted() @ (axis.normalized() * reach)
            b.keyframe_insert("location", frame=frame)
        if b.name == "root":''')
start, end = src.index("    idle = []\n"), src.index("# ------------------------------------------------------------------ rendus de contrôle")
src = src[:start] + '''    # Jambes : x < 0 les lève, x > 0 les baisse ; pieds : idem
    def legs(rx, foot=0, spread=0, lx=None):
        lx = rx if lx is None else lx
        return {"legR": (rx, 0, -spread), "legL": (lx, 0, spread), "footR": (foot, 0, 0), "footL": (foot, 0, 0)}

    idle = []
    for i in range(9):
        s, c = math.sin(i / 8 * math.tau), math.cos(i / 8 * math.tau)
        idle.append((i * 8, {**arms(4 * s, 46 + 3 * s), **legs(-3 - 3 * s, -4 * s, lx=-3 + 3 * s), "head": (2 * c, 4 * s, 0), "chest": (1.5 * s, 0, 0),
                             "tail1": (0, 0, 14 * s), "tail2": (0, 0, 14 * c), "tail3": (0, 0, 10 * c)}, (0, 0, 0), 1 + 0.012 * s))
    action("Idle", idle)

    # Déplacement : petits bonds, toujours assis
    crouch = ({**arms(25, 48), **legs(0), "hips": (9, 0, 0), "head": (6, 0, 0), "tail1": (-6, 0, 0)}, (0, 0, 0), 0.80)
    action("Run", [(0, *crouch),
                   (3, {**arms(-5, 30), **legs(8, 10), "hips": (12, 0, 0), "head": (-6, 0, 0), "tail1": (10, 0, 0)}, (0, 0, 0.12), 1.12),
                   (7, {**arms(-30, -12), **legs(-20, -14, 5), "hips": (0, 0, 0), "head": (-2, 0, 0), "tail1": (-14, 0, 0), "tail2": (-10, 0, 0)}, (0, 0, 0.42), 1.03),
                   (11, {**arms(-15, -20), **legs(-14, -8, 5), "hips": (-5, 0, 0), "head": (4, 0, 0), "tail1": (-24, 0, 0), "tail2": (-14, 0, 0)}, (0, 0, 0.24), 1.06),
                   (14, {**arms(10, 25), **legs(-3), "hips": (3, 0, 0), "head": (8, 0, 0), "tail1": (-12, 0, 0)}, (0, 0, 0), 0.94),
                   (16, *crouch)])

    action("Jump", [(0, {**arms(20, 50), **legs(0), "hips": (8, 0, 0)}, (0, 0, 0), 0.76),
                    (4, {**arms(-150, 45), **legs(32, 12), "head": (-10, 0, 0), "tail1": (18, 0, 0)}, (0, 0, 0), 1.15, 0.05),
                    (12, {**arms(-135, 35), **legs(14, 0, 4), "head": (-8, 0, 0), "tail1": (6, 0, 0)}, (0, 0, 0), 1.03)])
    fall = lambda k: ({**arms(-15 + 8 * k, -28 - 14 * k), **legs(-22 - 6 * k, -14, 6), "head": (10, 0, 0), "tail1": (-28, 0, 0), "tail2": (-15 - 8 * k, 0, 0)}, (0, 0, 0), 1.03)
    action("Fall", [(0, *fall(0)), (4, *fall(1)), (8, *fall(0))])
    action("Land", [(0, {**arms(-10, 15), **legs(-6, 0, 8), "hips": (10, 0, 0), "head": (12, 0, 0)}, (0, 0, 0), 0.66),
                    (4, {**arms(0, 40), **legs(-8)}, (0, 0, 0), 1.08), (9, {**arms(0, 46), **legs(-3)}, (0, 0, 0), 1.0)])
    sit = {**arms(0, 46), **legs(-3)}
    action("Throw", [(0, sit), (3, {**arms(-205, 62, -40, 38), **legs(-12, 0, lx=4), "chest": (-12, 0, -28), "head": (4, 0, 18)}),
                     (6, {**arms(-75, 70, 25, 42), **legs(2, 0, lx=-10), "chest": (18, 0, 26), "head": (-10, 0, -18), "forearmR": (-15, 0, 0)}),
                     (9, {**arms(-30, 60, 15, 44), **legs(0, 0, lx=-6), "chest": (14, 0, 20), "head": (-8, 0, -12)}), (14, sit)])

    # Attaque assise : il lève les pieds, puis tend les jambes et écrase devant lui (impact à la frame 9)
    slam = {**arms(35, 30), **legs(-7, 4, 3), "hips": (7, 0, 0), "chest": (10, 0, 0), "head": (4, 0, 0), "tail1": (14, 0, 0)}
    action("Stomp", [(0, sit),
                     (6, {**arms(40, 22), **legs(-62, -12, 2), "hips": (-20, 0, 0), "chest": (-6, 0, 0), "head": (16, 0, 0), "tail1": (20, 0, 0)}, (0, 0, 0), 0.94, 0.08),
                     (9, slam, (0, 0, 0), 0.95, 0.62), (13, slam, (0, 0, 0), 1.0, 0.56), (19, sit)])

    # Attaque aérienne : jambes tendues vers le bas. Le corps est remonté pour que les plantes de pieds soient à l'origine.
    action("Pound", [(0, {**arms(-60, 30), **legs(-45, -10), "head": (8, 0, 0)}, (0, 0, 0.45), 0.92),
                     (4, {**arms(-160, 45), **legs(84, 0, 0), "head": (14, 0, 0), "tail1": (-35, 0, 0)}, (0, 0, 0.90), 1.0, 0.28),
                     (10, {**arms(-170, 40), **legs(84, 0, 0), "head": (16, 0, 0), "tail1": (-42, 0, 0), "tail2": (-20, 0, 0)}, (0, 0, 0.98), 1.0, 0.36)])


''' + src[end:]

# --- rendus
sub("height=1.7, dist=5.2, target=(0, 0.05, 1.12)", "height=1.45, dist=5.0, target=(0, -0.05, 0.92)")
sub('shot("visage", 0, 1.85, 2.6, (0, 0, 1.72))', 'shot("visage", 0, 1.45, 2.6, (0, 0, 1.28))\n    shot("assis_photo", 6, 2.6, 4.2, (0, -0.1, 0.85))')
sub('(("Run", 4), ("Jump", 6), ("Fall", 2), ("Throw", 3), ("Throw", 6), ("Pound", 8))',
    '(("Run", 0), ("Run", 7), ("Jump", 6), ("Throw", 3), ("Stomp", 6), ("Stomp", 9), ("Pound", 8))')

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
