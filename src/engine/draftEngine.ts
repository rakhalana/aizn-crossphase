import { CHARACTER_LIST } from '../data/characters';
import type { TeamId } from './types';

export type DraftStepAction = 'ban' | 'pick';

export interface DraftStep {
  team: TeamId;
  action: DraftStepAction;
}

export interface DraftState {
  firstPickTeam: TeamId;
  steps: DraftStep[];
  currentStepIndex: number;
  bannedIds: string[];
  teamAPicks: string[];
  teamBPicks: string[];
  phase: 'drafting' | 'ready';
}

export function buildSnakeDraftSteps(firstPickTeam: TeamId): DraftStep[] {
  const second: TeamId = firstPickTeam === 'teamA' ? 'teamB' : 'teamA';
  return [
    { team: firstPickTeam, action: 'ban' },
    { team: second, action: 'ban' },
    { team: firstPickTeam, action: 'pick' },
    { team: second, action: 'pick' },
    { team: second, action: 'pick' },
    { team: firstPickTeam, action: 'pick' },
    { team: firstPickTeam, action: 'pick' },
    { team: second, action: 'pick' },
    { team: second, action: 'pick' },
    { team: firstPickTeam, action: 'pick' },
  ];
}

export function createDraftState(firstPickTeam: TeamId = 'teamA'): DraftState {
  return {
    firstPickTeam,
    steps: buildSnakeDraftSteps(firstPickTeam),
    currentStepIndex: 0,
    bannedIds: [],
    teamAPicks: [],
    teamBPicks: [],
    phase: 'drafting',
  };
}

export function getCurrentDraftStep(state: DraftState): DraftStep | null {
  if (state.phase !== 'drafting') return null;
  return state.steps[state.currentStepIndex] ?? null;
}

export function getAvailableDraftCharacterIds(state: DraftState): string[] {
  const unavailable = new Set([
    ...state.bannedIds,
    ...state.teamAPicks,
    ...state.teamBPicks,
  ]);
  return CHARACTER_LIST.map((c) => c.id).filter((id) => !unavailable.has(id));
}

export function applyDraftSelection(
  state: DraftState,
  characterId: string,
): DraftState {
  if (state.phase !== 'drafting') return state;
  const step = getCurrentDraftStep(state);
  if (!step) return state;

  const available = getAvailableDraftCharacterIds(state);
  if (!available.includes(characterId)) return state;

  const bannedIds = [...state.bannedIds];
  const teamAPicks = [...state.teamAPicks];
  const teamBPicks = [...state.teamBPicks];

  if (step.action === 'ban') {
    bannedIds.push(characterId);
  } else if (step.team === 'teamA') {
    teamAPicks.push(characterId);
  } else {
    teamBPicks.push(characterId);
  }

  const nextStepIndex = state.currentStepIndex + 1;
  const finished = nextStepIndex >= state.steps.length;

  return {
    ...state,
    currentStepIndex: nextStepIndex,
    bannedIds,
    teamAPicks,
    teamBPicks,
    phase: finished ? 'ready' : 'drafting',
  };
}

export function swapDraftTeamSlots(
  state: DraftState,
  team: TeamId,
  indexA: number,
  indexB: number,
): DraftState {
  const list = team === 'teamA' ? [...state.teamAPicks] : [...state.teamBPicks];
  if (
    indexA < 0 ||
    indexB < 0 ||
    indexA >= list.length ||
    indexB >= list.length ||
    indexA === indexB
  ) {
    return state;
  }
  const tmp = list[indexA];
  list[indexA] = list[indexB];
  list[indexB] = tmp;

  return team === 'teamA'
    ? { ...state, teamAPicks: list }
    : { ...state, teamBPicks: list };
}
