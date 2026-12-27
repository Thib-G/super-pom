"""Étape intermédiaire : passe build_pom_v6.py en version 7 (bouche arrondie) et écrit build_pom.py.
Gardé pour l'historique."""
import os

here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, "build_pom_v6.py"), encoding="utf-8").read()


def sub(old, new):
    global src
    assert src.count(old) == 1, (src.count(old), old)
    src = src.replace(old, new)


# Museau : un seul dôme rond au lieu de deux joues séparées par un creux
sub("cheeks = smin(ell(p, (-0.13, -0.33, 1.50), (0.21, 0.22, 0.19)), ell(p, (0.13, -0.33, 1.50), (0.21, 0.22, 0.19)), 0.05)",
    "cheeks = ell(p, (0, -0.32, 1.505), (0.335, 0.255, 0.21))")
# Couture : grand U d'un bord à l'autre (photos 120256 et 120308), en points roses
sub('''    smile = np.abs(z - (1.405 + 0.55 * x**2)) < 0.006
    mid = (np.abs(x) < 0.006) & (z < 1.50) & (z > 1.405)
    stitch = on_muzzle & (np.abs(x) < 0.27) & (smile | mid)
    cloth[stitch] = cloth[stitch] * 0.35 + PINK * 0.42
    fur_col[stitch] *= 0.66
''', '''    a, b, top = 0.305, 0.150, 1.525             # demi-largeur, profondeur et hauteur des coins du U
    r = np.hypot(x / a, (z - top) / b)
    slope = np.hypot(x / a**2, (z - top) / b**2) / np.maximum(r, 1e-6)
    to_mouth = np.where(z < top, np.abs(r - 1) / np.maximum(slope, 1e-6), 1.0)
    to_mid = np.where((z < 1.51) & (z > top - b), np.abs(x), 1.0)
    along = np.where(to_mouth < to_mid, np.arctan2(x / a, (top - z) / b) * 0.24, z)
    dots = 0.55 + 0.45 * np.cos(2 * np.pi * along / 0.021)       # petits points réguliers
    line = np.maximum(np.exp(-(to_mouth / 0.0075) ** 2), 0.8 * np.exp(-(to_mid / 0.006) ** 2)) * on_muzzle
    thread = (line * (0.55 + 0.45 * dots))[:, None]
    cloth = cloth * (1 - thread) + PINK * 0.70 * thread
    fur_col = fur_col * (1 - 0.42 * thread)
''')
sub('    shot("assis_photo"', '    shot("bouche", 0, 0.75, 2.3, (0, -0.3, 1.12))\n    shot("assis_photo"')

open(os.path.join(here, "build_pom.py"), "w", encoding="utf-8", newline="\n").write(src)
