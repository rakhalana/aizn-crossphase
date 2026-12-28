import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import { getCharacterById } from '../data/characters';
import { DOMAIN_META } from '../data/domains';
import { ENEMIES_BY_ID } from '../data/enemies';
import type { UnitState } from '../engine/types';
import { ArenaScene } from '../scene/ArenaScene';
import {
  KAELEN_DUEL_POS,
  TARGET_DUEL_POS,
  type KaelenClipName,
  type KaelenExpression,
  type ProtoCameraView,
  type ProtoMetrics,
  type ProtoQuality,
  type ProtoRunnerHandle,
  type UltimateOverlayState,
} from './protoTypes';

const VRM_ULTIMATE_DURATION = 1.65;

function createUnitState(
  id: 'kaelen' | 'enemy_rail_hound',
  team: 'teamA' | 'teamB',
  slotIndex: number,
): UnitState {
  const def = id === 'kaelen' ? getCharacterById('kaelen') : ENEMIES_BY_ID.enemy_rail_hound;
  return {
    unitId: `${team}_${slotIndex}_${def.id}`,
    characterId: def.id,
    combatantKind: def.combatantKind,
    name: def.name,
    team,
    slotIndex,
    faction: def.faction,
    domain: def.domain,
    role: def.role,
    passiveId: 'passiveId' in def ? def.passiveId : undefined,
    turnCounter: 1,
    maxHp: def.stats.hp,
    hp: def.stats.hp,
    shield: 0,
    shieldTurns: 0,
    atk: def.stats.atk,
    def: def.stats.def,
    spd: def.stats.spd,
    critRate: def.stats.critRate,
    critDmg: def.stats.critDmg,
    effectHit: def.stats.effectHit,
    effectRes: def.stats.effectRes,
    energy: 100,
    currentAV: 0,
    alive: true,
    strain: 0,
    stagger: 0,
    staggerMax: 0,
    statuses: [],
    upgradeModifier: {},
  };
}

/**
 * S0 Baseline Runner: mounts the exact unmodified ArenaScene('C1') with VRM Kaelen
 * and Hijacked Rail-Hound at shared duel slots and replays the existing BattleCoordinator
 * Zero-Point Railgun sequence for apples-to-apples comparison.
 */
export function createVrmBaselineRunner(
  container: HTMLElement,
  initialQuality: ProtoQuality,
  initialReduced: boolean,
  onOverlay: (overlay: UltimateOverlayState) => void,
): ProtoRunnerHandle {
  const arena = new ArenaScene(
    container,
    {},
    initialQuality === 'mobile' ? 'low' : 'standard',
    'C1',
  );

  const kaelenUnit = createUnitState('kaelen', 'teamA', 1);
  const houndUnit = createUnitState('enemy_rail_hound', 'teamB', 1);
  arena.syncUnits([kaelenUnit, houndUnit], kaelenUnit.unitId);

  let quality: ProtoQuality = initialQuality;
  let reducedEffects = initialReduced;
  let currentView: ProtoCameraView = 'battle';
  let disposed = false;

  // Ultimate timeline state (mirrors BattleCoordinator.ts:361-425 + 553-585)
  let ultActive = false;
  let ultTime = 0;
  let stageFired = false;
  let stageImpacted = false;

  // FPS & peak metrics tracking
  let lastPerf = performance.now();
  let fpsCurrent = 60;
  let fpsSum = 0;
  let fpsCount = 0;
  let fpsMin = 999;
  let peakDrawCalls = 0;
  let rafId = 0;

  const emptyOverlay = (): UltimateOverlayState => ({
    active: false,
    actionKind: 'ultimate',
    beatLabel: 'Idle',
    timeSec: 0,
    domainActive: false,
    flashAlpha: 0,
    flashColor: 'white',
    impactFrameAlpha: 0,
    domainShutterAlpha: 0,
    speedLinesAlpha: 0,
    vignetteAlpha: 0,
    splashCutIn: null,
    cutInTitle: null,
    cutInTag: null,
    damagePopup: null,
    totalBanner: null,
  });

  const applyView = (view: ProtoCameraView, instant = false) => {
    currentView = view;
    if (view === 'overview') {
      arena.cameraRig.setOverview();
    } else if (view === 'closeup') {
      arena.cameraRig.focusUltimateCaster(KAELEN_DUEL_POS, 'teamA');
    } else if (view === 'hero_34') {
      arena.cameraRig.setCutsceneShot(
        new THREE.Vector3(KAELEN_DUEL_POS.x + 2.35, 1.48, KAELEN_DUEL_POS.z + 1.85),
        new THREE.Vector3(KAELEN_DUEL_POS.x, 1.18, KAELEN_DUEL_POS.z),
        34,
        new THREE.Vector3(),
        instant,
      );
    } else if (view === 'ots') {
      arena.cameraRig.focusOverShoulder(KAELEN_DUEL_POS, TARGET_DUEL_POS, 'teamA');
    } else {
      // Standard battle OTS framing used in Stage 1
      arena.cameraRig.focusOverShoulder(KAELEN_DUEL_POS, TARGET_DUEL_POS, 'teamA');
    }
    if (instant) {
      for (let i = 0; i < 60; i += 1) {
        arena.cameraRig.update(0.05);
      }
    }
  };

  applyView('battle', true);

  const finishUltimate = () => {
    ultActive = false;
    ultTime = 0;
    stageFired = false;
    stageImpacted = false;
    arena.setUltimateBackdropDim(false);
    applyView(currentView, false);
    onOverlay(emptyOverlay());
  };

  const triggerFireBeat = () => {
    const kaelenNode = arena.getUnit(kaelenUnit.unitId);
    const houndNode = arena.getUnit(houndUnit.unitId);
    if (!kaelenNode || !houndNode) return;
    arena.cameraRig.focusImpactZone(houndNode.homePosition);
    soundEngine.playCast('axiom', true);
    kaelenNode.triggerLunge(houndNode.homePosition, 0.44, false);
    const domainColorHex = new THREE.Color(DOMAIN_META.kinetic.color).getHex();
    arena.vfx.spawnRailBeam(
      kaelenNode.getCenterWorldPosition(),
      houndNode.getCenterWorldPosition(),
      domainColorHex,
      true,
    );
  };

  const triggerImpactBeat = () => {
    const kaelenNode = arena.getUnit(kaelenUnit.unitId);
    const houndNode = arena.getUnit(houndUnit.unitId);
    soundEngine.playImpact(true, false, false);
    if (!reducedEffects) {
      arena.triggerHitstop(72);
      arena.cameraRig.addShake(0.24, 0.24);
    }
    if (houndNode) {
      houndNode.triggerHitRecoil(kaelenNode?.homePosition ?? KAELEN_DUEL_POS, true);
      arena.vfx.spawnImpactRing(
        houndNode.getCenterWorldPosition(),
        new THREE.Color('#D6B577').getHex(),
        3.4,
        0.32,
      );
    }
  };

  const emitOverlayForTime = (t: number) => {
    if (!ultActive) return;
    const isCutIn = t < 0.78;
    const isImpact = t >= 1.04;
    const impactAge = Math.max(0, t - 1.04);
    onOverlay({
      active: true,
      actionKind: 'ultimate',
      beatLabel: isCutIn ? 'VRM Cut-In' : t < 1.04 ? 'VRM Rail Beam' : 'VRM Impact',
      timeSec: t,
      domainActive: false,
      flashAlpha: !reducedEffects && t >= 1.04 && t < 1.12 ? 0.55 : 0,
      flashColor: 'white',
      impactFrameAlpha: 0,
      domainShutterAlpha: 0,
      speedLinesAlpha: 0,
      vignetteAlpha: isCutIn ? 0.35 : 0.15,
      splashCutIn: null,
      cutInTitle: isCutIn ? 'Zero-Point Railgun' : null,
      cutInTag: isCutIn ? 'KAELEN VANCE // VRM BASELINE' : null,
      damagePopup: isImpact
        ? {
            text: 'CRIT -2840!',
            subtext: '',
            progress: Math.min(1, impactAge / 0.55),
            screenX: 0.62,
            screenY: 0.44,
            tier: 'finisher',
          }
        : null,
      totalBanner: null,
    });
  };

  const tick = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);

    const rawDt = Math.max(0.001, Math.min(0.1, (now - lastPerf) / 1000));
    lastPerf = now;
    fpsCurrent = 1 / rawDt;
    fpsSum += fpsCurrent;
    fpsCount += 1;
    if (fpsCount > 8) {
      fpsMin = Math.min(fpsMin, fpsCurrent);
    }

    const stats = arena.getRenderStats();
    peakDrawCalls = Math.max(peakDrawCalls, stats.drawCalls);

    if (ultActive) {
      ultTime += rawDt;
      if (ultTime >= 0.78 && !stageFired) {
        stageFired = true;
        triggerFireBeat();
      }
      if (ultTime >= 1.04 && !stageImpacted) {
        stageImpacted = true;
        triggerImpactBeat();
      }
      emitOverlayForTime(ultTime);
      if (ultTime >= VRM_ULTIMATE_DURATION) {
        finishUltimate();
      }
    }
  };

  rafId = requestAnimationFrame(tick);

  return {
    isReady: () => {
      const dbg = (window as unknown as Record<string, unknown>).__AIZN_SCENE__ as
        | { areModelsReady?: () => boolean }
        | undefined;
      return Boolean(dbg?.areModelsReady?.());
    },
    setCameraView: (view, instant = false) => {
      if (ultActive) finishUltimate();
      applyView(view, instant);
    },
    setClip: (_clip: KaelenClipName) => {
      // VRM baseline uses procedural stances inside AnimeActorUnit
    },
    setExpression: (expr: KaelenExpression) => {
      const kaelenNode = arena.getUnit(kaelenUnit.unitId);
      const map: Record<KaelenExpression, 'neutral' | 'happy' | 'angry' | 'sad' | 'relaxed' | 'surprised'> = {
        neutral: 'neutral',
        focused: 'angry',
        smirk: 'happy',
        shout: 'angry',
        hurt: 'sad',
        shocked: 'surprised',
        determined: 'angry',
        blink: 'relaxed',
      };
      kaelenNode?.setExpression(map[expr], 0.85);
    },
    setReducedEffects: (enabled) => {
      reducedEffects = enabled;
    },
    setQuality: (nextQuality) => {
      quality = nextQuality;
      arena.setQuality(nextQuality === 'mobile' ? 'low' : 'standard');
    },
    playUltimate: () => {
      ultActive = true;
      ultTime = 0;
      stageFired = false;
      stageImpacted = false;
      arena.setUltimateBackdropDim(true);
      soundEngine.playUltimateSting('axiom');
      const kaelenNode = arena.getUnit(kaelenUnit.unitId);
      if (kaelenNode) {
        arena.cameraRig.focusUltimateCaster(kaelenNode.homePosition, 'teamA');
        kaelenNode.triggerCastLift(0.75, true);
        arena.vfx.spawnCastRing(kaelenNode.homePosition, 'axiom', true);
      }
      emitOverlayForTime(0);
    },
    skipUltimate: () => {
      if (ultActive) finishUltimate();
    },
    seekUltimate: (timeSec) => {
      const t = Math.max(0, Math.min(VRM_ULTIMATE_DURATION, timeSec));
      ultActive = true;
      ultTime = t;
      arena.setUltimateBackdropDim(t < VRM_ULTIMATE_DURATION - 0.1);
      const kaelenNode = arena.getUnit(kaelenUnit.unitId);
      const houndNode = arena.getUnit(houndUnit.unitId);
      if (t < 0.78 && kaelenNode) {
        arena.cameraRig.focusUltimateCaster(kaelenNode.homePosition, 'teamA');
      } else if (houndNode) {
        arena.cameraRig.focusImpactZone(houndNode.homePosition);
        if (t >= 0.78 && t < 1.08 && kaelenNode) {
          const domainColorHex = new THREE.Color(DOMAIN_META.kinetic.color).getHex();
          arena.vfx.spawnRailBeam(
            kaelenNode.getCenterWorldPosition(),
            houndNode.getCenterWorldPosition(),
            domainColorHex,
            true,
          );
        }
        if (t >= 1.04) {
          arena.vfx.spawnImpactRing(
            houndNode.getCenterWorldPosition(),
            new THREE.Color('#D6B577').getHex(),
            3.2,
            0.32,
          );
        }
      }
      for (let i = 0; i < 60; i += 1) arena.cameraRig.update(0.05);
      emitOverlayForTime(t);
    },
    resetMetricsWindow: () => {
      fpsSum = 0;
      fpsCount = 0;
      fpsMin = 999;
      peakDrawCalls = arena.getRenderStats().drawCalls;
    },
    getMetrics: (): ProtoMetrics => {
      const diag = arena.getRenderDiagnostics();
      return {
        mode: 'vrm',
        quality,
        reducedEffects,
        reduceFlash: false,
        speedMultiplier: 1,
        ready: Boolean(
          (
            (window as unknown as Record<string, unknown>).__AIZN_SCENE__ as
              | { areModelsReady?: () => boolean }
              | undefined
          )?.areModelsReady?.(),
        ),
        fpsCurrent: Math.round(fpsCurrent),
        fpsAvg: fpsCount > 0 ? Math.round(fpsSum / fpsCount) : 0,
        fpsMin: fpsMin < 900 ? Math.round(fpsMin) : Math.round(fpsCurrent),
        drawCalls: diag.drawCalls,
        triangles: diag.triangles,
        heroDrawCalls: 0,
        activeParticles: 0,
        peakDrawCalls,
        peakParticles: 0,
        domainActive: false,
        actionActive: ultActive,
        activeActionKind: ultActive ? 'ultimate' : null,
        ultimateActive: ultActive,
        ultimateTime: Number(ultTime.toFixed(2)),
        ultimateDuration: VRM_ULTIMATE_DURATION,
        canSkip: ultActive,
      };
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      arena.dispose();
    },
  };
}
