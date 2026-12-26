import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { PALETTE, getFactionOutlineHex } from '../data/palette';
import type { Faction } from '../engine/types';
import {
  type AnimeOutlineInstance,
  type AnimeToonMaterialInstance,
  type ToonRampRow,
  attachOutlineMesh,
  classifyMaterialName,
  createAnimeOutlineMaterialV3,
  createAnimeToonMaterial,
} from './AnimeToonMaterial';

export interface ModelManifest {
  version: number;
  models: Record<string, string>;
}

export interface LoadedActorModel {
  root: THREE.Group;
  vrm: VRM | null;
  headBone: THREE.Object3D | null;
  clips: THREE.AnimationClip[];
  toonMaterials: AnimeToonMaterialInstance[];
  outlineInstances: AnimeOutlineInstance[];
  outlineMeshes: THREE.Mesh[];
  hitTargets: THREE.Object3D[];
  headHeight: number;
  disposables: Array<{ dispose: () => void }>;
}

let cachedManifest: ModelManifest | null = null;
let manifestPromise: Promise<ModelManifest> | null = null;
const modelBufferCache = new Map<string, Promise<ArrayBuffer>>();

const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => new VRMLoaderPlugin(parser));

async function fetchModelBuffer(url: string): Promise<ArrayBuffer> {
  let promise = modelBufferCache.get(url);
  if (!promise) {
    promise = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res.arrayBuffer();
    });
    modelBufferCache.set(url, promise);
  }
  return promise;
}

export async function loadModelManifest(): Promise<ModelManifest> {
  if (cachedManifest) return cachedManifest;
  if (!manifestPromise) {
    manifestPromise = fetch('/assets/models/manifest.json')
      .then((res) => (res.ok ? (res.json() as Promise<ModelManifest>) : { version: 1, models: {} }))
      .catch(() => ({ version: 1, models: {} }))
      .then((manifest) => {
        cachedManifest = manifest;
        return manifest;
      });
  }
  return manifestPromise;
}

export function hasRegisteredModel(combatantId: string): boolean {
  return Boolean(cachedManifest?.models?.[combatantId]);
}

export function getRegisteredModelUrl(combatantId: string): string | null {
  return cachedManifest?.models?.[combatantId] ?? null;
}

/**
 * Ensures _smooth_normal attribute is accessible under the exact lowercase
 * GLSL identifier used by createAnimeOutlineMaterialV3.
 */
function resolveSmoothNormalFlag(geometry: THREE.BufferGeometry): boolean {
  if (geometry.attributes._smooth_normal) return true;
  if (geometry.attributes._SMOOTH_NORMAL) {
    geometry.setAttribute('_smooth_normal', geometry.attributes._SMOOTH_NORMAL);
    return true;
  }
  return false;
}

function resolveVertexMaskFlag(geometry: THREE.BufferGeometry): boolean {
  const colorAttr = geometry.attributes.color;
  return Boolean(colorAttr && colorAttr.itemSize === 4);
}

/**
 * Loads an optional custom .vrm or .glb model registered in public/assets/models/manifest.json,
 * applies Toon Shader v3 per REQ-MDL-011 material prefix, and attaches SkinnedMesh-compatible
 * clip-space ink outlines using baked _SMOOTH_NORMAL + COLOR_0.a masks (REQ-REND-003).
 */
export async function loadOptionalActorModel(
  combatantId: string,
  unitId: string,
  faction: Faction,
  enableOutlines: boolean,
): Promise<LoadedActorModel | null> {
  const manifest = await loadModelManifest();
  const url = manifest.models[combatantId];
  if (!url) return null;

  try {
    const rawBuf = await fetchModelBuffer(url);
    const gltf: GLTF = await gltfLoader.parseAsync(rawBuf.slice(0), '');
    const vrm = (gltf.userData.vrm as VRM | undefined) ?? null;
    if (vrm) {
      // Match dev/model-lab convention so VRM 0.x models face +Z cleanly
      VRMUtils.rotateVRM0(vrm);
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);
    }

    const root = new THREE.Group();
    const modelScene = vrm ? vrm.scene : gltf.scene;
    root.add(modelScene);

    const toonMaterials: AnimeToonMaterialInstance[] = [];
    const outlineInstances: AnimeOutlineInstance[] = [];
    const outlineMeshes: THREE.Mesh[] = [];
    const hitTargets: THREE.Object3D[] = [];
    const disposables: Array<{ dispose: () => void }> = [];

    const factionRim = faction === 'axiom' ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight;
    const defaultClothRamp: ToonRampRow = faction === 'axiom' ? 'axiom' : 'rite';
    const factionInkHex = getFactionOutlineHex(faction);

    // Collect target meshes first so adding sibling outline SkinnedMeshes never mutates traverse order
    const sourceMeshes: THREE.Mesh[] = [];
    modelScene.traverse((node) => {
      if (node instanceof THREE.Mesh && !node.userData.isOutline) {
        sourceMeshes.push(node);
      }
    });

    for (const node of sourceMeshes) {
      node.userData.unitId = unitId;
      node.castShadow = true;
      node.receiveShadow = false;
      node.frustumCulled = false;
      hitTargets.push(node);
      disposables.push(node.geometry);

      const originalMats = Array.isArray(node.material) ? node.material : [node.material];
      let primaryClass = classifyMaterialName(originalMats[0]?.name || node.name || '');

      const converted = originalMats.map((rawMat) => {
        const src = rawMat as THREE.MeshStandardMaterial & { map?: THREE.Texture | null };
        const matName = src?.name || node.name || '';
        const matClass = classifyMaterialName(matName);
        primaryClass = matClass;

        const rampRow: ToonRampRow =
          matClass === 'face'
            ? 'skin'
            : matClass === 'metal'
              ? 'metal'
              : defaultClothRamp;

        if (src?.map) {
          src.map.colorSpace = THREE.SRGBColorSpace;
          src.map.anisotropy = 8;
          src.map.minFilter = THREE.LinearMipmapLinearFilter;
          src.map.magFilter = THREE.LinearFilter;
          src.map.needsUpdate = true;
          disposables.push(src.map);
        }

        const isGlassWithMap = matClass === 'glass' && Boolean(src?.map);
        const resolvedOpacity = isGlassWithMap
          ? 0.96
          : typeof src?.opacity === 'number' && src.opacity < 0.995
            ? src.opacity
            : undefined;

        const inst = createAnimeToonMaterial({
          color: src?.color ?? 0xffffff,
          map: src?.map ?? null,
          rampRow,
          materialClass: matClass,
          rimColor: factionRim,
          doubleSided:
            src?.side === THREE.DoubleSide ||
            matClass === 'cloth' ||
            matClass === 'hair' ||
            matClass === 'brow' ||
            matClass === 'glass',
          transparent:
            Boolean(src?.transparent) ||
            matClass === 'glass' ||
            matClass === 'crystal' ||
            matClass === 'brow',
          opacity: resolvedOpacity,
          alphaTest:
            matClass === 'glass' || matClass === 'brow'
              ? 0
              : typeof src?.alphaTest === 'number' && src.alphaTest > 0
                ? src.alphaTest
                : undefined,
        });
        toonMaterials.push(inst);
        disposables.push(inst.material);
        rawMat?.dispose?.();
        return inst.material;
      });

      node.material = Array.isArray(node.material) ? converted : converted[0];

      // Prevent translucent visors & facial overlays from casting shadows over eyes; enforce clean layering order
      if (primaryClass === 'eye') {
        node.castShadow = false;
        node.renderOrder = 1;
      } else if (primaryClass === 'brow') {
        node.castShadow = false;
        node.renderOrder = 2;
      } else if (primaryClass === 'glass') {
        node.castShadow = false;
        node.renderOrder = 3;
      } else if (primaryClass === 'crystal') {
        node.renderOrder = 2;
      }

      // Attach clip-space SkinnedMesh-compatible outline on opaque body/hair/face/metal meshes
      const skipOutline =
        primaryClass === 'eye' ||
        primaryClass === 'brow' ||
        primaryClass === 'glass' ||
        primaryClass === 'crystal';

      if (!skipOutline) {
        const hasSmooth = resolveSmoothNormalFlag(node.geometry);
        const hasMask = resolveVertexMaskFlag(node.geometry);
        const outlineColor =
          primaryClass === 'face' ? PALETTE.crossphase.skinOutline : factionInkHex;
        const thickness =
          primaryClass === 'face' ? 0.0021 : primaryClass === 'hair' ? 0.0029 : 0.0033;

        const outlineInst = createAnimeOutlineMaterialV3({
          thickness,
          color: outlineColor,
          useSmoothNormal: hasSmooth,
          useVertexMask: hasMask,
        });
        outlineInstances.push(outlineInst);
        disposables.push(outlineInst.material);

        const outline = attachOutlineMesh(node, outlineInst.material);
        outline.visible = enableOutlines;
        outlineMeshes.push(outline);
      }
    }

    // Ground feet cleanly at Y = 0 (REQ-REND-004)
    modelScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelScene);
    if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.001) {
      modelScene.position.y -= box.min.y;
      modelScene.updateMatrixWorld(true);
    }

    // Reset SpringBone tails after rotateVRM0 + grounding so hair/skirts/coats never whip 180 deg on frame 1!
    vrm?.springBoneManager?.reset();

    const groundedBox = new THREE.Box3().setFromObject(modelScene);
    const headHeight = Number.isFinite(groundedBox.max.y)
      ? Math.max(1.25, groundedBox.max.y + 0.14)
      : 1.85;

    const headBone = vrm?.humanoid?.getNormalizedBoneNode('head') ?? null;

    return {
      root,
      vrm,
      headBone,
      clips: gltf.animations ?? [],
      toonMaterials,
      outlineInstances,
      outlineMeshes,
      hitTargets,
      headHeight,
      disposables,
    };
  } catch (err) {
    console.warn(`[ModelAssetLoader] Failed to load ${url}:`, err);
    return null;
  }
}
