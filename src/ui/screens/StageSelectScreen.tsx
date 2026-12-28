import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import {
  type ContentGateConfig,
  filterReleasedStages,
  getContentGate,
  isHeroReleased,
} from '../../config/contentGate';
import { CHARACTERS_BY_ID } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import { STAGES } from '../../data/stages';
import type { SaveData } from '../../storage/saveStore';
import { ShardIcon } from '../icons/GameIcons';

interface StageSelectScreenProps {
  saveData: SaveData;
  contentGate?: ContentGateConfig;
  onSelectStage: (stageNumber: number) => void;
  onOpenCodex: () => void;
  onBack: () => void;
}

/**
 * Illustrated SVG node coordinates across the Zero-Meridian Map split by Cinder Canal.
 * Node labels use each stage's canonical name from stages.ts (1 place = 1 name).
 */
const MAP_NODES: Record<number, { x: number; y: number; bank: 'axiom' | 'rite' | 'seam' }> = {
  1: { x: 105, y: 140, bank: 'axiom' },
  2: { x: 195, y: 215, bank: 'seam' },
  3: { x: 275, y: 275, bank: 'seam' },
  4: { x: 355, y: 145, bank: 'axiom' },
  5: { x: 435, y: 355, bank: 'rite' },
  6: { x: 515, y: 135, bank: 'axiom' },
  7: { x: 595, y: 345, bank: 'rite' },
  8: { x: 675, y: 155, bank: 'seam' },
  9: { x: 765, y: 240, bank: 'seam' },
  10: { x: 865, y: 215, bank: 'seam' },
};

/**
 * Zero-Meridian City Map Stage Select (hud-language.md & REQ-INFO-005):
 * - Illustrated SVG canal map showing only released stages via contentGate.
 * - Single clean right-hand Mission Sheet with unified stage and Safehouse names.
 */
export function StageSelectScreen({
  saveData,
  contentGate,
  onSelectStage,
  onOpenCodex,
  onBack,
}: StageSelectScreenProps) {
  const gate = useMemo(() => contentGate ?? getContentGate(), [contentGate]);
  const visibleStages = useMemo(() => filterReleasedStages(STAGES, gate), [gate]);

  const highestUnlocked = useMemo(() => {
    let maxStage = visibleStages[0]?.stageNumber ?? 1;
    const maxVisible = visibleStages[visibleStages.length - 1]?.stageNumber ?? 1;
    for (const s of visibleStages) {
      if ((saveData.clearedStages[s.stageNumber] ?? 0) > 0) {
        maxStage = Math.max(maxStage, Math.min(maxVisible, s.stageNumber + 1));
      }
    }
    return maxStage;
  }, [saveData.clearedStages, visibleStages]);

  const [selectedNumber, setSelectedNumber] = useState<number>(highestUnlocked);
  const selectedStage =
    visibleStages.find((s) => s.stageNumber === selectedNumber) ?? visibleStages[0] ?? STAGES[0];
  const selectedClears = saveData.clearedStages[selectedStage.stageNumber] ?? 0;
  const isSelectedUnlocked = selectedStage.stageNumber <= highestUnlocked;
  const unlockChars = (
    selectedStage.firstClearUnlockIds ??
    (selectedStage.firstClearUnlockId ? [selectedStage.firstClearUnlockId] : [])
  )
    .filter((id) => isHeroReleased(id, gate))
    .map((id) => CHARACTERS_BY_ID[id])
    .filter(Boolean);
  const selectedStars = saveData.stageStars[selectedStage.stageNumber] ?? 0;
  const waveCount = selectedStage.waves.length;

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      {/* Top Navigation Bar */}
      <header
        className="flex shrink-0 items-center justify-between gap-3 px-4 sm:px-6 py-3"
        style={{
          backgroundColor: PALETTE.rite.ink,
          borderBottom: `1px solid rgba(207, 198, 240, 0.24)`,
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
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
          <div className="min-w-0">
            <h1 className="font-display truncate" style={{ fontSize: 'clamp(18px, 2.3vh, 24px)' }}>
              Zero-Meridian Map
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-2 font-mono-num font-semibold"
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

          <button
            type="button"
            onClick={() => {
              soundEngine.playRiteClick();
              onOpenCodex();
            }}
            className="tap-target px-4 py-2 font-semibold"
            style={{
              fontSize: '14px',
              backgroundColor: PALETTE.rite.plumSurface,
              color: PALETTE.crossphase.white,
              border: `1px solid ${PALETTE.rite.bronze}`,
              borderRadius: '6px',
            }}
          >
            Codex
          </button>
        </div>
      </header>

      {/* Main Split: Illustrated Zero-Meridian Canal Map + Mission Briefing Sheet */}
      <div className="flex flex-1 min-h-0 flex-col md:flex-row overflow-hidden">
        {/* Left: Illustrated Zero-Meridian Canal Map */}
        <section
          className="relative flex-1 min-h-[200px] overflow-hidden p-3 sm:p-5 flex items-center justify-center"
          style={{ backgroundColor: '#212636' }}
        >
          <svg
            viewBox="0 0 960 460"
            className="h-full w-full max-h-[540px]"
            role="img"
            aria-label="Zero-Meridian District Map"
          >
            {/* Axiom North District Ground */}
            <path
              d="M 20 20 L 940 20 L 940 195 Q 680 175 460 220 Q 240 265 20 230 Z"
              fill="#D4D8D6"
              opacity="0.92"
            />
            {/* Rite South Parish Ground */}
            <path
              d="M 20 265 Q 240 300 460 255 Q 680 210 940 230 L 940 440 L 20 440 Z"
              fill="#DFD4C1"
              opacity="0.92"
            />
            {/* Cinder Canal Water Ribbon */}
            <path
              d="M 20 230 Q 240 265 460 220 Q 680 175 940 195 L 940 230 Q 680 210 460 255 Q 240 300 20 265 Z"
              fill="#465D73"
            />
            {/* Crossphase Seam Axis */}
            <path
              d="M 20 247 Q 240 282 460 237 Q 680 192 940 212"
              fill="none"
              stroke={PALETTE.crossphase.seam}
              strokeWidth="3"
              strokeDasharray="10 7"
            />

            {/* Subtle District Labels */}
            <text
              x="44"
              y="56"
              fill={PALETTE.axiom.graphite}
              fontSize="16"
              fontFamily="Barlow Semi Condensed, sans-serif"
              fontWeight="700"
              letterSpacing="2"
            >
              AXIOM NORTH SECTOR
            </text>
            <text
              x="44"
              y="420"
              fill={PALETTE.rite.oxblood}
              fontSize="16"
              fontFamily="Marcellus, serif"
              letterSpacing="2"
            >
              RITE SOUTH PARISHES
            </text>
            <text
              x="395"
              y="246"
              fill={PALETTE.crossphase.white}
              fontSize="14"
              fontFamily="Marcellus, serif"
              letterSpacing="3"
            >
              CINDER CANAL
            </text>

            {/* Route Connections Between Released Stages */}
            {visibleStages.slice(0, -1).map((stage, idx) => {
              const nextStage = visibleStages[idx + 1];
              const from = MAP_NODES[stage.stageNumber];
              const to = MAP_NODES[nextStage.stageNumber];
              const unlocked = nextStage.stageNumber <= highestUnlocked;
              return (
                <line
                  key={`link-${stage.stageNumber}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={unlocked ? PALETTE.axiom.cobalt : '#7E868E'}
                  strokeWidth={unlocked ? 3.5 : 2}
                  strokeDasharray={unlocked ? undefined : '6 6'}
                />
              );
            })}

            {/* Interactive Released Stage Map Pins */}
            {visibleStages.map((stage) => {
              const node = MAP_NODES[stage.stageNumber];
              const cleared = (saveData.clearedStages[stage.stageNumber] ?? 0) > 0;
              const unlocked = stage.stageNumber <= highestUnlocked;
              const isSelected = stage.stageNumber === selectedStage.stageNumber;
              const isBoss = stage.stageNumber === 5 || stage.stageNumber === 8 || stage.stageNumber === 10;

              const fill = !unlocked
                ? '#7E868E'
                : node.bank === 'axiom'
                  ? PALETTE.axiom.teal
                  : node.bank === 'rite'
                    ? PALETTE.rite.oxblood
                    : PALETTE.crossphase.seamDeep;

              return (
                <g
                  key={stage.stageNumber}
                  onClick={() => {
                    if (node.bank === 'axiom') soundEngine.playAxiomClick();
                    else soundEngine.playRiteClick();
                    setSelectedNumber(stage.stageNumber);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={isBoss ? 30 : 25}
                      fill="none"
                      stroke={PALETTE.crossphase.seam}
                      strokeWidth="3.5"
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isBoss ? 22 : 18}
                    fill={fill}
                    stroke={cleared ? PALETTE.rite.bronzeLight : PALETTE.crossphase.white}
                    strokeWidth={cleared ? 3 : 2}
                  />
                  <text
                    x={node.x}
                    y={node.y + 6}
                    textAnchor="middle"
                    fill={PALETTE.crossphase.white}
                    fontSize="16"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {stage.stageNumber}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + (isBoss ? 40 : 35)}
                    textAnchor="middle"
                    fill={PALETTE.rite.inkDeep}
                    fontSize="14"
                    fontFamily="Barlow Semi Condensed, sans-serif"
                    fontWeight="700"
                  >
                    {stage.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </section>

        {/* Right: Single Clean Mission Briefing Sheet (Nesting Depth <= 1) */}
        <aside
          className="w-full md:w-[360px] shrink-0 overflow-y-auto p-5 sm:p-6 flex flex-col justify-between surface-axiom-solid"
          style={{
            borderRadius: 0,
            borderLeft: `3px solid ${PALETTE.crossphase.seam}`,
          }}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-mono-num font-semibold uppercase"
                style={{ fontSize: '14px', color: PALETTE.axiom.teal }}
              >
                Stage {selectedStage.stageNumber} of {visibleStages.length}
              </span>
              <span
                className="font-semibold"
                style={{
                  fontSize: '14px',
                  color: selectedClears > 0 ? PALETTE.semantic.success : PALETTE.axiom.slateMid,
                }}
              >
                {selectedClears > 0
                  ? `Cleared ${'★'.repeat(selectedStars)}${'☆'.repeat(Math.max(0, 3 - selectedStars))}`
                  : isSelectedUnlocked
                    ? 'Available'
                    : 'Locked'}
              </span>
            </div>

            <div>
              <h2 className="font-display" style={{ fontSize: '26px', lineHeight: 1.15 }}>
                {selectedStage.name}
              </h2>
              <p className="mt-1.5" style={{ fontSize: '15px', color: PALETTE.axiom.slateMid }}>
                {selectedStage.subtitle}
              </p>
            </div>

            <div
              className="pt-4 space-y-2.5"
              style={{ borderTop: `1px solid ${PALETTE.axiom.hairline}` }}
            >
              <div className="flex items-center justify-between" style={{ fontSize: '15px' }}>
                <span style={{ color: PALETTE.axiom.slateMid }}>Engagement</span>
                <span className="font-semibold">
                  {waveCount === 1 ? '1 Wave' : `${waveCount} Waves`}
                </span>
              </div>

              {selectedStage.stageNumber === 5 ||
              selectedStage.stageNumber === 8 ||
              selectedStage.stageNumber === 10 ? (
                <div className="flex items-center justify-between" style={{ fontSize: '15px' }}>
                  <span style={{ color: PALETTE.axiom.slateMid }}>Threat Class</span>
                  <span className="font-semibold" style={{ color: PALETTE.rite.oxblood }}>
                    {selectedStage.stageNumber === 10 ? 'Final Boss' : 'Boss Encounter'}
                  </span>
                </div>
              ) : null}

              <div className="flex items-center justify-between" style={{ fontSize: '15px' }}>
                <span style={{ color: PALETTE.axiom.slateMid }}>Reward</span>
                <span className="font-semibold">
                  {selectedClears === 0 && unlockChars.length > 0
                    ? `Recruit ${unlockChars.map((c) => getShortName(c.id, c.name)).join(' & ')} + ${selectedStage.firstClearShards} Shards`
                    : `${selectedClears === 0 ? selectedStage.firstClearShards : selectedStage.repeatClearShards} Shards`}
                </span>
              </div>
            </div>

            <p
              className="pt-3 leading-relaxed"
              style={{
                fontSize: '15px',
                color: PALETTE.axiom.graphite,
                borderTop: `1px solid ${PALETTE.axiom.hairline}`,
              }}
            >
              {selectedStage.stageNumber === 2
                ? 'Bertahan 5 giliran melindungi evakuasi feri Kanal Cinder. Waspadai Effigy Husk ber-Cangkang Celah di giliran ke-3.'
                : selectedStage.stageNumber === 3
                  ? 'Gabungkan Vector Lock dan Rite Sigil untuk memicu Crossphase dan memecahkan Cangkang Celah.'
                  : selectedStage.stageNumber === 5
                    ? 'Malakor mengisi segel tim. Simpan Hard CC atau kuras Stagger Gauge untuk mematahkan cast-nya.'
                    : selectedStage.stageNumber === 8
                      ? 'Siege Colossus mengangkat perisai saat mengisi serangan. Bawa pemecah perisai.'
                      : selectedStage.stageNumber === 10
                        ? 'Hancurkan kedua Relay di sisi kiri-kanan lalu picu Crossphase untuk mematahkan Archon.'
                        : 'Siapkan regu campuran Axiom dan Rite di Safehouse sebelum bertempur.'}
            </p>
          </div>

          <div className="pt-5">
            <button
              type="button"
              disabled={!isSelectedUnlocked}
              onClick={() => {
                soundEngine.playSeamWipe();
                onSelectStage(selectedStage.stageNumber);
              }}
              className="tap-target w-full px-5 py-3.5 font-display transition-colors"
              style={{
                fontSize: '18px',
                backgroundColor: isSelectedUnlocked
                  ? PALETTE.axiom.cobalt
                  : PALETTE.axiom.porcelainMuted,
                color: isSelectedUnlocked ? PALETTE.crossphase.white : PALETTE.axiom.slateMid,
                borderRadius: '3px',
                cursor: isSelectedUnlocked ? 'pointer' : 'not-allowed',
              }}
            >
              {isSelectedUnlocked ? 'Enter Safehouse' : `Clear Stage ${selectedStage.stageNumber - 1} First`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
