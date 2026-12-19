import React, { useEffect, useMemo, useState } from 'react';
import { Flame, Hammer, X } from 'lucide-react';
import { FORGEABLE_ORE_ORDER, ORES, RARITY_META, RARITY_ORDER } from '../game/data';
import { ALLOY_COAL_COST, ALLOY_ORE_COUNT, canSmeltAlloy, smeltAlloy } from '../game/logic';
import type { ForgedAlloy, HudSnapshot, OreId } from '../game/types';
import { AlloyIngotIcon, OreGemIcon } from './PixelIcons';

interface FurnaceModalProps {
  hud: HudSnapshot;
  onSmeltAlloy: (selectedOres: OreId[]) => ForgedAlloy | null;
  onSwitchToAnvil: () => void;
  onClose: () => void;
}

export const FurnaceModal: React.FC<FurnaceModalProps> = ({
  hud,
  onSmeltAlloy,
  onSwitchToAnvil,
  onClose,
}) => {
  const [selectedOres, setSelectedOres] = useState<OreId[]>([]);
  const [lastSmelted, setLastSmelted] = useState<ForgedAlloy | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const selectedCounts = useMemo(() => {
    const counts: Partial<Record<OreId, number>> = {};
    for (const id of selectedOres) {
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [selectedOres]);

  const oresByRarity = useMemo(() => {
    return RARITY_ORDER.map((rarity) => ({
      rarity,
      meta: RARITY_META[rarity],
      ores: FORGEABLE_ORE_ORDER.filter((id) => ORES[id].rarity === rarity),
    }));
  }, []);

  const previewResult = useMemo(() => {
    if (selectedOres.length !== ALLOY_ORE_COUNT) return null;
    // Preview output stats even before checking coal stock
    const tempStash = { ...hud.stash, coal: Math.max(ALLOY_COAL_COST, hud.stash.coal ?? 0) };
    for (const id of selectedOres) {
      tempStash[id] = Math.max(selectedCounts[id] ?? 1, tempStash[id] ?? 0);
    }
    return smeltAlloy(tempStash, selectedOres, 'preview')?.alloy ?? null;
  }, [selectedOres, hud.stash, selectedCounts]);

  const coalCount = hud.stash.coal ?? 0;
  const canSmelt = canSmeltAlloy(hud.stash, selectedOres);

  const handleAddOre = (oreId: OreId) => {
    if (selectedOres.length >= ALLOY_ORE_COUNT) return;
    const have = hud.stash[oreId] ?? 0;
    const used = selectedCounts[oreId] ?? 0;
    if (have - used <= 0) return;
    setSelectedOres((prev) => [...prev, oreId]);
  };

  const handleRemoveOreAt = (idx: number) => {
    setSelectedOres((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSmelt = () => {
    if (!canSmelt) return;
    const created = onSmeltAlloy(selectedOres);
    if (created) {
      setLastSmelted(created);
      setSelectedOres([]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#0b080d]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="furnace-title"
    >
      <div className="hearth-panel w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#4d3f39]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 bg-[#2a1914] border border-[#ea580c] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-[#fb923c]" />
            </div>
            <div className="min-w-0">
              <h2 id="furnace-title" className="font-pixel text-lg sm:text-xl text-[#fdba74]">
                Smelting Furnace
              </h2>
              <p className="text-xs text-[#b9afa5] mt-0.5 truncate">
                Combine any 3 ores + 1 Coal fuel to compact them into 1 Anvil slot (-28% power).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="switch-to-anvil-btn"
              onClick={onSwitchToAnvil}
              className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Anvil</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close furnace"
              className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer"
            >
              <span>Close</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Mineral Selection Grouped by Rarity */}
          <div className="lg:col-span-7 hearth-slot p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[11px] uppercase tracking-wider text-[#fb923c]">
                1. Pick 3 Ores to Melt
              </span>
              <div
                data-testid="furnace-coal-fuel"
                className="flex items-center gap-1.5 px-2.5 py-1 border border-[#475569] bg-[#14171f] text-xs"
              >
                <OreGemIcon
                  color={ORES.coal.color}
                  highlight={ORES.coal.highlight}
                  className="w-3.5 h-3.5"
                />
                <span className="text-[#cbd5e1]">Coal Fuel:</span>
                <span
                  data-testid="furnace-coal-count"
                  className={`font-mono-num font-bold ${
                    coalCount >= ALLOY_COAL_COST ? 'text-[#fef3c7]' : 'text-[#f87171]'
                  }`}
                >
                  {coalCount}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[46vh] overflow-y-auto pr-1">
              {oresByRarity.map(({ rarity, meta, ores }) => (
                <div key={rarity}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="text-[10px] font-pixel uppercase tracking-wider px-1.5 py-0.5 border"
                      style={{
                        color: meta.color,
                        borderColor: `${meta.color}55`,
                        backgroundColor: meta.bg,
                      }}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {ores.map((id) => {
                      const def = ORES[id];
                      const total = hud.stash[id] ?? 0;
                      const used = selectedCounts[id] ?? 0;
                      const remaining = total - used;
                      const disabled =
                        remaining <= 0 || selectedOres.length >= ALLOY_ORE_COUNT;

                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`furnace-ore-${id}`}
                          disabled={disabled}
                          onClick={() => handleAddOre(id)}
                          className={`p-2 border text-left transition-colors flex flex-col gap-0.5 ${
                            disabled
                              ? 'bg-[#141016] border-[#2e2624] opacity-55 cursor-not-allowed'
                              : 'bg-[#1d1720] border-[#4d3f39] hover:border-[#fb923c] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <OreGemIcon
                              color={def.color}
                              highlight={def.highlight}
                              className="w-4 h-4 shrink-0"
                            />
                            <span className="font-mono-num text-xs font-bold text-[#fef3c7]">
                              {remaining}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[#e7ded3] truncate">
                            {def.shortName}
                          </div>
                          <div className="text-[10px] font-mono-num text-[#9c9188]">
                            T{def.forgeTier} · +{def.forgePower} Pwr
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: 3-Ore Smelt Chamber + Smelted Alloys Tray */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="hearth-slot p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[11px] uppercase tracking-wider text-[#fb923c]">
                  2. Smelt Chamber ({selectedOres.length}/{ALLOY_ORE_COUNT})
                </span>
                {selectedOres.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedOres([])}
                    className="text-xs text-[#b9afa5] hover:text-[#fde68a] underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* 3 Ore Slots + 1 Coal Fuel Slot */}
              <div className="grid grid-cols-4 gap-2" data-testid="furnace-slots">
                {Array.from({ length: ALLOY_ORE_COUNT }).map((_, idx) => {
                  const oreId = selectedOres[idx];
                  const def = oreId ? ORES[oreId] : null;
                  return def ? (
                    <button
                      key={idx}
                      type="button"
                      title={`Remove ${def.shortName}`}
                      onClick={() => handleRemoveOreAt(idx)}
                      className="h-14 border-2 border-[#fb923c]/80 bg-[#261a18] hover:border-[#f87171] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <OreGemIcon
                        color={def.color}
                        highlight={def.highlight}
                        className="w-5 h-5"
                      />
                      <span className="text-[10px] text-[#fef3c7] truncate max-w-full px-1">
                        {def.shortName}
                      </span>
                    </button>
                  ) : (
                    <div
                      key={idx}
                      className="h-14 border border-dashed border-[#4d3f39] bg-[#141016] flex items-center justify-center text-[10px] font-mono-num text-[#6c625b]"
                    >
                      Ore {idx + 1}
                    </div>
                  );
                })}

                <div
                  className={`h-14 border flex flex-col items-center justify-center gap-0.5 ${
                    coalCount >= ALLOY_COAL_COST
                      ? 'border-[#64748b] bg-[#181c24]'
                      : 'border-[#ef4444]/60 bg-[#241316]'
                  }`}
                >
                  <OreGemIcon
                    color={ORES.coal.color}
                    highlight={ORES.coal.highlight}
                    className="w-4 h-4"
                  />
                  <span className="text-[10px] font-mono-num text-[#cbd5e1]">
                    1 Coal
                  </span>
                </div>
              </div>

              {/* Output Preview */}
              <div className="pt-2.5 border-t border-[#3a302c]">
                {previewResult ? (
                  <div className="flex items-center gap-3">
                    <AlloyIngotIcon
                      color={previewResult.color}
                      highlight={previewResult.highlight}
                      className="w-8 h-8 shrink-0"
                    />
                    <div className="min-w-0">
                      <div
                        className="text-[10px] font-pixel uppercase"
                        style={{ color: RARITY_META[previewResult.rarity].color }}
                      >
                        {RARITY_META[previewResult.rarity].label} Alloy
                      </div>
                      <div className="text-sm font-semibold text-[#fef3c7] truncate">
                        {previewResult.name}
                      </div>
                      <div className="text-xs font-mono-num text-[#4ade80]">
                        T{previewResult.forgeTier} · +{previewResult.forgePower} Anvil Power
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#8f857c] leading-relaxed">
                    Select any 3 ores to preview the smelted alloy (-28% forging power vs 3 raw ores, packs 3 ores into 1 Anvil slot).
                  </p>
                )}
              </div>

              <button
                type="button"
                data-testid="smelt-alloy-btn"
                disabled={!canSmelt}
                onClick={handleSmelt}
                className={`w-full py-2.5 px-4 font-pixel text-xs font-bold border-2 transition-colors ${
                  canSmelt
                    ? 'bg-[#ea580c] hover:bg-[#f97316] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                    : 'bg-[#1c161d] text-[#6c625b] border-[#3a302c] cursor-not-allowed'
                }`}
              >
                {coalCount < ALLOY_COAL_COST
                  ? 'Need 1 Coal Fuel'
                  : selectedOres.length < ALLOY_ORE_COUNT
                    ? `Pick ${ALLOY_ORE_COUNT - selectedOres.length} More Ore${ALLOY_ORE_COUNT - selectedOres.length === 1 ? '' : 's'}`
                    : 'Smelt Alloy (3 Ores + 1 Coal)'}
              </button>

              {lastSmelted && (
                <div
                  data-testid="furnace-last-smelted"
                  className="px-3 py-2 border border-[#4ade80]/50 bg-[#122419] text-xs text-[#dcfce7] flex items-center justify-between gap-2"
                >
                  <span className="truncate">
                    Smelted <strong className="text-[#fef3c7]">{lastSmelted.name}</strong>!
                  </span>
                  <button
                    type="button"
                    onClick={onSwitchToAnvil}
                    className="text-[#fde68a] underline shrink-0 cursor-pointer"
                  >
                    Use at Anvil
                  </button>
                </div>
              )}
            </div>

            {/* Stored Smelted Alloys */}
            <div className="hearth-slot p-3.5 flex-1 min-h-[110px]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-pixel text-[11px] uppercase tracking-wider text-[#fde68a]">
                  Smelted Alloys ({hud.alloys.length})
                </span>
              </div>
              {hud.alloys.length === 0 ? (
                <p className="text-xs text-[#8f857c]">
                  No alloys smelted yet. Compacting 3 ores per ingot lets you pack up to 15 ores into the 5-slot Anvil.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1" data-testid="furnace-alloy-list">
                  {hud.alloys.map((alloy) => {
                    const rarityMeta = RARITY_META[alloy.rarity];
                    return (
                      <div
                        key={alloy.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 border border-[#3a302c] bg-[#18131a]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <AlloyIngotIcon
                            color={alloy.color}
                            highlight={alloy.highlight}
                            className="w-4 h-4 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#fef3c7] truncate">
                              {alloy.name}
                            </div>
                            <div className="text-[10px] font-mono-num" style={{ color: rarityMeta.color }}>
                              {rarityMeta.label} · T{alloy.forgeTier} · +{alloy.forgePower} Pwr
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
