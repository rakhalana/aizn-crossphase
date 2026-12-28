import * as THREE from 'three';
import { getCombatantById } from '../data/combatants';
import { DOMAIN_META } from '../data/domains';
import { CHARACTER_PALETTES, PALETTE } from '../data/palette';
import { loadModelManifest, loadOptionalActorModel } from './ModelAssetLoader';

const STUDIO_PORTRAIT_URLS: Record<string, string> = {
  kaelen: '/assets/proto/kaelen_portrait.png',
  enemy_rail_hound: '/assets/proto/hound_portrait.png',
};

const STUDIO_PARTY_BUST_URLS: Record<string, string> = {
  kaelen: '/assets/proto/kaelen_party_bust.png',
};

const avatarCache = new Map<string, string>();
const rendered3DIds = new Set<string>();
const pendingRenders = new Map<string, Promise<string>>();
const listeners = new Set<() => void>();

export function subscribeAvatarUpdates(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Generates an immediate non-Tailwind Dual-Dialect vector-ink fallback bust
 * while offscreen 3D VRM bust portraits render (or for Tahap 5 un-modeled units).
 */
function renderStylizedInkFallback(combatantId: string): string {
  if (typeof document === 'undefined') return '';
  const def = getCombatantById(combatantId);
  const pal = CHARACTER_PALETTES[combatantId];
  const primary = pal?.base ?? (def.faction === 'axiom' ? PALETTE.axiom.cobalt : PALETTE.rite.oxblood);
  const secondary = pal?.secondary ?? (def.faction === 'axiom' ? PALETTE.axiom.porcelain : PALETTE.rite.vellum);
  const accent = pal?.accent ?? DOMAIN_META[def.domain].color;
  const hair = pal?.hair ?? (def.faction === 'axiom' ? PALETTE.axiom.graphite : PALETTE.rite.ink);
  const eye = pal?.eye ?? accent;
  const ink = def.faction === 'axiom' ? PALETTE.axiom.outline : PALETTE.rite.outline;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 256, 300);

  // Subtle architectural / medallion halo behind silhouette (transparent background for frame-breaking cards)
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  if (def.faction === 'axiom') {
    ctx.strokeRect(46, 34, 164, 164);
  } else {
    ctx.arc(128, 118, 86, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const isConstruct =
    combatantId.startsWith('enemy_rail') ||
    combatantId.startsWith('enemy_pylon') ||
    combatantId.startsWith('enemy_effigy') ||
    combatantId.startsWith('boss_siege') ||
    combatantId.startsWith('boss_archon') ||
    combatantId.startsWith('relay_');

  if (isConstruct) {
    // Hard-surface geometric emblem bust
    ctx.fillStyle = primary;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(202, 126);
    ctx.lineTo(174, 248);
    ctx.lineTo(82, 248);
    ctx.lineTo(54, 126);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(128, 76);
    ctx.lineTo(164, 130);
    ctx.lineTo(128, 184);
    ctx.lineTo(92, 130);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Clean 3/4 cel-shaded anime bust silhouette
    // Shoulders & coat
    ctx.fillStyle = primary;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 296);
    ctx.quadraticCurveTo(46, 206, 98, 192);
    ctx.lineTo(158, 192);
    ctx.quadraticCurveTo(210, 206, 224, 296);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner lapel / collar contrast
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(96, 194);
    ctx.lineTo(128, 256);
    ctx.lineTo(160, 194);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Neck
    ctx.fillStyle = '#EED6C5';
    ctx.fillRect(112, 162, 32, 34);

    // Back hair volume
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(128, 114, 58, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#F6E1D3';
    ctx.beginPath();
    ctx.moveTo(86, 96);
    ctx.quadraticCurveTo(86, 152, 128, 174);
    ctx.quadraticCurveTo(170, 152, 170, 96);
    ctx.quadraticCurveTo(128, 76, 86, 96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eyes (3-layer anime iris)
    const drawEye = (cx: number) => {
      ctx.fillStyle = '#F4F0E8';
      ctx.beginPath();
      ctx.ellipse(cx, 122, 11, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = eye;
      ctx.beginPath();
      ctx.ellipse(cx, 123, 7, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(cx, 124, 3.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F4F0E8';
      ctx.beginPath();
      ctx.arc(cx - 2.6, 119, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, 117);
      ctx.quadraticCurveTo(cx, 110, cx + 12, 117);
      ctx.stroke();
    };
    drawEye(106);
    drawEye(150);

    // Swept front bangs
    ctx.fillStyle = hair;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(74, 108);
    ctx.quadraticCurveTo(96, 50, 128, 52);
    ctx.quadraticCurveTo(164, 52, 182, 108);
    ctx.lineTo(158, 92);
    ctx.lineTo(142, 116);
    ctx.lineTo(128, 88);
    ctx.lineTo(110, 114);
    ctx.lineTo(94, 94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent trim pin
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(128, 224, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

/**
 * Sequential queue for offscreen 3D bust photography so only one small
 * WebGL context (256x300) is ever allocated and disposed immediately after capture (REQ-CHR-006).
 */
let portraitQueue: Promise<void> = Promise.resolve();

function schedule3DBustRender(combatantId: string): Promise<string> {
  const existing = pendingRenders.get(combatantId);
  if (existing) return existing;

  const task = new Promise<string>((resolve) => {
    portraitQueue = portraitQueue.then(async () => {
      if (rendered3DIds.has(combatantId)) {
        resolve(avatarCache.get(combatantId) ?? '');
        return;
      }
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        resolve(avatarCache.get(combatantId) ?? '');
        return;
      }

      const manifest = await loadModelManifest();
      if (!manifest.models[combatantId]) {
        resolve(avatarCache.get(combatantId) ?? '');
        return;
      }

      const def = getCombatantById(combatantId);
      const loaded = await loadOptionalActorModel(
        combatantId,
        `portrait_${combatantId}`,
        def.faction,
        true,
      );
      if (!loaded) {
        resolve(avatarCache.get(combatantId) ?? '');
        return;
      }

      let renderer: THREE.WebGLRenderer | null = null;
      try {
        // Relax VRM arms into natural portrait A-Pose
        if (loaded.vrm?.humanoid) {
          const lArm = loaded.vrm.humanoid.getNormalizedBoneNode('leftUpperArm');
          const rArm = loaded.vrm.humanoid.getNormalizedBoneNode('rightUpperArm');
          const head = loaded.vrm.humanoid.getNormalizedBoneNode('head');
          if (lArm) lArm.rotation.z = 1.06;
          if (rArm) rArm.rotation.z = -1.06;
          if (head) head.rotation.y = -0.14;
          loaded.vrm.update(0.016);
        }

        const scene = new THREE.Scene();
        scene.add(loaded.root);

        // 3/4 hero bust turn
        loaded.root.rotation.y = combatantId === 'enemy_rail_hound' ? 0.55 : 0.26;
        loaded.root.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(loaded.root);
        const h = Math.max(0.8, box.max.y - box.min.y);
        const isQuadruped = combatantId === 'enemy_rail_hound';
        let targetY = isQuadruped ? box.min.y + h * 0.56 : box.min.y + h * 0.8;
        if (!isQuadruped && loaded.headBone) {
          const headPos = new THREE.Vector3();
          loaded.headBone.getWorldPosition(headPos);
          // Frame face & upper shoulders cleanly even when tall staves/weapons exceed head height
          targetY = headPos.y - 0.03;
        }
        const camDist = isQuadruped ? 1.45 : 0.92;

        const camera = new THREE.PerspectiveCamera(28, 256 / 300, 0.05, 12);
        camera.position.set(isQuadruped ? 0.35 : 0.1, targetY + 0.02, camDist);
        camera.lookAt(0, targetY - 0.04, 0);

        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'low-power',
        });
        renderer.setSize(256, 300, false);
        renderer.setPixelRatio(1);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        renderer.render(scene, camera);

        const dataUrl = renderer.domElement.toDataURL('image/png');
        avatarCache.set(combatantId, dataUrl);
        rendered3DIds.add(combatantId);
        notifyListeners();
        resolve(dataUrl);
      } catch {
        resolve(avatarCache.get(combatantId) ?? '');
      } finally {
        loaded.disposables.forEach((d) => d.dispose());
        if (renderer) {
          renderer.dispose();
          const gl = renderer.getContext();
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      }
    });
  });

  pendingRenders.set(combatantId, task);
  return task;
}

/**
 * Returns a transparent 256x300 bust portrait data URL for any combatant.
 * Immediately supplies a calibrated Dual-Dialect ink bust, and automatically
 * upgrades registered Stage 1 VRM/GLB combatants to live-rendered 3D busts (REQ-CHR-006).
 */
export function getCharacterAvatarDataUrl(combatantId: string): string {
  const studioUrl = STUDIO_PORTRAIT_URLS[combatantId];
  if (studioUrl) {
    return studioUrl;
  }

  const cached = avatarCache.get(combatantId);
  if (cached) {
    if (!rendered3DIds.has(combatantId)) {
      void schedule3DBustRender(combatantId);
    }
    return cached;
  }

  const fallback = renderStylizedInkFallback(combatantId);
  avatarCache.set(combatantId, fallback);
  void schedule3DBustRender(combatantId);
  return fallback;
}

export function getPartyBustAvatarUrl(combatantId: string): string {
  return STUDIO_PARTY_BUST_URLS[combatantId] ?? getCharacterAvatarDataUrl(combatantId);
}

export const getCleanAvatarUrl = getCharacterAvatarDataUrl;

/**
 * Pre-warms offscreen 3D bust portraits for a given list of combatants.
 */
export function preload3DAvatars(combatantIds: string[]): void {
  for (const id of combatantIds) {
    getCharacterAvatarDataUrl(id);
  }
}
