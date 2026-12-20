import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Flame, Lock, Sparkles, X } from 'lucide-react';
import { FORGEABLE_ORE_ORDER, ORES, RARITY_META, RARITY_ORDER } from '../game/data';
import { sound } from '../game/audio';
import {
  FORGE_HEAT_DURATION_SEC,
  FORGE_HEAT_START,
  FORGE_MAX_QUALITY_POINTS,
  FORGE_NEEDLE_BASE_SPEED,
  FORGE_NEEDLE_STEP_SPEED,
  FORGE_STRIKE_COUNT,
  FURNACE_UNLOCK_DEPTH,
  GEM_SYSTEM_UNLOCK_DEPTH,
  MAX_FORGE_ORES,
  WEAPON_TYPE_STATS,
  canForgeWithCrucible,
  computeForgedItem,
  computeSludgeSalvage,
  evaluateForgeHeat,
  evaluateForgeStrike,
  getBellowsForgiveness,
  getGearDurability,
  getGearMaxDurability,
  getGearSellValue,
  getHammerForgiveness,
  getMaxForgeSlots,
  getPickaxeOreDropRateBonus,
  getQualityLabel,
  getStrikeFxConfig,
  getWeaponType,
  isFurnaceUnlocked,
  isGemSystemUnlocked,
  stepForgeHeat,
} from '../game/logic';
import type {
  CrucibleIngredient,
  ForgeHeatResult,
  ForgeStrikeResult,
  ForgedAlloy,
  ForgedGearItem,
  GearCategory,
  HudSnapshot,
  OreId,
  QuenchResult,
  WeaponType,
} from '../game/types';
import { AnvilForgeStage } from './AnvilForgeStage';
import { BellowsHearthStage } from './BellowsHearthStage';
import { AlloyIngotIcon, ArmorIcon, OreGemIcon, PickaxeIcon, WeaponIcon } from './PixelIcons';
import { QuenchStage } from './QuenchStage';

interface ForgeModalProps {
  hud: HudSnapshot;
  onStartForge: (ingredients: CrucibleIngredient[]) => boolean;
  onCompleteForge: (item: ForgedGearItem) => void;
  onOrbitLost?: (lostBlueprint: ForgedGearItem) => void;
  onOverheatForge: (salvagedAlloys: ForgedAlloy[]) => void;
  onEquipItem: (item: ForgedGearItem) => void;
  onStoreInBackpack?: (item: ForgedGearItem) => void;
  onSwitchToFurnace: () => void;
  onSwitchToGems?: () => void;
  onOpenUpgrades?: () => void;
  onClose: () => void;
}

type ForgeStage = 'setup' | 'heating' | 'sludge' | 'minigame' | 'quench' | 'quench_lost' | 'result';

const TEMPLATE_META: Array<{
  key: string;
  category: GearCategory;
  weaponType?: WeaponType;
  isSpaceArmor?: boolean;
  label: string;
  subtitle: string;
}> = [
  { key: 'sword', category: 'weapon', weaponType: 'sword', label: 'Sword', subtitle: '1.0× · Normal · Dash' },
  { key: 'greataxe', category: 'weapon', weaponType: 'greataxe', label: 'Great Axe', subtitle: '1.5× · Long/Slow · Spin' },
  { key: 'katana', category: 'weapon', weaponType: 'katana', label: 'Katana', subtitle: '1.2× · Fast · Blink' },
  { key: 'dagger', category: 'weapon', weaponType: 'dagger', label: 'Dagger', subtitle: '1.0× · Short/Fast · Throw' },
  { key: 'pickaxe', category: 'pickaxe', label: 'Pickaxe', subtitle: 'Mining power & ore tier' },
  { key: 'armor', category: 'armor', label: 'Armor', subtitle: 'HP, DR% & lantern glow' },
  { key: 'space_armor', category: 'armor', isSpaceArmor: true, label: 'Space Armor', subtitle: 'HP, DR% + O₂ Oxygen Tank' },
];

export const ForgeModal: React.FC<ForgeModalProps> = ({
  hud,
  onStartForge,
  onCompleteForge,
  onOrbitLost,
  onOverheatForge,
  onEquipItem,
  onStoreInBackpack,
  onSwitchToFurnace,
  onSwitchToGems,
  onOpenUpgrades,
  onClose,
}) => {
  const [stage, setStage] = useState<ForgeStage>('setup');
  const [template, setTemplate] = useState<GearCategory>('weapon');
  const [weaponType, setWeaponType] = useState<WeaponType>('sword');
  const [isSpaceArmor, setIsSpaceArmor] = useState(false);
  const [selectedIngredients, setSelectedIngredients] = useState<CrucibleIngredient[]>([]);
  const [heatLevel, setHeatLevel] = useState(FORGE_HEAT_START);
  const [heatTimeLeft, setHeatTimeLeft] = useState(FORGE_HEAT_DURATION_SEC);
  const [pumpPulse, setPumpPulse] = useState(0);
  const [heatResult, setHeatResult] = useState<ForgeHeatResult | null>(null);
  const [sludgeAlloys, setSludgeAlloys] = useState<ForgedAlloy[]>([]);
  const [strikes, setStrikes] = useState<ForgeStrikeResult[]>([]);
  const [quenchResult, setQuenchResult] = useState<QuenchResult | null>(null);
  const [forgedItem, setForgedItem] = useState<ForgedGearItem | null>(null);
  const [equippedResult, setEquippedResult] = useState(false);
  const [storedResult, setStoredResult] = useState(false);
  const [slowMoActive, setSlowMoActive] = useState(false);

  const effUpgrades = hud.effectiveUpgrades ?? hud.upgrades;
  const anvilLevel = effUpgrades.anvilLevel;
  const hammerLevel = effUpgrades.hammerLevel;
  const bellowsLevel = effUpgrades.bellowsLevel;
  const raceForgeBonus = Math.max(0, anvilLevel - hud.upgrades.anvilLevel);
  const maxSlots = getMaxForgeSlots(anvilLevel);
  const hammerCfg = useMemo(() => getHammerForgiveness(hammerLevel), [hammerLevel]);
  const bellowsCfg = useMemo(() => getBellowsForgiveness(bellowsLevel), [bellowsLevel]);

  // Oscillating timing needle state (-1 .. +1) & Heating vertical bar refs
  const [needlePos, setNeedlePos] = useState(0);
  const needlePosRef = useRef(0);
  const needleDirRef = useRef(1);
  const heatLevelRef = useRef(FORGE_HEAT_START);
  const heatTimeLeftRef = useRef(FORGE_HEAT_DURATION_SEC);
  const heatingFinishedRef = useRef(false);
  const finishTimerRef = useRef<number | null>(null);
  const strikesRef = useRef<ForgeStrikeResult[]>([]);
  const heatResultRef = useRef<ForgeHeatResult | null>(null);
  const forgingAlloysRef = useRef(hud.alloys);
  const slowMoRef = useRef<{ remainingMs: number; scale: number }>({ remainingMs: 0, scale: 1 });

  const alloyById = useMemo(() => {
    const map = new Map(hud.alloys.map((a) => [a.id, a]));
    if (stage !== 'setup') {
      for (const a of forgingAlloysRef.current) {
        if (!map.has(a.id)) map.set(a.id, a);
      }
    }
    return map;
  }, [hud.alloys, stage]);

  // Count how many of each ore / alloy are currently allocated in the crucible
  const selectedOreCounts = useMemo(() => {
    const counts: Partial<Record<OreId, number>> = {};
    for (const ing of selectedIngredients) {
      if (ing.kind === 'ore') {
        counts[ing.oreId] = (counts[ing.oreId] ?? 0) + 1;
      }
    }
    return counts;
  }, [selectedIngredients]);

  const selectedAlloyIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ing of selectedIngredients) {
      if (ing.kind === 'alloy') {
        ids.add(ing.alloyId);
      }
    }
    return ids;
  }, [selectedIngredients]);

  const oresByRarity = useMemo(() => {
    return RARITY_ORDER.map((rarity) => ({
      rarity,
      meta: RARITY_META[rarity],
      ores: FORGEABLE_ORE_ORDER.filter((id) => ORES[id].rarity === rarity),
    }));
  }, []);

  const equippedForTemplate =
    template === 'weapon'
      ? hud.weapon
      : template === 'pickaxe'
        ? hud.pickaxe
        : hud.armor;

  const basePreview = useMemo(() => {
    if (selectedIngredients.length === 0) return null;
    return computeForgedItem(template, selectedIngredients, 0, hud.alloys, weaponType, isSpaceArmor);
  }, [template, weaponType, isSpaceArmor, selectedIngredients, hud.alloys]);

  const runningQuality = useMemo(
    () =>
      (heatResult?.points ?? 0) +
      strikes.reduce((acc, s) => acc + s.points, 0) +
      (quenchResult?.outcome === 'atmosphere' ? 0 : (quenchResult?.points ?? 0)),
    [heatResult, strikes, quenchResult],
  );

  // Clean up pending finish timer on unmount
  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
      }
    };
  }, []);

  const triggerOverheatSludge = useCallback(() => {
    if (heatingFinishedRef.current) return;
    heatingFinishedRef.current = true;
    const salvaged = computeSludgeSalvage(selectedIngredients, forgingAlloysRef.current);
    onOverheatForge(salvaged);
    setSludgeAlloys(salvaged);
    setStage('sludge');
  }, [selectedIngredients, onOverheatForge]);

  const autoWhiteHot = Boolean(hud.settings.autoWhiteHot);

  const handlePump = useCallback(() => {
    if (stage !== 'heating' || heatingFinishedRef.current) return;
    const step = stepForgeHeat(heatLevelRef.current, 0, 1, autoWhiteHot, bellowsLevel);
    heatLevelRef.current = step.nextHeat;
    setHeatLevel(step.nextHeat);
    setPumpPulse((p) => p + 1);
    sound.playBellowsPump(step.nextHeat);

    if (step.overheated) {
      triggerOverheatSludge();
    }
  }, [stage, autoWhiteHot, bellowsLevel, triggerOverheatSludge]);

  // Simulate 5-second heating phase with vertical bar decay & timer
  useEffect(() => {
    if (stage !== 'heating') return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (heatingFinishedRef.current) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const cooled = stepForgeHeat(heatLevelRef.current, dt, 0, autoWhiteHot, bellowsLevel);
      heatLevelRef.current = cooled.nextHeat;
      setHeatLevel(cooled.nextHeat);

      const nextTime = Math.max(0, heatTimeLeftRef.current - dt);
      heatTimeLeftRef.current = nextTime;
      setHeatTimeLeft(nextTime);

      if (nextTime <= 0) {
        heatingFinishedRef.current = true;
        const result = evaluateForgeHeat(heatLevelRef.current, autoWhiteHot, bellowsLevel);
        heatResultRef.current = result;
        setHeatResult(result);
        sound.playForgeStrike(
          result.points >= 40 ? 'god' : result.points >= 20 ? 'great' : 'good',
        );
        needlePosRef.current = -0.88;
        needleDirRef.current = 1;
        setNeedlePos(-0.88);
        setStage('minigame');
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, autoWhiteHot, bellowsLevel]);

  // Animate oscillating needle during active minigame strikes
  useEffect(() => {
    if (stage !== 'minigame') return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const realDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      let timeScale = 1;
      if (slowMoRef.current.remainingMs > 0) {
        slowMoRef.current.remainingMs = Math.max(0, slowMoRef.current.remainingMs - realDt * 1000);
        timeScale = slowMoRef.current.scale;
        if (slowMoRef.current.remainingMs <= 0) {
          slowMoRef.current.scale = 1;
          setSlowMoActive(false);
        }
      }
      const dt = realDt * timeScale;

      if (strikesRef.current.length < FORGE_STRIKE_COUNT) {
        // Half-cycles per second scaled down smoothly as Hammer level rises
        const speed =
          (FORGE_NEEDLE_BASE_SPEED + strikesRef.current.length * FORGE_NEEDLE_STEP_SPEED) *
          hammerCfg.speedScale;
        let next = needlePosRef.current + needleDirRef.current * speed * dt;
        if (next >= 1) {
          next = 2 - next;
          needleDirRef.current = -1;
        } else if (next <= -1) {
          next = -2 - next;
          needleDirRef.current = 1;
        }
        needlePosRef.current = Math.max(-1, Math.min(1, next));
        setNeedlePos(needlePosRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, hammerCfg.speedScale]);

  const handleStrike = useCallback(() => {
    if (stage !== 'minigame') return;
    if (strikesRef.current.length >= FORGE_STRIKE_COUNT) return;

    const result = evaluateForgeStrike(
      needlePosRef.current,
      hud.settings.autoGodHit,
      hammerLevel,
    );
    const fxCfg = getStrikeFxConfig(result.grade);
    sound.playForgeStrike(result.grade);

    if (fxCfg.slowMotionMs > 0) {
      slowMoRef.current = { remainingMs: fxCfg.slowMotionMs, scale: fxCfg.slowMotionScale };
      setSlowMoActive(true);
    }

    const nextStrikes = [...strikesRef.current, result];
    strikesRef.current = nextStrikes;
    setStrikes(nextStrikes);

    if (nextStrikes.length >= FORGE_STRIKE_COUNT) {
      finishTimerRef.current = window.setTimeout(() => {
        slowMoRef.current = { remainingMs: 0, scale: 1 };
        setSlowMoActive(false);
        setQuenchResult(null);
        setStage('quench');
      }, fxCfg.finishDelayMs);
    }
  }, [stage, hud.settings.autoGodHit, hammerLevel]);

  const handleQuenchComplete = useCallback(
    (qRes: QuenchResult) => {
      setQuenchResult(qRes);
      if (qRes.outcome === 'atmosphere') {
        const lostBlueprint = computeForgedItem(
          template,
          selectedIngredients,
          FORGE_MAX_QUALITY_POINTS,
          forgingAlloysRef.current,
          weaponType,
          isSpaceArmor,
        );
        onOrbitLost?.(lostBlueprint);
        setStage('quench_lost');
        return;
      }
      const strikePts = strikesRef.current.reduce((sum, s) => sum + s.points, 0);
      const totalPts = (heatResultRef.current?.points ?? 0) + strikePts + qRes.points;
      const created = computeForgedItem(
        template,
        selectedIngredients,
        totalPts,
        forgingAlloysRef.current,
        weaponType,
        isSpaceArmor,
      );
      onCompleteForge(created);
      setForgedItem(created);
      setEquippedResult(false);
      setStoredResult(false);
      setStage('result');
    },
    [template, weaponType, isSpaceArmor, selectedIngredients, onCompleteForge, onOrbitLost],
  );

  // Allow Space/Enter to pump or strike during active stages, and Esc to close safely
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stage === 'heating') {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          e.stopPropagation();
          handlePump();
        }
        return;
      }
      if (stage === 'minigame') {
        if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
          e.preventDefault();
          e.stopPropagation();
          handleStrike();
        }
        return;
      }
      if (stage === 'quench') {
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [stage, handlePump, handleStrike, onClose]);

  const handleAddOre = (oreId: OreId) => {
    if (selectedIngredients.length >= maxSlots) return;
    const have = hud.stash[oreId] ?? 0;
    const used = selectedOreCounts[oreId] ?? 0;
    if (have - used <= 0) return;
    setSelectedIngredients((prev) => [...prev, { kind: 'ore', oreId }]);
  };

  const handleAddAlloy = (alloyId: string) => {
    if (selectedIngredients.length >= maxSlots) return;
    if (selectedAlloyIds.has(alloyId)) return;
    setSelectedIngredients((prev) => [...prev, { kind: 'alloy', alloyId }]);
  };

  const handleRemoveIngredientAt = (idx: number) => {
    setSelectedIngredients((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleStartForging = () => {
    if (!canForgeWithCrucible(hud.stash, hud.alloys, selectedIngredients, maxSlots)) return;
    forgingAlloysRef.current = [...hud.alloys];
    const started = onStartForge(selectedIngredients);
    if (!started) return;

    const initialHeat = autoWhiteHot ? 0.5 : FORGE_HEAT_START;
    strikesRef.current = [];
    heatResultRef.current = null;
    slowMoRef.current = { remainingMs: 0, scale: 1 };
    heatLevelRef.current = initialHeat;
    heatTimeLeftRef.current = FORGE_HEAT_DURATION_SEC;
    heatingFinishedRef.current = false;

    setSlowMoActive(false);
    setStrikes([]);
    setHeatResult(null);
    setQuenchResult(null);
    setSludgeAlloys([]);
    setForgedItem(null);
    setEquippedResult(false);
    setStoredResult(false);
    setHeatLevel(initialHeat);
    setHeatTimeLeft(FORGE_HEAT_DURATION_SEC);
    setPumpPulse(0);
    needlePosRef.current = -0.88;
    needleDirRef.current = 1;
    setNeedlePos(-0.88);
    setStage('heating');
  };

  const handleEquip = () => {
    if (!forgedItem || equippedResult || storedResult) return;
    onEquipItem(forgedItem);
    setEquippedResult(true);
  };

  const handleStore = () => {
    if (!forgedItem || equippedResult || storedResult) return;
    onStoreInBackpack?.(forgedItem);
    setStoredResult(true);
  };

  const handleResetToSetup = () => {
    setSelectedIngredients([]);
    strikesRef.current = [];
    heatResultRef.current = null;
    heatingFinishedRef.current = false;
    slowMoRef.current = { remainingMs: 0, scale: 1 };
    setSlowMoActive(false);
    setStrikes([]);
    setHeatResult(null);
    setQuenchResult(null);
    setSludgeAlloys([]);
    setForgedItem(null);
    setEquippedResult(false);
    setStoredResult(false);
    setStage('setup');
  };

  const renderGearIcon = (item: ForgedGearItem, sizeClass = 'w-7 h-7') => {
    if (item.category === 'weapon') {
      return (
        <WeaponIcon
          weaponType={getWeaponType(item)}
          color={item.color}
          accent={item.accentColor}
          className={`${sizeClass} shrink-0`}
        />
      );
    }
    if (item.category === 'pickaxe') {
      return <PickaxeIcon color={item.color} accent={item.accentColor} className={`${sizeClass} shrink-0`} />;
    }
    return <ArmorIcon color={item.color} accent={item.accentColor} className={`${sizeClass} shrink-0`} />;
  };

  const formatStatLine = (item: ForgedGearItem) => {
    if (item.category === 'weapon') {
      const wt = WEAPON_TYPE_STATS[getWeaponType(item)];
      return `${item.damage} DMG · ${wt.range} Reach · ${wt.speedLabel} (${wt.abilityName})`;
    }
    if (item.category === 'pickaxe') {
      const dropBonusPct = Math.round(getPickaxeOreDropRateBonus(item) * 100);
      return `${item.minePower} Mine Power · Tier ${item.unlockTier}${
        dropBonusPct > 0 ? ` · +${dropBonusPct}% Drops` : ''
      }`;
    }
    const drPct = Math.round((item.damageReduction ?? 0) * 100);
    const oxPart = item.isSpaceArmor && item.maxOxygen ? ` · ${item.maxOxygen}s O₂` : '';
    return `${item.maxHp} Max HP · ${drPct}% DR · ${item.lightRadius} Light${oxPart}`;
  };

  const canStart =
    selectedIngredients.length >= 1 &&
    canForgeWithCrucible(hud.stash, hud.alloys, selectedIngredients, maxSlots);
  const needleLeftPct = ((needlePos + 1) / 2) * 100;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#0b080d]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forge-title"
    >
      <div className="hearth-panel w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#4d3f39]">
          <div>
            <h2 id="forge-title" className="font-pixel text-lg sm:text-xl text-[#fde68a]">
              Blacksmith&apos;s Anvil
            </h2>
            <p className="text-xs text-[#b9afa5] mt-0.5">
              {stage === 'setup' &&
                `Load ${maxSlots === 1 ? '1 metal (upgrade Anvil in Backpack for up to 6 slots)' : `1 to ${maxSlots} metals`}, heat, hammer, and launch into the quench barrel.`}
              {stage === 'heating' &&
                'Pump the bellows for 5 seconds! Keep the heat line near the center (+40 max) without overheating.'}
              {stage === 'sludge' &&
                'Your crucible overheated and melted into slag — salvaged alloys have been recovered.'}
              {stage === 'minigame' &&
                'Strike 3 times as the spark crosses the center sweet spot to raise gear quality.'}
              {stage === 'quench' &&
                'Launch the glowing metal from the right into the quench barrel on the left!'}
              {stage === 'quench_lost' &&
                'Your launch blasted right out of the atmosphere — the forged metal vanished with a star twinkle!'}
              {stage === 'result' &&
                'Inspect your freshly quenched gear and equip or store it in your Backpack.'}
            </p>
          </div>
          {stage !== 'minigame' && stage !== 'heating' && stage !== 'quench' && (
            <div className="flex items-center gap-2 shrink-0">
              {(() => {
                const furnaceUnlocked = isFurnaceUnlocked(hud.stats.maxDepthReached);
                const gemSystemUnlocked = isGemSystemUnlocked(hud.stats.maxDepthReached);
                return (
                  <>
                    <button
                      type="button"
                      data-testid="switch-to-furnace-btn"
                      disabled={!furnaceUnlocked}
                      title={
                        furnaceUnlocked
                          ? 'Open Alloy Furnace'
                          : `Alloy Furnace unlocks at Depth ${FURNACE_UNLOCK_DEPTH}`
                      }
                      onClick={onSwitchToFurnace}
                      className={`hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs ${
                        furnaceUnlocked
                          ? 'text-[#fdba74] hover:border-[#fb923c] cursor-pointer'
                          : 'text-[#8f857c] opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {furnaceUnlocked ? (
                        <Flame className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Furnace{furnaceUnlocked ? '' : ` · D${FURNACE_UNLOCK_DEPTH}`}
                      </span>
                    </button>
                    {onSwitchToGems && (
                      <button
                        type="button"
                        data-testid="switch-to-gems-btn"
                        title={
                          gemSystemUnlocked
                            ? 'Open Gem Infusion Pedestal'
                            : `View Gem Bag (Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH})`
                        }
                        onClick={onSwitchToGems}
                        className={`hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs cursor-pointer ${
                          gemSystemUnlocked
                            ? 'text-[#e9d5ff] hover:border-[#c084fc]'
                            : 'text-[#a78bfa]/80 hover:border-[#c084fc]/60'
                        }`}
                      >
                        {gemSystemUnlocked ? (
                          <Sparkles className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          Gems{gemSystemUnlocked ? '' : ` · D${GEM_SYSTEM_UNLOCK_DEPTH}`}
                        </span>
                      </button>
                    )}
                    {onOpenUpgrades && (
                      <button
                        type="button"
                        data-testid="switch-to-upgrades-btn"
                        title="Upgrade Anvil, Hammer & Bellows with Gold"
                        onClick={onOpenUpgrades}
                        className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#fde047] hover:border-[#fbbf24] cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Upgrades · {hud.gold}G</span>
                      </button>
                    )}
                  </>
                );
              })()}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close forge"
                className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer"
              >
                <span>Close</span>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* STAGE 1: SETUP */}
        {stage === 'setup' && (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {/* Template Selector */}
            <div>
              <div className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b] mb-2">
                1. Choose Template
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TEMPLATE_META.filter((t) => !t.isSpaceArmor || hud.spaceUnlocked).map((t) => {
                  const active =
                    template === t.category &&
                    (t.category !== 'weapon' || weaponType === t.weaponType) &&
                    Boolean(t.isSpaceArmor) === (t.category === 'armor' && isSpaceArmor);
                  const eq =
                    t.category === 'weapon'
                      ? hud.weapon
                      : t.category === 'pickaxe'
                        ? hud.pickaxe
                        : hud.armor;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      data-testid={`forge-template-${t.key}`}
                      onClick={() => {
                        setTemplate(t.category);
                        if (t.weaponType) setWeaponType(t.weaponType);
                        setIsSpaceArmor(Boolean(t.isSpaceArmor));
                      }}
                      className={`text-left p-2.5 border-2 transition-colors cursor-pointer ${
                        active
                          ? t.isSpaceArmor
                            ? 'bg-[#082f49] border-[#67e8f9]'
                            : 'bg-[#2a2029] border-[#f59e0b]'
                          : t.isSpaceArmor
                            ? 'bg-[#082032] border-[#0284c7]/70 hover:border-[#67e8f9]'
                            : 'hearth-slot hover:border-[#8c735f]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-pixel text-xs sm:text-sm ${
                            t.isSpaceArmor ? 'text-[#67e8f9]' : 'text-[#fef3c7]'
                          }`}
                        >
                          {t.label}
                        </span>
                        {t.category === 'weapon' && t.weaponType ? (
                          <WeaponIcon
                            weaponType={t.weaponType}
                            color={eq.color}
                            accent={eq.accentColor}
                            className="w-4 h-4 shrink-0"
                          />
                        ) : t.category === 'pickaxe' ? (
                          <PickaxeIcon color={eq.color} accent={eq.accentColor} className="w-4 h-4 shrink-0" />
                        ) : (
                          <ArmorIcon
                            color={t.isSpaceArmor ? '#67e8f9' : eq.color}
                            accent={t.isSpaceArmor ? '#e0f2fe' : eq.accentColor}
                            className="w-4 h-4 shrink-0"
                          />
                        )}
                      </div>
                      <div className="text-[10px] text-[#b9afa5] mt-1 truncate">{t.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smithy Chest & 5-Slot Crucible */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Available Ores & Smelted Alloys */}
              <div className="lg:col-span-7 hearth-slot p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]">
                    2. Load Up to {maxSlots} Metal{maxSlots === 1 ? '' : 's'}
                  </span>
                  <span
                    data-testid="forge-coal-fuel-note"
                    className="text-[11px] text-[#94a3b8]"
                  >
                    Coal ({hud.stash.coal ?? 0}) is Fuel for Furnace Alloys
                  </span>
                </div>

                <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
                  {hud.alloys.length > 0 && (
                    <div>
                      <div className="text-[10px] font-pixel uppercase tracking-wider text-[#fdba74] mb-1.5">
                        Smelted Alloys
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {hud.alloys.map((alloy) => {
                          const used = selectedAlloyIds.has(alloy.id);
                          const disabled = used || selectedIngredients.length >= maxSlots;
                          const meta = RARITY_META[alloy.rarity];
                          return (
                            <button
                              key={alloy.id}
                              type="button"
                              data-testid={`forge-alloy-${alloy.id}`}
                              disabled={disabled}
                              onClick={() => handleAddAlloy(alloy.id)}
                              className={`p-2 border text-left transition-colors flex items-center justify-between gap-2 ${
                                disabled
                                  ? 'bg-[#141016] border-[#2e2624] opacity-55 cursor-not-allowed'
                                  : 'bg-[#22181d] border-[#ea580c]/60 hover:border-[#f59e0b] cursor-pointer'
                              }`}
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
                                  <div className="text-[10px] font-mono-num" style={{ color: meta.color }}>
                                    {meta.label} · T{alloy.forgeTier} · +{alloy.forgePower} Pwr
                                  </div>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono-num text-[#d6cec4] shrink-0">
                                {used ? 'Added' : '1x'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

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
                          const used = selectedOreCounts[id] ?? 0;
                          const remaining = total - used;
                          const disabled =
                            remaining <= 0 || selectedIngredients.length >= maxSlots;

                          return (
                            <button
                              key={id}
                              type="button"
                              data-testid={`forge-ore-${id}`}
                              disabled={disabled}
                              onClick={() => handleAddOre(id)}
                              className={`p-2 border text-left transition-colors flex flex-col gap-0.5 ${
                                disabled
                                  ? 'bg-[#141016] border-[#2e2624] opacity-55 cursor-not-allowed'
                                  : 'bg-[#1d1720] border-[#4d3f39] hover:border-[#f59e0b] cursor-pointer'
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

              {/* Right: Crucible Tray & Base Forecast */}
              <div className="lg:col-span-5 hearth-slot p-3.5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      data-testid="forge-crucible-header"
                      className="font-pixel text-[11px] uppercase tracking-wider text-[#f59e0b]"
                    >
                      Crucible ({selectedIngredients.length}/{maxSlots}) · Anvil Lv.{anvilLevel}
                      {raceForgeBonus > 0 ? ` (+${raceForgeBonus})` : ''}
                    </span>
                    {selectedIngredients.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIngredients([])}
                        className="text-xs text-[#b9afa5] hover:text-[#fde68a] underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {/* 6 Metal Slots (locked beyond current Anvil level) */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" data-testid="forge-crucible">
                    {Array.from({ length: MAX_FORGE_ORES }).map((_, idx) => {
                      if (idx >= maxSlots) {
                        return (
                          <div
                            key={idx}
                            data-testid={`crucible-slot-locked-${idx}`}
                            title={`Upgrade Anvil to Lv.${idx + 1} in Backpack to unlock`}
                            className="h-14 border border-dashed border-[#3a302c] bg-[#0f0c11] flex flex-col items-center justify-center gap-0.5 text-[9px] font-mono-num text-[#6c625b] opacity-70"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Lv.{idx + 1}</span>
                          </div>
                        );
                      }
                      const ing = selectedIngredients[idx];
                      if (!ing) {
                        return (
                          <div
                            key={idx}
                            data-testid={`crucible-slot-open-${idx}`}
                            className="h-14 border border-dashed border-[#4d3f39] bg-[#141016] flex items-center justify-center text-[10px] font-mono-num text-[#6c625b]"
                          >
                            {idx + 1}
                          </div>
                        );
                      }
                      if (ing.kind === 'ore') {
                        const def = ORES[ing.oreId];
                        return (
                          <button
                            key={idx}
                            type="button"
                            title={`Remove ${def.shortName}`}
                            onClick={() => handleRemoveIngredientAt(idx)}
                            className="h-14 border-2 border-[#f59e0b]/70 bg-[#231b22] hover:border-[#f87171] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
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
                        );
                      }
                      const alloy = alloyById.get(ing.alloyId);
                      return (
                        <button
                          key={idx}
                          type="button"
                          title={`Remove ${alloy?.name ?? 'Alloy'}`}
                          onClick={() => handleRemoveIngredientAt(idx)}
                          className="h-14 border-2 border-[#fb923c]/80 bg-[#27191a] hover:border-[#f87171] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                        >
                          <AlloyIngotIcon
                            color={alloy?.color ?? '#f59e0b'}
                            highlight={alloy?.highlight ?? '#fef08a'}
                            className="w-5 h-5"
                          />
                          <span className="text-[10px] text-[#fef3c7] truncate max-w-full px-1">
                            {alloy ? alloy.name.split(' ')[0] : 'Alloy'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Anvil & Hammer Preview */}
                  <div className="mt-3">
                    <AnvilForgeStage
                      mode="setup"
                      template={template}
                      workpieceColor={basePreview?.color ?? '#ea580c'}
                      workpieceHighlight={basePreview?.accentColor ?? '#fdba74'}
                      strikeCount={0}
                      lastStrike={null}
                      slowMoActive={false}
                      goldenHammer={hud.settings.autoGodHit}
                    />
                  </div>

                  {/* Base Forecast */}
                  <div className="mt-3 pt-3 border-t border-[#3a302c]">
                    {basePreview ? (
                      <div className="flex items-center gap-3">
                        {renderGearIcon(basePreview, 'w-7 h-7')}
                        <div className="min-w-0">
                          <div className="text-[11px] uppercase tracking-wider text-[#9c9188]">
                            Base Blueprint (0 Quality Pts)
                          </div>
                          <div className="text-sm font-semibold text-[#fef3c7] truncate">
                            {basePreview.materialName}{' '}
                            {template === 'weapon'
                              ? WEAPON_TYPE_STATS[weaponType].noun
                              : template === 'pickaxe'
                                ? 'Pickaxe'
                                : 'Mail'}
                          </div>
                          <div className="text-xs font-mono-num text-[#4ade80]">
                            {formatStatLine(basePreview)}
                          </div>
                          <div className="text-[11px] text-[#b9afa5] mt-0.5">
                            Equipped now: {formatStatLine(equippedForTemplate)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#8f857c] leading-relaxed">
                        Select 1 to 6 ores or smelted alloys on the left to preview your base item.
                        Alloys condense 3 ores (-28% power) into 1 slot to pack more metal into the forge!
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="start-forging-btn"
                  disabled={!canStart}
                  onClick={handleStartForging}
                  className={`w-full py-2.5 px-4 font-pixel text-xs font-bold border-2 transition-colors ${
                    canStart
                      ? 'bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                      : 'bg-[#1c161d] text-[#6c625b] border-[#3a302c] cursor-not-allowed'
                  }`}
                >
                  {canStart ? 'Start Forging (Heat + 3 Strikes + Quench)' : 'Add At Least 1 Metal'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2A: BELLOWS HEAT-UP (5 SECONDS) */}
        {stage === 'heating' && (() => {
          const liveHeatEval = evaluateForgeHeat(heatLevel, autoWhiteHot, bellowsLevel);
          const heatPct = Math.max(0, Math.min(100, heatLevel * 100));
          const workpieceCol =
            selectedIngredients[0]?.kind === 'alloy'
              ? (alloyById.get(selectedIngredients[0].alloyId)?.color ?? '#f59e0b')
              : selectedIngredients[0]?.kind === 'ore'
                ? ORES[selectedIngredients[0].oreId].color
                : '#ea580c';
          const workpieceHi =
            selectedIngredients[0]?.kind === 'alloy'
              ? (alloyById.get(selectedIngredients[0].alloyId)?.highlight ?? '#fef08a')
              : selectedIngredients[0]?.kind === 'ore'
                ? ORES[selectedIngredients[0].oreId].highlight
                : '#fdba74';

          return (
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto" data-testid="forge-heating">
              {/* Top Heat Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 hearth-slot px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="px-2 py-0.5 bg-[#451a03] border border-[#f59e0b] font-pixel text-[10px] text-[#fde68a]">
                    STEP 1/3 · HEAT METAL
                  </span>
                  <span className="px-2 py-0.5 border border-[#fb923c]/60 bg-[#241612] font-mono-num text-[10px] text-[#fdba74]">
                    Bellows Lv.{bellowsLevel}
                    {raceForgeBonus > 0 ? ` (+${raceForgeBonus})` : ''}
                  </span>
                  {autoWhiteHot && (
                    <span
                      data-testid="burn-active-badge"
                      className="px-2.5 py-0.5 border border-[#fef08a]/80 bg-[#7c2d12] font-pixel text-[10px] text-[#fef08a]"
                    >
                      BURN: AUTO WHITE-HOT
                    </span>
                  )}
                  <span className="text-xs text-[#d6cec4]">
                    Forging{' '}
                    <span className="font-semibold text-[#fef3c7]">
                      {template === 'weapon'
                        ? 'Sword'
                        : template === 'pickaxe'
                          ? 'Pickaxe'
                          : 'Armor'}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-5">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                      Time Left
                    </div>
                    <div
                      data-testid="forge-heat-timer"
                      className={`font-mono-num text-lg font-bold ${
                        heatTimeLeft <= 1.2 ? 'text-[#fbbf24]' : 'text-[#fef3c7]'
                      }`}
                    >
                      {heatTimeLeft.toFixed(1)}s
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                      Heat Bonus
                    </div>
                    <div
                      data-testid="forge-heat-points"
                      className="font-mono-num text-lg font-bold"
                      style={{ color: liveHeatEval.color }}
                    >
                      +{liveHeatEval.points} pts
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                      Temp Zone
                    </div>
                    <div
                      data-testid="forge-heat-zone"
                      className="font-pixel text-xs"
                      style={{ color: liveHeatEval.color }}
                    >
                      {liveHeatEval.label}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Hearth + Vertical Heat Gauge */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                {/* Left: Bellows Hearth Stage & Pump Button */}
                <div className="md:col-span-8 flex flex-col justify-between gap-3">
                  <BellowsHearthStage
                    heatLevel={heatLevel}
                    pumpPulse={pumpPulse}
                    workpieceColor={workpieceCol}
                    workpieceHighlight={workpieceHi}
                    onPump={handlePump}
                  />

                  <div className="hearth-slot px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs text-[#d6cec4] leading-relaxed">
                      <span className="font-semibold text-[#fde68a]">Spam to Pump, Pause to Cool:</span>{' '}
                      Hold the heat line inside the{' '}
                      <span className="text-[#fef08a] font-semibold">White-Hot center (+40 pts)</span>{' '}
                      when the 5s timer hits zero. Hitting the red cap melts it into sludge!
                    </div>
                    <button
                      type="button"
                      data-testid="forge-pump-btn"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handlePump();
                      }}
                      className="w-full sm:w-auto px-6 py-3 bg-[#ea580c] hover:bg-[#f97316] active:scale-95 text-[#140e0a] font-pixel text-sm font-bold border-2 border-[#fef3c7] cursor-pointer select-none shrink-0"
                    >
                      Pump Bellows!
                    </button>
                  </div>
                </div>

                {/* Right: Vertical Heat Bar */}
                <div className="md:col-span-4 hearth-slot p-3.5 flex items-center justify-center gap-4">
                  <div
                    role="meter"
                    aria-label="Crucible vertical heat bar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(heatPct)}
                    data-testid="forge-heat-bar"
                    className="relative w-16 h-60 border-2 border-[#f5efe6] bg-[#1e293b] overflow-hidden select-none shrink-0"
                  >
                    {/* Centered heat bands dynamically matching Bellows Lv.1..5 thresholds */}
                    {/* Tepid +4 */}
                    <div
                      className="absolute inset-x-0 bg-[#334155]"
                      style={{
                        bottom: `${(0.5 - bellowsCfg.tepidDist) * 100}%`,
                        height: `${bellowsCfg.tepidDist * 200}%`,
                      }}
                    />
                    {/* Warm +10 */}
                    <div
                      className="absolute inset-x-0 bg-[#0369a1]"
                      style={{
                        bottom: `${(0.5 - bellowsCfg.warmDist) * 100}%`,
                        height: `${bellowsCfg.warmDist * 200}%`,
                      }}
                    />
                    {/* Glowing +20 */}
                    <div
                      className="absolute inset-x-0 bg-[#15803d]"
                      style={{
                        bottom: `${(0.5 - bellowsCfg.glowingDist) * 100}%`,
                        height: `${bellowsCfg.glowingDist * 200}%`,
                      }}
                    />
                    {/* Blazing +30 */}
                    <div
                      className="absolute inset-x-0 bg-[#d97706]"
                      style={{
                        bottom: `${(0.5 - bellowsCfg.idealDist) * 100}%`,
                        height: `${bellowsCfg.idealDist * 200}%`,
                      }}
                    />
                    {/* White-Hot Core +40 MAX */}
                    <div
                      className="absolute inset-x-0 bg-[#fef08a]"
                      style={{
                        bottom: `${(0.5 - bellowsCfg.whiteHotDist) * 100}%`,
                        height: `${bellowsCfg.whiteHotDist * 200}%`,
                      }}
                    />
                    {/* Top 7%: Overheat Meltdown Danger Cap */}
                    <div className="absolute inset-x-0 top-0 h-[7%] bg-[#991b1b] border-b border-[#ef4444]" />

                    {/* Exact 50% center sweet-spot hairline */}
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-[#140e12]/80 pointer-events-none" />

                    {/* Moving Horizontal Heat Indicator Line */}
                    <div
                      data-testid="forge-heat-needle"
                      className="absolute inset-x-0 h-2 translate-y-1/2 bg-[#ffffff] shadow-[0_0_10px_#ffffff] border-y border-[#120e14] pointer-events-none"
                      style={{ bottom: `${heatPct}%` }}
                    />
                  </div>

                  {/* Vertical Zone Guide Labels */}
                  <div className="flex flex-col justify-between h-60 text-[11px] font-mono-num py-0.5">
                    <div className="text-[#f87171] font-bold">
                      100% MELT!
                      <div className="text-[10px] font-normal text-[#fca5a5]">Sludge</div>
                    </div>
                    <div className="text-[#4ade80]">+20 / +30</div>
                    <div className="px-2 py-1 border border-[#fef08a]/70 bg-[#422006]/70 text-[#fef08a] font-bold">
                      CENTER +40
                      <div className="text-[10px] font-normal text-[#fde68a]">Max Heat Pts</div>
                    </div>
                    <div className="text-[#38bdf8]">+10 Warm</div>
                    <div className="text-[#94a3b8]">0% Cold</div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* STAGE 2B: OVERHEAT MELTDOWN -> SLUDGE SALVAGE */}
        {stage === 'sludge' && (
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto" data-testid="forge-sludge">
            <div className="hearth-slot p-4 sm:p-5 border-[#ef4444]/80 bg-[#221216] space-y-2">
              <div className="font-pixel text-xs uppercase tracking-wider text-[#f87171]">
                Crucible Overheated!
              </div>
              <h3 className="font-pixel text-lg sm:text-xl text-[#fecaca]">
                Melted Into Slag Sludge
              </h3>
              <p className="text-xs sm:text-sm text-[#e7ded3] leading-relaxed">
                The bellows pushed the coals past 100% and melted your crucible before it could
                be shaped. You scraped{' '}
                <span className="font-bold text-[#fde68a]">
                  {sludgeAlloys.length} salvaged sludge alloy
                  {sludgeAlloys.length === 1 ? '' : 's'}
                </span>{' '}
                from the hearth bottom based on the metals you put in.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-pixel text-[11px] uppercase tracking-wider text-[#fb923c]">
                Salvaged Alloys Added to Your Smithy Chest
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {sludgeAlloys.map((alloy) => {
                  const meta = RARITY_META[alloy.rarity];
                  return (
                    <div
                      key={alloy.id}
                      data-testid="sludge-alloy-card"
                      className="hearth-slot p-3 flex items-center gap-3 border-[#ea580c]/60"
                    >
                      <AlloyIngotIcon
                        color={alloy.color}
                        highlight={alloy.highlight}
                        className="w-7 h-7 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#fef3c7] truncate">
                          {alloy.name}
                        </div>
                        <div className="text-[11px] font-mono-num" style={{ color: meta.color }}>
                          {meta.label} · T{alloy.forgeTier} · +{alloy.forgePower} Pwr
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                data-testid="sludge-try-again-btn"
                onClick={handleResetToSetup}
                className="px-5 py-2.5 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer"
              >
                Forge Again
              </button>
              <button
                type="button"
                onClick={onClose}
                className="hearth-slot px-4 py-2.5 font-pixel text-xs text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* STAGE 3: 3-STRIKE TIMING MINIGAME */}
        {stage === 'minigame' && (
          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto" data-testid="forge-minigame">
            {/* Crucible summary + Running Quality Score */}
            <div className="flex flex-wrap items-center justify-between gap-4 hearth-slot px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 bg-[#451a03] border border-[#f59e0b] font-pixel text-[10px] text-[#fde68a]">
                  STEP 2/3 · HAMMER
                </span>
                <div className="flex items-center gap-1.5">
                  {selectedIngredients.map((ing, i) => {
                    if (ing.kind === 'ore') {
                      const def = ORES[ing.oreId];
                      return (
                        <OreGemIcon
                          key={i}
                          color={def.color}
                          highlight={def.highlight}
                          className="w-5 h-5"
                        />
                      );
                    }
                    const alloy = alloyById.get(ing.alloyId);
                    return (
                      <AlloyIngotIcon
                        key={i}
                        color={alloy?.color ?? '#f59e0b'}
                        highlight={alloy?.highlight ?? '#fef08a'}
                        className="w-5 h-5"
                      />
                    );
                  })}
                </div>
                <div className="text-xs text-[#d6cec4]">
                  Forging{' '}
                  <span className="font-semibold text-[#fef3c7]">
                    {template === 'weapon'
                      ? 'Sword'
                      : template === 'pickaxe'
                        ? 'Pickaxe'
                        : 'Armor'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-5">
                <div className="px-2.5 py-1 border border-[#38bdf8]/60 bg-[#0f172a] text-[10px] font-mono-num text-[#bae6fd]">
                  Hammer Lv.{hammerLevel}
                  {raceForgeBonus > 0 ? ` (+${raceForgeBonus})` : ''}
                </div>
                {hud.settings.autoGodHit && (
                  <div
                    data-testid="smack-active-badge"
                    className="px-2.5 py-1 border border-[#fef08a]/70 bg-[#422006] text-[10px] font-pixel text-[#fef08a]"
                  >
                    SMACK: AUTO GOD HIT
                  </div>
                )}
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                    Quality Points
                  </div>
                  <div
                    data-testid="forge-quality-points"
                    className={`font-mono-num text-lg font-bold ${
                      runningQuality >= 0 ? 'text-[#fde68a]' : 'text-[#f87171]'
                    }`}
                  >
                    {runningQuality >= 0 ? `+${runningQuality}` : runningQuality}
                    <span className="text-xs font-normal text-[#9c9188]">
                      /{FORGE_MAX_QUALITY_POINTS}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                    Rank
                  </div>
                  <div className="font-pixel text-sm text-[#4ade80]">
                    {getQualityLabel(runningQuality)}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Anvil & Swinging Hammer Stage */}
            <AnvilForgeStage
              mode="minigame"
              template={template}
              workpieceColor={
                selectedIngredients[0]?.kind === 'alloy'
                  ? (alloyById.get(selectedIngredients[0].alloyId)?.color ?? '#f59e0b')
                  : selectedIngredients[0]?.kind === 'ore'
                    ? ORES[selectedIngredients[0].oreId].color
                    : '#ea580c'
              }
              workpieceHighlight={
                selectedIngredients[0]?.kind === 'alloy'
                  ? (alloyById.get(selectedIngredients[0].alloyId)?.highlight ?? '#fef08a')
                  : selectedIngredients[0]?.kind === 'ore'
                    ? ORES[selectedIngredients[0].oreId].highlight
                    : '#fdba74'
              }
              strikeCount={strikes.length}
              lastStrike={strikes.length > 0 ? strikes[strikes.length - 1] : null}
              slowMoActive={slowMoActive}
              goldenHammer={hud.settings.autoGodHit}
              onStrike={handleStrike}
            />

            {/* Heat Result + 3 Strike Result Slots */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 border-2 bg-[#23191e] border-[#f97316]/70 text-center">
                <div className="text-[10px] font-pixel uppercase tracking-wider text-[#fdba74]">
                  Heat-Up
                </div>
                <div className="mt-1">
                  <div
                    className="font-pixel text-sm"
                    style={{ color: heatResult?.color ?? '#fde68a' }}
                  >
                    {heatResult?.label ?? 'Heated'}
                  </div>
                  <div className="font-mono-num text-xs text-[#e7ded3] mt-0.5">
                    +{heatResult?.points ?? 0} pts
                  </div>
                </div>
              </div>
              {Array.from({ length: FORGE_STRIKE_COUNT }).map((_, i) => {
                const s = strikes[i];
                const isCurrent = i === strikes.length;
                return (
                  <div
                    key={i}
                    data-testid={`forge-strike-slot-${i}`}
                    className={`p-3 border-2 text-center ${
                      s
                        ? 'bg-[#201922] border-[#594a42]'
                        : isCurrent
                          ? 'bg-[#281e24] border-[#f59e0b]'
                          : 'bg-[#141016] border-[#322928]'
                    }`}
                  >
                    <div className="text-[10px] font-pixel uppercase tracking-wider text-[#9c9188]">
                      Strike {i + 1}
                    </div>
                    {s ? (
                      <div className="mt-1">
                        <div className="font-pixel text-sm" style={{ color: s.color }}>
                          {s.label}
                        </div>
                        <div className="font-mono-num text-xs text-[#e7ded3] mt-0.5">
                          {s.points > 0 ? `+${s.points}` : s.points === 0 ? '0' : s.points} pts
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1 text-xs text-[#8f857c]">
                        {isCurrent ? 'Ready...' : 'Waiting'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Symmetrical Timing Bar */}
            <div>
              <div
                role="button"
                tabIndex={0}
                data-testid="forge-bar"
                aria-label="Anvil timing bar — click when the marker crosses the center"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleStrike();
                }}
                onKeyDown={(e) => {
                  if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    handleStrike();
                  }
                }}
                className="relative h-14 w-full border-2 border-[#f5efe6] bg-[#7f1d1d] overflow-hidden cursor-pointer select-none"
              >
                {/* Background Zones dynamically matching Hammer Lv.1..5 evaluateForgeStrike thresholds */}
                {/* Ok: 0 pts */}
                <div
                  className="absolute inset-y-0 bg-[#334155]"
                  style={{
                    left: `${(1 - hammerCfg.okAbs) * 50}%`,
                    width: `${hammerCfg.okAbs * 100}%`,
                  }}
                />
                {/* Good: +1 */}
                <div
                  className="absolute inset-y-0 bg-[#0369a1]"
                  style={{
                    left: `${(1 - hammerCfg.goodAbs) * 50}%`,
                    width: `${hammerCfg.goodAbs * 100}%`,
                  }}
                />
                {/* Great: +3 */}
                <div
                  className="absolute inset-y-0 bg-[#15803d]"
                  style={{
                    left: `${(1 - hammerCfg.greatAbs) * 50}%`,
                    width: `${hammerCfg.greatAbs * 100}%`,
                  }}
                />
                {/* Perfect: +5 */}
                <div
                  className="absolute inset-y-0 bg-[#d97706]"
                  style={{
                    left: `${(1 - hammerCfg.perfectAbs) * 50}%`,
                    width: `${hammerCfg.perfectAbs * 100}%`,
                  }}
                />
                {/* God Hit: +10 */}
                <div
                  className="absolute inset-y-0 bg-[#fef08a]"
                  style={{
                    left: `${(1 - hammerCfg.godAbs) * 50}%`,
                    width: `${hammerCfg.godAbs * 100}%`,
                  }}
                />

                {/* Center Hairline */}
                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#ffffff]/80 pointer-events-none" />

                {/* Previous strike markers */}
                {strikes.map((s, idx) => {
                  const pct = ((s.position + 1) / 2) * 100;
                  return (
                    <div
                      key={idx}
                      className="absolute top-0 bottom-0 w-1 -translate-x-1/2 bg-[#0f0a0c]/70 border-x border-white/60 pointer-events-none"
                      style={{ left: `${pct}%` }}
                    />
                  );
                })}

                {/* Oscillating Marker Line */}
                <div
                  data-testid="forge-needle"
                  className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 bg-[#ffffff] shadow-[0_0_10px_#ffffff] border-x border-[#120e14] pointer-events-none"
                  style={{ left: `${needleLeftPct}%` }}
                />
              </div>

              {/* Zone Scoring Legend */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-mono-num">
                <span className="text-[#f87171]">Bad -1</span>
                <span className="text-[#cbd5e1]">Ok 0</span>
                <span className="text-[#38bdf8]">Good +1</span>
                <span className="text-[#4ade80]">Great +3</span>
                <span className="text-[#fbbf24]">Perfect +5</span>
                <span className="text-[#fef08a] font-bold">God Hit +10</span>
              </div>
            </div>

            {/* Primary Strike Button */}
            <div className="flex justify-center">
              <button
                type="button"
                data-testid="forge-strike-btn"
                disabled={strikes.length >= FORGE_STRIKE_COUNT}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleStrike();
                }}
                className="px-8 py-3 bg-[#d97706] hover:bg-[#f59e0b] active:translate-y-0.5 text-[#140e0a] font-pixel text-sm font-bold border-2 border-[#fef3c7] cursor-pointer disabled:opacity-50 select-none"
              >
                {strikes.length >= FORGE_STRIKE_COUNT
                  ? 'Moving to Quench Barrel...'
                  : `Hammer Strike! (${FORGE_STRIKE_COUNT - strikes.length} left · Space)`}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 3B: QUENCH BARREL LAUNCH MINIGAME */}
        {stage === 'quench' && (
          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto" data-testid="forge-quench">
            <div className="flex flex-wrap items-center justify-between gap-4 hearth-slot px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="px-2 py-0.5 bg-[#0c4a6e] border border-[#38bdf8] font-pixel text-[10px] text-[#bae6fd]">
                  STEP 3/3 · QUENCH
                </span>
                <div className="text-xs text-[#d6cec4]">
                  Quenching{' '}
                  <span className="font-semibold text-[#fef3c7]">
                    {template === 'weapon'
                      ? 'Sword'
                      : template === 'pickaxe'
                        ? 'Pickaxe'
                        : 'Armor'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-5">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                    Quality So Far
                  </div>
                  <div className="font-mono-num text-lg font-bold text-[#fde68a]">
                    +{runningQuality}
                    <span className="text-xs font-normal text-[#9c9188]">
                      /{FORGE_MAX_QUALITY_POINTS}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                    Current Rank
                  </div>
                  <div className="font-pixel text-sm text-[#4ade80]">
                    {getQualityLabel(runningQuality)}
                  </div>
                </div>
              </div>
            </div>

            <QuenchStage
              template={template}
              autoBullseyeQuench={Boolean(hud.settings.autoBullseyeQuench)}
              workpieceColor={
                selectedIngredients[0]?.kind === 'alloy'
                  ? (alloyById.get(selectedIngredients[0].alloyId)?.color ?? '#f59e0b')
                  : selectedIngredients[0]?.kind === 'ore'
                    ? ORES[selectedIngredients[0].oreId].color
                    : '#ea580c'
              }
              workpieceHighlight={
                selectedIngredients[0]?.kind === 'alloy'
                  ? (alloyById.get(selectedIngredients[0].alloyId)?.highlight ?? '#fef08a')
                  : selectedIngredients[0]?.kind === 'ore'
                    ? ORES[selectedIngredients[0].oreId].highlight
                    : '#fdba74'
              }
              onCompleteQuench={handleQuenchComplete}
            />
          </div>
        )}

        {/* STAGE 3C: QUENCH OVERSHOOT — LOST IN THE ATMOSPHERE */}
        {stage === 'quench_lost' && (
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto" data-testid="forge-quench-lost">
            <div className="hearth-slot p-5 border-[#ef4444]/80 bg-[#1a0f18] flex items-center gap-4">
              <div className="w-12 h-12 bg-[#090d1e] border-2 border-[#fde047] flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-[#fef08a]" />
              </div>
              <div>
                <div className="font-pixel text-xs uppercase tracking-wider text-[#fca5a5]">
                  BLING! Out of the Atmosphere!
                </div>
                <h3 className="font-pixel text-lg text-[#fef3c7] mt-0.5">
                  Forged Metal Lost in Orbit
                </h3>
                <p className="text-xs text-[#d6cec4] mt-1 leading-relaxed">
                  You launched the glowing metal way past the quench barrel and straight out of the
                  atmosphere! It vanished with a twinkle... though legends say returning home from a
                  cave dive carries a tiny chance it falls back from space forged with{' '}
                  <span className="text-[#e879f9] font-semibold">Cosmic</span> power!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                data-testid="quench-lost-retry-btn"
                onClick={handleResetToSetup}
                className="px-5 py-2.5 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer"
              >
                Try Another Craft
              </button>
              <button
                type="button"
                onClick={onClose}
                className="hearth-slot px-4 py-2.5 font-pixel text-xs text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* STAGE 4: FORGED RESULT */}
        {stage === 'result' && forgedItem && (
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto" data-testid="forge-result">
            <div className="hearth-slot p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-[#140e12] border-2 border-[#f59e0b] flex items-center justify-center shrink-0">
                  {renderGearIcon(forgedItem, 'w-9 h-9')}
                </div>
                <div>
                  <div
                    className={`font-pixel text-xs uppercase tracking-wider ${
                      forgedItem.qualityPoints < 0 ? 'text-[#f87171]' : 'text-[#fbbf24]'
                    }`}
                  >
                    {forgedItem.qualityLabel} Craft ·{' '}
                    <span className="font-mono-num">
                      {forgedItem.qualityPoints >= 0
                        ? `+${forgedItem.qualityPoints}`
                        : forgedItem.qualityPoints}
                      /{FORGE_MAX_QUALITY_POINTS} Quality Pts
                    </span>
                  </div>
                  <h3
                    data-testid="forged-item-name"
                    className="font-pixel text-lg sm:text-xl text-[#fef3c7] mt-0.5"
                  >
                    {forgedItem.name}
                  </h3>
                  <div
                    data-testid="forged-item-stats"
                    className="text-sm font-mono-num text-[#4ade80] mt-1"
                  >
                    {formatStatLine(forgedItem)}
                  </div>
                  <div
                    data-testid="forged-item-durability"
                    className="text-xs font-mono-num text-[#d6cec4] mt-0.5"
                  >
                    {hud.settings.unbreakableGear || forgedItem.isCosmic ? (
                      <span className="text-[#c084fc]">Durability: ∞ Unbreakable</span>
                    ) : (
                      <>
                        Durability: {getGearDurability(forgedItem)}/{getGearMaxDurability(forgedItem)}
                      </>
                    )}{' '}
                    · Value:{' '}
                    <span className="text-[#fde047]">{getGearSellValue(forgedItem)}G</span>
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-[#3a302c] w-full sm:w-auto">
                <div className="text-[11px] uppercase tracking-wider text-[#9c9188]">
                  Currently Equipped
                </div>
                <div className="text-xs font-semibold text-[#e7ded3] mt-0.5">
                  {equippedForTemplate.name}
                </div>
                <div className="text-xs font-mono-num text-[#b9afa5]">
                  {formatStatLine(equippedForTemplate)}
                </div>
              </div>
            </div>

            {/* Heat + 3-Strike + Quench Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="hearth-slot px-3 py-2 text-center border-[#f97316]/60">
                <div className="text-[10px] uppercase tracking-wider text-[#fdba74]">
                  Heat-Up
                </div>
                <div
                  className="font-pixel text-xs mt-0.5"
                  style={{ color: heatResult?.color ?? '#fde68a' }}
                >
                  {heatResult?.label ?? 'Heated'} (+{heatResult?.points ?? 0})
                </div>
              </div>
              {strikes.map((s, idx) => (
                <div key={idx} className="hearth-slot px-3 py-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-[#9c9188]">
                    Strike {idx + 1}
                  </div>
                  <div className="font-pixel text-xs mt-0.5" style={{ color: s.color }}>
                    {s.label} ({s.points > 0 ? `+${s.points}` : s.points})
                  </div>
                </div>
              ))}
              <div className="hearth-slot px-3 py-2 text-center border-[#38bdf8]/60" data-testid="result-quench-summary">
                <div className="text-[10px] uppercase tracking-wider text-[#7dd3fc]">
                  Quench
                </div>
                <div
                  className="font-pixel text-xs mt-0.5"
                  style={{ color: quenchResult?.color ?? '#38bdf8' }}
                >
                  {quenchResult?.label ?? 'Quenched'} (
                  {(quenchResult?.points ?? 0) >= 0
                    ? `+${quenchResult?.points ?? 0}`
                    : quenchResult?.points}
                  )
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                data-testid="forge-another-btn"
                onClick={handleResetToSetup}
                className="hearth-slot px-4 py-2.5 font-pixel text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer"
              >
                Forge Another
              </button>
              {onStoreInBackpack && (
                <button
                  type="button"
                  data-testid="store-backpack-btn"
                  disabled={equippedResult || storedResult}
                  onClick={handleStore}
                  className={`px-4 py-2.5 font-pixel text-xs border-2 transition-colors ${
                    storedResult
                      ? 'bg-[#1e293b] text-[#93c5fd] border-[#38bdf8] cursor-default'
                      : equippedResult
                        ? 'bg-[#1a151c] text-[#6c625b] border-[#3a302c] cursor-not-allowed'
                        : 'bg-[#251d28] hover:bg-[#312434] text-[#fde68a] border-[#a855f7]/70 cursor-pointer'
                  }`}
                >
                  {storedResult ? 'Stored!' : 'Store in Backpack'}
                </button>
              )}
              <button
                type="button"
                data-testid="equip-forged-btn"
                disabled={equippedResult || storedResult}
                onClick={handleEquip}
                className={`px-5 py-2.5 font-pixel text-xs font-bold border-2 transition-colors ${
                  equippedResult
                    ? 'bg-[#15803d] text-[#fef3c7] border-[#4ade80] cursor-default'
                    : storedResult
                      ? 'bg-[#1a151c] text-[#6c625b] border-[#3a302c] cursor-not-allowed'
                      : 'bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] border-[#fef3c7] cursor-pointer'
                }`}
              >
                {equippedResult ? 'Equipped!' : 'Equip Forged Item'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="hearth-slot px-4 py-2.5 font-pixel text-xs text-[#fde68a] hover:border-[#f59e0b] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
