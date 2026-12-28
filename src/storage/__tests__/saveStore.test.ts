import { describe, expect, it } from 'vitest';
import { resolveContentGate } from '../../config/contentGate';
import {
  buildAutoFitAllocations,
  getTotalAllocationCost,
  pruneAllocationsToSquad,
} from '../../data/upgrades';
import {
  createDefaultSaveData,
  evaluateStageStars,
  exportSaveJson,
  hydrateSaveData,
  importSaveJson,
  recordStageVictory,
  saveStageAllocationPreset,
  setActiveSquadPreset,
  SQUAD_PRESET_COUNT,
  unlockHeroOverdrive,
  updateHeroBuild,
  updateSquadPreset,
  upgradeHeroLevelCap,
} from '../saveStore';

describe('Campaign Save Store v3, Migration & Story Progression', () => {
  it('initializes v3 defaults (showCombatNumbers ON, Kaelen starter), respects Golden Stage 1 gate, and unlocks Sera/Lyra+Dante when released', () => {
    const defaultGate = resolveContentGate({ isDev: false, search: '' });
    const fullGate = resolveContentGate({ unlockAll: true });
    const initial = createDefaultSaveData();
    expect(initial.version).toBe(3);
    expect(initial.unlockedCharacterIds).toEqual(['kaelen']);
    expect(initial.shards).toBe(0);
    expect(initial.zeroMeridianEmblem).toBe(false);
    expect(initial.settings.showCombatNumbers).toBe(true);
    expect(initial.settings.reduceFlash).toBe(false);
    expect(initial.settings.reducedFx).toBe(false);
    expect(initial.settings.language).toBe('id');

    // Under default Golden Stage 1 gate, Sera stays gated until released
    const gatedFirst = recordStageVictory(initial, 1, defaultGate, {
      allyKoCount: 0,
      playerTurnsElapsed: 4,
      reactionsTriggered: 0,
      seamShellsBroken: 0,
      channelsBroken: 0,
    });
    expect(gatedFirst.firstClear).toBe(true);
    expect(gatedFirst.shardsEarned).toBe(40);
    expect(gatedFirst.starsEarned).toBe(3);
    expect(gatedFirst.newlyUnlockedCharacterIds).toEqual([]);
    expect(gatedFirst.nextSave.heroProgress.kaelen.level).toBeGreaterThanOrEqual(2);
    expect(gatedFirst.nextSave.stageStars[1]).toBe(3);

    // When Babak I heroes are released, Stage 1 unlocks Sera and Stage 2 unlocks Lyra + Dante Marlowe
    const first = recordStageVictory(initial, 1, fullGate, {
      allyKoCount: 0,
      playerTurnsElapsed: 4,
      reactionsTriggered: 0,
      seamShellsBroken: 0,
      channelsBroken: 0,
    });
    expect(first.newlyUnlockedCharacterIds).toEqual(['sera']);
    expect(first.nextSave.unlockedCharacterIds).toContain('sera');

    const stage2 = recordStageVictory(first.nextSave, 2, fullGate);
    expect(stage2.newlyUnlockedCharacterIds).toEqual(['lyra', 'dante']);
    expect(stage2.nextSave.unlockedCharacterIds).toEqual(['kaelen', 'sera', 'lyra', 'dante']);

    // Stage 1 replay yields repeatClearShards without duplicate unlocks
    const replay = recordStageVictory(stage2.nextSave, 1, fullGate);
    expect(replay.firstClear).toBe(false);
    expect(replay.shardsEarned).toBe(15);
    expect(replay.newlyUnlockedCharacterIds).toEqual([]);
  });

  it('migrates legacy v1 and v2 saves cleanly to v3, remapping old 8-stage clears to 10-stage Arc 1', () => {
    const legacyV2 = {
      version: 2,
      unlockedCharacterIds: ['kaelen', 'sera', 'lyra', 'dante', 'isolde', 'malakor'],
      clearedStages: { 1: 2, 2: 1, 3: 1, 8: 1 },
      shards: 145,
      lastAiSquadIds: ['kaelen', 'isolde', 'lyra', 'malakor'],
      savedStageAllocations: {
        3: { kaelen: { characterId: 'kaelen', skillBranch: 'A' } },
      },
      settings: {
        speedMultiplier: 2,
        sfxVolume: 0.5,
        bgmVolume: 0.3,
        muted: false,
        bgmMuted: false,
        quality: 'low',
        showCombatNumbers: false,
      },
    };

    const migrated = hydrateSaveData(legacyV2);
    expect(migrated.version).toBe(3);
    expect(migrated.shards).toBe(145);
    expect(migrated.unlockedCharacterIds).toContain('malakor');
    // Old stage 1->1, 2->4, 3->5, 8->10
    expect(migrated.clearedStages[1]).toBe(2);
    expect(migrated.clearedStages[4]).toBe(1);
    expect(migrated.clearedStages[5]).toBe(1);
    expect(migrated.clearedStages[10]).toBe(1);
    expect(migrated.savedStageAllocations[5]?.kaelen?.skillBranch).toBe('A');
    expect(migrated.zeroMeridianEmblem).toBe(true);
    // Migrating v2 -> v3 upgrades default showCombatNumbers to true (GAP-05)
    expect(migrated.settings.showCombatNumbers).toBe(true);
    expect(migrated.settings.reduceFlash).toBe(false);
    expect(migrated.settings.speedMultiplier).toBe(2);
    expect(migrated.settings.quality).toBe('low');
    expect(migrated.settings.language).toBe('id');
  });

  it('defaults reduceFlash to false when hydrating a v3 save that omits the field', () => {
    const partialV3 = {
      version: 3,
      unlockedCharacterIds: ['kaelen'],
      clearedStages: { 1: 1 },
      settings: {
        speedMultiplier: 1,
        sfxVolume: 0.65,
        bgmVolume: 0.36,
        muted: false,
        bgmMuted: false,
        quality: 'standard',
        showCombatNumbers: true,
        reducedFx: false,
        language: 'id',
      },
    };
    const hydrated = hydrateSaveData(partialV3);
    expect(hydrated.version).toBe(3);
    expect(hydrated.settings.reduceFlash).toBe(false);
  });

  it('supports Export/Import JSON, permanent hero level cap/Overdrive/build progression, and Stage 10 Emblem', () => {
    const unlockedGate = resolveContentGate({ unlockAll: true });
    let save = createDefaultSaveData();
    save = {
      ...save,
      shards: 400,
      heroProgress: {
        ...save.heroProgress,
        kaelen: { ...save.heroProgress.kaelen, level: 10, levelCap: 10 },
      },
    };

    // Level cap upgrade 10 -> 20 costs 80 Shards
    const capRes = upgradeHeroLevelCap(save, 'kaelen');
    expect(capRes.upgraded).toBe(true);
    expect(capRes.nextSave.heroProgress.kaelen.levelCap).toBe(20);
    expect(capRes.nextSave.shards).toBe(320);

    // Tuning (Lv 5) & Focus (Lv 10)
    const built = updateHeroBuild(capRes.nextSave, 'kaelen', {
      statTuning: 'atk',
      skillBranch: 'A',
    });
    expect(built.heroProgress.kaelen.statTuning).toBe('atk');
    expect(built.heroProgress.kaelen.skillBranch).toBe('A');

    // Overdrive requires Lv 15 + 150 Shards
    const tooEarly = unlockHeroOverdrive(built, 'kaelen');
    expect(tooEarly.unlocked).toBe(false);

    const lv15Save = {
      ...built,
      heroProgress: {
        ...built.heroProgress,
        kaelen: { ...built.heroProgress.kaelen, level: 15 },
      },
    };
    const od = unlockHeroOverdrive(lv15Save, 'kaelen');
    expect(od.unlocked).toBe(true);
    expect(od.nextSave.heroProgress.kaelen.ultOverdriveUnlocked).toBe(true);
    expect(od.nextSave.shards).toBe(170);

    // Stage 10 grants Zero-Meridian Emblem
    const clear10 = recordStageVictory(od.nextSave, 10, unlockedGate);
    expect(clear10.earnedEmblem).toBe(true);
    expect(clear10.nextSave.zeroMeridianEmblem).toBe(true);

    // Export & Import round-trip preserves explicit showCombatNumbers=false in v3
    const withCompact = {
      ...clear10.nextSave,
      settings: { ...clear10.nextSave.settings, showCombatNumbers: false, reduceFlash: true },
    };
    const json = exportSaveJson(withCompact);
    const imported = importSaveJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.data.settings.showCombatNumbers).toBe(false);
      expect(imported.data.settings.reduceFlash).toBe(true);
      expect(imported.data.heroProgress.kaelen.ultOverdriveUnlocked).toBe(true);
    }

    // 3-star evaluation helper
    expect(
      evaluateStageStars(3, {
        allyKoCount: 0,
        playerTurnsElapsed: 8,
        reactionsTriggered: 2,
        seamShellsBroken: 1,
        channelsBroken: 0,
      }),
    ).toBe(3);
  });

  it('initializes, switches, renames, and sanitizes 6 squad presets across migrations', () => {
    const base = {
      ...createDefaultSaveData(),
      unlockedCharacterIds: ['kaelen', 'sera', 'lyra', 'dante', 'isolde'],
    };
    expect(base.squadPresets).toHaveLength(SQUAD_PRESET_COUNT);
    expect(base.activePresetIndex).toBe(0);

    const renamed = updateSquadPreset(base, 1, {
      name: '  Pyre Strike  ',
      squadIds: ['isolde', 'sera', 'lyra', 'dante'],
    });
    expect(renamed.squadPresets[1].name).toBe('Pyre Strike');
    expect(renamed.squadPresets[1].squadIds).toEqual(['isolde', 'sera', 'lyra', 'dante']);

    const switched = setActiveSquadPreset(renamed, 1);
    expect(switched.activePresetIndex).toBe(1);
    expect(switched.lastAiSquadIds).toEqual(['isolde', 'sera', 'lyra', 'dante']);

    const withStageAlloc = saveStageAllocationPreset(
      switched,
      5,
      ['isolde', 'sera', 'lyra', 'dante'],
      { isolde: { characterId: 'isolde', skillBranch: 'A' } },
    );
    const rehydrated = hydrateSaveData(withStageAlloc);
    expect(rehydrated.activePresetIndex).toBe(1);
    expect(rehydrated.savedStageAllocations[5]?.isolde?.skillBranch).toBe('A');
  });

  it('auto-fits Field Modules cleanly within 4-slot and 6-slot budgets and prunes swapped heroes', () => {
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
