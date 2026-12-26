import { getCombatantById } from '../data/combatants';
import {
  getEffectiveSkill,
  getValidTargetIds,
  hasAnyDebuff,
  hasStatus,
  isUnitReadyForUltimate,
  previewAction,
} from './resolver';
import type { BattleCommand, BattleState, TeamId, UnitState } from './types';

function scorePreview(
  state: BattleState,
  actor: UnitState,
  command: Extract<BattleCommand, { type: 'BASIC' | 'SKILL' | 'GUARD' | 'QUEUE_ULTIMATE' }>,
): number {
  const preview = previewAction(state, command);
  if (!preview.valid) return -Infinity;

  const team = state.teams[actor.team];
  let score = 0;

  if (command.type === 'GUARD') {
    const lowHp = actor.hp / actor.maxHp < 0.35;
    const spStarved = team.sp === 0;
    return (lowHp ? 65 : 15) + (spStarved ? 20 : 0);
  }

  const skill = getEffectiveSkill(
    actor,
    command.type === 'BASIC' ? 'basic' : command.type === 'SKILL' ? 'skill' : 'ultimate',
    team,
  );

  // Starting a telegraphed channel move when scripted turn is NOT active gets baseline score
  if (skill.channelSpec) {
    score += hasStatus(actor, 'channeling') ? -200 : 120;
  }

  let emergencySustain = false;

  for (const targetPreview of preview.targets) {
    const target = state.units.find((u) => u.unitId === targetPreview.targetId);
    if (!target || !target.alive) continue;

    if (target.team !== actor.team) {
      // BAL-05: Strongly prioritize breaking an opposing Channeling unit!
      if (targetPreview.willBreakChannel) {
        score += 320;
      }

      score += targetPreview.estimatedDamage * 0.45;
      if (targetPreview.estimatedDamage >= target.hp + target.shield) {
        score += 500;
      }
      if (targetPreview.willBreakShield) {
        score += 120;
      }
      if (targetPreview.domainRelation === 'advantage') {
        score += 45;
      } else if (targetPreview.domainRelation === 'disadvantage') {
        score -= 25;
      }
      if (targetPreview.triggersReaction) {
        score += 140;
      }
      if (targetPreview.avShiftPct < 0) {
        score += Math.abs(targetPreview.avShiftPct) * 2.5 + target.spd * 0.25;
      }
      for (const cc of targetPreview.ccChances) {
        if (!cc.blockedByImmunity && cc.chance >= 0.4) {
          const threatMult = target.energy >= 70 ? 2.2 : 1.0;
          const baseCcScore = cc.kind === 'stun' ? 140 : cc.kind === 'seal' ? 125 : 65;
          score += baseCcScore * cc.chance * threatMult;
        }
      }
    } else {
      // Friendly support valuation
      const missingHp = target.maxHp - target.hp;
      const hpRatio = target.hp / target.maxHp;
      if (targetPreview.estimatedHeal > 0) {
        const effectiveHeal = Math.min(missingHp, targetPreview.estimatedHeal);
        const urgency = hpRatio < 0.45 ? 2.2 : hpRatio < 0.6 ? 1.5 : 0.7;
        score += effectiveHeal * 0.55 * urgency;
        if (hpRatio < 0.45) emergencySustain = true;
      }
      if (targetPreview.estimatedShieldGrant > 0) {
        const shieldNeed = target.shield === 0 ? 1.0 : 0.25;
        const vipBonus =
          target.combatantKind === 'boss' || target.combatantKind === 'elite' ? 1.45 : 1.0;
        score += targetPreview.estimatedShieldGrant * 0.35 * shieldNeed * vipBonus;
        if (hpRatio < 0.45) emergencySustain = true;
      }
      if (skill.cleanseCount && hasAnyDebuff(target)) {
        const hardCcBonus =
          hasStatus(target, 'stun') || hasStatus(target, 'seal') ? 210 : 75;
        score += hardCcBonus;
      }
      if (targetPreview.avShiftPct > 0 && target.unitId !== actor.unitId) {
        const strikerBonus = target.role === 'striker' || target.role === 'breaker' ? 1.5 : 1.0;
        score += targetPreview.avShiftPct * 2.5 * strikerBonus;
      }
    }
  }

  // BAL-05: Waive last-SP conservation penalty during emergency sustain (<45% HP)
  if (command.type === 'SKILL') {
    if (team.sp === 1 && !emergencySustain) score -= 95;
    else if (team.sp === 2 && !emergencySustain) score -= 35;
  } else if (command.type === 'BASIC') {
    if (team.sp <= 1) score += 55;
  }

  return score;
}

export function chooseAiUltimateInterrupt(
  state: BattleState,
  aiTeam: TeamId = 'teamB',
): BattleCommand | null {
  const readyUnits = state.units.filter(
    (u) => u.team === aiTeam && isUnitReadyForUltimate(u),
  );
  if (readyUnits.length === 0) return null;

  let bestCmd: BattleCommand | null = null;
  let bestScore = 150;

  for (const unit of readyUnits) {
    const validTargets = getValidTargetIds(state, unit.unitId, 'ultimate');
    const targetsToTest = validTargets.length > 0 ? validTargets : [undefined];
    for (const targetId of targetsToTest) {
      const cmd: Extract<BattleCommand, { type: 'QUEUE_ULTIMATE' }> = {
        type: 'QUEUE_ULTIMATE',
        actorId: unit.unitId,
        targetId,
      };
      const score = scorePreview(state, unit, cmd);
      if (score > bestScore) {
        bestScore = score;
        bestCmd = cmd;
      }
    }
  }

  return bestCmd;
}

export function chooseAiTurnCommand(state: BattleState): BattleCommand {
  const actor = state.units.find((u) => u.unitId === state.activeUnitId && u.alive);
  if (!actor) {
    throw new Error('Cannot choose AI command without a living active unit.');
  }

  // Scripted Boss / Elite Channeling cadence (e.g. Malakor Turn 2/5/8, Colossus Turn 2/5/8)
  const def = getCombatantById(actor.characterId);
  const team = state.teams[actor.team];
  if (
    def.scriptedChannelFirstTurn &&
    def.scriptedChannelEveryNTurns &&
    def.skills.skill.channelSpec &&
    !hasStatus(actor, 'seal') &&
    !hasStatus(actor, 'channeling') &&
    team.sp >= 1
  ) {
    const first = def.scriptedChannelFirstTurn;
    const every = def.scriptedChannelEveryNTurns;
    const isChannelTurn =
      actor.turnCounter === first ||
      (actor.turnCounter > first && (actor.turnCounter - first) % every === 0);
    if (isChannelTurn) {
      return { type: 'SKILL', actorId: actor.unitId, targetId: actor.unitId };
    }
  }

  const candidates: Array<Extract<BattleCommand, { type: 'BASIC' | 'SKILL' | 'GUARD' }>> = [];

  for (const targetId of getValidTargetIds(state, actor.unitId, 'basic')) {
    candidates.push({ type: 'BASIC', actorId: actor.unitId, targetId });
  }
  for (const targetId of getValidTargetIds(state, actor.unitId, 'skill')) {
    candidates.push({ type: 'SKILL', actorId: actor.unitId, targetId });
  }
  candidates.push({ type: 'GUARD', actorId: actor.unitId });

  let bestCmd: BattleCommand = candidates[0];
  let bestScore = -Infinity;

  for (const cmd of candidates) {
    const score = scorePreview(state, actor, cmd);
    if (score > bestScore) {
      bestScore = score;
      bestCmd = cmd;
    }
  }

  return bestCmd;
}
