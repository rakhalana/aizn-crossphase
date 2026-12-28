import * as THREE from 'three';
import { PALETTE } from '../data/palette';
import type { Faction } from '../engine/types';

export type VfxArchetype =
  | 'rail_beam'
  | 'melee_breaker'
  | 'phase_blink'
  | 'ritual_eruption'
  | 'sanctuary_wave';

interface ActiveVfxItem {
  mesh: THREE.Object3D;
  age: number;
  lifetime: number;
  velocity: THREE.Vector3;
  spinY: number;
  scaleStart: number;
  scaleEnd: number;
  baseOpacity: number;
  material: THREE.Material;
  geometry: THREE.BufferGeometry;
}

const MAX_ACTIVE_EFFECTS = 48;

/**
 * Dual-Dialect VFX Manager (vfx-language.md & REQ-REND-007):
 * - Zero wireframe primitives, zero blinding neon additive blobs.
 * - Axiom: crisp directional vector streaks, shear planes, geometric chevrons.
 * - Rite: clockwise rotating bronze-crimson floor sigils, rising ash/petals below chin.
 * - Crossphase: pale #CFC6F0 glass shear & line-piercing-ring collapse.
 */
export class VfxManager {
  private readonly scene: THREE.Scene;
  private readonly items: ActiveVfxItem[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private pushEffect(item: ActiveVfxItem): void {
    // Cap simultaneous pooled effects cleanly for low-end GPU stability
    while (this.items.length >= MAX_ACTIVE_EFFECTS) {
      const oldest = this.items.shift();
      if (oldest) this.releaseItem(oldest);
    }
    this.scene.add(item.mesh);
    this.items.push(item);
  }

  private releaseItem(item: ActiveVfxItem): void {
    this.scene.remove(item.mesh);
    item.geometry.dispose();
    item.material.dispose();
  }

  /**
   * Grounded cast emblem on floor (Axiom precision polygon / Rite concentric bronze-crimson ring).
   */
  public spawnCastRing(origin: THREE.Vector3, faction: Faction, isUltimate = false): void {
    const segs = faction === 'axiom' ? 6 : 32;
    const geo = new THREE.RingGeometry(0.45, isUltimate ? 0.88 : 0.64, segs);
    const mat = new THREE.MeshBasicMaterial({
      color: faction === 'axiom' ? PALETTE.axiom.tealLight : PALETTE.rite.bronzeLight,
      transparent: true,
      opacity: isUltimate ? 0.85 : 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(origin.x, 0.03, origin.z);
    this.pushEffect({
      mesh,
      age: 0,
      lifetime: isUltimate ? 0.65 : 0.42,
      velocity: new THREE.Vector3(0, 0.05, 0),
      spinY: faction === 'axiom' ? 2.4 : -1.8,
      scaleStart: 0.65,
      scaleEnd: isUltimate ? 2.1 : 1.45,
      baseOpacity: mat.opacity,
      material: mat,
      geometry: geo,
    });
  }

  /**
   * Kinetic Axiom Rail Beam: tight directional vector lance + crisp perpendicular impact chevron.
   */
  public spawnRailBeam(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex: number,
    isUltimate = false,
  ): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = Math.max(0.4, dir.length());
    const radius = isUltimate ? 0.095 : 0.045;
    const geo = new THREE.CylinderGeometry(radius, radius * 0.7, dist, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

    this.pushEffect({
      mesh,
      age: 0,
      lifetime: isUltimate ? 0.4 : 0.24,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 1.0,
      scaleEnd: 0.25,
      baseOpacity: 0.9,
      material: mat,
      geometry: geo,
    });

    // Subtle pale core streak inside beam
    const coreGeo = new THREE.CylinderGeometry(radius * 0.35, radius * 0.35, dist, 6);
    const coreMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crossphase.white,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.copy(mesh.position);
    coreMesh.quaternion.copy(mesh.quaternion);
    this.pushEffect({
      mesh: coreMesh,
      age: 0,
      lifetime: isUltimate ? 0.32 : 0.18,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 1.0,
      scaleEnd: 0.1,
      baseOpacity: 0.92,
      material: coreMat,
      geometry: coreGeo,
    });
  }

  /**
   * Melee Breaker impact: directional flat shockwave arc + floor dust ring (zero face-blocking orbs).
   */
  public spawnMeleeBreaker(targetPos: THREE.Vector3, colorHex: number, isUltimate = false): void {
    const geo = new THREE.RingGeometry(0.18, isUltimate ? 0.56 : 0.38, 12);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(targetPos.x, Math.min(1.05, targetPos.y), targetPos.z);
    mesh.rotation.y = Math.PI / 2;
    this.pushEffect({
      mesh,
      age: 0,
      lifetime: isUltimate ? 0.42 : 0.28,
      velocity: new THREE.Vector3(),
      spinY: 4.0,
      scaleStart: 0.5,
      scaleEnd: isUltimate ? 3.0 : 2.1,
      baseOpacity: 0.85,
      material: mat,
      geometry: geo,
    });

    this.spawnFloorScuff(targetPos, PALETTE.axiom.graphite);
  }

  /**
   * Phase Blink: thin translucent indigo shear plane + crisp slipstream ribbon.
   */
  public spawnPhaseBlink(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex: number,
    isUltimate = false,
  ): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = Math.max(0.5, dir.length());
    const geo = new THREE.PlaneGeometry(dist, isUltimate ? 0.48 : 0.22);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.position.y = Math.min(1.05, mesh.position.y);
    mesh.rotation.y = -Math.atan2(dir.z, dir.x);

    this.pushEffect({
      mesh,
      age: 0,
      lifetime: isUltimate ? 0.38 : 0.25,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 1.0,
      scaleEnd: 0.35,
      baseOpacity: 0.72,
      material: mat,
      geometry: geo,
    });

    // Horizontal shear slash across waist level at target
    const shearGeo = new THREE.PlaneGeometry(isUltimate ? 2.2 : 1.4, 0.14);
    const shearMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crossphase.seam,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shearMesh = new THREE.Mesh(shearGeo, shearMat);
    shearMesh.position.set(to.x, 0.98, to.z);
    shearMesh.rotation.set(0.2, Math.PI / 2, 0.38);
    this.pushEffect({
      mesh: shearMesh,
      age: 0,
      lifetime: 0.26,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 0.7,
      scaleEnd: 1.6,
      baseOpacity: 0.86,
      material: shearMat,
      geometry: shearGeo,
    });
  }

  /**
   * Rite Ritual Eruption: clockwise bronze-oxblood floor sigil ring + warm rising ash shards below chin.
   */
  public spawnRitualEruption(origin: THREE.Vector3, colorHex: number, isUltimate = false): void {
    const ringGeo = new THREE.RingGeometry(0.42, isUltimate ? 0.96 : 0.68, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(origin.x, 0.032, origin.z);
    this.pushEffect({
      mesh: ring,
      age: 0,
      lifetime: isUltimate ? 0.68 : 0.45,
      velocity: new THREE.Vector3(),
      spinY: -2.2,
      scaleStart: 0.7,
      scaleEnd: isUltimate ? 2.15 : 1.55,
      baseOpacity: 0.82,
      material: ringMat,
      geometry: ringGeo,
    });

    // Subtle rising cinder flakes kept cleanly around torso/below chin
    const count = isUltimate ? 8 : 4;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.55 + (i % 2) * 0.22;
      const shardGeo = new THREE.PlaneGeometry(0.11, 0.16);
      const shardMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? PALETTE.rite.bronzeLight : PALETTE.rite.oxbloodBright,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(origin.x + Math.cos(a) * r, 0.25, origin.z + Math.sin(a) * r);
      shard.rotation.y = a;
      this.pushEffect({
        mesh: shard,
        age: 0,
        lifetime: 0.48,
        velocity: new THREE.Vector3(Math.cos(a) * 0.25, 1.4, Math.sin(a) * 0.25),
        spinY: 3.0,
        scaleStart: 0.9,
        scaleEnd: 0.2,
        baseOpacity: 0.82,
        material: shardMat,
        geometry: shardGeo,
      });
    }
  }

  /**
   * Heal / Shield Sanctuary Wave: 3 rising pale sage petals stopping below chin + grounded soft floor halo.
   */
  public spawnSanctuaryWave(origin: THREE.Vector3, colorHex: number, isUltimate = false): void {
    const ringGeo = new THREE.RingGeometry(0.38, 0.58, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(origin.x, 0.03, origin.z);
    this.pushEffect({
      mesh: ring,
      age: 0,
      lifetime: isUltimate ? 0.65 : 0.46,
      velocity: new THREE.Vector3(0, 0.18, 0),
      spinY: -1.4,
      scaleStart: 0.85,
      scaleEnd: isUltimate ? 1.85 : 1.45,
      baseOpacity: 0.72,
      material: ringMat,
      geometry: ringGeo,
    });

    // 3 rising petals stopping below chin height (<= 1.25m, never occluding eyes/face)
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const pGeo = new THREE.PlaneGeometry(0.14, 0.2);
      const pMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.84,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const petal = new THREE.Mesh(pGeo, pMat);
      petal.position.set(origin.x + Math.cos(a) * 0.52, 0.35, origin.z + Math.sin(a) * 0.52);
      petal.rotation.y = a;
      this.pushEffect({
        mesh: petal,
        age: 0,
        lifetime: 0.52,
        velocity: new THREE.Vector3(0, 1.45, 0),
        spinY: 2.0,
        scaleStart: 0.85,
        scaleEnd: 0.3,
        baseOpacity: 0.84,
        material: pMat,
        geometry: pGeo,
      });
    }
  }

  public spawnImpactRing(
    pos: THREE.Vector3,
    colorHex: number,
    maxScale = 2.2,
    lifetime = 0.28,
  ): void {
    const geo = new THREE.RingGeometry(0.16, 0.3, 18);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, Math.min(1.05, pos.y), pos.z);
    mesh.rotation.y = Math.PI / 2;
    this.pushEffect({
      mesh,
      age: 0,
      lifetime,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 0.4,
      scaleEnd: maxScale,
      baseOpacity: 0.82,
      material: mat,
      geometry: geo,
    });
  }

  /**
   * Crossphase Reactions:
   * - Crossphase: Fracture: pale #CFC6F0 glass shear + flat shard scatter.
   * - Crossphase: Collapse: Axiom line piercing Rite bronze ring + deep #382D54 shock dust.
   */
  public spawnReactionBurst(
    pos: THREE.Vector3,
    reaction: 'crossphase_fracture' | 'crossphase_collapse',
  ): void {
    // Pale #CFC6F0 diagonal glass fracture blade
    const bladeGeo = new THREE.PlaneGeometry(2.5, 0.16);
    const bladeMat = new THREE.MeshBasicMaterial({
      color: PALETTE.crossphase.seam,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(pos.x, 1.05, pos.z);
    blade.rotation.set(0.15, Math.PI / 2, reaction === 'crossphase_fracture' ? 0.45 : -0.35);
    this.pushEffect({
      mesh: blade,
      age: 0,
      lifetime: 0.42,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 0.55,
      scaleEnd: 1.45,
      baseOpacity: 0.92,
      material: bladeMat,
      geometry: bladeGeo,
    });

    // Grounded shockwave ring (#CFC6F0 / #382D54)
    const floorGeo = new THREE.RingGeometry(0.45, 0.88, 24);
    const floorMat = new THREE.MeshBasicMaterial({
      color: reaction === 'crossphase_fracture' ? PALETTE.crossphase.seam : PALETTE.crossphase.seamDeep,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floorRing = new THREE.Mesh(floorGeo, floorMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.set(pos.x, 0.036, pos.z);
    this.pushEffect({
      mesh: floorRing,
      age: 0,
      lifetime: 0.52,
      velocity: new THREE.Vector3(),
      spinY: 2.0,
      scaleStart: 0.65,
      scaleEnd: 2.35,
      baseOpacity: 0.86,
      material: floorMat,
      geometry: floorGeo,
    });

    // 6 flat fractured glass shards radiating cleanly outward
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const shardGeo = new THREE.PlaneGeometry(0.16, 0.24);
      const shardMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? PALETTE.crossphase.seam : PALETTE.rite.bronzeLight,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(pos.x, 0.95, pos.z);
      shard.rotation.set(a * 0.4, a, 0.5);
      this.pushEffect({
        mesh: shard,
        age: 0,
        lifetime: 0.44,
        velocity: new THREE.Vector3(Math.cos(a) * 2.4, 0.65, Math.sin(a) * 2.4),
        spinY: 4.5,
        scaleStart: 1.0,
        scaleEnd: 0.15,
        baseOpacity: 0.88,
        material: shardMat,
        geometry: shardGeo,
      });
    }
  }

  private spawnFloorScuff(pos: THREE.Vector3, colorHex: string): void {
    const geo = new THREE.RingGeometry(0.28, 0.52, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.02, pos.z);
    this.pushEffect({
      mesh,
      age: 0,
      lifetime: 0.45,
      velocity: new THREE.Vector3(),
      spinY: 0,
      scaleStart: 0.8,
      scaleEnd: 1.6,
      baseOpacity: 0.45,
      material: mat,
      geometry: geo,
    });
  }

  public update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.age += dt;
      if (item.age >= item.lifetime) {
        this.releaseItem(item);
        this.items.splice(i, 1);
        continue;
      }

      const u = item.age / item.lifetime;
      item.mesh.position.addScaledVector(item.velocity, dt);
      if (item.spinY !== 0) {
        item.mesh.rotation.z += item.spinY * dt;
      }
      const scale = THREE.MathUtils.lerp(item.scaleStart, item.scaleEnd, u);
      item.mesh.scale.setScalar(scale);

      const mat = item.material as THREE.MeshBasicMaterial;
      if ('opacity' in mat) {
        mat.opacity = item.baseOpacity * (1 - u * u);
      }
    }
  }

  public dispose(): void {
    for (const item of this.items) {
      this.releaseItem(item);
    }
    this.items.length = 0;
  }
}
