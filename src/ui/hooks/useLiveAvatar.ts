import { useEffect, useState } from 'react';
import {
  getCharacterAvatarDataUrl,
  subscribeAvatarUpdates,
} from '../../scene/AvatarRenderer';

/**
 * React hook returning the bust portrait data URL for a combatant and automatically
 * re-rendering when its offscreen 3D VRM/GLB bust photograph finishes capturing (REQ-CHR-006).
 */
export function useLiveAvatar(combatantId: string): string {
  const [, setTick] = useState(0);

  useEffect(() => {
    return subscribeAvatarUpdates(() => {
      setTick((t) => t + 1);
    });
  }, []);

  return getCharacterAvatarDataUrl(combatantId);
}

/**
 * Lightweight hook to keep a list-rendering component subscribed to offscreen 3D bust captures.
 */
export function useAvatarSync(): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    return subscribeAvatarUpdates(() => {
      setTick((t) => t + 1);
    });
  }, []);
}
