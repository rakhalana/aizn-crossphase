import type { UltimateCutIn } from '../../app/BattleCoordinator';
import { PALETTE } from '../../data/palette';
import { useLiveAvatar } from '../hooks/useLiveAvatar';

interface UltimateCutInSlashProps {
  cutIn: UltimateCutIn | null;
}

/**
 * Cinema Dual-Dialect Ultimate Interrupt Slash:
 * - Zero code-comment "//" tags, zero neon glows.
 * - Full-height VRM bust portrait anchored beside Marcellus display typography.
 */
export function UltimateCutInSlash({ cutIn }: UltimateCutInSlashProps) {
  const avatar = useLiveAvatar(cutIn?.characterId ?? 'kaelen');
  if (!cutIn) return null;

  const isAxiom = cutIn.faction === 'axiom';

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
      <div
        className="animate-ult-cutin relative w-full py-5 px-8 sm:px-16 flex items-center justify-between gap-6"
        style={{
          background: isAxiom
            ? 'linear-gradient(100deg, rgba(233,231,223,0.96) 0%, rgba(46,74,125,0.94) 55%, rgba(20,19,30,0.92) 100%)'
            : 'linear-gradient(100deg, rgba(27,24,48,0.97) 0%, rgba(122,31,43,0.94) 58%, rgba(20,19,30,0.94) 100%)',
          borderTop: `3px solid ${PALETTE.crossphase.seam}`,
          borderBottom: `3px solid ${isAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight}`,
        }}
      >
        <div className="flex items-center gap-6 min-w-0">
          <div
            className="shrink-0 overflow-hidden"
            style={{
              width: '120px',
              height: '132px',
              borderRadius: isAxiom ? '4px' : '12px',
              backgroundColor: isAxiom ? PALETTE.axiom.porcelain : PALETTE.rite.inkDeep,
              border: `2px solid ${isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronzeLight}`,
            }}
          >
            <img
              src={avatar}
              alt={cutIn.unitName}
              className="w-full h-full object-cover object-top scale-105"
            />
          </div>

          <div className="min-w-0">
            <div
              className="font-semibold uppercase tracking-widest"
              style={{
                fontSize: '14px',
                color: isAxiom ? PALETTE.axiom.graphite : PALETTE.rite.bronzeLight,
              }}
            >
              {cutIn.unitName}
            </div>
            <h2
              className="font-display mt-0.5 truncate"
              style={{
                fontSize: 'clamp(28px, 4.2vh, 48px)',
                color: PALETTE.crossphase.white,
                textShadow: '0 2px 10px rgba(20, 19, 30, 0.72)',
              }}
            >
              {cutIn.skillName}
            </h2>
            <p
              className="mt-1 italic truncate"
              style={{
                fontSize: 'clamp(15px, 1.8vh, 20px)',
                color: PALETTE.crossphase.seam,
              }}
            >
              "{cutIn.bark}"
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
