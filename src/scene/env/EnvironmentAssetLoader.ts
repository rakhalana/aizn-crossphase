import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PALETTE } from '../../data/palette';
import {
  type ArchitecturalTextureKind,
  createArchitecturalTexture,
} from './EnvironmentShaders';

export type EnvKitKey = 'c0' | 'c0b' | 'c1' | 'axiom' | 'rite' | 'rift';

const ENV_KIT_URLS: Record<EnvKitKey, string> = {
  c0: '/assets/environments/env_c0_pylon3.glb',
  c0b: '/assets/environments/env_c0b_safehouse.glb',
  c1: '/assets/environments/env_c1_axiom_yard.glb',
  axiom: '/assets/environments/env_kit_axiom.glb',
  rite: '/assets/environments/env_kit_rite.glb',
  rift: '/assets/environments/env_kit_rift.glb',
};

const kitBufferCache = new Map<string, Promise<ArrayBuffer | null>>();
const gltfLoader = new GLTFLoader();

async function fetchKitBuffer(url: string): Promise<ArrayBuffer | null> {
  let pending = kitBufferCache.get(url);
  if (!pending) {
    pending = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    kitBufferCache.set(url, pending);
  }
  return pending;
}

export interface BoundEnvKit {
  root: THREE.Group;
  parts: Map<string, THREE.Object3D>;
  emissiveMaterials: THREE.MeshBasicMaterial[];
  disposables: Array<{ dispose: () => void }>;
}

interface EnvMaterialPalette {
  horizonColor: string;
  windowGlow: string;
  emissiveAccent: string;
  envIntensity: number;
}

/**
 * Loads a Blender-built environment .glb kit, binds shared stylized architectural materials
 * (honoring baked COLOR_0 vertex AO from Blender), and tracks every GPU resource for clean dispose().
 */
export async function loadEnvironmentKit(
  kitKey: EnvKitKey,
  matPalette: EnvMaterialPalette,
): Promise<BoundEnvKit | null> {
  const url = ENV_KIT_URLS[kitKey];
  const rawBuf = await fetchKitBuffer(url);
  if (!rawBuf) return null;

  try {
    const gltf = await gltfLoader.parseAsync(rawBuf.slice(0), '');
    const root = new THREE.Group();
    root.name = `env_kit_${kitKey}`;
    root.add(gltf.scene);

    const disposables: Array<{ dispose: () => void }> = [];
    const emissiveMaterials: THREE.MeshBasicMaterial[] = [];
    const textureCache = new Map<ArchitecturalTextureKind, THREE.CanvasTexture>();
    const materialCache = new Map<string, THREE.Material>();

    const getArchTex = (kind: ArchitecturalTextureKind, repX = 2, repY = 2): THREE.CanvasTexture => {
      const existing = textureCache.get(kind);
      if (existing) return existing;
      const { map } = createArchitecturalTexture(kind);
      map.repeat.set(repX, repY);
      textureCache.set(kind, map);
      disposables.push(map);
      return map;
    };

    const resolveMaterial = (rawName: string, hasVertexColors: boolean): THREE.Material => {
      const key = `${rawName}__${hasVertexColors ? 'vc' : 'novc'}`;
      const cached = materialCache.get(key);
      if (cached) return cached;

      const lower = rawName.toLowerCase();
      let mat: THREE.Material;

      if (lower.includes('emissive_amber') || lower.includes('beacon') || lower.includes('flame')) {
        const bMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#F2A84B').multiplyScalar(1.35),
          fog: false,
        });
        emissiveMaterials.push(bMat);
        mat = bMat;
      } else if (lower.includes('emissive_teal')) {
        const bMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(PALETTE.axiom.tealLight).multiplyScalar(1.35),
          fog: true,
        });
        emissiveMaterials.push(bMat);
        mat = bMat;
      } else if (lower.includes('emissive_crimson')) {
        const bMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(PALETTE.rite.oxbloodBright).multiplyScalar(1.4),
          fog: true,
        });
        emissiveMaterials.push(bMat);
        mat = bMat;
      } else if (lower.includes('emissive_seam')) {
        const bMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(PALETTE.crossphase.seam).multiplyScalar(1.35),
          fog: true,
        });
        emissiveMaterials.push(bMat);
        mat = bMat;
      } else if (lower.includes('window_dusk')) {
        mat = new THREE.MeshBasicMaterial({
          color: '#5B7092',
          fog: false,
        });
      } else if (lower.includes('window_warm')) {
        mat = new THREE.MeshBasicMaterial({
          color: matPalette.windowGlow,
          fog: true,
        });
      } else if (lower.includes('blueprint')) {
        mat = new THREE.MeshStandardMaterial({
          map: getArchTex('blueprint', 1, 1),
          roughness: 0.84,
          metalness: 0.04,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.5,
        });
      } else if (lower.includes('brick')) {
        mat = new THREE.MeshStandardMaterial({
          map: getArchTex('brick', 3, 2),
          roughness: 0.9,
          metalness: 0.04,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.45,
        });
      } else if (lower.includes('facade_axiom')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#A0ACB8',
          map: getArchTex('facade_axiom', 2, 3),
          roughness: 0.88,
          metalness: 0.1,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.5,
        });
      } else if (lower.includes('facade_rite')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#988C96',
          map: getArchTex('facade_rite', 2, 3),
          roughness: 0.9,
          metalness: 0.08,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.45,
        });
      } else if (lower.includes('basalt')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#B6B0B8',
          map: getArchTex('basalt', 2, 2),
          roughness: 0.86,
          metalness: 0.08,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.65,
        });
      } else if (lower.includes('timber') || lower.includes('wood')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#C8B09A',
          map: getArchTex('timber', 2, 2),
          roughness: 0.84,
          metalness: 0.05,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.55,
        });
      } else if (lower.includes('brass') || lower.includes('bronze')) {
        mat = new THREE.MeshStandardMaterial({
          color: PALETTE.rite.bronze,
          roughness: 0.36,
          metalness: 0.72,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 1.15,
        });
      } else if (lower.includes('rust')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#73574C',
          map: getArchTex('steel', 2, 2),
          roughness: 0.78,
          metalness: 0.32,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.7,
        });
      } else if (lower.includes('steel') || lower.includes('iron')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#86909A',
          map: getArchTex('steel', 2, 2),
          roughness: 0.56,
          metalness: 0.52,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.95,
        });
      } else if (lower.includes('porcelain')) {
        mat = new THREE.MeshStandardMaterial({
          color: PALETTE.axiom.porcelain,
          roughness: 0.68,
          metalness: 0.08,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.7,
        });
      } else if (lower.includes('vellum') || lower.includes('sandbag')) {
        mat = new THREE.MeshStandardMaterial({
          color: lower.includes('sandbag') ? '#B8AE9A' : PALETTE.rite.vellum,
          roughness: 0.9,
          metalness: 0.02,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.4,
        });
      } else if (lower.includes('glass')) {
        mat = new THREE.MeshStandardMaterial({
          color: '#9CB4C4',
          roughness: 0.18,
          metalness: 0.1,
          transparent: true,
          opacity: 0.48,
          envMapIntensity: matPalette.envIntensity * 1.2,
        });
      } else if (lower.includes('crystal')) {
        mat = new THREE.MeshStandardMaterial({
          color: PALETTE.rite.oxbloodBright,
          emissive: new THREE.Color(PALETTE.rite.oxblood),
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.18,
          envMapIntensity: matPalette.envIntensity * 1.1,
        });
      } else if (lower.includes('horizon')) {
        mat = new THREE.MeshStandardMaterial({
          color: matPalette.horizonColor,
          roughness: 0.94,
          metalness: 0.06,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.35,
        });
      } else {
        // Default stylized weathered concrete
        mat = new THREE.MeshStandardMaterial({
          color: '#B8B9B4',
          map: getArchTex('concrete', 2, 2),
          roughness: 0.88,
          metalness: 0.06,
          vertexColors: hasVertexColors,
          envMapIntensity: matPalette.envIntensity * 0.6,
        });
      }

      materialCache.set(key, mat);
      disposables.push(mat);
      return mat;
    };

    const parts = new Map<string, THREE.Object3D>();
    for (const child of gltf.scene.children) {
      if (child.name) {
        parts.set(child.name, child);
      }
    }

    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        disposables.push(obj.geometry);
        const hasVC = Boolean(obj.geometry.attributes.color);
        const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const nextMats = rawMats.map((rm) => {
          const bound = resolveMaterial(rm?.name || obj.name || 'Env_Concrete', hasVC);
          rm?.dispose?.();
          return bound;
        });
        obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];

        const lowerName = obj.name.toLowerCase();
        const isFar = lowerName.includes('far_') || lowerName.includes('horizon') || lowerName.includes('skyline');
        obj.castShadow = !isFar;
        obj.receiveShadow = !isFar;
      }
    });

    return { root, parts, emissiveMaterials, disposables };
  } catch (err) {
    console.warn(`[EnvironmentAssetLoader] Failed to parse ${url}:`, err);
    return null;
  }
}
