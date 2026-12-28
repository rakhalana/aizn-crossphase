import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import { STAGE_DIALOGUES, ULTIMATE_BARKS, type DialogueLine } from '../data/dialogues';
import { DOMAIN_META } from '../data/domains';
import { PALETTE } from '../data/palette';
import { chooseAiTurnCommand, chooseAiUltimateInterrupt } from '../engine/ai';
import { createBattleState, dispatchCommand } from '../engine/battleEngine';
import { isDebuffStatus } from '../engine/resolver';
import type {
  ActionKind,
  BattleCommand,
  BattleEvent,
  BattleSetup,
  BattleState,
  Faction,
  UnitState,
} from '../engine/types';
import type { ArenaScene } from '../scene/ArenaScene';
import type { VfxArchetype } from '../scene/VfxManager';
import type { UltimateOverlayState } from '../proto/protoTypes';

export interface FloatingCallout {
  id: number;
  unitId: string;
  text: string;
  tone: 'damage' | 'crit' | 'true' | 'heal' | 'shield' | 'status' | 'reaction' | 'neutral';
  createdAt: number;
  offsetX?: number;
  offsetY?: number;
}

export interface UltimateCutIn {
  unitId: string;
  characterId: string;
  unitName: string;
  skillName: string;
  faction: Faction;
  bark: string;
}

export interface TotalDamageReadout {
  total: number;
  hits: number;
  final: boolean;
  isCrit: boolean;
}

export interface CoordinatorListeners {
  onStateChanged: (state: BattleState) => void;
  onAnimatingChanged: (animating: boolean) => void;
  onCallout: (callout: FloatingCallout) => void;
  onCutIn: (cutIn: UltimateCutIn | null) => void;
  onKaelenOverlay?: (overlay: UltimateOverlayState | null) => void;
  onTotalDamage?: (readout: TotalDamageReadout | null) => void;
  onImpactFrame?: () => void;
  onMidBattleBark?: (line: DialogueLine) => void;
  onLogEntry?: (entry: string) => void;
}

interface ActionVfxProfile {
  archetype: VfxArchetype;
  hitWeights: number[];
  impactFrame: boolean;
}

const RAIL_IDS = new Set([
  'kaelen',
  'renji',
  'enemy_rail_hound',
  'elite_choir_executioner',
  'relay_axiom_node',
]);

const MELEE_IDS = new Set([
  'mira',
  'noel',
  'malakor',
  'boss_malakor_tribunal',
  'enemy_vector_enforcer',
  'enemy_pylon_construct',
  'boss_siege_colossus',
]);

const BLINK_IDS = new Set(['sera', 'vespera', 'enemy_effigy_husk']);

function resolveVfxProfile(
  actor: UnitState | undefined,
  actionKind: ActionKind,
  isFriendlyTarget: boolean,
): ActionVfxProfile {
  if (actionKind === 'guard' || isFriendlyTarget) {
    return { archetype: 'sanctuary_wave', hitWeights: [1], impactFrame: false };
  }
  const id = actor?.characterId ?? '';

  if (RAIL_IDS.has(id)) {
    return {
      archetype: 'rail_beam',
      hitWeights:
        actionKind === 'ultimate'
          ? [0.22, 0.26, 0.52]
          : actionKind === 'skill'
            ? [0.38, 0.62]
            : [1],
      impactFrame: actionKind === 'ultimate',
    };
  }

  if (MELEE_IDS.has(id)) {
    return {
      archetype: 'melee_breaker',
      hitWeights:
        actionKind === 'ultimate'
          ? [0.25, 0.25, 0.5]
          : actionKind === 'skill'
            ? [0.4, 0.6]
            : [1],
      impactFrame: actionKind === 'ultimate',
    };
  }

  if (BLINK_IDS.has(id)) {
    return {
      archetype: 'phase_blink',
      hitWeights:
        actionKind === 'ultimate'
          ? [0.2, 0.2, 0.2, 0.4]
          : actionKind === 'skill'
            ? [0.3, 0.3, 0.4]
            : [0.45, 0.55],
      impactFrame: actionKind === 'ultimate',
    };
  }

  return {
    archetype: 'ritual_eruption',
    hitWeights:
      actionKind === 'ultimate'
        ? [0.22, 0.28, 0.5]
        : actionKind === 'skill'
          ? [0.36, 0.64]
          : [1],
    impactFrame: actionKind === 'ultimate',
  };
}

/**
 * Splits total integer damage across visual multi-hit weights so the displayed ticks
 * ALWAYS sum strictly to the engine's exact deterministic total damage.
 */
function splitDamageIntegers(total: number, weights: readonly number[]): number[] {
  if (total <= 0 || weights.length <= 1 || total < weights.length) {
    return [total];
  }
  const parts: number[] = [];
  let sum = 0;
  for (let i = 0; i < weights.length - 1; i += 1) {
    const val = Math.max(1, Math.floor(total * weights[i]));
    parts.push(val);
    sum += val;
  }
  parts.push(Math.max(1, total - sum));
  return parts;
}

export class BattleCoordinator {
  private state: BattleState;
  private scene: ArenaScene | null = null;
  private readonly listeners: CoordinatorListeners;
  private speedMultiplier: 1 | 2 | 3 = 1;
  private autoBattle = false;
  private reducedEffects = false;
  private reduceFlash = false;
  private animating = false;
  private pausedForCutscene = false;
  private midBattleBarkShown = false;
  private bossChannelBarkShown = false;
  private bossPhase2BarkShown = false;
  private disposed = false;
  private calloutSeq = 1;
  private aiLoopScheduled = false;

  constructor(
    setup: BattleSetup,
    listeners: CoordinatorListeners,
    initiallyPausedForCutscene = false,
  ) {
    this.listeners = listeners;
    this.pausedForCutscene = initiallyPausedForCutscene;
    const init = createBattleState(setup);
    this.state = init.state;
  }

  public attachScene(scene: ArenaScene): void {
    this.scene = scene;
    this.scene.setSpeedMultiplier(this.speedMultiplier);
    this.syncSceneFromState();
    this.listeners.onStateChanged(this.state);
    if (!this.pausedForCutscene) {
      void this.maybeRunAiTurn();
    }
  }

  public setPausedForCutscene(paused: boolean): void {
    this.pausedForCutscene = paused;
    if (!paused && !this.animating && !this.disposed) {
      void this.maybeRunAiTurn();
    }
  }

  public getState(): BattleState {
    return this.state;
  }

  public isAnimating(): boolean {
    return this.animating;
  }

  public setSpeedMultiplier(mult: 1 | 2 | 3): void {
    this.speedMultiplier = mult;
    this.scene?.setSpeedMultiplier(mult);
  }

  public setAutoBattle(enabled: boolean): void {
    this.autoBattle = enabled;
    if (enabled && !this.animating && !this.disposed && !this.pausedForCutscene) {
      void this.maybeRunAiTurn();
    }
  }

  public setFxPreferences(reducedEffects: boolean, reduceFlash: boolean): void {
    this.reducedEffects = reducedEffects;
    this.reduceFlash = reduceFlash;
  }

  public async submitCommand(command: BattleCommand): Promise<void> {
    if (this.disposed || this.pausedForCutscene) return;
    if (this.animating) return;

    const prevState = this.state;
    const { nextState, events } = dispatchCommand(this.state, command);
    if (events.length === 0 && nextState === prevState) {
      soundEngine.playUiError();
      return;
    }

    this.setAnimating(true);
    try {
      await this.playEvents(prevState, nextState, events);
      if (this.disposed) return;

      this.state = nextState;
      this.syncSceneFromState();
      this.listeners.onStateChanged(this.state);
    } finally {
      if (!this.disposed) {
        this.setAnimating(false);
      }
    }

    await this.maybeRunAiTurn();
  }

  private async maybeRunAiTurn(): Promise<void> {
    if (this.disposed || this.aiLoopScheduled || this.pausedForCutscene) return;
    if (this.state.mode !== 'vs_ai') return;
    if (this.state.phase !== 'awaiting_action') return;

    const active = this.state.units.find((u) => u.unitId === this.state.activeUnitId);
    const shouldAutoTeamA = this.autoBattle && active?.team === 'teamA';
    if (!active || (active.team !== 'teamB' && !shouldAutoTeamA)) return;

    this.aiLoopScheduled = true;
    try {
      await this.wait(shouldAutoTeamA ? 240 : 360);
      if (this.disposed || this.pausedForCutscene || this.state.phase !== 'awaiting_action') return;

      const aiTeam = shouldAutoTeamA ? 'teamA' : 'teamB';
      const ultCmd = chooseAiUltimateInterrupt(this.state, aiTeam);
      if (ultCmd) {
        this.aiLoopScheduled = false;
        await this.submitCommand(ultCmd);
        return;
      }

      const activeNow = this.state.units.find((u) => u.unitId === this.state.activeUnitId);
      if (!activeNow || activeNow.team !== aiTeam || !activeNow.alive) return;

      const aiCmd = chooseAiTurnCommand(this.state);
      this.aiLoopScheduled = false;
      await this.submitCommand(aiCmd);
    } finally {
      this.aiLoopScheduled = false;
    }
  }

  private setAnimating(flag: boolean): void {
    this.animating = flag;
    this.listeners.onAnimatingChanged(flag);
  }

  private syncSceneFromState(): void {
    if (!this.scene) return;
    this.scene.syncUnits(this.state.units, this.state.activeUnitId);
    const activeUnit = this.state.units.find(
      (u) => u.unitId === this.state.activeUnitId && u.alive,
    );
    if (activeUnit) {
      const actor = this.scene.getUnit(activeUnit.unitId);
      if (actor) {
        this.scene.cameraRig.focusOverShoulder(actor.homePosition, null, activeUnit.team);
        return;
      }
    }
    this.scene.cameraRig.setOverview();
  }

  private emitCallout(
    unitId: string,
    text: string,
    tone: FloatingCallout['tone'],
    offsetX = 0,
    offsetY = 0,
  ): void {
    this.listeners.onCallout({
      id: this.calloutSeq++,
      unitId,
      text,
      tone,
      createdAt: performance.now(),
      offsetX,
      offsetY,
    });
  }

  private dispatchArchetypeVfx(
    scene: ArenaScene,
    archetype: VfxArchetype,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    colorHex: number,
    _faction: Faction,
    isUltimate: boolean,
  ): void {
    switch (archetype) {
      case 'rail_beam':
        scene.vfx.spawnRailBeam(casterPos, targetPos, colorHex, isUltimate);
        break;
      case 'melee_breaker':
        scene.vfx.spawnMeleeBreaker(targetPos, colorHex, isUltimate);
        break;
      case 'phase_blink':
        scene.vfx.spawnPhaseBlink(casterPos, targetPos, colorHex, isUltimate);
        break;
      case 'ritual_eruption':
        scene.vfx.spawnRitualEruption(targetPos, colorHex, isUltimate);
        break;
      case 'sanctuary_wave':
        scene.vfx.spawnSanctuaryWave(targetPos, colorHex, isUltimate);
        break;
      default:
        scene.vfx.spawnRailBeam(casterPos, targetPos, colorHex, isUltimate);
        break;
    }
  }

  private async playEvents(
    prevState: BattleState,
    nextState: BattleState,
    events: BattleEvent[],
  ): Promise<void> {
    const scene = this.scene;
    const findUnit = (id: string) =>
      nextState.units.find((u) => u.unitId === id) ??
      prevState.units.find((u) => u.unitId === id);

    let ultimateActive = false;
    let actionDamageAccum = 0;
    let actionHitCount = 0;
    let actionHadCrit = false;
    const visuallyHandledDamageIndices = new Set<number>();
    let currentProfile: ActionVfxProfile = {
      archetype: 'rail_beam',
      hitWeights: [1],
      impactFrame: false,
    };

    for (let evIdx = 0; evIdx < events.length; evIdx += 1) {
      const ev = events[evIdx];
      if (this.disposed) return;

      switch (ev.type) {
        case 'ULTIMATE_INTERRUPTED': {
          ultimateActive = true;
          const actor = findUnit(ev.actorId);
          if (actor && scene) {
            const kaelenUltTargetId = ev.targetIds[0];
            // Full 7.35-Second 2-Phase Kaelen v2.4 Cinematic Ultimate ("Zero-Point Railgun")!
            if (
              actor.characterId === 'kaelen' &&
              kaelenUltTargetId &&
              scene.hasBlockyHero(actor.unitId)
            ) {
              let ultTotalDmg = 0;
              let ultCrit = false;
              for (let j = evIdx + 1; j < events.length; j += 1) {
                const nextEv = events[j];
                if (
                  nextEv.type === 'DAMAGE_APPLIED' &&
                  nextEv.sourceId === actor.unitId &&
                  !nextEv.isTrueDamage
                ) {
                  ultTotalDmg += nextEv.amount + nextEv.shieldAbsorbed;
                  if (nextEv.isCrit) ultCrit = true;
                  visuallyHandledDamageIndices.add(j);
                } else if (
                  nextEv.type === 'ACTION_EXECUTED' ||
                  nextEv.type === 'ULTIMATE_INTERRUPTED'
                ) {
                  break;
                }
              }

              this.listeners.onLogEntry?.(
                `[ULTIMATE] ${actor.name} interrupts with ${ev.skillName}!`,
              );
              soundEngine.duckBgm(7500);
              await scene.playKaelenUltimateSequence({
                casterUnitId: actor.unitId,
                primaryTargetUnitId: kaelenUltTargetId,
                totalDamage: Math.max(1, ultTotalDmg),
                isCrit: ultCrit,
                reducedEffects: this.reducedEffects,
                reduceFlash: this.reduceFlash,
                onOverlay: (ov) => this.listeners.onKaelenOverlay?.(ov),
              });
              break;
            }

            const actorNode = scene.getUnit(actor.unitId);
            const firstTargetUnit = ev.targetIds[0] ? findUnit(ev.targetIds[0]) : undefined;
            const isFriendly = !firstTargetUnit || firstTargetUnit.team === actor.team;
            currentProfile = resolveVfxProfile(actor, 'ultimate', isFriendly);

            this.listeners.onLogEntry?.(
              `[ULTIMATE] ${actor.name} interrupts with ${ev.skillName}!`,
            );
            this.listeners.onCutIn({
              unitId: actor.unitId,
              characterId: actor.characterId,
              unitName: actor.name,
              skillName: ev.skillName,
              faction: actor.faction,
              bark: ULTIMATE_BARKS[actor.characterId] ?? ev.skillName,
            });
            scene.setUltimateBackdropDim(true);
            soundEngine.playUltimateSting(actor.faction);

            if (actorNode) {
              scene.cameraRig.focusUltimateCaster(actorNode.homePosition, actor.team);
              actorNode.triggerCastLift(0.75, true);
              scene.vfx.spawnCastRing(actorNode.homePosition, actor.faction, true);
            }

            await this.wait(780);
            if (this.disposed) return;
            this.listeners.onCutIn(null);

            const firstTargetId = ev.targetIds[0];
            const firstTargetNode = firstTargetId ? scene.getUnit(firstTargetId) : undefined;
            if (firstTargetNode) {
              scene.cameraRig.focusImpactZone(firstTargetNode.homePosition);
            }

            soundEngine.playCast(actor.faction, true);
            const domainColorHex = new THREE.Color(DOMAIN_META[actor.domain].color).getHex();
            if (actorNode) {
              const isMeleeDash =
                currentProfile.archetype === 'melee_breaker' ||
                currentProfile.archetype === 'phase_blink';
              if (firstTargetNode && !isFriendly) {
                actorNode.triggerLunge(firstTargetNode.homePosition, 0.44, isMeleeDash);
              }
              for (const tId of ev.targetIds) {
                const targetNode = scene.getUnit(tId);
                if (targetNode) {
                  this.dispatchArchetypeVfx(
                    scene,
                    currentProfile.archetype,
                    actorNode.getCenterWorldPosition(),
                    targetNode.getCenterWorldPosition(),
                    domainColorHex,
                    actor.faction,
                    true,
                  );
                }
              }
            }
            await this.wait(260);
          }
          break;
        }

        case 'ACTION_EXECUTED': {
          const actor = findUnit(ev.actorId);
          if (actor && scene) {
            const kaelenSkillTargetId = ev.targetIds[0];
            // Full 2.10-Second v2.4 Kaelen Skill "Rail Trajectory" (single battle camera + recoil + hit-stop + enemy knockback)!
            if (
              actor.characterId === 'kaelen' &&
              ev.actionKind === 'skill' &&
              kaelenSkillTargetId &&
              scene.hasBlockyHero(actor.unitId)
            ) {
              let skillTotalDmg = 0;
              let skillCrit = false;
              for (let j = evIdx + 1; j < events.length; j += 1) {
                const nextEv = events[j];
                if (
                  nextEv.type === 'DAMAGE_APPLIED' &&
                  nextEv.sourceId === actor.unitId &&
                  !nextEv.isTrueDamage
                ) {
                  skillTotalDmg += nextEv.amount + nextEv.shieldAbsorbed;
                  if (nextEv.isCrit) skillCrit = true;
                  visuallyHandledDamageIndices.add(j);
                } else if (
                  nextEv.type === 'ACTION_EXECUTED' ||
                  nextEv.type === 'ULTIMATE_INTERRUPTED'
                ) {
                  break;
                }
              }

              this.listeners.onLogEntry?.(`${actor.name} uses ${ev.skillName}.`);
              await scene.playKaelenSkillSequence({
                casterUnitId: actor.unitId,
                primaryTargetUnitId: kaelenSkillTargetId,
                totalDamage: Math.max(1, skillTotalDmg),
                isCrit: skillCrit,
                reducedEffects: this.reducedEffects,
                reduceFlash: this.reduceFlash,
                onOverlay: (ov) => this.listeners.onKaelenOverlay?.(ov),
              });
              break;
            }

            const actorNode = scene.getUnit(actor.unitId);
            this.listeners.onLogEntry?.(`${actor.name} uses ${ev.skillName}.`);

            const firstTargetUnit = ev.targetIds[0] ? findUnit(ev.targetIds[0]) : undefined;
            const isFriendly =
              ev.actionKind === 'guard' ||
              !firstTargetUnit ||
              firstTargetUnit.team === actor.team;
            currentProfile = resolveVfxProfile(actor, ev.actionKind, isFriendly);

            if (ev.actionKind === 'guard') {
              soundEngine.playShield();
              if (actorNode) {
                scene.vfx.spawnSanctuaryWave(
                  actorNode.homePosition,
                  new THREE.Color(
                    actor.faction === 'axiom'
                      ? PALETTE.semantic.shieldAxiom
                      : PALETTE.semantic.shieldRite,
                  ).getHex(),
                  false,
                );
              }
              this.emitCallout(actor.unitId, 'GUARD', 'shield');
              await this.wait(240);
            } else {
              soundEngine.playCast(actor.faction, false);
              if (actorNode) {
                if (ev.actionKind === 'skill') {
                  scene.vfx.spawnCastRing(actorNode.homePosition, actor.faction, false);
                }
                const firstTarget = ev.targetIds
                  .map((id) => scene.getUnit(id))
                  .find((s) => s && s.unitId !== actor.unitId);
                const domainColorHex = new THREE.Color(DOMAIN_META[actor.domain].color).getHex();

                if (firstTarget && !isFriendly) {
                  const isMeleeDash =
                    currentProfile.archetype === 'melee_breaker' ||
                    currentProfile.archetype === 'phase_blink';
                  scene.cameraRig.focusImpactZone(firstTarget.homePosition);
                  actorNode.triggerLunge(
                    firstTarget.homePosition,
                    isMeleeDash ? 0.42 : 0.32,
                    isMeleeDash,
                  );
                  for (const tId of ev.targetIds) {
                    const tNode = scene.getUnit(tId);
                    if (tNode && tId !== actor.unitId) {
                      this.dispatchArchetypeVfx(
                        scene,
                        currentProfile.archetype,
                        actorNode.getCenterWorldPosition(),
                        tNode.getCenterWorldPosition(),
                        domainColorHex,
                        actor.faction,
                        false,
                      );
                    }
                  }
                } else {
                  actorNode.triggerCastLift(0.36, false);
                  for (const tId of ev.targetIds) {
                    const tNode = scene.getUnit(tId);
                    if (tNode) {
                      scene.vfx.spawnSanctuaryWave(tNode.homePosition, domainColorHex, false);
                    }
                  }
                }
              }
              await this.wait(210);
            }
          }
          break;
        }

        case 'DAMAGE_APPLIED': {
          if (visuallyHandledDamageIndices.has(evIdx)) {
            break;
          }
          const source = findUnit(ev.sourceId);
          const target = findUnit(ev.targetId);
          if (scene && target) {
            const targetNode = scene.getUnit(target.unitId);
            const sourceNode = source ? scene.getUnit(source.unitId) : undefined;
            const totalHit = ev.amount + ev.shieldAbsorbed;

            // Multi-hit visual splitting only for direct attacks (not DoT / True Reaction ticks)
            const parts = ev.isTrueDamage
              ? [totalHit]
              : splitDamageIntegers(totalHit, currentProfile.hitWeights);

            const hitColor = new THREE.Color(
              ev.isTrueDamage
                ? PALETTE.rite.oxbloodBright
                : ev.isCrit
                  ? PALETTE.rite.bronzeLight
                  : ev.domainRelation === 'advantage'
                    ? PALETTE.axiom.tealLight
                    : PALETTE.crossphase.white,
            ).getHex();

            for (let idx = 0; idx < parts.length; idx += 1) {
              if (this.disposed) return;
              const isFinalHit = idx === parts.length - 1;
              const partAmount = parts[idx];
              const jitterX = parts.length > 1 ? (idx - (parts.length - 1) / 2) * 26 : 0;
              const jitterY = parts.length > 1 ? -idx * 14 : 0;

              if (!isFinalHit) {
                soundEngine.playSubHitTick(idx);
                if (targetNode) {
                  scene.vfx.spawnImpactRing(
                    targetNode.getCenterWorldPosition(),
                    hitColor,
                    1.65,
                    0.2,
                  );
                }
                actionDamageAccum += partAmount;
                actionHitCount += 1;
                this.listeners.onTotalDamage?.({
                  total: actionDamageAccum,
                  hits: actionHitCount,
                  final: false,
                  isCrit: actionHadCrit,
                });
                this.emitCallout(ev.targetId, `-${partAmount}`, 'damage', jitterX, jitterY);
                await this.wait(68);
                continue;
              }

              // Final impact beat: heavy SFX + hitstop + shake + optional B&W impact frame
              if (ev.isCrit || ev.shieldBroken || currentProfile.impactFrame || ultimateActive) {
                this.listeners.onImpactFrame?.();
              }

              soundEngine.playImpact(ev.isCrit, ev.shieldBroken, ev.isTrueDamage);
              scene.triggerHitstop(
                ev.isCrit || ev.shieldBroken || ultimateActive ? 72 : 42,
              );
              scene.cameraRig.addShake(ev.isCrit || ultimateActive ? 0.24 : 0.12, 0.24);

              if (targetNode) {
                targetNode.triggerHitRecoil(
                  sourceNode?.homePosition ?? new THREE.Vector3(0, 0, 0),
                  ev.isCrit,
                );
                scene.vfx.spawnImpactRing(
                  targetNode.getCenterWorldPosition(),
                  hitColor,
                  ev.isCrit ? 3.4 : 2.4,
                  0.32,
                );
              }

              actionDamageAccum += partAmount;
              actionHitCount += 1;
              if (ev.isCrit) actionHadCrit = true;
              this.listeners.onTotalDamage?.({
                total: actionDamageAccum,
                hits: actionHitCount,
                final: true,
                isCrit: actionHadCrit,
              });
              const label = ev.isTrueDamage
                ? `TRUE -${partAmount}`
                : ev.isCrit
                  ? `CRIT -${partAmount}!`
                  : `-${partAmount}`;
              this.emitCallout(
                ev.targetId,
                label,
                ev.isTrueDamage ? 'true' : ev.isCrit ? 'crit' : 'damage',
                jitterX,
                jitterY,
              );
              if (ev.shieldBroken) {
                this.emitCallout(ev.targetId, 'SHIELD BREAK', 'reaction', 0, -24);
              }
              await this.wait(110);
            }
          }
          break;
        }

        case 'REACTION_TRIGGERED': {
          if (scene) {
            const targetNode = scene.getUnit(ev.targetId);
            this.listeners.onImpactFrame?.();
            soundEngine.playReaction(ev.reaction);
            scene.triggerHitstop(74);
            scene.cameraRig.addShake(0.28, 0.3);
            if (targetNode) {
              scene.vfx.spawnReactionBurst(targetNode.getCenterWorldPosition(), ev.reaction);
            }
            scene.triggerCrossphaseFloorBridge();
            const title =
              ev.reaction === 'crossphase_fracture'
                ? 'CROSSPHASE: FRACTURE!'
                : 'CROSSPHASE: COLLAPSE!';
            this.emitCallout(ev.targetId, title, 'reaction', 0, -18);
            this.listeners.onLogEntry?.(`[CROSSPHASE] ${title}`);
            await this.wait(210);
          }
          break;
        }

        case 'HEAL_APPLIED': {
          if (scene) {
            const node = scene.getUnit(ev.targetId);
            soundEngine.playHeal();
            if (node) {
              scene.vfx.spawnSanctuaryWave(
                node.homePosition,
                new THREE.Color(PALETTE.semantic.heal).getHex(),
                false,
              );
            }
            this.emitCallout(ev.targetId, `+${ev.amount} HP`, 'heal');
          }
          break;
        }

        case 'SHIELD_APPLIED': {
          if (scene) {
            const node = scene.getUnit(ev.targetId);
            soundEngine.playShield();
            if (node) {
              const targetUnit = findUnit(ev.targetId);
              scene.vfx.spawnSanctuaryWave(
                node.homePosition,
                new THREE.Color(
                  targetUnit?.faction === 'rite'
                    ? PALETTE.semantic.shieldRite
                    : PALETTE.semantic.shieldAxiom,
                ).getHex(),
                false,
              );
            }
            this.emitCallout(ev.targetId, `+${ev.amount} SHIELD`, 'shield');
          }
          break;
        }

        case 'STATUS_APPLIED': {
          if (
            ev.kind === 'stun' ||
            ev.kind === 'seal' ||
            ev.kind === 'hex_burn' ||
            ev.kind === 'slow'
          ) {
            soundEngine.playStatus(isDebuffStatus(ev.kind));
            this.emitCallout(ev.targetId, ev.kind.replace('_', ' ').toUpperCase(), 'status');
          }

          // Stage 1 Tutorial Reaction Bark when an enemy first receives Rite Sigil
          if (
            ev.kind === 'rite_sigil' &&
            !this.midBattleBarkShown &&
            nextState.stageNumber !== undefined
          ) {
            const target = findUnit(ev.targetId);
            const bark = STAGE_DIALOGUES[nextState.stageNumber]?.midBattleReactionBark;
            if (target?.team === 'teamB' && bark) {
              this.midBattleBarkShown = true;
              this.listeners.onMidBattleBark?.(bark);
            }
          }
          break;
        }

        case 'STATUS_RESISTED': {
          this.emitCallout(ev.targetId, ev.immune ? 'CC IMMUNE' : 'RESIST', 'neutral');
          break;
        }

        case 'CHANNEL_STARTED': {
          const u = findUnit(ev.unitId);
          soundEngine.playStatus(true);
          this.emitCallout(ev.unitId, `CHANNEL: ${ev.skillName.toUpperCase()}`, 'status');
          this.listeners.onLogEntry?.(
            `[WARNING] ${u?.name ?? 'Enemy'} begins Channeling ${ev.skillName}!`,
          );
          if (scene && u) {
            const st = scene.getUnit(u.unitId);
            if (st) {
              scene.vfx.spawnRitualEruption(
                st.homePosition,
                new THREE.Color(PALETTE.semantic.channelWarn).getHex(),
                false,
              );
            }
          }
          if (!this.bossChannelBarkShown && nextState.stageNumber !== undefined) {
            const bark = STAGE_DIALOGUES[nextState.stageNumber]?.bossChannelBark;
            if (bark) {
              this.bossChannelBarkShown = true;
              this.listeners.onMidBattleBark?.(bark);
            }
          }
          await this.wait(260);
          break;
        }

        case 'PUSH_ACTIVATED': {
          const u = findUnit(ev.unitId);
          const hasBacklash = ev.backlash !== null;
          soundEngine.playStatus(hasBacklash);
          this.emitCallout(
            ev.unitId,
            hasBacklash ? 'HANTAMAN BALIK!' : 'PAKSA!',
            hasBacklash ? 'true' : 'status',
            0,
            -14,
          );
          this.listeners.onLogEntry?.(
            hasBacklash
              ? `[HANTAMAN BALIK] ${u?.name ?? 'Unit'} memaksa di Beban 1 (-${ev.hpCost} HP)!`
              : `[PAKSA] ${u?.name ?? 'Unit'} memaksa Skill (-${ev.hpCost} HP, Beban 1).`,
          );
          break;
        }

        case 'STRAIN_CLEARED': {
          const u = findUnit(ev.unitId);
          this.emitCallout(ev.unitId, 'BEBAN HILANG', 'shield', 0, -14);
          this.listeners.onLogEntry?.(`${u?.name ?? 'Unit'} menghapus Beban lewat Guard.`);
          break;
        }

        case 'SEAM_SHELL_BROKEN': {
          const u = findUnit(ev.targetId);
          this.emitCallout(ev.targetId, 'CANGKANG PECAH!', 'reaction', 0, -28);
          this.listeners.onLogEntry?.(
            `[CANGKANG CELAH] Pelindung anomali ${u?.name ?? 'Musuh'} pecah permanen!`,
          );
          break;
        }

        case 'STAGGERED': {
          const u = findUnit(ev.targetId);
          this.emitCallout(ev.targetId, 'STAGGERED!', 'reaction', 0, -22);
          this.listeners.onLogEntry?.(
            `[STAGGER] ${u?.name ?? 'Unit'} goyah (-25% AV, -20% DEF)!`,
          );
          break;
        }

        case 'REINFORCEMENT_SPAWNED': {
          this.listeners.onLogEntry?.(
            `[BALA BANTUAN] ${ev.unitIds.length} musuh baru memasuki arena!`,
          );
          break;
        }

        case 'CHANNEL_BROKEN': {
          const u = findUnit(ev.unitId);
          this.listeners.onImpactFrame?.();
          soundEngine.playReaction('crossphase_fracture');
          scene?.triggerHitstop(74);
          scene?.cameraRig.addShake(0.26, 0.28);
          if (scene && u) {
            const st = scene.getUnit(u.unitId);
            if (st) {
              scene.vfx.spawnReactionBurst(st.getCenterWorldPosition(), 'crossphase_fracture');
            }
          }
          this.emitCallout(ev.unitId, 'CHANNEL BROKEN!', 'reaction', 0, -16);
          this.listeners.onLogEntry?.(
            `[BREAK] ${u?.name ?? 'Target'}'s Channel shattered (${ev.breakType})! Staggered!`,
          );
          await this.wait(220);
          break;
        }

        case 'CHANNEL_RELEASED': {
          const u = findUnit(ev.unitId);
          soundEngine.playUltimateSting(u?.faction ?? 'rite');
          this.emitCallout(ev.unitId, ev.skillName.toUpperCase(), 'true');
          this.listeners.onLogEntry?.(
            `[CHANNEL RELEASE] ${u?.name ?? 'Boss'} unleashes ${ev.skillName}!`,
          );
          await this.wait(240);
          break;
        }

        case 'BOSS_PHASE_SHIFT': {
          const u = findUnit(ev.unitId);
          this.listeners.onImpactFrame?.();
          soundEngine.playUltimateSting('rite');
          scene?.cameraRig.addShake(0.32, 0.36);
          this.emitCallout(ev.unitId, 'PHASE 2 SHIFT!', 'reaction');
          this.listeners.onLogEntry?.(
            `[PHASE 2] ${u?.name ?? 'Boss'} shifts to ${ev.newDomain.toUpperCase()} Domain!`,
          );
          if (!this.bossPhase2BarkShown && nextState.stageNumber !== undefined) {
            const bark = STAGE_DIALOGUES[nextState.stageNumber]?.bossPhase2Bark;
            if (bark) {
              this.bossPhase2BarkShown = true;
              this.listeners.onMidBattleBark?.(bark);
            }
          }
          await this.wait(360);
          break;
        }

        case 'PASSIVE_TRIGGERED': {
          this.emitCallout(ev.unitId, ev.label, 'neutral');
          break;
        }

        case 'TURN_SKIPPED_STUN': {
          const u = findUnit(ev.unitId);
          this.emitCallout(ev.unitId, 'STUNNED', 'status');
          this.listeners.onLogEntry?.(`${u?.name ?? 'Unit'} is Stunned and skips their turn.`);
          await this.wait(240);
          break;
        }

        case 'UNIT_DEFEATED': {
          const u = findUnit(ev.unitId);
          soundEngine.playDefeatUnit();
          this.emitCallout(ev.unitId, 'DEFEATED', 'true');
          this.listeners.onLogEntry?.(`${u?.name ?? 'Unit'} was defeated.`);
          break;
        }

        case 'BATTLE_FINISHED': {
          if (ev.winner === 'teamA') {
            soundEngine.playVictory();
            scene?.playTeamAVictoryPoses();
          } else {
            soundEngine.playDefeat();
          }
          break;
        }

        default:
          break;
      }
    }

    if (scene && ultimateActive) {
      scene.setUltimateBackdropDim(false);
      await this.wait(220);
    }

    await this.wait(110);
  }

  private wait(baseMs: number): Promise<void> {
    const ms = Math.max(24, Math.round(baseMs / this.speedMultiplier));
    return new Promise((resolve) => {
      window.setTimeout(resolve, ms);
    });
  }

  public dispose(): void {
    this.disposed = true;
  }
}
