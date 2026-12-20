import {
  BOSS_TITLES,
  CAVE_GEM_ORDER,
  EMPTY_INVENTORY,
  ENEMY_CONFIGS,
  GEMS,
  GEM_ORDER,
  LEVELS_PER_REGION,
  MAX_CAVE_DEPTH,
  MAX_GEM_LEVEL,
  ORES,
  ORE_ORDER,
  RARITY_META,
  TILE_SIZE,
  getBiomeForDepth,
  getBossKindForDepth,
  getLevelInRegion,
} from './data';
import type {
  CaveTileGrid,
  CrucibleIngredient,
  Enemy,
  EnemyKind,
  EnemyPolicy,
  ForgeHeatResult,
  ForgeHitGrade,
  ForgeStrikeResult,
  ForgeUpgrades,
  ForgedAlloy,
  ForgedGearItem,
  GameSettings,
  GearCategory,
  GemElement,
  GemType,
  NeighborRequest,
  NeighborReward,
  OreDropEntry,
  OreId,
  OreInventory,
  OreNode,
  OreRarity,
  QuenchResult,
  SocketGem,
  WeaponType,
} from './types';

export const ROLL_COOLDOWN = 2;
export const ROLL_DURATION = 0.28;
export const ROLL_IFRAMES = 0.36;
export const ROLL_SPEED = 365;
export const WEAPON_ABILITY_COOLDOWN = 5;
export const FORTUNE_DURATION = 12;
export const FORTUNE_COOLDOWN = 18;
export const FORTUNE_DROP_MULTIPLIER = 2.5;
export const MAX_ARMOR_DR = 0.55;
export const COSMIC_STAT_MULT = 1.2;
export const SPARKLING_ORE_CHANCE = 0.03;
export const SPARKLING_ORE_GEM_CHANCE = 0.7;
export const ONYX_GRAVITY_LOCK_SECONDS = 0;
export const ONYX_PULL_DURATION = 0.38;
export const ONYX_PULL_RADIUS = 138;
export const ZETA_ONYX_PULL_RADIUS = 165;
export const ZETA_ONYX_IMPLOSION_RADIUS = 122;

export function getAbilityCooldownForItem(
  item: ForgedGearItem | null | undefined,
  baseCooldown = WEAPON_ABILITY_COOLDOWN,
): number {
  if (!item) return baseCooldown;
  if (item.isMaster) return 0;
  if (item.isCelestial) return Number((baseCooldown * 0.5).toFixed(2));
  return baseCooldown;
}

export const WEAPON_ORDER: WeaponType[] = ['sword', 'greataxe', 'katana', 'dagger'];

export interface WeaponTypeConfig {
  type: WeaponType;
  label: string;
  noun: string;
  damageMult: number;
  range: number;
  swingDuration: number;
  cooldown: number;
  arcHalf: number;
  speedLabel: string;
  rangeLabel: string;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
}

export const WEAPON_TYPE_STATS: Record<WeaponType, WeaponTypeConfig> = {
  sword: {
    type: 'sword',
    label: 'Sword',
    noun: 'Blade',
    damageMult: 1.0,
    range: 56,
    swingDuration: 0.2,
    cooldown: 0.3,
    arcHalf: 0.92,
    speedLabel: 'Normal',
    rangeLabel: 'Normal',
    abilityName: 'Dash Slash',
    abilityDesc: 'Dash with i-frames through foes (1.5× dmg).',
    abilityCooldown: WEAPON_ABILITY_COOLDOWN,
  },
  greataxe: {
    type: 'greataxe',
    label: 'Great Axe',
    noun: 'Great Axe',
    damageMult: 1.5,
    range: 78,
    swingDuration: 0.25,
    cooldown: 0.44,
    arcHalf: 1.18,
    speedLabel: 'Slow',
    rangeLabel: 'Long',
    abilityName: 'Whirlwind',
    abilityDesc: 'Spin while moving, slashing all nearby foes.',
    abilityCooldown: WEAPON_ABILITY_COOLDOWN,
  },
  katana: {
    type: 'katana',
    label: 'Katana',
    noun: 'Katana',
    damageMult: 1.2,
    range: 48,
    swingDuration: 0.17,
    cooldown: 0.23,
    arcHalf: 0.86,
    speedLabel: 'Fast',
    rangeLabel: 'Mid-Short',
    abilityName: 'Blink Slash',
    abilityDesc: 'Teleport to nearest foe and strike (1.5× dmg).',
    abilityCooldown: WEAPON_ABILITY_COOLDOWN,
  },
  dagger: {
    type: 'dagger',
    label: 'Dagger',
    noun: 'Dagger',
    damageMult: 1.0,
    range: 34,
    swingDuration: 0.14,
    cooldown: 0.14,
    arcHalf: 0.72,
    speedLabel: 'Very Fast',
    rangeLabel: 'Short',
    abilityName: 'Boomerang',
    abilityDesc: 'Throw out & back, hitting foes both ways.',
    abilityCooldown: WEAPON_ABILITY_COOLDOWN,
  },
  master: {
    type: 'master',
    label: 'Master',
    noun: 'Omniblade',
    damageMult: 1.5,
    range: 78,
    swingDuration: 0.14,
    cooldown: 0.14,
    arcHalf: 1.18,
    speedLabel: 'Very Fast',
    rangeLabel: 'Long',
    abilityName: 'Blink Slash',
    abilityDesc: 'Teleport to nearest foe and strike (1.5× dmg).',
    abilityCooldown: WEAPON_ABILITY_COOLDOWN,
  },
};

export function getWeaponType(item: Pick<ForgedGearItem, 'weaponType'> | null | undefined): WeaponType {
  const wt = item?.weaponType;
  if (wt === 'greataxe' || wt === 'katana' || wt === 'dagger' || wt === 'master') return wt;
  return 'sword';
}

export function applyPlayerArmorReduction(rawDamage: number, armorDR = 0): number {
  if (rawDamage <= 0) return 0;
  const clamped = Math.max(0, Math.min(0.75, armorDR));
  return Math.max(1, Math.round(rawDamage * (1 - clamped)));
}

export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTotalOres(stash: OreInventory, satchel: OreInventory): OreInventory {
  const total = EMPTY_INVENTORY();
  for (const id of ORE_ORDER) {
    total[id] = (stash[id] ?? 0) + (satchel[id] ?? 0);
  }
  return total;
}

export const MAX_FORGE_ORES = 6;
export const MAX_STATION_UPGRADE_LEVEL = 6;
export const STATION_UPGRADE_COSTS: Record<number, number> = {
  1: 300,
  2: 1000,
  3: 5000,
  4: 15000,
  5: 30000,
};

export function DEFAULT_FORGE_UPGRADES(): ForgeUpgrades {
  return {
    anvilLevel: 1,
    hammerLevel: 1,
    bellowsLevel: 1,
  };
}

export function getMaxForgeSlots(anvilLevel: number): number {
  return Math.max(1, Math.min(MAX_FORGE_ORES, Math.round(anvilLevel || 1)));
}

export function getStationUpgradeCost(currentLevel: number): number | null {
  if (currentLevel >= MAX_STATION_UPGRADE_LEVEL) return null;
  return STATION_UPGRADE_COSTS[Math.max(1, Math.round(currentLevel))] ?? null;
}

export function upgradeStation(
  gold: number,
  upgrades: ForgeUpgrades,
  station: 'anvil' | 'hammer' | 'bellows',
): {
  nextGold: number;
  nextUpgrades: ForgeUpgrades;
  newLevel: number;
  cost: number;
} | null {
  const key =
    station === 'anvil'
      ? 'anvilLevel'
      : station === 'hammer'
        ? 'hammerLevel'
        : 'bellowsLevel';
  const curLevel = upgrades[key];
  const cost = getStationUpgradeCost(curLevel);
  if (cost === null || gold < cost) return null;
  const newLevel = Math.min(MAX_STATION_UPGRADE_LEVEL, curLevel + 1);
  return {
    nextGold: gold - cost,
    nextUpgrades: {
      ...upgrades,
      [key]: newLevel,
    },
    newLevel,
    cost,
  };
}

export function getHammerForgiveness(hammerLevel: number): {
  level: number;
  zoneScale: number;
  speedScale: number;
  godAbs: number;
  perfectAbs: number;
  greatAbs: number;
  goodAbs: number;
  okAbs: number;
} {
  const level = Math.max(1, Math.min(MAX_STATION_UPGRADE_LEVEL, Math.round(hammerLevel || 1)));
  const zoneScale = 1 + (level - 1) * 0.225; // 1.0 -> 2.125
  const speedScale = Number((1 - (level - 1) * 0.075).toFixed(3)); // 1.0 -> 0.625
  return {
    level,
    zoneScale,
    speedScale,
    godAbs: Math.min(0.055, Number((0.02 * zoneScale).toFixed(4))),
    perfectAbs: Math.min(0.15, Number((0.065 * zoneScale).toFixed(4))),
    greatAbs: Math.min(0.42, Number((0.2 * zoneScale).toFixed(4))),
    goodAbs: Math.min(0.72, Number((0.4 * zoneScale).toFixed(4))),
    okAbs: Math.min(0.92, Number((0.66 * zoneScale).toFixed(4))),
  };
}

export function getBellowsForgiveness(bellowsLevel: number): {
  level: number;
  zoneScale: number;
  coolRateMult: number;
  pumpBoost: number;
  whiteHotDist: number;
  idealDist: number;
  glowingDist: number;
  warmDist: number;
  tepidDist: number;
} {
  const level = Math.max(1, Math.min(MAX_STATION_UPGRADE_LEVEL, Math.round(bellowsLevel || 1)));
  const zoneScale = 1 + (level - 1) * 0.25; // 1.0 -> 2.25
  const coolRateMult = Number((1 - (level - 1) * 0.115).toFixed(3)); // 1.0 -> 0.425
  const pumpBoost = Number((FORGE_HEAT_PUMP_BOOST - (level - 1) * 0.011).toFixed(4)); // 0.135 -> 0.080
  return {
    level,
    zoneScale,
    coolRateMult,
    pumpBoost,
    whiteHotDist: Math.min(0.11, Number((0.04 * zoneScale).toFixed(4))),
    idealDist: Math.min(0.23, Number((0.1 * zoneScale).toFixed(4))),
    glowingDist: Math.min(0.34, Number((0.18 * zoneScale).toFixed(4))),
    warmDist: Math.min(0.43, Number((0.3 * zoneScale).toFixed(4))),
    tepidDist: Math.min(0.48, Number((0.42 * zoneScale).toFixed(4))),
  };
}

export const FORGE_STRIKE_COUNT = 3;
export const FORGE_MAX_QUALITY_POINTS = 100;
export const FORGE_NEEDLE_BASE_SPEED = 1.85;
export const FORGE_NEEDLE_STEP_SPEED = 0.3;
export const FORGE_HEAT_DURATION_SEC = 5;
export const FORGE_HEAT_MAX_POINTS = 40;
export const FURNACE_UNLOCK_DEPTH = 10;
export const GEM_SYSTEM_UNLOCK_DEPTH = 15;

export function isFurnaceUnlocked(maxDepthReached: number): boolean {
  return maxDepthReached >= FURNACE_UNLOCK_DEPTH;
}

export function isGemSystemUnlocked(maxDepthReached: number): boolean {
  return maxDepthReached >= GEM_SYSTEM_UNLOCK_DEPTH;
}
export const FORGE_HEAT_START = 0.14;
export const FORGE_HEAT_PUMP_BOOST = 0.135;
export const FORGE_HEAT_COOL_RATE = 0.27;
export const ALLOY_ORE_COUNT = 3;
export const ALLOY_COAL_COST = 1;

export function canForgeWithOres(
  inventory: OreInventory,
  selectedOres: OreId[],
  maxSlots = MAX_FORGE_ORES,
): boolean {
  const cap = Math.max(1, Math.min(MAX_FORGE_ORES, Math.round(maxSlots)));
  if (selectedOres.length < 1 || selectedOres.length > cap) {
    return false;
  }
  const counts: Partial<OreInventory> = {};
  for (const id of selectedOres) {
    if (ORES[id].isFuel) return false;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const id of ORE_ORDER) {
    const needed = counts[id] ?? 0;
    if (needed > (inventory[id] ?? 0)) {
      return false;
    }
  }
  return true;
}

export function deductSelectedOres(
  inventory: OreInventory,
  selectedOres: OreId[],
  maxSlots = MAX_FORGE_ORES,
): OreInventory | null {
  if (!canForgeWithOres(inventory, selectedOres, maxSlots)) {
    return null;
  }
  const next = { ...inventory };
  for (const id of selectedOres) {
    next[id] = Math.max(0, (next[id] ?? 0) - 1);
  }
  return next;
}

export function canForgeWithCrucible(
  inventory: OreInventory,
  alloys: ForgedAlloy[],
  ingredients: CrucibleIngredient[],
  maxSlots = MAX_FORGE_ORES,
): boolean {
  const cap = Math.max(1, Math.min(MAX_FORGE_ORES, Math.round(maxSlots)));
  if (ingredients.length < 1 || ingredients.length > cap) {
    return false;
  }
  const oreCounts: Partial<OreInventory> = {};
  const usedAlloyIds = new Set<string>();
  const alloySet = new Set(alloys.map((a) => a.id));

  for (const ing of ingredients) {
    if (ing.kind === 'ore') {
      if (ORES[ing.oreId].isFuel) return false;
      oreCounts[ing.oreId] = (oreCounts[ing.oreId] ?? 0) + 1;
    } else {
      if (!alloySet.has(ing.alloyId) || usedAlloyIds.has(ing.alloyId)) {
        return false;
      }
      usedAlloyIds.add(ing.alloyId);
    }
  }

  for (const id of ORE_ORDER) {
    if ((oreCounts[id] ?? 0) > (inventory[id] ?? 0)) {
      return false;
    }
  }
  return true;
}

export function deductCrucibleIngredients(
  inventory: OreInventory,
  alloys: ForgedAlloy[],
  ingredients: CrucibleIngredient[],
  maxSlots = MAX_FORGE_ORES,
): { nextStash: OreInventory; nextAlloys: ForgedAlloy[] } | null {
  if (!canForgeWithCrucible(inventory, alloys, ingredients, maxSlots)) {
    return null;
  }
  const nextStash = { ...inventory };
  const usedAlloyIds = new Set<string>();
  for (const ing of ingredients) {
    if (ing.kind === 'ore') {
      nextStash[ing.oreId] = Math.max(0, (nextStash[ing.oreId] ?? 0) - 1);
    } else {
      usedAlloyIds.add(ing.alloyId);
    }
  }
  const nextAlloys = alloys.filter((a) => !usedAlloyIds.has(a.id));
  return { nextStash, nextAlloys };
}

export function canSmeltAlloy(
  inventory: OreInventory,
  selectedOres: OreId[],
): boolean {
  if (selectedOres.length !== ALLOY_ORE_COUNT) return false;
  if ((inventory.coal ?? 0) < ALLOY_COAL_COST) return false;

  const counts: Partial<OreInventory> = {};
  for (const id of selectedOres) {
    if (ORES[id].isFuel) return false;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  for (const id of ORE_ORDER) {
    if ((counts[id] ?? 0) > (inventory[id] ?? 0)) {
      return false;
    }
  }
  return true;
}

function buildAlloyName(ores: [OreId, OreId, OreId]): string {
  const unique = Array.from(new Set(ores));
  const sorted = [...unique].sort((a, b) => ORES[b].forgePower - ORES[a].forgePower);
  const has = (id: OreId) => unique.includes(id);

  if (unique.length === 1) {
    return `Refined ${ORES[unique[0]].shortName} Ingot`;
  }
  if (has('starcore') && has('voidium')) return 'Nebula Alloy';
  if (has('emberite') && has('mythril')) return 'Dragonsteel Alloy';
  if (has('gold') && has('silver')) return 'Electrum Alloy';
  if (has('iron') && has('nickel')) return 'Invar Alloy';
  if (has('copper') && has('tin')) return 'Bronze Alloy';
  if (has('copper') && has('zinc')) return 'Brass Alloy';

  return `${ORES[sorted[0]].shortName}-${ORES[sorted[1]].shortName} Alloy`;
}

export function smeltAlloy(
  inventory: OreInventory,
  selectedOres: OreId[],
  alloyId = `alloy_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
): { nextStash: OreInventory; alloy: ForgedAlloy } | null {
  if (!canSmeltAlloy(inventory, selectedOres)) {
    return null;
  }

  const nextStash = { ...inventory };
  nextStash.coal = Math.max(0, (nextStash.coal ?? 0) - ALLOY_COAL_COST);
  for (const id of selectedOres) {
    nextStash[id] = Math.max(0, (nextStash[id] ?? 0) - 1);
  }

  const trio: [OreId, OreId, OreId] = [selectedOres[0], selectedOres[1], selectedOres[2]];
  let rawPower = 0;
  let maxTier = 1;
  let bestOre = trio[0];
  let topRarity: OreRarity = 'common';
  let topRank = 0;

  for (const id of trio) {
    const def = ORES[id];
    rawPower += def.forgePower;
    if (def.forgeTier > maxTier) maxTier = def.forgeTier;
    if (def.forgePower > ORES[bestOre].forgePower) bestOre = id;
    if (!def.isFuel && def.rarity !== 'fuel') {
      const rank = RARITY_META[def.rarity].rank;
      if (rank > topRank) {
        topRank = rank;
        topRarity = def.rarity;
      }
    }
  }

  const forgePower = Math.max(1, Math.round(rawPower * 0.72));

  const alloy: ForgedAlloy = {
    id: alloyId,
    name: buildAlloyName(trio),
    rarity: topRarity,
    components: trio,
    forgePower,
    forgeTier: maxTier,
    color: ORES[bestOre].color,
    highlight: ORES[bestOre].highlight,
  };

  return { nextStash, alloy };
}

export function stepForgeHeat(
  currentHeat: number,
  dt: number,
  pumpCount = 0,
  autoWhiteHot = false,
  bellowsLevel = 1,
): { nextHeat: number; overheated: boolean } {
  if (autoWhiteHot) {
    return { nextHeat: 0.5, overheated: false };
  }
  const cfg = getBellowsForgiveness(bellowsLevel);
  const safeCurrent = Math.max(0, Math.min(1, currentHeat));
  const boosted = safeCurrent + Math.max(0, pumpCount) * cfg.pumpBoost;
  if (boosted >= 1) {
    return { nextHeat: 1, overheated: true };
  }
  const coolPerSec = (FORGE_HEAT_COOL_RATE + boosted * 0.09) * cfg.coolRateMult;
  const nextHeat = Math.max(0, boosted - coolPerSec * Math.max(0, dt));
  return { nextHeat, overheated: false };
}

export function evaluateForgeHeat(
  heatLevel: number,
  autoWhiteHot = false,
  bellowsLevel = 1,
): ForgeHeatResult {
  if (autoWhiteHot) {
    return {
      grade: 'white_hot',
      label: 'White-Hot!',
      points: FORGE_HEAT_MAX_POINTS,
      color: '#fef08a',
      heatLevel: 0.5,
      overheated: false,
    };
  }
  if (heatLevel >= 1) {
    return {
      grade: 'overheat',
      label: 'MELTDOWN!',
      points: 0,
      color: '#ef4444',
      heatLevel: 1,
      overheated: true,
    };
  }

  const cfg = getBellowsForgiveness(bellowsLevel);
  const clamped = Math.max(0, Math.min(0.9999, heatLevel));
  const dist = Math.abs(clamped - 0.5);

  if (dist <= cfg.whiteHotDist) {
    return {
      grade: 'white_hot',
      label: 'White-Hot!',
      points: FORGE_HEAT_MAX_POINTS,
      color: '#fef08a',
      heatLevel: clamped,
      overheated: false,
    };
  }
  if (dist <= cfg.idealDist) {
    return {
      grade: 'ideal',
      label: 'Blazing',
      points: 30,
      color: '#fbbf24',
      heatLevel: clamped,
      overheated: false,
    };
  }
  if (dist <= cfg.glowingDist) {
    return {
      grade: 'glowing',
      label: 'Glowing',
      points: 20,
      color: '#4ade80',
      heatLevel: clamped,
      overheated: false,
    };
  }
  if (dist <= cfg.warmDist) {
    return {
      grade: 'warm',
      label: 'Warm',
      points: 10,
      color: '#38bdf8',
      heatLevel: clamped,
      overheated: false,
    };
  }
  if (dist <= cfg.tepidDist) {
    return {
      grade: 'tepid',
      label: clamped < 0.5 ? 'Lukewarm' : 'Scorching',
      points: 4,
      color: '#cbd5e1',
      heatLevel: clamped,
      overheated: false,
    };
  }
  return {
    grade: 'cold',
    label: clamped < 0.5 ? 'Too Cold' : 'Near Melt!',
    points: 0,
    color: '#f87171',
    heatLevel: clamped,
    overheated: false,
  };
}

export function computeSludgeSalvage(
  selectedInputs: Array<OreId | CrucibleIngredient>,
  alloysLookup: ForgedAlloy[] = [],
  idPrefix = `sludge_${Date.now()}`,
): ForgedAlloy[] {
  const normalized: CrucibleIngredient[] =
    selectedInputs.length > 0
      ? selectedInputs.slice(0, MAX_FORGE_ORES).map((entry) =>
          typeof entry === 'string' ? { kind: 'ore', oreId: entry } : entry,
        )
      : [{ kind: 'ore', oreId: 'copper' }];

  const alloyMap = new Map(alloysLookup.map((a) => [a.id, a]));
  const orePool: OreId[] = [];
  let totalInputPower = 0;

  for (const ing of normalized) {
    if (ing.kind === 'ore') {
      if (!ORES[ing.oreId].isFuel) {
        orePool.push(ing.oreId);
        totalInputPower += ORES[ing.oreId].forgePower;
      }
    } else {
      const alloy = alloyMap.get(ing.alloyId);
      if (alloy) {
        totalInputPower += alloy.forgePower;
        for (const comp of alloy.components) {
          if (!ORES[comp].isFuel) {
            orePool.push(comp);
          }
        }
      }
    }
  }

  if (orePool.length === 0) {
    orePool.push('copper');
    totalInputPower = ORES.copper.forgePower;
  }

  // Return 1 alloy for 1 input, 2 alloys for 2-3 inputs, 3 alloys for 4-5 inputs
  const salvageCount = normalized.length <= 1 ? 1 : normalized.length <= 3 ? 2 : 3;
  const totalSalvagePower = Math.max(3, Math.round(totalInputPower * 0.58));
  const basePerAlloy = Math.max(2, Math.floor(totalSalvagePower / salvageCount));
  let remainderPower = Math.max(0, totalSalvagePower - basePerAlloy * salvageCount);

  const salvaged: ForgedAlloy[] = [];
  for (let i = 0; i < salvageCount; i++) {
    const comp0 = orePool[(i * 3) % orePool.length];
    const comp1 = orePool[(i * 3 + 1) % orePool.length];
    const comp2 = orePool[(i * 3 + 2) % orePool.length];
    const trio: [OreId, OreId, OreId] = [comp0, comp1, comp2];

    let maxTier = 1;
    let bestOre = trio[0];
    let topRarity: OreRarity = 'common';
    let topRank = 0;
    for (const id of trio) {
      const def = ORES[id];
      if (def.forgeTier > maxTier) maxTier = def.forgeTier;
      if (def.forgePower > ORES[bestOre].forgePower) bestOre = id;
      if (!def.isFuel && def.rarity !== 'fuel') {
        const rank = RARITY_META[def.rarity].rank;
        if (rank > topRank) {
          topRank = rank;
          topRarity = def.rarity;
        }
      }
    }

    const extra = remainderPower > 0 ? 1 : 0;
    if (remainderPower > 0) remainderPower -= 1;

    const cleanName = buildAlloyName(trio).replace(/ (Alloy|Ingot)$/i, '');
    salvaged.push({
      id: `${idPrefix}_${i + 1}_${Math.floor(Math.random() * 1000)}`,
      name: `Sludge ${cleanName} Alloy`,
      rarity: topRarity,
      components: trio,
      forgePower: basePerAlloy + extra,
      forgeTier: maxTier,
      color: ORES[bestOre].color,
      highlight: ORES[bestOre].highlight,
    });
  }

  return salvaged;
}

export function evaluateForgeStrike(
  position: number,
  autoGodHit = false,
  hammerLevel = 1,
): ForgeStrikeResult {
  if (autoGodHit) {
    return {
      grade: 'god',
      label: 'God Hit!',
      points: 10,
      color: '#fef08a',
      position: 0,
    };
  }

  const cfg = getHammerForgiveness(hammerLevel);
  const clamped = Math.max(-1, Math.min(1, position));
  const abs = Math.abs(clamped);

  if (abs <= cfg.godAbs) {
    return {
      grade: 'god',
      label: 'God Hit!',
      points: 10,
      color: '#fef08a',
      position: clamped,
    };
  }
  if (abs <= cfg.perfectAbs) {
    return {
      grade: 'perfect',
      label: 'Perfect',
      points: 5,
      color: '#fbbf24',
      position: clamped,
    };
  }
  if (abs <= cfg.greatAbs) {
    return {
      grade: 'great',
      label: 'Great',
      points: 3,
      color: '#4ade80',
      position: clamped,
    };
  }
  if (abs <= cfg.goodAbs) {
    return {
      grade: 'good',
      label: 'Good',
      points: 1,
      color: '#38bdf8',
      position: clamped,
    };
  }
  if (abs <= cfg.okAbs) {
    return {
      grade: 'ok',
      label: 'Ok',
      points: 0,
      color: '#cbd5e1',
      position: clamped,
    };
  }
  return {
    grade: 'bad',
    label: 'Bad',
    points: -1,
    color: '#f87171',
    position: clamped,
  };
}

export interface StrikeFxConfig {
  smokeCount: number;
  sparkCount: number;
  slowMotionMs: number;
  slowMotionScale: number;
  holyLight: boolean;
  finishDelayMs: number;
}

export function getStrikeFxConfig(grade: ForgeHitGrade): StrikeFxConfig {
  switch (grade) {
    case 'bad':
      return {
        smokeCount: 12,
        sparkCount: 0,
        slowMotionMs: 0,
        slowMotionScale: 1,
        holyLight: false,
        finishDelayMs: 560,
      };
    case 'ok':
      return {
        smokeCount: 0,
        sparkCount: 0,
        slowMotionMs: 0,
        slowMotionScale: 1,
        holyLight: false,
        finishDelayMs: 460,
      };
    case 'good':
      return {
        smokeCount: 0,
        sparkCount: 10,
        slowMotionMs: 0,
        slowMotionScale: 1,
        holyLight: false,
        finishDelayMs: 520,
      };
    case 'great':
      return {
        smokeCount: 0,
        sparkCount: 26,
        slowMotionMs: 0,
        slowMotionScale: 1,
        holyLight: false,
        finishDelayMs: 580,
      };
    case 'perfect':
      return {
        smokeCount: 0,
        sparkCount: 60,
        slowMotionMs: 480,
        slowMotionScale: 0.16,
        holyLight: false,
        finishDelayMs: 920,
      };
    case 'god':
      return {
        smokeCount: 0,
        sparkCount: 52,
        slowMotionMs: 580,
        slowMotionScale: 0.16,
        holyLight: true,
        finishDelayMs: 980,
      };
  }
}

export function getQualityLabel(qualityPoints: number, isCosmic = false): string {
  if (isCosmic) return 'Cosmic';
  if (qualityPoints < 0) return 'Botched';
  if (qualityPoints >= 92) return 'Godforged';
  if (qualityPoints >= 78) return 'Mythic';
  if (qualityPoints >= 62) return 'Masterwork';
  if (qualityPoints >= 44) return 'Superior';
  if (qualityPoints >= 26) return 'Fine';
  if (qualityPoints >= 10) return 'Tempered';
  return 'Crude';
}

export const RIDICULOUS_BOTCHED_NAMES: Record<GearCategory, readonly string[]> = {
  weapon: [
    'Muddy Butter Knife',
    'Bent Spatula',
    'Soggy Breadstick',
    'Dented Tin Spoon',
    'Noodle Sabre',
    'Blunt Cheese Knife',
  ],
  pickaxe: [
    'Bent Soup Ladle',
    'Wobbly Backscratcher',
    'Dull Ice Cream Scoop',
    'Flattened Garden Spoon',
    'Crooked Salad Fork',
  ],
  armor: [
    'Cardboard Poncho',
    'Tin Foil Vest',
    'Hole-Riddled Potato Sack',
    'Damp Bathrobe',
    'Crumpled Pie Pan',
  ],
};

export function pickRidiculousBotchedName(
  category: GearCategory,
  materialName: string,
  qualityPoints: number,
  oreCount: number,
): string {
  const pool = RIDICULOUS_BOTCHED_NAMES[category];
  let hash = Math.abs(Math.round(qualityPoints)) * 17 + oreCount * 7;
  for (let i = 0; i < materialName.length; i++) {
    hash += materialName.charCodeAt(i) * (i + 3);
  }
  return pool[Math.abs(hash) % pool.length];
}

export const QUENCH_CANVAS_W = 520;
export const QUENCH_CANVAS_H = 230;
export const QUENCH_BARREL_X = 115;
export const QUENCH_BARREL_HALF_W = 44;
export const QUENCH_BARREL_RIM_Y = 148;
export const QUENCH_GROUND_Y = 188;
export const QUENCH_LAUNCH_X = 425;
export const QUENCH_LAUNCH_Y = 166;
export const QUENCH_GRAVITY = 520;
export const QUENCH_MAX_POINTS = 30;
export const QUENCH_DIRT_PENALTY = -5;
export const ORBIT_RETURN_CHANCE = 0.05;

export const QUENCH_BULLSEYE_ANGLE_RAD = 0.8;
export const QUENCH_BULLSEYE_SPEED = 413;

export interface QuenchAimState {
  angleRad: number;
  speed: number;
  vx: number;
  vy: number;
  wobbleOffset: number;
}

export interface QuenchProjectileState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  prevX: number;
  prevY: number;
  rotation: number;
}

export function getQuenchAimState(
  timeSec: number,
  autoBullseye = false,
): QuenchAimState {
  if (autoBullseye) {
    return {
      angleRad: QUENCH_BULLSEYE_ANGLE_RAD,
      speed: QUENCH_BULLSEYE_SPEED,
      vx: -Math.cos(QUENCH_BULLSEYE_ANGLE_RAD) * QUENCH_BULLSEYE_SPEED,
      vy: -Math.sin(QUENCH_BULLSEYE_ANGLE_RAD) * QUENCH_BULLSEYE_SPEED,
      wobbleOffset: 0,
    };
  }
  const sweep = Math.sin(timeSec * 1.25);
  const wobble = Math.sin(timeSec * 6.4) * 0.065 + Math.cos(timeSec * 10.2) * 0.035;
  const angleRad = 0.77 + sweep * 0.1 + wobble * 0.34;
  const speed = 410 + sweep * 94 + wobble * 34;
  return {
    angleRad,
    speed,
    vx: -Math.cos(angleRad) * speed,
    vy: -Math.sin(angleRad) * speed,
    wobbleOffset: wobble,
  };
}

export function evaluateQuenchBarrelHit(landingX: number): QuenchResult {
  const dist = Math.abs(landingX - QUENCH_BARREL_X);
  const ratio = Math.min(1, dist / QUENCH_BARREL_HALF_W);
  if (ratio <= 0.28) {
    return {
      outcome: 'barrel',
      label: 'Bullseye Quench!',
      points: QUENCH_MAX_POINTS,
      color: '#fef08a',
      landingX,
      accuracyRatio: ratio,
    };
  }
  if (ratio <= 0.56) {
    return {
      outcome: 'barrel',
      label: 'Clean Splash!',
      points: 22,
      color: '#4ade80',
      landingX,
      accuracyRatio: ratio,
    };
  }
  if (ratio <= 0.82) {
    return {
      outcome: 'barrel',
      label: 'Quenched',
      points: 15,
      color: '#38bdf8',
      landingX,
      accuracyRatio: ratio,
    };
  }
  return {
    outcome: 'barrel',
    label: 'Rim Splash',
    points: 8,
    color: '#fbbf24',
    landingX,
    accuracyRatio: ratio,
  };
}

export function evaluateQuenchDirtHit(landingX: number): QuenchResult {
  return {
    outcome: 'dirt',
    label: 'Landed in Dirt!',
    points: QUENCH_DIRT_PENALTY,
    color: '#f97316',
    landingX,
    accuracyRatio: 1,
  };
}

export function evaluateQuenchAtmosphere(exitX: number): QuenchResult {
  return {
    outcome: 'atmosphere',
    label: 'Blasted Into Orbit!',
    points: 0,
    color: '#f87171',
    landingX: exitX,
    accuracyRatio: 1,
  };
}

export function stepQuenchProjectile(
  state: QuenchProjectileState,
  dt: number,
): { next: QuenchProjectileState; result: QuenchResult | null } {
  const safeDt = Math.max(0, Math.min(0.05, dt));
  const prevX = state.x;
  const prevY = state.y;
  const nextVy = state.vy + QUENCH_GRAVITY * safeDt;
  const nextX = prevX + state.vx * safeDt;
  const nextY = prevY + nextVy * safeDt;
  const next: QuenchProjectileState = {
    x: nextX,
    y: nextY,
    vx: state.vx,
    vy: nextVy,
    prevX,
    prevY,
    rotation: state.rotation + 7.5 * safeDt,
  };

  if (nextX < -18 || nextX > QUENCH_CANVAS_W + 18 || (nextY < -14 && nextVy < -25)) {
    const clampedExitX = Math.max(24, Math.min(QUENCH_CANVAS_W - 24, nextX));
    return {
      next,
      result: evaluateQuenchAtmosphere(clampedExitX),
    };
  }

  if (nextVy > 0 && prevY <= QUENCH_BARREL_RIM_Y && nextY >= QUENCH_BARREL_RIM_Y) {
    const frac = nextY === prevY ? 1 : (QUENCH_BARREL_RIM_Y - prevY) / (nextY - prevY);
    const crossX = prevX + (nextX - prevX) * frac;
    if (Math.abs(crossX - QUENCH_BARREL_X) <= QUENCH_BARREL_HALF_W) {
      return {
        next: { ...next, x: crossX, y: QUENCH_BARREL_RIM_Y + 4 },
        result: evaluateQuenchBarrelHit(crossX),
      };
    }
  }

  if (nextY >= QUENCH_GROUND_Y) {
    const landingX =
      Math.abs(nextX - QUENCH_BARREL_X) < QUENCH_BARREL_HALF_W
        ? nextX < QUENCH_BARREL_X
          ? QUENCH_BARREL_X - QUENCH_BARREL_HALF_W - 8
          : QUENCH_BARREL_X + QUENCH_BARREL_HALF_W + 8
        : nextX;
    if (landingX < 18 || landingX > QUENCH_CANVAS_W - 18) {
      return {
        next,
        result: evaluateQuenchAtmosphere(Math.max(24, Math.min(QUENCH_CANVAS_W - 24, landingX))),
      };
    }
    return {
      next: { ...next, x: landingX, y: QUENCH_GROUND_Y },
      result: evaluateQuenchDirtHit(landingX),
    };
  }

  return { next, result: null };
}

export const MAX_SAVE_SLOTS = 3;

export interface StoredSaveSlot<T = unknown> {
  id: string;
  name: string;
  savedAt: number;
  maxDepthReached: number;
  gold: number;
  itemsForged: number;
  weaponName: string;
  data: T;
}

export function normalizeSaveSlotName(
  rawName: string,
  fallback = 'Smithy Save',
): string {
  const cleaned = rawName.replace(/\s+/g, ' ').trim().slice(0, 28);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function upsertSaveSlot<T>(
  slots: readonly StoredSaveSlot<T>[],
  newSlot: StoredSaveSlot<T>,
  replaceSlotId?: string,
): StoredSaveSlot<T>[] {
  const cleanSlot: StoredSaveSlot<T> = {
    ...newSlot,
    name: normalizeSaveSlotName(
      newSlot.name,
      `Depth ${Math.max(1, newSlot.maxDepthReached)} Smithy`,
    ),
  };
  if (replaceSlotId) {
    const idx = slots.findIndex((s) => s.id === replaceSlotId);
    if (idx !== -1) {
      return slots.map((s, i) => (i === idx ? cleanSlot : s));
    }
  }
  if (slots.length < MAX_SAVE_SLOTS) {
    return [cleanSlot, ...slots];
  }
  let oldestIdx = 0;
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].savedAt < slots[oldestIdx].savedAt) {
      oldestIdx = i;
    }
  }
  return slots.map((s, i) => (i === oldestIdx ? cleanSlot : s));
}

export function renameSaveSlot<T>(
  slots: readonly StoredSaveSlot<T>[],
  slotId: string,
  newName: string,
): StoredSaveSlot<T>[] {
  const trimmed = newName.replace(/\s+/g, ' ').trim().slice(0, 28);
  if (!trimmed) return [...slots];
  return slots.map((s) => (s.id === slotId ? { ...s, name: trimmed } : s));
}

export function deleteSaveSlot<T>(
  slots: readonly StoredSaveSlot<T>[],
  slotId: string,
): StoredSaveSlot<T>[] {
  return slots.filter((s) => s.id !== slotId);
}

export interface RedeemCodeContext {
  gems?: SocketGem[];
  essences?: number;
  maxDepthReached?: number;
  weapon?: ForgedGearItem;
  pickaxe?: ForgedGearItem;
  armor?: ForgedGearItem;
  backpackGear?: ForgedGearItem[];
}

export interface RedeemCodeResult {
  ok: boolean;
  code: string;
  nextStash: OreInventory;
  nextSettings: GameSettings;
  nextGems: SocketGem[];
  nextEssences: number;
  nextMaxDepthReached: number;
  nextWeapon?: ForgedGearItem;
  nextPickaxe?: ForgedGearItem;
  nextArmor?: ForgedGearItem;
  isMasterGrant?: boolean;
  unlockAllRaces?: boolean;
  message: string;
}

export function createMasterWeapon(
  targetType: WeaponType,
  equippedWeapon?: ForgedGearItem,
  backpackGear: readonly ForgedGearItem[] = [],
): ForgedGearItem {
  const candidates: ForgedGearItem[] = [];
  if (equippedWeapon && equippedWeapon.category === 'weapon') {
    candidates.push(equippedWeapon);
  }
  for (const item of backpackGear) {
    if (item && item.category === 'weapon') {
      candidates.push(item);
    }
  }

  const sameType = candidates.filter((w) => getWeaponType(w) === targetType);
  const pool = sameType.length > 0 ? sameType : candidates;
  const pickBest = (list: ForgedGearItem[]): ForgedGearItem | null => {
    if (list.length === 0) return null;
    return [...list].sort((a, b) => {
      if (b.damage !== a.damage) return b.damage - a.damage;
      return (b.qualityPoints ?? 0) - (a.qualityPoints ?? 0);
    })[0];
  };

  const base = pickBest(pool) ?? computeForgedItem('weapon', ['iron'], 40, [], targetType);
  const baseType = getWeaponType(base);
  const baseCfg = WEAPON_TYPE_STATS[baseType];
  const targetCfg = WEAPON_TYPE_STATS[targetType];

  // Exact copy when matching best weapon of that type; proportional scale if borrowing from another weapon type.
  const scaledDamage =
    baseType === targetType
      ? base.damage
      : Math.max(1, Math.round((base.damage / baseCfg.damageMult) * targetCfg.damageMult));

  const cleanMat =
    (base.materialName || 'Forged').replace(/^(Master|Cosmic|Celestial)\s+/gi, '').trim() || 'Forged';
  const maxDur = getGearMaxDurability(base);

  return {
    ...base,
    id: `master_${targetType}_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    category: 'weapon',
    weaponType: targetType,
    name: `Master ${cleanMat} ${targetCfg.noun}`,
    qualityLabel: base.isCelestial ? 'Master · Celestial' : base.isCosmic ? 'Master · Cosmic' : 'Master',
    isStarter: false,
    isMaster: true,
    damage: scaledDamage,
    range: targetCfg.range,
    cooldown: targetCfg.cooldown,
    durability: maxDur,
    maxDurability: maxDur,
  };
}

/**
 * Code MASTER: Hybrid Sword based on your best weapon with:
 * - Range, arc, and damage of a Great Axe
 * - Attack speed/swing duration/cooldown of a Dagger
 * - Blink Slash ability of a Katana
 * - Master trait (0 ability CD + 0 roll CD)
 */
export function createHybridMasterSword(
  equippedWeapon?: ForgedGearItem,
  backpackGear: readonly ForgedGearItem[] = [],
): ForgedGearItem {
  const candidates: ForgedGearItem[] = [];
  if (equippedWeapon && equippedWeapon.category === 'weapon') candidates.push(equippedWeapon);
  for (const item of backpackGear) {
    if (item && item.category === 'weapon') candidates.push(item);
  }
  const best =
    candidates.length > 0
      ? [...candidates].sort((a, b) => {
          if (b.damage !== a.damage) return b.damage - a.damage;
          return (b.qualityPoints ?? 0) - (a.qualityPoints ?? 0);
        })[0]
      : computeForgedItem('weapon', ['iron'], 40, [], 'sword');

  const bestType = getWeaponType(best);
  const bestCfg = WEAPON_TYPE_STATS[bestType];
  const axeCfg = WEAPON_TYPE_STATS.greataxe;
  const daggerCfg = WEAPON_TYPE_STATS.dagger;
  const axeDamage = Math.max(
    best.damage,
    Math.round((best.damage / bestCfg.damageMult) * axeCfg.damageMult),
  );
  const cleanMat =
    (best.materialName || 'Forged').replace(/^(Master|Cosmic|Celestial)\s+/gi, '').trim() || 'Forged';
  const maxDur = getGearMaxDurability(best);

  return {
    ...best,
    id: `master_hybrid_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    category: 'weapon',
    weaponType: 'master',
    abilityWeaponType: 'katana',
    customArcHalf: axeCfg.arcHalf,
    customSwingDuration: daggerCfg.swingDuration,
    name: `Master ${cleanMat} Omniblade`,
    qualityLabel: 'Master · Hybrid',
    isStarter: false,
    isMaster: true,
    damage: axeDamage,
    range: axeCfg.range,
    cooldown: daggerCfg.cooldown,
    durability: maxDur,
    maxDurability: maxDur,
  };
}

/**
 * Code MASTERP: Copy of your best pickaxe with Master trait (0 Fortune CD) and 10x ore drop rate.
 */
export function createMasterPickaxe(
  equippedPickaxe?: ForgedGearItem,
  backpackGear: readonly ForgedGearItem[] = [],
): ForgedGearItem {
  const candidates: ForgedGearItem[] = [];
  if (equippedPickaxe && equippedPickaxe.category === 'pickaxe') candidates.push(equippedPickaxe);
  for (const item of backpackGear) {
    if (item && item.category === 'pickaxe') candidates.push(item);
  }
  const best =
    candidates.length > 0
      ? [...candidates].sort((a, b) => {
          if (b.minePower !== a.minePower) return b.minePower - a.minePower;
          return (b.unlockTier ?? 1) - (a.unlockTier ?? 1);
        })[0]
      : computeForgedItem('pickaxe', ['iron'], 40, []);
  const cleanMat =
    (best.materialName || 'Forged').replace(/^(Master|Cosmic|Celestial)\s+/gi, '').trim() || 'Forged';
  const maxDur = Math.max(getGearMaxDurability(best), 180);

  return {
    ...best,
    id: `master_pick_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    category: 'pickaxe',
    name: `Master ${cleanMat} Pickaxe`,
    qualityLabel: 'Master · 10×',
    isStarter: false,
    isMaster: true,
    dropRateMult: 10,
    durability: maxDur,
    maxDurability: maxDur,
  };
}

export function computeGravityClusterPoint(
  playerX: number,
  playerY: number,
  aimAngle: number,
  weaponRange: number,
): { x: number; y: number } {
  // Always pull monsters in front of the weapon (never directly onto the player's hitbox)
  const standOff = Math.max(46, Math.round(weaponRange * 0.85));
  return {
    x: playerX + Math.cos(aimAngle) * standOff,
    y: playerY + Math.sin(aimAngle) * standOff,
  };
}

export function redeemSecretCode(
  rawCode: string,
  stash: OreInventory,
  settings: GameSettings,
  context: RedeemCodeContext = {},
): RedeemCodeResult {
  const code = rawCode.trim().toUpperCase();
  const baseGems = context.gems ? [...context.gems] : [];
  const baseEssences = Math.max(0, context.essences ?? 0);
  const baseMaxDepth = Math.max(1, Math.min(MAX_CAVE_DEPTH, context.maxDepthReached ?? 1));

  if (!code) {
    return {
      ok: false,
      code: '',
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Enter a code before redeeming.',
    };
  }

  if (code === 'ALLMINE') {
    const nextStash = { ...stash };
    for (const id of ORE_ORDER) {
      nextStash[id] = (nextStash[id] ?? 0) + 99;
    }
    return {
      ok: true,
      code,
      nextStash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code ALLMINE redeemed: +99 of every ore added to your Smithy Chest!',
    };
  }

  if (code === 'SMACK') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, autoGodHit: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code SMACK activated: Every hammer strike is now an automatic God Hit!',
    };
  }

  if (code === 'BURN') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, autoWhiteHot: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code BURN activated: Forging heat automatically holds at White-Hot (+40)!',
    };
  }

  if (code === 'SPLASH') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, autoBullseyeQuench: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code SPLASH activated: Quench throws automatically hit Barrel Bullseye (+30)!',
    };
  }

  if (code === 'HARD') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, unbreakableGear: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code HARD activated: All weapons, pickaxes, and armor never lose durability!',
    };
  }

  if (code === 'COSMIC') {
    const nextWeapon = context.weapon ? makeCosmicGear(context.weapon) : undefined;
    const nextPickaxe = context.pickaxe ? makeCosmicGear(context.pickaxe) : undefined;
    const nextArmor = context.armor ? makeCosmicGear(context.armor) : undefined;
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      nextWeapon,
      nextPickaxe,
      nextArmor,
      message:
        'Code COSMIC activated: All currently equipped gear infused with Cosmic power (100 quality, +20% all stats, Unbreakable)!',
    };
  }

  if (code === 'GRAVITY') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, guaranteedOrbitReturn: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code GRAVITY activated: Lost-in-orbit gear now returns 100% of the time!',
    };
  }

  if (code === 'SANTA') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: { ...settings, santaTheme: true },
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code SANTA activated: Let it snow! All monsters are now wearing Christmas hats!',
    };
  }

  if (code === 'DEEP') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: MAX_CAVE_DEPTH,
      message: `Code DEEP redeemed: Depths 1–${MAX_CAVE_DEPTH}, Furnace, and Gem Infusion unlocked!`,
    };
  }

  if (code === 'BLING') {
    const stamp = Date.now();
    const giftedGems: SocketGem[] = [];
    GEM_ORDER.forEach((gemType, idx) => {
      giftedGems.push({
        id: `bling_${gemType}_1_${stamp}_${idx}`,
        type: gemType,
        level: 1,
      });
      giftedGems.push({
        id: `bling_${gemType}_evo_${stamp}_${idx}`,
        type: gemType,
        level: MAX_GEM_LEVEL,
        evolved: true,
      });
    });
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: [...baseGems, ...giftedGems],
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      message:
        `Code BLING redeemed: Added all ${GEM_ORDER.length} base gems and all ${GEM_ORDER.length} evolved gems to your Gem Pedestal!`,
    };
  }

  const upgradeToCelestial = (item: ForgedGearItem): ForgedGearItem => {
    if (item.isCelestial) return { ...item };
    const prevMult = item.isCosmic ? COSMIC_STAT_MULT : 1;
    const scale = (v: number | undefined): number =>
      !v || v <= 0 ? 0 : Math.round((v / prevMult) * 1.5);
    const baseName = item.name.replace(/^(?:Cosmic|Celestial)\s+/i, '').trim() || 'Relic';
    const maxDur = Math.max(Math.round(item.maxDurability ?? 120), 180);
    const baseDr = item.category === 'armor' ? Math.max(0, item.damageReduction ?? 0.06) : 0;
    const nextDr =
      item.category === 'armor'
        ? Math.min(0.78, Number(((baseDr / prevMult) * 1.5).toFixed(3)))
        : 0;
    const nextLight =
      item.category === 'armor'
        ? Math.min(450, Math.round((Math.max(item.lightRadius, 150) / prevMult) * 1.5))
        : item.lightRadius;
    const nextMaxOxygen =
      item.isSpaceArmor && item.maxOxygen
        ? Math.max(15, Math.round((item.maxOxygen / prevMult) * 1.5))
        : item.maxOxygen;
    const nextMineCooldown =
      item.category === 'pickaxe'
        ? Math.max(0.11, Number(((item.mineCooldown * prevMult) / 1.5).toFixed(3)))
        : item.mineCooldown;
    return {
      ...item,
      name: `Celestial ${baseName}`,
      qualityLabel: 'Celestial',
      isStarter: false,
      isCosmic: true,
      isCelestial: true,
      durability: maxDur,
      maxDurability: maxDur,
      damage: item.category === 'weapon' ? scale(item.damage) : item.damage,
      minePower: item.category === 'pickaxe' ? scale(item.minePower) : item.minePower,
      mineCooldown: nextMineCooldown,
      maxHp: item.category === 'armor' ? scale(item.maxHp) : item.maxHp,
      damageReduction: nextDr,
      lightRadius: nextLight,
      ...(nextMaxOxygen !== undefined ? { maxOxygen: nextMaxOxygen } : {}),
    };
  };

  if (code === 'CELESTIAL') {
    const nextWeapon = context.weapon ? upgradeToCelestial(context.weapon) : undefined;
    const nextPickaxe = context.pickaxe ? upgradeToCelestial(context.pickaxe) : undefined;
    const nextArmor = context.armor ? upgradeToCelestial(context.armor) : undefined;
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      nextWeapon,
      nextPickaxe,
      nextArmor,
      message:
        'Code CELESTIAL activated: All equipped gear ascended to Celestial (+50% stats, halved ability CD, Unbreakable)!',
    };
  }

  if (code === 'MASTER') {
    const masterSword = createHybridMasterSword(context.weapon, context.backpackGear);
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      nextWeapon: masterSword,
      isMasterGrant: true,
      message: `Code MASTER redeemed: Forged ${masterSword.name} (Great Axe dmg/range · Dagger speed · Katana blink · ZERO cooldowns)!`,
    };
  }

  if (code === 'MASTERP') {
    const masterPick = createMasterPickaxe(context.pickaxe, context.backpackGear);
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      nextPickaxe: masterPick,
      isMasterGrant: true,
      message: `Code MASTERP redeemed: Forged ${masterPick.name} (10× ore drops · ZERO Fortune cooldown)!`,
    };
  }

  const MASTER_CODE_MAP: Record<string, WeaponType> = {
    MASTERS: 'sword',
    MASTERG: 'greataxe',
    MASTERK: 'katana',
    MASTERD: 'dagger',
  };
  const masterType = MASTER_CODE_MAP[code];
  if (masterType) {
    const masterWeapon = createMasterWeapon(masterType, context.weapon, context.backpackGear);
    const label = WEAPON_TYPE_STATS[masterType].label;
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      nextWeapon: masterWeapon,
      isMasterGrant: true,
      message: `Code ${code} redeemed: Forged ${masterWeapon.name} (Master ${label} · ZERO ability & roll cooldown)!`,
    };
  }

  if (code === 'GHOSTY') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences + 999,
      nextMaxDepthReached: baseMaxDepth,
      message: 'Code GHOSTY redeemed: +999 Monster Essences added!',
    };
  }

  if (code === 'RUN') {
    return {
      ok: true,
      code,
      nextStash: stash,
      nextSettings: settings,
      nextGems: baseGems,
      nextEssences: baseEssences,
      nextMaxDepthReached: baseMaxDepth,
      unlockAllRaces: true,
      message: 'Code RUN redeemed: Every single race unlocked! Equip up to 3 at the Race Altar!',
    };
  }

  return {
    ok: false,
    code,
    nextStash: stash,
    nextSettings: settings,
    nextGems: baseGems,
    nextEssences: baseEssences,
    nextMaxDepthReached: baseMaxDepth,
    message: `Unknown code "${code}".`,
  };
}

export const RARITY_OXYGEN_BONUS: Record<string, number> = {
  common: 0,
  uncommon: 6,
  rare: 14,
  epic: 24,
  legendary: 38,
  mythical: 58,
  celestial: 85,
};

export function computeSpaceArmorOxygen(
  rarity: string,
  quality: number,
  powerScore: number,
  isCosmic = false,
  isCelestial = false,
): number {
  const base = 18;
  const rarityBonus = RARITY_OXYGEN_BONUS[rarity] ?? 0;
  const qualityBonus = Math.round((Math.max(0, Math.min(100, quality)) / 100) * 28);
  const powerBonus = Math.round(Math.max(0, powerScore - 10) * 0.42);
  let total = base + rarityBonus + qualityBonus + powerBonus;
  if (isCelestial) total = Math.round(total * 1.5);
  else if (isCosmic) total = Math.round(total * COSMIC_STAT_MULT);
  return Math.max(15, total);
}

export function computeForgedItem(
  category: GearCategory,
  selectedInputs: Array<OreId | CrucibleIngredient>,
  qualityPoints: number,
  alloysLookup: ForgedAlloy[] = [],
  weaponType: WeaponType = 'sword',
  isSpaceArmor = false,
): ForgedGearItem {
  const normalized: CrucibleIngredient[] =
    selectedInputs.length > 0
      ? selectedInputs.slice(0, MAX_FORGE_ORES).map((entry) =>
          typeof entry === 'string' ? { kind: 'ore', oreId: entry } : entry,
        )
      : [{ kind: 'ore', oreId: 'copper' }];

  const alloyMap = new Map(alloysLookup.map((a) => [a.id, a]));

  let totalPower = 0;
  let maxUnlockTier = 1;
  let slotUnits = 0;

  let domLabel = 'Copper';
  let domColor = ORES.copper.color;
  let domHighlight = ORES.copper.highlight;
  let bestScore = -1;

  const oreFreq: Partial<Record<OreId, number>> = {};
  for (const ing of normalized) {
    if (ing.kind === 'ore') {
      oreFreq[ing.oreId] = (oreFreq[ing.oreId] ?? 0) + 1;
    }
  }

  for (const ing of normalized) {
    if (ing.kind === 'ore') {
      const def = ORES[ing.oreId];
      totalPower += def.forgePower;
      if (def.forgeTier > maxUnlockTier) maxUnlockTier = def.forgeTier;
      slotUnits += 1;

      const count = oreFreq[ing.oreId] ?? 0;
      const score = count * 100 + def.forgePower;
      if (score > bestScore && !def.isFuel) {
        bestScore = score;
        domLabel = def.shortName;
        domColor = def.color;
        domHighlight = def.highlight;
      }
    } else {
      const alloy = alloyMap.get(ing.alloyId);
      if (alloy) {
        totalPower += alloy.forgePower;
        if (alloy.forgeTier > maxUnlockTier) maxUnlockTier = alloy.forgeTier;
        slotUnits += 1.5;
        const score = 200 + alloy.forgePower;
        if (score > bestScore) {
          bestScore = score;
          domLabel = alloy.name.replace(/ (Alloy|Ingot)$/i, '');
          domColor = alloy.color;
          domHighlight = alloy.highlight;
        }
      }
    }
  }

  const qualityLabel = getQualityLabel(qualityPoints);
  // Scaled across the full 100-point forge cap (+0.42%/pt -> max 1.42x at 100 pts) so bosses stay challenging
  const qualityMult = Math.max(0.72, 1 + qualityPoints * 0.0042);

  const wtCfg = WEAPON_TYPE_STATS[weaponType];
  const spaceArmorActive = category === 'armor' && isSpaceArmor;
  const templateNoun =
    category === 'weapon'
      ? wtCfg.noun
      : category === 'pickaxe'
        ? 'Pickaxe'
        : spaceArmorActive
          ? 'Spacesuit'
          : 'Mail';
  const name =
    qualityPoints < 0
      ? pickRidiculousBotchedName(category, domLabel, qualityPoints, normalized.length)
      : `${qualityLabel} ${domLabel} ${templateNoun}`;

  // Range and attack speed depend strictly on weapon type, NOT quality or slot count.
  const damage =
    category === 'weapon'
      ? Math.max(12, Math.round((10 + totalPower * 0.62) * qualityMult * wtCfg.damageMult))
      : 0;
  const range = category === 'weapon' ? wtCfg.range : 48;
  const knockback = 0;
  const cooldown = category === 'weapon' ? wtCfg.cooldown : 0.34;

  const minePower =
    category === 'pickaxe'
      ? Math.max(9, Math.round((8 + totalPower * 0.52) * qualityMult))
      : 0;
  const mineCooldown =
    category === 'pickaxe'
      ? Math.max(0.16, Number((0.34 - Math.min(0.08, slotUnits * 0.012) - Math.max(0, qualityPoints) * 0.0005).toFixed(3)))
      : 0.34;

  // Armor balances lower maxHp with meaningful damage reduction.
  const maxHp =
    category === 'armor'
      ? Math.max(70, Math.round((70 + totalPower * 0.92) * (1 + Math.max(-8, qualityPoints) * 0.0042)))
      : 0;
  const damageReduction =
    category === 'armor'
      ? Math.min(
          MAX_ARMOR_DR,
          Number((0.06 + (totalPower / 290) * 0.44 + Math.max(0, qualityPoints) * 0.0005).toFixed(3)),
        )
      : 0;
  const lightRadius =
    category === 'armor'
      ? Math.min(325, Math.round(150 + totalPower * 0.6 + Math.max(0, qualityPoints) * 0.38))
      : 0;

  const maxDurability = Math.max(
    36,
    Math.round(45 + maxUnlockTier * 14 + slotUnits * 4 + Math.max(0, qualityPoints) * 0.45),
  );

  let highestRarity: string = 'common';
  let highestRank = -1;
  for (const ing of normalized) {
    if (ing.kind === 'ore') {
      const r = ORES[ing.oreId]?.rarity ?? 'common';
      const rank = RARITY_META[r]?.rank ?? 0;
      if (rank > highestRank) {
        highestRank = rank;
        highestRarity = r;
      }
    }
  }
  const maxOxygen = spaceArmorActive
    ? computeSpaceArmorOxygen(highestRarity, qualityPoints, totalPower)
    : 0;

  return {
    id: `gear_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    category,
    ...(category === 'weapon' ? { weaponType } : {}),
    ...(spaceArmorActive ? { isSpaceArmor: true, maxOxygen } : {}),
    name,
    materialName: domLabel,
    qualityLabel,
    qualityPoints,
    oreCount: normalized.length,
    unlockTier: maxUnlockTier,
    color: domColor,
    accentColor: domHighlight,
    durability: maxDurability,
    maxDurability,
    isStarter: false,
    damage,
    range,
    knockback,
    cooldown,
    minePower,
    mineCooldown,
    maxHp,
    damageReduction,
    lightRadius,
  };
}

export function makeCosmicGear(item: ForgedGearItem): ForgedGearItem {
  // Guard against double-stacking or downgrading Celestial (+50%) back to Cosmic (+20%).
  if (item.isCelestial || item.isCosmic) {
    return { ...item };
  }

  const prevQualityMult = Math.max(0.72, 1 + (item.qualityPoints ?? 0) * 0.0042);
  const cosmicMult = 1 + FORGE_MAX_QUALITY_POINTS * 0.0042; // 1.42x (100 quality points)
  const scaleFactor = (cosmicMult / prevQualityMult) * COSMIC_STAT_MULT;

  const wt = getWeaponType(item);
  const wtCfg = WEAPON_TYPE_STATS[wt];
  const templateNoun =
    item.category === 'weapon'
      ? wtCfg.noun
      : item.category === 'pickaxe'
        ? 'Pickaxe'
        : item.isSpaceArmor
          ? 'Spacesuit'
          : 'Mail';
  const cleanMat = (item.materialName || 'Starsteel').replace(/^(?:Cosmic|Celestial)\s+/i, '').trim() || 'Starsteel';
  const cosmicName = `Cosmic ${cleanMat} ${templateNoun}`;

  const curMaxDur = getGearMaxDurability(item);
  const boostedMaxDur = Math.max(curMaxDur, 120);
  const baseDr = item.category === 'armor' ? Math.max(0, item.damageReduction ?? 0.06) : 0;

  return {
    ...item,
    ...(item.category === 'weapon' ? { weaponType: wt } : {}),
    id: item.id || `cosmic_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    name: cosmicName,
    qualityLabel: 'Cosmic',
    qualityPoints: FORGE_MAX_QUALITY_POINTS,
    isStarter: false,
    isCosmic: true,
    durability: boostedMaxDur,
    maxDurability: boostedMaxDur,
    damage:
      item.category === 'weapon'
        ? Math.max(Math.round(item.damage * COSMIC_STAT_MULT), Math.round(item.damage * scaleFactor))
        : item.damage,
    range: item.category === 'weapon' ? wtCfg.range : item.range,
    cooldown: item.category === 'weapon' ? wtCfg.cooldown : item.cooldown,
    minePower:
      item.category === 'pickaxe'
        ? Math.max(Math.round(item.minePower * COSMIC_STAT_MULT), Math.round(item.minePower * scaleFactor))
        : item.minePower,
    mineCooldown:
      item.category === 'pickaxe'
        ? Math.max(
            0.14,
            Number(
              (
                Math.min(
                  item.mineCooldown,
                  item.mineCooldown - Math.max(0, FORGE_MAX_QUALITY_POINTS - (item.qualityPoints ?? 0)) * 0.0005,
                ) / COSMIC_STAT_MULT
              ).toFixed(3),
            ),
          )
        : item.mineCooldown,
    maxHp:
      item.category === 'armor'
        ? Math.max(Math.round(item.maxHp * COSMIC_STAT_MULT), Math.round(item.maxHp * scaleFactor))
        : item.maxHp,
    damageReduction:
      item.category === 'armor'
        ? Math.min(0.66, Number((baseDr * COSMIC_STAT_MULT).toFixed(3)))
        : 0,
    lightRadius:
      item.category === 'armor'
        ? Math.min(390, Math.round(Math.max(item.lightRadius, item.lightRadius + 20) * COSMIC_STAT_MULT))
        : item.lightRadius,
    ...(item.isSpaceArmor && item.maxOxygen
      ? { maxOxygen: Math.round(item.maxOxygen * COSMIC_STAT_MULT) }
      : {}),
  };
}

export function rollOrbitMeteorDrop(
  orbitGear: readonly ForgedGearItem[],
  rng: () => number = Math.random,
  chance = ORBIT_RETURN_CHANCE,
  guaranteed = false,
): { droppedItem: ForgedGearItem | null; nextOrbitGear: ForgedGearItem[] } {
  if (orbitGear.length === 0) {
    return { droppedItem: null, nextOrbitGear: [] };
  }
  for (let i = 0; i < orbitGear.length; i++) {
    if (guaranteed || rng() < chance) {
      return {
        droppedItem: makeCosmicGear(orbitGear[i]),
        nextOrbitGear: orbitGear.filter((_, idx) => idx !== i),
      };
    }
  }
  return { droppedItem: null, nextOrbitGear: [...orbitGear] };
}

export function getGearMaxDurability(item: ForgedGearItem): number {
  return Math.max(1, Math.round(item.maxDurability ?? 60));
}

export function getGearDurability(item: ForgedGearItem): number {
  const maxDur = getGearMaxDurability(item);
  return Math.max(0, Math.min(maxDur, Math.round(item.durability ?? maxDur)));
}

export function getOreSellValue(oreId: OreId): number {
  const def = ORES[oreId];
  if (def.isFuel) return 3;
  switch (def.rarity) {
    case 'common':
      return Math.max(4, Math.round(def.forgePower * 0.65));
    case 'uncommon':
      return Math.max(9, Math.round(def.forgePower * 0.8));
    case 'rare':
      return Math.max(18, Math.round(def.forgePower * 0.95));
    case 'epic':
      return Math.max(32, Math.round(def.forgePower * 1.15));
    case 'legendary':
      return Math.max(58, Math.round(def.forgePower * 1.55));
    case 'mythical':
      return Math.max(105, Math.round(def.forgePower * 2.5));
    case 'celestial':
      return Math.max(210, Math.round(def.forgePower * 3.6));
    default:
      return 3;
  }
}

export function getGearBaseGoldValue(item: ForgedGearItem): number {
  if (item.isStarter) return 0;
  const statPower =
    item.category === 'weapon'
      ? item.damage * 0.95
      : item.category === 'pickaxe'
        ? item.minePower * 1.05
        : item.maxHp * 0.34 + (item.damageReduction ?? 0) * 180;
  const tierFactor = 1 + Math.max(0, (item.unlockTier || 1) - 1) * 0.35;
  const qualFactor = 1 + Math.max(0, item.qualityPoints || 0) * 0.008;
  return Math.max(8, Math.round((8 + statPower * 0.65 + (item.oreCount || 1) * 4) * tierFactor * qualFactor));
}

export function getGearSellValue(item: ForgedGearItem): number {
  if (item.isStarter) return 0;
  const dur = getGearDurability(item);
  const maxDur = getGearMaxDurability(item);
  if (dur <= 0) return 0;
  const baseVal = getGearBaseGoldValue(item);
  return Math.max(1, Math.round(baseVal * (dur / maxDur)));
}

export function consumeGearDurability(
  item: ForgedGearItem,
  amount = 1,
  unbreakable = false,
): { nextItem: ForgedGearItem | null; broke: boolean; remaining: number } {
  const maxDur = getGearMaxDurability(item);
  const curDur = getGearDurability(item);
  if (unbreakable || item.isCosmic || item.isCelestial) {
    return {
      nextItem: item,
      broke: false,
      remaining: curDur,
    };
  }
  const nextDur = Math.max(0, curDur - Math.max(0, amount));
  if (nextDur <= 0) {
    return { nextItem: null, broke: true, remaining: 0 };
  }
  return {
    nextItem: {
      ...item,
      durability: nextDur,
      maxDurability: maxDur,
    },
    broke: false,
    remaining: nextDur,
  };
}

export function sellOreFromStash(
  stash: OreInventory,
  gold: number,
  oreId: OreId,
  amount = 1,
): { nextStash: OreInventory; nextGold: number; soldCount: number; earned: number } | null {
  const have = stash[oreId] ?? 0;
  const sellAmt = Math.min(have, Math.max(1, Math.floor(amount)));
  if (sellAmt <= 0) return null;
  const earned = sellAmt * getOreSellValue(oreId);
  return {
    nextStash: {
      ...stash,
      [oreId]: have - sellAmt,
    },
    nextGold: gold + earned,
    soldCount: sellAmt,
    earned,
  };
}

export function sellGearFromBackpack(
  backpackGear: readonly ForgedGearItem[],
  gold: number,
  itemIndex: number,
): { nextBackpack: ForgedGearItem[]; nextGold: number; earned: number; soldItem: ForgedGearItem } | null {
  if (itemIndex < 0 || itemIndex >= backpackGear.length) return null;
  const target = backpackGear[itemIndex];
  const earned = getGearSellValue(target);
  if (earned <= 0) return null;
  return {
    nextBackpack: backpackGear.filter((_, idx) => idx !== itemIndex),
    nextGold: gold + earned,
    earned,
    soldItem: target,
  };
}

export function countLivingEnemies(
  enemies: readonly Pick<Enemy, 'hp' | 'state'>[],
): number {
  let count = 0;
  for (const e of enemies) {
    if (e.state !== 'ko' && e.hp > 0) {
      count += 1;
    }
  }
  return count;
}

export function canDescendCaveFloor(
  depth: number,
  enemies: readonly Pick<Enemy, 'hp' | 'state'>[],
  maxDepth = MAX_CAVE_DEPTH,
): boolean {
  return depth < maxDepth && countLivingEnemies(enemies) === 0;
}

export interface MiningHitResult {
  damage: number;
  effective: boolean;
  requiredTier: number;
}

export function getPickaxeOreDropRateBonus(pickaxe: ForgedGearItem): number {
  if (pickaxe.category !== 'pickaxe') return 0;
  // Starter pickaxe (unlockTier 1, minePower 11) gives 0% bonus; better forged tiers + minePower grant up to +225%
  const tierBonus = Math.max(0, (pickaxe.unlockTier || 1) - 1) * 0.22;
  const powerBonus = Math.max(0, (pickaxe.minePower || 11) - 11) * 0.0055;
  return Math.min(2.25, Number((tierBonus + powerBonus).toFixed(3)));
}

export function rollPickaxeOreDropAmount(
  baseAmount: number,
  pickaxe: ForgedGearItem,
  rng: () => number = Math.random,
  fortuneActive = false,
): number {
  const safeBase = Math.max(0, Math.round(baseAmount));
  if (safeBase === 0) return 0;
  const bonusRate = getPickaxeOreDropRateBonus(pickaxe);

  let total = safeBase;
  if (bonusRate > 0) {
    const guaranteedPerOre = Math.floor(bonusRate);
    const extraChance = bonusRate - guaranteedPerOre;
    total = safeBase + safeBase * guaranteedPerOre;
    for (let i = 0; i < safeBase; i++) {
      if (rng() < extraChance) {
        total += 1;
      }
    }
  }

  // MASTERP pickaxe gives 10x drop rate
  if (pickaxe.dropRateMult && pickaxe.dropRateMult > 1) {
    total = Math.round(total * pickaxe.dropRateMult);
  }

  // Active Fortune pickaxe ability boosts ore drops further (~2.5x)
  if (fortuneActive) {
    const scaled = total * FORTUNE_DROP_MULTIPLIER;
    const whole = Math.floor(scaled);
    total = whole + (rng() < scaled - whole ? 1 : 0);
  }

  return Math.max(1, total);
}

export function getRockGemDropChance(depth: number): number {
  const clamped = Math.max(1, Math.min(MAX_CAVE_DEPTH, Math.round(depth)));
  const ratio = (clamped - 1) / Math.max(1, MAX_CAVE_DEPTH - 1);
  // Normal cave rocks drop Lv.1 gems around ~5% (4.5% on Depth 1 up to 6.0% on Depth 30)
  return Number((0.045 + ratio * 0.015).toFixed(4));
}

export const BOSS_FIRST_KILL_GEM_CHANCE = 1;
export const BOSS_REMATCH_GEM_CHANCE = 0.12;

export function getBossGemDropChance(
  depth: number,
  defeatedBossDepths: readonly number[],
): number {
  return defeatedBossDepths.includes(depth)
    ? BOSS_REMATCH_GEM_CHANCE
    : BOSS_FIRST_KILL_GEM_CHANCE;
}

export function computeMiningHit(
  pickaxe: ForgedGearItem,
  target: OreId | number,
): MiningHitResult {
  const requiredTier = typeof target === 'number' ? target : ORES[target].tierRequired;
  const basePower = pickaxe.minePower || 10;
  const effective = pickaxe.unlockTier >= requiredTier;
  const damage = effective ? basePower : Math.max(2, Math.floor(basePower * 0.22));
  return {
    damage,
    effective,
    requiredTier,
  };
}

export const GEM_UPGRADE_COSTS: Record<number, number> = {
  1: 3,
  2: 6,
  3: 10,
  4: 15,
};

export const GEM_EVOLVE_COST = 20;

export const GEM_ELEMENTAL_DAMAGE_BY_LEVEL: Record<number, number> = {
  1: 5,
  2: 10,
  3: 17,
  4: 26,
  5: 38,
};

export const GEM_EVOLVED_ELEMENTAL_DAMAGE = 56;

export function getGemDisplayName(
  gem: { type: GemType; level: number; evolved?: boolean } | null | undefined,
): string {
  if (!gem) return '';
  const def = GEMS[gem.type];
  return gem.evolved ? def.evolvedName : def.name;
}

export function getGemUpgradeCost(level: number): number {
  if (level >= MAX_GEM_LEVEL || level < 1) return 0;
  return GEM_UPGRADE_COSTS[level] ?? 15;
}

export function getGemEvolveCost(
  gem: { type: GemType; level: number; evolved?: boolean } | null | undefined,
): number {
  if (!gem || gem.level < MAX_GEM_LEVEL || gem.evolved) return 0;
  return GEM_EVOLVE_COST;
}

export function findMatchingSacrificeGem(
  gems: readonly SocketGem[],
  target: { id?: string; type: GemType; level: number; evolved?: boolean },
): SocketGem | undefined {
  if (target.evolved || target.level < 1 || target.level >= MAX_GEM_LEVEL) {
    return undefined;
  }
  return gems.find(
    (g) =>
      g.id !== target.id &&
      !g.evolved &&
      g.type === target.type &&
      g.level === target.level,
  );
}

export function countMatchingGemsInBag(
  gems: readonly SocketGem[],
  type: GemType,
  level: number,
): number {
  return gems.filter((g) => !g.evolved && g.type === type && g.level === level).length;
}

export function canUpgradeGem(
  gems: readonly SocketGem[],
  gemId: string,
  essences: number,
): boolean {
  const target = gems.find((g) => g.id === gemId);
  if (!target || target.evolved || target.level < 1 || target.level >= MAX_GEM_LEVEL) {
    return false;
  }
  if (essences < getGemUpgradeCost(target.level)) return false;
  return Boolean(findMatchingSacrificeGem(gems, target));
}

export function canEvolveGem(
  gem: { type: GemType; level: number; evolved?: boolean } | null | undefined,
  essences: number,
): boolean {
  if (!gem) return false;
  if (gem.level < MAX_GEM_LEVEL || gem.evolved) return false;
  return essences >= GEM_EVOLVE_COST;
}

export function upgradeGem(
  gems: SocketGem[],
  gemId: string,
  essences: number,
): {
  nextGems: SocketGem[];
  nextEssences: number;
  upgradedGem: SocketGem;
  consumedGemId: string;
} | null {
  const target = gems.find((g) => g.id === gemId);
  if (!target || target.evolved || target.level < 1 || target.level >= MAX_GEM_LEVEL) {
    return null;
  }
  const cost = getGemUpgradeCost(target.level);
  if (essences < cost) return null;
  const partner = findMatchingSacrificeGem(gems, target);
  if (!partner) return null;

  const upgradedGem: SocketGem = {
    ...target,
    level: Math.min(MAX_GEM_LEVEL, target.level + 1),
  };
  const nextGems = gems
    .filter((g) => g.id !== partner.id)
    .map((g) => (g.id === target.id ? upgradedGem : g));
  return {
    nextGems,
    nextEssences: essences - cost,
    upgradedGem,
    consumedGemId: partner.id,
  };
}

export function evolveGem(
  gems: SocketGem[],
  gemId: string,
  essences: number,
): { nextGems: SocketGem[]; nextEssences: number; evolvedGem: SocketGem } | null {
  const idx = gems.findIndex((g) => g.id === gemId);
  if (idx === -1) return null;
  const target = gems[idx];
  if (!canEvolveGem(target, essences)) return null;
  const evolvedGem: SocketGem = {
    ...target,
    level: MAX_GEM_LEVEL,
    evolved: true,
  };
  const nextGems = gems.map((g, i) => (i === idx ? evolvedGem : g));
  return {
    nextGems,
    nextEssences: essences - GEM_EVOLVE_COST,
    evolvedGem,
  };
}

export function getGemElementalDamage(
  gem: { type: GemType; level: number; evolved?: boolean } | null | undefined,
): number {
  if (!gem) return 0;
  if (gem.evolved) return GEM_EVOLVED_ELEMENTAL_DAMAGE;
  const clamped = Math.max(1, Math.min(MAX_GEM_LEVEL, Math.round(gem.level)));
  return GEM_ELEMENTAL_DAMAGE_BY_LEVEL[clamped] ?? 5;
}

export function fuseGemToWeapon(
  weapon: ForgedGearItem,
  gems: SocketGem[],
  gemId: string,
): {
  nextWeapon: ForgedGearItem;
  nextGems: SocketGem[];
  previousGemReturned: SocketGem | null;
} | null {
  if (weapon.category !== 'weapon') return null;
  const idx = gems.findIndex((g) => g.id === gemId);
  if (idx === -1) return null;

  const chosen = gems[idx];
  const nextGems = gems.filter((_, i) => i !== idx);
  let previousGemReturned: SocketGem | null = null;

  if (weapon.infusedGem) {
    previousGemReturned = {
      id: `gem_ret_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      type: weapon.infusedGem.type,
      level: Math.max(1, Math.min(MAX_GEM_LEVEL, weapon.infusedGem.level)),
      ...(weapon.infusedGem.evolved ? { evolved: true } : {}),
    };
    nextGems.push(previousGemReturned);
  }

  const nextWeapon: ForgedGearItem = {
    ...weapon,
    infusedGem: {
      type: chosen.type,
      level: Math.max(1, Math.min(MAX_GEM_LEVEL, chosen.level)),
      ...(chosen.evolved ? { evolved: true } : {}),
    },
  };

  return { nextWeapon, nextGems, previousGemReturned };
}

export function equipWeaponPreservingGem(
  currentWeapon: ForgedGearItem,
  newWeapon: ForgedGearItem,
  gems: readonly SocketGem[],
  returnedGemId = `gem_unequip_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
): { nextWeapon: ForgedGearItem; nextGems: SocketGem[]; returnedGem: SocketGem | null } {
  const nextGems = [...gems];
  let returnedGem: SocketGem | null = null;

  if (currentWeapon.infusedGem) {
    returnedGem = {
      id: returnedGemId,
      type: currentWeapon.infusedGem.type,
      level: Math.max(1, Math.min(MAX_GEM_LEVEL, currentWeapon.infusedGem.level)),
      ...(currentWeapon.infusedGem.evolved ? { evolved: true } : {}),
    };
    nextGems.push(returnedGem);
  }

  return {
    nextWeapon: { ...newWeapon },
    nextGems,
    returnedGem,
  };
}

export function canUpgradeWeaponInfusedGem(
  weapon: ForgedGearItem,
  gems: readonly SocketGem[],
  essences: number,
): boolean {
  if (weapon.category !== 'weapon' || !weapon.infusedGem) return false;
  const infused = weapon.infusedGem;
  if (infused.evolved || infused.level < 1 || infused.level >= MAX_GEM_LEVEL) return false;
  if (essences < getGemUpgradeCost(infused.level)) return false;
  return Boolean(findMatchingSacrificeGem(gems, infused));
}

export function upgradeWeaponInfusedGem(
  weapon: ForgedGearItem,
  gems: SocketGem[],
  essences: number,
): { nextWeapon: ForgedGearItem; nextGems: SocketGem[]; nextEssences: number } | null {
  if (!canUpgradeWeaponInfusedGem(weapon, gems, essences)) return null;
  const infused = weapon.infusedGem!;
  const partner = findMatchingSacrificeGem(gems, infused);
  if (!partner) return null;
  const cost = getGemUpgradeCost(infused.level);
  const nextLevel = Math.min(MAX_GEM_LEVEL, infused.level + 1);
  return {
    nextWeapon: {
      ...weapon,
      infusedGem: {
        ...infused,
        level: nextLevel,
      },
    },
    nextGems: gems.filter((g) => g.id !== partner.id),
    nextEssences: essences - cost,
  };
}

export function evolveWeaponInfusedGem(
  weapon: ForgedGearItem,
  essences: number,
): { nextWeapon: ForgedGearItem; nextEssences: number } | null {
  if (weapon.category !== 'weapon' || !weapon.infusedGem) return null;
  if (!canEvolveGem(weapon.infusedGem, essences)) return null;
  return {
    nextWeapon: {
      ...weapon,
      infusedGem: {
        type: weapon.infusedGem.type,
        level: MAX_GEM_LEVEL,
        evolved: true,
      },
    },
    nextEssences: essences - GEM_EVOLVE_COST,
  };
}

export function getMonsterEssenceDropChance(
  kind: EnemyKind,
  depth: number,
): number {
  if (BOSS_TITLES[kind]) return 1;
  if (depth >= 21) {
    return kind === 'obsidian_golem' || kind === 'crystal_wraith' ? 0.22 : 0.14;
  }
  if (depth >= 11) {
    return 0.1;
  }
  return kind === 'beetle' || kind === 'spore_caster' ? 0.08 : 0.05;
}

export function getMonsterEssenceDrop(
  kind: EnemyKind,
  depth: number,
  roll = 0,
): number {
  if (BOSS_TITLES[kind]) {
    return 6 + Math.max(1, Math.floor(depth / 5)) * 3;
  }
  const chance = getMonsterEssenceDropChance(kind, depth);
  if (roll >= chance) return 0;
  if (depth >= 21 && (kind === 'obsidian_golem' || kind === 'crystal_wraith')) {
    return 2;
  }
  return 1;
}

export const MAX_MONSTER_DR = 0.2;

export function getMonsterDamageReduction(depth: number, isBoss = false): number {
  if (depth <= 0) return 0;
  const clampedDepth = Math.round(depth);
  const tiers5 = Math.floor(clampedDepth / 5);
  // Scales cleanly per depth & 5-depth milestones, capped at 20% DR
  const baseDr = Math.min(
    MAX_MONSTER_DR,
    Number((clampedDepth * 0.01 + tiers5 * 0.015).toFixed(4)),
  );
  if (!isBoss) return baseDr;
  return Math.min(MAX_MONSTER_DR, Number((baseDr + 0.06).toFixed(4)));
}

export function applyEnemyDamageReduction(
  rawDamage: number,
  damageReduction = 0,
): number {
  if (rawDamage <= 0) return 0;
  const dr = Math.max(0, Math.min(MAX_MONSTER_DR, damageReduction));
  return Math.max(1, Math.round(rawDamage * (1 - dr)));
}

export function getEnemyDepthScaling(depth: number): {
  hpScale: number;
  dmgScale: number;
  damageReduction: number;
} {
  const clampedDepth = Math.max(1, Math.round(depth));
  const levelInRegion = getLevelInRegion(clampedDepth);
  const levelIdx = (levelInRegion - 1) % LEVELS_PER_REGION;
  const depthDelta = clampedDepth - 1;
  const tiers5 = Math.floor(clampedDepth / 5);
  // +5% extra HP per depth down + 20% bonus tier HP every 5 depths
  const baseHpScale = 1 + levelIdx * 0.12 + depthDelta * 0.065 + clampedDepth * 0.05;
  const tierHpBonus = 1 + tiers5 * 0.2;
  return {
    hpScale: Number((baseHpScale * tierHpBonus).toFixed(4)),
    dmgScale: 1 + levelIdx * 0.07 + depthDelta * 0.04,
    damageReduction: getMonsterDamageReduction(clampedDepth),
  };
}

export interface EnemyAbilityTimings {
  triggerRange: number;
  windupDuration: number;
  activeDuration: number;
  recoverDuration: number;
  postCooldown: number;
  idleCooldownMin: number;
  idleCooldownJitter: number;
  hopMoveDuration: number;
  hopSpeedMultToken: number;
  hopSpeedMultIdle: number;
}

export function getEnemyAbilityTimings(
  policy: EnemyPolicy,
  isBoss = false,
): EnemyAbilityTimings {
  switch (policy) {
    case 'hop_chaser':
      return {
        triggerRange: isBoss ? 220 : 180,
        windupDuration: 0,
        activeDuration: 0,
        recoverDuration: 0,
        postCooldown: isBoss ? 0.16 : 0.22,
        idleCooldownMin: isBoss ? 0.14 : 0.2,
        idleCooldownJitter: isBoss ? 0.08 : 0.12,
        hopMoveDuration: 0.42,
        hopSpeedMultToken: isBoss ? 1.7 : 1.6,
        hopSpeedMultIdle: 0.85,
      };
    case 'orbiter':
      return {
        triggerRange: isBoss ? 210 : 185,
        windupDuration: isBoss ? 0.24 : 0.28,
        activeDuration: 0.28,
        recoverDuration: isBoss ? 0.4 : 0.5,
        postCooldown: isBoss ? 0.28 : 0.42,
        idleCooldownMin: 0.28,
        idleCooldownJitter: 0.12,
        hopMoveDuration: 0.4,
        hopSpeedMultToken: 1.5,
        hopSpeedMultIdle: 0.8,
      };
    case 'charger':
      return {
        triggerRange: isBoss ? 250 : 225,
        windupDuration: isBoss ? 0.34 : 0.4,
        activeDuration: 0.38,
        recoverDuration: isBoss ? 0.44 : 0.54,
        postCooldown: isBoss ? 0.28 : 0.4,
        idleCooldownMin: 0.28,
        idleCooldownJitter: 0.12,
        hopMoveDuration: 0.4,
        hopSpeedMultToken: 1.5,
        hopSpeedMultIdle: 0.8,
      };
    case 'ranged_kiter':
      return {
        triggerRange: isBoss ? 310 : 285,
        windupDuration: isBoss ? 0.34 : 0.4,
        activeDuration: 0,
        recoverDuration: isBoss ? 0.56 : 0.72,
        postCooldown: isBoss ? 0.24 : 0.35,
        idleCooldownMin: 0.24,
        idleCooldownJitter: 0.1,
        hopMoveDuration: 0.4,
        hopSpeedMultToken: 1.5,
        hopSpeedMultIdle: 0.8,
      };
  }
}

export interface WeaponHitResult {
  damage: number;
  elementalDamage: number;
  totalDamage: number;
  element: GemElement | null;
  elementColor: string | null;
  evolved: boolean;
  knockbackVx: number;
  knockbackVy: number;
  isKill: boolean;
}

export function computeWeaponHit(
  weapon: ForgedGearItem,
  enemyHp: number,
  _dirX: number,
  _dirY: number,
  isPickaxeFallback = false,
  damageReduction = 0,
): WeaponHitResult {
  if (isPickaxeFallback) {
    return {
      damage: 0,
      elementalDamage: 0,
      totalDamage: 0,
      element: null,
      elementColor: null,
      evolved: false,
      knockbackVx: 0,
      knockbackVy: 0,
      isKill: false,
    };
  }

  const rawDamage = weapon.damage || 16;
  const gem = weapon.infusedGem ?? null;
  const rawElementalDamage = gem ? getGemElementalDamage(gem) : 0;
  const damage = applyEnemyDamageReduction(rawDamage, damageReduction);
  const elementalDamage =
    rawElementalDamage > 0 ? applyEnemyDamageReduction(rawElementalDamage, damageReduction) : 0;
  const totalDamage = damage + elementalDamage;
  const gemDef = gem ? GEMS[gem.type] : null;
  const evolved = Boolean(gem?.evolved);
  return {
    damage,
    elementalDamage,
    totalDamage,
    element: gemDef?.element ?? null,
    elementColor: gemDef ? (evolved ? gemDef.evolvedColor : gemDef.color) : null,
    evolved,
    knockbackVx: 0,
    knockbackVy: 0,
    isKill: enemyHp - totalDamage <= 0,
  };
}

export const TOPAZ_CHAIN_MAX_TARGETS = 4;

export function selectLightningChainTargets<T extends { id: number; x: number; y: number }>(
  originId: number,
  originX: number,
  originY: number,
  candidates: readonly T[],
  maxHops = TOPAZ_CHAIN_MAX_TARGETS,
  maxHopDist = 148,
): T[] {
  const chainedIds = new Set<number>([originId]);
  const selected: T[] = [];
  let sourceX = originX;
  let sourceY = originY;

  for (let hop = 0; hop < maxHops; hop++) {
    let bestTarget: T | null = null;
    let bestDist = maxHopDist;
    for (const candidate of candidates) {
      if (chainedIds.has(candidate.id)) continue;
      const d = Math.hypot(candidate.x - sourceX, candidate.y - sourceY);
      if (d < bestDist) {
        bestDist = d;
        bestTarget = candidate;
      }
    }
    if (!bestTarget) break;
    chainedIds.add(bestTarget.id);
    selected.push(bestTarget);
    sourceX = bestTarget.x;
    sourceY = bestTarget.y;
  }

  return selected;
}

export function bankSatchelToStash(
  stash: OreInventory,
  satchel: OreInventory,
): { nextStash: OreInventory; bankedTotal: number; summary: string } {
  const nextStash = { ...stash };
  let bankedTotal = 0;
  const parts: string[] = [];
  for (const id of ORE_ORDER) {
    const count = satchel[id] ?? 0;
    if (count > 0) {
      nextStash[id] = (nextStash[id] ?? 0) + count;
      bankedTotal += count;
      parts.push(`+${count} ${ORES[id].shortName}`);
    }
  }
  return {
    nextStash,
    bankedTotal,
    summary: parts.length > 0 ? `Banked ${parts.slice(0, 3).join(', ')}` : 'Returned Safely',
  };
}

export function applyCaveDefeat(satchel: OreInventory): {
  keptSatchel: OreInventory;
  lostCount: number;
} {
  const keptSatchel = EMPTY_INVENTORY();
  let lostCount = 0;
  for (const id of ORE_ORDER) {
    const count = satchel[id] ?? 0;
    const lost = Math.floor(count * 0.35);
    keptSatchel[id] = Math.max(0, count - lost);
    lostCount += lost;
  }
  return { keptSatchel, lostCount };
}

export function applyCaveTreasureDefeat(
  satchelEssences: number,
  satchelGems: SocketGem[],
): {
  keptEssences: number;
  keptGems: SocketGem[];
  lostEssences: number;
  lostGems: number;
} {
  const lostEssences = Math.floor(Math.max(0, satchelEssences) * 0.35);
  const keptEssences = Math.max(0, satchelEssences - lostEssences);
  const lostGems = Math.floor(satchelGems.length * 0.35);
  const keptGems = satchelGems.slice(0, Math.max(0, satchelGems.length - lostGems));
  return { keptEssences, keptGems, lostEssences, lostGems };
}

export interface GeneratedCave {
  grid: CaveTileGrid;
  ores: OreNode[];
  enemies: Enemy[];
}

export function generateCaveFloor(depth: number, seed: number): GeneratedCave {
  const width = 58;
  const height = 44;
  const tiles = new Uint8Array(width * height);
  tiles.fill(1); // Start solid wall

  const rng = createRng(seed + depth * 9973);
  const biome = getBiomeForDepth(depth);

  const carveDisk = (cx: number, cy: number, radius: number) => {
    const r2 = radius * radius;
    for (
      let y = Math.max(2, Math.floor(cy - radius));
      y <= Math.min(height - 3, Math.ceil(cy + radius));
      y++
    ) {
      for (
        let x = Math.max(2, Math.floor(cx - radius));
        x <= Math.min(width - 3, Math.ceil(cx + radius));
        x++
      ) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) {
          tiles[y * width + x] = 0;
        }
      }
    }
  };

  const carveCorridor = (x1: number, y1: number, x2: number, y2: number, halfWidth = 2.0) => {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * 2;
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const cx = x1 + (x2 - x1) * t + (rng() - 0.5) * 0.9;
      const cy = y1 + (y2 - y1) * t + (rng() - 0.5) * 0.9;
      carveDisk(cx, cy, halfWidth);
    }
  };

  // Create entrance chamber + 8-12 larger organic rooms
  const roomCount = 9 + Math.min(4, Math.floor(depth / 2));
  const rooms: Array<{ x: number; y: number; r: number }> = [];

  const spawnX = 8;
  const spawnY = Math.floor(height / 2);
  rooms.push({ x: spawnX, y: spawnY, r: 4.0 });
  carveDisk(spawnX, spawnY, 4.0);

  for (let i = 1; i < roomCount; i++) {
    const rx = Math.floor(13 + rng() * (width - 21));
    const ry = Math.floor(6 + rng() * (height - 12));
    const rr = 3.2 + rng() * 2.8;
    rooms.push({ x: rx, y: ry, r: rr });
    carveDisk(rx, ry, rr);
  }

  for (let i = 1; i < rooms.length; i++) {
    const prev = rooms[i - 1];
    const curr = rooms[i];
    carveCorridor(prev.x, prev.y, curr.x, curr.y, 2.0);
  }
  if (rooms.length >= 4) {
    carveCorridor(rooms[1].x, rooms[1].y, rooms[rooms.length - 1].x, rooms[rooms.length - 1].y, 1.85);
  }
  if (rooms.length >= 7) {
    carveCorridor(rooms[2].x, rooms[2].y, rooms[rooms.length - 2].x, rooms[rooms.length - 2].y, 1.75);
  }

  // Guarantee a clean >= 3x3 open spawn area around (spawnX, spawnY)
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = spawnX + dx;
      const ty = spawnY + dy;
      if (tx >= 2 && tx < width - 2 && ty >= 2 && ty < height - 2) {
        tiles[ty * width + tx] = 0;
      }
    }
  }

  // Place exit ladder to surface 1 tile above spawn
  const exitLadderX = spawnX;
  const exitLadderY = spawnY - 1;
  tiles[exitLadderY * width + exitLadderX] = 2;

  // BFS from spawn to find farthest reachable floor tile for stairs down
  const dist = new Int16Array(width * height).fill(-1);
  const queue: number[] = [];
  const startIdx = spawnY * width + spawnX;
  dist[startIdx] = 0;
  queue.push(startIdx);

  let farthestIdx = startIdx;
  let maxDist = 0;
  let head = 0;
  const dirs = [1, -1, width, -width];
  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist[cur];
    if (d > maxDist) {
      maxDist = d;
      farthestIdx = cur;
    }
    for (const delta of dirs) {
      const next = cur + delta;
      if (next >= 0 && next < width * height && tiles[next] === 0 && dist[next] === -1) {
        dist[next] = d + 1;
        queue.push(next);
      }
    }
  }

  const ladderDownX = farthestIdx % width;
  const ladderDownY = Math.floor(farthestIdx / width);
  if (depth < MAX_CAVE_DEPTH) {
    tiles[farthestIdx] = 3;
  }

  const floorCandidates: Array<{ tx: number; ty: number; d: number; wallNeighbors: number }> = [];
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const idx = y * width + x;
      if (tiles[idx] !== 0) continue;
      const d = dist[idx];
      if (d < 4) continue;
      if (Math.hypot(x - ladderDownX, y - ladderDownY) < 2.2) continue;

      let wallNeighbors = 0;
      if (tiles[(y - 1) * width + x] === 1) wallNeighbors++;
      if (tiles[(y + 1) * width + x] === 1) wallNeighbors++;
      if (tiles[y * width + (x - 1)] === 1) wallNeighbors++;
      if (tiles[y * width + (x + 1)] === 1) wallNeighbors++;

      floorCandidates.push({ tx: x, ty: y, d, wallNeighbors });
    }
  }

  for (let i = floorCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [floorCandidates[i], floorCandidates[j]] = [floorCandidates[j], floorCandidates[i]];
  }

  const oreSpots = floorCandidates
    .filter((c) => c.d >= 6 && c.wallNeighbors >= 1 && c.wallNeighbors <= 2)
    .concat(floorCandidates.filter((c) => c.d >= 6 && c.wallNeighbors === 0))
    .concat(floorCandidates.filter((c) => c.d < 6));

  const levelInRegion = getLevelInRegion(depth);
  const rockTarget =
    biome.minRocks + Math.floor(rng() * (biome.maxRocks - biome.minRocks + 1));

  const getOreSelectionWeight = (
    oreId: OreId,
    depthRatio: number,
    sparkling = false,
  ): number => {
    const def = ORES[oreId];
    const rank = def.rarity === 'fuel' ? 0 : RARITY_META[def.rarity].rank;
    const regionProgress = (levelInRegion - 1) / Math.max(1, LEVELS_PER_REGION - 1);
    const depthNudge = 1 + regionProgress * 0.14 + depthRatio * 0.08;
    if (sparkling) {
      // Sparkling ore heavily biases loot toward rarer tiers!
      switch (rank) {
        case 1:
          return 0.4;
        case 2:
          return 0.65;
        case 3:
          return 1.25 * (1 + regionProgress * 0.15);
        case 4:
          return 1.15 * depthNudge;
        case 5:
          return 0.72 * depthNudge;
        case 6:
          return 0.35 * depthNudge;
        default:
          return 0.45;
      }
    }
    switch (rank) {
      case 1:
        return 1.0; // Common bedrock ore
      case 2:
        return 0.56; // Uncommon
      case 3:
        return 0.26 * (1 + regionProgress * 0.1); // Rare
      case 4:
        return 0.105 * depthNudge; // Epic
      case 5:
        return 0.038 * depthNudge; // Legendary — very rare even deeper down
      case 6:
        return 0.014 * depthNudge; // Mythical — massive luck even in Starcore Abyss
      default:
        return 0.45;
    }
  };

  const pickWeightedOre = (candidates: OreId[], weights: Map<OreId, number>): OreId => {
    let totalW = 0;
    for (const id of candidates) totalW += weights.get(id) ?? 0.1;
    let roll = rng() * Math.max(0.0001, totalW);
    for (const id of candidates) {
      roll -= weights.get(id) ?? 0.1;
      if (roll <= 0) return id;
    }
    return candidates[candidates.length - 1];
  };

  const buildRockLoot = (
    depthRatio: number,
    sparkling: boolean,
  ): { drops: OreDropEntry[]; tierRequired: number; maxHp: number } => {
    const pool = [...biome.ores];
    const weights = new Map<OreId, number>();
    for (const id of pool) {
      weights.set(id, getOreSelectionWeight(id, depthRatio, sparkling));
    }

    const picked: OreId[] = [];
    const desiredTypes = sparkling
      ? Math.min(pool.length, 3)
      : pool.length >= 3 && rng() < 0.45
        ? 3
        : Math.min(2, pool.length);
    let remaining = [...pool];

    while (picked.length < desiredTypes && remaining.length > 0) {
      const chosen = pickWeightedOre(remaining, weights);
      picked.push(chosen);
      remaining = remaining.filter((id) => id !== chosen);
    }

    const totalAmount = sparkling
      ? 10 + Math.floor(rng() * 6) // 10 to 15 ores from a Sparkling Ore!
      : 4 + Math.floor(rng() * 3); // 4 to 6 mixed ores per normal rock
    const counts = new Map<OreId, number>();
    for (const id of picked) {
      counts.set(id, 1);
    }
    let leftover = Math.max(0, totalAmount - picked.length);
    while (leftover > 0 && picked.length > 0) {
      const chosen = pickWeightedOre(picked, weights);
      counts.set(chosen, (counts.get(chosen) ?? 0) + 1);
      leftover -= 1;
    }

    const drops: OreDropEntry[] = [];
    let tierRequired = 1;
    let hpSum = 0;
    for (const [oreId, amount] of counts.entries()) {
      drops.push({ oreId, amount });
      const def = ORES[oreId];
      if (def.tierRequired > tierRequired) {
        tierRequired = def.tierRequired;
      }
      hpSum += def.maxHp;
    }

    const avgHp = hpSum / Math.max(1, drops.length);
    const levelHpMult = 1 + (levelInRegion - 1) * 0.07;
    const maxHp = Math.max(24, Math.round(avgHp * levelHpMult * (sparkling ? 1.15 : 1)));

    // Frequently include 1-2 Coal fuel nuggets (sparkling drops 2-4 Coal guaranteed!)
    if (sparkling) {
      drops.push({ oreId: 'coal', amount: 2 + Math.floor(rng() * 3) });
    } else if (rng() < 0.65) {
      drops.push({ oreId: 'coal', amount: rng() < 0.35 ? 2 : 1 });
    }

    return { drops, tierRequired, maxHp };
  };

  const ores: OreNode[] = [];
  const occupied = new Set<number>();
  occupied.add(exitLadderY * width + exitLadderX);
  occupied.add(ladderDownY * width + ladderDownX);
  occupied.add(spawnY * width + spawnX);

  const isNarrowChoke = (tx: number, ty: number) => {
    const hOpen =
      tiles[ty * width + (tx - 1)] === 0 && tiles[ty * width + (tx + 1)] === 0;
    const vOpen =
      tiles[(ty - 1) * width + tx] === 0 && tiles[(ty + 1) * width + tx] === 0;
    if (
      hOpen &&
      !vOpen &&
      tiles[(ty - 1) * width + tx] === 1 &&
      tiles[(ty + 1) * width + tx] === 1
    ) {
      return true;
    }
    if (
      vOpen &&
      !hOpen &&
      tiles[ty * width + (tx - 1)] === 1 &&
      tiles[ty * width + (tx + 1)] === 1
    ) {
      return true;
    }
    return false;
  };

  let nextOreId = 1;
  // Pass 1: scatter rocks far apart (>= 6 tiles), Pass 2: fallback spacing if cramped seed
  for (const minSpacing of [6.0, 2.5]) {
    for (const spot of oreSpots) {
      if (ores.length >= rockTarget) break;
      const key = spot.ty * width + spot.tx;
      if (occupied.has(key)) continue;
      if (isNarrowChoke(spot.tx, spot.ty)) continue;
      if (ores.some((o) => Math.hypot(o.tx - spot.tx, o.ty - spot.ty) < minSpacing)) {
        continue;
      }

      const depthRatio = maxDist > 0 ? spot.d / maxDist : 0.5;
      const sparkling = rng() < SPARKLING_ORE_CHANCE;
      const loot = buildRockLoot(depthRatio, sparkling);
      const gemChance = sparkling ? SPARKLING_ORE_GEM_CHANCE : getRockGemDropChance(depth);
      const gemDrop: GemType | null =
        rng() < gemChance ? CAVE_GEM_ORDER[Math.floor(rng() * CAVE_GEM_ORDER.length)] : null;

      occupied.add(key);
      ores.push({
        id: nextOreId++,
        tx: spot.tx,
        ty: spot.ty,
        x: spot.tx * TILE_SIZE + TILE_SIZE / 2,
        y: spot.ty * TILE_SIZE + TILE_SIZE / 2,
        hp: loot.maxHp,
        maxHp: loot.maxHp,
        tierRequired: loot.tierRequired,
        drops: loot.drops,
        gemDrop,
        sparkling,
        hitFlashTimer: 0,
        shakeTimer: 0,
      });
    }
  }

  const enemies: Enemy[] = [];
  let nextEnemyId = 1;
  const enemySpots = floorCandidates.filter((c) => c.d >= 7 && !occupied.has(c.ty * width + c.tx));
  const { hpScale, dmgScale, damageReduction } = getEnemyDepthScaling(depth);

  for (const spot of enemySpots) {
    if (enemies.length >= biome.enemyBudget) break;
    const kind: EnemyKind = biome.enemies[Math.floor(rng() * biome.enemies.length)];
    const cfg = ENEMY_CONFIGS[kind];
    const scaledHp = Math.round(cfg.maxHp * hpScale);
    const scaledDmg = Math.round(cfg.damage * dmgScale);

    occupied.add(spot.ty * width + spot.tx);
    enemies.push({
      id: nextEnemyId++,
      kind,
      name: cfg.name,
      policy: cfg.policy,
      x: spot.tx * TILE_SIZE + TILE_SIZE / 2,
      y: spot.ty * TILE_SIZE + TILE_SIZE / 2,
      vx: 0,
      vy: 0,
      radius: cfg.radius,
      hp: scaledHp,
      maxHp: scaledHp,
      damage: scaledDmg,
      speed: cfg.speed,
      state: 'idle',
      stateTimer: 0.12 + rng() * 0.28,
      hitFlashTimer: 0,
      facing: rng() < 0.5 ? -1 : 1,
      dirX: 1,
      dirY: 0,
      orbitAngle: rng() * Math.PI * 2,
      koTimer: 0,
      hasToken: false,
      damageReduction,
    });
  }

  // Every 5 levels down (5, 10, 15, 20, 25, 30) spawn a ridiculous Boss guarding the depths!
  const bossKind = getBossKindForDepth(depth);
  if (bossKind) {
    const bossCfg = ENEMY_CONFIGS[bossKind];
    const bossSpotPool = floorCandidates
      .filter((c) => c.d >= 8 && !occupied.has(c.ty * width + c.tx))
      .sort(
        (a, b) =>
          Math.hypot(a.tx - ladderDownX, a.ty - ladderDownY) -
          Math.hypot(b.tx - ladderDownX, b.ty - ladderDownY),
      );
    const bossSpot = bossSpotPool[0] ?? floorCandidates[0] ?? { tx: ladderDownX, ty: ladderDownY };
    enemies.push({
      id: nextEnemyId++,
      kind: bossKind,
      name: bossCfg.name,
      policy: bossCfg.policy,
      x: bossSpot.tx * TILE_SIZE + TILE_SIZE / 2,
      y: bossSpot.ty * TILE_SIZE + TILE_SIZE / 2,
      vx: 0,
      vy: 0,
      radius: bossCfg.radius,
      hp: bossCfg.maxHp,
      maxHp: bossCfg.maxHp,
      damage: bossCfg.damage,
      speed: bossCfg.speed,
      state: 'idle',
      stateTimer: 0.2,
      hitFlashTimer: 0,
      facing: -1,
      dirX: -1,
      dirY: 0,
      orbitAngle: 0,
      koTimer: 0,
      hasToken: false,
      damageReduction: getMonsterDamageReduction(depth, true),
      isBoss: true,
      bossTitle: BOSS_TITLES[bossKind] ?? 'Menace of the Depths',
    });
  }

  // ~45% chance per floor to hide a glowing Secret Door leading to a multi-wave treasure dungeon
  let secretDoorX: number | undefined;
  let secretDoorY: number | undefined;
  if (rng() < 0.45) {
    const doorPool = floorCandidates
      .filter(
        (c) =>
          c.d >= 6 &&
          !occupied.has(c.ty * width + c.tx) &&
          Math.hypot(c.tx - ladderDownX, c.ty - ladderDownY) >= 4.5 &&
          Math.hypot(c.tx - spawnX, c.ty - spawnY) >= 5.5,
      )
      .sort((a, b) => b.wallNeighbors - a.wallNeighbors);
    const chosen = doorPool[Math.floor(rng() * Math.min(8, Math.max(1, doorPool.length)))];
    if (chosen) {
      secretDoorX = chosen.tx;
      secretDoorY = chosen.ty;
      occupied.add(chosen.ty * width + chosen.tx);
    }
  }

  return {
    grid: {
      depth,
      width,
      height,
      tiles,
      spawnX,
      spawnY,
      ladderDownX,
      ladderDownY,
      ...(secretDoorX !== undefined && secretDoorY !== undefined
        ? { secretDoorX, secretDoorY }
        : {}),
    },
    ores,
    enemies,
  };
}

export const NEIGHBOR_SPAWN_CHANCE_ON_RETURN = 0.85;

const NEIGHBOR_PERSONAS: Array<{
  name: string;
  hatColor: string;
  shirtColor: string;
  skinColor: string;
}> = [
  { name: 'Barnaby', hatColor: '#854d0e', shirtColor: '#15803d', skinColor: '#f5cfa0' },
  { name: 'Mabel', hatColor: '#9f1239', shirtColor: '#0369a1', skinColor: '#e8b98a' },
  { name: 'Old Greg', hatColor: '#3f3f46', shirtColor: '#b45309', skinColor: '#d9a77c' },
  { name: 'Pippa', hatColor: '#6b21a8', shirtColor: '#be185d', skinColor: '#f8d9b8' },
  { name: 'Toby', hatColor: '#1d4ed8', shirtColor: '#4d7c0f', skinColor: '#c68d60' },
  { name: 'Gertie', hatColor: '#0f766e', shirtColor: '#a16207', skinColor: '#f1c294' },
];

const NEIGHBOR_EXACT_BOTCHED_LINES: Array<{ name: string; line: string }> = [
  {
    name: 'Bent Spatula',
    line: "Psst! Got a Bent Spatula? My pancake flipper snapped mid-flip and I'll pay absurdly well.",
  },
  {
    name: 'Muddy Butter Knife',
    line: 'Don’t ask why, I urgently need a Muddy Butter Knife for my cousin’s butter sculpture.',
  },
  {
    name: 'Soggy Breadstick',
    line: 'Hear me out—my wizard club requires one genuine forged Soggy Breadstick by sundown.',
  },
  {
    name: 'Dented Tin Spoon',
    line: 'I lost a bet with a badger. Hand over a Dented Tin Spoon and this stash is yours!',
  },
  {
    name: 'Noodle Sabre',
    line: 'My nephew wants a Noodle Sabre for his dramatic soup duel. Name your price!',
  },
  {
    name: 'Blunt Cheese Knife',
    line: 'Got a Blunt Cheese Knife? My brie is dangerously soft and I refuse to use a sharp blade.',
  },
  {
    name: 'Bent Soup Ladle',
    line: 'I need a Bent Soup Ladle to scoop beans around a corner. Big payout if you have one!',
  },
  {
    name: 'Wobbly Backscratcher',
    line: 'There is an itch right between my shoulders only a Wobbly Backscratcher can defeat.',
  },
  {
    name: 'Cardboard Poncho',
    line: 'Rain is coming and my fashionable Cardboard Poncho blew onto a roof. Help a neighbor out?',
  },
  {
    name: 'Tin Foil Vest',
    line: 'The squirrels are beaming thoughts at me again. Bring me a Tin Foil Vest, quick!',
  },
];

export function doesItemMatchNeighborRequest(
  item: ForgedGearItem | null | undefined,
  req: NeighborRequest['requirement'],
): boolean {
  if (!item) return false;
  switch (req.kind) {
    case 'exact_name':
      return Boolean(
        req.exactName && item.name.trim().toLowerCase() === req.exactName.trim().toLowerCase(),
      );
    case 'botched_any':
      return item.qualityPoints < 0 || item.qualityLabel === 'Botched';
    case 'weapon_type':
      return (
        item.category === 'weapon' &&
        req.weaponType !== undefined &&
        getWeaponType(item) === req.weaponType
      );
    case 'category':
      return req.category !== undefined && item.category === req.category;
    default:
      return false;
  }
}

export function formatNeighborReward(reward: NeighborReward): string {
  if (reward.kind === 'gold') {
    return `${reward.amount.toLocaleString()} Gold`;
  }
  if (reward.kind === 'gem') {
    return `Lv.${reward.level} ${GEMS[reward.gemType].name}`;
  }
  return `${reward.amount}× ${ORES[reward.oreId].name}`;
}

export function generateNeighborRequest(
  maxDepthReached = 1,
  rng: () => number = Math.random,
  idPrefix = 'nbr',
): NeighborRequest {
  const persona = NEIGHBOR_PERSONAS[Math.floor(rng() * NEIGHBOR_PERSONAS.length)];
  const fenceSpotIndex = rng() < 0.5 ? 0 : 1;

  // Choose an oddly specific request (heavily favors hilarious botched crafts!)
  const reqRoll = rng();
  let requirement: NeighborRequest['requirement'];
  let dialogue: string;
  let weirdBonus = 1.0;

  if (reqRoll < 0.62) {
    const pick =
      NEIGHBOR_EXACT_BOTCHED_LINES[
        Math.floor(rng() * NEIGHBOR_EXACT_BOTCHED_LINES.length)
      ];
    requirement = {
      kind: 'exact_name',
      label: pick.name,
      exactName: pick.name,
    };
    dialogue = pick.line;
    weirdBonus = 1.45;
  } else if (reqRoll < 0.8) {
    requirement = {
      kind: 'botched_any',
      label: 'Any Botched Gear (Negative Quality)',
    };
    dialogue =
      'I collect gloriously terrible smithing disasters! Bring me anything forged below 0 quality.';
    weirdBonus = 1.15;
  } else {
    const wtPool: WeaponType[] = ['greataxe', 'katana', 'dagger'];
    const wt = wtPool[Math.floor(rng() * wtPool.length)];
    const wtLabel = WEAPON_TYPE_STATS[wt].label;
    requirement = {
      kind: 'weapon_type',
      label: `Any ${wtLabel}`,
      weaponType: wt,
    };
    dialogue =
      wt === 'greataxe'
        ? 'Need a menacing Great Axe to threaten my stubborn weeds. Paying handsomely!'
        : wt === 'katana'
          ? 'Could I borrow a Katana for dramatic melon slicing? Keep it hush-hush.'
          : 'Just need a tidy Dagger for opening way too many mail parcels.';
    weirdBonus = 0.95;
  }

  // Pick a juicy reward: high-level gem, big gold pile, or rare/mythical ore
  const rewardRoll = rng();
  let reward: NeighborReward;

  if (rewardRoll < 0.36) {
    const gemType = CAVE_GEM_ORDER[Math.floor(rng() * CAVE_GEM_ORDER.length)];
    const level =
      weirdBonus >= 1.4
        ? rng() < 0.35
          ? 5
          : 4
        : maxDepthReached >= 15 && rng() < 0.45
          ? 4
          : 3;
    reward = { kind: 'gem', gemType, level };
  } else if (rewardRoll < 0.7) {
    const depthScale = 1 + Math.min(25, Math.max(0, maxDepthReached - 1)) * 0.08;
    const rawGold = (650 + Math.floor(rng() * 550)) * weirdBonus * depthScale;
    const amount = Math.round(rawGold / 50) * 50;
    reward = { kind: 'gold', amount };
  } else {
    const rareOrePool: OreId[] =
      weirdBonus >= 1.4
        ? ['mythril', 'emberite', 'adamantite', 'starcore', 'astralite', 'voidium']
        : maxDepthReached >= 18
          ? ['gold', 'orichalcum', 'palladium', 'mythril', 'emberite']
          : ['silver', 'platinum', 'titanium', 'gold', 'orichalcum'];
    const oreId = rareOrePool[Math.floor(rng() * rareOrePool.length)];
    const isMythic = ORES[oreId].rarity === 'mythical';
    const amount = isMythic ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 4);
    reward = { kind: 'ore', oreId, amount };
  }

  return {
    id: `${idPrefix}_${Date.now()}_${Math.floor(rng() * 10000)}`,
    neighborName: persona.name,
    hatColor: persona.hatColor,
    shirtColor: persona.shirtColor,
    skinColor: persona.skinColor,
    dialogue,
    fenceSpotIndex,
    requirement,
    reward,
  };
}
