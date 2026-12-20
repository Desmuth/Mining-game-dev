import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EMPTY_INVENTORY } from './data';
import { redeemSecretCode } from './logic';
import { GAMEPLAY_CHEAT_CODES } from './pvpLogic';
import {
  MAX_EQUIPPED_RACES,
  RACES,
  RACES_BY_RARITY,
  RACE_ORDER,
  RACE_ROLL_COST,
  computeRaceBonuses,
  getEffectiveForgeUpgrades,
  normalizeRaceState,
  rollRace,
  toggleEquipRace,
  unlockAllRaces,
} from './races';

describe('Race system', () => {
  it('defines 6 rarity tiers with strictly 3 Mythic races', () => {
    const tiers = Object.keys(RACES_BY_RARITY);
    assert.deepEqual(tiers.sort(), ['common', 'epic', 'legendary', 'mythic', 'rare', 'uncommon']);
    assert.equal(RACES_BY_RARITY.mythic.length, 3);
    assert.deepEqual([...RACES_BY_RARITY.mythic].sort(), ['ancient_dwarf', 'dragonborn', 'vampire']);
    assert.equal(RACE_ROLL_COST, 50);
    assert.equal(MAX_EQUIPPED_RACES, 3);
  });

  it('defaults to only human owned and equipped', () => {
    const state = normalizeRaceState(undefined, undefined);
    assert.deepEqual(state.ownedRaces, ['human']);
    assert.deepEqual(state.equippedRaces, ['human']);
  });

  it('rollRace produces valid races across tiers', () => {
    const seen = new Set<string>();
    const samples = [0, 0.45, 0.73, 0.89, 0.97, 0.995];
    for (const v of samples) {
      const r = rollRace(() => v);
      assert.ok(r.id in RACES);
      seen.add(r.rarity);
    }
    assert.ok(seen.has('common'));
    assert.ok(seen.has('uncommon'));
    assert.ok(seen.has('rare'));
    assert.ok(seen.has('epic'));
    assert.ok(seen.has('legendary'));
    assert.ok(seen.has('mythic'));
  });

  it('enforces owned-only and max 3 equipped races', () => {
    const owned = ['human', 'elf', 'dwarf', 'orc'] as const;
    const lockedAttempt = toggleEquipRace(owned, ['human'], 'dragonborn');
    assert.equal(lockedAttempt.ok, false);
    assert.deepEqual(lockedAttempt.equippedRaces, ['human']);

    const eq2 = toggleEquipRace(owned, ['human'], 'elf');
    assert.equal(eq2.ok, true);
    const eq3 = toggleEquipRace(owned, eq2.equippedRaces, 'dwarf');
    assert.equal(eq3.ok, true);
    assert.equal(eq3.equippedRaces.length, 3);

    const overCap = toggleEquipRace(owned, eq3.equippedRaces, 'orc');
    assert.equal(overCap.ok, false);
    assert.equal(overCap.equippedRaces.length, 3);

    const uneq = toggleEquipRace(owned, eq3.equippedRaces, 'elf');
    assert.equal(uneq.ok, true);
    assert.deepEqual(uneq.equippedRaces, ['human', 'dwarf']);
  });

  it('applies Dragonborn +10% bonus on stats and Vampire 1% heal on kill', () => {
    const db = computeRaceBonuses(['dragonborn']);
    assert.equal(db.damageMult.toFixed(2), '1.10');
    assert.equal(db.gemDamageMult.toFixed(2), '1.10');
    assert.equal(db.defenseBonus.toFixed(2), '0.10');
    assert.equal(db.maxHpMult.toFixed(2), '1.10');
    assert.equal(db.minePowerMult.toFixed(2), '1.10');
    assert.equal(db.cooldownMult.toFixed(2), '0.90');

    const vamp = computeRaceBonuses(['vampire']);
    assert.equal(vamp.healOnKillPct, 0.01);
  });

  it('applies Dwarf (+1) and Ancient Dwarf (+3) forge level bonuses and stacks them to +4', () => {
    const base = { anvilLevel: 2, hammerLevel: 3, bellowsLevel: 4 };
    assert.deepEqual(getEffectiveForgeUpgrades(base, ['dwarf']), {
      anvilLevel: 3,
      hammerLevel: 4,
      bellowsLevel: 5,
    });
    assert.deepEqual(getEffectiveForgeUpgrades(base, ['ancient_dwarf']), {
      anvilLevel: 5,
      hammerLevel: 6,
      bellowsLevel: 7,
    });
    assert.deepEqual(getEffectiveForgeUpgrades(base, ['dwarf', 'ancient_dwarf']), {
      anvilLevel: 6,
      hammerLevel: 7,
      bellowsLevel: 8,
    });
  });

  it('redeems secret code RUN to unlock every race', () => {
    assert.ok(GAMEPLAY_CHEAT_CODES.has('RUN'));
    const res = redeemSecretCode(
      'run',
      EMPTY_INVENTORY(),
      {
        screenShake: true,
        soundEnabled: true,
        autoGodHit: false,
        autoWhiteHot: false,
        autoBullseyeQuench: false,
        unbreakableGear: false,
        guaranteedOrbitReturn: false,
        santaTheme: false,
      },
    );
    assert.equal(res.ok, true);
    assert.equal(res.unlockAllRaces, true);
    assert.equal(unlockAllRaces().length, RACE_ORDER.length);
  });
});
