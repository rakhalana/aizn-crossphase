#!/usr/bin/env python3
"""
Blender 5.3+ Headless 3D Costume, Weapon, & Prop Sculptor for Kaelen Vance (Aizn Zero: Crossphase).

Imports CC0 VRoid base `HairSample_Male.vrm` and sculpts Kaelen's canon 3-layer Division I uniform
matching `docs/08-overhaul/02-character-sheets/concepts/kaelen-turnaround-ref.jpg`:
  - Base layer: Charcoal compression turtleneck + tailored porcelain matte tactical vest (`#E6E4DC`)
  - Outer layer: Open cobalt-graphite asymmetrical trench coat (`#2D4668`) with tall standing collar,
                 turned lapels, asymmetrical RIGHT-shoulder storm capelet, long sleeves + wrist straps,
                 and open knee-length split coattails (paired with 4 SpringBone chains in build-hero-vrm.py!)
  - Mid layer: Diagonal dark-leather cross-chest bandolier with 3 sculpted rail-ammo pouches,
               waist tactical belt + brass buckle, combat trousers + ergonomic knee pads + right-thigh straps,
               fingerless recoil gloves with back-of-hand plates, and chunky lugged combat boots
  - LCP-02 motif: Folded ivory parchment prayer slip peeking from front LEFT inner breast pocket
  - Functional accessories: Brass Cortical Slide-Rule ear-clip on LEFT ear + lapel emblem pin
  - Weapon: Sculpted Type-07 Folding Coil-Carbine (`1.12m`) with twin split rails, conductive ice-blue core,
            folding stock, box magazine, reflex optic, and brass mechanical range dial in RightHand!

Outputs `assets-raw/models/generated/kaelen_blender_parts.glb` for assembly by `scripts/build-hero-vrm.py`.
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
    build_combat_boot,
    join_parts,
    export_skinned_parts_glb,
)

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE_VRM = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'cc0-bases', 'HairSample_Male.vrm')
OUT_GLB = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated', 'kaelen_blender_parts.glb')

# Semantic UV layout on Kaelen's 2048x2048 Body_Cloth atlas (glTF V-down rects)
CLOTH_UV = {
    'coat':       (0.03, 0.03, 0.47, 0.47),  # Division I Cobalt-Graphite Trench Coat & Capelet (#2D4668)
    'vest':       (0.53, 0.03, 0.97, 0.47),  # Matte Porcelain Tactical Vest (#E6E4DC)
    'trousers':   (0.03, 0.53, 0.47, 0.72),  # Dark Combat Trousers & Knee Pads (#262A2E)
    'boots':      (0.03, 0.78, 0.47, 0.97),  # Chunky Combat Boots (#1F242B)
    'turtleneck': (0.53, 0.53, 0.72, 0.72),  # Charcoal Compression Turtleneck & Gloves (#21262D)
    'parchment':  (0.78, 0.53, 0.97, 0.72),  # LCP-02 Folded Liturgical Prayer Slip (#EFE8DA)
    'leather':    (0.53, 0.78, 0.97, 0.97),  # Tactical Brown-Charcoal Leather Bandolier, Belt & Pouches (#3F3229)
}

METAL_UV = {
    'gunmetal':  (0.04, 0.04, 0.46, 0.46),  # Matte tactical steel/gunmetal (#262A2E)
    'brass':     (0.54, 0.04, 0.96, 0.46),  # Antique brass buckles, dial, ear-clip, pins (#C98B3A)
    'porcelain': (0.04, 0.54, 0.46, 0.96),  # Enamel sight housing & trim (#E6E4DC)
    'coil_blue': (0.54, 0.54, 0.96, 0.96),  # Conductive pale ice-blue rail core (#8FC3D6)
}


def build_standing_trench_collar(name):
    """Tall flared Division I trench standing collar framing Kaelen's jawline & neck."""
    bm = bmesh.new()
    gap_rad = math.radians(34.0)  # Crisp open V at front throat showing dark turtleneck
    seg_u = 20
    seg_v = 5
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v
        z = 1.410 + tv * 0.142  # 1.410 -> 1.552 (seats deeply into coat yoke, frames jawline cleanly!)
        rx = 0.088 + 0.032 * (tv ** 1.15)
        ry = 0.084 + 0.030 * (tv ** 1.15)
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = gap_rad + tu * (2.0 * math.pi - 2.0 * gap_rad)
            # Crisp angled front lapel points dipping slightly near front opening
            edge_dist = min(tu, 1.0 - tu)
            lapel_fold = 0.015 * max(0.0, 1.0 - edge_dist / 0.18) * tv
            front_drop = -0.022 * max(0.0, 1.0 - edge_dist / 0.18) * (tv ** 1.2)
            back_lift = 0.014 * (0.5 - 0.5 * math.cos(ang)) * tv
            x = (rx + lapel_fold) * math.sin(ang)
            y = 0.004 + (ry + lapel_fold * 0.5) * math.cos(ang)
            row.append(bm.verts.new((x, y, z + front_drop + back_lift)))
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
    sol = obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0085
    sol.offset = 0.5
    sol.use_rim = True
    apply_all_modifiers(obj)
    smooth_shade(obj)
    return obj


def build_asymmetric_capelet(name):
    """
    Kaelen's iconic asymmetrical storm capelet draped over his RIGHT shoulder (+X)
    and sweeping cleanly across his upper back yoke (matching kaelen-turnaround-ref.jpg!).
    """
    bm = bmesh.new()
    seg_u = 22
    seg_v = 6
    # Spans from front-right lapel (+28 deg from +Y) around RIGHT shoulder (+90 deg)
    # across full back yoke (+180 deg) to left shoulder blade (+245 deg)
    ang_start = math.radians(28.0)
    ang_end = math.radians(248.0)
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = collar/neck seam, 1 = lower floating capelet hem
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = ang_start + tu * (ang_end - ang_start)
            right_factor = max(0.0, math.sin(ang))  # 1 at +X right shoulder
            back_factor = max(0.0, -math.cos(ang))  # 1 at -Y back
            # Crisp structured storm-flap length: drapes over right deltoid & straight across upper back yoke
            drop_len = 0.155 + 0.085 * right_factor + 0.065 * back_factor
            z = 1.454 - tv * drop_len

            shoulder_arch = math.sin(min(1.0, tv * 1.55) * (math.pi * 0.5))
            rx_base = 0.090 + 0.140 * shoulder_arch + 0.018 * (tv ** 1.4)
            ry_base = 0.084 + 0.056 * shoulder_arch + 0.014 * (tv ** 1.3)
            fold = 0.005 * math.sin(tu * math.pi * 5.0) * (tv ** 1.4)
            x = (rx_base + fold) * math.sin(ang)
            y = 0.008 + (ry_base + fold) * math.cos(ang)
            row.append(bm.verts.new((x, y, z)))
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
    sol = obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0075
    sol.offset = 0.7
    sol.use_rim = True
    apply_all_modifiers(obj)
    smooth_shade(obj)
    return obj


def bind_capelet_weights(obj):
    """
    Binds structured military storm capelet firmly to `J_Bip_C_UpperChest` with ONLY gentle
    shoulder follow (max 30% `J_Bip_R_Shoulder`) so lowering arms NEVER stretches it into a wing!
    """
    obj.vertex_groups.clear()
    vg_chest = obj.vertex_groups.new(name='J_Bip_C_UpperChest')
    vg_rsh = obj.vertex_groups.new(name='J_Bip_R_Shoulder')
    for v in obj.data.vertices:
        w_sh = 0.30 * min(1.0, max(0.0, (v.co.x - 0.11) / 0.11))
        if w_sh > 0.01:
            vg_chest.add([v.index], 1.0 - w_sh, 'REPLACE')
            vg_rsh.add([v.index], w_sh, 'REPLACE')
        else:
            vg_chest.add([v.index], 1.0, 'REPLACE')


def build_split_trench_coattails(name):
    """
    Tailored open knee-length Division I trench coattails (z = 1.035 -> 0.440):
      - Open front center gap revealing dark combat trousers, thigh straps, and knee pads
      - Deep vertical back vent split (y < 0, z < 0.78) matching kaelen-turnaround-ref.jpg!
      - Graceful A-line flare + subtle vertical drape pleats
      - Paired with 4 SpringBone chains (`Coat_L/R/BL/BR`) in `build-hero-vrm.py`!
    """
    bm = bmesh.new()
    seg_v = 8
    # Build as TWO symmetric split halves (Right half: +28..+174 deg, Left half: -174..-28 deg)
    # leaving a wide front opening (-28..+28 deg, widening to +-42 deg at hem!) and crisp back vent slit!
    for sgn in (1.0, -1.0):
        seg_u = 11
        grid = []
        for iv in range(seg_v + 1):
            tv = iv / seg_v  # 0 = waist belt (z=1.032), 1 = knee-length hem (z=0.440)
            z = 1.032 - tv * 0.592
            # Front opens wider toward the hem for dynamic V-drape; back vent opens cleanly below z=0.80
            front_ang = math.radians(24.0 + 18.0 * (tv ** 1.15))
            back_gap = math.radians(1.5 + 8.5 * max(0.0, (tv - 0.36) / 0.64) ** 1.2)
            back_ang = math.pi - back_gap

            # Generous A-line sweep clearing thighs/knees during stride & marksman stance
            rx = 0.162 + 0.088 * (tv ** 1.15)
            ry_front = 0.124 + 0.056 * (tv ** 1.15)
            ry_back = 0.118 + 0.095 * (tv ** 1.25)

            row = []
            for iu in range(seg_u + 1):
                tu = iu / seg_u
                ang = sgn * (front_ang + tu * (back_ang - front_ang))
                sa = math.sin(ang)
                ca = math.cos(ang)
                ry = ry_front if ca >= 0 else ry_back
                # Sculpted fabric drape folds intensifying toward lower hem
                pleat = (0.011 * math.sin(tu * math.pi * 4.0) + 0.005 * math.cos(tu * math.pi * 7.0)) * (tv ** 1.35)
                x = (rx + pleat) * sa
                y = 0.006 + (ry + pleat) * ca
                # Slight angled front-hem cut matching kaelen-turnaround-ref.jpg
                hem_cut = 0.028 * max(0.0, 1.0 - tu / 0.25) * (tv ** 1.4)
                row.append(bm.verts.new((x, y, z + hem_cut)))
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
    # Give crisp rim thickness along open front lapel, back vent, and bottom hem without doubling all faces!
    add_boundary_rim(obj, inset_depth=0.008)
    smooth_shade(obj)
    return obj


def build_diagonal_bandolier(name):
    """
    Contoured leather cross-chest bandolier running from RIGHT shoulder (+X) across chest
    down to LEFT waist (-X) and cleanly back up across the back (matching kaelen-turnaround-ref.jpg!).
    """
    bm = bmesh.new()
    # Closed loop around torso tilted diagonally
    segs = 32
    strap_w = 0.036
    strap_t = 0.009
    pts = []
    for s in range(segs):
        a = 2.0 * math.pi * s / segs  # 0 = front center chest, pi/2 = right shoulder, pi = back center, 3pi/2 = left hip
        ca = math.cos(a)
        sa = math.sin(a)
        # x sweeps from +0.135 (right shoulder) to -0.155 (left waist)
        x = -0.010 + 0.152 * sa
        # z sweeps from 1.448 (right shoulder top) down to 1.045 (left hip)
        z = 1.246 + 0.198 * sa
        # Hug front chest (+Y) and back (-Y) cleanly outside coat/vest!
        y_rad = 0.132 if ca >= 0 else 0.106
        # Slightly flatter across shoulder peak & hip turn
        y = 0.010 + y_rad * ca * (0.94 + 0.10 * abs(ca))
        pts.append(Vector((x, y, z)))

    rings = []
    for i in range(segs):
        p = pts[i]
        p_prev = pts[(i - 1) % segs]
        p_next = pts[(i + 1) % segs]
        tang = (p_next - p_prev).normalized()
        out_n = Vector((p.x, p.y - 0.01, (p.z - 1.24) * 0.35)).normalized()
        side = tang.cross(out_n).normalized()
        out_n = side.cross(tang).normalized()
        rings.append([
            bm.verts.new(p - side * (strap_w * 0.5) - out_n * (strap_t * 0.5)),
            bm.verts.new(p + side * (strap_w * 0.5) - out_n * (strap_t * 0.5)),
            bm.verts.new(p + side * (strap_w * 0.5) + out_n * (strap_t * 0.5)),
            bm.verts.new(p - side * (strap_w * 0.5) + out_n * (strap_t * 0.5)),
        ])
    for i in range(segs):
        inext = (i + 1) % segs
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((rings[i][k], rings[i][kn], rings[inext][kn], rings[inext][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_coil_carbine(rhand_pos):
    """
    Sculpts Kaelen's signature Type-07 Folding Coil-Carbine (~1.02m compact assault rail-carbine)
    aligned directly into his RightHand palm!
    In Blender T-Pose, RightHand is at (+0.616, +0.026, +1.394) with palm facing -Z / fingers toward +X.
    Align barrel along +Y (forward!) and pistol grip vertically through right palm so when right arm
    drops into A-pose / marksman stance, the carbine points naturally forward/across chest!
    Returns list of (obj, metal_uv_key).
    """
    parts = []
    # Origin right inside Kaelen's right palm grip
    # Local +Y points straight forward in Model Lab A-pose (+Z world after rotateVRM0),
    # slight downward pitch (-12 deg) and outward roll (+18 deg) keeps carbine sleek & clip-free in A-Pose
    # and aims cleanly forward-across-chest in Kaelen's Combat Marksman Stance!
    ox, oy, oz = rhand_pos.x + 0.038, rhand_pos.y + 0.020, rhand_pos.z - 0.026
    carbine_rot = Euler((math.radians(-12), math.radians(22), math.radians(-4)), 'XYZ').to_matrix().to_4x4()
    base_xf = Matrix.Translation(Vector((ox, oy, oz))) @ carbine_rot

    def add_gun_part(nm, local_pos, size, local_rot=(0, 0, 0), bevel_w=0.003, ukey='gunmetal'):
        o = add_beveled_box(nm, (0, 0, 0), size, rot_deg=local_rot, bevel_w=bevel_w, bevel_seg=1)
        m = base_xf @ Matrix.Translation(Vector(local_pos))
        bmesh_tmp = bmesh.new()
        bmesh_tmp.from_mesh(o.data)
        bmesh.ops.transform(bmesh_tmp, matrix=m, verts=bmesh_tmp.verts)
        bmesh_tmp.to_mesh(o.data)
        bmesh_tmp.free()
        o.data.update()
        parts.append((o, ukey))
        return o

    def add_gun_cyl(nm, p0, p1, r0, r1, segs=12, ukey='gunmetal'):
        bm = bmesh.new()
        a, b = Vector(p0), Vector(p1)
        d = b - a
        mid = 0.5 * (a + b)
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=r0, radius2=r1, depth=d.length,
            matrix=base_xf @ Matrix.Translation(mid) @ q.to_matrix().to_4x4(),
        )
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nm, me)
        bpy.context.collection.objects.link(o)
        smooth_shade(o)
        parts.append((o, ukey))
        return o

    # Carbine local frame: +Y = barrel forward, +Z = top sight, +X = right side
    # 1. Ergonomic pistol grip right at (0, 0, 0) inside palm + trigger guard
    add_gun_part('Carbine_Grip', (0.0, -0.005, -0.012), (0.030, 0.044, 0.112), local_rot=(-16, 0, 0), bevel_w=0.004)
    add_gun_part('Carbine_TrigGuard', (0.0, 0.042, 0.010), (0.018, 0.058, 0.010), bevel_w=0.002)

    # 2. Main upper & lower tactical receiver + handguard shroud
    add_gun_part('Carbine_UpperRec', (0.0, 0.115, 0.068), (0.046, 0.340, 0.058), bevel_w=0.005)
    add_gun_part('Carbine_LowerRec', (0.0, 0.068, 0.028), (0.040, 0.190, 0.038), bevel_w=0.004)
    add_gun_part('Carbine_Handguard', (0.0, 0.345, 0.064), (0.048, 0.250, 0.052), bevel_w=0.005)
    # Porcelain Axiom top shroud rail & side markings
    add_gun_part('Carbine_TopRail', (0.0, 0.205, 0.102), (0.026, 0.440, 0.014), bevel_w=0.002, ukey='porcelain')
    add_gun_part('Carbine_SideTrim', (0.0, 0.340, 0.066), (0.052, 0.180, 0.018), bevel_w=0.002, ukey='porcelain')

    # 3. Split twin parallel rail barrels + pale ice-blue conductive coil core (#8FC3D6)!
    add_gun_part('Carbine_RailTop', (0.0, 0.575, 0.080), (0.022, 0.245, 0.018), bevel_w=0.003)
    add_gun_part('Carbine_RailBot', (0.0, 0.560, 0.046), (0.022, 0.215, 0.016), bevel_w=0.003)
    add_gun_part('Carbine_CoilCore', (0.0, 0.540, 0.063), (0.012, 0.210, 0.012), bevel_w=0.002, ukey='coil_blue')
    add_gun_cyl('Carbine_Muzzle', (0.0, 0.460, 0.063), (0.0, 0.675, 0.063), 0.009, 0.008, 10, ukey='gunmetal')

    # 4. Angled detachable box magazine
    add_gun_part('Carbine_Mag', (0.0, 0.140, -0.052), (0.030, 0.066, 0.148), local_rot=(12, 0, 0), bevel_w=0.004)
    add_gun_part('Carbine_MagBase', (0.0, 0.155, -0.125), (0.034, 0.072, 0.016), local_rot=(12, 0, 0), bevel_w=0.002, ukey='brass')

    # 5. Folding skeletonized tactical stock extending backward (-Y)
    add_gun_part('Carbine_StockTop', (0.0, -0.155, 0.074), (0.026, 0.210, 0.022), bevel_w=0.003)
    add_gun_part('Carbine_StockBot', (0.0, -0.145, 0.024), (0.020, 0.195, 0.016), local_rot=(-14, 0, 0), bevel_w=0.002)
    add_gun_part('Carbine_Buttpad', (0.0, -0.258, 0.036), (0.034, 0.024, 0.105), bevel_w=0.004)
    add_gun_cyl('Carbine_FoldHinge', (-0.024, -0.054, 0.058), (0.024, -0.054, 0.058), 0.010, 0.010, 10, ukey='brass')

    # 6. Reflex optic sight + Brass mechanical range dial on left receiver wall (-X)
    add_gun_part('Carbine_OpticBase', (0.0, 0.120, 0.122), (0.032, 0.105, 0.030), bevel_w=0.003, ukey='gunmetal')
    add_gun_part('Carbine_OpticLens', (0.0, 0.120, 0.124), (0.022, 0.110, 0.018), bevel_w=0.002, ukey='coil_blue')
    add_gun_cyl('Carbine_RangeDial', (-0.022, 0.105, 0.068), (-0.038, 0.105, 0.068), 0.018, 0.017, 12, ukey='brass')

    return parts


def main():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=BASE_VRM)

    armature = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Body' in o.name)

    skin_ref = extract_welded_skin_ref(body_obj, name='SkinRef', z_min=0.115, z_max=1.535)
    b_rhand = armature.data.bones['J_Bip_R_Hand'].head_local.copy()

    mat_cloth = make_simple_mat('Body_Cloth_kaelen', (0.18, 0.27, 0.41, 1.0))
    mat_metal = make_simple_mat('Acc_Metal_kaelen', (0.25, 0.28, 0.32, 1.0))

    cloth_objs = []
    metal_objs = []

    # =========================================================================
    # 1. BASE LAYER: Dark Compression Turtleneck + Matte Porcelain Tactical Vest
    # =========================================================================
    turtleneck = clone_bisected_skin(
        skin_ref, 'Kaelen_Turtleneck',
        planes=[
            {'co': (0, 0, 1.365), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.522), 'no': (0, 0, 1), 'clear_outer': True},
            {'co': (-0.16, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.16, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
        ],
        outward_center_xy=(0.0, 0.01),
    )
    inflate_along_normals(turtleneck, lambda co, n: 0.0045)
    transfer_skin_weights(turtleneck, skin_ref)
    assign_uv_mapped(turtleneck, CLOTH_UV['turtleneck'], mode='cyl', axis='Z')
    smooth_shade(turtleneck)
    cloth_objs.append(turtleneck)

    # Tailored Matte Porcelain Tactical Vest (#E6E4DC) visible in open trench chest!
    vest = clone_bisected_skin(
        skin_ref, 'Kaelen_PorcelainVest',
        planes=[
            {'co': (0, 0, 1.010), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.445), 'no': (0, 0, 1), 'clear_outer': True},
            {'co': (-0.165, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.165, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            # Clean open front-neck V scoop on upper vest so dark turtleneck shows prominently!
            {'co': (0, 0.02, 1.400), 'no': (0, 0.65, 0.76), 'clear_outer': True,
             'region_fn': lambda c: abs(c.x) < 0.072 and c.y > 0.0},
        ],
        post_keep=lambda c: c.y > -0.05,  # Back of vest is 100% hidden under closed coat back
        outward_center_xy=(0.0, 0.01),
    )
    inflate_along_normals(vest, lambda co, n: 0.0085)
    add_boundary_rim(vest, inset_depth=0.004)
    transfer_skin_weights(vest, skin_ref)
    assign_uv_mapped(vest, CLOTH_UV['vest'], mode='planar_front')
    smooth_shade(vest)
    cloth_objs.append(vest)

    # =========================================================================
    # 2. OUTER LAYER: Division I Trench Coat Upper, Sleeves, Standing Collar, Capelet & Coattails
    # =========================================================================
    coat_upper = clone_bisected_skin(
        skin_ref, 'Kaelen_CoatUpper',
        planes=[
            {'co': (0, 0, 1.015), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.462), 'no': (0, 0, 1), 'clear_outer': True},
            # Long sleeves down to wrists (|x| <= 0.592)
            {'co': (-0.592, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.592, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            # Clean open front revealing porcelain tactical vest!
            {'co': (-0.088, 0, 0), 'no': (1, 0, 0), 'clear_outer': False,
             'region_fn': lambda c: c.y > 0.015 and c.z < 1.445 and abs(c.x) < 0.14},
            {'co': ( 0.088, 0, 0), 'no': (1, 0, 0), 'clear_inner': False,
             'region_fn': lambda c: c.y > 0.015 and c.z < 1.445 and abs(c.x) < 0.14},
        ],
        post_keep=lambda c: not (c.y > 0.020 and abs(c.x) < 0.086),
        outward_center_xy=(0.0, 0.01),
    )
    def coat_offset(co, n):
        if abs(co.x) > 0.18:
            # Structured coat sleeves tapering slightly toward wrist cuffs
            t_arm = min(1.0, max(0.0, (abs(co.x) - 0.18) / 0.40))
            return 0.015 - 0.003 * t_arm
        return 0.0165
    inflate_along_normals(coat_upper, coat_offset)
    sm = coat_upper.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.45
    sm.iterations = 3
    apply_all_modifiers(coat_upper)
    add_boundary_rim(coat_upper, inset_depth=0.008)
    decimate_clean(coat_upper, ratio=0.66)
    transfer_skin_weights(coat_upper, skin_ref)
    assign_uv_mapped(coat_upper, CLOTH_UV['coat'], mode='cyl', axis='Z')
    smooth_shade(coat_upper)
    cloth_objs.append(coat_upper)

    # Tall standing trench collar
    collar = build_standing_trench_collar('Kaelen_StandingCollar')
    transfer_skin_weights(collar, skin_ref)
    assign_uv_mapped(collar, CLOTH_UV['coat'], mode='cyl', axis='Z')
    cloth_objs.append(collar)

    # Asymmetrical RIGHT-shoulder storm capelet (structured UpperChest + gentle RightShoulder weights!)
    capelet = build_asymmetric_capelet('Kaelen_RightCapelet')
    bind_capelet_weights(capelet)
    assign_uv_mapped(capelet, CLOTH_UV['coat'], mode='cyl', axis='Z')
    cloth_objs.append(capelet)

    # Small brass Division I lapel emblem pin on front-right capelet flap (+X)
    lapel_pin = add_beveled_box('Kaelen_LapelPin', (0.145, 0.128, 1.270), (0.014, 0.008, 0.022), rot_deg=(0, 0, -18), bevel_w=0.002)
    bind_single_bone(lapel_pin, 'J_Bip_C_UpperChest')
    assign_uv_mapped(lapel_pin, METAL_UV['brass'], mode='box')
    metal_objs.append(lapel_pin)

    # Open knee-length split trench coattails (z = 1.032 -> 0.440)
    coattails = build_split_trench_coattails('Kaelen_SplitCoattails')
    transfer_skin_weights(coattails, skin_ref)
    assign_uv_mapped(coattails, CLOTH_UV['coat'], mode='cyl', axis='Z')
    cloth_objs.append(coattails)

    # Snug leather wrist cuff straps + left bicep armband (matching kaelen-turnaround-ref.jpg!)
    for sgn, tag, ab in [(-1.0, 'L', 'J_Bip_L_LowerArm'), (1.0, 'R', 'J_Bip_R_LowerArm')]:
        cuff_strap = build_ring_strap(
            f'Kaelen_WristStrap_{tag}',
            (sgn * 0.562, 0.012, 1.396), rx=0.038, ry=0.038, height=0.022, thickness=0.007, segs=18, tilt_y=90.0,
        )
        bind_single_bone(cuff_strap, ab)
        assign_uv_mapped(cuff_strap, CLOTH_UV['leather'], mode='box')
        cloth_objs.append(cuff_strap)

        cbuck = add_beveled_box(f'Kaelen_WristBuckle_{tag}', (sgn * 0.562, 0.052, 1.396), (0.015, 0.009, 0.022), bevel_w=0.002)
        bind_single_bone(cbuck, ab)
        assign_uv_mapped(cbuck, METAL_UV['brass'], mode='box')
        metal_objs.append(cbuck)

    armband_l = build_ring_strap(
        'Kaelen_LeftArmBand', (-0.295, 0.008, 1.396), rx=0.052, ry=0.051, height=0.024, thickness=0.007, segs=18, tilt_y=90.0,
    )
    bind_single_bone(armband_l, 'J_Bip_L_UpperArm')
    assign_uv_mapped(armband_l, CLOTH_UV['leather'], mode='box')
    cloth_objs.append(armband_l)

    # =========================================================================
    # 3. MID LAYER: Bandolier, 3 Brass Ammo Pouches, Waist Belt, Trousers, Knee Pads & Thigh Straps
    # =========================================================================
    bandolier = build_diagonal_bandolier('Kaelen_Bandolier')
    transfer_skin_weights(bandolier, skin_ref)
    assign_uv_mapped(bandolier, CLOTH_UV['leather'], mode='box')
    cloth_objs.append(bandolier)

    # 3 sculpted diagonal rail-ammo leather pouches with brass clasp studs across front chest
    for k, (px, py, pz) in enumerate([
        ( 0.062, 0.132, 1.318),
        ( 0.005, 0.142, 1.258),
        (-0.052, 0.134, 1.198),
    ]):
        pouch = add_beveled_box(f'Kaelen_AmmoPouch_{k}', (px, py, pz), (0.044, 0.032, 0.064), rot_deg=(6, 0, -40), bevel_w=0.005)
        bind_single_bone(pouch, 'J_Bip_C_UpperChest' if k == 0 else 'J_Bip_C_Chest')
        assign_uv_mapped(pouch, CLOTH_UV['leather'], mode='box')
        cloth_objs.append(pouch)

        stud = add_beveled_box(f'Kaelen_AmmoStud_{k}', (px - 0.004, py + 0.017, pz - 0.008), (0.012, 0.008, 0.012), rot_deg=(6, 0, -40), bevel_w=0.002)
        bind_single_bone(stud, 'J_Bip_C_UpperChest' if k == 0 else 'J_Bip_C_Chest')
        assign_uv_mapped(stud, METAL_UV['brass'], mode='box')
        metal_objs.append(stud)

    # LCP-02 MOTIF: Folded ivory liturgical prayer slip peeking from front LEFT chest pocket!
    prayer_slip = add_beveled_box(
        'Kaelen_LCP02_PrayerSlip', (-0.095, 0.128, 1.326), (0.042, 0.009, 0.052), rot_deg=(8, -12, 16), bevel_w=0.0015,
    )
    bind_single_bone(prayer_slip, 'J_Bip_C_UpperChest')
    assign_uv_mapped(prayer_slip, CLOTH_UV['parchment'], mode='planar_front')
    cloth_objs.append(prayer_slip)

    # Tactical waist belt over coat + antique brass center buckle
    belt = build_ring_strap('Kaelen_WaistBelt', (0.0, 0.014, 1.028), rx=0.166, ry=0.126, height=0.040, thickness=0.014, segs=26)
    transfer_skin_weights(belt, skin_ref)
    assign_uv_mapped(belt, CLOTH_UV['leather'], mode='cyl', axis='Z')
    cloth_objs.append(belt)

    belt_buck = add_beveled_box('Kaelen_BeltBuckle', (0.0, 0.144, 1.028), (0.052, 0.018, 0.046), bevel_w=0.003)
    bind_single_bone(belt_buck, 'J_Bip_C_Hips')
    assign_uv_mapped(belt_buck, METAL_UV['brass'], mode='box')
    metal_objs.append(belt_buck)

    # Tailored Dark Tactical Combat Trousers (z = 0.250 .. 1.032)
    trousers = clone_bisected_skin(
        skin_ref, 'Kaelen_Trousers',
        planes=[
            {'co': (0, 0, 0.245), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.035), 'no': (0, 0, 1), 'clear_outer': True},
        ],
        outward_center_xy=(0.0, 0.01),
    )
    inflate_along_normals(trousers, lambda co, n: 0.0075 if co.z > 0.45 else 0.0055)
    decimate_clean(trousers, ratio=0.62)
    transfer_skin_weights(trousers, skin_ref)
    assign_uv_mapped(trousers, CLOTH_UV['trousers'], mode='cyl', axis='Z')
    smooth_shade(trousers)
    cloth_objs.append(trousers)

    # Ergonomic molded knee pads on both knees + twin tactical straps on RIGHT thigh (+X)
    for sgn, tag, lbone in [(-1.0, 'L', 'J_Bip_L_LowerLeg'), (1.0, 'R', 'J_Bip_R_LowerLeg')]:
        kpad = add_beveled_box(
            f'Kaelen_KneePad_{tag}',
            (sgn * 0.068, 0.056, 0.538), (0.072, 0.022, 0.098), rot_deg=(4, 0, sgn * -6), bevel_w=0.008,
        )
        bind_single_bone(kpad, lbone)
        assign_uv_mapped(kpad, CLOTH_UV['turtleneck'], mode='box')
        cloth_objs.append(kpad)

    for idx_t, tz in enumerate([0.748, 0.675]):
        tstrap = build_ring_strap(
            f'Kaelen_RightThighStrap_{idx_t}', (0.078, 0.006, tz), rx=0.074, ry=0.078, height=0.022, thickness=0.008, segs=20,
        )
        bind_single_bone(tstrap, 'J_Bip_R_UpperLeg')
        assign_uv_mapped(tstrap, CLOTH_UV['leather'], mode='cyl', axis='Z')
        cloth_objs.append(tstrap)

    # =========================================================================
    # 4. HANDS & FOOTWEAR: Fingerless Recoil Gloves + Chunky Combat Boots
    # =========================================================================
    for sgn, tag, hbone in [(-1.0, 'L', 'J_Bip_L_Hand'), (1.0, 'R', 'J_Bip_R_Hand')]:
        glove = clone_bisected_skin(
            skin_ref, f'Kaelen_RecoilGlove_{tag}',
            planes=[
                {'co': (sgn * 0.585, 0, 0), 'no': (sgn, 0, 0), 'clear_inner': True},
                {'co': (sgn * 0.708, 0, 0), 'no': (sgn, 0, 0), 'clear_outer': True},
            ],
            pre_keep=lambda c, s=sgn: (s * c.x > 0.55) and (1.31 < c.z < 1.48),
        )
        inflate_along_normals(glove, lambda co, n: 0.0032)
        add_boundary_rim(glove, inset_depth=0.0022)
        transfer_skin_weights(glove, skin_ref)
        assign_uv_mapped(glove, CLOTH_UV['turtleneck'], mode='cyl', axis='X')
        smooth_shade(glove)
        cloth_objs.append(glove)

        # Back-of-hand recoil guard plate
        plate = add_beveled_box(f'Kaelen_RecoilPlate_{tag}', (sgn * 0.668, 0.018, 1.412), (0.036, 0.056, 0.012), bevel_w=0.003)
        bind_single_bone(plate, hbone)
        assign_uv_mapped(plate, METAL_UV['gunmetal'], mode='box')
        metal_objs.append(plate)

    # Separated chunky Axiom tactical combat boots (z = 0.000 .. 0.272) — strictly single-side bone bound (ZERO cross-foot bridging!)
    for sgn, tag, fbone in [(-1.0, 'L', 'J_Bip_L_Foot'), (1.0, 'R', 'J_Bip_R_Foot')]:
        boot = build_combat_boot(
            f'Kaelen_Boot_{tag}', sgn,
            cx_abs=0.058, z_top=0.270, y_back=-0.094, y_front=0.175, half_width=0.045, sole_h=0.028, segs=16,
        )
        bind_boot_leg_weights(boot, sgn, z_ankle=0.145, z_calf=0.225)
        assign_uv_mapped(boot, CLOTH_UV['boots'], mode='cyl', axis='Z')
        cloth_objs.append(boot)

        for idx_b, (bz, bry) in enumerate([(0.135, 0.064), (0.212, 0.058)]):
            bstrap = build_ring_strap(
                f'Kaelen_BootStrap_{tag}_{idx_b}', (sgn * 0.058, -0.028, bz), rx=0.050, ry=bry, height=0.023, thickness=0.007, segs=18,
            )
            bind_boot_leg_weights(bstrap, sgn, z_ankle=0.145, z_calf=0.225)
            assign_uv_mapped(bstrap, CLOTH_UV['leather'], mode='cyl', axis='Z')
            cloth_objs.append(bstrap)

            bbuck = add_beveled_box(
                f'Kaelen_BootBuckle_{tag}_{idx_b}', (sgn * 0.109, -0.020, bz), (0.010, 0.022, 0.023), bevel_w=0.002,
            )
            bind_single_bone(bbuck, fbone)
            assign_uv_mapped(bbuck, METAL_UV['brass'], mode='box')
            metal_objs.append(bbuck)

    # =========================================================================
    # 5. CORTICAL SLIDE-RULE EAR-CLIP (LEFT EAR, x < 0) + TYPE-07 COIL-CARBINE!
    # =========================================================================
    ear_clip = add_beveled_box('Kaelen_EarClip', (-0.106, 0.004, 1.594), (0.012, 0.024, 0.044), rot_deg=(6, 10, 0), bevel_w=0.0025)
    bind_single_bone(ear_clip, 'J_Bip_C_Head')
    assign_uv_mapped(ear_clip, METAL_UV['brass'], mode='box')
    metal_objs.append(ear_clip)

    ear_led = add_beveled_box('Kaelen_EarClipLens', (-0.112, 0.010, 1.596), (0.005, 0.012, 0.016), bevel_w=0.001)
    bind_single_bone(ear_led, 'J_Bip_C_Head')
    assign_uv_mapped(ear_led, METAL_UV['coil_blue'], mode='box')
    metal_objs.append(ear_led)

    for gobj, ukey in build_coil_carbine(b_rhand):
        bind_single_bone(gobj, 'J_Bip_R_Hand')
        assign_uv_mapped(gobj, METAL_UV[ukey], mode='box')
        metal_objs.append(gobj)

    # =========================================================================
    # 6. JOIN & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_cloth = join_parts(cloth_objs, 'Kaelen_Part_Body_Cloth', mat_cloth, armature)
    final_metal = join_parts(metal_objs, 'Kaelen_Part_Acc_Metal', mat_metal, armature)
    export_skinned_parts_glb(armature, [final_cloth, final_metal], OUT_GLB)


if __name__ == '__main__':
    main()
