import assert from 'node:assert/strict';
import test from 'node:test';
import { CAVE_GEM_ORDER, GEM_ORDER, ORES, SPACE_EXCLUSIVE_ORES, SPACE_GEM_ORDER } from './data';
import { computeForgedItem, makeCosmicGear } from './logic';
import {
  AMETHYST_ORB_MAX_HITS,
  AMETHYST_SHRAPNEL_COUNT,
  BETA_AMETHYST_SHRAPNEL_COUNT,
  CELESTIAL_STAT_MULT,
  SPACE_MAX_GEM_DROP_LEVEL,
  SPACE_SUFFOCATION_SECONDS,
  addAmethystOrbs,
  computeEquippedPowerLevel,
  computeSpaceArmorOxygen,
  generateSpaceChunk,
  getAmethystMaxOrbs,
  getSpaceDifficultyMult,
  hasAnyCosmicGearEquipped,
  hitAmethystOrb,
  makeCelestialGear,
  rollAsteroidLoot,
  rollCelestialOrbitDrop,
  rollSpaceGemLevel,
  rollSpaceGemType,
  stepOxygenDrain,
} from './spaceLogic';

test('Onyx and Amethyst are strictly Space-only gems (excluded from cave pool)', () => {
  assert.equal(CAVE_GEM_ORDER.includes('onyx'), false);
  assert.equal(CAVE_GEM_ORDER.includes('amethyst'), false);
  assert.equal(SPACE_GEM_ORDER.includes('onyx'), true);
  assert.equal(SPACE_GEM_ORDER.includes('amethyst'), true);
  assert.equal(GEM_ORDER.includes('amethyst'), true);
});

test('Chimney portal requires any Cosmic or Celestial gear equipped', () => {
  const normal = computeForgedItem('weapon', ['iron'], 20);
  const pick = computeForgedItem('pickaxe', ['iron'], 20);
  const armor = computeForgedItem('armor', ['iron'], 20);
  assert.equal(hasAnyCosmicGearEquipped(normal, pick, armor), false);

  const cosmic = makeCosmicGear(normal);
  assert.equal(hasAnyCosmicGearEquipped(cosmic, pick, armor), true);

  const celestial = makeCelestialGear(normal);
  assert.equal(hasAnyCosmicGearEquipped(normal, pick, celestial), true);
});

test('Entering Space without Space Armor kills player in exactly 3 seconds', () => {
  const maxHp = 120;
  const afterOne = stepOxygenDrain(0, 0, maxHp, maxHp, 1.0);
  assert.equal(afterOne.suffocating, true);
  assert.equal(afterOne.died, false);
  assert.equal(Math.round(afterOne.hp), Math.round(maxHp * (2 / 3)));

  const afterThree = stepOxygenDrain(0, 0, maxHp, maxHp, SPACE_SUFFOCATION_SECONDS);
  assert.equal(afterThree.died, true);
  assert.equal(afterThree.hp, 0);
});

test('Space Armor provides oxygen tank scaling with rarity, quality, and power', () => {
  const weak = computeSpaceArmorOxygen('common', 10, 12);
  const strong = computeSpaceArmorOxygen('mythical', 90, 180);
  assert.ok(strong > weak, `expected mythical O2 (${strong}) > common O2 (${weak})`);

  const suit = computeForgedItem('armor', ['iron', 'iron'], 50, [], 'sword', true);
  assert.equal(suit.isSpaceArmor, true);
  assert.ok((suit.maxOxygen ?? 0) >= 18);
  assert.match(suit.name, /Spacesuit/i);
  assert.ok(suit.maxHp > 0);
  assert.ok((suit.damageReduction ?? 0) > 0);
});

test('Celestial gear boosts stats by +50% over base without double-stacking Cosmic', () => {
  const base = computeForgedItem('weapon', ['mythril', 'mythril'], 50, [], 'sword');
  const cosmic = makeCosmicGear(base);
  const celFromBase = makeCelestialGear(base);
  const celFromCosmic = makeCelestialGear(cosmic);

  assert.equal(celFromBase.isCelestial, true);
  assert.equal(celFromBase.isCosmic, true);
  assert.equal(celFromBase.damage, Math.round(base.damage * CELESTIAL_STAT_MULT));
  // Calling makeCosmicGear on Celestial must NOT downgrade it
  assert.equal(makeCosmicGear(celFromBase).isCelestial, true);
  assert.equal(makeCosmicGear(celFromBase).damage, celFromBase.damage);
  // Calling makeCelestialGear twice must NOT double-stack
  assert.equal(makeCelestialGear(celFromBase).damage, celFromBase.damage);
  // Celestial from Cosmic divides out 1.2x first
  assert.ok(
    Math.abs(celFromCosmic.damage - Math.round((cosmic.damage / 1.2) * CELESTIAL_STAT_MULT)) <= 1,
  );
});

test('Space exclusive ores outperform mythical ores', () => {
  const mythPower = Math.max(
    ...Object.values(ORES)
      .filter((o) => o.rarity === 'mythical')
      .map((o) => o.forgePower),
  );
  for (const id of SPACE_EXCLUSIVE_ORES) {
    assert.ok(
      ORES[id].forgePower > mythPower,
      `expected ${id} (${ORES[id].forgePower}) > best mythical (${mythPower})`,
    );
    assert.equal(ORES[id].rarity, 'celestial');
  }
});

test('Asteroid loot yields normal, space variant, and space-exclusive ores with Lv 1-3 gems', () => {
  let sawNormal = false;
  let sawVariant = false;
  let sawExclusive = false;
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 400; i++) {
    const roll = rollAsteroidLoot(rng);
    if (roll.exclusive) sawExclusive = true;
    else if (roll.variant) sawVariant = true;
    else sawNormal = true;
    if (roll.gemType) {
      assert.ok(roll.gemLevel >= 1 && roll.gemLevel <= SPACE_MAX_GEM_DROP_LEVEL);
    }
  }
  assert.equal(sawNormal, true);
  assert.equal(sawVariant, true);
  assert.equal(sawExclusive, true);

  for (let i = 0; i < 50; i++) {
    const lvl = rollSpaceGemLevel(rng);
    assert.ok(lvl >= 1 && lvl <= 3);
    assert.ok(SPACE_GEM_ORDER.includes(rollSpaceGemType(rng)));
  }
});

test('Infinite space chunk generation is deterministic and has no open-space celestial relic slots', () => {
  const a = generateSpaceChunk(3, -2, 7731);
  const b = generateSpaceChunk(3, -2, 7731);
  const c = generateSpaceChunk(3, -2, 99999);
  assert.equal(a.asteroids.length, b.asteroids.length);
  assert.equal(a.enemies.length, b.enemies.length);
  assert.deepEqual(a.spaceship, b.spaceship);
  assert.equal(a.hasCelestialRelicSlot, false);
  assert.equal(a.relicPos, null);
  assert.notDeepEqual(a.asteroids, c.asteroids);
});

test('Amethyst explodes in 1 hit, scales max orbs with level, and Beta Amethyst spawns 2 homing star orbs', () => {
  let id = 1;
  const nextId = () => id++;

  assert.equal(AMETHYST_ORB_MAX_HITS, 1);
  assert.ok(getAmethystMaxOrbs(1) < getAmethystMaxOrbs(3));
  assert.ok(getAmethystMaxOrbs(3) < getAmethystMaxOrbs(5));

  const normalOrbs = addAmethystOrbs([], false, nextId, Math.random, getAmethystMaxOrbs(1));
  assert.equal(normalOrbs.length, 1);
  assert.equal(normalOrbs[0].isStar, false);
  assert.equal(normalOrbs[0].maxHits, 1);

  let betaOrbs = addAmethystOrbs([], true, nextId, Math.random, getAmethystMaxOrbs(5));
  assert.equal(betaOrbs.length, 2);
  assert.equal(betaOrbs[0].isStar, true);
  assert.equal(betaOrbs[0].maxHits, 1);

  // Fill up to Lv 5 cap (12)
  for (let i = 0; i < 12; i++) {
    betaOrbs = addAmethystOrbs(betaOrbs, true, nextId, Math.random, getAmethystMaxOrbs(5));
  }
  assert.equal(betaOrbs.length, getAmethystMaxOrbs(5));

  // Single hit explodes normal orb into 5 non-homing shrapnel
  const res = hitAmethystOrb(normalOrbs, normalOrbs[0].id, 0, 0, 20, 1, nextId);
  assert.equal(res.exploded, true);
  assert.equal(res.survivingOrbs.length, 0);
  assert.equal(res.shrapnel.length, AMETHYST_SHRAPNEL_COUNT);
  assert.equal(res.shrapnel.every((s) => !s.homing), true);

  // Single hit explodes Beta Amethyst star into 7 glowing homing shrapnel
  const targetStar = betaOrbs[0];
  const sRes = hitAmethystOrb(betaOrbs, targetStar.id, 0, 0, 20, 5, nextId);
  assert.equal(sRes.exploded, true);
  assert.equal(sRes.shrapnel.length, BETA_AMETHYST_SHRAPNEL_COUNT);
  assert.equal(sRes.shrapnel.every((s) => s.homing && s.glowing), true);
});

test('Space difficulty scales with average equipped gear power level', () => {
  const wLow = computeForgedItem('weapon', ['iron'], 10, [], 'sword');
  const pLow = computeForgedItem('pickaxe', ['iron'], 10);
  const aLow = computeForgedItem('armor', ['iron'], 10);
  const lowPower = computeEquippedPowerLevel(wLow, pLow, aLow);

  const wHigh = makeCelestialGear(computeForgedItem('weapon', ['voidium', 'voidium'], 90, [], 'greataxe'));
  const pHigh = makeCelestialGear(computeForgedItem('pickaxe', ['voidium', 'voidium'], 90));
  const aHigh = makeCelestialGear(computeForgedItem('armor', ['voidium', 'voidium'], 90, [], 'sword', true));
  const highPower = computeEquippedPowerLevel(wHigh, pHigh, aHigh);

  assert.ok(highPower > lowPower);
  const lowDiff = getSpaceDifficultyMult(lowPower, 1);
  const highDiff = getSpaceDifficultyMult(highPower, 1);
  assert.ok(highDiff.hpMult > lowDiff.hpMult);
  assert.ok(highDiff.dmgMult > lowDiff.dmgMult);
});

test('Space bosses / spaceships drop thrown-out orbit gear at 20% default chance upgraded to Celestial', () => {
  const lostSword = computeForgedItem('weapon', ['mythril'], 50, [], 'sword');
  const lostPick = computeForgedItem('pickaxe', ['iron'], 40);
  const noDrop = rollCelestialOrbitDrop([], () => 0, 1.0);
  assert.equal(noDrop.droppedItem, null);

  // Just above 20% misses default roll
  const miss = rollCelestialOrbitDrop([lostPick, lostSword], () => 0.21);
  assert.equal(miss.droppedItem, null);

  // Below 20% hits default roll
  const hit = rollCelestialOrbitDrop([lostPick, lostSword], () => 0.19);
  assert.ok(hit.droppedItem);
  assert.equal(hit.droppedItem?.isCelestial, true);
  // Prefers weapons over pickaxes
  assert.equal(hit.droppedItem?.category, 'weapon');
  assert.equal(hit.nextOrbitGear.length, 1);
  assert.equal(hit.nextOrbitGear[0].category, 'pickaxe');
});

test('Space spawns 4 distinct boss types across chunks', async () => {
  const { SPACE_BOSS_POOL } = await import('./spaceLogic');
  assert.equal(SPACE_BOSS_POOL.length, 4);
  assert.equal(new Set(SPACE_BOSS_POOL).size, 4);
  const seen = new Set<string>();
  for (let cx = -15; cx <= 15; cx++) {
    for (let cy = -15; cy <= 15; cy++) {
      const chunk = generateSpaceChunk(cx, cy, 4242);
      for (const e of chunk.enemies) {
        if (e.isBoss) seen.add(e.kind);
      }
    }
  }
  assert.equal(seen.size, 4, `expected all 4 space bosses to spawn, got: ${Array.from(seen).join(', ')}`);
});
