"""Orva, version 3 : la bière baisse à plat dans le verre (os « beer »), la mousse descend avec elle (os « foam »),
les coulures restent sur le verre ; étiquette du dos plus basse, pour voir le niveau en course.
Transforme build_orva_v2.py en build_orva.py. Les hauteurs sont reprises dans src/monkey.js (VERRE)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "build_orva_v2.py"), encoding="utf8").read()


def sub(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)


sub("""L'os « beer » porte la bière et la mousse : réduit vers le fond du verre, il le vide (le verre s'évase, rien ne dépasse).
""", """L'os « beer » porte la bière et « foam » la mousse. Pour vider le verre au niveau n (0 à 1) : beer réduit à n en hauteur et au
rayon du verre à cette hauteur en largeur, foam descendu de (1 - n) et réduit d'autant (voir « level », et src/monkey.js).
""")
sub("""    "beer": ("body", (0, 0, BOTTOM), (0, 0, 1.4)),
""", """    "beer": ("body", (0, 0, BOTTOM), (0, 0, 1.4)),
    "foam": ("body", (0, 0, LEVEL), (0, 0, 1.9)),
""")
sub("""    d = smin(d, lip, 0.08)
    for a, z, r in DRIPS:
""", """    return smin(d, lip, 0.08)


def drips(p):
    d = np.full(p.shape[:-1], 9.0)
    for a, z, r in DRIPS:
""")
sub("d = smin(d, cap(p, (0.86 * s, 0.86 * c, 1.74), ((", "d = np.minimum(d, cap(p, (0.86 * s, 0.86 * c, 1.74), ((")
sub("z), r * 0.8, r), 0.05)", "z), r * 0.8, r))")
sub('{"beer": foam(p), "handR"', '{"foam": foam(p), "handR"')
sub("""    lathe("Pied", smooth(FOOT), thick, "body")
""", """    bpy.ops.object.select_all(action="DESELECT")           # sinon le dépliage de la mousse serait refait aussi
    o = O.build_mesh("Coulures", drips, (-1.1, -1.1, 1.2), (1.1, 1.1, 1.95), 0.042)       # à part : elles restent quand la mousse descend
    o.data.materials.append(O.material("Orva_coulures", srgb("fbf1d6"), 0.8)[0])
    o.vertex_groups.new(name="body").add(range(len(o.data.vertices)), 1.0, "REPLACE")
    PARTS.append(o)
    lathe("Pied", smooth(FOOT), thick, "body")
""")
sub("""    patch(squircle(w, h), M["gold"], side, z, 0.012)
""", """    patch(squircle(w, h), M["paper"], side, z, 0.007)              # vu à travers le verre vide
    patch(squircle(w, h), M["gold"], side, z, 0.012)
""")
sub("label(180, 1.13, 0.56, 0.29, 0.335, M, True)", "label(180, 0.95, 0.47, 0.215, 0.285, M, True)")
sub("z + (0.055 if barley else 0)", "z + (0.040 if barley else 0)")
sub("side, z - 0.165, 0.031, rings=1", "side, z - 0.120, 0.031, rings=1")
sub('"beer": (0, -1.6 * math.sin(t - 0.7), 0)}', '"beer": (0, -1.6 * math.sin(t - 0.7), 0), "foam": (0, -1.6 * math.sin(t - 0.7), 0)}')
sub("""    arm.pose.bones["beer"].scale = (0.45,) * 3
    O.shot(OUT, "presque_vide", 20, 1.9, 6, T)
    arm.pose.bones["beer"].scale = (1,) * 3
""", """    for n in (70, 42, 10):
        level(arm, n / 100)
        O.shot(OUT, f"niveau_{n}", 20, 1.9, 6, T)
        O.shot(OUT, f"niveau_{n}_dos", 170, 2.8, 6, T)
    level(arm, 1)
""")
sub("""# ------------------------------------------------------------------ assemblage
""", """def level(arm, n):
    q = radius(BOTTOM + n * (LEVEL - BOTTOM)) / radius(LEVEL)
    arm.pose.bones["beer"].scale = (q, n, q)
    arm.pose.bones["foam"].scale = (q, 0.45 + 0.55 * n, q)
    arm.pose.bones["foam"].location = (0, (n - 1) * (LEVEL - BOTTOM), 0)


# ------------------------------------------------------------------ assemblage
""")
open(os.path.join(HERE, "build_orva.py"), "w", encoding="utf8", newline="\n").write(s)
