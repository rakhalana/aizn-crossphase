import * as THREE from 'three';

/**
 * Shared Blocky-Contoured Stylized Rig Kit (v2.4 standard):
 * Canonical 32-bone humanoid skeleton, super-ellipse contoured loft builder,
 * runtime boot grounding solver, and shared hero instance contract for all
 * Blocky-Stylized playable heroes and humanoid enemies.
 */
export const BLOCKY_HUMANOID_BONE_NAMES = [
  'root',
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'upperArmL',
  'forearmL',
  'handL',
  'shoulderR',
  'upperArmR',
  'forearmR',
  'handR',
  'weaponMount',
  'railSlide',
  'muzzle',
  'coatTailL',
  'coatTailR',
  'coatTailBack',
  'thighL',
  'shinL',
  'footL',
  'thighR',
  'shinR',
  'footR',
  'hairBangL',
  'hairBangR',
  'hairBack',
  'chargeLever',
  'barrelWingUpper',
  'barrelWingLower',
] as const;

export type BlockyHumanoidBoneName = (typeof BLOCKY_HUMANOID_BONE_NAMES)[number];

export type BlockyHeroExpression =
  | 'neutral'
  | 'determined'
  | 'focused'
  | 'smirk'
  | 'shout'
  | 'hurt'
  | 'shocked'
  | 'blink';

export type BlockyHeroClipName = 'idle' | 'ready' | 'skill' | 'ultimate' | 'hit' | 'victory';

export interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  p?: number;
  xOff?: number;
  zOff?: number;
}

export interface BlockyHeroRigInstance {
  characterId: string;
  root: THREE.Group;
  headBone: THREE.Object3D;
  drawCallCount: number;
  headHeight: number;
  clips: Record<BlockyHeroClipName, THREE.AnimationClip>;
  setExpression: (expr: BlockyHeroExpression) => void;
  setChargeLevel: (level: number) => void;
  setHitFlash: (amount: number) => void;
  setOutlinesEnabled: (enabled: boolean) => void;
  groundFeetToFloor: (floorY?: number) => void;
  getHeadWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getMuzzleWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  getLeverWorldPosition?: (out?: THREE.Vector3) => THREE.Vector3;
  getCenterWorldPosition: (out?: THREE.Vector3) => THREE.Vector3;
  updateLookAndToon: (
    dt: number,
    elapsed: number,
    lookTargetWorld: THREE.Vector3 | null,
    allowAutoBlink?: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Multi-slice super-ellipse loft geometry builder shared across Blocky-Stylized characters.
 */
export function createContouredLoft(
  slices: LoftSlice[],
  radialSegs = 14,
  closeBottom = true,
  closeTop = true,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringVerts = radialSegs + 1;

  const yMin = slices[0].y;
  const yMax = slices[slices.length - 1].y;
  const ySpan = Math.max(0.0001, yMax - yMin);

  for (let s = 0; s < slices.length; s += 1) {
    const sl = slices[s];
    const p = sl.p ?? 2.35;
    const exp = 2 / p;
    const xOff = sl.xOff ?? 0;
    const zOff = sl.zOff ?? 0;
    const vCoord = (sl.y - yMin) / ySpan;

    for (let r = 0; r <= radialSegs; r += 1) {
      const u = r / radialSegs;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const x = xOff + Math.sign(ct) * Math.pow(Math.abs(ct), exp) * sl.rx;
      const z = zOff + Math.sign(st) * Math.pow(Math.abs(st), exp) * sl.rz;
      positions.push(x, sl.y, z);
      uvs.push(u, vCoord);
    }
  }

  for (let s = 0; s < slices.length - 1; s += 1) {
    for (let r = 0; r < radialSegs; r += 1) {
      const a = s * ringVerts + r;
      const b = a + 1;
      const c = (s + 1) * ringVerts + r;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (closeBottom && slices.length > 0) {
    const sl = slices[0];
    const centerIdx = positions.length / 3;
    positions.push(sl.xOff ?? 0, sl.y, sl.zOff ?? 0);
    uvs.push(0.5, 0);
    for (let r = 0; r < radialSegs; r += 1) {
      indices.push(centerIdx, r, r + 1);
    }
  }

  if (closeTop && slices.length > 0) {
    const sl = slices[slices.length - 1];
    const base = (slices.length - 1) * ringVerts;
    const centerIdx = positions.length / 3;
    positions.push(sl.xOff ?? 0, sl.y, sl.zOff ?? 0);
    uvs.push(0.5, 1);
    for (let r = 0; r < radialSegs; r += 1) {
      indices.push(centerIdx, base + r + 1, base + r);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _tmpSoleL = new THREE.Vector3();
const _tmpSoleR = new THREE.Vector3();

/**
 * Runtime grounding solver: guarantees the lowest boot sole touches `floorY` cleanly
 * with zero floor sinking or floating across all clips.
 */
export function groundRigFeetToFloor(
  root: THREE.Object3D,
  footL: THREE.Object3D,
  footR: THREE.Object3D,
  floorY = 0,
  soleOffsetY = -0.055,
): void {
  root.position.y = 0;
  root.updateMatrixWorld(true);
  _tmpSoleL.set(0, soleOffsetY, 0.04).applyMatrix4(footL.matrixWorld);
  _tmpSoleR.set(0, soleOffsetY, 0.04).applyMatrix4(footR.matrixWorld);
  const lowestY = Math.min(_tmpSoleL.y, _tmpSoleR.y);
  const deltaY = floorY - lowestY;
  if (Math.abs(deltaY) > 0.0002) {
    root.position.y += deltaY;
    root.updateMatrixWorld(true);
  }
}

export function mapVrmEmotionToBlockyExpression(
  emotion: 'neutral' | 'happy' | 'angry' | 'sad' | 'relaxed' | 'surprised',
): BlockyHeroExpression {
  switch (emotion) {
    case 'happy':
      return 'smirk';
    case 'angry':
      return 'determined';
    case 'sad':
      return 'hurt';
    case 'relaxed':
      return 'focused';
    case 'surprised':
      return 'shocked';
    default:
      return 'neutral';
  }
}
