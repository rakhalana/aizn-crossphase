import { soundEngine } from '../../audio/SoundEngine';
import { PALETTE } from '../../data/palette';
import { SURGE_CARDS_BY_ID } from '../../data/upgrades';
import type { SurgeCardId } from '../../engine/types';

interface SurgeModalProps {
  offeredSurges: SurgeCardId[];
  onPickSurge: (surgeId: SurgeCardId) => void;
}

export function SurgeModal({ offeredSurges, onPickSurge }: SurgeModalProps) {
  if (offeredSurges.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mid-Battle Surge"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(20, 19, 30, 0.8)' }}
    >
      <div className="w-full max-w-3xl surface-rite p-6">
        <h2 className="font-display" style={{ fontSize: '26px', color: PALETTE.crossphase.white }}>
          Mid-Battle Surge
        </h2>
        <p className="mt-1" style={{ fontSize: '15px', color: PALETTE.crossphase.seam }}>
          Choose one temporary blessing for the remaining wave.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {offeredSurges.map((id) => {
            const card = SURGE_CARDS_BY_ID[id];
            if (!card) return null;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  soundEngine.playRiteClick();
                  onPickSurge(card.id);
                }}
                className="tap-target flex flex-col justify-between p-4 text-left transition-colors"
                style={{
                  backgroundColor: PALETTE.rite.plumSurface,
                  color: PALETTE.crossphase.white,
                  border: `1px solid ${PALETTE.rite.bronze}`,
                  borderRadius: '6px',
                }}
              >
                <div>
                  <span
                    className="inline-block font-semibold uppercase tracking-wider"
                    style={{ fontSize: 'clamp(13px, 1.5vh, 14px)', color: PALETTE.rite.bronzeLight }}
                  >
                    {card.tag}
                  </span>
                  <h3 className="mt-1.5 font-display" style={{ fontSize: '18px' }}>
                    {card.name}
                  </h3>
                  <p
                    className="mt-2 leading-relaxed"
                    style={{ fontSize: '14px', color: PALETTE.crossphase.seam }}
                  >
                    {card.description}
                  </p>
                </div>
                <span
                  className="mt-4 inline-block font-semibold"
                  style={{ fontSize: '14px', color: PALETTE.rite.bronzeLight }}
                >
                  Select Blessing
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
