"""Étape intermédiaire : passe build_pom_v5.py en version 6 et écrit build_pom.py.
Pieds réduits à la taille des photos ; ils reprennent leur taille de la version 5 pendant Stomp et Pound.
Gardé pour l'historique."""
import os

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v5.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


sub("UP = np.array([0, 0, SIT])", """UP = np.array([0, 0, SIT])
ANKLE = 0.21   # hauteur de la cheville
BIG = 1.28     # grossissement des pieds pendant les écrasements""")
# Forme : pieds à 78 %, jambe qui s'affine vers la cheville
sub("(s * 0.34, -0.52, 0.245), 0.23, 0.20)", "(s * 0.335, -0.50, 0.20), 0.23, 0.165)")
sub("ell(legs, (s * 0.365, -0.64, 0.265), (0.31, 0.27, 0.265))", "ell(legs, (s * 0.355, -0.61, 0.207), (0.242, 0.21, 0.207))")
sub("legs[..., 1] + 0.83 + 0.10 * (legs[..., 2] - 0.265), 0.09)", "legs[..., 1] + 0.757 + 0.10 * (legs[..., 2] - 0.207), 0.07)")
sub("(x - 868) / 292 * 0.62, (1230 - y) / 260 * 0.53)", "(x - 868) / 292 * 0.484, (1230 - y) / 260 * 0.414)")
sub("lx = s * p[m][:, 0] - 0.36", "lx = s * p[m][:, 0] - 0.355")
sub("q2 = np.stack([s * q[m][:, 0] - 0.36, q[m][:, 2]], 1)", "q2 = np.stack([s * q[m][:, 0] - 0.355, q[m][:, 2]], 1)")
sub("np.maximum(0, p[m][:, 1] + 0.62)", "np.maximum(0, p[m][:, 1] + 0.60)")
# Os
sub("(_s * 0.24, -0.10, 0.27), (_s * 0.34, -0.50, 0.27))", "(_s * 0.24, -0.10, 0.23), (_s * 0.335, -0.50, ANKLE))")
sub("(_s * 0.34, -0.50, 0.27), (_s * 0.36, -0.90, 0.28))", "(_s * 0.335, -0.50, ANKLE), (_s * 0.355, -0.80, ANKLE))")
# Animations : taille des pieds
sub("squash=1.0, reach=0.0):", "squash=1.0, reach=0.0, feet=1.0):")
sub('le long de la jambe."""', 'le long de la jambe. feet : taille des pieds."""')
sub("(axis.normalized() * reach)\n", "(axis.normalized() * reach + Vector((0, 0, ANKLE * (feet - 1))))   # la plante reste au sol\n            b.scale = (feet,) * 3\n            b.keyframe_insert(\"scale\", frame=frame)\n")
sub("(0, 0, 0), 0.94, 0.08),", "(0, 0, 0), 0.94, 0.08, BIG),")
sub("(9, slam, (0, 0, 0), 0.95, 0.62), (13, slam, (0, 0, 0), 1.0, 0.56)", "(9, slam, (0, 0, 0), 0.95, 0.62, BIG), (13, slam, (0, 0, 0), 1.0, 0.56, BIG)")
sub("(0, 0, 0.74), 1.0, 0.28)", "(0, 0, 0.74), 1.0, 0.28, BIG)")
sub("(0, 0, 0.82), 1.0, 0.36)", "(0, 0, 0.82), 1.0, 0.36, BIG)")

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
