import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../data/palette';

/**
 * Ballistic Blueprint Void (Kaelen Ultimate v2 Ultimate Scene):
 * Replaces Axiom Yard C1 seamlessly during beats 1.68s -> 3.75s with a high-contrast
 * architectural ink-navy ballistic targeting space (~14 draw calls total!) plus a
 * 36-shard translucent glass-grid Reality Shatter burst on exit (3.75s -> 4.35s).
 */

export const DOMAIN_BG_HEX = '#08121E';
export const DOMAIN_FOG_HEX = '#0B1828';

const PYLON_COUNT = 24;
const CUBE_DUST_COUNT = 48;
const SHATTER_SHARD_COUNT = 36;

interface PylonSeed {
  x: number;
  z: number;
  baseY: number;
  height: number;
  width: number;
  driftSpeed: number;
  phase: number;
}

interface DustSeed {
  x: number;
  y: number;
  z: number;
  size: number;
  speed: number;
  spin: number;
  isGold: boolean;
}

interface ShatterSeed {
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  isBronze: boolean;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** High-resolution 1024x1024 architectural ballistic blueprint floor map. */
function createBlueprintFloorTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep blueprint ink-navy radial gradient fading smoothly into horizon void
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.5, 40, size * 0.5, size * 0.5, size * 0.5);
  bg.addColorStop(0, '#102438');
  bg.addColorStop(0.55, '#0B1828');
  bg.addColorStop(1, '#08121E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine minor grid (32px)
  ctx.strokeStyle = 'rgba(72, 224, 210, 0.14)';
  ctx.lineWidth = 1;
  for (let p = 0; p <= size; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major technical blueprint grid (128px)
  ctx.strokeStyle = 'rgba(72, 224, 210, 0.34)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= size; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Center ballistic corridor rails (aligned along X axis -> horizontal in UV)
  const midY = size * 0.5;
  ctx.strokeStyle = 'rgba(214, 168, 94, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, midY - 68);
  ctx.lineTo(size - 40, midY - 68);
  ctx.moveTo(40, midY + 68);
  ctx.lineTo(size - 40, midY + 68);
  ctx.stroke();

  // Inner bright cyan firing datum line
  ctx.strokeStyle = 'rgba(130, 248, 238, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(64, midY);
  ctx.lineTo(size - 64, midY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Azimuth distance circles around duel midpoint
  for (const r of [140, 260, 390]) {
    ctx.strokeStyle = r === 260 ? 'rgba(214, 168, 94, 0.45)' : 'rgba(72, 224, 210, 0.28)';
    ctx.lineWidth = r === 260 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(size * 0.5, midY, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp drafting tick marks along the outer bronze circle
  ctx.strokeStyle = 'rgba(214, 168, 94, 0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 246 : 254;
    const r1 = 270;
    ctx.beginPath();
    ctx.moveTo(size * 0.5 + Math.cos(a) * r0, midY + Math.sin(a) * r0);
    ctx.lineTo(size * 0.5 + Math.cos(a) * r1, midY + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Crosshair precision nodes at caster (left) and target (right) zones
  for (const cx of [size * 0.34, size * 0.66]) {
    ctx.strokeStyle = 'rgba(116, 246, 234, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, midY, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 58, midY);
    ctx.lineTo(cx - 30, midY);
    ctx.moveTo(cx + 30, midY);
    ctx.lineTo(cx + 58, midY);
    ctx.moveTo(cx, midY - 58);
    ctx.lineTo(cx, midY - 30);
    ctx.moveTo(cx, midY + 30);
    ctx.lineTo(cx, midY + 58);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Architectural meridian grid sky cylinder so low-angle shots have deep drafting lines overhead. */
function createBlueprintSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#050B14');
  grad.addColorStop(0.55, '#0A1828');
  grad.addColorStop(0.84, '#112A3E');
  grad.addColorStop(1, '#08121E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal elevation latitude lines
  ctx.strokeStyle = 'rgba(72, 224, 210, 0.16)';
  ctx.lineWidth = 1.5;
  for (let y = 48; y < h - 48; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Vertical azimuth meridian lines with subtle gold every 4th line
  for (let i = 0; i < 32; i += 1) {
    const x = (i / 32) * w;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(214, 168, 94, 0.24)' : 'rgba(72, 224, 210, 0.12)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Horizon calibration band
  ctx.strokeStyle = 'rgba(104, 236, 226, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w, h * 0.78);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Segmented drafting vernier arc ring texture for giant floating telemetry rings. */
function createAzimuthRingTexture(accentRgba: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Segmented outer drafting arcs
  ctx.strokeStyle = accentRgba;
  ctx.lineWidth = 8;
  for (let i = 0; i < 6; i += 1) {
    const a0 = (i / 6) * Math.PI * 2 + 0.08;
    const a1 = ((i + 1) / 6) * Math.PI * 2 - 0.14;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, a0, a1);
    ctx.stroke();
  }

  // Inner continuous precision ring
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, 0, Math.PI * 2);
  ctx.stroke();

  // Vernier tick marks around ring
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const r0 = i % 6 === 0 ? 176 : 188;
    const r1 = 214;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Shattered blueprint glass-grid shard texture for Reality Shatter exit burst. */
function createShatterShardTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(14, 34, 52, 0.88)';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(110, 246, 236, 0.95)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  ctx.strokeStyle = 'rgba(72, 224, 210, 0.45)';
  ctx.lineWidth = 2;
  for (let p = 32; p < size; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 4);
    ctx.lineTo(p, size - 4);
    ctx.moveTo(4, p);
    ctx.lineTo(size - 4, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface BallisticDomainHandle {
  /** Main Ballistic Blueprint Void architecture (visible ONLY while domainActive = true). */
  domainGroup: THREE.Group;
  /** Independent Reality Shatter shard burst (visible over Axiom Yard right after domain exit!). */
  shatterGroup: THREE.Group;
  updateDomain: (
    domainElapsed: number,
    convergence: number,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    reducedEffects: boolean,
  ) => void;
  updateShatter: (shatterAge: number, origin: THREE.Vector3, reducedEffects: boolean) => void;
  getActiveParticleCount: () => number;
  reset: () => void;
  dispose: () => void;
}

export function createBallisticBlueprintDomain(): BallisticDomainHandle {
  const domainGroup = new THREE.Group();
  domainGroup.name = 'ballistic_blueprint_domain';
  domainGroup.visible = false;

  const shatterGroup = new THREE.Group();
  shatterGroup.name = 'ballistic_domain_shatter';
  shatterGroup.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const reg = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  const rng = seededRand(4077);
  const dummy = new THREE.Object3D();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // 1. Infinite Blueprint Drafting Floor (1 DC)
  const floorTex = reg(createBlueprintFloorTexture());
  const floorGeo = reg(new THREE.PlaneGeometry(54, 54));
  const floorMat = reg(
    new THREE.MeshBasicMaterial({
      map: floorTex,
      fog: true,
    }),
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -0.005, -0.85);
  domainGroup.add(floorMesh);

  // 2. Architectural Meridian Sky Dome Cylinder (1 DC)
  const skyTex = reg(createBlueprintSkyTexture());
  const skyGeo = reg(new THREE.CylinderGeometry(34, 34, 28, 32, 1, true));
  const skyMat = reg(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(0, 10, -0.85);
  domainGroup.add(skyMesh);

  // 3. Flanking Floating Coordinate Monolith Pylons (InstancedMesh, 2 DC: dark pillar + glowing trim)
  const pylonBodyGeo = reg(new RoundedBoxGeometry(1, 1, 1, 1, 0.06));
  const pylonBodyMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#112236',
      roughness: 0.42,
      metalness: 0.65,
      emissive: '#0C2434',
      emissiveIntensity: 0.4,
    }),
  );
  const pylonInst = new THREE.InstancedMesh(pylonBodyGeo, pylonBodyMat, PYLON_COUNT);
  pylonInst.frustumCulled = false;

  const pylonBandGeo = reg(new THREE.BoxGeometry(1.06, 0.08, 1.06));
  const pylonBandMat = reg(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const pylonBandInst = new THREE.InstancedMesh(pylonBandGeo, pylonBandMat, PYLON_COUNT);
  pylonBandInst.frustumCulled = false;

  const pylonSeeds: PylonSeed[] = [];
  for (let i = 0; i < PYLON_COUNT; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const col = Math.floor(i / 2);
    const x = -11.5 + col * 2.15 + (rng() - 0.5) * 0.7;
    const z = -0.85 + side * (4.4 + (i % 3) * 2.3 + rng() * 1.4);
    const height = 4.2 + rng() * 7.8;
    const width = 0.45 + rng() * 0.75;
    pylonSeeds.push({
      x,
      z,
      baseY: 0.4 + rng() * 1.6,
      height,
      width,
      driftSpeed: 0.5 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
    });
    pylonBandInst.setColorAt(
      i,
      i % 3 === 0
        ? new THREE.Color(PALETTE.rite.bronze).multiplyScalar(1.55)
        : new THREE.Color('#48E0D2').multiplyScalar(1.65),
    );
  }
  if (pylonBandInst.instanceColor) pylonBandInst.instanceColor.needsUpdate = true;
  domainGroup.add(pylonInst, pylonBandInst);

  // 4. Three Giant Concentric Telemetry Azimuth Rings spanning the firing corridor (3 DC)
  const tealRingTex = reg(createAzimuthRingTexture('rgba(88, 240, 228, 0.92)'));
  const bronzeRingTex = reg(createAzimuthRingTexture('rgba(222, 174, 98, 0.90)'));

  const ringGeo = reg(new THREE.PlaneGeometry(1, 1));
  const ringConfigs = [
    { x: -1.4, size: 7.4, tex: bronzeRingTex, speed: 0.65, mul: 1.45 },
    { x: 1.2, size: 6.2, tex: tealRingTex, speed: -0.95, mul: 1.65 },
    { x: 3.15, size: 4.5, tex: tealRingTex, speed: 1.35, mul: 1.85 },
  ];
  const azimuthRings: Array<{ mesh: THREE.Mesh; speed: number; baseSize: number }> = [];
  for (const cfg of ringConfigs) {
    const mat = reg(
      new THREE.MeshBasicMaterial({
        map: cfg.tex,
        color: new THREE.Color(0xffffff).multiplyScalar(cfg.mul),
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(cfg.x, 1.55, -0.85);
    mesh.rotation.y = Math.PI / 2;
    mesh.scale.setScalar(cfg.size);
    domainGroup.add(mesh);
    azimuthRings.push({ mesh, speed: cfg.speed, baseSize: cfg.size });
  }

  // 5. Overhead Ballistic Calculation Arcs converging toward straight firing vector (3 DC)
  const arcCurves: Array<{
    line: THREE.Line;
    geo: THREE.BufferGeometry;
    heightScale: number;
    zOffset: number;
  }> = [];
  const arcConfigs = [
    { heightScale: 2.8, zOffset: 0.0, color: '#56ECE0' },
    { heightScale: 2.1, zOffset: 1.35, color: '#D8AC62' },
    { heightScale: 2.1, zOffset: -1.35, color: '#D8AC62' },
  ];
  const ARC_SEGMENTS = 28;
  for (const cfg of arcConfigs) {
    const posArr = new Float32Array((ARC_SEGMENTS + 1) * 3);
    const geo = reg(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const mat = reg(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(cfg.color).multiplyScalar(1.4),
        transparent: true,
        opacity: 0.88,
      }),
    );
    const line = new THREE.Line(geo, mat);
    domainGroup.add(line);
    arcCurves.push({ line, geo, heightScale: cfg.heightScale, zOffset: cfg.zOffset });
  }

  // 6. Floating Zero-Gravity Blueprint Telemetry Data Cubes (1 DC)
  const dustGeo = reg(new RoundedBoxGeometry(0.11, 0.11, 0.11, 1, 0.02));
  const dustMat = reg(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  const dustInst = new THREE.InstancedMesh(dustGeo, dustMat, CUBE_DUST_COUNT);
  dustInst.frustumCulled = false;
  const dustSeeds: DustSeed[] = [];
  for (let i = 0; i < CUBE_DUST_COUNT; i += 1) {
    const isGold = i % 4 === 0;
    dustSeeds.push({
      x: -7.5 + rng() * 16.5,
      y: 0.4 + rng() * 5.2,
      z: -0.85 + (rng() - 0.5) * 10.5,
      size: 0.45 + rng() * 1.05,
      speed: 0.4 + rng() * 0.9,
      spin: (rng() - 0.5) * 3.5,
      isGold,
    });
    dustInst.setColorAt(
      i,
      isGold
        ? new THREE.Color('#DFB062').multiplyScalar(1.5)
        : new THREE.Color('#56ECE0').multiplyScalar(1.6),
    );
  }
  if (dustInst.instanceColor) dustInst.instanceColor.needsUpdate = true;
  domainGroup.add(dustInst);

  // 7. Reality Shatter Sharp Polygonal Glass-Grid Crystal Shards (1 DC on separate shatterGroup!)
  const shatterTex = reg(createShatterShardTexture());
  const shardShape = new THREE.Shape();
  shardShape.moveTo(-0.34, -0.18);
  shardShape.lineTo(0.42, -0.06);
  shardShape.lineTo(0.12, 0.44);
  shardShape.lineTo(-0.26, 0.22);
  shardShape.closePath();
  const shatterGeo = reg(new THREE.ShapeGeometry(shardShape));
  const shatterMat = reg(
    new THREE.MeshBasicMaterial({
      map: shatterTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shatterInst = new THREE.InstancedMesh(shatterGeo, shatterMat, SHATTER_SHARD_COUNT);
  shatterInst.frustumCulled = false;

  const shatterSeeds: ShatterSeed[] = [];
  for (let i = 0; i < SHATTER_SHARD_COUNT; i += 1) {
    const a = (i / SHATTER_SHARD_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    // Ring-biased burst around perimeter so Rail-Hound & 4,920 stay razor-clean in center!
    const rad = 1.65 + rng() * 2.2;
    const spd = 5.4 + rng() * 8.2;
    const isBronze = i % 4 === 0;
    shatterSeeds.push({
      ox: Math.cos(a) * rad,
      oy: 0.65 + rng() * 2.4,
      oz: Math.sin(a) * rad,
      vx: Math.cos(a) * spd,
      vy: 1.8 + rng() * 4.2,
      vz: Math.sin(a) * spd,
      rx: (rng() - 0.5) * 11,
      ry: (rng() - 0.5) * 11,
      rz: (rng() - 0.5) * 11,
      sx: 0.48 + rng() * 0.92,
      sy: 0.42 + rng() * 0.86,
      isBronze,
    });
    shatterInst.setColorAt(
      i,
      isBronze
        ? new THREE.Color('#E2B468').multiplyScalar(1.35)
        : new THREE.Color('#6AF2E6').multiplyScalar(1.35),
    );
  }
  if (shatterInst.instanceColor) shatterInst.instanceColor.needsUpdate = true;
  shatterGroup.add(shatterInst);

  let activeParticles = 0;

  const updateDomain = (
    domainElapsed: number,
    convergence: number,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    reducedEffects: boolean,
  ) => {
    let count = 0;
    const conv = THREE.MathUtils.clamp(convergence, 0, 1);
    const enterEase = 1 - Math.pow(1 - THREE.MathUtils.clamp(domainElapsed / 0.45, 0, 1), 3);

    // Pylons rise smoothly from blueprint floor
    for (let i = 0; i < PYLON_COUNT; i += 1) {
      const s = pylonSeeds[i];
      const bob = Math.sin(domainElapsed * s.driftSpeed + s.phase) * 0.28;
      const h = s.height * (0.25 + enterEase * 0.75);
      const yCenter = s.baseY + bob + h * 0.5 - 1.2;

      dummy.position.set(s.x, yCenter, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s.width, h, s.width);
      dummy.updateMatrix();
      pylonInst.setMatrixAt(i, dummy.matrix);

      // Glowing measurement cap near top of each pylon
      dummy.position.set(s.x, yCenter + h * 0.36, s.z);
      dummy.scale.set(s.width * 1.08, 0.14, s.width * 1.08);
      dummy.updateMatrix();
      pylonBandInst.setMatrixAt(i, dummy.matrix);
    }
    pylonInst.instanceMatrix.needsUpdate = true;
    pylonBandInst.instanceMatrix.needsUpdate = true;

    // Giant Azimuth Rings rotate and constrict tight during convergence
    for (let i = 0; i < azimuthRings.length; i += 1) {
      const r = azimuthRings[i];
      const tightScale = r.baseSize * (1.12 - enterEase * 0.12) * (1 - conv * 0.34);
      r.mesh.scale.setScalar(tightScale);
      r.mesh.rotation.z = domainElapsed * r.speed * (1 + conv * 1.6);
    }

    // Overhead Ballistic Arcs flatten down onto the zero-point firing vector as conv -> 1!
    const startX = casterPos.x + 1.1;
    const startY = 1.28;
    const endX = targetPos.x;
    const endY = 0.92;
    const zBase = (casterPos.z + targetPos.z) * 0.5;
    const flatten = 1 - conv * 0.92;

    for (const arc of arcCurves) {
      const posAttr = arc.geo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k <= ARC_SEGMENTS; k += 1) {
        const u = k / ARC_SEGMENTS;
        const arch = Math.sin(u * Math.PI);
        const px = THREE.MathUtils.lerp(startX, endX, u);
        const py = THREE.MathUtils.lerp(startY, endY, u) + arch * arc.heightScale * flatten;
        const pz = zBase + arch * arc.zOffset * flatten;
        posAttr.setXYZ(k, px, py, pz);
      }
      posAttr.needsUpdate = true;
    }

    // Suspended zero-gravity blueprint cubes
    const dustLimit = reducedEffects ? Math.floor(CUBE_DUST_COUNT * 0.4) : CUBE_DUST_COUNT;
    for (let i = 0; i < CUBE_DUST_COUNT; i += 1) {
      if (i >= dustLimit) {
        dustInst.setMatrixAt(i, zeroMat);
        continue;
      }
      const s = dustSeeds[i];
      const y = ((s.y + domainElapsed * s.speed) % 5.6) + 0.3;
      dummy.position.set(s.x, y, s.z);
      dummy.rotation.set(domainElapsed * s.spin, domainElapsed * s.spin * 0.7, 0);
      dummy.scale.setScalar(s.size * enterEase);
      dummy.updateMatrix();
      dustInst.setMatrixAt(i, dummy.matrix);
      count += 1;
    }
    dustInst.instanceMatrix.needsUpdate = true;

    activeParticles = count;
  };

  const updateShatter = (shatterAge: number, origin: THREE.Vector3, reducedEffects: boolean) => {
    if (shatterAge < 0 || shatterAge > 0.72) {
      shatterGroup.visible = false;
      return;
    }
    shatterGroup.visible = true;
    const life = shatterAge / 0.72;
    const limit = reducedEffects ? Math.floor(SHATTER_SHARD_COUNT * 0.35) : SHATTER_SHARD_COUNT;
    let count = 0;

    for (let i = 0; i < SHATTER_SHARD_COUNT; i += 1) {
      if (i >= limit) {
        shatterInst.setMatrixAt(i, zeroMat);
        continue;
      }
      const s = shatterSeeds[i];
      const px = origin.x + s.ox + s.vx * shatterAge;
      const py = Math.max(0.05, origin.y + s.oy + s.vy * shatterAge - 0.5 * 9.5 * shatterAge * shatterAge);
      const pz = origin.z + s.oz + s.vz * shatterAge;
      const fade = Math.max(0.01, 1 - Math.pow(life, 1.5));

      dummy.position.set(px, py, pz);
      dummy.rotation.set(s.rx * shatterAge, s.ry * shatterAge, s.rz * shatterAge);
      dummy.scale.set(s.sx * fade, s.sy * fade, 1);
      dummy.updateMatrix();
      shatterInst.setMatrixAt(i, dummy.matrix);
      count += 1;
    }
    shatterInst.instanceMatrix.needsUpdate = true;
    shatterMat.opacity = Math.max(0, (1 - life) * 0.72);
    activeParticles = Math.max(activeParticles, count);
  };

  const reset = () => {
    domainGroup.visible = false;
    shatterGroup.visible = false;
    activeParticles = 0;
  };

  return {
    domainGroup,
    shatterGroup,
    updateDomain,
    updateShatter,
    getActiveParticleCount: () => activeParticles,
    reset,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
