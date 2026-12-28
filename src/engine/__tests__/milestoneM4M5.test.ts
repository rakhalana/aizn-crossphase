import { describe, expect, it } from 'vitest';
import { CHARACTER_LIST } from '../../data/characters';
import { getCombatantById } from '../../data/combatants';
import { STAGE_DIALOGUES, ULTIMATE_BARKS } from '../../data/dialogues';
import { CHARACTER_DOSSIERS } from '../../data/dossiers';
import { ENEMY_LIST } from '../../data/enemies';
import { STAGES } from '../../data/stages';
import { createBattleState, dispatchCommand, generateStageWaveRosters } from '../battleEngine';
import { chooseAiTurnCommand } from '../ai';

const BANNED_PATTERN = new RegExp(
  `\\b(${['bib' + 'le', 'es' + 'per', 'ma' + 'gic', 'ma' + 'gician', 'ma' + 'gical'].join('|')})\\b`,
  'i',
);

describe('Milestone M4 & M5 Content, Narrative & Campaign Integrity', () => {
  it('resolves all 24 combatants (10 playable + 14 enemies/elites/bosses/relays) cleanly', () => {
    expect(CHARACTER_LIST).toHaveLength(10);
    expect(ENEMY_LIST).toHaveLength(14);
    for (const unit of [...CHARACTER_LIST, ...ENEMY_LIST]) {
      const resolved = getCombatantById(unit.id);
      expect(resolved.id).toBe(unit.id);
      expect(resolved.skills.basic.name.length).toBeGreaterThan(0);
      expect(resolved.skills.skill.name.length).toBeGreaterThan(0);
      expect(resolved.skills.ultimate.name.length).toBeGreaterThan(0);
    }
  });

  it('provides complete Pre-Battle & Post-Battle scripts across all 10 campaign stages with valid speaker IDs', () => {
    expect(STAGES).toHaveLength(10);

    for (const stage of STAGES) {
      const pack = STAGE_DIALOGUES[stage.stageNumber];
      expect(pack).toBeDefined();
      expect(pack.synopsis.length).toBeGreaterThan(20);
      expect(pack.preBattle.length).toBeGreaterThanOrEqual(3);
      expect(pack.postBattle.length).toBeGreaterThanOrEqual(3);

      const allLines = [
        ...pack.preBattle,
        ...pack.postBattle,
        ...(pack.midBattleReactionBark ? [pack.midBattleReactionBark] : []),
        ...(pack.bossChannelBark ? [pack.bossChannelBark] : []),
        ...(pack.bossPhase2Bark ? [pack.bossPhase2Bark] : []),
      ];

      for (const line of allLines) {
        // Every speakerId must resolve to an existing combatant or civic comms NPC
        if (line.speakerId !== 'comms') {
          expect(() => getCombatantById(line.speakerId)).not.toThrow();
        }
        expect(BANNED_PATTERN.test(line.text)).toBe(false);
        expect(line.text.includes('\u2014') || line.text.includes('\u2013')).toBe(false);
      }
    }

    // Key boss/tutorial mid-battle barks are authored
    expect(STAGE_DIALOGUES[3].midBattleReactionBark).toBeDefined();
    expect(STAGE_DIALOGUES[5].bossChannelBark).toBeDefined();
    expect(STAGE_DIALOGUES[8].bossChannelBark).toBeDefined();
    expect(STAGE_DIALOGUES[10].bossPhase2Bark).toBeDefined();
    expect(STAGE_DIALOGUES[10].bossChannelBark).toBeDefined();
  });

  it('provides Ultimate Barks and complete Lore Dossiers for all 10 playable characters', () => {
    for (const char of CHARACTER_LIST) {
      expect(ULTIMATE_BARKS[char.id]).toBeTruthy();
      const dossier = CHARACTER_DOSSIERS[char.id];
      expect(dossier).toBeDefined();
      expect(dossier.weaponName.length).toBeGreaterThan(4);
      expect(dossier.background.length).toBeGreaterThan(30);
      expect(dossier.quote.length).toBeGreaterThan(10);
      expect(BANNED_PATTERN.test(dossier.background)).toBe(false);
      expect(BANNED_PATTERN.test(dossier.quote)).toBe(false);
    }
  });

  it('initializes and runs deterministic turns cleanly across all 8 campaign stages without crashes', () => {
    const fullSquad = ['kaelen', 'sera', 'lyra', 'dante'];
    for (const stage of STAGES) {
      const { waves } = generateStageWaveRosters(stage.stageNumber, 100 + stage.stageNumber);
      let { state } = createBattleState({
        mode: 'vs_ai',
        seed: 200 + stage.stageNumber,
        stageNumber: stage.stageNumber,
        teamACharacterIds: fullSquad,
        teamBCharacterIds: waves[0],
        teamBWaveCharacterIds: waves,
        teamBStatScale: stage.waves[0].statScale,
      });

      // Run up to 24 deterministic turns per stage (handling Surge picks if triggered)
      for (let step = 0; step < 24 && state.phase !== 'finished'; step += 1) {
        if (state.phase === 'awaiting_surge_pick') {
          state = dispatchCommand(state, {
            type: 'PICK_SURGE',
            team: 'teamA',
            surgeId: state.offeredSurges[0],
          }).nextState;
        } else if (state.phase === 'awaiting_action') {
          const cmd = chooseAiTurnCommand(state);
          state = dispatchCommand(state, cmd).nextState;
        } else {
          break;
        }
      }

      expect(state.turnCount).toBeGreaterThan(0);
      expect(state.units.every((u) => Number.isFinite(u.hp) && Number.isFinite(u.currentAV))).toBe(
        true,
      );
    }
  });
});
