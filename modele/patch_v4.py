"""Étape intermédiaire : passe build_pom_v3.py en version 4 (pieds ovales à plante aplatie) et écrit build_pom.py.
Gardé pour l'historique."""
import os

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v3.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


sub("foot = ell(legs, (s * 0.36, -0.66, 0.285), (0.285, 0.25, 0.285))",
    "foot = ell(legs, (s * 0.365, -0.64, 0.265), (0.31, 0.27, 0.265))\n"
    "        foot = -smin(-foot, legs[..., 1] + 0.83 + 0.10 * (legs[..., 2] - 0.265), 0.09)   # plante aplatie, un peu inclinée")
sub("(x - 868) / 292 * 0.57, (1230 - y) / 260 * 0.57)", "(x - 868) / 292 * 0.62, (1230 - y) / 260 * 0.53)")

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
