import type { ForgeUpgrades } from './types';

export type RaceRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type RaceId =
  // Common
  | 'human'
  | 'halfling'
  | 'tinkerer'
  // Uncommon
  | 'half_elf'
  | 'goblin'
  | 'stonekin'
  // Rare
  | 'elf'
  | 'dwarf'
  | 'orc'
  // Epic
  | 'gorilla'
  | 'frost_giant'
  | 'shadow_lynx'
  // Legendary
  | 'valkyrie'
  | 'titan'
  | 'phoenix_kin'
  // Mythic (exact 3)
  | 'dragonborn'
  | 'ancient_dwarf'
  | 'vampire';

export interface RaceBonusSpec {
  damagePct?: number; // e.g. 0.10 = +10% weapon damage
  gemDamagePct?: number; // e.g. 0.10 = +10% gem elemental damage
  defenseBonus?: number; // additive DR fraction, e.g. 0.10 = +10% DR
  maxHpPct?: number; // e.g. 0.10 = +10% max HP
  moveSpeedPct?: number; // e.g. 0.08 = +8% move speed
  cooldownReducePct?: number; // e.g. 0.10 = -10% ability & roll cooldown
  minePowerPct?: number; // e.g. 0.10 = +10% pickaxe power
  oreDropPct?: number; // e.g. 0.10 = +10% ore drops
  goldPct?: number; // e.g. 0.10 = +10% sell gold
  forgeLevelBonus?: number; // e.g. Dwarf +1, Ancient Dwarf +3 effective station levels
  healOnKillPct?: number; // e.g. Vampire 0.01 = heal 1% max HP on kill
  regenPerSecPct?: number; // e.g. Phoenix-Kin 0.005 = 0.5% max HP/sec
}

export interface RaceDef {
  id: RaceId;
  name: string;
  rarity: RaceRarity;
  color: string;
  accent: string;
  summary: string;
  bonuses: RaceBonusSpec;
}

export interface AggregatedRaceBonuses {
  damageMult: number;
  gemDamageMult: number;
  defenseBonus: number;
  maxHpMult: number;
  moveSpeedMult: number;
  cooldownMult: number;
  minePowerMult: number;
  oreDropMult: number;
  goldMult: number;
  forgeLevelBonus: number;
  healOnKillPct: number;
  regenPerSecPct: number;
}

export const RACE_ROLL_COST = 50; // 50 Monster Essences per roll
export const MAX_EQUIPPED_RACES = 3;

export const RACE_RARITY_META: Record<
  RaceRarity,
  { label: string; weight: number; color: string; bg: string; border: string; rank: number }
> = {
  common: {
    label: 'Common',
    weight: 44,
    color: '#d6d3d1',
    bg: 'rgba(68,64,60,0.45)',
    border: '#78716c',
    rank: 1,
  },
  uncommon: {
    label: 'Uncommon',
    weight: 28,
    color: '#4ade80',
    bg: 'rgba(20,83,45,0.45)',
    border: '#22c55e',
    rank: 2,
  },
  rare: {
    label: 'Rare',
    weight: 16,
    color: '#60a5fa',
    bg: 'rgba(30,58,138,0.45)',
    border: '#3b82f6',
    rank: 3,
  },
  epic: {
    label: 'Epic',
    weight: 8,
    color: '#c084fc',
    bg: 'rgba(88,28,135,0.45)',
    border: '#a855f7',
    rank: 4,
  },
  legendary: {
    label: 'Legendary',
    weight: 3.2,
    color: '#facc15',
    bg: 'rgba(113,63,18,0.52)',
    border: '#eab308',
    rank: 5,
  },
  mythic: {
    label: 'Mythic',
    weight: 0.8,
    color: '#fb7185',
    bg: 'rgba(136,19,55,0.55)',
    border: '#f43f5e',
    rank: 6,
  },
};

export const RACES: Record<RaceId, RaceDef> = {
  // ── Common ──────────────────────────────────────────
  human: {
    id: 'human',
    name: 'Human',
    rarity: 'common',
    color: '#e7e5e4',
    accent: '#a8a29e',
    summary: '+3% DMG · +3% Max HP',
    bonuses: { damagePct: 0.03, maxHpPct: 0.03 },
  },
  halfling: {
    id: 'halfling',
    name: 'Halfling',
    rarity: 'common',
    color: '#fde68a',
    accent: '#d97706',
    summary: '+4% Speed · +3% Ore Drops',
    bonuses: { moveSpeedPct: 0.04, oreDropPct: 0.03 },
  },
  tinkerer: {
    id: 'tinkerer',
    name: 'Tinkerer',
    rarity: 'common',
    color: '#cbd5e1',
    accent: '#64748b',
    summary: '+4% Mining · +3% Gold',
    bonuses: { minePowerPct: 0.04, goldPct: 0.03 },
  },

  // ── Uncommon ────────────────────────────────────────
  half_elf: {
    id: 'half_elf',
    name: 'Half-Elf',
    rarity: 'uncommon',
    color: '#86efac',
    accent: '#22c55e',
    summary: '+6% Gem DMG · -5% Cooldown',
    bonuses: { gemDamagePct: 0.06, cooldownReducePct: 0.05 },
  },
  goblin: {
    id: 'goblin',
    name: 'Goblin',
    rarity: 'uncommon',
    color: '#a3e635',
    accent: '#65a30d',
    summary: '+8% Gold · +6% Ore Drops',
    bonuses: { goldPct: 0.08, oreDropPct: 0.06 },
  },
  stonekin: {
    id: 'stonekin',
    name: 'Stonekin',
    rarity: 'uncommon',
    color: '#a8a29e',
    accent: '#57534e',
    summary: '+7% Max HP · +3% Defense',
    bonuses: { maxHpPct: 0.07, defenseBonus: 0.03 },
  },

  // ── Rare ────────────────────────────────────────────
  elf: {
    id: 'elf',
    name: 'Elf',
    rarity: 'rare',
    color: '#93c5fd',
    accent: '#3b82f6',
    summary: '+10% Gem DMG · +6% Speed · -7% CD',
    bonuses: { gemDamagePct: 0.1, moveSpeedPct: 0.06, cooldownReducePct: 0.07 },
  },
  dwarf: {
    id: 'dwarf',
    name: 'Dwarf',
    rarity: 'rare',
    color: '#fbbf24',
    accent: '#b45309',
    summary: 'Forge Gear +1 Lv · +6% Mining',
    bonuses: { forgeLevelBonus: 1, minePowerPct: 0.06 },
  },
  orc: {
    id: 'orc',
    name: 'Orc',
    rarity: 'rare',
    color: '#4ade80',
    accent: '#15803d',
    summary: '+10% DMG · +6% Max HP',
    bonuses: { damagePct: 0.1, maxHpPct: 0.06 },
  },

  // ── Epic ────────────────────────────────────────────
  gorilla: {
    id: 'gorilla',
    name: 'Gorilla',
    rarity: 'epic',
    color: '#c084fc',
    accent: '#7e22ce',
    summary: '+14% DMG · +12% HP · +5% Defense',
    bonuses: { damagePct: 0.14, maxHpPct: 0.12, defenseBonus: 0.05 },
  },
  frost_giant: {
    id: 'frost_giant',
    name: 'Frost Giant',
    rarity: 'epic',
    color: '#67e8f9',
    accent: '#0284c7',
    summary: '+16% Max HP · +6% Defense',
    bonuses: { maxHpPct: 0.16, defenseBonus: 0.06 },
  },
  shadow_lynx: {
    id: 'shadow_lynx',
    name: 'Shadow Lynx',
    rarity: 'epic',
    color: '#e879f9',
    accent: '#a21caf',
    summary: '+10% Speed · -12% Cooldown',
    bonuses: { moveSpeedPct: 0.1, cooldownReducePct: 0.12 },
  },

  // ── Legendary ───────────────────────────────────────
  valkyrie: {
    id: 'valkyrie',
    name: 'Valkyrie',
    rarity: 'legendary',
    color: '#fef08a',
    accent: '#eab308',
    summary: '+16% DMG · +14% Gem · -12% CD · +5% DEF',
    bonuses: {
      damagePct: 0.16,
      gemDamagePct: 0.14,
      cooldownReducePct: 0.12,
      defenseBonus: 0.05,
    },
  },
  titan: {
    id: 'titan',
    name: 'Titan',
    rarity: 'legendary',
    color: '#fdba74',
    accent: '#ea580c',
    summary: '+22% Max HP · +12% DEF · +12% Mining',
    bonuses: { maxHpPct: 0.22, defenseBonus: 0.12, minePowerPct: 0.12 },
  },
  phoenix_kin: {
    id: 'phoenix_kin',
    name: 'Phoenix-Kin',
    rarity: 'legendary',
    color: '#fca5a5',
    accent: '#dc2626',
    summary: '+18% Gem DMG · +10% Speed · +0.5% HP/s',
    bonuses: { gemDamagePct: 0.18, moveSpeedPct: 0.1, regenPerSecPct: 0.005 },
  },

  // ── Mythic (strictly 3 races) ───────────────────────
  dragonborn: {
    id: 'dragonborn',
    name: 'Dragonborn',
    rarity: 'mythic',
    color: '#fb7185',
    accent: '#be123c',
    summary: '+10% DEF, DMG, Gem, HP, Mining & -10% CD',
    bonuses: {
      damagePct: 0.1,
      gemDamagePct: 0.1,
      defenseBonus: 0.1,
      maxHpPct: 0.1,
      minePowerPct: 0.1,
      cooldownReducePct: 0.1,
    },
  },
  ancient_dwarf: {
    id: 'ancient_dwarf',
    name: 'Ancient Dwarf',
    rarity: 'mythic',
    color: '#fde047',
    accent: '#f43f5e',
    summary: 'Forge Gear +3 Lv · +12% Mining · +12% Ores',
    bonuses: { forgeLevelBonus: 3, minePowerPct: 0.12, oreDropPct: 0.12 },
  },
  vampire: {
    id: 'vampire',
    name: 'Vampire',
    rarity: 'mythic',
    color: '#f43f5e',
    accent: '#881337',
    summary: 'Heal 1% HP on Kill · +8% DMG · -6% CD',
    bonuses: { healOnKillPct: 0.01, damagePct: 0.08, cooldownReducePct: 0.06 },
  },
};

export const RACE_ORDER: RaceId[] = Object.keys(RACES) as RaceId[];

export const RACES_BY_RARITY: Record<RaceRarity, RaceId[]> = {
  common: RACE_ORDER.filter((id) => RACES[id].rarity === 'common'),
  uncommon: RACE_ORDER.filter((id) => RACES[id].rarity === 'uncommon'),
  rare: RACE_ORDER.filter((id) => RACES[id].rarity === 'rare'),
  epic: RACE_ORDER.filter((id) => RACES[id].rarity === 'epic'),
  legendary: RACE_ORDER.filter((id) => RACES[id].rarity === 'legendary'),
  mythic: RACE_ORDER.filter((id) => RACES[id].rarity === 'mythic'),
};

export function isRaceId(v: unknown): v is RaceId {
  return typeof v === 'string' && v in RACES;
}

export function normalizeRaceState(
  ownedRaw: unknown,
  equippedRaw: unknown,
): { ownedRaces: RaceId[]; equippedRaces: RaceId[] } {
  const ownedSet = new Set<RaceId>(['human']);
  if (Array.isArray(ownedRaw)) {
    for (const r of ownedRaw) {
      if (isRaceId(r)) ownedSet.add(r);
    }
  }
  const ownedRaces = Array.from(ownedSet);
  const equippedSet = new Set<RaceId>();
  if (Array.isArray(equippedRaw)) {
    for (const r of equippedRaw) {
      if (isRaceId(r) && ownedSet.has(r) && equippedSet.size < MAX_EQUIPPED_RACES) {
        equippedSet.add(r);
      }
    }
  }
  if (equippedSet.size === 0) {
    equippedSet.add('human');
  }
  return { ownedRaces, equippedRaces: Array.from(equippedSet) };
}

export function rollRace(rng: () => number = Math.random): RaceDef {
  const tiers: RaceRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
  const totalW = tiers.reduce((sum, t) => sum + RACE_RARITY_META[t].weight, 0);
  let roll = rng() * totalW;
  let pickedTier: RaceRarity = 'common';
  for (const t of tiers) {
    roll -= RACE_RARITY_META[t].weight;
    if (roll <= 0) {
      pickedTier = t;
      break;
    }
  }
  const pool = RACES_BY_RARITY[pickedTier];
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return RACES[pool[idx]];
}

export function unlockAllRaces(): RaceId[] {
  return [...RACE_ORDER];
}

export function toggleEquipRace(
  ownedRaces: readonly RaceId[],
  equippedRaces: readonly RaceId[],
  raceId: RaceId,
): { ok: boolean; equippedRaces: RaceId[]; message: string } {
  if (!ownedRaces.includes(raceId)) {
    return {
      ok: false,
      equippedRaces: [...equippedRaces],
      message: 'You have not unlocked this race yet.',
    };
  }
  const next = [...equippedRaces];
  const idx = next.indexOf(raceId);
  if (idx >= 0) {
    next.splice(idx, 1);
    return {
      ok: true,
      equippedRaces: next,
      message: `Unequipped ${RACES[raceId].name}.`,
    };
  }
  if (next.length >= MAX_EQUIPPED_RACES) {
    return {
      ok: false,
      equippedRaces: next,
      message: `You can equip at most ${MAX_EQUIPPED_RACES} races at once! Unequip one first.`,
    };
  }
  next.push(raceId);
  return {
    ok: true,
    equippedRaces: next,
    message: `Equipped ${RACES[raceId].name}!`,
  };
}

export function computeRaceBonuses(equippedRaces: readonly RaceId[]): AggregatedRaceBonuses {
  let damagePct = 0;
  let gemDamagePct = 0;
  let defenseBonus = 0;
  let maxHpPct = 0;
  let moveSpeedPct = 0;
  let cooldownReducePct = 0;
  let minePowerPct = 0;
  let oreDropPct = 0;
  let goldPct = 0;
  let forgeLevelBonus = 0;
  let healOnKillPct = 0;
  let regenPerSecPct = 0;

  const unique = Array.from(new Set(equippedRaces)).slice(0, MAX_EQUIPPED_RACES);
  for (const id of unique) {
    const def = RACES[id];
    if (!def) continue;
    const b = def.bonuses;
    damagePct += b.damagePct ?? 0;
    gemDamagePct += b.gemDamagePct ?? 0;
    defenseBonus += b.defenseBonus ?? 0;
    maxHpPct += b.maxHpPct ?? 0;
    moveSpeedPct += b.moveSpeedPct ?? 0;
    cooldownReducePct += b.cooldownReducePct ?? 0;
    minePowerPct += b.minePowerPct ?? 0;
    oreDropPct += b.oreDropPct ?? 0;
    goldPct += b.goldPct ?? 0;
    forgeLevelBonus += b.forgeLevelBonus ?? 0;
    healOnKillPct += b.healOnKillPct ?? 0;
    regenPerSecPct += b.regenPerSecPct ?? 0;
  }

  return {
    damageMult: 1 + damagePct,
    gemDamageMult: 1 + gemDamagePct,
    defenseBonus: Math.min(0.45, defenseBonus),
    maxHpMult: 1 + maxHpPct,
    moveSpeedMult: 1 + moveSpeedPct,
    cooldownMult: Math.max(0.4, 1 - cooldownReducePct),
    minePowerMult: 1 + minePowerPct,
    oreDropMult: 1 + oreDropPct,
    goldMult: 1 + goldPct,
    forgeLevelBonus,
    healOnKillPct,
    regenPerSecPct,
  };
}

/**
 * Returns forging station levels boosted by Dwarf (+1) / Ancient Dwarf (+3).
 * Can exceed the normal upgrade cap of 6 so maxed players still benefit!
 */
export function getEffectiveForgeUpgrades(
  baseUpgrades: ForgeUpgrades,
  equippedRaces: readonly RaceId[],
): ForgeUpgrades {
  const bonus = computeRaceBonuses(equippedRaces).forgeLevelBonus;
  if (bonus <= 0) return { ...baseUpgrades };
  return {
    anvilLevel: baseUpgrades.anvilLevel + bonus,
    hammerLevel: baseUpgrades.hammerLevel + bonus,
    bellowsLevel: baseUpgrades.bellowsLevel + bonus,
  };
}
