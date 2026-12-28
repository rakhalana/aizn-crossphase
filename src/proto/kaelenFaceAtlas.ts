import * as THREE from 'three';
import type { KaelenExpression } from './protoTypes';

/**
 * S3: Layered UV-Offset Expressive Anime Face Atlas for Blocky Kaelen.
 * 4x2 grid (cols 0..3, rows 0..1) = 8 distinct expressions switched purely via UV offset:
 *   Row 0 (top):    0: neutral   1: focused   2: smirk      3: shout
 *   Row 1 (bottom): 4: hurt      5: shocked   6: determined 7: blink
 *
 * Layered stack (zero z-fighting, natural upper-lid occlusion during eye look-at):
 *   1. faceSclera   - crisp sclera aperture + soft eye socket shading
 *   2. faceIris     - high-contrast teal anime iris, pupil, twin catchlights (tracks gaze!)
 *   3. faceLashBrow - skin upper-lid mask + bold anime lashes + expressive brows
 *   4. faceMouth    - sharp readable anime mouth shapes
 */

const EXPR_CELL: Record<KaelenExpression, { col: number; row: number }> = {
  neutral: { col: 0, row: 0 },
  focused: { col: 1, row: 0 },
  smirk: { col: 2, row: 0 },
  shout: { col: 3, row: 0 },
  hurt: { col: 0, row: 1 },
  shocked: { col: 1, row: 1 },
  determined: { col: 2, row: 1 },
  blink: { col: 3, row: 1 },
};

const SKIN_HEX = '#FBE8DA';
const SKIN_SHADOW_HEX = '#DFB8A4';
const LASH_HEX = '#14181F';
const BROW_HEX = '#242C38'; // crisp charcoal-slate brow matching Kaelen's 2D Master Splash
const IRIS_TOP = '#143D47';
const IRIS_MID = '#2B9598';
const IRIS_BOT = '#84F4E8';
const MOUTH_LINE = '#6B3E3C';
const MOUTH_INTERIOR = '#5E242E';

const CELL_SIZE = 256;
const COLS = 4;
const ROWS = 2;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function toCanvasTexture(canvas: HTMLCanvasElement, repeatGrid = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  if (repeatGrid) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1 / COLS, 1 / ROWS);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Base head front skin texture with subtle nose bevel, cheek warmth, and brow-ridge contour. */
export function createKaelenHeadSkinTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = SKIN_HEX;
  ctx.fillRect(0, 0, 512, 512);

  // Soft upper forehead shadow (hair overhang)
  const hairShade = ctx.createLinearGradient(0, 0, 0, 145);
  hairShade.addColorStop(0, 'rgba(136, 108, 114, 0.34)');
  hairShade.addColorStop(1, 'rgba(136, 108, 114, 0)');
  ctx.fillStyle = hairShade;
  ctx.fillRect(0, 0, 512, 145);

  // Subtle side-temple shading for 3D chisel read (kept light so skin stays luminous!)
  const leftShade = ctx.createLinearGradient(0, 0, 68, 0);
  leftShade.addColorStop(0, 'rgba(156, 114, 102, 0.14)');
  leftShade.addColorStop(1, 'rgba(156, 114, 102, 0)');
  ctx.fillStyle = leftShade;
  ctx.fillRect(0, 0, 68, 512);

  const rightShade = ctx.createLinearGradient(512, 0, 444, 0);
  rightShade.addColorStop(0, 'rgba(156, 114, 102, 0.14)');
  rightShade.addColorStop(1, 'rgba(156, 114, 102, 0)');
  ctx.fillStyle = rightShade;
  ctx.fillRect(444, 0, 68, 512);

  // Ultra-subtle radial cheek warmth (never solid doll-blush stickers!)
  for (const cx of [146, 366]) {
    const blush = ctx.createRadialGradient(cx, 304, 4, cx, 304, 42);
    blush.addColorStop(0, 'rgba(220, 134, 120, 0.085)');
    blush.addColorStop(1, 'rgba(220, 134, 120, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 46, 260, 92, 88);
  }

  // Crisp stylized anime nose bridge & tip shadow aligned for shortened nose-to-chin ratio (~33%)
  ctx.fillStyle = SKIN_SHADOW_HEX;
  ctx.beginPath();
  ctx.moveTo(254, 266);
  ctx.lineTo(268, 308);
  ctx.lineTo(251, 315);
  ctx.closePath();
  ctx.fill();

  // Subtle dark-warm nose tip accent for clean front & 3/4 readability
  ctx.fillStyle = 'rgba(138, 86, 78, 0.55)';
  ctx.beginPath();
  ctx.moveTo(251, 311);
  ctx.lineTo(263, 310);
  ctx.lineTo(254, 316);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 252, 248, 0.72)';
  ctx.fillRect(249, 272, 4, 30);

  // Subtle upper-neck / under-chin shadow cue
  const chinShade = ctx.createLinearGradient(0, 456, 0, 512);
  chinShade.addColorStop(0, 'rgba(154, 108, 98, 0)');
  chinShade.addColorStop(1, 'rgba(154, 108, 98, 0.22)');
  ctx.fillStyle = chinShade;
  ctx.fillRect(0, 456, 512, 56);

  return toCanvasTexture(canvas, false);
}

interface EyeStyle {
  openTop: number; // relative to eye center y (+18% scaled for instant readability!)
  openBot: number;
  width: number;
  closedMode?: 'blink' | 'hurt_left';
  irisScale?: number;
  pupilScale: number;
}

const EYE_L_X = 76;
const EYE_R_X = 180;
const EYE_Y = 114;

const EYE_STYLES: Record<KaelenExpression, EyeStyle> = {
  neutral: { openTop: -20, openBot: 19, width: 36, pupilScale: 1.0 },
  focused: { openTop: -7, openBot: 8, width: 39, irisScale: 0.92, pupilScale: 0.88 },
  smirk: { openTop: -9, openBot: 15, width: 37, pupilScale: 0.94 },
  shout: { openTop: -22, openBot: 20, width: 38, pupilScale: 0.82 },
  hurt: { openTop: -12, openBot: 13, width: 36, closedMode: 'hurt_left', pupilScale: 0.82 },
  shocked: { openTop: -26, openBot: 24, width: 35, irisScale: 0.72, pupilScale: 0.42 },
  determined: { openTop: -15, openBot: 17, width: 39, pupilScale: 0.9 },
  blink: { openTop: 0, openBot: 0, width: 36, closedMode: 'blink', pupilScale: 0 },
};

function drawScleraCell(ctx: CanvasRenderingContext2D, ox: number, oy: number, expr: KaelenExpression) {
  const st = EYE_STYLES[expr];
  if (st.closedMode === 'blink') return;

  const drawOne = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    const grad = ctx.createLinearGradient(0, st.openTop, 0, st.openBot);
    grad.addColorStop(0, '#CBD4DC');
    grad.addColorStop(0.28, '#F8F9FA');
    grad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (expr === 'shocked') {
      ctx.ellipse(0, 0, st.width * 0.88, Math.abs(st.openTop) * 0.95, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(-st.width, 2);
      ctx.quadraticCurveTo(0, st.openTop - 6, st.width, 0);
      ctx.quadraticCurveTo(0, st.openBot + 5, -st.width, 2);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  };

  if (st.closedMode !== 'hurt_left') {
    drawOne(ox + EYE_L_X, oy + EYE_Y);
  }
  drawOne(ox + EYE_R_X, oy + EYE_Y);
}

function drawIrisCell(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  expr: KaelenExpression,
  iconHighlightBoost = false,
) {
  const st = EYE_STYLES[expr];
  if (st.closedMode === 'blink') return;

  const drawOne = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    if (expr === 'shocked') {
      ctx.ellipse(0, 0, st.width * 0.88, Math.abs(st.openTop) * 0.95, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(-st.width, 2);
      ctx.quadraticCurveTo(0, st.openTop - 5, st.width, 0);
      ctx.quadraticCurveTo(0, st.openBot + 4, -st.width, 2);
      ctx.closePath();
    }
    ctx.clip();

    const sc = (st.irisScale ?? 1.0) * (iconHighlightBoost ? 1.06 : 1.0);
    const rx = 17.5 * sc;
    const ry = 19.2 * sc;

    // Deep rim outline around iris
    ctx.fillStyle = '#0D1E26';
    ctx.beginPath();
    ctx.ellipse(0, 1, rx + 2.2, ry + 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich vertical anime iris gradient (deep slate-teal top -> luminous jade-cyan crescent bottom)
    const irisGrad = ctx.createLinearGradient(0, -ry, 0, ry);
    irisGrad.addColorStop(0.0, IRIS_TOP);
    irisGrad.addColorStop(0.48, IRIS_MID);
    irisGrad.addColorStop(0.8, iconHighlightBoost ? '#9CFBF0' : IRIS_BOT);
    irisGrad.addColorStop(1.0, iconHighlightBoost ? '#E2FFFB' : '#C2F4EC');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(0, 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner luminous arc along lower iris (brighter for 64x64 HUD portrait pop!)
    ctx.strokeStyle = iconHighlightBoost ? 'rgba(242, 255, 253, 0.98)' : 'rgba(222, 252, 248, 0.88)';
    ctx.lineWidth = iconHighlightBoost ? 4.2 : 3.0;
    ctx.beginPath();
    ctx.arc(0, 2, rx * 0.68, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // Crisp central pupil
    ctx.fillStyle = '#0B1218';
    ctx.beginPath();
    ctx.ellipse(0, 1.5, 7.2 * st.pupilScale, 8.8 * st.pupilScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bold primary + secondary specular catchlights (enlarged & razor-bright in HUD icon mode!)
    const hlScale = iconHighlightBoost ? 1.48 : 1.08;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(
      side * -5.8 * sc,
      -6.2 * sc,
      4.9 * sc * hlScale,
      4.4 * sc * hlScale,
      -0.32,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.beginPath();
    ctx.arc(side * 6.4 * sc, 7.2 * sc, 2.7 * sc * hlScale, 0, Math.PI * 2);
    ctx.fill();

    if (iconHighlightBoost) {
      // Extra micro-glint dot on opposite upper rim so 64x64 eyes stay crisp and alive
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(side * 6.8 * sc, -6.5 * sc, 2.3 * sc, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  if (st.closedMode !== 'hurt_left') {
    drawOne(ox + EYE_L_X, oy + EYE_Y, -1);
  }
  drawOne(ox + EYE_R_X, oy + EYE_Y, 1);
}

function drawLashAndBrowCell(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  expr: KaelenExpression,
) {
  const st = EYE_STYLES[expr];

  const drawEyeFrame = (cx: number, cy: number, side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);

    if (st.closedMode === 'blink') {
      // Clean relaxed curved closed lash line (identical face framing to neutral!)
      ctx.strokeStyle = LASH_HEX;
      ctx.lineWidth = 7.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34 * side, -2);
      ctx.quadraticCurveTo(0, 13, 33 * side, 1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 88, 82, 0.52)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-25 * side, -13);
      ctx.quadraticCurveTo(0, -18, 24 * side, -12);
      ctx.stroke();
    } else if (st.closedMode === 'hurt_left' && side === -1) {
      // One eye tightly clenched shut in pain (> chevron on viewer-left eye!)
      ctx.strokeStyle = LASH_HEX;
      ctx.lineWidth = 8.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, -13);
      ctx.lineTo(24, 1);
      ctx.lineTo(-28, 15);
      ctx.stroke();
    } else if (expr === 'shocked') {
      // Natural wide anime shocked lashes: thinner OPEN upper arc + subtle broken lower accent (ZERO eyeglasses circle!)
      const rx = st.width * 0.88;
      const ry = Math.abs(st.openTop) * 0.95;

      ctx.strokeStyle = LASH_HEX;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // Upper open lash arc only (leaves inner/outer corners open so it never reads like glasses!)
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      // Subtle delicate lower lash segment (broken, thin)
      ctx.strokeStyle = 'rgba(20, 24, 31, 0.62)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.24, Math.PI * 0.76);
      ctx.stroke();

      // Crisp upper eyelid crease
      ctx.strokeStyle = 'rgba(116, 76, 72, 0.58)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-20, st.openTop - 8);
      ctx.quadraticCurveTo(0, st.openTop - 13, 20, st.openTop - 8);
      ctx.stroke();
    } else {
      // Bold scaled-up upper anime lash (heavier outer wing for heroic readability)
      ctx.fillStyle = LASH_HEX;
      ctx.beginPath();
      ctx.moveTo(-st.width - 5 * side, 2);
      ctx.quadraticCurveTo(0, st.openTop - 9, st.width + 6 * side, -2);
      ctx.lineTo(st.width + 2 * side, 4);
      ctx.quadraticCurveTo(0, st.openTop + 2, -st.width - 1 * side, 5);
      ctx.closePath();
      ctx.fill();

      // Double eyelid crease above upper lash
      ctx.strokeStyle = 'rgba(116, 76, 72, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, st.openTop - 10);
      ctx.quadraticCurveTo(0, st.openTop - 16, 24, st.openTop - 10);
      ctx.stroke();

      // Crisp lower lash accent
      ctx.strokeStyle = LASH_HEX;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(-19, st.openBot + 1);
      ctx.quadraticCurveTo(0, st.openBot + 5, 21, st.openBot);
      ctx.stroke();
    }

    // Expressive +18% scaled eyebrows (side = -1 viewer-left, +1 viewer-right; inner toward center)
    ctx.strokeStyle = BROW_HEX;
    ctx.lineWidth = 8.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const innerX = -29 * side;
    const outerX = 35 * side;

    if (expr === 'neutral' || expr === 'blink') {
      // Almost flat relaxed brow (blink shares identical neutral brow!)
      ctx.moveTo(innerX, -38);
      ctx.quadraticCurveTo(0, -41, outerX, -38);
    } else if (expr === 'focused') {
      // Brows lowered sharply right above narrow eyes & knitted tightly inward (unmistakably distinct from determined!)
      ctx.moveTo(innerX + 12 * side, -13);
      ctx.quadraticCurveTo(0, -18, outerX, -27);
    } else if (expr === 'smirk') {
      // Distinct asymmetric smirk: right brow arched high, left brow low & cool!
      if (side > 0) {
        ctx.moveTo(innerX, -34);
        ctx.quadraticCurveTo(4, -50, outerX, -42);
      } else {
        ctx.moveTo(innerX, -24);
        ctx.quadraticCurveTo(0, -29, outerX, -26);
      }
    } else if (expr === 'shout') {
      // Steep sharp V-plunge inward
      ctx.moveTo(innerX + 4 * side, -18);
      ctx.lineTo(outerX, -50);
    } else if (expr === 'hurt') {
      // Inner brow pulled sharply UP in pain/wince (inverted-V)
      ctx.moveTo(innerX + 3 * side, -49);
      ctx.quadraticCurveTo(2 * side, -38, outerX, -24);
    } else if (expr === 'shocked') {
      // High surprised arch
      ctx.moveTo(innerX, -48);
      ctx.quadraticCurveTo(0, -62, outerX, -46);
    } else {
      // determined: sharp intense resolute V-angle (confident pierce without pinching eyes shut like focused)
      ctx.moveTo(innerX + 3 * side, -23);
      ctx.quadraticCurveTo(2 * side, -34, outerX, -46);
    }
    ctx.stroke();

    ctx.restore();
  };

  drawEyeFrame(ox + EYE_L_X, oy + EYE_Y, -1);
  drawEyeFrame(ox + EYE_R_X, oy + EYE_Y, 1);
}

function drawMouthCell(ctx: CanvasRenderingContext2D, ox: number, oy: number, expr: KaelenExpression) {
  ctx.save();
  ctx.translate(ox + 128, oy + 178);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expr === 'neutral' || expr === 'blink') {
    // Short relaxed horizontal line (identical on neutral & blink!)
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(0, 3, 20, 0);
    ctx.stroke();
  } else if (expr === 'focused') {
    // Tight closed focused line
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(-23, 1);
    ctx.lineTo(23, 1);
    ctx.stroke();
    ctx.strokeStyle = SKIN_SHADOW_HEX;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-11, 10);
    ctx.lineTo(11, 10);
    ctx.stroke();
  } else if (expr === 'smirk') {
    // Bold one-corner-raised confident smirk!
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(-22, 4);
    ctx.quadraticCurveTo(4, 3, 29, -11);
    ctx.stroke();
    ctx.strokeStyle = SKIN_SHADOW_HEX;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(11, 9);
    ctx.stroke();
  } else if (expr === 'shout') {
    // Fierce boxy-trapezoid battle roar with DOWNTURNED corners + BOTH upper and lower teeth clearly visible!
    // Never rounded smile/laugh shape!
    ctx.fillStyle = MOUTH_INTERIOR;
    ctx.beginPath();
    ctx.moveTo(-28, -9);
    ctx.lineTo(28, -9);
    ctx.lineTo(36, 20);
    ctx.lineTo(28, 25);
    ctx.lineTo(-28, 25);
    ctx.lineTo(-36, 20);
    ctx.closePath();
    ctx.fill();

    // Crisp upper teeth bar (squared off, fierce)
    ctx.fillStyle = '#F7F4F0';
    ctx.beginPath();
    ctx.moveTo(-25, -8);
    ctx.lineTo(25, -8);
    ctx.lineTo(26, 2);
    ctx.lineTo(-26, 2);
    ctx.closePath();
    ctx.fill();

    // Crisp lower teeth bar along boxy bottom edge (clearly shows clenched roar tension!)
    ctx.fillStyle = '#F2EFEA';
    ctx.beginPath();
    ctx.moveTo(-27, 15);
    ctx.lineTo(27, 15);
    ctx.lineTo(25, 23);
    ctx.lineTo(-25, 23);
    ctx.closePath();
    ctx.fill();

    // Subtle dark tongue deep between upper & lower teeth
    ctx.fillStyle = '#8F3242';
    ctx.fillRect(-16, 6, 32, 7);

    // Bold squared-off outer battle roar lip contour with downturned outer edges
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-28, -9);
    ctx.lineTo(28, -9);
    ctx.lineTo(36, 20);
    ctx.lineTo(28, 25);
    ctx.lineTo(-28, 25);
    ctx.lineTo(-36, 20);
    ctx.closePath();
    ctx.stroke();

    // Subtle frown tension crease at outer corners & under lower lip
    ctx.strokeStyle = SKIN_SHADOW_HEX;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-14, 32);
    ctx.lineTo(14, 32);
    ctx.stroke();
  } else if (expr === 'hurt') {
    // Clenched grit teeth (bold white bar with dark grit seam & outer bite contour!)
    ctx.fillStyle = '#F7F4F0';
    ctx.beginPath();
    ctx.roundRect(-29, -8, 58, 19, 7);
    ctx.fill();
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 4.8;
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.lineTo(24, 2);
    ctx.stroke();
    // Subtle vertical tooth divisions
    ctx.lineWidth = 1.8;
    for (const tx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(tx, -6);
      ctx.lineTo(tx, 9);
      ctx.stroke();
    }
  } else if (expr === 'shocked') {
    // Distinct tall open "O" mouth
    ctx.fillStyle = MOUTH_INTERIOR;
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 4.6;
    ctx.stroke();
  } else if (expr === 'determined') {
    // Firm resolute downturned set mouth
    ctx.strokeStyle = MOUTH_LINE;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(0, -4, 26, 4);
    ctx.stroke();
    ctx.strokeStyle = SKIN_SHADOW_HEX;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(12, 12);
    ctx.stroke();
  }

  ctx.restore();
}

export interface KaelenFaceController {
  group: THREE.Group;
  drawCallCount: number;
  setExpression: (expr: KaelenExpression) => void;
  getExpression: () => KaelenExpression;
  /** Enables enlarged bright specular eye catchlights for 64x64 HUD portrait renders. */
  setIconHighlightMode: (enabled: boolean) => void;
  /** Normalized gaze (-1..1 horizontal, -1..1 vertical). */
  setGaze: (nx: number, ny: number) => void;
  /** Drives automatic natural blink + gaze damping. */
  update: (dt: number, elapsed: number, allowAutoBlink?: boolean) => void;
  dispose: () => void;
}

/**
 * Builds the 4-layer UV-offset face assembly mounted to Kaelen's head bone.
 * Uses MeshBasicMaterial (shadowless crisp anime facial read even in dark rim-lit cut-ins).
 */
export function createKaelenFaceController(faceWidth: number, faceHeight: number): KaelenFaceController {
  const atlasW = CELL_SIZE * COLS;
  const atlasH = CELL_SIZE * ROWS;

  const [scleraCanvas, scleraCtx] = createCanvas(atlasW, atlasH);
  const [irisCanvas, irisCtx] = createCanvas(atlasW, atlasH);
  const [irisIconCanvas, irisIconCtx] = createCanvas(atlasW, atlasH);
  const [lashCanvas, lashCtx] = createCanvas(atlasW, atlasH);
  const [mouthCanvas, mouthCtx] = createCanvas(atlasW, atlasH);

  for (const expr of Object.keys(EXPR_CELL) as KaelenExpression[]) {
    const { col, row } = EXPR_CELL[expr];
    const ox = col * CELL_SIZE;
    const oy = row * CELL_SIZE;
    drawScleraCell(scleraCtx, ox, oy, expr);
    drawIrisCell(irisCtx, ox, oy, expr, false);
    drawIrisCell(irisIconCtx, ox, oy, expr, true);
    drawLashAndBrowCell(lashCtx, ox, oy, expr);
    drawMouthCell(mouthCtx, ox, oy, expr);
  }

  const scleraTex = toCanvasTexture(scleraCanvas, true);
  const irisTex = toCanvasTexture(irisCanvas, true);
  const irisIconTex = toCanvasTexture(irisIconCanvas, true);
  const lashTex = toCanvasTexture(lashCanvas, true);
  const mouthTex = toCanvasTexture(mouthCanvas, true);

  const geo = new THREE.PlaneGeometry(faceWidth, faceHeight, 12, 8);
  // Gently wrap face plane onto Kaelen's front facial curvature so outer eyes NEVER protrude past cheeks at 3/4!
  const fPos = geo.attributes.position;
  for (let i = 0; i < fPos.count; i += 1) {
    const fx = fPos.getX(i);
    const fy = fPos.getY(i);
    const nx = fx / Math.max(0.001, faceWidth * 0.5);
    const ny = fy / Math.max(0.001, faceHeight * 0.5);
    const curveBackX = Math.pow(Math.abs(nx), 2.1) * 0.0145;
    const curveBackBot = ny < -0.15 ? Math.pow((-ny - 0.15) / 0.85, 1.8) * 0.009 : 0;
    fPos.setZ(i, -(curveBackX + curveBackBot));
  }
  fPos.needsUpdate = true;
  geo.computeVertexNormals();

  const makeLayerMat = (map: THREE.CanvasTexture, offsetFactor: number) =>
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: offsetFactor,
      polygonOffsetUnits: offsetFactor,
      fog: false,
    });

  const scleraMat = makeLayerMat(scleraTex, -1);
  const irisMat = makeLayerMat(irisTex, -2);
  const lashMat = makeLayerMat(lashTex, -3);
  const mouthMat = makeLayerMat(mouthTex, -4);

  const group = new THREE.Group();
  group.name = 'kaelen_face_layers';

  const scleraMesh = new THREE.Mesh(geo, scleraMat);
  scleraMesh.position.z = 0.0015;
  scleraMesh.renderOrder = 2;

  const irisMesh = new THREE.Mesh(geo, irisMat);
  irisMesh.position.z = 0.0024;
  irisMesh.renderOrder = 3;

  const lashMesh = new THREE.Mesh(geo, lashMat);
  lashMesh.position.z = 0.0034;
  lashMesh.renderOrder = 4;

  const mouthMesh = new THREE.Mesh(geo, mouthMat);
  mouthMesh.position.z = 0.0042;
  mouthMesh.renderOrder = 5;

  group.add(scleraMesh, irisMesh, lashMesh, mouthMesh);

  let baseExpression: KaelenExpression = 'neutral';
  let displayedExpression: KaelenExpression = 'neutral';
  let targetGazeX = 0;
  let targetGazeY = 0;
  let curGazeX = 0;
  let curGazeY = 0;

  // Auto-blink state (irregular human cadence, zero sin() repetition)
  let nextBlinkAt = 2.8;
  let blinkRemaining = 0;

  const applyUvExpression = (expr: KaelenExpression) => {
    displayedExpression = expr;
    const { col, row } = EXPR_CELL[expr];
    const uOff = col / COLS;
    // Canvas row 0 is top -> flipY = true maps top row to v = 0.5
    const vOff = row === 0 ? 0.5 : 0.0;
    scleraTex.offset.set(uOff, vOff);
    irisTex.offset.set(uOff, vOff);
    irisIconTex.offset.set(uOff, vOff);
    lashTex.offset.set(uOff, vOff);
    mouthTex.offset.set(uOff, vOff);

    // Keep sclera & iris visible on 'hurt' because one eye stays open squinting in pain!
    const closedBoth = expr === 'blink';
    scleraMesh.visible = !closedBoth;
    irisMesh.visible = !closedBoth;
  };

  applyUvExpression('neutral');

  return {
    group,
    drawCallCount: 4,
    setExpression: (expr) => {
      baseExpression = expr;
      blinkRemaining = 0;
      applyUvExpression(expr);
    },
    getExpression: () => baseExpression,
    setIconHighlightMode: (enabled) => {
      irisMat.map = enabled ? irisIconTex : irisTex;
      irisMat.needsUpdate = true;
    },
    setGaze: (nx, ny) => {
      targetGazeX = THREE.MathUtils.clamp(nx, -1, 1);
      targetGazeY = THREE.MathUtils.clamp(ny, -1, 1);
    },
    update: (dt, elapsed, allowAutoBlink = true) => {
      const safeDt = Math.min(dt, 0.05);
      const damp = 1 - Math.exp(-12 * safeDt);
      curGazeX = THREE.MathUtils.lerp(curGazeX, targetGazeX, damp);
      curGazeY = THREE.MathUtils.lerp(curGazeY, targetGazeY, damp);

      // Subtle clamped iris shift inside sclera bounds (clean gaze without clipping lid)
      irisMesh.position.x = curGazeX * faceWidth * 0.022;
      irisMesh.position.y = curGazeY * faceHeight * 0.008;

      const canBlink =
        allowAutoBlink &&
        baseExpression !== 'blink' &&
        baseExpression !== 'hurt' &&
        baseExpression !== 'shout' &&
        baseExpression !== 'shocked';

      if (canBlink) {
        if (blinkRemaining > 0) {
          blinkRemaining -= safeDt;
          if (blinkRemaining <= 0 && displayedExpression === 'blink') {
            applyUvExpression(baseExpression);
          }
        } else if (elapsed >= nextBlinkAt) {
          blinkRemaining = 0.115;
          // Deterministic varied blink interval (2.9s to 4.6s)
          const hash = Math.abs(Math.sin(elapsed * 12.9898) * 43758.5453) % 1;
          nextBlinkAt = elapsed + 2.9 + hash * 1.7;
          applyUvExpression('blink');
        }
      } else if (displayedExpression !== baseExpression) {
        applyUvExpression(baseExpression);
      }
    },
    dispose: () => {
      geo.dispose();
      scleraTex.dispose();
      irisTex.dispose();
      irisIconTex.dispose();
      lashTex.dispose();
      mouthTex.dispose();
      scleraMat.dispose();
      irisMat.dispose();
      lashMat.dispose();
      mouthMat.dispose();
    },
  };
}
