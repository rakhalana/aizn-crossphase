import * as THREE from 'three';
import { type LocationPaletteEntry } from '../data/palette';
import {
  type LocationRecipe,
  type StageLocationId,
  getLocationRecipe,
  resolveStageLocation,
} from './env/EnvironmentLighting';
import {
  createCrossphaseSeamMaterial,
  createSoftPlumeTexture,
  createStylizedDeckTextures,
  createStylizedSkyDome,
  createStylizedWater,
  createVolumetricConeMaterial,
} from './env/EnvironmentShaders';
import { loadEnvironmentKit } from './env/EnvironmentAssetLoader';

export type BackdropTheme = 'title' | 'safehouse' | 'axiom' | 'rite' | 'rift';
export type { StageLocationId };
export { resolveStageLocation };

export function resolveBackdropTheme(stageNumber?: number, mode?: string): BackdropTheme {
  if (mode === 'local_draft') return 'rift';
  if (!stageNumber) return 'axiom';
  if (stageNumber === 1 || stageNumber === 2 || stageNumber === 4 || stageNumber === 6) return 'axiom';
  if (stageNumber === 3 || stageNumber === 5) return 'rite';
  return 'rift';
}

export function normalizeLocationId(input: BackdropTheme | StageLocationId): StageLocationId {
  switch (input) {
    case 'title':
      return 'C0';
    case 'safehouse':
      return 'C0b';
    case 'axiom':
      return 'C1';
    case 'rite':
      return 'C3';
    case 'rift':
      return 'C8';
    default:
      return input;
  }
}

export interface StageBackdropHandle {
  group: THREE.Group;
  locationId: StageLocationId;
  recipe: LocationRecipe;
  palette: LocationPaletteEntry;
  keyLightDir: THREE.Vector3;
  isReady: () => boolean;
  setQuality: (isStandard: boolean) => void;
  triggerSeamBridge: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

const LOCATION_PART_ALLOWLIST: Record<StageLocationId, string[]> = {
  C0: ['C0_Foreground', 'C0_Midground', 'C0_Far_Landmarks'],
  C0b: ['C0b_DepotShell', 'C0b_PersonalCorners'],
  C1: ['C1_Hero', 'C1_Far'],
  C2: ['C2_Viaduct'],
  C3: ['C3_Vault'],
  C4: ['C4_Bastion'],
  C5: ['C5_Gallery', 'C5_Crystals'],
  C6: ['C6_Plaza'],
  C7: ['C7_BridgeFrame', 'C7_RingAxiom', 'C7_RingRite'],
  C8: ['C8_Monoliths', 'C8_FloatingDebris'],
  draft_rift: ['C8_Monoliths', 'C8_FloatingDebris', 'C7_RingAxiom', 'C7_RingRite'],
};

/**
 * Builds stylized painterly-architectural 3D environments for all 10+ Aizn Zero: Crossphase
 * locations (C0 Title, C0b Safehouse, C1-C8 Campaign Stages, Local Draft) combining:
 *  - Blender 5.3 modular .glb architecture kits with baked vertex AO
 *  - Stylized animated sky dome & canal water shaders
 *  - Wet reflective decks synchronized with PMREM IBL
 *  - Atmospheric plumes, volumetric tungsten cones, & animated setpieces
 */
export function buildStageBackdrop(
  themeOrLocation: BackdropTheme | StageLocationId,
  initialStandardQuality = true,
): StageBackdropHandle {
  const locationId = normalizeLocationId(themeOrLocation);
  const recipe = getLocationRecipe(locationId);
  const palette = recipe.palette;
  const keyLightDir = new THREE.Vector3(...recipe.keyLightDir).normalize();

  const group = new THREE.Group();
  group.name = `stage_backdrop_${locationId}`;

  const disposables: Array<{ dispose: () => void }> = [];
  const atmosphereNodes: THREE.Object3D[] = [];
  let isStandard = initialStandardQuality;
  let kitLoaded = false;
  let disposed = false;

  const register = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // 1. Stylized Painterly Atmospheric Sky Dome
  const sky = createStylizedSkyDome(recipe, keyLightDir);
  sky.disposables.forEach(register);
  group.add(sky.mesh);

  // 2. Grounded Playable Deck with Stylized Procedural Diffuse + Roughness Maps (receives real shadows + PMREM IBL!)
  const { diffuse: floorDiff, roughness: floorRough } = createStylizedDeckTextures(locationId);
  register(floorDiff);
  register(floorRough);

  const deckWidth = locationId === 'C0b' ? 16.6 : locationId === 'C2' ? 28 : 24;
  const deckDepth = locationId === 'C0b' ? 12.6 : 16;
  const deckGeo = register(new THREE.BoxGeometry(deckWidth, 1.9, deckDepth));
  const deckTopMat = register(
    new THREE.MeshStandardMaterial({
      map: floorDiff,
      roughnessMap: floorRough,
      roughness: locationId === 'C0' || locationId === 'C1' ? 0.88 : 0.92,
      metalness: locationId === 'C2' || locationId === 'C7' ? 0.24 : 0.08,
      envMapIntensity: recipe.envIntensity * 1.15,
    }),
  );
  const deckSideMat = register(
    new THREE.MeshStandardMaterial({
      color: palette.floorDark,
      roughness: 0.94,
      metalness: 0.08,
      envMapIntensity: recipe.envIntensity * 0.5,
    }),
  );
  const deckMesh = new THREE.Mesh(deckGeo, [
    deckSideMat,
    deckSideMat,
    deckTopMat,
    deckSideMat,
    deckSideMat,
    deckSideMat,
  ]);
  deckMesh.position.y = -0.95;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // 3. Organic Cross-Phase Floor Seam Bridge (subtle resting optical rift on C8/draft_rift, bursts on mixed reactions)
  const baseSeamOpacity =
    locationId === 'C8' || locationId === 'draft_rift'
      ? 0.48
      : locationId === 'C7'
        ? 0.26
        : 0.0;
  const seamGeo = register(new THREE.PlaneGeometry(0.65, deckDepth * 0.78));
  const seamMat = register(createCrossphaseSeamMaterial(baseSeamOpacity));
  const seamMesh = new THREE.Mesh(seamGeo, seamMat);
  seamMesh.rotation.x = -Math.PI / 2;
  seamMesh.position.set(0, 0.016, 0);
  group.add(seamMesh);

  // 4. Stylized Canal Water Shader (C0 & C1)
  let waterUpdate: ((elapsed: number) => void) | null = null;
  if (locationId === 'C0') {
    const water = createStylizedWater(
      recipe,
      keyLightDir,
      [180, 110],
      [0, -4.5, -42],
      [-12.5, 12.5, -6.6, 6.6],
    );
    water.disposables.forEach(register);
    group.add(water.mesh);
    waterUpdate = water.update;
  } else if (locationId === 'C1') {
    const water = createStylizedWater(
      recipe,
      keyLightDir,
      [210, 210],
      [22, -1.85, -22],
      [-12.6, 12.6, -8.6, 8.6],
    );
    water.disposables.forEach(register);
    group.add(water.mesh);
    waterUpdate = water.update;
  }

  // 5. Atmospheric Depth Layers (Pylon Smoke, Canal Mist, High-Altitude Clouds, Tungsten Volumetric Cones)
  const smokeCards: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number; rise: number; driftX: number }> = [];
  const cloudPlanes: Array<{ mesh: THREE.Mesh; speed: number; span: number }> = [];

  const addPlumeSprite = (
    pos: [number, number, number],
    scale: [number, number],
    colorHex: string,
    opacity: number,
    phase: number,
    rise: number,
    driftX: number,
    plumeTex: THREE.CanvasTexture,
  ) => {
    const geo = register(new THREE.PlaneGeometry(scale[0], scale[1]));
    const mat = register(
      new THREE.MeshBasicMaterial({
        map: plumeTex,
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
        fog: true,
        side: THREE.DoubleSide,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.visible = isStandard;
    group.add(mesh);
    atmosphereNodes.push(mesh);
    smokeCards.push({ mesh, basePos: new THREE.Vector3(...pos), phase, rise, driftX });
  };

  if (locationId === 'C0' || locationId === 'C1' || locationId === 'C2' || locationId === 'C5' || locationId === 'C6' || locationId === 'C7' || locationId === 'C8' || locationId === 'draft_rift') {
    const plumeTex = register(createSoftPlumeTexture());

    if (locationId === 'C0') {
      // Gentle billowing dusk smoke rising from Severed Pylon 3 summit (-3.0, 15.8, -62.0)
      for (let i = 0; i < 4; i += 1) {
        addPlumeSprite(
          [-2.6 + i * 1.5, 15.6 + i * 1.3, -61.5],
          [7.8 + i * 1.8, 5.4 + i * 1.2],
          '#C4A89E',
          0.34 - i * 0.05,
          i * 1.55,
          2.6,
          3.8,
          plumeTex,
        );
      }
      // Subtle low canal mist under bridges
      addPlumeSprite([-10, -1.6, -26], [28, 7], '#74829E', 0.24, 0.3, 0.4, 2.2, plumeTex);
      addPlumeSprite([12, -1.4, -30], [32, 8], '#8A869E', 0.22, 2.1, 0.4, 2.0, plumeTex);
    } else if (locationId === 'C1') {
      // Subtle rolling mist over Cinder Canal + distant Pylon 3 smoke
      addPlumeSprite([-12, 0.6, -26], [34, 8], '#D2DCE0', 0.28, 0.4, 0.35, 3.2, plumeTex);
      addPlumeSprite([28, 0.8, -14], [34, 8], '#D2DCE0', 0.26, 2.0, 0.35, 2.8, plumeTex);
      addPlumeSprite([46, 32.5, -34], [11, 7.5], '#C5CED2', 0.28, 1.1, 3.0, 3.5, plumeTex);
      // Soft overcast cloud-break sunbeam shafts behind canal
      const beamGeo = register(new THREE.ConeGeometry(7.5, 36, 12, 1, true));
      const beamMat = register(createVolumetricConeMaterial('#F4DFC0', 0.10));
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(-14, 15, -34);
      beam.rotation.z = -0.46;
      beam.visible = isStandard;
      group.add(beam);
      atmosphereNodes.push(beam);
    } else if (locationId === 'C2') {
      // Fast-drifting high-altitude cloud layer beneath Mag-Rail Conduit 09
      for (let i = 0; i < 6; i += 1) {
        const cGeo = register(new THREE.PlaneGeometry(34, 22));
        const cMat = register(
          new THREE.MeshBasicMaterial({
            map: plumeTex,
            color: '#DCE4EC',
            transparent: true,
            opacity: 0.32,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        const cm = new THREE.Mesh(cGeo, cMat);
        cm.rotation.x = -Math.PI * 0.5;
        cm.position.set(-45 + i * 20, -6.8 - (i % 2) * 3.2, -16 + (i % 3) * 14);
        cm.visible = isStandard;
        group.add(cm);
        atmosphereNodes.push(cm);
        cloudPlanes.push({ mesh: cm, speed: 3.4 + (i % 3) * 0.9, span: 120 });
      }
    } else if (locationId === 'C5') {
      // Drifting pale crimson ash mist through ruined nave
      addPlumeSprite([-6, 3.2, -14], [24, 9], '#C6A4A2', 0.24, 0.6, 0.5, 2.4, plumeTex);
      addPlumeSprite([16, 3.5, -4], [24, 9], '#C6A4A2', 0.22, 2.5, 0.5, 2.2, plumeTex);
    } else if (locationId === 'C6') {
      // Crossphase seam mist leaking from giant Sector Aizn-0 Blast Wall gate
      addPlumeSprite([16, 8.5, -21], [22, 16], '#CFC6F0', 0.30, 0.2, 1.2, 1.4, plumeTex);
      addPlumeSprite([16, 4.5, -18], [16, 10], '#86B8B4', 0.20, 1.8, 0.8, 1.6, plumeTex);
    } else {
      // C7 / C8 / draft_rift abyssal mist below floating platform
      addPlumeSprite([0, -4.5, -18], [58, 18], '#706694', 0.30, 0.5, 0.6, 3.0, plumeTex);
      addPlumeSprite([22, -4.5, 0], [54, 18], '#635C86', 0.26, 2.2, 0.6, 2.5, plumeTex);
    }
  }

  if (locationId === 'C0b') {
    // Soft Fresnel-faded warm tungsten volumetric light cones under the 3 hanging depot pendant lamps
    const coneGeo = register(new THREE.ConeGeometry(2.15, 3.9, 16, 1, true));
    const coneMat = register(createVolumetricConeMaterial('#F2BA6E', 0.14));
    for (const [lx, lz] of [
      [0.0, -3.55],
      [-4.4, -3.1],
      [4.3, -3.05],
    ]) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(lx, 2.05, lz);
      cone.visible = isStandard;
      group.add(cone);
      atmosphereNodes.push(cone);
    }
  } else if (locationId === 'C3') {
    // Subterranean clerestory warm shafts in Salt-Rune Vault
    const shaftGeo = register(new THREE.ConeGeometry(2.8, 12.5, 14, 1, true));
    const shaftMat = register(createVolumetricConeMaterial('#E2A25E', 0.08));
    for (const sx of [-5.5, 5.5]) {
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(sx, 6.2, -5.0);
      shaft.rotation.z = sx < 0 ? -0.18 : 0.18;
      shaft.visible = isStandard;
      group.add(shaft);
      atmosphereNodes.push(shaft);
    }
  }

  // 6. Async Blender 5.3 Modular .glb Kit Mount (zero layout pop, race-safe dispose)
  let ringAxiomObj: THREE.Object3D | null = null;
  let ringRiteObj: THREE.Object3D | null = null;
  let crystalsObj: THREE.Object3D | null = null;
  let floatingDebrisObj: THREE.Object3D | null = null;
  let emissiveMats: THREE.MeshBasicMaterial[] = [];

  const allowSet = new Set(LOCATION_PART_ALLOWLIST[locationId]);

  void loadEnvironmentKit(recipe.kit, {
    horizonColor:
      locationId === 'C0'
        ? '#2E3650'
        : locationId === 'C3'
          ? '#2D212A'
          : locationId === 'C7' || locationId === 'C8' || locationId === 'draft_rift'
            ? '#3B3452'
            : '#6E7D8B',
    windowGlow: locationId === 'C0' ? '#E49B68' : '#EAB874',
    emissiveAccent: palette.accent,
    envIntensity: recipe.envIntensity,
  }).then((kit) => {
    if (!kit) {
      kitLoaded = true;
      return;
    }
    if (disposed) {
      kit.disposables.forEach((d) => d.dispose());
      return;
    }

    kit.disposables.forEach(register);
    emissiveMats = kit.emissiveMaterials;

    // Keep only top-level setpiece nodes belonging to this locationId
    for (const sceneRoot of kit.root.children) {
      for (const sub of sceneRoot.children) {
        sub.visible = allowSet.has(sub.name);
      }
    }

    // Position animated hero setpieces cleanly in the vista
    const findNamed = (name: string): THREE.Object3D | null => {
      let found: THREE.Object3D | null = null;
      kit.root.traverse((o) => {
        if (o.name === name) found = o;
      });
      return found;
    };

    if (locationId === 'C5') {
      crystalsObj = findNamed('C5_Crystals');
    }

    if (locationId === 'C7' || locationId === 'draft_rift') {
      ringAxiomObj = findNamed('C7_RingAxiom');
      ringRiteObj = findNamed('C7_RingRite');
      if (ringAxiomObj) {
        ringAxiomObj.position.set(2.5, 5.8, -22.5);
        ringAxiomObj.rotation.set(0.32, -0.28, 0.22);
      }
      if (ringRiteObj) {
        ringRiteObj.position.set(2.5, 5.8, -22.5);
        ringRiteObj.rotation.set(-0.34, 0.25, -0.32);
      }
    }

    if (locationId === 'C8' || locationId === 'draft_rift') {
      floatingDebrisObj = findNamed('C8_FloatingDebris');
    }

    group.add(kit.root);
    kitLoaded = true;
  });

  let seamBridgeTimer = 0;

  return {
    group,
    locationId,
    recipe,
    palette,
    keyLightDir,
    isReady: () => kitLoaded,
    setQuality: (standard: boolean) => {
      isStandard = standard;
      for (const node of atmosphereNodes) {
        node.visible = standard;
      }
    },
    triggerSeamBridge: () => {
      seamBridgeTimer = 3.2;
    },
    update: (dt: number, elapsed: number) => {
      sky.update(elapsed);
      waterUpdate?.(elapsed);
      seamMat.uniforms.uTime.value = elapsed;

      if (seamBridgeTimer > 0) {
        seamBridgeTimer = Math.max(0, seamBridgeTimer - dt);
        seamMat.uniforms.uOpacity.value = Math.max(
          baseSeamOpacity,
          Math.min(0.82, seamBridgeTimer * 0.34),
        );
      } else {
        seamMat.uniforms.uOpacity.value = baseSeamOpacity;
      }

      // Gentle beacon / brazier / candle pulse on emissive kit materials
      if (emissiveMats.length > 0) {
        const pulse = 0.88 + 0.14 * Math.sin(elapsed * 2.6);
        for (const em of emissiveMats) {
          em.opacity = pulse;
        }
      }

      // Animated atmospheric plumes (Pylon 3 smoke & canal mist)
      if (isStandard) {
        for (const card of smokeCards) {
          const cycle = ((elapsed * 0.16 + card.phase) % 1.0 + 1.0) % 1.0;
          if (card.rise > 1.0) {
            card.mesh.position.set(
              card.basePos.x + cycle * card.driftX,
              card.basePos.y + cycle * card.rise,
              card.basePos.z,
            );
            const s = 0.85 + cycle * 0.55;
            card.mesh.scale.set(s, s, 1);
          } else {
            card.mesh.position.set(
              card.basePos.x + Math.sin(elapsed * 0.25 + card.phase) * card.driftX,
              card.basePos.y + Math.cos(elapsed * 0.32 + card.phase) * card.rise,
              card.basePos.z,
            );
          }
        }
        for (const cp of cloudPlanes) {
          cp.mesh.position.x += cp.speed * dt;
          if (cp.mesh.position.x > cp.span * 0.5) {
            cp.mesh.position.x -= cp.span;
          }
        }
      }

      // Animated hero setpieces (C5 salt crystals, C7 collider rings, C8 floating debris)
      if (crystalsObj) {
        crystalsObj.position.y = Math.sin(elapsed * 0.85) * 0.28;
      }
      if (ringAxiomObj) {
        ringAxiomObj.rotation.z = 0.22 + elapsed * 0.11;
      }
      if (ringRiteObj) {
        ringRiteObj.rotation.z = -0.32 - elapsed * 0.085;
      }
      if (floatingDebrisObj) {
        floatingDebrisObj.position.y = Math.sin(elapsed * 0.72) * 0.34;
      }
    },
    dispose: () => {
      disposed = true;
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
