import * as THREE from 'three';
import type { KaelenBoneName } from './kaelenBlockyRig';
import {
  SKILL_DURATION,
  ULTIMATE_DURATION,
  ULTIMATE_TIMING,
  type KaelenClipName,
} from './protoTypes';

/**
 * Non-linear Keyframe AnimationClip Library for Blocky Kaelen v2.2 (6 fluid grounded clips):
 * - Zero Math.sin() loops; authored with overlapping action, phase offsets, anticipation,
 *   chained recoil ripples, and follow-through across all active bones including shoulderL/R,
 *   neck, handL/R, hairBangL/R, hairBack, and coatTailL/R/Back.
 * - All 6 clips have calibrated pelvis height + thigh/shin/foot counter-pitch so both boots
 *   stay grounded cleanly with zero floor sinking (enforced further by runtime grounding solver
 *   and 0.05s-step unit tests).
 * - idle (3.20s loop)      : organic weight-shifted marksman stance + breathing + head micro-scan
 * - ready (1.80s loop)     : tense alert combat poise with rhythmic barrel micro-tracking
 * - skill (2.10s once)     : "Rail Trajectory" anticipation -> snap-aim -> chained recoil -> settle
 * - ultimate (7.35s once)  : 2-phase sequenced "Zero-Point Railgun":
 *                            Phase A (0.00-1.15s) holds cleanly behind opaque 3D-Blocky Splash;
 *                            Phase B (1.15-7.35s) Lever Rack -> Wings Unfold -> Eye-Lock ->
 *                            Grounded Drop-Knee Lunge -> Mega Recoil -> Cool Rising Settle
 * - hit (0.76s once)       : knockback flinch WITH authentic knee flexion & athletic recovery
 * - victory (2.40s once)   : fluid railgun shoulder-sling + hand-on-hip turn & living hold
 */

type EasingName =
  | 'inOutCubic'
  | 'outBack'
  | 'outExpo'
  | 'inOutQuart'
  | 'inQuad'
  | 'outCubic';

function applyEasing(name: EasingName, t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  switch (name) {
    case 'inOutCubic':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'outBack': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'outExpo':
      return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case 'inOutQuart':
      return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
    case 'inQuad':
      return x * x;
    case 'outCubic':
      return 1 - Math.pow(1 - x, 3);
  }
}

interface EulerKey {
  t: number;
  euler: [number, number, number];
  ease?: EasingName;
}

interface PosKey {
  t: number;
  pos: [number, number, number];
  ease?: EasingName;
}

const SAMPLE_HZ = 30;

function buildQuatTrack(
  bone: KaelenBoneName,
  keys: EulerKey[],
  duration: number,
): THREE.QuaternionKeyframeTrack {
  const steps = Math.max(2, Math.round(duration * SAMPLE_HZ));
  const times: number[] = [];
  const values: number[] = [];
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();
  const eTmp = new THREE.Euler();

  for (let s = 0; s <= steps; s += 1) {
    const t = (s / steps) * duration;
    times.push(t);

    let k0 = keys[0];
    let k1 = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i += 1) {
      if (t >= keys[i].t && t <= keys[i + 1].t) {
        k0 = keys[i];
        k1 = keys[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, k1.t - k0.t);
    const localU = THREE.MathUtils.clamp((t - k0.t) / span, 0, 1);
    const easedU = applyEasing(k1.ease ?? 'inOutCubic', localU);

    if (easedU > 1 || easedU < 0) {
      const ex = THREE.MathUtils.lerp(k0.euler[0], k1.euler[0], easedU);
      const ey = THREE.MathUtils.lerp(k0.euler[1], k1.euler[1], easedU);
      const ez = THREE.MathUtils.lerp(k0.euler[2], k1.euler[2], easedU);
      eTmp.set(ex, ey, ez, 'XYZ');
      qOut.setFromEuler(eTmp);
    } else {
      qA.setFromEuler(eTmp.set(k0.euler[0], k0.euler[1], k0.euler[2], 'XYZ'));
      qB.setFromEuler(eTmp.set(k1.euler[0], k1.euler[1], k1.euler[2], 'XYZ'));
      qOut.copy(qA).slerp(qB, easedU);
    }
    values.push(qOut.x, qOut.y, qOut.z, qOut.w);
  }

  return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
}

function buildPosTrack(
  bone: KaelenBoneName,
  keys: PosKey[],
  duration: number,
): THREE.VectorKeyframeTrack {
  const steps = Math.max(2, Math.round(duration * SAMPLE_HZ));
  const times: number[] = [];
  const values: number[] = [];

  for (let s = 0; s <= steps; s += 1) {
    const t = (s / steps) * duration;
    times.push(t);

    let k0 = keys[0];
    let k1 = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i += 1) {
      if (t >= keys[i].t && t <= keys[i + 1].t) {
        k0 = keys[i];
        k1 = keys[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, k1.t - k0.t);
    const localU = THREE.MathUtils.clamp((t - k0.t) / span, 0, 1);
    const easedU = applyEasing(k1.ease ?? 'inOutCubic', localU);

    values.push(
      THREE.MathUtils.lerp(k0.pos[0], k1.pos[0], easedU),
      THREE.MathUtils.lerp(k0.pos[1], k1.pos[1], easedU),
      THREE.MathUtils.lerp(k0.pos[2], k1.pos[2], easedU),
    );
  }

  return new THREE.VectorKeyframeTrack(`${bone}.position`, times, values);
}

function buildClipFromPoseTable(
  name: KaelenClipName,
  duration: number,
  rotations: Partial<Record<KaelenBoneName, EulerKey[]>>,
  positions: Partial<Record<KaelenBoneName, PosKey[]>> = {},
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, keys] of Object.entries(rotations) as [KaelenBoneName, EulerKey[]][]) {
    tracks.push(buildQuatTrack(bone, keys, duration));
  }
  for (const [bone, keys] of Object.entries(positions) as [KaelenBoneName, PosKey[]][]) {
    tracks.push(buildPosTrack(bone, keys, duration));
  }
  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * 1. IDLE (3.20s seamless loop):
 * Natural weighted marksman stance with phase-offset breathing (pelvis -> chest -> shoulders -> arms ->
 * head micro-scan -> trailing coat & hair), plus grounded balanced knee angles on both legs.
 */
function createIdleClip(): THREE.AnimationClip {
  const d = 3.2;
  return buildClipFromPoseTable(
    'idle',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.02, -0.22, 0.02] },
        { t: 0.9, euler: [0.025, -0.19, 0.036], ease: 'inOutCubic' },
        { t: 1.85, euler: [0.032, -0.16, -0.022], ease: 'inOutCubic' },
        { t: 2.55, euler: [0.022, -0.2, -0.008], ease: 'inOutCubic' },
        { t: d, euler: [0.02, -0.22, 0.02], ease: 'inOutCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.04, 0.08, -0.015] },
        { t: 1.35, euler: [0.012, 0.055, 0.012], ease: 'inOutCubic' },
        { t: 2.35, euler: [0.05, 0.095, -0.006], ease: 'inOutCubic' },
        { t: d, euler: [0.04, 0.08, -0.015], ease: 'inOutCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.028, 0.1, 0.0] },
        { t: 1.3, euler: [-0.022, 0.075, 0.014], ease: 'inOutCubic' },
        { t: 2.45, euler: [0.034, 0.115, -0.008], ease: 'inOutCubic' },
        { t: d, euler: [0.028, 0.1, 0.0], ease: 'inOutCubic' },
      ],
      neck: [
        { t: 0.0, euler: [-0.015, 0.02, 0.0] },
        { t: 1.05, euler: [0.012, 0.055, -0.018], ease: 'inOutCubic' },
        { t: 2.25, euler: [-0.025, -0.02, 0.016], ease: 'inOutCubic' },
        { t: d, euler: [-0.015, 0.02, 0.0], ease: 'inOutCubic' },
      ],
      head: [
        { t: 0.0, euler: [-0.025, 0.04, -0.015] },
        { t: 1.15, euler: [0.008, 0.095, -0.032], ease: 'inOutCubic' },
        { t: 2.4, euler: [-0.032, -0.025, 0.024], ease: 'inOutCubic' },
        { t: d, euler: [-0.025, 0.04, -0.015], ease: 'inOutCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.02, 0.04, 0.02] },
        { t: 1.55, euler: [-0.03, 0.01, -0.045], ease: 'inOutCubic' },
        { t: 2.5, euler: [0.035, 0.06, 0.03], ease: 'inOutCubic' },
        { t: d, euler: [0.02, 0.04, 0.02], ease: 'inOutCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [0.01, -0.03, -0.02] },
        { t: 1.6, euler: [-0.035, -0.01, 0.042], ease: 'inOutCubic' },
        { t: 2.55, euler: [0.028, -0.045, -0.025], ease: 'inOutCubic' },
        { t: d, euler: [0.01, -0.03, -0.02], ease: 'inOutCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.01, 0, -0.018] },
        { t: 1.95, euler: [0.052, 0.024, 0.034], ease: 'inOutCubic' },
        { t: d, euler: [0.01, 0, -0.018], ease: 'inOutCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.018, 0, 0.018] },
        { t: 2.08, euler: [0.062, -0.022, -0.032], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0, 0.018], ease: 'inOutCubic' },
      ],
      hairBack: [
        { t: 0.0, euler: [0.018, 0, 0] },
        { t: 2.0, euler: [0.075, 0.024, 0.022], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0, 0], ease: 'inOutCubic' },
      ],
      upperArmL: [
        { t: 0.0, euler: [-0.5, -0.22, -0.26] },
        { t: 1.72, euler: [-0.43, -0.18, -0.22], ease: 'inOutCubic' },
        { t: d, euler: [-0.5, -0.22, -0.26], ease: 'inOutCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.94, 0.16, -0.34] },
        { t: 1.82, euler: [-0.88, 0.18, -0.32], ease: 'inOutCubic' },
        { t: d, euler: [-0.94, 0.16, -0.34], ease: 'inOutCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.04, 0.04, -0.04] },
        { t: 1.9, euler: [-0.03, 0.08, -0.08], ease: 'inOutCubic' },
        { t: d, euler: [0.04, 0.04, -0.04], ease: 'inOutCubic' },
      ],
      upperArmR: [
        { t: 0.0, euler: [-0.35, 0.16, 0.17] },
        { t: 1.75, euler: [-0.28, 0.12, 0.14], ease: 'inOutCubic' },
        { t: d, euler: [-0.35, 0.16, 0.17], ease: 'inOutCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.71, -0.18, 0.12] },
        { t: 1.85, euler: [-0.65, -0.15, 0.1], ease: 'inOutCubic' },
        { t: d, euler: [-0.71, -0.18, 0.12], ease: 'inOutCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.02, -0.02, 0.02] },
        { t: 1.92, euler: [-0.04, 0.02, -0.02], ease: 'inOutCubic' },
        { t: d, euler: [0.02, -0.02, 0.02], ease: 'inOutCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [0.96, 0.24, -0.06] },
        { t: 1.88, euler: [0.91, 0.21, -0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.96, 0.24, -0.06], ease: 'inOutCubic' },
      ],
      barrelWingUpper: [
        { t: 0, euler: [0, 0, 0] },
        { t: d, euler: [0, 0, 0] },
      ],
      barrelWingLower: [
        { t: 0, euler: [0, 0, 0] },
        { t: d, euler: [0, 0, 0] },
      ],
      chargeLever: [
        { t: 0, euler: [0, 0, 0] },
        { t: d, euler: [0, 0, 0] },
      ],
      // Balanced grounded leg stance (matched vertical drops on left & right boots!)
      thighL: [
        { t: 0.0, euler: [-0.24, 0.06, 0.08] },
        { t: 1.35, euler: [-0.2, 0.05, 0.07], ease: 'inOutCubic' },
        { t: 2.35, euler: [-0.25, 0.06, 0.085], ease: 'inOutCubic' },
        { t: d, euler: [-0.24, 0.06, 0.08], ease: 'inOutCubic' },
      ],
      shinL: [
        { t: 0.0, euler: [0.36, 0, 0] },
        { t: 1.35, euler: [0.3, 0, 0], ease: 'inOutCubic' },
        { t: 2.35, euler: [0.38, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.36, 0, 0], ease: 'inOutCubic' },
      ],
      footL: [
        { t: 0.0, euler: [-0.14, 0.08, -0.09] },
        { t: 1.35, euler: [-0.12, 0.08, -0.08], ease: 'inOutCubic' },
        { t: 2.35, euler: [-0.15, 0.08, -0.095], ease: 'inOutCubic' },
        { t: d, euler: [-0.14, 0.08, -0.09], ease: 'inOutCubic' },
      ],
      thighR: [
        { t: 0.0, euler: [0.16, -0.1, -0.09] },
        { t: 1.35, euler: [0.14, -0.09, -0.08], ease: 'inOutCubic' },
        { t: 2.35, euler: [0.17, -0.1, -0.095], ease: 'inOutCubic' },
        { t: d, euler: [0.16, -0.1, -0.09], ease: 'inOutCubic' },
      ],
      shinR: [
        { t: 0.0, euler: [0.08, 0, 0] },
        { t: 1.35, euler: [0.06, 0, 0], ease: 'inOutCubic' },
        { t: 2.35, euler: [0.09, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.08, 0, 0], ease: 'inOutCubic' },
      ],
      footR: [
        { t: 0.0, euler: [-0.26, -0.14, 0.07] },
        { t: 1.35, euler: [-0.22, -0.14, 0.06], ease: 'inOutCubic' },
        { t: 2.35, euler: [-0.28, -0.14, 0.075], ease: 'inOutCubic' },
        { t: d, euler: [-0.26, -0.14, 0.07], ease: 'inOutCubic' },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.06, 0, 0.08] },
        { t: 2.02, euler: [0.15, 0, 0.14], ease: 'inOutCubic' },
        { t: d, euler: [0.06, 0, 0.08], ease: 'inOutCubic' },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.08, 0, -0.08] },
        { t: 2.1, euler: [0.17, 0, -0.13], ease: 'inOutCubic' },
        { t: d, euler: [0.08, 0, -0.08], ease: 'inOutCubic' },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.14, 0, 0] },
        { t: 2.05, euler: [0.25, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.14, 0, 0], ease: 'inOutCubic' },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0.0, 0.946, 0.0] },
        { t: 1.35, pos: [0.014, 0.955, 0.004], ease: 'inOutCubic' },
        { t: 2.35, pos: [-0.01, 0.943, -0.004], ease: 'inOutCubic' },
        { t: d, pos: [0.0, 0.946, 0.0], ease: 'inOutCubic' },
      ],
      chargeLever: [
        { t: 0, pos: [0.068, 0.068, 0.24] },
        { t: d, pos: [0.068, 0.068, 0.24] },
      ],
      railSlide: [
        { t: 0, pos: [0, 0.02, 0.28] },
        { t: d, pos: [0, 0.02, 0.28] },
      ],
    },
  );
}

/**
 * 2. READY (1.80s seamless loop):
 * Focused combat poise with staggered shoulder/chest/head phase offsets & living weapon tracking.
 */
function createReadyClip(): THREE.AnimationClip {
  const d = 1.8;
  return buildClipFromPoseTable(
    'ready',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.06, -0.34, 0.02] },
        { t: 0.78, euler: [0.09, -0.31, -0.005], ease: 'inOutCubic' },
        { t: d, euler: [0.06, -0.34, 0.02], ease: 'inOutCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.075, 0.14, -0.02] },
        { t: 0.86, euler: [0.04, 0.165, 0.004], ease: 'inOutCubic' },
        { t: d, euler: [0.075, 0.14, -0.02], ease: 'inOutCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.055, 0.18, 0] },
        { t: 0.82, euler: [0.02, 0.205, 0.01], ease: 'inOutCubic' },
        { t: d, euler: [0.055, 0.18, 0], ease: 'inOutCubic' },
      ],
      neck: [
        { t: 0.0, euler: [-0.03, 0.01, -0.02] },
        { t: 1.0, euler: [-0.008, -0.02, 0.005], ease: 'inOutCubic' },
        { t: d, euler: [-0.03, 0.01, -0.02], ease: 'inOutCubic' },
      ],
      head: [
        { t: 0.0, euler: [-0.055, 0.02, -0.035] },
        { t: 1.06, euler: [-0.03, -0.015, -0.01], ease: 'inOutCubic' },
        { t: d, euler: [-0.055, 0.02, -0.035], ease: 'inOutCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.06, 0.1, -0.04] },
        { t: 0.98, euler: [0.02, 0.07, -0.08], ease: 'inOutCubic' },
        { t: d, euler: [0.06, 0.1, -0.04], ease: 'inOutCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [-0.04, -0.08, 0.05] },
        { t: 1.02, euler: [-0.08, -0.06, 0.09], ease: 'inOutCubic' },
        { t: d, euler: [-0.04, -0.08, 0.05], ease: 'inOutCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.03, 0, -0.03] },
        { t: 1.18, euler: [0.095, 0.032, 0.028], ease: 'inOutCubic' },
        { t: d, euler: [0.03, 0, -0.03], ease: 'inOutCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.03, 0, 0.03] },
        { t: 1.24, euler: [0.095, -0.032, -0.028], ease: 'inOutCubic' },
        { t: d, euler: [0.03, 0, 0.03], ease: 'inOutCubic' },
      ],
      hairBack: [
        { t: 0.0, euler: [0.04, 0, 0] },
        { t: 1.2, euler: [0.11, 0.02, 0.015], ease: 'inOutCubic' },
        { t: d, euler: [0.04, 0, 0], ease: 'inOutCubic' },
      ],
      upperArmL: [
        { t: 0.0, euler: [-0.9, -0.38, -0.24] },
        { t: 1.02, euler: [-0.84, -0.34, -0.21], ease: 'inOutCubic' },
        { t: d, euler: [-0.9, -0.38, -0.24], ease: 'inOutCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.98, 0.22, -0.38] },
        { t: 1.08, euler: [-0.92, 0.24, -0.36], ease: 'inOutCubic' },
        { t: d, euler: [-0.98, 0.22, -0.38], ease: 'inOutCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.05, 0.06, -0.08] },
        { t: 1.12, euler: [0.0, 0.1, -0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.05, 0.06, -0.08], ease: 'inOutCubic' },
      ],
      upperArmR: [
        { t: 0.0, euler: [-0.92, 0.16, 0.26] },
        { t: 1.02, euler: [-0.86, 0.14, 0.23], ease: 'inOutCubic' },
        { t: d, euler: [-0.92, 0.16, 0.26], ease: 'inOutCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.56, -0.18, 0.14] },
        { t: 1.08, euler: [-0.52, -0.16, 0.12], ease: 'inOutCubic' },
        { t: d, euler: [-0.56, -0.18, 0.14], ease: 'inOutCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.03, -0.04, 0.03] },
        { t: 1.14, euler: [-0.02, 0.0, -0.01], ease: 'inOutCubic' },
        { t: d, euler: [0.03, -0.04, 0.03], ease: 'inOutCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [1.46, 0.08, -0.12] },
        { t: 1.06, euler: [1.42, 0.04, -0.09], ease: 'inOutCubic' },
        { t: d, euler: [1.46, 0.08, -0.12], ease: 'inOutCubic' },
      ],
      thighL: [
        { t: 0.0, euler: [-0.36, 0.08, 0.1] },
        { t: 0.78, euler: [-0.41, 0.08, 0.11], ease: 'inOutCubic' },
        { t: d, euler: [-0.36, 0.08, 0.1], ease: 'inOutCubic' },
      ],
      shinL: [
        { t: 0.0, euler: [0.54, 0, 0] },
        { t: 0.78, euler: [0.62, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.54, 0, 0], ease: 'inOutCubic' },
      ],
      footL: [
        { t: 0.0, euler: [-0.24, 0.08, -0.1] },
        { t: 0.78, euler: [-0.3, 0.08, -0.1], ease: 'inOutCubic' },
        { t: d, euler: [-0.24, 0.08, -0.1], ease: 'inOutCubic' },
      ],
      thighR: [
        { t: 0.0, euler: [0.22, -0.12, -0.11] },
        { t: 0.78, euler: [0.24, -0.12, -0.12], ease: 'inOutCubic' },
        { t: d, euler: [0.22, -0.12, -0.11], ease: 'inOutCubic' },
      ],
      shinR: [
        { t: 0.0, euler: [0.06, 0, 0] },
        { t: 0.78, euler: [0.08, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.06, 0, 0], ease: 'inOutCubic' },
      ],
      footR: [
        { t: 0.0, euler: [-0.34, -0.14, 0.09] },
        { t: 0.78, euler: [-0.41, -0.14, 0.1], ease: 'inOutCubic' },
        { t: d, euler: [-0.34, -0.14, 0.09], ease: 'inOutCubic' },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.12, 0, 0.12] },
        { t: 1.2, euler: [0.22, 0, 0.18], ease: 'inOutCubic' },
        { t: d, euler: [0.12, 0, 0.12], ease: 'inOutCubic' },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.14, 0, -0.12] },
        { t: 1.24, euler: [0.24, 0, -0.18], ease: 'inOutCubic' },
        { t: d, euler: [0.14, 0, -0.12], ease: 'inOutCubic' },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.24, 0, 0] },
        { t: 1.22, euler: [0.36, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.24, 0, 0], ease: 'inOutCubic' },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0, 0.916, 0] },
        { t: 0.78, pos: [0, 0.902, 0.01], ease: 'inOutCubic' },
        { t: d, pos: [0, 0.916, 0], ease: 'inOutCubic' },
      ],
    },
  );
}

/**
 * 3. SKILL: "Rail Trajectory" (2.10s):
 * True anticipation dip -> brisk shoulder hoist & cheek weld -> chained recoil ripple -> clean settle.
 */
function createSkillClip(): THREE.AnimationClip {
  const d = SKILL_DURATION;
  return buildClipFromPoseTable(
    'skill',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.02, -0.22, 0.02] },
        { t: 0.2, euler: [0.06, -0.16, 0.04], ease: 'inQuad' }, // anticipation
        { t: 0.54, euler: [0.08, -0.44, 0.03], ease: 'outBack' },
        { t: 1.05, euler: [0.09, -0.46, 0.03], ease: 'inOutCubic' },
        { t: 1.16, euler: [-0.04, -0.56, -0.04], ease: 'outExpo' }, // crisp backward shove!
        { t: 1.56, euler: [-0.03, -0.46, -0.02], ease: 'inOutCubic' },
        { t: d, euler: [0.02, -0.22, 0.02], ease: 'outCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.04, 0.08, -0.015] },
        { t: 0.2, euler: [0.07, 0.04, 0.01], ease: 'inQuad' },
        { t: 0.54, euler: [0.1, 0.22, -0.03], ease: 'outBack' },
        { t: 1.05, euler: [0.11, 0.24, -0.03], ease: 'inOutCubic' },
        { t: 1.15, euler: [-0.09, 0.14, 0.05], ease: 'outExpo' },
        { t: 1.52, euler: [-0.02, 0.16, 0.01], ease: 'inOutCubic' },
        { t: d, euler: [0.04, 0.08, -0.015], ease: 'outCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.028, 0.1, 0] },
        { t: 0.2, euler: [0.06, 0.06, 0.02], ease: 'inQuad' },
        { t: 0.54, euler: [0.08, 0.24, -0.04], ease: 'outBack' },
        { t: 1.05, euler: [0.09, 0.26, -0.04], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.14, 0.14, 0.07], ease: 'outExpo' }, // heavy controlled torso knockback
        { t: 1.5, euler: [-0.03, 0.18, 0.01], ease: 'inOutCubic' },
        { t: d, euler: [0.028, 0.1, 0], ease: 'outCubic' },
      ],
      neck: [
        { t: 0.0, euler: [-0.015, 0.02, 0] },
        { t: 0.56, euler: [-0.04, 0.01, -0.03], ease: 'outCubic' },
        { t: 1.05, euler: [-0.04, 0.01, -0.03], ease: 'inOutCubic' },
        { t: 1.16, euler: [-0.08, 0.04, 0.02], ease: 'outExpo' },
        { t: d, euler: [-0.015, 0.02, 0], ease: 'outCubic' },
      ],
      head: [
        { t: 0.0, euler: [-0.025, 0.04, -0.015] },
        { t: 0.56, euler: [-0.09, -0.01, -0.075], ease: 'inOutQuart' },
        { t: 1.05, euler: [-0.1, -0.02, -0.085], ease: 'inOutCubic' },
        { t: 1.16, euler: [-0.14, 0.04, 0.01], ease: 'outExpo' },
        { t: 1.54, euler: [-0.06, 0.01, -0.03], ease: 'inOutCubic' },
        { t: d, euler: [-0.025, 0.04, -0.015], ease: 'outCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.02, 0.04, 0.02] },
        { t: 0.22, euler: [0.08, 0.02, 0.05], ease: 'inQuad' },
        { t: 0.54, euler: [-0.08, 0.14, -0.08], ease: 'outBack' },
        { t: 1.05, euler: [-0.08, 0.14, -0.08], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.14, 0.06, -0.14], ease: 'outExpo' },
        { t: d, euler: [0.02, 0.04, 0.02], ease: 'outCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [0.01, -0.03, -0.02] },
        { t: 0.22, euler: [0.06, -0.08, -0.04], ease: 'inQuad' },
        { t: 0.54, euler: [-0.12, -0.1, 0.1], ease: 'outBack' },
        { t: 1.05, euler: [-0.12, -0.1, 0.1], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.16, -0.16, 0.14], ease: 'outExpo' },
        { t: d, euler: [0.01, -0.03, -0.02], ease: 'outCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.01, 0, -0.018] },
        { t: 0.6, euler: [-0.1, 0.04, -0.06], ease: 'outCubic' },
        { t: 1.05, euler: [-0.1, 0.04, -0.06], ease: 'inOutCubic' },
        { t: 1.22, euler: [-0.42, 0.1, -0.2], ease: 'outExpo' },
        { t: 1.66, euler: [0.06, -0.02, 0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.01, 0, -0.018], ease: 'outCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.018, 0, 0.018] },
        { t: 0.6, euler: [-0.1, -0.04, 0.06], ease: 'outCubic' },
        { t: 1.05, euler: [-0.1, -0.04, 0.06], ease: 'inOutCubic' },
        { t: 1.22, euler: [-0.42, -0.1, 0.2], ease: 'outExpo' },
        { t: 1.66, euler: [0.06, 0.02, -0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0, 0.018], ease: 'outCubic' },
      ],
      hairBack: [
        { t: 0.0, euler: [0.018, 0, 0] },
        { t: 1.05, euler: [0.05, 0, 0], ease: 'inOutCubic' },
        { t: 1.24, euler: [0.54, 0, 0], ease: 'outExpo' },
        { t: 1.68, euler: [0.08, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0, 0], ease: 'outCubic' },
      ],
      upperArmL: [
        { t: 0.0, euler: [-0.5, -0.22, -0.26] },
        { t: 0.2, euler: [-0.4, -0.16, -0.22], ease: 'inQuad' },
        { t: 0.54, euler: [-1.18, -0.46, -0.22], ease: 'outBack' },
        { t: 1.05, euler: [-1.2, -0.48, -0.2], ease: 'inOutCubic' },
        { t: 1.14, euler: [-1.06, -0.42, -0.28], ease: 'outExpo' }, // compensates torso lean -> crisp ~16 deg barrel kick!
        { t: 1.56, euler: [-1.1, -0.38, -0.24], ease: 'inOutCubic' },
        { t: d, euler: [-0.5, -0.22, -0.26], ease: 'outCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.94, 0.16, -0.34] },
        { t: 0.54, euler: [-0.82, 0.34, -0.42], ease: 'outBack' },
        { t: 1.05, euler: [-0.82, 0.34, -0.42], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.96, 0.28, -0.48], ease: 'outExpo' },
        { t: d, euler: [-0.94, 0.16, -0.34], ease: 'outCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.04, 0.04, -0.04] },
        { t: 0.54, euler: [0.1, 0.12, -0.14], ease: 'outCubic' },
        { t: 1.05, euler: [0.1, 0.12, -0.14], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.08, 0.08, -0.2], ease: 'outExpo' },
        { t: d, euler: [0.04, 0.04, -0.04], ease: 'outCubic' },
      ],
      upperArmR: [
        { t: 0.0, euler: [-0.35, 0.16, 0.17] },
        { t: 0.2, euler: [-0.22, 0.22, 0.12], ease: 'inQuad' },
        { t: 0.54, euler: [-1.28, 0.14, 0.32], ease: 'outBack' },
        { t: 1.05, euler: [-1.28, 0.14, 0.32], ease: 'inOutCubic' },
        { t: 1.14, euler: [-1.14, 0.12, 0.38], ease: 'outExpo' }, // braced shoulder recoil (NEVER points at sky!)
        { t: 1.56, euler: [-1.16, 0.14, 0.3], ease: 'inOutCubic' },
        { t: d, euler: [-0.35, 0.16, 0.17], ease: 'outCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.71, -0.18, 0.12] },
        { t: 0.54, euler: [-0.36, -0.2, 0.14], ease: 'outBack' },
        { t: 1.05, euler: [-0.36, -0.2, 0.14], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.46, -0.16, 0.18], ease: 'outExpo' },
        { t: d, euler: [-0.71, -0.18, 0.12], ease: 'outCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.02, -0.02, 0.02] },
        { t: 0.54, euler: [0.08, -0.04, 0.04], ease: 'outBack' },
        { t: 1.05, euler: [0.08, -0.04, 0.04], ease: 'inOutCubic' },
        { t: 1.14, euler: [-0.1, 0.02, 0.06], ease: 'outExpo' },
        { t: d, euler: [0.02, -0.02, 0.02], ease: 'outCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [0.96, 0.24, -0.06] },
        { t: 0.2, euler: [0.84, 0.28, -0.02], ease: 'inQuad' },
        { t: 0.54, euler: [1.86, 0.0, -0.14], ease: 'outBack' },
        { t: 1.05, euler: [1.86, 0.0, -0.14], ease: 'inOutCubic' }, // stays level ON TARGET through muzzle flash!
        { t: 1.14, euler: [1.94, 0.02, -0.16], ease: 'outExpo' }, // crisp realistic muzzle climb right after discharge!
        { t: 1.56, euler: [1.78, 0.02, -0.12], ease: 'inOutCubic' },
        { t: d, euler: [0.96, 0.24, -0.06], ease: 'outCubic' },
      ],
      barrelWingUpper: [
        { t: 0.0, euler: [0, 0, 0] },
        { t: 0.55, euler: [-0.1, 0, 0], ease: 'outCubic' },
        { t: 1.12, euler: [-0.17, 0, 0], ease: 'outExpo' },
        { t: 1.65, euler: [-0.09, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0, 0, 0], ease: 'outCubic' },
      ],
      barrelWingLower: [
        { t: 0.0, euler: [0, 0, 0] },
        { t: 0.55, euler: [0.1, 0, 0], ease: 'outCubic' },
        { t: 1.12, euler: [0.17, 0, 0], ease: 'outExpo' },
        { t: 1.65, euler: [0.09, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0, 0, 0], ease: 'outCubic' },
      ],
      // Grounded calibrated stance absorbing heavy backward recoil kick without floor penetration!
      thighL: [
        { t: 0.0, euler: [-0.24, 0.06, 0.08] },
        { t: 0.52, euler: [-0.5, 0.08, 0.11], ease: 'outBack' },
        { t: 1.04, euler: [-0.5, 0.08, 0.11], ease: 'inOutCubic' },
        { t: 1.15, euler: [-0.46, 0.08, 0.12], ease: 'outExpo' },
        { t: d, euler: [-0.24, 0.06, 0.08], ease: 'outCubic' },
      ],
      shinL: [
        { t: 0.0, euler: [0.36, 0, 0] },
        { t: 0.52, euler: [0.74, 0, 0], ease: 'outBack' },
        { t: 1.04, euler: [0.74, 0, 0], ease: 'inOutCubic' },
        { t: 1.15, euler: [0.78, 0, 0], ease: 'outExpo' },
        { t: d, euler: [0.36, 0, 0], ease: 'outCubic' },
      ],
      footL: [
        { t: 0.0, euler: [-0.14, 0.08, -0.09] },
        { t: 0.52, euler: [-0.32, 0.08, -0.1], ease: 'outBack' },
        { t: 1.04, euler: [-0.32, 0.08, -0.1], ease: 'inOutCubic' },
        { t: 1.15, euler: [-0.22, 0.08, -0.1], ease: 'outExpo' },
        { t: d, euler: [-0.14, 0.08, -0.09], ease: 'outCubic' },
      ],
      thighR: [
        { t: 0.0, euler: [0.16, -0.1, -0.09] },
        { t: 0.52, euler: [0.28, -0.14, -0.12], ease: 'outCubic' },
        { t: 1.04, euler: [0.28, -0.14, -0.12], ease: 'inOutCubic' },
        { t: 1.15, euler: [0.36, -0.14, -0.13], ease: 'outExpo' },
        { t: d, euler: [0.16, -0.1, -0.09], ease: 'outCubic' },
      ],
      shinR: [
        { t: 0.0, euler: [0.08, 0, 0] },
        { t: 0.52, euler: [0.06, 0, 0], ease: 'outCubic' },
        { t: 1.04, euler: [0.06, 0, 0], ease: 'inOutCubic' },
        { t: 1.15, euler: [0.12, 0, 0], ease: 'outExpo' },
        { t: d, euler: [0.08, 0, 0], ease: 'outCubic' },
      ],
      footR: [
        { t: 0.0, euler: [-0.26, -0.14, 0.07] },
        { t: 0.52, euler: [-0.4, -0.16, 0.1], ease: 'outCubic' },
        { t: 1.04, euler: [-0.4, -0.16, 0.1], ease: 'inOutCubic' },
        { t: 1.15, euler: [-0.38, -0.16, 0.11], ease: 'outExpo' },
        { t: d, euler: [-0.26, -0.14, 0.07], ease: 'outCubic' },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.06, 0, 0.08] },
        { t: 1.04, euler: [0.1, 0, 0.1], ease: 'inOutCubic' },
        { t: 1.2, euler: [0.76, 0, 0.48], ease: 'outExpo' },
        { t: 1.7, euler: [0.16, 0, 0.14], ease: 'inOutCubic' },
        { t: d, euler: [0.06, 0, 0.08], ease: 'outCubic' },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.08, 0, -0.08] },
        { t: 1.04, euler: [0.12, 0, -0.1], ease: 'inOutCubic' },
        { t: 1.2, euler: [0.78, 0, -0.48], ease: 'outExpo' },
        { t: 1.7, euler: [0.18, 0, -0.14], ease: 'inOutCubic' },
        { t: d, euler: [0.08, 0, -0.08], ease: 'outCubic' },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.14, 0, 0] },
        { t: 1.04, euler: [0.18, 0, 0], ease: 'inOutCubic' },
        { t: 1.22, euler: [0.98, 0, 0], ease: 'outExpo' },
        { t: 1.72, euler: [0.24, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.14, 0, 0], ease: 'outCubic' },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0, 0.946, 0] },
        { t: 0.52, pos: [0, 0.902, 0.02], ease: 'outBack' },
        { t: 1.05, pos: [0, 0.902, 0.02], ease: 'inOutCubic' },
        { t: 1.16, pos: [0, 0.908, -0.18], ease: 'outExpo' }, // strong horizontal body knockback!
        { t: 1.62, pos: [0, 0.928, -0.1], ease: 'inOutCubic' },
        { t: d, pos: [0, 0.946, 0], ease: 'outCubic' },
      ],
      railSlide: [
        { t: 0.0, pos: [0, 0.02, 0.28] },
        { t: 0.85, pos: [0, 0.02, 0.44], ease: 'outBack' },
        { t: 1.05, pos: [0, 0.02, 0.44], ease: 'inOutCubic' },
        { t: 1.11, pos: [0, 0.02, 0.04], ease: 'outExpo' }, // violent rail slide slam back!
        { t: 1.56, pos: [0, 0.02, 0.24], ease: 'inOutCubic' },
        { t: d, pos: [0, 0.02, 0.28], ease: 'outBack' },
      ],
    },
  );
}

/**
 * 4. ULTIMATE v2.2: "Zero-Point Railgun" (7.35s Strictly Sequenced 2-Phase Choreography!):
 * - Phase A (0.00 - 1.15s): Held strictly at exact ready-entry pose behind 100% opaque Splash Art!
 * - Phase B (1.15 - 7.35s):
 *     1.15 - 2.05s: Tactile Left-Hand Lever Rack + Barrel Wings Unfold
 *     2.05 - 2.90s: Crane Glide Eye-Lock lift + confident shoulder broaden
 *     2.90 - 3.20s: Iris Wipe -> Ultimate Scene (Ballistic Blueprint Void)
 *     3.05 - 4.55s: Grounded Drop-Knee Braced Lunge (both soles firmly planted!) -> OTS Corridor Lock
 *     4.55 - 5.80s: Trigger Pull + Chained Recoil Ripple + Sustained Power Brace
 *     5.80 - 7.35s: Reality Shatter -> Controlled Heroic Rise -> Wings Fold -> Smooth Settle into Idle!
 */
function createUltimateClip(): THREE.AnimationClip {
  const d = ULTIMATE_DURATION;
  const s = ULTIMATE_TIMING.splashEnd; // 1.15s exact start of 3D animation!

  return buildClipFromPoseTable(
    'ultimate',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.03, -0.24, 0.02] },
        { t: s, euler: [0.03, -0.24, 0.02] }, // frozen until Splash ends!
        { t: 1.46, euler: [0.05, -0.3, 0.03], ease: 'inOutCubic' },
        { t: 1.72, euler: [0.08, -0.36, 0.04], ease: 'outBack' }, // lever rack twist
        { t: 2.28, euler: [0.03, -0.2, 0.01], ease: 'inOutCubic' }, // eye-lock heroic upright
        { t: 2.95, euler: [0.06, -0.32, 0.02], ease: 'inOutCubic' },
        // Deep grounded drop-knee braced lunge inside Ballistic Blueprint Void
        { t: 3.72, euler: [0.14, -0.46, 0.02], ease: 'outCubic' },
        { t: 4.54, euler: [0.15, -0.48, 0.02], ease: 'inOutCubic' },
        // Chained heavy recoil surge at 4.55s fire!
        { t: 4.72, euler: [-0.02, -0.56, -0.03], ease: 'outExpo' },
        { t: 5.8, euler: [0.05, -0.48, -0.01], ease: 'inOutCubic' },
        // Controlled heroic rise & smooth settle into exact idle[0]
        { t: 6.65, euler: [-0.02, -0.32, 0.0], ease: 'outCubic' },
        { t: d, euler: [0.02, -0.22, 0.02], ease: 'inOutCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.05, 0.1, -0.01] },
        { t: s, euler: [0.05, 0.1, -0.01] },
        { t: 1.46, euler: [0.07, 0.15, 0.02], ease: 'inOutCubic' },
        { t: 1.72, euler: [0.09, 0.24, -0.05], ease: 'outExpo' },
        { t: 2.32, euler: [-0.03, 0.07, 0.0], ease: 'outCubic' },
        { t: 3.72, euler: [0.19, 0.24, -0.035], ease: 'outBack' },
        { t: 4.54, euler: [0.2, 0.26, -0.035], ease: 'inOutCubic' },
        { t: 4.7, euler: [-0.06, 0.18, 0.045], ease: 'outExpo' },
        { t: 5.8, euler: [0.04, 0.2, 0.02], ease: 'inOutCubic' },
        { t: 6.7, euler: [-0.02, 0.11, 0.01], ease: 'outCubic' },
        { t: d, euler: [0.04, 0.08, -0.015], ease: 'inOutCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.04, 0.12, 0] },
        { t: s, euler: [0.04, 0.12, 0] },
        { t: 1.46, euler: [0.06, 0.18, 0.02], ease: 'inOutCubic' },
        { t: 1.72, euler: [0.08, 0.29, -0.06], ease: 'outExpo' },
        { t: 2.34, euler: [-0.035, 0.09, 0.01], ease: 'outCubic' },
        { t: 3.72, euler: [0.14, 0.24, -0.04], ease: 'outBack' },
        { t: 4.54, euler: [0.15, 0.26, -0.04], ease: 'inOutCubic' },
        { t: 4.68, euler: [-0.11, 0.18, 0.05], ease: 'outExpo' },
        { t: 5.8, euler: [0.03, 0.18, 0.02], ease: 'inOutCubic' },
        { t: 6.72, euler: [-0.02, 0.11, 0.01], ease: 'outCubic' },
        { t: d, euler: [0.028, 0.1, 0], ease: 'inOutCubic' },
      ],
      neck: [
        { t: 0.0, euler: [0.04, -0.04, 0.02] },
        { t: s, euler: [0.04, -0.04, 0.02] },
        { t: 1.56, euler: [0.07, -0.06, 0.03], ease: 'inOutCubic' },
        { t: 2.36, euler: [-0.03, 0.04, -0.015], ease: 'outBack' },
        { t: 3.72, euler: [-0.08, -0.02, -0.04], ease: 'outCubic' },
        { t: 4.72, euler: [-0.07, 0.03, 0.01], ease: 'outExpo' },
        { t: 6.7, euler: [-0.02, 0.02, -0.01], ease: 'outCubic' },
        { t: d, euler: [-0.015, 0.02, 0], ease: 'inOutCubic' },
      ],
      head: [
        // Safe pitch limits (-0.22..+0.20) guarantee zero hair-collar or chin-turtleneck clipping!
        { t: 0.0, euler: [0.14, -0.1, 0.04] },
        { t: s, euler: [0.14, -0.1, 0.04] },
        { t: 1.5, euler: [0.19, -0.12, 0.06], ease: 'inOutCubic' },
        { t: 1.82, euler: [0.16, -0.08, 0.07], ease: 'outExpo' },
        // Continuous crane Eye-Lock: confident chin lift into lens!
        { t: 2.38, euler: [-0.05, 0.08, -0.035], ease: 'outBack' },
        { t: 2.94, euler: [-0.06, 0.06, -0.035], ease: 'inOutCubic' },
        // Cheek welded cleanly along optic sight during drop-knee lunge
        { t: 3.72, euler: [-0.19, -0.04, -0.08], ease: 'outBack' },
        { t: 4.54, euler: [-0.2, -0.05, -0.085], ease: 'inOutCubic' },
        { t: 4.72, euler: [-0.16, 0.04, 0.02], ease: 'outExpo' },
        { t: 6.68, euler: [-0.04, 0.04, -0.02], ease: 'outCubic' },
        { t: d, euler: [-0.025, 0.04, -0.015], ease: 'inOutCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.04, 0.06, 0.0] },
        { t: s, euler: [0.04, 0.06, 0.0] },
        { t: 1.46, euler: [-0.1, 0.16, -0.06], ease: 'inOutCubic' },
        { t: 1.72, euler: [0.1, -0.14, 0.08], ease: 'outExpo' }, // shoulder pulls back on lever rack!
        { t: 2.35, euler: [-0.04, 0.04, -0.06], ease: 'outBack' },
        { t: 3.72, euler: [-0.12, 0.14, -0.08], ease: 'outBack' },
        { t: 4.68, euler: [-0.22, 0.08, -0.14], ease: 'outExpo' },
        { t: 6.68, euler: [-0.02, 0.05, -0.01], ease: 'outCubic' },
        { t: d, euler: [0.02, 0.04, 0.02], ease: 'inOutCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [0.02, -0.04, 0.0] },
        { t: s, euler: [0.02, -0.04, 0.0] },
        { t: 1.72, euler: [-0.08, -0.1, 0.08], ease: 'outExpo' },
        { t: 2.35, euler: [-0.05, -0.06, 0.06], ease: 'outBack' },
        { t: 3.72, euler: [-0.15, -0.12, 0.12], ease: 'outBack' },
        { t: 4.68, euler: [-0.25, -0.18, 0.18], ease: 'outExpo' },
        { t: 6.68, euler: [-0.02, -0.04, 0.02], ease: 'outCubic' },
        { t: d, euler: [0.01, -0.03, -0.02], ease: 'inOutCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.01, 0, -0.018] },
        { t: s, euler: [0.01, 0, -0.018] },
        { t: 1.78, euler: [0.11, 0.05, -0.07], ease: 'outExpo' },
        { t: 2.44, euler: [-0.11, 0.07, -0.1], ease: 'outBack' },
        { t: 3.78, euler: [-0.18, 0.09, -0.13], ease: 'outCubic' },
        { t: 4.74, euler: [-0.32, 0.12, -0.18], ease: 'outExpo' },
        { t: 6.72, euler: [-0.08, 0.03, -0.04], ease: 'outCubic' },
        { t: d, euler: [0.01, 0, -0.018], ease: 'inOutCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.018, 0, 0.018] },
        { t: s, euler: [0.018, 0, 0.018] },
        { t: 1.78, euler: [0.12, -0.05, 0.07], ease: 'outExpo' },
        { t: 2.44, euler: [-0.12, -0.07, 0.1], ease: 'outBack' },
        { t: 3.78, euler: [-0.2, -0.09, 0.13], ease: 'outCubic' },
        { t: 4.74, euler: [-0.34, -0.12, 0.18], ease: 'outExpo' },
        { t: 6.72, euler: [-0.08, -0.03, 0.04], ease: 'outCubic' },
        { t: d, euler: [0.018, 0, 0.018], ease: 'inOutCubic' },
      ],
      hairBack: [
        // Strictly positive X sway (flares outward away from collar — zero collar clipping!)
        { t: 0.0, euler: [0.02, 0, 0] },
        { t: s, euler: [0.02, 0, 0] },
        { t: 2.44, euler: [0.18, 0, 0], ease: 'outBack' },
        { t: 3.78, euler: [0.3, 0, 0], ease: 'outCubic' },
        { t: 4.74, euler: [0.46, 0, 0], ease: 'outExpo' },
        { t: 6.72, euler: [0.12, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.018, 0, 0], ease: 'inOutCubic' },
      ],
      // LEFT ARM: Reaches bronze lever (1.15-1.46s) -> forceful rack back (1.46-1.72s) -> cradle barrel!
      upperArmL: [
        { t: 0.0, euler: [-0.72, -0.28, -0.22] },
        { t: s, euler: [-0.72, -0.28, -0.22] },
        { t: 1.46, euler: [-0.96, -0.34, -0.12], ease: 'inOutCubic' },
        { t: 1.72, euler: [-0.42, -0.18, -0.44], ease: 'outExpo' },
        { t: 2.08, euler: [-0.5, -0.22, -0.38], ease: 'inOutCubic' },
        { t: 3.72, euler: [-1.22, -0.48, -0.22], ease: 'outBack' },
        { t: 4.54, euler: [-1.24, -0.5, -0.2], ease: 'inOutCubic' },
        { t: 4.68, euler: [-1.42, -0.44, -0.28], ease: 'outExpo' },
        { t: 6.65, euler: [-0.82, -0.28, -0.26], ease: 'outCubic' },
        { t: d, euler: [-0.5, -0.22, -0.26], ease: 'inOutCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.82, 0.2, -0.3] },
        { t: s, euler: [-0.82, 0.2, -0.3] },
        { t: 1.46, euler: [-0.62, 0.26, -0.22], ease: 'inOutCubic' },
        { t: 1.72, euler: [-1.48, 0.34, -0.48], ease: 'outExpo' },
        { t: 2.08, euler: [-1.34, 0.3, -0.42], ease: 'inOutCubic' },
        { t: 3.72, euler: [-0.84, 0.36, -0.42], ease: 'outBack' },
        { t: 4.54, euler: [-0.82, 0.36, -0.42], ease: 'inOutCubic' },
        { t: 4.68, euler: [-0.96, 0.32, -0.48], ease: 'outExpo' },
        { t: 6.65, euler: [-0.95, 0.2, -0.35], ease: 'outCubic' },
        { t: d, euler: [-0.94, 0.16, -0.34], ease: 'inOutCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.06, 0.08, -0.1] },
        { t: s, euler: [0.06, 0.08, -0.1] },
        { t: 1.46, euler: [0.2, 0.22, -0.32], ease: 'outCubic' },
        { t: 1.72, euler: [-0.24, 0.12, -0.48], ease: 'outExpo' },
        { t: 2.85, euler: [0.04, 0.08, -0.1], ease: 'outCubic' },
        { t: 4.68, euler: [-0.1, 0.06, -0.2], ease: 'outExpo' },
        { t: d, euler: [0.04, 0.04, -0.04], ease: 'inOutCubic' },
      ],
      upperArmR: [
        { t: 0.0, euler: [-0.64, 0.22, 0.24] },
        { t: s, euler: [-0.64, 0.22, 0.24] },
        { t: 1.46, euler: [-0.68, 0.22, 0.26], ease: 'inOutCubic' },
        { t: 1.74, euler: [-0.76, 0.26, 0.3], ease: 'outExpo' },
        { t: 2.4, euler: [-0.82, 0.2, 0.28], ease: 'inOutCubic' },
        { t: 3.72, euler: [-1.5, 0.14, 0.34], ease: 'outBack' },
        { t: 4.54, euler: [-1.52, 0.14, 0.34], ease: 'inOutCubic' },
        { t: 4.68, euler: [-1.42, 0.14, 0.36], ease: 'outExpo' },
        { t: 6.65, euler: [-0.56, 0.16, 0.2], ease: 'outCubic' },
        { t: d, euler: [-0.35, 0.16, 0.17], ease: 'inOutCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.8, -0.2, 0.14] },
        { t: s, euler: [-0.8, -0.2, 0.14] },
        { t: 1.74, euler: [-0.78, -0.22, 0.18], ease: 'outExpo' },
        { t: 3.72, euler: [-0.38, -0.2, 0.14], ease: 'outBack' },
        { t: 4.54, euler: [-0.38, -0.2, 0.14], ease: 'inOutCubic' },
        { t: 4.68, euler: [-0.46, -0.18, 0.18], ease: 'outExpo' },
        { t: 6.65, euler: [-0.68, -0.18, 0.12], ease: 'outCubic' },
        { t: d, euler: [-0.71, -0.18, 0.12], ease: 'inOutCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.02, -0.02, 0.02] },
        { t: s, euler: [0.02, -0.02, 0.02] },
        { t: 1.74, euler: [0.08, -0.04, 0.06], ease: 'outExpo' },
        { t: 3.72, euler: [0.06, -0.04, 0.04], ease: 'outCubic' },
        { t: 4.66, euler: [-0.14, 0.04, 0.08], ease: 'outExpo' },
        { t: d, euler: [0.02, -0.02, 0.02], ease: 'inOutCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [1.32, 0.18, -0.12] },
        { t: s, euler: [1.32, 0.18, -0.12] },
        { t: 1.74, euler: [1.38, 0.16, -0.16], ease: 'outExpo' },
        { t: 2.4, euler: [1.36, 0.14, -0.12], ease: 'inOutCubic' },
        { t: 3.72, euler: [1.9, 0.0, -0.14], ease: 'outBack' },
        { t: 4.54, euler: [1.9, 0.0, -0.14], ease: 'inOutCubic' },
        { t: 4.66, euler: [1.96, 0.0, -0.14], ease: 'outExpo' },
        { t: 6.65, euler: [1.1, 0.2, -0.08], ease: 'outCubic' },
        { t: d, euler: [0.96, 0.24, -0.06], ease: 'inOutCubic' },
      ],
      chargeLever: [
        { t: 0.0, euler: [0, 0, 0] },
        { t: 1.48, euler: [0, 0, 0] },
        { t: 1.72, euler: [0, 0, -0.44], ease: 'outExpo' },
        { t: 1.88, euler: [0, 0, 0.18], ease: 'outBack' },
        { t: 6.55, euler: [0, 0, 0.18] },
        { t: 6.95, euler: [0, 0, 0], ease: 'outBack' },
        { t: d, euler: [0, 0, 0] },
      ],
      barrelWingUpper: [
        { t: 0.0, euler: [0, 0, 0] },
        { t: 1.68, euler: [0, 0, 0] },
        { t: 2.02, euler: [-0.28, 0, 0], ease: 'outBack' },
        { t: 4.54, euler: [-0.34, 0, 0], ease: 'inOutCubic' },
        { t: 4.66, euler: [-0.42, 0, 0], ease: 'outExpo' },
        { t: 6.45, euler: [-0.28, 0, 0], ease: 'inOutCubic' },
        { t: 6.92, euler: [0, 0, 0], ease: 'outBack' },
        { t: d, euler: [0, 0, 0] },
      ],
      barrelWingLower: [
        { t: 0.0, euler: [0, 0, 0] },
        { t: 1.68, euler: [0, 0, 0] },
        { t: 2.02, euler: [0.28, 0, 0], ease: 'outBack' },
        { t: 4.54, euler: [0.34, 0, 0], ease: 'inOutCubic' },
        { t: 4.66, euler: [0.42, 0, 0], ease: 'outExpo' },
        { t: 6.45, euler: [0.28, 0, 0], ease: 'inOutCubic' },
        { t: 6.92, euler: [0, 0, 0], ease: 'outBack' },
        { t: d, euler: [0, 0, 0] },
      ],
      // Calibrated grounded leg poses (both boots match pelvis drop cleanly throughout drop-knee lunge!)
      thighL: [
        { t: 0.0, euler: [-0.26, 0.06, 0.08] },
        { t: s, euler: [-0.26, 0.06, 0.08] },
        { t: 2.75, euler: [-0.32, 0.06, 0.09], ease: 'inOutCubic' },
        { t: 3.72, euler: [-0.88, 0.1, 0.13], ease: 'outCubic' },
        { t: 4.54, euler: [-0.9, 0.1, 0.13], ease: 'inOutCubic' },
        { t: 4.7, euler: [-0.76, 0.1, 0.13], ease: 'outExpo' },
        { t: 6.65, euler: [-0.32, 0.07, 0.09], ease: 'outCubic' },
        { t: d, euler: [-0.24, 0.06, 0.08], ease: 'inOutCubic' },
      ],
      shinL: [
        { t: 0.0, euler: [0.4, 0, 0] },
        { t: s, euler: [0.4, 0, 0] },
        { t: 2.75, euler: [0.48, 0, 0], ease: 'inOutCubic' },
        { t: 3.72, euler: [1.06, 0, 0], ease: 'outCubic' },
        { t: 4.54, euler: [1.08, 0, 0], ease: 'inOutCubic' },
        { t: 4.7, euler: [1.02, 0, 0], ease: 'outExpo' },
        { t: 6.65, euler: [0.48, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.36, 0, 0], ease: 'inOutCubic' },
      ],
      footL: [
        { t: 0.0, euler: [-0.17, 0.08, -0.09] },
        { t: s, euler: [-0.17, 0.08, -0.09] },
        { t: 3.72, euler: [-0.3, 0.08, -0.12], ease: 'outCubic' },
        { t: 4.54, euler: [-0.3, 0.08, -0.12], ease: 'inOutCubic' },
        { t: 4.7, euler: [-0.24, 0.08, -0.11], ease: 'outExpo' },
        { t: 6.65, euler: [-0.16, 0.08, -0.09], ease: 'outCubic' },
        { t: d, euler: [-0.14, 0.08, -0.09], ease: 'inOutCubic' },
      ],
      thighR: [
        { t: 0.0, euler: [0.18, -0.1, -0.09] },
        { t: s, euler: [0.18, -0.1, -0.09] },
        { t: 2.75, euler: [0.22, -0.1, -0.1], ease: 'inOutCubic' },
        { t: 3.72, euler: [0.36, -0.14, -0.12], ease: 'outCubic' },
        { t: 4.54, euler: [0.38, -0.14, -0.12], ease: 'inOutCubic' },
        { t: 4.7, euler: [0.54, -0.16, -0.13], ease: 'outExpo' },
        { t: 6.65, euler: [0.22, -0.11, -0.1], ease: 'outCubic' },
        { t: d, euler: [0.16, -0.1, -0.09], ease: 'inOutCubic' },
      ],
      shinR: [
        { t: 0.0, euler: [0.1, 0, 0] },
        { t: s, euler: [0.1, 0, 0] },
        { t: 3.72, euler: [0.06, 0, 0], ease: 'outCubic' },
        { t: 4.54, euler: [0.06, 0, 0], ease: 'inOutCubic' },
        { t: 4.7, euler: [0.08, 0, 0], ease: 'outExpo' },
        { t: 6.65, euler: [0.12, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.08, 0, 0], ease: 'inOutCubic' },
      ],
      footR: [
        { t: 0.0, euler: [-0.3, -0.14, 0.07] },
        { t: s, euler: [-0.3, -0.14, 0.07] },
        { t: 3.72, euler: [-0.54, -0.16, 0.11], ease: 'outCubic' },
        { t: 4.54, euler: [-0.54, -0.16, 0.11], ease: 'inOutCubic' },
        { t: 4.7, euler: [-0.6, -0.16, 0.11], ease: 'outExpo' },
        { t: 6.65, euler: [-0.32, -0.14, 0.08], ease: 'outCubic' },
        { t: d, euler: [-0.26, -0.14, 0.07], ease: 'inOutCubic' },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.08, 0, 0.1] },
        { t: s, euler: [0.08, 0, 0.1] },
        { t: 1.82, euler: [0.22, 0, 0.18], ease: 'outCubic' },
        { t: 3.78, euler: [0.48, 0, 0.34], ease: 'outBack' },
        { t: 4.76, euler: [0.76, 0, 0.48], ease: 'outExpo' },
        { t: 6.72, euler: [0.22, 0, 0.14], ease: 'outCubic' },
        { t: d, euler: [0.06, 0, 0.08], ease: 'inOutCubic' },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.1, 0, -0.1] },
        { t: s, euler: [0.1, 0, -0.1] },
        { t: 1.82, euler: [0.24, 0, -0.18], ease: 'outCubic' },
        { t: 3.78, euler: [0.5, 0, -0.34], ease: 'outBack' },
        { t: 4.76, euler: [0.8, 0, -0.48], ease: 'outExpo' },
        { t: 6.72, euler: [0.24, 0, -0.14], ease: 'outCubic' },
        { t: d, euler: [0.08, 0, -0.08], ease: 'inOutCubic' },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.16, 0, 0] },
        { t: s, euler: [0.16, 0, 0] },
        { t: 1.84, euler: [0.3, 0, 0], ease: 'outCubic' },
        { t: 3.8, euler: [0.64, 0, 0], ease: 'outBack' },
        { t: 4.78, euler: [0.94, 0, 0], ease: 'outExpo' },
        { t: 6.75, euler: [0.28, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.14, 0, 0], ease: 'inOutCubic' },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0, 0.942, 0] },
        { t: s, pos: [0, 0.942, 0] },
        { t: 2.75, pos: [0, 0.936, 0], ease: 'inOutCubic' },
        { t: 3.72, pos: [0, 0.848, 0.14], ease: 'outCubic' },
        { t: 4.54, pos: [0, 0.844, 0.15], ease: 'inOutCubic' },
        { t: 4.7, pos: [0, 0.838, -0.02], ease: 'outExpo' },
        { t: 6.65, pos: [0, 0.928, -0.01], ease: 'outCubic' },
        { t: d, pos: [0, 0.946, 0], ease: 'inOutCubic' },
      ],
      chargeLever: [
        { t: 0.0, pos: [0.068, 0.068, 0.24] },
        { t: 1.48, pos: [0.068, 0.068, 0.24] },
        { t: 1.72, pos: [0.068, 0.068, 0.02], ease: 'outExpo' },
        { t: 1.88, pos: [0.068, 0.068, 0.06], ease: 'outBack' },
        { t: 6.55, pos: [0.068, 0.068, 0.06] },
        { t: 6.95, pos: [0.068, 0.068, 0.24], ease: 'outBack' },
        { t: d, pos: [0.068, 0.068, 0.24] },
      ],
      barrelWingUpper: [
        { t: 0.0, pos: [0, 0.088, 0.56] },
        { t: 1.68, pos: [0, 0.088, 0.56] },
        { t: 2.02, pos: [0, 0.132, 0.58], ease: 'outBack' },
        { t: 6.45, pos: [0, 0.132, 0.58] },
        { t: 6.92, pos: [0, 0.088, 0.56], ease: 'outBack' },
        { t: d, pos: [0, 0.088, 0.56] },
      ],
      barrelWingLower: [
        { t: 0.0, pos: [0, -0.036, 0.56] },
        { t: 1.68, pos: [0, -0.036, 0.56] },
        { t: 2.02, pos: [0, -0.082, 0.58], ease: 'outBack' },
        { t: 6.45, pos: [0, -0.082, 0.58] },
        { t: 6.92, pos: [0, -0.036, 0.56], ease: 'outBack' },
        { t: d, pos: [0, -0.036, 0.56] },
      ],
      railSlide: [
        { t: 0.0, pos: [0, 0.02, 0.28] },
        { t: s, pos: [0, 0.02, 0.28] },
        { t: 2.02, pos: [0, 0.02, 0.42], ease: 'outBack' },
        { t: 4.53, pos: [0, 0.02, 0.48], ease: 'inOutCubic' },
        { t: 4.64, pos: [0, 0.02, 0.1], ease: 'outExpo' },
        { t: 6.45, pos: [0, 0.02, 0.16], ease: 'inOutCubic' },
        { t: 6.95, pos: [0, 0.02, 0.28], ease: 'outBack' },
        { t: d, pos: [0, 0.02, 0.28] },
      ],
    },
  );
}

/**
 * 5. HIT (0.76s):
 * Sharp knockback flinch WITH authentic grounded knee flexion (eliminates previous -7cm floor sink!),
 * staggered shoulder/head whiplash, defensive left arm guard, and athletic step-recover.
 */
function createHitClip(): THREE.AnimationClip {
  const d = 0.76;
  return buildClipFromPoseTable(
    'hit',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.02, -0.22, 0.02] },
        { t: 0.15, euler: [-0.16, -0.34, 0.07], ease: 'outExpo' },
        { t: 0.46, euler: [-0.04, -0.26, 0.03], ease: 'inOutCubic' },
        { t: d, euler: [0.02, -0.22, 0.02], ease: 'outCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.04, 0.08, -0.015] },
        { t: 0.16, euler: [-0.14, 0.16, -0.06], ease: 'outExpo' },
        { t: 0.48, euler: [0.01, 0.1, -0.02], ease: 'inOutCubic' },
        { t: d, euler: [0.04, 0.08, -0.015], ease: 'outCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.028, 0.1, 0] },
        { t: 0.17, euler: [-0.22, 0.24, -0.1], ease: 'outExpo' },
        { t: 0.48, euler: [-0.02, 0.12, -0.03], ease: 'inOutCubic' },
        { t: d, euler: [0.028, 0.1, 0], ease: 'outCubic' },
      ],
      neck: [
        { t: 0.0, euler: [-0.015, 0.02, 0] },
        { t: 0.19, euler: [-0.08, -0.06, 0.06], ease: 'outExpo' },
        { t: d, euler: [-0.015, 0.02, 0], ease: 'outCubic' },
      ],
      head: [
        { t: 0.0, euler: [-0.025, 0.04, -0.015] },
        { t: 0.2, euler: [-0.18, -0.16, 0.14], ease: 'outExpo' },
        { t: 0.5, euler: [-0.06, -0.02, 0.03], ease: 'inOutCubic' },
        { t: d, euler: [-0.025, 0.04, -0.015], ease: 'outCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.02, 0.04, 0.02] },
        { t: 0.14, euler: [-0.18, 0.14, -0.14], ease: 'outExpo' },
        { t: d, euler: [0.02, 0.04, 0.02], ease: 'outCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [0.01, -0.03, -0.02] },
        { t: 0.18, euler: [0.12, -0.14, -0.1], ease: 'outExpo' },
        { t: d, euler: [0.01, -0.03, -0.02], ease: 'outCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.01, 0, -0.018] },
        { t: 0.22, euler: [-0.28, 0.1, -0.15], ease: 'outExpo' },
        { t: 0.54, euler: [0.05, -0.02, 0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.01, 0, -0.018], ease: 'outCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.018, 0, 0.018] },
        { t: 0.22, euler: [-0.28, -0.1, 0.15], ease: 'outExpo' },
        { t: 0.54, euler: [0.05, 0.02, -0.04], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0, 0.018], ease: 'outCubic' },
      ],
      hairBack: [
        { t: 0.0, euler: [0.018, 0, 0] },
        { t: 0.24, euler: [0.28, 0, 0], ease: 'outExpo' },
        { t: d, euler: [0.018, 0, 0], ease: 'outCubic' },
      ],
      upperArmL: [
        { t: 0.0, euler: [-0.5, -0.22, -0.26] },
        { t: 0.14, euler: [-1.18, -0.35, -0.56], ease: 'outExpo' },
        { t: 0.46, euler: [-0.74, -0.26, -0.34], ease: 'inOutCubic' },
        { t: d, euler: [-0.5, -0.22, -0.26], ease: 'outCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.94, 0.16, -0.34] },
        { t: 0.14, euler: [-1.42, 0.26, -0.54], ease: 'outExpo' },
        { t: d, euler: [-0.94, 0.16, -0.34], ease: 'outCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.04, 0.04, -0.04] },
        { t: 0.15, euler: [-0.18, 0.16, -0.24], ease: 'outExpo' },
        { t: d, euler: [0.04, 0.04, -0.04], ease: 'outCubic' },
      ],
      upperArmR: [
        { t: 0.0, euler: [-0.35, 0.16, 0.17] },
        { t: 0.17, euler: [0.16, 0.24, 0.4], ease: 'outExpo' },
        { t: d, euler: [-0.35, 0.16, 0.17], ease: 'outCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.71, -0.18, 0.12] },
        { t: 0.18, euler: [-0.5, -0.12, 0.18], ease: 'outExpo' },
        { t: d, euler: [-0.71, -0.18, 0.12], ease: 'outCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.02, -0.02, 0.02] },
        { t: 0.18, euler: [0.12, -0.08, 0.08], ease: 'outExpo' },
        { t: d, euler: [0.02, -0.02, 0.02], ease: 'outCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [0.96, 0.24, -0.06] },
        { t: 0.18, euler: [0.76, 0.34, 0.14], ease: 'outExpo' },
        { t: d, euler: [0.96, 0.24, -0.06], ease: 'outCubic' },
      ],
      // Real shock-absorbing leg flexion matching pelvis drop (zero floor penetration!)
      thighL: [
        { t: 0.0, euler: [-0.24, 0.06, 0.08] },
        { t: 0.15, euler: [-0.28, 0.08, 0.11], ease: 'outExpo' },
        { t: 0.46, euler: [-0.26, 0.07, 0.09], ease: 'inOutCubic' },
        { t: d, euler: [-0.24, 0.06, 0.08], ease: 'outCubic' },
      ],
      shinL: [
        { t: 0.0, euler: [0.36, 0, 0] },
        { t: 0.15, euler: [0.68, 0, 0], ease: 'outExpo' },
        { t: 0.46, euler: [0.46, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.36, 0, 0], ease: 'outCubic' },
      ],
      footL: [
        { t: 0.0, euler: [-0.14, 0.08, -0.09] },
        { t: 0.15, euler: [-0.22, 0.08, -0.14], ease: 'outExpo' },
        { t: d, euler: [-0.14, 0.08, -0.09], ease: 'outCubic' },
      ],
      thighR: [
        { t: 0.0, euler: [0.16, -0.1, -0.09] },
        { t: 0.15, euler: [0.34, -0.12, -0.13], ease: 'outExpo' },
        { t: 0.46, euler: [0.22, -0.1, -0.1], ease: 'inOutCubic' },
        { t: d, euler: [0.16, -0.1, -0.09], ease: 'outCubic' },
      ],
      shinR: [
        { t: 0.0, euler: [0.08, 0, 0] },
        { t: 0.15, euler: [0.3, 0, 0], ease: 'outExpo' },
        { t: 0.46, euler: [0.16, 0, 0], ease: 'inOutCubic' },
        { t: d, euler: [0.08, 0, 0], ease: 'outCubic' },
      ],
      footR: [
        { t: 0.0, euler: [-0.26, -0.14, 0.07] },
        { t: 0.15, euler: [-0.46, -0.14, 0.06], ease: 'outExpo' },
        { t: d, euler: [-0.26, -0.14, 0.07], ease: 'outCubic' },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.06, 0, 0.08] },
        { t: 0.22, euler: [0.42, 0, 0.28], ease: 'outExpo' },
        { t: d, euler: [0.06, 0, 0.08], ease: 'outCubic' },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.08, 0, -0.08] },
        { t: 0.22, euler: [0.46, 0, -0.28], ease: 'outExpo' },
        { t: d, euler: [0.08, 0, -0.08], ease: 'outCubic' },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.14, 0, 0] },
        { t: 0.24, euler: [0.64, 0, 0], ease: 'outExpo' },
        { t: d, euler: [0.14, 0, 0], ease: 'outCubic' },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0, 0.946, 0] },
        { t: 0.15, pos: [0, 0.916, -0.14], ease: 'outExpo' },
        { t: 0.46, pos: [0, 0.934, -0.04], ease: 'inOutCubic' },
        { t: d, pos: [0, 0.946, 0], ease: 'outCubic' },
      ],
    },
  );
}

/**
 * 6. VICTORY (2.40s):
 * Expressive multi-beat celebration: subtle exhale dip -> smooth railgun toss onto right shoulder +
 * confident left hand on hip -> overlapping heroic turn -> poised living breathing hold!
 */
function createVictoryClip(): THREE.AnimationClip {
  const d = 2.4;
  return buildClipFromPoseTable(
    'victory',
    d,
    {
      pelvis: [
        { t: 0.0, euler: [0.02, -0.22, 0.02] },
        { t: 0.3, euler: [0.05, -0.26, 0.04], ease: 'inQuad' }, // subtle anticipation dip
        { t: 0.95, euler: [-0.03, 0.18, -0.045], ease: 'outBack' },
        { t: 1.75, euler: [-0.015, 0.15, -0.03], ease: 'inOutCubic' },
        { t: d, euler: [-0.02, 0.16, -0.035], ease: 'inOutCubic' },
      ],
      spine: [
        { t: 0.0, euler: [0.04, 0.08, -0.015] },
        { t: 0.3, euler: [0.06, 0.1, -0.02], ease: 'inQuad' },
        { t: 0.98, euler: [-0.04, -0.06, 0.035], ease: 'outBack' },
        { t: 1.8, euler: [-0.02, -0.04, 0.025], ease: 'inOutCubic' },
        { t: d, euler: [-0.03, -0.05, 0.03], ease: 'inOutCubic' },
      ],
      chest: [
        { t: 0.0, euler: [0.028, 0.1, 0] },
        { t: 0.32, euler: [0.05, 0.12, -0.01], ease: 'inQuad' },
        { t: 1.02, euler: [-0.06, -0.1, 0.02], ease: 'outBack' },
        { t: 1.82, euler: [-0.035, -0.075, 0.015], ease: 'inOutCubic' },
        { t: d, euler: [-0.045, -0.085, 0.02], ease: 'inOutCubic' },
      ],
      neck: [
        { t: 0.0, euler: [-0.015, 0.02, 0] },
        { t: 1.08, euler: [-0.025, -0.04, -0.02], ease: 'outBack' },
        { t: d, euler: [-0.02, -0.03, -0.015], ease: 'inOutCubic' },
      ],
      head: [
        { t: 0.0, euler: [-0.025, 0.04, -0.015] },
        { t: 0.35, euler: [0.04, 0.02, 0.02], ease: 'inQuad' },
        { t: 1.12, euler: [-0.06, -0.08, -0.05], ease: 'outBack' },
        { t: 1.88, euler: [-0.03, -0.05, -0.035], ease: 'inOutCubic' },
        { t: d, euler: [-0.04, -0.06, -0.04], ease: 'inOutCubic' },
      ],
      shoulderL: [
        { t: 0.0, euler: [0.02, 0.04, 0.02] },
        { t: 0.88, euler: [-0.06, -0.06, 0.12], ease: 'outBack' },
        { t: d, euler: [-0.04, -0.05, 0.1], ease: 'inOutCubic' },
      ],
      shoulderR: [
        { t: 0.0, euler: [0.01, -0.03, -0.02] },
        { t: 0.56, euler: [-0.14, -0.08, 0.14], ease: 'inOutQuart' },
        { t: 1.02, euler: [-0.08, -0.04, 0.08], ease: 'outBack' },
        { t: d, euler: [-0.06, -0.04, 0.07], ease: 'inOutCubic' },
      ],
      hairBangL: [
        { t: 0.0, euler: [0.01, 0, -0.018] },
        { t: 1.18, euler: [-0.09, 0.06, 0.045], ease: 'outBack' },
        { t: 1.9, euler: [0.03, 0.015, 0.015], ease: 'inOutCubic' },
        { t: d, euler: [0.018, 0.02, 0.01], ease: 'inOutCubic' },
      ],
      hairBangR: [
        { t: 0.0, euler: [0.018, 0, 0.018] },
        { t: 1.18, euler: [-0.09, -0.06, -0.045], ease: 'outBack' },
        { t: 1.9, euler: [0.03, -0.015, -0.015], ease: 'inOutCubic' },
        { t: d, euler: [0.018, -0.02, -0.01], ease: 'inOutCubic' },
      ],
      hairBack: [
        { t: 0.0, euler: [0.018, 0, 0] },
        { t: 1.15, euler: [0.16, 0.04, 0.02], ease: 'outBack' },
        { t: d, euler: [0.04, 0.01, 0], ease: 'inOutCubic' },
      ],
      // Left arm swings confidently to hip
      upperArmL: [
        { t: 0.0, euler: [-0.5, -0.22, -0.26] },
        { t: 0.32, euler: [-0.36, -0.14, -0.12], ease: 'inQuad' },
        { t: 0.92, euler: [0.14, -0.12, 0.44], ease: 'outBack' },
        { t: 1.8, euler: [0.11, -0.1, 0.4], ease: 'inOutCubic' },
        { t: d, euler: [0.12, -0.12, 0.42], ease: 'inOutCubic' },
      ],
      forearmL: [
        { t: 0.0, euler: [-0.94, 0.16, -0.34] },
        { t: 0.92, euler: [-0.34, 0.26, -1.04], ease: 'outBack' },
        { t: d, euler: [-0.32, 0.25, -1.02], ease: 'inOutCubic' },
      ],
      handL: [
        { t: 0.0, euler: [0.04, 0.04, -0.04] },
        { t: 0.96, euler: [0.16, 0.1, -0.24], ease: 'outBack' },
        { t: d, euler: [0.14, 0.08, -0.22], ease: 'inOutCubic' },
      ],
      // Right arm smoothly slings railgun onto right shoulder
      upperArmR: [
        { t: 0.0, euler: [-0.35, 0.16, 0.17] },
        { t: 0.3, euler: [-0.18, 0.2, 0.14], ease: 'inQuad' },
        { t: 0.62, euler: [-1.48, 0.1, 0.36], ease: 'inOutQuart' },
        { t: 1.02, euler: [-1.22, 0.14, 0.28], ease: 'outBack' },
        { t: 1.82, euler: [-1.26, 0.14, 0.29], ease: 'inOutCubic' },
        { t: d, euler: [-1.24, 0.14, 0.28], ease: 'inOutCubic' },
      ],
      forearmR: [
        { t: 0.0, euler: [-0.71, -0.18, 0.12] },
        { t: 0.62, euler: [-1.1, -0.14, 0.16], ease: 'inOutQuart' },
        { t: 1.04, euler: [-1.42, -0.1, 0.18], ease: 'outBack' },
        { t: d, euler: [-1.4, -0.1, 0.18], ease: 'inOutCubic' },
      ],
      handR: [
        { t: 0.0, euler: [0.02, -0.02, 0.02] },
        { t: 0.64, euler: [-0.14, 0.06, 0.06], ease: 'inOutCubic' },
        { t: 1.04, euler: [0.08, -0.04, 0.02], ease: 'outBack' },
        { t: d, euler: [0.06, -0.03, 0.02], ease: 'inOutCubic' },
      ],
      weaponMount: [
        { t: 0.0, euler: [0.96, 0.24, -0.06] },
        { t: 0.32, euler: [0.76, 0.28, -0.04], ease: 'inQuad' },
        { t: 0.66, euler: [-0.45, 0.12, -0.1], ease: 'inOutQuart' },
        { t: 1.06, euler: [-0.84, 0.05, -0.12], ease: 'outBack' },
        { t: d, euler: [-0.8, 0.05, -0.12], ease: 'inOutCubic' },
      ],
      thighL: [
        { t: 0.0, euler: [-0.24, 0.06, 0.08] },
        { t: 0.3, euler: [-0.28, 0.07, 0.09], ease: 'inQuad' },
        { t: 0.96, euler: [-0.1, 0.12, 0.11], ease: 'outCubic' },
        { t: d, euler: [-0.1, 0.12, 0.11] },
      ],
      shinL: [
        { t: 0.0, euler: [0.36, 0, 0] },
        { t: 0.3, euler: [0.44, 0, 0], ease: 'inQuad' },
        { t: 0.96, euler: [0.16, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.16, 0, 0] },
      ],
      footL: [
        { t: 0.0, euler: [-0.14, 0.08, -0.09] },
        { t: 0.96, euler: [-0.04, 0.12, -0.07], ease: 'outCubic' },
        { t: d, euler: [-0.04, 0.12, -0.07] },
      ],
      thighR: [
        { t: 0.0, euler: [0.16, -0.1, -0.09] },
        { t: 0.3, euler: [0.2, -0.1, -0.1], ease: 'inQuad' },
        { t: 0.96, euler: [0.06, -0.08, -0.06], ease: 'outCubic' },
        { t: d, euler: [0.06, -0.08, -0.06] },
      ],
      shinR: [
        { t: 0.0, euler: [0.08, 0, 0] },
        { t: 0.3, euler: [0.14, 0, 0], ease: 'inQuad' },
        { t: 0.96, euler: [0.06, 0, 0], ease: 'outCubic' },
        { t: d, euler: [0.06, 0, 0] },
      ],
      footR: [
        { t: 0.0, euler: [-0.26, -0.14, 0.07] },
        { t: 0.96, euler: [-0.1, -0.08, 0.09], ease: 'outCubic' },
        { t: d, euler: [-0.1, -0.08, 0.09] },
      ],
      coatTailL: [
        { t: 0.0, euler: [0.06, 0, 0.08] },
        { t: 0.78, euler: [0.28, 0, 0.26], ease: 'outCubic' },
        { t: 1.38, euler: [0.08, 0, 0.1], ease: 'outBack' },
        { t: d, euler: [0.08, 0, 0.1] },
      ],
      coatTailR: [
        { t: 0.0, euler: [0.08, 0, -0.08] },
        { t: 0.78, euler: [0.3, 0, -0.24], ease: 'outCubic' },
        { t: 1.38, euler: [0.09, 0, -0.1], ease: 'outBack' },
        { t: d, euler: [0.09, 0, -0.1] },
      ],
      coatTailBack: [
        { t: 0.0, euler: [0.14, 0, 0] },
        { t: 0.84, euler: [0.38, 0, 0], ease: 'outCubic' },
        { t: 1.44, euler: [0.15, 0, 0], ease: 'outBack' },
        { t: d, euler: [0.15, 0, 0] },
      ],
    },
    {
      pelvis: [
        { t: 0.0, pos: [0, 0.946, 0] },
        { t: 0.3, pos: [0, 0.934, 0], ease: 'inQuad' },
        { t: 0.96, pos: [-0.02, 0.958, 0], ease: 'outBack' },
        { t: 1.8, pos: [-0.015, 0.962, 0], ease: 'inOutCubic' },
        { t: d, pos: [-0.02, 0.958, 0], ease: 'inOutCubic' },
      ],
    },
  );
}

export function createKaelenAnimationClips(): Record<KaelenClipName, THREE.AnimationClip> {
  return {
    idle: createIdleClip(),
    ready: createReadyClip(),
    skill: createSkillClip(),
    ultimate: createUltimateClip(),
    hit: createHitClip(),
    victory: createVictoryClip(),
  };
}
