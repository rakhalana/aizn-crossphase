#!/usr/bin/env python3
"""
Route C Automated VRM Optimizer, Recolorer, Weapon/Prop Rigger, & Baker
for Aizn Zero: Crossphase (Tahap 3 / REQ-MDL-001..014).

Transforms verified CC0 1.0 VRoid Studio base models in `assets-raw/models/cc0-bases/`
into production-ready, palette-locked, low-poly (< 8,500 target / <= 10,000 cap tris),
atlas-packed WebP `.vrm` models with:
  - 100% preserved VRM 0.x humanoid skeleton, 41 Face morph targets, 14+ expressions, & SpringBones
  - Canon height scaling (unit scale 1.0 baked into positions, translations, & inverseBindMatrices)
  - Exact palette.json color grading (zero Tailwind defaults)
  - Lossless hidden-skin culling + clean topological hair-strand & cloth simplification
  - Custom low-poly weapons, layered garment accents, & approved LCP-02 opposing-faction motifs
  - Baked `_SMOOTH_NORMAL` & `COLOR_0` outline thickness mask on every mesh primitive
  - Strict REQ-MDL-011 material prefixes (<= 7 materials per hero)
"""

import json
import math
import os
import struct
import subprocess
import sys
import numpy as np
import imageio_ffmpeg

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
GLB_SIGNATURE = 0x46546C67
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942

COMP_DTYPE = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
TYPE_COUNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def hex_to_rgb01(h):
    h = h.lstrip('#')
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32) / 255.0


def hex_to_rgb255(h):
    h = h.lstrip('#')
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.uint8)


def read_glb(path):
    with open(path, 'rb') as f:
        data = f.read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    j = json.loads(data[20:20 + jlen].decode('utf-8').rstrip('\x00'))
    boff = 20 + jlen
    blen = struct.unpack_from('<I', data, boff)[0]
    b = data[boff + 8:boff + 8 + blen]
    return j, b


def write_glb(path, j, bin_bytes):
    jbytes = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    jpad = (4 - (len(jbytes) % 4)) % 4
    jbytes += b' ' * jpad

    bpad = (4 - (len(bin_bytes) % 4)) % 4
    bin_bytes += b'\x00' * bpad

    total = 12 + 8 + len(jbytes) + 8 + len(bin_bytes)
    header = struct.pack('<III', GLB_SIGNATURE, 2, total)
    jhead = struct.pack('<II', len(jbytes), CHUNK_JSON)
    bhead = struct.pack('<II', len(bin_bytes), CHUNK_BIN)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(header)
        f.write(jhead)
        f.write(jbytes)
        f.write(bhead)
        f.write(bin_bytes)


def get_accessor_array(j, b, idx):
    acc = j['accessors'][idx]
    bv = j['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    dt = COMP_DTYPE[acc['componentType']]
    nc = TYPE_COUNT[acc['type']]
    stride = bv.get('byteStride', 0)
    elem_bytes = np.dtype(dt).itemsize * nc
    if stride and stride != elem_bytes:
        raw = np.frombuffer(b, dtype=np.uint8, count=acc['count'] * stride, offset=off)
        raw = raw.reshape((acc['count'], stride))[:, :elem_bytes]
        arr = np.frombuffer(raw.tobytes(), dtype=dt)
    else:
        arr = np.frombuffer(b, dtype=dt, count=acc['count'] * nc, offset=off)
    arr = arr.copy()
    return arr.reshape((-1, nc)) if nc > 1 else arr


def decode_image_rgba(img_bytes, target_size=None):
    # Read PNG dimensions from IHDR
    if img_bytes[:4] == b'\x89PNG':
        w, h = struct.unpack('>II', img_bytes[16:24])
    else:
        w, h = 512, 512
    cmd = [FFMPEG, '-v', 'error', '-f', 'image2pipe', '-i', '-']
    if target_size is not None:
        tw, th = target_size
        cmd += ['-vf', f'scale={tw}:{th}:flags=lanczos']
        w, h = tw, th
    cmd += ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-']
    p = subprocess.run(cmd, input=img_bytes, stdout=subprocess.PIPE, check=True)
    return np.frombuffer(p.stdout, dtype=np.uint8).reshape((h, w, 4)).copy()


def encode_rgba_webp(rgba, quality=88):
    h, w, _ = rgba.shape
    cmd = [
        FFMPEG, '-v', 'error',
        '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{h}', '-i', '-',
        '-c:v', 'libwebp', '-quality', str(quality), '-compression_level', '5',
        '-f', 'webp', '-'
    ]
    p = subprocess.run(cmd, input=rgba.tobytes(), stdout=subprocess.PIPE, check=True)
    return p.stdout


def recolor_rgba(rgba, target_hex, secondary_hex=None, preserve_lightness=0.45, contrast=1.05, tip_hex=None, brighten_dark_source=False):
    """Smooth luminance-preserving recoloring so dark bases can turn bright silver/porcelain cleanly."""
    out = rgba.astype(np.float32) / 255.0
    rgb = out[:, :, :3]
    alpha = out[:, :, 3:4]
    lum = 0.299 * rgb[:, :, 0:1] + 0.587 * rgb[:, :, 1:2] + 0.114 * rgb[:, :, 2:3]
    vis = alpha[:, :, 0] > 0.05
    if np.any(vis):
        p05, p95 = np.percentile(lum[vis], [5, 95])
        span = max(p95 - p05, 0.12)
        norm_lum = np.clip((lum - p05) / span, 0.0, 1.0)
    else:
        norm_lum = lum

    base = hex_to_rgb01(target_hex).reshape((1, 1, 3))
    if brighten_dark_source:
        # Lift shading curve for light target colors (silver-ash hair, porcelain jacket, blonde hair)
        shade = np.clip(0.76 + 0.30 * norm_lum * contrast, 0.62, 1.08)
    else:
        shade = np.clip(0.68 + 0.42 * norm_lum * contrast, 0.45, 1.12)

    colored = base * shade
    if secondary_hex is not None:
        sec = hex_to_rgb01(secondary_hex).reshape((1, 1, 3))
        # Apply secondary accent ONLY to the crispest highlight/trim bands (top 22% luminance)
        mix = np.clip((norm_lum - 0.76) * 4.2, 0.0, 0.85)
        colored = colored * (1.0 - mix) + (sec * (0.85 + 0.20 * norm_lum)) * mix

    if tip_hex is not None:
        h = rgba.shape[0]
        grad = np.linspace(0.0, 1.0, h, dtype=np.float32).reshape((h, 1, 1))
        tmask = np.clip((grad - 0.56) / 0.44, 0.0, 1.0)
        tip = hex_to_rgb01(tip_hex).reshape((1, 1, 3))
        colored = colored * (1.0 - tmask) + (tip * (0.82 + 0.24 * norm_lum)) * tmask

    if preserve_lightness > 0 and not brighten_dark_source:
        crease = np.clip(norm_lum / 0.22, 0.0, 1.0)
        colored = colored * (1.0 - preserve_lightness * 0.32 * (1.0 - crease))

    res = np.concatenate([np.clip(colored, 0.0, 1.0), alpha], axis=2)
    return (res * 255.0).astype(np.uint8)


def paint_heterochromia_eye(rgba, left_hex, right_hex, split_eyes=False):
    """
    Recolors VRoid iris sheet.
    When split_eyes=True (Sera canon heterochromia), left UV half (u<0.5, char right eye)
    gets left_hex (#38A8A5 teal) and right UV half (u>=0.5, char left eye) gets right_hex (#D9A441 amber),
    with anime upper-lid depth shadow & crisp luminous lower iris crescent!
    """
    h, w, _ = rgba.shape
    out = rgba.astype(np.float32) / 255.0
    rgb = out[:, :, :3]
    alpha = out[:, :, 3:4]
    lum = 0.299 * rgb[:, :, 0:1] + 0.587 * rgb[:, :, 1:2] + 0.114 * rgb[:, :, 2:3]

    if not split_eyes:
        left_c = recolor_rgba(rgba, left_hex, preserve_lightness=0.4)
        right_c = recolor_rgba(rgba, right_hex, preserve_lightness=0.4)
        grad = np.linspace(0.0, 1.0, h, dtype=np.float32).reshape((h, 1, 1))
        res = left_c.astype(np.float32) * (1.0 - grad * 0.65) + right_c.astype(np.float32) * (grad * 0.65)
        return np.clip(res, 0, 255).astype(np.uint8)

    # Rich anime heterochromia shading per eye half
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32).reshape((h, 1, 1))
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32).reshape((1, w, 1))

    c_left = hex_to_rgb01(left_hex).reshape((1, 1, 3))
    c_right = hex_to_rgb01(right_hex).reshape((1, 1, 3))
    # Viewer left (Sera's right eye) = cyan/teal left_hex; viewer right (Sera's left eye) = warm amber right_hex
    base = np.where(xx < 0.5, c_left, c_right)

    # Detect dark pupil & outer iris ring from original luminance
    vis = alpha[:, :, 0] > 0.1
    if np.any(vis):
        p10, p90 = np.percentile(lum[vis], [10, 90])
        span = max(p90 - p10, 0.12)
        nlum = np.clip((lum - p10) / span, 0.0, 1.0)
    else:
        nlum = lum

    # Anime iris lighting: deep rich top shade (yy < 0.45), glowing vibrant lower crescent (yy > 0.55)
    vert_shade = np.clip(0.55 + 0.85 * ((yy - 0.18) / 0.72), 0.42, 1.32)
    # Preserve crisp dark pupil center (nlum < 0.22)
    pupil_mask = np.clip((nlum - 0.14) / 0.18, 0.0, 1.0)
    colored = base * vert_shade * (0.18 + 0.88 * pupil_mask)
    # Luminous lower crescent glow inside each iris
    lower_glow = np.clip((yy - 0.56) / 0.28, 0.0, 1.0) * np.clip((0.86 - yy) / 0.12, 0.0, 1.0) * pupil_mask
    colored = colored + (base * 0.45 + 0.25) * lower_glow * 0.45

    res = np.concatenate([np.clip(colored, 0.0, 1.0), alpha], axis=2)
    return (res * 255.0).astype(np.uint8)


def enhance_face_skin_blush(rgba):
    """Adds subtle warm anime cheek blush & soft nose-bridge tint onto VRoid Face_00_SKIN."""
    h, w, _ = rgba.shape
    out = rgba.astype(np.float32) / 255.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    yn = yy / h
    xn = xx / w
    # Soft rosy-peach cheek blush ellipses (matching VRoid Face UV cheek positions)
    blush_l = np.exp(-(((xn - 0.31) / 0.075) ** 2 + ((yn - 0.665) / 0.045) ** 2))
    blush_r = np.exp(-(((xn - 0.69) / 0.075) ** 2 + ((yn - 0.665) / 0.045) ** 2))
    nose_tint = np.exp(-(((xn - 0.50) / 0.022) ** 2 + ((yn - 0.650) / 0.030) ** 2))
    blush = np.clip((blush_l + blush_r) * 0.16 + nose_tint * 0.07, 0.0, 0.22)[:, :, None]
    blush_col = np.array([0.96, 0.54, 0.52], dtype=np.float32).reshape((1, 1, 3))
    out[:, :, :3] = out[:, :, :3] * (1.0 - blush) + blush_col * blush
    return (np.clip(out, 0.0, 1.0) * 255.0).astype(np.uint8)


def clean_body_skin_remove_socks(rgba):
    """
    Removes VRoid Sendagaya_Shibu's painted brown knee-high socks from Body_00_SKIN
    (bottom-left and bottom-right leg rectangles) and replaces them with matched smooth peach skin
    plus gentle anime knee blush!
    """
    h, w, _ = rgba.shape
    out = rgba.astype(np.float32)
    # Sample clean leg skin strip right above the sock line (y = 0.65..0.72, x = 0.03..0.21)
    y_sock = int(h * 0.742)
    x_left_end = int(w * 0.244)
    x_right_start = int(w * 0.756)

    # Compute smooth column-wise skin tone from clean upper calves so shading matches seamlessly
    sample_l = np.median(out[int(h * 0.64):int(h * 0.73), :x_left_end, :3], axis=0, keepdims=True)
    sample_r = np.median(out[int(h * 0.64):int(h * 0.73), x_right_start:, :3], axis=0, keepdims=True)

    # Add gentle warm shading toward the ankle so legs feel volumetric, not flat
    rows = h - y_sock
    grad = np.linspace(1.0, 0.94, rows, dtype=np.float32).reshape((rows, 1, 1))
    out[y_sock:, :x_left_end, :3] = sample_l * grad
    out[y_sock:, :x_left_end, 3] = 255.0
    out[y_sock:, x_right_start:, :3] = sample_r * grad
    out[y_sock:, x_right_start:, 3] = 255.0

    # Subtle warm anime knee blush around y = 0.70..0.75 on both legs
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    yn, xn = yy / h, xx / w
    kl = np.exp(-(((xn - 0.12) / 0.06) ** 2 + ((yn - 0.72) / 0.035) ** 2))
    kr = np.exp(-(((xn - 0.88) / 0.06) ** 2 + ((yn - 0.72) / 0.035) ** 2))
    kb = np.clip((kl + kr) * 0.11, 0.0, 0.14)[:, :, None]
    blush = np.array([235.0, 162.0, 148.0], dtype=np.float32).reshape((1, 1, 3))
    out[:, :, :3] = out[:, :, :3] * (1.0 - kb) + blush * kb

    # Ensure full opacity on exposed hip-cutout & forearm skin zones
    return np.clip(out, 0, 255).astype(np.uint8)


def make_sera_cloth_atlas_2048():
    """
    Generates a crisp 2048x2048 hand-painted anime tactical fabric atlas aligned with
    `scripts/blender_build_sera.py`'s CLOTH_UV semantic layout.
    """
    W = H = 2048
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(1337)

    def fill_rect(u0, v0, u1, v1, base_hex, style='plain'):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(base_hex).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))

        # Subtle micro-fabric grain
        grain = rng.normal(0, 2.2, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        if style == 'jacket':
            # Crisp porcelain runner jacket: deeper hem/collar AO, sharp double-stitched seams, sculpted fold depth + teal piping
            ao = 0.84 + 0.19 * (1.0 - yy)
            tex *= ao
            # Crisp structural panel seams + subtle recessed shadow beside each seam for micro-relief
            seam_v = ((np.abs(xx - 0.25) < 0.0045) | (np.abs(xx - 0.75) < 0.0045) | (np.abs(xx - 0.50) < 0.0035)).astype(np.float32)
            seam_h = ((np.abs(yy - 0.22) < 0.0045) | (np.abs(yy - 0.85) < 0.0055)).astype(np.float32)
            seam_hi = ((np.abs(xx - 0.256) < 0.003) | (np.abs(xx - 0.756) < 0.003) | (np.abs(yy - 0.226) < 0.003)).astype(np.float32)
            seam = np.clip(seam_v + seam_h, 0.0, 1.0)
            tex = tex * (1.0 - seam * 0.28) + seam_hi * 12.0
            # Fine technical ripstop micro-grid so porcelain jacket feels woven, never plastic
            weave = (np.sin(xx * math.pi * 120.0) * np.sin(yy * math.pi * 120.0)) * 2.4
            tex += weave
            # Crisp muted teal Axiom calibration trim line near bottom hem & collar border
            teal = hex_to_rgb255('#27B0A2').astype(np.float32).reshape((1, 1, 3))
            trim = ((np.abs(yy - 0.91) < 0.012) | (np.abs(yy - 0.06) < 0.010)).astype(np.float32)
            tex = tex * (1.0 - trim * 0.88) + teal * (trim * 0.88)
            # Painted directional cloth fold creases
            folds = (np.sin(xx * math.pi * 10.0) * 7.5 + np.sin(xx * math.pi * 22.0 + 0.8) * 3.0) * np.sin(yy * math.pi)
            tex += folds
        elif style == 'bodysuit':
            # Graphite compression rib-knit bodysuit with crisp anatomical panel lines & strong vertical value depth
            rib = np.sin(xx * math.pi * 76.0) * 4.0
            ao = 0.78 + 0.26 * (1.0 - yy)
            tex = tex * ao + rib
            panel = ((np.abs(xx - 0.34) < 0.007) | (np.abs(xx - 0.66) < 0.007) | (np.abs(yy - 0.45) < 0.007)).astype(np.float32)
            panel_hi = ((np.abs(xx - 0.348) < 0.004) | (np.abs(xx - 0.652) < 0.004)).astype(np.float32)
            tex = tex * (1.0 - panel * 0.36) + panel_hi * 10.0
            # Fine teal calibration dash line on chest seam
            teal = hex_to_rgb255('#27B0A2').astype(np.float32).reshape((1, 1, 3))
            tline = ((np.abs(yy - 0.45) < 0.0035) & (xx > 0.34) & (xx < 0.66)).astype(np.float32)
            tex = tex * (1.0 - tline * 0.78) + teal * (tline * 0.78)
        elif style == 'shorts':
            # Dark tactical cargo shorts with pronounced ripstop crosshatch + stitched cargo seam lines + deep hem AO
            rip = (np.sin(xx * math.pi * 56.0) * np.sin(yy * math.pi * 56.0)) * 3.8
            ao = 0.76 + 0.28 * (1.0 - yy)
            tex = tex * ao + rip
            seam = ((np.abs(yy - 0.84) < 0.010) | (np.abs(yy - 0.20) < 0.007) | (np.abs(xx - 0.20) < 0.006) | (np.abs(xx - 0.80) < 0.006)).astype(np.float32)
            seam_hi = ((np.abs(yy - 0.852) < 0.005) | (np.abs(xx - 0.208) < 0.004) | (np.abs(xx - 0.792) < 0.004)).astype(np.float32)
            tex = tex * (1.0 - seam * 0.36) + seam_hi * 11.0
        elif style == 'boots':
            # Chunky combat boots: matte tactical leather upper -> crisp welt seam -> deep lugged gyro-tread sole + asphalt scuff
            sole = (yy > 0.76).astype(np.float32)
            welt = (np.abs(yy - 0.76) < 0.012).astype(np.float32)
            tex = tex * (1.0 - sole * 0.42) + welt * 16.0
            tread = sole * (np.sin(xx * math.pi * 28.0) > 0.0).astype(np.float32)
            tex = tex * (1.0 - tread * 0.26)
            # Subtle warm gray asphalt scuffing along toe area (yy=0.58..0.74)
            scuff = np.exp(-(((yy - 0.67) / 0.065) ** 2)) * np.clip(rng.normal(0.5, 0.35, (rh, rw, 1)), 0.0, 1.0)
            scuff_col = hex_to_rgb255('#8A9096').astype(np.float32).reshape((1, 1, 3))
            tex = tex * (1.0 - scuff * 0.32) + scuff_col * (scuff * 0.32)
        elif style == 'bandage':
            # White medical gauze bandage wrap with sharper overlapping tape bands & warm cream fold shadows!
            wrap_phase = (yy * 7.5 + xx * 0.35) % 1.0
            edge_shadow = np.exp(-((wrap_phase / 0.11) ** 2)) * 0.34
            edge_hi = np.exp(-(((wrap_phase - 0.14) / 0.06) ** 2)) * 10.0
            weave = (np.sin(xx * math.pi * 100.0) + np.sin(yy * math.pi * 100.0)) * 3.0
            tex = tex * (1.0 - edge_shadow) + edge_hi + weave
        elif style == 'webbing':
            # Heavy tactical nylon webbing straps & pouches with crisp diagonal weave & stitched edge highlight
            diag = np.sin((xx * 42.0 + yy * 42.0) * math.pi) * 5.2
            edge = ((yy < 0.09) | (yy > 0.91)).astype(np.float32)
            stitch = (((np.abs(yy - 0.14) < 0.012) | (np.abs(yy - 0.86) < 0.012)) & (np.sin(xx * math.pi * 40.0) > 0.2)).astype(np.float32)
            tex = tex + diag - edge * 18.0 + stitch * 16.0
        elif style == 'gloves':
            # Matte rubberized fingerless gloves & cuffs with crisp ribbing
            rib = np.sin(yy * math.pi * 32.0) * 4.8
            tex = tex + rib

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    # Paint full tiles (with bleed margin beyond CLOTH_UV rects so zero mipmap bleeding!)
    fill_rect(0.00, 0.00, 0.50, 0.50, '#EDEBE4', 'jacket')
    fill_rect(0.50, 0.00, 1.00, 0.50, '#4D5A66', 'bodysuit')
    fill_rect(0.00, 0.50, 0.50, 0.75, '#2B333C', 'shorts')
    fill_rect(0.00, 0.75, 0.50, 1.00, '#3B424A', 'boots')
    fill_rect(0.50, 0.50, 0.75, 0.75, '#262A2E', 'gloves')
    fill_rect(0.75, 0.50, 1.00, 0.75, '#EAE7DE', 'bandage')
    fill_rect(0.50, 0.75, 1.00, 1.00, '#363E47', 'webbing')
    return atlas


def make_sera_metal_atlas_1024():
    """1024x1024 directional brushed metal/enamel/accent/crimson-cord atlas matching METAL_UV."""
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(77)

    def paint(u0, v0, u1, v1, hx, streak_amp=6.0, patina=False):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        streak = rng.normal(0, streak_amp, (rh, 1, 1)).astype(np.float32)
        grain = rng.normal(0, 3.0, (rh, rw, 1)).astype(np.float32)
        grad = 0.88 + 0.22 * (1.0 - np.abs(yy - 0.35))
        tex = rgb * grad + streak + grain
        if patina:
            # Subtle weathered antique rust/iron variation for LCP-02 parish bell
            xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
            mottle = (np.sin(xx * 18.0) * np.cos(yy * 14.0)) * 12.0
            tex += mottle
        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#262A2E', 5.0)               # gunmetal
    paint(0.50, 0.00, 1.00, 0.50, '#9A7B52', 4.0, patina=True)  # weathered iron/bronze bell
    paint(0.00, 0.50, 0.50, 1.00, '#EDEBE4', 3.0)               # porcelain tonfa blade spine
    paint(0.50, 0.50, 1.00, 0.75, '#27B0A2', 4.0)               # Axiom muted teal edge/LED/hairpin
    paint(0.50, 0.75, 1.00, 1.00, '#7A2430', 5.0)               # Rite crimson bell cord
    return atlas


def make_sera_visor_texture():
    """
    Sleek 256x128 smoked-cyan optical half-visor lens with subtle diagonal specular streak,
    crisp teal border highlight, & micro calibration ticks — readable at arena distance while
    keeping Sera's heterochromia eyes vivid behind it!
    """
    H, W = 128, 256
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    tint = hex_to_rgb255('#8CB8BC').astype(np.float32).reshape((1, 1, 3))
    accent = hex_to_rgb255('#27B0A2').astype(np.float32).reshape((1, 1, 3))
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32).reshape((H, 1, 1))
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32).reshape((1, W, 1))
    diag = np.exp(-(((yy - 0.24 - 0.14 * (xx - 0.5)) / 0.10) ** 2)) * 64.0
    edge = np.maximum(np.exp(-((yy / 0.11) ** 2)), np.exp(-(((1.0 - yy) / 0.09) ** 2)))
    rgb = tint * (1.0 - edge * 0.60) + accent * (edge * 0.60) + diag
    # Balanced smoked-glass opacity (~60/255 = 24% center, ~142/255 = 56% edge)
    alpha = np.clip(60.0 + edge * 82.0 + diag * 0.35, 58.0, 150.0)
    tick = (((xx < 0.11) | (xx > 0.89)) & (np.abs(yy - 0.50) < 0.024)).astype(np.float32)
    rgb = np.clip(rgb + tick * 85.0, 0, 255)
    alpha = np.clip(alpha + tick * 75.0, 0, 210)
    rgba[:, :, :3] = rgb.astype(np.uint8)
    rgba[:, :, 3] = alpha[:, :, 0].astype(np.uint8)
    return rgba


def make_kaelen_cloth_atlas_2048():
    """
    Generates a crisp 2048x2048 hand-painted Division I tactical textile atlas aligned with
    `scripts/blender_build_kaelen.py`'s CLOTH_UV semantic layout.
    """
    W = H = 2048
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(2077)

    def fill_rect(u0, v0, u1, v1, base_hex, style='plain'):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(base_hex).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        grain = rng.normal(0, 2.2, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        if style == 'coat':
            # Division I matte cobalt-graphite trench wool: deeper hem AO, crisp tailored seam lines, vernier trim & folds
            ao = 0.80 + 0.24 * (1.0 - yy)
            tex *= ao
            twill = np.sin((xx * 96.0 + yy * 96.0) * math.pi) * 2.8
            tex += twill
            seam_v = ((np.abs(xx - 0.22) < 0.0045) | (np.abs(xx - 0.78) < 0.0045) | (np.abs(xx - 0.50) < 0.004)).astype(np.float32)
            seam_h = ((np.abs(yy - 0.16) < 0.0045) | (np.abs(yy - 0.88) < 0.0055)).astype(np.float32)
            seam_hi = ((np.abs(xx - 0.226) < 0.003) | (np.abs(xx - 0.774) < 0.003)).astype(np.float32)
            seam = np.clip(seam_v + seam_h, 0.0, 1.0)
            tex = tex * (1.0 - seam * 0.34) + seam_hi * 11.0
            # Subtle Axiom porcelain vernier stencil ticks near lower hem & upper lapel edge
            porc = hex_to_rgb255('#E6E4DC').astype(np.float32).reshape((1, 1, 3))
            trim = ((np.abs(yy - 0.925) < 0.0065) & (np.sin(xx * math.pi * 24.0) > -0.35)).astype(np.float32)
            tex = tex * (1.0 - trim * 0.55) + porc * (trim * 0.55)
            # Painted vertical coat drape creases
            folds = (np.sin(xx * math.pi * 8.0) * 8.5 + np.cos(xx * math.pi * 16.0) * 3.5) * (0.35 + 0.65 * yy)
            tex += folds
        elif style == 'vest':
            # Crisp porcelain matte tactical vest (#E6E4DC) with contoured chest armor seams & cool side AO
            side_ao = 1.0 - 0.14 * np.abs(xx - 0.5) * 2.0
            vert_ao = 0.86 + 0.16 * (1.0 - yy)
            tex *= side_ao * vert_ao
            weave = (np.sin(xx * math.pi * 104.0) * np.sin(yy * math.pi * 104.0)) * 2.2
            tex += weave
            # Center placket seam & twin contoured tactical chest panel seams
            panel = (
                (np.abs(xx - 0.50) < 0.007)
                | (np.abs(xx - 0.30) < 0.005)
                | (np.abs(xx - 0.70) < 0.005)
                | (np.abs(yy - 0.44) < 0.005)
                | (np.abs(yy - 0.78) < 0.005)
            ).astype(np.float32)
            panel_hi = ((np.abs(xx - 0.510) < 0.004) | (np.abs(xx - 0.307) < 0.003)).astype(np.float32)
            tex = tex * (1.0 - panel * 0.28) + panel_hi * 12.0
        elif style == 'trousers':
            # Dark combat twill trousers with subtle vertical crease depth & stitched tactical seams
            ao = 0.76 + 0.26 * (1.0 - yy)
            twill = (np.sin(xx * math.pi * 64.0) * np.sin(yy * math.pi * 64.0)) * 3.0
            tex = tex * ao + twill
            seam = ((np.abs(xx - 0.25) < 0.006) | (np.abs(xx - 0.75) < 0.006) | (np.abs(yy - 0.52) < 0.007)).astype(np.float32)
            seam_hi = ((np.abs(xx - 0.258) < 0.0035) | (np.abs(xx - 0.742) < 0.0035)).astype(np.float32)
            tex = tex * (1.0 - seam * 0.35) + seam_hi * 10.0
        elif style == 'boots':
            # Chunky Axiom combat boots: matte leather upper -> crisp welt -> lugged dark tread sole + mild field dust
            sole = (yy > 0.76).astype(np.float32)
            welt = (np.abs(yy - 0.76) < 0.012).astype(np.float32)
            tex = tex * (1.0 - sole * 0.40) + welt * 16.0
            tread = sole * (np.sin(xx * math.pi * 26.0) > 0.0).astype(np.float32)
            tex = tex * (1.0 - tread * 0.26)
            dust = np.exp(-(((yy - 0.68) / 0.07) ** 2)) * np.clip(rng.normal(0.45, 0.3, (rh, rw, 1)), 0.0, 1.0)
            dust_col = hex_to_rgb255('#6A7078').astype(np.float32).reshape((1, 1, 3))
            tex = tex * (1.0 - dust * 0.24) + dust_col * (dust * 0.24)
        elif style == 'turtleneck':
            # Rib-knit dark charcoal compression turtleneck & matte recoil gloves
            rib = np.sin(xx * math.pi * 68.0) * 4.2
            tex = tex * (0.86 + 0.16 * (1.0 - yy)) + rib
        elif style == 'parchment':
            # LCP-02 Folded Rite Prayer Slip on redacted Axiom telemetry paper (#EFE8DA)
            edge_ao = 0.88 + 0.12 * np.sin(xx * math.pi) * np.sin(yy * math.pi)
            tex *= edge_ao
            # Tiny calligraphic dark-ink lines + 2 dark Axiom censor bars across the folded slip!
            ink_lines = ((np.sin(yy * math.pi * 16.0) > 0.72) & (xx > 0.14) & (xx < 0.86)).astype(np.float32)
            censor_bar = (((np.abs(yy - 0.36) < 0.035) | (np.abs(yy - 0.68) < 0.035)) & (xx > 0.18) & (xx < 0.78)).astype(np.float32)
            ink_col = hex_to_rgb255('#362A24').astype(np.float32).reshape((1, 1, 3))
            tex = tex * (1.0 - ink_lines * 0.45) + ink_col * (ink_lines * 0.45)
            tex = tex * (1.0 - censor_bar * 0.72) + ink_col * (censor_bar * 0.72)
        elif style == 'leather':
            # Tactical dark-brown leather bandolier, ammo pouches & belts with warm burnish & stitched border
            leather_grain = rng.normal(0, 4.0, (rh, rw, 1)).astype(np.float32)
            grad = 0.82 + 0.24 * np.sin(yy * math.pi)
            edge = ((yy < 0.08) | (yy > 0.92)).astype(np.float32)
            stitch = (((np.abs(yy - 0.14) < 0.012) | (np.abs(yy - 0.86) < 0.012)) & (np.sin(xx * math.pi * 38.0) > 0.25)).astype(np.float32)
            stitch_col = hex_to_rgb255('#B89668').astype(np.float32).reshape((1, 1, 3))
            tex = tex * grad + leather_grain - edge * 18.0
            tex = tex * (1.0 - stitch * 0.65) + stitch_col * (stitch * 0.65)

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    fill_rect(0.00, 0.00, 0.50, 0.50, '#2D4668', 'coat')
    fill_rect(0.50, 0.00, 1.00, 0.50, '#E6E4DC', 'vest')
    fill_rect(0.00, 0.50, 0.50, 0.75, '#262A2E', 'trousers')
    fill_rect(0.00, 0.75, 0.50, 1.00, '#1F242B', 'boots')
    fill_rect(0.50, 0.50, 0.75, 0.75, '#21262D', 'turtleneck')
    fill_rect(0.75, 0.50, 1.00, 0.75, '#EFE8DA', 'parchment')
    fill_rect(0.50, 0.75, 1.00, 1.00, '#3F3229', 'leather')
    return atlas


def make_kaelen_metal_atlas_1024():
    """1024x1024 directional brushed Axiom gunmetal / antique brass / porcelain / ice-blue coil atlas."""
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(88)

    def paint(u0, v0, u1, v1, hx, streak_amp=5.5, glow_core=False):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        streak = rng.normal(0, streak_amp, (rh, 1, 1)).astype(np.float32)
        grain = rng.normal(0, 2.8, (rh, rw, 1)).astype(np.float32)
        grad = 0.84 + 0.26 * (1.0 - np.abs(yy - 0.35))
        tex = rgb * grad + streak + grain
        if glow_core:
            core = np.exp(-(((yy - 0.5) / 0.22) ** 2)) * 55.0
            tex += core
        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#262A2E', 6.0)                  # gunmetal
    paint(0.50, 0.00, 1.00, 0.50, '#C98B3A', 5.0)                  # antique brass
    paint(0.00, 0.50, 0.50, 1.00, '#E6E4DC', 3.0)                  # porcelain enamel
    paint(0.50, 0.50, 1.00, 1.00, '#8FC3D6', 3.0, glow_core=True)  # conductive ice-blue rail coil
    return atlas


def make_lyra_cloth_atlas_2048():
    """
    Generates a rich 2048x2048 hand-painted Sanctuary Warden textile atlas aligned with
    `scripts/blender_build_lyra.py`'s CLOTH_UV layout:
      - Champagne-ivory liturgical coat with delicate bronze hem scrollwork
      - Deep oxblood pleated wool skirt with vertical pleat shadows, bronze border, & subtle salt dust
      - Indigo inner tunic, dark boots, dark leather gloves, veil + oxblood edge trim, embroidered shawl
    """
    W = H = 2048
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(4096)

    def fill_rect(u0, v0, u1, v1, base_hex, style='plain'):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(base_hex).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        grain = rng.normal(0, 2.0, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        bronze = hex_to_rgb255('#B8934A').astype(np.float32).reshape((1, 1, 3))
        oxblood = hex_to_rgb255('#7A2430').astype(np.float32).reshape((1, 1, 3))
        salt = hex_to_rgb255('#EFECE4').astype(np.float32).reshape((1, 1, 3))

        if style == 'coat':
            # Champagne-ivory tailored liturgical wool with warm plum-tinted bottom AO & bronze hem border
            ao = 0.84 + 0.19 * (1.0 - yy)
            tex *= ao
            weave = (np.sin(xx * math.pi * 110.0) * np.sin(yy * math.pi * 110.0)) * 2.0
            tex += weave
            # Tailored vertical princess-seam stitching + soft vertical drapery folds
            seam = ((np.abs(xx - 0.25) < 0.004) | (np.abs(xx - 0.75) < 0.004) | (np.abs(xx - 0.50) < 0.004)).astype(np.float32)
            tex = tex * (1.0 - seam * 0.22)
            folds = np.sin(xx * math.pi * 12.0) * 6.0 * (0.25 + 0.75 * yy)
            tex += folds
            # Ornate antique-bronze border band & geometric cathedral filigree near hem (yy = 0.86..0.95)
            b_line = ((np.abs(yy - 0.935) < 0.011) | (np.abs(yy - 0.880) < 0.007)).astype(np.float32)
            scroll = ((yy > 0.885) & (yy < 0.928) & (np.abs(np.sin(xx * math.pi * 22.0) * 0.018 - (yy - 0.906)) < 0.005)).astype(np.float32)
            orn = np.clip(b_line + scroll, 0.0, 1.0)
            tex = tex * (1.0 - orn * 0.85) + bronze * (orn * 0.85)
        elif style == 'skirt':
            # Deep oxblood pleated wool: strong vertical accordion pleat shading + bronze hem embroidery + fine white salt dust!
            pleat_ao = 0.76 + 0.30 * (0.5 + 0.5 * np.sin(xx * math.pi * 28.0))
            vert_ao = 0.82 + 0.22 * (1.0 - yy)
            tex = tex * pleat_ao * vert_ao
            # Antique-bronze cathedral embroidery band near ankle hem (yy = 0.87..0.93)
            b_trim = ((np.abs(yy - 0.915) < 0.010) | (np.abs(yy - 0.882) < 0.006)).astype(np.float32)
            tex = tex * (1.0 - b_trim * 0.80) + bronze * (b_trim * 0.80)
            # Subtle white cathedral salt-dusting at very bottom hem (yy > 0.93)
            dust = np.clip((yy - 0.925) / 0.075, 0.0, 1.0) * np.clip(0.55 + 0.45 * np.sin(xx * math.pi * 18.0), 0.0, 1.0) * 0.35
            tex = tex * (1.0 - dust) + salt * dust
        elif style == 'tunic':
            # Deep indigo liturgical inner tunic with fine vertical ribbing & subtle sheen
            rib = np.sin(xx * math.pi * 72.0) * 3.0
            tex = tex * (0.86 + 0.16 * (1.0 - yy)) + rib
        elif style == 'boots':
            # Sleek dark brown-plum warden ankle boots with crisp sole welt
            sole = (yy > 0.78).astype(np.float32)
            welt = (np.abs(yy - 0.78) < 0.012).astype(np.float32)
            tex = tex * (1.0 - sole * 0.38) + welt * 14.0
        elif style == 'gloves':
            # Supple matte dark leather gloves
            tex = tex * (0.90 + 0.12 * (1.0 - yy))
        elif style == 'veil':
            # Champagne-ivory veil fabric with crisp oxblood trim stripe clearly visible along outer hem & front border!
            tex = tex * (0.90 + 0.12 * (1.0 - yy)) + np.sin(xx * math.pi * 12.0) * 5.0 * yy
            trim = ((np.abs(yy - 0.855) < 0.028) | (np.abs(yy - 0.940) < 0.016) | (yy < 0.042)).astype(np.float32)
            gold_piping = ((np.abs(yy - 0.815) < 0.010) | (np.abs(yy - 0.054) < 0.008)).astype(np.float32)
            tex = tex * (1.0 - trim * 0.88) + oxblood * (trim * 0.88)
            tex = tex * (1.0 - gold_piping * 0.82) + bronze * (gold_piping * 0.82)
        elif style == 'embroidery':
            # Rich baroque antique-bronze liturgical scrollwork embroidered across champagne-ivory V-shawl collar!
            tex = tex * (0.90 + 0.12 * (1.0 - yy))
            border = ((yy < 0.12) | (yy > 0.86)).astype(np.float32)
            vine1 = (np.abs(np.sin(xx * math.pi * 16.0) * 0.24 + 0.50 - yy) < 0.052).astype(np.float32)
            vine2 = (np.abs(np.cos(xx * math.pi * 32.0) * 0.16 + 0.50 - yy) < 0.036).astype(np.float32)
            nodes_dot = ((np.sin(xx * math.pi * 16.0) ** 2 > 0.80) & (np.abs(yy - 0.50) < 0.10)).astype(np.float32)
            filigree = np.clip(border + vine1 * 0.92 + vine2 * 0.72 + nodes_dot * 0.65, 0.0, 1.0)
            dark_gold = hex_to_rgb255('#8A6628').astype(np.float32).reshape((1, 1, 3))
            # Crisp dark-bronze edge contrast so shawl embroidery pops cleanly in 3D!
            edge_halo = (np.abs(np.sin(xx * math.pi * 16.0) * 0.24 + 0.50 - yy) < 0.072).astype(np.float32) * (1.0 - filigree)
            tex = tex * (1.0 - edge_halo * 0.35) + dark_gold * (edge_halo * 0.35)
            tex = tex * (1.0 - filigree * 0.92) + bronze * (filigree * 0.92)

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    fill_rect(0.00, 0.00, 0.50, 0.50, '#DFC592', 'coat')
    fill_rect(0.50, 0.00, 1.00, 0.50, '#7A2430', 'skirt')
    fill_rect(0.00, 0.50, 0.50, 0.75, '#1B1830', 'tunic')
    fill_rect(0.00, 0.75, 0.50, 1.00, '#2A1A1E', 'boots')
    fill_rect(0.50, 0.50, 0.75, 0.75, '#2C1E22', 'gloves')
    fill_rect(0.75, 0.50, 1.00, 0.75, '#DFC592', 'veil')
    fill_rect(0.50, 0.75, 1.00, 1.00, '#DFC592', 'embroidery')
    return atlas


def make_lyra_metal_atlas_1024():
    """1024x1024 wrought iron / aged bronze / printed Axiom pressure-gauge dial / oxblood enamel atlas."""
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(91)

    def paint(u0, v0, u1, v1, hx, streak_amp=5.0, is_dial=False):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        streak = rng.normal(0, streak_amp, (rh, 1, 1)).astype(np.float32)
        grain = rng.normal(0, 2.5, (rh, rw, 1)).astype(np.float32)
        grad = 0.86 + 0.24 * (1.0 - np.abs(yy - 0.35))
        tex = rgb * grad + streak + grain
        if is_dial:
            # Crisp circular Axiom pressure gauge dial with dark graduation ticks & red warning needle!
            dx = (xx - 0.5) * 2.0
            dy = (yy - 0.5) * 2.0
            rad = np.sqrt(dx * dx + dy * dy)
            ang = np.arctan2(dy, dx)
            ring_outer = ((rad > 0.78) & (rad < 0.88)).astype(np.float32)
            ticks = ((rad > 0.62) & (rad < 0.80) & (np.abs(np.sin(ang * 6.0)) < 0.14)).astype(np.float32)
            # Pointer needle pointing upper-right (~ -38 deg)
            needle = ((rad < 0.68) & (np.abs(dx * 0.62 + dy * 0.78) < 0.045) & (dx * 0.78 - dy * 0.62 > -0.10)).astype(np.float32)
            pivot = (rad < 0.11).astype(np.float32)
            dark = hex_to_rgb255('#262224').astype(np.float32).reshape((1, 1, 3))
            red = hex_to_rgb255('#A82830').astype(np.float32).reshape((1, 1, 3))
            ink = np.clip(ring_outer + ticks + pivot, 0.0, 1.0)
            tex = tex * (1.0 - ink * 0.85) + dark * (ink * 0.85)
            tex = tex * (1.0 - needle * 0.90) + red * (needle * 0.90)
        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#2A2024', 5.0)                # wrought iron
    paint(0.50, 0.00, 1.00, 0.50, '#B8934A', 5.0)                # aged liturgical bronze
    paint(0.00, 0.50, 0.50, 1.00, '#EFE8DA', 1.5, is_dial=True)  # Axiom pressure gauge dial face
    paint(0.50, 0.50, 1.00, 1.00, '#7A2430', 4.0)                # oxblood enamel
    return atlas


def make_lyra_crystal_texture():
    """256x256 faceted translucent crimson salt crystal texture with warm internal core luminescence."""
    H = W = 256
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32).reshape((H, 1, 1))
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32).reshape((1, W, 1))
    deep = hex_to_rgb255('#8C1D28').astype(np.float32).reshape((1, 1, 3))
    bright = hex_to_rgb255('#E6565E').astype(np.float32).reshape((1, 1, 3))
    core = np.exp(-(((yy - 0.5) / 0.28) ** 2))
    facet = 0.86 + 0.24 * np.abs(np.sin(xx * math.pi * 6.0))
    rgb = (deep * (1.0 - core * 0.72) + bright * (core * 0.72)) * facet
    rgba[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = 222
    return rgba


def make_dante_cloth_atlas_2048():
    """
    2048x2048 Astrolabe Scriptorium textile atlas aligned with `scripts/blender_build_dante.py`:
      - TL: Deep Wine-Plum Cloak Outer Wool (#542838) with warm bronze border + teal-slate piping
      - TR: Alchemy Teal-Slate Cloak Inner Lining (#44635C) with subtle woven sheen & bronze border
      - Mid-L: Charcoal-Plum Tailored Waistcoat (#2E2731) with fine herringbone texture & welt seams
      - Bot-L: Dark Fitted Trousers (#231F28) with crisp vertical tailored crease shading
      - Mid-C: Crisp Ivory Linen Dress Shirt (#EFE8DA) with soft fold AO
      - Mid-R: LCP-02 Calculus + Rite Calligraphy Parchment Slip (#EFE6D2)
      - Bot-R: Burnished Dark Brown Leather for Boots, Belt, Bandolier, & Notebook (#3A2B26)
    """
    W = H = 2048
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(7070)

    def fill_rect(u0, v0, u1, v1, base_hex, style='plain'):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(base_hex).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        grain = rng.normal(0, 2.2, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        bronze = hex_to_rgb255('#B28A45').astype(np.float32).reshape((1, 1, 3))
        teal = hex_to_rgb255('#44635C').astype(np.float32).reshape((1, 1, 3))

        if style == 'cloak_outer':
            # Heavy wine-plum Scriptorium wool with vertical drapery shading + crisp bronze hem & teal piping!
            ao = 0.80 + 0.24 * (1.0 - yy)
            folds = np.sin(xx * math.pi * 10.0) * 8.5 * (0.25 + 0.75 * yy)
            weave = (np.sin(xx * math.pi * 96.0) * np.sin(yy * math.pi * 96.0)) * 2.4
            tex = tex * ao + folds + weave
            b_line = ((np.abs(yy - 0.925) < 0.016) | (np.abs(yy - 0.880) < 0.007)).astype(np.float32)
            t_pipe = (np.abs(yy - 0.955) < 0.015).astype(np.float32)
            tex = tex * (1.0 - b_line * 0.88) + bronze * (b_line * 0.88)
            tex = tex * (1.0 - t_pipe * 0.85) + teal * (t_pipe * 0.85)
        elif style == 'cloak_lining':
            # Distinctive Alchemy Teal-Slate inner cloak lining (#44635C) separating Dante cleanly from Vespera!
            ao = 0.84 + 0.22 * (1.0 - yy)
            folds = np.sin(xx * math.pi * 10.0) * 9.0 * (0.30 + 0.70 * yy)
            tex = tex * ao + folds
            b_edge = (np.abs(yy - 0.935) < 0.015).astype(np.float32)
            tex = tex * (1.0 - b_edge * 0.85) + bronze * (b_edge * 0.85)
        elif style == 'waistcoat':
            # Tailored charcoal-plum wool waistcoat with subtle vertical princess seams & herringbone texture
            ao = 0.84 + 0.20 * (1.0 - yy)
            herr = np.sin((xx * 90.0 + yy * 45.0) * math.pi) * 2.6
            seam = ((np.abs(xx - 0.50) < 0.006) | (np.abs(xx - 0.28) < 0.004) | (np.abs(xx - 0.72) < 0.004)).astype(np.float32)
            tex = (tex * ao + herr) * (1.0 - seam * 0.30)
        elif style == 'trousers':
            # Sleek tailored dark trousers with pressed vertical crease highlights
            ao = 0.78 + 0.24 * (1.0 - yy)
            crease = np.exp(-(((np.abs(xx - 0.50)) / 0.08) ** 2)) * 10.0
            tex = tex * ao + crease
        elif style == 'shirt':
            # Crisp ivory linen dress shirt with subtle woven cloth grain & gentle collar/fold shadow
            ao = 0.88 + 0.14 * (1.0 - yy)
            weave = (np.sin(xx * math.pi * 120.0) * np.sin(yy * math.pi * 120.0)) * 1.8
            placket = (np.abs(xx - 0.50) < 0.014).astype(np.float32) * 8.0
            tex = tex * ao + weave - placket
        elif style == 'parchment':
            # LCP-02 Calculus & Rite Calligraphy Scroll Slip
            edge_ao = 0.86 + 0.14 * np.sin(xx * math.pi) * np.sin(yy * math.pi)
            tex *= edge_ao
            ink = hex_to_rgb255('#2E2220').astype(np.float32).reshape((1, 1, 3))
            lines = ((np.sin(yy * math.pi * 18.0) > 0.72) & (xx > 0.12) & (xx < 0.88)).astype(np.float32)
            # Subtle integral/diagram arc on right half of slip
            arc = (np.abs((xx - 0.65) ** 2 + (yy - 0.52) ** 2 - 0.045) < 0.009).astype(np.float32)
            marks = np.clip(lines * 0.55 + arc * 0.75, 0.0, 1.0)
            tex = tex * (1.0 - marks) + ink * marks
        elif style == 'leather':
            # Burnished dark brown leather for cuffed riding boots, belt, bandolier, & pocket notebook
            grad = 0.80 + 0.26 * (1.0 - np.abs(yy - 0.30))
            lgrain = rng.normal(0, 3.6, (rh, rw, 1)).astype(np.float32)
            sole = (yy > 0.84).astype(np.float32)
            welt = (np.abs(yy - 0.84) < 0.012).astype(np.float32)
            cuff_band = (np.abs(yy - 0.16) < 0.010).astype(np.float32)
            tex = (tex * grad + lgrain) * (1.0 - sole * 0.36) + welt * 14.0 - cuff_band * 16.0

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    fill_rect(0.00, 0.00, 0.50, 0.50, '#542838', 'cloak_outer')
    fill_rect(0.50, 0.00, 1.00, 0.50, '#44635C', 'cloak_lining')
    fill_rect(0.00, 0.50, 0.50, 0.75, '#2E2731', 'waistcoat')
    fill_rect(0.00, 0.75, 0.50, 1.00, '#231F28', 'trousers')
    fill_rect(0.50, 0.50, 0.75, 0.75, '#EFE8DA', 'shirt')
    fill_rect(0.75, 0.50, 1.00, 0.75, '#EFE6D2', 'parchment')
    fill_rect(0.50, 0.75, 1.00, 1.00, '#3A2B26', 'leather')
    return atlas


def make_dante_metal_atlas_1024():
    """1024x1024 aged astrolabe bronze / dark iron / ivory slide-rule enamel / luminous quicksilver atlas."""
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(77)

    def paint(u0, v0, u1, v1, hx, streak_amp=5.0, is_scale=False, glow=False):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        streak = rng.normal(0, streak_amp, (rh, 1, 1)).astype(np.float32)
        grain = rng.normal(0, 2.6, (rh, rw, 1)).astype(np.float32)
        grad = 0.85 + 0.26 * (1.0 - np.abs(yy - 0.35))
        tex = rgb * grad + streak + grain
        if is_scale:
            # Fine slide-rule graduation ticks along ivory Vernier cursor
            ticks = ((np.sin(yy * math.pi * 24.0) > 0.75) & (xx < 0.45)).astype(np.float32)
            dark = hex_to_rgb255('#2A2220').astype(np.float32).reshape((1, 1, 3))
            tex = tex * (1.0 - ticks * 0.70) + dark * (ticks * 0.70)
        if glow:
            core = np.exp(-(((yy - 0.45) / 0.30) ** 2)) * 45.0
            tex += core
        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#B28A45', 5.5)                  # aged astrolabe bronze
    paint(0.50, 0.00, 1.00, 0.50, '#282026', 5.0)                  # dark ink iron
    paint(0.00, 0.50, 0.50, 1.00, '#EFE8DA', 2.0, is_scale=True)   # slide-rule ivory & notebook pages
    paint(0.50, 0.50, 1.00, 1.00, '#8FC8B8', 3.0, glow=True)       # luminous quicksilver orb
    return atlas


def make_dante_vial_texture():
    """256x256 translucent alchemy teal-slate glass ink vial texture with liquid meniscus highlight."""
    H = W = 256
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32).reshape((H, 1, 1))
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32).reshape((1, W, 1))
    deep_ink = hex_to_rgb255('#2D5E58').astype(np.float32).reshape((1, 1, 3))
    bright_teal = hex_to_rgb255('#78C8BA').astype(np.float32).reshape((1, 1, 3))
    glass_hi = hex_to_rgb255('#E8F6F2').astype(np.float32).reshape((1, 1, 3))
    # Lower 68% filled with luminous teal alchemy ink, upper 32% clear glass with vertical specular streak!
    liquid = (yy > 0.32).astype(np.float32)
    spec = np.exp(-(((xx - 0.28) / 0.08) ** 2)) * 0.72
    rgb = glass_hi * (1.0 - liquid) + (deep_ink * 0.45 + bright_teal * 0.55) * liquid
    rgb = rgb * (1.0 - spec) + glass_hi * spec
    rgba[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(125 + liquid[:, :, 0] * 100 + spec[:, :, 0] * 60, 115, 238).astype(np.uint8)
    return rgba


def inject_cloak_springbones(nodes, vrm, hb_node, bone_pos, body_joints, body_ibm, scale):
    """
    Appends 3 weighted heavy-wool 3-segment ArchivistCloak SpringBone chains (`LF`, `LS`, `LB`)
    under `upperChest` for Dante's asymmetric left-shoulder cloak, plus `leftUpperArm`, `spine`,
    and `leftUpperLeg` colliders so the cloak flows cleanly around his arm & back without clipping!
    """
    uc_node = hb_node.get('upperChest', hb_node['chest'])
    uc_world = bone_pos.get('upperChest', bone_pos['chest'])
    nodes[uc_node].setdefault('children', [])

    cgs = vrm.setdefault('secondaryAnimation', {}).setdefault('colliderGroups', [])
    cloak_cgs = []
    for bname, cols in [
        ('leftUpperArm', [(-0.06, 0.00, 0.065), (-0.16, 0.00, 0.058)]),
        ('spine',        [( 0.00, 0.02, 0.115), ( 0.00, -0.10, 0.115)]),
        ('leftUpperLeg', [( 0.00, -0.12, 0.074), ( 0.00, -0.28, 0.068)]),
    ]:
        if bname in hb_node:
            cg_idx = len(cgs)
            cgs.append({
                'node': hb_node[bname],
                'colliders': [
                    {'offset': {'x': float(ox * scale), 'y': float(oy * scale), 'z': 0.0}, 'radius': float(rad * scale)}
                    for ox, oy, rad in cols
                ],
            })
            cloak_cgs.append(cg_idx)

    # 3 hanging chains on LEFT & BACK-LEFT in VRM 0.x glTF space (-X = LEFT, +Z = BACK, -Z = FRONT)
    chain_specs = [
        ('LF', np.array([-0.195, -0.020, -0.045], dtype=np.float32) * scale, np.array([-0.030, -0.215,  0.015], dtype=np.float32) * scale),
        ('LS', np.array([-0.220, -0.020,  0.055], dtype=np.float32) * scale, np.array([-0.038, -0.215,  0.035], dtype=np.float32) * scale),
        ('LB', np.array([-0.105, -0.020,  0.145], dtype=np.float32) * scale, np.array([-0.015, -0.200,  0.040], dtype=np.float32) * scale),
    ]

    new_joints = list(body_joints)
    new_ibms = [body_ibm]
    root_node_indices = []
    chain_joint_map = {}

    for tag, rel_root, seg_step in chain_specs:
        parent_ni = uc_node
        cur_world = uc_world.copy()
        j_list = []
        for seg in range(3):
            rel = rel_root if seg == 0 else seg_step
            cur_world = cur_world + rel
            ni = len(nodes)
            nodes.append({
                'name': f'J_Sec_Cloak_{tag}_{seg + 1}',
                'translation': [float(rel[0]), float(rel[1]), float(rel[2])],
            })
            nodes[parent_ni].setdefault('children', []).append(ni)
            if seg == 0:
                root_node_indices.append(ni)
            mat = np.eye(4, dtype=np.float32).reshape(16)
            mat[12] = -float(cur_world[0])
            mat[13] = -float(cur_world[1])
            mat[14] = -float(cur_world[2])
            j_idx = len(new_joints)
            new_joints.append(ni)
            new_ibms.append(mat.reshape((1, 16)))
            j_list.append(j_idx)
            parent_ni = ni
        chain_joint_map[tag] = j_list

    vrm['secondaryAnimation'].setdefault('boneGroups', []).append({
        'comment': 'ArchivistCloak',
        'stiffiness': 2.65,
        'gravityPower': 0.50,
        'gravityDir': {'x': 0.0, 'y': -1.0, 'z': 0.0},
        'dragForce': 0.84,
        'center': -1,
        'hitRadius': float(0.024 * scale),
        'bones': root_node_indices,
        'colliderGroups': cloak_cgs,
    })
    return new_joints, np.vstack(new_ibms).astype(np.float32), chain_joint_map


def apply_cloak_skin_weights(pos, uv, j0, w0, chain_joint_map, uc_joint_idx, scale):
    """
    Smoothly binds Dante's hanging asymmetric one-shoulder cloak (both outer wine-plum & inner
    teal-slate lining live in top half of Body_Cloth atlas `v < 0.49`) below `y = 1.44*scale`
    onto the 3 weighted `ArchivistCloak` SpringBone chains while keeping collar/shoulder 100% anchored!
    """
    j_out = j0.copy()
    w_out = w0.copy()
    y_top = 1.445 * scale
    y_bot = 0.725 * scale
    mask = (uv[:, 1] < 0.49) & (pos[:, 1] < y_top) & (pos[:, 1] > 0.68 * scale)
    chain_dirs = [
        ('LF', math.radians(-68.0)),
        ('LS', math.radians(-108.0)),
        ('LB', math.radians(-155.0)),
    ]
    for vi in np.nonzero(mask)[0]:
        px, py, pz = float(pos[vi, 0]), float(pos[vi, 1]), float(pos[vi, 2])
        t = float(np.clip((y_top - py) / max(y_top - y_bot, 1e-4), 0.0, 1.0))
        if t <= 0.14:
            j_out[vi] = [uc_joint_idx, 0, 0, 0]
            w_out[vi] = [1.0, 0.0, 0.0, 0.0]
            continue
        spring_blend = 0.62 * float(np.clip((t - 0.14) / 0.86, 0.0, 1.0) ** 1.1)
        ang = math.atan2(px, -pz)
        dists = sorted([(abs((ang - ca + math.pi) % (2.0 * math.pi) - math.pi), key) for key, ca in chain_dirs], key=lambda x: x[0])
        (d0, k0), (d1, k1) = dists[0], dists[1]
        c_mix = d0 / max(d0 + d1, 1e-4)

        seg_f = t * 2.0
        s0 = min(1, int(seg_f))
        s1 = s0 + 1
        st = seg_f - s0

        c0 = chain_joint_map[k0]
        c1 = chain_joint_map[k1]
        w_anc = 1.0 - spring_blend
        w_k0 = spring_blend * (1.0 - c_mix)
        w_k1 = spring_blend * c_mix
        w_a = w_k0 * (1.0 - st)
        w_b = w_k0 * st
        w_c = w_k1
        tot = w_anc + w_a + w_b + w_c
        j_out[vi] = [uc_joint_idx, c0[s0], c0[s1], c1[s1]]
        w_out[vi] = [w_anc / tot, w_a / tot, w_b / tot, w_c / tot]
    return j_out, w_out


def make_choir_cloth_atlas_2048():
    """
    2048x2048 weathered cathedral Choir Stigmatist textile atlas:
      - TL: Weathered Oxblood Hood, Tabard & Mantle (#6B1F2E) with worn bronze border & pale salt dust
      - TR: Tattered Dark Indigo-Charcoal Under-Robe (#1B1830) with frayed vertical folds & salt crust
      - Mid-L: Choir Liturgical Stole with Ornate Aged-Bronze Choir Emblem & Vertical Gold Trim
      - Bot-L: Dark Weathered Leather Boots (#18121A)
      - Mid-C: Dark Charcoal Leggings (#1A1520)
      - Mid-R: Twisted Liturgical Rope Cincture (#4A3A34)
      - Bot-R: Deep Hood Shadow Interior (#140D18)
    """
    W = H = 2048
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(6661)

    def fill_rect(u0, v0, u1, v1, base_hex, style='plain'):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        base = hex_to_rgb255(base_hex).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        grain = rng.normal(0, 2.8, (rh, rw, 1)).astype(np.float32)
        tex = np.broadcast_to(base, (rh, rw, 3)).copy() + grain

        bronze = hex_to_rgb255('#B08A4A').astype(np.float32).reshape((1, 1, 3))
        salt = hex_to_rgb255('#DDD8E2').astype(np.float32).reshape((1, 1, 3))

        if style == 'oxblood_robe':
            ao = 0.72 + 0.30 * (1.0 - yy)
            folds = np.sin(xx * math.pi * 16.0) * 8.0 * (0.3 + 0.7 * yy)
            tex = tex * ao + folds
            trim = (np.abs(yy - 0.88) < 0.012).astype(np.float32)
            tex = tex * (1.0 - trim * 0.72) + bronze * (trim * 0.72)
            # Weathered cathedral salt-crust dusting near bottom tattered hem
            dust = np.clip((yy - 0.86) / 0.14, 0.0, 1.0) * np.clip(0.45 + 0.55 * np.sin(xx * math.pi * 22.0), 0.0, 1.0) * 0.42
            tex = tex * (1.0 - dust) + salt * dust
        elif style == 'indigo_robe':
            ao = 0.74 + 0.28 * (1.0 - yy)
            folds = np.sin(xx * math.pi * 24.0) * 6.5 * (0.25 + 0.75 * yy)
            tex = tex * ao + folds
            dust = np.clip((yy - 0.84) / 0.16, 0.0, 1.0) * np.clip(0.5 + 0.5 * np.cos(xx * math.pi * 18.0), 0.0, 1.0) * 0.48
            tex = tex * (1.0 - dust) + salt * dust
        elif style == 'stole_seal':
            ao = 0.80 + 0.24 * (1.0 - yy)
            tex *= ao
            # Vertical tarnished bronze cathedral trim stripes + centered diamond Choir glyph!
            v_trim = ((np.abs(xx - 0.18) < 0.018) | (np.abs(xx - 0.82) < 0.018)).astype(np.float32)
            dx, dy = (xx - 0.50) * 2.0, (yy - 0.50) * 2.0
            glyph = ((np.abs(np.abs(dx) + np.abs(dy) - 0.42) < 0.045) | (np.abs(dx) < 0.025) & (np.abs(dy) < 0.55)).astype(np.float32)
            orn = np.clip(v_trim + glyph, 0.0, 1.0)
            tex = tex * (1.0 - orn * 0.85) + bronze * (orn * 0.85)
        elif style == 'cincture':
            twist = np.sin((xx * 26.0 + yy * 14.0) * math.pi) * 14.0
            tex += twist
        elif style == 'boots':
            sole = (yy > 0.82).astype(np.float32)
            tex = tex * (0.82 + 0.20 * (1.0 - yy)) * (1.0 - sole * 0.35)

        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    fill_rect(0.00, 0.00, 0.50, 0.50, '#6B1F2E', 'oxblood_robe')
    fill_rect(0.50, 0.00, 1.00, 0.50, '#1B1830', 'indigo_robe')
    fill_rect(0.00, 0.50, 0.50, 0.75, '#6B1F2E', 'stole_seal')
    fill_rect(0.00, 0.75, 0.50, 1.00, '#18121A', 'boots')
    fill_rect(0.50, 0.50, 0.75, 0.75, '#1A1520', 'plain')
    fill_rect(0.75, 0.50, 1.00, 0.75, '#4A3A34', 'cincture')
    fill_rect(0.50, 0.75, 1.00, 1.00, '#140D18', 'plain')
    return atlas


def make_choir_metal_atlas_1024():
    """1024x1024 tarnished antique bronze / wrought dark iron / abyssal slit / smoldering censer ember atlas."""
    W = H = 1024
    atlas = np.zeros((H, W, 4), dtype=np.uint8)
    atlas[:, :, 3] = 255
    rng = np.random.default_rng(6662)

    def paint(u0, v0, u1, v1, hx, streak_amp=6.0, glow=False, patina=False):
        x0, x1 = int(u0 * W), int(u1 * W)
        y0, y1 = int(v0 * H), int(v1 * H)
        rw, rh = x1 - x0, y1 - y0
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        yy = np.linspace(0.0, 1.0, rh, dtype=np.float32).reshape((rh, 1, 1))
        xx = np.linspace(0.0, 1.0, rw, dtype=np.float32).reshape((1, rw, 1))
        streak = rng.normal(0, streak_amp, (rh, 1, 1)).astype(np.float32)
        grain = rng.normal(0, 3.0, (rh, rw, 1)).astype(np.float32)
        grad = 0.82 + 0.28 * (1.0 - np.abs(yy - 0.35))
        tex = rgb * grad + streak + grain
        if patina:
            # Fine hammered antique cathedral bronze patina streaks + dark top/bottom filigree rim (no polka-dots!)
            v_streak = np.sin(xx * math.pi * 26.0) * 6.5 + np.sin(yy * math.pi * 6.0) * 4.0
            rim_etch = ((yy < 0.08) | (yy > 0.92)).astype(np.float32) * 28.0
            tex = tex + v_streak - rim_etch
        if glow:
            core = np.exp(-(((yy - 0.50) / 0.30) ** 2)) * 65.0
            tex += core
        atlas[y0:y1, x0:x1, :3] = np.clip(tex, 0, 255).astype(np.uint8)

    paint(0.00, 0.00, 0.50, 0.50, '#B08A4A', 5.5, patina=True)   # tarnished cathedral bronze
    paint(0.50, 0.00, 1.00, 0.50, '#221A22', 6.0)                # wrought dark iron
    paint(0.00, 0.50, 0.50, 1.00, '#0D0910', 1.0)                # abyssal mask eye slits
    paint(0.50, 0.50, 1.00, 1.00, '#B84862', 3.0, glow=True)     # smoldering censer ember core
    return atlas


def make_choir_fracture_texture():
    """256x256 LCP-03 pale frozen lavender-glass shard texture (`#CFC6F0` / `#382D54`) with crystalline edge sheen."""
    H = W = 256
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    yy = np.linspace(0.0, 1.0, H, dtype=np.float32).reshape((H, 1, 1))
    xx = np.linspace(0.0, 1.0, W, dtype=np.float32).reshape((1, W, 1))
    pale = hex_to_rgb255('#E4DDF8').astype(np.float32).reshape((1, 1, 3))
    deep = hex_to_rgb255('#5B4A82').astype(np.float32).reshape((1, 1, 3))
    edge = np.abs(xx - 0.5) * 2.0
    crack = (np.abs(np.sin(yy * math.pi * 6.0 + xx * 4.0)) < 0.08).astype(np.float32)
    rgb = deep * (1.0 - edge * 0.65) + pale * (edge * 0.65) + crack * 45.0
    rgba[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(165 + edge[:, :, 0] * 55 + crack[:, :, 0] * 35, 160, 238).astype(np.uint8)
    return rgba


def inject_choir_springbones(nodes, vrm, hb_node, bone_pos, body_joints, body_ibm, scale):
    """
    Appends weighted `ChoirTatteredRobe` 4-chain SpringBones (F, B, L, R under `hips` + slender leg colliders)
    AND a 3-bone pendulum `ChoirCenser` SpringBone chain under `rightHand` (pre-angled -60 deg in T-pose so
    it swings naturally like a heavy iron-bronze thurible in A-Pose & Combat)!
    """
    hips_node = hb_node['hips']
    hips_world = bone_pos['hips']
    rhand_node = hb_node['rightHand']
    rhand_world = bone_pos['rightHand']
    nodes[hips_node].setdefault('children', [])
    nodes[rhand_node].setdefault('children', [])

    cgs = vrm.setdefault('secondaryAnimation', {}).setdefault('colliderGroups', [])
    leg_cgs = []
    for leg_bone, offsets in [
        ('leftUpperLeg',  [(-0.08, 0.062), (-0.22, 0.058), (-0.34, 0.052)]),
        ('rightUpperLeg', [(-0.08, 0.062), (-0.22, 0.058), (-0.34, 0.052)]),
        ('leftLowerLeg',  [(-0.08, 0.046), (-0.20, 0.042)]),
        ('rightLowerLeg', [(-0.08, 0.046), (-0.20, 0.042)]),
    ]:
        if leg_bone in hb_node:
            cg_idx = len(cgs)
            cgs.append({
                'node': hb_node[leg_bone],
                'colliders': [
                    {'offset': {'x': 0.0, 'y': float(oy * scale), 'z': 0.0}, 'radius': float(rad * scale)}
                    for oy, rad in offsets
                ],
            })
            leg_cgs.append(cg_idx)

    new_joints = list(body_joints)
    new_ibms = [body_ibm]

    # 1. 4 Weighted Robe chains (F, B, L, R) in VRM 0.x glTF space (-Z = front, +Z = back)
    robe_specs = [
        ('F', np.array([ 0.000, -0.040, -0.115], dtype=np.float32) * scale, np.array([ 0.000, -0.215, -0.025], dtype=np.float32) * scale),
        ('B', np.array([ 0.000, -0.040,  0.115], dtype=np.float32) * scale, np.array([ 0.000, -0.215,  0.028], dtype=np.float32) * scale),
        ('L', np.array([-0.135, -0.040,  0.000], dtype=np.float32) * scale, np.array([-0.032, -0.215,  0.000], dtype=np.float32) * scale),
        ('R', np.array([ 0.135, -0.040,  0.000], dtype=np.float32) * scale, np.array([ 0.032, -0.215,  0.000], dtype=np.float32) * scale),
    ]
    robe_roots = []
    robe_map = {}
    for tag, rel_root, seg_step in robe_specs:
        parent_ni = hips_node
        cur_world = hips_world.copy()
        j_list = []
        for seg in range(3):
            rel = rel_root if seg == 0 else seg_step
            cur_world = cur_world + rel
            ni = len(nodes)
            nodes.append({'name': f'J_Sec_Robe_{tag}_{seg + 1}', 'translation': [float(v) for v in rel]})
            nodes[parent_ni].setdefault('children', []).append(ni)
            if seg == 0:
                robe_roots.append(ni)
            mat = np.eye(4, dtype=np.float32).reshape(16)
            mat[12:15] = -cur_world
            j_idx = len(new_joints)
            new_joints.append(ni)
            new_ibms.append(mat.reshape((1, 16)))
            j_list.append(j_idx)
            parent_ni = ni
        robe_map[tag] = j_list

    vrm['secondaryAnimation'].setdefault('boneGroups', []).append({
        'comment': 'ChoirTatteredRobe',
        'stiffiness': 3.20,
        'gravityPower': 0.62,
        'gravityDir': {'x': 0.0, 'y': -1.0, 'z': 0.0},
        'dragForce': 0.86,
        'center': -1,
        'hitRadius': float(0.020 * scale),
        'bones': robe_roots,
        'colliderGroups': leg_cgs,
    })

    # 2. 3-bone Pendulum Censer chain under `rightHand` along pre-angled -60 deg T-Pose axis (+0.866, -0.500, 0) in VRM glTF!
    censer_dir = np.array([0.8660254, -0.5000000, 0.0], dtype=np.float32)
    parent_ni = rhand_node
    cur_world = rhand_world.copy()
    censer_joints = []
    censer_root = None
    for seg, step_len in enumerate([0.04, 0.16, 0.20]):
        rel = (np.array([0.036, -0.012, -0.022], dtype=np.float32) * scale) if seg == 0 else (censer_dir * (step_len * scale))
        cur_world = cur_world + rel
        ni = len(nodes)
        nodes.append({'name': f'J_Sec_Censer_{seg + 1}', 'translation': [float(v) for v in rel]})
        nodes[parent_ni].setdefault('children', []).append(ni)
        if seg == 0:
            censer_root = ni
        mat = np.eye(4, dtype=np.float32).reshape(16)
        mat[12:15] = -cur_world
        j_idx = len(new_joints)
        new_joints.append(ni)
        new_ibms.append(mat.reshape((1, 16)))
        censer_joints.append(j_idx)
        parent_ni = ni

    vrm['secondaryAnimation'].setdefault('boneGroups', []).append({
        'comment': 'ChoirCenser',
        'stiffiness': 1.85,
        'gravityPower': 0.85,
        'gravityDir': {'x': 0.0, 'y': -1.0, 'z': 0.0},
        'dragForce': 0.56,
        'center': -1,
        'hitRadius': float(0.032 * scale),
        'bones': [censer_root],
        'colliderGroups': leg_cgs,
    })

    return new_joints, np.vstack(new_ibms).astype(np.float32), {'robe': robe_map, 'censer': censer_joints, 'rhand_world': rhand_world, 'censer_dir': censer_dir}


def apply_choir_skin_weights(mk, pos, uv, j0, w0, choir_map, hip_joint_idx, rhand_joint_idx, scale):
    """Applies weighted heavy-wool SpringBone blending to Choir robes (`Body_Cloth`) and pendulum swing to Censer (`Acc_Metal`)!"""
    j_out = j0.copy()
    w_out = w0.copy()
    if mk == 'Body_Cloth':
        y_top = 0.990 * scale
        y_bot = 0.265 * scale
        # Only under-robe & tabard (top half of atlas `v < 0.49`) below hips
        mask = (uv[:, 1] < 0.49) & (pos[:, 1] < y_top) & (pos[:, 1] > 0.23 * scale)
        robe_map = choir_map['robe']
        dirs = [('F', 0.0), ('R', math.pi * 0.5), ('B', math.pi), ('L', -math.pi * 0.5)]
        for vi in np.nonzero(mask)[0]:
            px, py, pz = float(pos[vi, 0]), float(pos[vi, 1]), float(pos[vi, 2])
            t = float(np.clip((y_top - py) / max(y_top - y_bot, 1e-4), 0.0, 1.0))
            if t <= 0.24:
                j_out[vi] = [hip_joint_idx, 0, 0, 0]
                w_out[vi] = [1.0, 0.0, 0.0, 0.0]
                continue
            spring_blend = 0.50 * float(np.clip((t - 0.24) / 0.76, 0.0, 1.0) ** 1.15)
            ang = math.atan2(px, -pz)
            dists = sorted([(abs((ang - ca + math.pi) % (2.0 * math.pi) - math.pi), key) for key, ca in dirs], key=lambda x: x[0])
            (d0, k0), (d1, k1) = dists[0], dists[1]
            c_mix = d0 / max(d0 + d1, 1e-4)
            seg_f = t * 2.0
            s0 = min(1, int(seg_f))
            s1 = s0 + 1
            st = seg_f - s0
            c0, c1 = robe_map[k0], robe_map[k1]
            w_hip = 1.0 - spring_blend
            w_k0 = spring_blend * (1.0 - c_mix)
            w_k1 = spring_blend * c_mix
            w_a, w_b, w_c = w_k0 * (1.0 - st), w_k0 * st, w_k1
            tot = w_hip + w_a + w_b + w_c
            j_out[vi] = [hip_joint_idx, c0[s0], c0[s1], c1[s1]]
            w_out[vi] = [w_hip / tot, w_a / tot, w_b / tot, w_c / tot]
    elif mk == 'Acc_Metal':
        # Bind censer vertices (those currently bound to `rhand_joint_idx`) along pendulum `ChoirCenser` chain!
        cj = choir_map['censer']
        rw = choir_map['rhand_world']
        cdir = choir_map['censer_dir']
        mask = (j0[:, 0] == rhand_joint_idx)
        for vi in np.nonzero(mask)[0]:
            dist = float(np.dot(pos[vi] - rw, cdir)) / max(scale, 1e-4)
            t = float(np.clip((dist - 0.03) / 0.38, 0.0, 1.0))
            if t < 0.05:
                continue
            if t < 0.55:
                st = t / 0.55
                j_out[vi] = [rhand_joint_idx, cj[1], 0, 0]
                w_out[vi] = [1.0 - st, st, 0.0, 0.0]
            else:
                st = (t - 0.55) / 0.45
                j_out[vi] = [cj[1], cj[2], 0, 0]
                w_out[vi] = [1.0 - st, st, 0.0, 0.0]
    return j_out, w_out


def inject_dress_springbones(nodes, vrm, hb_node, bone_pos, body_joints, body_ibm, scale):
    """
    Appends 6 weighted heavy-wool 3-segment Dress/Coat SpringBone chains (FL, FR, SL, SR, BL, BR)
    from Lyra's waist down to mid-calf hem, plus fitted thigh/calf sphere colliders sized accurately
    to Victoria_Rubin's slender legs so her heavy wool skirt & liturgical coat feel grounded and
    authoritative (zero lightweight ballooning or jittery fluttering!).
    """
    hips_node = hb_node['hips']
    hips_world = bone_pos['hips']
    nodes[hips_node].setdefault('children', [])

    cgs = vrm.setdefault('secondaryAnimation', {}).setdefault('colliderGroups', [])
    leg_cg_indices = []
    # Sized closely to actual measured Victoria_Rubin thighs (5.8cm) & calves (3.8cm) so colliders
    # only deflect the wool skirt on deep combat strides without pushing it outward at rest!
    for leg_bone, offsets in [
        ('leftUpperLeg',  [(-0.08, 0.064), (-0.22, 0.060), (-0.36, 0.054)]),
        ('rightUpperLeg', [(-0.08, 0.064), (-0.22, 0.060), (-0.36, 0.054)]),
        ('leftLowerLeg',  [(-0.08, 0.048), (-0.22, 0.044)]),
        ('rightLowerLeg', [(-0.08, 0.048), (-0.22, 0.044)]),
    ]:
        if leg_bone in hb_node:
            cg_idx = len(cgs)
            cgs.append({
                'node': hb_node[leg_bone],
                'colliders': [
                    {'offset': {'x': 0.0, 'y': float(oy * scale), 'z': 0.0}, 'radius': float(rad * scale)}
                    for oy, rad in offsets
                ],
            })
            leg_cg_indices.append(cg_idx)

    # 6 gravity-weighted perimeter chains in VRM 0.x glTF space (-Z = front, +Z = back)
    chain_specs = [
        ('FL', np.array([-0.095, -0.040, -0.108], dtype=np.float32) * scale, np.array([-0.022, -0.215, -0.028], dtype=np.float32) * scale),
        ('FR', np.array([ 0.095, -0.040, -0.108], dtype=np.float32) * scale, np.array([ 0.022, -0.215, -0.028], dtype=np.float32) * scale),
        ('SL', np.array([-0.140, -0.040,  0.008], dtype=np.float32) * scale, np.array([-0.036, -0.215,  0.004], dtype=np.float32) * scale),
        ('SR', np.array([ 0.140, -0.040,  0.008], dtype=np.float32) * scale, np.array([ 0.036, -0.215,  0.004], dtype=np.float32) * scale),
        ('BL', np.array([-0.095, -0.040,  0.112], dtype=np.float32) * scale, np.array([-0.022, -0.215,  0.032], dtype=np.float32) * scale),
        ('BR', np.array([ 0.095, -0.040,  0.112], dtype=np.float32) * scale, np.array([ 0.022, -0.215,  0.032], dtype=np.float32) * scale),
    ]

    new_joints = list(body_joints)
    new_ibms = [body_ibm]
    root_node_indices = []
    chain_joint_map = {}

    for tag, rel_root, seg_step in chain_specs:
        parent_ni = hips_node
        cur_world = hips_world.copy()
        j_list = []
        for seg in range(3):
            rel = rel_root if seg == 0 else seg_step
            cur_world = cur_world + rel
            ni = len(nodes)
            nodes.append({
                'name': f'J_Sec_Dress_{tag}_{seg + 1}',
                'translation': [float(rel[0]), float(rel[1]), float(rel[2])],
            })
            nodes[parent_ni].setdefault('children', []).append(ni)
            if seg == 0:
                root_node_indices.append(ni)
            mat = np.eye(4, dtype=np.float32).reshape(16)
            mat[12] = -float(cur_world[0])
            mat[13] = -float(cur_world[1])
            mat[14] = -float(cur_world[2])
            j_idx = len(new_joints)
            new_joints.append(ni)
            new_ibms.append(mat.reshape((1, 16)))
            j_list.append(j_idx)
            parent_ni = ni
        chain_joint_map[tag] = j_list

    # Heavy cathedral wool tuning: crisp stiffness + strong downward gravity + high damping = weighted drape!
    vrm['secondaryAnimation'].setdefault('boneGroups', []).append({
        'comment': 'LiturgicalDressCoat',
        'stiffiness': 3.40,
        'gravityPower': 0.65,
        'gravityDir': {'x': 0.0, 'y': -1.0, 'z': 0.0},
        'dragForce': 0.88,
        'center': -1,
        'hitRadius': float(0.020 * scale),
        'bones': root_node_indices,
        'colliderGroups': leg_cg_indices,
    })
    return new_joints, np.vstack(new_ibms).astype(np.float32), chain_joint_map


def apply_dress_skin_weights(pos, uv, j0, w0, chain_joint_map, hip_joint_idx, scale):
    """
    Smoothly binds Lyra's pleated oxblood skirt (u>0.51, v<0.49) and champagne split coattails
    (u<0.49, v<0.49) below hips onto the 6 Dress/Coat SpringBone chains with a WEIGHTED falloff:
    upper hips stay tailored & structured on true `hips` (0% spring above t=0.24), ramping smoothly
    to a capped 0.50 spring influence at the bottom wool hem so it sways with heavy dignity!
    Leggings (v>=0.50) and mid-calf boots (v>=0.75) are strictly untouched!
    """
    j_out = j0.copy()
    w_out = w0.copy()
    y_top = 0.995 * scale
    y_bot = 0.310 * scale
    # Both coat (TL) and skirt (TR) sit in top half of atlas (v < 0.49); leggings/tunic/boots have v > 0.50!
    mask = (uv[:, 1] < 0.49) & (pos[:, 1] < y_top) & (pos[:, 1] > 0.28 * scale)
    chain_dirs = [
        ('FL', math.radians(-38.0)),
        ('FR', math.radians( 38.0)),
        ('SL', math.radians(-92.0)),
        ('SR', math.radians( 92.0)),
        ('BL', math.radians(-145.0)),
        ('BR', math.radians( 145.0)),
    ]
    for vi in np.nonzero(mask)[0]:
        px, py, pz = float(pos[vi, 0]), float(pos[vi, 1]), float(pos[vi, 2])
        t = float(np.clip((y_top - py) / max(y_top - y_bot, 1e-4), 0.0, 1.0))
        # Always anchor true hips as base (never accidentally keeping LowerLeg calf bone!)
        if t <= 0.24:
            j_out[vi] = [hip_joint_idx, 0, 0, 0]
            w_out[vi] = [1.0, 0.0, 0.0, 0.0]
            continue
        spring_blend = 0.50 * float(np.clip((t - 0.24) / 0.76, 0.0, 1.0) ** 1.15)
        if spring_blend <= 0.01:
            j_out[vi] = [hip_joint_idx, 0, 0, 0]
            w_out[vi] = [1.0, 0.0, 0.0, 0.0]
            continue
        ang = math.atan2(px, -pz)
        dists = []
        for key, ca in chain_dirs:
            da = abs((ang - ca + math.pi) % (2.0 * math.pi) - math.pi)
            dists.append((da, key))
        dists.sort(key=lambda x: x[0])
        (d0, k0), (d1, k1) = dists[0], dists[1]
        c_mix = d0 / max(d0 + d1, 1e-4)

        seg_f = t * 2.0
        s0 = min(1, int(seg_f))
        s1 = s0 + 1
        st = seg_f - s0

        c0 = chain_joint_map[k0]
        c1 = chain_joint_map[k1]

        w_hip = 1.0 - spring_blend
        w_k0 = spring_blend * (1.0 - c_mix)
        w_k1 = spring_blend * c_mix
        w_a = w_k0 * (1.0 - st)
        w_b = w_k0 * st
        w_c = w_k1
        tot = w_hip + w_a + w_b + w_c
        j_out[vi] = [hip_joint_idx, c0[s0], c0[s1], c1[s1]]
        w_out[vi] = [w_hip / tot, w_a / tot, w_b / tot, w_c / tot]
    return j_out, w_out


def inject_coattail_springbones(nodes, vrm, hb_node, bone_pos, body_joints, body_ibm, scale):
    """
    Appends 4 3-segment CoatTail SpringBone chains (L, R, BL, BR) under `hips`, plus
    2 thigh capsule-approximated sphere ColliderGroups (`leftUpperLeg`, `rightUpperLeg`),
    so long trench coattails billow dynamically in Three-VRM without clipping legs.
    Returns (updated_body_joints, updated_body_ibm, chain_joint_indices_dict).
    """
    hips_node = hb_node['hips']
    hips_world = bone_pos['hips']
    nodes[hips_node].setdefault('children', [])

    # 1. Add thigh colliderGroups so swaying coat panels collide cleanly off Kaelen's legs!
    cgs = vrm.setdefault('secondaryAnimation', {}).setdefault('colliderGroups', [])
    leg_cg_indices = []
    for leg_bone in ('leftUpperLeg', 'rightUpperLeg'):
        if leg_bone in hb_node:
            cg_idx = len(cgs)
            cgs.append({
                'node': hb_node[leg_bone],
                'colliders': [
                    {'offset': {'x': 0.0, 'y': float(-0.08 * scale), 'z': 0.0}, 'radius': float(0.095 * scale)},
                    {'offset': {'x': 0.0, 'y': float(-0.22 * scale), 'z': 0.0}, 'radius': float(0.088 * scale)},
                    {'offset': {'x': 0.0, 'y': float(-0.36 * scale), 'z': 0.0}, 'radius': float(0.082 * scale)},
                ],
            })
            leg_cg_indices.append(cg_idx)

    # 2. Create 4 3-bone chains around hip perimeter in VRM glTF space (-Z=front, +Z=back, -X=left, +X=right)
    chain_specs = [
        ('L',  np.array([-0.155, -0.020, -0.015], dtype=np.float32) * scale),
        ('R',  np.array([ 0.155, -0.020, -0.015], dtype=np.float32) * scale),
        ('BL', np.array([-0.095, -0.020,  0.125], dtype=np.float32) * scale),
        ('BR', np.array([ 0.095, -0.020,  0.125], dtype=np.float32) * scale),
    ]
    seg_step = np.array([0.0, -0.215 * scale, 0.018 * scale], dtype=np.float32)

    new_joints = list(body_joints)
    new_ibms = [body_ibm]
    root_node_indices = []
    chain_joint_map = {}  # key -> [j0, j1, j2]

    for tag, rel_root in chain_specs:
        parent_ni = hips_node
        cur_world = hips_world.copy()
        j_list = []
        for seg in range(3):
            rel = rel_root if seg == 0 else seg_step
            cur_world = cur_world + rel
            ni = len(nodes)
            nodes.append({
                'name': f'J_Sec_Coat_{tag}_{seg + 1}',
                'translation': [float(rel[0]), float(rel[1]), float(rel[2])],
            })
            nodes[parent_ni].setdefault('children', []).append(ni)
            if seg == 0:
                root_node_indices.append(ni)

            # Column-major glTF inverseBindMatrix = Translation(-cur_world)
            mat = np.eye(4, dtype=np.float32).reshape(16)
            mat[12] = -float(cur_world[0])
            mat[13] = -float(cur_world[1])
            mat[14] = -float(cur_world[2])
            j_idx = len(new_joints)
            new_joints.append(ni)
            new_ibms.append(mat.reshape((1, 16)))
            j_list.append(j_idx)
            parent_ni = ni
        chain_joint_map[tag] = j_list

    # 3. Register CoatTails SpringBone boneGroup with crisp heavy wool physics
    vrm['secondaryAnimation'].setdefault('boneGroups', []).append({
        'comment': 'CoatTails',
        'stiffiness': 1.15,
        'gravityPower': 0.14,
        'gravityDir': {'x': 0.0, 'y': -1.0, 'z': 0.0},
        'dragForce': 0.58,
        'center': -1,
        'hitRadius': float(0.032 * scale),
        'bones': root_node_indices,
        'colliderGroups': leg_cg_indices,
    })

    return new_joints, np.vstack(new_ibms).astype(np.float32), chain_joint_map


def apply_coattail_skin_weights(pos, uv, j0, w0, chain_joint_map, scale):
    """
    Smoothly blends Kaelen's lower split trench coat vertices (coat UV quadrant u<0.49, v<0.49, y<0.98*scale)
    onto the 4 CoatTail SpringBone chains while preserving 100% original hip weights above the belt!
    """
    j_out = j0.copy()
    w_out = w0.copy()
    y_top = 0.99 * scale
    y_bot = 0.44 * scale
    mask = (uv[:, 0] < 0.49) & (uv[:, 1] < 0.49) & (pos[:, 1] < y_top)
    idxs = np.nonzero(mask)[0]
    for vi in idxs:
        px, py, pz = float(pos[vi, 0]), float(pos[vi, 1]), float(pos[vi, 2])
        # Vertical falloff t in 0 (belt) .. 1 (coat hem)
        t = np.clip((y_top - py) / max(y_top - y_bot, 1e-4), 0.0, 1.0)
        # Smooth ease-in so belt stays 100% anchored with zero tearing!
        spring_blend = float(np.clip((t - 0.06) / 0.34, 0.0, 1.0))
        if spring_blend <= 0.01:
            continue
        # Pick left vs right side chain pair; blend front-side (L/R) vs rear (BL/BR) by Z (+Z is back in VRM 0.x!)
        side_key = 'L' if px < 0.0 else 'R'
        back_key = 'BL' if px < 0.0 else 'BR'
        back_w = float(np.clip((pz - 0.015 * scale) / (0.11 * scale), 0.0, 1.0))
        # Choose segment along chain (0=upper, 1=mid, 2=hem)
        seg_f = t * 2.0
        s0 = min(1, int(seg_f))
        s1 = s0 + 1
        st = seg_f - s0

        c_side = chain_joint_map[side_key]
        c_back = chain_joint_map[back_key]
        hip_j = int(j0[vi, 0])

        # Pack top 4 smooth weights: (hip anchor, primary seg0, primary seg1, secondary chain)
        if back_w < 0.5:
            p_j0, p_j1, alt_j = c_side[s0], c_side[s1], c_back[s1]
            alt_frac = back_w * 0.7
        else:
            p_j0, p_j1, alt_j = c_back[s0], c_back[s1], c_side[s1]
            alt_frac = (1.0 - back_w) * 0.7

        w_hip = 1.0 - spring_blend
        w_prim = spring_blend * (1.0 - alt_frac)
        w_s0 = w_prim * (1.0 - st)
        w_s1 = w_prim * st
        w_alt = spring_blend * alt_frac
        tot = w_hip + w_s0 + w_s1 + w_alt
        j_out[vi] = [hip_j, p_j0, p_j1, alt_j]
        w_out[vi] = [w_hip / tot, w_s0 / tot, w_s1 / tot, w_alt / tot]
    return j_out, w_out


def load_blender_parts(glb_path, target_nodes, target_body_joints, scale):
    """
    Loads skinned garment/prop parts exported by Blender (`scripts/blender_build_sera.py`)
    and remaps their JOINTS_0 indices by exact bone name onto the VRM Body skin.
    """
    bj, bb = read_glb(glb_path)
    # Map VRM target node name -> joint index inside VRM Body skin
    target_name_to_jidx = {}
    for ji, ni in enumerate(target_body_joints):
        nm = target_nodes[ni].get('name', '')
        if nm:
            target_name_to_jidx[nm] = ji

    # Build Blender skin joint_idx -> VRM Body skin joint_idx lookup
    skin_remaps = []
    for sk in bj.get('skins', []):
        remap = np.zeros(len(sk['joints']), dtype=np.uint16)
        for bi, b_ni in enumerate(sk['joints']):
            bnm = bj['nodes'][b_ni].get('name', '')
            if bnm in target_name_to_jidx:
                remap[bi] = target_name_to_jidx[bnm]
            else:
                remap[bi] = 0
        skin_remaps.append(remap)

    parts_by_mat = {}
    for node in bj.get('nodes', []):
        if 'mesh' not in node:
            continue
        mesh = bj['meshes'][node['mesh']]
        sk_idx = node.get('skin', 0)
        jremap = skin_remaps[sk_idx] if sk_idx < len(skin_remaps) else None

        for pr in mesh['primitives']:
            mat_name = bj['materials'][pr['material']].get('name', '')
            lo = mat_name.lower()
            if lo.startswith('body_cloth'):
                mkey = 'Body_Cloth'
            elif lo.startswith('acc_metal'):
                mkey = 'Acc_Metal'
            elif lo.startswith('glass_vials'):
                mkey = 'Glass_Vials'
            elif lo.startswith('glass_'):
                mkey = 'Glass_Visor'
            elif lo.startswith('crystal_fracture'):
                mkey = 'Crystal_Fracture'
            elif lo.startswith('crystal_'):
                mkey = 'Crystal_Prism'
            elif lo.startswith('hair'):
                mkey = 'Hair'
            else:
                mkey = 'Body_Cloth'

            pos = get_accessor_array(bj, bb, pr['attributes']['POSITION']).astype(np.float32) * scale
            nrm = get_accessor_array(bj, bb, pr['attributes']['NORMAL']).astype(np.float32)
            uv = get_accessor_array(bj, bb, pr['attributes']['TEXCOORD_0']).astype(np.float32)
            tris = get_accessor_array(bj, bb, pr['indices']).reshape((-1, 3)).astype(np.uint32)

            if 'JOINTS_0' in pr['attributes'] and jremap is not None:
                raw_j = get_accessor_array(bj, bb, pr['attributes']['JOINTS_0']).astype(np.int64)
                j0 = jremap[np.clip(raw_j, 0, len(jremap) - 1)].astype(np.uint16)
                w0 = get_accessor_array(bj, bb, pr['attributes']['WEIGHTS_0']).astype(np.float32)
                wsum = w0.sum(axis=1, keepdims=True)
                w0 = np.where(wsum > 1e-6, w0 / np.maximum(wsum, 1e-6), np.array([1, 0, 0, 0], dtype=np.float32))
            else:
                j0 = np.zeros((len(pos), 4), dtype=np.uint16)
                w0 = np.zeros((len(pos), 4), dtype=np.float32)
                w0[:, 0] = 1.0

            parts_by_mat.setdefault(mkey, []).append((pos, nrm, uv, j0, w0, tris))

    # Concatenate any multiple primitives per material key
    merged = {}
    for mkey, plist in parts_by_mat.items():
        all_p, all_n, all_u, all_j, all_w, all_t = [], [], [], [], [], []
        off = 0
        for p, n, u, j0, w0, t in plist:
            all_p.append(p)
            all_n.append(n)
            all_u.append(u)
            all_j.append(j0)
            all_w.append(w0)
            all_t.append(t + off)
            off += len(p)
        merged[mkey] = (
            np.vstack(all_p), np.vstack(all_n), np.vstack(all_u),
            np.vstack(all_j), np.vstack(all_w), np.vstack(all_t),
        )
    return merged


def pack_atlas(tile_images, grid=(2, 2), tile_px=512):
    """Packs list of RGBA numpy arrays into a grid atlas and returns (atlas_rgba, uv_rects)."""
    cols, rows = grid
    atlas = np.zeros((rows * tile_px, cols * tile_px, 4), dtype=np.uint8)
    rects = []
    pad = 2
    for idx, img in enumerate(tile_images):
        r = idx // cols
        c = idx % cols
        if img.shape[0] != tile_px or img.shape[1] != tile_px:
            # Nearest/box resize via ffmpeg for high quality
            raw = img.tobytes()
            ih, iw, _ = img.shape
            cmd = [
                FFMPEG, '-v', 'error',
                '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{iw}x{ih}', '-i', '-',
                '-vf', f'scale={tile_px}:{tile_px}:flags=lanczos',
                '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'
            ]
            p = subprocess.run(cmd, input=raw, stdout=subprocess.PIPE, check=True)
            img = np.frombuffer(p.stdout, dtype=np.uint8).reshape((tile_px, tile_px, 4))
        y0, x0 = r * tile_px, c * tile_px
        atlas[y0:y0 + tile_px, x0:x0 + tile_px] = img
        u0 = (x0 + pad) / (cols * tile_px)
        v0 = (y0 + pad) / (rows * tile_px)
        u1 = (x0 + tile_px - pad) / (cols * tile_px)
        v1 = (y0 + tile_px - pad) / (rows * tile_px)
        rects.append((u0, v0, u1, v1))
    return atlas, rects


def remap_uv(uv, rect):
    u0, v0, u1, v1 = rect
    u = np.clip(uv[:, 0], 0.0, 1.0)
    v = np.clip(uv[:, 1], 0.0, 1.0)
    out = np.empty_like(uv, dtype=np.float32)
    out[:, 0] = u0 + u * (u1 - u0)
    out[:, 1] = v0 + v * (v1 - v0)
    return out


def decimate_hair_strand(indices, stride=4):
    """
    Clean topological decimation of VRoid hair strand quad-strips.
    VRoid hair strands emit consecutive quad pairs [(v+2, v+1, v), (v+2, v+3, v+1)].
    Collapsing every `stride` longitudinal steps keeps 100% intact roots, tips, UVs, and SpringBones.
    """
    tris = indices.reshape((-1, 3))
    n = len(tris)
    if n < 8:
        return tris
    out = []
    i = 0
    while i < n:
        # Detect a quad pair: t0 = (a1, b0, a0), t1 = (a1, b1, b0)
        if i + 1 < n and tris[i, 0] == tris[i + 1, 0] and tris[i, 1] == tris[i + 1, 2]:
            # Collect maximal contiguous quad strip
            strip = [(int(tris[i, 2]), int(tris[i, 1])), (int(tris[i, 0]), int(tris[i + 1, 1]))]
            i += 2
            while i + 1 < n and tris[i, 0] == tris[i + 1, 0] and tris[i, 1] == tris[i + 1, 2]:
                prev_a, prev_b = strip[-1]
                if int(tris[i, 2]) == prev_a and int(tris[i, 1]) == prev_b:
                    strip.append((int(tris[i, 0]), int(tris[i + 1, 1])))
                    i += 2
                else:
                    break
            # Subsample strip keeping endpoints
            L = len(strip)
            idxs = list(range(0, L - 1, stride))
            if idxs[-1] != L - 1:
                idxs.append(L - 1)
            for k in range(len(idxs) - 1):
                a0, b0 = strip[idxs[k]]
                a1, b1 = strip[idxs[k + 1]]
                out.append([a1, b0, a0])
                out.append([a1, b1, b0])
        else:
            out.append(tris[i].tolist())
            i += 1
    return np.array(out, dtype=np.uint32)


def vertex_cluster_decimate(pos, norm, uv, joints, weights, indices, cell_size):
    """
    UV-seam-preserving, bone-aware spatial vertex clustering for cloth/body with zero morph targets.
    Buckets vertices by both 3D grid cell and coarse UV island so UV seams never merge into alpha=0 void,
    and uses exact representative UVs instead of averaging across discontinuities.
    """
    tris = indices.reshape((-1, 3))
    used = np.unique(tris)
    p_u = pos[used]
    uv_u = uv[used]
    cell = np.floor(p_u / cell_size).astype(np.int64)
    uv_bin = np.floor(np.clip(uv_u, 0.0, 0.999) * 6.0).astype(np.int64)
    key = np.hstack([cell, uv_bin])
    _, inv, counts = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    m = len(counts)
    new_pos = np.zeros((m, 3), dtype=np.float32)
    new_norm = np.zeros((m, 3), dtype=np.float32)

    np.add.at(new_pos, inv, p_u)
    new_pos /= counts[:, None]
    np.add.at(new_norm, inv, norm[used])
    nlen = np.linalg.norm(new_norm, axis=1, keepdims=True)
    new_norm = np.where(nlen > 1e-6, new_norm / np.maximum(nlen, 1e-6), np.array([0, 1, 0], dtype=np.float32))

    # Pick exact representative vertex UV and skinning weights (never averages across UV seams!)
    rep = np.zeros(m, dtype=np.int64)
    rep[inv] = used
    new_uv = uv[rep].astype(np.float32)
    new_joints = joints[rep].astype(np.uint16)
    new_weights = weights[rep].astype(np.float32)

    remap = np.full(len(pos), -1, dtype=np.int64)
    remap[used] = inv
    new_tris = remap[tris]
    valid = (new_tris[:, 0] != new_tris[:, 1]) & (new_tris[:, 1] != new_tris[:, 2]) & (new_tris[:, 0] != new_tris[:, 2])
    new_tris = new_tris[valid].astype(np.uint32)
    return new_pos, new_norm, new_uv, new_joints, new_weights, new_tris


def compute_smooth_normals(pos, norm):
    """Position-welded averaged normals for crack-free SkinnedMesh clip-space outlines (REQ-MDL-008)."""
    keys = np.round(pos * 10000.0).astype(np.int64)
    _, inv = np.unique(keys, axis=0, return_inverse=True)
    m = int(inv.max()) + 1 if len(inv) > 0 else 0
    acc = np.zeros((m, 3), dtype=np.float32)
    np.add.at(acc, inv, norm)
    lens = np.linalg.norm(acc, axis=1, keepdims=True)
    acc = np.where(lens > 1e-6, acc / np.maximum(lens, 1e-6), np.array([0, 1, 0], dtype=np.float32))
    return acc[inv].astype(np.float32)


def make_color0(n_verts, outline_alpha):
    col = np.ones((n_verts, 4), dtype=np.float32)
    col[:, 3] = float(outline_alpha)
    return col


# =========================================================================
# LOW-POLY HARD-SURFACE & GARMENT GEOMETRY BUILDERS (FOR WEAPONS & LCP-02)
# =========================================================================
def box_mesh(center, size, uv_rect=(0.05, 0.05, 0.45, 0.45), rot_xyz=(0, 0, 0)):
    cx, cy, cz = center
    hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
    faces = [
        ([(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)], (0, 0, 1)),
        ([(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)], (0, 0, -1)),
        ([(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)], (0, 1, 0)),
        ([(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)], (0, -1, 0)),
        ([(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)], (1, 0, 0)),
        ([(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)], (-1, 0, 0)),
    ]
    rx, ry, rz = [math.radians(a) for a in rot_xyz]
    Rx = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]], dtype=np.float32)
    Ry = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]], dtype=np.float32)
    Rz = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]], dtype=np.float32)
    R = Rz @ Ry @ Rx

    u0, v0, u1, v1 = uv_rect
    pos, nrm, uvs, idx = [], [], [], []
    for verts, n in faces:
        base = len(pos)
        for v in verts:
            p = (R @ np.array(v, dtype=np.float32)) + np.array([cx, cy, cz], dtype=np.float32)
            pos.append(p)
            nrm.append(R @ np.array(n, dtype=np.float32))
        uvs.extend([[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
        idx.extend([[base, base + 1, base + 2], [base, base + 2, base + 3]])
    return np.array(pos, dtype=np.float32), np.array(nrm, dtype=np.float32), np.array(uvs, dtype=np.float32), np.array(idx, dtype=np.uint32)


def cylinder_mesh(p0, p1, r0, r1, segs=10, uv_rect=(0.05, 0.05, 0.45, 0.45)):
    a = np.array(p0, dtype=np.float32)
    b = np.array(p1, dtype=np.float32)
    axis = b - a
    length = float(np.linalg.norm(axis))
    if length < 1e-6:
        return np.zeros((0, 3), np.float32), np.zeros((0, 3), np.float32), np.zeros((0, 2), np.float32), np.zeros((0, 3), np.uint32)
    up = axis / length
    ref = np.array([1, 0, 0], np.float32) if abs(up[0]) < 0.85 else np.array([0, 1, 0], np.float32)
    t1 = np.cross(up, ref)
    t1 /= np.linalg.norm(t1)
    t2 = np.cross(up, t1)

    u0, v0, u1, v1 = uv_rect
    pos, nrm, uvs, idx = [], [], [], []
    for s in range(segs + 1):
        ang = 2.0 * math.pi * (s / segs)
        d = math.cos(ang) * t1 + math.sin(ang) * t2
        pos.append(a + d * r0)
        pos.append(b + d * r1)
        nrm.append(d)
        nrm.append(d)
        u = u0 + (s / segs) * (u1 - u0)
        uvs.append([u, v0])
        uvs.append([u, v1])
    for s in range(segs):
        k = s * 2
        idx.append([k, k + 2, k + 1])
        idx.append([k + 1, k + 2, k + 3])
    return np.array(pos, np.float32), np.array(nrm, np.float32), np.array(uvs, np.float32), np.array(idx, np.uint32)


def torus_ring_mesh(center, normal_axis, major_r, minor_r, seg_u=18, seg_v=6, uv_rect=(0.55, 0.05, 0.95, 0.45)):
    c = np.array(center, dtype=np.float32)
    up = np.array(normal_axis, dtype=np.float32)
    up /= np.linalg.norm(up)
    ref = np.array([1, 0, 0], np.float32) if abs(up[0]) < 0.85 else np.array([0, 1, 0], np.float32)
    t1 = np.cross(up, ref)
    t1 /= np.linalg.norm(t1)
    t2 = np.cross(up, t1)

    u0, v0, u1, v1 = uv_rect
    pos, nrm, uvs, idx = [], [], [], []
    for i in range(seg_u + 1):
        phi = 2.0 * math.pi * i / seg_u
        radial = math.cos(phi) * t1 + math.sin(phi) * t2
        ring_c = c + radial * major_r
        for j in range(seg_v + 1):
            theta = 2.0 * math.pi * j / seg_v
            n = math.cos(theta) * radial + math.sin(theta) * up
            pos.append(ring_c + n * minor_r)
            nrm.append(n)
            uvs.append([u0 + (i / seg_u) * (u1 - u0), v0 + (j / seg_v) * (v1 - v0)])
    stride = seg_v + 1
    for i in range(seg_u):
        for j in range(seg_v):
            a = i * stride + j
            b = (i + 1) * stride + j
            idx.append([a, b, a + 1])
            idx.append([a + 1, b, b + 1])
    return np.array(pos, np.float32), np.array(nrm, np.float32), np.array(uvs, np.float32), np.array(idx, np.uint32)


def octahedron_mesh(center, rx, ry, rz, uv_rect=(0.1, 0.1, 0.9, 0.9)):
    cx, cy, cz = center
    pts = np.array([
        [cx, cy + ry, cz], [cx, cy - ry, cz],
        [cx + rx, cy, cz], [cx - rx, cy, cz],
        [cx, cy, cz + rz], [cx, cy, cz - rz],
    ], dtype=np.float32)
    faces = [
        (0, 4, 2), (0, 2, 5), (0, 5, 3), (0, 3, 4),
        (1, 2, 4), (1, 5, 2), (1, 3, 5), (1, 4, 3),
    ]
    u0, v0, u1, v1 = uv_rect
    pos, nrm, uvs, idx = [], [], [], []
    for a, b, c in faces:
        base = len(pos)
        pa, pb, pc = pts[a], pts[b], pts[c]
        n = np.cross(pb - pa, pc - pa)
        n /= max(float(np.linalg.norm(n)), 1e-6)
        pos.extend([pa, pb, pc])
        nrm.extend([n, n, n])
        uvs.extend([[u0, v0], [u1, v0], [(u0 + u1) * 0.5, v1]])
        idx.append([base, base + 1, base + 2])
    return np.array(pos, np.float32), np.array(nrm, np.float32), np.array(uvs, np.float32), np.array(idx, np.uint32)


def curved_panel_mesh(center, radius, width_angle_deg, height, seg_u=10, seg_v=4, tilt_z=0.0, uv_rect=(0.05, 0.55, 0.45, 0.95), angle_center_deg=0.0, dome_top=False):
    """Curved contoured shell for half-visor, smooth domed veil/hood, or tapered shoulder drape."""
    cx, cy, cz = center
    u0, v0, u1, v1 = uv_rect
    pos, nrm, uvs, idx = [], [], [], []
    half_ang = math.radians(width_angle_deg * 0.5)
    ang0 = math.radians(angle_center_deg)
    for iv in range(seg_v + 1):
        tv = iv / seg_v
        y = cy - tv * height
        if dome_top:
            # Smooth rounded crown tapering at top (tv=0) then flaring gently downward
            crown = math.sin(min(1.0, tv * 2.4) * (math.pi * 0.5))
            r = radius * (0.28 + 0.72 * crown) * (1.0 + max(0.0, tv - 0.35) * tilt_z)
        else:
            r = radius * (1.0 + tv * tilt_z)
        for iu in range(seg_u + 1):
            tu = iu / seg_u
            ang = ang0 - half_ang + tu * (2.0 * half_ang)
            nx = math.sin(ang)
            nz = math.cos(ang)
            pos.append([cx + nx * r, y, cz + nz * r])
            nrm.append([nx, 0.35 if (dome_top and tv < 0.3) else 0.10, nz])
            uvs.append([u0 + tu * (u1 - u0), v0 + tv * (v1 - v0)])
    stride = seg_u + 1
    for iv in range(seg_v):
        for iu in range(seg_u):
            a = iv * stride + iu
            b = (iv + 1) * stride + iu
            # Outward-facing winding (CCW when viewed from outside)
            idx.append([a, a + 1, b])
            idx.append([a + 1, b + 1, b])
            # Backside face for thin double-sided cloth
            idx.append([a, b, a + 1])
            idx.append([a + 1, b, b + 1])
    nrm_arr = np.array(nrm, np.float32)
    nrm_arr /= np.maximum(np.linalg.norm(nrm_arr, axis=1, keepdims=True), 1e-6)
    return np.array(pos, np.float32), nrm_arr, np.array(uvs, np.float32), np.array(idx, np.uint32)


def concat_parts(parts):
    """Concatenates list of (pos, nrm, uv, idx, joint_idx) tuples into one skinned primitive."""
    all_p, all_n, all_u, all_i, all_j, all_w = [], [], [], [], [], []
    offset = 0
    for p, n, u, idx, jidx in parts:
        if len(p) == 0:
            continue
        all_p.append(p)
        all_n.append(n)
        all_u.append(u)
        all_i.append(idx + offset)
        jv = np.zeros((len(p), 4), dtype=np.uint16)
        jv[:, 0] = jidx
        wv = np.zeros((len(p), 4), dtype=np.float32)
        wv[:, 0] = 1.0
        all_j.append(jv)
        all_w.append(wv)
        offset += len(p)
    if not all_p:
        return None
    return (
        np.vstack(all_p),
        np.vstack(all_n),
        np.vstack(all_u),
        np.vstack(all_j),
        np.vstack(all_w),
        np.vstack(all_i),
    )


def make_prop_atlas(c1_hex, c2_hex, c3_hex, c4_hex):
    """Creates a clean 512x512 2x2 brushed-metal/prop atlas with subtle directional grain."""
    tile = 256
    atlas = np.zeros((512, 512, 4), dtype=np.uint8)
    rng = np.random.default_rng(42)
    grain = (rng.normal(0, 6.0, (tile, tile, 1))).astype(np.float32)
    # Horizontal brushed-steel streaks
    streak = (rng.normal(0, 5.0, (tile, 1, 1))).astype(np.float32)
    for idx, hx in enumerate([c1_hex, c2_hex, c3_hex, c4_hex]):
        r, c = idx // 2, idx % 2
        rgb = hex_to_rgb255(hx).astype(np.float32).reshape((1, 1, 3))
        tex = np.clip(rgb + grain + streak, 0, 255).astype(np.uint8)
        alpha = np.full((tile, tile, 1), 255, dtype=np.uint8)
        atlas[r * tile:(r + 1) * tile, c * tile:(c + 1) * tile] = np.concatenate([tex, alpha], axis=2)
    return atlas


def make_glass_texture(hex_color, alpha_byte=110):
    rgba = np.zeros((128, 128, 4), dtype=np.uint8)
    rgba[:, :, :3] = hex_to_rgb255(hex_color)
    rgba[:, :, 3] = alpha_byte
    return rgba


# =========================================================================
# CHARACTER-SPECIFIC WEAPON & LCP-02 ACCESSORY BUILDERS
# =========================================================================
def build_character_props(hero_id, bone_pos, bone_joint):
    """
    Returns dict of extra skinned meshes per material key:
      'Acc_Metal', 'Body_Cloth', 'Glass_Visor' / 'Crystal_Prism' / 'Glass_Vials' / 'Crystal_Fracture'
    UV quadrants inside Acc_Metal atlas:
      TL (0.05..0.45, 0.05..0.45) = primary dark metal
      TR (0.55..0.95, 0.05..0.45) = antique brass / accent
      BL (0.05..0.45, 0.55..0.95) = porcelain / cream paper / enamel
      BR (0.55..0.95, 0.55..0.95) = energy/lens accent
    """
    TL = (0.05, 0.05, 0.45, 0.45)
    TR = (0.55, 0.05, 0.95, 0.45)
    BL = (0.05, 0.55, 0.45, 0.95)
    BR = (0.55, 0.55, 0.95, 0.95)

    metal_parts = []
    cloth_parts = []
    glass_parts = []
    glass_name = None
    glass_color = None
    glass_alpha = 120

    rh = bone_pos['rightHand']
    lh = bone_pos['leftHand']
    head = bone_pos['head']
    chest = bone_pos['chest']
    spine = bone_pos['spine']
    hips = bone_pos['hips']

    if hero_id == 'kaelen':
        # VRM 0.x native forward is -Z! Place ALL front weapons/props at -Z!
        j_rh = bone_joint['rightHand']
        # 1. Type-07 Folding Coil-Carbine held forward (-Z) from RightHand
        metal_parts.append((*box_mesh(rh + [0.05, -0.02, -0.22], (0.052, 0.082, 0.38), TL), j_rh))
        # Twin split barrel rails pointing forward (-Z)
        metal_parts.append((*box_mesh(rh + [0.036, 0.012, -0.58], (0.018, 0.026, 0.38), TL), j_rh))
        metal_parts.append((*box_mesh(rh + [0.064, 0.012, -0.58], (0.018, 0.026, 0.38), TL), j_rh))
        metal_parts.append((*box_mesh(rh + [0.050, 0.012, -0.54], (0.010, 0.012, 0.32), BR), j_rh))
        # Folding stock (+Z) & grip
        metal_parts.append((*box_mesh(rh + [0.05, -0.01, 0.05], (0.038, 0.068, 0.18), TL), j_rh))
        metal_parts.append((*box_mesh(rh + [0.05, -0.075, -0.06], (0.030, 0.10, 0.040), TL, (-14, 0, 0)), j_rh))
        # Brass distance dial & porcelain optic sight
        metal_parts.append((*cylinder_mesh(rh + [0.018, 0.0, -0.20], rh + [0.002, 0.0, -0.20], 0.022, 0.022, 10, TR), j_rh))
        metal_parts.append((*box_mesh(rh + [0.05, 0.048, -0.18], (0.028, 0.030, 0.12), BL), j_rh))
        # 2. Cortical Slide-Rule Ear-Clip on left ear (head bone, -X)
        j_hd = bone_joint['head']
        metal_parts.append((*box_mesh(head + [-0.082, 0.065, -0.01], (0.014, 0.046, 0.022), TR), j_hd))
        # 3. LCP-02 Motif: Folded cream prayer slip peeking from FRONT left chest pocket (-Z) + 3 brass ammo clips
        j_ch = bone_joint['chest']
        metal_parts.append((*box_mesh(chest + [-0.072, 0.085, -0.118], (0.044, 0.054, 0.008), BL, (0, -10, 14)), j_ch))
        for k in range(3):
            metal_parts.append((*cylinder_mesh(chest + [0.055 - k * 0.045, 0.095 - k * 0.042, -0.116],
                                               chest + [0.055 - k * 0.045, 0.058 - k * 0.042, -0.120],
                                               0.011, 0.011, 8, TR), j_ch))
        # 4. Contoured asymmetric Right-Shoulder Directorate Epaulet/Guard (hugs rightShoulder cleanly)
        j_rs = bone_joint['rightShoulder']
        rs = bone_pos['rightShoulder']
        metal_parts.append((*box_mesh(rs + [0.10, 0.045, 0.0], (0.14, 0.026, 0.14), TL, (0, 0, -14)), j_rs))
        metal_parts.append((*box_mesh(rs + [0.16, 0.028, 0.0], (0.022, 0.020, 0.142), TR, (0, 0, -14)), j_rs))

    elif hero_id == 'sera':
        # 1. Twin Inertia Tonfa-Blades on forearms extending backward (+Z) in sharp V silhouette
        j_la = bone_joint['leftLowerArm']
        j_ra = bone_joint['rightLowerArm']
        la = bone_pos['leftLowerArm']
        ra = bone_pos['rightLowerArm']
        for arm_p, j_a, sgn in [(la, j_la, -1.0), (ra, j_ra, 1.0)]:
            metal_parts.append((*box_mesh(arm_p + [sgn * 0.06, -0.032, 0.048], (0.44, 0.022, 0.038), BL, (0, -sgn * 8, 0)), j_a))
            metal_parts.append((*box_mesh(arm_p + [sgn * 0.07, -0.044, 0.060], (0.42, 0.010, 0.014), BR, (0, -sgn * 8, 0)), j_a))
            metal_parts.append((*cylinder_mesh(arm_p + [sgn * 0.15, -0.03, 0.035], arm_p + [sgn * 0.15, 0.035, 0.005], 0.013, 0.013, 8, TL), j_a))
        # 2. Neural Limiter compact pack on BACK (+Z) of Spine
        j_sp = bone_joint['spine']
        metal_parts.append((*box_mesh(spine + [0.0, 0.01, 0.108], (0.13, 0.085, 0.042), TL), j_sp))
        metal_parts.append((*box_mesh(spine + [0.0, 0.01, 0.132], (0.055, 0.018, 0.010), BR), j_sp))
        # 3. LCP-02 Motif: Small weathered iron parish bell ONLY on FRONT LEFT shoelace (-Z, leftFoot bone)
        j_lf = bone_joint['leftFoot']
        lf = bone_pos['leftFoot']
        metal_parts.append((*cylinder_mesh(lf + [-0.012, -0.020, -0.058], lf + [-0.012, -0.056, -0.066], 0.011, 0.022, 10, TR), j_lf))
        metal_parts.append((*octahedron_mesh(lf + [-0.012, -0.058, -0.066], 0.010, 0.010, 0.010, TR), j_lf))
        # 4. Translucent Tactical Half-Visor across FRONT (-Z) nose bridge (angle_center=180 -> -Z!)
        j_hd = bone_joint['head']
        glass_name = 'Glass_Visor'
        glass_color = '#27B0A2'
        glass_alpha = 95
        glass_parts.append((*curved_panel_mesh(head + [0.0, 0.118, -0.012], 0.102, 115, 0.044, 12, 2, 0.03, (0.05, 0.05, 0.95, 0.95), 180.0), j_hd))

    elif hero_id == 'lyra':
        # 1. Crozier of the Salt Bell (1.85m ceremonial staff held at RightHand, extending above head!)
        j_rh = bone_joint['rightHand']
        shaft_bot = rh + [0.06, -1.10, -0.05]
        shaft_top = rh + [0.06, 0.50, -0.05]
        metal_parts.append((*cylinder_mesh(shaft_bot, shaft_top, 0.013, 0.015, 10, TL), j_rh))
        for dy in [-0.20, 0.24, 0.46]:
            metal_parts.append((*cylinder_mesh(rh + [0.06, dy, -0.05], rh + [0.06, dy + 0.032, -0.05], 0.021, 0.021, 10, TR), j_rh))
        halo_c = rh + [0.06, 0.64, -0.05]
        metal_parts.append((*torus_ring_mesh(halo_c, (0, 0, 1), 0.130, 0.015, 18, 6, TR), j_rh))
        for k in range(8):
            ang = k * (math.pi / 4.0)
            p_in = halo_c + np.array([math.cos(ang) * 0.140, math.sin(ang) * 0.140, 0.0], np.float32)
            p_out = halo_c + np.array([math.cos(ang) * 0.195, math.sin(ang) * 0.195, 0.0], np.float32)
            metal_parts.append((*cylinder_mesh(p_in, p_out, 0.013, 0.002, 5, TR), j_rh))
        # 2. LCP-02 Motif: Functional brass Axiom pressure gauge mounted on upper shaft facing FRONT (-Z)
        g_c = rh + [0.112, 0.40, -0.05]
        metal_parts.append((*cylinder_mesh(rh + [0.06, 0.40, -0.05], g_c, 0.008, 0.008, 6, TR), j_rh))
        metal_parts.append((*cylinder_mesh(g_c + [0, 0, -0.015], g_c + [0, 0, 0.015], 0.034, 0.034, 12, TR), j_rh))
        metal_parts.append((*cylinder_mesh(g_c + [0, 0, -0.019], g_c + [0, 0, -0.014], 0.027, 0.027, 12, BL), j_rh))
        # 3. Suspended Crimson Salt Crystal Prism inside halo (Crystal_Prism, outline=0!)
        glass_name = 'Crystal_Prism'
        glass_color = '#B8323B'
        glass_alpha = 215
        glass_parts.append((*octahedron_mesh(halo_c, 0.040, 0.072, 0.040, (0.1, 0.1, 0.9, 0.9)), j_rh))
        # 4. St. Jude Brass Brooch on FRONT chest (-Z) + Smooth Domed Liturgical Half-Veil over BACK (+Z, open front!)
        j_ch = bone_joint['chest']
        metal_parts.append((*octahedron_mesh(chest + [0.0, 0.112, -0.108], 0.028, 0.028, 0.012, TR), j_ch))
        j_hd = bone_joint['head']
        cloth_parts.append((*curved_panel_mesh(head + [0.0, 0.235, 0.015], 0.132, 185, 0.34, 12, 5, 0.25, (0.05, 0.05, 0.45, 0.45), 0.0, dome_top=True), j_hd))

    elif hero_id == 'dante':
        # 1. Quicksilver Astrolabe floating in FRONT (-Z) above LeftHand
        j_lh = bone_joint['leftHand']
        ac = lh + [-0.04, 0.15, -0.08]
        metal_parts.append((*torus_ring_mesh(ac, (0, 0, 1), 0.110, 0.009, 18, 6, TR), j_lh))
        metal_parts.append((*torus_ring_mesh(ac, (0.7, 0.3, 0.6), 0.084, 0.008, 16, 6, TR), j_lh))
        metal_parts.append((*octahedron_mesh(ac, 0.020, 0.020, 0.020, BR), j_lh))
        # 2. LCP-02 Motif: Brass Slide-Rule Stylus in RightHand + Chained Pocket Notebook on right hip
        j_rh = bone_joint['rightHand']
        metal_parts.append((*cylinder_mesh(rh + [0.02, -0.07, -0.02], rh + [0.02, 0.12, -0.05], 0.004, 0.010, 8, TR), j_rh))
        metal_parts.append((*box_mesh(rh + [0.02, 0.03, -0.035], (0.016, 0.055, 0.008), BL), j_rh))
        j_hp = bone_joint['hips']
        metal_parts.append((*box_mesh(hips + [0.155, -0.04, -0.035], (0.034, 0.120, 0.090), TL), j_hp))
        metal_parts.append((*box_mesh(hips + [0.155, -0.04, -0.035], (0.037, 0.015, 0.094), TR), j_hp))
        # 3. 4 Glass Alchemical Ink Vials strapped diagonally across FRONT chest (-Z)
        j_ch = bone_joint['chest']
        glass_name = 'Glass_Vials'
        glass_color = '#6FB8A6'
        glass_alpha = 185
        for k in range(4):
            vc = chest + [-0.082 + k * 0.040, 0.110 - k * 0.032, -0.115]
            glass_parts.append((*cylinder_mesh(vc + [0, -0.026, 0], vc + [0, 0.020, 0], 0.011, 0.011, 8, (0.1, 0.1, 0.9, 0.9)), j_ch))
            metal_parts.append((*cylinder_mesh(vc + [0, 0.020, 0], vc + [0, 0.030, 0], 0.012, 0.012, 8, TR), j_ch))
        # 4. Sleek Domed Left-Shoulder Archivist Mantle hugging leftShoulder cleanly
        j_ls = bone_joint['leftShoulder']
        ls = bone_pos['leftShoulder']
        cloth_parts.append((*curved_panel_mesh(ls + [-0.05, 0.055, 0.015], 0.138, 175, 0.42, 10, 4, 0.32, (0.05, 0.05, 0.45, 0.45), -65.0, dome_top=True), j_ls))

    elif hero_id == 'enemy_choir_stigmatist':
        # 1. Solid 3-facet Antique Bronze Half-Mask covering FRONT (-Z) upper face + Smooth Domed Hood (+Z)
        j_hd = bone_joint['head']
        metal_parts.append((*box_mesh(head + [0.0, 0.112, -0.112], (0.092, 0.088, 0.016), TR), j_hd))
        metal_parts.append((*box_mesh(head + [-0.058, 0.112, -0.095], (0.062, 0.084, 0.016), TR, (0, 34, 0)), j_hd))
        metal_parts.append((*box_mesh(head + [0.058, 0.112, -0.095], (0.062, 0.084, 0.016), TR, (0, -34, 0)), j_hd))
        cloth_parts.append((*curved_panel_mesh(head + [0.0, 0.255, 0.018], 0.142, 220, 0.35, 12, 5, 0.20, (0.05, 0.05, 0.45, 0.45), 0.0, dome_top=True), j_hd))
        # 2. Chained Bronze Censer in RightHand
        j_rh = bone_joint['rightHand']
        metal_parts.append((*cylinder_mesh(rh + [0.02, 0.0, -0.02], rh + [0.02, -0.34, -0.02], 0.006, 0.006, 6, TR), j_rh))
        metal_parts.append((*octahedron_mesh(rh + [0.02, -0.42, -0.02], 0.065, 0.090, 0.065, TR), j_rh))
        # 3. LCP-03 Choir Standing Fracture: 2 frozen pale-glass ribbons near left shoulder
        j_ls = bone_joint['leftShoulder']
        ls = bone_pos['leftShoulder']
        glass_name = 'Crystal_Fracture'
        glass_color = '#CFC6F0'
        glass_alpha = 185
        glass_parts.append((*box_mesh(ls + [-0.14, 0.12, 0.04], (0.018, 0.28, 0.065), (0.1, 0.1, 0.9, 0.9), (18, 25, -28)), j_ls))
        glass_parts.append((*box_mesh(ls + [-0.21, 0.02, 0.08], (0.014, 0.22, 0.052), (0.1, 0.1, 0.9, 0.9), (-12, -20, 22)), j_ls))

    res = {'metal': concat_parts(metal_parts), 'cloth': concat_parts(cloth_parts), 'glass': concat_parts(glass_parts),
           'glass_name': glass_name, 'glass_color': glass_color, 'glass_alpha': glass_alpha}
    return res


# =========================================================================
# HERO BUILD CONFIGURATIONS (LOCKED TO palette.json & CANON DOSSIERS)
# =========================================================================
HERO_SPECS = {
    'kaelen': {
        'base_file': 'HairSample_Male.vrm',
        'blender_parts': 'kaelen_blender_parts.glb',
        'title': 'Kaelen Vance - Aizn Zero: Crossphase',
        'target_height': 1.79,
        'role': 'hero',
        'hair_stride': 3,
        'hair_keep_ratio': 1.0,
        'cloth_cell': 0.0,
        'hands_cell': 0.0,
        'bright_hair': True,
        'bright_tops': False,
        'drop_hood_spring': True,
        'coattail_springs': True,
        'keep_legs_skin': False,
        'keep_forearm_skin': False,
        'palette': {
            'tops': '#2D4668', 'tops_sec': '#E6E4DC',
            'bottoms': '#262A2E', 'shoes': '#1F242B',
            'hair': '#C9CED2', 'hair_tip': '#8FC3D6',
            'eye_a': '#3B5E75', 'eye_b': '#5E8FA6',
            'brow': '#6E7782',
            'shadow': '#4A5A78', 'outline': '#14181F',
            'metal': ['#262A2E', '#C98B3A', '#E6E4DC', '#8FC3D6'],
        },
        'signature_expr': ('squint_calculate', {
            'Face.M_F00_000_00_Fcl_EYE_Angry': 38.0,
            'Face.M_F00_000_00_Fcl_BRW_Angry': 28.0,
            'Face.M_F00_000_00_Fcl_MTH_Close': 20.0,
        }),
    },
    'sera': {
        'base_file': 'Sendagaya_Shibu.vrm',
        'blender_parts': 'sera_blender_parts.glb',
        'title': 'Sera Kuroda - Aizn Zero: Crossphase',
        'target_height': 1.63,
        'role': 'hero',
        'hair_stride': 4,
        'hair_keep_ratio': 1.0,
        'hair_inner_teal': True,
        'drop_hair02_clips': True,
        'cloth_cell': 0.0,
        'hands_cell': 0.0,
        'bright_hair': False,
        'bright_tops': True,
        'split_heterochromia': True,
        'clean_socks': True,
        'face_blush': True,
        'drop_skirt_spring': True,
        'keep_legs_skin': True,
        'keep_forearm_skin': True,
        'palette': {
            'tops': '#EDEBE4', 'tops_sec': '#27B0A2',
            'bottoms': '#2B333C', 'shoes': '#3B424A',
            'hair': '#12161E', 'hair_tip': '#27B0A2',
            'eye_a': '#38A8A5', 'eye_b': '#D9A441',
            'brow': '#1A2029',
            'shadow': '#5B6F86', 'outline': '#151A20',
            'metal': ['#262A2E', '#9A7B52', '#EDEBE4', '#27B0A2'],
        },
        'signature_expr': ('cocky_grin', {
            'Face.M_F00_000_00_Fcl_MTH_Fun': 65.0,
            'Face.M_F00_000_00_Fcl_BRW_Angry': 28.0,
            'Face.M_F00_000_00_Fcl_BRW_Fun': 24.0,
            'Face.M_F00_000_00_Fcl_HA_Fung1': 35.0,
        }),
    },
    'lyra': {
        'base_file': 'Victoria_Rubin.vrm',
        'blender_parts': 'lyra_blender_parts.glb',
        'title': 'Lyra Ashford - Aizn Zero: Crossphase',
        'target_height': 1.68,
        'role': 'hero',
        'hair_stride': 3,
        'hair_keep_ratio': 1.0,
        'drop_hair03_clips': True,
        'clip_hair_under_veil': True,
        'cloth_cell': 0.0,
        'hands_cell': 0.0,
        'bright_hair': True,
        'bright_tops': True,
        'face_blush': True,
        'drop_skirt_spring': True,
        'drop_sleeve_spring': True,
        'dress_springs': True,
        'keep_legs_skin': False,
        'keep_forearm_skin': False,
        'vein_frost_wrist': True,
        'palette': {
            'tops': '#DFC592', 'tops_sec': '#7A2430',
            'bottoms': '#7A2430', 'shoes': '#2A1A1E',
            'hair': '#EBD9A8', 'hair_tip': '#C9964A',
            'eye_a': '#7A2430', 'eye_b': '#D6B577',
            'brow': '#A38A5C',
            'shadow': '#8A6A78', 'outline': '#2A1A1E',
            'metal': ['#2A2024', '#B8934A', '#EFE8DA', '#7A2430'],
        },
        'signature_expr': ('gentle_resolve', {
            'Face.M_F00_000_00_Fcl_BRW_Angry': 18.0,
            'Face.M_F00_000_00_Fcl_MTH_Fun': 32.0,
            'Face.M_F00_000_00_Fcl_EYE_Natural': 20.0,
        }),
    },
    'dante': {
        'base_file': 'Sakurada_Fumiriya.vrm',
        'blender_parts': 'dante_blender_parts.glb',
        'title': 'Dante Vesper - Aizn Zero: Crossphase',
        'target_height': 1.77,
        'role': 'hero',
        'hair_stride': 6,
        'hair_keep_ratio': 1.0,
        'cloth_cell': 0.0,
        'hands_cell': 0.0,
        'bright_hair': False,
        'bright_tops': False,
        'cloak_springs': True,
        'keep_legs_skin': False,
        'keep_forearm_skin': True,
        'palette': {
            'tops': '#542838', 'tops_sec': '#44635C',
            'bottoms': '#231F28', 'shoes': '#3A2B26',
            'hair': '#261C24', 'hair_tip': '#6E2E40',
            'eye_a': '#44635C', 'eye_b': '#6FB8A6',
            'brow': '#2C1F26',
            'shadow': '#4A3452', 'outline': '#150F13',
            'metal': ['#B28A45', '#282026', '#EFE8DA', '#8FC8B8'],
        },
        'signature_expr': ('amused_smirk', {
            'Face.M_F00_000_00_Fcl_MTH_Fun': 42.0,
            'Face.M_F00_000_00_Fcl_EYE_Natural': 48.0,
            'Face.M_F00_000_00_Fcl_BRW_Fun': 24.0,
        }),
    },
    'enemy_choir_stigmatist': {
        'base_file': 'Darkness_Shibu.vrm',
        'blender_parts': 'enemy_choir_stigmatist_blender_parts.glb',
        'title': 'Choir Stigmatist - Aizn Zero: Crossphase',
        'target_height': 1.74,
        'role': 'enemy_humanoid',
        'masked_face': True,
        'hair_stride': 8,
        'hair_keep_ratio': 0.2,
        'drop_hair_strands': True,
        'drop_hair_springs': True,
        'drop_skirt_spring': True,
        'drop_sleeve_spring': True,
        'choir_springs': True,
        'cloth_cell': 0.0,
        'hands_cell': 0.015,
        'keep_legs_skin': False,
        'keep_forearm_skin': False,
        'palette': {
            'tops': '#6B1F2E', 'tops_sec': '#1B1830',
            'bottoms': '#1B1830', 'shoes': '#18121A',
            'hair': '#1B1830', 'hair_tip': '#4A2340',
            'eye_a': '#B8323B', 'eye_b': '#382D54',
            'brow': '#1B1830',
            'shadow': '#4A2340', 'outline': '#1C1118',
            'metal': ['#B08A4A', '#221A22', '#0D0910', '#B84862'],
        },
        'signature_expr': None,
    },
}


class BinBuilder:
    def __init__(self):
        self.buf = bytearray()
        self.buffer_views = []
        self.accessors = []

    def add_bytes(self, raw, target=None):
        pad = (4 - (len(self.buf) % 4)) % 4
        if pad:
            self.buf.extend(b'\x00' * pad)
        offset = len(self.buf)
        self.buf.extend(raw)
        bv = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(raw)}
        if target is not None:
            bv['target'] = target
        idx = len(self.buffer_views)
        self.buffer_views.append(bv)
        return idx

    def add_accessor(self, arr, comp_type, acc_type, target=None, include_minmax=False):
        dt = COMP_DTYPE[comp_type]
        a = np.ascontiguousarray(arr, dtype=dt)
        bv_idx = self.add_bytes(a.tobytes(), target=target)
        acc = {
            'bufferView': bv_idx,
            'componentType': comp_type,
            'count': int(a.shape[0]),
            'type': acc_type,
        }
        if include_minmax and len(a) > 0:
            if a.ndim == 1:
                acc['min'] = [float(a.min()) if comp_type == 5126 else int(a.min())]
                acc['max'] = [float(a.max()) if comp_type == 5126 else int(a.max())]
            else:
                acc['min'] = [float(x) for x in a.min(axis=0)]
                acc['max'] = [float(x) for x in a.max(axis=0)]
        idx = len(self.accessors)
        self.accessors.append(acc)
        return idx


def classify_vroid_material(name):
    lo = name.lower()
    if 'eyewhite' in lo:
        return ('Eye', 'eyewhite')
    if 'eyeiris' in lo:
        return ('Eye', 'eyeiris')
    if 'eyehighlight' in lo:
        return ('Brow', 'eyehighlight')
    if 'eyeextra' in lo:
        return ('Brow', 'eyeextra')
    if 'eyeline' in lo:
        return ('Brow', 'eyeline')
    if 'eyelash' in lo:
        return ('Brow', 'eyelash')
    if 'facebrow' in lo:
        return ('Brow', 'brow')
    if 'facemouth' in lo:
        return ('Face', 'mouth')
    if 'face_00_skin' in lo or 'face' in lo:
        return ('Face', 'face')
    if 'body_00_skin' in lo:
        return ('Face', 'bodyskin')
    if 'hair' in lo:
        return ('Hair', lo)
    if 'shoes' in lo:
        return ('Body_Cloth', 'shoes')
    if 'bottoms' in lo:
        return ('Body_Cloth', 'bottoms')
    if 'accessory' in lo:
        return ('Body_Cloth', 'acc')
    return ('Body_Cloth', 'tops')


def build_hero_vrm(hero_id, raw_dir, out_dir):
    spec = HERO_SPECS[hero_id]
    src_path = os.path.join(raw_dir, spec['base_file'])
    j, b = read_glb(src_path)
    pal = spec['palette']

    # 1. Measure current height & compute uniform scale factor to exact canon height
    pos_body0 = get_accessor_array(j, b, j['meshes'][1]['primitives'][0]['attributes']['POSITION'])
    pos_face0 = get_accessor_array(j, b, j['meshes'][0]['primitives'][0]['attributes']['POSITION'])
    pos_hair0 = get_accessor_array(j, b, j['meshes'][2]['primitives'][0]['attributes']['POSITION'])
    min_y = min(float(pos_body0[:, 1].min()), 0.0)
    max_y = max(float(pos_body0[:, 1].max()), float(pos_face0[:, 1].max()), float(pos_hair0[:, 1].max()))
    cur_h = max_y - min_y
    scale = spec['target_height'] / cur_h

    # Scale node translations & SpringBone radii/offsets uniformly (unit scale 1.0 preserved!)
    nodes = json.loads(json.dumps(j['nodes']))
    for n in nodes:
        if 'translation' in n:
            n['translation'] = [float(v * scale) for v in n['translation']]

    vrm = json.loads(json.dumps(j['extensions']['VRM']))
    for bg in vrm.get('secondaryAnimation', {}).get('boneGroups', []):
        if 'hitRadius' in bg:
            bg['hitRadius'] = float(bg['hitRadius'] * scale)
    for cg in vrm.get('secondaryAnimation', {}).get('colliderGroups', []):
        for col in cg.get('colliders', []):
            if 'radius' in col:
                col['radius'] = float(col['radius'] * scale)
            if 'offset' in col:
                for k in ('x', 'y', 'z'):
                    col['offset'][k] = float(col['offset'].get(k, 0.0) * scale)

    if spec.get('drop_skirt_spring'):
        bgs = vrm.get('secondaryAnimation', {}).get('boneGroups', [])
        vrm['secondaryAnimation']['boneGroups'] = [
            bg for bg in bgs if 'skirt' not in str(bg.get('comment', '')).lower()
        ]

    if spec.get('drop_hood_spring'):
        bgs = vrm.get('secondaryAnimation', {}).get('boneGroups', [])
        vrm['secondaryAnimation']['boneGroups'] = [
            bg for bg in bgs if 'hood' not in str(bg.get('comment', '')).lower()
        ]

    if spec.get('drop_sleeve_spring'):
        bgs = vrm.get('secondaryAnimation', {}).get('boneGroups', [])
        vrm['secondaryAnimation']['boneGroups'] = [
            bg for bg in bgs if 'sleeve' not in str(bg.get('comment', '')).lower()
        ]

    if spec.get('drop_hair_springs'):
        bgs = vrm.get('secondaryAnimation', {}).get('boneGroups', [])
        filtered = []
        for bg in bgs:
            bnames = [str(nodes[ni].get('name', '')).lower() for ni in bg.get('bones', []) if ni < len(nodes)]
            if any('hair' in bn for bn in bnames):
                continue
            filtered.append(bg)
        vrm['secondaryAnimation']['boneGroups'] = filtered

    # Eliminate squishy/rubbery VRoid default Bust SpringBone physics (dragForce=0.05) on structured outfits!
    if spec.get('drop_bust_spring', True):
        bgs = vrm.get('secondaryAnimation', {}).get('boneGroups', [])
        filtered_bgs = []
        for bg in bgs:
            comment = str(bg.get('comment', '')).lower()
            bone_names = [str(nodes[ni].get('name', '')).lower() for ni in bg.get('bones', []) if ni < len(nodes)]
            if 'bust' in comment or any('bust' in bn for bn in bone_names):
                continue
            filtered_bgs.append(bg)
        vrm['secondaryAnimation']['boneGroups'] = filtered_bgs

    # Compute scaled world bone positions & joint index lookup in body skin
    parent_map = {}
    for ni, n in enumerate(nodes):
        for c in n.get('children', []):
            parent_map[c] = ni

    def world_pos(ni):
        p = np.zeros(3, dtype=np.float32)
        cur = ni
        while cur is not None:
            if 'translation' in nodes[cur]:
                p += np.array(nodes[cur]['translation'], dtype=np.float32)
            cur = parent_map.get(cur)
        return p

    hb_node = {hb['bone']: hb['node'] for hb in vrm['humanoid']['humanBones']}
    body_node_idx = next(i for i, n in enumerate(nodes) if n.get('mesh') == 1)
    body_skin_idx = nodes[body_node_idx]['skin']
    body_joints = j['skins'][body_skin_idx]['joints']
    node_to_joint = {node_i: ji for ji, node_i in enumerate(body_joints)}

    bone_pos = {k: world_pos(ni) for k, ni in hb_node.items()}
    bone_joint = {k: node_to_joint.get(ni, 0) for k, ni in hb_node.items()}

    # 2. Decode, recolor, and pack textures into <= 6 WebP atlases!
    def get_mat_rgba(mat_idx, size):
        m = j['materials'][mat_idx]
        tex_info = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if not tex_info:
            return np.full((size[1], size[0], 4), 255, dtype=np.uint8)
        img_idx = j['textures'][tex_info['index']]['source']
        img = j['images'][img_idx]
        bv = j['bufferViews'][img['bufferView']]
        raw = b[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        return decode_image_rgba(raw, target_size=size)

    # Gather source material indices by group/slot
    group_mats = {'Face': [], 'Eye': [], 'Brow': [], 'Hair': [], 'Body_Cloth': []}
    mat_class = {}
    for mi, m in enumerate(j['materials']):
        g, sub = classify_vroid_material(m.get('name', ''))
        mat_class[mi] = (g, sub)
        group_mats[g].append((mi, sub))

    # Build atlases
    mat_uv_rect = {}
    atlas_webp = {}

    # A) Face Atlas (2x2 @ 512 => 1024x1024): Face_SKIN, FaceMouth, Body_SKIN, spare
    face_tiles = []
    for mi, sub in group_mats['Face']:
        rgba = get_mat_rgba(mi, (512, 512))
        if sub == 'face' and spec.get('face_blush'):
            rgba = enhance_face_skin_blush(rgba)
        if sub == 'bodyskin' and spec.get('clean_socks'):
            rgba = clean_body_skin_remove_socks(rgba)
        if sub == 'bodyskin' and spec.get('vein_frost_wrist'):
            # Paint crisp Stage 1 Vein Frost crystalline salt-vein streaks on Victoria_Rubin's exact LEFT wrist UV
            # Verified UV bounds for x in [-0.525, -0.440]: px_x in [392, 508], px_y in [211, 241] (512x512 tile)!
            wy0, wy1, wx0, wx1 = 212, 242, 394, 506
            patch = rgba[wy0:wy1, wx0:wx1, :3].astype(np.float32)
            ph, pw, _ = patch.shape
            px_u = np.linspace(0.0, 1.0, pw, dtype=np.float32).reshape((1, pw, 1))
            px_v = np.linspace(0.0, 1.0, ph, dtype=np.float32).reshape((ph, 1, 1))
            # Branching pale crystalline salt veins radiating from glove edge toward cuff
            v1 = np.exp(-(((px_v - (0.48 + 0.20 * np.sin(px_u * math.pi * 3.0))) / 0.11) ** 2))
            v2 = np.exp(-(((px_v - (0.30 + 0.18 * np.cos(px_u * math.pi * 5.0))) / 0.09) ** 2))
            v3 = np.exp(-(((px_v - (0.72 - 0.16 * np.sin(px_u * math.pi * 4.5))) / 0.09) ** 2))
            frost_mask = np.clip((v1 + v2 * 0.85 + v3 * 0.80) * (0.45 + 0.55 * px_v), 0.0, 1.0)
            frost_col = hex_to_rgb255('#EBF6FA').astype(np.float32).reshape((1, 1, 3))
            rim_col = hex_to_rgb255('#9CB8C9').astype(np.float32).reshape((1, 1, 3))
            rim_mask = np.clip((frost_mask > 0.18).astype(np.float32) * (1.0 - frost_mask), 0.0, 1.0)
            patch = patch * (1.0 - rim_mask * 0.35) + rim_col * (rim_mask * 0.35)
            patch = patch * (1.0 - frost_mask * 0.82) + frost_col * (frost_mask * 0.82)
            rgba[wy0:wy1, wx0:wx1, :3] = np.clip(patch, 0, 255).astype(np.uint8)
        face_tiles.append((mi, rgba))
    f_atlas, f_rects = pack_atlas([t[1] for t in face_tiles], grid=(2, 2), tile_px=512)
    for (mi, _), rect in zip(face_tiles, f_rects):
        mat_uv_rect[mi] = rect
    atlas_webp['Face'] = encode_rgba_webp(f_atlas, 90)

    # B) Eye Atlas (2x1 @ 512 => 1024x512): EyeWhite + Crisp Recolored EyeIris
    eye_tiles = []
    for mi, sub in group_mats['Eye']:
        rgba = get_mat_rgba(mi, (512, 512))
        if sub == 'eyeiris':
            rgba = paint_heterochromia_eye(
                rgba, pal['eye_a'], pal['eye_b'],
                split_eyes=bool(spec.get('split_heterochromia')),
            )
        eye_tiles.append((mi, rgba))
    e_atlas, e_rects = pack_atlas([t[1] for t in eye_tiles], grid=(2, 1), tile_px=512)
    for (mi, _), rect in zip(eye_tiles, e_rects):
        mat_uv_rect[mi] = rect
    atlas_webp['Eye'] = encode_rgba_webp(e_atlas, 92)

    # C) Brow/Lash Overlay Atlas (3x2 @ 256 => 768x512)
    brow_tiles = []
    for mi, sub in group_mats['Brow']:
        rgba = get_mat_rgba(mi, (256, 256))
        if sub == 'brow':
            rgba = recolor_rgba(rgba, pal['brow'], preserve_lightness=0.25)
        elif sub in ('eyeline', 'eyelash'):
            # Strip white premultiplied fringe halos on VRoid eyelashes so lashes render crisp anime ink!
            ink = hex_to_rgb255(pal['outline'])
            rgba[:, :, :3] = ink
        brow_tiles.append((mi, rgba))
    b_atlas, b_rects = pack_atlas([t[1] for t in brow_tiles], grid=(3, 2), tile_px=256)
    for (mi, _), rect in zip(brow_tiles, b_rects):
        mat_uv_rect[mi] = rect
    atlas_webp['Brow'] = encode_rgba_webp(b_atlas, 90)

    # D) Hair Atlas (2x2 @ 512 => 1024x1024) + optional inner-layer teal tile + solid scalp swatch!
    hair_tiles = []
    for mi, sub in group_mats['Hair']:
        rgba = get_mat_rgba(mi, (512, 512))
        rgba = recolor_rgba(
            rgba, pal['hair'],
            preserve_lightness=0.25,
            tip_hex=None if spec.get('hair_inner_teal') else pal['hair_tip'],
            brighten_dark_source=bool(spec.get('bright_hair')),
        )
        hair_tiles.append((mi, rgba))
    # Guarantee a textured warm hair-strand tile in slot 3 (bottom-right) for scalp cap, ahoge, & back braid!
    solid_scalp = np.zeros((512, 512, 4), dtype=np.uint8)
    base_h = hex_to_rgb255(pal['hair']).astype(np.float32).reshape((1, 1, 3))
    tip_h = hex_to_rgb255(pal['hair_tip']).astype(np.float32).reshape((1, 1, 3))
    hxx = np.linspace(0.0, 1.0, 512, dtype=np.float32).reshape((1, 512, 1))
    hyy = np.linspace(0.0, 1.0, 512, dtype=np.float32).reshape((512, 1, 1))
    strand_grooves = 0.86 + 0.16 * (0.5 + 0.5 * np.sin(hxx * math.pi * 44.0))
    grad_b = np.clip((hyy - 0.35) / 0.65, 0.0, 1.0) * 0.45
    braid_rgb = (base_h * (1.0 - grad_b) + tip_h * grad_b) * strand_grooves
    solid_scalp[:, :, :3] = np.clip(braid_rgb, 0, 255).astype(np.uint8)
    solid_scalp[:, :, 3] = 255

    inner_teal_rect = None
    if spec.get('hair_inner_teal') and len(hair_tiles) > 0:
        # Slot 2 (bottom-left): Muted teal inner nape hair tile (#27B0A2 with dark teal root depth)
        base_hair_raw = get_mat_rgba(group_mats['Hair'][min(1, len(group_mats['Hair']) - 1)][0], (512, 512))
        inner_teal_img = recolor_rgba(
            base_hair_raw, pal['hair_tip'],
            preserve_lightness=0.30,
            brighten_dark_source=True,
        )
        # Darken top 28% root slightly so inner teal blends smoothly out from nape
        rh = inner_teal_img.shape[0]
        rgrad = np.clip(np.linspace(0.45, 1.08, rh, dtype=np.float32), 0.45, 1.08).reshape((rh, 1, 1))
        inner_teal_img[:, :, :3] = np.clip(inner_teal_img[:, :, :3].astype(np.float32) * rgrad, 0, 255).astype(np.uint8)
        padded_hair = [
            hair_tiles[0][1],
            hair_tiles[min(1, len(hair_tiles) - 1)][1],
            inner_teal_img,
            solid_scalp,
        ]
        h_atlas, h_rects = pack_atlas(padded_hair, grid=(2, 2), tile_px=512)
        for idx_t, (mi, _) in enumerate(hair_tiles):
            mat_uv_rect[mi] = h_rects[min(idx_t, 1)]
        inner_teal_rect = h_rects[2]
    else:
        padded_hair = [t[1] for t in hair_tiles[:3]]
        while len(padded_hair) < 3:
            padded_hair.append(solid_scalp)
        padded_hair.append(solid_scalp)
        h_atlas, h_rects = pack_atlas(padded_hair, grid=(2, 2), tile_px=512)
        for idx_t, (mi, _) in enumerate(hair_tiles):
            mat_uv_rect[mi] = h_rects[min(idx_t, 2)]
    atlas_webp['Hair'] = encode_rgba_webp(h_atlas, 88)

    # Check if this hero uses Blender-sculpted 3-layer costume & props!
    blender_parts = None
    if spec.get('blender_parts'):
        bp_path = os.path.join(os.path.dirname(raw_dir), 'generated', spec['blender_parts'])
        if os.path.exists(bp_path):
            blender_parts = load_blender_parts(bp_path, nodes, body_joints, scale)
            print(f'[build-hero-vrm] Loaded Blender sculpted parts from {bp_path}: {list(blender_parts.keys())}')

    # E) Body_Cloth & Acc_Metal Atlases
    if blender_parts is not None and hero_id == 'sera':
        atlas_webp['Body_Cloth'] = encode_rgba_webp(make_sera_cloth_atlas_2048(), 90)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_sera_metal_atlas_1024(), 90)
        props = {'cloth': None, 'metal': None, 'glass': None, 'glass_name': 'Glass_Visor', 'glass_color': '#27B0A2', 'glass_alpha': 92}
        has_glass = 'Glass_Visor' in blender_parts
        if has_glass:
            atlas_webp['Glass_Visor'] = encode_rgba_webp(make_sera_visor_texture(), 92)
    elif blender_parts is not None and hero_id == 'kaelen':
        atlas_webp['Body_Cloth'] = encode_rgba_webp(make_kaelen_cloth_atlas_2048(), 90)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_kaelen_metal_atlas_1024(), 90)
        props = {'cloth': None, 'metal': None, 'glass': None, 'glass_name': None, 'glass_color': None, 'glass_alpha': 0}
        has_glass = False
    elif blender_parts is not None and hero_id == 'lyra':
        atlas_webp['Body_Cloth'] = encode_rgba_webp(make_lyra_cloth_atlas_2048(), 90)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_lyra_metal_atlas_1024(), 90)
        props = {'cloth': None, 'metal': None, 'glass': None, 'glass_name': 'Crystal_Prism', 'glass_color': '#B8323B', 'glass_alpha': 222}
        has_glass = 'Crystal_Prism' in blender_parts
        if has_glass:
            atlas_webp['Crystal_Prism'] = encode_rgba_webp(make_lyra_crystal_texture(), 92)
    elif blender_parts is not None and hero_id == 'dante':
        atlas_webp['Body_Cloth'] = encode_rgba_webp(make_dante_cloth_atlas_2048(), 90)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_dante_metal_atlas_1024(), 90)
        props = {'cloth': None, 'metal': None, 'glass': None, 'glass_name': 'Glass_Vials', 'glass_color': '#6FB8A6', 'glass_alpha': 195}
        has_glass = 'Glass_Vials' in blender_parts
        if has_glass:
            atlas_webp['Glass_Vials'] = encode_rgba_webp(make_dante_vial_texture(), 92)
    elif blender_parts is not None and hero_id == 'enemy_choir_stigmatist':
        atlas_webp['Body_Cloth'] = encode_rgba_webp(make_choir_cloth_atlas_2048(), 88)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_choir_metal_atlas_1024(), 88)
        props = {'cloth': None, 'metal': None, 'glass': None, 'glass_name': 'Crystal_Fracture', 'glass_color': '#CFC6F0', 'glass_alpha': 200}
        has_glass = 'Crystal_Fracture' in blender_parts
        if has_glass:
            atlas_webp['Crystal_Fracture'] = encode_rgba_webp(make_choir_fracture_texture(), 90)
    else:
        cloth_tiles = []
        for mi, sub in group_mats['Body_Cloth']:
            rgba = get_mat_rgba(mi, (512, 512))
            if sub == 'tops':
                rgba = recolor_rgba(
                    rgba, pal['tops'],
                    secondary_hex=pal['tops_sec'] if hero_id in ('lyra', 'dante') else None,
                    preserve_lightness=0.45,
                    brighten_dark_source=bool(spec.get('bright_tops')),
                )
            elif sub == 'bottoms':
                rgba = recolor_rgba(rgba, pal['bottoms'], preserve_lightness=0.45)
            elif sub == 'shoes':
                rgba = recolor_rgba(rgba, pal['shoes'], preserve_lightness=0.40)
            else:
                rgba = recolor_rgba(rgba, pal['tops_sec'], preserve_lightness=0.35, brighten_dark_source=True)
            cloth_tiles.append((mi, rgba))
        c_atlas, c_rects = pack_atlas([t[1] for t in cloth_tiles[:4]], grid=(2, 2), tile_px=512)
        for idx_t, (mi, _) in enumerate(cloth_tiles):
            mat_uv_rect[mi] = c_rects[min(idx_t, len(c_rects) - 1)]
        atlas_webp['Body_Cloth'] = encode_rgba_webp(c_atlas, 86)

        # F) Acc_Metal Atlas (512x512 brushed steel/brass/enamel/accent)
        atlas_webp['Acc_Metal'] = encode_rgba_webp(make_prop_atlas(*pal['metal']), 88)

        # Build character weapons & LCP-02 props
        props = build_character_props(hero_id, bone_pos, bone_joint)
        has_glass = props['glass'] is not None and props['glass_name'] is not None
        if has_glass:
            atlas_webp[props['glass_name']] = encode_rgba_webp(
                make_glass_texture(props['glass_color'], props['glass_alpha']), 90
            )

    # 3. Assemble final BIN & JSON structures
    bb = BinBuilder()

    # Materials (6-7 for heroes, 5 for masked enemy_humanoid -> strictly <= cap!)
    if spec.get('masked_face'):
        mat_keys = ['Face', 'Hair', 'Body_Cloth', 'Acc_Metal']
    else:
        mat_keys = ['Face', 'Eye', 'Brow', 'Hair', 'Body_Cloth', 'Acc_Metal']
    if has_glass:
        mat_keys.append(props['glass_name'])
    mat_idx_map = {k: i for i, k in enumerate(mat_keys)}

    images_out = []
    textures_out = []
    materials_out = []
    mtoon_props = []

    shadow_rgb = hex_to_rgb01(pal['shadow']).tolist()
    skin_shadow_rgb = hex_to_rgb01('#C98272').tolist()
    outline_rgb = hex_to_rgb01(pal['outline']).tolist()
    skin_outline_rgb = hex_to_rgb01('#4A2B2B').tolist()

    for i, mk in enumerate(mat_keys):
        img_bv = bb.add_bytes(atlas_webp[mk])
        images_out.append({'name': f'tex_{mk}', 'mimeType': 'image/webp', 'bufferView': img_bv})
        textures_out.append({'source': i, 'sampler': 0})

        alpha_mode = 'OPAQUE'
        blend_mode = 0
        double_sided = False
        if mk == 'Eye':
            alpha_mode = 'MASK'
            blend_mode = 1
        elif mk == 'Brow':
            alpha_mode = 'BLEND'
            blend_mode = 2
            double_sided = True
        elif mk in ('Hair', 'Body_Cloth'):
            alpha_mode = 'MASK'
            blend_mode = 1
            double_sided = True
        elif mk.startswith(('Glass_', 'Crystal_')):
            alpha_mode = 'BLEND'
            blend_mode = 2
            double_sided = True

        mat_def = {
            'name': f'{mk}_{hero_id}',
            'pbrMetallicRoughness': {
                'baseColorTexture': {'index': i},
                'metallicFactor': 0.35 if mk == 'Acc_Metal' else 0.0,
                'roughnessFactor': 0.55 if mk == 'Acc_Metal' else 0.9,
            },
            'alphaMode': alpha_mode,
            'doubleSided': double_sided,
        }
        if alpha_mode == 'MASK':
            mat_def['alphaCutoff'] = 0.5
        materials_out.append(mat_def)

        is_no_outline = mk in ('Eye', 'Brow') or mk.startswith(('Glass_', 'Crystal_'))
        mtoon_props.append({
            'name': f'{mk}_{hero_id}',
            'shader': 'VRM/MToon',
            'renderQueue': 3000 if blend_mode == 2 else (2450 if blend_mode == 1 else 2000),
            'floatProperties': {
                '_Cutoff': 0.5,
                '_BumpScale': 1.0,
                '_ReceiveShadowRate': 0.0 if mk in ('Eye', 'Brow') else 1.0,
                '_ShadingGradeRate': 1.0,
                '_ShadeShift': -0.1,
                '_ShadeToony': 0.85,
                '_LightColorAttenuation': 0.0,
                '_IndirectLightIntensity': 0.15,
                '_RimLightingMix': 0.4,
                '_RimFresnelPower': 3.5,
                '_RimLift': 0.1,
                '_OutlineWidthMode': 0 if is_no_outline else 1,
                '_OutlineWidth': 0.0 if is_no_outline else (0.18 if mk == 'Face' else 0.35),
                '_OutlineScaledMaxDistance': 1.0,
                '_OutlineColorMode': 1,
                '_OutlineLightingMix': 0.25,
                '_BlendMode': blend_mode,
                '_CullMode': 0 if double_sided else 2,
                '_ZWrite': 0 if blend_mode == 2 else 1,
            },
            'vectorProperties': {
                '_Color': [1, 1, 1, 1],
                '_ShadeColor': (skin_shadow_rgb if mk == 'Face' else shadow_rgb) + [1],
                '_MainTex': [0, 0, 1, 1],
                '_EmissionColor': [0, 0, 0, 1],
                '_RimColor': [0.22, 0.25, 0.30, 1],
                '_OutlineColor': (skin_outline_rgb if mk == 'Face' else outline_rgb) + [1],
            },
            'textureProperties': {'_MainTex': i, '_ShadeTexture': i},
            'keywordMap': {'_ALPHATEST_ON': blend_mode == 1, '_ALPHABLEND_ON': blend_mode == 2},
            'tagMap': {'RenderType': 'Transparent' if blend_mode == 2 else ('TransparentCutout' if blend_mode == 1 else 'Opaque')},
        })

    # Rebuild skins with scaled inverseBindMatrices (+ optional dynamic CoatTail, Dress, or Cloak SpringBone chains!)
    skins_out = []
    coattail_chain_map = None
    dress_chain_map = None
    cloak_chain_map = None
    choir_chain_map = None
    for si, sk in enumerate(j.get('skins', [])):
        ibm = get_accessor_array(j, b, sk['inverseBindMatrices']).astype(np.float32)
        # glTF MAT4 is column-major: translation lives at indices 12, 13, 14
        ibm[:, 12:15] *= scale
        sk_new = dict(sk)
        if si == body_skin_idx and spec.get('coattail_springs'):
            new_joints, ibm, coattail_chain_map = inject_coattail_springbones(
                nodes, vrm, hb_node, bone_pos, sk_new['joints'], ibm, scale,
            )
            sk_new['joints'] = new_joints
        elif si == body_skin_idx and spec.get('dress_springs'):
            new_joints, ibm, dress_chain_map = inject_dress_springbones(
                nodes, vrm, hb_node, bone_pos, sk_new['joints'], ibm, scale,
            )
            sk_new['joints'] = new_joints
        elif si == body_skin_idx and spec.get('cloak_springs'):
            new_joints, ibm, cloak_chain_map = inject_cloak_springbones(
                nodes, vrm, hb_node, bone_pos, sk_new['joints'], ibm, scale,
            )
            sk_new['joints'] = new_joints
        elif si == body_skin_idx and spec.get('choir_springs'):
            new_joints, ibm, choir_chain_map = inject_choir_springbones(
                nodes, vrm, hb_node, bone_pos, sk_new['joints'], ibm, scale,
            )
            sk_new['joints'] = new_joints
        ibm_acc = bb.add_accessor(ibm, 5126, 'MAT4')
        sk_new['inverseBindMatrices'] = ibm_acc
        skins_out.append(sk_new)

    # Helper to emit a standard skinned primitive (no morphs)
    # Omit COLOR_0 on no-outline translucent/cutout materials (Eye/Brow/Glass/Crystal) because glTF 2.0
    # multiplies baseColor.alpha by COLOR_0.a — writing COLOR_0.a=0 would erase them in Blender/MToon!
    def emit_skinned_prim(pos, nrm, uv, joints, weights, tris, mat_key, outline_alpha):
        sn = compute_smooth_normals(pos, nrm)
        attrs = {
            'POSITION': bb.add_accessor(pos, 5126, 'VEC3', target=34962, include_minmax=True),
            'NORMAL': bb.add_accessor(nrm, 5126, 'VEC3', target=34962),
            '_SMOOTH_NORMAL': bb.add_accessor(sn, 5126, 'VEC3', target=34962),
            'TEXCOORD_0': bb.add_accessor(uv, 5126, 'VEC2', target=34962),
            'JOINTS_0': bb.add_accessor(joints, 5123, 'VEC4', target=34962),
            'WEIGHTS_0': bb.add_accessor(weights, 5126, 'VEC4', target=34962),
        }
        if outline_alpha > 0.0:
            c0 = make_color0(len(pos), outline_alpha)
            attrs['COLOR_0'] = bb.add_accessor(c0, 5126, 'VEC4', target=34962)
        idx_flat = tris.reshape(-1)
        if len(pos) < 65535:
            idx_acc = bb.add_accessor(idx_flat, 5123, 'SCALAR', target=34963)
        else:
            idx_acc = bb.add_accessor(idx_flat, 5125, 'SCALAR', target=34963)
        return {'attributes': attrs, 'indices': idx_acc, 'material': mat_idx_map[mat_key], 'mode': 4}

    meshes_out = []

    # --- MESH 0: Face.baked (Merged per material -> 3 draw calls while preserving 100% of 41 morph targets!) ---
    face_src = j['meshes'][0]
    face_buckets = {}  # g_key -> list of compacted sub-prim dicts
    face_order = ['Face', 'Eye', 'Brow']

    for pi, p in enumerate(face_src['primitives']):
        orig_mi = p['material']
        g_key, _ = mat_class[orig_mi]
        if spec.get('masked_face') and (g_key != 'Face' or 'mouth' in j['materials'][orig_mi]['name'].lower()):
            continue
        pos = get_accessor_array(j, b, p['attributes']['POSITION']).astype(np.float32) * scale
        nrm = get_accessor_array(j, b, p['attributes']['NORMAL']).astype(np.float32)
        uv = remap_uv(get_accessor_array(j, b, p['attributes']['TEXCOORD_0']).astype(np.float32), mat_uv_rect[orig_mi])
        ind = get_accessor_array(j, b, p['indices'])
        used, inv = np.unique(ind, return_inverse=True)

        sub_rec = {
            'pos': pos[used],
            'nrm': nrm[used],
            'uv': uv[used],
            'ind': inv.astype(np.uint32),
            'j0': get_accessor_array(j, b, p['attributes']['JOINTS_0'])[used] if 'JOINTS_0' in p['attributes'] else None,
            'w0': get_accessor_array(j, b, p['attributes']['WEIGHTS_0'])[used] if 'WEIGHTS_0' in p['attributes'] else None,
            'targets': [
                get_accessor_array(j, b, t['POSITION'])[used].astype(np.float32) * scale
                if 'POSITION' in t else np.zeros((len(used), 3), dtype=np.float32)
                for t in p.get('targets', [])
            ],
        }
        face_buckets.setdefault(g_key, []).append(sub_rec)

    face_prims_out = []
    for g_key in face_order:
        bucket = face_buckets.get(g_key)
        if not bucket:
            continue
        m_pos, m_nrm, m_uv, m_ind = [], [], [], []
        m_j0, m_w0 = [], []
        has_skin = all(r['j0'] is not None for r in bucket)
        n_targets = len(bucket[0]['targets'])
        m_targets = [[] for _ in range(n_targets)]
        v_off = 0
        for r in bucket:
            m_pos.append(r['pos'])
            m_nrm.append(r['nrm'])
            m_uv.append(r['uv'])
            m_ind.append(r['ind'] + v_off)
            if has_skin:
                m_j0.append(r['j0'])
                m_w0.append(r['w0'])
            for ti in range(n_targets):
                m_targets[ti].append(r['targets'][ti])
            v_off += len(r['pos'])

        pos_u = np.vstack(m_pos)
        nrm_u = np.vstack(m_nrm)
        uv_u = np.vstack(m_uv)
        ind_u = np.concatenate(m_ind)
        sn_u = compute_smooth_normals(pos_u, nrm_u)
        o_alpha = 0.40 if g_key == 'Face' else 0.0

        attrs = {
            'POSITION': bb.add_accessor(pos_u, 5126, 'VEC3', target=34962, include_minmax=True),
            'NORMAL': bb.add_accessor(nrm_u, 5126, 'VEC3', target=34962),
            '_SMOOTH_NORMAL': bb.add_accessor(sn_u, 5126, 'VEC3', target=34962),
            'TEXCOORD_0': bb.add_accessor(uv_u, 5126, 'VEC2', target=34962),
        }
        # Only write COLOR_0 on Face (opaque); Eye/Brow use MASK/BLEND and have zero outline anyway!
        if o_alpha > 0.0:
            c0_u = make_color0(len(pos_u), o_alpha)
            attrs['COLOR_0'] = bb.add_accessor(c0_u, 5126, 'VEC4', target=34962)
        if has_skin:
            attrs['JOINTS_0'] = bb.add_accessor(np.vstack(m_j0), 5123, 'VEC4', target=34962)
            attrs['WEIGHTS_0'] = bb.add_accessor(np.vstack(m_w0), 5126, 'VEC4', target=34962)

        targets_out = []
        for ti in range(n_targets):
            dp = np.vstack(m_targets[ti])
            targets_out.append({'POSITION': bb.add_accessor(dp, 5126, 'VEC3', target=34962, include_minmax=True)})

        idx_acc = bb.add_accessor(ind_u.astype(np.uint16), 5123, 'SCALAR', target=34963)
        prim_new = {'attributes': attrs, 'indices': idx_acc, 'material': mat_idx_map[g_key], 'mode': 4}
        if targets_out:
            prim_new['targets'] = targets_out
        face_prims_out.append(prim_new)

    face_mesh_out = {'name': 'Face.baked', 'primitives': face_prims_out}
    t_names_src = (
        face_src.get('extras', {}).get('targetNames')
        or (face_src['primitives'][0].get('extras', {}).get('targetNames') if face_src.get('primitives') else None)
    )
    if t_names_src:
        face_mesh_out['extras'] = {'targetNames': t_names_src}
    elif 'extras' in face_src:
        face_mesh_out['extras'] = face_src['extras']
    meshes_out.append(face_mesh_out)

    # --- MESH 1: Body.baked (Merged per material -> <= 5 draw calls + Blender sculpted outfit!) ---
    body_src = j['meshes'][1]
    body_buckets = {}  # mat_key -> list of (pos, nrm, uv, j0, w0, tris, outline_alpha)

    def push_body(mat_key, pos, nrm, uv, j0, w0, tris, outline_alpha):
        if len(tris) == 0 or len(pos) == 0:
            return
        body_buckets.setdefault(mat_key, []).append((pos, nrm, uv, j0, w0, tris, outline_alpha))

    def compact_tris(pos, nrm, uv, j0, w0, tris):
        used, inv = np.unique(tris, return_inverse=True)
        return pos[used], nrm[used], uv[used], j0[used], w0[used], inv.reshape((-1, 3)).astype(np.uint32)

    for pi, p in enumerate(body_src['primitives']):
        orig_mi = p['material']
        g_key, sub = mat_class[orig_mi]
        pos = get_accessor_array(j, b, p['attributes']['POSITION']).astype(np.float32) * scale
        nrm = get_accessor_array(j, b, p['attributes']['NORMAL']).astype(np.float32)
        uv = remap_uv(get_accessor_array(j, b, p['attributes']['TEXCOORD_0']).astype(np.float32), mat_uv_rect.get(orig_mi, (0.0, 0.0, 1.0, 1.0)))
        j0 = get_accessor_array(j, b, p['attributes']['JOINTS_0'])
        w0 = get_accessor_array(j, b, p['attributes']['WEIGHTS_0'])
        tris = get_accessor_array(j, b, p['indices']).reshape((-1, 3))

        if sub == 'bodyskin':
            if 700 <= len(tris) <= 1000:
                # Bare feet inside boots/shoes -> 100% hidden!
                continue
            elif len(tris) <= 350:
                # Scalp cap (228 tris) -> opaque solid hair swatch at (0.75, 0.75)!
                cp, cn, _, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, tris)
                uv_hair = np.full((len(cp), 2), 0.75, dtype=np.float32)
                push_body('Hair', cp, cn, uv_hair, cj, cw, ct, 0.85)
            elif 1800 <= len(tris) <= 2600:
                # High-poly hands/fingers (2,302 tris): keep 100% UN-DECIMATED when hands_cell == 0!
                if spec['hands_cell'] <= 0.0:
                    cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, tris)
                    push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                else:
                    dp, dn, du, dj, dw, dt = vertex_cluster_decimate(pos, nrm, uv, j0, w0, tris, spec['hands_cell'] * scale)
                    push_body('Face', dp, dn, du, dj, dw, dt, 0.40)
            else:
                tri_c = pos[tris].mean(axis=1)
                if blender_parts is not None and hero_id == 'sera':
                    # Keep silky-smooth UN-DECIMATED visible skin ONLY where Sera's outfit leaves skin exposed:
                    # 1. Bare legs between boots (0.14m) and cargo shorts (0.76m)
                    # 2. Bare lower forearms between pushed-up cuffs (0.40m) and gloves (0.54m)
                    # 3. Tiny side-hip cutouts (0.91..1.01m, |x|>0.08m) & upper neck top (>1.36m)
                    keep = (tri_c[:, 1] > 1.36 * scale) & (np.abs(tri_c[:, 0]) < 0.08 * scale)
                    keep |= (tri_c[:, 1] > 0.14 * scale) & (tri_c[:, 1] < 0.76 * scale) & (np.abs(tri_c[:, 0]) < 0.24 * scale)
                    keep |= (tri_c[:, 1] > 1.18 * scale) & (np.abs(tri_c[:, 0]) > 0.38 * scale)
                    keep |= (tri_c[:, 1] > 0.90 * scale) & (tri_c[:, 1] < 1.02 * scale) & (np.abs(tri_c[:, 0]) > 0.075 * scale) & (np.abs(tri_c[:, 0]) < 0.17 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, vis_tris)
                        push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                elif blender_parts is not None and hero_id == 'kaelen':
                    # Kaelen is fully clothed except hands (kept un-decimated above) and upper neck beneath jaw (>1.50m)
                    keep = (tri_c[:, 1] > 1.50 * scale) & (np.abs(tri_c[:, 0]) < 0.09 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, vis_tris)
                        push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                elif blender_parts is not None and hero_id == 'lyra':
                    # Lyra exposes ONLY upper neck top (>1.43m) and small wrist gaps (|x| > 0.43m) showing Stage 1 Vein Frost!
                    keep = (tri_c[:, 1] > 1.43 * scale) & (np.abs(tri_c[:, 0]) < 0.08 * scale)
                    keep |= (tri_c[:, 1] > 1.28 * scale) & (np.abs(tri_c[:, 0]) > 0.43 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, vis_tris)
                        push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                elif blender_parts is not None and hero_id == 'dante':
                    # Dante exposes bare neck/upper sternum inside open V-collar (>1.43m) & bare rolled forearms (|x| > 0.40m)!
                    keep = (tri_c[:, 1] > 1.43 * scale) & (np.abs(tri_c[:, 0]) < 0.11 * scale)
                    keep |= (tri_c[:, 1] > 1.38 * scale) & (np.abs(tri_c[:, 0]) > 0.40 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, vis_tris)
                        push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                elif blender_parts is not None and hero_id == 'enemy_choir_stigmatist':
                    # Choir Stigmatist exposes only pale chin/upper neck inside dark hood (>1.34m)
                    keep = (tri_c[:, 1] > 1.34 * scale) & (np.abs(tri_c[:, 0]) < 0.08 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, vis_tris)
                        push_body('Face', cp, cn, cu, cj, cw, ct, 0.40)
                else:
                    keep = (tri_c[:, 1] > 1.38 * scale) & (np.abs(tri_c[:, 0]) < 0.16 * scale)
                    if spec.get('keep_legs_skin'):
                        keep |= (tri_c[:, 1] > 0.05 * scale) & (tri_c[:, 1] < 0.90 * scale) & (np.abs(tri_c[:, 0]) < 0.28 * scale)
                    if spec.get('keep_forearm_skin'):
                        keep |= (tri_c[:, 1] > 1.18 * scale) & (np.abs(tri_c[:, 0]) > 0.16 * scale)
                    if spec.get('vein_frost_wrist'):
                        keep |= (tri_c[:, 1] > 1.25 * scale) & (tri_c[:, 0] < -0.45 * scale)
                    vis_tris = tris[keep]
                    if len(vis_tris) > 0:
                        dp, dn, du, dj, dw, dt = vertex_cluster_decimate(pos, nrm, uv, j0, w0, vis_tris, 0.026 * scale)
                        push_body('Face', dp, dn, du, dj, dw, dt, 0.40)
        elif g_key == 'Hair':
            # HairBack cap on Body mesh (~394 tris)
            if spec.get('drop_hair_strands'):
                continue
            if blender_parts is not None:
                cp, cn, cu, cj, cw, ct = compact_tris(pos, nrm, uv, j0, w0, tris)
                push_body('Hair', cp, cn, cu, cj, cw, ct, 0.85)
            else:
                dp, dn, du, dj, dw, dt = vertex_cluster_decimate(pos, nrm, uv, j0, w0, tris, 0.016 * scale)
                push_body('Hair', dp, dn, du, dj, dw, dt, 0.85)
        else:
            # Drop old CC0 school uniform clothes when Blender custom costume is provided!
            if blender_parts is not None and 'Body_Cloth' in blender_parts:
                continue
            cell = spec['cloth_cell'] * scale if sub in ('tops', 'bottoms') else 0.010 * scale
            dp, dn, du, dj, dw, dt = vertex_cluster_decimate(pos, nrm, uv, j0, w0, tris, cell)
            push_body('Body_Cloth', dp, dn, du, dj, dw, dt, 1.00)

    # Append Blender sculpted costume, boots, weapons, visor/crystal/vials/fracture, & ahoge/braid/ponytail!
    if blender_parts is not None:
        for mk, alpha_o in [('Body_Cloth', 1.00), ('Acc_Metal', 1.00), ('Glass_Visor', 0.00), ('Glass_Vials', 0.00), ('Crystal_Prism', 0.00), ('Crystal_Fracture', 0.00), ('Hair', 0.85)]:
            if mk in blender_parts:
                bp, bn, bu, bj, bw, bt = blender_parts[mk]
                if mk == 'Body_Cloth' and coattail_chain_map is not None:
                    bj, bw = apply_coattail_skin_weights(bp, bu, bj, bw, coattail_chain_map, scale)
                elif mk == 'Body_Cloth' and dress_chain_map is not None:
                    bj, bw = apply_dress_skin_weights(bp, bu, bj, bw, dress_chain_map, bone_joint['hips'], scale)
                elif mk == 'Body_Cloth' and cloak_chain_map is not None:
                    uc_j = bone_joint.get('upperChest', bone_joint['chest'])
                    bj, bw = apply_cloak_skin_weights(bp, bu, bj, bw, cloak_chain_map, uc_j, scale)
                elif choir_chain_map is not None and mk in ('Body_Cloth', 'Acc_Metal'):
                    bj, bw = apply_choir_skin_weights(mk, bp, bu, bj, bw, choir_chain_map, bone_joint['hips'], bone_joint['rightHand'], scale)
                push_body(mk, bp, bn, bu, bj, bw, bt, alpha_o)
    else:
        if props['cloth'] is not None:
            cp, cn, cu, cj, cw, ct = props['cloth']
            push_body('Body_Cloth', cp, cn, cu, cj, cw, ct, 1.00)
        if props['metal'] is not None:
            mp, mn, mu, mj, mw, mt = props['metal']
            push_body('Acc_Metal', mp, mn, mu, mj, mw, mt, 1.00)
        if has_glass:
            gp, gn, gu, gj, gw, gt = props['glass']
            push_body(props['glass_name'], gp, gn, gu, gj, gw, gt, 0.00)

    # Emit ONE merged skinned primitive per material inside Body.baked!
    body_prims_out = []
    body_mat_order = ['Face', 'Hair', 'Body_Cloth', 'Acc_Metal'] + ([props['glass_name']] if has_glass else [])
    for mk in body_mat_order:
        plist = body_buckets.get(mk)
        if not plist:
            continue
        all_p, all_n, all_u, all_j, all_w, all_t = [], [], [], [], [], []
        off = 0
        o_alpha = plist[0][6]
        for p, n, u, j0, w0, t, _ in plist:
            all_p.append(p)
            all_n.append(n)
            all_u.append(u)
            all_j.append(j0)
            all_w.append(w0)
            all_t.append(t + off)
            off += len(p)
        body_prims_out.append(emit_skinned_prim(
            np.vstack(all_p), np.vstack(all_n), np.vstack(all_u),
            np.vstack(all_j), np.vstack(all_w), np.vstack(all_t),
            mk, o_alpha,
        ))

    meshes_out.append({'name': 'Body.baked', 'primitives': body_prims_out})

    # --- MESH 2: Hair001.baked (Clean quad-strip stride decimation + inner-nape teal tinting!) ---
    hair_src = j['meshes'][2]
    if not spec.get('drop_hair_strands'):
        scored = []
        for p in hair_src['primitives']:
            m_nm = j['materials'][p['material']].get('name', '').lower()
            if spec.get('drop_hair02_clips') and 'hair_02' in m_nm:
                continue
            if spec.get('drop_hair03_clips') and 'hair_03' in m_nm:
                continue
            ind = get_accessor_array(j, b, p['indices'])
            used = np.unique(ind)
            pts = get_accessor_array(j, b, p['attributes']['POSITION'])[used]
            # For Lyra's liturgical veil: keep clean front bangs & face-framing cheek locks,
            # pruning Victoria_Rubin's wide side-ponytail (|x|>11.4cm) & stray back locks (z>6.8cm)!
            if spec.get('clip_hair_under_veil'):
                if float(np.abs(pts[:, 0]).max()) > 0.114 or float(pts[:, 2].max()) > 0.068:
                    continue
            span = float(np.linalg.norm(pts.max(axis=0) - pts.min(axis=0)))
            scored.append((span, p))
        scored.sort(key=lambda x: x[0], reverse=True)
        keep_n = max(12, int(len(scored) * spec.get('hair_keep_ratio', 0.8)))
        kept_prims = [p for _, p in scored[:keep_n]]

        m_pos, m_nrm, m_uv, m_j, m_w, m_tris = [], [], [], [], [], []
        v_off = 0
        for p in kept_prims:
            orig_mi = p['material']
            ind = get_accessor_array(j, b, p['indices'])
            dec_tris = decimate_hair_strand(ind, stride=spec['hair_stride'])
            if len(dec_tris) == 0:
                continue
            used, inv = np.unique(dec_tris, return_inverse=True)
            pos = get_accessor_array(j, b, p['attributes']['POSITION'])[used].astype(np.float32) * scale
            nrm = get_accessor_array(j, b, p['attributes']['NORMAL'])[used].astype(np.float32)

            # Keep outer bob strands sleek obsidian-charcoal (inner teal underdye is sculpted inside Blender!)
            uv_rect = mat_uv_rect[orig_mi]

            uv = remap_uv(get_accessor_array(j, b, p['attributes']['TEXCOORD_0'])[used].astype(np.float32), uv_rect)
            j0 = get_accessor_array(j, b, p['attributes']['JOINTS_0'])[used]
            w0 = get_accessor_array(j, b, p['attributes']['WEIGHTS_0'])[used]
            m_pos.append(pos)
            m_nrm.append(nrm)
            m_uv.append(uv)
            m_j.append(j0)
            m_w.append(w0)
            m_tris.append(inv.reshape((-1, 3)).astype(np.uint32) + v_off)
            v_off += len(pos)
        hair_prim = emit_skinned_prim(
            np.vstack(m_pos), np.vstack(m_nrm), np.vstack(m_uv),
            np.vstack(m_j), np.vstack(m_w), np.vstack(m_tris),
            'Hair', 0.85,
        )
        meshes_out.append({'name': 'Hair001.baked', 'primitives': [hair_prim]})
    else:
        # Enemy stigmatist wears hood: keep minimal fringe inside hood (~320 tris) so mesh index 2 remains valid
        p0 = hair_src['primitives'][0]
        ind = decimate_hair_strand(get_accessor_array(j, b, p0['indices']), stride=8)
        used, inv = np.unique(ind, return_inverse=True)
        pos = get_accessor_array(j, b, p0['attributes']['POSITION'])[used].astype(np.float32) * scale
        nrm = get_accessor_array(j, b, p0['attributes']['NORMAL'])[used].astype(np.float32)
        uv = remap_uv(get_accessor_array(j, b, p0['attributes']['TEXCOORD_0'])[used].astype(np.float32), mat_uv_rect[p0['material']])
        j0 = get_accessor_array(j, b, p0['attributes']['JOINTS_0'])[used]
        w0 = get_accessor_array(j, b, p0['attributes']['WEIGHTS_0'])[used]
        meshes_out.append({'name': 'Hair001.baked', 'primitives': [emit_skinned_prim(pos, nrm, uv, j0, w0, inv.reshape((-1, 3)), 'Hair', 0.85)]})

    # 4. Update VRM metadata, materialProperties, and signature expression
    vrm['meta']['title'] = spec['title']
    vrm['meta']['author'] = 'Aizn Zero Team (Base: VRoid Studio CC0)'
    vrm['meta']['licenseName'] = 'CC0'
    vrm['meta']['commercialUssageName'] = 'Allow'
    vrm['meta']['texture'] = 0
    vrm['materialProperties'] = mtoon_props

    if spec.get('signature_expr'):
        expr_name, weights_dict = spec['signature_expr']
        t_names = (
            face_src.get('extras', {}).get('targetNames')
            or (face_src['primitives'][0].get('extras', {}).get('targetNames') if face_src.get('primitives') else [])
            or []
        )
        binds = []
        for tn, wt in weights_dict.items():
            if tn in t_names:
                binds.append({'mesh': 0, 'index': t_names.index(tn), 'weight': wt})
        if binds:
            vrm['blendShapeMaster']['blendShapeGroups'].append({
                'name': expr_name,
                'presetName': 'unknown',
                'binds': binds,
                'materialValues': [],
                'isBinary': False,
            })

    # Clean unused firstPerson meshAnnotations? Keep intact since meshes 0,1,2 indices unchanged!
    out_json = {
        'asset': {'version': '2.0', 'generator': 'AiznZero RouteC VRM Pipeline'},
        'extensionsUsed': ['VRM'],
        'scene': j.get('scene', 0),
        'scenes': j['scenes'],
        'nodes': nodes,
        'skins': skins_out,
        'meshes': meshes_out,
        'materials': materials_out,
        'textures': textures_out,
        'images': images_out,
        'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
        'accessors': bb.accessors,
        'bufferViews': bb.buffer_views,
        'buffers': [{'byteLength': len(bb.buf)}],
        'extensions': {'VRM': vrm},
    }

    out_path = os.path.join(out_dir, f'{hero_id}.vrm')
    write_glb(out_path, out_json, bytes(bb.buf))

    # Count final triangles
    total_tris = 0
    for m in meshes_out:
        for p in m['primitives']:
            total_tris += out_json['accessors'][p['indices']]['count'] // 3
    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(f'[build-hero-vrm] {hero_id}.vrm | tris={total_tris} | mats={len(materials_out)} | size={size_mb:.2f} MB | height={spec["target_height"]:.2f}m')
    return out_path


def main():
    raw_dir = os.path.abspath('assets-raw/models/cc0-bases')
    out_dir = os.path.abspath('assets-raw/models')
    targets = sys.argv[1:] if len(sys.argv) > 1 else list(HERO_SPECS.keys())
    for hid in targets:
        if hid not in HERO_SPECS:
            print(f'Unknown hero id: {hid}')
            sys.exit(1)
        build_hero_vrm(hid, raw_dir, out_dir)


if __name__ == '__main__':
    main()
