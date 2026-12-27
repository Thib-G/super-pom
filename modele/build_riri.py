"""Construit Riri (le hérisson en peluche) : forme, texture, mèches, squelette, animations, export.

  blender --background --python-exit-code 1 --python modele/build_riri.py

Repère Blender : Z en haut, Riri regarde vers -Y, sa droite est en -X. Il mesure ~2,4 de haut (Pom : 1,85).
Produit : modele/riri.blend, modele/textures/riri_*.png, modele/rendus_riri/*.png, public/models/riri.glb
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import outils as O
from outils import cap, ell, noise, poly_sd, smin

OUT = os.path.join(HERE, "rendus_riri")
GLB = os.path.join(os.path.dirname(HERE), "public", "models", "riri.glb")
os.makedirs(OUT, exist_ok=True)
CELL = 0.042
smax = lambda a, b, k: -smin(-a, -b, k)
SIDES = ((-1, "R"), (1, "L"))
EYE = (0.47, 1.63)          # x, z


# ------------------------------------------------------------------ forme
def ear_space(p, s):
    """Repère de l'oreille : inclinée vers l'extérieur, un peu repliée vers l'avant."""
    q = p - np.array([s * 0.86, -0.62, 1.86])
    a, b = math.radians(28) * s, math.radians(-18)
    x, z = q[..., 0] * math.cos(a) - q[..., 2] * math.sin(a), q[..., 0] * math.sin(a) + q[..., 2] * math.cos(a)
    y, z = q[..., 1] * math.cos(b) - z * math.sin(b), q[..., 1] * math.sin(b) + z * math.cos(b)
    return np.stack([x, y, z], -1)


def groups(p):
    g = {}
    body = smin(ell(p, (0, 0.12, 1.10), (1.28, 1.26, 1.08)), ell(p, (0, -0.52, 1.10), (1.00, 0.70, 0.88)), 0.2)
    g["body"] = smax(body, 0.03 - p[..., 2], 0.12)
    muzzle = cap(p * np.array([1 / 1.24, 1, 1]), (0, -1.00, 1.23), (0, -1.60, 1.36), 0.47, 0.27)     # plus large que haut
    g["muzzle"] = smin(muzzle, ell(p, (0, -1.79, 1.46), (0.25, 0.11, 0.15)), 0.05)
    for s, n in SIDES:
        q = ear_space(p, s)
        g["cup" + n] = ell(q, (0, -0.10, -0.02), (0.155, 0.115, 0.075))
        g["ear" + n] = smax(ell(q, (0, 0, 0), (0.235, 0.125, 0.185)), -g["cup" + n], 0.03)
        g["hand" + n] = cap(p, (s * 0.93, -0.74, 0.86), (s * 0.95, -1.08, 0.50), 0.115, 0.135)
        toes = smin(ell(p, (s * 0.40, -1.20, 0.165), (0.155, 0.19, 0.165)), ell(p, (s * 0.655, -1.17, 0.16), (0.15, 0.18, 0.16)), 0.025)
        g["foot" + n] = smin(toes, ell(p, (s * 0.53, -0.95, 0.175), (0.26, 0.29, 0.175)), 0.05)
    return g


PARTS = ["body", "muzzle", "earR", "earL", "handR", "handL", "footR", "footL"]


def sdf(p):
    g = groups(p)
    d = smin(g["body"], g["muzzle"], 0.05)
    for n in PARTS[2:]:
        d = smin(d, g[n], 0.02)
    return d


gradient = lambda p: O.gradient(sdf, p)

# ------------------------------------------------------------------ zones, relevées sur les photos
_half = [(0.0, 1.79), (0.10, 1.82), (0.24, 1.90), (0.46, 1.93), (0.68, 1.80), (0.84, 1.58), (0.90, 1.30), (0.88, 1.02), (0.84, 0.78), (0.80, 0.60), (0.70, 0.36), (0.62, 0.15), (0.62, -0.5)]
FACE = _half + [(-x, z) for x, z in reversed(_half[1:])]      # pointe de poils au milieu du front
SMILE = lambda x: 1.135 + 1.05 * x**2


def furry(p, part):
    """Distance signée au bord du pelage : positive dans le pelage."""
    face = np.where(p[:, 1] < -0.30, poly_sd(p[:, [0, 2]], FACE), 1.0)
    # Dessous : le blanc s'arrête à l'arrière des pieds, en léger arrondi ; derrière, tout est en poils
    low = np.clip((0.75 - p[:, 2]) / 0.45, 0, 1)
    face = np.maximum(face, p[:, 1] + 0.30 + low * (0.36 + 0.25 * p[:, 0] ** 2))
    return np.where(part == 0, face, -1.0)


rgb = lambda *c: np.array(c) / 255
CREAM, BELLY, VELOUR, DARK, UNDER = rgb(247, 236, 215), rgb(251, 238, 215), rgb(219, 191, 163), rgb(66, 40, 32), rgb(70, 47, 38)


def paint(p, n):
    """Couleur sRGB et relief en chaque point de la surface."""
    g = groups(p)
    dists = np.stack([g[k] for k in PARTS], 0)
    part = np.argmin(dists, axis=0)
    wob = np.stack([noise(p * 22 + o) - 0.5 for o in (0, 40, 80)], 1) * 0.05
    fur = np.clip(0.5 + furry(p + wob, part) / 0.02, 0, 1)
    curl = np.stack([noise(p * 11 + o) - 0.5 for o in (3, 33, 63)], 1) * 0.06
    fine, clump = noise(p * 130), noise((p + curl) * 34)
    strand = noise((p + curl) * np.array([95, 95, 30]))

    # Visage bouclé, ventre plus blanc sous la couture
    t = np.clip((0.74 - p[:, 2]) / 0.05 + 0.5, 0, 1)[:, None]
    col = (CREAM * (1 - t) + BELLY * t) * (0.80 + 0.03 * t[:, 0] + 0.20 * clump + 0.12 * strand)[:, None]
    col *= (1 - 0.10 * np.exp(-((p[:, 2] - 0.74) / 0.03) ** 2))[:, None]          # pli sous la couture
    height = (0.012 * clump + 0.006 * strand) * (1 + 0.4 * t[:, 0])
    # Velours ras : museau, mains, pieds
    soft = (part == 1) | (part >= 4)
    col[soft] = (VELOUR * (0.93 + 0.12 * fine + 0.04 * clump)[:, None])[soft]
    height[soft] = (0.0016 * fine)[soft]
    # Oreilles brunes, intérieur beige
    for i, k in ((2, "cupR"), (3, "cupL")):
        m = part == i
        inner = (g[k] < 0.008)[:, None]
        col[m] = np.where(inner, VELOUR * 1.04, DARK * 1.1)[m] * (0.80 + 0.35 * fine[m])[:, None]
        height[m] = 0.004 * fine[m]
    # Truffe en tissu brun
    x, y, z = p.T
    tip = np.abs((p + wob * 0.15 - (0, -1.85, 1.475)) / (0.29, 0.30, 0.17))
    nose = np.clip(0.5 - ((tip ** (1.6, 2, 1.6)).sum(1) - 1) * 0.10 / 0.008, 0, 1) * (part == 1)
    col = col * (1 - nose[:, None]) + DARK * (0.70 + 0.55 * fine)[:, None] * nose[:, None]
    height += nose * 0.005 * (0.5 + fine)
    # Bouche : ligne sous la truffe et sourire ; couture du dessus du museau
    snout = (part == 1) & (y < -1.0)
    ax = np.abs(x)
    smile = np.where(ax < 0.37, np.abs(z - SMILE(ax)) / np.sqrt(1 + (2.1 * ax) ** 2), 1.0)
    mid = np.where((z < 1.32) & (z > 1.135) & (y < -1.5), ax, 1.0)
    dots = 0.75 + 0.25 * np.cos(2 * np.pi * np.where(smile < mid, x, z) / 0.03)
    line = (np.exp(-(np.minimum(smile, mid) / 0.0095) ** 2) * dots * snout * (z < 1.35))[:, None]
    col = col * (1 - line) + DARK * 0.6 * line
    seam = (np.exp(-(ax / 0.007) ** 2) * snout * (z > 1.6) + np.exp(-(np.abs(ax - 0.53) / 0.008) ** 2) * (part >= 6) * (y < -1.0) * 0.8) * (1 - nose)
    col *= (1 - 0.22 * seam)[:, None]
    height -= 0.004 * seam
    # Points de couture sombres : fente des orteils, deux griffes sous la main droite
    toe = np.exp(-(np.abs(ax - 0.53) / 0.009) ** 2) * (part >= 6) * (y < -1.12) * (z > 0.10)
    along, under = -0.69 * (y + 0.74) - 0.73 * (z - 0.86), 0.73 * (y + 0.74) - 0.69 * (z - 0.86)
    claw = np.exp(-(np.minimum(np.abs(x + 0.995), np.abs(x + 0.90)) / 0.009) ** 2) * (part == 4) * (under > 0) * (along > 0.36) * (along < 0.58)
    stitch = np.clip(0.75 * toe + 0.9 * claw, 0, 1)[:, None]
    col = col * (1 - stitch) + DARK * 0.8 * stitch
    # Sous les mèches : fourrure brun foncé
    col = col * (1 - fur[:, None]) + UNDER * (0.65 + 0.75 * strand)[:, None] * fur[:, None]
    height = height * (1 - fur) + fur * 0.012 * strand
    col *= (0.70 + 0.30 * np.clip(np.sort(dists, axis=0)[1] / 0.09, 0, 1))[:, None]       # ombre dans les creux
    return np.clip(col, 0, 1), height


# ------------------------------------------------------------------ mèches
def build_tufts(rng):
    """Mèches coniques, brun foncé à la racine et claires à la pointe, couchées vers l'arrière."""
    v, f = O.surface_nets(sdf, (-1.6, -2.1, -0.1), (1.6, 1.6, 2.4), 0.05)
    tri = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(tri), 140000, p=area / area.sum())
    r1, r2 = np.sqrt(rng.random((140000, 1))), rng.random((140000, 1))
    p = a[pick] * (1 - r1) + b[pick] * r1 * (1 - r2) + c[pick] * r1 * r2
    for _ in range(2):
        p -= gradient(p) * sdf(p)[:, None]
    g = groups(p)
    part = np.argmin([g[k] for k in PARTS], axis=0)
    clear = (np.min([g[k] for k in PARTS[2:]], axis=0) > 0.03) & (np.minimum(g["handR"], g["handL"]) > 0.09)
    p = p[(furry(p, part) > 0.0) & clear]
    space, seen, keep = 0.040, {}, []           # espacement régulier
    for i, q in enumerate(p):
        k = tuple(np.floor(q / space).astype(int))
        if all(np.sum((p[j] - q) ** 2) > space**2 for d in np.ndindex(3, 3, 3) for j in seen.get((k[0] + d[0] - 1, k[1] + d[1] - 1, k[2] + d[2] - 1), ())):
            seen.setdefault(k, []).append(i)
            keep.append(i)
    p = p[keep]
    n = gradient(p)
    m = len(p)
    flow = np.array([0, 0.75, -0.55]) + np.stack([noise(p * 2.2 + o) - 0.5 for o in (5, 25, 45)], 1) * 1.1
    flow -= n * np.sum(flow * n, 1, keepdims=True)
    flat = np.clip((0.16 - p[:, 2]) / 0.10, 0, 1)[:, None]          # près du sol, elles se couchent
    d = n * (0.85 - 0.75 * flat) + flow * 0.62 + rng.normal(0, 0.20, (m, 3)) * (1 - 0.6 * flat)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    side = np.cross(d, n + rng.normal(0, 0.05, (m, 3)))
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, d)
    length = (rng.uniform(0.14, 0.25, m) * np.clip(0.55 + p[:, 2], 0.6, 1))[:, None]
    wide = rng.uniform(0.016, 0.025, m)[:, None]
    K = 3
    verts, uvs = [], []
    root = p - n * 0.02
    bend = flow * 0.05 - np.array([0, 0, 0.012])
    off = rng.random(m)
    for ring, (t, w) in enumerate(((0.0, 0.9), (0.90, 0.85))):
        for k in range(K):
            ang = k / K * math.tau
            verts.append(root + d * length * t + bend * t**2 + (side * math.cos(ang) + up * math.sin(ang) * 0.8) * wide * w)
    verts.append(root + d * length + bend)
    V = np.stack(verts, 1)
    V[..., 2] = np.maximum(V[..., 2], 0.015)
    quads, tris, quv, tuv = [], [], [], []
    base = np.arange(m) * (2 * K + 1)
    for k in range(K):
        k2 = (k + 1) % K
        u0, u1 = off + k * 0.06, off + (k + 1) * 0.06
        quads.append(np.stack([base + k, base + k2, base + K + k2, base + K + k], 1))
        quv.append(np.stack([np.stack([u0, 0 * u0 + 0.02], 1), np.stack([u1, 0 * u0 + 0.02], 1), np.stack([u1, 0 * u0 + 0.68], 1), np.stack([u0, 0 * u0 + 0.68], 1)], 1))
        tris.append(np.stack([base + K + k, base + K + k2, base + 2 * K], 1))
        tuv.append(np.stack([np.stack([u0, 0 * u0 + 0.68], 1), np.stack([u1, 0 * u0 + 0.68], 1), np.stack([(u0 + u1) / 2, 0 * u0 + 0.98], 1)], 1))
    mesh = bpy.data.meshes.new("Meches")
    mesh.from_pydata(V.reshape(-1, 3).tolist(), [], np.concatenate(quads).tolist() + np.concatenate(tris).tolist())
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate([np.concatenate(quv).reshape(-1, 2), np.concatenate(tuv).reshape(-1, 2)]).ravel())
    obj = bpy.data.objects.new("Meches", mesh)
    bpy.context.collection.objects.link(obj)

    w, h = 512, 128
    u, t = np.meshgrid(np.arange(w) / w, np.arange(h) / h)
    col1 = np.interp(np.arange(w), np.arange(0, w + 1, 4), np.append(r := rng.random(w // 4), r[0]))   # brins, raccord en u
    k = np.clip(t + (col1[None] - 0.5) * 0.30, 0, 1)
    stops = [0, 0.22, 0.46, 0.66, 1]
    cols = np.array([rgb(50, 32, 26), rgb(72, 48, 38), rgb(146, 114, 92), rgb(222, 203, 184), rgb(250, 241, 232)])
    tex = np.stack([np.interp(k, stops, cols[:, i]) for i in range(3)], -1) * (0.84 + 0.30 * np.roll(col1, 9))[None, :, None]
    mat, bs = O.material("Meches", (1, 1, 1), 0.9)
    tc = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tc.image = O.save_image("riri_meches", np.clip(tex, 0, 1), "sRGB")
    mat.node_tree.links.new(tc.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Specular IOR Level"].default_value = 0.15
    mesh.materials.append(mat)
    print("mèches :", m)
    return obj


# ------------------------------------------------------------------ squelette
def surface_at(x, z):
    y = np.linspace(-2.2, 0, 1200)
    d = sdf(np.stack([np.full(1200, x), y, np.full(1200, z)], 1))
    hit = np.array([x, y[np.argmax(d < 0)], z])
    return Vector(hit), Vector(gradient(hit[None])[0])


BONES = {
    "root": (None, (0, 0, 0), (0, 0, 0.25)),
    "body": ("root", (0, 0.10, 0.25), (0, 0.10, 1.30)),
    "snout": ("body", (0, -1.00, 1.24), (0, -1.60, 1.37)),
    "mouth": ("snout", (0, -1.62, 1.12), (0, -1.90, 1.12)),
}
for _s, _n in SIDES:
    BONES["ear" + _n] = ("body", (_s * 0.80, -0.58, 1.70), (_s * 0.93, -0.62, 2.10))
    BONES["hand" + _n] = ("body", (_s * 0.93, -0.74, 0.86), (_s * 0.95, -1.08, 0.50))
    BONES["foot" + _n] = ("root", (_s * 0.53, -0.85, 0.17), (_s * 0.53, -1.30, 0.17))
    BONES["lid" + _n] = ("body", (_s * EYE[0], -1.0, EYE[1]), (_s * EYE[0], -1.2, EYE[1]))    # recalé sur l'oeil


def weights(p):
    g = groups(p)
    d = np.stack([g[k] for k in PARTS], 1)
    w = np.exp(-(d - d.min(1, keepdims=True)) / 0.05)
    w /= w.sum(1, keepdims=True)
    return {b: w[:, i] for i, b in enumerate(["body", "snout", "earR", "earL", "handR", "handL", "footR", "footL"])}


def add_details():
    """Yeux, paupières, bouche ouverte (cachée au repos), étiquettes."""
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

    def ribbon(points, radii, bone, mat, flat=1.0, sides=6):
        """Tube le long d'une ligne ; flat < 1 l'aplatit (étiquette)."""
        pts = [Vector(q) for q in points]
        verts, faces = [], []
        for i, q in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            a = t.cross(Vector((0, 1, 0.01))).normalized()
            b = t.cross(a)
            verts += [q + (a * math.cos(k / sides * math.tau) + b * math.sin(k / sides * math.tau) * flat) * radii[i] for k in range(sides)]
        for i in range(len(pts) - 1):
            faces += [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for k in range(sides)]
        faces += [tuple(range(sides))[::-1], tuple(range((len(pts) - 1) * sides, len(pts) * sides))]
        me = bpy.data.meshes.new("Detail")
        me.from_pydata([tuple(v) for v in verts], [], faces)
        me.uv_layers.new(name="UVMap")
        o = bpy.data.objects.new("Detail", me)
        bpy.context.collection.objects.link(o)
        finish(o, bone, mat)

    amber, black = O.material("Oeil", (0.060, 0.020, 0.012), 0.15)[0], O.material("Pupille", (0.004, 0.004, 0.005), 0.05)[0]
    lid = O.material("Paupiere", (0.78, 0.60, 0.42), 0.95)[0]
    thread = O.material("Fil", (0.030, 0.014, 0.010), 0.8)[0]
    label = O.material("Etiquette", (0.72, 0.68, 0.62), 0.7)[0]
    wisp = O.material("Brin", (0.72, 0.52, 0.30), 0.9)[0]
    gum, tongue = O.material("Bouche", (0.022, 0.004, 0.005), 1.0)[0], O.material("Langue", (0.62, 0.17, 0.17), 0.5)[0]
    for s, n in SIDES:
        hit, nrm = surface_at(s * EYE[0], EYE[1])
        nrm = nrm.lerp(Vector((0, -1, 0)), 0.45).normalized()
        ball(hit + nrm * 0.010, nrm, (0.128, 0.128, 0.070), "body", amber)
        ball(hit + nrm * 0.040, nrm, (0.101, 0.101, 0.056), "body", black)
        ball(hit + nrm * 0.012, nrm, (0.140, 0.140, 0.094), "lid" + n, lid)
        side = nrm.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(nrm)
        arc = []
        for t in np.linspace(-1, 1, 9):
            u, v = 0.115 * t, -0.055 + 0.045 * t * t
            arc.append(hit + nrm * (0.014 + 0.094 * math.sqrt(1 - (u / 0.14) ** 2 - (v / 0.14) ** 2)) + side * u + up * v)
        ribbon(arc, [0.006] + [0.010] * 7 + [0.006], "lid" + n, thread)
        c = hit + nrm * 0.012
        BONES["lid" + n] = ("body", tuple(c), tuple(c + nrm * 0.2))
    hit, nrm = surface_at(0, 1.17)
    ball(hit - nrm * 0.085, nrm, (0.200, 0.170, 0.115), "mouth", gum)
    ball(hit - nrm * 0.070 + Vector((0, 0.020, -0.035)), nrm, (0.125, 0.095, 0.118), "mouth", tongue)
    BONES["mouth"] = ("snout", tuple(hit), tuple(hit + nrm * 0.2))
    # Petit bout clair dans l'oreille gauche, étiquette de tissu à l'arrière
    ribbon([(0.93, -0.72, 1.81), (1.00, -0.785, 1.82), (1.08, -0.82, 1.85)], [0.018, 0.024, 0.006], "earL", wisp, 0.5)
    ribbon([(0.52, 1.08, 0.62), (0.56, 1.30, 0.56), (0.60, 1.46, 0.44), (0.66, 1.54, 0.28)], [0.10, 0.105, 0.105, 0.10], "body", label, 0.08, 8)
    return objs


def rig(obj, tufts):
    for o in (obj, tufts):
        w = weights(np.array([v.co for v in o.data.vertices]))
        for name, vals in w.items():
            if o is tufts and name != "body":
                continue
            vg = o.vertex_groups.new(name=name)
            vals = np.ones(len(vals)) if o is tufts else vals
            for i in np.nonzero(vals > 0.01)[0]:
                vg.add([int(i)], float(vals[i]), "REPLACE")
    details = add_details()
    bpy.ops.object.select_all(action="DESELECT")
    for o in details + [tufts, obj]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    arm = bpy.data.objects.new("RiriRig", bpy.data.armatures.new("RiriRig"))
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
def pose(arm, frame, rot=None, loc=(0, 0, 0), squash=1.0, mouth=0.0, lids=0.0, move=None, size=None):
    """rot : {os: (x, y, z)} en degrés, axes du monde ; X positif penche vers l'avant.
    move : {os: déplacement}, size : {os: taille}. mouth et lids : 0 = fermée / ouvertes, 1 = ouverte / closes."""
    rot, move, size = rot or {}, move or {}, dict(size or {})
    size["mouth"] = max(mouth, 0.01)
    size["lidR"] = size["lidL"] = max(lids, 0.01)
    for b in arm.pose.bones:
        b.rotation_mode = "QUATERNION"
        x, y, z = (math.radians(v) for v in rot.get(b.name, (0, 0, 0)))
        q = Quaternion((1, 0, 0), x) @ Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y)
        rest = b.bone.matrix_local.to_quaternion()
        b.rotation_quaternion = rest.inverted() @ q @ rest
        b.location = rest.inverted() @ Vector(loc if b.name == "root" else move.get(b.name, (0, 0, 0)))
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

    def limbs(hands=0, feet=0, ears=0, spread=0):
        """hands < 0 : mains vers l'avant et le haut ; feet > 0 : pieds baissés ; ears > 0 : oreilles vers l'avant."""
        return {"handR": (hands, spread, 0), "handL": (hands, -spread, 0), "footR": (feet, 0, 0), "footL": (feet, 0, 0), "earR": (ears, 0, 0), "earL": (ears, 0, 0)}

    idle = []
    for i in range(9):                        # respire, renifle, cligne des yeux
        s, c = math.sin(i / 8 * math.tau), math.cos(i / 8 * math.tau)
        idle.append((i * 9, dict(rot={**limbs(5 * s, 0, 4 * c), "body": (0.8 * s, 1.2 * s, 0), "snout": (4 * math.sin(i / 8 * math.tau * 2), 0, 3 * s)}, squash=1 + 0.012 * s)))
    idle += [(f, dict(idle[5][1], lids=l)) for f, l in ((47, 1.0),)]
    idle.append((49, dict(idle[5][1])))
    action("Idle", sorted(idle, key=lambda k: k[0]))

    crouch = dict(rot={**limbs(14, 0, -8), "body": (5, 0, 0), "snout": (4, 0, 0)}, squash=0.82)
    air = {"footR": (0, 0.05, -0.02), "footL": (0, 0.05, -0.02)}
    action("Run", [(0, crouch),
                   (3, dict(rot={**limbs(-10, 10, 10), "body": (-7, 0, 0), "snout": (-4, 0, 0)}, loc=(0, 0, 0.12), squash=1.10)),
                   (7, dict(rot={**limbs(-45, 24, -10, 14), "body": (-2, 0, 0), "snout": (3, 0, 0)}, loc=(0, 0, 0.44), squash=1.03, move=air)),
                   (11, dict(rot={**limbs(-30, 8, -20, 14), "body": (5, 0, 0), "snout": (2, 0, 0)}, loc=(0, 0, 0.24), squash=1.05, move=air)),
                   (14, dict(rot={**limbs(0, 0, 10), "body": (4, 0, 0)}, squash=0.93)), (16, crouch)])
    action("Jump", [(0, dict(rot={**limbs(15), "body": (5, 0, 0)}, squash=0.74)),
                    (4, dict(rot={**limbs(-80, 40, 12, 18), "body": (-9, 0, 0), "snout": (-8, 0, 0)}, squash=1.14)),
                    (12, dict(rot={**limbs(-65, 28, 4, 18), "body": (-5, 0, 0), "snout": (-4, 0, 0)}, squash=1.03))])
    fall = lambda k: dict(rot={**limbs(-85 - 14 * k, 18 + 10 * k, -24 - 8 * k, 26), "body": (6, 0, 0), "snout": (6, 0, 0)}, squash=1.04)
    action("Fall", [(0, fall(0)), (4, fall(1)), (8, fall(0))])
    action("Land", [(0, dict(rot={**limbs(-15, 0, 18, 10), "body": (5, 0, 0)}, squash=0.68)), (4, dict(rot=limbs(0, 0, -8), squash=1.07)), (9, dict())])

    # Gloup : il se recule, bondit gueule ouverte (bouchée à la frame 7), puis mâche
    lunge = dict(rot={**limbs(-50, 0, -18, 10), "body": (12, 0, 0), "snout": (-12, 0, 0)}, loc=(0, -0.45, 0), mouth=1.15, size={"snout": 1.14})
    action("Eat", [(0, dict()), (4, dict(rot={**limbs(20, 0, 10), "body": (-9, 0, 0), "snout": (-14, 0, 0)}, loc=(0, 0.14, 0), squash=0.95, mouth=0.9)),
                   (7, lunge), (9, dict(rot={**limbs(-25), "body": (9, 0, 0), "snout": (10, 0, 0)}, loc=(0, -0.38, 0), squash=0.93, size={"snout": 1.16}, lids=1)),
                   (13, dict(rot={"snout": (-7, 0, 5)}, loc=(0, -0.12, 0), squash=1.03, size={"snout": 1.10}, lids=1)),
                   (17, dict(rot={"snout": (6, 0, -5)}, squash=0.98, size={"snout": 1.08}, lids=1)), (22, dict())])

    # Posto : installé à sa place, en boule, pattes rentrées et yeux clos (boucle)
    tuck = {"handR": (0.06, 0.24, 0.14), "handL": (-0.06, 0.24, 0.14), "footR": (0, 0.30, 0.02), "footL": (0, 0.30, 0.02), "snout": (0, 0.20, -0.05)}
    action("Posto", [(i * 8, dict(rot={**limbs(-10, 0, -24), "body": (5, 0, 0), "snout": (10, 0, 0)}, squash=0.90 + 0.025 * math.sin(i / 8 * math.tau), move=tuck, lids=1)) for i in range(9)])


# ------------------------------------------------------------------ assemblage
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = O.build_mesh("Riri", sdf, (-1.6, -2.1, -0.1), (1.6, 1.6, 2.4), CELL)
    O.bake(obj, "riri", gradient, paint)
    arm = rig(obj, build_tufts(np.random.default_rng(7)))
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
    use = lambda n, f: (setattr(arm.animation_data, "action", bpy.data.actions[n]), sc.frame_set(f))
    use("Idle", 0)
    T = (0, -0.2, 1.1)
    for name, ang, h, dist in (("face", 0, 2.6, 7), ("trois_quarts", 50, 1.7, 7), ("profil", 90, 1.6, 7.5), ("dos", 200, 2.0, 7)):
        O.shot(OUT, name, ang, h, dist, T)
    O.shot(OUT, "main_droite", -75, 1.6, 4.5, (-0.6, -0.7, 0.8))
    O.shot(OUT, "dessus", -12, 6.0, 4.2, T)
    O.shot(OUT, "visage", 20, 1.9, 4.4, (0, -0.9, 1.25))
    ground = bpy.data.objects["Sol"]
    ground.hide_render = True
    O.shot(OUT, "ventre", 0, -3.6, 4.8, (0, -0.4, 0.8))
    O.shot(OUT, "dessous", 0, -6.2, 1.4, (0, -0.4, 0.8))
    ground.hide_render = False
    for name, frame in (("Run", 7), ("Jump", 6), ("Eat", 7), ("Eat", 13), ("Posto", 0)):
        use(name, frame)
        O.shot(OUT, f"anim_{name.lower()}_{frame}", 40, 1.9, 7.5, T)
    use("Idle", 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "riri.blend"))


main()
