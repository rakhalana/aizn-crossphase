import * as THREE from 'three';
import { createKaelenAnimationClips } from '../../proto/kaelenAnimations';
import { buildBlockyKaelenRig } from '../../proto/kaelenBlockyRig';
import type { BlockyHeroRigInstance } from '../rig/blockyRigKit';

/**
 * Promoted Stage 1 Hero: Kaelen Vance (Blocky-Contoured Stylized v2.4).
 * Uses the verified <= 10 draw-call rig, 8 UV expressions, and 6 grounded clips
 * directly in the main game without any VRM dependency.
 */
export function createKaelenBlockyHero(enableOutlines = true): BlockyHeroRigInstance {
  const rig = buildBlockyKaelenRig(enableOutlines);
  const clips = createKaelenAnimationClips();

  return {
    characterId: 'kaelen',
    root: rig.root,
    headBone: rig.bones.head,
    drawCallCount: rig.drawCallCount,
    headHeight: 1.72,
    clips,
    setExpression: (expr) => rig.setExpression(expr),
    setChargeLevel: (level) => rig.setChargeLevel(level),
    setHitFlash: (amount) => rig.setHitFlash(amount),
    setOutlinesEnabled: (enabled) => rig.setOutlinesEnabled(enabled),
    groundFeetToFloor: (floorY = 0) => rig.groundFeetToFloor(floorY),
    getHeadWorldPosition: (out = new THREE.Vector3()) => rig.getHeadWorldPosition(out),
    getMuzzleWorldPosition: (out = new THREE.Vector3()) => rig.getMuzzleWorldPosition(out),
    getLeverWorldPosition: (out = new THREE.Vector3()) => rig.getLeverWorldPosition(out),
    getCenterWorldPosition: (out = new THREE.Vector3()) => rig.getCenterWorldPosition(out),
    updateLookAndToon: (dt, elapsed, lookTargetWorld, allowAutoBlink = true) =>
      rig.updateLookAndToon(dt, elapsed, lookTargetWorld, allowAutoBlink),
    dispose: () => rig.dispose(),
  };
}
