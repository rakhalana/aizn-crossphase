import { useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { PALETTE } from '../../data/palette';
import type { GameSettings } from '../../storage/saveStore';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onClose: () => void;
}

/**
 * Dual-Dialect Settings Modal (REQ-INFO-006 & REQ-UI-002/003):
 * - Houses speed, graphics quality, audio levels, and "Show combat numbers" (default OFF).
 * - All interactive controls >= 44px height; all text >= 14px.
 */
export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(20, 19, 30, 0.78)' }}
    >
      <div className="w-full max-w-lg surface-axiom-solid p-6">
        <div
          className="flex items-center justify-between pb-3"
          style={{ borderBottom: `1px solid ${PALETTE.axiom.hairline}` }}
        >
          <h2 className="font-display" style={{ fontSize: '22px', color: PALETTE.axiom.graphite }}>
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playAxiomClick();
              onClose();
            }}
            className="tap-target px-4 py-2 font-semibold"
            style={{
              fontSize: '14px',
              backgroundColor: PALETTE.axiom.graphite,
              color: PALETTE.crossphase.white,
              borderRadius: '3px',
            }}
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Show Combat Numbers (REQ-INFO-006, default OFF) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Show combat numbers
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Display raw stats, Action Values, and expected damage figures.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showCombatNumbers}
              onClick={() => {
                soundEngine.playAxiomClick();
                onUpdateSettings({ showCombatNumbers: !settings.showCombatNumbers });
              }}
              className="tap-target shrink-0 px-4 py-2 font-semibold"
              style={{
                fontSize: '14px',
                minWidth: '82px',
                backgroundColor: settings.showCombatNumbers
                  ? PALETTE.axiom.teal
                  : PALETTE.axiom.porcelainMuted,
                color: settings.showCombatNumbers
                  ? PALETTE.crossphase.white
                  : PALETTE.axiom.graphite,
                border: `1px solid ${
                  settings.showCombatNumbers ? PALETTE.axiom.teal : PALETTE.axiom.hairline
                }`,
                borderRadius: '3px',
              }}
            >
              {settings.showCombatNumbers ? 'On' : 'Off'}
            </button>
          </div>

          {/* Battle Speed */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Battle Speed
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Pacing for combat actions and animations.
              </p>
            </div>
            <div className="flex gap-2">
              {([1, 2] as const).map((mult) => {
                const active = settings.speedMultiplier === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      onUpdateSettings({ speedMultiplier: mult });
                    }}
                    className="tap-target px-4 py-2 font-semibold"
                    style={{
                      fontSize: '14px',
                      backgroundColor: active ? PALETTE.axiom.cobalt : PALETTE.axiom.porcelainMuted,
                      color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                      border: `1px solid ${active ? PALETTE.axiom.cobalt : PALETTE.axiom.hairline}`,
                      borderRadius: '3px',
                    }}
                  >
                    {mult}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Quality */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Visual Quality
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Low disables shadows and bloom for smooth performance on light devices.
              </p>
            </div>
            <div className="flex gap-2">
              {(['standard', 'low'] as const).map((preset) => {
                const active = settings.quality === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      onUpdateSettings({ quality: preset });
                    }}
                    className="tap-target px-4 py-2 font-semibold capitalize"
                    style={{
                      fontSize: '14px',
                      backgroundColor: active ? PALETTE.axiom.cobalt : PALETTE.axiom.porcelainMuted,
                      color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                      border: `1px solid ${active ? PALETTE.axiom.cobalt : PALETTE.axiom.hairline}`,
                      borderRadius: '3px',
                    }}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio Controls */}
          <hr className="border-0 h-px" style={{ backgroundColor: PALETTE.axiom.hairline }} />
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="sfx-slider" className="font-semibold" style={{ fontSize: '15px' }}>
                Sound Effects
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="sfx-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })}
                  className="w-32"
                  style={{ accentColor: PALETTE.axiom.teal }}
                />
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ muted: !settings.muted })}
                  className="tap-target px-3 py-1.5 font-semibold"
                  style={{
                    fontSize: '14px',
                    backgroundColor: settings.muted
                      ? PALETTE.semantic.hpDanger
                      : PALETTE.axiom.porcelainMuted,
                    color: settings.muted ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                    border: `1px solid ${PALETTE.axiom.hairline}`,
                    borderRadius: '3px',
                  }}
                >
                  {settings.muted ? 'Muted' : 'Active'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <label htmlFor="bgm-slider" className="font-semibold" style={{ fontSize: '15px' }}>
                Music
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="bgm-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.bgmVolume * 100)}
                  onChange={(e) => onUpdateSettings({ bgmVolume: Number(e.target.value) / 100 })}
                  className="w-32"
                  style={{ accentColor: PALETTE.rite.bronze }}
                />
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ bgmMuted: !settings.bgmMuted })}
                  className="tap-target px-3 py-1.5 font-semibold"
                  style={{
                    fontSize: '14px',
                    backgroundColor: settings.bgmMuted
                      ? PALETTE.semantic.hpDanger
                      : PALETTE.axiom.porcelainMuted,
                    color: settings.bgmMuted ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                    border: `1px solid ${PALETTE.axiom.hairline}`,
                    borderRadius: '3px',
                  }}
                >
                  {settings.bgmMuted ? 'Muted' : 'Active'}
                </button>
              </div>
            </div>
          </div>

          {/* Save Reset */}
          <hr className="border-0 h-px" style={{ backgroundColor: PALETTE.axiom.hairline }} />
          <div className="flex items-center justify-between gap-4">
            <span style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
              Campaign Progress
            </span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="tap-target px-4 py-2 font-semibold"
                style={{
                  fontSize: '14px',
                  color: PALETTE.semantic.hpDanger,
                  border: `1px solid ${PALETTE.semantic.hpDanger}`,
                  borderRadius: '3px',
                }}
              >
                Reset Save
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="tap-target px-3 py-2 font-semibold"
                  style={{
                    fontSize: '14px',
                    border: `1px solid ${PALETTE.axiom.hairline}`,
                    borderRadius: '3px',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="tap-target px-4 py-2 font-semibold"
                  style={{
                    fontSize: '14px',
                    backgroundColor: PALETTE.semantic.hpDanger,
                    color: PALETTE.crossphase.white,
                    borderRadius: '3px',
                  }}
                >
                  Confirm Reset
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
