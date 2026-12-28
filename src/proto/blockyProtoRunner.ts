import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { PALETTE } from '../data/palette';
import { syncSharedSceneLight } from '../scene/AnimeToonMaterial';
import { createProceduralPMREMEnvironment } from '../scene/env/EnvironmentLighting';
import { type LoadedActorModel, loadOptionalActorModel } from '../scene/ModelAssetLoader';
import {
  AXIOM_HORIZON_HEX,
  AXIOM_KEY_LIGHT_DIR,
  buildAxiomYardLookdev,
  createContactShadowBlob,
  getAxiomLookdevRecipe,
} from './axiomYardLookdev';
import {
  DOMAIN_BG_HEX,
  DOMAIN_FOG_HEX,
  createBallisticBlueprintDomain,
} from './ballisticDomain';
import { createKaelenAnimationClips } from './kaelenAnimations';
import { buildBlockyKaelenRig } from './kaelenBlockyRig';
import { type ProtoAudioCue, createProtoAudioEngine } from './protoAudio';
import {
  KAELEN_DUEL_POS,
  SKILL_DURATION,
  SKILL_TIMING,
  TARGET_DUEL_POS,
  ULTIMATE_DURATION,
  ULTIMATE_HITS,
  ULTIMATE_TIMING,
  computeCumulativeDamageAt,
  type KaelenClipName,
  type KaelenExpression,
  type ProtoActionKind,
  type ProtoCameraView,
  type ProtoCutInAnchors,
  type ProtoMetrics,
  type ProtoQuality,
  type ProtoRunnerHandle,
  type UltimateOverlayState,
} from './protoTypes';
import { createZeroPointRailgunVfx } from './zeroPointRailgunVfx';

interface CameraPose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

function createEmptyOverlay(): UltimateOverlayState {
  return {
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
}

/**
 * Blocky Prototype Runner v2:
 * - Blocky Kaelen v2 (<= 10 DC) with sculpted curved textured hair + articulated charging lever & folding barrel wings
 * - Brisk "Rail Trajectory" Skill (2.10s grounded in Axiom Yard C1)
 * - HSR-grade "Zero-Point Railgun" Ultimate (4.80s): 2D Blocky Splash Cut-In -> Macro Lever Rack ->
 *   Textured Hair & Eye Lock -> Ballistic Blueprint Void Domain Shift + Drop-Knee Braced Lunge ->
 *   5-frame Hit-Stop & 2-frame Anime Impact Frame -> Reality Shatter Back to Axiom Yard -> Barrel-Height Steam Settle!
 * - Supports 1x / 2x speed, instant Esc skip, Reduced FX mode, and deterministic scrubbing.
 */
export function createBlockyProtoRunner(
  container: HTMLElement,
  initialQuality: ProtoQuality,
  initialReduced: boolean,
  onOverlay: (overlay: UltimateOverlayState) => void,
): ProtoRunnerHandle {
  let quality: ProtoQuality = initialQuality;
  let reducedEffects = initialReduced;
  let reduceFlash = initialReduced;
  let speedMultiplier: 1 | 2 = 1;
  let disposed = false;
  let lastStudioAnchors: ProtoCutInAnchors | null = null;

  const scene = new THREE.Scene();
  const axiomBgColor = new THREE.Color(AXIOM_HORIZON_HEX);
  const domainBgColor = new THREE.Color(DOMAIN_BG_HEX);
  const axiomFog = new THREE.FogExp2(AXIOM_HORIZON_HEX, 0.0112);
  const domainFog = new THREE.FogExp2(DOMAIN_FOG_HEX, 0.022);

  scene.background = axiomBgColor.clone();
  scene.fog = axiomFog;

  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 180);

  const renderer = new THREE.WebGLRenderer({
    antialias: quality === 'standard',
    powerPreference: 'high-performance',
    alpha: true,
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'mobile' ? 1.25 : 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const c1Recipe = getAxiomLookdevRecipe();
  const pmremEnv = createProceduralPMREMEnvironment(renderer, c1Recipe);
  scene.environment = pmremEnv.texture;
  scene.environmentIntensity = 0.78;

  const baseKeyIntensity = 2.45;
  const baseHemiIntensity = 0.96;
  const dirLight = new THREE.DirectionalLight('#F4DEC0', baseKeyIntensity);
  dirLight.position.copy(AXIOM_KEY_LIGHT_DIR).multiplyScalar(24);
  dirLight.castShadow = true;
  const shadowSize = quality === 'mobile' ? 1024 : 2048;
  dirLight.shadow.mapSize.set(shadowSize, shadowSize);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 56;
  dirLight.shadow.camera.left = -13;
  dirLight.shadow.camera.right = 13;
  dirLight.shadow.camera.top = 10;
  dirLight.shadow.camera.bottom = -10;
  dirLight.shadow.bias = -0.0004;
  dirLight.shadow.normalBias = 0.025;
  scene.add(dirLight);

  const hemiLight = new THREE.HemisphereLight('#C2CFD8', '#4F6070', baseHemiIntensity);
  scene.add(hemiLight);

  const applyAxiomLighting = (dim = 1.0) => {
    dirLight.color.set('#F4DEC0');
    dirLight.intensity = baseKeyIntensity * dim;
    hemiLight.color.set('#C2CFD8');
    hemiLight.groundColor.set('#4F6070');
    hemiLight.intensity = baseHemiIntensity * dim;
    scene.environmentIntensity = 0.78 * dim;
    syncSharedSceneLight({
      keyDir: AXIOM_KEY_LIGHT_DIR,
      keyColor: '#F4DEC0',
      hemiSky: '#C2CFD8',
      hemiGround: '#4F6070',
      shadowTint: PALETTE.axiom.shadowTint,
    });
  };

  const applyDomainLighting = () => {
    // High-contrast Blueprint Void studio lighting: crisp ice-cyan key + bronze-slate underside bounce!
    dirLight.color.set('#DCF6FA');
    dirLight.intensity = 2.65;
    hemiLight.color.set('#58B6C8');
    hemiLight.groundColor.set('#3E342A');
    hemiLight.intensity = 0.86;
    scene.environmentIntensity = 0.42;
    syncSharedSceneLight({
      keyDir: new THREE.Vector3(0.42, 0.72, 0.55).normalize(),
      keyColor: '#DCF6FA',
      hemiSky: '#68D0DC',
      hemiGround: '#42382D',
      shadowTint: '#162840',
    });
  };

  applyAxiomLighting(1.0);

  // Selective HDR Post-Processing (Standard only)
  let composer: EffectComposer | null = null;
  let composerTarget: THREE.WebGLRenderTarget | null = null;
  let bloomPass: UnrealBloomPass | null = null;

  const disposeComposer = () => {
    bloomPass?.dispose();
    bloomPass = null;
    composer?.dispose();
    composer = null;
    composerTarget?.dispose();
    composerTarget = null;
  };

  const rebuildComposer = () => {
    disposeComposer();
    if (quality !== 'standard') return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rt = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    composerTarget = rt;
    const comp = new EffectComposer(renderer, rt);
    comp.setPixelRatio(dpr);
    comp.setSize(w, h);
    comp.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      reducedEffects ? 0.0 : 0.26,
      0.36,
      1.06,
    );
    comp.addPass(bloom);
    comp.addPass(new OutputPass());
    composer = comp;
    bloomPass = bloom;
  };
  rebuildComposer();

  // Worlds: Axiom Yard C1 (grounded) + Ballistic Blueprint Void (Ultimate Domain Shift)
  const env = buildAxiomYardLookdev(renderer, quality);
  scene.add(env.group);

  const domain = createBallisticBlueprintDomain();
  scene.add(domain.domainGroup);
  scene.add(domain.shatterGroup);

  let isDomainActive = false;
  const setDomainVisibility = (active: boolean) => {
    if (isDomainActive === active) return;
    isDomainActive = active;
    env.group.visible = !active;
    domain.domainGroup.visible = active;
    scene.background = active ? domainBgColor : axiomBgColor;
    scene.fog = active ? domainFog : axiomFog;
    if (active) {
      applyDomainLighting();
    } else {
      applyAxiomLighting(1.0);
    }
  };

  // Blocky Kaelen v2 Rig + Contact Shadow
  const kaelen = buildBlockyKaelenRig(true);
  kaelen.root.position.copy(KAELEN_DUEL_POS);
  kaelen.root.rotation.y = Math.PI / 2;
  scene.add(kaelen.root);

  const kaelenShadow = createContactShadowBlob(0.86);
  kaelenShadow.mesh.position.set(KAELEN_DUEL_POS.x, 0.012, KAELEN_DUEL_POS.z);
  scene.add(kaelenShadow.mesh);

  // AnimationMixer + 6 Non-Linear Keyframe Clips
  const kaelenMixer = new THREE.AnimationMixer(kaelen.root);
  const clipLibrary = createKaelenAnimationClips();
  const actions: Record<KaelenClipName, THREE.AnimationAction> = {
    idle: kaelenMixer.clipAction(clipLibrary.idle),
    ready: kaelenMixer.clipAction(clipLibrary.ready),
    skill: kaelenMixer.clipAction(clipLibrary.skill),
    ultimate: kaelenMixer.clipAction(clipLibrary.ultimate),
    hit: kaelenMixer.clipAction(clipLibrary.hit),
    victory: kaelenMixer.clipAction(clipLibrary.victory),
  };
  actions.skill.setLoop(THREE.LoopOnce, 1);
  actions.skill.clampWhenFinished = true;
  actions.ultimate.setLoop(THREE.LoopOnce, 1);
  actions.ultimate.clampWhenFinished = true;
  actions.hit.setLoop(THREE.LoopOnce, 1);
  actions.hit.clampWhenFinished = true;
  actions.victory.setLoop(THREE.LoopOnce, 1);
  actions.victory.clampWhenFinished = true;

  let activeClip: KaelenClipName = 'idle';
  actions.idle.reset().play();

  const playClip = (clip: KaelenClipName, fadeSec = 0.16) => {
    const nextAction = actions[clip];
    const prevAction = actions[activeClip];
    activeClip = clip;
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(fadeSec);
    }
    nextAction.reset().fadeIn(fadeSec).play();
  };

  // Mechanical Target: Hijacked Rail-Hound (.glb)
  let houndModel: LoadedActorModel | null = null;
  let houndMixer: THREE.AnimationMixer | null = null;
  let houndReady = false;
  const houndContainer = new THREE.Group();
  houndContainer.position.copy(TARGET_DUEL_POS);
  houndContainer.rotation.y = -Math.PI / 2;
  scene.add(houndContainer);

  const houndShadow = createContactShadowBlob(1.05);
  houndShadow.mesh.position.set(TARGET_DUEL_POS.x, 0.012, TARGET_DUEL_POS.z);
  scene.add(houndShadow.mesh);

  void loadOptionalActorModel('enemy_rail_hound', 'proto_rail_hound', 'axiom', true).then((loaded) => {
    if (disposed) {
      loaded?.disposables.forEach((d) => d.dispose());
      return;
    }
    if (loaded) {
      houndModel = loaded;
      const box = new THREE.Box3().setFromObject(loaded.root);
      const sizeY = Math.max(0.1, box.max.y - box.min.y);
      const scale = 1.48 / sizeY;
      loaded.root.scale.setScalar(scale);
      const scaledBox = new THREE.Box3().setFromObject(loaded.root);
      loaded.root.position.y = -scaledBox.min.y;
      houndContainer.add(loaded.root);

      if (loaded.clips.length > 0) {
        houndMixer = new THREE.AnimationMixer(loaded.root);
        const idleClip =
          loaded.clips.find((c) => c.name.toLowerCase().includes('idle')) ?? loaded.clips[0];
        houndMixer.clipAction(idleClip).play();
      }
    }
    houndReady = true;
  });

  // Choreographed VFX & 8-Cue Mastered Local WAV Audio Engine
  const railVfx = createZeroPointRailgunVfx();
  scene.add(railVfx.group);

  const audio = createProtoAudioEngine();
  void audio.preload();

  // Camera state
  let currentView: ProtoCameraView = 'battle';
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  let camFov = 38;
  let camTargetFov = 38;

  const getStaticViewPose = (view: ProtoCameraView): CameraPose => {
    switch (view) {
      case 'closeup':
        return {
          pos: new THREE.Vector3(KAELEN_DUEL_POS.x + 1.08, 1.66, KAELEN_DUEL_POS.z + 0.54),
          look: new THREE.Vector3(KAELEN_DUEL_POS.x + 0.02, 1.63, KAELEN_DUEL_POS.z),
          fov: 27,
        };
      case 'hero_34':
        return {
          pos: new THREE.Vector3(KAELEN_DUEL_POS.x + 2.25, 1.24, KAELEN_DUEL_POS.z + 2.05),
          look: new THREE.Vector3(KAELEN_DUEL_POS.x + 0.15, 0.96, KAELEN_DUEL_POS.z),
          fov: 34,
        };
      case 'ots':
        return {
          pos: new THREE.Vector3(KAELEN_DUEL_POS.x - 1.75, 1.68, KAELEN_DUEL_POS.z + 0.85),
          look: new THREE.Vector3(TARGET_DUEL_POS.x, 0.92, TARGET_DUEL_POS.z),
          fov: 34,
        };
      case 'overview':
        return {
          pos: new THREE.Vector3(0.0, 4.35, 9.4),
          look: new THREE.Vector3(0.0, 1.85, -10.5),
          fov: 40,
        };
      default:
        return {
          pos: new THREE.Vector3(-6.15, 2.24, 4.95),
          look: new THREE.Vector3(0.45, 1.35, -3.4),
          fov: 39,
        };
    }
  };

  const snapCamera = (pose: CameraPose) => {
    camPos.copy(pose.pos);
    camTargetPos.copy(pose.pos);
    camLook.copy(pose.look);
    camTargetLook.copy(pose.look);
    camFov = pose.fov;
    camTargetFov = pose.fov;
    camera.fov = camFov;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateProjectionMatrix();
  };

  snapCamera(getStaticViewPose('battle'));

  // Unified Action Playback State (supports 'skill' OR 'ultimate')
  let actionActive = false;
  let studioLocked = false;
  let studioTransparent = false;
  let clipScrubbed = false;
  let activeActionKind: ProtoActionKind = 'ultimate';
  let actionScrubbed = false;
  let actionTime = 0;
  let hitstopRemaining = 0;
  let hitstopTriggered = false;
  const firedCues = new Set<ProtoAudioCue>();
  let manualExpression: KaelenExpression = 'neutral';

  /** Resets all Kaelen bones to clean bind pose before authoring direct studio poses. */
  const resetKaelenToBindPose = () => {
    for (const a of Object.values(actions)) a.stop();
    kaelen.skeleton.pose();
    kaelen.root.position.copy(KAELEN_DUEL_POS);
    kaelen.root.rotation.set(0, Math.PI / 2, 0);
    kaelen.root.updateMatrixWorld(true);
  };

  // Metrics & FPS window
  let lastPerf = performance.now();
  let elapsed = 0;
  let fpsCurrent = 60;
  let fpsSum = 0;
  let fpsCount = 0;
  let fpsMin = 999;
  let peakDrawCalls = 0;
  let peakParticles = 0;
  let rafId = 0;

  const tmpMuzzle = new THREE.Vector3();
  const tmpLever = new THREE.Vector3();
  const tmpHead = new THREE.Vector3();
  const tmpLookAtTarget = new THREE.Vector3();

  /**
   * 1. SKILL STATE: "Rail Trajectory" (2.10s grounded tactical rail shot in Axiom Yard C1).
   */
  const applySkillStateAt = (t: number, dtForFace: number) => {
    setDomainVisibility(false);
    domain.shatterGroup.visible = false;

    actions.skill.enabled = true;
    actions.skill.setEffectiveWeight(1);
    actions.skill.time = THREE.MathUtils.clamp(t, 0, SKILL_DURATION);
    kaelenMixer.update(0);
    kaelen.groundFeetToFloor(0);

    const expr: KaelenExpression =
      t < SKILL_TIMING.fire ? 'focused' : t < SKILL_TIMING.recoil ? 'shout' : 'determined';
    kaelen.setExpression(expr);

    let charge = 0;
    if (t >= 0.08 && t < SKILL_TIMING.fire) {
      charge = THREE.MathUtils.clamp((t - 0.08) / 0.9, 0, 0.9);
    } else if (t >= SKILL_TIMING.fire && t < 1.45) {
      charge = 1.25;
    } else if (t >= 1.45) {
      charge = Math.max(0, 0.8 * (1 - (t - 1.45) / 0.65));
    }
    kaelen.setChargeLevel(charge);

    // Single Continuous Gameplay Battle Camera (ZERO jarring angle jumps!)
    // Smooth subtle FOV push on aim + crisp directional blast shake on fire (1.05s) & impact (1.13s)!
    const battlePose = getStaticViewPose('battle');
    const pose: CameraPose = {
      pos: battlePose.pos.clone(),
      look: battlePose.look.clone(),
      fov: battlePose.fov,
    };
    let shakeX = 0;
    let shakeY = 0;
    let beatLabel = 'Skill: Aim';
    let dimTarget = 0.92;

    if (t < SKILL_TIMING.fire) {
      const aimU = THREE.MathUtils.clamp(t / SKILL_TIMING.fire, 0, 1);
      const aimEase = aimU * aimU * (3 - 2 * aimU);
      beatLabel = t < SKILL_TIMING.aim ? '0.00s Skill Charge (Battle Cam)' : '0.55s Skill Lock (Battle Cam)';
      pose.pos.x += aimEase * (reducedEffects ? 0.06 : 0.24);
      pose.pos.y -= aimEase * (reducedEffects ? 0.02 : 0.06);
      pose.pos.z -= aimEase * (reducedEffects ? 0.05 : 0.18);
      pose.fov = THREE.MathUtils.lerp(battlePose.fov, reducedEffects ? 38.2 : 36.5, aimEase);
      dimTarget = THREE.MathUtils.lerp(0.95, 0.86, aimEase);
    } else if (t < SKILL_TIMING.recoil) {
      const fireAge = t - SKILL_TIMING.fire;
      const impAge = Math.max(0, t - SKILL_TIMING.impact);
      beatLabel = t < SKILL_TIMING.impact ? '1.05s Skill Fire + Muzzle Flash' : '1.13s Skill Impact (1,480)';
      const settleU = THREE.MathUtils.clamp(fireAge / (SKILL_TIMING.recoil - SKILL_TIMING.fire), 0, 1);
      // Slight recoil pushback along camera horizontal axis right as railgun discharges!
      const recoilKick = Math.exp(-fireAge * 9.5) * (reducedEffects ? 0.04 : 0.26);
      pose.pos.x += (1 - settleU) * 0.24 - recoilKick;
      pose.pos.y -= (1 - settleU) * 0.06;
      pose.pos.z -= (1 - settleU) * 0.18 - recoilKick * 0.35;
      pose.fov = THREE.MathUtils.lerp(reducedEffects ? 38.2 : 36.5, battlePose.fov - 0.5, settleU);
      dimTarget = THREE.MathUtils.lerp(0.84, 0.94, settleU);

      // Sharp directional fire shake (1.05 -> 1.24s) + heavy impact shake (1.13 -> 1.46s)
      if (fireAge < 0.2) {
        const fDecay = (1 - fireAge / 0.2) * (reducedEffects ? 0.03 : 0.22);
        shakeX += -Math.cos(fireAge * 92) * fDecay;
        shakeY += Math.sin(fireAge * 116) * fDecay * 0.58;
      }
      if (t >= SKILL_TIMING.impact && impAge < 0.34) {
        const iDecay = Math.exp(-impAge * 6.5) * (reducedEffects ? 0.04 : 0.28);
        shakeX += Math.sin(impAge * 104) * iDecay;
        shakeY += Math.cos(impAge * 128) * iDecay * 0.65;
      }
    } else {
      beatLabel = '1.65s Skill Recover';
      const u = THREE.MathUtils.clamp((t - SKILL_TIMING.recoil) / 0.45, 0, 1);
      pose.fov = THREE.MathUtils.lerp(battlePose.fov - 0.5, battlePose.fov, u);
      dimTarget = THREE.MathUtils.lerp(0.94, 1.0, u);
    }

    applyAxiomLighting(dimTarget);
    camera.position.set(pose.pos.x + shakeX, pose.pos.y + shakeY, pose.pos.z);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(pose.look);
    camera.updateMatrixWorld(true);

    // Heavy Enemy Hit Reaction (Rail-Hound jolted back +1.05m, front chassis pitched up, shudder, heavy drop!)
    if (t >= SKILL_TIMING.impact && t < 1.96) {
      const impAge = t - SKILL_TIMING.impact;
      const launch = impAge < 0.14 ? 1 - Math.pow(1 - impAge / 0.14, 3) : 1;
      const recover = impAge > 0.42 ? THREE.MathUtils.clamp((impAge - 0.42) / 0.41, 0, 1) : 0;
      const recEase = recover * recover * (3 - 2 * recover);
      const shoveDist = launch * (1 - recEase) * 1.24;
      const airArc = impAge < 0.42 ? Math.sin((impAge / 0.42) * Math.PI) * 0.29 : 0;
      const landBounce =
        impAge >= 0.42 && impAge < 0.58
          ? Math.sin(((impAge - 0.42) / 0.16) * Math.PI) * 0.05
          : 0;
      const shudder = impAge < 0.26 ? Math.sin(impAge * 138) * 0.08 * (1 - impAge / 0.26) : 0;
      const pitchUp = launch * (1 - Math.min(1, Math.max(0, (impAge - 0.24) / 0.36))) * 0.42;

      houndContainer.position.set(
        TARGET_DUEL_POS.x + shoveDist + shudder,
        TARGET_DUEL_POS.y + airArc + landBounce,
        TARGET_DUEL_POS.z + shudder * 0.45,
      );
      houndContainer.rotation.z = -pitchUp;
      houndShadow.mesh.position.set(houndContainer.position.x, 0.012, houndContainer.position.z);
      const flash = impAge < 0.16 ? 1 - impAge / 0.16 : 0;
      houndModel?.toonMaterials.forEach((m) => m.setHitFlash(flash));
    } else {
      houndContainer.position.copy(TARGET_DUEL_POS);
      houndContainer.rotation.z = 0;
      houndShadow.mesh.position.set(TARGET_DUEL_POS.x, 0.012, TARGET_DUEL_POS.z);
      houndModel?.toonMaterials.forEach((m) => m.setHitFlash(0));
    }

    const lookTarget = TARGET_DUEL_POS.clone().setY(0.95);
    kaelen.updateLookAndToon(dtForFace, elapsed, lookTarget, false);
    kaelen.getMuzzleWorldPosition(tmpMuzzle);
    kaelen.getLeverWorldPosition(tmpLever);
    railVfx.updateAtTime('skill', t, KAELEN_DUEL_POS, tmpMuzzle, tmpLever, houndContainer.position, reducedEffects);

    // Project staggered Rail-Hound head position so Skill damage popup locks cleanly above enemy in Battle Cam!
    const popupWorld = houndContainer.position.clone().add(new THREE.Vector3(0, 1.55, 0));
    const popupNdc = popupWorld.project(camera);
    const popupScreenX = THREE.MathUtils.clamp((popupNdc.x + 1) * 0.5, 0.55, 0.86);
    const popupScreenY = THREE.MathUtils.clamp((1 - popupNdc.y) * 0.5, 0.22, 0.52);

    const flashAlpha =
      !reducedEffects && t >= SKILL_TIMING.fire && t < SKILL_TIMING.fire + 0.04
        ? 0.32 * (1 - (t - SKILL_TIMING.fire) / 0.04)
        : 0;
    const damageActive = t >= SKILL_TIMING.impact && t < 1.82;

    onOverlay({
      active: true,
      actionKind: 'skill',
      beatLabel,
      timeSec: t,
      domainActive: false,
      flashAlpha: reduceFlash || reducedEffects ? 0 : flashAlpha,
      flashColor: 'teal',
      impactFrameAlpha: 0,
      domainShutterAlpha: 0,
      speedLinesAlpha: !reducedEffects && t >= SKILL_TIMING.fire && t < 1.32 ? 0.52 * (1 - (t - SKILL_TIMING.fire) / 0.27) : 0,
      vignetteAlpha: 0.14,
      splashCutIn: null,
      cutInTitle: null,
      cutInTag: null,
      damagePopup: damageActive
        ? {
            text: '1,480',
            subtext: 'VECTOR LOCK +1',
            progress: THREE.MathUtils.clamp((t - SKILL_TIMING.impact) / 0.68, 0, 1),
            screenX: popupScreenX,
            screenY: popupScreenY,
            tier: 'skill',
          }
        : null,
      totalBanner: null,
    });
  };

  /**
   * 2. ULTIMATE v2.2 STATE: "Zero-Point Railgun" (7.35s Strictly Sequenced 2-Phase Choreography!):
   * - Phase A (0.00 - 1.15s): 100% opaque 3D-Blocky Splash Art Cut-In finishes completely BEFORE 3D scene advances!
   * - Phase B (1.15 - 7.35s): Grounded 3D Ultimate sequence (Lever Rack -> Crane Eye-Lock -> Iris Wipe ->
   *   Ballistic Blueprint Void Drop-Knee Lunge -> Impact Frame & Mega Beam -> Reality Shatter -> Cool Settle).
   */
  const applyUltimateStateAt = (t: number, dtForFace: number) => {
    const smoothstep = (x: number) => {
      const c = THREE.MathUtils.clamp(x, 0, 1);
      return c * c * (3 - 2 * c);
    };

    const splashActive = t < ULTIMATE_TIMING.splashEnd;

    // Domain Shift swaps invisibly at exact apex (3.05s) of full-opacity Iris Wipe, exits at 5.80s flash bridge!
    const domainOn = !splashActive && t >= ULTIMATE_TIMING.domainEnter && t < ULTIMATE_TIMING.domainShatter;
    setDomainVisibility(domainOn);

    // Phase A holds 3D animation strictly at t = 0 until Splash finishes 100% at t = 1.15s!
    actions.ultimate.enabled = true;
    actions.ultimate.setEffectiveWeight(1);
    actions.ultimate.time = splashActive ? 0 : THREE.MathUtils.clamp(t, 0, ULTIMATE_DURATION);
    kaelenMixer.update(0);
    kaelen.groundFeetToFloor(0);

    kaelen.getHeadWorldPosition(tmpHead);
    kaelen.getLeverWorldPosition(tmpLever);
    kaelen.getMuzzleWorldPosition(tmpMuzzle);

    // 1. Expression & Eye Gaze per Beat
    let expr: KaelenExpression = 'focused';
    let lookTarget: THREE.Vector3 = TARGET_DUEL_POS.clone().setY(0.95);
    if (t < ULTIMATE_TIMING.eyeLock) {
      expr = 'focused';
      lookTarget = tmpLever.clone();
    } else if (t < ULTIMATE_TIMING.domainEnter) {
      expr = t >= 2.4 ? 'smirk' : 'focused';
      lookTarget = camera.position.clone();
    } else if (t < ULTIMATE_TIMING.fire) {
      expr = 'determined';
    } else if (t < ULTIMATE_TIMING.recoil) {
      expr = 'shout';
    } else {
      expr = t >= 6.85 ? 'smirk' : 'determined';
    }
    kaelen.setExpression(expr);

    // 2. Railgun Overclock Condenser HDR Glow
    let charge = 0;
    if (t >= 1.68 && t < ULTIMATE_TIMING.domainEnter) {
      charge = THREE.MathUtils.clamp((t - 1.68) / 0.58, 0, 0.9);
    } else if (t >= ULTIMATE_TIMING.domainEnter && t < ULTIMATE_TIMING.fire) {
      charge = 0.9 + THREE.MathUtils.clamp((t - ULTIMATE_TIMING.domainEnter) / 1.15, 0, 0.7);
    } else if (t >= ULTIMATE_TIMING.fire && t < ULTIMATE_TIMING.domainShatter) {
      charge = 1.85;
    } else if (t >= ULTIMATE_TIMING.domainShatter) {
      charge = Math.max(0, 1.15 * (1 - (t - ULTIMATE_TIMING.domainShatter) / 1.25));
    }
    kaelen.setChargeLevel(charge);

    // 3. Smooth Continuous Camera Choreography (Phase B begins cleanly at leverStartPos right at 1.15s!)
    const pose: CameraPose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 32 };
    let shakeMag = 0;
    let beatLabel = '0.00s Splash Art Intro';
    let axiomDim = 0.56;

    // v2.4 Clean Charging Close-Up framing: BOTH Kaelen's face/eyes AND the racking lever + glowing open core read clearly!
    const leverStartPos = new THREE.Vector3(tmpHead.x + 1.34, tmpHead.y - 0.06, tmpHead.z - 0.94);
    const leverEndPos = new THREE.Vector3(tmpHead.x + 1.44, tmpHead.y - 0.08, tmpHead.z - 0.98);
    const leverStartLook = new THREE.Vector3(tmpHead.x + 0.16, tmpHead.y - 0.14, tmpHead.z + 0.04);
    const leverEndLook = new THREE.Vector3(tmpHead.x + 0.2, tmpHead.y - 0.16, tmpHead.z + 0.04);
    const eyeLockPos = new THREE.Vector3(tmpHead.x + 0.94, tmpHead.y + 0.02, tmpHead.z - 0.28);
    const eyeLockLook = new THREE.Vector3(tmpHead.x + 0.02, tmpHead.y + 0.01, tmpHead.z);

    if (splashActive) {
      // Phase A (0.00 - 1.15s): Opaque Splash Art plays cleanly; 3D camera waits poised at exact frame 0!
      beatLabel = '0.00s 3D Blocky Splash Cut-In';
      pose.pos.copy(leverStartPos);
      pose.look.copy(leverStartLook);
      pose.fov = 32;
      axiomDim = 0.56;
    } else if (t < ULTIMATE_TIMING.eyeLock) {
      // Beat 2a (1.15 - 2.05s): Tactile Lever Rack & Barrel Wings Unfold (eyes + open glowing core both in frame!)
      beatLabel = t < 1.72 ? '1.15s Tactile Lever Rack' : '1.72s Barrel Wings Unfold';
      const u = smoothstep(
        (t - ULTIMATE_TIMING.leverCloseup) / (ULTIMATE_TIMING.eyeLock - ULTIMATE_TIMING.leverCloseup),
      );
      pose.pos.lerpVectors(leverStartPos, leverEndPos, u);
      pose.look.lerpVectors(leverStartLook, leverEndLook, u);
      pose.fov = THREE.MathUtils.lerp(32, 34, u);
      axiomDim = 0.6;
      if (t >= 1.68 && t < 1.82) {
        shakeMag = (reducedEffects ? 0.01 : 0.06) * (1 - (t - 1.68) / 0.14);
      }
    } else if (t < ULTIMATE_TIMING.domainEnter) {
      // Beat 2b (2.05 - 3.05s): Continuous Crane Glide from charging close-up straight into Eye-Lock Smirk!
      beatLabel = '2.05s Continuous Crane to Eye-Lock';
      const u = smoothstep(
        (t - ULTIMATE_TIMING.eyeLock) / (ULTIMATE_TIMING.domainEnter - ULTIMATE_TIMING.eyeLock),
      );
      const glide = smoothstep(Math.min(1, u * 1.42));
      const push = reducedEffects ? 0 : Math.max(0, u - 0.52) * 0.24;
      pose.pos.lerpVectors(leverEndPos, eyeLockPos, glide);
      pose.pos.x -= push;
      pose.look.lerpVectors(leverEndLook, eyeLockLook, glide);
      pose.fov = THREE.MathUtils.lerp(34, 25, glide) - (reducedEffects ? 0 : Math.max(0, u - 0.58) * 2.0);
      axiomDim = THREE.MathUtils.lerp(0.6, 0.44, glide);
    } else if (t < ULTIMATE_TIMING.impactDomain) {
      // Beat 3 & 4a (3.05 - 4.72s): Continuous Orbit around Grounded Drop-Knee Lunge -> Corridor OTS Lock!
      beatLabel =
        t < ULTIMATE_TIMING.aimCorridor
          ? '3.05s Domain Shift: Drop-Knee Lunge'
          : t < ULTIMATE_TIMING.fire
            ? '4.00s Continuous Arc to Corridor OTS'
            : '4.55s Impact Frame + Mega Rail Beam';

      const lungePosA = new THREE.Vector3(KAELEN_DUEL_POS.x - 2.45, 0.98, KAELEN_DUEL_POS.z + 3.25);
      const lungePosB = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.98, 1.16, KAELEN_DUEL_POS.z + 2.35);
      const otsPosA = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.52, 1.38, KAELEN_DUEL_POS.z + 0.68);
      const otsPosB = new THREE.Vector3(KAELEN_DUEL_POS.x - 1.18, 1.38, KAELEN_DUEL_POS.z + 0.58);

      const lungeLook = new THREE.Vector3(KAELEN_DUEL_POS.x + 2.2, 1.04, KAELEN_DUEL_POS.z);
      const otsLook = new THREE.Vector3(TARGET_DUEL_POS.x, 0.92, TARGET_DUEL_POS.z);

      if (t < ULTIMATE_TIMING.aimCorridor) {
        const u = smoothstep(
          (t - ULTIMATE_TIMING.domainEnter) / (ULTIMATE_TIMING.aimCorridor - ULTIMATE_TIMING.domainEnter),
        );
        if (u < 0.62) {
          const v = smoothstep(u / 0.62);
          pose.pos.lerpVectors(lungePosA, lungePosB, v);
          pose.look.copy(lungeLook);
          pose.fov = THREE.MathUtils.lerp(42, 38, v);
        } else {
          const v = smoothstep((u - 0.62) / 0.38);
          pose.pos.lerpVectors(lungePosB, otsPosA, v);
          pose.look.lerpVectors(lungeLook, otsLook, v);
          pose.fov = THREE.MathUtils.lerp(38, 35, v);
        }
        if (t < ULTIMATE_TIMING.domainEnter + 0.2) {
          shakeMag = (reducedEffects ? 0.015 : 0.12) * (1 - (t - ULTIMATE_TIMING.domainEnter) / 0.2);
        }
      } else {
        const u = smoothstep(
          (t - ULTIMATE_TIMING.aimCorridor) / (ULTIMATE_TIMING.fire - ULTIMATE_TIMING.aimCorridor),
        );
        pose.pos.lerpVectors(otsPosA, reducedEffects ? otsPosA : otsPosB, u);
        pose.look.copy(otsLook);
        pose.fov = 35 - (reducedEffects ? 0 : u * 5.0);
        if (t >= ULTIMATE_TIMING.fire) {
          shakeMag = reducedEffects ? 0.03 : 0.26;
        }
      }
    } else if (t < ULTIMATE_TIMING.domainShatter) {
      // Beat 4b (4.72 - 5.80s): Cut-on-Flash Cross-Axis Blast inside Blueprint Void!
      beatLabel = '4.72s Blueprint Blast (Multi-Hit)';
      const u = smoothstep(
        (t - ULTIMATE_TIMING.impactDomain) / (ULTIMATE_TIMING.domainShatter - ULTIMATE_TIMING.impactDomain),
      );
      pose.pos.set(
        THREE.MathUtils.lerp(0.35, 1.75, u),
        THREE.MathUtils.lerp(2.45, 2.1, u),
        THREE.MathUtils.lerp(-6.15, -4.95, u),
      );
      pose.look.set(TARGET_DUEL_POS.x - 0.35, 0.96, TARGET_DUEL_POS.z);
      pose.fov = THREE.MathUtils.lerp(38, 33, u);
      shakeMag = (reducedEffects ? 0.02 : 0.16) * (1 - u * 0.55);
    } else if (t < ULTIMATE_TIMING.recoil) {
      // Beat 5a (5.80 - 6.45s): Full-Bridge Reality Shatter Back to Axiom Yard (4,920 Finisher)!
      beatLabel = '5.80s Reality Shatter (4,920 Finisher)';
      const u = smoothstep(
        (t - ULTIMATE_TIMING.domainShatter) / (ULTIMATE_TIMING.recoil - ULTIMATE_TIMING.domainShatter),
      );
      pose.pos.set(
        THREE.MathUtils.lerp(0.45, 1.45, u),
        THREE.MathUtils.lerp(2.2, 1.72, u),
        THREE.MathUtils.lerp(4.35, 3.25, u),
      );
      pose.look.set(TARGET_DUEL_POS.x + 0.1, 0.92, TARGET_DUEL_POS.z);
      pose.fov = THREE.MathUtils.lerp(40, 34, u);
      axiomDim = 0.72;
      shakeMag = (reducedEffects ? 0.035 : 0.32) * (1 - u);
    } else {
      // Beat 5b (6.45 - 7.35s): Cool Settle + Wings Fold + Smooth Glide back into Battle Cam!
      beatLabel = t < 7.0 ? '6.45s Wings Fold + Barrel Steam' : '7.35s Smooth Return to Battle';
      const u = THREE.MathUtils.clamp(
        (t - ULTIMATE_TIMING.recoil) / (ULTIMATE_DURATION - ULTIMATE_TIMING.recoil),
        0,
        1,
      );
      const settlePos = new THREE.Vector3(KAELEN_DUEL_POS.x + 2.45, 1.24, KAELEN_DUEL_POS.z + 2.05);
      const settleLook = new THREE.Vector3(KAELEN_DUEL_POS.x + 0.42, 1.18, KAELEN_DUEL_POS.z);
      const battlePose = getStaticViewPose(currentView);
      if (u < 0.62) {
        const v = smoothstep(u / 0.62);
        pose.pos.set(
          THREE.MathUtils.lerp(settlePos.x - 0.18, settlePos.x + 0.18, v),
          THREE.MathUtils.lerp(1.2, 1.28, v),
          THREE.MathUtils.lerp(settlePos.z - 0.15, settlePos.z + 0.18, v),
        );
        pose.look.copy(settleLook);
        pose.fov = 34;
        axiomDim = THREE.MathUtils.lerp(0.8, 1.0, v);
      } else {
        const v = smoothstep((u - 0.62) / 0.38);
        const endSettlePos = new THREE.Vector3(settlePos.x + 0.18, 1.28, settlePos.z + 0.18);
        pose.pos.lerpVectors(endSettlePos, battlePose.pos, v);
        pose.look.lerpVectors(settleLook, battlePose.look, v);
        pose.fov = THREE.MathUtils.lerp(34, battlePose.fov, v);
        axiomDim = 1.0;
      }
    }

    if (!domainOn) {
      applyAxiomLighting(axiomDim);
    }

    if (domainOn) {
      const domElapsed = t - ULTIMATE_TIMING.domainEnter;
      const conv = THREE.MathUtils.clamp(
        (t - (ULTIMATE_TIMING.aimCorridor - 0.1)) / (ULTIMATE_TIMING.fire - (ULTIMATE_TIMING.aimCorridor - 0.1)),
        0,
        1,
      );
      domain.updateDomain(domElapsed, conv, KAELEN_DUEL_POS, TARGET_DUEL_POS, reducedEffects);
      domain.shatterGroup.visible = false;
    } else if (t >= ULTIMATE_TIMING.domainShatter) {
      domain.updateShatter(
        t - ULTIMATE_TIMING.domainShatter,
        TARGET_DUEL_POS.clone().add(new THREE.Vector3(-1.2, 0.3, 0)),
        reducedEffects,
      );
    } else {
      domain.shatterGroup.visible = false;
    }

    const shakeX = shakeMag > 0 ? Math.sin(t * 97.0) * shakeMag : 0;
    const shakeY = shakeMag > 0 ? Math.cos(t * 113.0) * shakeMag * 0.8 : 0;
    camera.position.set(pose.pos.x + shakeX, pose.pos.y + shakeY, pose.pos.z);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(pose.look);

    // 4. Enemy Rail-Hound Multi-Hit Vibrate & Reality-Shatter Knockback
    if (t >= ULTIMATE_TIMING.impactDomain && t < ULTIMATE_TIMING.domainShatter) {
      const vibAge = t - ULTIMATE_TIMING.impactDomain;
      const vib = Math.sin(vibAge * 58) * 0.14;
      houndContainer.position.set(TARGET_DUEL_POS.x + 0.36 + vib, TARGET_DUEL_POS.y + 0.08, TARGET_DUEL_POS.z);
      houndContainer.rotation.z = -0.16;
      const pulse = (Math.sin(vibAge * 24) * 0.5 + 0.5) * 0.72;
      houndModel?.toonMaterials.forEach((m) => m.setHitFlash(pulse));
    } else if (t >= ULTIMATE_TIMING.domainShatter && t < 6.95) {
      const impAge = t - ULTIMATE_TIMING.domainShatter;
      const knock = Math.sin(Math.min(1, impAge / 0.48) * Math.PI) * Math.exp(-impAge * 2.2);
      houndContainer.position.set(
        TARGET_DUEL_POS.x + knock * 1.12,
        TARGET_DUEL_POS.y + knock * 0.24,
        TARGET_DUEL_POS.z,
      );
      houndContainer.rotation.z = -knock * 0.32;
      const flash = impAge < 0.18 ? 1 - impAge / 0.18 : 0;
      houndModel?.toonMaterials.forEach((m) => m.setHitFlash(flash));
    } else {
      houndContainer.position.copy(TARGET_DUEL_POS);
      houndContainer.rotation.z = 0;
      houndModel?.toonMaterials.forEach((m) => m.setHitFlash(0));
    }

    // 5. Update Kaelen face/toon + VFX (VFX stays clear during Phase A Splash!)
    kaelen.updateLookAndToon(dtForFace, elapsed, lookTarget, false);
    if (splashActive) {
      railVfx.reset();
    } else {
      railVfx.updateAtTime('ultimate', t, KAELEN_DUEL_POS, tmpMuzzle, tmpLever, TARGET_DUEL_POS, reducedEffects);
    }

    // 6. Emit Clean Overlay State (Phase A Frame-Breakout Cut-In -> Teal Flash -> Phase B 3D Cinema!)
    const softFlash = reduceFlash || reducedEffects;

    let impactFrameAlpha = 0;
    if (!softFlash && t >= ULTIMATE_TIMING.fire && t < ULTIMATE_TIMING.fire + 0.085) {
      impactFrameAlpha = 1.0 - (t - ULTIMATE_TIMING.fire) / 0.085;
    }

    // FULL-OPACITY Iris Aperture Wipe (2.90s -> 3.20s, peaking at 1.00 right at 3.05s!)
    let domainShutterAlpha = 0;
    const wipeHalf = 0.15;
    const distToEnter = Math.abs(t - ULTIMATE_TIMING.domainEnter);
    if (!splashActive && distToEnter < wipeHalf) {
      domainShutterAlpha = Math.pow(1 - distToEnter / wipeHalf, 0.65);
    }

    // Brief 2-3 frame (~0.05s) TEAL Flash bridging Cut-In exit (1.11-1.16s) + Shatter/Impact flashes!
    // Never harsh full-white during Cut-In; Reduce Flash swaps to a gentle dark-teal fade.
    let flashAlpha = 0;
    let flashColor: UltimateOverlayState['flashColor'] = 'teal';
    if (t >= ULTIMATE_TIMING.cutInFlashStart && t < ULTIMATE_TIMING.splashEnd + 0.055) {
      const peakAt = ULTIMATE_TIMING.splashEnd;
      const dist = t < peakAt ? (peakAt - t) / 0.04 : (t - peakAt) / 0.055;
      const env = Math.max(0, 1 - dist);
      flashColor = softFlash ? 'dark_teal' : 'teal';
      flashAlpha = (softFlash ? 0.52 : 0.88) * env;
    } else if (!splashActive && Math.abs(t - ULTIMATE_TIMING.domainShatter) < 0.09) {
      const fNorm = 1 - Math.abs(t - ULTIMATE_TIMING.domainShatter) / 0.09;
      flashColor = softFlash ? 'dark_teal' : 'teal';
      flashAlpha = (softFlash ? 0.34 : 0.76) * fNorm;
    } else if (!softFlash && !splashActive && t >= ULTIMATE_TIMING.impactDomain - 0.025 && t < ULTIMATE_TIMING.impactDomain + 0.045) {
      flashColor = 'teal';
      flashAlpha = 0.38 * (1 - Math.abs(t - ULTIMATE_TIMING.impactDomain) / 0.045);
    }

    let speedLinesAlpha = 0;
    if (!reducedEffects && !splashActive) {
      if (t >= ULTIMATE_TIMING.eyeLock + 0.28 && t < ULTIMATE_TIMING.domainEnter) {
        speedLinesAlpha = 0.52;
      } else if (t >= ULTIMATE_TIMING.fire && t < 5.45) {
        speedLinesAlpha = 0.72 * (1 - (t - ULTIMATE_TIMING.fire) / 0.9);
      }
    }

    // 4-Hit Multi-Tick Damage Popups (860 -> 920 -> 1,060 -> 4,620 CRITICAL = 7,460!)
    let damagePopup: UltimateOverlayState['damagePopup'] = null;
    for (const hit of ULTIMATE_HITS) {
      if (t >= hit.at && t < hit.endAt) {
        damagePopup = {
          text: hit.damage.toLocaleString('en-US'),
          subtext: hit.subtext,
          progress: THREE.MathUtils.clamp((t - hit.at) / Math.max(0.05, hit.endAt - hit.at), 0, 1),
          screenX: hit.screenX,
          screenY: hit.screenY,
          tier: hit.tier,
        };
        break;
      }
    }

    // Cumulative Smoothly Rolling Total Damage Banner (climbs live from Hit 1 at 4.74s through 7,460!)
    const cumDmg = computeCumulativeDamageAt(t);

    onOverlay({
      active: true,
      actionKind: 'ultimate',
      beatLabel,
      timeSec: t,
      domainActive: domainOn,
      flashAlpha,
      flashColor,
      impactFrameAlpha,
      domainShutterAlpha,
      speedLinesAlpha,
      vignetteAlpha: splashActive ? 0 : domainOn ? 0.4 : t < 6.95 ? 0.28 : 0.08,
      splashCutIn: splashActive
        ? {
            progress: THREE.MathUtils.clamp(t / ULTIMATE_TIMING.splashEnd, 0, 1),
            timeSec: t,
            title: 'ZERO-POINT RAILGUN',
          }
        : null,
      cutInTitle: null,
      cutInTag: null,
      damagePopup,
      totalBanner: cumDmg.active
        ? {
            amount: cumDmg.formatted,
            rawValue: cumDmg.displayValue,
            label: cumDmg.hitCount > 1 ? `TOTAL DAMAGE · ${cumDmg.hitCount} HITS` : 'TOTAL DAMAGE · 1 HIT',
            hitCount: cumDmg.hitCount,
            progress: cumDmg.appearProgress,
            pulse: cumDmg.pulse,
          }
        : null,
    });
  };

  const finishAction = () => {
    actionActive = false;
    actionScrubbed = false;
    actionTime = 0;
    hitstopRemaining = 0;
    hitstopTriggered = false;
    firedCues.clear();
    audio.stopAll();
    railVfx.reset();
    domain.reset();
    setDomainVisibility(false);
    kaelen.setChargeLevel(0);
    kaelen.setExpression('determined');
    manualExpression = 'determined';
    houndContainer.position.copy(TARGET_DUEL_POS);
    houndContainer.rotation.z = 0;
    houndModel?.toonMaterials.forEach((m) => m.setHitFlash(0));
    applyAxiomLighting(1.0);
    playClip('idle', 0.25);
    const viewPose = getStaticViewPose(currentView);
    camPos.copy(camera.position);
    camTargetPos.copy(viewPose.pos);
    camTargetLook.copy(viewPose.look);
    camFov = camera.fov;
    camTargetFov = viewPose.fov;
    onOverlay(createEmptyOverlay());
  };

  const triggerAudioCueOnce = (cue: ProtoAudioCue) => {
    if (firedCues.has(cue)) return;
    firedCues.add(cue);
    audio.playCue(cue, reducedEffects ? 0.65 : 0.9);
  };

  const renderFrame = () => {
    renderer.info.reset();
    if (studioLocked && studioTransparent) {
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);
    } else if (composer && quality === 'standard') {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    const calls = renderer.info.render.calls;
    const ptc = railVfx.getActiveParticleCount() + domain.getActiveParticleCount();
    peakDrawCalls = Math.max(peakDrawCalls, calls);
    peakParticles = Math.max(peakParticles, ptc);
  };

  const handleResize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, quality === 'mobile' ? 1.25 : 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    if (composer) {
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
    }
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  resizeObserver?.observe(container);

  const loop = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);

    const rawDt = Math.max(0.001, Math.min(0.05, (now - lastPerf) / 1000));
    lastPerf = now;
    fpsCurrent = 1 / rawDt;
    fpsSum += fpsCurrent;
    fpsCount += 1;
    if (fpsCount > 8) {
      fpsMin = Math.min(fpsMin, fpsCurrent);
    }

    if (studioLocked) {
      renderFrame();
      return;
    }

    if (hitstopRemaining > 0) {
      hitstopRemaining = Math.max(0, hitstopRemaining - rawDt);
      renderFrame();
      return;
    }

    elapsed += rawDt;
    if (!isDomainActive) {
      env.update(rawDt, elapsed);
    }
    houndMixer?.update(rawDt);

    if (actionActive) {
      const maxDur = activeActionKind === 'skill' ? SKILL_DURATION : ULTIMATE_DURATION;
      if (!actionScrubbed) {
        actionTime += rawDt * speedMultiplier;

        if (activeActionKind === 'skill') {
          if (actionTime >= 0.05) triggerAudioCueOnce('charge');
          if (actionTime >= SKILL_TIMING.fire) {
            triggerAudioCueOnce('fire');
            if (!hitstopTriggered && !reducedEffects) {
              hitstopTriggered = true;
              hitstopRemaining = SKILL_TIMING.hitstopSec / speedMultiplier;
            }
          }
          if (actionTime >= SKILL_TIMING.impact) triggerAudioCueOnce('impact');
          if (actionTime >= SKILL_TIMING.recoil) triggerAudioCueOnce('cooldown');
        } else {
          if (actionTime >= ULTIMATE_TIMING.trigger) triggerAudioCueOnce('trigger');
          if (actionTime >= 1.46) triggerAudioCueOnce('lever');
          if (actionTime >= ULTIMATE_TIMING.domainWipeStart) {
            triggerAudioCueOnce('domain');
            triggerAudioCueOnce('charge');
          }
          if (actionTime >= ULTIMATE_TIMING.fire) {
            triggerAudioCueOnce('fire');
            if (!hitstopTriggered && !reducedEffects) {
              hitstopTriggered = true;
              hitstopRemaining = ULTIMATE_TIMING.hitstopSec / speedMultiplier;
            }
          }
          if (actionTime >= ULTIMATE_TIMING.domainShatter) {
            triggerAudioCueOnce('shatter');
            triggerAudioCueOnce('impact');
          }
          if (actionTime >= ULTIMATE_TIMING.recoil) triggerAudioCueOnce('cooldown');
        }

        if (actionTime >= maxDur) {
          finishAction();
        } else if (activeActionKind === 'skill') {
          applySkillStateAt(actionTime, rawDt * speedMultiplier);
        } else {
          applyUltimateStateAt(actionTime, rawDt * speedMultiplier);
        }
      } else if (activeActionKind === 'skill') {
        applySkillStateAt(actionTime, 0);
      } else {
        applyUltimateStateAt(actionTime, 0);
      }
    } else {
      if (!clipScrubbed) {
        kaelenMixer.update(rawDt);
      }
      kaelen.groundFeetToFloor(0);

      const damp = 1 - Math.exp(-7.5 * rawDt);
      camPos.lerp(camTargetPos, damp);
      camLook.lerp(camTargetLook, damp);
      camFov = THREE.MathUtils.lerp(camFov, camTargetFov, damp);
      camera.position.copy(camPos);
      if (Math.abs(camera.fov - camFov) > 0.04) {
        camera.fov = camFov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(camLook);

      if (currentView === 'closeup' || currentView === 'hero_34' || clipScrubbed) {
        tmpLookAtTarget.copy(camera.position);
      } else {
        tmpLookAtTarget.set(TARGET_DUEL_POS.x, 0.95, TARGET_DUEL_POS.z);
      }
      kaelen.updateLookAndToon(clipScrubbed ? 0 : rawDt, elapsed, tmpLookAtTarget, !clipScrubbed);
    }

    renderFrame();
  };

  rafId = requestAnimationFrame(loop);

  const startAction = (kind: ProtoActionKind) => {
    studioLocked = false;
    studioTransparent = false;
    clipScrubbed = false;
    camera.up.set(0, 1, 0);
    actionActive = true;
    activeActionKind = kind;
    actionScrubbed = false;
    actionTime = 0;
    hitstopRemaining = 0;
    hitstopTriggered = false;
    firedCues.clear();
    audio.stopAll();
    for (const a of Object.values(actions)) a.stop();
    if (kind === 'skill') {
      actions.skill.reset().play();
      triggerAudioCueOnce('charge');
      applySkillStateAt(0, 0);
    } else {
      actions.ultimate.reset().play();
      triggerAudioCueOnce('trigger');
      applyUltimateStateAt(0, 0);
    }
  };

  const seekAction = (kind: ProtoActionKind, timeSec: number) => {
    const maxDur = kind === 'skill' ? SKILL_DURATION : ULTIMATE_DURATION;
    studioLocked = false;
    studioTransparent = false;
    clipScrubbed = false;
    camera.up.set(0, 1, 0);
    actionActive = true;
    activeActionKind = kind;
    actionScrubbed = true;
    actionTime = THREE.MathUtils.clamp(timeSec, 0, maxDur);
    hitstopRemaining = 0;
    for (const a of Object.values(actions)) a.stop();
    if (kind === 'skill') {
      actions.skill.reset().play();
      applySkillStateAt(actionTime, 0);
    } else {
      actions.ultimate.reset().play();
      applyUltimateStateAt(actionTime, 0);
    }
    renderFrame();
  };

  return {
    isReady: () => houndReady && audio.isLoaded(),
    setCameraView: (view, instant = false) => {
      if (actionActive) finishAction();
      studioLocked = false;
      studioTransparent = false;
      currentView = view;
      const pose = getStaticViewPose(view);
      if (instant) {
        snapCamera(pose);
      } else {
        camTargetPos.copy(pose.pos);
        camTargetLook.copy(pose.look);
        camTargetFov = pose.fov;
      }
    },
    setCustomCamera: (pos, look, fov = 32) => {
      snapCamera({
        pos: new THREE.Vector3(pos[0], pos[1], pos[2]),
        look: new THREE.Vector3(look[0], look[1], look[2]),
        fov,
      });
      renderFrame();
    },
    setClip: (clip) => {
      if (actionActive) finishAction();
      studioLocked = false;
      clipScrubbed = false;
      playClip(clip, 0.14);
      if (clip === 'hit') {
        kaelen.setExpression('hurt');
        manualExpression = 'hurt';
      } else if (clip === 'victory') {
        kaelen.setExpression('smirk');
        manualExpression = 'smirk';
      } else if (clip === 'ready' || clip === 'skill') {
        kaelen.setExpression('focused');
        manualExpression = 'focused';
      } else {
        kaelen.setExpression(manualExpression);
      }
    },
    seekClip: (clip, timeSec) => {
      if (actionActive) finishAction();
      studioLocked = false;
      studioTransparent = false;
      clipScrubbed = true;
      for (const a of Object.values(actions)) a.stop();
      const targetAct = actions[clip];
      targetAct.reset().play();
      targetAct.enabled = true;
      targetAct.setEffectiveWeight(1);
      targetAct.time = THREE.MathUtils.clamp(timeSec, 0, targetAct.getClip().duration);
      kaelenMixer.update(0);
      kaelen.groundFeetToFloor(0);
      kaelen.updateLookAndToon(0, 0, camera.position, false);
      renderFrame();
    },
    setExpression: (expr) => {
      manualExpression = expr;
      kaelen.setExpression(expr);
      renderFrame();
    },
    setReducedEffects: (enabled) => {
      reducedEffects = enabled;
      if (bloomPass) {
        bloomPass.strength = enabled ? 0.0 : 0.26;
      }
    },
    setReduceFlash: (enabled) => {
      reduceFlash = enabled;
    },
    setQuality: (nextQ) => {
      if (quality === nextQ) return;
      quality = nextQ;
      const isStd = nextQ === 'standard';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isStd ? 2 : 1.25));
      const nextShadowSize = isStd ? 2048 : 1024;
      if (dirLight.shadow.mapSize.x !== nextShadowSize) {
        dirLight.shadow.mapSize.set(nextShadowSize, nextShadowSize);
        dirLight.shadow.map?.dispose();
        dirLight.shadow.map = null;
      }
      env.setQuality(nextQ);
      rebuildComposer();
      handleResize();
    },
    setSpeedMultiplier: (nextSpeed) => {
      speedMultiplier = nextSpeed;
    },
    setStudioPose: (pose, bgHex = 'transparent', framePhase = 0) => {
      if (!pose) {
        studioLocked = false;
        studioTransparent = false;
        clipScrubbed = false;
        lastStudioAnchors = null;
        camera.up.set(0, 1, 0);
        kaelen.root.visible = true;
        kaelen.setOutlineScale(1.0);
        kaelen.setIconFaceMode(false);
        kaelen.setStudioRimMode('default');
        env.group.visible = !isDomainActive;
        houndContainer.visible = true;
        houndContainer.position.copy(TARGET_DUEL_POS);
        houndContainer.rotation.set(0, -Math.PI / 2, 0);
        kaelenShadow.mesh.visible = true;
        houndShadow.mesh.visible = true;
        scene.background = isDomainActive ? domainBgColor : axiomBgColor;
        scene.fog = isDomainActive ? domainFog : axiomFog;
        renderer.setClearColor(axiomBgColor, 1);
        if (bloomPass) bloomPass.strength = reducedEffects ? 0.0 : 0.26;
        applyAxiomLighting(1.0);
        playClip('idle', 0);
        return;
      }
      studioLocked = true;
      studioTransparent = bgHex === 'transparent';
      handleResize();
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      actionActive = false;
      actionScrubbed = true;
      clipScrubbed = true;
      lastStudioAnchors = null;
      camera.up.set(0, 1, 0);
      kaelen.root.visible = true;
      kaelen.setOutlineScale(1.0);
      kaelen.setIconFaceMode(false);
      kaelen.setStudioRimMode('default');
      env.group.visible = false;
      domain.domainGroup.visible = false;
      domain.shatterGroup.visible = false;
      houndContainer.visible = false;
      kaelenShadow.mesh.visible = false;
      houndShadow.mesh.visible = false;
      railVfx.reset();
      scene.fog = null;
      scene.background = studioTransparent ? null : new THREE.Color(bgHex);
      if (bloomPass) bloomPass.strength = 0.0;

      // v2.4 Warm Anime Peach Studio Lighting (calibrated directly against AnimeToonMaterial skin ramp row 0!):
      // Places Kaelen's face right in the warm sunlit peach + crisp rosy cel-shadow sweet spot (halfLambert ~ 0.46-0.64),
      // eliminating BOTH cool gray-mud AND bleached pale ivory, with Axiom Teal strictly on edge rims!
      const applyStudioHeroLighting = (preset: 'hero_warm' | 'icon_soft' | 'enemy_crisp') => {
        if (preset === 'icon_soft') {
          dirLight.color.set('#FFDDC0');
          dirLight.intensity = 2.45;
          hemiLight.color.set('#F2E0D4');
          hemiLight.groundColor.set('#866862');
          hemiLight.intensity = 1.0;
          syncSharedSceneLight({
            keyDir: new THREE.Vector3(0.24, 0.46, 0.85).normalize(),
            keyColor: '#FFDDC0',
            hemiSky: '#F2E0D4',
            hemiGround: '#866862',
            shadowTint: '#8C6268',
          });
          kaelen.setStudioRimMode('icon_soft');
        } else if (preset === 'enemy_crisp') {
          dirLight.color.set('#F8E6D6');
          dirLight.intensity = 2.55;
          hemiLight.color.set('#C8D6E4');
          hemiLight.groundColor.set('#464E5C');
          hemiLight.intensity = 0.98;
          syncSharedSceneLight({
            keyDir: new THREE.Vector3(-0.62, 0.54, 0.57).normalize(),
            keyColor: '#F8E6D6',
            hemiSky: '#C8D6E4',
            hemiGround: '#464E5C',
            shadowTint: '#48566A',
          });
        } else {
          dirLight.color.set('#FFD2A2');
          dirLight.intensity = 2.55;
          hemiLight.color.set('#EAD7CA');
          hemiLight.groundColor.set('#6E5654');
          hemiLight.intensity = 0.94;
          syncSharedSceneLight({
            keyDir: new THREE.Vector3(0.14, 0.44, 0.88).normalize(),
            keyColor: '#FFD2A2',
            hemiSky: '#EAD7CA',
            hemiGround: '#6E5654',
            shadowTint: '#7E5A62',
          });
          kaelen.setStudioRimMode('hero_teal');
        }
      };

      // Helper: analytical 2-bone left arm IK snapping handL tightly onto weaponMount local point
      const solveLeftHandToWeapon = (localGrip: THREE.Vector3, poleDir: THREE.Vector3) => {
        const b = kaelen.bones;
        kaelen.root.updateMatrixWorld(true);
        const targetW = localGrip.clone().applyMatrix4(b.weaponMount.matrixWorld);
        const shW = b.upperArmL.getWorldPosition(new THREE.Vector3());
        const upperLen = 0.29;
        const foreLen = 0.27;
        const toTarget = new THREE.Vector3().subVectors(targetW, shW);
        const dist = THREE.MathUtils.clamp(toTarget.length(), 0.14, upperLen + foreLen - 0.012);
        const dir = toTarget.clone().normalize();
        const bendNormal = new THREE.Vector3().crossVectors(dir, poleDir).normalize();
        const bendDir = new THREE.Vector3().crossVectors(bendNormal, dir).normalize();
        const cosA = THREE.MathUtils.clamp(
          (upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist),
          -1,
          1,
        );
        const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
        const elbowW = shW.clone().addScaledVector(dir, cosA * upperLen).addScaledVector(bendDir, sinA * upperLen);

        const shParentQ = new THREE.Quaternion();
        b.shoulderL.getWorldQuaternion(shParentQ);
        const uLocal = new THREE.Vector3().subVectors(elbowW, shW).normalize().applyQuaternion(shParentQ.clone().invert());
        b.upperArmL.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), uLocal);
        kaelen.root.updateMatrixWorld(true);

        const upWorldQ = new THREE.Quaternion();
        b.upperArmL.getWorldQuaternion(upWorldQ);
        const fLocal = new THREE.Vector3().subVectors(targetW, elbowW).normalize().applyQuaternion(upWorldQ.clone().invert());
        b.forearmL.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), fLocal);
        b.handL.rotation.set(0.16, 0.14, -0.16);
      };

      // Helper: orient weaponMount along exact world barrel direction with scope up
      const orientWeaponWorld = (barrelDirW: THREE.Vector3, camOutHint: THREE.Vector3) => {
        const b = kaelen.bones;
        kaelen.root.updateMatrixWorld(true);
        const handRW = new THREE.Quaternion();
        b.handR.getWorldQuaternion(handRW);
        const d = barrelDirW.clone().normalize();
        const gunUp = new THREE.Vector3().crossVectors(d, camOutHint).normalize();
        if (gunUp.y < 0) gunUp.negate();
        const gunRight = new THREE.Vector3().crossVectors(gunUp, d).normalize();
        const mat = new THREE.Matrix4().makeBasis(gunRight, gunUp, d);
        b.weaponMount.quaternion.copy(handRW).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(mat));
      };

      // Helper: project a world point into 0..1 image space (top-left origin)
      const projectNorm = (wp: THREE.Vector3): [number, number] => {
        const ndc = wp.clone().project(camera);
        return [(ndc.x + 1) * 0.5, (1 - ndc.y) * 0.5];
      };

      if (pose === 'splash_action' || pose === 'splash_master') {
        // =========================================================================
        // 1. v2.4 HERO SPLASH ART (Knee-Up 3/4, Railgun Over Right Shoulder, Sharp Determined!)
        //    - Warm sunlit peach skin + crisp rosy cel shadow + Axiom Teal strictly on rim edges!
        //    - Type-07 Railgun rests cleanly ON TOP of right shoulder extending diagonally back-left
        //      (100% INSIDE frame, zero cheek overlap; chest vest, leather harness, coat lapels & arms WIDE OPEN!)
        //    - ALL hair locks + ALL 3 coat tails swept cohesively in ONE unified wind direction!
        // =========================================================================
        applyStudioHeroLighting('hero_warm');
        kaelen.setOutlineScale(0.92);
        resetKaelenToBindPose();
        const b = kaelen.bones;

        // Tall heroic contrapposto stance (cropped right around knees, big expressive face!)
        b.pelvis.position.set(0, 0.91, 0);
        b.pelvis.rotation.set(0.03, 0.22, -0.05);
        b.spine.rotation.set(0.02, -0.14, 0.03);
        b.chest.rotation.set(-0.02, -0.2, 0.04);
        b.neck.rotation.set(0.0, 0.04, -0.02);
        // Confident slight head tilt gazing straight into camera lens (sharp determined!)
        b.head.rotation.set(0.04, 0.16, -0.1);

        // Athletic staggered legs visible down to knees
        b.thighR.rotation.set(-0.2, -0.14, -0.16);
        b.shinR.rotation.set(0.24, 0, 0.02);
        b.footR.rotation.set(-0.04, -0.1, 0.12);

        b.thighL.rotation.set(0.14, 0.18, 0.18);
        b.shinL.rotation.set(0.12, 0, -0.04);
        b.footL.rotation.set(-0.24, 0.14, -0.14);

        // Right arm raised cleanly OUTSIDE right shoulder to grip railgun rested OVER TOP of right shoulder!
        b.shoulderR.rotation.set(-0.04, -0.06, 0.2);
        b.upperArmR.rotation.set(-0.32, -0.26, 0.94);
        b.forearmR.rotation.set(-1.74, 0.22, -0.14);
        b.handR.rotation.set(0.1, -0.08, 0.12);

        // Shift weaponMount forward (+Z along barrel) so handR holds near the stock/grip right in front of shoulder,
        // resting the receiver cleanly ON TOP of right shoulder pad and sweeping the barrel diagonally UP-BACK-LEFT!
        // Chest porcelain vest, diagonal harness, lapels & both arms stay 100% OPEN!
        b.weaponMount.position.set(-0.05, 0.05, 0.2);
        orientWeaponWorld(
          new THREE.Vector3(-0.79, 0.34, 0.51),
          new THREE.Vector3(0.62, 0.16, 0.77),
        );

        // Sleek charged overclock coils visible along shoulder-rested barrel!
        b.railSlide.position.set(0, 0.02, 0.3);
        b.chargeLever.position.set(0.068, 0.068, 0.12);
        b.chargeLever.rotation.set(0, 0, 0.18);
        b.barrelWingUpper.position.set(0, 0.114, 0.57);
        b.barrelWingUpper.rotation.set(-0.1, 0, 0);
        b.barrelWingLower.position.set(0, -0.064, 0.57);
        b.barrelWingLower.rotation.set(0.1, 0, 0);

        // Left arm poised naturally beside waist/coat pocket showing glowing cyan wrist cuff & sculpted gripping fingers!
        b.shoulderL.rotation.set(0.06, 0.08, -0.06);
        b.upperArmL.rotation.set(0.16, 0.18, -0.34);
        b.forearmL.rotation.set(-0.68, -0.26, -0.2);
        b.handL.rotation.set(0.1, 0.28, -0.14);

        // ONE unified directional wind sweeping ALL 3 coat tails & ALL hair locks cleanly to viewer-right (+X) & back (-Z)!
        b.coatTailL.rotation.set(0.46, -0.18, 0.86);
        b.coatTailBack.rotation.set(0.74, -0.26, 0.58);
        b.coatTailR.rotation.set(0.42, -0.2, 0.24);

        b.hairBangL.rotation.set(-0.06, -0.06, 0.24);
        b.hairBangR.rotation.set(-0.06, -0.06, 0.24);
        b.hairBack.rotation.set(0.4, -0.18, 0.34);

        kaelen.groundFeetToFloor(0);
        kaelen.setExpression('determined');
        kaelen.setChargeLevel(0.82);

        // Knee-Up 3/4 Hero Camera (cropped cleanly around knees, large expressive face, full railgun inside frame, coat sweeping right!)
        kaelen.root.updateMatrixWorld(true);
        kaelen.getHeadWorldPosition(tmpHead);
        camera.fov = 33;
        camera.position.set(KAELEN_DUEL_POS.x + 2.32, 1.18, KAELEN_DUEL_POS.z + 0.62);
        camera.lookAt(KAELEN_DUEL_POS.x - 0.06, 1.24, KAELEN_DUEL_POS.z - 0.04);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        kaelen.updateLookAndToon(0, 0, camera.position, false);

        kaelen.root.updateMatrixWorld(true);
        const coreW = new THREE.Vector3(0, 0.025, 0.72).applyMatrix4(b.weaponMount.matrixWorld);
        const eyeW = new THREE.Vector3(0.0374, 0.1374, 0.095).applyMatrix4(b.head.matrixWorld);
        const muzW = b.muzzle.getWorldPosition(new THREE.Vector3());
        const [ex, ey] = projectNorm(eyeW);
        const [mx, my] = projectNorm(muzW);
        const [cx, cy] = projectNorm(coreW);
        lastStudioAnchors = {
          eyeX: ex,
          eyeY: ey,
          muzzleX: mx,
          muzzleY: my,
          barrelAngleDeg: (Math.atan2(my - cy, mx - cx) * 180) / Math.PI,
          coreX: cx,
          coreY: cy,
        };
      } else if (pose === 'ult_cutin') {
        // =========================================================================
        // 2. v2.4 ANIMATED 6-FRAME ULTIMATE CUT-IN (Diagonal Weapon INSIDE Banner + ~35% Larger Face!)
        //    - framePhase (0..1) drives bold visible 3D wind wave on hair/coat, chest breath & core pulse!
        //    - Railgun thrusts DIAGONALLY (~ -20 deg) toward viewer-right, staying cleanly INSIDE right banner
        //      (muzzleX ~ 0.87, barrel wings strictly below upper cyan banner border!)
        //    - Head enlarged ~35% and pops cleanly ABOVE top diagonal banner line (33% -> 24%)!
        // =========================================================================
        applyStudioHeroLighting('hero_warm');
        kaelen.setOutlineScale(0.92);
        resetKaelenToBindPose();
        const b = kaelen.bones;

        const phaseRad = framePhase * Math.PI * 2;
        const w1 = Math.sin(phaseRad);
        const w2 = Math.sin(phaseRad + 0.95);

        b.pelvis.position.set(0, 0.94, 0);
        b.pelvis.rotation.set(0.04, 0.3, -0.02);
        b.spine.rotation.set(0.05 + w1 * 0.015, -0.12, 0.02);
        b.chest.rotation.set(0.03 + w1 * 0.022, -0.18, 0.03);
        b.neck.rotation.set(0.0, -0.02, -0.02);
        // Intense chin-down gaze directly into lens (counter-damped so eye anchor stays rock-steady!)
        b.head.rotation.set(0.06 - w1 * 0.018, 0.04, -0.07);

        // Right arm lowered cleanly to waist/hip so railgun sweeps DIAGONALLY UP-RIGHT TOWARD CAMERA
        // (foreshortened perspective! Muzzle stays strictly INSIDE right banner & below upper cyan border!)
        b.shoulderR.rotation.set(0.18, -0.14, -0.04);
        b.upperArmR.rotation.set(0.06, 0.16, -0.2);
        b.forearmR.rotation.set(-1.14, 0.22, 0.3);
        b.handR.rotation.set(0, 0, 0);

        // Bold diagonal foreshortened thrust toward camera (+X=0.82, +Y=0.33, -Z=-0.47) -> ~ -30 deg diagonal,
        // keeping upper barrel wing strictly BELOW top cyan banner border so ONLY Kaelen's head pops out!
        orientWeaponWorld(
          new THREE.Vector3(0.82, 0.33, -0.47),
          new THREE.Vector3(0.48, 0.14, 0.87),
        );

        // Charging overclock state: crisp animated breathing wings + blazing pulsing cyan capacitor coils!
        b.railSlide.position.set(0, 0.02, 0.34);
        b.chargeLever.position.set(0.068, 0.068, 0.06);
        b.chargeLever.rotation.set(0, 0, 0.22);
        b.barrelWingUpper.position.set(0, 0.118 + w1 * 0.012, 0.58);
        b.barrelWingUpper.rotation.set(-0.13 - w1 * 0.04, 0, 0);
        b.barrelWingLower.position.set(0, -0.068 - w1 * 0.012, 0.58);
        b.barrelWingLower.rotation.set(0.13 + w1 * 0.04, 0, 0);

        // Left hand grips forend tightly with sculpted fingers & glowing cyan cuff!
        b.shoulderL.rotation.set(-0.02, 0.18, -0.06);
        solveLeftHandToWeapon(
          new THREE.Vector3(0, -0.046, 0.44),
          new THREE.Vector3(-0.32, -0.86, -0.38).normalize(),
        );

        // Expressive, visibly alive 3D hair & coat wind wave across the 6 animation frames!
        b.hairBangL.rotation.set(-0.08 + w2 * 0.12, -0.06, 0.16 + w1 * 0.24);
        b.hairBangR.rotation.set(-0.08 + w2 * 0.12, -0.06, 0.16 + w1 * 0.24);
        b.hairBack.rotation.set(0.34 + w2 * 0.28, -0.14, 0.24 + w1 * 0.26);

        b.coatTailL.rotation.set(0.46 + w2 * 0.24, -0.14, 0.72 + w1 * 0.32);
        b.coatTailBack.rotation.set(0.68 + w1 * 0.28, -0.2, 0.52 + w2 * 0.22);
        b.coatTailR.rotation.set(0.38 + w2 * 0.18, -0.14, 0.18 + w1 * 0.16);

        kaelen.groundFeetToFloor(0);
        kaelen.setExpression('determined');
        kaelen.setChargeLevel(0.45 + (w1 * 0.5 + 0.5) * 1.4);

        // Dutch-angle close-up (~32% larger face!) framing pop-out head + complete foreshortened muzzle inside right edge!
        kaelen.root.updateMatrixWorld(true);
        kaelen.getHeadWorldPosition(tmpHead);
        camera.fov = 30;
        camera.up.set(0.0, 0.992, 0.125).normalize(); // ~7 deg dynamic Dutch tilt!
        camera.position.set(tmpHead.x + 2.24, tmpHead.y - 0.24, tmpHead.z + 0.22);
        camera.lookAt(tmpHead.x + 0.04, tmpHead.y - 0.28, tmpHead.z - 0.16);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        kaelen.updateLookAndToon(0, 0, camera.position, false);

        // Compute EXACT projected 2D normalized coordinates of Kaelen's viewer-right eye & diagonal muzzle!
        kaelen.root.updateMatrixWorld(true);
        const eyeW = new THREE.Vector3(0.0374, 0.1374, 0.095).applyMatrix4(b.head.matrixWorld);
        const coreW = new THREE.Vector3(0, 0.025, 0.72).applyMatrix4(b.weaponMount.matrixWorld);
        const muzW = b.muzzle.getWorldPosition(new THREE.Vector3());
        const [ex, ey] = projectNorm(eyeW);
        const [mx, my] = projectNorm(muzW);
        const [cx, cy] = projectNorm(coreW);
        lastStudioAnchors = {
          eyeX: ex,
          eyeY: ey,
          muzzleX: mx,
          muzzleY: my,
          barrelAngleDeg: (Math.atan2(my - cy, mx - cx) * 180) / Math.PI,
          coreX: cx,
          coreY: cy,
        };
      } else if (pose === 'portrait_hud' || pose === 'portrait_34') {
        // =========================================================================
        // 3. v2.4 DEDICATED HUD PORTRAIT ICON (64x64 px Tight Face Crop!)
        //    - Eyes positioned strictly on upper third (y ~ 34-38%), head filling ~82% of frame!
        //    - Hair/ahoge tips lightly touching/cropping top edge -> ZERO clothes/weapon clutter!
        //    - Warm soft even front light, crisp 2-tone cel shadow, thin 0.0018 outline, enlarged eye highlights!
        //    - Slight confident head tilt gazing straight into lens (sharp determined!)
        // =========================================================================
        applyStudioHeroLighting('icon_soft');
        kaelen.setOutlineScale(0.0018 / 0.0032); // crisp thin 0.0018 icon outline!
        kaelen.setIconFaceMode(true); // enlarged pure-white eye specular catchlights!
        resetKaelenToBindPose();
        const b = kaelen.bones;

        b.pelvis.position.set(0, 0.95, 0);
        b.pelvis.rotation.set(0.01, -0.12, 0.0);
        b.spine.rotation.set(0.01, 0.04, 0.0);
        b.chest.rotation.set(0.01, 0.06, 0.0);
        b.neck.rotation.set(0.0, 0.02, -0.02);
        // Slight charismatic head tilt (~6.5 deg) glancing directly into camera!
        b.head.rotation.set(0.03, 0.1, -0.11);

        // Drop arms & weapon far below frame so 0% weapon/hand can ever occlude icon!
        b.upperArmL.rotation.set(0.06, -0.1, -0.16);
        b.forearmL.rotation.set(-0.2, 0.1, -0.1);
        b.upperArmR.rotation.set(0.06, 0.1, 0.16);
        b.forearmR.rotation.set(-0.2, -0.1, 0.1);
        b.weaponMount.rotation.set(0.65, 0.2, -0.08);

        b.hairBangL.rotation.set(-0.02, 0, 0.06);
        b.hairBangR.rotation.set(-0.02, 0, 0.06);

        kaelen.groundFeetToFloor(0);
        kaelen.setExpression('determined');
        kaelen.setChargeLevel(0.15);

        kaelen.root.updateMatrixWorld(true);
        kaelen.getHeadWorldPosition(tmpHead);
        // Tight face-first framing: eyes land right at upper third (35-38%), zero shoulder/weapon clutter!
        camera.fov = 18.5;
        camera.position.set(tmpHead.x + 0.86, tmpHead.y + 0.01, tmpHead.z + 0.32);
        camera.lookAt(tmpHead.x + 0.0, tmpHead.y - 0.032, tmpHead.z - 0.005);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        kaelen.updateLookAndToon(0, 0, camera.position, false);
      } else if (pose === 'party_bust') {
        // =========================================================================
        // 4. v2.4 PARTY CARD HALF-BODY POP-OUT CUTOUT (kaelen_party_bust.png)
        //    - Clean waist-up heroic 3/4 cutout with warm peach skin, open chest, harness & determined gaze
        //    - Designed to rise cleanly above the top border of the Party Card!
        // =========================================================================
        applyStudioHeroLighting('hero_warm');
        kaelen.setOutlineScale(0.76);
        kaelen.setIconFaceMode(true);
        resetKaelenToBindPose();
        const b = kaelen.bones;

        b.pelvis.position.set(0, 0.94, 0);
        b.pelvis.rotation.set(0.02, 0.18, -0.03);
        b.spine.rotation.set(0.02, -0.1, 0.02);
        b.chest.rotation.set(0.0, -0.14, 0.02);
        b.neck.rotation.set(0.0, 0.02, -0.02);
        b.head.rotation.set(0.03, 0.12, -0.09);

        // Relaxed heroic arms clear of chest/face (weapon held low out of bust crop)
        b.shoulderR.rotation.set(0.04, -0.06, -0.06);
        b.upperArmR.rotation.set(0.14, 0.08, 0.24);
        b.forearmR.rotation.set(-0.36, -0.1, 0.1);
        b.weaponMount.rotation.set(0.85, 0.25, -0.15);

        b.shoulderL.rotation.set(0.04, 0.08, 0.04);
        b.upperArmL.rotation.set(0.12, 0.12, -0.26);
        b.forearmL.rotation.set(-0.52, -0.18, -0.18);

        b.hairBangL.rotation.set(-0.04, -0.04, 0.14);
        b.hairBangR.rotation.set(-0.04, -0.04, 0.14);
        b.hairBack.rotation.set(0.22, -0.1, 0.18);

        kaelen.groundFeetToFloor(0);
        kaelen.setExpression('determined');
        kaelen.setChargeLevel(0.45);

        kaelen.root.updateMatrixWorld(true);
        kaelen.getHeadWorldPosition(tmpHead);
        camera.fov = 25;
        camera.position.set(tmpHead.x + 1.38, tmpHead.y - 0.12, tmpHead.z + 0.44);
        camera.lookAt(tmpHead.x + 0.0, tmpHead.y - 0.15, tmpHead.z + 0.01);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        kaelen.updateLookAndToon(0, 0, camera.position, false);
      } else if (pose === 'hound_portrait') {
        // =========================================================================
        // 5. v2.4 DEDICATED ENEMY RAIL-HOUND FACE-CROP PORTRAIT (Zero Weapon Occlusion!)
        //    - Isolates Rail-Hound 3D model and frames cleanly its armored mechanical head & sensor face!
        // =========================================================================
        applyStudioHeroLighting('enemy_crisp');
        kaelen.root.visible = false;
        houndContainer.visible = true;
        houndContainer.position.copy(TARGET_DUEL_POS);
        houndContainer.rotation.set(0, -Math.PI / 2, 0);
        houndContainer.updateMatrixWorld(true);
        houndModel?.toonMaterials.forEach((m) => m.setHitFlash(0));

        const hBox = new THREE.Box3().setFromObject(houndContainer);
        const hSize = hBox.getSize(new THREE.Vector3());
        const hCenter = hBox.getCenter(new THREE.Vector3());
        // Rail-Hound faces -X (toward Kaelen). Tight menacing head & red-optic sensor crop (zero weapon occlusion!)
        const headFocus = new THREE.Vector3(
          hBox.min.x + hSize.x * 0.16,
          hBox.min.y + hSize.y * 0.68,
          hCenter.z,
        );
        camera.fov = 19;
        camera.position.set(headFocus.x - 1.56, headFocus.y + 0.22, headFocus.z + 0.78);
        camera.lookAt(headFocus.x + 0.04, headFocus.y - 0.02, headFocus.z);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
      } else {
        applyStudioHeroLighting('hero_warm');
        for (const a of Object.values(actions)) a.stop();
        actions.ultimate.reset().play();
        actions.ultimate.enabled = true;
        actions.ultimate.setEffectiveWeight(1);
        actions.ultimate.time = pose === 'cutin' ? 1.65 : pose === 'portrait' ? 2.38 : 2.45;
        kaelenMixer.update(0);
        kaelen.groundFeetToFloor(0);
        kaelen.setExpression('determined');
        kaelen.setChargeLevel(0.6);
        kaelen.getHeadWorldPosition(tmpHead);
        camera.fov = 23;
        camera.position.set(tmpHead.x + 1.45, tmpHead.y, tmpHead.z + 0.65);
        camera.lookAt(tmpHead.x, tmpHead.y - 0.04, tmpHead.z);
        camera.updateProjectionMatrix();
        kaelen.updateLookAndToon(0, 0, camera.position, false);
      }
      onOverlay(createEmptyOverlay());
      renderFrame();
    },
    getStudioAnchors: () => lastStudioAnchors,
    captureStudioPng: () => {
      // Uses exact in-game Axiom Yard exposure (0.96) so skin tone matches in-game 1:1!
      if (studioTransparent) {
        renderer.setClearColor(0x000000, 0);
      }
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    playSkill: () => startAction('skill'),
    seekSkill: (t) => seekAction('skill', t),
    playUltimate: () => startAction('ultimate'),
    skipUltimate: () => {
      if (actionActive) finishAction();
    },
    seekUltimate: (t) => seekAction('ultimate', t),
    resetMetricsWindow: () => {
      fpsSum = 0;
      fpsCount = 0;
      fpsMin = 999;
      peakDrawCalls = renderer.info.render.calls;
      peakParticles = railVfx.getActiveParticleCount() + domain.getActiveParticleCount();
    },
    getMetrics: (): ProtoMetrics => ({
      mode: 'blocky',
      quality,
      reducedEffects,
      reduceFlash,
      speedMultiplier,
      ready: houndReady && audio.isLoaded(),
      fpsCurrent: Math.round(fpsCurrent),
      fpsAvg: fpsCount > 0 ? Math.round(fpsSum / fpsCount) : 0,
      fpsMin: fpsMin < 900 ? Math.round(fpsMin) : Math.round(fpsCurrent),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      heroDrawCalls: kaelen.drawCallCount,
      activeParticles: railVfx.getActiveParticleCount() + domain.getActiveParticleCount(),
      peakDrawCalls,
      peakParticles,
      domainActive: isDomainActive,
      actionActive,
      activeActionKind: actionActive ? activeActionKind : null,
      ultimateActive: actionActive,
      ultimateTime: Number(actionTime.toFixed(2)),
      ultimateDuration: activeActionKind === 'skill' ? SKILL_DURATION : ULTIMATE_DURATION,
      canSkip: actionActive && activeActionKind !== 'ultimate',
    }),
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      audio.dispose();
      kaelenMixer.stopAllAction();
      houndMixer?.stopAllAction();
      kaelen.dispose();
      kaelenShadow.dispose();
      houndShadow.dispose();
      houndModel?.disposables.forEach((d) => d.dispose());
      railVfx.dispose();
      domain.dispose();
      env.dispose();
      scene.environment = null;
      pmremEnv.dispose();
      disposeComposer();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
