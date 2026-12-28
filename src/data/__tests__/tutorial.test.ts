import { describe, expect, it } from 'vitest';
import { createBattleState } from '../../engine/battleEngine';
import { getStageByNumber } from '../stages';
import {
  getTutorialHintsForStage,
  resolveActiveTutorialHint,
  TUTORIAL_HINTS,
} from '../tutorial';

describe('Tutorial T0 Staged Progression (Stage 1 -> Stage 2 -> Stage 3)', () => {
  it('Stage 1 hints cover Basic/Skill/SP, Vector Lock, Guard, Ultimate and never mention Rite or Crossphase', () => {
    const s1Hints = getTutorialHintsForStage(1);
    expect(s1Hints.length).toBe(4);

    for (const hint of s1Hints) {
      const combined = `${hint.titleId} ${hint.bodyId} ${hint.titleEn} ${hint.bodyEn}`.toLowerCase();
      expect(combined).not.toContain('rite');
      expect(combined).not.toContain('sigil');
      expect(combined).not.toContain('crossphase');
      expect(combined).not.toContain('fracture');
      expect(combined).not.toContain('collapse');
      expect(combined).not.toContain('paksa');
      expect(combined).not.toContain('beban');
    }
  });

  it('Stage 2 introduces Survive, Paksa/Beban+Guard, and Cangkang Celah; Stage 3 introduces Rite Sigil & Crossphase', () => {
    const s2Ids = getTutorialHintsForStage(2).map((h) => h.id);
    expect(s2Ids).toEqual([
      't0_s2_survive_objective',
      't0_s2_push_strain_guard',
      't0_s2_seam_shell_intro',
    ]);

    const s3Ids = getTutorialHintsForStage(3).map((h) => h.id);
    expect(s3Ids).toEqual([
      't0_s3_rite_sigil',
      't0_s3_crossphase_consume',
      't0_s3_break_seam_shell',
    ]);

    expect(TUTORIAL_HINTS.length).toBe(10);
  });

  it('selects contextual hints dynamically and stops once flags are marked seen', () => {
    const stage1 = getStageByNumber(1);
    const { state } = createBattleState({
      mode: 'vs_ai',
      stageNumber: 1,
      seed: 101,
      teamACharacterIds: ['kaelen'],
      teamBCharacterIds: stage1.waves[0].enemies ?? ['enemy_rail_hound', 'enemy_rail_hound'],
    });

    // Opening turn: Basic/Skill/SP
    const first = resolveActiveTutorialHint(1, state, {});
    expect(first?.id).toBe('t0_s1_basic_skill_sp');

    // Once enemy has Vector Lock -> Vector Lock intent hint takes priority
    const enemy = state.units.find((u) => u.team === 'teamB')!;
    enemy.statuses.push({
      kind: 'vector_lock',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: 'teamA_0',
    });
    const lockHint = resolveActiveTutorialHint(1, state, { t0_s1_basic_skill_sp: true });
    expect(lockHint?.id).toBe('t0_s1_vector_lock_intent');

    // When Kaelen hits 100% energy -> Ultimate Interrupt hint surfaces immediately
    const kaelen = state.units.find((u) => u.team === 'teamA')!;
    kaelen.energy = 100;
    const ultHint = resolveActiveTutorialHint(1, state, {
      t0_s1_basic_skill_sp: true,
      t0_s1_vector_lock_intent: true,
    });
    expect(ultHint?.id).toBe('t0_s1_ultimate_interrupt');

    // All Stage 1 hints dismissed -> returns null
    const none = resolveActiveTutorialHint(1, state, {
      t0_s1_basic_skill_sp: true,
      t0_s1_vector_lock_intent: true,
      t0_s1_guard: true,
      t0_s1_ultimate_interrupt: true,
    });
    expect(none).toBeNull();

    // Stage 4+ has no T0 hints
    expect(resolveActiveTutorialHint(4, state, {})).toBeNull();
  });
});
