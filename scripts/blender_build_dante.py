#!/usr/bin/env python3
"""
Blender 5.3+ Headless 3D Costume, Two-Tone One-Shoulder Cloak, Astrolabe, & Ponytail Sculptor
for Dante Vesper (Aizn Zero: Crossphase - 25k Hero Tier Pipeline).

Imports CC0 VRoid male base `Sakurada_Fumiriya.vrm` and sculpts Dante's canon 3-layer
Astrolabe Scriptorium attire matching `docs/08-overhaul/02-character-sheets/concepts/dante-turnaround-ref.jpg`:
  - Base layer: Crisp ivory linen dress shirt (`#EFE8DA`) with open V-collar lapels and rolled-up
                sleeves below elbows (`|x| = 0.435`) exposing bare forearms + fingerless dark ink glove
                strictly on RightHand (`+X`)
  - Mid layer: Tailored charcoal-plum fitted waistcoat (`#2C252E`) with 4 bronze buttons, back cinch
               strap, LCP-02 calculus parchment slip peeking from pocket, diagonal leather chest bandolier
               carrying 4 translucent teal-slate `Glass_Vials` with bronze caps, tailored dark trousers,
               leather belt with bronze buckle, chained leather pocket notebook on right hip, and tall
               cuffed dark brown riding boots (`bind_boot_leg_weights`, zero cross-foot bridging)
  - Outer layer: True two-tone closed-wall Asymmetric Left-Shoulder Archivist Cloak (outer deep wine-plum
                 wool `#542838` with bronze trim + inner alchemy teal-slate lining `#44635C`), pinned by
                 twin antique-bronze medallions at front-left collarbone (zero LeftUpperArm weights -> zero wings!)
  - Hair & Weapons: Sculpted low loose nape ponytail (`Dante_NapePonytail`) + 3-ring Quicksilver Astrolabe
                    poised cleanly above LeftHand palm + LCP-02 brass Slide-Rule Stylus in RightHand!

Outputs `assets-raw/models/generated/dante_blender_parts.glb` for assembly by `scripts/build-hero-vrm.py`.
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_vrm_kit import (
    clear_scene,
    make_simple_mat,
    smooth_shade,
    apply_all_modifiers,
    bind_single_bone,
    bind_boot_leg_weights,
    assign_uv_mapped,
    extract_welded_skin_ref,
    transfer_skin_weights,
    decimate_clean,
    clone_bisected_skin,
    inflate_along_normals,
    add_boundary_rim,
    add_beveled_box,
    build_ring_strap,
    join_parts,
    export_skinned_parts_glb,
)

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE_VRM = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'cc0-bases', 'Sakurada_Fumiriya.vrm')
OUT_GLB = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated', 'dante_blender_parts.glb')

# Semantic UV layout on Dante's 2048x2048 Body_Cloth atlas (glTF V-down rects)
CLOTH_UV = {
    'cloak_outer':  (0.03, 0.03, 0.47, 0.47),  # Deep Scriptorium Wine-Plum Wool (#542838) + bronze trim
    'cloak_lining': (0.53, 0.03, 0.97, 0.47),  # Alchemy Teal-Slate Inner Lining (#44635C) + bronze edge
    'waistcoat':    (0.03, 0.53, 0.47, 0.72),  # Tailored Charcoal-Plum Waistcoat (#2E2731)
    'trousers':     (0.03, 0.78, 0.47, 0.97),  # Fitted Dark Archivist Trousers (#231F28)
    'shirt':        (0.53, 0.53, 0.72, 0.72),  # Crisp Ivory Linen Dress Shirt (#EFE8DA)
    'parchment':    (0.78, 0.53, 0.97, 0.72),  # LCP-02 Calculus + Rite Calligraphy Parchment (#EFE6D2)
    'leather':      (0.53, 0.78, 0.97, 0.97),  # Dark Burnished Leather Boots, Belt, Bandolier, Notebook (#3A2B26)
}

METAL_UV = {
    'bronze':    (0.04, 0.04, 0.46, 0.46),  # Aged Astrolabe Bronze (#B28A45)
    'darkmetal': (0.54, 0.04, 0.96, 0.46),  # Dark Gunmetal / Ink Iron (#282026)
    'ivory':     (0.04, 0.54, 0.46, 0.96),  # Slide-Rule Enamel / Notebook Pages (#EFE8DA)
    'quicksilver': (0.54, 0.54, 0.96, 0.96), # Luminous Quicksilver Core (#8FC8B8)
}

HAIR_PONY_UV = (0.54, 0.54, 0.96, 0.96)
VIAL_UV = (0.08, 0.08, 0.92, 0.92)


def assign_grid_uv(obj, uv_rect, u_fn, v_fn):
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv_layer = me.uv_layers.active.data
    u0, v0, u1, v1 = uv_rect
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            tu = max(0.0, min(1.0, u_fn(co)))
            tv = max(0.0, min(1.0, v_fn(co)))
            u = u0 + tu * (u1 - u0)
            v_gltf = v0 + tv * (v1 - v0)
            uv_layer[li].uv = (u, 1.0 - v_gltf)


def build_cuffed_riding_boot(name, side_sign):
    """
    Sculpts Dante's tall cuffed dark-brown leather archivist field boots (`z = 0.000 -> 0.495m`)
    with distinct thick folded-down leather top cuff (`z = 0.405..0.495m`), rounded riding toebox,
    and grounded sole, aligned precisely to `Sakurada_Fumiriya.vrm`'s foot/shin bones (`cx=0.052`)!
    """
    bm = bmesh.new()
    segs = 16
    cx = side_sign * 0.052

    # (z, y_back, y_front, rx_half)
    stations = [
        (0.000, -0.095,  0.146, 0.041),  # Sole bottom
        (0.026, -0.097,  0.150, 0.043),  # Sole welt top
        (0.058, -0.092,  0.140, 0.041),  # Lower vamp / heel
        (0.102, -0.088,  0.078, 0.039),  # Instep arch
        (0.155, -0.084,  0.010, 0.037),  # Ankle
        (0.255, -0.094,  0.006, 0.044),  # Lower calf
        (0.375, -0.105,  0.012, 0.052),  # Upper calf shaft
        (0.410, -0.108,  0.014, 0.054),  # Under cuff tuck
        (0.414, -0.116,  0.022, 0.062),  # Folded cuff bottom lip (distinct step!)
        (0.488, -0.119,  0.026, 0.065),  # Folded cuff top rim
        (0.494, -0.110,  0.018, 0.056),  # Cuff inner top bevel
        (0.455, -0.104,  0.012, 0.050),  # Inner tuck into trouser
    ]
    rings = []
    for z, yb, yf, rx in stations:
        yc = 0.5 * (yb + yf)
        ry = 0.5 * (yf - yb)
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            taper_x = 0.88 if (z < 0.085 and ca > 0.3) else 1.0
            ring.append(bm.verts.new((cx + sa * rx * taper_x, yc + ca * ry, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((rings[r][i], rings[r][inext], rings[r + 1][inext], rings[r + 1][i]))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_shirt_collar_lapels(name):
    """Crisp folded open V-neck ivory dress shirt collar framing Dante's bare neck & sternum."""
    bm = bmesh.new()
    for sgn in (-1.0, 1.0):
        seg_u, seg_v = 8, 3
        grid = []
        for iv in range(seg_v + 1):
            tv = iv / seg_v  # 0 = inner neck edge, 1 = outer folded collar tip
            row = []
            for iu in range(seg_u + 1):
                tu = iu / seg_u  # 0 = front V opening (+28 deg), 1 = back center (178 deg)
                ang = sgn * math.radians(28.0 + tu * 150.0)
                r_in = 0.064
                # Smooth pointed dress-shirt collar wings cleanly framing collarbone seam
                r_out = 0.106 + 0.016 * ((1.0 - tu) ** 1.3)
                r = r_in + (r_out - r_in) * tv
                z_top = 1.602 - 0.028 * (1.0 - tu)
                z_bot = 1.545 - 0.025 * ((1.0 - tu) ** 1.5)
                z = z_top * (1.0 - tv) + z_bot * tv
                x = r * math.sin(ang)
                y = 0.008 + r * 0.94 * math.cos(ang)
                row.append(bm.verts.new((x, y, z)))
            grid.append(row)
        for iv in range(seg_v):
            for iu in range(seg_u):
                if sgn > 0:
                    bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                else:
                    bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    sol = obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0040
    sol.offset = 0.5
    sol.use_rim = True
    apply_all_modifiers(obj)
    smooth_shade(obj)
    return obj


def build_two_tone_asymmetric_cloak(name):
    """
    Sculpts Dante's iconic Scriptorium Asymmetric One-Shoulder Cloak (`dante-turnaround-ref.jpg`)
    as an explicit CLOSED TWO-WALL SHELL so the outer face maps strictly to deep wine-plum wool
    (`CLOTH_UV['cloak_outer']` with bronze filigree hem) while the inner lining face maps strictly
    to alchemy teal-slate (`CLOTH_UV['cloak_lining']`), with ZERO z-fighting!

    Silhouette geometry:
      1. Draped Collar Mantle wrapping neck/collarbones (`z = 1.47..1.59`), narrower on Right (`+X`)
         and flaring richly across Left shoulder (`-X`)!
      2. Sweeping Left-Side & Back-Left Cloak Cape (`-X` side & `-Y` back) cascading from Left shoulder
         (`z = 1.57`) down to mid-thigh (`z = 0.72` on outer-left, sweeping diagonally upward across back
         to `z = 0.96` behind spine, leaving Dante's entire RIGHT back & waistcoat exposed!).
    """
    bm = bmesh.new()
    uv_layer_bm = bm.loops.layers.uv.new('UVMap')

    def add_two_tone_patch(grid_pts, thickness=0.0065, close_u=False):
        """Given 2D list of Vector `(nv+1) x (nu+1)`, builds sealed outer (wine-plum) + inner (teal-slate) shell."""
        nv = len(grid_pts) - 1
        nu = len(grid_pts[0]) - 1
        out_v = [[None] * (nu + 1) for _ in range(nv + 1)]
        in_v = [[None] * (nu + 1) for _ in range(nv + 1)]

        # Estimate outward normals cleanly per grid sample
        for iv in range(nv + 1):
            for iu in range(nu + 1):
                p = grid_pts[iv][iu]
                pu0 = grid_pts[iv][(iu - 1) % nu if close_u else max(0, iu - 1)]
                pu1 = grid_pts[iv][(iu + 1) % nu if close_u else min(nu, iu + 1)]
                pv0 = grid_pts[max(0, iv - 1)][iu]
                pv1 = grid_pts[min(nv, iv + 1)][iu]
                du = pu1 - pu0
                dv = pv1 - pv0
                n = du.cross(dv)
                if n.length < 1e-6:
                    n = Vector((p.x, p.y, 0.0))
                n.normalize()
                # Ensure normal points generally outward away from torso centerline (0, 0.01, z)
                radial = Vector((p.x, p.y - 0.01, 0.15 if iv == 0 else 0.0))
                if n.dot(radial) < 0:
                    n = -n
                out_v[iv][iu] = bm.verts.new(p + n * (thickness * 0.5))
                in_v[iv][iu] = bm.verts.new(p - n * (thickness * 0.5))

        uo0, vo0, uo1, vo1 = CLOTH_UV['cloak_outer']
        ui0, vi0, ui1, vi1 = CLOTH_UV['cloak_lining']

        def map_uv(face, rect, uvs):
            r_u0, r_v0, r_u1, r_v1 = rect
            for lp, (tu, tv) in zip(face.loops, uvs):
                u = r_u0 + tu * (r_u1 - r_u0)
                v_gltf = r_v0 + tv * (r_v1 - r_v0)
                lp[uv_layer_bm].uv = (u, 1.0 - v_gltf)

        for iv in range(nv):
            tv0, tv1 = iv / nv, (iv + 1) / nv
            for iu in range(nu):
                tu0, tu1 = iu / nu, (iu + 1) / nu
                # Outer wine-plum face
                f_out = bm.faces.new((out_v[iv][iu], out_v[iv + 1][iu], out_v[iv + 1][iu + 1], out_v[iv][iu + 1]))
                map_uv(f_out, CLOTH_UV['cloak_outer'], [(tu0, tv0), (tu0, tv1), (tu1, tv1), (tu1, tv0)])
                # Inner teal-slate lining face (opposite winding!)
                f_in = bm.faces.new((in_v[iv][iu], in_v[iv][iu + 1], in_v[iv + 1][iu + 1], in_v[iv + 1][iu]))
                map_uv(f_in, CLOTH_UV['cloak_lining'], [(tu0, tv0), (tu1, tv0), (tu1, tv1), (tu0, tv1)])

        # Seal all 4 perimeter edges with outer-color border rim quads
        for iu in range(nu):
            tu0, tu1 = iu / nu, (iu + 1) / nu
            f_top = bm.faces.new((out_v[0][iu], out_v[0][iu + 1], in_v[0][iu + 1], in_v[0][iu]))
            map_uv(f_top, CLOTH_UV['cloak_outer'], [(tu0, 0.02), (tu1, 0.02), (tu1, 0.04), (tu0, 0.04)])
            f_bot = bm.faces.new((out_v[nv][iu], in_v[nv][iu], in_v[nv][iu + 1], out_v[nv][iu + 1]))
            map_uv(f_bot, CLOTH_UV['cloak_outer'], [(tu0, 0.96), (tu0, 0.98), (tu1, 0.98), (tu1, 0.96)])
        if not close_u:
            for iv in range(nv):
                tv0, tv1 = iv / nv, (iv + 1) / nv
                f_s0 = bm.faces.new((out_v[iv][0], in_v[iv][0], in_v[iv + 1][0], out_v[iv + 1][0]))
                map_uv(f_s0, CLOTH_UV['cloak_outer'], [(0.02, tv0), (0.04, tv0), (0.04, tv1), (0.02, tv1)])
                f_s1 = bm.faces.new((out_v[iv][nu], out_v[iv + 1][nu], in_v[iv + 1][nu], in_v[iv][nu]))
                map_uv(f_s1, CLOTH_UV['cloak_outer'], [(0.96, tv0), (0.96, tv1), (0.98, tv1), (0.98, tv0)])

    # --- PART A: Draped Front-Chest Collar Scarf wrapping from Right Collarbone (+56 deg) to Left Shoulder (-105 deg) ---
    nu_c, nv_c = 18, 6
    cowl_pts = []
    for iv in range(nv_c + 1):
        tv = iv / nv_c  # 0 = neck collar rim, 1 = draped scarf border across upper chest
        row = []
        for iu in range(nu_c + 1):
            tu = iu / nu_c
            # Sweeps smoothly across front chest & over left collarbone (+56 deg -> 0 front -> -112 deg left shoulder)
            ang = math.radians(56.0 - tu * 168.0)
            left_bias = max(0.0, math.cos(ang - math.radians(-90.0)))
            front_bias = max(0.0, math.cos(ang))

            rx_top, ry_top = 0.088, 0.084
            rx_bot = 0.142 + 0.092 * (left_bias ** 0.85)
            ry_bot = 0.130 + 0.022 * front_bias

            rx = rx_top + (rx_bot - rx_top) * (tv ** 0.72)
            ry = ry_top + (ry_bot - ry_top) * (tv ** 0.72)

            z_top = 1.592 - 0.032 * front_bias
            z_bot = 1.488 - 0.085 * (left_bias ** 0.90) - 0.015 * front_bias
            z = z_top * (1.0 - tv) + z_bot * tv
            ripple = 0.005 * math.sin(tv * math.pi * 3.0) * math.sin(tu * math.pi * 4.0)
            x = (rx + ripple) * math.sin(ang)
            y = 0.014 + (ry + ripple) * math.cos(ang)
            row.append(Vector((x, y, z)))
        cowl_pts.append(row)
    add_two_tone_patch(cowl_pts, thickness=0.0065)

    # --- PART B: Continuous Rounded Left-Shoulder Mantle + Sweeping Asymmetric Back-Left Cloak ---
    # Flows SEAMLESSLY in one unbroken piece from neck base (`z=1.592`), arching smoothly OVER the entire
    # Left shoulder cap (`-X`, zero exposed white shoulder, zero square top corner!), and cascading down
    # the left side & back-left to diagonal hem (`z = 0.73..0.97`) revealing vibrant TEAL-SLATE inner lining!
    nu_p, nv_p = 20, 14
    panel_pts = []
    for iv in range(nv_p + 1):
        tv = iv / nv_p  # 0 = neck collar base (1.592), 0.18 = rounded left shoulder cap, 1.0 = diagonal lower hem
        row = []
        for iu in range(nu_p + 1):
            tu = iu / nu_p  # 0 = front-left clasp (-34 deg), 0.35 = outer left shoulder (-94 deg), 1.0 = back-right shoulder (-212 deg)
            ang_top = math.radians(-34.0 - tu * 178.0)
            ang_bot = math.radians(-58.0 - tu * 142.0)
            # Blend azimuth smoothly below shoulder line
            t_hang = max(0.0, (tv - 0.16) / 0.84)
            ang = ang_top * (1.0 - t_hang) + ang_bot * t_hang

            left_side = max(0.0, math.cos(ang - math.radians(-92.0)))
            back_bias = max(0.0, -math.cos(ang))

            if tv < 0.18:
                # Smooth rounded dome arching cleanly OVER the top of Dante's left shoulder (`z = 1.594 -> 1.545`)!
                ts = tv / 0.18
                arch = math.sin(ts * math.pi * 0.5)
                rx = 0.088 + (0.148 + 0.095 * (left_side ** 0.80) - 0.088) * arch
                ry = 0.084 + (0.125 + 0.025 * back_bias - 0.084) * arch
                z = 1.594 - (0.042 + 0.032 * left_side) * (ts ** 1.4)
                fold = 0.0
            else:
                # Graceful weighted wool cascade from rounded shoulder cap down to diagonal Scriptorium hem
                th = (tv - 0.18) / 0.82
                rx_sh = 0.148 + 0.095 * (left_side ** 0.80)
                ry_sh = 0.125 + 0.025 * back_bias
                rx_bot = 0.230 + 0.150 * (left_side ** 0.78)
                ry_bot = 0.208 + 0.062 * back_bias
                rx = rx_sh + (rx_bot - rx_sh) * (th ** 0.90)
                ry = ry_sh + (ry_bot - ry_sh) * (th ** 0.90)
                z_sh = 1.594 - (0.042 + 0.032 * left_side)
                z_bot = 0.740 + 0.115 * max(0.0, (0.28 - tu) / 0.28) + 0.230 * max(0.0, (tu - 0.45) / 0.55) ** 1.15
                z = z_sh * (1.0 - th) + z_bot * th
                fold = 0.019 * math.sin(tu * math.pi * 4.5) * (th ** 1.25)

            x = (rx + fold) * math.sin(ang)
            y = 0.008 + (ry + fold) * math.cos(ang)
            row.append(Vector((x, y, z)))
        panel_pts.append(row)
    add_two_tone_patch(panel_pts, thickness=0.0065)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_diagonal_vial_bandolier(skin_ref):
    """
    Sculpts Dante's diagonal leather chest bandolier strap from Left collarbone (`-X, z=1.52`)
    across front chest to Right lower ribs (`+X, z=1.22`) carrying 4 translucent teal-slate
    `Glass_Vials` with antique-bronze caps & leather holsters!
    """
    leather_parts = []
    metal_parts = []
    vial_parts = []

    # Curved strap hugging front chest contour (y ~ +0.125..+0.132 in Blender front)
    bm_s = bmesh.new()
    segs = 16
    half_w = 0.024
    strip = []
    for i in range(segs + 1):
        t = i / segs  # 0 = left upper chest/shoulder (-0.095, 1.525) -> 1 = right waist (+0.118, 1.195)
        x = -0.095 + t * 0.213
        z = 1.525 - t * 0.330
        # Elliptical chest wrap curve (`y_front` peaks at center chest `t=0.45` around +0.138)
        y = 0.105 + 0.036 * math.sin(math.pi * (0.12 + 0.76 * t))
        # Perpendicular width direction along chest surface
        tangent = Vector((0.213, 0.0, -0.330)).normalized()
        normal = Vector((x * 1.4, 1.0, 0.0)).normalized()
        side = tangent.cross(normal).normalized()
        p_c = Vector((x, y, z))
        strip.append((bm_s.verts.new(p_c - side * half_w), bm_s.verts.new(p_c + side * half_w)))
    for i in range(segs):
        bm_s.faces.new((strip[i][0], strip[i][1], strip[i + 1][1], strip[i + 1][0]))
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    me_s = bpy.data.meshes.new('Dante_ChestBandolier')
    bm_s.to_mesh(me_s)
    bm_s.free()
    strap_obj = bpy.data.objects.new('Dante_ChestBandolier', me_s)
    bpy.context.collection.objects.link(strap_obj)
    sol = strap_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.007
    sol.offset = 0.7
    apply_all_modifiers(strap_obj)
    smooth_shade(strap_obj)
    leather_parts.append(strap_obj)

    # 4 Glass Alchemical Ink Vials strapped neatly along the front bandolier (`t = 0.24, 0.38, 0.52, 0.66`)
    for k, t in enumerate([0.24, 0.38, 0.52, 0.66]):
        x = -0.095 + t * 0.213
        z = 1.525 - t * 0.330
        y = 0.114 + 0.036 * math.sin(math.pi * (0.12 + 0.76 * t))
        # Tilt vials perpendicular to the diagonal bandolier (~ -32 deg around Y)
        v_xf = (
            Matrix.Translation((x, y, z))
            @ Euler((math.radians(6), math.radians(-30), math.radians(x * 80)), 'XYZ').to_matrix().to_4x4()
        )
        # Translucent teal-slate glass cylinder (`Glass_Vials`)
        bm_v = bmesh.new()
        bmesh.ops.create_cone(
            bm_v, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.0115, radius2=0.0115, depth=0.056,
            matrix=v_xf,
        )
        bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)
        me_v = bpy.data.meshes.new(f'Dante_InkVial_{k}')
        bm_v.to_mesh(me_v)
        bm_v.free()
        v_obj = bpy.data.objects.new(f'Dante_InkVial_{k}', me_v)
        bpy.context.collection.objects.link(v_obj)
        smooth_shade(v_obj)
        vial_parts.append(v_obj)

        # Antique-bronze screw cap & base ring (`Acc_Metal`)
        bm_m = bmesh.new()
        bmesh.ops.create_cone(
            bm_m, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.013, radius2=0.011, depth=0.016,
            matrix=v_xf @ Matrix.Translation((0, 0, 0.034)),
        )
        bmesh.ops.create_cone(
            bm_m, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.013, radius2=0.013, depth=0.010,
            matrix=v_xf @ Matrix.Translation((0, 0, -0.028)),
        )
        bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
        me_m = bpy.data.meshes.new(f'Dante_VialCap_{k}')
        bm_m.to_mesh(me_m)
        bm_m.free()
        m_obj = bpy.data.objects.new(f'Dante_VialCap_{k}', me_m)
        bpy.context.collection.objects.link(m_obj)
        smooth_shade(m_obj)
        metal_parts.append(m_obj)

        # Tiny leather holster loop clamping middle of vial
        bm_l = bmesh.new()
        bmesh.ops.create_cone(
            bm_l, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.0138, radius2=0.0138, depth=0.014,
            matrix=v_xf @ Matrix.Translation((0, 0, -0.006)),
        )
        bmesh.ops.recalc_face_normals(bm_l, faces=bm_l.faces)
        me_l = bpy.data.meshes.new(f'Dante_VialLoop_{k}')
        bm_l.to_mesh(me_l)
        bm_l.free()
        l_obj = bpy.data.objects.new(f'Dante_VialLoop_{k}', me_l)
        bpy.context.collection.objects.link(l_obj)
        smooth_shade(l_obj)
        leather_parts.append(l_obj)

    return leather_parts, metal_parts, vial_parts


def build_chained_pocket_notebook():
    """Sculpts Dante's leather field notebook + parchment pages + brass chain hanging on RIGHT hip (+X)."""
    leather_parts = []
    metal_parts = []

    # Leather hardcover notebook at right hip (+0.165, +0.020, 1.075)
    nb_xf = (
        Matrix.Translation((0.168, 0.015, 1.078))
        @ Euler((math.radians(4), math.radians(8), math.radians(-10)), 'XYZ').to_matrix().to_4x4()
    )
    bm_nb = bmesh.new()
    bmesh.ops.create_cube(bm_nb, size=1.0, matrix=nb_xf @ Matrix.Diagonal((0.036, 0.098, 0.132, 1.0)))
    bmesh.ops.bevel(bm_nb, geom=bm_nb.edges[:], offset=0.004, segments=2, affect='EDGES')
    me_nb = bpy.data.meshes.new('Dante_PocketNotebook')
    bm_nb.to_mesh(me_nb)
    bm_nb.free()
    nb_obj = bpy.data.objects.new('Dante_PocketNotebook', me_nb)
    bpy.context.collection.objects.link(nb_obj)
    smooth_shade(nb_obj)
    leather_parts.append(nb_obj)

    # Cream parchment page edges peeking cleanly along front/bottom of notebook
    bm_pg = bmesh.new()
    bmesh.ops.create_cube(bm_pg, size=1.0, matrix=nb_xf @ Matrix.Translation((0.0, 0.005, -0.002)) @ Matrix.Diagonal((0.026, 0.094, 0.122, 1.0)))
    me_pg = bpy.data.meshes.new('Dante_NotebookPages')
    bm_pg.to_mesh(me_pg)
    bm_pg.free()
    pg_obj = bpy.data.objects.new('Dante_NotebookPages', me_pg)
    bpy.context.collection.objects.link(pg_obj)
    smooth_shade(pg_obj)
    metal_parts.append((pg_obj, 'ivory'))

    # Antique-bronze strap clasp & corner guards + graceful catenary brass chain to front belt!
    bm_ch = bmesh.new()
    # Spine clasp bar
    bmesh.ops.create_cube(bm_ch, size=1.0, matrix=nb_xf @ Matrix.Diagonal((0.042, 0.104, 0.018, 1.0)))
    # Hanging catenary chain beads from front-right belt (0.095, 0.115, 1.155) to notebook (0.168, 0.045, 1.125)
    p0 = Vector((0.088, 0.118, 1.158))
    p1 = Vector((0.168, 0.045, 1.125))
    n_links = 10
    for k in range(n_links + 1):
        t = k / n_links
        p = p0.lerp(p1, t)
        p.z -= 0.055 * math.sin(t * math.pi)
        p.x += 0.018 * math.sin(t * math.pi)
        bmesh.ops.create_icosphere(bm_ch, subdivisions=1, radius=0.0055, matrix=Matrix.Translation(p))
    # Rear catenary chain from notebook back to rear right belt
    p2 = Vector((0.165, -0.025, 1.125))
    p3 = Vector((0.095, -0.092, 1.158))
    for k in range(8):
        t = k / 7.0
        p = p2.lerp(p3, t)
        p.z -= 0.045 * math.sin(t * math.pi)
        p.x += 0.014 * math.sin(t * math.pi)
        bmesh.ops.create_icosphere(bm_ch, subdivisions=1, radius=0.005, matrix=Matrix.Translation(p))
    me_ch = bpy.data.meshes.new('Dante_NotebookChain')
    bm_ch.to_mesh(me_ch)
    bm_ch.free()
    ch_obj = bpy.data.objects.new('Dante_NotebookChain', me_ch)
    bpy.context.collection.objects.link(ch_obj)
    smooth_shade(ch_obj)
    metal_parts.append((ch_obj, 'bronze'))

    return leather_parts, metal_parts


def build_quicksilver_astrolabe(lhand_pos):
    """
    Sculpts Dante's compact palm-poised 3-ring Quicksilver Astrolabe (`Acc_Metal`, `~0.20m` diameter)
    hovering right above his bare LeftHand palm (`lhand_pos + (+0.072, +0.060, +0.088)`).
    """
    parts = []
    center = lhand_pos + Vector((0.072, 0.060, 0.088))

    def add_gimbal_ring(nm, radius, tube_r, rot_deg, ukey='bronze', seg_u=22, seg_v=7):
        bm = bmesh.new()
        rot_m = Euler([math.radians(a) for a in rot_deg], 'XYZ').to_matrix().to_4x4()
        xf = Matrix.Translation(center) @ rot_m
        rings = []
        for i in range(seg_u):
            phi = 2.0 * math.pi * i / seg_u
            rad = Vector((math.cos(phi), 0.0, math.sin(phi)))
            rc = rad * radius
            ring = []
            for j in range(seg_v):
                th = 2.0 * math.pi * j / seg_v
                n = rad * math.cos(th) + Vector((0.0, 1.0, 0.0)) * math.sin(th)
                ring.append(bm.verts.new(xf @ (rc + n * tube_r)))
            rings.append(ring)
        for i in range(seg_u):
            inext = (i + 1) % seg_u
            for j in range(seg_v):
                jn = (j + 1) % seg_v
                bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jn], rings[i][jn]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nm, me)
        bpy.context.collection.objects.link(o)
        smooth_shade(o)
        parts.append((o, ukey))

    add_gimbal_ring('Astrolabe_OuterRing', 0.098, 0.0078, (12, 18, 0), 'bronze', seg_u=22, seg_v=7)
    add_gimbal_ring('Astrolabe_MidRing',   0.076, 0.0064, (-42, 32, 24), 'bronze', seg_u=20, seg_v=6)
    add_gimbal_ring('Astrolabe_InnerRing', 0.054, 0.0052, (58, -28, 40), 'bronze', seg_u=16, seg_v=6)

    bm_ax = bmesh.new()
    ax_xf = Matrix.Translation(center) @ Euler((math.radians(20), math.radians(-35), 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_ax, cap_ends=True, cap_tris=False, segments=8, radius1=0.0035, radius2=0.0035, depth=0.200, matrix=ax_xf)
    for ang_d in (0, 90, 180, 270):
        a = math.radians(ang_d)
        pt = Euler((math.radians(12), math.radians(18), 0), 'XYZ').to_matrix() @ Vector((math.cos(a) * 0.105, 0.0, math.sin(a) * 0.105))
        bmesh.ops.create_icosphere(bm_ax, subdivisions=1, radius=0.008, matrix=Matrix.Translation(center + pt))
    me_ax = bpy.data.meshes.new('Astrolabe_Spindle')
    bm_ax.to_mesh(me_ax)
    bm_ax.free()
    ax_obj = bpy.data.objects.new('Astrolabe_Spindle', me_ax)
    bpy.context.collection.objects.link(ax_obj)
    smooth_shade(ax_obj)
    parts.append((ax_obj, 'bronze'))

    bm_core = bmesh.new()
    bmesh.ops.create_uvsphere(bm_core, u_segments=12, v_segments=8, radius=0.021, matrix=Matrix.Translation(center))
    me_core = bpy.data.meshes.new('Astrolabe_QuicksilverCore')
    bm_core.to_mesh(me_core)
    bm_core.free()
    core_obj = bpy.data.objects.new('Astrolabe_QuicksilverCore', me_core)
    bpy.context.collection.objects.link(core_obj)
    smooth_shade(core_obj)
    parts.append((core_obj, 'quicksilver'))

    return parts


def build_slide_rule_stylus(rhand_pos):
    """
    LCP-02 Axiom-Engineered Brass Slide-Rule Stylus held lightly in Dante's dark-gloved RightHand (`+X`).
    Pre-angled cleanly so the sharp brass ink nib extends downward-forward past his gloved fingers!
    """
    parts = []
    grip = rhand_pos + Vector((0.055, 0.032, -0.024))
    # Point stylus gently forward-downward in A-Pose & Combat
    xf = Matrix.Translation(grip) @ Euler((math.radians(18), math.radians(-42), math.radians(10)), 'XYZ').to_matrix().to_4x4()

    bm_b = bmesh.new()
    # Hexagonal brass stylus barrel (`z = -0.06 -> +0.09`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, cap_tris=False, segments=8, radius1=0.0055, radius2=0.0072, depth=0.145, matrix=xf @ Matrix.Translation((0, 0, 0.015)))
    # Sharp precision ink nib (`z = -0.105 -> -0.058`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, cap_tris=False, segments=8, radius1=0.0012, radius2=0.0055, depth=0.048, matrix=xf @ Matrix.Translation((0, 0, -0.081)))
    # Finial cap ring
    bmesh.ops.create_cone(bm_b, cap_ends=True, cap_tris=False, segments=8, radius1=0.0085, radius2=0.0065, depth=0.016, matrix=xf @ Matrix.Translation((0, 0, 0.095)))
    me_b = bpy.data.meshes.new('Dante_StylusBarrel')
    bm_b.to_mesh(me_b)
    bm_b.free()
    b_obj = bpy.data.objects.new('Dante_StylusBarrel', me_b)
    bpy.context.collection.objects.link(b_obj)
    smooth_shade(b_obj)
    parts.append((b_obj, 'bronze'))

    # Flat ivory-enamel Vernier slide-rule scale cursor (`LCP-02` Axiom ruler detail!)
    bm_r = bmesh.new()
    bmesh.ops.create_cube(bm_r, size=1.0, matrix=xf @ Matrix.Translation((0.0, 0.007, 0.018)) @ Matrix.Diagonal((0.014, 0.005, 0.062, 1.0)))
    me_r = bpy.data.meshes.new('Dante_SlideRuleCursor')
    bm_r.to_mesh(me_r)
    bm_r.free()
    r_obj = bpy.data.objects.new('Dante_SlideRuleCursor', me_r)
    bpy.context.collection.objects.link(r_obj)
    smooth_shade(r_obj)
    parts.append((r_obj, 'ivory'))

    return parts


def build_nape_ponytail(name_hair, name_tie):
    """
    Sculpts Dante's signature low loose nape ponytail (`dante-turnaround-ref.jpg` Back & 3/4 views)
    falling gracefully from the base of his skull (`z = 1.665 -> 1.485`) with 7 layered tapered wavy locks!
    """
    bm = bmesh.new()
    # (dx, dy_offset, z_top, length, rad_top, pitch_deg, roll_deg)
    locks = [
        ( 0.000, -0.096, 1.662, 0.175, 0.022,  14.0,   0.0),  # Main center tail
        (-0.014, -0.098, 1.658, 0.158, 0.016,  16.0, -10.0),  # Left inner sweep
        ( 0.014, -0.098, 1.658, 0.158, 0.016,  16.0,  10.0),  # Right inner sweep
        (-0.024, -0.102, 1.652, 0.138, 0.014,  20.0, -18.0),  # Left loose stray lock
        ( 0.024, -0.102, 1.652, 0.138, 0.014,  20.0,  18.0),  # Right loose stray lock
        (-0.008, -0.112, 1.655, 0.168, 0.015,  22.0,  -5.0),  # Back outer plume L
        ( 0.008, -0.112, 1.655, 0.168, 0.015,  22.0,   5.0),  # Back outer plume R
    ]
    for dx, yc, zt, length, rad, pitch, roll in locks:
        # 4-segment gently curved tapered lock
        segs = 5
        rings = []
        for s in range(segs + 1):
            t = s / segs
            r = rad * (1.0 - 0.88 * (t ** 1.25))
            if s == 0:
                r *= 0.72
            # Gentle outward-downward arc clearing cloak collar cleanly
            lx = dx * (1.0 + 0.55 * t) + math.sin(math.radians(roll)) * length * 0.25 * (t ** 1.3)
            ly = yc - math.sin(math.radians(pitch)) * length * (t ** 1.15) - 0.012 * math.sin(t * math.pi)
            lz = zt - length * t
            ring = []
            for k in range(7):
                a = 2.0 * math.pi * k / 7
                ring.append(bm.verts.new((lx + math.cos(a) * r, ly + math.sin(a) * r * 0.78, lz)))
            rings.append(ring)
        for s in range(segs):
            for k in range(7):
                kn = (k + 1) % 7
                bm.faces.new((rings[s][k], rings[s][kn], rings[s + 1][kn], rings[s + 1][k]))
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name_hair)
    bm.to_mesh(me)
    bm.free()
    hair_obj = bpy.data.objects.new(name_hair, me)
    bpy.context.collection.objects.link(hair_obj)
    smooth_shade(hair_obj)

    tie_obj = build_ring_strap(name_tie, (0.0, -0.096, 1.658), rx=0.022, ry=0.018, height=0.014, thickness=0.006, segs=12)
    return hair_obj, tie_obj


def main():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=BASE_VRM)

    armature = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Body' in o.name)

    skin_ref = extract_welded_skin_ref(body_obj, name='SkinRef', z_min=0.10, z_max=1.63)
    b_lhand = armature.data.bones['J_Bip_L_Hand'].head_local.copy()
    b_rhand = armature.data.bones['J_Bip_R_Hand'].head_local.copy()

    mat_cloth = make_simple_mat('Body_Cloth_dante', (0.34, 0.16, 0.22, 1.0))
    mat_metal = make_simple_mat('Acc_Metal_dante', (0.70, 0.54, 0.27, 1.0))
    mat_vials = make_simple_mat('Glass_Vials_dante', (0.42, 0.72, 0.65, 0.78))
    mat_hair  = make_simple_mat('Hair_dante', (0.14, 0.10, 0.13, 1.0))

    cloth_objs = []
    metal_objs = []
    vial_objs = []
    hair_objs = []

    # =========================================================================
    # 1. BASE LAYER: Ivory Rolled-Sleeve Dress Shirt + Open Collar + Right Fingerless Glove
    # =========================================================================
    shirt = clone_bisected_skin(
        skin_ref, 'Dante_IvoryShirt',
        planes=[
            {'co': (0, 0, 1.240), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.592), 'no': (0, 0, 1), 'clear_outer': True},
            # Rolled sleeves ending cleanly just below elbows (`|x| = 0.435`), exposing bare forearms!
            {'co': (-0.435, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.435, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            # Crisp open collar V-neck exposing bare throat (`z > 1.505`) while keeping upper chest crisp ivory!
            {'co': (0.014, 0.10, 1.505), 'no': (-0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.02 and c.x >= 0.0 and c.z > 1.502},
            {'co': (-0.014, 0.10, 1.505), 'no': ( 0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.02 and c.x <= 0.0 and c.z > 1.502},
        ],
        outward_center_xy=(0.0, 0.01),
    )
    def shirt_off(co, n):
        return 0.0120 if abs(co.x) > 0.14 else 0.0065
    inflate_along_normals(shirt, shirt_off)
    sm_s = shirt.modifiers.new('Smooth', 'SMOOTH')
    sm_s.factor = 0.45
    sm_s.iterations = 2
    apply_all_modifiers(shirt)
    decimate_clean(shirt, ratio=0.58)
    transfer_skin_weights(shirt, skin_ref)
    assign_uv_mapped(shirt, CLOTH_UV['shirt'], mode='cyl', axis='Z')
    smooth_shade(shirt)
    cloth_objs.append(shirt)

    # Crisp rolled linen sleeve cuff bands fitting snugly around rolled sleeves at |x| = 0.425
    for sgn, tag, abone in [(-1.0, 'L', 'J_Bip_L_LowerArm'), (1.0, 'R', 'J_Bip_R_LowerArm')]:
        bm_c = bmesh.new()
        rot_x = Euler((0, math.radians(90), 0), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.create_cone(
            bm_c, cap_ends=False, segments=16, radius1=0.050, radius2=0.047, depth=0.042,
            matrix=Matrix.Translation((sgn * 0.425, 0.016, 1.533)) @ rot_x,
        )
        me_c = bpy.data.meshes.new(f'Dante_RolledCuff_{tag}')
        bm_c.to_mesh(me_c)
        bm_c.free()
        cuff = bpy.data.objects.new(f'Dante_RolledCuff_{tag}', me_c)
        bpy.context.collection.objects.link(cuff)
        sol = cuff.modifiers.new('Solidify', 'SOLIDIFY')
        sol.thickness = 0.008
        sol.offset = 0.7
        apply_all_modifiers(cuff)
        bind_single_bone(cuff, abone)
        assign_uv_mapped(cuff, CLOTH_UV['shirt'], mode='cyl', axis='X')
        smooth_shade(cuff)
        cloth_objs.append(cuff)

    # Turned-down open ivory dress shirt collar wings
    collar = build_shirt_collar_lapels('Dante_ShirtCollar')
    bind_single_bone(collar, 'J_Bip_C_UpperChest')
    assign_uv_mapped(collar, CLOTH_UV['shirt'], mode='cyl', axis='Z')
    cloth_objs.append(collar)

    # Fingerless dark ink glove ONLY on RIGHT hand (+X, x = 0.580..0.678 -> exposes bare fingertips!)
    r_glove = clone_bisected_skin(
        skin_ref, 'Dante_RightInkGlove',
        planes=[
            {'co': (0.580, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': (0.688, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
        ],
        pre_keep=lambda c: (0.56 < c.x < 0.72) and (1.44 < c.z < 1.62),
    )
    inflate_along_normals(r_glove, lambda co, n: 0.0032)
    transfer_skin_weights(r_glove, skin_ref)
    assign_uv_mapped(r_glove, CLOTH_UV['trousers'], mode='cyl', axis='X')
    smooth_shade(r_glove)
    cloth_objs.append(r_glove)

    # =========================================================================
    # 2. MID LAYER: Tailored Charcoal-Plum Waistcoat + Trousers + Belt + Cuffed Boots + Bandolier + Notebook
    # =========================================================================
    waistcoat = clone_bisected_skin(
        skin_ref, 'Dante_Waistcoat',
        planes=[
            {'co': (0, 0, 1.132), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.545), 'no': (0, 0, 1), 'clear_outer': True},
            # Clean tailored waistcoat armhole cuts strictly inside shirt shoulder seams (|x| <= 0.132)!
            {'co': (-0.132, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.132, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            # Deep clean V-neck opening framing crisp ivory dress shirt (`z > 1.415`)
            {'co': (0.016, 0.11, 1.415), 'no': (-0.80, 0.0, 0.60), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.02 and c.x >= 0.0 and c.z > 1.412},
            {'co': (-0.016, 0.11, 1.415), 'no': ( 0.80, 0.0, 0.60), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.02 and c.x <= 0.0 and c.z > 1.412},
        ],
        pre_keep=lambda c: (1.12 < c.z < 1.57) and (abs(c.x) < 0.155),
        outward_center_xy=(0.0, 0.01),
    )
    inflate_along_normals(waistcoat, lambda co, n: 0.0125)
    sm_v = waistcoat.modifiers.new('Smooth', 'SMOOTH')
    sm_v.factor = 0.45
    sm_v.iterations = 2
    apply_all_modifiers(waistcoat)
    add_boundary_rim(waistcoat, inset_depth=0.005)
    decimate_clean(waistcoat, ratio=0.68)
    transfer_skin_weights(waistcoat, skin_ref)
    assign_uv_mapped(waistcoat, CLOTH_UV['waistcoat'], mode='cyl', axis='Z')
    smooth_shade(waistcoat)
    cloth_objs.append(waistcoat)

    # 4 antique-bronze waistcoat buttons down center front + subtle back cinch buckle!
    for k, (bz, by) in enumerate([(1.385, 0.128), (1.330, 0.128), (1.275, 0.125), (1.220, 0.122)]):
        btn = add_beveled_box(f'Dante_VestButton_{k}', (0.0, by, bz), (0.013, 0.008, 0.013), bevel_w=0.003)
        bind_single_bone(btn, 'J_Bip_C_Chest' if k < 2 else 'J_Bip_C_Spine')
        assign_uv_mapped(btn, METAL_UV['bronze'], mode='box')
        metal_objs.append(btn)

    back_cinch = add_beveled_box('Dante_BackCinchBuckle', (0.0, -0.068, 1.245), (0.024, 0.009, 0.016), bevel_w=0.002)
    bind_single_bone(back_cinch, 'J_Bip_C_Spine')
    assign_uv_mapped(back_cinch, METAL_UV['bronze'], mode='box')
    metal_objs.append(back_cinch)

    # LCP-02 MOTIF: Folded calculus + Rite parchment slip peeking cleanly from right-side waistcoat pocket!
    slip = add_beveled_box('Dante_LCP02_CalculusSlip', (0.072, 0.124, 1.222), (0.044, 0.007, 0.056), rot_deg=(-8, 12, -8), bevel_w=0.001)
    bind_single_bone(slip, 'J_Bip_C_Spine')
    assign_uv_mapped(slip, CLOTH_UV['parchment'], mode='planar_front')
    cloth_objs.append(slip)

    # Diagonal Leather Bandolier + 4 Translucent Teal-Slate Glass Ink Vials!
    b_leath, b_metal, b_vials = build_diagonal_vial_bandolier(skin_ref)
    for lo in b_leath:
        transfer_skin_weights(lo, skin_ref)
        assign_uv_mapped(lo, CLOTH_UV['leather'], mode='box')
        cloth_objs.append(lo)
    for mo in b_metal:
        transfer_skin_weights(mo, skin_ref)
        assign_uv_mapped(mo, METAL_UV['bronze'], mode='box')
        metal_objs.append(mo)
    for vo in b_vials:
        transfer_skin_weights(vo, skin_ref)
        assign_uv_mapped(vo, VIAL_UV, mode='cyl', axis='Z')
        vial_objs.append(vo)

    # Tailored Dark Trousers (`z = 0.465 -> 1.185`, tucking cleanly INSIDE folded boot cuffs at z=0.494!)
    trousers = clone_bisected_skin(
        skin_ref, 'Dante_Trousers',
        planes=[
            {'co': (0, 0, 0.465), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.185), 'no': (0, 0, 1), 'clear_outer': True},
        ],
        pre_keep=lambda c: (0.44 < c.z < 1.20) and (abs(c.x) < 0.24),
        outward_center_xy=(0.0, 0.0),
    )
    inflate_along_normals(trousers, lambda co, n: 0.0055 if co.z < 0.54 else 0.0085)
    sm_t = trousers.modifiers.new('Smooth', 'SMOOTH')
    sm_t.factor = 0.40
    sm_t.iterations = 2
    apply_all_modifiers(trousers)
    decimate_clean(trousers, ratio=0.58)
    transfer_skin_weights(trousers, skin_ref)
    # Enforce single-side leg weights below pelvis (z < 0.96) -> zero inner-leg web stretching!
    for v in trousers.data.vertices:
        if v.co.z < 0.96 and abs(v.co.x) > 0.008:
            wrong = '_L_' if v.co.x > 0 else '_R_'
            kept = [(g.group, g.weight) for g in v.groups if wrong not in trousers.vertex_groups[g.group].name]
            tot = sum(w for _, w in kept)
            if tot > 1e-4:
                for g in list(v.groups):
                    if wrong in trousers.vertex_groups[g.group].name:
                        trousers.vertex_groups[g.group].remove([v.index])
                for gi, w in kept:
                    trousers.vertex_groups[gi].add([v.index], w / tot, 'REPLACE')
    assign_uv_mapped(trousers, CLOTH_UV['trousers'], mode='cyl', axis='Z')
    smooth_shade(trousers)
    cloth_objs.append(trousers)

    # Dark Leather Waist Belt + Antique-Bronze Buckle (`z = 1.158`)
    belt = build_ring_strap('Dante_WaistBelt', (0.0, 0.012, 1.158), rx=0.160, ry=0.106, height=0.036, thickness=0.009, segs=28)
    bind_single_bone(belt, 'J_Bip_C_Hips')
    assign_uv_mapped(belt, CLOTH_UV['leather'], mode='cyl', axis='Z')
    cloth_objs.append(belt)

    buckle = add_beveled_box('Dante_BeltBuckle', (0.0, 0.123, 1.158), (0.044, 0.014, 0.042), bevel_w=0.003)
    bind_single_bone(buckle, 'J_Bip_C_Hips')
    assign_uv_mapped(buckle, METAL_UV['bronze'], mode='box')
    metal_objs.append(buckle)

    # Chained Leather Pocket Notebook on right hip (`+X`, `J_Bip_C_Hips`)
    nb_leath, nb_metal = build_chained_pocket_notebook()
    for lo in nb_leath:
        bind_single_bone(lo, 'J_Bip_C_Hips')
        assign_uv_mapped(lo, CLOTH_UV['leather'], mode='box')
        cloth_objs.append(lo)
    for mo, ukey in nb_metal:
        bind_single_bone(mo, 'J_Bip_C_Hips')
        assign_uv_mapped(mo, METAL_UV[ukey], mode='box')
        metal_objs.append(mo)

    # Tall Cuffed Dark Brown Leather Riding Boots (`z = 0.000..0.494`, single-side bound!)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        boot = build_cuffed_riding_boot(f'Dante_Boot_{tag}', sgn)
        bind_boot_leg_weights(boot, sgn, z_ankle=0.145, z_calf=0.280)
        assign_uv_mapped(boot, CLOTH_UV['leather'], mode='cyl', axis='Z')
        cloth_objs.append(boot)

    # =========================================================================
    # 3. OUTER LAYER: Two-Tone Asymmetric Left-Shoulder Archivist Cloak + Twin Bronze Clasp
    # =========================================================================
    cloak = build_two_tone_asymmetric_cloak('Dante_OneShoulderCloak')
    # Bind strictly to UpperChest/Chest (ZERO LeftUpperArm weights -> ZERO wing stretching!)
    # Lower hanging cloak panel (`z < 1.44`) will be smoothly driven by 3 weighted SpringBone chains in build-hero-vrm.py!
    bind_single_bone(cloak, 'J_Bip_C_UpperChest')
    cloth_objs.append(cloak)

    # Twin ornate antique-bronze cloak clasp medallions + crossbar at front-left collarbone (-X)
    for k, cx in enumerate([-0.044, -0.082]):
        bm_cl = bmesh.new()
        bmesh.ops.create_cone(
            bm_cl, cap_ends=True, segments=12, radius1=0.015, radius2=0.013, depth=0.009,
            matrix=Matrix.Translation((cx, 0.132, 1.505)) @ Euler((math.radians(82), 0, math.radians(-14)), 'XYZ').to_matrix().to_4x4(),
        )
        me_cl = bpy.data.meshes.new(f'Dante_CloakClasp_{k}')
        bm_cl.to_mesh(me_cl)
        bm_cl.free()
        cl_obj = bpy.data.objects.new(f'Dante_CloakClasp_{k}', me_cl)
        bpy.context.collection.objects.link(cl_obj)
        bind_single_bone(cl_obj, 'J_Bip_C_UpperChest')
        assign_uv_mapped(cl_obj, METAL_UV['bronze'], mode='box')
        smooth_shade(cl_obj)
        metal_objs.append(cl_obj)
    clasp_bar = add_beveled_box('Dante_CloakClaspBar', (-0.063, 0.134, 1.505), (0.042, 0.008, 0.009), rot_deg=(0, 0, -14), bevel_w=0.002)
    bind_single_bone(clasp_bar, 'J_Bip_C_UpperChest')
    assign_uv_mapped(clasp_bar, METAL_UV['bronze'], mode='box')
    metal_objs.append(clasp_bar)

    # =========================================================================
    # 4. SIGNATURE LOW NAPE PONYTAIL + QUICKSILVER ASTROLABE + SLIDE-RULE STYLUS
    # =========================================================================
    pony_obj, tie_obj = build_nape_ponytail('Dante_NapePonytail', 'Dante_PonytailTie')
    bind_single_bone(pony_obj, 'J_Bip_C_Head')
    assign_uv_mapped(pony_obj, HAIR_PONY_UV, mode='cyl', axis='Z')
    hair_objs.append(pony_obj)

    bind_single_bone(tie_obj, 'J_Bip_C_Head')
    assign_uv_mapped(tie_obj, CLOTH_UV['leather'], mode='box')
    cloth_objs.append(tie_obj)

    for aobj, ukey in build_quicksilver_astrolabe(b_lhand):
        bind_single_bone(aobj, 'J_Bip_L_Hand')
        assign_uv_mapped(aobj, METAL_UV[ukey], mode='box')
        metal_objs.append(aobj)

    for sobj, ukey in build_slide_rule_stylus(b_rhand):
        bind_single_bone(sobj, 'J_Bip_R_Hand')
        assign_uv_mapped(sobj, METAL_UV[ukey], mode='box')
        metal_objs.append(sobj)

    # =========================================================================
    # 5. JOIN & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_cloth = join_parts(cloth_objs, 'Dante_Part_Body_Cloth',  mat_cloth, armature)
    final_metal = join_parts(metal_objs, 'Dante_Part_Acc_Metal',   mat_metal, armature)
    final_vials = join_parts(vial_objs,  'Dante_Part_Glass_Vials', mat_vials, armature)
    final_hair  = join_parts(hair_objs,  'Dante_Part_Hair',        mat_hair,  armature)
    export_skinned_parts_glb(armature, [final_cloth, final_metal, final_vials, final_hair], OUT_GLB)


if __name__ == '__main__':
    main()
