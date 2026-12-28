import { useState } from 'react';
import { soundEngine } from '../../audio/SoundEngine';
import { PALETTE } from '../../data/palette';
import {
  exportSaveJson,
  type GameSettings,
  importSaveJson,
  type SaveData,
} from '../../storage/saveStore';

interface SettingsModalProps {
  saveData?: SaveData;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onImportSave?: (nextSave: SaveData) => void;
  onResetSave: () => void;
  onClose: () => void;
}

/**
 * Dual-Dialect Settings Modal:
 * - Houses speed (1x/2x/3x), visual quality, combat numbers (default ON),
 *   accessibility toggles (Kurangi Kilatan, Kurangi Efek), language (ID/EN),
 *   audio sliders, and Save Export / Import / Reset.
 */
export function SettingsModal({
  saveData,
  settings,
  onUpdateSettings,
  onImportSave,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [showImportBox, setShowImportBox] = useState(false);

  const handleExport = async () => {
    if (!saveData) return;
    const json = exportSaveJson(saveData);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(json);
        setSaveMessage('JSON save disalin ke clipboard.');
        return;
      }
    } catch {
      // fallback below
    }
    setImportText(json);
    setShowImportBox(true);
    setSaveMessage('Salin JSON save dari kolom di bawah.');
  };

  const handleImportSubmit = () => {
    const res = importSaveJson(importText);
    if (!res.ok) {
      setSaveMessage(res.error);
      return;
    }
    onImportSave?.(res.data);
    setShowImportBox(false);
    setImportText('');
    setSaveMessage('Save berhasil diimpor.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(20, 19, 30, 0.78)' }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto surface-axiom-solid p-6">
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
          {/* Show Combat Numbers (default ON; OFF = Mode Ringkas) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Angka Tempur (Show combat numbers)
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Tampilkan angka HP, AV, dan perkiraan damage (nonaktifkan untuk Mode Ringkas).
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

          {/* Kurangi Kilatan */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Kurangi Kilatan
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Ganti kilatan putih dan impact frame keras dengan transisi teal lembut.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reduceFlash}
              onClick={() => {
                soundEngine.playAxiomClick();
                onUpdateSettings({ reduceFlash: !settings.reduceFlash });
              }}
              className="tap-target shrink-0 px-4 py-2 font-semibold"
              style={{
                fontSize: '14px',
                minWidth: '82px',
                backgroundColor: settings.reduceFlash
                  ? PALETTE.axiom.teal
                  : PALETTE.axiom.porcelainMuted,
                color: settings.reduceFlash ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                border: `1px solid ${
                  settings.reduceFlash ? PALETTE.axiom.teal : PALETTE.axiom.hairline
                }`,
                borderRadius: '3px',
              }}
            >
              {settings.reduceFlash ? 'On' : 'Off'}
            </button>
          </div>

          {/* Kurangi Efek (Reduced FX) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Kurangi Efek (Reduced FX)
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Redam guncangan kamera dan kerapatan partikel demi kenyamanan mata.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reducedFx}
              onClick={() => {
                soundEngine.playAxiomClick();
                onUpdateSettings({ reducedFx: !settings.reducedFx });
              }}
              className="tap-target shrink-0 px-4 py-2 font-semibold"
              style={{
                fontSize: '14px',
                minWidth: '82px',
                backgroundColor: settings.reducedFx
                  ? PALETTE.axiom.teal
                  : PALETTE.axiom.porcelainMuted,
                color: settings.reducedFx ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                border: `1px solid ${
                  settings.reducedFx ? PALETTE.axiom.teal : PALETTE.axiom.hairline
                }`,
                borderRadius: '3px',
              }}
            >
              {settings.reducedFx ? 'On' : 'Off'}
            </button>
          </div>

          {/* Language (ID / EN) */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Bahasa / Language
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Pilihan bahasa antarmuka dan label mekanik.
              </p>
            </div>
            <div className="flex gap-2">
              {(['id', 'en'] as const).map((lang) => {
                const active = settings.language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      onUpdateSettings({ language: lang });
                    }}
                    className="tap-target px-4 py-2 font-semibold uppercase"
                    style={{
                      fontSize: '14px',
                      backgroundColor: active ? PALETTE.axiom.cobalt : PALETTE.axiom.porcelainMuted,
                      color: active ? PALETTE.crossphase.white : PALETTE.axiom.graphite,
                      border: `1px solid ${active ? PALETTE.axiom.cobalt : PALETTE.axiom.hairline}`,
                      borderRadius: '3px',
                    }}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Battle Speed */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold" style={{ fontSize: '15px' }}>
                Battle Speed
              </p>
              <p style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Kecepatan animasi tempur (3x tersedia untuk farming dan Auto-Battle).
              </p>
            </div>
            <div className="flex gap-2">
              {([1, 2, 3] as const).map((mult) => {
                const active = settings.speedMultiplier === mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => {
                      soundEngine.playAxiomClick();
                      onUpdateSettings({ speedMultiplier: mult });
                    }}
                    className="tap-target px-3.5 py-2 font-semibold"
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

          {/* Save Export / Import / Reset */}
          <hr className="border-0 h-px" style={{ backgroundColor: PALETTE.axiom.hairline }} />
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span style={{ fontSize: '14px', color: PALETTE.axiom.slateMid }}>
                Save Data (v3)
              </span>
              <div className="flex flex-wrap gap-2">
                {saveData && (
                  <button
                    type="button"
                    onClick={() => void handleExport()}
                    className="tap-target px-3 py-1.5 font-semibold"
                    style={{
                      fontSize: '13px',
                      backgroundColor: PALETTE.axiom.porcelainMuted,
                      color: PALETTE.axiom.graphite,
                      border: `1px solid ${PALETTE.axiom.hairline}`,
                      borderRadius: '3px',
                    }}
                  >
                    Export JSON
                  </button>
                )}
                {onImportSave && (
                  <button
                    type="button"
                    onClick={() => setShowImportBox((v) => !v)}
                    className="tap-target px-3 py-1.5 font-semibold"
                    style={{
                      fontSize: '13px',
                      backgroundColor: PALETTE.axiom.porcelainMuted,
                      color: PALETTE.axiom.graphite,
                      border: `1px solid ${PALETTE.axiom.hairline}`,
                      borderRadius: '3px',
                    }}
                  >
                    Import JSON
                  </button>
                )}
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="tap-target px-3 py-1.5 font-semibold"
                    style={{
                      fontSize: '13px',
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
                      className="tap-target px-3 py-1.5 font-semibold"
                      style={{
                        fontSize: '13px',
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
                      className="tap-target px-3 py-1.5 font-semibold"
                      style={{
                        fontSize: '13px',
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

            {showImportBox && (
              <div className="space-y-2">
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={4}
                  placeholder="Tempel JSON save di sini..."
                  className="w-full p-2 font-mono-num"
                  style={{
                    fontSize: '12px',
                    backgroundColor: PALETTE.crossphase.white,
                    color: PALETTE.axiom.graphite,
                    border: `1px solid ${PALETTE.axiom.hairline}`,
                    borderRadius: '3px',
                  }}
                />
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  className="tap-target px-4 py-1.5 font-semibold"
                  style={{
                    fontSize: '13px',
                    backgroundColor: PALETTE.axiom.teal,
                    color: PALETTE.crossphase.white,
                    borderRadius: '3px',
                  }}
                >
                  Muat Save
                </button>
              </div>
            )}

            {saveMessage && (
              <p style={{ fontSize: '13px', color: PALETTE.axiom.teal }}>{saveMessage}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
