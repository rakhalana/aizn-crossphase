import { getCombatantById } from '../data/combatants';
import { getDomainMultiplier, getDomainRelation } from '../data/domains';
import { rollChance } from './rng';
import {
  applyAvAdvance,
  applyAvPushback,
  getBaseAV,
  getEffectiveSpd,
  getOrderedLivingUnits,
  recalculateAvOnSpeedChange,
} from './timeline';
import type {
  ActionKind,
  ActionPreview,
  BattleCommand,
  BattleEvent,
  BattleState,
  ChannelBreakCondition,
  DomainRelation,
  ReactionKind,
  SkillDefinition,
  StatusApplicationSpec,
  StatusKind,
  TargetActionPreview,
  TeamId,
  TeamState,
  TimelineGhostEntry,
  UnitState,
} from './types';

const BUFF_STATUSES = new Set<StatusKind>([
  'haste',
  'atk_up',
  'crit_dmg_up',
  'eff_res_up',
  'aoe_mitigation',
  'reflect',
  'ward_sigil_counter',
  'taunt',
  'guard',
  'cc_immunity',
]);

// Note: backlash_lock and seam_shell are intentionally NOT cleanseable debuffs.
const DEBUFF_STATUSES = new Set<StatusKind>([
  'vector_lock',
  'rite_sigil',
  'stun',
  'seal',
  'slow',
  'hex_burn',
  'staggered',
]);

const HARD_CC_STATUSES = new Set<StatusKind>(['stun', 'seal']);

export function isBuffStatus(kind: StatusKind): boolean {
  return BUFF_STATUSES.has(kind);
}

export function isDebuffStatus(kind: StatusKind): boolean {
  return DEBUFF_STATUSES.has(kind);
}

export function isHardCcStatus(kind: StatusKind): boolean {
  return HARD_CC_STATUSES.has(kind);
}

export function getEnemyTeam(team: TeamId): TeamId {
  return team === 'teamA' ? 'teamB' : 'teamA';
}

export function hasStatus(unit: UnitState, kind: StatusKind): boolean {
  return unit.statuses.some((s) => s.kind === kind && s.remainingTurns > 0);
}

export function getStatusStacks(unit: UnitState, kind: StatusKind): number {
  let total = 0;
  for (const s of unit.statuses) {
    if (s.kind === kind && s.remainingTurns > 0) {
      total += s.stacks;
    }
  }
  return total;
}

export function hasAnyDebuff(unit: UnitState): boolean {
  return unit.statuses.some((s) => isDebuffStatus(s.kind) && s.remainingTurns > 0);
}

export function isUnitReadyForUltimate(unit: UnitState): boolean {
  return (
    unit.alive &&
    unit.energy >= 100 &&
    !hasStatus(unit, 'stun') &&
    !hasStatus(unit, 'seal') &&
    !hasStatus(unit, 'backlash_lock')
  );
}

export function computePushHpCost(unit: UnitState): number {
  if (!unit.alive || unit.hp <= 1) return 0;
  const rawCost = Math.max(1, Math.round(unit.maxHp * 0.1));
  return Math.min(unit.hp - 1, rawCost);
}

export function getResetAV(unit: UnitState): number {
  const base = getBaseAV(unit);
  // Beban Axiom ("masa depan terpinjam"): giliran berikutnya datang 10% lebih lambat
  if (unit.faction === 'axiom' && unit.strain === 1) {
    return base * 1.1;
  }
  return base;
}

export function getStaggerMaxForCombatant(kind: UnitState['combatantKind']): number {
  if (kind === 'boss') return 240;
  if (kind === 'elite') return 120;
  if (kind === 'regular_enemy') return 60;
  return 0;
}

export function getStaggerDamageAmount(
  actionKind: Exclude<ActionKind, 'guard'>,
  domainRelation: DomainRelation,
  reaction: ReactionKind | null,
): number {
  let total = 0;
  if (domainRelation === 'advantage') {
    total += actionKind === 'ultimate' ? 30 : actionKind === 'skill' ? 20 : 10;
  }
  if (reaction !== null) {
    total += 30;
  }
  return total;
}

export function isHardCcBlocked(unit: UnitState): boolean {
  if (hasStatus(unit, 'cc_immunity')) return true;
  if (
    unit.passiveId === 'colossus_shield_gate' &&
    unit.shield > 0 &&
    hasStatus(unit, 'channeling')
  ) {
    return true;
  }
  return false;
}

export function canBreakChannelWith(
  unit: UnitState,
  breakType: 'hard_cc' | 'shield_break' | 'cross_phase' | 'stagger',
): boolean {
  const ch = unit.statuses.find((s) => s.kind === 'channeling' && s.remainingTurns > 0);
  if (!ch) return false;
  if (breakType === 'stagger') {
    // Shield-gated Colossus still requires shield break unless already unshielded
    if (unit.passiveId === 'colossus_shield_gate' && unit.shield > 0) return false;
    return true;
  }
  const cond: ChannelBreakCondition = ch.channelBreakCondition ?? 'hard_cc';
  if (cond === 'cross_phase_or_hard_cc') {
    return breakType === 'cross_phase' || breakType === 'hard_cc';
  }
  return cond === breakType;
}

export function breakUnitChannel(
  state: BattleState,
  target: UnitState,
  breaker: UnitState,
  breakType: 'hard_cc' | 'shield_break' | 'cross_phase' | 'stagger',
  events: BattleEvent[],
): boolean {
  if (!target.alive) return false;
  const idx = target.statuses.findIndex((s) => s.kind === 'channeling');
  if (idx < 0) return false;

  const ch = target.statuses[idx];
  if (!canBreakChannelWith(target, breakType)) return false;

  target.statuses.splice(idx, 1);
  const defDrop = ch.channelStaggerDefReduction ?? 0.2;
  const duration = ch.channelStaggerDuration ?? 1;

  if (breaker.team === 'teamA') {
    state.channelsBroken += 1;
  }

  events.push({
    type: 'STATUS_REMOVED',
    targetId: target.unitId,
    kind: 'channeling',
    reason: 'consumed',
  });
  events.push({
    type: 'CHANNEL_BROKEN',
    unitId: target.unitId,
    breakerId: breaker.unitId,
    breakType,
    staggerDefReduction: defDrop,
  });

  const existing = target.statuses.find((s) => s.kind === 'staggered');
  if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, duration);
    existing.value = Math.max(existing.value ?? 0, defDrop);
  } else {
    target.statuses.push({
      kind: 'staggered',
      remainingTurns: duration,
      stacks: 1,
      sourceUnitId: breaker.unitId,
      value: defDrop,
    });
  }
  events.push({
    type: 'STATUS_APPLIED',
    sourceId: breaker.unitId,
    targetId: target.unitId,
    kind: 'staggered',
    duration,
    stacks: 1,
  });

  if (breaker.team === 'teamA' && state.mode === 'vs_ai') {
    state.surgeMeter = Math.min(100, state.surgeMeter + 25);
  }

  return true;
}

export function applyStaggerDamageToUnit(
  state: BattleState,
  target: UnitState,
  breaker: UnitState,
  amount: number,
  events: BattleEvent[],
): boolean {
  if (!target.alive || amount <= 0 || target.staggerMax <= 0 || target.stagger <= 0) {
    return false;
  }
  // Shield-Gated Colossus cannot be Staggered by gauge while its Channeling Shield holds
  if (
    target.passiveId === 'colossus_shield_gate' &&
    target.shield > 0 &&
    hasStatus(target, 'channeling')
  ) {
    return false;
  }

  target.stagger = Math.max(0, target.stagger - amount);
  events.push({
    type: 'STAGGER_DAMAGE',
    targetId: target.unitId,
    amount,
    remaining: target.stagger,
  });

  if (target.stagger === 0) {
    events.push({
      type: 'STAGGERED',
      targetId: target.unitId,
      breakerId: breaker.unitId,
    });
    const delta = applyAvPushback(target, 25);
    if (delta > 0) {
      events.push({
        type: 'AV_SHIFTED',
        targetId: target.unitId,
        deltaAV: Math.round(delta),
        direction: 'pushback',
      });
    }
    if (canBreakChannelWith(target, 'stagger')) {
      breakUnitChannel(state, target, breaker, 'stagger', events);
    }
    const existing = target.statuses.find((s) => s.kind === 'staggered');
    if (existing) {
      existing.remainingTurns = Math.max(existing.remainingTurns, 1);
      existing.value = Math.max(existing.value ?? 0, 0.2);
    } else {
      target.statuses.push({
        kind: 'staggered',
        remainingTurns: 1,
        stacks: 1,
        sourceUnitId: breaker.unitId,
        value: 0.2,
      });
      events.push({
        type: 'STATUS_APPLIED',
        sourceId: breaker.unitId,
        targetId: target.unitId,
        kind: 'staggered',
        duration: 1,
        stacks: 1,
      });
    }
    return true;
  }
  return false;
}

export function breakSeamShellIfPresent(
  state: BattleState,
  target: UnitState,
  breaker: UnitState,
  events: BattleEvent[],
): boolean {
  const idx = target.statuses.findIndex((s) => s.kind === 'seam_shell');
  if (idx < 0) return false;
  target.statuses.splice(idx, 1);
  if (breaker.team === 'teamA') {
    state.seamShellsBroken += 1;
  }
  events.push({
    type: 'STATUS_REMOVED',
    targetId: target.unitId,
    kind: 'seam_shell',
    reason: 'consumed',
  });
  events.push({
    type: 'SEAM_SHELL_BROKEN',
    targetId: target.unitId,
    breakerId: breaker.unitId,
  });
  return true;
}

export function getEffectiveAtk(unit: UnitState): number {
  let bonus = 0;
  for (const s of unit.statuses) {
    if (s.kind === 'atk_up') {
      bonus += s.value ?? 0.2;
    }
  }
  return Math.round(unit.atk * (1 + bonus));
}

export function getEffectiveCritDmg(unit: UnitState): number {
  let bonus = 0;
  for (const s of unit.statuses) {
    if (s.kind === 'crit_dmg_up') {
      bonus += s.value ?? 0.15;
    }
  }
  return unit.critDmg + bonus;
}

export function getEffectiveEffectRes(unit: UnitState): number {
  let res = unit.effectRes;
  if (hasStatus(unit, 'eff_res_up')) {
    const buff = unit.statuses.find((s) => s.kind === 'eff_res_up');
    res += buff?.value ?? 0.15;
  }
  if (unit.passiveId === 'anchor_of_the_line' && unit.shield > 0) {
    res += 0.15;
  }
  // GAP-07: Rite Sigil now reduces healing & shield received by 25% instead of Effect RES.
  return res;
}

export function getIncomingHealMultiplier(target: UnitState): number {
  let mult = 1.0;
  if (hasStatus(target, 'rite_sigil')) {
    mult *= 0.75; // Rite Sigil: -25% healing received
  }
  if (target.faction === 'rite' && target.strain === 1) {
    mult *= 0.8; // Beban Rite ("masa lalu menempel"): -20% healing received
  }
  return mult;
}

export function getIncomingShieldMultiplier(target: UnitState): number {
  return hasStatus(target, 'rite_sigil') ? 0.75 : 1.0; // Rite Sigil: -25% shield received
}

export function hasAnyEnemyWithRiteSigil(state: BattleState, team: TeamId): boolean {
  return state.units.some(
    (u) => u.alive && u.team !== team && hasStatus(u, 'rite_sigil'),
  );
}

export function computeCcChance(
  caster: UnitState,
  target: UnitState,
  spec: StatusApplicationSpec,
  bonusChance = 0,
): { chance: number; blockedByImmunity: boolean } {
  if (isHardCcStatus(spec.kind) && isHardCcBlocked(target)) {
    return { chance: 0, blockedByImmunity: true };
  }
  const base = spec.baseChance ?? 1;
  if (
    base >= 1 &&
    !isHardCcStatus(spec.kind) &&
    spec.kind !== 'slow' &&
    spec.kind !== 'hex_burn'
  ) {
    return { chance: 1, blockedByImmunity: false };
  }
  const raw =
    (base + bonusChance) * (1 + caster.effectHit) * (1 - getEffectiveEffectRes(target));
  const clamped = Math.min(0.95, Math.max(0.1, raw));
  return { chance: clamped, blockedByImmunity: false };
}

export function getEffectiveSkill(
  unit: UnitState,
  kind: Exclude<ActionKind, 'guard'>,
  team: TeamState,
): SkillDefinition {
  const def = getCombatantById(unit.characterId);
  const base = def.skills[kind];
  const mod = unit.upgradeModifier;

  const skill: SkillDefinition = {
    ...base,
    targetStatuses: base.targetStatuses ? base.targetStatuses.map((s) => ({ ...s })) : undefined,
    selfStatuses: base.selfStatuses ? base.selfStatuses.map((s) => ({ ...s })) : undefined,
    allyStatuses: base.allyStatuses ? base.allyStatuses.map((s) => ({ ...s })) : undefined,
  };

  if (kind === 'basic') {
    if (team.activeSurges.includes('focused_breaker')) {
      skill.shieldShred = true;
    }
  } else if (kind === 'skill') {
    if (mod.skillShieldShred) skill.shieldShred = true;
    if (mod.skillDefIgnoreBonus) skill.defIgnore = (skill.defIgnore ?? 0) + mod.skillDefIgnoreBonus;
    if (mod.skillAtkMultBonus) {
      skill.atkMultiplier = (skill.atkMultiplier ?? 0) + mod.skillAtkMultBonus;
      if (skill.adjacentAtkMultiplier) {
        skill.adjacentAtkMultiplier += mod.skillAtkMultBonus * 0.6;
      }
    }
    if (mod.skillAvPushbackBonus) {
      skill.avPushbackPct = (skill.avPushbackPct ?? 0) + mod.skillAvPushbackBonus;
    }
    if (mod.skillBonusEnergy) {
      skill.energyGain += mod.skillBonusEnergy;
    }
    if (mod.skillExtraCleanse && skill.cleanseCount !== 'all') {
      skill.cleanseCount = (skill.cleanseCount ?? 0) + mod.skillExtraCleanse;
    }
    if (mod.skillHealPctBonus) {
      skill.healCasterMaxHpPct = (skill.healCasterMaxHpPct ?? 0) + mod.skillHealPctBonus;
    }
    if (mod.skillShieldPctBonus) {
      skill.shieldCasterMaxHpPct = (skill.shieldCasterMaxHpPct ?? 0) + mod.skillShieldPctBonus;
    }
    if (mod.skillExtraStrip) {
      skill.stripBuffsCount = (skill.stripBuffsCount ?? 0) + mod.skillExtraStrip;
      skill.stripBuffsBaseChance = skill.stripBuffsBaseChance ?? 0.9;
    }
    if (mod.skillExtraHexStack && skill.targetStatuses) {
      for (const st of skill.targetStatuses) {
        if (st.kind === 'hex_burn') {
          st.stacks = (st.stacks ?? 1) + mod.skillExtraHexStack;
        }
      }
    }
  } else if (kind === 'ultimate') {
    if (mod.ultDefIgnoreBonus) skill.defIgnore = (skill.defIgnore ?? 0) + mod.ultDefIgnoreBonus;
    if (mod.ultAtkMultBonus) {
      skill.atkMultiplier = (skill.atkMultiplier ?? 0) + mod.ultAtkMultBonus;
      if (skill.adjacentAtkMultiplier) {
        skill.adjacentAtkMultiplier += mod.ultAtkMultBonus;
      }
    }
    if (mod.ultTeamSpGain) skill.teamSpGain = (skill.teamSpGain ?? 0) + mod.ultTeamSpGain;
    if (mod.ultTeamEnergyGain) {
      skill.teamEnergyGain = (skill.teamEnergyGain ?? 0) + mod.ultTeamEnergyGain;
    }
    if (mod.ultShieldPctBonus) {
      skill.shieldCasterMaxHpPct = (skill.shieldCasterMaxHpPct ?? 0) + mod.ultShieldPctBonus;
    }
    if (mod.ultHealPctBonus) {
      skill.healCasterMaxHpPct = (skill.healCasterMaxHpPct ?? 0) + mod.ultHealPctBonus;
    }
    if (mod.ultAvPushbackBonus) {
      if (skill.adjacentAvPushbackPct !== undefined) {
        skill.adjacentAvPushbackPct += mod.ultAvPushbackBonus;
      } else {
        skill.avPushbackPct = (skill.avPushbackPct ?? 0) + mod.ultAvPushbackBonus;
      }
    }
    if (mod.ultApplySealDuration) {
      skill.targetStatuses = [
        ...(skill.targetStatuses ?? []),
        { kind: 'seal', duration: mod.ultApplySealDuration, stacks: 1, baseChance: 0.9 },
      ];
    }
  }

  return skill;
}

export function getValidTargetIds(
  state: BattleState,
  actorId: string,
  actionKind: ActionKind,
): string[] {
  const actor = state.units.find((u) => u.unitId === actorId && u.alive);
  if (!actor) return [];
  if (actionKind === 'guard') return [actor.unitId];

  const skill = getEffectiveSkill(actor, actionKind, state.teams[actor.team]);
  const livingAllies = state.units.filter((u) => u.alive && u.team === actor.team);
  const livingEnemies = state.units.filter((u) => u.alive && u.team !== actor.team);

  switch (skill.scope) {
    case 'self':
      return [actor.unitId];
    case 'single_ally':
    case 'all_allies':
      return livingAllies.map((u) => u.unitId);
    case 'all_enemies':
      return livingEnemies.map((u) => u.unitId);
    case 'single_enemy':
    case 'blast_enemy': {
      if (actionKind !== 'ultimate') {
        const taunters = livingEnemies.filter((e) => hasStatus(e, 'taunt'));
        if (taunters.length > 0) {
          return taunters.map((u) => u.unitId);
        }
      }
      return livingEnemies.map((u) => u.unitId);
    }
  }
}

export function resolveTargetsForSkill(
  state: BattleState,
  actor: UnitState,
  skill: SkillDefinition,
  requestedTargetId?: string,
): { primary: UnitState[]; adjacent: UnitState[] } {
  const livingAllies = state.units
    .filter((u) => u.alive && u.team === actor.team)
    .sort((a, b) => a.slotIndex - b.slotIndex);
  const livingEnemies = state.units
    .filter((u) => u.alive && u.team !== actor.team)
    .sort((a, b) => a.slotIndex - b.slotIndex);

  switch (skill.scope) {
    case 'self':
      return { primary: [actor], adjacent: [] };
    case 'all_allies':
      return { primary: livingAllies, adjacent: [] };
    case 'all_enemies':
      return { primary: livingEnemies, adjacent: [] };
    case 'single_ally': {
      const picked =
        livingAllies.find((u) => u.unitId === requestedTargetId) ?? livingAllies[0];
      return { primary: picked ? [picked] : [], adjacent: [] };
    }
    case 'single_enemy':
    case 'blast_enemy': {
      const enforceTaunt = skill.kind !== 'ultimate';
      const taunters = enforceTaunt ? livingEnemies.filter((e) => hasStatus(e, 'taunt')) : [];
      const pool = taunters.length > 0 ? taunters : livingEnemies;
      const picked = pool.find((u) => u.unitId === requestedTargetId) ?? pool[0];
      if (!picked) return { primary: [], adjacent: [] };

      if (skill.scope === 'blast_enemy' || skill.adjacentAvPushbackPct) {
        const adjacent = livingEnemies.filter(
          (e) =>
            e.unitId !== picked.unitId && Math.abs(e.slotIndex - picked.slotIndex) === 1,
        );
        return { primary: [picked], adjacent };
      }
      return { primary: [picked], adjacent: [] };
    }
  }
}

export function detectCrossPhaseReaction(
  caster: UnitState,
  target: UnitState,
  casterTeam: TeamState,
  actionKind: ActionKind,
): ReactionKind | null {
  if (casterTeam.resonance !== 'cross_phase') return null;
  if (actionKind !== 'skill' && actionKind !== 'ultimate') return null;
  if (caster.team === target.team) return null;

  if (caster.faction === 'axiom' && hasStatus(target, 'rite_sigil')) {
    return 'crossphase_fracture';
  }
  if (caster.faction === 'rite' && getStatusStacks(target, 'vector_lock') > 0) {
    return 'crossphase_collapse';
  }
  return null;
}

export interface DamageEstimate {
  nonCrit: number;
  crit: number;
  critRate: number;
  domainRelation: DomainRelation;
  shieldDamage: number;
  willBreakShield: boolean;
}

export function computeDamageEstimate(params: {
  state?: BattleState;
  caster: UnitState;
  target: UnitState;
  casterTeam: TeamState;
  atkMult: number;
  defMult?: number;
  defIgnore?: number;
  bonusDmgPct?: number;
  bonusCritRate?: number;
  pushOutputMult?: number;
  ignoreSeamShell?: boolean;
  isAoe?: boolean;
  shieldShred?: boolean;
  shatterAllShields?: boolean;
}): DamageEstimate {
  const {
    state,
    caster,
    target,
    casterTeam,
    atkMult,
    defMult = 0,
    defIgnore = 0,
    bonusDmgPct = 0,
    bonusCritRate = 0,
    pushOutputMult = 1.0,
    ignoreSeamShell = false,
    isAoe = false,
    shieldShred = false,
    shatterAllShields = false,
  } = params;

  const vectorLockStacks = getStatusStacks(target, 'vector_lock');
  let totalBonusDmg = bonusDmgPct;
  let totalDefIgnore = defIgnore;

  // Signature Passives (offense)
  if (caster.passiveId === 'ballistic_solution' && vectorLockStacks > 0) {
    totalBonusDmg += Math.min(0.24, vectorLockStacks * 0.08);
  }
  if (
    caster.passiveId === 'tribunal_warrant' &&
    (target.energy >= 80 || hasStatus(target, 'channeling'))
  ) {
    totalBonusDmg += 0.2;
  }
  if (caster.passiveId === 'unseen_thread' && target.shield > 0) {
    totalDefIgnore += 0.15;
  }

  // Mono-Faction Resonance scaling riders
  if (casterTeam.resonance === 'axiom_overclock' && vectorLockStacks >= 3) {
    totalDefIgnore += 0.1;
  }
  if (
    casterTeam.resonance === 'crimson_litany' &&
    state &&
    hasAnyEnemyWithRiteSigil(state, caster.team)
  ) {
    totalBonusDmg += 0.12;
  }

  const effectiveAtk = getEffectiveAtk(caster);
  const rawDamage =
    (effectiveAtk * atkMult + caster.def * defMult) * (1 + totalBonusDmg) * pushOutputMult;

  const staggered = target.statuses.find((s) => s.kind === 'staggered');
  const staggerDefDrop = staggered?.value ?? 0;
  const effectiveDef = Math.max(
    0,
    target.def * (1 - totalDefIgnore - vectorLockStacks * 0.05 - staggerDefDrop),
  );
  const defMitigation = 1000 / (1000 + effectiveDef);

  const domainRelation = getDomainRelation(caster.domain, target.domain);
  const domainMult = getDomainMultiplier(domainRelation);
  const guardMult = hasStatus(target, 'guard') ? 0.65 : 1.0;

  // Cangkang Celah: serangan biasa hanya memberi 25% damage sampai dipecahkan oleh 1 Crossphase
  const seamShellMult = !ignoreSeamShell && hasStatus(target, 'seam_shell') ? 0.25 : 1.0;

  let aoeMult = isAoe && hasStatus(target, 'aoe_mitigation') ? 0.7 : 1.0;
  if (isAoe && state) {
    const hasShieldedNoel = state.units.some(
      (u) =>
        u.alive &&
        u.team === target.team &&
        u.unitId !== target.unitId &&
        u.passiveId === 'anchor_of_the_line' &&
        u.shield > 0,
    );
    if (hasShieldedNoel) {
      aoeMult *= 0.9;
    }
  }

  let relayMult = 1.0;
  if (target.passiveId === 'archon_meridian_core' && state) {
    const livingRelays = state.units.filter(
      (u) => u.alive && u.team === target.team && u.combatantKind === 'relay',
    ).length;
    relayMult = Math.max(0.25, 1 - livingRelays * 0.25);
  }

  let critRate = caster.critRate + bonusCritRate;
  if (
    casterTeam.activeSurges.includes('execution_theorem') &&
    target.hp < target.maxHp * 0.5
  ) {
    critRate += 0.25;
  }
  critRate = Math.min(1, Math.max(0, critRate));

  const nonCrit = Math.max(
    1,
    Math.round(
      rawDamage * defMitigation * domainMult * guardMult * aoeMult * relayMult * seamShellMult,
    ),
  );
  const crit = Math.max(1, Math.round(nonCrit * getEffectiveCritDmg(caster)));

  const effectiveShieldDamage = shatterAllShields
    ? target.shield
    : shieldShred
      ? Math.min(target.shield, nonCrit * 2)
      : Math.min(target.shield, nonCrit);
  const willBreakShield = target.shield > 0 && effectiveShieldDamage >= target.shield;

  return {
    nonCrit,
    crit,
    critRate,
    domainRelation,
    shieldDamage: effectiveShieldDamage,
    willBreakShield,
  };
}

export function applyStatusToUnit(
  state: BattleState,
  source: UnitState,
  target: UnitState,
  spec: StatusApplicationSpec,
  events: BattleEvent[],
  bonusChance = 0,
): boolean {
  if (!target.alive) return false;

  const { chance, blockedByImmunity } = computeCcChance(source, target, spec, bonusChance);
  if (blockedByImmunity) {
    events.push({
      type: 'STATUS_RESISTED',
      sourceId: source.unitId,
      targetId: target.unitId,
      kind: spec.kind,
      immune: true,
    });
    return false;
  }

  const roll = rollChance(state.rngState, chance);
  state.rngState = roll.nextState;
  if (!roll.hit) {
    events.push({
      type: 'STATUS_RESISTED',
      sourceId: source.unitId,
      targetId: target.unitId,
      kind: spec.kind,
      immune: false,
    });
    return false;
  }

  const oldSpd = getEffectiveSpd(target);
  const stacksToAdd = spec.stacks ?? 1;

  if (isHardCcStatus(spec.kind) && canBreakChannelWith(target, 'hard_cc')) {
    breakUnitChannel(state, target, source, 'hard_cc', events);
  }

  const existing = target.statuses.find((s) => s.kind === spec.kind);
  if (spec.kind === 'vector_lock') {
    if (existing) {
      existing.stacks = Math.min(3, existing.stacks + stacksToAdd);
      existing.remainingTurns = Math.max(existing.remainingTurns, spec.duration);
    } else {
      target.statuses.push({
        kind: 'vector_lock',
        remainingTurns: spec.duration,
        stacks: Math.min(3, stacksToAdd),
        sourceUnitId: source.unitId,
      });
    }
  } else if (spec.kind === 'hex_burn') {
    if (existing) {
      existing.stacks += stacksToAdd;
      existing.remainingTurns = Math.max(existing.remainingTurns, spec.duration);
      existing.sourceAtk = Math.max(existing.sourceAtk ?? 0, getEffectiveAtk(source));
    } else {
      target.statuses.push({
        kind: 'hex_burn',
        remainingTurns: spec.duration,
        stacks: stacksToAdd,
        sourceUnitId: source.unitId,
        sourceAtk: getEffectiveAtk(source),
      });
    }
  } else if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, spec.duration);
    existing.stacks = stacksToAdd;
    existing.value = spec.value ?? existing.value;
    existing.sourceUnitId = source.unitId;
  } else {
    target.statuses.push({
      kind: spec.kind,
      remainingTurns: spec.duration,
      stacks: stacksToAdd,
      sourceUnitId: source.unitId,
      value: spec.value,
    });
  }

  const newSpd = getEffectiveSpd(target);
  if (oldSpd !== newSpd) {
    recalculateAvOnSpeedChange(target, oldSpd, newSpd);
  }

  const finalStatus = target.statuses.find((s) => s.kind === spec.kind)!;
  events.push({
    type: 'STATUS_APPLIED',
    sourceId: source.unitId,
    targetId: target.unitId,
    kind: spec.kind,
    duration: finalStatus.remainingTurns,
    stacks: finalStatus.stacks,
  });

  return true;
}

export function grantCcImmunity(target: UnitState, events: BattleEvent[]): void {
  if (!target.alive) return;
  const existing = target.statuses.find((s) => s.kind === 'cc_immunity');
  if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, 1);
  } else {
    target.statuses.push({
      kind: 'cc_immunity',
      remainingTurns: 1,
      stacks: 1,
      sourceUnitId: target.unitId,
    });
  }
  events.push({
    type: 'STATUS_APPLIED',
    sourceId: target.unitId,
    targetId: target.unitId,
    kind: 'cc_immunity',
    duration: 1,
    stacks: 1,
  });
}

export function cleanseDebuffs(
  target: UnitState,
  count: number | 'all',
  events: BattleEvent[],
  caster?: UnitState,
): number {
  if (!target.alive) return 0;
  const oldSpd = getEffectiveSpd(target);
  let removed = 0;
  let removedHardCc = false;

  const sortedIndices = target.statuses
    .map((s, idx) => ({ s, idx }))
    .filter(({ s }) => isDebuffStatus(s.kind))
    .sort((a, b) => Number(isHardCcStatus(b.s.kind)) - Number(isHardCcStatus(a.s.kind)));

  const toRemove = new Set<number>();
  for (const entry of sortedIndices) {
    if (count !== 'all' && removed >= count) break;
    toRemove.add(entry.idx);
    removed += 1;
    if (isHardCcStatus(entry.s.kind)) {
      removedHardCc = true;
    }
    events.push({
      type: 'STATUS_REMOVED',
      targetId: target.unitId,
      kind: entry.s.kind,
      reason: 'cleanse',
    });
  }

  target.statuses = target.statuses.filter((_, idx) => !toRemove.has(idx));

  const newSpd = getEffectiveSpd(target);
  if (oldSpd !== newSpd) {
    recalculateAvOnSpeedChange(target, oldSpd, newSpd);
  }

  if (removedHardCc) {
    grantCcImmunity(target, events);
  }

  if (removed > 0 && caster && caster.alive && caster.passiveId === 'triage_telemetry') {
    events.push({
      type: 'PASSIVE_TRIGGERED',
      unitId: caster.unitId,
      passiveId: 'triage_telemetry',
      label: 'Triage Telemetry',
    });
    applyHealToUnit(caster, target, caster.maxHp * 0.08, events);
  }

  return removed;
}

export function stripBuffs(
  state: BattleState,
  source: UnitState,
  target: UnitState,
  count: number,
  baseChance: number,
  events: BattleEvent[],
): number {
  if (!target.alive || count <= 0) return 0;
  const oldSpd = getEffectiveSpd(target);
  let removed = 0;

  for (let i = 0; i < count; i += 1) {
    const buffIdx = target.statuses.findIndex(
      (s) => isBuffStatus(s.kind) && s.kind !== 'cc_immunity',
    );
    if (buffIdx < 0) {
      if (target.shield > 0) {
        const roll = rollChance(
          state.rngState,
          baseChance >= 1
            ? 1
            : Math.min(
                0.95,
                Math.max(
                  0.1,
                  baseChance * (1 + source.effectHit) * (1 - getEffectiveEffectRes(target)),
                ),
              ),
        );
        state.rngState = roll.nextState;
        if (roll.hit) {
          target.shield = 0;
          target.shieldTurns = 0;
          removed += 1;
          if (canBreakChannelWith(target, 'shield_break')) {
            breakUnitChannel(state, target, source, 'shield_break', events);
          }
        }
      }
      break;
    }

    const roll = rollChance(
      state.rngState,
      baseChance >= 1
        ? 1
        : Math.min(
            0.95,
            Math.max(
              0.1,
              baseChance * (1 + source.effectHit) * (1 - getEffectiveEffectRes(target)),
            ),
          ),
    );
    state.rngState = roll.nextState;
    if (roll.hit) {
      const [stripped] = target.statuses.splice(buffIdx, 1);
      removed += 1;
      events.push({
        type: 'STATUS_REMOVED',
        targetId: target.unitId,
        kind: stripped.kind,
        reason: 'strip',
      });
    }
  }

  const newSpd = getEffectiveSpd(target);
  if (oldSpd !== newSpd) {
    recalculateAvOnSpeedChange(target, oldSpd, newSpd);
  }

  return removed;
}

export function modifyEnergy(unit: UnitState, delta: number, events: BattleEvent[]): void {
  if (!unit.alive || delta === 0) return;
  const prev = unit.energy;
  unit.energy = Math.min(100, Math.max(0, unit.energy + delta));
  if (unit.energy !== prev) {
    events.push({
      type: 'ENERGY_CHANGED',
      unitId: unit.unitId,
      delta: unit.energy - prev,
      newEnergy: unit.energy,
    });
  }
}

export function modifyTeamSp(team: TeamState, delta: number, events: BattleEvent[]): void {
  if (delta === 0) return;
  const prev = team.sp;
  team.sp = Math.min(team.maxSp, Math.max(0, team.sp + delta));
  if (team.sp !== prev) {
    events.push({
      type: 'SP_CHANGED',
      team: team.id,
      delta: team.sp - prev,
      newSp: team.sp,
    });
  }
}

export function applyHealToUnit(
  source: UnitState,
  target: UnitState,
  amount: number,
  events: BattleEvent[],
): number {
  if (!target.alive || amount <= 0) return 0;
  const scaled = amount * getIncomingHealMultiplier(target);
  const rounded = Math.max(1, Math.round(scaled));
  const actual = Math.min(target.maxHp - target.hp, rounded);
  target.hp += actual;
  if (actual > 0) {
    events.push({
      type: 'HEAL_APPLIED',
      sourceId: source.unitId,
      targetId: target.unitId,
      amount: actual,
    });
  }
  return actual;
}

export function applyShieldToUnit(
  source: UnitState,
  target: UnitState,
  amount: number,
  duration: number,
  events: BattleEvent[],
  state?: BattleState,
): number {
  if (!target.alive || amount <= 0) return 0;
  let scaled = amount * getIncomingShieldMultiplier(target);
  if (
    state &&
    state.teams[source.team].resonance === 'crimson_litany' &&
    hasAnyEnemyWithRiteSigil(state, source.team)
  ) {
    scaled *= 1.12;
  }

  const rounded = Math.max(1, Math.round(scaled));
  target.shield = Math.max(target.shield, rounded);
  target.shieldTurns = Math.max(target.shieldTurns, duration);
  events.push({
    type: 'SHIELD_APPLIED',
    sourceId: source.unitId,
    targetId: target.unitId,
    amount: rounded,
  });
  return rounded;
}

export function triggerArchonPhase2IfNeeded(
  target: UnitState,
  events: BattleEvent[],
): void {
  if (
    !target.alive ||
    target.passiveId !== 'archon_meridian_core' ||
    target.bossPhase === 2 ||
    target.hp > target.maxHp * 0.5
  ) {
    return;
  }

  target.bossPhase = 2;
  target.domain = 'flux';
  cleanseDebuffs(target, 'all', events);

  events.push({
    type: 'BOSS_PHASE_SHIFT',
    unitId: target.unitId,
    newPhase: 2,
    newDomain: 'flux',
  });

  const def = getCombatantById(target.characterId);
  const p2Spec = def.phase2ChannelSkill?.channelSpec ?? def.skills.skill.channelSpec;
  if (p2Spec && !hasStatus(target, 'channeling')) {
    target.statuses.push({
      kind: 'channeling',
      remainingTurns: 1,
      stacks: 1,
      sourceUnitId: target.unitId,
      channelSkillName: p2Spec.payloadSkillName,
      channelBreakCondition: p2Spec.breakCondition,
      channelStaggerDefReduction: p2Spec.staggerDefReduction,
      channelStaggerDuration: p2Spec.staggerDuration,
      channelSourceSkill: def.phase2ChannelSkill ? 'phase2' : 'skill',
    });
    events.push({
      type: 'CHANNEL_STARTED',
      unitId: target.unitId,
      skillName: p2Spec.payloadSkillName,
      breakCondition: p2Spec.breakCondition,
    });
  }
}

export function applyDamageToUnit(params: {
  state: BattleState;
  source: UnitState;
  target: UnitState;
  amount: number;
  isCrit: boolean;
  isTrueDamage: boolean;
  domainRelation: DomainRelation;
  shieldShred?: boolean;
  shatterAllShields?: boolean;
  ignoreReflect?: boolean;
  events: BattleEvent[];
}): { hpDamage: number; shieldAbsorbed: number; killed: boolean; shieldBroken: boolean } {
  const {
    state,
    source,
    target,
    amount,
    isCrit,
    isTrueDamage,
    domainRelation,
    shieldShred = false,
    shatterAllShields = false,
    ignoreReflect = false,
    events,
  } = params;

  if (!target.alive || amount <= 0) {
    return { hpDamage: 0, shieldAbsorbed: 0, killed: false, shieldBroken: false };
  }

  let shieldAbsorbed = 0;
  let shieldBroken = false;
  let hpDamage = amount;
  const hadShieldBeforeHit = target.shield > 0;

  if (shatterAllShields && target.shield > 0) {
    shieldAbsorbed = target.shield;
    target.shield = 0;
    target.shieldTurns = 0;
    shieldBroken = true;
  } else if (!isTrueDamage && target.shield > 0) {
    const shredMult = shieldShred ? 2 : 1;
    const shieldNeededAttack = Math.ceil(target.shield / shredMult);
    if (hpDamage >= shieldNeededAttack) {
      shieldAbsorbed = target.shield;
      target.shield = 0;
      target.shieldTurns = 0;
      hpDamage -= shieldNeededAttack;
      shieldBroken = true;
    } else {
      const stripped = hpDamage * shredMult;
      shieldAbsorbed = stripped;
      target.shield = Math.max(0, target.shield - stripped);
      hpDamage = 0;
      if (target.shield === 0) {
        target.shieldTurns = 0;
        shieldBroken = true;
      }
    }
  }

  target.hp = Math.max(0, target.hp - hpDamage);

  events.push({
    type: 'DAMAGE_APPLIED',
    sourceId: source.unitId,
    targetId: target.unitId,
    amount: hpDamage,
    shieldAbsorbed,
    isCrit,
    isTrueDamage,
    domainRelation,
    shieldBroken,
  });

  if (shieldBroken) {
    if (source.team === 'teamA' && state.mode === 'vs_ai') {
      state.surgeMeter = Math.min(100, state.surgeMeter + 25);
    }
    if (target.alive && canBreakChannelWith(target, 'shield_break')) {
      breakUnitChannel(state, target, source, 'shield_break', events);
    }
    if (source.alive && source.passiveId === 'siege_momentum') {
      events.push({
        type: 'PASSIVE_TRIGGERED',
        unitId: source.unitId,
        passiveId: 'siege_momentum',
        label: 'Siege Momentum',
      });
      modifyEnergy(source, 15, events);
      const delta = applyAvAdvance(source, 15);
      if (delta > 0) {
        events.push({
          type: 'AV_SHIFTED',
          targetId: source.unitId,
          deltaAV: Math.round(delta),
          direction: 'advance',
        });
      }
    }
  }

  if (
    !isTrueDamage &&
    hadShieldBeforeHit &&
    hasStatus(target, 'ward_sigil_counter') &&
    source.team !== target.team &&
    source.alive
  ) {
    applyStatusToUnit(
      state,
      target,
      source,
      { kind: 'rite_sigil', duration: 2, stacks: 1, baseChance: 1 },
      events,
    );
  }

  if (
    !isTrueDamage &&
    !ignoreReflect &&
    source.team !== target.team &&
    source.alive &&
    hasStatus(target, 'reflect')
  ) {
    const reflectIdx = target.statuses.findIndex((s) => s.kind === 'reflect');
    const reflectStatus = target.statuses[reflectIdx];
    const reflectPct = reflectStatus?.value ?? 0.25;
    const reflectedAmount = Math.max(1, Math.round((hpDamage + shieldAbsorbed) * reflectPct));
    if (reflectIdx >= 0) {
      target.statuses.splice(reflectIdx, 1);
      events.push({
        type: 'STATUS_REMOVED',
        targetId: target.unitId,
        kind: 'reflect',
        reason: 'consumed',
      });
    }
    applyDamageToUnit({
      state,
      source: target,
      target: source,
      amount: reflectedAmount,
      isCrit: false,
      isTrueDamage: true,
      domainRelation: 'neutral',
      ignoreReflect: true,
      events,
    });
  }

  let killed = false;
  if (target.hp <= 0) {
    target.alive = false;
    target.shield = 0;
    target.shieldTurns = 0;
    target.statuses = [];
    killed = true;
    if (target.team === 'teamA') {
      state.allyKoCount += 1;
    }
    events.push({
      type: 'UNIT_DEFEATED',
      unitId: target.unitId,
      killerId: source.unitId,
    });

    if (source.alive && source.team !== target.team) {
      modifyEnergy(source, 15, events);
    }
    if (source.team === 'teamA' && state.mode === 'vs_ai') {
      state.surgeMeter = Math.min(100, state.surgeMeter + 35);
    }

    if (target.passiveId === 'relay_backlash') {
      events.push({
        type: 'PASSIVE_TRIGGERED',
        unitId: target.unitId,
        passiveId: 'relay_backlash',
        label: 'Tether Backlash',
      });
      modifyTeamSp(state.teams[getEnemyTeam(target.team)], 2, events);
      const archon = state.units.find(
        (u) => u.alive && u.team === target.team && u.passiveId === 'archon_meridian_core',
      );
      if (archon) {
        applyDamageToUnit({
          state,
          source,
          target: archon,
          amount: 500,
          isCrit: false,
          isTrueDamage: true,
          domainRelation: 'neutral',
          ignoreReflect: true,
          events,
        });
      }
    }
  } else {
    if (!isTrueDamage && source.team !== target.team) {
      modifyEnergy(target, 10, events);
    }
    triggerArchonPhase2IfNeeded(target, events);
  }

  return { hpDamage, shieldAbsorbed, killed, shieldBroken };
}

export function previewAction(
  state: BattleState,
  command: Extract<BattleCommand, { type: 'BASIC' | 'SKILL' | 'GUARD' | 'QUEUE_ULTIMATE' }>,
): ActionPreview {
  const actor = state.units.find((u) => u.unitId === command.actorId);
  const actionKind: ActionKind =
    command.type === 'BASIC'
      ? 'basic'
      : command.type === 'SKILL'
        ? 'skill'
        : command.type === 'GUARD'
          ? 'guard'
          : 'ultimate';
  const isPush = command.type === 'SKILL' && Boolean(command.push);

  if (!actor || !actor.alive) {
    return {
      valid: false,
      reason: 'Actor is not alive.',
      actorId: command.actorId,
      actionKind,
      spDelta: 0,
      energyGain: 0,
      targets: [],
      timelineGhosts: [],
    };
  }

  const team = state.teams[actor.team];

  if (actionKind === 'skill') {
    if (hasStatus(actor, 'backlash_lock')) {
      return {
        valid: false,
        reason: 'Locked by Backlash (Basic or Guard only).',
        actorId: actor.unitId,
        actionKind,
        push: isPush,
        spDelta: 0,
        energyGain: 0,
        targets: [],
        timelineGhosts: [],
      };
    }
    if (hasStatus(actor, 'seal')) {
      return {
        valid: false,
        reason: 'Unit is Sealed.',
        actorId: actor.unitId,
        actionKind,
        push: isPush,
        spDelta: -1,
        energyGain: 30,
        targets: [],
        timelineGhosts: [],
      };
    }
    if (!isPush && team.sp < 1) {
      return {
        valid: false,
        reason: 'Insufficient Team SP (enable Push to cast at 0 SP).',
        actorId: actor.unitId,
        actionKind,
        push: false,
        spDelta: -1,
        energyGain: 30,
        targets: [],
        timelineGhosts: [],
      };
    }
  }

  if (actionKind === 'ultimate' && !isUnitReadyForUltimate(actor)) {
    return {
      valid: false,
      reason: hasStatus(actor, 'backlash_lock')
        ? 'Ultimate locked by Backlash.'
        : hasStatus(actor, 'seal') || hasStatus(actor, 'stun')
          ? 'Ultimate blocked by Crowd Control.'
          : 'Ultimate Energy not full.',
      actorId: actor.unitId,
      actionKind,
      spDelta: 0,
      energyGain: 0,
      targets: [],
      timelineGhosts: [],
    };
  }

  const pushBoosted = isPush && team.sp >= 1;
  const pushOutputMult = pushBoosted ? 1.25 : 1.0;
  const pushHpCost = isPush ? computePushHpCost(actor) : 0;
  const willTriggerBacklash = isPush && actor.strain === 1;

  const simUnits = state.units
    .filter((u) => u.alive)
    .map((u) => ({
      ...u,
      statuses: u.statuses.map((s) => ({ ...s })),
    }));
  const beforeOrder = getOrderedLivingUnits(simUnits, state.initiativeSide);
  const beforeRankMap = new Map(
    beforeOrder.map((u, idx) => [u.unitId, { rank: idx, av: u.currentAV }]),
  );

  const simActor = simUnits.find((u) => u.unitId === actor.unitId);
  if (actionKind !== 'ultimate' && simActor) {
    if (actionKind === 'guard') {
      simActor.strain = 0;
    } else if (isPush) {
      simActor.strain = 1;
    }
    simActor.currentAV = getResetAV(simActor);
    if (willTriggerBacklash && simActor.faction === 'axiom') {
      applyAvPushback(simActor, 40);
    }
  }

  if (actionKind === 'guard') {
    const afterOrder = getOrderedLivingUnits(simUnits, state.initiativeSide);
    const timelineGhosts: TimelineGhostEntry[] = [];
    afterOrder.forEach((u, newRank) => {
      const before = beforeRankMap.get(u.unitId);
      if (before && (before.rank !== newRank || Math.abs(before.av - u.currentAV) > 0.5)) {
        timelineGhosts.push({
          unitId: u.unitId,
          oldRank: before.rank,
          newRank,
          oldAV: Math.round(before.av),
          newAV: Math.round(u.currentAV),
        });
      }
    });

    return {
      valid: true,
      actorId: actor.unitId,
      actionKind,
      willClearStrain: actor.strain === 1,
      spDelta: 1,
      energyGain: 15,
      targets: [
        {
          targetId: actor.unitId,
          estimatedDamage: 0,
          estimatedCritDamage: 0,
          critRate: 0,
          shieldDamage: 0,
          willBreakShield: false,
          willBreakChannel: false,
          willBreakSeamShell: false,
          estimatedStaggerDamage: 0,
          willTriggerStagger: false,
          estimatedHeal: 0,
          estimatedShieldGrant: 0,
          domainRelation: 'neutral',
          triggersReaction: null,
          ccChances: [],
          avShiftPct: 0,
        },
      ],
      timelineGhosts,
    };
  }

  const skill = getEffectiveSkill(actor, actionKind, team);
  const { primary, adjacent } = resolveTargetsForSkill(state, actor, skill, command.targetId);
  const isAoe =
    skill.scope === 'all_enemies' || (skill.scope === 'blast_enemy' && adjacent.length > 0);
  const bonusChance =
    actionKind === 'skill' ? (actor.upgradeModifier.skillEffectChanceBonus ?? 0) : 0;

  const targets: TargetActionPreview[] = [];

  const processTargetPreview = (target: UnitState, isPrimary: boolean) => {
    const atkMult = isPrimary
      ? (skill.atkMultiplier ?? 0)
      : (skill.adjacentAtkMultiplier ?? 0);
    const isEnemy = target.team !== actor.team;
    const reaction = isEnemy
      ? detectCrossPhaseReaction(actor, target, team, actionKind)
      : null;

    const willConsumeMark: TargetActionPreview['willConsumeMark'] =
      reaction === 'crossphase_fracture'
        ? { kind: 'rite_sigil', stacksConsumed: 1 }
        : reaction === 'crossphase_collapse'
          ? { kind: 'vector_lock', stacksConsumed: 1 }
          : undefined;
    const willBreakSeamShell = isEnemy && reaction !== null && hasStatus(target, 'seam_shell');

    let bonusDmgPct = 0;
    if (
      skill.bonusDmgIfMarked &&
      (hasStatus(target, 'rite_sigil') || getStatusStacks(target, 'vector_lock') > 0)
    ) {
      bonusDmgPct += skill.bonusDmgIfMarked;
    }
    if (reaction === 'crossphase_collapse') {
      const surgeMult = team.activeSurges.includes('crossphase_resonance') ? 1.35 : 1;
      bonusDmgPct += 0.25 * surgeMult;
    }

    const bonusCritRate =
      skill.bonusCritIfDebuffed && hasAnyDebuff(target) ? skill.bonusCritIfDebuffed : 0;

    let estimatedDamage = 0;
    let estimatedCritDamage = 0;
    let critRate = 0;
    let shieldDamage = 0;
    let willBreakShield = false;
    let domainRelation: DomainRelation = 'neutral';
    let estimatedStaggerDamage = 0;
    let willTriggerStagger = false;

    if (isEnemy && (atkMult > 0 || (skill.defMultiplier ?? 0) > 0)) {
      const est = computeDamageEstimate({
        state,
        caster: actor,
        target,
        casterTeam: team,
        atkMult,
        defMult: isPrimary ? skill.defMultiplier : 0,
        defIgnore: skill.defIgnore,
        bonusDmgPct,
        bonusCritRate,
        pushOutputMult,
        ignoreSeamShell: willBreakSeamShell,
        isAoe,
        shieldShred: skill.shieldShred,
        shatterAllShields: skill.shatterAllShields,
      });
      estimatedDamage = est.nonCrit;
      estimatedCritDamage = est.crit;
      critRate = est.critRate;
      shieldDamage = est.shieldDamage;
      willBreakShield = est.willBreakShield;
      domainRelation = est.domainRelation;

      estimatedStaggerDamage = getStaggerDamageAmount(actionKind, domainRelation, reaction);
      if (target.staggerMax > 0 && target.stagger > 0) {
        const blockedByColossus =
          target.passiveId === 'colossus_shield_gate' &&
          target.shield > 0 &&
          !willBreakShield &&
          hasStatus(target, 'channeling');
        willTriggerStagger = !blockedByColossus && estimatedStaggerDamage >= target.stagger;
      }

      if (reaction === 'crossphase_fracture') {
        const surgeMult = team.activeSurges.includes('crossphase_resonance') ? 1.35 : 1;
        const fracDmg = Math.round(
          Math.min(target.maxHp * 0.12, getEffectiveAtk(actor) * 1.4) * surgeMult,
        );
        estimatedDamage += fracDmg;
        estimatedCritDamage += fracDmg;
      }

      if (skill.detonateHexBurn && isPrimary) {
        const burn = target.statuses.find((s) => s.kind === 'hex_burn');
        if (burn) {
          const detDmg = Math.round(
            (burn.sourceAtk ?? getEffectiveAtk(actor)) * 0.45 * burn.stacks * burn.remainingTurns,
          );
          estimatedDamage += detDmg;
          estimatedCritDamage += detDmg;
        }
      }
    }

    const crimsonShieldMult =
      team.resonance === 'crimson_litany' && hasAnyEnemyWithRiteSigil(state, actor.team)
        ? 1.12
        : 1;
    const estimatedHeal =
      !isEnemy && skill.healCasterMaxHpPct
        ? Math.round(
            actor.maxHp *
              skill.healCasterMaxHpPct *
              pushOutputMult *
              getIncomingHealMultiplier(target),
          )
        : 0;
    const estimatedShieldGrant =
      !isEnemy && skill.shieldCasterMaxHpPct
        ? Math.round(
            actor.maxHp *
              skill.shieldCasterMaxHpPct *
              pushOutputMult *
              crimsonShieldMult *
              getIncomingShieldMultiplier(target),
          )
        : 0;

    const ccChances: TargetActionPreview['ccChances'] = [];
    let hardCcCanLand = false;
    if (isPrimary && isEnemy && skill.targetStatuses) {
      for (const spec of skill.targetStatuses) {
        if (isHardCcStatus(spec.kind) || spec.kind === 'slow' || spec.kind === 'hex_burn') {
          const res = computeCcChance(actor, target, spec, bonusChance);
          ccChances.push({
            kind: spec.kind,
            chance: res.chance,
            blockedByImmunity: res.blockedByImmunity,
          });
          if (isHardCcStatus(spec.kind) && !res.blockedByImmunity && res.chance > 0) {
            hardCcCanLand = true;
          }
        }
      }
    }

    const willBreakChannel =
      isEnemy &&
      hasStatus(target, 'channeling') &&
      ((hardCcCanLand && canBreakChannelWith(target, 'hard_cc')) ||
        (willBreakShield && canBreakChannelWith(target, 'shield_break')) ||
        (reaction !== null && canBreakChannelWith(target, 'cross_phase')) ||
        (willTriggerStagger && canBreakChannelWith(target, 'stagger')));

    let avShiftPct = 0;
    const simTarget = simUnits.find((u) => u.unitId === target.unitId);
    if (isEnemy) {
      const push =
        (isPrimary
          ? (skill.avPushbackPct ?? 0) + (reaction === 'crossphase_fracture' ? 15 : 0)
          : (skill.adjacentAvPushbackPct ?? 0)) + (willTriggerStagger ? 25 : 0);
      if (push > 0 && simTarget) {
        avShiftPct = -push;
        applyAvPushback(simTarget, push);
      }
    } else if (skill.avAdvancePct && simTarget) {
      avShiftPct = skill.avAdvancePct;
      applyAvAdvance(simTarget, skill.avAdvancePct);
    }

    targets.push({
      targetId: target.unitId,
      estimatedDamage,
      estimatedCritDamage,
      critRate,
      shieldDamage,
      willBreakShield,
      willBreakChannel,
      willBreakSeamShell,
      estimatedStaggerDamage,
      willTriggerStagger,
      estimatedHeal,
      estimatedShieldGrant,
      domainRelation,
      triggersReaction: reaction,
      willConsumeMark,
      ccChances,
      avShiftPct,
    });
  };

  for (const t of primary) processTargetPreview(t, true);
  for (const t of adjacent) processTargetPreview(t, false);

  if (actionKind === 'skill' && actor.upgradeModifier.skillSelfAvAdvancePct && simActor) {
    applyAvAdvance(simActor, actor.upgradeModifier.skillSelfAvAdvancePct);
  }

  const afterOrder = getOrderedLivingUnits(simUnits, state.initiativeSide);
  const timelineGhosts: TimelineGhostEntry[] = [];
  afterOrder.forEach((u, newRank) => {
    const before = beforeRankMap.get(u.unitId);
    if (before && (before.rank !== newRank || Math.abs(before.av - u.currentAV) > 0.5)) {
      timelineGhosts.push({
        unitId: u.unitId,
        oldRank: before.rank,
        newRank,
        oldAV: Math.round(before.av),
        newAV: Math.round(u.currentAV),
      });
    }
  });

  const spDelta =
    isPush && team.sp === 0 ? 0 : skill.spDelta + (skill.teamSpGain ?? 0);

  return {
    valid: true,
    actorId: actor.unitId,
    actionKind,
    push: isPush,
    pushHpCost,
    willTriggerBacklash,
    spDelta,
    energyGain: skill.energyGain,
    targets,
    timelineGhosts,
  };
}
