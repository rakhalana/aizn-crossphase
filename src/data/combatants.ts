import type { CombatantDefinition } from '../engine/types';
import { CHARACTERS_BY_ID } from './characters';
import { ENEMIES_BY_ID } from './enemies';

export const COMBATANTS_BY_ID: Record<string, CombatantDefinition> = {
  ...CHARACTERS_BY_ID,
  ...ENEMIES_BY_ID,
};

export function getCombatantById(id: string): CombatantDefinition {
  const found = COMBATANTS_BY_ID[id];
  if (!found) {
    throw new Error(`Unknown combatant id: ${id}`);
  }
  return found;
}
