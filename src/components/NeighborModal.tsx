import React from 'react';
import { X, Coins } from 'lucide-react';
import { GEMS, ORES } from '../game/data';
import {
  doesItemMatchNeighborRequest,
  formatNeighborReward,
  getGearDurability,
  getGearMaxDurability,
  getWeaponType,
} from '../game/logic';
import type { ForgedGearItem, HudSnapshot, NeighborRequest } from '../game/types';
import { ElementGemIcon, OreGemIcon, PickaxeIcon, WeaponIcon } from './PixelIcons';

interface NeighborModalProps {
  neighbor: NeighborRequest;
  hud: HudSnapshot;
  onFulfill: (
    source: 'backpack' | 'weapon' | 'pickaxe' | 'armor',
    backpackIndex?: number,
  ) => void;
  onDismiss: () => void;
  onClose: () => void;
}

interface CandidateMatch {
  source: 'backpack' | 'weapon' | 'pickaxe' | 'armor';
  backpackIndex?: number;
  label: string;
  item: ForgedGearItem;
}

export const NeighborModal: React.FC<NeighborModalProps> = ({
  neighbor,
  hud,
  onFulfill,
  onDismiss,
  onClose,
}) => {
  const matches: CandidateMatch[] = [];

  hud.backpackGear.forEach((item, idx) => {
    if (doesItemMatchNeighborRequest(item, neighbor.requirement)) {
      matches.push({ source: 'backpack', backpackIndex: idx, label: 'In Backpack', item });
    }
  });
  if (doesItemMatchNeighborRequest(hud.weapon, neighbor.requirement)) {
    matches.push({ source: 'weapon', label: 'Equipped Weapon', item: hud.weapon });
  }
  if (doesItemMatchNeighborRequest(hud.pickaxe, neighbor.requirement)) {
    matches.push({ source: 'pickaxe', label: 'Equipped Pickaxe', item: hud.pickaxe });
  }
  if (doesItemMatchNeighborRequest(hud.armor, neighbor.requirement)) {
    matches.push({ source: 'armor', label: 'Equipped Armor', item: hud.armor });
  }

  const reward = neighbor.reward;
  const rewardLabel = formatNeighborReward(reward);

  const renderItemIcon = (item: ForgedGearItem) => {
    if (item.category === 'pickaxe') {
      return <PickaxeIcon color={item.color} accent={item.accentColor} className="w-6 h-6 shrink-0" />;
    }
    if (item.category === 'weapon') {
      return (
        <WeaponIcon
          weaponType={getWeaponType(item)}
          color={item.color}
          accent={item.accentColor}
          className="w-6 h-6 shrink-0"
        />
      );
    }
    return (
      <div
        className="w-6 h-6 shrink-0 border-2 border-[#120d10]"
        style={{ backgroundColor: item.color }}
      />
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${neighbor.neighborName} at the fence`}
      data-testid="neighbor-modal"
    >
      <div className="hearth-panel w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b-2 border-[#4d3f39] bg-[#1a141b]">
          <div className="flex items-center gap-3 min-w-0">
            {/* Pixel portrait peeking over mini fence */}
            <div className="w-12 h-12 shrink-0 bg-[#2f5e3b] border-2 border-[#92613a] flex flex-col items-center justify-end overflow-hidden relative">
              <div
                className="w-7 h-2.5 border border-[#18181b]"
                style={{ backgroundColor: neighbor.hatColor }}
              />
              <div
                className="w-6 h-5 border-x border-[#18181b] flex items-center justify-center gap-1.5"
                style={{ backgroundColor: neighbor.skinColor }}
              >
                <span className="w-1 h-1.5 bg-[#18181b]" />
                <span className="w-1 h-1.5 bg-[#18181b]" />
              </div>
              <div className="w-full h-2.5 bg-[#7c4d2b] border-t border-[#3b2618]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-[#fde68a] truncate">
                {neighbor.neighborName} (Over the Fence)
              </h2>
              <p className="text-xs text-[#b9afa5]">Oddly Specific Neighborhood Trade</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close neighbor trade"
            onClick={onClose}
            className="hearth-slot px-3 py-2 text-xs font-pixel text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer flex items-center gap-1 shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="hearth-slot p-3.5 bg-[#1a141c] text-sm text-[#f5efe6] italic leading-relaxed">
            &ldquo;{neighbor.dialogue}&rdquo;
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="hearth-slot p-3.5 space-y-1">
              <div className="font-pixel text-[10px] uppercase tracking-wider text-[#f59e0b]">
                Wants
              </div>
              <div className="text-sm font-bold text-[#fef3c7]" data-testid="neighbor-want-label">
                {neighbor.requirement.label}
              </div>
              {neighbor.requirement.kind === 'exact_name' ||
              neighbor.requirement.kind === 'botched_any' ? (
                <div className="text-[11px] text-[#b9afa5]">
                  Tip: Botch a forge below 0 quality points to craft silly gear!
                </div>
              ) : null}
            </div>

            <div className="hearth-slot p-3.5 space-y-1 border-[#4ade80]/70">
              <div className="font-pixel text-[10px] uppercase tracking-wider text-[#4ade80]">
                Offering Reward
              </div>
              <div
                className="flex items-center gap-2 text-sm font-bold text-[#fef3c7]"
                data-testid="neighbor-reward-label"
              >
                {reward.kind === 'gold' && <Coins className="w-5 h-5 text-[#facc15] shrink-0" />}
                {reward.kind === 'gem' && (
                  <ElementGemIcon
                    color={GEMS[reward.gemType].color}
                    highlight={GEMS[reward.gemType].highlight}
                    className="w-5 h-5 shrink-0"
                  />
                )}
                {reward.kind === 'ore' && (
                  <OreGemIcon
                    color={ORES[reward.oreId].color}
                    highlight={ORES[reward.oreId].highlight}
                    className="w-5 h-5 shrink-0"
                  />
                )}
                <span>{rewardLabel}</span>
              </div>
            </div>
          </div>

          {/* Matching items */}
          <div className="space-y-2">
            <div className="font-pixel text-[11px] uppercase tracking-wider text-[#d6cec4]">
              Matching Gear ({matches.length})
            </div>
            {matches.length === 0 ? (
              <div className="hearth-slot p-4 text-xs text-[#b9afa5] text-center">
                You don&apos;t have a matching item yet. Forge one and check back before{' '}
                {neighbor.neighborName} wanders off!
              </div>
            ) : (
              <div className="space-y-2">
                {matches.map((m, i) => {
                  const dur = getGearDurability(m.item);
                  const maxDur = getGearMaxDurability(m.item);
                  return (
                    <div
                      key={`${m.source}_${m.backpackIndex ?? i}`}
                      className="hearth-slot p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {renderItemIcon(m.item)}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#fef3c7] truncate">
                            {m.item.name}
                          </div>
                          <div className="text-[11px] text-[#b9afa5] font-mono-num">
                            {m.label} · {m.item.qualityLabel} ({m.item.qualityPoints} pts) ·{' '}
                            {m.item.isCosmic ? '∞' : `${dur}/${maxDur}`} Dur
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`neighbor-trade-btn-${i}`}
                        onClick={() => onFulfill(m.source, m.backpackIndex)}
                        className="px-4 py-2 bg-[#15803d] hover:bg-[#16a34a] border-2 border-[#86efac] text-[#fef3c7] font-pixel text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        Trade
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t-2 border-[#4d3f39] bg-[#1a141b] flex items-center justify-between gap-3">
          <button
            type="button"
            data-testid="neighbor-dismiss-btn"
            onClick={onDismiss}
            className="hearth-slot px-4 py-2.5 text-xs font-pixel text-[#fca5a5] hover:border-[#ef4444] cursor-pointer"
          >
            Send Away
          </button>
          <button
            type="button"
            onClick={onClose}
            className="hearth-slot px-5 py-2.5 text-xs font-pixel text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
};
