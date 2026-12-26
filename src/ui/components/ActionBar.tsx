import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import type { TimelineGhostEntry, UnitState } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import { useAvatarSync } from '../hooks/useLiveAvatar';

interface ActionBarProps {
  orderedUnits: UnitState[];
  activeUnitId: string | null;
  timelineGhosts?: TimelineGhostEntry[];
  showCombatNumbers?: boolean;
  onInspectUnit: (unitId: string) => void;
}

/**
 * Frameless Edge-Docked Vertical Turn Ribbon (HSR-Primary + Dual-Dialect Accents):
 * - Flush to the left edge with zero outer box or enclosing border.
 * - Shows top 6 units on desktop and top 4 on compact landscape viewports (zero collision with bottom squad).
 * - Active unit protrudes rightward with a crisp Crossphase seam accent.
 * - Zero raw Action Value numbers unless "Show combat numbers" is enabled in Settings.
 */
export function ActionBar({
  orderedUnits,
  activeUnitId,
  timelineGhosts,
  showCombatNumbers = false,
  onInspectUnit,
}: ActionBarProps) {
  useAvatarSync();

  const ghostMap = new Map((timelineGhosts ?? []).map((g) => [g.unitId, g]));
  const displayUnits = [...orderedUnits]
    .sort((a, b) => {
      const ga = ghostMap.get(a.unitId);
      const gb = ghostMap.get(b.unitId);
      if (ga && gb) return ga.newRank - gb.newRank;
      return a.currentAV - b.currentAV;
    })
    .slice(0, 6);

  return (
    <nav
      aria-label="Turn Order"
      className="flex flex-col items-start gap-1.5"
    >
      {displayUnits.map((unit, idx) => {
        const isActive = unit.unitId === activeUnitId || idx === 0;
        const isTeamA = unit.team === 'teamA';
        const isAxiom = unit.faction === 'axiom';
        const ghost = ghostMap.get(unit.unitId);
        const movedEarlier = Boolean(ghost && ghost.newRank < ghost.oldRank);
        const movedLater = Boolean(ghost && ghost.newRank > ghost.oldRank);

        const edgeColor = isActive
          ? PALETTE.crossphase.seam
          : isTeamA
            ? isAxiom
              ? PALETTE.axiom.tealLight
              : PALETTE.rite.bronzeLight
            : PALETTE.rite.oxbloodBright;

        return (
          <button
            key={unit.unitId}
            type="button"
            onClick={() => onInspectUnit(unit.unitId)}
            title={`${unit.name} (${isTeamA ? 'Ally' : 'Enemy'})`}
            className={`group relative tap-target turn-slice-clip flex items-center overflow-hidden transition-[transform,width,background-color] duration-200 ${
              idx >= 4 ? 'compact-turn-extra' : ''
            } ${
              isActive
                ? 'w-[84px] lg:w-[114px] h-[44px] lg:h-[50px]'
                : 'w-[68px] lg:w-[88px] h-[44px] lg:h-[44px]'
            }`}
            style={{
              backgroundColor: isActive
                ? isTeamA
                  ? 'rgba(34, 30, 56, 0.90)'
                  : 'rgba(54, 22, 32, 0.90)'
                : isTeamA
                  ? 'rgba(20, 19, 30, 0.72)'
                  : 'rgba(34, 17, 25, 0.72)',
              transform: movedEarlier
                ? 'translateX(8px)'
                : movedLater
                  ? 'translateX(-4px)'
                  : 'translateX(0)',
            }}
          >
            {/* Left Faction / Team Edge Bar (no full box border) */}
            <span
              className="absolute inset-y-0 left-0 z-20"
              style={{
                width: isActive ? '4px' : '3px',
                backgroundColor: edgeColor,
              }}
              aria-hidden="true"
            />

            {/* Cropped 3D Portrait Slice */}
            <img
              src={getCharacterAvatarDataUrl(unit.characterId)}
              alt={getShortName(unit.characterId, unit.name)}
              className="h-full w-full object-cover object-top pl-1 pr-2 transition-transform duration-200 group-hover:scale-105"
              style={{
                opacity: isActive ? 1 : 0.88,
                filter: isActive
                  ? 'drop-shadow(0 2px 6px rgba(10, 9, 18, 0.65))'
                  : 'none',
              }}
            />

            {/* Subtle right-side gradient so active/AV cue stays legible */}
            <span
              className="pointer-events-none absolute inset-y-0 right-0 w-7"
              style={{
                background:
                  'linear-gradient(to left, rgba(16, 15, 26, 0.78), rgba(16, 15, 26, 0))',
              }}
              aria-hidden="true"
            />

            {/* Active turn subtle bottom Crossphase highlight bar */}
            {isActive && (
              <span
                className="pointer-events-none absolute bottom-0 left-0 right-2 h-[2px] z-20"
                style={{ backgroundColor: PALETTE.crossphase.seam }}
                aria-hidden="true"
              />
            )}

            {/* Optional AV readout ONLY when Show Combat Numbers is ON */}
            {showCombatNumbers && (
              <span
                className="hud-text-shadow absolute right-2.5 bottom-1 z-20 font-mono-num font-semibold"
                style={{
                  fontSize: 'clamp(13px, 1.5vh, 14px)',
                  lineHeight: 1,
                  color: movedEarlier
                    ? PALETTE.semantic.shieldAxiom
                    : movedLater
                      ? PALETTE.semantic.hpGhost
                      : PALETTE.crossphase.white,
                }}
              >
                {Math.round(ghost ? ghost.newAV : unit.currentAV)}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
