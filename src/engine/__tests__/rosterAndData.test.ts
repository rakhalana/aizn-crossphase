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

  it('starts campaign with Kaelen solo and unlocks all remaining 9 heroes through Arc 1 story stages', () => {
    expect(STARTER_CHARACTER_IDS).toEqual(['kaelen']);
    const unlockStages = CHARACTER_LIST.filter((c) => !c.starterUnlocked)
      .map((c) => c.unlockStage)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(unlockStages).toEqual([2, 3, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('provides upgrade trees for all 10 characters, 6 surge cards, and 10 Arc 1 stages', () => {
    for (const char of CHARACTER_LIST) {
      expect(CHARACTER_UPGRADE_TREES[char.id]).toBeDefined();
      expect(CHARACTER_UPGRADE_TREES[char.id].skillBranches).toHaveLength(2);
    }
    expect(SURGE_CARDS).toHaveLength(6);
    expect(STAGES).toHaveLength(10);
  });

  it('enforces the Domain triangle Kinetic > Flux > Arcane > Kinetic', () => {
    expect(getDomainRelation('kinetic', 'flux')).toBe('advantage');
    expect(getDomainRelation('flux', 'arcane')).toBe('advantage');
    expect(getDomainRelation('arcane', 'kinetic')).toBe('advantage');

    expect(getDomainRelation('flux', 'kinetic')).toBe('disadvantage');
    expect(getDomainMultiplier('advantage')).toBe(1.2);
    expect(getDomainMultiplier('neutral')).toBe(1.0);
    expect(getDomainMultiplier('disadvantage')).toBe(0.8);
  });
});
