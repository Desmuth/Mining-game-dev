import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_ARMOR, STARTER_WEAPON } from './data';
import {
  GAMEPLAY_CHEAT_CODES,
  PVP_ARENA_W,
  PVP_COUNTDOWN_SECONDS,
  PVP_ROUND_BANNER_SECONDS,
  buildPvpLoadout,
  canStartPvpMatch,
  computePvpCameraTarget,
  computePvpRivalIndicator,
  createInitialPvpState,
  generateRoomCode,
  getPvpCameraZoom,
  hasSaveUsedCheats,
  isValidRoomCode,
  normalizeRoomCode,
  pvpScreenToWorld,
  roomCodeToPeerId,
  stepPvpSimulation,
  triggerPvpAbility,
  triggerPvpRoll,
  type PvpInputState,
} from './pvpLogic';
import type { ForgedGearItem, GameSettings, GemType } from './types';

const CLEAN_SETTINGS: GameSettings = {
  screenShake: true,
  soundEnabled: true,
  autoGodHit: false,
  autoWhiteHot: false,
  autoBullseyeQuench: false,
  unbreakableGear: false,
  guaranteedOrbitReturn: false,
  santaTheme: false,
};

const IDLE_INPUT: PvpInputState = {
  moveX: 0,
  moveY: 0,
  aimX: PVP_ARENA_W / 2,
  aimY: 296,
  attackHeld: false,
};

function makeWeapon(
  overrides: Partial<ForgedGearItem> = {},
): ForgedGearItem {
  return {
    ...STARTER_WEAPON,
    damage: 32,
    weaponType: 'sword',
    infusedGem: null,
    ...overrides,
  };
}

function makeGem(type: GemType, level = 3, evolved = false) {
  return { type, level, evolved };
}

test('room code helpers generate, normalize, validate, and map to peer IDs', () => {
  const wordCode = generateRoomCode(() => 0.1);
  assert.equal(isValidRoomCode(wordCode), true);
  assert.equal(wordCode.length, 4);

  const randomCode = generateRoomCode(() => 0.9);
  assert.equal(isValidRoomCode(randomCode), true);
  assert.equal(randomCode.length, 4);

  assert.equal(normalizeRoomCode('mo-1e!x'), 'MOEX');
  assert.equal(normalizeRoomCode('ab'), 'AB');
  assert.equal(isValidRoomCode('AB'), false);
  assert.equal(isValidRoomCode('1234'), false);
  assert.equal(roomCodeToPeerId('mole'), 'hh-duel-v1-MOLE');
});

test('cheat detection flags gameplay codes, master gear, and cheat toggles, but not SANTA', () => {
  assert.equal(GAMEPLAY_CHEAT_CODES.has('SANTA'), false);
  assert.equal(
    hasSaveUsedCheats(makeWeapon(), { ...CLEAN_SETTINGS, santaTheme: true }, ['SANTA']),
    false,
  );
  assert.equal(hasSaveUsedCheats(makeWeapon(), CLEAN_SETTINGS, ['ALLMINE']), true);
  assert.equal(hasSaveUsedCheats(makeWeapon({ isMaster: true }), CLEAN_SETTINGS, []), true);
  assert.equal(
    hasSaveUsedCheats(makeWeapon(), { ...CLEAN_SETTINGS, autoGodHit: true }, []),
    true,
  );

  const clean = buildPvpLoadout('Alice', makeWeapon(), STARTER_ARMOR, CLEAN_SETTINGS, []);
  const cheated = buildPvpLoadout('Bob', makeWeapon(), STARTER_ARMOR, CLEAN_SETTINGS, ['GRAVITY']);

  assert.equal(clean.usedCheats, false);
  assert.equal(cheated.usedCheats, true);
  assert.deepEqual(cheated.cheatCodesUsed, ['GRAVITY']);

  assert.equal(canStartPvpMatch(clean, null, false).ok, false);
  assert.equal(canStartPvpMatch(clean, cheated, false).ok, true);
  assert.equal(canStartPvpMatch(clean, cheated, true).ok, false);
  assert.equal(canStartPvpMatch(clean, clean, true).ok, true);
});

test('roll provides i-frames that dodge incoming hits', () => {
  const hostL = buildPvpLoadout('Host', makeWeapon({ weaponType: 'katana', damage: 45 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const guestL = buildPvpLoadout('Guest', makeWeapon({ weaponType: 'sword', damage: 30 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const state = createInitialPvpState(hostL, guestL);
  state.phase = 'fighting';
  state.host.x = 400;
  state.host.y = 300;
  state.guest.x = 432;
  state.guest.y = 300;

  const hpBefore = state.guest.hp;
  assert.equal(triggerPvpRoll(state, 'guest', { ...IDLE_INPUT, moveX: 1 }), true);
  assert.equal(triggerPvpAbility(state, 'host', { ...IDLE_INPUT, aimX: 432, aimY: 300 }, hostL, guestL), true);
  assert.equal(state.guest.hp, hpBefore);
  assert.equal(state.floatEvents.some((e) => e.text === 'DODGED!'), true);
});

test('all four weapon abilities execute distinctly and Master weapons have zero cooldown', () => {
  // Sword dash-slash
  const swordL = buildPvpLoadout('S', makeWeapon({ weaponType: 'sword', damage: 30 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const targetL = buildPvpLoadout('T', makeWeapon(), STARTER_ARMOR, CLEAN_SETTINGS);
  const s1 = createInitialPvpState(swordL, targetL);
  s1.phase = 'fighting';
  s1.host.x = 300;
  s1.guest.x = 340;
  const gHp1 = s1.guest.hp;
  assert.equal(triggerPvpAbility(s1, 'host', { ...IDLE_INPUT, aimX: 500, aimY: s1.host.y }, swordL, targetL), true);
  for (let i = 0; i < 6; i++) {
    stepPvpSimulation(s1, IDLE_INPUT, IDLE_INPUT, swordL, targetL, 0.03);
  }
  assert.ok(s1.guest.hp < gHp1, 'Sword dash should deal damage passing through opponent');

  // Great Axe spin
  const axeL = buildPvpLoadout('A', makeWeapon({ weaponType: 'greataxe', damage: 36 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const s2 = createInitialPvpState(axeL, targetL);
  s2.phase = 'fighting';
  s2.host.x = 300;
  s2.guest.x = 350;
  const gHp2 = s2.guest.hp;
  assert.equal(triggerPvpAbility(s2, 'host', IDLE_INPUT, axeL, targetL), true);
  stepPvpSimulation(s2, IDLE_INPUT, IDLE_INPUT, axeL, targetL, 0.04);
  assert.ok(s2.guest.hp < gHp2, 'Great Axe spin should damage nearby opponent');

  // Katana face-blink
  const katanaL = buildPvpLoadout('K', makeWeapon({ weaponType: 'katana', damage: 30, isMaster: true }), STARTER_ARMOR, CLEAN_SETTINGS);
  const s3 = createInitialPvpState(katanaL, targetL);
  s3.phase = 'fighting';
  s3.host.x = 200;
  s3.guest.x = 600;
  const gHp3 = s3.guest.hp;
  assert.equal(triggerPvpAbility(s3, 'host', IDLE_INPUT, katanaL, targetL), true);
  assert.ok(Math.abs(s3.host.x - s3.guest.x) < 50, 'Katana should blink in front of opponent');
  assert.ok(s3.guest.hp < gHp3, 'Katana blink should slash opponent');
  assert.equal(s3.host.abilityCooldown, 0, 'Master weapon must have zero ability cooldown');

  // Dagger boomerang throw (out & back)
  const daggerL = buildPvpLoadout('D', makeWeapon({ weaponType: 'dagger', damage: 24 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const s4 = createInitialPvpState(daggerL, targetL);
  s4.phase = 'fighting';
  s4.host.x = 300;
  s4.host.y = 300;
  s4.guest.x = 400;
  s4.guest.y = 300;
  assert.equal(triggerPvpAbility(s4, 'host', { ...IDLE_INPUT, aimX: 500, aimY: 300 }, daggerL, targetL), true);
  assert.equal(s4.daggers.length, 1);
  for (let i = 0; i < 45; i++) {
    stepPvpSimulation(s4, IDLE_INPUT, IDLE_INPUT, daggerL, targetL, 0.03);
  }
  assert.ok(
    s4.floatEvents.some((e) => e.text.startsWith('THROW')) &&
      s4.floatEvents.some((e) => e.text.startsWith('RETURN')),
    'Dagger should hit on both outgoing throw and return flight',
  );
});

test('all five elemental gem effects apply in PvP including evolved hazards and Onyx reflect/implode', () => {
  const targetL = buildPvpLoadout('Target', makeWeapon(), STARTER_ARMOR, CLEAN_SETTINGS);

  const testGem = (gemType: GemType, evolved: boolean) => {
    const hostL = buildPvpLoadout(
      'GemUser',
      makeWeapon({ weaponType: 'katana', damage: 22, infusedGem: makeGem(gemType, 5, evolved) }),
      STARTER_ARMOR,
      CLEAN_SETTINGS,
    );
    const s = createInitialPvpState(hostL, targetL);
    s.phase = 'fighting';
    s.host.x = 300;
    s.guest.x = 340;
    triggerPvpAbility(s, 'host', IDLE_INPUT, hostL, targetL);
    return s;
  };

  const ruby = testGem('ruby', true);
  assert.ok(ruby.guest.burnTimer > 0);
  assert.ok(ruby.hazards.some((h) => h.kind === 'lava'));

  const sapphire = testGem('sapphire', true);
  assert.ok(sapphire.guest.chillTimer > 0);
  assert.ok(sapphire.guest.freezeTimer > 0);
  assert.ok(sapphire.hazards.some((h) => h.kind === 'ice_pillar'));

  const emerald = testGem('emerald', true);
  assert.ok(emerald.guest.poisonTimer > 0);
  assert.ok(emerald.hazards.some((h) => h.kind === 'toxic_cloud'));

  const topaz = testGem('topaz', true);
  assert.ok(topaz.lightningArcs.length > 0);
  assert.ok(topaz.hazards.some((h) => h.kind === 'thunder_cloud'));

  const onyxL = buildPvpLoadout(
    'Onyx',
    makeWeapon({ weaponType: 'katana', damage: 22, infusedGem: makeGem('onyx', 5, true) }),
    STARTER_ARMOR,
    CLEAN_SETTINGS,
  );
  const onyx = createInitialPvpState(onyxL, targetL);
  onyx.phase = 'fighting';
  onyx.host.x = 300;
  onyx.host.y = 300;
  onyx.guest.x = 390;
  onyx.guest.y = 300;
  onyx.daggers.push({
    id: 99,
    owner: 'guest',
    x: 345,
    y: 300,
    vx: -300,
    vy: 0,
    phase: 'out',
    age: 0.1,
    rotation: 0,
    damage: 20,
    color: '#999',
    accentColor: '#fff',
    isCosmic: false,
    hitOut: false,
    hitBack: false,
  });
  triggerPvpAbility(onyx, 'host', IDLE_INPUT, onyxL, targetL);
  assert.ok(onyx.guest.gravityLockTimer > 0);
  assert.equal(onyx.daggers[0].owner, 'host', 'Onyx pulse should reflect enemy dagger');
  assert.ok(onyx.hazards.some((h) => h.kind === 'onyx_implosion'));

  const hpBeforeImplode = onyx.guest.hp;
  for (let i = 0; i < 20; i++) {
    stepPvpSimulation(onyx, IDLE_INPUT, IDLE_INPUT, onyxL, targetL, 0.03);
  }
  assert.ok(onyx.guest.hp < hpBeforeImplode, 'Zeta Onyx implosion should deal burst damage');
});

test('Best-of-3 transitions through round_end, match_end, and synchronized rematch reset', () => {
  const hostL = buildPvpLoadout('Host', makeWeapon({ damage: 50 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const guestL = buildPvpLoadout('Guest', makeWeapon({ damage: 20 }), STARTER_ARMOR, CLEAN_SETTINGS);
  const state = createInitialPvpState(hostL, guestL);
  assert.equal(state.phase, 'countdown');

  // Advance past countdown
  for (let i = 0; i < Math.ceil(PVP_COUNTDOWN_SECONDS / 0.05) + 1; i++) {
    stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.05);
  }
  assert.equal(state.phase, 'fighting');

  // Round 1 win
  state.guest.hp = 0;
  stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.02);
  assert.equal(state.phase, 'round_end');
  assert.equal(state.roundWinner, 'host');
  assert.equal(state.hostWins, 1);

  for (let i = 0; i < Math.ceil(PVP_ROUND_BANNER_SECONDS / 0.05) + 1; i++) {
    stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.05);
  }
  assert.equal(state.phase, 'countdown');
  assert.equal(state.roundNumber, 2);

  // Round 2 win -> match_end
  state.phase = 'fighting';
  state.guest.hp = 0;
  stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.02);
  assert.equal(state.hostWins, 2);
  for (let i = 0; i < Math.ceil(PVP_ROUND_BANNER_SECONDS / 0.05) + 1; i++) {
    stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.05);
  }
  assert.equal(state.phase, 'match_end');
  assert.equal(state.matchWinner, 'host');

  // Rematch requires both players ready
  state.rematchHostReady = true;
  stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.05);
  assert.equal(state.phase, 'match_end');

  state.rematchGuestReady = true;
  stepPvpSimulation(state, IDLE_INPUT, IDLE_INPUT, hostL, guestL, 0.05);
  assert.equal(state.phase, 'countdown');
  assert.equal(state.roundNumber, 1);
  assert.equal(state.hostWins, 0);
  assert.equal(state.guestWins, 0);
  assert.equal(state.matchWinner, null);
  assert.equal(state.host.hp, state.host.maxHp);
  assert.equal(state.guest.hp, state.guest.maxHp);
});

test('PvP zoomed-in camera follows player, clamps to courtyard edges, projects aim, and points to off-screen rival', () => {
  assert.equal(getPvpCameraZoom(390), 1.75);
  assert.equal(getPvpCameraZoom(1440), 2.25);

  const zoom = getPvpCameraZoom(1280);
  const centerTarget = computePvpCameraTarget(480, 280, 1280, 720, zoom);
  assert.equal(centerTarget.x, 480);
  assert.equal(centerTarget.y, 280);

  // Far-left player clamps cleanly inside courtyard margin rather than drifting into void
  const edgeTarget = computePvpCameraTarget(-500, -500, 1280, 720, zoom);
  assert.ok(edgeTarget.x > -96);
  assert.ok(edgeTarget.y > -96);

  // Screen center always projects to camera center
  const cam = { x: 400, y: 300, zoom };
  const midWorld = pvpScreenToWorld(640, 360, 1280, 720, cam);
  assert.ok(Math.abs(midWorld.x - 400) < 0.01);
  assert.ok(Math.abs(midWorld.y - 300) < 0.01);

  // Rival in view returns null indicator; rival far off-screen returns clamped edge pointer
  assert.equal(computePvpRivalIndicator(450, 310, 1280, 720, cam), null);
  const ind = computePvpRivalIndicator(900, 300, 390, 844, { x: 180, y: 300, zoom: 1.75 });
  assert.ok(ind !== null);
  assert.ok(ind.x > 300 && ind.x < 390);
  assert.ok(Math.abs(ind.angle) < 0.2, 'Pointer should aim right toward rival');
});

