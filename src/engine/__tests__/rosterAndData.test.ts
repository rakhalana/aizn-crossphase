import { describe, expect, it } from 'vitest';
import { CHARACTER_LIST, STARTER_CHARACTER_IDS } from '../../data/characters';
import { getDomainMultiplier, getDomainRelation } from '../../data/domains';
import { STAGES } from '../../data/stages';
import { CHARACTER_UPGRADE_TREES, SURGE_CARDS } from '../../data/upgrades';
import type { Role } from '../types';

describe('Static Game Data Integrity', () => {
  it('defines 10 balanced characters (5 Axiom, 5 Rite) covering all 5 roles per faction', () => {
    expect(CHARACTER_LIST).toHaveLength(10);

    const axiom = CHARACTER_LIST.filter((c) => c.faction === 'axiom');
    const rite = CHARACTER_LIST.filter((c) => c.faction === 'rite');
    expect(axiom).toHaveLength(5);
    expect(rite).toHaveLength(5);

    const expectedRoles: Role[] = ['striker', 'breaker', 'disruptor', 'warden', 'tactician'];
    expect(axiom.map((c) => c.role).sort()).toEqual([...expectedRoles].sort());
    expect(rite.map((c) => c.role).sort()).toEqual([...expectedRoles].sort());
  });

  it('starts vs AI with 4 starters (2 Axiom, 2 Rite) covering all 3 Domains', () => {
    expect(STARTER_CHARACTER_IDS).toHaveLength(4);
    const starters = CHARACTER_LIST.filter((c) => c.starterUnlocked);
    expect(starters.filter((c) => c.faction === 'axiom')).toHaveLength(2);
    expect(starters.filter((c) => c.faction === 'rite')).toHaveLength(2);

    const domains = new Set(starters.map((c) => c.domain));
    expect(domains.size).toBe(3);
  });

  it('provides upgrade trees for all 10 characters, 6 surge cards, and 8 stages', () => {
    for (const char of CHARACTER_LIST) {
      expect(CHARACTER_UPGRADE_TREES[char.id]).toBeDefined();
      expect(CHARACTER_UPGRADE_TREES[char.id].skillBranches).toHaveLength(2);
    }
    expect(SURGE_CARDS).toHaveLength(6);
    expect(STAGES).toHaveLength(8);
  });

  it('enforces the Domain triangle Kinetic > Phase > Arcane > Kinetic', () => {
    expect(getDomainRelation('kinetic', 'phase')).toBe('advantage');
    expect(getDomainRelation('phase', 'arcane')).toBe('advantage');
    expect(getDomainRelation('arcane', 'kinetic')).toBe('advantage');

    expect(getDomainRelation('phase', 'kinetic')).toBe('disadvantage');
    expect(getDomainMultiplier('advantage')).toBe(1.2);
    expect(getDomainMultiplier('neutral')).toBe(1.0);
    expect(getDomainMultiplier('disadvantage')).toBe(0.8);
  });
});
