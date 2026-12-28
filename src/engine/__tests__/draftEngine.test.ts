import { describe, expect, it } from 'vitest';
import {
  applyDraftSelection,
  createDraftState,
  getAvailableDraftCharacterIds,
  getCurrentDraftStep,
  swapDraftTeamSlots,
} from '../draftEngine';

describe('Local 4v4 Snake Draft Engine', () => {
  it('completes a full 10-step 1-Ban + 4v4 Snake Pick draft with zero duplicates', () => {
    let draft = createDraftState('teamA');
    expect(getAvailableDraftCharacterIds(draft)).toHaveLength(10);

    const sequence = [
      'sera', // P1 ban
      'malakor', // P2 ban
      'kaelen', // P1 pick 1
      'isolde', // P2 pick 1
      'lyra', // P2 pick 2
      'dante', // P1 pick 2
      'mira', // P1 pick 3
      'noel', // P2 pick 3
      'vespera', // P2 pick 4
      'renji', // P1 pick 4
    ];

    for (const charId of sequence) {
      draft = applyDraftSelection(draft, charId);
    }

    expect(draft.phase).toBe('ready');
    expect(getCurrentDraftStep(draft)).toBeNull();
    expect(draft.bannedIds).toEqual(['sera', 'malakor']);
    expect(draft.teamAPicks).toEqual(['kaelen', 'dante', 'mira', 'renji']);
    expect(draft.teamBPicks).toEqual(['isolde', 'lyra', 'noel', 'vespera']);
    expect(getAvailableDraftCharacterIds(draft)).toHaveLength(0);
  });

  it('rejects picking already banned or already picked characters and supports slot swapping', () => {
    let draft = createDraftState('teamB');
    draft = applyDraftSelection(draft, 'kaelen'); // P2 bans Kaelen
    const stepBeforeDuplicate = draft.currentStepIndex;

    // Attempting to ban/pick Kaelen again is ignored
    draft = applyDraftSelection(draft, 'kaelen');
    expect(draft.currentStepIndex).toBe(stepBeforeDuplicate);

    // Finish a valid draft
    const rest = [
      'isolde',
      'sera',
      'lyra',
      'dante',
      'malakor',
      'mira',
      'noel',
      'vespera',
      'renji',
    ];
    for (const id of rest) {
      draft = applyDraftSelection(draft, id);
    }

    expect(draft.phase).toBe('ready');
    const swapped = swapDraftTeamSlots(draft, 'teamA', 0, 3);
    expect(swapped.teamAPicks[0]).toBe(draft.teamAPicks[3]);
    expect(swapped.teamAPicks[3]).toBe(draft.teamAPicks[0]);
  });

  it('enforces deadlock-free mandatory mixed-faction (>= 1 Axiom & >= 1 Rite) rule on both teams', () => {
    let draft = createDraftState('teamA');
    // P1 bans Axiom (sera), P2 bans Axiom (mira) -> 3 Axiom & 5 Rite left
    draft = applyDraftSelection(draft, 'sera');
    draft = applyDraftSelection(draft, 'mira');
    // P1 picks 1st Rite (lyra)
    draft = applyDraftSelection(draft, 'lyra');
    // P2 picks 2 Rite (dante, isolde)
    draft = applyDraftSelection(draft, 'dante');
    draft = applyDraftSelection(draft, 'isolde');
    // P1 picks 2 more Rite (malakor, vespera) -> P1 now has 3 Rite and 0 Axiom!
    draft = applyDraftSelection(draft, 'malakor');
    draft = applyDraftSelection(draft, 'vespera');
    // P2 picks 2 Axiom (kaelen, renji) -> P2 now has 2 Rite + 2 Axiom (valid!)
    draft = applyDraftSelection(draft, 'kaelen');
    draft = applyDraftSelection(draft, 'renji');

    // On P1's final slot (with 3 Rite), ONLY Axiom (noel) must be legal!
    const availForP1Last = getAvailableDraftCharacterIds(draft);
    expect(availForP1Last).toEqual(['noel']);

    draft = applyDraftSelection(draft, 'noel');
    expect(draft.phase).toBe('ready');
    expect(draft.teamAPicks).toContain('noel');
  });
});
