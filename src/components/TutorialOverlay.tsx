import React, { useState } from 'react';

interface TutorialOverlayProps {
  onDismiss: () => void;
}

const TUTORIAL_STEPS = [
  {
    title: 'Move & Explore',
    badge: '1 / 4',
    body: 'Use WASD or Arrow keys (or the joystick on mobile) to walk around the Garden Smithy. Press E near stations or the cave entrance to interact.',
    tip: 'Press Shift to dodge-roll with brief invincibility.',
  },
  {
    title: 'Mine & Fight in Caves',
    badge: '2 / 4',
    body: 'Enter the Secret Cave to mine mystery rocks for ores and gems. Watch for sparkling ores (70% gem drop!) and glowing Secret Doors hiding 3-wave treasure dungeons.',
    tip: 'Click to swing. Swap Weapon/Pickaxe with 1/2 or Tab. Press F for your ability (Pickaxe grants Fortune!).',
  },
  {
    title: 'Forge Better Gear',
    badge: '3 / 4',
    body: 'Bring ores safely home using the exit ladder or [Q] Rope Home. Visit the Anvil to forge weapons, pickaxes, and armor—hit the narrow golden bar for God Hits!',
    tip: 'Clear Depth 1 to unlock the Alloy Furnace, and deeper floors for Gem Infusing & upgrades.',
  },
  {
    title: 'Neighbors & Deep Space',
    badge: '4 / 4',
    body: 'Chat with visiting neighbors for gold quests, and open your Backpack [B] to swap gear. Later, wearing Cosmic gear activates the Chimney Space Portal—bring Space Armor for O₂!',
    tip: 'Throw unwanted gear upward past the atmosphere to recover it in Space with a Celestial (+50%) boost.',
  },
];

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ onDismiss }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const step = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return (
    <div
      data-testid="tutorial-overlay"
      className="fixed bottom-24 left-4 z-30 w-[calc(100vw-2rem)] max-w-[330px] sm:max-w-[360px] pointer-events-auto hearth-panel p-3.5 sm:p-4 border-[#f59e0b]/90 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="font-pixel text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-[#451a03] border border-[#f59e0b]/70 text-[#fde047]">
            Guide {step.badge}
          </span>
          <h3 className="font-pixel text-xs sm:text-sm text-[#fef3c7] leading-tight">
            {step.title}
          </h3>
        </div>
        <button
          type="button"
          data-testid="tutorial-skip-btn"
          onClick={onDismiss}
          className="text-[11px] font-semibold text-[#a8a29e] hover:text-[#fef08a] cursor-pointer px-1"
        >
          Skip
        </button>
      </div>

      <p className="text-xs leading-relaxed text-[#f5efe6] mb-2">{step.body}</p>
      <p className="text-[11px] leading-snug text-[#fde68a] bg-[#2a1911]/85 border border-[#78350f]/60 px-2.5 py-1.5 mb-3">
        {step.tip}
      </p>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {TUTORIAL_STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              aria-label={`Tutorial step ${idx + 1}`}
              onClick={() => setStepIndex(idx)}
              className={`h-2 transition-all cursor-pointer ${
                idx === stepIndex ? 'w-5 bg-[#facc15]' : 'w-2 bg-[#57534e] hover:bg-[#a8a29e]'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!isFirst && (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="px-2.5 py-1 text-[11px] font-pixel border border-[#78716c] text-[#e7e5e4] hover:border-[#f59e0b] cursor-pointer"
            >
              Back
            </button>
          )}
          <button
            type="button"
            data-testid={isLast ? 'tutorial-done-btn' : 'tutorial-next-btn'}
            onClick={() => {
              if (isLast) {
                onDismiss();
              } else {
                setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
              }
            }}
            className="hearth-btn px-3 py-1 text-[11px] font-pixel cursor-pointer"
          >
            {isLast ? 'Got It!' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};
