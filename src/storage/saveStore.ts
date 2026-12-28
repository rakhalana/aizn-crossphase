import {
  type ContentGateConfig,
  getContentGate,
  isHeroReleased,
} from '../config/contentGate';
import { CHARACTERS_BY_ID, CHARACTER_LIST, STARTER_CHARACTER_IDS } from '../data/characters';
import { getStageByNumber, STAGES } from '../data/stages';
import type { CharacterPreBattleAllocation, StatTuningChoice } from '../engine/types';
import type { QualityPreset } from '../scene/ArenaScene';

export const SAVE_STORAGE_KEY = 'aizn_zero_save_v3';
export const LEGACY_SAVE_STORAGE_KEY_V2 = 'aizn_zero_save_v2';
export const LEGACY_SAVE_STORAGE_KEY = 'aizn_zero_save_v1';
export const SQUAD_PRESET_COUNT = 6;

export const MAX_HERO_LEVEL = 30;
export const LEVEL_CAP_UPGRADE_COSTS: Record<10 | 20, number> = {
  10: 80,
  20: 140,
};
export const OVERDRIVE_UNLOCK_LEVEL = 15;
export const OVERDRIVE_UNLOCK_COST = 150;
export const TUNING_UNLOCK_LEVEL = 5;
export const FOCUS_UNLOCK_LEVEL = 10;

/**
 * Legacy 8-stage -> Arc 1 10-stage migration map (GAP-06 / GAP-15):
 * Old S1 (4-hero Axiom Yard) -> S1; Old S2..S8 -> S4..S10.
 */
export const LEGACY_STAGE_NUMBER_MAP: Record<number, number> = {
  1: 1,
  2: 4,
  3: 5,
  4: 6,
  5: 7,
  6: 8,
  7: 9,
  8: 10,
};

export interface SquadPreset {
  id: number;
  name: string;
  squadIds: string[];
}

export interface HeroProgress {
  characterId: string;
  level: number;
  xp: number;
  levelCap: 10 | 20 | 30;
  skillBranch?: 'A' | 'B';
  statTuning?: StatTuningChoice;
  ultOverdriveUnlocked: boolean;
}

export interface GameSettings {
  speedMultiplier: 1 | 2 | 3;
  autoBattle: boolean;
  sfxVolume: number;
  bgmVolume: number;
  muted: boolean;
  bgmMuted: boolean;
  quality: QualityPreset;
  showCombatNumbers: boolean;
  reduceFlash: boolean;
  reducedFx: boolean;
  language: 'id' | 'en';
}

export interface SaveData {
  version: 3;
  unlockedCharacterIds: string[];
  clearedStages: Record<number, number>;
  stageStars: Record<number, number>;
  heroProgress: Record<string, HeroProgress>;
  seenCutscenes: Record<number, boolean>;
  tutorialFlags: Record<string, boolean>;
  shards: number;
  lastAiSquadIds: string[];
  squadPresets: SquadPreset[];
  activePresetIndex: number;
  savedStageAllocations: Record<number, Record<string, CharacterPreBattleAllocation>>;
  zeroMeridianEmblem: boolean;
  settings: GameSettings;
}

export interface BattleResultSummary {
  allyKoCount: number;
  playerTurnsElapsed: number;
  reactionsTriggered: number;
  seamShellsBroken: number;
  channelsBroken: number;
}

export function xpRequiredForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_HERO_LEVEL, Math.floor(level)));
  return 100 + (clamped - 1) * 45;
}

export function createDefaultHeroProgress(characterId: string): HeroProgress {
  return {
    characterId,
    level: 1,
    xp: 0,
    levelCap: 10,
    ultOverdriveUnlocked: false,
  };
}

function buildDefaultHeroProgressMap(): Record<string, HeroProgress> {
  const map: Record<string, HeroProgress> = {};
  for (const char of CHARACTER_LIST) {
    map[char.id] = createDefaultHeroProgress(char.id);
  }
  return map;
}

function sanitizeHeroProgress(raw: unknown): Record<string, HeroProgress> {
  const result = buildDefaultHeroProgressMap();
  if (!raw || typeof raw !== 'object') return result;

  for (const [charId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!CHARACTERS_BY_ID[charId] || !entry || typeof entry !== 'object') continue;
    const e = entry as Partial<HeroProgress>;
    const levelCap: 10 | 20 | 30 =
      e.levelCap === 30 ? 30 : e.levelCap === 20 ? 20 : 10;
    const rawLevel =
      typeof e.level === 'number' && Number.isFinite(e.level) ? Math.floor(e.level) : 1;
    const level = Math.max(1, Math.min(levelCap, rawLevel));
    const rawXp = typeof e.xp === 'number' && Number.isFinite(e.xp) ? Math.floor(e.xp) : 0;
    result[charId] = {
      characterId: charId,
      level,
      xp: level >= levelCap ? 0 : Math.max(0, rawXp),
      levelCap,
      skillBranch: e.skillBranch === 'A' || e.skillBranch === 'B' ? e.skillBranch : undefined,
      statTuning:
        e.statTuning === 'spd' || e.statTuning === 'atk' || e.statTuning === 'eff_res'
          ? e.statTuning
          : undefined,
      ultOverdriveUnlocked: Boolean(e.ultOverdriveUnlocked),
    };
  }

  return result;
}

function sanitizeSquadIds(
  raw: unknown,
  validUnlocks: string[],
  fallbackSquad: string[],
): string[] {
  const seen = new Set<string>();
  const picked: string[] = [];
  const maxAllowed = Math.min(4, Math.max(1, validUnlocks.length));

  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && validUnlocks.includes(id) && !seen.has(id)) {
        seen.add(id);
        picked.push(id);
        if (picked.length === maxAllowed) return picked;
      }
    }
  }

  for (const id of [...fallbackSquad, ...validUnlocks, ...STARTER_CHARACTER_IDS]) {
    if (!seen.has(id) && validUnlocks.includes(id) && CHARACTERS_BY_ID[id]) {
      seen.add(id);
      picked.push(id);
      if (picked.length === maxAllowed) return picked;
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
    version: 3,
    unlockedCharacterIds: [...starter],
    clearedStages: {},
    stageStars: {},
    heroProgress: buildDefaultHeroProgressMap(),
    seenCutscenes: {},
    tutorialFlags: {},
    shards: 0,
    lastAiSquadIds: [...starter],
    squadPresets: buildDefaultSquadPresets(starter),
    activePresetIndex: 0,
    savedStageAllocations: {},
    zeroMeridianEmblem: false,
    settings: {
      speedMultiplier: 1,
      autoBattle: false,
      sfxVolume: 0.65,
      bgmVolume: 0.36,
      muted: false,
      bgmMuted: false,
      quality: 'standard',
      showCombatNumbers: true,
      reduceFlash: false,
      reducedFx: false,
      language: 'id',
    },
  };
}

function sanitizeStageAllocations(
  raw: unknown,
  legacyRemap: boolean,
): Record<number, Record<string, CharacterPreBattleAllocation>> {
  if (!raw || typeof raw !== 'object') return {};
  const maxStage = STAGES.length;
  const result: Record<number, Record<string, CharacterPreBattleAllocation>> = {};
  for (const [stageKey, allocMap] of Object.entries(raw as Record<string, unknown>)) {
    const rawStageNum = Number(stageKey);
    if (!Number.isInteger(rawStageNum)) continue;
    const stageNum = legacyRemap ? LEGACY_STAGE_NUMBER_MAP[rawStageNum] : rawStageNum;
    if (!stageNum || stageNum < 1 || stageNum > maxStage) continue;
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

function sanitizeNumericRecord(
  raw: unknown,
  legacyRemap: boolean,
  minVal: number,
  maxVal?: number,
): Record<number, number> {
  if (!raw || typeof raw !== 'object') return {};
  const maxStage = STAGES.length;
  const result: Record<number, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const rawKey = Number(k);
    if (!Number.isInteger(rawKey)) continue;
    const mappedKey = legacyRemap ? LEGACY_STAGE_NUMBER_MAP[rawKey] : rawKey;
    if (!mappedKey || mappedKey < 1 || mappedKey > maxStage) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const val = Math.floor(v);
    if (val < minVal) continue;
    result[mappedKey] = maxVal !== undefined ? Math.min(maxVal, val) : val;
  }
  return result;
}

function sanitizeBooleanStageRecord(raw: unknown): Record<number, boolean> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<number, boolean> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= STAGES.length && Boolean(v)) {
      result[n] = true;
    }
  }
  return result;
}

function sanitizeBooleanStringRecord(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && k.length > 0 && Boolean(v)) {
      result[k] = true;
    }
  }
  return result;
}

/**
 * Pure hydration & v1/v2 -> v3 save migrator.
 * Preserves legacy unlocks, shards, settings, and remaps old 8-stage clears to 10-stage Arc 1.
 */
export function hydrateSaveData(raw: unknown): SaveData {
  const fallback = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return fallback;

  const parsed = raw as Partial<Omit<SaveData, 'version'>> & { version?: number };
  if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3) {
    return fallback;
  }

  const isLegacy = parsed.version === 1 || parsed.version === 2;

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

  const clearedStages = sanitizeNumericRecord(parsed.clearedStages, isLegacy, 1);
  const stageStars = sanitizeNumericRecord(parsed.stageStars, false, 1, 3);
  for (const stageKey of Object.keys(clearedStages)) {
    const n = Number(stageKey);
    if (!stageStars[n]) {
      stageStars[n] = 1;
    }
  }

  const stage10Cleared = (clearedStages[10] ?? 0) > 0;
  const rawSpeed = parsed.settings?.speedMultiplier;
  const speedMultiplier: 1 | 2 | 3 = rawSpeed === 3 ? 3 : rawSpeed === 2 ? 2 : 1;

  // On v3 saves respect explicit user toggle; on v1/v2 migration upgrade default to true (GAP-05)
  const showCombatNumbers = isLegacy
    ? true
    : typeof parsed.settings?.showCombatNumbers === 'boolean'
      ? parsed.settings.showCombatNumbers
      : true;

  return {
    version: 3,
    unlockedCharacterIds: validUnlocks,
    clearedStages,
    stageStars,
    heroProgress: sanitizeHeroProgress(parsed.heroProgress),
    seenCutscenes: sanitizeBooleanStageRecord(parsed.seenCutscenes),
    tutorialFlags: sanitizeBooleanStringRecord(parsed.tutorialFlags),
    shards: typeof parsed.shards === 'number' && parsed.shards >= 0 ? Math.floor(parsed.shards) : 0,
    lastAiSquadIds: validSquad,
    squadPresets,
    activePresetIndex,
    savedStageAllocations: sanitizeStageAllocations(parsed.savedStageAllocations, isLegacy),
    zeroMeridianEmblem: Boolean(parsed.zeroMeridianEmblem) || stage10Cleared,
    settings: {
      speedMultiplier,
      autoBattle: Boolean(parsed.settings?.autoBattle),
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
      showCombatNumbers,
      reduceFlash: Boolean(parsed.settings?.reduceFlash),
      reducedFx: Boolean(parsed.settings?.reducedFx),
      language: parsed.settings?.language === 'en' ? 'en' : 'id',
    },
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const rawV3 = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (rawV3) {
      return hydrateSaveData(JSON.parse(rawV3));
    }
    const rawV2 = window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY_V2);
    if (rawV2) {
      const migrated = hydrateSaveData(JSON.parse(rawV2));
      persistSaveData(migrated);
      return migrated;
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

export function exportSaveJson(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(
  jsonText: string,
): { ok: true; data: SaveData } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Format save tidak valid.' };
    }
    const ver = (parsed as { version?: unknown }).version;
    if (ver !== 1 && ver !== 2 && ver !== 3) {
      return { ok: false, error: 'Versi save tidak dikenali.' };
    }
    const hydrated = hydrateSaveData(parsed);
    persistSaveData(hydrated);
    return { ok: true, data: hydrated };
  } catch {
    return { ok: false, error: 'JSON save rusak atau tidak dapat dibaca.' };
  }
}

export function markTutorialFlag(save: SaveData, flagId: string): SaveData {
  if (!flagId || save.tutorialFlags[flagId]) return save;
  const nextSave: SaveData = {
    ...save,
    tutorialFlags: {
      ...save.tutorialFlags,
      [flagId]: true,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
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

export function awardHeroXp(hero: HeroProgress, amount: number): HeroProgress {
  if (amount <= 0 || hero.level >= hero.levelCap) {
    return { ...hero, xp: hero.level >= hero.levelCap ? 0 : hero.xp };
  }
  let level = hero.level;
  let xp = hero.xp + Math.floor(amount);
  while (level < hero.levelCap) {
    const needed = xpRequiredForNextLevel(level);
    if (xp < needed) break;
    xp -= needed;
    level += 1;
  }
  if (level >= hero.levelCap) {
    xp = 0;
  }
  return { ...hero, level, xp };
}

export function upgradeHeroLevelCap(
  save: SaveData,
  characterId: string,
): { nextSave: SaveData; upgraded: boolean } {
  const current = save.heroProgress[characterId];
  if (!current || current.levelCap === 30 || current.level < current.levelCap) {
    return { nextSave: save, upgraded: false };
  }
  const cost = LEVEL_CAP_UPGRADE_COSTS[current.levelCap];
  if (save.shards < cost) {
    return { nextSave: save, upgraded: false };
  }
  const nextCap: 20 | 30 = current.levelCap === 10 ? 20 : 30;
  const nextSave: SaveData = {
    ...save,
    shards: save.shards - cost,
    heroProgress: {
      ...save.heroProgress,
      [characterId]: { ...current, levelCap: nextCap },
    },
  };
  persistSaveData(nextSave);
  return { nextSave, upgraded: true };
}

export function unlockHeroOverdrive(
  save: SaveData,
  characterId: string,
): { nextSave: SaveData; unlocked: boolean } {
  const current = save.heroProgress[characterId];
  if (
    !current ||
    current.ultOverdriveUnlocked ||
    current.level < OVERDRIVE_UNLOCK_LEVEL ||
    save.shards < OVERDRIVE_UNLOCK_COST
  ) {
    return { nextSave: save, unlocked: false };
  }
  const nextSave: SaveData = {
    ...save,
    shards: save.shards - OVERDRIVE_UNLOCK_COST,
    heroProgress: {
      ...save.heroProgress,
      [characterId]: { ...current, ultOverdriveUnlocked: true },
    },
  };
  persistSaveData(nextSave);
  return { nextSave, unlocked: true };
}

export function updateHeroBuild(
  save: SaveData,
  characterId: string,
  patch: { skillBranch?: 'A' | 'B'; statTuning?: StatTuningChoice },
): SaveData {
  const current = save.heroProgress[characterId];
  if (!current) return save;
  const nextHero: HeroProgress = {
    ...current,
    statTuning:
      patch.statTuning !== undefined && current.level >= TUNING_UNLOCK_LEVEL
        ? patch.statTuning
        : current.statTuning,
    skillBranch:
      patch.skillBranch !== undefined && current.level >= FOCUS_UNLOCK_LEVEL
        ? patch.skillBranch
        : current.skillBranch,
  };
  const nextSave: SaveData = {
    ...save,
    heroProgress: {
      ...save.heroProgress,
      [characterId]: nextHero,
    },
  };
  persistSaveData(nextSave);
  return nextSave;
}

export function buildAllocationsFromHeroProgress(
  save: SaveData,
  squadIds: readonly string[],
): Record<string, CharacterPreBattleAllocation> {
  const out: Record<string, CharacterPreBattleAllocation> = {};
  for (const id of squadIds) {
    const prog = save.heroProgress[id];
    if (!prog) continue;
    const alloc: CharacterPreBattleAllocation = {
      characterId: id,
      statTuning: prog.level >= TUNING_UNLOCK_LEVEL ? prog.statTuning : undefined,
      skillBranch: prog.level >= FOCUS_UNLOCK_LEVEL ? prog.skillBranch : undefined,
      ultOverdrive: prog.ultOverdriveUnlocked || undefined,
    };
    if (alloc.statTuning || alloc.skillBranch || alloc.ultOverdrive) {
      out[id] = alloc;
    }
  }
  return out;
}

export function buildHeroLevelsMap(
  save: SaveData,
  squadIds: readonly string[],
): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const id of squadIds) {
    levels[id] = save.heroProgress[id]?.level ?? 1;
  }
  return levels;
}

export function evaluateStageStars(
  stageNumber: number,
  summary?: BattleResultSummary,
): number {
  if (!summary) return 1;
  const stage = getStageByNumber(stageNumber);
  let stars = 1; // 1 star for clearing the stage

  const star2Met = (() => {
    const spec = stage.star2Target;
    if (!spec) return summary.allyKoCount === 0;
    switch (spec.kind) {
      case 'reactions':
        return summary.reactionsTriggered >= spec.target;
      case 'seam_shell':
        return summary.seamShellsBroken >= spec.target;
      case 'channel_break':
        return summary.channelsBroken >= spec.target;
      case 'survive':
        return summary.playerTurnsElapsed >= spec.target && summary.allyKoCount === 0;
      default:
        return summary.allyKoCount === 0;
    }
  })();
  if (star2Met) stars += 1;

  const turnCap = stage.star3MaxTurns ?? 12;
  if (summary.allyKoCount === 0 && summary.playerTurnsElapsed <= turnCap) {
    stars += 1;
  }

  return Math.min(3, stars);
}

export function recordStageVictory(
  save: SaveData,
  stageNumber: number,
  gate: ContentGateConfig = getContentGate(),
  summary?: BattleResultSummary,
  participatingSquadIds?: readonly string[],
): {
  nextSave: SaveData;
  shardsEarned: number;
  xpEarned: number;
  starsEarned: number;
  newlyUnlockedCharacterId: string | null;
  newlyUnlockedCharacterIds: string[];
  firstClear: boolean;
  earnedEmblem: boolean;
} {
  const stage = getStageByNumber(stageNumber);
  const prevClears = save.clearedStages[stageNumber] ?? 0;
  const firstClear = prevClears === 0;
  const shardsEarned = firstClear ? stage.firstClearShards : stage.repeatClearShards;
  const xpEarned = firstClear ? 90 + stageNumber * 25 : 45 + stageNumber * 12;
  const starsEarned = evaluateStageStars(stageNumber, summary);

  const unlockedSet = new Set(save.unlockedCharacterIds);
  const unlockCandidates = stage.firstClearUnlockIds
    ? [...stage.firstClearUnlockIds]
    : stage.firstClearUnlockId
      ? [stage.firstClearUnlockId]
      : [];

  const newlyUnlockedCharacterIds: string[] = [];
  if (firstClear) {
    for (const candidateId of unlockCandidates) {
      if (isHeroReleased(candidateId, gate) && !unlockedSet.has(candidateId)) {
        unlockedSet.add(candidateId);
        newlyUnlockedCharacterIds.push(candidateId);
      }
    }
  }

  // Grant XP to participating heroes (and initialize new unlocks cleanly)
  const squad = participatingSquadIds ?? stage.fixedSquadIds ?? save.lastAiSquadIds;
  const nextHeroProgress: Record<string, HeroProgress> = { ...save.heroProgress };
  for (const id of squad) {
    const existing = nextHeroProgress[id] ?? createDefaultHeroProgress(id);
    nextHeroProgress[id] = awardHeroXp(existing, xpEarned);
  }

  const earnedEmblem = stageNumber === 10 && !save.zeroMeridianEmblem;
  const prevStars = save.stageStars[stageNumber] ?? 0;

  const nextSave: SaveData = {
    ...save,
    shards: save.shards + shardsEarned,
    unlockedCharacterIds: Array.from(unlockedSet),
    heroProgress: nextHeroProgress,
    zeroMeridianEmblem: save.zeroMeridianEmblem || stageNumber === 10,
    clearedStages: {
      ...save.clearedStages,
      [stageNumber]: prevClears + 1,
    },
    stageStars: {
      ...save.stageStars,
      [stageNumber]: Math.max(prevStars, starsEarned),
    },
  };
  persistSaveData(nextSave);

  return {
    nextSave,
    shardsEarned,
    xpEarned,
    starsEarned,
    newlyUnlockedCharacterId: newlyUnlockedCharacterIds[0] ?? null,
    newlyUnlockedCharacterIds,
    firstClear,
    earnedEmblem,
  };
}
