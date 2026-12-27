import type { StageDefinition } from '../engine/types';

export const STAGES: StageDefinition[] = [
  {
    stageNumber: 1,
    name: 'Axiom Yard',
    subtitle: 'Unlawful Resonance',
    allocationPoints: 4,
    surgeMode: 'disabled',
    waves: [
      {
        enemyCount: 3,
        enemies: ['enemy_rail_hound', 'enemy_rail_hound', 'enemy_choir_stigmatist'],
        statScale: 0.8,
      },
    ],
    // D8: Isolde joins retroactively in Phase 6 once final 3D/2D assets ship.
    firstClearShards: 50,
    repeatClearShards: 15,
  },
  {
    stageNumber: 2,
    name: 'Mag-Rail Conduit 09',
    subtitle: 'Tempo Interference',
    allocationPoints: 4,
    surgeMode: 'single_wave_meter',
    surgeThreshold: 75,
    waves: [
      {
        enemyCount: 4,
        enemies: [
          'enemy_rail_hound',
          'enemy_vector_enforcer',
          'enemy_rail_hound',
          'enemy_choir_stigmatist',
        ],
        statScale: 0.88,
      },
    ],
    firstClearUnlockId: 'renji',
    firstClearShards: 35,
    repeatClearShards: 20,
  },
  {
    stageNumber: 3,
    name: 'Salt-Rune Vault',
    subtitle: 'Silenced Threshold',
    allocationPoints: 4,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 3,
        enemies: ['enemy_salt_acolyte', 'enemy_choir_stigmatist', 'enemy_salt_acolyte'],
        statScale: 0.9,
      },
      {
        enemyCount: 3,
        enemies: ['enemy_salt_acolyte', 'boss_malakor_tribunal', 'enemy_salt_acolyte'],
        statScale: 1.0,
        isBossWave: true,
      },
    ],
    firstClearUnlockId: 'malakor',
    firstClearShards: 40,
    repeatClearShards: 25,
  },
  {
    stageNumber: 4,
    name: 'Iron Spire Bastion',
    subtitle: 'Barrier Siege',
    allocationPoints: 4,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 3,
        enemies: ['enemy_pylon_construct', 'enemy_rail_hound', 'enemy_pylon_construct'],
        statScale: 0.92,
      },
      {
        enemyCount: 4,
        enemies: [
          'enemy_pylon_construct',
          'enemy_vector_enforcer',
          'enemy_pylon_construct',
          'enemy_vector_enforcer',
        ],
        statScale: 0.96,
      },
    ],
    firstClearUnlockId: 'mira',
    firstClearShards: 45,
    repeatClearShards: 30,
  },
  {
    stageNumber: 5,
    name: 'Cursed Gallery of St. Ash',
    subtitle: 'Threads Under Armor',
    allocationPoints: 6,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 3,
        enemies: ['enemy_effigy_husk', 'enemy_salt_acolyte', 'enemy_effigy_husk'],
        statScale: 0.96,
      },
      {
        enemyCount: 3,
        enemies: ['enemy_effigy_husk', 'elite_effigy_weaver', 'enemy_effigy_husk'],
        statScale: 1.0,
        isBossWave: true,
      },
    ],
    firstClearUnlockId: 'vespera',
    firstClearShards: 50,
    repeatClearShards: 35,
  },
  {
    stageNumber: 6,
    name: 'Vector Convergence Plaza',
    subtitle: 'Line in the Stone',
    allocationPoints: 6,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 4,
        enemies: [
          'enemy_pylon_construct',
          'enemy_vector_enforcer',
          'enemy_vector_enforcer',
          'enemy_choir_stigmatist',
        ],
        statScale: 1.0,
      },
      {
        enemyCount: 3,
        enemies: ['enemy_rail_hound', 'boss_siege_colossus', 'enemy_rail_hound'],
        statScale: 1.0,
        isBossWave: true,
      },
    ],
    firstClearUnlockId: 'noel',
    firstClearShards: 55,
    repeatClearShards: 40,
  },
  {
    stageNumber: 7,
    name: 'Twin Theorem Collider Bridge',
    subtitle: 'Ghosts of Year Zero',
    allocationPoints: 6,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 4,
        enemies: [
          'enemy_pylon_construct',
          'enemy_vector_enforcer',
          'enemy_choir_stigmatist',
          'enemy_effigy_husk',
        ],
        statScale: 1.05,
      },
      {
        enemyCount: 4,
        enemies: [
          'elite_choir_executioner',
          'elite_choir_cantor',
          'enemy_salt_acolyte',
          'enemy_vector_enforcer',
        ],
        statScale: 1.05,
        isBossWave: true,
      },
    ],
    firstClearShards: 65,
    repeatClearShards: 45,
  },
  {
    stageNumber: 8,
    name: 'Meridian Sanctum',
    subtitle: 'Apex Convergence',
    allocationPoints: 6,
    surgeMode: 'wave_intermission',
    waves: [
      {
        enemyCount: 4,
        enemies: [
          'enemy_pylon_construct',
          'enemy_effigy_husk',
          'enemy_vector_enforcer',
          'enemy_choir_stigmatist',
        ],
        statScale: 1.08,
      },
      {
        enemyCount: 3,
        enemies: ['relay_axiom_node', 'boss_archon_meridian', 'relay_rite_reliquary'],
        statScale: 1.0,
        isBossWave: true,
      },
    ],
    firstClearShards: 90,
    repeatClearShards: 50,
  },
];

export function getStageByNumber(stageNumber: number): StageDefinition {
  const stage = STAGES.find((s) => s.stageNumber === stageNumber);
  if (!stage) {
    throw new Error(`Unknown stage number: ${stageNumber}`);
  }
  return stage;
}
