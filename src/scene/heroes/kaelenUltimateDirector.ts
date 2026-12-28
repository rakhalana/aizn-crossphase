import * as THREE from 'three';
import {
  createBallisticBlueprintDomain,
  DOMAIN_BG_HEX,
  DOMAIN_FOG_HEX,
  type BallisticDomainHandle,
} from '../../proto/ballisticDomain';
import {
  createProtoAudioEngine,
  type ProtoAudioCue,
  type ProtoAudioEngine,
} from '../../proto/protoAudio';
import {
  KAELEN_DUEL_POS,
  SKILL_DURATION,
  SKILL_TIMING,
  TARGET_DUEL_POS,
  ULTIMATE_DURATION,
  ULTIMATE_TIMING,
  type KaelenExpression,
  type UltimateOverlayState,
} from '../../proto/protoTypes';
import {
  createZeroPointRailgunVfx,
  type ZeroPointRailgunVfxHandle,
} from '../../proto/zeroPointRailgunVfx';
import type { AnimeActorUnit } from '../AnimeActorUnit';

export interface KaelenUltimateParams {
  caster: AnimeActorUnit;
  primaryTarget: AnimeActorUnit;
  allActors: AnimeActorUnit[];
  totalDamage: number;
  isCrit: boolean;
  getSpeedMultiplier: () => number;
  reducedEffects: boolean;
  reduceFlash: boolean;
  onOverlay: (overlay: UltimateOverlayState | null) => void;
}

interface HitWindow {
  at: number;
  endAt: number;
  damage: number;
  subtext: string;
  tier: 'tick' | 'finisher';
  screenX: number;
  screenY: number;
}

function buildFourHitWindows(totalDamage: number, isCrit: boolean): HitWindow[] {
  const safeTotal = Math.max(4, Math.round(totalDamage));
  const h1 = Math.max(1, Math.floor(safeTotal * 0.12));
  const h2 = Math.max(1, Math.floor(safeTotal * 0.13));
  const h3 = Math.max(1, Math.floor(safeTotal * 0.15));
  const h4 = Math.max(1, safeTotal - h1 - h2 - h3);

  return [
    { at: 4.74, endAt: 5.06, damage: h1, subtext: 'PIERCE', tier: 'tick', screenX: 0.54, screenY: 0.44 },
    { at: 5.08, endAt: 5.4, damage: h2, subtext: 'RAIL SHOCK', tier: 'tick', screenX: 0.59, screenY: 0.36 },
    { at: 5.42, endAt: 5.76, damage: h3, subtext: 'PHASE LOCK', tier: 'tick', screenX: 0.51, screenY: 0.32 },
    {
      at: 5.84,
      endAt: 6.72,
      damage: h4,
      subtext: isCrit ? 'CRITICAL · ZERO-POINT' : 'ZERO-POINT',
      tier: 'finisher',
      screenX: 0.56,
      screenY: 0.38,
    },
  ];
}

function computeRollingTotalAt(t: number, hits: HitWindow[]) {
  if (t < hits[0].at || t >= 7.15) {
    return { active: false, formatted: '', displayValue: 0, hitCount: 0, appearProgress: 0, pulse: 0 };
  }
  let targetSum = 0;
  let prevSum = 0;
  let hitCount = 0;
  let lastHitAt = hits[0].at;
  for (const h of hits) {
    if (t >= h.at) {
      prevSum = targetSum;
      targetSum += h.damage;
      hitCount += 1;
      lastHitAt = h.at;
    }
  }
  const ageSinceHit = Math.max(0, t - lastHitAt);
  const rampDur = hitCount === hits.length ? 0.32 : 0.22;
  const ramp = Math.min(1, ageSinceHit / rampDur);
  const eased = 1 - Math.pow(1 - ramp, 3);
  const displayValue = Math.round(prevSum + (targetSum - prevSum) * eased);
  const pulse = Math.max(0, 1 - ageSinceHit / 0.24);
  return {
    active: true,
    formatted: displayValue.toLocaleString('en-US'),
    displayValue,
    hitCount,
    appearProgress: Math.min(1, (t - hits[0].at) / 0.24),
    pulse,
  };
}

function smoothstep(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Full 7.35-Second 2-Phase Cinematic Ultimate Director for Kaelen Vance ("Zero-Point Railgun")
 * in the main battle ArenaScene:
 * - Phase A (0.00 - 1.15s): 6-Frame Living Frame-Breakout Cut-In + Eye-Anchored Zoom-Lock + Teal Flash
 * - Phase B (1.15 - 7.35s): Tactile Lever Rack -> Barrel Wings Unfold -> Continuous Crane Eye-Lock ->
 *   Iris Wipe -> Ballistic Blueprint Void Ultimate Scene -> Drop-Knee Lunge -> 5-Frame Hit-Stop &
 *   2-Frame Anime Impact Frame -> Mega Rail Beam Multi-Hit -> 36-Shard Reality Shatter -> Cool Settle!
 */
export class KaelenUltimateDirector {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly backdropGroup: THREE.Object3D;
  private readonly dustPoints: THREE.Object3D;
  private readonly setArenaDim: (dim: number) => void;

  private domain: BallisticDomainHandle | null = null;
  private railVfx: ZeroPointRailgunVfxHandle | null = null;
  private audio: ProtoAudioEngine | null = null;

  private active = false;
  private rafId = 0;
  private resolveActive: (() => void) | null = null;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    backdropGroup: THREE.Object3D,
    dustPoints: THREE.Object3D,
    setArenaDim: (dim: number) => void,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.backdropGroup = backdropGroup;
    this.dustPoints = dustPoints;
    this.setArenaDim = setArenaDim;
  }

  private ensureRigResources(): void {
    if (!this.domain) {
      this.domain = createBallisticBlueprintDomain();
      this.domain.domainGroup.visible = false;
      this.domain.shatterGroup.visible = false;
      this.scene.add(this.domain.domainGroup);
      this.scene.add(this.domain.shatterGroup);
    }
    if (!this.railVfx) {
      this.railVfx = createZeroPointRailgunVfx();
      this.scene.add(this.railVfx.group);
    }
    if (!this.audio) {
      this.audio = createProtoAudioEngine();
      void this.audio.preload();
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public play(params: KaelenUltimateParams): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.ensureRigResources();
    const domain = this.domain!;
    const railVfx = this.railVfx!;
    const audio = this.audio!;
    const {
      caster,
      primaryTarget,
      allActors,
      totalDamage,
      isCrit,
      getSpeedMultiplier,
      reducedEffects,
      reduceFlash,
      onOverlay,
    } = params;

    const blockyHero = caster.getBlockyHero();
    if (!blockyHero) {
      return Promise.resolve();
    }

    this.active = true;

    // Save exact arena visuals so everything restores 100% seamlessly on exit
    const savedBg = this.scene.background;
    const savedFog = this.scene.fog;
    const savedFov = this.camera.fov;
    const savedCamPos = this.camera.position.clone();
    const savedCamQuat = this.camera.quaternion.clone();
    const savedCasterPos = caster.group.position.clone();
    const savedCasterRotY = caster.group.rotation.y;
    const savedTargetPos = primaryTarget.group.position.clone();
    const savedTargetRotY = primaryTarget.group.rotation.y;
    const savedTargetRotZ = primaryTarget.group.rotation.z;
    const savedVis = new Map<AnimeActorUnit, boolean>();
    for (const actor of allActors) {
      savedVis.set(actor, actor.group.visible);
      actor.setTacticalRingsHidden(true);
    }

    // Place Kaelen & Primary Target cleanly at the calibrated duel stage coordinates
    caster.setExternalCinematicControl(true);
    primaryTarget.setExternalCinematicControl(true);
    caster.group.position.copy(KAELEN_DUEL_POS);
    caster.group.rotation.y = Math.PI / 2;
    primaryTarget.group.position.copy(TARGET_DUEL_POS);
    primaryTarget.group.rotation.y = -Math.PI / 2;

    const domainBg = new THREE.Color(DOMAIN_BG_HEX);
    const domainFog = new THREE.FogExp2(DOMAIN_FOG_HEX, 0.032);
    let isDomainVisible = false;

    const setDomainVisibility = (on: boolean) => {
      if (isDomainVisible === on) return;
      isDomainVisible = on;
      domain.domainGroup.visible = on;
      this.backdropGroup.visible = !on;
      this.dustPoints.visible = !on;
      for (const actor of allActors) {
        if (actor !== caster && actor !== primaryTarget) {
          actor.group.visible = !on && (savedVis.get(actor) ?? true);
        }
      }
      if (on) {
        this.scene.background = domainBg;
        this.scene.fog = domainFog;
        this.setArenaDim(0.88);
      } else {
        this.scene.background = savedBg;
        this.scene.fog = savedFog;
      }
    };

    const hits = buildFourHitWindows(totalDamage, isCrit);
    const firedCues = new Set<ProtoAudioCue>();
    const triggerAudioOnce = (cue: ProtoAudioCue) => {
      if (firedCues.has(cue)) return;
      firedCues.add(cue);
      audio.playCue(cue, reducedEffects ? 0.62 : 0.88);
    };

    const tmpHead = new THREE.Vector3();
    const tmpLever = new THREE.Vector3();
    const tmpMuzzle = new THREE.Vector3();
    const posePos = new THREE.Vector3();
    const poseLook = new THREE.Vector3();
    const settleEndBattlePos = savedCamPos.clone();
    const settleEndBattleLook = TARGET_DUEL_POS.clone().lerp(KAELEN_DUEL_POS, 0.45).setY(1.1);

    let actionTime = 0;
    let elapsed = 0;
    let hitstopRemaining = 0;
    let hitstopTriggered = false;
    let lastNow = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(this.rafId);
      this.active = false;
      audio.stopAll();
      railVfx.reset();
      domain.reset();
      setDomainVisibility(false);
      this.backdropGroup.visible = true;
      this.dustPoints.visible = true;
      this.scene.background = savedBg;
      this.scene.fog = savedFog;
      this.setArenaDim(1.0);

      blockyHero.setChargeLevel(0);
      blockyHero.setExpression('determined');
      caster.setExternalCinematicControl(false);
      primaryTarget.setExternalCinematicControl(false);
      caster.group.position.copy(savedCasterPos);
      caster.group.rotation.y = savedCasterRotY;
      primaryTarget.group.position.copy(savedTargetPos);
      primaryTarget.group.rotation.y = savedTargetRotY;
      primaryTarget.group.rotation.z = savedTargetRotZ;
      primaryTarget.setHitFlashExternal(0);

      for (const actor of allActors) {
        actor.group.visible = savedVis.get(actor) ?? true;
        actor.setTacticalRingsHidden(false);
      }

      this.camera.position.copy(savedCamPos);
      this.camera.quaternion.copy(savedCamQuat);
      this.camera.fov = savedFov;
      this.camera.updateProjectionMatrix();

      onOverlay(null);
      const res = this.resolveActive;
      this.resolveActive = null;
      res?.();
    };

    const applyAt = (t: number, dtForFace: number) => {
      const splashActive = t < ULTIMATE_TIMING.splashEnd;
      const domainOn =
        !splashActive && t >= ULTIMATE_TIMING.domainEnter && t < ULTIMATE_TIMING.domainShatter;
      setDomainVisibility(domainOn);

      // Phase A holds 3D animation strictly at t = 0 until Splash finishes 100% at t = 1.15s
      caster.scrubBlockyUltimate(splashActive ? 0 : THREE.MathUtils.clamp(t, 0, ULTIMATE_DURATION));

      blockyHero.getHeadWorldPosition(tmpHead);
      if (blockyHero.getLeverWorldPosition) {
        blockyHero.getLeverWorldPosition(tmpLever);
      } else {
        blockyHero.getCenterWorldPosition(tmpLever);
      }
      blockyHero.getMuzzleWorldPosition(tmpMuzzle);

      // 1. Expression & Eye Gaze
      let expr: KaelenExpression = 'focused';
      let lookTarget: THREE.Vector3 = TARGET_DUEL_POS.clone().setY(0.95);
      if (t < ULTIMATE_TIMING.eyeLock) {
        expr = 'focused';
        lookTarget = tmpLever.clone();
      } else if (t < ULTIMATE_TIMING.domainEnter) {
        expr = t >= 2.4 ? 'smirk' : 'focused';
        lookTarget = this.camera.position.clone();
      } else if (t < ULTIMATE_TIMING.fire) {
        expr = 'determined';
      } else if (t < ULTIMATE_TIMING.recoil) {
        expr = 'shout';
      } else {
        expr = t >= 6.85 ? 'smirk' : 'determined';
      }
      blockyHero.setExpression(expr);

      // 2. Railgun Overclock Condenser HDR Glow
      let charge = 0;
      if (t >= 1.68 && t < ULTIMATE_TIMING.domainEnter) {
        charge = THREE.MathUtils.clamp((t - 1.68) / 0.58, 0, 0.9);
      } else if (t >= ULTIMATE_TIMING.domainEnter && t < ULTIMATE_TIMING.fire) {
        charge = 0.9 + THREE.MathUtils.clamp((t - ULTIMATE_TIMING.domainEnter) / 1.15, 0, 0.7);
      } else if (t >= ULTIMATE_TIMING.fire && t < ULTIMATE_TIMING.domainShatter) {
        charge = 1.85;
      } else if (t >= ULTIMATE_TIMING.domainShatter) {
        charge = Math.max(0, 1.15 * (1 - (t - ULTIMATE_TIMING.domainShatter) / 1.25));
      }
      blockyHero.setChargeLevel(charge);

      // 3. Smooth Continuous Camera Choreography
      let fov = 32;
      let shakeMag = 0;
      let beatLabel = '0.00s Splash Art Intro';
      let axiomDim = 0.56;

      const leverStartPos = new THREE.Vector3(tmpHead.x + 1.34, tmpHead.y - 0.06, tmpHead.z - 0.94);
      const leverEndPos = new THREE.Vector3(tmpHead.x + 1.44, tmpHead.y - 0.08, tmpHead.z - 0.98);
      const leverStartLook = new THREE.Vector3(tmpHead.x + 0.16, tmpHead.y - 0.14, tmpHead.z + 0.04);
      const leverEndLook = new THREE.Vector3(tmpHead.x + 0.2, tmpHead.y - 0.16, tmpHead.z + 0.04);
      const eyeLockPos = new THREE.Vector3(tmpHead.x + 0.94, tmpHead.y + 0.02, tmpHead.z - 0.28);
      const eyeLockLook = new THREE.Vector3(tmpHead.x + 0.02, tmpHead.y + 0.01, tmpHead.z);

      if (splashActive) {
        beatLabel = '0.00s 3D Blocky Splash Cut-In';
        posePos.copy(leverStartPos);
        poseLook.copy(leverStartLook);
        fov = 32;
      } else if (t < ULTIMATE_TIMING.eyeLock) {
        beatLabel = t < 1.72 ? '1.15s Tactile Lever Rack' : '1.72s Barrel Wings Unfold';
        const u = smoothstep(
          (t - ULTIMATE_TIMING.leverCloseup) / (ULTIMATE_TIMING.eyeLock - ULTIMATE_TIMING.leverCloseup),
        );
        posePos.lerpVectors(leverStartPos, leverEndPos, u);
        poseLook.lerpVectors(leverStartLook, leverEndLook, u);
        fov = THREE.MathUtils.lerp(32, 34, u);
        axiomDim = 0.6;
        if (t >= 1.68 && t < 1.82) {
          shakeMag = (reducedEffects ? 0.01 : 0.06) * (1 - (t - 1.68) / 0.14);
        }
      } else if (t < ULTIMATE_TIMING.domainEnter) {
        beatLabel = '2.05s Continuous Crane to Eye-Lock';
        const u = smoothstep(
          (t - ULTIMATE_TIMING.eyeLock) / (ULTIMATE_TIMING.domainEnter - ULTIMATE_TIMING.eyeLock),
        );
        const glide = smoothstep(Math.min(1, u * 1.42));
        const push = reducedEffects ? 0 : Math.max(0, u - 0.52) * 0.24;
        posePos.lerpVectors(leverEndPos, eyeLockPos, glide);
        posePos.x -= push;
        poseLook.lerpVectors(leverEndLook, eyeLockLook, glide);
        fov = THREE.MathUtils.lerp(34, 25, glide) - (reducedEffects ? 0 : Math.max(0, u - 0.58) * 2.0);
        axiomDim = THREE.MathUtils.lerp(0.6, 0.44, glide);
      } else if (t < ULTIMATE_TIMING.impactDomain) {
        beatLabel =
          t < ULTIMATE_TIMING.aimCorridor
            ? '3.05s Ultimate Scene: Drop-Knee Lunge'
            : t < ULTIMATE_TIMING.fire
              ? '4.00s Continuous Arc to Corridor OTS'
              : '4.55s Impact Frame + Mega Rail Beam';

        const lungePosA = new THREE.Vector3(KAELEN_DUEL_POS.x - 2.45, 0.98, KAELEN_DUEL_POS.z + 3.25);
        const lungePosB = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.98, 1.16, KAELEN_DUEL_POS.z + 2.35);
        const otsPosA = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.52, 1.38, KAELEN_DUEL_POS.z + 0.68);
        const otsPosB = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.18, 1.38, KAELEN_DUEL_POS.z + 0.58);
        const lungeLook = new THREE.Vector3(KAELEN_DUEL_POS.x + 2.2, 1.04, KAELEN_DUEL_POS.z);
        const otsLook = new THREE.Vector3(TARGET_DUEL_POS.x, 0.92, TARGET_DUEL_POS.z);

        if (t < ULTIMATE_TIMING.aimCorridor) {
          const u = smoothstep(
            (t - ULTIMATE_TIMING.domainEnter) / (ULTIMATE_TIMING.aimCorridor - ULTIMATE_TIMING.domainEnter),
          );
          if (u < 0.62) {
            const v = smoothstep(u / 0.62);
            posePos.lerpVectors(lungePosA, lungePosB, v);
            poseLook.copy(lungeLook);
            fov = THREE.MathUtils.lerp(42, 38, v);
          } else {
            const v = smoothstep((u - 0.62) / 0.38);
            posePos.lerpVectors(lungePosB, otsPosA, v);
            poseLook.lerpVectors(lungeLook, otsLook, v);
            fov = THREE.MathUtils.lerp(38, 35, v);
          }
          if (t < ULTIMATE_TIMING.domainEnter + 0.2) {
            shakeMag = (reducedEffects ? 0.015 : 0.12) * (1 - (t - ULTIMATE_TIMING.domainEnter) / 0.2);
          }
        } else {
          const u = smoothstep(
            (t - ULTIMATE_TIMING.aimCorridor) / (ULTIMATE_TIMING.fire - ULTIMATE_TIMING.aimCorridor),
          );
          posePos.lerpVectors(otsPosA, reducedEffects ? otsPosA : otsPosB, u);
          poseLook.copy(otsLook);
          fov = 35 - (reducedEffects ? 0 : u * 5.0);
          if (t >= ULTIMATE_TIMING.fire) {
            shakeMag = reducedEffects ? 0.03 : 0.26;
          }
        }
      } else if (t < ULTIMATE_TIMING.domainShatter) {
        beatLabel = '4.72s Blueprint Blast (Multi-Hit)';
        const u = smoothstep(
          (t - ULTIMATE_TIMING.impactDomain) / (ULTIMATE_TIMING.domainShatter - ULTIMATE_TIMING.impactDomain),
        );
        posePos.set(
          THREE.MathUtils.lerp(0.35, 1.75, u),
          THREE.MathUtils.lerp(2.45, 2.1, u),
          THREE.MathUtils.lerp(-6.15, -4.95, u),
        );
        poseLook.set(TARGET_DUEL_POS.x - 0.35, 0.96, TARGET_DUEL_POS.z);
        fov = THREE.MathUtils.lerp(38, 33, u);
        shakeMag = (reducedEffects ? 0.02 : 0.16) * (1 - u * 0.55);
      } else if (t < ULTIMATE_TIMING.recoil) {
        beatLabel = '5.80s Reality Shatter (Finisher)';
        const u = smoothstep(
          (t - ULTIMATE_TIMING.domainShatter) / (ULTIMATE_TIMING.recoil - ULTIMATE_TIMING.domainShatter),
        );
        posePos.set(
          THREE.MathUtils.lerp(0.45, 1.45, u),
          THREE.MathUtils.lerp(2.2, 1.72, u),
          THREE.MathUtils.lerp(4.35, 3.25, u),
        );
        poseLook.set(TARGET_DUEL_POS.x + 0.1, 0.92, TARGET_DUEL_POS.z);
        fov = THREE.MathUtils.lerp(40, 34, u);
        axiomDim = 0.72;
        shakeMag = (reducedEffects ? 0.035 : 0.32) * (1 - u);
      } else {
        beatLabel = t < 7.0 ? '6.45s Wings Fold + Barrel Steam' : '7.35s Smooth Return to Battle';
        const u = THREE.MathUtils.clamp(
          (t - ULTIMATE_TIMING.recoil) / (ULTIMATE_DURATION - ULTIMATE_TIMING.recoil),
          0,
          1,
        );
        const settlePos = new THREE.Vector3(KAELEN_DUEL_POS.x + 2.45, 1.24, KAELEN_DUEL_POS.z + 2.05);
        const settleLook = new THREE.Vector3(KAELEN_DUEL_POS.x + 0.42, 1.18, KAELEN_DUEL_POS.z);
        if (u < 0.62) {
          const v = smoothstep(u / 0.62);
          posePos.set(
            THREE.MathUtils.lerp(settlePos.x - 0.18, settlePos.x + 0.18, v),
            THREE.MathUtils.lerp(1.2, 1.28, v),
            THREE.MathUtils.lerp(settlePos.z - 0.15, settlePos.z + 0.18, v),
          );
          poseLook.copy(settleLook);
          fov = 34;
          axiomDim = THREE.MathUtils.lerp(0.8, 1.0, v);
        } else {
          const v = smoothstep((u - 0.62) / 0.38);
          const endSettlePos = new THREE.Vector3(settlePos.x + 0.18, 1.28, settlePos.z + 0.18);
          posePos.lerpVectors(endSettlePos, settleEndBattlePos, v);
          poseLook.lerpVectors(settleLook, settleEndBattleLook, v);
          fov = THREE.MathUtils.lerp(34, savedFov, v);
          axiomDim = 1.0;
        }
      }

      if (!domainOn) {
        this.setArenaDim(axiomDim);
      }

      if (domainOn) {
        const domElapsed = t - ULTIMATE_TIMING.domainEnter;
        const conv = THREE.MathUtils.clamp(
          (t - (ULTIMATE_TIMING.aimCorridor - 0.1)) /
            (ULTIMATE_TIMING.fire - (ULTIMATE_TIMING.aimCorridor - 0.1)),
          0,
          1,
        );
        domain.updateDomain(domElapsed, conv, KAELEN_DUEL_POS, TARGET_DUEL_POS, reducedEffects);
        domain.shatterGroup.visible = false;
      } else if (t >= ULTIMATE_TIMING.domainShatter) {
        domain.updateShatter(
          t - ULTIMATE_TIMING.domainShatter,
          TARGET_DUEL_POS.clone().add(new THREE.Vector3(-1.2, 0.3, 0)),
          reducedEffects,
        );
      } else {
        domain.shatterGroup.visible = false;
      }

      const shakeX = shakeMag > 0 ? Math.sin(t * 97.0) * shakeMag : 0;
      const shakeY = shakeMag > 0 ? Math.cos(t * 113.0) * shakeMag * 0.8 : 0;
      this.camera.position.set(posePos.x + shakeX, posePos.y + shakeY, posePos.z);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(poseLook);

      // 4. Target Multi-Hit Vibrate & Reality-Shatter Knockback
      if (t >= ULTIMATE_TIMING.impactDomain && t < ULTIMATE_TIMING.domainShatter) {
        const vibAge = t - ULTIMATE_TIMING.impactDomain;
        const vib = Math.sin(vibAge * 58) * 0.14;
        primaryTarget.group.position.set(
          TARGET_DUEL_POS.x + 0.36 + vib,
          TARGET_DUEL_POS.y + 0.08,
          TARGET_DUEL_POS.z,
        );
        primaryTarget.group.rotation.z = -0.16;
        const pulse = (Math.sin(vibAge * 24) * 0.5 + 0.5) * 0.72;
        primaryTarget.setHitFlashExternal(pulse);
      } else if (t >= ULTIMATE_TIMING.domainShatter && t < 6.95) {
        const impAge = t - ULTIMATE_TIMING.domainShatter;
        const knock = Math.sin(Math.min(1, impAge / 0.48) * Math.PI) * Math.exp(-impAge * 2.2);
        primaryTarget.group.position.set(
          TARGET_DUEL_POS.x + knock * 1.12,
          TARGET_DUEL_POS.y + knock * 0.24,
          TARGET_DUEL_POS.z,
        );
        primaryTarget.group.rotation.z = -knock * 0.32;
        primaryTarget.setHitFlashExternal(impAge < 0.18 ? 1 - impAge / 0.18 : 0);
      } else {
        primaryTarget.group.position.copy(TARGET_DUEL_POS);
        primaryTarget.group.rotation.z = 0;
        primaryTarget.setHitFlashExternal(0);
      }

      // 5. Update Kaelen face/toon + VFX
      blockyHero.updateLookAndToon(dtForFace, elapsed, lookTarget, false);
      if (splashActive) {
        railVfx.reset();
      } else {
        railVfx.updateAtTime(
          'ultimate',
          t,
          KAELEN_DUEL_POS,
          tmpMuzzle,
          tmpLever,
          TARGET_DUEL_POS,
          reducedEffects,
        );
      }

      // 6. Emit v2.4 Overlay State
      const softFlash = reduceFlash || reducedEffects;
      let impactFrameAlpha = 0;
      if (!softFlash && t >= ULTIMATE_TIMING.fire && t < ULTIMATE_TIMING.fire + 0.085) {
        impactFrameAlpha = 1.0 - (t - ULTIMATE_TIMING.fire) / 0.085;
      }

      let domainShutterAlpha = 0;
      const wipeHalf = 0.15;
      const distToEnter = Math.abs(t - ULTIMATE_TIMING.domainEnter);
      if (!splashActive && distToEnter < wipeHalf) {
        domainShutterAlpha = Math.pow(1 - distToEnter / wipeHalf, 0.65);
      }

      let flashAlpha = 0;
      let flashColor: UltimateOverlayState['flashColor'] = 'teal';
      if (t >= ULTIMATE_TIMING.cutInFlashStart && t < ULTIMATE_TIMING.splashEnd + 0.055) {
        const peakAt = ULTIMATE_TIMING.splashEnd;
        const dist = t < peakAt ? (peakAt - t) / 0.04 : (t - peakAt) / 0.055;
        const env = Math.max(0, 1 - dist);
        flashColor = softFlash ? 'dark_teal' : 'teal';
        flashAlpha = (softFlash ? 0.52 : 0.88) * env;
      } else if (!splashActive && Math.abs(t - ULTIMATE_TIMING.domainShatter) < 0.09) {
        const fNorm = 1 - Math.abs(t - ULTIMATE_TIMING.domainShatter) / 0.09;
        flashColor = softFlash ? 'dark_teal' : 'teal';
        flashAlpha = (softFlash ? 0.34 : 0.76) * fNorm;
      } else if (
        !softFlash &&
        !splashActive &&
        t >= ULTIMATE_TIMING.impactDomain - 0.025 &&
        t < ULTIMATE_TIMING.impactDomain + 0.045
      ) {
        flashColor = 'teal';
        flashAlpha = 0.38 * (1 - Math.abs(t - ULTIMATE_TIMING.impactDomain) / 0.045);
      }

      let speedLinesAlpha = 0;
      if (!reducedEffects && !splashActive) {
        if (t >= ULTIMATE_TIMING.eyeLock + 0.28 && t < ULTIMATE_TIMING.domainEnter) {
          speedLinesAlpha = 0.52;
        } else if (t >= ULTIMATE_TIMING.fire && t < 5.45) {
          speedLinesAlpha = 0.72 * (1 - (t - ULTIMATE_TIMING.fire) / 0.9);
        }
      }

      let damagePopup: UltimateOverlayState['damagePopup'] = null;
      for (const hit of hits) {
        if (t >= hit.at && t < hit.endAt) {
          damagePopup = {
            text: hit.damage.toLocaleString('en-US'),
            subtext: hit.subtext,
            progress: THREE.MathUtils.clamp((t - hit.at) / Math.max(0.05, hit.endAt - hit.at), 0, 1),
            screenX: hit.screenX,
            screenY: hit.screenY,
            tier: hit.tier,
          };
          break;
        }
      }

      const cumDmg = computeRollingTotalAt(t, hits);
      onOverlay({
        active: true,
        actionKind: 'ultimate',
        beatLabel,
        timeSec: t,
        domainActive: domainOn,
        flashAlpha,
        flashColor,
        impactFrameAlpha,
        domainShutterAlpha,
        speedLinesAlpha,
        vignetteAlpha: splashActive ? 0 : domainOn ? 0.4 : t < 6.95 ? 0.28 : 0.08,
        splashCutIn: splashActive
          ? {
              progress: THREE.MathUtils.clamp(t / ULTIMATE_TIMING.splashEnd, 0, 1),
              timeSec: t,
              title: 'ZERO-POINT RAILGUN',
            }
          : null,
        cutInTitle: null,
        cutInTag: null,
        damagePopup,
        totalBanner: cumDmg.active
          ? {
              amount: cumDmg.formatted,
              rawValue: cumDmg.displayValue,
              label:
                cumDmg.hitCount > 1
                  ? `TOTAL DAMAGE · ${cumDmg.hitCount} HITS`
                  : 'TOTAL DAMAGE · 1 HIT',
              hitCount: cumDmg.hitCount,
              progress: cumDmg.appearProgress,
              pulse: cumDmg.pulse,
            }
          : null,
      });
    };

    return new Promise<void>((resolve) => {
      this.resolveActive = resolve;
      applyAt(0, 0);

      const tick = (now: number) => {
        if (this.disposed || !this.active) {
          cleanup();
          return;
        }

        const rawDt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
        lastNow = now;

        if (hitstopRemaining > 0) {
          hitstopRemaining = Math.max(0, hitstopRemaining - rawDt);
          this.rafId = requestAnimationFrame(tick);
          return;
        }

        const speed = Math.max(1, getSpeedMultiplier());
        elapsed += rawDt;
        actionTime += rawDt * speed;

        if (actionTime >= ULTIMATE_TIMING.trigger) triggerAudioOnce('trigger');
        if (actionTime >= 1.46) triggerAudioOnce('lever');
        if (actionTime >= ULTIMATE_TIMING.domainWipeStart) {
          triggerAudioOnce('domain');
          triggerAudioOnce('charge');
        }
        if (actionTime >= ULTIMATE_TIMING.fire) {
          triggerAudioOnce('fire');
          if (!hitstopTriggered && !reducedEffects) {
            hitstopTriggered = true;
            hitstopRemaining = ULTIMATE_TIMING.hitstopSec / speed;
          }
        }
        if (actionTime >= ULTIMATE_TIMING.domainShatter) {
          triggerAudioOnce('shatter');
          triggerAudioOnce('impact');
        }
        if (actionTime >= ULTIMATE_TIMING.recoil) triggerAudioOnce('cooldown');

        if (actionTime >= ULTIMATE_DURATION) {
          cleanup();
          return;
        }

        applyAt(actionTime, rawDt * speed);
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    });
  }

  /**
   * Full 2.10-Second v2.4 Skill "Rail Trajectory" Choreography in the main battle ArenaScene:
   * - Single continuous gameplay camera (zero jarring cuts!) with aim push-in + directional blast shake
   * - Muzzle flash + railgun recoil kick + body shove-back + 0.08s hit-stop
   * - Heavy enemy flinch/knockback + pitch-up + shudder + white hit flash
   * - Exact engine damage popup + VECTOR LOCK +1 + rolling TOTAL DAMAGE banner + 4 local .wav cues!
   */
  public playSkill(params: KaelenUltimateParams): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.ensureRigResources();
    const railVfx = this.railVfx!;
    const audio = this.audio!;
    const {
      caster,
      primaryTarget,
      totalDamage,
      isCrit,
      getSpeedMultiplier,
      reducedEffects,
      reduceFlash,
      onOverlay,
    } = params;

    const blockyHero = caster.getBlockyHero();
    if (!blockyHero) {
      return Promise.resolve();
    }

    this.active = true;

    const savedCamPos = this.camera.position.clone();
    const savedCamQuat = this.camera.quaternion.clone();
    const savedFov = this.camera.fov;
    const savedTargetPos = primaryTarget.group.position.clone();
    const savedTargetRotZ = primaryTarget.group.rotation.z;
    const baseLook = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(savedCamQuat)
      .multiplyScalar(7.5)
      .add(savedCamPos);

    caster.setExternalCinematicControl(true);
    primaryTarget.setExternalCinematicControl(true);

    const casterOrigin = caster.group.position.clone();
    const targetOrigin = primaryTarget.group.position.clone();
    const shotDir = new THREE.Vector3().subVectors(targetOrigin, casterOrigin).setY(0);
    if (shotDir.lengthSq() < 0.001) shotDir.set(1, 0, 0);
    shotDir.normalize();

    const safeDmg = Math.max(1, Math.round(totalDamage));
    const firedCues = new Set<ProtoAudioCue>();
    const triggerAudioOnce = (cue: ProtoAudioCue) => {
      if (firedCues.has(cue)) return;
      firedCues.add(cue);
      audio.playCue(cue, reducedEffects ? 0.62 : 0.88);
    };

    const tmpMuzzle = new THREE.Vector3();
    const tmpLever = new THREE.Vector3();
    const posePos = new THREE.Vector3();

    let actionTime = 0;
    let elapsed = 0;
    let hitstopRemaining = 0;
    let hitstopTriggered = false;
    let lastNow = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(this.rafId);
      this.active = false;
      audio.stopAll();
      railVfx.reset();
      this.setArenaDim(1.0);

      blockyHero.setChargeLevel(0);
      blockyHero.setExpression('determined');
      caster.setExternalCinematicControl(false);
      primaryTarget.setExternalCinematicControl(false);
      primaryTarget.group.position.copy(savedTargetPos);
      primaryTarget.group.rotation.z = savedTargetRotZ;
      primaryTarget.setHitFlashExternal(0);

      this.camera.position.copy(savedCamPos);
      this.camera.quaternion.copy(savedCamQuat);
      this.camera.fov = savedFov;
      this.camera.updateProjectionMatrix();

      onOverlay(null);
      const res = this.resolveActive;
      this.resolveActive = null;
      res?.();
    };

    const applyAt = (t: number, dtForFace: number) => {
      caster.scrubBlockyClip('skill', THREE.MathUtils.clamp(t, 0, SKILL_DURATION));

      let expr: KaelenExpression = 'focused';
      if (t >= SKILL_TIMING.fire && t < SKILL_TIMING.recoil) {
        expr = 'shout';
      } else if (t >= SKILL_TIMING.recoil) {
        expr = 'determined';
      }
      blockyHero.setExpression(expr);

      let charge = 0;
      if (t < SKILL_TIMING.fire) {
        charge = THREE.MathUtils.clamp(t / SKILL_TIMING.fire, 0, 1) * 0.95;
      } else if (t < 1.45) {
        charge = 1.2;
      } else {
        charge = Math.max(0, 0.8 * (1 - (t - 1.45) / 0.65));
      }
      blockyHero.setChargeLevel(charge);

      // Single Continuous Gameplay Battle Camera (zero jarring cuts!)
      posePos.copy(savedCamPos);
      let fov = savedFov;
      let shakeX = 0;
      let shakeY = 0;
      let beatLabel = 'Skill: Rail Trajectory';
      let dimTarget = 0.92;

      if (t < SKILL_TIMING.fire) {
        const aimU = THREE.MathUtils.clamp(t / SKILL_TIMING.fire, 0, 1);
        const aimEase = aimU * aimU * (3 - 2 * aimU);
        posePos.addScaledVector(shotDir, aimEase * (reducedEffects ? 0.06 : 0.22));
        posePos.y -= aimEase * (reducedEffects ? 0.02 : 0.05);
        fov = THREE.MathUtils.lerp(savedFov, Math.max(26, savedFov - (reducedEffects ? 0.8 : 2.4)), aimEase);
        dimTarget = THREE.MathUtils.lerp(0.95, 0.86, aimEase);
      } else if (t < SKILL_TIMING.recoil) {
        const fireAge = t - SKILL_TIMING.fire;
        const impAge = Math.max(0, t - SKILL_TIMING.impact);
        const settleU = THREE.MathUtils.clamp(
          fireAge / (SKILL_TIMING.recoil - SKILL_TIMING.fire),
          0,
          1,
        );
        const recoilKick = Math.exp(-fireAge * 9.5) * (reducedEffects ? 0.04 : 0.26);
        posePos.addScaledVector(shotDir, (1 - settleU) * 0.22 - recoilKick);
        posePos.y -= (1 - settleU) * 0.05;
        fov = THREE.MathUtils.lerp(
          Math.max(26, savedFov - (reducedEffects ? 0.8 : 2.4)),
          savedFov - 0.4,
          settleU,
        );
        dimTarget = THREE.MathUtils.lerp(0.84, 0.94, settleU);

        if (fireAge < 0.2) {
          const fDecay = (1 - fireAge / 0.2) * (reducedEffects ? 0.03 : 0.22);
          shakeX += -Math.cos(fireAge * 92) * fDecay;
          shakeY += Math.sin(fireAge * 116) * fDecay * 0.58;
        }
        if (t >= SKILL_TIMING.impact && impAge < 0.34) {
          const iDecay = Math.exp(-impAge * 6.5) * (reducedEffects ? 0.04 : 0.28);
          shakeX += Math.sin(impAge * 104) * iDecay;
          shakeY += Math.cos(impAge * 128) * iDecay * 0.65;
        }
      } else {
        const u = THREE.MathUtils.clamp((t - SKILL_TIMING.recoil) / 0.45, 0, 1);
        fov = THREE.MathUtils.lerp(savedFov - 0.4, savedFov, u);
        dimTarget = THREE.MathUtils.lerp(0.94, 1.0, u);
      }

      this.setArenaDim(dimTarget);
      this.camera.position.set(posePos.x + shakeX, posePos.y + shakeY, posePos.z);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(baseLook);
      this.camera.updateMatrixWorld(true);

      // Heavy Enemy Hit Reaction (shove back + pitch-up + shudder + white hit flash!)
      if (t >= SKILL_TIMING.impact && t < 1.96) {
        const impAge = t - SKILL_TIMING.impact;
        const launch = impAge < 0.14 ? 1 - Math.pow(1 - impAge / 0.14, 3) : 1;
        const recover = impAge > 0.42 ? THREE.MathUtils.clamp((impAge - 0.42) / 0.41, 0, 1) : 0;
        const recEase = recover * recover * (3 - 2 * recover);
        const shoveDist = launch * (1 - recEase) * 1.15;
        const airArc = impAge < 0.42 ? Math.sin((impAge / 0.42) * Math.PI) * 0.26 : 0;
        const landBounce =
          impAge >= 0.42 && impAge < 0.58
            ? Math.sin(((impAge - 0.42) / 0.16) * Math.PI) * 0.05
            : 0;
        const shudder = impAge < 0.26 ? Math.sin(impAge * 138) * 0.075 * (1 - impAge / 0.26) : 0;
        const pitchUp = launch * (1 - Math.min(1, Math.max(0, (impAge - 0.24) / 0.36))) * 0.38;

        primaryTarget.group.position
          .copy(targetOrigin)
          .addScaledVector(shotDir, shoveDist + shudder);
        primaryTarget.group.position.y = targetOrigin.y + airArc + landBounce;
        primaryTarget.group.rotation.z = -pitchUp;
        primaryTarget.setHitFlashExternal(impAge < 0.16 ? 1 - impAge / 0.16 : 0);
      } else {
        primaryTarget.group.position.copy(targetOrigin);
        primaryTarget.group.rotation.z = savedTargetRotZ;
        primaryTarget.setHitFlashExternal(0);
      }

      const lookTarget = primaryTarget.group.position.clone().setY(0.95);
      blockyHero.updateLookAndToon(dtForFace, elapsed, lookTarget, false);
      blockyHero.getMuzzleWorldPosition(tmpMuzzle);
      if (blockyHero.getLeverWorldPosition) {
        blockyHero.getLeverWorldPosition(tmpLever);
      } else {
        blockyHero.getCenterWorldPosition(tmpLever);
      }
      railVfx.updateAtTime(
        'skill',
        t,
        casterOrigin,
        tmpMuzzle,
        tmpLever,
        primaryTarget.group.position,
        reducedEffects,
      );

      const popupWorld = primaryTarget.group.position.clone().add(new THREE.Vector3(0, 1.55, 0));
      const popupNdc = popupWorld.project(this.camera);
      const popupScreenX = THREE.MathUtils.clamp((popupNdc.x + 1) * 0.5, 0.35, 0.86);
      const popupScreenY = THREE.MathUtils.clamp((1 - popupNdc.y) * 0.5, 0.22, 0.52);

      const flashAlpha =
        !reducedEffects && !reduceFlash && t >= SKILL_TIMING.fire && t < SKILL_TIMING.fire + 0.04
          ? 0.32 * (1 - (t - SKILL_TIMING.fire) / 0.04)
          : 0;
      const damageActive = t >= SKILL_TIMING.impact && t < 1.88;
      const dmgAge = Math.max(0, t - SKILL_TIMING.impact);
      const rollRamp = Math.min(1, dmgAge / 0.22);
      const rolledVal = Math.round(safeDmg * (1 - Math.pow(1 - rollRamp, 3)));

      onOverlay({
        active: true,
        actionKind: 'skill',
        beatLabel,
        timeSec: t,
        domainActive: false,
        flashAlpha,
        flashColor: 'teal',
        impactFrameAlpha: 0,
        domainShutterAlpha: 0,
        speedLinesAlpha:
          !reducedEffects && t >= SKILL_TIMING.fire && t < 1.32
            ? 0.52 * (1 - (t - SKILL_TIMING.fire) / 0.27)
            : 0,
        vignetteAlpha: 0.14,
        splashCutIn: null,
        cutInTitle: null,
        cutInTag: null,
        damagePopup: damageActive
          ? {
              text: safeDmg.toLocaleString('en-US'),
              subtext: isCrit ? 'CRIT · VECTOR LOCK +1' : 'VECTOR LOCK +1',
              progress: THREE.MathUtils.clamp(dmgAge / 0.68, 0, 1),
              screenX: popupScreenX,
              screenY: popupScreenY,
              tier: 'skill',
            }
          : null,
        totalBanner: damageActive
          ? {
              amount: rolledVal.toLocaleString('en-US'),
              rawValue: rolledVal,
              label: 'TOTAL DAMAGE · RAIL TRAJECTORY',
              hitCount: 1,
              progress: Math.min(1, dmgAge / 0.2),
              pulse: Math.max(0, 1 - dmgAge / 0.24),
            }
          : null,
      });
    };

    return new Promise<void>((resolve) => {
      this.resolveActive = resolve;
      applyAt(0, 0);

      const tick = (now: number) => {
        if (this.disposed || !this.active) {
          cleanup();
          return;
        }
        const rawDt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
        lastNow = now;

        if (hitstopRemaining > 0) {
          hitstopRemaining = Math.max(0, hitstopRemaining - rawDt);
          this.rafId = requestAnimationFrame(tick);
          return;
        }

        const speed = Math.max(1, getSpeedMultiplier());
        elapsed += rawDt;
        actionTime += rawDt * speed;

        if (actionTime >= 0.05) triggerAudioOnce('charge');
        if (actionTime >= SKILL_TIMING.fire) {
          triggerAudioOnce('fire');
          if (!hitstopTriggered && !reducedEffects) {
            hitstopTriggered = true;
            hitstopRemaining = SKILL_TIMING.hitstopSec / speed;
          }
        }
        if (actionTime >= SKILL_TIMING.impact) triggerAudioOnce('impact');
        if (actionTime >= SKILL_TIMING.recoil) triggerAudioOnce('cooldown');

        if (actionTime >= SKILL_DURATION) {
          cleanup();
          return;
        }

        applyAt(actionTime, rawDt * speed);
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.active) {
      this.active = false;
      this.resolveActive?.();
      this.resolveActive = null;
    }
    if (this.domain) {
      this.scene.remove(this.domain.domainGroup);
      this.scene.remove(this.domain.shatterGroup);
      this.domain.dispose();
      this.domain = null;
    }
    if (this.railVfx) {
      this.scene.remove(this.railVfx.group);
      this.railVfx.dispose();
      this.railVfx = null;
    }
    if (this.audio) {
      this.audio.dispose();
      this.audio = null;
    }
  }
}
