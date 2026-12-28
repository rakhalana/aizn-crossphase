import { CHARACTER_LIST, CHARACTERS_BY_ID } from '../data/characters';
import type { Faction, TeamId } from './types';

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

export function isValidMixedFactionSquad(squadIds: readonly string[]): boolean {
  if (squadIds.length !== 4) return false;
  let hasAxiom = false;
  let hasRite = false;
  for (const id of squadIds) {
    const ch = CHARACTERS_BY_ID[id];
    if (!ch) return false;
    if (ch.faction === 'axiom') hasAxiom = true;
    if (ch.faction === 'rite') hasRite = true;
  }
  return hasAxiom && hasRite;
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

function countFaction(ids: readonly string[], faction: Faction): number {
  let n = 0;
  for (const id of ids) {
    if (CHARACTERS_BY_ID[id]?.faction === faction) n += 1;
  }
  return n;
}

/**
 * Deadlock-free Cross Anchor Draft Guard (GAP-18):
 * Guarantees both teams finish with >= 1 Axiom and >= 1 Rite (no 4-0 mono teams).
 */
export function getAvailableDraftCharacterIds(state: DraftState): string[] {
  const unavailable = new Set([
    ...state.bannedIds,
    ...state.teamAPicks,
    ...state.teamBPicks,
  ]);
  const pool = CHARACTER_LIST.map((c) => c.id).filter((id) => !unavailable.has(id));
  const step = getCurrentDraftStep(state);
  if (!step) return pool;

  const remainingAxiom = countFaction(pool, 'axiom');
  const remainingRite = countFaction(pool, 'rite');

  const teamANeedsAxiom = countFaction(state.teamAPicks, 'axiom') === 0 ? 1 : 0;
  const teamANeedsRite = countFaction(state.teamAPicks, 'rite') === 0 ? 1 : 0;
  const teamBNeedsAxiom = countFaction(state.teamBPicks, 'axiom') === 0 ? 1 : 0;
  const teamBNeedsRite = countFaction(state.teamBPicks, 'rite') === 0 ? 1 : 0;

  if (step.action === 'ban') {
    const totalAxiomNeeded = teamANeedsAxiom + teamBNeedsAxiom;
    const totalRiteNeeded = teamANeedsRite + teamBNeedsRite;
    return pool.filter((id) => {
      const f = CHARACTERS_BY_ID[id]?.faction;
      if (f === 'axiom' && remainingAxiom - 1 < totalAxiomNeeded) return false;
      if (f === 'rite' && remainingRite - 1 < totalRiteNeeded) return false;
      return true;
    });
  }

  const myPicks = step.team === 'teamA' ? state.teamAPicks : state.teamBPicks;
  const otherPicks = step.team === 'teamA' ? state.teamBPicks : state.teamAPicks;
  const myAxiom = countFaction(myPicks, 'axiom');
  const myRite = countFaction(myPicks, 'rite');
  const otherNeedsAxiom = countFaction(otherPicks, 'axiom') === 0 ? 1 : 0;
  const otherNeedsRite = countFaction(otherPicks, 'rite') === 0 ? 1 : 0;

  return pool.filter((id) => {
    const f = CHARACTERS_BY_ID[id]?.faction;
    if (!f) return false;

    // On final (4th) pick, must complete missing faction
    if (myPicks.length === 3) {
      if (myAxiom === 0 && f !== 'axiom') return false;
      if (myRite === 0 && f !== 'rite') return false;
    }

    // Never starve the opposing team of their last required faction unit
    if (f === 'axiom' && remainingAxiom - 1 < otherNeedsAxiom) return false;
    if (f === 'rite' && remainingRite - 1 < otherNeedsRite) return false;

    return true;
  });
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
