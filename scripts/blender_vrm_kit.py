#!/usr/bin/env python3
"""
Shared Blender 5.3+ 3D Character Costume, Prop, & Skin-Weight Kit
for Aizn Zero: Crossphase (25k Hero Tier Pipeline).

Provides watertight VRoid skin extraction, razor-clean `bisect_plane` garment slicing,
conformal normal inflation, tailored boundary rims, automatic `DATA_TRANSFER` skinning
(with automatic remapping of squishy `J_Sec_*_Bust*` weights onto `J_Bip_C_UpperChest`),
and reusable hard-surface/strap/boot builders.
"""

import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler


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
        bsdf.inputs['Roughness'].default_value = 0.78
    return mat


def smooth_shade(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_all_modifiers(obj):
    set_active(obj)
    for mod in list(obj.modifiers):
        if mod.type == 'ARMATURE':
            continue
        bpy.ops.object.modifier_apply(modifier=mod.name)


def bind_single_bone(obj, bone_name):
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')


def bind_boot_leg_weights(obj, side_sign, z_ankle=0.145, z_calf=0.225):
    """
    Strictly binds a single boot (or boot strap) ONLY to its own side's Foot + LowerLeg bones
    by Z-height, preventing ANY cross-foot vertex weight bridging when feet stand close together!
    """
    obj.vertex_groups.clear()
    side = 'L' if side_sign < 0 else 'R'
    vg_foot = obj.vertex_groups.new(name=f'J_Bip_{side}_Foot')
    vg_leg = obj.vertex_groups.new(name=f'J_Bip_{side}_LowerLeg')
    span = max(z_calf - z_ankle, 1e-4)
    for v in obj.data.vertices:
        t = min(1.0, max(0.0, (v.co.z - z_ankle) / span))
        if t <= 0.001:
            vg_foot.add([v.index], 1.0, 'REPLACE')
        elif t >= 0.999:
            vg_leg.add([v.index], 1.0, 'REPLACE')
        else:
            vg_foot.add([v.index], 1.0 - t, 'REPLACE')
            vg_leg.add([v.index], t, 'REPLACE')


def assign_uv_mapped(obj, uv_rect, mode='cyl', axis='Z'):
    """Assign clean non-overlapping UVs mapped into glTF uv_rect (converted to Blender V-up)."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv_layer = me.uv_layers.active.data

    u0, v0_g, u1, v1_g = uv_rect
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


def extract_welded_skin_ref(body_obj, name='SkinRef', z_min=0.11, z_max=1.54):
    """
    Extracts Body_00_SKIN polygons from a VRoid Body mesh and welds internal UV seam splits
    so `bisect_plane` and `inflate_along_normals` produce smooth, crack-free garment shells.
    """
    skin_me = body_obj.data.copy()
    skin_ref = bpy.data.objects.new(name, skin_me)
    bpy.context.collection.objects.link(skin_ref)
    for g in body_obj.vertex_groups:
        skin_ref.vertex_groups.new(name=g.name)
    for v in body_obj.data.vertices:
        for ge in v.groups:
            skin_ref.vertex_groups[ge.group].add([v.index], ge.weight, 'REPLACE')

    skin_mat_idx = next(i for i, m in enumerate(body_obj.data.materials) if 'Body_00_SKIN' in m.name)
    bm = bmesh.new()
    bm.from_mesh(skin_ref.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != skin_mat_idx], context='FACES')
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(
        bm,
        geom=[f for f in bm.faces if f.calc_center_median().z > z_max or f.calc_center_median().z < z_min],
        context='FACES',
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0012)
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.normal_update()
    bm.to_mesh(skin_ref.data)
    bm.free()
    skin_ref.data.update()
    return skin_ref


def transfer_skin_weights(
    obj,
    source_mesh_obj,
    remove_skirt_bones=True,
    remove_hair_bones=True,
    remove_bust_bones=True,
    remove_hood_bones=True,
):
    """
    Transfers smooth multi-bone vertex weights from source_mesh_obj onto a sculpted garment.
    Automatically remaps squishy `J_Sec_*_Bust*` weights onto `J_Bip_C_UpperChest`.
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
        elif remove_hood_bones and 'Hood' in g.name:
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
    """Extrudes ONLY true open boundary edges slightly inward for thick cloth hems/lapels."""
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


def build_ring_strap(name, center, rx, ry, height, thickness, segs=22, tilt_x=0.0, tilt_y=0.0, z_wave=0.0):
    """Builds a smooth contoured strap ring (waist belt, boot straps, arm bands, thigh straps)."""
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
    rot_m = Euler((math.radians(tilt_x), math.radians(tilt_y), 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(center)) @ rot_m, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    smooth_shade(obj)
    return obj


def build_combat_boot(
    name,
    side_sign,
    cx_abs=0.056,
    z_top=0.265,
    y_back=-0.095,
    y_front=0.175,
    half_width=0.050,
    sole_h=0.028,
    segs=16,
):
    """Sculpts a separated, grounded chunky tactical boot (z=0.000..z_top) with lugged sole."""
    bm = bmesh.new()
    cx = side_sign * cx_abs
    slices = [
        (sole_h,        y_back,        y_front,        half_width,        0.000),
        (sole_h + 0.02, y_back - 0.002, y_front + 0.002, half_width + 0.001, 0.000),
        (0.082,         y_back + 0.004, y_front * 0.80, half_width - 0.002, 0.000),
        (0.118,         y_back + 0.008, y_front * 0.50, half_width - 0.003, 0.001),
        (0.165,         y_back + 0.010, y_front * 0.24, half_width - 0.002, 0.002),
        (z_top * 0.84,  y_back + 0.008, y_front * 0.21, half_width + 0.003, 0.003),
        (z_top,         y_back + 0.006, y_front * 0.22, half_width + 0.005, 0.003),
        (z_top + 0.006, y_back + 0.012, y_front * 0.17, half_width - 0.002, 0.002),
    ]
    rings = []
    for z, yb, yf, hw, sx in slices:
        cy = 0.5 * (yb + yf)
        hy = 0.5 * (yf - yb)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            x = cx + side_sign * sx + hw * ca * (0.94 if sa < 0 else 1.02)
            y = cy + hy * sa
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for r in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[r][s], rings[r][sn], rings[r + 1][sn], rings[r + 1][s]))
    bm.faces.new(list(reversed(rings[0])))

    # Grounded lugged sole (z=0.000..sole_h)
    sole_slices = [
        (0.000,         y_back - 0.004, y_front + 0.004, half_width + 0.004),
        (sole_h * 0.42, y_back - 0.006, y_front + 0.006, half_width + 0.006),
        (sole_h + 0.002, y_back - 0.004, y_front + 0.004, half_width + 0.004),
    ]
    srings = []
    for z, yb, yf, hw in sole_slices:
        cy = 0.5 * (yb + yf)
        hy = 0.5 * (yf - yb)
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            lug = 1.0 + (0.042 if (s % 2 == 0 and z < sole_h * 0.55) else 0.0)
            x = cx + hw * ca * lug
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


def join_parts(objs, final_name, mat, armature):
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
    joined.parent = armature
    return joined


def export_skinned_parts_glb(armature, part_objs, out_glb):
    exported = [o for o in part_objs if o is not None]
    for o in exported:
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        print(f'[blender_vrm_kit] {o.name:26s} | verts={len(o.data.vertices):5d} | tris={tris:5d} | vgroups={len(o.vertex_groups)}')

    bpy.ops.object.select_all(action='DESELECT')
    armature.select_set(True)
    for o in exported:
        o.select_set(True)
    bpy.context.view_layer.objects.active = armature

    os.makedirs(os.path.dirname(out_glb), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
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
    print(f'[blender_vrm_kit] Exported {out_glb} ({os.path.getsize(out_glb) / 1024:.1f} KB)')
