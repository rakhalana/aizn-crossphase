import * as THREE from 'three';
import { getCombatantById } from '../data/combatants';
import { DOMAIN_META } from '../data/domains';
import type { CombatantDefinition } from '../engine/types';
import {
  type AnimeToonMaterialInstance,
  attachOutlineMesh,
  createAnimeOutlineMaterial,
  createAnimeToonMaterial,
  type ToonRampRow,
} from './AnimeToonMaterial';

export interface RigAssembly {
  modelRoot: THREE.Group;
  hips: THREE.Object3D;
  spine: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  orbitNode: THREE.Object3D;
  toonMaterials: AnimeToonMaterialInstance[];
  outlineMeshes: THREE.Mesh[];
  hitTargets: THREE.Object3D[];
  headHeight: number;
  isHumanoid: boolean;
  disposables: Array<{ dispose: () => void }>;
}

interface HumanoidPalette {
  skin: number;
  hair: number;
  hairTip: string;
  eyeTop: string;
  eyeBottom: string;
  coat: number;
  inner: number;
  trim: number;
  pants: number;
  scaleY: number;
  hairStyle: 'spiky' | 'bob_visor' | 'neat_glasses' | 'wolfcut' | 'parted' | 'veil_long' | 'tail' | 'long_flowing' | 'undercut' | 'twintail' | 'hooded' | 'helmet';
  skirt?: boolean;
}

const HUMANOID_PALETTES: Record<string, HumanoidPalette> = {
  kaelen: {
    skin: 0xf6dfd0,
    hair: 0xc9ced2,
    hairTip: '#A9E0D8',
    eyeTop: '#1E665D',
    eyeBottom: '#2F8F83',
    coat: 0x2d4668,
    inner: 0xe6e4dc,
    trim: 0x1f6e66,
    pants: 0x262a2e,
    scaleY: 1.0,
    hairStyle: 'spiky',
  },
  sera: {
    skin: 0xf7e1d4,
    hair: 0x12161e,
    hairTip: '#287D75',
    eyeTop: '#B08A4A',
    eyeBottom: '#D69A3A',
    coat: 0xedebe4,
    inner: 0x4d5a66,
    trim: 0x287d75,
    pants: 0x262a2e,
    scaleY: 0.91,
    hairStyle: 'bob_visor',
  },
  renji: {
    skin: 0xf3d9c8,
    hair: 0x25264a,
    hairTip: '#ECEAE3',
    eyeTop: '#2E4A7D',
    eyeBottom: '#3C5B82',
    coat: 0xeceae3,
    inner: 0xa66e7c,
    trim: 0xd98b93,
    pants: 0x262a2e,
    scaleY: 1.03,
    hairStyle: 'neat_glasses',
  },
  mira: {
    skin: 0xefd0ba,
    hair: 0xb84d1e,
    hairTip: '#E0762E',
    eyeTop: '#9A631B',
    eyeBottom: '#C9892B',
    coat: 0xc27b24,
    inner: 0x2c2b2a,
    trim: 0xe0762e,
    pants: 0x262a2e,
    scaleY: 0.96,
    hairStyle: 'wolfcut',
  },
  noel: {
    skin: 0xf3ddd0,
    hair: 0xe6e9ec,
    hairTip: '#A8D8E2',
    eyeTop: '#2E4A7D',
    eyeBottom: '#2F657A',
    coat: 0xdcddd8,
    inner: 0x475059,
    trim: 0x8c9aa6,
    pants: 0x262a2e,
    scaleY: 1.06,
    hairStyle: 'parted',
  },
  lyra: {
    skin: 0xf8e4d8,
    hair: 0xe5cfa0,
    hairTip: '#C6A15B',
    eyeTop: '#7A1F2B',
    eyeBottom: '#C6A15B',
    coat: 0xdfc592,
    inner: 0x7a2430,
    trim: 0xb08a4a,
    pants: 0x4b1824,
    scaleY: 0.94,
    hairStyle: 'veil_long',
    skirt: true,
  },
  dante: {
    skin: 0xf5ddd0,
    hair: 0x2a1d24,
    hairTip: '#44635C',
    eyeTop: '#1E665D',
    eyeBottom: '#D6B577',
    coat: 0x3b2a3a,
    inner: 0xefe8da,
    trim: 0xb08a4a,
    pants: 0x1b1830,
    scaleY: 0.99,
    hairStyle: 'tail',
  },
  isolde: {
    skin: 0xf8e3d6,
    hair: 0x7d202f,
    hairTip: '#D87A8C',
    eyeTop: '#7A1F2B',
    eyeBottom: '#D19344',
    coat: 0x2b1218,
    inner: 0x8b2232,
    trim: 0xc99b52,
    pants: 0x1b1830,
    scaleY: 0.96,
    hairStyle: 'long_flowing',
    skirt: true,
  },
  malakor: {
    skin: 0xedd3c1,
    hair: 0x4e545c,
    hairTip: '#D6CFC4',
    eyeTop: '#7A421D',
    eyeBottom: '#B57B32',
    coat: 0x17151a,
    inner: 0x6e1d28,
    trim: 0xa9823f,
    pants: 0x14131e,
    scaleY: 1.07,
    hairStyle: 'undercut',
  },
  vespera: {
    skin: 0xf4e2df,
    hair: 0x24182b,
    hairTip: '#D87A8C',
    eyeTop: '#6E1D28',
    eyeBottom: '#D87A8C',
    coat: 0x493058,
    inner: 0xcfc3ae,
    trim: 0xd87a8c,
    pants: 0x1b1830,
    scaleY: 0.93,
    hairStyle: 'twintail',
    skirt: true,
  },
  boss_malakor_tribunal: {
    skin: 0xedd3c1,
    hair: 0x4e545c,
    hairTip: '#B08A4A',
    eyeTop: '#9C2626',
    eyeBottom: '#D6B577',
    coat: 0x1d111a,
    inner: 0x7a1f2b,
    trim: 0xb08a4a,
    pants: 0x14131e,
    scaleY: 1.18,
    hairStyle: 'undercut',
  },
  enemy_vector_enforcer: {
    skin: 0x262a2e,
    hair: 0x14181f,
    hairTip: '#2F8F83',
    eyeTop: '#1E665D',
    eyeBottom: '#A9E0D8',
    coat: 0x262a2e,
    inner: 0x14181f,
    trim: 0x2f8f83,
    pants: 0x14181f,
    scaleY: 0.98,
    hairStyle: 'helmet',
  },
  enemy_choir_stigmatist: {
    skin: 0xe6d2c8,
    hair: 0x2b1019,
    hairTip: '#9C2B3B',
    eyeTop: '#7A1F2B',
    eyeBottom: '#B08A4A',
    coat: 0x4a1826,
    inner: 0x1f1018,
    trim: 0xb08a4a,
    pants: 0x1b1830,
    scaleY: 0.96,
    hairStyle: 'hooded',
    skirt: true,
  },
  enemy_salt_acolyte: {
    skin: 0xe8d5cc,
    hair: 0xd6cfc7,
    hairTip: '#B08A4A',
    eyeTop: '#7C5D2B',
    eyeBottom: '#DFC592',
    coat: 0xe5e0d8,
    inner: 0x5f1728,
    trim: 0xb08a4a,
    pants: 0x2b141c,
    scaleY: 0.97,
    hairStyle: 'hooded',
    skirt: true,
  },
  elite_effigy_weaver: {
    skin: 0xf1dfd8,
    hair: 0x240e1d,
    hairTip: '#9C2B3B',
    eyeTop: '#7A1F2B',
    eyeBottom: '#D6B577',
    coat: 0x3b1322,
    inner: 0x14131e,
    trim: 0xb08a4a,
    pants: 0x1b1830,
    scaleY: 1.12,
    hairStyle: 'hooded',
    skirt: true,
  },
  elite_choir_executioner: {
    skin: 0x262a2e,
    hair: 0x14181f,
    hairTip: '#2F8F83',
    eyeTop: '#2F8F83',
    eyeBottom: '#E9E7DF',
    coat: 0x263242,
    inner: 0x14181f,
    trim: 0x2f8f83,
    pants: 0x14181f,
    scaleY: 1.12,
    hairStyle: 'helmet',
  },
  elite_choir_cantor: {
    skin: 0xf5e2da,
    hair: 0x7a1f2b,
    hairTip: '#B08A4A',
    eyeTop: '#9C2B3B',
    eyeBottom: '#D6B577',
    coat: 0x5b1828,
    inner: 0x1b1830,
    trim: 0xb08a4a,
    pants: 0x1b1830,
    scaleY: 1.1,
    hairStyle: 'hooded',
    skirt: true,
  },
};

const faceTextureCache = new Map<string, THREE.CanvasTexture>();

function createAnimeFaceTexture(id: string, pal: HumanoidPalette): THREE.CanvasTexture {
  const cached = faceTextureCache.get(id);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const skinHex = `#${pal.skin.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, size, size);

    if (pal.hairStyle === 'helmet') {
      // Tactical Axiom glowing telemetry visor across helmet front
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = pal.eyeTop;
      ctx.fillRect(72, 114, 112, 26);
      ctx.fillStyle = '#D8EBE8';
      ctx.fillRect(80, 121, 96, 8);
    } else {
      // Center of UV front on SphereGeometry (u = 0.5 -> x = 128, v = 0.5 -> y = 128)
      const drawEye = (cx: number, flip: number) => {
        ctx.save();
        ctx.translate(cx, 126);

        // Soft upper eyelid shadow
        ctx.fillStyle = 'rgba(200, 130, 118, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, -4, 18, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp white sclera
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(0, 2, 14, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Gradient anime iris
        const irisGrad = ctx.createLinearGradient(0, -10, 0, 14);
        irisGrad.addColorStop(0, pal.eyeTop);
        irisGrad.addColorStop(1, pal.eyeBottom);
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(flip * 1.2, 3, 9.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Deep pupil
        ctx.fillStyle = '#14181F';
        ctx.beginPath();
        ctx.ellipse(flip * 1.2, 4, 4.2, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dual anime catchlights
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(flip * -3.5, -2.5, 3.6, 0, Math.PI * 2);
        ctx.arc(flip * 4.2, 7.5, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Bold stylized upper eyelash arch
        ctx.strokeStyle = '#1A1218';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.quadraticCurveTo(0, -14, 16, -3);
        ctx.stroke();

        // Eyebrow
        ctx.strokeStyle = '#2B1F28';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-13, -18);
        ctx.quadraticCurveTo(0, -22, 13, -17);
        ctx.stroke();

        ctx.restore();
      };

      drawEye(102, 1);
      drawEye(154, -1);

      // Subtle warm anime cheek blush
      ctx.fillStyle = 'rgba(244, 114, 140, 0.16)';
      ctx.beginPath();
      ctx.ellipse(88, 146, 12, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(168, 146, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate anime nose shadow dot & confident mouth
      ctx.fillStyle = 'rgba(165, 102, 90, 0.65)';
      ctx.fillRect(127, 143, 2, 4);

      ctx.strokeStyle = '#8C4E4A';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(118, 158);
      ctx.quadraticCurveTo(128, 162, 138, 157);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  faceTextureCache.set(id, tex);
  return tex;
}

const CONSTRUCT_IDS = new Set([
  'enemy_rail_hound',
  'enemy_pylon_construct',
  'enemy_effigy_husk',
  'boss_siege_colossus',
  'boss_archon_meridian',
  'relay_axiom_node',
  'relay_rite_reliquary',
]);

export function isMechanicalConstruct(combatantId: string): boolean {
  return CONSTRUCT_IDS.has(combatantId);
}

/**
 * Builds either a cel-shaded articulated 3D Anime Humanoid or an engineered hard-surface
 * Construct / Boss assembly with signature weapon props, warm shadow ramps, and ink outlines.
 */
export function buildStylizedActorRig(
  combatantId: string,
  unitId: string,
  enableOutlines: boolean,
): RigAssembly {
  const def = getCombatantById(combatantId);
  if (isMechanicalConstruct(combatantId)) {
    return buildConstructRig(def, unitId, enableOutlines);
  }
  return buildAnimeHumanoidRig(def, unitId, enableOutlines);
}

function buildAnimeHumanoidRig(
  def: CombatantDefinition,
  unitId: string,
  enableOutlines: boolean,
): RigAssembly {
  const pal = HUMANOID_PALETTES[def.id] ?? HUMANOID_PALETTES.kaelen;
  const factionRim = def.faction === 'axiom' ? 0x2f8f83 : 0x9c2b3b;
  const clothRamp: ToonRampRow = def.faction === 'axiom' ? 'axiom' : 'rite';

  const modelRoot = new THREE.Group();
  const toonMaterials: AnimeToonMaterialInstance[] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const hitTargets: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const outlineMat = createAnimeOutlineMaterial(0.015, def.faction === 'axiom' ? 0x14181f : 0x2a1a1e);
  disposables.push(outlineMat);

  const makeToon = (
    color: number,
    rampRow: ToonRampRow,
    extra: Partial<Parameters<typeof createAnimeToonMaterial>[0]> = {},
  ) => {
    const inst = createAnimeToonMaterial({
      color,
      rampRow,
      rimColor: factionRim,
      rimStrength: 0.44,
      ...extra,
    });
    toonMaterials.push(inst);
    disposables.push(inst.material);
    return inst.material;
  };

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    withOutline = true,
  ): THREE.Mesh => {
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.userData.unitId = unitId;
    parent.add(mesh);
    hitTargets.push(mesh);
    if (withOutline) {
      const outline = attachOutlineMesh(mesh, outlineMat);
      outline.visible = enableOutlines;
      outlineMeshes.push(outline);
    }
    return mesh;
  };

  const skinMat = makeToon(pal.skin, 'skin', { faceNormalBias: 0.3 });
  const faceMat = makeToon(0xffffff, 'skin', {
    map: createAnimeFaceTexture(def.id, pal),
    faceNormalBias: 0.65,
    rimStrength: 0.25,
  });
  const hairMat = makeToon(pal.hair, clothRamp, { rimColor: pal.hairTip, rimStrength: 0.55 });
  const coatMat = makeToon(pal.coat, clothRamp, { doubleSided: true });
  const innerMat = makeToon(pal.inner, clothRamp);
  const trimMat = makeToon(pal.trim, 'metal', {
    emissiveColor: pal.trim,
    emissiveIntensity: 0.32,
  });
  const pantsMat = makeToon(pal.pants, clothRamp);
  const metalMat = makeToon(0x94a3b8, 'metal', { rimStrength: 0.6 });

  // Articulated hierarchy: hips -> spine -> head / arms / legs
  const hips = new THREE.Group();
  hips.position.y = 0.86;
  modelRoot.add(hips);

  const spine = new THREE.Group();
  spine.position.y = 0.08;
  hips.add(spine);

  // Legs (left & right with knee boots)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0, 0);
  hips.add(leftLeg);
  addMesh(leftLeg, new THREE.CylinderGeometry(0.075, 0.06, 0.48, 8), pantsMat, [0, -0.24, 0]);
  addMesh(leftLeg, new THREE.CylinderGeometry(0.065, 0.072, 0.38, 8), coatMat, [0, -0.66, 0]);
  addMesh(leftLeg, new THREE.BoxGeometry(0.13, 0.08, 0.2), coatMat, [0, -0.82, 0.04]);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0, 0);
  hips.add(rightLeg);
  addMesh(rightLeg, new THREE.CylinderGeometry(0.075, 0.06, 0.48, 8), pantsMat, [0, -0.24, 0]);
  addMesh(rightLeg, new THREE.CylinderGeometry(0.065, 0.072, 0.38, 8), coatMat, [0, -0.66, 0]);
  addMesh(rightLeg, new THREE.BoxGeometry(0.13, 0.08, 0.2), coatMat, [0, -0.82, 0.04]);

  // Sculpted Torso, Collar, Sash & Coat Tails / Pleated Skirt
  addMesh(spine, new THREE.CylinderGeometry(0.16, 0.13, 0.46, 10), innerMat, [0, 0.23, 0]);
  addMesh(spine, new THREE.CylinderGeometry(0.19, 0.16, 0.34, 10), coatMat, [0, 0.28, -0.01]);
  // Crisp tactical belt / waist trim
  addMesh(spine, new THREE.CylinderGeometry(0.155, 0.165, 0.06, 10), trimMat, [0, 0.05, 0]);
  // High stylized anime collar
  addMesh(spine, new THREE.CylinderGeometry(0.12, 0.15, 0.1, 10, 1, true), coatMat, [0, 0.48, -0.01]);

  if (pal.skirt) {
    // Flared pleated anime skirt + split coat tail
    addMesh(hips, new THREE.CylinderGeometry(0.16, 0.34, 0.48, 12, 1, true), coatMat, [0, -0.2, 0]);
    addMesh(hips, new THREE.CylinderGeometry(0.17, 0.35, 0.04, 12, 1, true), trimMat, [0, -0.43, 0]);
  } else {
    // Split anime trenchcoat panels (back + two side flaps for open front legs)
    addMesh(hips, new THREE.BoxGeometry(0.32, 0.56, 0.04), coatMat, [0, -0.24, -0.14], [0.16, 0, 0]);
    addMesh(hips, new THREE.BoxGeometry(0.14, 0.5, 0.04), coatMat, [-0.18, -0.22, -0.02], [0.06, 0.4, 0.12]);
    addMesh(hips, new THREE.BoxGeometry(0.14, 0.5, 0.04), coatMat, [0.18, -0.22, -0.02], [0.06, -0.4, -0.12]);
  }

  // Head with sculpted anime proportions & painted anime face texture
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  spine.add(head);
  addMesh(head, new THREE.CylinderGeometry(0.055, 0.06, 0.11, 8), skinMat, [0, 0.03, 0]);

  const headSphere = new THREE.SphereGeometry(0.195, 16, 14);
  // Rotate sphere so UV u=0.5 faces directly +Z (front of character)
  headSphere.rotateY(-Math.PI / 2);
  addMesh(head, headSphere, faceMat, [0, 0.21, 0]);

  // Layered Anime Hair & Character Headgear
  addMesh(head, new THREE.SphereGeometry(0.208, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, [0, 0.22, -0.015]);
  // Front swept bangs (3 tapered anime locks framing the eyes)
  for (const [bx, bz, rotZ] of [
    [-0.1, 0.16, 0.28],
    [0.01, 0.185, -0.12],
    [0.11, 0.155, -0.32],
  ] as const) {
    addMesh(head, new THREE.ConeGeometry(0.052, 0.18, 5), hairMat, [bx, 0.26, bz], [0.22, 0, rotZ]);
  }

  if (pal.hairStyle === 'spiky') {
    for (let i = -2; i <= 2; i += 1) {
      addMesh(
        head,
        new THREE.ConeGeometry(0.058, 0.22, 5),
        hairMat,
        [i * 0.06, 0.36, -0.04 - Math.abs(i) * 0.03],
        [-0.4, 0, -i * 0.28],
      );
    }
  } else if (pal.hairStyle === 'bob_visor') {
    addMesh(head, new THREE.CylinderGeometry(0.21, 0.18, 0.2, 10, 1, true, Math.PI * 0.35, Math.PI * 1.3), hairMat, [0, 0.18, -0.02]);
    // Translucent cyan half-visor
    const visorMat = new THREE.MeshBasicMaterial({
      color: 0x2f8f83,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    disposables.push(visorMat);
    addMesh(head, new THREE.CylinderGeometry(0.215, 0.215, 0.075, 12, 1, true, -0.75, 1.5), visorMat, [0, 0.21, 0.01], [0, 0, 0], false);
  } else if (pal.hairStyle === 'veil_long' || pal.hairStyle === 'long_flowing') {
    addMesh(head, new THREE.ConeGeometry(0.21, 0.62, 8), hairMat, [0, -0.02, -0.16], [0.24, 0, 0]);
    if (pal.hairStyle === 'veil_long') {
      addMesh(head, new THREE.CylinderGeometry(0.18, 0.26, 0.32, 10, 1, true), coatMat, [0, 0.24, -0.05], [0.18, 0, 0]);
    }
  } else if (pal.hairStyle === 'twintail') {
    addMesh(head, new THREE.ConeGeometry(0.07, 0.54, 6), hairMat, [-0.22, 0.02, -0.1], [0.15, 0, 0.25]);
    addMesh(head, new THREE.ConeGeometry(0.07, 0.54, 6), hairMat, [0.22, 0.02, -0.1], [0.15, 0, -0.25]);
  } else if (pal.hairStyle === 'tail') {
    addMesh(head, new THREE.ConeGeometry(0.07, 0.44, 6), hairMat, [0, 0.04, -0.22], [0.42, 0, 0]);
  } else if (pal.hairStyle === 'hooded') {
    addMesh(head, new THREE.ConeGeometry(0.26, 0.48, 8), coatMat, [0, 0.32, -0.04], [-0.25, 0, 0]);
  } else if (pal.hairStyle === 'neat_glasses') {
    addMesh(head, new THREE.BoxGeometry(0.18, 0.05, 0.02), trimMat, [0, 0.21, 0.195], [0, 0, 0], false);
  }

  // Arms (left & right with sleeves + hands)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.23, 0.41, 0);
  spine.add(leftArm);
  addMesh(leftArm, new THREE.CylinderGeometry(0.062, 0.052, 0.48, 8), coatMat, [0, -0.22, 0]);
  addMesh(leftArm, new THREE.SphereGeometry(0.05, 8, 8), skinMat, [0, -0.48, 0]);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.23, 0.41, 0);
  spine.add(rightArm);
  addMesh(rightArm, new THREE.CylinderGeometry(0.062, 0.052, 0.48, 8), coatMat, [0, -0.22, 0]);
  addMesh(rightArm, new THREE.SphereGeometry(0.05, 8, 8), skinMat, [0, -0.48, 0]);

  // Orbit node for floating weapons / astrolabe / needles / blades
  const orbitNode = new THREE.Group();
  orbitNode.position.set(0, 1.32, -0.18);
  modelRoot.add(orbitNode);

  // Attach Signature 3D Weapon Props per Character Dossier
  switch (def.id) {
    case 'kaelen': {
      // Type-07 Folding Coil-Carbine (twin rails + cyan plasma core)
      const rifle = new THREE.Group();
      rifle.position.set(0, -0.46, 0.16);
      rifle.rotation.x = Math.PI * 0.42;
      rightArm.add(rifle);
      addMesh(rifle, new THREE.BoxGeometry(0.09, 0.88, 0.08), metalMat, [0, 0.26, 0]);
      addMesh(rifle, new THREE.BoxGeometry(0.03, 0.72, 0.03), trimMat, [0, 0.34, 0.04], [0, 0, 0], false);
      break;
    }
    case 'sera': {
      // Twin Inertia Tonfa-Blades
      addMesh(leftArm, new THREE.BoxGeometry(0.04, 0.56, 0.06), trimMat, [-0.04, -0.34, 0.08], [0.25, 0, 0]);
      addMesh(rightArm, new THREE.BoxGeometry(0.04, 0.56, 0.06), trimMat, [0.04, -0.34, 0.08], [0.25, 0, 0]);
      break;
    }
    case 'renji': {
      // Floating Caduceus Prism Drone
      addMesh(orbitNode, new THREE.OctahedronGeometry(0.14, 0), trimMat, [0.42, 0.24, 0.2]);
      break;
    }
    case 'mira': {
      // Oversized Mk-IV Piston Pile-Gauntlets
      addMesh(leftArm, new THREE.BoxGeometry(0.19, 0.26, 0.22), trimMat, [0, -0.44, 0.04]);
      addMesh(rightArm, new THREE.BoxGeometry(0.19, 0.26, 0.22), trimMat, [0, -0.44, 0.04]);
      break;
    }
    case 'noel': {
      // Aegis-IX Hexagonal Spatial Prism Shield + 2 satellite nodes
      addMesh(leftArm, new THREE.CylinderGeometry(0.32, 0.32, 0.06, 6), trimMat, [-0.12, -0.32, 0.18], [Math.PI / 2, 0, 0]);
      addMesh(orbitNode, new THREE.OctahedronGeometry(0.11, 0), trimMat, [-0.46, 0.15, 0]);
      addMesh(orbitNode, new THREE.OctahedronGeometry(0.11, 0), trimMat, [0.46, 0.15, 0]);
      break;
    }
    case 'lyra': {
      // Crozier of the Salt Bell (tall iron-brass staff + halo ring)
      const staff = new THREE.Group();
      staff.position.set(0.04, -0.42, 0.08);
      rightArm.add(staff);
      addMesh(staff, new THREE.CylinderGeometry(0.025, 0.025, 1.65, 6), metalMat, [0, 0.22, 0]);
      addMesh(staff, new THREE.TorusGeometry(0.16, 0.024, 6, 16), trimMat, [0, 1.08, 0]);
      addMesh(staff, new THREE.OctahedronGeometry(0.07, 0), innerMat, [0, 1.08, 0], [0, 0, 0], false);
      break;
    }
    case 'dante': {
      // Orbiting dual-gimbal Quicksilver Astrolabe
      addMesh(orbitNode, new THREE.TorusGeometry(0.24, 0.02, 6, 20), trimMat, [-0.42, 0.05, 0.36], [0.5, 0.3, 0], false);
      addMesh(orbitNode, new THREE.TorusGeometry(0.17, 0.018, 6, 16), metalMat, [-0.42, 0.05, 0.36], [-0.4, 0.8, 0], false);
      break;
    }
    case 'isolde': {
      // Three floating Cinder-Blade Reliquaries fanned behind shoulders
      for (const [ox, oy, rz] of [
        [-0.45, 0.25, 0.38],
        [0, 0.45, 0],
        [0.45, 0.25, -0.38],
      ] as const) {
        addMesh(orbitNode, new THREE.ConeGeometry(0.06, 0.55, 4), trimMat, [ox, oy, -0.05], [0, 0, rz]);
      }
      break;
    }
    case 'malakor':
    case 'boss_malakor_tribunal': {
      // Judgement Chain-Halberd
      const halberd = new THREE.Group();
      halberd.position.set(0.04, -0.44, 0.12);
      halberd.rotation.x = 0.2;
      rightArm.add(halberd);
      addMesh(halberd, new THREE.CylinderGeometry(0.028, 0.028, 1.95, 6), metalMat, [0, 0.3, 0]);
      addMesh(halberd, new THREE.ConeGeometry(0.11, 0.44, 4), trimMat, [0, 1.32, 0]);
      addMesh(halberd, new THREE.BoxGeometry(0.26, 0.16, 0.03), innerMat, [0.1, 1.04, 0]);
      break;
    }
    case 'vespera': {
      // Five suspended Cursed Needles orbiting in halo
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        addMesh(
          orbitNode,
          new THREE.ConeGeometry(0.022, 0.42, 5),
          trimMat,
          [Math.cos(a) * 0.48, Math.sin(a) * 0.32 + 0.12, 0.05],
          [Math.PI / 2, 0, a],
        );
      }
      break;
    }
    default: {
      // Generic faction polearm / baton for enemy humanoids
      addMesh(rightArm, new THREE.CylinderGeometry(0.026, 0.026, 0.95, 6), trimMat, [0, -0.44, 0.16], [1.1, 0, 0]);
      break;
    }
  }

  modelRoot.scale.setScalar(pal.scaleY);

  return {
    modelRoot,
    hips,
    spine,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    orbitNode,
    toonMaterials,
    outlineMeshes,
    hitTargets,
    headHeight: 1.88 * pal.scaleY,
    isHumanoid: true,
    disposables,
  };
}

function buildConstructRig(
  def: CombatantDefinition,
  unitId: string,
  enableOutlines: boolean,
): RigAssembly {
  const factionRim = def.faction === 'axiom' ? 0x2f8f83 : 0x9c2b3b;
  const domainCol = new THREE.Color(DOMAIN_META[def.domain].color).getHex();
  const bodyRamp: ToonRampRow = def.faction === 'axiom' ? 'metal' : 'rite';

  const modelRoot = new THREE.Group();
  const toonMaterials: AnimeToonMaterialInstance[] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const hitTargets: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const outlineMat = createAnimeOutlineMaterial(0.02, def.faction === 'axiom' ? 0x14181f : 0x2a1a1e);
  disposables.push(outlineMat);

  const makeToon = (
    color: number,
    rampRow: ToonRampRow,
    emissive = 0x000000,
    emissiveInt = 0,
  ) => {
    const inst = createAnimeToonMaterial({
      color,
      rampRow,
      rimColor: factionRim,
      rimStrength: 0.55,
      emissiveColor: emissive,
      emissiveIntensity: emissiveInt,
    });
    toonMaterials.push(inst);
    disposables.push(inst.material);
    return inst.material;
  };

  const armorMat = makeToon(def.faction === 'axiom' ? 0x262a2e : 0x27203a, bodyRamp);
  const plateMat = makeToon(def.faction === 'axiom' ? 0xd9d7cf : 0x5b1828, bodyRamp);
  const coreMat = makeToon(domainCol, 'metal', domainCol, 0.72);
  const goldMat = makeToon(0xb08a4a, 'metal', 0xb08a4a, 0.35);

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    withOutline = true,
  ) => {
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.userData.unitId = unitId;
    parent.add(mesh);
    hitTargets.push(mesh);
    if (withOutline) {
      const o = attachOutlineMesh(mesh, outlineMat);
      o.visible = enableOutlines;
      outlineMeshes.push(o);
    }
    return mesh;
  };

  const hips = new THREE.Group();
  const spine = new THREE.Group();
  const head = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  const orbitNode = new THREE.Group();

  modelRoot.add(hips);
  hips.add(spine);
  spine.add(head, leftArm, rightArm);
  hips.add(leftLeg, rightLeg);
  modelRoot.add(orbitNode);

  let headHeight = 1.85;

  if (def.id === 'enemy_rail_hound') {
    hips.position.y = 0.65;
    addMesh(spine, new THREE.BoxGeometry(0.56, 0.38, 1.05), armorMat, [0, 0.1, 0]);
    addMesh(spine, new THREE.BoxGeometry(0.14, 0.16, 1.15), coreMat, [0, 0.34, 0.05]);
    head.position.set(0, 0.2, 0.62);
    addMesh(head, new THREE.ConeGeometry(0.22, 0.44, 5), plateMat, [0, 0, 0.1], [Math.PI / 2, 0, 0]);
    addMesh(head, new THREE.SphereGeometry(0.08, 8, 8), goldMat, [0, 0.02, 0.25], [0, 0, 0], false);
    for (const [lx, lz] of [
      [-0.3, 0.36],
      [0.3, 0.36],
      [-0.3, -0.38],
      [0.3, -0.38],
    ] as const) {
      addMesh(lx < 0 ? leftLeg : rightLeg, new THREE.BoxGeometry(0.12, 0.62, 0.16), armorMat, [lx, -0.3, lz]);
    }
    headHeight = 1.35;
  } else if (def.id === 'enemy_pylon_construct') {
    hips.position.y = 1.1;
    addMesh(spine, new THREE.CylinderGeometry(0.45, 0.32, 1.25, 6), armorMat, [0, 0.1, 0]);
    addMesh(head, new THREE.OctahedronGeometry(0.28, 0), coreMat, [0, 0.85, 0]);
    leftArm.position.set(-0.62, 0.15, 0.15);
    rightArm.position.set(0.62, 0.15, 0.15);
    addMesh(leftArm, new THREE.BoxGeometry(0.16, 1.05, 0.54), plateMat, [0, 0, 0]);
    addMesh(rightArm, new THREE.BoxGeometry(0.16, 1.05, 0.54), plateMat, [0, 0, 0]);
    orbitNode.position.y = 1.15;
    addMesh(orbitNode, new THREE.TorusGeometry(0.76, 0.03, 6, 6), goldMat, [0, 0, 0], [Math.PI / 2, 0, 0], false);
    headHeight = 2.25;
  } else if (def.id === 'boss_siege_colossus') {
    hips.position.y = 1.15;
    addMesh(spine, new THREE.BoxGeometry(1.35, 0.85, 1.45), plateMat, [0, 0.35, 0]);
    addMesh(spine, new THREE.CylinderGeometry(0.18, 0.18, 0.85, 8), goldMat, [-0.45, 0.85, -0.35]);
    addMesh(spine, new THREE.CylinderGeometry(0.18, 0.18, 0.85, 8), goldMat, [0.45, 0.85, -0.35]);
    head.position.set(0, 0.55, 0.78);
    addMesh(head, new THREE.BoxGeometry(0.55, 0.34, 0.45), armorMat);
    addMesh(head, new THREE.BoxGeometry(0.44, 0.1, 0.1), coreMat, [0, 0, 0.23], [0, 0, 0], false);
    rightArm.position.set(0.86, 0.45, 0.25);
    addMesh(rightArm, new THREE.CylinderGeometry(0.14, 0.16, 1.55, 8), armorMat, [0, 0, 0.55], [Math.PI / 2, 0, 0]);
    leftArm.position.set(-0.88, 0.3, 0.35);
    addMesh(leftArm, new THREE.BoxGeometry(0.24, 1.15, 0.85), plateMat);
    for (const [lx, lz] of [
      [-0.65, 0.55],
      [0.65, 0.55],
      [-0.65, -0.55],
      [0.65, -0.55],
    ] as const) {
      addMesh(lx < 0 ? leftLeg : rightLeg, new THREE.BoxGeometry(0.24, 1.1, 0.28), armorMat, [lx, -0.55, lz]);
    }
    headHeight = 2.55;
  } else if (def.id === 'boss_archon_meridian') {
    // Majestic obsidian seraph-reactor with 3 Axiom wings (left) & 3 Rite astrolabe arcs (right)
    hips.position.y = 1.45;
    addMesh(spine, new THREE.OctahedronGeometry(0.52, 1), armorMat, [0, 0.25, 0]);
    addMesh(head, new THREE.OctahedronGeometry(0.26, 0), goldMat, [0, 0.98, 0]);
    orbitNode.position.set(0, 1.7, 0);
    const axiomWingMat = makeToon(0x2f8f83, 'metal', 0x2f8f83, 0.65);
    const riteArcMat = makeToon(0x9c2b3b, 'metal', 0x9c2b3b, 0.65);
    for (let i = 0; i < 3; i += 1) {
      addMesh(
        orbitNode,
        new THREE.ConeGeometry(0.14, 1.35, 4),
        axiomWingMat,
        [-0.95 - i * 0.16, 0.45 - i * 0.42, -0.15],
        [0, 0, 0.65 + i * 0.22],
      );
      addMesh(
        orbitNode,
        new THREE.TorusGeometry(0.68 + i * 0.24, 0.032, 6, 20, Math.PI * 1.15),
        i === 1 ? goldMat : riteArcMat,
        [0.4, 0, -0.1],
        [0.2 * i, 0.4, -0.6 + i * 0.3],
        false,
      );
    }
    headHeight = 2.85;
  } else if (def.id === 'enemy_effigy_husk') {
    // Floating calcified crimson-ash porcelain marionette husk with orbiting cursed needles
    hips.position.y = 1.05;
    addMesh(spine, new THREE.CylinderGeometry(0.18, 0.34, 1.05, 6), armorMat, [0, 0.15, 0]);
    addMesh(spine, new THREE.ConeGeometry(0.42, 0.55, 6), plateMat, [0, -0.35, 0]);
    addMesh(head, new THREE.SphereGeometry(0.22, 10, 10), plateMat, [0, 0.82, 0]);
    addMesh(head, new THREE.BoxGeometry(0.18, 0.06, 0.08), coreMat, [0, 0.84, 0.19], [0, 0, 0], false);
    leftArm.position.set(-0.42, 0.4, 0);
    rightArm.position.set(0.42, 0.4, 0);
    addMesh(leftArm, new THREE.CylinderGeometry(0.05, 0.04, 0.72, 6), armorMat, [0, -0.22, 0.1], [0.4, 0, 0.25]);
    addMesh(rightArm, new THREE.CylinderGeometry(0.05, 0.04, 0.72, 6), armorMat, [0, -0.22, 0.1], [0.4, 0, -0.25]);
    orbitNode.position.y = 1.25;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      addMesh(
        orbitNode,
        new THREE.ConeGeometry(0.03, 0.45, 5),
        goldMat,
        [Math.cos(a) * 0.62, Math.sin(a) * 0.18, Math.sin(a) * 0.62],
        [Math.PI / 2, 0, a],
      );
    }
    headHeight = 2.08;
  } else if (def.id === 'relay_axiom_node') {
    // Tall hexagonal Axiom capacitor pylon tower with dual orbiting cyan harmonic rings
    hips.position.y = 1.05;
    addMesh(spine, new THREE.CylinderGeometry(0.28, 0.44, 1.85, 6), armorMat, [0, 0.05, 0]);
    addMesh(spine, new THREE.CylinderGeometry(0.16, 0.16, 1.98, 6), coreMat, [0, 0.08, 0], [0, 0, 0], false);
    addMesh(head, new THREE.OctahedronGeometry(0.28, 0), coreMat, [0, 1.18, 0]);
    orbitNode.position.y = 1.3;
    addMesh(orbitNode, new THREE.TorusGeometry(0.68, 0.04, 6, 6), coreMat, [0, 0.22, 0], [Math.PI / 2, 0, 0], false);
    addMesh(orbitNode, new THREE.TorusGeometry(0.56, 0.035, 6, 6), plateMat, [0, -0.28, 0], [Math.PI / 2, 0, 0.5], false);
    headHeight = 2.45;
  } else if (def.id === 'relay_rite_reliquary') {
    // Crimson-gold cathedral obelisk shrine with orbiting liturgical censer arcs
    hips.position.y = 1.05;
    addMesh(spine, new THREE.BoxGeometry(0.54, 1.65, 0.54), plateMat, [0, 0.05, 0]);
    addMesh(spine, new THREE.ConeGeometry(0.42, 0.62, 4), goldMat, [0, 1.15, 0], [0, Math.PI / 4, 0]);
    addMesh(head, new THREE.OctahedronGeometry(0.24, 0), coreMat, [0, 1.56, 0]);
    orbitNode.position.y = 1.35;
    addMesh(orbitNode, new THREE.TorusGeometry(0.72, 0.035, 6, 18), goldMat, [0, 0, 0], [0.7, 0.2, 0], false);
    addMesh(orbitNode, new THREE.TorusGeometry(0.58, 0.03, 6, 18), coreMat, [0, 0, 0], [-0.7, -0.2, 0], false);
    headHeight = 2.55;
  } else {
    // Fallback construct silhouette
    hips.position.y = 1.1;
    addMesh(spine, new THREE.OctahedronGeometry(0.38, 0), plateMat, [0, 0.2, 0]);
    addMesh(head, new THREE.SphereGeometry(0.2, 10, 10), coreMat, [0, 0.72, 0]);
    orbitNode.position.y = 1.25;
    addMesh(orbitNode, new THREE.TorusGeometry(0.62, 0.025, 6, 18), goldMat, [0, 0, 0], [0.6, 0.4, 0], false);
    headHeight = 2.1;
  }

  return {
    modelRoot,
    hips,
    spine,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    orbitNode,
    toonMaterials,
    outlineMeshes,
    hitTargets,
    headHeight,
    isHumanoid: false,
    disposables,
  };
}
