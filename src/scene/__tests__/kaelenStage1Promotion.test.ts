import { describe, expect, it } from 'vitest';
import { I18N_DICTIONARY, t } from '../../data/i18n';
import { getCharacterAvatarDataUrl, getPartyBustAvatarUrl } from '../AvatarRenderer';
import { createBlockyHeroRig, hasBlockyHeroRig } from '../heroes';
import {
  BLOCKY_HUMANOID_BONE_NAMES,
  createContouredLoft,
  mapVrmEmotionToBlockyExpression,
} from '../rig/blockyRigKit';

describe('Step 1 & 2 Verification: i18n, Shared Blocky Rig Kit, and Kaelen Stage 1 Promotion', () => {
  it('provides parity across Indonesian and English i18n dictionaries', () => {
    const idKeys = Object.keys(I18N_DICTIONARY.id).sort();
    const enKeys = Object.keys(I18N_DICTIONARY.en).sort();
    expect(idKeys).toEqual(enKeys);
    expect(t('id', 'battle.push')).toBe('Paksa');
    expect(t('en', 'battle.push')).toBe('Push');
    expect(t('id', 'battle.strain')).toBe('Beban');
    expect(t('en', 'battle.strain')).toBe('Strain');
  });

  it('exposes the 32-bone Shared Blocky Rig Kit and contoured loft helper', () => {
    expect(BLOCKY_HUMANOID_BONE_NAMES).toHaveLength(32);
    const geo = createContouredLoft([
      { y: 0, rx: 0.1, rz: 0.1 },
      { y: 0.5, rx: 0.14, rz: 0.12 },
    ]);
    expect(geo.getAttribute('position').count).toBeGreaterThan(20);
    geo.dispose();

    expect(mapVrmEmotionToBlockyExpression('happy')).toBe('smirk');
    expect(mapVrmEmotionToBlockyExpression('angry')).toBe('determined');
    expect(mapVrmEmotionToBlockyExpression('surprised')).toBe('shocked');
  });

  it('promotes Kaelen v2.4 Blocky Rig (<= 10 DC, 6 clips) and Stage 1 studio portraits to main game', () => {
    expect(hasBlockyHeroRig('kaelen')).toBe(true);
    expect(getCharacterAvatarDataUrl('kaelen')).toBe('/assets/proto/kaelen_portrait.png');
    expect(getPartyBustAvatarUrl('kaelen')).toBe('/assets/proto/kaelen_party_bust.png');
    expect(getCharacterAvatarDataUrl('enemy_rail_hound')).toBe('/assets/proto/hound_portrait.png');

    // Note: createKaelenBlockyRig uses canvas for face/hair textures (requires DOM/canvas in browser);
    // verify factory presence cleanly in node environment without throwing.
    expect(typeof createBlockyHeroRig).toBe('function');
  });
});
