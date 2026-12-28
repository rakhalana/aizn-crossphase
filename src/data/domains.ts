import type { Domain, DomainRelation } from '../engine/types';
import { PALETTE } from './palette';

export const DOMAIN_META: Record<
  Domain,
  {
    label: string;
    shortLabel: string;
    color: string;
    darkColor: string;
    tintColor: string;
    beats: Domain;
    weakTo: Domain;
  }
> = {
  kinetic: {
    label: 'Kinetic',
    shortLabel: 'KIN',
    color: PALETTE.domains.kinetic,
    darkColor: PALETTE.domains.kineticDark,
    tintColor: PALETTE.domains.kineticTint,
    beats: 'flux',
    weakTo: 'arcane',
  },
  flux: {
    label: 'Flux',
    shortLabel: 'FLX',
    color: PALETTE.domains.flux,
    darkColor: PALETTE.domains.fluxDark,
    tintColor: PALETTE.domains.fluxTint,
    beats: 'arcane',
    weakTo: 'kinetic',
  },
  arcane: {
    label: 'Arcane',
    shortLabel: 'ARC',
    color: PALETTE.domains.arcane,
    darkColor: PALETTE.domains.arcaneDark,
    tintColor: PALETTE.domains.arcaneTint,
    beats: 'kinetic',
    weakTo: 'flux',
  },
};

export function getDomainRelation(attacker: Domain, defender: Domain): DomainRelation {
  if (DOMAIN_META[attacker].beats === defender) {
    return 'advantage';
  }
  if (DOMAIN_META[attacker].weakTo === defender) {
    return 'disadvantage';
  }
  return 'neutral';
}

export function getDomainMultiplier(relation: DomainRelation): number {
  if (relation === 'advantage') return 1.2;
  if (relation === 'disadvantage') return 0.8;
  return 1.0;
}
