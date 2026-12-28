import type { BlockyHeroRigInstance } from '../rig/blockyRigKit';
import { createKaelenBlockyHero } from './kaelenBlockyHero';

const BLOCKY_HERO_FACTORIES: Record<string, (enableOutlines: boolean) => BlockyHeroRigInstance> = {
  kaelen: createKaelenBlockyHero,
};

export function hasBlockyHeroRig(characterId: string): boolean {
  return Boolean(BLOCKY_HERO_FACTORIES[characterId]);
}

export function createBlockyHeroRig(
  characterId: string,
  enableOutlines = true,
): BlockyHeroRigInstance | null {
  const factory = BLOCKY_HERO_FACTORIES[characterId];
  return factory ? factory(enableOutlines) : null;
}
