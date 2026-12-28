import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { SafehouseCorner } from '../data/displayMeta';
import type { TeamId, UnitState } from '../engine/types';
import { AnimeActorUnit } from './AnimeActorUnit';
import { syncSharedSceneLight } from './AnimeToonMaterial';
import { CameraRig } from './CameraRig';
import { KaelenUltimateDirector } from './heroes/kaelenUltimateDirector';
import type { UltimateOverlayState } from '../proto/protoTypes';
import {
  type BackdropTheme,
  type StageBackdropHandle,
  type StageLocationId,
  buildStageBackdrop,
} from './StageBackdropBuilder';
import { createProceduralPMREMEnvironment } from './env/EnvironmentLighting';
import { VfxManager } from './VfxManager';

export type QualityPreset = 'standard' | 'low';

export interface ProjectedAnchor {
  x: number;
  y: number;
  headY: number;
  footY?: number;
  visible: boolean;
}

const SQUAD_LINEUP_SLOTS: ReadonlyArray<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [-2.55, 0, -0.35], rotY: 0.22 },
  { pos: [-0.68, 0, 1.05], rotY: 0.06 },
  { pos: [1.05, 0, -0.78], rotY: -0.14 },
  { pos: [2.52, 0, 0.32], rotY: -0.25 },
];

export interface ArenaCallbacks {
  onUnitClick?: (unitId: string) => void;
  onUnitHover?: (unitId: string | null) => void;
  onProjectionsUpdated?: (anchors: Record<string, ProjectedAnchor>) => void;
}

export interface RenderDiagnostics {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  quality: QualityPreset;
  theme: BackdropTheme | StageLocationId;
  locationId: StageLocationId;
}

export interface OcclusionAuditRow {
  unitId: string;
  characterId: string;
  slotIndex: number;
  viewportPct: number;
  dithered: boolean;
}

/**
 * Primary 3D Arena & Living Environment Renderer (Tahap 4 Overhaul):
 * - Single DirectionalLight + HemisphereLight synchronized into Toon Shader v3 (REQ-REND-001)
 * - PCFSoftShadowMap (Standard) / blob contact shadow (Low) (REQ-REND-004)
 * - Selective UnrealBloomPass (threshold >= 1.05, strength <= 0.28) on Standard ONLY (REQ-REND-005)
 * - Grounded 3-layer environments for C0 (Title), C0b (Safehouse), and C1 (Axiom Yard) (REQ-REND-006)
 * - Per-frame Bayer 4x4 camera corridor dither (REQ-CAM-002)
 */
const CAS_SHARPEN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpness: { value: 0.26 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpness;
    varying vec2 vUv;
    void main() {
      vec2 stepUv = 1.0 / max(uResolution, vec2(1.0));
      vec4 center = texture2D(tDiffuse, vUv);
      vec3 c = center.rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, stepUv.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, stepUv.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(stepUv.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(stepUv.x, 0.0)).rgb;
      vec3 minC = min(c, min(min(n, s), min(e, w)));
      vec3 maxC = max(c, max(max(n, s), max(e, w)));
      // Contrast-adaptive weight prevents haloing on high-contrast ink outlines while crisping cloth/eye detail
      vec3 amp = clamp(min(minC, 1.0 - maxC) / max(maxC, vec3(0.001)), 0.0, 1.0);
      vec3 weight = -sqrt(amp) * (uSharpness * 0.25);
      vec3 sharpened = (c + (n + s + e + w) * weight) / (1.0 + 4.0 * weight);
      gl_FragColor = vec4(clamp(sharpened, 0.0, 1.0), center.a);
    }
  `,
};

export class ArenaScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  public readonly cameraRig: CameraRig;
  public readonly vfx: VfxManager;

  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private sharpenPass: ShaderPass | null = null;

  private readonly dirLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly localLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    flicker: boolean;
  }> = [];
  private pmremEnv: { texture: THREE.Texture; dispose: () => void } | null = null;
  private readonly backdrop: StageBackdropHandle;
  private readonly theme: BackdropTheme | StageLocationId;
  private readonly dustPoints: THREE.Points;
  private readonly dustGeo: THREE.BufferGeometry;
  private readonly dustMat: THREE.PointsMaterial;

  private readonly units = new Map<string, AnimeActorUnit>();
  private kaelenDirector: KaelenUltimateDirector | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly callbacks: ArenaCallbacks;

  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private speedMultiplier: 1 | 2 | 3 = 1;
  private quality: QualityPreset;
  private hitstopTimer = 0;
  private dimTarget = 1;
  private dimCurrent = 1;
  private hoveredUnitId: string | null = null;
  private projectionTick = 0;
  private baseKeyIntensity = 2.2;
  private baseHemiIntensity = 0.85;
  private disposed = false;

  // Scratch objects for corridor dither & projection
  private readonly tmpCamLook = new THREE.Vector3();
  private readonly tmpSegDir = new THREE.Vector3();
  private readonly tmpToActor = new THREE.Vector3();
  private readonly tmpClosest = new THREE.Vector3();
  private readonly tmpActorPos = new THREE.Vector3();
  private readonly tmpBox = new THREE.Box3();
  private readonly tmpCorner = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    callbacks: ArenaCallbacks = {},
    quality: QualityPreset = 'standard',
    backdropTheme: BackdropTheme | StageLocationId = 'C1',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = quality;
    this.theme = backdropTheme;

    this.scene = new THREE.Scene();

    // 1. Grounded 3-layer-depth architectural world (C0, C0b, C1-C8, draft_rift)
    this.backdrop = buildStageBackdrop(backdropTheme, quality === 'standard');
    this.scene.add(this.backdrop.group);
    const recipe = this.backdrop.recipe;
    const pal = this.backdrop.palette;
    this.scene.background = new THREE.Color(pal.fog);
    this.scene.fog = new THREE.Fog(pal.fog, pal.fogNear, pal.fogFar);

    // 2. Single motivated DirectionalLight + HemisphereLight (REQ-REND-001 & REQ-REND-004)
    this.baseKeyIntensity = pal.keyIntensity;
    this.baseHemiIntensity = recipe.hemiIntensity;
    this.dirLight = new THREE.DirectionalLight(pal.keyLight, pal.keyIntensity);
    this.dirLight.position.copy(this.backdrop.keyLightDir).multiplyScalar(18);
    this.dirLight.castShadow = quality === 'standard';
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 48;
    this.dirLight.shadow.camera.left = -13;
    this.dirLight.shadow.camera.right = 13;
    this.dirLight.shadow.camera.top = 11;
    this.dirLight.shadow.camera.bottom = -11;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, recipe.hemiIntensity);
    this.scene.add(this.hemiLight);

    // Optional motivated practical lights (e.g. C0b tungsten pendant & hearth, C3 vault braziers) on Standard
    if (recipe.localLights) {
      for (const spec of recipe.localLights) {
        const pt = new THREE.PointLight(spec.color, spec.intensity, spec.distance, spec.decay);
        pt.position.set(...spec.pos);
        pt.visible = quality === 'standard';
        this.scene.add(pt);
        this.localLights.push({
          light: pt,
          baseIntensity: spec.intensity,
          flicker: Boolean(spec.flicker),
        });
      }
    }

    syncSharedSceneLight({
      keyDir: this.backdrop.keyLightDir,
      keyColor: pal.keyLight,
      hemiSky: pal.hemiSky,
      hemiGround: pal.hemiGround,
      shadowTint: pal.shadowTint,
    });

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 165);
    this.cameraRig = new CameraRig(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: quality === 'standard',
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = recipe.exposure;
    this.renderer.shadowMap.enabled = quality === 'standard';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Procedural PMREM Sky IBL so wet puddles, canal water, bronze & steel catch authentic environment reflections
    this.pmremEnv = createProceduralPMREMEnvironment(this.renderer, recipe);
    this.scene.environment = this.pmremEnv.texture;
    this.scene.environmentIntensity = recipe.envIntensity;

    // 3. Selective Post-Processing (Standard preset ONLY; completely skipped on Low, REQ-REND-005)
    if (quality === 'standard') {
      this.setupPostProcessing(width, height);
    }

    // 4. Subtle non-neon atmospheric dust / ash motes calibrated per location
    const particleCount = recipe.dustCount;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.4 + Math.random() * 4.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 13;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: recipe.dustColor,
      size: 0.042,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.visible = quality === 'standard';
    this.scene.add(this.dustPoints);

    this.vfx = new VfxManager(this.scene);

    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }

    this.exposeDebugHook();

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private setupPostProcessing(width: number, height: number): void {
    this.disposePostProcessing();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rtW = Math.max(1, Math.floor(width * dpr));
    const rtH = Math.max(1, Math.floor(height * dpr));
    // WebGL2 4x MSAA render target eliminates jagged/soft composer output!
    const renderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: THREE.HalfFloatType,
      samples: this.renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    this.composerTarget = renderTarget;

    const composer = new EffectComposer(this.renderer, renderTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(this.scene, this.camera));

    // Selective emissive-only bloom (threshold >= 1.05, strength <= 0.30 per REQ-REND-005)
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.22,
      0.32,
      1.1,
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // Subtle Contrast-Adaptive Sharpen (CAS) for crisp anime texture/line clarity without halo ringing
    const sharpen = new ShaderPass(CAS_SHARPEN_SHADER);
    sharpen.uniforms.uResolution.value.set(rtW, rtH);
    composer.addPass(sharpen);

    this.composer = composer;
    this.bloomPass = bloom;
    this.sharpenPass = sharpen;
  }

  private disposePostProcessing(): void {
    if (this.sharpenPass) {
      this.sharpenPass.dispose();
      this.sharpenPass = null;
    }
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.composerTarget) {
      this.composerTarget.dispose();
      this.composerTarget = null;
    }
  }

  private exposeDebugHook(): void {
    if (typeof window === 'undefined') return;
    (window as unknown as Record<string, unknown>).__AIZN_SCENE__ = {
      getDiagnostics: () => this.getRenderDiagnostics(),
      isEnvironmentReady: () => this.backdrop.isReady(),
      areModelsReady: () =>
        this.backdrop.isReady() &&
        this.units.size > 0 &&
        Array.from(this.units.values()).every((u) => u.isModelReady()),
      measureTeamAOcclusion: () => this.measureTeamAOcclusion(),
      focusSlotOts: (slotIndex: number) => {
        const ally = Array.from(this.units.values()).find(
          (u) => u.team === 'teamA' && u.slotIndex === slotIndex,
        );
        const enemy = Array.from(this.units.values()).find((u) => u.team === 'teamB');
        if (ally) {
          this.cameraRig.focusOverShoulder(ally.homePosition, enemy?.homePosition ?? null, 'teamA');
          // Snap immediately for deterministic screenshot/measurement verification
          for (let i = 0; i < 60; i += 1) this.cameraRig.update(0.05);
          this.updateCorridorDither();
        }
      },
      setOverview: () => {
        this.cameraRig.setOverview();
        for (let i = 0; i < 60; i += 1) this.cameraRig.update(0.05);
      },
    };
  }

  public getRenderDiagnostics(): RenderDiagnostics {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      quality: this.quality,
      theme: this.theme,
      locationId: this.backdrop.locationId,
    };
  }

  public getRenderStats(): { drawCalls: number; triangles: number } {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  /**
   * Computes projected screen-space bounding-box viewport % for each living Team A actor
   * so automated Tahap 4 audits can verify REQ-CAM-001 (<= 12% occlusion).
   */
  public measureTeamAOcclusion(): { totalPct: number; rows: OcclusionAuditRow[] } {
    this.camera.updateMatrixWorld(true);
    const rows: OcclusionAuditRow[] = [];
    let totalPct = 0;

    for (const actor of this.units.values()) {
      if (actor.team !== 'teamA' || !actor.isAlive()) continue;
      actor.getApproxBoundingBox(this.tmpBox);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let visibleCorners = 0;

      const xs = [this.tmpBox.min.x, this.tmpBox.max.x];
      const ys = [this.tmpBox.min.y, this.tmpBox.max.y];
      const zs = [this.tmpBox.min.z, this.tmpBox.max.z];
      for (const x of xs) {
        for (const y of ys) {
          for (const z of zs) {
            this.tmpCorner.set(x, y, z).project(this.camera);
            if (this.tmpCorner.z >= -1 && this.tmpCorner.z <= 1) {
              visibleCorners += 1;
              const sx = (this.tmpCorner.x + 1) * 0.5;
              const sy = (1 - this.tmpCorner.y) * 0.5;
              minX = Math.min(minX, sx);
              maxX = Math.max(maxX, sx);
              minY = Math.min(minY, sy);
              maxY = Math.max(maxY, sy);
            }
          }
        }
      }

      let pct = 0;
      if (visibleCorners > 0) {
        const cx0 = Math.max(0, Math.min(1, minX));
        const cx1 = Math.max(0, Math.min(1, maxX));
        const cy0 = Math.max(0, Math.min(1, minY));
        const cy1 = Math.max(0, Math.min(1, maxY));
        pct = Math.max(0, (cx1 - cx0) * (cy1 - cy0)) * 100;
      }

      totalPct += pct;
      rows.push({
        unitId: actor.unitId,
        characterId: actor.characterId,
        slotIndex: actor.slotIndex,
        viewportPct: Number(pct.toFixed(2)),
        dithered: false,
      });
    }

    return { totalPct: Number(totalPct.toFixed(2)), rows };
  }

  public triggerCrossphaseFloorBridge(): void {
    this.backdrop.triggerSeamBridge();
  }

  public setSpeedMultiplier(mult: 1 | 2 | 3): void {
    this.speedMultiplier = mult;
  }

  public hasBlockyHero(unitId: string): boolean {
    return Boolean(this.units.get(unitId)?.getBlockyHero());
  }

  private ensureKaelenDirector(): KaelenUltimateDirector {
    if (!this.kaelenDirector) {
      this.kaelenDirector = new KaelenUltimateDirector(
        this.scene,
        this.camera,
        this.backdrop.group,
        this.dustPoints,
        (dim) => {
          this.dimTarget = dim;
          this.dimCurrent = dim;
        },
      );
    }
    return this.kaelenDirector;
  }

  public playKaelenUltimateSequence(params: {
    casterUnitId: string;
    primaryTargetUnitId: string;
    totalDamage: number;
    isCrit: boolean;
    reducedEffects: boolean;
    reduceFlash: boolean;
    onOverlay: (overlay: UltimateOverlayState | null) => void;
  }): Promise<void> {
    const caster = this.units.get(params.casterUnitId);
    const primaryTarget = this.units.get(params.primaryTargetUnitId);
    if (!caster || !primaryTarget || !caster.getBlockyHero()) {
      return Promise.resolve();
    }
    return this.ensureKaelenDirector().play({
      caster,
      primaryTarget,
      allActors: Array.from(this.units.values()),
      totalDamage: params.totalDamage,
      isCrit: params.isCrit,
      getSpeedMultiplier: () => this.speedMultiplier,
      reducedEffects: params.reducedEffects,
      reduceFlash: params.reduceFlash,
      onOverlay: params.onOverlay,
    });
  }

  public playKaelenSkillSequence(params: {
    casterUnitId: string;
    primaryTargetUnitId: string;
    totalDamage: number;
    isCrit: boolean;
    reducedEffects: boolean;
    reduceFlash: boolean;
    onOverlay: (overlay: UltimateOverlayState | null) => void;
  }): Promise<void> {
    const caster = this.units.get(params.casterUnitId);
    const primaryTarget = this.units.get(params.primaryTargetUnitId);
    if (!caster || !primaryTarget || !caster.getBlockyHero()) {
      return Promise.resolve();
    }
    return this.ensureKaelenDirector().playSkill({
      caster,
      primaryTarget,
      allActors: Array.from(this.units.values()),
      totalDamage: params.totalDamage,
      isCrit: params.isCrit,
      getSpeedMultiplier: () => this.speedMultiplier,
      reducedEffects: params.reducedEffects,
      reduceFlash: params.reduceFlash,
      onOverlay: params.onOverlay,
    });
  }

  public playTeamAVictoryPoses(): void {
    for (const actor of this.units.values()) {
      if (actor.team === 'teamA' && actor.isAlive()) {
        actor.playVictoryClip();
      }
    }
  }

  public setQuality(quality: QualityPreset): void {
    if (this.quality === quality) return;
    this.quality = quality;
    const isStandard = quality === 'standard';
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isStandard ? 2 : 1));
    this.renderer.shadowMap.enabled = isStandard;
    this.dirLight.castShadow = isStandard;
    this.dustPoints.visible = isStandard;
    this.backdrop.setQuality(isStandard);
    for (const entry of this.localLights) {
      entry.light.visible = isStandard;
    }

    if (isStandard) {
      this.setupPostProcessing(
        Math.max(1, this.container.clientWidth),
        Math.max(1, this.container.clientHeight),
      );
    } else {
      this.disposePostProcessing();
    }

    for (const actor of this.units.values()) {
      actor.setOutlinesEnabled(isStandard);
      actor.setShadowMode(isStandard);
    }
    this.handleResize();
  }

  public setUltimateBackdropDim(dimmed: boolean): void {
    this.dimTarget = dimmed ? 0.52 : 1.0;
  }

  public triggerHitstop(ms: number): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, ms / 1000);
  }

  public getUnit(unitId: string): AnimeActorUnit | undefined {
    return this.units.get(unitId);
  }

  public getUnitByCharacterId(characterId: string): AnimeActorUnit | undefined {
    for (const actor of this.units.values()) {
      if (actor.characterId === characterId) return actor;
    }
    return undefined;
  }

  public getAllUnits(): AnimeActorUnit[] {
    return Array.from(this.units.values());
  }

  public setShowcaseMode(): void {
    this.cameraRig.startShowcaseOrbit();
    // Arrange the 4 starter showcase heroes cleanly in a staggered semicircle facing camera-left
    const showcaseSlots: Array<{ pos: [number, number, number]; rotY: number }> = [
      { pos: [-0.95, 0, 1.05], rotY: 0.25 }, // Kaelen
      { pos: [0.55, 0, 1.45], rotY: -0.08 }, // Sera
      { pos: [2.05, 0, 0.9], rotY: -0.32 }, // Lyra
      { pos: [3.25, 0, 0.15], rotY: -0.46 }, // Dante
    ];
    let idx = 0;
    for (const actor of this.units.values()) {
      const slot = showcaseSlots[idx % showcaseSlots.length];
      actor.setCutsceneTransform(new THREE.Vector3(...slot.pos), slot.rotY);
      actor.setTacticalRingsHidden(true);
      idx += 1;
    }
  }

  public setSafehouseMode(activeCorner: SafehouseCorner = 'map_table'): void {
    this.cameraRig.focusSafehouseCorner(activeCorner);
    // Place the 4 active squad heroes at their natural Seam Safehouse corners
    const cornerPositions: Record<string, { pos: [number, number, number]; rotY: number }> = {
      kaelen: { pos: [-3.4, 0, -2.0], rotY: 0.55 },
      sera: { pos: [-2.15, 0, -1.6], rotY: 0.35 },
      lyra: { pos: [3.15, 0, -1.95], rotY: -0.5 },
      dante: { pos: [1.95, 0, -1.45], rotY: -0.35 },
      renji: { pos: [4.35, 0, 1.1], rotY: -1.1 },
      vespera: { pos: [3.9, 0, 1.85], rotY: -1.35 },
      mira: { pos: [-4.1, 0, -0.8], rotY: 0.8 },
      noel: { pos: [-2.8, 0, -0.4], rotY: 0.6 },
      isolde: { pos: [3.6, 0, -0.6], rotY: -0.8 },
      malakor: { pos: [2.4, 0, -2.5], rotY: -0.25 },
    };
    let fallbackIdx = 0;
    for (const actor of this.units.values()) {
      const preset = cornerPositions[actor.characterId];
      if (preset) {
        actor.setCutsceneTransform(new THREE.Vector3(...preset.pos), preset.rotY);
      } else {
        actor.setCutsceneTransform(
          new THREE.Vector3(-2.4 + fallbackIdx * 1.6, 0, -1.6),
          0,
        );
      }
      actor.setTacticalRingsHidden(true);
      fallbackIdx += 1;
    }
  }

  public focusSafehouseCorner(corner: SafehouseCorner): void {
    this.cameraRig.focusSafehouseCorner(corner);
  }

  /**
   * Positions all 4 squad members in staggered depth perspective across the open Safehouse deck.
   */
  public applySquadLineupFormation(): void {
    for (const actor of this.units.values()) {
      const slot = SQUAD_LINEUP_SLOTS[actor.slotIndex % SQUAD_LINEUP_SLOTS.length];
      actor.setCutsceneTransform(new THREE.Vector3(...slot.pos), slot.rotY);
      actor.setTacticalRingsHidden(true);
    }
  }

  public focusSquadLineup(instant = false): void {
    this.cameraRig.focusSquadLineup(instant);
  }

  public focusSquadSlot(slotIndex: number): void {
    const slot = SQUAD_LINEUP_SLOTS[slotIndex % SQUAD_LINEUP_SLOTS.length];
    this.cameraRig.focusSquadMember(new THREE.Vector3(...slot.pos));
  }

  public applyInteractiveCamera(params: {
    overviewForced: boolean;
    activeUnitId: string | null;
    activeTeam: TeamId;
    selectedTargetId: string | null;
    isFriendlyAction: boolean;
  }): void {
    if (params.overviewForced || !params.activeUnitId) {
      this.cameraRig.setOverview();
      return;
    }
    if (params.isFriendlyAction) {
      this.cameraRig.focusAllySupport(params.activeTeam);
      return;
    }
    const activeActor = this.units.get(params.activeUnitId);
    if (!activeActor) {
      this.cameraRig.setOverview();
      return;
    }
    const targetActor = params.selectedTargetId
      ? this.units.get(params.selectedTargetId)
      : undefined;
    this.cameraRig.focusOverShoulder(
      activeActor.homePosition,
      targetActor?.homePosition ?? null,
      params.activeTeam,
    );
  }

  public syncUnits(unitStates: readonly UnitState[], activeUnitId: string | null): void {
    const incomingIds = new Set(unitStates.map((u) => u.unitId));

    for (const [id, actor] of this.units.entries()) {
      if (!incomingIds.has(id)) {
        this.scene.remove(actor.group);
        actor.dispose();
        this.units.delete(id);
      }
    }

    const isStandard = this.quality === 'standard';
    for (const unit of unitStates) {
      let actor = this.units.get(unit.unitId);
      if (!actor) {
        actor = new AnimeActorUnit(unit, isStandard);
        actor.setShadowMode(isStandard);
        this.scene.add(actor.group);
        this.units.set(unit.unitId, actor);
      }
      actor.syncState(unit, unit.unitId === activeUnitId);
    }
  }

  public setTargetHighlights(
    validTargetIds: readonly string[],
    selectedTargetId: string | null,
  ): void {
    const validSet = new Set(validTargetIds);
    for (const [id, actor] of this.units.entries()) {
      actor.setTargetState(validSet.has(id), id === selectedTargetId);
    }
  }

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      const dpr = Math.min(window.devicePixelRatio || 1, this.quality === 'low' ? 1 : 2);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
      if (this.sharpenPass) {
        this.sharpenPass.uniforms.uResolution.value.set(
          Math.max(1, Math.floor(width * dpr)),
          Math.max(1, Math.floor(height * dpr)),
        );
      }
    }
  }

  private raycastUnit(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const actor of this.units.values()) {
      targets.push(...actor.getHitTargets());
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    for (const hit of hits) {
      const unitId = hit.object.userData.unitId as string | undefined;
      if (unitId) return unitId;
    }
    return null;
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const hitId = this.raycastUnit(e.clientX, e.clientY);
    if (hitId !== this.hoveredUnitId) {
      if (this.hoveredUnitId) {
        this.units.get(this.hoveredUnitId)?.setHovered(false);
      }
      this.hoveredUnitId = hitId;
      if (hitId) {
        this.units.get(hitId)?.setHovered(true);
      }
      this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'default';
      this.callbacks.onUnitHover?.(hitId);
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    const hitId = this.raycastUnit(e.clientX, e.clientY);
    if (hitId) {
      this.callbacks.onUnitClick?.(hitId);
    }
  };

  /**
   * Bayer 4x4 Screen-Door Dither pass (REQ-CAM-002):
   * Smoothly fades any actor intruding within 0.85m of the camera-to-lookAt corridor
   * or closer than 2.1m to the camera lens during interactive battle shots.
   */
  private updateCorridorDither(): void {
    const mode = this.cameraRig.getMode();
    if (mode === 'showcase_orbit' || mode === 'safehouse' || mode === 'cutscene') {
      for (const actor of this.units.values()) {
        actor.setCameraDither(1.0);
      }
      return;
    }

    const camPos = this.camera.position;
    this.cameraRig.getCurrentLookAt(this.tmpCamLook);
    this.tmpSegDir.subVectors(this.tmpCamLook, camPos);
    const segLen = Math.max(0.01, this.tmpSegDir.length());
    this.tmpSegDir.divideScalar(segLen);

    for (const actor of this.units.values()) {
      actor.getCenterWorldPosition(this.tmpActorPos);
      this.tmpToActor.subVectors(this.tmpActorPos, camPos);
      const distToCam = this.tmpToActor.length();
      const proj = this.tmpToActor.dot(this.tmpSegDir);

      let alpha = 1.0;
      if (proj > 0.25 && proj < segLen - 1.2) {
        this.tmpClosest.copy(camPos).addScaledVector(this.tmpSegDir, proj);
        const perpDist = this.tmpActorPos.distanceTo(this.tmpClosest);
        if (perpDist < 0.85) {
          alpha = Math.min(alpha, THREE.MathUtils.clamp((perpDist - 0.35) / 0.5, 0.22, 1.0));
        }
      }
      if (distToCam < 2.2) {
        alpha = Math.min(alpha, THREE.MathUtils.clamp((distToCam - 1.25) / 0.95, 0.2, 1.0));
      }
      actor.setCameraDither(alpha);
    }
  }

  private emitProjections(): void {
    if (!this.callbacks.onProjectionsUpdated) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    const anchors: Record<string, ProjectedAnchor> = {};
    const centerVec = new THREE.Vector3();
    const headVec = new THREE.Vector3();
    const footVec = new THREE.Vector3();

    for (const [id, actor] of this.units.entries()) {
      actor.getCenterWorldPosition(centerVec);
      actor.getHeadWorldPosition(headVec);
      footVec.set(actor.group.position.x, 0.04, actor.group.position.z);
      centerVec.project(this.camera);
      headVec.project(this.camera);
      footVec.project(this.camera);

      const visible = centerVec.z >= -1 && centerVec.z <= 1;
      anchors[id] = {
        x: (centerVec.x * 0.5 + 0.5) * width,
        y: (-centerVec.y * 0.5 + 0.5) * height,
        headY: (-headVec.y * 0.5 + 0.5) * height,
        footY: (-footVec.y * 0.5 + 0.5) * height,
        visible,
      };
    }

    this.callbacks.onProjectionsUpdated(anchors);
  }

  private readonly loop = (timestamp: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = timestamp;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this.cameraRig.update(rawDt);
      this.renderFrame();
      return;
    }

    const dt = rawDt * this.speedMultiplier;
    this.elapsed += dt;

    // Smooth lighting dim during Ultimate Cut-Ins
    this.dimCurrent = THREE.MathUtils.lerp(this.dimCurrent, this.dimTarget, Math.min(1, rawDt * 8));
    this.dirLight.intensity = this.baseKeyIntensity * this.dimCurrent;
    this.hemiLight.intensity = this.baseHemiIntensity * this.dimCurrent;
    for (let i = 0; i < this.localLights.length; i += 1) {
      const entry = this.localLights[i];
      const flick = entry.flicker
        ? 0.92 + Math.sin(this.elapsed * 8.4 + i * 2.3) * 0.08
        : 1.0;
      entry.light.intensity = entry.baseIntensity * flick * this.dimCurrent;
    }

    // Gentle ambient dust drift
    if (this.dustPoints.visible) {
      this.dustPoints.rotation.y = this.elapsed * 0.02;
    }

    this.backdrop.update(dt, this.elapsed);
    const cinematicOwnsCam = Boolean(this.kaelenDirector?.isActive());
    if (!cinematicOwnsCam) {
      this.cameraRig.update(rawDt);
      this.updateCorridorDither();
    }

    for (const actor of this.units.values()) {
      actor.update(dt, this.elapsed);
    }

    this.vfx.update(dt);
    this.renderFrame();

    this.projectionTick += 1;
    if (this.projectionTick % 2 === 0) {
      this.emitProjections();
    }
  };

  private renderFrame(): void {
    this.renderer.info.reset();
    if (this.composer && this.quality === 'standard') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.kaelenDirector?.dispose();
    this.kaelenDirector = null;
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);

    for (const actor of this.units.values()) {
      this.scene.remove(actor.group);
      actor.dispose();
    }
    this.units.clear();

    this.vfx.dispose();
    this.backdrop.dispose();
    if (this.pmremEnv) {
      this.scene.environment = null;
      this.pmremEnv.dispose();
      this.pmremEnv = null;
    }
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.disposePostProcessing();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
