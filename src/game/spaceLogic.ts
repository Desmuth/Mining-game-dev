import {
  CAVE_GEM_ORDER,
  ENEMY_CONFIGS,
  ORES,
  SPACE_EXCLUSIVE_ORES,
  SPACE_GEM_ORDER,
  SPACE_VARIANT_MAP,
} from './data';
import type {
  EnemyKind,
  ForgedGearItem,
  GemType,
  OreId,
} from './types';
import { COSMIC_STAT_MULT, computeSpaceArmorOxygen } from './logic';
export { computeSpaceArmorOxygen };

export const SPACE_CHUNK_SIZE = 720;
export const SPACE_SUFFOCATION_SECONDS = 3.0;
export const SPACE_MAX_GEM_DROP_LEVEL = 3;
export const CELESTIAL_STAT_MULT = 1.5;

export const CHIMNEY_WORLD_POS = { x: 200, y: 132 };
export const CHIMNEY_PORTAL_RADIUS = 38;

export const AMETHYST_MAX_ORBS = 8;
export const AMETHYST_ORB_MAX_HITS = 1;
export const AMETHYST_RING_RADIUS = 56;
export const AMETHYST_SHRAPNEL_COUNT = 5;
export const BETA_AMETHYST_SHRAPNEL_COUNT = 7;

export function getAmethystMaxOrbs(level: number): number {
  const safeLv = Math.max(1, Math.min(5, Math.round(level || 1)));
  return 2 + safeLv * 2; // Lv1: 4, Lv2: 6, Lv3: 8, Lv4: 10, Lv5: 12
}

/** Computes a normalized power level for a single equipped gear item. */
export function computeItemPowerLevel(item: ForgedGearItem | null | undefined): number {
  if (!item) return 10;
  let score = 0;
  if (item.category === 'weapon') {
    score = (item.damage || 10) * 2.1 + (item.unlockTier || 1) * 8 + (item.qualityPoints || 0) * 0.2;
    if (item.infusedGem) score += 10 + (item.infusedGem.level || 1) * 5 + (item.infusedGem.evolved ? 12 : 0);
  } else if (item.category === 'pickaxe') {
    score = (item.minePower || 10) * 2.0 + (item.unlockTier || 1) * 10 + (item.qualityPoints || 0) * 0.18;
  } else {
    score = (item.maxHp || 85) * 0.55 + (item.damageReduction || 0) * 120 + (item.unlockTier || 1) * 7 + (item.maxOxygen || 0) * 0.25;
  }
  if (item.isCelestial) score *= 1.25;
  else if (item.isCosmic) score *= 1.12;
  if (item.isMaster) score *= 1.2;
  return Math.max(1, Math.round(score));
}

/** Average power level across equipped weapon, pickaxe, and armor. */
export function computeEquippedPowerLevel(
  weapon: ForgedGearItem | null | undefined,
  pickaxe: ForgedGearItem | null | undefined,
  armor: ForgedGearItem | null | undefined,
): number {
  const wp = computeItemPowerLevel(weapon);
  const pp = computeItemPowerLevel(pickaxe);
  const ap = computeItemPowerLevel(armor);
  return Math.max(1, Math.round((wp + pp + ap) / 3));
}

/** Computes Space enemy stat multiplier from average equipped gear power level and chunk distance. */
export function getSpaceDifficultyMult(
  powerLevel: number,
  distFromOrigin = 0,
): { hpMult: number; dmgMult: number } {
  // Baseline starter/early gear is ~45-60 power; endgame/celestial gear reaches ~180-400+
  const gearDelta = Math.max(0, powerLevel - 50);
  const hpMult = Number(
    (0.85 + gearDelta * 0.014 + Math.min(1.6, distFromOrigin * 0.11)).toFixed(3),
  );
  const dmgMult = Number(
    (0.85 + gearDelta * 0.0045 + Math.min(0.65, distFromOrigin * 0.06)).toFixed(3),
  );
  return { hpMult: Math.max(0.75, hpMult), dmgMult: Math.max(0.75, dmgMult) };
}

/**
 * Rolls a chance to recover one item thrown into the atmosphere (`orbitGear`)
 * upgraded with the Celestial trait (+50% all stats). Prefers weapons when available.
 */
export function rollCelestialOrbitDrop(
  orbitGear: readonly ForgedGearItem[],
  rng: () => number = Math.random,
  chance = 0.2,
): { droppedItem: ForgedGearItem | null; nextOrbitGear: ForgedGearItem[] } {
  if (!orbitGear || orbitGear.length === 0) {
    return { droppedItem: null, nextOrbitGear: [] };
  }
  if (rng() >= chance) {
    return { droppedItem: null, nextOrbitGear: [...orbitGear] };
  }
  const weaponIndices: number[] = [];
  for (let i = 0; i < orbitGear.length; i++) {
    if (orbitGear[i].category === 'weapon') weaponIndices.push(i);
  }
  const chosenIdx =
    weaponIndices.length > 0
      ? weaponIndices[Math.floor(rng() * weaponIndices.length)]
      : Math.floor(rng() * orbitGear.length);
  const picked = orbitGear[chosenIdx];
  const nextOrbitGear = orbitGear.filter((_, i) => i !== chosenIdx);
  return {
    droppedItem: makeCelestialGear(picked),
    nextOrbitGear,
  };
}

export const SPACESHIP_ROOM_COLS = 24;
export const SPACESHIP_ROOM_ROWS = 16;
export const SPACESHIP_TOTAL_WAVES = 3;

export const SPACE_NORMAL_ORE_POOL: readonly OreId[] = [
  'iron',
  'copper',
  'silver',
  'gold',
  'titanium',
  'mythril',
  'cobalt',
  'adamantite',
  'voidium',
];

export const SPACE_ENEMY_POOL: readonly EnemyKind[] = [
  'void_jelly',
  'star_drifter',
  'plasma_beetle',
  'comet_drone',
];

export const SPACE_BOSS_POOL: readonly EnemyKind[] = [
  'nebula_warden',
  'solar_colossus',
  'void_leviathan',
  'pulsar_architect',
];

export interface AmethystOrb {
  id: number;
  angle: number;
  hits: number;
  maxHits: number;
  isStar: boolean;
  hitFlash: number;
  cooldowns: Record<number, number>;
  kind: 'scrap' | 'meteor' | 'star';
}

export interface AmethystShrapnel {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  maxLife: number;
  homing: boolean;
  glowing: boolean;
  color: string;
}

export interface SpaceAsteroidSpec {
  id: string;
  x: number;
  y: number;
  radius: number;
  oreId: OreId;
  maxHp: number;
  variant: boolean;
  exclusive: boolean;
  gemChance: number;
  gemLevel: number;
  seed: number;
}

export interface SpaceEnemySpec {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  isBoss: boolean;
}

export interface SpaceShipSpec {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  seed: number;
}

export interface SpaceChunkBlueprint {
  cx: number;
  cy: number;
  key: string;
  asteroids: SpaceAsteroidSpec[];
  enemies: SpaceEnemySpec[];
  spaceship: SpaceShipSpec | null;
  hasCelestialRelicSlot: boolean;
  relicPos: { x: number; y: number } | null;
}

/** Deterministic PRNG for chunk generation so revisiting a chunk stays consistent. */
export function makeChunkRng(seed: number): () => number {
  let s = seed >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashChunkCoords(cx: number, cy: number, salt = 0): number {
  let h = Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function getSpaceChunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function isCosmicOrCelestial(item: ForgedGearItem | null | undefined): boolean {
  if (!item) return false;
  return Boolean(item.isCosmic || item.isCelestial);
}

export function hasAnyCosmicGearEquipped(
  weapon: ForgedGearItem | null | undefined,
  pickaxe: ForgedGearItem | null | undefined,
  armor: ForgedGearItem | null | undefined,
): boolean {
  return (
    isCosmicOrCelestial(weapon) ||
    isCosmicOrCelestial(pickaxe) ||
    isCosmicOrCelestial(armor)
  );
}

export function isSpaceArmorEquipped(armor: ForgedGearItem | null | undefined): boolean {
  return Boolean(armor && armor.isSpaceArmor && (armor.maxOxygen ?? 0) > 0);
}

/**
 * Upgrades any gear item to the Celestial trait (+50% all stats over its base forged stats, unbreakable).
 * If the item is already Cosmic, divides out the 1.2x Cosmic multiplier first so it doesn't double-stack.
 */
export function makeCelestialGear(item: ForgedGearItem): ForgedGearItem {
  if (item.isCelestial) return { ...item };

  const prevMult = item.isCosmic ? COSMIC_STAT_MULT : 1;
  const scale = (v: number | undefined): number => {
    if (!v || v <= 0) return 0;
    return Math.round((v / prevMult) * CELESTIAL_STAT_MULT);
  };

  const baseName = item.name.replace(/^(?:Cosmic|Celestial)\s+/i, '').trim() || 'Relic';
  const curMaxDur = Math.max(1, Math.round(item.maxDurability ?? 120));
  const boostedMaxDur = Math.max(curMaxDur, 180);
  const baseDr = item.category === 'armor' ? Math.max(0, item.damageReduction ?? 0.06) : 0;
  const nextDr =
    item.category === 'armor'
      ? Math.min(0.78, Number(((baseDr / prevMult) * CELESTIAL_STAT_MULT).toFixed(3)))
      : 0;
  const nextLight =
    item.category === 'armor'
      ? Math.min(450, Math.round((Math.max(item.lightRadius, 150) / prevMult) * CELESTIAL_STAT_MULT))
      : item.lightRadius;
  const nextMaxOxygen =
    item.isSpaceArmor && item.maxOxygen
      ? Math.max(15, Math.round((item.maxOxygen / prevMult) * CELESTIAL_STAT_MULT))
      : item.maxOxygen;
  const nextMineCooldown =
    item.category === 'pickaxe'
      ? Math.max(0.11, Number(((item.mineCooldown * prevMult) / CELESTIAL_STAT_MULT).toFixed(3)))
      : item.mineCooldown;

  return {
    ...item,
    name: `Celestial ${baseName}`,
    qualityLabel: 'Celestial',
    isStarter: false,
    isCosmic: true,
    isCelestial: true,
    durability: boostedMaxDur,
    maxDurability: boostedMaxDur,
    damage: item.category === 'weapon' ? scale(item.damage) : item.damage,
    minePower: item.category === 'pickaxe' ? scale(item.minePower) : item.minePower,
    mineCooldown: nextMineCooldown,
    maxHp: item.category === 'armor' ? scale(item.maxHp) : item.maxHp,
    damageReduction: nextDr,
    lightRadius: nextLight,
    ...(nextMaxOxygen !== undefined ? { maxOxygen: nextMaxOxygen } : {}),
  };
}

export interface OxygenStepResult {
  oxygen: number;
  hp: number;
  suffocating: boolean;
  died: boolean;
}

/**
 * Advances oxygen & suffocation damage while in Space / Spaceship.
 * When oxygen is 0 (e.g. first trip without Space Armor), the player loses
 * 100% of maxHp over exactly SPACE_SUFFOCATION_SECONDS (3.0 seconds).
 */
export function stepOxygenDrain(
  oxygen: number,
  maxOxygen: number,
  hp: number,
  maxHp: number,
  dt: number,
  oxygenDrainRate = 1.0,
): OxygenStepResult {
  if (dt <= 0 || hp <= 0) {
    return { oxygen, hp, suffocating: oxygen <= 0 && hp > 0, died: hp <= 0 };
  }

  let nextOxygen = Math.max(0, Math.min(Math.max(0, maxOxygen), oxygen));
  let nextHp = hp;
  let suffocating = false;

  if (nextOxygen > 0) {
    const drain = dt * oxygenDrainRate;
    if (drain >= nextOxygen) {
      const leftoverRatio = (drain - nextOxygen) / Math.max(0.0001, oxygenDrainRate);
      nextOxygen = 0;
      suffocating = true;
      nextHp -= (maxHp / SPACE_SUFFOCATION_SECONDS) * leftoverRatio;
    } else {
      nextOxygen -= drain;
    }
  } else {
    suffocating = true;
    nextHp -= (maxHp / SPACE_SUFFOCATION_SECONDS) * dt;
  }

  const died = nextHp <= 0;
  return {
    oxygen: nextOxygen,
    hp: died ? 0 : nextHp,
    suffocating,
    died,
  };
}

/** Rolls a gem level 1–3 for Space drops (always capped at 3). */
export function rollSpaceGemLevel(rng: () => number = Math.random): number {
  const r = rng();
  if (r < 0.18) return 3;
  if (r < 0.54) return 2;
  return 1;
}

/**
 * Rolls a Space gem. Includes Space-exclusive Amethyst & Onyx with higher weight
 * so space expeditions reliably reward them.
 */
export function rollSpaceGemType(rng: () => number = Math.random): GemType {
  const r = rng();
  if (r < 0.24) return 'amethyst';
  if (r < 0.46) return 'onyx';
  const rest = CAVE_GEM_ORDER;
  const idx = Math.min(rest.length - 1, Math.floor(rng() * rest.length));
  return rest[idx] ?? SPACE_GEM_ORDER[0];
}

export interface AsteroidLootRoll {
  oreId: OreId;
  count: number;
  variant: boolean;
  exclusive: boolean;
  gemType: GemType | null;
  gemLevel: number;
}

/**
 * Generates asteroid ore loot:
 * - Most ores are normal ores (~58%)
 * - ~25% chance to mutate into a Space Variant of a normal ore
 * - ~17% chance to drop a Space-Exclusive ore (stronger than mythicals)
 * - ~14% chance to also drop a Space gem (Lv 1–3, can be Amethyst or Onyx)
 */
export function rollAsteroidLoot(rng: () => number = Math.random): AsteroidLootRoll {
  const roll = rng();
  let oreId: OreId;
  let variant = false;
  let exclusive = false;
  let count = 1 + (rng() < 0.45 ? 1 : 0);

  if (roll < 0.17) {
    exclusive = true;
    const eRoll = rng();
    if (eRoll < 0.5) oreId = SPACE_EXCLUSIVE_ORES[0]; // celestium
    else if (eRoll < 0.84) oreId = SPACE_EXCLUSIVE_ORES[1]; // quasarite
    else oreId = SPACE_EXCLUSIVE_ORES[2]; // eternium
    count = 1;
  } else if (roll < 0.42) {
    variant = true;
    const variantKeys = Object.keys(SPACE_VARIANT_MAP) as OreId[];
    const baseKey = variantKeys[Math.floor(rng() * variantKeys.length)];
    oreId = SPACE_VARIANT_MAP[baseKey] ?? 'stellar_iron';
    count = 1 + (rng() < 0.25 ? 1 : 0);
  } else {
    const idx = Math.floor(rng() * SPACE_NORMAL_ORE_POOL.length);
    oreId = SPACE_NORMAL_ORE_POOL[idx] ?? 'iron';
    count = 1 + (rng() < 0.55 ? 1 : 0);
  }

  let gemType: GemType | null = null;
  let gemLevel = 0;
  if (rng() < (exclusive ? 0.35 : variant ? 0.2 : 0.12)) {
    gemType = rollSpaceGemType(rng);
    gemLevel = rollSpaceGemLevel(rng);
  }

  return { oreId, count, variant, exclusive, gemType, gemLevel };
}

/**
 * Generates an infinite Space chunk deterministically from (cx, cy).
 * Chunk (0, 0) is the safe landing zone around the return beacon.
 */
export function generateSpaceChunk(
  cx: number,
  cy: number,
  worldSeed = 7731,
): SpaceChunkBlueprint {
  const key = getSpaceChunkKey(cx, cy);
  const rng = makeChunkRng(hashChunkCoords(cx, cy, worldSeed));
  const originX = cx * SPACE_CHUNK_SIZE;
  const originY = cy * SPACE_CHUNK_SIZE;
  const distFromOrigin = Math.hypot(cx, cy);
  const isLanding = cx === 0 && cy === 0;

  const asteroids: SpaceAsteroidSpec[] = [];
  const asteroidCount = isLanding ? 5 : 4 + Math.floor(rng() * 5);

  for (let i = 0; i < asteroidCount; i++) {
    let ax = originX + 76 + rng() * (SPACE_CHUNK_SIZE - 152);
    let ay = originY + 76 + rng() * (SPACE_CHUNK_SIZE - 152);
    if (isLanding && Math.hypot(ax, ay) < 150) {
      const ang = (i / asteroidCount) * Math.PI * 2;
      ax = Math.cos(ang) * 210;
      ay = Math.sin(ang) * 190;
    }

    const loot = rollAsteroidLoot(rng);
    const oreDef = ORES[loot.oreId];
    const radius = loot.exclusive ? 24 : loot.variant ? 21 : 17 + Math.floor(rng() * 6);
    const baseHp = oreDef ? oreDef.maxHp : 60;
    const maxHp = Math.round(
      loot.exclusive ? baseHp * 1.15 : loot.variant ? baseHp * 1.05 : Math.max(42, baseHp * 0.9),
    );

    asteroids.push({
      id: `${key}:ast:${i}`,
      x: ax,
      y: ay,
      radius,
      oreId: loot.oreId,
      maxHp,
      variant: loot.variant,
      exclusive: loot.exclusive,
      gemChance: loot.exclusive ? 0.36 : loot.variant ? 0.22 : 0.14,
      gemLevel: loot.gemLevel || rollSpaceGemLevel(rng),
      seed: Math.floor(rng() * 1_000_000),
    });
  }

  const enemies: SpaceEnemySpec[] = [];
  const enemyCount = isLanding ? 2 : 2 + Math.floor(rng() * 3) + (distFromOrigin >= 3 ? 1 : 0);
  for (let i = 0; i < enemyCount; i++) {
    let ex = originX + 90 + rng() * (SPACE_CHUNK_SIZE - 180);
    let ey = originY + 90 + rng() * (SPACE_CHUNK_SIZE - 180);
    if (isLanding && Math.hypot(ex, ey) < 200) {
      ex = ex >= 0 ? 250 + rng() * 60 : -250 - rng() * 60;
      ey = ey >= 0 ? 200 + rng() * 60 : -200 - rng() * 60;
    }
    const kind = SPACE_ENEMY_POOL[Math.floor(rng() * SPACE_ENEMY_POOL.length)];
    enemies.push({
      id: `${key}:en:${i}`,
      kind,
      x: ex,
      y: ey,
      isBoss: false,
    });
  }

  // Occasional roaming Space Boss away from origin
  if (!isLanding && distFromOrigin >= 1.5 && rng() < 0.16) {
    const bossKind = SPACE_BOSS_POOL[Math.floor(rng() * SPACE_BOSS_POOL.length)];
    enemies.push({
      id: `${key}:boss`,
      kind: bossKind,
      x: originX + SPACE_CHUNK_SIZE * 0.5,
      y: originY + SPACE_CHUNK_SIZE * 0.5,
      isBoss: true,
    });
  }

  // Occasional Alien Spaceship mini-dungeon entrance
  let spaceship: SpaceShipSpec | null = null;
  if (!isLanding && distFromOrigin >= 1 && rng() < 0.18) {
    spaceship = {
      key: `${key}:ship`,
      x: originX + SPACE_CHUNK_SIZE * (0.28 + rng() * 0.44),
      y: originY + SPACE_CHUNK_SIZE * (0.28 + rng() * 0.44),
      width: 118,
      height: 76,
      seed: Math.floor(rng() * 1_000_000),
    };
  }

  // Celestial thrown-out gear now drops exclusively from Space Bosses and Alien Spaceship clears.
  return {
    cx,
    cy,
    key,
    asteroids,
    enemies,
    spaceship,
    hasCelestialRelicSlot: false,
    relicPos: null,
  };
}

/**
 * Adds Amethyst / Beta Amethyst orbiting items on kill.
 * - Normal Amethyst: +1 scrap or meteor per kill.
 * - Evolved Beta Amethyst: +2 glowing stars per kill.
 */
export function addAmethystOrbs(
  orbs: AmethystOrb[],
  evolved: boolean,
  nextId: () => number,
  rng: () => number = Math.random,
  maxOrbs = AMETHYST_MAX_ORBS,
): AmethystOrb[] {
  const cap = Math.max(1, Math.round(maxOrbs));
  const countToAdd = evolved ? 2 : 1;
  const next = orbs.map((o) => ({ ...o }));
  for (let i = 0; i < countToAdd; i++) {
    if (next.length >= cap) {
      // Refresh the most damaged orb if already at cap so kills always feel rewarding
      const mostDamaged = next.reduce((a, b) => (a.hits >= b.hits ? a : b));
      mostDamaged.hits = 0;
      mostDamaged.maxHits = AMETHYST_ORB_MAX_HITS;
      mostDamaged.isStar = evolved;
      mostDamaged.kind = evolved ? 'star' : rng() < 0.5 ? 'scrap' : 'meteor';
      continue;
    }
    const kind: AmethystOrb['kind'] = evolved
      ? 'star'
      : rng() < 0.5
        ? 'scrap'
        : 'meteor';
    next.push({
      id: nextId(),
      angle: (Math.PI * 2 * next.length) / Math.max(1, next.length + 1),
      hits: 0,
      maxHits: AMETHYST_ORB_MAX_HITS,
      isStar: evolved,
      hitFlash: 0.25,
      cooldowns: {},
      kind,
    });
  }

  // Re-space evenly around the player ring
  for (let i = 0; i < next.length; i++) {
    next[i].angle = (i / next.length) * Math.PI * 2 + (orbs[0]?.angle ?? 0);
  }
  return next;
}

export function getAmethystOrbWorldPos(
  playerX: number,
  playerY: number,
  orb: AmethystOrb,
  radius = AMETHYST_RING_RADIUS,
): { x: number; y: number } {
  return {
    x: playerX + Math.cos(orb.angle) * radius,
    y: playerY + Math.sin(orb.angle) * radius,
  };
}

/**
 * Generates radial shrapnel projectiles when an orbiting Amethyst item explodes after 3 hits.
 * Beta Amethyst stars spawn more shrapnels that glow and track/home onto enemies.
 */
export function spawnAmethystShrapnel(
  x: number,
  y: number,
  isStar: boolean,
  baseDamage: number,
  nextId: () => number,
): AmethystShrapnel[] {
  const count = isStar ? BETA_AMETHYST_SHRAPNEL_COUNT : AMETHYST_SHRAPNEL_COUNT;
  const speed = isStar ? 275 : 240;
  const dmg = Math.max(6, Math.round(baseDamage * (isStar ? 1.55 : 1.0)));
  const maxLife = isStar ? 1.6 : 0.72;
  const color = isStar ? '#fef08a' : '#d8b4fe';
  const out: AmethystShrapnel[] = [];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    out.push({
      id: nextId(),
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      damage: dmg,
      life: maxLife,
      maxLife,
      homing: isStar,
      glowing: isStar,
      color,
    });
  }
  return out;
}

export interface OrbHitResult {
  survivingOrbs: AmethystOrb[];
  exploded: boolean;
  contactDamage: number;
  shrapnel: AmethystShrapnel[];
}

export function hitAmethystOrb(
  orbs: AmethystOrb[],
  orbId: number,
  orbX: number,
  orbY: number,
  weaponDamage: number,
  gemLevel: number,
  nextId: () => number,
): OrbHitResult {
  const idx = orbs.findIndex((o) => o.id === orbId);
  if (idx === -1) {
    return { survivingOrbs: orbs, exploded: false, contactDamage: 0, shrapnel: [] };
  }
  const orb = orbs[idx];
  const dmgMult = 0.55 + Math.max(1, gemLevel) * 0.22;
  const contactDamage = Math.max(5, Math.round(weaponDamage * dmgMult * (orb.isStar ? 1.35 : 1.0)));
  const nextHits = orb.hits + 1;

  if (nextHits >= orb.maxHits) {
    const survivingOrbs = orbs.filter((o) => o.id !== orbId);
    const shrapnel = spawnAmethystShrapnel(
      orbX,
      orbY,
      orb.isStar,
      Math.max(10, Math.round(weaponDamage * (0.7 + gemLevel * 0.28))),
      nextId,
    );
    return { survivingOrbs, exploded: true, contactDamage, shrapnel };
  }

  const survivingOrbs = orbs.map((o) =>
    o.id === orbId ? { ...o, hits: nextHits, hitFlash: 0.2 } : o,
  );
  return { survivingOrbs, exploded: false, contactDamage, shrapnel: [] };
}

export function getSpaceEnemyBaseStats(kind: EnemyKind) {
  return ENEMY_CONFIGS[kind] ?? ENEMY_CONFIGS.void_jelly;
}
