import {
  type ContentGateConfig,
  filterReleasedStages,
  isStageReleased,
} from '../../config/contentGate';
import { STAGES } from '../../data/stages';
import type { SaveData } from '../../storage/saveStore';

/**
 * Single source of truth for the final stage of Arc 1.
 * Derived from STAGES so campaign length changes automatically propagate.
 */
export const ARC_1_FINAL_STAGE = STAGES[STAGES.length - 1].stageNumber;

/**
 * Segment index for Pylon 3 (top-right arc segment, 0..5).
 */
export const PYLON_3_SEGMENT_INDEX = 0;

export interface TitleRingProgressState {
  arc1Completed: boolean;
  intactSegmentCount: number;
  missingSegmentIndex: number | null;
  showSeventhShard: boolean;
  hasStartedCampaign: boolean;
  nextStageNumber: number;
  nextStageName: string;
}

/**
 * Returns true only when the final campaign stage is both released by the active
 * content gate AND cleared in save data.
 */
export function isArc1Completed(saveData: SaveData, gate: ContentGateConfig): boolean {
  if (!isStageReleased(ARC_1_FINAL_STAGE, gate)) {
    return false;
  }
  return (saveData.clearedStages[ARC_1_FINAL_STAGE] ?? 0) > 0;
}

/**
 * Resolves the Fractured Time Ring visual state and next playable stage context
 * strictly from saveData, STAGES, and contentGate.
 */
export function resolveTitleRingProgress(
  saveData: SaveData,
  gate: ContentGateConfig,
): TitleRingProgressState {
  const releasedStages = filterReleasedStages(STAGES, gate);
  const stagesToInspect = releasedStages.length > 0 ? releasedStages : [STAGES[0]];

  const hasStartedCampaign = stagesToInspect.some(
    (s) => (saveData.clearedStages[s.stageNumber] ?? 0) > 0,
  );

  const nextStage =
    stagesToInspect.find((s) => (saveData.clearedStages[s.stageNumber] ?? 0) === 0) ??
    stagesToInspect[stagesToInspect.length - 1];

  const arc1Completed = isArc1Completed(saveData, gate);

  return {
    arc1Completed,
    intactSegmentCount: arc1Completed ? 6 : 5,
    missingSegmentIndex: arc1Completed ? null : PYLON_3_SEGMENT_INDEX,
    showSeventhShard: arc1Completed,
    hasStartedCampaign,
    nextStageNumber: nextStage.stageNumber,
    nextStageName: nextStage.name,
  };
}
