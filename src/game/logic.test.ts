import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_INVENTORY,
  FORGEABLE_ORE_ORDER,
  GEMS,
  GEM_ORDER,
  LEVELS_PER_REGION,
  MAX_CAVE_DEPTH,
  MAX_GEM_LEVEL,
  ORES,
  ORE_ORDER,
  RARITY_ORDER,
  STARTER_ARMOR,
  STARTER_PICKAXE,
  STARTER_WEAPON,
  getBiomeForDepth,
  getBossKindForDepth,
  getLevelInRegion,
  isBossDepth,
} from './data';
import {
  BOSS_FIRST_KILL_GEM_CHANCE,
  BOSS_REMATCH_GEM_CHANCE,
  DEFAULT_FORGE_UPGRADES,
  FURNACE_UNLOCK_DEPTH,
  GEM_SYSTEM_UNLOCK_DEPTH,
  MAX_MONSTER_DR,
  applyCaveDefeat,
  applyCaveTreasureDefeat,
  applyEnemyDamageReduction,
  bankSatchelToStash,
  canDescendCaveFloor,
  canEvolveGem,
  canForgeWithCrucible,
  canForgeWithOres,
  canSmeltAlloy,
  canUpgradeGem,
  canUpgradeWeaponInfusedGem,
  ONYX_GRAVITY_LOCK_SECONDS,
  SPARKLING_ORE_CHANCE,
  SPARKLING_ORE_GEM_CHANCE,
  computeForgedItem,
  computeGravityClusterPoint,
  computeMiningHit,
  computeSludgeSalvage,
  computeWeaponHit,
  createMasterWeapon,
  consumeGearDurability,
  countLivingEnemies,
  deductCrucibleIngredients,
  deductSelectedOres,
  equipWeaponPreservingGem,
  evaluateForgeHeat,
  evaluateForgeStrike,
  evolveGem,
  evolveWeaponInfusedGem,
  fuseGemToWeapon,
  generateCaveFloor,
  getBellowsForgiveness,
  getBossGemDropChance,
  getEnemyAbilityTimings,
  getEnemyDepthScaling,
  getGearDurability,
  getGearSellValue,
  getGemDisplayName,
  getGemElementalDamage,
  getGemUpgradeCost,
  getHammerForgiveness,
  getMaxForgeSlots,
  getMonsterDamageReduction,
  getMonsterEssenceDrop,
  getMonsterEssenceDropChance,
  getOreSellValue,
  getPickaxeOreDropRateBonus,
  getQualityLabel,
  getRockGemDropChance,
  getStationUpgradeCost,
  getStrikeFxConfig,
  isFurnaceUnlocked,
  isGemSystemUnlocked,
  redeemSecretCode,
  rollPickaxeOreDropAmount,
  sellGearFromBackpack,
  sellOreFromStash,
  smeltAlloy,
  stepForgeHeat,
  upgradeGem,
  upgradeStation,
  upgradeWeaponInfusedGem,
  FORGE_HEAT_DURATION_SEC,
  FORGE_HEAT_MAX_POINTS,
  FORGE_NEEDLE_BASE_SPEED,
  FORGE_NEEDLE_STEP_SPEED,
  GEM_EVOLVE_COST,
  GEM_EVOLVED_ELEMENTAL_DAMAGE,
  TOPAZ_CHAIN_MAX_TARGETS,
  selectLightningChainTargets,
  FORGE_MAX_QUALITY_POINTS,
  MAX_SAVE_SLOTS,
  ORBIT_RETURN_CHANCE,
  QUENCH_BARREL_X,
  QUENCH_DIRT_PENALTY,
  QUENCH_LAUNCH_X,
  QUENCH_LAUNCH_Y,
  QUENCH_MAX_POINTS,
  RIDICULOUS_BOTCHED_NAMES,
  deleteSaveSlot,
  evaluateQuenchBarrelHit,
  getQuenchAimState,
  makeCosmicGear,
  renameSaveSlot,
  rollOrbitMeteorDrop,
  stepQuenchProjectile,
  COSMIC_STAT_MULT,
  MAX_ARMOR_DR,
  ROLL_COOLDOWN,
  WEAPON_ABILITY_COOLDOWN,
  WEAPON_ORDER,
  WEAPON_TYPE_STATS,
  applyPlayerArmorReduction,
  doesItemMatchNeighborRequest,
  formatNeighborReward,
  generateNeighborRequest,
  getWeaponType,
  upsertSaveSlot,
} from './logic';
import type { ForgedGearItem, SocketGem } from './types';

test('every region spans 5 levels and larger caves spawn 7-16 rare mixed-ore rocks', () => {
  assert.equal(LEVELS_PER_REGION, 5);
  assert.equal(MAX_CAVE_DEPTH, 30);

  // Region 1 is levels 1..5; Region 2 starts at level 6
  assert.equal(getBiomeForDepth(1).region, 1);
  assert.equal(getBiomeForDepth(5).region, 1);
  assert.equal(getLevelInRegion(5), 5);
  assert.equal(getBiomeForDepth(6).region, 2);
  assert.equal(getLevelInRegion(6), 1);

  for (const depth of [1, 5, 6, 15, 25, 30]) {
    const cave = generateCaveFloor(depth, 42);
    const { width, tiles, spawnX, spawnY, ladderDownX, ladderDownY } = cave.grid;

    assert.equal(tiles[spawnY * width + spawnX], 0);
    assert.equal(tiles[spawnY * width + (spawnX + 1)], 0);
    assert.equal(tiles[spawnY * width + (spawnX - 1)], 0);
    assert.equal(tiles[(spawnY + 1) * width + spawnX], 0);
    assert.equal(tiles[(spawnY - 1) * width + spawnX], 2);
    if (depth < MAX_CAVE_DEPTH) {
      assert.equal(tiles[ladderDownY * width + ladderDownX], 3);
    }
    assert.ok(cave.ores.length >= 7 && cave.ores.length <= 16, `expected 7-16 rocks, got ${cave.ores.length}`);
    for (const rock of cave.ores) {
      assert.ok(rock.drops.length >= 2, 'each rock should drop a mixture of ores');
    }
    assert.ok(cave.enemies.length >= 8, `expected >= 8 enemies, got ${cave.enemies.length}`);
  }
});

test('deeper regions unlock higher-tier ore mixtures and stronger monsters', () => {
  const region1 = generateCaveFloor(1, 101);
  const r1OreIds = new Set<string>();
  for (let s = 100; s < 104; s++) {
    const floor = generateCaveFloor(1, s);
    for (const ore of floor.ores) {
      for (const d of ore.drops) r1OreIds.add(d.oreId);
    }
  }
  assert.ok(r1OreIds.has('copper') && r1OreIds.has('coal'));
  assert.ok(!r1OreIds.has('mythril'));

  // Across several deep floors, high-tier ores unlock but remain rare compared to bedrock ores
  const r5OreIds = new Set<string>();
  for (let s = 100; s < 108; s++) {
    const floor = generateCaveFloor(22, s);
    for (const ore of floor.ores) {
      for (const d of ore.drops) r5OreIds.add(d.oreId);
    }
  }
  assert.ok(
    r5OreIds.has('mythril') ||
      r5OreIds.has('emberite') ||
      r5OreIds.has('adamantite') ||
      r5OreIds.has('solarite'),
  );

  const region5 = generateCaveFloor(22, 101);
  const avgR1Hp = region1.enemies.reduce((s, e) => s + e.maxHp, 0) / region1.enemies.length;
  const avgR5Hp = region5.enemies.reduce((s, e) => s + e.maxHp, 0) / region5.enemies.length;
  assert.ok(avgR5Hp > avgR1Hp * 2.5);
});

test('forge strike timing grades return exact quality point tiers', () => {
  assert.deepEqual(
    { grade: evaluateForgeStrike(0).grade, pts: evaluateForgeStrike(0).points },
    { grade: 'god', pts: 10 },
  );
  assert.deepEqual(
    { grade: evaluateForgeStrike(0.04).grade, pts: evaluateForgeStrike(0.04).points },
    { grade: 'perfect', pts: 5 },
  );
  assert.deepEqual(
    { grade: evaluateForgeStrike(-0.15).grade, pts: evaluateForgeStrike(-0.15).points },
    { grade: 'great', pts: 3 },
  );
  assert.deepEqual(
    { grade: evaluateForgeStrike(0.32).grade, pts: evaluateForgeStrike(0.32).points },
    { grade: 'good', pts: 1 },
  );
  assert.deepEqual(
    { grade: evaluateForgeStrike(-0.55).grade, pts: evaluateForgeStrike(-0.55).points },
    { grade: 'ok', pts: 0 },
  );
  assert.deepEqual(
    { grade: evaluateForgeStrike(0.88).grade, pts: evaluateForgeStrike(0.88).points },
    { grade: 'bad', pts: -1 },
  );
});

test('forge hit FX config maps smoke, sparks, slow motion, and holy light to each grade', () => {
  const bad = getStrikeFxConfig('bad');
  const ok = getStrikeFxConfig('ok');
  const good = getStrikeFxConfig('good');
  const great = getStrikeFxConfig('great');
  const perfect = getStrikeFxConfig('perfect');
  const god = getStrikeFxConfig('god');

  assert.ok(bad.smokeCount > 0);
  assert.equal(bad.sparkCount, 0);
  assert.equal(bad.slowMotionMs, 0);

  assert.equal(ok.smokeCount, 0);
  assert.equal(ok.sparkCount, 0);
  assert.equal(ok.slowMotionMs, 0);
  assert.equal(ok.holyLight, false);

  assert.ok(good.sparkCount > 0);
  assert.ok(great.sparkCount > good.sparkCount);
  assert.ok(perfect.sparkCount > great.sparkCount);
  assert.ok(perfect.slowMotionMs > 0 && perfect.slowMotionScale < 0.5);
  assert.equal(perfect.holyLight, false);

  assert.ok(god.slowMotionMs >= perfect.slowMotionMs);
  assert.ok(god.slowMotionScale < 0.5);
  assert.equal(god.holyLight, true);
});

test('all 6 rarities have at least 3 ores and Coal is marked as furnace fuel', () => {
  assert.deepEqual(RARITY_ORDER, [
    'common',
    'uncommon',
    'rare',
    'epic',
    'legendary',
    'mythical',
    'celestial',
  ]);

  assert.equal(ORES.coal.isFuel, true);
  assert.equal(ORES.coal.rarity, 'fuel');
  assert.equal(ORES.copper.rarity, 'common');
  assert.equal(ORES.iron.rarity, 'uncommon');
  assert.equal(ORES.silver.rarity, 'rare');
  assert.equal(ORES.gold.rarity, 'epic');
  assert.equal(ORES.emberite.rarity, 'legendary');
  assert.equal(ORES.mythril.rarity, 'legendary');
  assert.equal(ORES.starcore.rarity, 'mythical');

  for (const rarity of RARITY_ORDER) {
    const oresInRarity = FORGEABLE_ORE_ORDER.filter((id) => ORES[id].rarity === rarity);
    assert.ok(
      oresInRarity.length >= 3,
      `rarity ${rarity} should have at least 3 forgeable ores (got ${oresInRarity.length})`,
    );
  }
});

test('crucible validates 1 to 5 non-fuel ores, rejects coal fuel, and deducts duplicates cleanly', () => {
  const inv = EMPTY_INVENTORY();
  inv.copper = 3;
  inv.tin = 2;
  inv.coal = 5;

  assert.equal(canForgeWithOres(inv, []), false);
  assert.equal(canForgeWithOres(inv, ['coal']), false);
  assert.equal(canForgeWithOres(inv, ['copper', 'coal']), false);
  assert.equal(canForgeWithOres(inv, ['copper', 'copper', 'copper', 'copper']), false);
  assert.equal(
    canForgeWithOres(inv, ['copper', 'copper', 'copper', 'tin', 'tin', 'tin']),
    false,
  );
  assert.equal(canForgeWithOres(inv, ['copper', 'copper', 'copper', 'tin']), true);

  const after = deductSelectedOres(inv, ['copper', 'copper', 'tin']);
  assert.ok(after !== null);
  assert.equal(after.copper, 1);
  assert.equal(after.tin, 1);
  assert.equal(after.coal, 5);
});

test('furnace smelts 3 non-fuel ores + 1 coal into -28% compressed alloys usable to pack more ores at the anvil', () => {
  const inv = EMPTY_INVENTORY();
  inv.copper = 2;
  inv.tin = 1;
  inv.emberite = 1;
  inv.mythril = 2;
  inv.coal = 0;

  // Needs coal fuel
  assert.equal(canSmeltAlloy(inv, ['copper', 'copper', 'tin']), false);
  assert.equal(smeltAlloy(inv, ['copper', 'copper', 'tin']), null);

  inv.coal = 2;
  // Cannot put coal into the 3 ore slots or use fewer/more than 3 ores
  assert.equal(canSmeltAlloy(inv, ['copper', 'tin']), false);
  assert.equal(canSmeltAlloy(inv, ['copper', 'tin', 'coal']), false);
  assert.equal(canSmeltAlloy(inv, ['copper', 'copper', 'tin']), true);

  const rawBronzePower = ORES.copper.forgePower * 2 + ORES.tin.forgePower;
  const bronzeRes = smeltAlloy(inv, ['copper', 'copper', 'tin'], 'alloy_bronze_1');
  assert.ok(bronzeRes !== null);
  assert.equal(bronzeRes.alloy.name, 'Bronze Alloy');
  assert.equal(bronzeRes.alloy.rarity, 'common');
  assert.equal(bronzeRes.alloy.forgePower, Math.max(1, Math.round(rawBronzePower * 0.72)));
  assert.ok(bronzeRes.alloy.forgePower < rawBronzePower);
  assert.equal(bronzeRes.nextStash.coal, 1);
  assert.equal(bronzeRes.nextStash.copper, 0);
  assert.equal(bronzeRes.nextStash.tin, 0);

  const rawDragonPower = ORES.emberite.forgePower + ORES.mythril.forgePower * 2;
  const dragonRes = smeltAlloy(
    bronzeRes.nextStash,
    ['emberite', 'mythril', 'mythril'],
    'alloy_dragon_1',
  );
  assert.ok(dragonRes !== null);
  assert.equal(dragonRes.alloy.name, 'Dragonsteel Alloy');
  assert.equal(dragonRes.alloy.rarity, 'legendary');
  assert.equal(dragonRes.alloy.forgePower, Math.max(1, Math.round(rawDragonPower * 0.72)));
  assert.ok(dragonRes.alloy.forgePower < rawDragonPower);
  assert.equal(dragonRes.nextStash.coal, 0);

  const alloys = [bronzeRes.alloy, dragonRes.alloy];
  // Can forge at anvil with a smelted alloy + raw ores, and deducts cleanly
  assert.equal(
    canForgeWithCrucible(dragonRes.nextStash, alloys, [
      { kind: 'alloy', alloyId: dragonRes.alloy.id },
      { kind: 'alloy', alloyId: dragonRes.alloy.id },
    ]),
    false,
  );
  assert.equal(
    canForgeWithCrucible(dragonRes.nextStash, alloys, [
      { kind: 'alloy', alloyId: dragonRes.alloy.id },
    ]),
    true,
  );

  const singleAlloyBlade = computeForgedItem(
    'weapon',
    [{ kind: 'alloy', alloyId: dragonRes.alloy.id }],
    10,
    alloys,
  );
  const threeRawBlade = computeForgedItem('weapon', ['emberite', 'mythril', 'mythril'], 10);
  assert.ok(singleAlloyBlade.damage < threeRawBlade.damage);

  const fiveDragonAlloys = Array.from({ length: 5 }, (_, idx) => ({
    ...dragonRes.alloy,
    id: `alloy_dragon_pack_${idx}`,
  }));
  const packedAlloyBlade = computeForgedItem(
    'weapon',
    fiveDragonAlloys.map((a) => ({ kind: 'alloy' as const, alloyId: a.id })),
    10,
    fiveDragonAlloys,
  );
  const fiveRawBlade = computeForgedItem(
    'weapon',
    ['mythril', 'mythril', 'mythril', 'mythril', 'emberite'],
    10,
  );
  assert.ok(packedAlloyBlade.damage > fiveRawBlade.damage);

  const deducted = deductCrucibleIngredients(dragonRes.nextStash, alloys, [
    { kind: 'alloy', alloyId: dragonRes.alloy.id },
  ]);
  assert.ok(deducted !== null);
  assert.equal(deducted.nextAlloys.length, 1);
  assert.equal(deducted.nextAlloys[0].id, bronzeRes.alloy.id);
});

test('forged items scale from ore choice, ore count (up to 5), and quality points', () => {
  const oneCopper = computeForgedItem('weapon', ['copper'], 0);
  const fiveCopper = computeForgedItem('weapon', ['copper', 'copper', 'copper', 'copper', 'copper'], 0);
  const fiveCopperPerfect = computeForgedItem(
    'weapon',
    ['copper', 'copper', 'copper', 'copper', 'copper'],
    15,
  );
  const fiveMythrilGod = computeForgedItem(
    'weapon',
    ['mythril', 'mythril', 'mythril', 'mythril', 'mythril'],
    95,
  );

  assert.ok(fiveCopper.damage > oneCopper.damage);
  assert.ok(fiveCopperPerfect.damage > fiveCopper.damage);
  assert.ok(fiveMythrilGod.damage > fiveCopperPerfect.damage);
  assert.equal(fiveMythrilGod.qualityLabel, 'Godforged');

  const ironPick = computeForgedItem('pickaxe', ['copper', 'copper', 'iron'], 5);
  assert.equal(ironPick.unlockTier, 3);
  assert.ok(ironPick.minePower > STARTER_PICKAXE.minePower);
});

test('mining hit scales with forged pickaxe unlock tier and power', () => {
  const starterCopper = computeMiningHit(STARTER_PICKAXE, 'copper');
  assert.equal(starterCopper.effective, true);

  const starterMythril = computeMiningHit(STARTER_PICKAXE, 'mythril');
  assert.equal(starterMythril.effective, false);
  assert.equal(starterMythril.requiredTier, ORES.mythril.tierRequired);

  const forgedMythrilPick = computeForgedItem('pickaxe', ['mythril', 'mythril', 'mythril'], 50);
  const mythrilHit = computeMiningHit(forgedMythrilPick, 'mythril');
  assert.equal(mythrilHit.effective, true);
  assert.ok(mythrilHit.damage > 60);
});

test('weapon hit calculates damage with zero knockback, pickaxe deals zero monster damage, and checks kill state', () => {
  const forgedBlade = computeForgedItem('weapon', ['copper', 'copper', 'copper'], 3);
  assert.equal(forgedBlade.knockback, 0);
  assert.equal(STARTER_WEAPON.knockback, 0);
  assert.equal(STARTER_PICKAXE.knockback, 0);

  const hit = computeWeaponHit(forgedBlade, 20, 1, 0, false);
  assert.equal(hit.damage, forgedBlade.damage);
  assert.equal(hit.knockbackVx, 0);
  assert.equal(hit.knockbackVy, 0);
  assert.equal(hit.isKill, true);
  assert.ok(forgedBlade.damage > STARTER_WEAPON.damage);

  const pickHit = computeWeaponHit(forgedBlade, 20, 1, 0, true);
  assert.equal(pickHit.damage, 0);
  assert.equal(pickHit.elementalDamage, 0);
  assert.equal(pickHit.totalDamage, 0);
  assert.equal(pickHit.knockbackVx, 0);
  assert.equal(pickHit.knockbackVy, 0);
  assert.equal(pickHit.isKill, false);
});

test('banking satchel transfers ores to stash and cave defeat drops partial unbanked haul', () => {
  const stash = EMPTY_INVENTORY();
  stash.copper = 4;
  const satchel = EMPTY_INVENTORY();
  satchel.copper = 6;
  satchel.iron = 3;

  const defeat = applyCaveDefeat(satchel);
  assert.equal(defeat.lostCount, 3);
  assert.equal(defeat.keptSatchel.copper, 4);
  assert.equal(defeat.keptSatchel.iron, 2);

  const banked = bankSatchelToStash(stash, defeat.keptSatchel);
  assert.equal(banked.nextStash.copper, 8);
  assert.equal(banked.nextStash.iron, 2);
});

test('secret codes ALLMINE and SMACK apply expected rewards and auto God Hit', () => {
  const baseSettings = { screenShake: true, soundEnabled: true, autoGodHit: false };
  const baseStash = EMPTY_INVENTORY();

  const emptyRes = redeemSecretCode('   ', baseStash, baseSettings);
  assert.equal(emptyRes.ok, false);

  const badRes = redeemSecretCode('NOPE', baseStash, baseSettings);
  assert.equal(badRes.ok, false);

  const allMineRes = redeemSecretCode(' allmine ', baseStash, baseSettings);
  assert.equal(allMineRes.ok, true);
  for (const id of ORE_ORDER) {
    assert.equal(allMineRes.nextStash[id], 99);
  }

  const smackRes = redeemSecretCode('smack', allMineRes.nextStash, allMineRes.nextSettings);
  assert.equal(smackRes.ok, true);
  assert.equal(smackRes.nextSettings.autoGodHit, true);

  // Even an extreme edge position (-0.98) evaluates as God Hit (+10) when autoGodHit is active
  const forcedGod = evaluateForgeStrike(-0.98, smackRes.nextSettings.autoGodHit);
  assert.equal(forcedGod.grade, 'god');
  assert.equal(forcedGod.points, 10);
});

test('5 elemental gems require 2 same-type same-level gems + Essences to merge up to Lv 5 and fuse onto weapons', () => {
  assert.deepEqual(GEM_ORDER, ['ruby', 'sapphire', 'emerald', 'topaz', 'onyx', 'amethyst']);
  assert.equal(GEMS.ruby.element, 'fire');
  assert.equal(GEMS.sapphire.element, 'ice');
  assert.equal(GEMS.emerald.element, 'poison');
  assert.equal(GEMS.topaz.element, 'lightning');
  assert.equal(GEMS.onyx.element, 'gravity');
  assert.equal(GEMS.onyx.evolvedName, 'Zeta Onyx');
  assert.equal(GEMS.amethyst.element, 'orbit');
  assert.equal(GEMS.amethyst.evolvedName, 'Beta Amethyst');
  assert.equal(MAX_GEM_LEVEL, 5);

  // Only 1 Lv 1 Ruby -> cannot upgrade even with plenty of Essences
  const singleBag: SocketGem[] = [
    { id: 'g_ruby_1', type: 'ruby', level: 1 },
    { id: 'g_sapphire_1', type: 'sapphire', level: 1 },
    { id: 'g_ruby_lv2_mismatch', type: 'ruby', level: 2 },
  ];
  assert.equal(canUpgradeGem(singleBag, 'g_ruby_1', 99), false);
  assert.equal(upgradeGem(singleBag, 'g_ruby_1', 99), null);

  // Seed 2 matching gems per tier to step g_ruby_a from Lv 1 -> Lv 5
  let bag: SocketGem[] = [
    { id: 'g_ruby_a', type: 'ruby', level: 1 },
    { id: 'g_ruby_b', type: 'ruby', level: 1 },
    { id: 'g_ruby_lv2', type: 'ruby', level: 2 },
    { id: 'g_ruby_lv3', type: 'ruby', level: 3 },
    { id: 'g_ruby_lv4', type: 'ruby', level: 4 },
    { id: 'g_sapphire_1', type: 'sapphire', level: 1 },
    { id: 'g_sapphire_2', type: 'sapphire', level: 1 },
  ];
  // Total Essences needed from Lv 1 -> 5 is 3 + 6 + 10 + 15 = 34
  let essences = 40;
  assert.equal(canUpgradeGem(bag, 'g_ruby_a', essences), true);

  for (let expectedLv = 2; expectedLv <= MAX_GEM_LEVEL; expectedLv++) {
    const cost = getGemUpgradeCost(expectedLv - 1);
    assert.ok(cost > 0);
    const res = upgradeGem(bag, 'g_ruby_a', essences);
    assert.ok(res !== null);
    bag = res.nextGems;
    essences = res.nextEssences;
    assert.equal(res.upgradedGem.level, expectedLv);
  }

  assert.equal(essences, 6);
  // Cannot level past Lv 5 even with another Lv 5 copy
  const bagWithExtra5 = [...bag, { id: 'g_ruby_5b', type: 'ruby' as const, level: 5 }];
  assert.equal(canUpgradeGem(bagWithExtra5, 'g_ruby_a', 999), false);
  assert.equal(upgradeGem(bagWithExtra5, 'g_ruby_a', 999), null);

  // Fuse Lv 5 Ruby onto a forged sword
  const sword = computeForgedItem('weapon', ['copper', 'copper', 'copper'], 5);
  const fused = fuseGemToWeapon(sword, bag, 'g_ruby_a');
  assert.ok(fused !== null);
  assert.deepEqual(fused.nextWeapon.infusedGem, { type: 'ruby', level: 5 });

  // Elemental damage scales by gem level and adds onto weapon hit (but not pickaxe fallback)
  const lv1Dmg = getGemElementalDamage({ type: 'sapphire', level: 1 });
  const lv5Dmg = getGemElementalDamage(fused.nextWeapon.infusedGem);
  assert.ok(lv5Dmg > lv1Dmg * 3);

  const fireHit = computeWeaponHit(fused.nextWeapon, 200, 1, 0, false);
  assert.equal(fireHit.damage, sword.damage);
  assert.equal(fireHit.elementalDamage, lv5Dmg);
  assert.equal(fireHit.totalDamage, sword.damage + lv5Dmg);
  assert.equal(fireHit.element, 'fire');

  const pickFallback = computeWeaponHit(fused.nextWeapon, 200, 1, 0, true);
  assert.equal(pickFallback.damage, 0);
  assert.equal(pickFallback.elementalDamage, 0);
  assert.equal(pickFallback.totalDamage, 0);
  assert.equal(pickFallback.element, null);
  assert.equal(pickFallback.isKill, false);

  // Swapping Sapphire onto the weapon returns the Lv 5 Ruby back to the bag
  const swapped = fuseGemToWeapon(fused.nextWeapon, fused.nextGems, 'g_sapphire_1');
  assert.ok(swapped !== null);
  assert.deepEqual(swapped.nextWeapon.infusedGem, { type: 'sapphire', level: 1 });
  assert.equal(swapped.previousGemReturned?.type, 'ruby');
  assert.equal(swapped.previousGemReturned?.level, 5);
  assert.ok(swapped.nextGems.some((g) => g.type === 'ruby' && g.level === 5));

  // Upgrading the currently fused Lv 1 Sapphire on the sword consumes the matching Lv 1 Sapphire in the bag + Essences
  assert.equal(canUpgradeWeaponInfusedGem(swapped.nextWeapon, swapped.nextGems, essences), true);
  const directUp = upgradeWeaponInfusedGem(swapped.nextWeapon, swapped.nextGems, essences);
  assert.ok(directUp !== null);
  assert.equal(directUp.nextWeapon.infusedGem?.level, 2);
  assert.equal(directUp.nextGems.some((g) => g.id === 'g_sapphire_2'), false);
  // Cannot upgrade weapon gem again to Lv 3 without a Lv 2 Sapphire in the bag
  assert.equal(canUpgradeWeaponInfusedGem(directUp.nextWeapon, directUp.nextGems, 999), false);
});

test('monsters drop Essences, cave ore nodes very rarely carry gems, and defeat retains partial treasures', () => {
  assert.ok(getMonsterEssenceDrop('slime', 1) >= 1);
  assert.ok(getMonsterEssenceDrop('obsidian_golem', 22) > getMonsterEssenceDrop('slime', 1));

  // Normal rocks drop gems around ~5% (4.5% shallow -> 6.0% deep)
  assert.ok(getRockGemDropChance(1) >= 0.04 && getRockGemDropChance(1) <= 0.055);
  assert.ok(getRockGemDropChance(30) >= 0.05 && getRockGemDropChance(30) <= 0.07);
  let foundGems = 0;
  for (let d = 15; d <= 30; d++) {
    for (let s = 1; s <= 15; s++) {
      const cave = generateCaveFloor(d, 777 + d * 31 + s);
      for (const rock of cave.ores) {
        if (rock.gemDrop) {
          assert.ok(GEM_ORDER.includes(rock.gemDrop));
          foundGems += 1;
        }
      }
    }
  }
  assert.ok(foundGems > 0, 'deep cave rocks should still very rarely contain elemental gems');

  const defeat = applyCaveTreasureDefeat(10, [
    { id: 'a', type: 'ruby', level: 1 },
    { id: 'b', type: 'topaz', level: 1 },
    { id: 'c', type: 'emerald', level: 1 },
  ]);
  assert.equal(defeat.lostEssences, 3);
  assert.equal(defeat.keptEssences, 7);
  assert.equal(defeat.lostGems, 1);
  assert.equal(defeat.keptGems.length, 2);
});

test('Lv 5 gems evolve into Omega Ruby, Alpha Sapphire, Delta Emerald, and Gamma Topaz with boosted damage', () => {
  assert.equal(GEMS.ruby.evolvedName, 'Omega Ruby');
  assert.equal(GEMS.sapphire.evolvedName, 'Alpha Sapphire');
  assert.equal(GEMS.emerald.evolvedName, 'Delta Emerald');
  assert.equal(GEMS.topaz.evolvedName, 'Gamma Topaz');

  const lv4Ruby: SocketGem = { id: 'r4', type: 'ruby', level: 4 };
  const lv5Gems: SocketGem[] = [
    { id: 'r5', type: 'ruby', level: 5 },
    { id: 's5', type: 'sapphire', level: 5 },
    { id: 'e5', type: 'emerald', level: 5 },
    { id: 't5', type: 'topaz', level: 5 },
  ];

  // Cannot evolve below Lv 5 or without enough Essences
  assert.equal(canEvolveGem(lv4Ruby, 99), false);
  assert.equal(evolveGem([lv4Ruby], 'r4', 99), null);
  assert.equal(canEvolveGem(lv5Gems[0], GEM_EVOLVE_COST - 1), false);
  assert.equal(evolveGem(lv5Gems, 'r5', GEM_EVOLVE_COST - 1), null);

  // Evolve Omega Ruby in bag
  const evoRuby = evolveGem(lv5Gems, 'r5', GEM_EVOLVE_COST);
  assert.ok(evoRuby !== null);
  assert.equal(evoRuby.nextEssences, 0);
  assert.equal(evoRuby.evolvedGem.evolved, true);
  assert.equal(getGemDisplayName(evoRuby.evolvedGem), 'Omega Ruby');
  assert.equal(getGemElementalDamage(evoRuby.evolvedGem), GEM_EVOLVED_ELEMENTAL_DAMAGE);
  // Cannot evolve twice
  assert.equal(canEvolveGem(evoRuby.evolvedGem, 99), false);
  assert.equal(evolveGem(evoRuby.nextGems, 'r5', 99), null);

  // Fuse Omega Ruby onto weapon, check computeWeaponHit evolved flag & damage
  const sword = computeForgedItem('weapon', ['mythril', 'mythril', 'mythril'], 5);
  const fusedOmega = fuseGemToWeapon(sword, evoRuby.nextGems, 'r5');
  assert.ok(fusedOmega !== null);
  assert.equal(fusedOmega.nextWeapon.infusedGem?.evolved, true);

  const hit = computeWeaponHit(fusedOmega.nextWeapon, 200, 1, 0, false);
  assert.equal(hit.evolved, true);
  assert.equal(hit.element, 'fire');
  assert.equal(hit.elementalDamage, GEM_EVOLVED_ELEMENTAL_DAMAGE);

  // Swapping Lv 5 Sapphire onto the sword preserves Omega Ruby's evolved state in the bag
  const swapped = fuseGemToWeapon(fusedOmega.nextWeapon, fusedOmega.nextGems, 's5');
  assert.ok(swapped !== null);
  assert.equal(swapped.previousGemReturned?.evolved, true);
  assert.ok(swapped.nextGems.some((g) => g.type === 'ruby' && g.evolved === true));
  assert.equal(swapped.nextWeapon.infusedGem?.type, 'sapphire');
  assert.equal(Boolean(swapped.nextWeapon.infusedGem?.evolved), false);

  // Evolve the fused Lv 5 Sapphire directly on the sword into Alpha Sapphire
  const directEvo = evolveWeaponInfusedGem(swapped.nextWeapon, GEM_EVOLVE_COST);
  assert.ok(directEvo !== null);
  assert.equal(directEvo.nextWeapon.infusedGem?.evolved, true);
  assert.equal(getGemDisplayName(directEvo.nextWeapon.infusedGem), 'Alpha Sapphire');
});

test('normal Topaz chains lightning up to 4 enemies and Gamma Topaz summons a thunder cloud', () => {
  assert.equal(TOPAZ_CHAIN_MAX_TARGETS, 4);
  assert.match(GEMS.topaz.effectText, /4 enemies/i);
  assert.match(GEMS.topaz.evolvedEffectText, /thunder cloud/i);

  const nearbyEnemies = [
    { id: 2, x: 50, y: 0 },
    { id: 3, x: 110, y: 0 },
    { id: 4, x: 170, y: 0 },
    { id: 5, x: 230, y: 0 },
    { id: 6, x: 280, y: 0 }, // 5th enemy should not be chained beyond 4 hops
    { id: 7, x: 600, y: 600 }, // out of range
  ];

  const chained = selectLightningChainTargets(1, 0, 0, nearbyEnemies);
  assert.deepEqual(
    chained.map((e) => e.id),
    [2, 3, 4, 5],
  );
});

test('forging line speed is tuned slower and every 5th cave level spawns a boss', () => {
  assert.ok(FORGE_NEEDLE_BASE_SPEED < 2.1);
  assert.ok(FORGE_NEEDLE_STEP_SPEED <= 0.35);

  for (const d of [1, 4, 6, 9, 11, 29]) {
    assert.equal(isBossDepth(d), false);
    const floor = generateCaveFloor(d, 555 + d);
    assert.equal(floor.enemies.some((e) => e.isBoss), false);
  }

  const expectedBosses: Record<number, string> = {
    5: 'mole_king',
    10: 'haywire_lawnmower',
    15: 'toaster_overlord',
    20: 'disco_skeleton',
    25: 'knit_mech',
    30: 'cosmic_duck',
  };

  for (const [depthStr, expectedKind] of Object.entries(expectedBosses)) {
    const depth = Number(depthStr);
    assert.equal(isBossDepth(depth), true);
    assert.equal(getBossKindForDepth(depth), expectedKind);
    const floor = generateCaveFloor(depth, 900 + depth);
    const bosses = floor.enemies.filter((e) => e.isBoss);
    assert.equal(bosses.length, 1);
    assert.equal(bosses[0].kind, expectedKind);
    assert.ok(getMonsterEssenceDrop(bosses[0].kind, depth) >= 9);
  }
});

test('bellows heating phase lasts 5s, rises on pumps, falls when idle, caps at 40 quality pts, and melts into ore-based sludge alloys on overheat', () => {
  assert.equal(FORGE_HEAT_DURATION_SEC, 5);
  assert.equal(FORGE_HEAT_MAX_POINTS, 40);

  // Pumping raises heat; idle dt drops heat
  const pumped = stepForgeHeat(0.2, 0.016, 2);
  assert.equal(pumped.overheated, false);
  assert.ok(pumped.nextHeat > 0.2);

  const cooled = stepForgeHeat(pumped.nextHeat, 0.5, 0);
  assert.equal(cooled.overheated, false);
  assert.ok(cooled.nextHeat < pumped.nextHeat);

  // Spamming past the top melts down
  const meltdown = stepForgeHeat(0.95, 0, 1);
  assert.equal(meltdown.overheated, true);
  assert.equal(meltdown.nextHeat, 1);

  // Scoring peaks at 40 in the middle of the vertical bar
  const centerEval = evaluateForgeHeat(0.5);
  assert.equal(centerEval.points, 40);
  assert.equal(centerEval.grade, 'white_hot');
  assert.equal(centerEval.overheated, false);

  const blazingEval = evaluateForgeHeat(0.42);
  assert.equal(blazingEval.points, 30);

  const glowingEval = evaluateForgeHeat(0.65);
  assert.equal(glowingEval.points, 20);

  const warmEval = evaluateForgeHeat(0.25);
  assert.equal(warmEval.points, 10);

  const coldEval = evaluateForgeHeat(0.03);
  assert.equal(coldEval.points, 0);

  const overheatEval = evaluateForgeHeat(1);
  assert.equal(overheatEval.overheated, true);
  assert.equal(overheatEval.points, 0);

  // Sludge salvage returns alloys scaled to input ores without power exploits
  const copperSludge = computeSludgeSalvage(['copper', 'copper'], [], 'test_cu');
  assert.equal(copperSludge.length, 2);
  assert.ok(copperSludge[0].name.includes('Sludge'));
  assert.ok(copperSludge[0].name.includes('Copper'));
  assert.equal(copperSludge[0].rarity, 'common');
  const copperTotalPower = copperSludge.reduce((s, a) => s + a.forgePower, 0);
  assert.ok(copperTotalPower < ORES.copper.forgePower * 2);

  const mythrilSludge = computeSludgeSalvage(
    ['emberite', 'mythril', 'mythril', 'mythril', 'starcore'],
    [],
    'test_my',
  );
  assert.equal(mythrilSludge.length, 3);
  assert.ok(mythrilSludge.some((a) => a.forgeTier >= 6));
  const mythrilTotalPower = mythrilSludge.reduce((s, a) => s + a.forgePower, 0);
  assert.ok(mythrilTotalPower > copperTotalPower * 4);
});

test('quality point scaling stays balanced up to 100 pts and monsters gain deeper HP, attack, and capped 20% DR', () => {
  // Quality scaling rebalance for max 100 pts (40 heat + 30 hammer + 30 quench)
  const sword0 = computeForgedItem('weapon', ['iron', 'iron', 'iron'], 0);
  const sword10 = computeForgedItem('weapon', ['iron', 'iron', 'iron'], 10);
  const sword100 = computeForgedItem('weapon', ['iron', 'iron', 'iron'], 100);

  // Each quality point gives a gentle +0.42% boost so 100 pts reaches 1.42x and a Godforged Nickel Blade takes many hits vs Giant Mole King
  assert.ok(sword10.damage > sword0.damage);
  assert.ok(sword10.damage <= Math.ceil(sword0.damage * 1.08));
  assert.ok(sword100.damage > sword0.damage * 1.35 && sword100.damage < sword0.damage * 1.48);

  const godNickelSword = computeForgedItem(
    'weapon',
    ['nickel', 'nickel', 'nickel', 'nickel', 'nickel'],
    100,
  );
  assert.equal(godNickelSword.qualityLabel, 'Godforged');
  const moleKingFloor = generateCaveFloor(5, 321);
  const moleKing = moleKingFloor.enemies.find((e) => e.kind === 'mole_king')!;
  const hitVsMoleKing = computeWeaponHit(
    godNickelSword,
    moleKing.hp,
    1,
    0,
    false,
    moleKing.damageReduction ?? 0,
  );
  const hitsToKillMoleKing = Math.ceil(moleKing.maxHp / hitVsMoleKing.totalDamage);
  assert.ok(
    hitsToKillMoleKing >= 10,
    `Godforged Nickel Sword should not burst Giant Mole King (took ${hitsToKillMoleKing} hits at ${hitVsMoleKing.totalDamage} dmg vs ${moleKing.maxHp} HP)`,
  );

  // Depth HP & attack damage scaling grows steadily deeper down
  const d1 = getEnemyDepthScaling(1);
  const d5 = getEnemyDepthScaling(5);
  const d15 = getEnemyDepthScaling(15);
  const d25 = getEnemyDepthScaling(25);
  const d30 = getEnemyDepthScaling(30);

  assert.ok(d5.hpScale > d1.hpScale && d15.hpScale > d5.hpScale && d25.hpScale > d15.hpScale && d30.hpScale > d25.hpScale);
  assert.ok(d5.dmgScale > d1.dmgScale && d15.dmgScale > d5.dmgScale && d25.dmgScale > d15.dmgScale && d30.dmgScale > d25.dmgScale);

  // Monster DR scales per depth & 5-depth tiers, and caps at 20% (MAX_MONSTER_DR = 0.2)
  assert.equal(MAX_MONSTER_DR, 0.2);
  assert.ok(Math.abs(getMonsterDamageReduction(1) - 0.01) < 1e-9);
  assert.ok(Math.abs(getMonsterDamageReduction(5) - 0.065) < 1e-9);
  assert.ok(Math.abs(getMonsterDamageReduction(10) - 0.13) < 1e-9);
  assert.ok(Math.abs(getMonsterDamageReduction(20) - 0.2) < 1e-9);
  assert.ok(Math.abs(getMonsterDamageReduction(30) - 0.2) < 1e-9);

  assert.equal(applyEnemyDamageReduction(100, getMonsterDamageReduction(10)), 87);
  assert.equal(applyEnemyDamageReduction(100, getMonsterDamageReduction(30)), 80);
  assert.equal(applyEnemyDamageReduction(100, 0.95), 80);

  // Spawned enemies on depth 20 carry capped 20% DR
  const cave20 = generateCaveFloor(20, 404);
  assert.ok(cave20.enemies.length > 0);
  for (const enemy of cave20.enemies) {
    const expectedDr = getMonsterDamageReduction(20, Boolean(enemy.isBoss));
    assert.ok(expectedDr <= 0.2);
    assert.ok(Math.abs((enemy.damageReduction ?? 0) - expectedDr) < 1e-9);
  }

  const baseHit = computeWeaponHit(sword100, 500, 1, 0, false, 0);
  const drHit = computeWeaponHit(sword100, 500, 1, 0, false, getMonsterDamageReduction(20));
  assert.equal(drHit.totalDamage, Math.round(baseHit.totalDamage * (1 - getMonsterDamageReduction(20))));
});

test('secret codes BURN, DEEP, BLING, GHOSTY grant expected unlocks and monster essence drops are much rarer', () => {
  const baseSettings = {
    screenShake: true,
    soundEnabled: true,
    autoGodHit: false,
    autoWhiteHot: false,
  };
  const baseStash = EMPTY_INVENTORY();

  // BURN: auto White-Hot in forge heating without overheating or cooling
  const burnRes = redeemSecretCode('burn', baseStash, baseSettings);
  assert.equal(burnRes.ok, true);
  assert.equal(burnRes.nextSettings.autoWhiteHot, true);
  const burnPump = stepForgeHeat(0.95, 0, 5, burnRes.nextSettings.autoWhiteHot);
  assert.equal(burnPump.overheated, false);
  assert.equal(burnPump.nextHeat, 0.5);
  const burnCool = stepForgeHeat(0.1, 4, 0, burnRes.nextSettings.autoWhiteHot);
  assert.equal(burnCool.nextHeat, 0.5);
  const burnEval = evaluateForgeHeat(0.05, burnRes.nextSettings.autoWhiteHot);
  assert.equal(burnEval.grade, 'white_hot');
  assert.equal(burnEval.points, FORGE_HEAT_MAX_POINTS);

  // DEEP: unlock depths 1..30
  const deepRes = redeemSecretCode('deep', baseStash, burnRes.nextSettings, { maxDepthReached: 1 });
  assert.equal(deepRes.ok, true);
  assert.equal(deepRes.nextMaxDepthReached, MAX_CAVE_DEPTH);

  // BLING: all 4 base Lv 1 gems + all 4 evolved Lv 5 gems
  const blingRes = redeemSecretCode('BLING', baseStash, deepRes.nextSettings, { gems: [] });
  assert.equal(blingRes.ok, true);
  assert.equal(blingRes.nextGems.length, GEM_ORDER.length * 2);
  for (const gemType of GEM_ORDER) {
    assert.ok(blingRes.nextGems.some((g) => g.type === gemType && g.level === 1 && !g.evolved));
    assert.ok(
      blingRes.nextGems.some((g) => g.type === gemType && g.level === MAX_GEM_LEVEL && g.evolved),
    );
  }

  // GHOSTY: +999 Essences
  const ghostyRes = redeemSecretCode('ghosty', baseStash, deepRes.nextSettings, { essences: 12 });
  assert.equal(ghostyRes.ok, true);
  assert.equal(ghostyRes.nextEssences, 1011);

  // Regular monster essence drops are WAY rarer (e.g. 5% shallow, 10% mid, 14-22% deep), while bosses stay 100%
  assert.ok(getMonsterEssenceDropChance('slime', 1) <= 0.08);
  assert.ok(getMonsterEssenceDropChance('bat', 12) <= 0.12);
  assert.ok(getMonsterEssenceDropChance('obsidian_golem', 25) <= 0.25);
  assert.equal(getMonsterEssenceDrop('slime', 1, 0.5), 0);
  assert.equal(getMonsterEssenceDrop('bat', 15, 0.35), 0);
  assert.ok(getMonsterEssenceDrop('slime', 1, 0.01) >= 1);
  assert.equal(getMonsterEssenceDropChance('mole_king', 5), 1);
  assert.ok(getMonsterEssenceDrop('mole_king', 5, 0.99) >= 9);
});

test('remade 100-pt forging tiers, pickaxe ore drop bonus, rare deep high-tier ores & gems, and buffed bosses', () => {
  // 1. Forging tiers span the full -8..100 quality point scale
  assert.equal(getQualityLabel(-3), 'Botched');
  assert.equal(getQualityLabel(0), 'Crude');
  assert.equal(getQualityLabel(9), 'Crude');
  assert.equal(getQualityLabel(10), 'Tempered');
  assert.equal(getQualityLabel(26), 'Fine');
  assert.equal(getQualityLabel(44), 'Superior');
  assert.equal(getQualityLabel(62), 'Masterwork');
  assert.equal(getQualityLabel(78), 'Mythic');
  assert.equal(getQualityLabel(92), 'Godforged');
  assert.equal(getQualityLabel(100), 'Godforged');
  assert.equal(getQualityLabel(50, true), 'Cosmic');

  // 2. Better pickaxes increase ore drop rates
  assert.equal(getPickaxeOreDropRateBonus(STARTER_PICKAXE), 0);
  assert.equal(rollPickaxeOreDropAmount(3, STARTER_PICKAXE, () => 0.1), 3);

  const ironPick = computeForgedItem('pickaxe', ['iron', 'iron', 'iron'], 45);
  const voidPick = computeForgedItem('pickaxe', ['voidium', 'voidium', 'voidium', 'voidium', 'voidium'], 96);
  const ironBonus = getPickaxeOreDropRateBonus(ironPick);
  const voidBonus = getPickaxeOreDropRateBonus(voidPick);
  assert.ok(ironBonus > 0.4);
  assert.ok(voidBonus > ironBonus && voidBonus >= 1.5);
  assert.ok(rollPickaxeOreDropAmount(2, voidPick, () => 0.1) >= 5);

  // 3. High-tier & mythical ores are VERY rare even in Depth 30
  let totalOresD30 = 0;
  let mythicOresD30 = 0;
  for (let s = 1; s <= 120; s++) {
    const cave = generateCaveFloor(30, s * 17);
    for (const rock of cave.ores) {
      for (const d of rock.drops) {
        if (ORES[d.oreId].isFuel) continue;
        totalOresD30 += d.amount;
        if (ORES[d.oreId].rarity === 'mythical') {
          mythicOresD30 += d.amount;
        }
      }
    }
  }
  const mythicShare = mythicOresD30 / Math.max(1, totalOresD30);
  assert.ok(mythicShare > 0 && mythicShare < 0.06, `mythic share on D30 was ${mythicShare}`);

  // 4. Gem drops from normal rocks are around ~5%, scaled up slightly by depth
  const gemD1 = getRockGemDropChance(1);
  const gemD15 = getRockGemDropChance(15);
  const gemD30 = getRockGemDropChance(30);
  assert.ok(gemD1 >= 0.04 && gemD1 <= 0.06);
  assert.ok(gemD15 > gemD1 && gemD30 > gemD15);
  assert.ok(gemD30 <= 0.1);

  // 5. Bosses have much higher HP and higher DR than normal monsters on the same depth
  for (const depth of [5, 15, 30]) {
    const cave = generateCaveFloor(depth, 500 + depth);
    const boss = cave.enemies.find((e) => e.isBoss)!;
    const mobs = cave.enemies.filter((e) => !e.isBoss);
    const avgMobHp = mobs.reduce((s, e) => s + e.maxHp, 0) / mobs.length;
    const mobDr = getMonsterDamageReduction(depth, false);
    const bossDr = getMonsterDamageReduction(depth, true);

    assert.ok(boss.maxHp > avgMobHp * 5, `boss HP on D${depth} (${boss.maxHp}) vs mob (${avgMobHp})`);
    assert.ok(bossDr >= mobDr && bossDr <= MAX_MONSTER_DR);
    if (depth === 5) assert.ok(bossDr > mobDr);
    assert.ok(Math.abs((boss.damageReduction ?? 0) - bossDr) < 1e-9);
  }
});

test('monsters get +20% extra HP every 5 depths and use abilities faster with lower cooldowns', () => {
  const d4 = getEnemyDepthScaling(4);
  const d5 = getEnemyDepthScaling(5);
  const d9 = getEnemyDepthScaling(9);
  const d10 = getEnemyDepthScaling(10);
  const d30 = getEnemyDepthScaling(30);

  // Every 5 depth down adds +20% extra HP multiplier (1.2x at D5, 1.4x at D10, 2.2x at D30)
  assert.ok(d5.hpScale >= d4.hpScale * 1.25);
  assert.ok(d10.hpScale >= d9.hpScale * 1.2);
  assert.ok(d30.hpScale > d10.hpScale * 2);

  // Ability timings trigger from wider ranges with shorter windup & cooldowns
  const hopMob = getEnemyAbilityTimings('hop_chaser', false);
  const orbMob = getEnemyAbilityTimings('orbiter', false);
  const chgMob = getEnemyAbilityTimings('charger', false);
  const rngMob = getEnemyAbilityTimings('ranged_kiter', false);
  const chgBoss = getEnemyAbilityTimings('charger', true);

  assert.ok(hopMob.idleCooldownMin <= 0.25);
  assert.ok(orbMob.triggerRange >= 180 && orbMob.recoverDuration + orbMob.postCooldown < 1.0);
  assert.ok(chgMob.triggerRange >= 220 && chgMob.recoverDuration + chgMob.postCooldown < 1.0);
  assert.ok(rngMob.triggerRange >= 280 && rngMob.recoverDuration + rngMob.postCooldown < 1.2);
  assert.ok(chgBoss.recoverDuration < chgMob.recoverDuration && chgBoss.postCooldown < chgMob.postCooldown);
});

test('depth locks gate Furnace (D10) & Gem Infusion (D15), DEEP unlocks both, bosses drop guaranteed first gem, and equipping new sword returns old gem', () => {
  // 1. Depth progression locks
  assert.equal(FURNACE_UNLOCK_DEPTH, 10);
  assert.equal(GEM_SYSTEM_UNLOCK_DEPTH, 15);
  assert.equal(isFurnaceUnlocked(1), false);
  assert.equal(isFurnaceUnlocked(9), false);
  assert.equal(isFurnaceUnlocked(10), true);
  assert.equal(isGemSystemUnlocked(14), false);
  assert.equal(isGemSystemUnlocked(15), true);

  const deepUnlock = redeemSecretCode(
    'DEEP',
    EMPTY_INVENTORY(),
    { screenShake: true, soundEnabled: true, autoGodHit: false },
    { maxDepthReached: 1 },
  );
  assert.equal(deepUnlock.ok, true);
  assert.equal(deepUnlock.nextMaxDepthReached, 30);
  assert.equal(isFurnaceUnlocked(deepUnlock.nextMaxDepthReached), true);
  assert.equal(isGemSystemUnlocked(deepUnlock.nextMaxDepthReached), true);

  // 2. Monsters gain +5% extra HP per depth down
  const d1 = getEnemyDepthScaling(1);
  const d2 = getEnemyDepthScaling(2);
  assert.ok(d2.hpScale - d1.hpScale >= 0.16);

  // 3. Boss first-kill vs rematch gem drop rates
  assert.equal(BOSS_FIRST_KILL_GEM_CHANCE, 1);
  assert.equal(BOSS_REMATCH_GEM_CHANCE, 0.12);
  assert.equal(getBossGemDropChance(5, []), 1);
  assert.equal(getBossGemDropChance(5, [5]), 0.12);
  assert.equal(getBossGemDropChance(10, [5]), 1);

  // 4. Equipping a new sword returns the old sword's infused gem to the bag instead of deleting it
  const oldSword: ForgedGearItem = {
    ...computeForgedItem('weapon', ['iron', 'iron', 'iron'], 10),
    infusedGem: { type: 'topaz', level: 4 },
  };
  const newSword = computeForgedItem('weapon', ['titanium', 'titanium', 'titanium'], 45);
  const equipRes = equipWeaponPreservingGem(
    oldSword,
    newSword,
    [{ id: 'existing_gem', type: 'ruby', level: 1 }],
    'returned_topaz',
  );
  assert.equal(equipRes.nextWeapon.name, newSword.name);
  assert.equal(equipRes.nextWeapon.infusedGem, undefined);
  assert.deepEqual(equipRes.returnedGem, { id: 'returned_topaz', type: 'topaz', level: 4 });
  assert.equal(equipRes.nextGems.length, 2);
  assert.ok(equipRes.nextGems.some((g) => g.id === 'returned_topaz' && g.type === 'topaz' && g.level === 4));
});

test('floor-clear descent lock, anvil 1-6 slots, hammer & bellows upgrades, gear durability/breaking, and backpack selling', () => {
  // 1. Must clear all living monsters on floor before descending
  const mobA = { hp: 20, state: 'idle' as const };
  const mobB = { hp: 0, state: 'ko' as const };
  assert.equal(countLivingEnemies([mobA, mobB]), 1);
  assert.equal(canDescendCaveFloor(1, [mobA, mobB]), false);
  assert.equal(canDescendCaveFloor(1, [mobB]), true);
  assert.equal(canDescendCaveFloor(MAX_CAVE_DEPTH, []), false);

  // 2. Anvil upgrades unlock 1 -> 6 forge slots
  const stash = { ...EMPTY_INVENTORY(), copper: 10, iron: 5 };
  assert.equal(getMaxForgeSlots(1), 1);
  assert.equal(getMaxForgeSlots(6), 6);
  assert.equal(canForgeWithOres(stash, ['copper'], getMaxForgeSlots(1)), true);
  assert.equal(canForgeWithOres(stash, ['copper', 'copper'], getMaxForgeSlots(1)), false);
  assert.equal(deductCrucibleIngredients(stash, [], [{ kind: 'ore', oreId: 'copper' }, { kind: 'ore', oreId: 'iron' }], getMaxForgeSlots(1)), null);
  assert.equal(canForgeWithCrucible(stash, [], [{ kind: 'ore', oreId: 'copper' }, { kind: 'ore', oreId: 'iron' }], getMaxForgeSlots(2)), true);

  // 3. Hammer & Bellows upgrades make timing & heating bars more forgiving up to Lv.6
  const h1 = getHammerForgiveness(1);
  const h5 = getHammerForgiveness(5);
  const h6 = getHammerForgiveness(6);
  assert.ok(h5.godAbs > h1.godAbs && h5.perfectAbs > h1.perfectAbs);
  assert.ok(h6.godAbs > h5.godAbs && h6.perfectAbs > h5.perfectAbs);
  assert.ok(h6.speedScale < h5.speedScale && h5.speedScale < h1.speedScale);
  // A strike at abs 0.032 is only Perfect at Hammer Lv.1 (godAbs=0.02), but becomes God Hit (+10) at Hammer Lv.5 (godAbs=0.038)
  assert.equal(evaluateForgeStrike(0.032, false, 1).grade, 'perfect');
  assert.equal(evaluateForgeStrike(0.032, false, 5).grade, 'god');

  const b1 = getBellowsForgiveness(1);
  const b5 = getBellowsForgiveness(5);
  const b6 = getBellowsForgiveness(6);
  assert.ok(b5.whiteHotDist > b1.whiteHotDist && b5.coolRateMult < b1.coolRateMult);
  assert.ok(b6.whiteHotDist > b5.whiteHotDist && b6.coolRateMult < b5.coolRateMult);
  // Heat 0.57 is only Blazing at Bellows Lv.1, but becomes White-Hot (+40) at Bellows Lv.5
  assert.equal(evaluateForgeHeat(0.57, false, 1).grade, 'ideal');
  assert.equal(evaluateForgeHeat(0.57, false, 5).grade, 'white_hot');
  const cool1 = stepForgeHeat(0.5, 1, 0, false, 1).nextHeat;
  const cool5 = stepForgeHeat(0.5, 1, 0, false, 5).nextHeat;
  assert.ok(cool5 > cool1);

  // 4. Gear durability decreases sell price and breaks at 0
  const freshBlade = computeForgedItem('weapon', ['voidium'], 50);
  const maxDur = freshBlade.maxDurability ?? 60;
  assert.ok(maxDur >= 60);
  assert.equal(getGearDurability(freshBlade), maxDur);
  const fullVal = getGearSellValue(freshBlade);
  assert.ok(fullVal > 20);

  const halfWear = consumeGearDurability(freshBlade, Math.floor(maxDur / 2));
  assert.equal(halfWear.broke, false);
  const halfVal = getGearSellValue(halfWear.nextItem!);
  assert.ok(halfVal < fullVal && halfVal > 0);

  const finalBreak = consumeGearDurability(halfWear.nextItem!, maxDur);
  assert.equal(finalBreak.broke, true);
  assert.equal(finalBreak.nextItem, null);
  assert.equal(getGearSellValue(STARTER_WEAPON), 0);

  // 5. Selling ores & gear and upgrading forge stations with Gold (300 -> 1000 -> 5000 -> 15000 -> 30000)
  const soldOre = sellOreFromStash(stash, 0, 'copper', 4);
  assert.ok(soldOre !== null);
  assert.equal(soldOre.nextStash.copper, 6);
  assert.equal(soldOre.nextGold, 4 * getOreSellValue('copper'));

  const soldGear = sellGearFromBackpack([freshBlade, halfWear.nextItem!], soldOre.nextGold, 0);
  assert.ok(soldGear !== null);
  assert.equal(soldGear.nextBackpack.length, 1);
  assert.equal(soldGear.earned, fullVal);

  const expectedCosts = [300, 1000, 5000, 15000, 30000];
  let curUpgrades = DEFAULT_FORGE_UPGRADES();
  for (let lvl = 1; lvl <= expectedCosts.length; lvl++) {
    const cost = getStationUpgradeCost(lvl);
    assert.equal(cost, expectedCosts[lvl - 1]);
    assert.equal(upgradeStation(cost! - 1, curUpgrades, 'anvil'), null);
    const step = upgradeStation(cost! + 25, curUpgrades, 'anvil');
    assert.ok(step !== null);
    assert.equal(step.newLevel, lvl + 1);
    assert.equal(step.nextGold, 25);
    assert.equal(getMaxForgeSlots(step.nextUpgrades.anvilLevel), lvl + 1);
    curUpgrades = step.nextUpgrades;
  }
  assert.equal(getStationUpgradeCost(6), null);
  assert.equal(upgradeStation(999999, curUpgrades, 'anvil'), null);
});

test('save slots enforce a maximum of 3 slots, support naming/renaming/deleting, and replace oldest or chosen slot when full', () => {
  assert.equal(MAX_SAVE_SLOTS, 3);
  const makeSlot = (id: string, name: string, savedAt: number, depth = 1) => ({
    id,
    name,
    savedAt,
    maxDepthReached: depth,
    gold: depth * 10,
    itemsForged: depth,
    weaponName: 'Iron Blade',
    data: { depth },
  });

  let slots = upsertSaveSlot([], makeSlot('s1', '   Copper Run   ', 100, 3));
  assert.equal(slots.length, 1);
  assert.equal(slots[0].name, 'Copper Run');

  // Empty custom name falls back cleanly
  slots = upsertSaveSlot(slots, makeSlot('s2', '   ', 200, 7));
  assert.equal(slots.length, 2);
  assert.equal(slots[0].name, 'Depth 7 Smithy');

  slots = upsertSaveSlot(slots, makeSlot('s3', 'Deep Dive', 300, 15));
  assert.equal(slots.length, 3);

  // Adding a 4th without replaceSlotId replaces the oldest slot (s1 at savedAt=100)
  slots = upsertSaveSlot(slots, makeSlot('s4', 'Fourth Run', 400, 20));
  assert.equal(slots.length, 3);
  assert.ok(!slots.some((s) => s.id === 's1'));
  assert.ok(slots.some((s) => s.id === 's4'));

  // Targeted replacement overrides the requested slot
  slots = upsertSaveSlot(slots, makeSlot('s5', 'Void Smith', 500, 28), 's2');
  assert.equal(slots.length, 3);
  assert.ok(!slots.some((s) => s.id === 's2'));
  assert.ok(slots.some((s) => s.id === 's5' && s.name === 'Void Smith'));

  // Rename & delete
  slots = renameSaveSlot(slots, 's5', 'Mythic Forger');
  assert.equal(slots.find((s) => s.id === 's5')?.name, 'Mythic Forger');
  slots = deleteSaveSlot(slots, 's3');
  assert.equal(slots.length, 2);
});

test('quench minigame scores up to 30 center bullseyes, penalizes dirt misses, and blasts way-off throws out of atmosphere', () => {
  assert.equal(FORGE_MAX_QUALITY_POINTS, 100);
  assert.equal(QUENCH_MAX_POINTS, 30);
  assert.equal(evaluateQuenchBarrelHit(QUENCH_BARREL_X).points, 30);
  assert.ok(evaluateQuenchBarrelHit(QUENCH_BARREL_X + 32).points < QUENCH_MAX_POINTS);

  const simulateShot = (vx: number, vy: number) => {
    let proj = {
      x: QUENCH_LAUNCH_X,
      y: QUENCH_LAUNCH_Y,
      vx,
      vy,
      prevX: QUENCH_LAUNCH_X,
      prevY: QUENCH_LAUNCH_Y,
      rotation: 0,
    };
    for (let i = 0; i < 200; i++) {
      const step = stepQuenchProjectile(proj, 0.02);
      proj = step.next;
      if (step.result) return step.result;
    }
    return null;
  };

  // 1. Barrel bullseye shot (~413 speed at 0.8 rad hits center of barrel for +30 pts)
  const angle = 0.8;
  const bullseyeRes = simulateShot(-Math.cos(angle) * 413, -Math.sin(angle) * 413);
  assert.ok(bullseyeRes !== null);
  assert.equal(bullseyeRes.outcome, 'barrel');
  assert.equal(bullseyeRes.points, 30);

  // 2. Weak shot lands short on the courtyard dirt
  const dirtRes = simulateShot(-Math.cos(angle) * 305, -Math.sin(angle) * 305);
  assert.ok(dirtRes !== null);
  assert.equal(dirtRes.outcome, 'dirt');
  assert.equal(dirtRes.points, QUENCH_DIRT_PENALTY);

  // 3. Overshot high-power throw flies out of the atmosphere & loses item
  const atmoRes = simulateShot(-Math.cos(angle) * 580, -Math.sin(angle) * 580);
  assert.ok(atmoRes !== null);
  assert.equal(atmoRes.outcome, 'atmosphere');
  assert.equal(atmoRes.points, 0);

  // 4. Aim sweep covers barrel, dirt, and atmosphere outcomes across a cycle
  const seen = new Set<string>();
  for (let t = 0; t < 4.0; t += 0.05) {
    const aim = getQuenchAimState(t);
    const out = simulateShot(aim.vx, aim.vy);
    if (out) seen.add(out.outcome);
  }
  assert.ok(seen.has('barrel') && seen.has('dirt') && seen.has('atmosphere'));
});

test('SPLASH, HARD, COSMIC codes, negative-quality ridiculous names, and orbit meteor Cosmic drops work end-to-end', () => {
  const simulateShot = (vx: number, vy: number) => {
    let proj = {
      x: QUENCH_LAUNCH_X,
      y: QUENCH_LAUNCH_Y,
      vx,
      vy,
      prevX: QUENCH_LAUNCH_X,
      prevY: QUENCH_LAUNCH_Y,
      rotation: 0,
    };
    for (let i = 0; i < 200; i++) {
      const step = stepQuenchProjectile(proj, 0.02);
      proj = step.next;
      if (step.result) return step.result;
    }
    return null;
  };

  // 1. SPLASH unlocks auto bullseye (+30 pts at any timestamp)
  const splashRes = redeemSecretCode(
    'splash',
    EMPTY_INVENTORY(),
    { screenShake: true, soundEnabled: true, autoGodHit: false },
  );
  assert.equal(splashRes.ok, true);
  assert.equal(splashRes.nextSettings.autoBullseyeQuench, true);
  for (const t of [0, 0.7, 1.9, 3.1]) {
    const aim = getQuenchAimState(t, splashRes.nextSettings.autoBullseyeQuench);
    const shot = simulateShot(aim.vx, aim.vy);
    assert.equal(shot?.outcome, 'barrel');
    assert.equal(shot?.points, 30);
  }

  // 2. Negative quality crafts automatically rename to ridiculous names & rank Botched
  const botchedSword = computeForgedItem('weapon', ['mythril', 'mythril'], -8);
  const botchedPick = computeForgedItem('pickaxe', ['copper'], -3);
  const botchedArmor = computeForgedItem('armor', ['iron', 'iron'], -5);
  assert.equal(botchedSword.qualityLabel, 'Botched');
  assert.ok(RIDICULOUS_BOTCHED_NAMES.weapon.includes(botchedSword.name));
  assert.equal(botchedPick.qualityLabel, 'Botched');
  assert.ok(RIDICULOUS_BOTCHED_NAMES.pickaxe.includes(botchedPick.name));
  assert.equal(botchedArmor.qualityLabel, 'Botched');
  assert.ok(RIDICULOUS_BOTCHED_NAMES.armor.includes(botchedArmor.name));

  // 3. Orbit meteor return has a tiny chance (~4%) to drop lost gear back with Cosmic trait
  const orbitedBlueprint = computeForgedItem('weapon', ['titanium', 'titanium', 'titanium'], 100);
  const emptyRoll = rollOrbitMeteorDrop([], () => 0.0);
  assert.equal(emptyRoll.droppedItem, null);
  const missRoll = rollOrbitMeteorDrop([orbitedBlueprint], () => ORBIT_RETURN_CHANCE + 0.01);
  assert.equal(missRoll.droppedItem, null);
  assert.equal(missRoll.nextOrbitGear.length, 1);

  const hitRoll = rollOrbitMeteorDrop([orbitedBlueprint], () => ORBIT_RETURN_CHANCE * 0.5);
  assert.ok(hitRoll.droppedItem !== null);
  assert.equal(hitRoll.nextOrbitGear.length, 0);
  assert.equal(hitRoll.droppedItem.isCosmic, true);
  assert.equal(hitRoll.droppedItem.qualityPoints, 100);
  assert.equal(hitRoll.droppedItem.qualityLabel, 'Cosmic');
  assert.ok(hitRoll.droppedItem.name.startsWith('Cosmic '));

  // 4. HARD disables durability loss globally, and Cosmic items are inherently unbreakable
  const hardRes = redeemSecretCode('hard', EMPTY_INVENTORY(), splashRes.nextSettings);
  assert.equal(hardRes.ok, true);
  assert.equal(hardRes.nextSettings.unbreakableGear, true);

  const wornSword = computeForgedItem('weapon', ['iron'], 20);
  const hardDur = consumeGearDurability(wornSword, 999, hardRes.nextSettings.unbreakableGear);
  assert.equal(hardDur.broke, false);
  assert.equal(getGearDurability(hardDur.nextItem!), getGearDurability(wornSword));

  const cosmicDur = consumeGearDurability(hitRoll.droppedItem, 999, false);
  assert.equal(cosmicDur.broke, false);
  assert.equal(getGearDurability(cosmicDur.nextItem!), getGearDurability(hitRoll.droppedItem));

  // 5. COSMIC infuses all equipped gear (weapon, pickaxe, armor) preserving infused gem
  const equippedSword: ForgedGearItem = {
    ...computeForgedItem('weapon', ['iron', 'iron'], 12),
    infusedGem: { type: 'ruby', level: 3 },
  };
  const cosmicRes = redeemSecretCode('COSMIC', EMPTY_INVENTORY(), hardRes.nextSettings, {
    weapon: equippedSword,
    pickaxe: STARTER_PICKAXE,
    armor: makeCosmicGear(STARTER_ARMOR),
  });
  assert.equal(cosmicRes.ok, true);
  assert.equal(cosmicRes.nextWeapon?.isCosmic, true);
  assert.equal(cosmicRes.nextWeapon?.qualityPoints, 100);
  assert.deepEqual(cosmicRes.nextWeapon?.infusedGem, { type: 'ruby', level: 3 });
  assert.ok((cosmicRes.nextWeapon?.damage ?? 0) > equippedSword.damage);
  assert.equal(cosmicRes.nextPickaxe?.isCosmic, true);
  assert.equal(cosmicRes.nextPickaxe?.qualityPoints, 100);
  assert.equal(cosmicRes.nextArmor?.isCosmic, true);
  assert.equal(cosmicRes.nextArmor?.qualityPoints, 100);
});

test('armor DR & lower HP, Cosmic +20% all stats without double-stacking, GRAVITY & SANTA codes, 4 weapon types with fixed reach/speed, and roll/ability cooldowns', () => {
  // 1. Roll & weapon ability cooldown constants
  assert.equal(ROLL_COOLDOWN, 2);
  assert.equal(WEAPON_ABILITY_COOLDOWN, 5);

  // 2. Armor contributes to damage reduction with lower balanced maxHp
  assert.ok((STARTER_ARMOR.damageReduction ?? 0) > 0);
  assert.equal(STARTER_ARMOR.maxHp, 85);

  const ironArmor = computeForgedItem('armor', ['iron', 'iron', 'iron'], 50);
  const mythrilArmor = computeForgedItem('armor', ['mythril', 'mythril', 'mythril', 'mythril', 'mythril'], 95);
  assert.ok((ironArmor.damageReduction ?? 0) > (STARTER_ARMOR.damageReduction ?? 0));
  assert.ok((mythrilArmor.damageReduction ?? 0) > (ironArmor.damageReduction ?? 0));
  assert.ok((mythrilArmor.damageReduction ?? 0) <= MAX_ARMOR_DR);
  assert.equal(applyPlayerArmorReduction(100, 0.25), 75);
  assert.equal(applyPlayerArmorReduction(100, 0), 100);
  assert.equal(applyPlayerArmorReduction(1, 0.55), 1); // always deals at least 1 damage

  // 3. Cosmic trait boosts all stats by +20% and does not double-stack if re-applied
  assert.equal(COSMIC_STAT_MULT, 1.2);
  const godSword = computeForgedItem('weapon', ['mythril', 'mythril', 'mythril'], 100, [], 'greataxe');
  const cosmicAxe = makeCosmicGear(godSword);
  assert.equal(cosmicAxe.isCosmic, true);
  assert.equal(cosmicAxe.damage, Math.max(1, Math.round(godSword.damage * 1.2)));
  assert.equal(cosmicAxe.range, WEAPON_TYPE_STATS.greataxe.range);
  assert.equal(cosmicAxe.cooldown, WEAPON_TYPE_STATS.greataxe.cooldown);
  // Double-applying makeCosmicGear returns the exact same stats
  const cosmicAxeAgain = makeCosmicGear(cosmicAxe);
  assert.equal(cosmicAxeAgain.damage, cosmicAxe.damage);

  const godArmor = computeForgedItem('armor', ['mythril', 'mythril', 'mythril'], 100);
  const cosmicArmor = makeCosmicGear(godArmor);
  assert.equal(cosmicArmor.maxHp, Math.max(1, Math.round(godArmor.maxHp * 1.2)));
  assert.ok((cosmicArmor.damageReduction ?? 0) > (godArmor.damageReduction ?? 0));
  assert.equal(makeCosmicGear(cosmicArmor).maxHp, cosmicArmor.maxHp);

  const godPick = computeForgedItem('pickaxe', ['mythril', 'mythril'], 100);
  const cosmicPick = makeCosmicGear(godPick);
  assert.equal(cosmicPick.minePower, Math.max(1, Math.round(godPick.minePower * 1.2)));
  assert.equal(makeCosmicGear(cosmicPick).minePower, cosmicPick.minePower);

  // 4. GRAVITY makes orbit weapon return 100%; SANTA enables Christmas theme
  const baseSettings = { screenShake: true, soundEnabled: true, autoGodHit: false };
  const gravRes = redeemSecretCode('gravity', EMPTY_INVENTORY(), baseSettings);
  assert.equal(gravRes.ok, true);
  assert.equal(gravRes.nextSettings.guaranteedOrbitReturn, true);

  const orbitItem = computeForgedItem('weapon', ['titanium'], 40, [], 'katana');
  // Even with rng returning 0.9999, guaranteed = true returns the Cosmic item 100%
  const forcedDrop = rollOrbitMeteorDrop([orbitItem], () => 0.9999, ORBIT_RETURN_CHANCE, gravRes.nextSettings.guaranteedOrbitReturn);
  assert.ok(forcedDrop.droppedItem !== null);
  assert.equal(forcedDrop.droppedItem.isCosmic, true);
  assert.equal(forcedDrop.nextOrbitGear.length, 0);

  const santaRes = redeemSecretCode('SANTA', EMPTY_INVENTORY(), gravRes.nextSettings);
  assert.equal(santaRes.ok, true);
  assert.equal(santaRes.nextSettings.santaTheme, true);

  // 5. Weapon types: fixed range & attack speed independent of quality/slot count, distinct damage multipliers
  assert.deepEqual(WEAPON_ORDER, ['sword', 'greataxe', 'katana', 'dagger']);
  assert.equal(getWeaponType(STARTER_WEAPON), 'sword');

  const crafted = Object.fromEntries(
    WEAPON_ORDER.map((wt) => [wt, computeForgedItem('weapon', ['iron', 'iron', 'iron'], 50, [], wt)]),
  ) as Record<(typeof WEAPON_ORDER)[number], ForgedGearItem>;

  // Fixed range & speed regardless of quality (-8 vs 100) or slot count (1 vs 5)
  for (const wt of WEAPON_ORDER) {
    const low = computeForgedItem('weapon', ['copper'], -8, [], wt);
    const high = computeForgedItem('weapon', ['voidium', 'voidium', 'voidium', 'voidium', 'voidium'], 100, [], wt);
    assert.equal(low.weaponType, wt);
    assert.equal(low.range, WEAPON_TYPE_STATS[wt].range);
    assert.equal(high.range, WEAPON_TYPE_STATS[wt].range);
    assert.equal(low.cooldown, WEAPON_TYPE_STATS[wt].cooldown);
    assert.equal(high.cooldown, WEAPON_TYPE_STATS[wt].cooldown);
  }

  // Ordering checks: greataxe has biggest range & slowest speed; dagger has shortest range & fastest speed
  assert.ok(crafted.greataxe.range > crafted.sword.range);
  assert.ok(crafted.sword.range > crafted.katana.range);
  assert.ok(crafted.katana.range > crafted.dagger.range);

  assert.ok(crafted.greataxe.cooldown > crafted.sword.cooldown);
  assert.ok(crafted.sword.cooldown > crafted.katana.cooldown);
  assert.ok(crafted.katana.cooldown > crafted.dagger.cooldown);

  // Damage multipliers: greataxe 1.5x, katana 1.2x, sword 1.0x, dagger 1.0x
  assert.equal(crafted.dagger.damage, crafted.sword.damage);
  assert.ok(Math.abs(crafted.katana.damage - Math.round(crafted.sword.damage * 1.2)) <= 1);
  assert.ok(Math.abs(crafted.greataxe.damage - Math.round(crafted.sword.damage * 1.5)) <= 1);
});

test('fast slash animation vs hidden between-slash cooldown, 5% sequential orbit roll, and peeking neighbor requests', () => {
  // 1. Slash animations are snappy while recovery cooldowns differ by weapon (dagger has NO extra delay)
  assert.ok(WEAPON_TYPE_STATS.greataxe.swingDuration < WEAPON_TYPE_STATS.greataxe.cooldown);
  assert.ok(WEAPON_TYPE_STATS.sword.swingDuration < WEAPON_TYPE_STATS.sword.cooldown);
  assert.ok(WEAPON_TYPE_STATS.katana.swingDuration < WEAPON_TYPE_STATS.katana.cooldown);
  assert.equal(WEAPON_TYPE_STATS.dagger.swingDuration, WEAPON_TYPE_STATS.dagger.cooldown);
  assert.ok(
    WEAPON_TYPE_STATS.greataxe.cooldown - WEAPON_TYPE_STATS.greataxe.swingDuration >
      WEAPON_TYPE_STATS.sword.cooldown - WEAPON_TYPE_STATS.sword.swingDuration,
  );
  assert.ok(
    WEAPON_TYPE_STATS.sword.cooldown - WEAPON_TYPE_STATS.sword.swingDuration >
      WEAPON_TYPE_STATS.katana.cooldown - WEAPON_TYPE_STATS.katana.swingDuration,
  );

  // 2. Orbit meteor chance is 5%, rolled per item, stopping at the very first item that succeeds
  assert.equal(ORBIT_RETURN_CHANCE, 0.05);
  const itemA = computeForgedItem('weapon', ['copper'], 10, [], 'sword');
  const itemB = computeForgedItem('weapon', ['iron'], 20, [], 'greataxe');
  const itemC = computeForgedItem('weapon', ['titanium'], 30, [], 'katana');
  const seqRolls = [0.8, 0.02, 0.01]; // A misses, B hits (0.02 < 0.05), C must NOT even be rolled!
  let rollCalls = 0;
  const dropRes = rollOrbitMeteorDrop([itemA, itemB, itemC], () => seqRolls[rollCalls++]);
  assert.equal(rollCalls, 2, 'should stop rolling immediately after the first item hits 5%');
  assert.equal(dropRes.droppedItem?.isCosmic, true);
  assert.equal(dropRes.droppedItem?.weaponType, 'greataxe');
  assert.equal(dropRes.nextOrbitGear.length, 2);
  assert.equal(dropRes.nextOrbitGear[0].weaponType, 'sword');
  assert.equal(dropRes.nextOrbitGear[1].weaponType, 'katana');

  // 3. Neighbor fence requests generate oddly specific gear requests with gems/gold/rare ores and match cleanly
  const reqExact = generateNeighborRequest(20, () => 0.01, 'test_nbr');
  assert.equal(reqExact.requirement.kind, 'exact_name');
  assert.ok(reqExact.requirement.exactName);
  const matchingBotched: ForgedGearItem = {
    ...computeForgedItem('weapon', ['copper'], -5),
    name: reqExact.requirement.exactName!,
  };
  const wrongItem = computeForgedItem('weapon', ['iron'], 50);
  assert.equal(doesItemMatchNeighborRequest(matchingBotched, reqExact.requirement), true);
  assert.equal(doesItemMatchNeighborRequest(wrongItem, reqExact.requirement), false);
  assert.ok(formatNeighborReward(reqExact.reward).length > 3);

  const reqBotchedAny = { kind: 'botched_any' as const, label: 'Any Botched Gear' };
  assert.equal(doesItemMatchNeighborRequest(matchingBotched, reqBotchedAny), true);
  assert.equal(doesItemMatchNeighborRequest(wrongItem, reqBotchedAny), false);

  const reqAxe = { kind: 'weapon_type' as const, label: 'Any Great Axe', weaponType: 'greataxe' as const };
  assert.equal(doesItemMatchNeighborRequest(itemB, reqAxe), true);
  assert.equal(doesItemMatchNeighborRequest(itemA, reqAxe), false);
});

test('sparkling ores (~3%, extra loot, 70% gems), Master weapon codes (zero ability CD), and Onyx / Zeta Onyx gravity cluster', () => {
  // 1. Sparkling ore rates & richer drops
  assert.equal(SPARKLING_ORE_CHANCE, 0.03);
  assert.equal(SPARKLING_ORE_GEM_CHANCE, 0.7);
  let totalRocks = 0;
  let sparklingRocks = 0;
  let sparklingOreSum = 0;
  let normalOreSum = 0;
  let normalCount = 0;
  let sparklingGems = 0;
  for (let s = 1; s <= 120; s++) {
    const cave = generateCaveFloor(25, 4200 + s * 17);
    for (const ore of cave.ores) {
      totalRocks += 1;
      const nonCoal = ore.drops.filter((d) => d.oreId !== 'coal').reduce((a, d) => a + d.amount, 0);
      if (ore.sparkling) {
        sparklingRocks += 1;
        sparklingOreSum += nonCoal;
        if (ore.gemDrop) sparklingGems += 1;
      } else {
        normalCount += 1;
        normalOreSum += nonCoal;
      }
    }
  }
  const sparkleShare = sparklingRocks / Math.max(1, totalRocks);
  assert.ok(sparklingRocks > 0 && sparkleShare > 0.01 && sparkleShare < 0.08, `sparkleShare=${sparkleShare}`);
  assert.ok(
    sparklingOreSum / sparklingRocks > (normalOreSum / Math.max(1, normalCount)) * 1.8,
    'sparkling ores should drop significantly more loot than normal ores',
  );
  assert.ok(sparklingGems / sparklingRocks > 0.35, 'sparkling ores should drop gems at ~70% rate');

  // 2. Master weapon codes copy best weapon of that type with isMaster = true
  const baseStash = EMPTY_INVENTORY();
  const baseSettings = { screenShake: true, soundEnabled: true, autoGodHit: false };
  const weakSword = computeForgedItem('weapon', ['copper'], 10, [], 'sword');
  const strongSword = computeForgedItem('weapon', ['adamantite'], 90, [], 'sword');
  const strongAxe = computeForgedItem('weapon', ['mythril'], 80, [], 'greataxe');

  const ms = redeemSecretCode('MASTERS', baseStash, baseSettings, {
    weapon: weakSword,
    backpackGear: [strongSword, strongAxe],
  });
  assert.equal(ms.ok, true);
  assert.equal(ms.isMasterGrant, true);
  assert.equal(ms.nextWeapon?.isMaster, true);
  assert.equal(ms.nextWeapon?.weaponType, 'sword');
  assert.equal(ms.nextWeapon?.damage, strongSword.damage);

  const mg = redeemSecretCode('MASTERG', baseStash, baseSettings, {
    weapon: weakSword,
    backpackGear: [strongSword, strongAxe],
  });
  assert.equal(mg.nextWeapon?.isMaster, true);
  assert.equal(mg.nextWeapon?.weaponType, 'greataxe');
  assert.equal(mg.nextWeapon?.damage, strongAxe.damage);

  const mk = createMasterWeapon('katana', strongSword, [strongAxe]);
  assert.equal(mk.isMaster, true);
  assert.equal(mk.weaponType, 'katana');

  const md = redeemSecretCode('MASTERD', baseStash, baseSettings, {
    weapon: strongSword,
    backpackGear: [],
  });
  assert.equal(md.nextWeapon?.isMaster, true);
  assert.equal(md.nextWeapon?.weaponType, 'dagger');

  // Normal forging never creates Master tier
  assert.ok(!strongSword.isMaster);

  // 3. Onyx / Zeta Onyx gravity cluster stays in front of weapon, away from player hitbox, with ZERO stun
  assert.equal(ONYX_GRAVITY_LOCK_SECONDS, 0);
  const cluster = computeGravityClusterPoint(100, 100, 0, 56);
  assert.ok(cluster.x >= 146, 'gravity cluster must pull enemies in front of the weapon');
  assert.equal(Math.round(cluster.y), 100);
});

test('MASTER, MASTERP (10x drops), CELESTIAL codes, halved Celestial CD, and Fortune boost', async () => {
  const {
    WEAPON_ABILITY_COOLDOWN,
    WEAPON_TYPE_STATS,
    getAbilityCooldownForItem,
    rollPickaxeOreDropAmount,
  } = await import('./logic');
  const baseStash = EMPTY_INVENTORY();
  const baseSettings = { screenShake: true, soundEnabled: true, autoGodHit: false };
  const w = computeForgedItem('weapon', ['mythril'], 50, [], 'sword');
  const p = computeForgedItem('pickaxe', ['mythril'], 50);
  const a = computeForgedItem('armor', ['mythril'], 50);

  // MASTER hybrid sword: Great Axe range/damage, Dagger speed/cooldown, Katana Blink ability
  const mh = redeemSecretCode('MASTER', baseStash, baseSettings, { weapon: w, backpackGear: [] });
  assert.equal(mh.ok, true);
  assert.equal(mh.nextWeapon?.isMaster, true);
  assert.equal(mh.nextWeapon?.weaponType, 'master');
  assert.equal(WEAPON_TYPE_STATS.master.swingDuration, WEAPON_TYPE_STATS.dagger.swingDuration);
  assert.equal(WEAPON_TYPE_STATS.master.cooldown, WEAPON_TYPE_STATS.dagger.cooldown);
  assert.equal(WEAPON_TYPE_STATS.master.range, WEAPON_TYPE_STATS.greataxe.range);
  assert.equal(WEAPON_TYPE_STATS.master.arcHalf, WEAPON_TYPE_STATS.greataxe.arcHalf);
  assert.equal(mh.nextWeapon?.range, WEAPON_TYPE_STATS.greataxe.range);
  assert.equal(mh.nextWeapon?.cooldown, WEAPON_TYPE_STATS.dagger.cooldown);
  assert.equal(mh.nextWeapon?.abilityWeaponType, 'katana');
  assert.ok((mh.nextWeapon?.damage ?? 0) > w.damage);
  assert.equal(getAbilityCooldownForItem(mh.nextWeapon), 0);

  // MASTERP pickaxe: 10x ore drops + zero Fortune CD
  const mp = redeemSecretCode('MASTERP', baseStash, baseSettings, { pickaxe: p, backpackGear: [] });
  assert.equal(mp.ok, true);
  assert.equal(mp.nextPickaxe?.isMaster, true);
  assert.equal(mp.nextPickaxe?.dropRateMult, 10);
  const normalDrops = rollPickaxeOreDropAmount(2, p, () => 0.99, false);
  const masterPDrops = rollPickaxeOreDropAmount(2, mp.nextPickaxe!, () => 0.99, false);
  assert.equal(masterPDrops, normalDrops * 10);
  const fortuneDrops = rollPickaxeOreDropAmount(2, p, () => 0.99, true);
  assert.ok(fortuneDrops > normalDrops);

  // CELESTIAL code upgrades all equipped gear and halves ability cooldown
  const cel = redeemSecretCode('CELESTIAL', baseStash, baseSettings, {
    weapon: w,
    pickaxe: p,
    armor: a,
  });
  assert.equal(cel.ok, true);
  assert.equal(cel.nextWeapon?.isCelestial, true);
  assert.equal(cel.nextPickaxe?.isCelestial, true);
  assert.equal(cel.nextArmor?.isCelestial, true);
  assert.equal(
    getAbilityCooldownForItem(cel.nextWeapon, WEAPON_ABILITY_COOLDOWN),
    WEAPON_ABILITY_COOLDOWN * 0.5,
  );
});

test('Caves are larger (58x44), contain more monsters & ores, and hide secret dungeon doors', () => {
  let doorCount = 0;
  let totalEnemies = 0;
  let totalOres = 0;
  const trials = 40;
  for (let i = 0; i < trials; i++) {
    const cave = generateCaveFloor(3 + (i % 8), 8000 + i * 97);
    assert.equal(cave.grid.width, 58);
    assert.equal(cave.grid.height, 44);
    totalEnemies += cave.enemies.length;
    totalOres += cave.ores.length;
    if (cave.grid.secretDoorX !== undefined && cave.grid.secretDoorY !== undefined) {
      doorCount += 1;
      const idx = cave.grid.secretDoorY * cave.grid.width + cave.grid.secretDoorX;
      assert.equal(cave.grid.tiles[idx], 0, 'secret door must sit on a reachable floor tile');
    }
  }
  assert.ok(doorCount >= 6 && doorCount <= 34, `expected ~45% secret doors, got ${doorCount}/${trials}`);
  assert.ok(totalEnemies / trials >= 9, `expected larger enemy count per floor, got ${totalEnemies / trials}`);
  assert.ok(totalOres / trials >= 7, `expected larger ore rock count per floor, got ${totalOres / trials}`);
});
