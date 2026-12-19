import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { RedeemCodeResult } from '../game/logic';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  entryDepth?: number;
  maxDepthReached?: number;
  onToggleScreenShake: (enabled: boolean) => void;
  onToggleSound: (enabled: boolean) => void;
  onToggleAutoGodHit: (enabled: boolean) => void;
  onToggleAutoWhiteHot?: (enabled: boolean) => void;
  onToggleAutoBullseyeQuench?: (enabled: boolean) => void;
  onToggleUnbreakableGear?: (enabled: boolean) => void;
  onToggleGuaranteedOrbitReturn?: (enabled: boolean) => void;
  onToggleSantaTheme?: (enabled: boolean) => void;
  onSetEntryDepth?: (depth: number) => void;
  onRedeemCode: (code: string) => RedeemCodeResult;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  entryDepth = 1,
  maxDepthReached = 1,
  onToggleScreenShake,
  onToggleSound,
  onToggleAutoGodHit,
  onToggleAutoWhiteHot,
  onToggleAutoBullseyeQuench,
  onToggleUnbreakableGear,
  onToggleGuaranteedOrbitReturn,
  onToggleSantaTheme,
  onSetEntryDepth,
  onRedeemCode,
  onClose,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onRedeemCode(codeInput);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCodeInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b080d]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
    >
      <div className="hearth-panel w-full max-w-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#4d3f39]">
          <div>
            <h2 id="settings-heading" className="font-pixel text-lg sm:text-xl text-[#fde68a]">
              Settings
            </h2>
            <p className="text-xs text-[#b9afa5] mt-0.5">
              Adjust audio, camera feedback, or redeem smithy codes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer shrink-0"
          >
            <span>Close</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto max-h-[80vh]">
          {/* Audio & Camera Toggles */}
          <div className="space-y-2.5">
            <div className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]">
              Preferences
            </div>

            {/* Screen Shake Toggle */}
            <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#fef3c7]">Screen Shake</div>
                <div className="text-xs text-[#b9afa5]">
                  Camera tremor on mining hits, monster blows, and anvil strikes.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.screenShake}
                aria-label="Toggle screen shake"
                data-testid="toggle-screen-shake"
                onClick={() => onToggleScreenShake(!settings.screenShake)}
                className={`px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] transition-colors cursor-pointer shrink-0 ${
                  settings.screenShake
                    ? 'bg-[#15803d] border-[#4ade80] text-[#fef3c7]'
                    : 'bg-[#1c161d] border-[#594a42] text-[#9c9188]'
                }`}
              >
                {settings.screenShake ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Sounds Toggle */}
            <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#fef3c7]">Sounds</div>
                <div className="text-xs text-[#b9afa5]">
                  Anvil hammer chimes, pickaxe hits, and cave sound effects.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                aria-label="Toggle sounds"
                data-testid="toggle-sounds"
                onClick={() => onToggleSound(!settings.soundEnabled)}
                className={`px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] transition-colors cursor-pointer shrink-0 ${
                  settings.soundEnabled
                    ? 'bg-[#15803d] border-[#4ade80] text-[#fef3c7]'
                    : 'bg-[#1c161d] border-[#594a42] text-[#9c9188]'
                }`}
              >
                {settings.soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {settings.autoGodHit && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#fbbf24]">
                <div>
                  <div className="text-sm font-semibold text-[#fef08a]">
                    God Hammer (SMACK)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    Every hammer hit at the anvil automatically lands a God Hit (+10).
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoGodHit}
                  aria-label="Toggle auto god hit"
                  data-testid="toggle-auto-god-hit"
                  onClick={() => onToggleAutoGodHit(!settings.autoGodHit)}
                  className="px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] bg-[#b45309] border-[#fef08a] text-[#fef3c7] cursor-pointer shrink-0"
                >
                  ON
                </button>
              </div>
            )}

            {settings.autoWhiteHot && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#fb923c]">
                <div>
                  <div className="text-sm font-semibold text-[#fed7aa]">
                    Auto White-Hot (BURN)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    Forging heat automatically holds steady at White-Hot (+40 pts) without overheating.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoWhiteHot}
                  aria-label="Toggle auto white hot"
                  data-testid="toggle-auto-white-hot"
                  onClick={() => onToggleAutoWhiteHot?.(!settings.autoWhiteHot)}
                  className="px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] bg-[#c2410c] border-[#fef08a] text-[#fef3c7] cursor-pointer shrink-0"
                >
                  ON
                </button>
              </div>
            )}

            {settings.autoBullseyeQuench && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#38bdf8]">
                <div>
                  <div className="text-sm font-semibold text-[#bae6fd]">
                    Auto Bullseye Quench (SPLASH)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    Every quench throw automatically splashes dead-center in the barrel (+30 pts).
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoBullseyeQuench}
                  aria-label="Toggle auto bullseye quench"
                  data-testid="toggle-auto-bullseye-quench"
                  onClick={() => onToggleAutoBullseyeQuench?.(!settings.autoBullseyeQuench)}
                  className="px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] bg-[#0369a1] border-[#bae6fd] text-[#fef3c7] cursor-pointer shrink-0"
                >
                  ON
                </button>
              </div>
            )}

            {settings.unbreakableGear && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#c084fc]">
                <div>
                  <div className="text-sm font-semibold text-[#e9d5ff]">
                    Unbreakable Gear (HARD)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    All weapons, pickaxes, and armor never lose durability or break.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.unbreakableGear}
                  aria-label="Toggle unbreakable gear"
                  data-testid="toggle-unbreakable-gear"
                  onClick={() => onToggleUnbreakableGear?.(!settings.unbreakableGear)}
                  className="px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] bg-[#6b21a8] border-[#e9d5ff] text-[#fef3c7] cursor-pointer shrink-0"
                >
                  ON
                </button>
              </div>
            )}

            {settings.guaranteedOrbitReturn && onToggleGuaranteedOrbitReturn && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#a855f7]">
                <div>
                  <div className="text-sm font-semibold text-[#f0abfc]">
                    Guaranteed Orbit Return (GRAVITY)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    Lost-in-orbit gear returns 100% of the time when returning home.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.guaranteedOrbitReturn}
                  aria-label="Toggle guaranteed orbit return"
                  data-testid="toggle-gravity"
                  onClick={() => onToggleGuaranteedOrbitReturn(!settings.guaranteedOrbitReturn)}
                  className="px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] bg-[#7e22ce] border-[#f0abfc] text-[#fef3c7] cursor-pointer shrink-0"
                >
                  ON
                </button>
              </div>
            )}

            {settings.santaTheme !== undefined && onToggleSantaTheme && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4 border-[#ef4444]">
                <div>
                  <div className="text-sm font-semibold text-[#fecaca]">
                    Christmas Snow Theme (SANTA)
                  </div>
                  <div className="text-xs text-[#d6cec4]">
                    Covers the world in snow, decorates trees, and puts Santa hats on monsters.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.santaTheme)}
                  aria-label="Toggle Christmas theme"
                  data-testid="toggle-santa"
                  onClick={() => onToggleSantaTheme(!settings.santaTheme)}
                  className={`px-3.5 py-1.5 font-pixel text-xs font-bold border-2 min-w-[68px] transition-colors cursor-pointer shrink-0 ${
                    settings.santaTheme
                      ? 'bg-[#b91c1c] border-[#fecaca] text-[#fef3c7]'
                      : 'bg-[#1c161d] border-[#594a42] text-[#9c9188]'
                  }`}
                >
                  {settings.santaTheme ? 'ON' : 'OFF'}
                </button>
              </div>
            )}

            {maxDepthReached > 1 && onSetEntryDepth && (
              <div className="hearth-slot px-4 py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-[#fef3c7]">
                    Cave Starting Depth
                  </div>
                  <div className="text-xs text-[#b9afa5]">
                    Choose which unlocked floor (1 to {maxDepthReached}) to enter from the cave ladder.
                  </div>
                </div>
                <select
                  aria-label="Cave starting depth"
                  data-testid="entry-depth-select"
                  value={Math.min(maxDepthReached, Math.max(1, entryDepth))}
                  onChange={(e) => onSetEntryDepth(Number(e.target.value))}
                  className="px-2.5 py-1.5 bg-[#141016] border-2 border-[#f59e0b]/80 font-mono-num text-xs font-bold text-[#fef3c7] cursor-pointer shrink-0"
                >
                  {Array.from({ length: maxDepthReached }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Depth {d}
                      {d % 5 === 0 ? ' (Boss)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Secret Codes Form */}
          <div className="pt-2 border-t border-[#3a302c]">
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label
                htmlFor="secret-code-input"
                className="block font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]"
              >
                Redeem Code
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="secret-code-input"
                  data-testid="secret-code-input"
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Enter code..."
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 px-3 py-2 bg-[#141016] border-2 border-[#4d3f39] focus:border-[#f59e0b] outline-none text-sm font-mono-num uppercase text-[#fef3c7] placeholder:text-[#6c625b] placeholder:normal-case"
                />
                <button
                  type="submit"
                  data-testid="redeem-code-btn"
                  className="px-4 py-2 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer whitespace-nowrap"
                >
                  Redeem
                </button>
              </div>

              {feedback && (
                <div
                  data-testid="code-feedback"
                  role="status"
                  className={`px-3 py-2 border text-xs ${
                    feedback.ok
                      ? 'bg-[#14291c] border-[#4ade80] text-[#bbf7d0]'
                      : 'bg-[#2c1518] border-[#f87171] text-[#fecaca]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#4d3f39] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
