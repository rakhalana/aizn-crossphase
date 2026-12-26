#!/usr/bin/env python3
"""
Blender 5.3+ Headless Hard-Surface Sculptor for Enemy #2: Axiom Rail-Hound (`enemy_rail_hound.glb`)
(Aizn Zero: Crossphase - Stage 1 Mechanical Quadruped Construct, target <= 3,200 tris, cap 4,500).

Builds a sleek, predatory, beveled hard-surface Axiom Directorate quadruped hunter matching
`docs/08-overhaul/recipes/stage1-enemies.md`:
  - Coordinated in Blender space (`-Y = FRONT (+Z in glTF)`, `+Z = UP (+Y in glTF)`, `-X = Left`, `+X = Right`)
  - 16-bone quadruped rig (`Root`, `SpineFront`, `Head`, `SpineRear`, 4 x 3-segment digitigrade hydraulic legs)
  - Sleek chamfered porcelain carapace (`#E9E7DF`), matte graphite armored chassis (`#262A2E`),
    brushed steel actuators & twin dorsal rail coils (`#4D5A66`), and recessed crimson optical camera (`#C8402D`)
  - LCP-03 Choir Standing Fracture: 5 razor-faceted pale frozen lavender-glass shards (`#CFC6F0`) splitting
    out of the right jaw/optic cheek and dorsal coil spine!

Exports `assets-raw/models/generated/enemy_rail_hound_parts.glb` for final WebP texture packing,
`_SMOOTH_NORMAL` / `COLOR_0` baking, and 16-bone multi-channel animation injection by `scripts/build-rail-hound.py`.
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
    assign_uv_mapped,
    join_parts,
    export_skinned_parts_glb,
)

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT_GLB = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated', 'enemy_rail_hound_parts.glb')

# 16-bone quadruped hierarchy in glTF space (x, y_up, z_front); converted to Blender (x, -z_front, y_up)
BONE_SPECS_GLTF = [
    ('Root',        None, ( 0.000,  0.540,  0.000)),  # 0
    ('SpineFront',  0,    ( 0.000,  0.055,  0.260)),  # 1
    ('Head',        1,    ( 0.000,  0.085,  0.265)),  # 2
    ('SpineRear',   0,    ( 0.000, -0.015, -0.275)),  # 3
    ('LegFL_Upper', 1,    (-0.175, -0.045,  0.055)),  # 4
    ('LegFL_Lower', 4,    ( 0.000, -0.275, -0.075)),  # 5
    ('LegFL_Foot',  5,    ( 0.000, -0.260,  0.095)),  # 6
    ('LegFR_Upper', 1,    ( 0.175, -0.045,  0.055)),  # 7
    ('LegFR_Lower', 7,    ( 0.000, -0.275, -0.075)),  # 8
    ('LegFR_Foot',  8,    ( 0.000, -0.260,  0.095)),  # 9
    ('LegRL_Upper', 3,    (-0.165, -0.030, -0.045)),  # 10
    ('LegRL_Lower', 10,   ( 0.000, -0.255, -0.095)),  # 11
    ('LegRL_Foot',  11,   ( 0.000, -0.240,  0.100)),  # 12
    ('LegRR_Upper', 3,    ( 0.165, -0.030, -0.045)),  # 13
    ('LegRR_Lower', 13,   ( 0.000, -0.255, -0.095)),  # 14
    ('LegRR_Foot',  14,   ( 0.000, -0.240,  0.100)),  # 15
]

# Semantic UV quadrants on Rail-Hound's 1024x1024 atlas (glTF V-down rects)
UV_QUAD = {
    'graphite':  (0.03, 0.03, 0.47, 0.47),  # Matte dark armor chassis (#262A2E) + seam panel lines
    'steel':     (0.53, 0.03, 0.97, 0.47),  # Brushed machined steel hinges, pistons, dorsal rails (#4D5A66)
    'porcelain': (0.03, 0.53, 0.47, 0.97),  # Cracked Axiom porcelain armor carapace (#E9E7DF) + serial marks
    'optic':     (0.53, 0.53, 0.97, 0.97),  # Crimson sensor lens & copper-amber coil accents (#C8402D)
}
FRACTURE_UV = (0.08, 0.08, 0.92, 0.92)


def gltf_to_blender(v):
    return Vector((v[0], -v[2], v[1]))


def create_quadruped_armature():
    """Creates Blender armature with exact bone positions matching `BONE_SPECS_GLTF`."""
    arm_data = bpy.data.armatures.new('RailHoundArmature')
    arm_obj = bpy.data.objects.new('RailHoundArmature', arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    world_bl = []
    ebones = []
    for bi, (name, par, rel_gltf) in enumerate(BONE_SPECS_GLTF):
        rel_bl = gltf_to_blender(rel_gltf)
        wp = rel_bl + (world_bl[par] if par is not None else Vector((0, 0, 0)))
        world_bl.append(wp)
        eb = arm_data.edit_bones.new(name)
        eb.head = wp
        eb.tail = wp + Vector((0.0, 0.0, 0.08))
        if par is not None:
            eb.parent = ebones[par]
            eb.use_connect = False
        ebones.append(eb)

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj, {spec[0]: world_bl[i] for i, spec in enumerate(BONE_SPECS_GLTF)}


def make_tapered_prism(name, center, size_bot, size_top, height_z, rot_deg=(0, 0, 0), bevel_w=0.012, flat=False):
    """Creates a sleek beveled trapezoidal hard-surface armor block (zero raw cubes!)."""
    bm = bmesh.new()
    bx, by = size_bot[0] * 0.5, size_bot[1] * 0.5
    tx, ty = size_top[0] * 0.5, size_top[1] * 0.5
    hz = height_z * 0.5
    v_bot = [
        bm.verts.new((-bx, -by, -hz)), bm.verts.new((bx, -by, -hz)),
        bm.verts.new(( bx,  by, -hz)), bm.verts.new((-bx,  by, -hz)),
    ]
    v_top = [
        bm.verts.new((-tx, -ty,  hz)), bm.verts.new((tx, -ty,  hz)),
        bm.verts.new(( tx,  ty,  hz)), bm.verts.new((-tx,  ty,  hz)),
    ]
    bm.faces.new(list(reversed(v_bot)))
    bm.faces.new(v_top)
    for i in range(4):
        inext = (i + 1) % 4
        bm.faces.new((v_bot[i], v_bot[inext], v_top[inext], v_top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel_w, segments=1, affect='EDGES', clamp_overlap=True)
    xf = Matrix.Translation(center) @ Euler([math.radians(a) for a in rot_deg], 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=xf, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    if flat:
        for p in obj.data.polygons:
            p.use_smooth = False
    else:
        smooth_shade(obj)
    return obj


def make_cyl_part(name, p0, p1, r0, r1, segs=10):
    bm = bmesh.new()
    v0, v1 = Vector(p0), Vector(p1)
    dv = v1 - v0
    if dv.length < 1e-5:
        dv = Vector((0, 0, 0.01))
    q = Vector((0, 0, 1)).rotation_difference(dv.normalized())
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r0, radius2=r1, depth=dv.length,
        matrix=Matrix.Translation(0.5 * (v0 + v1)) @ q.to_matrix().to_4x4(),
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_fracture_shards(p_head, p_front):
    """LCP-03 Choir Standing Fracture: 5 razor-faceted frozen pale-lavender glass blades splitting jaw & dorsal rail!"""
    # Split into Head shards & SpineFront shards so each follows its exact bone cleanly!
    def build_group(nm, specs):
        bm = bmesh.new()
        for pos, (sx, sy, sz), rot_d in specs:
            xf = Matrix.Translation(pos) @ Euler([math.radians(a) for a in rot_d], 'XYZ').to_matrix().to_4x4()
            v_top = bm.verts.new(xf @ Vector((0, 0, sz)))
            v_bot = bm.verts.new(xf @ Vector((0, 0, -sz * 0.65)))
            ring = [
                bm.verts.new(xf @ Vector(( sx, 0.0,  sz * 0.14))),
                bm.verts.new(xf @ Vector((0.0,  sy,  sz * 0.04))),
                bm.verts.new(xf @ Vector((-sx * 0.85, 0.0, -sz * 0.08))),
                bm.verts.new(xf @ Vector((0.0, -sy,  sz * 0.04))),
            ]
            for i in range(4):
                inext = (i + 1) % 4
                bm.faces.new((ring[i], ring[inext], v_top))
                bm.faces.new((ring[inext], ring[i], v_bot))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        obj = bpy.data.objects.new(nm, me)
        bpy.context.collection.objects.link(obj)
        for p in obj.data.polygons:
            p.use_smooth = False
        return obj

    # Remember Blender: -Y = FRONT, +Z = UP, +X = Right!
    head_shards = build_group('Hound_Fracture_Head', [
        (p_head + Vector((0.095, -0.115, 0.045)), (0.022, 0.010, 0.135), ( 22,  32, -18)),
        (p_head + Vector((0.125, -0.140, -0.015)), (0.018, 0.008, 0.095), (-16,  48,  12)),
        (p_head + Vector((0.068, -0.175, 0.020)), (0.015, 0.007, 0.082), ( 38,  18, -28)),
    ])
    spine_shards = build_group('Hound_Fracture_Spine', [
        (p_front + Vector((-0.115, -0.015, 0.185)), (0.024, 0.011, 0.145), (-18, -28,  22)),
        (p_front + Vector((-0.150,  0.045, 0.145)), (0.018, 0.009, 0.105), (-26, -42, -14)),
    ])
    return head_shards, spine_shards


def main():
    clear_scene()
    armature, bp = create_quadruped_armature()

    mat_armor    = make_simple_mat('Body_Cloth_RailHoundArmor', (0.91, 0.90, 0.87, 1.0))
    mat_metal    = make_simple_mat('Acc_Metal_RailHoundFrame',  (0.30, 0.35, 0.40, 1.0))
    mat_fracture = make_simple_mat('Crystal_Fracture_Choir',    (0.81, 0.78, 0.94, 0.85))

    armor_objs = []
    metal_objs = []
    fracture_objs = []

    def add_armor(obj, bone, uv_key):
        bind_single_bone(obj, bone)
        assign_uv_mapped(obj, UV_QUAD[uv_key], mode='box')
        armor_objs.append(obj)

    def add_metal(obj, bone, uv_key):
        bind_single_bone(obj, bone)
        assign_uv_mapped(obj, UV_QUAD[uv_key], mode='box')
        metal_objs.append(obj)

    p_root  = bp['Root']
    p_front = bp['SpineFront']
    p_head  = bp['Head']
    p_rear  = bp['SpineRear']

    # =========================================================================
    # 1. SLEEK PREDATORY TORSO & CHASSIS (`Root`, `SpineFront`, `SpineRear`)
    # Remember Blender: -Y = FRONT, +Y = BACK, +Z = UP!
    # =========================================================================
    # Wasp-waisted matte-graphite structural spine core (`Root`)
    add_armor(make_tapered_prism('Hound_CoreAbdomen', p_root + Vector((0, 0.02, 0.01)), (0.21, 0.46), (0.25, 0.50), 0.165, bevel_w=0.016), 'Root', 'graphite')
    # Angled side porcelain rib plates along flank (`Root`)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        add_armor(make_tapered_prism(f'Hound_FlankPlate_{tag}', p_root + Vector((sgn * 0.138, -0.02, 0.03)), (0.048, 0.34), (0.036, 0.30), 0.125, rot_deg=(0, sgn * 16, 0), bevel_w=0.008), 'Root', 'porcelain')

    # Broad predatory porcelain chest carapace & angled belly keel (`SpineFront`)
    add_armor(make_tapered_prism('Hound_ChestCarapace', p_front + Vector((0, -0.01, 0.068)), (0.33, 0.34), (0.26, 0.28), 0.135, rot_deg=(-8, 0, 0), bevel_w=0.018), 'SpineFront', 'porcelain')
    add_armor(make_tapered_prism('Hound_ChestKeel', p_front + Vector((0, -0.055, -0.055)), (0.20, 0.24), (0.27, 0.30), 0.115, rot_deg=(-18, 0, 0), bevel_w=0.014), 'SpineFront', 'graphite')
    # Side intake vents on shoulder armor (`SpineFront`)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        add_metal(make_tapered_prism(f'Hound_ShoulderIntake_{tag}', p_front + Vector((sgn * 0.162, -0.04, 0.052)), (0.045, 0.16), (0.035, 0.13), 0.072, rot_deg=(-6, sgn * 12, 0), bevel_w=0.006), 'SpineFront', 'steel')

    # Sloped muscular hindquarters carapace & rear stabilizer whips (`SpineRear`)
    add_armor(make_tapered_prism('Hound_RearCarapace', p_rear + Vector((0, 0.015, 0.048)), (0.28, 0.30), (0.22, 0.25), 0.145, rot_deg=(12, 0, 0), bevel_w=0.016), 'SpineRear', 'porcelain')
    add_armor(make_tapered_prism('Hound_RearPelvis', p_rear + Vector((0, 0.020, -0.045)), (0.22, 0.24), (0.25, 0.26), 0.088, bevel_w=0.010), 'SpineRear', 'graphite')
    add_metal(make_cyl_part('Hound_RearCapacitor', p_rear + Vector((-0.145, 0.085, 0.015)), p_rear + Vector((0.145, 0.085, 0.015)), 0.040, 0.040, segs=8), 'SpineRear', 'steel')
    # Swept mechanical tail blade + twin rear sensor whips!
    add_metal(make_tapered_prism('Hound_TailFin', p_rear + Vector((0, 0.22, 0.065)), (0.026, 0.26), (0.012, 0.20), 0.042, rot_deg=(28, 0, 0), bevel_w=0.005), 'SpineRear', 'steel')
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        add_metal(make_cyl_part(f'Hound_Whip_{tag}', p_rear + Vector((sgn * 0.095, 0.125, 0.095)), p_rear + Vector((sgn * 0.125, 0.335, 0.255)), 0.010, 0.0035, segs=6), 'SpineRear', 'steel')

    # =========================================================================
    # 2. TWIN DORSAL COIL-RAIL SPINE & FLANK HYDRAULIC CONDUITS (`Root`, `Acc_Metal`)
    # =========================================================================
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        # Long beveled electromagnetic rail bars spanning chest to rear!
        add_metal(make_tapered_prism(f'Hound_DorsalRail_{tag}', p_root + Vector((sgn * 0.072, -0.02, 0.168)), (0.038, 0.72), (0.028, 0.68), 0.048, bevel_w=0.006), 'Root', 'steel')
        # Braided side power cables routed cleanly underneath porcelain flank plates
        add_metal(make_cyl_part(f'Hound_CableTop_{tag}', p_front + Vector((sgn * 0.122, -0.01, -0.078)), p_rear + Vector((sgn * 0.118, 0.02, -0.044)), 0.013, 0.013, segs=6), 'Root', 'graphite')
        add_metal(make_cyl_part(f'Hound_CableBot_{tag}', p_front + Vector((sgn * 0.106, -0.01, -0.102)), p_rear + Vector((sgn * 0.104, 0.02, -0.068)), 0.010, 0.010, segs=6), 'Root', 'steel')
    # Angled steel stanchion pylons bolting dorsal rails solidly onto abdomen & hindquarters
    add_metal(make_tapered_prism('Hound_RailPylon_Mid',  p_root + Vector((0.0, 0.040, 0.124)), (0.148, 0.092), (0.168, 0.072), 0.118, rot_deg=(10, 0, 0), bevel_w=0.0, flat=True), 'Root', 'graphite')
    add_metal(make_tapered_prism('Hound_RailPylon_Rear', p_root + Vector((0.0, 0.245, 0.130)), (0.148, 0.088), (0.168, 0.068), 0.110, rot_deg=(14, 0, 0), bevel_w=0.0, flat=True), 'Root', 'steel')
    # 6 cross-coil induction bridges + copper-red energy cores between dorsal rails!
    for k, ly in enumerate([-0.30, -0.18, -0.06, 0.06, 0.18, 0.30]):
        add_metal(make_cyl_part(f'Hound_Coil_{k}', p_root + Vector((-0.095, ly, 0.168)), p_root + Vector((0.095, ly, 0.168)), 0.018, 0.018, segs=6), 'Root', 'graphite')
        add_metal(make_tapered_prism(f'Hound_CoilFin_{k}', p_root + Vector((0.0, ly, 0.198)), (0.125, 0.024), (0.105, 0.016), 0.020, bevel_w=0.0, flat=True), 'Root', 'optic' if k in (1, 3) else 'steel')

    # =========================================================================
    # 3. PREDATORY ANGULAR CYBER-HOUND HEAD, JAW, EARS, & CRIMSON OPTIC (`Head`)
    # =========================================================================
    # Armored articulated mechanical neck cylinder (`SpineFront`)
    add_metal(make_cyl_part('Hound_NeckCore', p_front + Vector((0, -0.12, 0.045)), p_head + Vector((0, 0.03, -0.01)), 0.068, 0.058, segs=8), 'SpineFront', 'graphite')
    add_metal(make_cyl_part('Hound_NeckPiston', p_front + Vector((0, -0.11, -0.015)), p_head + Vector((0, 0.01, -0.055)), 0.022, 0.018, segs=6), 'SpineFront', 'steel')

    # Swept angular wedge-shaped porcelain skull cowl (`Head`)
    add_armor(make_tapered_prism('Hound_SkullCowl', p_head + Vector((0, -0.085, 0.028)), (0.215, 0.285), (0.135, 0.235), 0.125, rot_deg=(-12, 0, 0), bevel_w=0.014), 'Head', 'porcelain')
    # Dark graphite brow visor ridge sweeping over optical eye!
    add_armor(make_tapered_prism('Hound_BrowCrest', p_head + Vector((0, -0.075, 0.082)), (0.155, 0.220), (0.105, 0.180), 0.044, rot_deg=(-16, 0, 0), bevel_w=0.007), 'Head', 'graphite')
    # Snarling twin armored mechanical mandibles & lower jaw plate (`Head`)
    add_metal(make_tapered_prism('Hound_LowerJaw', p_head + Vector((0, -0.125, -0.058)), (0.120, 0.220), (0.145, 0.240), 0.048, rot_deg=(-6, 0, 0), bevel_w=0.006), 'Head', 'graphite')
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        # Sharp predatory steel pincer fangs extending forward from cheek jaw
        add_metal(make_tapered_prism(f'Hound_Fang_{tag}', p_head + Vector((sgn * 0.064, -0.165, -0.038)), (0.032, 0.185), (0.018, 0.145), 0.038, rot_deg=(-10, 0, sgn * 8), bevel_w=0.004), 'Head', 'steel')
        # Swept-back predatory radar ear blades!
        add_metal(make_tapered_prism(f'Hound_EarBlade_{tag}', p_head + Vector((sgn * 0.102, 0.025, 0.108)), (0.028, 0.105), (0.012, 0.065), 0.145, rot_deg=(30, sgn * 16, 0), bevel_w=0.004), 'Head', 'steel')

    # Recessed circular optical camera bezel + gleaming crimson sensor lens (`#C8402D`, facing `-Y` front!)
    add_metal(make_cyl_part('Hound_OpticBezel', p_head + Vector((0, -0.185, 0.015)), p_head + Vector((0, -0.232, 0.012)), 0.054, 0.048, segs=12), 'Head', 'graphite')
    add_metal(make_cyl_part('Hound_OpticLens',  p_head + Vector((0, -0.222, 0.012)), p_head + Vector((0, -0.248, 0.010)), 0.038, 0.030, segs=12), 'Head', 'optic')

    # =========================================================================
    # 4. 4 DIGITIGRADE HYDRAULIC LEGS WITH SERVO DRUMS, PISTONS, & 3-CLAW PAWS
    # =========================================================================
    legs = [
        ('FL', 'LegFL_Upper', 'LegFL_Lower', 'LegFL_Foot', -1.0),
        ('FR', 'LegFR_Upper', 'LegFR_Lower', 'LegFR_Foot',  1.0),
        ('RL', 'LegRL_Upper', 'LegRL_Lower', 'LegRL_Foot', -1.0),
        ('RR', 'LegRR_Upper', 'LegRR_Lower', 'LegRR_Foot',  1.0),
    ]
    for tag, bu, bl, bf, sgn in legs:
        pu, pl, pf = bp[bu], bp[bl], bp[bf]
        # Shoulder/hip servo actuator drum
        add_metal(make_cyl_part(f'Hound_ServoU_{tag}', pu + Vector((-0.052, 0, 0)), pu + Vector((0.052, 0, 0)), 0.052, 0.052, segs=10), bu, 'steel')
        # Sculpted tapered porcelain upper leg armor guard + parallel front/rear hydraulic pistons!
        mid_u = 0.5 * (pu + pl)
        du = pl - pu
        pitch_u = math.degrees(math.atan2(du.y, -du.z))
        add_armor(make_tapered_prism(f'Hound_UpperArmor_{tag}', mid_u + Vector((sgn * 0.012, 0, 0)), (0.072, 0.095), (0.092, 0.125), du.length * 0.88, rot_deg=(pitch_u, 0, 0), bevel_w=0.008), bu, 'porcelain')
        add_metal(make_cyl_part(f'Hound_PistonF_{tag}', pu + Vector((0, -0.052, 0)), pl + Vector((0, -0.044, 0)), 0.018, 0.013, segs=6), bu, 'steel')
        add_metal(make_cyl_part(f'Hound_PistonB_{tag}', pu + Vector((0,  0.052, 0)), pl + Vector((0,  0.044, 0)), 0.015, 0.011, segs=6), bu, 'graphite')

        # Knee/hock hinge drum + sleek reverse-jointed lower shin strut + rear hydraulic rod!
        add_metal(make_cyl_part(f'Hound_ServoL_{tag}', pl + Vector((-0.044, 0, 0)), pl + Vector((0.044, 0, 0)), 0.040, 0.040, segs=10), bl, 'steel')
        add_metal(make_cyl_part(f'Hound_ShinStrut_{tag}', pl, pf + Vector((0, 0, 0.036)), 0.030, 0.022, segs=8), bl, 'steel')
        add_metal(make_cyl_part(f'Hound_ShinPiston_{tag}', pl + Vector((0, 0.036, -0.02)), pf + Vector((0, 0.028, 0.052)), 0.013, 0.010, segs=6), bl, 'graphite')
        # Sleek graphite shin guard fairing facing forward (`-Y`)
        mid_l = 0.5 * (pl + pf + Vector((0, 0, 0.036)))
        dl = (pf + Vector((0, 0, 0.036))) - pl
        pitch_l = math.degrees(math.atan2(dl.y, -dl.z))
        add_armor(make_tapered_prism(f'Hound_ShinGuard_{tag}', mid_l + Vector((0, -0.022, 0)), (0.044, 0.036), (0.062, 0.052), dl.length * 0.72, rot_deg=(pitch_l, 0, 0), bevel_w=0.005), bl, 'graphite')

        # Grounded armored mechanical paw + 3 splayed machined steel talon claws (`z = 0.000` grounded!)
        add_armor(make_tapered_prism(f'Hound_PawPad_{tag}', Vector((pf.x, pf.y - 0.022, 0.028)), (0.108, 0.135), (0.088, 0.105), 0.054, bevel_w=0.007), bf, 'graphite')
        for ci, (cx, yaw_d) in enumerate([(-0.036, -12.0), (0.0, 0.0), (0.036, 12.0)]):
            add_metal(make_tapered_prism(f'Hound_Claw_{tag}_{ci}', Vector((pf.x + cx, pf.y - 0.102, 0.018)), (0.020, 0.072), (0.012, 0.048), 0.030, rot_deg=(-14, 0, yaw_d), bevel_w=0.0, flat=True), bf, 'steel')

    # =========================================================================
    # 5. LCP-03 CHOIR STANDING FRACTURE SHARDS (`Crystal_Fracture_Choir`)
    # =========================================================================
    h_shards, s_shards = build_fracture_shards(p_head, p_front)
    bind_single_bone(h_shards, 'Head')
    assign_uv_mapped(h_shards, FRACTURE_UV, mode='cyl', axis='Z')
    fracture_objs.append(h_shards)

    bind_single_bone(s_shards, 'SpineFront')
    assign_uv_mapped(s_shards, FRACTURE_UV, mode='cyl', axis='Z')
    fracture_objs.append(s_shards)

    # =========================================================================
    # 6. JOIN & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_armor    = join_parts(armor_objs,    'RailHound_Part_Body_Cloth',       mat_armor,    armature)
    final_metal    = join_parts(metal_objs,    'RailHound_Part_Acc_Metal',        mat_metal,    armature)
    final_fracture = join_parts(fracture_objs, 'RailHound_Part_Crystal_Fracture', mat_fracture, armature)
    export_skinned_parts_glb(armature, [final_armor, final_metal, final_fracture], OUT_GLB)


if __name__ == '__main__':
    main()
