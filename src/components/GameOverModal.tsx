import React from 'react';
import type { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onWakeAtHearth: () => void;
  onNewRun: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  onWakeAtHearth,
  onNewRun,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0b080d]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
    >
      <div className="hearth-panel w-full max-w-md p-6 text-center">
        <h2
          id="gameover-heading"
          className={`font-pixel text-2xl mb-2 ${
            hud.lastDeathWasSpace ? 'text-[#67e8f9]' : 'text-[#f87171]'
          }`}
        >
          {hud.lastDeathWasSpace ? 'Lost in the Vacuum of Space' : `Overwhelmed in Depth ${hud.depth}`}
        </h2>
        <p className="text-xs text-[#c7bdb3] mb-5 leading-relaxed">
          {hud.lastDeathWasSpace ? (
            <>
              Without pressurized oxygen, deep space claimed you in seconds.{' '}
              <span className="text-[#67e8f9] font-semibold">
                Space Armor is now unlocked at your Anvil!
              </span>{' '}
              Forge a Spacesuit before entering the chimney portal again.
            </>
          ) : (
            <>
              You dragged yourself back up to your garden hearth.{' '}
              {hud.lastDeathLostOres > 0
                ? `${hud.lastDeathLostOres} unbanked ore${hud.lastDeathLostOres === 1 ? ' was' : 's were'} lost in the collapse, while your forged gear and remaining haul stayed safe.`
                : 'Your forged gear and banked chest ores remain intact.'}
            </>
          )}
        </p>

        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="hearth-slot p-2.5">
            <div className="text-[11px] text-[#9c9188]">Max Depth</div>
            <div className="font-mono-num text-lg font-bold text-[#fde68a]">
              {hud.stats.maxDepthReached}
            </div>
          </div>
          <div className="hearth-slot p-2.5">
            <div className="text-[11px] text-[#9c9188]">Ores Mined</div>
            <div className="font-mono-num text-lg font-bold text-[#fef3c7]">
              {hud.stats.oresMined}
            </div>
          </div>
          <div className="hearth-slot p-2.5">
            <div className="text-[11px] text-[#9c9188]">Slain</div>
            <div className="font-mono-num text-lg font-bold text-[#fca5a5]">
              {hud.stats.monstersDefeated}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onWakeAtHearth}
            className="flex-1 py-2.5 px-4 font-pixel text-xs font-bold bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-2 border-[#fef3c7] cursor-pointer"
          >
            Wake at Hearth
          </button>
          <button
            type="button"
            onClick={onNewRun}
            className="py-2.5 px-4 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#e7ded3] border-2 border-[#594a42] cursor-pointer"
          >
            New Game
          </button>
        </div>
      </div>
    </div>
  );
};
