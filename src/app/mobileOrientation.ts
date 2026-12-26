import { Capacitor } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';

/**
 * Locks native Capacitor Android/iOS builds into Landscape orientation.
 * Safely no-ops inside standard web browsers.
 */
export async function lockMobileLandscape(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Some WebView / emulator environments ignore orientation locks
  }
}
