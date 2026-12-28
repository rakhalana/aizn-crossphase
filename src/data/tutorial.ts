import type { BattleState } from '../engine/types';

export interface TutorialHintSpec {
  id: string;
  stageNumber: 1 | 2 | 3;
  titleId: string;
  bodyId: string;
  titleEn: string;
  bodyEn: string;
  accent: 'axiom' | 'rite' | 'crossphase';
}

/**
 * Staged Tutorial T0 (Stage 1 -> Stage 2 -> Stage 3):
 * - Stage 1 (Kaelen solo): Basic/Skill/SP, Vector Lock + enemy intent, Guard, Ultimate Interrupt.
 *   Strictly zero mention of Rite or Crossphase.
 * - Stage 2 (Kaelen + Sera): Survive 5 turns, Paksa/Beban + Guard cleanse, Cangkang Celah intro.
 * - Stage 3 (4 heroes): Rite Sigil, Crossphase Fracture/Collapse ("Tanda akan terpakai"), breaking Cangkang Celah.
 */
export const TUTORIAL_HINTS: readonly TutorialHintSpec[] = [
  // --- Stage 1 (Axiom Yard, Kaelen solo) ---
  {
    id: 't0_s1_basic_skill_sp',
    stageNumber: 1,
    accent: 'axiom',
    titleId: 'Serangan Dasar, Skill, & SP',
    bodyId: 'Basic Attack menambah +1 SP. Gunakan Skill (-1 SP) untuk menembus pertahanan dan menanam Vector Lock.',
    titleEn: 'Basic Attack, Skill, & SP',
    bodyEn: 'Basic Attack gains +1 SP. Spend 1 SP on Skill to pierce armor and apply Vector Lock.',
  },
  {
    id: 't0_s1_vector_lock_intent',
    stageNumber: 1,
    accent: 'axiom',
    titleId: 'Vector Lock Membaca Niat Musuh',
    bodyId: 'Musuh yang terkena Vector Lock memperlihatkan niat serangan dan target giliran berikutnya di atas bar HP.',
    titleEn: 'Vector Lock Reveals Enemy Intent',
    bodyEn: 'Enemies marked with Vector Lock reveal their planned next action and target above their HP bar.',
  },
  {
    id: 't0_s1_guard',
    stageNumber: 1,
    accent: 'axiom',
    titleId: 'Bertahan dengan Guard',
    bodyId: 'Saat musuh membidik serangan berat, aktifkan Guard untuk memangkas damage masuk dan tetap mendapat +1 SP.',
    titleEn: 'Hold the Line with Guard',
    bodyEn: 'When an enemy telegraphs a heavy strike, use Guard to cut incoming damage while still gaining +1 SP.',
  },
  {
    id: 't0_s1_ultimate_interrupt',
    stageNumber: 1,
    accent: 'axiom',
    titleId: 'Ultimate Siap: Putus Tempo Musuh',
    bodyId: 'Energi Kaelen 100%. Klik tombol Ultimate bulat kapan saja untuk menyela antrean giliran sebelum musuh bertindak.',
    titleEn: 'Ultimate Ready: Interrupt Turn Order',
    bodyEn: 'Kaelen reached 100% Energy. Tap the circular Ultimate button anytime to interrupt before the enemy acts.',
  },

  // --- Stage 2 (Jalur Dermaga Kanal Cinder, Kaelen + Sera) ---
  {
    id: 't0_s2_survive_objective',
    stageNumber: 2,
    accent: 'axiom',
    titleId: 'Misi Bertahan 5 Giliran',
    bodyId: 'Pertahankan Kaelen dan Sera selama 5 giliran sampai feri evakuasi merapat. Gunakan Sera untuk menjaga perisai.',
    titleEn: 'Survive 5 Turns',
    bodyEn: 'Keep Kaelen and Sera alive for 5 turns until the evacuation ferry docks. Use Sera to refresh shields.',
  },
  {
    id: 't0_s2_push_strain_guard',
    stageNumber: 2,
    accent: 'axiom',
    titleId: 'Paksa, Beban, & Pemulihan Guard',
    bodyId: 'Aktifkan Paksa saat Skill untuk daya lebih kuat dengan biaya 10% HP dan +1 Beban. Pakai Guard untuk menghapus Beban.',
    titleEn: 'Push, Strain, & Guard Cleanse',
    bodyEn: 'Toggle Push on a Skill for extra power at 10% HP and +1 Strain. Use Guard to clear Strain safely.',
  },
  {
    id: 't0_s2_seam_shell_intro',
    stageNumber: 2,
    accent: 'crossphase',
    titleId: 'Anomali: Cangkang Celah',
    bodyId: 'Cangkang Celah meredam serangan biasa hingga 40%. Tahan gempurannya dulu sampai bantuan Rite tiba di stage berikutnya.',
    titleEn: 'Anomaly: Seam Shell',
    bodyEn: 'Seam Shell reduces regular hits by 40%. Hold the line until Rite allies arrive to shatter it next stage.',
  },

  // --- Stage 3 (Plaza Dampening Pylon 3, 4 Hero Campuran) ---
  {
    id: 't0_s3_rite_sigil',
    stageNumber: 3,
    accent: 'rite',
    titleId: 'Tanda Rite: Rite Sigil',
    bodyId: 'Skill Lyra dan Dante menanam Rite Sigil yang memangkas efek heal/perisai musuh sebesar 25%.',
    titleEn: 'Rite Mark: Rite Sigil',
    bodyEn: 'Lyra and Dante apply Rite Sigil, cutting enemy heal and shield gains by 25%.',
  },
  {
    id: 't0_s3_crossphase_consume',
    stageNumber: 3,
    accent: 'crossphase',
    titleId: 'Reaksi Crossphase (Tanda Terpakai)',
    bodyId: 'Serang musuh bertanda Rite Sigil memakai Axiom untuk Fracture, atau Vector Lock memakai Rite untuk Collapse. Tanda akan terpakai saat meledak.',
    titleEn: 'Crossphase Reaction (Mark Consumed)',
    bodyEn: 'Hit Rite Sigil with Axiom for Fracture, or Vector Lock with Rite for Collapse. The mark is consumed on trigger.',
  },
  {
    id: 't0_s3_break_seam_shell',
    stageNumber: 3,
    accent: 'crossphase',
    titleId: 'Pecahkan Cangkang Celah',
    bodyId: 'Picu satu reaksi Crossphase pada musuh bercangkang untuk menghancurkan Cangkang Celah secara permanen.',
    titleEn: 'Shatter Seam Shell',
    bodyEn: 'Trigger any Crossphase reaction on a shelled anomaly to shatter its Seam Shell permanently.',
  },
];

const HINTS_BY_ID: Record<string, TutorialHintSpec> = Object.fromEntries(
  TUTORIAL_HINTS.map((h) => [h.id, h]),
);

export function getTutorialHintById(id: string): TutorialHintSpec | undefined {
  return HINTS_BY_ID[id];
}

export function getTutorialHintsForStage(stageNumber: number): TutorialHintSpec[] {
  return TUTORIAL_HINTS.filter((h) => h.stageNumber === stageNumber);
}

/**
 * Pure selector for the single highest-priority unseen Tutorial T0 hint
 * matching the current battle state. Returns null outside Stages 1-3 or
 * once all contextual hints for the stage have been seen.
 */
export function resolveActiveTutorialHint(
  stageNumber: number | undefined,
  state: BattleState | null,
  seenFlags: Readonly<Record<string, boolean>>,
): TutorialHintSpec | null {
  if (!state || state.phase === 'finished') return null;
  if (stageNumber !== 1 && stageNumber !== 2 && stageNumber !== 3) return null;

  const isUnseen = (id: string) => !seenFlags[id];
  const livingEnemies = state.units.filter((u) => u.team === 'teamB' && u.alive);
  const livingAllies = state.units.filter((u) => u.team === 'teamA' && u.alive);

  if (stageNumber === 1) {
    const kaelenReadyUlt = livingAllies.some((u) => u.energy >= 100);
    if (kaelenReadyUlt && isUnseen('t0_s1_ultimate_interrupt')) {
      return HINTS_BY_ID.t0_s1_ultimate_interrupt;
    }

    const enemyHasVectorLock = livingEnemies.some((e) =>
      e.statuses.some((s) => s.kind === 'vector_lock'),
    );
    if (enemyHasVectorLock && isUnseen('t0_s1_vector_lock_intent')) {
      return HINTS_BY_ID.t0_s1_vector_lock_intent;
    }

    if (isUnseen('t0_s1_basic_skill_sp')) {
      return HINTS_BY_ID.t0_s1_basic_skill_sp;
    }

    if (state.playerTurnsElapsed >= 2 && isUnseen('t0_s1_guard')) {
      return HINTS_BY_ID.t0_s1_guard;
    }

    return null;
  }

  if (stageNumber === 2) {
    const enemyHasSeamShell = livingEnemies.some((e) =>
      e.statuses.some((s) => s.kind === 'seam_shell'),
    );
    if (enemyHasSeamShell && isUnseen('t0_s2_seam_shell_intro')) {
      return HINTS_BY_ID.t0_s2_seam_shell_intro;
    }

    if (isUnseen('t0_s2_survive_objective')) {
      return HINTS_BY_ID.t0_s2_survive_objective;
    }

    if (state.playerTurnsElapsed >= 1 && isUnseen('t0_s2_push_strain_guard')) {
      return HINTS_BY_ID.t0_s2_push_strain_guard;
    }

    return null;
  }

  // Stage 3: Rite Sigil -> Crossphase -> Break Seam Shell
  const enemyHasSeamShell = livingEnemies.some((e) =>
    e.statuses.some((s) => s.kind === 'seam_shell'),
  );
  const enemyHasMark = livingEnemies.some((e) =>
    e.statuses.some((s) => s.kind === 'rite_sigil' || s.kind === 'vector_lock'),
  );

  if (enemyHasSeamShell && enemyHasMark && isUnseen('t0_s3_break_seam_shell')) {
    return HINTS_BY_ID.t0_s3_break_seam_shell;
  }

  if (enemyHasMark && isUnseen('t0_s3_crossphase_consume')) {
    return HINTS_BY_ID.t0_s3_crossphase_consume;
  }

  if (isUnseen('t0_s3_rite_sigil')) {
    return HINTS_BY_ID.t0_s3_rite_sigil;
  }

  if (enemyHasSeamShell && isUnseen('t0_s3_break_seam_shell')) {
    return HINTS_BY_ID.t0_s3_break_seam_shell;
  }

  return null;
}
