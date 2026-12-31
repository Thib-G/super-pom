"""Construit le Dictateur (petit singe en peluche) : forme, texture, poils, épée, squelette, animations, export.

  blender --background --python-exit-code 1 --python modele/build_dictateur.py

Repère Blender : Z en haut, il regarde vers -Y, sa droite est en -X. Assis, il mesure ~1,85 de haut, comme Pom.
D'après photos/dictateur. Demandes de l'utilisateur : poil beige, trous de la fourrure visibles (version 3, plus dodue ; la 1 était sans usure, la 2 trop maigre),
bouche fermée, l'air gentil, yeux dans le masque. Produit : modele/dictateur.blend, modele/textures/dictateur_*.png, modele/rendus_dictateur/*.png, public/models/dictateur.glb
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import outils as O
from outils import cap, ell, noise, poly_sd, smin

OUT = os.path.join(HERE, "rendus_dictateur")
GLB = os.path.join(os.path.dirname(HERE), "public", "models", "dictateur.glb")
os.makedirs(OUT, exist_ok=True)
CELL = 0.034
SIDES = ((-1, "R"), (1, "L"))
EYE = (0.165, 1.485)        # x, z
NOSE = (0, -0.80, 1.335)


# ------------------------------------------------------------------ forme
TAIL = np.array([[0, 0.34, 0.20], [0.02, 0.60, 0.15], [0.08, 0.86, 0.19]])


def groups(p):
    g = {}
    skull = smin(ell(p, (0, 0.07, 1.46), (0.45, 0.45, 0.41)), ell(p, (0, 0.20, 1.34), (0.36, 0.32, 0.30)), 0.1)
    g["muzzle"] = cap(p * np.array([1 / 1.08, 1, 1]), (0, -0.26, 1.30), (0, -0.575, 1.225), 0.285, 0.225)
    ears = None
    for s, _ in SIDES:                       # petites oreilles rondes, collées en arrière
        e = ell(p, (s * 0.455, 0.13, 1.44), (0.075, 0.12, 0.155))
        ears = e if ears is None else np.minimum(ears, e)
    g["ears"] = ears
    g["head"] = smin(smin(skull, g["muzzle"], 0.12), ears, 0.03)
    g["torso"] = smin(ell(p, (0, 0.05, 0.43), (0.515, 0.475, 0.43)), ell(p, (0, 0.03, 0.85), (0.375, 0.325, 0.37)), 0.18)
    for s, n in SIDES:
        arm = smin(cap(p, (s * 0.29, 0.02, 0.98), (s * 0.54, -0.04, 0.74), 0.118, 0.115), cap(p, (s * 0.54, -0.04, 0.74), (s * 0.66, -0.24, 0.55), 0.115, 0.12), 0.05)
        g["arm" + n] = smin(arm, ell(p, (s * 0.68, -0.29, 0.51), (0.15, 0.155, 0.15)), 0.06)
        leg = cap(p, (s * 0.25, -0.12, 0.27), (s * 0.40, -0.60, 0.235), 0.265, 0.225)
        g["foot" + n] = ell(p, (s * 0.43, -0.75, 0.25), (0.245, 0.195, 0.25))
        g["leg" + n] = smin(leg, g["foot" + n], 0.07)
    g["tail"] = smin(cap(p, TAIL[0], TAIL[1], 0.09, 0.12), cap(p, TAIL[1], TAIL[2], 0.12, 0.13), 0.04)
    return g


PARTS = ["head", "torso", "armR", "armL", "legR", "legL", "tail"]


def sdf(p):
    g = groups(p)
    d = g["torso"]
    for n, k in (("legR", 0.06), ("legL", 0.06), ("armR", 0.035), ("armL", 0.035), ("tail", 0.03), ("head", 0.045)):
        d = smin(d, g[n], k)
    return d


gradient = lambda p: O.gradient(sdf, p)

# ------------------------------------------------------------------ zones
# Le masque, vu de face : deux lobes au-dessus des yeux, qui restent à l'intérieur, puis le museau. Plus petit que la tête (demande de l'utilisateur)
_half = [(0.0, 1.655), (0.12, 1.695), (0.245, 1.665), (0.315, 1.56), (0.305, 1.43), (0.27, 1.32), (0.315, 1.18), (0.29, 1.03), (0.20, 0.96)]
MASK = _half + [(-x, z) for x, z in reversed(_half[1:])]
for _ in range(3):          # coins arrondis
    MASK = [tuple(a * k + b * (1 - k) for a, b in zip(p, q)) for p, q in zip(MASK, MASK[1:] + MASK[:1]) for k in (0.75, 0.25)]


def mask(p, head):
    """Distance signée au bord du masque : négative à l'intérieur."""
    return np.where(head & (p[:, 1] < -0.10), poly_sd(p[:, [0, 2]], MASK), 1.0)


# ------------------------------------------------------------------ trous de la fourrure
# Relevés sur les dix photos : la trame crème apparaît là où le poil est parti. Ne pas les « réparer ».
# Chaque trou est un contour vu de face (x, z), de dos (x, z) ou d'un côté (y, z). Sa droite est en -X.
FACE = {
    "head": [[(-0.02, 1.71), (-0.02, 1.90), (-0.15, 1.88), (-0.28, 1.79), (-0.30, 1.69), (-0.14, 1.72)],                    # front, de part et d'autre de la couture
             [(0.03, 1.71), (0.03, 1.90), (0.18, 1.87), (0.32, 1.76), (0.38, 1.58), (0.37, 1.46), (0.335, 1.46), (0.335, 1.60), (0.25, 1.69), (0.12, 1.72)]],
    "museau": [[(0.02, 1.595), (0.13, 1.625), (0.24, 1.615), (0.30, 1.56), (0.29, 1.50), (0.265, 1.555), (0.21, 1.59), (0.12, 1.595)],      # au-dessus de l'œil gauche
               [(-0.24, 1.21), (-0.10, 1.255), (0.08, 1.255), (0.14, 1.20), (0.11, 1.135), (-0.03, 1.12), (-0.24, 1.17)],       # sous la truffe
               [(-0.24, 1.16), (-0.03, 1.11), (0.05, 1.105), (0.03, 1.04), (-0.12, 1.00), (-0.26, 1.05)],                      # menton
               [(0.075, 1.425), (0.105, 1.435), (0.125, 1.40), (0.115, 1.375), (0.09, 1.385)]],                                       # à côté de la truffe
    "torso": [[(-0.20, 1.15), (0.17, 1.15), (0.20, 0.85), (0.19, 0.64), (0.12, 0.47), (0.0, 0.40), (-0.16, 0.45), (-0.26, 0.64), (-0.21, 0.88)]],
}
DOS = {
    "head": [[(-0.05, 1.08), (-0.09, 1.25), (-0.24, 1.33), (-0.36, 1.28), (-0.37, 1.14), (-0.2, 1.03)], [(0.03, 1.04), (0.05, 1.14), (0.17, 1.18), (0.29, 1.14), (0.22, 1.03)]],
    "torso": [[(0.05, 1.12), (0.04, 0.60), (0.09, 0.44), (0.21, 0.43), (0.31, 0.56), (0.30, 0.80), (0.22, 1.12)], [(-0.03, 1.12), (-0.03, 0.57), (-0.10, 0.42), (-0.24, 0.47), (-0.31, 0.62), (-0.27, 0.85), (-0.20, 1.12)]],
}
COTE = {  # -1 : son côté droit, 1 : son côté gauche
    -1: {"head": [[(0.0, 1.20), (0.0, 1.33), (-0.10, 1.47), (-0.21, 1.46), (-0.245, 1.30), (-0.245, 1.12), (-0.06, 1.08)]],
         "museau": [[(-0.29, 1.34), (-0.42, 1.31), (-0.55, 1.22), (-0.66, 1.21), (-0.62, 1.12), (-0.48, 1.09), (-0.40, 1.00), (-0.29, 1.02)]],
         "torso": [[(0.30, 0.86), (0.16, 0.90), (0.10, 0.74), (-0.06, 0.66), (-0.20, 0.64), (-0.22, 0.46), (-0.08, 0.42), (0.08, 0.50), (0.14, 0.62), (0.32, 0.64)]]},
    1: {"head": [[(-0.02, 1.13), (-0.03, 1.30), (-0.13, 1.33), (-0.20, 1.22), (-0.16, 1.10)], [(-0.10, 1.62), (-0.22, 1.66), (-0.26, 1.56), (-0.16, 1.52)]],
        "museau": [[(-0.56, 1.24), (-0.66, 1.25), (-0.68, 1.16), (-0.60, 1.14)], [(-0.38, 1.20), (-0.47, 1.20), (-0.46, 1.13), (-0.40, 1.14)]],
        "torso": [[(0.26, 0.92), (0.0, 0.92), (-0.16, 0.76), (-0.22, 0.52), (-0.10, 0.44), (0.02, 0.56), (0.12, 0.48), (0.24, 0.52)]]},
}
# Longues traînées et petits accrocs : (partie, début, bout, rayon), dans l'espace
ACCROCS = [("armL", (0.27, -0.09, 0.99), (0.47, -0.14, 0.78), 0.058), ("armL", (0.36, 0.08, 0.90), (0.54, 0.02, 0.72), 0.045), ("armR", (-0.28, 0.10, 0.99), (-0.52, 0.03, 0.74), 0.066),
           ("armR", (-0.38, -0.11, 0.86), (-0.42, -0.13, 0.82), 0.045), ("armR", (-0.63, -0.17, 0.62), (-0.70, -0.24, 0.60), 0.040), ("armL", (0.66, -0.18, 0.60), (0.70, -0.24, 0.55), 0.036),
           ("legR", (-0.25, -0.88, 0.15), (-0.31, -0.92, 0.12), 0.034), ("legR", (-0.44, -0.92, 0.24), (-0.52, -0.88, 0.25), 0.030), ("legL", (0.42, -0.92, 0.30), (0.53, -0.86, 0.33), 0.036),
           ("legL", (0.42, -0.28, 0.20), (0.50, -0.46, 0.14), 0.055), ("legL", (0.38, -0.20, 0.34), (0.42, -0.36, 0.36), 0.050), ("tail", (0.05, 0.76, 0.29), (0.09, 0.88, 0.29), 0.042), ("torso", (0.12, 0.34, 0.12), (0.17, 0.33, 0.12), 0.05)]
TOUFFES = [((-0.09, -0.24, 0.89), 0.040), ((-0.12, -0.27, 0.80), 0.034), ((0.075, -0.33, 0.62), 0.028), ((-0.24, 0.24, 0.90), 0.045)]      # restes de poil au milieu des trous


def mince(p, names):
    """Ramène un point du corps dodu à sa place sur le corps mince, où les trous sont dessinés."""
    q = p * np.where(names == "torso", 1, 0)[:, None] * np.array([0.78, 0.78, 1]) + p * (names != "torso")[:, None]
    for s, n in SIDES:
        q[:, 0] -= s * (0.065 * (names == "arm" + n) + 0.035 * (names == "leg" + n))
    return q


def worn(p, n, g=None):
    """Distance signée au bord des trous : négative là où la trame est à nu."""
    g = g or groups(p)
    part = np.argmin([g[k] for k in PARTS], axis=0)
    names = np.array(PARTS)[part]
    snout = (part == 0) & (p[:, 1] < -0.27)
    m = mince(p, names)
    d = np.full(len(p), 1.0)

    def views(table, uv, ok):
        nonlocal d
        for zone, polys in table.items():
            where = ok & (snout if zone == "museau" else (names == zone) & ~snout)
            for poly in polys:
                d = np.where(where, np.minimum(d, poly_sd(uv, poly)), d)

    views(FACE, m[:, [0, 2]], n[:, 1] < np.where(part == 0, -0.12, -0.25))
    views(DOS, m[:, [0, 2]], n[:, 1] > 0.25)
    for s in (-1, 1):
        views(COTE[s], m[:, [1, 2]], s * n[:, 0] > 0.45)
        # Oreilles : à droite, un anneau usé autour d'une touffe ; à gauche, une tache
        o = np.linalg.norm((p - np.array([s * 0.53, 0.12, 1.44])) / np.array([1.0, 0.075, 0.105]), axis=1)
        d = np.where((part == 0) & (s * p[:, 0] > 0.46), np.minimum(d, (np.abs(o - 0.72) - 0.34) * 0.08 if s < 0 else (o - 0.62) * 0.08), d)
    for zone, a, b, r in ACCROCS:
        d = np.where(names == zone, np.minimum(d, cap(m, a, b, r + 0.022, r * 0.8 + 0.022)), d)
    d = d + (noise(p * 13 + 7) - 0.5) * 0.050 + (noise(p * 34 + 3) - 0.5) * 0.024      # bords déchiquetés
    for c, r in TOUFFES:
        d = np.maximum(d, r - np.linalg.norm(m - np.array(c), axis=1) + (noise(p * 40) - 0.5) * 0.02)
    return d


rgb = lambda *c: np.array(c) / 255
CREME = rgb(243, 236, 217)
BEIGE, NOIR, NEZ = rgb(187, 153, 118), rgb(46, 32, 24), rgb(84, 58, 42)
SMILE = lambda x: 1.115 + 1.5 * x**2


def paint(p, n):
    g = groups(p)
    dists = np.stack([g[k] for k in PARTS], 0)
    part = np.argmin(dists, axis=0)
    head = part == 0
    m = mask(p, head)
    curl = np.stack([noise(p * 9 + o) - 0.5 for o in (3, 33, 63)], 1) * 0.09
    fine, clump = noise(p * 120), noise((p + curl) * 26)
    strand = noise((p + curl) * np.array([80, 80, 34]))
    # Une seule couleur partout : seuls le poil et les ombres varient
    col = BEIGE * (0.80 + 0.17 * clump + 0.12 * strand)[:, None]
    height = 0.013 * clump + 0.006 * strand
    soft = np.clip(0.5 - m / 0.02, 0, 1)
    col = col * (1 - soft[:, None]) + BEIGE * (0.93 + 0.07 * fine + 0.05 * clump)[:, None] * soft[:, None]
    height = height * (1 - soft) + 0.003 * fine * soft
    edge = np.exp(-(m / 0.011) ** 2)                       # couture du masque
    col *= (1 - 0.34 * edge)[:, None]
    height -= 0.008 * edge
    # Trous : la trame tricotée, crème, un peu jaunie, bordée d'une ombre du poil
    w = worn(p, n, g)
    axe = np.argmax(np.abs(n), axis=1)
    u, v = np.where(axe == 0, p[:, 1], p[:, 0]), np.where(axe == 2, p[:, 1], p[:, 2])
    row = v / 0.0150
    knit = np.abs(np.sin(np.pi * (u / 0.0135 + np.abs(row - np.floor(row) - 0.5) * 0.55))) ** 0.7 * (0.5 + 0.5 * np.sin(np.pi * (row - np.floor(row))))
    cloth = CREME * (0.70 + 0.33 * knit)[:, None] * (1 - noise(p * 5 + 9)[:, None] * np.array([0.02, 0.06, 0.17]))
    # Coutures reprises à la main : milieu du ventre et du dos, avec des fils qui dépassent
    torso, sew = part == 1, np.full(len(p), 1.0)
    for x0, back in ((0.09, False), (-0.14, True), (0.29, True)):
        sew = np.where(torso & ((n[:, 1] > 0.25) if back else (n[:, 1] < -0.25)), np.minimum(sew, np.abs(p[:, 0] - x0 - 0.016 * np.sin(p[:, 2] * 95) - 0.012 * (noise(p * 30) - 0.5))), sew)
    fil = np.exp(-(sew / 0.0065) ** 2)
    ombre = np.exp(-(sew / 0.022) ** 2) * 0.22
    cloth = cloth * (1 - ombre[:, None]) * (1 - 0.55 * (fil * (0.5 + 0.5 * np.cos(p[:, 2] * 260)))[:, None])
    # Vrais petits trous : aisselle droite, poitrine
    for c, r in (((-0.255, -0.09, 0.93), 0.020), ((-0.245, -0.13, 0.885), 0.014), ((-0.15, -0.23, 0.93), 0.016), ((-0.27, 0.0, 0.90), 0.015), ((-0.21, 0.20, 0.86), 0.013)):
        q = np.linalg.norm(p * np.array([0.78, 0.78, 1]) - np.array(c), axis=1) + (noise(p * 70) - 0.5) * 0.012
        cloth = np.where((q < r)[:, None], rgb(70, 48, 36), cloth * (1 - 0.3 * np.exp(-((q - r) / 0.010) ** 2))[:, None])
    bare = np.clip(0.5 - w / 0.014, 0, 1)
    fringe = 1 - 0.20 * np.exp(-((w - 0.003) / 0.009) ** 2)
    col = (col * (1 - bare[:, None]) + cloth * bare[:, None]) * fringe[:, None]
    height = height * (1 - bare) + (0.0018 * knit + 0.003 * fil - 0.008) * bare
    # Bouche cousue, toujours fermée : un petit sourire, et le trait sous la truffe
    x, y, z = p.T
    ax, snout = np.abs(x), head & (y < -0.55)
    smile = np.where(ax < 0.20, np.abs(z - SMILE(ax)) / np.sqrt(1 + (3 * ax) ** 2), 1.0)
    mid = np.where((z < 1.27) & (z > 1.115), ax, 1.0)
    dots = 0.72 + 0.28 * np.cos(2 * np.pi * np.where(smile < mid, x, z) / 0.026)
    line = (np.exp(-(np.minimum(smile, mid) / 0.0085) ** 2) * dots * snout)[:, None]
    col = col * (1 - line) + NOIR * line
    height -= 0.004 * line[:, 0]
    # Coutures discrètes : milieu du ventre, dessous des pieds
    seam = np.exp(-(ax / 0.007) ** 2) * (part == 1) * (y < 0) * 0.6 + np.exp(-(np.abs(ax - 0.395) / 0.007) ** 2) * (part >= 4) * (part <= 5) * (y < -0.80) * 0.8
    col *= (1 - 0.22 * seam)[:, None]
    col *= (0.74 + 0.26 * np.clip(np.sort(dists, axis=0)[1] / 0.08, 0, 1))[:, None]       # ombre dans les creux
    return np.clip(col, 0, 1), height


# ------------------------------------------------------------------ poils
def build_tufts(rng):
    """Petites mèches courtes et bouclées, partout sauf sur le masque."""
    v, f = O.surface_nets(sdf, (-0.9, -1.1, -0.1), (0.9, 1.1, 2.0), 0.04)
    tri = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    count = 90000
    pick = rng.choice(len(tri), count, p=area / area.sum())
    r1, r2 = np.sqrt(rng.random((count, 1))), rng.random((count, 1))
    p = a[pick] * (1 - r1) + b[pick] * r1 * (1 - r2) + c[pick] * r1 * r2
    for _ in range(2):
        p -= gradient(p) * sdf(p)[:, None]
    g = groups(p)
    part = np.argmin([g[k] for k in PARTS], axis=0)
    p = p[(mask(p, part == 0) > 0.022) & (worn(p, gradient(p), g) > 0.016)]        # pas de mèches sur le masque ni sur les trous
    space, seen, keep = 0.036, {}, []
    for i, q in enumerate(p):
        k = tuple(np.floor(q / space).astype(int))
        if all(np.sum((p[j] - q) ** 2) > space**2 for d in np.ndindex(3, 3, 3) for j in seen.get((k[0] + d[0] - 1, k[1] + d[1] - 1, k[2] + d[2] - 1), ())):
            seen.setdefault(k, []).append(i)
            keep.append(i)
    p = p[keep]
    n, m = gradient(p), len(p)
    flow = np.array([0, 0.25, -0.8]) + np.stack([noise(p * 5 + o) - 0.5 for o in (5, 25, 45)], 1) * 3.0
    flow -= n * np.sum(flow * n, 1, keepdims=True)
    d = n * 0.24 + flow * 0.62 + rng.normal(0, 0.16, (m, 3))        # presque couchées : poil doux, pas des piquants
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.cross(d, n + rng.normal(0, 0.05, (m, 3)))
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, d)
    length, wide = rng.uniform(0.050, 0.080, m)[:, None], rng.uniform(0.016, 0.023, m)[:, None]
    K, verts, root, bend = 3, [], p - n * 0.014, flow * 0.045 - n * 0.018
    for t, w in ((0.0, 1.0), (0.78, 0.92)):
        for k in range(K):
            ang = k / K * math.tau
            verts.append(root + d * length * t + bend * t**2 + (side * math.cos(ang) + up * math.sin(ang) * 0.7) * wide * w)
    verts.append(root + d * length + bend)
    V = np.stack(verts, 1)
    V[..., 2] = np.maximum(V[..., 2], 0.006)
    base, quads, tris, quv, tuv, off = np.arange(m) * (2 * K + 1), [], [], [], [], rng.random(m)
    at = lambda u, t: np.stack([u, np.full(m, t)], 1)
    for k in range(K):
        k2, u0, u1 = (k + 1) % K, off + k * 0.05, off + (k + 1) * 0.05
        quads.append(np.stack([base + k, base + k2, base + K + k2, base + K + k], 1))
        quv.append(np.stack([at(u0, 0.02), at(u1, 0.02), at(u1, 0.6), at(u0, 0.6)], 1))
        tris.append(np.stack([base + K + k, base + K + k2, base + 2 * K], 1))
        tuv.append(np.stack([at(u0, 0.6), at(u1, 0.6), at((u0 + u1) / 2, 0.98)], 1))
    mesh = bpy.data.meshes.new("Poils")
    mesh.from_pydata(V.reshape(-1, 3).tolist(), [], np.concatenate(quads).tolist() + np.concatenate(tris).tolist())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate([np.concatenate(quv).reshape(-1, 2), np.concatenate(tuv).reshape(-1, 2)]).ravel())
    obj = bpy.data.objects.new("Poils", mesh)
    bpy.context.collection.objects.link(obj)
    w, h = 256, 64
    t = np.arange(h)[:, None] / h * np.ones((1, w))
    col1 = np.interp(np.arange(w), np.arange(0, w + 1, 4), np.append(r := rng.random(w // 4), r[0]))
    tex = BEIGE * ((0.80 + 0.22 * np.clip(t * 1.3, 0, 1)) * (0.92 + 0.13 * col1)[None])[..., None]
    mat, bs = O.material("Poils", (1, 1, 1), 0.95)
    tc = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tc.image = O.save_image("dictateur_poils", np.clip(tex, 0, 1), "sRGB")
    mat.node_tree.links.new(tc.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Specular IOR Level"].default_value = 0.1
    mesh.materials.append(mat)
    print("mèches :", m)
    return obj


# ------------------------------------------------------------------ squelette
GRIP = Vector((-0.69, -0.34, 0.52))         # la main droite tient l'épée
BLADE = Vector((-0.20, -0.16, 1)).normalized()
BONES = {
    "root": (None, (0, 0, 0), (0, 0, 0.2)),
    "hips": ("root", (0, 0.05, 0.2), (0, 0.05, 0.55)),
    "chest": ("hips", (0, 0.04, 0.55), (0, 0.03, 1.05)),
    "head": ("chest", (0, 0.05, 1.08), (0, 0.05, 1.8)),
    "tail1": ("hips", tuple(TAIL[0]), tuple(TAIL[1])),
    "tail2": ("tail1", tuple(TAIL[1]), tuple(TAIL[2])),
}
for _s, _n in SIDES:
    BONES["arm" + _n] = ("chest", (_s * 0.30, 0.02, 0.97), (_s * 0.54, -0.04, 0.74))
    BONES["forearm" + _n] = ("arm" + _n, (_s * 0.54, -0.04, 0.74), (_s * 0.64, -0.21, 0.58))
    BONES["hand" + _n] = ("forearm" + _n, (_s * 0.64, -0.21, 0.58), (_s * 0.72, -0.36, 0.46))
    BONES["leg" + _n] = ("hips", (_s * 0.25, -0.14, 0.27), (_s * 0.40, -0.58, 0.24))
    BONES["foot" + _n] = ("leg" + _n, (_s * 0.40, -0.58, 0.24), (_s * 0.43, -0.88, 0.24))
    BONES["lid" + _n] = ("head", (0, 0, 0), (0, 0, 1))        # recalé sur l'oeil
BONES["epee"] = ("handR", tuple(GRIP), tuple(GRIP + BLADE * 0.5))


def surface_at(x, z):
    y = np.linspace(-1.2, 0, 900)
    d = sdf(np.stack([np.full(900, x), y, np.full(900, z)], 1))
    hit = np.array([x, y[np.argmax(d < 0)], z])
    return Vector(hit), Vector(gradient(hit[None])[0])


def weights(p):
    """Poids par os : la partie la plus proche, puis fondu le long du membre."""
    g = groups(p)
    d = np.stack([g[k] for k in PARTS], 1)
    w = np.exp(-(d - d.min(1, keepdims=True)) / 0.035)
    w /= w.sum(1, keepdims=True)
    part = {k: w[:, i] for i, k in enumerate(PARTS)}
    step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    out, up = {"head": part["head"]}, step(p[:, 2], 0.42, 0.72)
    out["chest"], out["hips"] = part["torso"] * up, part["torso"] * (1 - up)
    for s, n in SIDES:
        along = (p - np.array([s * 0.30, 0.02, 0.97])) @ (np.array([s * 0.38, -0.31, -0.46]) / 0.673)
        fore, hand = step(along, 0.27, 0.37), step(along, 0.50, 0.58)
        out["arm" + n], out["forearm" + n], out["hand" + n] = part["arm" + n] * (1 - fore), part["arm" + n] * fore * (1 - hand), part["arm" + n] * hand
        foot = step(-p[:, 1], 0.50, 0.64)
        out["leg" + n], out["foot" + n] = part["leg" + n] * (1 - foot), part["leg" + n] * foot
    t = step(p[:, 1], 0.55, 0.67)
    out["tail1"], out["tail2"] = part["tail"] * (1 - t), part["tail"] * t
    return out


def add_details():
    """Yeux, paupières, truffe et épée."""
    objs = []

    def finish(o, bone, mat):
        o.data.materials.append(mat)
        o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, "REPLACE")
        objs.append(o)

    def ball(center, nrm, r, bone, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14)
        o = bpy.context.object
        o.scale, o.rotation_euler, o.location = r, nrm.to_track_quat("Z", "Y").to_euler(), center
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        finish(o, bone, mat)

    black, shine = O.material("Oeil", (0.006, 0.005, 0.005), 0.06)[0], O.material("Reflet", (0.95, 0.95, 0.95), 0.3)[0]
    lid = O.material("Paupiere", (0.60, 0.43, 0.245), 0.95)[0]
    nose = O.material("Truffe", (0.075, 0.038, 0.022), 0.38)[0]
    for s, n in SIDES:
        hit, nrm = surface_at(s * EYE[0], EYE[1])
        nrm = nrm.lerp(Vector((0, -1, 0)), 0.5).normalized()
        ball(hit + nrm * 0.024, nrm, (0.070, 0.074, 0.052), "head", black)
        ball(hit + nrm * 0.066 + Vector((-0.022, 0, 0.024)), nrm, (0.017, 0.017, 0.008), "head", shine)
        ball(hit + nrm * 0.024, nrm, (0.080, 0.084, 0.064), "lid" + n, lid)
        c = hit + nrm * 0.012
        BONES["lid" + n] = ("head", tuple(c), tuple(c + nrm * 0.2))
    hit, nrm = surface_at(0, NOSE[2])
    ball(hit + nrm * 0.004, nrm.lerp(Vector((0, -1, 0)), 0.3).normalized(), (0.088, 0.070, 0.050), "head", nose)

    # L'épée en briques : une plaque de 1 x 8, garde en deux rondelles rouges translucides sur le troisième plot. u : taille d'un plot
    u = 0.165
    white = O.material("Plaque", (0.90, 0.90, 0.88), 0.25)[0]
    red, b = O.material("Rondelle", (0.70, 0.008, 0.015), 0.08)
    b.inputs["Alpha"].default_value = 0.6
    red.surface_render_method = "BLENDED"
    axis = Vector((1, 0, 0))
    axis = (axis - BLADE * axis.dot(BLADE)).normalized()     # côté des plots : sur le côté, la garde se voit de dos et de face
    M = Matrix((axis, BLADE.cross(axis), BLADE)).transposed().to_4x4()
    M.translation = GRIP - BLADE * u * 1.0

    def place(o, bone, mat):
        o.data.transform(M @ Matrix.Diagonal((u, u, u, 1)))
        finish(o, bone, mat)

    def box(sx, sy, sz, x, y, z):
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)))
        place(o, "epee", white)

    def turn(profile, x, z, mat, seg=20):
        verts, faces, k = [], [], len(profile)
        for i in range(seg):
            a = i / seg * math.tau
            verts += [(x + h, r * math.cos(a), z + r * math.sin(a)) for r, h in profile]
        for i in range(seg):
            j = (i + 1) % seg
            faces += [(i * k + q, j * k + q, j * k + q + 1, i * k + q + 1) for q in range(k - 1)]
        me = bpy.data.meshes.new("Tour")
        me.from_pydata(verts, [], faces)
        me.uv_layers.new(name="UVMap")
        o = bpy.data.objects.new("Tour", me)
        bpy.context.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        place(o, "epee", mat)

    box(0.12, 1, 8, 0.14, 0, 4)
    for s in (-1, 1):
        box(0.4, 0.15, 8, 0, s * 0.425, 4)
        box(0.4, 1, 0.15, 0, 0, 4 + s * 3.925)
    for i in range(8):
        turn([(0.001, 0.4), (0.29, 0.4), (0.30, 0.38), (0.30, 0.18)], 0, i + 0.5, white, 16)
    ronde = [(0.27, 0), (0.4, 0), (0.4, 0.2), (0.5, 0.2), (0.5, 0.4), (0.3, 0.4), (0.3, 0.6), (0.2, 0.6), (0.2, 0.3), (0.27, 0.3), (0.27, 0)]
    turn(ronde, 0.2, 2.5, red)
    turn(ronde, -0.6, 2.5, red)
    return objs


def rig(obj, tufts):
    for o in (obj, tufts):
        P = np.array([v.co for v in o.data.vertices])
        if o is tufts:                      # une mèche suit sa racine d'un bloc
            P = np.repeat(P.reshape(-1, 7, 3)[:, :3].mean(1), 7, 0)
        for name, vals in weights(P).items():
            vg = o.vertex_groups.new(name=name)
            for i in np.nonzero(vals > 0.01)[0]:
                vg.add([int(i)], float(vals[i]), "REPLACE")
    details = add_details()
    bpy.ops.object.select_all(action="DESELECT")
    for o in details + [tufts, obj]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    arm = bpy.data.objects.new("DictateurRig", bpy.data.armatures.new("DictateurRig"))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, a, b) in BONES.items():
        e = arm.data.edit_bones.new(name)
        e.head, e.tail = a, b
        if parent:
            e.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = arm
    obj.modifiers.new("Armature", "ARMATURE").object = arm
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    return arm


# ------------------------------------------------------------------ animations
def pose(arm, frame, rot=None, loc=(0, 0, 0), squash=1.0, lids=0.0, epee=1.0):
    """rot : {os: (x, y, z)} en degrés, axes du monde. lids : 1 = yeux clos. epee : taille de l'épée."""
    rot = rot or {}
    size = {"lidR": max(lids, 0.01), "lidL": max(lids, 0.01), "epee": epee}
    for b in arm.pose.bones:
        b.rotation_mode = "QUATERNION"
        x, y, z = (math.radians(v) for v in rot.get(b.name, (0, 0, 0)))
        q = Quaternion((1, 0, 0), x) @ Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y)
        rest = b.bone.matrix_local.to_quaternion()
        b.rotation_quaternion = rest.inverted() @ q @ rest
        b.location = rest.inverted() @ Vector(loc if b.name == "root" else (0, 0, 0))
        b.scale = (squash**-0.5, squash, squash**-0.5) if b.name == "root" else (size.get(b.name, 1.0),) * 3
        for k in ("rotation_quaternion", "location", "scale"):
            b.keyframe_insert(k, frame=frame)


def animate(arm):
    arm.animation_data_create()

    def action(name, keys):
        a = bpy.data.actions.new(name)
        a.use_fake_user = True
        arm.animation_data.action = a
        for frame, kw in keys:
            pose(arm, frame, **kw)

    def arms(rx=0, out=0, tilt=0):
        """rx < 0 : bras vers l'avant et le haut ; out > 0 : écartés et levés ; tilt : l'épée se redresse d'autant."""
        return {"armR": (rx, out, 0), "armL": (rx, -out, 0), "epee": (-rx, -out + tilt, 0)}

    legs = lambda rx=0, spread=0: {"legR": (rx, 0, -spread), "legL": (rx, 0, spread)}

    idle = []
    for i in range(9):                        # il respire, balance la tête et cligne des yeux
        s, c = math.sin(i / 8 * math.tau), math.cos(i / 8 * math.tau)
        idle.append((i * 8, dict(rot={**arms(3 * s, 2 * s), **legs(-1.5 - 1.5 * s), "head": (2 * c, 3 * s, 4 * s), "chest": (1.2 * s, 0, 0), "tail1": (0, 0, 14 * s), "tail2": (0, 0, 14 * c)}, squash=1 + 0.012 * s)))
    idle += [(45, dict(idle[5][1], lids=1.0)), (48, dict(idle[6][1])), (42, dict(idle[5][1]))]
    action("Idle", sorted({f: (f, k) for f, k in idle}.values(), key=lambda k: k[0]))

    crouch = dict(rot={**arms(10, 0), **legs(-8), "hips": (8, 0, 0), "head": (6, 0, 0)}, squash=0.82)
    action("Run", [(0, crouch), (3, dict(rot={**arms(-10, 14), **legs(-6), "hips": (8, 0, 0), "head": (-5, 0, 0), "tail1": (10, 0, 0)}, loc=(0, 0, 0.12), squash=1.11)),
                   (7, dict(rot={**arms(-25, 34), **legs(-18, 5), "tail1": (-14, 0, 0)}, loc=(0, 0, 0.42), squash=1.03)),
                   (11, dict(rot={**arms(-15, 26), **legs(-12, 5), "hips": (-4, 0, 0), "head": (4, 0, 0), "tail1": (-22, 0, 0)}, loc=(0, 0, 0.24), squash=1.05)),
                   (14, dict(rot={**arms(5, 5), "head": (7, 0, 0)}, squash=0.94)), (16, crouch)])
    action("Jump", [(0, dict(rot={**arms(12), **legs(-8), "hips": (7, 0, 0)}, squash=0.77)),
                    (4, dict(rot={**arms(-20, 88), **legs(22), "head": (-10, 0, 0), "tail1": (16, 0, 0)}, squash=1.14)),
                    (12, dict(rot={**arms(-15, 74), **legs(10, 4), "head": (-8, 0, 0)}, squash=1.03))])
    fall = lambda k: dict(rot={**arms(-15, 64 + 12 * k), **legs(-18 - 6 * k, 6), "head": (9, 0, 0), "tail1": (-26, 0, 0), "tail2": (-12 - 8 * k, 0, 0)}, squash=1.03)
    action("Fall", [(0, fall(0)), (4, fall(1)), (8, fall(0))])
    action("Land", [(0, dict(rot={**arms(-8, 12), **legs(-5, 8), "hips": (9, 0, 0), "head": (11, 0, 0)}, squash=0.68)), (4, dict(rot={**arms(0, 5), **legs(-6)}, squash=1.07)), (9, dict())])

    # Feu ! Il lève l'épée, puis la pointe devant lui : le missile part de la rampe du kart
    action("Throw", [(0, dict()), (4, dict(rot={"armR": (-15, 100, 0), "epee": (0, -88, 0), "armL": (0, -20, 0), "chest": (-6, 0, -10), "head": (-8, 0, 6)})),
                     (8, dict(rot={"armR": (0, 62, 78), "epee": (0, -128, 0), "armL": (0, -12, 0), "chest": (8, 0, 14), "head": (0, 0, -12)})),
                     (12, dict(rot={"armR": (0, 60, 74), "epee": (0, -126, 0), "chest": (6, 0, 12), "head": (0, 0, -10)})), (19, dict())])

    # Coup d'épée : il s'arme à sa droite et balaie tout devant lui, de droite à gauche ; l'épée grandit (impact vers la frame 7)
    cut = lambda z, chest, size, head=0: dict(rot={"armR": (0, 50, z), "epee": (0, -138, 0), "chest": (6, 0, chest), "hips": (4, 0, chest * 0.3), "armL": (0, -28, 0), "head": (0, 0, head)}, epee=size)
    action("Epee", [(0, dict()), (4, cut(-34, -34, 1.35, 22)), (6, cut(20, -4, 2.2, 6)), (8, cut(82, 26, 2.4, -14)), (10, cut(112, 42, 2.1, -26)), (13, cut(108, 38, 1.3, -20)), (19, dict())])


# ------------------------------------------------------------------ assemblage
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = O.build_mesh("Dictateur", sdf, (-0.95, -1.15, -0.1), (0.95, 1.15, 2.05), CELL)
    O.bake(obj, "dictateur", gradient, paint)
    arm = rig(obj, build_tufts(np.random.default_rng(5)))
    obj.data.calc_loop_triangles()
    print("maillage :", len(obj.data.vertices), "sommets,", len(obj.data.loop_triangles), "triangles")
    bpy.context.scene.render.fps = 30
    animate(arm)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (obj, arm):
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True, export_animation_mode="ACTIONS",
                              export_image_format="JPEG", export_jpeg_quality=88, export_yup=True)
    print("glb :", round(os.path.getsize(GLB) / 1e6, 2), "Mo ;", [a.name for a in bpy.data.actions])

    O.stage()
    sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = 640
    use = lambda n, f: (setattr(arm.animation_data, "action", bpy.data.actions[n]), sc.frame_set(f))
    use("Idle", 0)
    T = (0, -0.1, 0.95)
    for name, ang, h, dist in (("face", 0, 1.9, 5.2), ("trois_quarts", 40, 1.7, 5.2), ("profil", 90, 1.2, 5.2), ("dos", 180, 1.9, 5.2), ("autre_profil", -90, 1.4, 5.2), ("dos_trois_quarts", 145, 1.9, 5.2)):
        O.shot(OUT, name, ang, h, dist, T)
    O.shot(OUT, "visage", 12, 1.6, 2.9, (0, -0.3, 1.38))
    for name, frame in (("Epee", 4), ("Epee", 7), ("Epee", 10), ("Throw", 4), ("Throw", 9), ("Jump", 5)):
        use(name, frame)
        O.shot(OUT, f"anim_{name.lower()}_{frame}", 25, 2.1, 7.5, T)
    use("Idle", 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "dictateur.blend"))


main()
