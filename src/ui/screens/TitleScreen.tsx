import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  getContentGate,
} from '../../config/contentGate';
import { t } from '../../data/i18n';
import { PALETTE } from '../../data/palette';
import { preload3DAvatars } from '../../scene/AvatarRenderer';
import {
  FracturedRingTitleScene,
  type TitleSceneDiagnostics,
  type TitleScenePhase,
} from '../../scene/title/FracturedRingTitleScene';
import { resolveTitleRingProgress } from '../../scene/title/titleProgress';
import type { GameSettings, SaveData } from '../../storage/saveStore';

interface TitleScreenProps {
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onPreloadCampaign?: () => void;
  onOpenCampaign: () => void;
  onOpenLocalDraft: () => void;
  onStartQuickSkirmish: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

declare global {
  interface Window {
    __AIZN_TITLE_DIAG__?: () => TitleSceneDiagnostics | null;
  }
}

/**
 * Tracks whether the Title Screen intro has already played in the current browser session.
 * Returning to Title from another screen skips directly to idle.
 */
let hasPlayedTitleIntroInSession = false;

export function resetTitleIntroSessionFlagForTests(): void {
  hasPlayedTitleIntroInSession = false;
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Title Screen — "Cincin Waktu yang Pecah":
 * - Zero characters; standalone procedural Three.js scene (src/scene/title/).
 * - Variasi 2 "Prasasti Retak (Time Shear)" wordmark (Marcellus, tight AIZN ZERO spacing,
 *   never moves, >= 12:1 contrast without a background box).
 * - Silent waiting gate ("Tekan untuk mulai" / "Press to start") -> <= 4s intro once per session
 *   (second tap skips) -> idle ambient motion -> ~0.8s fly-through transition into Campaign.
 */
export function TitleScreen({
  saveData,
  contentGate,
  onPreloadCampaign,
  onOpenCampaign,
  onOpenLocalDraft,
  onStartQuickSkirmish,
  onOpenCodex,
  onOpenSettings,
}: TitleScreenProps) {
  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const lang = saveData.settings.language;
  const reduceFlash = saveData.settings.reduceFlash;

  const ringProgress = useMemo(
    () => resolveTitleRingProgress(saveData, gate),
    [saveData, gate],
  );

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotionNow());
  const [phase, setPhase] = useState<TitleScenePhase>(() =>
    hasPlayedTitleIntroInSession ? 'idle' : 'waiting',
  );
  const [introTitleVisible, setIntroTitleVisible] = useState<boolean>(
    () => hasPlayedTitleIntroInSession,
  );
  const [introMenuVisible, setIntroMenuVisible] = useState<boolean>(
    () => hasPlayedTitleIntroInSession,
  );
  const [transitionVeilOpacity, setTransitionVeilOpacity] = useState<number>(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<FracturedRingTitleScene | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const isTransitioningRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);
  const cancelIntroAudioRef = useRef<(() => void) | null>(null);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Listen to OS prefers-reduced-motion changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep Stage 1 portrait preloading active while on Title Screen
  useEffect(() => {
    preload3DAvatars(['kaelen', 'enemy_rail_hound']);
  }, []);

  // Keep browser silent during initial waiting phase; start soft Title ambience + preload Map once idle
  useEffect(() => {
    if (phase === 'waiting') {
      soundEngine.setMusicTheme('none');
      soundEngine.stopTitleAmbience();
    } else if (phase === 'idle') {
      soundEngine.setMusicTheme('menu');
      soundEngine.startTitleAmbience();
      onPreloadCampaign?.();
    } else if (phase === 'transitioning') {
      soundEngine.stopTitleAmbience();
    }
  }, [phase, onPreloadCampaign]);

  // Mount & cleanly dispose the standalone procedural Title scene
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    setWebglFailed(false);
    const scene = new FracturedRingTitleScene({
      container,
      quality: saveData.settings.quality,
      progress: ringProgress,
      initialPhase: phase,
      reducedMotion,
      reduceFlash,
      onWebGLUnavailable: () => setWebglFailed(true),
      onTimeStutter: () => soundEngine.playTitleTimeStutter(),
      onDistantBell: () => soundEngine.playTitleDistantBell(),
    });
    sceneRef.current = scene;
    window.__AIZN_TITLE_DIAG__ = () => sceneRef.current?.getDiagnostics() ?? null;

    return () => {
      window.__AIZN_TITLE_DIAG__ = undefined;
      scene.dispose();
      sceneRef.current = null;
    };
    // Only recreate WebGLRenderer when quality changes; phase/progress/a11y update in place
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveData.settings.quality]);

  // Sync progress, phase, and accessibility in place without recreating WebGL canvas
  useEffect(() => {
    sceneRef.current?.applyProgressState(ringProgress);
  }, [ringProgress]);

  useEffect(() => {
    sceneRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    sceneRef.current?.setAccessibility(reducedMotion, reduceFlash);
  }, [reducedMotion, reduceFlash]);

  // Cleanup any pending intro/transition timers & ambient audio on unmount
  useEffect(() => {
    return () => {
      clearScheduledTimers();
      cancelIntroAudioRef.current?.();
      cancelIntroAudioRef.current = null;
      soundEngine.stopTitleAmbience();
    };
  }, [clearScheduledTimers]);

  const finishIntroImmediately = useCallback(() => {
    clearScheduledTimers();
    cancelIntroAudioRef.current?.();
    cancelIntroAudioRef.current = null;
    hasPlayedTitleIntroInSession = true;
    setIntroTitleVisible(true);
    setIntroMenuVisible(true);
    setPhase('idle');
    soundEngine.setMusicTheme('menu');
  }, [clearScheduledTimers]);

  const startIntroSequence = useCallback(() => {
    if (isTransitioningRef.current) return;
    hasPlayedTitleIntroInSession = true;

    // prefers-reduced-motion: skip animated intro, crossfade straight to idle
    if (reducedMotion) {
      soundEngine.playAxiomClick();
      setIntroTitleVisible(true);
      setIntroMenuVisible(true);
      setPhase('idle');
      soundEngine.setMusicTheme('menu');
      return;
    }

    setPhase('intro');
    setIntroTitleVisible(false);
    setIntroMenuVisible(false);
    cancelIntroAudioRef.current = soundEngine.playTitleIntroSequence(reduceFlash);

    clearScheduledTimers();
    timersRef.current.push(
      window.setTimeout(() => setIntroTitleVisible(true), 2550),
      window.setTimeout(() => setIntroMenuVisible(true), 3150),
      window.setTimeout(() => {
        cancelIntroAudioRef.current = null;
        setPhase('idle');
        soundEngine.setMusicTheme('menu');
      }, 3800),
    );
  }, [clearScheduledTimers, reduceFlash, reducedMotion]);

  const handleWaitingOrIntroInteract = useCallback(() => {
    if (isTransitioningRef.current) return;
    if (phase === 'waiting') {
      startIntroSequence();
    } else if (phase === 'intro') {
      finishIntroImmediately();
    }
  }, [phase, startIntroSequence, finishIntroImmediately]);

  // Allow keyboard Enter/Space to start or skip the intro cleanly
  useEffect(() => {
    if (phase !== 'waiting' && phase !== 'intro') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleWaitingOrIntroInteract();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleWaitingOrIntroInteract]);

  const handleEnterCampaign = useCallback(() => {
    if (isTransitioningRef.current || phase !== 'idle') return;
    isTransitioningRef.current = true;
    clearScheduledTimers();
    onPreloadCampaign?.();

    if (reducedMotion) {
      soundEngine.playSeamWipe();
      setTransitionVeilOpacity(0.55);
      timersRef.current.push(
        window.setTimeout(() => {
          onOpenCampaign();
        }, 140),
      );
      return;
    }

    soundEngine.playTitleEnterTransition();
    setPhase('transitioning');
    // Seamless fly-through straight into preloaded Map (zero black dead gap!)
    timersRef.current.push(
      window.setTimeout(() => setTransitionVeilOpacity(0.45), 540),
      window.setTimeout(() => {
        onOpenCampaign();
      }, 680),
    );
  }, [phase, clearScheduledTimers, reducedMotion, onOpenCampaign, onPreloadCampaign]);

  const guardInstantNav = (fn: () => void, clickKind: 'axiom' | 'rite') => {
    if (isTransitioningRef.current || phase !== 'idle') return;
    if (clickKind === 'rite') soundEngine.playRiteClick();
    else soundEngine.playAxiomClick();
    fn();
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (isTransitioningRef.current) {
      e.preventDefault();
      return;
    }
    const nav = navRef.current;
    if (!nav) return;
    if (
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowUp' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight'
    ) {
      return;
    }
    const buttons = Array.from(nav.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    if (buttons.length === 0) return;
    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex < 0) return;

    e.preventDefault();
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (currentIndex + step + buttons.length) % buttons.length;
    buttons[nextIndex].focus();
  };

  const primaryLabel = ringProgress.hasStartedCampaign
    ? t(lang, 'title.continueCampaign')
    : t(lang, 'title.startCampaign');

  const showWordmark = phase === 'idle' || phase === 'transitioning' || introTitleVisible;
  const showMenu = phase === 'idle' || introMenuVisible;

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: PALETTE.title.ringCoreVoid,
        color: PALETTE.crossphase.white,
      }}
      onClick={phase === 'waiting' || phase === 'intro' ? handleWaitingOrIntroInteract : undefined}
    >
      {/* WebGL Procedural Fractured Ring Canvas */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-0"
        aria-hidden="true"
      />

      {/* Two-Color Diagonal CSS Fallback when WebGL fails */}
      {webglFailed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: `linear-gradient(125deg, ${PALETTE.title.skyAxiomDeep} 0%, ${PALETTE.title.skyAxiomMid} 47%, ${PALETTE.title.seamFracture} 50%, ${PALETTE.title.skyRiteMid} 53%, ${PALETTE.title.skyRiteDeep} 100%)`,
          }}
        />
      )}

      {/* Subtle Bottom Gradient Scrim for Boxless Menu Legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[36%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(11, 11, 20, 0) 0%, rgba(11, 11, 20, 0.62) 55%, rgba(11, 11, 20, 0.88) 100%)',
        }}
      />

      {/* Main Centered Layer */}
      <main className="relative z-20 h-full w-full">
        {/* Waiting Gate Prompt (Silent until first tap/click/key) */}
        {phase === 'waiting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleWaitingOrIntroInteract();
              }}
              className="tap-target px-8 py-4 font-display uppercase tracking-[0.26em] transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{
                fontSize: 'clamp(16px, 2.5vh, 24px)',
                color: PALETTE.crossphase.white,
                outlineColor: PALETTE.title.seamFracture,
                textShadow: '0 2px 22px rgba(11, 11, 20, 0.96)',
                opacity: 0.92,
              }}
            >
              {t(lang, 'title.pressToStart')}
            </button>
          </div>
        )}

        {/* Variasi 2 — "Prasasti Retak (Time Shear)" Wordmark Inside Exact Raised Ring Core */}
        <div
          className="pointer-events-none absolute inset-x-0 top-[35.5%] md:top-[39.5%] flex flex-col items-center justify-center text-center px-4 transition-opacity duration-500"
          style={{
            transform: 'translateY(-50%)',
            opacity: showWordmark ? (phase === 'transitioning' ? 0.12 : 1) : 0,
          }}
        >
          {saveData.zeroMeridianEmblem && (
            <div
              className="mb-1 font-ui font-semibold uppercase tracking-[0.22em]"
              style={{
                fontSize: 'clamp(12px, 1.45vh, 14px)',
                color: PALETTE.rite.bronzeLight,
              }}
            >
              Zero-Meridian Emblem
            </div>
          )}

          {/* Monumental Marcellus Time-Shear Lockup (tight gap between AIZN and ZERO) */}
          <div className="relative inline-block">
            <h1 className="sr-only">AIZN ZERO Crossphase</h1>
            <div
              aria-hidden="true"
              className="relative"
              style={{
                fontSize: 'clamp(28px, 6.2vh, 62px)',
                lineHeight: 1.05,
                letterSpacing: '0.14em',
              }}
            >
              {/* Invisible layout sizer so exact width/height stays rock-solid */}
              <span className="font-display invisible whitespace-nowrap inline-flex items-baseline pl-[0.14em]">
                <span style={{ fontSize: '1.14em' }}>A</span>IZN
                <span className="inline-block" style={{ width: '0.38em' }} />
                ZER<span style={{ fontSize: '1.14em' }}>O</span>
              </span>

              {/* Upper-Left Sheared Half (Axiom cool porcelain glow) */}
              <span
                className="font-display absolute inset-0 flex items-baseline justify-center whitespace-nowrap pl-[0.14em]"
                style={{
                  color: PALETTE.crossphase.white,
                  clipPath: 'polygon(0 0, 100% 0, 100% 34%, 0 64%)',
                  transform: 'translate(-2px, -1px)',
                  textShadow: '0 0 22px rgba(68, 181, 167, 0.34), 0 4px 20px rgba(11, 11, 20, 0.96)',
                }}
              >
                <span style={{ fontSize: '1.14em' }}>A</span>IZN
                <span className="inline-block" style={{ width: '0.38em' }} />
                ZER<span style={{ fontSize: '1.14em' }}>O</span>
              </span>

              {/* Lower-Right Sheared Half (Rite warm crimson glow) */}
              <span
                className="font-display absolute inset-0 flex items-baseline justify-center whitespace-nowrap pl-[0.14em]"
                style={{
                  color: PALETTE.axiom.porcelain,
                  clipPath: 'polygon(0 64%, 100% 34%, 100% 100%, 0 100%)',
                  transform: 'translate(2px, 1px)',
                  textShadow: '0 0 22px rgba(216, 75, 55, 0.30), 0 4px 20px rgba(11, 11, 20, 0.96)',
                }}
              >
                <span style={{ fontSize: '1.14em' }}>A</span>IZN
                <span className="inline-block" style={{ width: '0.38em' }} />
                ZER<span style={{ fontSize: '1.14em' }}>O</span>
              </span>

              {/* Razor-Thin Seam Shear Filament Cutting Across the Split */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                viewBox="0 0 400 72"
                preserveAspectRatio="none"
                fill="none"
              >
                <line
                  x1="-4"
                  y1="47"
                  x2="404"
                  y2="24"
                  stroke={PALETTE.title.seamFracture}
                  strokeWidth="1.4"
                  opacity="0.82"
                />
                <line
                  x1="108"
                  y1="40.5"
                  x2="292"
                  y2="30.2"
                  stroke={PALETTE.title.seamCore}
                  strokeWidth="0.9"
                  opacity="0.94"
                />
              </svg>
            </div>
          </div>

          {/* Subtitle: CROSSPHASE written cleanly as one unified word (no split/icon) */}
          <div
            aria-hidden="true"
            className="mt-2 sm:mt-2.5 font-display uppercase tracking-[0.24em] pl-[0.24em]"
            style={{
              fontSize: 'clamp(13px, 2.0vh, 19px)',
              color: PALETTE.title.seamFracture,
              textShadow: '0 2px 16px rgba(11, 11, 20, 0.96)',
            }}
          >
            CROSSPHASE
          </div>
        </div>

        {/* Bottom-Center Boxless Menu (Zero Boxes, >= 44x44px Targets, Keyboard Ready) */}
        <nav
          ref={navRef}
          aria-label="Main Menu"
          onKeyDown={handleMenuKeyDown}
          className="absolute inset-x-0 bottom-2 sm:bottom-5 lg:bottom-8 flex flex-col items-center gap-0.5 sm:gap-1.5 px-4 transition-opacity duration-500"
          style={{
            opacity: showMenu && phase !== 'transitioning' ? 1 : 0,
            pointerEvents: phase === 'idle' ? 'auto' : 'none',
          }}
        >
          {/* Primary Campaign Action + Next Stage Context Line */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={handleEnterCampaign}
              onMouseEnter={() => {
                sceneRef.current?.setCampaignFocus(true);
                onPreloadCampaign?.();
              }}
              onMouseLeave={() => sceneRef.current?.setCampaignFocus(false)}
              onFocus={() => {
                sceneRef.current?.setCampaignFocus(true);
                onPreloadCampaign?.();
              }}
              onBlur={() => sceneRef.current?.setCampaignFocus(false)}
              className="tap-target px-6 py-1.5 font-display tracking-[0.1em] transition-opacity opacity-95 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{
                fontSize: 'clamp(18px, 2.8vh, 28px)',
                color: PALETTE.crossphase.white,
                outlineColor: PALETTE.title.seamFracture,
                textShadow: '0 2px 16px rgba(11, 11, 20, 0.95)',
                borderBottom: `2px solid ${PALETTE.title.ringAxiomEdge}`,
              }}
            >
              {primaryLabel}
            </button>

            <div
              className="mt-1 font-ui tracking-[0.08em]"
              style={{
                fontSize: 'clamp(13px, 1.65vh, 16px)',
                color: PALETTE.rite.bronzeLight,
                textShadow: '0 2px 12px rgba(11, 11, 20, 0.95)',
              }}
            >
              Stage {ringProgress.nextStageNumber} - {ringProgress.nextStageName}
            </div>
          </div>

          {/* Secondary Boxless Menu Items */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 sm:gap-x-7 gap-y-0.5">
            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={() => guardInstantNav(onOpenCodex, 'rite')}
              className="tap-target px-3 py-1 font-ui font-semibold tracking-[0.08em] opacity-88 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{
                fontSize: 'clamp(14px, 1.95vh, 18px)',
                color: PALETTE.axiom.porcelain,
                outlineColor: PALETTE.title.seamFracture,
                textShadow: '0 2px 12px rgba(11, 11, 20, 0.95)',
              }}
            >
              {t(lang, 'title.codex')}
            </button>

            {gate.allowLocalDraft && (
              <button
                type="button"
                disabled={phase !== 'idle'}
                onClick={() => guardInstantNav(onOpenLocalDraft, 'axiom')}
                className="tap-target px-3 py-1 font-ui font-semibold tracking-[0.08em] opacity-88 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4"
                style={{
                  fontSize: 'clamp(14px, 1.95vh, 18px)',
                  color: PALETTE.axiom.porcelain,
                  outlineColor: PALETTE.title.seamFracture,
                  textShadow: '0 2px 12px rgba(11, 11, 20, 0.95)',
                }}
              >
                {t(lang, 'title.localDraft')}
              </button>
            )}

            {gate.allowQuickSkirmish && (
              <button
                type="button"
                disabled={phase !== 'idle'}
                onClick={() => guardInstantNav(onStartQuickSkirmish, 'axiom')}
                className="tap-target px-3 py-1 font-ui font-semibold tracking-[0.08em] opacity-88 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4"
                style={{
                  fontSize: 'clamp(14px, 1.95vh, 18px)',
                  color: PALETTE.axiom.porcelain,
                  outlineColor: PALETTE.title.seamFracture,
                  textShadow: '0 2px 12px rgba(11, 11, 20, 0.95)',
                }}
              >
                {t(lang, 'title.quickSkirmish')}
              </button>
            )}

            <button
              type="button"
              disabled={phase !== 'idle'}
              onClick={() => guardInstantNav(onOpenSettings, 'axiom')}
              className="tap-target px-3 py-1 font-ui font-semibold tracking-[0.08em] opacity-88 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4"
              style={{
                fontSize: 'clamp(14px, 1.95vh, 18px)',
                color: PALETTE.axiom.porcelain,
                outlineColor: PALETTE.title.seamFracture,
                textShadow: '0 2px 12px rgba(11, 11, 20, 0.95)',
              }}
            >
              {t(lang, 'title.settings')}
            </button>
          </div>
        </nav>
      </main>

      {/* Soft Seam-Tinted Crossfade Veil (zero dead black pause, respects reduceFlash) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 transition-opacity duration-150"
        style={{
          background: reduceFlash || reducedMotion
            ? PALETTE.title.ringCoreVoid
            : `radial-gradient(circle at 60% 34%, ${PALETTE.title.seamFracture} 0%, ${PALETTE.title.ringCoreVoid} 72%)`,
          opacity: transitionVeilOpacity,
        }}
      />
    </div>
  );
}
