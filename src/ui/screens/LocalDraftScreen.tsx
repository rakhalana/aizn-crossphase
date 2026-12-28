import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { CHARACTER_LIST, getCharacterById } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import { determineTeamResonance } from '../../engine/battleEngine';
import {
  applyDraftSelection,
  createDraftState,
  type DraftState,
  getAvailableDraftCharacterIds,
  getCurrentDraftStep,
  swapDraftTeamSlots,
} from '../../engine/draftEngine';
import type { TeamId, TeamResonanceKind } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import { DomainBadge, FactionBadge, RoleBadge } from '../components/TacticalBadges';
import { useAvatarSync } from '../hooks/useLiveAvatar';

interface LocalDraftScreenProps {
  onLaunchLocalBattle: (teamAIds: string[], teamBIds: string[]) => void;
  onBack: () => void;
}

const RESONANCE_PLAIN: Record<TeamResonanceKind, string> = {
  cross_phase: 'Cross-Phase (Mixed)',
  axiom_overclock: 'Axiom Overclock',
  crimson_litany: 'Crimson Litany',
};

/**
 * Local 4v4 Alternating Ban & Pick Draft Screen (Dual-Dialect Styling, Zero Tailwind Defaults).
 */
export function LocalDraftScreen({
  onLaunchLocalBattle,
  onBack,
}: LocalDraftScreenProps) {
  useAvatarSync();

  const [draft, setDraft] = useState<DraftState>(() => createDraftState('teamA'));
  const [focusedCharId, setFocusedCharId] = useState<string>(CHARACTER_LIST[0].id);
  const [swapSelection, setSwapSelection] = useState<{
    team: TeamId;
    slotIdx: number;
  } | null>(null);

  const currentStep = getCurrentDraftStep(draft);
  const availableIds = useMemo(() => getAvailableDraftCharacterIds(draft), [draft]);
  const focusedChar = getCharacterById(focusedCharId);
  const canConfirmFocused =
    draft.phase === 'drafting' && availableIds.includes(focusedCharId);

  const teamAResonance = useMemo(
    () => (draft.teamAPicks.length === 4 ? determineTeamResonance(draft.teamAPicks, 'teamA') : null),
    [draft.teamAPicks],
  );
  const teamBResonance = useMemo(
    () => (draft.teamBPicks.length === 4 ? determineTeamResonance(draft.teamBPicks, 'teamB') : null),
    [draft.teamBPicks],
  );

  const teamABan = draft.bannedIds[0] ?? null;
  const teamBBan = draft.bannedIds[1] ?? null;

  const handleConfirmSelection = () => {
    if (!canConfirmFocused || !currentStep) return;
    if (currentStep.team === 'teamA') soundEngine.playAxiomClick();
    else soundEngine.playRiteClick();

    const next = applyDraftSelection(draft, focusedCharId);
    setDraft(next);
    const nextAvail = getAvailableDraftCharacterIds(next);
    if (nextAvail.length > 0 && !nextAvail.includes(focusedCharId)) {
      setFocusedCharId(nextAvail[0]);
    }
  };

  const handleSlotTap = (team: TeamId, slotIdx: number) => {
    if (draft.phase !== 'ready') return;
    if (!swapSelection) {
      setSwapSelection({ team, slotIdx });
      return;
    }
    if (swapSelection.team === team && swapSelection.slotIdx !== slotIdx) {
      soundEngine.playAxiomClick();
      setDraft((prev) => swapDraftTeamSlots(prev, team, swapSelection.slotIdx, slotIdx));
    }
    setSwapSelection(null);
  };

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Top Bar */}
      <header
        className="flex shrink-0 items-center justify-between gap-3 px-4 sm:px-6 py-3"
        style={{
          backgroundColor: PALETTE.rite.ink,
          borderBottom: '1px solid rgba(207, 198, 240, 0.24)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              onBack();
            }}
            className="tap-target px-4 py-2 font-semibold"
            style={{
              fontSize: '14px',
              backgroundColor: PALETTE.axiom.porcelain,
              color: PALETTE.axiom.graphite,
              borderRadius: '3px',
            }}
          >
            Back
          </button>
          <div>
            <h1 className="font-display" style={{ fontSize: 'clamp(18px, 2.3vh, 24px)' }}>
              Simulasi Jangkar Silang (4v4 Draft)
            </h1>
            <p style={{ fontSize: '14px', color: PALETTE.crossphase.seam }}>
              {draft.phase === 'ready'
                ? 'Kedua regu terkunci (wajib minimal 1 Axiom & 1 Rite). Ketuk dua slot untuk menukar formasi.'
                : currentStep
                  ? `${currentStep.team === 'teamA' ? 'Player 1' : 'Player 2'}: ${
                      currentStep.action === 'ban' ? 'Ban 1 Karakter' : 'Pilih 1 Karakter (wajib campur Axiom & Rite)'
                    }`
                  : 'Drafting'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playRiteClick();
            setDraft(createDraftState(draft.firstPickTeam === 'teamA' ? 'teamB' : 'teamA'));
            setSwapSelection(null);
          }}
          className="tap-target px-4 py-2 font-semibold"
          style={{
            fontSize: '14px',
            backgroundColor: PALETTE.rite.plumSurface,
            color: PALETTE.crossphase.white,
            border: `1px solid ${PALETTE.rite.bronze}`,
            borderRadius: '6px',
          }}
        >
          Reset Draft
        </button>
      </header>

      {/* Main 3-Band Draft Table */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* Player 1 Column (Axiom Porcelain Dialect) */}
        <aside
          className="w-full lg:w-[240px] shrink-0 overflow-y-auto p-4 space-y-2.5 surface-axiom-solid"
          style={{ borderRadius: 0 }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-ui font-bold uppercase" style={{ fontSize: '15px' }}>
              Player 1
            </h2>
            <span style={{ fontSize: 'clamp(13px, 1.5vh, 14px)', color: PALETTE.axiom.teal }}>
              {draft.teamAPicks.length} / 4
            </span>
          </div>

          {teamABan && (
            <div style={{ fontSize: '14px', color: PALETTE.semantic.hpDanger }}>
              Banned: {getShortName(teamABan)}
            </div>
          )}

          {[0, 1, 2, 3].map((slotIdx) => {
            const id = draft.teamAPicks[slotIdx];
            const isSwapSelected =
              swapSelection?.team === 'teamA' && swapSelection.slotIdx === slotIdx;
            return (
              <button
                key={`p1-${slotIdx}`}
                type="button"
                disabled={!id}
                onClick={() => handleSlotTap('teamA', slotIdx)}
                className="tap-target w-full flex items-center gap-2.5 px-3 py-2 text-left"
                style={{
                  backgroundColor: PALETTE.axiom.porcelainWarm,
                  border: `1.5px solid ${
                    isSwapSelected ? PALETTE.axiom.teal : PALETTE.axiom.hairline
                  }`,
                  borderRadius: '3px',
                  fontSize: '14px',
                }}
              >
                {id ? (
                  <>
                    <img
                      src={getCharacterAvatarDataUrl(id)}
                      alt={getShortName(id)}
                      className="h-10 w-9 object-cover object-top"
                    />
                    <span className="font-semibold truncate">{getShortName(id)}</span>
                  </>
                ) : (
                  <span style={{ color: PALETTE.axiom.slateMid }}>Slot {slotIdx + 1}</span>
                )}
              </button>
            );
          })}

          {teamAResonance && (
            <div className="pt-2 font-semibold" style={{ fontSize: '14px', color: PALETTE.axiom.teal }}>
              {RESONANCE_PLAIN[teamAResonance]}
            </div>
          )}
        </aside>

        <div className="hidden lg:block seam-divider" aria-hidden="true" />

        {/* Center: Character Pool & Confirm Bar */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden p-4 sm:p-5 gap-4">
          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-5 gap-2.5 content-start">
            {CHARACTER_LIST.map((char) => {
              const isBanned = draft.bannedIds.includes(char.id);
              const pickedByA = draft.teamAPicks.includes(char.id);
              const pickedByB = draft.teamBPicks.includes(char.id);
              const unavailable = isBanned || pickedByA || pickedByB;
              const focused = focusedCharId === char.id;
              const ax = char.faction === 'axiom';

              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    if (ax) soundEngine.playAxiomClick();
                    else soundEngine.playRiteClick();
                    setFocusedCharId(char.id);
                  }}
                  className="tap-target flex flex-col items-center p-2.5 text-center transition-colors"
                  style={{
                    backgroundColor: ax ? 'rgba(233,231,223,0.92)' : 'rgba(27,24,48,0.92)',
                    color: ax ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
                    border: focused
                      ? `2px solid ${PALETTE.crossphase.seam}`
                      : `1px solid ${ax ? PALETTE.axiom.hairline : PALETTE.rite.bronze}`,
                    borderRadius: ax ? '3px' : '8px',
                    opacity: unavailable ? 0.38 : 1,
                  }}
                >
                  <img
                    src={getCharacterAvatarDataUrl(char.id)}
                    alt={getShortName(char.id, char.name)}
                    className="h-20 w-16 object-cover object-top"
                  />
                  <span
                    className={`${ax ? 'font-ui font-bold' : 'font-display'} mt-1.5 truncate w-full`}
                    style={{ fontSize: '14px' }}
                  >
                    {getShortName(char.id, char.name)}
                  </span>
                  <span
                    className="capitalize"
                    style={{
                      fontSize: 'clamp(13px, 1.5vh, 14px)',
                      color: isBanned
                        ? PALETTE.semantic.hpDanger
                        : pickedByA
                          ? PALETTE.axiom.teal
                          : pickedByB
                            ? PALETTE.rite.bronzeLight
                            : ax
                              ? PALETTE.axiom.slateMid
                              : PALETTE.crossphase.seam,
                    }}
                  >
                    {isBanned ? 'Banned' : pickedByA ? 'P1' : pickedByB ? 'P2' : char.role}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Focused Hero Summary & Action Trigger */}
          <div className="shrink-0 surface-neutral p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display" style={{ fontSize: '19px' }}>
                  {focusedChar.name}
                </span>
                <FactionBadge faction={focusedChar.faction} />
                <DomainBadge domain={focusedChar.domain} />
                <RoleBadge role={focusedChar.role} />
              </div>
              <p className="mt-1" style={{ fontSize: '14px', color: PALETTE.crossphase.seam }}>
                {focusedChar.identity}
              </p>
            </div>

            {draft.phase === 'ready' ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSeamWipe();
                  onLaunchLocalBattle(draft.teamAPicks, draft.teamBPicks);
                }}
                className="tap-target px-6 py-3 font-display"
                style={{
                  fontSize: '18px',
                  backgroundColor: PALETTE.axiom.teal,
                  color: PALETTE.crossphase.white,
                  borderRadius: '3px',
                }}
              >
                Begin Duel
              </button>
            ) : (
              <button
                type="button"
                disabled={!canConfirmFocused}
                onClick={handleConfirmSelection}
                className="tap-target px-6 py-3 font-display"
                style={{
                  fontSize: '17px',
                  backgroundColor: !canConfirmFocused
                    ? PALETTE.rite.plumSurface
                    : currentStep?.action === 'ban'
                      ? PALETTE.semantic.hpDanger
                      : PALETTE.axiom.cobalt,
                  color: PALETTE.crossphase.white,
                  borderRadius: '3px',
                  opacity: canConfirmFocused ? 1 : 0.48,
                }}
              >
                {currentStep?.action === 'ban'
                  ? `Ban ${getShortName(focusedChar.id, focusedChar.name)}`
                  : `Pick ${getShortName(focusedChar.id, focusedChar.name)}`}
              </button>
            )}
          </div>
        </main>

        <div className="hidden lg:block seam-divider" aria-hidden="true" />

        {/* Player 2 Column (Rite Indigo Ink Dialect) */}
        <aside
          className="w-full lg:w-[240px] shrink-0 overflow-y-auto p-4 space-y-2.5 surface-rite"
          style={{ borderRadius: 0 }}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display" style={{ fontSize: '16px', color: PALETTE.rite.bronzeLight }}>
              Player 2
            </h2>
            <span style={{ fontSize: 'clamp(13px, 1.5vh, 14px)', color: PALETTE.crossphase.seam }}>
              {draft.teamBPicks.length} / 4
            </span>
          </div>

          {teamBBan && (
            <div style={{ fontSize: '14px', color: PALETTE.rite.oxbloodBright }}>
              Banned: {getShortName(teamBBan)}
            </div>
          )}

          {[0, 1, 2, 3].map((slotIdx) => {
            const id = draft.teamBPicks[slotIdx];
            const isSwapSelected =
              swapSelection?.team === 'teamB' && swapSelection.slotIdx === slotIdx;
            return (
              <button
                key={`p2-${slotIdx}`}
                type="button"
                disabled={!id}
                onClick={() => handleSlotTap('teamB', slotIdx)}
                className="tap-target w-full flex items-center gap-2.5 px-3 py-2 text-left"
                style={{
                  backgroundColor: PALETTE.rite.plumSurface,
                  border: `1.5px solid ${
                    isSwapSelected ? PALETTE.crossphase.seam : PALETTE.rite.bronze
                  }`,
                  borderRadius: '6px',
                  fontSize: '14px',
                }}
              >
                {id ? (
                  <>
                    <img
                      src={getCharacterAvatarDataUrl(id)}
                      alt={getShortName(id)}
                      className="h-10 w-9 object-cover object-top"
                    />
                    <span className="font-semibold truncate">{getShortName(id)}</span>
                  </>
                ) : (
                  <span style={{ color: PALETTE.crossphase.seam }}>Slot {slotIdx + 1}</span>
                )}
              </button>
            );
          })}

          {teamBResonance && (
            <div className="pt-2 font-semibold" style={{ fontSize: '14px', color: PALETTE.rite.bronzeLight }}>
              {RESONANCE_PLAIN[teamBResonance]}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
