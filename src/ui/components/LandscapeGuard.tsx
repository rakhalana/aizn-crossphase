import { useEffect, useState } from 'react';
import { PALETTE } from '../../data/palette';

export function LandscapeGuard() {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const narrow = window.innerWidth < 680;
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitMobile(narrow && portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center"
      style={{ backgroundColor: PALETTE.rite.inkDeep, color: PALETTE.crossphase.white }}
    >
      <div className="max-w-sm surface-rite p-6">
        <h2 className="font-display" style={{ fontSize: '22px' }}>
          Rotate to Landscape
        </h2>
        <p className="mt-2" style={{ fontSize: '15px', color: PALETTE.crossphase.seam }}>
          Aizn Zero: Crossphase is designed for widescreen landscape combat. Turn your device sideways to continue.
        </p>
      </div>
    </div>
  );
}
