import { type ContentGateConfig, getContentGate } from '../../config/contentGate';
import { getCombatantById } from '../../data/combatants';
import { getShortName } from '../../data/displayMeta';
import { PALETTE } from '../../data/palette';
import { getEffectiveAtk, getEffectiveEffectRes } from '../../engine/resolver';
import { getEffectiveSpd } from '../../engine/timeline';
import type { TeamResonanceKind, UnitState } from '../../engine/types';
import { useLiveAvatar } from '../hooks/useLiveAvatar';
import { DomainBadge, FactionBadge, RoleBadge, StatusPill } from './TacticalBadges';

interface InspectDrawerProps {
  unit: UnitState | null;
  teamResonance: TeamResonanceKind | null;
  showCombatNumbers?: boolean;
  contentGate?: ContentGateConfig;
  onClose: () => void;
}

const RESONANCE_PLAIN: Record<TeamResonanceKind, string> = {
  cross_phase: 'Cross-Phase: Mixed Axiom & Rite squad unlocks Fracture and Collapse.',
  axiom_overclock: 'Axiom Overclock: Higher speed and early Ultimate charge.',
  crimson_litany: 'Crimson Litany: Stronger status chance and extra opening SP.',
};

/**
 * Tier 2 On-Demand Inspect Drawer (REQ-INFO-006):
 * - Clean Dual-Dialect sheet (nesting depth <= 1).
 * - Shows readable tactical identity, active statuses, and skill overview by default.
 * - Raw numerical telemetry (HP/ATK/DEF/SPD/Crit/EffRES/AV) reveals ONLY when "Show combat numbers" is ON.
 */
export function InspectDrawer({
  unit,
  teamResonance,
  showCombatNumbers = true,
  contentGate,
  onClose,
}: InspectDrawerProps) {
  const avatar = useLiveAvatar(unit?.characterId ?? 'kaelen');
  if (!unit) return null;

  const gate = contentGate ?? getContentGate();

  const def = getCombatantById(unit.characterId);
  const isAxiom = unit.faction === 'axiom';
  const effAtk = getEffectiveAtk(unit);
  const effSpd = getEffectiveSpd(unit);
  const effRes = Math.round(getEffectiveEffectRes(unit) * 100);
  const hpPct = unit.maxHp > 0 ? Math.round((unit.hp / unit.maxHp) * 100) : 0;

  return (
    <aside
      aria-label={`Inspect ${unit.name}`}
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col ${
        isAxiom ? 'surface-axiom-solid' : 'surface-rite'
      }`}
      style={{
        borderRadius: 0,
        borderLeft: `3px solid ${isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronze}`,
      }}
    >
      {/* Header */}
      <div
        className="flex items-start justify-between gap-3 p-5"
        style={{
          borderBottom: `1px solid ${
            isAxiom ? PALETTE.axiom.hairline : 'rgba(207, 198, 240, 0.24)'
          }`,
        }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={avatar}
            alt={getShortName(unit.characterId, unit.name)}
            className="h-20 w-16 shrink-0 object-cover object-top"
            style={{
              backgroundColor: isAxiom ? PALETTE.axiom.porcelainMuted : PALETTE.rite.inkDeep,
              borderRadius: isAxiom ? '3px' : '8px',
            }}
          />
          <div className="min-w-0">
            <h2
              className={`${isAxiom ? 'font-ui font-bold' : 'font-display'} truncate`}
              style={{ fontSize: '20px' }}
            >
              {unit.name}
            </h2>
            <p
              className="truncate"
              style={{
                fontSize: '14px',
                color: isAxiom ? PALETTE.axiom.slateMid : PALETTE.crossphase.seam,
              }}
            >
              {def.title}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <FactionBadge faction={unit.faction} />
              <DomainBadge domain={unit.domain} />
              <RoleBadge role={unit.role} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="tap-target px-3.5 py-2 font-semibold"
          style={{
            fontSize: '14px',
            backgroundColor: isAxiom ? PALETTE.axiom.graphite : PALETTE.rite.plumSurface,
            color: PALETTE.crossphase.white,
            borderRadius: isAxiom ? '3px' : '6px',
          }}
        >
          Close
        </button>
      </div>

      {/* Body (Flat layout, nesting depth <= 1) */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {/* Vitality & Active Effects */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold" style={{ fontSize: '15px' }}>
              Vitality
            </span>
            <span className="font-mono-num font-semibold" style={{ fontSize: '14px' }}>
              {showCombatNumbers
                ? `${unit.hp} / ${unit.maxHp}${unit.shield > 0 ? ` (+${unit.shield})` : ''}`
                : unit.alive
                  ? unit.shield > 0
                    ? `${hpPct}% - Shielded`
                    : `${hpPct}%`
                  : 'Incapacitated'}
            </span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden"
            style={{
              backgroundColor: isAxiom ? 'rgba(38,42,46,0.16)' : 'rgba(244,240,232,0.16)',
              borderRadius: '2px',
            }}
          >
            <div
              className="h-full"
              style={{
                width: `${hpPct}%`,
                backgroundColor:
                  hpPct > 50
                    ? PALETTE.semantic.hpSafe
                    : hpPct > 25
                      ? PALETTE.semantic.hpCaution
                      : PALETTE.semantic.hpDanger,
              }}
            />
          </div>

          {unit.strain === 1 && (
            <div
              className="mt-2 inline-block px-2 py-0.5 font-semibold uppercase"
              style={{
                fontSize: '13px',
                backgroundColor: PALETTE.semantic.channelWarn,
                color: PALETTE.crossphase.white,
                borderRadius: '3px',
              }}
            >
              Beban 1 ({isAxiom ? 'AV +10%' : 'Heal diterima -20%'} - Hapus dengan Guard)
            </div>
          )}

          {unit.staggerMax > 0 && (
            <div className="mt-2 font-mono-num" style={{ fontSize: '13px' }}>
              Stagger: {unit.stagger} / {unit.staggerMax}
            </div>
          )}

          {unit.statuses.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {unit.statuses.map((st, idx) => (
                <StatusPill key={`${st.kind}-${idx}`} status={st} />
              ))}
            </div>
          )}
        </section>

        {/* Raw Combat Numbers (Revealed ONLY when Settings "Show combat numbers" is ON, REQ-INFO-006) */}
        {showCombatNumbers && (
          <section
            className="pt-4"
            style={{
              borderTop: `1px solid ${
                isAxiom ? PALETTE.axiom.hairline : 'rgba(207, 198, 240, 0.22)'
              }`,
            }}
          >
            <h3 className="font-display mb-2" style={{ fontSize: '16px' }}>
              Combat Numbers
            </h3>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 font-mono-num" style={{ fontSize: '14px' }}>
              <div>ATK: {effAtk}</div>
              <div>DEF: {unit.def}</div>
              <div>SPD: {effSpd}</div>
              <div>AV: {Math.round(unit.currentAV)}</div>
              <div>Crit: {Math.round(unit.critRate * 100)}%</div>
              <div>Eff RES: {effRes}%</div>
            </div>
          </section>
        )}

        {/* Team Bonus (hidden while only 4 starter heroes are active) */}
        {teamResonance && gate.allowTeamBonusUi && (
          <section
            className="pt-4"
            style={{
              borderTop: `1px solid ${
                isAxiom ? PALETTE.axiom.hairline : 'rgba(207, 198, 240, 0.22)'
              }`,
            }}
          >
            <h3 className="font-display mb-1" style={{ fontSize: '16px' }}>
              Team Bonus
            </h3>
            <p style={{ fontSize: '14px', lineHeight: 1.45 }}>
              {RESONANCE_PLAIN[teamResonance]}
            </p>
          </section>
        )}

        {/* Passive & Combat Kit */}
        <section
          className="pt-4 space-y-3"
          style={{
            borderTop: `1px solid ${
              isAxiom ? PALETTE.axiom.hairline : 'rgba(207, 198, 240, 0.22)'
            }`,
          }}
        >
          <h3 className="font-display" style={{ fontSize: '16px' }}>
            Combat Kit
          </h3>

          {def.passiveName && (
            <div>
              <div className="font-semibold" style={{ fontSize: '15px' }}>
                Passive: {def.passiveName}
              </div>
              <p
                style={{
                  fontSize: '14px',
                  lineHeight: 1.45,
                  color: isAxiom ? PALETTE.axiom.slateMid : PALETTE.crossphase.seam,
                }}
              >
                {def.passiveDescription}
              </p>
            </div>
          )}

          {(['basic', 'skill', 'ultimate'] as const).map((kind) => {
            const sk = def.skills[kind];
            return (
              <div key={sk.id}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ fontSize: '15px' }}>
                    {sk.name}
                  </span>
                  <span
                    className="uppercase font-semibold"
                    style={{
                      fontSize: 'clamp(13px, 1.5vh, 14px)',
                      color: isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronzeLight,
                    }}
                  >
                    {kind}
                  </span>
                </div>
                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.45,
                    color: isAxiom ? PALETTE.axiom.slateMid : PALETTE.crossphase.seam,
                  }}
                >
                  {sk.description}
                </p>
              </div>
            );
          })}
        </section>
      </div>
    </aside>
  );
}
