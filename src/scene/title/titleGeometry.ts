import * as THREE from 'three';
import { PALETTE } from '../../data/palette';

/**
 * Merges multiple BufferGeometries (matching position + normal, plus optional uv & aSeed)
 * into a single BufferGeometry to keep Title Screen draw calls strictly <= 50.
 */
export function mergeStaticGeometries(
  geometries: THREE.BufferGeometry[],
  options: { includeUv?: boolean; includeSeed?: boolean } = {},
): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = options.includeUv ? new Float32Array(totalVerts * 2) : null;
  const seeds = options.includeSeed ? new Float32Array(totalVerts) : null;
  let offset = 0;

  for (const g of nonIndexed) {
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = options.includeUv ? g.getAttribute('uv') : null;
    const seed = options.includeSeed ? g.getAttribute('aSeed') : null;
    if (!pos) continue;

    for (let i = 0; i < pos.count; i += 1) {
      const dst = (offset + i) * 3;
      positions[dst] = pos.getX(i);
      positions[dst + 1] = pos.getY(i);
      positions[dst + 2] = pos.getZ(i);
      if (norm) {
        normals[dst] = norm.getX(i);
        normals[dst + 1] = norm.getY(i);
        normals[dst + 2] = norm.getZ(i);
      }
      if (uvs && uv) {
        const uvDst = (offset + i) * 2;
        uvs[uvDst] = uv.getX(i);
        uvs[uvDst + 1] = uv.getY(i);
      }
      if (seeds) {
        seeds[offset + i] = seed ? seed.getX(i) : 0;
      }
    }
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (seeds) merged.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  merged.computeBoundingSphere();
  return merged;
}

function tagGeometrySeed(geom: THREE.BufferGeometry, seedValue: number): THREE.BufferGeometry {
  const count = geom.getAttribute('position').count;
  const arr = new Float32Array(count);
  arr.fill(seedValue);
  geom.setAttribute('aSeed', new THREE.BufferAttribute(arr, 1));
  return geom;
}

/**
 * Builds an extruded annular arc segment between startAngle and endAngle,
 * preserving cylindrical UVs (u = normalized arc progress, v = normalized radial fraction)
 * so energy pulse & ember crack shaders flow smoothly along each Pylon segment.
 */
export function createRingArcSegmentGeometry(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  depth: number,
  steps = 20,
  bevelSize = 0.028,
  jagAmount = 0,
  tornStart = false,
  tornEnd = false,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = startAngle + (endAngle - startAngle) * t;
    const edgeJag =
      jagAmount > 0 && i > 0 && i < steps
        ? Math.sin(i * 4.7 + startAngle * 3.1) * jagAmount
        : 0;
    const r = outerR + edgeJag;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  if (tornEnd) {
    const teeth = [
      [0.84, 0.048],
      [0.64, -0.028],
      [0.44, 0.062],
      [0.22, -0.022],
    ] as const;
    for (const [rFrac, angOffset] of teeth) {
      const r = innerR + (outerR - innerR) * rFrac;
      const a = endAngle + angOffset;
      shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }

  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    const angle = startAngle + (endAngle - startAngle) * t;
    const edgeJag =
      jagAmount > 0 && i > 0 && i < steps
        ? Math.cos(i * 5.3 + startAngle * 2.4) * jagAmount * 0.7
        : 0;
    const r = innerR + edgeJag;
    shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }

  if (tornStart) {
    const teeth = [
      [0.2, -0.048],
      [0.46, 0.026],
      [0.68, -0.064],
      [0.86, 0.022],
    ] as const;
    for (const [rFrac, angOffset] of teeth) {
      const r = innerR + (outerR - innerR) * rFrac;
      const a = startAngle + angOffset;
      shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }

  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geom.translate(0, 0, -depth * 0.5);

  // Assign clean polar UVs (u = normalized angle around ring, v = radial 0..1)
  const pos = geom.getAttribute('position');
  const uvs = new Float32Array(pos.count * 2);
  const rSpan = Math.max(0.001, outerR - innerR);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const ang = Math.atan2(y, x);
    const normAng = ((ang / (Math.PI * 2)) + 1) % 1;
    const r = Math.hypot(x, y);
    uvs[i * 2] = normAng;
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((r - innerR) / rSpan, 0, 1);
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds glowing torn fracture end-cap bevel strips along the severed Pylon 3 edges
 * (94 deg Axiom edge & 26 deg Rite edge) so the empty gap reads as a glowing raw break.
 */
export function createTornCapGlowGeometry(
  innerR: number,
  outerR: number,
  angleRad: number,
  directionSign: 1 | -1,
): THREE.BufferGeometry {
  const teeth: ReadonlyArray<readonly [number, number]> =
    directionSign === -1
      ? [
          [0.0, 0.0],
          [0.2, -0.048],
          [0.46, 0.026],
          [0.68, -0.064],
          [0.86, 0.022],
          [1.0, 0.0],
        ]
      : [
          [0.0, 0.0],
          [0.22, -0.022],
          [0.44, 0.062],
          [0.64, -0.028],
          [0.84, 0.048],
          [1.0, 0.0],
        ];

  const shape = new THREE.Shape();
  const thicknessRad = 0.032 * directionSign;

  teeth.forEach(([rFrac, angOff], idx) => {
    const r = innerR + (outerR - innerR) * rFrac;
    const a = angleRad + angOff;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });

  for (let i = teeth.length - 1; i >= 0; i -= 1) {
    const [rFrac, angOff] = teeth[i];
    const r = innerR + (outerR - innerR) * rFrac;
    const a = angleRad + angOff - thicknessRad;
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.3,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -0.15);
  geom.computeVertexNormals();
  return geom;
}

export function createLineSegmentsGeometry(points: number[]): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geom.computeBoundingSphere();
  return geom;
}

export function createShardGeometry(
  outline: ReadonlyArray<readonly [number, number]>,
  depth: number,
  bevel = 0.024,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  outline.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -depth * 0.5);

  const pos = geom.getAttribute('position');
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uvs[i * 2] = THREE.MathUtils.clamp((pos.getX(i) - minX) / spanX, 0, 1);
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((pos.getY(i) - minY) / spanY, 0, 1);
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

export function createPlanarShardFaceGeometry(
  outline: ReadonlyArray<readonly [number, number]>,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  outline.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  const pos = geom.getAttribute('position');
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uvs[i * 2] = (pos.getX(i) - minX) / spanX;
    uvs[i * 2 + 1] = (pos.getY(i) - minY) / spanY;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

export function createCrackRibbonGeometry(
  pathPoints: ReadonlyArray<readonly [number, number, number]>,
  z = 0.22,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const count = pathPoints.length;
  for (let i = 0; i < count - 1; i += 1) {
    const [x0, y0, w0] = pathPoints[i];
    const [x1, y1, w1] = pathPoints[i + 1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.max(0.0001, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;

    const ax = x0 + nx * w0;
    const ay = y0 + ny * w0;
    const bx = x0 - nx * w0;
    const by = y0 - ny * w0;
    const cx = x1 + nx * w1;
    const cy = y1 + ny * w1;
    const dxp = x1 - nx * w1;
    const dyp = y1 - ny * w1;

    positions.push(
      ax, ay, z,
      bx, by, z,
      cx, cy, z,
      bx, by, z,
      dxp, dyp, z,
      cx, cy, z,
    );
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Generates a haunting cracked-mirror procedural CanvasTexture depicting an intact Pylon 3
 * silhouette with subtle chromatic double-exposure ghosting and fine glass fractures.
 */
export function createIntactPylonReflectionTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const drawPylonSilhouette = (
    c: CanvasRenderingContext2D,
    dx: number,
    dy: number,
    fill: string,
    ringColor: string,
    alpha: number,
  ) => {
    c.save();
    c.translate(dx, dy);
    c.globalAlpha = alpha;
    c.fillStyle = fill;

    // Pedestal
    c.beginPath();
    c.moveTo(96, 224);
    c.lineTo(160, 224);
    c.lineTo(146, 194);
    c.lineTo(110, 194);
    c.closePath();
    c.fill();

    // Tall unbroken spire shaft
    c.beginPath();
    c.moveTo(118, 194);
    c.lineTo(138, 194);
    c.lineTo(132, 52);
    c.lineTo(124, 52);
    c.closePath();
    c.fill();

    // Intact diamond finial
    c.beginPath();
    c.moveTo(128, 26);
    c.lineTo(138, 54);
    c.lineTo(128, 72);
    c.lineTo(118, 54);
    c.closePath();
    c.fill();

    // Stabilizer rings
    c.strokeStyle = ringColor;
    c.lineWidth = 3.4;
    c.beginPath();
    c.ellipse(128, 88, 42, 12, 0, 0, Math.PI * 2);
    c.stroke();

    c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(128, 126, 29, 8.5, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  };

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, PALETTE.title.skyAxiomDeep);
    grad.addColorStop(0.52, PALETTE.title.ringCoreVoid);
    grad.addColorStop(1, PALETTE.title.skyRiteDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle skyline base inside the mirror
    ctx.fillStyle = PALETTE.title.cityAxiomFill;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(14, 188, 42, 68);
    ctx.fillRect(58, 174, 34, 82);
    ctx.fillRect(168, 180, 38, 76);
    ctx.fillRect(208, 192, 36, 64);

    const halo = ctx.createRadialGradient(128, 112, 8, 128, 112, 108);
    halo.addColorStop(0, PALETTE.title.ringAxiomEdge);
    halo.addColorStop(0.5, PALETTE.title.skyAxiomDeep);
    halo.addColorStop(1, 'rgba(11, 11, 20, 0)');
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    drawPylonSilhouette(ctx, -6, -2, PALETTE.title.ringAxiomEdge, PALETTE.title.ringAxiomEdge, 0.34);
    drawPylonSilhouette(ctx, 6, 2, PALETTE.title.ringRiteCrack, PALETTE.title.ringRiteBronze, 0.28);
    drawPylonSilhouette(ctx, 0, 0, PALETTE.title.reflectionPylon, PALETTE.title.seamFracture, 0.85);

    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PALETTE.title.seamCore;
    ctx.beginPath();
    ctx.moveTo(0, 188);
    ctx.lineTo(176, 0);
    ctx.lineTo(208, 0);
    ctx.lineTo(0, 220);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = PALETTE.title.seamFracture;
    ctx.globalAlpha = 0.56;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(152, 92);
    ctx.lineTo(96, 134);
    ctx.lineTo(38, 168);
    ctx.moveTo(152, 92);
    ctx.lineTo(198, 42);
    ctx.moveTo(152, 92);
    ctx.lineTo(222, 126);
    ctx.moveTo(96, 134);
    ctx.lineTo(118, 212);
    ctx.moveTo(96, 134);
    ctx.lineTo(54, 96);
    ctx.stroke();

    const vig = ctx.createRadialGradient(128, 128, 42, 128, 128, 142);
    vig.addColorStop(0, 'rgba(11, 11, 20, 0)');
    vig.addColorStop(0.74, 'rgba(11, 11, 20, 0.32)');
    vig.addColorStop(1, 'rgba(11, 11, 20, 0.86)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a procedural reflection CanvasTexture depicting fragments of the
 * alternate-time city skyline inside floating glass shards (so shards look like
 * dimensional reflective glass, never flat colored paper).
 */
export function createAlternateCityReflectionTexture(side: 'axiom' | 'rite'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (side === 'axiom') {
      grad.addColorStop(0, PALETTE.title.skyAxiomMid);
      grad.addColorStop(0.55, PALETTE.title.cityAxiomFill);
      grad.addColorStop(1, PALETTE.title.ringCoreVoid);
    } else {
      grad.addColorStop(0, PALETTE.title.skyRiteMid);
      grad.addColorStop(0.55, PALETTE.title.cityRiteFill);
      grad.addColorStop(1, PALETTE.title.ringCoreVoid);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle alternate-timeline glow band across middle
    const horizon = ctx.createLinearGradient(0, 80, 0, 210);
    horizon.addColorStop(0, 'rgba(11, 11, 20, 0)');
    horizon.addColorStop(
      0.5,
      side === 'axiom' ? 'rgba(68, 181, 167, 0.32)' : 'rgba(201, 158, 89, 0.32)',
    );
    horizon.addColorStop(1, 'rgba(11, 11, 20, 0.5)');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 80, size, 130);

    // Reflected alternate-time city silhouettes (Axiom shards reflect Rite arches; Rite shards reflect Axiom towers)
    ctx.fillStyle = PALETTE.title.ringCoreVoid;
    ctx.globalAlpha = 0.78;
    if (side === 'axiom') {
      // Distant cathedral dome + bell tower + arches reflected inside Axiom glass
      ctx.fillRect(20, 148, 44, 108);
      ctx.beginPath();
      ctx.arc(42, 148, 22, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(92, 102, 34, 154);
      ctx.beginPath();
      ctx.arc(109, 102, 17, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(156, 132, 68, 124);
      ctx.beginPath();
      ctx.arc(190, 132, 28, Math.PI, 0);
      ctx.fill();

      // Glowing golden arch windows in reflection
      ctx.fillStyle = PALETTE.title.cityRiteGlow;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(105, 116, 8, 20);
      ctx.fillRect(38, 164, 7, 16);
      ctx.fillRect(184, 152, 10, 22);
    } else {
      // Crisp Axiom stepped towers + lit data windows reflected inside Rite crystal
      ctx.fillRect(18, 118, 42, 138);
      ctx.fillRect(72, 86, 48, 170);
      ctx.fillRect(82, 70, 28, 18);
      ctx.fillRect(136, 128, 44, 128);
      ctx.fillRect(190, 100, 48, 156);

      ctx.fillStyle = PALETTE.title.ringAxiomEdge;
      ctx.globalAlpha = 0.68;
      for (let row = 0; row < 5; row += 1) {
        ctx.fillRect(80, 102 + row * 18, 28, 4);
        ctx.fillRect(198, 116 + row * 16, 26, 4);
      }
      ctx.fillRect(26, 136, 22, 4);
      ctx.fillRect(146, 146, 20, 4);
    }

    // Specular facet slash & micro-fracture lines
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PALETTE.title.seamCore;
    ctx.beginPath();
    ctx.moveTo(0, 190);
    ctx.lineTo(190, 0);
    ctx.lineTo(220, 0);
    ctx.lineTo(0, 220);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = side === 'axiom' ? PALETTE.title.ringAxiomEdge : PALETTE.title.ringRiteBronze;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(32, 220);
    ctx.lineTo(126, 120);
    ctx.lineTo(212, 48);
    ctx.moveTo(126, 120);
    ctx.lineTo(176, 198);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a Gothic pointed arch panel shape with a carved arched window or doorway cutout.
 */
function createPointedArchBlockGeometry(
  width: number,
  height: number,
  depth: number,
  archWidthRatio = 0.56,
  archHeightRatio = 0.58,
  archBaseRatio = 0.14,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const ahw = hw * archWidthRatio;
  const aBase = height * archBaseRatio;
  const aSpring = aBase + height * archHeightRatio * 0.56;
  const aPeak = aBase + height * archHeightRatio;

  const hole = new THREE.Path();
  hole.moveTo(-ahw, aBase);
  hole.lineTo(ahw, aBase);
  hole.lineTo(ahw, aSpring);
  hole.quadraticCurveTo(ahw * 0.85, aPeak * 0.94, 0, aPeak);
  hole.quadraticCurveTo(-ahw * 0.85, aPeak * 0.94, -ahw, aSpring);
  hole.closePath();
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geom.translate(0, 0, -depth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a small arched lancet window pane (for warm Rite candle flicker shader).
 */
function createLancetWindowGeometry(width: number, height: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const springY = height * 0.62;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, springY);
  shape.quadraticCurveTo(hw * 0.82, height * 0.92, 0, height);
  shape.quadraticCurveTo(-hw * 0.82, height * 0.92, -hw, springY);
  shape.closePath();
  const geom = new THREE.ShapeGeometry(shape, 6);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a stepped cathedral dome on an octagonal drum (unmistakable Rite architecture).
 */
function createCathedralDomeGeometries(
  x: number,
  baseY: number,
  z: number,
  radius: number,
  drumHeight: number,
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const drum = new THREE.CylinderGeometry(radius * 0.96, radius * 1.02, drumHeight, 10);
  drum.translate(x, baseY + drumHeight * 0.5, z);
  parts.push(drum);

  const dome = new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
  dome.scale(1, 1.18, 1);
  dome.translate(x, baseY + drumHeight - 0.04, z);
  parts.push(dome);

  const lantern = new THREE.CylinderGeometry(radius * 0.22, radius * 0.26, radius * 0.52, 8);
  lantern.translate(x, baseY + drumHeight + radius * 1.24, z);
  parts.push(lantern);

  const finial = new THREE.CylinderGeometry(0.025, radius * 0.14, radius * 0.42, 6);
  finial.translate(x, baseY + drumHeight + radius * 1.66, z);
  parts.push(finial);
  return parts;
}

/**
 * Procedural 2-layer Axiom left-bank skyline (far mist layer + near dark brutalist silhouette)
 * with ordered windows carrying deterministic aSeed for orderly sequential wave lighting,
 * plus viaduct track & searchlight cones.
 */
export function buildAxiomCityGeometry(): {
  farSolid: THREE.BufferGeometry;
  nearSolid: THREE.BufferGeometry;
  orderedWindows: THREE.BufferGeometry;
  searchlights: THREE.BufferGeometry;
  viaductY: number;
} {
  const farSolids: THREE.BufferGeometry[] = [];
  const nearSolids: THREE.BufferGeometry[] = [];
  const litWindows: THREE.BufferGeometry[] = [];
  const baseY = -3.75;

  const farTowers: ReadonlyArray<readonly [number, number, number]> = [
    [-12.8, 2.3, 4.3],
    [-10.3, 1.85, 3.7],
    [-8.1, 2.05, 4.65],
    [-5.9, 1.75, 3.85],
    [-4.0, 1.45, 2.75],
    [-2.4, 1.2, 2.0],
  ];
  for (const [x, w, h] of farTowers) {
    const g = new THREE.BoxGeometry(w, h, 0.7);
    g.translate(x, baseY + h * 0.5, -2.0);
    farSolids.push(g);
  }

  const nearTowers: ReadonlyArray<readonly [number, number, number, number]> = [
    [-11.8, 1.55, 3.45, -0.38],
    [-10.1, 1.25, 2.85, 0.0],
    [-8.7, 1.5, 3.75, -0.22],
    [-7.1, 1.15, 2.6, 0.15],
    [-5.85, 1.35, 3.25, -0.14],
    [-4.55, 1.05, 2.25, 0.2],
    [-3.45, 1.1, 1.85, 0.0],
    [-2.35, 0.95, 1.42, 0.12],
    [-1.4, 0.85, 1.12, 0.0],
  ];

  nearTowers.forEach(([x, w, h, zOff], towerIdx) => {
    const d = 0.85;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, baseY + h * 0.5, zOff);
    nearSolids.push(g);

    if (h > 2.75) {
      const cap = new THREE.BoxGeometry(w * 0.56, 0.34, d * 0.72);
      cap.translate(x - w * 0.1, baseY + h + 0.17, zOff);
      nearSolids.push(cap);

      // Vertical precision antenna mast
      const mast = new THREE.BoxGeometry(0.04, 0.65, 0.04);
      mast.translate(x - w * 0.16, baseY + h + 0.66, zOff);
      nearSolids.push(mast);
    }

    // Orderly sequential Axiom window bands (deterministic row+col seed for crisp scan wave)
    const frontZ = zOff + d * 0.5 + 0.025;
    const cols = Math.max(2, Math.round(w * 2.6));
    const rows = Math.max(3, Math.round(h * 2.6));
    for (let r = 1; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if ((r + c + towerIdx) % 3 === 0) continue;
        const wx = x - w * 0.36 + (c / Math.max(1, cols - 1)) * w * 0.72;
        const wy = baseY + 0.45 + (r / rows) * (h - 0.72);
        const win = new THREE.PlaneGeometry(0.12, 0.044);
        win.translate(wx, wy, frontZ);
        // Ordered sequence key: travels steadily across towers & rows
        const orderKey = towerIdx * 0.19 + r * 0.09 + c * 0.04;
        tagGeometrySeed(win, orderKey);
        litWindows.push(win);
      }
    }
  });

  // Waterfront concrete mag-rail viaduct + support piers
  const viaductY = baseY + 0.96;
  const viaduct = new THREE.BoxGeometry(12.2, 0.24, 0.62);
  viaduct.translate(-7.1, viaductY, 0.48);
  nearSolids.push(viaduct);
  for (let px = -12.0; px <= -1.6; px += 1.75) {
    const pier = new THREE.BoxGeometry(0.24, 0.95, 0.46);
    pier.translate(px, baseY + 0.46, 0.48);
    nearSolids.push(pier);
  }

  // Two subtle searchlight beams rising from Axiom skyline rooftops
  const beam1 = new THREE.ConeGeometry(0.92, 6.4, 10, 1, true);
  beam1.translate(0, 3.2, 0);
  beam1.rotateZ(-0.26);
  beam1.translate(-8.8, baseY + 3.6, -1.0);
  tagGeometrySeed(beam1, 0.0);

  const beam2 = new THREE.ConeGeometry(0.75, 5.4, 10, 1, true);
  beam2.translate(0, 2.7, 0);
  beam2.rotateZ(-0.42);
  beam2.translate(-5.8, baseY + 3.2, -0.9);
  tagGeometrySeed(beam2, 1.0);

  return {
    farSolid: mergeStaticGeometries(farSolids),
    nearSolid: mergeStaticGeometries(nearSolids),
    orderedWindows: mergeStaticGeometries(litWindows, { includeSeed: true }),
    searchlights: mergeStaticGeometries([beam1, beam2], { includeUv: true, includeSeed: true }),
    viaductY: viaductY + 0.18,
  };
}

/**
 * Procedural 2-layer Rite right-bank Gothic cathedral skyline:
 * Arched colonnades, ribbed domes, open belfry bell towers (with real arch cutouts),
 * flying buttresses, arched canal stone viaduct, and warm candle-lit lancet & rose windows.
 * Zero stacked pine-like cones!
 */
export function buildRiteCityGeometry(): {
  farSolid: THREE.BufferGeometry;
  nearSolid: THREE.BufferGeometry;
  candleWindows: THREE.BufferGeometry;
  bellAnchor: THREE.Vector3;
  chimneyPositions: Array<readonly [number, number, number]>;
} {
  const farSolids: THREE.BufferGeometry[] = [];
  const nearSolids: THREE.BufferGeometry[] = [];
  const litWindows: THREE.BufferGeometry[] = [];
  const baseY = -3.75;

  // 1. Far Basilica domes & arched nave silhouettes (faded behind mist)
  const farDomes: ReadonlyArray<readonly [number, number, number, number]> = [
    [3.0, 1.95, 1.75, 0.62],
    [5.8, 2.4, 2.35, 0.88],
    [9.2, 2.6, 2.6, 0.96],
    [12.2, 2.2, 2.25, 0.78],
  ];
  for (const [x, w, h, domR] of farDomes) {
    const nave = new THREE.BoxGeometry(w, h, 0.72);
    nave.translate(x, baseY + h * 0.5, -2.1);
    farSolids.push(nave);
    farSolids.push(...createCathedralDomeGeometries(x, baseY + h, -2.1, domR, 0.42));
  }
  // Distant tall flat-crowned bell tower on far ridge
  const farTower = createPointedArchBlockGeometry(1.05, 3.9, 0.68, 0.52, 0.24, 0.68);
  farTower.translate(7.55, baseY, -2.05);
  farSolids.push(farTower);

  // 2. Near Gothic Cathedral & Parish Waterfront
  // (a) Waterfront arched abbey hall (x = 1.8..3.6) with 3 pointed arches
  for (let i = 0; i < 3; i += 1) {
    const ax = 1.9 + i * 0.76;
    const archBay = createPointedArchBlockGeometry(0.76, 1.55, 0.78, 0.58, 0.56, 0.14);
    archBay.translate(ax, baseY, 0.08);
    nearSolids.push(archBay);

    const win = createLancetWindowGeometry(0.24, 0.56);
    win.translate(ax, baseY + 0.36, 0.49);
    tagGeometrySeed(win, 0.31 + i * 1.17);
    litWindows.push(win);
  }
  const abbeyParapet = new THREE.BoxGeometry(2.42, 0.18, 0.84);
  abbeyParapet.translate(2.66, baseY + 1.62, 0.08);
  nearSolids.push(abbeyParapet);
  // Small dome over abbey chapter house
  nearSolids.push(...createCathedralDomeGeometries(3.18, baseY + 1.7, 0.04, 0.56, 0.3));

  // (b) Hero Open Belfry Bell Tower (x = 5.15) — clear arched belfry chamber holding the swinging bell!
  const belfryX = 5.15;
  const belfryZ = -0.08;
  const towerLower = createPointedArchBlockGeometry(1.38, 2.2, 0.92, 0.48, 0.44, 0.22);
  towerLower.translate(belfryX, baseY, belfryZ);
  nearSolids.push(towerLower);

  // Open belfry chamber above lower shaft (tall arched opening for the visible bell!)
  const belfryChamber = createPointedArchBlockGeometry(1.24, 1.32, 0.84, 0.64, 0.72, 0.1);
  belfryChamber.translate(belfryX, baseY + 2.2, belfryZ);
  nearSolids.push(belfryChamber);

  // Belfry cornice + small ribbed cupola crown (rounded gothic bell cap, NOT a pine cone!)
  const belfryCornice = new THREE.BoxGeometry(1.42, 0.14, 0.94);
  belfryCornice.translate(belfryX, baseY + 3.56, belfryZ);
  nearSolids.push(belfryCornice);
  nearSolids.push(...createCathedralDomeGeometries(belfryX, baseY + 3.63, belfryZ, 0.5, 0.24));

  // Warm illuminated interior glow panes flanking the tower base
  for (const side of [-1, 1]) {
    const slit = createLancetWindowGeometry(0.14, 0.42);
    slit.translate(belfryX + side * 0.42, baseY + 1.48, belfryZ + 0.48);
    tagGeometrySeed(slit, 2.4 + side * 0.73);
    litWindows.push(slit);
  }
  const belfryWarmGlow = createLancetWindowGeometry(0.46, 0.68);
  belfryWarmGlow.translate(belfryX, baseY + 2.38, belfryZ - 0.36);
  tagGeometrySeed(belfryWarmGlow, 5.13);
  litWindows.push(belfryWarmGlow);

  // (c) Grand Domed Basilica & Rose Window Nave (x = 7.65)
  const naveX = 7.65;
  const naveZ = -0.22;
  const naveBody = createPointedArchBlockGeometry(2.65, 2.45, 0.96, 0.36, 0.42, 0.16);
  naveBody.translate(naveX, baseY, naveZ);
  nearSolids.push(naveBody);

  // Stepped side flying buttresses flanking the nave
  for (const side of [-1, 1]) {
    const buttress = createPointedArchBlockGeometry(0.75, 1.65, 0.62, 0.56, 0.52, 0.08);
    buttress.translate(naveX + side * 1.62, baseY, naveZ + 0.08);
    nearSolids.push(buttress);
  }
  nearSolids.push(...createCathedralDomeGeometries(naveX, baseY + 2.45, naveZ, 0.94, 0.46));

  // Glowing rose window & twin lancets on cathedral facade
  const roseWin = new THREE.CircleGeometry(0.32, 16);
  roseWin.translate(naveX, baseY + 1.76, naveZ + 0.51);
  tagGeometrySeed(roseWin, 3.81);
  litWindows.push(roseWin);
  for (const side of [-1, 1]) {
    const lancet = createLancetWindowGeometry(0.2, 0.62);
    lancet.translate(naveX + side * 0.78, baseY + 0.78, naveZ + 0.51);
    tagGeometrySeed(lancet, 6.2 + side * 1.41);
    litWindows.push(lancet);
  }

  // (d) East Cloister Arches & Secondary Bell Spire (x = 10.75)
  const eastX = 10.75;
  const eastZ = -0.14;
  for (let i = 0; i < 2; i += 1) {
    const bay = createPointedArchBlockGeometry(0.95, 1.85, 0.8, 0.58, 0.56, 0.14);
    bay.translate(eastX - 0.55 + i * 0.95, baseY, eastZ);
    nearSolids.push(bay);

    const w = createLancetWindowGeometry(0.22, 0.52);
    w.translate(eastX - 0.55 + i * 0.95, baseY + 0.42, eastZ + 0.43);
    tagGeometrySeed(w, 8.1 + i * 1.63);
    litWindows.push(w);
  }
  const eastTower = createPointedArchBlockGeometry(1.06, 2.95, 0.82, 0.56, 0.34, 0.52);
  eastTower.translate(eastX + 1.25, baseY, eastZ);
  nearSolids.push(eastTower);
  nearSolids.push(...createCathedralDomeGeometries(eastX + 1.25, baseY + 2.95, eastZ, 0.44, 0.2));

  // (e) Stone Arched Canal Embankment Wall along Rite waterfront
  for (let bx = 1.4; bx <= 12.2; bx += 1.35) {
    const canalArch = createPointedArchBlockGeometry(1.35, 0.95, 0.56, 0.66, 0.64, 0.04);
    canalArch.translate(bx, baseY, 0.46);
    nearSolids.push(canalArch);
  }

  // Two slender stone parish chimneys for rising smoke wisps
  const chimney1 = new THREE.BoxGeometry(0.22, 0.85, 0.22);
  chimney1.translate(3.85, baseY + 1.95, 0.04);
  nearSolids.push(chimney1);
  const chimney2 = new THREE.BoxGeometry(0.24, 0.95, 0.24);
  chimney2.translate(9.65, baseY + 2.05, -0.1);
  nearSolids.push(chimney2);

  return {
    farSolid: mergeStaticGeometries(farSolids),
    nearSolid: mergeStaticGeometries(nearSolids),
    candleWindows: mergeStaticGeometries(litWindows, { includeSeed: true }),
    bellAnchor: new THREE.Vector3(belfryX, baseY + 3.16, belfryZ + 0.06),
    chimneyPositions: [
      [3.85, baseY + 2.42, 0.04],
      [9.65, baseY + 2.55, -0.1],
    ],
  };
}

/**
 * Builds a small bronze bell silhouette hanging from its top pivot (y = 0 at pivot)
 * so rotating around Z produces a natural pendulum swing inside the Rite belfry arch.
 */
export function buildSwingingBellGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const crown = new THREE.CylinderGeometry(0.06, 0.14, 0.18, 10);
  crown.translate(0, -0.12, 0);
  parts.push(crown);

  const skirt = new THREE.CylinderGeometry(0.14, 0.23, 0.26, 10);
  skirt.translate(0, -0.32, 0);
  parts.push(skirt);

  const clapper = new THREE.SphereGeometry(0.055, 8, 6);
  clapper.translate(0, -0.47, 0);
  parts.push(clapper);

  return mergeStaticGeometries(parts);
}

/**
 * Builds a dark foreground waterfront canal railing silhouette spanning across the
 * very bottom foreground edge (adds tactile depth & strong pointer parallax).
 */
export function buildCanalRailingGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const railY = -3.26;

  // Top & mid horizontal iron handrails
  const topRail = new THREE.BoxGeometry(22, 0.055, 0.06);
  topRail.translate(0, railY + 0.56, 0);
  parts.push(topRail);

  const midRail = new THREE.BoxGeometry(22, 0.032, 0.05);
  midRail.translate(0, railY + 0.14, 0);
  parts.push(midRail);

  // Heavy stone/iron end bollards + slender vertical balusters
  for (let x = -10.5; x <= 10.5; x += 0.42) {
    const isPillar = Math.abs(Math.round(x * 2) % 6) === 0;
    const w = isPillar ? 0.11 : 0.028;
    const h = isPillar ? 0.74 : 0.6;
    const post = new THREE.BoxGeometry(w, h, 0.05);
    post.translate(x, railY + h * 0.5 - 0.05, 0);
    parts.push(post);

    if (isPillar) {
      const cap = new THREE.BoxGeometry(0.16, 0.055, 0.07);
      cap.translate(x, railY + h - 0.03, 0);
      parts.push(cap);
    }
  }

  return mergeStaticGeometries(parts);
}
