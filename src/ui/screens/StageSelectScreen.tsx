import { useMemo, useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { CHARACTERS_BY_ID } from '../../data/characters';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import { STAGES } from '../../data/stages';
import type { SaveData } from '../../storage/saveStore';
import { ShardIcon } from '../icons/GameIcons';

interface StageSelectScreenProps {
  saveData: SaveData;
  onSelectStage: (stageNumber: number) => void;
  onOpenCodex: () => void;
  onBack: () => void;
}

/**
 * Illustrated SVG node coordinates across the Zero-Meridian Map split by Cinder Canal.
 * North-west bank: Axiom districts; South-east bank: Rite parishes; Center: Severed Meridian.
 */
const MAP_NODES: Record<number, { x: number; y: number; district: string; bank: 'axiom' | 'rite' | 'seam' }> = {
  1: { x: 145, y: 150, district: 'Calibration Yard', bank: 'axiom' },
  2: { x: 255, y: 315, district: 'St. Jude Cloister', bank: 'rite' },
  3: { x: 385, y: 370, district: 'Tribunal Court', bank: 'rite' },
  4: { x: 350, y: 130, district: 'Relay Overpass', bank: 'axiom' },
  5: { x: 525, y: 345, district: 'Effigy Gallery', bank: 'rite' },
  6: { x: 560, y: 145, district: 'Artillery Quay', bank: 'axiom' },
  7: { x: 690, y: 245, district: 'Severed Locks', bank: 'seam' },
  8: { x: 825, y: 215, district: 'Zero-Meridian Core', bank: 'seam' },
};

/**
 * Zero-Meridian City Map Stage Select (hud-language.md & REQ-INFO-005):
 * - Illustrated SVG canal map linking all 8 stages across Axiom north & Rite south banks.
 * - Single clean right-hand Mission Sheet (zero "Scale 80%", "W1: 3", or "4 AP" raw jargon).
 */
export function StageSelectScreen({
  saveData,
  onSelectStage,
  onOpenCodex,
  onBack,
}: StageSelectScreenProps) {
  const highestUnlocked = useMemo(() => {
    let maxStage = 1;
    for (const s of STAGES) {
      if ((saveData.clearedStages[s.stageNumber] ?? 0) > 0) {
        maxStage = Math.max(maxStage, Math.min(STAGES.length, s.stageNumber + 1));
      }
    }
    return maxStage;
  }, [saveData.clearedStages]);

  const [selectedNumber, setSelectedNumber] = useState<number>(highestUnlocked);
  const selectedStage =
    STAGES.find((s) => s.stageNumber === selectedNumber) ?? STAGES[0];
  const selectedClears = saveData.clearedStages[selectedStage.stageNumber] ?? 0;
  const isSelectedUnlocked = selectedStage.stageNumber <= highestUnlocked;
  const unlockChar = selectedStage.firstClearUnlockId
    ? CHARACTERS_BY_ID[selectedStage.firstClearUnlockId]
    : null;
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

            {/* Route Connections Between Stages */}
            {STAGES.slice(0, -1).map((stage) => {
              const from = MAP_NODES[stage.stageNumber];
              const to = MAP_NODES[stage.stageNumber + 1];
              const unlocked = stage.stageNumber + 1 <= highestUnlocked;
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

            {/* Interactive 8 Stage Map Pins */}
            {STAGES.map((stage) => {
              const node = MAP_NODES[stage.stageNumber];
              const cleared = (saveData.clearedStages[stage.stageNumber] ?? 0) > 0;
              const unlocked = stage.stageNumber <= highestUnlocked;
              const isSelected = stage.stageNumber === selectedNumber;
              const isBoss = stage.stageNumber === 3 || stage.stageNumber === 6 || stage.stageNumber === 8;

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
                    {node.district}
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
                Stage {selectedStage.stageNumber} of {STAGES.length}
              </span>
              <span
                className="font-semibold"
                style={{
                  fontSize: '14px',
                  color: selectedClears > 0 ? PALETTE.semantic.success : PALETTE.axiom.slateMid,
                }}
              >
                {selectedClears > 0 ? 'Cleared' : isSelectedUnlocked ? 'Available' : 'Locked'}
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

              {selectedStage.stageNumber === 3 ||
              selectedStage.stageNumber === 6 ||
              selectedStage.stageNumber === 8 ? (
                <div className="flex items-center justify-between" style={{ fontSize: '15px' }}>
                  <span style={{ color: PALETTE.axiom.slateMid }}>Threat Class</span>
                  <span className="font-semibold" style={{ color: PALETTE.rite.oxblood }}>
                    {selectedStage.stageNumber === 8 ? 'Final Boss' : 'Boss Encounter'}
                  </span>
                </div>
              ) : null}

              <div className="flex items-center justify-between" style={{ fontSize: '15px' }}>
                <span style={{ color: PALETTE.axiom.slateMid }}>Reward</span>
                <span className="font-semibold">
                  {selectedClears === 0 && unlockChar
                    ? `Recruit ${getShortName(unlockChar.id, unlockChar.name)} + ${selectedStage.firstClearShards} Shards`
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
              {selectedStage.stageNumber === 3
                ? 'Malakor channels a squad-wide seal. Hold Hard CC ready to break his cast.'
                : selectedStage.stageNumber === 6
                  ? 'Siege Colossus raises an armored barrier while charging. Bring a shield breaker.'
                  : selectedStage.stageNumber === 8
                    ? 'Destroy flanking Relays to drop the Archon ward and trigger Cross-Phase breaks.'
                    : 'Prepare your four-person squad and select field modules at the Seam Safehouse before deploying.'}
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
              {isSelectedUnlocked ? 'Enter Seam Safehouse' : `Clear Stage ${selectedStage.stageNumber - 1} First`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
