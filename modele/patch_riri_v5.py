"""Transforme build_riri_v4.py en version 5 : dessous d'après les photos signal-2026-12-27-16-20-24-132.jpg
et signal-2026-12-27-13-12-39-392_003.jpg.

Le ventre blanc va d'une main à l'autre et s'arrête à l'arrière des pieds ; plus de plaque brune sans poils dessous.
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_riri_v4.py"), encoding="utf-8").read()


def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


rep("(0.87, 1.02), (0.76, 0.78), (0.66, 0.62), (0.64, -0.5)]", "(0.88, 1.02), (0.84, 0.78), (0.80, 0.60), (0.70, 0.36), (0.62, 0.15), (0.62, -0.5)]")
rep("    face = np.maximum(face, p[:, 1] + 0.30)\n", """    # Dessous : le blanc s'arrête à l'arrière des pieds, en léger arrondi ; derrière, tout est en poils
    low = np.clip((0.75 - p[:, 2]) / 0.45, 0, 1)
    face = np.maximum(face, p[:, 1] + 0.30 + low * (0.36 + 0.25 * p[:, 0] ** 2))
""")
# Blanc plus franc et poil plus épais sur le ventre
rep("rgb(243, 229, 204), rgb(244, 233, 213)", "rgb(247, 236, 215), rgb(251, 238, 215)")
rep("(0.80 + 0.20 * clump + 0.12 * strand)[:, None]", "(0.80 + 0.03 * t[:, 0] + 0.20 * clump + 0.12 * strand)[:, None]")
rep("    height = 0.012 * clump + 0.006 * strand\n", "    height = (0.012 * clump + 0.006 * strand) * (1 + 0.4 * t[:, 0])\n")
# Des mèches couchées aussi sous le corps
rep(" & clear & (p[:, 2] > 0.075)]", " & clear]")
rep("    d = n * 0.85 + flow * 0.62 + rng.normal(0, 0.20, (m, 3))\n", """    flat = np.clip((0.16 - p[:, 2]) / 0.10, 0, 1)[:, None]          # près du sol, elles se couchent
    d = n * (0.85 - 0.75 * flat) + flow * 0.62 + rng.normal(0, 0.20, (m, 3)) * (1 - 0.6 * flat)
""")
# Rendus par en dessous, sans le sol
rep("    for name, frame in ((\"Run\", 7)", """    ground = bpy.data.objects["Sol"]
    ground.hide_render = True
    O.shot(OUT, "ventre", 0, -3.6, 4.8, (0, -0.4, 0.8))
    O.shot(OUT, "dessous", 0, -6.2, 1.4, (0, -0.4, 0.8))
    ground.hide_render = False
    for name, frame in ((\"Run\", 7)""")
open(os.path.join(HERE, "build_riri.py"), "w", encoding="utf-8", newline="\n").write(s)
print("version 5 écrite")
