import { useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  filterReleasedHeroes,
  filterReleasedSquad,
  getContentGate,
} from '../../config/contentGate';
import { CHARACTER_LIST, getCharacterById } from '../../data/characters';
import { getCombatantById } from '../../data/combatants';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import { getStageByNumber } from '../../data/stages';
import {
  buildAutoFitAllocations,
  getAllocationCost,
  getTotalAllocationCost,
} from '../../data/upgrades';
import { determineTeamResonance } from '../../engine/battleEngine';
import { isValidMixedFactionSquad } from '../../engine/draftEngine';
import { t } from '../../data/i18n';
import type {
  CharacterPreBattleAllocation,
  SkillBranchChoice,
  StatTuningChoice,
  UnitState,
} from '../../engine/types';
import { ArenaScene, type ProjectedAnchor } from '../../scene/ArenaScene';
import {
  buildAllocationsFromHeroProgress,
  SQUAD_PRESET_COUNT,
  type SaveData,
} from '../../storage/saveStore';
import { FieldModuleDrawer } from '../components/FieldModuleDrawer';
import { QuickTeamDrawer } from '../components/QuickTeamDrawer';
import { SquadFootplateOverlay } from '../components/SquadFootplateOverlay';
import { useAvatarSync } from '../hooks/useLiveAvatar';
import {
  CloseIcon,
  DiamondChevronIcon,
  EditPencilIcon,
  ModulesGridIcon,
  SquadSwapIcon,
} from '../icons/GameIcons';

interface PreBattlePrepScreenProps {
  stageNumber: number;
  enemyWaves: string[][];
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onSelectPreset: (presetIndex: number) => void;
  onUpdatePreset: (presetIndex: number, patch: { name?: string; squadIds?: string[] }) => void;
  onLaunchBattle: (
    squadIds: string[],
    allocations: Record<string, CharacterPreBattleAllocation>,
  ) => void;
  onOpenCodex: () => void;
  onBack: () => void;
}

type DrawerMode = 'none' | 'modules' | 'quick_team';

function buildSafehouseUnits(ids: string[]): UnitState[] {
  return ids.slice(0, 4).map((id, slotIndex) => {
    const def = getCharacterById(id);
    return {
      unitId: `safehouse_${slotIndex}_${def.id}`,
      characterId: def.id,
      combatantKind: def.combatantKind,
      name: def.name,
      team: 'teamA',
      slotIndex,
      faction: def.faction,
      domain: def.domain,
      role: def.role,
      passiveId: def.passiveId,
      turnCounter: 0,
      maxHp: def.stats.hp,
      hp: def.stats.hp,
      shield: 0,
      shieldTurns: 0,
      atk: def.stats.atk,
      def: def.stats.def,
      spd: def.stats.spd,
      critRate: def.stats.critRate,
      critDmg: def.stats.critDmg,
      effectHit: def.stats.effectHit,
      effectRes: def.stats.effectRes,
      energy: 0,
      currentAV: 100,
      alive: true,
      strain: 0,
      stagger: 0,
      staggerMax: 0,
      statuses: [],
      upgradeModifier: {},
    };
  });
}

/**
 * Seam Safehouse Squad Deck (Full-Bleed Formation Stage):
 * - Full-viewport 3D lineup of all 4 squad members in staggered depth perspective.
 * - Minimal chrome: top-left team name + rename, top-center 01-06 presets, top-right close.
 * - Floating projected footplates under each hero + on-demand Quick Edit & Field Modules drawers.
 * - Field Modules reset cleanly for every stage entry.
 */
export function PreBattlePrepScreen({
  stageNumber,
  enemyWaves,
  saveData,
  contentGate,
  onSelectPreset,
  onUpdatePreset,
  onLaunchBattle,
  onOpenCodex,
  onBack,
}: PreBattlePrepScreenProps) {
  useAvatarSync();

  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const lang = saveData.settings.language;
  const stage = getStageByNumber(stageNumber);
  const budget = stage.allocationPoints;
  const showNumbers = saveData.settings.showCombatNumbers;
  const isFixedSquadStage = Boolean(stage.fixedSquadIds && stage.fixedSquadIds.length > 0);

  const unlockedChars = useMemo(
    () =>
      filterReleasedHeroes(
        CHARACTER_LIST.filter((c) => saveData.unlockedCharacterIds.includes(c.id)),
        gate,
      ),
    [saveData.unlockedCharacterIds, gate],
  );

  const activePresetIndex = Math.max(
    0,
    Math.min(SQUAD_PRESET_COUNT - 1, saveData.activePresetIndex),
  );
  const activePreset = saveData.squadPresets[activePresetIndex] ?? {
    id: activePresetIndex + 1,
    name: `Team ${activePresetIndex + 1}`,
    squadIds: unlockedChars.slice(0, 4).map((c) => c.id),
  };
  const squadIds = useMemo(() => {
    if (stage.fixedSquadIds) {
      return filterReleasedSquad(stage.fixedSquadIds, gate, stage.fixedSquadIds.length);
    }
    return filterReleasedSquad(activePreset.squadIds, gate);
  }, [stage.fixedSquadIds, activePreset.squadIds, gate]);

  // Seed allocations from permanent Hero Build progression (saveData.heroProgress)
  const [allocations, setAllocations] = useState<Record<string, CharacterPreBattleAllocation>>(() =>
    buildAllocationsFromHeroProgress(saveData, squadIds),
  );
  const [focusedSlotIndex, setFocusedSlotIndex] = useState<number>(0);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('none');
  const [intelOpen, setIntelOpen] = useState<boolean>(false);
  const [editingName, setEditingName] = useState<boolean>(false);
  const [nameDraft, setNameDraft] = useState<string>(activePreset.name);
  const [projections, setProjections] = useState<Record<string, ProjectedAnchor>>({});

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaScene | null>(null);
  const squadIdsRef = useRef<string[]>(squadIds);
  const drawerModeRef = useRef<DrawerMode>(drawerMode);
  squadIdsRef.current = squadIds;
  drawerModeRef.current = drawerMode;

  const safehouseUnits = useMemo(() => buildSafehouseUnits(squadIds), [squadIds]);
  const unitIds = useMemo(() => safehouseUnits.map((u) => u.unitId), [safehouseUnits]);

  // Re-sync from permanent Hero Build when entering a stage or squad changes
  useEffect(() => {
    setAllocations(buildAllocationsFromHeroProgress(saveData, squadIds));
  }, [stageNumber, saveData.heroProgress, squadIds]);

  // Sync rename draft when switching presets
  useEffect(() => {
    setEditingName(false);
    setNameDraft(activePreset.name);
  }, [activePresetIndex, activePreset.name]);

  // Close open drawers/popovers on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingName) {
          setEditingName(false);
          setNameDraft(activePreset.name);
        } else if (drawerMode !== 'none') {
          setDrawerMode('none');
        } else if (intelOpen) {
          setIntelOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerMode, editingName, intelOpen, activePreset.name]);

  // Mount persistent WebGL Safehouse stage (does not tear down on hero swaps/preset switches)
  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;

    const scene = new ArenaScene(
      container,
      {
        onProjectionsUpdated: (anchors) => {
          setProjections(anchors);
        },
        onUnitClick: (clickedUnitId) => {
          const match = /^safehouse_(\d+)_(.+)$/.exec(clickedUnitId);
          if (!match) return;
          const slotIdx = Number(match[1]);
          const charId = match[2];
          if (!squadIdsRef.current.includes(charId)) return;
          const def = getCharacterById(charId);
          if (def.faction === 'axiom') soundEngine.playAxiomClick();
          else soundEngine.playRiteClick();
          setFocusedSlotIndex(slotIdx);
          if (drawerModeRef.current === 'none') {
            setDrawerMode('modules');
          }
        },
      },
      saveData.settings.quality,
      'safehouse',
    );
    sceneRef.current = scene;
    scene.syncUnits(buildSafehouseUnits(squadIdsRef.current), null);
    scene.applySquadLineupFormation();
    scene.focusSquadLineup(true);

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [saveData.settings.quality]);

  // Update 3D actors in place when squad composition changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.syncUnits(safehouseUnits, null);
    scene.applySquadLineupFormation();
  }, [safehouseUnits]);

  // Smoothly frame wide 4-hero formation or focused hero when Field Module drawer opens
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (drawerMode === 'modules') {
      scene.focusSquadSlot(focusedSlotIndex);
    } else {
      scene.focusSquadLineup(false);
    }
  }, [drawerMode, focusedSlotIndex]);

  const focusedCharId = squadIds[focusedSlotIndex] ?? squadIds[0] ?? 'kaelen';
  const usedBudget = getTotalAllocationCost(allocations);
  const remainingBudget = Math.max(0, budget - usedBudget);
  const resonance = useMemo(() => determineTeamResonance(squadIds, 'teamA'), [squadIds]);
  const mixedFactionValid =
    !stage.requireMixedFactions || isValidMixedFactionSquad(squadIds);

  const uniqueEnemies = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const wave of enemyWaves) {
      for (const id of wave) {
        if (!seen.has(id)) {
          seen.add(id);
          list.push(id);
        }
      }
    }
    return list;
  }, [enemyWaves]);

  const handleCyclePreset = (delta: -1 | 1) => {
    soundEngine.playAxiomClick();
    const nextIdx = (activePresetIndex + delta + SQUAD_PRESET_COUNT) % SQUAD_PRESET_COUNT;
    onSelectPreset(nextIdx);
  };

  const handleCommitPresetName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed.length > 0 && trimmed !== activePreset.name) {
      onUpdatePreset(activePresetIndex, { name: trimmed });
    } else {
      setNameDraft(activePreset.name);
    }
    setEditingName(false);
  };

  const handleAssignCharacterToSlot = (characterId: string, slotIndex: number) => {
    const existingIdx = squadIds.indexOf(characterId);
    const next = [...squadIds];
    if (existingIdx === slotIndex) return;
    if (existingIdx >= 0) {
      // Reorder positions inside current squad
      const displaced = next[slotIndex];
      next[slotIndex] = characterId;
      next[existingIdx] = displaced;
    } else {
      next[slotIndex] = characterId;
    }
    onUpdatePreset(activePresetIndex, { squadIds: next });
    setFocusedSlotIndex(slotIndex);
  };

  const toggleSkillBranch = (charId: string, choice: SkillBranchChoice) => {
    const char = getCharacterById(charId);
    setAllocations((prev) => {
      const cur = prev[charId] ?? { characterId: charId };
      const removing = cur.skillBranch === choice;
      const nextEntry: CharacterPreBattleAllocation = {
        ...cur,
        skillBranch: removing ? undefined : choice,
      };
      const delta = getAllocationCost(nextEntry) - getAllocationCost(cur);
      const currentRemaining = Math.max(0, budget - getTotalAllocationCost(prev));
      if (delta > currentRemaining) return prev;
      if (char.faction === 'axiom') soundEngine.playAxiomClick();
      else soundEngine.playRiteClick();
      return { ...prev, [charId]: nextEntry };
    });
  };

  const toggleStatTuning = (charId: string, choice: StatTuningChoice) => {
    const char = getCharacterById(charId);
    setAllocations((prev) => {
      const cur = prev[charId] ?? { characterId: charId };
      const removing = cur.statTuning === choice;
      const nextEntry: CharacterPreBattleAllocation = {
        ...cur,
        statTuning: removing ? undefined : choice,
      };
      const delta = getAllocationCost(nextEntry) - getAllocationCost(cur);
      const currentRemaining = Math.max(0, budget - getTotalAllocationCost(prev));
      if (delta > currentRemaining) return prev;
      if (char.faction === 'axiom') soundEngine.playAxiomClick();
      else soundEngine.playRiteClick();
      return { ...prev, [charId]: nextEntry };
    });
  };

  const toggleUltOverdrive = (charId: string) => {
    const char = getCharacterById(charId);
    setAllocations((prev) => {
      const cur = prev[charId] ?? { characterId: charId };
      const nextEntry: CharacterPreBattleAllocation = {
        ...cur,
        ultOverdrive: !cur.ultOverdrive,
      };
      const delta = getAllocationCost(nextEntry) - getAllocationCost(cur);
      const currentRemaining = Math.max(0, budget - getTotalAllocationCost(prev));
      if (delta > currentRemaining) return prev;
      if (char.faction === 'axiom') soundEngine.playAxiomClick();
      else soundEngine.playRiteClick();
      return { ...prev, [charId]: nextEntry };
    });
  };

  const clearHeroModules = (charId: string) => {
    setAllocations((prev) => {
      const copy = { ...prev };
      delete copy[charId];
      return copy;
    });
  };

  const handleSelectHeroFromFootplate = (charId: string, slotIdx: number) => {
    const def = getCharacterById(charId);
    if (def.faction === 'axiom') soundEngine.playAxiomClick();
    else soundEngine.playRiteClick();
    setFocusedSlotIndex(slotIdx);
    if (drawerMode === 'none') {
      setDrawerMode('modules');
    }
  };

  const resonanceLabel =
    resonance === 'cross_phase'
      ? 'Cross-Phase'
      : resonance === 'axiom_overclock'
        ? 'Axiom Overclock'
        : 'Crimson Litany';

  return (
    <div
      className="relative flex h-full w-full overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Full-Bleed 3D Seam Safehouse Formation Stage */}
      <div ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Subtle Top & Bottom Edge Legibility Scrims (Zero Solid Walls) */}
      <div className="hud-scrim-top pointer-events-none absolute inset-x-0 top-0 z-10 h-[16%]" />
      <div className="hud-scrim-bottom pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[24%]" />

      {/* Floating 3D-Projected Footplates Beneath Each Standing Hero */}
      <SquadFootplateOverlay
        squadIds={squadIds}
        unitIds={unitIds}
        projections={projections}
        allocations={allocations}
        focusedCharId={focusedCharId}
        drawerOpen={drawerMode !== 'none'}
        onSelectHero={handleSelectHeroFromFootplate}
      />

      {/* Main Minimalist HUD Layer */}
      <div className="pointer-events-none relative z-20 flex flex-1 flex-col justify-between p-3 sm:p-5 lg:p-6 min-w-0">
        {/* Top Bar: Team Name (Left) | 01-06 Preset Strip (Center) | Codex + Close X (Right) */}
        <header className="pointer-events-auto relative flex items-center justify-between gap-2">
          {/* Top-Left: Team Name + Inline Rename + Compact Stage Subtitle */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="block h-8 w-[3px] shrink-0"
              style={{ backgroundColor: PALETTE.rite.bronzeLight }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {gate.allowSquadPresets && editingName ? (
                  <input
                    type="text"
                    value={nameDraft}
                    maxLength={24}
                    autoFocus
                    onChange={(e) => setNameDraft(e.target.value)}
                    onBlur={handleCommitPresetName}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitPresetName();
                      if (e.key === 'Escape') {
                        setEditingName(false);
                        setNameDraft(activePreset.name);
                      }
                    }}
                    aria-label="Edit team name"
                    className="w-36 sm:w-44 px-2 py-0.5 font-display outline-none"
                    style={{
                      fontSize: 'clamp(16px, 2vh, 20px)',
                      backgroundColor: 'rgba(20, 19, 30, 0.88)',
                      color: PALETTE.crossphase.white,
                      borderBottom: `2px solid ${PALETTE.crossphase.seam}`,
                    }}
                  />
                ) : (
                  <>
                    <h1
                      className="font-display hud-text-shadow truncate"
                      style={{
                        fontSize: 'clamp(16px, 2.1vh, 21px)',
                        color: PALETTE.crossphase.white,
                      }}
                    >
                      {gate.allowSquadPresets ? activePreset.name : 'Safehouse'}
                    </h1>
                    {gate.allowSquadPresets && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playAxiomClick();
                          setNameDraft(activePreset.name);
                          setEditingName(true);
                        }}
                        aria-label="Rename team"
                        className="tap-target inline-flex items-center justify-center p-1 opacity-80 hover:opacity-100 transition-opacity"
                        style={{ color: PALETTE.crossphase.white, minWidth: '34px', minHeight: '34px' }}
                      >
                        <EditPencilIcon size={15} />
                      </button>
                    )}
                  </>
                )}
              </div>
              <div
                className="hud-text-shadow truncate"
                style={{
                  fontSize: 'clamp(13px, 1.45vh, 14px)',
                  color: PALETTE.crossphase.seam,
                }}
              >
                Stage {stageNumber} - {stage.name}
              </div>
            </div>
          </div>

          {/* Top-Center: Numbered Team Preset Strip (01 - 06), hidden while squad <= 4 */}
          {gate.allowSquadPresets && (
            <nav
              aria-label="Team Presets"
              className="hidden md:flex items-center gap-1 lg:gap-2"
            >
              {saveData.squadPresets.map((preset, idx) => {
                const isActive = idx === activePresetIndex;
                const numLabel = `0${idx + 1}`;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      onSelectPreset(idx);
                    }}
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={`${preset.name} (Preset ${numLabel})`}
                    className="tap-target relative inline-flex items-center justify-center gap-1 px-3 py-1.5 font-mono-num transition-opacity"
                    style={{
                      fontSize: isActive ? 'clamp(18px, 2.3vh, 22px)' : 'clamp(15px, 1.9vh, 18px)',
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? PALETTE.crossphase.white : 'rgba(244, 240, 232, 0.54)',
                      borderBottom: isActive
                        ? `2.5px solid ${PALETTE.crossphase.white}`
                        : '2.5px solid transparent',
                    }}
                  >
                    {isActive && (
                      <span
                        className="inline-block h-2 w-2 rotate-45"
                        style={{ backgroundColor: PALETTE.crossphase.seam }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="hud-text-shadow">{numLabel}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Top-Right: Compact Codex + Close X (Return to Map) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playRiteClick();
                onOpenCodex();
              }}
              className="tap-target hud-text-shadow px-3 py-1.5 font-semibold opacity-90 hover:opacity-100 transition-opacity"
              style={{
                fontSize: '15px',
                color: PALETTE.rite.bronzeLight,
                borderBottom: '1.5px solid rgba(214, 181, 119, 0.45)',
              }}
            >
              Codex
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playAxiomClick();
                onBack();
              }}
              aria-label="Back to Zero-Meridian Map"
              className="tap-target inline-flex items-center justify-center p-2 opacity-90 hover:opacity-100 transition-opacity"
              style={{ color: PALETTE.crossphase.white }}
            >
              <CloseIcon size={24} />
            </button>
          </div>
        </header>

        {/* Compact Mobile Preset Strip (visible below md breakpoint) */}
        {gate.allowSquadPresets && (
          <nav
            aria-label="Team Presets"
            className="pointer-events-auto flex md:hidden items-center justify-center gap-1 pt-1"
          >
            {saveData.squadPresets.map((preset, idx) => {
              const isActive = idx === activePresetIndex;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playAxiomClick();
                    onSelectPreset(idx);
                  }}
                  aria-current={isActive ? 'true' : undefined}
                  className="tap-target px-2.5 py-1 font-mono-num"
                  style={{
                    fontSize: '14px',
                    fontWeight: isActive ? 600 : 500,
                    color: isActive ? PALETTE.crossphase.white : 'rgba(244, 240, 232, 0.56)',
                    borderBottom: isActive
                      ? `2px solid ${PALETTE.crossphase.seam}`
                      : '2px solid transparent',
                  }}
                >
                  0{idx + 1}
                </button>
              );
            })}
          </nav>
        )}

        {/* Mid-Edge Preset Cycle Arrows (visible on clean overview stage) */}
        {gate.allowSquadPresets && drawerMode === 'none' && (
          <>
            <button
              type="button"
              onClick={() => handleCyclePreset(-1)}
              aria-label="Previous team preset"
              className="tap-target pointer-events-auto absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center p-2 opacity-80 hover:opacity-100 transition-opacity"
              style={{ color: PALETTE.crossphase.white }}
            >
              <DiamondChevronIcon direction="left" size={30} />
            </button>

            <button
              type="button"
              onClick={() => handleCyclePreset(1)}
              aria-label="Next team preset"
              className="tap-target pointer-events-auto absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center p-2 opacity-80 hover:opacity-100 transition-opacity"
              style={{ color: PALETTE.crossphase.white }}
            >
              <DiamondChevronIcon direction="right" size={30} />
            </button>
          </>
        )}

        {/* Bottom Bar: Compact Recon/Resonance Chip (Left) + Clean Action Pills (Right) */}
        <footer className="pointer-events-auto relative flex flex-wrap items-end justify-between gap-3">
          {/* Bottom-Left: Minimal Resonance & On-Demand Enemy Intel Toggle */}
          <div className="relative">
            {intelOpen && (
              <div
                className="mb-2 w-64 p-3 space-y-1.5"
                style={{
                  backgroundColor: 'rgba(20, 19, 30, 0.92)',
                  border: `1px solid ${PALETTE.rite.bronze}`,
                  borderRadius: '6px',
                }}
              >
                <div
                  className="font-semibold"
                  style={{ fontSize: '14px', color: PALETTE.rite.bronzeLight }}
                >
                  Enemy Recon ({enemyWaves.length === 1 ? '1 Wave' : `${enemyWaves.length} Waves`})
                </div>
                <div className="flex flex-wrap gap-x-2 gap-y-1" style={{ fontSize: '14px' }}>
                  {uniqueEnemies.map((eid, idx) => {
                    const eDef = getCombatantById(eid);
                    return (
                      <span key={eid}>
                        {getShortName(eid, eDef.name)}
                        {idx < uniqueEnemies.length - 1 ? ',' : ''}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playRiteClick();
                setIntelOpen((v) => !v);
              }}
              className="tap-target inline-flex items-center gap-2.5 px-3.5 py-2 transition-colors"
              style={{
                backgroundColor: 'rgba(20, 19, 30, 0.72)',
                border: `1px solid ${intelOpen ? PALETTE.crossphase.seam : 'rgba(207, 198, 240, 0.28)'}`,
                borderRadius: '9999px',
                fontSize: '14px',
              }}
            >
              {gate.allowTeamBonusUi && (
                <>
                  <span style={{ color: PALETTE.crossphase.seam, fontWeight: 600 }}>
                    {resonanceLabel}
                  </span>
                  <span style={{ color: 'rgba(244, 240, 232, 0.45)' }}>|</span>
                </>
              )}
              <span style={{ color: PALETTE.rite.bronzeLight }}>
                {enemyWaves.length === 1 ? '1 Wave' : `${enemyWaves.length} Waves`}
              </span>
            </button>
          </div>

          {/* Bottom-Right: Clean Pill Controls (Quick Edit, Build Modules, Deploy) */}
          {drawerMode === 'none' && (
            <div className="flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
              {isFixedSquadStage && (
                <span
                  className="px-3 py-1.5 font-semibold"
                  style={{
                    fontSize: '13px',
                    backgroundColor: 'rgba(20, 19, 30, 0.85)',
                    color: PALETTE.crossphase.seam,
                    border: `1px solid ${PALETTE.crossphase.seam}`,
                    borderRadius: '9999px',
                  }}
                >
                  {t(lang, 'prep.fixedSquad')} ({squadIds.length})
                </span>
              )}

              {!mixedFactionValid && (
                <span
                  className="px-3 py-1.5 font-semibold"
                  style={{
                    fontSize: '13px',
                    backgroundColor: PALETTE.semantic.hpDanger,
                    color: PALETTE.crossphase.white,
                    borderRadius: '9999px',
                  }}
                >
                  {t(lang, 'prep.mixedRequired')}
                </span>
              )}

              {gate.allowSquadPresets && !isFixedSquadStage && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playAxiomClick();
                    setIntelOpen(false);
                    setDrawerMode('quick_team');
                  }}
                  className="tap-target inline-flex items-center gap-2 px-5 py-2.5 font-semibold transition-transform hover:-translate-y-0.5"
                  style={{
                    fontSize: 'clamp(14px, 1.75vh, 16px)',
                    backgroundColor: PALETTE.axiom.porcelain,
                    color: PALETTE.axiom.graphite,
                    borderRadius: '9999px',
                    boxShadow: '0 4px 16px rgba(10, 9, 18, 0.4)',
                  }}
                >
                  <SquadSwapIcon size={17} color={PALETTE.axiom.graphite} />
                  <span>Quick Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playRiteClick();
                  setIntelOpen(false);
                  setDrawerMode('modules');
                }}
                className="tap-target inline-flex items-center gap-2 px-5 py-2.5 font-semibold transition-transform hover:-translate-y-0.5"
                style={{
                  fontSize: 'clamp(14px, 1.75vh, 16px)',
                  backgroundColor: 'rgba(27, 24, 48, 0.88)',
                  color: PALETTE.crossphase.white,
                  border: `1.5px solid ${
                    usedBudget > 0 ? PALETTE.crossphase.seam : PALETTE.rite.bronze
                  }`,
                  borderRadius: '9999px',
                  boxShadow: '0 4px 16px rgba(10, 9, 18, 0.4)',
                }}
              >
                <ModulesGridIcon
                  size={17}
                  color={usedBudget > 0 ? PALETTE.crossphase.seam : PALETTE.rite.bronzeLight}
                />
                <span>{t(lang, 'prep.build')}</span>
                <span
                  className="font-mono-num"
                  style={{
                    fontSize: '14px',
                    color: remainingBudget > 0 ? PALETTE.rite.bronzeLight : PALETTE.crossphase.seam,
                  }}
                >
                  {usedBudget}/{budget}
                </span>
              </button>

              <button
                type="button"
                disabled={!mixedFactionValid}
                onClick={() => {
                  if (!mixedFactionValid) return;
                  soundEngine.playSeamWipe();
                  onLaunchBattle(squadIds, allocations);
                }}
                className="tap-target inline-flex items-center justify-center px-6 sm:px-7 py-2.5 font-display transition-transform hover:-translate-y-0.5"
                style={{
                  fontSize: 'clamp(15px, 1.9vh, 18px)',
                  backgroundColor: mixedFactionValid
                    ? PALETTE.axiom.teal
                    : PALETTE.axiom.slateMid,
                  color: PALETTE.crossphase.white,
                  border: `1.5px solid ${PALETTE.crossphase.seam}`,
                  borderRadius: '9999px',
                  opacity: mixedFactionValid ? 1 : 0.55,
                  cursor: mixedFactionValid ? 'pointer' : 'not-allowed',
                  boxShadow: '0 4px 18px rgba(10, 9, 18, 0.45)',
                }}
              >
                {t(lang, 'nav.deploy')}
              </button>
            </div>
          )}
        </footer>
      </div>

      {/* Contextual Right Drawers (Zero Permanent Wall Clutter) */}
      {drawerMode === 'modules' && (
        <FieldModuleDrawer
          squadIds={squadIds}
          focusedCharId={focusedCharId}
          allocations={allocations}
          budget={budget}
          showNumbers={showNumbers}
          onSelectHero={(charId) => {
            const idx = squadIds.indexOf(charId);
            if (idx >= 0) setFocusedSlotIndex(idx);
          }}
          onToggleSkillBranch={toggleSkillBranch}
          onToggleStatTuning={toggleStatTuning}
          onToggleUltOverdrive={toggleUltOverdrive}
          onClearHero={clearHeroModules}
          onResetAll={() => setAllocations({})}
          onAutoFit={() => setAllocations(buildAutoFitAllocations(squadIds, budget))}
          onClose={() => setDrawerMode('none')}
        />
      )}

      {gate.allowSquadPresets && drawerMode === 'quick_team' && (
        <QuickTeamDrawer
          presetName={activePreset.name}
          squadIds={squadIds}
          selectedSlotIndex={focusedSlotIndex}
          unlockedChars={unlockedChars}
          resonance={resonance}
          onSelectSlot={(idx) => setFocusedSlotIndex(idx)}
          onAssignCharacterToSlot={handleAssignCharacterToSlot}
          onOpenCodex={onOpenCodex}
          onClose={() => setDrawerMode('none')}
        />
      )}
    </div>
  );
}
