import { getCombatantById } from '../data/combatants';
import { getStageByNumber } from '../data/stages';
import { resolveUpgradeModifier, SURGE_CARDS } from '../data/upgrades';
import { nextRandom, pickUniqueFromPool, rollChance } from './rng';
import {
  applyDamageToUnit,
  applyHealToUnit,
  applyShieldToUnit,
  applyStatusToUnit,
  breakUnitChannel,
  canBreakChannelWith,
  cleanseDebuffs,
  computeDamageEstimate,
  detectCrossPhaseReaction,
  getEffectiveAtk,
  getEffectiveSkill,
  getEnemyTeam,
  getStatusStacks,
  grantCcImmunity,
  hasAnyDebuff,
  hasStatus,
  isDebuffStatus,
  isHardCcStatus,
  isUnitReadyForUltimate,
  modifyEnergy,
  modifyTeamSp,
  resolveTargetsForSkill,
  stripBuffs,
} from './resolver';
import {
  advanceTimelineToNextUnit,
  applyAvAdvance,
  applyAvPushback,
  getBaseAV,
  getEffectiveSpd,
  recalculateAvOnSpeedChange,
} from './timeline';
import type {
  ActionKind,
  BattleCommand,
  BattleEvent,
  BattleSetup,
  BattleState,
  CharacterPreBattleAllocation,
  CommandResult,
  SkillDefinition,
  SurgeCardId,
  TeamId,
  TeamResonanceKind,
  UnitState,
} from './types';

export function determineTeamResonance(
  combatantIds: readonly string[],
  team: TeamId = 'teamA',
): TeamResonanceKind {
  const factions = new Set(combatantIds.map((id) => getCombatantById(id).faction));
  const minCount = team === 'teamB' ? 3 : 4;
  if (factions.size === 1 && combatantIds.length >= minCount) {
    return factions.has('axiom') ? 'axiom_overclock' : 'crimson_litany';
  }
  return 'cross_phase';
}

export function generateStageWaveRosters(
  stageNumber: number,
  seed: number,
): { waves: string[][]; nextRngState: number } {
  const stage = getStageByNumber(stageNumber);
  let rng = seed;
  const waves: string[][] = [];

  for (const wave of stage.waves) {
    if (wave.enemies && wave.enemies.length > 0) {
      waves.push([...wave.enemies]);
    } else if (wave.enemyPool && wave.enemyPool.length > 0) {
      const picked = pickUniqueFromPool(rng, wave.enemyPool, wave.enemyCount);
      rng = picked.nextState;
      waves.push(picked.items);
    }
  }

  return { waves, nextRngState: rng };
}

function buildUnit(params: {
  characterId: string;
  team: TeamId;
  slotIndex: number;
  resonance: TeamResonanceKind;
  statScale: number;
  allocation?: CharacterPreBattleAllocation;
}): UnitState {
  const { characterId, team, slotIndex, resonance, statScale, allocation } = params;
  const def = getCombatantById(characterId);

  const maxHp = Math.round(def.stats.hp * statScale);
  let atk = Math.round(def.stats.atk * statScale);
  const defStat = Math.round(def.stats.def * statScale);
  let spd = Math.round(def.stats.spd * (statScale > 1 ? 1 + (statScale - 1) * 0.35 : 1));
  let effectHit = def.stats.effectHit;
  let effectRes = def.stats.effectRes;
  let startingEnergy = 0;

  if (resonance === 'axiom_overclock') {
    spd += 10;
    startingEnergy += 15;
  } else if (resonance === 'crimson_litany') {
    effectHit += 0.15;
  }

  if (allocation?.statTuning === 'spd') {
    spd += 14;
  } else if (allocation?.statTuning === 'atk') {
    atk = Math.round(atk * 1.2);
  } else if (allocation?.statTuning === 'eff_res') {
    effectRes += 0.3;
  }

  const unit: UnitState = {
    unitId: `${team}_${slotIndex}_${characterId}`,
    characterId,
    combatantKind: def.combatantKind,
    name: def.name,
    team,
    slotIndex,
    faction: def.faction,
    domain: def.domain,
    role: def.role,
    passiveId: def.passiveId,
    bossPhase: def.passiveId === 'archon_meridian_core' ? 1 : undefined,
    turnCounter: 0,
    passiveTriggeredThisTurn: false,
    maxHp,
    hp: maxHp,
    shield: 0,
    shieldTurns: 0,
    atk,
    def: defStat,
    spd,
    critRate: def.stats.critRate,
    critDmg: def.stats.critDmg,
    effectHit,
    effectRes,
    energy: startingEnergy,
    currentAV: 0,
    alive: true,
    statuses: [],
    upgradeModifier: resolveUpgradeModifier(characterId, allocation),
  };

  unit.currentAV = getBaseAV(unit);
  return unit;
}

function applyOpeningPassives(state: BattleState, events: BattleEvent[]): void {
  for (const unit of state.units) {
    if (!unit.alive) continue;
    // Sera Signature Passive (Slipstream Entry): +12% AV Advance at battle/wave start
    if (unit.passiveId === 'slipstream_entry') {
      const delta = applyAvAdvance(unit, 12);
      if (delta > 0) {
        events.push({
          type: 'PASSIVE_TRIGGERED',
          unitId: unit.unitId,
          passiveId: 'slipstream_entry',
          label: 'Slipstream Entry',
        });
        events.push({
          type: 'AV_SHIFTED',
          targetId: unit.unitId,
          deltaAV: Math.round(delta),
          direction: 'advance',
        });
      }
    }
  }
}

function cloneState(state: BattleState): BattleState {
  return {
    ...state,
    pendingWaves: state.pendingWaves.map((w) => [...w]),
    teams: {
      teamA: { ...state.teams.teamA, activeSurges: [...state.teams.teamA.activeSurges] },
      teamB: { ...state.teams.teamB, activeSurges: [...state.teams.teamB.activeSurges] },
    },
    units: state.units.map((u) => ({
      ...u,
      statuses: u.statuses.map((s) => ({ ...s })),
      upgradeModifier: { ...u.upgradeModifier },
    })),
    interruptQueue: state.interruptQueue.map((q) => ({ ...q })),
    offeredSurges: [...state.offeredSurges],
  };
}

function getLivingUnitsForTeam(state: BattleState, team: TeamId): UnitState[] {
  return state.units.filter((u) => u.alive && u.team === team);
}

function shouldOfferSingleWaveSurge(state: BattleState): boolean {
  if (state.mode !== 'vs_ai' || state.surgeTriggered) return false;
  if (state.stageNumber !== undefined) {
    const stage = getStageByNumber(state.stageNumber);
    if (stage.surgeMode !== 'single_wave_meter') return false;
    return state.surgeMeter >= (stage.surgeThreshold ?? 75);
  }
  return state.totalWaves === 1 && state.surgeMeter >= 100;
}

function checkWinnerOrWaveTransition(state: BattleState, events: BattleEvent[]): boolean {
  const livingA = getLivingUnitsForTeam(state, 'teamA');
  const livingB = getLivingUnitsForTeam(state, 'teamB');

  if (livingA.length === 0) {
    state.phase = 'finished';
    state.winner = 'teamB';
    state.activeUnitId = null;
    events.push({ type: 'BATTLE_FINISHED', winner: 'teamB' });
    return true;
  }

  if (livingB.length === 0) {
    if (state.pendingWaves.length > 0) {
      const stage = state.stageNumber ? getStageByNumber(state.stageNumber) : undefined;
      const allowIntermissionSurge = !stage || stage.surgeMode === 'wave_intermission';
      if (state.mode === 'vs_ai' && allowIntermissionSurge && !state.surgeTriggered) {
        offerSurgeCards(state, events);
        return true;
      }
      spawnNextWave(state, events);
      return false;
    }

    state.phase = 'finished';
    state.winner = 'teamA';
    state.activeUnitId = null;
    events.push({ type: 'BATTLE_FINISHED', winner: 'teamA' });
    return true;
  }

  return false;
}

function offerSurgeCards(state: BattleState, events: BattleEvent[]): void {
  const allIds = SURGE_CARDS.map((c) => c.id);
  const picked = pickUniqueFromPool(state.rngState, allIds, 3);
  state.rngState = picked.nextState;
  state.surgeTriggered = true;
  state.offeredSurges = picked.items;
  state.phase = 'awaiting_surge_pick';
  events.push({ type: 'SURGE_OFFERED', surgeIds: picked.items });
}

function spawnNextWave(state: BattleState, events: BattleEvent[]): void {
  const nextWaveIds = state.pendingWaves.shift();
  if (!nextWaveIds) return;

  state.waveIndex += 1;
  const stage = state.stageNumber ? getStageByNumber(state.stageNumber) : undefined;
  const waveConfig = stage?.waves[state.waveIndex];
  const statScale = waveConfig?.statScale ?? state.enemyStatScale;
  const teamBResonance = determineTeamResonance(nextWaveIds, 'teamB');

  state.units = state.units.filter((u) => u.team === 'teamA');
  const newEnemies = nextWaveIds.map((charId, idx) =>
    buildUnit({
      characterId: charId,
      team: 'teamB',
      slotIndex: idx,
      resonance: teamBResonance,
      statScale,
    }),
  );
  state.units.push(...newEnemies);

  for (const ally of getLivingUnitsForTeam(state, 'teamA')) {
    ally.currentAV = getBaseAV(ally);
  }
  state.teams.teamB.resonance = teamBResonance;
  state.teams.teamB.sp = teamBResonance === 'crimson_litany' ? 4 : 3;

  applyOpeningPassives(state, events);

  events.push({
    type: 'WAVE_STARTED',
    waveIndex: state.waveIndex,
    totalWaves: state.totalWaves,
  });
}

function tickEndOfTurnStatuses(unit: UnitState, events: BattleEvent[]): void {
  if (!unit.alive) return;

  const oldSpd = getEffectiveSpd(unit);
  let recoveredHardCc = false;

  if (unit.shield > 0 && unit.shieldTurns > 0) {
    unit.shieldTurns -= 1;
    if (unit.shieldTurns <= 0) {
      unit.shield = 0;
    }
  }

  const remaining = [];
  for (const st of unit.statuses) {
    if (st.kind === 'guard' || st.kind === 'channeling') {
      // Guard and Channeling persist until the unit's NEXT turn start
      remaining.push(st);
      continue;
    }
    st.remainingTurns -= 1;
    if (st.remainingTurns <= 0) {
      if (isHardCcStatus(st.kind)) {
        recoveredHardCc = true;
      }
      events.push({
        type: 'STATUS_REMOVED',
        targetId: unit.unitId,
        kind: st.kind,
        reason: 'expired',
      });
    } else {
      remaining.push(st);
    }
  }

  unit.statuses = remaining;

  const newSpd = getEffectiveSpd(unit);
  if (oldSpd !== newSpd) {
    recalculateAvOnSpeedChange(unit, oldSpd, newSpd);
  }

  if (recoveredHardCc) {
    grantCcImmunity(unit, events);
  }
}

function notifyVesperaHexBurnDamage(
  state: BattleState,
  victimTeam: TeamId,
  events: BattleEvent[],
): void {
  const opposingVespera = state.units.find(
    (u) => u.alive && u.team !== victimTeam && u.passiveId === 'unseen_thread',
  );
  if (opposingVespera) {
    events.push({
      type: 'PASSIVE_TRIGGERED',
      unitId: opposingVespera.unitId,
      passiveId: 'unseen_thread',
      label: 'Unseen Thread',
    });
    modifyEnergy(opposingVespera, 5, events);
  }
}

function processStartOfTurn(
  state: BattleState,
  unit: UnitState,
  events: BattleEvent[],
): 'act' | 'skip' | 'died' | 'channel_released' {
  // Reset per-turn passive guards across all units
  for (const u of state.units) {
    u.passiveTriggeredThisTurn = false;
  }
  unit.turnCounter += 1;

  // Remove previous Guard status
  const guardIdx = unit.statuses.findIndex((s) => s.kind === 'guard');
  if (guardIdx >= 0) {
    unit.statuses.splice(guardIdx, 1);
    events.push({
      type: 'STATUS_REMOVED',
      targetId: unit.unitId,
      kind: 'guard',
      reason: 'expired',
    });
  }

  // Lyra Signature Passive (Consecrated Salt): Shielded allies heal 4% of Lyra's Max HP at turn start
  if (unit.alive && unit.shield > 0) {
    const lyra = state.units.find(
      (u) => u.alive && u.team === unit.team && u.passiveId === 'consecrated_salt',
    );
    if (lyra && unit.hp < unit.maxHp) {
      events.push({
        type: 'PASSIVE_TRIGGERED',
        unitId: lyra.unitId,
        passiveId: 'consecrated_salt',
        label: 'Consecrated Salt',
      });
      applyHealToUnit(lyra, unit, lyra.maxHp * 0.04, events);
    }
  }

  // Tick Hex Burn DoT (True Damage, ignores DEF & Shield)
  const hexBurn = unit.statuses.find((s) => s.kind === 'hex_burn');
  if (hexBurn && unit.alive) {
    const source = state.units.find((u) => u.unitId === hexBurn.sourceUnitId) ?? unit;
    const dotDmg = Math.max(1, Math.round((hexBurn.sourceAtk ?? 200) * 0.45 * hexBurn.stacks));
    const dmgRes = applyDamageToUnit({
      state,
      source,
      target: unit,
      amount: dotDmg,
      isCrit: false,
      isTrueDamage: true,
      domainRelation: 'neutral',
      ignoreReflect: true,
      events,
    });
    if (dmgRes.hpDamage > 0) {
      notifyVesperaHexBurnDamage(state, unit.team, events);
    }
    if (dmgRes.killed) {
      return 'died';
    }
  }

  // Check Stun skip
  if (hasStatus(unit, 'stun')) {
    events.push({ type: 'TURN_SKIPPED_STUN', unitId: unit.unitId });
    tickEndOfTurnStatuses(unit, events);
    unit.currentAV = getBaseAV(unit);
    return 'skip';
  }

  // Release unbroken telegraphed Channeling attack automatically at 0 SP
  const channelIdx = unit.statuses.findIndex((s) => s.kind === 'channeling');
  if (channelIdx >= 0) {
    const ch = unit.statuses[channelIdx];
    unit.statuses.splice(channelIdx, 1);
    const def = getCombatantById(unit.characterId);
    const channelSpec =
      ch.channelSourceSkill === 'phase2'
        ? def.phase2ChannelSkill?.channelSpec
        : ch.channelSourceSkill === 'ultimate'
          ? def.skills.ultimate.channelSpec
          : def.skills.skill.channelSpec;

    if (channelSpec) {
      events.push({
        type: 'CHANNEL_RELEASED',
        unitId: unit.unitId,
        skillName: channelSpec.payloadSkillName,
      });
      const payloadSkill: SkillDefinition = {
        id: `${unit.characterId}_channel_payload`,
        kind: 'skill',
        spDelta: 0,
        energyGain: 0,
        ...channelSpec.payload,
      };
      executeResolvedSkill(state, unit, payloadSkill, 'skill', undefined, events, true);
      if (unit.alive) {
        tickEndOfTurnStatuses(unit, events);
        unit.currentAV = getBaseAV(unit);
      }
      return 'channel_released';
    }
  }

  return 'act';
}

function advanceToNextPlayableTurn(state: BattleState, events: BattleEvent[]): void {
  for (let safety = 0; safety < 64; safety += 1) {
    if (checkWinnerOrWaveTransition(state, events)) {
      return;
    }

    const { nextUnit, resolvedTieAcrossTeams } = advanceTimelineToNextUnit(
      state.units,
      state.initiativeSide,
    );
    if (!nextUnit) {
      checkWinnerOrWaveTransition(state, events);
      return;
    }

    if (resolvedTieAcrossTeams) {
      state.initiativeSide = getEnemyTeam(state.initiativeSide);
    }

    state.turnCount += 1;
    state.activeUnitId = nextUnit.unitId;
    events.push({
      type: 'TURN_STARTED',
      unitId: nextUnit.unitId,
      turnCount: state.turnCount,
    });

    const outcome = processStartOfTurn(state, nextUnit, events);
    if (outcome === 'act') {
      state.phase = 'awaiting_action';
      return;
    }
    if (outcome === 'died' || outcome === 'channel_released') {
      if (checkWinnerOrWaveTransition(state, events)) {
        return;
      }
    }
  }
}

function executeSkillAction(
  state: BattleState,
  actor: UnitState,
  actionKind: Exclude<ActionKind, 'guard'>,
  requestedTargetId: string | undefined,
  events: BattleEvent[],
): void {
  const casterTeam = state.teams[actor.team];
  const skill = getEffectiveSkill(actor, actionKind, casterTeam);
  executeResolvedSkill(state, actor, skill, actionKind, requestedTargetId, events, false);
}

function executeResolvedSkill(
  state: BattleState,
  actor: UnitState,
  skill: SkillDefinition,
  actionKind: Exclude<ActionKind, 'guard'>,
  requestedTargetId: string | undefined,
  events: BattleEvent[],
  isChannelPayload: boolean,
): void {
  const casterTeam = state.teams[actor.team];

  // Start telegraphed Channeling instead of immediate damage if channelSpec is present
  if (skill.channelSpec && !isChannelPayload) {
    if (actionKind === 'ultimate') {
      modifyEnergy(actor, -100, events);
    } else {
      modifyTeamSp(casterTeam, skill.spDelta, events);
      modifyEnergy(actor, skill.energyGain, events);
    }
    events.push({
      type: 'ACTION_EXECUTED',
      actorId: actor.unitId,
      actionKind,
      skillName: skill.name,
      targetIds: [actor.unitId],
    });

    if (skill.channelSpec.channelShieldAmount) {
      applyShieldToUnit(
        actor,
        actor,
        skill.channelSpec.channelShieldAmount,
        skill.channelSpec.channelShieldDuration ?? 2,
        events,
        state,
      );
    }

    actor.statuses = actor.statuses.filter((s) => s.kind !== 'channeling');
    actor.statuses.push({
      kind: 'channeling',
      remainingTurns: 1,
      stacks: 1,
      sourceUnitId: actor.unitId,
      channelSkillName: skill.channelSpec.payloadSkillName,
      channelBreakCondition: skill.channelSpec.breakCondition,
      channelStaggerDefReduction: skill.channelSpec.staggerDefReduction,
      channelStaggerDuration: skill.channelSpec.staggerDuration,
      channelSourceSkill: actionKind === 'ultimate' ? 'ultimate' : 'skill',
    });
    events.push({
      type: 'CHANNEL_STARTED',
      unitId: actor.unitId,
      skillName: skill.channelSpec.payloadSkillName,
      breakCondition: skill.channelSpec.breakCondition,
    });
    return;
  }

  const { primary, adjacent } = resolveTargetsForSkill(state, actor, skill, requestedTargetId);
  const allTargets = [...primary, ...adjacent];

  if (actionKind === 'ultimate' && !isChannelPayload) {
    modifyEnergy(actor, -100, events);
    events.push({
      type: 'ULTIMATE_INTERRUPTED',
      actorId: actor.unitId,
      skillName: skill.name,
      targetIds: allTargets.map((t) => t.unitId),
    });
  } else {
    events.push({
      type: 'ACTION_EXECUTED',
      actorId: actor.unitId,
      actionKind,
      skillName: skill.name,
      targetIds: allTargets.map((t) => t.unitId),
    });
    if (!isChannelPayload) {
      modifyTeamSp(casterTeam, skill.spDelta, events);
      modifyEnergy(actor, skill.energyGain, events);
    }
  }

  const isAoe =
    skill.scope === 'all_enemies' || (skill.scope === 'blast_enemy' && adjacent.length > 0);
  const bonusChance =
    actionKind === 'skill' && !isChannelPayload
      ? (actor.upgradeModifier.skillEffectChanceBonus ?? 0)
      : 0;

  let anyDomainAdvantage = false;
  let anyKoScored = false;
  let markedTargetsHitCount = 0;

  const notifyDanteReaction = () => {
    const dante = state.units.find(
      (u) =>
        u.alive &&
        u.team === actor.team &&
        u.passiveId === 'fluid_inscription' &&
        !u.passiveTriggeredThisTurn,
    );
    if (dante) {
      dante.passiveTriggeredThisTurn = true;
      events.push({
        type: 'PASSIVE_TRIGGERED',
        unitId: dante.unitId,
        passiveId: 'fluid_inscription',
        label: 'Fluid Inscription',
      });
      modifyEnergy(dante, 8, events);
    }
  };

  const resolveSingleTarget = (target: UnitState, isPrimary: boolean) => {
    if (!target.alive) return;
    const isEnemy = target.team !== actor.team;

    if (isEnemy) {
      const wasMarkedBeforeHit =
        hasStatus(target, 'rite_sigil') || getStatusStacks(target, 'vector_lock') > 0;

      if (isPrimary && skill.stripBuffsCount) {
        stripBuffs(
          state,
          actor,
          target,
          skill.stripBuffsCount,
          skill.stripBuffsBaseChance ?? 1,
          events,
        );
      }

      const reaction = detectCrossPhaseReaction(actor, target, casterTeam, actionKind);
      let bonusDmgPct = 0;

      if (skill.bonusDmgIfMarked && wasMarkedBeforeHit) {
        bonusDmgPct += skill.bonusDmgIfMarked;
      }

      if (reaction === 'resonant_collapse') {
        const surgeMult = casterTeam.activeSurges.includes('crossphase_resonance') ? 1.35 : 1;
        bonusDmgPct += 0.25 * surgeMult;
      }

      const atkMult = isPrimary
        ? (skill.atkMultiplier ?? 0)
        : (skill.adjacentAtkMultiplier ?? 0);

      if (atkMult > 0 || (isPrimary && (skill.defMultiplier ?? 0) > 0)) {
        if (wasMarkedBeforeHit) {
          markedTargetsHitCount += 1;
        }

        const bonusCritRate =
          skill.bonusCritIfDebuffed && hasAnyDebuff(target) ? skill.bonusCritIfDebuffed : 0;

        const est = computeDamageEstimate({
          state,
          caster: actor,
          target,
          casterTeam,
          atkMult,
          defMult: isPrimary ? skill.defMultiplier : 0,
          defIgnore: skill.defIgnore,
          bonusDmgPct,
          bonusCritRate,
          isAoe,
          shieldShred: skill.shieldShred,
          shatterAllShields: skill.shatterAllShields,
        });

        if (est.domainRelation === 'advantage') {
          anyDomainAdvantage = true;
        }

        const critRoll = rollChance(state.rngState, est.critRate);
        state.rngState = critRoll.nextState;
        const dmgAmount = critRoll.hit ? est.crit : est.nonCrit;

        const hitResult = applyDamageToUnit({
          state,
          source: actor,
          target,
          amount: dmgAmount,
          isCrit: critRoll.hit,
          isTrueDamage: false,
          domainRelation: est.domainRelation,
          shieldShred: skill.shieldShred,
          shatterAllShields: skill.shatterAllShields,
          ignoreReflect: skill.ignoreReflect,
          events,
        });

        if (hitResult.killed) {
          anyKoScored = true;
        }

        // Cross-Phase Reaction resolution
        if (reaction === 'phase_fracture' && target.alive) {
          const sigilIdx = target.statuses.findIndex((s) => s.kind === 'rite_sigil');
          if (sigilIdx >= 0) {
            target.statuses.splice(sigilIdx, 1);
            events.push({
              type: 'STATUS_REMOVED',
              targetId: target.unitId,
              kind: 'rite_sigil',
              reason: 'consumed',
            });
          }
          const surgeMult = casterTeam.activeSurges.includes('crossphase_resonance') ? 1.35 : 1;
          const bonusTrueDmg = Math.round(
            Math.min(target.maxHp * 0.12, getEffectiveAtk(actor) * 1.4) * surgeMult,
          );
          events.push({
            type: 'REACTION_TRIGGERED',
            reaction: 'phase_fracture',
            sourceId: actor.unitId,
            targetId: target.unitId,
            bonusDamage: bonusTrueDmg,
          });
          notifyDanteReaction();

          if (canBreakChannelWith(target, 'cross_phase')) {
            breakUnitChannel(state, target, actor, 'cross_phase', events);
          }

          const fracHit = applyDamageToUnit({
            state,
            source: actor,
            target,
            amount: bonusTrueDmg,
            isCrit: false,
            isTrueDamage: true,
            domainRelation: 'neutral',
            ignoreReflect: true,
            events,
          });
          if (fracHit.killed) anyKoScored = true;
          if (target.alive) {
            const delta = applyAvPushback(target, 15);
            if (delta > 0) {
              events.push({
                type: 'AV_SHIFTED',
                targetId: target.unitId,
                deltaAV: Math.round(delta),
                direction: 'pushback',
              });
            }
          }
          if (actor.team === 'teamA' && state.mode === 'vs_ai') {
            state.surgeMeter = Math.min(100, state.surgeMeter + 35);
          }
        } else if (reaction === 'resonant_collapse') {
          const lock = target.statuses.find((s) => s.kind === 'vector_lock');
          if (lock) {
            lock.stacks -= 1;
            if (lock.stacks <= 0) {
              target.statuses = target.statuses.filter((s) => s.kind !== 'vector_lock');
              events.push({
                type: 'STATUS_REMOVED',
                targetId: target.unitId,
                kind: 'vector_lock',
                reason: 'consumed',
              });
            }
          }
          events.push({
            type: 'REACTION_TRIGGERED',
            reaction: 'resonant_collapse',
            sourceId: actor.unitId,
            targetId: target.unitId,
            bonusDamage: Math.round(dmgAmount * 0.2),
          });
          notifyDanteReaction();

          if (target.alive && canBreakChannelWith(target, 'cross_phase')) {
            breakUnitChannel(state, target, actor, 'cross_phase', events);
          }

          modifyEnergy(actor, 10, events);
          if (target.alive) {
            for (const st of target.statuses) {
              if (isDebuffStatus(st.kind)) {
                st.remainingTurns += 1;
              }
            }
          }
          if (actor.team === 'teamA' && state.mode === 'vs_ai') {
            state.surgeMeter = Math.min(100, state.surgeMeter + 35);
          }
        }

        // Vespera Hex Burn Detonation
        if (skill.detonateHexBurn && isPrimary && target.alive) {
          const burn = target.statuses.find((s) => s.kind === 'hex_burn');
          if (burn) {
            const detDmg = Math.max(
              1,
              Math.round(
                (burn.sourceAtk ?? getEffectiveAtk(actor)) *
                  0.45 *
                  burn.stacks *
                  burn.remainingTurns,
              ),
            );
            const detHit = applyDamageToUnit({
              state,
              source: actor,
              target,
              amount: detDmg,
              isCrit: false,
              isTrueDamage: true,
              domainRelation: 'neutral',
              ignoreReflect: true,
              events,
            });
            if (detHit.hpDamage > 0) {
              notifyVesperaHexBurnDamage(state, target.team, events);
            }
            if (detHit.killed) anyKoScored = true;
          }
        }
      }

      // Apply target statuses
      if (isPrimary && target.alive && skill.targetStatuses) {
        for (const spec of skill.targetStatuses) {
          applyStatusToUnit(state, actor, target, spec, events, bonusChance);
        }
      }

      // AV Pushback
      if (target.alive) {
        const pushPct = isPrimary ? (skill.avPushbackPct ?? 0) : (skill.adjacentAvPushbackPct ?? 0);
        if (pushPct > 0) {
          const delta = applyAvPushback(target, pushPct);
          if (delta > 0) {
            events.push({
              type: 'AV_SHIFTED',
              targetId: target.unitId,
              deltaAV: Math.round(delta),
              direction: 'pushback',
            });
          }
        }
      }
    } else {
      // Friendly target: Cleanse, Heal, Shield, AV Advance, Ally Buffs
      if (skill.cleanseCount) {
        cleanseDebuffs(target, skill.cleanseCount, events, actor);
      }
      if (skill.healCasterMaxHpPct) {
        applyHealToUnit(actor, target, actor.maxHp * skill.healCasterMaxHpPct, events);
      }
      if (skill.shieldCasterMaxHpPct) {
        applyShieldToUnit(
          actor,
          target,
          actor.maxHp * skill.shieldCasterMaxHpPct,
          skill.shieldDuration ?? 2,
          events,
          state,
        );
      }
      if (skill.avAdvancePct) {
        const delta = applyAvAdvance(target, skill.avAdvancePct);
        if (delta > 0) {
          events.push({
            type: 'AV_SHIFTED',
            targetId: target.unitId,
            deltaAV: Math.round(delta),
            direction: 'advance',
          });
        }
      }
      if (skill.allyStatuses) {
        for (const spec of skill.allyStatuses) {
          applyStatusToUnit(state, actor, target, spec, events);
        }
      }
    }
  };

  for (const t of primary) resolveSingleTarget(t, true);
  for (const t of adjacent) resolveSingleTarget(t, false);

  // Isolde Signature Passive (Kindled Ash): hitting >= 2 marked enemies grants +15% Crit DMG (2t)
  if (actor.alive && actor.passiveId === 'kindled_ash' && markedTargetsHitCount >= 2) {
    events.push({
      type: 'PASSIVE_TRIGGERED',
      unitId: actor.unitId,
      passiveId: 'kindled_ash',
      label: 'Kindled Ash',
    });
    applyStatusToUnit(
      state,
      actor,
      actor,
      { kind: 'crit_dmg_up', duration: 2, stacks: 1, baseChance: 1, value: 0.15 },
      events,
    );
  }

  // Bonus energy for hitting Domain Advantage (+10 once per action) + Surge Meter (AUD-04)
  if (anyDomainAdvantage && actor.alive) {
    modifyEnergy(actor, 10, events);
    if (actor.team === 'teamA' && state.mode === 'vs_ai' && actionKind === 'skill') {
      state.surgeMeter = Math.min(100, state.surgeMeter + 15);
    }
  }

  // KO energy refund (Kaelen Ultimate)
  if (anyKoScored && skill.refundEnergyOnKo && actor.alive) {
    modifyEnergy(actor, skill.refundEnergyOnKo, events);
  }

  // Ultimate Overdrive Energy refund
  if (actionKind === 'ultimate' && actor.upgradeModifier.ultEnergyRefund && actor.alive) {
    modifyEnergy(actor, actor.upgradeModifier.ultEnergyRefund, events);
  }

  // Self statuses (e.g. Mira Reflect, Noel Taunt, Pylon Construct Taunt)
  if (actor.alive && skill.selfStatuses) {
    for (const spec of skill.selfStatuses) {
      applyStatusToUnit(state, actor, actor, spec, events);
    }
  }

  // Adjacent allies Shield (Pylon Aegis-Construct Lattice Wall)
  if (actor.alive && skill.shieldAdjacentAlliesMaxHpPct) {
    const adjacentAllies = getLivingUnitsForTeam(state, actor.team).filter(
      (u) => u.unitId !== actor.unitId && Math.abs(u.slotIndex - actor.slotIndex) === 1,
    );
    for (const adj of adjacentAllies) {
      applyShieldToUnit(
        actor,
        adj,
        actor.maxHp * skill.shieldAdjacentAlliesMaxHpPct,
        skill.shieldDuration ?? 2,
        events,
        state,
      );
    }
  }

  // Brand 1 random opposing unit (Choir Stigmatist Zealot Fervor / Rite Reliquary)
  if (actor.alive && skill.brandRandomEnemyStatus) {
    const livingOpponents = getLivingUnitsForTeam(state, getEnemyTeam(actor.team));
    if (livingOpponents.length > 0) {
      const r = nextRandom(state.rngState);
      state.rngState = r.nextState;
      const chosen = livingOpponents[Math.floor(r.value * livingOpponents.length)];
      if (chosen) {
        applyStatusToUnit(state, actor, chosen, skill.brandRandomEnemyStatus, events);
      }
    }
  }

  // Lowest-HP ally bonus heal/shield (Dante Basic / Noel Skill)
  if (actor.alive && skill.healLowestAllyMaxHpPct) {
    const lowest = getLivingUnitsForTeam(state, actor.team).sort(
      (a, b) => a.hp / a.maxHp - b.hp / b.maxHp,
    )[0];
    if (lowest) {
      applyHealToUnit(actor, lowest, actor.maxHp * skill.healLowestAllyMaxHpPct, events);
    }
  }
  if (actor.alive && skill.shieldLowestAllyMaxHpPct) {
    const others = getLivingUnitsForTeam(state, actor.team)
      .filter((u) => u.unitId !== actor.unitId)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const targetAlly = others[0] ?? actor;
    applyShieldToUnit(
      actor,
      targetAlly,
      actor.maxHp * skill.shieldLowestAllyMaxHpPct,
      skill.shieldDuration ?? 2,
      events,
      state,
    );
  }

  // Team SP / Energy gains
  if (skill.teamSpGain) {
    modifyTeamSp(casterTeam, skill.teamSpGain, events);
  }
  if (skill.teamEnergyGain) {
    for (const ally of getLivingUnitsForTeam(state, actor.team)) {
      modifyEnergy(ally, skill.teamEnergyGain, events);
    }
  }
}

function flushInterruptQueue(
  state: BattleState,
  events: BattleEvent[],
): BattleState['phase'] {
  while (state.interruptQueue.length > 0 && state.phase !== 'finished') {
    const next = state.interruptQueue.shift()!;
    const actor = state.units.find((u) => u.unitId === next.unitId);
    if (!actor || !isUnitReadyForUltimate(actor)) continue;

    executeSkillAction(state, actor, 'ultimate', next.targetId, events);

    if (checkWinnerOrWaveTransition(state, events)) {
      return state.phase;
    }
  }
  return state.phase;
}

function applySurgeCard(
  state: BattleState,
  teamId: TeamId,
  surgeId: SurgeCardId,
  events: BattleEvent[],
): void {
  const team = state.teams[teamId];
  if (!team.activeSurges.includes(surgeId)) {
    team.activeSurges.push(surgeId);
  }
  events.push({ type: 'SURGE_APPLIED', team: teamId, surgeId });

  const livingAllies = getLivingUnitsForTeam(state, teamId);

  switch (surgeId) {
    case 'emergency_conduit': {
      team.maxSp = 6;
      modifyTeamSp(team, 2, events);
      break;
    }
    case 'overclock_matrix': {
      for (const ally of livingAllies) {
        const oldSpd = getEffectiveSpd(ally);
        ally.spd += 15;
        const newSpd = getEffectiveSpd(ally);
        recalculateAvOnSpeedChange(ally, oldSpd, newSpd);
        const delta = applyAvAdvance(ally, 15);
        if (delta > 0) {
          events.push({
            type: 'AV_SHIFTED',
            targetId: ally.unitId,
            deltaAV: Math.round(delta),
            direction: 'advance',
          });
        }
      }
      break;
    }
    case 'aegis_protocol': {
      for (const ally of livingAllies) {
        applyShieldToUnit(ally, ally, ally.maxHp * 0.18, 2, events, state);
        cleanseDebuffs(ally, 1, events);
      }
      break;
    }
    default:
      break;
  }
}

export function createBattleState(setup: BattleSetup): {
  state: BattleState;
  events: BattleEvent[];
} {
  const events: BattleEvent[] = [];
  const teamAResonance = determineTeamResonance(setup.teamACharacterIds, 'teamA');
  const firstEnemyWave =
    setup.teamBWaveCharacterIds && setup.teamBWaveCharacterIds.length > 0
      ? setup.teamBWaveCharacterIds[0]
      : setup.teamBCharacterIds;
  const remainingWaves =
    setup.teamBWaveCharacterIds && setup.teamBWaveCharacterIds.length > 1
      ? setup.teamBWaveCharacterIds.slice(1).map((w) => [...w])
      : [];
  const teamBResonance = determineTeamResonance(firstEnemyWave, 'teamB');
  const statScale = setup.teamBStatScale ?? 1;

  const teamAUnits = setup.teamACharacterIds.map((charId, idx) =>
    buildUnit({
      characterId: charId,
      team: 'teamA',
      slotIndex: idx,
      resonance: teamAResonance,
      statScale: 1,
      allocation: setup.teamAAllocations?.[charId],
    }),
  );

  const teamBUnits = firstEnemyWave.map((charId, idx) =>
    buildUnit({
      characterId: charId,
      team: 'teamB',
      slotIndex: idx,
      resonance: teamBResonance,
      statScale,
    }),
  );

  const state: BattleState = {
    mode: setup.mode,
    seed: setup.seed,
    rngState: setup.seed || 1,
    stageNumber: setup.stageNumber,
    waveIndex: 0,
    totalWaves: 1 + remainingWaves.length,
    pendingWaves: remainingWaves,
    enemyStatScale: statScale,
    turnCount: 0,
    initiativeSide: 'teamA',
    teams: {
      teamA: {
        id: 'teamA',
        sp: teamAResonance === 'crimson_litany' ? 4 : 3,
        maxSp: 5,
        resonance: teamAResonance,
        activeSurges: [],
      },
      teamB: {
        id: 'teamB',
        sp: teamBResonance === 'crimson_litany' ? 4 : 3,
        maxSp: 5,
        resonance: teamBResonance,
        activeSurges: [],
      },
    },
    units: [...teamAUnits, ...teamBUnits],
    activeUnitId: null,
    phase: 'awaiting_action',
    winner: null,
    interruptQueue: [],
    interruptWindowTeam: null,
    surgeMeter: 0,
    surgeTriggered: false,
    offeredSurges: [],
  };

  events.push({
    type: 'BATTLE_STARTED',
    waveIndex: 0,
    totalWaves: state.totalWaves,
  });

  applyOpeningPassives(state, events);
  advanceToNextPlayableTurn(state, events);
  return { state, events };
}

export function dispatchCommand(
  currentState: BattleState,
  command: BattleCommand,
): CommandResult {
  const state = cloneState(currentState);
  const events: BattleEvent[] = [];

  if (state.phase === 'finished') {
    return { nextState: state, events };
  }

  // 1. Mid-Battle Surge Card Selection
  if (command.type === 'PICK_SURGE') {
    if (
      state.phase !== 'awaiting_surge_pick' ||
      !state.offeredSurges.includes(command.surgeId)
    ) {
      return { nextState: state, events };
    }
    applySurgeCard(state, command.team, command.surgeId, events);
    state.offeredSurges = [];

    if (getLivingUnitsForTeam(state, 'teamB').length === 0 && state.pendingWaves.length > 0) {
      spawnNextWave(state, events);
      advanceToNextPlayableTurn(state, events);
    } else {
      const active = state.units.find((u) => u.unitId === state.activeUnitId && u.alive);
      if (active && active.currentAV === 0) {
        state.phase = 'awaiting_action';
      } else {
        advanceToNextPlayableTurn(state, events);
      }
    }
    return { nextState: state, events };
  }

  // 2. Local 4v4 Pass Interrupt Window
  if (command.type === 'PASS_INTERRUPT') {
    if (
      state.phase !== 'awaiting_interrupt_window' ||
      state.interruptWindowTeam !== command.team
    ) {
      return { nextState: state, events };
    }
    state.interruptWindowTeam = null;
    advanceToNextPlayableTurn(state, events);
    return { nextState: state, events };
  }

  // 3. Ultimate Interrupt Queue
  if (command.type === 'QUEUE_ULTIMATE') {
    const actor = state.units.find((u) => u.unitId === command.actorId);
    if (!actor || !isUnitReadyForUltimate(actor)) {
      return { nextState: state, events };
    }
    if (
      state.phase === 'awaiting_interrupt_window' &&
      state.interruptWindowTeam !== actor.team
    ) {
      return { nextState: state, events };
    }

    state.interruptQueue.push({
      unitId: command.actorId,
      targetId: command.targetId,
    });
    const phaseAfter = flushInterruptQueue(state, events);

    if (phaseAfter === 'finished' || phaseAfter === 'awaiting_surge_pick') {
      return { nextState: state, events };
    }

    if (shouldOfferSingleWaveSurge(state)) {
      offerSurgeCards(state, events);
      return { nextState: state, events };
    }

    if (state.phase === 'awaiting_interrupt_window') {
      const stillReady = getLivingUnitsForTeam(state, actor.team).filter(isUnitReadyForUltimate);
      if (stillReady.length === 0) {
        state.interruptWindowTeam = null;
        advanceToNextPlayableTurn(state, events);
      } else {
        events.push({
          type: 'INTERRUPT_WINDOW_OPENED',
          team: actor.team,
          readyUnitIds: stillReady.map((u) => u.unitId),
        });
      }
      return { nextState: state, events };
    }

    const currentActive = state.units.find((u) => u.unitId === state.activeUnitId);
    if (!currentActive || !currentActive.alive) {
      advanceToNextPlayableTurn(state, events);
    }
    return { nextState: state, events };
  }

  // 4. Standard Turn Action (BASIC, SKILL, GUARD)
  if (state.phase !== 'awaiting_action' || state.activeUnitId !== command.actorId) {
    return { nextState: state, events };
  }

  const actor = state.units.find((u) => u.unitId === command.actorId);
  if (!actor || !actor.alive) {
    return { nextState: state, events };
  }

  const team = state.teams[actor.team];

  if (command.type === 'SKILL') {
    if (team.sp < 1 || hasStatus(actor, 'seal')) {
      return { nextState: state, events };
    }
    executeSkillAction(state, actor, 'skill', command.targetId, events);
  } else if (command.type === 'BASIC') {
    executeSkillAction(state, actor, 'basic', command.targetId, events);
  } else if (command.type === 'GUARD') {
    events.push({
      type: 'ACTION_EXECUTED',
      actorId: actor.unitId,
      actionKind: 'guard',
      skillName: 'Guard / Analyze',
      targetIds: [actor.unitId],
    });
    modifyTeamSp(team, 1, events);
    modifyEnergy(actor, 15, events);
    applyStatusToUnit(
      state,
      actor,
      actor,
      { kind: 'guard', duration: 1, stacks: 1, baseChance: 1 },
      events,
    );
  }

  // End-of-turn cleanup and AV reset for acting unit
  if (actor.alive) {
    tickEndOfTurnStatuses(actor, events);
    actor.currentAV = getBaseAV(actor);
    if (command.type === 'SKILL' && actor.upgradeModifier.skillSelfAvAdvancePct) {
      const delta = applyAvAdvance(actor, actor.upgradeModifier.skillSelfAvAdvancePct);
      if (delta > 0) {
        events.push({
          type: 'AV_SHIFTED',
          targetId: actor.unitId,
          deltaAV: Math.round(delta),
          direction: 'advance',
        });
      }
    }
  }

  if (checkWinnerOrWaveTransition(state, events)) {
    return { nextState: state, events };
  }

  if (shouldOfferSingleWaveSurge(state)) {
    offerSurgeCards(state, events);
    return { nextState: state, events };
  }

  // Local 4v4 Fair Interrupt Window
  if (state.mode === 'local_draft') {
    const opposingTeam = getEnemyTeam(actor.team);
    const readyOpponents = getLivingUnitsForTeam(state, opposingTeam).filter(
      isUnitReadyForUltimate,
    );
    if (readyOpponents.length > 0) {
      state.phase = 'awaiting_interrupt_window';
      state.interruptWindowTeam = opposingTeam;
      state.activeUnitId = null;
      events.push({
        type: 'INTERRUPT_WINDOW_OPENED',
        team: opposingTeam,
        readyUnitIds: readyOpponents.map((u) => u.unitId),
      });
      return { nextState: state, events };
    }
  }

  advanceToNextPlayableTurn(state, events);
  return { nextState: state, events };
}
