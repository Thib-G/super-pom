"""Outils communs aux peluches : formes, maillage, bruit, texture, rendus. Tirés de build_pom.py, qui garde sa propre copie."""
import math
import os

import bpy
import numpy as np
from mathutils import Vector

TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
N = 2048      # taille de texture


def ell(p, c, r):
    r = np.array(r)
    q = p - np.array(c)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / r**2, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(p, a, b, ra, rb, flat=1.0):
    """Capsule conique ; flat > 1 l'aplatit en profondeur (Y)."""
    s = np.array([1, flat, 1])
    p, a, b = p * s, np.array(a) * s, np.array(b) * s
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * t)) / flat**0.5


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def surface_nets(sdf, lo, hi, cell):
    lo = np.array(lo)
    dims = np.ceil((np.array(hi) - lo) / cell).astype(int)
    grid = np.stack(np.meshgrid(*[lo[i] + cell * np.arange(dims[i]) for i in range(3)], indexing="ij"), -1)
    f = sdf(grid)
    acc, cnt = np.zeros(tuple(dims - 1) + (3,)), np.zeros(tuple(dims - 1))
    corners = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    at = lambda c: f[c[0]:dims[0] - 1 + c[0], c[1]:dims[1] - 1 + c[1], c[2]:dims[2] - 1 + c[2]]
    for a in corners:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if i == ax else a[i] for i in range(3))
            fa, fb = at(a), at(b)
            hit = (fa < 0) != (fb < 0)
            t = np.where(hit, fa / np.where(hit, fa - fb, 1), 0)
            for i in range(3):
                acc[..., i] += hit * (a[i] + (t if i == ax else 0))
            cnt += hit
    idx = -np.ones(cnt.shape, int)
    cells = np.argwhere(cnt > 0)
    idx[tuple(cells.T)] = np.arange(len(cells))
    verts = lo + cell * (cells + acc[cnt > 0] / cnt[cnt > 0][:, None])
    faces = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        a = np.moveaxis(f, ax, 0)
        sign = np.moveaxis((a[:-1] < 0).astype(int) - (a[1:] < 0).astype(int), 0, ax)
        e = np.argwhere(sign != 0)
        e = e[(e[:, u] > 0) & (e[:, v] > 0)]
        du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
        q = np.stack([idx[tuple((e - o).T)] for o in (du + dv, dv, 0 * du, du)], 1)
        flip = sign[tuple(e.T)] < 0
        q[flip] = q[flip][:, ::-1]
        faces.append(q)
    return verts, np.concatenate(faces)


def gradient(sdf, p, e=0.004):
    g = np.stack([sdf(p + e * np.eye(3)[i]) - sdf(p - e * np.eye(3)[i]) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def noise(p):
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = np.zeros(len(p))
    for c in np.ndindex(2, 2, 2):
        q = i + np.array(c)
        h = (q[:, 0] * 73856093) ^ (q[:, 1] * 19349663) ^ (q[:, 2] * 83492791)
        h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF
        w = np.prod(np.where(c, f, 1 - f), axis=1)
        out += w * ((h ^ (h >> 16)) % 65536) / 65535
    return out


def poly_sd(q, poly):
    """Distance signée à un polygone (négative à l'intérieur)."""
    poly = np.asarray(poly, float)
    best, inside = np.full(len(q), 1e9), np.zeros(len(q), bool)
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        ab, aq = b - a, q - a
        t = np.clip(aq @ ab / (ab @ ab), 0, 1)
        best = np.minimum(best, np.hypot(*(aq - t[:, None] * ab).T))
        with np.errstate(divide="ignore", invalid="ignore"):
            inside ^= ((a[1] > q[:, 1]) != (b[1] > q[:, 1])) & (q[:, 0] < (b[0] - a[0]) * (q[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
    return np.where(inside, -best, best)


def material(name, color, rough, **links):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m, b


def build_mesh(name, sdf, lo, hi, cell):
    verts, faces = surface_nets(sdf, lo, hi, cell)
    for _ in range(3):                         # recale les sommets sur la surface exacte
        verts -= gradient(sdf, verts) * sdf(verts)[:, None] * 0.9
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    mesh.validate()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def save_image(name, rgb, space):
    h, w = rgb.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=False)
    im.colorspace_settings.name = space
    im.pixels.foreach_set(np.concatenate([rgb, np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(TEX, name + ".png")
    im.file_format = "PNG"
    im.save()
    return im


def bake(obj, prefix, gradient, paint):
    mesh = obj.data
    mesh.calc_loop_triangles()
    nt = len(mesh.loop_triangles)
    tv, tl = np.empty(nt * 3, int), np.empty(nt * 3, int)
    mesh.loop_triangles.foreach_get("vertices", tv)
    mesh.loop_triangles.foreach_get("loops", tl)
    co, uv = np.empty(len(mesh.vertices) * 3), np.empty(len(mesh.loops) * 2)
    mesh.vertices.foreach_get("co", co)
    mesh.uv_layers.active.data.foreach_get("uv", uv)
    P = co.reshape(-1, 3)[tv].reshape(-1, 3, 3)
    T = uv.reshape(-1, 2)[tl].reshape(-1, 3, 2) * N - 0.5
    pos, hit = np.zeros((N, N, 3)), np.zeros((N, N), bool)
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    area3 = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1)
    density = math.sqrt(np.abs(det).sum() / area3.sum())      # texels par unité
    lo, hi = np.floor(T.min(1)).astype(int), np.ceil(T.max(1)).astype(int) + 1
    lo, hi = np.clip(lo, 0, N), np.clip(hi, 0, N)
    for i in np.nonzero(np.abs(det) > 1e-9)[0]:
        ys, xs = np.mgrid[lo[i, 1]:hi[i, 1], lo[i, 0]:hi[i, 0]]
        dx, dy = xs - T[i, 0, 0], ys - T[i, 0, 1]
        b1 = (dx * e2[i, 1] - dy * e2[i, 0]) / det[i]
        b2 = (e1[i, 0] * dy - e1[i, 1] * dx) / det[i]
        ok = (b1 > -0.15) & (b2 > -0.15) & (b1 + b2 < 1.15)
        ok &= ~hit[ys, xs] | ((b1 >= 0) & (b2 >= 0) & (b1 + b2 <= 1))
        y, x, b1, b2 = ys[ok], xs[ok], b1[ok][:, None], b2[ok][:, None]
        pos[y, x] = P[i, 0] * (1 - b1 - b2) + P[i, 1] * b1 + P[i, 2] * b2
        hit[y, x] = True
    pts = pos[hit]
    col, hgt = np.empty_like(pts), np.empty(len(pts))
    for s in range(0, len(pts), 200000):
        c = slice(s, s + 200000)
        col[c], hgt[c] = paint(pts[c], gradient(pts[c]))
    color, height, known = np.zeros((N, N, 3)), np.zeros((N, N)), hit.copy()
    color[hit], height[hit] = col, hgt
    for _ in range(8):                         # marge autour des îlots UV
        for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
            k2 = np.roll(known, sh, ax) & ~known
            color[k2], height[k2] = np.roll(color, sh, ax)[k2], np.roll(height, sh, ax)[k2]
            known |= k2
    gy, gx = np.gradient(height)
    valid = known & np.roll(known, 1, 0) & np.roll(known, -1, 0) & np.roll(known, 1, 1) & np.roll(known, -1, 1)
    nx, ny = -gx * density * valid * 0.8, -gy * density * valid * 0.8
    nm = np.stack([nx, ny, np.ones_like(nx)], -1)
    nm = nm / np.linalg.norm(nm, axis=-1, keepdims=True) * 0.5 + 0.5
    print(f"texture : {hit.mean():.0%} utilisée, {density:.0f} texels/unité")

    m, b = material("Peluche", (1, 1, 1), 0.95)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tc = nodes.new("ShaderNodeTexImage")
    tc.image = save_image(prefix + "_couleur", color, "sRGB")
    links.new(tc.outputs["Color"], b.inputs["Base Color"])
    tn, nmap = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeNormalMap")
    tn.image = save_image(prefix + "_relief", nm, "Non-Color")
    links.new(tn.outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Specular IOR Level"].default_value = 0.15
    mesh.materials.append(m)


def stage():
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x = sc.render.resolution_y = 900
    sc.world = sc.world or bpy.data.worlds.new("World")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.55, 0.60, 0.68, 1), 0.75
    for loc, e, size in (((-2.5, -4, 4.5), 230, 2.5), ((4, -2, 2.5), 80, 3), ((1, 4.5, 4), 200, 2.5)):
        l = bpy.data.lights.new("Lampe", "AREA")
        l.energy, l.size = e, size
        o = bpy.data.objects.new("Lampe", l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        bpy.context.collection.objects.link(o)
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.name = "Sol"
    bpy.context.object.data.materials.append(material("Sol", (0.30, 0.33, 0.40), 0.9)[0])
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.lens = 60
    bpy.context.collection.objects.link(cam)
    sc.camera = cam


def shot(out, name, angle, height=1.45, dist=5.0, target=(0, -0.05, 0.92)):
    a = math.radians(angle)       # 0 = de face, 90 = depuis sa gauche, 180 = de dos
    cam, t = bpy.context.scene.camera, Vector(target)
    cam.location = (t.x + math.sin(a) * dist, t.y - math.cos(a) * dist, height)
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
