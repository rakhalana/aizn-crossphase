import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../data/palette';
import {
  type AnimeOutlineInstance,
  type AnimeToonMaterialInstance,
  createAnimeOutlineMaterialV3,
  createAnimeToonMaterial,
} from '../scene/AnimeToonMaterial';
import {
  type KaelenFaceController,
  createKaelenFaceController,
  createKaelenHeadSkinTexture,
} from './kaelenFaceAtlas';
import type { KaelenExpression } from './protoTypes';

/**
 * Bone indices for Kaelen's contoured rounded-stylized SkinnedMesh skeleton (v2.1: 32 bones).
 * Maintains total hero draw calls strictly <= 10 while upgrading every body region from
 * sharp stacked rectangles into smooth super-elliptical contoured stylized anatomy!
 */
export const KAELEN_BONE_NAMES = [
  'root', // 0
  'pelvis', // 1
  'spine', // 2
  'chest', // 3
  'neck', // 4
  'head', // 5
  'shoulderL', // 6
  'upperArmL', // 7
  'forearmL', // 8
  'handL', // 9
  'shoulderR', // 10
  'upperArmR', // 11
  'forearmR', // 12
  'handR', // 13
  'weaponMount', // 14
  'railSlide', // 15
  'muzzle', // 16
  'coatTailL', // 17
  'coatTailR', // 18
  'coatTailBack', // 19
  'thighL', // 20
  'shinL', // 21
  'footL', // 22
  'thighR', // 23
  'shinR', // 24
  'footR', // 25
  'hairBangL', // 26
  'hairBangR', // 27
  'hairBack', // 28
  'chargeLever', // 29
  'barrelWingUpper', // 30
  'barrelWingLower', // 31
] as const;

export type KaelenBoneName = (typeof KAELEN_BONE_NAMES)[number];

const BONE_INDEX: Record<KaelenBoneName, number> = Object.fromEntries(
  KAELEN_BONE_NAMES.map((n, i) => [n, i]),
) as Record<KaelenBoneName, number>;

type MaterialBucket = 'cloth' | 'metal' | 'hair' | 'skin' | 'emissive';

interface PartBuckets {
  cloth: THREE.BufferGeometry[];
  metal: THREE.BufferGeometry[];
  hair: THREE.BufferGeometry[];
  skin: THREE.BufferGeometry[];
  emissive: THREE.BufferGeometry[];
}

interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  /** Super-ellipse exponent: 2.0 = smooth organic oval, 2.5-2.9 = sleek contoured stylized squircle. */
  p?: number;
  xOff?: number;
  zOff?: number;
}

/**
 * Generates a clean cel-shaded anime hair texture (v = 1 root -> v = 0 tip):
 * smooth silver-blue gradient with clear light/shadow depth and subtle painterly clump shading
 * (zero noisy thin lines and zero harsh horizontal dome band!).
 */
function createKaelenHairStrandTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Cohesive luminous silver-blue cel-shaded gradient (cool slate-blue root -> crisp silver-blue mid/tip)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, '#96ACC6');
  baseGrad.addColorStop(0.24, '#BDCEE2');
  baseGrad.addColorStop(0.56, '#DCE7F3');
  baseGrad.addColorStop(0.86, '#EEF4FA');
  baseGrad.addColorStop(1.0, '#D2DFEE');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle broad cel shadow accents (clean graphic blocks, no busy fine hair lines!)
  ctx.fillStyle = 'rgba(74, 96, 128, 0.14)';
  ctx.fillRect(0, 0, size, size * 0.16);

  // Soft cel highlight sheen band (subtle enough to look lush on curved locks AND smooth on cap!)
  const sheen = ctx.createLinearGradient(0, size * 0.34, 0, size * 0.56);
  sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.28)');
  sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, size * 0.34, size, size * 0.22);

  // Gentle edge volume shading along left/right borders of each sculpted lock
  const leftEdge = ctx.createLinearGradient(0, 0, 56, 0);
  leftEdge.addColorStop(0, 'rgba(68, 88, 118, 0.22)');
  leftEdge.addColorStop(1, 'rgba(68, 88, 118, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 56, size);

  const rightEdge = ctx.createLinearGradient(size, 0, size - 56, 0);
  rightEdge.addColorStop(0, 'rgba(68, 88, 118, 0.22)');
  rightEdge.addColorStop(1, 'rgba(68, 88, 118, 0)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(size - 56, 0, 56, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Multi-Slice Super-Ellipse Contoured Loft Builder (v2.1 core shape language!):
 * Replaces rigid stacked rectangular blocks with smooth, sculpted rounded-stylized forms
 * (natural shoulders, waist curve, calf taper, curved boots, V-jaw head) with zero boxy corners.
 */
function createContouredLoft(
  slices: LoftSlice[],
  radialSegs = 14,
  closeBottom = true,
  closeTop = true,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringVerts = radialSegs + 1;

  const yMin = slices[0].y;
  const yMax = slices[slices.length - 1].y;
  const ySpan = Math.max(0.0001, yMax - yMin);

  for (let s = 0; s < slices.length; s += 1) {
    const sl = slices[s];
    const exp = 2 / (sl.p ?? 2.45);
    const xOff = sl.xOff ?? 0;
    const zOff = sl.zOff ?? 0;
    const vCoord = (sl.y - yMin) / ySpan;

    for (let r = 0; r <= radialSegs; r += 1) {
      const uCoord = r / radialSegs;
      const theta = uCoord * Math.PI * 2;
      const c = Math.cos(theta);
      const sn = Math.sin(theta);
      const sx = Math.sign(c) * Math.pow(Math.abs(c), exp);
      const sz = Math.sign(sn) * Math.pow(Math.abs(sn), exp);
      positions.push(xOff + sx * sl.rx, sl.y, zOff + sz * sl.rz);
      uvs.push(uCoord, vCoord);
    }
  }

  for (let s = 0; s < slices.length - 1; s += 1) {
    const r0 = s * ringVerts;
    const r1 = (s + 1) * ringVerts;
    for (let r = 0; r < radialSegs; r += 1) {
      const a = r0 + r;
      const b = r0 + r + 1;
      const c = r1 + r + 1;
      const d = r1 + r;
      // Outward CCW winding around +Y (theta from +X toward +Z -> CW from +Y, so a->c->b is outward)
      indices.push(a, c, b, a, d, c);
    }
  }

  if (closeBottom) {
    const sl = slices[0];
    const centerIdx = positions.length / 3;
    positions.push(sl.xOff ?? 0, sl.y - 0.002, sl.zOff ?? 0);
    uvs.push(0.5, 0);
    for (let r = 0; r < radialSegs; r += 1) {
      indices.push(centerIdx, r, r + 1);
    }
  }

  if (closeTop) {
    const sl = slices[slices.length - 1];
    const centerIdx = positions.length / 3;
    const topRing = (slices.length - 1) * ringVerts;
    positions.push(sl.xOff ?? 0, sl.y + 0.002, sl.zOff ?? 0);
    uvs.push(0.5, 1);
    for (let r = 0; r < radialSegs; r += 1) {
      indices.push(centerIdx, topRing + r + 1, topRing + r);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Low-Poly Blocky-Harmonized Head (v2.2 Pass 2):
 * - Shortens nose-to-chin distance cleanly by ~14% (chin raised to y = 0.040!)
 * - Crisp subtly flattened chiseled chin tip (rx = 0.036, p = 2.65, never pointy, never boxy brick!)
 * - Distinct angular jaw corner (gonion) at y = 0.082 directly below ear level!
 * - Clean front facial contour matched to the curved 4-layer UV face plane!
 */
function createSculptedStylizedHead(): THREE.BufferGeometry {
  const geo = createContouredLoft(
    [
      { y: 0.04, rx: 0.036, rz: 0.044, p: 2.65, zOff: 0.018 }, // subtly flat chiseled chin tip (shortened!)
      { y: 0.058, rx: 0.06, rz: 0.066, p: 2.6, zOff: 0.013 }, // angled lower jawline
      { y: 0.082, rx: 0.084, rz: 0.084, p: 2.8, zOff: 0.004 }, // distinct jaw corner (gonion) directly below ear!
      { y: 0.122, rx: 0.093, rz: 0.094, p: 2.55, zOff: 0.002 }, // chiseled cheeks
      { y: 0.168, rx: 0.096, rz: 0.096, p: 2.55, zOff: 0.0 }, // temples / brow ridge
      { y: 0.212, rx: 0.09, rz: 0.092, p: 2.38, zOff: -0.004 }, // upper forehead
      { y: 0.238, rx: 0.064, rz: 0.068, p: 2.15, zOff: -0.008 }, // cranium crown
    ],
    16,
    true,
    true,
  );

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Gently refine front plane curvature so curved face atlas hugs head seamlessly from front AND 3/4!
    if (z > 0.046 && y > 0.048 && y < 0.212) {
      const centerWeight = Math.max(0, 1 - Math.abs(x) / 0.094);
      const targetZ = 0.096 - Math.pow(Math.abs(x) / 0.1, 2.1) * 0.0135;
      z = THREE.MathUtils.lerp(z, Math.min(z, targetZ), centerWeight * 0.65);
      pos.setZ(i, z);
    }
    if (z >= 0) {
      const fu = THREE.MathUtils.clamp((x + 0.098) / 0.196, 0.04, 0.96);
      const fv = THREE.MathUtils.clamp((y - 0.04) / 0.198, 0.04, 0.96);
      uv.setXY(i, fu, fv);
    } else {
      uv.setXY(i, 0.14, 0.84);
    }
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Simple low-poly stylized ear anchored seamlessly into head side (inner root flared cleanly inside skull). */
function createStylizedEar(): THREE.BufferGeometry {
  const geo = createContouredLoft(
    [
      { y: -0.025, rx: 0.014, rz: 0.015, p: 2.25, zOff: 0.005 }, // lower earlobe
      { y: -0.005, rx: 0.02, rz: 0.022, p: 2.35, zOff: 0.002 }, // mid helix joined solidly to cheek
      { y: 0.015, rx: 0.021, rz: 0.026, p: 2.45, zOff: -0.001 }, // upper ear curve
      { y: 0.028, rx: 0.015, rz: 0.018, p: 2.25, zOff: -0.003 }, // top crest
    ],
    10,
    true,
    true,
  );
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, 0.12, 0.86);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Curved Draped Trench Coat Cloth Panel (replaces flat rigid rectangular coat planks!).
 * Wraps softly along an arc around the hip at the top and flares smoothly outward downward.
 */
function createCurvedCoatPanel(
  arcStartRad: number,
  arcEndRad: number,
  topRadiusX: number,
  topRadiusZ: number,
  botRadiusX: number,
  botRadiusZ: number,
  height: number,
  thickness = 0.022,
  arcSegs = 8,
  heightSegs = 5,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rows = heightSegs + 1;
  const cols = arcSegs + 1;
  const layerSize = rows * cols;

  // Build outer shell (layer 0) and inner shell (layer 1)
  for (const isInner of [false, true]) {
    const thickSign = isInner ? -0.5 : 0.5;
    for (let r = 0; r <= heightSegs; r += 1) {
      const v = r / heightSegs; // 0 = top waist, 1 = bottom hem
      const y = -v * height;
      // Graceful cloth flare curve (more bell-flare toward hem!)
      const flare = Math.pow(v, 1.35);
      const rx = THREE.MathUtils.lerp(topRadiusX, botRadiusX, flare);
      const rz = THREE.MathUtils.lerp(topRadiusZ, botRadiusZ, flare);
      // Subtle organic cloth ripple along bottom edge
      const hemWave = Math.sin(v * Math.PI) * 0.008;

      for (let c = 0; c <= arcSegs; c += 1) {
        const u = c / arcSegs;
        const a = THREE.MathUtils.lerp(arcStartRad, arcEndRad, u);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const ripple = Math.sin(u * Math.PI * 2) * hemWave;
        const px = ca * (rx + ripple + thickness * thickSign);
        const pz = sa * (rz + ripple + thickness * thickSign);
        positions.push(px, y, pz);
        uvs.push(u, 1 - v);
      }
    }
  }

  // Outer surface triangles (a->b is +tangent, a->d is -Y -> (+tangent) x (-Y) = outward!)
  for (let r = 0; r < heightSegs; r += 1) {
    for (let c = 0; c < arcSegs; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }
  // Inner surface triangles (reversed winding facing inward toward body)
  for (let r = 0; r < heightSegs; r += 1) {
    for (let c = 0; c < arcSegs; c += 1) {
      const a = layerSize + r * cols + c;
      const b = a + 1;
      const d = layerSize + (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  // Stitch bottom hem & vertical front/back edges cleanly so cloth has solid tailored thickness!
  for (let c = 0; c < arcSegs; c += 1) {
    // Bottom hem (outward normal -Y)
    const o0 = heightSegs * cols + c;
    const o1 = o0 + 1;
    const i0 = layerSize + o0;
    const i1 = layerSize + o1;
    indices.push(o0, o1, i0, o1, i1, i0);
    // Top rim (outward normal +Y)
    const t0 = c;
    const t1 = c + 1;
    const ti0 = layerSize + t0;
    const ti1 = layerSize + t1;
    indices.push(t0, ti0, t1, t1, ti0, ti1);
  }
  for (let r = 0; r < heightSegs; r += 1) {
    // Start vertical edge (c = 0, outward normal -tangent)
    const o0 = r * cols;
    const o1 = (r + 1) * cols;
    const i0 = layerSize + o0;
    const i1 = layerSize + o1;
    indices.push(o0, o1, i0, o1, i1, i0);
    // End vertical edge (c = arcSegs, outward normal +tangent)
    const ro0 = r * cols + arcSegs;
    const ro1 = (r + 1) * cols + arcSegs;
    const ri0 = layerSize + ro0;
    const ri1 = layerSize + ro1;
    indices.push(ro0, ri0, ro1, ro1, ri0, ri1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Rounded Tactical Combat Boot (replaces flat trapezoidal shoe bricks!).
 * Built along ankle-to-toe with contoured instep slope, rounded toebox dome, and grounded lug sole.
 */
function createSculptedCombatBoot(): THREE.BufferGeometry {
  const boot = createContouredLoft(
    [
      { y: -0.096, rx: 0.064, rz: 0.126, p: 2.35, zOff: 0.044 }, // grounded sole base
      { y: -0.072, rx: 0.065, rz: 0.124, p: 2.3, zOff: 0.042 }, // sole welt
      { y: -0.042, rx: 0.06, rz: 0.11, p: 2.15, zOff: 0.032 }, // rounded toebox / forefoot
      { y: -0.012, rx: 0.056, rz: 0.084, p: 2.15, zOff: 0.014 }, // sloped instep arch
      { y: 0.016, rx: 0.058, rz: 0.068, p: 2.2, zOff: 0.0 }, // ankle socket
    ],
    14,
    true,
    true,
  );
  return boot;
}

/**
 * Creates a chamfered/tapered hardware box (used cleanly for mechanical railgun & buckles!).
 */
function createTaperedBevelBox(
  w: number,
  h: number,
  d: number,
  bevel = 0.016,
  topScaleX = 1,
  topScaleZ = 1,
  botScaleX = 1,
  botScaleZ = 1,
  segments = 2,
): THREE.BufferGeometry {
  const safeBevel = Math.min(bevel, Math.min(w, h, d) * 0.34);
  const geo = new RoundedBoxGeometry(w, h, d, segments, safeBevel);
  if (
    topScaleX !== 1 ||
    topScaleZ !== 1 ||
    botScaleX !== 1 ||
    botScaleZ !== 1
  ) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp((y + h * 0.5) / Math.max(0.0001, h), 0, 1);
      const sx = THREE.MathUtils.lerp(botScaleX, topScaleX, t);
      const sz = THREE.MathUtils.lerp(botScaleZ, topScaleZ, t);
      pos.setX(i, pos.getX(i) * sx);
      pos.setZ(i, pos.getZ(i) * sz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Sculpted Curved Tapered Anime Hair Lock Builder (Cubic Bezier + Crescent-Diamond Profile).
 */
function createCurvedHairLock(
  points: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ],
  maxWidth: number,
  maxThick: number,
  outwardHint: [number, number, number],
  steps = 8,
  rollRad = 0,
): THREE.BufferGeometry {
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(...points[0]),
    new THREE.Vector3(...points[1]),
    new THREE.Vector3(...points[2]),
    new THREE.Vector3(...points[3]),
  );

  const profile: Array<[number, number, number]> = [
    [0.0, 0.56, 0.5],
    [0.52, 0.34, 0.76],
    [1.0, -0.08, 1.0],
    [0.0, -0.44, 0.5],
    [-1.0, -0.08, 0.0],
    [-0.52, 0.34, 0.24],
  ];
  const ringPts = profile.length;
  const outRef = new THREE.Vector3(...outwardHint).normalize();
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();

    const side = new THREE.Vector3().crossVectors(outRef, tangent);
    if (side.lengthSq() < 0.0001) {
      side.set(1, 0, 0).cross(tangent);
    }
    side.normalize();
    const out = new THREE.Vector3().crossVectors(tangent, side).normalize();

    const rSide = side.clone().multiplyScalar(cosR).addScaledVector(out, sinR);
    const rOut = out.clone().multiplyScalar(cosR).addScaledVector(side, -sinR);

    const widthFactor =
      t < 0.22
        ? THREE.MathUtils.lerp(0.76, 1.0, t / 0.22)
        : Math.pow(Math.max(0.015, 1 - (t - 0.22) / 0.78), 0.72);
    const thickFactor =
      t < 0.18
        ? THREE.MathUtils.lerp(0.78, 1.0, t / 0.18)
        : Math.pow(Math.max(0.015, 1 - (t - 0.18) / 0.82), 0.86);

    const w = maxWidth * 0.5 * widthFactor;
    const d = maxThick * 0.5 * thickFactor;
    const vCoord = 1 - t;

    for (let j = 0; j < ringPts; j += 1) {
      const [px, py, uCoord] = profile[j];
      const vx = p.x + rSide.x * (px * w) + rOut.x * (py * d);
      const vy = p.y + rSide.y * (px * w) + rOut.y * (py * d);
      const vz = p.z + rSide.z * (px * w) + rOut.z * (py * d);
      positions.push(vx, vy, vz);
      uvs.push(uCoord, vCoord);
    }
  }

  for (let i = 0; i < steps; i += 1) {
    const r0 = i * ringPts;
    const r1 = (i + 1) * ringPts;
    for (let j = 0; j < ringPts; j += 1) {
      const jNext = (j + 1) % ringPts;
      const a = r0 + j;
      const b = r0 + jNext;
      const c = r1 + jNext;
      const d = r1 + j;
      indices.push(a, d, b, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Unified Seamless Full-Coverage Hair Base Cap (v2.2 Pass 2):
 * Single continuous sculpted shell (ZERO helmet shelf seam!) that covers the upper forehead above brows,
 * curves cleanly OVER & BEHIND the ears (leaving both stylized ears and jaw corners clearly visible!),
 * and tapers smoothly down the rear skull to the nape well above the coat collar!
 */
function createSeamlessHairBaseCap(): THREE.BufferGeometry {
  const radialSegs = 24;
  const ringSegs = 9;
  const ringVerts = radialSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= ringSegs; r += 1) {
    const v = r / ringSegs; // 0 = lower hairline edge, 1 = top crown apex
    for (let c = 0; c <= radialSegs; c += 1) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2; // 0 = +X (left), PI/2 = +Z (front), PI = -X (right), -PI/2 = -Z (back)
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Compute tailored organic hairline bottom Y around the head circumference:
      // - Front forehead (sinT > 0.35): tucked HIGH (y ~ 0.198) cleanly BEHIND bang roots -> ZERO helmet rim!
      // - Directly above ear top (|cosT| > 0.75, sinT ~ -0.15..+0.25): hugs ear top cleanly (y = 0.136) -> ZERO skin gap!
      // - Behind ears & back of skull (sinT < -0.20): sweeps smoothly down to nape (y = 0.078)
      const frontMask = Math.max(0, sinT);
      const backMask = Math.max(0, -sinT);
      const earHug = Math.exp(-Math.pow((sinT + 0.02) / 0.36, 2)) * Math.pow(Math.abs(cosT), 2.0);
      const bottomY =
        0.144 +
        Math.pow(frontMask, 0.72) * 0.072 -
        Math.pow(backMask, 1.1) * 0.066 -
        earHug * 0.012;

      const topY = 0.258;
      // Nonlinear dome elevation curve for full natural anime hair volume
      const y = THREE.MathUtils.lerp(bottomY, topY, Math.pow(v, 0.84));

      // Radius profile: snug at nape/forehead hairline, full lush volume over temples & crown, rounded apex
      const domeProfile = Math.sin(THREE.MathUtils.lerp(0.28, Math.PI * 0.5, v));
      const apexClose = Math.pow(Math.max(0.001, 1 - Math.pow(v, 3.6)), 0.52);
      const baseRx = (0.098 + domeProfile * 0.012) * apexClose;
      const baseRz = (0.099 + domeProfile * 0.012) * apexClose;

      // Slight squircle fullness harmonizing with blocky style
      const p = 2.35;
      const exp = 2 / p;
      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

      let px = sx * baseRx;
      let pz = -0.008 + sz * baseRz;
      // Tuck front forehead hairline cleanly BEHIND the bang roots so ZERO swim-cap band peeks between clumps!
      if (sinT > 0.28 && v < 0.52) {
        const t = 1 - v / 0.52;
        const frontW = THREE.MathUtils.clamp((sinT - 0.28) / 0.72, 0, 1);
        pz = THREE.MathUtils.lerp(pz, Math.min(pz, 0.074), t * frontW * 0.88);
      }
      // Taper lower back nape inward cleanly toward rear neck
      if (sinT < -0.2 && v < 0.35) {
        const t = 1 - v / 0.35;
        px *= 1 - t * 0.14;
        pz += t * 0.012;
      }

      positions.push(px, y, pz);
      // Map UVs so cap uses the soft mid-range silver-blue of the texture (uniform with clumps!)
      uvs.push(0.5, THREE.MathUtils.lerp(0.32, 0.82, v));
    }
  }

  for (let r = 0; r < ringSegs; r += 1) {
    const row0 = r * ringVerts;
    const row1 = (r + 1) * ringVerts;
    for (let c = 0; c < radialSegs; c += 1) {
      const a = row0 + c;
      const b = row0 + c + 1;
      const cc = row1 + c + 1;
      const d = row1 + c;
      indices.push(a, cc, b, a, d, cc);
    }
  }

  // Close tiny top crown vertex
  const centerIdx = positions.length / 3;
  positions.push(0, 0.262, -0.008);
  uvs.push(0.5, 0.78);
  const topRow = ringSegs * ringVerts;
  for (let c = 0; c < radialSegs; c += 1) {
    indices.push(centerIdx, topRow + c + 1, topRow + c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Computes welded smooth normals (_smooth_normal) so inverted-hull clip-space outlines stay seamless.
 */
function attachWeldedSmoothNormals(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const map = new Map<string, [number, number, number]>();

  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 500)}_${Math.round(pos.getY(i) * 500)}_${Math.round(pos.getZ(i) * 500)}`;
    const acc = map.get(key);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    if (acc) {
      acc[0] += nx;
      acc[1] += ny;
      acc[2] += nz;
    } else {
      map.set(key, [nx, ny, nz]);
    }
  }

  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const key = `${Math.round(pos.getX(i) * 500)}_${Math.round(pos.getY(i) * 500)}_${Math.round(pos.getZ(i) * 500)}`;
    const acc = map.get(key)!;
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    smooth[i * 3] = acc[0] / len;
    smooth[i * 3 + 1] = acc[1] / len;
    smooth[i * 3 + 2] = acc[2] / len;
  }
  geo.setAttribute('_smooth_normal', new THREE.BufferAttribute(smooth, 3));
}

function finalizePartGeometry(
  raw: THREE.BufferGeometry,
  boneWorldMatrix: THREE.Matrix4,
  boneIndex: number,
  colorHex: string,
  localPos: [number, number, number],
  localRot: [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();

  const localMat = new THREE.Matrix4().compose(
    new THREE.Vector3(...localPos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...localRot)),
    new THREE.Vector3(1, 1, 1),
  );
  const worldMat = new THREE.Matrix4().multiplyMatrices(boneWorldMatrix, localMat);
  g.applyMatrix4(worldMat);

  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  const count = g.attributes.position.count;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(count * 3);
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    skinIndices[i * 4] = boneIndex;
    skinWeights[i * 4] = 1;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return g;
}

export interface BlockyKaelenRig {
  root: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: Record<KaelenBoneName, THREE.Bone>;
  face: KaelenFaceController;
  drawCallCount: number;
  setExpression: (expr: KaelenExpression) => void;
  setChargeLevel: (level: number) => void;
  setHitFlash: (amount: number) => void;
  setOutlinesEnabled: (enabled: boolean) => void;
  setOutlineScale: (scale: number) => void;
  setIconFaceMode: (enabled: boolean) => void;
  setStudioRimMode: (mode: 'default' | 'hero_teal' | 'icon_soft') => void;
  /** Grounds Kaelen's lowest boot-sole corner strictly onto floorY (eliminates floor sinking on all clips!). */
  groundFeetToFloor: (floorY?: number) => number;
  getHeadWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getMuzzleWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getLeverWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getCenterWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  updateLookAndToon: (dt: number, elapsed: number, lookTargetWorld: THREE.Vector3 | null, allowAutoBlink?: boolean) => void;
  dispose: () => void;
}

/** Local boot-sole sample corners in footL / footR bone space (lug sole bottom y = -0.100). */
export const BOOT_SOLE_SAMPLE_POINTS: readonly [number, number, number][] = [
  [0, -0.1, -0.086], // heel
  [0, -0.1, 0.176], // toe tip
  [0.066, -0.1, 0.044], // outer edge
  [-0.066, -0.1, 0.044], // inner edge
] as const;

/**
 * Pure bone hierarchy builder (zero DOM dependency — shared by runtime rig AND unit tests!).
 */
export function buildKaelenBoneHierarchy(): {
  boneArray: THREE.Bone[];
  bones: Record<KaelenBoneName, THREE.Bone>;
} {
  const boneArray: THREE.Bone[] = KAELEN_BONE_NAMES.map((name) => {
    const b = new THREE.Bone();
    b.name = name;
    return b;
  });
  const bones = Object.fromEntries(
    KAELEN_BONE_NAMES.map((n, i) => [n, boneArray[i]]),
  ) as Record<KaelenBoneName, THREE.Bone>;

  bones.root.position.set(0, 0, 0);

  bones.pelvis.position.set(0, 0.96, 0);
  bones.root.add(bones.pelvis);

  bones.spine.position.set(0, 0.1, 0);
  bones.pelvis.add(bones.spine);

  bones.chest.position.set(0, 0.19, 0);
  bones.spine.add(bones.chest);

  // Shorter, thicker sturdy athletic neck & properly seated v2.2 head!
  bones.neck.position.set(0, 0.244, 0);
  bones.chest.add(bones.neck);

  bones.head.position.set(0, 0.022, 0);
  bones.neck.add(bones.head);

  // Secondary flowing hair bones calibrated to v2.2 low-poly head
  bones.hairBangL.position.set(0.036, 0.226, 0.072);
  bones.head.add(bones.hairBangL);
  bones.hairBangR.position.set(-0.036, 0.226, 0.072);
  bones.head.add(bones.hairBangR);
  bones.hairBack.position.set(0, 0.155, -0.086);
  bones.head.add(bones.hairBack);

  // Arms: local +X is LEFT side, local -X is RIGHT side (+Z forward)
  bones.shoulderL.position.set(0.205, 0.188, 0);
  bones.chest.add(bones.shoulderL);
  bones.upperArmL.position.set(0.048, -0.02, 0);
  bones.shoulderL.add(bones.upperArmL);
  bones.forearmL.position.set(0, -0.29, 0);
  bones.upperArmL.add(bones.forearmL);
  bones.handL.position.set(0, -0.27, 0);
  bones.forearmL.add(bones.handL);

  bones.shoulderR.position.set(-0.205, 0.188, 0);
  bones.chest.add(bones.shoulderR);
  bones.upperArmR.position.set(-0.048, -0.02, 0);
  bones.shoulderR.add(bones.upperArmR);
  bones.forearmR.position.set(0, -0.29, 0);
  bones.upperArmR.add(bones.forearmR);
  bones.handR.position.set(0, -0.27, 0);
  bones.forearmR.add(bones.handR);

  // Weapon mounted cleanly in right hand grip, aligned along local +Z
  bones.weaponMount.position.set(0, -0.05, 0.05);
  bones.handR.add(bones.weaponMount);

  bones.railSlide.position.set(0, 0.02, 0.28);
  bones.weaponMount.add(bones.railSlide);

  bones.muzzle.position.set(0, 0.025, 1.24);
  bones.weaponMount.add(bones.muzzle);

  bones.chargeLever.position.set(0.068, 0.068, 0.24);
  bones.weaponMount.add(bones.chargeLever);

  bones.barrelWingUpper.position.set(0, 0.088, 0.56);
  bones.weaponMount.add(bones.barrelWingUpper);
  bones.barrelWingLower.position.set(0, -0.036, 0.56);
  bones.weaponMount.add(bones.barrelWingLower);

  // Articulated curved trench coat tails
  bones.coatTailL.position.set(0.0, 0.03, 0.0);
  bones.pelvis.add(bones.coatTailL);
  bones.coatTailR.position.set(0.0, 0.03, 0.0);
  bones.pelvis.add(bones.coatTailR);
  bones.coatTailBack.position.set(0.0, 0.03, 0.0);
  bones.pelvis.add(bones.coatTailBack);

  // Long athletic legs (feet strictly grounded at y = 0.000 in bind pose)
  bones.thighL.position.set(0.104, -0.02, 0);
  bones.pelvis.add(bones.thighL);
  bones.shinL.position.set(0, -0.43, 0);
  bones.thighL.add(bones.shinL);
  bones.footL.position.set(0, -0.41, 0.015);
  bones.shinL.add(bones.footL);

  bones.thighR.position.set(-0.104, -0.02, 0);
  bones.pelvis.add(bones.thighR);
  bones.shinR.position.set(0, -0.43, 0);
  bones.thighR.add(bones.shinR);
  bones.footR.position.set(0, -0.41, 0.015);
  bones.shinR.add(bones.footR);

  return { boneArray, bones };
}

const _tmpSoleCorner = new THREE.Vector3();

/** Evaluates lowest boot-sole corner Y across both feet in world space. */
export function computeMinFootSoleY(footL: THREE.Bone, footR: THREE.Bone): {
  minY: number;
  leftMinY: number;
  rightMinY: number;
} {
  let leftMinY = Infinity;
  let rightMinY = Infinity;
  for (const [x, y, z] of BOOT_SOLE_SAMPLE_POINTS) {
    _tmpSoleCorner.set(x, y, z).applyMatrix4(footL.matrixWorld);
    if (_tmpSoleCorner.y < leftMinY) leftMinY = _tmpSoleCorner.y;
    _tmpSoleCorner.set(x, y, z).applyMatrix4(footR.matrixWorld);
    if (_tmpSoleCorner.y < rightMinY) rightMinY = _tmpSoleCorner.y;
  }
  return { minY: Math.min(leftMinY, rightMinY), leftMinY, rightMinY };
}

/** Shifts rig root Y so the lowest boot-sole corner rests flush on floorY (zero floor sinking!). */
export function groundRigFeetToFloor(
  root: THREE.Object3D,
  footL: THREE.Bone,
  footR: THREE.Bone,
  floorY = 0,
): number {
  root.position.y = floorY;
  root.updateMatrixWorld(true);
  const { minY } = computeMinFootSoleY(footL, footR);
  const correction = floorY - minY;
  root.position.y = floorY + correction;
  root.updateMatrixWorld(true);
  return correction;
}

/**
 * Builds Contoured Rounded-Stylized Kaelen Vance v2.2 (~1.80m heroic proportion):
 * - Low-poly blocky-harmonized head (shortened chin, subtly flat chin tip, jaw corner, simple ears, thicker neck)
 * - Full-cap cel-shaded hair with big/med/small clumps strictly clearing eyebrows + ahoge
 * - Enlarged (+18%) 8-expression anime face atlas + grounded 32-bone rig (strictly 10 draw calls!)
 */
export function buildBlockyKaelenRig(enableOutlines = true): BlockyKaelenRig {
  const root = new THREE.Group();
  root.name = 'kaelen_blocky_root';

  const { boneArray, bones } = buildKaelenBoneHierarchy();
  root.add(bones.root);
  root.updateMatrixWorld(true);

  const buckets: PartBuckets = {
    cloth: [],
    metal: [],
    hair: [],
    skin: [],
    emissive: [],
  };

  const addPart = (
    bucket: MaterialBucket,
    boneName: KaelenBoneName,
    geo: THREE.BufferGeometry,
    colorHex: string,
    localPos: [number, number, number],
    localRot: [number, number, number] = [0, 0, 0],
  ) => {
    const b = bones[boneName];
    buckets[bucket].push(
      finalizePartGeometry(geo, b.matrixWorld, BONE_INDEX[boneName], colorHex, localPos, localRot),
    );
  };

  const COAT_NAVY = '#2A4264';
  const COAT_DARK = '#1E314C';
  const VEST_PORCELAIN = '#E6E4DC';
  const TROUSER_SLATE = '#222833';
  const LEATHER_STRAP = '#3B302C';
  const GRAPHITE_ARMOR = '#2B323D';
  const GUNMETAL = '#3A434F';
  const STEEL_BRIGHT = '#8B96A2';
  const BRONZE_BUCKLE = '#C29A52';
  const HAIR_TINT_BRIGHT = '#FFFFFF';
  const HAIR_TINT_MID = '#EEF4FA';
  const HAIR_TINT_SHADOW = '#DAE6F2';
  const AXIOM_TEAL_ACCENT = PALETTE.axiom.tealLight;

  // --- CONTOURED PELVIS, WAIST BELT & ROUNDED UTILITY POUCHES ---
  addPart(
    'cloth',
    'pelvis',
    createContouredLoft(
      [
        { y: -0.075, rx: 0.162, rz: 0.106, p: 2.3 },
        { y: 0.0, rx: 0.16, rz: 0.104, p: 2.35 },
        { y: 0.072, rx: 0.15, rz: 0.098, p: 2.35 },
      ],
      14,
    ),
    TROUSER_SLATE,
    [0, 0, 0],
  );
  // Smooth wrapped leather belt & bronze buckle
  addPart(
    'cloth',
    'pelvis',
    createContouredLoft(
      [
        { y: 0.014, rx: 0.168, rz: 0.112, p: 2.35 },
        { y: 0.068, rx: 0.165, rz: 0.11, p: 2.35 },
      ],
      16,
    ),
    LEATHER_STRAP,
    [0, 0, 0],
  );
  addPart('metal', 'pelvis', createTaperedBevelBox(0.072, 0.052, 0.032, 0.009), BRONZE_BUCKLE, [0, 0.041, 0.112]);
  addPart('cloth', 'pelvis', createTaperedBevelBox(0.056, 0.102, 0.1, 0.018), LEATHER_STRAP, [0.175, 0.0, 0.016]);
  addPart('cloth', 'pelvis', createTaperedBevelBox(0.056, 0.088, 0.092, 0.018), GRAPHITE_ARMOR, [-0.175, 0.0, -0.018]);

  // --- UNIFIED CONTOURED SPINE & CHEST (ZERO harsh horizontal belly seam!) ---
  // Inner tapered porcelain vest flowing smoothly from belt into chest
  addPart(
    'cloth',
    'spine',
    createContouredLoft(
      [
        { y: -0.078, rx: 0.146, rz: 0.098, p: 2.35 },
        { y: 0.02, rx: 0.148, rz: 0.102, p: 2.35 },
        { y: 0.11, rx: 0.158, rz: 0.107, p: 2.4 },
        { y: 0.195, rx: 0.168, rz: 0.111, p: 2.4 },
      ],
      16,
    ),
    VEST_PORCELAIN,
    [0, 0, 0.002],
  );
  // Curved outer coat wrap covering waist sides & back (-Z) while keeping front (+Z) porcelain vest open
  addPart(
    'cloth',
    'spine',
    createCurvedCoatPanel(
      -Math.PI * 1.24,
      Math.PI * 0.24,
      0.166,
      0.114,
      0.168,
      0.114,
      0.275,
      0.024,
      12,
      3,
    ),
    COAT_NAVY,
    [0, 0.195, -0.004],
  );

  // Upper contoured chest porcelain vest + athletic V-taper
  addPart(
    'cloth',
    'chest',
    createContouredLoft(
      [
        { y: -0.018, rx: 0.166, rz: 0.11, p: 2.4 },
        { y: 0.095, rx: 0.188, rz: 0.116, p: 2.45 },
        { y: 0.195, rx: 0.196, rz: 0.112, p: 2.45 },
        { y: 0.236, rx: 0.152, rz: 0.094, p: 2.25 },
      ],
      16,
    ),
    VEST_PORCELAIN,
    [0, 0, 0.004],
  );
  // Snug contoured dark turtleneck hugging the thicker sturdy neck cleanly
  addPart(
    'cloth',
    'chest',
    createContouredLoft(
      [
        { y: 0.205, rx: 0.108, rz: 0.092, p: 2.15 },
        { y: 0.252, rx: 0.079, rz: 0.074, p: 2.1 },
        { y: 0.272, rx: 0.072, rz: 0.068, p: 2.1 },
      ],
      14,
    ),
    TROUSER_SLATE,
    [0, 0, 0.0],
  );
  // Contoured outer trench coat jacket wrap across shoulders & back (-Z), open across front chest (+Z)
  addPart(
    'cloth',
    'chest',
    createCurvedCoatPanel(
      -Math.PI * 1.29,
      Math.PI * 0.29,
      0.192,
      0.122,
      0.168,
      0.114,
      0.252,
      0.026,
      14,
      3,
    ),
    COAT_NAVY,
    [0, 0.232, -0.004],
  );
  // Smooth tailored folded coat lapels seated flush along chest jacket opening!
  for (const side of [1, -1] as const) {
    addPart(
      'cloth',
      'chest',
      createContouredLoft(
        [
          { y: 0.035, rx: 0.022, rz: 0.011, p: 2.3 },
          { y: 0.135, rx: 0.032, rz: 0.014, p: 2.3 },
          { y: 0.215, rx: 0.026, rz: 0.013, p: 2.2 },
        ],
        10,
      ),
      COAT_DARK,
      [side * 0.108, 0.01, 0.1],
      [0.03, side * 0.42, side * -0.18],
    );
  }
  // Curved flared tactical standing coat collar wrapping behind neck (-Z) & open at front throat (+Z)
  addPart(
    'cloth',
    'chest',
    createCurvedCoatPanel(
      -Math.PI * 1.15,
      Math.PI * 0.15,
      0.126,
      0.102,
      0.102,
      0.088,
      0.098,
      0.02,
      12,
      3,
    ),
    COAT_DARK,
    [0, 0.312, -0.014],
  );
  // Contoured diagonal leather rifle sling harness across chest
  addPart('cloth', 'chest', createTaperedBevelBox(0.046, 0.34, 0.238, 0.016), LEATHER_STRAP, [0.0, 0.11, 0.005], [0, 0, 0.54]);
  addPart('metal', 'chest', createTaperedBevelBox(0.056, 0.042, 0.028, 0.008), STEEL_BRIGHT, [-0.048, 0.148, 0.124], [0, 0, 0.54]);

  // --- CURVED DRAPED TRENCH COAT TAILS (organic flowing flared cloth — ZERO flat planks!) ---
  // Note: in local space of pelvis (+X left, -X right, +Z front, -Z back):
  // cos(a) = X, sin(a) = Z -> front is +PI/2, left is 0, back is -PI/2, right is PI!
  addPart(
    'cloth',
    'coatTailL',
    createCurvedCoatPanel(-Math.PI * 0.22, Math.PI * 0.34, 0.172, 0.12, 0.242, 0.195, 0.62, 0.022, 8, 5),
    COAT_NAVY,
    [0, 0, 0],
  );
  addPart(
    'cloth',
    'coatTailR',
    createCurvedCoatPanel(Math.PI * 0.66, Math.PI * 1.22, 0.172, 0.12, 0.242, 0.195, 0.62, 0.022, 8, 5),
    COAT_NAVY,
    [0, 0, 0],
  );
  addPart(
    'cloth',
    'coatTailBack',
    createCurvedCoatPanel(-Math.PI * 0.82, -Math.PI * 0.18, 0.174, 0.122, 0.255, 0.225, 0.66, 0.022, 10, 5),
    COAT_DARK,
    [0, 0, 0],
  );

  // --- THICKER STURDY NECK, LOW-POLY HEAD (FLAT CHIN + JAW CORNER) & CLEAR SIMPLE EARS ---
  const neckGeo = createContouredLoft(
    [
      { y: -0.014, rx: 0.062, rz: 0.06, p: 2.15 },
      { y: 0.026, rx: 0.059, rz: 0.057, p: 2.15 },
      { y: 0.072, rx: 0.056, rz: 0.054, p: 2.15 },
    ],
    12,
    true,
    true,
  );
  const neckUv = neckGeo.attributes.uv;
  for (let i = 0; i < neckUv.count; i += 1) {
    neckUv.setXY(i, 0.15, 0.82);
  }
  neckUv.needsUpdate = true;
  addPart('skin', 'neck', neckGeo, '#FFFFFF', [0, 0, -0.002]);

  const headGeo = createSculptedStylizedHead();
  addPart('skin', 'head', headGeo, '#FFFFFF', [0, 0, 0]);

  // Clear low-poly stylized ears moved slightly forward & joined cleanly into head sides!
  for (const side of [1, -1] as const) {
    addPart(
      'skin',
      'head',
      createStylizedEar(),
      '#FFFFFF',
      [side * 0.09, 0.118, 0.006],
      [0.03, side * -0.18, side * 0.1],
    );
  }

  // =========================================================================
  // CEL-SHADED ANIME HAIR v2.2 PASS 2:
  // - Single seamless full-coverage base cap carving cleanly around ears (zero helmet step!)
  // - Asymmetric parted Big / Medium / Small sculpted spikes with rich silhouette on ALL 4 sides!
  // - Bangs strictly clearing eyes & eyebrows (y_head >= 0.174 across brow zone!)
  // - Zero floating roots, zero face/ear/collar clipping, signature ahoge retained!
  // =========================================================================
  addPart('hair', 'head', createSeamlessHairBaseCap(), HAIR_TINT_MID, [0, 0, 0]);

  // BIG SILHOUETTE CLUMPS (crown crest sweeps + bold dynamic side/back anime spikes!)
  // Left-sweeping crown hero volume
  addPart(
    'hair',
    'head',
    createCurvedHairLock(
      [
        [0.012, 0.244, -0.01],
        [0.068, 0.272, 0.004],
        [0.118, 0.246, 0.018],
        [0.136, 0.184, 0.022],
      ],
      0.088,
      0.034,
      [0.54, 0.78, 0.3],
      8,
      0.12,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  // Right-sweeping crown hero volume (distinct outward anime spike on side silhouette!)
  addPart(
    'hair',
    'head',
    createCurvedHairLock(
      [
        [-0.006, 0.246, -0.012],
        [-0.064, 0.276, 0.006],
        [-0.12, 0.248, 0.018],
        [-0.142, 0.186, 0.026],
      ],
      0.09,
      0.034,
      [-0.56, 0.76, 0.3],
      8,
      -0.12,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  // Upper-back dramatic spiky crest (breaks round-egg silhouette in Side & Back views!)
  addPart(
    'hair',
    'head',
    createCurvedHairLock(
      [
        [-0.018, 0.242, -0.016],
        [0.012, 0.276, -0.056],
        [0.036, 0.27, -0.104],
        [0.05, 0.236, -0.136],
      ],
      0.078,
      0.032,
      [0.14, 0.9, -0.4],
      8,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  addPart(
    'hair',
    'head',
    createCurvedHairLock(
      [
        [0.016, 0.24, -0.018],
        [-0.028, 0.27, -0.058],
        [-0.068, 0.258, -0.102],
        [-0.09, 0.218, -0.128],
      ],
      0.072,
      0.03,
      [-0.3, 0.84, -0.44],
      8,
    ),
    HAIR_TINT_MID,
    [0, 0, 0],
  );

  // SIGNATURE AHOGE (rooted firmly inside crown cap, bold playful sweep!)
  addPart(
    'hair',
    'head',
    createCurvedHairLock(
      [
        [0.014, 0.24, -0.006],
        [-0.016, 0.296, 0.004],
        [-0.064, 0.314, -0.008],
        [-0.098, 0.292, -0.022],
      ],
      0.038,
      0.018,
      [-0.18, 0.96, 0.14],
      8,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );

  // DISTINCT SEPARATED FRONT BANG CLUMPS (v2.3: ZERO serrated helmet edge — 5 bold sculpted clumps
  // with crisp breathing gaps showing forehead skin between locks, strictly clearing eyebrows!)
  // Natural off-center part near x = +0.026 (hairBangL bone at [+0.036, 0.226, 0.072], hairBangR at [-0.036, 0.226, 0.072]).
  // Clump 1 (Hero Big Center-Swept Lock): bold tapered mass curving from part slightly rightward across center forehead!
  addPart(
    'hair',
    'hairBangL',
    createCurvedHairLock(
      [
        [-0.006, 0.028, -0.052],
        [-0.012, 0.022, 0.032],
        [-0.034, -0.016, 0.044],
        [-0.052, -0.054, 0.036],
      ],
      0.072,
      0.029,
      [-0.14, 0.3, 0.94],
      8,
      0.06,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  // Clump 2 (Left Medium Swept Lock): cleanly separated outward from the part leaving visible forehead skin notch!
  addPart(
    'hair',
    'hairBangL',
    createCurvedHairLock(
      [
        [0.006, 0.024, -0.05],
        [0.036, 0.018, 0.028],
        [0.058, -0.02, 0.032],
        [0.06, -0.058, 0.022],
      ],
      0.058,
      0.026,
      [0.44, 0.26, 0.86],
      8,
      0.16,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  // Clump 3 (Left Outer Framing Lock): frames temple cleanly OUTSIDE brow & cheekbone
  addPart(
    'hair',
    'hairBangL',
    createCurvedHairLock(
      [
        [0.028, 0.016, -0.048],
        [0.068, 0.004, 0.018],
        [0.08, -0.036, 0.018],
        [0.07, -0.082, 0.01],
      ],
      0.046,
      0.023,
      [0.74, 0.16, 0.65],
      8,
      0.22,
    ),
    HAIR_TINT_MID,
    [0, 0, 0],
  );

  // Clump 4 (Right Medium-Big Sweeping Lock): clear forehead gap from Clump 1 center lock, distinct angled sweep!
  addPart(
    'hair',
    'hairBangR',
    createCurvedHairLock(
      [
        [0.014, 0.026, -0.052],
        [-0.012, 0.018, 0.032],
        [-0.04, -0.018, 0.038],
        [-0.058, -0.052, 0.03],
      ],
      0.062,
      0.026,
      [-0.32, 0.28, 0.9],
      8,
      -0.14,
    ),
    HAIR_TINT_BRIGHT,
    [0, 0, 0],
  );
  // Clump 5 (Right Outer Framing Lock): frames right temple outside brow & cheekbone
  addPart(
    'hair',
    'hairBangR',
    createCurvedHairLock(
      [
        [-0.026, 0.016, -0.048],
        [-0.068, 0.004, 0.016],
        [-0.082, -0.038, 0.016],
        [-0.072, -0.082, 0.008],
      ],
      0.046,
      0.022,
      [-0.74, 0.16, 0.65],
      8,
      -0.22,
    ),
    HAIR_TINT_MID,
    [0, 0, 0],
  );

  // SIDE LOCKS framing the forward-set ears (crisp slim sideburn in front + lush sweep behind ear!)
  for (const side of [1, -1] as const) {
    // Slim tapered front sideburn tucking cleanly IN FRONT of forward-set ear (z = +0.034..+0.042 -> ear fully clear!)
    addPart(
      'hair',
      'head',
      createCurvedHairLock(
        [
          [side * 0.074, 0.204, 0.014],
          [side * 0.104, 0.17, 0.032],
          [side * 0.101, 0.132, 0.038],
          [side * 0.092, 0.098, 0.04],
        ],
        0.03,
        0.016,
        [side * 0.84, 0.14, 0.52],
        7,
      ),
      HAIR_TINT_MID,
      [0, 0, 0],
    );
    // Medium-big anime spike flaring cleanly BEHIND ear (z = -0.042..-0.068, never covering ear!)
    addPart(
      'hair',
      'head',
      createCurvedHairLock(
        [
          [side * 0.072, 0.208, -0.038],
          [side * 0.114, 0.176, -0.056],
          [side * 0.118, 0.128, -0.068],
          [side * 0.102, 0.084, -0.062],
        ],
        0.064,
        0.028,
        [side * 0.78, 0.16, -0.6],
        8,
      ),
      HAIR_TINT_MID,
      [0, 0, 0],
    );
    // Small flared mid-side accent spike sweeping smoothly above & behind ear (closes side silhouette!)
    addPart(
      'hair',
      'head',
      createCurvedHairLock(
        [
          [side * 0.068, 0.214, -0.02],
          [side * 0.114, 0.186, -0.038],
          [side * 0.124, 0.148, -0.056],
          [side * 0.116, 0.116, -0.072],
        ],
        0.052,
        0.024,
        [side * 0.84, 0.2, -0.5],
        7,
      ),
      HAIR_TINT_BRIGHT,
      [0, 0, 0],
    );
  }

  // LAYERED BACK & NAPE ANIME CLUMPS (2 lush overlapping tiers, varied big/med/small spikes, ZERO collar clip!)
  // hairBack bone is at [0, 0.155, -0.086]; keeping tips >= -0.082 -> y_head >= 0.073 (well above coat collar!)
  const backLowerTier: Array<{ a: number; drop: number; w: number; th: number; flare: number; tint: string }> = [
    { a: -0.64, drop: 0.074, w: 0.062, th: 0.028, flare: 0.024, tint: HAIR_TINT_SHADOW },
    { a: -0.36, drop: 0.082, w: 0.078, th: 0.032, flare: 0.036, tint: HAIR_TINT_MID },
    { a: -0.08, drop: 0.076, w: 0.072, th: 0.03, flare: 0.03, tint: HAIR_TINT_SHADOW },
    { a: 0.18, drop: 0.084, w: 0.078, th: 0.032, flare: 0.038, tint: HAIR_TINT_MID },
    { a: 0.46, drop: 0.072, w: 0.066, th: 0.028, flare: 0.028, tint: HAIR_TINT_SHADOW },
    { a: 0.7, drop: 0.068, w: 0.056, th: 0.026, flare: 0.022, tint: HAIR_TINT_MID },
  ];
  for (const cfg of backLowerTier) {
    const sinA = Math.sin(cfg.a);
    const cosA = Math.cos(cfg.a);
    addPart(
      'hair',
      'hairBack',
      createCurvedHairLock(
        [
          [sinA * 0.066, 0.072, 0.036 - cosA * 0.008],
          [sinA * 0.106, 0.028, -cosA * 0.022],
          [sinA * 0.108, -cfg.drop * 0.52, -cosA * (0.034 + cfg.flare * 0.55)],
          [sinA * 0.092, -cfg.drop, -cosA * (0.024 + cfg.flare)],
        ],
        cfg.w,
        cfg.th,
        [sinA * 0.68, 0.2, -cosA * 0.92],
        8,
      ),
      cfg.tint,
      [0, 0, 0],
    );
  }
  // Upper-back layered flared crown spikes (giving real dynamic anime depth in Side & Back views!)
  const upperBackTier: Array<{ x: number; w: number; drop: number; flare: number; tint: string }> = [
    { x: -0.066, w: 0.064, drop: 0.038, flare: 0.048, tint: HAIR_TINT_MID },
    { x: -0.02, w: 0.076, drop: 0.046, flare: 0.058, tint: HAIR_TINT_BRIGHT },
    { x: 0.032, w: 0.072, drop: 0.042, flare: 0.054, tint: HAIR_TINT_BRIGHT },
    { x: 0.072, w: 0.058, drop: 0.034, flare: 0.044, tint: HAIR_TINT_MID },
  ];
  for (const ub of upperBackTier) {
    addPart(
      'hair',
      'hairBack',
      createCurvedHairLock(
        [
          [ub.x * 0.65, 0.09, 0.044],
          [ub.x * 1.04, 0.062, -0.016],
          [ub.x * 1.1, 0.012, -ub.flare * 0.8],
          [ub.x * 1.02, -ub.drop, -ub.flare],
        ],
        ub.w,
        0.028,
        [ub.x * 1.8, 0.36, -0.92],
        8,
      ),
      ub.tint,
      [0, 0, 0],
    );
  }

  // --- CONTOURED ROUNDED SHOULDERS, TAPERED ARMS & ERGONOMIC GLOVES ---
  // Left shoulder contoured armored pauldron
  addPart(
    'metal',
    'shoulderL',
    createContouredLoft(
      [
        { y: -0.044, rx: 0.068, rz: 0.074, p: 2.35 },
        { y: 0.012, rx: 0.07, rz: 0.074, p: 2.25 },
        { y: 0.052, rx: 0.052, rz: 0.058, p: 2.05 },
      ],
      14,
    ),
    GRAPHITE_ARMOR,
    [0.034, 0.012, 0],
    [0, 0, -0.18],
  );
  // Right shoulder soft tailored coat cap
  addPart(
    'cloth',
    'shoulderR',
    createContouredLoft(
      [
        { y: -0.042, rx: 0.062, rz: 0.066, p: 2.2 },
        { y: 0.01, rx: 0.064, rz: 0.066, p: 2.1 },
        { y: 0.046, rx: 0.048, rz: 0.052, p: 2.0 },
      ],
      14,
    ),
    COAT_NAVY,
    [-0.032, 0.008, 0],
    [0, 0, 0.16],
  );

  for (const side of ['L', 'R'] as const) {
    const upper = side === 'L' ? 'upperArmL' : 'upperArmR';
    const fore = side === 'L' ? 'forearmL' : 'forearmR';
    const hand = side === 'L' ? 'handL' : 'handR';

    // Rounded contoured upper sleeve (overlaps cleanly at shoulder & elbow!)
    addPart(
      'cloth',
      upper,
      createContouredLoft(
        [
          { y: -0.305, rx: 0.048, rz: 0.05, p: 2.2 },
          { y: -0.16, rx: 0.054, rz: 0.056, p: 2.25 },
          { y: -0.015, rx: 0.058, rz: 0.06, p: 2.2 },
          { y: 0.022, rx: 0.046, rz: 0.048, p: 2.05 },
        ],
        12,
      ),
      COAT_NAVY,
      [0, 0, 0],
    );
    // Tapered contoured forearm cuff
    addPart(
      'cloth',
      fore,
      createContouredLoft(
        [
          { y: -0.275, rx: 0.04, rz: 0.042, p: 2.2 },
          { y: -0.14, rx: 0.048, rz: 0.05, p: 2.25 },
          { y: -0.01, rx: 0.051, rz: 0.052, p: 2.15 },
          { y: 0.02, rx: 0.04, rz: 0.042, p: 2.05 },
        ],
        12,
      ),
      COAT_DARK,
      [0, 0, 0],
    );
    // Single thin subtle glowing Axiom cuff band on LEFT wrist only!
    if (side === 'L') {
      addPart(
        'emissive',
        fore,
        createContouredLoft(
          [
            { y: -0.228, rx: 0.047, rz: 0.049, p: 2.2 },
            { y: -0.206, rx: 0.048, rz: 0.05, p: 2.2 },
          ],
          12,
        ),
        AXIOM_TEAL_ACCENT,
        [0, 0, 0],
      );
    }
    // Sculpted tactical armored glove with articulated curled gripping fingers & opposing thumb (0 extra DC!)
    const sideSign = side === 'L' ? 1 : -1;
    // Palm & wrist base
    addPart(
      'metal',
      hand,
      createContouredLoft(
        [
          { y: -0.072, rx: 0.026, rz: 0.039, p: 2.25 },
          { y: -0.036, rx: 0.032, rz: 0.043, p: 2.3 },
          { y: 0.004, rx: 0.033, rz: 0.039, p: 2.2 },
        ],
        12,
      ),
      GRAPHITE_ARMOR,
      [0, 0, 0.004],
    );
    // Crisp metallic dorsal knuckle armor plate
    addPart(
      'metal',
      hand,
      createTaperedBevelBox(0.014, 0.028, 0.072, 0.004),
      STEEL_BRIGHT,
      [sideSign * 0.024, -0.056, 0.003],
      [0, 0, sideSign * -0.08],
    );
    // Articulated index / trigger finger (slightly extended forward & curled cleanly around grip)
    addPart(
      'metal',
      hand,
      createTaperedBevelBox(0.016, 0.034, 0.017, 0.005),
      GRAPHITE_ARMOR,
      [sideSign * 0.012, -0.084, 0.034],
      [0.24, 0, sideSign * -0.32],
    );
    addPart(
      'metal',
      hand,
      createTaperedBevelBox(0.014, 0.028, 0.015, 0.004),
      GUNMETAL,
      [sideSign * -0.006, -0.101, 0.042],
      [0.18, 0, sideSign * -1.08],
    );
    // Grouped curled middle, ring & pinky fingers (3 distinct stepped barrels with curled distal tips!)
    const fingerSpecs: Array<{ z: number; len1: number; len2: number; w: number }> = [
      { z: 0.013, len1: 0.036, len2: 0.03, w: 0.016 },
      { z: -0.007, len1: 0.034, len2: 0.028, w: 0.0155 },
      { z: -0.026, len1: 0.029, len2: 0.024, w: 0.014 },
    ];
    for (const f of fingerSpecs) {
      // Proximal phalanx extending down-outward from knuckles
      addPart(
        'metal',
        hand,
        createTaperedBevelBox(0.015, f.len1, f.w, 0.0045),
        GRAPHITE_ARMOR,
        [sideSign * 0.015, -0.082, f.z],
        [0, 0, sideSign * -0.46],
      );
      // Distal phalanx curling inward toward palm to lock around railgun grip/forend!
      addPart(
        'metal',
        hand,
        createTaperedBevelBox(0.0135, f.len2, f.w * 0.92, 0.004),
        GUNMETAL,
        [sideSign * -0.006, -0.095, f.z],
        [0, 0, sideSign * -1.32],
      );
    }
    // Opposing armored thumb wrapping across front-inner palm/grip
    addPart(
      'metal',
      hand,
      createTaperedBevelBox(0.017, 0.032, 0.018, 0.005),
      GRAPHITE_ARMOR,
      [sideSign * -0.012, -0.036, 0.044],
      [0.58, 0, sideSign * 0.34],
    );
    addPart(
      'metal',
      hand,
      createTaperedBevelBox(0.015, 0.027, 0.016, 0.0045),
      GUNMETAL,
      [sideSign * -0.022, -0.056, 0.055],
      [0.72, 0, sideSign * 0.85],
    );
  }

  // --- SIGNATURE PROP: "ZERO-POINT" TYPE-07 FOLDING RAILGUN (~1.56m, crisp mechanical hardware!) ---
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.105, 0.155, 0.56, 0.016), GUNMETAL, [0, 0.025, 0.14]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.082, 0.042, 0.52, 0.008), STEEL_BRIGHT, [0, 0.11, 0.16]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.016, 0.034, 0.34, 0.004), '#1B212A', [0.056, 0.068, 0.14]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.056, 0.155, 0.072, 0.01), GRAPHITE_ARMOR, [0, -0.095, -0.01], [0.24, 0, 0]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.068, 0.135, 0.34, 0.014, 1.0, 1.0, 0.86, 0.95), GRAPHITE_ARMOR, [0, 0.01, -0.28]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.078, 0.165, 0.045, 0.01), LEATHER_STRAP, [0, 0.0, -0.44]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.072, 0.15, 0.16, 0.012), GRAPHITE_ARMOR, [0, -0.085, 0.25], [-0.14, 0, 0]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.058, 0.062, 0.28, 0.012), GRAPHITE_ARMOR, [0, 0.165, 0.12]);
  addPart('emissive', 'weaponMount', createTaperedBevelBox(0.036, 0.036, 0.016, 0.004), AXIOM_TEAL_ACCENT, [0, 0.165, 0.262]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.042, 0.03, 0.84, 0.006), GUNMETAL, [0, 0.064, 0.82]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.042, 0.03, 0.84, 0.006), GUNMETAL, [0, -0.014, 0.82]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.022, 0.145, 0.16, 0.005), STEEL_BRIGHT, [0.048, 0.025, 1.16]);
  addPart('metal', 'weaponMount', createTaperedBevelBox(0.022, 0.145, 0.16, 0.005), STEEL_BRIGHT, [-0.048, 0.025, 1.16]);

  addPart('metal', 'chargeLever', createTaperedBevelBox(0.048, 0.028, 0.038, 0.006), STEEL_BRIGHT, [0.012, 0, 0]);
  addPart('metal', 'chargeLever', createTaperedBevelBox(0.062, 0.042, 0.048, 0.008), BRONZE_BUCKLE, [0.046, 0, -0.006]);
  addPart('emissive', 'chargeLever', createTaperedBevelBox(0.016, 0.026, 0.014, 0.003), AXIOM_TEAL_ACCENT, [0.072, 0, -0.006]);

  addPart('metal', 'barrelWingUpper', createTaperedBevelBox(0.072, 0.044, 0.64, 0.009, 0.88, 0.96, 1.0, 1.0), GUNMETAL, [0, 0.016, 0.28]);
  addPart('metal', 'barrelWingUpper', createTaperedBevelBox(0.054, 0.018, 0.56, 0.004), STEEL_BRIGHT, [0, 0.042, 0.29]);
  addPart('emissive', 'barrelWingUpper', createTaperedBevelBox(0.048, 0.012, 0.48, 0.003), AXIOM_TEAL_ACCENT, [0, -0.004, 0.28]);

  addPart('metal', 'barrelWingLower', createTaperedBevelBox(0.072, 0.044, 0.64, 0.009, 1.0, 1.0, 0.88, 0.96), GUNMETAL, [0, -0.016, 0.28]);
  addPart('metal', 'barrelWingLower', createTaperedBevelBox(0.054, 0.018, 0.56, 0.004), STEEL_BRIGHT, [0, -0.042, 0.29]);
  addPart('emissive', 'barrelWingLower', createTaperedBevelBox(0.048, 0.012, 0.48, 0.003), AXIOM_TEAL_ACCENT, [0, 0.004, 0.28]);

  addPart('metal', 'railSlide', createTaperedBevelBox(0.032, 0.125, 0.54, 0.008), STEEL_BRIGHT, [0.062, 0.005, 0.28]);
  addPart('metal', 'railSlide', createTaperedBevelBox(0.032, 0.125, 0.54, 0.008), STEEL_BRIGHT, [-0.062, 0.005, 0.28]);

  for (let i = 0; i < 5; i += 1) {
    addPart(
      'emissive',
      'weaponMount',
      createTaperedBevelBox(0.034, 0.044, 0.115, 0.006),
      AXIOM_TEAL_ACCENT,
      [0, 0.025, 0.48 + i * 0.155],
    );
  }

  // --- CONTOURED LEGS, CURVED KNEE ARMOR & SCULPTED ROUNDED COMBAT BOOTS ---
  for (const side of ['L', 'R'] as const) {
    const thigh = side === 'L' ? 'thighL' : 'thighR';
    const shin = side === 'L' ? 'shinL' : 'shinR';
    const foot = side === 'L' ? 'footL' : 'footR';

    // Sculpted athletic thigh (smooth oval-squircle tapering smoothly into knee)
    addPart(
      'cloth',
      thigh,
      createContouredLoft(
        [
          { y: -0.445, rx: 0.06, rz: 0.062, p: 2.15 },
          { y: -0.24, rx: 0.072, rz: 0.075, p: 2.2 },
          { y: -0.02, rx: 0.08, rz: 0.082, p: 2.2 },
          { y: 0.025, rx: 0.066, rz: 0.068, p: 2.05 },
        ],
        14,
      ),
      TROUSER_SLATE,
      [0, 0, 0],
    );
    if (side === 'R') {
      // Wrapped contoured tactical thigh harness rings
      for (const ty of [-0.14, -0.24]) {
        addPart(
          'cloth',
          thigh,
          createContouredLoft(
            [
              { y: ty - 0.016, rx: 0.078, rz: 0.081, p: 2.2 },
              { y: ty + 0.016, rx: 0.079, rz: 0.082, p: 2.2 },
            ],
            14,
          ),
          LEATHER_STRAP,
          [0, 0, 0],
        );
      }
    }

    // Upper calf trouser + tall contoured armored combat boot shaft
    addPart(
      'cloth',
      shin,
      createContouredLoft(
        [
          { y: -0.21, rx: 0.06, rz: 0.064, p: 2.2 },
          { y: -0.09, rx: 0.064, rz: 0.068, p: 2.2 },
          { y: 0.02, rx: 0.056, rz: 0.058, p: 2.1 },
        ],
        14,
      ),
      TROUSER_SLATE,
      [0, 0, 0],
    );
    // Curved contoured tactical knee guard
    addPart(
      'metal',
      shin,
      createContouredLoft(
        [
          { y: -0.075, rx: 0.048, rz: 0.026, p: 2.15 },
          { y: -0.022, rx: 0.056, rz: 0.032, p: 2.2 },
          { y: 0.028, rx: 0.044, rz: 0.024, p: 2.1 },
        ],
        12,
      ),
      GRAPHITE_ARMOR,
      [0, 0, 0.056],
    );
    // Sculpted calf-to-ankle combat boot shaft with rounded cuff rim
    addPart(
      'metal',
      shin,
      createContouredLoft(
        [
          { y: -0.425, rx: 0.058, rz: 0.066, p: 2.2 },
          { y: -0.32, rx: 0.064, rz: 0.07, p: 2.2 },
          { y: -0.205, rx: 0.068, rz: 0.074, p: 2.25 },
        ],
        14,
      ),
      GRAPHITE_ARMOR,
      [0, 0, 0],
    );
    // Rounded boot top cuff collar & ankle strap
    addPart(
      'metal',
      shin,
      createContouredLoft(
        [
          { y: -0.232, rx: 0.072, rz: 0.078, p: 2.25 },
          { y: -0.202, rx: 0.073, rz: 0.079, p: 2.25 },
        ],
        14,
      ),
      GUNMETAL,
      [0, 0, 0.002],
    );

    // Sculpted rounded combat boot toebox & grounded lug sole (sole strictly at y = 0.000!)
    addPart('metal', foot, createSculptedCombatBoot(), GRAPHITE_ARMOR, [0, 0, 0]);
    addPart(
      'metal',
      foot,
      createContouredLoft(
        [
          { y: -0.1, rx: 0.068, rz: 0.132, p: 2.35, zOff: 0.045 },
          { y: -0.076, rx: 0.067, rz: 0.13, p: 2.35, zOff: 0.044 },
        ],
        14,
      ),
      '#181C22',
      [0, 0, 0],
    );
  }

  // 2. Merge buckets into 5 rigid SkinnedMeshes + 1 welded smooth-normal outline = 10 DC!
  const skeleton = new THREE.Skeleton(boneArray);
  const disposables: Array<{ dispose: () => void }> = [];
  const toonMaterials: AnimeToonMaterialInstance[] = [];
  const outlineInstances: AnimeOutlineInstance[] = [];

  const headSkinTex = createKaelenHeadSkinTexture();
  const hairStrandTex = createKaelenHairStrandTexture();
  disposables.push(headSkinTex, hairStrandTex);

  const buildSkinnedBucket = (
    name: string,
    geos: THREE.BufferGeometry[],
    toon: AnimeToonMaterialInstance,
    useVertexColors: boolean,
    castShadow = true,
  ): { mesh: THREE.SkinnedMesh; geo: THREE.BufferGeometry } => {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) throw new Error(`Failed to merge Kaelen bucket: ${name}`);

    if (useVertexColors) {
      toon.material.vertexColors = true;
      toon.material.needsUpdate = true;
    }

    const mesh = new THREE.SkinnedMesh(merged, toon.material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.bind(skeleton, new THREE.Matrix4());

    root.add(mesh);
    toonMaterials.push(toon);
    disposables.push(merged, toon.material);
    return { mesh, geo: merged };
  };

  const clothToon = createAnimeToonMaterial({
    color: 0xffffff,
    rampRow: 'axiom',
    materialClass: 'cloth',
    rimColor: '#7CE8DC',
    rimStrength: 0.62,
  });
  const metalToon = createAnimeToonMaterial({
    color: 0xffffff,
    rampRow: 'metal',
    materialClass: 'metal',
    rimColor: '#9EECE4',
    rimStrength: 0.66,
  });
  const hairToon = createAnimeToonMaterial({
    color: 0xffffff,
    map: hairStrandTex,
    rampRow: 'axiom',
    materialClass: 'hair',
    rimColor: '#C8F2EC',
    rimStrength: 0.62,
  });
  const skinToon = createAnimeToonMaterial({
    color: '#FFF8F2',
    map: headSkinTex,
    rampRow: 'skin',
    materialClass: 'face',
    rimColor: '#FFE4CC',
    rimStrength: 0.28,
    faceNormalBias: 0.78,
  });
  const emissiveToon = createAnimeToonMaterial({
    color: AXIOM_TEAL_ACCENT,
    rampRow: 'axiom',
    materialClass: 'crystal',
    rimColor: '#98F4EA',
    rimStrength: 0.4,
    emissiveColor: '#3AD4C4',
    emissiveIntensity: 0.85,
    transparent: false,
    opacity: 1.0,
  });

  const clothBuilt = buildSkinnedBucket('kaelen_cloth', buckets.cloth, clothToon, true, true);
  const metalBuilt = buildSkinnedBucket('kaelen_metal', buckets.metal, metalToon, true, true);
  const hairBuilt = buildSkinnedBucket('kaelen_hair', buckets.hair, hairToon, true, true);
  const skinBuilt = buildSkinnedBucket('kaelen_skin', buckets.skin, skinToon, false, true);
  buildSkinnedBucket('kaelen_emissive', buckets.emissive, emissiveToon, false, false);

  const outlineSources = [
    clothBuilt.geo.clone(),
    metalBuilt.geo.clone(),
    hairBuilt.geo.clone(),
    skinBuilt.geo.clone(),
  ];
  const mergedOutlineGeo = mergeGeometries(outlineSources, false);
  outlineSources.forEach((g) => g.dispose());
  if (!mergedOutlineGeo) throw new Error('Failed to build merged outline geometry');
  attachWeldedSmoothNormals(mergedOutlineGeo);

  const outlineInst = createAnimeOutlineMaterialV3({
    thickness: 0.0032,
    color: PALETTE.axiom.outline,
    useSmoothNormal: true,
    useVertexMask: false,
  });
  const outlineMesh = new THREE.SkinnedMesh(mergedOutlineGeo, outlineInst.material);
  outlineMesh.name = 'kaelen_silhouette_outline';
  outlineMesh.castShadow = false;
  outlineMesh.receiveShadow = false;
  outlineMesh.frustumCulled = false;
  outlineMesh.renderOrder = -1;
  outlineMesh.visible = enableOutlines;
  outlineMesh.bind(skeleton, new THREE.Matrix4());
  root.add(outlineMesh);
  outlineInstances.push(outlineInst);
  disposables.push(mergedOutlineGeo, outlineInst.material);

  // 3. Mount curved 4-layer UV Expressive Anime Face (+18% bold eyes/brows/mouth) flush on v2.2 head!
  const face = createKaelenFaceController(0.184, 0.172);
  face.group.position.set(0, 0.128, 0.0965);
  bones.head.add(face.group);

  // Total hero draw calls: 5 SkinnedMesh + 1 Outline + 4 Face Layers = 10 DC!
  const drawCallCount = 5 + (enableOutlines ? 1 : 0) + face.drawCallCount;

  const tmpHeadQuat = new THREE.Quaternion();
  const tmpHeadForward = new THREE.Vector3();
  const tmpHeadUp = new THREE.Vector3();
  const tmpHeadRight = new THREE.Vector3();
  const tmpHeadPos = new THREE.Vector3();
  const tmpToTarget = new THREE.Vector3();

  return {
    root,
    skeleton,
    bones,
    face,
    drawCallCount,
    setExpression: (expr) => face.setExpression(expr),
    setChargeLevel: (level) => {
      const clamped = Math.max(0, level);
      emissiveToon.setEmissiveBoost(0.75 + clamped * 3.4);
      clothToon.setRimIntensity(0.62 + clamped * 0.55);
      metalToon.setRimIntensity(0.66 + clamped * 0.62);
    },
    setHitFlash: (amount) => {
      for (const t of toonMaterials) t.setHitFlash(amount);
    },
    setOutlinesEnabled: (enabled) => {
      outlineMesh.visible = enabled;
    },
    setOutlineScale: (scale) => {
      for (const o of outlineInstances) o.setOutlineScale(scale);
    },
    setIconFaceMode: (enabled) => {
      face.setIconHighlightMode(enabled);
    },
    setStudioRimMode: (mode) => {
      if (mode === 'hero_teal') {
        clothToon.setRimIntensity(1.08);
        metalToon.setRimIntensity(1.16);
        hairToon.setRimIntensity(0.88);
        skinToon.setRimIntensity(0.2);
      } else if (mode === 'icon_soft') {
        clothToon.setRimIntensity(0.38);
        metalToon.setRimIntensity(0.42);
        hairToon.setRimIntensity(0.46);
        skinToon.setRimIntensity(0.14);
      } else {
        clothToon.setRimIntensity(0.62);
        metalToon.setRimIntensity(0.66);
        hairToon.setRimIntensity(0.62);
        skinToon.setRimIntensity(0.28);
      }
    },
    groundFeetToFloor: (floorY = 0) => groundRigFeetToFloor(root, bones.footL, bones.footR, floorY),
    getHeadWorldPosition: (out = new THREE.Vector3()) => {
      bones.head.updateWorldMatrix(true, false);
      return out.set(0, 0.132, 0.035).applyMatrix4(bones.head.matrixWorld);
    },
    getMuzzleWorldPosition: (out = new THREE.Vector3()) => {
      bones.muzzle.updateWorldMatrix(true, false);
      return bones.muzzle.getWorldPosition(out);
    },
    getLeverWorldPosition: (out = new THREE.Vector3()) => {
      bones.chargeLever.updateWorldMatrix(true, false);
      return bones.chargeLever.getWorldPosition(out);
    },
    getCenterWorldPosition: (out = new THREE.Vector3()) => {
      bones.chest.updateWorldMatrix(true, false);
      return bones.chest.getWorldPosition(out);
    },
    updateLookAndToon: (dt, elapsed, lookTargetWorld, allowAutoBlink = true) => {
      bones.head.updateWorldMatrix(true, false);
      bones.head.getWorldQuaternion(tmpHeadQuat);
      tmpHeadForward.set(0, 0, 1).applyQuaternion(tmpHeadQuat).normalize();
      tmpHeadUp.set(0, 1, 0).applyQuaternion(tmpHeadQuat).normalize();
      tmpHeadRight.set(1, 0, 0).applyQuaternion(tmpHeadQuat).normalize();

      for (const t of toonMaterials) {
        t.setHeadAxes(tmpHeadForward, tmpHeadUp);
      }

      if (lookTargetWorld) {
        bones.head.getWorldPosition(tmpHeadPos);
        tmpHeadPos.y += 0.125;
        tmpToTarget.subVectors(lookTargetWorld, tmpHeadPos).normalize();
        const dotX = tmpToTarget.dot(tmpHeadRight);
        const dotY = tmpToTarget.dot(tmpHeadUp);
        const dotFwd = tmpToTarget.dot(tmpHeadForward);
        if (dotFwd > 0.15) {
          face.setGaze(THREE.MathUtils.clamp(dotX * 1.4, -1, 1), THREE.MathUtils.clamp(dotY * 1.4, -1, 1));
        } else {
          face.setGaze(0, 0);
        }
      } else {
        face.setGaze(0, 0);
      }

      face.update(dt, elapsed, allowAutoBlink);
    },
    dispose: () => {
      face.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
