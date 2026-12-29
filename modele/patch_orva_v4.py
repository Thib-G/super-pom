"""Orva, version 4, d'après une photo de bouteille et de verre fournie par l'utilisateur : nom en bleu nuit à même le verre,
pied à deux anneaux de métal, filet sombre au bord, bière plus profonde en haut et dorée en bas.
Transforme build_orva_v3.py en build_orva.py."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_orva_v3.py"), encoding="utf8").read()


def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


a, b = s.index("FOOT = ["), s.index("BOWL = [")
s = s[:a] + """FOOT = [(0.0, 0.0), (0.55, 0.0), (0.575, 0.03), (0.53, 0.06), (0.30, 0.095), (0.17, 0.13), (0.155, 0.15), (0.155, 0.44), (0.155, 0.46), (0.20, 0.51), (0.30, 0.535)]
""" + s[b:]
a, b = s.index("def label("), s.index("def add_details(")
s = s[:a] + """def label(side, z, size, M):
    \"\"\"Le nom peint à même le verre : bleu nuit, bordé de blanc.\"\"\"
    letters("ORVA", size, M["white"], side, z, 0.012, 0.016)
    letters("ORVA", size, M["blue"], side, z, 0.020)


""" + s[b:]
sub("def letters(text, size, mat, side, z, out):", "def letters(text, size, mat, side, z, out, grow=0.0):")
sub("    if os.path.exists(FONT):", "    cu.offset, cu.space_character = grow, 1.12\n    if os.path.exists(FONT):")
sub("label(0, 0.850, 0.30, 0.130, 0.172, M, False)", "label(0, 0.860, 0.250, M)")
sub("label(180, 0.95, 0.47, 0.215, 0.285, M, True)", "label(180, 1.02, 0.400, M)")
sub('("green", "1f5d3a", 0.6)', '("blue", "1b2568", 0.35), ("dark", "14161f", 0.25), ("steel", "aeb4bd", 0.16)')
sub("""["Metallic"].default_value = 0.55
""", """["Metallic"].default_value = 0.55
    M["steel"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.75
""")
sub('ring(0.852, RIM + 0.005, 0.022, 0.034), M["gold"]', 'ring(0.853, RIM + 0.005, 0.016, 0.026), M["dark"]')
sub("""    lathe("Filet", ring(0.205, 0.35, 0.014, 0.026), M["gold"], "body")
    lathe("Filet", ring(0.555, 0.055, 0.012, 0.014), M["gold"], "body")
""", """    for z0, z1 in ((0.155, 0.285), (0.315, 0.455)):                            # les deux anneaux du pied
        lathe("Anneau", smooth([(0.15, z0), (0.185, z0), (0.190, z0 + 0.02), (0.190, z1 - 0.02), (0.185, z1), (0.15, z1)], 1), M["steel"], "body")
""")
sub("np.array([0.72, 0.30, 0.02]), np.array([1.0, 0.64, 0.08])", "np.array([0.74, 0.26, 0.01]), np.array([1.0, 0.70, 0.07])")
sub("k = np.clip(0.92 - 0.75 * v", "k = np.clip(1.05 - 1.0 * v")
open(os.path.join(HERE, "build_orva.py"), "w", encoding="utf8", newline="\n").write(s)
