#!/usr/bin/env python3
"""
Blender 5.3 Procedural Architectural & Stylized Environment Kit for Aizn Zero: Crossphase.
Builds clean beveled, UV-mapped, vertex-AO-baked modular .glb environment packs
with minimal draw calls (meshes merged by logical setpiece group).
"""

import math
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_mat(name, rgba=(0.6, 0.6, 0.6, 1.0), roughness=0.82, metallic=0.1):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def make_palette_materials():
    """Standard Env_* material slots mapped automatically by EnvironmentAssetLoader.ts."""
    return {
        "concrete": get_mat("Env_Concrete", (0.72, 0.72, 0.70, 1.0), 0.88, 0.06),
        "porcelain": get_mat("Env_Porcelain", (0.91, 0.90, 0.87, 1.0), 0.70, 0.08),
        "brick": get_mat("Env_Brick", (0.42, 0.27, 0.22, 1.0), 0.90, 0.04),
        "basalt": get_mat("Env_Basalt", (0.34, 0.30, 0.34, 1.0), 0.86, 0.08),
        "steel": get_mat("Env_Steel", (0.28, 0.32, 0.36, 1.0), 0.56, 0.52),
        "rust": get_mat("Env_RustSteel", (0.44, 0.32, 0.27, 1.0), 0.78, 0.32),
        "timber": get_mat("Env_Timber", (0.44, 0.33, 0.25, 1.0), 0.84, 0.05),
        "brass": get_mat("Env_Brass", (0.69, 0.54, 0.29, 1.0), 0.36, 0.72),
        "vellum": get_mat("Env_Vellum", (0.93, 0.91, 0.85, 1.0), 0.88, 0.02),
        "sandbag": get_mat("Env_Sandbag", (0.72, 0.68, 0.60, 1.0), 0.92, 0.02),
        "blueprint": get_mat("Env_Blueprint", (0.85, 0.84, 0.80, 1.0), 0.84, 0.04),
        "glass": get_mat("Env_Glass", (0.62, 0.72, 0.78, 0.5), 0.18, 0.10),
        "crystal": get_mat("Env_Crystal", (0.62, 0.17, 0.24, 1.0), 0.22, 0.18),
        "facade_axiom": get_mat("Env_Facade_Axiom", (0.48, 0.54, 0.60, 1.0), 0.88, 0.10),
        "facade_rite": get_mat("Env_Facade_Rite", (0.40, 0.35, 0.39, 1.0), 0.90, 0.08),
        "horizon": get_mat("Env_Horizon", (0.30, 0.35, 0.44, 1.0), 0.94, 0.05),
        "window_dusk": get_mat("Env_Window_Dusk", (0.36, 0.44, 0.58, 1.0), 0.40, 0.0),
        "window_warm": get_mat("Env_Window_Warm", (0.90, 0.66, 0.42, 1.0), 0.40, 0.0),
        "emissive_amber": get_mat("Env_Emissive_Amber", (0.96, 0.64, 0.28, 1.0), 0.20, 0.0),
        "emissive_teal": get_mat("Env_Emissive_Teal", (0.20, 0.62, 0.56, 1.0), 0.20, 0.0),
        "emissive_crimson": get_mat("Env_Emissive_Crimson", (0.72, 0.18, 0.24, 1.0), 0.20, 0.0),
        "emissive_seam": get_mat("Env_Emissive_Seam", (0.82, 0.78, 0.95, 1.0), 0.20, 0.0),
    }


def _to_blender_pos(x, y, z):
    """Converts Three.js Y-up (x, y, z) to Blender Z-up (x, -z, y) so glTF export_yup=True matches 1:1."""
    return Vector((x, -z, y))


def _ensure_mat_slot(mesh, mat):
    for idx, m in enumerate(mesh.materials):
        if m == mat:
            return idx
    mesh.materials.append(mat)
    return len(mesh.materials) - 1


class MeshBuilder:
    """Accumulates clean architectural geometry into a single multi-material BMesh for minimal draw calls."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.materials = []
        self.mat_index = {}

    def mat_idx(self, mat):
        if mat.name not in self.mat_index:
            self.mat_index[mat.name] = len(self.materials)
            self.materials.append(mat)
        return self.mat_index[mat.name]

    def _assign_mat(self, geom_faces, mat):
        idx = self.mat_idx(mat)
        for f in geom_faces:
            if f.is_valid:
                f.material_index = idx
                f.smooth = False

    def add_box(self, size, center, mat, rot_y=0.0, rot_x=0.0, rot_z=0.0, bevel=0.0):
        """Adds an oriented box in Three.js Y-up coordinates (w, h, d) at (x, y, z)."""
        w, h, d = size
        bx, by, bz = _to_blender_pos(*center)
        # Scale in Blender Z-up: X=w, Y=d, Z=h
        scale_mat = Matrix.Diagonal((w, d, h, 1.0))
        # Map Three.js Euler (rot_x, rot_y, rot_z) into Blender Z-up
        rot_mat = (
            Euler((rot_x, -rot_z, rot_y), "XYZ").to_matrix().to_4x4()
        )
        xform = Matrix.Translation((bx, by, bz)) @ rot_mat @ scale_mat
        ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=xform)
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        if bevel > 0.0:
            edges = list({e for f in faces for e in f.edges})
            b_ret = bmesh.ops.bevel(
                self.bm,
                geom=edges,
                offset=bevel,
                segments=1,
                affect="EDGES",
                clamp_overlap=True,
            )
            faces = [f for f in faces if f.is_valid] + [
                f for f in b_ret.get("faces", []) if f.is_valid
            ]
        self._assign_mat(faces, mat)
        return faces

    def add_cylinder(
        self,
        radius_bottom,
        radius_top,
        height,
        center,
        mat,
        segments=10,
        rot_x=0.0,
        rot_y=0.0,
        rot_z=0.0,
        smooth=True,
    ):
        bx, by, bz = _to_blender_pos(*center)
        rot_mat = Euler((rot_x, -rot_z, rot_y), "XYZ").to_matrix().to_4x4()
        xform = Matrix.Translation((bx, by, bz)) @ rot_mat
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius_bottom,
            radius2=radius_top,
            depth=height,
            matrix=xform,
        )
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        self._assign_mat(faces, mat)
        if smooth:
            for f in faces:
                if abs(f.normal.z) < 0.85:
                    f.smooth = True
        return faces

    def add_strut(self, p0, p1, thickness, mat, sections=4):
        """Creates a beam/cable/brace connecting Three.js Y-up points p0 -> p1."""
        v0 = _to_blender_pos(*p0)
        v1 = _to_blender_pos(*p1)
        diff = v1 - v0
        length = diff.length
        if length < 1e-4:
            return
        mid = (v0 + v1) * 0.5
        quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
        xform = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
        if sections == 4:
            scale_mat = Matrix.Diagonal((thickness, thickness, length, 1.0))
            ret = bmesh.ops.create_cube(self.bm, size=1.0, matrix=xform @ scale_mat)
        else:
            ret = bmesh.ops.create_cone(
                self.bm,
                cap_ends=True,
                cap_tris=False,
                segments=sections,
                radius1=thickness * 0.5,
                radius2=thickness * 0.5,
                depth=length,
                matrix=xform,
            )
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        self._assign_mat(faces, mat)
        if sections > 4:
            for f in faces:
                f.smooth = True

    def add_truss_span(self, p0, p1, width, height, segments, chord_t, mat, brace_mat=None):
        """Builds an architectural 3D steel lattice truss beam with diagonal X-bracing."""
        b_mat = brace_mat or mat
        v0 = Vector(p0)
        v1 = Vector(p1)
        axis = v1 - v0
        length = axis.length
        if length < 1e-3:
            return
        fwd = axis.normalized()
        up = Vector((0, 1, 0))
        if abs(fwd.dot(up)) > 0.96:
            up = Vector((0, 0, 1))
        right = fwd.cross(up).normalized()
        up = right.cross(fwd).normalized()

        hw = width * 0.5
        hh = height * 0.5
        corners = [
            (-hw, -hh),
            (hw, -hh),
            (hw, hh),
            (-hw, hh),
        ]
        # 4 longitudinal main chords
        for cx, cy in corners:
            off = right * cx + up * cy
            self.add_strut(v0 + off, v1 + off, chord_t, mat)

        # Cross frames & alternating diagonals per bay
        for i in range(segments + 1):
            t = i / segments
            pt = v0.lerp(v1, t)
            pts = [pt + right * cx + up * cy for cx, cy in corners]
            for c_i in range(4):
                self.add_strut(pts[c_i], pts[(c_i + 1) % 4], chord_t * 0.72, b_mat)
            if i < segments:
                pt_n = v0.lerp(v1, (i + 1) / segments)
                pts_n = [pt_n + right * cx + up * cy for cx, cy in corners]
                # Diagonal web braces on front & back faces
                if i % 2 == 0:
                    self.add_strut(pts[0], pts_n[3], chord_t * 0.62, b_mat)
                    self.add_strut(pts[1], pts_n[2], chord_t * 0.62, b_mat)
                else:
                    self.add_strut(pts[3], pts_n[0], chord_t * 0.62, b_mat)
                    self.add_strut(pts[2], pts_n[1], chord_t * 0.62, b_mat)

    def add_catenary_cable(self, p0, p1, sag, thickness, segments, mat):
        """Adds a naturally sagging draped power cable or hanging chain."""
        v0 = Vector(p0)
        v1 = Vector(p1)
        prev = v0
        for i in range(1, segments + 1):
            t = i / segments
            pt = v0.lerp(v1, t)
            pt.y -= 4.0 * sag * t * (1.0 - t)
            self.add_strut(prev, pt, thickness, mat, sections=6)
            prev = pt

    def add_arched_bridge(
        self,
        center,
        length,
        width,
        deck_y,
        spans,
        pier_depth,
        mat_stone,
        mat_steel,
        rot_y=0.0,
    ):
        """Builds a multi-span stone & steel arched canal bridge with piers and parapet."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            wx = cx + lx * cos_r + lz * sin_r
            wz = cz - lx * sin_r + lz * cos_r
            return (wx, cy + ly, wz)

        # Top bridge roadway deck + side parapets
        self.add_box((length, 0.75, width), to_world(0, deck_y, 0), mat_stone, rot_y=rot_y, bevel=0.08)
        self.add_box((length, 0.65, 0.28), to_world(0, deck_y + 0.68, width * 0.45), mat_stone, rot_y=rot_y)
        self.add_box((length, 0.65, 0.28), to_world(0, deck_y + 0.68, -width * 0.45), mat_stone, rot_y=rot_y)
        self.add_box((length, 0.14, 0.14), to_world(0, deck_y + 1.06, width * 0.45), mat_steel, rot_y=rot_y)

        span_len = length / spans
        for s in range(spans + 1):
            lx = -length * 0.5 + s * span_len
            # Heavy stone pier dropping into canal water
            self.add_box(
                (1.6, pier_depth, width * 1.12),
                to_world(lx, deck_y - pier_depth * 0.5, 0),
                mat_stone,
                rot_y=rot_y,
                bevel=0.1,
            )
            # Decorative pier cap / lantern plinth
            self.add_box(
                (1.9, 1.35, width * 1.18),
                to_world(lx, deck_y + 0.45, 0),
                mat_stone,
                rot_y=rot_y,
                bevel=0.08,
            )
            if s < spans:
                # Curved steel/stone arch ribs beneath each span
                arch_segs = 8
                arch_rise = min(3.4, span_len * 0.24)
                for a_i in range(arch_segs):
                    t0 = a_i / arch_segs
                    t1 = (a_i + 1) / arch_segs
                    x0 = lx + 0.7 + t0 * (span_len - 1.4)
                    x1 = lx + 0.7 + t1 * (span_len - 1.4)
                    y0 = deck_y - arch_rise - 0.35 + math.sin(t0 * math.pi) * arch_rise
                    y1 = deck_y - arch_rise - 0.35 + math.sin(t1 * math.pi) * arch_rise
                    for z_off in (-width * 0.42, width * 0.42):
                        self.add_strut(to_world(x0, y0, z_off), to_world(x1, y1, z_off), 0.34, mat_steel)
                        # Spandrel vertical strut up to deck
                        if a_i in (2, 4, 6):
                            self.add_strut(to_world(x0, y0, z_off), to_world(x0, deck_y - 0.3, z_off), 0.16, mat_steel)

    def add_arched_truss_bridge(self, center, length, width, deck_y, mat_steel, mat_stone, rot_y=0.0):
        """Builds the iconic C1 Cinder Canal steel arch-truss bridge (matches keypaint-C1)."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (cx + lx * cos_r + lz * sin_r, cy + ly, cz - lx * sin_r + lz * cos_r)

        # Bridge deck & abutment piers
        self.add_box((length, 0.9, width), to_world(0, deck_y, 0), mat_steel, rot_y=rot_y)
        for sx in (-length * 0.46, length * 0.46):
            self.add_box((3.2, 9.5, width * 1.25), to_world(sx, deck_y - 4.2, 0), mat_stone, rot_y=rot_y, bevel=0.14)

        # Arched overhead steel truss chords (bowstring truss)
        segs = 10
        arch_span = length * 0.84
        arch_h = 6.2
        for z_off in (-width * 0.46, width * 0.46):
            prev_top = None
            prev_bot = None
            for i in range(segs + 1):
                t = i / segs
                lx = -arch_span * 0.5 + t * arch_span
                ty = deck_y + 1.0 + math.sin(t * math.pi) * arch_h
                by = deck_y + 0.45
                p_top = to_world(lx, ty, z_off)
                p_bot = to_world(lx, by, z_off)
                self.add_strut(p_bot, p_top, 0.24, mat_steel)
                if prev_top is not None:
                    self.add_strut(prev_top, p_top, 0.36, mat_steel)
                    if i % 2 == 0:
                        self.add_strut(prev_bot, p_top, 0.20, mat_steel)
                    else:
                        self.add_strut(prev_top, p_bot, 0.20, mat_steel)
                prev_top = p_top
                prev_bot = p_bot

        # Top lateral wind bracing connecting left/right arches
        for i in range(2, segs - 1, 2):
            t = i / segs
            lx = -arch_span * 0.5 + t * arch_span
            ty = deck_y + 1.0 + math.sin(t * math.pi) * arch_h
            self.add_strut(
                to_world(lx, ty, -width * 0.46),
                to_world(lx, ty, width * 0.46),
                0.24,
                mat_steel,
            )

    def add_severed_pylon(self, center, height, base_w, mat_steel, mat_concrete, mat_ember, rot_y=0.0):
        """Builds the iconic Severed Pylon 3 landmark: 4-legged curved lattice tower with jagged broken crown."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (cx + lx * cos_r + lz * sin_r, cy + ly, cz - lx * sin_r + lz * cos_r)

        # Massive concrete foundation pedestals
        hw = base_w * 0.5
        for sx in (-1, 1):
            for sz in (-1, 1):
                self.add_box(
                    (base_w * 0.28, 3.2, base_w * 0.28),
                    to_world(sx * hw * 0.9, 1.2, sz * hw * 0.9),
                    mat_concrete,
                    rot_y=rot_y,
                    bevel=0.15,
                )

        # Tapered 4-leg lattice spine rising in 7 tiers (curving smoothly inward like Eiffel/industrial pylon)
        tiers = 7
        tier_pts = []
        for i in range(tiers + 1):
            t = i / tiers
            y = t * height
            # Exponential flare at base -> solid upper core
            r = base_w * (0.5 * ((1.0 - t) ** 1.45) + 0.16)
            ring = [
                to_world(-r, y, -r),
                to_world(r, y, -r),
                to_world(r, y, r),
                to_world(-r, y, r),
            ]
            tier_pts.append((y, r, ring))

        for i in range(tiers):
            y0, r0, ring0 = tier_pts[i]
            y1, r1, ring1 = tier_pts[i + 1]
            leg_t = 0.72 - i * 0.05
            for c in range(4):
                self.add_strut(ring0[c], ring1[c], leg_t, mat_steel)
                # Horizontal ring beam
                self.add_strut(ring1[c], ring1[(c + 1) % 4], leg_t * 0.58, mat_steel)
                # X-bracing on each side face
                self.add_strut(ring0[c], ring1[(c + 1) % 4], leg_t * 0.34, mat_steel)
                self.add_strut(ring0[(c + 1) % 4], ring1[c], leg_t * 0.34, mat_steel)

            # Mid-level concrete observation / damping collar decks
            if i in (2, 4):
                self.add_box(
                    (r1 * 2.35, 1.25, r1 * 2.35),
                    to_world(0, y1, 0),
                    mat_concrete,
                    rot_y=rot_y,
                    bevel=0.12,
                )

        # Solid damaged upper armored shaft core (levels 3 -> 7)
        core_r = base_w * 0.30
        self.add_box(
            (core_r * 1.45, height * 0.56, core_r * 1.45),
            to_world(0, height * 0.68, 0),
            mat_concrete,
            rot_y=rot_y,
            bevel=0.14,
        )

        # Jagged severed crown steel ribs & subtle fracture ember core at summit
        top_y = height
        crown_spires = [
            (-core_r * 0.65, 3.8, -core_r * 0.45, 0.22),
            (core_r * 0.55, 2.9, -core_r * 0.55, -0.18),
            (core_r * 0.60, 4.4, core_r * 0.45, 0.14),
            (-core_r * 0.50, 2.2, core_r * 0.55, -0.25),
        ]
        for sx, sh, sz, tilt in crown_spires:
            self.add_box(
                (0.75, sh, 0.75),
                to_world(sx, top_y + sh * 0.42, sz),
                mat_steel,
                rot_y=rot_y + tilt,
                rot_x=tilt * 0.6,
            )
        # Bent broken steel girders jutting from the severed break
        self.add_strut(
            to_world(-core_r * 0.7, top_y - 0.6, 0.2),
            to_world(core_r * 1.5, top_y + 1.4, -0.4),
            0.38,
            mat_steel,
        )
        self.add_strut(
            to_world(core_r * 0.5, top_y - 1.2, -0.3),
            to_world(-core_r * 1.4, top_y + 0.9, 0.5),
            0.32,
            mat_steel,
        )
        # Subtle glowing fracture seam inside the broken top
        self.add_box(
            (core_r * 0.55, 0.55, core_r * 0.55),
            to_world(0.2, top_y + 0.2, 0),
            mat_ember,
            rot_y=rot_y + 0.4,
        )

    def add_gothic_cathedral(self, center, scale, mat_stone, mat_steel, mat_window, rot_y=0.0):
        """Builds a Crimson Rite Gothic cathedral cluster with twin spires & flying buttresses."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (
                cx + (lx * cos_r + lz * sin_r) * scale,
                cy + ly * scale,
                cz + (-lx * sin_r + lz * cos_r) * scale,
            )

        # Nave main body + pitched roof
        self.add_box((8.5 * scale, 11.0 * scale, 14.0 * scale), to_world(0, 5.5, 0), mat_stone, rot_y=rot_y, bevel=0.1)
        self.add_box((6.2 * scale, 3.6 * scale, 13.6 * scale), to_world(0, 12.2, 0), mat_steel, rot_y=rot_y, bevel=0.08)

        # Primary bell tower + pointed Gothic spire
        self.add_box((4.4 * scale, 17.5 * scale, 4.4 * scale), to_world(-2.4, 8.75, 4.2), mat_stone, rot_y=rot_y, bevel=0.1)
        self.add_cylinder(
            2.1 * scale,
            0.12 * scale,
            10.5 * scale,
            to_world(-2.4, 22.4, 4.2),
            mat_steel,
            segments=6,
            smooth=False,
        )
        # Secondary side spire
        self.add_box((3.0 * scale, 13.5 * scale, 3.0 * scale), to_world(3.2, 6.75, 2.0), mat_stone, rot_y=rot_y, bevel=0.08)
        self.add_cylinder(
            1.45 * scale,
            0.1 * scale,
            7.2 * scale,
            to_world(3.2, 16.8, 2.0),
            mat_steel,
            segments=6,
            smooth=False,
        )
        # Flying buttress ribs along side wall
        for bz in (-4.5, -1.5, 1.5, 4.5):
            self.add_box((1.2 * scale, 9.0 * scale, 1.1 * scale), to_world(-5.4, 4.5, bz), mat_stone, rot_y=rot_y)
            self.add_strut(to_world(-5.2, 8.6, bz), to_world(-3.9, 10.6, bz), 0.55 * scale, mat_stone)
            # Warm tall lancet window glow
            self.add_box((0.25 * scale, 3.8 * scale, 0.9 * scale), to_world(-4.35, 6.2, bz), mat_window, rot_y=rot_y)

    def add_brutalist_complex(self, center, scale, mat_facade, mat_concrete, mat_steel, rot_y=0.0):
        """Builds an Axiom Directorate stepped brutalist tower complex with skybridges."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (
                cx + (lx * cos_r + lz * sin_r) * scale,
                cy + ly * scale,
                cz + (-lx * sin_r + lz * cos_r) * scale,
            )

        # Heavy podium base
        self.add_box((12.0 * scale, 7.5 * scale, 9.0 * scale), to_world(0, 3.75, 0), mat_concrete, rot_y=rot_y, bevel=0.14)
        # Main vertical slab tower
        self.add_box((6.8 * scale, 22.0 * scale, 6.5 * scale), to_world(-1.5, 11.0, -0.5), mat_facade, rot_y=rot_y, bevel=0.12)
        # Cantilevered upper brutalist command block (iconic silhouette from keypaint-C0)
        self.add_box((9.8 * scale, 4.4 * scale, 6.2 * scale), to_world(-1.2, 18.2, 0.4), mat_concrete, rot_y=rot_y, bevel=0.12)
        # Secondary adjacent tower + elevated skybridge
        self.add_box((5.2 * scale, 15.5 * scale, 5.4 * scale), to_world(6.8, 7.75, 1.0), mat_facade, rot_y=rot_y, bevel=0.12)
        self.add_box((6.5 * scale, 2.2 * scale, 2.8 * scale), to_world(3.2, 12.4, 0.4), mat_concrete, rot_y=rot_y, bevel=0.08)
        # Roof antennae & vent housings
        self.add_box((2.4 * scale, 1.8 * scale, 2.2 * scale), to_world(-1.5, 22.8, -0.5), mat_steel, rot_y=rot_y)
        self.add_cylinder(0.14 * scale, 0.06 * scale, 4.8 * scale, to_world(-2.4, 25.5, -0.5), mat_steel, segments=6)

    def add_harbor_crane(self, center, scale, mat_steel, mat_rust, mat_beacon, rot_y=0.0):
        """Builds an industrial Cinder Canal harbor jib crane."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (
                cx + (lx * cos_r + lz * sin_r) * scale,
                cy + ly * scale,
                cz + (-lx * sin_r + lz * cos_r) * scale,
            )

        # A-frame base legs
        for sx in (-1.2, 1.2):
            for sz in (-1.2, 1.2):
                self.add_strut(to_world(sx, 0, sz), to_world(sx * 0.45, 4.5, sz * 0.45), 0.28 * scale, mat_rust)
        # Control cab housing
        self.add_box((2.2 * scale, 2.1 * scale, 2.4 * scale), to_world(0, 5.4, 0), mat_steel, rot_y=rot_y, bevel=0.08)
        # Angled lattice jib boom
        self.add_truss_span(
            to_world(0, 6.2, 0),
            to_world(8.5, 13.8, 0),
            0.9 * scale,
            0.9 * scale,
            5,
            0.16 * scale,
            mat_rust,
            mat_steel,
        )
        # Counterweight back arm + hanging hoist cable
        self.add_strut(to_world(0, 6.2, 0), to_world(-3.2, 7.6, 0), 0.32 * scale, mat_steel)
        self.add_box((1.4 * scale, 1.0 * scale, 1.6 * scale), to_world(-3.2, 7.2, 0), mat_rust, rot_y=rot_y)
        self.add_strut(to_world(8.2, 13.5, 0), to_world(8.2, 6.5, 0), 0.08 * scale, mat_steel)
        self.add_box((0.28 * scale, 0.28 * scale, 0.28 * scale), to_world(8.5, 14.2, 0), mat_beacon, rot_y=rot_y)

    def add_sandbag_cluster(self, center, count, mat, rot_y=0.0):
        """Builds a grounded stacked sandbag barricade cluster."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (cx + lx * cos_r + lz * sin_r, cy + ly, cz - lx * sin_r + lz * cos_r)

        rows = max(1, count // 3)
        for r in range(rows):
            n = max(2, 4 - r)
            for i in range(n):
                lx = (i - (n - 1) * 0.5) * 0.56 + (r % 2) * 0.14
                ly = 0.14 + r * 0.24
                lz = (i % 2) * 0.06
                self.add_box(
                    (0.54, 0.24, 0.34),
                    to_world(lx, ly, lz),
                    mat,
                    rot_y=rot_y + ((i - 1) * 0.07),
                    bevel=0.07,
                )

    def add_gothic_arch(self, center, width, height, depth, thickness, mat_stone, mat_trim, rot_y=0.0):
        """Builds a genuine pointed Gothic arch bay with moulded piers & ribs."""
        cx, cy, cz = center
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def to_world(lx, ly, lz):
            return (cx + lx * cos_r + lz * sin_r, cy + ly, cz - lx * sin_r + lz * cos_r)

        spring_y = height * 0.60
        hw = width * 0.5
        # Left & right vertical moulded piers
        for sx in (-1, 1):
            self.add_box((thickness, spring_y, depth), to_world(sx * hw, spring_y * 0.5, 0), mat_stone, rot_y=rot_y, bevel=0.06)
            self.add_box((thickness * 1.25, 0.45, depth * 1.2), to_world(sx * hw, 0.22, 0), mat_stone, rot_y=rot_y, bevel=0.05)
            self.add_box((thickness * 1.2, 0.32, depth * 1.15), to_world(sx * hw, spring_y, 0), mat_trim, rot_y=rot_y, bevel=0.04)

        # Pointed Gothic arch curve meeting at apex (0, height, 0)
        segs = 6
        for sx in (-1, 1):
            prev = to_world(sx * hw, spring_y, 0)
            for i in range(1, segs + 1):
                t = i / segs
                # Pointed ogive arc profile
                lx = sx * hw * math.cos(t * math.pi * 0.5)
                ly = spring_y + (height - spring_y) * math.sin(t * math.pi * 0.5) ** 0.78
                curr = to_world(lx, ly, 0)
                self.add_strut(prev, curr, thickness * 0.85, mat_stone)
                self.add_strut(
                    to_world(lx, ly, depth * 0.36),
                    to_world(lx, ly, -depth * 0.36),
                    thickness * 0.35,
                    mat_trim,
                )
                prev = curr

    def add_ring_structure(self, center, radius, thickness, segments, mat_main, mat_accent, is_hex=False, tilt_x=0.0, tilt_z=0.0):
        """Builds a giant Axiom hexagonal collider ring or Rite runic astrolabe ring."""
        cx, cy, cz = center
        rot_m = Euler((tilt_x, 0.0, tilt_z), "XYZ").to_matrix()

        def to_world(lx, ly, lz):
            v = rot_m @ Vector((lx, ly, lz))
            return (cx + v.x, cy + v.y, cz + v.z)

        n = 6 if is_hex else segments
        outer_r = radius
        inner_r = radius - thickness * 1.85
        for i in range(n):
            a0 = (i / n) * math.pi * 2.0
            a1 = ((i + 1) / n) * math.pi * 2.0
            p0_o = to_world(math.cos(a0) * outer_r, math.sin(a0) * outer_r, 0)
            p1_o = to_world(math.cos(a1) * outer_r, math.sin(a1) * outer_r, 0)
            p0_i = to_world(math.cos(a0) * inner_r, math.sin(a0) * inner_r, 0)
            p1_i = to_world(math.cos(a1) * inner_r, math.sin(a1) * inner_r, 0)
            self.add_strut(p0_o, p1_o, thickness, mat_main)
            self.add_strut(p0_i, p1_i, thickness * 0.65, mat_accent)
            # Radial ribs & diagonal braces
            self.add_strut(p0_i, p0_o, thickness * 0.55, mat_main)
            self.add_strut(p0_i, p1_o, thickness * 0.32, mat_accent)

    def build_object(self, uv_scale=0.32, bake_ao=True, ao_floor_y=0.0):
        """Finalizes BMesh into a Blender Object with box UVs and baked vertex AO in COLOR_0."""
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)

        # World-space triplanar box UV projection so architectural textures tile cleanly
        uv_layer = self.bm.loops.layers.uv.verify()
        for f in self.bm.faces:
            n = f.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for loop in f.loops:
                co = loop.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x * uv_scale, co.y * uv_scale
                elif ax >= ay and ax >= az:
                    u, v = co.y * uv_scale, co.z * uv_scale
                else:
                    u, v = co.x * uv_scale, co.z * uv_scale
                loop[uv_layer].uv = (u, v)

        mesh = bpy.data.meshes.new(self.name)
        for m in self.materials:
            mesh.materials.append(m)
        self.bm.to_mesh(mesh)
        self.bm.free()

        # Bake fast, stylized architectural vertex AO (height contact darkening + downward face shade + crevice contrast)
        if bake_ao and len(mesh.vertices) > 0:
            col_attr = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
            verts = mesh.vertices
            for poly in mesh.polygons:
                nz = poly.normal.z  # Blender Z is Three.js Y (up)
                sky_fac = 0.78 + 0.22 * max(-1.0, min(1.0, nz))
                for li in poly.loop_indices:
                    v = verts[mesh.loops[li].vertex_index]
                    # Subtle ground contact darkening near floor_y
                    h = max(0.0, v.co.z - ao_floor_y)
                    ground_ao = 0.70 + 0.30 * min(1.0, h / 1.4)
                    # Slight bevel/edge highlight variation
                    ao = max(0.52, min(1.0, sky_fac * ground_ao))
                    col_attr.data[li].color = (ao, ao * 0.99, ao * 1.01, 1.0)

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_vertex_color="ACTIVE",
        export_materials="EXPORT",
    )
    print(f"[blender_env_kit] Exported {filepath}")
