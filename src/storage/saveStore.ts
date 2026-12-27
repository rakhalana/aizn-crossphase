import {
  type ContentGateConfig,
  getContentGate,
  isHeroReleased,
} from '../config/contentGate';
import { CHARACTERS_BY_ID, STARTER_CHARACTER_IDS } from '../data/characters';
import { getStageByNumber } from '../data/stages';
import type { CharacterPreBattleAllocation } from '../engine/types';
import type { QualityPreset } from '../scene/ArenaScene';

export const SAVE_STORAGE_KEY = 'aizn_zero_save_v2';
export const LEGACY_SAVE_STORAGE_KEY = 'aizn_zero_save_v1';
export const SQUAD_PRESET_COUNT = 6;

export interface SquadPreset {
  id: number;
  name: string;
  squadIds: string[];
}

export interface GameSettings {
  speedMultiplier: 1 | 2;
  sfxVolume: number;
  bgmVolume: number;
  muted: boolean;
  bgmMuted: boolean;
  quality: QualityPreset;
  showCombatNumbers: boolean;
}

export interface SaveData {
  version: 2;
  unlockedCharacterIds: string[];
  clearedStages: Record<number, number>;
  shards: number;
  lastAiSquadIds: string[];
  squadPresets: SquadPreset[];
  activePresetIndex: number;
  savedStageAllocations: Record<number, Record<string, CharacterPreBattleAllocation>>;
  zeroMeridianEmblem: boolean;
  settings: GameSettings;
}

function sanitizeSquadIds(raw: unknown, validUnlocks: string[], fallbackSquad: string[]): string[] {
  const seen = new Set<string>();
  const picked: string[] = [];
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && validUnlocks.includes(id) && !seen.has(id)) {
        seen.add(id);
        picked.push(id);
        if (picked.length === 4) return picked;
      }
    }
  }
  for (const id of [...fallbackSquad, ...validUnlocks, ...STARTER_CHARACTER_IDS]) {
    if (!seen.has(id) && CHARACTERS_BY_ID[id]) {
      seen.add(id);
      picked.push(id);
      if (picked.length === 4) return picked;
    }
  }
  return picked;
}

function buildDefaultSquadPresets(baseSquad: string[]): SquadPreset[] {
  return Array.from({ length: SQUAD_PRESET_COUNT }, (_, idx) => ({
    id: idx + 1,
    name: `Team ${idx + 1}`,
    squadIds: [...baseSquad],
  }));
}

function sanitizeSquadPresets(
  raw: unknown,
  validUnlocks: string[],
  fallbackSquad: string[],
): SquadPreset[] {
  const defaults = buildDefaultSquadPresets(fallbackSquad);
  if (!Array.isArray(raw)) return defaults;

  return defaults.map((def, idx) => {
    const entry = raw[idx] as Partial<SquadPreset> | undefined;
    if (!entry || typeof entry !== 'object') return def;
    const rawName = typeof entry.name === 'string' ? entry.name.trim().slice(0, 24) : '';
    return {
      id: idx + 1,
      name: rawName.length > 0 ? rawName : def.name,
      squadIds: sanitizeSquadIds(entry.squadIds, validUnlocks, fallbackSquad),
    };
  });
}

export function createDefaultSaveData(): SaveData {
  const starter = [...STARTER_CHARACTER_IDS];
  return {
    version: 2,
    unlockedCharacterIds: [...starter],
    clearedStages: {},
    shards: 0,
    lastAiSquadIds: [...starter],
    squadPresets: buildDefaultSquadPresets(starter),
    activePresetIndex: 0,
    savedStageAllocations: {},
    zeroMeridianEmblem: false,
    settings: {
      speedMultiplier: 1,
      sfxVolume: 0.65,
      bgmVolume: 0.36,
      muted: false,
      bgmMuted: false,
      quality: 'standard',
      showCombatNumbers: false,
    },
  };
}

function sanitizeStageAllocations(
  raw: unknown,
): Record<number, Record<string, CharacterPreBattleAllocation>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<number, Record<string, CharacterPreBattleAllocation>> = {};
  for (const [stageKey, allocMap] of Object.entries(raw as Record<string, unknown>)) {
    const stageNum = Number(stageKey);
    if (!Number.isInteger(stageNum) || stageNum < 1 || stageNum > 8) continue;
    if (!allocMap || typeof allocMap !== 'object') continue;
    const cleanMap: Record<string, CharacterPreBattleAllocation> = {};
    for (const [charId, entry] of Object.entries(allocMap as Record<string, unknown>)) {
      if (!CHARACTERS_BY_ID[charId] || !entry || typeof entry !== 'object') continue;
      const e = entry as Partial<CharacterPreBattleAllocation>;
      cleanMap[charId] = {
        characterId: charId,
        skillBranch: e.skillBranch === 'A' || e.skillBranch === 'B' ? e.skillBranch : undefined,
        statTuning:
          e.statTuning === 'spd' || e.statTuning === 'atk' || e.statTuning === 'eff_res'
            ? e.statTuning
            : undefined,
        ultOverdrive: Boolean(e.ultOverdrive) || undefined,
      };
    }
    result[stageNum] = cleanMap;
  }
  return result;
}

/**
 * Pure hydration & v1 -> v2 save migrator. Preserves all v1 progress, unlocks, shards,
 * and audio settings cleanly while adding v2 fields (BGM settings, AP presets, Emblem).
 */
export function hydrateSaveData(raw: unknown): SaveData {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return fallback;

  const parsed = raw as Partial<Omit<SaveData, 'version'>> & { version?: number };
  if (parsed.version !== 1 && parsed.version !== 2) {
    return fallback;
  }

  const validUnlocks = Array.from(
    new Set([
      ...STARTER_CHARACTER_IDS,
      ...(Array.isArray(parsed.unlockedCharacterIds)
        ? parsed.unlockedCharacterIds.filter((id) => Boolean(CHARACTERS_BY_ID[id]))
        : []),
    ]),
  );

  const validSquad = sanitizeSquadIds(
    parsed.lastAiSquadIds,
    validUnlocks,
    validUnlocks.slice(0, 4),
  );

  const squadPresets = sanitizeSquadPresets(parsed.squadPresets, validUnlocks, validSquad);
  const rawActiveIdx = parsed.activePresetIndex;
  const activePresetIndex =
    typeof rawActiveIdx === 'number' &&
    Number.isInteger(rawActiveIdx) &&
    rawActiveIdx >= 0 &&
    rawActiveIdx < SQUAD_PRESET_COUNT
      ? rawActiveIdx
      : 0;

  const clearedStages: Record<number, number> =
    parsed.clearedStages && typeof parsed.clearedStages === 'object'
      ? { ...parsed.clearedStages }
      : {};

  const stage8Cleared = (clearedStages[8] ?? 0) > 0;

  return {
    version: 2,
    unlockedCharacterIds: validUnlocks,
    clearedStages,
    shards: typeof parsed.shards === 'number' && parsed.shards >= 0 ? parsed.shards : 0,
    lastAiSquadIds: validSquad,
    squadPresets,
    activePresetIndex,
    savedStageAllocations: sanitizeStageAllocations(parsed.savedStageAllocations),
    zeroMeridianEmblem: Boolean(parsed.zeroMeridianEmblem) || stage8Cleared,
    settings: {
      speedMultiplier: parsed.settings?.speedMultiplier === 2 ? 2 : 1,
      sfxVolume:
        typeof parsed.settings?.sfxVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.sfxVolume))
          : 0.65,
      bgmVolume:
        typeof parsed.settings?.bgmVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.bgmVolume))
          : 0.36,
      muted: Boolean(parsed.settings?.muted),
      bgmMuted: Boolean(parsed.settings?.bgmMuted),
      quality: parsed.settings?.quality === 'low' ? 'low' : 'standard',
      showCombatNumbers: Boolean(parsed.settings?.showCombatNumbers),
    },
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const rawV2 = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (rawV2) {
      return hydrateSaveData(JSON.parse(rawV2));
    }
    const rawV1 = window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY);
    if (rawV1) {
      const migrated = hydrateSaveData(JSON.parse(rawV1));
      persistSaveData(migrated);
      return migrated;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function setActiveSquadPreset(save: SaveData, presetIndex: number): SaveData {
  const clamped = Math.max(0, Math.min(SQUAD_PRESET_COUNT - 1, Math.floor(presetIndex)));
  const active = save.squadPresets[clamped];
  const nextSave: SaveData = {
    ...save,
    activePresetIndex: clamped,
    lastAiSquadIds: active ? [...active.squadIds] : [...save.lastAiSquadIds],
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function updateSquadPreset(
  save: SaveData,
  presetIndex: number,
  patch: { name?: string; squadIds?: string[] },
): SaveData {
  const clamped = Math.max(0, Math.min(SQUAD_PRESET_COUNT - 1, Math.floor(presetIndex)));
  const nextPresets = save.squadPresets.map((preset, idx) => {
    if (idx !== clamped) return preset;
    const cleanedName =
      typeof patch.name === 'string'
        ? patch.name.trim().slice(0, 24) || `Team ${idx + 1}`
        : preset.name;
    const cleanedSquad = patch.squadIds
      ? sanitizeSquadIds(patch.squadIds, save.unlockedCharacterIds, preset.squadIds)
      : preset.squadIds;
    return {
      ...preset,
      name: cleanedName,
      squadIds: cleanedSquad,
    };
  });

  const activeSquad =
    clamped === save.activePresetIndex ? [...nextPresets[clamped].squadIds] : save.lastAiSquadIds;

  const nextSave: SaveData = {
    ...save,
    squadPresets: nextPresets,
    lastAiSquadIds: activeSquad,
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function saveStageAllocationPreset(
  save: SaveData,
  stageNumber: number,
  squadIds: string[],
  allocations: Record<string, CharacterPreBattleAllocation>,
): SaveData {
  const activeIdx = Math.max(0, Math.min(SQUAD_PRESET_COUNT - 1, save.activePresetIndex));
  const nextPresets = save.squadPresets.map((preset, idx) =>
    idx === activeIdx ? { ...preset, squadIds: [...squadIds] } : preset,
  );
  const nextSave: SaveData = {
    ...save,
    lastAiSquadIds: [...squadIds],
    squadPresets: nextPresets,
    savedStageAllocations: {
      ...save.savedStageAllocations,
      [stageNumber]: { ...allocations },
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function unlockCharacterWithShards(
  save: SaveData,
  characterId: string,
): { nextSave: SaveData; unlocked: boolean } {
  const char = CHARACTERS_BY_ID[characterId];
  if (!char || save.unlockedCharacterIds.includes(characterId)) {
    return { nextSave: save, unlocked: false };
  }
  const cost = char.unlockShardCost ?? 0;
  if (save.shards < cost) {
    return { nextSave: save, unlocked: false };
  }

  const nextSave: SaveData = {
    ...save,
    shards: save.shards - cost,
    unlockedCharacterIds: [...save.unlockedCharacterIds, characterId],
  };
  persistSaveData(nextSave);
  return { nextSave, unlocked: true };
}

export function recordStageVictory(
  save: SaveData,
  stageNumber: number,
  gate: ContentGateConfig = getContentGate(),
): {
  nextSave: SaveData;
  shardsEarned: number;
  newlyUnlockedCharacterId: string | null;
  firstClear: boolean;
  earnedEmblem: boolean;
} {
  const stage = getStageByNumber(stageNumber);
  const prevClears = save.clearedStages[stageNumber] ?? 0;
  const firstClear = prevClears === 0;
  let shardsEarned = firstClear ? stage.firstClearShards : stage.repeatClearShards;

  const unlockedSet = new Set(save.unlockedCharacterIds);
  let newlyUnlockedCharacterId: string | null = null;
  if (
    firstClear &&
    stage.firstClearUnlockId &&
    isHeroReleased(stage.firstClearUnlockId, gate)
  ) {
    if (!unlockedSet.has(stage.firstClearUnlockId)) {
      unlockedSet.add(stage.firstClearUnlockId);
      newlyUnlockedCharacterId = stage.firstClearUnlockId;
    } else {
      // Progression & Economy Spec 2.2: +50% Shard Refund if already unlocked early via Shards
      shardsEarned += Math.round(stage.firstClearShards * 0.5);
    }
  }

  const earnedEmblem = stageNumber === 8 && !save.zeroMeridianEmblem;

  const nextSave: SaveData = {
    ...save,
    shards: save.shards + shardsEarned,
    unlockedCharacterIds: Array.from(unlockedSet),
    zeroMeridianEmblem: save.zeroMeridianEmblem || stageNumber === 8,
    clearedStages: {
      ...save.clearedStages,
      [stageNumber]: prevClears + 1,
    },
  };
  persistSaveData(nextSave);

  return {
    nextSave,
    shardsEarned,
    newlyUnlockedCharacterId,
    firstClear,
    earnedEmblem,
  };
}
