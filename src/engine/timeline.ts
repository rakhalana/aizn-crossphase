import type { TeamId, UnitState } from './types';

export const BASE_DISTANCE = 10000;
const AV_EPSILON = 1e-6;

export function getEffectiveSpd(unit: UnitState): number {
  let mult = 1;
  for (const status of unit.statuses) {
    if (status.kind === 'haste') mult += 0.2;
    if (status.kind === 'slow') mult -= 0.2;
  }
  return Math.max(20, Math.round(unit.spd * mult));
}

export function getBaseAV(unit: UnitState): number {
  return BASE_DISTANCE / getEffectiveSpd(unit);
}

export function compareTurnOrder(
  a: UnitState,
  b: UnitState,
  initiativeSide: TeamId,
): number {
  const avDiff = a.currentAV - b.currentAV;
  if (Math.abs(avDiff) > AV_EPSILON) {
    return avDiff;
  }

  const spdDiff = getEffectiveSpd(b) - getEffectiveSpd(a);
  if (spdDiff !== 0) {
    return spdDiff;
  }

  if (a.team !== b.team) {
    return a.team === initiativeSide ? -1 : 1;
  }

  return a.slotIndex - b.slotIndex;
}

export function getOrderedLivingUnits(
  units: readonly UnitState[],
  initiativeSide: TeamId,
): UnitState[] {
  return units
    .filter((u) => u.alive)
    .sort((a, b) => compareTurnOrder(a, b, initiativeSide));
}

export function advanceTimelineToNextUnit(
  units: UnitState[],
  initiativeSide: TeamId,
): { nextUnit: UnitState | null; elapsedAV: number; resolvedTieAcrossTeams: boolean } {
  const ordered = getOrderedLivingUnits(units, initiativeSide);
  if (ordered.length === 0) {
    return { nextUnit: null, elapsedAV: 0, resolvedTieAcrossTeams: false };
  }

  const first = ordered[0];
  const second = ordered[1];
  const resolvedTieAcrossTeams = Boolean(
    second &&
      Math.abs(first.currentAV - second.currentAV) <= AV_EPSILON &&
      getEffectiveSpd(first) === getEffectiveSpd(second) &&
      first.team !== second.team,
  );

  const elapsedAV = Math.max(0, first.currentAV);
  for (const unit of ordered) {
    unit.currentAV = Math.max(0, unit.currentAV - elapsedAV);
  }
  first.currentAV = 0;

  return { nextUnit: first, elapsedAV, resolvedTieAcrossTeams };
}

export function applyAvAdvance(unit: UnitState, pct: number): number {
  if (!unit.alive || pct <= 0) return 0;
  const shift = getBaseAV(unit) * (pct / 100);
  const oldAV = unit.currentAV;
  unit.currentAV = Math.max(0, unit.currentAV - shift);
  return oldAV - unit.currentAV;
}

export function applyAvPushback(unit: UnitState, pct: number): number {
  if (!unit.alive || pct <= 0) return 0;
  const shift = getBaseAV(unit) * (pct / 100);
  unit.currentAV += shift;
  return shift;
}

export function recalculateAvOnSpeedChange(
  unit: UnitState,
  oldSpd: number,
  newSpd: number,
): void {
  if (!unit.alive || oldSpd === newSpd || newSpd <= 0) return;
  unit.currentAV = Math.max(0, unit.currentAV * (oldSpd / newSpd));
}
