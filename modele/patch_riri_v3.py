"""Riri, version 2 -> 3 : pelage plus clair, mèches écartées des mains, intérieur de la bouche plus sombre."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_riri_v2.py"), encoding="utf-8").read()
for a, b in [
    ("stops = [0, 0.30, 0.55, 0.80, 1]", "stops = [0, 0.18, 0.42, 0.68, 1]"),
    ("rgb(140, 105, 83), rgb(214, 189, 168), rgb(244, 233, 223)", "rgb(150, 115, 92), rgb(220, 196, 175), rgb(250, 241, 232)"),
    ("    clear = np.min([g[k] for k in PARTS[2:]], axis=0) > 0.03\n",
     "    clear = (np.min([g[k] for k in PARTS[2:]], axis=0) > 0.03) & (np.minimum(g[\"handR\"], g[\"handL\"]) > 0.09)\n"),
    ('O.material("Bouche", (0.075, 0.012, 0.014), 0.6)', 'O.material("Bouche", (0.022, 0.004, 0.005), 1.0)'),
    ("nrm * 0.055 + Vector((0, 0.045, -0.030)), nrm, (0.120, 0.090, 0.100)", "nrm * 0.070 + Vector((0, 0.020, -0.035)), nrm, (0.125, 0.095, 0.118)"),
]:
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)
s = s.replace("    O.shot(OUT, \"dessus\"", "    O.shot(OUT, \"main_droite\", -75, 1.6, 4.5, (-0.6, -0.7, 0.8))\n    O.shot(OUT, \"dessus\"")
open(os.path.join(HERE, "build_riri.py"), "w", encoding="utf-8", newline="\n").write(s)
