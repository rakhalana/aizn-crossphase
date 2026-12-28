import { useMemo } from 'react';
import { type Language, t, type TranslationKey } from '../../data/i18n';
import { PALETTE } from '../../data/palette';

interface LoadingScreenProps {
  language?: Language;
  label?: string;
}

const TIP_KEYS: readonly TranslationKey[] = [
  'loading.tip1',
  'loading.tip2',
  'loading.tip3',
];

export function LoadingScreen({ language = 'id', label }: LoadingScreenProps) {
  const tipKey = useMemo(
    () => TIP_KEYS[Math.floor(Date.now() / 4000) % TIP_KEYS.length],
    [],
  );

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center p-6"
      style={{
        backgroundColor: PALETTE.rite.inkDeep,
        color: PALETTE.crossphase.white,
      }}
    >
      <div className="w-full max-w-md space-y-4 text-center">
        <div
          className="font-display tracking-wider uppercase"
          style={{ fontSize: '20px', color: PALETTE.crossphase.seam }}
        >
          {label ?? t(language, 'loading.title')}
        </div>

        <div
          className="h-1.5 w-full overflow-hidden"
          style={{
            backgroundColor: PALETTE.rite.plumSurface,
            borderRadius: '2px',
          }}
        >
          <div
            className="animate-ghost-hp h-full w-2/3"
            style={{ backgroundColor: PALETTE.axiom.tealLight }}
          />
        </div>

        <p
          className="leading-relaxed"
          style={{ fontSize: '14px', color: PALETTE.axiom.porcelainMuted }}
        >
          {t(language, tipKey)}
        </p>
      </div>
    </div>
  );
}
