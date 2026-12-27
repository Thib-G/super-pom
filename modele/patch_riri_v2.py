"""Riri, version 1 -> 2 : mèches plus fines, oreilles repliées, mains détachées des pieds, bouche et paupières plus naturelles."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_riri_v1.py"), encoding="utf-8").read()
for a, b in [
    ("CELL = 0.032", "CELL = 0.042"),
    ("ell(p, (0, 0.12, 1.13), (1.28, 1.26, 1.06))", "ell(p, (0, 0.12, 1.10), (1.28, 1.26, 1.08))"),
    ("0.06 - p[..., 2], 0.12)", "0.03 - p[..., 2], 0.12)"),
    # oreilles : ovales, repliées, simple fente beige
    ("[s * 0.86, -0.60, 1.90]", "[s * 0.86, -0.62, 1.86]"),
    ("ell(q, (0, -0.10, 0.03), (0.17, 0.11, 0.17))", "ell(q, (0, -0.10, -0.02), (0.155, 0.115, 0.075))"),
    ("ell(q, (0, 0, 0), (0.255, 0.105, 0.26))", "ell(q, (0, 0, 0), (0.235, 0.125, 0.185))"),
    # mains plus courtes, écartées des pieds
    ("(s * 0.86, -0.88, 0.78), (s * 0.80, -1.20, 0.37), 0.125, 0.15)", "(s * 0.93, -0.74, 0.86), (s * 0.95, -1.08, 0.50), 0.115, 0.135)"),
    ('(_s * 0.86, -0.88, 0.78), (_s * 0.80, -1.20, 0.37))', '(_s * 0.93, -0.74, 0.86), (_s * 0.95, -1.08, 0.50))'),
    # truffe : bord net sur les côtés
    ("nose = np.clip(0.5 - poly_sd(p[:, [0, 2]] + wob[:, [0, 2]] * 0.15, NOSE) / 0.008, 0, 1) * ((part == 1) & (y < -1.55))",
     "nose = np.clip(0.5 - np.maximum(poly_sd(p[:, [0, 2]] + wob[:, [0, 2]] * 0.15, NOSE), y + 1.62) / 0.008, 0, 1) * (part == 1)"),
    # mèches
    ("space, seen, keep = 0.060", "space, seen, keep = 0.050"),
    ("60000, p=", "90000, p="), ("rng.random((60000, 1))), rng.random((60000, 1))", "rng.random((90000, 1))), rng.random((90000, 1))"),
    ("rng.normal(0, 0.13, (m, 3))", "rng.normal(0, 0.20, (m, 3))"),
    ("rng.uniform(0.17, 0.25, m)", "rng.uniform(0.13, 0.24, m)"),
    ("rng.uniform(0.036, 0.050, m)", "rng.uniform(0.022, 0.034, m)"),
    ("((0.0, 1.0), (0.55, 0.85))", "((0.0, 0.8), (0.80, 0.95))"),
    ("cols = np.array([rgb(52, 33, 27), rgb(84, 57, 45), rgb(158, 121, 96), rgb(208, 180, 157), rgb(232, 216, 202)])",
     "cols = np.array([rgb(50, 32, 26), rgb(72, 48, 38), rgb(140, 105, 83), rgb(214, 189, 168), rgb(244, 233, 223)])"),
    # paupières plus plates, avec une ligne de cils
    ('        ball(hit + nrm * 0.012, nrm, (0.142, 0.142, 0.100), "lid" + n, lid)\n',
     '''        ball(hit + nrm * 0.012, nrm, (0.140, 0.140, 0.094), "lid" + n, lid)
        side = nrm.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(nrm)
        arc = []
        for t in np.linspace(-1, 1, 9):
            u, v = 0.115 * t, -0.055 + 0.045 * t * t
            arc.append(hit + nrm * (0.014 + 0.094 * math.sqrt(1 - (u / 0.14) ** 2 - (v / 0.14) ** 2)) + side * u + up * v)
        ribbon(arc, [0.006] + [0.010] * 7 + [0.006], "lid" + n, thread)
'''),
    # bouche ouverte qui épouse le museau
    ("ball(hit, nrm, (0.23, 0.20, 0.05), \"mouth\", gum)", "ball(hit - nrm * 0.085, nrm, (0.200, 0.170, 0.115), \"mouth\", gum)"),
    ("ball(hit + Vector((0, -0.035, -0.075)), nrm, (0.13, 0.10, 0.045), \"mouth\", tongue)",
     "ball(hit - nrm * 0.055 + Vector((0, 0.045, -0.030)), nrm, (0.120, 0.090, 0.100), \"mouth\", tongue)"),
    ("mouth=1.35,", "mouth=1.15,"),
    ("[(0.93, -0.74, 1.86), (1.01, -0.80, 1.87), (1.09, -0.84, 1.89)]", "[(0.92, -0.72, 1.80), (1.00, -0.79, 1.80), (1.09, -0.84, 1.81)]"),
    ("(-0.80 - 0.10 * t + 0.10 * t * t + dx * t, -1.30 - 0.22 * math.sin(t * 1.5), 0.27 - 0.255 * t)", "(-0.95 - 0.10 * t + 0.10 * t * t + dx * t, -1.18 - 0.16 * math.sin(t * 1.5), 0.41 - 0.36 * t)"),
]:
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)
open(os.path.join(HERE, "build_riri.py"), "w", encoding="utf-8", newline="\n").write(s)
