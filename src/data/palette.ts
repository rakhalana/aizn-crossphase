import type { Domain, Faction } from '../engine/types';

/**
 * Calibrated Dual-Dialect color palette mirrored from
 * src/data/palette.json.
 * Zero Tailwind default colors.
 */
export const PALETTE = {
  axiom: {
    porcelain: '#E9E7DF',
    porcelainWarm: '#F2EFE7',
    porcelainMuted: '#DFDCD2',
    graphite: '#262A2E',
    slateMid: '#475059',
    hairline: '#8E979E',
    cobalt: '#2E4A7D',
    teal: '#1E665D',
    tealLight: '#2F8F83',
    shadowTint: '#5B6E8C',
    outline: '#14181F',
  },
  rite: {
    ink: '#1B1830',
    inkDeep: '#14131E',
    plumSurface: '#27203A',
    vellum: '#EFE8DA',
    oxblood: '#7A1F2B',
    oxbloodBright: '#9C2B3B',
    bronze: '#B08A4A',
    bronzeLight: '#D6B577',
    candleGlow: '#E8B36B',
    shadowTint: '#4A2340',
    outline: '#2A1A1E',
  },
  crossphase: {
    seam: '#CFC6F0',
    seamDeep: '#382D54',
    white: '#F4F0E8',
    skinOutline: '#4A2B2B',
  },
  domains: {
    kinetic: '#2F8F83',
    kineticDark: '#1E665D',
    kineticTint: '#D8EBE8',
    flux: '#3E568C',
    fluxDark: '#2A3B63',
    fluxTint: '#DCE2F0',
    arcane: '#B08A4A',
    arcaneDark: '#7C5D2B',
    arcaneTint: '#EFE6D2',
  },
  semantic: {
    hpSafe: '#3F7D58',
    hpCaution: '#C48A3A',
    hpDanger: '#9C2626',
    hpGhost: '#D97B48',
    shieldAxiom: '#A9E0D8',
    shieldRite: '#D6B577',
    heal: '#BFE3C9',
    channelWarn: '#B84A27',
    success: '#2E6E4E',
    neutralLight: '#ECE8DF',
    neutralMid: '#6E7175',
  },
  title: {
    skyAxiomDeep: '#0F2E36',
    skyAxiomMid: '#1F555E',
    skyRiteDeep: '#361322',
    skyRiteMid: '#632135',
    ringCoreVoid: '#0B0B14',
    cityAxiomFill: '#0C1A22',
    cityAxiomGrid: '#36998D',
    cityRiteFill: '#1A0E17',
    cityRiteGlow: '#D6B577',
    ringAxiomMetal: '#263C47',
    ringAxiomEdge: '#44B5A7',
    ringRiteStone: '#3E212B',
    ringRiteCrack: '#D84B37',
    ringRiteBronze: '#C99E59',
    ringMissingDash: '#8880A6',
    seamFracture: '#CFC6F0',
    seamCore: '#F4F0E8',
    reflectionPylon: '#A9E0D8',
  },
} as const;

export interface CharacterPaletteEntry {
  base: string;
  secondary: string;
  accent: string;
  hair: string;
  eye: string;
}

export const CHARACTER_PALETTES: Record<string, CharacterPaletteEntry> = {
  kaelen: { base: '#2D4668', secondary: '#E6E4DC', accent: '#1F6E66', hair: '#C9CED2', eye: '#2C6F73' },
  sera: { base: '#EDEBE4', secondary: '#4D5A66', accent: '#287D75', hair: '#12161E', eye: '#D69A3A' },
  lyra: { base: '#DFC592', secondary: '#7A2430', accent: '#C6A15B', hair: '#E5CFA0', eye: '#8C2B39' },
  dante: { base: '#3B2A3A', secondary: '#EFE8DA', accent: '#44635C', hair: '#2A1D24', eye: '#3B6F67' },
  isolde: { base: '#8B2232', secondary: '#2B1218', accent: '#C99B52', hair: '#7D202F', eye: '#D19344' },
  renji: { base: '#A66E7C', secondary: '#ECEAE3', accent: '#D98B93', hair: '#25264A', eye: '#3C5B82' },
  malakor: { base: '#17151A', secondary: '#6E1D28', accent: '#A9823F', hair: '#4E545C', eye: '#B57B32' },
  mira: { base: '#C27B24', secondary: '#2C2B2A', accent: '#E0762E', hair: '#B84D1E', eye: '#C9892B' },
  vespera: { base: '#493058', secondary: '#CFC3AE', accent: '#D87A8C', hair: '#24182B', eye: '#99384F' },
  noel: { base: '#8C9AA6', secondary: '#DCDDD8', accent: '#A8D8E2', hair: '#E6E9EC', eye: '#2F657A' },
};

export interface LocationPaletteEntry {
  keyLight: string;
  keyIntensity: number;
  skyTop: string;
  skyHorizon: string;
  hemiSky: string;
  hemiGround: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  floorBase: string;
  floorDark: string;
  accent: string;
  shadowTint: string;
}

export const LOCATION_PALETTES = {
  C0: {
    keyLight: '#D9906A',
    keyIntensity: 2.15,
    skyTop: '#242A42',
    skyHorizon: '#4A5A72',
    hemiSky: '#5C6F8C',
    hemiGround: '#242234',
    fog: '#3D4862',
    fogNear: 24,
    fogFar: 92,
    floorBase: '#7D818A',
    floorDark: '#515661',
    accent: '#CFC6F0',
    shadowTint: '#363C56',
  },
  C0b: {
    keyLight: '#E8B36B',
    keyIntensity: 2.0,
    skyTop: '#262022',
    skyHorizon: '#463832',
    hemiSky: '#9A836B',
    hemiGround: '#241E1C',
    fog: '#2E2624',
    fogNear: 14,
    fogFar: 46,
    floorBase: '#6C5E52',
    floorDark: '#473D35',
    accent: '#C48A3A',
    shadowTint: '#3D2E28',
  },
  C1: {
    keyLight: '#F0C99A',
    keyIntensity: 2.25,
    skyTop: '#96AAB8',
    skyHorizon: '#C5CFD4',
    hemiSky: '#BFC9CF',
    hemiGround: '#5E6F82',
    fog: '#BFC9CF',
    fogNear: 30,
    fogFar: 115,
    floorBase: '#CFCDC4',
    floorDark: '#9A9B96',
    accent: '#E58A3A',
    shadowTint: '#5B6E8C',
  },
} as const satisfies Record<'C0' | 'C0b' | 'C1', LocationPaletteEntry>;

export function getDomainHex(domain: Domain): string {
  return PALETTE.domains[domain];
}

export function getFactionPrimaryHex(faction: Faction): string {
  return faction === 'axiom' ? PALETTE.axiom.teal : PALETTE.rite.oxblood;
}

export function getFactionOutlineHex(faction: Faction): string {
  return faction === 'axiom' ? PALETTE.axiom.outline : PALETTE.rite.outline;
}

export function getFactionShadowTintHex(faction: Faction): string {
  return faction === 'axiom' ? PALETTE.axiom.shadowTint : PALETTE.rite.shadowTint;
}
