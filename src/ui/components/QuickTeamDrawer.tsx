import { soundEngine } from '../../audio/SoundEngine';
import { getCharacterById } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { DOMAIN_META } from '../../data/domains';
import { PALETTE } from '../../data/palette';
import type { CharacterDefinition, TeamResonanceKind } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import { CloseIcon, DomainIcon, RoleIcon } from '../icons/GameIcons';

interface QuickTeamDrawerProps {
  presetName: string;
  squadIds: string[];
  selectedSlotIndex: number;
  unlockedChars: CharacterDefinition[];
  resonance: TeamResonanceKind;
  onSelectSlot: (slotIndex: number) => void;
  onAssignCharacterToSlot: (characterId: string, slotIndex: number) => void;
  onOpenCodex: () => void;
  onClose: () => void;
}

function formatResonanceLabel(resonance: TeamResonanceKind): string {
  if (resonance === 'cross_phase') return 'Cross-Phase';
  if (resonance === 'axiom_overclock') return 'Axiom Overclock';
  return 'Crimson Litany';
}

/**
 * Clean Quick Team Editor ("Quick Edit") overlay:
 * - Pick any of the 4 formation slots (01-04) and tap a character to assign or reorder live on the 3D stage.
 */
export function QuickTeamDrawer({
  presetName,
  squadIds,
  selectedSlotIndex,
  unlockedChars,
  resonance,
  onSelectSlot,
  onAssignCharacterToSlot,
  onOpenCodex,
  onClose,
}: QuickTeamDrawerProps) {
  return (
    <aside
      aria-label="Quick Team Edit"
      className="relative z-30 flex h-full w-[min(420px,92vw)] sm:w-[min(400px,45vw)] shrink-0 flex-col overflow-hidden"
      style={{
        backgroundColor: 'rgba(20, 19, 30, 0.94)',
        color: PALETTE.crossphase.white,
        backdropFilter: 'blur(12px)',
        borderLeft: `2px solid ${PALETTE.crossphase.seam}`,
      }}
    >
      {/* Header */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 px-4 py-3 lg:px-5"
        style={{ borderBottom: '1px solid rgba(207, 198, 240, 0.22)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display truncate" style={{ fontSize: 'clamp(17px, 2.2vh, 20px)' }}>
            Quick Edit
          </h2>
          <span
            className="block truncate"
            style={{ fontSize: '13px', color: 'rgba(244, 240, 232, 0.72)' }}
          >
            {presetName} - Slot 0{selectedSlotIndex + 1}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playAxiomClick();
            onClose();
          }}
          aria-label="Close Quick Edit"
          className="tap-target inline-flex items-center justify-center p-1.5 opacity-85 hover:opacity-100"
          style={{ color: PALETTE.crossphase.white }}
        >
          <CloseIcon size={19} />
        </button>
      </div>

      {/* 4 Active Formation Slots (tap to select slot to fill or swap) */}
      <div
        className="grid shrink-0 grid-cols-4 gap-2 px-4 py-3 lg:px-5"
        style={{ borderBottom: '1px solid rgba(207, 198, 240, 0.22)' }}
      >
        {squadIds.map((charId, idx) => {
          const c = getCharacterById(charId);
          const isSelected = idx === selectedSlotIndex;
          const isAxiom = c.faction === 'axiom';
          return (
            <button
              key={`slot-${idx}`}
              type="button"
              onClick={() => {
                if (isAxiom) soundEngine.playAxiomClick();
                else soundEngine.playRiteClick();
                onSelectSlot(idx);
              }}
              className="tap-target flex flex-col items-center p-1.5 transition-colors"
              style={{
                backgroundColor: isSelected
                  ? 'rgba(56, 45, 84, 0.85)'
                  : 'rgba(39, 32, 58, 0.45)',
                border: isSelected
                  ? `2px solid ${PALETTE.crossphase.seam}`
                  : '1px solid rgba(207, 198, 240, 0.24)',
                borderRadius: isAxiom ? '3px' : '6px',
              }}
            >
              <span
                className="font-mono-num self-start leading-none"
                style={{
                  fontSize: '13px',
                  color: isSelected ? PALETTE.crossphase.seam : PALETTE.rite.bronzeLight,
                }}
              >
                0{idx + 1}
              </span>
              <img
                src={getCharacterAvatarDataUrl(c.id)}
                alt={getShortName(c.id, c.name)}
                className="mt-1 h-11 w-11 rounded-sm object-cover object-top"
              />
              <span
                className="mt-1 w-full truncate text-center font-semibold"
                style={{ fontSize: '13px' }}
              >
                {getShortName(c.id, c.name)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Unlocked Roster Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-3 lg:px-5">
        <div className="grid grid-cols-2 gap-2">
          {unlockedChars.map((c) => {
            const currentSlot = squadIds.indexOf(c.id);
            const inSquad = currentSlot >= 0;
            const isTargetSlot = currentSlot === selectedSlotIndex;
            const dom = DOMAIN_META[c.domain];
            const isAxiom = c.faction === 'axiom';

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  if (isAxiom) soundEngine.playAxiomClick();
                  else soundEngine.playRiteClick();
                  onAssignCharacterToSlot(c.id, selectedSlotIndex);
                }}
                className="tap-target flex items-center gap-2.5 p-2 text-left transition-colors"
                style={{
                  backgroundColor: isTargetSlot
                    ? 'rgba(30, 102, 93, 0.45)'
                    : inSquad
                      ? 'rgba(39, 32, 58, 0.72)'
                      : 'rgba(27, 24, 48, 0.5)',
                  border: isTargetSlot
                    ? `1.5px solid ${PALETTE.crossphase.seam}`
                    : inSquad
                      ? `1px solid ${PALETTE.rite.bronze}`
                      : '1px solid rgba(207, 198, 240, 0.2)',
                  borderRadius: isAxiom ? '3px' : '6px',
                }}
              >
                <img
                  src={getCharacterAvatarDataUrl(c.id)}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-sm object-cover object-top"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-semibold" style={{ fontSize: '14px' }}>
                      {getShortName(c.id, c.name)}
                    </span>
                    {inSquad && (
                      <span
                        className="font-mono-num shrink-0 font-semibold"
                        style={{ fontSize: '13px', color: PALETTE.crossphase.seam }}
                      >
                        0{currentSlot + 1}
                      </span>
                    )}
                  </div>
                  <div
                    className="mt-0.5 flex items-center gap-1.5 capitalize"
                    style={{ fontSize: '13px', color: 'rgba(244, 240, 232, 0.78)' }}
                  >
                    <DomainIcon domain={c.domain} size={13} color={dom.color} />
                    <RoleIcon role={c.role} size={13} color={PALETTE.rite.bronzeLight} />
                    <span className="truncate">{c.role}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {unlockedChars.length <= 4 && (
          <div
            className="mt-3 flex items-center justify-between gap-2 px-3 py-2"
            style={{
              border: '1px solid rgba(207, 198, 240, 0.2)',
              borderRadius: '4px',
              fontSize: '14px',
            }}
          >
            <span style={{ color: 'rgba(244, 240, 232, 0.78)' }}>
              Tap slots to reorder formation.
            </span>
            <button
              type="button"
              onClick={onOpenCodex}
              className="font-semibold underline underline-offset-2 shrink-0"
              style={{ color: PALETTE.rite.bronzeLight }}
            >
              Recruit
            </button>
          </div>
        )}
      </div>

      {/* Footer: Resonance + Done */}
      <div
        className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 lg:px-5"
        style={{ borderTop: '1px solid rgba(207, 198, 240, 0.22)' }}
      >
        <span style={{ fontSize: '14px' }}>
          Resonance:{' '}
          <strong style={{ color: PALETTE.crossphase.seam }}>
            {formatResonanceLabel(resonance)}
          </strong>
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.playAxiomClick();
            onClose();
          }}
          className="tap-target px-5 py-2 font-semibold"
          style={{
            fontSize: '15px',
            backgroundColor: PALETTE.axiom.porcelain,
            color: PALETTE.axiom.graphite,
            borderRadius: '9999px',
          }}
        >
          Done
        </button>
      </div>
    </aside>
  );
}
