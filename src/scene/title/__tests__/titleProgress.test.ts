import { describe, expect, it } from 'vitest';
import { resolveContentGate } from '../../../config/contentGate';
import { STAGES } from '../../../data/stages';
import { createDefaultSaveData, hydrateSaveData } from '../../../storage/saveStore';
import {
  ARC_1_FINAL_STAGE,
  isArc1Completed,
  PYLON_3_SEGMENT_INDEX,
  resolveTitleRingProgress,
} from '../titleProgress';

describe('Title Screen Fractured Ring Progress & Legacy Save Guard', () => {
  it('derives ARC_1_FINAL_STAGE from STAGES and starts in fractured 5-segment state', () => {
    const gate = resolveContentGate({ isDev: false, search: '' });
    const save = createDefaultSaveData();

    expect(ARC_1_FINAL_STAGE).toBe(STAGES[STAGES.length - 1].stageNumber);
    const state = resolveTitleRingProgress(save, gate);

    expect(state.arc1Completed).toBe(false);
    expect(state.intactSegmentCount).toBe(5);
    expect(state.missingSegmentIndex).toBe(PYLON_3_SEGMENT_INDEX);
    expect(state.showSeventhShard).toBe(false);
    expect(state.hasStartedCampaign).toBe(false);
    expect(state.nextStageNumber).toBe(1);
    expect(state.nextStageName).toBe(STAGES[0].name);
  });

  it('never activates Arc 1 completed ring when the final stage is hidden by contentGate', () => {
    const gatedStage1Only = resolveContentGate({ isDev: false, search: '' });
    const saveWithFinalCleared = {
      ...createDefaultSaveData(),
      clearedStages: { 1: 1, [ARC_1_FINAL_STAGE]: 1 },
    };

    // Even with Stage 1 cleared and Stage 10 recorded in save, Stage 10 is gated -> stays fractured
    expect(isArc1Completed(saveWithFinalCleared, gatedStage1Only)).toBe(false);
    const state = resolveTitleRingProgress(saveWithFinalCleared, gatedStage1Only);
    expect(state.arc1Completed).toBe(false);
    expect(state.intactSegmentCount).toBe(5);
    expect(state.missingSegmentIndex).toBe(PYLON_3_SEGMENT_INDEX);
    expect(state.showSeventhShard).toBe(false);
    expect(state.hasStartedCampaign).toBe(true);
    expect(state.nextStageNumber).toBe(1);
    expect(state.nextStageName).toBe(STAGES[0].name);
  });

  it('activates 6 intact segments plus the quiet 7th shard when final stage is released and cleared', () => {
    const fullGate = resolveContentGate({ unlockAll: true });
    const saveCompleted = {
      ...createDefaultSaveData(),
      clearedStages: {
        1: 1,
        2: 1,
        [ARC_1_FINAL_STAGE]: 1,
      },
    };

    expect(isArc1Completed(saveCompleted, fullGate)).toBe(true);
    const state = resolveTitleRingProgress(saveCompleted, fullGate);
    expect(state.arc1Completed).toBe(true);
    expect(state.intactSegmentCount).toBe(6);
    expect(state.missingSegmentIndex).toBeNull();
    expect(state.showSeventhShard).toBe(true);
    expect(state.hasStartedCampaign).toBe(true);
    // Next uncleared stage is Stage 3 from STAGES
    expect(state.nextStageNumber).toBe(3);
    expect(state.nextStageName).toBe(STAGES[2].name);
  });

  it('hydrates legacy v1 save omitting reduceFlash cleanly with reduceFlash=false', () => {
    const legacyV1WithoutReduceFlash = {
      version: 1,
      unlockedCharacterIds: ['kaelen'],
      clearedStages: { 1: 1 },
      shards: 40,
      settings: {
        speedMultiplier: 1,
        sfxVolume: 0.7,
        muted: false,
        quality: 'standard',
      },
    };

    const hydrated = hydrateSaveData(legacyV1WithoutReduceFlash);
    expect(hydrated.version).toBe(3);
    expect(hydrated.settings.reduceFlash).toBe(false);
    expect(hydrated.clearedStages[1]).toBe(1);
  });
});
