#!/usr/bin/env python3
"""
Blender 5.3+ Headless 3D Sculptor for Enemy #1: Choir Stigmatist (`enemy_choir_stigmatist.vrm`)
(Aizn Zero: Crossphase - Stage 1 Enemy Humanoid Tier: target <= 10,000 tris, hard cap 13,000).

Imports CC0 VRoid base `Darkness_Shibu.vrm` and sculpts the corrupted cathedral Rite zealot
matching `docs/08-overhaul/recipes/stage1-enemies.md`:
  - Pointed Asymmetric Tilted Gothic Hood & Shoulder Mantle (`Choir_PointedHood`) enclosing the
    entire head & crown cleanly with zero bald gaps and zero UpperArm shoulder-wing stretching
  - Sculpted Curved Antique-Bronze Half-Mask (`Choir_BronzeHalfMask`) wrapping upper face &
    temples with recessed dark eye slits and raised gothic nose crest (exposing eerily pale chin!)
  - Multi-Layer Weathered Robes (`Body_Cloth`): full dark inner leggings (`z = 0.25..0.98`),
    sleek dark leather boots (`bind_boot_leg_weights`), frayed dark-indigo cassock with hanging
    liturgical bell sleeves, weathered oxblood front/back Choir tabard & stole with bronze Choir
    emblem, salt-dusted tattered lower hem, and knotted waist cincture rope
  - Hanging Gothic Bronze Censer (`RightHand` bone, pre-angled -60 deg around Blender Y so it
    hangs DEAD VERTICAL in A-Pose & Combat, driven by a pendulum `ChoirCenser` SpringBone chain!)
  - LCP-03 Standing Fracture (`Crystal_Fracture`, outline=0): 5 jagged translucent pale lavender
    frozen-glass shards (`#CFC6F0` / `#382D54`) erupting dramatically over her left shoulder!

Outputs `assets-raw/models/generated/enemy_choir_stigmatist_blender_parts.glb` for assembly.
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
BASE_VRM = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'cc0-bases', 'Darkness_Shibu.vrm')
OUT_GLB = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated', 'enemy_choir_stigmatist_blender_parts.glb')

# Semantic UV layout on Choir Stigmatist's 2048x2048 Body_Cloth atlas (glTF V-down rects)
CLOTH_UV = {
    'oxblood_robe': (0.03, 0.03, 0.47, 0.47),  # Weathered Oxblood Hood, Tabard, & Mantle (#6B1F2E + salt dust)
    'indigo_robe':  (0.53, 0.03, 0.97, 0.47),  # Tattered Dark Indigo-Charcoal Under-Robe (#1B1830 + frayed hem)
    'stole_seal':   (0.03, 0.53, 0.47, 0.72),  # Choir Liturgical Stole with Gold-Bronze Seal Filigree (#6B1F2E + #B08A4A)
    'boots':        (0.03, 0.78, 0.47, 0.97),  # Dark Weathered Cathedral Leather Boots (#18121A)
    'leggings':     (0.53, 0.53, 0.72, 0.72),  # Dark Charcoal Liturgical Leggings (#1A1520)
    'cincture':     (0.78, 0.53, 0.97, 0.72),  # Twisted Liturgical Rope Cincture (#4A3A34)
    'hood_lining':  (0.53, 0.78, 0.97, 0.97),  # Deep Shadow Hood Interior (#140D18)
}

METAL_UV = {
    'bronze':     (0.04, 0.04, 0.46, 0.46),  # Aged Tarnished Cathedral Bronze (#B08A4A)
    'wrought':    (0.54, 0.04, 0.96, 0.46),  # Wrought Dark Iron Chains & Slits (#221A22)
    'slit_dark':  (0.04, 0.54, 0.46, 0.96),  # Abyssal Mask Eye-Slit Void (#0D0910)
    'ember_core': (0.54, 0.54, 0.96, 0.96),  # Pale Lavender-Crimson Censer Glow (#B84862)
}

FRACTURE_UV = (0.08, 0.08, 0.92, 0.92)


def build_pointed_asymmetric_hood(name_hood, name_coif):
    """
    Sculpts:
      1. A dramatic pointed cathedral hood (`name_hood`) overhanging the brow in shadow and sweeping
         into an eerie tilted gothic tail leaning back-right (`z = 1.32 -> 1.72m`)
      2. A tight dark shadow inner coif/wimple (`name_coif`, `#140D18`) covering the entire forehead,
         scalp, ears, and temples down to `z = 1.535` behind the bronze mask (ZERO bald forehead!)
    """
    bm = bmesh.new()
    seg_u = 22
    seg_v = 11
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = overhanging front arch, 0.58 = head crown, 1.0 = tilted pointed tail!
        row = []
        for iu in range(seg_u):
            ang = 2.0 * math.pi * iu / seg_u  # 0 = top brow/crown, pi/2 = right cheek, pi = chin/neck
            if tv < 0.58:
                t1 = tv / 0.58
                top_pinch = max(0.0, math.cos(ang)) ** 2.6
                # Tighter lower brow overhang in front (`t1=0`) so hood frames mask eerily!
                rx = (0.118 + 0.022 * math.sin(t1 * math.pi)) * (1.0 - 0.14 * top_pinch)
                rz = (0.112 + 0.032 * math.sin(t1 * math.pi)) + 0.034 * top_pinch
                bot_drop = max(0.0, -math.cos(ang)) ** 2.0 * 0.042 * (1.0 - 0.35 * t1)
                cx = 0.012 * (t1 ** 1.5)
                cy = 0.098 - 0.225 * t1
                cz = 1.488 + 0.034 * math.sin(t1 * math.pi)
                x = cx + rx * math.sin(ang)
                z = cz + rz * math.cos(ang) - bot_drop
                # Pull top front brow forward (`+4.5cm`) to cast deep dramatic gothic shadow over mask!
                y = cy + 0.045 * max(0.0, math.cos(ang)) * (1.0 - t1) - 0.018 * max(0.0, -math.cos(ang)) * (1.0 - t1)
            else:
                t2 = (tv - 0.58) / 0.42
                taper = max(0.0, 1.0 - t2) ** 0.85
                top_pinch = max(0.0, math.cos(ang)) ** 2.6
                rx = 0.120 * taper * (1.0 - 0.14 * top_pinch)
                rz = (0.126 + 0.034 * top_pinch) * taper
                cx = 0.012 + 0.078 * (t2 ** 1.25)
                cy = -0.127 - 0.155 * (t2 ** 1.05)
                cz = 1.495 + 0.148 * math.sin(t2 * math.pi * 0.65) - 0.060 * (t2 ** 2.0)
                x = cx + rx * math.sin(ang)
                z = cz + rz * math.cos(ang)
                y = cy
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iv in range(seg_v):
        for iu in range(seg_u):
            iun = (iu + 1) % seg_u
            bm.faces.new((grid[iv][iu], grid[iv][iun], grid[iv + 1][iun], grid[iv + 1][iu]))
    bm.faces.new(grid[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name_hood)
    bm.to_mesh(me)
    bm.free()
    hood_obj = bpy.data.objects.new(name_hood, me)
    bpy.context.collection.objects.link(hood_obj)
    sol = hood_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0065
    sol.offset = 0.6
    sol.use_rim = True
    apply_all_modifiers(hood_obj)
    smooth_shade(hood_obj)

    # 2. Dark shadow inner coif/wimple snugly covering scalp, forehead (`z >= 1.52`), & ears!
    bm_c = bmesh.new()
    bmesh.ops.create_uvsphere(
        bm_c, u_segments=16, v_segments=10, radius=1.0,
        matrix=Matrix.Translation((0.0, -0.002, 1.522)) @ Matrix.Diagonal((0.114, 0.114, 0.112, 1.0)),
    )
    # Remove only the lower-front jaw opening (`y > 0.015 and z < 1.525`) so pale chin/mouth stays exposed!
    del_v = [v for v in bm_c.verts if (v.co.y > 0.018 and v.co.z < 1.525 and abs(v.co.x) < 0.088)]
    if del_v:
        bmesh.ops.delete(bm_c, geom=del_v, context='VERTS')
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    me_c = bpy.data.meshes.new(name_coif)
    bm_c.to_mesh(me_c)
    bm_c.free()
    coif_obj = bpy.data.objects.new(name_coif, me_c)
    bpy.context.collection.objects.link(coif_obj)
    smooth_shade(coif_obj)
    return hood_obj, coif_obj


def build_sculpted_bronze_half_mask(name_mask, name_slits):
    """
    Sculpts a haunting contoured cathedral antique-bronze upper-face half-mask (`z = 1.460..1.578`)
    with raised gothic vertical nose/brow cross relief, pointed cathedral crown rim, and two
    crisp narrow menacing dark eye slits seated cleanly proud on the front outer surface!
    """
    bm = bmesh.new()
    seg_u, seg_v = 18, 7
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = pointed brow crown (1.578), 1 = sculpted lower cheekbone/nose tip (1.460)
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = math.radians(-74.0 + tu * 148.0)
            abs_a = abs(ang) / math.radians(74.0)
            # Pointed cathedral arch brow crest & sharply sculpted nose-bridge point at bottom center!
            z_top = 1.576 + 0.018 * ((1.0 - abs_a) ** 2.4) - 0.016 * (abs_a ** 1.4)
            z_bot = 1.462 - 0.018 * ((1.0 - abs_a) ** 2.6) + 0.018 * (abs_a ** 1.3)
            z = z_top * (1.0 - tv) + z_bot * tv
            rx = 0.112 - 0.008 * tv
            ry = 0.116 + 0.008 * ((1.0 - abs_a) ** 2.0) * (0.4 + 0.6 * tv)
            # Sharp sculpted vertical gothic nose ridge down center!
            crest = 0.010 * math.exp(-((abs_a / 0.08) ** 2))
            x = rx * math.sin(ang)
            y = 0.006 + (ry + crest) * math.cos(ang)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iv in range(seg_v):
        for iu in range(seg_u):
            bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))

    # Embossed gothic vertical cross bar & horizontal brow arch molding on mask face!
    bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.132, 1.522)) @ Matrix.Diagonal((0.011, 0.009, 0.115, 1.0)),
    )
    bmesh.ops.create_cube(
        bm, size=1.0,
        matrix=Matrix.Translation((0.0, 0.129, 1.546)) @ Matrix.Diagonal((0.072, 0.008, 0.009, 1.0)),
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_m = bpy.data.meshes.new(name_mask)
    bm.to_mesh(me_m)
    bm.free()
    mask_obj = bpy.data.objects.new(name_mask, me_m)
    bpy.context.collection.objects.link(mask_obj)
    sol = mask_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.006
    sol.offset = 0.5
    sol.use_rim = True
    apply_all_modifiers(mask_obj)
    smooth_shade(mask_obj)

    # 2. Two crisp, menacing curved narrow dark eye slits proudly seated on outer bronze surface!
    bm_s = bmesh.new()
    for sgn in (-1.0, 1.0):
        # Curved 2-segment cat-slit strip hugging mask curvature at y=+0.124..0.116!
        s_grid = []
        for iv, dz in enumerate([-0.0042, 0.0042]):
            row = []
            for iu in range(5):
                tu = iu / 4.0
                ang = sgn * math.radians(12.0 + tu * 26.0)
                # Slight sinister upward outer slant
                slant = (tu - 0.5) * 0.006
                rx_s, ry_s = 0.114, 0.127
                row.append(bm_s.verts.new((rx_s * math.sin(ang), 0.006 + ry_s * math.cos(ang), 1.508 + dz + slant)))
            s_grid.append(row)
        for iu in range(4):
            if sgn > 0:
                bm_s.faces.new((s_grid[0][iu], s_grid[0][iu + 1], s_grid[1][iu + 1], s_grid[1][iu]))
            else:
                bm_s.faces.new((s_grid[0][iu], s_grid[1][iu], s_grid[1][iu + 1], s_grid[0][iu + 1]))
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    me_s = bpy.data.meshes.new(name_slits)
    bm_s.to_mesh(me_s)
    bm_s.free()
    slit_obj = bpy.data.objects.new(name_slits, me_s)
    bpy.context.collection.objects.link(slit_obj)
    sol_s = slit_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol_s.thickness = 0.005
    sol_s.offset = 0.8
    apply_all_modifiers(slit_obj)
    smooth_shade(slit_obj)
    return mask_obj, slit_obj


def build_tattered_under_robe(name, rx_top=0.118, ry_top=0.090, yc_top=0.015, z_top=1.015):
    """
    Full weathered dark indigo-charcoal cathedral cassock skirt (`z_top -> 0.25..0.33m`) with
    organic jagged tattered lower hem & heavy vertical wool pleats (weighted silhouette!).
    """
    bm = bmesh.new()
    seg_u = 36
    seg_v = 8
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v
        yc = yc_top * (1.0 - min(1.0, tv * 2.0)) + (-0.005) * min(1.0, tv * 2.0)
        bell = math.sin(tv * math.pi * 0.5) ** 0.88
        rx = rx_top + (0.255 - rx_top) * bell
        ry = ry_top + (0.220 - ry_top) * bell
        pleat_amp = 0.015 * (tv ** 1.2)
        row = []
        for iu in range(seg_u):
            ang = 2.0 * math.pi * iu / seg_u
            # Tattered jagged cathedral hem near bottom (`tv > 0.75`)
            tatter = 0.042 * (0.5 + 0.5 * math.sin(ang * 7.0 + 0.6) * math.cos(ang * 3.0)) * (tv ** 2.4)
            z = z_top - tv * (z_top - 0.265) + tatter
            pleat = pleat_amp * math.sin(ang * 12.0)
            row.append(bm.verts.new(((rx + pleat) * math.sin(ang), yc + (ry + pleat) * math.cos(ang), z)))
        grid.append(row)
    for iv in range(seg_v):
        for iu in range(seg_u):
            iun = (iu + 1) % seg_u
            bm.faces.new((grid[iv][iu], grid[iv][iun], grid[iv + 1][iun], grid[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    add_boundary_rim(obj, inset_depth=0.005)
    smooth_shade(obj)
    return obj


def build_oxblood_choir_tabard(name, rx_top=0.124, ry_top=0.096, yc_top=0.015, z_top=1.015):
    """
    Weathered deep oxblood Choir front & back split ceremonial tabard panels (`z_top -> 0.28..0.38m`)
    draping heavily over the dark indigo under-robe with pointed tattered gothic tails!
    """
    bm = bmesh.new()
    seg_u = 10
    seg_v = 8
    # Front panel (ang around 0 = +Y) and Back panel (ang around pi = -Y)
    for center_deg in (0.0, 180.0):
        grid = []
        for iv in range(seg_v + 1):
            tv = iv / seg_v
            yc = yc_top * (1.0 - min(1.0, tv * 2.0)) + (-0.005) * min(1.0, tv * 2.0)
            bell = math.sin(tv * math.pi * 0.5) ** 0.88
            # Clears under-robe cleanly by +2.2cm all the way down!
            rx = (rx_top + 0.018) + (0.278 - rx_top) * bell
            ry = (ry_top + 0.018) + (0.244 - ry_top) * bell
            half_span = math.radians(38.0 + 10.0 * tv)
            row = []
            for iu in range(seg_u + 1):
                tu = iu / seg_u  # 0..1 across panel width
                ang = math.radians(center_deg) + (tu - 0.5) * 2.0 * half_span
                # Dramatic gothic pointed swallowtail / tattered hem dipping lowest in center!
                point_dip = -0.055 * (1.0 - abs(tu - 0.5) * 2.0) * (tv ** 1.6)
                tatter = 0.022 * math.sin(tu * math.pi * 5.0) * (tv ** 2.2)
                z = z_top - tv * (z_top - 0.365) + point_dip + tatter
                fold = 0.008 * math.sin(tu * math.pi * 3.0) * (tv ** 1.2)
                row.append(bm.verts.new(((rx + fold) * math.sin(ang), yc + (ry + fold) * math.cos(ang), z)))
            grid.append(row)
        for iv in range(seg_v):
            for iu in range(seg_u):
                bm.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    add_boundary_rim(obj, inset_depth=0.005)
    smooth_shade(obj)
    return obj


def build_cathedral_boots(name, side_sign):
    """Grounded dark weathered cathedral leather boots (`z = 0.000..0.335m`) matching Darkness_Shibu legs."""
    bm = bmesh.new()
    segs = 14
    cx = side_sign * 0.048
    stations = [
        (0.000, -0.082,  0.125, 0.036),
        (0.024, -0.084,  0.129, 0.038),
        (0.055, -0.080,  0.120, 0.036),
        (0.100, -0.074,  0.068, 0.034),
        (0.145, -0.068,  0.005, 0.031),
        (0.240, -0.075,  0.002, 0.037),
        (0.335, -0.082,  0.005, 0.042),
    ]
    rings = []
    for z, yb, yf, rx in stations:
        yc, ry = 0.5 * (yb + yf), 0.5 * (yf - yb)
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            taper_x = 0.86 if (z < 0.075 and ca > 0.3) else 1.0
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


def build_hanging_cathedral_censer(rhand_pos):
    """
    Sculpts an ornate gothic wrought-iron & aged-bronze chained thurible censer held in `RightHand`.
    Pre-tilted `-60 deg` around Blender Y so when `J_Bip_R_UpperArm` drops `-60 deg` (`R_y(+60)`)
    into A-Pose or Combat Stance, the chain & gothic censer hang DEAD VERTICAL beside her right hip,
    driven dynamically by a 3-bone pendulum `ChoirCenser` SpringBone chain!
    """
    parts = []
    grip = rhand_pos + Vector((0.036, 0.022, -0.012))
    xf = Matrix.Translation(grip) @ Euler((0.0, math.radians(-60.0), 0.0), 'XYZ').to_matrix().to_4x4()

    # 1. Wrought-iron top hand ring + vertical pendulum chain links (`local z = 0.00 -> -0.26`)
    bm_ch = bmesh.new()
    # Grip ring
    bmesh.ops.create_cone(bm_ch, cap_ends=True, segments=10, radius1=0.016, radius2=0.016, depth=0.010,
                          matrix=xf @ Euler((math.radians(90), 0, 0), 'XYZ').to_matrix().to_4x4())
    # Main chain links down to suspension ring (`z = -0.02 -> -0.23`)
    for k in range(9):
        lz = -0.022 - k * 0.025
        rot_l = Euler((0, 0, math.radians(90 if k % 2 else 0)), 'XYZ').to_matrix().to_4x4()
        bmesh.ops.create_cube(bm_ch, size=1.0, matrix=xf @ Matrix.Translation((0, 0, lz)) @ rot_l @ Matrix.Diagonal((0.009, 0.014, 0.024, 1.0)))
    # 3 diagonal suspension chains from `z = -0.23` down to censer bowl rim (`z = -0.34, r = 0.056`)
    for k in range(3):
        a = k * (2.0 * math.pi / 3.0)
        p0 = Vector((0.0, 0.0, -0.230))
        p1 = Vector((math.cos(a) * 0.056, math.sin(a) * 0.056, -0.340))
        dv = p1 - p0
        q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
        bmesh.ops.create_cone(bm_ch, cap_ends=True, segments=6, radius1=0.004, radius2=0.004, depth=dv.length,
                              matrix=xf @ Matrix.Translation(0.5 * (p0 + p1)) @ q.to_matrix().to_4x4())
    me_ch = bpy.data.meshes.new('Choir_CenserChain')
    bm_ch.to_mesh(me_ch)
    bm_ch.free()
    ch_obj = bpy.data.objects.new('Choir_CenserChain', me_ch)
    bpy.context.collection.objects.link(ch_obj)
    smooth_shade(ch_obj)
    parts.append((ch_obj, 'wrought'))

    # 2. Ornate octagonal gothic aged-bronze thurible body (`local z = -0.27 -> -0.45`)
    bm_b = bmesh.new()
    # Gothic pointed spire lid (`z = -0.27 -> -0.34`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, segments=8, radius1=0.062, radius2=0.006, depth=0.075,
                          matrix=xf @ Matrix.Translation((0, 0, -0.305)))
    # Broad fluted rim collar (`z = -0.34 -> -0.365`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, segments=8, radius1=0.068, radius2=0.068, depth=0.024,
                          matrix=xf @ Matrix.Translation((0, 0, -0.352)))
    # Tapered lower incense bowl (`z = -0.365 -> -0.435`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, segments=8, radius1=0.018, radius2=0.058, depth=0.072,
                          matrix=xf @ Matrix.Translation((0, 0, -0.398)))
    # Pointed bottom finial spike (`z = -0.435 -> -0.478`)
    bmesh.ops.create_cone(bm_b, cap_ends=True, segments=6, radius1=0.002, radius2=0.018, depth=0.044,
                          matrix=xf @ Matrix.Translation((0, 0, -0.456)))
    me_b = bpy.data.meshes.new('Choir_CenserBody')
    bm_b.to_mesh(me_b)
    bm_b.free()
    b_obj = bpy.data.objects.new('Choir_CenserBody', me_b)
    bpy.context.collection.objects.link(b_obj)
    smooth_shade(b_obj)
    parts.append((b_obj, 'bronze'))

    # 3. Smoldering crimson-lavender ember ring glowing inside the pierced censer vents!
    bm_e = bmesh.new()
    bmesh.ops.create_cone(bm_e, cap_ends=True, segments=8, radius1=0.054, radius2=0.054, depth=0.026,
                          matrix=xf @ Matrix.Translation((0, 0, -0.335)))
    me_e = bpy.data.meshes.new('Choir_CenserEmber')
    bm_e.to_mesh(me_e)
    bm_e.free()
    e_obj = bpy.data.objects.new('Choir_CenserEmber', me_e)
    bpy.context.collection.objects.link(e_obj)
    smooth_shade(e_obj)
    parts.append((e_obj, 'ember_core'))

    return parts


def build_standing_fracture_shards(name):
    """
    LCP-03 Choir Standing Fracture (`Crystal_Fracture`, outline=0):
    5 jagged, faceted, frozen translucent pale lavender-glass shards (`#CFC6F0`) erupting
    asymmetrically like shattered cathedral resonance ribbons above & behind her LEFT shoulder (`-X`)!
    """
    bm = bmesh.new()
    # (pos, scale_xyz, rot_deg)
    shards = [
        ((-0.185, -0.055, 1.445), (0.026, 0.012, 0.165), ( 14, -26,  18)),  # Tall primary shard
        ((-0.245, -0.075, 1.385), (0.022, 0.010, 0.135), ( -8, -42, -15)),  # Outer sweeping shard
        ((-0.145, -0.092, 1.495), (0.018, 0.009, 0.115), ( 22, -14,  28)),  # Upper halo shard
        ((-0.225,  0.012, 1.320), (0.016, 0.008, 0.095), (-18, -34,  12)),  # Lower front-shoulder splinter
        ((-0.172, -0.118, 1.295), (0.019, 0.009, 0.105), ( 28, -22, -25)),  # Mid-back floating splinter
    ]
    for pos, (sx, sy, sz), rot_d in shards:
        xf = Matrix.Translation(pos) @ Euler([math.radians(a) for a in rot_d], 'XYZ').to_matrix().to_4x4()
        # Faceted elongated diamond-crystal blade (6 verts -> crisp razor crystalline planes!)
        v_top = bm.verts.new(xf @ Vector((0, 0,  sz)))
        v_bot = bm.verts.new(xf @ Vector((0, 0, -sz * 0.72)))
        ring = [
            bm.verts.new(xf @ Vector(( sx,  0.0,  sz * 0.12))),
            bm.verts.new(xf @ Vector((0.0,  sy,   sz * 0.04))),
            bm.verts.new(xf @ Vector((-sx * 0.85, 0.0, -sz * 0.08))),
            bm.verts.new(xf @ Vector((0.0, -sy,   sz * 0.04))),
        ]
        for i in range(4):
            inext = (i + 1) % 4
            bm.faces.new((ring[i], ring[inext], v_top))
            bm.faces.new((ring[inext], ring[i], v_bot))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    for p in obj.data.polygons:
        p.use_smooth = False  # Crisp flat-faceted frozen glass!
    return obj


def main():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=BASE_VRM)

    armature = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Body' in o.name)

    skin_ref = extract_welded_skin_ref(body_obj, name='SkinRef', z_min=0.10, z_max=1.40)
    b_rhand = armature.data.bones['J_Bip_R_Hand'].head_local.copy()

    mat_cloth    = make_simple_mat('Body_Cloth_enemy_choir_stigmatist', (0.42, 0.12, 0.18, 1.0))
    mat_metal    = make_simple_mat('Acc_Metal_enemy_choir_stigmatist', (0.69, 0.54, 0.29, 1.0))
    mat_fracture = make_simple_mat('Crystal_Fracture_enemy_choir_stigmatist', (0.81, 0.78, 0.94, 0.82))

    cloth_objs = []
    metal_objs = []
    fracture_objs = []

    # =========================================================================
    # 1. FULL INNER LEGGINGS + CATHEDRAL BOOTS (solid grounded legs inside robes!)
    # =========================================================================
    leggings = clone_bisected_skin(
        skin_ref, 'Choir_InnerLeggings',
        planes=[
            {'co': (0, 0, 0.280), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 0.990), 'no': (0, 0, 1), 'clear_outer': True},
        ],
        pre_keep=lambda c: (0.26 < c.z < 1.01) and (abs(c.x) < 0.22),
        outward_center_xy=(0.0, 0.0),
    )
    inflate_along_normals(leggings, lambda co, n: 0.0025)
    decimate_clean(leggings, ratio=0.35)
    transfer_skin_weights(leggings, skin_ref)
    for v in leggings.data.vertices:
        if v.co.z < 0.82 and abs(v.co.x) > 0.006:
            wrong = '_L_' if v.co.x > 0 else '_R_'
            kept = [(g.group, g.weight) for g in v.groups if wrong not in leggings.vertex_groups[g.group].name]
            tot = sum(w for _, w in kept)
            if tot > 1e-4:
                for g in list(v.groups):
                    if wrong in leggings.vertex_groups[g.group].name:
                        leggings.vertex_groups[g.group].remove([v.index])
                for gi, w in kept:
                    leggings.vertex_groups[gi].add([v.index], w / tot, 'REPLACE')
    assign_uv_mapped(leggings, CLOTH_UV['leggings'], mode='cyl', axis='Z')
    smooth_shade(leggings)
    cloth_objs.append(leggings)

    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        boot = build_cathedral_boots(f'Choir_Boot_{tag}', sgn)
        bind_boot_leg_weights(boot, sgn, z_ankle=0.145, z_calf=0.235)
        assign_uv_mapped(boot, CLOTH_UV['boots'], mode='cyl', axis='Z')
        cloth_objs.append(boot)

    # =========================================================================
    # 2. UPPER CATHEDRAL ROBE BODICE + FLARED LITURGICAL SLEEVES
    # =========================================================================
    bodice = clone_bisected_skin(
        skin_ref, 'Choir_RobeBodice',
        planes=[
            {'co': (0, 0, 0.985), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.385), 'no': (0, 0, 1), 'clear_outer': True},
            # Long flared liturgical sleeves extending smoothly all the way to the wrists (|x| = 0.535)!
            {'co': (-0.535, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.535, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
        ],
        outward_center_xy=(0.0, 0.01),
    )
    def robe_off(co, n):
        if abs(co.x) > 0.16:
            t_s = max(0.0, (abs(co.x) - 0.28) / 0.255)
            return 0.012 + 0.036 * (t_s ** 1.35)
        return 0.0135
    inflate_along_normals(bodice, robe_off)
    sm_b = bodice.modifiers.new('Smooth', 'SMOOTH')
    sm_b.factor = 0.45
    sm_b.iterations = 3
    apply_all_modifiers(bodice)
    add_boundary_rim(bodice, inset_depth=0.005)
    decimate_clean(bodice, ratio=0.42)
    transfer_skin_weights(bodice, skin_ref)
    assign_uv_mapped(bodice, CLOTH_UV['indigo_robe'], mode='cyl', axis='Z')
    smooth_shade(bodice)
    cloth_objs.append(bodice)

    # Measure exact bodice waist contour so robe skirt & tabard join seamlessly!
    w_pts = [v.co for v in bodice.data.vertices if 0.985 <= v.co.z <= 1.015 and abs(v.co.x) < 0.20]
    xs_w = sorted(abs(p.x) for p in w_pts)
    rx_w = xs_w[int(len(xs_w) * 0.85)] if xs_w else 0.120
    ys_w = sorted(p.y for p in w_pts)
    ry_w = 0.5 * (ys_w[int(len(ys_w) * 0.92)] - ys_w[int(len(ys_w) * 0.08)]) if ys_w else 0.092
    yc_w = 0.5 * (ys_w[int(len(ys_w) * 0.92)] + ys_w[int(len(ys_w) * 0.08)]) if ys_w else 0.012

    # Heavy weathered dark-indigo tattered under-robe + oxblood Choir tabard (strictly Hips + weighted SpringBones!)
    under_robe = build_tattered_under_robe('Choir_UnderRobe', rx_top=rx_w - 0.004, ry_top=ry_w - 0.003, yc_top=yc_w, z_top=1.005)
    bind_single_bone(under_robe, 'J_Bip_C_Hips')
    assign_uv_mapped(under_robe, CLOTH_UV['indigo_robe'], mode='cyl', axis='Z')
    cloth_objs.append(under_robe)

    tabard = build_oxblood_choir_tabard('Choir_OxbloodTabard', rx_top=rx_w - 0.002, ry_top=ry_w, yc_top=yc_w, z_top=1.005)
    bind_single_bone(tabard, 'J_Bip_C_Hips')
    assign_uv_mapped(tabard, CLOTH_UV['oxblood_robe'], mode='cyl', axis='Z')
    cloth_objs.append(tabard)

    # Upper Oxblood Liturgical Shoulder Mantle / Stole covering collarbones (`|x|<=0.135`, ZERO UpperArm wings!)
    mantle = clone_bisected_skin(
        skin_ref, 'Choir_ShoulderMantle',
        planes=[
            {'co': (0, 0, 1.135), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.388), 'no': (0, 0, 1), 'clear_outer': True},
            {'co': (-0.138, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.138, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
        ],
        pre_keep=lambda c: (1.12 < c.z < 1.40) and (abs(c.x) < 0.155),
        outward_center_xy=(0.0, 0.01),
    )
    inflate_along_normals(mantle, lambda co, n: 0.020)
    sm_m = mantle.modifiers.new('Smooth', 'SMOOTH')
    sm_m.factor = 0.45
    sm_m.iterations = 2
    apply_all_modifiers(mantle)
    decimate_clean(mantle, ratio=0.45)
    bind_single_bone(mantle, 'J_Bip_C_UpperChest')
    assign_uv_mapped(mantle, CLOTH_UV['stole_seal'], mode='planar_front')
    smooth_shade(mantle)
    cloth_objs.append(mantle)

    # Twisted liturgical rope cincture waist belt + 2 hanging knotted tassel cords!
    cincture = build_ring_strap('Choir_WaistCincture', (0.0, yc_w + 0.008, 0.998), rx=rx_w + 0.005, ry=ry_w + 0.020, height=0.028, thickness=0.011, segs=22)
    bind_single_bone(cincture, 'J_Bip_C_Hips')
    assign_uv_mapped(cincture, CLOTH_UV['cincture'], mode='cyl', axis='Z')
    cloth_objs.append(cincture)

    bm_cord = bmesh.new()
    for dx, clen, rot_y in [(-0.048, 0.34, 4.0), (-0.068, 0.26, 8.0)]:
        bmesh.ops.create_cone(
            bm_cord, cap_ends=True, segments=8, radius1=0.008, radius2=0.007, depth=clen,
            matrix=Matrix.Translation((dx, yc_w + ry_w + 0.034, 0.995 - clen * 0.5))
            @ Euler((math.radians(-6), math.radians(rot_y), 0), 'XYZ').to_matrix().to_4x4(),
        )
    me_cord = bpy.data.meshes.new('Choir_RopeTassels')
    bm_cord.to_mesh(me_cord)
    bm_cord.free()
    cord_obj = bpy.data.objects.new('Choir_RopeTassels', me_cord)
    bpy.context.collection.objects.link(cord_obj)
    bind_single_bone(cord_obj, 'J_Bip_C_Hips')
    assign_uv_mapped(cord_obj, CLOTH_UV['cincture'], mode='cyl', axis='Z')
    smooth_shade(cord_obj)
    cloth_objs.append(cord_obj)

    # Draped gothic hooded neck-cowl joining hood seamlessly onto shoulders (zero UpperArm weights!)
    cowl = build_ring_strap('Choir_HoodCowl', (0.0, 0.004, 1.355), rx=0.118, ry=0.105, height=0.072, thickness=0.012, segs=20)
    bind_single_bone(cowl, 'J_Bip_C_UpperChest')
    assign_uv_mapped(cowl, CLOTH_UV['oxblood_robe'], mode='cyl', axis='Z')
    cloth_objs.append(cowl)

    # Bronze Choir Chest Seal Clasp on front stole (`y = 0.135, z = 1.255`)
    seal = add_beveled_box('Choir_ChestSeal', (0.0, 0.135, 1.255), (0.036, 0.012, 0.048), rot_deg=(10, 0, 0), bevel_w=0.003)
    bind_single_bone(seal, 'J_Bip_C_UpperChest')
    assign_uv_mapped(seal, METAL_UV['bronze'], mode='box')
    metal_objs.append(seal)

    # =========================================================================
    # 3. POINTED ASYMMETRIC HOOD + DARK INNER COIF + SCULPTED BRONZE HALF-MASK
    # =========================================================================
    hood, coif = build_pointed_asymmetric_hood('Choir_PointedHood', 'Choir_InnerCoif')
    bind_single_bone(hood, 'J_Bip_C_Head')
    assign_uv_mapped(hood, CLOTH_UV['oxblood_robe'], mode='cyl', axis='Z')
    cloth_objs.append(hood)

    bind_single_bone(coif, 'J_Bip_C_Head')
    assign_uv_mapped(coif, CLOTH_UV['hood_lining'], mode='cyl', axis='Z')
    cloth_objs.append(coif)

    mask_obj, slit_obj = build_sculpted_bronze_half_mask('Choir_BronzeHalfMask', 'Choir_MaskEyeSlits')
    bind_single_bone(mask_obj, 'J_Bip_C_Head')
    assign_uv_mapped(mask_obj, METAL_UV['bronze'], mode='planar_front')
    metal_objs.append(mask_obj)

    bind_single_bone(slit_obj, 'J_Bip_C_Head')
    assign_uv_mapped(slit_obj, METAL_UV['slit_dark'], mode='box')
    metal_objs.append(slit_obj)

    # =========================================================================
    # 4. HANGING GOTHIC BRONZE CENSER (RightHand, pre-angled -60 deg -> DEAD VERTICAL!)
    # =========================================================================
    for cobj, ukey in build_hanging_cathedral_censer(b_rhand):
        bind_single_bone(cobj, 'J_Bip_R_Hand')
        assign_uv_mapped(cobj, METAL_UV[ukey], mode='box')
        metal_objs.append(cobj)

    # =========================================================================
    # 5. LCP-03 STANDING FRACTURE: 5 Frozen Lavender-Glass Shards over Left Shoulder!
    # =========================================================================
    shards = build_standing_fracture_shards('Choir_StandingFracture')
    bind_single_bone(shards, 'J_Bip_C_UpperChest')
    assign_uv_mapped(shards, FRACTURE_UV, mode='cyl', axis='Z')
    fracture_objs.append(shards)

    # =========================================================================
    # 6. JOIN & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_cloth    = join_parts(cloth_objs,    'Choir_Part_Body_Cloth',       mat_cloth,    armature)
    final_metal    = join_parts(metal_objs,    'Choir_Part_Acc_Metal',        mat_metal,    armature)
    final_fracture = join_parts(fracture_objs, 'Choir_Part_Crystal_Fracture', mat_fracture, armature)
    export_skinned_parts_glb(armature, [final_cloth, final_metal, final_fracture], OUT_GLB)


if __name__ == '__main__':
    main()
