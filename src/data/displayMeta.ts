import type { StatTuningChoice } from '../engine/types';

/**
 * Presentation metadata kept outside src/engine/ to obey REQ-PERF-001 (zero engine changes)
 * while enforcing REQ-CHR-005 (explicit shortName) and Tier 1/2 readable UI copy.
 */
export const SHORT_NAMES: Record<string, string> = {
  kaelen: 'Kaelen',
  sera: 'Sera',
  renji: 'Renji',
  mira: 'Mira',
  noel: 'Noel',
  lyra: 'Lyra',
  dante: 'Dante',
  isolde: 'Isolde',
  malakor: 'Malakor',
  vespera: 'Vespera',
  enemy_rail_hound: 'Rail-Hound',
  enemy_vector_enforcer: 'Enforcer',
  enemy_pylon_construct: 'Aegis Mech',
  enemy_choir_stigmatist: 'Stigmatist',
  enemy_salt_acolyte: 'Acolyte',
  enemy_effigy_husk: 'Effigy Husk',
  elite_effigy_weaver: 'Effigy Weaver',
  elite_choir_executioner: 'Executioner',
  elite_choir_cantor: 'High Cantor',
  boss_malakor_tribunal: 'Malakor',
  boss_siege_colossus: 'Colossus',
  boss_archon_meridian: 'Archon',
  relay_axiom_node: 'Axiom Relay',
  relay_rite_reliquary: 'Rite Relay',
};

export function getShortName(idOrName: string, fallbackName?: string): string {
  if (SHORT_NAMES[idOrName]) return SHORT_NAMES[idOrName];
  const raw = (fallbackName ?? idOrName).trim();
  const cleaned = raw.replace(/^(Dr\.|Mr\.|Ms\.|Adjudicator|Grand)\s+/i, '');
  return cleaned.split(/\s+/)[0] || raw;
}

export interface CharacterPips {
  guard: 1 | 2 | 3;
  power: 1 | 2 | 3;
  tempo: 1 | 2 | 3;
}

export const CHARACTER_PIP_RATINGS: Record<string, CharacterPips> = {
  kaelen: { guard: 1, power: 3, tempo: 2 },
  sera: { guard: 1, power: 2, tempo: 3 },
  renji: { guard: 2, power: 1, tempo: 3 },
  mira: { guard: 2, power: 3, tempo: 2 },
  noel: { guard: 3, power: 1, tempo: 1 },
  lyra: { guard: 3, power: 1, tempo: 1 },
  dante: { guard: 2, power: 1, tempo: 2 },
  isolde: { guard: 1, power: 3, tempo: 2 },
  malakor: { guard: 2, power: 2, tempo: 3 },
  vespera: { guard: 1, power: 3, tempo: 2 },
};

export type SafehouseCorner = 'axiom_bench' | 'rite_archive' | 'apothecary' | 'map_table';

export function getSafehouseCorner(characterId: string): SafehouseCorner {
  switch (characterId) {
    case 'kaelen':
    case 'sera':
    case 'mira':
    case 'noel':
      return 'axiom_bench';
    case 'lyra':
    case 'dante':
    case 'isolde':
    case 'malakor':
      return 'rite_archive';
    case 'renji':
    case 'vespera':
      return 'apothecary';
    default:
      return 'map_table';
  }
}

export const SAFEHOUSE_CORNER_LABELS: Record<SafehouseCorner, string> = {
  axiom_bench: 'Axiom Calibration Bench',
  rite_archive: 'Rite Parchment Desk',
  apothecary: 'Triage & Tincture Shelf',
  map_table: 'Meridian Map Table',
};

export const PLAIN_STAT_TUNING: Record<
  StatTuningChoice,
  { label: string; plainSummary: string }
> = {
  spd: {
    label: 'Swift Stride',
    plainSummary: 'Acts noticeably earlier across every turn cycle.',
  },
  atk: {
    label: 'Sharpened Output',
    plainSummary: 'Hits harder with every offensive strike this mission.',
  },
  eff_res: {
    label: 'Steady Ward',
    plainSummary: 'Resists Stun, Slow, Seal, and Hex Burn far more reliably.',
  },
};

export const PLAIN_SKILL_BRANCH_SUMMARIES: Record<string, { A: string; B: string; ult: string }> = {
  kaelen: {
    A: 'Rail Trajectory rips through enemy Barriers and pierces heavy armor.',
    B: 'Rail Trajectory cycles Kaelen back into action sooner with extra charge.',
    ult: 'Zero-Point Railgun punches past heavy armor and recovers one team point.',
  },
  sera: {
    A: 'Inertia Spike shoves targets further back and lands Slow more reliably.',
    B: 'Inertia Spike lets Sera slip forward for a rapid follow-up turn.',
    ult: 'Absolute Deceleration retains reserve charge and shoves nearby foes back.',
  },
  renji: {
    A: 'Neural Overdrive strips an extra affliction and mends the target.',
    B: 'Neural Overdrive refills Renji charge and speeds his next turn.',
    ult: 'System Reboot mends deeper wounds and lifts squad Ultimate charge.',
  },
  mira: {
    A: 'Vector Shatter crushes reinforced armor with heavier impact.',
    B: 'Vector Shatter keeps Mira moving forward with extra Ultimate charge.',
    ult: 'Inverse Singularity strikes harder and knocks targets off tempo.',
  },
  noel: {
    A: 'Spatial Bulwark raises a thicker barrier for the frontline.',
    B: 'Spatial Bulwark builds Ultimate charge faster and speeds recovery.',
    ult: 'Event Horizon Dome reinforces squad shields and recovers one team point.',
  },
  lyra: {
    A: 'Sanctum Ward strengthens the shared barrier over the whole squad.',
    B: 'Sanctum Ward mends light wounds across every ally when cast.',
    ult: 'Cathedral of Salt restores deeper health and lifts squad Ultimate charge.',
  },
  dante: {
    A: 'Codex Purification restores far more health alongside its cleanse.',
    B: 'Codex Purification speeds Dante back to his next turn with extra charge.',
    ult: 'Astra Convergence restores one team point and boosts squad charge further.',
  },
  isolde: {
    A: 'Crimson Cascade burns hotter and tears cleanly through Barriers.',
    B: 'Crimson Cascade accelerates Isolde toward Pyre of the Seventh Seal.',
    ult: 'Pyre of the Seventh Seal scorches straight through defensive plating.',
  },
  malakor: {
    A: 'Edict of Silence strips a protective buff and seals more reliably.',
    B: 'Edict of Silence knocks targets off rhythm while charging Malakor.',
    ult: 'Inquisition Binding strikes harder and retains part of its charge.',
  },
  vespera: {
    A: 'Effigy Rupture weaves an extra layer of lingering Hex Burn.',
    B: 'Effigy Rupture pierces armor and lands curses more consistently.',
    ult: 'Idol Detonation seals the target briefly and retains reserve charge.',
  },
};

export interface VoiceBlipProfile {
  freq: number;
  type: OscillatorType;
  duration: number;
}

export const CHARACTER_VOICE_BLIPS: Record<string, VoiceBlipProfile> = {
  kaelen: { freq: 310, type: 'triangle', duration: 0.036 },
  sera: { freq: 470, type: 'sine', duration: 0.028 },
  lyra: { freq: 420, type: 'sine', duration: 0.042 },
  dante: { freq: 275, type: 'triangle', duration: 0.04 },
  renji: { freq: 290, type: 'triangle', duration: 0.035 },
  mira: { freq: 350, type: 'sawtooth', duration: 0.032 },
  noel: { freq: 245, type: 'triangle', duration: 0.042 },
  isolde: { freq: 390, type: 'sine', duration: 0.036 },
  malakor: { freq: 215, type: 'sawtooth', duration: 0.045 },
  vespera: { freq: 345, type: 'sine', duration: 0.038 },
  enemy_choir_stigmatist: { freq: 235, type: 'sawtooth', duration: 0.044 },
  boss_archon_meridian: { freq: 185, type: 'sawtooth', duration: 0.05 },
  comms: { freq: 520, type: 'square', duration: 0.024 },
};
