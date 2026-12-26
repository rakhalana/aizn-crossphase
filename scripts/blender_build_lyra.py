#!/usr/bin/env python3
"""
Blender 5.3+ Headless 3D Costume, Veil, Braid, & Crozier Sculptor for Lyra Ashford
(Aizn Zero: Crossphase - 25k Hero Tier Pipeline).

Imports CC0 VRoid base `Victoria_Rubin.vrm` and sculpts Lyra's canon 3-layer Sanctuary Warden attire
matching `docs/08-overhaul/02-character-sheets/concepts/lyra-turnaround-ref.jpg`:
  - Base layer: High-neck indigo inner tunic (`#1B1830`) with 3 brass frog clasps & inverted-V waist hem
                + dark leather gloves exposing a clean left-wrist gap for Stage 1 Vein Frost salt streaks
  - Mid layer: Full cathedral bell-shaped pleated oxblood wool skirt (`#7A2430`) sweeping to ankles
               with bronze hem border & salt dust (driven by 6 full-length Dress/Coat SpringBone chains)
               + dark buckled leather ankle boots (`bind_boot_leg_weights`, zero cross-foot bridging)
  - Outer layer: Seamless hourglass champagne-ivory liturgical coat (`#DFC592`) with crisp V-neckline,
                 baroque bronze-embroidered V-shawl collar cloned flush over bust/shoulders, flared 3/4 cuffs,
                 St. Jude bronze brooch, and continuous open-front / back-vented split coattails
  - Headwear & Hair: Softly draped champagne-ivory liturgical half-veil with parametric oxblood border stripe
                     + oxblood headband (seated cleanly above brows) + continuous 16-plait golden back braid
  - Weapon & LCP-02: 1.83m Crozier of the Salt Bell (wrought iron & aged bronze shaft, 8-point sunburst halo,
                     faceted translucent Crimson Salt Crystal prism, and mounted Axiom brass pressure gauge!),
                     pre-angled -60 deg around Blender Y in RightHand so it stands DEAD VERTICAL in A-Pose & Combat!

Outputs `assets-raw/models/generated/lyra_blender_parts.glb` for assembly by `scripts/build-hero-vrm.py`.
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
BASE_VRM = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'cc0-bases', 'Victoria_Rubin.vrm')
OUT_GLB = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated', 'lyra_blender_parts.glb')

# Semantic UV layout on Lyra's 2048x2048 Body_Cloth atlas (glTF V-down rects)
CLOTH_UV = {
    'coat':       (0.03, 0.03, 0.47, 0.47),  # Champagne-Ivory Liturgical Coat (#DFC592)
    'skirt':      (0.53, 0.03, 0.97, 0.47),  # Pleated Oxblood Wool Skirt (#7A2430) + bronze hem & salt dust
    'tunic':      (0.03, 0.53, 0.47, 0.72),  # Deep Indigo Inner Tunic (#1B1830)
    'boots':      (0.03, 0.78, 0.47, 0.97),  # Dark Leather Ankle Boots (#2A1A1E)
    'gloves':     (0.53, 0.53, 0.72, 0.72),  # Dark Warden Gloves (#2C1E22)
    'veil':       (0.78, 0.53, 0.97, 0.72),  # Champagne Veil with Oxblood Trim Stripe (#DFC592 / #7A2430)
    'embroidery': (0.53, 0.78, 0.97, 0.97),  # Ornate Bronze-Embroidered Shawl Lapel (#DFC592 + #B8934A)
}

METAL_UV = {
    'iron':    (0.04, 0.04, 0.46, 0.46),  # Dark wrought iron shaft (#2A2024)
    'bronze':  (0.54, 0.04, 0.96, 0.46),  # Aged cathedral bronze (#B8934A)
    'dial':    (0.04, 0.54, 0.46, 0.96),  # Axiom Pressure Gauge Dial Face (#EFE8DA + ticks + needle)
    'oxblood': (0.54, 0.54, 0.96, 0.96),  # Deep oxblood enamel/ribbon (#7A2430)
}

# Golden-honey shaded braid strand tile in Hair atlas slot 3 (bottom-right)
HAIR_BRAID_UV = (0.54, 0.54, 0.96, 0.96)
CRYSTAL_UV = (0.08, 0.08, 0.92, 0.92)


def assign_grid_uv(obj, uv_rect, u_fn, v_fn):
    """Assigns exact parametric UVs directly inside glTF V-down `uv_rect` (stored V-up in Blender)."""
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


def build_pleated_oxblood_skirt(name, rx_top=0.112, ry_top=0.088, yc_top=0.022, z_top=1.060):
    """
    Heavy weighted cathedral pleated oxblood wool skirt (z_top -> 0.315m, mid-calf hem cleanly
    exposing sleek dark mid-calf warden boots & sturdy legs!). Falls with a gravity-weighted,
    slimmer vertical drape (`rx_hem=0.272, ry_hem=0.238`) instead of a floaty puffed hoop cone.
    """
    bm = bmesh.new()
    seg_u = 42  # 3 verts per pleat x 14 deep heavy wool pleats
    seg_v = 10
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = waist, 1 = mid-calf hem (0.315)
        z = z_top - tv * (z_top - 0.315)
        blend_c = min(1.0, tv * 2.2)
        yc = yc_top * (1.0 - blend_c) + (-0.008) * blend_c
        # Weighted wool drape: clears hips cleanly then falls heavier & more vertical toward calves
        bell_x = math.sin(tv * math.pi * 0.5) ** 0.92
        bell_y = math.sin(tv * math.pi * 0.5) ** 0.88
        rx_base = rx_top + (0.272 - rx_top) * bell_x
        ry_base = ry_top + (0.236 - ry_top) * bell_y
        pleat_amp = 0.017 * (tv ** 1.15)
        row = []
        for iu in range(seg_u):
            ang = 2.0 * math.pi * iu / seg_u
            pleat = pleat_amp * math.sin(ang * 14.0)
            x = (rx_base + pleat) * math.sin(ang)
            y = yc + (ry_base + pleat) * math.cos(ang)
            row.append(bm.verts.new((x, y, z)))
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


def build_split_liturgical_coattails(name, rx_top=0.120, ry_top=0.096, yc_top=0.022, z_top=1.058):
    """
    Lyra's weighted champagne-ivory outer coat panels flowing smoothly out of the tailored waist
    (z_top -> 0.405m, cleanly framing the oxblood skirt & bronze hem border below). Slimmer,
    heavier wool drape (`rx_hem=0.296, ry_hem=0.260`) matching `lyra-turnaround-ref.jpg`.
    """
    bm = bmesh.new()
    seg_v = 10
    for sgn in (1.0, -1.0):
        seg_u = 14
        grid = []
        for iv in range(seg_v + 1):
            tv = iv / seg_v  # 0 = tucked flush under bodice waist, 1 = calf hem (0.405)
            z = z_top - tv * (z_top - 0.405)
            blend_c = min(1.0, tv * 2.2)
            yc = yc_top * (1.0 - blend_c) + (-0.008) * blend_c

            # Tailored open-front cutaway & crisp inverted-V back vent below hips
            front_ang = math.radians(18.0 + 32.0 * (tv ** 0.90))
            back_gap = math.radians(0.8 + 14.0 * max(0.0, (tv - 0.28) / 0.72) ** 1.15)
            back_ang = math.pi - back_gap

            # Heavy tailored wool clearance (+2.4cm outside oxblood skirt, grounded vertical fall!)
            flare_x = math.sin(tv * math.pi * 0.5) ** 0.90
            flare_y = math.sin(tv * math.pi * 0.5) ** 0.86
            rx = rx_top + (0.296 - rx_top) * flare_x
            ry = ry_top + (0.260 - ry_top) * flare_y

            row = []
            for iu in range(seg_u + 1):
                tu = iu / seg_u  # 0 = front vertical edge, 1 = back center vent edge
                ang = sgn * (front_ang + tu * (back_ang - front_ang))
                fold = 0.008 * math.sin(tu * math.pi * 4.0) * (tv ** 1.25)
                x = (rx + fold) * math.sin(ang)
                y = yc + (ry + fold) * math.cos(ang)
                front_point = -0.020 * math.exp(-(((tu - 0.18) / 0.16) ** 2)) * (tv ** 1.4)
                back_lift = 0.024 * max(0.0, (tu - 0.78) / 0.22) * (tv ** 1.3)
                row.append(bm.verts.new((x, y, z + front_point + back_lift)))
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
    add_boundary_rim(obj, inset_depth=0.005)
    smooth_shade(obj)
    return obj


def build_warden_midcalf_boot(name, side_sign):
    """
    Sculpts a sleek, anatomically proportioned mid-calf Sanctuary Warden leather boot
    (`z = 0.000 -> 0.375m`, centered precisely on Victoria_Rubin's leg/ankle axis `cx=0.050, y_ankle=-0.035`),
    with defined stacked riding heel, contoured ankle taper, calf flare, and smooth rounded toebox!
    """
    bm = bmesh.new()
    segs = 16
    cx = side_sign * 0.050

    # Profile stations from floor (z=0) up to mid-calf shaft (z=0.375)
    # (z, y_back, y_front, rx_half)
    stations = [
        (0.000, -0.088,  0.128, 0.036),  # Sole bottom
        (0.024, -0.090,  0.132, 0.038),  # Sole welt top
        (0.055, -0.086,  0.124, 0.037),  # Lower vamp / heel counter
        (0.095, -0.080,  0.072, 0.035),  # Instep arch
        (0.145, -0.074,  0.006, 0.032),  # Slender tailored ankle!
        (0.215, -0.078,  0.002, 0.034),  # Lower shin
        (0.295, -0.088,  0.004, 0.040),  # Mid calf swell
        (0.375, -0.094,  0.006, 0.043),  # Boot top cuff (tucks smoothly over tights inside skirt hem!)
    ]
    rings = []
    for z, yb, yf, rx in stations:
        yc = 0.5 * (yb + yf)
        ry = 0.5 * (yf - yb)
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ca = math.cos(ang)
            sa = math.sin(ang)
            # Slightly narrow front toebox tip for sleek silhouette
            taper_x = 0.86 if (z < 0.08 and ca > 0.3) else 1.0
            x = cx + sa * rx * taper_x
            y = yc + ca * ry
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for i in range(segs):
            inext = (i + 1) % segs
            bm.faces.new((rings[r][i], rings[r][inext], rings[r + 1][inext], rings[r + 1][i]))
    # Cap sole bottom cleanly
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    add_boundary_rim(obj, inset_depth=0.004)
    smooth_shade(obj)
    return obj


def build_embroidered_shawl_collar(skin_ref, name):
    """
    Clones directly from Lyra's exact collarbone/bust topology (`skin_ref`) confined strictly inside
    `|x| <= 0.124` (collarbone/torso root only -> ZERO shoulder wings when arms drop!), with a
    rounded upper-back capelet hem and clean front V-lapel lying sleekly +4mm proud of coat bodice!
    """
    obj = clone_bisected_skin(
        skin_ref, name,
        planes=[
            # Clean top edge tucked neatly below indigo turtleneck collar (zero stray collarbone flecks!)
            {'co': (0, 0, 1.394), 'no': (0, 0, 1), 'clear_outer': True},
            # Stay strictly inside collarbone/torso root (|x| <= 0.124 -> zero floating shoulder wings!)
            {'co': (-0.124, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.124, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            # Rounded upper-back capelet hem (curved slightly up toward shoulders!)
            {'co': (0, 0, 1.326), 'no': (0, 0, 1), 'clear_inner': True,
             'region_fn': lambda c: c.y <= 0.015},
            {'co': (0, -0.06, 1.318), 'no': (-0.42, 0.0, 0.91), 'clear_inner': True,
             'region_fn': lambda c: c.y <= 0.015 and c.x >= 0.0},
            {'co': (0, -0.06, 1.318), 'no': ( 0.42, 0.0, 0.91), 'clear_inner': True,
             'region_fn': lambda c: c.y <= 0.015 and c.x <= 0.0},
            # Outer diagonal V-lapel borders on front chest meeting at z=1.225, x=0
            {'co': (0, 0.12, 1.224), 'no': (-0.68, 0.0, 0.73), 'clear_inner': True,
             'region_fn': lambda c: c.y > 0.015 and c.x >= 0.0},
            {'co': (0, 0.12, 1.224), 'no': ( 0.68, 0.0, 0.73), 'clear_inner': True,
             'region_fn': lambda c: c.y > 0.015 and c.x <= 0.0},
            # Crisp inner V-neckline opening exposing indigo turtleneck & 3 antique-bronze frog clasps!
            {'co': (0.018, 0.12, 1.248), 'no': (-0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.025 and c.x >= 0.0 and c.z > 1.244},
            {'co': (-0.018, 0.12, 1.248), 'no': ( 0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.025 and c.x <= 0.0 and c.z > 1.244},
        ],
        pre_keep=lambda c: (1.21 < c.z < 1.41) and (abs(c.x) < 0.145),
        outward_center_xy=(0.0, 0.02),
    )
    inflate_along_normals(obj, lambda co, n: 0.0160)
    sm = obj.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.45
    sm.iterations = 3
    apply_all_modifiers(obj)
    decimate_clean(obj, ratio=0.62)
    sol = obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0028
    sol.offset = 0.9
    sol.use_rim = True
    apply_all_modifiers(obj)
    smooth_shade(obj)

    # Bind strictly to torso/chest (ZERO UpperArm weights so arm drops never distort lapel!)
    transfer_skin_weights(obj, skin_ref)
    for vg in list(obj.vertex_groups):
        if any(k in vg.name for k in ('UpperArm', 'LowerArm', 'Hand')):
            obj.vertex_groups.remove(vg)
    uc_vg = obj.vertex_groups.get('J_Bip_C_UpperChest') or obj.vertex_groups.new(name='J_Bip_C_UpperChest')
    for v in obj.data.vertices:
        tot = sum(g.weight for g in v.groups)
        if tot < 0.05:
            uc_vg.add([v.index], 1.0, 'REPLACE')
        else:
            for g in v.groups:
                g.weight /= tot

    assign_grid_uv(
        obj, CLOTH_UV['embroidery'],
        u_fn=lambda c: (math.atan2(c.x, c.y - 0.02) / (2.0 * math.pi) + 0.5),
        v_fn=lambda c: (1.410 - c.z) / 0.185,
    )
    return obj


def build_liturgical_half_veil(name_veil, name_band):
    """
    Sculpts Lyra's softly draped champagne-ivory liturgical half-veil + deep oxblood headband.
    Contoured naturally close to head & cheeks (no stiff lampshade flare!), with direct parametric
    (tu, tv) UVs so the crisp oxblood double-stripe trim runs cleanly along the entire draped hem!
    """
    bm = bmesh.new()
    seg_u = 24
    seg_v = 12
    grid = []
    uv_coords = {}  # bm.vert -> (tu, tv)

    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = front arched border, 0.34 = crown apex, 1.0 = softly scalloped shoulder hem
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u  # 0 = right cheek, 0.5 = crown/back center, 1.0 = left cheek
            phi = math.radians(-102.0 + tu * 204.0)
            abs_p = abs(phi) / math.radians(102.0)

            # Soft contoured fit: closely frames head & softly curves inward near cheeks!
            r_side = 0.121 + 0.024 * (tv ** 1.1) - 0.008 * (abs_p ** 2.2) * (1.0 - tv * 0.5)
            x = r_side * math.sin(phi)

            if tv < 0.36:
                t_top = tv / 0.36
                y_center = 0.068 - 0.176 * t_top
                z_crown = 1.730 + 0.024 * math.sin(t_top * math.pi)
                z = z_crown - 0.162 * (1.0 - math.cos(phi)) * (0.76 + 0.24 * t_top)
                y = y_center - 0.052 * (abs_p ** 1.5) * (1.0 - t_top)
            else:
                t_drape = (tv - 0.36) / 0.64
                z_top_edge = 1.730 - 0.162 * (1.0 - math.cos(phi))
                # Soft curved shoulder hem dipping gracefully in back & curving slightly up by cheeks
                z_bot_edge = 1.432 + 0.042 * (abs_p ** 1.4) + 0.010 * math.cos(tu * math.pi * 6.0)
                z = z_top_edge * (1.0 - t_drape) + z_bot_edge * t_drape
                # Soft natural fabric ripple folds draping smoothly down behind head
                fold = 0.011 * math.sin(tu * math.pi * 6.0) * (t_drape ** 1.2)
                y = (-0.108 - 0.048 * t_drape) * math.cos(phi * 0.74) - 0.040 * (abs_p ** 1.3) + fold
                x *= (1.0 + 0.03 * t_drape + 0.04 * math.sin(tu * math.pi * 6.0) * (t_drape ** 1.4))

            v = bm.verts.new((x, y, z))
            uv_coords[v] = (tu, tv)
            row.append(v)
        grid.append(row)

    uv_layer_bm = bm.loops.layers.uv.new('UVMap')
    u0, v0, u1, v1 = CLOTH_UV['veil']
    for iv in range(seg_v):
        for iu in range(seg_u):
            f = bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))
            for loop in f.loops:
                tu, tv = uv_coords[loop.vert]
                u = u0 + tu * (u1 - u0)
                v_gltf = v0 + tv * (v1 - v0)
                loop[uv_layer_bm].uv = (u, 1.0 - v_gltf)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_v = bpy.data.meshes.new(name_veil)
    bm.to_mesh(me_v)
    bm.free()
    veil_obj = bpy.data.objects.new(name_veil, me_v)
    bpy.context.collection.objects.link(veil_obj)
    sol = veil_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.0055
    sol.offset = 0.6
    sol.use_rim = True
    apply_all_modifiers(veil_obj)
    smooth_shade(veil_obj)

    # 2. Deep Oxblood Liturgical Headband tucked cleanly beneath front veil arch (z=1.67..1.72, >=5.5cm above brows!)
    bm_b = bmesh.new()
    b_u = 18
    b_grid = []
    for iv, (dy, dz, dr) in enumerate([
        ( 0.011, -0.007, -0.003),
        (-0.011,  0.006, -0.001),
    ]):
        row = []
        for iu in range(b_u + 1):
            tu = iu / b_u
            phi = math.radians(-80.0 + tu * 160.0)
            r = 0.114 + dr
            x = r * math.sin(phi)
            z = 1.714 + dz - 0.140 * (1.0 - math.cos(phi))
            y = 0.072 + dy - 0.064 * (1.0 - math.cos(phi))
            row.append(bm_b.verts.new((x, y, z)))
        b_grid.append(row)
    for iu in range(b_u):
        bm_b.faces.new((b_grid[0][iu], b_grid[1][iu], b_grid[1][iu + 1], b_grid[0][iu + 1]))
    bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
    me_b = bpy.data.meshes.new(name_band)
    bm_b.to_mesh(me_b)
    bm_b.free()
    band_obj = bpy.data.objects.new(name_band, me_b)
    bpy.context.collection.objects.link(band_obj)
    sol_b = band_obj.modifiers.new('Solidify', 'SOLIDIFY')
    sol_b.thickness = 0.0055
    sol_b.offset = 0.5
    apply_all_modifiers(band_obj)
    smooth_shade(band_obj)

    return veil_obj, band_obj


def build_back_braid(name_braid, name_tie):
    """
    Sculpts Lyra's rich, continuous interlaced golden-champagne wheat-ear back braid
    (16 tightly interlocking chevron plait locks + central spine + 5-lock fluted wavy tassel)
    falling gracefully down her upper back from under the veil (z = 1.46 -> 1.03)!
    """
    bm = bmesh.new()

    # Central subtle backing core so zero daylight ever leaks between interlocking plaits
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=8,
        radius1=0.014, radius2=0.024, depth=0.34,
        matrix=Matrix.Translation((0.0, -0.106, 1.295)),
    )

    # 16 tightly interlocking angled teardrop/chevron braid locks (zero gaps, authentic anime braid silhouette!)
    n_plaits = 16
    for k in range(n_plaits):
        t = k / (n_plaits - 1)
        z = 1.458 - t * 0.325
        # Follows Lyra's upper back curve smoothly outside coat back (by_back ~ -0.08..-0.05)
        y = -0.104 - 0.014 * math.sin(t * math.pi * 0.85) + 0.012 * (t ** 1.3)
        side = 0.0135 * (1.0 - 0.35 * t) * (1.0 if (k % 2 == 0) else -1.0)
        rx = 0.024 * (1.0 - 0.34 * t)
        ry = 0.016 * (1.0 - 0.30 * t)
        rz = 0.026 * (1.0 - 0.22 * t)
        tilt = math.radians(34.0 if (k % 2 == 0) else -34.0)
        mat = (
            Matrix.Translation((side, y, z))
            @ Euler((math.radians(6.0), tilt, 0.0), 'XYZ').to_matrix().to_4x4()
            @ Matrix.Diagonal((rx, ry, rz, 1.0))
        )
        bmesh.ops.create_uvsphere(bm, u_segments=7, v_segments=5, radius=1.0, matrix=mat)

    # Soft sculpted 5-strand fluted hair tassel flaring cleanly below the oxblood tie (z = 1.135 -> 1.025)
    tassel_offsets = [
        ( 0.000, -0.098, 0.019, 0.112, 0.0),
        (-0.011, -0.097, 0.013, 0.098, 8.0),
        ( 0.011, -0.097, 0.013, 0.098, -8.0),
        (-0.006, -0.105, 0.012, 0.104, 4.0),
        ( 0.006, -0.105, 0.012, 0.104, -4.0),
    ]
    for dx, yc, rad, length, tilt_deg in tassel_offsets:
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=8,
            radius1=0.002, radius2=rad, depth=length,
            matrix=Matrix.Translation((dx, yc, 1.138 - length * 0.5))
            @ Euler((math.radians(4.0), math.radians(tilt_deg), 0.0), 'XYZ').to_matrix().to_4x4(),
        )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name_braid)
    bm.to_mesh(me)
    bm.free()
    braid_obj = bpy.data.objects.new(name_braid, me)
    bpy.context.collection.objects.link(braid_obj)
    smooth_shade(braid_obj)

    # Crisp oxblood ribbon band tied neatly around braid waist (z = 1.135)
    tie_obj = build_ring_strap(name_tie, (0.0, -0.102, 1.136), rx=0.019, ry=0.015, height=0.015, thickness=0.005, segs=14)
    return braid_obj, tie_obj


def build_crozier_of_salt_bell(rhand_pos):
    """
    Sculpts Lyra's 1.83m ceremonial Crozier of the Salt Bell + LCP-02 Axiom brass pressure gauge
    + faceted translucent Crimson Salt Crystal prism (`Crystal_Prism`).

    MATHEMATICALLY VERIFIED ORIENTATION:
    Dropping `J_Bip_R_UpperArm` -1.05 rad (-60 deg) in A-Pose applies R_y(+60 deg) in Blender world space.
    Therefore pre-tilting the staff by `R_y(-60 deg)` inside RightHand T-Pose cancels the arm drop
    EXACTLY so the Crozier stands DEAD VERTICAL right beside her right side, bottom finial hovering ~2cm
    above the floor and 8-point sunburst halo towering proudly above her veiled head!
    """
    metal_parts = []
    crystal_parts = []

    grip_center = Vector((rhand_pos.x + 0.030, rhand_pos.y + 0.022, rhand_pos.z - 0.012))
    staff_rot = Euler((0.0, math.radians(-60.0), 0.0), 'XYZ').to_matrix().to_4x4()
    base_xf = Matrix.Translation(grip_center) @ staff_rot

    def add_cyl(nm, z0, z1, r0, r1, segs=12, ukey='iron', offset_xy=(0, 0)):
        bm = bmesh.new()
        mid = Vector((offset_xy[0], offset_xy[1], 0.5 * (z0 + z1)))
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=r0, radius2=r1, depth=abs(z1 - z0),
            matrix=base_xf @ Matrix.Translation(mid),
        )
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nm, me)
        bpy.context.collection.objects.link(o)
        smooth_shade(o)
        metal_parts.append((o, ukey))
        return o

    # Staff local axis: +Z = UP to sunburst halo (+0.93), -Z = DOWN to floor finial (-0.90) -> 1.83m!
    add_cyl('Crozier_Shaft', -0.82, 0.56, 0.0125, 0.014, segs=12, ukey='iron')
    # Pointed antique-bronze bottom ferrule finial hovering ~2cm above floor in A-Pose
    add_cyl('Crozier_BottomFinial', -0.90, -0.82, 0.002, 0.016, segs=10, ukey='bronze')
    # Turned bronze decorative grip & collar rings along shaft
    for rz, rh, rr in [(-0.20, 0.026, 0.018), (0.18, 0.026, 0.018), (0.50, 0.038, 0.022), (0.56, 0.032, 0.026)]:
        add_cyl(f'Crozier_Ring_{int(rz*100)}', rz, rz + rh, rr, rr * 0.92, segs=12, ukey='bronze')

    # Ornate Sunburst Halo Ring centered at local (0, 0, 0.72), facing +Y front!
    halo_z = 0.720
    halo_r = 0.132
    bm_h = bmesh.new()
    seg_u, seg_v = 24, 8
    hrings = []
    for i in range(seg_u):
        phi = 2.0 * math.pi * i / seg_u
        rad = Vector((math.cos(phi), 0.0, math.sin(phi)))
        ring_c = Vector((0.0, 0.0, halo_z)) + rad * halo_r
        ring = []
        for j in range(seg_v):
            th = 2.0 * math.pi * j / seg_v
            n = rad * math.cos(th) + Vector((0.0, 1.0, 0.0)) * math.sin(th)
            ring.append(bm_h.verts.new(ring_c + n * 0.0155))
        hrings.append(ring)
    for i in range(seg_u):
        inext = (i + 1) % seg_u
        for j in range(seg_v):
            jn = (j + 1) % seg_v
            bm_h.faces.new((hrings[i][j], hrings[inext][j], hrings[inext][jn], hrings[i][jn]))

    # 8 sculpted cathedral sunburst rays radiating around halo ring!
    for k in range(8):
        ang = k * (math.pi / 4.0)
        is_cardinal = (k % 2 == 0)
        ray_len = 0.072 if is_cardinal else 0.044
        ray_r = 0.016 if is_cardinal else 0.011
        dir_v = Vector((math.cos(ang), 0.0, math.sin(ang)))
        p_mid = Vector((0.0, 0.0, halo_z)) + dir_v * (halo_r + 0.008 + ray_len * 0.5)
        q = Vector((0, 0, 1)).rotation_difference(dir_v)
        bmesh.ops.create_cone(
            bm_h, cap_ends=True, cap_tris=False, segments=4,
            radius1=ray_r, radius2=0.0015, depth=ray_len,
            matrix=Matrix.Translation(p_mid) @ q.to_matrix().to_4x4(),
        )
    bmesh.ops.transform(bm_h, matrix=base_xf, verts=bm_h.verts)
    bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
    me_h = bpy.data.meshes.new('Crozier_SunburstHalo')
    bm_h.to_mesh(me_h)
    bm_h.free()
    halo_obj = bpy.data.objects.new('Crozier_SunburstHalo', me_h)
    bpy.context.collection.objects.link(halo_obj)
    smooth_shade(halo_obj)
    metal_parts.append((halo_obj, 'bronze'))

    # LCP-02 MOTIF: Functional Axiom Directorate Brass Pressure Gauge mounted on INNER (-X, toward face) side!
    bm_g = bmesh.new()
    p0, p1 = Vector((0.0, 0.0, 0.430)), Vector((-0.068, 0.0, 0.475))
    d_p = p1 - p0
    q_p = Vector((0, 0, 1)).rotation_difference(d_p.normalized())
    bmesh.ops.create_cone(
        bm_g, cap_ends=True, cap_tris=False, segments=8,
        radius1=0.009, radius2=0.009, depth=d_p.length,
        matrix=base_xf @ Matrix.Translation(0.5 * (p0 + p1)) @ q_p.to_matrix().to_4x4(),
    )
    q_front = Euler((math.radians(90), 0, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm_g, cap_ends=True, cap_tris=False, segments=16,
        radius1=0.042, radius2=0.042, depth=0.028,
        matrix=base_xf @ Matrix.Translation((-0.076, 0.0, 0.482)) @ q_front,
    )
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    me_g = bpy.data.meshes.new('Crozier_LCP02_GaugeCase')
    bm_g.to_mesh(me_g)
    bm_g.free()
    g_obj = bpy.data.objects.new('Crozier_LCP02_GaugeCase', me_g)
    bpy.context.collection.objects.link(g_obj)
    smooth_shade(g_obj)
    metal_parts.append((g_obj, 'bronze'))

    # Crisp white gauge dial face (front & back of housing so readable from all camera angles!)
    bm_d = bmesh.new()
    bmesh.ops.create_cone(
        bm_d, cap_ends=True, cap_tris=False, segments=16,
        radius1=0.034, radius2=0.034, depth=0.032,
        matrix=base_xf @ Matrix.Translation((-0.076, 0.0, 0.482)) @ q_front,
    )
    bmesh.ops.recalc_face_normals(bm_d, faces=bm_d.faces)
    me_d = bpy.data.meshes.new('Crozier_LCP02_GaugeDial')
    bm_d.to_mesh(me_d)
    bm_d.free()
    d_obj = bpy.data.objects.new('Crozier_LCP02_GaugeDial', me_d)
    bpy.context.collection.objects.link(d_obj)
    smooth_shade(d_obj)
    metal_parts.append((d_obj, 'dial'))

    # Faceted Translucent Crimson Salt Crystal Prism suspended in halo center (Crystal_Prism, zero outline!)
    bm_c = bmesh.new()
    c_r = 0.035
    r_mid_top = [bm_c.verts.new((c_r * math.cos(a), c_r * math.sin(a), halo_z + 0.038)) for a in [i * math.pi / 3 for i in range(6)]]
    r_mid_bot = [bm_c.verts.new((c_r * math.cos(a), c_r * math.sin(a), halo_z - 0.038)) for a in [i * math.pi / 3 for i in range(6)]]
    v_top = bm_c.verts.new((0.0, 0.0, halo_z + 0.086))
    v_bot = bm_c.verts.new((0.0, 0.0, halo_z - 0.086))
    for i in range(6):
        inext = (i + 1) % 6
        bm_c.faces.new((r_mid_top[i], r_mid_top[inext], v_top))
        bm_c.faces.new((r_mid_bot[i], r_mid_bot[inext], r_mid_top[inext], r_mid_top[i]))
        bm_c.faces.new((r_mid_bot[inext], r_mid_bot[i], v_bot))
    bmesh.ops.transform(bm_c, matrix=base_xf, verts=bm_c.verts)
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
    me_c = bpy.data.meshes.new('Crozier_SaltCrystal')
    bm_c.to_mesh(me_c)
    bm_c.free()
    c_obj = bpy.data.objects.new('Crozier_SaltCrystal', me_c)
    bpy.context.collection.objects.link(c_obj)
    for p in c_obj.data.polygons:
        p.use_smooth = False
    crystal_parts.append(c_obj)

    return metal_parts, crystal_parts


def main():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=BASE_VRM)

    armature = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Body' in o.name)

    skin_ref = extract_welded_skin_ref(body_obj, name='SkinRef', z_min=0.10, z_max=1.47)
    b_rhand = armature.data.bones['J_Bip_R_Hand'].head_local.copy()

    mat_cloth   = make_simple_mat('Body_Cloth_lyra', (0.87, 0.77, 0.57, 1.0))
    mat_metal   = make_simple_mat('Acc_Metal_lyra', (0.72, 0.58, 0.29, 1.0))
    mat_crystal = make_simple_mat('Crystal_Prism_lyra', (0.72, 0.20, 0.23, 0.82))
    mat_hair    = make_simple_mat('Hair_lyra', (0.91, 0.82, 0.61, 1.0))

    cloth_objs = []
    metal_objs = []
    crystal_objs = []
    hair_objs = []

    # =========================================================================
    # 1. BASE LAYER: Deep Indigo High-Neck Inner Tunic + Brass Frog Clasps + Undersleeves
    # =========================================================================
    tunic = clone_bisected_skin(
        skin_ref, 'Lyra_IndigoTunic',
        planes=[
            # Ends cleanly at z=1.075 tucked safely inside coat bodice (zero waist poke-through!)
            {'co': (0, 0, 1.075), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.445), 'no': (0, 0, 1), 'clear_outer': True},
            {'co': (-0.470, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.470, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
        ],
        outward_center_xy=(0.0, 0.02),
    )
    inflate_along_normals(tunic, lambda co, n: 0.0050)
    decimate_clean(tunic, ratio=0.50)
    transfer_skin_weights(tunic, skin_ref)
    assign_uv_mapped(tunic, CLOTH_UV['tunic'], mode='cyl', axis='Z')
    smooth_shade(tunic)
    cloth_objs.append(tunic)

    # 3 crisp antique-bronze liturgical frog clasps down the front indigo turtleneck chest
    for k, cz, cy in [(0, 1.392, 0.095), (1, 1.348, 0.118), (2, 1.304, 0.136)]:
        clasp = add_beveled_box(f'Lyra_FrogClasp_{k}', (0.0, cy, cz), (0.036, 0.012, 0.009), bevel_w=0.002)
        bind_single_bone(clasp, 'J_Bip_C_UpperChest')
        assign_uv_mapped(clasp, METAL_UV['bronze'], mode='box')
        metal_objs.append(clasp)

    # =========================================================================
    # 2. OUTER BODICE FIRST (so Skirt & Coattails read EXACT measured bodice waist contour!)
    # =========================================================================
    coat_bodice = clone_bisected_skin(
        skin_ref, 'Lyra_LiturgicalCoatUpper',
        planes=[
            {'co': (0, 0, 1.044), 'no': (0, 0, 1), 'clear_inner': True},
            # Keep full shoulder cap height (1.406) so indigo undersleeve NEVER pokes through shoulder top!
            {'co': (0, 0, 1.406), 'no': (0, 0, 1), 'clear_outer': True},
            {'co': (-0.440, 0, 0), 'no': (1, 0, 0), 'clear_inner': True},
            {'co': ( 0.440, 0, 0), 'no': (1, 0, 0), 'clear_outer': True},
            {'co': (0.018, 0.12, 1.250), 'no': (-0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.025 and c.x >= 0.0 and c.z > 1.245},
            {'co': (-0.018, 0.12, 1.250), 'no': ( 0.82, 0.0, 0.57), 'clear_outer': True,
             'region_fn': lambda c: c.y > 0.025 and c.x <= 0.0 and c.z > 1.245},
        ],
        outward_center_xy=(0.0, 0.02),
    )
    def coat_offset(co, n):
        if abs(co.x) > 0.14:
            t_cuff = max(0.0, (abs(co.x) - 0.34) / 0.100)
            return 0.0148 + 0.010 * (t_cuff ** 1.4)
        waist_ease = 0.004 * max(0.0, (1.080 - co.z) / 0.036)
        return 0.0130 + waist_ease
    inflate_along_normals(coat_bodice, coat_offset)
    sm = coat_bodice.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.45
    sm.iterations = 3
    apply_all_modifiers(coat_bodice)
    add_boundary_rim(coat_bodice, inset_depth=0.0055)
    decimate_clean(coat_bodice, ratio=0.66)
    transfer_skin_weights(coat_bodice, skin_ref)
    assign_grid_uv(
        coat_bodice, CLOTH_UV['coat'],
        u_fn=lambda c: (math.atan2(c.x, c.y - 0.02) / (2.0 * math.pi) + 0.5),
        v_fn=lambda c: 0.04 + 0.78 * max(0.0, min(1.0, (1.405 - c.z) / 0.365)),
    )
    smooth_shade(coat_bodice)
    cloth_objs.append(coat_bodice)

    # Measure EXACT lower waist cross-section right at z=1.044..1.055 (using 88th percentile so outliers never widen lip!)
    w_pts = [v.co for v in coat_bodice.data.vertices if 1.043 <= v.co.z <= 1.056 and abs(v.co.x) < 0.22]
    xs_w = sorted(abs(p.x) for p in w_pts)
    rx_waist = xs_w[int(len(xs_w) * 0.85)] if xs_w else 0.122
    ys_w = sorted(p.y for p in w_pts)
    y_min_w = ys_w[int(len(ys_w) * 0.08)] if ys_w else -0.072
    y_max_w = ys_w[int(len(ys_w) * 0.92)] if ys_w else 0.112
    ry_waist = 0.5 * (y_max_w - y_min_w)
    yc_waist = 0.5 * (y_max_w + y_min_w)
    print(f'[lyra] Measured sleek coat waist contour: rx={rx_waist:.4f}, ry={ry_waist:.4f}, yc={yc_waist:.4f}')

    # =========================================================================
    # 3. MID LAYER: Full Dark Liturgical Tights/Legs + Weighted Oxblood Skirt + Sleek Mid-Calf Boots
    # =========================================================================
    # Full solid anatomically rigged legs/tights (pelvis, thighs, knees, calves z=0.31..1.03)
    # so Lyra has 100% solid legs inside her skirt from every angle and during combat stride!
    leggings = clone_bisected_skin(
        skin_ref, 'Lyra_Leggings',
        planes=[
            {'co': (0, 0, 0.305), 'no': (0, 0, 1), 'clear_inner': True},
            {'co': (0, 0, 1.030), 'no': (0, 0, 1), 'clear_outer': True},
        ],
        pre_keep=lambda c: (0.28 < c.z < 1.05) and (abs(c.x) < 0.22),
        outward_center_xy=(0.0, 0.0),
    )
    inflate_along_normals(leggings, lambda co, n: 0.0025)
    decimate_clean(leggings, ratio=0.45)
    transfer_skin_weights(leggings, skin_ref)
    # Prevent any cross-leg weight bleed between left (-X) and right (+X) legs below pelvis (z < 0.84)
    for v in leggings.data.vertices:
        if v.co.z < 0.84 and abs(v.co.x) > 0.006:
            wrong = '_L_' if v.co.x > 0 else '_R_'
            kept = [(g.group, g.weight) for g in v.groups if wrong not in leggings.vertex_groups[g.group].name]
            tot = sum(w for _, w in kept)
            if tot > 1e-4:
                for g in list(v.groups):
                    if wrong in leggings.vertex_groups[g.group].name:
                        leggings.vertex_groups[g.group].remove([v.index])
                for gi, w in kept:
                    leggings.vertex_groups[gi].add([v.index], w / tot, 'REPLACE')
    assign_uv_mapped(leggings, CLOTH_UV['tunic'], mode='cyl', axis='Z')
    smooth_shade(leggings)
    cloth_objs.append(leggings)

    skirt = build_pleated_oxblood_skirt(
        'Lyra_OxbloodSkirt',
        rx_top=rx_waist - 0.018, ry_top=ry_waist - 0.016, yc_top=yc_waist, z_top=1.054,
    )
    # Anchor full wool skirt strictly to Hips (driven smoothly by 6 weighted SpringBone chains + leg colliders;
    # zero LowerLeg calf-gluing so hem stays crisp & unbroken during strides!)
    bind_single_bone(skirt, 'J_Bip_C_Hips')
    assign_uv_mapped(skirt, CLOTH_UV['skirt'], mode='cyl', axis='Z')
    cloth_objs.append(skirt)

    # Sleek mid-calf dark leather warden boots (z=0.000..0.375m, clearly readable & single-side bound!)
    for sgn, tag, fbone in [(-1.0, 'L', 'J_Bip_L_Foot'), (1.0, 'R', 'J_Bip_R_Foot')]:
        boot = build_warden_midcalf_boot(f'Lyra_Boot_{tag}', sgn)
        bind_boot_leg_weights(boot, sgn, z_ankle=0.155, z_calf=0.250)
        assign_uv_mapped(boot, CLOTH_UV['boots'], mode='cyl', axis='Z')
        cloth_objs.append(boot)

        bstrap = build_ring_strap(
            f'Lyra_BootStrap_{tag}', (sgn * 0.050, -0.034, 0.145), rx=0.036, ry=0.044, height=0.018, thickness=0.005, segs=16,
        )
        bind_boot_leg_weights(bstrap, sgn, z_ankle=0.155, z_calf=0.250)
        assign_uv_mapped(bstrap, CLOTH_UV['boots'], mode='cyl', axis='Z')
        cloth_objs.append(bstrap)

        bbuck = add_beveled_box(f'Lyra_BootBuckle_{tag}', (sgn * 0.088, -0.028, 0.145), (0.008, 0.016, 0.018), bevel_w=0.002)
        bind_single_bone(bbuck, fbone)
        assign_uv_mapped(bbuck, METAL_UV['bronze'], mode='box')
        metal_objs.append(bbuck)

    # Ornate bronze-embroidered liturgical V-shawl collar (confined inside collarbone -> zero shoulder wings!)
    shawl = build_embroidered_shawl_collar(skin_ref, 'Lyra_EmbroideredShawl')
    cloth_objs.append(shawl)

    # St. Jude antique-bronze seal brooch proud at center V-shawl apex (`y = 0.160, z = 1.242`)
    brooch = add_beveled_box('Lyra_StJudeBrooch', (0.0, 0.160, 1.242), (0.028, 0.014, 0.028), rot_deg=(12, 0, 45), bevel_w=0.003)
    bind_single_bone(brooch, 'J_Bip_C_UpperChest')
    assign_uv_mapped(brooch, METAL_UV['bronze'], mode='box')
    metal_objs.append(brooch)

    # Continuous flared split liturgical champagne-ivory coattails anchored to Hips + weighted SpringBones!
    coattails = build_split_liturgical_coattails(
        'Lyra_LiturgicalCoattails',
        rx_top=rx_waist - 0.001, ry_top=ry_waist + 0.002, yc_top=yc_waist, z_top=1.056,
    )
    bind_single_bone(coattails, 'J_Bip_C_Hips')
    assign_uv_mapped(coattails, CLOTH_UV['coat'], mode='cyl', axis='Z')
    cloth_objs.append(coattails)

    # Sleek tailored champagne-ivory waist seam sash bridging bodice & coattails smoothly (zero gap!)
    waist_band = build_ring_strap(
        'Lyra_WaistSeamBand', (0.0, yc_waist, 1.050),
        rx=rx_waist + 0.002, ry=ry_waist + 0.004, height=0.026, thickness=0.005, segs=24,
    )
    transfer_skin_weights(waist_band, skin_ref)
    assign_uv_mapped(waist_band, (0.06, 0.10, 0.44, 0.32), mode='cyl', axis='Z')
    cloth_objs.append(waist_band)

    # Dark Warden Leather Gloves on both hands (|x| = 0.522..0.640 -> leaves clean exposed left wrist for Vein Frost!)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        glove = clone_bisected_skin(
            skin_ref, f'Lyra_Glove_{tag}',
            planes=[
                {'co': (sgn * 0.522, 0, 0), 'no': (sgn, 0, 0), 'clear_inner': True},
            ],
            pre_keep=lambda c, s=sgn: (s * c.x > 0.495) and (1.28 < c.z < 1.44),
        )
        inflate_along_normals(glove, lambda co, n: 0.0028)
        transfer_skin_weights(glove, skin_ref)
        assign_uv_mapped(glove, CLOTH_UV['gloves'], mode='cyl', axis='X')
        smooth_shade(glove)
        cloth_objs.append(glove)

    # =========================================================================
    # 4. LITURGICAL HALF-VEIL + OXBLOOD HEADBAND + INTERLACED BACK BRAID
    # =========================================================================
    veil_obj, band_obj = build_liturgical_half_veil('Lyra_HalfVeil', 'Lyra_VeilHeadband')
    bind_single_bone(veil_obj, 'J_Bip_C_Head')
    # Parametric UV already baked directly onto `veil_obj` loops!
    cloth_objs.append(veil_obj)

    bind_single_bone(band_obj, 'J_Bip_C_Head')
    assign_uv_mapped(band_obj, (0.56, 0.10, 0.94, 0.40), mode='planar_front')  # solid deep oxblood band
    cloth_objs.append(band_obj)

    braid_obj, tie_obj = build_back_braid('Lyra_BackBraid', 'Lyra_BraidTie')
    bind_single_bone(braid_obj, 'J_Bip_C_UpperChest')
    assign_uv_mapped(braid_obj, HAIR_BRAID_UV, mode='cyl', axis='Z')
    hair_objs.append(braid_obj)

    bind_single_bone(tie_obj, 'J_Bip_C_UpperChest')
    assign_uv_mapped(tie_obj, (0.56, 0.10, 0.94, 0.40), mode='box')
    cloth_objs.append(tie_obj)

    # =========================================================================
    # 5. CROZIER OF THE SALT BELL (1.83m, DEAD VERTICAL!) + LCP-02 GAUGE + CRYSTAL
    # =========================================================================
    c_metals, c_crystals = build_crozier_of_salt_bell(b_rhand)
    for mobj, ukey in c_metals:
        bind_single_bone(mobj, 'J_Bip_R_Hand')
        assign_uv_mapped(mobj, METAL_UV[ukey], mode='planar_front' if ukey == 'dial' else 'box')
        metal_objs.append(mobj)
    for cobj in c_crystals:
        bind_single_bone(cobj, 'J_Bip_R_Hand')
        assign_uv_mapped(cobj, CRYSTAL_UV, mode='cyl', axis='Z')
        crystal_objs.append(cobj)

    # =========================================================================
    # 6. JOIN & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_cloth   = join_parts(cloth_objs,   'Lyra_Part_Body_Cloth',    mat_cloth,   armature)
    final_metal   = join_parts(metal_objs,   'Lyra_Part_Acc_Metal',     mat_metal,   armature)
    final_crystal = join_parts(crystal_objs, 'Lyra_Part_Crystal_Prism', mat_crystal, armature)
    final_hair    = join_parts(hair_objs,    'Lyra_Part_Hair',          mat_hair,    armature)
    export_skinned_parts_glb(armature, [final_cloth, final_metal, final_crystal, final_hair], OUT_GLB)


if __name__ == '__main__':
    main()
