import * as THREE from 'three';
import { PALETTE, type LocationPaletteEntry } from '../../data/palette';

export type StageLocationId =
  | 'C0'
  | 'C0b'
  | 'C1'
  | 'C2'
  | 'C3'
  | 'C4'
  | 'C5'
  | 'C6'
  | 'C7'
  | 'C8'
  | 'draft_rift';

export type SkyStyle =
  | 'dusk'
  | 'interior'
  | 'overcast'
  | 'high_wind'
  | 'vault'
  | 'storm'
  | 'ash'
  | 'rift_twin'
  | 'eclipse';

export interface LocalPracticalLightSpec {
  color: string;
  intensity: number;
  distance: number;
  decay: number;
  pos: [number, number, number];
  flicker?: boolean;
}

export interface LocationRecipe {
  id: StageLocationId;
  kit: 'c0' | 'c0b' | 'c1' | 'axiom' | 'rite' | 'rift';
  palette: LocationPaletteEntry;
  skyWarmGlow: string;
  cloudTint: string;
  cloudShadowTint: string;
  cloudOpacity: number;
  skyStyle: SkyStyle;
  keyLightDir: [number, number, number];
  hemiIntensity: number;
  exposure: number;
  envIntensity: number;
  waterColor?: string;
  waterDeepColor?: string;
  waterGlintColor?: string;
  localLights?: ReadonlyArray<LocalPracticalLightSpec>;
  dustColor: string;
  dustCount: number;
}

export const LOCATION_RECIPES: Record<StageLocationId, LocationRecipe> = {
  C0: {
    id: 'C0',
    kit: 'c0',
    palette: {
      keyLight: '#DF9B70',
      keyIntensity: 2.25,
      skyTop: '#242A44',
      skyHorizon: '#566482',
      hemiSky: '#687C9C',
      hemiGround: '#2A2538',
      fog: '#4A5470',
      fogNear: 28,
      fogFar: 118,
      floorBase: '#878B94',
      floorDark: '#4D525E',
      accent: PALETTE.crossphase.seam,
      shadowTint: '#363C56',
    },
    skyWarmGlow: '#E29E6E',
    cloudTint: '#D8A384',
    cloudShadowTint: '#363E5B',
    cloudOpacity: 0.56,
    skyStyle: 'dusk',
    keyLightDir: [0.58, 0.34, -0.74],
    hemiIntensity: 0.96,
    exposure: 1.08,
    envIntensity: 0.82,
    waterColor: '#3B4D6B',
    waterDeepColor: '#1E283C',
    waterGlintColor: '#E8A878',
    dustColor: '#E6D6C2',
    dustCount: 28,
  },
  C0b: {
    id: 'C0b',
    kit: 'c0b',
    palette: {
      keyLight: '#EAB874',
      keyIntensity: 1.85,
      skyTop: '#2A344B',
      skyHorizon: '#586784',
      hemiSky: '#8F7A65',
      hemiGround: '#2C221D',
      fog: '#2A2322',
      fogNear: 15,
      fogFar: 46,
      floorBase: '#6C5E52',
      floorDark: '#423730',
      accent: '#D69A4A',
      shadowTint: '#3A2C27',
    },
    skyWarmGlow: '#8C7D78',
    cloudTint: '#6C7A96',
    cloudShadowTint: '#252B3D',
    cloudOpacity: 0.35,
    skyStyle: 'interior',
    keyLightDir: [0.32, 0.82, 0.48],
    hemiIntensity: 1.05,
    exposure: 1.12,
    envIntensity: 0.65,
    localLights: [
      {
        color: '#F2B86A',
        intensity: 11.5,
        distance: 14.5,
        decay: 1.45,
        pos: [0, 3.6, -2.5],
      },
      {
        color: '#E89B4D',
        intensity: 8.5,
        distance: 12.0,
        decay: 1.5,
        pos: [4.6, 2.2, -2.2],
        flicker: true,
      },
    ],
    dustColor: '#ECC182',
    dustCount: 34,
  },
  C1: {
    id: 'C1',
    kit: 'c1',
    palette: {
      keyLight: '#F0CA9C',
      keyIntensity: 2.35,
      skyTop: '#8FA4B4',
      skyHorizon: '#C8D1D5',
      hemiSky: '#C2CCD2',
      hemiGround: '#5A6B7D',
      fog: '#BCC7CE',
      fogNear: 32,
      fogFar: 122,
      floorBase: '#CECCC3',
      floorDark: '#8F9392',
      accent: '#E58A3A',
      shadowTint: PALETTE.axiom.shadowTint,
    },
    skyWarmGlow: '#F0DEC4',
    cloudTint: '#E6E8E6',
    cloudShadowTint: '#7C8F9F',
    cloudOpacity: 0.62,
    skyStyle: 'overcast',
    keyLightDir: [-0.52, 0.66, -0.54],
    hemiIntensity: 0.9,
    exposure: 1.03,
    envIntensity: 0.68,
    waterColor: '#5B7084',
    waterDeepColor: '#374656',
    waterGlintColor: '#F3DAB8',
    dustColor: '#EDE9E0',
    dustCount: 24,
  },
  C2: {
    id: 'C2',
    kit: 'axiom',
    palette: {
      keyLight: '#DCE8F0',
      keyIntensity: 2.25,
      skyTop: '#566C84',
      skyHorizon: '#B4C3CE',
      hemiSky: '#A8B9C8',
      hemiGround: '#435264',
      fog: '#A6B7C4',
      fogNear: 28,
      fogFar: 112,
      floorBase: '#8A939C',
      floorDark: '#4D5762',
      accent: PALETTE.axiom.tealLight,
      shadowTint: '#485A74',
    },
    skyWarmGlow: '#E2E9EC',
    cloudTint: '#DDE5EC',
    cloudShadowTint: '#607489',
    cloudOpacity: 0.72,
    skyStyle: 'high_wind',
    keyLightDir: [0.46, 0.68, 0.56],
    hemiIntensity: 0.88,
    exposure: 1.04,
    envIntensity: 0.66,
    dustColor: '#DCE6EE',
    dustCount: 40,
  },
  C3: {
    id: 'C3',
    kit: 'rite',
    palette: {
      keyLight: '#E6AE68',
      keyIntensity: 2.0,
      skyTop: '#231A28',
      skyHorizon: '#4A313D',
      hemiSky: '#7A5964',
      hemiGround: '#241920',
      fog: '#352430',
      fogNear: 18,
      fogFar: 68,
      floorBase: '#584E52',
      floorDark: '#30272C',
      accent: PALETTE.rite.bronzeLight,
      shadowTint: PALETTE.rite.shadowTint,
    },
    skyWarmGlow: '#9C5B44',
    cloudTint: '#5B3D47',
    cloudShadowTint: '#201622',
    cloudOpacity: 0.3,
    skyStyle: 'vault',
    keyLightDir: [0.35, 0.76, 0.54],
    hemiIntensity: 0.72,
    exposure: 1.08,
    envIntensity: 0.54,
    localLights: [
      {
        color: '#E89F52',
        intensity: 9.0,
        distance: 15,
        decay: 1.5,
        pos: [-7.5, 3.2, -5.5],
        flicker: true,
      },
      {
        color: '#D87E45',
        intensity: 9.0,
        distance: 15,
        decay: 1.5,
        pos: [7.5, 3.2, -5.5],
        flicker: true,
      },
    ],
    dustColor: '#E6BD82',
    dustCount: 38,
  },
  C4: {
    id: 'C4',
    kit: 'axiom',
    palette: {
      keyLight: '#E6C296',
      keyIntensity: 2.2,
      skyTop: '#3E4C5E',
      skyHorizon: '#8A96A2',
      hemiSky: '#90A0AE',
      hemiGround: '#3E4752',
      fog: '#7B8894',
      fogNear: 28,
      fogFar: 112,
      floorBase: '#9EA29E',
      floorDark: '#596068',
      accent: '#E58A3A',
      shadowTint: '#485970',
    },
    skyWarmGlow: '#D6A678',
    cloudTint: '#BAC2C9',
    cloudShadowTint: '#4B5768',
    cloudOpacity: 0.68,
    skyStyle: 'storm',
    keyLightDir: [0.56, 0.58, 0.58],
    hemiIntensity: 0.84,
    exposure: 1.03,
    envIntensity: 0.65,
    dustColor: '#DCD8CE',
    dustCount: 30,
  },
  C5: {
    id: 'C5',
    kit: 'rite',
    palette: {
      keyLight: '#EBD3BA',
      keyIntensity: 2.15,
      skyTop: '#564752',
      skyHorizon: '#B29B96',
      hemiSky: '#B49FA0',
      hemiGround: '#4A3B3D',
      fog: '#9E8986',
      fogNear: 24,
      fogFar: 96,
      floorBase: '#C8BFB2',
      floorDark: '#6A5B5A',
      accent: PALETTE.rite.oxbloodBright,
      shadowTint: '#543548',
    },
    skyWarmGlow: '#DEC2B0',
    cloudTint: '#D2C0BA',
    cloudShadowTint: '#68515B',
    cloudOpacity: 0.58,
    skyStyle: 'ash',
    keyLightDir: [-0.44, 0.64, 0.62],
    hemiIntensity: 0.98,
    exposure: 1.06,
    envIntensity: 0.7,
    dustColor: '#DFB6AE',
    dustCount: 46,
  },
  C6: {
    id: 'C6',
    kit: 'axiom',
    palette: {
      keyLight: '#E8D2BE',
      keyIntensity: 2.2,
      skyTop: '#4A556E',
      skyHorizon: '#9FA3B4',
      hemiSky: '#A4AEBF',
      hemiGround: '#4C5060',
      fog: '#8F96A8',
      fogNear: 28,
      fogFar: 114,
      floorBase: '#BDBAB4',
      floorDark: '#6F727A',
      accent: PALETTE.crossphase.seam,
      shadowTint: '#4E5874',
    },
    skyWarmGlow: '#CEC4DF',
    cloudTint: '#CCCED8',
    cloudShadowTint: '#59607A',
    cloudOpacity: 0.64,
    skyStyle: 'storm',
    keyLightDir: [0.42, 0.64, 0.64],
    hemiIntensity: 0.86,
    exposure: 1.04,
    envIntensity: 0.66,
    dustColor: '#DEDAE8',
    dustCount: 34,
  },
  C7: {
    id: 'C7',
    kit: 'rift',
    palette: {
      keyLight: '#E4D4CE',
      keyIntensity: 2.25,
      skyTop: '#262E48',
      skyHorizon: '#7A6B84',
      hemiSky: '#8D86A8',
      hemiGround: '#342A3E',
      fog: '#5D5672',
      fogNear: 26,
      fogFar: 116,
      floorBase: '#7E828E',
      floorDark: '#3E4152',
      accent: PALETTE.crossphase.seam,
      shadowTint: '#3D3758',
    },
    skyWarmGlow: '#C9988E',
    cloudTint: '#B4A9C8',
    cloudShadowTint: '#363252',
    cloudOpacity: 0.52,
    skyStyle: 'rift_twin',
    keyLightDir: [0.54, 0.56, 0.62],
    hemiIntensity: 0.84,
    exposure: 1.07,
    envIntensity: 0.72,
    dustColor: '#DAD2F2',
    dustCount: 44,
  },
  C8: {
    id: 'C8',
    kit: 'rift',
    palette: {
      keyLight: '#EDE3DA',
      keyIntensity: 2.3,
      skyTop: '#1D1B30',
      skyHorizon: '#5C5074',
      hemiSky: '#8A84AE',
      hemiGround: '#2A2236',
      fog: '#484060',
      fogNear: 26,
      fogFar: 118,
      floorBase: '#635F70',
      floorDark: '#2E2B3D',
      accent: PALETTE.crossphase.seam,
      shadowTint: '#392F54',
    },
    skyWarmGlow: '#CFC6F0',
    cloudTint: '#AAA0CC',
    cloudShadowTint: '#292242',
    cloudOpacity: 0.46,
    skyStyle: 'eclipse',
    keyLightDir: [0.38, 0.62, 0.68],
    hemiIntensity: 0.82,
    exposure: 1.08,
    envIntensity: 0.76,
    localLights: [
      {
        color: '#CFC6F0',
        intensity: 5.5,
        distance: 14,
        decay: 1.7,
        pos: [0, 1.4, 0],
      },
    ],
    dustColor: '#E4DEF6',
    dustCount: 52,
  },
  draft_rift: {
    id: 'draft_rift',
    kit: 'rift',
    palette: {
      keyLight: '#E8DCD6',
      keyIntensity: 2.25,
      skyTop: '#21223A',
      skyHorizon: '#63587A',
      hemiSky: '#8E88B0',
      hemiGround: '#2E263C',
      fog: '#4F4868',
      fogNear: 26,
      fogFar: 116,
      floorBase: '#6A6778',
      floorDark: '#343144',
      accent: PALETTE.crossphase.seam,
      shadowTint: '#3B3456',
    },
    skyWarmGlow: '#CFC6F0',
    cloudTint: '#B2A8D0',
    cloudShadowTint: '#2D2748',
    cloudOpacity: 0.48,
    skyStyle: 'eclipse',
    keyLightDir: [0.44, 0.64, 0.62],
    hemiIntensity: 0.84,
    exposure: 1.07,
    envIntensity: 0.74,
    dustColor: '#E2DCF5',
    dustCount: 44,
  },
};

export function resolveStageLocation(stageNumber?: number, mode?: string): StageLocationId {
  if (mode === 'local_draft') return 'draft_rift';
  switch (stageNumber) {
    case 1:
      return 'C1';
    case 2:
      return 'C2';
    case 3:
      return 'C3';
    case 4:
      return 'C4';
    case 5:
      return 'C5';
    case 6:
      return 'C6';
    case 7:
      return 'C7';
    case 8:
      return 'C8';
    default:
      return 'C1';
  }
}

export function getLocationRecipe(id: StageLocationId): LocationRecipe {
  return LOCATION_RECIPES[id] ?? LOCATION_RECIPES.C1;
}

/**
 * Generates a lightweight equirectangular PMREM environment map per stage so wet puddles,
 * canal water, brushed steel gantries, and bronze reliquaries catch coherent sky reflections
 * with zero external HDR files (100% Capacitor offline compliant).
 */
export function createProceduralPMREMEnvironment(
  renderer: THREE.WebGLRenderer,
  recipe: LocationRecipe,
): { texture: THREE.Texture; dispose: () => void } {
  const width = 256;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0.0, recipe.palette.skyTop);
    grad.addColorStop(0.42, recipe.palette.skyHorizon);
    grad.addColorStop(0.52, recipe.skyWarmGlow);
    grad.addColorStop(0.62, recipe.palette.hemiGround);
    grad.addColorStop(1.0, recipe.palette.floorDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Paint soft directional sun / warm key glow spot aligned to keyLightDir
    const dir = new THREE.Vector3(...recipe.keyLightDir).normalize();
    const u = ((Math.atan2(dir.z, dir.x) / (Math.PI * 2)) + 1) % 1;
    const v = 0.5 - Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / Math.PI;
    const sx = u * width;
    const sy = v * height;

    const sunGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 46);
    sunGrad.addColorStop(0.0, recipe.palette.keyLight);
    sunGrad.addColorStop(0.35, recipe.skyWarmGlow);
    sunGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle secondary warm indoor ceiling pools for C0b / C3
    if (recipe.id === 'C0b' || recipe.id === 'C3') {
      for (const px of [width * 0.28, width * 0.52, width * 0.76]) {
        const lampGrad = ctx.createRadialGradient(px, height * 0.26, 2, px, height * 0.26, 24);
        lampGrad.addColorStop(0.0, '#F6C884');
        lampGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = lampGrad;
        ctx.fillRect(0, 0, width, height);
      }
    }
  }

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromEquirectangular(equirect);

  equirect.dispose();
  pmrem.dispose();

  return {
    texture: envTarget.texture,
    dispose: () => {
      envTarget.dispose();
    },
  };
}
