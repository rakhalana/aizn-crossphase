import { describe, expect, it } from 'vitest';
import { chooseAiTurnCommand, chooseAiUltimateInterrupt } from '../ai';
import { createBattleState, dispatchCommand, generateStageWaveRosters } from '../battleEngine';
import { getValidTargetIds, hasStatus, previewAction } from '../resolver';
import { getBaseAV, getEffectiveSpd } from '../timeline';

describe('Pure Battle Engine', () => {
  it('orders turns by Action Value (higher SPD acts first) and handles AV Advance/Pushback', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 101,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'], // Sera has highest SPD (124)
      teamBCharacterIds: ['isolde', 'noel'],
    });

    const active = state.units.find((u) => u.unitId === state.activeUnitId)!;
    expect(active.characterId).toBe('sera');
    expect(active.currentAV).toBe(0);

    const target = state.units.find((u) => u.team === 'teamB' && u.characterId === 'isolde')!;
    const avBefore = target.currentAV;

    const { nextState } = dispatchCommand(state, {
      type: 'SKILL',
      actorId: active.unitId,
      targetId: target.unitId,
    });

    const targetAfter = nextState.units.find((u) => u.unitId === target.unitId)!;
    // Inertia Spike applies 20% Pushback (and possibly Slow), increasing target AV noticeably
    expect(targetAfter.currentAV).toBeGreaterThan(avBefore);
  });

  it('applies Mono-Axiom (Axiom Overclock) and Mono-Rite (Crimson Litany) team resonances', () => {
    const { state } = createBattleState({
      mode: 'local_draft',
      seed: 202,
      teamACharacterIds: ['kaelen', 'sera', 'renji', 'mira'], // 4 Axiom
      teamBCharacterIds: ['lyra', 'dante', 'isolde', 'malakor'], // 4 Rite
    });

    expect(state.teams.teamA.resonance).toBe('axiom_overclock');
    expect(state.teams.teamB.resonance).toBe('crimson_litany');

    // 4 Axiom starts with +15 Energy and +10 SPD
    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    expect(kaelen.energy).toBe(15);
    expect(kaelen.spd).toBe(122); // 112 base + 10

    // 4 Rite starts with 4 Team SP and +15% Effect Hit
    expect(state.teams.teamB.sp).toBe(4);
    const malakor = state.units.find((u) => u.characterId === 'malakor')!;
    expect(malakor.effectHit).toBeCloseTo(0.4, 5); // 0.25 + 0.15
  });

  it('allows Ultimate Interrupt without resetting caster AV and blocks Ultimate when Sealed', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 303,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['isolde', 'lyra'],
    });

    // Give Kaelen 100 Energy while Sera is the active unit
    const kaelen = state.units.find((u) => u.unitId.includes('kaelen'))!;
    kaelen.energy = 100;
    const kaelenAvBefore = kaelen.currentAV;
    expect(state.activeUnitId).not.toBe(kaelen.unitId);

    const target = state.units.find((u) => u.team === 'teamB')!;
    const { nextState, events } = dispatchCommand(state, {
      type: 'QUEUE_ULTIMATE',
      actorId: kaelen.unitId,
      targetId: target.unitId,
    });

    expect(events.some((e) => e.type === 'ULTIMATE_INTERRUPTED' && e.actorId === kaelen.unitId)).toBe(
      true,
    );

    const kaelenAfter = nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    // Current AV must NOT reset on Ultimate Interrupt
    expect(kaelenAfter.currentAV).toBeCloseTo(kaelenAvBefore, 5);
    // Active unit remains Sera (still her turn!)
    expect(nextState.activeUnitId).toBe(state.activeUnitId);
    // SP stayed unchanged (Ultimate costs 0 SP)
    expect(nextState.teams.teamA.sp).toBe(state.teams.teamA.sp);

    // Seal blocks Ultimate activation
    kaelenAfter.energy = 100;
    kaelenAfter.statuses.push({
      kind: 'seal',
      remainingTurns: 1,
      stacks: 1,
      sourceUnitId: target.unitId,
    });
    const blocked = previewAction(nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: kaelenAfter.unitId,
      targetId: target.unitId,
    });
    expect(blocked.valid).toBe(false);
  });

  it('triggers Phase Fracture (Axiom -> Rite Sigil) and Resonant Collapse (Rite -> Vector Lock)', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 404,
      teamACharacterIds: ['kaelen', 'isolde', 'lyra', 'dante'],
      teamBCharacterIds: ['noel'],
    });

    const kaelen = state.units.find((u) => u.unitId.includes('kaelen'))!;
    const isolde = state.units.find((u) => u.unitId.includes('isolde'))!;
    const enemy = state.units.find((u) => u.team === 'teamB')!;

    // Set up Kaelen's turn and place Rite Sigil on enemy
    state.activeUnitId = kaelen.unitId;
    kaelen.currentAV = 0;
    enemy.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: isolde.unitId,
    });

    const preview = previewAction(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    });
    expect(preview.targets[0].triggersReaction).toBe('crossphase_fracture');
    expect(preview.targets[0].willConsumeMark?.kind).toBe('rite_sigil');

    const res1 = dispatchCommand(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    });
    expect(
      res1.events.some(
        (e) => e.type === 'REACTION_TRIGGERED' && e.reaction === 'crossphase_fracture',
      ),
    ).toBe(true);
    const enemyAfter1 = res1.nextState.units.find((u) => u.unitId === enemy.unitId)!;
    // Rite Sigil consumed, Vector Lock applied by Kaelen's skill
    expect(hasStatus(enemyAfter1, 'rite_sigil')).toBe(false);
    expect(hasStatus(enemyAfter1, 'vector_lock')).toBe(true);

    // Now Isolde (Rite) strikes enemy carrying Vector Lock -> Resonant Collapse
    res1.nextState.activeUnitId = isolde.unitId;
    const isoldeInState = res1.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    isoldeInState.currentAV = 0;
    const energyBefore = isoldeInState.energy;

    const res2 = dispatchCommand(res1.nextState, {
      type: 'SKILL',
      actorId: isolde.unitId,
      targetId: enemy.unitId,
    });
    expect(
      res2.events.some(
        (e) => e.type === 'REACTION_TRIGGERED' && e.reaction === 'crossphase_collapse',
      ),
    ).toBe(true);
    const isoldeAfter2 = res2.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    // Skill (+30) + Resonant Collapse (+10) = +40 Energy
    expect(isoldeAfter2.energy).toBeGreaterThanOrEqual(energyBefore + 40);
  });

  it('enforces Stun turn skip and Anti-Stunlock CC Immunity on recovery and cleanse', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 505,
      teamACharacterIds: ['sera', 'dante', 'kaelen', 'lyra'],
      teamBCharacterIds: ['isolde'],
    });

    const sera = state.units.find((u) => u.unitId.includes('sera'))!;
    const isolde = state.units.find((u) => u.team === 'teamB')!;

    // Stun Isolde and make Isolde next up
    isolde.statuses.push({
      kind: 'stun',
      remainingTurns: 1,
      stacks: 1,
      sourceUnitId: sera.unitId,
    });
    isolde.currentAV = 1;
    for (const u of state.units) {
      if (u.unitId !== sera.unitId && u.unitId !== isolde.unitId) {
        u.currentAV = 999;
      }
    }

    // Sera Guards -> next turn reaches Isolde who skips due to Stun and gains CC Immunity
    const res = dispatchCommand(state, { type: 'GUARD', actorId: sera.unitId });
    expect(res.events.some((e) => e.type === 'TURN_SKIPPED_STUN' && e.unitId === isolde.unitId)).toBe(
      true,
    );

    const isoldeAfter = res.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(hasStatus(isoldeAfter, 'stun')).toBe(false);
    expect(hasStatus(isoldeAfter, 'cc_immunity')).toBe(true);

    // Attempting to Stun Isolde while CC Immune is guaranteed blocked (0% chance)
    const seraAfter = res.nextState.units.find((u) => u.unitId === sera.unitId)!;
    seraAfter.energy = 100;
    const stunPreview = previewAction(res.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: seraAfter.unitId,
      targetId: isoldeAfter.unitId,
    });
    expect(stunPreview.targets[0].ccChances[0].blockedByImmunity).toBe(true);
    expect(stunPreview.targets[0].ccChances[0].chance).toBe(0);
  });

  it('enforces Taunt targeting, Breaker Shield Shred, and Vespera True DoT detonation', () => {
    const { state } = createBattleState({
      mode: 'local_draft',
      seed: 606,
      teamACharacterIds: ['mira', 'vespera', 'kaelen', 'dante'],
      teamBCharacterIds: ['noel', 'isolde', 'lyra', 'sera'],
    });

    const noel = state.units.find((u) => u.unitId.includes('noel'))!;
    noel.statuses.push({ kind: 'taunt', remainingTurns: 2, stacks: 1, sourceUnitId: noel.unitId });
    noel.shield = 500;
    noel.shieldTurns = 2;

    const mira = state.units.find((u) => u.unitId.includes('mira'))!;
    // Single-target attacks must be forced onto Taunting Noel
    const validTargets = getValidTargetIds(state, mira.unitId, 'basic');
    expect(validTargets).toEqual([noel.unitId]);

    // Mira Ultimate shatters all Shields before dealing damage
    mira.energy = 100;
    const ultRes = dispatchCommand(state, {
      type: 'QUEUE_ULTIMATE',
      actorId: mira.unitId,
      targetId: noel.unitId,
    });
    const noelAfterUlt = ultRes.nextState.units.find((u) => u.unitId === noel.unitId)!;
    expect(noelAfterUlt.shield).toBe(0);
    expect(noelAfterUlt.hp).toBeLessThan(noelAfterUlt.maxHp);

    // Vespera Hex Burn detonation ignores Shield and deals True Damage
    const vespera = ultRes.nextState.units.find((u) => u.unitId.includes('vespera'))!;
    noelAfterUlt.shield = 400;
    noelAfterUlt.shieldTurns = 2;
    noelAfterUlt.statuses.push({
      kind: 'hex_burn',
      remainingTurns: 2,
      stacks: 2,
      sourceUnitId: vespera.unitId,
      sourceAtk: 275,
    });
    const hpBeforeDetonate = noelAfterUlt.hp;
    vespera.energy = 100;
    const detRes = dispatchCommand(ultRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: vespera.unitId,
      targetId: noelAfterUlt.unitId,
    });
    const noelAfterDet = detRes.nextState.units.find((u) => u.unitId === noelAfterUlt.unitId)!;
    // Detonation deals 275 * 0.45 * 2 * 2 = 495 True Damage bypassing Shield
    expect(noelAfterDet.hp).toBeLessThan(hpBeforeDetonate);
  });

  it('opens a fair Local 4v4 Interrupt Window when opposing player has a Ready Ultimate', () => {
    const { state } = createBattleState({
      mode: 'local_draft',
      seed: 707,
      teamACharacterIds: ['sera', 'kaelen', 'lyra', 'dante'],
      teamBCharacterIds: ['isolde', 'malakor', 'noel', 'vespera'],
    });

    const active = state.units.find((u) => u.unitId === state.activeUnitId)!;
    const opponent = state.units.find((u) => u.team !== active.team)!;
    opponent.energy = 100;

    const afterTurn = dispatchCommand(state, { type: 'GUARD', actorId: active.unitId });
    expect(afterTurn.nextState.phase).toBe('awaiting_interrupt_window');
    expect(afterTurn.nextState.interruptWindowTeam).toBe(opponent.team);

    const afterPass = dispatchCommand(afterTurn.nextState, {
      type: 'PASS_INTERRUPT',
      team: opponent.team,
    });
    expect(afterPass.nextState.phase).toBe('awaiting_action');
    expect(afterPass.nextState.activeUnitId).not.toBeNull();
  });

  it('applies Pre-Battle Temporary Upgrades and triggers Mid-Battle Surge between waves', () => {
    const generated = generateStageWaveRosters(5, 808);
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 808,
      stageNumber: 5,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: generated.waves[0],
      teamBWaveCharacterIds: generated.waves,
      teamBStatScale: 0.86,
      teamAAllocations: {
        kaelen: { characterId: 'kaelen', statTuning: 'spd', skillBranch: 'A', ultOverdrive: true },
      },
    });

    const kaelen = state.units.find((u) => u.unitId.includes('kaelen'))!;
    const danteInitial = state.units.find((u) => u.unitId.includes('dante'))!;
    expect(getEffectiveSpd(kaelen)).toBe(126); // 112 + 14 SPD tuning
    expect(getBaseAV(kaelen)).toBeCloseTo(10000 / 126, 3);
    // Sera opens Turn 1 via Slipstream Entry (+12% AV Advance -> ~71 AV); +14 SPD Kaelen (~79 AV) beats Dante (~88 AV)
    expect(kaelen.currentAV).toBeLessThan(danteInitial.currentAV);
    expect(kaelen.upgradeModifier.skillShieldShred).toBe(true);
    expect(kaelen.upgradeModifier.ultTeamSpGain).toBe(1);

    // Defeat all Wave 1 enemies by setting them to 1 HP and finishing them
    const enemies = state.units.filter((u) => u.team === 'teamB');
    enemies.forEach((e) => {
      e.hp = 1;
    });
    // Use Dante AoE Ult to wipe Wave 1 at once
    const dante = state.units.find((u) => u.unitId.includes('dante'))!;
    dante.energy = 100;
    const waveClear = dispatchCommand(state, {
      type: 'QUEUE_ULTIMATE',
      actorId: dante.unitId,
    });

    expect(waveClear.nextState.phase).toBe('awaiting_surge_pick');
    expect(waveClear.nextState.offeredSurges).toHaveLength(3);

    const pickRes = dispatchCommand(waveClear.nextState, {
      type: 'PICK_SURGE',
      team: 'teamA',
      surgeId: waveClear.nextState.offeredSurges[0],
    });
    expect(pickRes.nextState.waveIndex).toBe(1);
    expect(pickRes.nextState.phase).toBe('awaiting_action');
    expect(pickRes.nextState.units.filter((u) => u.team === 'teamB' && u.alive)).toHaveLength(3);
  });

  it('runs a full deterministic AI vs AI 4v4 battle to completion', () => {
    const runMatch = () => {
      let { state } = createBattleState({
        mode: 'vs_ai',
        seed: 909,
        teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
        teamBCharacterIds: ['isolde', 'malakor', 'noel', 'vespera'],
      });

      let steps = 0;
      while (state.phase !== 'finished' && steps < 300) {
        steps += 1;
        if (state.phase === 'awaiting_surge_pick') {
          state = dispatchCommand(state, {
            type: 'PICK_SURGE',
            team: 'teamA',
            surgeId: state.offeredSurges[0],
          }).nextState;
          continue;
        }
        const activeUnit = state.units.find((u) => u.unitId === state.activeUnitId);
        if (activeUnit) {
          const ultCmd = chooseAiUltimateInterrupt(state, activeUnit.team);
          if (ultCmd) {
            state = dispatchCommand(state, ultCmd).nextState;
            continue;
          }
          const cmd = chooseAiTurnCommand(state);
          state = dispatchCommand(state, cmd).nextState;
        }
      }
      return { state, steps };
    };

    const run1 = runMatch();
    const run2 = runMatch();

    expect(run1.state.phase).toBe('finished');
    expect(run1.state.winner).not.toBeNull();
    expect(run1.steps).toBeLessThan(300);
    // Strict determinism check across identical seeds
    expect(run1.state).toEqual(run2.state);
  });
});
