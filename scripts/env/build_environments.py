#!/usr/bin/env python3
"""
Builds all 5 modular Blender 5.3 environment .glb kits for Aizn Zero: Crossphase:
  1. env_c0_pylon3.glb      (C0 Title Overlook: Severed Pylon 3 + divided New Meridian skyline)
  2. env_c0b_safehouse.glb  (C0b Seam Safehouse: Cinder Canal Tram Depot interior + 4 hero corners)
  3. env_kit_axiom.glb      (C1 Axiom Yard, C2 Mag-Rail Conduit, C4 Iron Spire Bastion, C6 Vector Plaza)
  4. env_kit_rite.glb       (C3 Salt-Rune Vault, C5 Cursed Gallery of St. Ash)
  5. env_kit_rift.glb       (C7 Twin Theorem Collider Bridge, C8 Crossphase Zero Sanctum / Local Draft)

Run headless:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python scripts/env/build_environments.py
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from blender_env_kit import (
    MeshBuilder,
    clear_scene,
    export_glb,
    make_palette_materials,
)

REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "assets-raw", "environments")
os.makedirs(OUT_DIR, exist_ok=True)


def build_c0_pylon3():
    clear_scene()
    M = make_palette_materials()

    # 1. Foreground Overlook Parapet, Corner Stone Piers, Iron Railings & Dusk Bollard
    fg = MeshBuilder("C0_Foreground")
    # Heavy stone retaining wall + parapet plinth along north (-Z) and side edges
    fg.add_box((24.6, 3.6, 0.85), (0, -1.8, -6.25), M["concrete"], bevel=0.06)
    fg.add_box((24.4, 0.42, 0.56), (0, 0.21, -6.1), M["concrete"], bevel=0.05)

    pier_xs = [-10.8, -7.2, -3.6, 0.0, 3.6, 7.2, 10.8]
    for px in pier_xs:
        fg.add_box((0.58, 1.18, 0.58), (px, 0.59, -6.1), M["concrete"], bevel=0.05)
        fg.add_box((0.68, 0.12, 0.68), (px, 1.22, -6.1), M["steel"], bevel=0.02)

    # Ornate industrial iron railing bays between stone piers
    for i in range(len(pier_xs) - 1):
        x0 = pier_xs[i] + 0.29
        x1 = pier_xs[i + 1] - 0.29
        mid = (x0 + x1) * 0.5
        span = x1 - x0
        fg.add_box((span, 0.07, 0.07), (mid, 1.08, -6.1), M["steel"])
        fg.add_box((span, 0.05, 0.05), (mid, 0.46, -6.1), M["steel"])
        balusters = 7
        for b in range(1, balusters):
            bx = x0 + (b / balusters) * span
            fg.add_box((0.045, 0.64, 0.045), (bx, 0.77, -6.1), M["rust"])

    # Side perimeter low parapets & railings
    for sx in (-11.0, 11.0):
        fg.add_box((0.55, 0.44, 12.6), (sx, 0.22, 0.0), M["concrete"], bevel=0.05)
        fg.add_box((0.08, 0.08, 12.0), (sx, 1.06, 0.0), M["steel"])
        for pz in (-3.0, 0.0, 3.0, 6.0):
            fg.add_box((0.52, 1.12, 0.52), (sx, 0.56, pz), M["concrete"], bevel=0.04)

    # Warm tungsten overlook survey bollard on right-rear
    fg.add_box((0.36, 1.25, 0.36), (6.45, 0.62, -4.65), M["steel"], bevel=0.03)
    fg.add_box((0.46, 0.10, 0.46), (6.45, 1.44, -4.65), M["steel"])
    fg.add_box((0.24, 0.20, 0.24), (6.45, 1.32, -4.65), M["emissive_amber"])
    fg.build_object(uv_scale=0.35, bake_ao=True, ao_floor_y=0.0)

    # 2. Midground Cinder Canal Arched Bridges + Divided New Meridian Waterfront
    mid = MeshBuilder("C0_Midground")
    mid.add_arched_bridge((-2.0, -4.5, -24.0), 46.0, 4.2, 4.4, 3, 5.2, M["concrete"], M["steel"], rot_y=0.06)
    mid.add_arched_bridge((4.0, -4.5, -42.0), 54.0, 3.8, 4.8, 4, 5.5, M["basalt"], M["steel"], rot_y=-0.04)

    # Left waterfront quay & Axiom terraced townhouses / viaduct
    mid.add_box((22.0, 4.8, 34.0), (-24.0, -2.4, -26.0), M["concrete"], rot_y=0.05)
    for tx, tz, th in [(-20.5, -18.0, 7.2), (-23.5, -24.5, 9.5), (-18.8, -31.5, 8.0), (-25.0, -37.0, 10.2)]:
        mid.add_box((5.4, th, 4.8), (tx, th * 0.5 - 3.6, tz), M["facade_axiom"], bevel=0.08)
        mid.add_box((5.6, 0.5, 5.0), (tx, th - 3.4, tz), M["steel"])

    # Right waterfront quay & Crimson Rite pitched-roof stone quarter
    mid.add_box((22.0, 4.8, 34.0), (24.0, -2.4, -26.0), M["basalt"], rot_y=-0.05)
    for tx, tz, th in [(19.5, -19.0, 6.8), (22.8, -25.5, 8.2), (18.5, -32.0, 7.4), (24.2, -38.5, 9.0)]:
        mid.add_box((5.0, th, 4.8), (tx, th * 0.5 - 3.6, tz), M["facade_rite"], bevel=0.08)
        mid.add_box((5.2, 1.3, 4.2), (tx, th - 2.9, tz), M["rust"], bevel=0.14)
    mid.build_object(uv_scale=0.18, bake_ao=True, ao_floor_y=-4.5)

    # 3. Far Horizon Landmarks: Severed Pylon 3 + Left Axiom Brutalist Complex + Right Rite Cathedral
    far = MeshBuilder("C0_Far_Landmarks")
    # Iconic Severed Pylon 3 framed completely inside the dusk sky (crown + glowing ember + smoke clearly visible!)
    far.add_severed_pylon((-3.0, -4.5, -62.0), 18.8, 10.6, M["steel"], M["concrete"], M["emissive_amber"], rot_y=0.18)

    # Left-side Axiom Directorate stepped brutalist megastructure (pulled into left third of hero frame)
    far.add_brutalist_complex((-22.0, -4.5, -56.0), 0.82, M["facade_axiom"], M["concrete"], M["steel"], rot_y=0.22)
    far.add_brutalist_complex((-37.0, -4.5, -66.0), 0.98, M["horizon"], M["horizon"], M["steel"], rot_y=0.12)

    # Right-side Crimson Rite Gothic Cathedral with twin pointed spires & warm lancet windows (framed in right third!)
    far.add_gothic_cathedral((17.5, -4.5, -54.0), 0.84, M["facade_rite"], M["steel"], M["window_warm"], rot_y=-0.26)
    far.add_gothic_cathedral((33.0, -4.5, -66.0), 0.82, M["horizon"], M["horizon"], M["window_warm"], rot_y=-0.12)

    # Low distant mountain / city ridge blocks anchoring the horizon
    for hx, hw, hh, hz in [(-14, 14, 7.5, -72), (6, 16, 8.2, -74), (18, 12, 6.8, -68), (-34, 16, 10.5, -72)]:
        far.add_box((hw, hh, 8.0), (hx, hh * 0.5 - 4.5, hz), M["horizon"])
    far.build_object(uv_scale=0.12, bake_ao=True, ao_floor_y=-4.5)

    export_glb(os.path.join(OUT_DIR, "env_c0_pylon3.glb"))


def build_c0b_safehouse():
    clear_scene()
    M = make_palette_materials()

    # 1. Vaulted Brick-and-Stone Tram Depot Shell, Arched Mullioned Windows & Iron Roof Trusses
    shell = MeshBuilder("C0b_DepotShell")
    # Brick perimeter walls (back + left + right)
    shell.add_box((17.0, 6.8, 0.55), (0, 3.4, -5.85), M["brick"])
    shell.add_box((0.55, 6.8, 13.5), (-8.25, 3.4, 0.6), M["brick"])
    shell.add_box((0.55, 6.8, 13.5), (8.25, 3.4, 0.6), M["brick"])
    # Vaulted timber ceiling planks above trusses
    shell.add_box((17.0, 0.35, 13.5), (0, 6.65, 0.6), M["timber"])

    # Heavy carved stone pilasters along back & side walls
    for px in (-7.4, -2.5, 2.5, 7.4):
        shell.add_box((0.72, 6.4, 0.72), (px, 3.2, -5.52), M["concrete"], bevel=0.05)
        shell.add_box((0.92, 0.42, 0.92), (px, 0.21, -5.52), M["concrete"], bevel=0.04)
        shell.add_box((0.88, 0.28, 0.88), (px, 5.45, -5.52), M["concrete"], bevel=0.04)

    # Tall arched industrial mullioned windows along back wall (3 bays) & right wall (2 bays)
    def add_depot_window(wx, wy, wz, rot_y=0.0):
        cos_r = math.cos(rot_y)
        sin_r = math.sin(rot_y)

        def tw(lx, ly, lz):
            return (wx + lx * cos_r + lz * sin_r, wy + ly, wz - lx * sin_r + lz * cos_r)

        w, h = 2.6, 3.4
        # Dusk canal sky backing pane
        shell.add_box((w, h, 0.08), tw(0, 0, -0.05), M["window_dusk"], rot_y=rot_y)
        # Distant warm canal reflection strips in lower panes
        shell.add_box((w * 0.88, 0.26, 0.09), tw(0, -1.05, -0.02), M["window_warm"], rot_y=rot_y)
        # Outer stone sill & steel frame
        shell.add_box((w + 0.36, 0.22, 0.42), tw(0, -h * 0.5 - 0.08, 0.14), M["concrete"], rot_y=rot_y, bevel=0.03)
        for sx in (-w * 0.5, w * 0.5):
            shell.add_box((0.14, h, 0.24), tw(sx, 0, 0.08), M["steel"], rot_y=rot_y)
        # Curved brick/steel arch lintel over top of window
        arch_segs = 6
        for i in range(arch_segs):
            a0 = (i / arch_segs) * math.pi
            a1 = ((i + 1) / arch_segs) * math.pi
            p0 = tw(math.cos(a0) * (w * 0.5), h * 0.38 + math.sin(a0) * 0.65, 0.12)
            p1 = tw(math.cos(a1) * (w * 0.5), h * 0.38 + math.sin(a1) * 0.65, 0.12)
            shell.add_strut(p0, p1, 0.22, M["concrete"])
        # Fine industrial grid mullions (3x4 panes)
        for mx in (-0.65, 0.0, 0.65):
            shell.add_box((0.06, h, 0.12), tw(mx, 0, 0.08), M["steel"], rot_y=rot_y)
        for my in (-0.95, -0.25, 0.45, 1.15):
            shell.add_box((w, 0.06, 0.12), tw(0, my, 0.08), M["steel"], rot_y=rot_y)

    for wx in (-4.95, 0.0, 4.95):
        add_depot_window(wx, 3.45, -5.54, rot_y=0.0)
    for wz in (-2.6, 1.6):
        add_depot_window(7.94, 3.45, wz, rot_y=-math.pi * 0.5)

    # Overhead iron roof trusses with diagonal web bracing & arched knee gussets
    for tz in (-4.6, -1.6, 1.4, 4.4):
        shell.add_truss_span((-7.8, 5.55, tz), (7.8, 5.55, tz), 0.32, 0.65, 6, 0.14, M["steel"], M["rust"])
        for sx in (-1, 1):
            shell.add_box((0.32, 5.6, 0.32), (sx * 7.65, 2.8, tz), M["steel"], bevel=0.03)
            # Curved corner bracket brace
            shell.add_strut((sx * 7.55, 3.9, tz), (sx * 5.9, 5.3, tz), 0.18, M["rust"])

    # Hanging chain hoist on right front truss
    shell.add_catenary_cable((5.8, 5.3, -1.6), (7.4, 3.9, -1.6), 0.45, 0.06, 6, M["rust"])
    shell.add_strut((6.1, 5.3, -1.6), (6.1, 3.55, -1.6), 0.05, M["steel"])
    shell.add_cylinder(0.20, 0.20, 0.14, (6.1, 3.45, -1.6), M["rust"], segments=10, rot_x=math.pi * 0.5)

    # 3 Industrial Hanging Tungsten Enamel Pendant Lamps (over Map Table, Axiom Bench, Rite Desk)
    for lx, lz in [(0.0, -3.55), (-4.4, -3.1), (4.3, -3.05)]:
        shell.add_strut((lx, 5.55, lz), (lx, 4.25, lz), 0.04, M["steel"])
        shell.add_cylinder(0.46, 0.12, 0.28, (lx, 4.12, lz), M["steel"], segments=12)
        shell.add_cylinder(0.11, 0.11, 0.14, (lx, 3.98, lz), M["emissive_amber"], segments=10)
    shell.build_object(uv_scale=0.35, bake_ao=True, ao_floor_y=0.0)

    # 2. Four Personal Hero Corners (Map Table, Axiom Calibration Bench, Rite Archive + Candles, Apothecary + Stove)
    props = MeshBuilder("C0b_PersonalCorners")

    # Corner 1 (Rear-Center): Heavy Timber Dual-Dialect Map Table + Blueprint/Vellum + Scrolls + Compass
    props.add_box((2.55, 0.12, 1.38), (0.0, 0.88, -3.65), M["timber"], bevel=0.025)
    for lx in (-1.06, 1.06):
        for lz in (-4.18, -3.12):
            props.add_box((0.13, 0.84, 0.13), (lx, 0.42, lz), M["timber"], bevel=0.015)
    props.add_box((2.1, 0.09, 0.10), (0.0, 0.22, -3.65), M["timber"])
    props.add_box((2.02, 0.02, 1.04), (0.0, 0.955, -3.65), M["blueprint"], rot_y=0.03)
    # Rolled map scroll + brass calipers on map table
    props.add_cylinder(0.06, 0.06, 0.72, (-0.82, 0.99, -3.45), M["vellum"], segments=10, rot_x=math.pi * 0.5, rot_y=0.18)
    props.add_cylinder(0.055, 0.055, 0.65, (0.85, 0.99, -3.82), M["vellum"], segments=10, rot_x=math.pi * 0.5, rot_y=-0.28)
    props.add_strut((0.28, 0.98, -3.42), (0.48, 0.98, -3.26), 0.025, M["brass"])
    props.add_strut((0.28, 0.98, -3.42), (0.52, 0.98, -3.48), 0.025, M["brass"])

    # Corner 2 (Left-Rear): Axiom Calibration Workbench + Vise + Telemetry Scope + Tool Pegboard + Crates
    props.add_box((2.8, 0.12, 1.05), (-4.6, 0.92, -3.35), M["timber"], rot_y=0.10, bevel=0.025)
    props.add_box((2.5, 0.86, 0.82), (-4.6, 0.43, -3.35), M["steel"], rot_y=0.10, bevel=0.03)
    # Porcelain calibration oscillograph + teal readout screen
    props.add_box((0.82, 0.54, 0.34), (-5.15, 1.24, -3.48), M["porcelain"], rot_y=0.18, bevel=0.03)
    props.add_box((0.64, 0.36, 0.04), (-5.12, 1.25, -3.30), M["emissive_teal"], rot_y=0.18)
    # Bench vise + mechanical gear stack
    props.add_box((0.36, 0.24, 0.28), (-3.72, 1.10, -3.12), M["rust"], rot_y=-0.12, bevel=0.02)
    props.add_cylinder(0.22, 0.22, 0.08, (-4.18, 1.02, -3.18), M["steel"], segments=10)
    # Wooden supply crates stacked beside left wall
    props.add_box((0.92, 0.78, 0.86), (-6.75, 0.39, -3.65), M["timber"], rot_y=0.12, bevel=0.03)
    props.add_box((0.72, 0.64, 0.70), (-6.82, 1.10, -3.72), M["timber"], rot_y=-0.18, bevel=0.03)
    props.add_sandbag_cluster((-6.65, 0.0, -1.65), 6, M["sandbag"], rot_y=0.35)

    # Corner 3 (Right-Rear): Rite Archive Desk + Stacked Tomes + Brass Desk Lamp + Tiered Candle Cluster
    props.add_box((2.45, 0.11, 1.08), (4.5, 0.88, -3.22), M["timber"], rot_y=-0.12, bevel=0.025)
    props.add_box((0.24, 0.86, 0.92), (3.48, 0.43, -3.12), M["timber"], rot_y=-0.12, bevel=0.02)
    props.add_box((0.24, 0.86, 0.92), (5.52, 0.43, -3.34), M["timber"], rot_y=-0.12, bevel=0.02)
    # Open liturgical tome + stacked books
    props.add_box((0.62, 0.06, 0.44), (4.35, 0.96, -3.14), M["vellum"], rot_y=-0.08, bevel=0.01)
    props.add_box((0.36, 0.14, 0.26), (3.78, 1.00, -3.28), M["brick"], rot_y=0.14, bevel=0.015)
    props.add_box((0.32, 0.10, 0.24), (3.80, 1.12, -3.26), M["basalt"], rot_y=-0.22, bevel=0.015)
    # Brass banker lamp
    props.add_cylinder(0.11, 0.13, 0.04, (5.12, 0.95, -3.38), M["brass"], segments=10)
    props.add_strut((5.12, 0.97, -3.38), (5.04, 1.38, -3.35), 0.035, M["brass"])
    props.add_cylinder(0.18, 0.08, 0.14, (4.98, 1.36, -3.28), M["brass"], segments=10, rot_z=0.3)
    props.add_box((0.12, 0.08, 0.12), (4.96, 1.29, -3.28), M["emissive_amber"])
    # Stone wall shelf + beeswax candles on right stone pilaster
    props.add_box((0.88, 0.10, 0.42), (6.55, 1.65, -4.75), M["concrete"], bevel=0.02)
    for cx, ch, cz in [(6.35, 0.28, -4.72), (6.55, 0.36, -4.78), (6.74, 0.22, -4.70)]:
        props.add_cylinder(0.042, 0.046, ch, (cx, 1.70 + ch * 0.5, cz), M["vellum"], segments=8)
        props.add_cylinder(0.028, 0.005, 0.075, (cx, 1.70 + ch + 0.04, cz), M["emissive_amber"], segments=6)

    # Corner 4 (Right-Mid): Apothecary Shelf Cabinet + Glass Reagent Jars + Warm Iron Hearth Stove
    props.add_box((2.15, 2.55, 0.62), (6.55, 1.28, 0.45), M["timber"], rot_y=-math.pi * 0.44, bevel=0.03)
    # Reagent glass jars lined on shelves
    for sy in (1.18, 1.68, 2.16):
        for j in range(4):
            off = -0.62 + j * 0.42
            props.add_cylinder(0.08, 0.075, 0.22, (6.15 + off * 0.18, sy, 0.45 + off), M["glass"], segments=8)
    # Cast-iron depot stove with glowing ember grate & flue pipe
    props.add_box((0.88, 1.22, 0.82), (6.45, 0.61, -1.65), M["steel"], rot_y=-0.35, bevel=0.05)
    props.add_box((0.44, 0.34, 0.06), (6.05, 0.52, -1.52), M["emissive_amber"], rot_y=-0.35)
    props.add_cylinder(0.14, 0.14, 4.4, (6.55, 3.4, -1.72), M["rust"], segments=10)
    props.build_object(uv_scale=0.55, bake_ao=True, ao_floor_y=0.0)

    export_glb(os.path.join(OUT_DIR, "env_c0b_safehouse.glb"))


def build_c1_axiom_yard():
    """Dedicated C1 Axiom Calibration Yard kit (fast vertical-slice Stage 1 load)."""
    clear_scene()
    M = make_palette_materials()

    # --- 1. C1_Hero: X-Braced Steel Rail Gantry, Quay Retaining Walls, Sandbags, Cables, Bollards ---
    c1 = MeshBuilder("C1_Hero")
    # Heavy poured-concrete canal quay retaining walls (north -Z and east +X) descending into water
    c1.add_box((30.0, 3.8, 1.4), (2.0, -1.9, -8.55), M["concrete"], bevel=0.08)
    c1.add_box((1.4, 3.8, 20.0), (12.55, -1.9, 1.0), M["concrete"], bevel=0.08)

    # Perimeter low industrial safety railings (open sightline, never blocking OTS camera!)
    for bx in (-10.5, -7.0, -3.5, 0.0, 3.5, 7.0, 10.5):
        c1.add_box((0.26, 0.78, 0.26), (bx, 0.39, -7.75), M["steel"], bevel=0.025)
        c1.add_box((0.30, 0.10, 0.30), (bx, 0.64, -7.75), M["rust"])
    c1.add_box((21.4, 0.07, 0.07), (0.0, 0.74, -7.75), M["steel"])
    c1.add_box((21.4, 0.05, 0.05), (0.0, 0.42, -7.75), M["rust"])

    for bz in (-6.5, -3.25, 0.0, 3.25, 6.5):
        c1.add_box((0.24, 0.78, 0.24), (11.75, 0.39, bz), M["steel"], bevel=0.025)
    c1.add_box((0.07, 0.07, 13.4), (11.75, 0.74, 0.0), M["steel"])

    # Hero Landmark: X-Braced Steel Rail Gantry set outboard on quay piers at Z=-10.6 (100% clear of OTS camera at (-10.45, 4.45, +-7.45)!)
    c1.add_truss_span((-9.6, -1.8, -10.6), (-9.6, 8.2, -10.6), 0.92, 0.92, 5, 0.16, M["steel"], M["rust"])
    c1.add_truss_span((9.6, -1.8, -10.6), (9.6, 8.2, -10.6), 0.92, 0.92, 5, 0.16, M["steel"], M["rust"])
    c1.add_truss_span((-10.6, 7.8, -10.6), (10.6, 7.8, -10.6), 1.02, 1.08, 8, 0.17, M["steel"], M["rust"])
    # Heavy bolted concrete canal piers supporting the gantry
    for gx in (-9.6, 9.6):
        c1.add_box((2.1, 2.4, 2.1), (gx, -1.0, -10.6), M["concrete"], bevel=0.08)
    # Overhead rail carriage + amber safety beacon + draped hanging power cables
    c1.add_box((2.4, 1.0, 1.3), (-3.2, 6.95, -10.6), M["porcelain"], bevel=0.05)
    c1.add_box((0.36, 0.32, 0.36), (-3.2, 8.55, -10.6), M["emissive_amber"])
    c1.add_catenary_cable((-9.0, 7.2, -10.6), (-4.2, 6.95, -10.6), 0.72, 0.07, 7, M["steel"])
    c1.add_catenary_cable((-2.0, 6.95, -10.6), (9.0, 7.2, -10.6), 0.92, 0.07, 8, M["steel"])

    # Grounded perimeter props outside combat & OTS camera corridor: sandbag barricades, telemetry crates, cables
    c1.add_sandbag_cluster((-6.2, 0.0, -6.75), 7, M["sandbag"], rot_y=0.14)
    c1.add_sandbag_cluster((8.2, 0.0, -6.65), 7, M["sandbag"], rot_y=-0.22)
    c1.add_sandbag_cluster((10.4, 0.0, 5.2), 6, M["sandbag"], rot_y=-1.35)
    c1.add_box((1.35, 0.82, 0.95), (-4.0, 0.41, -7.05), M["porcelain"], rot_y=0.12, bevel=0.04)
    c1.add_box((1.25, 0.78, 0.95), (9.85, 0.39, -5.45), M["steel"], rot_y=-0.16, bevel=0.04)
    c1.add_catenary_cable((-7.6, 0.14, -6.8), (-4.6, 0.08, -7.2), -0.02, 0.08, 6, M["steel"])
    c1.build_object(uv_scale=0.32, bake_ao=True, ao_floor_y=0.0)

    # --- 2. C1_Far: Cinder Canal Arched Truss Bridges, Harbor Cranes, Directorate Waterfront & Severed Pylon 3 ---
    c1_far = MeshBuilder("C1_Far")
    # North canal arched steel truss bridge + harbor cranes framed right inside Overview & OTS horizon!
    c1_far.add_arched_truss_bridge((0.0, -1.85, -24.5), 48.0, 4.4, 2.2, M["steel"], M["concrete"], rot_y=0.0)
    c1_far.add_harbor_crane((-17.5, -1.6, -20.0), 0.85, M["steel"], M["rust"], M["emissive_amber"], rot_y=0.55)
    c1_far.add_harbor_crane((18.5, -1.6, -20.5), 0.82, M["steel"], M["rust"], M["emissive_amber"], rot_y=-2.45)

    # East bank truss bridge & waterfront complex (prominent in Battle OTS looking +X!)
    c1_far.add_arched_truss_bridge((28.0, -1.85, -2.0), 46.0, 4.4, 2.2, M["steel"], M["concrete"], rot_y=math.pi * 0.5)
    c1_far.add_harbor_crane((22.0, -1.6, 12.5), 0.82, M["steel"], M["rust"], M["emissive_amber"], rot_y=-2.6)

    # Directorate brutalist canal-side industrial buildings (north & east opposite quays)
    c1_far.add_box((74.0, 3.2, 10.0), (0.0, -0.4, -36.0), M["concrete"])
    c1_far.add_box((10.0, 3.2, 68.0), (39.0, -0.4, 0.0), M["concrete"])
    c1_far.add_brutalist_complex((-21.0, -1.85, -40.0), 0.78, M["facade_axiom"], M["concrete"], M["steel"], rot_y=0.14)
    c1_far.add_brutalist_complex((22.0, -1.85, -42.0), 0.74, M["facade_axiom"], M["concrete"], M["steel"], rot_y=-0.18)
    c1_far.add_brutalist_complex((44.0, -1.85, -16.0), 0.82, M["facade_axiom"], M["concrete"], M["steel"], rot_y=-1.45)
    c1_far.add_brutalist_complex((45.0, -1.85, 16.0), 0.78, M["facade_axiom"], M["concrete"], M["steel"], rot_y=-1.75)

    # Distant Severed Pylon 3 on misty east-northeast horizon (visible in both Overview & Battle OTS!)
    c1_far.add_severed_pylon((36.0, -1.85, -30.0), 26.0, 11.2, M["horizon"], M["horizon"], M["emissive_amber"], rot_y=-0.35)
    c1_far.build_object(uv_scale=0.14, bake_ao=True, ao_floor_y=-1.85)

    export_glb(os.path.join(OUT_DIR, "env_c1_axiom_yard.glb"))


def build_kit_axiom():
    """Shared modular Axiom Industrial & Transit kit covering C2, C4, and C6."""
    clear_scene()
    M = make_palette_materials()

    # --- 3. C2_Viaduct: Mag-Rail Conduit 09 High-Altitude Freight Bridge & Catenary Arches ---
    c2 = MeshBuilder("C2_Viaduct")
    # Heavy under-deck steel girder truss & low perimeter safety guard rails
    c2.add_truss_span((-14.0, -1.35, -7.8), (14.0, -1.35, -7.8), 0.9, 1.4, 8, 0.16, M["steel"], M["rust"])
    c2.add_truss_span((-14.0, -1.35, 7.8), (14.0, -1.35, 7.8), 0.9, 1.4, 8, 0.16, M["steel"], M["rust"])
    c2.add_box((27.6, 0.42, 0.24), (0.0, 0.21, -7.9), M["concrete"], bevel=0.04)
    c2.add_box((27.6, 0.08, 0.08), (0.0, 0.92, -7.9), M["steel"])
    for gx in (-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0):
        c2.add_box((0.18, 0.94, 0.18), (gx, 0.47, -7.9), M["steel"])

    # Overhead electromagnetic catenary portal arches mounted outboard at Z=+-10.2 (100% clear of OTS camera!)
    for cx in (-5.5, 3.5, 12.5):
        c2.add_truss_span((cx, -1.4, -10.2), (cx, 8.4, -10.2), 0.72, 0.72, 5, 0.14, M["steel"], M["rust"])
        c2.add_truss_span((cx, -1.4, 10.2), (cx, 8.4, 10.2), 0.72, 0.72, 5, 0.14, M["steel"], M["rust"])
        c2.add_truss_span((cx, 8.2, -10.2), (cx, 8.2, 10.2), 0.72, 0.85, 7, 0.14, M["steel"], M["rust"])
        # Insulator rings & teal rail busbars
        c2.add_box((0.35, 0.45, 0.35), (cx, 7.35, -3.5), M["emissive_teal"])
        c2.add_box((0.35, 0.45, 0.35), (cx, 7.35, 3.5), M["emissive_teal"])
    # Longitudinal overhead power cables
    c2.add_catenary_cable((-5.5, 7.2, -3.5), (12.5, 7.2, -3.5), 0.55, 0.08, 10, M["steel"])
    c2.add_catenary_cable((-5.5, 7.2, 3.5), (12.5, 7.2, 3.5), 0.55, 0.08, 10, M["steel"])
    # Parallel freight viaduct visible directly in Overview/OTS midground + distant Pylon 3 in misty sky
    c2.add_arched_truss_bridge((4.0, -3.6, -24.0), 68.0, 4.6, 2.4, M["steel"], M["concrete"], rot_y=0.02)
    c2.add_box((88.0, 1.8, 4.4), (6.0, -1.2, -24.0), M["concrete"])
    for px in (-26, -8, 10, 28, 46):
        c2.add_box((2.2, 26.0, 2.6), (px, -14.5, -24.0), M["concrete"])
    c2.add_severed_pylon((38.0, -10.0, -24.0), 30.0, 12.5, M["horizon"], M["horizon"], M["emissive_teal"], rot_y=-0.4)
    c2.build_object(uv_scale=0.25, bake_ao=True, ao_floor_y=0.0)

    # --- 4. C4_Bastion: Iron Spire Pylon Bastion Armored Fortress Walls & Stabilizer Fin Arrays ---
    c4 = MeshBuilder("C4_Bastion")
    # Heavy armored perimeter bastion merlons (north & east)
    for bx in (-10.5, -5.25, 0.0, 5.25, 10.5):
        c4.add_box((3.2, 1.35, 1.15), (bx, 0.67, -8.0), M["concrete"], bevel=0.08)
        c4.add_box((2.8, 0.22, 0.95), (bx, 1.44, -8.0), M["steel"], bevel=0.03)
    for bz in (-6.2, -2.0, 2.2, 6.4):
        c4.add_box((1.15, 1.35, 2.8), (11.8, 0.67, bz), M["concrete"], bevel=0.08)
    # 6 Towering vertical Dampening Pylon Stabilizer Fins ringing the horizon
    fin_coords = [
        (-16.0, -18.0, 0.35),
        (0.0, -22.0, 0.0),
        (16.0, -18.0, -0.35),
        (24.0, -6.0, -1.1),
        (24.0, 10.0, -1.9),
    ]
    for fx, fz, frot in fin_coords:
        c4.add_box((2.6, 19.5, 4.8), (fx, 9.2, fz), M["steel"], rot_y=frot, bevel=0.14)
        c4.add_box((3.0, 15.0, 1.1), (fx, 9.8, fz), M["concrete"], rot_y=frot, bevel=0.08)
        c4.add_box((0.55, 11.5, 0.55), (fx, 10.2, fz), M["emissive_amber"], rot_y=frot)
    # Central massive Armored Iron Spire Pylon Core rising in east-north rear
    c4.add_severed_pylon((26.0, -2.0, -26.0), 36.0, 14.0, M["steel"], M["concrete"], M["emissive_teal"], rot_y=-0.5)
    c4.build_object(uv_scale=0.22, bake_ao=True, ao_floor_y=0.0)

    # --- 5. C6_Plaza: Vector Convergence Plaza + Monumental Sector Aizn-0 Blast Wall & Vault Gate ---
    c6 = MeshBuilder("C6_Plaza")
    # Civic concourse low stone benches, stanchions & evacuation signage pylons
    for bx in (-9.0, -3.0, 3.0, 9.0):
        c6.add_box((2.4, 0.55, 0.85), (bx, 0.27, -7.8), M["porcelain"], bevel=0.05)
        c6.add_box((0.32, 3.4, 0.32), (bx + 1.5, 1.7, -8.0), M["steel"], bevel=0.03)
        c6.add_box((0.24, 0.65, 0.14), (bx + 1.5, 3.25, -7.86), M["emissive_teal"])

    # Monumental Sector Aizn-0 Blast Wall & Giant Circular Containment Vault Gate in rear (-Z & +X corner)
    c6.add_box((68.0, 24.0, 4.5), (10.0, 10.0, -32.0), M["concrete"], rot_y=-0.22, bevel=0.25)
    c6.add_box((4.5, 22.0, 56.0), (42.0, 9.0, 2.0), M["concrete"], rot_y=-0.18, bevel=0.25)
    # Giant circular containment gate ring set into blast wall leaking luminous Crossphase seam mist
    c6.add_ring_structure((16.0, 10.5, -24.0), 9.2, 1.35, 16, M["steel"], M["rust"], is_hex=False)
    c6.add_ring_structure((16.0, 10.5, -23.4), 7.6, 0.42, 16, M["emissive_seam"], M["emissive_teal"], is_hex=True)
    # Heavy diagonal blast buttresses anchoring the wall
    for bx in (-14.0, -2.0, 30.0):
        c6.add_strut((bx, 0.0, -24.0), (bx, 18.0, -31.0), 1.8, M["concrete"])
    c6.build_object(uv_scale=0.18, bake_ao=True, ao_floor_y=0.0)

    export_glb(os.path.join(OUT_DIR, "env_kit_axiom.glb"))


def build_kit_rite():
    """Shared modular Crimson Rite Cathedral & Reliquary kit covering C3 and C5."""
    clear_scene()
    M = make_palette_materials()

    # --- 1. C3_Vault: Beneath the Salt-Rune Vault (Gothic Arches, Iron Reliquary Pillars, Hanging Chains & Braziers) ---
    c3 = MeshBuilder("C3_Vault")
    # Vaulted subterranean stone Gothic arch bays sized so pointed curves frame Overview & OTS shots cleanly!
    for ax in (-9.6, -3.2, 3.2, 9.6):
        c3.add_gothic_arch((ax, 0.0, -9.2), 6.0, 6.8, 1.25, 0.72, M["basalt"], M["brass"], rot_y=0.0)
    for az in (-6.0, 0.0, 6.0):
        c3.add_gothic_arch((12.8, 0.0, az), 5.6, 6.8, 1.25, 0.72, M["basalt"], M["brass"], rot_y=math.pi * 0.5)

    # Standing bronze-and-basalt liturgical braziers flanking the arena
    brazier_spots = [(-6.4, -7.3), (0.0, -7.5), (6.4, -7.3), (11.3, -4.5), (11.3, 4.5)]
    for bx, bz in brazier_spots:
        c3.add_cylinder(0.42, 0.52, 1.15, (bx, 0.58, bz), M["basalt"], segments=8)
        c3.add_cylinder(0.58, 0.34, 0.38, (bx, 1.32, bz), M["brass"], segments=8)
        c3.add_cylinder(0.28, 0.05, 0.52, (bx, 1.72, bz), M["emissive_amber"], segments=7)

    # Hanging iron chain pendulums & glowing bronze censers framed inside the Gothic bays
    for rx in (-6.4, 0.0, 6.4):
        c3.add_catenary_cable((rx - 2.6, 6.2, -9.0), (rx + 2.6, 6.2, -9.0), 1.1, 0.08, 6, M["steel"])
        c3.add_strut((rx, 6.6, -8.4), (rx, 3.9, -8.4), 0.07, M["steel"])
        c3.add_cylinder(0.36, 0.22, 0.62, (rx, 3.55, -8.4), M["brass"], segments=8)
        c3.add_cylinder(0.18, 0.18, 0.24, (rx, 3.55, -8.4), M["emissive_amber"], segments=8)

    # Deep background reliquary vault colonnade
    for dx in (-18, -9, 0, 9, 18):
        c3.add_box((1.5, 13.0, 1.5), (dx, 6.0, -19.0), M["basalt"], bevel=0.08)
    for dz in (-12, 0, 12):
        c3.add_box((1.5, 13.0, 1.5), (23.0, 6.0, dz), M["basalt"], bevel=0.08)
    c3.build_object(uv_scale=0.28, bake_ao=True, ao_floor_y=0.0)

    # --- 2. C5_Gallery: Cursed Gallery of St. Ash (Tilted/Broken Gothic Nave Arches & Calcified Plinths) ---
    c5 = MeshBuilder("C5_Gallery")
    # Semi-ruined Gothic cathedral nave arches sized so their pointed ogive tops appear inside Overview & OTS!
    c5.add_gothic_arch((-6.8, 0.0, -9.2), 6.2, 6.9, 1.2, 0.72, M["basalt"], M["vellum"], rot_y=0.08)
    c5.add_gothic_arch((0.2, 0.0, -9.6), 6.4, 7.2, 1.2, 0.72, M["basalt"], M["vellum"], rot_y=-0.05)
    c5.add_gothic_arch((7.2, 0.0, -9.0), 6.0, 6.6, 1.2, 0.72, M["basalt"], M["vellum"], rot_y=-0.12)
    c5.add_gothic_arch((12.6, 0.0, -2.5), 6.0, 6.9, 1.2, 0.72, M["basalt"], M["vellum"], rot_y=math.pi * 0.52)
    c5.add_gothic_arch((12.6, 0.0, 4.8), 5.8, 6.5, 1.2, 0.72, M["basalt"], M["vellum"], rot_y=math.pi * 0.46)

    # Calcified stone gallery plinths & broken marble columns on perimeter (clear of OTS lens)
    for px, pz, ph in [(-5.8, -7.2, 1.9), (9.8, -6.6, 1.8), (10.8, 4.8, 2.2)]:
        c5.add_box((1.1, ph, 1.1), (px, ph * 0.5, pz), M["vellum"], rot_y=0.24, bevel=0.06)
        c5.add_cylinder(0.36, 0.32, 1.0, (px, ph + 0.5, pz), M["basalt"], segments=8, rot_z=0.12)

    # Distant ruined cathedral silhouette behind the gallery
    c5.add_gothic_cathedral((26.0, -2.0, -30.0), 0.92, M["facade_rite"], M["horizon"], M["emissive_crimson"], rot_y=-0.38)
    c5.add_gothic_cathedral((-20.0, -2.0, -34.0), 0.82, M["horizon"], M["horizon"], M["window_warm"], rot_y=0.25)
    c5.build_object(uv_scale=0.26, bake_ao=True, ao_floor_y=0.0)

    # --- 3. C5_Crystals: Slowly Rotating Suspended Geometric Cinnabar-Salt Crystals (Animated in Three.js!) ---
    c5_cryst = MeshBuilder("C5_Crystals")
    crystal_coords = [
        (-6.8, 3.6, -11.4, 1.05),
        (0.2, 4.2, -12.0, 1.25),
        (7.2, 3.8, -11.2, 1.1),
        (14.8, 4.1, -3.0, 1.15),
        (14.5, 3.5, 4.2, 0.95),
    ]
    for cx, cy, cz, sc in crystal_coords:
        c5_cryst.add_cylinder(0.55 * sc, 0.02, 1.55 * sc, (cx, cy + 0.78 * sc, cz), M["crystal"], segments=6, smooth=False)
        c5_cryst.add_cylinder(0.02, 0.55 * sc, 1.25 * sc, (cx, cy - 0.62 * sc, cz), M["crystal"], segments=6, smooth=False)
        # Subtle brass liturgical containment ring around each crystal
        c5_cryst.add_ring_structure((cx, cy, cz), 0.92 * sc, 0.08 * sc, 8, M["brass"], M["emissive_crimson"], is_hex=False, tilt_x=0.4)
    c5_cryst.build_object(uv_scale=0.5, bake_ao=False)

    export_glb(os.path.join(OUT_DIR, "env_kit_rite.glb"))


def build_kit_rift():
    """Shared modular Crossphase / Zero-Meridian Rift kit covering C7, C8, and Local Draft."""
    clear_scene()
    M = make_palette_materials()

    # --- 1. C7_RingAxiom: Giant Tilted Hexagonal Axiom Particle Accelerator Ring (animated counter-rotation) ---
    r_ax = MeshBuilder("C7_RingAxiom")
    r_ax.add_ring_structure((0.0, 0.0, 0.0), 12.2, 0.85, 6, M["steel"], M["emissive_teal"], is_hex=True)
    r_ax.add_ring_structure((0.0, 0.0, 0.0), 9.6, 0.42, 6, M["porcelain"], M["steel"], is_hex=True)
    r_ax.build_object(uv_scale=0.2, bake_ao=False)

    # --- 2. C7_RingRite: Giant Tilted Runic Crimson Rite Astrolabe Ring (animated counter-rotation) ---
    r_rt = MeshBuilder("C7_RingRite")
    r_rt.add_ring_structure((0.0, 0.0, 0.0), 10.8, 0.72, 16, M["brass"], M["emissive_crimson"], is_hex=False)
    r_rt.add_ring_structure((0.0, 0.0, 0.0), 8.4, 0.36, 12, M["basalt"], M["brass"], is_hex=False)
    r_rt.build_object(uv_scale=0.2, bake_ao=False)

    # --- 3. C7_BridgeFrame: Split Metallic Accelerator Runway Supports & Containment Pylons ---
    c7 = MeshBuilder("C7_BridgeFrame")
    # Cantilevered collider edge pylons flanking the deck (clear of OTS camera on -X!)
    for px in (-6.5, -2.2, 2.2, 6.5):
        c7.add_box((0.85, 3.2, 1.05), (px, 0.75, -8.5), M["steel"], bevel=0.06)
        c7.add_box((0.26, 2.0, 0.26), (px, 1.4, -7.95), M["emissive_teal"] if px < 0 else M["emissive_crimson"])
    # Heavy under-runway accelerator spine beams
    c7.add_truss_span((-15.0, -1.6, -7.8), (15.0, -1.6, -7.8), 1.1, 1.5, 8, 0.18, M["steel"], M["rust"])
    c7.add_truss_span((-15.0, -1.6, 7.8), (15.0, -1.6, 7.8), 1.1, 1.5, 8, 0.18, M["steel"], M["rust"])
    c7.build_object(uv_scale=0.25, bake_ao=True, ao_floor_y=0.0)

    # --- 4. C8_Monoliths: Fractured Zero-Meridian Sanctum Perimeter Spires & Broken Cathedral/Axiom Fragments ---
    c8 = MeshBuilder("C8_Monoliths")
    # Jagged fractured basalt-obsidian perimeter shards framed cleanly in Overview & OTS horizon
    monoliths = [
        (-13.5, -15.5, 11.5, 0.25, 0.14),
        (-4.5, -18.5, 13.5, -0.15, -0.12),
        (6.5, -17.5, 12.5, 0.35, 0.18),
        (18.0, -11.0, 14.0, -0.45, -0.16),
        (20.5, 2.0, 12.0, -1.2, 0.12),
        (17.5, 12.5, 10.5, -1.8, -0.14),
    ]
    for mx, mz, mh, ry, rx in monoliths:
        c8.add_box((2.9, mh, 2.4), (mx, mh * 0.36 - 2.0, mz), M["basalt"], rot_y=ry, rot_x=rx, bevel=0.14)
        c8.add_box((0.36, mh * 0.68, 0.36), (mx, mh * 0.40 - 1.5, mz + 1.05), M["emissive_seam"], rot_y=ry, rot_x=rx)

    # Split Dual-Dialect architectural echoes: broken Axiom truss left vs broken Rite Gothic arch right
    c8.add_truss_span((-9.8, -0.8, -10.8), (-7.8, 6.8, -12.2), 1.05, 1.05, 5, 0.16, M["steel"], M["porcelain"])
    c8.add_gothic_arch((10.8, -0.5, -11.5), 5.8, 7.2, 1.2, 0.72, M["basalt"], M["brass"], rot_y=-0.28)
    c8.build_object(uv_scale=0.22, bake_ao=True, ao_floor_y=-2.0)

    # --- 5. C8_FloatingDebris: Suspended Zero-Inertia Basalt & Cathedral Masonry Chunks (Animated hover in Three.js!) ---
    deb = MeshBuilder("C8_FloatingDebris")
    chunks = [
        (-9.5, 3.2, -10.6, 1.5, 0.85, 1.2, 0.3, 0.2),
        (-3.2, 4.8, -13.2, 2.0, 1.05, 1.4, -0.4, 0.15),
        (4.8, 4.1, -12.6, 1.8, 0.95, 1.35, 0.5, -0.22),
        (14.6, 3.8, -6.4, 1.9, 0.95, 1.6, -0.2, 0.28),
        (15.8, 5.1, 3.2, 1.7, 1.05, 1.3, 0.6, -0.18),
        (13.5, 2.9, 9.2, 1.4, 0.8, 1.15, -0.35, 0.12),
    ]
    for dx, dy, dz, sx, sy, sz, ry, rx in chunks:
        deb.add_box((sx, sy, sz), (dx, dy, dz), M["basalt"], rot_y=ry, rot_x=rx, bevel=0.14)
        deb.add_box((sx * 0.45, 0.18, sz * 0.45), (dx, dy - sy * 0.52, dz), M["emissive_seam"], rot_y=ry, rot_x=rx)
    deb.build_object(uv_scale=0.4, bake_ao=False)

    export_glb(os.path.join(OUT_DIR, "env_kit_rift.glb"))


if __name__ == "__main__":
    build_c0_pylon3()
    build_c0b_safehouse()
    build_c1_axiom_yard()
    build_kit_axiom()
    build_kit_rite()
    build_kit_rift()
    print("[build_environments] All 6 environment .glb kits built cleanly.")
