import { getShortName } from '../../data/displayMeta';
import { DOMAIN_META } from '../../data/domains';
import { PALETTE } from '../../data/palette';
import type { ActionPreview, UnitState } from '../../engine/types';
import { ArrowRelationIcon, BreakIcon, DomainIcon } from '../icons/GameIcons';

interface TacticalPreviewBarProps {
  preview: ActionPreview | null;
  actor: UnitState | null;
  target: UnitState | null;
  skillName: string;
  isUltimateArmed?: boolean;
  showCombatNumbers?: boolean;
  showInlineStamp?: boolean;
}

/**
 * Frameless Top-Center Angled Action & Target Ribbon (HSR Top Target + P5 Sharp Slash Accent):
 * - Replaces the floating white center box with a sleek slanted translucent ribbon at top-center.
 * - Zero 4-sided box border; uses a sharp faction-colored left slash.
 * - Default mode keeps copy crisp and human-readable; appends numeric estimate ONLY when Settings toggle is ON.
 */
export function TacticalPreviewBar({
  preview,
  actor,
  target,
  skillName,
  isUltimateArmed = false,
  showCombatNumbers = true,
  showInlineStamp = false,
}: TacticalPreviewBarProps) {
  if (!preview || !actor) return null;

  const isAxiom = actor.faction === 'axiom';
  const primary =
    (target ? preview.targets.find((t) => t.targetId === target.unitId) : undefined) ??
    preview.targets[0];

  const slashColor = isUltimateArmed
    ? PALETTE.crossphase.seam
    : isAxiom
      ? PALETTE.axiom.tealLight
      : PALETTE.rite.bronzeLight;

  const relation = primary?.domainRelation ?? 'neutral';
  const relationColor =
    relation === 'advantage'
      ? PALETTE.semantic.shieldAxiom
      : relation === 'disadvantage'
        ? PALETTE.rite.oxbloodBright
        : PALETTE.crossphase.seam;

  const reactionLabel =
    primary?.triggersReaction === 'crossphase_fracture'
      ? 'Crossphase: Fracture'
      : primary?.triggersReaction === 'crossphase_collapse'
        ? 'Crossphase: Collapse'
        : null;

  return (
    <div
      className="relative inline-flex items-center px-4 py-1.5"
      style={{
        maxWidth: 'min(540px, 66vw)',
        background:
          'linear-gradient(90deg, rgba(18, 17, 28, 0.88) 0%, rgba(18, 17, 28, 0.72) 78%, rgba(18, 17, 28, 0.0) 100%)',
        transform: 'skewX(-10deg)',
      }}
    >
      {/* Sharp Faction Left Slash */}
      <span
        className="absolute inset-y-0 left-0 w-[4px]"
        style={{ backgroundColor: slashColor }}
        aria-hidden="true"
      />

      {/* Counter-skewed crisp content */}
      <div
        className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-1"
        style={{ transform: 'skewX(10deg)' }}
      >
        <span
          className={`hud-text-shadow ${isAxiom ? 'font-ui font-bold' : 'font-display'}`}
          style={{
            fontSize: 'clamp(14px, 1.6vh, 15px)',
            color: PALETTE.crossphase.white,
          }}
        >
          {skillName}
        </span>

        {target && (
          <span
            className="hud-text-shadow inline-flex items-center gap-1.5"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              color: PALETTE.crossphase.seam,
            }}
          >
            <DomainIcon
              domain={target.domain}
              size={14}
              color={DOMAIN_META[target.domain].color}
            />
            <span>{getShortName(target.characterId, target.name)}</span>
          </span>
        )}

        {!preview.valid && preview.reason && (
          <span
            className="font-semibold"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              color: PALETTE.semantic.hpGhost,
            }}
          >
            {preview.reason}
          </span>
        )}

        {/* Inline callout tags only when reticle stamp is not shown (e.g. AoE / offscreen target) */}
        {showInlineStamp && preview.valid && relation !== 'neutral' && (
          <span
            className="inline-flex items-center gap-1 font-bold uppercase tracking-wider"
            style={{ fontSize: 'clamp(13px, 1.5vh, 14px)', color: relationColor }}
          >
            <ArrowRelationIcon relation={relation} size={14} color={relationColor} />
            <span>{relation === 'advantage' ? 'Strong' : 'Weak'}</span>
          </span>
        )}

        {showInlineStamp && preview.valid && primary?.willBreakChannel && (
          <span
            className="inline-flex items-center gap-1 px-1.5 font-bold uppercase"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: PALETTE.semantic.channelWarn,
              color: PALETTE.crossphase.white,
            }}
          >
            <BreakIcon size={13} color={PALETTE.crossphase.white} />
            <span>Break</span>
          </span>
        )}

        {showInlineStamp && preview.valid && reactionLabel && (
          <span
            className="px-1.5 font-bold uppercase"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: PALETTE.crossphase.seam,
              color: PALETTE.rite.inkDeep,
            }}
          >
            {reactionLabel}
          </span>
        )}

        {preview.valid && preview.push && (
          <span
            className="px-1.5 font-bold uppercase"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: preview.willTriggerBacklash
                ? PALETTE.semantic.hpDanger
                : PALETTE.rite.bronze,
              color: PALETTE.crossphase.white,
            }}
          >
            {preview.willTriggerBacklash
              ? `Hantaman Balik! -${preview.pushHpCost ?? 0} HP`
              : `Paksa -${preview.pushHpCost ?? 0} HP`}
          </span>
        )}

        {preview.valid && preview.willClearStrain && (
          <span
            className="px-1.5 font-bold uppercase"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: PALETTE.axiom.teal,
              color: PALETTE.crossphase.white,
            }}
          >
            Hapus Beban
          </span>
        )}

        {preview.valid && primary?.willConsumeMark && (
          <span
            className="px-1.5 font-semibold"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: 'rgba(207, 198, 240, 0.22)',
              color: PALETTE.crossphase.seam,
            }}
          >
            Tanda akan terpakai
          </span>
        )}

        {preview.valid && primary?.willBreakSeamShell && (
          <span
            className="px-1.5 font-bold uppercase"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              backgroundColor: PALETTE.crossphase.seam,
              color: PALETTE.rite.inkDeep,
            }}
          >
            Pecahkan Cangkang Celah
          </span>
        )}

        {showCombatNumbers && preview.valid && primary && primary.estimatedDamage > 0 && (
          <span
            className="hud-text-shadow font-mono-num font-semibold"
            style={{
              fontSize: 'clamp(13px, 1.5vh, 14px)',
              color: PALETTE.rite.bronzeLight,
            }}
          >
            ~{primary.estimatedDamage} ({Math.round(primary.critRate * 100)}%)
          </span>
        )}
      </div>
    </div>
  );
}
