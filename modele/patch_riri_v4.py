"""Transforme build_riri_v3.py en version 4, d'après les photos du 27 décembre 2026, 16 h 20.

Fils sous le nez et à la main droite enlevés ; museau plus large que haut, truffe arrondie, ventre ivoire comme le visage, pointe du
front moins profonde, poils plus fins et plus serrés, bout de fil beige dans l'oreille, coutures des pattes.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_riri_v3.py"), encoding="utf-8").read()


def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


rep("EYE = (0.47, 1.60)", "EYE = (0.47, 1.63)")
# Museau : ovale couché
rep("    muzzle = cap(p, (0, -1.00, 1.24), (0, -1.60, 1.37), 0.49, 0.27)\n", "    muzzle = cap(p * np.array([1 / 1.24, 1, 1]), (0, -1.00, 1.23), (0, -1.60, 1.36), 0.47, 0.27)     # plus large que haut\n")
rep("(0, -1.79, 1.47), (0.20, 0.11, 0.14)", "(0, -1.79, 1.46), (0.25, 0.11, 0.15)")
rep("[(0.0, 1.66), (0.10, 1.75), (0.24, 1.86), (0.46, 1.90)", "[(0.0, 1.79), (0.10, 1.82), (0.24, 1.90), (0.46, 1.93)")
a, b = s.index("_nose = [("), s.index("SMILE = ")
s = s[:a] + s[b:]            # truffe : volume arrondi au bout du museau, au lieu d'un contour projeté
rep("nose = np.clip(0.5 - np.maximum(poly_sd(p[:, [0, 2]] + wob[:, [0, 2]] * 0.15, NOSE), y + 1.62) / 0.008, 0, 1)",
    "tip = np.abs((p + wob * 0.15 - (0, -1.85, 1.475)) / (0.29, 0.30, 0.17))\n    nose = np.clip(0.5 - ((tip ** (1.6, 2, 1.6)).sum(1) - 1) * 0.10 / 0.008, 0, 1)")
rep("SMILE = lambda x: 1.135 + 1.3 * x**2", "SMILE = lambda x: 1.135 + 1.05 * x**2")
rep("np.where(ax < 0.31, np.abs(z - SMILE(ax)) / np.sqrt(1 + (2.6 * ax) ** 2), 1.0)", "np.where(ax < 0.37, np.abs(z - SMILE(ax)) / np.sqrt(1 + (2.1 * ax) ** 2), 1.0)")
# Couleurs
rep("rgb(233, 212, 180), rgb(238, 232, 222)", "rgb(243, 229, 204), rgb(244, 233, 213)")
rep("    height = 0.012 * clump + 0.006 * strand\n", "    col *= (1 - 0.10 * np.exp(-((p[:, 2] - 0.74) / 0.03) ** 2))[:, None]          # pli sous la couture\n    height = 0.012 * clump + 0.006 * strand\n")
rep("inner = (g[k] < 0.022)[:, None]", "inner = (g[k] < 0.008)[:, None]")
rep("    height -= 0.004 * seam\n", """    height -= 0.004 * seam
    # Points de couture sombres : fente des orteils, deux griffes sous la main droite
    toe = np.exp(-(np.abs(ax - 0.53) / 0.009) ** 2) * (part >= 6) * (y < -1.12) * (z > 0.10)
    along, under = -0.69 * (y + 0.74) - 0.73 * (z - 0.86), 0.73 * (y + 0.74) - 0.69 * (z - 0.86)
    claw = np.exp(-(np.minimum(np.abs(x + 0.995), np.abs(x + 0.90)) / 0.009) ** 2) * (part == 4) * (under > 0) * (along > 0.36) * (along < 0.58)
    stitch = np.clip(0.75 * toe + 0.9 * claw, 0, 1)[:, None]
    col = col * (1 - stitch) + DARK * 0.8 * stitch
""")
# Pelage : mèches plus fines, plus nombreuses, à trois faces, au bout moins pointu
rep("pick = rng.choice(len(tri), 90000", "pick = rng.choice(len(tri), 140000")
rep("rng.random((90000, 1))), rng.random((90000, 1))", "rng.random((140000, 1))), rng.random((140000, 1))")
rep("space, seen, keep = 0.050", "space, seen, keep = 0.040")
rep("rng.uniform(0.13, 0.24, m)", "rng.uniform(0.14, 0.25, m)")
rep("wide = rng.uniform(0.022, 0.034, m)", "wide = rng.uniform(0.016, 0.025, m)")
rep("    K = 4\n", "    K = 3\n")
rep("((0.0, 0.8), (0.80, 0.95))", "((0.0, 0.9), (0.90, 0.85))")
rep("math.sin(ang) * 0.6)", "math.sin(ang) * 0.8)")
# La couleur suit la longueur réelle de la mèche ; pointes plus claires
s = s.replace("0 * u0 + 0.55", "0 * u0 + 0.68")
rep("stops = [0, 0.18, 0.42, 0.68, 1]", "stops = [0, 0.22, 0.46, 0.66, 1]")
rep("rgb(150, 115, 92), rgb(220, 196, 175)", "rgb(146, 114, 92), rgb(222, 203, 184)")
rep("(0.092, 0.092, 0.056)", "(0.101, 0.101, 0.056)")
# Fils
a, b = s.index("    # Fils usés : bouche et main droite\n"), s.index("    # Petit bout clair dans l'oreille gauche")
s = s[:a] + s[b:]
rep("fils qui pendent, étiquettes", "étiquettes")
rep("""[(0.92, -0.72, 1.80), (1.00, -0.79, 1.80), (1.09, -0.84, 1.81)], [0.035, 0.030, 0.010], "earL", label, 0.4)""",
    """[(0.93, -0.72, 1.81), (1.00, -0.785, 1.82), (1.08, -0.82, 1.85)], [0.018, 0.024, 0.006], "earL", wisp, 0.5)""")
rep("    gum, tongue = ", """    wisp = O.material("Brin", (0.72, 0.52, 0.30), 0.9)[0]\n    gum, tongue = """)
open(os.path.join(HERE, "build_riri.py"), "w", encoding="utf-8", newline="\n").write(s)
print("version 4 écrite")
