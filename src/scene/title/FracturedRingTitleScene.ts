import * as THREE from 'three';
import { PALETTE } from '../../data/palette';
import type { QualityPreset } from '../ArenaScene';
import {
  buildAxiomCityGeometry,
  buildRiteCityGeometry,
  createCrackRibbonGeometry,
  createIntactPylonReflectionTexture,
  createLineSegmentsGeometry,
  createPlanarShardFaceGeometry,
  createRingArcSegmentGeometry,
  createShardGeometry,
  mergeStaticGeometries,
} from './titleGeometry';
import type { TitleRingProgressState } from './titleProgress';

export type TitleScenePhase = 'waiting' | 'intro' | 'idle' | 'transitioning';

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
}

interface LargeShardMotionNode {
  object: THREE.Object3D;
  ghostObject: THREE.Object3D | null;
  ghostMaterial: THREE.Material | null;
  side: 'axiom' | 'rite';
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  driftDir: THREE.Vector3;
  cycleSec: number;
  phaseOffset: number;
  fromPylon3: boolean;
}

interface SmallShardData {
  basePos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
  side: 'axiom' | 'rite' | 'gap';
  phase: number;
  speed: number;
}

interface MoteData {
  baseX: number;
  baseY: number;
  baseZ: number;
  kind: 'axiom' | 'rite' | 'breach';
  phase: number;
  speed: number;
  angle: number;
  radius: number;
}

const RING_CENTER_Y = 0.56;
const RING_INNER_R = 2.64;
const RING_OUTER_R = 3.24;
const DEG = Math.PI / 180;
const BASE_CAM_POS = new THREE.Vector3(0, 0.18, 11.2);
const BASE_CAM_LOOK = new THREE.Vector3(0, 0.18, 0);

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
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv - vec2(0.5);
    float drift = uTime * 0.025;

    vec2 cloudUv = vec2(vUv.x * 5.2, vUv.y * 3.1);
    float n1 = fbm(cloudUv + vec2(0.4 + drift, -0.2 + drift * 0.4));
    float n2 = fbm(cloudUv * 1.9 + vec2(n1 * 1.15 - drift * 0.6, -n1 * 0.75));
    float clouds = smoothstep(0.24, 0.84, n2);

    float diag = p.x * 1.15 - p.y * 0.66 + (n1 - 0.5) * 0.14;
    float sideMix = smoothstep(-0.18, 0.18, diag);

    float horizon = smoothstep(0.62, 0.04, vUv.y);
    float cloudLift = clouds * 0.62 + horizon * 0.55;

    vec3 axiomCol = mix(uCoreVoid, uAxiomDeep, 0.62 + clouds * 0.38);
    axiomCol = mix(axiomCol, uAxiomMid, clamp(cloudLift * 0.68, 0.0, 0.85));

    vec3 riteCol = mix(uCoreVoid, uRiteDeep, 0.64 + clouds * 0.36);
    riteCol = mix(riteCol, uRiteMid, clamp(cloudLift * 0.72, 0.0, 0.88));
    riteCol += uCrackRed * smoothstep(0.62, 0.92, n2) * horizon * 0.14;

    vec3 col = mix(axiomCol, riteCol, sideMix);

    vec2 breachPos = vec2(0.61, 0.74);
    vec2 toBreach = vUv - breachPos;
    float breachDist = length(toBreach * vec2(1.45, 1.0));
    float breachHalo = exp(-breachDist * 3.8) * (0.28 + 0.14 * clouds);
    float rayAxis = abs(p.x * 1.15 - p.y * 0.66);
    float riftBeam = exp(-rayAxis * 12.5) * (0.14 + 0.16 * clouds);
    col = mix(col, uSeam, clamp((breachHalo + riftBeam) * uDimFactor, 0.0, 0.44));

    float vig = smoothstep(0.36, 0.96, length(p * vec2(1.16, 1.12)));
    col = mix(col, uCoreVoid, vig * 0.58);

    // Waiting-state dimness & subtle Seam intro flash (0 when reduceFlash/reducedMotion)
    col = mix(uCoreVoid, col, uDimFactor);
    col = mix(col, uSeam, clamp(uFlashAmount, 0.0, 0.55));

    float grain = (hash(gl_FragCoord.xy + vec2(uTime * 11.0, 0.0)) - 0.5) * 0.02;
    col += vec3(grain);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORE_VOID_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CORE_VOID_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uVoid;
  uniform vec3 uSeam;
  uniform vec3 uAxiomEdge;
  uniform vec3 uRiteCrack;
  uniform float uTime;
  uniform float uPulse;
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

  void main() {
    vec2 d = (vUv - vec2(0.5)) * 2.0;
    float r = length(d);
    float ang = atan(d.y, d.x);

    float slowT = uTime * 0.22;
    float wisp = noise(vec2(cos(ang) * 3.8 + 4.1 + slowT, sin(ang) * 3.8 + 2.3 - slowT * 0.7)) * 0.65
               + noise(vec2(cos(ang) * 9.0 - slowT * 0.5, sin(ang) * 9.0 + slowT * 0.5)) * 0.35;

    float coreAlpha = smoothstep(1.02, 0.64, r) * 0.96;

    float rimMask = smoothstep(0.95, 0.80, r) * smoothstep(0.62, 0.80, r);
    float sideMix = smoothstep(-0.35, 0.35, d.x);
    vec3 rimTint = mix(uAxiomEdge, uRiteCrack, sideMix);
    rimTint = mix(rimTint, uSeam, 0.42);

    float breachAng = abs(atan(sin(ang - 1.047), cos(ang - 1.047)));
    float breachFlare = exp(-breachAng * 2.4) * smoothstep(0.96, 0.74, r) * smoothstep(0.58, 0.78, r);

    vec3 col = uVoid;
    col = mix(col, rimTint, rimMask * (0.20 + wisp * 0.34) * uPulse);
    col = mix(col, uSeam, breachFlare * 0.44 * uPulse);

    gl_FragColor = vec4(col, clamp(coreAlpha + rimMask * 0.25, 0.0, 0.98));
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
    float alpha = smoothstep(0.92, 0.12, vUv.y) * 0.56 * uOpacity;
    gl_FragColor = vec4(fogCol, alpha);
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
 * Standalone procedural Three.js scene for "Cincin Waktu yang Pecah" (Tahap D1-D4).
 * Zero character models, zero external images/models, <= 40 draw calls,
 * Axiom "mendahului" & Rite "mengulang" ambient motion, <= 4s intro, ~0.8s fly-through,
 * full reduced-motion & reduceFlash compliance, visibility pause, and clean dispose().
 */
export class FracturedRingTitleScene {
  private readonly container: HTMLElement;
  private readonly quality: QualityPreset;
  private progress: TitleRingProgressState;
  private phase: TitleScenePhase;
  private reducedMotion: boolean;
  private reduceFlash: boolean;
  private readonly onTimeStutter?: () => void;

  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private rafId: number | null = null;
  private disposed = false;
  private isTabHidden = false;
  private resizeObserver: ResizeObserver | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private phaseElapsedSec = 0;
  private measuredFps = 60;
  private fpsSamples = 0;
  private fpsAccumSec = 0;

  // Pointer parallax & touch breath
  private isTouchDevice = false;
  private pointerTargetX = 0;
  private pointerTargetY = 0;
  private pointerSmoothX = 0;
  private pointerSmoothY = 0;

  // Time-stutter micro-glitch scheduler (6-10s interval)
  private nextStutterAt = 7.2;
  private stutterTimer = 0;

  // Scene group & shader references
  private skyMat: THREE.ShaderMaterial | null = null;
  private coreMat: THREE.ShaderMaterial | null = null;
  private fogMat: THREE.ShaderMaterial | null = null;
  private axiomCityGroup = new THREE.Group();
  private riteCityGroup = new THREE.Group();
  private ringGroup = new THREE.Group();
  private shardGroup = new THREE.Group();

  private pylon3IntactMesh: THREE.Mesh | null = null;
  private pylon3IntactMat: THREE.MeshStandardMaterial | null = null;
  private pylon3MissingLines: THREE.LineSegments | null = null;
  private pylon3MissingMat: THREE.LineBasicMaterial | null = null;
  private pylon3SeveredSparks: THREE.LineSegments | null = null;
  private pylon3SeveredMat: THREE.LineBasicMaterial | null = null;
  private seamCrackMesh: THREE.Mesh | null = null;
  private seamCrackMat: THREE.MeshBasicMaterial | null = null;
  private seamCoreMesh: THREE.Mesh | null = null;
  private seamCoreMat: THREE.MeshBasicMaterial | null = null;
  private seventhShardMesh: THREE.Mesh | null = null;

  private largeShards: LargeShardMotionNode[] = [];
  private smallShardMesh: THREE.InstancedMesh | null = null;
  private smallShardsData: SmallShardData[] = [];
  private smallShardCount = 0;
  private readonly dummyObj = new THREE.Object3D();

  private motesPoints: THREE.Points | null = null;
  private motesPosAttr: THREE.BufferAttribute | null = null;
  private motesData: MoteData[] = [];

  constructor(options: FracturedRingTitleSceneOptions) {
    this.container = options.container;
    this.quality = options.quality;
    this.progress = options.progress;
    this.phase = options.initialPhase;
    this.reducedMotion = options.reducedMotion;
    this.reduceFlash = options.reduceFlash;
    this.onTimeStutter = options.onTimeStutter;

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    }

    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.camera.position.copy(BASE_CAM_POS);
    this.camera.lookAt(BASE_CAM_LOOK);

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: this.quality === 'standard',
        alpha: false,
        powerPreference: 'high-performance',
      });
      const maxDpr = this.quality === 'standard' ? 2 : 1.25;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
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
    this.buildCitySilhouettes();
    this.buildFracturedRing();
    this.buildFloatingShards();
    this.buildAtmosphericAshAndMotes();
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
      0.62,
    );
    this.scene.add(hemi);

    const axiomLight = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.ringAxiomEdge), 1.9);
    axiomLight.position.set(-7.5, 4.5, 5.2);
    this.scene.add(axiomLight);

    const riteLight = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.ringRiteBronze), 1.65);
    riteLight.position.set(7.5, -1.8, 5.0);
    this.scene.add(riteLight);

    const frontFill = new THREE.DirectionalLight(new THREE.Color(PALETTE.title.seamFracture), 0.52);
    frontFill.position.set(0.8, 1.5, 8.8);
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
        },
      }),
    );
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    skyMesh.position.set(0, 0.2, -14);
    skyMesh.renderOrder = -10;
    this.scene.add(skyMesh);
  }

  private buildCitySilhouettes(): void {
    const cityRoot = new THREE.Group();
    cityRoot.position.set(0, -0.06, -5.2);

    const axiomCity = buildAxiomCityGeometry();
    this.register(axiomCity.farSolid);
    this.register(axiomCity.nearSolid);
    this.register(axiomCity.blackoutLights);

    const riteCity = buildRiteCityGeometry();
    this.register(riteCity.farSolid);
    this.register(riteCity.nearSolid);
    this.register(riteCity.blackoutLights);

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
    const axiomLightMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.cityAxiomGrid),
        transparent: true,
        opacity: 0.58,
      }),
    );
    this.axiomCityGroup.add(new THREE.Mesh(axiomCity.farSolid, farAxiomMat));
    this.axiomCityGroup.add(new THREE.Mesh(axiomCity.nearSolid, nearAxiomMat));
    this.axiomCityGroup.add(new THREE.Mesh(axiomCity.blackoutLights, axiomLightMat));
    cityRoot.add(this.axiomCityGroup);

    const farRiteMat = this.register(
      new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.title.skyRiteDeep) }),
    );
    const nearRiteMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityRiteFill),
        roughness: 0.95,
        metalness: 0.15,
      }),
    );
    const riteLightMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.cityRiteGlow),
        transparent: true,
        opacity: 0.62,
      }),
    );
    this.riteCityGroup.add(new THREE.Mesh(riteCity.farSolid, farRiteMat));
    this.riteCityGroup.add(new THREE.Mesh(riteCity.nearSolid, nearRiteMat));
    this.riteCityGroup.add(new THREE.Mesh(riteCity.blackoutLights, riteLightMat));
    cityRoot.add(this.riteCityGroup);

    const fogGeo = this.register(new THREE.PlaneGeometry(34, 4.6));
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
    fogMesh.position.set(0, -2.55, -1.0);
    fogMesh.renderOrder = -4;
    cityRoot.add(fogMesh);

    this.scene.add(cityRoot);
  }

  private buildFracturedRing(): void {
    this.ringGroup.position.set(0, RING_CENTER_Y, 0);

    const coreGeo = this.register(new THREE.CircleGeometry(RING_OUTER_R * 1.06, 64));
    this.coreMat = this.register(
      new THREE.ShaderMaterial({
        vertexShader: CORE_VOID_VERTEX_SHADER,
        fragmentShader: CORE_VOID_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uVoid: { value: new THREE.Color(PALETTE.title.ringCoreVoid) },
          uSeam: { value: new THREE.Color(PALETTE.title.seamFracture) },
          uAxiomEdge: { value: new THREE.Color(PALETTE.title.ringAxiomEdge) },
          uRiteCrack: { value: new THREE.Color(PALETTE.title.ringRiteCrack) },
          uTime: { value: 0 },
          uPulse: { value: 1 },
        },
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
    coreMesh.position.set(0, 0, -0.38);
    coreMesh.renderOrder = -2;
    this.ringGroup.add(coreMesh);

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
          0.25,
          18,
          0.03,
          0,
          seg.tornStart,
          false,
        ),
      );
      const railSteps = 18;
      for (const railR of [RING_INNER_R + 0.05, RING_OUTER_R - 0.04]) {
        for (let i = 0; i < railSteps; i += 1) {
          const t0 = a0 + ((a1 - a0) * i) / railSteps;
          const t1 = a0 + ((a1 - a0) * (i + 1)) / railSteps;
          axiomLinePts.push(
            Math.cos(t0) * railR,
            Math.sin(t0) * railR,
            0.165,
            Math.cos(t1) * railR,
            Math.sin(t1) * railR,
            0.165,
          );
        }
      }
      const ticks = 8;
      for (let t = 1; t < ticks; t += 1) {
        const ang = a0 + ((a1 - a0) * t) / ticks;
        const innerTick = t === 4 ? RING_INNER_R - 0.09 : RING_INNER_R + 0.14;
        const outerTick = t === 4 ? RING_OUTER_R + 0.08 : RING_OUTER_R - 0.14;
        axiomLinePts.push(
          Math.cos(ang) * innerTick,
          Math.sin(ang) * innerTick,
          0.168,
          Math.cos(ang) * outerTick,
          Math.sin(ang) * outerTick,
          0.168,
        );
      }
    }

    const axiomMerged = this.register(mergeStaticGeometries(axiomSegmentGeos));
    const axiomMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomMetal),
        roughness: 0.44,
        metalness: 0.72,
      }),
    );
    this.ringGroup.add(new THREE.Mesh(axiomMerged, axiomMat));

    const axiomLinesGeo = this.register(createLineSegmentsGeometry(axiomLinePts));
    const axiomLinesMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomEdge),
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(axiomLinesGeo, axiomLinesMat));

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
          0.26,
          20,
          0.03,
          0.04,
          false,
          seg.tornEnd,
        ),
      );
      const steps = 18;
      for (const railR of [RING_INNER_R + 0.06, RING_OUTER_R - 0.06]) {
        for (let i = 0; i < steps; i += 1) {
          const t0 = a0 + ((a1 - a0) * i) / steps;
          const t1 = a0 + ((a1 - a0) * (i + 1)) / steps;
          riteBronzePts.push(
            Math.cos(t0) * railR,
            Math.sin(t0) * railR,
            0.172,
            Math.cos(t1) * railR,
            Math.sin(t1) * railR,
            0.172,
          );
        }
      }
      const crackCount = 6;
      for (let c = 1; c <= crackCount; c += 1) {
        const ang = a0 + ((a1 - a0) * c) / (crackCount + 1);
        const midAng = ang + (c % 2 === 0 ? 0.075 : -0.065);
        const rMid = (RING_INNER_R + RING_OUTER_R) * 0.5;
        const rIn = RING_INNER_R + 0.05;
        const rOut = RING_OUTER_R - 0.04;
        riteCrackPts.push(
          Math.cos(ang) * rIn,
          Math.sin(ang) * rIn,
          0.178,
          Math.cos(midAng) * rMid,
          Math.sin(midAng) * rMid,
          0.178,
          Math.cos(midAng) * rMid,
          Math.sin(midAng) * rMid,
          0.178,
          Math.cos(ang - 0.03) * rOut,
          Math.sin(ang - 0.03) * rOut,
          0.178,
        );
      }
    }

    const riteMerged = this.register(mergeStaticGeometries(riteSegmentGeos));
    const riteMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteStone),
        roughness: 0.78,
        metalness: 0.34,
      }),
    );
    this.ringGroup.add(new THREE.Mesh(riteMerged, riteMat));

    const riteBronzeGeo = this.register(createLineSegmentsGeometry(riteBronzePts));
    const riteBronzeMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteBronze),
        transparent: true,
        opacity: 0.76,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(riteBronzeGeo, riteBronzeMat));

    const riteCrackGeo = this.register(createLineSegmentsGeometry(riteCrackPts));
    const riteCrackMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringRiteCrack),
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.ringGroup.add(new THREE.LineSegments(riteCrackGeo, riteCrackMat));

    // Segment 0 (Top-Right = Pylon 3): dim dashed arc + torn bleeding filaments + intact mesh
    const p3Start = 34 * DEG;
    const p3End = 86 * DEG;
    const dashPts: number[] = [];
    const dashCount = 9;
    const midR = (RING_INNER_R + RING_OUTER_R) * 0.5;
    for (let i = 0; i < dashCount; i += 1) {
      const t0 = p3Start + ((p3End - p3Start) * (i + 0.16)) / dashCount;
      const t1 = p3Start + ((p3End - p3Start) * (i + 0.68)) / dashCount;
      for (const r of [RING_INNER_R + 0.04, midR, RING_OUTER_R - 0.04]) {
        dashPts.push(
          Math.cos(t0) * r,
          Math.sin(t0) * r,
          0.1,
          Math.cos(t1) * r,
          Math.sin(t1) * r,
          0.1,
        );
      }
    }
    const missingGeo = this.register(createLineSegmentsGeometry(dashPts));
    this.pylon3MissingMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.ringMissingDash),
        transparent: true,
        opacity: 0.52,
      }),
    );
    this.pylon3MissingLines = new THREE.LineSegments(missingGeo, this.pylon3MissingMat);
    this.ringGroup.add(this.pylon3MissingLines);

    const sparkPts: number[] = [];
    const frayedDefs: ReadonlyArray<{
      baseAng: number;
      dir: number;
      rFrac: number;
      len: number;
      bend: number;
    }> = [
      { baseAng: 93 * DEG, dir: -1, rFrac: 0.22, len: 0.42, bend: -0.14 },
      { baseAng: 93 * DEG, dir: -1, rFrac: 0.52, len: 0.58, bend: 0.1 },
      { baseAng: 93 * DEG, dir: -1, rFrac: 0.8, len: 0.36, bend: -0.08 },
      { baseAng: 27 * DEG, dir: 1, rFrac: 0.24, len: 0.48, bend: 0.12 },
      { baseAng: 27 * DEG, dir: 1, rFrac: 0.56, len: 0.62, bend: -0.14 },
      { baseAng: 27 * DEG, dir: 1, rFrac: 0.84, len: 0.38, bend: 0.09 },
    ];
    for (const f of frayedDefs) {
      const r0 = RING_INNER_R + (RING_OUTER_R - RING_INNER_R) * f.rFrac;
      const x0 = Math.cos(f.baseAng) * r0;
      const y0 = Math.sin(f.baseAng) * r0;
      const midA = f.baseAng + f.dir * 0.08;
      const rMid = r0 + f.bend * 0.6;
      const xm = Math.cos(midA) * rMid;
      const ym = Math.sin(midA) * rMid;
      const endA = f.baseAng + f.dir * (0.08 + f.len * 0.24);
      const rEnd = r0 + f.bend * 1.4;
      const xe = Math.cos(endA) * rEnd;
      const ye = Math.sin(endA) * rEnd;
      sparkPts.push(x0, y0, 0.19, xm, ym, 0.2, xm, ym, 0.2, xe, ye, 0.21);
    }
    const sparkGeo = this.register(createLineSegmentsGeometry(sparkPts));
    this.pylon3SeveredMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        transparent: true,
        opacity: 0.84,
      }),
    );
    this.pylon3SeveredSparks = new THREE.LineSegments(sparkGeo, this.pylon3SeveredMat);
    this.ringGroup.add(this.pylon3SeveredSparks);

    const p3IntactGeo = this.register(
      createRingArcSegmentGeometry(RING_INNER_R, RING_OUTER_R, p3Start, p3End, 0.25, 18, 0.03, 0.01),
    );
    this.pylon3IntactMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.ringAxiomMetal),
        emissive: new THREE.Color(PALETTE.title.seamFracture),
        emissiveIntensity: 0.24,
        roughness: 0.45,
        metalness: 0.55,
        transparent: true,
        opacity: 1,
      }),
    );
    this.pylon3IntactMesh = new THREE.Mesh(p3IntactGeo, this.pylon3IntactMat);
    this.ringGroup.add(this.pylon3IntactMesh);

    // Jagged Branching Diagonal Seam Fracture Ribbons
    const upperMain = createCrackRibbonGeometry(
      [
        [4.65, 3.68, 0.003],
        [3.62, 3.04, 0.018],
        [3.12, 2.58, 0.036],
        [2.56, 2.32, 0.044],
        [1.96, 1.82, 0.026],
        [1.42, 1.52, 0.003],
      ],
      0.24,
    );
    const upperBranch = createCrackRibbonGeometry(
      [
        [3.12, 2.58, 0.018],
        [2.98, 2.98, 0.012],
        [3.35, 3.45, 0.002],
      ],
      0.24,
    );
    const lowerMain = createCrackRibbonGeometry(
      [
        [-1.44, -1.36, 0.003],
        [-2.04, -1.94, 0.026],
        [-2.48, -2.18, 0.042],
        [-3.04, -2.74, 0.028],
        [-3.68, -3.12, 0.016],
        [-4.55, -3.62, 0.003],
      ],
      0.24,
    );
    const lowerBranch = createCrackRibbonGeometry(
      [
        [-2.48, -2.18, 0.016],
        [-2.82, -1.94, 0.01],
        [-3.38, -2.16, 0.002],
      ],
      0.24,
    );
    const crackMerged = this.register(
      mergeStaticGeometries([upperMain, upperBranch, lowerMain, lowerBranch]),
    );
    upperMain.dispose();
    upperBranch.dispose();
    lowerMain.dispose();
    lowerBranch.dispose();

    this.seamCrackMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.seamCrackMesh = new THREE.Mesh(crackMerged, this.seamCrackMat);
    this.ringGroup.add(this.seamCrackMesh);

    const upperCore = createCrackRibbonGeometry(
      [
        [4.35, 3.5, 0.002],
        [3.12, 2.58, 0.012],
        [2.56, 2.32, 0.016],
        [1.96, 1.82, 0.008],
        [1.52, 1.58, 0.002],
      ],
      0.255,
    );
    const lowerCore = createCrackRibbonGeometry(
      [
        [-1.54, -1.44, 0.002],
        [-2.04, -1.94, 0.008],
        [-2.48, -2.18, 0.015],
        [-3.04, -2.74, 0.01],
        [-4.25, -3.44, 0.002],
      ],
      0.255,
    );
    const crackCoreMerged = this.register(mergeStaticGeometries([upperCore, lowerCore]));
    upperCore.dispose();
    lowerCore.dispose();

    this.seamCoreMat = this.register(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        transparent: true,
        opacity: 0.95,
      }),
    );
    this.seamCoreMesh = new THREE.Mesh(crackCoreMerged, this.seamCoreMat);
    this.ringGroup.add(this.seamCoreMesh);

    this.scene.add(this.ringGroup);
  }

  private buildFloatingShards(): void {
    this.shardGroup.position.set(0, RING_CENTER_Y, 0);

    // 1. Special Reflective Crystal Shard (intact Pylon ghost reflection)
    const mirrorOutline: ReadonlyArray<readonly [number, number]> = [
      [-0.44, -0.78],
      [0.34, -0.64],
      [0.54, 0.24],
      [0.08, 0.88],
      [-0.48, 0.36],
    ];
    const mirrorTexture = this.register(createIntactPylonReflectionTexture());
    const mirrorFaceGeo = this.register(createPlanarShardFaceGeometry(mirrorOutline));
    const mirrorFaceMat = this.register(
      new THREE.MeshBasicMaterial({
        map: mirrorTexture,
        transparent: true,
        opacity: 0.94,
      }),
    );
    const mirrorBackingGeo = this.register(createShardGeometry(mirrorOutline, 0.14, 0.025));
    const mirrorBackingMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityAxiomFill),
        emissive: new THREE.Color(PALETTE.title.ringAxiomEdge),
        emissiveIntensity: 0.16,
        roughness: 0.24,
        metalness: 0.82,
      }),
    );

    const rimPts: number[] = [];
    for (let i = 0; i < mirrorOutline.length; i += 1) {
      const [x0, y0] = mirrorOutline[i];
      const [x1, y1] = mirrorOutline[(i + 1) % mirrorOutline.length];
      rimPts.push(x0, y0, 0.102, x1, y1, 0.102);
    }
    const mirrorRimGeo = this.register(createLineSegmentsGeometry(rimPts));
    const mirrorRimMat = this.register(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(PALETTE.title.seamFracture),
        transparent: true,
        opacity: 0.78,
      }),
    );

    const reflectiveHolder = new THREE.Group();
    reflectiveHolder.position.set(2.44, 2.28, 0.5);
    reflectiveHolder.rotation.set(0.06, -0.2, -0.22);
    reflectiveHolder.add(new THREE.Mesh(mirrorBackingGeo, mirrorBackingMat));
    const mirrorFace = new THREE.Mesh(mirrorFaceGeo, mirrorFaceMat);
    mirrorFace.position.set(0, 0, 0.098);
    reflectiveHolder.add(mirrorFace);
    reflectiveHolder.add(new THREE.LineSegments(mirrorRimGeo, mirrorRimMat));
    this.shardGroup.add(reflectiveHolder);

    this.largeShards.push({
      object: reflectiveHolder,
      ghostObject: null,
      ghostMaterial: null,
      side: 'axiom',
      basePos: reflectiveHolder.position.clone(),
      baseRot: reflectiveHolder.rotation.clone(),
      driftDir: new THREE.Vector3(0.12, 0.16, 0.05),
      cycleSec: 6.8,
      phaseOffset: 0.4,
      fromPylon3: true,
    });

    // 2. Six sculpted large shards (Axiom gets "mendahului" ghost outline; Rite gets "mengulang" echo trail)
    const axiomShardMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityAxiomFill),
        emissive: new THREE.Color(PALETTE.title.ringAxiomEdge),
        emissiveIntensity: 0.2,
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    const riteShardMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.cityRiteFill),
        emissive: new THREE.Color(PALETTE.title.ringRiteCrack),
        emissiveIntensity: 0.22,
        roughness: 0.62,
        metalness: 0.45,
      }),
    );

    const largeShardSpecs: ReadonlyArray<{
      pos: [number, number, number];
      rot: [number, number, number];
      drift: [number, number, number];
      cycleSec: number;
      phaseOffset: number;
      side: 'axiom' | 'rite';
      fromPylon3: boolean;
      outline: ReadonlyArray<readonly [number, number]>;
      depth: number;
    }> = [
      {
        pos: [1.16, 3.12, 0.34],
        rot: [0.16, -0.18, 0.32],
        drift: [0.14, 0.2, 0.04],
        cycleSec: 5.4,
        phaseOffset: 0.0,
        side: 'axiom',
        fromPylon3: true,
        outline: [
          [-0.52, -0.06],
          [0.36, -0.16],
          [0.54, 0.08],
          [-0.12, 0.22],
        ],
        depth: 0.14,
      },
      {
        pos: [3.62, 1.38, 0.28],
        rot: [-0.14, 0.22, -0.48],
        drift: [0.22, -0.18, 0.04],
        cycleSec: 6.2,
        phaseOffset: 1.1,
        side: 'rite',
        fromPylon3: true,
        outline: [
          [-0.24, -0.34],
          [0.48, -0.04],
          [0.06, 0.36],
          [-0.3, 0.08],
        ],
        depth: 0.14,
      },
      {
        pos: [-3.82, 1.54, 0.34],
        rot: [0.12, 0.32, 0.14],
        drift: [-0.18, 0.24, 0.05],
        cycleSec: 5.8,
        phaseOffset: 2.0,
        side: 'axiom',
        fromPylon3: false,
        outline: [
          [-0.14, -0.68],
          [0.18, -0.22],
          [0.24, 0.56],
          [-0.16, 0.34],
        ],
        depth: 0.15,
      },
      {
        pos: [-3.58, -1.62, 0.28],
        rot: [-0.14, 0.22, -0.36],
        drift: [-0.22, 0.14, 0.04],
        cycleSec: 4.9,
        phaseOffset: 3.1,
        side: 'axiom',
        fromPylon3: false,
        outline: [
          [-0.58, -0.08],
          [0.42, -0.18],
          [0.18, 0.16],
          [-0.24, 0.18],
        ],
        depth: 0.13,
      },
      {
        pos: [3.84, -1.16, 0.34],
        rot: [0.22, -0.26, 0.36],
        drift: [0.16, -0.24, 0.05],
        cycleSec: 6.8,
        phaseOffset: 0.7,
        side: 'rite',
        fromPylon3: false,
        outline: [
          [-0.18, -0.58],
          [0.26, -0.14],
          [0.14, 0.52],
          [-0.24, 0.18],
        ],
        depth: 0.15,
      },
      {
        pos: [2.38, -2.68, 0.22],
        rot: [-0.12, -0.2, -0.3],
        drift: [0.18, -0.16, 0.03],
        cycleSec: 7.4,
        phaseOffset: 2.5,
        side: 'rite',
        fromPylon3: false,
        outline: [
          [-0.48, -0.08],
          [0.34, -0.16],
          [0.48, 0.08],
          [-0.14, 0.18],
        ],
        depth: 0.13,
      },
    ];

    // Add 1 lead-outline ghost on primary left Axiom shard & 1 echo-trail ghost on primary right Rite shard
    // (keeps total draw calls strictly <= 36!)
    largeShardSpecs.forEach((spec, idx) => {
      const geo = this.register(createShardGeometry(spec.outline, spec.depth, 0.018));
      const mesh = new THREE.Mesh(geo, spec.side === 'axiom' ? axiomShardMat : riteShardMat);
      mesh.position.set(...spec.pos);
      mesh.rotation.set(...spec.rot);
      this.shardGroup.add(mesh);

      let ghostObject: THREE.Object3D | null = null;
      let ghostMaterial: THREE.Material | null = null;

      if (spec.side === 'axiom' && (idx === 2 || idx === 3)) {
        // Axiom "mendahului": crisp wireframe future-projection outline appearing ahead
        const outlinePts: number[] = [];
        for (let i = 0; i < spec.outline.length; i += 1) {
          const [x0, y0] = spec.outline[i];
          const [x1, y1] = spec.outline[(i + 1) % spec.outline.length];
          outlinePts.push(x0, y0, 0, x1, y1, 0);
        }
        const ghostGeo = this.register(createLineSegmentsGeometry(outlinePts));
        ghostMaterial = this.register(
          new THREE.LineBasicMaterial({
            color: new THREE.Color(PALETTE.title.ringAxiomEdge),
            transparent: true,
            opacity: 0.55,
          }),
        );
        ghostObject = new THREE.LineSegments(ghostGeo, ghostMaterial as THREE.LineBasicMaterial);
        ghostObject.position.copy(mesh.position);
        ghostObject.rotation.copy(mesh.rotation);
        this.shardGroup.add(ghostObject);
      } else if (spec.side === 'rite' && (idx === 4 || idx === 5)) {
        // Rite "mengulang": faint echoing translucent ghost lingering behind the rewind path
        const echoGeo = this.register(createPlanarShardFaceGeometry(spec.outline));
        ghostMaterial = this.register(
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(PALETTE.title.ringRiteBronze),
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        ghostObject = new THREE.Mesh(echoGeo, ghostMaterial);
        ghostObject.position.copy(mesh.position);
        ghostObject.rotation.copy(mesh.rotation);
        this.shardGroup.add(ghostObject);
      }

      this.largeShards.push({
        object: mesh,
        ghostObject,
        ghostMaterial,
        side: spec.side,
        basePos: new THREE.Vector3(...spec.pos),
        baseRot: new THREE.Euler(...spec.rot),
        driftDir: new THREE.Vector3(...spec.drift),
        cycleSec: spec.cycleSec,
        phaseOffset: spec.phaseOffset,
        fromPylon3: spec.fromPylon3,
      });
    });

    // 3. Seventh small shard hovering quietly below the ring (Arc 1 completed state only)
    const seventhGeo = this.register(
      createShardGeometry(
        [
          [0, -0.24],
          [0.16, 0],
          [0, 0.28],
          [-0.16, 0],
        ],
        0.1,
        0.015,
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
    this.seventhShardMesh.position.set(0, -3.52, 0.42);
    this.shardGroup.add(this.seventhShardMesh);

    // 4. Small InstancedMesh debris splinters (1 draw call!)
    const instanceCount = this.quality === 'standard' ? 54 : 22;
    this.smallShardCount = instanceCount;

    const smallGeo = this.register(new THREE.OctahedronGeometry(0.074, 0));
    const smallMat = this.register(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(PALETTE.title.seamCore),
        roughness: 0.44,
        metalness: 0.52,
      }),
    );
    const instanced = new THREE.InstancedMesh(smallGeo, smallMat, instanceCount);
    this.smallShardMesh = instanced;

    const axiomTint = new THREE.Color(PALETTE.title.ringAxiomEdge);
    const riteTint = new THREE.Color(PALETTE.title.ringRiteCrack);
    const seamTint = new THREE.Color(PALETTE.title.seamFracture);

    for (let i = 0; i < instanceCount; i += 1) {
      const seed = (i + 1) * 13.37;
      const inGapCluster = i < Math.floor(instanceCount * 0.46);
      const angle = inGapCluster
        ? (22 + ((i * 7.1) % 72)) * DEG
        : ((i * 360) / instanceCount + Math.sin(seed) * 11) * DEG;
      const radialSpread = inGapCluster
        ? RING_INNER_R + 0.08 + ((Math.sin(seed * 2.1) * 0.5 + 0.5) * 1.55)
        : RING_OUTER_R + 0.14 + ((Math.cos(seed * 1.7) * 0.5 + 0.5) * 1.2);

      const x = Math.cos(angle) * radialSpread;
      const y = Math.sin(angle) * radialSpread;
      const z = Math.sin(seed * 3.3) * 0.45 + 0.18;

      const rot = new THREE.Euler(seed * 0.7, seed * 1.1, seed * 0.4);
      const scale = new THREE.Vector3(
        0.5 + Math.abs(Math.sin(seed * 4.1)) * 1.45,
        0.35 + Math.abs(Math.cos(seed * 2.9)) * 0.75,
        0.35 + Math.abs(Math.sin(seed * 5.2)) * 0.45,
      );

      this.smallShardsData.push({
        basePos: new THREE.Vector3(x, y, z),
        rot,
        scale,
        side: inGapCluster ? 'gap' : x < 0 ? 'axiom' : 'rite',
        phase: seed % (Math.PI * 2),
        speed: 0.75 + (i % 5) * 0.12,
      });

      this.dummyObj.position.set(x, y, z);
      this.dummyObj.rotation.copy(rot);
      this.dummyObj.scale.copy(scale);
      this.dummyObj.updateMatrix();
      instanced.setMatrixAt(i, this.dummyObj.matrix);

      if (inGapCluster) {
        instanced.setColorAt(i, i % 2 === 0 ? seamTint : axiomTint);
      } else if (x < 0) {
        instanced.setColorAt(i, axiomTint);
      } else {
        instanced.setColorAt(i, riteTint);
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    this.shardGroup.add(instanced);

    this.scene.add(this.shardGroup);
  }

  private buildAtmosphericAshAndMotes(): void {
    const count = this.quality === 'standard' ? 110 : 44;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const axiomCol = new THREE.Color(PALETTE.title.ringAxiomEdge);
    const riteCol = new THREE.Color(PALETTE.title.ringRiteCrack);
    const bronzeCol = new THREE.Color(PALETTE.title.ringRiteBronze);
    const seamCol = new THREE.Color(PALETTE.title.seamFracture);

    for (let i = 0; i < count; i += 1) {
      const s = (i + 1) * 19.19;
      const h1 = Math.sin(s * 1.13) * 0.5 + 0.5;
      const h2 = Math.cos(s * 2.37) * 0.5 + 0.5;
      const h3 = Math.sin(s * 3.71) * 0.5 + 0.5;

      let x = (h1 - 0.5) * 17.5;
      let y = (h2 - 0.5) * 8.4 + 0.2;
      let z = -2.2 + h3 * 3.6;

      if (Math.hypot(x, y - RING_CENTER_Y) < 2.2) {
        x += x >= 0 ? 2.4 : -2.4;
      }

      let kind: 'axiom' | 'rite' | 'breach' = x < 0 ? 'axiom' : 'rite';
      let angle = 0;
      let radius = 3.0;
      let col = seamCol;

      if (i < Math.floor(count * 0.28)) {
        kind = 'breach';
        angle = (32 + h1 * 58) * DEG;
        radius = 2.35 + h2 * 2.4;
        x = Math.cos(angle) * radius;
        y = RING_CENTER_Y + Math.sin(angle) * radius;
        z = 0.25 + h3 * 0.9;
        col = seamCol;
      } else if (x < 0) {
        col = axiomCol;
      } else {
        col = i % 2 === 0 ? riteCol : bronzeCol;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;

      this.motesData.push({
        baseX: x,
        baseY: y,
        baseZ: z,
        kind,
        phase: s % (Math.PI * 2),
        speed: 0.14 + h3 * 0.18,
        angle,
        radius,
      });
    }

    const geo = this.register(new THREE.BufferGeometry());
    this.motesPosAttr = new THREE.BufferAttribute(positions, 3);
    geo.setAttribute('position', this.motesPosAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = this.register(
      new THREE.PointsMaterial({
        size: this.quality === 'standard' ? 0.085 : 0.1,
        vertexColors: true,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    this.motesPoints = new THREE.Points(geo, mat);
    this.scene.add(this.motesPoints);
  }

  public setPhase(nextPhase: TitleScenePhase): void {
    this.phase = nextPhase;
    this.phaseElapsedSec = 0;
    this.applyStateForCurrentPhase(0);
    this.renderOnce();
  }

  public setAccessibility(reducedMotion: boolean, reduceFlash: boolean): void {
    this.reducedMotion = reducedMotion;
    this.reduceFlash = reduceFlash;
    if (this.reducedMotion) {
      this.pointerTargetX = 0;
      this.pointerTargetY = 0;
      this.pointerSmoothX = 0;
      this.pointerSmoothY = 0;
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
    }
  }

  public applyProgressState(nextProgress: TitleRingProgressState): void {
    this.progress = nextProgress;
    if (this.phase === 'idle' || this.phase === 'waiting') {
      this.syncPylon3Visibility(1);
    }
    if (this.seventhShardMesh) {
      this.seventhShardMesh.visible = nextProgress.showSeventhShard;
    }
    this.renderOnce();
  }

  private syncPylon3Visibility(breakAmount: number): void {
    if (this.progress.arc1Completed) {
      if (this.pylon3IntactMesh) this.pylon3IntactMesh.visible = true;
      if (this.pylon3IntactMat) this.pylon3IntactMat.opacity = 1;
      if (this.pylon3MissingLines) this.pylon3MissingLines.visible = false;
      if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.visible = false;
      return;
    }

    // During early intro (breakAmount < 1), Pylon 3 flickers & breaks away into shards
    const broken = breakAmount >= 0.55;
    if (this.pylon3IntactMesh) {
      this.pylon3IntactMesh.visible = !broken;
    }
    if (this.pylon3IntactMat) {
      this.pylon3IntactMat.opacity = broken ? 0 : Math.max(0.15, 1 - breakAmount * 1.4);
    }
    if (this.pylon3MissingLines) {
      this.pylon3MissingLines.visible = broken;
    }
    if (this.pylon3SeveredSparks) {
      this.pylon3SeveredSparks.visible = broken;
    }
  }

  private applyStateForCurrentPhase(dt: number): void {
    const t = this.reducedMotion ? 0 : this.elapsedSec;
    const phaseT = this.phaseElapsedSec;

    if (this.skyMat) {
      this.skyMat.uniforms.uTime.value = t;
    }
    if (this.coreMat) {
      this.coreMat.uniforms.uTime.value = t;
    }

    // 1. WAITING STATE (silent dim pulsing ring, cities recessed)
    if (this.phase === 'waiting') {
      const pulse = this.reducedMotion ? 0.55 : 0.45 + Math.sin(this.elapsedSec * 1.8) * 0.18;
      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 0.42;
        this.skyMat.uniforms.uFlashAmount.value = 0;
      }
      if (this.coreMat) this.coreMat.uniforms.uPulse.value = pulse;
      if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 0.35;
      this.axiomCityGroup.position.set(-2.4, -0.6, 0);
      this.riteCityGroup.position.set(2.4, -0.6, 0);
      this.syncPylon3Visibility(1);
      if (this.seamCrackMesh) this.seamCrackMesh.visible = false;
      if (this.seamCoreMesh) this.seamCoreMesh.visible = false;
      this.updateShardsAmbient(0.35, 0);
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
      return;
    }

    // 2. INTRO SEQUENCE (<= 3.8s total)
    if (this.phase === 'intro') {
      // 0.15s - 1.15s: two cities glide in from edges
      const cityT = easeOutCubic((phaseT - 0.15) / 1.0);
      this.axiomCityGroup.position.set(-2.4 * (1 - cityT), -0.6 * (1 - cityT), 0);
      this.riteCityGroup.position.set(2.4 * (1 - cityT), -0.6 * (1 - cityT), 0);
      if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 0.35 + cityT * 0.65;

      // 1.55s - 2.15s: Pylon 3 dims & shatters outward
      const breakT = THREE.MathUtils.clamp((phaseT - 1.55) / 0.6, 0, 1);
      this.syncPylon3Visibility(breakT);

      // 2.10s - 2.55s: Diagonal Seam crack lashes across the ring
      const crackT = easeOutCubic((phaseT - 2.1) / 0.45);
      const showCrack = phaseT >= 2.1;
      if (this.seamCrackMesh) this.seamCrackMesh.visible = showCrack;
      if (this.seamCoreMesh) this.seamCoreMesh.visible = showCrack;
      if (this.seamCrackMat) this.seamCrackMat.opacity = 0.9 * crackT;
      if (this.seamCoreMat) this.seamCoreMat.opacity = 0.95 * crackT;

      // Subtle Seam flash at crack strike — strictly 0 when reduceFlash or reducedMotion!
      let flash = 0;
      if (!this.reduceFlash && !this.reducedMotion && phaseT >= 2.1 && phaseT <= 2.42) {
        const ft = (phaseT - 2.1) / 0.32;
        flash = Math.sin(ft * Math.PI) * 0.34;
      }

      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 0.42 + easeOutCubic(phaseT / 1.4) * 0.58;
        this.skyMat.uniforms.uFlashAmount.value = flash;
      }
      if (this.coreMat) {
        this.coreMat.uniforms.uPulse.value = 0.55 + easeOutCubic(phaseT / 2.2) * 0.45;
      }

      // Shards burst out from Pylon 3 socket as segment breaks
      this.updateShardsIntro(breakT);
      this.updateMotes(dt);
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
      return;
    }

    // 3. TRANSITIONING INTO CAMPAIGN (~0.8s shard pull + camera push through Pylon 3 gap)
    if (this.phase === 'transitioning') {
      const tr = easeInOutQuad(phaseT / 0.8);
      if (this.skyMat) {
        this.skyMat.uniforms.uDimFactor.value = 1;
        this.skyMat.uniforms.uFlashAmount.value =
          !this.reduceFlash && !this.reducedMotion ? Math.pow(tr, 3) * 0.3 : 0;
      }
      if (this.coreMat) this.coreMat.uniforms.uPulse.value = 1 + tr * 0.4;
      this.axiomCityGroup.position.set(0, 0, 0);
      this.riteCityGroup.position.set(0, 0, 0);

      if (!this.reducedMotion) {
        // Pull shards inward toward the breach while camera accelerates through the Pylon 3 gap
        this.updateShardsAmbient(1, tr);
        const gapTargetX = this.progress.arc1Completed ? 0 : 1.55;
        const gapTargetY = this.progress.arc1Completed ? RING_CENTER_Y : RING_CENTER_Y + 2.05;
        this.camera.position.set(
          THREE.MathUtils.lerp(this.pointerSmoothX, gapTargetX * 0.92, tr),
          THREE.MathUtils.lerp(BASE_CAM_POS.y + this.pointerSmoothY, gapTargetY * 0.86, tr),
          THREE.MathUtils.lerp(BASE_CAM_POS.z, 1.35, tr),
        );
        this.camera.lookAt(
          THREE.MathUtils.lerp(0, gapTargetX, tr),
          THREE.MathUtils.lerp(BASE_CAM_LOOK.y, gapTargetY, tr),
          THREE.MathUtils.lerp(0, -3.5, tr),
        );
      }
      this.updateMotes(dt);
      return;
    }

    // 4. IDLE STATE (ambient 4-8s Axiom-lead / Rite-repeat motion + parallax + time-stutter)
    this.axiomCityGroup.position.set(0, 0, 0);
    this.riteCityGroup.position.set(0, 0, 0);
    if (this.fogMat) this.fogMat.uniforms.uOpacity.value = 1;
    if (this.skyMat) {
      this.skyMat.uniforms.uDimFactor.value = 1;
      this.skyMat.uniforms.uFlashAmount.value = 0;
    }
    if (this.coreMat) {
      const breathe = this.reducedMotion ? 1.0 : 0.92 + Math.sin(this.elapsedSec * 1.1) * 0.14;
      this.coreMat.uniforms.uPulse.value = breathe;
    }
    if (this.seamCrackMesh) this.seamCrackMesh.visible = true;
    if (this.seamCoreMesh) this.seamCoreMesh.visible = true;
    if (this.seamCrackMat) this.seamCrackMat.opacity = 0.9;
    if (this.seamCoreMat) this.seamCoreMat.opacity = 0.95;
    this.syncPylon3Visibility(1);

    // Subtle micro time-stutter on Pylon 3 dashed arc & sparks every ~7-9s (OFF if reduceFlash or reducedMotion)
    if (!this.reducedMotion && !this.reduceFlash && !this.progress.arc1Completed) {
      if (this.elapsedSec >= this.nextStutterAt) {
        this.stutterTimer = 0.085;
        this.nextStutterAt = this.elapsedSec + 6.8 + ((this.elapsedSec * 1.7) % 3.2);
        this.onTimeStutter?.();
      }
      if (this.stutterTimer > 0) {
        this.stutterTimer = Math.max(0, this.stutterTimer - dt);
        const jitter = Math.sin(this.stutterTimer * 180) * 0.055;
        if (this.pylon3MissingLines) this.pylon3MissingLines.position.set(jitter, -jitter * 0.5, 0);
        if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.position.set(-jitter, jitter * 0.5, 0);
        if (this.pylon3MissingMat) this.pylon3MissingMat.opacity = 0.25;
      } else {
        if (this.pylon3MissingLines) this.pylon3MissingLines.position.set(0, 0, 0);
        if (this.pylon3SeveredSparks) this.pylon3SeveredSparks.position.set(0, 0, 0);
        if (this.pylon3MissingMat) {
          this.pylon3MissingMat.opacity = 0.44 + Math.sin(this.elapsedSec * 1.4) * 0.12;
        }
      }
    }

    this.updateShardsAmbient(1, 0);
    this.updateMotes(dt);
    this.updateCameraParallax(dt);
  }

  private updateShardsIntro(breakT: number): void {
    const burst = easeOutCubic(breakT);
    for (const s of this.largeShards) {
      if (s.fromPylon3) {
        // Start tucked near the Pylon 3 ring socket, burst out as segment breaks
        const originX = 1.65;
        const originY = 2.15;
        s.object.position.set(
          THREE.MathUtils.lerp(originX, s.basePos.x, burst),
          THREE.MathUtils.lerp(originY, s.basePos.y, burst),
          THREE.MathUtils.lerp(0.05, s.basePos.z, burst),
        );
        s.object.scale.setScalar(0.15 + burst * 0.85);
      } else {
        s.object.position.copy(s.basePos);
        s.object.scale.setScalar(1);
      }
      if (s.ghostObject) s.ghostObject.visible = false;
    }
  }

  /**
   * Axiom "mendahului": ghost outline leads ahead by +0.6s, solid shard follows smoothly.
   * Rite "mengulang": shard drifts smoothly for 70% of its 6-8s cycle then rewinds back with a faint echo.
   */
  private updateShardsAmbient(motionWeight: number, pullInward: number): void {
    const t = this.reducedMotion ? 0 : this.elapsedSec;

    for (const s of this.largeShards) {
      s.object.scale.setScalar(1);
      if (this.reducedMotion) {
        s.object.position.copy(s.basePos);
        s.object.rotation.copy(s.baseRot);
        if (s.ghostObject) s.ghostObject.visible = false;
        continue;
      }

      if (s.side === 'axiom') {
        const omega = (Math.PI * 2) / s.cycleSec;
        const curPhase = Math.sin(t * omega + s.phaseOffset);
        const leadPhase = Math.sin((t + 0.72) * omega + s.phaseOffset);

        s.object.position.set(
          s.basePos.x + s.driftDir.x * curPhase * motionWeight,
          s.basePos.y + s.driftDir.y * curPhase * motionWeight,
          s.basePos.z + s.driftDir.z * curPhase * motionWeight,
        );
        s.object.rotation.set(
          s.baseRot.x + curPhase * 0.04,
          s.baseRot.y + curPhase * 0.06,
          s.baseRot.z + curPhase * 0.03,
        );

        if (s.ghostObject) {
          s.ghostObject.visible = pullInward < 0.05;
          s.ghostObject.position.set(
            s.basePos.x + s.driftDir.x * leadPhase * motionWeight,
            s.basePos.y + s.driftDir.y * leadPhase * motionWeight,
            s.basePos.z + s.driftDir.z * leadPhase * motionWeight + 0.04,
          );
          s.ghostObject.rotation.copy(s.object.rotation);
        }
      } else {
        // Rite "mengulang": 0..0.72 slow forward drift, 0.72..1.0 rewind back to origin
        const cycleU = ((t + s.phaseOffset) % s.cycleSec) / s.cycleSec;
        const forward =
          cycleU < 0.72 ? easeInOutQuad(cycleU / 0.72) : easeInOutQuad(1 - (cycleU - 0.72) / 0.28);
        const echoU = ((t - 0.45 + s.phaseOffset + s.cycleSec) % s.cycleSec) / s.cycleSec;
        const echoPos =
          echoU < 0.72 ? easeInOutQuad(echoU / 0.72) : easeInOutQuad(1 - (echoU - 0.72) / 0.28);

        s.object.position.set(
          s.basePos.x + s.driftDir.x * forward * motionWeight,
          s.basePos.y + s.driftDir.y * forward * motionWeight,
          s.basePos.z + s.driftDir.z * forward * motionWeight,
        );
        s.object.rotation.set(
          s.baseRot.x + forward * 0.05,
          s.baseRot.y - forward * 0.06,
          s.baseRot.z - forward * 0.04,
        );

        if (s.ghostObject) {
          s.ghostObject.visible = pullInward < 0.05;
          s.ghostObject.position.set(
            s.basePos.x + s.driftDir.x * echoPos * motionWeight,
            s.basePos.y + s.driftDir.y * echoPos * motionWeight,
            s.basePos.z + s.driftDir.z * echoPos * motionWeight - 0.06,
          );
          s.ghostObject.rotation.copy(s.object.rotation);
          if (s.ghostMaterial && 'opacity' in s.ghostMaterial) {
            (s.ghostMaterial as THREE.MeshBasicMaterial).opacity =
              cycleU >= 0.72 ? 0.34 : 0.16;
          }
        }
      }

      // Transition pull inward toward the Pylon 3 breach
      if (pullInward > 0) {
        s.object.position.lerp(new THREE.Vector3(1.55, 2.05, 0.2), pullInward * 0.65);
      }
    }

    // Gentle hover for the 7th completion shard when Arc 1 is complete
    if (this.seventhShardMesh && this.seventhShardMesh.visible && !this.reducedMotion) {
      this.seventhShardMesh.position.y = -3.52 + Math.sin(t * 1.1) * 0.08;
      this.seventhShardMesh.rotation.y = Math.sin(t * 0.7) * 0.35;
    }

    // Small instanced splinters (1 draw call)
    if (this.smallShardMesh && (!this.reducedMotion || pullInward > 0)) {
      const pullCenter = new THREE.Vector3(1.55, 2.05, 0.15);
      for (let i = 0; i < this.smallShardsData.length; i += 1) {
        const d = this.smallShardsData[i];
        const wave = Math.sin(t * d.speed + d.phase);
        const bobX = d.side === 'axiom' ? wave * 0.09 : Math.cos(t * d.speed + d.phase) * 0.08;
        const bobY = d.side === 'rite' ? -Math.abs(wave) * 0.11 : wave * 0.09;

        this.dummyObj.position.set(d.basePos.x + bobX, d.basePos.y + bobY, d.basePos.z);
        if (pullInward > 0) {
          this.dummyObj.position.lerp(pullCenter, pullInward * 0.72);
        }
        this.dummyObj.rotation.set(
          d.rot.x + wave * 0.18,
          d.rot.y + wave * 0.22,
          d.rot.z,
        );
        this.dummyObj.scale.copy(d.scale);
        this.dummyObj.updateMatrix();
        this.smallShardMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.smallShardMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateMotes(_dt: number): void {
    if (!this.motesPosAttr || this.reducedMotion) return;
    const t = this.elapsedSec;
    const arr = this.motesPosAttr.array as Float32Array;

    for (let i = 0; i < this.motesData.length; i += 1) {
      const m = this.motesData[i];
      if (m.kind === 'breach') {
        // Slowly sucked inward toward the missing Pylon 3 breach
        const cycle = (t * m.speed + m.phase * 0.25) % 1;
        const r = THREE.MathUtils.lerp(m.radius + 1.1, 2.05, cycle);
        arr[i * 3] = Math.cos(m.angle) * r;
        arr[i * 3 + 1] = RING_CENTER_Y + Math.sin(m.angle) * r;
        arr[i * 3 + 2] = m.baseZ;
      } else if (m.kind === 'rite') {
        // Rite crimson ash falls slowly then rewinds back up in a broken temporal loop
        const cycle = (t * m.speed + m.phase * 0.2) % 1;
        const yOff = cycle < 0.7 ? -cycle * 0.95 : -((1 - cycle) / 0.3) * 0.665;
        arr[i * 3] = m.baseX + Math.sin(t * 0.5 + m.phase) * 0.14;
        arr[i * 3 + 1] = m.baseY + yOff;
        arr[i * 3 + 2] = m.baseZ;
      } else {
        // Axiom cold motes drift gently upward-forward
        const wave = Math.sin(t * m.speed * 2.2 + m.phase);
        arr[i * 3] = m.baseX + wave * 0.16;
        arr[i * 3 + 1] = m.baseY + Math.cos(t * m.speed * 1.8 + m.phase) * 0.14;
        arr[i * 3 + 2] = m.baseZ;
      }
    }
    this.motesPosAttr.needsUpdate = true;
  }

  private updateCameraParallax(dt: number): void {
    if (this.reducedMotion) {
      this.camera.position.copy(BASE_CAM_POS);
      this.camera.lookAt(BASE_CAM_LOOK);
      return;
    }

    let targetX = this.pointerTargetX;
    let targetY = this.pointerTargetY;

    // On touch devices (or idle pointer), gentle automatic slow breathing motion (no gyro needed)
    if (this.isTouchDevice) {
      targetX = Math.sin(this.elapsedSec * 0.42) * 0.22;
      targetY = Math.cos(this.elapsedSec * 0.31) * 0.12;
    } else {
      targetX += Math.sin(this.elapsedSec * 0.35) * 0.06;
      targetY += Math.cos(this.elapsedSec * 0.28) * 0.04;
    }

    const alpha = 1 - Math.exp(-3.4 * Math.min(dt, 0.05));
    this.pointerSmoothX = THREE.MathUtils.lerp(this.pointerSmoothX, targetX, alpha);
    this.pointerSmoothY = THREE.MathUtils.lerp(this.pointerSmoothY, targetY, alpha);

    this.camera.position.set(
      BASE_CAM_POS.x + this.pointerSmoothX,
      BASE_CAM_POS.y + this.pointerSmoothY,
      BASE_CAM_POS.z,
    );
    this.camera.lookAt(BASE_CAM_LOOK);
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.reducedMotion || e.pointerType === 'touch') return;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.pointerTargetX = THREE.MathUtils.clamp(nx, -1, 1) * 0.32;
    this.pointerTargetY = THREE.MathUtils.clamp(ny, -1, 1) * 0.18;
  };

  private handleResize = (): void => {
    if (!this.renderer || this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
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
