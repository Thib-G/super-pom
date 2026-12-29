"""Orva, version 2 : bière plus ambrée, mousse plus légère, étiquette plus nette, bord doré entier, modèle allégé.
Transforme build_orva_v1.py en build_orva.py."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_orva_v1.py"), encoding="utf8").read()


def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


sub("fredoka-latin-700-normal.woff\"", "fredoka-latin-700-normal.woff2\"")
sub("""        cu.font = bpy.data.fonts.load(FONT)
""", """        try:
            cu.font = bpy.data.fonts.load(FONT)
        except RuntimeError as e:
            print("police :", e)
""")
# Verre presque invisible : c'est la bière qu'on voit
sub("""["Alpha"].default_value = 0.20""", """["Alpha"].default_value = 0.07""")
sub("""["Emission Strength"].default_value = 0.16""", """["Emission Strength"].default_value = 0.30""")
sub("np.array([0.70, 0.27, 0.035]), np.array([0.985, 0.60, 0.13])", "np.array([0.72, 0.30, 0.02]), np.array([1.0, 0.64, 0.08])")
# Mousse : fines bulles, sans trous sombres
sub("(noise(p * 52 + 9) - 0.66) * 5", "(noise(p * 70 + 9) - 0.60) * 3")
sub("(1 - 0.12 * pores[:, None] * np.array([0.6, 1.0, 1.7]))", "(1 - 0.035 * pores[:, None] * np.array([0.6, 1.0, 1.9]))")
sub("(0.010 * big + 0.004 * small - 0.010 * pores)", "(0.012 * big + 0.003 * small - 0.0035 * pores)")
sub("np.hypot(p[..., 0], p[..., 1]) - 0.80, p[..., 2] - 1.755) - 0.075", "np.hypot(p[..., 0], p[..., 1]) - 0.755, p[..., 2] - 1.775) - 0.075")
sub("(0.80, 0.80, 0.20))", "(0.785, 0.785, 0.20))")
sub("-1.05, 0.7), (1.45, 1.05, 2.3), 0.032)", "-1.05, 0.7), (1.45, 1.05, 2.3), 0.042)")
# Étiquette : lettres plus grandes ; l'orge seulement au dos, sous le nom
sub("def patch(shape, mat, side, z, out, x=0.0, bone=\"body\"):", "def patch(shape, mat, side, z, out, x=0.0, bone=\"body\", rings=5, m=36):")
sub("    rings, m, verts, faces = 7, 40, [], []\n", "    verts, faces = [], []\n")
sub("def label(side, z, w, h, size, M):", "def label(side, z, w, h, size, M, barley):")
sub("""    up = h * 0.24
    letters("ORVA", size, M["green"], side, z + up * 0.55, 0.031)
    for s in (-1, 1):                          # deux épis d'orge, couchés sous le nom
        for i in range(5):
            for q in (-1, 1):
                k = size * 0.115
                patch(grain(k * 1.25, k * 0.50, s * q * 0.55 + (0 if s > 0 else math.pi), s * (0.10 + i * 0.36) * size, q * k * 0.55), M["gold"], side, z - h * 0.50, 0.030)
""", """    letters("ORVA", size, M["green"], side, z + (0.055 if barley else 0), 0.031)
    for s in (-1, 1) if barley else ():        # deux épis d'orge, couchés sous le nom
        for i in range(5):
            for q in (-1, 1):
                patch(grain(0.030, 0.0125, s * q * 0.6, s * (0.045 + i * 0.047), q * 0.015), M["gold"], side, z - 0.165, 0.031, rings=1, m=10)
""")
sub("label(0, 0.835, 0.30, 0.135, 0.165, M)", "label(0, 0.850, 0.30, 0.130, 0.172, M, False)")
sub("label(180, 1.13, 0.56, 0.29, 0.335, M)", "label(180, 1.13, 0.56, 0.29, 0.335, M, True)")
sub("segments=24, ring_count=14", "segments=20, ring_count=12")
sub("""    print("glb :\"""", """    a = open(GLB, "rb").read()
    import json
    g = json.loads(a[20:20 + int.from_bytes(a[12:16], "little")])
    used = {}
    for i in g["images"]:
        used["images"] = used.get("images", 0) + g["bufferViews"][i["bufferView"]]["byteLength"]
    print("poids :", {k: round(v / 1e6, 2) for k, v in used.items()}, "binaire", round(g["buffers"][0]["byteLength"] / 1e6, 2), "morceaux", len(g["meshes"][0]["primitives"]))
    print("glb :\"""")
open(os.path.join(HERE, "build_orva.py"), "w", encoding="utf8", newline="\n").write(s)
