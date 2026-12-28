import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  filterReleasedHeroes,
  getContentGate,
} from '../../config/contentGate';
import { CHARACTER_LIST } from '../../data/characters';
import { STAGE_DIALOGUES } from '../../data/dialogues';
import { getShortName } from '../../data/displayMeta';
import { CHARACTER_DOSSIERS } from '../../data/dossiers';
import { ENEMY_LIST } from '../../data/enemies';
import { t } from '../../data/i18n';
import { PALETTE } from '../../data/palette';
import { STAGES } from '../../data/stages';
import { CHARACTER_UPGRADE_TREES, STAT_TUNING_OPTIONS } from '../../data/upgrades';
import type { Faction, SkillBranchChoice, StatTuningChoice } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import {
  FOCUS_UNLOCK_LEVEL,
  LEVEL_CAP_UPGRADE_COSTS,
  OVERDRIVE_UNLOCK_COST,
  OVERDRIVE_UNLOCK_LEVEL,
  type SaveData,
  TUNING_UNLOCK_LEVEL,
  xpRequiredForNextLevel,
} from '../../storage/saveStore';
import { CharacterPreview3D } from '../components/CharacterPreview3D';
import { DomainBadge, FactionBadge, RoleBadge } from '../components/TacticalBadges';
import { useAvatarSync } from '../hooks/useLiveAvatar';
import { ShardIcon } from '../icons/GameIcons';

interface CodexScreenProps {
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onUpgradeLevelCap?: (characterId: string) => void;
  onUnlockOverdrive?: (characterId: string) => void;
  onUpdateHeroBuild?: (
    characterId: string,
    patch: { skillBranch?: SkillBranchChoice; statTuning?: StatTuningChoice },
  ) => void;
  onBack: () => void;
}

const STAT_MAX = { hp: 1400, atk: 340, def: 300, spd: 130 };

const HERO_STUDIO_SPLASH: Record<string, { bg: string; fg: string }> = {
  kaelen: {
    bg: '/assets/proto/kaelen_splash_bg.png',
    fg: '/assets/proto/kaelen_splash_fg.png',
  },
};

const ARCHIVE_GLOSSARY: ReadonlyArray<{ termId: string; termEn: string; desc: string }> = [
  {
    termId: 'Domain: Kinetic / Flux / Arcane',
    termEn: 'Domain Triangle',
    desc: 'Kinetic unggul atas Flux, Flux unggul atas Arcane, Arcane unggul atas Kinetic (+20% damage, +10 Energi, dan mengikis Stagger).',
  },
  {
    termId: 'Vector Lock & Rite Sigil',
    termEn: 'Faction Marks',
    desc: 'Vector Lock (maks 3 stack) mengurangi DEF -5%/stack dan menyingkap aksi + sasaran musuh berikutnya. Rite Sigil (1 stack) memotong pemulihan HP dan Shield diterima -25%.',
  },
  {
    termId: 'Crossphase: Fracture / Collapse',
    termEn: 'Crossphase Reactions',
    desc: 'Skill/Ultimate Axiom ke Rite Sigil memicu Fracture (True Damage + mundur 15% AV). Skill/Ultimate Rite ke Vector Lock memicu Collapse (+25% damage, +10 Energi, debuff +1 giliran). Keduanya mengikis +30 Stagger dan memecahkan Cangkang Celah.',
  },
  {
    termId: 'Paksa, Beban, & Hantaman Balik',
    termEn: 'Push / Strain / Backlash',
    desc: 'Paksa Skill memakai 10% HP maks (non-lethal). Jika SP >= 1: -1 SP dan +25% keluaran; jika SP = 0: gratis tanpa bonus. Beban = 1 hanya hilang oleh Guard. Memaksa lagi saat Beban = 1 memicu Hantaman Balik (Axiom: mundur 40% AV; Rite: giliran berikutnya hanya Basic/Guard, Ultimate ikut terkunci).',
  },
  {
    termId: 'Cangkang Celah',
    termEn: 'Seam Shell',
    desc: 'Pelindung anomali yang memotong damage non-Crossphase menjadi 0.25x. Pecah permanen oleh satu reaksi Crossphase.',
  },
  {
    termId: 'Jangkar Silang',
    termEn: 'Cross Anchor',
    desc: 'Aturan wajib regu campuran minimal 1 Axiom dan 1 Rite mulai Stage 4 dan pada Simulasi Jangkar Silang.',
  },
];

/**
 * Split Roster (Hero-First with 2D Studio Splash + 3D Inspect + Permanent Build)
 * and Archive (Enemy Bestiary, Official Glossary, Arc 1 Story Records).
 */
export function CodexScreen({
  saveData,
  contentGate,
  onUpgradeLevelCap,
  onUnlockOverdrive,
  onUpdateHeroBuild,
  onBack,
}: CodexScreenProps) {
  useAvatarSync();

  const lang = saveData.settings.language;
  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const visibleCharacters = useMemo(
    () => filterReleasedHeroes(CHARACTER_LIST, gate),
    [gate],
  );

  const [section, setSection] = useState<'roster' | 'archive'>('roster');
  const [filter, setFilter] = useState<'all' | Faction>('all');
  const [selectedId, setSelectedId] = useState<string>(
    visibleCharacters[0]?.id ?? CHARACTER_LIST[0].id,
  );
  const [detailTab, setDetailTab] = useState<'overview' | 'skills' | 'build' | 'story'>('overview');
  const [view3D, setView3D] = useState<boolean>(false);
  const [archiveTab, setArchiveTab] = useState<'bestiary' | 'glossary' | 'story'>('bestiary');

  const filteredList = useMemo(() => {
    if (filter === 'all') return visibleCharacters;
    return visibleCharacters.filter((c) => c.faction === filter);
  }, [filter, visibleCharacters]);

  const selected = useMemo(
    () =>
      visibleCharacters.find((c) => c.id === selectedId) ??
      visibleCharacters[0] ??
      CHARACTER_LIST[0],
    [selectedId, visibleCharacters],
  );

  const isAxiom = selected.faction === 'axiom';
  const isUnlocked = saveData.unlockedCharacterIds.includes(selected.id);
  const heroProg = saveData.heroProgress[selected.id];
  const upgradeTree = CHARACTER_UPGRADE_TREES[selected.id];
  const dossier = CHARACTER_DOSSIERS[selected.id];
  const studioSplash = HERO_STUDIO_SPLASH[selected.id];
  const showSplash2D = Boolean(studioSplash) && !view3D;

  const levelCapCost =
    heroProg && heroProg.levelCap < 30
      ? LEVEL_CAP_UPGRADE_COSTS[heroProg.levelCap as 10 | 20]
      : null;
  const canUpgradeCap = Boolean(
    heroProg &&
      levelCapCost !== null &&
      heroProg.level >= heroProg.levelCap &&
      saveData.shards >= levelCapCost,
  );
  const canUnlockOverdrive = Boolean(
    heroProg &&
      !heroProg.ultOverdriveUnlocked &&
      heroProg.level >= OVERDRIVE_UNLOCK_LEVEL &&
      saveData.shards >= OVERDRIVE_UNLOCK_COST,
  );

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Top Bar with Roster / Archive Split */}
      <header
        className="flex shrink-0 items-center justify-between gap-3 px-4 sm:px-6 py-3"
        style={{
          backgroundColor: PALETTE.rite.ink,
          borderBottom: '1px solid rgba(207, 198, 240, 0.24)',
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              onBack();
            }}
            className="tap-target px-4 py-2 font-semibold"
            style={{
              fontSize: '14px',
              backgroundColor: PALETTE.axiom.porcelain,
              color: PALETTE.axiom.graphite,
              borderRadius: '3px',
            }}
          >
            {t(lang, 'nav.back')}
          </button>

          <div className="flex items-center gap-1.5">
            {(['roster', 'archive'] as const).map((sec) => {
              const active = section === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    if (sec === 'roster') soundEngine.playAxiomClick();
                    else soundEngine.playRiteClick();
                    setSection(sec);
                  }}
                  className="tap-target px-4 py-2 font-display"
                  style={{
                    fontSize: '16px',
                    backgroundColor: active ? PALETTE.crossphase.seamDeep : 'transparent',
                    color: PALETTE.crossphase.white,
                    borderBottom: active
                      ? `2px solid ${PALETTE.crossphase.seam}`
                      : '2px solid transparent',
                  }}
                >
                  {sec === 'roster' ? t(lang, 'nav.roster') : t(lang, 'nav.archive')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {section === 'roster' &&
            (['all', 'axiom', 'rite'] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    if (tab === 'rite') soundEngine.playRiteClick();
                    else soundEngine.playAxiomClick();
                    setFilter(tab);
                  }}
                  className="tap-target px-3 py-1.5 font-semibold capitalize"
                  style={{
                    fontSize: '14px',
                    backgroundColor: active
                      ? tab === 'rite'
                        ? PALETTE.rite.oxblood
                        : PALETTE.axiom.teal
                      : 'transparent',
                    color: PALETTE.crossphase.white,
                    border: `1px solid ${active ? PALETTE.crossphase.seam : 'rgba(244,240,232,0.28)'}`,
                    borderRadius: '3px',
                  }}
                >
                  {tab}
                </button>
              );
            })}

          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-mono-num font-semibold"
            style={{
              fontSize: '14px',
              backgroundColor: PALETTE.rite.plumSurface,
              border: `1px solid ${PALETTE.rite.bronze}`,
              borderRadius: '4px',
            }}
          >
            <ShardIcon size={16} color={PALETTE.rite.bronzeLight} />
            <span>{saveData.shards}</span>
          </div>
        </div>
      </header>

      {section === 'roster' ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Column 1: Hero Roster Index */}
          <nav
            aria-label="Hero Roster"
            className="w-[210px] sm:w-[250px] shrink-0 overflow-y-auto p-3 space-y-2"
            style={{
              backgroundColor: PALETTE.rite.inkDeep,
              borderRight: '1px solid rgba(207, 198, 240, 0.22)',
            }}
          >
            {filteredList.map((char) => {
              const active = char.id === selected.id;
              const unlocked = saveData.unlockedCharacterIds.includes(char.id);
              const ax = char.faction === 'axiom';

              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    if (ax) soundEngine.playAxiomClick();
                    else soundEngine.playRiteClick();
                    setSelectedId(char.id);
                    setView3D(false);
                  }}
                  className="tap-target w-full flex items-center gap-3 px-3 py-2 text-left transition-colors"
                  style={{
                    backgroundColor: active
                      ? ax
                        ? PALETTE.axiom.porcelain
                        : PALETTE.rite.vellum
                      : 'rgba(27, 24, 48, 0.72)',
                    color: active ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
                    borderLeft: `3px solid ${ax ? PALETTE.axiom.tealLight : PALETTE.rite.bronze}`,
                    borderRadius: ax ? '3px' : '6px',
                    opacity: unlocked ? 1 : 0.72,
                  }}
                >
                  <img
                    src={getCharacterAvatarDataUrl(char.id)}
                    alt={getShortName(char.id, char.name)}
                    className="h-12 w-10 shrink-0 object-cover object-top"
                    style={{ borderRadius: ax ? '3px' : '9999px' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`${ax ? 'font-ui font-bold' : 'font-display'} truncate`}
                      style={{ fontSize: '15px' }}
                    >
                      {getShortName(char.id, char.name)}
                    </div>
                    <div
                      className="truncate capitalize"
                      style={{
                        fontSize: '13px',
                        color: active ? PALETTE.axiom.slateMid : PALETTE.crossphase.seam,
                      }}
                    >
                      {unlocked
                        ? `${char.role} - Lv.${saveData.heroProgress[char.id]?.level ?? 1}`
                        : `Stage ${char.unlockStage ?? 1}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Column 2: Hero-First Showcase + Tabs */}
          <main
            className="flex-1 min-w-0 overflow-y-auto"
            style={{
              backgroundColor: isAxiom ? PALETTE.axiom.porcelain : PALETTE.rite.vellum,
              color: isAxiom ? PALETTE.axiom.graphite : PALETTE.rite.ink,
            }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] min-h-full">
              {/* Showcase Pane: Studio 2D Splash (default when available) + 3D Inspect Toggle */}
              <div
                className="relative min-h-[280px] lg:min-h-full overflow-hidden"
                style={{
                  backgroundColor: PALETTE.rite.inkDeep,
                  borderRight: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}`,
                }}
              >
                {showSplash2D && studioSplash ? (
                  <div className="relative h-full w-full min-h-[300px]">
                    <img
                      src={studioSplash.bg}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <img
                      src={studioSplash.fg}
                      alt={selected.name}
                      className="relative z-10 h-full w-full object-contain object-bottom"
                    />
                  </div>
                ) : (
                  <CharacterPreview3D characterId={selected.id} quality={saveData.settings.quality} />
                )}

                {studioSplash && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      setView3D((v) => !v);
                    }}
                    className="tap-target absolute bottom-3 right-3 z-20 px-3 py-1.5 font-semibold"
                    style={{
                      fontSize: '13px',
                      backgroundColor: 'rgba(20, 19, 30, 0.88)',
                      color: PALETTE.crossphase.white,
                      border: `1px solid ${PALETTE.crossphase.seam}`,
                      borderRadius: '3px',
                    }}
                  >
                    {view3D ? t(lang, 'roster.viewSplash') : t(lang, 'roster.inspect3d')}
                  </button>
                )}
              </div>

              {/* Hero Detail Tabs */}
              <div className="p-5 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display" style={{ fontSize: 'clamp(26px, 3.2vh, 34px)' }}>
                      {selected.name}
                    </h2>
                    <p style={{ fontSize: '15px', color: PALETTE.axiom.slateMid }}>
                      {selected.title}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <FactionBadge faction={selected.faction} />
                      <DomainBadge domain={selected.domain} />
                      <RoleBadge role={selected.role} />
                    </div>
                  </div>

                  {isUnlocked && heroProg ? (
                    <div
                      className="px-3 py-1.5 font-mono-num font-semibold"
                      style={{
                        fontSize: '14px',
                        backgroundColor: isAxiom ? PALETTE.axiom.porcelainMuted : PALETTE.rite.inkDeep,
                        color: isAxiom ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
                        borderRadius: '4px',
                      }}
                    >
                      Lv.{heroProg.level}/{heroProg.levelCap}
                    </div>
                  ) : (
                    <div
                      className="px-3 py-1.5 font-semibold"
                      style={{
                        fontSize: '14px',
                        backgroundColor: PALETTE.axiom.porcelainMuted,
                        color: PALETTE.axiom.slateMid,
                        borderRadius: '4px',
                      }}
                    >
                      Terbuka via Cerita (Stage {selected.unlockStage ?? 1})
                    </div>
                  )}
                </div>

                {/* 4 Hero Tabs: Overview / Skills / Build / Story */}
                <div
                  className="flex flex-wrap gap-2 pb-3"
                  style={{ borderBottom: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}` }}
                >
                  {(['overview', 'skills', 'build', 'story'] as const).map((tabKey) => {
                    const active = detailTab === tabKey;
                    return (
                      <button
                        key={tabKey}
                        type="button"
                        onClick={() => setDetailTab(tabKey)}
                        className="tap-target px-4 py-2 font-semibold"
                        style={{
                          fontSize: '14px',
                          backgroundColor: active
                            ? isAxiom
                              ? PALETTE.axiom.graphite
                              : PALETTE.rite.ink
                            : 'transparent',
                          color: active
                            ? PALETTE.crossphase.white
                            : isAxiom
                              ? PALETTE.axiom.graphite
                              : PALETTE.rite.ink,
                          borderRadius: '3px',
                        }}
                      >
                        {t(lang, `roster.${tabKey}`)}
                      </button>
                    );
                  })}
                </div>

                {detailTab === 'overview' && (
                  <div className="space-y-5">
                    <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {(
                        [
                          ['HP', selected.stats.hp, STAT_MAX.hp],
                          ['ATK', selected.stats.atk, STAT_MAX.atk],
                          ['DEF', selected.stats.def, STAT_MAX.def],
                          ['SPD', selected.stats.spd, STAT_MAX.spd],
                        ] as const
                      ).map(([label, val, max]) => (
                        <div key={label}>
                          <div className="flex items-baseline justify-between">
                            <span className="font-semibold" style={{ fontSize: '14px' }}>
                              {label}
                            </span>
                            <span className="font-mono-num font-semibold" style={{ fontSize: '16px' }}>
                              {val}
                            </span>
                          </div>
                          <div
                            className="mt-1.5 h-2 w-full"
                            style={{ backgroundColor: 'rgba(38, 42, 46, 0.16)', borderRadius: '2px' }}
                          >
                            <div
                              className="h-full"
                              style={{
                                width: `${Math.min(100, Math.round((val / max) * 100))}%`,
                                backgroundColor: isAxiom ? PALETTE.axiom.teal : PALETTE.rite.oxblood,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </section>

                    <div className="flex flex-wrap gap-6 font-mono-num" style={{ fontSize: '14px' }}>
                      <span>Crit Rate: {Math.round(selected.stats.critRate * 100)}%</span>
                      <span>Crit DMG: {Math.round(selected.stats.critDmg * 100)}%</span>
                      <span>Effect Hit: {Math.round(selected.stats.effectHit * 100)}%</span>
                      <span>Effect RES: {Math.round(selected.stats.effectRes * 100)}%</span>
                    </div>

                    <p className="leading-relaxed" style={{ fontSize: '15px' }}>
                      {selected.identity}
                    </p>
                  </div>
                )}

                {detailTab === 'skills' && (
                  <section className="space-y-4">
                    {selected.passiveName && (
                      <div>
                        <div className="font-semibold" style={{ fontSize: '16px' }}>
                          Passive: {selected.passiveName}
                        </div>
                        <p className="mt-0.5 leading-relaxed" style={{ fontSize: '15px' }}>
                          {selected.passiveDescription}
                        </p>
                      </div>
                    )}
                    {(['basic', 'skill', 'ultimate'] as const).map((kind) => {
                      const sk = selected.skills[kind];
                      return (
                        <div key={sk.id}>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold" style={{ fontSize: '16px' }}>
                              {sk.name}
                            </span>
                            <span
                              className="uppercase font-semibold"
                              style={{
                                fontSize: '13px',
                                color: isAxiom ? PALETTE.axiom.teal : PALETTE.rite.oxblood,
                              }}
                            >
                              {kind}
                            </span>
                          </div>
                          <p className="mt-0.5 leading-relaxed" style={{ fontSize: '15px' }}>
                            {sk.description}
                          </p>
                        </div>
                      );
                    })}
                  </section>
                )}

                {detailTab === 'build' && heroProg && upgradeTree && (
                  <section className="space-y-5">
                    {/* Level & Cap */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-mono-num font-bold" style={{ fontSize: '16px' }}>
                          Level {heroProg.level} / {heroProg.levelCap}
                        </div>
                        <div style={{ fontSize: '13px', color: PALETTE.axiom.slateMid }}>
                          XP: {heroProg.xp} / {xpRequiredForNextLevel(heroProg.level)} (+4% HP/ATK/DEF per level)
                        </div>
                      </div>
                      {levelCapCost !== null && onUpgradeLevelCap && (
                        <button
                          type="button"
                          disabled={!canUpgradeCap}
                          onClick={() => {
                            soundEngine.playAxiomClick();
                            onUpgradeLevelCap(selected.id);
                          }}
                          className="tap-target px-4 py-2 font-semibold"
                          style={{
                            fontSize: '14px',
                            backgroundColor: canUpgradeCap
                              ? PALETTE.axiom.teal
                              : PALETTE.axiom.porcelainMuted,
                            color: canUpgradeCap ? PALETTE.crossphase.white : PALETTE.axiom.slateMid,
                            borderRadius: '3px',
                          }}
                        >
                          {t(lang, 'roster.upgradeCap')} ({levelCapCost} Shards)
                        </button>
                      )}
                    </div>

                    {/* Tuning (Lv 5+) */}
                    <div className="space-y-2">
                      <div className="font-semibold" style={{ fontSize: '15px' }}>
                        Tuning (Terbuka di Lv.{TUNING_UNLOCK_LEVEL})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(['spd', 'atk', 'eff_res'] as const).map((choice) => {
                          const active = heroProg.statTuning === choice;
                          const locked = heroProg.level < TUNING_UNLOCK_LEVEL;
                          return (
                            <button
                              key={choice}
                              type="button"
                              disabled={locked || !onUpdateHeroBuild}
                              onClick={() => {
                                soundEngine.playAxiomClick();
                                onUpdateHeroBuild?.(selected.id, { statTuning: choice });
                              }}
                              className="tap-target px-3.5 py-2 font-semibold"
                              style={{
                                fontSize: '13px',
                                backgroundColor: active
                                  ? PALETTE.axiom.cobalt
                                  : PALETTE.axiom.porcelainMuted,
                                color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                                opacity: locked ? 0.5 : 1,
                                borderRadius: '3px',
                              }}
                            >
                              {STAT_TUNING_OPTIONS[choice].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Focus Branch (Lv 10+) */}
                    <div className="space-y-2">
                      <div className="font-semibold" style={{ fontSize: '15px' }}>
                        Focus Skill (Terbuka di Lv.{FOCUS_UNLOCK_LEVEL})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {upgradeTree.skillBranches.map((branch) => {
                          const active = heroProg.skillBranch === branch.choice;
                          const locked = heroProg.level < FOCUS_UNLOCK_LEVEL;
                          return (
                            <button
                              key={branch.choice}
                              type="button"
                              disabled={locked || !onUpdateHeroBuild}
                              onClick={() => {
                                soundEngine.playRiteClick();
                                onUpdateHeroBuild?.(selected.id, { skillBranch: branch.choice });
                              }}
                              className="tap-target p-3 text-left"
                              style={{
                                backgroundColor: active
                                  ? PALETTE.rite.ink
                                  : PALETTE.axiom.porcelainMuted,
                                color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                                border: `1px solid ${active ? PALETTE.crossphase.seam : PALETTE.axiom.hairline}`,
                                opacity: locked ? 0.55 : 1,
                                borderRadius: '4px',
                              }}
                            >
                              <div className="font-semibold" style={{ fontSize: '14px' }}>
                                {branch.label}
                              </div>
                              <div style={{ fontSize: '13px', opacity: 0.85 }}>
                                {branch.description}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Ultimate Overdrive (Lv 15 + 150 Shards) */}
                    <div className="space-y-2">
                      <div className="font-semibold" style={{ fontSize: '15px' }}>
                        Overdrive: {upgradeTree.ultOverdrive.label} (Lv.{OVERDRIVE_UNLOCK_LEVEL} + {OVERDRIVE_UNLOCK_COST} Shards)
                      </div>
                      <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                        {upgradeTree.ultOverdrive.description}
                      </p>
                      {heroProg.ultOverdriveUnlocked ? (
                        <span
                          className="inline-block px-3 py-1 font-semibold"
                          style={{
                            fontSize: '13px',
                            backgroundColor: PALETTE.axiom.teal,
                            color: PALETTE.crossphase.white,
                            borderRadius: '3px',
                          }}
                        >
                          Overdrive Aktif Permanen
                        </span>
                      ) : (
                        onUnlockOverdrive && (
                          <button
                            type="button"
                            disabled={!canUnlockOverdrive}
                            onClick={() => {
                              soundEngine.playSeamWipe();
                              onUnlockOverdrive(selected.id);
                            }}
                            className="tap-target px-4 py-2 font-semibold"
                            style={{
                              fontSize: '14px',
                              backgroundColor: canUnlockOverdrive
                                ? PALETTE.rite.oxblood
                                : PALETTE.axiom.porcelainMuted,
                              color: canUnlockOverdrive
                                ? PALETTE.crossphase.white
                                : PALETTE.axiom.slateMid,
                              borderRadius: '3px',
                            }}
                          >
                            {t(lang, 'roster.unlockOverdrive')} ({OVERDRIVE_UNLOCK_COST} Shards)
                          </button>
                        )
                      )}
                    </div>
                  </section>
                )}

                {detailTab === 'story' && (
                  <div className="space-y-4">
                    <p className="italic" style={{ fontSize: '18px' }}>
                      "{dossier?.quote ?? selected.identity}"
                    </p>
                    <p className="leading-relaxed" style={{ fontSize: '15px' }}>
                      {dossier?.background ?? selected.identity}
                    </p>
                    {dossier && (
                      <div
                        className="pt-4 space-y-2.5"
                        style={{ borderTop: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}` }}
                      >
                        <p style={{ fontSize: '15px' }}>
                          <strong>Afiliasi:</strong> {dossier.affiliation}
                        </p>
                        <p style={{ fontSize: '15px' }}>
                          <strong>Senjata:</strong> {dossier.weaponName}
                        </p>
                        <p style={{ fontSize: '15px' }}>
                          <strong>Dorongan:</strong> {dossier.motivation}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      ) : (
        /* Archive Section: Bestiary / Glossary / Story Log */
        <div
          className="flex flex-1 min-h-0 flex-col overflow-hidden"
          style={{ backgroundColor: PALETTE.axiom.porcelain, color: PALETTE.axiom.graphite }}
        >
          <div
            className="flex shrink-0 gap-2 px-5 py-3"
            style={{ borderBottom: `1px solid ${PALETTE.axiom.hairline}` }}
          >
            {(['bestiary', 'glossary', 'story'] as const).map((tabKey) => {
              const active = archiveTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setArchiveTab(tabKey)}
                  className="tap-target px-4 py-2 font-semibold"
                  style={{
                    fontSize: '14px',
                    backgroundColor: active ? PALETTE.axiom.graphite : 'transparent',
                    color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                    borderRadius: '3px',
                  }}
                >
                  {tabKey === 'bestiary'
                    ? t(lang, 'archive.bestiary')
                    : tabKey === 'glossary'
                      ? t(lang, 'archive.glossary')
                      : t(lang, 'archive.storyLog')}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
            {archiveTab === 'bestiary' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ENEMY_LIST.map((enemy) => (
                  <article
                    key={enemy.id}
                    className="p-4 space-y-2"
                    style={{
                      backgroundColor: PALETTE.axiom.porcelainWarm,
                      borderLeft: `3px solid ${
                        enemy.combatantKind === 'boss'
                          ? PALETTE.rite.oxblood
                          : enemy.faction === 'axiom'
                            ? PALETTE.axiom.teal
                            : PALETTE.rite.bronze
                      }`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display" style={{ fontSize: '18px' }}>
                        {enemy.name}
                      </h3>
                      <DomainBadge domain={enemy.domain} compact />
                    </div>
                    <div className="font-mono-num" style={{ fontSize: '13px', color: PALETTE.axiom.slateMid }}>
                      HP {enemy.stats.hp} | ATK {enemy.stats.atk} | DEF {enemy.stats.def} | SPD {enemy.stats.spd}
                    </div>
                    <p style={{ fontSize: '14px' }}>{enemy.skills.skill.description}</p>
                  </article>
                ))}
              </div>
            )}

            {archiveTab === 'glossary' && (
              <div className="space-y-4 max-w-3xl">
                {ARCHIVE_GLOSSARY.map((entry) => (
                  <article
                    key={entry.termId}
                    className="p-4 space-y-1"
                    style={{
                      backgroundColor: PALETTE.axiom.porcelainWarm,
                      borderLeft: `3px solid ${PALETTE.axiom.cobalt}`,
                    }}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display" style={{ fontSize: '18px' }}>
                        {entry.termId}
                      </h3>
                      <span style={{ fontSize: '13px', color: PALETTE.axiom.slateMid }}>
                        {entry.termEn}
                      </span>
                    </div>
                    <p style={{ fontSize: '14px', lineHeight: 1.5 }}>{entry.desc}</p>
                  </article>
                ))}
              </div>
            )}

            {archiveTab === 'story' && (
              <div className="space-y-3 max-w-3xl">
                {STAGES.map((stage) => {
                  const cleared = (saveData.clearedStages[stage.stageNumber] ?? 0) > 0;
                  const pack = STAGE_DIALOGUES[stage.stageNumber];
                  return (
                    <article
                      key={stage.stageNumber}
                      className="p-4 space-y-1"
                      style={{
                        backgroundColor: PALETTE.axiom.porcelainWarm,
                        borderLeft: `3px solid ${cleared ? PALETTE.axiom.teal : PALETTE.axiom.hairline}`,
                        opacity: cleared || stage.stageNumber === 1 ? 1 : 0.65,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display" style={{ fontSize: '17px' }}>
                          Stage {stage.stageNumber}: {stage.name}
                        </h3>
                        <span className="font-mono-num" style={{ fontSize: '13px' }}>
                          {cleared ? `${'★'.repeat(saveData.stageStars[stage.stageNumber] ?? 1)}` : 'Belum selesai'}
                        </span>
                      </div>
                      <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                        {cleared || stage.stageNumber === 1
                          ? pack?.synopsis ?? stage.subtitle
                          : 'Selesaikan stage sebelumnya untuk membuka catatan ini.'}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
