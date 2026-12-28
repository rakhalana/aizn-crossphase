import type React from 'react';
import { PALETTE } from '../../data/palette';
import { KAELEN_CUTIN_ANCHORS } from '../../proto/protoCutInAnchors';
import {
  CUTIN_ANIM_SPEC,
  ULTIMATE_TIMING,
  type UltimateOverlayState,
} from '../../proto/protoTypes';

interface KaelenUltimateOverlayProps {
  overlay: UltimateOverlayState | null;
  reducedEffects: boolean;
}

/**
 * Verbatim v2.4 Kaelen Ultimate Overlay for the Main Game:
 * - Phase A (0.00 - 1.15s): 5-Layer Living 6-Frame Frame-Breakout Cut-In (`kaelen_ult_cutin_anim.png` +
 *   `kaelen_ult_cutin_bg.png`), eye flare, bold hex optical reticle (0.05s hold -> 2.95x eye-anchored zoom),
 *   razor diagonal muzzle tracer, and 2-3 frame teal flash.
 * - Phase B (1.15 - 7.35s): Iris Aperture Wipe, 2-frame Anime Impact Frame starburst, diagonal speed lines,
 *   multi-hit damage popups, and smoothly rolling cumulative TOTAL DAMAGE banner.
 */
export function KaelenUltimateOverlay({
  overlay,
  reducedEffects,
}: KaelenUltimateOverlayProps) {
  if (!overlay || !overlay.active) return null;

  const vw = typeof window !== 'undefined' ? Math.max(1, window.innerWidth) : 1920;
  const vh = typeof window !== 'undefined' ? Math.max(1, window.innerHeight) : 1080;
  const isMobileViewport = vw <= 920;

  const dmgFontSize =
    overlay.damagePopup?.tier === 'finisher'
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

  const cutInT = overlay.splashCutIn ? overlay.splashCutIn.timeSec : 0;
  const cutInP = overlay.splashCutIn ? overlay.splashCutIn.progress : 0;
  const cutInEase = 1 - Math.pow(1 - Math.min(1, cutInT / 0.22), 4);
  const cutInCharShiftX = reducedEffects ? 0 : (1 - cutInEase) * 112 - Math.min(cutInT, 0.88) * 16;
  const cutInTitleShiftX = reducedEffects ? 0 : (1 - cutInEase) * -96 + Math.min(cutInT, 0.88) * 10;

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

  const pushInScale = reducedEffects
    ? 1.0
    : 1.0 + Math.min(1, cutInT / ULTIMATE_TIMING.cutInLockAt) * 0.08;

  const eyeFlarePulse =
    overlay.splashCutIn && !reducedEffects
      ? Math.min(1, cutInT / 0.28) *
        (0.58 + 0.24 * Math.sin(cutInT * 14) + (cutInT >= ULTIMATE_TIMING.cutInLockAt ? 0.35 : 0))
      : 0;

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
  const reticleSnapPop =
    reticleLocked && reticleLockAge < 0.05 ? 1 + (1 - reticleLockAge / 0.05) * 0.16 : 1.0;
  const reticleScale = reticleLocked
    ? reticleSnapPop
    : 2.65 - 1.65 * (1 - Math.pow(1 - reticleContract, 3));
  const reticleRotDeg = reticleLocked ? 0 : (1 - reticleContract) * 72;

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

  const tracerRaw =
    cutInT >= ULTIMATE_TIMING.cutInTracerStart
      ? Math.min(1, (cutInT - ULTIMATE_TIMING.cutInTracerStart) / 0.075)
      : 0;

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

  const bannerTopL = isMobileViewport ? 32 : 33;
  const bannerTopR = isMobileViewport ? 23 : 24;
  const bannerBotR = isMobileViewport ? 85 : 84;
  const bannerBotL = isMobileViewport ? 94 : 93;
  const bannerClipPoly = `polygon(0% ${bannerTopL}%, 100% ${bannerTopR}%, 100% ${bannerBotR}%, 0% ${bannerBotL}%)`;
  const headBreakoutClipPoly = `polygon(0% 0%, 100% 0%, 100% ${(bannerTopR + 0.14).toFixed(2)}%, 0% ${(bannerTopL + 0.14).toFixed(2)}%)`;

  const frameH = vh;
  const frameW = frameH * (16 / 9);
  const frameRightPx = vw * (isMobileViewport ? -0.02 : 0);
  const frameLeftPx = vw - frameRightPx - frameW + cutInCharShiftX;
  const eyeViewportXPct = ((frameLeftPx + frameW * KAELEN_CUTIN_ANCHORS.eyeX) / vw) * 100;
  const eyeViewportYPct = ((frameH * KAELEN_CUTIN_ANCHORS.eyeY) / vh) * 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* Cinematic Vignette */}
      {overlay.vignetteAlpha > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse at center, rgba(8,18,30,0) 40%, rgba(8,18,30,${overlay.vignetteAlpha.toFixed(3)}) 100%)`,
          }}
        />
      )}

      {/* 2-Frame Anime Impact Frame Burst */}
      {overlay.impactFrameAlpha > 0.05 && !reducedEffects && (
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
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

      {/* Full-Opacity Iris Aperture Wipe masking Ultimate Scene Entry */}
      {overlay.domainShutterAlpha > 0.02 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: `rgba(8, 18, 30, ${Math.min(1, overlay.domainShutterAlpha * 1.15).toFixed(3)})`,
            backgroundImage: `radial-gradient(circle at center, rgba(72,224,210,${(overlay.domainShutterAlpha * 0.55).toFixed(3)}) 0%, rgba(8,18,30,${Math.min(1, overlay.domainShutterAlpha * 1.15).toFixed(3)}) 62%)`,
          }}
        />
      )}

      {/* Anime Diagonal Speed Lines */}
      {overlay.speedLinesAlpha > 0.01 && !reducedEffects && (
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: overlay.speedLinesAlpha,
          }}
        >
          {Array.from({ length: 24 }).map((_, idx) => {
            const angle = (idx / 24) * Math.PI * 2;
            const rInner = 460 + (idx % 3) * 75;
            const rOuter = 1280;
            return (
              <line
                key={idx}
                x1={960 + Math.cos(angle) * rInner}
                y1={540 + Math.sin(angle) * rInner}
                x2={960 + Math.cos(angle) * rOuter}
                y2={540 + Math.sin(angle) * rOuter}
                stroke={idx % 3 === 0 ? PALETTE.axiom.tealLight : PALETTE.crossphase.white}
                strokeWidth={idx % 4 === 0 ? 4.5 : 2}
                strokeOpacity={0.62}
              />
            );
          })}
        </svg>
      )}

      {/* Phase A: v2.4 5-Layer Living 6-Frame Frame-Breakout Cut-In + Eye-Anchored Zoom-Lock */}
      {overlay.splashCutIn && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'hidden',
            backgroundColor: '#070F1A',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transformOrigin: `${eyeViewportXPct.toFixed(2)}% ${eyeViewportYPct.toFixed(2)}%`,
              transform: `scale(${cutInZoomScale.toFixed(4)})`,
              willChange: 'transform',
            }}
          >
            {/* LAYER 1: Masked Diagonal Banner Backdrop */}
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
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(96deg, rgba(7,15,26,0.92) 0%, rgba(7,15,26,0.68) 36%, rgba(7,15,26,0.06) 66%, rgba(7,15,26,0.22) 100%)',
                }}
              />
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

            {/* LAYER 2: Crisp Banner Frame Lines */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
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

            {/* LAYER 3: Masked 6-Frame Animated Body Inside Banner */}
            <div style={{ position: 'absolute', inset: 0, clipPath: bannerClipPoly }}>
              <div style={charFrameStyle}>
                <img
                  src="/assets/proto/kaelen_ult_cutin_anim.png"
                  alt="Zero-Point Railgun"
                  style={spriteImgStyle}
                />
              </div>
            </div>

            {/* LAYER 4: Unmasked 6-Frame Head Pop-Out ABOVE Top Border (zero seam!) */}
            <div style={{ position: 'absolute', inset: 0, clipPath: headBreakoutClipPoly }}>
              <div style={charFrameStyle}>
                <img
                  src="/assets/proto/kaelen_ult_cutin_anim.png"
                  alt=""
                  aria-hidden="true"
                  style={spriteImgStyle}
                />
              </div>
            </div>

            {/* Foreground Bottom Trim */}
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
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

            {/* LAYER 5: Eye Flare, Bold Hex Optical Reticle, & Pre-Flash Diagonal Muzzle Tracer */}
            <div style={charOverlayStyle}>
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
                  }}
                >
                  <defs>
                    <radialGradient id="mainEyeGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                      <stop offset="32%" stopColor="#84FFF2" stopOpacity="0.72" />
                      <stop offset="100%" stopColor="#48E0D2" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="60" cy="60" r="34" fill="url(#mainEyeGlow)" />
                  <polygon
                    points="60,8 65,55 112,60 65,65 60,112 55,65 8,60 55,55"
                    fill="#E8FFFD"
                    opacity="0.86"
                  />
                </svg>
              )}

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
                  <polygon
                    points="110,14 193,62 193,158 110,206 27,158 27,62"
                    fill="none"
                    stroke={reticleLocked ? '#9CFFF6' : PALETTE.axiom.tealLight}
                    strokeWidth={reticleLocked ? 8 : 6.5}
                  />
                  <polyline points="22,68 22,22 68,22" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="152,22 198,22 198,68" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="22,152 22,198 68,198" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <polyline points="152,198 198,198 198,152" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                  <circle
                    cx="110"
                    cy="110"
                    r={reticleLocked ? 44 : 56}
                    fill="none"
                    stroke={PALETTE.rite.bronze}
                    strokeWidth="4.8"
                    strokeDasharray="18 11"
                  />
                  <line x1="110" y1="2" x2="110" y2="38" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="110" y1="182" x2="110" y2="218" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="2" y1="110" x2="38" y2="110" stroke="#9CFFF6" strokeWidth="6.5" />
                  <line x1="182" y1="110" x2="218" y2="110" stroke="#9CFFF6" strokeWidth="6.5" />
                </svg>
              )}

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

            {/* Radial Zoom Speed Lines centered on Kaelen's eye */}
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

            {/* Ultimate Title (Lower-Left) */}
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
                  textShadow: '0 4px 0 #09121E, 0 0 28px rgba(72,224,210,0.48)',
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

      {/* Brief 2-3 Frame Teal Flash Bridge (or dark-teal when Kurangi Kilatan is ON) */}
      {overlay.flashAlpha > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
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

      {/* Multi-Hit Bold Damage Number Popups */}
      {overlay.damagePopup && (
        <div
          style={{
            position: 'absolute',
            left: `${(overlay.damagePopup.screenX * 100).toFixed(1)}%`,
            top: `${(overlay.damagePopup.screenY * 100 - overlay.damagePopup.progress * 7).toFixed(1)}%`,
            transform: `translate(-50%, -50%) scale(${(
              1.28 - Math.min(0.28, overlay.damagePopup.progress * 1.4)
            ).toFixed(3)})`,
            opacity: Math.max(0, 1 - Math.max(0, overlay.damagePopup.progress - 0.65) / 0.35),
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
              WebkitTextStroke: '2px #14181F',
              textShadow:
                overlay.damagePopup.tier === 'finisher'
                  ? `0 5px 0 ${PALETTE.rite.bronze}, 0 10px 26px rgba(8,18,30,0.95)`
                  : `0 4px 0 ${PALETTE.axiom.teal}, 0 8px 22px rgba(20,24,31,0.92)`,
              lineHeight: 1,
            }}
          >
            {overlay.damagePopup.text}
          </div>
        </div>
      )}

      {/* Smoothly Rolling Cumulative TOTAL DAMAGE Banner */}
      {overlay.totalBanner && (
        <div
          style={{
            position: 'absolute',
            right: isMobileViewport ? 16 : 42,
            top: isMobileViewport ? 16 : 42,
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
                overlay.totalBanner.hitCount >= 4 ? PALETTE.rite.bronze : PALETTE.axiom.tealLight,
              fontWeight: 700,
            }}
          >
            {overlay.totalBanner.label}
          </div>
          <div
            className="font-mono-num"
            style={{
              fontSize: isMobileViewport ? 26 : 44,
              fontWeight: 900,
              lineHeight: 1.02,
              color: PALETTE.crossphase.white,
              textShadow: '0 3px 10px rgba(8,18,30,0.9)',
            }}
          >
            {overlay.totalBanner.amount}
          </div>
        </div>
      )}
    </div>
  );
}
