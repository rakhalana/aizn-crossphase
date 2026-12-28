import * as THREE from 'three';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import { DOMAIN_META } from '../data/domains';
import { PALETTE, getFactionShadowTintHex } from '../data/palette';
import type { Faction, TeamId, UnitState } from '../engine/types';
import type { AnimeOutlineInstance, AnimeToonMaterialInstance } from './AnimeToonMaterial';
import { createBlockyHeroRig, hasBlockyHeroRig } from './heroes';
import { loadOptionalActorModel } from './ModelAssetLoader';
import {
  type BlockyHeroClipName,
  type BlockyHeroRigInstance,
  mapVrmEmotionToBlockyExpression,
} from './rig/blockyRigKit';
import { buildStylizedActorRig, type RigAssembly } from './StylizedActorBuilder';

export type ActorPose = 'idle' | 'attack' | 'cast' | 'hit' | 'channel' | 'ko';
export type CutsceneGesture =
  | 'idle'
  | 'nod'
  | 'glance'
  | 'raise_weapon'
  | 'step_back'
  | 'hand_out'
  | 'shift_weight';
export type VrmExpressionName =
  | 'neutral'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'relaxed'
  | 'surprised';
export type VrmVowelName = 'aa' | 'ih' | 'ou' | 'ee' | 'oh';

const ALL_VOWELS: VrmVowelName[] = ['aa', 'ih', 'ou', 'ee', 'oh'];
const ALL_EMOTIONS: VrmExpressionName[] = [
  'neutral',
  'happy',
  'angry',
  'sad',
  'relaxed',
  'surprised',
];

const LEFT_FINGER_BONES: VRMHumanBoneName[] = [
  'leftIndexProximal',
  'leftIndexIntermediate',
  'leftMiddleProximal',
  'leftMiddleIntermediate',
  'leftRingProximal',
  'leftRingIntermediate',
  'leftLittleProximal',
  'leftLittleIntermediate',
];

const RIGHT_FINGER_BONES: VRMHumanBoneName[] = [
  'rightIndexProximal',
  'rightIndexIntermediate',
  'rightMiddleProximal',
  'rightMiddleIntermediate',
  'rightRingProximal',
  'rightRingIntermediate',
  'rightLittleProximal',
  'rightLittleIntermediate',
];

interface HeroStanceProfile {
  signatureExpr: string | null;
  hipDrop: number;
  hipYaw: number;
  hipRoll: number;
  spinePitch: number; // <0 = forward lean, >0 = lean back
  spineYaw: number;
  chestPitch: number;
  chestYaw: number;
  lShZ: number;
  rShZ: number;
  lArmZ: number;
  rArmZ: number;
  lArmX: number; // >0 = arm forward when lowered
  rArmX: number;
  lArmY: number;
  rArmY: number;
  lForeY: number; // <0 = left elbow bends forward
  rForeY: number; // >0 = right elbow bends forward
  lHandZ: number;
  rHandX?: number;
  rHandY?: number;
  rHandZ: number;
  lGrip: number; // 0..1 finger curl
  rGrip: number;
  // Legs: upperLeg.x >0 forward, upperLeg.z <0 left outward / >0 right outward, lowerLeg.x <0 knee bend
  lLegX: number;
  lLegZ: number;
  lLegY: number;
  lKneeX: number;
  lFootX: number;
  lFootZ: number;
  rLegX: number;
  rLegZ: number;
  rLegY: number;
  rKneeX: number;
  rFootX: number;
  rFootZ: number;
  bounceAmp: number;
  bounceFreq: number;
  swayAmp: number;
  dualStrike: boolean;
}

function getHeroStanceProfile(characterId: string, faction: Faction): HeroStanceProfile {
  switch (characterId) {
    case 'sera':
      // Low athletic sprinter kuda-kuda holding Twin Inertia Tonfa-Blades in sharp V guard
      return {
        signatureExpr: 'cocky_grin',
        hipDrop: 0.036,
        hipYaw: 0.16,
        hipRoll: -0.03,
        spinePitch: -0.11,
        spineYaw: -0.10,
        chestPitch: -0.05,
        chestYaw: -0.06,
        lShZ: -0.06,
        rShZ: 0.06,
        lArmZ: 0.96,
        rArmZ: -0.96,
        lArmX: 0.28,
        rArmX: 0.14,
        lArmY: -0.12,
        rArmY: 0.12,
        lForeY: -0.74,
        rForeY: 0.62,
        lHandZ: -0.10,
        rHandZ: 0.10,
        lGrip: 0.78,
        rGrip: 0.78,
        lLegX: 0.24,
        lLegZ: -0.10,
        lLegY: 0.08,
        lKneeX: -0.40,
        lFootX: 0.16,
        lFootZ: 0.08,
        rLegX: -0.16,
        rLegZ: 0.12,
        rLegY: -0.10,
        rKneeX: -0.24,
        rFootX: 0.40,
        rFootZ: -0.10,
        bounceAmp: 0.014,
        bounceFreq: 3.1,
        swayAmp: 0.045,
        dualStrike: true,
      };
    case 'kaelen':
      // Disciplined braced tactical marksman stance aiming Type-07 Folding Coil-Carbine level toward opponent
      return {
        signatureExpr: 'squint_calculate',
        hipDrop: 0.022,
        hipYaw: -0.16,
        hipRoll: 0.02,
        spinePitch: -0.04,
        spineYaw: 0.14,
        chestPitch: -0.02,
        chestYaw: 0.04,
        lShZ: -0.03,
        rShZ: 0.04,
        lArmZ: 0.96,
        rArmZ: -0.98,
        lArmX: 0.36,
        rArmX: 0.22,
        lArmY: -0.24,
        rArmY: -0.16,
        lForeY: -0.78,
        rForeY: 0.44,
        lHandZ: -0.10,
        rHandX: -0.20,
        rHandY: -0.20,
        rHandZ: 0.40,
        lGrip: 0.62,
        rGrip: 0.82,
        lLegX: 0.14,
        lLegZ: -0.09,
        lLegY: 0.06,
        lKneeX: -0.24,
        lFootX: 0.10,
        lFootZ: 0.07,
        rLegX: -0.10,
        rLegZ: 0.10,
        rLegY: -0.08,
        rKneeX: -0.16,
        rFootX: 0.26,
        rFootZ: -0.08,
        bounceAmp: 0.005,
        bounceFreq: 1.85,
        swayAmp: 0.018,
        dualStrike: false,
      };
    case 'lyra':
      // Poised graceful contrapposto planting Crozier of the Salt Bell dead-vertical facing forward
      return {
        signatureExpr: 'gentle_resolve',
        hipDrop: 0.010,
        hipYaw: 0.08,
        hipRoll: 0.035,
        spinePitch: -0.02,
        spineYaw: -0.06,
        chestPitch: 0.02,
        chestYaw: -0.03,
        lShZ: -0.02,
        rShZ: 0.02,
        lArmZ: 1.24,
        rArmZ: -1.04,
        lArmX: 0.06,
        rArmX: 0.18,
        lArmY: 0.0,
        rArmY: 0.04,
        lForeY: -0.24,
        rForeY: 0.36,
        lHandZ: 0.04,
        rHandX: -0.12,
        rHandY: -0.54,
        rHandZ: -0.12,
        lGrip: 0.22,
        rGrip: 0.78,
        lLegX: 0.08,
        lLegZ: -0.05,
        lLegY: 0.06,
        lKneeX: -0.14,
        lFootX: 0.06,
        lFootZ: 0.04,
        rLegX: -0.04,
        rLegZ: 0.06,
        rLegY: -0.05,
        rKneeX: -0.08,
        rFootX: 0.12,
        rFootZ: -0.05,
        bounceAmp: 0.004,
        bounceFreq: 1.65,
        swayAmp: 0.022,
        dualStrike: false,
      };
    case 'dante':
      // Asymmetric relaxed archivist contrapposto poising Quicksilver Astrolabe
      return {
        signatureExpr: 'amused_smirk',
        hipDrop: 0.014,
        hipYaw: -0.12,
        hipRoll: -0.04,
        spinePitch: 0.02,
        spineYaw: 0.10,
        chestPitch: 0.01,
        chestYaw: 0.04,
        lShZ: -0.03,
        rShZ: 0.04,
        lArmZ: 1.02,
        rArmZ: -1.22,
        lArmX: 0.28,
        rArmX: 0.08,
        lArmY: -0.08,
        rArmY: 0.0,
        lForeY: -0.62,
        rForeY: 0.24,
        lHandZ: -0.08,
        rHandZ: 0.05,
        lGrip: 0.30,
        rGrip: 0.62,
        lLegX: -0.06,
        lLegZ: -0.07,
        lLegY: 0.08,
        lKneeX: -0.10,
        lFootX: 0.16,
        lFootZ: 0.06,
        rLegX: 0.12,
        rLegZ: 0.08,
        rLegY: -0.08,
        rKneeX: -0.20,
        rFootX: 0.08,
        rFootZ: -0.07,
        bounceAmp: 0.005,
        bounceFreq: 1.8,
        swayAmp: 0.028,
        dualStrike: false,
      };
    default:
      return {
        signatureExpr: null,
        hipDrop: 0.018,
        hipYaw: faction === 'axiom' ? 0.08 : -0.08,
        hipRoll: 0.0,
        spinePitch: -0.04,
        spineYaw: faction === 'axiom' ? -0.05 : 0.05,
        chestPitch: -0.02,
        chestYaw: 0.0,
        lShZ: -0.02,
        rShZ: 0.02,
        lArmZ: 1.16,
        rArmZ: -1.16,
        lArmX: 0.12,
        rArmX: 0.12,
        lArmY: 0.0,
        rArmY: 0.0,
        lForeY: -0.28,
        rForeY: 0.28,
        lHandZ: 0.0,
        rHandZ: 0.0,
        lGrip: 0.45,
        rGrip: 0.45,
        lLegX: 0.10,
        lLegZ: -0.07,
        lLegY: 0.04,
        lKneeX: -0.18,
        lFootX: 0.08,
        lFootZ: 0.06,
        rLegX: -0.08,
        rLegZ: 0.07,
        rLegY: -0.04,
        rKneeX: -0.14,
        rFootX: 0.22,
        rFootZ: -0.06,
        bounceAmp: 0.006,
        bounceFreq: 2.0,
        swayAmp: 0.022,
        dualStrike: false,
      };
  }
}

function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

const SLOT_Z = [-2.55, -0.85, 0.85, 2.55];

export function computeBattleHomePosition(team: TeamId, slotIndex: number): THREE.Vector3 {
  const z = SLOT_Z[slotIndex % 4] ?? 0;
  const isInner = slotIndex === 1 || slotIndex === 2;
  const x = team === 'teamA' ? (isInner ? -4.25 : -4.78) : isInner ? 4.25 : 4.78;
  return new THREE.Vector3(x, 0, z);
}

/**
 * Non-wireframe Fresnel cellular curved arc shield shader (REQ-REND-007 & vfx-language.md).
 * Center opacity stays <= 0.08 so the character remains clearly readable behind the ward.
 */
function createFresnelShieldMaterial(faction: Faction): THREE.ShaderMaterial {
  const color = new THREE.Color(
    faction === 'axiom' ? PALETTE.semantic.shieldAxiom : PALETTE.semantic.shieldRite,
  );
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: color },
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uIsAxiom: { value: faction === 'axiom' ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uIsAxiom;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        float fresnel = pow(1.0 - clamp(dot(N, normalize(vViewDir)), 0.0, 1.0), 2.3);
        vec2 grid = vUv * (uIsAxiom > 0.5 ? vec2(10.0, 7.0) : vec2(7.0, 5.0));
        vec2 f = abs(fract(grid - 0.5) - 0.5);
        float cellEdge = 1.0 - smoothstep(0.41, 0.48, max(f.x, f.y));
        float sweep = 0.85 + 0.15 * sin(uTime * 2.4 + vUv.y * 6.0);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x)
                       * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float alpha = (0.05 + fresnel * 0.46 + (1.0 - cellEdge) * fresnel * 0.18) * sweep * edgeFade * uOpacity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.56));
      }
    `,
  });
}

/**
 * Grounded 3D Anime Character Unit supporting VRM 0.x humanoids (SpringBones, 14 expressions,
 * vowel lip-sync, eye lookAt, auto-blink), GLB animated constructs (AnimationMixer),
 * Fresnel arc barriers, Dual-Dialect status telegraphs, and Bayer 4x4 camera dither.
 */
export class AnimeActorUnit {
  public readonly unitId: string;
  public readonly characterId: string;
  public readonly team: TeamId;
  public readonly slotIndex: number;
  public readonly faction: Faction;
  public readonly group: THREE.Group;
  public readonly actorPivot: THREE.Group;
  public readonly homePosition: THREE.Vector3;

  private readonly battleHomePosition: THREE.Vector3;
  private readonly battleFacingY: number;
  private baseFacingY: number;

  private rig: RigAssembly;
  private blockyHero: BlockyHeroRigInstance | null = null;
  private externalCinematicControl = false;
  private customVrm: VRM | null = null;
  private headBone: THREE.Object3D | null = null;
  private customRoot: THREE.Group | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private animActions = new Map<string, THREE.AnimationAction>();
  private activeClipName: string | null = null;

  private activeToonMaterials: AnimeToonMaterialInstance[] = [];
  private activeOutlineInstances: AnimeOutlineInstance[] = [];
  private activeOutlineMeshes: THREE.Mesh[] = [];
  private hitTargets: THREE.Object3D[] = [];
  private customDisposables: Array<{ dispose: () => void }> = [];

  private readonly contactShadow: THREE.Mesh;
  private readonly floorRing: THREE.Mesh;
  private readonly targetHalo: THREE.Mesh;
  private readonly activeBeacon: THREE.Mesh;
  private readonly shieldArc: THREE.Mesh;
  private readonly shieldMat: THREE.ShaderMaterial;
  private readonly channelRing: THREE.Mesh;
  private readonly vectorLockGroup: THREE.Group;
  private readonly riteSigilGroup: THREE.Group;
  private readonly sealBadge: THREE.Mesh;
  private readonly hexBurnGroup: THREE.Group;

  private readonly ownDisposables: Array<{ dispose: () => void }> = [];

  private currentPose: ActorPose = 'idle';
  private poseTimer = 0;
  private gesture: CutsceneGesture = 'idle';
  private gestureTimer = 0;
  private hitFlash = 0;
  private idleSeed = Math.random() * Math.PI * 2;
  private headHeight = 1.85;
  private alive = true;
  private disposed = false;
  private modelReady = false;
  private enableOutlines: boolean;
  private cameraDither = 1.0;
  private isHovered = false;
  private isTargetValid = false;
  private isTargetSelected = false;
  private tacticalRingsHidden = false;

  // Motion impulses (lunge, cast lift, hit recoil)
  private lungeTimer = 0;
  private lungeDuration = 0;
  private lungeVector = new THREE.Vector3();
  private castLiftTimer = 0;
  private castLiftDuration = 0;
  private castLiftHeight = 0.22;
  private recoilTimer = 0;
  private recoilVector = new THREE.Vector3();

  // VRM face life & full-body stance state (REQ-CUT-002 & REQ-CUT-003)
  private readonly stance: HeroStanceProfile;
  private restHipsY = 0.92;
  private isActiveTurn = false;
  private targetEmotion: VrmExpressionName = 'neutral';
  private emotionWeight = 0;
  private exprCurrentWeights = new Map<string, number>();
  private exprNameLookup = new Map<string, string>();
  private blinkTimer = 1.4 + Math.random() * 2.6;
  private blinkPhase = -1;
  private saccadeTimer = 1.8 + Math.random() * 2.2;
  private saccadeYaw = 0;
  private saccadePitch = 0;
  private lookAtWorldTarget: THREE.Vector3 | null = null;
  private currentLookYaw = 0;
  private currentLookPitch = 0;
  private lookAtDummy = new THREE.Object3D();

  // Scratch vectors (zero per-frame allocations)
  private readonly tmpHeadForward = new THREE.Vector3(0, 0, 1);
  private readonly tmpHeadUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpHeadQuat = new THREE.Quaternion();
  private readonly tmpHeadWorldPos = new THREE.Vector3();
  private readonly tmpToTarget = new THREE.Vector3();

  constructor(unit: UnitState, enableOutlines = true) {
    this.unitId = unit.unitId;
    this.characterId = unit.characterId;
    this.team = unit.team;
    this.slotIndex = unit.slotIndex;
    this.faction = unit.faction;
    this.enableOutlines = enableOutlines;
    this.stance = getHeroStanceProfile(unit.characterId, unit.faction);

    this.battleHomePosition = computeBattleHomePosition(unit.team, unit.slotIndex);
    this.homePosition = this.battleHomePosition.clone();
    this.battleFacingY = unit.team === 'teamA' ? Math.PI / 2 : -Math.PI / 2;
    this.baseFacingY = this.battleFacingY;

    this.group = new THREE.Group();
    this.group.position.copy(this.homePosition);
    this.group.rotation.y = this.baseFacingY;

    this.actorPivot = new THREE.Group();
    this.group.add(this.actorPivot);

    // 1. Synchronous fallback rig (kept hidden for Stage 1 manifest models so blocky placeholders never flash)
    this.rig = buildStylizedActorRig(unit.characterId, unit.unitId, enableOutlines);
    const stage1Modeled =
      unit.characterId === 'kaelen' ||
      unit.characterId === 'sera' ||
      unit.characterId === 'lyra' ||
      unit.characterId === 'dante' ||
      unit.characterId === 'enemy_choir_stigmatist' ||
      unit.characterId === 'enemy_rail_hound';
    if (stage1Modeled) {
      this.rig.modelRoot.visible = false;
    } else {
      this.modelReady = true;
    }
    this.actorPivot.add(this.rig.modelRoot);
    this.headHeight = this.rig.headHeight;
    this.activeToonMaterials = [...this.rig.toonMaterials];
    this.activeOutlineMeshes = [...this.rig.outlineMeshes];
    this.hitTargets = [...this.rig.hitTargets];

    // 2. Grounded contact shadow disc
    const contactGeo = new THREE.CircleGeometry(0.56, 28);
    const contactMat = new THREE.MeshBasicMaterial({
      color: getFactionShadowTintHex(unit.faction),
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.ownDisposables.push(contactGeo, contactMat);
    this.contactShadow = new THREE.Mesh(contactGeo, contactMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.008;
    this.group.add(this.contactShadow);

    // 3. Domain-tinted tactical footing ring
    const domainHex = DOMAIN_META[unit.domain].color;
    const ringGeo = new THREE.RingGeometry(0.56, 0.61, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: domainHex,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ownDisposables.push(ringGeo, ringMat);
    this.floorRing = new THREE.Mesh(ringGeo, ringMat);
    this.floorRing.rotation.x = -Math.PI / 2;
    this.floorRing.position.y = 0.014;
    this.group.add(this.floorRing);

    // 4. Active turn indicator ring
    const activeGeo = new THREE.RingGeometry(0.67, 0.74, 40);
    const activeMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crossphase.seam,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ownDisposables.push(activeGeo, activeMat);
    this.activeBeacon = new THREE.Mesh(activeGeo, activeMat);
    this.activeBeacon.rotation.x = -Math.PI / 2;
    this.activeBeacon.position.y = 0.018;
    this.activeBeacon.visible = false;
    this.group.add(this.activeBeacon);

    // 5. Target selection reticle
    const targetGeo = new THREE.RingGeometry(0.75, 0.85, 40);
    const targetMat = new THREE.MeshBasicMaterial({
      color: PALETTE.rite.bronzeLight,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ownDisposables.push(targetGeo, targetMat);
    this.targetHalo = new THREE.Mesh(targetGeo, targetMat);
    this.targetHalo.rotation.x = -Math.PI / 2;
    this.targetHalo.position.y = 0.022;
    this.targetHalo.visible = false;
    this.group.add(this.targetHalo);

    // 6. Non-wireframe Fresnel cellular curved arc Shield (120 deg facing opponent, REQ-REND-007)
    const shieldGeo = new THREE.SphereGeometry(
      1.02,
      20,
      14,
      -Math.PI * 0.34,
      Math.PI * 0.68,
      Math.PI * 0.16,
      Math.PI * 0.68,
    );
    shieldGeo.rotateY(-Math.PI / 2);
    this.shieldMat = createFresnelShieldMaterial(unit.faction);
    this.ownDisposables.push(shieldGeo, this.shieldMat);
    this.shieldArc = new THREE.Mesh(shieldGeo, this.shieldMat);
    this.shieldArc.position.set(0, 0.96, 0.12);
    this.shieldArc.visible = false;
    this.group.add(this.shieldArc);

    // 7. Channeling floor telegraph ring
    const chanGeo = new THREE.RingGeometry(0.84, 0.96, unit.faction === 'axiom' ? 8 : 32);
    const chanMat = new THREE.MeshBasicMaterial({
      color: PALETTE.semantic.channelWarn,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ownDisposables.push(chanGeo, chanMat);
    this.channelRing = new THREE.Mesh(chanGeo, chanMat);
    this.channelRing.rotation.x = -Math.PI / 2;
    this.channelRing.position.y = 0.026;
    this.channelRing.visible = false;
    this.group.add(this.channelRing);

    // 8. Vector Lock status: 3 waist-height Axiom calibration corner brackets
    this.vectorLockGroup = new THREE.Group();
    this.vectorLockGroup.position.set(0, 1.0, 0);
    const bracketGeo = new THREE.BoxGeometry(0.18, 0.028, 0.028);
    const bracketMat = new THREE.MeshBasicMaterial({
      color: PALETTE.axiom.tealLight,
      transparent: true,
      opacity: 0.88,
    });
    this.ownDisposables.push(bracketGeo, bracketMat);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(bracketGeo, bracketMat);
      b.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      b.rotation.y = -a + Math.PI / 2;
      this.vectorLockGroup.add(b);
    }
    this.vectorLockGroup.visible = false;
    this.group.add(this.vectorLockGroup);

    // 9. Rite Sigil status: bronze-oxblood floor ring + chest-offset seal (0.42m off face axis)
    this.riteSigilGroup = new THREE.Group();
    const sigilFloorGeo = new THREE.RingGeometry(0.46, 0.53, 28);
    const sigilFloorMat = new THREE.MeshBasicMaterial({
      color: PALETTE.rite.oxbloodBright,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sigilMedallionGeo = new THREE.RingGeometry(0.08, 0.12, 16);
    const sigilMedallionMat = new THREE.MeshBasicMaterial({
      color: PALETTE.rite.bronzeLight,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ownDisposables.push(sigilFloorGeo, sigilFloorMat, sigilMedallionGeo, sigilMedallionMat);
    const sigilFloor = new THREE.Mesh(sigilFloorGeo, sigilFloorMat);
    sigilFloor.rotation.x = -Math.PI / 2;
    sigilFloor.position.y = 0.022;
    const sigilMedallion = new THREE.Mesh(sigilMedallionGeo, sigilMedallionMat);
    sigilMedallion.position.set(0.42, 1.08, 0.14);
    this.riteSigilGroup.add(sigilFloor, sigilMedallion);
    this.riteSigilGroup.visible = false;
    this.group.add(this.riteSigilGroup);

    // 10. Seal status: oxblood wax-knot badge
    const sealGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sealMat = new THREE.MeshBasicMaterial({ color: PALETTE.rite.oxblood });
    this.ownDisposables.push(sealGeo, sealMat);
    this.sealBadge = new THREE.Mesh(sealGeo, sealMat);
    this.sealBadge.position.set(-0.42, 1.15, 0.18);
    this.sealBadge.visible = false;
    this.group.add(this.sealBadge);

    // 11. Hex Burn status: small warm shoulder embers
    this.hexBurnGroup = new THREE.Group();
    const emberGeo = new THREE.OctahedronGeometry(0.045, 0);
    const emberMat = new THREE.MeshBasicMaterial({ color: PALETTE.semantic.hpCaution });
    this.ownDisposables.push(emberGeo, emberMat);
    for (let i = 0; i < 4; i += 1) {
      const m = new THREE.Mesh(emberGeo, emberMat);
      m.position.set(i % 2 === 0 ? -0.36 : 0.36, 1.15 + i * 0.08, 0.06);
      this.hexBurnGroup.add(m);
    }
    this.hexBurnGroup.visible = false;
    this.group.add(this.hexBurnGroup);

    // 12. Prefer promoted in-house Blocky-Stylized v2.4 Hero Rig when available (e.g. Kaelen Stage 1!)
    if (hasBlockyHeroRig(unit.characterId)) {
      this.mountBlockyHeroRig(unit.characterId, unit.unitId);
    } else {
      // Fallback: asynchronously upgrade to VRM / GLB model from manifest.json
      void this.tryUpgradeToCustomModel(unit.characterId, unit.unitId, unit.faction);
    }
  }

  private mountBlockyHeroRig(characterId: string, unitId: string): void {
    const hero = createBlockyHeroRig(characterId, this.enableOutlines);
    if (!hero) return;

    this.actorPivot.remove(this.rig.modelRoot);
    this.rig.disposables.forEach((d) => d.dispose());

    this.blockyHero = hero;
    this.customRoot = hero.root;
    this.headBone = hero.headBone;
    this.headHeight = hero.headHeight;

    const hitList: THREE.Object3D[] = [];
    hero.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.unitId = unitId;
        hitList.push(obj);
      }
    });
    this.hitTargets = hitList;

    this.mixer = new THREE.AnimationMixer(hero.root);
    for (const [clipName, clip] of Object.entries(hero.clips)) {
      const action = this.mixer.clipAction(clip);
      this.animActions.set(clipName.toLowerCase(), action);
    }
    this.playBlockyClip('idle', true);
    hero.setExpression('determined');
    hero.groundFeetToFloor(0);

    this.actorPivot.add(hero.root);
    this.modelReady = true;
  }

  public getBlockyHero(): BlockyHeroRigInstance | null {
    return this.blockyHero;
  }

  public setExternalCinematicControl(active: boolean): void {
    this.externalCinematicControl = active;
    if (!active && this.blockyHero && this.alive) {
      this.activeClipName = null;
      this.playBlockyClip(this.isActiveTurn ? 'ready' : 'idle', true);
    }
  }

  public scrubBlockyClip(clipName: BlockyHeroClipName, timeSec: number): void {
    if (!this.blockyHero || !this.mixer) return;
    const key = clipName.toLowerCase();
    const target = this.animActions.get(key);
    if (!target) return;
    for (const action of this.animActions.values()) {
      if (action !== target) {
        action.stop();
        action.enabled = false;
      }
    }
    target.enabled = true;
    target.setEffectiveWeight(1);
    target.play();
    target.time = timeSec;
    this.mixer.update(0);
    this.blockyHero.groundFeetToFloor(0);
    this.activeClipName = key;
  }

  public scrubBlockyUltimate(timeSec: number): void {
    this.scrubBlockyClip('ultimate', timeSec);
  }

  public playVictoryClip(): void {
    if (!this.blockyHero || !this.alive) return;
    this.currentPose = 'cast';
    this.blockyHero.setExpression('smirk');
    this.playBlockyClip('victory', false);
  }

  public setHitFlashExternal(amount: number): void {
    if (this.blockyHero) {
      this.blockyHero.setHitFlash(amount);
    } else {
      for (const mat of this.activeToonMaterials) {
        mat.setHitFlash(amount);
      }
    }
  }

  private playBlockyClip(name: BlockyHeroClipName, loop: boolean): void {
    if (!this.blockyHero || !this.mixer) return;
    const key = name.toLowerCase();
    const target = this.animActions.get(key);
    if (!target) return;
    if (this.activeClipName === key && loop) return;

    for (const action of this.animActions.values()) {
      if (action !== target) action.fadeOut(0.12);
    }
    target.reset();
    target.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    target.clampWhenFinished = !loop;
    target.fadeIn(0.12).play();
    this.activeClipName = key;
  }

  private async tryUpgradeToCustomModel(
    combatantId: string,
    unitId: string,
    faction: Faction,
  ): Promise<void> {
    const loaded = await loadOptionalActorModel(combatantId, unitId, faction, this.enableOutlines);
    if (!loaded || this.disposed) {
      loaded?.disposables.forEach((d) => d.dispose());
      if (!this.disposed) {
        this.rig.modelRoot.visible = true;
        this.modelReady = true;
      }
      return;
    }

    this.actorPivot.remove(this.rig.modelRoot);
    this.rig.disposables.forEach((d) => d.dispose());

    this.customRoot = loaded.root;
    this.customVrm = loaded.vrm;
    this.headBone = loaded.headBone;
    this.customDisposables = loaded.disposables;
    this.headHeight = loaded.headHeight;
    this.activeToonMaterials = loaded.toonMaterials;
    this.activeOutlineInstances = loaded.outlineInstances;
    this.activeOutlineMeshes = loaded.outlineMeshes;

    for (const mat of this.activeToonMaterials) mat.setCameraDither(this.cameraDither);
    for (const out of this.activeOutlineInstances) out.setCameraDither(this.cameraDither);

    if (this.customVrm?.lookAt) {
      this.customVrm.lookAt.target = this.lookAtDummy;
    }

    // Cache rest hips height & case-insensitive VRM expression names (supports Surprised & signature_expr!)
    const hipsNode = this.customVrm?.humanoid?.getNormalizedBoneNode('hips');
    if (hipsNode) {
      this.restHipsY = hipsNode.position.y;
    }
    this.exprNameLookup.clear();
    this.exprCurrentWeights.clear();
    if (this.customVrm?.expressionManager) {
      for (const expr of this.customVrm.expressionManager.expressions) {
        this.exprNameLookup.set(expr.expressionName.toLowerCase(), expr.expressionName);
      }
    }

    if (!this.customVrm && loaded.clips.length > 0) {
      this.mixer = new THREE.AnimationMixer(loaded.root);
      for (const clip of loaded.clips) {
        const action = this.mixer.clipAction(clip);
        this.animActions.set(clip.name.toLowerCase(), action);
      }
      this.playGlbClip('idle', true);
    }

    this.hitTargets = [...loaded.hitTargets];
    this.actorPivot.add(loaded.root);
    this.modelReady = true;
  }

  public isModelReady(): boolean {
    return this.modelReady;
  }

  private playGlbClip(name: string, loop: boolean): void {
    if (!this.mixer || this.animActions.size === 0) return;
    const key = name.toLowerCase();
    const target =
      this.animActions.get(key) ??
      Array.from(this.animActions.entries()).find(([k]) => k.includes(key))?.[1];
    if (!target || this.activeClipName === key) return;

    for (const action of this.animActions.values()) {
      if (action !== target) action.fadeOut(0.14);
    }
    target.reset();
    target.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    target.clampWhenFinished = !loop;
    target.fadeIn(0.14).play();
    this.activeClipName = key;
  }

  public getHitTargets(): THREE.Object3D[] {
    return this.hitTargets;
  }

  public getHeadWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    if (this.blockyHero) {
      return this.blockyHero.getHeadWorldPosition(target);
    }
    if (this.headBone) {
      this.headBone.getWorldPosition(target);
      target.y += 0.24;
      return target;
    }
    this.group.getWorldPosition(target);
    target.y += this.headHeight;
    return target;
  }

  public getCenterWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    if (this.blockyHero) {
      return this.blockyHero.getCenterWorldPosition(target);
    }
    this.group.getWorldPosition(target);
    target.y += Math.min(1.18, this.headHeight * 0.62);
    return target;
  }

  public getApproxBoundingBox(out = new THREE.Box3()): THREE.Box3 {
    const pos = this.group.position;
    const halfW = this.characterId === 'enemy_rail_hound' ? 0.34 : 0.29;
    out.min.set(pos.x - halfW, pos.y, pos.z - halfW);
    out.max.set(pos.x + halfW, pos.y + this.headHeight - 0.08, pos.z + halfW);
    return out;
  }

  public isAlive(): boolean {
    return this.alive;
  }

  public setTacticalRingsHidden(hidden: boolean): void {
    this.tacticalRingsHidden = hidden;
    if (hidden) {
      this.floorRing.visible = false;
      this.activeBeacon.visible = false;
      this.targetHalo.visible = false;
      this.channelRing.visible = false;
      this.shieldArc.visible = false;
    } else if (this.alive) {
      this.floorRing.visible = true;
    }
  }

  public setCutsceneTransform(pos: THREE.Vector3, facingY: number): void {
    this.homePosition.copy(pos);
    this.baseFacingY = facingY;
    this.group.position.copy(pos);
    this.group.rotation.y = facingY;
  }

  public restoreBattleHome(): void {
    this.homePosition.copy(this.battleHomePosition);
    this.baseFacingY = this.battleFacingY;
    this.group.position.copy(this.battleHomePosition);
    this.group.rotation.y = this.battleFacingY;
    this.gesture = 'idle';
    this.setLookTarget(null);
    this.setLipSync(null, 0);
    this.setExpression('neutral', 0);
    this.setTacticalRingsHidden(false);
  }

  public setGesture(gesture: CutsceneGesture): void {
    this.gesture = gesture;
    this.gestureTimer = 0;
  }

  public setOutlinesEnabled(enabled: boolean): void {
    this.enableOutlines = enabled;
    if (this.blockyHero) {
      this.blockyHero.setOutlinesEnabled(enabled);
      return;
    }
    for (const mesh of this.activeOutlineMeshes) {
      mesh.visible = enabled;
    }
  }

  public setShadowMode(useRealtimeShadows: boolean): void {
    const mat = this.contactShadow.material as THREE.MeshBasicMaterial;
    mat.opacity = useRealtimeShadows ? 0.2 : 0.44;
  }

  public setCameraDither(alpha: number): void {
    const clamped = Math.max(0, Math.min(1, alpha));
    if (Math.abs(clamped - this.cameraDither) < 0.015) return;
    this.cameraDither = clamped;
    for (const mat of this.activeToonMaterials) {
      mat.setCameraDither(clamped);
    }
    for (const out of this.activeOutlineInstances) {
      out.setCameraDither(clamped);
    }
  }

  private resolveVrmExpression(name: string): string | null {
    return this.exprNameLookup.get(name.toLowerCase()) ?? null;
  }

  public setExpression(emotion: VrmExpressionName, weight = 1.0): void {
    this.targetEmotion = emotion;
    this.emotionWeight = Math.max(0, Math.min(1, weight));
    if (this.blockyHero) {
      this.blockyHero.setExpression(
        weight > 0.05 ? mapVrmEmotionToBlockyExpression(emotion) : 'neutral',
      );
    }
  }

  public setLipSync(vowel: VrmVowelName | null, weight = 0.72): void {
    const em = this.customVrm?.expressionManager;
    if (!em) return;
    const clamped = vowel ? Math.max(0, Math.min(1, weight)) : 0;
    for (const v of ALL_VOWELS) {
      const actual = this.resolveVrmExpression(v) ?? v;
      em.setValue(actual, v === vowel ? clamped : 0);
    }
  }

  public setLookTarget(worldTarget: THREE.Vector3 | null): void {
    this.lookAtWorldTarget = worldTarget ? worldTarget.clone() : null;
  }

  public triggerLunge(targetPos: THREE.Vector3, duration = 0.36, isMelee = false): void {
    this.currentPose = 'attack';
    this.poseTimer = 0;
    this.lungeDuration = Math.max(0.18, duration);
    this.lungeTimer = this.lungeDuration;
    this.lungeVector.subVectors(targetPos, this.homePosition);
    this.lungeVector.y = 0;
    const dist = this.lungeVector.length();
    if (dist > 0.01) {
      const travel = isMelee ? Math.max(0.6, dist - 1.45) : Math.min(0.75, dist * 0.2);
      this.lungeVector.normalize().multiplyScalar(travel);
    }
    this.setExpression('angry', 0.75);
    if (this.blockyHero) {
      this.blockyHero.setChargeLevel(0.65);
      this.blockyHero.setExpression('focused');
      this.playBlockyClip('skill', false);
    } else {
      this.playGlbClip('attack_lunge', false);
    }
  }

  public triggerCastLift(duration = 0.45, isUltimate = false): void {
    this.currentPose = 'cast';
    this.poseTimer = 0;
    this.castLiftDuration = Math.max(0.2, duration);
    this.castLiftTimer = this.castLiftDuration;
    this.castLiftHeight = this.blockyHero ? 0 : isUltimate ? 0.34 : 0.16;
    this.setExpression(isUltimate ? 'angry' : 'relaxed', 0.75);
    if (this.blockyHero) {
      this.blockyHero.setChargeLevel(isUltimate ? 1.5 : 0.7);
      this.blockyHero.setExpression(isUltimate ? 'shout' : 'determined');
      this.playBlockyClip(isUltimate ? 'ultimate' : 'skill', false);
    }
  }

  public triggerHitRecoil(sourcePos: THREE.Vector3, isCrit = false): void {
    this.currentPose = 'hit';
    this.poseTimer = 0;
    this.hitFlash = isCrit ? 1.0 : 0.8;
    this.recoilTimer = 0.28;
    this.recoilVector.subVectors(this.homePosition, sourcePos);
    this.recoilVector.y = 0;
    if (this.recoilVector.lengthSq() > 0.001) {
      this.recoilVector.normalize().multiplyScalar(isCrit ? 0.46 : 0.28);
    } else {
      this.recoilVector.set(this.team === 'teamA' ? -0.25 : 0.25, 0, 0);
    }
    this.setExpression('surprised', 0.85);
    if (this.blockyHero) {
      this.blockyHero.setExpression('hurt');
      this.playBlockyClip('hit', false);
    } else {
      this.playGlbClip('hit_react', false);
    }
  }

  public setTargetState(isValid: boolean, isSelected: boolean): void {
    this.isTargetValid = isValid;
    this.isTargetSelected = isSelected;
    this.refreshTargetVisual();
  }

  public setHovered(hovered: boolean): void {
    this.isHovered = hovered;
    this.refreshTargetVisual();
  }

  private refreshTargetVisual(): void {
    if (this.tacticalRingsHidden || !this.alive) {
      this.targetHalo.visible = false;
      return;
    }
    this.targetHalo.visible = this.isTargetSelected || (this.isTargetValid && this.isHovered);
    const mat = this.targetHalo.material as THREE.MeshBasicMaterial;
    mat.color.set(this.isTargetSelected ? PALETTE.rite.bronzeLight : PALETTE.crossphase.seam);
    mat.opacity = this.isTargetSelected ? 0.92 : 0.62;
  }

  public syncState(unit: UnitState, isActive: boolean): void {
    this.alive = unit.alive;
    this.isActiveTurn = isActive && unit.alive;
    const isChanneling = unit.statuses.some((s) => s.kind === 'channeling');
    this.shieldArc.visible = !this.tacticalRingsHidden && unit.alive && unit.shield > 0;
    this.channelRing.visible = !this.tacticalRingsHidden && unit.alive && isChanneling;
    this.activeBeacon.visible = !this.tacticalRingsHidden && unit.alive && isActive;

    for (const mat of this.activeToonMaterials) {
      mat.setRimIntensity(isActive ? 0.58 : 0.34);
    }

    const hasVectorLock = unit.statuses.some((s) => s.kind === 'vector_lock');
    const hasRiteSigil = unit.statuses.some((s) => s.kind === 'rite_sigil');
    const hasSeal = unit.statuses.some((s) => s.kind === 'seal');
    const hasHexBurn = unit.statuses.some((s) => s.kind === 'hex_burn');

    this.vectorLockGroup.visible = !this.tacticalRingsHidden && unit.alive && hasVectorLock;
    this.riteSigilGroup.visible = !this.tacticalRingsHidden && unit.alive && hasRiteSigil;
    this.sealBadge.visible = !this.tacticalRingsHidden && unit.alive && hasSeal;
    this.hexBurnGroup.visible = !this.tacticalRingsHidden && unit.alive && hasHexBurn;

    if (!unit.alive) {
      this.currentPose = 'ko';
      this.activeBeacon.visible = false;
      this.targetHalo.visible = false;
      this.floorRing.visible = false;
      this.contactShadow.visible = false;
    } else {
      this.floorRing.visible = !this.tacticalRingsHidden;
      this.contactShadow.visible = true;
      if (isChanneling && this.currentPose === 'idle') {
        this.currentPose = 'channel';
      } else if (!isChanneling && this.currentPose === 'channel') {
        this.currentPose = 'idle';
      }
    }
  }

  public update(dt: number, elapsed: number): void {
    if (this.externalCinematicControl) {
      return;
    }
    this.poseTimer += dt;
    this.gestureTimer += dt;

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 5.2);
      if (this.blockyHero) {
        this.blockyHero.setHitFlash(this.hitFlash);
      } else {
        for (const mat of this.activeToonMaterials) {
          mat.setHitFlash(this.hitFlash);
        }
      }
    }

    // Apply transient root impulses (lunge, cast lift, hit recoil) cleanly around homePosition
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;

    if (this.lungeTimer > 0) {
      this.lungeTimer = Math.max(0, this.lungeTimer - dt);
      const u = 1 - this.lungeTimer / Math.max(0.01, this.lungeDuration);
      const wave = Math.sin(u * Math.PI);
      offsetX += this.lungeVector.x * wave;
      offsetZ += this.lungeVector.z * wave;
      if (this.lungeTimer === 0 && this.currentPose === 'attack') {
        this.currentPose = 'idle';
        this.setExpression('neutral', 0);
        if (this.blockyHero) {
          this.blockyHero.setChargeLevel(0);
          this.playBlockyClip(this.isActiveTurn ? 'ready' : 'idle', true);
        } else {
          this.playGlbClip('idle', true);
        }
      }
    }

    if (this.castLiftTimer > 0) {
      this.castLiftTimer = Math.max(0, this.castLiftTimer - dt);
      const u = 1 - this.castLiftTimer / Math.max(0.01, this.castLiftDuration);
      offsetY += Math.sin(u * Math.PI) * this.castLiftHeight;
      if (this.castLiftTimer === 0 && this.currentPose === 'cast') {
        this.currentPose = 'idle';
        this.setExpression('neutral', 0);
        if (this.blockyHero) {
          this.blockyHero.setChargeLevel(0);
          this.playBlockyClip(this.isActiveTurn ? 'ready' : 'idle', true);
        }
      }
    }

    if (this.recoilTimer > 0) {
      this.recoilTimer = Math.max(0, this.recoilTimer - dt);
      const u = this.recoilTimer / 0.28;
      offsetX += this.recoilVector.x * u;
      offsetZ += this.recoilVector.z * u;
      if (this.recoilTimer === 0 && this.currentPose === 'hit') {
        this.currentPose = 'idle';
        this.setExpression('neutral', 0);
        if (this.blockyHero) {
          this.playBlockyClip(this.isActiveTurn ? 'ready' : 'idle', true);
        } else {
          this.playGlbClip('idle', true);
        }
      }
    }

    if (this.gesture === 'step_back') {
      const stepAmt = Math.min(1, this.gestureTimer * 2.4) * 0.24;
      offsetX -= Math.sin(this.baseFacingY) * stepAmt;
      offsetZ -= Math.cos(this.baseFacingY) * stepAmt;
    }

    this.group.position.set(
      this.homePosition.x + offsetX,
      this.homePosition.y + offsetY,
      this.homePosition.z + offsetZ,
    );
    this.group.rotation.y = this.baseFacingY;

    // Update Fresnel shield & status telegraphs
    if (this.shieldArc.visible) {
      this.shieldMat.uniforms.uTime.value = elapsed;
    }
    if (this.vectorLockGroup.visible) {
      this.vectorLockGroup.rotation.y = elapsed * 1.4;
    }
    if (this.riteSigilGroup.visible) {
      this.riteSigilGroup.rotation.y = -elapsed * 0.9;
    }
    if (this.sealBadge.visible) {
      this.sealBadge.rotation.y = elapsed * 2.0;
      this.sealBadge.position.y = 1.15 + Math.sin(elapsed * 3.2) * 0.04;
    }
    if (this.hexBurnGroup.visible) {
      this.hexBurnGroup.children.forEach((child, idx) => {
        child.position.y = 1.05 + ((elapsed * 0.45 + idx * 0.25) % 0.55);
      });
    }
    if (this.targetHalo.visible) {
      const pulse = 1 + Math.sin(elapsed * 5.5) * 0.055;
      this.targetHalo.scale.set(pulse, pulse, 1);
    }
    if (this.channelRing.visible) {
      this.channelRing.rotation.z =
        this.faction === 'axiom' ? elapsed * 1.6 : -elapsed * 1.2;
      const pulse = 1 + Math.sin(elapsed * 6.0) * 0.07;
      this.channelRing.scale.set(pulse, pulse, 1);
    }

    if (this.blockyHero) {
      if (this.currentPose === 'idle' && this.alive) {
        this.playBlockyClip(this.isActiveTurn ? 'ready' : 'idle', true);
        if (this.targetEmotion === 'neutral' || this.emotionWeight <= 0.05) {
          this.blockyHero.setExpression(this.isActiveTurn ? 'focused' : 'determined');
        }
      }
      this.mixer?.update(dt);
      if (!this.alive || this.currentPose === 'ko') {
        this.blockyHero.setExpression('hurt');
        this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, -0.32, 0.12);
        this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, -1.25, 0.12);
      } else {
        this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, 0, 0.2);
        this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, 0, 0.2);
        this.blockyHero.groundFeetToFloor(0);
      }
      const gazeTarget =
        this.lookAtWorldTarget ??
        this.tmpToTarget.set(
          this.homePosition.x + Math.sin(this.baseFacingY) * 6.0,
          1.15,
          this.homePosition.z + Math.cos(this.baseFacingY) * 6.0,
        );
      this.blockyHero.updateLookAndToon(dt, elapsed, gazeTarget, this.alive);
    } else if (this.customVrm) {
      this.updateVrmRig(dt, elapsed);
    } else if (this.mixer) {
      this.mixer.update(dt);
      this.updateGlbRootPose(elapsed);
    } else {
      this.updateStylizedRig(elapsed);
    }
  }

  private updateVrmRig(dt: number, elapsed: number): void {
    const vrm = this.customVrm;
    if (!vrm) return;

    const t = elapsed + this.idleSeed;
    const h = vrm.humanoid;
    const st = this.stance;

    const hips = h?.getNormalizedBoneNode('hips');
    const spine = h?.getNormalizedBoneNode('spine');
    const chest = h?.getNormalizedBoneNode('chest');
    const neck = h?.getNormalizedBoneNode('neck');
    const head = h?.getNormalizedBoneNode('head');
    const lShoulder = h?.getNormalizedBoneNode('leftShoulder');
    const rShoulder = h?.getNormalizedBoneNode('rightShoulder');
    const lUpper = h?.getNormalizedBoneNode('leftUpperArm');
    const rUpper = h?.getNormalizedBoneNode('rightUpperArm');
    const lLower = h?.getNormalizedBoneNode('leftLowerArm');
    const rLower = h?.getNormalizedBoneNode('rightLowerArm');
    const lHand = h?.getNormalizedBoneNode('leftHand');
    const rHand = h?.getNormalizedBoneNode('rightHand');
    const lUpperLeg = h?.getNormalizedBoneNode('leftUpperLeg');
    const rUpperLeg = h?.getNormalizedBoneNode('rightUpperLeg');
    const lLowerLeg = h?.getNormalizedBoneNode('leftLowerLeg');
    const rLowerLeg = h?.getNormalizedBoneNode('rightLowerLeg');
    const lFoot = h?.getNormalizedBoneNode('leftFoot');
    const rFoot = h?.getNormalizedBoneNode('rightFoot');

    // Organic dual-harmonic breathing & weight-shift rhythm
    const activeBoost = this.isActiveTurn ? 1.25 : 1.0;
    const breath = Math.sin(t * 2.1) * 0.022 + Math.sin(t * 4.2 + 0.7) * 0.005;
    const sway = Math.sin(t * (st.bounceFreq * 0.5)) * st.swayAmp * activeBoost;
    const bounce = Math.sin(t * st.bounceFreq) * st.bounceAmp * activeBoost;

    // Start from character's full-body signature stance (all signs empirically verified for VRM 0.x!)
    let hipDrop = st.hipDrop + Math.max(0, -bounce * 0.55);
    let hipYaw = st.hipYaw + sway * 0.7;
    let hipRoll = st.hipRoll + sway * 0.45;
    let spinePitch = st.spinePitch - breath * 0.45;
    let spineYaw = st.spineYaw - sway * 0.35;
    let chestPitch = st.chestPitch - breath * 0.85;
    let chestYaw = st.chestYaw + sway * 0.25;
    let lShZ = st.lShZ + breath * 0.4;
    let rShZ = st.rShZ - breath * 0.4;

    let lArmZ = st.lArmZ + Math.sin(t * 1.9) * 0.022;
    let rArmZ = st.rArmZ - Math.sin(t * 1.9 + 0.6) * 0.022;
    let lArmX = st.lArmX + breath * 0.7;
    let rArmX = st.rArmX - breath * 0.7;
    let lArmY = st.lArmY;
    let rArmY = st.rArmY;
    let lForeY = st.lForeY - Math.sin(t * st.bounceFreq) * 0.03;
    let rForeY = st.rForeY + Math.sin(t * st.bounceFreq + 0.5) * 0.03;
    let lHandZ = st.lHandZ;
    let rHandX = st.rHandX ?? 0;
    let rHandY = st.rHandY ?? 0;
    let rHandZ = st.rHandZ;
    let lGrip = st.lGrip;
    let rGrip = st.rGrip;

    let lLegX = st.lLegX + bounce * 1.4;
    let lLegZ = st.lLegZ - sway * 0.25;
    let lLegY = st.lLegY;
    let lKneeX = st.lKneeX - bounce * 2.4;
    let lFootX = st.lFootX + bounce * 1.0;
    let lFootZ = st.lFootZ;

    let rLegX = st.rLegX - bounce * 1.2;
    let rLegZ = st.rLegZ - sway * 0.25;
    let rLegY = st.rLegY;
    let rKneeX = st.rKneeX - bounce * 1.8;
    let rFootX = st.rFootX + bounce * 3.0;
    let rFootZ = st.rFootZ;

    let nodPitch = 0;
    let headRoll = Math.sin(t * 1.15) * 0.025;

    if (!this.alive || this.currentPose === 'ko') {
      this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, -0.22, 0.12);
      this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, -1.15, 0.12);
      lGrip = 0.15;
      rGrip = 0.15;
    } else {
      this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, 0, 0.18);
      this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, 0, 0.18);

      switch (this.currentPose) {
        case 'attack': {
          // Non-linear anime combat cadence: Anticipation (0..0.22) -> Strike (0.22..0.46) -> Hold (0.46..0.62) -> Follow-through & Settle (0.62..1.0)
          const dur = Math.max(0.28, this.lungeDuration || 0.42);
          const u = Math.min(1, this.poseTimer / dur);
          let wind = 0;
          let strike = 0;
          if (u < 0.22) {
            wind = easeInOutCubic(u / 0.22);
          } else if (u < 0.46) {
            const p = easeOutExpo((u - 0.22) / 0.24);
            wind = 1 - p;
            strike = p;
          } else if (u < 0.62) {
            strike = 1.0;
          } else {
            const s = easeOutBack((u - 0.62) / 0.38);
            strike = Math.max(0, 1 - s);
          }

          hipDrop += wind * 0.055 + strike * 0.025;
          hipYaw += -0.24 * wind + 0.34 * strike;
          spinePitch = -0.18 * wind - 0.24 * strike;
          spineYaw = -0.28 * wind + 0.38 * strike;
          chestYaw = -0.18 * wind + 0.26 * strike;

          // Braced forward lunge leg crouch
          lLegX += 0.16 * strike + 0.08 * wind;
          lKneeX -= 0.24 * wind + 0.18 * strike;
          lFootX += 0.14 * wind + 0.06 * strike;
          rLegX -= 0.18 * strike;
          rKneeX -= 0.16 * wind;

          if (st.dualStrike) {
            // Sera dual cross-slash with Twin Inertia Tonfa-Blades!
            lArmZ = THREE.MathUtils.lerp(0.86, 0.48, strike) + 0.12 * wind;
            rArmZ = THREE.MathUtils.lerp(-0.86, -0.44, strike) - 0.12 * wind;
            lArmX = -0.24 * wind + 0.92 * strike;
            rArmX = -0.32 * wind + 1.02 * strike;
            lForeY = -0.95 * wind - 0.28 * strike;
            rForeY = 0.95 * wind + 0.26 * strike;
          } else {
            // Single primary weapon forward drive + off-hand counterweight
            rArmZ = THREE.MathUtils.lerp(st.rArmZ, -0.52, strike) - 0.18 * wind;
            rArmX = -0.28 * wind + 0.96 * strike;
            rForeY = 0.85 * wind + 0.22 * strike;
            lArmZ = st.lArmZ - 0.18 * strike;
            lArmX = 0.16 * wind - 0.28 * strike;
          }
          lGrip = 0.92;
          rGrip = 0.95;
          break;
        }
        case 'cast': {
          // Coil gather (0..0.28) -> Surge upward & flare (0.28..0.64) -> Settle (0.64..1.0)
          const dur = Math.max(0.36, this.castLiftDuration || 0.48);
          const u = Math.min(1, this.poseTimer / dur);
          let gather = 0;
          let surge = 0;
          if (u < 0.28) {
            gather = easeInOutCubic(u / 0.28);
          } else if (u < 0.64) {
            const p = easeOutExpo((u - 0.28) / 0.36);
            gather = 1 - p;
            surge = p;
          } else {
            surge = 1 - easeInOutCubic((u - 0.64) / 0.36);
          }
          hipDrop += gather * 0.048 - surge * 0.015;
          spinePitch = -0.14 * gather + 0.10 * surge;
          chestPitch = -0.06 * gather + 0.08 * surge;
          lArmZ = THREE.MathUtils.lerp(st.lArmZ, 0.56, surge) + 0.10 * gather;
          rArmZ = THREE.MathUtils.lerp(st.rArmZ, -0.56, surge) - 0.10 * gather;
          lArmX = 0.42 * gather + 0.78 * surge;
          rArmX = 0.42 * gather + 0.78 * surge;
          lForeY = -0.92 * gather - 0.22 * surge;
          rForeY = 0.92 * gather + 0.22 * surge;
          lKneeX -= 0.20 * gather;
          rKneeX -= 0.20 * gather;
          break;
        }
        case 'hit': {
          // Sharp whip-back impact (0..0.22) -> damped absorption & recovery (0.22..1.0)
          const u = Math.min(1, this.poseTimer / 0.34);
          const recoil = u < 0.22 ? easeOutExpo(u / 0.22) : 1 - easeInOutCubic((u - 0.22) / 0.78);
          hipDrop += recoil * 0.042;
          spinePitch = 0.24 * recoil; // +X leans BACKWARD on hit!
          chestPitch = 0.14 * recoil;
          spineYaw = -0.16 * recoil;
          nodPitch = -0.22 * recoil;
          lArmZ = st.lArmZ - 0.32 * recoil;
          rArmZ = st.rArmZ + 0.32 * recoil;
          lArmX = 0.24 * recoil;
          rArmX = 0.24 * recoil;
          lKneeX -= 0.24 * recoil;
          rKneeX -= 0.24 * recoil;
          lFootX += 0.16 * recoil;
          rFootX += 0.16 * recoil;
          break;
        }
        case 'channel': {
          const pulse = Math.sin(t * 4.4) * 0.035;
          hipDrop += 0.028 + pulse * 0.35;
          spinePitch = -0.08 + pulse;
          lArmZ = 0.74;
          rArmZ = -0.74;
          lArmX = 0.58 + pulse;
          rArmX = 0.58 - pulse;
          lForeY = -0.68;
          rForeY = 0.68;
          lKneeX -= 0.16;
          rKneeX -= 0.16;
          break;
        }
        default: {
          // Cutscene speaker & listener gestures layered cleanly on full-body stance (REQ-CUT-003)
          if (this.gesture === 'nod') {
            nodPitch = Math.sin(Math.min(1, this.gestureTimer * 3.4) * Math.PI * 2) * 0.16;
          } else if (this.gesture === 'raise_weapon') {
            rArmZ = -0.68;
            rArmX = 0.54;
            rForeY = 0.64;
            spineYaw += 0.10;
            rGrip = 0.90;
          } else if (this.gesture === 'hand_out') {
            lArmZ = 0.74;
            lArmX = 0.52;
            lForeY = -0.32;
            lGrip = 0.18;
          } else if (this.gesture === 'shift_weight') {
            hipYaw += 0.14;
            hipRoll += 0.05;
            spineYaw -= 0.08;
            spinePitch = -0.05;
          }
          break;
        }
      }
    }

    const blend = Math.min(1, dt * 13.5);
    const fastBlend = Math.min(1, dt * 16.0);

    if (hips) {
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, this.restHipsY - hipDrop, blend);
      hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, hipYaw, blend);
      hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, hipRoll, blend);
    }
    if (spine) {
      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, spinePitch, blend);
      spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, spineYaw, blend);
    }
    if (chest) {
      chest.rotation.x = THREE.MathUtils.lerp(chest.rotation.x, chestPitch, blend);
      chest.rotation.y = THREE.MathUtils.lerp(chest.rotation.y, chestYaw, blend);
    }
    if (lShoulder) lShoulder.rotation.z = THREE.MathUtils.lerp(lShoulder.rotation.z, lShZ, blend);
    if (rShoulder) rShoulder.rotation.z = THREE.MathUtils.lerp(rShoulder.rotation.z, rShZ, blend);
    if (lUpper) {
      lUpper.rotation.z = THREE.MathUtils.lerp(lUpper.rotation.z, lArmZ, fastBlend);
      lUpper.rotation.x = THREE.MathUtils.lerp(lUpper.rotation.x, lArmX, fastBlend);
      lUpper.rotation.y = THREE.MathUtils.lerp(lUpper.rotation.y, lArmY, fastBlend);
    }
    if (rUpper) {
      rUpper.rotation.z = THREE.MathUtils.lerp(rUpper.rotation.z, rArmZ, fastBlend);
      rUpper.rotation.x = THREE.MathUtils.lerp(rUpper.rotation.x, rArmX, fastBlend);
      rUpper.rotation.y = THREE.MathUtils.lerp(rUpper.rotation.y, rArmY, fastBlend);
    }
    if (lLower) lLower.rotation.y = THREE.MathUtils.lerp(lLower.rotation.y, lForeY, fastBlend);
    if (rLower) rLower.rotation.y = THREE.MathUtils.lerp(rLower.rotation.y, rForeY, fastBlend);
    if (lHand) lHand.rotation.z = THREE.MathUtils.lerp(lHand.rotation.z, lHandZ, blend);
    if (rHand) {
      rHand.rotation.x = THREE.MathUtils.lerp(rHand.rotation.x, rHandX, blend);
      rHand.rotation.y = THREE.MathUtils.lerp(rHand.rotation.y, rHandY, blend);
      rHand.rotation.z = THREE.MathUtils.lerp(rHand.rotation.z, rHandZ, blend);
    }

    // Legs & grounded feet
    if (lUpperLeg) {
      lUpperLeg.rotation.x = THREE.MathUtils.lerp(lUpperLeg.rotation.x, lLegX, blend);
      lUpperLeg.rotation.z = THREE.MathUtils.lerp(lUpperLeg.rotation.z, lLegZ, blend);
      lUpperLeg.rotation.y = THREE.MathUtils.lerp(lUpperLeg.rotation.y, lLegY, blend);
    }
    if (rUpperLeg) {
      rUpperLeg.rotation.x = THREE.MathUtils.lerp(rUpperLeg.rotation.x, rLegX, blend);
      rUpperLeg.rotation.z = THREE.MathUtils.lerp(rUpperLeg.rotation.z, rLegZ, blend);
      rUpperLeg.rotation.y = THREE.MathUtils.lerp(rUpperLeg.rotation.y, rLegY, blend);
    }
    if (lLowerLeg) lLowerLeg.rotation.x = THREE.MathUtils.lerp(lLowerLeg.rotation.x, lKneeX, blend);
    if (rLowerLeg) rLowerLeg.rotation.x = THREE.MathUtils.lerp(rLowerLeg.rotation.x, rKneeX, blend);
    if (lFoot) {
      lFoot.rotation.x = THREE.MathUtils.lerp(lFoot.rotation.x, lFootX, blend);
      lFoot.rotation.z = THREE.MathUtils.lerp(lFoot.rotation.z, lFootZ, blend);
    }
    if (rFoot) {
      rFoot.rotation.x = THREE.MathUtils.lerp(rFoot.rotation.x, rFootX, blend);
      rFoot.rotation.z = THREE.MathUtils.lerp(rFoot.rotation.z, rFootZ, blend);
    }

    // Curl fingers into natural combat weapon grip / relaxed hand curl!
    const lCurl = lGrip * 0.95;
    for (const fname of LEFT_FINGER_BONES) {
      const fnode = h?.getNormalizedBoneNode(fname);
      if (fnode) fnode.rotation.z = THREE.MathUtils.lerp(fnode.rotation.z, lCurl, blend);
    }
    const rCurl = -rGrip * 0.95;
    for (const fname of RIGHT_FINGER_BONES) {
      const fnode = h?.getNormalizedBoneNode(fname);
      if (fnode) fnode.rotation.z = THREE.MathUtils.lerp(fnode.rotation.z, rCurl, blend);
    }
    const lThumb = h?.getNormalizedBoneNode('leftThumbProximal');
    if (lThumb) lThumb.rotation.y = THREE.MathUtils.lerp(lThumb.rotation.y, -lGrip * 0.45, blend);
    const rThumb = h?.getNormalizedBoneNode('rightThumbProximal');
    if (rThumb) rThumb.rotation.y = THREE.MathUtils.lerp(rThumb.rotation.y, rGrip * 0.45, blend);

    // Smooth eye & head lookAt + organic idle micro-saccades (~140ms damp)
    let desiredYaw = 0;
    let desiredPitch = 0;
    if (this.lookAtWorldTarget && this.alive && head) {
      head.getWorldPosition(this.tmpHeadWorldPos);
      this.tmpToTarget.subVectors(this.lookAtWorldTarget, this.tmpHeadWorldPos);
      const worldYaw = Math.atan2(this.tmpToTarget.x, this.tmpToTarget.z);
      let relYaw = worldYaw - this.group.rotation.y;
      while (relYaw > Math.PI) relYaw -= Math.PI * 2;
      while (relYaw < -Math.PI) relYaw += Math.PI * 2;
      desiredYaw = THREE.MathUtils.clamp(relYaw, -0.58, 0.58);
      const horiz = Math.max(0.01, Math.hypot(this.tmpToTarget.x, this.tmpToTarget.z));
      desiredPitch = THREE.MathUtils.clamp(-Math.atan2(this.tmpToTarget.y, horiz), -0.28, 0.28);
      this.lookAtDummy.position.copy(this.lookAtWorldTarget);
    } else if (this.gesture === 'glance') {
      desiredYaw = 0.28 * Math.sin(Math.min(1, this.gestureTimer * 1.4) * Math.PI);
    } else if (this.alive) {
      // Subtle living micro-saccade glances toward battlefield / opponent
      this.saccadeTimer -= dt;
      if (this.saccadeTimer <= 0) {
        this.saccadeTimer = 1.6 + Math.random() * 2.4;
        this.saccadeYaw = (Math.random() - 0.5) * 0.16;
        this.saccadePitch = (Math.random() - 0.45) * 0.07;
      }
      desiredYaw = this.saccadeYaw - hipYaw * 0.45;
      desiredPitch = this.saccadePitch;
      if (head) {
        head.getWorldPosition(this.tmpHeadWorldPos);
        const lookAngle = this.group.rotation.y + desiredYaw * 1.6;
        this.lookAtDummy.position.set(
          this.tmpHeadWorldPos.x + Math.sin(lookAngle) * 3.5,
          this.tmpHeadWorldPos.y - desiredPitch * 1.8,
          this.tmpHeadWorldPos.z + Math.cos(lookAngle) * 3.5,
        );
      }
    }

    const lookLerp = Math.min(1, dt * 8.5);
    this.currentLookYaw = THREE.MathUtils.lerp(this.currentLookYaw, desiredYaw, lookLerp);
    this.currentLookPitch = THREE.MathUtils.lerp(this.currentLookPitch, desiredPitch, lookLerp);

    if (neck) {
      neck.rotation.y = this.currentLookYaw * 0.4;
      neck.rotation.x = this.currentLookPitch * 0.35 + nodPitch * 0.4;
      neck.rotation.z = headRoll * 0.35;
    }
    if (head) {
      head.rotation.y = this.currentLookYaw * 0.6;
      head.rotation.x = this.currentLookPitch * 0.65 + nodPitch * 0.6;
      head.rotation.z = headRoll * 0.65;
    }

    // Damped expression blending + automatic hero signature expression + natural auto-blink (REQ-CUT-002)
    const em = vrm.expressionManager;
    if (em && this.alive) {
      const exprBlend = Math.min(1, dt * 11.0);
      const hasExplicitEmotion = this.targetEmotion !== 'neutral' && this.emotionWeight > 0.02;

      for (const name of ALL_EMOTIONS) {
        const resolved = this.resolveVrmExpression(name);
        if (!resolved) continue;
        const targetVal = hasExplicitEmotion && name === this.targetEmotion ? this.emotionWeight : 0;
        const prev = this.exprCurrentWeights.get(resolved) ?? 0;
        const next = THREE.MathUtils.lerp(prev, targetVal, exprBlend);
        this.exprCurrentWeights.set(resolved, next);
        em.setValue(resolved, next > 0.004 ? next : 0);
      }

      // Engage hero's canon signature expression (e.g., Sera's cocky_grin) during active turn / idle confidence!
      if (st.signatureExpr) {
        const sigResolved = this.resolveVrmExpression(st.signatureExpr);
        if (sigResolved) {
          let sigTarget = 0;
          if (!hasExplicitEmotion && this.currentPose === 'idle') {
            sigTarget = this.isActiveTurn ? 0.58 : 0.24 + 0.10 * Math.max(0, Math.sin(t * 0.75));
          }
          const prev = this.exprCurrentWeights.get(sigResolved) ?? 0;
          const next = THREE.MathUtils.lerp(prev, sigTarget, exprBlend);
          this.exprCurrentWeights.set(sigResolved, next);
          em.setValue(sigResolved, next > 0.004 ? next : 0);
        }
      }

      // Natural auto-blink every 3.0 - 5.0 seconds
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0 && this.blinkPhase < 0) {
        this.blinkPhase = 0;
      }
      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt / 0.14;
        if (this.blinkPhase >= 1) {
          em.setValue('blink', 0);
          this.blinkPhase = -1;
          this.blinkTimer = 3.0 + Math.random() * 2.0;
        } else {
          em.setValue('blink', Math.sin(this.blinkPhase * Math.PI));
        }
      }
    }

    vrm.update(dt);

    // Push live world head forward/up axes into Face, Eye, & Hair Toon Shader v3 (REQ-REND-002)
    if (head) {
      head.getWorldQuaternion(this.tmpHeadQuat);
      this.tmpHeadForward.set(0, 0, 1).applyQuaternion(this.tmpHeadQuat);
      this.tmpHeadUp.set(0, 1, 0).applyQuaternion(this.tmpHeadQuat);
      for (const mat of this.activeToonMaterials) {
        if (
          mat.materialClass === 'face' ||
          mat.materialClass === 'hair' ||
          mat.materialClass === 'eye'
        ) {
          mat.setHeadAxes(this.tmpHeadForward, this.tmpHeadUp);
        }
      }
    }
  }

  private updateGlbRootPose(elapsed: number): void {
    const t = elapsed + this.idleSeed;
    if (!this.alive || this.currentPose === 'ko') {
      this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, -0.25, 0.12);
      this.actorPivot.rotation.z = THREE.MathUtils.lerp(this.actorPivot.rotation.z, 1.2, 0.12);
      return;
    }
    this.actorPivot.rotation.z = THREE.MathUtils.lerp(this.actorPivot.rotation.z, 0, 0.16);
    this.actorPivot.position.y = Math.sin(t * 2.4) * 0.014;
  }

  private updateStylizedRig(elapsed: number): void {
    const t = elapsed + this.idleSeed;
    const { hips, spine, head, leftArm, rightArm, orbitNode, isHumanoid } = this.rig;

    if (!this.alive || this.currentPose === 'ko') {
      this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, -0.35, 0.12);
      this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, -1.25, 0.12);
      return;
    }

    this.actorPivot.position.y = THREE.MathUtils.lerp(this.actorPivot.position.y, 0, 0.16);
    this.actorPivot.rotation.x = THREE.MathUtils.lerp(this.actorPivot.rotation.x, 0, 0.16);

    orbitNode.rotation.y = elapsed * (this.faction === 'axiom' ? 1.15 : -0.9);
    orbitNode.position.y = (isHumanoid ? 1.32 : 1.22) + Math.sin(t * 2.3) * 0.05;

    const breath = Math.sin(t * 2.2) * 0.025;
    switch (this.currentPose) {
      case 'attack': {
        const swing = Math.sin(Math.min(1, this.poseTimer * 4.5) * Math.PI);
        spine.rotation.x = 0.24 * swing;
        rightArm.rotation.x = -1.25 * swing;
        leftArm.rotation.x = 0.35 * swing;
        break;
      }
      case 'cast': {
        const lift = Math.sin(Math.min(1, this.poseTimer * 3.4) * Math.PI);
        leftArm.rotation.x = -1.1 * lift;
        rightArm.rotation.x = -1.1 * lift;
        spine.rotation.x = -0.1 * lift;
        break;
      }
      case 'hit': {
        const recoil = Math.sin(Math.min(1, this.poseTimer * 6.0) * Math.PI);
        spine.rotation.x = -0.3 * recoil;
        head.rotation.x = -0.22 * recoil;
        break;
      }
      case 'channel': {
        leftArm.rotation.x = -0.8 + Math.sin(t * 5) * 0.1;
        rightArm.rotation.x = -0.8 + Math.cos(t * 5) * 0.1;
        spine.rotation.x = -0.06;
        break;
      }
      default: {
        hips.position.y = (isHumanoid ? 0.86 : hips.position.y) + breath * (isHumanoid ? 0.6 : 0);
        spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, breath * 0.6, 0.16);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, Math.sin(t * 1.4) * 0.03, 0.16);
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, Math.sin(t * 1.8) * 0.06, 0.16);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.14 - Math.sin(t * 1.8) * 0.06, 0.16);
        break;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    this.mixer = null;
    if (this.blockyHero) {
      this.blockyHero.dispose();
      this.blockyHero = null;
    } else if (this.customRoot) {
      this.customDisposables.forEach((d) => d.dispose());
      this.customDisposables = [];
    } else {
      this.rig.disposables.forEach((d) => d.dispose());
    }
    this.ownDisposables.forEach((d) => d.dispose());
  }
}
