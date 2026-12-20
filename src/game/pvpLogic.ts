import { GEMS } from './data';
import {
  ROLL_COOLDOWN,
  ROLL_DURATION,
  ROLL_IFRAMES,
  ROLL_SPEED,
  WEAPON_ABILITY_COOLDOWN,
  WEAPON_TYPE_STATS,
  computeGravityClusterPoint,
  getGemElementalDamage,
  getWeaponType,
} from './logic';
import type {
  ForgedGearItem,
  GameSettings,
  GemType,
  WeaponType,
} from './types';

export const PVP_ARENA_W = 960;
export const PVP_ARENA_H = 560;
export const PVP_PAD_X = 54;
export const PVP_PAD_TOP = 92; // below wooden garden fence
export const PVP_PAD_BOTTOM = 44;
export const PVP_PLAYER_RADIUS = 14;
export const PVP_PLAYER_SPEED = 205;
export const PVP_ROUNDS_TO_WIN = 2; // Best-of-3
export const PVP_COUNTDOWN_SECONDS = 2.1;
export const PVP_ROUND_BANNER_SECONDS = 2.0;

/** Match normal gameplay zoom (slightly tighter so duels feel close and punchy). */
export function getPvpCameraZoom(viewW: number): number {
  return viewW < 640 ? 1.75 : 2.25;
}

export interface PvpCameraState {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Compute target world-space camera center following the local fighter.
 * Allows showing a small amount of the surrounding backyard grass/fence
 * without exposing void past the extended courtyard border.
 */
export function computePvpCameraTarget(
  focusX: number,
  focusY: number,
  viewW: number,
  viewH: number,
  zoom: number,
): { x: number; y: number } {
  const halfW = viewW / (2 * Math.max(0.5, zoom));
  const halfH = viewH / (2 * Math.max(0.5, zoom));
  const padX = 96;
  const padY = 96;
  const minX = -padX + halfW;
  const maxX = PVP_ARENA_W + padX - halfW;
  const minY = -padY + halfH;
  const maxY = PVP_ARENA_H + padY - halfH;

  const x = minX > maxX ? PVP_ARENA_W / 2 : Math.max(minX, Math.min(maxX, focusX));
  const y = minY > maxY ? PVP_ARENA_H / 2 : Math.max(minY, Math.min(maxY, focusY));
  return { x, y };
}

export function pvpScreenToWorld(
  screenX: number,
  screenY: number,
  viewW: number,
  viewH: number,
  cam: PvpCameraState,
): { x: number; y: number } {
  return {
    x: cam.x + (screenX - viewW / 2) / Math.max(0.5, cam.zoom),
    y: cam.y + (screenY - viewH / 2) / Math.max(0.5, cam.zoom),
  };
}

export interface PvpRivalIndicator {
  x: number;
  y: number;
  angle: number;
  distance: number;
}

/** Returns an edge-clamped screen arrow pointing toward the rival when off-screen. */
export function computePvpRivalIndicator(
  rivalX: number,
  rivalY: number,
  viewW: number,
  viewH: number,
  cam: PvpCameraState,
  margin = 44,
): PvpRivalIndicator | null {
  const sx = viewW / 2 + (rivalX - cam.x) * cam.zoom;
  const sy = viewH / 2 + (rivalY - cam.y) * cam.zoom;
  const inView =
    sx >= 16 &&
    sx <= viewW - 16 &&
    sy >= 76 &&
    sy <= viewH - 24;
  if (inView) return null;

  const cx = viewW / 2;
  const cy = viewH / 2 + 16;
  const dx = sx - cx;
  const dy = sy - cy;
  const angle = Math.atan2(dy, dx);
  const halfW = Math.max(40, viewW / 2 - margin);
  const halfH = Math.max(40, viewH / 2 - margin - 26);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = Math.abs(cos) > 0.001 ? halfW / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 0.001 ? halfH / Math.abs(sin) : Infinity;
  const t = Math.min(tx, ty);
  return {
    x: cx + cos * t,
    y: cy + sin * t,
    angle,
    distance: Math.round(Math.hypot(rivalX - cam.x, rivalY - cam.y)),
  };
}

/** Codes that provide gameplay advantages and mark a save as cheated for PvP transparency. */
export const GAMEPLAY_CHEAT_CODES = new Set([
  'ALLMINE',
  'SMACK',
  'BURN',
  'SPLASH',
  'HARD',
  'COSMIC',
  'GRAVITY',
  'DEEP',
  'BLING',
  'GHOSTY',
  'MASTERS',
  'MASTERG',
  'MASTERK',
  'MASTERD',
  'MASTER',
  'MASTERP',
  'CELESTIAL',
  'RUN',
]);

export const ROOM_CODE_WORDS = [
  'MOLE',
  'ANVL',
  'IRON',
  'FIRE',
  'SLAM',
  'CRIT',
  'AXES',
  'ORBS',
  'CAVE',
  'GEMS',
  'GOLD',
  'STAR',
  'RUBY',
  'ONYX',
  'MINE',
  'PINE',
  'BARK',
  'HEAT',
  'FORG',
  'DUEL',
  'FANG',
  'SLSH',
  'BOLT',
  'GLOW',
];

export function generateRoomCode(rng: () => number = Math.random): string {
  if (rng() < 0.72) {
    return ROOM_CODE_WORDS[Math.floor(rng() * ROOM_CODE_WORDS.length)];
  }
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // omit I/O for clarity
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += letters[Math.floor(rng() * letters.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z]{4}$/.test(code);
}

export function roomCodeToPeerId(code: string): string {
  return `hh-duel-v1-${normalizeRoomCode(code)}`;
}

export interface PvpGemSummary {
  type: GemType;
  level: number;
  evolved: boolean;
}

export interface PvpLoadout {
  playerName: string;
  weaponName: string;
  weaponType: WeaponType;
  qualityLabel: string;
  qualityPoints: number;
  damage: number;
  color: string;
  accentColor: string;
  armorColor: string;
  armorAccent: string;
  armorMaxHp: number;
  armorDr: number;
  isCosmic: boolean;
  isCelestial?: boolean;
  isMaster: boolean;
  abilityWeaponType?: WeaponType;
  gem: PvpGemSummary | null;
  usedCheats: boolean;
  cheatCodesUsed: string[];
}

export function hasSaveUsedCheats(
  weapon: ForgedGearItem,
  settings: GameSettings,
  cheatCodesUsed: readonly string[] = [],
): boolean {
  if (cheatCodesUsed.some((c) => GAMEPLAY_CHEAT_CODES.has(c.toUpperCase()))) {
    return true;
  }
  if (weapon.isMaster) return true;
  if (
    settings.autoGodHit ||
    settings.autoWhiteHot ||
    settings.autoBullseyeQuench ||
    settings.unbreakableGear ||
    settings.guaranteedOrbitReturn
  ) {
    return true;
  }
  return false;
}

export function buildPvpLoadout(
  playerName: string,
  weapon: ForgedGearItem,
  armor: ForgedGearItem,
  settings: GameSettings,
  cheatCodesUsed: readonly string[] = [],
): PvpLoadout {
  const cleanCodes = Array.from(
    new Set(cheatCodesUsed.map((c) => c.trim().toUpperCase()).filter((c) => GAMEPLAY_CHEAT_CODES.has(c))),
  );
  const usedCheats = hasSaveUsedCheats(weapon, settings, cleanCodes);
  const cleanName = playerName.trim().slice(0, 18) || 'Blacksmith';
  return {
    playerName: cleanName,
    weaponName: weapon.name,
    weaponType: getWeaponType(weapon),
    qualityLabel: weapon.qualityLabel,
    qualityPoints: weapon.qualityPoints ?? 0,
    damage: Math.max(1, Math.round(weapon.damage || 12)),
    color: weapon.color,
    accentColor: weapon.accentColor,
    armorColor: armor.color,
    armorAccent: armor.accentColor,
    armorMaxHp: Math.max(60, Math.round(armor.maxHp || 85)),
    armorDr: Math.max(0, Math.min(0.55, armor.damageReduction ?? 0.06)),
    isCosmic: Boolean(weapon.isCosmic),
    isCelestial: Boolean(weapon.isCelestial),
    isMaster: Boolean(weapon.isMaster),
    abilityWeaponType: weapon.abilityWeaponType,
    gem: weapon.infusedGem
      ? {
          type: weapon.infusedGem.type,
          level: weapon.infusedGem.level,
          evolved: Boolean(weapon.infusedGem.evolved),
        }
      : null,
    usedCheats,
    cheatCodesUsed: cleanCodes,
  };
}

export function canStartPvpMatch(
  hostLoadout: PvpLoadout | null,
  guestLoadout: PvpLoadout | null,
  noCheatsOnly: boolean,
): { ok: boolean; reason: string | null } {
  if (!hostLoadout || !guestLoadout) {
    return { ok: false, reason: 'Waiting for opponent to join...' };
  }
  if (noCheatsOnly) {
    if (hostLoadout.usedCheats && guestLoadout.usedCheats) {
      return { ok: false, reason: 'No-Cheats Only: Both players used cheat codes on their save.' };
    }
    if (hostLoadout.usedCheats) {
      return { ok: false, reason: 'No-Cheats Only: Your save used cheat codes.' };
    }
    if (guestLoadout.usedCheats) {
      return { ok: false, reason: 'No-Cheats Only: Opponent save used cheat codes.' };
    }
  }
  return { ok: true, reason: null };
}

export function computePvpMaxHp(loadout: PvpLoadout): number {
  return Math.max(220, Math.round(loadout.armorMaxHp * 2.1 + 110));
}

export function computePvpHitDamage(
  rawDamage: number,
  targetDr: number,
  mult = 1,
): number {
  const scaled = rawDamage * 0.72 * mult;
  const reduced = scaled * (1 - Math.max(0, Math.min(0.55, targetDr)));
  return Math.max(2, Math.round(reduced));
}

export type PvpSide = 'host' | 'guest';

export interface PvpInputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  attackHeld: boolean;
}

export interface PvpFighterState {
  side: PvpSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number; // -1 | 1
  hp: number;
  maxHp: number;
  swingTimer: number;
  swingDuration: number;
  swingCooldown: number;
  swingRecoveryTotal: number;
  swingAngle: number;
  swingHitDone: boolean;
  rollTimer: number;
  rollCooldown: number;
  rollDirX: number;
  rollDirY: number;
  invulnTimer: number;
  hurtFlashTimer: number;
  abilityCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashHitDone: boolean;
  spinTimer: number;
  spinTickAccum: number;
  // Status effects from gems
  burnTimer: number;
  burnDps: number;
  poisonTimer: number;
  poisonDps: number;
  chillTimer: number;
  freezeTimer: number;
  gravityLockTimer: number;
  dotTickAccum: number;
  walkDist: number;
}

export interface PvpDaggerProjectile {
  id: number;
  owner: PvpSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: 'out' | 'back';
  age: number;
  rotation: number;
  damage: number;
  color: string;
  accentColor: string;
  isCosmic: boolean;
  hitOut: boolean;
  hitBack: boolean;
}

export interface PvpHazard {
  id: number;
  owner: PvpSide;
  kind: 'lava' | 'ice_pillar' | 'toxic_cloud' | 'thunder_cloud' | 'gravity_pulse' | 'onyx_implosion';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickAccum: number;
  dps: number;
}

export interface PvpLightningArc {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface PvpBlinkFx {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface PvpFloatingEvent {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface PvpBurstEvent {
  id: number;
  x: number;
  y: number;
  count: number;
  colorA: string;
  colorB: string;
}

export type PvpPhase = 'countdown' | 'fighting' | 'round_end' | 'match_end';

export interface PvpMatchState {
  phase: PvpPhase;
  roundNumber: number;
  hostWins: number;
  guestWins: number;
  roundWinner: PvpSide | 'draw' | null;
  matchWinner: PvpSide | null;
  phaseTimer: number;
  elapsed: number;
  nextId: number;
  host: PvpFighterState;
  guest: PvpFighterState;
  daggers: PvpDaggerProjectile[];
  hazards: PvpHazard[];
  lightningArcs: PvpLightningArc[];
  blinkFx: PvpBlinkFx[];
  floatEvents: PvpFloatingEvent[];
  burstEvents: PvpBurstEvent[];
  rematchHostReady: boolean;
  rematchGuestReady: boolean;
}

export function createFighterState(side: PvpSide, loadout: PvpLoadout): PvpFighterState {
  const maxHp = computePvpMaxHp(loadout);
  return {
    side,
    x: side === 'host' ? 210 : PVP_ARENA_W - 210,
    y: PVP_ARENA_H / 2 + 16,
    vx: 0,
    vy: 0,
    facing: side === 'host' ? 1 : -1,
    hp: maxHp,
    maxHp,
    swingTimer: 0,
    swingDuration: 0.2,
    swingCooldown: 0,
    swingRecoveryTotal: 0.1,
    swingAngle: side === 'host' ? 0 : Math.PI,
    swingHitDone: false,
    rollTimer: 0,
    rollCooldown: 0,
    rollDirX: 0,
    rollDirY: 0,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    abilityCooldown: 0,
    dashTimer: 0,
    dashDirX: 0,
    dashDirY: 0,
    dashHitDone: false,
    spinTimer: 0,
    spinTickAccum: 0,
    burnTimer: 0,
    burnDps: 0,
    poisonTimer: 0,
    poisonDps: 0,
    chillTimer: 0,
    freezeTimer: 0,
    gravityLockTimer: 0,
    dotTickAccum: 0,
    walkDist: 0,
  };
}

export function createInitialPvpState(
  hostLoadout: PvpLoadout,
  guestLoadout: PvpLoadout,
): PvpMatchState {
  return {
    phase: 'countdown',
    roundNumber: 1,
    hostWins: 0,
    guestWins: 0,
    roundWinner: null,
    matchWinner: null,
    phaseTimer: PVP_COUNTDOWN_SECONDS,
    elapsed: 0,
    nextId: 1,
    host: createFighterState('host', hostLoadout),
    guest: createFighterState('guest', guestLoadout),
    daggers: [],
    hazards: [],
    lightningArcs: [],
    blinkFx: [],
    floatEvents: [],
    burstEvents: [],
    rematchHostReady: false,
    rematchGuestReady: false,
  };
}

export function resetRound(
  state: PvpMatchState,
  hostLoadout: PvpLoadout,
  guestLoadout: PvpLoadout,
  resetMatchScore = false,
): void {
  if (resetMatchScore) {
    state.roundNumber = 1;
    state.hostWins = 0;
    state.guestWins = 0;
    state.matchWinner = null;
    state.rematchHostReady = false;
    state.rematchGuestReady = false;
  } else {
    state.roundNumber += 1;
  }
  state.phase = 'countdown';
  state.phaseTimer = PVP_COUNTDOWN_SECONDS;
  state.roundWinner = null;
  state.host = createFighterState('host', hostLoadout);
  state.guest = createFighterState('guest', guestLoadout);
  state.daggers = [];
  state.hazards = [];
  state.lightningArcs = [];
  state.blinkFx = [];
  state.floatEvents = [];
  state.burstEvents = [];
}

function clampArena(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.max(PVP_PAD_X + PVP_PLAYER_RADIUS, Math.min(PVP_ARENA_W - PVP_PAD_X - PVP_PLAYER_RADIUS, x)),
    y: Math.max(PVP_PAD_TOP + PVP_PLAYER_RADIUS, Math.min(PVP_ARENA_H - PVP_PAD_BOTTOM - PVP_PLAYER_RADIUS, y)),
  };
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function pushFloat(state: PvpMatchState, x: number, y: number, text: string, color: string): void {
  state.floatEvents.push({ id: state.nextId++, x, y, text, color });
}

function pushBurst(state: PvpMatchState, x: number, y: number, count: number, colorA: string, colorB: string): void {
  state.burstEvents.push({ id: state.nextId++, x, y, count, colorA, colorB });
}

function getAimVec(f: PvpFighterState, input: PvpInputState): { dx: number; dy: number; angle: number } {
  const dx = input.aimX - f.x;
  const dy = input.aimY - f.y;
  const len = Math.hypot(dx, dy);
  if (len > 4) {
    return { dx: dx / len, dy: dy / len, angle: Math.atan2(dy, dx) };
  }
  const mLen = Math.hypot(input.moveX, input.moveY);
  if (mLen > 0.1) {
    return { dx: input.moveX / mLen, dy: input.moveY / mLen, angle: Math.atan2(input.moveY, input.moveX) };
  }
  return { dx: f.facing, dy: 0, angle: f.facing > 0 ? 0 : Math.PI };
}

export function triggerPvpRoll(
  state: PvpMatchState,
  side: PvpSide,
  input: PvpInputState,
  isMaster = false,
): boolean {
  if (state.phase !== 'fighting') return false;
  const f = side === 'host' ? state.host : state.guest;
  if (f.rollCooldown > 0 || f.rollTimer > 0 || f.freezeTimer > 0 || f.gravityLockTimer > 0) {
    return false;
  }
  const mLen = Math.hypot(input.moveX, input.moveY);
  const aim = mLen > 0.1 ? { dx: input.moveX / mLen, dy: input.moveY / mLen } : getAimVec(f, input);
  f.rollDirX = aim.dx;
  f.rollDirY = aim.dy;
  if (Math.abs(aim.dx) > 0.1) f.facing = aim.dx > 0 ? 1 : -1;
  f.rollTimer = ROLL_DURATION;
  f.rollCooldown = isMaster ? 0 : ROLL_COOLDOWN;
  f.invulnTimer = Math.max(f.invulnTimer, ROLL_IFRAMES);
  f.dashTimer = 0;
  pushBurst(state, f.x, f.y + 6, 8, '#bae6fd', '#e2e8f0');
  return true;
}

function applyPvpDamage(
  state: PvpMatchState,
  attacker: PvpFighterState,
  attackerLoadout: PvpLoadout,
  defender: PvpFighterState,
  defenderLoadout: PvpLoadout,
  rawDamage: number,
  label: string,
  color: string,
  triggerGem: boolean,
  mult = 1,
): boolean {
  if (state.phase !== 'fighting' || defender.hp <= 0) return false;
  if (defender.invulnTimer > 0) {
    pushFloat(state, defender.x, defender.y - 24, 'DODGED!', '#7dd3fc');
    return false;
  }

  const baseDmg = computePvpHitDamage(rawDamage, defenderLoadout.armorDr, mult);
  const gem = triggerGem ? attackerLoadout.gem : null;
  const rawElem = gem ? Math.max(2, Math.round(getGemElementalDamage(gem) * 0.55)) : 0;
  const elemDmg = rawElem > 0 ? Math.max(1, Math.round(rawElem * (1 - defenderLoadout.armorDr))) : 0;
  const total = baseDmg + elemDmg;

  defender.hp = Math.max(0, defender.hp - total);
  defender.hurtFlashTimer = 0.14;
  pushFloat(state, defender.x, defender.y - 20, label ? `${label} -${total}` : `-${total}`, color);
  pushBurst(state, defender.x, defender.y, 10, color, '#fef08a');

  if (gem && attackerLoadout.gem) {
    const def = GEMS[gem.type];
    if (def.element === 'fire') {
      defender.burnTimer = Math.max(defender.burnTimer, gem.evolved ? 4.2 : 3.2);
      defender.burnDps = Math.max(defender.burnDps, Math.max(4, Math.round(rawElem * 0.55)));
      if (gem.evolved) {
        state.hazards.push({
          id: state.nextId++,
          owner: attacker.side,
          kind: 'lava',
          x: defender.x,
          y: defender.y,
          radius: 30,
          life: 3.4,
          maxLife: 3.4,
          tickAccum: 0.2,
          dps: Math.max(7, Math.round(rawElem * 0.45)),
        });
      }
    } else if (def.element === 'ice') {
      defender.chillTimer = Math.max(defender.chillTimer, gem.evolved ? 3.4 : 2.2);
      if (gem.evolved) {
        defender.freezeTimer = Math.max(defender.freezeTimer, 1.0);
        state.hazards.push({
          id: state.nextId++,
          owner: attacker.side,
          kind: 'ice_pillar',
          x: defender.x,
          y: defender.y,
          radius: 26,
          life: 1.5,
          maxLife: 1.5,
          tickAccum: 0,
          dps: 0,
        });
        pushFloat(state, defender.x, defender.y - 34, 'FROZEN!', '#7dd3fc');
      }
    } else if (def.element === 'poison') {
      defender.poisonTimer = Math.max(defender.poisonTimer, gem.evolved ? 4.5 : 3.5);
      defender.poisonDps = Math.max(defender.poisonDps, Math.max(4, Math.round(rawElem * 0.5)));
      if (gem.evolved) {
        state.hazards.push({
          id: state.nextId++,
          owner: attacker.side,
          kind: 'toxic_cloud',
          x: defender.x,
          y: defender.y,
          radius: 44,
          life: 3.8,
          maxLife: 3.8,
          tickAccum: 0.2,
          dps: Math.max(6, Math.round(rawElem * 0.4)),
        });
      }
    } else if (def.element === 'lightning') {
      const boltDmg = Math.max(3, Math.round(rawElem * 0.72));
      defender.hp = Math.max(0, defender.hp - boltDmg);
      state.lightningArcs.push({
        id: state.nextId++,
        x1: attacker.x,
        y1: attacker.y - 8,
        x2: defender.x,
        y2: defender.y - 4,
        life: 0.26,
        maxLife: 0.26,
      });
      pushFloat(state, defender.x + 8, defender.y - 32, `ZAP -${boltDmg}`, '#fef08a');
      if (gem.evolved) {
        const clouds = state.hazards.filter((h) => h.owner === attacker.side && h.kind === 'thunder_cloud');
        if (clouds.length >= 2) {
          const idx = state.hazards.findIndex((h) => h.owner === attacker.side && h.kind === 'thunder_cloud');
          if (idx >= 0) state.hazards.splice(idx, 1);
        }
        state.hazards.push({
          id: state.nextId++,
          owner: attacker.side,
          kind: 'thunder_cloud',
          x: defender.x,
          y: defender.y,
          radius: 115,
          life: 4.0,
          maxLife: 4.0,
          tickAccum: 0.35,
          dps: Math.max(10, Math.round(rawElem * 0.65)),
        });
      }
    } else if (def.element === 'gravity') {
      const wtCfg = WEAPON_TYPE_STATS[attackerLoadout.weaponType];
      const aimAngle = Math.atan2(defender.y - attacker.y, defender.x - attacker.x);
      const cluster = clampArena(
        computeGravityClusterPoint(attacker.x, attacker.y, aimAngle, wtCfg.range).x,
        computeGravityClusterPoint(attacker.x, attacker.y, aimAngle, wtCfg.range).y,
      );
      // Reflect enemy boomerang daggers!
      for (const dg of state.daggers) {
        if (dg.owner !== attacker.side && Math.hypot(dg.x - cluster.x, dg.y - cluster.y) <= 135) {
          dg.owner = attacker.side;
          dg.vx = -dg.vx * 1.3;
          dg.vy = -dg.vy * 1.3;
          dg.phase = 'out';
          dg.hitOut = false;
          pushFloat(state, dg.x, dg.y - 14, 'REFLECT!', '#c7d2fe');
        }
      }
      // Pull rival in front of weapon & briefly lock attacks
      const nx = defender.x + (cluster.x - defender.x) * 0.72;
      const ny = defender.y + (cluster.y - defender.y) * 0.72;
      const clamped = clampArena(nx, ny);
      defender.x = clamped.x;
      defender.y = clamped.y;
      defender.gravityLockTimer = Math.max(defender.gravityLockTimer, 0.5);
      state.hazards.push({
        id: state.nextId++,
        owner: attacker.side,
        kind: 'gravity_pulse',
        x: cluster.x,
        y: cluster.y,
        radius: 90,
        life: 0.38,
        maxLife: 0.38,
        tickAccum: 0,
        dps: 0,
      });
      if (gem.evolved) {
        state.hazards.push({
          id: state.nextId++,
          owner: attacker.side,
          kind: 'onyx_implosion',
          x: cluster.x,
          y: cluster.y,
          radius: 112,
          life: 0.44,
          maxLife: 0.44,
          tickAccum: 0,
          dps: Math.max(12, Math.round(rawElem * 1.05)),
        });
      }
    }
  }
  return true;
}

export function triggerPvpAbility(
  state: PvpMatchState,
  side: PvpSide,
  input: PvpInputState,
  hostLoadout: PvpLoadout,
  guestLoadout: PvpLoadout,
): boolean {
  if (state.phase !== 'fighting') return false;
  const f = side === 'host' ? state.host : state.guest;
  const opp = side === 'host' ? state.guest : state.host;
  const loadout = side === 'host' ? hostLoadout : guestLoadout;
  const oppLoadout = side === 'host' ? guestLoadout : hostLoadout;

  if (f.abilityCooldown > 0 || f.freezeTimer > 0 || f.gravityLockTimer > 0) return false;
  const aim = getAimVec(f, input);
  f.abilityCooldown = loadout.isMaster
    ? 0
    : loadout.isCelestial
      ? WEAPON_ABILITY_COOLDOWN * 0.5
      : WEAPON_ABILITY_COOLDOWN;

  const wt = loadout.abilityWeaponType ?? loadout.weaponType;
  if (wt === 'sword') {
    f.dashDirX = aim.dx;
    f.dashDirY = aim.dy;
    if (Math.abs(aim.dx) > 0.08) f.facing = aim.dx > 0 ? 1 : -1;
    f.dashTimer = 0.24;
    f.dashHitDone = false;
    f.invulnTimer = Math.max(f.invulnTimer, 0.34);
    pushBurst(state, f.x, f.y, 12, '#38bdf8', '#ffffff');
  } else if (wt === 'greataxe') {
    f.spinTimer = 1.65;
    f.spinTickAccum = 0.34;
    pushBurst(state, f.x, f.y, 14, '#fb923c', '#fde047');
  } else if (wt === 'katana' || wt === 'master') {
    const startX = f.x;
    const startY = f.y;
    // Face-blink right in front of the opponent!
    const distToOpp = Math.hypot(opp.x - f.x, opp.y - f.y);
    const dirX = distToOpp > 1 ? (opp.x - f.x) / distToOpp : aim.dx;
    const dirY = distToOpp > 1 ? (opp.y - f.y) / distToOpp : aim.dy;
    const target = clampArena(opp.x - dirX * 34, opp.y - dirY * 34);
    f.x = target.x;
    f.y = target.y;
    f.facing = opp.x >= f.x ? 1 : -1;
    f.swingAngle = Math.atan2(opp.y - f.y, opp.x - f.x);
    f.swingDuration = 0.16;
    f.swingTimer = 0.16;
    f.swingHitDone = true;
    state.blinkFx.push({
      id: state.nextId++,
      x1: startX,
      y1: startY,
      x2: f.x,
      y2: f.y,
      color: loadout.isCosmic ? '#e879f9' : '#e0f2fe',
      life: 0.3,
      maxLife: 0.3,
    });
    if (Math.hypot(opp.x - f.x, opp.y - f.y) <= 78) {
      applyPvpDamage(state, f, loadout, opp, oppLoadout, loadout.damage, 'BLINK', '#e0f2fe', true, 1.5);
    }
  } else if (wt === 'dagger') {
    const spd = 400;
    state.daggers.push({
      id: state.nextId++,
      owner: side,
      x: f.x + aim.dx * 16,
      y: f.y + aim.dy * 16,
      vx: aim.dx * spd,
      vy: aim.dy * spd,
      phase: 'out',
      age: 0,
      rotation: 0,
      damage: loadout.damage,
      color: loadout.color,
      accentColor: loadout.accentColor,
      isCosmic: loadout.isCosmic,
      hitOut: false,
      hitBack: false,
    });
    pushBurst(state, f.x + aim.dx * 14, f.y + aim.dy * 14, 8, '#34d399', '#ffffff');
  }
  return true;
}

function updateFighter(
  state: PvpMatchState,
  f: PvpFighterState,
  loadout: PvpLoadout,
  opp: PvpFighterState,
  oppLoadout: PvpLoadout,
  input: PvpInputState,
  dt: number,
): void {
  if (f.hurtFlashTimer > 0) f.hurtFlashTimer = Math.max(0, f.hurtFlashTimer - dt);
  if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  if (f.rollCooldown > 0) f.rollCooldown = Math.max(0, f.rollCooldown - dt);
  if (f.abilityCooldown > 0) f.abilityCooldown = Math.max(0, f.abilityCooldown - dt);
  if (f.swingCooldown > 0) f.swingCooldown = Math.max(0, f.swingCooldown - dt);
  if (f.swingTimer > 0) f.swingTimer = Math.max(0, f.swingTimer - dt);
  if (f.chillTimer > 0) f.chillTimer = Math.max(0, f.chillTimer - dt);
  if (f.freezeTimer > 0) f.freezeTimer = Math.max(0, f.freezeTimer - dt);
  if (f.gravityLockTimer > 0) f.gravityLockTimer = Math.max(0, f.gravityLockTimer - dt);

  // Burn & Poison DoT ticks
  const hasBurn = f.burnTimer > 0;
  const hasPoison = f.poisonTimer > 0;
  if (hasBurn) f.burnTimer = Math.max(0, f.burnTimer - dt);
  if (hasPoison) f.poisonTimer = Math.max(0, f.poisonTimer - dt);
  if (hasBurn || hasPoison) {
    f.dotTickAccum += dt;
    if (f.dotTickAccum >= 0.55) {
      f.dotTickAccum -= 0.55;
      const b = hasBurn ? Math.max(2, Math.round(f.burnDps * 0.55)) : 0;
      const p = hasPoison ? Math.max(2, Math.round(f.poisonDps * 0.55)) : 0;
      const tot = b + p;
      if (tot > 0 && f.hp > 0) {
        f.hp = Math.max(0, f.hp - tot);
        f.hurtFlashTimer = 0.08;
        const col = b >= p ? '#fb923c' : '#4ade80';
        const lbl = b >= p ? 'BURN' : 'POISON';
        pushFloat(state, f.x, f.y - 24, `${lbl} -${tot}`, col);
        pushBurst(state, f.x, f.y, 4, col, '#fef08a');
      }
    }
  }

  // Movement
  if (f.rollTimer > 0) {
    f.rollTimer = Math.max(0, f.rollTimer - dt);
    const next = clampArena(f.x + f.rollDirX * ROLL_SPEED * dt, f.y + f.rollDirY * ROLL_SPEED * dt);
    f.x = next.x;
    f.y = next.y;
    return;
  }

  if (f.dashTimer > 0) {
    f.dashTimer = Math.max(0, f.dashTimer - dt);
    const dashSpeed = 520;
    const next = clampArena(f.x + f.dashDirX * dashSpeed * dt, f.y + f.dashDirY * dashSpeed * dt);
    f.x = next.x;
    f.y = next.y;
    if (!f.dashHitDone && Math.hypot(opp.x - f.x, opp.y - f.y) <= PVP_PLAYER_RADIUS * 2 + 16) {
      f.dashHitDone = true;
      applyPvpDamage(state, f, loadout, opp, oppLoadout, loadout.damage, 'DASH', '#38bdf8', true, 1.5);
    }
    return;
  }

  if (f.freezeTimer <= 0 && f.gravityLockTimer <= 0) {
    const mLen = Math.hypot(input.moveX, input.moveY);
    const speedMult = f.chillTimer > 0 ? 0.6 : 1;
    if (mLen > 0.05) {
      const nx = input.moveX / Math.max(1, mLen);
      const ny = input.moveY / Math.max(1, mLen);
      f.vx = nx * PVP_PLAYER_SPEED * speedMult;
      f.vy = ny * PVP_PLAYER_SPEED * speedMult;
      if (Math.abs(nx) > 0.08 && f.swingTimer <= 0) f.facing = nx > 0 ? 1 : -1;
      const next = clampArena(f.x + f.vx * dt, f.y + f.vy * dt);
      f.walkDist += Math.hypot(next.x - f.x, next.y - f.y);
      f.x = next.x;
      f.y = next.y;
    } else {
      f.vx = 0;
      f.vy = 0;
    }
  } else {
    f.vx = 0;
    f.vy = 0;
  }

  // Great Axe Whirlwind spin hits
  if (f.spinTimer > 0) {
    f.spinTimer = Math.max(0, f.spinTimer - dt);
    f.spinTickAccum += dt;
    if (f.spinTickAccum >= 0.34) {
      f.spinTickAccum = 0;
      if (Math.hypot(opp.x - f.x, opp.y - f.y) <= 78 + PVP_PLAYER_RADIUS) {
        applyPvpDamage(state, f, loadout, opp, oppLoadout, loadout.damage, 'SPIN', '#fb923c', true, 0.85);
      }
    }
  }

  // Basic Melee Attack
  if (
    input.attackHeld &&
    f.swingCooldown <= 0 &&
    f.freezeTimer <= 0 &&
    f.gravityLockTimer <= 0 &&
    f.spinTimer <= 0
  ) {
    const wtCfg = WEAPON_TYPE_STATS[loadout.weaponType];
    const aim = getAimVec(f, input);
    f.swingAngle = aim.angle;
    if (Math.abs(aim.dx) > 0.08) f.facing = aim.dx > 0 ? 1 : -1;
    f.swingDuration = wtCfg.swingDuration;
    f.swingTimer = wtCfg.swingDuration;
    f.swingCooldown = wtCfg.cooldown;
    f.swingRecoveryTotal = Math.max(0.01, wtCfg.cooldown - wtCfg.swingDuration);
    f.swingHitDone = false;
  }

  // Active melee arc hit check
  if (f.swingTimer > 0 && !f.swingHitDone && f.swingTimer > f.swingDuration * 0.2) {
    const wtCfg = WEAPON_TYPE_STATS[loadout.weaponType];
    const dx = opp.x - f.x;
    const dy = opp.y - f.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= wtCfg.range + PVP_PLAYER_RADIUS) {
      const ang = Math.atan2(dy, dx);
      if (Math.abs(angleDiff(ang, f.swingAngle)) <= wtCfg.arcHalf) {
        f.swingHitDone = true;
        applyPvpDamage(state, f, loadout, opp, oppLoadout, loadout.damage, '', '#fef08a', true, 1.0);
      }
    }
  }
}

export function stepPvpSimulation(
  state: PvpMatchState,
  hostInput: PvpInputState,
  guestInput: PvpInputState,
  hostLoadout: PvpLoadout,
  guestLoadout: PvpLoadout,
  dt: number,
): void {
  const safeDt = Math.min(0.05, Math.max(0, dt));
  state.elapsed += safeDt;

  // Decay transient FX
  for (let i = state.lightningArcs.length - 1; i >= 0; i--) {
    state.lightningArcs[i].life -= safeDt;
    if (state.lightningArcs[i].life <= 0) state.lightningArcs.splice(i, 1);
  }
  for (let i = state.blinkFx.length - 1; i >= 0; i--) {
    state.blinkFx[i].life -= safeDt;
    if (state.blinkFx[i].life <= 0) state.blinkFx.splice(i, 1);
  }

  if (state.phase === 'countdown') {
    state.phaseTimer -= safeDt;
    if (state.phaseTimer <= 0) {
      state.phase = 'fighting';
      state.phaseTimer = 0;
    }
    return;
  }

  if (state.phase === 'round_end') {
    state.phaseTimer -= safeDt;
    if (state.phaseTimer <= 0) {
      if (state.hostWins >= PVP_ROUNDS_TO_WIN) {
        state.phase = 'match_end';
        state.matchWinner = 'host';
      } else if (state.guestWins >= PVP_ROUNDS_TO_WIN) {
        state.phase = 'match_end';
        state.matchWinner = 'guest';
      } else {
        resetRound(state, hostLoadout, guestLoadout, false);
      }
    }
    return;
  }

  if (state.phase === 'match_end') {
    if (state.rematchHostReady && state.rematchGuestReady) {
      resetRound(state, hostLoadout, guestLoadout, true);
    }
    return;
  }

  // Fighting phase
  updateFighter(state, state.host, hostLoadout, state.guest, guestLoadout, hostInput, safeDt);
  updateFighter(state, state.guest, guestLoadout, state.host, hostLoadout, guestInput, safeDt);

  // Update boomerang daggers
  for (let i = state.daggers.length - 1; i >= 0; i--) {
    const dg = state.daggers[i];
    const owner = dg.owner === 'host' ? state.host : state.guest;
    const ownerLoadout = dg.owner === 'host' ? hostLoadout : guestLoadout;
    const target = dg.owner === 'host' ? state.guest : state.host;
    const targetLoadout = dg.owner === 'host' ? guestLoadout : hostLoadout;

    dg.age += safeDt;
    dg.rotation += safeDt * 22;

    if (dg.phase === 'out') {
      dg.x += dg.vx * safeDt;
      dg.y += dg.vy * safeDt;
      const outOfBounds =
        dg.x < PVP_PAD_X ||
        dg.x > PVP_ARENA_W - PVP_PAD_X ||
        dg.y < PVP_PAD_TOP ||
        dg.y > PVP_ARENA_H - PVP_PAD_BOTTOM;
      if (dg.age >= 0.48 || outOfBounds) {
        dg.phase = 'back';
        pushBurst(state, dg.x, dg.y, 5, dg.accentColor, '#ffffff');
      }
    } else {
      const dx = owner.x - dg.x;
      const dy = owner.y - dg.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = 430;
      dg.vx = (dx / dist) * spd;
      dg.vy = (dy / dist) * spd;
      dg.x += dg.vx * safeDt;
      dg.y += dg.vy * safeDt;
      if (dist < 18 || dg.age > 2.4) {
        state.daggers.splice(i, 1);
        continue;
      }
    }

    const hitFlag = dg.phase === 'out' ? dg.hitOut : dg.hitBack;
    if (!hitFlag && Math.hypot(target.x - dg.x, target.y - dg.y) <= PVP_PLAYER_RADIUS + 12) {
      if (dg.phase === 'out') dg.hitOut = true;
      else dg.hitBack = true;
      applyPvpDamage(
        state,
        owner,
        ownerLoadout,
        target,
        targetLoadout,
        dg.damage,
        dg.phase === 'out' ? 'THROW' : 'RETURN',
        '#34d399',
        true,
        1.05,
      );
    }
  }

  // Update hazards (lava, toxic_cloud, thunder_cloud, onyx_implosion)
  for (let i = state.hazards.length - 1; i >= 0; i--) {
    const h = state.hazards[i];
    const target = h.owner === 'host' ? state.guest : state.host;
    h.life -= safeDt;
    if (h.life <= 0) {
      if (h.kind === 'onyx_implosion') {
        pushBurst(state, h.x, h.y, 24, '#a855f7', '#fef08a');
        if (Math.hypot(target.x - h.x, target.y - h.y) <= h.radius + PVP_PLAYER_RADIUS && target.invulnTimer <= 0) {
          const dmg = Math.max(8, Math.round(h.dps));
          target.hp = Math.max(0, target.hp - dmg);
          target.hurtFlashTimer = 0.12;
          const ang = Math.atan2(target.y - h.y, target.x - h.x);
          const pushed = clampArena(target.x + Math.cos(ang) * 44, target.y + Math.sin(ang) * 44);
          target.x = pushed.x;
          target.y = pushed.y;
          pushFloat(state, target.x, target.y - 26, `IMPLODE -${dmg}`, '#f5d0fe');
        }
      }
      state.hazards.splice(i, 1);
      continue;
    }

    if (h.dps <= 0 || h.kind === 'onyx_implosion') continue;
    h.tickAccum += safeDt;
    if (h.kind === 'thunder_cloud') {
      if (h.tickAccum >= 0.7) {
        h.tickAccum -= 0.7;
        if (Math.hypot(target.x - h.x, target.y - h.y) <= h.radius && target.invulnTimer <= 0) {
          const dmg = Math.max(4, Math.round(h.dps * 0.65));
          target.hp = Math.max(0, target.hp - dmg);
          target.hurtFlashTimer = 0.08;
          state.lightningArcs.push({
            id: state.nextId++,
            x1: h.x,
            y1: h.y - 24,
            x2: target.x,
            y2: target.y,
            life: 0.24,
            maxLife: 0.24,
          });
          pushFloat(state, target.x, target.y - 24, `BOLT -${dmg}`, '#fef08a');
        }
      }
    } else if (h.tickAccum >= 0.5) {
      h.tickAccum -= 0.5;
      if (Math.hypot(target.x - h.x, target.y - h.y) <= h.radius + PVP_PLAYER_RADIUS && target.invulnTimer <= 0) {
        const dmg = Math.max(2, Math.round(h.dps * 0.5));
        target.hp = Math.max(0, target.hp - dmg);
        target.hurtFlashTimer = 0.06;
        pushFloat(state, target.x, target.y - 18, `-${dmg}`, h.kind === 'lava' ? '#fb923c' : '#4ade80');
      }
    }
  }

  // Round win check
  const hostDead = state.host.hp <= 0;
  const guestDead = state.guest.hp <= 0;
  if (hostDead || guestDead) {
    state.phase = 'round_end';
    state.phaseTimer = PVP_ROUND_BANNER_SECONDS;
    if (hostDead && guestDead) {
      state.roundWinner = 'draw';
    } else if (guestDead) {
      state.roundWinner = 'host';
      state.hostWins += 1;
    } else {
      state.roundWinner = 'guest';
      state.guestWins += 1;
    }
  }
}
