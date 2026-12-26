import { getCharacterById } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { DOMAIN_META } from '../../data/domains';
import { PALETTE } from '../../data/palette';
import { getAllocationCost } from '../../data/upgrades';
import type { CharacterPreBattleAllocation } from '../../engine/types';
import type { ProjectedAnchor } from '../../scene/ArenaScene';
import { DomainIcon, RoleIcon } from '../icons/GameIcons';

interface SquadFootplateOverlayProps {
  squadIds: string[];
  unitIds: string[];
  projections: Record<string, ProjectedAnchor>;
  allocations: Record<string, CharacterPreBattleAllocation>;
  focusedCharId: string;
  drawerOpen: boolean;
  onSelectHero: (characterId: string, slotIndex: number) => void;
}

const FALLBACK_FOOT_POSITIONS: ReadonlyArray<{ leftPct: number; topPct: number }> = [
  { leftPct: 18, topPct: 71 },
  { leftPct: 39, topPct: 79 },
  { leftPct: 62, topPct: 68 },
  { leftPct: 83, topPct: 75 },
];

/**
 * Floating minimalist character footplates anchored directly near each 3D hero's boots.
 * Shows only Domain emblem, short name, Role icon + label, and compact equipped module pips.
 */
export function SquadFootplateOverlay({
  squadIds,
  unitIds,
  projections,
  allocations,
  focusedCharId,
  drawerOpen,
  onSelectHero,
}: SquadFootplateOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {squadIds.map((charId, slotIdx) => {
        const char = getCharacterById(charId);
        const domainMeta = DOMAIN_META[char.domain];
        const unitId = unitIds[slotIdx];
        const anchor = unitId ? projections[unitId] : undefined;
        const modCost = getAllocationCost(allocations[charId]);
        const isFocused = charId === focusedCharId;
        const isAxiom = char.faction === 'axiom';

        // When right drawer is open, keep only the focused hero's footplate clearly visible
        const dimmed = drawerOpen && !isFocused;

        const hasProjection = Boolean(anchor && anchor.visible && anchor.x > 0);
        const fallback = FALLBACK_FOOT_POSITIONS[slotIdx % FALLBACK_FOOT_POSITIONS.length];

        const posStyle = hasProjection && anchor
          ? {
              left: `${anchor.x}px`,
              top: `${anchor.footY ?? anchor.y}px`,
            }
          : {
              left: `${fallback.leftPct}%`,
              top: `${fallback.topPct}%`,
            };

        return (
          <button
            key={`${slotIdx}_${charId}`}
            type="button"
            onClick={() => onSelectHero(charId, slotIdx)}
            aria-label={`${char.name}, ${char.role}, ${modCost} module slots equipped`}
            className="tap-target pointer-events-auto group absolute flex items-center gap-2.5 px-3 py-1.5 text-left transition-[opacity,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              ...posStyle,
              transform: isFocused
                ? 'translate(-50%, -45%) scale(1.04)'
                : 'translate(-50%, -45%) scale(1)',
              opacity: dimmed ? 0.18 : 1,
              background:
                'linear-gradient(90deg, rgba(20, 19, 30, 0.86) 0%, rgba(27, 24, 48, 0.72) 72%, rgba(27, 24, 48, 0.2) 100%)',
              borderRadius: isAxiom ? '3px 20px 20px 3px' : '9999px',
              borderBottom: isFocused
                ? `2px solid ${PALETTE.crossphase.seam}`
                : `1.5px solid ${isAxiom ? 'rgba(47, 143, 131, 0.55)' : 'rgba(214, 181, 119, 0.52)'}`,
              outlineColor: PALETTE.crossphase.seam,
              pointerEvents: dimmed ? 'none' : 'auto',
            }}
          >
            {/* Domain Emblem Ring */}
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'rgba(20, 19, 30, 0.92)',
                border: `2px solid ${domainMeta.color}`,
                boxShadow: isFocused
                  ? `0 0 0 2px rgba(207, 198, 240, 0.35)`
                  : '0 2px 6px rgba(10, 9, 18, 0.55)',
              }}
            >
              <DomainIcon domain={char.domain} size={17} color={PALETTE.crossphase.white} />
            </span>

            {/* Name + Role + Compact Module Slot Pips */}
            <span className="flex flex-col min-w-[78px] pr-2">
              <span
                className={`hud-text-shadow leading-tight ${
                  isAxiom ? 'font-ui font-bold' : 'font-display'
                }`}
                style={{
                  fontSize: 'clamp(14px, 1.8vh, 17px)',
                  color: PALETTE.crossphase.white,
                }}
              >
                {getShortName(char.id, char.name)}
              </span>

              <span className="mt-0.5 flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1 capitalize leading-none"
                  style={{
                    fontSize: 'clamp(13px, 1.45vh, 14px)',
                    color: 'rgba(244, 240, 232, 0.84)',
                  }}
                >
                  <RoleIcon
                    role={char.role}
                    size={13}
                    color={isAxiom ? PALETTE.semantic.shieldAxiom : PALETTE.rite.bronzeLight}
                  />
                  <span>{char.role}</span>
                </span>

                {/* Compact Equipped Field Module Pips (0-4) */}
                <span
                  className="inline-flex items-center gap-1"
                  aria-hidden="true"
                >
                  {[0, 1, 2, 3].map((pip) => (
                    <span
                      key={pip}
                      className="block"
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: isAxiom ? '1px' : '9999px',
                        backgroundColor:
                          pip < modCost
                            ? PALETTE.crossphase.seam
                            : 'rgba(244, 240, 232, 0.22)',
                      }}
                    />
                  ))}
                </span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
