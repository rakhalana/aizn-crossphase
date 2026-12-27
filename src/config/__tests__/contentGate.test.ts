import { describe, expect, it } from 'vitest';
import { CHARACTER_LIST } from '../../data/characters';
import { DOMAIN_META } from '../../data/domains';
import { ENEMIES_BY_ID } from '../../data/enemies';
import { STAGES } from '../../data/stages';
import { STAT_TUNING_OPTIONS } from '../../data/upgrades';
import {
  filterReleasedHeroes,
  filterReleasedSquad,
  filterReleasedStages,
  isHeroReleased,
  isStageReleased,
  RELEASED_HERO_IDS,
  RELEASED_STAGE_NUMBERS,
  resolveContentGate,
} from '../contentGate';

describe('Content Gate & Phase 0 Terminology Contract', () => {
  it('defaults to the 4 starter heroes and Stage 1 while hiding unreleased modes', () => {
    const gate = resolveContentGate({ isDev: false, search: '' });

    expect(gate.unlockAll).toBe(false);
    expect(gate.releasedHeroIds).toEqual(RELEASED_HERO_IDS);
    expect(gate.releasedStageNumbers).toEqual(RELEASED_STAGE_NUMBERS);
    expect(gate.allowQuickSkirmish).toBe(false);
    expect(gate.allowLocalDraft).toBe(false);
    expect(gate.allowSquadPresets).toBe(false);
    expect(gate.allowTeamBonusUi).toBe(false);
    expect(gate.allowShardHeroUnlock).toBe(false);

    expect(filterReleasedHeroes(CHARACTER_LIST, gate).map((c) => c.id)).toEqual([
      'kaelen',
      'sera',
      'lyra',
      'dante',
    ]);
    expect(filterReleasedStages(STAGES, gate).map((s) => s.stageNumber)).toEqual([1]);
    expect(isHeroReleased('isolde', gate)).toBe(false);
    expect(isStageReleased(2, gate)).toBe(false);
  });

  it('unlocks all content only when dev mode and ?unlockAll=1 are both set', () => {
    const prodAttempt = resolveContentGate({ isDev: false, search: '?unlockAll=1' });
    expect(prodAttempt.unlockAll).toBe(false);
    expect(prodAttempt.allowLocalDraft).toBe(false);

    const devOverride = resolveContentGate({ isDev: true, search: '?unlockAll=1' });
    expect(devOverride.unlockAll).toBe(true);
    expect(devOverride.releasedHeroIds).toHaveLength(10);
    expect(devOverride.releasedStageNumbers).toHaveLength(8);
    expect(devOverride.allowQuickSkirmish).toBe(true);
    expect(devOverride.allowLocalDraft).toBe(true);
    expect(devOverride.allowSquadPresets).toBe(true);
  });

  it('filters gated heroes out of runtime squads without mutating the source array', () => {
    const gate = resolveContentGate({ isDev: false, search: '' });
    const savedSquad = ['kaelen', 'isolde', 'lyra', 'malakor'];
    const filtered = filterReleasedSquad(savedSquad, gate);

    expect(filtered).toEqual(['kaelen', 'lyra', 'sera', 'dante']);
    expect(savedSquad).toEqual(['kaelen', 'isolde', 'lyra', 'malakor']);
  });

  it('enforces Phase 0 terminology renames while keeping internal IDs intact', () => {
    expect(DOMAIN_META.phase.label).toBe('Flux');
    expect(DOMAIN_META.phase.shortLabel).toBe('FLX');

    expect(ENEMIES_BY_ID.enemy_rail_hound.name).toBe('Hijacked Rail-Hound');
    expect(ENEMIES_BY_ID.elite_choir_executioner.name).toBe('Choir Executioner');
    expect(ENEMIES_BY_ID.elite_choir_cantor.name).toBe('Choir High Cantor');
    expect(ENEMIES_BY_ID.boss_malakor_tribunal.name).toBe('Malakor Veyne, High Adjudicator');

    expect(STAT_TUNING_OPTIONS.spd.label).toBe('Speed Focus');
    expect(STAT_TUNING_OPTIONS.atk.label).toBe('Attack Focus');
    expect(STAT_TUNING_OPTIONS.eff_res.label).toBe('Resist Focus');

    const stage1 = STAGES.find((s) => s.stageNumber === 1)!;
    const stage8 = STAGES.find((s) => s.stageNumber === 8)!;
    expect(stage1.firstClearUnlockId).toBeUndefined();
    expect(stage1.firstClearShards).toBe(50);
    expect(stage8.name).toBe('Meridian Sanctum');
  });
});
