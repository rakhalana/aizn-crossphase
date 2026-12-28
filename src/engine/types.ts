export type Faction = 'axiom' | 'rite';
export type Domain = 'kinetic' | 'flux' | 'arcane';
export type Role = 'striker' | 'breaker' | 'disruptor' | 'warden' | 'tactician';
export type TeamId = 'teamA' | 'teamB';
export type BattleMode = 'vs_ai' | 'local_draft';
export type CombatantKind = 'playable' | 'regular_enemy' | 'elite' | 'boss' | 'relay';
export type ReactionKind = 'crossphase_fracture' | 'crossphase_collapse';

export type ActionKind = 'basic' | 'skill' | 'guard' | 'ultimate';

export type TargetScope =
  | 'single_enemy'
  | 'blast_enemy'
  | 'all_enemies'
  | 'single_ally'
  | 'all_allies'
  | 'self';

export type StatusKind =
  | 'vector_lock'
  | 'rite_sigil'
  | 'stun'
  | 'seal'
  | 'slow'
  | 'haste'
  | 'atk_up'
  | 'crit_dmg_up'
  | 'eff_res_up'
  | 'aoe_mitigation'
  | 'reflect'
  | 'ward_sigil_counter'
  | 'hex_burn'
  | 'taunt'
  | 'guard'
  | 'cc_immunity'
  | 'channeling'
  | 'staggered'
  | 'backlash_lock'
  | 'seam_shell';

export type ChannelBreakCondition =
  | 'hard_cc'
  | 'shield_break'
  | 'cross_phase'
  | 'cross_phase_or_hard_cc';

export type PassiveId =
  | 'ballistic_solution'
  | 'slipstream_entry'
  | 'triage_telemetry'
  | 'siege_momentum'
  | 'anchor_of_the_line'
  | 'consecrated_salt'
  | 'fluid_inscription'
  | 'kindled_ash'
  | 'tribunal_warrant'
  | 'unseen_thread'
  | 'colossus_shield_gate'
  | 'archon_meridian_core'
  | 'relay_backlash';

export type TeamResonanceKind = 'cross_phase' | 'axiom_overclock' | 'crimson_litany';

export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  critRate: number;
  critDmg: number;
  effectHit: number;
  effectRes: number;
}

export interface StatusApplicationSpec {
  kind: StatusKind;
  duration: number;
  stacks?: number;
  baseChance?: number; // 1.0 = guaranteed (buffs & faction marks default to 1.0)
  value?: number; // optional magnitude (e.g. reflect %, mitigation %, stagger DEF drop)
}

export interface ChannelSpec {
  payloadSkillName: string;
  breakCondition: ChannelBreakCondition;
  staggerDefReduction: number; // e.g. 0.20, 0.25, 0.30
  staggerDuration: number; // 1 or 2 turns
  channelShieldAmount?: number; // flat barrier applied on channel start (e.g. 850)
  channelShieldDuration?: number;
  payload: Omit<SkillDefinition, 'id' | 'kind' | 'spDelta' | 'energyGain' | 'channelSpec'>;
}

export interface SkillDefinition {
  id: string;
  name: string;
  kind: Exclude<ActionKind, 'guard'>;
  scope: TargetScope;
  spDelta: number; // +1 for basic, -1 for skill, 0 for ultimate
  energyGain: number; // 20 basic, 30 skill, 0 ultimate (consumes 100)
  description: string;

  // Damage parameters
  atkMultiplier?: number;
  adjacentAtkMultiplier?: number;
  defMultiplier?: number;
  defIgnore?: number;
  shieldShred?: boolean;
  shatterAllShields?: boolean;
  ignoreReflect?: boolean;
  bonusCritIfDebuffed?: number;
  bonusDmgIfMarked?: number;
  refundEnergyOnKo?: number;
  detonateHexBurn?: boolean;

  // Support / Utility parameters
  healCasterMaxHpPct?: number;
  healLowestAllyMaxHpPct?: number;
  shieldCasterMaxHpPct?: number;
  shieldLowestAllyMaxHpPct?: number;
  shieldAdjacentAlliesMaxHpPct?: number;
  shieldDuration?: number;
  cleanseCount?: number | 'all';
  teamSpGain?: number;
  teamEnergyGain?: number;
  brandRandomEnemyStatus?: StatusApplicationSpec;

  // Timeline / Control parameters
  avAdvancePct?: number;
  avPushbackPct?: number;
  adjacentAvPushbackPct?: number;
  stripBuffsCount?: number;
  stripBuffsBaseChance?: number;

  // Telegraphed channeling boss/elite move
  channelSpec?: ChannelSpec;

  // Status effects
  targetStatuses?: StatusApplicationSpec[];
  selfStatuses?: StatusApplicationSpec[];
  allyStatuses?: StatusApplicationSpec[];
}

export interface CombatantDefinition {
  id: string;
  name: string;
  title: string;
  combatantKind: CombatantKind;
  faction: Faction;
  domain: Domain;
  role: Role;
  identity: string;
  strongAgainst: string[];
  weakAgainst: string[];
  accentColor: string;
  passiveId?: PassiveId;
  passiveName?: string;
  passiveDescription?: string;
  scriptedChannelFirstTurn?: number;
  scriptedChannelEveryNTurns?: number;
  phase2ChannelSkill?: SkillDefinition;
  stats: BaseStats;
  skills: {
    basic: SkillDefinition;
    skill: SkillDefinition;
    ultimate: SkillDefinition;
  };
}

export interface CharacterDefinition extends CombatantDefinition {
  combatantKind: 'playable';
  starterUnlocked: boolean;
  unlockStage?: number;
}

export interface EnemyDefinition extends CombatantDefinition {
  combatantKind: Exclude<CombatantKind, 'playable'>;
}

export type StatTuningChoice = 'spd' | 'atk' | 'eff_res';
export type SkillBranchChoice = 'A' | 'B';

export interface CharacterUpgradeModifier {
  skillShieldShred?: boolean;
  skillDefIgnoreBonus?: number;
  skillAtkMultBonus?: number;
  skillSelfAvAdvancePct?: number;
  skillAvPushbackBonus?: number;
  skillBonusEnergy?: number;
  skillExtraCleanse?: number;
  skillHealPctBonus?: number;
  skillShieldPctBonus?: number;
  skillEffectChanceBonus?: number;
  skillExtraHexStack?: number;
  skillExtraStrip?: number;
  ultDefIgnoreBonus?: number;
  ultAtkMultBonus?: number;
  ultTeamSpGain?: number;
  ultTeamEnergyGain?: number;
  ultEnergyRefund?: number;
  ultApplySealDuration?: number;
  ultShieldPctBonus?: number;
  ultHealPctBonus?: number;
  ultAvPushbackBonus?: number;
  ultBonusTriggerCrossPhase?: boolean;
}

export interface CharacterUpgradeBranch {
  choice: SkillBranchChoice;
  label: string;
  description: string;
  modifier: CharacterUpgradeModifier;
}

export interface CharacterUpgradeTree {
  characterId: string;
  skillBranches: [CharacterUpgradeBranch, CharacterUpgradeBranch];
  ultOverdrive: {
    label: string;
    description: string;
    modifier: CharacterUpgradeModifier;
  };
}

export interface CharacterPreBattleAllocation {
  characterId: string;
  skillBranch?: SkillBranchChoice;
  statTuning?: StatTuningChoice;
  ultOverdrive?: boolean;
}

export type SurgeCardId =
  | 'crossphase_resonance'
  | 'emergency_conduit'
  | 'overclock_matrix'
  | 'aegis_protocol'
  | 'focused_breaker'
  | 'execution_theorem';

export interface SurgeCardDefinition {
  id: SurgeCardId;
  name: string;
  description: string;
  tag: string;
}

export interface TurnReinforcementSpec {
  onTurn: number;
  enemyIds: string[];
  withSeamShell?: boolean;
  triggered?: boolean;
}

export interface StageWaveConfig {
  enemyCount: number;
  enemies: string[];
  enemyPool?: string[];
  statScale: number;
  isBossWave?: boolean;
  seamShellSlots?: number[];
}

export interface StageDefinition {
  stageNumber: number;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  allocationPoints: number;
  surgeMode: 'disabled' | 'single_wave_meter' | 'wave_intermission';
  surgeThreshold?: number;
  fixedSquadIds?: string[];
  requireMixedFactions?: boolean;
  surviveTurns?: number;
  turnReinforcements?: TurnReinforcementSpec[];
  waves: StageWaveConfig[];
  firstClearUnlockIds?: string[];
  firstClearUnlockId?: string;
  firstClearShards: number;
  repeatClearShards: number;
  star2Target?: { kind: 'reactions' | 'seam_shell' | 'channel_break' | 'survive'; target: number };
  star3MaxTurns?: number;
}

export interface ActiveStatus {
  kind: StatusKind;
  remainingTurns: number;
  stacks: number;
  sourceUnitId: string;
  sourceAtk?: number;
  value?: number;
  channelSkillName?: string;
  channelBreakCondition?: ChannelBreakCondition;
  channelStaggerDefReduction?: number;
  channelStaggerDuration?: number;
  channelSourceSkill?: 'skill' | 'ultimate' | 'phase2';
}

export interface PlannedIntent {
  actionKind: Exclude<ActionKind, 'ultimate'>;
  skillName: string;
  targetId?: string;
}

export interface UnitState {
  unitId: string; // e.g. 'teamA_0_kaelen'
  characterId: string; // references either playable CharacterDefinition or EnemyDefinition
  combatantKind: CombatantKind;
  name: string;
  team: TeamId;
  slotIndex: number; // 0..3
  faction: Faction;
  domain: Domain;
  role: Role;
  passiveId?: PassiveId;
  bossPhase?: 1 | 2;
  turnCounter: number;
  passiveTriggeredThisTurn?: boolean;

  maxHp: number;
  hp: number;
  shield: number;
  shieldTurns: number;
  atk: number;
  def: number;
  spd: number;
  critRate: number;
  critDmg: number;
  effectHit: number;
  effectRes: number;

  energy: number; // 0..100
  currentAV: number;
  alive: boolean;
  strain: 0 | 1; // Beban: 0 or 1, cleared only by Guard
  stagger: number;
  staggerMax: number;
  plannedIntent?: PlannedIntent;
  statuses: ActiveStatus[];
  upgradeModifier: CharacterUpgradeModifier;
}

export interface TeamState {
  id: TeamId;
  sp: number;
  maxSp: number;
  resonance: TeamResonanceKind;
  activeSurges: SurgeCardId[];
}

export interface QueuedUltimate {
  unitId: string;
  targetId?: string;
}

export interface BattleSetup {
  mode: BattleMode;
  seed: number;
  stageNumber?: number;
  teamACharacterIds: string[];
  teamBCharacterIds: string[];
  teamBWaveCharacterIds?: string[][];
  teamBStatScale?: number;
  teamAAllocations?: Record<string, CharacterPreBattleAllocation>;
  teamAHeroLevels?: Record<string, number>;
  surviveTurns?: number;
  turnReinforcements?: TurnReinforcementSpec[];
  enemyInitialSeamShellSlots?: Record<number, number[]>;
}

export interface BattleState {
  mode: BattleMode;
  seed: number;
  rngState: number;
  stageNumber?: number;
  waveIndex: number;
  totalWaves: number;
  pendingWaves: string[][];
  enemyStatScale: number;

  turnCount: number;
  playerTurnsElapsed: number;
  surviveTurns?: number;
  turnReinforcements: TurnReinforcementSpec[];
  enemyInitialSeamShellSlots?: Record<number, number[]>;
  reactionsTriggered: number;
  seamShellsBroken: number;
  channelsBroken: number;
  allyKoCount: number;

  initiativeSide: TeamId;
  teams: Record<TeamId, TeamState>;
  units: UnitState[];

  activeUnitId: string | null;
  phase:
    | 'awaiting_action'
    | 'awaiting_interrupt_window'
    | 'awaiting_surge_pick'
    | 'finished';
  winner: TeamId | null;

  interruptQueue: QueuedUltimate[];
  interruptWindowTeam: TeamId | null;
  surgeMeter: number;
  surgeTriggered: boolean;
  offeredSurges: SurgeCardId[];
}

export type BattleCommand =
  | {
      type: 'BASIC' | 'SKILL' | 'GUARD';
      actorId: string;
      targetId?: string;
      push?: boolean;
    }
  | {
      type: 'QUEUE_ULTIMATE';
      actorId: string;
      targetId?: string;
    }
  | {
      type: 'PASS_INTERRUPT';
      team: TeamId;
    }
  | {
      type: 'PICK_SURGE';
      team: TeamId;
      surgeId: SurgeCardId;
    };

export type DomainRelation = 'advantage' | 'neutral' | 'disadvantage';

export interface TimelineGhostEntry {
  unitId: string;
  oldRank: number;
  newRank: number;
  oldAV: number;
  newAV: number;
}

export interface TargetActionPreview {
  targetId: string;
  estimatedDamage: number;
  estimatedCritDamage: number;
  critRate: number;
  shieldDamage: number;
  willBreakShield: boolean;
  willBreakChannel: boolean;
  willBreakSeamShell: boolean;
  estimatedStaggerDamage: number;
  willTriggerStagger: boolean;
  estimatedHeal: number;
  estimatedShieldGrant: number;
  domainRelation: DomainRelation;
  triggersReaction: ReactionKind | null;
  willConsumeMark?: { kind: 'vector_lock' | 'rite_sigil'; stacksConsumed: number };
  ccChances: Array<{ kind: StatusKind; chance: number; blockedByImmunity: boolean }>;
  avShiftPct: number;
}

export interface ActionPreview {
  valid: boolean;
  reason?: string;
  actorId: string;
  actionKind: ActionKind;
  push?: boolean;
  pushHpCost?: number;
  willTriggerBacklash?: boolean;
  willClearStrain?: boolean;
  spDelta: number;
  energyGain: number;
  targets: TargetActionPreview[];
  timelineGhosts: TimelineGhostEntry[];
}

export type BattleEvent =
  | { type: 'BATTLE_STARTED'; waveIndex: number; totalWaves: number }
  | { type: 'TURN_STARTED'; unitId: string; turnCount: number }
  | { type: 'TURN_SKIPPED_STUN'; unitId: string }
  | {
      type: 'ACTION_EXECUTED';
      actorId: string;
      actionKind: ActionKind;
      skillName: string;
      targetIds: string[];
      pushed?: boolean;
    }
  | {
      type: 'PUSH_ACTIVATED';
      unitId: string;
      hpCost: number;
      boosted: boolean;
      backlash: 'axiom_delay' | 'rite_lock' | null;
    }
  | { type: 'STRAIN_CLEARED'; unitId: string }
  | {
      type: 'ULTIMATE_INTERRUPTED';
      actorId: string;
      skillName: string;
      targetIds: string[];
    }
  | {
      type: 'CHANNEL_STARTED';
      unitId: string;
      skillName: string;
      breakCondition: ChannelBreakCondition;
    }
  | {
      type: 'CHANNEL_BROKEN';
      unitId: string;
      breakerId: string;
      breakType: 'hard_cc' | 'shield_break' | 'cross_phase' | 'stagger';
      staggerDefReduction: number;
    }
  | { type: 'CHANNEL_RELEASED'; unitId: string; skillName: string }
  | { type: 'BOSS_PHASE_SHIFT'; unitId: string; newPhase: 2; newDomain: Domain }
  | { type: 'PASSIVE_TRIGGERED'; unitId: string; passiveId: PassiveId; label: string }
  | {
      type: 'DAMAGE_APPLIED';
      sourceId: string;
      targetId: string;
      amount: number;
      shieldAbsorbed: number;
      isCrit: boolean;
      isTrueDamage: boolean;
      domainRelation: DomainRelation;
      shieldBroken: boolean;
    }
  | { type: 'SEAM_SHELL_BROKEN'; targetId: string; breakerId: string }
  | { type: 'STAGGER_DAMAGE'; targetId: string; amount: number; remaining: number }
  | { type: 'STAGGERED'; targetId: string; breakerId: string }
  | { type: 'REINFORCEMENT_SPAWNED'; unitIds: string[] }
  | { type: 'HEAL_APPLIED'; sourceId: string; targetId: string; amount: number }
  | { type: 'SHIELD_APPLIED'; sourceId: string; targetId: string; amount: number }
  | {
      type: 'STATUS_APPLIED';
      sourceId: string;
      targetId: string;
      kind: StatusKind;
      duration: number;
      stacks: number;
    }
  | {
      type: 'STATUS_RESISTED';
      sourceId: string;
      targetId: string;
      kind: StatusKind;
      immune: boolean;
    }
  | {
      type: 'STATUS_REMOVED';
      targetId: string;
      kind: StatusKind;
      reason: 'cleanse' | 'strip' | 'expired' | 'consumed';
    }
  | {
      type: 'REACTION_TRIGGERED';
      reaction: ReactionKind;
      sourceId: string;
      targetId: string;
      bonusDamage: number;
    }
  | { type: 'AV_SHIFTED'; targetId: string; deltaAV: number; direction: 'advance' | 'pushback' }
  | { type: 'ENERGY_CHANGED'; unitId: string; delta: number; newEnergy: number }
  | { type: 'SP_CHANGED'; team: TeamId; delta: number; newSp: number }
  | { type: 'UNIT_DEFEATED'; unitId: string; killerId?: string }
  | { type: 'WAVE_STARTED'; waveIndex: number; totalWaves: number }
  | { type: 'SURGE_OFFERED'; surgeIds: SurgeCardId[] }
  | { type: 'SURGE_APPLIED'; team: TeamId; surgeId: SurgeCardId }
  | { type: 'INTERRUPT_WINDOW_OPENED'; team: TeamId; readyUnitIds: string[] }
  | { type: 'BATTLE_FINISHED'; winner: TeamId };

export interface CommandResult {
  nextState: BattleState;
  events: BattleEvent[];
}
