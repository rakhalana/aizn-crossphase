import { useEffect, useRef, useState } from 'react';
import { PALETTE } from '../data/palette';
import { KAELEN_CUTIN_ANCHORS } from './protoCutInAnchors';
import {
  CUTIN_ANIM_SPEC,
  KAELEN_CLIPS,
  KAELEN_EXPRESSIONS,
  ULTIMATE_TIMING,
  type KaelenClipName,
  type KaelenExpression,
  type ProtoCameraView,
  type ProtoMetrics,
  type ProtoMode,
  type ProtoQuality,
  type ProtoRunnerHandle,
  type ProtoStudioPoseName,
  type UltimateOverlayState,
} from './protoTypes';
import { createVrmBaselineRunner } from './vrmBaselineRunner';

const CAMERA_VIEWS: readonly { id: ProtoCameraView; label: string }[] = [
  { id: 'battle', label: 'Battle' },
  { id: 'closeup', label: 'Close-Up' },
  { id: 'hero_34', label: 'Hero 3/4' },
  { id: 'ots', label: 'OTS' },
  { id: 'overview', label: 'Overview' },
];

const INITIAL_OVERLAY: UltimateOverlayState = {
  active: false,
  actionKind: 'ultimate',
  beatLabel: 'Idle',
  timeSec: 0,
  domainActive: false,
  flashAlpha: 0,
  flashColor: 'teal',
  impactFrameAlpha: 0,
  domainShutterAlpha: 0,
  speedLinesAlpha: 0,
  vignetteAlpha: 0,
  splashCutIn: null,
  cutInTitle: null,
  cutInTag: null,
  damagePopup: null,
  totalBanner: null,
};

function readInitialParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(key);
}

function detectReducedMotionPref(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function ProtoBlockyApp() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const runnerRef = useRef<ProtoRunnerHandle | null>(null);

  const [mode, setMode] = useState<ProtoMode>(() =>
    readInitialParam('mode') === 'vrm' ? 'vrm' : 'blocky',
  );
  const [quality, setQuality] = useState<ProtoQuality>(() =>
    readInitialParam('quality') === 'mobile' ? 'mobile' : 'standard',
  );
  const [reducedEffects, setReducedEffects] = useState<boolean>(() => {
    const p = readInitialParam('reduced');
    if (p === '1') return true;
    if (p === '0') return false;
    return detectReducedMotionPref();
  });
  const [reduceFlash, setReduceFlash] = useState<boolean>(() => {
    const p = readInitialParam('reduceFlash');
    if (p === '1') return true;
    if (p === '0') return false;
    const red = readInitialParam('reduced');
    if (red === '1') return true;
    return detectReducedMotionPref();
  });
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [showSplashPreview, setShowSplashPreview] = useState<boolean>(false);
  const [splashLayeredBg, setSplashLayeredBg] = useState<boolean>(true);
  const [showBattleHud, setShowBattleHud] = useState<boolean>(() => readInitialParam('hud') !== '0');
  const [hideUi] = useState<boolean>(() => readInitialParam('ui') === '0');
  const [forceHudInCleanMode] = useState<boolean>(() => readInitialParam('hud') === '1');

  const [activeClip, setActiveClip] = useState<KaelenClipName>('idle');
  const [activeExpr, setActiveExpr] = useState<KaelenExpression>('neutral');
  const [activeView, setActiveView] = useState<ProtoCameraView>('battle');
  const [overlay, setOverlay] = useState<UltimateOverlayState>(INITIAL_OVERLAY);
  const [metrics, setMetrics] = useState<ProtoMetrics | null>(null);
  const assetsPreloadedRef = useRef<boolean>(false);

  // Eagerly preload & decode all 3D-rendered Cut-In & Splash PNGs on mount (zero first-trigger blink!)
  useEffect(() => {
    const urls = [
      '/assets/proto/kaelen_ult_cutin_anim.png',
      '/assets/proto/kaelen_ult_cutin_char.png',
      '/assets/proto/kaelen_ult_cutin_bg.png',
      '/assets/proto/kaelen_splash_full.png',
      '/assets/proto/kaelen_splash_bg.png',
      '/assets/proto/kaelen_splash_fg.png',
      '/assets/proto/kaelen_portrait.png',
      '/assets/proto/kaelen_party_bust.png',
      '/assets/proto/hound_portrait.png',
    ];
    let cancelled = false;
    const loaders = urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            if (typeof img.decode === 'function') {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              resolve();
            }
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    );
    void Promise.all(loaders).then(() => {
      if (!cancelled) assetsPreloadedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let runner: ProtoRunnerHandle | null = null;

    const mount = async () => {
      if (mode === 'vrm') {
        runner = createVrmBaselineRunner(el, quality, reducedEffects, setOverlay);
      } else {
        const mod = await import('./blockyProtoRunner');
        if (cancelled) return;
        runner = mod.createBlockyProtoRunner(el, quality, reducedEffects, setOverlay);
      }

      if (cancelled) {
        runner.dispose();
        return;
      }

      runnerRef.current = runner;
      runner.setSpeedMultiplier?.(speedMultiplier);
      runner.setReduceFlash?.(reduceFlash);

      (window as unknown as Record<string, unknown>).__PROTO__ = {
        isReady: () => Boolean(runner?.isReady() && assetsPreloadedRef.current),
        setMode: (nextMode: ProtoMode) => setMode(nextMode),
        setCameraView: (view: ProtoCameraView, instant = true) => {
          setActiveView(view);
          runner?.setCameraView(view, instant);
        },
        setClip: (clip: KaelenClipName) => {
          setActiveClip(clip);
          runner?.setClip(clip);
        },
        setExpression: (expr: KaelenExpression) => {
          setActiveExpr(expr);
          runner?.setExpression(expr);
        },
        setReducedEffects: (enabled: boolean) => {
          setReducedEffects(enabled);
          runner?.setReducedEffects(enabled);
        },
        setReduceFlash: (enabled: boolean) => {
          setReduceFlash(enabled);
          runner?.setReduceFlash?.(enabled);
        },
        setQuality: (nextQ: ProtoQuality) => {
          setQuality(nextQ);
          runner?.setQuality(nextQ);
        },
        setSpeedMultiplier: (s: 1 | 2) => {
          setSpeedMultiplier(s);
          runner?.setSpeedMultiplier?.(s);
        },
        setStudioPose: (pose: ProtoStudioPoseName | null, bgHex?: string, framePhase?: number) => {
          runner?.setStudioPose?.(pose, bgHex, framePhase);
        },
        getStudioAnchors: () => runner?.getStudioAnchors?.() ?? null,
        setCustomCamera: (
          pos: [number, number, number],
          look: [number, number, number],
          fov?: number,
        ) => {
          runner?.setCustomCamera?.(pos, look, fov);
        },
        captureStudioPng: () => runner?.captureStudioPng?.() ?? '',
        seekClip: (clip: KaelenClipName, timeSec: number) => runner?.seekClip?.(clip, timeSec),
        setSplashPreview: (open: boolean) => setShowSplashPreview(open),
        setSplashLayeredBg: (layered: boolean) => setSplashLayeredBg(layered),
        setBattleHud: (open: boolean) => setShowBattleHud(open),
        playSkill: () => runner?.playSkill?.(),
        seekSkill: (t: number) => runner?.seekSkill?.(t),
        playUltimate: () => runner?.playUltimate(),
        skipUltimate: () => runner?.skipUltimate(),
        seekUltimate: (t: number) => runner?.seekUltimate(t),
        resetMetricsWindow: () => runner?.resetMetricsWindow(),
        getMetrics: () => runner?.getMetrics() ?? null,
      };
    };

    void mount();

    const metricsInterval = window.setInterval(() => {
      if (runnerRef.current) {
        setMetrics(runnerRef.current.getMetrics());
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearInterval(metricsInterval);
      if (runner) {
        runner.dispose();
      }
      runnerRef.current = null;
      setOverlay(INITIAL_OVERLAY);
    };
  }, [mode]);

  useEffect(() => {
    runnerRef.current?.setQuality(quality);
  }, [quality]);

  useEffect(() => {
    runnerRef.current?.setReducedEffects(reducedEffects);
  }, [reducedEffects]);

  useEffect(() => {
    runnerRef.current?.setReduceFlash?.(reduceFlash);
  }, [reduceFlash]);

  useEffect(() => {
    runnerRef.current?.setSpeedMultiplier?.(speedMultiplier);
  }, [speedMultiplier]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setShowSplashPreview(false);
        runnerRef.current?.playUltimate();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        setShowSplashPreview(false);
        runnerRef.current?.playSkill?.();
      } else if (e.code === 'Escape') {
        const m = runnerRef.current?.getMetrics();
        if (m?.actionActive && m.activeActionKind === 'ultimate') {
          // Escape shortcut disabled during Ultimate scene per v2.2 spec
          return;
        }
        setShowSplashPreview(false);
        runnerRef.current?.skipUltimate();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 920;
  const dmgFontSize =
    mode === 'vrm'
      ? isMobileViewport
        ? 18
        : 22
      : overlay.damagePopup?.tier === 'finisher'
        ? isMobileViewport
          ? 44
          : 68
        : overlay.damagePopup?.tier === 'tick'
          ? isMobileViewport
            ? 28
            : 44
          : isMobileViewport
            ? 34
            : 50;

  // =========================================================================
  // v2.4 LIVING 6-FRAME BREAKOUT CUT-IN & AGGRESSIVE EYE-ANCHORED ZOOM-LOCK (0.00 -> 1.15s)
  // - 0.00 - 0.88s: Real 6-frame 3D swaying hair/coat/energy sprite + slow camera push-in (1.00 -> 1.08) + teal eye glint!
  // - 0.72 - 0.88s: Enlarged bold optical hex reticle (196px desktop / 118px mobile) snaps onto Kaelen's eye pixel!
  // - 0.88 - 0.93s: Crisp 0.05s lock-hold beat for impact anticipation!
  // - 0.93 - 1.15s: Aggressive eye-anchored zoom surge up to 2.95x + dense radial speed lines!
  // - 1.05 - 1.13s: Thin cyan muzzle tracer shot along exact -24.2 deg diagonal barrel -> 2-3 frame Teal Flash!
  // =========================================================================
  const cutInT = overlay.splashCutIn ? overlay.splashCutIn.timeSec : 0;
  const cutInP = overlay.splashCutIn ? overlay.splashCutIn.progress : 0;
  const cutInEase = 1 - Math.pow(1 - Math.min(1, cutInT / 0.22), 4);
  const cutInCharShiftX = reducedEffects ? 0 : (1 - cutInEase) * 112 - Math.min(cutInT, 0.88) * 16;
  const cutInTitleShiftX = reducedEffects ? 0 : (1 - cutInEase) * -96 + Math.min(cutInT, 0.88) * 10;

  // Deterministic 6-frame sprite selector (identical across Layer 3 masked body & Layer 4 unmasked head -> 0 seam!)
  const animFrameIdx = reducedEffects
    ? 0
    : Math.floor(cutInT * 9.5) % CUTIN_ANIM_SPEC.frames;
  const animCol = animFrameIdx % CUTIN_ANIM_SPEC.cols;
  const animRow = Math.floor(animFrameIdx / CUTIN_ANIM_SPEC.cols);
  const spriteImgStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: `${CUTIN_ANIM_SPEC.cols * 100}%`,
    height: `${CUTIN_ANIM_SPEC.rows * 100}%`,
    maxWidth: 'none',
    transform: `translate3d(${(-animCol * (100 / CUTIN_ANIM_SPEC.cols)).toFixed(4)}%, ${(-animRow * (100 / CUTIN_ANIM_SPEC.rows)).toFixed(4)}%, 0)`,
    display: 'block',
  };

  // Slow continuous camera push-in (1.00 -> 1.08) eliminating any static-image freeze!
  const pushInScale = reducedEffects
    ? 1.0
    : 1.0 + Math.min(1, cutInT / ULTIMATE_TIMING.cutInLockAt) * 0.08;

  // Glowing teal eye flare intensity (subtle pulse on entrance -> sharp glint on lock!)
  const eyeFlarePulse =
    overlay.splashCutIn && !reducedEffects
      ? Math.min(1, cutInT / 0.28) * (0.58 + 0.24 * Math.sin(cutInT * 14) + (cutInT >= ULTIMATE_TIMING.cutInLockAt ? 0.35 : 0))
      : 0;

  // Bold Optical Reticle Lock (0.72 -> 0.88s) + 0.05s Lock-Hold (0.88 -> 0.93s)
  const reticleActive = Boolean(overlay.splashCutIn && cutInT >= ULTIMATE_TIMING.cutInLockStart);
  const reticleContract = Math.min(
    1,
    Math.max(
      0,
      (cutInT - ULTIMATE_TIMING.cutInLockStart) /
        (ULTIMATE_TIMING.cutInLockAt - ULTIMATE_TIMING.cutInLockStart),
    ),
  );
  const reticleLocked = cutInT >= ULTIMATE_TIMING.cutInLockAt;
  const reticleLockAge = Math.max(0, cutInT - ULTIMATE_TIMING.cutInLockAt);
  const reticleSnapPop = reticleLocked && reticleLockAge < 0.05 ? 1 + (1 - reticleLockAge / 0.05) * 0.16 : 1.0;
  const reticleScale = reticleLocked ? reticleSnapPop : 2.65 - 1.65 * (1 - Math.pow(1 - reticleContract, 3));
  const reticleRotDeg = reticleLocked ? 0 : (1 - reticleContract) * 72;

  // Aggressive Eye-Anchored Zoom Rush (0.93 -> 1.15s: surges aggressively up to 2.95x!)
  const zoomRaw = Math.min(
    1,
    Math.max(
      0,
      (cutInT - ULTIMATE_TIMING.cutInZoomStart) /
        (ULTIMATE_TIMING.splashEnd - ULTIMATE_TIMING.cutInZoomStart),
    ),
  );
  const zoomEase = Math.pow(zoomRaw, 2.35);
  const cutInZoomScale = 1 + zoomEase * (reducedEffects ? 0.14 : 1.95);

  // Pre-Flash Thin Muzzle Tracer Beam (1.05 -> 1.13s)
  const tracerRaw =
    cutInT >= ULTIMATE_TIMING.cutInTracerStart
      ? Math.min(1, (cutInT - ULTIMATE_TIMING.cutInTracerStart) / 0.075)
      : 0;

  // Shared 16:9 Character Frame positioning (identical between Layer 3 masked body, Layer 4 pop-out head & Layer 5 FX!)
  const charOverlayStyle: React.CSSProperties = {
    position: 'absolute',
    right: isMobileViewport ? '-2%' : '0%',
    top: '0%',
    height: '100%',
    aspectRatio: '16 / 9',
    transform: `translateX(${cutInCharShiftX.toFixed(1)}px) scale(${pushInScale.toFixed(4)})`,
    transformOrigin: `${(KAELEN_CUTIN_ANCHORS.eyeX * 100).toFixed(2)}% ${(KAELEN_CUTIN_ANCHORS.eyeY * 100).toFixed(2)}%`,
    pointerEvents: 'none',
  };
  const charFrameStyle: React.CSSProperties = {
    ...charOverlayStyle,
    overflow: 'hidden',
  };

  // Diagonal banner polygon coordinates (shared verbatim by Layer 1 bg, Layer 2 borders, Layer 3 body, Layer 4 head!)
  const bannerTopL = isMobileViewport ? 32 : 33;
  const bannerTopR = isMobileViewport ? 23 : 24;
  const bannerBotR = isMobileViewport ? 85 : 84;
  const bannerBotL = isMobileViewport ? 94 : 93;
  const bannerClipPoly = `polygon(0% ${bannerTopL}%, 100% ${bannerTopR}%, 100% ${bannerBotR}%, 0% ${bannerBotL}%)`;
  // Complementary pop-out clip STRICTLY above the top diagonal border (+0.14% micro-overlap inside opaque neck prevents hairline crack!)
  const headBreakoutClipPoly = `polygon(0% 0%, 100% 0%, 100% ${(bannerTopR + 0.14).toFixed(2)}%, 0% ${(bannerTopL + 0.14).toFixed(2)}%)`;

  // Compute exact viewport-space eye coordinate for the Master Zoom Wrapper's transformOrigin
  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1920;
  const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 1080;
  const frameH = vh;
  const frameW = frameH * (16 / 9);
  const frameRightPx = vw * (isMobileViewport ? -0.02 : 0);
  const frameLeftPx = vw - frameRightPx - frameW + cutInCharShiftX;
  const frameTopPx = 0;
  const eyeViewportXPct = ((frameLeftPx + frameW * KAELEN_CUTIN_ANCHORS.eyeX) / vw) * 100;
  const eyeViewportYPct = ((frameTopPx + frameH * KAELEN_CUTIN_ANCHORS.eyeY) / vh) * 100;

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: PALETTE.axiom.outline,
        color: PALETTE.axiom.porcelain,
        fontFamily: 'system-ui, -apple-system, sans-serif',
        userSelect: 'none',
      }}
    >
      {/* 3D WebGL Canvas Mount (with 2-frame high-contrast Anime Impact Frame filter!) */}
      <div
        ref={containerRef}
        style={{
          position: 'absolute',
          inset: 0,
          filter:
            overlay.impactFrameAlpha > 0.05 && !reducedEffects
              ? `contrast(2.6) saturate(0.15) invert(${overlay.impactFrameAlpha > 0.45 ? 1 : 0})`
              : 'none',
        }}
      />

      {/* Cinematic Vignette */}
      {overlay.vignetteAlpha > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: `radial-gradient(ellipse at center, rgba(8,18,30,0) 40%, rgba(8,18,30,${overlay.vignetteAlpha.toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* 2-Frame Anime Impact Frame Stylized Graphic Burst (off in Reduced FX) */}
      {overlay.impactFrameAlpha > 0.05 && !reducedEffects && (
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            opacity: overlay.impactFrameAlpha,
          }}
        >
          {Array.from({ length: 36 }).map((_, idx) => {
            const angle = (idx / 36) * Math.PI * 2;
            const rIn = 180 + (idx % 4) * 65;
            const rOut = 1340;
            return (
              <line
                key={idx}
                x1={960 + Math.cos(angle) * rIn}
                y1={540 + Math.sin(angle) * rIn}
                x2={960 + Math.cos(angle) * rOut}
                y2={540 + Math.sin(angle) * rOut}
                stroke={idx % 2 === 0 ? '#0A121D' : '#48E0D2'}
                strokeWidth={idx % 3 === 0 ? 12 : 5}
              />
            );
          })}
        </svg>
      )}

      {/* Full-Opacity Iris Aperture Wipe masking Domain Enter seamlessly (2.60 -> 2.90s, zero bg glitch!) */}
      {overlay.domainShutterAlpha > 0.02 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundColor: `rgba(8, 18, 30, ${Math.min(1, overlay.domainShutterAlpha * 1.15).toFixed(3)})`,
            backgroundImage: `radial-gradient(circle at center, rgba(72,224,210,${(overlay.domainShutterAlpha * 0.55).toFixed(3)}) 0%, rgba(8,18,30,${Math.min(1, overlay.domainShutterAlpha * 1.15).toFixed(3)}) 62%)`,
          }}
        />
      )}

      {/* Anime Diagonal Speed Lines Overlay (off in Reduced Effects) */}
      {overlay.speedLinesAlpha > 0.01 && !reducedEffects && (
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            opacity: overlay.speedLinesAlpha,
          }}
        >
          {Array.from({ length: 24 }).map((_, idx) => {
            const angle = (idx / 24) * Math.PI * 2;
            const rInner = 460 + (idx % 3) * 75;
            const rOuter = 1280;
            const x1 = 960 + Math.cos(angle) * rInner;
            const y1 = 540 + Math.sin(angle) * rInner;
            const x2 = 960 + Math.cos(angle) * rOuter;
            const y2 = 540 + Math.sin(angle) * rOuter;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={idx % 3 === 0 ? PALETTE.axiom.tealLight : PALETTE.crossphase.white}
                strokeWidth={idx % 4 === 0 ? 4.5 : 2}
                strokeOpacity={0.62}
              />
            );
          })}
        </svg>
      )}

      {/* v2.3 4-LAYER FRAME-BREAKOUT 3D-BLOCKY CUT-IN + EYE-ANCHORED OPTICAL ZOOM-LOCK (ZERO RIGHT-WIPE!) */}
      {overlay.splashCutIn && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            backgroundColor: '#070F1A',
          }}
        >
          {/* Unified Master Zoom Stage anchored strictly onto Kaelen's exact projected eye pixel! */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${eyeViewportXPct.toFixed(2)}% ${eyeViewportYPct.toFixed(2)}%`,
              transform: `scale(${cutInZoomScale.toFixed(4)})`,
              willChange: 'transform',
            }}
          >
            {/* LAYER 1: Masked Diagonal Banner Backdrop (dedicated architectural/dockyard cut-in BG) */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                clipPath: bannerClipPoly,
                backgroundColor: '#091422',
              }}
            >
              <img
                src="/assets/proto/kaelen_ult_cutin_bg.png"
                alt=""
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: `scale(${(1.02 + cutInP * 0.04).toFixed(3)})`,
                }}
              />
              {/* Left Editorial Gradient Scrim keeping ZERO-POINT RAILGUN ultra-legible */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(96deg, rgba(7,15,26,0.92) 0%, rgba(7,15,26,0.68) 36%, rgba(7,15,26,0.06) 66%, rgba(7,15,26,0.22) 100%)',
                }}
              />
              {/* Subtle Animated Teal Precision Sweep Line */}
              {!reducedEffects && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: '52%',
                    height: 3,
                    transform: `rotate(-3.8deg) translateX(${((cutInP - 0.35) * 440).toFixed(1)}px)`,
                    background: `linear-gradient(90deg, transparent 0%, ${PALETTE.axiom.tealLight} 45%, #FFFFFF 60%, transparent 100%)`,
                    opacity: Math.sin(cutInP * Math.PI) * 0.82,
                  }}
                />
              )}
            </div>

            {/* LAYER 2: Crisp Banner Frame Lines (drawn ABOVE backdrop, strictly BEHIND pop-out head!) */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            >
              <line
                x1="0"
                y1={bannerTopL * 10}
                x2="1000"
                y2={bannerTopR * 10}
                stroke={PALETTE.axiom.tealLight}
                strokeWidth="7"
              />
              <line
                x1="0"
                y1={bannerBotL * 10}
                x2="1000"
                y2={bannerBotR * 10}
                stroke={PALETTE.rite.bronze}
                strokeWidth="7"
              />
            </svg>

            {/* LAYER 3: Animated 6-Frame Character Body Masked Strictly Inside Diagonal Banner */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                clipPath: bannerClipPoly,
              }}
            >
              <div style={charFrameStyle}>
                <img
                  src="/assets/proto/kaelen_ult_cutin_anim.png"
                  alt="Zero-Point Railgun"
                  style={spriteImgStyle}
                />
              </div>
            </div>

            {/* LAYER 4: Animated 6-Frame Unmasked Head Breakout Copy ABOVE Top Border (100% identical frame & transform!) */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                clipPath: headBreakoutClipPoly,
              }}
            >
              <div style={charFrameStyle}>
                <img
                  src="/assets/proto/kaelen_ult_cutin_anim.png"
                  alt=""
                  aria-hidden="true"
                  style={spriteImgStyle}
                />
              </div>
            </div>

            {/* Crisp Bottom Banner Trim Line (foreground over masked torso base, while top cyan line stays BEHIND pop-out head!) */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
              }}
            >
              <line
                x1="0"
                y1={bannerBotL * 10}
                x2="1000"
                y2={bannerBotR * 10}
                stroke={PALETTE.rite.bronze}
                strokeWidth="7"
              />
            </svg>

            {/* LAYER 5: Glowing Eye Flare, Enlarged Bold Optical Reticle & Pre-Flash Diagonal Muzzle Tracer */}
            <div style={charOverlayStyle}>
              {/* Luminous Teal Eye Flare Star Glint pinned strictly to Kaelen's eye coordinate! */}
              {eyeFlarePulse > 0.04 && (
                <svg
                  viewBox="0 0 120 120"
                  style={{
                    position: 'absolute',
                    left: `${(KAELEN_CUTIN_ANCHORS.eyeX * 100).toFixed(2)}%`,
                    top: `${(KAELEN_CUTIN_ANCHORS.eyeY * 100).toFixed(2)}%`,
                    width: isMobileViewport ? 54 : 88,
                    height: isMobileViewport ? 54 : 88,
                    transform: `translate(-50%, -50%) scale(${(0.85 + eyeFlarePulse * 0.35).toFixed(3)})`,
                    opacity: Math.min(0.95, eyeFlarePulse),
                    mixBlendMode: 'screen',
                    pointerEvents: 'none',
                  }}
                >
                  <defs>
                    <radialGradient id="protoEyeGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                      <stop offset="32%" stopColor="#84FFF2" stopOpacity="0.72" />
                      <stop offset="100%" stopColor="#48E0D2" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="60" cy="60" r="34" fill="url(#protoEyeGlow)" />
                  <polygon points="60,8 65,55 112,60 65,65 60,112 55,65 8,60 55,55" fill="#E8FFFD" opacity="0.86" />
                </svg>
              )}

              {/* Enlarged Bold Optical Hex Reticle (196px desktop / 118px mobile; locks 0.88s -> holds 0.05s -> 2.95x zoom!) */}
              {reticleActive && (
                <svg
                  viewBox="0 0 220 220"
                  style={{
                    position: 'absolute',
                    left: `${(KAELEN_CUTIN_ANCHORS.eyeX * 100).toFixed(2)}%`,
                    top: `${(KAELEN_CUTIN_ANCHORS.eyeY * 100).toFixed(2)}%`,
                    width: isMobileViewport ? 118 : 196,
                    height: isMobileViewport ? 118 : 196,
                    transform: `translate(-50%, -50%) scale(${reticleScale.toFixed(3)}) rotate(${reticleRotDeg.toFixed(1)}deg)`,
                    opacity: reticleLocked ? 1.0 : 0.52 + reticleContract * 0.48,
                    filter: reticleLocked
                      ? 'drop-shadow(0 0 14px rgba(100,255,240,0.95))'
                      : 'drop-shadow(0 0 6px rgba(72,224,210,0.65))',
                  }}
                >
                  {/* Bold outer hexagonal optical aperture */}
                  <polygon
                    points="110,14 193,62 193,158 110,206 27,158 27,62"
                    fill="none"
                    stroke={reticleLocked ? '#9CFFF6' : PALETTE.axiom.tealLight}
                    strokeWidth={reticleLocked ? 8 : 6.5}
                  />
                  {/* Corner lock brackets reinforcing optical clamp */}
                  <polyline points="22,68 22,22 68,22" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="152,22 198,22 198,68" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="22,152 22,198 68,198" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="152,198 198,198 198,152" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  {/* Inner counter-spinning dashed ballistic ring */}
                  <circle
                    cx="110"
                    cy="110"
                    r={reticleLocked ? 44 : 56}
                    fill="none"
                    stroke={PALETTE.rite.bronze}
                    strokeWidth="4.8"
                    strokeDasharray="18 11"
                  />
                  {/* Bold cardinal crosshair ticks */}
                  <line x1="110" y1="2" x2="110" y2="38" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="110" y1="182" x2="110" y2="218" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="2" y1="110" x2="38" y2="110" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="182" y1="110" x2="218" y2="110" stroke="#9CFFF6" strokeWidth="6.5" />
                </svg>
              )}

              {/* Pre-Flash Thin Razor Tracer Shot + Muzzle Ignition Star straight from exact 3D Diagonal Railgun Muzzle! */}
              {tracerRaw > 0.01 && (
                <>
                  <div
                    style={{
                      position: 'absolute',
                      left: `${((KAELEN_CUTIN_ANCHORS.muzzleX - 0.012) * 100).toFixed(2)}%`,
                      top: `${(KAELEN_CUTIN_ANCHORS.muzzleY * 100).toFixed(2)}%`,
                      width: `${(480 + tracerRaw * 1360).toFixed(0)}px`,
                      height: isMobileViewport ? 4.5 : 7,
                      transformOrigin: '0% 50%',
                      transform: `translateY(-50%) rotate(${KAELEN_CUTIN_ANCHORS.barrelAngleDeg.toFixed(1)}deg)`,
                      background:
                        'linear-gradient(90deg, #FFFFFF 0%, #98FFF5 18%, #48E0D2 58%, rgba(72,224,210,0.88) 85%, transparent 100%)',
                      boxShadow: '0 0 18px rgba(72,224,210,0.98), 0 0 6px #FFFFFF',
                      opacity: Math.min(1, tracerRaw * 2.4),
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      left: `${(KAELEN_CUTIN_ANCHORS.muzzleX * 100).toFixed(2)}%`,
                      top: `${(KAELEN_CUTIN_ANCHORS.muzzleY * 100).toFixed(2)}%`,
                      width: isMobileViewport ? 24 : 42,
                      height: isMobileViewport ? 24 : 42,
                      transform: `translate(-50%, -50%) scale(${(0.78 + tracerRaw * 0.62).toFixed(2)}) rotate(45deg)`,
                      background:
                        'radial-gradient(circle, #FFFFFF 0%, #84FFF2 42%, rgba(72,224,210,0) 76%)',
                      boxShadow: '0 0 24px rgba(72,224,210,0.95)',
                      opacity: Math.min(1, tracerRaw * 2.6),
                    }}
                  />
                </>
              )}
            </div>

            {/* Bold Radial Zoom Speed Lines centered strictly on Kaelen's eye during 2.95x zoom rush! */}
            {!reducedEffects && zoomRaw > 0.02 && (
              <svg
                viewBox="0 0 1920 1080"
                preserveAspectRatio="none"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  opacity: Math.min(0.92, zoomRaw * 1.35),
                }}
              >
                {Array.from({ length: 36 }).map((_, idx) => {
                  const angle = (idx / 36) * Math.PI * 2;
                  const cx = (eyeViewportXPct / 100) * 1920;
                  const cy = (eyeViewportYPct / 100) * 1080;
                  const rIn = 155 + (idx % 3) * 58 - zoomRaw * 68;
                  const rOut = 1600;
                  return (
                    <line
                      key={idx}
                      x1={cx + Math.cos(angle) * rIn}
                      y1={cy + Math.sin(angle) * rIn}
                      x2={cx + Math.cos(angle) * rOut}
                      y2={cy + Math.sin(angle) * rOut}
                      stroke={idx % 3 === 0 ? '#5AEFE2' : '#E2FFF9'}
                      strokeWidth={idx % 4 === 0 ? 6.5 : 2.8}
                      strokeOpacity={0.76}
                    />
                  );
                })}
              </svg>
            )}

            {/* Clean Ultimate Title ONLY — anchored in crisp lower-left open quadrant below railgun stock! */}
            <div
              style={{
                position: 'absolute',
                left: isMobileViewport ? '4.5%' : '4.8%',
                top: isMobileViewport ? '72%' : '73%',
                transform: `translateY(-50%) translateX(${cutInTitleShiftX.toFixed(1)}px)`,
                maxWidth: isMobileViewport ? '46%' : '38%',
                opacity: Math.max(0, 1 - zoomRaw * 1.25),
              }}
            >
              <div
                style={{
                  fontSize: isMobileViewport ? 30 : 66,
                  fontWeight: 900,
                  lineHeight: 0.96,
                  letterSpacing: '0.03em',
                  color: PALETTE.crossphase.white,
                  textShadow: `0 4px 0 #09121E, 0 0 28px rgba(72,224,210,0.48)`,
                }}
              >
                {overlay.splashCutIn.title}
              </div>
              <div
                style={{
                  marginTop: isMobileViewport ? 10 : 16,
                  height: 4,
                  width: isMobileViewport ? 132 : 250,
                  background: `linear-gradient(90deg, ${PALETTE.axiom.tealLight} 0%, ${PALETTE.rite.bronze} 65%, transparent 100%)`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Brief 2-3 Frame Teal Flash Bridge (or soft dark-teal fade when Reduce Flash is ON!) */}
      {overlay.flashAlpha > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              overlay.flashColor === 'dark_teal'
                ? 'radial-gradient(circle at center, #144A4D 0%, #07141D 100%)'
                : overlay.flashColor === 'teal'
                  ? 'radial-gradient(circle at center, #7AF2E8 0%, #24B8AE 55%, #0D4B52 100%)'
                  : PALETTE.crossphase.white,
            opacity: overlay.flashAlpha,
          }}
        />
      )}

      {/* Bold Damage Number Popup */}
      {overlay.damagePopup && (
        <div
          style={{
            position: 'absolute',
            left: `${(overlay.damagePopup.screenX * 100).toFixed(1)}%`,
            top: `${(overlay.damagePopup.screenY * 100 - overlay.damagePopup.progress * 7).toFixed(1)}%`,
            transform: `translate(-50%, -50%) scale(${(
              1.28 -
              Math.min(0.28, overlay.damagePopup.progress * 1.4)
            ).toFixed(3)})`,
            opacity: Math.max(0, 1 - Math.max(0, overlay.damagePopup.progress - 0.65) / 0.35),
            pointerEvents: 'none',
            textAlign: 'center',
            whiteSpace: 'nowrap',
          }}
        >
          {overlay.damagePopup.subtext && (
            <div
              style={{
                fontSize: isMobileViewport ? 11 : 15,
                fontWeight: 800,
                letterSpacing: '0.16em',
                color:
                  overlay.damagePopup.tier === 'finisher'
                    ? PALETTE.rite.bronze
                    : PALETTE.axiom.tealLight,
                textShadow: `0 2px 6px ${PALETTE.axiom.outline}`,
              }}
            >
              {overlay.damagePopup.subtext}
            </div>
          )}
          <div
            style={{
              fontSize: dmgFontSize,
              fontWeight: 900,
              letterSpacing: '-0.02em',
              color: PALETTE.crossphase.white,
              WebkitTextStroke: mode === 'vrm' ? '1px #14181F' : '2px #14181F',
              textShadow:
                mode === 'vrm'
                  ? '0 2px 4px rgba(20,24,31,0.85)'
                  : overlay.damagePopup.tier === 'finisher'
                    ? `0 5px 0 ${PALETTE.rite.bronze}, 0 10px 26px rgba(8,18,30,0.95)`
                    : `0 4px 0 ${PALETTE.axiom.teal}, 0 8px 22px rgba(20,24,31,0.92)`,
              lineHeight: 1,
            }}
          >
            {overlay.damagePopup.text}
          </div>
        </div>
      )}

      {/* Cumulative Rolling Total Damage Banner (climbs smoothly from Hit 1 -> 4th Explosion!) */}
      {overlay.totalBanner && (
        <div
          style={{
            position: 'absolute',
            right: isMobileViewport ? 16 : 42,
            top: isMobileViewport ? 16 : 42,
            pointerEvents: 'none',
            padding: isMobileViewport ? '8px 14px' : '12px 22px',
            backgroundColor: 'rgba(10, 18, 30, 0.88)',
            borderRight: `4px solid ${
              overlay.totalBanner.hitCount >= 4 ? PALETTE.rite.bronze : PALETTE.axiom.tealLight
            }`,
            textAlign: 'right',
            opacity: Math.min(1, overlay.totalBanner.progress * 3.5),
            transformOrigin: '100% 50%',
            transform: `scale(${(1 + overlay.totalBanner.pulse * (reducedEffects ? 0.03 : 0.14)).toFixed(3)})`,
          }}
        >
          <div
            style={{
              fontSize: isMobileViewport ? 10 : 12,
              letterSpacing: '0.16em',
              color:
                overlay.totalBanner.hitCount >= 4
                  ? PALETTE.rite.bronze
                  : PALETTE.axiom.tealLight,
              fontWeight: 700,
            }}
          >
            {overlay.totalBanner.label}
          </div>
          <div
            style={{
              fontSize: isMobileViewport ? 28 : 46,
              fontWeight: 900,
              fontVariantNumeric: 'tabular-nums',
              color: PALETTE.crossphase.white,
              lineHeight: 1.05,
              textShadow:
                overlay.totalBanner.pulse > 0.2
                  ? '0 0 18px rgba(72,224,210,0.55)'
                  : '0 2px 6px rgba(0,0,0,0.6)',
            }}
          >
            {overlay.totalBanner.amount}
          </div>
        </div>
      )}

      {/* v2.4 INTERACTIVE BATTLE HUD PREVIEW (Slanted Turn Order + Pop-Out Party Card + Glowing Circular Ult Button!)
          Strictly hidden during Ultimate scene so domButtonsDuringUlt === [] stays 100% enforced! */}
      {mode === 'blocky' &&
        showBattleHud &&
        !showSplashPreview &&
        !(overlay.active && overlay.actionKind === 'ultimate') &&
        (!hideUi || forceHudInCleanMode) && (
          <>
            <style>{`
              @keyframes protoUltRingPulse {
                0%, 100% { box-shadow: 0 0 0 0 rgba(72,224,210,0.65), 0 0 22px rgba(72,224,210,0.75); }
                50% { box-shadow: 0 0 0 8px rgba(72,224,210,0), 0 0 32px rgba(212,166,94,0.88); }
              }
            `}</style>

            {/* LEFT EDGE: Slanted Parallelogram Turn Order Strip (Active unit enlarged, 0% weapon occlusion!) */}
            <div
              aria-label="Turn order preview"
              style={{
                position: 'absolute',
                left: isMobileViewport ? 12 : 24,
                top: hideUi ? (isMobileViewport ? 14 : 24) : isMobileViewport ? 62 : 68,
                display: 'flex',
                flexDirection: 'column',
                gap: isMobileViewport ? 7 : 10,
                pointerEvents: 'none',
                zIndex: 12,
              }}
            >
              {/* Active Turn Card (Kaelen - Enlarged ~1.28x, Axiom Teal border) */}
              <div
                style={{
                  position: 'relative',
                  width: isMobileViewport ? 126 : 168,
                  height: isMobileViewport ? 50 : 66,
                  transform: 'skewX(-12deg)',
                  backgroundColor: 'rgba(10, 20, 34, 0.92)',
                  border: `2.5px solid ${PALETTE.axiom.tealLight}`,
                  borderLeft: `6px solid ${PALETTE.axiom.tealLight}`,
                  overflow: 'hidden',
                  boxShadow: '0 6px 20px rgba(6, 14, 24, 0.72), 0 0 14px rgba(72,224,210,0.34)',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: isMobileViewport ? 54 : 72,
                    height: '100%',
                    overflow: 'hidden',
                    flexShrink: 0,
                    borderRight: `2px solid ${PALETTE.axiom.tealLight}`,
                  }}
                >
                  <img
                    src="/assets/proto/kaelen_portrait.png"
                    alt="Kaelen active turn"
                    style={{
                      width: '122%',
                      height: '122%',
                      objectFit: 'cover',
                      objectPosition: '50% 24%',
                      transform: 'skewX(12deg) translate(-8%, -6%)',
                      display: 'block',
                    }}
                  />
                </div>
                <div
                  style={{
                    transform: 'skewX(12deg)',
                    padding: isMobileViewport ? '0 8px' : '0 11px',
                    lineHeight: 1.15,
                  }}
                >
                  <div
                    style={{
                      fontSize: isMobileViewport ? 9 : 10,
                      fontWeight: 800,
                      letterSpacing: '0.14em',
                      color: PALETTE.axiom.tealLight,
                    }}
                  >
                    ACTIVE
                  </div>
                  <div
                    style={{
                      fontSize: isMobileViewport ? 12 : 15,
                      fontWeight: 900,
                      color: PALETTE.crossphase.white,
                    }}
                  >
                    KAELEN
                  </div>
                  <div
                    style={{
                      fontSize: isMobileViewport ? 9 : 11,
                      fontWeight: 700,
                      color: PALETTE.axiom.porcelainMuted,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    AV 0
                  </div>
                </div>
              </div>

              {/* Next Turn Card (Enemy Rail-Hound - Standard size, Crisp Red Border, ZERO weapon occlusion!) */}
              <div
                style={{
                  position: 'relative',
                  width: isMobileViewport ? 98 : 132,
                  height: isMobileViewport ? 38 : 50,
                  marginLeft: isMobileViewport ? 6 : 8,
                  transform: 'skewX(-12deg)',
                  backgroundColor: 'rgba(26, 12, 18, 0.9)',
                  border: '2px solid #E04A44',
                  borderLeft: '5px solid #E04A44',
                  overflow: 'hidden',
                  boxShadow: '0 4px 14px rgba(6, 10, 18, 0.65)',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: isMobileViewport ? 42 : 56,
                    height: '100%',
                    overflow: 'hidden',
                    flexShrink: 0,
                    borderRight: '1.5px solid #E04A44',
                  }}
                >
                  <img
                    src="/assets/proto/hound_portrait.png"
                    alt="Rail-Hound next turn"
                    style={{
                      width: '124%',
                      height: '124%',
                      objectFit: 'cover',
                      objectPosition: '46% 42%',
                      transform: 'skewX(12deg) translate(-8%, -6%)',
                      display: 'block',
                    }}
                  />
                </div>
                <div
                  style={{
                    transform: 'skewX(12deg)',
                    padding: isMobileViewport ? '0 7px' : '0 9px',
                    lineHeight: 1.15,
                  }}
                >
                  <div
                    style={{
                      fontSize: isMobileViewport ? 9 : 11,
                      fontWeight: 800,
                      color: '#FFD2CE',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    HOUND
                  </div>
                  <div
                    style={{
                      fontSize: isMobileViewport ? 9 : 10,
                      fontWeight: 700,
                      color: '#E8908A',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    AV 24
                  </div>
                </div>
              </div>

              {/* Upcoming Cycle Card (Kaelen next cycle) */}
              <div
                style={{
                  position: 'relative',
                  width: isMobileViewport ? 92 : 122,
                  height: isMobileViewport ? 34 : 44,
                  marginLeft: isMobileViewport ? 10 : 12,
                  transform: 'skewX(-12deg)',
                  backgroundColor: 'rgba(10, 20, 34, 0.78)',
                  border: `1.5px solid ${PALETTE.axiom.slateMid}`,
                  borderLeft: `4px solid ${PALETTE.axiom.teal}`,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  opacity: 0.86,
                }}
              >
                <div
                  style={{
                    width: isMobileViewport ? 38 : 48,
                    height: '100%',
                    overflow: 'hidden',
                    flexShrink: 0,
                    borderRight: `1px solid ${PALETTE.axiom.slateMid}`,
                  }}
                >
                  <img
                    src="/assets/proto/kaelen_portrait.png"
                    alt="Kaelen queued turn"
                    style={{
                      width: '122%',
                      height: '122%',
                      objectFit: 'cover',
                      objectPosition: '50% 24%',
                      transform: 'skewX(12deg) translate(-8%, -6%)',
                      display: 'block',
                    }}
                  />
                </div>
                <div
                  style={{
                    transform: 'skewX(12deg)',
                    padding: isMobileViewport ? '0 7px' : '0 9px',
                    fontSize: isMobileViewport ? 9 : 10,
                    fontWeight: 700,
                    color: PALETTE.axiom.porcelainMuted,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  AV 88
                </div>
              </div>
            </div>

            {/* BOTTOM-LEFT: Party Card (Half-body Pop-Out Portrait + Thin HP Bar + Circular Glowing Ult Button!) */}
            <div
              aria-label="Party card preview"
              style={{
                position: 'absolute',
                left: isMobileViewport ? 14 : 28,
                bottom: isMobileViewport ? 12 : 24,
                display: 'flex',
                alignItems: 'flex-end',
                gap: isMobileViewport ? 10 : 14,
                zIndex: 14,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: isMobileViewport ? 242 : 322,
                  height: isMobileViewport ? 72 : 92,
                  background:
                    'linear-gradient(110deg, rgba(11,22,38,0.94) 0%, rgba(16,32,52,0.9) 70%, rgba(12,24,40,0.94) 100%)',
                  border: `1.5px solid ${PALETTE.axiom.slateMid}`,
                  borderTop: `2.5px solid ${PALETTE.axiom.tealLight}`,
                  borderBottom: `2.5px solid ${PALETTE.rite.bronze}`,
                  boxShadow: '0 10px 28px rgba(4, 10, 18, 0.78)',
                  overflow: 'visible',
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: isMobileViewport ? 98 : 132,
                  paddingRight: isMobileViewport ? 12 : 16,
                }}
              >
                {/* Half-body Transparent RGBA Portrait rising cleanly ABOVE the top border of the Party Card! */}
                <img
                  src="/assets/proto/kaelen_party_bust.png"
                  alt="Kaelen party portrait"
                  style={{
                    position: 'absolute',
                    left: isMobileViewport ? 2 : 6,
                    bottom: 0,
                    width: isMobileViewport ? 88 : 116,
                    height: isMobileViewport ? 110 : 145,
                    objectFit: 'contain',
                    objectPosition: '50% 100%',
                    filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.72))',
                    pointerEvents: 'none',
                  }}
                />

                {/* Right Info Column: Name, Thin HP Bar & Energy Bar */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      marginBottom: isMobileViewport ? 4 : 6,
                    }}
                  >
                    <span
                      style={{
                        fontSize: isMobileViewport ? 13 : 16,
                        fontWeight: 900,
                        letterSpacing: '0.06em',
                        color: PALETTE.crossphase.white,
                      }}
                    >
                      KAELEN
                    </span>
                    <span
                      style={{
                        fontSize: isMobileViewport ? 9 : 11,
                        fontWeight: 700,
                        color: PALETTE.axiom.porcelainWarm,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      2,840 / 2,840
                    </span>
                  </div>

                  {/* Clean Thin HP Bar */}
                  <div
                    style={{
                      width: '100%',
                      height: isMobileViewport ? 6 : 7,
                      backgroundColor: 'rgba(18, 30, 44, 0.95)',
                      border: '1px solid rgba(112, 148, 174, 0.35)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        background: `linear-gradient(90deg, ${PALETTE.axiom.teal} 0%, ${PALETTE.axiom.tealLight} 100%)`,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginTop: isMobileViewport ? 4 : 6,
                      fontSize: isMobileViewport ? 9 : 10,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      color: PALETTE.rite.bronze,
                    }}
                  >
                    <span>AXIOM RAIL</span>
                    <span style={{ color: PALETTE.axiom.tealLight }}>ULT READY</span>
                  </div>
                </div>
              </div>

              {/* Circular Glowing Ultimate Button (100% READY -> triggers Zero-Point Railgun!) */}
              <button
                type="button"
                aria-label="Trigger Zero-Point Railgun Ultimate"
                onClick={() => runnerRef.current?.playUltimate()}
                style={{
                  position: 'relative',
                  width: isMobileViewport ? 58 : 76,
                  height: isMobileViewport ? 58 : 76,
                  borderRadius: '50%',
                  border: `3px solid ${PALETTE.axiom.tealLight}`,
                  background:
                    'radial-gradient(circle at 38% 32%, #72F4E8 0%, #1C787E 48%, #0B1B2C 100%)',
                  color: PALETTE.crossphase.white,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1.05,
                  animation: reducedEffects ? 'none' : 'protoUltRingPulse 1.7s ease-in-out infinite',
                  boxShadow: '0 0 22px rgba(72,224,210,0.72), inset 0 0 12px rgba(255,255,255,0.35)',
                }}
              >
                <span
                  style={{
                    fontSize: isMobileViewport ? 10 : 12,
                    fontWeight: 900,
                    letterSpacing: '0.12em',
                    textShadow: '0 2px 6px rgba(6,14,24,0.9)',
                  }}
                >
                  ULT
                </span>
                <span
                  style={{
                    fontSize: isMobileViewport ? 9 : 10,
                    fontWeight: 800,
                    color: '#FFF1D4',
                    textShadow: '0 1px 4px rgba(6,14,24,0.9)',
                  }}
                >
                  100%
                </span>
              </button>
            </div>
          </>
        )}

      {/* Hide 2x and SKIP (ESC) buttons completely during Ultimate scene (v2.2 clean cinema view!) */}
      {overlay.active && overlay.actionKind !== 'ultimate' && !hideUi && (
        <div
          style={{
            position: 'absolute',
            right: 16,
            bottom: 16,
            display: 'flex',
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => setSpeedMultiplier(speedMultiplier === 1 ? 2 : 1)}
            style={{
              padding: '8px 12px',
              backgroundColor: 'rgba(10, 18, 30, 0.86)',
              color: PALETTE.axiom.tealLight,
              border: `1px solid ${PALETTE.axiom.slateMid}`,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {speedMultiplier}x
          </button>
          <button
            type="button"
            onClick={() => runnerRef.current?.skipUltimate()}
            style={{
              padding: '8px 14px',
              backgroundColor: 'rgba(10, 18, 30, 0.86)',
              color: PALETTE.axiom.porcelain,
              border: `1px solid ${PALETTE.axiom.hairline}`,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.08em',
              cursor: 'pointer',
            }}
          >
            SKIP (ESC)
          </button>
        </div>
      )}

      {/* 2D Blocky Splash Art, Cut-In & HUD Portrait Preview Modal */}
      {showSplashPreview && !hideUi && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(8, 16, 26, 0.94)',
            display: 'flex',
            flexDirection: 'column',
            padding: isMobileViewport ? 14 : 28,
            gap: 14,
            zIndex: 40,
            overflow: 'auto',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: '0.18em',
                  color: PALETTE.axiom.tealLight,
                  fontWeight: 700,
                }}
              >
                KAELEN VANCE // 3D BLOCKY SPLASH ART KIT
              </div>
              <div style={{ fontSize: isMobileViewport ? 18 : 24, fontWeight: 800 }}>
                Action Splash (RGBA + Layered BG), Dedicated Ult Cut-In & 3/4 Portrait (64x64)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setSplashLayeredBg(!splashLayeredBg)}
                style={{
                  padding: '7px 12px',
                  backgroundColor: splashLayeredBg ? PALETTE.axiom.teal : PALETTE.axiom.graphite,
                  color: PALETTE.crossphase.white,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Splash BG: {splashLayeredBg ? 'Layered Dock' : 'RGBA Cutout'}
              </button>
              <button
                type="button"
                onClick={() => setShowSplashPreview(false)}
                style={{
                  padding: '7px 14px',
                  backgroundColor: PALETTE.axiom.graphite,
                  color: PALETTE.axiom.porcelain,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close (ESC)
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isMobileViewport ? '1fr' : '1.45fr 1fr',
              gap: 16,
              flex: 1,
              minHeight: 0,
            }}
          >
            <div
              style={{
                border: `1px solid ${PALETTE.axiom.slateMid}`,
                background: '#0A1422',
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  maxHeight: '64vh',
                  overflow: 'hidden',
                  background: splashLayeredBg
                    ? '#0A1422'
                    : 'repeating-conic-gradient(#172230 0% 25%, #0F1824 0% 50%) 50% / 24px 24px',
                }}
              >
                {splashLayeredBg && (
                  <img
                    src="/assets/proto/kaelen_splash_bg.png"
                    alt=""
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                )}
                <img
                  src="/assets/proto/kaelen_splash_full.png"
                  alt="Kaelen 3D Blocky Action Full Splash"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
                />
                {splashLayeredBg && (
                  <img
                    src="/assets/proto/kaelen_splash_fg.png"
                    alt=""
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }}
                  />
                )}
              </div>
              <div style={{ fontSize: 11, color: PALETTE.axiom.porcelainMuted, marginTop: 8 }}>
                kaelen_splash_full.png (RGBA Cutout) + separate kaelen_splash_bg.png / kaelen_splash_fg.png
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  backgroundColor: '#0A1422',
                  padding: 10,
                }}
              >
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden' }}>
                  <img
                    src="/assets/proto/kaelen_ult_cutin_bg.png"
                    alt=""
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <img
                    src="/assets/proto/kaelen_ult_cutin_char.png"
                    alt="Kaelen Dedicated 3D Blocky Ultimate Cut-In"
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
                <div style={{ fontSize: 11, color: PALETTE.axiom.porcelainMuted, marginTop: 6 }}>
                  kaelen_ult_cutin_char.png (Dedicated Dutch-Angle RGBA for Frame-Breakout Cut-In)
                </div>
              </div>

              <div
                style={{
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  backgroundColor: '#0A1422',
                  padding: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <img
                  src="/assets/proto/kaelen_portrait.png"
                  alt="Kaelen HUD Portrait 512px"
                  style={{
                    width: 96,
                    height: 96,
                    objectFit: 'cover',
                    border: `2px solid ${PALETTE.axiom.tealLight}`,
                  }}
                />
                <img
                  src="/assets/proto/kaelen_portrait.png"
                  alt="Kaelen HUD Portrait 64px"
                  style={{
                    width: 64,
                    height: 64,
                    objectFit: 'cover',
                    border: `2px solid ${PALETTE.rite.bronze}`,
                  }}
                />
                <img
                  src="/assets/proto/hound_portrait.png"
                  alt="Rail-Hound Turn Order Portrait 64px"
                  style={{
                    width: 64,
                    height: 64,
                    objectFit: 'cover',
                    border: '2px solid #E04A44',
                  }}
                />
                <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 800, color: PALETTE.crossphase.white }}>
                    HUD Portraits (512px & 64x64) + Enemy Icon
                  </div>
                  <div style={{ color: PALETTE.axiom.porcelainMuted }}>
                    Tight face crop (eyes at 35%, thin outline, bright eye highlights) + clean Rail-Hound head icon.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Dev Controls Toolbar */}
      {!hideUi && !overlay.active && !showSplashPreview && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 10,
            right: 10,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            padding: '8px 10px',
            backgroundColor: 'rgba(10, 18, 30, 0.86)',
            border: `1px solid ${PALETTE.axiom.slateMid}`,
            fontSize: 11,
          }}
        >
          <button
            type="button"
            onClick={() => setMode(mode === 'blocky' ? 'vrm' : 'blocky')}
            style={{
              padding: '5px 10px',
              backgroundColor: mode === 'blocky' ? PALETTE.axiom.teal : PALETTE.axiom.cobalt,
              color: PALETTE.crossphase.white,
              border: 'none',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Mode: {mode === 'blocky' ? 'Blocky v2.4' : 'VRM Baseline'}
          </button>

          {mode === 'blocky' && (
            <button
              type="button"
              onClick={() => runnerRef.current?.playSkill?.()}
              style={{
                padding: '5px 10px',
                backgroundColor: PALETTE.axiom.cobalt,
                color: PALETTE.crossphase.white,
                border: `1px solid ${PALETTE.axiom.tealLight}`,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Skill: Rail Trajectory (E)
            </button>
          )}

          <button
            type="button"
            onClick={() => runnerRef.current?.playUltimate()}
            style={{
              padding: '5px 12px',
              backgroundColor: PALETTE.rite.bronze,
              color: PALETTE.axiom.outline,
              border: 'none',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Ultimate: Zero-Point Railgun (Space)
          </button>

          {mode === 'blocky' && (
            <>
              <button
                type="button"
                onClick={() => setSpeedMultiplier(speedMultiplier === 1 ? 2 : 1)}
                style={{
                  padding: '5px 8px',
                  backgroundColor:
                    speedMultiplier === 2 ? PALETTE.axiom.teal : PALETTE.axiom.graphite,
                  color: PALETTE.axiom.porcelain,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Speed: {speedMultiplier}x
              </button>

              <button
                type="button"
                onClick={() => setShowSplashPreview(true)}
                style={{
                  padding: '5px 9px',
                  backgroundColor: PALETTE.axiom.graphite,
                  color: PALETTE.axiom.tealLight,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Splash Kit
              </button>

              <button
                type="button"
                onClick={() => setShowBattleHud(!showBattleHud)}
                style={{
                  padding: '5px 9px',
                  backgroundColor: showBattleHud ? PALETTE.axiom.teal : PALETTE.axiom.graphite,
                  color: PALETTE.crossphase.white,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Battle HUD: {showBattleHud ? 'ON' : 'OFF'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setQuality(quality === 'standard' ? 'mobile' : 'standard')}
            style={{
              padding: '5px 9px',
              backgroundColor: PALETTE.axiom.graphite,
              color: PALETTE.axiom.porcelain,
              border: `1px solid ${PALETTE.axiom.slateMid}`,
              cursor: 'pointer',
            }}
          >
            Quality: {quality === 'standard' ? 'Standard' : 'Mobile'}
          </button>

          <button
            type="button"
            onClick={() => setReducedEffects(!reducedEffects)}
            style={{
              padding: '5px 9px',
              backgroundColor: reducedEffects ? PALETTE.axiom.teal : PALETTE.axiom.graphite,
              color: PALETTE.axiom.porcelain,
              border: `1px solid ${PALETTE.axiom.slateMid}`,
              cursor: 'pointer',
            }}
          >
            Reduced FX: {reducedEffects ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => setReduceFlash(!reduceFlash)}
            style={{
              padding: '5px 9px',
              backgroundColor: reduceFlash ? PALETTE.axiom.teal : PALETTE.axiom.graphite,
              color: PALETTE.axiom.porcelain,
              border: `1px solid ${PALETTE.axiom.slateMid}`,
              cursor: 'pointer',
            }}
          >
            Kurangi Kilatan: {reduceFlash ? 'ON' : 'OFF'}
          </button>

          <span style={{ color: PALETTE.axiom.hairline }}>|</span>

          {CAMERA_VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setActiveView(v.id);
                runnerRef.current?.setCameraView(v.id, false);
              }}
              style={{
                padding: '4px 8px',
                backgroundColor: activeView === v.id ? PALETTE.axiom.slateMid : 'transparent',
                color: PALETTE.axiom.porcelain,
                border: `1px solid ${PALETTE.axiom.slateMid}`,
                cursor: 'pointer',
              }}
            >
              {v.label}
            </button>
          ))}

          {mode === 'blocky' && (
            <>
              <span style={{ color: PALETTE.axiom.hairline }}>|</span>
              <select
                aria-label="Animation clip"
                value={activeClip}
                onChange={(e) => {
                  const next = e.target.value as KaelenClipName;
                  setActiveClip(next);
                  runnerRef.current?.setClip(next);
                }}
                style={{
                  backgroundColor: PALETTE.axiom.graphite,
                  color: PALETTE.axiom.porcelain,
                  border: `1px solid ${PALETTE.axiom.slateMid}`,
                  padding: '4px 6px',
                }}
              >
                {KAELEN_CLIPS.map((c) => (
                  <option key={c} value={c}>
                    Clip: {c}
                  </option>
                ))}
              </select>
            </>
          )}

          <select
            aria-label="Facial expression"
            value={activeExpr}
            onChange={(e) => {
              const next = e.target.value as KaelenExpression;
              setActiveExpr(next);
              runnerRef.current?.setExpression(next);
            }}
            style={{
              backgroundColor: PALETTE.axiom.graphite,
              color: PALETTE.axiom.porcelain,
              border: `1px solid ${PALETTE.axiom.slateMid}`,
              padding: '4px 6px',
            }}
          >
            {KAELEN_EXPRESSIONS.map((expr) => (
              <option key={expr} value={expr}>
                Face: {expr}
              </option>
            ))}
          </select>

          {metrics && (
            <span
              style={{
                marginLeft: 'auto',
                color: PALETTE.axiom.porcelainWarm,
                fontFamily: 'ui-monospace, Consolas, monospace',
                fontSize: 11,
              }}
            >
              FPS {metrics.fpsAvg}/{metrics.fpsMin} | DC {metrics.drawCalls} (peak{' '}
              {metrics.peakDrawCalls}) | Tris {metrics.triangles.toLocaleString()}
              {mode === 'blocky'
                ? ` | Hero DC ${metrics.heroDrawCalls} | Ptc ${metrics.activeParticles}`
                : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
