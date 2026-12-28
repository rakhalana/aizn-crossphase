import { describe, expect, it } from 'vitest';
import { getStageByNumber } from '../../data/stages';
import { chooseAiTurnCommand } from '../ai';
import { createBattleState, dispatchCommand } from '../battleEngine';
import {
  getEffectiveEffectRes,
  getIncomingHealMultiplier,
  getIncomingShieldMultiplier,
  hasStatus,
  isUnitReadyForUltimate,
  previewAction,
} from '../resolver';

describe('Code-Gap Combat Mechanics (Marks, AI Intent, Paksa/Beban, Cangkang Celah, Stagger, Survive)', () => {
  it('GAP-07: Rite Sigil applies -25% incoming Heal & Shield and no longer penalizes Effect RES', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 101,
      teamACharacterIds: ['kaelen', 'lyra', 'dante', 'sera'],
      teamBCharacterIds: ['enemy_rail_hound'],
    });

    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    const lyra = state.units.find((u) => u.characterId === 'lyra')!;
    const baseRes = getEffectiveEffectRes(kaelen);
    expect(getIncomingHealMultiplier(kaelen)).toBe(1);
    expect(getIncomingShieldMultiplier(kaelen)).toBe(1);

    kaelen.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: 'enemy_0',
    });

    expect(getEffectiveEffectRes(kaelen)).toBeCloseTo(baseRes, 5);
    expect(getIncomingHealMultiplier(kaelen)).toBeCloseTo(0.75, 5);
    expect(getIncomingShieldMultiplier(kaelen)).toBeCloseTo(0.75, 5);

    // Lyra applies team shield; Kaelen (with rite_sigil) receives 25% less shield than Sera (clean)
    const sera = state.units.find((u) => u.characterId === 'sera')!;
    state.activeUnitId = lyra.unitId;
    lyra.currentAV = 0;
    const res = dispatchCommand(state, { type: 'SKILL', actorId: lyra.unitId });
    const kaelenAfter = res.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    const seraAfter = res.nextState.units.find((u) => u.unitId === sera.unitId)!;
    expect(kaelenAfter.shield).toBeGreaterThan(0);
    expect(seraAfter.shield).toBeGreaterThan(kaelenAfter.shield);
    expect(kaelenAfter.shield).toBe(Math.round(seraAfter.shield * 0.75));
  });

  it('GAP-08: Enemy AI pre-computes plannedIntent at battle start and executes it truthfully', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 202,
      teamACharacterIds: ['kaelen', 'sera'],
      teamBCharacterIds: ['enemy_rail_hound', 'enemy_choir_stigmatist'],
    });

    const enemy = state.units.find((u) => u.team === 'teamB')!;
    expect(enemy.plannedIntent).toBeDefined();
    expect(enemy.plannedIntent?.skillName.length).toBeGreaterThan(0);

    // Force enemy turn and check AI honors plannedIntent
    state.activeUnitId = enemy.unitId;
    enemy.currentAV = 0;
    const chosen = chooseAiTurnCommand(state);
    const expectedType =
      enemy.plannedIntent!.actionKind === 'basic'
        ? 'BASIC'
        : enemy.plannedIntent!.actionKind === 'skill'
          ? 'SKILL'
          : 'GUARD';
    expect(chosen.type).toBe(expectedType);
    if (enemy.plannedIntent!.targetId && 'targetId' in chosen) {
      expect(chosen.targetId).toBe(enemy.plannedIntent!.targetId);
    }
  });

  it('GAP-10 (Axiom): Paksa 4-turn flow (SP>=1 boost, Beban=1 Hantaman Balik +40% AV, Guard clears Beban, 0 SP free cast, non-lethal)', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 303,
      teamACharacterIds: ['kaelen'],
      teamBCharacterIds: ['boss_malakor_tribunal'],
    });

    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    const boss = state.units.find((u) => u.team === 'teamB')!;
    state.activeUnitId = kaelen.unitId;
    kaelen.currentAV = 0;
    boss.currentAV = 999;

    // Preview normal vs Push damage (Push with SP >= 1 gives +25% output)
    const normalPrev = previewAction(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: boss.unitId,
    });
    const pushPrev = previewAction(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: boss.unitId,
      push: true,
    });
    expect(pushPrev.valid).toBe(true);
    expect(pushPrev.push).toBe(true);
    expect(pushPrev.willTriggerBacklash).toBe(false);
    expect(pushPrev.targets[0].estimatedDamage).toBeGreaterThan(
      normalPrev.targets[0].estimatedDamage,
    );

    // Turn 1: Paksa at Beban 0 -> -10% MaxHP, -1 SP, Beban becomes 1
    const hp0 = kaelen.hp;
    const expectedCost = Math.max(1, Math.round(kaelen.maxHp * 0.1));
    const t1 = dispatchCommand(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: boss.unitId,
      push: true,
    });
    const k1 = t1.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    expect(k1.hp).toBe(hp0 - expectedCost);
    expect(k1.strain).toBe(1);
    expect(
      t1.events.some((e) => e.type === 'PUSH_ACTIVATED' && e.boosted && e.backlash === null),
    ).toBe(true);

    // Turn 2: Paksa again at Beban 1 -> Axiom Hantaman Balik (+40% AV pushback)
    t1.nextState.activeUnitId = k1.unitId;
    k1.currentAV = 0;
    const boss1 = t1.nextState.units.find((u) => u.team === 'teamB')!;
    boss1.currentAV = 999;
    const t2 = dispatchCommand(t1.nextState, {
      type: 'SKILL',
      actorId: k1.unitId,
      targetId: boss1.unitId,
      push: true,
    });
    const k2 = t2.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    const bossAfterT2 = t2.nextState.units.find((u) => u.team === 'teamB')!;
    expect(k2.strain).toBe(1);
    expect(
      t2.events.some((e) => e.type === 'PUSH_ACTIVATED' && e.backlash === 'axiom_delay'),
    ).toBe(true);
    // Timeline advanced by Kaelen's reset AV (BaseAV * 1.1 strain + 40% backlash >= 125 AV)
    const avElapsed = 999 - bossAfterT2.currentAV;
    expect(avElapsed).toBeGreaterThan(125);

    // Turn 3: Guard clears Beban -> 0
    t2.nextState.activeUnitId = k2.unitId;
    k2.currentAV = 0;
    const boss2 = t2.nextState.units.find((u) => u.team === 'teamB')!;
    boss2.currentAV = 999;
    const t3 = dispatchCommand(t2.nextState, {
      type: 'GUARD',
      actorId: k2.unitId,
    });
    const k3 = t3.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    expect(k3.strain).toBe(0);
    expect(t3.events.some((e) => e.type === 'STRAIN_CLEARED')).toBe(true);

    // Turn 4: Paksa at 0 SP and low HP (non-lethal: stays at 1 HP, 0 SP spent, no +25% boost)
    t3.nextState.activeUnitId = k3.unitId;
    t3.nextState.teams.teamA.sp = 0;
    k3.currentAV = 0;
    k3.hp = 10;
    const boss3 = t3.nextState.units.find((u) => u.team === 'teamB')!;
    boss3.currentAV = 999;
    const t4 = dispatchCommand(t3.nextState, {
      type: 'SKILL',
      actorId: k3.unitId,
      targetId: boss3.unitId,
      push: true,
    });
    const k4 = t4.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    expect(k4.alive).toBe(true);
    expect(k4.hp).toBe(1);
    expect(k4.strain).toBe(1);
    expect(t4.nextState.teams.teamA.sp).toBe(0);
    expect(
      t4.events.some((e) => e.type === 'PUSH_ACTIVATED' && !e.boosted && e.backlash === null),
    ).toBe(true);
  });

  it('GAP-10 (Rite): Hantaman Balik locks Skill, Paksa, AND Ultimate on next turn, and Cleanse never removes Beban', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 404,
      teamACharacterIds: ['isolde', 'dante'],
      teamBCharacterIds: ['boss_malakor_tribunal'],
    });

    const isolde = state.units.find((u) => u.characterId === 'isolde')!;
    const dante = state.units.find((u) => u.characterId === 'dante')!;
    const boss = state.units.find((u) => u.team === 'teamB')!;
    boss.currentAV = 999;

    // Put Isolde at strain = 1 -> heal received is reduced -20%
    isolde.strain = 1;
    expect(getIncomingHealMultiplier(isolde)).toBeCloseTo(0.8, 5);

    // Dante Cleanse (Skill) must NOT clear Isolde's Beban
    state.activeUnitId = dante.unitId;
    dante.currentAV = 0;
    const afterCleanse = dispatchCommand(state, {
      type: 'SKILL',
      actorId: dante.unitId,
      targetId: isolde.unitId,
    });
    const isoAfterCleanse = afterCleanse.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(isoAfterCleanse.strain).toBe(1);

    // Isolde Paksa at Beban = 1 -> triggers Rite backlash_lock
    afterCleanse.nextState.activeUnitId = isoAfterCleanse.unitId;
    isoAfterCleanse.currentAV = 0;
    isoAfterCleanse.energy = 100;
    const boss1 = afterCleanse.nextState.units.find((u) => u.team === 'teamB')!;
    boss1.currentAV = 999;

    const backlashRes = dispatchCommand(afterCleanse.nextState, {
      type: 'SKILL',
      actorId: isoAfterCleanse.unitId,
      targetId: boss1.unitId,
      push: true,
    });
    const isoLocked = backlashRes.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(hasStatus(isoLocked, 'backlash_lock')).toBe(true);
    expect(isoLocked.strain).toBe(1);

    // Next turn for Isolde: Skill, Paksa, AND Ultimate must all be locked!
    backlashRes.nextState.activeUnitId = isoLocked.unitId;
    isoLocked.currentAV = 0;
    isoLocked.energy = 100;
    expect(isUnitReadyForUltimate(isoLocked)).toBe(false);

    const skillBlocked = previewAction(backlashRes.nextState, {
      type: 'SKILL',
      actorId: isoLocked.unitId,
      targetId: boss1.unitId,
    });
    const pushBlocked = previewAction(backlashRes.nextState, {
      type: 'SKILL',
      actorId: isoLocked.unitId,
      targetId: boss1.unitId,
      push: true,
    });
    const ultBlocked = previewAction(backlashRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: isoLocked.unitId,
      targetId: boss1.unitId,
    });
    expect(skillBlocked.valid).toBe(false);
    expect(pushBlocked.valid).toBe(false);
    expect(ultBlocked.valid).toBe(false);

    // Guard is legal and clears Beban
    const guardRes = dispatchCommand(backlashRes.nextState, {
      type: 'GUARD',
      actorId: isoLocked.unitId,
    });
    const isoRecovered = guardRes.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(isoRecovered.strain).toBe(0);
    expect(hasStatus(isoRecovered, 'backlash_lock')).toBe(false);
  });

  it('GAP-12: Cangkang Celah reduces non-Crossphase damage to 0.25x and shatters permanently on 1 Crossphase', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 505,
      teamACharacterIds: ['kaelen', 'lyra'],
      teamBCharacterIds: ['enemy_effigy_husk', 'enemy_effigy_husk'],
      enemyInitialSeamShellSlots: { 0: [0] },
    });

    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    const shelled = state.units.find((u) => u.team === 'teamB' && u.slotIndex === 0)!;
    const normal = state.units.find((u) => u.team === 'teamB' && u.slotIndex === 1)!;
    expect(hasStatus(shelled, 'seam_shell')).toBe(true);
    expect(hasStatus(normal, 'seam_shell')).toBe(false);

    state.activeUnitId = kaelen.unitId;
    kaelen.currentAV = 0;

    // Non-Crossphase damage against Cangkang Celah is ~25% of unshelled target
    const prevShelled = previewAction(state, {
      type: 'BASIC',
      actorId: kaelen.unitId,
      targetId: shelled.unitId,
    });
    const prevNormal = previewAction(state, {
      type: 'BASIC',
      actorId: kaelen.unitId,
      targetId: normal.unitId,
    });
    expect(prevShelled.targets[0].estimatedDamage).toBeLessThan(
      Math.ceil(prevNormal.targets[0].estimatedDamage * 0.3),
    );

    // Apply Rite Sigil, then Kaelen triggers Crossphase: Fracture -> shatters Cangkang Celah permanently
    shelled.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: 'teamA_1_lyra',
    });
    const breakPreview = previewAction(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: shelled.unitId,
    });
    expect(breakPreview.targets[0].willBreakSeamShell).toBe(true);

    const breakRes = dispatchCommand(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: shelled.unitId,
    });
    expect(
      breakRes.events.some((e) => e.type === 'SEAM_SHELL_BROKEN' && e.targetId === shelled.unitId),
    ).toBe(true);
    const shelledAfter = breakRes.nextState.units.find((u) => u.unitId === shelled.unitId)!;
    expect(hasStatus(shelledAfter, 'seam_shell')).toBe(false);
    expect(breakRes.nextState.seamShellsBroken).toBe(1);
  });

  it('GAP-16: Universal Stagger Gauge (60/120/240) breaks on Domain advantage + Crossphase and inflicts Staggered', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 606,
      teamACharacterIds: ['kaelen', 'isolde'],
      teamBCharacterIds: ['enemy_effigy_husk', 'elite_effigy_weaver', 'boss_malakor_tribunal'],
    });

    const regular = state.units.find((u) => u.characterId === 'enemy_effigy_husk')!;
    const elite = state.units.find((u) => u.characterId === 'elite_effigy_weaver')!;
    const boss = state.units.find((u) => u.characterId === 'boss_malakor_tribunal')!;
    expect(regular.staggerMax).toBe(60);
    expect(elite.staggerMax).toBe(120);
    expect(boss.staggerMax).toBe(240);

    // Kaelen (Kinetic) has Domain advantage vs Effigy Husk (Flux) -> Skill deals 20 Stagger + Crossphase +30 = 50!
    // Drop regular stagger to 40 so one Skill + Crossphase breaks it cleanly!
    regular.stagger = 40;
    regular.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: 'teamA_1_isolde',
    });

    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    state.activeUnitId = kaelen.unitId;
    kaelen.currentAV = 0;

    const preview = previewAction(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: regular.unitId,
    });
    expect(preview.targets[0].estimatedStaggerDamage).toBeGreaterThanOrEqual(40);
    expect(preview.targets[0].willTriggerStagger).toBe(true);

    const res = dispatchCommand(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: regular.unitId,
    });
    expect(res.events.some((e) => e.type === 'STAGGERED' && e.targetId === regular.unitId)).toBe(
      true,
    );
    const regAfter = res.nextState.units.find((u) => u.unitId === regular.unitId)!;
    if (regAfter.alive) {
      expect(hasStatus(regAfter, 'staggered')).toBe(true);
    }
  });

  it('GAP-13: Stage 2 spawns turn-3 Husk reinforcement with Cangkang Celah and wins after 5 player turns', () => {
    const stage2 = getStageByNumber(2);
    expect(stage2.surviveTurns).toBe(5);
    expect(stage2.turnReinforcements?.length).toBe(1);

    let { state } = createBattleState({
      mode: 'vs_ai',
      seed: 707,
      stageNumber: 2,
      teamACharacterIds: stage2.fixedSquadIds!,
      teamBCharacterIds: stage2.waves[0].enemies!,
      teamBStatScale: stage2.waves[0].statScale,
      surviveTurns: stage2.surviveTurns,
      turnReinforcements: stage2.turnReinforcements,
    });

    let reinforcementSpawned = false;
    let safety = 0;
    while (state.phase !== 'finished' && safety < 40) {
      safety += 1;
      const active = state.units.find((u) => u.unitId === state.activeUnitId)!;
      const cmd =
        active.team === 'teamA'
          ? { type: 'GUARD' as const, actorId: active.unitId }
          : chooseAiTurnCommand(state);
      const res = dispatchCommand(state, cmd);
      if (res.events.some((e) => e.type === 'REINFORCEMENT_SPAWNED')) {
        reinforcementSpawned = true;
      }
      state = res.nextState;
    }

    expect(reinforcementSpawned).toBe(true);
    const husk = state.units.find(
      (u) => u.team === 'teamB' && u.characterId === 'enemy_effigy_husk',
    );
    expect(husk).toBeDefined();
    expect(hasStatus(husk!, 'seam_shell')).toBe(true);
    expect(state.phase).toBe('finished');
    expect(state.winner).toBe('teamA');
    expect(state.playerTurnsElapsed).toBe(5);
  });
});
