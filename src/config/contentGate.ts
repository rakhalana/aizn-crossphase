import { CHARACTER_LIST } from '../data/characters';
import { STAGES } from '../data/stages';

/**
 * Single source of truth for playable content visibility across phases.
 * Unreleased heroes, stages, and modes stay hidden from player UI while
 * save data for those items remains intact in storage.
 */
export const RELEASED_HERO_IDS: readonly string[] = ['kaelen', 'sera', 'lyra', 'dante'];
export const RELEASED_STAGE_NUMBERS: readonly number[] = [1, 2, 3];

export interface ContentGateConfig {
  unlockAll: boolean;
  releasedHeroIds: readonly string[];
  releasedStageNumbers: readonly number[];
  allowQuickSkirmish: boolean;
  allowLocalDraft: boolean;
  allowSquadPresets: boolean;
  allowTeamBonusUi: boolean;
  allowShardHeroUnlock: boolean;
}

export interface ContentGateOverride {
  unlockAll?: boolean;
  search?: string;
  isDev?: boolean;
}

function hasUnlockAllQuery(search: string): boolean {
  const params = new URLSearchParams(search);
  const raw = params.get('unlockAll')?.trim().toLowerCase();
  return raw === '1' || raw === 'true';
}

export function resolveContentGate(override?: ContentGateOverride): ContentGateConfig {
  const isDev =
    override?.isDev ??
    Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
  const search =
    override?.search ??
    (typeof window !== 'undefined' && window.location ? window.location.search : '');

  const unlockAll = override?.unlockAll ?? (isDev && hasUnlockAllQuery(search));

  if (unlockAll) {
    return {
      unlockAll: true,
      releasedHeroIds: CHARACTER_LIST.map((c) => c.id),
      releasedStageNumbers: STAGES.map((s) => s.stageNumber),
      allowQuickSkirmish: true,
      allowLocalDraft: true,
      allowSquadPresets: true,
      allowTeamBonusUi: true,
      allowShardHeroUnlock: false,
    };
  }

  return {
    unlockAll: false,
    releasedHeroIds: RELEASED_HERO_IDS,
    releasedStageNumbers: RELEASED_STAGE_NUMBERS,
    allowQuickSkirmish: false,
    allowLocalDraft: false,
    allowSquadPresets: false,
    allowTeamBonusUi: false,
    allowShardHeroUnlock: false,
  };
}

export function getContentGate(): ContentGateConfig {
  return resolveContentGate();
}

export function isHeroReleased(
  heroId: string,
  gate: ContentGateConfig = getContentGate(),
): boolean {
  return gate.unlockAll || gate.releasedHeroIds.includes(heroId);
}

export function isStageReleased(
  stageNumber: number,
  gate: ContentGateConfig = getContentGate(),
): boolean {
  return gate.unlockAll || gate.releasedStageNumbers.includes(stageNumber);
}

export function filterReleasedHeroes<T extends { id: string }>(
  heroes: readonly T[],
  gate: ContentGateConfig = getContentGate(),
): T[] {
  if (gate.unlockAll) return [...heroes];
  const allowed = new Set(gate.releasedHeroIds);
  return heroes.filter((h) => allowed.has(h.id));
}

export function filterReleasedStages<T extends { stageNumber: number }>(
  stages: readonly T[],
  gate: ContentGateConfig = getContentGate(),
): T[] {
  if (gate.unlockAll) return [...stages];
  const allowed = new Set(gate.releasedStageNumbers);
  return stages.filter((s) => allowed.has(s.stageNumber));
}

/**
 * Ensures active squad display/launch only uses released heroes (zero placeholders),
 * without altering the player's stored save data.
 */
export function filterReleasedSquad(
  squadIds: readonly string[],
  gate: ContentGateConfig = getContentGate(),
  maxSlots = 4,
): string[] {
  const cap = Math.max(1, Math.min(4, maxSlots));
  const seen = new Set<string>();
  const picked: string[] = [];

  for (const id of squadIds) {
    if (isHeroReleased(id, gate) && !seen.has(id)) {
      seen.add(id);
      picked.push(id);
      if (picked.length === cap) return picked;
    }
  }

  for (const id of gate.releasedHeroIds) {
    if (!seen.has(id)) {
      seen.add(id);
      picked.push(id);
      if (picked.length === cap) return picked;
    }
  }

  return picked;
}
