"""Construit Pom (le singe en peluche) : forme, texture, squelette, animations, export.

  blender --background --python-exit-code 1 --python modele/build_pom.py

Repère Blender : Z en haut, Pom regarde vers -Y, sa droite est en -X. Pom est assis et mesure ~1,85.
Produit : modele/pom.blend, modele/textures/*.png, modele/rendus/*.png, public/models/pom.glb
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TEX, OUT = os.path.join(HERE, "textures"), os.path.join(HERE, "rendus")
GLB = os.path.join(ROOT, "public", "models", "pom.glb")
for d in (TEX, OUT, os.path.dirname(GLB)):
    os.makedirs(d, exist_ok=True)
N = 2048      # taille de texture
CELL = 0.02   # finesse du maillage
# Le haut du corps est décrit dans un repère « debout » ; assis, il descend de SIT.
# Les jambes, elles, sont décrites directement en position assise.
SIT = 0.44
UP = np.array([0, 0, SIT])
ANKLE = 0.21   # hauteur de la cheville
BIG = 1.28     # grossissement des pieds pendant les écrasements


# ------------------------------------------------------------------ forme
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


TAIL = np.array([[0, 0.34, 0.74], [0, 0.60, 0.70], [0, 0.82, 0.84], [0, 0.90, 1.05]])


def groups(p):
    """Distance signée à chaque partie du corps."""
    legs, p = p, p + UP
    g = {}
    skull = ell(p, (0, 0.02, 1.80), (0.47, 0.45, 0.47))
    cheeks = ell(p, (0, -0.32, 1.505), (0.335, 0.255, 0.21))
    ears = np.minimum(ell(p, (-0.475, 0.06, 1.75), (0.075, 0.075, 0.18)), ell(p, (0.475, 0.06, 1.75), (0.075, 0.075, 0.18)))
    g["muzzle"], g["ears"] = cheeks, ears
    g["head"] = smin(smin(skull, cheeks, 0.07), ears, 0.035)
    g["torso"] = smin(ell(p, (0, 0.04, 0.83), (0.45, 0.40, 0.37)), ell(p, (0, 0.03, 1.12), (0.35, 0.30, 0.36)), 0.15)
    for s, n in ((-1, "R"), (1, "L")):
        arm = smin(cap(p, (s * 0.30, 0.02, 1.20), (s * 0.60, 0.02, 1.17), 0.085, 0.085, 1.6),
                   cap(p, (s * 0.60, 0.02, 1.17), (s * 0.82, 0.02, 1.15), 0.09, 0.115, 1.5), 0.06)
        hand = ell(p, (s * 0.94, 0.01, 1.14), (0.155, 0.10, 0.135))
        thumb = ell(p, (s * 0.88, -0.05, 1.25), (0.06, 0.06, 0.075))
        g["arm" + n] = smin(smin(arm, hand, 0.05), thumb, 0.04)
        leg = cap(legs, (s * 0.24, -0.06, 0.25), (s * 0.335, -0.50, 0.20), 0.23, 0.165)
        foot = ell(legs, (s * 0.355, -0.61, 0.207), (0.242, 0.21, 0.207))
        foot = -smin(-foot, legs[..., 1] + 0.757 + 0.10 * (legs[..., 2] - 0.207), 0.07)   # plante aplatie, un peu inclinée
        g["foot" + n] = foot
        g["leg" + n] = smin(leg, foot, 0.06)
    tail = cap(p, TAIL[0], TAIL[1], 0.12, 0.135)
    tail = smin(tail, cap(p, TAIL[1], TAIL[2], 0.135, 0.135), 0.04)
    g["tail"] = smin(tail, cap(p, TAIL[2], TAIL[3], 0.135, 0.085), 0.04)
    return g


def sdf(p):
    g = groups(p)
    d = g["torso"]
    for n, k in (("legR", 0.07), ("legL", 0.07), ("armR", 0.035), ("armL", 0.035), ("tail", 0.03), ("head", 0.03)):
        d = smin(d, g[n], k)
    return d


def surface_nets():
    lo = np.array([-1.2, -1.04, -0.10])
    dims = np.ceil((np.array([1.2, 1.12, 1.98]) - lo) / CELL).astype(int)
    grid = np.stack(np.meshgrid(*[lo[i] + CELL * np.arange(dims[i]) for i in range(3)], indexing="ij"), -1)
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
    verts = lo + CELL * (cells + acc[cnt > 0] / cnt[cnt > 0][:, None])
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


def gradient(p, e=0.004):
    g = np.stack([sdf(p + e * np.eye(3)[i]) - sdf(p - e * np.eye(3)[i]) for i in range(3)], -1)
    return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


# ------------------------------------------------------------------ bruit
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


# ------------------------------------------------------------------ usure, relevée sur les photos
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


def mapper(cx, sx, y0, z0, sz):
    return lambda pts: [((x - cx) * sx, z0 - (y - y0) * sz) for x, y in pts]


FACE = mapper(612, 0.94 / 440, 500, 2.28, 0.97 / 540)        # photo 120317
HEADBACK = mapper(465, -0.94 / 360, 490, 2.28, 0.90 / 270)   # photo 120354
BACK = mapper(500, -0.0023, 760, 1.36, 0.91 / 435)           # photo 120354
BELLY = mapper(610, 0.0022, 790, 1.36, 0.91 / 440)           # photo 120256

PINK_FACE = FACE([(455, 735), (540, 722), (620, 735), (700, 728), (775, 745), (782, 800), (770, 850), (778, 885), (755, 960), (705, 1035), (610, 1060), (515, 1035), (445, 965), (425, 870), (450, 845), (450, 790)])
BARE_HEAD_FRONT = [FACE(p) for p in (
    [(470, 555), (500, 572), (606, 590), (608, 700), (560, 690), (490, 690), (470, 652), (440, 655), (425, 685), (405, 680), (415, 625), (455, 585)],
    [(622, 600), (650, 598), (665, 575), (700, 578), (728, 600), (715, 630), (745, 670), (762, 628), (778, 632), (772, 725), (700, 710), (624, 690)],
    [(395, 780), (430, 772), (428, 838), (412, 850), (398, 820)],                                                # tempe
    [(465, 748), (490, 737), (555, 742), (562, 765), (520, 757), (485, 772), (462, 787)],                        # sourcils
    [(640, 752), (700, 742), (745, 762), (752, 792), (725, 785), (690, 768), (645, 766)],
)]
CHEEK_R = FACE([(446, 905), (500, 873), (560, 871), (596, 890), (604, 990), (604, 1056), (520, 1040), (462, 985)])
CHEEK_R_FUR = FACE([(503, 938), (545, 932), (582, 950), (586, 990), (565, 1006), (525, 1002), (500, 970)])
CHEEK_L = FACE([(618, 1000), (660, 1000), (706, 965), (733, 918), (758, 912), (758, 975), (710, 1040), (618, 1060)])
BARE_HEAD_BACK = [HEADBACK(p) for p in (
    [(322, 655), (345, 632), (395, 625), (450, 597), (458, 625), (463, 660), (480, 740), (420, 752), (385, 772), (345, 778), (308, 745), (318, 700)],
    [(468, 602), (500, 590), (535, 615), (578, 622), (600, 680), (592, 728), (550, 725), (535, 738), (486, 738), (470, 665)],
    [(328, 575), (348, 545), (425, 506), (418, 525), (382, 550)],
)]
FUR_HEAD_BACK = [HEADBACK(p) for p in ([(400, 630), (450, 625), (455, 655), (425, 668), (412, 648)], [(462, 645), (494, 650), (490, 674), (466, 668)], [(549, 646), (565, 646), (566, 666), (550, 667)])]
BARE_BACK = [BACK(p) for p in (
    [(330, 790), (380, 775), (492, 765), (494, 900), (490, 1035), (470, 1062), (400, 1060), (285, 1045), (262, 1010), (325, 930), (322, 850)],
    [(508, 755), (570, 775), (630, 800), (650, 900), (640, 980), (606, 1000), (590, 995), (545, 1032), (533, 1005), (542, 985), (512, 965)],
)]
FUR_BACK = [BACK(p) for p in ([(566, 955), (588, 950), (597, 968), (580, 980), (568, 975)], [(310, 1003), (326, 1003), (326, 1018), (311, 1018)])]
BARE_BELLY = [BELLY([(480, 760), (740, 760), (768, 850), (755, 930), (700, 1028), (640, 1000), (602, 1012), (590, 1062), (540, 1035), (500, 960), (458, 865)])]
BARE_SIDE = [[(-0.05, 1.22), (0.07, 1.22), (0.07, 1.05), (0.03, 0.98), (-0.03, 0.88), (-0.09, 0.92), (-0.03, 1.02)]]   # flancs (y, z)
BARE_THIGH = [[(-0.10, 0.34), (-0.20, 0.45), (-0.33, 0.42), (-0.42, 0.33), (-0.36, 0.22), (-0.28, 0.29), (-0.18, 0.20)]]
_f = lambda pts: [((x - 868) / 292 * 0.484, (1230 - y) / 260 * 0.414) for x, y in pts]
BARE_FOOT = [_f(p) for p in (                                                                                      # photo 120256
    [(850, 1045), (890, 1022), (950, 1012), (1002, 1030), (1016, 1095), (985, 1122), (940, 1132), (925, 1096), (880, 1104), (848, 1096)],
    [(722, 1118), (768, 1084), (800, 1094), (786, 1128), (806, 1158), (790, 1192), (735, 1162)],
)]


def region_sd(q, polys):
    return np.min([poly_sd(q, p) for p in polys], axis=0)


def surface(p, n):
    """Pour chaque point : fur (1 = fourrure, 0 = trame à nu), pink (peau), part."""
    g = groups(p)
    names = ["head", "torso", "armR", "armL", "legR", "legL", "tail"]
    part = np.argmin([g[k] for k in names], axis=0)
    p = np.where(((part == 4) | (part == 5))[:, None], p, p + UP)
    w = np.stack([noise(p * 26 + o) - 0.5 for o in (0, 40, 80)], 1) * 0.030 + np.stack([noise(p * 75 + o) - 0.5 for o in (7, 47, 87)], 1) * 0.022
    q = p + w                                  # bords déchiquetés
    bare = np.full(len(p), 1.0)                # distance signée à la zone usée
    pink = np.zeros(len(p), bool)
    fine = p + w * 0.35
    xz, yz = q[:, [0, 2]], q[:, [1, 2]]

    def put(mask, sd):
        bare[mask] = np.minimum(bare[mask], sd)

    head, torso = part == 0, part == 1
    front, back = head & (p[:, 1] < -0.02), head & (p[:, 1] >= -0.02)
    if front.any():
        put(front, region_sd(xz[front], BARE_HEAD_FRONT))
        put(front, np.maximum(poly_sd(xz[front], CHEEK_R), -poly_sd(xz[front], CHEEK_R_FUR)))
        put(front, poly_sd(xz[front], CHEEK_L))
        bare[front] = np.maximum(bare[front], q[front][:, 1] + 0.10)
        pink[front] = poly_sd(fine[front][:, [0, 2]], PINK_FACE) < 0
        pink |= front & (g["muzzle"] < 0.018) & (fine[:, 1] < -0.17)
    if back.any():
        put(back, region_sd(xz[back], BARE_HEAD_BACK))
        bare[back] = np.maximum(np.maximum(bare[back], -region_sd(xz[back], FUR_HEAD_BACK)), 0.14 - q[back][:, 1])
    # Oreilles : devant rose, dos et tranche usés jusqu'à la trame
    ear = head & (g["ears"] < 0.022) & (np.abs(p[:, 0]) > 0.44)
    pink[ear] = fine[ear][:, 1] < 0.055
    bare[ear] = np.maximum(0.03 - q[ear][:, 1], 0.455 - np.abs(q[ear][:, 0]))

    tb, tf = torso & (p[:, 1] > 0.04), torso & (p[:, 1] <= 0.04)
    if tb.any():
        put(tb, region_sd(xz[tb], BARE_BACK))
        bare[tb] = np.maximum(np.maximum(bare[tb], -region_sd(xz[tb], FUR_BACK)), 0.12 - q[tb][:, 1])
    if tf.any():
        put(tf, np.maximum(region_sd(xz[tf], BARE_BELLY), q[tf][:, 1] + 0.07))
    side = torso & (np.abs(n[:, 0]) > 0.6)
    if side.any():
        put(side, region_sd(yz[side], BARE_SIDE))

    for s, a, l in ((-1, 2, 4), (1, 3, 5)):
        m = part == a
        if m.any():
            x = np.abs(q[m][:, 0])
            pk = np.abs(fine[m][:, 0]) > 0.83
            top, low = n[m][:, 2], -n[m][:, 2]
            band = 0.05 * (0.62 - top) + np.maximum(0, x - 0.74)          # bande usée sur le dessus du bras
            under = 0.05 * (0.80 - low) + np.maximum(0, 0.60 - x)
            tip = np.minimum(1.03 - x, 0.05 * (0.55 - low) + np.maximum(0, 0.88 - x))
            pink[m] = pk
            put(m, np.where(pk, tip, np.minimum(band, under)))
        m = part == l
        if m.any():
            lx = s * p[m][:, 0] - 0.355
            q2 = np.stack([s * q[m][:, 0] - 0.355, q[m][:, 2]], 1)
            foot = fine[m][:, 1] < -0.50
            pink[m] = foot
            toe = region_sd(q2, BARE_FOOT) + np.maximum(0, p[m][:, 1] + 0.60)
            thigh = np.where(lx > -0.04, region_sd(yz[m], BARE_THIGH), 1.0)
            put(m, np.where(foot, toe, thigh))
    m = part == 6
    put(m, np.maximum(np.abs(q[m][:, 1] - 0.45) - 0.045, 0.05 * (0.1 + n[m][:, 0])))   # attache de la queue

    # Coutures : la fourrure y a survécu
    seam = (head & (p[:, 2] > 1.62) & (np.abs(q[:, 0] + 0.004) < 0.013)) | (tb & (np.abs(q[:, 0]) < 0.022))
    bare[seam] = np.maximum(bare[seam], 0.02)
    neck = (head | torso) & (np.abs(g["head"] - g["torso"]) < 0.035) & (p[:, 1] > -0.1)
    bare[neck] = np.maximum(bare[neck], 0.02)
    fur = np.clip(0.5 + bare / 0.010, 0, 1)
    return fur, pink, part, g


BROWN, PINK, CREAM = np.array([108, 60, 38]) / 255, np.array([203, 151, 135]) / 255, np.array([230, 220, 194]) / 255


def paint(p, n):
    """Couleur sRGB et relief en chaque point de la surface."""
    fur, pink, part, g = surface(p, n)
    # Poils : bruit étiré dans le sens de la fourrure, légèrement bouclé
    stretch = np.full((len(p), 3), 1.0) * np.array([120, 120, 42])
    stretch[(part == 2) | (part == 3)] = (42, 120, 120)
    stretch[((part == 4) | (part == 5)) & pink] = (115, 115, 48)
    stretch[part == 6] = (120, 52, 52)
    curl = np.stack([noise(p * 13 + o) - 0.5 for o in (3, 33, 63)], 1) * 0.035
    hair = 0.65 * noise((p + curl) * stretch) + 0.35 * noise((p + curl) * stretch * 2.1 + 11)
    clump = noise((p + curl) * np.where(stretch > 100, 40, 18))
    # Trame tricotée
    ax = np.argmax(np.abs(n), axis=1)
    u = np.where(ax == 0, p[:, 1], p[:, 0])
    v = np.where(ax == 2, p[:, 1], p[:, 2])
    row = v / 0.0155
    chevron = np.abs(row - np.floor(row) - 0.5)
    knit = np.abs(np.sin(np.pi * (u / 0.0145 + chevron * 0.55))) ** 0.7 * (0.55 + 0.45 * np.sin(np.pi * (row - np.floor(row))))

    base = np.where(pink[:, None], PINK, BROWN)
    amp = np.where(pink, 0.26, 0.62)
    fur_col = base * (1 + amp * (hair - 0.5) + amp * 0.55 * (clump - 0.5))[:, None]
    stain = noise(p * 5 + 9)[:, None]          # tissu jauni par endroits
    cloth = CREAM * (0.76 + 0.27 * knit)[:, None] * (1 - stain * np.array([0.02, 0.05, 0.14]))
    cloth = np.where(pink[:, None], cloth * np.array([1.0, 0.985, 0.96]), cloth)
    # Coutures du museau : sourire et ligne médiane
    x, z = p[:, 0], p[:, 2] + SIT
    on_muzzle = (part == 0) & (p[:, 1] < -0.3)
    a, b, top = 0.305, 0.150, 1.525             # demi-largeur, profondeur et hauteur des coins du U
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
    # Bord de la fourrure plus sombre, comme une petite ombre
    edge = 1 - 0.30 * np.exp(-((fur - 0.5) / 0.28) ** 2)
    col = (cloth * (1 - fur[:, None]) + fur_col * fur[:, None]) * edge[:, None]
    # Ombre douce dans les creux (cou, aisselles, entrejambe)
    dist = np.sort([g[k] for k in ("head", "torso", "armR", "armL", "legR", "legL", "tail")], axis=0)[1]
    col *= (0.72 + 0.28 * np.clip(dist / 0.07, 0, 1))[:, None]
    height = fur * (0.004 + 0.0042 * hair + 0.004 * clump) + (1 - fur) * 0.0016 * knit
    return np.clip(col, 0, 1), height


# ------------------------------------------------------------------ scène
def material(name, color, rough, **links):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    return m, b


def build_mesh():
    verts, faces = surface_nets()
    for _ in range(3):                         # recale les sommets sur la surface exacte
        verts -= gradient(verts) * sdf(verts)[:, None] * 0.9
    n = gradient(verts)
    fur = surface(verts, n)[0]
    verts = verts + n * (0.014 * fur)[:, None]  # la fourrure est plus épaisse que la trame
    mesh = bpy.data.meshes.new("Pom")
    mesh.from_pydata(verts.tolist(), [], faces.tolist())
    mesh.validate()
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new("Pom", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def bake(obj):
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

    def save(name, rgb, space):
        im = bpy.data.images.new(name, N, N, alpha=False)
        im.colorspace_settings.name = space
        im.pixels.foreach_set(np.concatenate([rgb, np.ones((N, N, 1))], -1).astype(np.float32).ravel())
        im.filepath_raw = os.path.join(TEX, name + ".png")
        im.file_format = "PNG"
        im.save()
        return im

    m, b = material("Peluche", (1, 1, 1), 0.95)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tc = nodes.new("ShaderNodeTexImage")
    tc.image = save("pom_couleur", color, "sRGB")
    links.new(tc.outputs["Color"], b.inputs["Base Color"])
    tn, nmap = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeNormalMap")
    tn.image = save("pom_relief", nm, "Non-Color")
    links.new(tn.outputs["Color"], nmap.inputs["Color"])
    links.new(nmap.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Specular IOR Level"].default_value = 0.15
    mesh.materials.append(m)


# ------------------------------------------------------------------ squelette
BONES = {  # nom : (parent, tête, bout)
    "root": (None, (0, 0, 0), (0, 0, 0.25)),
    "hips": ("root", (0, 0.03, 0.70), (0, 0.03, 0.95)),
    "chest": ("hips", (0, 0.03, 0.95), (0, 0.03, 1.33)),
    "head": ("chest", (0, 0.03, 1.36), (0, 0.03, 2.2)),
    "tail1": ("hips", tuple(TAIL[0]), tuple(TAIL[1])),
    "tail2": ("tail1", tuple(TAIL[1]), tuple(TAIL[2])),
    "tail3": ("tail2", tuple(TAIL[2]), tuple(TAIL[3])),
}
for _s, _n in ((-1, "R"), (1, "L")):
    BONES["arm" + _n] = ("chest", (_s * 0.33, 0.02, 1.20), (_s * 0.60, 0.02, 1.17))
    BONES["forearm" + _n] = ("arm" + _n, (_s * 0.60, 0.02, 1.17), (_s * 0.82, 0.02, 1.15))
    BONES["hand" + _n] = ("forearm" + _n, (_s * 0.82, 0.02, 1.15), (_s * 1.05, 0.02, 1.14))
    BONES["leg" + _n] = ("hips", (_s * 0.24, -0.10, 0.23), (_s * 0.335, -0.50, ANKLE))
    BONES["foot" + _n] = ("leg" + _n, (_s * 0.335, -0.50, ANKLE), (_s * 0.355, -0.80, ANKLE))


def weights(p):
    sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    g = groups(p)
    names = ["head", "torso", "armR", "armL", "legR", "legL", "tail"]
    d = np.stack([g[k] for k in names], 1)
    w = np.exp(-(d - d.min(1, keepdims=True)) / 0.035)
    w /= w.sum(1, keepdims=True)
    out = {"head": w[:, 0]}
    c = sm(p[:, 2] + SIT, 0.80, 1.10)
    out["hips"], out["chest"] = w[:, 1] * (1 - c), w[:, 1] * c
    for i, n in ((2, "R"), (3, "L")):
        x = np.abs(p[:, 0])
        a, h = sm(x, 0.52, 0.68), sm(x, 0.77, 0.87)
        out["arm" + n], out["forearm" + n], out["hand" + n] = w[:, i] * (1 - a), w[:, i] * a * (1 - h), w[:, i] * h
    for i, n in ((4, "R"), (5, "L")):
        f = sm(-p[:, 1], 0.16, 0.56)              # fondu long : la jambe s'étire quand le pied avance
        out["leg" + n], out["foot" + n] = w[:, i] * (1 - f), w[:, i] * f
    s = p[:, 1] + 0.6 * np.maximum(0, p[:, 2] + SIT - 0.8)
    a, b = sm(s, 0.52, 0.70), sm(s, 0.82, 0.98)
    out["tail1"], out["tail2"], out["tail3"] = w[:, 6] * (1 - a), w[:, 6] * a * (1 - b), w[:, 6] * b
    return out


def add_details():
    """Yeux et truffe en plastique, posés sur la surface de la tête."""
    amber = material("Oeil", (0.055, 0.020, 0.012), 0.18)[0]
    black = material("Pupille", (0.004, 0.004, 0.005), 0.08)[0]
    nose = material("Truffe", (0.085, 0.030, 0.020), 0.32)[0]
    objs = []

    def ball(x, z, r, mat, sink):
        z -= SIT
        y = np.linspace(-0.8, 0, 400)
        d = sdf(np.stack([np.full(400, x), y, np.full(400, z)], 1))
        hit = np.array([x, y[np.argmax(d < 0)], z])
        nrm = Vector(gradient(hit[None])[0]).lerp(Vector((0, -1, 0)), 0.55).normalized()
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=16)
        o = bpy.context.object
        o.scale = r
        o.rotation_euler = nrm.to_track_quat("Z", "Y").to_euler()
        o.location = Vector(hit) - nrm * sink
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.shade_smooth()
        o.data.materials.append(mat)
        objs.append(o)

    for s in (-1, 1):
        ball(s * 0.180, 1.735, (0.080, 0.080, 0.045), amber, -0.006)
        ball(s * 0.180, 1.735, (0.047, 0.047, 0.030), black, -0.030)
    ball(0, 1.585, (0.100, 0.072, 0.065), nose, -0.030)
    return objs


def rig(obj):
    verts = np.array([v.co for v in obj.data.vertices])
    w = weights(verts)
    for name, vals in w.items():
        vg = obj.vertex_groups.new(name=name)
        for i in np.nonzero(vals > 0.01)[0]:
            vg.add([int(i)], float(vals[i]), "REPLACE")
    details = add_details()
    for o in details:
        o.vertex_groups.new(name="head").add(range(len(o.data.vertices)), 1.0, "REPLACE")
    bpy.ops.object.select_all(action="DESELECT")
    for o in details + [obj]:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()

    arm = bpy.data.objects.new("PomRig", bpy.data.armatures.new("PomRig"))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, a, b) in BONES.items():
        e = arm.data.edit_bones.new(name)
        drop = Vector((0, 0, 0 if name == "root" or name[:3] in ("leg", "foo") else -SIT))
        e.head, e.tail = Vector(a) + drop, Vector(b) + drop
        if parent:
            e.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    obj.parent = arm
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    # 4 os par sommet au maximum, comme l'attend le glTF
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    return arm


# ------------------------------------------------------------------ animations
FPS = 30


def pose(arm, frame, rot, loc=(0, 0, 0), squash=1.0, reach=0.0, feet=1.0):
    """rot : {os: (x, y, z)} en degrés, axes du monde. X négatif = vers l'avant pour un membre qui pend, vers le haut pour une jambe.
    reach : allongement des jambes, le long de la jambe. feet : taille des pieds."""
    for b in arm.pose.bones:
        b.rotation_mode = "QUATERNION"
        x, y, z = (math.radians(v) for v in rot.get(b.name, (0, 0, 0)))
        q = Quaternion((1, 0, 0), x) @ Quaternion((0, 0, 1), z) @ Quaternion((0, 1, 0), y)
        rest = b.bone.matrix_local.to_quaternion()
        b.rotation_quaternion = rest.inverted() @ q @ rest
        b.keyframe_insert("rotation_quaternion", frame=frame)
        if b.name.startswith("foot"):
            axis = b.parent.bone.tail_local - b.parent.bone.head_local
            b.location = rest.inverted() @ (axis.normalized() * reach + Vector((0, 0, ANKLE * (feet - 1))))   # la plante reste au sol
            b.scale = (feet,) * 3
            b.keyframe_insert("scale", frame=frame)
            b.keyframe_insert("location", frame=frame)
        if b.name == "root":
            b.location = rest.inverted() @ Vector(loc)
            b.scale = (squash**-0.5, squash, squash**-0.5)   # l'axe Y de l'os root est la verticale
            b.keyframe_insert("location", frame=frame)
            b.keyframe_insert("scale", frame=frame)


def arms(rx, ry_r, lx=None, ry_l=None, fore=0):
    """Bras droit (rx, abaissement) et gauche ; abaissement 0 = bras à l'horizontale."""
    lx = rx if lx is None else lx
    ry_l = ry_r if ry_l is None else ry_l
    return {"armR": (rx, -ry_r, 0), "armL": (lx, ry_l, 0), "forearmR": (fore, 0, 0), "forearmL": (fore, 0, 0)}


def animate(arm):
    arm.animation_data_create()

    def action(name, keys):
        a = bpy.data.actions.new(name)
        a.use_fake_user = True
        arm.animation_data.action = a
        for k in keys:
            pose(arm, *k)

    # Jambes : x < 0 les lève, x > 0 les baisse ; pieds : idem
    def legs(rx, foot=0, spread=0, lx=None):
        lx = rx if lx is None else lx
        return {"legR": (rx, 0, -spread), "legL": (lx, 0, spread), "footR": (foot, 0, 0), "footL": (foot, 0, 0)}

    idle = []
    for i in range(9):
        s, c = math.sin(i / 8 * math.tau), math.cos(i / 8 * math.tau)
        idle.append((i * 8, {**arms(4 * s, 46 + 3 * s), **legs(-3 - 3 * s, -4 * s, lx=-3 + 3 * s), "head": (2 * c, 4 * s, 0), "chest": (1.5 * s, 0, 0),
                             "tail1": (0, 0, 14 * s), "tail2": (0, 0, 14 * c), "tail3": (0, 0, 10 * c)}, (0, 0, 0), 1 + 0.012 * s))
    action("Idle", idle)

    # Déplacement : petits bonds, toujours assis
    crouch = ({**arms(25, 48), **legs(-11), "hips": (9, 0, 0), "head": (6, 0, 0), "tail1": (-6, 0, 0)}, (0, 0, 0), 0.80)
    action("Run", [(0, *crouch),
                   (3, {**arms(-5, 30), **legs(-9, 2), "hips": (12, 0, 0), "head": (-6, 0, 0), "tail1": (10, 0, 0)}, (0, 0, 0.12), 1.12),
                   (7, {**arms(-30, -12), **legs(-20, -14, 5), "hips": (0, 0, 0), "head": (-2, 0, 0), "tail1": (-14, 0, 0), "tail2": (-10, 0, 0)}, (0, 0, 0.42), 1.03),
                   (11, {**arms(-15, -20), **legs(-14, -8, 5), "hips": (-5, 0, 0), "head": (4, 0, 0), "tail1": (-24, 0, 0), "tail2": (-14, 0, 0)}, (0, 0, 0.24), 1.06),
                   (14, {**arms(10, 25), **legs(-3), "hips": (3, 0, 0), "head": (8, 0, 0), "tail1": (-12, 0, 0)}, (0, 0, 0), 0.94),
                   (16, *crouch)])

    action("Jump", [(0, {**arms(20, 50), **legs(-10), "hips": (8, 0, 0)}, (0, 0, 0), 0.76),
                    (4, {**arms(-150, 45), **legs(32, 12), "head": (-10, 0, 0), "tail1": (18, 0, 0)}, (0, 0, 0), 1.15, 0.05),
                    (12, {**arms(-135, 35), **legs(14, 0, 4), "head": (-8, 0, 0), "tail1": (6, 0, 0)}, (0, 0, 0), 1.03)])
    fall = lambda k: ({**arms(-15 + 8 * k, -28 - 14 * k), **legs(-22 - 6 * k, -14, 6), "head": (10, 0, 0), "tail1": (-28, 0, 0), "tail2": (-15 - 8 * k, 0, 0)}, (0, 0, 0), 1.03)
    action("Fall", [(0, *fall(0)), (4, *fall(1)), (8, *fall(0))])
    action("Land", [(0, {**arms(-10, 15), **legs(-6, 0, 8), "hips": (10, 0, 0), "head": (12, 0, 0)}, (0, 0, 0), 0.66),
                    (4, {**arms(0, 40), **legs(-8)}, (0, 0, 0), 1.08), (9, {**arms(0, 46), **legs(-3)}, (0, 0, 0), 1.0)])
    sit = {**arms(0, 46), **legs(-3)}
    action("Throw", [(0, sit), (3, {**arms(-205, 62, -40, 38), **legs(-12, 0, lx=4), "chest": (-12, 0, -28), "head": (4, 0, 18)}),
                     (6, {**arms(-75, 70, 25, 42), **legs(2, 0, lx=-10), "chest": (18, 0, 26), "head": (-10, 0, -18), "forearmR": (-15, 0, 0)}),
                     (9, {**arms(-30, 60, 15, 44), **legs(0, 0, lx=-6), "chest": (14, 0, 20), "head": (-8, 0, -12)}), (14, sit)])

    # Attaque assise : il lève les pieds, puis tend les jambes et écrase devant lui (impact à la frame 9)
    slam = {**arms(35, 30), **legs(-7, 4, 3), "hips": (7, 0, 0), "chest": (10, 0, 0), "head": (4, 0, 0), "tail1": (14, 0, 0)}
    action("Stomp", [(0, sit),
                     (6, {**arms(40, 22), **legs(-62, -12, 2), "hips": (-20, 0, 0), "chest": (-6, 0, 0), "head": (16, 0, 0), "tail1": (20, 0, 0)}, (0, 0, 0), 0.94, 0.08, BIG),
                     (9, slam, (0, 0, 0), 0.95, 0.62, BIG), (13, slam, (0, 0, 0), 1.0, 0.56, BIG), (19, sit)])

    # Attaque aérienne : jambes tendues vers le bas. Le corps est remonté pour que les plantes de pieds soient à l'origine.
    action("Pound", [(0, {**arms(-60, 30), **legs(-45, -10), "head": (8, 0, 0)}, (0, 0, 0.45), 0.92),
                     (4, {**arms(-160, 45), **legs(84, 0, 0), "head": (14, 0, 0), "tail1": (-35, 0, 0)}, (0, 0, 0.74), 1.0, 0.28, BIG),
                     (10, {**arms(-170, 40), **legs(84, 0, 0), "head": (16, 0, 0), "tail1": (-42, 0, 0), "tail2": (-20, 0, 0)}, (0, 0, 0.82), 1.0, 0.36, BIG)])


# ------------------------------------------------------------------ rendus de contrôle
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


def shot(name, angle, height=1.45, dist=5.0, target=(0, -0.05, 0.92)):
    a = math.radians(angle)       # 0 = de face, 90 = depuis sa gauche, 180 = de dos
    cam, t = bpy.context.scene.camera, Vector(target)
    cam.location = (t.x + math.sin(a) * dist, t.y - math.cos(a) * dist, height)
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = build_mesh()
    print("maillage :", len(obj.data.vertices), "sommets")
    bake(obj)
    arm = rig(obj)
    bpy.context.scene.render.fps = FPS
    animate(arm)

    bpy.ops.object.select_all(action="DESELECT")
    for o in (obj, arm):
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True, export_animation_mode="ACTIONS",
                              export_image_format="JPEG", export_jpeg_quality=88, export_yup=True)
    print("glb :", round(os.path.getsize(GLB) / 1e6, 2), "Mo ;", [a.name for a in bpy.data.actions])

    stage()
    sc = bpy.context.scene
    use = lambda n, f: (setattr(arm.animation_data, "action", bpy.data.actions[n]), sc.frame_set(f))
    use("Idle", 0)
    for name, ang in (("face", 0), ("trois_quarts", 35), ("profil", 90), ("dos", 180)):
        shot(name, ang)
    shot("visage", 0, 1.45, 2.6, (0, 0, 1.28))
    shot("bouche", 0, 0.75, 2.3, (0, -0.3, 1.12))
    shot("assis_photo", 6, 2.6, 4.2, (0, -0.1, 0.85))
    for name, frame in (("Run", 0), ("Run", 7), ("Jump", 6), ("Throw", 3), ("Stomp", 6), ("Stomp", 9), ("Pound", 8)):
        use(name, frame)
        shot(f"anim_{name.lower()}_{frame}", -40 if name == "Throw" else 40)
    use("Idle", 0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "pom.blend"))


main()
