import * as THREE from 'three';
import { PALETTE } from '../../data/palette';

/**
 * Merges multiple BufferGeometries (matching position + normal)
 * into a single BufferGeometry to keep Title Screen draw calls strictly <= 40.
 */
export function mergeStaticGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const g of nonIndexed) {
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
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
    }
    offset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds a single extruded annular arc segment between startAngle and endAngle.
 * Optional tornStart / tornEnd flags carve jagged broken teeth at a severed Pylon edge.
 */
export function createRingArcSegmentGeometry(
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
  depth: number,
  steps = 20,
  bevelSize = 0.03,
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

  // Optional jagged fractured end cap at endAngle
  if (tornEnd) {
    const teeth = [
      [0.82, 0.042],
      [0.64, -0.025],
      [0.44, 0.055],
      [0.24, -0.018],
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

  // Optional jagged fractured end cap at startAngle
  if (tornStart) {
    const teeth = [
      [0.22, -0.045],
      [0.46, 0.024],
      [0.68, -0.058],
      [0.86, 0.018],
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
  bevel = 0.025,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  outline.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
  });
  geom.translate(0, 0, -depth * 0.5);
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
 * Generates a haunting cracked-mirror procedural CanvasTexture depicting an intact Pylon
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
    c.moveTo(98, 224);
    c.lineTo(158, 224);
    c.lineTo(146, 196);
    c.lineTo(110, 196);
    c.closePath();
    c.fill();

    // Tall unbroken spire shaft
    c.beginPath();
    c.moveTo(118, 196);
    c.lineTo(138, 196);
    c.lineTo(132, 54);
    c.lineTo(124, 54);
    c.closePath();
    c.fill();

    // Intact diamond finial
    c.beginPath();
    c.moveTo(128, 30);
    c.lineTo(137, 56);
    c.lineTo(128, 72);
    c.lineTo(119, 56);
    c.closePath();
    c.fill();

    // Stabilizer rings
    c.strokeStyle = ringColor;
    c.lineWidth = 3.2;
    c.beginPath();
    c.ellipse(128, 88, 39, 11, 0, 0, Math.PI * 2);
    c.stroke();

    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(128, 124, 27, 8, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  };

  if (ctx) {
    // Deep smoked mirror base
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, PALETTE.title.skyAxiomDeep);
    grad.addColorStop(0.55, PALETTE.title.ringCoreVoid);
    grad.addColorStop(1, PALETTE.title.skyRiteDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Faint haunting moonlight fog inside mirror
    const halo = ctx.createRadialGradient(128, 118, 8, 128, 118, 102);
    halo.addColorStop(0, PALETTE.title.ringAxiomEdge);
    halo.addColorStop(0.55, PALETTE.title.skyAxiomDeep);
    halo.addColorStop(1, 'rgba(11, 11, 20, 0)');
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);

    // Subtle temporal double-exposure ghosting (teal left-shift + crimson right-shift)
    drawPylonSilhouette(ctx, -5, -2, PALETTE.title.ringAxiomEdge, PALETTE.title.ringAxiomEdge, 0.28);
    drawPylonSilhouette(ctx, 5, 2, PALETTE.title.ringRiteCrack, PALETTE.title.ringRiteBronze, 0.22);

    // Main ghostly pale reflection of the unbroken Pylon
    drawPylonSilhouette(ctx, 0, 0, PALETTE.title.reflectionPylon, PALETTE.title.seamFracture, 0.72);

    // Diagonal smoked-glass specular reflection band
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = PALETTE.title.seamCore;
    ctx.beginPath();
    ctx.moveTo(0, 185);
    ctx.lineTo(175, 0);
    ctx.lineTo(205, 0);
    ctx.lineTo(0, 215);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Fine spiderweb glass cracks cutting across the mirror reflection
    ctx.save();
    ctx.strokeStyle = PALETTE.title.seamFracture;
    ctx.globalAlpha = 0.52;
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

    // Dark vignette edges so the mirror blends organically into the dark crystal bevel
    const vig = ctx.createRadialGradient(128, 128, 42, 128, 128, 142);
    vig.addColorStop(0, 'rgba(11, 11, 20, 0)');
    vig.addColorStop(0.72, 'rgba(11, 11, 20, 0.35)');
    vig.addColorStop(1, 'rgba(11, 11, 20, 0.88)');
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
 * Procedural 2-layer Axiom left-bank skyline (far mist layer + near dark brutalist silhouette)
 * with sparse uneven blackout window slits (post-sabotage power outage feel).
 */
export function buildAxiomCityGeometry(): {
  farSolid: THREE.BufferGeometry;
  nearSolid: THREE.BufferGeometry;
  blackoutLights: THREE.BufferGeometry;
} {
  const farSolids: THREE.BufferGeometry[] = [];
  const nearSolids: THREE.BufferGeometry[] = [];
  const litWindows: THREE.BufferGeometry[] = [];

  const baseY = -4.65;

  // Far recessed monolithic skyline (faded behind mist)
  const farTowers: ReadonlyArray<readonly [number, number, number]> = [
    [-12.6, 2.2, 4.45],
    [-10.2, 1.85, 3.8],
    [-8.1, 2.1, 4.75],
    [-5.8, 1.7, 3.95],
    [-3.9, 1.45, 2.85],
    [-2.2, 1.25, 2.05],
  ];
  for (const [x, w, h] of farTowers) {
    const g = new THREE.BoxGeometry(w, h, 0.7);
    g.translate(x, baseY + h * 0.5, -2.0);
    farSolids.push(g);
  }

  // Near sharp rectangular brutalist towers
  const nearTowers: ReadonlyArray<readonly [number, number, number, number]> = [
    [-11.8, 1.55, 3.65, -0.4],
    [-10.1, 1.25, 2.95, 0.0],
    [-8.7, 1.5, 3.95, -0.25],
    [-7.1, 1.15, 2.75, 0.15],
    [-5.85, 1.35, 3.4, -0.15],
    [-4.55, 1.05, 2.35, 0.2],
    [-3.45, 1.1, 1.9, 0.0],
    [-2.35, 0.95, 1.45, 0.12],
    [-1.4, 0.85, 1.18, 0.0],
  ];

  let seedIdx = 1;
  for (const [x, w, h, zOff] of nearTowers) {
    const d = 0.85;
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, baseY + h * 0.5, zOff);
    nearSolids.push(g);

    // Stepped brutalist penthouse roof
    if (h > 2.9) {
      const cap = new THREE.BoxGeometry(w * 0.58, 0.36, d * 0.72);
      cap.translate(x - w * 0.1, baseY + h + 0.18, zOff);
      nearSolids.push(cap);
    }

    // Sparse uneven blackout lights (~14% lit, feels like emergency backup power)
    const frontZ = zOff + d * 0.5 + 0.025;
    const cols = Math.max(2, Math.round(w * 3));
    const rows = Math.max(3, Math.round(h * 3));
    for (let r = 1; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        seedIdx += 1;
        const hash = Math.sin(seedIdx * 12.9898) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.86) {
          const wx = x - w * 0.36 + (c / Math.max(1, cols - 1)) * w * 0.72;
          const wy = baseY + 0.55 + (r / rows) * (h - 0.85);
          const win = new THREE.PlaneGeometry(0.11, 0.045);
          win.translate(wx, wy, frontZ);
          litWindows.push(win);
        }
      }
    }
  }

  // Waterfront concrete viaduct
  const viaduct = new THREE.BoxGeometry(11.8, 0.3, 0.65);
  viaduct.translate(-6.8, baseY + 1.0, 0.48);
  nearSolids.push(viaduct);

  return {
    farSolid: mergeStaticGeometries(farSolids),
    nearSolid: mergeStaticGeometries(nearSolids),
    blackoutLights: mergeStaticGeometries(litWindows),
  };
}

/**
 * Procedural 2-layer Rite right-bank skyline (far looming spires + near Gothic arches)
 * with sparse dying amber lancet slits.
 */
export function buildRiteCityGeometry(): {
  farSolid: THREE.BufferGeometry;
  nearSolid: THREE.BufferGeometry;
  blackoutLights: THREE.BufferGeometry;
} {
  const farSolids: THREE.BufferGeometry[] = [];
  const nearSolids: THREE.BufferGeometry[] = [];
  const litSlits: THREE.BufferGeometry[] = [];
  const baseY = -4.65;

  // Far cathedral ridge fading into crimson storm mist
  const farCathedrals: ReadonlyArray<readonly [number, number, number, number]> = [
    [2.6, 1.4, 2.0, 1.1],
    [4.6, 1.8, 2.7, 1.75],
    [7.2, 2.1, 3.1, 2.05],
    [10.0, 2.0, 3.25, 2.15],
    [12.4, 1.9, 2.9, 1.75],
  ];
  for (const [x, w, h, sh] of farCathedrals) {
    const nave = new THREE.BoxGeometry(w, h, 0.7);
    nave.translate(x, baseY + h * 0.5, -2.0);
    farSolids.push(nave);
    const spire = new THREE.ConeGeometry(w * 0.34, sh, 4);
    spire.rotateY(Math.PI * 0.25);
    spire.translate(x, baseY + h + sh * 0.5, -2.0);
    farSolids.push(spire);
  }

  // Near Gothic arches, buttresses, and sharp pointed spires
  const structures: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [1.45, 0.9, 1.15, 0.45, 0.0],
    [2.45, 1.05, 1.48, 0.78, 0.1],
    [3.6, 1.25, 1.9, 1.1, -0.15],
    [4.9, 1.35, 2.3, 1.5, 0.12],
    [6.35, 1.55, 2.65, 1.75, -0.25],
    [7.85, 1.3, 2.35, 1.4, 0.0],
    [9.3, 1.65, 2.85, 1.9, -0.3],
    [11.0, 1.5, 2.55, 1.55, -0.1],
  ];

  structures.forEach(([x, w, h, spireH, zOff], idx) => {
    const d = 0.85;
    const nave = new THREE.BoxGeometry(w, h, d);
    nave.translate(x, baseY + h * 0.5, zOff);
    nearSolids.push(nave);

    const spire = new THREE.ConeGeometry(w * 0.34, spireH, 4);
    spire.rotateY(Math.PI * 0.25);
    spire.translate(x, baseY + h + spireH * 0.5, zOff);
    nearSolids.push(spire);

    if (w >= 1.25) {
      for (const side of [-1, 1]) {
        const pin = new THREE.ConeGeometry(w * 0.13, spireH * 0.58, 4);
        pin.rotateY(Math.PI * 0.25);
        pin.translate(x + side * w * 0.38, baseY + h + spireH * 0.29, zOff + 0.05);
        nearSolids.push(pin);
      }
    }

    // Sparse dim lancet cathedral slits (only select shrines stay faintly lit)
    const frontZ = zOff + d * 0.5 + 0.025;
    if (idx % 2 === 1 || idx === 4) {
      const slit = new THREE.PlaneGeometry(0.065, Math.min(0.45, h * 0.24));
      slit.translate(x, baseY + h * 0.58, frontZ);
      litSlits.push(slit);
    }
    if (idx === 3 || idx === 6) {
      for (const side of [-1, 1]) {
        const sideSlit = new THREE.PlaneGeometry(0.045, 0.22);
        sideSlit.translate(x + side * w * 0.24, baseY + h * 0.44, frontZ);
        litSlits.push(sideSlit);
      }
    }
  });

  // Stone arched canal wall along Rite waterfront
  const bridge = new THREE.BoxGeometry(11.6, 0.28, 0.6);
  bridge.translate(6.6, baseY + 1.05, 0.45);
  nearSolids.push(bridge);

  return {
    farSolid: mergeStaticGeometries(farSolids),
    nearSolid: mergeStaticGeometries(nearSolids),
    blackoutLights: mergeStaticGeometries(litSlits),
  };
}
