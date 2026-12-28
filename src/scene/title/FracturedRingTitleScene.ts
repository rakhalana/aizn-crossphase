import * as THREE from 'three';
import { PALETTE } from '../../data/palette';
import type { QualityPreset } from '../ArenaScene';
import {
  buildAxiomCityGeometry,
  buildCanalRailingGeometry,
  buildRiteCityGeometry,
  buildSwingingBellGeometry,
  createAlternateCityReflectionTexture,
  createCrackRibbonGeometry,
  createIntactPylonReflectionTexture,
  createLineSegmentsGeometry,
  createPlanarShardFaceGeometry,
  createRingArcSegmentGeometry,
  createShardGeometry,
  createTornCapGlowGeometry,
  mergeStaticGeometries,
} from './titleGeometry';
import type { TitleRingProgressState } from './titleProgress';

export type TitleScenePhase = 'waiting' | 'intro' | 'idle' | 'transitioning';
export type PeriodicEventKind = 'none' | 'pylon_pulse' | 'time_echo' | 'transit_rewind' | 'intact_pylon';

export interface TitleSceneDiagnostics {
  drawCalls: number;
  triangles: number;
  smallShardCount: number;
  largeShardCount: number;
  arc1Completed: boolean;
  webglActive: boolean;
  phase: TitleScenePhase;
  fps: number;
  loopRunning: boolean;
  activeEvent: PeriodicEventKind;
  quality: QualityPreset;
}

export interface FracturedRingTitleSceneOptions {
  container: HTMLElement;
  quality: QualityPreset;
  progress: TitleRingProgressState;
  initialPhase: TitleScenePhase;
  reducedMotion: boolean;
  reduceFlash: boolean;
  onWebGLUnavailable?: () => void;
  onTimeStutter?: () => void;
  onDistantBell?: () => void;
}

interface LargeShardMotionNode {
  object: THREE.Object3D;
  ghostLines: THREE.LineSegments | null;
  ghostLinePosAttr: THREE.BufferAttribute | null;
  ghostOutline: ReadonlyArray<readonly [number, number]>;
  side: 'axiom' | 'rite';
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  driftDir: THREE.Vector3;
  cycleSec: number;
  phaseOffset: number;
  isNearForeground: boolean;
  isHeroMirror?: boolean;
}

interface Pylon3PieceData {
  baseAngle: number;
  burstDir: THREE.Vector3;
  spinAxis: THREE.Vector3;
  scale: THREE.Vector3;
}

interface SmallShardData {
  basePos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
  side: 'axiom' | 'rite' | 'gap';
  phase: number;
  speed: number;
}

interface FgParticleData {
  baseX: number;
  baseY: number;
  baseZ: number;
  kind: 'axiom_data' | 'rite_ash' | 'rite_salt' | 'breach';
  phase: number;
  speed: number;
  angle: number;
  radius: number;
}

interface PortalDustData {
  angle: number;
  radius: number;
  depthZ: number;
  speed: number;
  phase: number;
}

interface RiteSkyParticleData {
  baseX: number;
  baseY: number;
  baseZ: number;
  kind: 'lantern' | 'smoke';
  phase: number;
  speed: number;
}

const RING_CENTER_Y = 1.02;
const RING_INNER_R = 2.24;
const RING_OUTER_R = 2.74;
const DEG = Math.PI / 180;
const BASE_CAM_POS = new THREE.Vector3(0, 0.22, 11.2);
const BASE_CAM_LOOK = new THREE.Vector3(0, 0.22, 0);

// --- SHADERS ---

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAxiomDeep;
  uniform vec3 uAxiomMid;
  uniform vec3 uRiteDeep;
  uniform vec3 uRiteMid;
  uniform vec3 uSeam;
  uniform vec3 uCoreVoid;
  uniform vec3 uCrackRed;
  uniform float uTime;
  uniform float uDimFactor;
  uniform float uFlashAmount;
  uniform float uPulseDim;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv - vec2(0.5);

    // Opposite-drifting thin clouds across the two temporal halves
    vec2 cloudBase = vec2(vUv.x * 5.0, vUv.y * 3.0);
    float axiomDrift = uTime * 0.055;
    float riteDrift = -uTime * 0.048;

    float nAxiom = fbm(cloudBase + vec2(0.4 + axiomDrift, -0.2 + axiomDrift * 0.25));
    float cAxiom = smoothstep(0.28, 0.82, fbm(cloudBase * 1.8 + vec2(nAxiom * 1.1 + axiomDrift * 0.7, -nAxiom * 0.6)));

    float nRite = fbm(cloudBase + vec2(2.1 + riteDrift, 0.5 - riteDrift * 0.22));
    float cRite = smoothstep(0.26, 0.82, fbm(cloudBase * 1.85 + vec2(-nRite * 1.1 + riteDrift * 0.65, nRite * 0.55)));

    float diag = p.x * 1.12 - p.y * 0.62 + (mix(nAxiom, nRite, smoothstep(-0.2, 0.2, p.x)) - 0.5) * 0.12;
    float sideMix = smoothstep(-0.18, 0.18, diag);

    float horizon = smoothstep(0.64, 0.08, vUv.y);

    vec3 axiomCol = mix(uCoreVoid, uAxiomDeep, 0.58 + cAxiom * 0.42);
    axiomCol = mix(axiomCol, uAxiomMid, clamp((cAxiom * 0.52 + horizon * 0.44), 0.0, 0.82));

    vec3 riteCol = mix(uCoreVoid, uRiteDeep, 0.60 + cRite * 0.40);
    riteCol = mix(riteCol, uRiteMid, clamp((cRite * 0.54 + horizon * 0.48), 0.0, 0.84));
    riteCol += uCrackRed * smoothstep(0.62, 0.92, cRite) * horizon * 0.12;

    vec3 col = mix(axiomCol, riteCol, sideMix);

    // Subtle slowly twinkling stars in the upper sky (clear of clouds & horizon)
    vec2 starGrid = floor(vUv * vec2(96.0, 54.0));
    vec2 starCell = fract(vUv * vec2(96.0, 54.0)) - 0.5;
    float starRnd = hash(starGrid);
    if (starRnd > 0.968 && vUv.y > 0.42) {
      float starDist = length(starCell);
      float twinkle = 0.42 + 0.58 * sin(uTime * (0.9 + fract(starRnd * 73.1) * 1.6) + starRnd * 62.0);
      float skyClear = (1.0 - mix(cAxiom, cRite, sideMix) * 0.72) * smoothstep(0.42, 0.68, vUv.y);
      float starCore = smoothstep(0.18, 0.02, starDist) * twinkle * skyClear * 0.58;
      col += mix(uSeam, vec3(0.96, 0.94, 0.91), 0.5) * starCore;
    }

    // Soft eerie spill from the severed Pylon 3 breach
    vec2 breachPos = vec2(0.59, 0.76);
    float breachDist = length((vUv - breachPos) * vec2(1.42, 1.0));
    float breachHalo = exp(-breachDist * 4.1) * (0.24 + 0.12 * mix(cAxiom, cRite, sideMix));
    float rayAxis = abs(p.x * 1.12 - p.y * 0.62);
    float riftBeam = exp(-rayAxis * 13.0) * (0.10 + 0.12 * mix(cAxiom, cRite, sideMix));
    col = mix(col, uSeam, clamp((breachHalo + riftBeam) * uDimFactor, 0.0, 0.38));

    float vig = smoothstep(0.38, 0.96, length(p * vec2(1.16, 1.12)));
    col = mix(col, uCoreVoid, vig * 0.56);

    col = mix(uCoreVoid, col, uDimFactor * (1.0 - uPulseDim * 0.22));
    col = mix(col, uSeam, clamp(uFlashAmount, 0.0, 0.42));

    float grain = (hash(gl_FragCoord.xy + vec2(uTime * 11.0, 0.0)) - 0.5) * 0.016;
    col += vec3(grain);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORE_PORTAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * 2-3 depth layer portal interior:
 * - Outer ring depth: faint alternate-time city spires & arches + slow inward parallax wisps
 * - Inner rim: eclipse corona + hover/focus brightening
 * - Exact center (r < 0.58): strictly dark #0B0B14 so AIZN ZERO / CROSSPHASE keeps >= 12:1 contrast!
 */
const CORE_PORTAL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uVoid;
  uniform vec3 uSeam;
  uniform vec3 uAxiomEdge;
  uniform vec3 uRiteCrack;
  uniform vec3 uRiteBronze;
  uniform float uTime;
  uniform float uPulse;
  uniform float uFocusBoost;
  uniform vec2 uParallax;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Procedural faint alternate-time city skyline silhouette inside the deep portal
  float alternateSkyline(vec2 uv) {
    float x = uv.x * 9.5 + uParallax.x * 0.35;
    float colIdx = floor(x);
    float localX = fract(x);
    float h = 0.20 + hash(vec2(colIdx, 3.7)) * 0.34;
    // Alternate between square Axiom monoliths & curved Rite domes inside portal
    float isDome = step(0.5, hash(vec2(colIdx, 9.1)));
    float domeTop = h + sqrt(max(0.0, 0.25 - (localX - 0.5) * (localX - 0.5))) * 0.24 * isDome;
    float yNorm = uv.y + 0.55;
    return smoothstep(domeTop + 0.03, domeTop - 0.02, yNorm) * smoothstep(0.02, 0.14, yNorm);
  }

  void main() {
    vec2 d = (vUv - vec2(0.5)) * 2.0;
    float r = length(d);
    float ang = atan(d.y, d.x);

    // Layer 1 (deep): faint drifting alternate-time nebula & distant skyline near portal perimeter
    float swirlT = uTime * (0.18 + uFocusBoost * 0.22);
    float depthRing = smoothstep(0.96, 0.72, r) * smoothstep(0.46, 0.72, r);
    float spiral = noise(vec2(ang * 2.5 + swirlT, r * 5.2 + swirlT * 0.9));
    float skyline = alternateSkyline(d * 0.65 + vec2(uTime * 0.012, 0.18));

    // Layer 2 (mid): eclipse corona hugging the inner ring edge
    float rimMask = smoothstep(0.96, 0.81, r) * smoothstep(0.64, 0.81, r);
    float sideMix = smoothstep(-0.35, 0.35, d.x);
    vec3 rimTint = mix(uAxiomEdge, uRiteCrack, sideMix);
    rimTint = mix(rimTint, uSeam, 0.38);

    float breachAng = abs(atan(sin(ang - 1.047), cos(ang - 1.047)));
    float breachFlare = exp(-breachAng * 2.6) * smoothstep(0.97, 0.75, r) * smoothstep(0.58, 0.79, r);

    // Protect center strictly dark for wordmark contrast (>= 12:1)
    float titleSafeDark = smoothstep(0.42, 0.76, r);

    vec3 col = uVoid;
    vec3 altTint = mix(uAxiomEdge, uRiteBronze, sideMix);
    col = mix(col, altTint, depthRing * titleSafeDark * (0.08 + spiral * 0.14 + skyline * 0.13) * uPulse);
    col = mix(col, rimTint, rimMask * (0.20 + spiral * 0.28 + uFocusBoost * 0.22) * uPulse);
    col = mix(col, uSeam, breachFlare * (0.38 + uFocusBoost * 0.20) * uPulse);

    float coreAlpha = smoothstep(1.01, 0.66, r) * 0.96;
    gl_FragColor = vec4(col, clamp(coreAlpha + rimMask * 0.26, 0.0, 0.98));
  }
`;

/**
 * Ring Segment Energy Flow Shader:
 * - Axiom (uSide < 0.5): metallic slate with crisp rhythmic cyan-teal precision pulses gliding along the arc
 * - Rite (uSide >= 0.5): aged stone with glowing amber-crimson embers creeping steadily along fracture veins
 * - Also supports periodic Pylon Pulse wave (uWaveStrength, uWaveAngle) & Continue focus glow (uFocusBoost)
 */
const RING_ENERGY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RING_ENERGY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uEnergyColor;
  uniform vec3 uAccentColor;
  uniform vec3 uSeamColor;
  uniform float uSide;
  uniform float uTime;
  uniform float uFocusBoost;
  uniform float uWaveAngle;
  uniform float uWaveStrength;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    // Simple directional key + rim shading matching the 3D scene
    vec3 lightDir = normalize(vec3(uSide < 0.5 ? -0.65 : 0.65, 0.45, 0.85));
    float ndl = max(dot(vNormal, lightDir), 0.0);
    float rim = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.2);

    vec3 col = uBaseColor * (0.48 + ndl * 0.68);
    col += uAccentColor * rim * (0.28 + uFocusBoost * 0.28);

    // Arc angle progress u = 0..1 around full ring
    float u = vUv.x;
    float v = vUv.y;

    if (uSide < 0.5) {
      // AXIOM: crisp geometric precision pulses racing smoothly counter-clockwise along inner & outer rails
      float pulse1 = pow(max(0.0, 1.0 - abs(fract(u * 3.0 - uTime * 0.42) - 0.5) * 9.0), 2.0);
      float pulse2 = pow(max(0.0, 1.0 - abs(fract(u * 6.0 - uTime * 0.78 + 0.35) - 0.5) * 14.0), 2.5);
      float railBand = smoothstep(0.18, 0.04, abs(v - 0.16)) + smoothstep(0.18, 0.04, abs(v - 0.84));
      float centerLine = smoothstep(0.09, 0.01, abs(v - 0.5));
      float energy = (pulse1 * railBand * 0.72 + pulse2 * centerLine * 0.58) * (0.75 + uFocusBoost * 0.55);
      col += uEnergyColor * energy;
    } else {
      // RITE: warm embers creeping slowly through etched jagged veins
      float crackPattern = sin(u * 46.0 + sin(v * 14.0) * 1.4) * sin(v * 18.0 - u * 12.0);
      float vein = smoothstep(0.74, 0.96, abs(crackPattern));
      float emberCreep = 0.42 + 0.58 * sin(u * 18.0 + uTime * 1.35 + v * 5.0);
      float slowGlow = 0.55 + 0.45 * sin(uTime * 0.9 + u * 9.0);
      col += mix(uEnergyColor, uAccentColor, 0.45) * vein * emberCreep * (0.62 + uFocusBoost * 0.42);
      col += uAccentColor * smoothstep(0.2, 0.03, abs(v - 0.5)) * slowGlow * 0.12;
    }

    // Periodic Event #1: Pylon Pulse wave sweeping cleanly around the ring
    if (uWaveStrength > 0.001) {
      float diff = abs(fract(u - uWaveAngle + 0.5) - 0.5);
      float wave = exp(-diff * 26.0) * uWaveStrength;
      col += mix(uSeamColor, uEnergyColor, 0.4) * wave * 0.88;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Dimensional Reflective Crystal Shard Shader:
 * Projects procedural alternate-time city reflection inside faceted glass + glowing Fresnel edge!
 */
const SHARD_CRYSTAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHARD_CRYSTAL_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uReflectMap;
  uniform vec3 uRimColor;
  uniform vec3 uBaseTint;
  uniform float uTime;
  uniform float uRevealBoost;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.1);

    // Subtle parallax shift of interior reflection as shard rotates/drifts
    vec2 reflUv = clamp(vUv + vNormal.xy * 0.075, 0.02, 0.98);
    vec3 reflCol = texture2D(uReflectMap, reflUv).rgb;

    float glint = pow(max(0.0, dot(normalize(vNormal), normalize(vec3(0.35, 0.65, 0.72)))), 14.0) * 0.45;
    float edgeMask = smoothstep(0.35, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));

    vec3 col = mix(uBaseTint, reflCol, 0.72 + uRevealBoost * 0.24);
    col += uRimColor * (fresnel * 0.95 + edgeMask * 0.42 + uRevealBoost * 0.25);
    col += vec3(0.95, 0.94, 0.92) * glint;

    gl_FragColor = vec4(col, 0.96);
  }
`;

/**
 * Window Shader for Living Cities:
 * - uMode = 0 (Axiom): orderly sequential scanning wave lighting windows steadily
 * - uMode = 1 (Rite): irregular warm candle-flame flicker per window
 */
const CITY_WINDOW_VERTEX_SHADER = /* glsl */ `
  attribute float aSeed;
  varying float vSeed;
  void main() {
    vSeed = aSeed;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CITY_WINDOW_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColorWarm;
  uniform float uTime;
  uniform float uMode;
  uniform float uDim;
  varying float vSeed;

  void main() {
    float intensity = 0.0;
    vec3 col = uColor;
    if (uMode < 0.5) {
      // Axiom: orderly wave lighting up windows sequentially
      float wave = sin(uTime * 1.45 - vSeed * 4.2) * 0.5 + 0.5;
      float pulse = smoothstep(0.32, 0.92, wave);
      intensity = (0.18 + pulse * 0.72) * (1.0 - uDim * 0.62);
    } else {
      // Rite: irregular candle flicker
      float f1 = sin(uTime * (3.1 + fract(vSeed * 1.7) * 2.4) + vSeed * 11.0);
      float f2 = sin(uTime * (7.3 + fract(vSeed * 2.9) * 3.1) + vSeed * 23.0);
      float flicker = 0.58 + f1 * 0.22 + f2 * 0.14;
      intensity = clamp(flicker, 0.22, 0.98) * (1.0 - uDim * 0.58);
      col = mix(uColor, uColorWarm, clamp(0.45 + f1 * 0.35, 0.0, 1.0));
    }
    gl_FragColor = vec4(col, intensity * 0.85);
  }
`;

/**
 * Lower-Screen Cinder Canal Water Shader:
 * Reflects dual city hues (Axiom teal left, Rite warm crimson/amber right) with gentle ripples
 * plus a soft reflection track for the passing canal ferry!
 */
const CANAL_WATER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CANAL_WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uVoid;
  uniform vec3 uAxiomRefl;
  uniform vec3 uRiteRefl;
  uniform vec3 uFerryGlow;
  uniform float uTime;
  uniform float uFerryUvX;
  uniform float uReflectEnabled;
  uniform float uDim;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 col = uVoid;
    if (uReflectEnabled > 0.5) {
      float sideMix = smoothstep(0.40, 0.60, vUv.x);
      float ripple1 = sin(vUv.y * 42.0 - uTime * 1.65 + sin(vUv.x * 16.0 + uTime * 0.5) * 1.8) * 0.5 + 0.5;
      float ripple2 = sin(vUv.y * 78.0 + uTime * 1.2 + vUv.x * 26.0) * 0.5 + 0.5;
      float shimmer = smoothstep(0.45, 0.95, ripple1 * 0.65 + ripple2 * 0.35);

      // Vertical reflection streaks matching city buildings above the waterline
      float colBand = sin(vUv.x * 48.0) * 0.5 + 0.5;
      float bankFade = smoothstep(0.05, 0.92, vUv.y);
      vec3 bankRefl = mix(uAxiomRefl, uRiteRefl, sideMix);
      col = mix(col, bankRefl, bankFade * (0.14 + shimmer * 0.24 * (0.45 + colBand * 0.55)) * (1.0 - uDim * 0.5));

      // Ferry lantern warm reflection dancing on water ripples
      float ferryDx = abs(vUv.x - uFerryUvX);
      float ferryStreak = exp(-ferryDx * 28.0) * smoothstep(0.1, 0.85, vUv.y) * (0.55 + shimmer * 0.45);
      col += uFerryGlow * ferryStreak * 0.48;
    }

    // Subtle dark shoreline fade at top edge
    float edgeAlpha = smoothstep(1.0, 0.82, vUv.y) * 0.94;
    gl_FragColor = vec4(col, edgeAlpha);
  }
`;

const FOG_VEIL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FOG_VEIL_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAxiomFog;
  uniform vec3 uRiteFog;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float sideMix = smoothstep(0.32, 0.68, vUv.x);
    vec3 fogCol = mix(uAxiomFog, uRiteFog, sideMix);
    float alpha = smoothstep(0.92, 0.14, vUv.y) * 0.48 * uOpacity;
    gl_FragColor = vec4(fogCol, alpha);
  }
`;

const SEARCHLIGHT_VERTEX_SHADER = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float sway = sin(uTime * (0.34 + aSeed * 0.14) + aSeed * 2.4) * 0.22;
    float heightFactor = max(0.0, uv.y);
    pos.x += sway * heightFactor * 3.8;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const SEARCHLIGHT_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float fadeY = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    float core = sin(vUv.x * 3.14159);
    gl_FragColor = vec4(uColor, fadeY * core * uOpacity);
  }
`;

function easeOutCubic(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Standalone procedural Three.js scene for "Cincin Waktu yang Pecah" (v2 living overhaul):
 * - Clear empty Pylon 3 gap with glowing fractured end-caps
 * - True Gothic Rite skyline (arches, domes, open belfry with swinging bell, candle windows, lanterns/smoke)
 * - Living Axiom skyline (sequential windows, mag-rail light-tram, 3 drones, searchlights)
 * - Lower-screen Cinder Canal with dual city reflections, ferry, and foreground railing
 * - 2-3 layer portal interior + unmistakable <5s Axiom-lead / Rite-rewind shard motion
 * - 4 rotating periodic events (every 12-18s, never overlapping), <= 50 draw calls
 */
export class FracturedRingTitleScene {
  private readonly container: HTMLElement;
  private readonly quality: QualityPreset;
  private progress: TitleRingProgressState;
  private phase: TitleScenePhase;
  private reducedMotion: boolean;
  private reduceFlash: boolean;
  private readonly onTimeStutter?: () => void;
  private readonly onDistantBell?: () => void;

  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private rafId: number | null = null;
  private disposed = false;
  private isTabHidden = false;
  private isCompactViewport = false;
  private ringCenterY = RING_CENTER_Y;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private phaseElapsedSec = 0;
  private measuredFps = 60;
  private fpsSamples = 0;
  private fpsAccumSec = 0;

  // Layered parallax & pointer repulsion state
  private isTouchDevice = false;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private pointerSmoothX = 0;
  private pointerSmoothY = 0;
  private campaignFocusTarget = 0;
  private campaignFocusSmooth = 0;

  // Periodic events scheduler (every 12-18s, 1 event at a time, never overlapping)
  private activeEvent: PeriodicEventKind = 'none';
  private eventElapsedSec = 0;
  private eventDurationSec = 0;
  private nextEventIndex = 0;
  private nextEventAtSec = 6.8; // First event fires early enough to be seen during idle, then 12-18s apart
  private transitRewindTarget: 'tram' | 'ferry' = 'tram';
  private nextBellAtSec = 9.5;

  // Transit motion accumulators (so tram/ferry can halt & rewind cleanly during Event #3)
  private tramProgress = 0.28;
  private ferryProgress = 0.36;

  // Scene hierarchy groups (separate depth planes for layered parallax)
  private skyMesh: THREE.Mesh | null = null;
  private farCityGroup = new THREE.Group();
  private nearCityGroup = new THREE.Group();
  private axiomCityGroup = new THREE.Group();
  private riteCityGroup = new THREE.Group();
  private ringGroup = new THREE.Group();
  private shardGroup = new THREE.Group();
  private canalGroup = new THREE.Group();
  private fgRailingGroup = new THREE.Group();

  // Shader & animated references
  private skyMat: THREE.ShaderMaterial | null = null;
  private coreMat: THREE.ShaderMaterial | null = null;
  private fogMat: THREE.ShaderMaterial | null = null;
  private axiomRingMat: THREE.ShaderMaterial | null = null;
  private riteRingMat: THREE.ShaderMaterial | null = null;
  private axiomWinMat: THREE.ShaderMaterial | null = null;
  private riteWinMat: THREE.ShaderMaterial | null = null;
  private searchlightMat: THREE.ShaderMaterial | null = null;
  private canalWaterMat: THREE.ShaderMaterial | null = null;

  private axiomTramMesh: THREE.Mesh | null = null;
  private axiomViaductY = -2.6;
  private axiomDronesMesh: THREE.InstancedMesh | null = null;
  private riteBellPivot: THREE.Group | null = null;
  private canalFerryMesh: THREE.Mesh | null = null;

  // Pylon 3 gap, glowing broken end-caps, intro shatter pieces & echo
  private pylon3IntactMesh: THREE.Mesh | null = null;
  private pylon3PiecesMesh: THREE.InstancedMesh | null = null;
  private pylon3PiecesMat: THREE.MeshStandardMaterial | null = null;
  private pylon3PiecesData: Pylon3PieceData[] = [];
  private pylon3CrackVeins: THREE.LineSegments | null = null;
  private pylon3CrackVeinsMat: THREE.LineBasicMaterial | null = null;
  private pylon3MissingLines: THREE.LineSegments | null = null;
  private pylon3MissingMat: THREE.LineBasicMaterial | null = null;
  private pylon3GlowingCaps: THREE.Mesh | null = null;
  private pylon3GlowingCapsMat: THREE.MeshBasicMaterial | null = null;
  private pylon3SeveredSparks: THREE.LineSegments | null = null;
  private pylon3SeveredMat: THREE.LineBasicMaterial | null = null;

  private seamCrackMesh: THREE.Mesh | null = null;
  private seamCrackMat: THREE.MeshBasicMaterial | null = null;
  private seamCoreMesh: THREE.Mesh | null = null;
  private seamCoreMat: THREE.MeshBasicMaterial | null = null;
  private seventhShardMesh: THREE.Mesh | null = null;

  // Floating shards & Rite rewind trail InstancedMesh
  private heroMirrorMat: THREE.ShaderMaterial | null = null;
  private largeShards: LargeShardMotionNode[] = [];
  private riteEchoMesh: THREE.InstancedMesh | null = null;
  private riteEchoMat: THREE.MeshBasicMaterial | null = null;
  private smallShardMesh: THREE.InstancedMesh | null = null;
  private smallShardsData: SmallShardData[] = [];
  private smallShardCount = 0;
  private readonly dummyObj = new THREE.Object3D();

  // Particle systems (portal dust, Rite lanterns+smoke, foreground ash/salt/data)
  private portalDustPosAttr: THREE.BufferAttribute | null = null;
  private portalDustData: PortalDustData[] = [];
  private riteSkyPosAttr: THREE.BufferAttribute | null = null;
  private riteSkyData: RiteSkyParticleData[] = [];
  private fgPosAttr: THREE.BufferAttribute | null = null;
  private fgData: FgParticleData[] = [];

  constructor(options: FracturedRingTitleSceneOptions) {
    this.container = options.container;
    this.quality = options.quality;
    this.progress = options.progress;
    this.phase = options.initialPhase;
    this.reducedMotion = options.reducedMotion;
    this.reduceFlash = options.reduceFlash;
    this.onTimeStutter = options.onTimeStutter;
    this.onDistantBell = options.onDistantBell;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    }

    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.isCompactViewport = height <= 460;
    this.ringCenterY = this.isCompactViewport ? 1.38 : RING_CENTER_Y;
    this.camera = new THREE.PerspectiveCamera(this.isCompactViewport ? 47 : 42, width / height, 0.1, 80);
    this.camera.position.copy(BASE_CAM_POS);
    this.camera.lookAt(BASE_CAM_LOOK);

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: this.quality === 'standard',
        alpha: false,
        powerPreference: 'high-performance',
      });
      const maxDpr = this.quality === 'standard' ? 1.75 : 1.0;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      this.container.appendChild(renderer.domElement);
      this.renderer = renderer;
    } catch {
      this.renderer = null;
      options.onWebGLUnavailable?.();
      return;
    }

    this.buildLights();
    this.buildSplitSky();
    this.buildLivingCities();
    this.buildLowerCanalAndForeground();
    this.buildFracturedRingAndPortal();
    this.buildFloatingShards();
    this.buildForegroundParticles();

    this.applyProgressState(this.progress);
    this.applyStateForCurrentPhase(0);

    this.bindLifecycleListeners();
    this.renderOnce();
    this.startLoop();
  }

  private register<T extends { dispose: () => void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private buildLights(): void {
    const hemi = new THREE.HemisphereLight(
      new THREE.Color(PALETTE.title.seamFracture),
      new THREE.Color(PALETTE.title.ringCoreVoid),
      0.58,
    );
    this.scene.add(hemi);

    const axiomLight = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.ringAxiomEdge), 1.75);
    axiomLight.position.set(-7.5, 4.5, 5.2);
    this.scene.add(axiomLight);

    const riteLight = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.ringRiteBronze), 1.55);
    riteLight.position.set(7.5, -1.6, 5.0);
    this.scene.add(riteLight);

    const frontFill = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.seamFracture), 0.48);
    frontFill.position.set(0.8, 1.8, 8.8);
    this.scene.add(frontFill);
  }

  private buildSplitSky(): void {
    const skyGeo = this.register(new THREE.PlaneGeometry(68, 28));
    this.skyMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        depthWrite: false,
        uniforms: {
          uAxiomDeep: { value: new THREE.Color(PALETTE.title.skyAxiomDeep) },
          uAxiomMid: { value: new THREE.Color(PALETTE.title.skyAxiomMid) },
          uRiteDeep: { value: new THREE.Color(PALETTE.title.skyRiteDeep) },
          uRiteMid: { value: new THREE.Color(PALETTE.title.skyRiteMid) },
          uSeam: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uCoreVoid: { value: new THREE.Color(PALETTE.title.ringCoreVoid) },
          uCrackRed: { value: new THREE.Color(PALETTE.title.ringRiteCrack) },
          uTime: { value: 0 },
          uDimFactor: { value: 1 },
          uFlashAmount: { value: 0 },
          uPulseDim: { value: 0 },
        },
      }),
    );
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.position.set(0, 0.25, -14);
    this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh);
  }

  private buildLivingCities(): void {
    this.farCityGroup.position.set(0, 0, -5.4);
    this.nearCityGroup.position.set(0, 0, -5.0);

    // --- AXIOM CITY (Left) ---
    const axiomCity = buildAxiomCityGeometry();
    this.axiomViaductY = axiomCity.viaductY;
    this.register(axiomCity.farSolid);
    this.register(axiomCity.nearSolid);
    this.register(axiomCity.orderedWindows);
    this.register(axiomCity.searchlights);

    const farAxiomMat = this.register(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.title.skyAxiomDeep) }),
    );
    const nearAxiomMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityAxiomFill),
        roughness: 0.94,
        metalness: 0.18,
      }),
    );
    this.axiomWinMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: CITY_WINDOW_VERTEX_SHADER,
        fragmentShader: CITY_WINDOW_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uColorWarm: { value: new THREE.Color(PALETTE.title.reflectionPylon) },
          uTime: { value: 0 },
          uMode: { value: 0 },
          uDim: { value: 0 },
        },
      }),
    );

    const farAxiomMesh = new THREE.Mesh(axiomCity.farSolid, farAxiomMat);
    this.farCityGroup.add(farAxiomMesh);

    this.axiomCityGroup.add(new THREE.Mesh(axiomCity.nearSolid, nearAxiomMat));
    this.axiomCityGroup.add(new THREE.Mesh(axiomCity.orderedWindows, this.axiomWinMat));

    // Sleek dark mag-rail light-tram with thin glowing teal light strip
    const tramGeo = this.register(new THREE.BoxGeometry(0.92, 0.065, 0.12));
    const tramMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomEdge),
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.axiomTramMesh = new THREE.Mesh(tramGeo, tramMat);
    this.axiomTramMesh.position.set(-7.0, this.axiomViaductY, 0.62);
    this.axiomCityGroup.add(this.axiomTramMesh);

    // 3 tiny Axiom patrol drones (1 InstancedMesh draw call)
    const droneGeo = this.register(new THREE.OctahedronGeometry(0.085, 0));
    const droneMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomEdge),
      }),
    );
    this.axiomDronesMesh = new THREE.InstancedMesh(droneGeo, droneMat, 3);
    this.axiomCityGroup.add(this.axiomDronesMesh);

    // Restrained sweeping searchlight cones (Standard quality only)
    if (this.quality === 'standard') {
      this.searchlightMat = this.register(
        new THREE.ShaderMaterial({
          vertexShader: SEARCHLIGHT_VERTEX_SHADER,
          fragmentShader: SEARCHLIGHT_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uColor: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
            uTime: { value: 0 },
            uOpacity: { value: 0.085 },
          },
        }),
      );
      const beamMesh = new THREE.Mesh(axiomCity.searchlights, this.searchlightMat);
      beamMesh.renderOrder = -6;
      this.axiomCityGroup.add(beamMesh);
    }

    this.nearCityGroup.add(this.axiomCityGroup);

    // --- RITE CITY (Right — Gothic Arches, Domes, Belfry Bell Tower, Warm Candle Windows) ---
    const riteCity = buildRiteCityGeometry();
    this.register(riteCity.farSolid);
    this.register(riteCity.nearSolid);
    this.register(riteCity.candleWindows);

    const farRiteMat = this.register(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.title.skyRiteDeep) }),
    );
    const nearRiteMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityRiteFill),
        roughness: 0.94,
        metalness: 0.16,
      }),
    );
    this.riteWinMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: CITY_WINDOW_VERTEX_SHADER,
        fragmentShader: CITY_WINDOW_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color(PALETTE.title.cityRiteGlow) },
          uColorWarm: { value: new THREE.Color(PALETTE.rite.candleGlow) },
          uTime: { value: 0 },
          uMode: { value: 1 },
          uDim: { value: 0 },
        },
      }),
    );

    const farRiteMesh = new THREE.Mesh(riteCity.farSolid, farRiteMat);
    this.farCityGroup.add(farRiteMesh);

    this.riteCityGroup.add(new THREE.Mesh(riteCity.nearSolid, nearRiteMat));
    this.riteCityGroup.add(new THREE.Mesh(riteCity.candleWindows, this.riteWinMat));

    // Swinging bronze bell inside open belfry arch
    const bellGeo = this.register(buildSwingingBellGeometry());
    const bellMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteBronze),
        emissive: new THREE.Color(PALETTE.rite.candleGlow),
        emissiveIntensity: 0.24,
        roughness: 0.42,
        metalness: 0.72,
      }),
    );
    this.riteBellPivot = new THREE.Group();
    this.riteBellPivot.position.copy(riteCity.bellAnchor);
    this.riteBellPivot.add(new THREE.Mesh(bellGeo, bellMat));
    this.riteCityGroup.add(this.riteBellPivot);

    // Rising warm parish lanterns + chimney smoke wisps (1 Points draw call)
    const lanternCount = this.quality === 'standard' ? 14 : 6;
    const smokeCount = this.quality === 'standard' ? 18 : 0;
    const totalRiteSky = lanternCount + smokeCount;
    const posArr = new Float32Array(totalRiteSky * 3);
    const colArr = new Float32Array(totalRiteSky * 3);
    const lanternCol = new THREE.Color(PALETTE.rite.candleGlow);
    const smokeCol = new THREE.Color(PALETTE.title.skyRiteMid);

    for (let i = 0; i < totalRiteSky; i += 1) {
      const isLantern = i < lanternCount;
      const seed = (i + 1) * 11.73;
      const h1 = Math.sin(seed * 1.3) * 0.5 + 0.5;
      const h2 = Math.cos(seed * 2.1) * 0.5 + 0.5;

      let bx = 0;
      let by = 0;
      let bz = 0.2;
      if (isLantern) {
        bx = 2.0 + h1 * 9.5;
        by = -2.2 + h2 * 1.4;
        bz = -0.3 + h2 * 0.9;
      } else {
        const ch = riteCity.chimneyPositions[i % riteCity.chimneyPositions.length];
        bx = ch[0];
        by = ch[1];
        bz = ch[2];
      }

      posArr[i * 3] = bx;
      posArr[i * 3 + 1] = by;
      posArr[i * 3 + 2] = bz;
      const c = isLantern ? lanternCol : smokeCol;
      colArr[i * 3] = c.r;
      colArr[i * 3 + 1] = c.g;
      colArr[i * 3 + 2] = c.b;

      this.riteSkyData.push({
        baseX: bx,
        baseY: by,
        baseZ: bz,
        kind: isLantern ? 'lantern' : 'smoke',
        phase: seed % (Math.PI * 2),
        speed: isLantern ? 0.10 + h2 * 0.08 : 0.22 + h1 * 0.14,
      });
    }

    const riteSkyGeo = this.register(new THREE.BufferGeometry());
    this.riteSkyPosAttr = new THREE.BufferAttribute(posArr, 3);
    riteSkyGeo.setAttribute('position', this.riteSkyPosAttr);
    riteSkyGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    const riteSkyMat = this.register(
      new THREE.PointsMaterial({
        size: 0.11,
        vertexColors: true,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    );
    this.riteCityGroup.add(new THREE.Points(riteSkyGeo, riteSkyMat));

    this.nearCityGroup.add(this.riteCityGroup);

    // Subtle mist veil separating far & near cities (Standard quality only)
    if (this.quality === 'standard') {
      const fogGeo = this.register(new THREE.PlaneGeometry(34, 4.2));
      this.fogMat = this.register(
        new THREE.ShaderMaterial({
          vertexShader: FOG_VEIL_VERTEX_SHADER,
          fragmentShader: FOG_VEIL_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uAxiomFog: { value: new THREE.Color(PALETTE.title.skyAxiomMid) },
            uRiteFog: { value: new THREE.Color(PALETTE.title.skyRiteMid) },
            uOpacity: { value: 1 },
          },
        }),
      );
      const fogMesh = new THREE.Mesh(fogGeo, this.fogMat);
      fogMesh.position.set(0, -1.9, -5.2);
      fogMesh.renderOrder = -4;
      this.scene.add(fogMesh);
    }

    this.scene.add(this.farCityGroup);
    this.scene.add(this.nearCityGroup);
  }

  private buildLowerCanalAndForeground(): void {
    // 1. Cinder Canal water surface reflecting dual city lights + gentle ripples
    const canalGeo = this.register(new THREE.PlaneGeometry(32, 3.2));
    this.canalWaterMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: CANAL_WATER_VERTEX_SHADER,
        fragmentShader: CANAL_WATER_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uVoid: { value: new THREE.Color(PALETTE.title.ringCoreVoid) },
          uAxiomRefl: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uRiteRefl: { value: new THREE.Color(PALETTE.title.ringRiteCrack) },
          uFerryGlow: { value: new THREE.Color(PALETTE.rite.candleGlow) },
          uTime: { value: 0 },
          uFerryUvX: { value: 0.5 },
          uReflectEnabled: { value: this.quality === 'standard' ? 1 : 0 },
          uDim: { value: 0 },
        },
      }),
    );
    const canalMesh = new THREE.Mesh(canalGeo, this.canalWaterMat);
    canalMesh.position.set(0, -4.45, -3.5);
    canalMesh.renderOrder = -3;
    this.canalGroup.add(canalMesh);

    // 2. Canal ferry warm lantern gliding across dark water
    const ferryGeo = this.register(new THREE.BoxGeometry(0.32, 0.075, 0.12));
    const ferryMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.rite.candleGlow),
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.canalFerryMesh = new THREE.Mesh(ferryGeo, ferryMat);
    this.canalFerryMesh.position.set(0, -3.18, -3.1);
    this.canalGroup.add(this.canalFerryMesh);

    this.scene.add(this.canalGroup);

    // 3. Dark foreground waterfront silhouette railing (strong parallax depth framing)
    const railGeo = this.register(buildCanalRailingGeometry());
    const railMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringCoreVoid),
      }),
    );
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.position.set(0, 0, 2.35);
    railMesh.renderOrder = 3;
    this.fgRailingGroup.add(railMesh);
    this.scene.add(this.fgRailingGroup);
  }

  private buildFracturedRingAndPortal(): void {
    this.ringGroup.position.set(0, this.ringCenterY, 0);

    // 1. Multi-layer Portal Core (alternate-time skyline depth + dark safe center behind title)
    const coreGeo = this.register(new THREE.CircleGeometry(RING_OUTER_R * 1.05, 64));
    this.coreMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: CORE_PORTAL_VERTEX_SHADER,
        fragmentShader: CORE_PORTAL_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uVoid: { value: new THREE.Color(PALETTE.title.ringCoreVoid) },
          uSeam: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uAxiomEdge: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uRiteCrack: { value: new THREE.Color(PALETTE.title.ringRiteCrack) },
          uRiteBronze: { value: new THREE.Color(PALETTE.title.ringRiteBronze) },
          uTime: { value: 0 },
          uPulse: { value: 1 },
          uFocusBoost: { value: 0 },
          uParallax: { value: new THREE.Vector2(0, 0) },
        },
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    coreMesh.position.set(0, 0, -0.38);
    coreMesh.renderOrder = -2;
    this.ringGroup.add(coreMesh);

    // 2. Portal Interior Dust Layer (pulled inward slowly; speeds up on Continue focus)
    const dustCount = this.quality === 'standard' ? 52 : 20;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCols = new Float32Array(dustCount * 3);
    const seamCol = new THREE.Color(PALETTE.title.seamFracture);
    const axiomCol = new THREE.Color(PALETTE.title.ringAxiomEdge);
    const riteCol = new THREE.Color(PALETTE.title.ringRiteBronze);

    for (let i = 0; i < dustCount; i += 1) {
      const s = (i + 1) * 17.31;
      const angle = (s * 1.91) % (Math.PI * 2);
      const radius = 1.15 + ((Math.sin(s * 2.7) * 0.5 + 0.5) * 1.15);
      const depthZ = -0.32 + ((i % 3) * 0.12);
      dustPos[i * 3] = Math.cos(angle) * radius;
      dustPos[i * 3 + 1] = Math.sin(angle) * radius;
      dustPos[i * 3 + 2] = depthZ;
      const c = i % 3 === 0 ? seamCol : Math.cos(angle) < 0 ? axiomCol : riteCol;
      dustCols[i * 3] = c.r;
      dustCols[i * 3 + 1] = c.g;
      dustCols[i * 3 + 2] = c.b;
      this.portalDustData.push({
        angle,
        radius,
        depthZ,
        speed: 0.14 + (i % 5) * 0.04,
        phase: (i * 0.37) % 1,
      });
    }
    const dustGeo = this.register(new THREE.BufferGeometry());
    this.portalDustPosAttr = new THREE.BufferAttribute(dustPos, 3);
    dustGeo.setAttribute('position', this.portalDustPosAttr);
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCols, 3));
    const dustMat = this.register(
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.ringGroup.add(new THREE.Points(dustGeo, dustMat));

    // 3. Axiom Segments (Left: 3 Pylons with precision energy pulses)
    const axiomSpecs: ReadonlyArray<{ start: number; end: number; tornStart: boolean }> = [
      { start: 94, end: 146, tornStart: true },
      { start: 154, end: 206, tornStart: false },
      { start: 214, end: 266, tornStart: false },
    ];
    const axiomSegmentGeos: THREE.BufferGeometry[] = [];
    const axiomLinePts: number[] = [];

    for (const seg of axiomSpecs) {
      const a0 = seg.start * DEG;
      const a1 = seg.end * DEG;
      axiomSegmentGeos.push(
        createRingArcSegmentGeometry(
          RING_INNER_R,
          RING_OUTER_R,
          a0,
          a1,
          0.22,
          18,
          0.025,
          0,
          seg.tornStart,
          false,
        ),
      );
      const railSteps = 18;
      for (const railR of [RING_INNER_R + 0.045, RING_OUTER_R - 0.04]) {
        for (let i = 0; i < railSteps; i += 1) {
          const t0 = a0 + ((a1 - a0) * i) / railSteps;
          const t1 = a0 + ((a1 - a0) * (i + 1)) / railSteps;
          axiomLinePts.push(
            Math.cos(t0) * railR, Math.sin(t0) * railR, 0.145,
            Math.cos(t1) * railR, Math.sin(t1) * railR, 0.145,
          );
        }
      }
      const ticks = 8;
      for (let t = 1; t < ticks; t += 1) {
        const ang = a0 + ((a1 - a0) * t) / ticks;
        const innerTick = t === 4 ? RING_INNER_R - 0.075 : RING_INNER_R + 0.12;
        const outerTick = t === 4 ? RING_OUTER_R + 0.07 : RING_OUTER_R - 0.12;
        axiomLinePts.push(
          Math.cos(ang) * innerTick, Math.sin(ang) * innerTick, 0.148,
          Math.cos(ang) * outerTick, Math.sin(ang) * outerTick, 0.148,
        );
      }
    }

    const axiomMerged = this.register(mergeStaticGeometries(axiomSegmentGeos, { includeUv: true }));
    this.axiomRingMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: RING_ENERGY_VERTEX_SHADER,
        fragmentShader: RING_ENERGY_FRAGMENT_SHADER,
        uniforms: {
          uBaseColor: { value: new THREE.Color(PALETTE.title.ringAxiomMetal) },
          uEnergyColor: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uAccentColor: { value: new THREE.Color(PALETTE.title.reflectionPylon) },
          uSeamColor: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uSide: { value: 0 },
          uTime: { value: 0 },
          uFocusBoost: { value: 0 },
          uWaveAngle: { value: 0 },
          uWaveStrength: { value: 0 },
        },
      }),
    );
    this.ringGroup.add(new THREE.Mesh(axiomMerged, this.axiomRingMat));

    const axiomLinesGeo = this.register(createLineSegmentsGeometry(axiomLinePts));
    const axiomLinesMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomEdge),
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(axiomLinesGeo, axiomLinesMat));

    // 4. Rite Segments (Right-Lower: 2 Pylons with creeping embers in fractures)
    const riteSpecs: ReadonlyArray<{ start: number; end: number; tornEnd: boolean }> = [
      { start: -86, end: -34, tornEnd: false },
      { start: -26, end: 26, tornEnd: true },
    ];
    const riteSegmentGeos: THREE.BufferGeometry[] = [];
    const riteBronzePts: number[] = [];
    const riteCrackPts: number[] = [];

    for (const seg of riteSpecs) {
      const a0 = seg.start * DEG;
      const a1 = seg.end * DEG;
      riteSegmentGeos.push(
        createRingArcSegmentGeometry(
          RING_INNER_R,
          RING_OUTER_R,
          a0,
          a1,
          0.23,
          20,
          0.025,
          0.032,
          false,
          seg.tornEnd,
        ),
      );
      const steps = 18;
      for (const railR of [RING_INNER_R + 0.055, RING_OUTER_R - 0.055]) {
        for (let i = 0; i < steps; i += 1) {
          const t0 = a0 + ((a1 - a0) * i) / steps;
          const t1 = a0 + ((a1 - a0) * (i + 1)) / steps;
          riteBronzePts.push(
            Math.cos(t0) * railR, Math.sin(t0) * railR, 0.15,
            Math.cos(t1) * railR, Math.sin(t1) * railR, 0.15,
          );
        }
      }
      const crackCount = 6;
      for (let c = 1; c <= crackCount; c += 1) {
        const ang = a0 + ((a1 - a0) * c) / (crackCount + 1);
        const midAng = ang + (c % 2 === 0 ? 0.07 : -0.06);
        const rMid = (RING_INNER_R + RING_OUTER_R) * 0.5;
        riteCrackPts.push(
          Math.cos(ang) * (RING_INNER_R + 0.04), Math.sin(ang) * (RING_INNER_R + 0.04), 0.155,
          Math.cos(midAng) * rMid, Math.sin(midAng) * rMid, 0.155,
          Math.cos(midAng) * rMid, Math.sin(midAng) * rMid, 0.155,
          Math.cos(ang - 0.025) * (RING_OUTER_R - 0.03), Math.sin(ang - 0.025) * (RING_OUTER_R - 0.03), 0.155,
        );
      }
    }

    const riteMerged = this.register(mergeStaticGeometries(riteSegmentGeos, { includeUv: true }));
    this.riteRingMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: RING_ENERGY_VERTEX_SHADER,
        fragmentShader: RING_ENERGY_FRAGMENT_SHADER,
        uniforms: {
          uBaseColor: { value: new THREE.Color(PALETTE.title.ringRiteStone) },
          uEnergyColor: { value: new THREE.Color(PALETTE.title.ringRiteCrack) },
          uAccentColor: { value: new THREE.Color(PALETTE.title.ringRiteBronze) },
          uSeamColor: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uSide: { value: 1 },
          uTime: { value: 0 },
          uFocusBoost: { value: 0 },
          uWaveAngle: { value: 0 },
          uWaveStrength: { value: 0 },
        },
      }),
    );
    this.ringGroup.add(new THREE.Mesh(riteMerged, this.riteRingMat));

    const riteBronzeGeo = this.register(createLineSegmentsGeometry(riteBronzePts));
    const riteBronzeMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteBronze),
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(riteBronzeGeo, riteBronzeMat));

    const riteCrackGeo = this.register(createLineSegmentsGeometry(riteCrackPts));
    const riteCrackMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteCrack),
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(riteCrackGeo, riteCrackMat));

    // 5. Pylon 3 Empty Gap (34 deg .. 86 deg): UNOBSTRUCTED VOID with glowing broken end-caps!
    const p3Start = 34 * DEG;
    const p3End = 86 * DEG;
    const dashPts: number[] = [];
    const dashCount = 8;
    const midR = (RING_INNER_R + RING_OUTER_R) * 0.5;
    for (let i = 0; i < dashCount; i += 1) {
      const t0 = p3Start + ((p3End - p3Start) * (i + 0.2)) / dashCount;
      const t1 = p3Start + ((p3End - p3Start) * (i + 0.62)) / dashCount;
      for (const r of [RING_INNER_R + 0.04, RING_OUTER_R - 0.04]) {
        dashPts.push(
          Math.cos(t0) * r, Math.sin(t0) * r, 0.08,
          Math.cos(t1) * r, Math.sin(t1) * r, 0.08,
        );
      }
    }
    const missingGeo = this.register(createLineSegmentsGeometry(dashPts));
    this.pylon3MissingMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringMissingDash),
        transparent: true,
        opacity: 0.42,
      }),
    );
    this.pylon3MissingLines = new THREE.LineSegments(missingGeo, this.pylon3MissingMat);
    this.ringGroup.add(this.pylon3MissingLines);

    // Glowing torn end-cap bevel strips on both severed rims (94 deg & 26 deg)
    const capAxiom = createTornCapGlowGeometry(RING_INNER_R, RING_OUTER_R, 94 * DEG, -1);
    const capRite = createTornCapGlowGeometry(RING_INNER_R, RING_OUTER_R, 26 * DEG, 1);
    const capsMerged = this.register(mergeStaticGeometries([capAxiom, capRite]));
    capAxiom.dispose();
    capRite.dispose();
    this.pylon3GlowingCapsMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.pylon3GlowingCaps = new THREE.Mesh(capsMerged, this.pylon3GlowingCapsMat);
    this.ringGroup.add(this.pylon3GlowingCaps);

    // Short bleeding energy tendrils licking from both torn end-caps into the empty gap
    const sparkPts: number[] = [];
    const frayedDefs: ReadonlyArray<{ baseAng: number; dir: number; rFrac: number; len: number; bend: number }> = [
      { baseAng: 93.5 * DEG, dir: -1, rFrac: 0.2, len: 0.36, bend: -0.12 },
      { baseAng: 93.5 * DEG, dir: -1, rFrac: 0.52, len: 0.52, bend: 0.09 },
      { baseAng: 93.5 * DEG, dir: -1, rFrac: 0.82, len: 0.32, bend: -0.08 },
      { baseAng: 26.5 * DEG, dir: 1, rFrac: 0.22, len: 0.42, bend: 0.1 },
      { baseAng: 26.5 * DEG, dir: 1, rFrac: 0.56, len: 0.54, bend: -0.12 },
      { baseAng: 26.5 * DEG, dir: 1, rFrac: 0.84, len: 0.34, bend: 0.08 },
    ];
    for (const f of frayedDefs) {
      const r0 = RING_INNER_R + (RING_OUTER_R - RING_INNER_R) * f.rFrac;
      const x0 = Math.cos(f.baseAng) * r0;
      const y0 = Math.sin(f.baseAng) * r0;
      const midA = f.baseAng + f.dir * 0.075;
      const rMid = r0 + f.bend * 0.55;
      const endA = f.baseAng + f.dir * (0.075 + f.len * 0.22);
      const rEnd = r0 + f.bend * 1.2;
      sparkPts.push(
        x0, y0, 0.165, Math.cos(midA) * rMid, Math.sin(midA) * rMid, 0.175,
        Math.cos(midA) * rMid, Math.sin(midA) * rMid, 0.175, Math.cos(endA) * rEnd, Math.sin(endA) * rEnd, 0.185,
      );
    }
    const sparkGeo = this.register(createLineSegmentsGeometry(sparkPts));
    this.pylon3SeveredMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        transparent: true,
        opacity: 0.88,
      }),
    );
    this.pylon3SeveredSparks = new THREE.LineSegments(sparkGeo, this.pylon3SeveredMat);
    this.ringGroup.add(this.pylon3SeveredSparks);

    // 6. Pylon 3 Fracturing Multi-Piece Assembly (6 dark metallic/stone wedge pieces for dramatic shatter intro & Time Echo!)
    // Matches the dark ring material instead of a flat lavender loading block!
    const pieceGeo = this.register(
      createRingArcSegmentGeometry(RING_INNER_R, RING_OUTER_R, -4.4 * DEG, 4.4 * DEG, 0.22, 6, 0.018, 0.015),
    );
    this.pylon3PiecesMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomMetal),
        emissive: new THREE.Color(PALETTE.title.ringAxiomEdge),
        emissiveIntensity: 0.12,
        roughness: 0.48,
        metalness: 0.65,
        transparent: true,
        opacity: 1,
      }),
    );
    this.pylon3PiecesMesh = new THREE.InstancedMesh(pieceGeo, this.pylon3PiecesMat, 6);
    for (let i = 0; i < 6; i += 1) {
      const a = (38.5 + i * 8.6) * DEG;
      const radialDir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      const tangDir = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
      const burstDir = radialDir
        .multiplyScalar(2.4 + (i % 3) * 0.85)
        .addScaledVector(tangDir, (i % 2 === 0 ? 1 : -1) * 0.65)
        .add(new THREE.Vector3(0, 0, 0.7 + (i % 2) * 0.6));
      this.pylon3PiecesData.push({
        baseAngle: a,
        burstDir,
        spinAxis: new THREE.Vector3(0.4 + i * 0.15, 0.7 - i * 0.1, 0.9),
        scale: new THREE.Vector3(1, 1, 1),
      });
    }
    this.ringGroup.add(this.pylon3PiecesMesh);

    // Internal creeping fracture veins drawn across Pylon 3 during intro right before shatter
    const veinPts: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const a = (42 + i * 9.5) * DEG;
      const rIn = RING_INNER_R + 0.02;
      const rOut = RING_OUTER_R - 0.02;
      const midA = a + (i % 2 === 0 ? 0.055 : -0.055);
      veinPts.push(
        Math.cos(a) * rIn, Math.sin(a) * rIn, 0.155,
        Math.cos(midA) * midR, Math.sin(midA) * midR, 0.16,
        Math.cos(midA) * midR, Math.sin(midA) * midR, 0.16,
        Math.cos(a + 0.02) * rOut, Math.sin(a + 0.02) * rOut, 0.155,
      );
    }
    const veinsGeo = this.register(createLineSegmentsGeometry(veinPts));
    this.pylon3CrackVeinsMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        transparent: true,
        opacity: 0,
      }),
    );
    this.pylon3CrackVeins = new THREE.LineSegments(veinsGeo, this.pylon3CrackVeinsMat);
    this.ringGroup.add(this.pylon3CrackVeins);

    // Intact Pylon 3 mesh ONLY shown when Arc 1 is completely finished (Stage 10 cleared & released)
    const p3IntactGeo = this.register(
      createRingArcSegmentGeometry(RING_INNER_R, RING_OUTER_R, p3Start, p3End, 0.22, 18, 0.025, 0),
    );
    this.pylon3IntactMesh = new THREE.Mesh(p3IntactGeo, this.axiomRingMat);
    this.pylon3IntactMesh.visible = false;
    this.ringGroup.add(this.pylon3IntactMesh);

    // 7. Diagonal Seam Fracture Ribbons (cleanly outside the center wordmark)
    const upperMain = createCrackRibbonGeometry(
      [
        [4.1, 3.3, 0.002],
        [3.18, 2.68, 0.016],
        [2.65, 2.24, 0.032],
        [2.12, 1.98, 0.036],
        [1.56, 1.56, 0.02],
        [1.18, 1.32, 0.002],
      ],
      0.21,
    );
    const upperBranch = createCrackRibbonGeometry(
      [
        [2.65, 2.24, 0.016],
        [2.52, 2.66, 0.01],
        [2.9, 3.12, 0.002],
      ],
      0.21,
    );
    const lowerMain = createCrackRibbonGeometry(
      [
        [-1.22, -1.16, 0.002],
        [-1.76, -1.68, 0.022],
        [-2.18, -1.94, 0.036],
        [-2.74, -2.44, 0.022],
        [-3.35, -2.82, 0.014],
        [-4.1, -3.22, 0.002],
      ],
      0.21,
    );
    const crackMerged = this.register(mergeStaticGeometries([upperMain, upperBranch, lowerMain]));
    upperMain.dispose();
    upperBranch.dispose();
    lowerMain.dispose();

    this.seamCrackMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.seamCrackMesh = new THREE.Mesh(crackMerged, this.seamCrackMat);
    this.ringGroup.add(this.seamCrackMesh);

    const upperCore = createCrackRibbonGeometry(
      [
        [3.85, 3.12, 0.002],
        [2.65, 2.24, 0.011],
        [2.12, 1.98, 0.013],
        [1.56, 1.56, 0.007],
        [1.24, 1.36, 0.002],
      ],
      0.225,
    );
    const lowerCore = createCrackRibbonGeometry(
      [
        [-1.3, -1.24, 0.002],
        [-1.76, -1.68, 0.008],
        [-2.18, -1.94, 0.013],
        [-2.74, -2.44, 0.008],
        [-3.85, -3.05, 0.002],
      ],
      0.225,
    );
    const crackCoreMerged = this.register(mergeStaticGeometries([upperCore, lowerCore]));
    upperCore.dispose();
    lowerCore.dispose();

    this.seamCoreMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.seamCoreMesh = new THREE.Mesh(crackCoreMerged, this.seamCoreMat);
    this.ringGroup.add(this.seamCoreMesh);

    this.scene.add(this.ringGroup);
  }

  private buildFloatingShards(): void {
    this.shardGroup.position.set(0, this.ringCenterY, 0);

    // 1. Hero Reflective Mirror Shard — MOVED CLEAR OUTSIDE the Pylon 3 gap!
    const mirrorOutline: ReadonlyArray<readonly [number, number]> = [
      [-0.46, -0.82],
      [0.34, -0.66],
      [0.54, 0.24],
      [0.08, 0.9],
      [-0.48, 0.36],
    ];
    const mirrorTexture = this.register(createIntactPylonReflectionTexture());
    const mirrorGeo = this.register(createShardGeometry(mirrorOutline, 0.14, 0.025));
    this.heroMirrorMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: SHARD_CRYSTAL_VERTEX_SHADER,
        fragmentShader: SHARD_CRYSTAL_FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uReflectMap: { value: mirrorTexture },
          uRimColor: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uBaseTint: { value: new THREE.Color(PALETTE.title.cityAxiomFill) },
          uTime: { value: 0 },
          uRevealBoost: { value: 0.12 },
        },
      }),
    );

    const heroMirrorMesh = new THREE.Mesh(mirrorGeo, this.heroMirrorMat);
    // Positioned clearly outside the empty Pylon 3 gap (gap is R=2.24..2.74, 34..86 deg)
    heroMirrorMesh.position.set(4.35, 2.08, 0.72);
    heroMirrorMesh.rotation.set(0.05, -0.24, -0.18);
    this.shardGroup.add(heroMirrorMesh);

    this.largeShards.push({
      object: heroMirrorMesh,
      ghostLines: null,
      ghostLinePosAttr: null,
      ghostOutline: mirrorOutline,
      side: 'axiom',
      basePos: heroMirrorMesh.position.clone(),
      baseRot: heroMirrorMesh.rotation.clone(),
      driftDir: new THREE.Vector3(0.32, 0.42, 0.1),
      cycleSec: 5.8,
      phaseOffset: 0.4,
      isNearForeground: false,
      isHeroMirror: true,
    });

    // 2. Six Dimensional Reflective Crystal Shards (varied depth -1.2 to +1.65, zero overlap with Pylon 3 gap!)
    const axiomReflTex = this.register(createAlternateCityReflectionTexture('axiom'));
    const riteReflTex = this.register(createAlternateCityReflectionTexture('rite'));

    const axiomShardMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: SHARD_CRYSTAL_VERTEX_SHADER,
        fragmentShader: SHARD_CRYSTAL_FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uReflectMap: { value: axiomReflTex },
          uRimColor: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uBaseTint: { value: new THREE.Color(PALETTE.title.cityAxiomFill) },
          uTime: { value: 0 },
          uRevealBoost: { value: 0.08 },
        },
      }),
    );
    const riteShardMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: SHARD_CRYSTAL_VERTEX_SHADER,
        fragmentShader: SHARD_CRYSTAL_FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uReflectMap: { value: riteReflTex },
          uRimColor: { value: new THREE.Color(PALETTE.title.ringRiteBronze) },
          uBaseTint: { value: new THREE.Color(PALETTE.title.cityRiteFill) },
          uTime: { value: 0 },
          uRevealBoost: { value: 0.08 },
        },
      }),
    );

    const largeShardSpecs: ReadonlyArray<{
      pos: [number, number, number];
      rot: [number, number, number];
      drift: [number, number, number];
      cycleSec: number;
      phaseOffset: number;
      side: 'axiom' | 'rite';
      isNearForeground: boolean;
      outline: ReadonlyArray<readonly [number, number]>;
      depth: number;
    }> = [
      // Left Axiom shards (varied depth: far -1.15, mid +0.42, near foreground +1.55)
      {
        pos: [-3.95, 1.95, 0.42],
        rot: [0.14, 0.34, 0.16],
        drift: [-0.46, 0.64, 0.12],
        cycleSec: 4.2,
        phaseOffset: 0.3,
        side: 'axiom',
        isNearForeground: false,
        outline: [
          [-0.2, -0.78],
          [0.24, -0.26],
          [0.3, 0.66],
          [-0.22, 0.42],
        ],
        depth: 0.16,
      },
      {
        pos: [-5.15, -0.45, 1.55],
        rot: [-0.1, 0.28, -0.24],
        drift: [0.58, 0.46, 0.14],
        cycleSec: 3.9,
        phaseOffset: 1.8,
        side: 'axiom',
        isNearForeground: true,
        outline: [
          [-0.64, -0.14],
          [0.44, -0.26],
          [0.32, 0.24],
          [-0.28, 0.26],
        ],
        depth: 0.14,
      },
      {
        pos: [-2.65, 2.75, -1.15],
        rot: [0.16, 0.22, 0.38],
        drift: [0.52, 0.38, 0.08],
        cycleSec: 4.7,
        phaseOffset: 2.9,
        side: 'axiom',
        isNearForeground: false,
        outline: [
          [-0.44, -0.1],
          [0.34, -0.18],
          [0.48, 0.12],
          [-0.14, 0.24],
        ],
        depth: 0.13,
      },
      // Right Rite shards (varied depth: far -1.05, mid +0.52, near foreground +1.62; ZERO overlap with Pylon 3 gap!)
      {
        pos: [4.15, -0.58, 0.52],
        rot: [0.18, -0.28, 0.34],
        drift: [0.48, -0.68, 0.1],
        cycleSec: 4.3,
        phaseOffset: 0.6,
        side: 'rite',
        isNearForeground: false,
        outline: [
          [-0.22, -0.68],
          [0.32, -0.18],
          [0.18, 0.6],
          [-0.28, 0.22],
        ],
        depth: 0.16,
      },
      {
        pos: [5.25, 0.55, 1.62],
        rot: [-0.14, -0.24, -0.4],
        drift: [-0.48, -0.58, 0.12],
        cycleSec: 4.0,
        phaseOffset: 2.1,
        side: 'rite',
        isNearForeground: true,
        outline: [
          [-0.3, -0.38],
          [0.54, -0.06],
          [0.12, 0.42],
          [-0.36, 0.12],
        ],
        depth: 0.15,
      },
      {
        pos: [3.25, -2.05, -1.05],
        rot: [-0.12, -0.22, -0.26],
        drift: [0.56, -0.44, 0.08],
        cycleSec: 4.6,
        phaseOffset: 3.4,
        side: 'rite',
        isNearForeground: false,
        outline: [
          [-0.52, -0.1],
          [0.38, -0.18],
          [0.52, 0.1],
          [-0.18, 0.22],
        ],
        depth: 0.13,
      },
    ];

    const axiomGhostMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomEdge),
        transparent: true,
        opacity: 0.78,
      }),
    );

    for (const spec of largeShardSpecs) {
      const geo = this.register(createShardGeometry(spec.outline, spec.depth, 0.02));
      const mesh = new THREE.Mesh(geo, spec.side === 'axiom' ? axiomShardMat : riteShardMat);
      mesh.position.set(...spec.pos);
      mesh.rotation.set(...spec.rot);
      this.shardGroup.add(mesh);

      let ghostLines: THREE.LineSegments | null = null;
      let ghostLinePosAttr: THREE.BufferAttribute | null = null;

      if (spec.side === 'axiom') {
        // Axiom "mendahului": crisp cyan wireframe outline at future destination + 2 projection tether lines!
        const edgeCount = spec.outline.length;
        const totalSegs = edgeCount + 2;
        const arr = new Float32Array(totalSegs * 2 * 3);
        const ghostGeo = this.register(new THREE.BufferGeometry());
        ghostLinePosAttr = new THREE.BufferAttribute(arr, 3);
        ghostGeo.setAttribute('position', ghostLinePosAttr);
        ghostLines = new THREE.LineSegments(ghostGeo, axiomGhostMat);
        ghostLines.frustumCulled = false;
        this.shardGroup.add(ghostLines);
      }

      this.largeShards.push({
        object: mesh,
        ghostLines,
        ghostLinePosAttr,
        ghostOutline: spec.outline,
        side: spec.side,
        basePos: new THREE.Vector3(...spec.pos),
        baseRot: new THREE.Euler(...spec.rot),
        driftDir: new THREE.Vector3(...spec.drift),
        cycleSec: spec.cycleSec,
        phaseOffset: spec.phaseOffset,
        isNearForeground: spec.isNearForeground,
      });
    }

    // Rite "mengulang" stepped afterimage trails (ALL 3 Rite shards * 2 echoes = 6 instances in 1 Draw Call!)
    const echoGeo = this.register(
      createPlanarShardFaceGeometry([
        [-0.3, -0.45],
        [0.34, -0.15],
        [0.2, 0.48],
        [-0.32, 0.16],
      ]),
    );
    this.riteEchoMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteCrack),
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.riteEchoMesh = new THREE.InstancedMesh(echoGeo, this.riteEchoMat, 6);
    this.shardGroup.add(this.riteEchoMesh);

    // 3. Seventh small shard hovering quietly below the ring (Arc 1 completed state only)
    const seventhGeo = this.register(
      createShardGeometry(
        [
          [0, -0.22],
          [0.14, 0],
          [0, 0.25],
          [-0.14, 0],
        ],
        0.09,
        0.014,
      ),
    );
    const seventhMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        emissive: new THREE.Color(PALETTE.title.seamFracture),
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    this.seventhShardMesh = new THREE.Mesh(seventhGeo, seventhMat);
    this.seventhShardMesh.position.set(0, -3.08, 0.42);
    this.shardGroup.add(this.seventhShardMesh);

    // 4. Small InstancedMesh debris splinters (varied depth & size, clear of center of Pylon 3 gap!)
    const instanceCount = this.quality === 'standard' ? 46 : 18;
    this.smallShardCount = instanceCount;

    const smallGeo = this.register(new THREE.OctahedronGeometry(0.072, 0));
    const smallMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        roughness: 0.35,
        metalness: 0.62,
      }),
    );
    const instanced = new THREE.InstancedMesh(smallGeo, smallMat, instanceCount);
    this.smallShardMesh = instanced;

    const axiomTint = new THREE.Color(PALETTE.title.ringAxiomEdge);
    const riteTint = new THREE.Color(PALETTE.title.ringRiteCrack);
    const seamTint = new THREE.Color(PALETTE.title.seamFracture);

    for (let i = 0; i < instanceCount; i += 1) {
      const seed = (i + 1) * 13.37;
      const inGapHalo = i < Math.floor(instanceCount * 0.38);
      // Keep splinters OUTSIDE the empty gap annulus (R >= RING_OUTER_R + 0.42) so the gap stays clean!
      const angle = inGapHalo
        ? (22 + ((i * 8.3) % 76)) * DEG
        : ((i * 360) / instanceCount + Math.sin(seed) * 11) * DEG;
      const radialSpread = inGapHalo
        ? RING_OUTER_R + 0.48 + ((Math.sin(seed * 2.1) * 0.5 + 0.5) * 1.8)
        : RING_OUTER_R + 0.25 + ((Math.cos(seed * 1.7) * 0.5 + 0.5) * 1.75);

      const x = Math.cos(angle) * radialSpread;
      const y = Math.sin(angle) * radialSpread;
      const z = -1.1 + ((Math.sin(seed * 3.3) * 0.5 + 0.5) * 2.4);

      const rot = new THREE.Euler(seed * 0.7, seed * 1.1, seed * 0.4);
      const scale = new THREE.Vector3(
        0.45 + Math.abs(Math.sin(seed * 4.1)) * 1.55,
        0.3 + Math.abs(Math.cos(seed * 2.9)) * 0.85,
        0.35 + Math.abs(Math.sin(seed * 5.2)) * 0.45,
      );

      this.smallShardsData.push({
        basePos: new THREE.Vector3(x, y, z),
        rot,
        scale,
        side: inGapHalo ? 'gap' : x < 0 ? 'axiom' : 'rite',
        phase: seed % (Math.PI * 2),
        speed: 0.9 + (i % 5) * 0.16,
      });

      this.dummyObj.position.set(x, y, z);
      this.dummyObj.rotation.copy(rot);
      this.dummyObj.scale.copy(scale);
      this.dummyObj.updateMatrix();
      instanced.setMatrixAt(i, this.dummyObj.matrix);

      if (inGapHalo) instanced.setColorAt(i, i % 2 === 0 ? seamTint : axiomTint);
      else if (x < 0) instanced.setColorAt(i, axiomTint);
      else instanced.setColorAt(i, riteTint);
    }
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    this.shardGroup.add(instanced);

    this.scene.add(this.shardGroup);
  }

  private buildForegroundParticles(): void {
    // Axiom data points (left), Rite ash & pale salt flakes (right), breach pull
    const count = this.quality === 'standard' ? 104 : 40;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const axiomDataCol = new THREE.Color(PALETTE.title.ringAxiomEdge);
    const riteAshCol = new THREE.Color(PALETTE.title.ringRiteCrack);
    const riteSaltCol = new THREE.Color(PALETTE.crossphase.white);
    const seamCol = new THREE.Color(PALETTE.title.seamFracture);

    for (let i = 0; i < count; i += 1) {
      const s = (i + 1) * 19.19;
      const h1 = Math.sin(s * 1.13) * 0.5 + 0.5;
      const h2 = Math.cos(s * 2.37) * 0.5 + 0.5;
      const h3 = Math.sin(s * 3.71) * 0.5 + 0.5;

      let x = (h1 - 0.5) * 18.0;
      let y = (h2 - 0.5) * 8.2 + 0.2;
      let z = -1.6 + h3 * 4.2;

      if (Math.hypot(x, y - RING_CENTER_Y) < 2.2) {
        x += x >= 0 ? 2.5 : -2.5;
      }

      let kind: FgParticleData['kind'] = x < 0 ? 'axiom_data' : i % 2 === 0 ? 'rite_ash' : 'rite_salt';
      let angle = 0;
      let radius = 3.0;
      let col = seamCol;

      if (i < Math.floor(count * 0.22)) {
        kind = 'breach';
        angle = (34 + h1 * 52) * DEG;
        radius = 2.6 + h2 * 2.4;
        x = Math.cos(angle) * radius;
        y = RING_CENTER_Y + Math.sin(angle) * radius;
        z = 0.25 + h3 * 1.1;
        col = seamCol;
      } else if (kind === 'axiom_data') {
        col = axiomDataCol;
      } else if (kind === 'rite_ash') {
        col = riteAshCol;
      } else {
        col = riteSaltCol;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;

      this.fgData.push({
        baseX: x,
        baseY: y,
        baseZ: z,
        kind,
        phase: s % (Math.PI * 2),
        speed: 0.16 + h3 * 0.2,
        angle,
        radius,
      });
    }

    const geo = this.register(new THREE.BufferGeometry());
    this.fgPosAttr = new THREE.BufferAttribute(positions, 3);
    geo.setAttribute('position', this.fgPosAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = this.register(
      new THREE.PointsMaterial({
        size: this.quality === 'standard' ? 0.08 : 0.095,
        vertexColors: true,
        transparent: true,
        opacity: 0.64,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(new THREE.Points(geo, mat));
  }

  public setPhase(nextPhase: TitleScenePhase): void {
    this.phase = nextPhase;
    this.phaseElapsedSec = 0;
    if (nextPhase === 'idle') {
      this.activeEvent = 'none';
      this.eventElapsedSec = 0;
      this.nextEventAtSec = this.elapsedSec + 6.5;
    }
    this.applyStateForCurrentPhase(0);
    this.renderOnce();
  }

  public setCampaignFocus(focused: boolean): void {
    this.campaignFocusTarget = focused ? 1 : 0;
  }

  public setAccessibility(reducedMotion: boolean, reduceFlash: boolean): void {
    this.reducedMotion = reducedMotion;
    this.reduceFlash = reduceFlash;
    if (this.reducedMotion) {
      this.pointerNdcX = 0;
      this.pointerNdcY = 0;
      this.pointerSmoothX = 0;
      this.pointerSmoothY = 0;
      this.activeEvent = 'none';
      this.resetParallaxGroups();
    }
  }

  public applyProgressState(nextProgress: TitleRingProgressState): void {
    this.progress = nextProgress;
    if (this.seventhShardMesh) {
      this.seventhShardMesh.visible = nextProgress.showSeventhShard;
    }
    this.syncPylon3State(1, 0, 0);
    this.renderOnce();
  }

  private resetParallaxGroups(): void {
    if (this.skyMesh) this.skyMesh.position.set(0, 0.25, -14);
    this.farCityGroup.position.set(0, 0, -5.4);
    this.nearCityGroup.position.set(0, 0, -5.0);
    this.canalGroup.position.set(0, 0, 0);
    this.ringGroup.position.set(0, this.ringCenterY, 0);
    this.shardGroup.position.set(0, this.ringCenterY, 0);
    this.fgRailingGroup.position.set(0, 0, 0);
    this.camera.position.copy(BASE_CAM_POS);
    this.camera.lookAt(BASE_CAM_LOOK);
  }

  /**
   * Controls Pylon 3 segment appearance across Waiting, Intro (crack -> flicker -> shatter!),
   * Idle (empty gap with glowing torn end-caps), Periodic Time Echo, and Arc 1 Complete.
   */
  private syncPylon3State(
    shatterProgress: number,
    crackVeinOpacity: number,
    timeEchoAlpha: number,
    flickerMult = 1,
  ): void {
    if (this.progress.arc1Completed) {
      if (this.pylon3IntactMesh) this.pylon3IntactMesh.visible = true;
      if (this.pylon3PiecesMesh) this.pylon3PiecesMesh.visible = false;
      if (this.pylon3CrackVeins) this.pylon3CrackVeins.visible = false;
      if (this.pylon3MissingLines) this.pylon3MissingLines.visible = false;
      if (this.pylon3GlowingCaps) this.pylon3GlowingCaps.visible = false;
      if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.visible = false;
      return;
    }

    if (this.pylon3IntactMesh) this.pylon3IntactMesh.visible = false;

    // 1. Periodic Time Echo (ghostly translucent segment fills gap briefly then breaks away)
    if (timeEchoAlpha > 0.01 && this.pylon3PiecesMesh && this.pylon3PiecesMat) {
      this.pylon3PiecesMesh.visible = true;
      this.pylon3PiecesMat.color.set(PALETTE.title.seamFracture);
      this.pylon3PiecesMat.emissive.set(PALETTE.title.seamFracture);
      this.pylon3PiecesMat.emissiveIntensity = 0.45;
      this.pylon3PiecesMat.opacity = timeEchoAlpha * 0.46;

      const disperse = Math.max(0, 1 - timeEchoAlpha) * 0.35;
      for (let i = 0; i < this.pylon3PiecesData.length; i += 1) {
        const p = this.pylon3PiecesData[i];
        this.dummyObj.position.set(
          p.burstDir.x * disperse * 0.25,
          p.burstDir.y * disperse * 0.25,
          p.burstDir.z * disperse * 0.2,
        );
        this.dummyObj.rotation.set(0, 0, p.baseAngle);
        this.dummyObj.scale.setScalar(1);
        this.dummyObj.updateMatrix();
        this.pylon3PiecesMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.pylon3PiecesMesh.instanceMatrix.needsUpdate = true;
      if (this.pylon3MissingLines) this.pylon3MissingLines.visible = true;
      if (this.pylon3GlowingCaps) this.pylon3GlowingCaps.visible = true;
      if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.visible = true;
      if (this.pylon3CrackVeins) this.pylon3CrackVeins.visible = false;
      return;
    }

    // 2. Normal Idle (fully shattered -> empty gap + glowing broken end-caps)
    if (shatterProgress >= 1) {
      if (this.pylon3PiecesMesh) this.pylon3PiecesMesh.visible = false;
      if (this.pylon3CrackVeins) this.pylon3CrackVeins.visible = false;
      if (this.pylon3MissingLines) this.pylon3MissingLines.visible = true;
      if (this.pylon3GlowingCaps) this.pylon3GlowingCaps.visible = true;
      if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.visible = true;
      return;
    }

    // 3. Waiting / Intro: 6 dark metal-stone pieces crack, flicker briefly, then explode outward!
    const exploded = shatterProgress > 0;
    if (this.pylon3PiecesMesh && this.pylon3PiecesMat) {
      this.pylon3PiecesMesh.visible = true;
      this.pylon3PiecesMat.color.set(PALETTE.title.ringAxiomMetal);
      this.pylon3PiecesMat.emissive.set(PALETTE.title.ringAxiomEdge);
      this.pylon3PiecesMat.emissiveIntensity = 0.14 + crackVeinOpacity * 0.45 * flickerMult;
      this.pylon3PiecesMat.opacity = exploded ? Math.max(0, 1 - shatterProgress * 1.15) : 1;

      const burst = easeOutCubic(shatterProgress);
      const jitterMag = crackVeinOpacity > 0.4 && !exploded && !this.reducedMotion ? 0.035 : 0;

      for (let i = 0; i < this.pylon3PiecesData.length; i += 1) {
        const p = this.pylon3PiecesData[i];
        const jx = jitterMag * Math.sin(this.elapsedSec * 90 + i * 2.1);
        const jy = jitterMag * Math.cos(this.elapsedSec * 84 + i * 1.7);
        this.dummyObj.position.set(
          p.burstDir.x * burst + jx,
          p.burstDir.y * burst + jy,
          p.burstDir.z * burst,
        );
        this.dummyObj.rotation.set(
          p.spinAxis.x * burst * 2.2,
          p.spinAxis.y * burst * 2.4,
          p.baseAngle + p.spinAxis.z * burst * 1.6,
        );
        this.dummyObj.scale.setScalar(Math.max(0.15, 1 - burst * 0.72));
        this.dummyObj.updateMatrix();
        this.pylon3PiecesMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.pylon3PiecesMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.pylon3CrackVeins && this.pylon3CrackVeinsMat) {
      this.pylon3CrackVeins.visible = crackVeinOpacity > 0.01 && !exploded;
      this.pylon3CrackVeinsMat.opacity = crackVeinOpacity * flickerMult;
    }

    if (this.pylon3MissingLines) this.pylon3MissingLines.visible = exploded;
    if (this.pylon3GlowingCaps) this.pylon3GlowingCaps.visible = exploded;
    if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.visible = exploded;
  }

  private updatePeriodicEvents(dt: number): {
    pulseDim: number;
    waveAngle: number;
    waveStrength: number;
    timeEchoAlpha: number;
    heroMirrorBoost: number;
    transitSpeedMultTram: number;
    transitSpeedMultFerry: number;
  } {
    let pulseDim = 0;
    let waveAngle = 0;
    let waveStrength = 0;
    let timeEchoAlpha = 0;
    let heroMirrorBoost = 0.12;
    let transitSpeedMultTram = 1;
    let transitSpeedMultFerry = 1;

    if (this.reducedMotion || this.phase !== 'idle') {
      return {
        pulseDim,
        waveAngle,
        waveStrength,
        timeEchoAlpha,
        heroMirrorBoost,
        transitSpeedMultTram,
        transitSpeedMultFerry,
      };
    }

    if (this.activeEvent === 'none' && this.elapsedSec >= this.nextEventAtSec) {
      const order: PeriodicEventKind[] = [
        'pylon_pulse',
        'time_echo',
        'transit_rewind',
        'intact_pylon',
      ];
      let picked = order[this.nextEventIndex % order.length];
      this.nextEventIndex += 1;
      if (picked === 'time_echo' && this.progress.arc1Completed) {
        picked = 'pylon_pulse';
      }
      this.activeEvent = picked;
      this.eventElapsedSec = 0;
      if (picked === 'pylon_pulse') {
        this.eventDurationSec = 3.2;
        this.onTimeStutter?.();
      } else if (picked === 'time_echo') {
        this.eventDurationSec = 2.8;
        this.onTimeStutter?.();
      } else if (picked === 'transit_rewind') {
        this.eventDurationSec = 3.6;
        this.transitRewindTarget = this.transitRewindTarget === 'tram' ? 'ferry' : 'tram';
      } else {
        this.eventDurationSec = 3.8;
      }
    }

    if (this.activeEvent !== 'none') {
      this.eventElapsedSec += dt;
      const u = THREE.MathUtils.clamp(this.eventElapsedSec / Math.max(0.1, this.eventDurationSec), 0, 1);

      if (this.activeEvent === 'pylon_pulse') {
        // Thin energy wave sweeps 360 around ring while city lights momentarily dim
        waveAngle = u;
        waveStrength = Math.sin(u * Math.PI) * (this.reduceFlash ? 0.55 : 0.95);
        pulseDim = Math.sin(u * Math.PI) * 0.78;
      } else if (this.activeEvent === 'time_echo') {
        // Gap fills with ghostly translucent segment briefly then shatters away
        if (u < 0.25) timeEchoAlpha = easeOutCubic(u / 0.25);
        else if (u < 0.72) timeEchoAlpha = 0.85 + Math.sin(u * 48) * 0.12;
        else timeEchoAlpha = Math.max(0, 1 - (u - 0.72) / 0.28);
      } else if (this.activeEvent === 'transit_rewind') {
        // Tram or ferry halts -> briefly rewinds -> resumes forward
        let mult = 1;
        if (u < 0.22) mult = 1 - u / 0.22; // decelerate to stop
        else if (u < 0.54) mult = -1.35; // clearly rewind backwards!
        else if (u < 0.66) mult = 0; // brief freeze
        else mult = (u - 0.66) / 0.34; // resume forward
        if (this.transitRewindTarget === 'tram') transitSpeedMultTram = mult;
        else transitSpeedMultFerry = mult;
      } else if (this.activeEvent === 'intact_pylon') {
        // Reflective mirror shard brightens cleanly to reveal the intact Pylon 3
        heroMirrorBoost = 0.12 + Math.sin(u * Math.PI) * 0.88;
      }

      if (this.eventElapsedSec >= this.eventDurationSec) {
        this.activeEvent = 'none';
        // Schedule next event strictly 12-18s later (never overlapping)
        const interval = 12.2 + ((this.nextEventIndex * 2.3) % 5.6);
        this.nextEventAtSec = this.elapsedSec + interval;
      }
    }

    return {
      pulseDim,
      waveAngle,
      waveStrength,
      timeEchoAlpha,
      heroMirrorBoost,
      transitSpeedMultTram,
      transitSpeedMultFerry,
    };
  }

  private applyStateForCurrentPhase(dt: number): void {
    const t = this.reducedMotion ? 0 : this.elapsedSec;
    const phaseT = this.phaseElapsedSec;

    // Smooth campaign focus glow & portal speed boost
    const focusLerp = 1 - Math.exp(-5.0 * Math.min(dt, 0.05));
    this.campaignFocusSmooth = THREE.MathUtils.lerp(
      this.campaignFocusSmooth,
      this.phase === 'idle' ? this.campaignFocusTarget : 0,
      focusLerp,
    );

    const ev = this.updatePeriodicEvents(dt);

    // Update shared shader time uniforms
    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value = t;
      this.skyMat.uniforms.uPulseDim.value = ev.pulseDim;
    }
    if (this.coreMat) {
      this.coreMat.uniforms.uTime.value = t;
      this.coreMat.uniforms.uFocusBoost.value = this.campaignFocusSmooth;
      this.coreMat.uniforms.uParallax.value.set(this.pointerSmoothX, this.pointerSmoothY);
    }
    if (this.axiomRingMat) {
      this.axiomRingMat.uniforms.uTime.value = t;
      this.axiomRingMat.uniforms.uFocusBoost.value = this.campaignFocusSmooth;
      this.axiomRingMat.uniforms.uWaveAngle.value = ev.waveAngle;
      this.axiomRingMat.uniforms.uWaveStrength.value = ev.waveStrength;
    }
    if (this.riteRingMat) {
      this.riteRingMat.uniforms.uTime.value = t;
      this.riteRingMat.uniforms.uFocusBoost.value = this.campaignFocusSmooth;
      this.riteRingMat.uniforms.uWaveAngle.value = ev.waveAngle;
      this.riteRingMat.uniforms.uWaveStrength.value = ev.waveStrength;
    }
    if (this.axiomWinMat) {
      this.axiomWinMat.uniforms.uTime.value = t;
      this.axiomWinMat.uniforms.uDim.value = ev.pulseDim;
    }
    if (this.riteWinMat) {
      this.riteWinMat.uniforms.uTime.value = t;
      this.riteWinMat.uniforms.uDim.value = ev.pulseDim;
    }
    if (this.searchlightMat) {
      this.searchlightMat.uniforms.uTime.value = t;
    }
    if (this.canalWaterMat) {
      this.canalWaterMat.uniforms.uTime.value = t;
      this.canalWaterMat.uniforms.uDim.value = ev.pulseDim;
    }
    if (this.heroMirrorMat) {
      this.heroMirrorMat.uniforms.uTime.value = t;
      this.heroMirrorMat.uniforms.uRevealBoost.value = ev.heroMirrorBoost;
    }

    // Living city & canal micro-motion (runs gently during idle/intro, frozen on reducedMotion)
    this.updateLivingCityMotion(dt, ev.transitSpeedMultTram, ev.transitSpeedMultFerry);

    // 1. WAITING STATE (silent dark intact ring, cities recessed)
    if (this.phase === 'waiting') {
      const pulse = this.reducedMotion ? 0.55 : 0.48 + Math.sin(this.elapsedSec * 1.5) * 0.14;
      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 0.44;
        this.skyMat.uniforms.uFlashAmount.value = 0;
      }
      if (this.coreMat) this.coreMat.uniforms.uPulse.value = pulse;
      if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 0.35;
      this.axiomCityGroup.position.set(-2.2, -0.45, 0);
      this.riteCityGroup.position.set(2.2, -0.45, 0);
      this.syncPylon3State(0, 0, 0);
      if (this.seamCrackMesh) this.seamCrackMesh.visible = false;
      if (this.seamCoreMesh) this.seamCoreMesh.visible = false;
      this.updateShardsAmbient(0.25, 0, 0);
      this.updatePortalDust(dt);
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
      return;
    }

    // 2. DRAMATIC INTRO SEQUENCE (<= 3.8s): cities enter -> Pylon 3 cracks -> flickers -> shatters outward!
    if (this.phase === 'intro') {
      const cityT = easeOutCubic((phaseT - 0.12) / 1.0);
      this.axiomCityGroup.position.set(-2.2 * (1 - cityT), -0.45 * (1 - cityT), 0);
      this.riteCityGroup.position.set(2.2 * (1 - cityT), -0.45 * (1 - cityT), 0);
      if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 0.35 + cityT * 0.65;

      // 0.70s - 1.18s: glowing crack veins creep across dark Pylon 3
      // 1.18s - 1.56s: sharp 3-pulse flicker on the cracks (softened if reduceFlash)
      // 1.56s - 2.30s: 6 sub-pieces explode & tumble outward, exposing glowing empty gap!
      const veinGrow = THREE.MathUtils.clamp((phaseT - 0.7) / 0.48, 0, 1);
      let flickerMult = 1;
      if (phaseT >= 1.18 && phaseT < 1.56) {
        const fWave = Math.sin((phaseT - 1.18) * 52);
        flickerMult = this.reduceFlash ? 0.65 + fWave * 0.2 : fWave > 0 ? 1.35 : 0.25;
      }
      const shatterT = THREE.MathUtils.clamp((phaseT - 1.56) / 0.74, 0, 1);
      this.syncPylon3State(shatterT, veinGrow, 0, flickerMult);

      // 2.08s - 2.52s: diagonal Seam fracture lashes out
      const crackT = easeOutCubic((phaseT - 2.08) / 0.44);
      const showCrack = phaseT >= 2.08;
      if (this.seamCrackMesh) this.seamCrackMesh.visible = showCrack;
      if (this.seamCoreMesh) this.seamCoreMesh.visible = showCrack;
      if (this.seamCrackMat) this.seamCrackMat.opacity = 0.85 * crackT;
      if (this.seamCoreMat) this.seamCoreMat.opacity = 0.92 * crackT;

      // Brief restrained flash at shatter moment (strictly 0 if reduceFlash or reducedMotion)
      let flash = 0;
      if (!this.reduceFlash && !this.reducedMotion && phaseT >= 1.56 && phaseT <= 1.84) {
        flash = Math.sin(((phaseT - 1.56) / 0.28) * Math.PI) * 0.24;
      }

      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 0.44 + easeOutCubic(phaseT / 1.3) * 0.56;
        this.skyMat.uniforms.uFlashAmount.value = flash;
      }
      if (this.coreMat) {
        this.coreMat.uniforms.uPulse.value = 0.55 + easeOutCubic(phaseT / 2.0) * 0.45;
      }

      this.updateShardsIntro(shatterT);
      this.updatePortalDust(dt);
      this.updateForegroundParticles(dt);
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
      return;
    }

    // 3. SEAMLESS FLY-THROUGH TRANSITION (~0.68s straight into Map with zero black dead pause)
    if (this.phase === 'transitioning') {
      const tr = easeInOutQuad(phaseT / 0.68);
      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 1;
        this.skyMat.uniforms.uFlashAmount.value =
          !this.reduceFlash && !this.reducedMotion ? Math.pow(tr, 2.5) * 0.28 : 0;
      }
      if (this.coreMat) this.coreMat.uniforms.uPulse.value = 1 + tr * 0.5;
      this.axiomCityGroup.position.set(0, 0, 0);
      this.riteCityGroup.position.set(0, 0, 0);

      if (!this.reducedMotion) {
        this.updateShardsAmbient(1, tr, 0);
        const gapTargetX = this.progress.arc1Completed ? 0 : 1.48;
        const gapTargetY = this.progress.arc1Completed ? RING_CENTER_Y : RING_CENTER_Y + 1.85;
        this.camera.position.set(
          THREE.MathUtils.lerp(this.pointerSmoothX * 0.4, gapTargetX * 0.92, tr),
          THREE.MathUtils.lerp(BASE_CAM_POS.y + this.pointerSmoothY * 0.3, gapTargetY * 0.85, tr),
          THREE.MathUtils.lerp(BASE_CAM_POS.z, 1.4, tr),
        );
        this.camera.lookAt(
          THREE.MathUtils.lerp(0, gapTargetX, tr),
          THREE.MathUtils.lerp(BASE_CAM_LOOK.y, gapTargetY, tr),
          THREE.MathUtils.lerp(0, -3.5, tr),
        );
      }
      this.updatePortalDust(dt);
      this.updateForegroundParticles(dt);
      return;
    }

    // 4. IDLE STATE (living cities, canal, readable Axiom-lead / Rite-rewind shards, periodic events, layered parallax)
    this.axiomCityGroup.position.set(0, 0, 0);
    this.riteCityGroup.position.set(0, 0, 0);
    if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 1;
    if (this.skyMat) {
      this.skyMat.uniforms.uDimFactor.value = 1;
      this.skyMat.uniforms.uFlashAmount.value = 0;
    }
    if (this.coreMat) {
      const breathe = this.reducedMotion ? 1.0 : 0.94 + Math.sin(this.elapsedSec * 1.05) * 0.12;
      this.coreMat.uniforms.uPulse.value = breathe;
    }
    if (this.seamCrackMesh) this.seamCrackMesh.visible = true;
    if (this.seamCoreMesh) this.seamCoreMesh.visible = true;
    if (this.seamCrackMat) this.seamCrackMat.opacity = 0.85;
    if (this.seamCoreMat) this.seamCoreMat.opacity = 0.92;

    // Gentle glowing pulse on the torn Pylon 3 end-caps so the empty gap stays unmistakable
    if (this.pylon3GlowingCapsMat) {
      const capGlow = this.reducedMotion ? 0.88 : 0.72 + Math.sin(this.elapsedSec * 2.4) * 0.22 + this.campaignFocusSmooth * 0.14;
      this.pylon3GlowingCapsMat.opacity = Math.min(1, capGlow);
    }
    if (this.pylon3MissingMat) {
      this.pylon3MissingMat.opacity = this.reducedMotion ? 0.42 : 0.36 + Math.sin(this.elapsedSec * 1.4) * 0.12;
    }

    this.syncPylon3State(1, 0, ev.timeEchoAlpha);

    // Occasional distant bell audio cue synchronized with bell swing
    if (!this.reducedMotion && this.elapsedSec >= this.nextBellAtSec) {
      this.nextBellAtSec = this.elapsedSec + 14.5 + ((this.elapsedSec * 1.9) % 7.5);
      this.onDistantBell?.();
    }

    this.updateLayeredParallax(dt);
    this.updateShardsAmbient(1, 0, ev.heroMirrorBoost);
    this.updatePortalDust(dt);
    this.updateForegroundParticles(dt);
  }

  private updateLivingCityMotion(
    dt: number,
    tramSpeedMult: number,
    ferrySpeedMult: number,
  ): void {
    const t = this.reducedMotion ? 0 : this.elapsedSec;

    // 1. Axiom Light-Tram gliding along left waterfront viaduct
    if (this.axiomTramMesh) {
      if (!this.reducedMotion && this.phase !== 'waiting') {
        this.tramProgress = (this.tramProgress + dt * 0.085 * tramSpeedMult + 1) % 1;
      }
      const tramX = THREE.MathUtils.lerp(-12.6, -1.6, this.tramProgress);
      this.axiomTramMesh.position.set(tramX, this.axiomViaductY, 0.62);
    }

    // 2. Three tiny Axiom patrol drones cruising smoothly
    if (this.axiomDronesMesh) {
      for (let i = 0; i < 3; i += 1) {
        const speed = 0.42 + i * 0.15;
        const phase = i * 2.1;
        const x = -9.6 + i * 2.8 + Math.sin(t * speed + phase) * 1.35;
        const y = -0.55 + i * 0.62 + Math.cos(t * speed * 1.3 + phase) * 0.24;
        const z = -0.4 + i * 0.45;
        this.dummyObj.position.set(x, y, z);
        this.dummyObj.rotation.set(0, t * 1.2 + i, 0);
        this.dummyObj.scale.set(1.25, 0.65, 1.25);
        this.dummyObj.updateMatrix();
        this.axiomDronesMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.axiomDronesMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Rite Swinging Bronze Bell inside belfry arch
    if (this.riteBellPivot) {
      const swing = this.reducedMotion ? 0.06 : Math.sin(t * 1.45) * 0.28;
      this.riteBellPivot.rotation.z = swing;
    }

    // 4. Rite Rising Lanterns + Chimney Smoke Wisps
    if (this.riteSkyPosAttr) {
      const arr = this.riteSkyPosAttr.array as Float32Array;
      for (let i = 0; i < this.riteSkyData.length; i += 1) {
        const d = this.riteSkyData[i];
        const cycle = this.reducedMotion ? d.phase / (Math.PI * 2) : (t * d.speed + d.phase * 0.16) % 1;
        if (d.kind === 'lantern') {
          arr[i * 3] = d.baseX + Math.sin(t * 0.65 + d.phase) * 0.22;
          arr[i * 3 + 1] = d.baseY + cycle * 2.9;
          arr[i * 3 + 2] = d.baseZ;
        } else {
          // Chimney smoke curling gently upward & left
          arr[i * 3] = d.baseX - cycle * 0.65 + Math.sin(t * 1.1 + d.phase) * 0.14;
          arr[i * 3 + 1] = d.baseY + cycle * 1.65;
          arr[i * 3 + 2] = d.baseZ;
        }
      }
      this.riteSkyPosAttr.needsUpdate = true;
    }

    // 5. Lower-Screen Cinder Canal Ferry gliding smoothly with water reflection synced
    if (this.canalFerryMesh) {
      if (!this.reducedMotion && this.phase !== 'waiting') {
        this.ferryProgress = (this.ferryProgress + dt * 0.042 * ferrySpeedMult + 1) % 1;
      }
      const ferryX = THREE.MathUtils.lerp(-8.8, 8.8, this.ferryProgress);
      const bobY = this.reducedMotion ? 0 : Math.sin(t * 2.1) * 0.025;
      this.canalFerryMesh.position.set(ferryX, -3.22 + bobY, -3.1);
      if (this.canalWaterMat) {
        this.canalWaterMat.uniforms.uFerryUvX.value = THREE.MathUtils.clamp((ferryX + 16) / 32, 0, 1);
      }
    }
  }

  private updateShardsIntro(shatterT: number): void {
    const burst = easeOutCubic(shatterT);
    for (const s of this.largeShards) {
      const originX = s.side === 'axiom' ? -1.8 : 2.1;
      const originY = 1.6;
      s.object.position.set(
        THREE.MathUtils.lerp(originX, s.basePos.x, 0.45 + burst * 0.55),
        THREE.MathUtils.lerp(originY, s.basePos.y, 0.45 + burst * 0.55),
        s.basePos.z,
      );
      s.object.scale.setScalar(0.65 + burst * 0.35);
      if (s.ghostLines) s.ghostLines.visible = false;
    }
    if (this.riteEchoMesh) this.riteEchoMesh.visible = false;
  }

  /**
   * Unmistakable Temporal Motion (< 5 seconds to read the difference):
   * - AXIOM (left): crisp wireframe ghost silhouette leaps +0.85s AHEAD to destination with
   *   connecting projection tethers, then the solid crystal shard glides smoothly to meet it.
   * - RITE (right): solid shard drifts forward for 72% of its cycle, then snaps/rewinds rapidly
   *   back to origin leaving 2 stepped warm-crimson afterimage echoes trailing behind!
   * - Nearest foreground shards subtly shift away from pointer cursor!
   */
  private updateShardsAmbient(
    motionWeight: number,
    pullInward: number,
    heroMirrorBoost: number,
  ): void {
    const t = this.reducedMotion ? 0 : this.elapsedSec;
    let riteEchoIdx = 0;

    if (this.riteEchoMesh) {
      this.riteEchoMesh.visible = !this.reducedMotion && pullInward < 0.05 && motionWeight > 0.5;
    }

    for (const s of this.largeShards) {
      s.object.scale.setScalar(1);

      if (this.reducedMotion) {
        s.object.position.copy(s.basePos);
        s.object.rotation.copy(s.baseRot);
        if (s.ghostLines) s.ghostLines.visible = false;
        continue;
      }

      // Subtle pointer repulsion for nearest foreground shards
      let repelX = 0;
      let repelY = 0;
      if (s.isNearForeground && !this.isTouchDevice && pullInward < 0.05) {
        const ptrWorldX = this.pointerSmoothX * 5.8;
        const ptrWorldY = this.pointerSmoothY * 3.2;
        const dx = s.basePos.x - ptrWorldX;
        const dy = s.basePos.y - ptrWorldY;
        const dist = Math.hypot(dx, dy);
        if (dist < 4.5 && dist > 0.01) {
          const push = (1 - dist / 4.5) * 0.42;
          repelX = (dx / dist) * push;
          repelY = (dy / dist) * push;
        }
      }

      if (s.side === 'axiom') {
        const omega = (Math.PI * 2) / s.cycleSec;
        const curPhase = Math.sin(t * omega + s.phaseOffset);
        const leadPhase = Math.sin((t + 0.85) * omega + s.phaseOffset);

        const cx = s.basePos.x + s.driftDir.x * curPhase * motionWeight + repelX;
        const cy = s.basePos.y + s.driftDir.y * curPhase * motionWeight + repelY;
        const cz = s.basePos.z + s.driftDir.z * curPhase * motionWeight;

        s.object.position.set(cx, cy, cz);
        if (s.isHeroMirror) {
          // Turn slightly toward viewer during Event #4 so the intact Pylon reflection gleams clearly
          s.object.rotation.set(
            s.baseRot.x + curPhase * 0.05,
            THREE.MathUtils.lerp(s.baseRot.y + curPhase * 0.08, -0.05, Math.max(0, heroMirrorBoost - 0.12)),
            s.baseRot.z + curPhase * 0.04,
          );
        } else {
          s.object.rotation.set(
            s.baseRot.x + curPhase * 0.08,
            s.baseRot.y + curPhase * 0.11,
            s.baseRot.z + curPhase * 0.06,
          );
        }

        if (s.ghostLines && s.ghostLinePosAttr) {
          s.ghostLines.visible = pullInward < 0.05 && motionWeight > 0.4;
          const gx = s.basePos.x + s.driftDir.x * leadPhase * motionWeight + repelX;
          const gy = s.basePos.y + s.driftDir.y * leadPhase * motionWeight + repelY;
          const gz = s.basePos.z + s.driftDir.z * leadPhase * motionWeight + 0.06;

          // Update wireframe ghost outline in world-local shardGroup space + 2 projection tether lines!
          const arr = s.ghostLinePosAttr.array as Float32Array;
          const cosZ = Math.cos(s.object.rotation.z);
          const sinZ = Math.sin(s.object.rotation.z);
          const n = s.ghostOutline.length;
          let ptr = 0;

          for (let i = 0; i < n; i += 1) {
            const [ax, ay] = s.ghostOutline[i];
            const [bx, by] = s.ghostOutline[(i + 1) % n];
            const rax = ax * cosZ - ay * sinZ;
            const ray = ax * sinZ + ay * cosZ;
            const rbx = bx * cosZ - by * sinZ;
            const rby = bx * sinZ + by * cosZ;
            arr[ptr++] = gx + rax;
            arr[ptr++] = gy + ray;
            arr[ptr++] = gz;
            arr[ptr++] = gx + rbx;
            arr[ptr++] = gy + rby;
            arr[ptr++] = gz;
          }

          // 2 thin vector tether lines connecting current shard corners to future ghost destination
          for (const cornerIdx of [0, Math.floor(n / 2)]) {
            const [vx, vy] = s.ghostOutline[cornerIdx];
            const rvx = vx * cosZ - vy * sinZ;
            const rvy = vx * sinZ + vy * cosZ;
            arr[ptr++] = cx + rvx;
            arr[ptr++] = cy + rvy;
            arr[ptr++] = cz + 0.02;
            arr[ptr++] = gx + rvx;
            arr[ptr++] = gy + rvy;
            arr[ptr++] = gz;
          }
          s.ghostLinePosAttr.needsUpdate = true;
        }
      } else {
        // RITE "mengulang": 0..0.72 steady forward drift -> 0.72..1.0 rapid rewind snap with 2 echo trails!
        const sampleRiteCurve = (timeSec: number) => {
          const u = (((timeSec + s.phaseOffset) % s.cycleSec) + s.cycleSec) % s.cycleSec / s.cycleSec;
          return {
            u,
            val: u < 0.72 ? easeInOutQuad(u / 0.72) : easeInOutQuad(1 - (u - 0.72) / 0.28),
          };
        };

        const cur = sampleRiteCurve(t);
        const cx = s.basePos.x + s.driftDir.x * cur.val * motionWeight + repelX;
        const cy = s.basePos.y + s.driftDir.y * cur.val * motionWeight + repelY;
        const cz = s.basePos.z + s.driftDir.z * cur.val * motionWeight;

        s.object.position.set(cx, cy, cz);
        s.object.rotation.set(
          s.baseRot.x + cur.val * 0.09,
          s.baseRot.y - cur.val * 0.12,
          s.baseRot.z - cur.val * 0.08,
        );

        // Update 2 stepped rewind afterimage trails in shared Rite Echo InstancedMesh
        if (this.riteEchoMesh && riteEchoIdx + 1 < 6) {
          for (let step = 1; step <= 2; step += 1) {
            const lag = step * 0.32;
            const echo = sampleRiteCurve(t - lag);
            this.dummyObj.position.set(
              s.basePos.x + s.driftDir.x * echo.val * motionWeight + repelX,
              s.basePos.y + s.driftDir.y * echo.val * motionWeight + repelY,
              s.basePos.z + s.driftDir.z * echo.val * motionWeight - 0.08 * step,
            );
            this.dummyObj.rotation.set(
              s.baseRot.x + echo.val * 0.09,
              s.baseRot.y - echo.val * 0.12,
              s.baseRot.z - echo.val * 0.08,
            );
            const scaleBoost = cur.u >= 0.72 ? 1.06 - step * 0.08 : 0.88 - step * 0.1;
            this.dummyObj.scale.setScalar(scaleBoost);
            this.dummyObj.updateMatrix();
            this.riteEchoMesh.setMatrixAt(riteEchoIdx, this.dummyObj.matrix);
            riteEchoIdx += 1;
          }
        }
      }

      // Transition pull inward toward the Pylon 3 breach
      if (pullInward > 0) {
        s.object.position.lerp(new THREE.Vector3(1.48, 1.85, 0.2), pullInward * 0.68);
      }
    }

    if (this.riteEchoMesh && this.riteEchoMesh.visible) {
      this.riteEchoMesh.instanceMatrix.needsUpdate = true;
    }

    // 7th completion shard gentle hover
    if (this.seventhShardMesh && this.seventhShardMesh.visible && !this.reducedMotion) {
      this.seventhShardMesh.position.y = -3.08 + Math.sin(t * 1.15) * 0.07;
      this.seventhShardMesh.rotation.y = Math.sin(t * 0.75) * 0.38;
    }

    // Small instanced debris splinters
    if (this.smallShardMesh && (!this.reducedMotion || pullInward > 0)) {
      const pullCenter = new THREE.Vector3(1.48, 1.85, 0.15);
      for (let i = 0; i < this.smallShardsData.length; i += 1) {
        const d = this.smallShardsData[i];
        const wave = Math.sin(t * d.speed + d.phase);
        const bobX = d.side === 'axiom' ? wave * 0.14 : Math.cos(t * d.speed + d.phase) * 0.12;
        const bobY = d.side === 'rite' ? -Math.abs(wave) * 0.16 : wave * 0.13;

        this.dummyObj.position.set(d.basePos.x + bobX, d.basePos.y + bobY, d.basePos.z);
        if (pullInward > 0) {
          this.dummyObj.position.lerp(pullCenter, pullInward * 0.74);
        }
        this.dummyObj.rotation.set(d.rot.x + wave * 0.24, d.rot.y + wave * 0.28, d.rot.z);
        this.dummyObj.scale.copy(d.scale);
        this.dummyObj.updateMatrix();
        this.smallShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.smallShardMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updatePortalDust(dt: number): void {
    if (!this.portalDustPosAttr || this.reducedMotion) return;
    const speedMult = 1 + this.campaignFocusSmooth * 1.65;
    const arr = this.portalDustPosAttr.array as Float32Array;

    for (let i = 0; i < this.portalDustData.length; i += 1) {
      const d = this.portalDustData[i];
      d.phase = (d.phase + dt * d.speed * speedMult) % 1;
      // Pull gently inward from outer portal edge (r=2.15) toward inner dark rim (r=1.02)
      const r = THREE.MathUtils.lerp(2.18, 1.02, d.phase);
      const ang = d.angle + d.phase * 0.45;
      arr[i * 3] = Math.cos(ang) * r;
      arr[i * 3 + 1] = Math.sin(ang) * r;
      arr[i * 3 + 2] = d.depthZ;
    }
    this.portalDustPosAttr.needsUpdate = true;
  }

  private updateForegroundParticles(_dt: number): void {
    if (!this.fgPosAttr || this.reducedMotion) return;
    const t = this.elapsedSec;
    const arr = this.fgPosAttr.array as Float32Array;

    for (let i = 0; i < this.fgData.length; i += 1) {
      const m = this.fgData[i];
      if (m.kind === 'breach') {
        const cycle = (t * m.speed + m.phase * 0.25) % 1;
        const r = THREE.MathUtils.lerp(m.radius + 1.0, 2.0, cycle);
        arr[i * 3] = Math.cos(m.angle) * r;
        arr[i * 3 + 1] = RING_CENTER_Y + Math.sin(m.angle) * r;
        arr[i * 3 + 2] = m.baseZ;
      } else if (m.kind === 'rite_ash' || m.kind === 'rite_salt') {
        // Right side: ash & salt drift down then rewind gently upward
        const cycle = (t * m.speed + m.phase * 0.2) % 1;
        const yOff = cycle < 0.72 ? -cycle * 1.1 : -((1 - cycle) / 0.28) * 0.79;
        arr[i * 3] = m.baseX + Math.sin(t * 0.55 + m.phase) * 0.18;
        arr[i * 3 + 1] = m.baseY + yOff;
        arr[i * 3 + 2] = m.baseZ;
      } else {
        // Left side: crisp Axiom data motes stepping rhythmically upward-right
        const stepWave = Math.sin(t * m.speed * 2.6 + m.phase);
        arr[i * 3] = m.baseX + stepWave * 0.22;
        arr[i * 3 + 1] = m.baseY + Math.cos(t * m.speed * 2.0 + m.phase) * 0.18;
        arr[i * 3 + 2] = m.baseZ;
      }
    }
    this.fgPosAttr.needsUpdate = true;
  }

  /**
   * Distinct per-layer parallax depths (sky 0.12x -> far city 0.30x -> near city 0.52x ->
   * ring 0.65x -> shards 0.95x -> foreground railing 1.45x).
   */
  private updateLayeredParallax(dt: number): void {
    if (this.reducedMotion) {
      this.resetParallaxGroups();
      return;
    }

    let targetX = this.pointerNdcX;
    let targetY = this.pointerNdcY;

    if (this.isTouchDevice) {
      targetX = Math.sin(this.elapsedSec * 0.42) * 0.55;
      targetY = Math.cos(this.elapsedSec * 0.31) * 0.35;
    } else {
      targetX += Math.sin(this.elapsedSec * 0.35) * 0.12;
      targetY += Math.cos(this.elapsedSec * 0.28) * 0.08;
    }

    const alpha = 1 - Math.exp(-3.6 * Math.min(dt, 0.05));
    this.pointerSmoothX = THREE.MathUtils.lerp(this.pointerSmoothX, targetX, alpha);
    this.pointerSmoothY = THREE.MathUtils.lerp(this.pointerSmoothY, targetY, alpha);

    const px = this.pointerSmoothX;
    const py = this.pointerSmoothY;

    if (this.skyMesh) this.skyMesh.position.set(-px * 0.12, 0.25 - py * 0.07, -14);
    this.farCityGroup.position.set(-px * 0.28, -py * 0.12, -5.4);
    this.nearCityGroup.position.set(-px * 0.48, -py * 0.18, -5.0);
    this.canalGroup.position.set(-px * 0.56, -py * 0.14, 0);
    this.ringGroup.position.set(-px * 0.24, this.ringCenterY - py * 0.14, 0);
    this.shardGroup.position.set(-px * 0.42, this.ringCenterY - py * 0.24, 0);
    this.fgRailingGroup.position.set(-px * 0.92, -py * 0.22, 0);

    this.camera.position.set(
      BASE_CAM_POS.x + px * 0.26,
      BASE_CAM_POS.y + py * 0.14,
      BASE_CAM_POS.z,
    );
    this.camera.lookAt(BASE_CAM_LOOK);
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.reducedMotion || e.pointerType === 'touch') return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdcX = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    this.pointerNdcY = THREE.MathUtils.clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
  };

  private handleResize = (): void => {
    if (!this.renderer || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.isCompactViewport = height <= 460;
    this.ringCenterY = this.isCompactViewport ? 1.38 : RING_CENTER_Y;
    this.camera.fov = this.isCompactViewport ? 47 : 42;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.ringGroup.position.y = this.ringCenterY;
    this.shardGroup.position.y = this.ringCenterY;
    this.renderer.setSize(width, height, false);
    this.renderOnce();
  };

  private handleVisibilityChange = (): void => {
    this.isTabHidden = typeof document !== 'undefined' && document.hidden;
    if (this.isTabHidden) {
      this.stopLoop();
    } else if (!this.disposed) {
      this.lastFrameMs = performance.now();
      this.startLoop();
    }
  };

  private bindLifecycleListeners(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private renderOnce(): void {
    if (!this.renderer || this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed || this.isTabHidden || !this.renderer) return;
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number) => {
      if (this.disposed || this.isTabHidden) {
        this.rafId = null;
        return;
      }
      const rawDt = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
      this.lastFrameMs = nowMs;
      const dt = Math.min(rawDt, 0.05);

      this.elapsedSec += dt;
      this.phaseElapsedSec += dt;

      this.fpsSamples += 1;
      this.fpsAccumSec += rawDt;
      if (this.fpsAccumSec >= 0.45) {
        this.measuredFps = Math.round(this.fpsSamples / this.fpsAccumSec);
        this.fpsSamples = 0;
        this.fpsAccumSec = 0;
      }

      this.applyStateForCurrentPhase(dt);
      this.renderOnce();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getDiagnostics(): TitleSceneDiagnostics {
    return {
      drawCalls: this.renderer ? this.renderer.info.render.calls : 0,
      triangles: this.renderer ? this.renderer.info.render.triangles : 0,
      smallShardCount: this.smallShardCount,
      largeShardCount: this.largeShards.length,
      arc1Completed: this.progress.arc1Completed,
      webglActive: this.renderer !== null,
      phase: this.phase,
      fps: this.measuredFps,
      loopRunning: this.rafId !== null,
      activeEvent: this.activeEvent,
      quality: this.quality,
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;

    if (this.renderer) {
      const dom = this.renderer.domElement;
      this.renderer.dispose();
      if (dom.parentElement === this.container) {
        this.container.removeChild(dom);
      }
      this.renderer = null;
    }
  }
}
