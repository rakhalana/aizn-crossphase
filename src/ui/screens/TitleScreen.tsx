import { useEffect, useMemo, useRef } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  filterReleasedSquad,
  filterReleasedStages,
  getContentGate,
} from '../../config/contentGate';
import { getCharacterById } from '../../data/characters';
import { PALETTE } from '../../data/palette';
import { STAGES } from '../../data/stages';
import type { UnitState } from '../../engine/types';
import { ArenaScene } from '../../scene/ArenaScene';
import { preload3DAvatars } from '../../scene/AvatarRenderer';
import type { GameSettings, SaveData } from '../../storage/saveStore';
import { SettingsIcon, ShardIcon } from '../icons/GameIcons';

interface TitleScreenProps {
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onOpenCampaign: () => void;
  onOpenLocalDraft: () => void;
  onStartQuickSkirmish: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
}

const DEFAULT_SHOWCASE_IDS = ['kaelen', 'sera', 'lyra', 'dante'];

function buildShowcaseUnits(ids: string[]): UnitState[] {
  return ids.slice(0, 4).map((id, slotIndex) => {
    const def = getCharacterById(id);
    return {
      unitId: `showcase_${slotIndex}_${def.id}`,
      characterId: def.id,
      combatantKind: def.combatantKind,
      name: def.name,
      team: 'teamA',
      slotIndex,
      faction: def.faction,
      domain: def.domain,
      role: def.role,
      passiveId: def.passiveId,
      turnCounter: 0,
      maxHp: def.stats.hp,
      hp: def.stats.hp,
      shield: 0,
      shieldTurns: 0,
      atk: def.stats.atk,
      def: def.stats.def,
      spd: def.stats.spd,
      critRate: def.stats.critRate,
      critDmg: def.stats.critDmg,
      effectHit: def.stats.effectHit,
      effectRes: def.stats.effectRes,
      energy: 0,
      currentAV: 100,
      alive: true,
      strain: 0,
      stagger: 0,
      staggerMax: 0,
      statuses: [],
      upgradeModifier: {},
    };
  });
}

/**
 * Title Screen (C0 Pylon 3 Overlook at Warm-Blue Dusk, hud-language.md):
 * - > 75% open full-bleed 3D canvas framing the 4 starter VRM heroes and Severed Pylon 3.
 * - Top bar contains ONLY Shards count and Settings button (zero build tags or formula footers).
 * - Bottom-left clean Marcellus wordmark + Crossphase seam + primary navigation.
 */
export function TitleScreen({
  saveData,
  contentGate,
  onOpenCampaign,
  onOpenLocalDraft,
  onStartQuickSkirmish,
  onOpenCodex,
  onOpenSettings,
}: TitleScreenProps) {
  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ArenaScene | null>(null);

  const showcaseUnits = useMemo(() => {
    const rawIds =
      saveData.lastAiSquadIds.length === 4 ? saveData.lastAiSquadIds : DEFAULT_SHOWCASE_IDS;
    return buildShowcaseUnits(filterReleasedSquad(rawIds, gate));
  }, [saveData.lastAiSquadIds, gate]);

  const visibleStages = useMemo(() => filterReleasedStages(STAGES, gate), [gate]);

  const clearedCount = useMemo(
    () =>
      visibleStages.filter((s) => (saveData.clearedStages[s.stageNumber] ?? 0) > 0).length,
    [saveData.clearedStages, visibleStages],
  );

  // Pre-warm Stage 1 offscreen 3D bust portraits in background
  useEffect(() => {
    preload3DAvatars([
      'kaelen',
      'sera',
      'lyra',
      'dante',
      'enemy_rail_hound',
      'enemy_choir_stigmatist',
    ]);
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const scene = new ArenaScene(container, {}, saveData.settings.quality, 'title');
    sceneRef.current = scene;
    scene.syncUnits(showcaseUnits, null);
    scene.setShowcaseMode();

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [showcaseUnits, saveData.settings.quality]);

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Full-bleed C0 Pylon 3 Overlook 3D Canvas */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* Subtle left-edge dusk legibility scrim leaving > 80% canvas clear */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'linear-gradient(100deg, rgba(16,15,26,0.82) 0%, rgba(16,15,26,0.38) 36%, rgba(16,15,26,0) 62%)',
        }}
      />

      {/* Frameless Top-Right Indicators: Shards & Settings ONLY (zero boxed cards) */}
      <header className="relative z-20 flex items-center justify-end gap-2 lg:gap-4 px-4 py-2.5 lg:px-8 lg:py-5">
        <div
          className="hud-text-shadow inline-flex items-center gap-2 px-2.5 font-mono-num font-semibold"
          style={{ fontSize: '15px', minHeight: '44px', color: PALETTE.crossphase.white }}
          aria-label={`${saveData.shards} Shards`}
        >
          <ShardIcon size={18} color={PALETTE.rite.bronzeLight} />
          <span>{saveData.shards}</span>
        </div>

        <span
          className="block h-4 w-px"
          style={{ backgroundColor: 'rgba(207, 198, 240, 0.30)' }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={() => {
            soundEngine.playAxiomClick();
            onOpenSettings();
          }}
          className="tap-target hud-text-shadow inline-flex items-center gap-2 px-3 font-semibold opacity-90 hover:opacity-100 transition-opacity"
          style={{ fontSize: '15px', color: PALETTE.crossphase.white }}
        >
          <SettingsIcon size={18} color={PALETTE.crossphase.seam} />
          <span>Settings</span>
        </button>
      </header>

      {/* Bottom-Left Wordmark & Frameless Editorial Navigation */}
      <main className="relative z-20 flex h-[calc(100%-64px)] lg:h-[calc(100%-84px)] flex-col justify-end px-6 pb-5 lg:px-14 lg:pb-12">
        <div className="max-w-md">
          {saveData.zeroMeridianEmblem && (
            <div
              className="mb-1.5 inline-flex items-center gap-2 pl-2.5 font-semibold uppercase tracking-wider hud-text-shadow"
              style={{
                fontSize: 'clamp(13px, 1.5vh, 14px)',
                color: PALETTE.rite.bronzeLight,
                borderLeft: `3px solid ${PALETTE.rite.bronzeLight}`,
              }}
            >
              Zero-Meridian Emblem
            </div>
          )}

          <h1
            className="font-display tracking-wider"
            style={{
              fontSize: 'clamp(32px, 6.2vh, 64px)',
              lineHeight: 1.0,
              color: PALETTE.crossphase.white,
              textShadow: '0 4px 22px rgba(14, 13, 22, 0.85)',
            }}
          >
            AIZN ZERO
          </h1>

          {/* Crossphase Pale Seam Hairline */}
          <div className="my-1.5 lg:my-2.5 flex items-center gap-3">
            <span
              className="block"
              style={{ width: '76px', height: '2px', backgroundColor: PALETTE.crossphase.seam }}
            />
            <span
              className="font-display uppercase tracking-[0.22em] hud-text-shadow"
              style={{ fontSize: 'clamp(15px, 2.2vh, 22px)', color: PALETTE.crossphase.seam }}
            >
              Crossphase
            </span>
          </div>

          <p
            className="mb-3 lg:mb-6 max-w-[270px] lg:max-w-md hud-text-shadow"
            style={{
              fontSize: 'clamp(14px, 1.8vh, 17px)',
              color: 'rgba(244, 240, 232, 0.88)',
            }}
          >
            {clearedCount > 0
              ? `Campaign Progress: ${clearedCount} of ${visibleStages.length} ${
                  visibleStages.length === 1 ? 'District' : 'Districts'
                } Cleared`
              : 'Where Axiom precision meets Rite liturgy across the severed canal.'}
          </p>

          {/* Frameless Editorial Navigation List (zero stacked web-card boxes) */}
          <nav aria-label="Main Menu" className="flex flex-col items-start gap-0.5 lg:gap-1.5 max-w-xs">
            <button
              type="button"
              onClick={() => {
                soundEngine.playSeamWipe();
                onOpenCampaign();
              }}
              className="tap-target title-editorial-btn group relative w-full pl-5 pr-6 py-2 lg:py-3 text-left font-display flex items-center justify-between"
              style={{
                fontSize: 'clamp(19px, 2.5vh, 25px)',
                color: PALETTE.crossphase.white,
                background:
                  'linear-gradient(90deg, rgba(47, 143, 131, 0.34) 0%, rgba(47, 143, 131, 0.12) 60%, rgba(20, 19, 30, 0) 100%)',
                borderLeft: `4px solid ${PALETTE.axiom.tealLight}`,
              }}
            >
              <span className="hud-text-shadow">
                {clearedCount > 0 ? 'Continue Campaign' : 'Start Campaign'}
              </span>
              <span
                className="font-ui font-semibold uppercase tracking-widest hud-text-shadow"
                style={{ fontSize: '14px', color: PALETTE.crossphase.seam }}
              >
                Play
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playRiteClick();
                onOpenCodex();
              }}
              className="tap-target title-editorial-btn w-full pl-5 pr-4 py-1.5 text-left font-semibold flex items-center gap-3 opacity-90 hover:opacity-100"
              style={{
                fontSize: 'clamp(15px, 1.9vh, 18px)',
                color: PALETTE.crossphase.white,
                borderLeft: `2px solid ${PALETTE.rite.bronzeLight}`,
              }}
            >
              <span className="hud-text-shadow">Codex</span>
            </button>

            {gate.allowLocalDraft && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  onOpenLocalDraft();
                }}
                className="tap-target title-editorial-btn w-full pl-5 pr-4 py-1.5 text-left font-semibold flex items-center gap-3 opacity-88 hover:opacity-100"
                style={{
                  fontSize: 'clamp(15px, 1.9vh, 18px)',
                  color: PALETTE.crossphase.white,
                  borderLeft: `2px solid ${PALETTE.crossphase.seam}`,
                }}
              >
                <span className="hud-text-shadow">Local Draft</span>
              </button>
            )}

            {gate.allowQuickSkirmish && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAxiomClick();
                  onStartQuickSkirmish();
                }}
                className="tap-target title-editorial-btn w-full pl-5 pr-4 py-1.5 text-left font-semibold flex items-center gap-3 opacity-82 hover:opacity-100"
                style={{
                  fontSize: 'clamp(14px, 1.75vh, 16px)',
                  color: PALETTE.crossphase.seam,
                  borderLeft: '2px solid rgba(207, 198, 240, 0.40)',
                }}
              >
                <span className="hud-text-shadow">Quick Skirmish</span>
              </button>
            )}
          </nav>
        </div>
      </main>
    </div>
  );
}
