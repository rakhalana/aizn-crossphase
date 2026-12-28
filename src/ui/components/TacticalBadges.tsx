import { DOMAIN_META } from '../../data/domains';
import { PALETTE } from '../../data/palette';
import type { ActiveStatus, Domain, Faction, Role } from '../../engine/types';
import { DomainIcon, RoleIcon, StatusIcon } from '../icons/GameIcons';

export function FactionBadge({ faction }: { faction: Faction }) {
  const isAxiom = faction === 'axiom';
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 font-semibold uppercase tracking-wider"
      style={{
        fontSize: 'clamp(13px, 1.5vh, 14px)',
        backgroundColor: isAxiom ? PALETTE.axiom.porcelain : PALETTE.rite.ink,
        color: isAxiom ? PALETTE.axiom.graphite : PALETTE.rite.bronzeLight,
        border: `1px solid ${isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronze}`,
        borderRadius: isAxiom ? '2px' : '6px',
      }}
    >
      {isAxiom ? 'Axiom' : 'Rite'}
    </span>
  );
}

export function DomainBadge({ domain, compact = false }: { domain: Domain; compact?: boolean }) {
  const meta = DOMAIN_META[domain];
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 font-semibold"
      style={{
        fontSize: 'clamp(13px, 1.5vh, 14px)',
        backgroundColor: meta.tintColor,
        color: meta.darkColor,
        border: `1px solid ${meta.color}`,
        borderRadius: '3px',
      }}
    >
      <DomainIcon domain={domain} size={14} color={meta.darkColor} />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 font-semibold capitalize"
      style={{
        fontSize: 'clamp(13px, 1.5vh, 14px)',
        backgroundColor: 'rgba(20, 19, 30, 0.72)',
        color: PALETTE.crossphase.white,
        border: '1px solid rgba(207, 198, 240, 0.34)',
        borderRadius: '3px',
      }}
    >
      <RoleIcon role={role} size={14} color={PALETTE.crossphase.seam} />
      <span>{role}</span>
    </span>
  );
}

const STATUS_LABELS: Record<ActiveStatus['kind'], string> = {
  vector_lock: 'Vector Lock',
  rite_sigil: 'Rite Sigil',
  stun: 'Stun',
  seal: 'Seal',
  slow: 'Slow',
  haste: 'Haste',
  atk_up: 'ATK Up',
  crit_dmg_up: 'Crit Up',
  eff_res_up: 'Ward Up',
  aoe_mitigation: 'Guard',
  reflect: 'Reflect',
  ward_sigil_counter: 'Ward',
  hex_burn: 'Hex Burn',
  taunt: 'Taunt',
  guard: 'Guard',
  cc_immunity: 'Steady',
  channeling: 'Charging',
  staggered: 'Staggered',
  backlash_lock: 'Hantaman Balik',
  seam_shell: 'Cangkang Celah',
};

export function StatusPill({
  status,
  compact = false,
}: {
  status: ActiveStatus;
  compact?: boolean;
}) {
  const isDanger =
    status.kind === 'stun' ||
    status.kind === 'seal' ||
    status.kind === 'hex_burn' ||
    status.kind === 'channeling' ||
    status.kind === 'staggered' ||
    status.kind === 'backlash_lock';
  const isSeamShell = status.kind === 'seam_shell';
  const isAxiomMark = status.kind === 'vector_lock';
  const isRiteMark = status.kind === 'rite_sigil';

  const bg = isAxiomMark
    ? PALETTE.domains.kineticTint
    : isRiteMark
      ? PALETTE.rite.oxblood
      : isSeamShell
        ? PALETTE.crossphase.seamDeep
        : isDanger
          ? PALETTE.semantic.channelWarn
          : PALETTE.rite.plumSurface;
  const fg = isAxiomMark ? PALETTE.axiom.teal : PALETTE.crossphase.white;
  const border = isAxiomMark
    ? PALETTE.axiom.teal
    : isRiteMark
      ? PALETTE.rite.bronzeLight
      : isSeamShell
        ? PALETTE.crossphase.seam
        : isDanger
          ? PALETTE.rite.bronzeLight
          : 'rgba(207, 198, 240, 0.36)';

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 font-semibold"
      style={{
        fontSize: 'clamp(13px, 1.5vh, 14px)',
        backgroundColor: compact ? 'rgba(18, 17, 28, 0.80)' : bg,
        color: compact ? (isAxiomMark ? PALETTE.semantic.shieldAxiom : fg) : fg,
        border: compact ? 'none' : `1px solid ${border}`,
        borderRadius: compact ? '2px' : '3px',
      }}
      title={`${STATUS_LABELS[status.kind]} (${status.remainingTurns}t)`}
    >
      <StatusIcon
        kind={status.kind}
        size={13}
        color={compact ? (isAxiomMark ? PALETTE.semantic.shieldAxiom : fg) : fg}
      />
      {!compact && <span>{STATUS_LABELS[status.kind]}</span>}
      {status.stacks > 1 && <span className="font-mono-num">x{status.stacks}</span>}
    </span>
  );
}
