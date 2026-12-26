import { CHARACTERS_BY_ID } from './characters';
import type {
  CharacterPreBattleAllocation,
  CharacterUpgradeModifier,
  CharacterUpgradeTree,
  Role,
  StatTuningChoice,
  SurgeCardDefinition,
} from '../engine/types';

export const STAT_TUNING_OPTIONS: Record<
  StatTuningChoice,
  { label: string; description: string }
> = {
  spd: { label: 'Velocity Calibration', description: '+14 SPD for this battle.' },
  atk: { label: 'Output Overdrive', description: '+20% ATK for this battle.' },
  eff_res: { label: 'Phase Firewall', description: '+30% Effect RES for this battle.' },
};

export const CHARACTER_UPGRADE_TREES: Record<string, CharacterUpgradeTree> = {
  kaelen: {
    characterId: 'kaelen',
    skillBranches: [
      {
        choice: 'A',
        label: 'Sabot Core',
        description: 'Rail Trajectory gains Shield Shred (2x vs Shields) and +15% DEF Ignore.',
        modifier: { skillShieldShred: true, skillDefIgnoreBonus: 0.15 },
      },
      {
        choice: 'B',
        label: 'Recoil Boost',
        description: 'Rail Trajectory advances Kaelen AV by 15% and grants +10 bonus Energy.',
        modifier: { skillSelfAvAdvancePct: 15, skillBonusEnergy: 10 },
      },
    ],
    ultOverdrive: {
      label: 'Hypervelocity Rail',
      description: 'Zero-Point Railgun ignores 30% DEF and restores +1 Team SP.',
      modifier: { ultDefIgnoreBonus: 0.3, ultTeamSpGain: 1 },
    },
  },
  sera: {
    characterId: 'sera',
    skillBranches: [
      {
        choice: 'A',
        label: 'Deep Drag',
        description: 'Inertia Spike adds +12% extra AV Pushback and +15% CC Hit Chance.',
        modifier: { skillAvPushbackBonus: 12, skillEffectChanceBonus: 0.15 },
      },
      {
        choice: 'B',
        label: 'Slipstream',
        description: 'Inertia Spike advances Sera AV by 20% after casting.',
        modifier: { skillSelfAvAdvancePct: 20 },
      },
    ],
    ultOverdrive: {
      label: 'Zero Friction Zone',
      description: 'Absolute Deceleration refunds 20 Energy and adds +15% adjacent AV Pushback.',
      modifier: { ultEnergyRefund: 20, ultAvPushbackBonus: 15 },
    },
  },
  renji: {
    characterId: 'renji',
    skillBranches: [
      {
        choice: 'A',
        label: 'Cleanse Protocol',
        description: 'Neural Overdrive cleanses +1 extra debuff and heals target for 12% Max HP.',
        modifier: { skillExtraCleanse: 1, skillHealPctBonus: 0.12 },
      },
      {
        choice: 'B',
        label: 'Feedback Loop',
        description: 'Neural Overdrive grants Renji +15 bonus Energy and +15% self AV Advance.',
        modifier: { skillBonusEnergy: 15, skillSelfAvAdvancePct: 15 },
      },
    ],
    ultOverdrive: {
      label: 'Full System Surge',
      description: 'System Reboot heals +10% extra Max HP and grants all allies +15 Energy.',
      modifier: { ultHealPctBonus: 0.1, ultTeamEnergyGain: 15 },
    },
  },
  mira: {
    characterId: 'mira',
    skillBranches: [
      {
        choice: 'A',
        label: 'Armor Piercer',
        description: 'Vector Shatter gains +20% extra DEF Ignore and +20% ATK scaling.',
        modifier: { skillDefIgnoreBonus: 0.2, skillAtkMultBonus: 0.2 },
      },
      {
        choice: 'B',
        label: 'Kinetic Momentum',
        description: 'Vector Shatter advances Mira AV by 18% and grants +10 bonus Energy.',
        modifier: { skillSelfAvAdvancePct: 18, skillBonusEnergy: 10 },
      },
    ],
    ultOverdrive: {
      label: 'Collapse Wave',
      description: 'Inverse Singularity gains +35% ATK scaling and pushes targets back 15% AV.',
      modifier: { ultAtkMultBonus: 0.35, ultAvPushbackBonus: 15 },
    },
  },
  noel: {
    characterId: 'noel',
    skillBranches: [
      {
        choice: 'A',
        label: 'Reinforced Lattice',
        description: 'Spatial Bulwark grants +8% extra Max HP Shield.',
        modifier: { skillShieldPctBonus: 0.08 },
      },
      {
        choice: 'B',
        label: 'Fold Capacitor',
        description: 'Spatial Bulwark grants +15 bonus Energy and advances Noel AV by 15%.',
        modifier: { skillBonusEnergy: 15, skillSelfAvAdvancePct: 15 },
      },
    ],
    ultOverdrive: {
      label: 'Absolute Horizon',
      description: 'Event Horizon Dome grants +10% extra Max HP Shield and restores +1 Team SP.',
      modifier: { ultShieldPctBonus: 0.1, ultTeamSpGain: 1 },
    },
  },
  lyra: {
    characterId: 'lyra',
    skillBranches: [
      {
        choice: 'A',
        label: 'Thickened Ward',
        description: 'Sanctum Ward grants +6% extra Max HP Team Shield.',
        modifier: { skillShieldPctBonus: 0.06 },
      },
      {
        choice: 'B',
        label: 'Sanctified Pulse',
        description: 'Sanctum Ward also heals all allies for 8% Max HP.',
        modifier: { skillHealPctBonus: 0.08 },
      },
    ],
    ultOverdrive: {
      label: 'Grand Sanctuary',
      description: 'Cathedral of Salt adds +10% extra Heal and grants all allies +12 Energy.',
      modifier: { ultHealPctBonus: 0.1, ultTeamEnergyGain: 12 },
    },
  },
  dante: {
    characterId: 'dante',
    skillBranches: [
      {
        choice: 'A',
        label: 'Elixir Concentrate',
        description: 'Codex Purification heals +12% extra Max HP.',
        modifier: { skillHealPctBonus: 0.12 },
      },
      {
        choice: 'B',
        label: 'Swift Transcription',
        description: 'Codex Purification advances Dante AV by 20% and adds +10 bonus Energy.',
        modifier: { skillSelfAvAdvancePct: 20, skillBonusEnergy: 10 },
      },
    ],
    ultOverdrive: {
      label: 'Resonant Convergence',
      description: 'Astra Convergence restores +1 Team SP and grants +10 additional Ally Energy.',
      modifier: { ultTeamSpGain: 1, ultTeamEnergyGain: 10 },
    },
  },
  isolde: {
    characterId: 'isolde',
    skillBranches: [
      {
        choice: 'A',
        label: 'Searing Spread',
        description: 'Crimson Cascade gains +25% ATK scaling and Shield Shred.',
        modifier: { skillAtkMultBonus: 0.25, skillShieldShred: true },
      },
      {
        choice: 'B',
        label: 'Kindled Tempo',
        description: 'Crimson Cascade grants +15 bonus Energy.',
        modifier: { skillBonusEnergy: 15 },
      },
    ],
    ultOverdrive: {
      label: 'Cinder Apocalypse',
      description: 'Pyre of the Seventh Seal ignores 25% DEF and gains +30% ATK scaling.',
      modifier: { ultDefIgnoreBonus: 0.25, ultAtkMultBonus: 0.3 },
    },
  },
  malakor: {
    characterId: 'malakor',
    skillBranches: [
      {
        choice: 'A',
        label: 'Iron Verdict',
        description: 'Edict of Silence strips 1 buff and gains +15% CC Hit Chance.',
        modifier: { skillExtraStrip: 1, skillEffectChanceBonus: 0.15 },
      },
      {
        choice: 'B',
        label: 'Relentless Hunt',
        description: 'Edict of Silence pushes target AV back 15% and adds +10 bonus Energy.',
        modifier: { skillAvPushbackBonus: 15, skillBonusEnergy: 10 },
      },
    ],
    ultOverdrive: {
      label: 'Absolute Edict',
      description: 'Inquisition Binding gains +30% ATK scaling and refunds 25 Energy.',
      modifier: { ultAtkMultBonus: 0.3, ultEnergyRefund: 25 },
    },
  },
  vespera: {
    characterId: 'vespera',
    skillBranches: [
      {
        choice: 'A',
        label: 'Triple Needle',
        description: 'Effigy Rupture applies +1 additional Hex Burn stack.',
        modifier: { skillExtraHexStack: 1 },
      },
      {
        choice: 'B',
        label: 'Deep Curse',
        description: 'Effigy Rupture gains +15% CC/DoT Hit Chance and +15% DEF Ignore.',
        modifier: { skillEffectChanceBonus: 0.15, skillDefIgnoreBonus: 0.15 },
      },
    ],
    ultOverdrive: {
      label: 'Cursed Echo',
      description: 'Idol Detonation inflicts Seal (1t) and refunds 20 Energy.',
      modifier: { ultApplySealDuration: 1, ultEnergyRefund: 20 },
    },
  },
};

export const SURGE_CARDS: SurgeCardDefinition[] = [
  {
    id: 'crossphase_resonance',
    name: 'Crossphase Resonance',
    tag: 'Synergy',
    description: '+35% bonus damage on Phase Fracture and Resonant Collapse reactions.',
  },
  {
    id: 'emergency_conduit',
    name: 'Emergency Conduit',
    tag: 'Economy',
    description: 'Gain +2 Team SP immediately and increase Max SP to 6 for this battle.',
  },
  {
    id: 'overclock_matrix',
    name: 'Overclock Matrix',
    tag: 'Tempo',
    description: 'All living allies gain +15 SPD and +15% immediate AV Advance.',
  },
  {
    id: 'aegis_protocol',
    name: 'Aegis Protocol',
    tag: 'Defense',
    description: 'All living allies gain an 18% Max HP Shield (2t) and cleanse 1 debuff.',
  },
  {
    id: 'focused_breaker',
    name: 'Focused Breaker',
    tag: 'Counter',
    description: 'All ally Basic Attacks gain Shield Shred (2x damage vs Shields).',
  },
  {
    id: 'execution_theorem',
    name: 'Execution Theorem',
    tag: 'Offense',
    description: 'All allies gain +25% Crit Rate against enemies below 50% HP.',
  },
];

export const SURGE_CARDS_BY_ID: Record<string, SurgeCardDefinition> = Object.fromEntries(
  SURGE_CARDS.map((card) => [card.id, card]),
);

export function getAllocationCost(allocation?: CharacterPreBattleAllocation): number {
  if (!allocation) return 0;
  let cost = 0;
  if (allocation.skillBranch) cost += 1;
  if (allocation.statTuning) cost += 1;
  if (allocation.ultOverdrive) cost += 2;
  return cost;
}

export function getTotalAllocationCost(
  allocations: Record<string, CharacterPreBattleAllocation>,
): number {
  return Object.values(allocations).reduce((sum, alloc) => sum + getAllocationCost(alloc), 0);
}

export function pruneAllocationsToSquad(
  allocations: Record<string, CharacterPreBattleAllocation>,
  squadIds: readonly string[],
): Record<string, CharacterPreBattleAllocation> {
  const allowed = new Set(squadIds);
  const next: Record<string, CharacterPreBattleAllocation> = {};
  for (const [charId, entry] of Object.entries(allocations)) {
    if (allowed.has(charId) && getAllocationCost(entry) > 0) {
      next[charId] = entry;
    }
  }
  return next;
}

const AUTO_FIT_ROLE_PRIORITY: Record<Role, number> = {
  striker: 0,
  breaker: 1,
  disruptor: 2,
  warden: 3,
  tactician: 4,
};

const AUTO_FIT_TUNING_BY_ROLE: Record<Role, StatTuningChoice> = {
  striker: 'atk',
  breaker: 'atk',
  disruptor: 'spd',
  warden: 'eff_res',
  tactician: 'spd',
};

/**
 * Deterministically assigns role-matched Field Modules across the active 4-hero squad
 * without exceeding the stage slot budget (4 on Stages 1-4, 6 on Stages 5-8).
 */
export function buildAutoFitAllocations(
  squadIds: readonly string[],
  budget: number,
): Record<string, CharacterPreBattleAllocation> {
  const uniqueIds = Array.from(new Set(squadIds)).filter((id) => Boolean(CHARACTERS_BY_ID[id]));
  const ordered = [...uniqueIds].sort((a, b) => {
    const ra = AUTO_FIT_ROLE_PRIORITY[CHARACTERS_BY_ID[a].role] ?? 9;
    const rb = AUTO_FIT_ROLE_PRIORITY[CHARACTERS_BY_ID[b].role] ?? 9;
    return ra - rb;
  });

  const result: Record<string, CharacterPreBattleAllocation> = {};
  let remaining = Math.max(0, budget);

  // Pass 1 (1 slot each): give every squad member their role-aligned Skill Branch
  for (const id of ordered) {
    if (remaining < 1) break;
    const role = CHARACTERS_BY_ID[id].role;
    result[id] = {
      characterId: id,
      skillBranch: role === 'tactician' ? 'B' : 'A',
    };
    remaining -= 1;
  }

  // Pass 2 (2 slots): upgrade primary carry's Ultimate Overdrive when extra budget exists
  for (const id of ordered) {
    if (remaining < 2) break;
    const cur = result[id] ?? { characterId: id };
    if (!cur.ultOverdrive) {
      result[id] = { ...cur, ultOverdrive: true };
      remaining -= 2;
    }
  }

  // Pass 3 (1 slot): spend any leftover single slot on role-matched Stat Tuning
  for (const id of ordered) {
    if (remaining < 1) break;
    const cur = result[id] ?? { characterId: id };
    if (!cur.statTuning) {
      const role = CHARACTERS_BY_ID[id].role;
      result[id] = { ...cur, statTuning: AUTO_FIT_TUNING_BY_ROLE[role] };
      remaining -= 1;
    }
  }

  return result;
}

export function resolveUpgradeModifier(
  characterId: string,
  allocation?: CharacterPreBattleAllocation,
): CharacterUpgradeModifier {
  if (!allocation) return {};
  const tree = CHARACTER_UPGRADE_TREES[characterId];
  if (!tree) return {};

  const merged: CharacterUpgradeModifier = {};
  if (allocation.skillBranch) {
    const branch = tree.skillBranches.find((b) => b.choice === allocation.skillBranch);
    if (branch) {
      Object.assign(merged, branch.modifier);
    }
  }
  if (allocation.ultOverdrive) {
    Object.assign(merged, tree.ultOverdrive.modifier);
  }
  return merged;
}
