import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import type { DialogueLine } from '../../data/dialogues';
import { PALETTE } from '../../data/palette';
import type { VrmVowelName } from '../../scene/AnimeActorUnit';
import { charToVrmVowel } from '../../scene/CutsceneDirector';

interface DialogueOverlayProps {
  lines: DialogueLine[];
  stageTitle: string;
  onLineChange?: (line: DialogueLine, index: number) => void;
  onLipSyncVowel?: (vowel: VrmVowelName | null) => void;
  onComplete: () => void;
}

/**
 * Cinema Subtitle Cutscene Overlay (REQ-CUT-006):
 * - 7% top & bottom cinema letterbox bars (#14131E)
 * - Subtle dark bottom scrim ONLY (zero 2D portrait boxes, zero // mood, zero Tap/Space prompts)
 * - Dual-Dialect speaker name & thin faction accent hairline
 * - 24-26px desktop / 18px mobile subtitle body
 * - Minimal Auto / Log / Skip controls (>= 44x44px touch targets)
 */
export function DialogueOverlay({
  lines,
  stageTitle,
  onLineChange,
  onLipSyncVowel,
  onComplete,
}: DialogueOverlayProps) {
  const [index, setIndex] = useState(0);
  const [revealedChars, setRevealedChars] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  const onLineChangeRef = useRef(onLineChange);
  const onLipSyncRef = useRef(onLipSyncVowel);
  onLineChangeRef.current = onLineChange;
  onLipSyncRef.current = onLipSyncVowel;

  const currentLine = lines[index];
  const fullText = currentLine?.text ?? '';
  const isFinishedTyping = revealedChars >= fullText.length;

  useEffect(() => {
    setIndex(0);
    setRevealedChars(0);
  }, [lines]);

  // Notify 3D CutsceneDirector when the beat changes
  useEffect(() => {
    if (!currentLine) return;
    onLineChangeRef.current?.(currentLine, index);
    onLipSyncRef.current?.(null);
  }, [currentLine, index]);

  // Typewriter reveal synced to VRM vowel lip-sync + character voice blip
  useEffect(() => {
    if (!currentLine) return;
    if (revealedChars >= fullText.length) {
      onLipSyncRef.current?.(null);
      return;
    }

    const timer = window.setTimeout(() => {
      const nextCount = Math.min(fullText.length, revealedChars + 1);
      const ch = fullText[nextCount - 1] ?? ' ';
      onLipSyncRef.current?.(charToVrmVowel(ch));
      if (nextCount % 3 === 1 && /[a-zA-Z]/.test(ch)) {
        soundEngine.playDialogueBlip(currentLine.speakerId);
      }
      setRevealedChars(nextCount);
    }, 24);

    return () => window.clearTimeout(timer);
  }, [currentLine, fullText, revealedChars]);

  const advance = useCallback(() => {
    if (logOpen) return;
    if (!currentLine) {
      onLipSyncRef.current?.(null);
      onComplete();
      return;
    }
    if (!isFinishedTyping) {
      setRevealedChars(fullText.length);
      onLipSyncRef.current?.(null);
      return;
    }
    if (index + 1 < lines.length) {
      if (currentLine.factionTag === 'Axiom') soundEngine.playAxiomClick();
      else soundEngine.playRiteClick();
      setIndex(index + 1);
      setRevealedChars(0);
    } else {
      soundEngine.playSeamWipe();
      onLipSyncRef.current?.(null);
      onComplete();
    }
  }, [currentLine, fullText.length, index, isFinishedTyping, lines.length, logOpen, onComplete]);

  // Auto-play progression after each line finishes typing
  useEffect(() => {
    if (!autoPlay || !isFinishedTyping || logOpen) return;
    const holdMs = Math.max(1500, Math.min(3400, fullText.length * 32));
    const timer = window.setTimeout(advance, holdMs);
    return () => window.clearTimeout(timer);
  }, [advance, autoPlay, fullText.length, isFinishedTyping, logOpen]);

  // Keyboard shortcuts (Space / Enter to advance, Esc to close log)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && logOpen) {
        setLogOpen(false);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [advance, logOpen]);

  if (!currentLine) return null;

  const isAxiom = currentLine.factionTag === 'Axiom';
  const accentHex =
    currentLine.factionTag === 'Axiom'
      ? PALETTE.axiom.tealLight
      : currentLine.factionTag === 'Rite'
        ? PALETTE.rite.bronzeLight
        : PALETTE.crossphase.seam;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col justify-between select-none"
      onClick={advance}
    >
      {/* Top 7vh Cinema Letterbox Bar */}
      <header
        className="flex items-center justify-between px-4 sm:px-8 shrink-0"
        style={{
          height: '7vh',
          minHeight: '46px',
          backgroundColor: PALETTE.rite.inkDeep,
          borderBottom: '1px solid rgba(207, 198, 240, 0.14)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="font-display tracking-wide truncate"
          style={{
            fontSize: 'clamp(14px, 1.5vh, 17px)',
            color: PALETTE.crossphase.seam,
          }}
        >
          {stageTitle}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              setAutoPlay((prev) => !prev);
            }}
            className="tap-target px-3.5 py-1.5 font-semibold transition-colors"
            style={{
              fontSize: '14px',
              backgroundColor: autoPlay ? PALETTE.axiom.teal : 'transparent',
              color: PALETTE.crossphase.white,
              border: `1px solid ${autoPlay ? PALETTE.axiom.tealLight : 'rgba(244, 240, 232, 0.28)'}`,
              borderRadius: '3px',
            }}
          >
            {autoPlay ? 'Auto: On' : 'Auto'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playRiteClick();
              setLogOpen((prev) => !prev);
            }}
            className="tap-target px-3.5 py-1.5 font-semibold transition-colors"
            style={{
              fontSize: '14px',
              backgroundColor: logOpen ? PALETTE.rite.plumSurface : 'transparent',
              color: PALETTE.crossphase.white,
              border: '1px solid rgba(244, 240, 232, 0.28)',
              borderRadius: '3px',
            }}
          >
            Log
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playSeamWipe();
              onLipSyncRef.current?.(null);
              onComplete();
            }}
            className="tap-target px-4 py-1.5 font-semibold transition-colors"
            style={{
              fontSize: '14px',
              backgroundColor: 'rgba(122, 31, 43, 0.85)',
              color: PALETTE.crossphase.white,
              border: `1px solid ${PALETTE.rite.bronze}`,
              borderRadius: '3px',
            }}
          >
            Skip
          </button>
        </div>
      </header>

      {/* Open Center Stage + Optional Transcript Log Drawer */}
      <div className="relative flex-1 pointer-events-none">
        {logOpen && (
          <div
            className="pointer-events-auto absolute inset-y-4 right-4 sm:right-8 w-[min(460px,92vw)] overflow-y-auto p-5 surface-rite"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[rgba(207,198,240,0.22)]">
              <h2 className="font-display text-lg" style={{ color: PALETTE.crossphase.white }}>
                Dialogue Log
              </h2>
              <button
                type="button"
                onClick={() => setLogOpen(false)}
                className="tap-target px-3 py-1 font-semibold"
                style={{
                  fontSize: '14px',
                  color: PALETTE.crossphase.white,
                  border: '1px solid rgba(244, 240, 232, 0.28)',
                  borderRadius: '3px',
                }}
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              {lines.slice(0, index + 1).map((entry, idx) => (
                <div key={`${entry.speakerId}-${idx}`} className="pb-2.5 border-b border-[rgba(244,240,232,0.1)]">
                  <div
                    className="font-display"
                    style={{
                      fontSize: '15px',
                      color:
                        entry.factionTag === 'Axiom'
                          ? PALETTE.semantic.shieldAxiom
                          : PALETTE.rite.bronzeLight,
                    }}
                  >
                    {entry.speakerName}
                  </div>
                  <p
                    className="mt-0.5 leading-snug"
                    style={{ fontSize: '15px', color: PALETTE.crossphase.white }}
                  >
                    {entry.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Subtitle Scrim + 7vh Cinema Letterbox Bar (Zero 2D Portrait Box) */}
      <footer className="shrink-0">
        <div
          className="px-6 sm:px-14 pt-8 pb-4 text-center"
          style={{
            background:
              'linear-gradient(to top, rgba(20, 19, 30, 0.92) 0%, rgba(20, 19, 30, 0.72) 62%, rgba(20, 19, 30, 0) 100%)',
          }}
        >
          <div className="mx-auto max-w-4xl">
            {/* Dual-Dialect Speaker Name + Thin Accent Hairline */}
            <div className="inline-flex flex-col items-center mb-1.5">
              <span
                className={isAxiom ? 'font-ui font-bold uppercase tracking-widest' : 'font-display tracking-wide'}
                style={{
                  fontSize: 'clamp(15px, 1.8vh, 20px)',
                  color: accentHex,
                }}
              >
                {currentLine.speakerName}
              </span>
              <span
                className="block mt-1"
                style={{
                  width: '72px',
                  height: '2px',
                  backgroundColor: accentHex,
                }}
              />
            </div>

            {/* Clean Subtitle Body (26px desktop / 18px mobile, max 2 lines) */}
            <p
              className="mx-auto max-w-3xl leading-snug font-medium"
              style={{
                fontSize: 'clamp(18px, 2.35vh, 26px)',
                color: PALETTE.crossphase.white,
                textShadow: '0 2px 10px rgba(10, 9, 18, 0.9)',
                minHeight: '2.6em',
              }}
            >
              {fullText.slice(0, revealedChars)}
            </p>
          </div>
        </div>

        {/* Bottom 7vh Letterbox Bar with subtle beat progress dots */}
        <div
          className="flex items-center justify-center gap-2 px-6"
          style={{
            height: '7vh',
            minHeight: '34px',
            backgroundColor: PALETTE.rite.inkDeep,
            borderTop: '1px solid rgba(207, 198, 240, 0.14)',
          }}
        >
          {lines.map((_, dotIdx) => (
            <span
              key={dotIdx}
              style={{
                width: dotIdx === index ? '24px' : '8px',
                height: '3px',
                borderRadius: '2px',
                backgroundColor:
                  dotIdx === index
                    ? accentHex
                    : dotIdx < index
                      ? 'rgba(244, 240, 232, 0.55)'
                      : 'rgba(244, 240, 232, 0.2)',
                transition: 'width 200ms ease, background-color 200ms ease',
              }}
            />
          ))}
        </div>
      </footer>
    </div>
  );
}
