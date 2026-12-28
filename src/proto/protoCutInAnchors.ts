import type { ProtoCutInAnchors } from './protoTypes';

/**
 * Exact 3D-projected normalized coordinates (0..1) inside public/assets/proto/kaelen_ult_cutin_char.png.
 * Updated deterministically from the 3D studio camera projection when rendering ult_cutin so that:
 * - The optical hex reticle locks onto Kaelen's exact eye pixel.
 * - The Cut-In exit zoom-rush scales directly toward Kaelen's exact eye pixel.
 * - The thin pre-flash tracer beam fires cleanly from the exact railgun muzzle along the barrel axis.
 */
export const KAELEN_CUTIN_ANCHORS: ProtoCutInAnchors = {
  eyeX: 0.460715,
  eyeY: 0.258241,
  muzzleX: 0.78677,
  muzzleY: 0.571148,
  barrelAngleDeg: -24.2443,
  coreX: 0.508823,
  coreY: 0.69632,
};
