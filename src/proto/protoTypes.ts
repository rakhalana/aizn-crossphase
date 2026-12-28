import * as THREE from 'three';

export type ProtoMode = 'blocky' | 'vrm';
export type ProtoQuality = 'standard' | 'mobile';
export type ProtoCameraView = 'battle' | 'closeup' | 'hero_34' | 'ots' | 'overview';
export type ProtoActionKind = 'skill' | 'ultimate';

export type KaelenClipName = 'idle' | 'ready' | 'skill' | 'ultimate' | 'hit' | 'victory';

export type KaelenExpression =
  | 'neutral'
  | 'focused'
  | 'smirk'
  | 'shout'
  | 'hurt'
  | 'shocked'
  | 'determined'
  | 'blink';

export const KAELEN_EXPRESSIONS: readonly KaelenExpression[] = [
  'neutral',
  'focused',
  'smirk',
  'shout',
  'hurt',
  'shocked',
  'determined',
  'blink',
] as const;

export const KAELEN_CLIPS: readonly KaelenClipName[] = [
  'idle',
  'ready',
  'skill',
  'ultimate',
  'hit',
  'victory',
] as const;

/** Shared duel coordinates matching Stage 1 inner slots (slotIndex = 1). */
export const KAELEN_DUEL_POS = new THREE.Vector3(-4.25, 0, -0.85);
export const TARGET_DUEL_POS = new THREE.Vector3(4.25, 0, -0.85);

/** Brisk Skill timing sheet for "Rail Trajectory" (total 2.10s, stays in Axiom Yard C1). */
export const SKILL_DURATION = 2.1;

export const SKILL_TIMING = {
  trigger: 0.0,
  aim: 0.55,
  silenceGap: 0.96,
  fire: 1.05,
  hitstopSec: 0.08, // 80ms (~5 crisp frames at 60fps) for heavier tactile shot impact
  impact: 1.13,
  recoil: 1.65,
  finish: 2.1,
} as const;

export const CUTIN_ANIM_SPEC = {
  cols: 3,
  rows: 2,
  frames: 6,
} as const;

/**
 * Master v2.3 Sequenced Ultimate timing sheet for "Zero-Point Railgun" (total 7.35s, strictly within 6-8s):
 * - Phase A (0.00 - 1.15s): Opaque 3D-Blocky Frame-Breakout Cut-In -> Eye Reticle Lock (0.72-0.88s) ->
 *   0.05s Lock Hold (0.88-0.93s) -> Eye-Anchored Zoom Rush (0.93-1.10s) -> Muzzle Tracer Line (1.05-1.12s) ->
 *   2-3 Frame Teal Flash (1.11-1.16s)!
 * - Phase B (1.15 - 7.35s): Grounded 3D Ultimate sequence with 4-hit cumulative rolling Total Damage!
 */
export const ULTIMATE_DURATION = 7.35;

export const ULTIMATE_TIMING = {
  trigger: 0.0, // 0.00 - 1.15s: Frame-Breakout Cut-In + Eye-Anchored Zoom-Lock + Teal Flash
  cutInLockStart: 0.72, // Reticle begins contracting toward Kaelen's exact eye coordinate
  cutInLockAt: 0.88, // Reticle snaps locked on eye -> 0.05s punch hold begins!
  cutInZoomStart: 0.93, // Exact 0.05s post-lock anticipation -> zoom-in toward eye pixel!
  cutInTracerStart: 1.05, // Thin cyan tracer shot fires from railgun muzzle right before flash
  cutInFlashStart: 1.11, // 2-3 frame (~0.05s) teal flash bridge (not full white!)
  splashEnd: 1.15, // Exact handoff: Cut-In unmounts 100% -> 3D Ultimate scene begins!
  leverCloseup: 1.15, // 1.15 - 2.05s: Macro close-up left hand racks charging lever + barrel wings unfold
  eyeLock: 2.05, // 2.05 - 2.90s: Continuous crane glide up barrel into cel-shaded hair & eye-lock smirk
  domainWipeStart: 2.9, // 2.90 - 3.20s: Full-opacity iris aperture wipe hiding arena swap cleanly!
  domainEnter: 3.05, // Exact apex of iris wipe -> Axiom Yard swaps invisibly to Ballistic Blueprint Void!
  aimCorridor: 4.0, // 3.05 - 4.55s: Continuous low orbit around grounded drop-knee lunge -> OTS corridor!
  silenceGap: 4.43, // 120ms silent tension beat right before trigger pull
  fire: 4.55, // 4.55s: Trigger pull + 5-frame hit-stop + 2-frame anime impact frame + mega rail beam
  hitstopSec: 5 / 60, // 5 frames at 60fps (~83.3ms)
  impactDomain: 4.72, // 4.72 - 5.80s: Cross-axis multi-hit beam blast inside Blueprint Void (Hits 1..3)
  domainShatter: 5.8, // 5.80 - 6.45s: Reality Shatter back to Axiom Yard (Finisher Hit 4 -> 7,460!)
  recoil: 6.45, // 6.45 - 7.35s: Rising settle, wings fold shut, barrel-height steam, smooth glide to battle cam
  finish: 7.35,
} as const;

export interface UltimateHitEvent {
  at: number;
  endAt: number;
  rollDur: number;
  damage: number;
  subtext: string;
  screenX: number;
  screenY: number;
  tier: 'tick' | 'finisher';
}

/** 4 cumulative damage ticks from initial beam contact through Reality Shatter explosion (sum = 7,460). */
export const ULTIMATE_HITS: readonly UltimateHitEvent[] = [
  { at: 4.74, endAt: 5.05, rollDur: 0.22, damage: 860, subtext: 'HIT 1', screenX: 0.46, screenY: 0.4, tier: 'tick' },
  { at: 5.06, endAt: 5.39, rollDur: 0.22, damage: 920, subtext: 'HIT 2', screenX: 0.59, screenY: 0.35, tier: 'tick' },
  { at: 5.4, endAt: 5.79, rollDur: 0.24, damage: 1060, subtext: 'HIT 3', screenX: 0.51, screenY: 0.38, tier: 'tick' },
  {
    at: 5.85,
    endAt: 6.44,
    rollDur: 0.34,
    damage: 4620,
    subtext: 'CRITICAL',
    screenX: 0.55,
    screenY: 0.32,
    tier: 'finisher',
  },
] as const;

export const ULTIMATE_TOTAL_DAMAGE = ULTIMATE_HITS.reduce((acc, h) => acc + h.damage, 0);

export interface CumulativeDamageState {
  active: boolean;
  displayValue: number;
  formatted: string;
  hitCount: number;
  pulse: number; // 0..1 spike right as each new hit lands
  appearProgress: number; // 0..1 smooth fade/slide in from Hit 1
}

/** Deterministically computes smoothly rolling cumulative Total Damage across all 4 hits at time t. */
export function computeCumulativeDamageAt(t: number): CumulativeDamageState {
  const firstAt = ULTIMATE_HITS[0].at;
  if (t < firstAt || t > ULTIMATE_DURATION + 0.01) {
    return {
      active: false,
      displayValue: 0,
      formatted: '0',
      hitCount: 0,
      pulse: 0,
      appearProgress: 0,
    };
  }

  let total = 0;
  let hitCount = 0;
  let pulse = 0;

  for (const hit of ULTIMATE_HITS) {
    if (t >= hit.at) {
      hitCount += 1;
      const u = THREE.MathUtils.clamp((t - hit.at) / hit.rollDur, 0, 1);
      const eased = 1 - Math.pow(1 - u, 3); // easeOutCubic smooth count-up!
      total += hit.damage * eased;
      const age = t - hit.at;
      if (age < 0.2) {
        pulse = Math.max(pulse, 1 - age / 0.2);
      }
    }
  }

  const displayValue = Math.min(ULTIMATE_TOTAL_DAMAGE, Math.round(total));
  return {
    active: true,
    displayValue,
    formatted: displayValue.toLocaleString('en-US'),
    hitCount,
    pulse,
    appearProgress: THREE.MathUtils.clamp((t - firstAt) / 0.2, 0, 1),
  };
}

export interface ProtoCutInAnchors {
  /** Normalized 0..1 eye position inside kaelen_ult_cutin_char.png */
  eyeX: number;
  eyeY: number;
  /** Normalized 0..1 railgun muzzle tip inside kaelen_ult_cutin_char.png */
  muzzleX: number;
  muzzleY: number;
  /** Projected 2D firing direction in degrees (0 = right, -90 = up) */
  barrelAngleDeg: number;
  /** Normalized 0..1 weapon core position for glow spill alignment */
  coreX: number;
  coreY: number;
}

export type ProtoStudioPoseName =
  | 'splash_action'
  | 'ult_cutin'
  | 'portrait_hud'
  | 'party_bust'
  | 'hound_portrait'
  | 'portrait_34'
  | 'splash_master'
  | 'splash'
  | 'cutin'
  | 'portrait';

export interface UltimateOverlayState {
  active: boolean;
  actionKind: ProtoActionKind;
  beatLabel: string;
  timeSec: number;
  domainActive: boolean;
  flashAlpha: number;
  flashColor: 'white' | 'teal' | 'dark_teal';
  impactFrameAlpha: number;
  domainShutterAlpha: number;
  speedLinesAlpha: number;
  vignetteAlpha: number;
  splashCutIn: {
    progress: number; // 0..1 across 0.00..1.15s
    timeSec: number;
    title: string;
  } | null;
  cutInTitle: string | null;
  cutInTag: string | null;
  damagePopup: {
    text: string;
    subtext: string;
    progress: number; // 0..1
    screenX: number; // 0..1 normalized
    screenY: number; // 0..1 normalized
    tier: 'skill' | 'tick' | 'finisher';
  } | null;
  totalBanner: {
    amount: string;
    rawValue: number;
    label: string;
    hitCount: number;
    progress: number; // 0..1
    pulse: number; // 0..1 punch on each tick!
  } | null;
}

export interface ProtoMetrics {
  mode: ProtoMode;
  quality: ProtoQuality;
  reducedEffects: boolean;
  reduceFlash: boolean;
  speedMultiplier: 1 | 2;
  ready: boolean;
  fpsCurrent: number;
  fpsAvg: number;
  fpsMin: number;
  drawCalls: number;
  triangles: number;
  heroDrawCalls: number;
  activeParticles: number;
  peakDrawCalls: number;
  peakParticles: number;
  domainActive: boolean;
  actionActive: boolean;
  activeActionKind: ProtoActionKind | null;
  ultimateActive: boolean;
  ultimateTime: number;
  ultimateDuration: number;
  canSkip: boolean;
}

export interface ProtoRunnerHandle {
  isReady: () => boolean;
  setCameraView: (view: ProtoCameraView, instant?: boolean) => void;
  setClip: (clip: KaelenClipName) => void;
  setExpression: (expr: KaelenExpression) => void;
  setReducedEffects: (enabled: boolean) => void;
  setReduceFlash?: (enabled: boolean) => void;
  setQuality: (quality: ProtoQuality) => void;
  setSpeedMultiplier?: (speed: 1 | 2) => void;
  setStudioPose?: (pose: ProtoStudioPoseName | null, bgHex?: string, framePhase?: number) => void;
  getStudioAnchors?: () => ProtoCutInAnchors | null;
  setCustomCamera?: (pos: [number, number, number], look: [number, number, number], fov?: number) => void;
  captureStudioPng?: () => string;
  seekClip?: (clip: KaelenClipName, timeSec: number) => void;
  playSkill?: () => void;
  seekSkill?: (timeSec: number) => void;
  playUltimate: () => void;
  skipUltimate: () => void;
  seekUltimate: (timeSec: number) => void;
  resetMetricsWindow: () => void;
  getMetrics: () => ProtoMetrics;
  dispose: () => void;
}
