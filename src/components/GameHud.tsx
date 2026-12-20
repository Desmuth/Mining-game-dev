import React from 'react';
import { Volume2, VolumeX, Pause, Settings, Lock, Backpack, Wind, Zap } from 'lucide-react';
import { GEMS, LEVELS_PER_REGION, ORES, ORE_ORDER, getLevelInRegion } from '../game/data';
import {
  FURNACE_UNLOCK_DEPTH,
  GEM_SYSTEM_UNLOCK_DEPTH,
  WEAPON_TYPE_STATS,
  getGearDurability,
  getGearMaxDurability,
  getGemElementalDamage,
  getPickaxeOreDropRateBonus,
  getWeaponType,
  isFurnaceUnlocked,
  isGemSystemUnlocked,
} from '../game/logic';
import type { HudSnapshot, ToolSlot } from '../game/types';
import {
  AlloyIngotIcon,
  ElementGemIcon,
  EssenceOrbIcon,
  HeartPixelIcon,
  OreGemIcon,
  PickaxeIcon,
  WeaponIcon,
} from './PixelIcons';

interface GameHudProps {
  hud: HudSnapshot;
  isTouchDevice?: boolean;
  onSelectTool: (tool: ToolSlot) => void;
  onRoll: () => void;
  onAbility: () => void;
  onInteract: () => void;
  onRopeHome: () => void;
  onOpenForge: () => void;
  onOpenFurnace: () => void;
  onOpenGems: () => void;
  onOpenRaces: () => void;
  onOpenBackpack: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isTouchDevice = false,
  onSelectTool,
  onRoll,
  onAbility,
  onInteract,
  onRopeHome,
  onOpenForge,
  onOpenFurnace,
  onOpenGems,
  onOpenRaces,
  onOpenBackpack,
  onOpenSettings,
  onToggleMute,
  onPause,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const weapon = hud.weapon;
  const pickaxe = hud.pickaxe;

  const inField =
    hud.zone === 'cave' ||
    hud.zone === 'space' ||
    hud.zone === 'spaceship' ||
    hud.zone === 'dungeon';
  const inSpace = hud.zone === 'space' || hud.zone === 'spaceship';
  const activeInventory = inField ? hud.satchel : hud.stash;
  const visibleOres = ORE_ORDER.filter((id) => (activeInventory[id] ?? 0) > 0);
  const alloyCount = hud.zone === 'surface' ? hud.alloys.length : 0;
  const essenceCount = inField ? hud.satchelEssences : hud.essences;
  const gemCount = inField ? hud.satchelGems.length : hud.gems.length;
  const oxygenVal = Math.max(0, hud.oxygen ?? 0);
  const maxOxygenVal = Math.max(0, hud.maxOxygen ?? 0);
  const oxPct = maxOxygenVal > 0 ? Math.max(0, Math.min(100, (oxygenVal / maxOxygenVal) * 100)) : 0;
  const weaponGem = weapon.infusedGem ? GEMS[weapon.infusedGem.type] : null;
  const weaponElemDmg = weapon.infusedGem ? getGemElementalDamage(weapon.infusedGem) : 0;
  const pickDropBonusPct = Math.round(getPickaxeOreDropRateBonus(pickaxe) * 100);
  const weaponDur = getGearDurability(weapon);
  const weaponMaxDur = getGearMaxDurability(weapon);
  const pickDur = getGearDurability(pickaxe);
  const pickMaxDur = getGearMaxDurability(pickaxe);
  const furnaceUnlocked = isFurnaceUnlocked(hud.stats.maxDepthReached);
  const gemSystemUnlocked = isGemSystemUnlocked(hud.stats.maxDepthReached);
  const livingFoes = hud.livingEnemiesCount ?? 0;
  const weaponType = getWeaponType(weapon);
  const effectiveAbilityType = weapon.abilityWeaponType ?? weaponType;
  const weaponCfg = WEAPON_TYPE_STATS[effectiveAbilityType];
  const isHoldingPick = hud.activeTool === 'pickaxe';
  const abilityShort = isHoldingPick
    ? 'Fortune'
    : effectiveAbilityType === 'sword'
      ? 'Dash'
      : effectiveAbilityType === 'greataxe'
        ? 'Spin'
        : effectiveAbilityType === 'katana' || effectiveAbilityType === 'master'
          ? 'Blink'
          : 'Throw';
  const armorDrPct = Math.round((hud.armor.damageReduction ?? 0) * 100);
  const rollCd = hud.rollCooldown ?? 0;
  const abilityCd = isHoldingPick ? (hud.fortuneCooldown ?? 0) : (hud.abilityCooldown ?? 0);
  const fortuneActive = (hud.fortuneTimer ?? 0) > 0;
  const activeItemIsMaster = isHoldingPick ? Boolean(pickaxe.isMaster) : Boolean(weapon.isMaster);
  const activeItemIsCelestial = isHoldingPick ? Boolean(pickaxe.isCelestial) : Boolean(weapon.isCelestial);
  const rollIsMaster = Boolean(weapon.isMaster);
  const pickMult = pickaxe.dropRateMult ?? 1;

  const oreStrip = (
    <div
      className={`hearth-panel px-3.5 py-2 pointer-events-auto overflow-x-auto ${
        isTouchDevice ? 'max-w-[92vw]' : 'max-w-[54vw]'
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="font-pixel text-[11px] uppercase tracking-widest text-[#d6cec4] whitespace-nowrap">
          {inField ? 'Satchel' : 'Chest'}
        </span>
        {visibleOres.length === 0 && alloyCount === 0 && essenceCount === 0 && gemCount === 0 ? (
          <span className="text-xs text-[#8f857c] whitespace-nowrap">
            {inSpace ? 'Mine floating asteroids' : hud.zone === 'cave' ? 'Mine ore rocks nearby' : 'No ores stored'}
          </span>
        ) : (
          <div className="flex items-center gap-3">
            {essenceCount > 0 && (
              <div
                title={`${essenceCount} Monster Essence`}
                className="flex items-center gap-1.5 whitespace-nowrap"
              >
                <EssenceOrbIcon className="w-4 h-4" />
                <span className="text-xs text-[#e9d5ff] hidden md:inline">Essence</span>
                <span className="font-mono-num text-xs font-bold text-[#f5d0fe]">
                  {essenceCount}
                </span>
              </div>
            )}
            {gemCount > 0 && (
              <div
                title={`${gemCount} Elemental Gem${gemCount === 1 ? '' : 's'}`}
                className="flex items-center gap-1.5 whitespace-nowrap"
              >
                <ElementGemIcon color="#38bdf8" highlight="#e0f2fe" className="w-4 h-4" />
                <span className="text-xs text-[#bae6fd] hidden md:inline">Gems</span>
                <span className="font-mono-num text-xs font-bold text-[#fef3c7]">
                  {gemCount}
                </span>
              </div>
            )}
            {alloyCount > 0 && (
              <div
                title={`${alloyCount} Smelted Alloy${alloyCount === 1 ? '' : 's'}`}
                className="flex items-center gap-1.5 whitespace-nowrap"
              >
                <AlloyIngotIcon color="#f59e0b" highlight="#fef08a" className="w-4 h-4" />
                <span className="text-xs text-[#fdba74] hidden md:inline">Alloys</span>
                <span className="font-mono-num text-xs font-bold text-[#fde68a]">
                  {alloyCount}
                </span>
              </div>
            )}
            {visibleOres.map((id) => {
              const def = ORES[id];
              return (
                <div
                  key={id}
                  title={def.isFuel ? `${def.name} (Furnace Fuel)` : def.name}
                  className="flex items-center gap-1.5 whitespace-nowrap"
                >
                  <OreGemIcon color={def.color} highlight={def.highlight} className="w-4 h-4" />
                  <span className="text-xs text-[#d6cec4] hidden md:inline">
                    {def.isFuel ? 'Fuel' : def.shortName}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#fef3c7]">
                    {activeInventory[id]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Row: Vitality & Depth (left) + Utility Icons (right) */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left Cluster (+ Satchel tucked underneath on touch devices so bottom corners stay clear for thumbs) */}
        <div className="flex flex-col items-start gap-2 min-w-0">
          <div className="hearth-panel px-2.5 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 sm:gap-3 pointer-events-auto max-w-full">
            <HeartPixelIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="w-[74px] sm:w-[155px] shrink-0">
              <div className="flex items-baseline justify-between gap-1 text-xs">
                <span className="font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider text-[#d6cec4]">
                  HP
                </span>
                <span className="font-mono-num font-bold text-xs sm:text-sm text-[#fef3c7] whitespace-nowrap">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="relative h-2 sm:h-2.5 w-full bg-[#130e14] border border-[#4d3f39] mt-1 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#fca5a5]/50 transition-all duration-500"
                  style={{ width: `${hpPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#dc2626] transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
            {armorDrPct > 0 && (
              <span
                data-testid="hud-armor-dr"
                title={`Equipped armor reduces incoming damage by ${armorDrPct}%`}
                className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 border border-[#60a5fa]/60 bg-[#0f1c2e] text-[#bae6fd] shrink-0 whitespace-nowrap"
              >
                {armorDrPct}% DR
              </span>
            )}

            <div className="h-6 sm:h-7 w-[1px] bg-[#4d3f39] shrink-0" aria-hidden="true" />

            <div className="leading-tight min-w-0">
              <div
                className={`font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider whitespace-nowrap ${
                  inSpace ? 'text-[#67e8f9]' : 'text-[#f59e0b]'
                }`}
              >
                {hud.zone === 'surface'
                  ? 'Surface'
                  : hud.zone === 'space'
                    ? 'Space'
                    : hud.zone === 'spaceship'
                      ? hud.spaceshipCleared
                        ? 'Ship · Cleared'
                        : `Wave ${hud.spaceshipWave ?? 1}/${hud.spaceshipTotalWaves ?? 3}`
                      : hud.zone === 'dungeon'
                        ? hud.dungeonCleared
                          ? 'Sanctum · Cleared'
                          : `Wave ${hud.dungeonWave ?? 1}/${hud.dungeonTotalWaves ?? 3}`
                        : `D${hud.depth} · Lv ${getLevelInRegion(hud.depth)}/${LEVELS_PER_REGION}`}
              </div>
              <div className="text-[11px] sm:text-xs font-semibold text-[#f5efe6] truncate max-w-[110px] sm:max-w-none flex items-center gap-1.5">
                <span className="truncate">{hud.biomeName}</span>
                {(hud.zone === 'cave' || hud.zone === 'spaceship' || hud.zone === 'dungeon') && (
                  <span
                    data-testid="hud-living-foes"
                    className={`font-mono-num text-[10px] px-1.5 py-0.5 border shrink-0 ${
                      livingFoes > 0
                        ? 'border-[#ef4444]/60 bg-[#2a1216] text-[#fca5a5]'
                        : 'border-[#4ade80]/60 bg-[#0f2418] text-[#86efac]'
                    }`}
                  >
                    {livingFoes > 0 ? `${livingFoes} Foes` : 'Cleared'}
                  </span>
                )}
                {inSpace && (hud.equippedPowerLevel ?? 0) > 0 && (
                  <span
                    data-testid="hud-space-power"
                    title="Space enemies scale with your average equipped gear power level"
                    className="font-mono-num text-[10px] px-1.5 py-0.5 border border-[#38bdf8]/60 bg-[#0c1f2e] text-[#bae6fd] shrink-0"
                  >
                    PWR {hud.equippedPowerLevel}
                  </span>
                )}
                {weapon.infusedGem?.type === 'amethyst' && (hud.amethystOrbCount ?? 0) > 0 && (
                  <span className="font-mono-num text-[10px] px-1.5 py-0.5 border border-[#c084fc]/70 bg-[#2e1065] text-[#f3e8ff] shrink-0">
                    {weapon.infusedGem.evolved ? '★' : '●'} {hud.amethystOrbCount}/{hud.amethystMaxOrbs ?? 4}
                  </span>
                )}
                {fortuneActive && (
                  <span className="font-mono-num text-[10px] px-1.5 py-0.5 border border-[#facc15]/80 bg-[#422006] text-[#fef08a] shrink-0">
                    Fortune {Math.ceil(hud.fortuneTimer ?? 0)}s
                  </span>
                )}
              </div>
            </div>
          </div>

          {inSpace && (
            <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
              <div
                data-testid="hud-oxygen-bar"
                className="hearth-panel px-3 py-1.5 flex items-center gap-2.5 border-[#0ea5e9]/70"
              >
                <span className="font-pixel text-[10px] uppercase tracking-wider text-[#67e8f9]">
                  O₂
                </span>
                <div className="w-[110px] sm:w-[155px] h-2.5 bg-[#082032] border border-[#0284c7]/80 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      oxygenVal <= 0
                        ? 'bg-[#ef4444]'
                        : oxPct < 25
                          ? 'bg-[#f97316]'
                          : 'bg-[#22d3ee]'
                    }`}
                    style={{ width: `${oxygenVal <= 0 ? 100 : oxPct}%` }}
                  />
                </div>
                <span
                  className={`font-mono-num text-xs font-bold whitespace-nowrap ${
                    oxygenVal <= 0 ? 'text-[#f87171]' : 'text-[#e0f2fe]'
                  }`}
                >
                  {oxygenVal <= 0 ? 'NO AIR!' : `${Math.ceil(oxygenVal)}s/${Math.round(maxOxygenVal)}s`}
                </span>
              </div>
              <button
                type="button"
                data-testid="hud-go-home-btn"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRopeHome();
                }}
                className="hearth-panel px-3.5 py-2 text-xs font-pixel text-[#fef08a] border-[#38bdf8]/80 hover:border-[#facc15] hover:bg-[#1e293b] transition-colors cursor-pointer whitespace-nowrap"
              >
                {hud.zone === 'spaceship' ? 'Exit Ship' : 'Go Home'}
              </button>
            </div>
          )}

          {isTouchDevice && oreStrip}
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {!hud.forgeOpen && !hud.furnaceOpen && !hud.gemModalOpen && !hud.backpackOpen && !hud.raceModalOpen && (
            <button
              type="button"
              data-testid="hud-backpack-btn"
              tabIndex={-1}
              title="Open Backpack & Station Upgrades [B]"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenBackpack();
              }}
              className="hearth-panel px-2.5 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs font-pixel text-[#fde047] hover:border-[#fbbf24] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
            >
              <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Bag · {hud.gold}G</span>
            </button>
          )}
          {hud.zone === 'surface' &&
            !hud.forgeOpen &&
            !hud.furnaceOpen &&
            !hud.gemModalOpen &&
            !hud.backpackOpen &&
            !hud.raceModalOpen && (
              <>
                <button
                  type="button"
                  data-testid="hud-races-btn"
                  tabIndex={-1}
                  title="Open Race Altar (Roll & Equip up to 3 Races)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenRaces();
                  }}
                  className="hearth-panel px-2.5 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs font-pixel text-[#f5d0fe] hover:border-[#e879f9] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Races
                </button>
                <button
                  type="button"
                  data-testid="hud-gems-btn"
                  tabIndex={-1}
                  title={
                    gemSystemUnlocked
                      ? 'Open Gem Infusion Pedestal'
                      : `View Gem Bag (Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH})`
                  }
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenGems();
                  }}
                  className={`hearth-panel px-2.5 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    gemSystemUnlocked
                      ? 'text-[#e9d5ff] hover:border-[#c084fc]'
                      : 'text-[#a78bfa]/75 hover:border-[#c084fc]/60'
                  }`}
                >
                  {!gemSystemUnlocked && <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />}
                  <span>Gems{gemSystemUnlocked ? '' : ` · D${GEM_SYSTEM_UNLOCK_DEPTH}`}</span>
                </button>
                <button
                  type="button"
                  data-testid="hud-furnace-btn"
                  tabIndex={-1}
                  title={
                    furnaceUnlocked
                      ? 'Open Alloy Furnace'
                      : `Alloy Furnace unlocks at Depth ${FURNACE_UNLOCK_DEPTH}`
                  }
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenFurnace();
                  }}
                  className={`hearth-panel px-2.5 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    furnaceUnlocked
                      ? 'text-[#fdba74] hover:border-[#fb923c]'
                      : 'text-[#9c9188] opacity-75'
                  }`}
                >
                  {!furnaceUnlocked && <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />}
                  <span>Furnace{furnaceUnlocked ? '' : ` · D${FURNACE_UNLOCK_DEPTH}`}</span>
                </button>
                <button
                  type="button"
                  data-testid="hud-forge-btn"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenForge();
                  }}
                  className="hearth-panel px-3 py-2 sm:px-4 sm:py-2.5 text-[11px] sm:text-xs font-pixel text-[#fde68a] hover:border-[#f59e0b] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Forge
                </button>
              </>
            )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            title={hud.muted ? 'Unmute [M]' : 'Mute [M]'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="hearth-panel w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#e7ded3] hover:text-[#fde68a] hover:border-[#f59e0b] transition-colors cursor-pointer"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Open settings"
            title="Settings"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="hearth-panel w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#e7ded3] hover:text-[#fde68a] hover:border-[#f59e0b] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            title="Pause [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="hearth-panel w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#e7ded3] hover:text-[#fde68a] hover:border-[#f59e0b] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Boss Health Bar on every 5th cave level */}
      {inField && hud.activeBoss && (
        <div
          data-testid="boss-health-bar"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-20 hearth-panel px-3.5 py-2 w-[min(360px,56vw)] pointer-events-none"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-pixel text-[11px] sm:text-xs text-[#fde047] truncate">
              {hud.activeBoss.name}
            </span>
            <span className="font-mono-num text-[11px] font-bold text-[#fef3c7] shrink-0">
              {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
            </span>
          </div>
          {hud.activeBoss.title && (
            <div className="text-[10px] text-[#d6cec4] truncate mt-0.5">
              {hud.activeBoss.title}
            </div>
          )}
          <div className="h-2.5 w-full bg-[#130e14] border border-[#594a42] mt-1.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#facc15] transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Transient Event Toast (pinned top-center so central playfield stays clear) */}
      {hud.toastText && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 hearth-panel px-4 py-1.5 text-xs font-pixel text-[#fde68a] pixel-text-shadow pointer-events-none whitespace-nowrap ${
            inField && hud.activeBoss ? 'top-20' : 'top-4'
          }`}
        >
          {hud.toastText}
        </div>
      )}

      {/* Desktop Bottom Row (hidden on touch devices where TouchControls owns thumb corners) */}
      {!isTouchDevice && (
        <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-3">
          {oreStrip}

          <div className="flex flex-col items-center sm:items-end gap-3 pointer-events-auto">
            {hud.prompt && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onInteract();
                }}
                className="px-6 py-3.5 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-sm font-bold border-2 border-[#fef3c7] shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                [{hud.prompt.keyHint}] {hud.prompt.label}
              </button>
            )}

            <div className="flex items-end gap-3">
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectTool('weapon');
                }}
                className={`${
                  hud.activeTool === 'weapon' ? 'hearth-slot-active' : 'hearth-slot'
                } ${
                  weapon.isMaster
                    ? 'ring-1 ring-[#facc15]/90 shadow-[0_0_14px_rgba(250,204,21,0.4)]'
                    : weapon.isCosmic
                      ? 'ring-1 ring-[#c084fc]/80 shadow-[0_0_12px_rgba(192,132,252,0.35)]'
                      : ''
                } px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer`}
              >
                <span className="font-mono-num text-sm font-bold text-[#f59e0b]">1</span>
                <WeaponIcon
                  weaponType={weaponType}
                  color={weapon.color}
                  accent={weapon.accentColor}
                  className="w-7 h-7"
                />
                <div className="text-left leading-tight">
                  <div className="text-sm font-semibold text-[#fef3c7] whitespace-nowrap flex items-center gap-1.5">
                    <span
                      className={
                        weapon.isMaster
                          ? 'text-[#fde047]'
                          : weapon.isCosmic
                            ? 'text-[#f0abfc]'
                            : ''
                      }
                    >
                      {weapon.name}
                    </span>
                    {weaponGem && weapon.infusedGem && (
                      <ElementGemIcon
                        color={weapon.infusedGem.evolved ? weaponGem.evolvedColor : weaponGem.color}
                        highlight={
                          weapon.infusedGem.evolved
                            ? weaponGem.evolvedHighlight
                            : weaponGem.highlight
                        }
                        evolved={Boolean(weapon.infusedGem.evolved)}
                        className="w-4 h-4 shrink-0"
                      />
                    )}
                  </div>
                  <div className="text-xs text-[#b9afa5] font-mono-num whitespace-nowrap mt-0.5">
                    <span
                      className={
                        weapon.isMaster
                          ? 'text-[#facc15] font-bold'
                          : weapon.isCosmic
                            ? 'text-[#38bdf8] font-bold'
                            : ''
                      }
                    >
                      {weapon.qualityLabel}
                    </span>{' '}
                    · {weapon.damage} DMG
                    {weaponGem && weaponElemDmg > 0 && (
                      <span
                        style={{
                          color: weapon.infusedGem?.evolved
                            ? weaponGem.evolvedColor
                            : weaponGem.color,
                        }}
                      >
                        {' '}
                        +{weaponElemDmg} {weaponGem.elementLabel}
                      </span>
                    )}
                    {weapon.isCosmic || hud.settings.unbreakableGear ? (
                      <span className="text-[#c084fc]"> · ∞ Unbreakable</span>
                    ) : (
                      <span className={weaponDur <= 8 ? 'text-[#f87171]' : 'text-[#9c9188]'}>
                        {' '}
                        · {weaponDur}/{weaponMaxDur} Dur
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectTool('pickaxe');
                }}
                className={`${
                  hud.activeTool === 'pickaxe' ? 'hearth-slot-active' : 'hearth-slot'
                } ${pickaxe.isCosmic ? 'ring-1 ring-[#c084fc]/80 shadow-[0_0_12px_rgba(192,132,252,0.35)]' : ''} px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer`}
              >
                <span className="font-mono-num text-sm font-bold text-[#f59e0b]">2</span>
                <PickaxeIcon color={pickaxe.color} accent={pickaxe.accentColor} className="w-7 h-7" />
                <div className="text-left leading-tight">
                  <div className="text-sm font-semibold text-[#fef3c7] whitespace-nowrap">
                    <span
                      className={
                        pickaxe.isMaster
                          ? 'text-[#fde047]'
                          : pickaxe.isCelestial
                            ? 'text-[#67e8f9]'
                            : pickaxe.isCosmic
                              ? 'text-[#f0abfc]'
                              : ''
                      }
                    >
                      {pickaxe.name}
                    </span>
                  </div>
                  <div className="text-xs text-[#b9afa5] font-mono-num whitespace-nowrap mt-0.5">
                    T{pickaxe.unlockTier} · {pickaxe.minePower} PWR
                    {pickMult > 1 && (
                      <span className="text-[#fde047] font-bold"> · {pickMult}× Ore</span>
                    )}
                    {pickDropBonusPct > 0 && (
                      <span className="text-[#4ade80]"> · +{pickDropBonusPct}% Ore</span>
                    )}
                    {pickaxe.isCosmic || pickaxe.isCelestial || hud.settings.unbreakableGear ? (
                      <span className="text-[#c084fc]"> · ∞ Unbreakable</span>
                    ) : (
                      <span className={pickDur <= 8 ? 'text-[#f87171]' : 'text-[#9c9188]'}>
                        {' '}
                        · {pickDur}/{pickMaxDur} Dur
                      </span>
                    )}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-testid="hud-roll-btn"
                tabIndex={-1}
                disabled={!rollIsMaster && rollCd > 0}
                title={
                  rollIsMaster
                    ? 'Dodge Roll with brief i-frames [Shift / R] (Master: No cooldown!)'
                    : 'Dodge Roll with brief i-frames [Shift / R] (2s cooldown)'
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRoll();
                }}
                className={`w-21 h-21 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-all whitespace-nowrap shrink-0 ${
                  !rollIsMaster && rollCd > 0
                    ? 'bg-[#17212b]/85 border-[#475569] text-[#94a3b8] opacity-75 cursor-not-allowed'
                    : rollIsMaster
                      ? 'bg-[#a16207] hover:bg-[#ca8a04] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_20px_rgba(250,204,21,0.5)] cursor-pointer'
                      : 'bg-[#0369a1] hover:bg-[#0284c7] active:scale-95 border-[#bae6fd] text-[#f0f9ff] shadow-[0_0_18px_rgba(56,189,248,0.4)] cursor-pointer'
                }`}
              >
                <Wind className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="font-pixel text-[11px] font-bold leading-none pixel-text-shadow">
                  Roll
                </span>
                <span className="font-mono-num text-[11px] font-bold leading-none mt-0.5">
                  {rollIsMaster ? '∞ [Shift]' : rollCd > 0 ? `${rollCd.toFixed(1)}s` : '[Shift]'}
                </span>
              </button>

              <button
                type="button"
                data-testid="hud-ability-btn"
                tabIndex={-1}
                disabled={!activeItemIsMaster && abilityCd > 0}
                title={
                  isHoldingPick
                    ? `Fortune: 2.5× ore drops for 12s [F / Right-Click] (${activeItemIsMaster ? 'No cooldown!' : `${hud.fortuneMaxCooldown ?? 18}s cooldown`})`
                    : activeItemIsMaster
                      ? `${weaponCfg.abilityName}: ${weaponCfg.abilityDesc} [F / Right-Click] (Master: No cooldown!)`
                      : activeItemIsCelestial
                        ? `${weaponCfg.abilityName}: ${weaponCfg.abilityDesc} [F / Right-Click] (Celestial: 50% faster CD!)`
                        : `${weaponCfg.abilityName}: ${weaponCfg.abilityDesc} [F / Right-Click] (5s cooldown)`
                }
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onAbility();
                }}
                className={`w-21 h-21 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-all whitespace-nowrap shrink-0 ${
                  !activeItemIsMaster && abilityCd > 0
                    ? 'bg-[#261c14]/85 border-[#594a42] text-[#a8a29e] opacity-75 cursor-not-allowed'
                    : isHoldingPick
                      ? 'bg-[#15803d] hover:bg-[#16a34a] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_20px_rgba(74,222,128,0.45)] cursor-pointer'
                      : activeItemIsMaster
                        ? 'bg-[#a16207] hover:bg-[#ca8a04] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_20px_rgba(250,204,21,0.55)] cursor-pointer'
                        : activeItemIsCelestial
                          ? 'bg-[#0e7490] hover:bg-[#0891b2] active:scale-95 border-[#a5f3fc] text-[#fefce8] shadow-[0_0_20px_rgba(34,211,238,0.5)] cursor-pointer'
                          : 'bg-[#7e22ce] hover:bg-[#9333ea] active:scale-95 border-[#f0abfc] text-[#fef3c7] shadow-[0_0_18px_rgba(192,132,252,0.45)] cursor-pointer'
                }`}
              >
                <Zap className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="font-pixel text-[11px] font-bold leading-none pixel-text-shadow">
                  {abilityShort}
                </span>
                <span className="font-mono-num text-[11px] font-bold leading-none mt-0.5">
                  {isHoldingPick && fortuneActive
                    ? `${Math.ceil(hud.fortuneTimer ?? 0)}s`
                    : activeItemIsMaster
                      ? '∞ [F]'
                      : abilityCd > 0
                        ? `${abilityCd.toFixed(1)}s`
                        : '[F]'}
                </span>
              </button>

              {(hud.zone === 'cave' ||
                hud.zone === 'space' ||
                hud.zone === 'spaceship' ||
                hud.zone === 'dungeon') && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRopeHome();
                  }}
                  title={
                    hud.zone === 'spaceship'
                      ? 'Exit spaceship back to Deep Space [Q]'
                      : hud.zone === 'dungeon'
                        ? 'Exit Secret Sanctum back to cave [Q]'
                        : 'Return home with all loot [Q]'
                  }
                  className="hearth-panel px-4 py-3.5 text-xs sm:text-sm font-pixel text-[#bae6fd] hover:border-[#38bdf8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {hud.zone === 'spaceship'
                    ? '[Q] Exit Ship'
                    : hud.zone === 'dungeon'
                      ? '[Q] Exit Sanctum'
                      : hud.zone === 'space'
                        ? '[Q] Warp Home'
                        : '[Q] Rope Home'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
