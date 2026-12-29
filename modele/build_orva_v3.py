"""Construit Orva (le verre de bière) : forme, texture, squelette, animations, export.

  blender --background --python-exit-code 1 --python modele/build_orva.py

Repère Blender : Z en haut, Orva regarde vers -Y, sa droite est en -X. Elle mesure ~2,1 de haut (Pom : 1,85 ; Riri : 2,4).
Produit : modele/orva.blend, modele/textures/orva_*.png, modele/rendus_orva/*.png, public/models/orva.glb
Étiquette inventée « ORVA » : ne pas reprendre le logo d'une vraie brasserie, le jeu est public.
L'os « beer » porte la bière et « foam » la mousse. Pour vider le verre au niveau n (0 à 1) : beer réduit à n en hauteur et au
rayon du verre à cette hauteur en largeur, foam descendu de (1 - n) et réduit d'autant (voir « level », et src/monkey.js).
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import outils as O
from outils import cap, ell, noise, smin

OUT = os.path.join(HERE, "rendus_orva")
GLB = os.path.join(ROOT, "public", "models", "orva.glb")
FONT = os.path.join(ROOT, "node_modules", "@fontsource", "fredoka", "files", "fredoka-latin-700-normal.woff2")
os.makedirs(OUT, exist_ok=True)
O.N = 1024
SIDES = ((-1, "R"), (1, "L"))
SEG = 56

# Profils (rayon, hauteur), adoucis par « smooth »
FOOT = [(0.0, 0.0), (0.55, 0.0), (0.575, 0.03), (0.54, 0.075), (0.26, 0.125), (0.14, 0.19), (0.125, 0.27), (0.20, 0.325), (0.20, 0.375), (0.125, 0.43), (0.17, 0.50), (0.30, 0.535)]
BOWL = [(0.17, 0.50), (0.43, 0.565), (0.62, 0.72), (0.74, 0.94), (0.81, 1.20), (0.845, 1.48), (0.855, 1.72)]
BOTTOM, RIM, LEVEL = 0.50, 1.72, 1.50

BONES = {
    "root": (None, (0, 0, 0), (0, 0, 0.2)),
    "body": ("root", (0, 0, 0.05), (0, 0, 0.45)),
    "beer": ("body", (0, 0, BOTTOM), (0, 0, 1.4)),
    "foam": ("body", (0, 0, LEVEL), (0, 0, 1.9)),
    "handR": ("body", (-0.78, -0.10, 1.06), (-1.10, -0.36, 0.95)),
    "handL": ("body", (0.78, -0.10, 1.06), (1.10, -0.36, 0.95)),
}


# ------------------------------------------------------------------ forme
def smooth(points, times=2):
    p = np.array(points, float)
    for _ in range(times):
        q = np.empty((2 * len(p) - 2, 2))
        q[0::2], q[1::2] = 0.75 * p[:-1] + 0.25 * p[1:], 0.25 * p[:-1] + 0.75 * p[1:]
        p = np.vstack([p[:1], q, p[-1:]])
    return p


BOWL_S = smooth(BOWL)
radius = lambda z: float(np.interp(z, BOWL_S[:, 1], BOWL_S[:, 0]))


def on_glass(x, z, out=0.0, side=0.0):
    """Point du verre : x le long de la paroi, z en hauteur, « side » tourne (180 = dos), « out » décolle de la paroi."""
    r = radius(z)
    a = x / r + math.radians(side)
    slope = (radius(z + 0.02) - radius(z - 0.02)) / 0.04
    n = Vector((math.sin(a), -math.cos(a), -slope)).normalized()
    return Vector((r * math.sin(a), -r * math.cos(a), z)) + n * out, n


def lathe(name, profile, mat, bone, uv=False):
    verts, faces, n = [], [], len(profile)
    for r, z in profile:
        verts += [(r * math.sin(i / SEG * math.tau), -r * math.cos(i / SEG * math.tau), z) for i in range(SEG)]
    for j in range(n - 1):
        faces += [(j * SEG + i, j * SEG + (i + 1) % SEG, (j + 1) * SEG + (i + 1) % SEG, (j + 1) * SEG + i) for i in range(SEG)]
    o = mesh_object(name, verts, faces, mat, bone)
    if uv:
        z0, z1 = profile[0][1], profile[-1][1]
        layer = o.data.uv_layers.active.data
        for f in o.data.polygons:
            i = f.index % SEG
            for li in f.loop_indices:
                v = o.data.loops[li].vertex_index
                k = v % SEG
                layer[li].uv = ((SEG if k == 0 and i == SEG - 1 else k) / SEG, (verts[v][2] - z0) / (z1 - z0))
    return o


def mesh_object(name, verts, faces, mat, bone):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    me.uv_layers.new(name="UVMap")
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.vertex_groups.new(name=bone).add(range(len(me.vertices)), 1.0, "REPLACE")
    PARTS.append(o)
    return o


PARTS = []

# Mousse : une masse de grosses bulles, qui déborde un peu ; et les deux petits bras
rng = np.random.default_rng(11)
BUBBLES = [((0.47 * math.sin(a), -0.47 * math.cos(a), 1.76 + 0.05 * rng.random()), 0.27 + 0.05 * rng.random()) for a in np.arange(8) / 8 * math.tau]
BUBBLES += [((0.20 * math.sin(a), -0.20 * math.cos(a), 1.87), 0.27) for a in np.arange(3) / 3 * math.tau + 0.5] + [((0.05, 0.02, 1.96), 0.19)]
DRIPS = [(-62, 1.50, 0.085), (-48, 1.62, 0.07), (38, 1.60, 0.075), (118, 1.42, 0.09), (134, 1.58, 0.07), (212, 1.52, 0.085), (262, 1.60, 0.07)]


def foam(p):
    d = ell(p, (0, 0, 1.58), (0.785, 0.785, 0.20))
    for c, r in BUBBLES:
        d = smin(d, np.linalg.norm(p - np.array(c), axis=-1) - r, 0.055)
    lip = np.hypot(np.hypot(p[..., 0], p[..., 1]) - 0.755, p[..., 2] - 1.775) - 0.075
    return smin(d, lip, 0.08)


def drips(p):
    d = np.full(p.shape[:-1], 9.0)
    for a, z, r in DRIPS:
        s, c = math.sin(math.radians(a)), -math.cos(math.radians(a))
        d = np.minimum(d, cap(p, (0.86 * s, 0.86 * c, 1.74), ((radius(z) + 0.02) * s, (radius(z) + 0.02) * c, z), r * 0.8, r))
    return d


def arm_sd(p, s):
    d = smin(cap(p, (s * 0.76, -0.08, 1.06), (s * 1.01, -0.20, 0.90), 0.075, 0.075), cap(p, (s * 1.01, -0.20, 0.90), (s * 1.12, -0.40, 0.98), 0.075, 0.085), 0.05)
    d = smin(d, ell(p, (s * 1.13, -0.45, 1.02), (0.135, 0.125, 0.145)), 0.04)
    return smin(d, cap(p, (s * 1.06, -0.48, 1.05), (s * 0.97, -0.53, 1.13), 0.055, 0.05), 0.035)      # pouce


groups = lambda p: {"foam": foam(p), "handR": arm_sd(p, -1), "handL": arm_sd(p, 1)}
sdf = lambda p: np.minimum.reduce(list(groups(p).values()))


def paint(p, n):
    """Mousse crème : petites bulles en creux, plus dorée dans les plis et vers la bière."""
    big, small = noise(p * 9), noise(p * 34 + 5)
    pores = np.clip((noise(p * 70 + 9) - 0.60) * 3, 0, 1)
    fold = np.clip((1.62 - p[:, 2]) * 2.2, 0, 1) * (np.abs(p[:, 0]) < 0.9)
    base = np.array([0.985, 0.945, 0.835]) * (0.95 + 0.05 * big + 0.03 * small)[:, None]
    base = base * (1 - 0.30 * fold[:, None]) + np.array([0.96, 0.80, 0.52]) * 0.30 * fold[:, None]
    base = base * (1 - 0.035 * pores[:, None] * np.array([0.6, 1.0, 1.9]))
    return np.clip(base, 0, 1), (0.012 * big + 0.003 * small - 0.0035 * pores)


def beer_texture():
    """Bière ambrée : plus claire et orangée vers le bas, colonnes de bulles, brillance sur les côtés."""
    h, w = 512, 1024
    v, u = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    a = u * math.tau
    pts = np.stack([np.sin(a) * 2.2, np.cos(a) * 2.2, v * 2.4], -1).reshape(-1, 3)
    cloud = noise(pts * 1.6).reshape(h, w)
    deep, light = np.array([0.72, 0.30, 0.02]), np.array([1.0, 0.64, 0.08])
    k = np.clip(0.92 - 0.75 * v + 0.45 * (cloud - 0.5), 0, 1)[..., None]
    rgb = deep * (1 - k) + light * k
    r = np.random.default_rng(3)
    for x, y, s in zip(r.random(420), r.random(420) ** 0.8, r.uniform(2.0, 6.5, 420)):
        x = round(x * 26) / 26 + (r.random() - 0.5) * 0.012                # elles montent en colonnes
        cx, cy = x % 1 * w, y * h
        ys, xs = np.ogrid[max(0, int(cy - 9)):min(h, int(cy + 9)), max(0, int(cx - 9)):min(w, int(cx + 9))]
        d = np.hypot(xs - cx, ys - cy)
        ring = np.clip(1.4 - np.abs(d - s * 0.8), 0, 1) * 0.55 + np.clip(1.2 - np.hypot(xs - cx + s * 0.3, ys - cy - s * 0.3) / (s * 0.3), 0, 1) * 0.8
        area = rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        area += (np.array([1, 0.93, 0.66]) - area) * np.clip(ring, 0, 1)[..., None]
    return O.save_image("orva_biere", np.clip(rgb, 0, 1), "sRGB")


# ------------------------------------------------------------------ détails
def srgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


def patch(shape, mat, side, z, out, x=0.0, bone="body", rings=5, m=36):
    """Pastille collée sur le verre ; shape(t) donne son contour, t de 0 à 1."""
    verts, faces = [], []
    verts.append(on_glass(x, z, out, side)[0])
    for j in range(1, rings + 1):
        for i in range(m):
            u, v = shape(i / m)
            verts.append(on_glass(x + u * j / rings, z + v * j / rings, out, side)[0])
    faces += [(0, 1 + i, 1 + (i + 1) % m) for i in range(m)]
    for j in range(rings - 1):
        a, b = 1 + j * m, 1 + (j + 1) * m
        faces += [(a + i, b + i, b + (i + 1) % m, a + (i + 1) % m) for i in range(m)]
    return mesh_object("Etiquette", verts, faces, mat, bone)


def squircle(w, h, k=3.2):
    def f(t):
        c, s = math.cos(t * math.tau), math.sin(t * math.tau)
        return w * math.copysign(abs(c) ** (2 / k), c), h * math.copysign(abs(s) ** (2 / k), s)
    return f


def grain(w, h, angle, du, dv):
    ca, sa = math.cos(angle), math.sin(angle)

    def f(t):
        c, s = math.cos(t * math.tau) * w, math.sin(t * math.tau) * h
        return du + c * ca - s * sa, dv + c * sa + s * ca
    return f


def letters(text, size, mat, side, z, out):
    cu = bpy.data.curves.new("Texte", "FONT")
    cu.body, cu.size, cu.align_x, cu.align_y, cu.resolution_u = text, size, "CENTER", "CENTER", 5
    if os.path.exists(FONT):
        try:
            cu.font = bpy.data.fonts.load(FONT)
        except RuntimeError as e:
            print("police :", e)
    o = bpy.data.objects.new("Texte", cu)
    bpy.context.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ys = [v.co.y for v in me.vertices]
    mid = (min(ys) + max(ys)) / 2
    verts = [on_glass(v.co.x, z + v.co.y - mid, out, side)[0] for v in me.vertices]
    faces = [tuple(f.vertices) for f in me.polygons]
    bpy.data.objects.remove(o)
    return mesh_object("Lettres", verts, faces, mat, "body")


def label(side, z, w, h, size, M, barley):
    patch(squircle(w, h), M["paper"], side, z, 0.007)              # vu à travers le verre vide
    patch(squircle(w, h), M["gold"], side, z, 0.012)
    patch(squircle(w - 0.028, h - 0.028), M["paper"], side, z, 0.017)
    patch(squircle(w - 0.050, h - 0.050), M["green"], side, z, 0.021)
    patch(squircle(w - 0.064, h - 0.064), M["paper"], side, z, 0.025)
    letters("ORVA", size, M["green"], side, z + (0.040 if barley else 0), 0.031)
    for s in (-1, 1) if barley else ():        # deux épis d'orge, couchés sous le nom
        for i in range(5):
            for q in (-1, 1):
                patch(grain(0.030, 0.0125, s * q * 0.6, s * (0.045 + i * 0.047), q * 0.015), M["gold"], side, z - 0.120, 0.031, rings=1, m=10)


def add_details():
    M = {}
    for name, color, rough in (("gold", "e0a92e", 0.28), ("paper", "fff3d6", 0.75), ("green", "1f5d3a", 0.6), ("white", "ffffff", 0.18), ("iris", "8a4a12", 0.2),
                               ("black", "0a0808", 0.08), ("lid", "e08a26", 0.45), ("line", "3a1708", 0.6), ("mouth", "4a120c", 0.9), ("tongue", "ea7a70", 0.5), ("cheek", "f4805a", 0.8)):
        M[name] = O.material("Orva_" + name, srgb(color), rough)[0]
    M["gold"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.55
    glass, b = O.material("Orva_verre", srgb("e4f2f4"), 0.06)
    b.inputs["Alpha"].default_value = 0.07
    glass.surface_render_method = "BLENDED"
    glass.use_backface_culling = True
    thick = O.material("Orva_pied", srgb("cfe3e6"), 0.10)[0]
    shine, b = O.material("Orva_reflet", (1, 1, 1), 0.3)
    b.inputs["Alpha"].default_value = 0.55
    shine.surface_render_method = "BLENDED"
    beer, b = O.material("Orva_biere", (1, 1, 1), 0.22)
    t = beer.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = beer_texture()
    beer.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    beer.node_tree.links.new(t.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.30

    bpy.ops.object.select_all(action="DESELECT")           # sinon le dépliage de la mousse serait refait aussi
    o = O.build_mesh("Coulures", drips, (-1.1, -1.1, 1.2), (1.1, 1.1, 1.95), 0.042)       # à part : elles restent quand la mousse descend
    o.data.materials.append(O.material("Orva_coulures", srgb("fbf1d6"), 0.8)[0])
    o.vertex_groups.new(name="body").add(range(len(o.data.vertices)), 1.0, "REPLACE")
    PARTS.append(o)
    lathe("Pied", smooth(FOOT), thick, "body")
    lathe("Verre", [q for q in BOWL_S], glass, "body")
    inner = [(q[0] * 0.955, q[1] + 0.02) for q in BOWL_S if q[1] < LEVEL]
    lathe("Biere", [(0.001, BOTTOM + 0.02)] + inner + [(0.001, inner[-1][1])], beer, "beer", uv=True)
    ring = lambda r, z, w, h: [(r + w * math.cos(t), z + h * math.sin(t)) for t in np.linspace(0, math.tau, 11)]
    lathe("Bord", ring(0.852, RIM + 0.005, 0.022, 0.034), M["gold"], "body")
    lathe("Filet", ring(0.205, 0.35, 0.014, 0.026), M["gold"], "body")
    lathe("Filet", ring(0.555, 0.055, 0.012, 0.014), M["gold"], "body")
    for side, x, z, w, h in ((-52, 0, 1.12, 0.035, 0.30), (-43, 0, 1.24, 0.016, 0.14), (62, 0, 1.05, 0.028, 0.22), (128, 0, 1.15, 0.035, 0.30), (232, 0, 1.10, 0.022, 0.24)):
        patch(squircle(w, h, 2.4), shine, side, z, 0.006, x)

    def ball(center, nrm, r, bone, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12)
        o = bpy.context.object
        o.matrix_world = Matrix.Translation(center) @ nrm.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1))
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        o.data.materials.append(mat)
        o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, "REPLACE")
        PARTS.append(o)

    def tube(points, r, bone, mat, sides=8):
        verts, faces, n = [], [], len(points)
        for i, q in enumerate(points):
            t = (points[min(i + 1, n - 1)] - points[max(i - 1, 0)]).normalized()
            a = t.cross(Vector((0, 1, 0.01))).normalized()
            b = t.cross(a)
            k = r * (0.45 if i in (0, n - 1) else 1)
            verts += [q + (a * math.cos(j / sides * math.tau) + b * math.sin(j / sides * math.tau)) * k for j in range(sides)]
        for i in range(n - 1):
            faces += [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for j in range(sides)]
        faces += [tuple(range(sides))[::-1], tuple(range((n - 1) * sides, n * sides))]
        mesh_object("Trait", verts, faces, mat, bone)

    for s, n in SIDES:
        c, nrm = on_glass(s * 0.265, 1.36)
        nrm = nrm.lerp(Vector((0, -1, 0.04)), 0.55).normalized()
        ball(c, nrm, (0.215, 0.235, 0.120), "body", M["white"])
        look = c + Vector((-s * 0.030, 0, -0.005))
        ball(look + nrm * 0.052, nrm, (0.128, 0.140, 0.078), "body", M["iris"])
        ball(look + nrm * 0.078, nrm, (0.084, 0.094, 0.062), "body", M["black"])
        ball(look + nrm * 0.128 + Vector((-0.040, 0, 0.050)), nrm, (0.030, 0.032, 0.016), "body", M["white"])
        ball(c + nrm * 0.004, nrm, (0.226, 0.246, 0.156), "lid" + n, M["lid"])
        BONES["lid" + n] = ("body", tuple(c), tuple(c + nrm * 0.2))
        arc = [on_glass(s * 0.265 + 0.15 * t, 1.36 + 0.292 - 0.045 * t * t + 0.014 * s * -t, 0.02)[0] for t in np.linspace(-1, 1, 9)]
        tube(arc, 0.021, "body", M["line"])                                     # sourcil
        q, m = on_glass(s * 0.50, 1.155)
        ball(q, m, (0.075, 0.050, 0.016), "body", M["cheek"])
    tube([on_glass(0.15 * t, 1.095 + 0.055 * t * t, 0.012)[0] for t in np.linspace(-1, 1, 11)], 0.018, "body", M["line"])
    c, nrm = on_glass(0, 1.085)
    ball(c, nrm, (0.115, 0.100, 0.034), "mouth", M["mouth"])
    ball(c + nrm * 0.014 + Vector((0, 0, -0.040)), nrm, (0.070, 0.045, 0.028), "mouth", M["tongue"])
    BONES["mouth"] = ("body", tuple(c), tuple(c + nrm * 0.2))
    label(0, 0.850, 0.30, 0.130, 0.172, M, False)
    label(180, 0.95, 0.47, 0.215, 0.285, M, True)


def rig(obj):
    g = groups(np.array([v.co for v in obj.data.vertices]))
    names = list(g)
    best = np.argmin(np.stack([g[k] for k in names], 1), 1)
    for i, name in enumerate(names):
        obj.vertex_groups.new(name=name).add([int(v) for v in np.nonzero(best == i)[0]], 1.0, "REPLACE")
    add_details()
    bpy.ops.object.select_all(action="DESELECT")
    for o in PARTS + [obj]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    arm = bpy.data.objects.new("OrvaRig", bpy.data.armatures.new("OrvaRig"))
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
    return arm


# ------------------------------------------------------------------ animations
def pose(arm, frame, rot=None, loc=(0, 0, 0), squash=1.0, mouth=0.0, lids=0.0, size=None):
    """rot : {os: (x, y, z)} en degrés, axes du monde ; X positif penche vers l'avant. mouth, lids : 0 = fermée / ouvertes."""
    rot, size = rot or {}, dict(size or {})
    size["mouth"] = max(mouth, 0.01)
    size["lidR"] = size["lidL"] = max(lids, 0.01)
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

    def arms(front=0, spread=0):
        """front < 0 : mains vers l'avant et le haut ; spread > 0 : bras écartés vers le haut."""
        return {"handR": (front, spread, 0), "handL": (front, -spread, 0)}

    idle = []
    for i in range(9):                        # se dandine, la bière balance un peu en retard
        t = i / 8 * math.tau
        idle.append((i * 9, dict(rot={**arms(6 * math.sin(t), 5 * math.cos(t)), "body": (1.0 * math.sin(2 * t), 2.6 * math.sin(t), 0), "beer": (0, -1.6 * math.sin(t - 0.7), 0), "foam": (0, -1.6 * math.sin(t - 0.7), 0)}, squash=1 + 0.010 * math.sin(2 * t))))
    idle += [(47, dict(idle[5][1], lids=1.0)), (49, dict(idle[5][1]))]
    action("Idle", sorted(idle, key=lambda k: k[0]))

    crouch = dict(rot={**arms(12), "body": (5, 0, 0), "beer": (-2, 0, 0)}, squash=0.86)
    action("Run", [(0, crouch),
                   (3, dict(rot={**arms(-8, 6), "body": (-7, 0, 0), "beer": (2, 0, 0)}, loc=(0, 0, 0.12), squash=1.08)),
                   (7, dict(rot={**arms(-35, 32), "body": (-2, 0, 0)}, loc=(0, 0, 0.40), squash=1.03)),
                   (11, dict(rot={**arms(-20, 20), "body": (5, 0, 0), "beer": (-2, 0, 0)}, loc=(0, 0, 0.22), squash=1.04)),
                   (14, dict(rot={**arms(0), "body": (4, 0, 0)}, squash=0.94)), (16, crouch)])
    action("Jump", [(0, dict(rot={**arms(15), "body": (5, 0, 0)}, squash=0.80)),
                    (4, dict(rot={**arms(-50, 50), "body": (-8, 0, 0), "beer": (2, 0, 0)}, squash=1.12, mouth=1)),
                    (12, dict(rot={**arms(-40, 40), "body": (-4, 0, 0)}, squash=1.03, mouth=1))])
    fall = lambda k: dict(rot={**arms(-30, 58 + 14 * k), "body": (5, 0, 0), "beer": (-2, 0, 0)}, squash=1.04, mouth=0.8)
    action("Fall", [(0, fall(0)), (4, fall(1)), (8, fall(0))])
    action("Land", [(0, dict(rot={**arms(-10, 12), "body": (5, 0, 0)}, squash=0.74, lids=0.6)), (4, dict(rot=arms(0), squash=1.06)), (9, dict())])
    # Capsule : le bras droit s'arme en arrière puis part ; ajouté par-dessus les autres animations (monkey.js)
    action("Throw", [(0, dict()), (4, dict(rot={"handR": (70, 45, 0), "body": (-6, 0, -10)})), (7, dict(rot={"handR": (-60, 30, 0), "body": (6, 0, 12)})),
                     (11, dict(rot={"handR": (-75, 5, 0), "body": (5, 0, 8)})), (18, dict())])
    # Bière : elle fait un tour complet, penchée, bouche ouverte
    spin = [(0, dict()), (3, dict(rot={**arms(-20, 45), "body": (-10, 0, 0)}, squash=0.92))]
    for i in range(7):
        spin.append((5 + i * 2, dict(rot={**arms(-30, 70), "root": (0, 0, i * 60), "body": (31, 0, 0), "beer": (5, 0, 0)}, squash=1.03, mouth=1.1)))
    spin += [(20, dict(rot={**arms(-10, 20), "root": (0, 0, 360), "body": (-7, 0, 0)}, squash=0.95)), (25, dict(rot={"root": (0, 0, 360)}))]
    action("Pour", spin)


def level(arm, n):
    q = radius(BOTTOM + n * (LEVEL - BOTTOM)) / radius(LEVEL)
    arm.pose.bones["beer"].scale = (q, n, q)
    arm.pose.bones["foam"].scale = (q, 0.45 + 0.55 * n, q)
    arm.pose.bones["foam"].location = (0, (n - 1) * (LEVEL - BOTTOM), 0)


# ------------------------------------------------------------------ assemblage
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = O.build_mesh("Orva", sdf, (-1.45, -1.05, 0.7), (1.45, 1.05, 2.3), 0.042)
    O.bake(obj, "orva", lambda p: O.gradient(sdf, p), paint)
    m = obj.data.materials[0]
    m.name = "Orva_mousse"
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
    arm = rig(obj)
    obj.data.calc_loop_triangles()
    print("maillage :", len(obj.data.vertices), "sommets,", len(obj.data.loop_triangles), "triangles, hauteur", round(max(v.co.z for v in obj.data.vertices), 2))
    bpy.context.scene.render.fps = 30
    animate(arm)
    bpy.ops.object.select_all(action="DESELECT")
    for o in (obj, arm):
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True, export_animation_mode="ACTIONS",
                              export_image_format="JPEG", export_jpeg_quality=88, export_yup=True)
    a = open(GLB, "rb").read()
    import json
    g = json.loads(a[20:20 + int.from_bytes(a[12:16], "little")])
    used = {}
    for i in g["images"]:
        used["images"] = used.get("images", 0) + g["bufferViews"][i["bufferView"]]["byteLength"]
    print("poids :", {k: round(v / 1e6, 2) for k, v in used.items()}, "binaire", round(g["buffers"][0]["byteLength"] / 1e6, 2), "morceaux", len(g["meshes"][0]["primitives"]))
    print("glb :", round(os.path.getsize(GLB) / 1e6, 2), "Mo ;", [a.name for a in bpy.data.actions])

    O.stage()
    sc = bpy.context.scene
    use = lambda n, f: (setattr(arm.animation_data, "action", bpy.data.actions[n]), sc.frame_set(f))
    use("Idle", 0)
    T = (0, 0, 1.05)
    for name, ang, h, dist in (("face", 0, 1.8, 6), ("trois_quarts", 40, 2.0, 6), ("profil", 90, 1.6, 6), ("dos", 180, 2.2, 6), ("dessus", 20, 5.0, 4)):
        O.shot(OUT, name, ang, h, dist, T)
    O.shot(OUT, "visage", 12, 1.55, 3.4, (0, -0.3, 1.25))
    for name, frame in (("Throw", 7), ("Pour", 9), ("Pour", 5), ("Run", 7)):
        use(name, frame)
        O.shot(OUT, f"anim_{name.lower()}_{frame}", 30, 1.9, 7, T)
    use("Idle", 47)
    O.shot(OUT, "cligne", 0, 1.8, 6, T)
    use("Idle", 0)
    arm.animation_data.action = None
    for n in (70, 42, 10):
        level(arm, n / 100)
        O.shot(OUT, f"niveau_{n}", 20, 1.9, 6, T)
        O.shot(OUT, f"niveau_{n}_dos", 170, 2.8, 6, T)
    level(arm, 1)
    use("Idle", 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "orva.blend"))


main()
