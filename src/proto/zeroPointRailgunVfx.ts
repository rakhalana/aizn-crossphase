import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../data/palette';
import { SKILL_TIMING, ULTIMATE_TIMING, type ProtoActionKind } from './protoTypes';

/**
 * Choreographed VFX System v2 (Kaelen Geometric / Holographic Voxel Language):
 * Supports BOTH:
 * - 'skill'    ("Rail Trajectory", 2.10s): Crisp grounded rail shot & impact burst in Axiom Yard.
 * - 'ultimate' ("Zero-Point Railgun", 4.80s): Mechanical lever spark burst -> Domain Overclock
 *               vortex cubes -> colossal widened multi-ring plasma rail corridor -> multi-hit
 *               sparks -> Reality-Shatter finisher crater -> calibrated barrel-height cooling steam!
 */

const CHARGE_CUBE_COUNT = 42;
const SHARD_COUNT = 80;
const MUZZLE_SPARK_COUNT = 18;
const STEAM_COUNT = 20;
const RETICLE_RING_COUNT = 3;
const TUNNEL_RING_COUNT = 6;

interface ChargeSeed {
  angle: number;
  radius: number;
  yOff: number;
  delay: number;
  size: number;
  spin: number;
}

interface ShardSeed {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  size: number;
  isHot: boolean;
}

interface SteamSeed {
  side: number;
  zOff: number;
  driftX: number;
  riseY: number;
  delay: number;
  size: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createFloorGridTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(72, 224, 210, 0.88)';
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 12);
    ctx.lineTo(x, h - 12);
    ctx.stroke();
  }
  for (let y = 16; y <= h - 16; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(220, 250, 246, 0.96)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5 - 38);
  ctx.lineTo(w, h * 0.5 - 38);
  ctx.moveTo(0, h * 0.5 + 38);
  ctx.lineTo(w, h * 0.5 + 38);
  ctx.stroke();

  ctx.lineWidth = 4;
  for (let cx = 48; cx < w - 32; cx += 64) {
    ctx.beginPath();
    ctx.moveTo(cx - 12, h * 0.5 - 18);
    ctx.lineTo(cx + 8, h * 0.5);
    ctx.lineTo(cx - 12, h * 0.5 + 18);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createImpactCrackTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const scorch = ctx.createRadialGradient(cx, cy, 8, cx, cy, 210);
  scorch.addColorStop(0, 'rgba(18, 26, 34, 0.92)');
  scorch.addColorStop(0.42, 'rgba(24, 48, 52, 0.62)');
  scorch.addColorStop(1, 'rgba(24, 48, 52, 0)');
  ctx.fillStyle = scorch;
  ctx.fillRect(0, 0, size, size);

  const rng = seededRand(907);
  for (let i = 0; i < 12; i += 1) {
    const baseAngle = (i / 12) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    let x = cx;
    let y = cy;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(112, 244, 232, 0.95)' : 'rgba(235, 250, 248, 0.9)';
    ctx.lineWidth = i % 3 === 0 ? 5.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 1; s <= 5; s += 1) {
      const r = s * 38 + rng() * 14;
      const a = baseAngle + (rng() - 0.5) * 0.22;
      x = cx + Math.cos(a) * r;
      y = cy + Math.sin(a) * r;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(72, 224, 210, 0.78)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let k = 0; k <= 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    const rx = cx + Math.cos(a) * 112;
    const ry = cy + Math.sin(a) * 112;
    if (k === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface ZeroPointRailgunVfxHandle {
  group: THREE.Group;
  getActiveParticleCount: () => number;
  reset: () => void;
  updateAtTime: (
    actionKind: ProtoActionKind,
    t: number,
    casterPos: THREE.Vector3,
    muzzlePos: THREE.Vector3,
    leverPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    reducedEffects: boolean,
  ) => void;
  dispose: () => void;
}

export function createZeroPointRailgunVfx(): ZeroPointRailgunVfxHandle {
  const group = new THREE.Group();
  group.name = 'zero_point_railgun_vfx';
  const disposables: Array<{ dispose: () => void }> = [];
  const register = <T extends { dispose: () => void }>(r: T): T => {
    disposables.push(r);
    return r;
  };

  const rng = seededRand(2026);
  const dummy = new THREE.Object3D();
  const dirVec = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const quatTmp = new THREE.Quaternion();
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  // 1. Caster Ground Hex Emblem
  const hexGeo = register(new THREE.RingGeometry(0.95, 1.32, 6));
  const hexMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#44DED0').multiplyScalar(1.8),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const hexMesh = new THREE.Mesh(hexGeo, hexMat);
  hexMesh.rotation.x = -Math.PI / 2;
  hexMesh.visible = false;
  group.add(hexMesh);

  // 1b. Mechanical Lever Lock Spark Ring (flashes tightly around chargeLever on rack clack!)
  const leverSparkGeo = register(new THREE.RingGeometry(0.06, 0.14, 6));
  const leverSparkMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E8C070').multiplyScalar(2.2),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const leverSparkMesh = new THREE.Mesh(leverSparkGeo, leverSparkMat);
  leverSparkMesh.visible = false;
  group.add(leverSparkMesh);

  // 2. Instanced Luminous Charge Cubes spiraling into Railgun Barrel (1 DC)
  const cubeGeo = register(new RoundedBoxGeometry(0.14, 0.14, 0.14, 1, 0.02));
  const chargeMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#56EAE0').multiplyScalar(2.2),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const chargeInst = new THREE.InstancedMesh(cubeGeo, chargeMat, CHARGE_CUBE_COUNT);
  chargeInst.frustumCulled = false;
  chargeInst.visible = false;
  group.add(chargeInst);

  const chargeSeeds: ChargeSeed[] = Array.from({ length: CHARGE_CUBE_COUNT }).map((_, i) => ({
    angle: (i / CHARGE_CUBE_COUNT) * Math.PI * 6 + rng() * 0.6,
    radius: 0.85 + rng() * 1.55,
    yOff: (rng() - 0.5) * 1.25,
    delay: (i / CHARGE_CUBE_COUNT) * 0.72,
    size: 0.45 + rng() * 0.9,
    spin: (rng() - 0.5) * 8.0,
  }));

  // 3. Holographic Trajectory Laser + Sweeping Floor Firing Grid
  const laserGeo = register(new THREE.CylinderGeometry(0.018, 0.018, 1, 6));
  const laserMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#58EFE2').multiplyScalar(2.4),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const laserMesh = new THREE.Mesh(laserGeo, laserMat);
  laserMesh.visible = false;
  group.add(laserMesh);

  const gridTex = register(createFloorGridTexture());
  const gridGeo = register(new THREE.PlaneGeometry(1, 3.0));
  const gridMat = register(
    new THREE.MeshBasicMaterial({
      map: gridTex,
      color: new THREE.Color('#56EAE0').multiplyScalar(1.55),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const gridMesh = new THREE.Mesh(gridGeo, gridMat);
  gridMesh.rotation.x = -Math.PI / 2;
  gridMesh.visible = false;
  group.add(gridMesh);

  // 4. Triple Rotating Holographic Target Lock-On Reticle Rings
  const reticleGeo = register(new THREE.RingGeometry(0.68, 0.78, 6));
  const reticleMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#6AF2E6').multiplyScalar(2.2),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const reticleMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < RETICLE_RING_COUNT; i += 1) {
    const r = new THREE.Mesh(reticleGeo, reticleMat);
    r.visible = false;
    group.add(r);
    reticleMeshes.push(r);
  }

  // 5. Multi-Layer Zero-Point Rail Beam + Muzzle Shock Cone + Accelerator Tunnel Shock Rings (1 InstancedMesh!)
  const beamCoreGeo = register(new THREE.CylinderGeometry(0.12, 0.11, 1, 10));
  const beamCoreMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F7FBFC').multiplyScalar(2.3),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  beamCore.visible = false;
  group.add(beamCore);

  const beamOuterGeo = register(new THREE.CylinderGeometry(0.32, 0.27, 1, 12, 1, true));
  const beamOuterMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#2FC4B6').multiplyScalar(1.55),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const beamOuter = new THREE.Mesh(beamOuterGeo, beamOuterMat);
  beamOuter.visible = false;
  group.add(beamOuter);

  const muzzleConeGeo = register(new THREE.ConeGeometry(0.72, 1.45, 6, 1, true));
  const muzzleConeMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#80ECE2').multiplyScalar(1.65),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const muzzleCone = new THREE.Mesh(muzzleConeGeo, muzzleConeMat);
  muzzleCone.visible = false;
  group.add(muzzleCone);

  // Crisp 3D Muzzle Flash Hot Core + Expanding Shock Ring + Muzzle Spark Jet (gives Skill & Ult unmistakable barrel punch!)
  const muzzleCoreGeo = register(new THREE.OctahedronGeometry(0.36, 0));
  const muzzleCoreMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFF8E4').multiplyScalar(2.4),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const muzzleCore = new THREE.Mesh(muzzleCoreGeo, muzzleCoreMat);
  muzzleCore.visible = false;
  group.add(muzzleCore);

  const muzzleRingGeo = register(new THREE.RingGeometry(0.32, 0.54, 6));
  const muzzleRingMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#8CF8EC').multiplyScalar(2.1),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const muzzleRing = new THREE.Mesh(muzzleRingGeo, muzzleRingMat);
  muzzleRing.visible = false;
  group.add(muzzleRing);

  const sparkGeo = register(new THREE.BoxGeometry(0.055, 0.055, 0.34));
  const sparkMat = register(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const muzzleSparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MUZZLE_SPARK_COUNT);
  muzzleSparkInst.frustumCulled = false;
  muzzleSparkInst.visible = false;
  const muzzleSparkSeeds = Array.from({ length: MUZZLE_SPARK_COUNT }).map((_, i) => {
    const a = (i / MUZZLE_SPARK_COUNT) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const spread = 0.25 + rng() * 0.55;
    const speed = 5.8 + rng() * 6.5;
    muzzleSparkInst.setColorAt(
      i,
      new THREE.Color(i % 3 === 0 ? '#FFE29C' : i % 2 === 0 ? '#6AF4E6' : '#FFFFFF').multiplyScalar(1.8),
    );
    return { a, spread, speed, len: 0.7 + rng() * 0.9 };
  });
  if (muzzleSparkInst.instanceColor) muzzleSparkInst.instanceColor.needsUpdate = true;
  group.add(muzzleSparkInst);

  // Accelerator Mach Rings firing along the beam axis during Ultimate blast (1 DC!)
  const tunnelRingGeo = register(new THREE.RingGeometry(0.55, 0.72, 6));
  const tunnelRingMat = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#D8B062').multiplyScalar(1.75),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const tunnelRingInst = new THREE.InstancedMesh(tunnelRingGeo, tunnelRingMat, TUNNEL_RING_COUNT);
  tunnelRingInst.frustumCulled = false;
  tunnelRingInst.visible = false;
  group.add(tunnelRingInst);

  // 6. Crisp Geometric Hex Impact Shockwave Rings + Floor Fracture Decal
  const shockGeo = register(new THREE.RingGeometry(0.74, 0.9, 6));
  const shockMat1 = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#70EFE2').multiplyScalar(1.65),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shockMat2 = register(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#2DBBB0').multiplyScalar(1.55),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const shockVertical = new THREE.Mesh(shockGeo, shockMat1);
  shockVertical.visible = false;
  const shockFloor = new THREE.Mesh(shockGeo, shockMat2);
  shockFloor.rotation.x = -Math.PI / 2;
  shockFloor.visible = false;
  group.add(shockVertical, shockFloor);

  const crackTex = register(createImpactCrackTexture());
  const crackGeo = register(new THREE.PlaneGeometry(5.6, 5.6));
  const crackMat = register(
    new THREE.MeshBasicMaterial({
      map: crackTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const crackMesh = new THREE.Mesh(crackGeo, crackMat);
  crackMesh.rotation.x = -Math.PI / 2;
  crackMesh.visible = false;
  group.add(crackMesh);

  // 7. Instanced Impact Cube Shards & Debris Burst (1 DC)
  const shardMat = register(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
  );
  const shardInst = new THREE.InstancedMesh(cubeGeo, shardMat, SHARD_COUNT);
  shardInst.frustumCulled = false;
  shardInst.visible = false;
  const shardSeeds: ShardSeed[] = Array.from({ length: SHARD_COUNT }).map((_, i) => {
    const a = rng() * Math.PI * 2;
    const speed = 3.2 + rng() * 7.2;
    const isHot = i % 3 !== 0;
    shardInst.setColorAt(
      i,
      isHot
        ? new THREE.Color(i % 4 === 0 ? '#DFB468' : i % 2 === 0 ? '#4ADED0' : '#EBF9F7').multiplyScalar(1.45)
        : new THREE.Color(PALETTE.axiom.slateMid),
    );
    return {
      vx: Math.cos(a) * speed + 1.8,
      vy: 1.8 + rng() * 5.4,
      vz: Math.sin(a) * speed,
      rx: (rng() - 0.5) * 14,
      ry: (rng() - 0.5) * 14,
      size: 0.45 + rng() * 1.18,
      isHot,
    };
  });
  if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
  group.add(shardInst);

  // 8. Instanced Cooling Steam Puffs venting cleanly AT BARREL HEIGHT during Recoil (1 DC)
  const steamGeo = register(new RoundedBoxGeometry(0.16, 0.16, 0.16, 1, 0.05));
  const steamMat = register(
    new THREE.MeshBasicMaterial({
      color: '#D8E3E8',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_COUNT);
  steamInst.frustumCulled = false;
  steamInst.visible = false;
  group.add(steamInst);

  const steamSeeds: SteamSeed[] = Array.from({ length: STEAM_COUNT }).map((_, i) => ({
    side: i % 2 === 0 ? 1 : -1,
    zOff: (rng() - 0.5) * 0.32,
    driftX: (rng() - 0.5) * 0.42,
    riseY: 0.42 + rng() * 0.52, // stays cleanly framed near barrel vents!
    delay: (i / STEAM_COUNT) * 0.34,
    size: 0.45 + rng() * 0.72,
  }));

  let activeParticles = 0;

  const reset = () => {
    activeParticles = 0;
    hexMesh.visible = false;
    leverSparkMesh.visible = false;
    chargeInst.visible = false;
    laserMesh.visible = false;
    gridMesh.visible = false;
    reticleMeshes.forEach((r) => {
      r.visible = false;
    });
    beamCore.visible = false;
    beamOuter.visible = false;
    muzzleCone.visible = false;
    muzzleCore.visible = false;
    muzzleRing.visible = false;
    muzzleSparkInst.visible = false;
    tunnelRingInst.visible = false;
    shockVertical.visible = false;
    shockFloor.visible = false;
    crackMesh.visible = false;
    shardInst.visible = false;
    steamInst.visible = false;
  };

  const updateAtTime = (
    actionKind: ProtoActionKind,
    t: number,
    casterPos: THREE.Vector3,
    muzzlePos: THREE.Vector3,
    leverPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    reducedEffects: boolean,
  ) => {
    let count = 0;
    const isUlt = actionKind === 'ultimate';
    const particleBudgetScale = reducedEffects ? 0.35 : 1.0;

    // Unified phase timings derived from either SKILL_TIMING or ULTIMATE_TIMING (v2.1: 6.80s!)
    const chargeStart = isUlt ? ULTIMATE_TIMING.domainEnter : 0.08;
    const aimStart = isUlt ? ULTIMATE_TIMING.aimCorridor - 0.1 : SKILL_TIMING.aim;
    const silenceStart = isUlt ? ULTIMATE_TIMING.silenceGap : SKILL_TIMING.silenceGap;
    const fireTime = isUlt ? ULTIMATE_TIMING.fire : SKILL_TIMING.fire;
    const beamDur = isUlt ? 1.22 : 0.44;
    const impactTime = isUlt ? ULTIMATE_TIMING.domainShatter : SKILL_TIMING.impact;
    const preImpactTime = isUlt ? ULTIMATE_TIMING.impactDomain : SKILL_TIMING.impact;
    const recoilTime = isUlt ? ULTIMATE_TIMING.recoil : SKILL_TIMING.recoil;
    const finishTime = isUlt ? ULTIMATE_TIMING.finish : SKILL_TIMING.finish;

    // A. Caster Ground Hex Sigil (for Ultimate, starts cleanly after Splash finishes!)
    const hexStart = isUlt ? ULTIMATE_TIMING.splashEnd : 0.02;
    if (t >= hexStart && t < fireTime + 0.2) {
      hexMesh.visible = true;
      hexMesh.position.set(casterPos.x, 0.032, casterPos.z);
      const grow = THREE.MathUtils.clamp((t - hexStart) / 0.45, 0, 1);
      const fade = t > fireTime - 0.1 ? THREE.MathUtils.clamp((fireTime + 0.2 - t) / 0.3, 0, 1) : 1;
      const sc = (isUlt ? 0.85 : 0.6) + grow * (isUlt ? 1.55 : 1.05);
      hexMesh.scale.set(sc, sc, 1);
      hexMesh.rotation.z = t * 1.15;
      hexMat.opacity = 0.76 * fade;
      count += 1;
    } else {
      hexMesh.visible = false;
    }

    // A2. Mechanical Lever Lock Spark Ring (Ultimate Beat 2: 0.48s after Splash ends!)
    const leverSparkStart = ULTIMATE_TIMING.leverCloseup + 0.48;
    if (isUlt && t >= leverSparkStart && t < leverSparkStart + 0.38) {
      const lu = (t - leverSparkStart) / 0.38;
      leverSparkMesh.visible = true;
      leverSparkMesh.position.copy(leverPos);
      leverSparkMesh.rotation.set(0, Math.PI * 0.25, lu * 3.8);
      leverSparkMesh.scale.setScalar(0.5 + lu * 2.4);
      leverSparkMat.opacity = (1 - lu) * (reducedEffects ? 0.55 : 0.96);
      count += 1;
    } else {
      leverSparkMesh.visible = false;
    }

    // B. Spiraling Charge Energy Cubes
    if (t >= chargeStart && t < fireTime - 0.05) {
      chargeInst.visible = true;
      const activeLimit = Math.max(8, Math.floor(CHARGE_CUBE_COUNT * particleBudgetScale));
      const beatAge = t - chargeStart;
      const windowDur = Math.max(0.45, fireTime - chargeStart);
      for (let i = 0; i < CHARGE_CUBE_COUNT; i += 1) {
        if (i >= activeLimit) {
          chargeInst.setMatrixAt(i, zeroMatrix);
          continue;
        }
        const seed = chargeSeeds[i];
        const localT = (beatAge - seed.delay * (windowDur / 1.2)) / (windowDur * 0.65);
        if (localT < 0 || localT > 1) {
          chargeInst.setMatrixAt(i, zeroMatrix);
          continue;
        }
        const ease = 1 - Math.pow(1 - localT, 3);
        const r = seed.radius * (isUlt ? 1.2 : 0.85) * (1 - ease);
        const ang = seed.angle + ease * 4.2;
        dummy.position.set(
          muzzlePos.x + Math.cos(ang) * r * 0.75,
          muzzlePos.y + seed.yOff * (1 - ease) + Math.sin(ang) * r * 0.45,
          muzzlePos.z + Math.sin(ang) * r,
        );
        dummy.rotation.set(seed.spin * localT, seed.spin * 0.8 * localT, seed.spin * 0.5 * localT);
        const sc = seed.size * Math.sin(localT * Math.PI);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        chargeInst.setMatrixAt(i, dummy.matrix);
        count += 1;
      }
      chargeInst.instanceMatrix.needsUpdate = true;
    } else {
      chargeInst.visible = false;
    }

    // C. Aiming Trajectory Hologram + Floor Firing Grid + Lock-On Reticles
    const targetAimPoint = new THREE.Vector3(targetPos.x, targetPos.y + 0.88, targetPos.z);
    if (t >= aimStart && t < fireTime + 0.04) {
      const aimSpan = Math.max(0.25, fireTime - aimStart);
      const aimU = THREE.MathUtils.clamp((t - aimStart) / aimSpan, 0, 1);
      const silencePulse = t >= silenceStart ? 1.45 : 1.0;

      dirVec.subVectors(targetAimPoint, muzzlePos);
      const dist = Math.max(0.2, dirVec.length());
      laserMesh.visible = true;
      laserMesh.position.copy(muzzlePos).addScaledVector(dirVec, 0.5);
      quatTmp.setFromUnitVectors(upAxis, dirVec.clone().normalize());
      laserMesh.quaternion.copy(quatTmp);
      laserMesh.scale.set(silencePulse, dist, silencePulse);
      laserMat.opacity = 0.9;

      const floorSpan = Math.max(1, targetPos.x - casterPos.x);
      gridMesh.visible = true;
      gridMesh.position.set(
        (casterPos.x + targetPos.x) * 0.5,
        0.036,
        (casterPos.z + targetPos.z) * 0.5,
      );
      gridMesh.scale.set(floorSpan * Math.min(1, aimU * 1.45), 1, 1);
      gridMat.opacity = Math.min(0.84, aimU * 1.2) * (t >= silenceStart ? 1.15 : 0.9);

      reticleMeshes.forEach((rm, idx) => {
        rm.visible = true;
        const shrink = THREE.MathUtils.lerp(2.3 + idx * 0.45, 0.7 + idx * 0.22, Math.min(1, aimU * 1.18));
        rm.position.set(targetAimPoint.x - 0.65 - idx * 0.28, targetAimPoint.y, targetAimPoint.z);
        rm.rotation.set(0, Math.PI / 2, t * (idx % 2 === 0 ? 3.5 : -2.8) + idx);
        rm.scale.setScalar(shrink);
        count += 1;
      });
      reticleMat.opacity = 0.92;
      count += 2;
    } else {
      laserMesh.visible = false;
      gridMesh.visible = false;
      reticleMeshes.forEach((rm) => {
        rm.visible = false;
      });
    }

    // D. Multi-Layer Zero-Point Rail Beam (+ Mach Accelerator Rings in Ultimate!)
    if (t >= fireTime && t < fireTime + beamDur) {
      const fireAge = t - fireTime;
      const lifeU = THREE.MathUtils.clamp(fireAge / beamDur, 0, 1);
      const beamScale = isUlt ? 1.12 : 0.88;
      const thick =
        (lifeU < 0.14
          ? THREE.MathUtils.lerp(0.6, 1.38, lifeU / 0.14)
          : lifeU < 0.78 && isUlt
            ? 1.16 + Math.sin(fireAge * 38) * 0.08
            : 1.16 * (1 - Math.max(0, lifeU - (isUlt ? 0.78 : 0.14)) / (isUlt ? 0.22 : 0.86))) * beamScale;

      const extendTarget = targetAimPoint.clone().add(new THREE.Vector3(isUlt ? 3.2 : 2.0, 0, 0));
      dirVec.subVectors(extendTarget, muzzlePos);
      const dist = Math.max(0.5, dirVec.length());
      const normDir = dirVec.clone().normalize();
      quatTmp.setFromUnitVectors(upAxis, normDir);

      beamCore.visible = true;
      beamCore.position.copy(muzzlePos).addScaledVector(dirVec, 0.5);
      beamCore.quaternion.copy(quatTmp);
      beamCore.scale.set(thick, dist, thick);
      beamCoreMat.opacity = Math.max(0, 1 - Math.pow(lifeU, isUlt ? 2.4 : 1.1) * 0.92);

      beamOuter.visible = true;
      beamOuter.position.copy(beamCore.position);
      beamOuter.quaternion.copy(quatTmp);
      beamOuter.scale.set(thick * 1.48, dist, thick * 1.48);
      beamOuterMat.opacity = (reducedEffects ? 0.45 : 0.88) * (1 - Math.pow(lifeU, isUlt ? 2.0 : 1.0));

      muzzleCone.visible = fireAge < 0.28;
      if (muzzleCone.visible) {
        const mcU = fireAge / 0.28;
        muzzleCone.position.copy(muzzlePos).addScaledVector(normDir, 0.58 + mcU * 0.35);
        muzzleCone.quaternion.copy(quatTmp);
        muzzleCone.scale.set(
          (isUlt ? 0.95 : 0.76) + mcU * (isUlt ? 1.85 : 1.55),
          (isUlt ? 1.0 : 0.92) + mcU * 0.9,
          (isUlt ? 0.95 : 0.76) + mcU * (isUlt ? 1.85 : 1.55),
        );
        muzzleConeMat.opacity = (1 - mcU) * (reducedEffects ? 0.5 : 0.95);
      }

      // Blazing 3D Muzzle Flash Core + Shock Ring (sharp crisp burst right at barrel tip!)
      if (fireAge < 0.16) {
        const mfU = fireAge / 0.16;
        muzzleCore.visible = true;
        muzzleCore.position.copy(muzzlePos).addScaledVector(normDir, 0.16);
        muzzleCore.quaternion.copy(quatTmp);
        const corePop = 1.35 * (1 - mfU * 0.65);
        muzzleCore.scale.set(corePop, corePop * 2.2, corePop);
        muzzleCoreMat.opacity = (1 - mfU) * (reducedEffects ? 0.45 : 0.98);

        muzzleRing.visible = true;
        muzzleRing.position.copy(muzzlePos).addScaledVector(normDir, 0.22 + mfU * 0.48);
        muzzleRing.rotation.set(0, Math.PI / 2, fireAge * 8.0);
        muzzleRing.scale.setScalar((isUlt ? 0.8 : 0.62) + mfU * (isUlt ? 3.2 : 2.55));
        muzzleRingMat.opacity = (1 - mfU) * (reducedEffects ? 0.45 : 0.95);
        count += 2;
      } else {
        muzzleCore.visible = false;
        muzzleRing.visible = false;
      }

      // High-velocity Muzzle Blast Sparks spraying cleanly out of the barrel!
      if (fireAge < 0.24 && !reducedEffects) {
        const spU = fireAge / 0.24;
        muzzleSparkInst.visible = true;
        const limit = Math.max(6, Math.floor(MUZZLE_SPARK_COUNT * particleBudgetScale));
        for (let i = 0; i < MUZZLE_SPARK_COUNT; i += 1) {
          if (i >= limit) {
            muzzleSparkInst.setMatrixAt(i, zeroMatrix);
            continue;
          }
          const s = muzzleSparkSeeds[i];
          const fwd = 0.25 + s.speed * fireAge;
          const radial = s.spread * fwd * 0.72;
          const vx = normDir.x * fwd;
          const vy = normDir.y * fwd + Math.sin(s.a) * radial;
          const vz = normDir.z * fwd + Math.cos(s.a) * radial;
          dummy.position.set(muzzlePos.x + vx, muzzlePos.y + vy, muzzlePos.z + vz);
          dummy.lookAt(muzzlePos.x + vx * 2, muzzlePos.y + vy * 2, muzzlePos.z + vz * 2);
          const fade = Math.max(0.01, 1 - spU);
          dummy.scale.set(fade, fade, s.len * (0.65 + fade * 0.8));
          dummy.updateMatrix();
          muzzleSparkInst.setMatrixAt(i, dummy.matrix);
          count += 1;
        }
        muzzleSparkInst.instanceMatrix.needsUpdate = true;
        sparkMat.opacity = (1 - spU) * 0.96;
      } else {
        muzzleSparkInst.visible = false;
      }

      // Mach Accelerator Bronze/Teal Rings racing down the firing corridor during Ultimate!
      if (isUlt) {
        tunnelRingInst.visible = true;
        for (let i = 0; i < TUNNEL_RING_COUNT; i += 1) {
          const frac = ((i / TUNNEL_RING_COUNT) + fireAge * 1.8) % 1;
          dummy.position.copy(muzzlePos).addScaledVector(dirVec, 0.1 + frac * 0.78);
          dummy.rotation.set(0, Math.PI / 2, fireAge * 4.5 + i);
          const sc = 0.7 + Math.sin(frac * Math.PI) * 1.35;
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          tunnelRingInst.setMatrixAt(i, dummy.matrix);
          count += 1;
        }
        tunnelRingInst.instanceMatrix.needsUpdate = true;
        tunnelRingMat.opacity = (1 - lifeU) * (reducedEffects ? 0.45 : 0.86);
      } else {
        tunnelRingInst.visible = false;
      }
      count += 3;
    } else {
      beamCore.visible = false;
      beamOuter.visible = false;
      muzzleCone.visible = false;
      muzzleCore.visible = false;
      muzzleRing.visible = false;
      muzzleSparkInst.visible = false;
      tunnelRingInst.visible = false;
    }

    // E. Impact Detonation (Ultimate fires BOTH domain multi-hit shock AND Reality-Shatter finisher crater!)
    const activeImpactOrigin =
      isUlt && t >= impactTime ? impactTime : t >= preImpactTime ? preImpactTime : -1;
    if (activeImpactOrigin >= 0 && t < recoilTime + 0.45) {
      const impAge = t - activeImpactOrigin;
      const isFinisher = !isUlt || t >= impactTime;

      if (impAge < 0.76) {
        const sU = impAge / 0.76;
        const sEase = 1 - Math.pow(1 - sU, 3);
        const mult = isUlt && isFinisher ? 1.38 : 1.0;
        shockVertical.visible = true;
        shockVertical.position.set(targetAimPoint.x, targetAimPoint.y, targetAimPoint.z);
        shockVertical.rotation.set(0, Math.PI / 2, impAge * 2.8);
        shockVertical.scale.setScalar((0.75 + sEase * 4.8) * mult);
        shockMat1.opacity = (1 - sU) * (reducedEffects ? 0.55 : 0.95);

        shockFloor.visible = true;
        shockFloor.position.set(targetPos.x, 0.045, targetPos.z);
        shockFloor.scale.setScalar((0.8 + sEase * 5.6) * mult);
        shockMat2.opacity = (1 - sU) * 0.88;
        count += 2;
      } else {
        shockVertical.visible = false;
        shockFloor.visible = false;
      }

      crackMesh.visible = true;
      crackMesh.position.set(targetPos.x, 0.032, targetPos.z);
      const crackScale = Math.min(1, impAge / 0.14);
      crackMesh.scale.setScalar((isUlt ? 0.58 : 0.44) + crackScale * (isUlt ? 0.78 : 0.56));
      crackMat.opacity = impAge > 0.78 ? Math.max(0, 1 - (impAge - 0.78) / 0.35) : 0.94;
      count += 1;

      if (impAge < 0.95) {
        shardInst.visible = true;
        const limit = Math.max(16, Math.floor(SHARD_COUNT * particleBudgetScale));
        for (let i = 0; i < SHARD_COUNT; i += 1) {
          if (i >= limit) {
            shardInst.setMatrixAt(i, zeroMatrix);
            continue;
          }
          const s = shardSeeds[i];
          const px = targetAimPoint.x + s.vx * impAge;
          const py = Math.max(0.06, targetAimPoint.y + s.vy * impAge - 0.5 * 13.5 * impAge * impAge);
          const pz = targetAimPoint.z + s.vz * impAge;
          const fadeScale = Math.max(0.01, s.size * (1 - impAge / 0.95));
          dummy.position.set(px, py, pz);
          dummy.rotation.set(s.rx * impAge, s.ry * impAge, (s.rx + s.ry) * 0.5 * impAge);
          dummy.scale.setScalar(fadeScale);
          dummy.updateMatrix();
          shardInst.setMatrixAt(i, dummy.matrix);
          count += 1;
        }
        shardInst.instanceMatrix.needsUpdate = true;
      } else {
        shardInst.visible = false;
      }
    } else {
      shockVertical.visible = false;
      shockFloor.visible = false;
      crackMesh.visible = false;
      shardInst.visible = false;
    }

    // F. Cooling Steam Venting CLEANLY AT BARREL HEIGHT during Recoil
    if (t >= recoilTime && t <= finishTime + 0.05) {
      steamInst.visible = true;
      const recAge = t - recoilTime;
      const recDur = Math.max(0.4, finishTime - recoilTime);
      const limit = Math.max(6, Math.floor(STEAM_COUNT * particleBudgetScale));
      for (let i = 0; i < STEAM_COUNT; i += 1) {
        if (i >= limit) {
          steamInst.setMatrixAt(i, zeroMatrix);
          continue;
        }
        const s = steamSeeds[i];
        const u = (recAge - s.delay) / (recDur * 0.78);
        if (u < 0 || u > 1) {
          steamInst.setMatrixAt(i, zeroMatrix);
          continue;
        }
        // Anchored directly along mid-barrel vents (never floating too high!)
        dummy.position.set(
          muzzlePos.x - 0.42 + s.zOff + s.driftX * u,
          muzzlePos.y - 0.06 + s.riseY * u,
          muzzlePos.z + s.side * (0.11 + u * 0.36),
        );
        dummy.rotation.set(u * 2.2, u * 1.8, u * 1.4);
        const sc = s.size * (0.55 + u * 1.35) * (1 - u * 0.85);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        steamInst.setMatrixAt(i, dummy.matrix);
        count += 1;
      }
      steamInst.instanceMatrix.needsUpdate = true;
      steamMat.opacity = 0.58 * Math.max(0, 1 - recAge / recDur);
    } else {
      steamInst.visible = false;
    }

    activeParticles = count;
  };

  return {
    group,
    getActiveParticleCount: () => activeParticles,
    reset,
    updateAtTime,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
