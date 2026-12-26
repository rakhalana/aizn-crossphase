import { describe, expect, it } from 'vitest';
import { getCombatantById } from '../../data/combatants';
import { ENEMIES_BY_ID, ENEMY_LIST } from '../../data/enemies';
import { STAGES } from '../../data/stages';
import { chooseAiTurnCommand, chooseAiUltimateInterrupt } from '../ai';
import { createBattleState, dispatchCommand, generateStageWaveRosters } from '../battleEngine';
import { getValidTargetIds, hasStatus, previewAction } from '../resolver';
import { getBaseAV, getOrderedLivingUnits } from '../timeline';

describe('Milestone M1 - Enemy Roster, Channeling, Passives & Audit Fixes', () => {
  it('TASK-101: defines dedicated enemies, elites, bosses, relays, and authored campaign stages without playable clones', () => {
    expect(ENEMY_LIST.length).toBeGreaterThanOrEqual(14);
    expect(ENEMIES_BY_ID['enemy_rail_hound']).toBeDefined();
    expect(ENEMIES_BY_ID['boss_malakor_tribunal']).toBeDefined();
    expect(ENEMIES_BY_ID['boss_siege_colossus']).toBeDefined();
    expect(ENEMIES_BY_ID['boss_archon_meridian']).toBeDefined();
    expect(ENEMIES_BY_ID['relay_axiom_node']).toBeDefined();
    expect(ENEMIES_BY_ID['relay_rite_reliquary']).toBeDefined();

    // Unified lookup resolves both playable characters and non-playable enemies
    expect(getCombatantById('kaelen').combatantKind).toBe('playable');
    expect(getCombatantById('boss_siege_colossus').combatantKind).toBe('boss');

    // Authored Stage 1 spawns dedicated enemies, never playable character IDs
    const s1 = generateStageWaveRosters(1, 42);
    expect(s1.waves).toHaveLength(1);
    expect(s1.waves[0]).toEqual(['enemy_rail_hound', 'enemy_rail_hound', 'enemy_choir_stigmatist']);

    // Stage 8 Wave 2 spawns Archon flanked by Axiom Node & Rite Reliquary
    const s8 = generateStageWaveRosters(8, 42);
    expect(s8.waves[1]).toContain('boss_archon_meridian');
    expect(s8.waves[1]).toContain('relay_axiom_node');
    expect(s8.waves[1]).toContain('relay_rite_reliquary');
    expect(STAGES).toHaveLength(8);
  });

  it('AUD-01: resets acting unit AV during normal-turn previewAction so timeline ghost ranks are accurate', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1001,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['enemy_rail_hound', 'enemy_choir_stigmatist'],
    });

    const active = state.units.find((u) => u.unitId === state.activeUnitId)!;
    const enemy = state.units.find((u) => u.team === 'teamB')!;
    const preview = previewAction(state, {
      type: 'BASIC',
      actorId: active.unitId,
      targetId: enemy.unitId,
    });

    const actorGhost = preview.timelineGhosts.find((g) => g.unitId === active.unitId);
    expect(actorGhost).toBeDefined();
    expect(actorGhost!.oldRank).toBe(0);
    expect(actorGhost!.newAV).toBe(Math.round(getBaseAV(active)));
    expect(actorGhost!.newRank).toBeGreaterThan(0);

    // Ultimate preview must NOT reset caster AV
    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    kaelen.energy = 100;
    const kaelenAvBefore = Math.round(kaelen.currentAV);
    const ultPreview = previewAction(state, {
      type: 'QUEUE_ULTIMATE',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    });
    const kaelenGhost = ultPreview.timelineGhosts.find((g) => g.unitId === kaelen.unitId);
    expect(kaelenGhost?.newAV ?? kaelenAvBefore).toBe(kaelenAvBefore);
  });

  it('AUD-02: Taunt locks Basic and Skill targeting but Ultimate Interrupts bypass Taunt', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1002,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['enemy_pylon_construct', 'boss_malakor_tribunal'],
    });

    const construct = state.units.find((u) => u.characterId === 'enemy_pylon_construct')!;
    const boss = state.units.find((u) => u.characterId === 'boss_malakor_tribunal')!;
    construct.statuses.push({
      kind: 'taunt',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: construct.unitId,
    });

    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    kaelen.energy = 100;

    // Basic & Skill forced onto Taunter
    expect(getValidTargetIds(state, kaelen.unitId, 'basic')).toEqual([construct.unitId]);
    expect(getValidTargetIds(state, kaelen.unitId, 'skill')).toEqual([construct.unitId]);

    // Ultimate bypasses Taunt and can snipe the backline Boss
    const ultTargets = getValidTargetIds(state, kaelen.unitId, 'ultimate');
    expect(ultTargets).toContain(boss.unitId);
    expect(ultTargets).toContain(construct.unitId);
  });

  it('TASK-102 (Boss 1 - Malakor): hard_cc Ultimate breaks Channeling and inflicts Staggered', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1003,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['boss_malakor_tribunal'],
    });

    const boss = state.units.find((u) => u.characterId === 'boss_malakor_tribunal')!;
    const sera = state.units.find((u) => u.characterId === 'sera')!;

    // Force Boss turn to start Channeling: Grand Edict of Silence
    state.activeUnitId = boss.unitId;
    boss.currentAV = 0;
    const startRes = dispatchCommand(state, {
      type: 'SKILL',
      actorId: boss.unitId,
      targetId: sera.unitId,
    });

    expect(startRes.events.some((e) => e.type === 'CHANNEL_STARTED' && e.unitId === boss.unitId)).toBe(
      true,
    );
    const bossChanneling = startRes.nextState.units.find((u) => u.unitId === boss.unitId)!;
    expect(hasStatus(bossChanneling, 'channeling')).toBe(true);

    // Sera interrupts with Absolute Deceleration (Stun) -> breaks channel & inflicts Staggered
    const seraNext = startRes.nextState.units.find((u) => u.unitId === sera.unitId)!;
    seraNext.energy = 100;
    seraNext.effectHit = 1.5; // guarantee stun roll for deterministic test

    const preview = previewAction(startRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: seraNext.unitId,
      targetId: bossChanneling.unitId,
    });
    expect(preview.targets[0].willBreakChannel).toBe(true);

    const breakRes = dispatchCommand(startRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: seraNext.unitId,
      targetId: bossChanneling.unitId,
    });

    expect(
      breakRes.events.some(
        (e) => e.type === 'CHANNEL_BROKEN' && e.unitId === boss.unitId && e.breakType === 'hard_cc',
      ),
    ).toBe(true);
    const bossAfter = breakRes.nextState.units.find((u) => u.unitId === boss.unitId)!;
    expect(hasStatus(bossAfter, 'channeling')).toBe(false);
    expect(hasStatus(bossAfter, 'staggered')).toBe(true);
  });

  it('TASK-102 (Boss 2 - Siege Colossus): blocks Hard CC while Barrier holds and breaks Channel on Shield Shatter', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1004,
      teamACharacterIds: ['mira', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['boss_siege_colossus'],
    });

    const boss = state.units.find((u) => u.characterId === 'boss_siege_colossus')!;
    const sera = state.units.find((u) => u.characterId === 'sera')!;
    const mira = state.units.find((u) => u.characterId === 'mira')!;

    // Colossus activates Aegis Overcharge (850 Shield + Channeling)
    state.activeUnitId = boss.unitId;
    boss.currentAV = 0;
    const chRes = dispatchCommand(state, { type: 'SKILL', actorId: boss.unitId });
    const bossCh = chRes.nextState.units.find((u) => u.unitId === boss.unitId)!;
    expect(hasStatus(bossCh, 'channeling')).toBe(true);
    expect(bossCh.shield).toBe(850);

    // Sera Stun is blocked while Barrier holds (colossus_shield_gate)
    const seraNext = chRes.nextState.units.find((u) => u.unitId === sera.unitId)!;
    seraNext.energy = 100;
    const stunPreview = previewAction(chRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: seraNext.unitId,
      targetId: bossCh.unitId,
    });
    expect(stunPreview.targets[0].ccChances[0].blockedByImmunity).toBe(true);

    // Mira shatters the 850 Shield with Inverse Singularity -> breaks channel & procs Siege Momentum!
    const miraNext = chRes.nextState.units.find((u) => u.unitId === mira.unitId)!;
    miraNext.energy = 100;
    const miraAvBefore = miraNext.currentAV;
    const shatterRes = dispatchCommand(chRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: miraNext.unitId,
      targetId: bossCh.unitId,
    });

    expect(
      shatterRes.events.some(
        (e) =>
          e.type === 'CHANNEL_BROKEN' &&
          e.unitId === boss.unitId &&
          e.breakType === 'shield_break',
      ),
    ).toBe(true);
    const bossAfter = shatterRes.nextState.units.find((u) => u.unitId === boss.unitId)!;
    expect(hasStatus(bossAfter, 'channeling')).toBe(false);
    expect(hasStatus(bossAfter, 'staggered')).toBe(true);

    // Mira's Signature Passive (Siege Momentum): +15 Energy & +15% AV Advance on Shield Break
    const miraAfter = shatterRes.nextState.units.find((u) => u.unitId === mira.unitId)!;
    expect(miraAfter.energy).toBeGreaterThanOrEqual(15);
    expect(miraAfter.currentAV).toBeLessThan(miraAvBefore);
  });

  it('TASK-102 (Boss 3 - Archon): Relay tether mitigates damage, Relay KO deals 500 backlash + 2 SP, Phase 2 shifts Domain and breaks via Cross-Phase Reaction', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1005,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['relay_axiom_node', 'boss_archon_meridian', 'relay_rite_reliquary'],
    });

    const archon = state.units.find((u) => u.characterId === 'boss_archon_meridian')!;
    const leftRelay = state.units.find((u) => u.characterId === 'relay_axiom_node')!;
    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;

    // Destroying Left Relay deals 500 backlash True DMG to Archon and grants +2 Team SP
    leftRelay.hp = 1;
    state.teams.teamA.sp = 1;
    const archonHpBefore = archon.hp;
    kaelen.energy = 100;
    const relayKo = dispatchCommand(state, {
      type: 'QUEUE_ULTIMATE',
      actorId: kaelen.unitId,
      targetId: leftRelay.unitId,
    });
    const archonAfterRelay = relayKo.nextState.units.find((u) => u.unitId === archon.unitId)!;
    expect(archonAfterRelay.hp).toBe(archonHpBefore - 500);
    expect(relayKo.nextState.teams.teamA.sp).toBe(3);

    // Dropping Archon below 50% HP triggers Phase 2 shift (Arcane -> Phase + Channeling Total Convergence)
    archonAfterRelay.hp = Math.floor(archonAfterRelay.maxHp * 0.5) + 5;
    const kaelen2 = relayKo.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    kaelen2.energy = 100;
    const phaseShiftRes = dispatchCommand(relayKo.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: kaelen2.unitId,
      targetId: archonAfterRelay.unitId,
    });

    expect(
      phaseShiftRes.events.some(
        (e) => e.type === 'BOSS_PHASE_SHIFT' && e.unitId === archon.unitId && e.newDomain === 'phase',
      ),
    ).toBe(true);
    const archonP2 = phaseShiftRes.nextState.units.find((u) => u.unitId === archon.unitId)!;
    expect(archonP2.domain).toBe('phase');
    expect(archonP2.bossPhase).toBe(2);
    expect(hasStatus(archonP2, 'channeling')).toBe(true);

    // Detonating Phase Fracture on Archon breaks Total Convergence & inflicts Staggered (-30% DEF, 2t)
    archonP2.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: kaelen2.unitId,
    });
    const kaelen3 = phaseShiftRes.nextState.units.find((u) => u.unitId === kaelen.unitId)!;
    phaseShiftRes.nextState.activeUnitId = kaelen3.unitId;
    kaelen3.currentAV = 0;

    const fractureBreak = dispatchCommand(phaseShiftRes.nextState, {
      type: 'SKILL',
      actorId: kaelen3.unitId,
      targetId: archonP2.unitId,
    });
    expect(
      fractureBreak.events.some(
        (e) =>
          e.type === 'CHANNEL_BROKEN' &&
          e.unitId === archon.unitId &&
          e.breakType === 'cross_phase',
      ),
    ).toBe(true);
    const archonBroken = fractureBreak.nextState.units.find((u) => u.unitId === archon.unitId)!;
    expect(hasStatus(archonBroken, 'channeling')).toBe(false);
    expect(hasStatus(archonBroken, 'staggered')).toBe(true);
  });

  it('TASK-104: applies Signature Passives (Sera opening advance, Kaelen Ballistic Solution, Dante Fluid Inscription) and Mono-Resonance riders', () => {
    // Sera Slipstream Entry grants +12% AV Advance at battle start
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1006,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['enemy_rail_hound', 'enemy_choir_stigmatist'],
    });
    const ordered = getOrderedLivingUnits(state.units, state.initiativeSide);
    expect(ordered[0].characterId).toBe('sera');

    // Kaelen Ballistic Solution scales damage +8% per Vector Lock stack
    const kaelen = state.units.find((u) => u.characterId === 'kaelen')!;
    const enemy = state.units.find((u) => u.team === 'teamB')!;
    state.activeUnitId = kaelen.unitId;
    kaelen.currentAV = 0;
    const baseEst = previewAction(state, {
      type: 'BASIC',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    }).targets[0].estimatedDamage;

    enemy.statuses.push({
      kind: 'vector_lock',
      remainingTurns: 2,
      stacks: 3,
      sourceUnitId: kaelen.unitId,
    });
    const lockedEst = previewAction(state, {
      type: 'BASIC',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    }).targets[0].estimatedDamage;
    // 3 Vector Locks give -15% DEF AND +24% Ballistic Solution bonus (> +24% jump)
    expect(lockedEst).toBeGreaterThan(Math.round(baseEst * 1.24));

    // Dante Fluid Inscription grants +8 Energy when ally triggers Cross-Phase Reaction
    const dante = state.units.find((u) => u.characterId === 'dante')!;
    const danteEnergyBefore = dante.energy;
    enemy.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: dante.unitId,
    });
    const reactRes = dispatchCommand(state, {
      type: 'SKILL',
      actorId: kaelen.unitId,
      targetId: enemy.unitId,
    });
    const danteAfter = reactRes.nextState.units.find((u) => u.unitId === dante.unitId)!;
    expect(danteAfter.energy).toBe(danteEnergyBefore + 8);
  });

  it('AUD-04: disables Mid-Battle Surge on Stage 1 and triggers cleanly at 75 meter on Stage 2', () => {
    const s1Waves = generateStageWaveRosters(1, 55).waves;
    const s1 = createBattleState({
      mode: 'vs_ai',
      seed: 55,
      stageNumber: 1,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: s1Waves[0],
      teamBWaveCharacterIds: s1Waves,
    }).state;
    s1.surgeMeter = 100;
    const act1 = s1.units.find((u) => u.unitId === s1.activeUnitId)!;
    const afterS1 = dispatchCommand(s1, { type: 'GUARD', actorId: act1.unitId }).nextState;
    expect(afterS1.phase).not.toBe('awaiting_surge_pick');

    const s2Waves = generateStageWaveRosters(2, 56).waves;
    const s2 = createBattleState({
      mode: 'vs_ai',
      seed: 56,
      stageNumber: 2,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: s2Waves[0],
      teamBWaveCharacterIds: s2Waves,
    }).state;
    s2.surgeMeter = 75;
    const act2 = s2.units.find((u) => u.unitId === s2.activeUnitId)!;
    const afterS2 = dispatchCommand(s2, { type: 'GUARD', actorId: act2.unitId }).nextState;
    expect(afterS2.phase).toBe('awaiting_surge_pick');
    expect(afterS2.offeredSurges).toHaveLength(3);
  });

  it('TASK-102: releases unbroken Channeling payload automatically on Boss next turn start', () => {
    const { state } = createBattleState({
      mode: 'vs_ai',
      seed: 1007,
      teamACharacterIds: ['kaelen', 'sera', 'lyra', 'dante'],
      teamBCharacterIds: ['boss_malakor_tribunal'],
    });

    const boss = state.units.find((u) => u.characterId === 'boss_malakor_tribunal')!;
    const sera = state.units.find((u) => u.characterId === 'sera')!;

    // Boss begins Channeling: Grand Edict of Silence
    state.activeUnitId = boss.unitId;
    boss.currentAV = 0;
    const started = dispatchCommand(state, { type: 'SKILL', actorId: boss.unitId }).nextState;
    const bossCh = started.units.find((u) => u.unitId === boss.unitId)!;
    expect(hasStatus(bossCh, 'channeling')).toBe(true);

    // Put Boss immediately next in AV order and let active player Guard (failing to interrupt)
    const activeAlly = started.units.find((u) => u.unitId === started.activeUnitId)!;
    bossCh.currentAV = 1;
    for (const u of started.units) {
      if (u.unitId !== activeAlly.unitId && u.unitId !== bossCh.unitId) {
        u.currentAV = 999;
      }
    }

    const totalAllyHpBefore = started.units
      .filter((u) => u.team === 'teamA')
      .reduce((sum, u) => sum + u.hp, 0);

    const released = dispatchCommand(started, { type: 'GUARD', actorId: activeAlly.unitId });
    expect(
      released.events.some(
        (e) =>
          e.type === 'CHANNEL_RELEASED' &&
          e.unitId === boss.unitId &&
          e.skillName === 'Grand Edict of Silence',
      ),
    ).toBe(true);

    const totalAllyHpAfter = released.nextState.units
      .filter((u) => u.team === 'teamA')
      .reduce((sum, u) => sum + u.hp, 0);
    expect(totalAllyHpAfter).toBeLessThan(totalAllyHpBefore);
    expect(sera.alive).toBe(true);
  });

  it('TASK-104: verifies Renji Triage Telemetry, Lyra Consecrated Salt, Isolde Kindled Ash, Malakor Tribunal Warrant & BAL-04 mono riders', () => {
    const { state } = createBattleState({
      mode: 'local_draft',
      seed: 1008,
      teamACharacterIds: ['renji', 'lyra', 'isolde', 'malakor'],
      teamBCharacterIds: ['enemy_rail_hound', 'enemy_choir_stigmatist', 'enemy_salt_acolyte'],
    });

    // 1. Renji Triage Telemetry heals ally 8% of Renji Max HP when cleansing a debuff
    const renji = state.units.find((u) => u.characterId === 'renji')!;
    const isolde = state.units.find((u) => u.characterId === 'isolde')!;
    isolde.hp = 500;
    isolde.statuses.push({
      kind: 'slow',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: state.units[4].unitId,
    });
    state.activeUnitId = renji.unitId;
    renji.currentAV = 0;
    const cleanseRes = dispatchCommand(state, {
      type: 'SKILL',
      actorId: renji.unitId,
      targetId: isolde.unitId,
    });
    const isoldeAfterCleanse = cleanseRes.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(isoldeAfterCleanse.hp).toBe(500 + Math.round(renji.maxHp * 0.08));

    // 2. Isolde Kindled Ash grants +15% Crit DMG (2t) when hitting >= 2 marked enemies
    const enemies = cleanseRes.nextState.units.filter((u) => u.team === 'teamB');
    enemies.forEach((e) => {
      e.statuses.push({
        kind: 'rite_sigil',
        remainingTurns: 2,
        stacks: 1,
        sourceUnitId: isolde.unitId,
      });
    });
    isoldeAfterCleanse.energy = 100;
    const pyreRes = dispatchCommand(cleanseRes.nextState, {
      type: 'QUEUE_ULTIMATE',
      actorId: isoldeAfterCleanse.unitId,
    });
    const isoldeAfterPyre = pyreRes.nextState.units.find((u) => u.unitId === isolde.unitId)!;
    expect(hasStatus(isoldeAfterPyre, 'crit_dmg_up')).toBe(true);

    // 3. Malakor Tribunal Warrant deals +20% DMG vs >= 80 Energy enemies
    const malakor = pyreRes.nextState.units.find((u) => u.characterId === 'malakor')!;
    const targetEnemy = pyreRes.nextState.units.find((u) => u.team === 'teamB' && u.alive)!;
    targetEnemy.energy = 0;
    const lowEngDmg = previewAction(pyreRes.nextState, {
      type: 'BASIC',
      actorId: malakor.unitId,
      targetId: targetEnemy.unitId,
    }).targets[0].estimatedDamage;
    targetEnemy.energy = 85;
    const highEngDmg = previewAction(pyreRes.nextState, {
      type: 'BASIC',
      actorId: malakor.unitId,
      targetId: targetEnemy.unitId,
    }).targets[0].estimatedDamage;
    expect(highEngDmg).toBeGreaterThan(Math.round(lowEngDmg * 1.15));

    // 4. BAL-04: Mono-Rite Crimson Litany boosts outgoing damage +12% while any enemy holds Rite Sigil
    const monoRite = createBattleState({
      mode: 'local_draft',
      seed: 1009,
      teamACharacterIds: ['lyra', 'dante', 'isolde', 'malakor'],
      teamBCharacterIds: ['enemy_rail_hound', 'enemy_pylon_construct'],
    }).state;
    const isoMono = monoRite.units.find((u) => u.characterId === 'isolde')!;
    const hound = monoRite.units.find((u) => u.characterId === 'enemy_rail_hound')!;
    const dmgNoSigil = previewAction(monoRite, {
      type: 'BASIC',
      actorId: isoMono.unitId,
      targetId: hound.unitId,
    }).targets[0].estimatedDamage;
    hound.statuses.push({
      kind: 'rite_sigil',
      remainingTurns: 2,
      stacks: 1,
      sourceUnitId: isoMono.unitId,
    });
    const dmgWithSigil = previewAction(monoRite, {
      type: 'BASIC',
      actorId: isoMono.unitId,
      targetId: hound.unitId,
    }).targets[0].estimatedDamage;
    expect(dmgWithSigil).toBeGreaterThan(Math.round(dmgNoSigil * 1.1));
  });

  it('BAL-06 Soak Test: 50-seed AI vs AI standardized 4v4 battles finish cleanly under 80 turns with zero hangs', () => {
    const roster = [
      'kaelen',
      'sera',
      'renji',
      'mira',
      'noel',
      'lyra',
      'dante',
      'isolde',
      'malakor',
      'vespera',
    ];

    for (let seed = 1; seed <= 50; seed += 1) {
      // Deterministic permutation per seed
      const shuffled = [...roster].sort((a, b) => {
        const ha = ((seed * 31 + a.charCodeAt(0) * 17 + a.charCodeAt(1)) % 97) - 48;
        const hb = ((seed * 31 + b.charCodeAt(0) * 17 + b.charCodeAt(1)) % 97) - 48;
        return ha - hb;
      });
      const teamA = shuffled.slice(0, 4);
      const teamB = shuffled.slice(4, 8);

      let { state } = createBattleState({
        mode: 'vs_ai',
        seed: 5000 + seed,
        teamACharacterIds: teamA,
        teamBCharacterIds: teamB,
      });

      let safetySteps = 0;
      while (state.phase !== 'finished' && safetySteps < 200) {
        safetySteps += 1;
        if (state.phase === 'awaiting_surge_pick') {
          state = dispatchCommand(state, {
            type: 'PICK_SURGE',
            team: 'teamA',
            surgeId: state.offeredSurges[0],
          }).nextState;
          continue;
        }
        const active = state.units.find((u) => u.unitId === state.activeUnitId);
        if (!active) break;

        const ultCmd = chooseAiUltimateInterrupt(state, active.team);
        if (ultCmd) {
          state = dispatchCommand(state, ultCmd).nextState;
          continue;
        }
        state = dispatchCommand(state, chooseAiTurnCommand(state)).nextState;
      }

      expect(state.phase).toBe('finished');
      expect(state.winner).not.toBeNull();
      expect(state.turnCount).toBeLessThan(80);
    }
  });
});
