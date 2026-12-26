#!/usr/bin/env python3
"""
Assembles the upgraded hard-surface Stage 1 mechanical quadruped enemy `enemy_rail_hound.glb`
from Blender-sculpted parts (`assets-raw/models/generated/enemy_rail_hound_parts.glb`):
  - Target <= 3,200 tris (hard cap <= 4,500), 3 primitives, 3 REQ-MDL-011 materials
  - High-contrast 1024x1024 WebP panel-lined porcelain/graphite/steel/crimson-optic atlas
  - Translucent pale frozen lavender-glass LCP-03 `Crystal_Fracture_Choir` (omits COLOR_0 so alpha renders cleanly!)
  - Baked `_SMOOTH_NORMAL` & `COLOR_0` outline masks
  - Real 16-bone multi-channel animations (`Idle`, `Attack_Lunge`, `Hit_React`) articulating Root,
    SpineFront, SpineRear, Head, AND all 4 digitigrade hydraulic legs!
"""

import importlib.util
import json
import math
import os
import numpy as np

_spec = importlib.util.spec_from_file_location(
    'build_hero_vrm', os.path.join(os.path.dirname(__file__), 'build-hero-vrm.py')
)
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)
BinBuilder = _mod.BinBuilder
read_glb = _mod.read_glb
get_accessor_array = _mod.get_accessor_array
compute_smooth_normals = _mod.compute_smooth_normals
make_color0 = _mod.make_color0
hex_to_rgb255 = _mod.hex_to_rgb255
encode_rgba_webp = _mod.encode_rgba_webp
write_glb = _mod.write_glb
make_choir_fracture_texture = _mod.make_choir_fracture_texture

BONE_SPECS_GLTF = [
    ('Root',        None, ( 0.000,  0.540,  0.000)),  # 0 -> node 1
    ('SpineFront',  0,    ( 0.000,  0.055,  0.260)),  # 1 -> node 2
    ('Head',        1,    ( 0.000,  0.085,  0.265)),  # 2 -> node 3
    ('SpineRear',   0,    ( 0.000, -0.015, -0.275)),  # 3 -> node 4
    ('LegFL_Upper', 1,    (-0.175, -0.045,  0.055)),  # 4 -> node 5
    ('LegFL_Lower', 4,    ( 0.000, -0.275, -0.075)),  # 5 -> node 6
    ('LegFL_Foot',  5,    ( 0.000, -0.260,  0.095)),  # 6 -> node 7
    ('LegFR_Upper', 1,    ( 0.175, -0.045,  0.055)),  # 7 -> node 8
    ('LegFR_Lower', 7,    ( 0.000, -0.275, -0.075)),  # 8 -> node 9
    ('LegFR_Foot',  8,    ( 0.000, -0.260,  0.095)),  # 9 -> node 10
    ('LegRL_Upper', 3,    (-0.165, -0.030, -0.045)),  # 10 -> node 11
    ('LegRL_Lower', 10,   ( 0.000, -0.255, -0.095)),  # 11 -> node 12
    ('LegRL_Foot',  11,   ( 0.000, -0.240,  0.100)),  # 12 -> node 13
    ('LegRR_Upper', 3,    ( 0.165, -0.030, -0.045)),  # 13 -> node 14
    ('LegRR_Lower', 13,   ( 0.000, -0.255, -0.095)),  # 14 -> node 15
    ('LegRR_Foot',  14,   ( 0.000, -0.240,  0.100)),  # 15 -> node 16
]


def make_rail_hound_atlas_1024():
    """
    1024x1024 hard-surface mechanical atlas:
      - TL: Matte Graphite Armor Chassis (#262A2E) with recessed panel seams & bolt rivets
      - TR: Brushed Machined Gunmetal Steel (#4D5A66) with directional CNC grain & hazard stripe accents
      - BL: Cracked Axiom Porcelain Carapace (#E9E7DF) with crisp dark panel lines, fracture hairline, & Axiom stripe
      - BR: Crimson Optical Camera Sensor & Glowing Copper-Red Rail Coils (#C8402D)
    """
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(9001)

    def paint(u0, v0, u1, v1, hx, style):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        grain = rng.normal(0, 2.5, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        if style == 'graphite':
            # Matte graphite chassis with crisp industrial recessed seams & corner rivets
            tex *= (0.84 + 0.22 * (1.0 - yy))
            seam = ((np.abs(xx - 0.25) < 0.008) | (np.abs(xx - 0.75) < 0.008) | (np.abs(yy - 0.50) < 0.008)).astype(np.float32)
            hi = ((np.abs(xx - 0.262) < 0.004) | (np.abs(yy - 0.512) < 0.004)).astype(np.float32)
            tex = tex * (1.0 - seam * 0.40) + hi * 14.0
        elif style == 'steel':
            # Directional CNC brushed steel with subtle bevel highlight
            streak = rng.normal(0, 6.5, (rh, 1, 1)).astype(np.float32)
            grad = 0.80 + 0.30 * (1.0 - np.abs(yy - 0.35))
            seam = ((np.abs(yy - 0.22) < 0.009) | (np.abs(yy - 0.78) < 0.009)).astype(np.float32)
            tex = (tex * grad + streak) * (1.0 - seam * 0.32)
        elif style == 'porcelain':
            # Axiom Directorate porcelain carapace with dark panel lines, subtle field grime, & amber-slate marking!
            tex *= (0.88 + 0.14 * (1.0 - yy))
            panel = ((np.abs(xx - 0.18) < 0.007) | (np.abs(xx - 0.82) < 0.007) | (np.abs(yy - 0.28) < 0.007) | (np.abs(yy - 0.76) < 0.007)).astype(np.float32)
            # Subtle Choir hairline crack near upper-right porcelain edge
            crack = ((xx > 0.58) & (np.abs((yy - 0.36) - 0.35 * (xx - 0.58) + 0.025 * np.sin(xx * 42.0)) < 0.006)).astype(np.float32)
            # Crisp Axiom Directorate amber-slate tactical band
            band = ((yy > 0.78) & (yy < 0.84)).astype(np.float32)
            amber = hex_to_rgb255('#B88438').astype(np.float32).reshape((1, 1, 3))
            dark = hex_to_rgb255('#282E36').astype(np.float32).reshape((1, 1, 3))
            tex = tex * (1.0 - band * 0.85) + amber * (band * 0.85)
            lines = np.clip(panel * 0.65 + crack * 0.85, 0.0, 1.0)
            tex = tex * (1.0 - lines) + dark * lines
        elif style == 'optic':
            # Glowing crimson optical sensor lens iris + dark lens ring!
            dx = (xx - 0.50) * 2.0
            dy = (yy - 0.50) * 2.0
            rad = np.sqrt(dx * dx + dy * dy)
            core = np.exp(-((rad / 0.38) ** 2)) * 85.0
            ring = ((rad > 0.68) & (rad < 0.84)).astype(np.float32)
            tex = tex + core - ring * 75.0

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#262A2E', 'graphite')
    paint(0.50, 0.00, 1.00, 0.50, '#4D5A66', 'steel')
    paint(0.00, 0.50, 0.50, 1.00, '#E9E7DF', 'porcelain')
    paint(0.50, 0.50, 1.00, 1.00, '#C8402D', 'optic')
    return atlas


def euler_xyz_to_quat(rx_deg, ry_deg, rz_deg):
    """Returns glTF [x, y, z, w] quaternion from Euler XYZ degrees."""
    rx, ry, rz = math.radians(rx_deg) * 0.5, math.radians(ry_deg) * 0.5, math.radians(rz_deg) * 0.5
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    qx = sx * cy * cz + cx * sy * sz
    qy = cx * sy * cz - sx * cy * sz
    qz = cx * cy * sz + sx * sy * cz
    qw = cx * cy * cz - sx * sy * sz
    return [float(qx), float(qy), float(qz), float(qw)]


def build_rail_hound(parts_glb_path, out_path):
    bj, bb_src = read_glb(parts_glb_path)

    # 1. Build clean canonical 16-bone glTF node hierarchy (node 0 = Root group, nodes 1..16 = bones, node 17 = Mesh)
    nodes = [{'name': 'RailHoundRoot', 'children': [1, 17]}]
    world_p = []
    name_to_jidx = {}
    for bi, (bname, par, trans) in enumerate(BONE_SPECS_GLTF):
        node_idx = bi + 1
        name_to_jidx[bname] = bi
        nodes.append({'name': bname, 'translation': [float(v) for v in trans], 'children': []})
        wp = np.array(trans, np.float32) + (world_p[par] if par is not None else np.zeros(3, np.float32))
        world_p.append(wp)
        if par is not None:
            nodes[par + 1]['children'].append(node_idx)
    for n in nodes:
        if 'children' in n and len(n['children']) == 0:
            del n['children']
    nodes.append({'name': 'RailHoundMesh', 'mesh': 0, 'skin': 0})

    # Remap Blender skin joint indices by exact bone name onto canonical 0..15 joint indices
    skin_remaps = []
    for sk in bj.get('skins', []):
        remap = np.zeros(len(sk['joints']), dtype=np.uint16)
        for bi, b_ni in enumerate(sk['joints']):
            bnm = bj['nodes'][b_ni].get('name', '')
            remap[bi] = name_to_jidx.get(bnm, 0)
        skin_remaps.append(remap)

    # Extract merged primitives per material key
    buckets = {}
    for node in bj.get('nodes', []):
        if 'mesh' not in node:
            continue
        mesh = bj['meshes'][node['mesh']]
        jremap = skin_remaps[node.get('skin', 0)] if bj.get('skins') else None
        for pr in mesh['primitives']:
            mname = bj['materials'][pr['material']].get('name', '').lower()
            if mname.startswith('body_cloth'):
                mk = 'Body_Cloth'
            elif mname.startswith('acc_metal'):
                mk = 'Acc_Metal'
            elif mname.startswith('crystal_'):
                mk = 'Crystal_Fracture'
            else:
                continue
            pos = get_accessor_array(bj, bb_src, pr['attributes']['POSITION']).astype(np.float32)
            nrm = get_accessor_array(bj, bb_src, pr['attributes']['NORMAL']).astype(np.float32)
            uv = get_accessor_array(bj, bb_src, pr['attributes']['TEXCOORD_0']).astype(np.float32)
            j0 = get_accessor_array(bj, bb_src, pr['attributes']['JOINTS_0']).astype(np.uint16)
            w0 = get_accessor_array(bj, bb_src, pr['attributes']['WEIGHTS_0']).astype(np.float32)
            if jremap is not None:
                j0 = jremap[j0]
            tris = get_accessor_array(bj, bb_src, pr['indices']).reshape((-1, 3)).astype(np.uint32)
            buckets.setdefault(mk, []).append((pos, nrm, uv, j0, w0, tris))

    bb = BinBuilder()

    # Textures & Materials (3 REQ-MDL-011 compliant materials!)
    atlas_body = encode_rgba_webp(make_rail_hound_atlas_1024(), 90)
    atlas_crys = encode_rgba_webp(make_choir_fracture_texture(), 92)
    bv_img0 = bb.add_bytes(atlas_body)
    bv_img1 = bb.add_bytes(atlas_crys)

    images = [
        {'name': 'tex_rail_hound', 'mimeType': 'image/webp', 'bufferView': bv_img0},
        {'name': 'tex_crystal_fracture', 'mimeType': 'image/webp', 'bufferView': bv_img1},
    ]
    textures = [{'source': 0, 'sampler': 0}, {'source': 1, 'sampler': 0}]
    materials = [
        {
            'name': 'Body_Cloth_RailHoundArmor',
            'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.12, 'roughnessFactor': 0.82},
            'alphaMode': 'OPAQUE',
        },
        {
            'name': 'Acc_Metal_RailHoundFrame',
            'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.60, 'roughnessFactor': 0.40},
            'alphaMode': 'OPAQUE',
        },
        {
            'name': 'Crystal_Fracture_Choir',
            'pbrMetallicRoughness': {'baseColorTexture': {'index': 1}, 'metallicFactor': 0.0, 'roughnessFactor': 0.20},
            'alphaMode': 'BLEND',
            'doubleSided': True,
        },
    ]

    # Inverse bind matrices (column-major translation = -world_p)
    ibms = np.zeros((len(BONE_SPECS_GLTF), 16), np.float32)
    for bi, wp in enumerate(world_p):
        m = np.eye(4, dtype=np.float32)
        m[3, 0:3] = -wp
        ibms[bi] = m.reshape(-1)
    ibm_acc = bb.add_accessor(ibms, 5126, 'MAT4')
    skins = [{'joints': list(range(1, len(BONE_SPECS_GLTF) + 1)), 'inverseBindMatrices': ibm_acc}]

    def emit_prim(mk, mat_idx, outline_alpha):
        ap, an, au, aj, aw, ai = [], [], [], [], [], []
        off = 0
        for p, n, u, j0, w0, t in buckets[mk]:
            ap.append(p); an.append(n); au.append(u); aj.append(j0); aw.append(w0); ai.append(t + off)
            off += len(p)
        pos, nrm, uv = np.vstack(ap), np.vstack(an), np.vstack(au)
        j0, w0, tris = np.vstack(aj), np.vstack(aw), np.vstack(ai)
        sn = compute_smooth_normals(pos, nrm)
        attrs = {
            'POSITION': bb.add_accessor(pos, 5126, 'VEC3', target=34962, include_minmax=True),
            'NORMAL': bb.add_accessor(nrm, 5126, 'VEC3', target=34962),
            '_SMOOTH_NORMAL': bb.add_accessor(sn, 5126, 'VEC3', target=34962),
            'TEXCOORD_0': bb.add_accessor(uv, 5126, 'VEC2', target=34962),
            'JOINTS_0': bb.add_accessor(j0, 5123, 'VEC4', target=34962),
            'WEIGHTS_0': bb.add_accessor(w0, 5126, 'VEC4', target=34962),
        }
        # Omit COLOR_0 on translucent Crystal_Fracture (outline=0) so glTF never multiplies alpha by 0!
        if outline_alpha > 0.0:
            c0 = make_color0(len(pos), outline_alpha)
            attrs['COLOR_0'] = bb.add_accessor(c0, 5126, 'VEC4', target=34962)
        idx_acc = bb.add_accessor(tris.reshape(-1), 5123, 'SCALAR', target=34963)
        return {'attributes': attrs, 'indices': idx_acc, 'material': mat_idx, 'mode': 4}, len(tris)

    p0, t0 = emit_prim('Body_Cloth', 0, 1.0)
    p1, t1 = emit_prim('Acc_Metal', 1, 1.0)
    p2, t2 = emit_prim('Crystal_Fracture', 2, 0.0)
    meshes = [{'name': 'RailHound', 'primitives': [p0, p1, p2]}]

    # 2. Multi-channel articulated 16-bone animations (`Idle`, `Attack_Lunge`, `Hit_React`)!
    def build_clip(name, times, tracks):
        """
        tracks: list of (bone_name, path ('translation'|'rotation'), values_list)
        """
        t_acc = bb.add_accessor(np.array(times, np.float32), 5126, 'SCALAR', include_minmax=True)
        samplers = []
        channels = []
        for bname, path, vals in tracks:
            acc_type = 'VEC4' if path == 'rotation' else 'VEC3'
            v_acc = bb.add_accessor(np.array(vals, np.float32), 5126, acc_type)
            s_idx = len(samplers)
            samplers.append({'input': t_acc, 'interpolation': 'LINEAR', 'output': v_acc})
            channels.append({'sampler': s_idx, 'target': {'node': name_to_jidx[bname] + 1, 'path': path}})
        return {'name': name, 'samplers': samplers, 'channels': channels}

    Q = euler_xyz_to_quat
    # Idle (1.6s loop): predatory breathing crouch + subtle head radar sweep + gentle knee flex!
    anim_idle = build_clip('Idle', [0.0, 0.4, 0.8, 1.2, 1.6], [
        ('Root', 'translation', [[0, 0.540, 0], [0, 0.518, 0.012], [0, 0.510, 0.018], [0, 0.526, 0.008], [0, 0.540, 0]]),
        ('Root', 'rotation',    [Q(0,0,0), Q(2.5,0,0), Q(3.5,0,0), Q(1.5,0,0), Q(0,0,0)]),
        ('Head', 'rotation',    [Q(-4,0,0), Q(-2,8,-3), Q(2,4,0), Q(-2,-8,3), Q(-4,0,0)]),
        ('SpineFront', 'rotation', [Q(0,0,0), Q(3,0,0), Q(4,0,0), Q(2,0,0), Q(0,0,0)]),
        ('LegFL_Upper', 'rotation', [Q(0,0,0), Q(-8,0,0), Q(-11,0,0), Q(-5,0,0), Q(0,0,0)]),
        ('LegFL_Lower', 'rotation', [Q(0,0,0), Q(14,0,0), Q(18,0,0), Q(9,0,0), Q(0,0,0)]),
        ('LegFL_Foot',  'rotation', [Q(0,0,0), Q(-6,0,0), Q(-7,0,0), Q(-4,0,0), Q(0,0,0)]),
        ('LegFR_Upper', 'rotation', [Q(0,0,0), Q(-8,0,0), Q(-11,0,0), Q(-5,0,0), Q(0,0,0)]),
        ('LegFR_Lower', 'rotation', [Q(0,0,0), Q(14,0,0), Q(18,0,0), Q(9,0,0), Q(0,0,0)]),
        ('LegFR_Foot',  'rotation', [Q(0,0,0), Q(-6,0,0), Q(-7,0,0), Q(-4,0,0), Q(0,0,0)]),
        ('LegRL_Upper', 'rotation', [Q(0,0,0), Q(-7,0,0), Q(-10,0,0), Q(-4,0,0), Q(0,0,0)]),
        ('LegRL_Lower', 'rotation', [Q(0,0,0), Q(12,0,0), Q(16,0,0), Q(7,0,0), Q(0,0,0)]),
        ('LegRR_Upper', 'rotation', [Q(0,0,0), Q(-7,0,0), Q(-10,0,0), Q(-4,0,0), Q(0,0,0)]),
        ('LegRR_Lower', 'rotation', [Q(0,0,0), Q(12,0,0), Q(16,0,0), Q(7,0,0), Q(0,0,0)]),
    ])

    # Attack_Lunge (0.72s): deep coiled anticipation -> explosive predatory pounce -> damped land!
    anim_lunge = build_clip('Attack_Lunge', [0.0, 0.20, 0.38, 0.56, 0.72], [
        ('Root', 'translation', [[0, 0.540, 0], [0, 0.430, -0.16], [0, 0.640, 0.46], [0, 0.495, 0.12], [0, 0.540, 0]]),
        ('Root', 'rotation',    [Q(0,0,0), Q(14,0,0), Q(-16,0,0), Q(8,0,0), Q(0,0,0)]),
        ('Head', 'rotation',    [Q(0,0,0), Q(-16,0,0), Q(12,0,0), Q(-6,0,0), Q(0,0,0)]),
        ('LegFL_Upper', 'rotation', [Q(0,0,0), Q(-28,0,0), Q(38,0,0), Q(-12,0,0), Q(0,0,0)]),
        ('LegFL_Lower', 'rotation', [Q(0,0,0), Q(42,0,0), Q(-18,0,0), Q(22,0,0), Q(0,0,0)]),
        ('LegFR_Upper', 'rotation', [Q(0,0,0), Q(-28,0,0), Q(32,0,0), Q(-12,0,0), Q(0,0,0)]),
        ('LegFR_Lower', 'rotation', [Q(0,0,0), Q(42,0,0), Q(-14,0,0), Q(22,0,0), Q(0,0,0)]),
        ('LegRL_Upper', 'rotation', [Q(0,0,0), Q(-24,0,0), Q(-42,0,0), Q(-10,0,0), Q(0,0,0)]),
        ('LegRL_Lower', 'rotation', [Q(0,0,0), Q(36,0,0), Q(18,0,0), Q(16,0,0), Q(0,0,0)]),
        ('LegRR_Upper', 'rotation', [Q(0,0,0), Q(-24,0,0), Q(-42,0,0), Q(-10,0,0), Q(0,0,0)]),
        ('LegRR_Lower', 'rotation', [Q(0,0,0), Q(36,0,0), Q(18,0,0), Q(16,0,0), Q(0,0,0)]),
    ])

    # Hit_React (0.44s): sharp stagger back + front legs rear + head recoil whip!
    anim_hit = build_clip('Hit_React', [0.0, 0.12, 0.28, 0.44], [
        ('Root', 'translation', [[0, 0.540, 0], [0, 0.495, -0.18], [0, 0.515, -0.06], [0, 0.540, 0]]),
        ('Root', 'rotation',    [Q(0,0,0), Q(-14,6,4), Q(-5,2,1), Q(0,0,0)]),
        ('Head', 'rotation',    [Q(0,0,0), Q(-18,-22,-10), Q(-6,-8,-3), Q(0,0,0)]),
        ('LegFL_Upper', 'rotation', [Q(0,0,0), Q(22,0,0), Q(8,0,0), Q(0,0,0)]),
        ('LegFR_Upper', 'rotation', [Q(0,0,0), Q(18,0,0), Q(6,0,0), Q(0,0,0)]),
        ('LegRL_Upper', 'rotation', [Q(0,0,0), Q(-18,0,0), Q(-8,0,0), Q(0,0,0)]),
        ('LegRL_Lower', 'rotation', [Q(0,0,0), Q(28,0,0), Q(12,0,0), Q(0,0,0)]),
        ('LegRR_Upper', 'rotation', [Q(0,0,0), Q(-18,0,0), Q(-8,0,0), Q(0,0,0)]),
        ('LegRR_Lower', 'rotation', [Q(0,0,0), Q(28,0,0), Q(12,0,0), Q(0,0,0)]),
    ])

    out_json = {
        'asset': {'version': '2.0', 'generator': 'AiznZero RouteC Hard-Surface Construct Builder'},
        'scene': 0,
        'scenes': [{'nodes': [0]}],
        'nodes': nodes,
        'skins': skins,
        'meshes': meshes,
        'materials': materials,
        'textures': textures,
        'images': images,
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'animations': [anim_idle, anim_lunge, anim_hit],
        'accessors': bb.accessors,
        'bufferViews': bb.buffer_views,
        'buffers': [{'byteLength': len(bb.buf)}],
    }

    write_glb(out_path, out_json, bytes(bb.buf))
    total_tris = t0 + t1 + t2
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f'[build-rail-hound] enemy_rail_hound.glb | tris={total_tris} | prims=3 | mats={len(materials)} | anims=3 | size={size_kb:.1f} KB')


if __name__ == '__main__':
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    parts_glb = os.path.join(root, 'assets-raw', 'models', 'generated', 'enemy_rail_hound_parts.glb')
    out_glb = os.path.join(root, 'assets-raw', 'models', 'enemy_rail_hound.glb')
    build_rail_hound(parts_glb, out_glb)
