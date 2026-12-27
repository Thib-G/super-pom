"""Étape intermédiaire : passe build_pom_v4.py en version 5 (contact des pieds avec le sol) et écrit build_pom.py.
Gardé pour l'historique."""
import os

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v4.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


# Le bassin penche vers l'avant : les jambes compensent pour rester à plat
sub('crouch = ({**arms(25, 48), **legs(0), "hips": (9, 0, 0)', 'crouch = ({**arms(25, 48), **legs(-11), "hips": (9, 0, 0)')
sub('{**arms(20, 50), **legs(0), "hips": (8, 0, 0)}', '{**arms(20, 50), **legs(-10), "hips": (8, 0, 0)}')
sub('**arms(-5, 30), **legs(8, 10), "hips": (12, 0, 0)', '**arms(-5, 30), **legs(-9, 2), "hips": (12, 0, 0)')
# Plantes aplaties : pieds plus courts, donc corps moins haut
sub("(0, 0, 0.90), 1.0, 0.28)", "(0, 0, 0.74), 1.0, 0.28)")
sub("(0, 0, 0.98), 1.0, 0.36)", "(0, 0, 0.82), 1.0, 0.36)")

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
