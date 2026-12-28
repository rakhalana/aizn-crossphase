import { soundEngine } from '../../audio/SoundEngine';
import { getCombatantById } from '../../data/combatants';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import type { UnitState } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import { useAvatarSync } from '../hooks/useLiveAvatar';
import { UltimateCrestIcon } from '../icons/GameIcons';

interface UltimateBarProps {
  units: UnitState[];
  activeUnitId: string | null;
  queuedUltimates: string[];
  disabled: boolean;
  showCombatNumbers?: boolean;
  onTriggerUltimate: (unitId: string) => void;
  onInspectUnit: (unitId: string) => void;
}

/**
 * Frameless Floating Squad Portraits + Separate Circular Ultimate Orbs (HSR-Primary + Dual-Dialect):
 * - Zero rectangular cards or enclosing box borders; floats cleanly over the soft bottom scrim.
 * - Active unit's 3D bust lifts upward with a pale Crossphase seam highlight.
 * - 2px pale Crossphase seam (#CFC6F0) divides Axiom and Rite squad members.
 * - Separate circular Ultimate Orb displays radial SVG charge progress and fires Ultimate when 100% ready.
 */
export function UltimateBar({
  units,
  activeUnitId,
  queuedUltimates,
  disabled,
  showCombatNumbers = true,
  onTriggerUltimate,
  onInspectUnit,
}: UltimateBarProps) {
  useAvatarSync();

  return (
    <div className="flex items-end gap-2 lg:gap-4 max-w-full">
      {units.map((unit, idx) => {
        const prevUnit = idx > 0 ? units[idx - 1] : null;
        const showSeam = Boolean(prevUnit && prevUnit.faction !== unit.faction);

        const isAxiom = unit.faction === 'axiom';
        const isActive = unit.unitId === activeUnitId;
        const isSealed = unit.statuses.some(
          (s) => s.kind === 'seal' || s.kind === 'stun' || s.kind === 'backlash_lock',
        );
        const isQueued = queuedUltimates.includes(unit.unitId);
        const ultReady = unit.alive && unit.energy >= 100 && !isSealed && !isQueued;

        const hpRatio = unit.maxHp > 0 ? Math.max(0, Math.min(1, unit.hp / unit.maxHp)) : 0;
        const shieldRatio = unit.maxHp > 0 ? Math.min(1, unit.shield / unit.maxHp) : 0;
        const energyRatio = Math.max(0, Math.min(1, unit.energy / 100));

        const hpColor =
          hpRatio > 0.5
            ? PALETTE.semantic.hpSafe
            : hpRatio > 0.25
              ? PALETTE.semantic.hpCaution
              : PALETTE.semantic.hpDanger;
        const factionAccent = isAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight;

        const orbR = 20;
        const orbCirc = 2 * Math.PI * orbR;

        const handleOrbClick = () => {
          if (ultReady && !disabled) {
            if (isAxiom) soundEngine.playAxiomClick();
            else soundEngine.playRiteClick();
            onTriggerUltimate(unit.unitId);
          } else {
            onInspectUnit(unit.unitId);
          }
        };

        return (
          <div
            key={unit.unitId}
            className="flex items-end gap-1.5 lg:gap-2.5 shrink-0"
            style={{ opacity: unit.alive ? 1 : 0.42 }}
          >
            {showSeam && (
              <div
                className="seam-divider self-end mb-2 h-14 lg:h-16"
                aria-hidden="true"
              />
            )}

            {/* Frameless Floating 3D Bust + Thin HP Bar + Name (Click to Inspect) */}
            <button
              type="button"
              onClick={() => onInspectUnit(unit.unitId)}
              disabled={!unit.alive}
              title={`${unit.name}: Inspect status`}
              className="tap-target group relative flex flex-col items-center w-[58px] lg:w-[82px] transition-transform duration-200"
              style={{
                transform: isActive ? 'translateY(-7px)' : 'translateY(0)',
              }}
            >
              {/* Frame-Breaking 3D Bust Image */}
              <div className="relative w-[52px] h-[50px] lg:w-[74px] lg:h-[74px] flex items-end justify-center overflow-visible">
                <img
                  src={getCharacterAvatarDataUrl(unit.characterId)}
                  alt={getShortName(unit.characterId, unit.name)}
                  className="w-full h-full object-cover object-top pointer-events-none transition-transform duration-200 group-hover:scale-105"
                  style={{
                    borderRadius: isAxiom ? '4px 4px 1px 1px' : '9999px 9999px 4px 4px',
                    filter: isActive
                      ? 'drop-shadow(0 4px 10px rgba(207, 198, 240, 0.45))'
                      : 'drop-shadow(0 4px 8px rgba(10, 9, 18, 0.72))',
                  }}
                />
                {unit.strain === 1 && (
                  <span
                    className="absolute -top-1.5 right-0 px-1 py-0.5 font-bold uppercase leading-none"
                    style={{
                      fontSize: '10px',
                      backgroundColor: PALETTE.semantic.channelWarn,
                      color: PALETTE.crossphase.white,
                      borderRadius: '2px',
                    }}
                    title="Beban 1: Gunakan Guard untuk menghapus"
                  >
                    BBN
                  </span>
                )}
              </div>

              {/* Thin Frameless HP + Shield Track */}
              <div
                className="relative mt-0.5 h-[5px] lg:h-[6px] w-full overflow-hidden"
                style={{
                  backgroundColor: 'rgba(14, 13, 22, 0.78)',
                  borderRadius: '1px',
                }}
              >
                <div
                  className="h-full transition-[width] duration-300"
                  style={{
                    width: `${Math.round(hpRatio * 100)}%`,
                    backgroundColor: hpColor,
                  }}
                />
                {shieldRatio > 0 && (
                  <div
                    className="absolute inset-x-0 top-0 h-[2px]"
                    style={{
                      width: `${Math.round(shieldRatio * 100)}%`,
                      backgroundColor: isAxiom
                        ? PALETTE.semantic.shieldAxiom
                        : PALETTE.semantic.shieldRite,
                    }}
                  />
                )}
              </div>

              {/* Clean Name + Faction / Active Seam Underline */}
              <div className="mt-1 flex items-center justify-center gap-1 w-full">
                <span
                  className={`hud-text-shadow truncate ${
                    isAxiom ? 'font-ui font-bold' : 'font-display'
                  }`}
                  style={{
                    fontSize: 'clamp(13px, 1.5vh, 14px)',
                    lineHeight: 1.15,
                    color: isActive ? PALETTE.crossphase.white : 'rgba(244, 240, 232, 0.90)',
                  }}
                >
                  {getShortName(unit.characterId, unit.name)}
                </span>
              </div>

              {/* Thin Faction / Active Indicator Line */}
              <span
                className="mt-0.5 block w-full transition-[opacity,background-color] duration-200"
                style={{
                  height: isActive ? '2.5px' : '1.5px',
                  backgroundColor: isActive ? PALETTE.crossphase.seam : factionAccent,
                  opacity: isActive ? 1 : 0.72,
                }}
                aria-hidden="true"
              />

              {/* Optional numeric HP ONLY when Show Combat Numbers is ON */}
              {showCombatNumbers && unit.alive && (
                <span
                  className="hud-text-shadow font-mono-num font-semibold"
                  style={{
                    fontSize: 'clamp(13px, 1.5vh, 14px)',
                    lineHeight: 1.15,
                    color: PALETTE.crossphase.white,
                  }}
                >
                  {unit.hp}
                </span>
              )}
            </button>

            {/* Separate Circular Ultimate Orb (HSR Style, >= 44x44px hit target) */}
            <button
              type="button"
              onClick={handleOrbClick}
              disabled={!unit.alive}
              aria-label={
                ultReady
                  ? `Trigger ${unit.name} Ultimate: ${getCombatantById(unit.characterId).skills.ultimate.name}`
                  : `${unit.name} Ultimate Charge`
              }
              title={
                ultReady
                  ? `${unit.name}: Trigger ${getCombatantById(unit.characterId).skills.ultimate.name}`
                  : isQueued
                    ? `${unit.name}: Ultimate Queued`
                    : `${unit.name}: Ultimate Charging`
              }
              className={`tap-target relative mb-3 flex items-center justify-center w-[44px] h-[44px] lg:w-[52px] lg:h-[52px] rounded-full transition-transform duration-200 ${
                ultReady && !disabled ? 'animate-ult-orb hover:scale-108' : ''
              }`}
              style={{
                backgroundColor: ultReady
                  ? isAxiom
                    ? 'rgba(30, 102, 93, 0.88)'
                    : 'rgba(122, 31, 43, 0.90)'
                  : isQueued
                    ? 'rgba(56, 45, 84, 0.88)'
                    : 'rgba(18, 17, 28, 0.72)',
                transform: ultReady ? 'scale(1.06)' : 'scale(1)',
              }}
            >
              <svg
                viewBox="0 0 48 48"
                className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={orbR}
                  fill="none"
                  stroke="rgba(244, 240, 232, 0.16)"
                  strokeWidth="3"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={orbR}
                  fill="none"
                  stroke={
                    ultReady || isQueued ? PALETTE.crossphase.seam : factionAccent
                  }
                  strokeWidth={ultReady ? '3.4' : '2.8'}
                  strokeDasharray={orbCirc}
                  strokeDashoffset={orbCirc * (1 - energyRatio)}
                  strokeLinecap="round"
                />
              </svg>

              <UltimateCrestIcon
                faction={unit.faction}
                size={20}
                color={
                  ultReady
                    ? PALETTE.crossphase.white
                    : isQueued
                      ? PALETTE.crossphase.seam
                      : 'rgba(244, 240, 232, 0.62)'
                }
              />
            </button>
          </div>
        );
      })}
    </div>
  );
}
