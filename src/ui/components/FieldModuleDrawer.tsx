import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { getCharacterById } from '../../data/characters';
import {
  getShortName,
  PLAIN_SKILL_BRANCH_SUMMARIES,
  PLAIN_STAT_TUNING,
} from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import {
  CHARACTER_UPGRADE_TREES,
  getAllocationCost,
  getTotalAllocationCost,
  STAT_TUNING_OPTIONS,
} from '../../data/upgrades';
import type {
  CharacterPreBattleAllocation,
  SkillBranchChoice,
  StatTuningChoice,
} from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import { CloseIcon } from '../icons/GameIcons';
import { DomainBadge, RoleBadge } from './TacticalBadges';

interface FieldModuleDrawerProps {
  squadIds: string[];
  focusedCharId: string;
  allocations: Record<string, CharacterPreBattleAllocation>;
  budget: number;
  showNumbers: boolean;
  onSelectHero: (characterId: string) => void;
  onToggleSkillBranch: (characterId: string, choice: SkillBranchChoice) => void;
  onToggleStatTuning: (characterId: string, choice: StatTuningChoice) => void;
  onToggleUltOverdrive: (characterId: string) => void;
  onClearHero: (characterId: string) => void;
  onResetAll: () => void;
  onAutoFit: () => void;
  onClose: () => void;
}

type PreviewTarget =
  | { kind: 'skill'; choice: SkillBranchChoice }
  | { kind: 'stat'; choice: StatTuningChoice }
  | { kind: 'ult' };

const STAT_CHIP_META: ReadonlyArray<{
  choice: StatTuningChoice;
  title: string;
  tag: string;
}> = [
  { choice: 'spd', title: 'Tempo', tag: '+SPD' },
  { choice: 'atk', title: 'Power', tag: '+ATK' },
  { choice: 'eff_res', title: 'Ward', tag: '+RES' },
];

/**
 * Clean, text-light contextual Field Module organizer:
 * - Top Squad Budget Strip shows all 4 heroes' slot usage & remaining shared budget at a glance.
 * - 3 visual module slots (Skill Refinement 1, Field Tuning 1, Ult Overdrive 2) with zero wall-of-text.
 * - Single concise effect preview strip at bottom updates on hover/focus/selection.
 */
export function FieldModuleDrawer({
  squadIds,
  focusedCharId,
  allocations,
  budget,
  showNumbers,
  onSelectHero,
  onToggleSkillBranch,
  onToggleStatTuning,
  onToggleUltOverdrive,
  onClearHero,
  onResetAll,
  onAutoFit,
  onClose,
}: FieldModuleDrawerProps) {
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  const focusedChar = getCharacterById(focusedCharId);
  const focusedAlloc = allocations[focusedCharId] ?? { characterId: focusedCharId };
  const focusedTree = CHARACTER_UPGRADE_TREES[focusedCharId];
  const focusedPlain = PLAIN_SKILL_BRANCH_SUMMARIES[focusedCharId];
  const isAxiom = focusedChar.faction === 'axiom';

  const usedBudget = getTotalAllocationCost(allocations);
  const remainingBudget = Math.max(0, budget - usedBudget);
  const heroCost = getAllocationCost(focusedAlloc);

  const activePreview: PreviewTarget = useMemo(() => {
    if (previewTarget) return previewTarget;
    if (focusedAlloc.ultOverdrive) return { kind: 'ult' };
    if (focusedAlloc.skillBranch) return { kind: 'skill', choice: focusedAlloc.skillBranch };
    if (focusedAlloc.statTuning) return { kind: 'stat', choice: focusedAlloc.statTuning };
    return { kind: 'skill', choice: 'A' };
  }, [previewTarget, focusedAlloc.ultOverdrive, focusedAlloc.skillBranch, focusedAlloc.statTuning]);

  const previewCopy = useMemo(() => {
    if (activePreview.kind === 'skill') {
      const branch =
        focusedTree.skillBranches.find((b) => b.choice === activePreview.choice) ??
        focusedTree.skillBranches[0];
      const text = showNumbers
        ? branch.description
        : branch.choice === 'A'
          ? focusedPlain?.A ?? branch.description
          : focusedPlain?.B ?? branch.description;
      return { title: `${branch.label} (1 Slot)`, text };
    }
    if (activePreview.kind === 'stat') {
      const text = showNumbers
        ? STAT_TUNING_OPTIONS[activePreview.choice].description
        : PLAIN_STAT_TUNING[activePreview.choice].plainSummary;
      return {
        title: `${PLAIN_STAT_TUNING[activePreview.choice].label} (1 Slot)`,
        text,
      };
    }
    const text = showNumbers
      ? focusedTree.ultOverdrive.description
      : focusedPlain?.ult ?? focusedTree.ultOverdrive.description;
    return { title: `${focusedTree.ultOverdrive.label} (2 Slots)`, text };
  }, [activePreview, focusedTree, focusedPlain, showNumbers]);

  const dividerColor = isAxiom ? PALETTE.axiom.hairline : 'rgba(207, 198, 240, 0.22)';
  const mutedTextColor = isAxiom ? PALETTE.axiom.slateMid : 'rgba(244, 240, 232, 0.76)';
  const accentColor = isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronzeLight;

  const ultNeedsMore = !focusedAlloc.ultOverdrive && remainingBudget < 2;
  const singleNeedsMore = remainingBudget < 1;

  return (
    <aside
      aria-label="Field Modules"
      className="relative z-30 flex h-full w-[min(420px,92vw)] sm:w-[min(410px,46vw)] shrink-0 flex-col overflow-hidden"
      style={{
        backgroundColor: isAxiom ? 'rgba(233, 231, 223, 0.95)' : 'rgba(27, 24, 48, 0.94)',
        color: isAxiom ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
        backdropFilter: 'blur(12px)',
        borderLeft: `2px solid ${PALETTE.crossphase.seam}`,
      }}
    >
      {/* Top Bar: Title, Shared Stage Budget Pips, Quick Actions, Close */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 px-4 py-3 lg:px-5"
        style={{ borderBottom: `1px solid ${dividerColor}` }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display truncate" style={{ fontSize: 'clamp(17px, 2.2vh, 20px)' }}>
              Field Modules
            </h2>
            <span
              className="font-mono-num font-semibold"
              style={{ fontSize: '14px', color: accentColor }}
            >
              {remainingBudget}/{budget}
            </span>
          </div>
          {/* Visual Shared Stage Budget Bar */}
          <div className="mt-1 flex items-center gap-1.5" aria-label={`${remainingBudget} of ${budget} stage slots remaining`}>
            {Array.from({ length: budget }, (_, idx) => {
              const isSpent = idx < usedBudget;
              return (
                <span
                  key={idx}
                  className="block"
                  style={{
                    width: '18px',
                    height: '5px',
                    borderRadius: '1px',
                    backgroundColor: isSpent
                      ? accentColor
                      : isAxiom
                        ? 'rgba(71, 80, 89, 0.24)'
                        : 'rgba(244, 240, 232, 0.22)',
                  }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              onAutoFit();
            }}
            className="tap-target px-2.5 py-1.5 font-semibold transition-opacity hover:opacity-90"
            style={{
              fontSize: '14px',
              backgroundColor: isAxiom ? PALETTE.axiom.cobalt : PALETTE.rite.plumSurface,
              color: PALETTE.crossphase.white,
              border: isAxiom ? 'none' : `1px solid ${PALETTE.rite.bronze}`,
              borderRadius: '3px',
            }}
          >
            Auto-Fit
          </button>

          <button
            type="button"
            disabled={usedBudget === 0}
            onClick={() => {
              soundEngine.playRiteClick();
              onResetAll();
            }}
            className="tap-target px-2.5 py-1.5 font-semibold transition-opacity"
            style={{
              fontSize: '14px',
              backgroundColor: 'transparent',
              color: isAxiom ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
              border: `1px solid ${dividerColor}`,
              borderRadius: '3px',
              opacity: usedBudget === 0 ? 0.42 : 1,
            }}
          >
            Reset
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              onClose();
            }}
            aria-label="Close Field Modules"
            className="tap-target inline-flex items-center justify-center p-1.5 opacity-85 hover:opacity-100"
            style={{ color: isAxiom ? PALETTE.axiom.graphite : PALETTE.crossphase.white }}
          >
            <CloseIcon size={19} />
          </button>
        </div>
      </div>

      {/* Cross-Squad Budget Strip: Switch hero or see who holds slots in 1 glance */}
      <div
        className="grid shrink-0 grid-cols-4 gap-1.5 px-4 py-2.5 lg:px-5"
        style={{ borderBottom: `1px solid ${dividerColor}` }}
      >
        {squadIds.map((id) => {
          const c = getCharacterById(id);
          const cost = getAllocationCost(allocations[id]);
          const active = id === focusedCharId;
          const ax = c.faction === 'axiom';
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (ax) soundEngine.playAxiomClick();
                else soundEngine.playRiteClick();
                setPreviewTarget(null);
                onSelectHero(id);
              }}
              className="tap-target flex items-center gap-1.5 px-1.5 py-1.5 text-left transition-colors"
              style={{
                backgroundColor: active
                  ? isAxiom
                    ? PALETTE.axiom.graphite
                    : PALETTE.rite.plumSurface
                  : 'transparent',
                color: active
                  ? PALETTE.crossphase.white
                  : isAxiom
                    ? PALETTE.axiom.graphite
                    : PALETTE.crossphase.white,
                border: active
                  ? `1.5px solid ${PALETTE.crossphase.seam}`
                  : `1px solid ${dividerColor}`,
                borderRadius: '4px',
              }}
            >
              <img
                src={getCharacterAvatarDataUrl(c.id)}
                alt=""
                className="h-7 w-7 shrink-0 rounded-sm object-cover object-top"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold leading-tight" style={{ fontSize: '13px' }}>
                  {getShortName(c.id, c.name)}
                </span>
                <span
                  className="block font-mono-num leading-tight"
                  style={{
                    fontSize: '13px',
                    color:
                      cost > 0
                        ? active
                          ? PALETTE.crossphase.seam
                          : accentColor
                        : active
                          ? 'rgba(244, 240, 232, 0.65)'
                          : mutedTextColor,
                  }}
                >
                  {cost > 0 ? `${cost} mod` : '0'}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Main 3-Slot Compact Configuration Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 lg:px-5 space-y-3.5">
        {/* Focused Hero Single-Line Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h3
              className={`${isAxiom ? 'font-ui font-bold' : 'font-display'} truncate`}
              style={{ fontSize: 'clamp(17px, 2.1vh, 21px)' }}
            >
              {focusedChar.name}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <DomainBadge domain={focusedChar.domain} compact />
            <RoleBadge role={focusedChar.role} />
            {heroCost > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playRiteClick();
                  onClearHero(focusedCharId);
                }}
                className="px-2 py-1 font-semibold underline underline-offset-2"
                style={{ fontSize: '13px', color: mutedTextColor, minHeight: '32px' }}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {showNumbers && (
          <div
            className="flex flex-wrap gap-3 font-mono-num"
            style={{ fontSize: '13px', color: mutedTextColor }}
          >
            <span>HP {focusedChar.stats.hp}</span>
            <span>ATK {focusedChar.stats.atk}</span>
            <span>DEF {focusedChar.stats.def}</span>
            <span>SPD {focusedChar.stats.spd}</span>
          </div>
        )}

        {/* Slot 1: Skill Refinement (1 Slot, 2-way toggle) */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between" style={{ fontSize: '14px' }}>
            <span className="font-semibold">Skill Mod</span>
            <span className="font-mono-num" style={{ color: mutedTextColor }}>
              1 Slot
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {focusedTree.skillBranches.map((branch) => {
              const selected = focusedAlloc.skillBranch === branch.choice;
              const disabled = !selected && !focusedAlloc.skillBranch && singleNeedsMore;
              return (
                <button
                  key={branch.choice}
                  type="button"
                  disabled={disabled}
                  onMouseEnter={() => setPreviewTarget({ kind: 'skill', choice: branch.choice })}
                  onFocus={() => setPreviewTarget({ kind: 'skill', choice: branch.choice })}
                  onClick={() => {
                    setPreviewTarget({ kind: 'skill', choice: branch.choice });
                    onToggleSkillBranch(focusedCharId, branch.choice);
                  }}
                  className="tap-target flex flex-col justify-between px-3 py-2.5 text-left transition-colors"
                  style={{
                    backgroundColor: selected
                      ? isAxiom
                        ? PALETTE.axiom.teal
                        : PALETTE.rite.oxblood
                      : 'transparent',
                    color: selected
                      ? PALETTE.crossphase.white
                      : isAxiom
                        ? PALETTE.axiom.graphite
                        : PALETTE.crossphase.white,
                    border: selected
                      ? `1.5px solid ${PALETTE.crossphase.seam}`
                      : `1px solid ${dividerColor}`,
                    borderRadius: isAxiom ? '3px' : '6px',
                    opacity: disabled ? 0.42 : 1,
                  }}
                >
                  <span className="font-semibold leading-snug" style={{ fontSize: '15px' }}>
                    {branch.label}
                  </span>
                  <span
                    className="mt-1 font-mono-num"
                    style={{
                      fontSize: '13px',
                      color: selected ? PALETTE.crossphase.seam : accentColor,
                    }}
                  >
                    {selected ? 'Active' : `Branch ${branch.choice}`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Slot 2: Field Tuning (1 Slot, 3 clear role chips) */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between" style={{ fontSize: '14px' }}>
            <span className="font-semibold">Field Tuning</span>
            <span className="font-mono-num" style={{ color: mutedTextColor }}>
              1 Slot
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {STAT_CHIP_META.map((item) => {
              const selected = focusedAlloc.statTuning === item.choice;
              const disabled = !selected && !focusedAlloc.statTuning && singleNeedsMore;
              return (
                <button
                  key={item.choice}
                  type="button"
                  disabled={disabled}
                  onMouseEnter={() => setPreviewTarget({ kind: 'stat', choice: item.choice })}
                  onFocus={() => setPreviewTarget({ kind: 'stat', choice: item.choice })}
                  onClick={() => {
                    setPreviewTarget({ kind: 'stat', choice: item.choice });
                    onToggleStatTuning(focusedCharId, item.choice);
                  }}
                  className="tap-target flex flex-col items-center justify-center px-2 py-2 text-center transition-colors"
                  style={{
                    backgroundColor: selected
                      ? isAxiom
                        ? PALETTE.axiom.cobalt
                        : PALETTE.rite.bronze
                      : 'transparent',
                    color: selected
                      ? PALETTE.crossphase.white
                      : isAxiom
                        ? PALETTE.axiom.graphite
                        : PALETTE.crossphase.white,
                    border: selected
                      ? `1.5px solid ${PALETTE.crossphase.seam}`
                      : `1px solid ${dividerColor}`,
                    borderRadius: isAxiom ? '3px' : '6px',
                    opacity: disabled ? 0.42 : 1,
                  }}
                >
                  <span className="font-semibold leading-tight" style={{ fontSize: '14px' }}>
                    {item.title}
                  </span>
                  <span
                    className="font-mono-num leading-tight"
                    style={{
                      fontSize: '13px',
                      color: selected ? PALETTE.crossphase.seam : mutedTextColor,
                    }}
                  >
                    {item.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Slot 3: Ultimate Overdrive (2 Slots) */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between" style={{ fontSize: '14px' }}>
            <span className="font-semibold">Ultimate Overdrive</span>
            <span className="font-mono-num" style={{ color: mutedTextColor }}>
              2 Slots
            </span>
          </div>
          <button
            type="button"
            disabled={ultNeedsMore}
            onMouseEnter={() => setPreviewTarget({ kind: 'ult' })}
            onFocus={() => setPreviewTarget({ kind: 'ult' })}
            onClick={() => {
              setPreviewTarget({ kind: 'ult' });
              onToggleUltOverdrive(focusedCharId);
            }}
            className="tap-target flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors"
            style={{
              backgroundColor: focusedAlloc.ultOverdrive
                ? PALETTE.crossphase.seamDeep
                : 'transparent',
              color: focusedAlloc.ultOverdrive
                ? PALETTE.crossphase.white
                : isAxiom
                  ? PALETTE.axiom.graphite
                  : PALETTE.crossphase.white,
              border: focusedAlloc.ultOverdrive
                ? `1.5px solid ${PALETTE.crossphase.seam}`
                : `1px solid ${dividerColor}`,
              borderRadius: isAxiom ? '3px' : '6px',
              opacity: ultNeedsMore ? 0.45 : 1,
            }}
          >
            <span className="font-semibold" style={{ fontSize: '15px' }}>
              {focusedTree.ultOverdrive.label}
            </span>
            <span
              className="font-mono-num font-semibold shrink-0"
              style={{
                fontSize: '13px',
                color: focusedAlloc.ultOverdrive ? PALETTE.crossphase.seam : accentColor,
              }}
            >
              {focusedAlloc.ultOverdrive ? 'Active' : ultNeedsMore ? 'Need 2' : '2 Slots'}
            </span>
          </button>
        </section>
      </div>

      {/* Single Concise Contextual Effect Preview Strip (Zero Wall-of-Text) */}
      <div
        className="shrink-0 px-4 py-3 lg:px-5"
        style={{
          borderTop: `1px solid ${dividerColor}`,
          backgroundColor: isAxiom ? 'rgba(223, 220, 210, 0.72)' : 'rgba(20, 19, 30, 0.64)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold truncate" style={{ fontSize: '14px', color: accentColor }}>
            {previewCopy.title}
          </span>
          {remainingBudget === 0 && (
            <span style={{ fontSize: '13px', color: mutedTextColor }}>
              Stage budget full
            </span>
          )}
        </div>
        <p className="mt-1 leading-snug" style={{ fontSize: '14px' }}>
          {previewCopy.text}
        </p>
      </div>
    </aside>
  );
}
