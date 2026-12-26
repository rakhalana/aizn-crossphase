#!/usr/bin/env python3
"""
Blender 5.3+ Headless 3D Costume, Weapon, & Prop Sculptor for Sera Kuroda (Aizn Zero: Crossphase).

Imports the CC0 VRoid base `Sendagaya_Shibu.vrm` to extract exact anatomical surfaces
and armature bone weights, welds internal VRoid skin seams, and sculpts Sera's canon
3-layer tactical outfit + accessories with razor-clean bisected garment hems:
  - Base layer: Dark graphite compression turtleneck bodysuit with clean diagonal side-hip cutouts
  - Outer layer: Cropped porcelain tactical runner jacket + contoured funnel collar + pushed-up cuffs
                 + conformal shoulder & chest harness straps (zero floating boxes)
  - Mid layer: Smooth fitted tactical cargo shorts + compression under-shorts + waist belt
               + diagonal hip loops + hip pouch + conformal right-thigh strap & holster + neural limiter
  - Footwear: Separated chunky gyro-tread combat boots with lace tongue & double ankle straps
  - Surface wear: Razor-clean white gauze bandage on right knee + fingerless tactical gloves
  - LCP-02 motif: Weathered iron parish bell + crimson cord ONLY on left boot
  - Optical Half-Visor: Sleek close-fitting curved lens across eyes & nose bridge (zero outline)
  - Weapons: Sculpted Twin Inertia Tonfa-Blades aligned cleanly along forearms & fists
  - Hair accents: 2 sculpted lively ahoge strands + subtle inner-nape teal underdye locks + teal temple hairpin

Outputs `assets-raw/models/generated/sera_blender_parts.glb` (skinned to the exact VRM armature)
for assembly into the final VRM 0.x file by `scripts/build-hero-vrm.py`.
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BASE_VRM = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'cc0-bases', 'Sendagaya_Shibu.vrm')
OUT_DIR = os.path.join(ROOT_DIR, 'assets-raw', 'models', 'generated')
OUT_GLB = os.path.join(OUT_DIR, 'sera_blender_parts.glb')

# UV rects (u0, v0, u1, v1) in glTF top-left V convention -> Blender bottom-left V = 1.0 - v_gltf
CLOTH_UV = {
    'jacket':   (0.03, 0.03, 0.47, 0.47),  # Porcelain cropped jacket, funnel collar, & ribbed cuffs
    'bodysuit': (0.53, 0.03, 0.97, 0.47),  # Graphite compression turtleneck
    'shorts':   (0.03, 0.53, 0.47, 0.72),  # Dark tactical cargo shorts
    'boots':    (0.03, 0.78, 0.47, 0.97),  # Chunky combat boots & treads
    'gloves':   (0.53, 0.53, 0.72, 0.72),  # Matte dark fingerless gloves & liner
    'bandage':  (0.78, 0.53, 0.97, 0.72),  # Right-knee white gauze wrap
    'webbing':  (0.53, 0.78, 0.97, 0.97),  # Harness straps, belt, & pouches
}

METAL_UV = {
    'gunmetal':  (0.04, 0.04, 0.46, 0.46),
    'bronze':    (0.54, 0.04, 0.96, 0.46),
    'porcelain': (0.04, 0.54, 0.46, 0.96),
    'teal':      (0.54, 0.54, 0.96, 0.72),
    'crimson':   (0.54, 0.78, 0.96, 0.96),
}

# Hair atlas layout in build-hero-vrm.py (2x2 grid):
#   Slot 2 (bottom-left:  u=0.04..0.46, v_gltf=0.54..0.96) = muted teal inner nape tile (#27B0A2)
#   Slot 3 (bottom-right: u=0.56..0.94, v_gltf=0.56..0.94) = solid obsidian-charcoal hair swatch (#12161E)
HAIR_DARK_UV = (0.56, 0.56, 0.94, 0.94)
HAIR_TEAL_UV = (0.04, 0.54, 0.46, 0.96)
VISOR_UV = (0.05, 0.05, 0.95, 0.95)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def make_simple_mat(name, rgba):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get('Principled BSDF') if mat.node_tree else None
    if bsdf:
        bsdf.inputs['Base Color'].default_value = rgba
        bsdf.inputs['Roughness'].default_value = 0.75
    return mat


def assign_uv_box_or_cyl(obj, uv_rect, mode='cyl', axis='Z'):
    """Assign clean non-overlapping UVs mapped into glTF uv_rect (converted to Blender V-up)."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv_layer = me.uv_layers.active.data

    u0, v0_g, u1, v1_g = uv_rect
    # glTF v = 1 - blender_v  => blender_v spans [1 - v1_g, 1 - v0_g]
    bv0 = 1.0 - v1_g
    bv1 = 1.0 - v0_g

    verts = me.vertices
    if not verts:
        return
    xs = [v.co.x for v in verts]
    ys = [v.co.y for v in verts]
    zs = [v.co.z for v in verts]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    cz = 0.5 * (min(zs) + max(zs))
    sx = max(max(xs) - min(xs), 1e-4)
    sy = max(max(ys) - min(ys), 1e-4)
    sz = max(max(zs) - min(zs), 1e-4)

    for poly in me.polygons:
        for li in poly.loop_indices:
            co = verts[me.loops[li].vertex_index].co
            if mode == 'cyl':
                if axis == 'Z':
                    ang = math.atan2(co.x - cx, co.y - cy)
                    tu = (ang + math.pi) / (2.0 * math.pi)
                    tv = (co.z - min(zs)) / sz
                else:
                    ang = math.atan2(co.z - cz, co.y - cy)
                    tu = (ang + math.pi) / (2.0 * math.pi)
                    tv = (co.x - min(xs)) / sx
            elif mode == 'planar_front':
                tu = (co.x - min(xs)) / sx
                tv = (co.z - min(zs)) / sz
            elif mode == 'vertical_grad':
                # Bottom tips = tv=0 (v_gltf=v1_g bottom of tile), top root = tv=1 (v_gltf=v0_g top)
                tu = (co.x - min(xs)) / sx
                tv = (co.z - min(zs)) / sz
            else:  # 'box'
                n = poly.normal
                ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                if az >= ax and az >= ay:
                    tu = (co.x - min(xs)) / sx
                    tv = (co.y - min(ys)) / sy
                elif ay >= ax:
                    tu = (co.x - min(xs)) / sx
                    tv = (co.z - min(zs)) / sz
                else:
                    tu = (co.y - min(ys)) / sy
                    tv = (co.z - min(zs)) / sz
            tu = min(1.0, max(0.0, tu))
            tv = min(1.0, max(0.0, tv))
            uv_layer[li].uv = (u0 + tu * (u1 - u0), bv0 + tv * (bv1 - bv0))


def smooth_shade(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_all_modifiers(obj):
    set_active(obj)
    for mod in list(obj.modifiers):
        if mod.type == 'ARMATURE':
            continue
        bpy.ops.object.modifier_apply(modifier=mod.name)


def bind_single_bone(obj, armature, bone_name):
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')


def transfer_skin_weights(
    obj,
    source_mesh_obj,
    remove_skirt_bones=True,
    remove_hair_bones=True,
    remove_bust_bones=True,
):
    """
    Transfers smooth multi-bone vertex weights from source_mesh_obj onto sculpted garment.
    Remaps soft `J_Sec_*_Bust*` weights onto `J_Bip_C_UpperChest` so structured jackets,
    harnesses, and compression bodysuits never jiggle like soft jelly.
    """
    obj.vertex_groups.clear()
    for g in source_mesh_obj.vertex_groups:
        obj.vertex_groups.new(name=g.name)
    set_active(obj)
    dt = obj.modifiers.new(name='TransferWeights', type='DATA_TRANSFER')
    dt.object = source_mesh_obj
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    bpy.ops.object.modifier_apply(modifier=dt.name)

    if remove_bust_bones:
        upper_chest = obj.vertex_groups.get('J_Bip_C_UpperChest') or obj.vertex_groups.new(name='J_Bip_C_UpperChest')
        bust_groups = [g for g in list(obj.vertex_groups) if 'Bust' in g.name]
        if bust_groups:
            bust_indices = {g.index for g in bust_groups}
            for v in obj.data.vertices:
                extra = sum(ge.weight for ge in v.groups if ge.group in bust_indices)
                if extra > 1e-6:
                    upper_chest.add([v.index], extra, 'ADD')
            for g in bust_groups:
                obj.vertex_groups.remove(g)

    for g in list(obj.vertex_groups):
        if remove_skirt_bones and 'Skirt' in g.name:
            obj.vertex_groups.remove(g)
        elif remove_hair_bones and 'Hair' in g.name:
            obj.vertex_groups.remove(g)

    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def decimate_clean(obj, ratio=0.80):
    """Gentle collapse decimation preserving clean silhouette boundaries."""
    if ratio >= 0.99:
        return
    set_active(obj)
    mod = obj.modifiers.new(name='Decimate', type='DECIMATE')
    mod.decimate_type = 'COLLAPSE'
    mod.ratio = ratio
    mod.use_collapse_triangulate = False
    bpy.ops.object.modifier_apply(modifier=mod.name)


def clone_bisected_skin(skin_source, name, planes, pre_keep=None, post_keep=None, outward_center_xy=None):
    """
    Duplicates watertight welded skin_source and slices razor-straight garment edges
    using `bmesh.ops.bisect_plane` (ZERO sawtooth triangle edges!).
    Preserves outward skin normals (never flips open cylinders inward!).
    """
    me_copy = skin_source.data.copy()
    obj = bpy.data.objects.new(name, me_copy)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()

    if pre_keep is not None:
        to_del = [f for f in bm.faces if not pre_keep(f.calc_center_median())]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context='FACES')
        loose_v = [v for v in bm.verts if not v.link_faces]
        if loose_v:
            bmesh.ops.delete(bm, geom=loose_v, context='VERTS')

    for pl in planes:
        bm.verts.ensure_lookup_table()
        bm.edges.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        rfn = pl.get('region_fn')
        if rfn is not None:
            sel_faces = [f for f in bm.faces if rfn(f.calc_center_median())]
            sel_edges = list({e for f in sel_faces for e in f.edges})
            sel_verts = list({v for f in sel_faces for v in f.verts})
            geom = sel_verts + sel_edges + sel_faces
        else:
            geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
        if not geom:
            continue
        bmesh.ops.bisect_plane(
            bm,
            geom=geom,
            dist=0.00015,
            plane_co=Vector(pl['co']),
            plane_no=Vector(pl['no']).normalized(),
            clear_inner=pl.get('clear_inner', False),
            clear_outer=pl.get('clear_outer', False),
        )

    if post_keep is not None:
        bm.faces.ensure_lookup_table()
        to_del = [f for f in bm.faces if not post_keep(f.calc_center_median())]
        if to_del:
            bmesh.ops.delete(bm, geom=to_del, context='FACES')

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008)
    loose_v = [v for v in bm.verts if not v.link_faces]
    if loose_v:
        bmesh.ops.delete(bm, geom=loose_v, context='VERTS')

    # Verify outward radial winding on open bands/cylinders so inflate_along_normals NEVER pushes inward!
    bm.normal_update()
    if outward_center_xy is not None and len(bm.faces) > 0:
        cx, cy = outward_center_xy
        out_votes = 0
        for f in bm.faces:
            c = f.calc_center_median()
            rad = Vector((c.x - cx, c.y - cy, 0.0))
            if rad.length > 1e-4 and f.normal.dot(rad) >= 0:
                out_votes += 1
            else:
                out_votes -= 1
        if out_votes < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.normal_update()

    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj


def inflate_along_normals(obj, offset_fn):
    """Displaces vertices outward along smooth vertex normals using offset_fn(co, normal)."""
    obj.data.update()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    offsets = [v.normal * offset_fn(v.co, v.normal) for v in bm.verts]
    for v, off in zip(bm.verts, offsets):
        v.co += off
    bm.normal_update()
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def add_boundary_rim(obj, inset_depth=0.0055):
    """
    Extrudes ONLY true open boundary edges slightly inward along negative vertex normals
    for crisp tailored cloth hems/lapels/cuffs without flipping face winding on open bands!
    """
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.edges.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    bm.normal_update()
    boundary_edges = [e for e in bm.edges if e.is_boundary]
    if boundary_edges:
        v_norms = {v: v.normal.copy() for v in bm.verts}
        res = bmesh.ops.extrude_edge_only(bm, edges=boundary_edges)
        new_verts = [g for g in res['geom'] if isinstance(g, bmesh.types.BMVert)]
        for v in new_verts:
            orig_n = Vector((0, 0, 0))
            for e in v.link_edges:
                ov = e.other_vert(v)
                if ov in v_norms:
                    orig_n += v_norms[ov]
            if orig_n.length > 1e-5:
                v.co -= orig_n.normalized() * inset_depth
        bm.normal_update()
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def add_beveled_box(name, center, size, rot_deg=(0, 0, 0), bevel_w=0.003, bevel_seg=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel_w > 0:
        bmesh.ops.bevel(
            bm, geom=list(bm.edges), offset=bevel_w, segments=bevel_seg,
            affect='EDGES', clamp_overlap=True, profile=0.5,
        )
    rot_m = Euler([math.radians(a) for a in rot_deg], 'XYZ').to_matrix().to_4x4()
    mat = Matrix.Translation(Vector(center)) @ rot_m
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_ring_strap(name, center, rx, ry, height, thickness, segs=24, tilt_x=0.0, z_wave=0.0):
    """Builds a smooth contoured strap ring (waist belt, boot straps, bell cord)."""
    bm = bmesh.new()
    rings = []
    for dr, dz in [
        (-thickness * 0.5, -height * 0.5),
        (thickness * 0.5, -height * 0.5),
        (thickness * 0.5, height * 0.5),
        (-thickness * 0.5, height * 0.5),
    ]:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            x = (rx + dr) * math.cos(a)
            y = (ry + dr) * math.sin(a)
            z = dz + z_wave * math.sin(a)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for s in range(segs):
        sn = (s + 1) % segs
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((rings[k][s], rings[k][sn], rings[kn][sn], rings[kn][s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rot_m = Euler((math.radians(tilt_x), 0, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(center)) @ rot_m, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_curved_chest_strap(name, z_center, y_front, half_width, bow_depth, height=0.017, thick=0.007, segs=10):
    """Builds a sleek horizontally-curved chest harness strap hugging Sera's torso front."""
    bm = bmesh.new()
    rings = []
    for i in range(segs + 1):
        t = (i / segs) * 2.0 - 1.0  # -1 .. +1
        x = t * half_width
        y = y_front - bow_depth * (t * t)
        # Normal roughly +Y tilted outward at edges
        ny = 1.0
        nx = 0.35 * t
        nlen = math.hypot(nx, ny)
        nx /= nlen
        ny /= nlen
        p0 = Vector((x - nx * thick * 0.5, y - ny * thick * 0.5, z_center - height * 0.5))
        p1 = Vector((x + nx * thick * 0.5, y + ny * thick * 0.5, z_center - height * 0.5))
        p2 = Vector((x + nx * thick * 0.5, y + ny * thick * 0.5, z_center + height * 0.5))
        p3 = Vector((x - nx * thick * 0.5, y - ny * thick * 0.5, z_center + height * 0.5))
        rings.append([bm.verts.new(p0), bm.verts.new(p1), bm.verts.new(p2), bm.verts.new(p3)])
    for i in range(segs):
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][kn], rings[i][kn]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_funnel_collar(name):
    """
    Sera's signature sleek porcelain standing funnel collar framing her neck cleanly,
    flaring gracefully outward into crisp front V-lapels matching sera-turnaround-ref.jpg!
    """
    bm = bmesh.new()
    # Neck center is (0.000, -0.010, 1.363), neck radius ~0.042x0.046
    gap_rad = math.radians(28.0)  # Clean V-opening in front showing graphite turtleneck
    seg_u = 14
    seg_v = 3
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = jacket shoulder base (z=1.304), 1 = upper collar rim (z=1.384)
        z_base = 1.304 + tv * 0.080
        # Snug collar base seated into jacket shoulders, graceful crisp flare at upper rim
        rx = 0.059 + 0.019 * (tv ** 1.2)
        ry = 0.056 + 0.018 * (tv ** 1.2)
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = gap_rad + tu * (2.0 * math.pi - 2.0 * gap_rad)
            edge_dist = min(tu, 1.0 - tu)
            # Crisp folded-out lapel notch toward front opening
            lapel_flare = 0.011 * max(0.0, 1.0 - edge_dist / 0.18) * (tv ** 1.1)
            lapel_drop = -0.024 * max(0.0, 1.0 - edge_dist / 0.22) * (tv ** 1.05)
            back_lift = 0.009 * (0.5 - 0.5 * math.cos(ang)) * tv
            x = (rx + lapel_flare) * math.sin(ang)
            y = -0.009 + (ry + lapel_flare * 0.4) * math.cos(ang)
            row.append(bm.verts.new((x, y, z_base + lapel_drop + back_lift)))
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
    sol.thickness = 0.0055
    sol.offset = 0.55
    sol.use_rim = True
    apply_all_modifiers(obj)
    smooth_shade(obj)
    return obj


def build_combat_boot(name, side_sign):
    """
    Sculpts a crisp tactical combat boot (left: side_sign=-1, right: side_sign=+1)
    with clean inner-ankle clearance (zero left/right overlap!), sculpted front lace panel,
    and chunky gyro-tread sole with arched instep.
    """
    bm = bmesh.new()
    # Slight outward bias (+0.053) with controlled half-width so boots never touch at x=0!
    cx = side_sign * 0.054
    slices = [
        (0.025, -0.084,  0.144, 0.043, 0.000),  # sole top / welt
        (0.046, -0.086,  0.146, 0.044, 0.000),  # reinforced toe cap
        (0.072, -0.082,  0.124, 0.042, 0.000),  # toe vamp slope
        (0.098, -0.078,  0.082, 0.040, 0.000),  # instep curve
        (0.124, -0.076,  0.042, 0.039, 0.001),  # lower ankle pinch
        (0.162, -0.078,  0.026, 0.041, 0.002),  # mid shaft
        (0.200, -0.082,  0.022, 0.044, 0.003),  # padded collar cuff
        (0.228, -0.084,  0.024, 0.045, 0.003),  # top cuff rim
        (0.233, -0.078,  0.020, 0.039, 0.002),  # inner collar return
    ]
    segs = 12
    rings = []
    for z, yb, yf, hw, sx in slices:
        cy = 0.5 * (yb + yf)
        hy = 0.5 * (yf - yb)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            # Subtle raised front tongue ridge at front center (sa > 0.7) on ankle shaft
            tongue = 0.0045 if (0.10 <= z <= 0.22 and sa > 0.72 and abs(ca) < 0.45) else 0.0
            x = cx + side_sign * sx + hw * ca * (0.94 if sa < 0 else 1.02)
            # Clamp inner boot edge away from x=0 centerline (at least 4mm gap!)
            if side_sign < 0:
                x = min(x, -0.004)
            else:
                x = max(x, 0.004)
            y = cy + hy * sa + tongue
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[r][s], rings[r][sn], rings[r + 1][sn], rings[r + 1][s]))
    bm.faces.new(list(reversed(rings[0])))

    # Thick sculpted gyro-tread sole (z = 0.000 .. 0.027)
    sole_slices = [
        (0.000, -0.088, 0.148, 0.046),
        (0.011, -0.090, 0.151, 0.047),
        (0.027, -0.088, 0.149, 0.046),
    ]
    srings = []
    for z, yb, yf, hw in sole_slices:
        cy = 0.5 * (yb + yf)
        hy = 0.5 * (yf - yb)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            lug = 1.0 + (0.04 if (s % 2 == 0 and z < 0.014) else 0.0)
            x = cx + hw * ca * lug
            if side_sign < 0:
                x = min(x, -0.003)
            else:
                x = max(x, 0.003)
            y = cy + hy * sa * lug
            ring.append(bm.verts.new((x, y, z)))
        srings.append(ring)
    for r in range(len(srings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((srings[r][s], srings[r][sn], srings[r + 1][sn], srings[r + 1][s]))
    bm.faces.new(list(reversed(srings[0])))
    bm.faces.new(srings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_parish_bell(name, center):
    """LCP-02 Motif (ONLY on Sera's left boot!): Sculpted weathered iron parish bell."""
    bm = bmesh.new()
    profile = [
        (0.002, 0.015),
        (0.008, 0.013),
        (0.012, 0.008),
        (0.014, 0.002),
        (0.017, -0.007),
        (0.020, -0.014),
        (0.017, -0.015),
        (0.012, -0.008),
        (0.006, 0.005),
    ]
    segs = 12
    rings = []
    for r, zl in profile:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), zl)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[k][s], rings[k][sn], rings[k + 1][sn], rings[k + 1][s]))

    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.006, matrix=Matrix.Translation((0, 0, -0.013)))
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.0045, matrix=Matrix.Translation((0, 0, 0.017)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mat = Matrix.Translation(Vector(center)) @ Euler((math.radians(8), math.radians(16), 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_optical_visor(name_lens, name_frame):
    """
    Sera's sleek close-fitting curved optical half-visor across eyes & nose bridge,
    matching sera-turnaround-ref.jpg (ZERO bulky cheek wings, crystal-clear view of heterochromia eyes!).
    """
    bm = bmesh.new()
    seg_u = 16
    seg_v = 3
    grid = []
    for iv in range(seg_v + 1):
        tv = iv / seg_v  # 0 = top rim, 1 = bottom rim
        row = []
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = math.radians(-52.0 + tu * 104.0)  # sleek tight wrap framing eyes without sticking out!
            abs_c = abs(tu - 0.5) * 2.0
            # Gentle sporty brow arch; clean inverted-V nose bridge notch
            top_z = 1.466 - 0.004 * (1.0 - abs_c) - 0.005 * (abs_c ** 2)
            nose_notch = 0.011 * math.exp(-((abs_c / 0.19) ** 2))
            cheek_taper = 0.010 * (abs_c ** 1.7)
            bot_z = 1.428 + nose_notch + cheek_taper
            z = top_z * (1.0 - tv) + bot_z * tv
            # Sleek wrap closely clearing lashes & nose bridge
            rx = 0.088 + 0.002 * (1.0 - tv)
            ry = 0.092 + 0.004 * (1.0 - tv)
            x = rx * math.sin(ang)
            y = 0.005 + ry * math.cos(ang)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iv in range(seg_v):
        for iu in range(seg_u):
            bm.faces.new((grid[iv][iu], grid[iv + 1][iu], grid[iv + 1][iu + 1], grid[iv][iu + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_l = bpy.data.meshes.new(name_lens)
    bm.to_mesh(me_l)
    bm.free()
    lens_obj = bpy.data.objects.new(name_lens, me_l)
    bpy.context.collection.objects.link(lens_obj)
    smooth_shade(lens_obj)

    # Razor-thin sleek upper brow rim bar (Acc_Metal gunmetal)
    bm_f = bmesh.new()
    rim_pts = []
    for iu in range(seg_u + 1):
        tu = iu / seg_u
        ang = math.radians(-54.0 + tu * 108.0)
        abs_c = abs(tu - 0.5) * 2.0
        z = 1.467 - 0.004 * (1.0 - abs_c) - 0.005 * (abs_c ** 2)
        x = 0.090 * math.sin(ang)
        y = 0.006 + 0.096 * math.cos(ang)
        rim_pts.append(Vector((x, y, z)))
    rings = []
    r_w, r_h = 0.0018, 0.0018
    for p in rim_pts:
        radial = Vector((p.x, p.y, 0.0)).normalized()
        up = Vector((0, 0, 1))
        rings.append([
            bm_f.verts.new(p - radial * r_w - up * r_h),
            bm_f.verts.new(p + radial * r_w - up * r_h),
            bm_f.verts.new(p + radial * r_w + up * r_h),
            bm_f.verts.new(p - radial * r_w + up * r_h),
        ])
    for i in range(len(rings) - 1):
        for k in range(4):
            kn = (k + 1) % 4
            bm_f.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][kn], rings[i][kn]))
    bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
    me_f = bpy.data.meshes.new(name_frame)
    bm_f.to_mesh(me_f)
    bm_f.free()
    frame_obj = bpy.data.objects.new(name_frame, me_f)
    bpy.context.collection.objects.link(frame_obj)
    smooth_shade(frame_obj)
    return lens_obj, frame_obj


def build_tonfa_blade(prefix, side_sign, forearm_pos, hand_pos):
    """
    Sculpts one high-detail Inertia Tonfa-Blade aligned cleanly along Sera's forearm
    (left: side_sign=-1, right: side_sign=+1), extending past elbow in sharp V silhouette,
    with ergonomic grip seated directly inside her curled fist!
    """
    parts = []
    s = side_sign
    p_front = Vector((hand_pos.x + s * 0.042, hand_pos.y - 0.040, hand_pos.z - 0.020))
    p_back  = Vector((forearm_pos.x - s * 0.145, forearm_pos.y - 0.068, forearm_pos.z - 0.044))
    axis = (p_back - p_front)
    length = axis.length
    fwd = axis.normalized()
    up = Vector((0, 0, 1))
    side = fwd.cross(up).normalized()
    up_o = side.cross(fwd).normalized()

    # 1. Sculpted tapered hexagonal blade body (Porcelain outer spine)
    bm = bmesh.new()
    stations = [
        (0.00, 0.007,  0.012, -0.010),
        (0.06, 0.010,  0.016, -0.015),
        (0.22, 0.010,  0.017, -0.018),
        (0.55, 0.0085, 0.016, -0.021),
        (0.82, 0.0065, 0.013, -0.019),
        (0.95, 0.0035, 0.008, -0.010),
        (1.00, 0.001,  0.002, -0.001),
    ]
    rings = []
    for u, ht, th, bh in stations:
        c = p_front + fwd * (u * length)
        pts = [
            c + up_o * th,
            c + side * ht + up_o * (th * 0.45),
            c + side * ht + up_o * (bh * 0.35),
            c + up_o * bh,
            c - side * ht + up_o * (bh * 0.35),
            c - side * ht + up_o * (th * 0.45),
        ]
        rings.append([bm.verts.new(p) for p in pts])
    for i in range(len(rings) - 1):
        for k in range(6):
            kn = (k + 1) % 6
            bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(f'{prefix}_spine')
    bm.to_mesh(me)
    bm.free()
    spine_obj = bpy.data.objects.new(f'{prefix}_spine', me)
    bpy.context.collection.objects.link(spine_obj)
    smooth_shade(spine_obj)
    parts.append((spine_obj, 'porcelain'))

    # 2. Razor Teal Energy Edge strip running along lower cutting edge
    bm_e = bmesh.new()
    erngs = []
    for u, ht, th, bh in stations[1:]:
        c = p_front + fwd * (u * length)
        ew = max(0.0012, ht * 0.35)
        eh = 0.008 * (1.0 - 0.55 * max(0.0, (u - 0.78) / 0.22))
        pts = [
            c + up_o * (bh + 0.003),
            c + side * ew + up_o * (bh - eh * 0.3),
            c + up_o * (bh - eh),
            c - side * ew + up_o * (bh - eh * 0.3),
        ]
        erngs.append([bm_e.verts.new(p) for p in pts])
    for i in range(len(erngs) - 1):
        for k in range(4):
            kn = (k + 1) % 4
            bm_e.faces.new((erngs[i][k], erngs[i][kn], erngs[i + 1][kn], erngs[i + 1][k]))
    bm_e.faces.new(list(reversed(erngs[0])))
    bm_e.faces.new(erngs[-1])
    bmesh.ops.recalc_face_normals(bm_e, faces=bm_e.faces)
    me_e = bpy.data.meshes.new(f'{prefix}_edge')
    bm_e.to_mesh(me_e)
    bm_e.free()
    edge_obj = bpy.data.objects.new(f'{prefix}_edge', me_e)
    bpy.context.collection.objects.link(edge_obj)
    smooth_shade(edge_obj)
    parts.append((edge_obj, 'teal'))

    # 3. Dark Gunmetal Bolster Housing + Ergonomic T-Handle Grip into Palm
    bm_g = bmesh.new()
    b_center = p_front + fwd * (0.16 * length)
    b_rot = Matrix((fwd, side, up_o)).transposed().to_4x4()
    bmesh.ops.create_cube(bm_g, size=1.0)
    bmesh.ops.scale(bm_g, vec=Vector((0.125, 0.026, 0.034)), verts=bm_g.verts)
    bmesh.ops.bevel(bm_g, geom=list(bm_g.edges), offset=0.0035, segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(bm_g, matrix=Matrix.Translation(b_center) @ b_rot, verts=bm_g.verts)

    grip_p0 = p_front + fwd * (0.09 * length)
    grip_p1 = Vector((hand_pos.x + s * 0.015, hand_pos.y + 0.022, hand_pos.z - 0.005))
    g_dir = grip_p1 - grip_p0
    g_len = g_dir.length
    g_mid = 0.5 * (grip_p0 + grip_p1)
    g_quat = Vector((0, 0, 1)).rotation_difference(g_dir.normalized())
    bmesh.ops.create_cone(
        bm_g, cap_ends=True, cap_tris=False, segments=10,
        radius1=0.012, radius2=0.011, depth=g_len,
        matrix=Matrix.Translation(g_mid) @ g_quat.to_matrix().to_4x4(),
    )
    bmesh.ops.create_icosphere(
        bm_g, subdivisions=1, radius=0.0135,
        matrix=Matrix.Translation(grip_p1),
    )
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    me_g = bpy.data.meshes.new(f'{prefix}_grip')
    bm_g.to_mesh(me_g)
    bm_g.free()
    grip_obj = bpy.data.objects.new(f'{prefix}_grip', me_g)
    bpy.context.collection.objects.link(grip_obj)
    smooth_shade(grip_obj)
    parts.append((grip_obj, 'gunmetal'))
    return parts


def build_hair_strands_mesh(name, strands_list):
    """Builds smooth diamond-section tapered anime hair strands."""
    bm = bmesh.new()
    for pts in strands_list:
        rings = []
        for i, (x, y, z, r_w, r_t) in enumerate(pts):
            p = Vector((x, y, z))
            if i < len(pts) - 1:
                t = (Vector(pts[i + 1][:3]) - p).normalized()
            else:
                t = (p - Vector(pts[i - 1][:3])).normalized()
            ref = Vector((0, 1, 0)) if abs(t.y) < 0.85 else Vector((1, 0, 0))
            n2 = t.cross(ref).normalized()
            n1 = n2.cross(t).normalized()
            rings.append([
                bm.verts.new(p + n1 * r_t),
                bm.verts.new(p + n2 * r_w),
                bm.verts.new(p - n1 * r_t),
                bm.verts.new(p - n2 * r_w),
            ])
        for i in range(len(rings) - 1):
            for k in range(4):
                kn = (k + 1) % 4
                bm.faces.new((rings[i][k], rings[i][kn], rings[i + 1][kn], rings[i + 1][k]))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_ahoge_strands(name):
    """Sera's iconic 2 lively ahoge hair antennas on her crown (clear in 64px silhouette!)."""
    strands = [
        # Main sweeping curved ahoge arching gracefully over crown
        [
            (0.004,  0.008, 1.592, 0.009, 0.0045),
            (0.016,  0.006, 1.622, 0.008, 0.0040),
            (0.038,  0.000, 1.644, 0.006, 0.0032),
            (0.066, -0.008, 1.652, 0.004, 0.0022),
            (0.088, -0.015, 1.640, 0.001, 0.0008),
        ],
        # Secondary shorter lively ahoge curving opposite side
        [
            (-0.004,  0.012, 1.594, 0.0075, 0.0038),
            (-0.018,  0.013, 1.618, 0.0065, 0.0032),
            (-0.040,  0.010, 1.631, 0.0045, 0.0022),
            (-0.060,  0.004, 1.623, 0.0010, 0.0008),
        ],
    ]
    return build_hair_strands_mesh(name, strands)


def build_inner_teal_nape_locks(name):
    """
    Sera's signature muted-teal (#27B0A2) INNER-NAPE underdye hair locks peeking cleanly
    from underneath her dark obsidian bob beside her jaw & neck (matching sera-turnaround-ref.jpg)!
    Positioned tucked behind her jawline so zero collar clipping occurs!
    """
    strands = []
    for sgn in (-1.0, 1.0):
        # Inner cheek/jaw-framing teal tuft tucked cleanly inside the dark outer bob
        strands.append([
            (sgn * 0.064, -0.020, 1.468, 0.013, 0.005),
            (sgn * 0.075, -0.016, 1.440, 0.014, 0.0055),
            (sgn * 0.080, -0.010, 1.412, 0.012, 0.0045),
            (sgn * 0.076, -0.004, 1.388, 0.007, 0.0030),
            (sgn * 0.069,  0.002, 1.372, 0.0015, 0.0010),
        ])
        # Second deeper nape underdye lock further back
        strands.append([
            (sgn * 0.056, -0.044, 1.464, 0.014, 0.005),
            (sgn * 0.067, -0.046, 1.434, 0.015, 0.0055),
            (sgn * 0.072, -0.044, 1.404, 0.011, 0.0045),
            (sgn * 0.066, -0.038, 1.378, 0.006, 0.0028),
            (sgn * 0.058, -0.032, 1.366, 0.0014, 0.0010),
        ])
        # Subtle lower rear nape inner peek
        strands.append([
            (sgn * 0.030, -0.062, 1.456, 0.014, 0.005),
            (sgn * 0.036, -0.070, 1.428, 0.014, 0.005),
            (sgn * 0.040, -0.072, 1.400, 0.010, 0.004),
            (sgn * 0.034, -0.066, 1.378, 0.0016, 0.0010),
        ])
    return build_hair_strands_mesh(name, strands)


def join_objects(objs, final_name, mat, armature):
    if not objs:
        return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = final_name
    joined.data.materials.clear()
    joined.data.materials.append(mat)
    for m in list(joined.modifiers):
        if m.type == 'ARMATURE':
            joined.modifiers.remove(m)
    mod = joined.modifiers.new(name='Armature', type='ARMATURE')
    mod.object = armature
    return joined


def main():
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=BASE_VRM)

    armature = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Body' in o.name)
    hair_obj = next(o for o in bpy.data.objects if o.type == 'MESH' and 'Hair' in o.name)

    # Extract watertight WELDED Body_00_SKIN reference mesh (eliminates all 1,480 VRoid seam splits!)
    skin_ref_me = body_obj.data.copy()
    skin_ref = bpy.data.objects.new('SkinRef', skin_ref_me)
    bpy.context.collection.objects.link(skin_ref)
    skin_mat_idx = next(i for i, m in enumerate(body_obj.data.materials) if 'Body_00_SKIN' in m.name)
    bm = bmesh.new()
    bm.from_mesh(skin_ref.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != skin_mat_idx], context='FACES')
    # Weld every internal UV/body seam into one clean watertight continuous anatomical surface!
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(
        bm,
        geom=[f for f in bm.faces if f.calc_center_median().z > 1.40 or f.calc_center_median().z < 0.105],
        context='FACES',
    )
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(skin_ref.data)
    bm.free()
    skin_ref.data.update()
    transfer_skin_weights(skin_ref, body_obj, remove_skirt_bones=True, remove_hair_bones=True)

    # Exact bone positions in Blender Z-up space
    b_lfore = armature.data.bones['J_Bip_L_LowerArm'].head_local.copy()
    b_rfore = armature.data.bones['J_Bip_R_LowerArm'].head_local.copy()
    b_lhand = armature.data.bones['J_Bip_L_Hand'].head_local.copy()
    b_rhand = armature.data.bones['J_Bip_R_Hand'].head_local.copy()

    # Semantic materials matching REQ-MDL-011 prefixes
    mat_cloth = make_simple_mat('Body_Cloth_sera', (0.88, 0.87, 0.83, 1.0))
    mat_metal = make_simple_mat('Acc_Metal_sera', (0.28, 0.32, 0.36, 1.0))
    mat_visor = make_simple_mat('Glass_Visor_sera', (0.65, 0.82, 0.82, 0.30))
    mat_hair  = make_simple_mat('Hair_sera', (0.07, 0.09, 0.12, 1.0))

    cloth_objs = []
    metal_objs = []
    visor_objs = []
    hair_objs = []

    # =========================================================================
    # 1. BASE LAYER: Graphite Compression Turtleneck Bodysuit (razor-clean hip cutouts!)
    # =========================================================================
    bodysuit = clone_bisected_skin(
        skin_ref, 'Sera_Bodysuit',
        planes=[
            {'co': (0, 0, 0.918), 'no': (0, 0, 1),  'clear_inner': True},   # clean bottom under belt
            {'co': (0, 0, 1.384), 'no': (0, 0, -1), 'clear_inner': True},   # clean turtleneck top rim
            {'co': (-0.158, 0, 1.2), 'no': (1, 0, 0),  'clear_inner': True},
            {'co': ( 0.158, 0, 1.2), 'no': (-1, 0, 0), 'clear_inner': True},
            # Clean symmetric diagonal hip cutout windows on left & right waist (sera-turnaround-ref.jpg!)
            {
                'co': (-0.088, 0.0, 0.955), 'no': (0.86, 0.0, 0.51), 'clear_inner': True,
                'region_fn': lambda c: c.x < -0.055 and 0.91 < c.z < 1.065,
            },
            {
                'co': ( 0.088, 0.0, 0.955), 'no': (-0.86, 0.0, 0.51), 'clear_inner': True,
                'region_fn': lambda c: c.x > 0.055 and 0.91 < c.z < 1.065,
            },
        ],
        # Cull mid-back hidden completely under closed porcelain jacket back
        post_keep=lambda c: not (1.08 < c.z < 1.31 and (c.y < -0.025 or abs(c.x) > 0.105)),
    )
    inflate_along_normals(bodysuit, lambda co, n: 0.0040 if co.z > 1.33 else 0.0030)
    decimate_clean(bodysuit, 0.65)
    transfer_skin_weights(bodysuit, skin_ref)
    assign_uv_box_or_cyl(bodysuit, CLOTH_UV['bodysuit'], mode='cyl', axis='Z')
    smooth_shade(bodysuit)
    cloth_objs.append(bodysuit)

    # =========================================================================
    # 2. OUTER LAYER: Cropped Porcelain Runner Jacket + Funnel Collar + Cuffs + Conformal Harness
    # =========================================================================
    jacket = clone_bisected_skin(
        skin_ref, 'Sera_Jacket',
        planes=[
            {'co': (0, 0, 1.052), 'no': (0, 0, 1),  'clear_inner': True},   # razor-clean cropped waist hem!
            {'co': (0, 0, 1.326), 'no': (0, 0, -1), 'clear_inner': True},   # clean shoulder neckline meeting collar!
            {'co': (-0.402, 0, 1.26), 'no': (1, 0, 0),  'clear_inner': True},  # razor-clean left 3/4 sleeve cut!
            {'co': ( 0.402, 0, 1.26), 'no': (-1, 0, 0), 'clear_inner': True},  # razor-clean right 3/4 sleeve cut!
            # Clean vertical open-front chest edges (x = +/-0.054 on front y > 0.015!)
            {
                'co': (-0.054, 0.06, 1.18), 'no': (-1, 0, 0), 'clear_inner': False, 'clear_outer': False,
                'region_fn': lambda c: c.y > 0.01 and abs(c.x) < 0.12,
            },
            {
                'co': ( 0.054, 0.06, 1.18), 'no': ( 1, 0, 0), 'clear_inner': False, 'clear_outer': False,
                'region_fn': lambda c: c.y > 0.01 and abs(c.x) < 0.12,
            },
        ],
        post_keep=lambda c: not (c.y > 0.015 and abs(c.x) < 0.054),
    )
    def jacket_offset(co, n):
        if abs(co.x) > 0.175:
            # Pushed-up tactical runner sleeve gather puffiness
            t_arm = min(1.0, max(0.0, (abs(co.x) - 0.175) / 0.225))
            return 0.010 + 0.0085 * math.sin(t_arm * math.pi)
        hem_flare = 0.0055 * max(0.0, 1.0 - (co.z - 1.052) / 0.075)
        return 0.0115 + hem_flare
    inflate_along_normals(jacket, jacket_offset)
    sm_j = jacket.modifiers.new('Smooth', 'SMOOTH')
    sm_j.factor = 0.42
    sm_j.iterations = 3
    apply_all_modifiers(jacket)
    decimate_clean(jacket, 0.48)
    add_boundary_rim(jacket, inset_depth=0.0065)
    transfer_skin_weights(jacket, skin_ref)
    assign_uv_box_or_cyl(jacket, CLOTH_UV['jacket'], mode='cyl', axis='Z')
    smooth_shade(jacket)
    cloth_objs.append(jacket)

    # Clean ribbed porcelain-grey cuffs at pushed-up 3/4 sleeve ends (matching sera-turnaround-ref.jpg!)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        cuff = clone_bisected_skin(
            skin_ref, f'Sera_Cuff_{tag}',
            pre_keep=lambda c, s=sgn: (s * c.x > 0.34) and (1.16 <= c.z <= 1.35),
            planes=[
                {'co': (sgn * 0.388, 0, 1.26), 'no': (sgn, 0, 0),  'clear_inner': True},
                {'co': (sgn * 0.424, 0, 1.26), 'no': (-sgn, 0, 0), 'clear_inner': True},
            ],
        )
        inflate_along_normals(cuff, lambda co, n: 0.0082)
        add_boundary_rim(cuff, inset_depth=0.005)
        transfer_skin_weights(cuff, skin_ref)
        # Map to porcelain jacket swatch (clean pale ribbed cuff like sera-turnaround-ref.jpg!)
        assign_uv_box_or_cyl(cuff, CLOTH_UV['jacket'], mode='cyl', axis='X')
        smooth_shade(cuff)
        cloth_objs.append(cuff)

        # Compact tactical arm pocket nestled snugly on outer upper sleeve
        pkt = add_beveled_box(
            f'Sera_ArmPocket_{tag}',
            (sgn * 0.252, -0.006, 1.296),
            (0.054, 0.042, 0.018),
            rot_deg=(0, 0, 0), bevel_w=0.0035,
        )
        transfer_skin_weights(pkt, skin_ref)
        assign_uv_box_or_cyl(pkt, CLOTH_UV['jacket'], mode='box')
        cloth_objs.append(pkt)

    # High contoured porcelain funnel standing collar
    collar = build_funnel_collar('Sera_FunnelCollar')
    transfer_skin_weights(collar, skin_ref)
    assign_uv_box_or_cyl(collar, CLOTH_UV['jacket'], mode='cyl', axis='Z')
    cloth_objs.append(collar)

    # SLIM CONFORMAL shoulder harness straps hugging jacket shoulders cleanly (matching sera-turnaround-ref.jpg!)
    for sgn, tag in [(-1.0, 'L'), (1.0, 'R')]:
        strap = clone_bisected_skin(
            skin_ref, f'Sera_ShoulderStrap_{tag}',
            pre_keep=lambda c, s=sgn: (0.065 <= s * c.x <= 0.135) and (1.10 <= c.z <= 1.35),
            planes=[
                {'co': (sgn * 0.090, 0, 1.24), 'no': (sgn, 0, 0),  'clear_inner': True},
                {'co': (sgn * 0.108, 0, 1.24), 'no': (-sgn, 0, 0), 'clear_inner': True},
                {'co': (0, 0, 1.135), 'no': (0, 0, 1),  'clear_inner': True},
                {'co': (0, 0, 1.326), 'no': (0, 0, -1), 'clear_inner': True},
            ],
            outward_center_xy=(0.0, 0.0),
        )
        inflate_along_normals(strap, lambda co, n: 0.0165)
        decimate_clean(strap, 0.65)
        add_boundary_rim(strap, inset_depth=0.0045)
        transfer_skin_weights(strap, skin_ref)
        assign_uv_box_or_cyl(strap, CLOTH_UV['webbing'], mode='cyl', axis='Z')
        smooth_shade(strap)
        cloth_objs.append(strap)

    # Two sleek curved horizontal chest harness straps across graphite bodysuit + metallic buckles
    for idx_h, (hz, hy, hw, bow) in enumerate([(1.244, 0.106, 0.086, 0.014), (1.124, 0.116, 0.086, 0.016)]):
        hstrap = build_curved_chest_strap(f'Sera_ChestStrap_{idx_h}', hz, hy, hw, bow, height=0.017, thick=0.007)
        transfer_skin_weights(hstrap, skin_ref)
        assign_uv_box_or_cyl(hstrap, CLOTH_UV['webbing'], mode='box')
        cloth_objs.append(hstrap)

        hbuck = add_beveled_box(f'Sera_ChestBuckle_{idx_h}', (0.0, hy + 0.003, hz), (0.026, 0.010, 0.022), bevel_w=0.002)
        bind_single_bone(hbuck, armature, 'J_Bip_C_UpperChest' if idx_h == 0 else 'J_Bip_C_Chest')
        assign_uv_box_or_cyl(hbuck, METAL_UV['gunmetal'], mode='box')
        metal_objs.append(hbuck)

    # =========================================================================
    # 3. MID LAYER: Sleek Fitted Tactical Cargo Shorts + Liner + Belt + Conformal Thigh Strap + Limiter
    # =========================================================================
    # Dark compression under-shorts peeking cleanly ~3.5cm below cargo shorts
    liner = clone_bisected_skin(
        skin_ref, 'Sera_ShortsLiner',
        pre_keep=lambda c: (0.66 <= c.z <= 0.80) and (abs(c.x) <= 0.17),
        planes=[
            {'co': (0, 0, 0.706), 'no': (0, 0, 1),  'clear_inner': True},
            {'co': (0, 0, 0.758), 'no': (0, 0, -1), 'clear_inner': True},
        ],
        outward_center_xy=(0.0, 0.0),
    )
    inflate_along_normals(liner, lambda co, n: 0.0038)
    decimate_clean(liner, 0.65)
    transfer_skin_weights(liner, skin_ref)
    assign_uv_box_or_cyl(liner, CLOTH_UV['gloves'], mode='cyl', axis='Z')
    smooth_shade(liner)
    cloth_objs.append(liner)

    # Smooth fitted tactical cargo shorts (WELDED skin_ref -> ZERO horizontal seam split!)
    shorts = clone_bisected_skin(
        skin_ref, 'Sera_CargoShorts',
        pre_keep=lambda c: (0.70 <= c.z <= 0.99) and (abs(c.x) <= 0.18),
        planes=[
            {'co': (0, 0, 0.742), 'no': (0, 0, 1),  'clear_inner': True},
            {'co': (0, 0, 0.948), 'no': (0, 0, -1), 'clear_inner': True},
        ],
        outward_center_xy=(0.0, 0.0),
    )
    def shorts_offset(co, n):
        hem_t = max(0.0, 1.0 - (co.z - 0.742) / 0.14)
        return 0.0095 + 0.0065 * hem_t
    inflate_along_normals(shorts, shorts_offset)
    sm_s = shorts.modifiers.new('Smooth', 'SMOOTH')
    sm_s.factor = 0.45
    sm_s.iterations = 3
    apply_all_modifiers(shorts)
    decimate_clean(shorts, 0.48)
    add_boundary_rim(shorts, inset_depth=0.006)
    transfer_skin_weights(shorts, skin_ref)
    assign_uv_box_or_cyl(shorts, CLOTH_UV['shorts'], mode='cyl', axis='Z')
    smooth_shade(shorts)
    cloth_objs.append(shorts)

    # Snug tactical waist belt hugging exact waist dimensions (x=[-0.129..0.129], y=[-0.085..0.109] + shorts offset)
    belt = build_ring_strap('Sera_WaistBelt', (0.0, 0.011, 0.942), rx=0.141, ry=0.104, height=0.032, thickness=0.010, segs=28)
    transfer_skin_weights(belt, skin_ref)
    assign_uv_box_or_cyl(belt, CLOTH_UV['webbing'], mode='cyl', axis='Z')
    cloth_objs.append(belt)

    belt_buckle = add_beveled_box('Sera_BeltBuckle', (0.0, 0.117, 0.942), (0.040, 0.014, 0.034), bevel_w=0.0025)
    bind_single_bone(belt_buckle, armature, 'J_Bip_C_Hips')
    assign_uv_box_or_cyl(belt_buckle, METAL_UV['gunmetal'], mode='box')
    metal_objs.append(belt_buckle)

    # Left hip utility pouch nestled snugly against left belt side (x < 0)
    hip_pouch = add_beveled_box('Sera_HipPouchL', (-0.150, 0.010, 0.902), (0.034, 0.062, 0.074), rot_deg=(0, 6, -6), bevel_w=0.005)
    bind_single_bone(hip_pouch, armature, 'J_Bip_C_Hips')
    assign_uv_box_or_cyl(hip_pouch, CLOTH_UV['webbing'], mode='box')
    cloth_objs.append(hip_pouch)

    # CONFORMAL Right-Thigh tactical strap cloned straight off welded skin_ref (0.0 mm gap, verified outward normals!)
    thigh_strap = clone_bisected_skin(
        skin_ref, 'Sera_ThighStrapR',
        pre_keep=lambda c: (c.x > 0.005) and (0.58 <= c.z <= 0.70),
        planes=[
            {'co': (0, 0, 0.625), 'no': (0, 0, 1),  'clear_inner': True},
            {'co': (0, 0, 0.652), 'no': (0, 0, -1), 'clear_inner': True},
        ],
        outward_center_xy=(0.065, -0.002),
    )
    inflate_along_normals(thigh_strap, lambda co, n: 0.0050)
    add_boundary_rim(thigh_strap, inset_depth=0.004)
    transfer_skin_weights(thigh_strap, skin_ref)
    assign_uv_box_or_cyl(thigh_strap, CLOTH_UV['webbing'], mode='cyl', axis='Z')
    smooth_shade(thigh_strap)
    cloth_objs.append(thigh_strap)

    # Right thigh outer surface is at x=+0.1194 (+0.0050 strap = +0.124) -> pouch center at x=+0.130 hugs cleanly!
    thigh_pouch = add_beveled_box('Sera_ThighPouchR', (0.130, -0.002, 0.636), (0.028, 0.052, 0.078), rot_deg=(0, -4, 0), bevel_w=0.005)
    bind_single_bone(thigh_pouch, armature, 'J_Bip_R_UpperLeg')
    assign_uv_box_or_cyl(thigh_pouch, CLOTH_UV['webbing'], mode='box')
    cloth_objs.append(thigh_pouch)

    # Lower-back compact Neural Limiter / Tactical Pack hugging back belt cleanly (y = -0.095..-0.138)
    lim_main = add_beveled_box('Sera_NeuralLimiter', (0.0, -0.106, 0.940), (0.122, 0.044, 0.076), bevel_w=0.007)
    bind_single_bone(lim_main, armature, 'J_Bip_C_Spine')
    assign_uv_box_or_cyl(lim_main, CLOTH_UV['webbing'], mode='box')
    cloth_objs.append(lim_main)

    lim_plate = add_beveled_box('Sera_LimiterPlate', (0.0, -0.128, 0.942), (0.080, 0.010, 0.044), bevel_w=0.0025)
    bind_single_bone(lim_plate, armature, 'J_Bip_C_Spine')
    assign_uv_box_or_cyl(lim_plate, METAL_UV['gunmetal'], mode='box')
    metal_objs.append(lim_plate)

    lim_led = add_beveled_box('Sera_LimiterLED', (0.0, -0.133, 0.946), (0.044, 0.005, 0.009), bevel_w=0.0012)
    bind_single_bone(lim_led, armature, 'J_Bip_C_Spine')
    assign_uv_box_or_cyl(lim_led, METAL_UV['teal'], mode='box')
    metal_objs.append(lim_led)

    # =========================================================================
    # 4. SURFACE WEAR: Razor-Clean Right-Knee White Gauze Bandage + Fingerless Gloves
    # =========================================================================
    knee_wrap = clone_bisected_skin(
        skin_ref, 'Sera_KneeBandageR',
        pre_keep=lambda c: (c.x > 0.004) and (0.39 <= c.z <= 0.60),
        planes=[
            {'co': (0, 0, 0.436), 'no': (0, 0, 1),  'clear_inner': True},  # razor-straight bottom wrap edge!
            {'co': (0, 0, 0.562), 'no': (0, 0, -1), 'clear_inner': True},  # razor-straight top wrap edge!
        ],
        outward_center_xy=(0.055, -0.011),
    )
    inflate_along_normals(knee_wrap, lambda co, n: 0.0042)
    decimate_clean(knee_wrap, 0.62)
    add_boundary_rim(knee_wrap, inset_depth=0.0032)
    transfer_skin_weights(knee_wrap, skin_ref)
    assign_uv_box_or_cyl(knee_wrap, CLOTH_UV['bandage'], mode='cyl', axis='Z')
    smooth_shade(knee_wrap)
    cloth_objs.append(knee_wrap)

    # Fingerless tactical gloves (razor-clean wrist & knuckle cuts, keeping bare fingers!)
    for sgn, tag, hbone in [(-1.0, 'L', 'J_Bip_L_Hand'), (1.0, 'R', 'J_Bip_R_Hand')]:
        glove = clone_bisected_skin(
            skin_ref, f'Sera_Glove_{tag}',
            pre_keep=lambda c, s=sgn: (0.47 <= s * c.x <= 0.66) and (1.18 <= c.z <= 1.34),
            planes=[
                {'co': (sgn * 0.508, 0, 1.26), 'no': (sgn, 0, 0),  'clear_inner': True},
                {'co': (sgn * 0.618, 0, 1.26), 'no': (-sgn, 0, 0), 'clear_inner': True},
            ],
        )
        inflate_along_normals(glove, lambda co, n: 0.0028)
        decimate_clean(glove, 0.78)
        add_boundary_rim(glove, inset_depth=0.0022)
        transfer_skin_weights(glove, skin_ref)
        assign_uv_box_or_cyl(glove, CLOTH_UV['gloves'], mode='cyl', axis='X')
        smooth_shade(glove)
        cloth_objs.append(glove)

        knuck = add_beveled_box(
            f'Sera_KnuckleGuard_{tag}',
            (sgn * 0.592, 0.006, 1.274), (0.022, 0.052, 0.010), bevel_w=0.0025,
        )
        bind_single_bone(knuck, armature, hbone)
        assign_uv_box_or_cyl(knuck, METAL_UV['gunmetal'], mode='box')
        metal_objs.append(knuck)

    # =========================================================================
    # 5. SEPARATED CHUNKY TACTICAL COMBAT BOOTS + DOUBLE ANKLE STRAPS
    # =========================================================================
    for sgn, tag, fbone in [(-1.0, 'L', 'J_Bip_L_Foot'), (1.0, 'R', 'J_Bip_R_Foot')]:
        boot = build_combat_boot(f'Sera_Boot_{tag}', sgn)
        transfer_skin_weights(boot, body_obj)
        assign_uv_box_or_cyl(boot, CLOTH_UV['boots'], mode='cyl', axis='Z')
        cloth_objs.append(boot)

        for idx_b, (bz, bry) in enumerate([(0.128, 0.058), (0.194, 0.054)]):
            bstrap = build_ring_strap(
                f'Sera_BootStrap_{tag}_{idx_b}',
                (sgn * 0.054, -0.026, bz), rx=0.047, ry=bry, height=0.020, thickness=0.007, segs=20,
            )
            transfer_skin_weights(bstrap, body_obj)
            assign_uv_box_or_cyl(bstrap, CLOTH_UV['webbing'], mode='cyl', axis='Z')
            cloth_objs.append(bstrap)

            bbuck = add_beveled_box(
                f'Sera_BootBuckle_{tag}_{idx_b}',
                (sgn * 0.102, -0.020, bz), (0.009, 0.022, 0.022), bevel_w=0.002,
            )
            bind_single_bone(bbuck, armature, fbone)
            assign_uv_box_or_cyl(bbuck, METAL_UV['gunmetal'], mode='box')
            metal_objs.append(bbuck)

    # =========================================================================
    # 6. LCP-02 MOTIF: Weathered Iron Parish Bell + Crimson Cord ONLY on LEFT Boot!
    # =========================================================================
    bell = build_parish_bell('Sera_LCP02_ParishBell_L', (-0.108, 0.012, 0.118))
    bind_single_bone(bell, armature, 'J_Bip_L_Foot')
    assign_uv_box_or_cyl(bell, METAL_UV['bronze'], mode='cyl', axis='Z')
    metal_objs.append(bell)

    cord = build_ring_strap('Sera_LCP02_RedCord_L', (-0.098, 0.008, 0.135), rx=0.011, ry=0.011, height=0.005, thickness=0.004, segs=12, tilt_x=72.0)
    bind_single_bone(cord, armature, 'J_Bip_L_Foot')
    assign_uv_box_or_cyl(cord, METAL_UV['crimson'], mode='box')
    metal_objs.append(cord)

    # =========================================================================
    # 7. SLEEK OPTICAL HALF-VISOR + TEAL TEMPLE HAIRPIN
    # =========================================================================
    visor_lens, visor_frame = build_optical_visor('Sera_VisorLens', 'Sera_VisorFrame')
    bind_single_bone(visor_lens, armature, 'J_Bip_C_Head')
    assign_uv_box_or_cyl(visor_lens, VISOR_UV, mode='planar_front')
    visor_objs.append(visor_lens)

    bind_single_bone(visor_frame, armature, 'J_Bip_C_Head')
    assign_uv_box_or_cyl(visor_frame, METAL_UV['gunmetal'], mode='box')
    metal_objs.append(visor_frame)

    hairpin = add_beveled_box('Sera_TealHairpin', (-0.062, 0.072, 1.498), (0.030, 0.006, 0.007), rot_deg=(8, -14, -28), bevel_w=0.0015)
    bind_single_bone(hairpin, armature, 'J_Bip_C_Head')
    assign_uv_box_or_cyl(hairpin, METAL_UV['teal'], mode='box')
    metal_objs.append(hairpin)

    # =========================================================================
    # 8. TWIN INERTIA TONFA-BLADES (Sculpted V-silhouette weapons on forearms)
    # =========================================================================
    for sgn, tag, fbone, fp, hp in [
        (-1.0, 'L', 'J_Bip_L_LowerArm', b_lfore, b_lhand),
        (1.0,  'R', 'J_Bip_R_LowerArm', b_rfore, b_rhand),
    ]:
        tparts = build_tonfa_blade(f'Sera_Tonfa_{tag}', sgn, fp, hp)
        for tobj, ukey in tparts:
            bind_single_bone(tobj, armature, fbone)
            assign_uv_box_or_cyl(tobj, METAL_UV[ukey], mode='box')
            metal_objs.append(tobj)

    # =========================================================================
    # 9. SCULPTED AHOGE ANTENNAS + INNER-NAPE TEAL UNDERDYE HAIR LOCKS
    # =========================================================================
    ahoge = build_ahoge_strands('Sera_Ahoge')
    bind_single_bone(ahoge, armature, 'J_Bip_C_Head')
    assign_uv_box_or_cyl(ahoge, HAIR_DARK_UV, mode='box')
    hair_objs.append(ahoge)

    inner_teal = build_inner_teal_nape_locks('Sera_InnerTealNape')
    # Weight to nearest lower-side hair SpringBone joints so inner teal locks sway naturally with her bob!
    transfer_skin_weights(inner_teal, hair_obj, remove_skirt_bones=True, remove_hair_bones=False)
    assign_uv_box_or_cyl(inner_teal, HAIR_TEAL_UV, mode='vertical_grad')
    hair_objs.append(inner_teal)

    # =========================================================================
    # 10. JOIN BY MATERIAL GROUP & EXPORT CLEAN SKINNED GLB
    # =========================================================================
    final_cloth = join_objects(cloth_objs, 'Sera_Part_Body_Cloth', mat_cloth, armature)
    final_metal = join_objects(metal_objs, 'Sera_Part_Acc_Metal', mat_metal, armature)
    final_visor = join_objects(visor_objs, 'Sera_Part_Glass_Visor', mat_visor, armature)
    final_hair  = join_objects(hair_objs,  'Sera_Part_Hair', mat_hair, armature)

    exported = [o for o in (final_cloth, final_metal, final_visor, final_hair) if o is not None]
    for o in exported:
        o.parent = armature
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(f'[blender_build_sera] {o.name:24s} | verts={len(o.data.vertices):5d} | tris={tris:5d} | vgroups={len(o.vertex_groups)}')

    bpy.ops.object.select_all(action='DESELECT')
    armature.select_set(True)
    for o in exported:
        o.select_set(True)
    bpy.context.view_layer.objects.active = armature

    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        use_selection=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_skins=True,
        export_all_influences=False,
        export_animations=False,
        export_yup=True,
    )
    print(f'[blender_build_sera] Exported {OUT_GLB} ({os.path.getsize(OUT_GLB) / 1024:.1f} KB)')


if __name__ == '__main__':
    main()
