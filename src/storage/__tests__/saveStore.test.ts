import { describe, expect, it } from 'vitest';
import { resolveContentGate } from '../../config/contentGate';
import {
  buildAutoFitAllocations,
  getTotalAllocationCost,
  pruneAllocationsToSquad,
} from '../../data/upgrades';
import {
  createDefaultSaveData,
  hydrateSaveData,
  recordStageVictory,
  saveStageAllocationPreset,
  setActiveSquadPreset,
  SQUAD_PRESET_COUNT,
  unlockCharacterWithShards,
  updateSquadPreset,
} from '../saveStore';

describe('Campaign Save Store v2, Migration & Unlock Progression', () => {
  it('grants Stage 1 bonus shards without placeholder hero unlock, then repeat-clear shards on replay', () => {
    const defaultGate = resolveContentGate({ isDev: false, search: '' });
    const initial = createDefaultSaveData();
    expect(initial.version).toBe(2);
    expect(initial.unlockedCharacterIds).toHaveLength(4);
    expect(initial.shards).toBe(0);
    expect(initial.zeroMeridianEmblem).toBe(false);
    expect(initial.settings.showCombatNumbers).toBe(false);

    // Stage 1 first clear grants bonus 50 Shards (Isolde deferred to Phase 6 per D8)
    const first = recordStageVictory(initial, 1, defaultGate);
    expect(first.firstClear).toBe(true);
    expect(first.shardsEarned).toBe(50);
    expect(first.newlyUnlockedCharacterId).toBeNull();
    expect(first.earnedEmblem).toBe(false);
    expect(first.nextSave.unlockedCharacterIds).not.toContain('isolde');
    expect(first.nextSave.shards).toBe(50);
    expect(first.nextSave.clearedStages[1]).toBe(1);

    // Stage 1 replay yields repeatClearShards (15)
    const replay = recordStageVictory(first.nextSave, 1, defaultGate);
    expect(replay.firstClear).toBe(false);
    expect(replay.shardsEarned).toBe(15);
    expect(replay.newlyUnlockedCharacterId).toBeNull();
    expect(replay.nextSave.shards).toBe(65);
    expect(replay.nextSave.clearedStages[1]).toBe(2);
  });

  it('unlocks locked characters early with Shards and refunds +50% bonus Shards when hero is released', () => {
    const unlockedGate = resolveContentGate({ unlockAll: true });
    const save = { ...createDefaultSaveData(), shards: 60 };

    const ok = unlockCharacterWithShards(save, 'renji');
    expect(ok.unlocked).toBe(true);
    expect(ok.nextSave.shards).toBe(10);
    expect(ok.nextSave.unlockedCharacterIds).toContain('renji');

    const insufficient = unlockCharacterWithShards(ok.nextSave, 'malakor');
    expect(insufficient.unlocked).toBe(false);
    expect(insufficient.nextSave.shards).toBe(10);

    const stage2Clear = recordStageVictory(ok.nextSave, 2, unlockedGate);
    expect(stage2Clear.firstClear).toBe(true);
    expect(stage2Clear.newlyUnlockedCharacterId).toBeNull();
    expect(stage2Clear.shardsEarned).toBe(53);
    expect(stage2Clear.nextSave.shards).toBe(63);
  });

  it('preserves hidden-content save data (Stages 2-8 clears & gated hero unlocks) across hydration and Stage 1 clears', () => {
    const defaultGate = resolveContentGate({ isDev: false, search: '' });
    const existingSave = {
      version: 2,
      unlockedCharacterIds: ['kaelen', 'sera', 'lyra', 'dante', 'isolde', 'malakor'],
      clearedStages: { 1: 1, 2: 2, 3: 1 },
      shards: 90,
      lastAiSquadIds: ['kaelen', 'isolde', 'lyra', 'malakor'],
      savedStageAllocations: {
        2: { kaelen: { characterId: 'kaelen', skillBranch: 'A' } },
      },
      zeroMeridianEmblem: false,
      settings: {
        speedMultiplier: 2,
        sfxVolume: 0.65,
        bgmVolume: 0.36,
        muted: false,
        bgmMuted: false,
        quality: 'standard',
        showCombatNumbers: false,
      },
    };

    const hydrated = hydrateSaveData(existingSave);
    expect(hydrated.unlockedCharacterIds).toEqual(
      expect.arrayContaining(['isolde', 'malakor']),
    );
    expect(hydrated.clearedStages[2]).toBe(2);
    expect(hydrated.clearedStages[3]).toBe(1);
    expect(hydrated.savedStageAllocations[2]?.kaelen?.skillBranch).toBe('A');

    // Replaying Stage 1 under default content gate never strips hidden progress
    const afterStage1 = recordStageVictory(hydrated, 1, defaultGate).nextSave;
    expect(afterStage1.unlockedCharacterIds).toEqual(
      expect.arrayContaining(['isolde', 'malakor']),
    );
    expect(afterStage1.clearedStages[1]).toBe(2);
    expect(afterStage1.clearedStages[2]).toBe(2);
    expect(afterStage1.clearedStages[3]).toBe(1);
    expect(afterStage1.savedStageAllocations[2]?.kaelen?.skillBranch).toBe('A');
  });

  it('migrates legacy version 1 save cleanly to version 2 without losing progress', () => {
    const legacyV1 = {
      version: 1,
      unlockedCharacterIds: ['kaelen', 'sera', 'lyra', 'dante', 'isolde', 'malakor'],
      clearedStages: { 1: 2, 2: 1, 3: 1 },
      shards: 145,
      lastAiSquadIds: ['kaelen', 'isolde', 'lyra', 'malakor'],
      settings: {
        speedMultiplier: 2,
        sfxVolume: 0.5,
        muted: false,
        quality: 'low',
      },
    };

    const migrated = hydrateSaveData(legacyV1);
    expect(migrated.version).toBe(2);
    expect(migrated.shards).toBe(145);
    expect(migrated.unlockedCharacterIds).toContain('malakor');
    expect(migrated.clearedStages[3]).toBe(1);
    expect(migrated.lastAiSquadIds).toEqual(['kaelen', 'isolde', 'lyra', 'malakor']);
    expect(migrated.settings.speedMultiplier).toBe(2);
    expect(migrated.settings.quality).toBe('low');
    expect(migrated.settings.bgmVolume).toBe(0.36);
    expect(migrated.settings.bgmMuted).toBe(false);
    expect(migrated.settings.showCombatNumbers).toBe(false);
    expect(migrated.savedStageAllocations).toEqual({});
    expect(migrated.zeroMeridianEmblem).toBe(false);
  });

  it('persists per-stage AP allocation presets and grants Zero-Meridian Emblem on Stage 8 clear', () => {
    const base = createDefaultSaveData();
    const withPreset = saveStageAllocationPreset(base, 3, ['kaelen', 'sera', 'lyra', 'dante'], {
      kaelen: { characterId: 'kaelen', skillBranch: 'A', statTuning: 'atk' },
      sera: { characterId: 'sera', statTuning: 'spd' },
    });

    expect(withPreset.savedStageAllocations[3]?.kaelen?.skillBranch).toBe('A');
    expect(withPreset.savedStageAllocations[3]?.sera?.statTuning).toBe('spd');

    const rehydrated = hydrateSaveData({
      ...withPreset,
      settings: { ...withPreset.settings, showCombatNumbers: true },
    });
    expect(rehydrated.savedStageAllocations[3]?.kaelen?.statTuning).toBe('atk');
    expect(rehydrated.settings.showCombatNumbers).toBe(true);

    const clear8 = recordStageVictory(rehydrated, 8);
    expect(clear8.earnedEmblem).toBe(true);
    expect(clear8.nextSave.zeroMeridianEmblem).toBe(true);

    const replay8 = recordStageVictory(clear8.nextSave, 8);
    expect(replay8.earnedEmblem).toBe(false);
    expect(replay8.nextSave.zeroMeridianEmblem).toBe(true);
  });

  it('initializes, switches, renames, and sanitizes 6 squad presets across migrations', () => {
    const base = createDefaultSaveData();
    expect(base.squadPresets).toHaveLength(SQUAD_PRESET_COUNT);
    expect(base.activePresetIndex).toBe(0);
    expect(base.squadPresets[1].name).toBe('Team 2');

    // Unlock Isolde via Shards and assign custom preset 2
    const withIsolde = unlockCharacterWithShards({ ...base, shards: 100 }, 'isolde').nextSave;
    const renamed = updateSquadPreset(withIsolde, 1, {
      name: '  Pyre Strike  ',
      squadIds: ['isolde', 'sera', 'lyra', 'dante'],
    });
    expect(renamed.squadPresets[1].name).toBe('Pyre Strike');
    expect(renamed.squadPresets[1].squadIds).toEqual(['isolde', 'sera', 'lyra', 'dante']);

    const switched = setActiveSquadPreset(renamed, 1);
    expect(switched.activePresetIndex).toBe(1);
    expect(switched.lastAiSquadIds).toEqual(['isolde', 'sera', 'lyra', 'dante']);

    const rehydrated = hydrateSaveData(switched);
    expect(rehydrated.activePresetIndex).toBe(1);
    expect(rehydrated.squadPresets[1].name).toBe('Pyre Strike');
    expect(rehydrated.squadPresets[1].squadIds).toEqual(['isolde', 'sera', 'lyra', 'dante']);
  });

  it('auto-fits Field Modules cleanly within 4-slot and 6-slot stage budgets and prunes swapped heroes', () => {
    const squad = ['kaelen', 'sera', 'lyra', 'dante'];

    const fit4 = buildAutoFitAllocations(squad, 4);
    expect(getTotalAllocationCost(fit4)).toBe(4);
    expect(fit4.kaelen?.skillBranch).toBe('A');
    expect(fit4.dante?.skillBranch).toBe('B');

    const fit6 = buildAutoFitAllocations(squad, 6);
    expect(getTotalAllocationCost(fit6)).toBe(6);
    expect(fit6.kaelen?.ultOverdrive).toBe(true);

    const pruned = pruneAllocationsToSquad(fit6, ['isolde', 'sera', 'lyra', 'dante']);
    expect(pruned.kaelen).toBeUndefined();
    expect(getTotalAllocationCost(pruned)).toBe(3);
  });
});
