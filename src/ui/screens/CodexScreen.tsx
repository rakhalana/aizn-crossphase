import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  filterReleasedHeroes,
  getContentGate,
} from '../../config/contentGate';
import { CHARACTER_LIST } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { CHARACTER_DOSSIERS } from '../../data/dossiers';
import { PALETTE } from '../../data/palette';
import { CHARACTER_UPGRADE_TREES } from '../../data/upgrades';
import type { Faction } from '../../engine/types';
import { getCharacterAvatarDataUrl } from '../../scene/AvatarRenderer';
import type { SaveData } from '../../storage/saveStore';
import { CharacterPreview3D } from '../components/CharacterPreview3D';
import { DomainBadge, FactionBadge, RoleBadge } from '../components/TacticalBadges';
import { useAvatarSync } from '../hooks/useLiveAvatar';
import { ShardIcon } from '../icons/GameIcons';

interface CodexScreenProps {
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onBack: () => void;
}

const STAT_MAX = { hp: 1400, atk: 340, def: 300, spd: 130 };

/**
 * Editorial Character Codex Dossier (Tier 3 Complete Reference, hud-language.md):
 * - 2-column archive (flat layout, nesting depth <= 1 bordered surface).
 * - Axiom dossiers render on crisp Porcelain (#E9E7DF); Rite dossiers on warm Vellum (#EFE8DA).
 * - Full Tier 3 numbers, live 3D VRM turntable, Field Modules, and Lore Archive.
 */
export function CodexScreen({
  saveData,
  contentGate,
  onBack,
}: CodexScreenProps) {
  useAvatarSync();

  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const visibleCharacters = useMemo(
    () => filterReleasedHeroes(CHARACTER_LIST, gate),
    [gate],
  );

  const [filter, setFilter] = useState<'all' | Faction>('all');
  const [selectedId, setSelectedId] = useState<string>(
    visibleCharacters[0]?.id ?? CHARACTER_LIST[0].id,
  );
  const [detailTab, setDetailTab] = useState<'combat' | 'dossier'>('combat');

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

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Top Bar */}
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
            Back
          </button>
          <h1 className="font-display" style={{ fontSize: 'clamp(18px, 2.3vh, 24px)' }}>
            Character Codex
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'axiom', 'rite'] as const).map((tab) => {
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
                className="tap-target px-3.5 py-2 font-semibold capitalize"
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
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 font-mono-num font-semibold"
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

      {/* 2-Column Editorial Archive */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Column 1: Roster Index */}
        <nav
          aria-label="Character Index"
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
                      fontSize: 'clamp(13px, 1.5vh, 14px)',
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

        {/* Column 2: Editorial Dossier Sheet (Porcelain for Axiom / Vellum for Rite) */}
        <main
          className="flex-1 min-w-0 overflow-y-auto"
          style={{
            backgroundColor: isAxiom ? PALETTE.axiom.porcelain : PALETTE.rite.vellum,
            color: isAxiom ? PALETTE.axiom.graphite : PALETTE.rite.ink,
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] min-h-full">
            {/* Live 3D Turntable Pane */}
            <div
              className="relative min-h-[280px] lg:min-h-full"
              style={{
                borderRight: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}`,
              }}
            >
              <CharacterPreview3D characterId={selected.id} quality={saveData.settings.quality} />
            </div>

            {/* Flat Editorial Details (Nesting Depth <= 1) */}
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

              {/* Clean Section Tabs */}
              <div
                className="flex gap-2 pb-3"
                style={{ borderBottom: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}` }}
              >
                {(['combat', 'dossier'] as const).map((t) => {
                  const active = detailTab === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDetailTab(t)}
                      className="tap-target px-4 py-2 font-semibold"
                      style={{
                        fontSize: '15px',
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
                      {t === 'combat' ? 'Combat Kit & Numbers' : 'Archive Dossier'}
                    </button>
                  );
                })}
              </div>

              {detailTab === 'combat' ? (
                <div className="space-y-6">
                  {/* Tier 3 Full Base Numbers */}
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

                  {/* Passive + 3 Skills */}
                  <section
                    className="pt-4 space-y-4"
                    style={{ borderTop: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}` }}
                  >
                    {selected.passiveName && (
                      <div>
                        <div className="font-semibold" style={{ fontSize: '16px' }}>
                          Signature Passive: {selected.passiveName}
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
                                fontSize: 'clamp(13px, 1.5vh, 14px)',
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

                  {/* Field Modules */}
                  {upgradeTree && (
                    <section
                      className="pt-4 space-y-3"
                      style={{ borderTop: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}` }}
                    >
                      <h3 className="font-display" style={{ fontSize: '18px' }}>
                        Field Modules
                      </h3>
                      {upgradeTree.skillBranches.map((b) => (
                        <div key={b.choice}>
                          <div className="font-semibold" style={{ fontSize: '15px' }}>
                            {b.label}
                          </div>
                          <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                            {b.description}
                          </p>
                        </div>
                      ))}
                      <div>
                        <div className="font-semibold" style={{ fontSize: '15px' }}>
                          {upgradeTree.ultOverdrive.label} (Ultimate)
                        </div>
                        <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                          {upgradeTree.ultOverdrive.description}
                        </p>
                      </div>
                    </section>
                  )}
                </div>
              ) : (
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
                        <strong>Origin:</strong> {dossier.affiliation}
                      </p>
                      <p style={{ fontSize: '15px' }}>
                        <strong>Signature Armament:</strong> {dossier.weaponName}
                      </p>
                      <p style={{ fontSize: '15px' }}>
                        <strong>Drive:</strong> {dossier.motivation}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
