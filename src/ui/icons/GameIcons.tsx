import type { Domain, Faction, Role, StatusKind } from '../../engine/types';
import { PALETTE } from '../../data/palette';

interface IconProps {
  size?: number;
  color?: string;
  className?: string;
}

/**
 * Unified 24x24 (1.75px stroke) custom SVG icon set (REQ-UI-007).
 * Functional icons only, zero emoji or decorative filler.
 */
export function DomainIcon({
  domain,
  size = 18,
  color = 'currentColor',
  className,
}: IconProps & { domain: Domain }) {
  if (domain === 'kinetic') {
    // Precision directional vector arrow / rail chevron
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M4 17L19 5M19 5H11M19 5V13M5 19H14"
          stroke={color}
          strokeWidth="1.85"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      </svg>
    );
  }
  if (domain === 'phase') {
    // Split horizon shear diamond
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 3L20 12L12 21L4 12L12 3Z"
          stroke={color}
          strokeWidth="1.75"
          strokeLinejoin="miter"
        />
        <path d="M2.5 12H21.5" stroke={color} strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    );
  }
  // Arcane: liturgical astrolabe ring + vertical spire
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke={color} strokeWidth="1.75" />
      <path d="M12 2.5V21.5M7 12H17" stroke={color} strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2.2" fill={color} />
    </svg>
  );
}

export function RoleIcon({
  role,
  size = 16,
  color = 'currentColor',
  className,
}: IconProps & { role: Role }) {
  switch (role) {
    case 'striker':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 20L19 5M14 5H19V10M8 12L12 16" stroke={color} strokeWidth="1.75" strokeLinecap="square" />
        </svg>
      );
    case 'breaker':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L4 7V13C4 17.2 7.4 20.1 12 21.5C16.6 20.1 20 17.2 20 13V7L12 3Z"
            stroke={color}
            strokeWidth="1.75"
          />
          <path d="M9 8L14 12L10 17" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'disruptor':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke={color} strokeWidth="1.75" strokeDasharray="3 3" />
          <path d="M12 7V12L16 14" stroke={color} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'warden':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L5 6.5V12.8C5 16.8 8 19.9 12 21C16 19.9 19 16.8 19 12.8V6.5L12 3Z"
            stroke={color}
            strokeWidth="1.75"
          />
          <path d="M12 7.5V16.5M8.5 11.5H15.5" stroke={color} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'tactician':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="3" stroke={color} strokeWidth="1.75" />
          <circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth="1.5" />
          <path d="M12 3.5V6.5M12 17.5V20.5M3.5 12H6.5M17.5 12H20.5" stroke={color} strokeWidth="1.75" />
        </svg>
      );
  }
}

export function StatusIcon({
  kind,
  size = 15,
  color = 'currentColor',
  className,
}: IconProps & { kind: StatusKind }) {
  switch (kind) {
    case 'vector_lock':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" stroke={color} strokeWidth="2" />
          <circle cx="12" cy="12" r="2.5" fill={color} />
        </svg>
      );
    case 'rite_sigil':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke={color} strokeWidth="1.8" />
          <path d="M12 4L15 12L12 20L9 12L12 4Z" stroke={color} strokeWidth="1.6" />
        </svg>
      );
    case 'stun':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M13 3L5 14H12L11 21L19 10H12L13 3Z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'seal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="10" width="12" height="10" rx="2" stroke={color} strokeWidth="1.8" />
          <path d="M9 10V7.5C9 5.8 10.3 4.5 12 4.5C13.7 4.5 15 5.8 15 7.5V10" stroke={color} strokeWidth="1.8" />
        </svg>
      );
    case 'hex_burn':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3C15 7.5 18 10 18 14.2C18 17.8 15.3 20.5 12 20.5C8.7 20.5 6 17.8 6 14.2C6 11.2 8.2 8.6 10 6.5C10.2 8.8 11.6 9.5 12 3Z" stroke={color} strokeWidth="1.75" />
        </svg>
      );
    case 'channeling':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3L21 19H3L12 3Z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 9V14M12 16.5V17" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7" stroke={color} strokeWidth="1.75" />
          <circle cx="12" cy="12" r="2.2" fill={color} />
        </svg>
      );
  }
}

export function ShardIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 2.5L19 9.5L12 21.5L5 9.5L12 2.5Z" stroke={color} strokeWidth="1.75" strokeLinejoin="miter" />
      <path d="M5 9.5H19M12 2.5V21.5" stroke={color} strokeWidth="1.35" opacity="0.65" />
    </svg>
  );
}

export function SettingsIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth="1.75" />
      <path
        d="M12 3.2V5.6M12 18.4V20.8M3.2 12H5.6M18.4 12H20.8M5.8 5.8L7.5 7.5M16.5 16.5L18.2 18.2M18.2 5.8L16.5 7.5M7.5 16.5L5.8 18.2"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CameraIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3" y="6.5" width="13.5" height="11" rx="1.5" stroke={color} strokeWidth="1.75" />
      <path d="M16.5 10L21 7.5V16.5L16.5 14" stroke={color} strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}

export function BreakIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3L4 12L12 21L20 12L12 3Z" stroke={color} strokeWidth="1.75" />
      <path d="M13 6L9.5 12.5H14.5L11 18" stroke={color} strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowRelationIcon({
  relation,
  size = 16,
  color = 'currentColor',
  className,
}: IconProps & { relation: 'advantage' | 'disadvantage' | 'neutral' }) {
  if (relation === 'advantage') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 19V5M6 11L12 5L18 11" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (relation === 'disadvantage') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 5V19M6 13L12 19L18 13" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6 12H18" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BasicAttackIcon({ size = 24, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 19.5L18.5 5.5M14.5 4.5L19.5 4.5L19.5 9.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path d="M7.5 12.5L11.5 16.5" stroke={color} strokeWidth="1.85" strokeLinecap="square" />
      <path d="M4.5 15.5L8.5 19.5" stroke={color} strokeWidth="1.5" strokeLinecap="square" opacity="0.72" />
    </svg>
  );
}

export function SkillBurstIcon({ size = 28, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5L14.8 9.2L21.5 12L14.8 14.8L12 21.5L9.2 14.8L2.5 12L9.2 9.2L12 2.5Z"
        stroke={color}
        strokeWidth="1.85"
        strokeLinejoin="miter"
      />
      <circle cx="12" cy="12" r="2.2" fill={color} />
    </svg>
  );
}

export function GuardShieldIcon({ size = 20, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3L5 6.5V12.5C5 16.7 8.1 19.8 12 21C15.9 19.8 19 16.7 19 12.5V6.5L12 3Z"
        stroke={color}
        strokeWidth="1.85"
        strokeLinejoin="miter"
      />
      <path d="M8.5 11.5L12 14.5L15.5 11.5" stroke={color} strokeWidth="1.75" strokeLinecap="square" />
    </svg>
  );
}

export function UltimateCrestIcon({
  faction,
  size = 22,
  color = 'currentColor',
  className,
}: IconProps & { faction: Faction }) {
  if (faction === 'axiom') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <polygon
          points="12,2.5 18.7,5.3 21.5,12 18.7,18.7 12,21.5 5.3,18.7 2.5,12 5.3,5.3"
          stroke={color}
          strokeWidth="1.6"
        />
        <path d="M12 5.5V18.5M5.5 12H18.5" stroke={color} strokeWidth="1.65" />
        <polygon points="12,8.5 15.5,12 12,15.5 8.5,12" fill={color} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.2" stroke={color} strokeWidth="1.6" />
      <path
        d="M12 2.2L13.8 9.2L20.8 12L13.8 14.8L12 21.8L10.2 14.8L3.2 12L10.2 9.2L12 2.2Z"
        stroke={color}
        strokeWidth="1.5"
        fill={color}
        fillOpacity="0.22"
      />
      <circle cx="12" cy="12" r="2.1" fill={color} />
    </svg>
  );
}

export function SpCrystalIcon({
  state,
  size = 16,
  className,
}: {
  state: 'filled' | 'spend' | 'gain' | 'empty';
  size?: number;
  className?: string;
}) {
  const fill =
    state === 'spend'
      ? PALETTE.semantic.hpGhost
      : state === 'gain'
        ? PALETTE.axiom.tealLight
        : state === 'filled'
          ? PALETTE.rite.bronzeLight
          : 'rgba(20, 19, 30, 0.62)';
  const stroke =
    state === 'spend'
      ? PALETTE.crossphase.white
      : state === 'gain'
        ? PALETTE.semantic.shieldAxiom
        : state === 'filled'
          ? PALETTE.crossphase.white
          : 'rgba(207, 198, 240, 0.45)';

  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <polygon
        points="10,1.8 17.6,10 10,18.2 2.4,10"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
      />
      {state !== 'empty' && (
        <polygon points="10,4.8 13.5,10 10,12.2 6.5,10" fill={PALETTE.crossphase.white} opacity="0.38" />
      )}
    </svg>
  );
}

export function TargetingReticleSvg({
  faction,
  size = 76,
  className,
}: {
  faction: Faction;
  size?: number;
  className?: string;
}) {
  const primary = faction === 'axiom' ? PALETTE.semantic.shieldAxiom : PALETTE.rite.bronzeLight;
  const accent = PALETTE.crossphase.seam;

  if (faction === 'axiom') {
    return (
      <svg width={size} height={size} viewBox="0 0 88 88" fill="none" className={className} aria-hidden="true">
        {/* Outer calibrated compass ticks */}
        <g className="animate-reticle-cw">
          <circle
            cx="44"
            cy="44"
            r="35"
            stroke={primary}
            strokeWidth="1.5"
            strokeDasharray="16 10 5 10"
            opacity="0.88"
          />
          <path d="M44 4V13M44 75V84M4 44H13M75 44H84" stroke={accent} strokeWidth="2" />
        </g>
        {/* Inner precision lock brackets */}
        <g className="animate-reticle-ccw">
          <circle cx="44" cy="44" r="22" stroke={accent} strokeWidth="1.4" strokeDasharray="10 14" opacity="0.9" />
        </g>
        {/* Crisp static lock corners */}
        <path
          d="M23 31V23H31M57 23H65V31M65 57V65H57M31 65H23V57"
          stroke={PALETTE.crossphase.white}
          strokeWidth="2.2"
          strokeLinecap="square"
        />
        <polygon points="44,39.5 48.5,44 44,48.5 39.5,44" fill={accent} opacity="0.92" />
      </svg>
    );
  }

  // Rite Dialect: Liturgical bronze astrolabe lock
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" fill="none" className={className} aria-hidden="true">
      <g className="animate-reticle-cw">
        <circle cx="44" cy="44" r="35" stroke={primary} strokeWidth="1.6" strokeDasharray="22 8" opacity="0.92" />
        <polygon points="44,4 47.5,11 44,15 40.5,11" fill={primary} />
        <polygon points="44,84 47.5,77 44,73 40.5,77" fill={primary} />
        <polygon points="4,44 11,40.5 15,44 11,47.5" fill={primary} />
        <polygon points="84,44 77,40.5 73,44 77,47.5" fill={primary} />
      </g>
      <g className="animate-reticle-ccw">
        <circle cx="44" cy="44" r="23" stroke={accent} strokeWidth="1.4" strokeDasharray="6 6" opacity="0.88" />
        <path d="M44 21L50 38L67 44L50 50L44 67L38 50L21 44L38 38L44 21Z" stroke={primary} strokeWidth="1.2" opacity="0.55" />
      </g>
      <circle cx="44" cy="44" r="4" fill={PALETTE.crossphase.white} stroke={primary} strokeWidth="1.8" />
    </svg>
  );
}

export function BackChevronIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M15 5L8 12L15 19" stroke={color} strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function CloseIcon({ size = 20, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 5L19 19M19 5L5 19" stroke={color} strokeWidth="1.85" strokeLinecap="square" />
    </svg>
  );
}

export function EditPencilIcon({ size = 16, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 20H8.5L19.2 9.3L14.7 4.8L4 15.5V20Z"
        stroke={color}
        strokeWidth="1.75"
        strokeLinejoin="miter"
      />
      <path d="M12.5 7L17 11.5" stroke={color} strokeWidth="1.75" />
    </svg>
  );
}

export function DiamondChevronIcon({
  direction,
  size = 24,
  color = 'currentColor',
  className,
}: IconProps & { direction: 'left' | 'right' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d={direction === 'left' ? 'M17 6L9 14L17 22' : 'M11 6L19 14L11 22'}
        stroke={color}
        strokeWidth="1.85"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <polygon
        points={direction === 'left' ? '17,12 19,14 17,16 15,14' : '11,12 13,14 11,16 9,14'}
        fill={color}
        opacity="0.85"
      />
    </svg>
  );
}

export function ModulesGridIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke={color} strokeWidth="1.75" />
      <circle cx="12" cy="12" r="2.6" fill={color} />
    </svg>
  );
}

export function SquadSwapIcon({ size = 18, color = 'currentColor', className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 9H18M18 9L14.5 5.5M18 9L14.5 12.5" stroke={color} strokeWidth="1.75" strokeLinecap="square" />
      <path d="M20 15H6M6 15L9.5 11.5M6 15L9.5 18.5" stroke={color} strokeWidth="1.75" strokeLinecap="square" />
    </svg>
  );
}
