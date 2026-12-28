import { useEffect, useState } from 'react';
import type { UltimateCutIn } from '../../app/BattleCoordinator';
import { PALETTE } from '../../data/palette';
import { useLiveAvatar } from '../hooks/useLiveAvatar';

interface UltimateCutInSlashProps {
  cutIn: UltimateCutIn | null;
  reduceFlash?: boolean;
}

const STUDIO_CUTIN_LAYERS: Record<string, { bg: string; char: string }> = {
  kaelen: {
    bg: '/assets/proto/kaelen_ult_cutin_bg.png',
    char: '/assets/proto/kaelen_ult_cutin_char.png',
  },
};

/**
 * 4-Layer Frame-Breakout Ultimate Cut-In (v2.4 standard):
 * 1. Masked diagonal banner background
 * 2. Top & bottom sharp frame lines
 * 3. Masked character layer inside banner
 * 4. Identical unmasked upper-head pop-out layer above top frame line (zero seam/ghost)
 * Plus eye-lock reticle and 2-3 frame soft teal flash (honors reduceFlash setting).
 */
export function UltimateCutInSlash({ cutIn, reduceFlash = false }: UltimateCutInSlashProps) {
  const avatar = useLiveAvatar(cutIn?.characterId ?? 'kaelen');
  const [phase, setPhase] = useState<'enter' | 'lock' | 'zoom' | 'flash'>('enter');

  useEffect(() => {
    if (!cutIn) {
      setPhase('enter');
      return;
    }
    setPhase('enter');
    const tLock = window.setTimeout(() => setPhase('lock'), 260);
    const tZoom = window.setTimeout(() => setPhase('zoom'), 320);
    const tFlash = window.setTimeout(() => setPhase('flash'), 620);
    return () => {
      window.clearTimeout(tLock);
      window.clearTimeout(tZoom);
      window.clearTimeout(tFlash);
    };
  }, [cutIn]);

  if (!cutIn) return null;

  const isAxiom = cutIn.faction === 'axiom';
  const studio = STUDIO_CUTIN_LAYERS[cutIn.characterId];
  const charScale = phase === 'zoom' || phase === 'flash' ? 1.18 : 1.03;
  const charTransform = `scale(${charScale}) translate3d(${phase === 'enter' ? '-18px' : '0px'}, 0, 0)`;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center overflow-hidden">
      {/* Subtle 2-3 frame teal flash (never harsh white, softened further when reduceFlash is ON) */}
      {phase === 'flash' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 transition-opacity duration-75"
          style={{
            backgroundColor: isAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight,
            opacity: reduceFlash ? 0.14 : 0.38,
          }}
        />
      )}

      {studio ? (
        <div className="relative w-full h-[210px] sm:h-[260px] flex items-center">
          {/* Layer 1: Masked Banner Background */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              backgroundColor: PALETTE.rite.inkDeep,
              clipPath: 'polygon(0 8%, 100% 0, 100% 92%, 0 100%)',
            }}
          >
            <img
              src={studio.bg}
              alt=""
              aria-hidden="true"
              className="h-full w-full object-cover opacity-90 transition-transform duration-300"
              style={{ transform: `scale(${phase === 'zoom' || phase === 'flash' ? 1.12 : 1.02})` }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(16,22,34,0.82) 0%, rgba(16,22,34,0.38) 55%, rgba(16,22,34,0.86) 100%)',
              }}
            />
          </div>

          {/* Layer 2: Frame Border Lines */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[6px] h-[3px] z-10"
            style={{
              backgroundColor: PALETTE.crossphase.seam,
              transform: 'rotate(-0.6deg)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-[6px] h-[3px] z-10"
            style={{
              backgroundColor: isAxiom ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight,
              transform: 'rotate(-0.6deg)',
            }}
          />

          {/* Layer 3: Masked Character Inside Banner */}
          <div
            className="absolute inset-0 z-20 overflow-hidden"
            style={{ clipPath: 'polygon(0 8%, 100% 0, 100% 92%, 0 100%)' }}
          >
            <img
              src={studio.char}
              alt={cutIn.unitName}
              className="absolute left-[4%] sm:left-[8%] bottom-[-18px] h-[142%] w-auto object-contain origin-[50%_26%] transition-transform duration-300 ease-out"
              style={{ transform: charTransform }}
            />
          </div>

          {/* Layer 4: Unmasked Head Pop-Out Above Top Banner Line (exact same source & transform!) */}
          <div
            className="absolute inset-0 z-30 overflow-visible pointer-events-none"
            style={{ clipPath: 'inset(-55% 0 58% 0)' }}
          >
            <img
              src={studio.char}
              alt=""
              aria-hidden="true"
              className="absolute left-[4%] sm:left-[8%] bottom-[-18px] h-[142%] w-auto object-contain origin-[50%_26%] transition-transform duration-300 ease-out"
              style={{ transform: charTransform }}
            />
          </div>

          {/* Eye-Lock Tactical Reticle */}
          {(phase === 'lock' || phase === 'zoom') && (
            <svg
              viewBox="0 0 80 80"
              aria-hidden="true"
              className="absolute left-[18%] sm:left-[19%] top-[16%] z-40 h-16 w-16 transition-transform duration-200"
              style={{
                transform: phase === 'zoom' ? 'scale(0.84) rotate(24deg)' : 'scale(1.1)',
                opacity: 0.9,
              }}
            >
              <circle
                cx="40"
                cy="40"
                r="28"
                fill="none"
                stroke={PALETTE.axiom.tealLight}
                strokeWidth="2.4"
                strokeDasharray="16 8"
              />
              <path
                d="M40 4V16M40 64V76M4 40H16M64 40H76"
                stroke={PALETTE.crossphase.seam}
                strokeWidth="2.2"
              />
            </svg>
          )}

          {/* Typography Block (Right Side) */}
          <div className="relative z-40 ml-auto mr-6 sm:mr-14 max-w-[54%] text-right">
            <div
              className="font-semibold uppercase tracking-widest"
              style={{ fontSize: '14px', color: PALETTE.axiom.tealLight }}
            >
              {cutIn.unitName}
            </div>
            <h2
              className="font-display mt-0.5 truncate"
              style={{
                fontSize: 'clamp(28px, 4.4vh, 48px)',
                color: PALETTE.crossphase.white,
                textShadow: '0 3px 12px rgba(14, 13, 22, 0.9)',
              }}
            >
              {cutIn.skillName}
            </h2>
            <p
              className="mt-1 italic truncate"
              style={{
                fontSize: 'clamp(14px, 1.8vh, 19px)',
                color: PALETTE.crossphase.seam,
                textShadow: '0 2px 8px rgba(14, 13, 22, 0.9)',
              }}
            >
              "{cutIn.bark}"
            </p>
          </div>
        </div>
      ) : (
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
      )}
    </div>
  );
}
