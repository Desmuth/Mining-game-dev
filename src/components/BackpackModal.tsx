import React, { useEffect, useState } from 'react';
import { Backpack, Coins, Flame, Hammer, ShieldAlert, Wrench, X } from 'lucide-react';
import { ORES, ORE_ORDER } from '../game/data';
import {
  MAX_STATION_UPGRADE_LEVEL,
  WEAPON_TYPE_STATS,
  getBellowsForgiveness,
  getGearDurability,
  getGearMaxDurability,
  getGearSellValue,
  getHammerForgiveness,
  getMaxForgeSlots,
  getOreSellValue,
  getStationUpgradeCost,
  getWeaponType,
} from '../game/logic';
import type { ForgedGearItem, HudSnapshot, OreId } from '../game/types';
import { ArmorIcon, OreGemIcon, PickaxeIcon, WeaponIcon } from './PixelIcons';

interface BackpackModalProps {
  hud: HudSnapshot;
  initialTab?: 'inventory' | 'upgrades';
  onEquipGear: (index: number) => void;
  onSellGear: (index: number) => void;
  onSellOre: (oreId: OreId, amount: number) => void;
  onUpgradeStation: (station: 'anvil' | 'hammer' | 'bellows') => void;
  onOpenForge?: () => void;
  onClose: () => void;
}

export const BackpackModal: React.FC<BackpackModalProps> = ({
  hud,
  initialTab = 'inventory',
  onEquipGear,
  onSellGear,
  onSellOre,
  onUpgradeStation,
  onOpenForge,
  onClose,
}) => {
  const [tab, setTab] = useState<'inventory' | 'upgrades'>(initialTab);
  const inCave = hud.zone === 'cave';

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyB') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const stockedOres = ORE_ORDER.filter((id) => (hud.stash[id] ?? 0) > 0);
  const equippedList: ForgedGearItem[] = [hud.weapon, hud.pickaxe, hud.armor];

  const renderGearIcon = (item: ForgedGearItem, cls = 'w-6 h-6') => {
    if (item.category === 'weapon') {
      return (
        <WeaponIcon
          weaponType={getWeaponType(item)}
          color={item.color}
          accent={item.accentColor}
          className={`${cls} shrink-0`}
        />
      );
    }
    if (item.category === 'pickaxe') {
      return <PickaxeIcon color={item.color} accent={item.accentColor} className={`${cls} shrink-0`} />;
    }
    return <ArmorIcon color={item.color} accent={item.accentColor} className={`${cls} shrink-0`} />;
  };

  const formatStats = (item: ForgedGearItem) => {
    if (item.category === 'weapon') {
      const cfg = WEAPON_TYPE_STATS[getWeaponType(item)];
      return `${item.damage} DMG · ${cfg.range} Reach · ${cfg.speedLabel}`;
    }
    if (item.category === 'pickaxe') return `${item.minePower} PWR · T${item.unlockTier}`;
    const drPct = Math.round((item.damageReduction ?? 0) * 100);
    const oxPart = item.isSpaceArmor && item.maxOxygen ? ` · ${item.maxOxygen}s O₂` : '';
    return `${item.maxHp} HP · ${drPct}% DR · ${item.lightRadius} Light${oxPart}`;
  };

  const renderDurabilityBar = (item: ForgedGearItem) => {
    if (item.isCelestial || item.isCosmic || hud.settings.unbreakableGear) {
      return (
        <div className="mt-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono-num">
            <span className="text-[#c084fc]">Durability</span>
            <span className="text-[#e9d5ff] font-bold">∞ Unbreakable</span>
          </div>
          <div className="h-1.5 w-full bg-[#120d13] border border-[#a855f7]/60 mt-0.5 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-[#a855f7] via-[#38bdf8] to-[#fde047]" />
          </div>
        </div>
      );
    }
    const dur = getGearDurability(item);
    const maxDur = getGearMaxDurability(item);
    const pct = Math.max(0, Math.min(100, Math.round((dur / Math.max(1, maxDur)) * 100)));
    const barColor = pct <= 25 ? '#ef4444' : pct <= 55 ? '#f59e0b' : '#4ade80';
    return (
      <div className="mt-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono-num">
          <span className="text-[#9c9188]">Durability</span>
          <span style={{ color: barColor }}>
            {dur}/{maxDur} ({pct}%)
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#120d13] border border-[#3a302c] mt-0.5 overflow-hidden">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${pct}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
    );
  };

  const anvilLevel = hud.upgrades.anvilLevel;
  const hammerLevel = hud.upgrades.hammerLevel;
  const bellowsLevel = hud.upgrades.bellowsLevel;

  const anvilCost = getStationUpgradeCost(anvilLevel);
  const hammerCost = getStationUpgradeCost(hammerLevel);
  const bellowsCost = getStationUpgradeCost(bellowsLevel);

  const curHammerCfg = getHammerForgiveness(hammerLevel);
  const nextHammerCfg =
    hammerLevel < MAX_STATION_UPGRADE_LEVEL ? getHammerForgiveness(hammerLevel + 1) : null;

  const curBellowsCfg = getBellowsForgiveness(bellowsLevel);
  const nextBellowsCfg =
    bellowsLevel < MAX_STATION_UPGRADE_LEVEL ? getBellowsForgiveness(bellowsLevel + 1) : null;

  return (
    <div
      data-testid="backpack-modal"
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#0b080d]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-title"
    >
      <div className="hearth-panel w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#4d3f39]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#1f1722] border border-[#f59e0b]/60 flex items-center justify-center shrink-0">
              <Backpack className="w-5 h-5 text-[#fde68a]" />
            </div>
            <div>
              <h2 id="backpack-title" className="font-pixel text-lg sm:text-xl text-[#fde68a]">
                Backpack &amp; Forge Upgrades
              </h2>
              <p className="text-xs text-[#b9afa5] mt-0.5">
                {inCave
                  ? 'Viewing gear & stash — return to the Garden Smithy to swap gear, sell items, or upgrade stations.'
                  : 'Swap stored gear, sell spare ores & equipment for Gold, and upgrade your Anvil, Hammer & Bellows.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="backpack-gold"
              className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 border-[#fbbf24]/60"
            >
              <Coins className="w-4 h-4 text-[#facc15]" />
              <span className="font-mono-num text-sm font-bold text-[#fde047]">
                {hud.gold}G
              </span>
            </div>
            {!inCave && onOpenForge && (
              <button
                type="button"
                onClick={onOpenForge}
                className="hearth-slot px-3 py-1.5 text-xs font-pixel text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
              >
                Anvil
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close backpack"
              className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer"
            >
              <span>Close</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-nav Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-[#3a302c]">
          <button
            type="button"
            data-testid="backpack-tab-inventory"
            onClick={() => setTab('inventory')}
            className={`px-4 py-2 font-pixel text-xs border-t-2 border-x-2 transition-colors cursor-pointer ${
              tab === 'inventory'
                ? 'bg-[#261d24] border-[#f59e0b] text-[#fde68a]'
                : 'bg-[#151117] border-[#3a302c] text-[#9c9188] hover:text-[#e7ded3]'
            }`}
          >
            Gear &amp; Sell ({hud.backpackGear.length})
          </button>
          <button
            type="button"
            data-testid="backpack-tab-upgrades"
            onClick={() => setTab('upgrades')}
            className={`px-4 py-2 font-pixel text-xs border-t-2 border-x-2 transition-colors cursor-pointer ${
              tab === 'upgrades'
                ? 'bg-[#261d24] border-[#f59e0b] text-[#fde68a]'
                : 'bg-[#151117] border-[#3a302c] text-[#9c9188] hover:text-[#e7ded3]'
            }`}
          >
            Station Upgrades (Anvil {anvilLevel} · Hammer {hammerLevel} · Bellows {bellowsLevel})
          </button>
        </div>

        {/* Body */}
        {tab === 'inventory' ? (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
            {inCave && (
              <div className="hearth-slot px-3.5 py-2.5 border-[#ef4444]/60 bg-[#231418] flex items-center gap-2 text-xs text-[#fecaca]">
                <ShieldAlert className="w-4 h-4 text-[#f87171] shrink-0" />
                <span>You are inside the Secret Cave. Climb or Rope Home to equip, sell, or upgrade.</span>
              </div>
            )}

            {/* Currently Equipped Gear Durability Overview */}
            <div>
              <div className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b] mb-2">
                Equipped Loadout
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {equippedList.map((eq) => (
                  <div
                    key={eq.category}
                    className={`hearth-slot p-3 ${
                      eq.isCelestial
                        ? 'border-[#67e8f9] shadow-[0_0_14px_rgba(103,232,249,0.45)]'
                        : eq.isMaster
                          ? 'border-[#facc15]/85 shadow-[0_0_12px_rgba(250,204,21,0.3)]'
                          : eq.isCosmic
                            ? 'border-[#c084fc]/80 shadow-[0_0_12px_rgba(192,132,252,0.28)]'
                            : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {renderGearIcon(eq, 'w-6 h-6')}
                      <div className="min-w-0">
                        <div className="text-[10px] font-pixel uppercase text-[#9c9188] flex items-center gap-1.5 flex-wrap">
                          <span>
                            {eq.category === 'weapon'
                              ? WEAPON_TYPE_STATS[getWeaponType(eq)].label
                              : eq.category === 'pickaxe'
                                ? 'Pickaxe'
                                : eq.isSpaceArmor
                                  ? 'Spacesuit'
                                  : 'Armor'}
                          </span>
                          {eq.isMaster && (
                            <span className="px-1 py-0.5 bg-[#422006] border border-[#facc15] text-[8px] text-[#fde047]">
                              MASTER
                            </span>
                          )}
                          {eq.isCelestial ? (
                            <span className="px-1 py-0.5 bg-[#082f49] border border-[#67e8f9] text-[8px] text-[#67e8f9]">
                              CELESTIAL · +50%
                            </span>
                          ) : eq.isCosmic ? (
                            <span className="px-1 py-0.5 bg-[#3b0764] border border-[#c084fc] text-[8px] text-[#f0abfc]">
                              COSMIC · 100
                            </span>
                          ) : null}
                        </div>
                        <div
                          className={`text-xs font-semibold truncate ${
                            eq.isCelestial
                              ? 'text-[#67e8f9]'
                              : eq.isMaster
                                ? 'text-[#fde047]'
                                : eq.isCosmic
                                  ? 'text-[#f0abfc]'
                                  : 'text-[#fef3c7]'
                          }`}
                        >
                          {eq.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-[#b9afa5]">
                          {formatStats(eq)}
                        </div>
                      </div>
                    </div>
                    {renderDurabilityBar(eq)}
                  </div>
                ))}
              </div>
            </div>

            {/* Spare Gear Stored in Backpack */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]">
                  Spare Gear in Backpack ({hud.backpackGear.length})
                </span>
                <span className="text-[11px] text-[#9c9188]">
                  Swapped gear goes here · Worn gear sells for less · Breaks at 0
                </span>
              </div>
              {hud.backpackGear.length === 0 ? (
                <div className="hearth-slot p-4 text-xs text-[#8f857c]">
                  No spare gear stored yet. Forge items or equip new ones to stash your previous gear here.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {hud.backpackGear.map((item, idx) => {
                    const sellGold = getGearSellValue(item);
                    return (
                      <div
                        key={item.id ?? `${item.name}_${idx}`}
                        data-testid={`backpack-gear-card-${idx}`}
                        className={`hearth-slot p-3 flex flex-col justify-between gap-2 ${
                          item.isCelestial
                            ? 'border-[#67e8f9] shadow-[0_0_14px_rgba(103,232,249,0.45)]'
                            : item.isMaster
                              ? 'border-[#facc15]/85 shadow-[0_0_12px_rgba(250,204,21,0.3)]'
                              : item.isCosmic
                                ? 'border-[#c084fc]/80 shadow-[0_0_12px_rgba(192,132,252,0.28)]'
                                : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2.5">
                            {renderGearIcon(item, 'w-6 h-6')}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    item.isCelestial
                                      ? 'text-[#67e8f9]'
                                      : item.isMaster
                                        ? 'text-[#fde047]'
                                        : item.isCosmic
                                          ? 'text-[#f0abfc]'
                                          : 'text-[#fef3c7]'
                                  }`}
                                >
                                  {item.name}
                                </span>
                                {item.isMaster && (
                                  <span className="px-1 py-0.5 bg-[#422006] border border-[#facc15] font-pixel text-[8px] text-[#fde047] shrink-0">
                                    MASTER
                                  </span>
                                )}
                                {item.isCelestial ? (
                                  <span className="px-1 py-0.5 bg-[#082f49] border border-[#67e8f9] font-pixel text-[8px] text-[#67e8f9] shrink-0">
                                    CELESTIAL
                                  </span>
                                ) : item.isCosmic ? (
                                  <span className="px-1 py-0.5 bg-[#3b0764] border border-[#c084fc] font-pixel text-[8px] text-[#f0abfc] shrink-0">
                                    COSMIC
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[11px] font-mono-num text-[#4ade80]">
                                {formatStats(item)}
                              </div>
                            </div>
                          </div>
                          {renderDurabilityBar(item)}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            data-testid={`equip-gear-btn-${idx}`}
                            disabled={inCave}
                            onClick={() => onEquipGear(idx)}
                            className={`flex-1 py-1.5 text-[11px] font-pixel border transition-colors ${
                              inCave
                                ? 'bg-[#151117] border-[#322928] text-[#6c625b] cursor-not-allowed'
                                : 'bg-[#251c24] border-[#f59e0b]/70 text-[#fde68a] hover:bg-[#33242b] cursor-pointer'
                            }`}
                          >
                            Equip
                          </button>
                          <button
                            type="button"
                            data-testid={`sell-gear-btn-${idx}`}
                            disabled={inCave || sellGold <= 0}
                            onClick={() => onSellGear(idx)}
                            className={`flex-1 py-1.5 text-[11px] font-pixel border transition-colors ${
                              inCave || sellGold <= 0
                                ? 'bg-[#151117] border-[#322928] text-[#6c625b] cursor-not-allowed'
                                : 'bg-[#3f2912] border-[#fbbf24]/80 text-[#fde047] hover:bg-[#573818] cursor-pointer'
                            }`}
                          >
                            Sell +{sellGold}G
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Spare Ores to Sell */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]">
                  Spare Ores ({inCave ? 'Chest' : 'Sell for Gold'})
                </span>
                <span className="text-[11px] text-[#9c9188]">
                  Sell extra ores from your Smithy Chest to fund station upgrades
                </span>
              </div>
              {stockedOres.length === 0 ? (
                <div className="hearth-slot p-4 text-xs text-[#8f857c]">
                  Your Smithy Chest has no ores to sell right now. Mine ores in the cave and bank them home!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {stockedOres.map((oreId) => {
                    const count = hud.stash[oreId] ?? 0;
                    const def = ORES[oreId];
                    const unitVal = getOreSellValue(oreId);
                    const totalVal = unitVal * count;
                    return (
                      <div
                        key={oreId}
                        data-testid={`backpack-ore-${oreId}`}
                        className="hearth-slot p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <OreGemIcon
                            color={def.color}
                            highlight={def.highlight}
                            className="w-5 h-5 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fef3c7] truncate">
                              {def.shortName}{' '}
                              <span className="font-mono-num text-[#fde68a]">x{count}</span>
                            </div>
                            <div className="text-[10px] font-mono-num text-[#9c9188]">
                              {unitVal}G each
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            data-testid={`sell-ore-1-${oreId}`}
                            disabled={inCave}
                            onClick={() => onSellOre(oreId, 1)}
                            className={`px-2 py-1 text-[10px] font-mono-num font-bold border ${
                              inCave
                                ? 'bg-[#151117] border-[#322928] text-[#6c625b] cursor-not-allowed'
                                : 'bg-[#2a1d13] border-[#f59e0b]/70 text-[#fde047] hover:bg-[#422b18] cursor-pointer'
                            }`}
                          >
                            1 (+{unitVal}G)
                          </button>
                          {count > 1 && (
                            <button
                              type="button"
                              data-testid={`sell-ore-all-${oreId}`}
                              disabled={inCave}
                              onClick={() => onSellOre(oreId, count)}
                              className={`px-2 py-1 text-[10px] font-mono-num font-bold border ${
                                inCave
                                  ? 'bg-[#151117] border-[#322928] text-[#6c625b] cursor-not-allowed'
                                  : 'bg-[#422810] border-[#fbbf24] text-[#fef08a] hover:bg-[#5c3614] cursor-pointer'
                              }`}
                            >
                              All (+{totalVal}G)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {inCave && (
              <div className="hearth-slot px-3.5 py-2.5 border-[#ef4444]/60 bg-[#231418] flex items-center gap-2 text-xs text-[#fecaca]">
                <ShieldAlert className="w-4 h-4 text-[#f87171] shrink-0" />
                <span>Return to the Garden Smithy to purchase workshop upgrades.</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Anvil Upgrade Card */}
              <div
                data-testid="upgrade-card-anvil"
                className="hearth-slot p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-[#fde68a]" />
                      <h3 className="font-pixel text-sm text-[#fef3c7]">Blacksmith Anvil</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#fbbf24]">
                      Lv.{anvilLevel}/{MAX_STATION_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="text-xs text-[#b9afa5] leading-relaxed">
                    Expands crucible capacity so you can combine more metals in one craft (1 slot up to 6 slots).
                  </p>
                  <div className="p-2.5 bg-[#151117] border border-[#3a302c] text-xs font-mono-num space-y-1">
                    <div className="text-[#4ade80]">
                      Current: {getMaxForgeSlots(anvilLevel)} Crucible Slot
                      {getMaxForgeSlots(anvilLevel) === 1 ? '' : 's'}
                    </div>
                    {anvilLevel < MAX_STATION_UPGRADE_LEVEL ? (
                      <div className="text-[#fde68a]">
                        Next Lv.{anvilLevel + 1}: {getMaxForgeSlots(anvilLevel + 1)} Crucible Slots
                      </div>
                    ) : (
                      <div className="text-[#fbbf24]">Maximum Capacity Reached</div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="upgrade-anvil-btn"
                  disabled={inCave || anvilCost === null || hud.gold < anvilCost}
                  onClick={() => onUpgradeStation('anvil')}
                  className={`w-full py-2.5 px-3 font-pixel text-xs font-bold border-2 transition-colors ${
                    anvilCost === null
                      ? 'bg-[#152419] border-[#4ade80]/60 text-[#86efac] cursor-default'
                      : !inCave && hud.gold >= anvilCost
                        ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                        : 'bg-[#1a151c] border-[#3a302c] text-[#6c625b] cursor-not-allowed'
                  }`}
                >
                  {anvilCost === null ? 'MAX LEVEL' : `Upgrade · ${anvilCost}G`}
                </button>
              </div>

              {/* Hammer Upgrade Card */}
              <div
                data-testid="upgrade-hammer-btn-card"
                className="hearth-slot p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Hammer className="w-5 h-5 text-[#38bdf8]" />
                      <h3 className="font-pixel text-sm text-[#fef3c7]">Forging Hammer</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#38bdf8]">
                      Lv.{hammerLevel}/{MAX_STATION_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="text-xs text-[#b9afa5] leading-relaxed">
                    Widens the sweet spots on the anvil timing bar and slows the spark for cleaner strikes.
                  </p>
                  <div className="p-2.5 bg-[#151117] border border-[#3a302c] text-xs font-mono-num space-y-1">
                    <div className="text-[#4ade80]">
                      Current: {Math.round(curHammerCfg.zoneScale * 100)}% Hit Zones ·{' '}
                      {Math.round(curHammerCfg.speedScale * 100)}% Speed
                    </div>
                    {nextHammerCfg ? (
                      <div className="text-[#fde68a]">
                        Next Lv.{hammerLevel + 1}: {Math.round(nextHammerCfg.zoneScale * 100)}% Zones ·{' '}
                        {Math.round(nextHammerCfg.speedScale * 100)}% Speed
                      </div>
                    ) : (
                      <div className="text-[#fbbf24]">Masterwork Balance Reached</div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="upgrade-hammer-btn"
                  disabled={inCave || hammerCost === null || hud.gold < hammerCost}
                  onClick={() => onUpgradeStation('hammer')}
                  className={`w-full py-2.5 px-3 font-pixel text-xs font-bold border-2 transition-colors ${
                    hammerCost === null
                      ? 'bg-[#152419] border-[#4ade80]/60 text-[#86efac] cursor-default'
                      : !inCave && hud.gold >= hammerCost
                        ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                        : 'bg-[#1a151c] border-[#3a302c] text-[#6c625b] cursor-not-allowed'
                  }`}
                >
                  {hammerCost === null ? 'MAX LEVEL' : `Upgrade · ${hammerCost}G`}
                </button>
              </div>

              {/* Bellows Upgrade Card */}
              <div
                data-testid="upgrade-bellows-card"
                className="hearth-slot p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-5 h-5 text-[#fb923c]" />
                      <h3 className="font-pixel text-sm text-[#fef3c7]">Hearth Bellows</h3>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#fb923c]">
                      Lv.{bellowsLevel}/{MAX_STATION_UPGRADE_LEVEL}
                    </span>
                  </div>
                  <p className="text-xs text-[#b9afa5] leading-relaxed">
                    Widens the White-Hot heat zones and stabilizes cooling &amp; pumping for easier heat control.
                  </p>
                  <div className="p-2.5 bg-[#151117] border border-[#3a302c] text-xs font-mono-num space-y-1">
                    <div className="text-[#4ade80]">
                      Current: {Math.round(curBellowsCfg.zoneScale * 100)}% Heat Band ·{' '}
                      {Math.round(curBellowsCfg.coolRateMult * 100)}% Cooling
                    </div>
                    {nextBellowsCfg ? (
                      <div className="text-[#fde68a]">
                        Next Lv.{bellowsLevel + 1}: {Math.round(nextBellowsCfg.zoneScale * 100)}% Band ·{' '}
                        {Math.round(nextBellowsCfg.coolRateMult * 100)}% Cooling
                      </div>
                    ) : (
                      <div className="text-[#fbbf24]">Eternal Hearth Reached</div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="upgrade-bellows-btn"
                  disabled={inCave || bellowsCost === null || hud.gold < bellowsCost}
                  onClick={() => onUpgradeStation('bellows')}
                  className={`w-full py-2.5 px-3 font-pixel text-xs font-bold border-2 transition-colors ${
                    bellowsCost === null
                      ? 'bg-[#152419] border-[#4ade80]/60 text-[#86efac] cursor-default'
                      : !inCave && hud.gold >= bellowsCost
                        ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                        : 'bg-[#1a151c] border-[#3a302c] text-[#6c625b] cursor-not-allowed'
                  }`}
                >
                  {bellowsCost === null ? 'MAX LEVEL' : `Upgrade · ${bellowsCost}G`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
