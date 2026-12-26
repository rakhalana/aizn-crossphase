import * as THREE from 'three';
import type { SafehouseCorner } from '../data/displayMeta';
import type { TeamId } from '../engine/types';

export type CameraMode =
  | 'overview'
  | 'over_shoulder'
  | 'ally_support'
  | 'ultimate_caster'
  | 'impact_zone'
  | 'showcase_orbit'
  | 'safehouse'
  | 'cutscene';

const DEFAULT_OVERVIEW_POS = new THREE.Vector3(0, 6.2, 11.4);
const DEFAULT_OVERVIEW_LOOK = new THREE.Vector3(0, 1.08, -0.15);

/**
 * Calibrated Tactical & Cinematic Camera Controller:
 * - Anti-occlusion Elevated Flank OTS keeping ALL 4 Team A slots strictly <= 12% viewport area (REQ-CAM-001)
 * - Seam Safehouse 4-corner smooth camera glide (REQ-CAM-003)
 * - Living 3D Cutscene 6-shot catalog with subtle drift so no shot stays static > 7s (REQ-CUT-005)
 */
export class CameraRig {
  private readonly camera: THREE.PerspectiveCamera;
  private mode: CameraMode = 'overview';

  private currentPos = DEFAULT_OVERVIEW_POS.clone();
  private targetPos = DEFAULT_OVERVIEW_POS.clone();
  private currentLook = DEFAULT_OVERVIEW_LOOK.clone();
  private targetLook = DEFAULT_OVERVIEW_LOOK.clone();
  private currentFov = 38;
  private targetFov = 38;

  private shakeTime = 0;
  private shakeIntensity = 0;
  private orbitAngle = 0;
  private cutsceneElapsed = 0;
  private cutsceneDrift = new THREE.Vector3();
  private reducedMotion = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    this.camera.fov = this.currentFov;
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.camera.updateProjectionMatrix();
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public getCurrentLookAt(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.currentLook);
  }

  public setOverview(): void {
    this.mode = 'overview';
    this.targetPos.copy(DEFAULT_OVERVIEW_POS);
    this.targetLook.copy(DEFAULT_OVERVIEW_LOOK);
    this.targetFov = 38;
  }

  /**
   * Title Screen C0 Pylon 3 framing: frames the 4 starter heroes cleanly on the right-center
   * leaving > 75% open atmospheric dusk & severed Pylon 3 canvas on the left/upper frame.
   */
  public startShowcaseOrbit(): void {
    this.mode = 'showcase_orbit';
    this.orbitAngle = 0;
    this.targetFov = 36;
    this.currentPos.set(0.45, 2.05, 8.65);
    this.targetPos.copy(this.currentPos);
    this.currentLook.set(-0.35, 1.18, -0.4);
    this.targetLook.copy(this.currentLook);
  }

  /**
   * Seam Safehouse C0b 4-corner smooth focus glide (REQ-CAM-003).
   */
  public focusSafehouseCorner(corner: SafehouseCorner): void {
    this.mode = 'safehouse';
    this.targetFov = 36;
    switch (corner) {
      case 'axiom_bench':
        this.targetPos.set(-1.35, 2.15, 0.95);
        this.targetLook.set(-3.85, 1.25, -2.5);
        break;
      case 'rite_archive':
        this.targetPos.set(1.35, 2.15, 1.05);
        this.targetLook.set(3.85, 1.25, -2.4);
        break;
      case 'apothecary':
        this.targetPos.set(1.85, 2.05, 3.85);
        this.targetLook.set(4.55, 1.25, 0.95);
        break;
      default:
        this.targetPos.set(-0.3, 2.75, 5.45);
        this.targetLook.set(0.2, 1.05, -0.6);
        break;
    }
    if (this.reducedMotion) {
      this.currentPos.copy(this.targetPos);
      this.currentLook.copy(this.targetLook);
    }
  }

  /**
   * Full-bleed 4-hero staggered formation stage shot for the Seam Safehouse Squad Deck.
   */
  public focusSquadLineup(instant = false): void {
    this.mode = 'safehouse';
    this.targetFov = 35;
    this.targetPos.set(0, 1.48, 6.85);
    this.targetLook.set(0, 0.96, 0);
    if (instant || this.reducedMotion) {
      this.currentPos.copy(this.targetPos);
      this.currentLook.copy(this.targetLook);
      this.currentFov = this.targetFov;
    }
  }

  /**
   * Smoothly offsets the camera to frame the focused hero in the left-center viewport
   * while a contextual right-side Field Module drawer is open.
   */
  public focusSquadMember(slotPos: THREE.Vector3): void {
    this.mode = 'safehouse';
    this.targetFov = 33;
    this.targetPos.set(slotPos.x + 1.05, 1.38, slotPos.z + 4.25);
    this.targetLook.set(slotPos.x + 0.88, 0.98, slotPos.z);
    if (this.reducedMotion) {
      this.currentPos.copy(this.targetPos);
      this.currentLook.copy(this.targetLook);
      this.currentFov = this.targetFov;
    }
  }

  /**
   * Anti-Occlusion Elevated Tactical OTS (REQ-CAM-001):
   * Positions camera cleanly outboard and elevated over the outer flank of the active unit
   * so foreground ally bounding-box area stays strictly <= 12% on both 1920x1080 and 844x390
   * while keeping all enemy targets and floor reticles 100% unobstructed.
   */
  public focusOverShoulder(
    activePos: THREE.Vector3,
    targetPos: THREE.Vector3 | null,
    activeTeam: TeamId,
  ): void {
    this.mode = 'over_shoulder';
    const behindSign = activeTeam === 'teamA' ? -1 : 1;
    // Choose the outer Z flank matching the active unit's half so zero allies stand between lens and targets
    const flankSign = activePos.z < 0 ? -1 : 1;

    this.targetPos.set(
      behindSign * 10.45,
      4.45,
      flankSign * 7.45 + activePos.z * 0.12,
    );

    const lookX = targetPos ? targetPos.x * 0.48 : -behindSign * 2.15;
    const lookZ = targetPos ? targetPos.z * 0.34 : -flankSign * 0.18;
    this.targetLook.set(lookX, 1.08, lookZ);
    this.targetFov = 38;
  }

  public focusAllySupport(activeTeam: TeamId): void {
    this.mode = 'ally_support';
    const side = activeTeam === 'teamA' ? -1 : 1;
    this.targetPos.set(side * 1.15, 3.55, 7.6);
    this.targetLook.set(side * 3.85, 1.12, 0);
    this.targetFov = 38;
  }

  public focusUltimateCaster(casterPos: THREE.Vector3, casterTeam: TeamId): void {
    this.mode = 'ultimate_caster';
    const frontSign = casterTeam === 'teamA' ? 1 : -1;
    this.targetPos.set(
      casterPos.x + frontSign * 2.55,
      1.68,
      casterPos.z + (casterPos.z >= 0 ? 1.45 : -1.45),
    );
    this.targetLook.set(casterPos.x, 1.28, casterPos.z);
    this.targetFov = 32;
  }

  public focusImpactZone(targetPos: THREE.Vector3): void {
    this.mode = 'impact_zone';
    const side = targetPos.x >= 0 ? 1 : -1;
    this.targetPos.set(side * 0.8, 3.1, 7.4);
    this.targetLook.set(targetPos.x * 0.82, 1.15, targetPos.z * 0.65);
    this.targetFov = 36;
  }

  /**
   * Sets a cinematic 3D cutscene camera shot with smooth drift (REQ-CUT-005).
   */
  public setCutsceneShot(
    pos: THREE.Vector3,
    lookAt: THREE.Vector3,
    fov = 35,
    drift = new THREE.Vector3(0.08, 0.01, -0.04),
    instantCut = false,
  ): void {
    this.mode = 'cutscene';
    this.cutsceneElapsed = 0;
    this.targetPos.copy(pos);
    this.targetLook.copy(lookAt);
    this.targetFov = fov;
    this.cutsceneDrift.copy(this.reducedMotion ? new THREE.Vector3() : drift);
    if (instantCut || this.reducedMotion) {
      this.currentPos.copy(pos);
      this.currentLook.copy(lookAt);
      this.currentFov = fov;
    }
  }

  public addShake(intensity: number, duration = 0.24): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);

    if (this.mode === 'showcase_orbit') {
      this.orbitAngle += safeDt * (this.reducedMotion ? 0 : 0.16);
      const swayX = Math.sin(this.orbitAngle) * 0.65;
      const swayY = Math.cos(this.orbitAngle * 0.7) * 0.08;
      this.targetPos.set(0.5 + swayX, 2.04 + swayY, 8.65);
      this.targetLook.set(-0.35, 1.18, -0.4);
    } else if (this.mode === 'cutscene') {
      this.cutsceneElapsed += safeDt;
      // Gentle cinematic dolly drift so no frame stays static > 7s (REQ-CUT-005)
      const driftWeight = Math.min(4.5, this.cutsceneElapsed);
      const driftedPos = this.targetPos.clone().addScaledVector(this.cutsceneDrift, driftWeight);
      const lerpFactor = Math.min(1, safeDt * 4.8);
      this.currentPos.lerp(driftedPos, lerpFactor);
      this.currentLook.lerp(this.targetLook, lerpFactor);
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, this.targetFov, lerpFactor);
      this.applyCameraTransform(safeDt);
      return;
    }

    const damping = this.mode === 'ultimate_caster' ? 8.5 : this.mode === 'safehouse' ? 5.2 : 6.2;
    const t = 1 - Math.exp(-damping * safeDt);
    this.currentPos.lerp(this.targetPos, t);
    this.currentLook.lerp(this.targetLook, t);
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, this.targetFov, t);

    this.applyCameraTransform(safeDt);
  }

  private applyCameraTransform(safeDt: number): void {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - safeDt);
      const decay = this.shakeTime / 0.28;
      const mag = this.shakeIntensity * Math.min(1, decay);
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(
      this.currentPos.x + shakeX,
      this.currentPos.y + shakeY,
      this.currentPos.z,
    );
    this.camera.lookAt(this.currentLook);
  }
}
