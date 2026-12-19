import React from 'react';
import { MAX_SAVE_SLOTS } from '../game/logic';

interface PauseModalProps {
  saveSlotCount: number;
  onResume: () => void;
  onOpenSaveSlots: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  saveSlotCount,
  onResume,
  onOpenSaveSlots,
  onOpenSettings,
  onRestart,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0b080d]/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-heading"
    >
      <div className="hearth-panel w-full max-w-sm p-6 text-center">
        <h2 id="pause-heading" className="font-pixel text-2xl text-[#fde68a] mb-2">
          Paused
        </h2>
        <p className="text-xs text-[#b9afa5] mb-6">
          Your forge embers wait in the garden courtyard.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 font-pixel text-xs font-bold bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-2 border-[#fef3c7] cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            data-testid="pause-save-slots-btn"
            onClick={onOpenSaveSlots}
            className="w-full py-2.5 px-4 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#fef08a] border-2 border-[#594a42] cursor-pointer"
          >
            Save / Load Slots ({saveSlotCount}/{MAX_SAVE_SLOTS})
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#fde68a] border-2 border-[#594a42] cursor-pointer"
          >
            Settings
          </button>
          <button
            type="button"
            data-testid="pause-new-game-btn"
            onClick={onRestart}
            className="w-full py-2.5 px-4 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#f5efe6] border-2 border-[#594a42] cursor-pointer"
          >
            New Game
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 px-4 font-pixel text-xs bg-[#18131a] hover:bg-[#241e26] text-[#c7bdb3] border-2 border-[#423631] cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
