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
});
