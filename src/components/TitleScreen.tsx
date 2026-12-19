import React from 'react';
import { FolderOpen, Settings, Swords } from 'lucide-react';
import { ForgeCrestSvg } from './PixelIcons';
import { MAX_SAVE_SLOTS } from '../game/logic';

interface TitleScreenProps {
  hasSavedProgress: boolean;
  maxDepthReached: number;
  saveSlotCount: number;
  isTouchDevice?: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenPvp: () => void;
  onOpenSaveSlots: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedProgress,
  maxDepthReached,
  saveSlotCount,
  isTouchDevice = false,
  onContinue,
  onNewGame,
  onOpenPvp,
  onOpenSaveSlots,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Left gradient scrim over live garden world for crisp legibility */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#120e14]/92 via-[#120e14]/65 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 flex-1 flex items-center px-6 sm:px-14 lg:px-20">
        <div className="max-w-xl pointer-events-auto">
          <div className="flex items-center gap-4 mb-5">
            <ForgeCrestSvg className="w-14 h-14 shrink-0 drop-shadow-lg" />
            <div>
              <h1 className="font-pixel text-2xl sm:text-4xl text-[#fde68a] tracking-tight leading-none pixel-text-shadow whitespace-nowrap">
                Hearth &amp; Hollow
              </h1>
              <p className="text-sm sm:text-base text-[#d6cec4] mt-2 font-medium">
                Forge in your courtyard. Delve beneath your back garden.
              </p>
            </div>
          </div>

          <p className="text-sm text-[#b9afa5] leading-relaxed mb-7 max-w-md">
            Uncover rare ores in the hidden cavern, battle deeper creatures, and return to your anvil to craft stronger blades and pickaxes.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {hasSavedProgress ? (
              <>
                <button
                  type="button"
                  data-start="true"
                  onClick={onContinue}
                  className="px-6 py-3 font-pixel text-sm bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-bold border-2 border-[#fef3c7] shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  Continue (Depth {maxDepthReached})
                </button>
                <button
                  type="button"
                  data-testid="title-new-game-btn"
                  onClick={onNewGame}
                  className="px-5 py-3 font-pixel text-xs bg-[#241e26]/90 hover:bg-[#332a36] text-[#f5efe6] border-2 border-[#6b5a52] transition-colors cursor-pointer whitespace-nowrap"
                >
                  New Game
                </button>
              </>
            ) : (
              <button
                type="button"
                data-start="true"
                onClick={onNewGame}
                className="px-7 py-3.5 font-pixel text-sm bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-bold border-2 border-[#fef3c7] shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                Start Game
              </button>
            )}
            <button
              type="button"
              data-testid="title-pvp-btn"
              onClick={onOpenPvp}
              className="px-4 py-3 font-pixel text-xs bg-[#451a1a]/92 hover:bg-[#5c2222] text-[#fca5a5] border-2 border-[#ef4444]/75 shadow-lg transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Swords className="w-4 h-4" />
              <span>1v1 Battle</span>
            </button>
            <button
              type="button"
              data-testid="title-save-slots-btn"
              onClick={onOpenSaveSlots}
              className="px-4 py-3 font-pixel text-xs bg-[#241e26]/90 hover:bg-[#332a36] text-[#fde68a] border-2 border-[#6b5a52] transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Save Slots ({saveSlotCount}/{MAX_SAVE_SLOTS})</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-3 font-pixel text-xs bg-[#241e26]/90 hover:bg-[#332a36] text-[#f5efe6] border-2 border-[#6b5a52] transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single flat borderless control hint */}
      <footer className="relative z-10 px-6 sm:px-14 lg:px-20 pb-5 text-xs text-[#c7bdb3] tracking-wide">
        {isTouchDevice
          ? 'Left Joystick Move · Right Button Mine / Slash · Tap Prompts to Interact'
          : 'WASD / Arrows Move · Click or Space Swing · 1 / 2 Swap Tool · E Interact · Q Rope Home · P Pause'}
      </footer>
    </div>
  );
};
