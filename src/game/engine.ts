import {
  CAVE_GEM_ORDER,
  EMPTY_INVENTORY,
  ENEMY_CONFIGS,
  GEMS,
  LEVELS_PER_REGION,
  MAX_CAVE_DEPTH,
  MAX_GEM_LEVEL,
  ORES,
  ORE_ORDER,
  SPACE_EXCLUSIVE_ORES,
  STARTER_ARMOR,
  STARTER_PICKAXE,
  STARTER_WEAPON,
  SURFACE_HEIGHT,
  SURFACE_WIDTH,
  TILE_SIZE,
  getBiomeForDepth,
  getBossKindForDepth,
  getLevelInRegion,
} from './data';
import {
  MAX_EQUIPPED_RACES,
  RACE_ROLL_COST,
  RACES,
  computeRaceBonuses,
  getEffectiveForgeUpgrades,
  normalizeRaceState,
  rollRace,
  toggleEquipRace,
  unlockAllRaces,
  type RaceDef,
  type RaceId,
} from './races';
import {
  AMETHYST_ORB_MAX_HITS,
  AMETHYST_RING_RADIUS,
  CHIMNEY_PORTAL_RADIUS,
  CHIMNEY_WORLD_POS,
  SPACESHIP_ROOM_COLS,
  SPACESHIP_ROOM_ROWS,
  SPACESHIP_TOTAL_WAVES,
  SPACE_CHUNK_SIZE,
  SPACE_BOSS_POOL,
  SPACE_ENEMY_POOL,
  addAmethystOrbs,
  computeEquippedPowerLevel,
  generateSpaceChunk,
  getAmethystMaxOrbs,
  getAmethystOrbWorldPos,
  getSpaceChunkKey,
  getSpaceDifficultyMult,
  hasAnyCosmicGearEquipped,
  hitAmethystOrb,
  isCosmicOrCelestial,
  makeCelestialGear,
  rollCelestialOrbitDrop,
  rollSpaceGemLevel,
  rollSpaceGemType,
  stepOxygenDrain,
  type AmethystOrb,
  type AmethystShrapnel,
  type SpaceShipSpec,
} from './spaceLogic';
import {
  DEFAULT_FORGE_UPGRADES,
  FORTUNE_COOLDOWN,
  FORTUNE_DURATION,
  FURNACE_UNLOCK_DEPTH,
  GEM_SYSTEM_UNLOCK_DEPTH,
  MAX_SAVE_SLOTS,
  MAX_STATION_UPGRADE_LEVEL,
  NEIGHBOR_SPAWN_CHANCE_ON_RETURN,
  ONYX_PULL_DURATION,
  ONYX_PULL_RADIUS,
  ROLL_COOLDOWN,
  ROLL_DURATION,
  ROLL_IFRAMES,
  ROLL_SPEED,
  TOPAZ_CHAIN_MAX_TARGETS,
  WEAPON_ABILITY_COOLDOWN,
  WEAPON_TYPE_STATS,
  ZETA_ONYX_IMPLOSION_RADIUS,
  ZETA_ONYX_PULL_RADIUS,
  getAbilityCooldownForItem,
  applyCaveDefeat,
  applyCaveTreasureDefeat,
  applyEnemyDamageReduction,
  applyPlayerArmorReduction,
  bankSatchelToStash,
  canDescendCaveFloor,
  computeGravityClusterPoint,
  computeMiningHit,
  computeWeaponHit,
  consumeGearDurability,
  countLivingEnemies,
  deductCrucibleIngredients,
  deleteSaveSlot,
  doesItemMatchNeighborRequest,
  equipWeaponPreservingGem,
  evolveGem,
  evolveWeaponInfusedGem,
  formatNeighborReward,
  fuseGemToWeapon,
  generateCaveFloor,
  generateNeighborRequest,
  getBossGemDropChance,
  getEnemyAbilityTimings,
  getEnemyDepthScaling,
  getGearDurability,
  getGearMaxDurability,
  getGemDisplayName,
  getGemElementalDamage,
  getMaxForgeSlots,
  getMonsterEssenceDrop,
  getWeaponType,
  isFurnaceUnlocked,
  isGemSystemUnlocked,
  makeCosmicGear,
  redeemSecretCode,
  renameSaveSlot,
  rollOrbitMeteorDrop,
  rollPickaxeOreDropAmount,
  selectLightningChainTargets,
  sellGearFromBackpack,
  sellOreFromStash,
  smeltAlloy,
  upgradeGem,
  upgradeStation,
  upgradeWeaponInfusedGem,
  upsertSaveSlot,
  type RedeemCodeResult,
  type StoredSaveSlot,
} from './logic';
import { GAMEPLAY_CHEAT_CODES } from './pvpLogic';
import { sound } from './audio';
import {
  getAnvilSprite,
  getEnemySprite,
  getExitLadderSprite,
  getFlowerSprite,
  getFurnaceSprite,
  getMysteryOreRockSprite,
  getOrePickupSprite,
  getPlayerSprite,
  getStairsDownSprite,
} from './sprites';
import type {
  CaveTileGrid,
  CrucibleIngredient,
  Enemy,
  EnemyKind,
  ForgeUpgrades,
  ForgedAlloy,
  ForgedGearItem,
  GamePhase,
  GameSettings,
  GemType,
  HudSnapshot,
  InteractionPrompt,
  NeighborRequest,
  OreId,
  OreInventory,
  OreNode,
  Pickup,
  Projectile,
  RunStats,
  SaveSlotSummary,
  SocketGem,
  ToolSlot,
  ZoneKind,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ElementalHazard {
  id: number;
  kind: 'lava' | 'ice_pillar' | 'toxic_cloud' | 'thunder_cloud' | 'gravity_pulse' | 'onyx_implosion';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickAccum: number;
  dps: number;
}

export interface LandedCosmicPickup {
  id: number;
  x: number;
  y: number;
  item: ForgedGearItem;
}

export interface SaveData {
  stash: OreInventory;
  alloys?: ForgedAlloy[];
  essences?: number;
  gems?: SocketGem[];
  gold?: number;
  backpackGear?: ForgedGearItem[];
  orbitGear?: ForgedGearItem[];
  landedCosmicPickups?: LandedCosmicPickup[];
  upgrades?: ForgeUpgrades;
  defeatedBossDepths?: number[];
  activeNeighbor?: NeighborRequest | null;
  cheatCodesUsed?: string[];
  spaceUnlocked?: boolean;
  tutorialSeen?: boolean;
  ownedRaces?: RaceId[];
  equippedRaces?: RaceId[];
  weapon: ForgedGearItem;
  pickaxe: ForgedGearItem;
  armor: ForgedGearItem;
  stats: RunStats;
  entryDepth: number;
}

const SAVE_KEY = 'hearth_hollow_save_v2';
const SAVE_SLOTS_KEY = 'hearth_hollow_save_slots_v1';
const SETTINGS_KEY = 'hearth_hollow_settings_v1';

const PARTICLE_POOL_SIZE = 240;
const FLOAT_TEXT_POOL_SIZE = 32;

// Surface landmarks in tile coordinates
const ANVIL_TILE = { x: 10, y: 12 };
const FURNACE_TILE = { x: 8, y: 11 };
const HEARTH_TILE = { x: 6, y: 12 };
const RACE_ALTAR_TILE = { x: 4, y: 11 };
const SIGNPOST_TILE = { x: 24, y: 10 };
const CAVE_MOUTH_TILE = { x: 27, y: 12 };
const NEIGHBOR_FENCE_SPOTS = [
  { x: 17 * TILE_SIZE + 16, y: 7 * TILE_SIZE + 12 },
  { x: 19 * TILE_SIZE + 16, y: 7 * TILE_SIZE + 12 },
];

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private mapCacheCanvas: HTMLCanvasElement;
  private mapCacheCtx: CanvasRenderingContext2D;
  private mapCacheDirty = true;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTime = 0;
  private resizeObserver: ResizeObserver | null = null;
  private viewW = 1280;
  private viewH = 720;
  private zoom = 2;

  // Game state
  private phase: GamePhase = 'title';
  private zone: ZoneKind = 'surface';
  private depth = 1;
  private entryDepth = 1;
  private forgeOpen = false;
  private furnaceOpen = false;
  private gemModalOpen = false;
  private backpackOpen = false;
  private neighborModalOpen = false;
  private activeNeighbor: NeighborRequest | null = null;
  private neighborSpawnTimer = 7;
  private cheatCodesUsed: string[] = [];
  private settingsOpen = false;

  // Space dimension, Oxygen, Alien Spaceship dungeon & Amethyst orbiting ring
  private spaceUnlocked = false;
  private lastDeathWasSpace = false;
  private spaceWorldSeed = 7731;
  private oxygen = 0;
  private maxOxygen = 0;
  private spaceChunkIds = new Set<string>();
  private spaceMinedAsteroidIds = new Set<string>();
  private spaceKilledEnemyIds = new Set<string>();
  private spaceClearedShipKeys = new Set<string>();
  private spaceCollectedRelicKeys = new Set<string>();
  private spaceShips: SpaceShipSpec[] = [];
  private spaceRelics: Array<{ key: string; x: number; y: number; item: ForgedGearItem }> = [];
  private spaceReturnPos = { x: 0, y: 0 };
  private activeShipKey: string | null = null;
  private spaceshipWave = 0;
  private spaceshipCleared = false;
  // Secret Cave Dungeon (multi-wave treasure room behind glowing cave doors)
  private dungeonReturnState: {
    grid: CaveTileGrid;
    ores: OreNode[];
    enemies: Enemy[];
    depth: number;
    x: number;
    y: number;
  } | null = null;
  private dungeonWave = 0;
  private dungeonCleared = false;
  private clearedSecretDoorDepths = new Set<number>();
  private tutorialSeen = false;
  private raceModalOpen = false;
  private ownedRaces: RaceId[] = ['human'];
  private equippedRaces: RaceId[] = ['human'];
  private spaceStarSeeds: Array<{ x: number; y: number; s: number; c: string; p: number }> = [];
  private amethystOrbs: AmethystOrb[] = [];
  private amethystShrapnels: AmethystShrapnel[] = [];
  private pendingAmethystOrbSpawns: Array<{ evolved: boolean; framesLeft: number }> = [];
  private spaceAsteroidMeta = new Map<
    number,
    { seed: number; radius: number; oreId: OreId; variant: boolean; exclusive: boolean; spaceId: string }
  >();
  private spaceEnemyIdMap = new Map<number, string>();
  private settings: GameSettings = {
    screenShake: true,
    soundEnabled: true,
    autoGodHit: false,
    autoWhiteHot: false,
    autoBullseyeQuench: false,
    unbreakableGear: false,
    guaranteedOrbitReturn: false,
    santaTheme: false,
  };

  // Player
  private px = 12 * TILE_SIZE;
  private py = 13 * TILE_SIZE;
  private pvx = 0;
  private pvy = 0;
  private pRadius = 10;
  private pFacing = 1;
  private walkDist = 0;
  private hp = 100;
  private maxHp = 100;
  private invulnTimer = 0;
  private hurtFlashTimer = 0;
  private activeTool: ToolSlot = 'pickaxe';
  private swingTimer = 0;
  private swingDuration = 0.28;
  private swingCooldown = 0;
  private swingRecoveryTotal = 0.1;
  private swingAngle = 0;
  private swingHitIds = new Set<number>();
  private swingTool: ToolSlot = 'pickaxe';

  // Roll & Weapon Abilities
  private rollTimer = 0;
  private rollCooldown = 0;
  private rollDirX = 1;
  private rollDirY = 0;
  private abilityCooldown = 0;
  private fortuneTimer = 0;
  private fortuneCooldown = 0;
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashHitIds = new Set<number>();
  private spinTimer = 0;
  private spinTickAccum = 0;
  private boomerangDaggers: Array<{
    id: number;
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
    outHitIds: Set<number>;
    backHitIds: Set<number>;
  }> = [];
  private blinkSlashFx: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
    life: number;
    maxLife: number;
  }> = [];
  private snowFlakes: Array<{ x: number; y: number; r: number; spd: number; drift: number }> =
    Array.from({ length: 68 }, (_, i) => ({
      x: (i * 97) % 1000 / 1000,
      y: (i * 53) % 1000 / 1000,
      r: i % 3 === 0 ? 3 : 2,
      spd: 0.08 + ((i * 19) % 10) * 0.012,
      drift: 0.02 + ((i * 13) % 7) * 0.008,
    }));

  // Progression & Loot
  private weapon: ForgedGearItem = { ...STARTER_WEAPON };
  private pickaxe: ForgedGearItem = { ...STARTER_PICKAXE };
  private armor: ForgedGearItem = { ...STARTER_ARMOR };
  private stash: OreInventory = EMPTY_INVENTORY();
  private satchel: OreInventory = EMPTY_INVENTORY();
  private alloys: ForgedAlloy[] = [];
  private essences = 0;
  private satchelEssences = 0;
  private gems: SocketGem[] = [];
  private satchelGems: SocketGem[] = [];
  private gold = 0;
  private backpackGear: ForgedGearItem[] = [];
  private orbitGear: ForgedGearItem[] = [];
  private landedCosmicPickups: LandedCosmicPickup[] = [];
  private upgrades: ForgeUpgrades = DEFAULT_FORGE_UPGRADES();
  private defeatedBossDepths: number[] = [];
  private saveSlots: StoredSaveSlot<SaveData>[] = [];
  private lightningArcs: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    maxLife: number;
  }> = [];
  private hazards: ElementalHazard[] = [];
  private discoveredSparkleOreIds = new Set<number>();
  private stats: RunStats = {
    maxDepthReached: 1,
    oresMined: 0,
    monstersDefeated: 0,
    itemsForged: 0,
    alloysSmelted: 0,
    essencesCollected: 0,
    gemsFound: 0,
  };
  private lastDeathLostOres = 0;

  // World
  private surfaceTiles: Uint8Array;
  private surfaceFlowers: Array<{ x: number; y: number; v: number }> = [];
  private surfaceTrees: Array<{ x: number; y: number }> = [];
  private caveGrid: CaveTileGrid | null = null;
  private ores: OreNode[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private projectiles: Projectile[] = [];
  private nextEntityId = 100;
  private runSeed = 1337;

  // Juice & Camera
  private camX = 18 * TILE_SIZE;
  private camY = 13 * TILE_SIZE;
  private trauma = 0;
  private hitstopTimer = 0;
  private elapsed = 0;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private floatTexts: FloatingText[] = [];
  private floatCursor = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private hintedPickaxe = false;
  private hintedWeapon = false;

  // Input
  private keysHeld = new Set<string>();
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private hasPointerMoved = false;
  private mouseDown = false;
  private attackBufferedTimer = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAttackHeld = false;
  private lastMoveDirX = 1;
  private lastMoveDirY = 0;

  private lastHudPush = 0;
  private hudDirty = true;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    this.mapCacheCanvas = document.createElement('canvas');
    this.mapCacheCtx = this.mapCacheCanvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        color: '#fff',
        life: 0,
        maxLife: 1,
        gravity: 0,
      });
    }
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      this.floatTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -20,
        text: '',
        color: '#fff',
        life: 0,
        maxLife: 1,
      });
    }

    this.surfaceTiles = this.buildSurfaceMap();
    this.loadFromStorage();
    this.syncBodyState();
    this.bindEvents();
    this.handleResize();
    this.pushHud(true);
  }

  private buildSurfaceMap(): Uint8Array {
    // 0 = grass, 1 = stone cobble courtyard, 2 = dirt path, 3 = fence/hedge boundary, 4 = cottage footprint, 5 = garden plot
    const t = new Uint8Array(SURFACE_WIDTH * SURFACE_HEIGHT);
    t.fill(0);

    // Boundary rock/trees
    for (let y = 0; y < SURFACE_HEIGHT; y++) {
      for (let x = 0; x < SURFACE_WIDTH; x++) {
        if (x <= 1 || x >= SURFACE_WIDTH - 2 || y <= 2 || y >= SURFACE_HEIGHT - 3) {
          t[y * SURFACE_WIDTH + x] = 3;
        }
      }
    }

    // Smithy cobblestone courtyard
    for (let y = 8; y <= 16; y++) {
      for (let x = 4; x <= 13; x++) {
        t[y * SURFACE_WIDTH + x] = 1;
      }
    }

    // Cottage building back wall footprint (tx 5..12, ty 5..9)
    for (let y = 5; y <= 9; y++) {
      for (let x = 5; x <= 12; x++) {
        t[y * SURFACE_WIDTH + x] = 4;
      }
    }

    // Winding path from smithy through back garden to cave mouth
    for (let x = 13; x <= 27; x++) {
      t[12 * SURFACE_WIDTH + x] = 2;
      if (x >= 24) {
        t[11 * SURFACE_WIDTH + x] = 2;
        t[13 * SURFACE_WIDTH + x] = 2;
      }
    }

    // Raised garden beds
    for (let x = 16; x <= 20; x++) {
      t[8 * SURFACE_WIDTH + x] = 5;
      t[9 * SURFACE_WIDTH + x] = 5;
      t[15 * SURFACE_WIDTH + x] = 5;
      t[16 * SURFACE_WIDTH + x] = 5;
    }

    // Decorative flowers and apple trees
    this.surfaceFlowers = [
      { x: 14.5, y: 10.2, v: 0 },
      { x: 15.2, y: 14.2, v: 1 },
      { x: 21.6, y: 9.5, v: 2 },
      { x: 22.0, y: 15.2, v: 0 },
      { x: 24.8, y: 15.0, v: 1 },
      { x: 25.4, y: 8.6, v: 2 },
    ];
    this.surfaceTrees = [
      { x: 14, y: 5 },
      { x: 22, y: 5 },
      { x: 29, y: 8 },
      { x: 29, y: 15 },
      { x: 22, y: 18 },
      { x: 12, y: 18 },
    ];

    return t;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
    this.resizeObserver?.disconnect();
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.viewW = Math.max(320, w);
    this.viewH = Math.max(240, h);
    this.canvas.width = this.viewW;
    this.canvas.height = this.viewH;
    this.lightCanvas.width = this.viewW;
    this.lightCanvas.height = this.viewH;
    this.zoom = this.viewW < 640 ? 1.55 : 2.1;
    this.ctx.imageSmoothingEnabled = false;
  }

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onBlur = () => {
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.mouseDown = false;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchAttackHeld = false;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.hasPointerMoved = true;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.neighborModalOpen ||
      this.settingsOpen
    ) {
      return;
    }
    if (e.pointerType === 'touch') return;
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.hasPointerMoved = true;

    if (e.button === 2) {
      // Right-click fires the equipped weapon's special ability
      this.triggerWeaponAbility();
      return;
    }

    if (e.button === 0) {
      this.mouseDown = true;
      this.attackBufferedTimer = 0.12;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.neighborModalOpen ||
      this.settingsOpen
    ) {
      return;
    }
    if (Math.abs(e.deltaY) > 2) {
      this.setActiveTool(this.activeTool === 'weapon' ? 'pickaxe' : 'weapon');
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    ) {
      return;
    }

    const code = e.code;

    if (this.settingsOpen) {
      if (code === 'Escape') {
        e.preventDefault();
        this.setSettingsOpen(false);
      }
      return;
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame(false);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.forgeOpen) {
        this.setForgeOpen(false);
        return;
      }
      if (this.furnaceOpen) {
        this.setFurnaceOpen(false);
        return;
      }
      if (this.gemModalOpen) {
        this.setGemModalOpen(false);
        return;
      }
      if (this.backpackOpen) {
        this.setBackpackOpen(false);
        return;
      }
      if (this.neighborModalOpen) {
        this.setNeighborModalOpen(false);
        return;
      }
      if (this.phase === 'playing') {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.neighborModalOpen
    ) {
      if (code === 'KeyE') {
        e.preventDefault();
        if (this.forgeOpen) this.setForgeOpen(false);
        if (this.furnaceOpen) this.setFurnaceOpen(false);
        if (this.gemModalOpen) this.setGemModalOpen(false);
        if (this.backpackOpen) this.setBackpackOpen(false);
        if (this.neighborModalOpen) this.setNeighborModalOpen(false);
      } else if (code === 'KeyB' && this.backpackOpen) {
        e.preventDefault();
        this.setBackpackOpen(false);
      }
      return;
    }

    this.keysHeld.add(code);

    if (code === 'Digit1') {
      this.setActiveTool('weapon');
    } else if (code === 'Digit2') {
      this.setActiveTool('pickaxe');
    } else if (code === 'Tab') {
      e.preventDefault();
      this.setActiveTool(this.activeTool === 'weapon' ? 'pickaxe' : 'weapon');
    } else if (code === 'KeyB') {
      e.preventDefault();
      this.setBackpackOpen(true);
    } else if (code === 'Space' || code === 'KeyJ') {
      e.preventDefault();
      this.attackBufferedTimer = 0.12;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyR') {
      e.preventDefault();
      this.triggerRoll();
    } else if (code === 'KeyF') {
      e.preventDefault();
      this.triggerWeaponAbility();
    } else if (code === 'KeyE') {
      e.preventDefault();
      this.interact();
    } else if (code === 'KeyQ') {
      e.preventDefault();
      if (this.zone === 'cave' || this.zone === 'space') {
        this.returnHomeSafely();
      } else if (this.zone === 'spaceship') {
        this.exitSpaceship();
      } else if (this.zone === 'dungeon') {
        this.exitSecretDungeon();
      }
    } else if (code === 'KeyM') {
      this.toggleMute();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  // Public API for React UI
  public hasSavedProgress(): boolean {
    return (
      this.stats.itemsForged > 0 ||
      this.stats.alloysSmelted > 0 ||
      this.stats.oresMined > 0 ||
      this.stats.essencesCollected > 0 ||
      this.stats.gemsFound > 0 ||
      this.alloys.length > 0 ||
      this.essences > 0 ||
      this.gems.length > 0 ||
      this.gold > 0 ||
      this.backpackGear.length > 0 ||
      this.orbitGear.length > 0 ||
      this.landedCosmicPickups.length > 0 ||
      this.upgrades.anvilLevel > 1 ||
      this.upgrades.hammerLevel > 1 ||
      this.upgrades.bellowsLevel > 1 ||
      ORE_ORDER.some((id) => (this.stash[id] ?? 0) > 0)
    );
  }

  public startGame(freshReset: boolean): void {
    if (freshReset) {
      this.resetProgress();
    }
    this.phase = 'playing';
    this.forgeOpen = false;
    this.furnaceOpen = false;
    this.gemModalOpen = false;
    this.backpackOpen = false;
    this.keysHeld.clear();
    this.mouseDown = false;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus();
    this.enterSurface(true);
    this.syncBodyState();
    this.pushHud(true);
  }

  public getSaveSlotSummaries(): SaveSlotSummary[] {
    return this.saveSlots.map(({ data: _data, ...summary }) => summary);
  }

  public saveCurrentToSlot(name: string, replaceSlotId?: string): SaveSlotSummary | null {
    const data = this.buildSaveData();
    const fallbackName = `Depth ${Math.max(1, this.stats.maxDepthReached)} Smithy`;
    const slot: StoredSaveSlot<SaveData> = {
      id: `slot_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
      name: name.trim() || fallbackName,
      savedAt: Date.now(),
      maxDepthReached: this.stats.maxDepthReached,
      gold: this.gold,
      itemsForged: this.stats.itemsForged,
      weaponName: this.weapon.name,
      data,
    };
    this.saveSlots = upsertSaveSlot(this.saveSlots, slot, replaceSlotId);
    this.persistSaveSlots();
    this.showToast(`Saved "${slot.name}" to Save Slot`);
    this.hudDirty = true;
    this.pushHud(true);
    const { data: _ignored, ...summary } = slot;
    return summary;
  }

  public archiveAndStartNewGame(saveName: string, replaceSlotId?: string): void {
    if (this.hasSavedProgress()) {
      this.saveCurrentToSlot(saveName, replaceSlotId);
    }
    this.startGame(true);
  }

  public loadSaveSlot(slotId: string): boolean {
    const target = this.saveSlots.find((s) => s.id === slotId);
    if (!target) return false;
    this.resetProgress(false);
    this.applySaveData(target.data);
    this.saveToStorage();
    this.phase = 'playing';
    this.forgeOpen = false;
    this.furnaceOpen = false;
    this.gemModalOpen = false;
    this.backpackOpen = false;
    this.settingsOpen = false;
    this.keysHeld.clear();
    this.mouseDown = false;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus();
    this.enterSurface(true);
    this.showToast(`Loaded "${target.name}"!`);
    this.syncBodyState();
    this.pushHud(true);
    return true;
  }

  public renameSaveSlotById(slotId: string, newName: string): void {
    this.saveSlots = renameSaveSlot(this.saveSlots, slotId, newName);
    this.persistSaveSlots();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public deleteSaveSlotById(slotId: string): void {
    this.saveSlots = deleteSaveSlot(this.saveSlots, slotId);
    this.persistSaveSlots();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public wakeAtHearth(): void {
    this.phase = 'playing';
    this.forgeOpen = false;
    this.furnaceOpen = false;
    this.gemModalOpen = false;
    this.backpackOpen = false;
    this.keysHeld.clear();
    this.mouseDown = false;
    this.enterSurface(true);
    this.showToast('Woke up safely at your hearth');
    this.syncBodyState();
    this.pushHud(true);
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    this.keysHeld.clear();
    this.mouseDown = false;
    this.syncBodyState();
    this.pushHud(true);
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.forgeOpen = false;
    this.furnaceOpen = false;
    this.gemModalOpen = false;
    this.backpackOpen = false;
    this.keysHeld.clear();
    this.mouseDown = false;
    this.enterSurface(true);
    this.syncBodyState();
    this.pushHud(true);
  }

  public setActiveTool(tool: ToolSlot): void {
    this.activeTool = tool;
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setForgeOpen(open: boolean): void {
    if (this.zone !== 'surface') return;
    this.forgeOpen = open;
    if (open) {
      this.furnaceOpen = false;
      this.gemModalOpen = false;
      this.backpackOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.syncBodyState();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setFurnaceOpen(open: boolean): void {
    if (this.zone !== 'surface') return;
    if (open && !isFurnaceUnlocked(this.stats.maxDepthReached)) {
      sound.playMineHit(false);
      this.showToast(`Alloy Furnace unlocks at Depth ${FURNACE_UNLOCK_DEPTH}!`);
      return;
    }
    this.furnaceOpen = open;
    if (open) {
      this.forgeOpen = false;
      this.gemModalOpen = false;
      this.backpackOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.syncBodyState();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setGemModalOpen(open: boolean): void {
    if (this.zone !== 'surface') return;
    this.gemModalOpen = open;
    if (open) {
      this.forgeOpen = false;
      this.furnaceOpen = false;
      this.backpackOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.syncBodyState();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setBackpackOpen(open: boolean): void {
    if (this.phase !== 'playing') return;
    this.backpackOpen = open;
    if (open) {
      this.forgeOpen = false;
      this.furnaceOpen = false;
      this.gemModalOpen = false;
      this.neighborModalOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.syncBodyState();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setNeighborModalOpen(open: boolean): void {
    if (this.phase !== 'playing') return;
    if (open && !this.activeNeighbor) return;
    this.neighborModalOpen = open;
    if (open) {
      this.forgeOpen = false;
      this.furnaceOpen = false;
      this.gemModalOpen = false;
      this.backpackOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.syncBodyState();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public dismissNeighborRequest(): void {
    if (!this.activeNeighbor) return;
    const name = this.activeNeighbor.neighborName;
    this.activeNeighbor = null;
    this.neighborModalOpen = false;
    this.neighborSpawnTimer = 8;
    this.showToast(`${name} waved goodbye over the fence.`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public fulfillNeighborRequest(
    source: 'backpack' | 'weapon' | 'pickaxe' | 'armor',
    backpackIndex?: number,
  ): { ok: boolean; message: string } {
    if (!this.activeNeighbor) {
      return { ok: false, message: 'No neighbor is waiting at the fence.' };
    }
    const req = this.activeNeighbor;
    let targetItem: ForgedGearItem | null = null;
    if (source === 'backpack') {
      if (backpackIndex === undefined || backpackIndex < 0 || backpackIndex >= this.backpackGear.length) {
        return { ok: false, message: 'Item not found in backpack.' };
      }
      targetItem = this.backpackGear[backpackIndex];
    } else if (source === 'weapon') {
      targetItem = this.weapon;
    } else if (source === 'pickaxe') {
      targetItem = this.pickaxe;
    } else {
      targetItem = this.armor;
    }

    if (!doesItemMatchNeighborRequest(targetItem, req.requirement)) {
      return { ok: false, message: `That item doesn't match "${req.requirement.label}".` };
    }

    // Remove item (and return any infused gem to the chest if trading equipped weapon)
    if (source === 'backpack' && backpackIndex !== undefined) {
      this.backpackGear = this.backpackGear.filter((_, i) => i !== backpackIndex);
    } else if (source === 'weapon') {
      const swap = equipWeaponPreservingGem(
        this.weapon,
        { ...STARTER_WEAPON },
        this.gems,
        `gem_nbr_${this.nextEntityId++}`,
      );
      this.weapon = this.normalizeGearItem(swap.nextWeapon);
      this.gems = swap.nextGems;
    } else if (source === 'pickaxe') {
      this.pickaxe = { ...STARTER_PICKAXE };
    } else if (source === 'armor') {
      this.armor = { ...STARTER_ARMOR };
      this.maxHp = this.armor.maxHp || 85;
      this.hp = Math.min(this.hp, this.maxHp);
    }

    // Grant reward!
    const reward = req.reward;
    if (reward.kind === 'gold') {
      this.gold += reward.amount;
    } else if (reward.kind === 'gem') {
      this.gems = [
        ...this.gems,
        {
          id: `gem_nbr_${Date.now()}_${this.nextEntityId++}`,
          type: reward.gemType,
          level: reward.level,
        },
      ];
    } else if (reward.kind === 'ore') {
      this.stash = {
        ...this.stash,
        [reward.oreId]: (this.stash[reward.oreId] ?? 0) + reward.amount,
      };
    }

    const spot = this.getNeighborSpot();
    sound.playCosmicChime();
    this.spawnBurst(spot.x, spot.y + 8, 22, '#fde047', '#4ade80');
    const rewardLabel = formatNeighborReward(reward);
    const message = `${req.neighborName} traded ${rewardLabel} for your ${targetItem.name}!`;
    this.activeNeighbor = null;
    this.neighborModalOpen = false;
    this.neighborSpawnTimer = 8;
    this.showToast(message);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return { ok: true, message };
  }

  public getNeighborSpot(): { x: number; y: number } {
    const idx = this.activeNeighbor?.fenceSpotIndex ?? 0;
    return NEIGHBOR_FENCE_SPOTS[Math.abs(idx) % NEIGHBOR_FENCE_SPOTS.length];
  }

  public setTouchMove(x: number, y: number): void {
    const len = Math.hypot(x, y);
    if (len > 1) {
      this.touchMoveX = x / len;
      this.touchMoveY = y / len;
    } else {
      this.touchMoveX = x;
      this.touchMoveY = y;
    }
    if (len > 0.15) {
      this.hasPointerMoved = false;
    }
  }

  public setTouchAttackHeld(held: boolean): void {
    this.touchAttackHeld = held;
    if (held) {
      this.hasPointerMoved = false;
      this.attackBufferedTimer = 0.12;
    }
  }

  public setSettingsOpen(open: boolean): void {
    this.settingsOpen = open;
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setRaceModalOpen(open: boolean): void {
    this.raceModalOpen = open;
    if (open) {
      this.forgeOpen = false;
      this.furnaceOpen = false;
      this.gemModalOpen = false;
      this.backpackOpen = false;
      this.neighborModalOpen = false;
      this.settingsOpen = false;
    }
    this.keysHeld.clear();
    this.mouseDown = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchAttackHeld = false;
    this.hudDirty = true;
    this.pushHud(true);
  }

  private getRaceBonuses() {
    return computeRaceBonuses(this.equippedRaces);
  }

  private syncPlayerMaxHp(preserveRatio = false): void {
    const baseHp = this.armor.maxHp || 85;
    const nextMax = Math.max(20, Math.round(baseHp * this.getRaceBonuses().maxHpMult));
    if (preserveRatio && this.maxHp > 0) {
      const ratio = this.hp / this.maxHp;
      this.maxHp = nextMax;
      this.hp = Math.min(this.maxHp, Math.max(1, Math.round(this.maxHp * ratio)));
    } else {
      this.maxHp = nextMax;
      this.hp = Math.min(this.hp, this.maxHp);
    }
  }

  public rollNewRace(): { race: RaceDef; isNew: boolean } | null {
    if (this.essences < RACE_ROLL_COST) {
      this.showToast(`Need ${RACE_ROLL_COST} Monster Essences to roll a race!`);
      return null;
    }
    this.essences -= RACE_ROLL_COST;
    const rolled = rollRace(Math.random);
    const isNew = !this.ownedRaces.includes(rolled.id);
    if (isNew) {
      this.ownedRaces = [...this.ownedRaces, rolled.id];
    }
    sound.playCosmicChime();
    this.spawnBurst(this.px, this.py, isNew ? 26 : 12, rolled.color, rolled.accent);
    this.showToast(
      isNew
        ? `Unlocked ${rolled.rarity.toUpperCase()} race: ${rolled.name}!`
        : `Rolled ${rolled.name} (already owned).`,
    );
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return { race: rolled, isNew };
  }

  public toggleEquipRace(raceId: RaceId): { ok: boolean; message: string } {
    const res = toggleEquipRace(this.ownedRaces, this.equippedRaces, raceId);
    if (!res.ok) {
      this.showToast(res.message);
      return res;
    }
    this.equippedRaces = res.equippedRaces;
    this.syncPlayerMaxHp(true);
    sound.playPickup();
    this.showToast(res.message);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return res;
  }

  public setScreenShake(enabled: boolean): void {
    this.settings = { ...this.settings, screenShake: enabled };
    if (!enabled) {
      this.trauma = 0;
    }
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setSoundEnabled(enabled: boolean): void {
    this.settings = { ...this.settings, soundEnabled: enabled };
    sound.muted = !enabled;
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setAutoGodHit(enabled: boolean): void {
    this.settings = { ...this.settings, autoGodHit: enabled };
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setAutoWhiteHot(enabled: boolean): void {
    this.settings = { ...this.settings, autoWhiteHot: enabled };
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setAutoBullseyeQuench(enabled: boolean): void {
    this.settings = { ...this.settings, autoBullseyeQuench: enabled };
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setUnbreakableGear(enabled: boolean): void {
    this.settings = { ...this.settings, unbreakableGear: enabled };
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setGuaranteedOrbitReturn(enabled: boolean): void {
    this.settings = { ...this.settings, guaranteedOrbitReturn: enabled };
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setSantaTheme(enabled: boolean): void {
    this.settings = { ...this.settings, santaTheme: enabled };
    this.mapCacheDirty = true;
    if (enabled) {
      sound.playSantaChime();
    }
    this.saveSettings();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public setEntryDepth(depth: number): void {
    const cap = Math.min(MAX_CAVE_DEPTH, Math.max(1, this.stats.maxDepthReached));
    this.entryDepth = Math.max(1, Math.min(cap, Math.round(depth)));
    sound.playPickup();
    this.showToast(`Cave rope set to Depth ${this.entryDepth}`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public redeemCode(rawCode: string): RedeemCodeResult {
    const res = redeemSecretCode(rawCode, this.stash, this.settings, {
      gems: this.gems,
      essences: this.essences,
      maxDepthReached: this.stats.maxDepthReached,
      weapon: this.weapon,
      pickaxe: this.pickaxe,
      armor: this.armor,
      backpackGear: this.backpackGear,
    });
    if (res.ok) {
      this.stash = res.nextStash;
      this.settings = res.nextSettings;
      this.gems = res.nextGems;
      this.essences = res.nextEssences;
      this.stats = {
        ...this.stats,
        maxDepthReached: Math.max(this.stats.maxDepthReached, res.nextMaxDepthReached),
      };
      if (res.nextWeapon) {
        if (res.isMasterGrant && this.weapon && this.weapon.id !== res.nextWeapon.id) {
          this.backpackGear = [this.weapon, ...this.backpackGear];
        }
        this.weapon = this.normalizeGearItem(res.nextWeapon);
        if (res.isMasterGrant) {
          this.activeTool = 'weapon';
          this.abilityCooldown = 0;
          this.rollCooldown = 0;
        }
      }
      if (res.nextPickaxe) {
        if (res.isMasterGrant && this.pickaxe && this.pickaxe.id !== res.nextPickaxe.id) {
          this.backpackGear = [this.pickaxe, ...this.backpackGear];
        }
        this.pickaxe = this.normalizeGearItem(res.nextPickaxe);
        if (res.isMasterGrant) {
          this.activeTool = 'pickaxe';
          this.fortuneCooldown = 0;
        }
      }
      if (res.nextArmor) {
        this.armor = this.normalizeGearItem(res.nextArmor);
        this.syncPlayerMaxHp(false);
        this.hp = this.maxHp;
      }
      if (res.unlockAllRaces) {
        this.ownedRaces = unlockAllRaces();
      }
      if (GAMEPLAY_CHEAT_CODES.has(res.code) && !this.cheatCodesUsed.includes(res.code)) {
        this.cheatCodesUsed = [...this.cheatCodesUsed, res.code];
        this.saveToStorage();
      }
      sound.muted = !this.settings.soundEnabled;

      if (res.code === 'ALLMINE') {
        sound.playOreBreak();
        this.saveToStorage();
        this.showToast('ALLMINE: +99 of all ores & coal!');
      } else if (res.code === 'SMACK') {
        sound.playForgeHammer();
        this.saveSettings();
        this.showToast('SMACK: Auto God Hit enabled!');
      } else if (res.code === 'BURN') {
        sound.playForgeHammer();
        this.saveSettings();
        this.showToast('BURN: Auto White-Hot forging enabled!');
      } else if (res.code === 'SPLASH') {
        sound.playQuenchSplash(30);
        this.saveSettings();
        this.showToast('SPLASH: Auto Quench Bullseye (+30) enabled!');
      } else if (res.code === 'HARD') {
        sound.playForgeHammer();
        this.saveSettings();
        this.showToast('HARD: Unbreakable Gear enabled!');
      } else if (res.code === 'COSMIC') {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 26, '#c084fc', '#38bdf8');
        this.addTrauma(0.28);
        this.saveToStorage();
        this.showToast('COSMIC: Equipped gear infused (+20% all stats, Unbreakable)!');
      } else if (res.code === 'CELESTIAL') {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 36, '#67e8f9', '#fef08a');
        this.addTrauma(0.32);
        this.saveToStorage();
        this.showToast('CELESTIAL: All equipped gear ascended (+50% stats, halved ability CD)!');
      } else if (res.code === 'GRAVITY') {
        sound.playCosmicChime();
        this.saveSettings();
        this.showToast('GRAVITY: Orbit gear now returns 100% of the time!');
      } else if (res.code === 'SANTA') {
        this.mapCacheDirty = true;
        sound.playSantaChime();
        this.spawnBurst(this.px, this.py, 24, '#ffffff', '#ef4444');
        this.saveSettings();
        this.showToast('SANTA: Ho ho ho! Snow theme & Santa hats enabled!');
      } else if (res.code === 'DEEP') {
        sound.playTransition();
        this.saveToStorage();
        this.showToast(`DEEP: Depths 1–${MAX_CAVE_DEPTH}, Furnace & Gems unlocked!`);
      } else if (res.code === 'BLING') {
        sound.playOreBreak();
        this.saveToStorage();
        this.showToast('BLING: Added all elemental gems!');
      } else if (res.code === 'GHOSTY') {
        sound.playPickup();
        this.saveToStorage();
        this.showToast('GHOSTY: +999 Monster Essences!');
      } else if (res.code === 'MASTERP' && res.nextPickaxe) {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 28, '#facc15', '#4ade80');
        this.addTrauma(0.28);
        this.saveToStorage();
        this.showToast(`MASTERP: ${res.nextPickaxe.name} (10× ore drops & ZERO Fortune CD)!`);
      } else if (res.code === 'MASTER' && res.nextWeapon) {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 32, '#facc15', '#c084fc');
        this.addTrauma(0.32);
        this.saveToStorage();
        this.showToast(`MASTER: ${res.nextWeapon.name} (Axe dmg/range · Dagger speed · Katana blink)!`);
      } else if (res.isMasterGrant && res.nextWeapon) {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 26, '#facc15', '#fef9c3');
        this.addTrauma(0.28);
        this.saveToStorage();
        this.showToast(`${res.code}: ${res.nextWeapon.name} (ZERO ability & roll cooldown)!`);
      } else if (res.unlockAllRaces) {
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py, 36, '#fb7185', '#fde047');
        this.addTrauma(0.32);
        this.saveToStorage();
        this.showToast(`RUN: All ${this.ownedRaces.length} races unlocked! Equip up to ${MAX_EQUIPPED_RACES}!`);
      }

      this.hudDirty = true;
      this.pushHud(true);
    }
    return res;
  }

  public toggleMute(): void {
    this.setSoundEnabled(!this.settings.soundEnabled);
  }

  public completeTutorial(): void {
    if (this.tutorialSeen) return;
    this.tutorialSeen = true;
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public triggerRopeHome(): void {
    if (this.phase === 'playing' && (this.zone === 'cave' || this.zone === 'space')) {
      this.returnHomeSafely();
    } else if (this.phase === 'playing' && this.zone === 'spaceship') {
      this.exitSpaceship();
    } else if (this.phase === 'playing' && this.zone === 'dungeon') {
      this.exitSecretDungeon();
    }
  }

  public smeltAlloyAtFurnace(selectedOres: OreId[]): ForgedAlloy | null {
    if (!isFurnaceUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Alloy Furnace unlocks at Depth ${FURNACE_UNLOCK_DEPTH}!`);
      return null;
    }
    const res = smeltAlloy(this.stash, selectedOres);
    if (!res) return null;
    this.stash = res.nextStash;
    this.alloys = [...this.alloys, res.alloy];
    this.stats.alloysSmelted += 1;
    sound.playForgeHammer();
    this.spawnBurst(
      FURNACE_TILE.x * TILE_SIZE + 16,
      FURNACE_TILE.y * TILE_SIZE + 12,
      20,
      '#f97316',
      res.alloy.highlight,
    );
    this.addTrauma(0.24);
    this.showToast(`Smelted ${res.alloy.name}!`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return res.alloy;
  }

  public startForgeSession(ingredients: CrucibleIngredient[]): boolean {
    const effUpgrades = getEffectiveForgeUpgrades(this.upgrades, this.equippedRaces);
    const maxSlots = getMaxForgeSlots(effUpgrades.anvilLevel);
    const res = deductCrucibleIngredients(this.stash, this.alloys, ingredients, maxSlots);
    if (!res) return false;
    this.stash = res.nextStash;
    this.alloys = res.nextAlloys;
    sound.playTransition();
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public recordForgeComplete(item: ForgedGearItem, equipImmediately: boolean): void {
    this.stats.itemsForged += 1;
    sound.playForgeHammer();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      24,
      item.color,
      item.accentColor,
    );
    this.addTrauma(0.32);
    if (equipImmediately) {
      this.equipForgedItem(item, false);
    } else {
      this.saveToStorage();
      this.hudDirty = true;
      this.pushHud(true);
    }
  }

  public recordOrbitLost(lostBlueprint: ForgedGearItem): void {
    const clean = this.normalizeGearItem({
      ...lostBlueprint,
      isStarter: false,
      infusedGem: undefined,
    });
    this.orbitGear = [...this.orbitGear, clean];
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public recordForgeOverheat(salvagedAlloys: ForgedAlloy[]): void {
    if (salvagedAlloys.length > 0) {
      this.alloys = [...this.alloys, ...salvagedAlloys];
    }
    sound.playOverheatMeltdown();
    this.spawnBurst(
      FURNACE_TILE.x * TILE_SIZE + 16,
      FURNACE_TILE.y * TILE_SIZE + 12,
      28,
      '#ef4444',
      '#fb923c',
    );
    this.addTrauma(0.38);
    this.showToast(
      `Overheated into sludge! Salvaged ${salvagedAlloys.length} alloy${salvagedAlloys.length === 1 ? '' : 's'}.`,
    );
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  private normalizeGearItem(item: ForgedGearItem): ForgedGearItem {
    const maxDur = getGearMaxDurability(item);
    const dur = getGearDurability({ ...item, maxDurability: maxDur });
    const wt = item.category === 'weapon' ? getWeaponType(item) : undefined;
    const wtCfg = wt ? WEAPON_TYPE_STATS[wt] : null;
    const armorDR =
      item.category === 'armor'
        ? typeof item.damageReduction === 'number'
          ? item.damageReduction
          : 0.06
        : item.damageReduction;
    return {
      ...item,
      ...(wt ? { weaponType: wt, range: wtCfg!.range, cooldown: wtCfg!.cooldown } : {}),
      ...(item.category === 'armor' ? { damageReduction: armorDR } : {}),
      id: item.id || `gear_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
      durability: dur,
      maxDurability: maxDur,
    };
  }

  public equipForgedItem(item: ForgedGearItem, playAudio = true): void {
    const normalized = this.normalizeGearItem(item);
    let returnedGemName = '';

    if (normalized.category === 'weapon') {
      const prev = this.weapon;
      const equipRes = equipWeaponPreservingGem(prev, normalized, this.gems);
      this.weapon = equipRes.nextWeapon;
      this.gems = equipRes.nextGems;
      if (equipRes.returnedGem) {
        returnedGemName = getGemDisplayName(equipRes.returnedGem);
      }
      if (!prev.isStarter && getGearDurability(prev) > 0) {
        const storedPrev: ForgedGearItem = { ...prev, infusedGem: undefined };
        this.backpackGear = [...this.backpackGear, this.normalizeGearItem(storedPrev)];
      }
      this.activeTool = 'weapon';
    } else if (normalized.category === 'pickaxe') {
      const prev = this.pickaxe;
      if (!prev.isStarter && getGearDurability(prev) > 0) {
        this.backpackGear = [...this.backpackGear, this.normalizeGearItem(prev)];
      }
      this.pickaxe = normalized;
      this.activeTool = 'pickaxe';
    } else {
      const prev = this.armor;
      if (!prev.isStarter && getGearDurability(prev) > 0) {
        this.backpackGear = [...this.backpackGear, this.normalizeGearItem(prev)];
      }
      this.armor = normalized;
      this.maxHp = normalized.maxHp || 100;
      this.hp = this.maxHp;
    }

    if (playAudio) {
      sound.playPickup();
    }
    this.showToast(
      returnedGemName
        ? `Equipped ${normalized.name} (${returnedGemName} returned to chest)!`
        : `Equipped ${normalized.name}!`,
    );
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  public storeForgedInBackpack(item: ForgedGearItem): boolean {
    const normalized = this.normalizeGearItem({ ...item, isStarter: false, infusedGem: undefined });
    this.backpackGear = [...this.backpackGear, normalized];
    sound.playPickup();
    this.showToast(`Stored ${normalized.name} in Backpack`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public equipBackpackGear(index: number): boolean {
    if (this.zone !== 'surface') {
      this.showToast('Return to Garden Smithy to swap gear!');
      return false;
    }
    if (index < 0 || index >= this.backpackGear.length) return false;
    const chosen = this.backpackGear[index];
    if (getGearDurability(chosen) <= 0) {
      this.backpackGear = this.backpackGear.filter((_, i) => i !== index);
      this.saveToStorage();
      this.hudDirty = true;
      this.pushHud(true);
      return false;
    }
    this.backpackGear = this.backpackGear.filter((_, i) => i !== index);
    this.equipForgedItem(chosen, true);
    return true;
  }

  public sellOre(oreId: OreId, amount = 1): boolean {
    if (this.zone !== 'surface') {
      this.showToast('Return to Garden Smithy to sell ores!');
      return false;
    }
    const res = sellOreFromStash(this.stash, this.gold, oreId, amount);
    if (!res) return false;
    const goldMult = this.getRaceBonuses().goldMult;
    const bonusGold = Math.round(res.earned * goldMult) - res.earned;
    this.stash = res.nextStash;
    this.gold = res.nextGold + Math.max(0, bonusGold);
    sound.playPickup();
    this.showToast(`Sold ${res.soldCount}x ${ORES[oreId].shortName} (+${res.earned + Math.max(0, bonusGold)}G)`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public sellBackpackGear(index: number): boolean {
    if (this.zone !== 'surface') {
      this.showToast('Return to Garden Smithy to sell gear!');
      return false;
    }
    const res = sellGearFromBackpack(this.backpackGear, this.gold, index);
    if (!res) return false;
    const goldMult = this.getRaceBonuses().goldMult;
    const bonusGold = Math.round(res.earned * goldMult) - res.earned;
    this.backpackGear = res.nextBackpack;
    this.gold = res.nextGold + Math.max(0, bonusGold);
    sound.playPickup();
    this.showToast(`Sold ${res.soldItem.name} (+${res.earned + Math.max(0, bonusGold)}G)`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public upgradeForgeStation(station: 'anvil' | 'hammer' | 'bellows'): boolean {
    if (this.zone !== 'surface') {
      this.showToast('Return to Garden Smithy to upgrade stations!');
      return false;
    }
    const res = upgradeStation(this.gold, this.upgrades, station);
    if (!res) {
      sound.playMineHit(false);
      this.showToast('Not enough Gold or already max level!');
      return false;
    }
    this.gold = res.nextGold;
    this.upgrades = res.nextUpgrades;
    sound.playForgeHammer();
    const label =
      station === 'anvil'
        ? `Anvil Lv.${res.newLevel} (${getMaxForgeSlots(res.newLevel)} Forge Slots!)`
        : station === 'hammer'
          ? `Hammer Lv.${res.newLevel} (Wider Timing Bar!)`
          : `Bellows Lv.${res.newLevel} (Steadier Heat Bar!)`;
    const burstPos = station === 'bellows' ? FURNACE_TILE : ANVIL_TILE;
    this.spawnBurst(
      burstPos.x * TILE_SIZE + 16,
      burstPos.y * TILE_SIZE + 12,
      18,
      '#fbbf24',
      '#fef08a',
    );
    this.addTrauma(0.22);
    this.showToast(`Upgraded ${label}`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public upgradeBagGem(gemId: string): boolean {
    if (!isGemSystemUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Gem Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH}!`);
      return false;
    }
    const res = upgradeGem(this.gems, gemId, this.essences);
    if (!res) return false;
    this.gems = res.nextGems;
    this.essences = res.nextEssences;
    const def = GEMS[res.upgradedGem.type];
    sound.playForgeHammer();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      14,
      def.color,
      def.highlight,
    );
    this.showToast(`Merged into Lv.${res.upgradedGem.level} ${def.name}!`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public upgradeWeaponGem(): boolean {
    if (!isGemSystemUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Gem Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH}!`);
      return false;
    }
    const res = upgradeWeaponInfusedGem(this.weapon, this.gems, this.essences);
    if (!res) return false;
    this.weapon = res.nextWeapon;
    this.gems = res.nextGems;
    this.essences = res.nextEssences;
    const gem = this.weapon.infusedGem!;
    const def = GEMS[gem.type];
    sound.playForgeHammer();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      14,
      def.color,
      def.highlight,
    );
    this.showToast(`Merged Sword ${def.name} to Lv.${gem.level}!`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public fuseGem(gemId: string): boolean {
    if (!isGemSystemUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Gem Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH}!`);
      return false;
    }
    const res = fuseGemToWeapon(this.weapon, this.gems, gemId);
    if (!res) return false;
    this.weapon = res.nextWeapon;
    this.gems = res.nextGems;
    const infused = this.weapon.infusedGem!;
    const def = GEMS[infused.type];
    const displayName = getGemDisplayName(infused);
    sound.playPickup();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      16,
      infused.evolved ? def.evolvedColor : def.color,
      infused.evolved ? def.evolvedHighlight : def.highlight,
    );
    this.showToast(
      `Fused ${infused.evolved ? 'Evolved' : `Lv.${infused.level}`} ${displayName} (+${getGemElementalDamage(infused)} ${def.elementLabel})!`,
    );
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public evolveBagGem(gemId: string): boolean {
    if (!isGemSystemUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Gem Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH}!`);
      return false;
    }
    const res = evolveGem(this.gems, gemId, this.essences);
    if (!res) return false;
    this.gems = res.nextGems;
    this.essences = res.nextEssences;
    const def = GEMS[res.evolvedGem.type];
    sound.playForgeHammer();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      24,
      def.evolvedColor,
      '#fef08a',
    );
    this.showToast(`Evolved into ${def.evolvedName}!`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  public evolveWeaponGem(): boolean {
    if (!isGemSystemUnlocked(this.stats.maxDepthReached)) {
      this.showToast(`Gem Merging & Infusion unlock at Depth ${GEM_SYSTEM_UNLOCK_DEPTH}!`);
      return false;
    }
    const res = evolveWeaponInfusedGem(this.weapon, this.essences);
    if (!res) return false;
    this.weapon = res.nextWeapon;
    this.essences = res.nextEssences;
    const gem = this.weapon.infusedGem!;
    const def = GEMS[gem.type];
    sound.playForgeHammer();
    this.spawnBurst(
      ANVIL_TILE.x * TILE_SIZE + 16,
      ANVIL_TILE.y * TILE_SIZE + 12,
      24,
      def.evolvedColor,
      '#fef08a',
    );
    this.showToast(`Evolved Sword Gem into ${def.evolvedName}!`);
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
    return true;
  }

  private resetProgress(persist = true): void {
    this.stash = EMPTY_INVENTORY();
    this.satchel = EMPTY_INVENTORY();
    this.alloys = [];
    this.essences = 0;
    this.satchelEssences = 0;
    this.gems = [];
    this.satchelGems = [];
    this.gold = 0;
    this.backpackGear = [];
    this.orbitGear = [];
    this.landedCosmicPickups = [];
    this.activeNeighbor = null;
    this.neighborModalOpen = false;
    this.neighborSpawnTimer = 6;
    this.upgrades = DEFAULT_FORGE_UPGRADES();
    this.defeatedBossDepths = [];
    this.cheatCodesUsed = [];
    this.spaceUnlocked = false;
    this.lastDeathWasSpace = false;
    this.tutorialSeen = false;
    this.raceModalOpen = false;
    this.ownedRaces = ['human'];
    this.equippedRaces = ['human'];
    this.dungeonReturnState = null;
    this.dungeonWave = 0;
    this.dungeonCleared = false;
    this.clearedSecretDoorDepths.clear();
    this.oxygen = 0;
    this.maxOxygen = 0;
    this.spaceChunkIds.clear();
    this.spaceMinedAsteroidIds.clear();
    this.spaceKilledEnemyIds.clear();
    this.spaceClearedShipKeys.clear();
    this.spaceCollectedRelicKeys.clear();
    this.spaceShips = [];
    this.spaceRelics = [];
    this.amethystOrbs = [];
    this.amethystShrapnels = [];
    this.pendingAmethystOrbSpawns = [];
    this.fortuneTimer = 0;
    this.fortuneCooldown = 0;
    this.spaceAsteroidMeta.clear();
    this.spaceEnemyIdMap.clear();
    this.weapon = { ...STARTER_WEAPON };
    this.pickaxe = { ...STARTER_PICKAXE };
    this.armor = { ...STARTER_ARMOR };
    this.maxHp = this.armor.maxHp;
    this.hp = this.maxHp;
    this.entryDepth = 1;
    this.stats = {
      maxDepthReached: 1,
      oresMined: 0,
      monstersDefeated: 0,
      itemsForged: 0,
      alloysSmelted: 0,
      essencesCollected: 0,
      gemsFound: 0,
    };
    this.lastDeathLostOres = 0;
    if (persist) {
      this.saveToStorage();
    }
  }

  private enterSurface(healFull: boolean): void {
    this.zone = 'surface';
    this.mapCacheDirty = true;
    this.caveGrid = null;
    this.ores = [];
    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.discoveredSparkleOreIds.clear();
    this.boomerangDaggers = [];
    this.blinkSlashFx = [];
    this.amethystOrbs = [];
    this.amethystShrapnels = [];
    this.spaceAsteroidMeta.clear();
    this.spaceEnemyIdMap.clear();
    this.spaceShips = [];
    this.spaceRelics = [];
    this.activeShipKey = null;
    this.spaceshipWave = 0;
    this.spaceshipCleared = false;
    this.dungeonReturnState = null;
    this.dungeonWave = 0;
    this.dungeonCleared = false;
    this.clearedSecretDoorDepths.clear();
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.spinTimer = 0;
    this.px = 12 * TILE_SIZE + 16;
    this.py = 12 * TILE_SIZE + 16;
    this.pvx = 0;
    this.pvy = 0;
    this.maxHp = this.armor.maxHp || 85;
    this.maxOxygen = this.armor.isSpaceArmor ? (this.armor.maxOxygen ?? 0) : 0;
    this.oxygen = this.maxOxygen;
    if (healFull) {
      this.hp = this.maxHp;
    }
    this.camX = this.px;
    this.camY = this.py;
    this.clampCameraToWorld();
    this.hudDirty = true;
  }

  private isCombatZone(): boolean {
    return (
      this.zone === 'cave' ||
      this.zone === 'space' ||
      this.zone === 'spaceship' ||
      this.zone === 'dungeon'
    );
  }

  private initSpaceStars(): void {
    if (this.spaceStarSeeds.length > 0) return;
    const cols = ['#ffffff', '#e0f2fe', '#c084fc', '#fde68a', '#7dd3fc'];
    for (let i = 0; i < 160; i++) {
      this.spaceStarSeeds.push({
        x: Math.random(),
        y: Math.random(),
        s: i % 9 === 0 ? 3 : i % 3 === 0 ? 2 : 1,
        c: cols[i % cols.length],
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  private enterSpace(spawnAt?: { x: number; y: number }): void {
    // Every fresh trip into Space from the surface regenerates a brand-new world!
    if (!spawnAt) {
      this.spaceWorldSeed = Math.floor(Math.random() * 2_000_000_000) + 1;
      this.spaceMinedAsteroidIds.clear();
      this.spaceKilledEnemyIds.clear();
      this.spaceClearedShipKeys.clear();
      this.spaceCollectedRelicKeys.clear();
    }
    this.initSpaceStars();
    this.zone = 'space';
    this.caveGrid = null;
    this.ores = [];
    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.discoveredSparkleOreIds.clear();
    this.boomerangDaggers = [];
    this.blinkSlashFx = [];
    this.amethystShrapnels = [];
    this.pendingAmethystOrbSpawns = [];
    this.spaceChunkIds.clear();
    this.spaceShips = [];
    this.spaceRelics = [];
    this.spaceAsteroidMeta.clear();
    this.spaceEnemyIdMap.clear();
    this.activeShipKey = null;
    this.spaceshipWave = 0;
    this.spaceshipCleared = false;
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.spinTimer = 0;

    this.px = spawnAt ? spawnAt.x : 0;
    this.py = spawnAt ? spawnAt.y : 0;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;

    this.maxHp = this.armor.maxHp || 85;
    this.hp = Math.max(this.hp, Math.round(this.maxHp * 0.5));
    if (!spawnAt) {
      this.maxOxygen = this.armor.isSpaceArmor ? (this.armor.maxOxygen ?? 0) : 0;
      this.oxygen = this.maxOxygen;
      this.hp = this.maxHp;
    }

    this.syncSpaceChunks(true);
    sound.playCosmicChime();
    if (this.maxOxygen <= 0) {
      this.showToast('NO SPACE ARMOR! Vacuum suffocation in 3 seconds...');
    } else {
      const pwr = computeEquippedPowerLevel(this.weapon, this.pickaxe, this.armor);
      this.showToast(`New Deep Space Sector · Power ${pwr} · O₂ ${Math.round(this.oxygen)}s`);
    }
    this.hudDirty = true;
    this.pushHud(true);
  }

  private syncSpaceChunks(force = false): void {
    if (this.zone !== 'space') return;
    const centerCx = Math.floor(this.px / SPACE_CHUNK_SIZE);
    const centerCy = Math.floor(this.py / SPACE_CHUNK_SIZE);
    const activeKeys = new Set<string>();
    const powerLevel = computeEquippedPowerLevel(this.weapon, this.pickaxe, this.armor);

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = centerCx + dx;
        const cy = centerCy + dy;
        const key = getSpaceChunkKey(cx, cy);
        activeKeys.add(key);
        if (!force && this.spaceChunkIds.has(key)) continue;
        if (this.spaceChunkIds.has(key)) continue;
        this.spaceChunkIds.add(key);

        const bp = generateSpaceChunk(cx, cy, this.spaceWorldSeed);

        // Asteroids
        for (const ast of bp.asteroids) {
          if (this.spaceMinedAsteroidIds.has(ast.id)) continue;
          const id = this.nextEntityId++;
          const gemDrop = Math.random() < ast.gemChance ? rollSpaceGemType(Math.random) : null;
          this.ores.push({
            id,
            tx: Math.floor(ast.x / TILE_SIZE),
            ty: Math.floor(ast.y / TILE_SIZE),
            x: ast.x,
            y: ast.y,
            hp: ast.maxHp,
            maxHp: ast.maxHp,
            tierRequired: 1,
            drops: [{ oreId: ast.oreId, amount: ast.exclusive ? 1 : 1 + (Math.random() < 0.4 ? 1 : 0) }],
            gemDrop,
            gemDropLevel: gemDrop ? rollSpaceGemLevel(Math.random) : undefined,
            isAsteroid: true,
            isSpaceVariant: ast.variant || ast.exclusive,
            sparkling: ast.exclusive,
            hitFlashTimer: 0,
            shakeTimer: 0,
          });
          this.spaceAsteroidMeta.set(id, {
            seed: ast.seed,
            radius: ast.radius,
            oreId: ast.oreId,
            variant: ast.variant,
            exclusive: ast.exclusive,
            spaceId: ast.id,
          });
        }

        // Aliens & occasional Space Boss (scaled by equipped gear power level + distance)
        const diff = getSpaceDifficultyMult(powerLevel, Math.hypot(cx, cy));
        for (const sp of bp.enemies) {
          if (this.spaceKilledEnemyIds.has(sp.id)) continue;
          const cfg = ENEMY_CONFIGS[sp.kind];
          const eid = this.nextEntityId++;
          const hp = Math.round(cfg.maxHp * diff.hpMult * (sp.isBoss ? 1.25 : 1));
          this.enemies.push({
            id: eid,
            kind: sp.kind,
            policy: cfg.policy,
            name: cfg.name,
            isBoss: sp.isBoss,
            bossTitle: sp.isBoss ? 'Cosmic Sovereign' : undefined,
            damageReduction: sp.isBoss ? 0.28 : 0.08,
            x: sp.x,
            y: sp.y,
            vx: 0,
            vy: 0,
            radius: sp.isBoss ? 24 : 13,
            hp,
            maxHp: hp,
            damage: Math.max(2, Math.round(cfg.damage * diff.dmgMult)),
            speed: cfg.speed,
            state: 'move',
            stateTimer: 0.4 + Math.random() * 0.8,
            hasToken: false,
            hitFlashTimer: 0,
            koTimer: 0,
            dirX: 0,
            dirY: 1,
            orbitAngle: Math.random() * Math.PI * 2,
            facing: 1,
          });
          this.spaceEnemyIdMap.set(eid, sp.id);
        }

        // Alien Spaceship mini-dungeon dock
        if (bp.spaceship && !this.spaceShips.some((s) => s.key === bp.spaceship!.key)) {
          this.spaceShips.push(bp.spaceship);
        }
      }
    }

    // Despawn entities far outside 3x3 neighborhood so infinite exploration stays fast
    const maxDist = SPACE_CHUNK_SIZE * 2.35;
    this.ores = this.ores.filter((o) => {
      if (Math.hypot(o.x - this.px, o.y - this.py) <= maxDist) return true;
      this.spaceAsteroidMeta.delete(o.id);
      return false;
    });
    this.enemies = this.enemies.filter((e) => {
      if (Math.hypot(e.x - this.px, e.y - this.py) <= maxDist) return true;
      this.spaceEnemyIdMap.delete(e.id);
      return false;
    });
    this.spaceShips = this.spaceShips.filter(
      (s) => Math.hypot(s.x - this.px, s.y - this.py) <= maxDist * 1.15,
    );
    this.spaceRelics = [];
    for (const k of Array.from(this.spaceChunkIds)) {
      if (!activeKeys.has(k)) this.spaceChunkIds.delete(k);
    }
  }

  private enterSpaceship(ship: SpaceShipSpec): void {
    this.spaceReturnPos = { x: ship.x, y: ship.y + ship.height * 0.65 };
    this.activeShipKey = ship.key;
    this.spaceshipCleared = this.spaceClearedShipKeys.has(ship.key);
    this.spaceshipWave = this.spaceshipCleared ? SPACESHIP_TOTAL_WAVES : 1;

    this.zone = 'spaceship';
    this.ores = [];
    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.amethystShrapnels = [];
    this.spaceAsteroidMeta.clear();
    this.spaceEnemyIdMap.clear();
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.spinTimer = 0;

    // Sci-fi room tile grid (solid outer rim)
    const w = SPACESHIP_ROOM_COLS;
    const h = SPACESHIP_ROOM_ROWS;
    const tiles = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        tiles[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0;
      }
    }
    this.caveGrid = {
      depth: 1,
      width: w,
      height: h,
      tiles,
      spawnX: Math.floor(w / 2),
      spawnY: h - 3,
      ladderDownX: Math.floor(w / 2),
      ladderDownY: 2,
    };

    this.px = (w / 2) * TILE_SIZE;
    this.py = (h - 3) * TILE_SIZE;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;

    if (!this.spaceshipCleared) {
      this.spawnSpaceshipWave(1);
      this.showToast('Boarded Alien Spaceship! Wave 1/3');
    } else {
      this.showToast('Cleared Alien Spaceship');
    }
    sound.playCosmicChime();
    this.hudDirty = true;
    this.pushHud(true);
  }

  private spawnSpaceshipWave(wave: number): void {
    const w = SPACESHIP_ROOM_COLS * TILE_SIZE;
    const h = SPACESHIP_ROOM_ROWS * TILE_SIZE;
    const count = wave === SPACESHIP_TOTAL_WAVES ? 4 : 4 + wave;
    const powerLevel = computeEquippedPowerLevel(this.weapon, this.pickaxe, this.armor);
    const diff = getSpaceDifficultyMult(powerLevel, wave * 0.8);
    for (let i = 0; i < count; i++) {
      const bossKind =
        SPACE_BOSS_POOL[Math.floor(Math.random() * SPACE_BOSS_POOL.length)];
      const kind =
        wave === SPACESHIP_TOTAL_WAVES && i === 0
          ? bossKind
          : SPACE_ENEMY_POOL[(i + wave) % SPACE_ENEMY_POOL.length];
      const isBoss = (SPACE_BOSS_POOL as readonly string[]).includes(kind);
      const cfg = ENEMY_CONFIGS[kind];
      const ex = TILE_SIZE * 3 + ((i + 0.5) / count) * (w - TILE_SIZE * 6);
      const ey = TILE_SIZE * (3 + (i % 2) * 2.2);
      const hp = Math.round(cfg.maxHp * diff.hpMult * (isBoss ? 1.15 : 1 + wave * 0.14));
      this.enemies.push({
        id: this.nextEntityId++,
        kind,
        policy: cfg.policy,
        name: cfg.name,
        isBoss,
        bossTitle: isBoss ? 'Ship Commander' : undefined,
        damageReduction: isBoss ? 0.28 : 0.1,
        x: Math.min(w - TILE_SIZE * 3, Math.max(TILE_SIZE * 3, ex)),
        y: Math.min(h - TILE_SIZE * 5, Math.max(TILE_SIZE * 3, ey)),
        vx: 0,
        vy: 0,
        radius: isBoss ? 24 : 13,
        hp,
        maxHp: hp,
        damage: Math.max(2, Math.round(cfg.damage * diff.dmgMult * (1 + wave * 0.06))),
        speed: cfg.speed,
        state: 'move',
        stateTimer: 0.4,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        dirX: 0,
        dirY: 1,
        orbitAngle: Math.random() * Math.PI * 2,
        facing: 1,
      });
    }
  }

  private exitSpaceship(): void {
    const ret = this.spaceReturnPos;
    this.enterSpace(ret);
    this.showToast('Exited back to Deep Space');
  }

  private enterSecretDungeon(): void {
    if (!this.caveGrid) return;
    this.dungeonReturnState = {
      grid: this.caveGrid,
      ores: [...this.ores],
      enemies: [...this.enemies],
      depth: this.depth,
      x: this.px,
      y: this.py,
    };
    this.dungeonCleared = this.clearedSecretDoorDepths.has(this.depth);
    this.dungeonWave = this.dungeonCleared ? 3 : 1;
    this.zone = 'dungeon';
    this.ores = [];
    this.enemies = [];
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.boomerangDaggers = [];
    this.blinkSlashFx = [];
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.spinTimer = 0;

    const w = 22;
    const h = 15;
    const tiles = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        tiles[y * w + x] = x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : 0;
      }
    }
    this.caveGrid = {
      depth: this.depth,
      width: w,
      height: h,
      tiles,
      spawnX: Math.floor(w / 2),
      spawnY: h - 3,
      ladderDownX: Math.floor(w / 2),
      ladderDownY: 2,
    };
    this.px = (w / 2) * TILE_SIZE;
    this.py = (h - 2.8) * TILE_SIZE;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.clampCameraToWorld();

    if (!this.dungeonCleared) {
      this.spawnDungeonWave(1);
      this.showToast('Secret Sanctum! Survive 3 Waves for Treasure!');
    } else {
      this.showToast('Secret Sanctum (Cleared)');
    }
    sound.playCosmicChime();
    this.hudDirty = true;
    this.pushHud(true);
  }

  private spawnDungeonWave(wave: number): void {
    const biome = getBiomeForDepth(this.depth);
    const { hpScale, dmgScale, damageReduction } = getEnemyDepthScaling(this.depth + 1);
    const w = 22 * TILE_SIZE;
    const h = 15 * TILE_SIZE;
    const count = wave === 3 ? 4 : 4 + wave;
    for (let i = 0; i < count; i++) {
      const bossKind = getBossKindForDepth(Math.min(MAX_CAVE_DEPTH, Math.ceil(this.depth / 5) * 5));
      const isBoss = wave === 3 && i === 0 && Boolean(bossKind);
      const kind: EnemyKind = isBoss
        ? (bossKind as EnemyKind)
        : biome.enemies[(i + wave) % biome.enemies.length];
      const cfg = ENEMY_CONFIGS[kind];
      const ex = TILE_SIZE * 3 + ((i + 0.5) / count) * (w - TILE_SIZE * 6);
      const ey = TILE_SIZE * (3 + (i % 2) * 2.2);
      const hp = Math.round(cfg.maxHp * (isBoss ? 0.58 : hpScale * (0.95 + wave * 0.14)));
      const dmg = Math.max(2, Math.round(cfg.damage * (isBoss ? 0.85 : dmgScale * (0.95 + wave * 0.08))));
      this.enemies.push({
        id: this.nextEntityId++,
        kind,
        policy: cfg.policy,
        name: cfg.name,
        isBoss,
        bossTitle: isBoss ? 'Sanctum Guardian' : undefined,
        damageReduction: isBoss ? Math.min(0.45, damageReduction + 0.12) : damageReduction,
        x: Math.min(w - TILE_SIZE * 2.5, Math.max(TILE_SIZE * 2.5, ex)),
        y: Math.min(h - TILE_SIZE * 4.5, Math.max(TILE_SIZE * 2.5, ey)),
        vx: 0,
        vy: 0,
        radius: isBoss ? 22 : cfg.radius,
        hp,
        maxHp: hp,
        damage: dmg,
        speed: cfg.speed,
        state: 'move',
        stateTimer: 0.35 + i * 0.08,
        hasToken: false,
        hitFlashTimer: 0,
        koTimer: 0,
        dirX: 0,
        dirY: 1,
        orbitAngle: Math.random() * Math.PI * 2,
        facing: 1,
      });
    }
  }

  private exitSecretDungeon(): void {
    const ret = this.dungeonReturnState;
    if (!ret) {
      this.returnHomeSafely();
      return;
    }
    this.dungeonReturnState = null;
    this.zone = 'cave';
    this.caveGrid = ret.grid;
    this.ores = ret.ores;
    this.enemies = ret.enemies;
    this.depth = ret.depth;
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.px = ret.x;
    this.py = ret.y;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.mapCacheDirty = true;
    this.clampCameraToWorld();
    sound.playTransition();
    this.showToast(`Returned to Depth ${this.depth}`);
    this.hudDirty = true;
    this.pushHud(true);
  }

  private triggerSpaceDeath(): void {
    this.spaceUnlocked = true;
    this.lastDeathWasSpace = true;
    const { keptSatchel, lostCount } = applyCaveDefeat(this.satchel);
    const { nextStash } = bankSatchelToStash(this.stash, keptSatchel);
    const treasure = applyCaveTreasureDefeat(this.satchelEssences, this.satchelGems);
    this.stash = nextStash;
    this.satchel = EMPTY_INVENTORY();
    this.essences += treasure.keptEssences;
    this.gems = [...this.gems, ...treasure.keptGems];
    this.satchelEssences = 0;
    this.satchelGems = [];
    this.lastDeathLostOres = lostCount;
    this.hp = 0;
    this.oxygen = 0;
    this.phase = 'gameover';
    this.keysHeld.clear();
    this.mouseDown = false;
    sound.playPlayerHurt();
    this.saveToStorage();
    this.syncBodyState();
    this.pushHud(true);
  }

  private enterCave(targetDepth: number): void {
    const clampedDepth = Math.max(1, Math.min(MAX_CAVE_DEPTH, targetDepth));
    this.zone = 'cave';
    this.mapCacheDirty = true;
    this.forgeOpen = false;
    this.furnaceOpen = false;
    this.gemModalOpen = false;
    this.backpackOpen = false;
    this.neighborModalOpen = false;
    this.depth = clampedDepth;
    if (clampedDepth > this.stats.maxDepthReached) {
      this.stats.maxDepthReached = clampedDepth;
      this.entryDepth = Math.min(clampedDepth, MAX_CAVE_DEPTH);
    }

    this.runSeed = (Date.now() & 0xffffff) + clampedDepth * 313;
    const generated = generateCaveFloor(clampedDepth, this.runSeed);
    this.caveGrid = generated.grid;
    this.ores = generated.ores;
    this.enemies = generated.enemies;
    this.pickups = [];
    this.projectiles = [];
    this.lightningArcs = [];
    this.hazards = [];
    this.discoveredSparkleOreIds.clear();
    this.boomerangDaggers = [];
    this.blinkSlashFx = [];
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.spinTimer = 0;

    this.px = generated.grid.spawnX * TILE_SIZE + TILE_SIZE / 2;
    this.py = generated.grid.spawnY * TILE_SIZE + TILE_SIZE / 2;
    this.pvx = 0;
    this.pvy = 0;
    this.camX = this.px;
    this.camY = this.py;
    this.clampCameraToWorld();

    sound.playTransition();
    const biome = getBiomeForDepth(clampedDepth);
    const levelInRegion = getLevelInRegion(clampedDepth);
    const boss = this.enemies.find((e) => e.isBoss);
    if (boss) {
      this.addTrauma(0.32);
      this.showToast(`BOSS FLOOR (Depth ${clampedDepth}): ${boss.name}!`);
    } else {
      this.showToast(`Depth ${clampedDepth} (Lv ${levelInRegion}/${LEVELS_PER_REGION}) · ${biome.name}`);
    }
    this.saveToStorage();
    this.hudDirty = true;
    this.pushHud(true);
  }

  private returnHomeSafely(): void {
    const { nextStash, bankedTotal, summary } = bankSatchelToStash(this.stash, this.satchel);
    this.stash = nextStash;
    this.satchel = EMPTY_INVENTORY();

    const bankedEssences = this.satchelEssences;
    const bankedGemsCount = this.satchelGems.length;
    if (bankedEssences > 0) {
      this.essences += bankedEssences;
      this.satchelEssences = 0;
    }
    if (bankedGemsCount > 0) {
      this.gems = [...this.gems, ...this.satchelGems];
      this.satchelGems = [];
    }

    sound.playHeal();
    this.enterSurface(true);

    let toast = bankedTotal > 0 ? summary : 'Returned to Garden Smithy';
    if (bankedTotal === 0 && (bankedEssences > 0 || bankedGemsCount > 0)) {
      const bits: string[] = [];
      if (bankedEssences > 0) bits.push(`+${bankedEssences} Essence`);
      if (bankedGemsCount > 0) bits.push(`+${bankedGemsCount} Gem${bankedGemsCount === 1 ? '' : 's'}`);
      toast = `Banked ${bits.join(', ')}`;
    }

    // Chance (or 100% with GRAVITY) that lost-in-orbit gear falls back from space into the courtyard!
    const meteor = rollOrbitMeteorDrop(
      this.orbitGear,
      Math.random,
      undefined,
      Boolean(this.settings.guaranteedOrbitReturn),
    );
    if (meteor.droppedItem) {
      this.orbitGear = meteor.nextOrbitGear;
      const courtyardSpots = [
        { x: 11 * TILE_SIZE + 16, y: 14 * TILE_SIZE + 10 },
        { x: 13 * TILE_SIZE + 18, y: 13 * TILE_SIZE + 16 },
        { x: 9 * TILE_SIZE + 16, y: 14 * TILE_SIZE + 14 },
        { x: 14 * TILE_SIZE + 12, y: 11 * TILE_SIZE + 14 },
      ];
      const spot =
        courtyardSpots.find(
          (s) => !this.landedCosmicPickups.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 20),
        ) ?? courtyardSpots[this.landedCosmicPickups.length % courtyardSpots.length];
      this.landedCosmicPickups = [
        ...this.landedCosmicPickups,
        {
          id: this.nextEntityId++,
          x: spot.x,
          y: spot.y,
          item: makeCosmicGear(meteor.droppedItem),
        },
      ];
      sound.playCosmicChime();
      this.addTrauma(0.55);
      this.spawnBurst(spot.x, spot.y, 28, '#c084fc', '#38bdf8');
      this.spawnBurst(spot.x, spot.y, 14, '#fef08a', '#ffffff');
      toast = `METEOR! ${meteor.droppedItem.name} stabbed into the courtyard!`;
    }

    if (!this.activeNeighbor && Math.random() < NEIGHBOR_SPAWN_CHANCE_ON_RETURN) {
      this.activeNeighbor = generateNeighborRequest(
        this.stats.maxDepthReached,
        Math.random,
        `nbr_${this.nextEntityId++}`,
      );
      if (!meteor.droppedItem) {
        toast = `${this.activeNeighbor.neighborName} is peeking over your fence!`;
      }
    }

    this.showToast(toast);
    this.saveToStorage();
    this.pushHud(true);
  }

  private getNearestCosmicDrop(): LandedCosmicPickup | null {
    let best: LandedCosmicPickup | null = null;
    let bestDist = 52;
    for (const drop of this.landedCosmicPickups) {
      const d = Math.hypot(this.px - drop.x, this.py - drop.y);
      if (d < bestDist) {
        bestDist = d;
        best = drop;
      }
    }
    return best;
  }

  private getCurrentPrompt(): InteractionPrompt | null {
    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen
    ) {
      return null;
    }

    if (this.zone === 'surface') {
      const nearbyCosmic = this.getNearestCosmicDrop();
      if (nearbyCosmic) {
        return {
          id: 'cosmic_drop',
          label: `Pick up ${nearbyCosmic.item.name}`,
          keyHint: 'E',
        };
      }

      if (this.activeNeighbor) {
        const spot = this.getNeighborSpot();
        if (Math.hypot(this.px - spot.x, this.py - (spot.y + 22)) < 68) {
          return {
            id: 'neighbor',
            label: `Talk to ${this.activeNeighbor.neighborName} (Fence)`,
            keyHint: 'E',
          };
        }
      }

      const distAnvil = Math.hypot(
        this.px - (ANVIL_TILE.x * TILE_SIZE + 16),
        this.py - (ANVIL_TILE.y * TILE_SIZE + 16),
      );
      const distFurnace = Math.hypot(
        this.px - (FURNACE_TILE.x * TILE_SIZE + 16),
        this.py - (FURNACE_TILE.y * TILE_SIZE + 16),
      );
      if (distFurnace < 54 && (distFurnace <= distAnvil || distAnvil >= 54)) {
        return {
          id: 'furnace',
          label: isFurnaceUnlocked(this.stats.maxDepthReached)
            ? 'Smelt Alloys at Furnace'
            : `Furnace Locked (Reach Depth ${FURNACE_UNLOCK_DEPTH})`,
          keyHint: 'E',
        };
      }
      if (distAnvil < 54) {
        return { id: 'forge', label: 'Forge Gear at Anvil', keyHint: 'E' };
      }

      const distRace = Math.hypot(
        this.px - (RACE_ALTAR_TILE.x * TILE_SIZE + 16),
        this.py - (RACE_ALTAR_TILE.y * TILE_SIZE + 16),
      );
      if (distRace < 48) {
        return { id: 'race_altar', label: 'Change / Roll Race (50 Essences)', keyHint: 'E' };
      }

      const distHearth = Math.hypot(
        this.px - (HEARTH_TILE.x * TILE_SIZE + 16),
        this.py - (HEARTH_TILE.y * TILE_SIZE + 16),
      );
      if (distHearth < 48) {
        return { id: 'hearth', label: 'Rest & Heal at Hearth', keyHint: 'E' };
      }

      const distSign = Math.hypot(
        this.px - (SIGNPOST_TILE.x * TILE_SIZE + 16),
        this.py - (SIGNPOST_TILE.y * TILE_SIZE + 16),
      );
      if (distSign < 48 && this.stats.maxDepthReached > 1) {
        return {
          id: 'hearth', // handled via signpost check in interact()
          label: `Cave Start: Depth ${this.entryDepth} (Cycle)`,
          keyHint: 'E',
        };
      }

      const distCave = Math.hypot(
        this.px - (CAVE_MOUTH_TILE.x * TILE_SIZE + 16),
        this.py - (CAVE_MOUTH_TILE.y * TILE_SIZE + 16),
      );
      if (distCave < 60) {
        return {
          id: 'enter_cave',
          label: `Enter Secret Cave (Depth ${this.entryDepth})`,
          keyHint: 'E',
        };
      }

      if (hasAnyCosmicGearEquipped(this.weapon, this.pickaxe, this.armor)) {
        const distPortal = Math.hypot(
          this.px - CHIMNEY_WORLD_POS.x,
          this.py - CHIMNEY_WORLD_POS.y,
        );
        if (distPortal < CHIMNEY_PORTAL_RADIUS + 18) {
          return {
            id: 'space_portal',
            label: 'Enter Space Portal (Chimney)',
            keyHint: 'E',
          };
        }
      }
      return null;
    }

    if (this.zone === 'space') {
      const nearRelic = this.spaceRelics.find(
        (r) => Math.hypot(this.px - r.x, this.py - r.y) < 48,
      );
      if (nearRelic) {
        return {
          id: 'cosmic_drop',
          label: `Claim ${nearRelic.item.name} (+50%)`,
          keyHint: 'E',
        };
      }
      const nearShip = this.spaceShips.find(
        (s) => Math.hypot(this.px - s.x, this.py - s.y) < 68,
      );
      if (nearShip) {
        const done = this.spaceClearedShipKeys.has(nearShip.key);
        return {
          id: 'enter_spaceship',
          label: done ? 'Alien Spaceship (Cleared)' : 'Enter Alien Spaceship',
          keyHint: 'E',
        };
      }
      if (Math.hypot(this.px, this.py) < 64) {
        return {
          id: 'return_earth',
          label: 'Return Home (Bank Space Loot)',
          keyHint: 'E',
        };
      }
      return null;
    }

    if (this.zone === 'spaceship' && this.caveGrid) {
      const exitX = (SPACESHIP_ROOM_COLS / 2) * TILE_SIZE;
      const exitY = (SPACESHIP_ROOM_ROWS - 2.2) * TILE_SIZE;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 58) {
        return {
          id: 'exit_spaceship',
          label: 'Airlock Back to Space',
          keyHint: 'E',
        };
      }
      return null;
    }

    if (this.zone === 'dungeon' && this.caveGrid) {
      const exitX = (22 / 2) * TILE_SIZE;
      const exitY = (15 - 2.2) * TILE_SIZE;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 58) {
        return {
          id: 'exit_secret_dungeon',
          label: this.dungeonCleared ? 'Exit Sanctum to Cave' : 'Flee Sanctum to Cave',
          keyHint: 'E',
        };
      }
      return null;
    }

    if (this.zone === 'cave' && this.caveGrid) {
      if (
        this.caveGrid.secretDoorX !== undefined &&
        this.caveGrid.secretDoorY !== undefined
      ) {
        const dx = this.caveGrid.secretDoorX * TILE_SIZE + 16;
        const dy = this.caveGrid.secretDoorY * TILE_SIZE + 16;
        if (Math.hypot(this.px - dx, this.py - dy) < 50) {
          const cleared = this.clearedSecretDoorDepths.has(this.depth);
          return {
            id: 'enter_secret_dungeon',
            label: cleared ? 'Secret Sanctum (Cleared)' : 'Enter Secret Dungeon',
            keyHint: 'E',
          };
        }
      }
      const exitX = this.caveGrid.spawnX * TILE_SIZE + 16;
      const exitY = (this.caveGrid.spawnY - 1) * TILE_SIZE + 16;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 48) {
        return { id: 'exit_cave', label: 'Climb Ladder Home (Bank Ores)', keyHint: 'E' };
      }

      const downX = this.caveGrid.ladderDownX * TILE_SIZE + 16;
      const downY = this.caveGrid.ladderDownY * TILE_SIZE + 16;
      if (this.depth < MAX_CAVE_DEPTH && Math.hypot(this.px - downX, this.py - downY) < 48) {
        const living = countLivingEnemies(this.enemies);
        if (living > 0) {
          return {
            id: 'descend',
            label: `Stairs Sealed (${living} Monster${living === 1 ? '' : 's'} Left)`,
            keyHint: '!',
          };
        }
        return {
          id: 'descend',
          label: `Descend to Depth ${this.depth + 1}`,
          keyHint: 'E',
        };
      }
    }

    return null;
  }

  public interact(): void {
    if (this.phase !== 'playing') return;

    if (this.zone === 'surface') {
      const nearbyCosmic = this.getNearestCosmicDrop();
      if (nearbyCosmic) {
        const recovered = makeCosmicGear(nearbyCosmic.item);
        this.landedCosmicPickups = this.landedCosmicPickups.filter(
          (d) => d.id !== nearbyCosmic.id,
        );
        this.backpackGear = [...this.backpackGear, this.normalizeGearItem(recovered)];
        sound.playCosmicChime();
        this.spawnBurst(nearbyCosmic.x, nearbyCosmic.y, 24, '#c084fc', '#fef08a');
        this.showToast(`Recovered ${recovered.name} (Cosmic · 100 pts) -> Backpack [B]!`);
        this.saveToStorage();
        this.hudDirty = true;
        this.pushHud(true);
        return;
      }

      if (this.activeNeighbor) {
        const spot = this.getNeighborSpot();
        if (Math.hypot(this.px - spot.x, this.py - (spot.y + 22)) < 68) {
          this.setNeighborModalOpen(true);
          return;
        }
      }

      const distAnvil = Math.hypot(
        this.px - (ANVIL_TILE.x * TILE_SIZE + 16),
        this.py - (ANVIL_TILE.y * TILE_SIZE + 16),
      );
      const distFurnace = Math.hypot(
        this.px - (FURNACE_TILE.x * TILE_SIZE + 16),
        this.py - (FURNACE_TILE.y * TILE_SIZE + 16),
      );
      if (distFurnace < 54 && (distFurnace <= distAnvil || distAnvil >= 54)) {
        this.setFurnaceOpen(true);
        return;
      }
      if (distAnvil < 54) {
        this.setForgeOpen(true);
        return;
      }

      const distRace = Math.hypot(
        this.px - (RACE_ALTAR_TILE.x * TILE_SIZE + 16),
        this.py - (RACE_ALTAR_TILE.y * TILE_SIZE + 16),
      );
      if (distRace < 48) {
        this.setRaceModalOpen(true);
        return;
      }

      const distHearth = Math.hypot(
        this.px - (HEARTH_TILE.x * TILE_SIZE + 16),
        this.py - (HEARTH_TILE.y * TILE_SIZE + 16),
      );
      if (distHearth < 48) {
        this.hp = this.maxHp;
        sound.playHeal();
        this.spawnBurst(this.px, this.py, 10, '#4ade80', '#fde047');
        this.showToast('Restored full HP at the Hearth');
        this.hudDirty = true;
        return;
      }

      const distSign = Math.hypot(
        this.px - (SIGNPOST_TILE.x * TILE_SIZE + 16),
        this.py - (SIGNPOST_TILE.y * TILE_SIZE + 16),
      );
      if (distSign < 48 && this.stats.maxDepthReached > 1) {
        const cap = Math.min(MAX_CAVE_DEPTH, this.stats.maxDepthReached);
        const checkpoints: number[] = [];
        for (let d = 1; d <= cap; d += LEVELS_PER_REGION) {
          checkpoints.push(d);
        }
        if (!checkpoints.includes(cap)) {
          checkpoints.push(cap);
        }
        const curIdx = checkpoints.indexOf(this.entryDepth);
        this.entryDepth = checkpoints[(curIdx + 1) % checkpoints.length];
        sound.playPickup();
        this.showToast(`Cave rope set to Depth ${this.entryDepth}`);
        this.hudDirty = true;
        return;
      }

      const distCave = Math.hypot(
        this.px - (CAVE_MOUTH_TILE.x * TILE_SIZE + 16),
        this.py - (CAVE_MOUTH_TILE.y * TILE_SIZE + 16),
      );
      if (distCave < 60) {
        this.enterCave(this.entryDepth);
        return;
      }

      if (hasAnyCosmicGearEquipped(this.weapon, this.pickaxe, this.armor)) {
        const distPortal = Math.hypot(
          this.px - CHIMNEY_WORLD_POS.x,
          this.py - CHIMNEY_WORLD_POS.y,
        );
        if (distPortal < CHIMNEY_PORTAL_RADIUS + 18) {
          this.enterSpace();
          return;
        }
      }
    } else if (this.zone === 'space') {
      const nearRelic = this.spaceRelics.find(
        (r) => Math.hypot(this.px - r.x, this.py - r.y) < 48,
      );
      if (nearRelic) {
        const celestial = makeCelestialGear(nearRelic.item);
        this.spaceCollectedRelicKeys.add(nearRelic.key);
        this.spaceRelics = this.spaceRelics.filter((r) => r.key !== nearRelic.key);
        // Remove matching thrown-out gear from orbit if present
        const oi = this.orbitGear.findIndex((g) => g.id && g.id === nearRelic.item.id);
        if (oi >= 0) this.orbitGear = this.orbitGear.filter((_, idx) => idx !== oi);
        this.backpackGear = [...this.backpackGear, this.normalizeGearItem(celestial)];
        sound.playCosmicChime();
        this.spawnBurst(nearRelic.x, nearRelic.y, 30, '#67e8f9', '#fef08a');
        this.showToast(`Claimed ${celestial.name} (Celestial · +50%) -> Backpack [B]!`);
        this.saveToStorage();
        this.hudDirty = true;
        this.pushHud(true);
        return;
      }
      const nearShip = this.spaceShips.find(
        (s) => Math.hypot(this.px - s.x, this.py - s.y) < 68,
      );
      if (nearShip) {
        this.enterSpaceship(nearShip);
        return;
      }
      if (Math.hypot(this.px, this.py) < 64) {
        this.returnHomeSafely();
        return;
      }
    } else if (this.zone === 'spaceship') {
      const exitX = (SPACESHIP_ROOM_COLS / 2) * TILE_SIZE;
      const exitY = (SPACESHIP_ROOM_ROWS - 2.2) * TILE_SIZE;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 58) {
        this.exitSpaceship();
        return;
      }
    } else if (this.zone === 'dungeon') {
      const exitX = (22 / 2) * TILE_SIZE;
      const exitY = (15 - 2.2) * TILE_SIZE;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 58) {
        this.exitSecretDungeon();
        return;
      }
    } else if (this.zone === 'cave' && this.caveGrid) {
      if (
        this.caveGrid.secretDoorX !== undefined &&
        this.caveGrid.secretDoorY !== undefined
      ) {
        const dx = this.caveGrid.secretDoorX * TILE_SIZE + 16;
        const dy = this.caveGrid.secretDoorY * TILE_SIZE + 16;
        if (Math.hypot(this.px - dx, this.py - dy) < 50) {
          this.enterSecretDungeon();
          return;
        }
      }
      const exitX = this.caveGrid.spawnX * TILE_SIZE + 16;
      const exitY = (this.caveGrid.spawnY - 1) * TILE_SIZE + 16;
      if (Math.hypot(this.px - exitX, this.py - exitY) < 48) {
        this.returnHomeSafely();
        return;
      }

      const downX = this.caveGrid.ladderDownX * TILE_SIZE + 16;
      const downY = this.caveGrid.ladderDownY * TILE_SIZE + 16;
      if (this.depth < MAX_CAVE_DEPTH && Math.hypot(this.px - downX, this.py - downY) < 48) {
        if (!canDescendCaveFloor(this.depth, this.enemies)) {
          const living = countLivingEnemies(this.enemies);
          sound.playMineHit(false);
          this.showToast(
            `Clear all ${living} monster${living === 1 ? '' : 's'} on this floor first!`,
          );
          return;
        }
        this.enterCave(this.depth + 1);
      }
    }
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewW / 2) / this.zoom + this.camX,
      y: (sy - this.viewH / 2) / this.zoom + this.camY,
    };
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastText = null;
        this.hudDirty = true;
      }
    }

    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Ambient embers & garden fireflies even on title screen!
    if (this.zone === 'surface' && Math.random() < dt * 10) {
      this.spawnEmber(
        FURNACE_TILE.x * TILE_SIZE + 12 + Math.random() * 8,
        FURNACE_TILE.y * TILE_SIZE + 10,
      );
    }
    if (this.zone === 'surface' && Math.random() < dt * 4) {
      this.spawnFirefly(
        (13 + Math.random() * 14) * TILE_SIZE,
        (7 + Math.random() * 10) * TILE_SIZE,
      );
    }

    if (this.phase === 'title') {
      // Frame the smithy cottage, glowing furnace, garden path, and secret cave on the right of the screen
      const targetX = 14.5 * TILE_SIZE + Math.sin(this.elapsed * 0.25) * 2.5 * TILE_SIZE;
      const targetY = 11.2 * TILE_SIZE + Math.cos(this.elapsed * 0.18) * 0.6 * TILE_SIZE;
      this.camX += (targetX - this.camX) * Math.min(1, dt * 3);
      this.camY += (targetY - this.camY) * Math.min(1, dt * 3);
      return;
    }

    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.raceModalOpen ||
      this.neighborModalOpen ||
      this.settingsOpen
    ) {
      return;
    }

    // Hitstop freezes simulation physics briefly while rendering & shake continue
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.swingCooldown > 0) this.swingCooldown -= dt;
    if (this.swingTimer > 0) this.swingTimer -= dt;
    if (this.rollCooldown > 0) this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    if (this.abilityCooldown > 0) this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    if (this.fortuneTimer > 0) {
      this.fortuneTimer = Math.max(0, this.fortuneTimer - dt);
      if (this.fortuneTimer === 0) {
        this.showToast('Fortune faded.');
        this.hudDirty = true;
      }
    }
    if (this.fortuneCooldown > 0) this.fortuneCooldown = Math.max(0, this.fortuneCooldown - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.spinTimer > 0) this.spinTimer = Math.max(0, this.spinTimer - dt);
    if (this.attackBufferedTimer > 0) this.attackBufferedTimer -= dt;
    if ((this.mouseDown || this.touchAttackHeld) && this.swingCooldown <= 0 && this.rollTimer <= 0 && this.dashTimer <= 0) {
      this.attackBufferedTimer = 0.08;
    }
    if (this.zone === 'surface' && !this.activeNeighbor) {
      this.neighborSpawnTimer -= dt;
      if (this.neighborSpawnTimer <= 0) {
        this.neighborSpawnTimer = 7 + Math.random() * 5;
        if (Math.random() < 0.85) {
          this.activeNeighbor = generateNeighborRequest(
            this.stats.maxDepthReached,
            Math.random,
            `nbr_${this.nextEntityId++}`,
          );
          this.showToast(`${this.activeNeighbor.neighborName} is peeking over your garden fence!`);
          this.hudDirty = true;
        }
      }
    }

    // Player Movement (Keyboard + Analog Touch Joystick)
    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;

    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 1) {
      ix /= inputLen;
      iy /= inputLen;
    }
    if (inputLen > 0.12) {
      this.lastMoveDirX = ix / (inputLen > 1 ? 1 : inputLen);
      this.lastMoveDirY = iy / (inputLen > 1 ? 1 : inputLen);
      if (Math.abs(ix) > 0.08) this.pFacing = ix > 0 ? 1 : -1;
    }

    const prevX = this.px;
    const prevY = this.py;
    if (this.dashTimer > 0) {
      // Sword Dash Slash movement with i-frames
      const dashSpeed = 460;
      this.pvx = this.dashDirX * dashSpeed;
      this.pvy = this.dashDirY * dashSpeed;
      this.moveCircleWithCollisions(this.pvx * dt, this.pvy * dt);
      if (Math.random() < dt * 42) {
        this.spawnBurst(this.px, this.py, 1, this.weapon.isCosmic ? '#e879f9' : '#38bdf8', '#ffffff');
      }
      if (this.isCombatZone()) {
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.hp <= 0 || this.dashHitIds.has(enemy.id)) continue;
          if (Math.hypot(enemy.x - this.px, enemy.y - this.py) <= enemy.radius + this.pRadius + 14) {
            this.dashHitIds.add(enemy.id);
            const rawDashDmg = Math.max(1, Math.round((this.weapon.damage || 16) * 1.5));
            this.dealAbilityDamage(enemy, rawDashDmg, '#38bdf8', 'Dash');
          }
        }
      }
    } else if (this.rollTimer > 0) {
      // Dodge Roll movement with brief i-frames
      this.pvx = this.rollDirX * ROLL_SPEED;
      this.pvy = this.rollDirY * ROLL_SPEED;
      this.moveCircleWithCollisions(this.pvx * dt, this.pvy * dt);
      if (Math.random() < dt * 30) {
        this.spawnBurst(this.px, this.py + 8, 1, '#e2e8f0', '#94a3b8');
      }
    } else {
      const baseSpeed = this.spinTimer > 0 ? 156 : 148;
      const moveSpeed = baseSpeed * this.getRaceBonuses().moveSpeedMult;
      this.pvx += (ix * moveSpeed - this.pvx) * Math.min(1, dt * 16);
      this.pvy += (iy * moveSpeed - this.pvy) * Math.min(1, dt * 16);
      this.moveCircleWithCollisions(this.pvx * dt, this.pvy * dt);
    }
    this.walkDist += Math.hypot(this.px - prevX, this.py - prevY);
    // Passive HP regen from Legendary Phoenix-Kin race
    const regenPct = this.getRaceBonuses().regenPerSecPct;
    if (regenPct > 0 && this.hp > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regenPct * dt);
    }

    // Great Axe Whirlwind spinning AoE hits while moving freely
    if (this.spinTimer > 0 && this.isCombatZone()) {
      this.spinTickAccum += dt;
      if (this.spinTickAccum >= 0.34) {
        this.spinTickAccum -= 0.34;
        sound.playSwing(false);
        const spinRange = 76;
        const rawSpinDmg = Math.max(1, Math.round((this.weapon.damage || 22) * 0.95));
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.hp <= 0) continue;
          if (Math.hypot(enemy.x - this.px, enemy.y - this.py) <= spinRange + enemy.radius) {
            this.dealAbilityDamage(enemy, rawSpinDmg, '#fb923c', 'Spin');
          }
        }
      }
    }

    // Update thrown Boomerang Daggers (outward then returning to player)
    this.updateBoomerangDaggers(dt);

    // Fade Katana Blink Slash trail FX
    for (let i = this.blinkSlashFx.length - 1; i >= 0; i--) {
      this.blinkSlashFx[i].life -= dt;
      if (this.blinkSlashFx[i].life <= 0) this.blinkSlashFx.splice(i, 1);
    }

    // Buffered Attack / Mine
    if (
      this.attackBufferedTimer > 0 &&
      this.swingCooldown <= 0 &&
      this.rollTimer <= 0 &&
      this.dashTimer <= 0 &&
      this.spinTimer <= 0
    ) {
      this.attackBufferedTimer = 0;
      this.triggerAttack(ix, iy);
    }

    // Active swing hit detection
    if (this.swingTimer > 0 && this.swingTimer > this.swingDuration * 0.2) {
      this.processSwingHits();
    }

    // Walk directly into cave entrance archway on surface to descend smoothly
    if (this.zone === 'surface') {
      const caveMouthX = CAVE_MOUTH_TILE.x * TILE_SIZE + 16;
      const caveMouthY = CAVE_MOUTH_TILE.y * TILE_SIZE + 16;
      if (Math.hypot(this.px - caveMouthX, this.py - caveMouthY) < 20) {
        this.enterCave(this.entryDepth);
        return;
      }
      // Gentle garden regen
      if (this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + dt * 6);
      }
    }

    if (this.isCombatZone()) {
      this.updateOres(dt);
      this.updatePickups(dt);
      this.updateEnemies(dt);
      this.updateHazards(dt);
      this.updateProjectiles(dt);
      this.updateAmethystRing(dt);
      for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
        this.lightningArcs[i].life -= dt;
        if (this.lightningArcs[i].life <= 0) {
          this.lightningArcs.splice(i, 1);
        }
      }
    }

    if (this.zone === 'space') {
      this.syncSpaceChunks(false);
    }

    // Oxygen drain & 3-second first-visit Space death
    if (this.zone === 'space' || this.zone === 'spaceship') {
      const oxRes = stepOxygenDrain(this.oxygen, this.maxOxygen, this.hp, this.maxHp, dt, 1.0);
      this.oxygen = oxRes.oxygen;
      this.hp = oxRes.hp;
      if (oxRes.suffocating && Math.random() < dt * 8) {
        this.addTrauma(0.18);
        this.spawnBurst(this.px, this.py, 2, '#38bdf8', '#f87171');
      }
      if (oxRes.died) {
        this.triggerSpaceDeath();
        return;
      }
      this.hudDirty = true;
    }

    // Alien Spaceship mini-dungeon wave progression
    if (this.zone === 'spaceship' && !this.spaceshipCleared && countLivingEnemies(this.enemies) === 0) {
      if (this.spaceshipWave < SPACESHIP_TOTAL_WAVES) {
        this.spaceshipWave += 1;
        this.spawnSpaceshipWave(this.spaceshipWave);
        sound.playCosmicChime();
        this.showToast(`Alien Spaceship Wave ${this.spaceshipWave}/${SPACESHIP_TOTAL_WAVES}!`);
        this.hudDirty = true;
      } else {
        this.spaceshipCleared = true;
        if (this.activeShipKey) this.spaceClearedShipKeys.add(this.activeShipKey);
        sound.playCosmicChime();
        this.spawnBurst(this.px, this.py - 20, 32, '#67e8f9', '#fde047');
        // Spawn juicy clear chest loot burst!
        for (let i = 0; i < 4; i++) {
          const oreId = SPACE_EXCLUSIVE_ORES[i % SPACE_EXCLUSIVE_ORES.length];
          const ang = (i / 4) * Math.PI * 2;
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'ore',
            oreId,
            x: (SPACESHIP_ROOM_COLS / 2) * TILE_SIZE,
            y: (SPACESHIP_ROOM_ROWS / 2) * TILE_SIZE,
            vx: Math.cos(ang) * 70,
            vy: Math.sin(ang) * 70,
            z: 10,
            vz: 115,
            amount: 1,
            age: 0,
          });
        }
        for (let g = 0; g < 2; g++) {
          const gt = g === 0 ? 'amethyst' : 'onyx';
          const ang = g * Math.PI + 0.7;
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'gem',
            oreId: 'coal',
            gemType: gt,
            gemLevel: rollSpaceGemLevel(Math.random),
            x: (SPACESHIP_ROOM_COLS / 2) * TILE_SIZE,
            y: (SPACESHIP_ROOM_ROWS / 2) * TILE_SIZE,
            vx: Math.cos(ang) * 65,
            vy: Math.sin(ang) * 65,
            z: 12,
            vz: 130,
            amount: 1,
            age: 0,
          });
        }
        const celestialRoll = rollCelestialOrbitDrop(this.orbitGear, Math.random, 0.2);
        if (celestialRoll.droppedItem) {
          const cel = this.normalizeGearItem(celestialRoll.droppedItem);
          this.orbitGear = celestialRoll.nextOrbitGear;
          this.backpackGear = [cel, ...this.backpackGear];
          this.saveToStorage();
          this.showToast(`Spaceship Cleared! Recovered ${cel.name} (Celestial · +50%) -> Bag [B]!`);
        } else {
          this.showToast('Spaceship Cleared! Space-Exclusive Ores & Gems Dropped!');
        }
        this.hudDirty = true;
      }
    }

    // Secret Cave Dungeon multi-wave progression & treasure reward burst
    if (this.zone === 'dungeon' && !this.dungeonCleared && countLivingEnemies(this.enemies) === 0) {
      if (this.dungeonWave < 3) {
        this.dungeonWave += 1;
        this.spawnDungeonWave(this.dungeonWave);
        sound.playCosmicChime();
        this.showToast(`Secret Sanctum Wave ${this.dungeonWave}/3!`);
        this.hudDirty = true;
      } else {
        this.dungeonCleared = true;
        this.clearedSecretDoorDepths.add(this.depth);
        const cx = (22 / 2) * TILE_SIZE;
        const cy = (15 / 2) * TILE_SIZE;
        const biome = getBiomeForDepth(this.depth);
        sound.playCosmicChime();
        this.spawnBurst(cx, cy, 34, '#c084fc', '#fde047');
        // High-tier biome ore shower
        const rarePool = biome.ores.length > 0 ? biome.ores : (['iron', 'gold'] as OreId[]);
        const oreCount = 5 + Math.min(4, Math.floor(this.depth / 5));
        for (let i = 0; i < oreCount; i++) {
          const oreId = rarePool[Math.min(rarePool.length - 1, Math.max(0, rarePool.length - 1 - (i % Math.min(3, rarePool.length))))];
          const ang = (i / oreCount) * Math.PI * 2;
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'ore',
            oreId,
            x: cx,
            y: cy,
            vx: Math.cos(ang) * (58 + Math.random() * 28),
            vy: Math.sin(ang) * (58 + Math.random() * 28),
            z: 10,
            vz: 120,
            amount: 2,
            age: 0,
          });
        }
        // Monster essences + 1-2 cave gems
        for (let e = 0; e < 3; e++) {
          const ang = (e / 3) * Math.PI * 2 + 0.4;
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'essence',
            oreId: 'coal',
            x: cx,
            y: cy,
            vx: Math.cos(ang) * 52,
            vy: Math.sin(ang) * 52,
            z: 10,
            vz: 110,
            amount: 1,
            age: 0,
          });
        }
        const gemCount = Math.random() < 0.55 ? 2 : 1;
        for (let g = 0; g < gemCount; g++) {
          const gt = CAVE_GEM_ORDER[Math.floor(Math.random() * CAVE_GEM_ORDER.length)];
          const ang = g * Math.PI + 0.9;
          this.pickups.push({
            id: this.nextEntityId++,
            kind: 'gem',
            oreId: 'coal',
            gemType: gt,
            gemLevel: Math.random() < 0.25 ? 2 : 1,
            x: cx,
            y: cy,
            vx: Math.cos(ang) * 64,
            vy: Math.sin(ang) * 64,
            z: 12,
            vz: 132,
            amount: 1,
            age: 0,
          });
        }
        const goldReward = 75 + this.depth * 18;
        this.gold += goldReward;
        this.saveToStorage();
        this.showToast(`Sanctum Cleared! +${goldReward}g, Rare Ores, Essences & Gems!`);
        this.hudDirty = true;
      }
    }

    // Smooth camera follow clamped within world bounds
    const followRate = Math.min(1, dt * 9);
    this.camX += (this.px - this.camX) * followRate;
    this.camY += (this.py - this.camY) * followRate;
    this.clampCameraToWorld();

    // Periodic HUD sync (only when dirty or every ~120ms for proximity prompts)
    if (this.hudDirty || this.elapsed - this.lastHudPush > 0.12) {
      this.pushHud(false);
    }
  }

  private clampCameraToWorld(): void {
    if (this.zone === 'space') {
      return; // Infinite space — no world clamp!
    }
    const worldW =
      this.zone === 'surface'
        ? SURFACE_WIDTH * TILE_SIZE
        : (this.caveGrid?.width ?? 42) * TILE_SIZE;
    const worldH =
      this.zone === 'surface'
        ? SURFACE_HEIGHT * TILE_SIZE
        : (this.caveGrid?.height ?? 32) * TILE_SIZE;
    const halfViewW = this.viewW / (2 * this.zoom);
    const halfViewH = this.viewH / (2 * this.zoom);
    if (worldW > halfViewW * 2) {
      this.camX = Math.max(halfViewW, Math.min(worldW - halfViewW, this.camX));
    } else {
      this.camX = worldW / 2;
    }
    if (worldH > halfViewH * 2) {
      this.camY = Math.max(halfViewH, Math.min(worldH - halfViewH, this.camY));
    } else {
      this.camY = worldH / 2;
    }
  }

  public triggerRoll(): void {
    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.settingsOpen
    ) {
      return;
    }
    if (this.rollCooldown > 0 || this.rollTimer > 0) return;

    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 0.12) {
      this.rollDirX = ix / len;
      this.rollDirY = iy / len;
    } else if (Math.hypot(this.lastMoveDirX, this.lastMoveDirY) > 0.12) {
      const l = Math.hypot(this.lastMoveDirX, this.lastMoveDirY);
      this.rollDirX = this.lastMoveDirX / l;
      this.rollDirY = this.lastMoveDirY / l;
    } else {
      this.rollDirX = this.pFacing >= 0 ? 1 : -1;
      this.rollDirY = 0;
    }
    if (Math.abs(this.rollDirX) > 0.08) this.pFacing = this.rollDirX > 0 ? 1 : -1;

    this.rollTimer = ROLL_DURATION;
    this.rollCooldown = this.weapon.isMaster ? 0 : ROLL_COOLDOWN * this.getRaceBonuses().cooldownMult;
    this.invulnTimer = Math.max(this.invulnTimer, ROLL_IFRAMES);
    sound.playRoll();
    this.spawnBurst(this.px, this.py + 6, 8, '#cbd5e1', '#ffffff');
    this.hudDirty = true;
    this.pushHud(true);
  }

  private getAimDirection(): { dx: number; dy: number } {
    if (this.hasPointerMoved) {
      const worldAim = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
      const dx = worldAim.x - this.px;
      const dy = worldAim.y - this.py;
      const len = Math.hypot(dx, dy);
      if (len > 4) return { dx: dx / len, dy: dy / len };
    }
    const moveLen = Math.hypot(this.lastMoveDirX, this.lastMoveDirY);
    if (moveLen > 0.12) {
      return { dx: this.lastMoveDirX / moveLen, dy: this.lastMoveDirY / moveLen };
    }
    return { dx: this.pFacing >= 0 ? 1 : -1, dy: 0 };
  }

  public triggerWeaponAbility(): void {
    if (
      this.phase !== 'playing' ||
      this.forgeOpen ||
      this.furnaceOpen ||
      this.gemModalOpen ||
      this.backpackOpen ||
      this.settingsOpen
    ) {
      return;
    }

    // Pickaxe ability: Fortune (boosts ore drop rates for a duration)
    if (this.activeTool === 'pickaxe') {
      if (this.fortuneCooldown > 0) return;
      this.fortuneTimer = FORTUNE_DURATION;
      this.fortuneCooldown =
        getAbilityCooldownForItem(this.pickaxe, FORTUNE_COOLDOWN) * this.getRaceBonuses().cooldownMult;
      sound.playCosmicChime();
      this.spawnBurst(this.px, this.py, 22, '#facc15', '#4ade80');
      this.addTrauma(0.14);
      this.showToast(`Fortune Active! 2.5× ore drops for ${FORTUNE_DURATION}s!`);
      this.hudDirty = true;
      this.pushHud(true);
      return;
    }

    if (this.abilityCooldown > 0) return;

    const wt = this.weapon.abilityWeaponType ?? getWeaponType(this.weapon);
    const aim = this.getAimDirection();
    this.activeTool = 'weapon';
    this.abilityCooldown =
      getAbilityCooldownForItem(this.weapon, WEAPON_ABILITY_COOLDOWN) * this.getRaceBonuses().cooldownMult;
    sound.playAbility(wt);

    if (wt === 'sword') {
      // Dash Slash: dash forward with i-frames, 1.5x sword base dmg to enemies passed through
      this.dashDirX = aim.dx;
      this.dashDirY = aim.dy;
      if (Math.abs(aim.dx) > 0.08) this.pFacing = aim.dx > 0 ? 1 : -1;
      this.dashTimer = 0.24;
      this.dashHitIds.clear();
      this.invulnTimer = Math.max(this.invulnTimer, 0.34);
      this.spawnBurst(this.px, this.py, 10, '#38bdf8', '#ffffff');
      this.addTrauma(0.16);
    } else if (wt === 'greataxe') {
      // Whirlwind: spin freely while moving, damaging all nearby monsters
      this.spinTimer = 2.0;
      this.spinTickAccum = 0.34; // trigger immediate first spin hit!
      this.spawnBurst(this.px, this.py, 12, '#fb923c', '#fde047');
      this.addTrauma(0.2);
    } else if (wt === 'katana') {
      // Blink Slash: teleport to nearest living enemy and deliver 1.5x base damage
      const startX = this.px;
      const startY = this.py;
      let nearest: Enemy | null = null;
      let nearestDist = 290;
      if (this.isCombatZone()) {
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.hp <= 0) continue;
          const d = Math.hypot(e.x - this.px, e.y - this.py);
          if (d < nearestDist) {
            nearestDist = d;
            nearest = e;
          }
        }
      }
      if (nearest) {
        const ang = Math.atan2(this.py - nearest.y, this.px - nearest.x);
        const targetX = nearest.x + Math.cos(ang) * (nearest.radius + 14);
        const targetY = nearest.y + Math.sin(ang) * (nearest.radius + 14);
        if (!this.isPointBlocked(targetX, targetY)) {
          this.px = targetX;
          this.py = targetY;
        } else if (!this.isPointBlocked(nearest.x, nearest.y)) {
          this.px = nearest.x;
          this.py = nearest.y;
        }
        this.pFacing = nearest.x >= this.px ? 1 : -1;
        this.invulnTimer = Math.max(this.invulnTimer, 0.22);
        const rawKatanaDmg = Math.max(1, Math.round((this.weapon.damage || 20) * 1.5));
        this.dealAbilityDamage(nearest, rawKatanaDmg, '#c084fc', 'Blink');
        this.swingAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
        this.swingTool = 'weapon';
        this.swingDuration = 0.2;
        this.swingTimer = 0.2;
      } else {
        // No enemy nearby: swift blink forward along aim vector
        const blinkDist = 96;
        for (let step = 8; step >= 1; step--) {
          const tx = startX + aim.dx * ((blinkDist * step) / 8);
          const ty = startY + aim.dy * ((blinkDist * step) / 8);
          if (!this.isPointBlocked(tx, ty)) {
            this.px = tx;
            this.py = ty;
            break;
          }
        }
      }
      this.blinkSlashFx.push({
        x1: startX,
        y1: startY,
        x2: this.px,
        y2: this.py,
        color: this.weapon.isCosmic ? '#e879f9' : '#e0f2fe',
        life: 0.3,
        maxLife: 0.3,
      });
      this.spawnBurst(startX, startY, 8, '#c084fc', '#ffffff');
      this.spawnBurst(this.px, this.py, 10, '#e0f2fe', '#c084fc');
      this.addTrauma(0.24);
    } else if (wt === 'dagger') {
      // Boomerang Throw: flies outward then boomerangs back, damaging enemies both ways
      const speed = 340;
      this.boomerangDaggers.push({
        id: this.nextEntityId++,
        x: this.px + aim.dx * 12,
        y: this.py + aim.dy * 12,
        vx: aim.dx * speed,
        vy: aim.dy * speed,
        phase: 'out',
        age: 0,
        rotation: 0,
        damage: Math.max(1, Math.round((this.weapon.damage || 16) * 1.1)),
        color: this.weapon.color,
        accentColor: this.weapon.accentColor,
        isCosmic: Boolean(this.weapon.isCosmic),
        outHitIds: new Set<number>(),
        backHitIds: new Set<number>(),
      });
      this.spawnBurst(this.px + aim.dx * 12, this.py + aim.dy * 12, 6, '#34d399', '#ffffff');
    }

    this.hudDirty = true;
    this.pushHud(true);
  }

  private dealAbilityDamage(enemy: Enemy, rawBaseDamage: number, fxColor: string, label: string): void {
    const rb = this.getRaceBonuses();
    const gem = this.weapon.infusedGem ?? null;
    const rawElem = gem ? Math.round(getGemElementalDamage(gem) * rb.gemDamageMult) : 0;
    const baseDmg = applyEnemyDamageReduction(Math.round(rawBaseDamage * rb.damageMult), enemy.damageReduction ?? 0);
    const elemDmg = rawElem > 0 ? applyEnemyDamageReduction(rawElem, enemy.damageReduction ?? 0) : 0;
    const total = baseDmg + elemDmg;
    enemy.hp -= total;
    enemy.hitFlashTimer = 0.08;
    const isKill = enemy.hp <= 0;
    sound.playEnemyHit(isKill);
    this.spawnFloatingText(enemy.x, enemy.y - 18, `${label} ${total}`, fxColor);
    this.spawnBurst(enemy.x, enemy.y, isKill ? 18 : 10, fxColor, '#fef08a');
    this.addTrauma(isKill ? 0.34 : 0.16);
    if (isKill) {
      enemy.state = 'ko';
      enemy.koTimer = 0.3;
      enemy.hasToken = false;
      this.stats.monstersDefeated += 1;
      this.dropMonsterLoot(enemy);
      this.hudDirty = true;
    }
    if (gem && gem.type === 'onyx' && rawElem > 0) {
      const aimAngle = Math.atan2(enemy.y - this.py, enemy.x - this.px);
      this.triggerOnyxGravityPulse(aimAngle, rawElem, Boolean(gem.evolved));
    }
  }

  private triggerOnyxGravityPulse(
    aimAngle: number,
    rawElementalDamage: number,
    evolved: boolean,
  ): void {
    const wtCfg = WEAPON_TYPE_STATS[getWeaponType(this.weapon)];
    const ideal = computeGravityClusterPoint(this.px, this.py, aimAngle, wtCfg.range);
    // Keep cluster point in front of weapon & outside walls
    let cx = this.px;
    let cy = this.py;
    for (let step = 1; step <= 6; step++) {
      const tx = this.px + ((ideal.x - this.px) * step) / 6;
      const ty = this.py + ((ideal.y - this.py) * step) / 6;
      if (this.isPointBlocked(tx, ty)) break;
      cx = tx;
      cy = ty;
    }
    // Guarantee cluster stays in front of player hitbox even near walls if possible
    const pullRadius = evolved ? ZETA_ONYX_PULL_RADIUS : ONYX_PULL_RADIUS;
    const pulseDmgBase = Math.max(4, Math.round(rawElementalDamage * (evolved ? 0.85 : 0.72)));

    sound.playGravityPulse(evolved);
    this.addTrauma(evolved ? 0.22 : 0.14);

    // 1. Reflect nearby enemy projectiles back at monsters!
    for (const pr of this.projectiles) {
      if (pr.fromPlayer) continue;
      const dCluster = Math.hypot(pr.x - cx, pr.y - cy);
      const dPlayer = Math.hypot(pr.x - this.px, pr.y - this.py);
      if (dCluster <= pullRadius || dPlayer <= 115) {
        pr.vx = -pr.vx * 1.4;
        pr.vy = -pr.vy * 1.4;
        pr.fromPlayer = true;
        pr.color = evolved ? '#f5d0fe' : '#c7d2fe';
        pr.life = Math.max(pr.life, 2.0);
        pr.damage = Math.max(pr.damage, Math.round(rawElementalDamage * 1.35 + pr.damage * 0.85));
        this.spawnBurst(pr.x, pr.y, 7, pr.color, '#ffffff');
        this.spawnFloatingText(pr.x, pr.y - 12, 'Reflected!', '#c7d2fe');
      }
    }

    // 2. Pull monsters into a tight cluster in front of the weapon & lock attacks for ~0.55s
    const pulled: Enemy[] = [];
    for (const target of this.enemies) {
      if (target.state === 'ko' || target.hp <= 0) continue;
      const d = Math.hypot(target.x - cx, target.y - cy);
      if (d <= pullRadius + target.radius) {
        pulled.push(target);
      }
    }

    pulled.forEach((target, idx) => {
      const ringAng = (idx / Math.max(1, pulled.length)) * Math.PI * 2;
      const clusterOffset = pulled.length === 1 ? 0 : Math.min(18, 8 + pulled.length * 1.5);
      let gx = cx + Math.cos(ringAng) * clusterOffset;
      let gy = cy + Math.sin(ringAng) * clusterOffset;
      if (this.isPointBlocked(gx, gy)) {
        gx = cx;
        gy = cy;
      }
      // Smoothly pull monster toward cluster point in front of weapon (NO teleport, NO stun!)
      target.pullTargetX = gx;
      target.pullTargetY = gy;
      target.pullTimer = target.isBoss ? ONYX_PULL_DURATION * 0.65 : ONYX_PULL_DURATION;

      const dmg = applyEnemyDamageReduction(pulseDmgBase, target.damageReduction ?? 0);
      target.hp -= dmg;
      target.hitFlashTimer = 0.08;
      this.spawnFloatingText(target.x, target.y - 16, `Pull ${dmg}`, evolved ? '#e879f9' : '#a5b4fc');
      if (target.hp <= 0) {
        target.state = 'ko';
        target.koTimer = 0.3;
        target.hasToken = false;
        this.stats.monstersDefeated += 1;
        this.dropMonsterLoot(target);
        this.hudDirty = true;
      }
    });

    // Visual gravity vortex ring
    this.hazards.push({
      id: this.nextEntityId++,
      kind: 'gravity_pulse',
      x: cx,
      y: cy,
      radius: pullRadius * 0.72,
      life: 0.4,
      maxLife: 0.4,
      tickAccum: 0,
      dps: 0,
    });
    this.spawnBurst(cx, cy, 12, evolved ? '#a855f7' : '#6366f1', '#e0e7ff');

    // 3. Evolved Zeta Onyx: queue an implosion boom once clustered!
    if (evolved) {
      const existingImplosions = this.hazards.filter((h) => h.kind === 'onyx_implosion');
      if (existingImplosions.length < 3) {
        this.hazards.push({
          id: this.nextEntityId++,
          kind: 'onyx_implosion',
          x: cx,
          y: cy,
          radius: ZETA_ONYX_IMPLOSION_RADIUS,
          life: 0.44,
          maxLife: 0.44,
          tickAccum: 0,
          dps: Math.max(18, Math.round(rawElementalDamage * 1.15)),
        });
      }
    }
  }

  private updateBoomerangDaggers(dt: number): void {
    for (let i = this.boomerangDaggers.length - 1; i >= 0; i--) {
      const dg = this.boomerangDaggers[i];
      dg.age += dt;
      dg.rotation += dt * 22;

      if (dg.phase === 'out') {
        dg.x += dg.vx * dt;
        dg.y += dg.vy * dt;
        if (dg.age >= 0.45 || this.isPointBlocked(dg.x, dg.y)) {
          dg.phase = 'back';
          this.spawnBurst(dg.x, dg.y, 5, dg.accentColor, '#ffffff');
        }
      } else {
        const dx = this.px - dg.x;
        const dy = this.py - dg.y;
        const dist = Math.hypot(dx, dy) || 1;
        const returnSpeed = 380;
        dg.vx = (dx / dist) * returnSpeed;
        dg.vy = (dy / dist) * returnSpeed;
        dg.x += dg.vx * dt;
        dg.y += dg.vy * dt;
        if (dist < 18 || dg.age > 2.4) {
          this.spawnBurst(this.px, this.py, 5, '#34d399', '#e2e8f0');
          this.boomerangDaggers.splice(i, 1);
          continue;
        }
      }

      if (this.isCombatZone()) {
        const hitSet = dg.phase === 'out' ? dg.outHitIds : dg.backHitIds;
        for (const enemy of this.enemies) {
          if (enemy.state === 'ko' || enemy.hp <= 0 || hitSet.has(enemy.id)) continue;
          if (Math.hypot(enemy.x - dg.x, enemy.y - dg.y) <= enemy.radius + 11) {
            hitSet.add(enemy.id);
            this.dealAbilityDamage(
              enemy,
              dg.damage,
              dg.isCosmic ? '#e879f9' : '#34d399',
              dg.phase === 'out' ? 'Throw' : 'Return',
            );
          }
        }
      }
    }
  }

  private triggerAttack(ix = 0, iy = 0): void {
    const isPick = this.activeTool === 'pickaxe';
    this.swingTool = this.activeTool;
    const wtCfg = WEAPON_TYPE_STATS[getWeaponType(this.weapon)];
    this.swingDuration = isPick ? 0.18 : (this.weapon.customSwingDuration ?? wtCfg.swingDuration);
    this.swingTimer = this.swingDuration;
    this.swingCooldown = isPick
      ? (this.pickaxe.mineCooldown || 0.32)
      : (this.weapon.cooldown || wtCfg.cooldown);
    this.swingRecoveryTotal = Math.max(0.01, this.swingCooldown - this.swingDuration);
    this.swingHitIds.clear();

    if (this.hasPointerMoved) {
      const worldAim = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
      const dx = worldAim.x - this.px;
      const dy = worldAim.y - this.py;
      if (Math.hypot(dx, dy) > 4) {
        this.swingAngle = Math.atan2(dy, dx);
        if (Math.abs(dx) > 2) this.pFacing = dx > 0 ? 1 : -1;
      } else {
        this.swingAngle = this.pFacing > 0 ? 0 : Math.PI;
      }
    } else if (Math.hypot(ix, iy) > 0.12) {
      this.swingAngle = Math.atan2(iy, ix);
    } else if (Math.hypot(this.lastMoveDirX, this.lastMoveDirY) > 0.12) {
      this.swingAngle = Math.atan2(this.lastMoveDirY, this.lastMoveDirX);
    } else {
      this.swingAngle = this.pFacing > 0 ? 0 : Math.PI;
    }

    sound.playSwing(isPick);
  }

  private processSwingHits(): void {
    if (!this.isCombatZone()) return;
    const isPick = this.swingTool === 'pickaxe';
    const wtCfg = WEAPON_TYPE_STATS[getWeaponType(this.weapon)];
    const reach = isPick ? 48 : (this.weapon.range || wtCfg.range);
    const arcHalf = isPick ? 1.05 : (this.weapon.customArcHalf ?? wtCfg.arcHalf);

    let hitRockWithPick = false;
    let hitEnemyWithWeapon = false;

    // 1. Check Ore Veins
    for (let i = this.ores.length - 1; i >= 0; i--) {
      const ore = this.ores[i];
      if (this.swingHitIds.has(ore.id)) continue;
      const dx = ore.x - this.px;
      const dy = ore.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + 14) continue;
      const angleDiff = Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - this.swingAngle));
      if (angleDiff > arcHalf && dist > 22) continue;

      this.swingHitIds.add(ore.id);

      if (!isPick) {
        // Swords do not deal damage to ores
        ore.shakeTimer = 0.08;
        sound.playMineHit(false);
        this.spawnBurst(ore.x, ore.y, 3, '#94a3b8', '#cbd5e1');
        if (!this.hintedPickaxe) {
          this.hintedPickaxe = true;
          this.spawnFloatingText(ore.x, ore.y - 16, 'Press [2] Pickaxe!', '#fde047');
        } else {
          this.spawnFloatingText(ore.x, ore.y - 14, '0', '#94a3b8');
        }
      } else {
        hitRockWithPick = true;
        const hit = computeMiningHit(this.pickaxe, ore.tierRequired);
        const boostedMineDmg = Math.max(1, Math.round(hit.damage * this.getRaceBonuses().minePowerMult));
        ore.hp -= boostedMineDmg;
        ore.hitFlashTimer = 0.07;
        ore.shakeTimer = 0.18;
        sound.playMineHit(hit.effective);
        // Keep stone rock sparks neutral before cracking so contained ores stay hidden
        this.spawnBurst(ore.x, ore.y, hit.effective ? 7 : 4, '#94a3b8', '#e2e8f0');
        if (!hit.effective) {
          this.spawnFloatingText(
            ore.x,
            ore.y - 14,
            `Hard! Need T${hit.requiredTier} Pick`,
            '#fda4af',
          );
        } else {
          this.spawnFloatingText(ore.x, ore.y - 12, `-${hit.damage}`, '#e2e8f0');
        }
      }

      if (ore.hp <= 0) {
        this.breakOreNode(i);
      }
    }

    // 2. Check Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.state === 'ko' || this.swingHitIds.has(enemy.id)) continue;
      const dx = enemy.x - this.px;
      const dy = enemy.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + enemy.radius) continue;
      const angleDiff = Math.abs(this.normalizeAngle(Math.atan2(dy, dx) - this.swingAngle));
      if (angleDiff > arcHalf && dist > 24) continue;

      this.swingHitIds.add(enemy.id);

      if (isPick) {
        sound.playMineHit(false);
        this.spawnBurst(enemy.x, enemy.y, 4, '#94a3b8', '#cbd5e1');
        if (!this.hintedWeapon) {
          this.hintedWeapon = true;
          this.spawnFloatingText(enemy.x, enemy.y - 16, 'Press [1] Blade!', '#fde047');
        } else {
          this.spawnFloatingText(enemy.x, enemy.y - 14, '0', '#94a3b8');
        }
        continue;
      }

      hitEnemyWithWeapon = true;
      const rb = this.getRaceBonuses();
      const boostedWeapon =
        rb.damageMult !== 1
          ? { ...this.weapon, damage: Math.max(1, Math.round(this.weapon.damage * rb.damageMult)) }
          : this.weapon;
      const hit = computeWeaponHit(
        boostedWeapon,
        enemy.hp,
        dx,
        dy,
        false,
        enemy.damageReduction ?? 0,
      );
      if (hit.elementalDamage > 0 && rb.gemDamageMult !== 1) {
        const extraElem = Math.round(hit.elementalDamage * (rb.gemDamageMult - 1));
        hit.elementalDamage += extraElem;
        hit.totalDamage += extraElem;
        hit.isKill = enemy.hp - hit.totalDamage <= 0;
      }
      enemy.hp -= hit.totalDamage;
      enemy.hitFlashTimer = 0.06;

      // Apply elemental effects from fused gem (and Lv.5 evolved effects)
      if (hit.element && hit.elementalDamage > 0) {
        if (hit.element === 'fire') {
          enemy.burnTimer = hit.evolved ? 4.0 : 3.0;
          enemy.burnDps = Math.max(enemy.burnDps ?? 0, Math.max(2, Math.round(hit.elementalDamage * 0.6)));
          if (hit.evolved) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'lava',
              x: enemy.x,
              y: enemy.y,
              radius: 26,
              life: 3.8,
              maxLife: 3.8,
              tickAccum: 0.15,
              dps: Math.max(8, Math.round(hit.elementalDamage * 0.45)),
            });
            this.spawnBurst(enemy.x, enemy.y, 10, '#ea580c', '#facc15');
            this.spawnFloatingText(enemy.x, enemy.y - 24, 'Lava!', '#fb923c');
          }
        } else if (hit.element === 'ice') {
          enemy.chillTimer = hit.evolved ? 4.0 : 2.6;
          if (hit.evolved) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'ice_pillar',
              x: enemy.x,
              y: enemy.y,
              radius: 24,
              life: 2.5,
              maxLife: 2.5,
              tickAccum: 0,
              dps: 0,
            });
            for (const target of this.enemies) {
              if (target.state === 'ko' || target.hp <= 0) continue;
              if (Math.hypot(target.x - enemy.x, target.y - enemy.y) <= 28 + target.radius) {
                target.freezeTimer = 2.2;
                target.chillTimer = 4.0;
                target.vx = 0;
                target.vy = 0;
              }
            }
            this.spawnBurst(enemy.x, enemy.y, 12, '#0ea5e9', '#e0f2fe');
            this.spawnFloatingText(enemy.x, enemy.y - 24, 'Frozen!', '#7dd3fc');
          }
        } else if (hit.element === 'poison') {
          enemy.poisonTimer = hit.evolved ? 5.0 : 4.0;
          enemy.poisonDps = Math.max(enemy.poisonDps ?? 0, Math.max(2, Math.round(hit.elementalDamage * 0.5)));
          if (hit.evolved) {
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'toxic_cloud',
              x: enemy.x,
              y: enemy.y,
              radius: 40,
              life: 4.4,
              maxLife: 4.4,
              tickAccum: 0.15,
              dps: Math.max(7, Math.round(hit.elementalDamage * 0.4)),
            });
            this.spawnBurst(enemy.x, enemy.y, 12, '#22c55e', '#bef264');
            this.spawnFloatingText(enemy.x, enemy.y - 24, 'Toxic Cloud!', '#4ade80');
          }
        } else if (hit.element === 'lightning') {
          const livingCandidates = this.enemies.filter(
            (other) => other.id !== enemy.id && other.state !== 'ko' && other.hp > 0,
          );
          const chainTargets = selectLightningChainTargets(
            enemy.id,
            enemy.x,
            enemy.y,
            livingCandidates,
            TOPAZ_CHAIN_MAX_TARGETS,
            hit.evolved ? 158 : 148,
          );
          let sourceX = enemy.x;
          let sourceY = enemy.y;

          chainTargets.forEach((chainTarget, hop) => {
            const hopMult = Math.max(0.55, 0.85 - hop * 0.1);
            const rawChainDmg = Math.max(3, Math.round(hit.elementalDamage * hopMult));
            const chainDmg = applyEnemyDamageReduction(
              rawChainDmg,
              chainTarget.damageReduction ?? 0,
            );
            chainTarget.hp -= chainDmg;
            chainTarget.hitFlashTimer = 0.08;
            this.lightningArcs.push({
              x1: sourceX,
              y1: sourceY,
              x2: chainTarget.x,
              y2: chainTarget.y,
              life: 0.25,
              maxLife: 0.25,
            });
            this.spawnBurst(chainTarget.x, chainTarget.y, 7, '#facc15', '#fef9c3');
            this.spawnFloatingText(
              chainTarget.x,
              chainTarget.y - 14,
              `Chain ${chainDmg}`,
              '#fef08a',
            );
            if (chainTarget.hp <= 0) {
              chainTarget.state = 'ko';
              chainTarget.koTimer = 0.3;
              chainTarget.hasToken = false;
              this.stats.monstersDefeated += 1;
              this.dropMonsterLoot(chainTarget);
              this.hudDirty = true;
            }
            sourceX = chainTarget.x;
            sourceY = chainTarget.y;
          });

          if (hit.evolved) {
            const activeClouds = this.hazards.filter((h) => h.kind === 'thunder_cloud');
            if (activeClouds.length >= 3) {
              const oldestIdx = this.hazards.findIndex((h) => h.kind === 'thunder_cloud');
              if (oldestIdx >= 0) this.hazards.splice(oldestIdx, 1);
            }
            this.hazards.push({
              id: this.nextEntityId++,
              kind: 'thunder_cloud',
              x: enemy.x,
              y: enemy.y,
              radius: 135,
              life: 5.2,
              maxLife: 5.2,
              tickAccum: 0.35,
              dps: Math.max(14, Math.round(hit.elementalDamage * 0.72)),
            });
            this.spawnBurst(enemy.x, enemy.y - 24, 14, '#facc15', '#ffffff');
            this.spawnFloatingText(enemy.x, enemy.y - 26, 'Thunder Cloud!', '#fde047');
          }
        } else if (hit.element === 'gravity') {
          const aimAngle = Math.atan2(enemy.y - this.py, enemy.x - this.px);
          this.triggerOnyxGravityPulse(aimAngle, hit.elementalDamage, hit.evolved);
        }
      }

      sound.playEnemyHit(hit.isKill);
      this.spawnFloatingText(
        enemy.x,
        enemy.y - 16,
        `${hit.totalDamage}`,
        isPick ? '#cbd5e1' : (hit.elementColor ?? '#fde047'),
      );
      this.spawnBurst(
        enemy.x,
        enemy.y,
        hit.isKill ? 18 : 8,
        hit.elementColor ?? '#f8fafc',
        '#fb923c',
      );
      this.addTrauma(hit.isKill ? 0.38 : 0.2);
      this.hitstopTimer = hit.isKill ? 0.05 : 0.03;

      if (enemy.hp <= 0) {
        enemy.state = 'ko';
        enemy.koTimer = 0.3;
        enemy.hasToken = false;
        this.stats.monstersDefeated += 1;
        this.dropMonsterLoot(enemy);
        this.hudDirty = true;
      }
    }

    // Consume durability for active swings that landed a hit
    const unbreakable = Boolean(this.settings.unbreakableGear);
    if (hitRockWithPick) {
      const brokenName = this.pickaxe.name;
      const dur = consumeGearDurability(this.pickaxe, 1, unbreakable);
      if (dur.broke) {
        sound.playPlayerHurt();
        this.addTrauma(0.28);
        this.spawnBurst(this.px, this.py, 14, '#cbd5e1', '#f87171');
        this.pickaxe = { ...STARTER_PICKAXE };
        this.showToast(`${brokenName} broke! Switched to Worn Pickaxe.`);
      } else {
        this.pickaxe = dur.nextItem!;
        if (!unbreakable && !this.pickaxe.isCosmic && dur.remaining === 5) {
          this.showToast(`${this.pickaxe.name} durability low (5 left)!`);
        }
      }
      this.saveToStorage();
      this.hudDirty = true;
    }

    if (hitEnemyWithWeapon) {
      const brokenName = this.weapon.name;
      const rescuedGem = this.weapon.infusedGem;
      const dur = consumeGearDurability(this.weapon, 1, unbreakable);
      if (dur.broke) {
        sound.playPlayerHurt();
        this.addTrauma(0.28);
        this.spawnBurst(this.px, this.py, 14, '#cbd5e1', '#f87171');
        if (rescuedGem) {
          this.gems = [
            ...this.gems,
            {
              id: `gem_break_${Date.now()}_${this.nextEntityId++}`,
              type: rescuedGem.type,
              level: rescuedGem.level,
              ...(rescuedGem.evolved ? { evolved: true } : {}),
            },
          ];
          this.showToast(
            `${brokenName} broke (${getGemDisplayName(rescuedGem)} returned to chest)!`,
          );
        } else {
          this.showToast(`${brokenName} broke! Switched to Iron Practice Blade.`);
        }
        this.weapon = { ...STARTER_WEAPON };
      } else {
        this.weapon = dur.nextItem!;
        if (dur.remaining === 5) {
          this.showToast(`${this.weapon.name} durability low (5 left)!`);
        }
      }
      this.saveToStorage();
      this.hudDirty = true;
    }
  }

  private breakOreNode(index: number): void {
    const ore = this.ores[index];
    this.ores.splice(index, 1);
    const astMeta = this.spaceAsteroidMeta.get(ore.id);
    if (astMeta) {
      this.spaceMinedAsteroidIds.add(astMeta.spaceId);
      this.spaceAsteroidMeta.delete(ore.id);
    }
    if (ore.sparkling) {
      sound.playSparklingOreFound();
      this.spawnBurst(ore.x, ore.y, 26, '#facc15', '#38bdf8');
      this.showToast(astMeta?.exclusive ? 'Rare Space Asteroid cracked!' : 'Sparkling Ore cracked! Jackpot loot!');
    } else {
      sound.playOreBreak();
    }
    this.addTrauma(ore.sparkling ? 0.36 : 0.28);
    this.hitstopTimer = 0.04;
    this.spawnBurst(ore.x, ore.y, 10, '#94a3b8', '#e2e8f0');

    for (const entry of ore.drops) {
      const oreDef = ORES[entry.oreId];
      const rawAmount = rollPickaxeOreDropAmount(
        entry.amount,
        this.pickaxe,
        Math.random,
        this.fortuneTimer > 0,
      );
      const oreMult = this.getRaceBonuses().oreDropMult;
      const finalAmount =
        oreMult > 1
          ? Math.floor(rawAmount * oreMult) + (Math.random() < (rawAmount * oreMult) % 1 ? 1 : 0)
          : rawAmount;
      this.spawnBurst(ore.x, ore.y, 6, oreDef.color, oreDef.highlight);
      for (let k = 0; k < finalAmount; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 48 + Math.random() * 58;
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'ore',
          oreId: entry.oreId,
          x: ore.x,
          y: ore.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          z: 6,
          vz: 75 + Math.random() * 35,
          amount: 1,
          age: 0,
        });
      }
    }

    // Reveal gems (Lv.1 in caves, up to Lv.3 in Space!)
    if (ore.gemDrop) {
      const gemDef = GEMS[ore.gemDrop];
      const dropLevel = ore.gemDropLevel ?? 1;
      const ang = Math.random() * Math.PI * 2;
      this.spawnBurst(ore.x, ore.y, 12, gemDef.color, gemDef.highlight);
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'gem',
        oreId: 'coal',
        gemType: ore.gemDrop,
        gemLevel: dropLevel,
        x: ore.x,
        y: ore.y,
        vx: Math.cos(ang) * 52,
        vy: Math.sin(ang) * 52,
        z: 9,
        vz: 110,
        amount: 1,
        age: 0,
      });
    }
  }

  private dropMonsterLoot(enemy: Enemy): void {
    const cfg = ENEMY_CONFIGS[enemy.kind];
    const oreDrops = enemy.isBoss ? 5 : 1;
    for (let i = 0; i < oreDrops; i++) {
      const oreId = cfg.drops[Math.floor(Math.random() * cfg.drops.length)];
      const ang = Math.random() * Math.PI * 2;
      const spd = enemy.isBoss ? 55 + Math.random() * 45 : 40;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'ore',
        oreId,
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        z: 6,
        vz: 80 + Math.random() * 35,
        amount: 1,
        age: 0,
      });
    }

    // Regular monsters rarely drop Essences; bosses always drop a jackpot + guaranteed gem!
    const essenceAmount = getMonsterEssenceDrop(enemy.kind, this.depth, Math.random());
    const eAng = Math.random() * Math.PI * 2;
    if (essenceAmount > 0) {
      this.spawnBurst(enemy.x, enemy.y, enemy.isBoss ? 22 : 8, '#a855f7', '#f0abfc');
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'essence',
        oreId: 'coal',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(eAng) * 46,
        vy: Math.sin(eAng) * 46,
        z: 8,
        vz: 95,
        amount: essenceAmount,
        age: 0,
      });
    }

    const spaceEid = this.spaceEnemyIdMap.get(enemy.id);
    if (spaceEid) {
      this.spaceKilledEnemyIds.add(spaceEid);
      this.spaceEnemyIdMap.delete(enemy.id);
    }

    // Mythic Vampire race: heal 1% of max health on every kill!
    const healPct = this.getRaceBonuses().healOnKillPct;
    if (healPct > 0 && this.hp > 0 && this.hp < this.maxHp) {
      const healAmt = Math.max(1, Math.round(this.maxHp * healPct));
      this.hp = Math.min(this.maxHp, this.hp + healAmt);
      this.spawnFloatingText(this.px, this.py - 22, `+${healAmt} HP`, '#fb7185');
      this.hudDirty = true;
    }

    // Amethyst / Beta Amethyst gem: queue orb generation for 1 frame after kill/explosion
    if (this.weapon.infusedGem?.type === 'amethyst') {
      const evolved = Boolean(this.weapon.infusedGem.evolved);
      this.pendingAmethystOrbSpawns.push({ evolved, framesLeft: 0 });
      this.spawnBurst(
        this.px,
        this.py,
        evolved ? 10 : 6,
        evolved ? '#fde047' : '#c084fc',
        '#ffffff',
      );
    }

    if (enemy.isBoss) {
      const inSpace = this.zone === 'space' || this.zone === 'spaceship';
      const firstKill = !inSpace && !this.defeatedBossDepths.includes(this.depth);
      const gemChance = inSpace ? 1.0 : getBossGemDropChance(this.depth, this.defeatedBossDepths);
      if (firstKill) {
        this.defeatedBossDepths = [...this.defeatedBossDepths, this.depth];
        this.saveToStorage();
      }

      let celestialToast: string | null = null;
      if (inSpace && this.zone === 'space') {
        const celestialRoll = rollCelestialOrbitDrop(this.orbitGear, Math.random, 0.2);
        if (celestialRoll.droppedItem) {
          const cel = this.normalizeGearItem(celestialRoll.droppedItem);
          this.orbitGear = celestialRoll.nextOrbitGear;
          this.backpackGear = [cel, ...this.backpackGear];
          this.saveToStorage();
          sound.playCosmicChime();
          celestialToast = `Recovered ${cel.name} (Celestial · +50%) -> Bag [B]!`;
        }
      }

      if (Math.random() < gemChance) {
        const gemDrop = inSpace
          ? rollSpaceGemType(Math.random)
          : CAVE_GEM_ORDER[Math.floor(Math.random() * CAVE_GEM_ORDER.length)];
        const gemLevel = inSpace ? rollSpaceGemLevel(Math.random) : 1;
        const gemDef = GEMS[gemDrop];
        this.spawnBurst(enemy.x, enemy.y, 18, gemDef.color, gemDef.highlight);
        this.pickups.push({
          id: this.nextEntityId++,
          kind: 'gem',
          oreId: 'coal',
          gemType: gemDrop,
          gemLevel,
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(eAng + 1.5) * 52,
          vy: Math.sin(eAng + 1.5) * 52,
          z: 10,
          vz: 115,
          amount: 1,
          age: 0,
        });
        this.showToast(
          celestialToast
            ? `${enemy.name} slain! ${celestialToast}`
            : inSpace
              ? `DEFEATED ${enemy.name}! Space Lv.${gemLevel} ${gemDef.name} dropped!`
              : firstKill
                ? `DEFEATED ${enemy.name}! First-Kill Gem!`
                : `DEFEATED ${enemy.name}!`,
        );
      } else {
        this.showToast(celestialToast ? `${enemy.name} slain! ${celestialToast}` : `DEFEATED ${enemy.name}!`);
      }
    }
  }

  private updateAmethystRing(dt: number): void {
    const infused = this.weapon.infusedGem;
    const isAmethyst = infused?.type === 'amethyst';
    const gemLevel = infused?.level ?? 1;
    const maxOrbs = getAmethystMaxOrbs(gemLevel);

    if (!isAmethyst) {
      if (this.amethystOrbs.length > 0) this.amethystOrbs = [];
      if (this.pendingAmethystOrbSpawns.length > 0) this.pendingAmethystOrbSpawns = [];
    } else if (this.pendingAmethystOrbSpawns.length > 0) {
      // Flush orb spawns exactly 1 frame after kill/explosion so explosions never collide with array iteration
      const remaining: Array<{ evolved: boolean; framesLeft: number }> = [];
      for (const req of this.pendingAmethystOrbSpawns) {
        if (req.framesLeft <= 0) {
          this.amethystOrbs = addAmethystOrbs(
            this.amethystOrbs,
            req.evolved,
            () => this.nextEntityId++,
            Math.random,
            maxOrbs,
          );
        } else {
          remaining.push({ ...req, framesLeft: req.framesLeft - 1 });
        }
      }
      this.pendingAmethystOrbSpawns = remaining;
    }

    // Orbit ring spin & cooldown ticks
    const spinSpeed = 2.6;
    for (let i = 0; i < this.amethystOrbs.length; i++) {
      const orb = this.amethystOrbs[i];
      orb.angle += spinSpeed * dt;
      orb.maxHits = AMETHYST_ORB_MAX_HITS;
      if (orb.hitFlash > 0) orb.hitFlash = Math.max(0, orb.hitFlash - dt);
      for (const key of Object.keys(orb.cooldowns)) {
        const nid = Number(key);
        orb.cooldowns[nid] -= dt;
        if (orb.cooldowns[nid] <= 0) delete orb.cooldowns[nid];
      }
    }

    // Snapshot orbs before checking hits so kills/explosions never skip elements mid-loop
    const orbSnapshot = [...this.amethystOrbs];
    const killedByOrbs: Enemy[] = [];
    const hitEnemyIds = new Set<number>();

    for (const orb of orbSnapshot) {
      if (!this.amethystOrbs.some((o) => o.id === orb.id)) continue;
      const pos = getAmethystOrbWorldPos(this.px, this.py, orb, AMETHYST_RING_RADIUS);
      const orbHitRadius = orb.isStar ? 16 : 14;
      for (const enemy of this.enemies) {
        if (enemy.state === 'ko' || enemy.hp <= 0 || hitEnemyIds.has(enemy.id)) continue;
        if ((orb.cooldowns[enemy.id] ?? 0) > 0) continue;
        if (Math.hypot(enemy.x - pos.x, enemy.y - pos.y) <= enemy.radius + orbHitRadius) {
          orb.cooldowns[enemy.id] = 0.25;
          const res = hitAmethystOrb(
            this.amethystOrbs,
            orb.id,
            pos.x,
            pos.y,
            this.weapon.damage || 16,
            gemLevel,
            () => this.nextEntityId++,
          );
          this.amethystOrbs = res.survivingOrbs;
          enemy.hp -= res.contactDamage;
          enemy.hitFlashTimer = 0.06;
          this.spawnFloatingText(enemy.x, enemy.y - 16, `${res.contactDamage}`, orb.isStar ? '#fde047' : '#d8b4fe');
          this.spawnBurst(pos.x, pos.y, res.exploded ? 18 : 6, orb.isStar ? '#fef08a' : '#c084fc', '#ffffff');
          if (enemy.hp <= 0) {
            hitEnemyIds.add(enemy.id);
            killedByOrbs.push(enemy);
          }
          if (res.exploded) {
            sound.playEnemyHit(true);
            this.amethystShrapnels.push(...res.shrapnel);
            break;
          }
          sound.playEnemyHit(false);
        }
      }
    }

    for (const enemy of killedByOrbs) {
      if (enemy.state === 'ko') continue;
      enemy.state = 'ko';
      enemy.koTimer = 0.3;
      enemy.hasToken = false;
      this.stats.monstersDefeated += 1;
      this.dropMonsterLoot(enemy);
      this.hudDirty = true;
    }

    // Update exploded shrapnel (Beta Amethyst star shrapnels glow & home onto enemies!)
    for (let i = this.amethystShrapnels.length - 1; i >= 0; i--) {
      const sh = this.amethystShrapnels[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        this.amethystShrapnels.splice(i, 1);
        continue;
      }
      if (sh.homing) {
        let best: Enemy | null = null;
        let bestDist = 260;
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.hp <= 0) continue;
          const d = Math.hypot(e.x - sh.x, e.y - sh.y);
          if (d < bestDist) {
            bestDist = d;
            best = e;
          }
        }
        if (best) {
          const spd = Math.hypot(sh.vx, sh.vy) || 260;
          const tx = ((best.x - sh.x) / (bestDist || 1)) * spd;
          const ty = ((best.y - sh.y) / (bestDist || 1)) * spd;
          sh.vx += (tx - sh.vx) * Math.min(1, dt * 8);
          sh.vy += (ty - sh.vy) * Math.min(1, dt * 8);
        }
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (sh.glowing && Math.random() < dt * 18) {
        this.spawnBurst(sh.x, sh.y, 1, '#fef08a', '#c084fc');
      }

      let hit = false;
      for (const enemy of this.enemies) {
        if (enemy.state === 'ko' || enemy.hp <= 0) continue;
        if (Math.hypot(enemy.x - sh.x, enemy.y - sh.y) <= enemy.radius + 7) {
          enemy.hp -= sh.damage;
          enemy.hitFlashTimer = 0.06;
          this.spawnFloatingText(enemy.x, enemy.y - 14, `${sh.damage}`, sh.color);
          this.spawnBurst(sh.x, sh.y, 7, sh.color, '#ffffff');
          if (enemy.hp <= 0) {
            enemy.state = 'ko';
            enemy.koTimer = 0.3;
            enemy.hasToken = false;
            this.stats.monstersDefeated += 1;
            this.dropMonsterLoot(enemy);
            this.hudDirty = true;
          }
          hit = true;
          break;
        }
      }
      if (hit) this.amethystShrapnels.splice(i, 1);
    }
  }

  private updateOres(dt: number): void {
    for (const ore of this.ores) {
      if (ore.hitFlashTimer > 0) ore.hitFlashTimer -= dt;
      if (ore.shakeTimer > 0) ore.shakeTimer -= dt;
      if (ore.sparkling) {
        if (Math.random() < dt * 4.5) {
          this.spawnBurst(
            ore.x + (Math.random() - 0.5) * 26,
            ore.y + (Math.random() - 0.5) * 24,
            1,
            Math.random() < 0.5 ? '#fde047' : '#7dd3fc',
            '#ffffff',
          );
        }
        if (
          !this.discoveredSparkleOreIds.has(ore.id) &&
          Math.hypot(this.px - ore.x, this.py - ore.y) <= 220
        ) {
          this.discoveredSparkleOreIds.add(ore.id);
          sound.playSparklingOreFound();
          this.spawnBurst(ore.x, ore.y, 16, '#fde047', '#e0f2fe');
          this.showToast('Sparkling Ore spotted nearby!');
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.05, dt);
      p.vy *= Math.pow(0.05, dt);

      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz * dt;
        p.vz -= 260 * dt;
        if (p.z <= 0) {
          p.z = 0;
          p.vz = 0;
        }
      }

      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy);
      if (p.age > 0.18 && dist < 82) {
        const pull = 280;
        p.x += (dx / (dist || 1)) * pull * dt;
        p.y += (dy / (dist || 1)) * pull * dt;
      }

      if (p.age > 0.14 && dist < 18) {
        if (p.kind === 'essence') {
          this.satchelEssences += p.amount;
          this.stats.essencesCollected += p.amount;
          sound.playPickup();
          this.spawnFloatingText(p.x, p.y - 10, `+${p.amount} Essence`, '#f0abfc');
        } else if (p.kind === 'gem' && p.gemType) {
          const def = GEMS[p.gemType];
          const gemLvl = Math.max(1, Math.min(MAX_GEM_LEVEL, p.gemLevel ?? 1));
          const found: SocketGem = {
            id: `gem_${Date.now()}_${this.nextEntityId++}`,
            type: p.gemType,
            level: gemLvl,
          };
          this.satchelGems = [...this.satchelGems, found];
          this.stats.gemsFound += 1;
          sound.playPickup();
          this.spawnFloatingText(p.x, p.y - 12, `+1 Lv.${gemLvl} ${def.name}`, def.highlight);
          this.showToast(`Found Lv.${gemLvl} ${def.name} Gem!`);
        } else {
          this.satchel[p.oreId] = (this.satchel[p.oreId] ?? 0) + p.amount;
          this.stats.oresMined += p.amount;
          sound.playPickup();
          const def = ORES[p.oreId];
          this.spawnFloatingText(p.x, p.y - 10, `+${p.amount} ${def.shortName}`, def.highlight);
        }
        this.pickups.splice(i, 1);
        this.hudDirty = true;
      }
    }
  }

  private updateEnemies(dt: number): void {
    // Count current attack tokens (max 3 concurrent attackers for fair readable crowds)
    let activeTokens = 0;
    for (const e of this.enemies) {
      if (e.hasToken) activeTokens++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= Math.pow(0.05, dt);
        e.vy *= Math.pow(0.05, dt);
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      // Smooth Onyx gravity pull (drags enemy toward cluster point in front of weapon, ZERO stun!)
      if (e.pullTimer && e.pullTimer > 0 && e.pullTargetX !== undefined && e.pullTargetY !== undefined) {
        e.pullTimer = Math.max(0, e.pullTimer - dt);
        const pdx = e.pullTargetX - e.x;
        const pdy = e.pullTargetY - e.y;
        const pDist = Math.hypot(pdx, pdy);
        if (pDist > 2) {
          const pullRate = Math.min(1, dt * (e.isBoss ? 5.2 : 9.2));
          const stepX = e.x + pdx * pullRate;
          const stepY = e.y + pdy * pullRate;
          if (!this.isPointBlocked(stepX, stepY)) {
            e.x = stepX;
            e.y = stepY;
          } else {
            e.pullTimer = 0;
          }
        } else {
          e.pullTimer = 0;
        }
      }

      const isFrozen = Boolean(e.freezeTimer && e.freezeTimer > 0);
      if (isFrozen) {
        e.freezeTimer = Math.max(0, (e.freezeTimer ?? 0) - dt);
        e.vx = 0;
        e.vy = 0;
        // Nerfed Alpha Sapphire: frozen monsters stay rooted in place, but can still aim and attack!
        if (Math.abs(dx) > 3) e.facing = dx > 0 ? 1 : -1;
        e.stateTimer -= dt;
        const timings = getEnemyAbilityTimings(e.policy, Boolean(e.isBoss));
        if (e.policy === 'ranged_kiter') {
          if (e.state === 'windup') {
            if (e.stateTimer <= 0) {
              const projColor =
                e.kind === 'toaster_overlord'
                  ? '#fb923c'
                  : e.kind === 'cosmic_duck'
                    ? '#fde047'
                    : e.kind === 'crystal_wraith'
                      ? '#c084fc'
                      : '#22d3ee';
              const offsets =
                e.kind === 'cosmic_duck'
                  ? [-0.22, 0.22]
                  : e.kind === 'pulsar_architect'
                    ? [-0.26, 0, 0.26]
                    : [0];
              const baseAngle = Math.atan2(ny, nx);
              for (const angleOff of offsets) {
                const a = baseAngle + angleOff;
                this.projectiles.push({
                  id: this.nextEntityId++,
                  x: e.x + Math.cos(a) * 14,
                  y: e.y + Math.sin(a) * 14,
                  vx: Math.cos(a) * (e.isBoss ? 210 : 190),
                  vy: Math.sin(a) * (e.isBoss ? 210 : 190),
                  radius: e.isBoss ? 7 : 5,
                  damage: e.damage,
                  color: projColor,
                  life: 2.3,
                  fromPlayer: false,
                });
              }
              e.state = 'recover';
              e.stateTimer = timings.recoverDuration;
            }
          } else if (dist < timings.triggerRange && e.stateTimer <= 0) {
            e.state = 'windup';
            e.stateTimer = timings.windupDuration;
            e.dirX = nx;
            e.dirY = ny;
          }
        } else if (dist < e.radius + this.pRadius + 16 && e.stateTimer <= 0) {
          e.stateTimer = Math.max(0.55, timings.postCooldown + 0.25);
          this.damagePlayer(e.damage, nx, ny);
        }
      } else {
        if (Math.abs(dx) > 3) e.facing = dx > 0 ? 1 : -1;

        const aggroRange = e.isBoss ? 360 : 290;
        e.stateTimer -= dt;

        if (dist > aggroRange) {
          e.hasToken = false;
          e.state = 'idle';
          e.vx *= Math.pow(0.05, dt);
          e.vy *= Math.pow(0.05, dt);
        } else {
        // Acquire token if needed (up to 5 active attackers, bosses never starved)
        if (!e.hasToken && (e.isBoss || activeTokens < 5)) {
          e.hasToken = true;
          activeTokens++;
        }

        const timings = getEnemyAbilityTimings(e.policy, Boolean(e.isBoss));

        if (e.policy === 'hop_chaser') {
          if (e.state === 'idle' && e.stateTimer <= 0) {
            e.state = 'move';
            e.stateTimer = timings.hopMoveDuration;
            const spd = e.hasToken
              ? e.speed * timings.hopSpeedMultToken
              : e.speed * timings.hopSpeedMultIdle;
            e.vx = nx * spd;
            e.vy = ny * spd;
          } else if (e.state === 'move' && e.stateTimer <= 0) {
            e.state = 'idle';
            e.stateTimer =
              timings.idleCooldownMin + Math.random() * timings.idleCooldownJitter;
          } else if (e.state === 'idle') {
            e.vx *= Math.pow(0.02, dt);
            e.vy *= Math.pow(0.02, dt);
          }
        } else if (e.policy === 'orbiter') {
          e.orbitAngle += dt * 1.9;
          if (e.state === 'idle' || e.state === 'move') {
            const desiredDist = 78;
            const radialPush = (dist - desiredDist) * 1.4;
            const tangX = -ny;
            const tangY = nx;
            const spd = e.speed;
            e.vx += ((nx * radialPush + tangX * spd * 0.85) - e.vx) * Math.min(1, dt * 6);
            e.vy += ((ny * radialPush + tangY * spd * 0.85) - e.vy) * Math.min(1, dt * 6);
            if (e.hasToken && dist < timings.triggerRange && e.stateTimer <= 0) {
              e.state = 'windup';
              e.stateTimer = timings.windupDuration;
              e.dirX = nx;
              e.dirY = ny;
            }
          } else if (e.state === 'windup') {
            e.vx *= Math.pow(0.04, dt);
            e.vy *= Math.pow(0.04, dt);
            if (e.stateTimer <= 0) {
              e.state = 'active';
              e.stateTimer = timings.activeDuration;
              e.vx = e.dirX * e.speed * 2.35;
              e.vy = e.dirY * e.speed * 2.35;
              if (e.kind === 'void_leviathan') {
                const baseAngle = Math.atan2(e.dirY, e.dirX);
                for (const off of [-0.18, 0.18]) {
                  const a = baseAngle + off;
                  this.projectiles.push({
                    id: this.nextEntityId++,
                    x: e.x + Math.cos(a) * 16,
                    y: e.y + Math.sin(a) * 16,
                    vx: Math.cos(a) * 205,
                    vy: Math.sin(a) * 205,
                    radius: 7,
                    damage: Math.round(e.damage * 0.85),
                    color: '#c084fc',
                    life: 2.2,
                    fromPlayer: false,
                  });
                }
              }
            }
          } else if (e.state === 'active') {
            if (e.stateTimer <= 0) {
              e.state = 'recover';
              e.stateTimer = timings.recoverDuration;
            }
          } else if (e.state === 'recover') {
            e.vx *= Math.pow(0.08, dt);
            e.vy *= Math.pow(0.08, dt);
            if (e.stateTimer <= 0) {
              e.state = 'move';
              e.stateTimer = timings.postCooldown;
            }
          }
        } else if (e.policy === 'charger') {
          if (e.state === 'idle' || e.state === 'move') {
            e.vx += (nx * e.speed * 0.78 - e.vx) * Math.min(1, dt * 5);
            e.vy += (ny * e.speed * 0.78 - e.vy) * Math.min(1, dt * 5);
            if (e.hasToken && dist < timings.triggerRange && e.stateTimer <= 0) {
              e.state = 'windup';
              e.stateTimer = timings.windupDuration;
              e.dirX = nx;
              e.dirY = ny;
            }
          } else if (e.state === 'windup') {
            e.vx *= Math.pow(0.02, dt);
            e.vy *= Math.pow(0.02, dt);
            if (e.stateTimer <= 0) {
              e.state = 'active';
              e.stateTimer = timings.activeDuration;
              e.vx = e.dirX * e.speed * 3.4;
              e.vy = e.dirY * e.speed * 3.4;
            }
          } else if (e.state === 'active') {
            if (e.stateTimer <= 0) {
              e.state = 'recover';
              e.stateTimer = timings.recoverDuration;
            }
          } else if (e.state === 'recover') {
            e.vx *= Math.pow(0.04, dt);
            e.vy *= Math.pow(0.04, dt);
            if (e.stateTimer <= 0) {
              e.state = 'move';
              e.stateTimer = timings.postCooldown;
            }
          }
        } else if (e.policy === 'ranged_kiter') {
          if (e.state === 'idle' || e.state === 'move') {
            const ideal = 155;
            const moveDir = dist < ideal - 25 ? -1 : dist > ideal + 35 ? 1 : 0;
            const strafeX = -ny * 0.55;
            const strafeY = nx * 0.55;
            e.vx += ((nx * moveDir + strafeX) * e.speed - e.vx) * Math.min(1, dt * 6);
            e.vy += ((ny * moveDir + strafeY) * e.speed - e.vy) * Math.min(1, dt * 6);
            if (e.hasToken && dist < timings.triggerRange && e.stateTimer <= 0) {
              e.state = 'windup';
              e.stateTimer = timings.windupDuration;
              e.dirX = nx;
              e.dirY = ny;
            }
          } else if (e.state === 'windup') {
            e.vx *= Math.pow(0.03, dt);
            e.vy *= Math.pow(0.03, dt);
            if (e.stateTimer <= 0) {
              const projColor =
                e.kind === 'toaster_overlord'
                  ? '#fb923c'
                  : e.kind === 'cosmic_duck'
                    ? '#fde047'
                    : e.kind === 'crystal_wraith'
                      ? '#c084fc'
                      : '#22d3ee';
              const offsets =
                e.kind === 'cosmic_duck'
                  ? [-0.22, 0.22]
                  : e.kind === 'pulsar_architect'
                    ? [-0.26, 0, 0.26]
                    : [0];
              const baseAngle = Math.atan2(e.dirY, e.dirX);
              for (const angleOff of offsets) {
                const a = baseAngle + angleOff;
                this.projectiles.push({
                  id: this.nextEntityId++,
                  x: e.x + Math.cos(a) * 14,
                  y: e.y + Math.sin(a) * 14,
                  vx: Math.cos(a) * (e.isBoss ? 210 : 190),
                  vy: Math.sin(a) * (e.isBoss ? 210 : 190),
                  radius: e.isBoss ? 7 : 5,
                  damage: e.damage,
                  color: projColor,
                  life: 2.3,
                  fromPlayer: false,
                });
              }
              e.state = 'recover';
              e.stateTimer = timings.recoverDuration;
            }
          } else if (e.state === 'recover') {
            e.vx *= Math.pow(0.06, dt);
            e.vy *= Math.pow(0.06, dt);
            if (e.stateTimer <= 0) {
              e.state = 'move';
              e.stateTimer = timings.postCooldown;
            }
          }
        }
        }
      }

      // Elemental DoT & Chill status ticks
      if (e.chillTimer && e.chillTimer > 0) {
        e.chillTimer = Math.max(0, e.chillTimer - dt);
      }
      const hasBurn = Boolean(e.burnTimer && e.burnTimer > 0);
      const hasPoison = Boolean(e.poisonTimer && e.poisonTimer > 0);
      if (hasBurn) e.burnTimer = Math.max(0, (e.burnTimer ?? 0) - dt);
      if (hasPoison) e.poisonTimer = Math.max(0, (e.poisonTimer ?? 0) - dt);

      if (hasBurn || hasPoison) {
        e.dotTickAccum = (e.dotTickAccum ?? 0) + dt;
        if (e.dotTickAccum >= 0.5) {
          e.dotTickAccum -= 0.5;
          const burnTick = hasBurn ? Math.max(1, Math.round((e.burnDps ?? 2) * 0.5)) : 0;
          const poisonTick = hasPoison ? Math.max(1, Math.round((e.poisonDps ?? 2) * 0.5)) : 0;
          const rawDotTotal = burnTick + poisonTick;
          const dotTotal =
            rawDotTotal > 0 ? applyEnemyDamageReduction(rawDotTotal, e.damageReduction ?? 0) : 0;
          if (dotTotal > 0) {
            e.hp -= dotTotal;
            e.hitFlashTimer = 0.04;
            const dotColor = burnTick >= poisonTick ? '#fb923c' : '#4ade80';
            this.spawnFloatingText(e.x, e.y - 14, `-${dotTotal}`, dotColor);
            this.spawnBurst(e.x, e.y, 4, dotColor, '#fef08a');
            if (e.hp <= 0) {
              e.state = 'ko';
              e.koTimer = 0.3;
              e.hasToken = false;
              this.stats.monstersDefeated += 1;
              this.dropMonsterLoot(e);
              this.hudDirty = true;
              continue;
            }
          }
        }
      }

      // Move enemy with cave wall collision (frozen = immobilized; chilled = slowed)
      if (!isFrozen) {
        const moveMult = e.chillTimer && e.chillTimer > 0 ? 0.58 : 1;
        this.moveEnemyWithCollisions(e, e.vx * dt * moveMult, e.vy * dt * moveMult);
      }

      // Contact damage check
      if (dist < e.radius + this.pRadius - 2) {
        this.damagePlayer(e.damage, nx, ny);
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) {
        if (h.kind === 'onyx_implosion') {
          sound.playGravityImplosion();
          this.addTrauma(0.38);
          this.spawnBurst(h.x, h.y, 28, '#a855f7', '#fef08a');
          this.spawnBurst(h.x, h.y, 18, '#c7d2fe', '#ffffff');
          this.spawnFloatingText(h.x, h.y - 26, 'IMPLODE!', '#f5d0fe');
          for (const e of this.enemies) {
            if (e.state === 'ko' || e.hp <= 0) continue;
            const d = Math.hypot(e.x - h.x, e.y - h.y);
            if (d <= h.radius + e.radius * 0.5) {
              const dmg = applyEnemyDamageReduction(
                Math.max(18, Math.round(h.dps)),
                e.damageReduction ?? 0,
              );
              e.hp -= dmg;
              e.hitFlashTimer = 0.1;
              const ang = Math.atan2(e.y - h.y, e.x - h.x);
              e.vx = Math.cos(ang) * (e.isBoss ? 110 : 280);
              e.vy = Math.sin(ang) * (e.isBoss ? 110 : 280);
              this.spawnFloatingText(e.x, e.y - 18, `Implode ${dmg}`, '#e879f9');
              if (e.hp <= 0) {
                e.state = 'ko';
                e.koTimer = 0.3;
                e.hasToken = false;
                this.stats.monstersDefeated += 1;
                this.dropMonsterLoot(e);
                this.hudDirty = true;
              }
            }
          }
        }
        this.hazards.splice(i, 1);
        continue;
      }

      // Subtle ambient particles inside evolved hazards
      if (Math.random() < dt * 7) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * h.radius * (h.kind === 'thunder_cloud' ? 0.22 : 0.8);
        const px = h.x + Math.cos(ang) * r;
        const py = h.y + Math.sin(ang) * r;
        if (h.kind === 'lava') {
          this.spawnBurst(px, py, 1, '#f97316', '#facc15');
        } else if (h.kind === 'toxic_cloud') {
          this.spawnBurst(px, py, 1, '#22c55e', '#bef264');
        } else if (h.kind === 'ice_pillar') {
          this.spawnBurst(px, py - 8, 1, '#7dd3fc', '#ffffff');
        } else if (h.kind === 'thunder_cloud') {
          this.spawnBurst(px, h.y - 26 + Math.sin(ang) * 6, 1, '#facc15', '#ffffff');
        }
      }

      if (h.dps <= 0) continue;
      h.tickAccum += dt;

      if (h.kind === 'thunder_cloud') {
        if (h.tickAccum >= 0.55) {
          h.tickAccum -= 0.55;
          const targets = this.enemies
            .filter(
              (e) =>
                e.state !== 'ko' &&
                e.hp > 0 &&
                Math.hypot(e.x - h.x, e.y - h.y) <= h.radius + e.radius * 0.5,
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y),
            )
            .slice(0, 2);

          if (targets.length > 0) {
            const rawBoltDmg = Math.max(12, Math.round(h.dps * 0.65));
            for (const target of targets) {
              const boltDmg = applyEnemyDamageReduction(rawBoltDmg, target.damageReduction ?? 0);
              target.hp -= boltDmg;
              target.hitFlashTimer = 0.08;
              this.lightningArcs.push({
                x1: h.x + (Math.random() - 0.5) * 16,
                y1: h.y - 24,
                x2: target.x,
                y2: target.y,
                life: 0.24,
                maxLife: 0.24,
              });
              this.spawnBurst(target.x, target.y, 7, '#facc15', '#ffffff');
              this.spawnFloatingText(target.x, target.y - 16, `Bolt ${boltDmg}`, '#fef08a');
              if (target.hp <= 0) {
                target.state = 'ko';
                target.koTimer = 0.3;
                target.hasToken = false;
                this.stats.monstersDefeated += 1;
                this.dropMonsterLoot(target);
                this.hudDirty = true;
              }
            }
          }
        }
        continue;
      }

      if (h.tickAccum >= 0.45) {
        h.tickAccum -= 0.45;
        const rawTickDmg = Math.max(2, Math.round(h.dps * 0.45));
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.hp <= 0) continue;
          if (Math.hypot(e.x - h.x, e.y - h.y) <= h.radius + e.radius * 0.6) {
            const tickDmg = applyEnemyDamageReduction(rawTickDmg, e.damageReduction ?? 0);
            e.hp -= tickDmg;
            e.hitFlashTimer = 0.04;
            if (h.kind === 'lava') {
              e.burnTimer = Math.max(e.burnTimer ?? 0, 1.5);
              e.burnDps = Math.max(e.burnDps ?? 0, Math.round(h.dps * 0.45));
              this.spawnFloatingText(e.x, e.y - 12, `-${tickDmg}`, '#fb923c');
            } else if (h.kind === 'toxic_cloud') {
              e.poisonTimer = Math.max(e.poisonTimer ?? 0, 2.5);
              e.poisonDps = Math.max(e.poisonDps ?? 0, Math.round(h.dps * 0.45));
              this.spawnFloatingText(e.x, e.y - 12, `-${tickDmg}`, '#4ade80');
            }
            if (e.hp <= 0) {
              e.state = 'ko';
              e.koTimer = 0.3;
              e.hasToken = false;
              this.stats.monstersDefeated += 1;
              this.dropMonsterLoot(e);
              this.hudDirty = true;
            }
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0 || this.isPointBlocked(pr.x, pr.y)) {
        this.spawnBurst(pr.x, pr.y, 6, pr.color, '#ffffff');
        this.projectiles.splice(i, 1);
        continue;
      }

      if (!pr.fromPlayer) {
        const dx = this.px - pr.x;
        const dy = this.py - pr.y;
        if (Math.hypot(dx, dy) < this.pRadius + pr.radius) {
          this.damagePlayer(pr.damage, pr.vx, pr.vy);
          this.spawnBurst(pr.x, pr.y, 8, pr.color, '#ffffff');
          this.projectiles.splice(i, 1);
        }
      } else {
        // Reflected projectiles damage monsters!
        let hitEnemy = false;
        for (const e of this.enemies) {
          if (e.state === 'ko' || e.hp <= 0) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + pr.radius) {
            const dmg = applyEnemyDamageReduction(pr.damage, e.damageReduction ?? 0);
            e.hp -= dmg;
            e.hitFlashTimer = 0.08;
            sound.playEnemyHit(e.hp <= 0);
            this.spawnBurst(pr.x, pr.y, 10, pr.color, '#ffffff');
            this.spawnFloatingText(e.x, e.y - 16, `Reflect ${dmg}`, '#c7d2fe');
            if (e.hp <= 0) {
              e.state = 'ko';
              e.koTimer = 0.3;
              e.hasToken = false;
              this.stats.monstersDefeated += 1;
              this.dropMonsterLoot(e);
              this.hudDirty = true;
            }
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private damagePlayer(amount: number, dirX: number, dirY: number): void {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    const armorDR = (this.armor.damageReduction ?? 0) + this.getRaceBonuses().defenseBonus;
    const reducedAmount = applyPlayerArmorReduction(amount, armorDR);
    this.hp = Math.max(0, this.hp - reducedAmount);
    this.invulnTimer = 0.68;
    this.hurtFlashTimer = 0.16;
    const len = Math.hypot(dirX, dirY) || 1;
    this.pvx += (dirX / len) * 165;
    this.pvy += (dirY / len) * 165;

    sound.playPlayerHurt();
    this.addTrauma(0.45);
    this.hitstopTimer = 0.04;
    this.spawnFloatingText(this.px, this.py - 18, `-${reducedAmount}`, '#f87171');
    this.spawnBurst(this.px, this.py, 10, '#ef4444', '#fca5a5');

    const unbreakableArmor = Boolean(this.settings.unbreakableGear);
    const prevArmorName = this.armor.name;
    const armorDur = consumeGearDurability(this.armor, 1, unbreakableArmor);
    if (armorDur.broke) {
      this.armor = { ...STARTER_ARMOR };
      this.maxHp = this.armor.maxHp || 100;
      this.hp = Math.min(this.hp, this.maxHp);
      this.showToast(`${prevArmorName} broke! Wearing Apprentice Tunic.`);
    } else {
      this.armor = armorDur.nextItem!;
      if (!unbreakableArmor && !this.armor.isCosmic && armorDur.remaining === 5) {
        this.showToast(`${this.armor.name} durability low (5 left)!`);
      }
    }
    this.saveToStorage();
    this.hudDirty = true;

    if (this.hp <= 0) {
      if (this.zone === 'space' || this.zone === 'spaceship') {
        this.triggerSpaceDeath();
        return;
      }
      this.lastDeathWasSpace = false;
      // Cave defeat: drop partial unbanked satchel ores, essences & gems, bank remainder, transition to gameover
      const { keptSatchel, lostCount } = applyCaveDefeat(this.satchel);
      const { nextStash } = bankSatchelToStash(this.stash, keptSatchel);
      const treasure = applyCaveTreasureDefeat(this.satchelEssences, this.satchelGems);
      this.stash = nextStash;
      this.satchel = EMPTY_INVENTORY();
      this.essences += treasure.keptEssences;
      this.gems = [...this.gems, ...treasure.keptGems];
      this.satchelEssences = 0;
      this.satchelGems = [];
      this.lastDeathLostOres = lostCount;
      this.phase = 'gameover';
      this.keysHeld.clear();
      this.mouseDown = false;
      this.saveToStorage();
      this.syncBodyState();
      this.pushHud(true);
    }
  }

  private isTileBlocked(tx: number, ty: number): boolean {
    if (this.zone === 'space') {
      return false; // Infinite open space!
    }
    if (this.zone === 'surface') {
      if (tx < 0 || ty < 0 || tx >= SURFACE_WIDTH || ty >= SURFACE_HEIGHT) return true;
      // Allow walking onto the cottage roof ladder & chimney so players can enter the Space Portal!
      if (tx >= 5 && tx <= 7 && ty >= 3 && ty <= 9) {
        return false;
      }
      const t = this.surfaceTiles[ty * SURFACE_WIDTH + tx];
      if (t === 3 || t === 4 || t === 5) return true;
      if (tx === ANVIL_TILE.x && ty === ANVIL_TILE.y) return true;
      if (tx === FURNACE_TILE.x && ty === FURNACE_TILE.y) return true;
      if (tx === RACE_ALTAR_TILE.x && ty === RACE_ALTAR_TILE.y) return true;
      if (tx === SIGNPOST_TILE.x && ty === SIGNPOST_TILE.y) return true;
      return false;
    }
    if (!this.caveGrid) return true;
    if (tx < 0 || ty < 0 || tx >= this.caveGrid.width || ty >= this.caveGrid.height) return true;
    return this.caveGrid.tiles[ty * this.caveGrid.width + tx] === 1;
  }

  private isPointBlocked(x: number, y: number): boolean {
    return this.isTileBlocked(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
  }

  private moveCircleWithCollisions(dx: number, dy: number): void {
    const r = this.pRadius;
    const tryMove = (nx: number, ny: number): boolean => {
      if (this.zone !== 'space') {
        const minTx = Math.floor((nx - r) / TILE_SIZE);
        const maxTx = Math.floor((nx + r) / TILE_SIZE);
        const minTy = Math.floor((ny - r) / TILE_SIZE);
        const maxTy = Math.floor((ny + r) / TILE_SIZE);
        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            if (this.isTileBlocked(tx, ty)) return false;
          }
        }
      }
      if (this.zone === 'cave' || this.zone === 'space') {
        for (const ore of this.ores) {
          const meta = this.spaceAsteroidMeta.get(ore.id);
          const colR = meta ? meta.radius * 0.72 : 11;
          if (Math.hypot(nx - ore.x, ny - ore.y) < r + colR) return false;
        }
      }
      return true;
    };

    if (tryMove(this.px + dx, this.py)) {
      this.px += dx;
    }
    if (tryMove(this.px, this.py + dy)) {
      this.py += dy;
    }
  }

  private moveEnemyWithCollisions(e: Enemy, dx: number, dy: number): void {
    const r = e.radius * 0.8;
    const tryMove = (nx: number, ny: number): boolean => {
      const minTx = Math.floor((nx - r) / TILE_SIZE);
      const maxTx = Math.floor((nx + r) / TILE_SIZE);
      const minTy = Math.floor((ny - r) / TILE_SIZE);
      const maxTy = Math.floor((ny + r) / TILE_SIZE);
      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (this.isTileBlocked(tx, ty)) return false;
        }
      }
      return true;
    };

    if (tryMove(e.x + dx, e.y)) {
      e.x += dx;
    } else {
      e.vx *= -0.4;
    }
    if (tryMove(e.x, e.y + dy)) {
      e.y += dy;
    } else {
      e.vy *= -0.4;
    }
  }

  // Pooled particle & floating text helpers
  private spawnBurst(x: number, y: number, count: number, colorA: string, colorB: string): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 110;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 20;
      p.size = 2 + Math.floor(Math.random() * 2);
      p.color = i % 2 === 0 ? colorA : colorB;
      p.maxLife = 0.25 + Math.random() * 0.28;
      p.life = p.maxLife;
      p.gravity = 190;
    }
  }

  private spawnEmber(x: number, y: number): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = (Math.random() - 0.5) * 14;
    p.vy = -22 - Math.random() * 22;
    p.size = 2;
    p.color = Math.random() < 0.5 ? '#f97316' : '#fde047';
    p.maxLife = 0.65 + Math.random() * 0.45;
    p.life = p.maxLife;
    p.gravity = -12;
  }

  private spawnFirefly(x: number, y: number): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = (Math.random() - 0.5) * 16;
    p.vy = -8 + (Math.random() - 0.5) * 12;
    p.size = 2;
    p.color = '#bef264';
    p.maxLife = 1.2 + Math.random() * 0.9;
    p.life = p.maxLife;
    p.gravity = 0;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    const ft = this.floatTexts[this.floatCursor];
    this.floatCursor = (this.floatCursor + 1) % FLOAT_TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -28;
    ft.text = text;
    ft.color = color;
    ft.maxLife = 0.85;
    ft.life = ft.maxLife;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const ft = this.floatTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private addTrauma(amount: number): void {
    if (!this.settings.screenShake) {
      this.trauma = 0;
      return;
    }
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 2.6;
    this.hudDirty = true;
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Rendering
  private render(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0e0c12';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shake = this.trauma * this.trauma * 7;
    const sx = (Math.random() * 2 - 1) * shake;
    const sy = (Math.random() * 2 - 1) * shake;

    ctx.save();
    const offsetX = Math.round(this.viewW / 2 - (this.camX + sx) * this.zoom);
    const offsetY = Math.round(this.viewH / 2 - (this.camY + sy) * this.zoom);
    ctx.translate(offsetX, offsetY);
    ctx.scale(this.zoom, this.zoom);

    if (this.zone === 'surface') {
      this.renderSurface(ctx);
    } else if (this.zone === 'space') {
      this.renderSpace(ctx);
    } else if (this.zone === 'spaceship') {
      this.renderSpaceship(ctx);
    } else if (this.zone === 'dungeon') {
      this.renderSecretDungeon(ctx);
    } else {
      this.renderCave(ctx);
    }

    // Draw player (unless hidden? Keep player idling on title screen in the smithy!)
    this.renderPlayer(ctx);

    // Draw combat projectiles & FX across ALL zones (fixes invisible star fragments in caves
    // and invisible thrown daggers / blink trails / lightning arcs in Space, Spaceship & Sanctum!)
    this.renderCombatFx(ctx);

    // Draw particles
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Draw floating combat/loot numbers
    ctx.font = 'bold 8px Silkscreen, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < FLOAT_TEXT_POOL_SIZE; i++) {
      const ft = this.floatTexts[i];
      if (!ft.active) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, (ft.life / ft.maxLife) * 1.4));
      ctx.fillStyle = '#120d10';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Lighting overlay for cave atmosphere
    if (this.zone === 'cave') {
      this.renderCaveLighting(ctx, offsetX, offsetY);
    }

    // Falling snow overlay when SANTA Christmas theme is active
    if (this.settings.santaTheme) {
      ctx.save();
      for (const fl of this.snowFlakes) {
        const fx = ((fl.x + this.elapsed * fl.drift) % 1) * this.viewW;
        const fy = ((fl.y + this.elapsed * fl.spd) % 1) * this.viewH;
        const sway = Math.sin(this.elapsed * 2 + fl.x * 18) * 10;
        ctx.fillStyle = fl.r >= 3 ? 'rgba(255,255,255,0.85)' : 'rgba(224,242,254,0.72)';
        ctx.fillRect(Math.round(fx + sway), Math.round(fy), fl.r, fl.r);
      }
      ctx.restore();
    }

    // Subtle critical HP red peripheral vignette
    if (this.phase === 'playing' && this.hp > 0 && this.hp <= this.maxHp * 0.3) {
      const pulse = 0.14 + Math.sin(this.elapsed * 6) * 0.06;
      const grad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        this.viewH * 0.28,
        this.viewW / 2,
        this.viewH / 2,
        this.viewW * 0.65,
      );
      grad.addColorStop(0, 'rgba(185,28,28,0)');
      grad.addColorStop(1, `rgba(185,28,28,${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private rebuildMapCache(): void {
    this.mapCacheDirty = false;
    const santa = Boolean(this.settings.santaTheme);
    if (this.zone === 'surface') {
      this.mapCacheCanvas.width = SURFACE_WIDTH * TILE_SIZE;
      this.mapCacheCanvas.height = SURFACE_HEIGHT * TILE_SIZE;
      const mctx = this.mapCacheCtx;
      mctx.imageSmoothingEnabled = false;

      // Ground tiles
      for (let y = 0; y < SURFACE_HEIGHT; y++) {
        for (let x = 0; x < SURFACE_WIDTH; x++) {
          const t = this.surfaceTiles[y * SURFACE_WIDTH + x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          const checker = (x + y) % 2 === 0;

          if (t === 0) {
            mctx.fillStyle = santa
              ? checker ? '#e2eef8' : '#d5e6f4'
              : checker ? '#2f5e3b' : '#2b5636';
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if ((x * 7 + y * 13) % 7 === 0) {
              mctx.fillStyle = santa ? '#f8fafc' : '#3d774b';
              mctx.fillRect(px + 6, py + 10, 4, 2);
              mctx.fillRect(px + 20, py + 22, 4, 2);
            }
          } else if (t === 1) {
            mctx.fillStyle = santa
              ? checker ? '#8fa3b5' : '#8094a8'
              : checker ? '#4e484c' : '#454044';
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            mctx.fillStyle = santa ? '#64748b' : '#332f33';
            mctx.fillRect(px, py + TILE_SIZE - 2, TILE_SIZE, 2);
            mctx.fillRect(px + TILE_SIZE - 2, py, 2, TILE_SIZE);
            mctx.fillStyle = santa ? '#f1f5f9' : '#5f595e';
            mctx.fillRect(px + 4, py + 4, 8, 6);
          } else if (t === 2) {
            mctx.fillStyle = santa
              ? checker ? '#cbd5e1' : '#b8c7d9'
              : checker ? '#75563c' : '#6b4d35';
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            mctx.fillStyle = santa ? '#f8fafc' : '#8b684a';
            mctx.fillRect(px + 7, py + 8, 6, 4);
            mctx.fillRect(px + 18, py + 19, 6, 4);
          } else if (t === 3) {
            mctx.fillStyle = santa ? '#1d4034' : '#1e3928';
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            mctx.fillStyle = santa ? '#f1f5f9' : '#284c35';
            mctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          } else if (t === 4) {
            mctx.fillStyle = '#3b2c25';
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          } else if (t === 5) {
            mctx.fillStyle = '#3b2618';
            mctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            mctx.fillStyle = '#523420';
            mctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            mctx.fillStyle = santa ? '#e2e8f0' : '#4ade80';
            mctx.fillRect(px + 10, py + 10, 12, 10);
            mctx.fillStyle = santa ? '#ef4444' : '#16a34a';
            mctx.fillRect(px + 12, py + 12, 8, 6);
          }
        }
      }

      // Blacksmith's Cottage
      const cx = 5 * TILE_SIZE;
      const cy = 4 * TILE_SIZE;
      const cw = 8 * TILE_SIZE;
      const ch = 5 * TILE_SIZE;
      mctx.fillStyle = santa ? '#991b1b' : '#5b3025';
      mctx.fillRect(cx - 6, cy, cw + 12, 82);
      mctx.fillStyle = santa ? '#b91c1c' : '#733e2f';
      for (let rx = cx; rx < cx + cw; rx += 16) {
        mctx.fillRect(rx, cy + 10, 12, 62);
      }
      if (santa) {
        // Thick snow cap & festive string lights along eaves
        mctx.fillStyle = '#f8fafc';
        mctx.fillRect(cx - 8, cy - 2, cw + 16, 14);
        mctx.fillRect(cx - 6, cy + 72, cw + 12, 10);
        const lightCols = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
        for (let lx = cx + 6; lx < cx + cw - 6; lx += 16) {
          mctx.fillStyle = lightCols[Math.floor(lx / 16) % lightCols.length];
          mctx.fillRect(lx, cy + 82, 6, 6);
        }
      }
      mctx.fillStyle = '#57534e';
      mctx.fillRect(cx + 28, cy - 14, 24, 34);
      // Wooden roof ladder leading up to the chimney (walkable access to Space Portal!)
      mctx.fillStyle = '#5c3a21';
      mctx.fillRect(cx + 31, cy + 20, 3, 134);
      mctx.fillRect(cx + 46, cy + 20, 3, 134);
      mctx.fillStyle = '#a16207';
      for (let ly = cy + 28; ly < cy + 150; ly += 14) {
        mctx.fillRect(cx + 31, ly, 18, 3);
      }
      if (santa) {
        mctx.fillStyle = '#f8fafc';
        mctx.fillRect(cx + 26, cy - 16, 28, 6);
      }
      mctx.fillStyle = '#c2a684';
      mctx.fillRect(cx, cy + 82, cw, ch - 82);
      mctx.fillStyle = '#4e3528';
      mctx.fillRect(cx, cy + 82, cw, 6);
      mctx.fillRect(cx, cy + 82, 8, ch - 82);
      mctx.fillRect(cx + cw - 8, cy + 82, 8, ch - 82);
      mctx.fillStyle = '#3e271d';
      mctx.fillRect(cx + 108, cy + 104, 34, 56);
      if (santa) {
        // Wreath on cottage door
        mctx.fillStyle = '#16a34a';
        mctx.fillRect(cx + 118, cy + 118, 14, 14);
        mctx.fillStyle = '#3e271d';
        mctx.fillRect(cx + 122, cy + 122, 6, 6);
        mctx.fillStyle = '#ef4444';
        mctx.fillRect(cx + 123, cy + 116, 4, 4);
      }
      mctx.fillStyle = '#fbbf24';
      mctx.fillRect(cx + 36, cy + 102, 32, 26);
      mctx.fillStyle = '#4e3528';
      mctx.fillRect(cx + 50, cy + 102, 4, 26);
      mctx.fillRect(cx + 36, cy + 113, 32, 4);

      // Flowers (tucked under snow dust in winter)
      if (!santa) {
        for (const fl of this.surfaceFlowers) {
          mctx.drawImage(getFlowerSprite(fl.v), fl.x * TILE_SIZE, fl.y * TILE_SIZE, 28, 28);
        }
      }

      // Anvil & Hearth Bench
      mctx.drawImage(
        getAnvilSprite(),
        ANVIL_TILE.x * TILE_SIZE,
        ANVIL_TILE.y * TILE_SIZE,
        TILE_SIZE,
        TILE_SIZE,
      );
      mctx.fillStyle = '#6b4226';
      mctx.fillRect(HEARTH_TILE.x * TILE_SIZE + 4, HEARTH_TILE.y * TILE_SIZE + 10, 24, 14);
      mctx.fillStyle = '#4ade80';
      mctx.fillRect(HEARTH_TILE.x * TILE_SIZE + 13, HEARTH_TILE.y * TILE_SIZE + 4, 6, 6);

      // Secret Cave Entrance Archway
      const cmx = CAVE_MOUTH_TILE.x * TILE_SIZE;
      const cmy = CAVE_MOUTH_TILE.y * TILE_SIZE;
      mctx.fillStyle = '#3f3f46';
      mctx.fillRect(cmx - 12, cmy - 20, 56, 52);
      mctx.fillStyle = '#52525b';
      mctx.fillRect(cmx - 8, cmy - 16, 48, 44);
      mctx.fillStyle = santa ? '#f8fafc' : '#365314';
      mctx.fillRect(cmx - 12, cmy - 20, 56, 8);
      mctx.fillRect(cmx - 8, cmy - 12, 8, 12);
      mctx.fillRect(cmx + 32, cmy - 12, 10, 14);
      mctx.fillStyle = '#09070d';
      mctx.fillRect(cmx + 2, cmy - 2, 28, 34);
      mctx.fillStyle = '#fbbf24';
      mctx.fillRect(cmx - 10, cmy + 6, 6, 8);

      // Garden Trees (Decorated Christmas Pines in SANTA theme!)
      for (const tr of this.surfaceTrees) {
        const tx = tr.x * TILE_SIZE;
        const ty = tr.y * TILE_SIZE;
        mctx.fillStyle = '#5c3a21';
        mctx.fillRect(tx + 12, ty + 16, 8, 16);
        if (santa) {
          mctx.fillStyle = '#14532d';
          mctx.fillRect(tx + 2, ty + 6, 28, 12);
          mctx.fillStyle = '#166534';
          mctx.fillRect(tx + 6, ty - 2, 20, 10);
          mctx.fillStyle = '#15803d';
          mctx.fillRect(tx + 10, ty - 10, 12, 10);
          // Snow drifts on boughs
          mctx.fillStyle = '#f8fafc';
          mctx.fillRect(tx + 3, ty + 6, 8, 3);
          mctx.fillRect(tx + 19, ty + 6, 8, 3);
          mctx.fillRect(tx + 8, ty - 2, 6, 3);
          // Ornaments & golden star topper
          mctx.fillStyle = '#ef4444';
          mctx.fillRect(tx + 8, ty + 11, 4, 4);
          mctx.fillStyle = '#38bdf8';
          mctx.fillRect(tx + 20, ty + 10, 4, 4);
          mctx.fillStyle = '#e879f9';
          mctx.fillRect(tx + 14, ty + 2, 4, 4);
          mctx.fillStyle = '#facc15';
          mctx.fillRect(tx + 13, ty - 14, 6, 6);
        } else {
          mctx.fillStyle = '#166534';
          mctx.fillRect(tx + 2, ty - 4, 28, 22);
          mctx.fillStyle = '#22c55e';
          mctx.fillRect(tx + 6, ty - 8, 20, 14);
          mctx.fillStyle = '#ef4444';
          mctx.fillRect(tx + 10, ty + 2, 4, 4);
          mctx.fillRect(tx + 20, ty + 6, 4, 4);
        }
      }

      // Labels
      mctx.font = 'bold 7px Silkscreen, monospace';
      mctx.textAlign = 'center';
      mctx.fillStyle = santa ? '#dc2626' : '#fdba74';
      mctx.fillText('FURNACE', FURNACE_TILE.x * TILE_SIZE + 16, FURNACE_TILE.y * TILE_SIZE - 2);
      mctx.fillStyle = santa ? '#0f172a' : '#fef3c7';
      mctx.fillText('ANVIL', ANVIL_TILE.x * TILE_SIZE + 16, ANVIL_TILE.y * TILE_SIZE - 2);
      mctx.fillStyle = santa ? '#1e3a8a' : '#bae6fd';
      mctx.fillText('SECRET CAVE', CAVE_MOUTH_TILE.x * TILE_SIZE + 16, CAVE_MOUTH_TILE.y * TILE_SIZE - 24);
    } else if (this.caveGrid) {
      const { width, height, tiles } = this.caveGrid;
      this.mapCacheCanvas.width = width * TILE_SIZE;
      this.mapCacheCanvas.height = height * TILE_SIZE;
      const mctx = this.mapCacheCtx;
      mctx.imageSmoothingEnabled = false;
      const biome = getBiomeForDepth(this.depth);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const t = tiles[y * width + x];
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          const checker = (x + y) % 2 === 0;

          if (t === 1) {
            mctx.fillStyle = santa ? '#334155' : biome.wallTop;
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if ((x * 13 + y * 7) % 5 === 0) {
              mctx.fillStyle = santa ? '#475569' : biome.wallSide;
              mctx.fillRect(px + 6, py + 6, 5, 4);
              mctx.fillRect(px + 18, py + 18, 4, 3);
            }
            if (y + 1 < height && tiles[(y + 1) * width + x] !== 1) {
              mctx.fillStyle = santa ? '#64748b' : biome.wallSide;
              mctx.fillRect(px, py + TILE_SIZE - 10, TILE_SIZE, 10);
              if (santa) {
                // Snowy cave ledge cap
                mctx.fillStyle = '#f1f5f9';
                mctx.fillRect(px, py + TILE_SIZE - 11, TILE_SIZE, 4);
              }
            }
          } else {
            mctx.fillStyle = santa
              ? checker ? '#cbd5e1' : '#bccad9'
              : checker ? biome.floorPrimary : biome.floorSecondary;
            mctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if ((x * 11 + y * 5) % 17 === 0) {
              mctx.fillStyle = santa ? '#f8fafc' : biome.wallSide;
              mctx.fillRect(px + 12, py + 14, 5, 3);
            }
            if (t === 2) {
              mctx.drawImage(getExitLadderSprite(), px, py, TILE_SIZE, TILE_SIZE);
            } else if (t === 3) {
              mctx.drawImage(getStairsDownSprite(), px, py, TILE_SIZE, TILE_SIZE);
            }
          }
        }
      }
    }
  }

  private renderSurface(ctx: CanvasRenderingContext2D): void {
    if (this.mapCacheDirty) {
      this.rebuildMapCache();
    }
    ctx.drawImage(this.mapCacheCanvas, 0, 0);

    // Swirling Chimney Space Portal when wearing any Cosmic or Celestial gear!
    if (hasAnyCosmicGearEquipped(this.weapon, this.pickaxe, this.armor)) {
      const px = CHIMNEY_WORLD_POS.x;
      const py = CHIMNEY_WORLD_POS.y;
      const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.1;
      ctx.save();
      ctx.translate(px, py);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 30 * pulse);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.78)');
      grad.addColorStop(0.7, 'rgba(168, 85, 247, 0.55)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 * pulse, this.elapsed * 4, this.elapsed * 4 + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 13 * pulse, -this.elapsed * 5, -this.elapsed * 5 + Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    }

    // Animated Forge Furnace & Depth Signpost
    const furnaceFrame: 0 | 1 = Math.floor(this.elapsed * 6) % 2 === 0 ? 0 : 1;
    ctx.drawImage(
      getFurnaceSprite(furnaceFrame),
      FURNACE_TILE.x * TILE_SIZE,
      FURNACE_TILE.y * TILE_SIZE,
      TILE_SIZE,
      TILE_SIZE,
    );
    ctx.fillStyle = 'rgba(249, 115, 22, 0.22)';
    ctx.beginPath();
    ctx.arc(
      FURNACE_TILE.x * TILE_SIZE + 16,
      FURNACE_TILE.y * TILE_SIZE + 18,
      36 + Math.sin(this.elapsed * 8) * 3,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Glowing Race Altar Shrine on the courtyard (change / roll races for 50 essences!)
    const rax = RACE_ALTAR_TILE.x * TILE_SIZE;
    const ray = RACE_ALTAR_TILE.y * TILE_SIZE;
    const rPulse = 0.8 + Math.sin(this.elapsed * 4.5) * 0.2;
    const rGlow = ctx.createRadialGradient(rax + 16, ray + 14, 2, rax + 16, ray + 14, 28 * rPulse);
    rGlow.addColorStop(0, 'rgba(244, 63, 94, 0.45)');
    rGlow.addColorStop(0.55, 'rgba(192, 132, 252, 0.26)');
    rGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rGlow;
    ctx.beginPath();
    ctx.arc(rax + 16, ray + 14, 28 * rPulse, 0, Math.PI * 2);
    ctx.fill();
    // Stone pedestal & floating crystal
    ctx.fillStyle = '#1e1b2e';
    ctx.fillRect(rax + 5, ray + 14, 22, 14);
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(rax + 7, ray + 16, 18, 10);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(rax + 4, ray + 12, 24, 3);
    const bob = Math.sin(this.elapsed * 5) * 2.5;
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(rax + 16, ray + 1 + bob);
    ctx.lineTo(rax + 21, ray + 7 + bob);
    ctx.lineTo(rax + 16, ray + 12 + bob);
    ctx.lineTo(rax + 11, ray + 7 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(rax + 14, ray + 4 + bob, 3, 3);
    ctx.font = 'bold 6px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fecdd3';
    ctx.fillText('RACES', rax + 16, ray - 2);

    // Depth Signpost near Cave
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(SIGNPOST_TILE.x * TILE_SIZE + 13, SIGNPOST_TILE.y * TILE_SIZE + 12, 6, 18);
    ctx.fillStyle = '#92613a';
    ctx.fillRect(SIGNPOST_TILE.x * TILE_SIZE + 4, SIGNPOST_TILE.y * TILE_SIZE + 4, 24, 12);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 7px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`D${this.entryDepth}`, SIGNPOST_TILE.x * TILE_SIZE + 16, SIGNPOST_TILE.y * TILE_SIZE + 13);

    // Crashed Cosmic Meteor Gear stabbed into courtyard ground
    for (const drop of this.landedCosmicPickups) {
      const pulse = 0.8 + Math.sin(this.elapsed * 5 + drop.id) * 0.2;
      ctx.save();
      ctx.translate(Math.round(drop.x), Math.round(drop.y));

      // Impact crater & cosmic scorch glow
      ctx.fillStyle = 'rgba(88, 28, 135, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.7 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 5, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Stabbed Cosmic weapon / pickaxe / armor tilted in the soil
      ctx.save();
      ctx.rotate(-0.32);
      if (drop.item.category === 'weapon') {
        ctx.fillStyle = drop.item.color;
        ctx.fillRect(-2, -16, 4, 18);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-1, -15, 2, 16);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-6, -15, 12, 3);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -21, 4, 6);
      } else if (drop.item.category === 'pickaxe') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-1.5, -18, 3, 20);
        ctx.fillStyle = drop.item.color;
        ctx.fillRect(-10, -14, 20, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-11, -13, 4, 4);
        ctx.fillRect(7, -13, 4, 4);
      } else {
        ctx.fillStyle = drop.item.color;
        ctx.fillRect(-9, -12, 18, 15);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-6, -9, 12, 4);
      }
      ctx.restore();

      // Orbiting star sparkles & label
      for (let s = 0; s < 3; s++) {
        const ang = this.elapsed * 2.6 + s * ((Math.PI * 2) / 3);
        const sx = Math.cos(ang) * 14;
        const sy = Math.sin(ang) * 7 - 6;
        ctx.fillStyle = s % 2 === 0 ? '#e879f9' : '#7dd3fc';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
      ctx.font = 'bold 6px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e879f9';
      ctx.fillText('COSMIC METEOR!', 0, -24);
      ctx.restore();
    }

    // Wooden Garden Fence (where quirky neighbors peek over!)
    const fenceX = 15 * TILE_SIZE;
    const fenceY = 7 * TILE_SIZE + 8;
    const fenceW = 7 * TILE_SIZE;
    const santa = Boolean(this.settings.santaTheme);
    const fenceRailCol = santa ? '#92613a' : '#7c4d2b';
    const fencePostCol = santa ? '#6b4226' : '#5c3a21';
    // Render peeking neighbor right behind the fence rail!
    if (this.activeNeighbor) {
      const n = this.activeNeighbor;
      const spot = this.getNeighborSpot();
      const bob = Math.sin(this.elapsed * 3.8) * 1.6;
      const nx = Math.round(spot.x);
      const ny = Math.round(spot.y + bob);
      ctx.save();
      ctx.translate(nx, ny);
      // Shoulders / shirt peeking up
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-10, -2, 20, 12);
      ctx.fillStyle = n.shirtColor;
      ctx.fillRect(-8, 0, 16, 10);
      // Head
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-8, -16, 16, 16);
      ctx.fillStyle = n.skinColor;
      ctx.fillRect(-6, -14, 12, 12);
      // Eyes looking toward player
      const lookX = Math.max(-1, Math.min(1, Math.round((this.px - spot.x) / 60)));
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-4 + lookX, -9, 2, 3);
      ctx.fillRect(2 + lookX, -9, 2, 3);
      // Eyebrows / grin
      ctx.fillRect(-2, -4, 4, 1.5);
      // Hat (or Santa hat in SANTA mode!)
      if (santa) {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-7, -21, 14, 6);
        ctx.fillRect(-4, -24, 8, 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-8, -16, 16, 3);
        ctx.fillRect(3, -24, 4, 4);
      } else {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(-9, -18, 18, 5);
        ctx.fillStyle = n.hatColor;
        ctx.fillRect(-8, -17, 16, 4);
        ctx.fillRect(-5, -22, 10, 6);
      }
      // Bobbing speech bubble indicator
      const bubbleY = -36 + Math.sin(this.elapsed * 5.2) * 2;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-10, bubbleY - 8, 20, 13);
      ctx.strokeRect(-10, bubbleY - 8, 20, 13);
      ctx.fillRect(-2, bubbleY + 5, 4, 3);
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 9px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, bubbleY + 2);
      ctx.restore();
    }

    // Fence posts & horizontal rails in front of peeking neighbor
    ctx.fillStyle = fenceRailCol;
    ctx.fillRect(fenceX, fenceY + 6, fenceW, 4);
    ctx.fillRect(fenceX, fenceY + 14, fenceW, 4);
    for (let px = fenceX; px <= fenceX + fenceW; px += 24) {
      ctx.fillStyle = '#1c120d';
      ctx.fillRect(px - 4, fenceY - 2, 8, 24);
      ctx.fillStyle = fencePostCol;
      ctx.fillRect(px - 3, fenceY - 1, 6, 22);
      if (santa) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px - 4, fenceY - 3, 8, 3);
      }
    }
    if (this.activeNeighbor) {
      const spot = this.getNeighborSpot();
      // Cute gripping hands resting on top of the fence rail!
      ctx.fillStyle = '#18181b';
      ctx.fillRect(spot.x - 12, fenceY + 3, 6, 6);
      ctx.fillRect(spot.x + 6, fenceY + 3, 6, 6);
      ctx.fillStyle = this.activeNeighbor.skinColor;
      ctx.fillRect(spot.x - 11, fenceY + 4, 4, 4);
      ctx.fillRect(spot.x + 7, fenceY + 4, 4, 4);
    }
  }

  private renderSpaceBackdrop(ctx: CanvasRenderingContext2D): void {
    this.initSpaceStars();
    const halfW = this.viewW / (2 * this.zoom) + 60;
    const halfH = this.viewH / (2 * this.zoom) + 60;
    ctx.fillStyle = '#04030e';
    ctx.fillRect(this.camX - halfW, this.camY - halfH, halfW * 2, halfH * 2);

    // Soft parallax nebula wash
    const neb = ctx.createRadialGradient(
      this.camX - Math.sin(this.elapsed * 0.08) * 60,
      this.camY - 40,
      40,
      this.camX,
      this.camY,
      Math.max(halfW, halfH) * 1.05,
    );
    neb.addColorStop(0, 'rgba(88, 28, 135, 0.28)');
    neb.addColorStop(0.5, 'rgba(14, 116, 144, 0.14)');
    neb.addColorStop(1, 'rgba(4, 3, 14, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(this.camX - halfW, this.camY - halfH, halfW * 2, halfH * 2);

    // Parallax stars tiling smoothly across infinite space
    const spanW = halfW * 2;
    const spanH = halfH * 2;
    for (const st of this.spaceStarSeeds) {
      const px = this.camX - halfW + ((((st.x * 1600 - this.camX * 0.18) % spanW) + spanW) % spanW);
      const py = this.camY - halfH + ((((st.y * 1200 - this.camY * 0.18) % spanH) + spanH) % spanH);
      ctx.globalAlpha = 0.45 + Math.sin(this.elapsed * 2.5 + st.p) * 0.35;
      ctx.fillStyle = st.c;
      ctx.fillRect(Math.round(px), Math.round(py), st.s, st.s);
    }
    ctx.globalAlpha = 1;
  }

  private renderSpaceEntities(ctx: CanvasRenderingContext2D): void {
    // Pickups
    for (const p of this.pickups) {
      const bob = Math.sin(this.elapsed * 5 + p.id) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 6, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      if (p.kind === 'gem' && p.gemType) {
        const gd = GEMS[p.gemType];
        ctx.fillStyle = gd.color;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.z - 6 + bob);
        ctx.lineTo(p.x + 6, p.y - p.z + bob);
        ctx.lineTo(p.x, p.y - p.z + 6 + bob);
        ctx.lineTo(p.x - 6, p.y - p.z + bob);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = gd.highlight;
        ctx.fillRect(p.x - 2, p.y - p.z - 3 + bob, 3, 3);
      } else if (p.kind === 'essence') {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(p.x, p.y - p.z + bob, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const def = ORES[p.oreId];
        ctx.fillStyle = def.color;
        ctx.fillRect(p.x - 5, p.y - p.z - 5 + bob, 10, 10);
        ctx.fillStyle = def.highlight;
        ctx.fillRect(p.x - 3, p.y - p.z - 3 + bob, 4, 4);
      }
    }

    // Space alien monsters & Nebula Warden
    for (const e of this.enemies) {
      const frame: 0 | 1 = Math.floor(this.elapsed * 5 + e.id) % 2 === 0 ? 0 : 1;
      const sprite = getEnemySprite(e.kind, frame);
      const size = e.isBoss ? 52 : 30;
      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y));
      if (e.state === 'ko') {
        ctx.globalAlpha = Math.max(0, e.koTimer / 0.3);
        ctx.rotate((1 - e.koTimer / 0.3) * 1.2 * e.facing);
      }
      if (e.isBoss && e.state !== 'ko') {
        const pulse = 1 + Math.sin(this.elapsed * 6) * 0.08;
        ctx.strokeStyle = 'rgba(103,232,249,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.scale(e.facing, 1);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      if (e.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(-size / 2 + 2, -size / 2 + 2, size - 4, size - 4);
      }
      if (this.settings.santaTheme) {
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-7, -size / 2 + 4);
        ctx.lineTo(7, -size / 2 + 4);
        ctx.lineTo(2, -size / 2 - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-8, -size / 2 + 2, 16, 3);
      }
      ctx.restore();
      if (e.state !== 'ko' && (e.hp < e.maxHp || e.isBoss)) {
        const w = e.isBoss ? 44 : 24;
        ctx.fillStyle = '#09090b';
        ctx.fillRect(e.x - w / 2, e.y - size / 2 - 6, w, 4);
        ctx.fillStyle = e.isBoss ? '#67e8f9' : '#f43f5e';
        ctx.fillRect(e.x - w / 2 + 1, e.y - size / 2 - 5, Math.max(0, (w - 2) * (e.hp / e.maxHp)), 2);
      }
    }

    // Enemy projectiles
    for (const pr of this.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderCombatFx(ctx: CanvasRenderingContext2D): void {
    // Chain Lightning Arcs from Topaz weapons (visible in ALL zones)
    for (const arc of this.lightningArcs) {
      const alpha = Math.max(0, Math.min(1, arc.life / arc.maxLife));
      const midX = (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 14;
      const midY = (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 14;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo(midX, midY);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Katana / Master Blink Slash afterimage line (visible in ALL zones)
    for (const fx of this.blinkSlashFx) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.beginPath();
      ctx.moveTo(fx.x1, fx.y1);
      ctx.lineTo(fx.x2, fx.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Thrown Boomerang Daggers (visible in ALL zones!)
    for (const dg of this.boomerangDaggers) {
      ctx.save();
      ctx.translate(Math.round(dg.x), Math.round(dg.y));
      ctx.rotate(dg.rotation);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-9, -3, 18, 6);
      ctx.fillStyle = dg.isCosmic ? '#e879f9' : dg.color;
      ctx.fillRect(-6, -2, 12, 4);
      ctx.fillStyle = dg.accentColor;
      ctx.fillRect(4, -1.5, 5, 3);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-8, -1.5, 4, 3);
      ctx.restore();
    }

    // Amethyst / Beta Amethyst exploded star fragments (visible in ALL zones!)
    for (const sh of this.amethystShrapnels) {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.atan2(sh.vy, sh.vx));
      if (sh.glowing) {
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = '#0f0720';
      ctx.beginPath();
      ctx.moveTo(7.5, 0);
      ctx.lineTo(-5, -4);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.lineTo(-4, -3.2);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private renderSpace(ctx: CanvasRenderingContext2D): void {
    this.renderSpaceBackdrop(ctx);

    // Return Earth portal beacon at (0,0)
    const pPulse = 1 + Math.sin(this.elapsed * 4.5) * 0.08;
    const beacon = ctx.createRadialGradient(0, 0, 4, 0, 0, 44 * pPulse);
    beacon.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
    beacon.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
    beacon.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * pPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pPulse, this.elapsed * 2, this.elapsed * 2 + Math.PI * 1.5);
    ctx.stroke();

    // Alien Spaceships floating as enterable mini-dungeon docks
    for (const s of this.spaceShips) {
      const done = this.spaceClearedShipKeys.has(s.key);
      ctx.save();
      ctx.translate(s.x, s.y + Math.sin(this.elapsed * 2 + s.seed) * 4);
      // Tractor beam
      const beam = ctx.createLinearGradient(0, 8, 0, 48);
      beam.addColorStop(0, done ? 'rgba(74,222,128,0.22)' : 'rgba(56,189,248,0.34)');
      beam.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.lineTo(18, 12);
      ctx.lineTo(30, 48);
      ctx.lineTo(-30, 48);
      ctx.closePath();
      ctx.fill();
      // Saucer dome & hull
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, 2, 46, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = done ? '#334155' : '#475569';
      ctx.beginPath();
      ctx.ellipse(0, 0, 42, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = done ? '#4ade80' : '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(0, -10, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-10, -15, 8, 3);
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = (Math.floor(this.elapsed * 6) + i) % 2 === 0 ? '#fde047' : '#e879f9';
        ctx.fillRect(i * 11 - 2, 6, 4, 3);
      }
      ctx.restore();
    }

    // Floating Celestial thrown-out gear relics
    for (const rel of this.spaceRelics) {
      const bob = Math.sin(this.elapsed * 4) * 4;
      ctx.save();
      ctx.translate(rel.x, rel.y + bob);
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      rg.addColorStop(0, 'rgba(254, 249, 195, 0.9)');
      rg.addColorStop(0.5, 'rgba(103, 232, 249, 0.55)');
      rg.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rel.item.color;
      ctx.fillRect(-5, -14, 10, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -12, 4, 18);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-9, 2, 18, 4);
      ctx.restore();
    }

    // Floating Asteroids (minable for normal, Space Variant, and Space-Exclusive ores!)
    for (const ore of this.ores) {
      const meta = this.spaceAsteroidMeta.get(ore.id);
      const r = meta?.radius ?? 20;
      const def = meta ? ORES[meta.oreId] : ORES.iron;
      const shake = ore.shakeTimer > 0 ? Math.sin(this.elapsed * 80) * 2.5 : 0;
      ctx.save();
      ctx.translate(ore.x + shake, ore.y);
      ctx.fillStyle = meta?.exclusive ? '#1e1b4b' : meta?.variant ? '#312e81' : '#334155';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + (meta?.seed ?? 0);
        const rr = r * (0.86 + ((i * 7 + (meta?.seed ?? 0)) % 5) * 0.05);
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = meta?.exclusive ? '#67e8f9' : meta?.variant ? '#c084fc' : '#64748b';
      ctx.lineWidth = meta?.exclusive ? 2.2 : 1.5;
      ctx.stroke();

      // Glowing ore crystal vein specks inside the asteroid
      ctx.fillStyle = ore.hitFlashTimer > 0 ? '#ffffff' : def.highlight;
      ctx.fillRect(-r * 0.35, -r * 0.25, 5, 4);
      ctx.fillRect(r * 0.15, r * 0.08, 4, 4);
      ctx.fillRect(-r * 0.08, r * 0.28, 3, 3);
      if (ore.hp < ore.maxHp) {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(-16, -r - 8, 32, 4);
        ctx.fillStyle = meta?.exclusive ? '#67e8f9' : '#38bdf8';
        ctx.fillRect(-15, -r - 7, Math.max(0, 30 * (ore.hp / ore.maxHp)), 2);
      }
      ctx.restore();
    }

    this.renderSpaceEntities(ctx);
  }

  private renderSpaceship(ctx: CanvasRenderingContext2D): void {
    this.renderSpaceBackdrop(ctx);
    const w = SPACESHIP_ROOM_COLS * TILE_SIZE;
    const h = SPACESHIP_ROOM_ROWS * TILE_SIZE;
    // Metallic sci-fi hull floor
    for (let y = 0; y < SPACESHIP_ROOM_ROWS; y++) {
      for (let x = 0; x < SPACESHIP_ROOM_COLS; x++) {
        const edge = x === 0 || y === 0 || x === SPACESHIP_ROOM_COLS - 1 || y === SPACESHIP_ROOM_ROWS - 1;
        ctx.fillStyle = edge ? '#0f172a' : (x + y) % 2 === 0 ? '#1e293b' : '#253147';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        if (edge) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }
    // Glowing airlock exit pad
    const ex = w / 2;
    const ey = (SPACESHIP_ROOM_ROWS - 2.2) * TILE_SIZE;
    ctx.fillStyle = 'rgba(34,211,238,0.28)';
    ctx.beginPath();
    ctx.arc(ex, ey, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 20, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle alien reactor ring in center
    ctx.strokeStyle = this.spaceshipCleared ? 'rgba(74,222,128,0.35)' : 'rgba(192,132,252,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
    ctx.stroke();

    this.renderSpaceEntities(ctx);
  }

  private renderSecretDungeon(ctx: CanvasRenderingContext2D): void {
    const cols = 22;
    const rows = 15;
    const w = cols * TILE_SIZE;
    const h = rows * TILE_SIZE;
    // Deep ancient stone sanctum floor & brick walls
    ctx.fillStyle = '#0c0814';
    ctx.fillRect(-160, -160, w + 320, h + 320);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const edge = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
        if (edge) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#272038' : '#1e182d';
          ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#4c3d6b';
          ctx.lineWidth = 1;
          ctx.strokeRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#312742' : '#292038';
          ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, 2);
        }
      }
    }
    // Glowing rune circle in center of sanctum
    const pulse = 0.25 + Math.sin(this.elapsed * 3.8) * 0.1;
    ctx.strokeStyle = this.dungeonCleared
      ? `rgba(74, 222, 128, ${(pulse + 0.2).toFixed(2)})`
      : `rgba(192, 132, 252, ${(pulse + 0.2).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 58, 0, Math.PI * 2);
    ctx.stroke();

    // Flickering wall torches
    const torchPositions = [
      [TILE_SIZE * 2, TILE_SIZE * 1.1],
      [w - TILE_SIZE * 2, TILE_SIZE * 1.1],
      [TILE_SIZE * 2, h - TILE_SIZE * 1.4],
      [w - TILE_SIZE * 2, h - TILE_SIZE * 1.4],
      [w / 2 - TILE_SIZE * 3, TILE_SIZE * 1.1],
      [w / 2 + TILE_SIZE * 3, TILE_SIZE * 1.1],
    ];
    for (let i = 0; i < torchPositions.length; i++) {
      const [tx, ty] = torchPositions[i];
      const f = 0.85 + Math.sin(this.elapsed * 9 + i * 1.7) * 0.15;
      const g = ctx.createRadialGradient(tx, ty, 2, tx, ty, 44 * f);
      g.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
      g.addColorStop(0.5, 'rgba(249, 115, 22, 0.14)');
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tx, ty, 44 * f, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 2, ty, 4, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 3, ty - 5, 6, 6);
    }

    // Glowing exit portal back to cave
    const ex = w / 2;
    const ey = (rows - 2.2) * TILE_SIZE;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.beginPath();
    ctx.arc(ex, ey, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, 18, 0, Math.PI * 2);
    ctx.stroke();

    this.renderSpaceEntities(ctx);
  }

  private renderCave(ctx: CanvasRenderingContext2D): void {
    if (!this.caveGrid) return;
    if (this.mapCacheDirty) {
      this.rebuildMapCache();
    }
    ctx.drawImage(this.mapCacheCanvas, 0, 0);

    // Visual floor-clear seal over descent stairs while monsters remain alive
    if (this.depth < MAX_CAVE_DEPTH) {
      const sx = this.caveGrid.ladderDownX * TILE_SIZE;
      const sy = this.caveGrid.ladderDownY * TILE_SIZE;
      const livingCount = countLivingEnemies(this.enemies);
      if (livingCount > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
        ctx.fillRect(sx + 2, sy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(sx + 3, sy + 8, TILE_SIZE - 6, 4);
        ctx.fillRect(sx + 3, sy + 20, TILE_SIZE - 6, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(sx + 4, sy + 9, TILE_SIZE - 8, 2);
        ctx.fillRect(sx + 4, sy + 21, TILE_SIZE - 8, 2);
        // Iron lock center
        ctx.fillStyle = '#18181b';
        ctx.fillRect(sx + 11, sy + 11, 10, 10);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(sx + 13, sy + 14, 6, 5);
        ctx.font = 'bold 6px Silkscreen, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecaca';
        ctx.fillText(`SEALED (${livingCount})`, sx + 16, sy - 3);
        ctx.restore();
      } else {
        const glow = 0.25 + Math.sin(this.elapsed * 5) * 0.12;
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${glow.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 1, sy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
        ctx.restore();
      }
    }

    // Glowing Secret Dungeon Door hidden inside the cave!
    if (
      this.caveGrid.secretDoorX !== undefined &&
      this.caveGrid.secretDoorY !== undefined
    ) {
      const dx = this.caveGrid.secretDoorX * TILE_SIZE;
      const dy = this.caveGrid.secretDoorY * TILE_SIZE;
      const cleared = this.clearedSecretDoorDepths.has(this.depth);
      const pulse = 0.72 + Math.sin(this.elapsed * 4.5) * 0.22;
      const grad = ctx.createRadialGradient(dx + 16, dy + 16, 2, dx + 16, dy + 16, 30 * pulse);
      grad.addColorStop(0, cleared ? 'rgba(74,222,128,0.42)' : 'rgba(192,132,252,0.58)');
      grad.addColorStop(0.55, cleared ? 'rgba(34,197,94,0.16)' : 'rgba(250,204,21,0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(dx + 16, dy + 16, 30 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Stone archway & glowing rune door
      ctx.fillStyle = '#18181b';
      ctx.fillRect(dx + 3, dy + 2, 26, 28);
      ctx.fillStyle = cleared ? '#365314' : '#4c1d95';
      ctx.fillRect(dx + 6, dy + 5, 20, 24);
      ctx.fillStyle = cleared ? '#4ade80' : '#facc15';
      ctx.fillRect(dx + 4, dy + 3, 24, 3);
      ctx.fillRect(dx + 14, dy + 12, 4, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(dx + 20, dy + 17, 3, 3);
      ctx.font = 'bold 6px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = cleared ? '#bbf7d0' : '#fef08a';
      ctx.fillText(cleared ? 'CLEARED' : 'SECRET', dx + 16, dy - 3);
    }

    // Uniform Mystery Ore Rocks (look identical until broken open)
    for (const ore of this.ores) {
      const shakeX = ore.shakeTimer > 0 ? (Math.random() - 0.5) * 4 : 0;
      const ox = Math.round(ore.x - TILE_SIZE / 2 + shakeX);
      const oy = Math.round(ore.y - TILE_SIZE / 2);

      if (ore.sparkling) {
        // Luminous golden-cyan halo & glittering orbiting stars for Sparkling Ore!
        const pulse = 1 + Math.sin(this.elapsed * 6.5 + ore.id) * 0.14;
        const g = ctx.createRadialGradient(ore.x, ore.y, 3, ore.x, ore.y, 26 * pulse);
        g.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
        g.addColorStop(0.55, 'rgba(56, 189, 248, 0.32)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ore.x, ore.y, 26 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.drawImage(getMysteryOreRockSprite(), ox, oy, TILE_SIZE, TILE_SIZE);

      if (ore.sparkling) {
        for (let s = 0; s < 3; s++) {
          const sa = this.elapsed * 2.4 + s * ((Math.PI * 2) / 3) + ore.id;
          const sx = Math.round(ore.x + Math.cos(sa) * 14);
          const sy = Math.round(ore.y + Math.sin(sa * 1.3) * 11);
          const twinkle = 0.5 + 0.5 * Math.sin(this.elapsed * 10 + s * 2.1);
          ctx.fillStyle = s % 2 === 0 ? '#fef08a' : '#e0f2fe';
          ctx.globalAlpha = 0.45 + twinkle * 0.55;
          ctx.fillRect(sx - 1, sy - 4, 2, 8);
          ctx.fillRect(sx - 4, sy - 1, 8, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      if (ore.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(ox + 4, oy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      }

      // Show neutral stone damage bar when damaged
      if (ore.hp < ore.maxHp) {
        const ratio = Math.max(0, ore.hp / ore.maxHp);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(ox + 4, oy - 4, 24, 4);
        ctx.fillStyle = ore.sparkling ? '#fde047' : '#cbd5e1';
        ctx.fillRect(ox + 5, oy - 3, Math.round(22 * ratio), 2);
      }
    }

    // Pickups (Ores, Essences, Lv.1 Gems)
    for (const p of this.pickups) {
      const bob = Math.sin(this.elapsed * 5 + p.id) * 2;
      const py = Math.round(p.y - p.z + bob);
      const px = Math.round(p.x);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(px - 5, Math.round(p.y + 4), 10, 3);

      if (p.kind === 'essence') {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.32)';
        ctx.fillRect(px - 6, py - 6, 12, 12);
        ctx.fillStyle = '#181024';
        ctx.fillRect(px - 4, py - 4, 8, 8);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(px - 3, py - 3, 6, 6);
        ctx.fillStyle = '#f0abfc';
        ctx.fillRect(px - 2, py - 2, 2, 2);
      } else if (p.kind === 'gem' && p.gemType) {
        const def = GEMS[p.gemType];
        ctx.fillStyle = '#120d10';
        ctx.fillRect(px - 5, py - 6, 10, 12);
        ctx.fillStyle = def.color;
        ctx.fillRect(px - 4, py - 5, 8, 10);
        ctx.fillStyle = def.highlight;
        ctx.fillRect(px - 2, py - 4, 4, 4);
      } else {
        ctx.drawImage(getOrePickupSprite(p.oreId), px - 7, py - 7, 14, 12);
      }
    }

    // Evolved Omega Ruby Lava pools beneath enemies' feet
    for (const h of this.hazards) {
      if (h.kind !== 'lava') continue;
      const alpha = Math.min(1, h.life / 0.6);
      const pulse = 0.92 + Math.sin(this.elapsed * 9 + h.id) * 0.08;
      const rx = Math.round(h.x);
      const ry = Math.round(h.y + 4);
      const rad = Math.round(h.radius * pulse);
      ctx.save();
      ctx.globalAlpha = 0.88 * alpha;
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, Math.round(rad * 0.65), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(rx, ry, Math.round(rad * 0.78), Math.round(rad * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(rx - 7, ry - 2, 5, 3);
      ctx.fillRect(rx + 4, ry + 1, 4, 2);
      ctx.restore();
    }

    // Enemies & Depth-5 Bosses
    for (const e of this.enemies) {
      const frame: 0 | 1 = Math.floor(this.elapsed * 5 + e.id) % 2 === 0 ? 0 : 1;
      const sprite = getEnemySprite(e.kind, frame);
      const size = e.isBoss ? 50 : e.kind === 'obsidian_golem' ? 36 : 28;

      if (e.isBoss && e.state !== 'ko') {
        const pulse = 1 + Math.sin(this.elapsed * 6) * 0.08;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 10, 22 * pulse, 12 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Telegraph visuals before dangerous hits
      if (e.state === 'windup') {
        if (e.policy === 'charger') {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + e.dirX * 110, e.y + e.dirY * 110);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y));
      if (e.state === 'ko') {
        ctx.globalAlpha = Math.max(0, e.koTimer / 0.3);
        ctx.rotate((1 - e.koTimer / 0.3) * 1.3 * e.facing);
      }
      ctx.scale(e.facing, 1);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      if (e.freezeTimer && e.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(-size / 2 + 1, -size / 2 + 1, size - 2, size - 2);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-size / 2 + 1, -size / 2 + 1, size - 2, size - 2);
      } else if (e.chillTimer && e.chillTimer > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.fillRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6);
      }
      if (e.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(-size / 2 + 2, -size / 2 + 2, size - 4, size - 4);
      }
      // Festive Santa hat perched on every monster when SANTA theme is active!
      if (this.settings.santaTheme) {
        const hw = e.isBoss ? 12 : 7;
        const hh = e.isBoss ? 14 : 9;
        const hatY = -size / 2 + (e.isBoss ? 6 : 4);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-hw, hatY);
        ctx.lineTo(hw, hatY);
        ctx.lineTo(hw * 0.25, hatY - hh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-hw - 1, hatY - 2, hw * 2 + 2, e.isBoss ? 4 : 3);
        ctx.fillRect(Math.round(hw * 0.25) - 2, hatY - hh - 2, e.isBoss ? 5 : 4, e.isBoss ? 5 : 4);
      }
      ctx.restore();

      // Status effect pips above enemy
      if (e.state !== 'ko') {
        let pipX = Math.round(e.x - 8);
        const pipY = Math.round(e.y - size / 2 - 9);
        if (e.burnTimer && e.burnTimer > 0) {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(pipX, pipY, 4, 3);
          pipX += 5;
        }
        if (e.freezeTimer && e.freezeTimer > 0) {
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(pipX, pipY, 5, 4);
          pipX += 6;
        } else if (e.chillTimer && e.chillTimer > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(pipX, pipY, 4, 3);
          pipX += 5;
        }
        if (e.poisonTimer && e.poisonTimer > 0) {
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(pipX, pipY, 4, 3);
        }
      }

      // Enemy HP bar
      if (e.state !== 'ko' && (e.hp < e.maxHp || e.isBoss)) {
        const w = e.isBoss ? 40 : 24;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(Math.round(e.x - w / 2), Math.round(e.y - size / 2 - 5), w, e.isBoss ? 5 : 4);
        ctx.fillStyle = e.isBoss ? '#facc15' : '#ef4444';
        ctx.fillRect(Math.round(e.x - w / 2 + 1), Math.round(e.y - size / 2 - 4), Math.round((w - 2) * ratio), e.isBoss ? 3 : 2);
      }
    }

    // Evolved Alpha Sapphire Ice Pillars, Delta Emerald Toxic Clouds & Gamma Topaz Thunder Clouds
    for (const h of this.hazards) {
      if (h.kind === 'lava') continue;
      const alpha = Math.min(1, h.life / 0.55);
      const hx = Math.round(h.x);
      const hy = Math.round(h.y);
      ctx.save();
      if (h.kind === 'ice_pillar') {
        ctx.globalAlpha = 0.9 * alpha;
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(hx - 10, hy - 22, 20, 28);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(hx - 7, hy - 28, 14, 32);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(hx - 4, hy - 32, 8, 34);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx - 2, hy - 29, 3, 20);
      } else if (h.kind === 'toxic_cloud') {
        const sway = Math.sin(this.elapsed * 4 + h.id) * 3;
        ctx.globalAlpha = 0.42 * alpha;
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(hx, hy, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(hx - 12 + sway, hy - 6, h.radius * 0.55, 0, Math.PI * 2);
        ctx.arc(hx + 14 - sway, hy + 4, h.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bef264';
        ctx.fillRect(hx - 6, hy - 8, 4, 4);
        ctx.fillRect(hx + 8, hy + 2, 3, 3);
      } else if (h.kind === 'thunder_cloud') {
        const bob = Math.sin(this.elapsed * 5 + h.id) * 2;
        const cy = Math.round(hy - 28 + bob);
        // Subtle storm strike radius ring on floor
        ctx.globalAlpha = 0.16 * alpha;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hx, hy, h.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Dark storm cloud puff overhead
        ctx.globalAlpha = 0.92 * alpha;
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(hx - 20, cy - 8, 40, 14);
        ctx.fillRect(hx - 14, cy - 14, 28, 8);
        ctx.fillStyle = '#334155';
        ctx.fillRect(hx - 18, cy - 7, 36, 10);
        ctx.fillRect(hx - 12, cy - 12, 24, 7);
        ctx.fillStyle = '#475569';
        ctx.fillRect(hx - 10, cy - 11, 16, 4);
        // Electric lightning core inside cloud
        ctx.fillStyle = '#facc15';
        ctx.fillRect(hx - 5, cy - 3, 4, 4);
        ctx.fillRect(hx + 2, cy - 5, 4, 4);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(hx - 3, cy - 2, 2, 3);
        ctx.fillRect(hx + 3, cy - 4, 2, 2);
      } else if (h.kind === 'gravity_pulse') {
        const progress = 1 - Math.max(0, h.life / h.maxLife);
        const r = h.radius * (1 - progress * 0.72);
        ctx.globalAlpha = 0.85 * (1 - progress * 0.75);
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(6, r), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#e0e7ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(4, r * 0.55), 0, Math.PI * 2);
        ctx.stroke();
      } else if (h.kind === 'onyx_implosion') {
        const progress = 1 - Math.max(0, h.life / h.maxLife);
        const coreR = Math.max(4, 24 * (1 - progress * 0.78));
        ctx.globalAlpha = 0.35 + progress * 0.45;
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, h.radius * (1 - progress * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath();
        ctx.arc(hx, hy, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Projectiles
    for (const pr of this.projectiles) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(Math.round(pr.x - pr.radius - 1), Math.round(pr.y - pr.radius - 1), pr.radius * 2 + 2, pr.radius * 2 + 2);
      ctx.fillStyle = pr.color;
      ctx.fillRect(Math.round(pr.x - pr.radius), Math.round(pr.y - pr.radius), pr.radius * 2, pr.radius * 2);
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const walkFrame: 0 | 1 =
      Math.hypot(this.pvx, this.pvy) > 15 ? (Math.floor(this.walkDist / 12) % 2 === 0 ? 0 : 1) : 0;
    const sprite = getPlayerSprite(walkFrame, this.armor.color, this.armor.accentColor);
    const hasCelestial = Boolean(
      this.weapon.isCelestial || this.pickaxe.isCelestial || this.armor.isCelestial,
    );
    const hasCosmic = Boolean(
      hasCelestial || isCosmicOrCelestial(this.weapon) || isCosmicOrCelestial(this.pickaxe) || isCosmicOrCelestial(this.armor),
    );

    ctx.save();
    ctx.translate(Math.round(this.px), Math.round(this.py));

    // Celestial (+50%) or Cosmic (+20%) glimmer aura
    if (hasCosmic) {
      const auraPulse = 1 + Math.sin(this.elapsed * (hasCelestial ? 6.5 : 4.5)) * 0.12;
      const rad = (hasCelestial ? 28 : 22) * auraPulse;
      const cosmicGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
      if (hasCelestial) {
        cosmicGrad.addColorStop(0, 'rgba(254, 249, 195, 0.48)');
        cosmicGrad.addColorStop(0.45, 'rgba(103, 232, 249, 0.34)');
        cosmicGrad.addColorStop(0.8, 'rgba(192, 132, 252, 0.2)');
        cosmicGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        cosmicGrad.addColorStop(0, 'rgba(192, 132, 252, 0.34)');
        cosmicGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.22)');
        cosmicGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = cosmicGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hasCelestial ? 'rgba(103, 232, 249, 0.85)' : 'rgba(232, 121, 249, 0.55)';
      ctx.lineWidth = hasCelestial ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 4, (hasCelestial ? 21 : 17) * auraPulse, (hasCelestial ? 11 : 9) * auraPulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.weapon.isMaster) {
      const mPulse = 1 + Math.sin(this.elapsed * 5.2) * 0.09;
      const mg = ctx.createRadialGradient(0, 0, 4, 0, 0, 22 * mPulse);
      mg.addColorStop(0, 'rgba(250, 204, 21, 0.32)');
      mg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * mPulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-9, 10, 18, 4);

    // Invulnerability blink
    if (this.invulnTimer > 0 && Math.floor(this.elapsed * 20) % 2 === 0 && this.hurtFlashTimer <= 0) {
      ctx.globalAlpha = 0.55;
    }

    ctx.save();
    ctx.scale(this.pFacing, 1);
    if (this.rollTimer > 0) {
      const rollFrac = 1 - this.rollTimer / ROLL_DURATION;
      ctx.rotate(rollFrac * Math.PI * 2);
    }
    ctx.drawImage(sprite, -14, -14, 28, 28);
    if (this.hurtFlashTimer > 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.fillRect(-10, -10, 20, 22);
    }
    ctx.restore();

    // Great Axe Whirlwind spinning aura ring
    if (this.spinTimer > 0) {
      ctx.save();
      ctx.strokeStyle = this.weapon.isCosmic ? 'rgba(232,121,249,0.75)' : 'rgba(251,146,60,0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 44, this.elapsed * 18, this.elapsed * 18 + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254,240,138,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 56, -this.elapsed * 15, -this.elapsed * 15 + Math.PI * 1.1);
      ctx.stroke();
      ctx.restore();
    }

    // Golden shimmer ring while Pickaxe Fortune ability is active
    if (this.fortuneTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(250,204,21,0.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + Math.sin(this.elapsed * 10) * 2.5, this.elapsed * 4, this.elapsed * 4 + Math.PI * 1.6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(74,222,128,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 25, -this.elapsed * 5, -this.elapsed * 5 + Math.PI * 1.1);
      ctx.stroke();
      ctx.restore();
    }

    // Render held tool + swing arc
    this.renderPlayerTool(ctx);

    // Amethyst / Beta Amethyst orbiting ring of scraps, meteors, or glowing stars
    if (this.weapon.infusedGem?.type === 'amethyst' && this.amethystOrbs.length > 0) {
      ctx.save();
      ctx.strokeStyle = this.weapon.infusedGem.evolved
        ? 'rgba(253,224,71,0.38)'
        : 'rgba(192,132,252,0.34)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, AMETHYST_RING_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const orb of this.amethystOrbs) {
        const ox = Math.cos(orb.angle) * AMETHYST_RING_RADIUS;
        const oy = Math.sin(orb.angle) * AMETHYST_RING_RADIUS;
        ctx.save();
        ctx.translate(ox, oy);
        if (orb.isStar) {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 10;
          ctx.fillStyle = orb.hitFlash > 0 ? '#ffffff' : '#fef08a';
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const ang = (k / 10) * Math.PI * 2 - Math.PI / 2 + this.elapsed * 3;
            const rr = k % 2 === 0 ? 7.5 : 3.4;
            if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
            else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = orb.hitFlash > 0 ? '#ffffff' : orb.kind === 'meteor' ? '#7c3aed' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = orb.kind === 'meteor' ? '#e879f9' : '#e2e8f0';
          ctx.fillRect(-2, -2, 3, 3);
        }
        // Remaining hit pips (3 max)
        const left = orb.maxHits - orb.hits;
        for (let h = 0; h < orb.maxHits; h++) {
          ctx.fillStyle = h < left ? (orb.isStar ? '#fde047' : '#d8b4fe') : '#1e1b4b';
          ctx.fillRect(-5 + h * 4, 8, 2.5, 2);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // Orbiting cosmic/celestial starlight glints in foreground around character
    if (hasCosmic) {
      const sparkCount = hasCelestial ? 7 : 4;
      for (let i = 0; i < sparkCount; i++) {
        const ang = this.elapsed * (hasCelestial ? 3.4 : 2.4) + i * ((Math.PI * 2) / sparkCount);
        const sx = Math.cos(ang) * (hasCelestial ? 22 : 18);
        const sy = Math.sin(ang) * (hasCelestial ? 15 : 12) - 2;
        const twinkle = 0.55 + Math.sin(this.elapsed * 8 + i * 1.7) * 0.45;
        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = hasCelestial
          ? i % 3 === 0
            ? '#fef08a'
            : i % 3 === 1
              ? '#67e8f9'
              : '#e879f9'
          : i % 2 === 0
            ? '#e879f9'
            : '#7dd3fc';
        ctx.fillRect(sx - 2, sy - 0.6, 4, 1.2);
        ctx.fillRect(sx - 0.6, sy - 2, 1.2, 4);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(sx - 0.7, sy - 0.7, 1.4, 1.4);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private renderPlayerTool(ctx: CanvasRenderingContext2D): void {
    const isPick = (this.swingTimer > 0 ? this.swingTool : this.activeTool) === 'pickaxe';
    const tierDef = isPick ? this.pickaxe : this.weapon;
    const wt = !isPick ? getWeaponType(this.weapon) : null;
    const infused = !isPick ? this.weapon.infusedGem : undefined;
    const gemDef = infused ? GEMS[infused.type] : null;
    const gemColor = gemDef ? (infused?.evolved ? gemDef.evolvedColor : gemDef.color) : null;
    const gemHighlight = gemDef ? (infused?.evolved ? gemDef.evolvedHighlight : gemDef.highlight) : null;

    let angle = this.pFacing > 0 ? -0.35 : Math.PI + 0.35;
    if (this.spinTimer > 0 && !isPick) {
      angle = this.elapsed * 20;
    } else if (this.swingTimer > 0) {
      const t = 1 - this.swingTimer / this.swingDuration;
      const sweep = (t - 0.45) * 2.1;
      angle = this.swingAngle + sweep;

      // Translucent pixel slash arc during active swing
      if (t > 0.15 && t < 0.78) {
        const isAxeReach = wt === 'greataxe' || wt === 'master';
        ctx.strokeStyle =
          wt === 'master'
            ? '#facc15'
            : tierDef.isCosmic
              ? '#e879f9'
              : (gemColor ?? tierDef.accentColor);
        ctx.lineWidth = isPick ? 2 : isAxeReach ? 5 : tierDef.isCosmic || infused?.evolved ? 4 : 3;
        ctx.globalAlpha = 0.82;
        const arcR = isPick ? 26 : isAxeReach ? 40 : wt === 'dagger' ? 20 : wt === 'katana' ? 28 : 30;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, this.swingAngle - (isAxeReach ? 0.95 : 0.7), this.swingAngle + (isAxeReach ? 0.95 : 0.7));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if (this.swingCooldown > 0 && this.swingRecoveryTotal > 0.015) {
      // Smooth follow-through return to idle during hidden recovery so swings feel connected
      const recT = Math.min(1, Math.max(0, 1 - this.swingCooldown / this.swingRecoveryTotal));
      const eased = recT * recT * (3 - 2 * recT);
      const endAngle = this.swingAngle + 0.55 * 2.1;
      const idleAngle = this.pFacing > 0 ? -0.35 : Math.PI + 0.35;
      let diff = idleAngle - endAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      angle = endAngle + diff * eased;
    }

    ctx.save();
    ctx.rotate(angle);
    // Wooden handle
    ctx.fillStyle = wt === 'master' ? '#fef08a' : '#78350f';
    ctx.fillRect(6, -1.5, wt === 'greataxe' || wt === 'master' ? 22 : wt === 'dagger' ? 10 : 14, 3);
    if (isPick) {
      // Curved crescent double-pointed pickaxe head with metallic bevel & glint
      ctx.fillStyle = '#27272a';
      ctx.fillRect(15, -3.2, 4, 6.4);
      ctx.fillStyle = tierDef.accentColor;
      ctx.fillRect(15.6, -2.2, 2.8, 4.4);

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(19, -3.8);
      ctx.quadraticCurveTo(22.5, -9, 13.8, -14.8);
      ctx.quadraticCurveTo(17.2, -9.2, 16, -2.5);
      ctx.lineTo(16, 2.5);
      ctx.quadraticCurveTo(17.2, 9.2, 13.8, 14.8);
      ctx.quadraticCurveTo(22.5, 9, 19, 3.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tierDef.color;
      ctx.beginPath();
      ctx.moveTo(18.5, -3);
      ctx.quadraticCurveTo(21.4, -7.8, 14.6, -13.2);
      ctx.quadraticCurveTo(17.4, -8.2, 16.4, -2);
      ctx.lineTo(16.4, 2);
      ctx.quadraticCurveTo(17.4, 8.2, 14.6, 13.2);
      ctx.quadraticCurveTo(21.4, 7.8, 18.5, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tierDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(18.2, -2.8);
      ctx.quadraticCurveTo(20.9, -7.2, 14.9, -12.6);
      ctx.quadraticCurveTo(19.2, -7.2, 17.5, -2);
      ctx.lineTo(17.5, 2);
      ctx.quadraticCurveTo(19.2, 7.2, 14.9, 12.6);
      ctx.quadraticCurveTo(20.9, 7.2, 18.2, 2.8);
      ctx.closePath();
      ctx.fill();

      const glintCycle = (this.elapsed * 2.2) % 2.4;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = glintCycle < 1 ? 0.88 : 0.62;
      const glintY = glintCycle < 1 ? -11 + glintCycle * 22 : -9.8;
      const glintX = 18.6 - Math.abs(glintY) * 0.16;
      ctx.fillRect(glintX, glintY, 1.8, 1.8);
      ctx.fillRect(14.8, -12.2, 1.8, 1.6);
      if (glintCycle < 0.75) {
        ctx.fillRect(15.2, -14.2, 1.1, 4.4);
        ctx.fillRect(13.6, -12.6, 4.4, 1.1);
      }
      ctx.globalAlpha = 1;
    } else if (wt === 'greataxe') {
      // Medieval Double-Sided Battle Axe (twin curved crescent blades, central collar, top spike, glint)
      // Pommel cap & grip wrap
      ctx.fillStyle = '#27272a';
      ctx.fillRect(3.5, -2.4, 3.8, 4.8);
      ctx.fillStyle = '#a16207';
      ctx.fillRect(7.3, -1.7, 6.5, 3.4);

      // Sharp top spear-point spike finial
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(27.5, -2.6);
      ctx.lineTo(35.5, 0);
      ctx.lineTo(27.5, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tierDef.color;
      ctx.beginPath();
      ctx.moveTo(27.8, -1.8);
      ctx.lineTo(34, 0);
      ctx.lineTo(27.8, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gemHighlight ?? tierDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(28, -1);
      ctx.lineTo(33.2, 0);
      ctx.lineTo(28, 0.2);
      ctx.closePath();
      ctx.fill();

      // Twin symmetrical curved crescent blades (dark outline)
      ctx.fillStyle = '#18181b';
      // Upper blade
      ctx.beginPath();
      ctx.moveTo(22.2, -2.2);
      ctx.quadraticCurveTo(20.8, -9.2, 16.5, -13.2);
      ctx.quadraticCurveTo(24.8, -16.8, 32.8, -13.2);
      ctx.quadraticCurveTo(28.5, -9.2, 27.2, -2.2);
      ctx.closePath();
      ctx.fill();
      // Lower blade
      ctx.beginPath();
      ctx.moveTo(22.2, 2.2);
      ctx.quadraticCurveTo(20.8, 9.2, 16.5, 13.2);
      ctx.quadraticCurveTo(24.8, 16.8, 32.8, 13.2);
      ctx.quadraticCurveTo(28.5, 9.2, 27.2, 2.2);
      ctx.closePath();
      ctx.fill();

      // Twin blade metal fills
      ctx.fillStyle = tierDef.color;
      // Upper blade fill
      ctx.beginPath();
      ctx.moveTo(22.8, -2.8);
      ctx.quadraticCurveTo(21.5, -8.8, 17.8, -12.4);
      ctx.quadraticCurveTo(24.8, -15.4, 31.6, -12.4);
      ctx.quadraticCurveTo(27.8, -8.8, 26.5, -2.8);
      ctx.closePath();
      ctx.fill();
      // Lower blade fill
      ctx.beginPath();
      ctx.moveTo(22.8, 2.8);
      ctx.quadraticCurveTo(21.5, 8.8, 17.8, 12.4);
      ctx.quadraticCurveTo(24.8, 15.4, 31.6, 12.4);
      ctx.quadraticCurveTo(27.8, 8.8, 26.5, 2.8);
      ctx.closePath();
      ctx.fill();

      // Razor-sharp curved edge bevel highlights on both blades
      ctx.strokeStyle = gemHighlight ?? tierDef.accentColor;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(18.2, -12.2);
      ctx.quadraticCurveTo(24.8, -15.1, 31.2, -12.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18.2, 12.2);
      ctx.quadraticCurveTo(24.8, 15.1, 31.2, 12.2);
      ctx.stroke();

      // Central forged steel collar socket & rivets
      ctx.fillStyle = '#18181b';
      ctx.fillRect(21.5, -3.8, 6.4, 7.6);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(22.3, -2.9, 4.8, 5.8);
      ctx.fillStyle = tierDef.accentColor;
      ctx.fillRect(23.9, -1.6, 1.6, 1.6);
      ctx.fillRect(23.9, 0.5, 1.6, 1.6);

      // Animated metallic glint sparkle
      const axeGlint = (this.elapsed * 2.4) % 2.4;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = axeGlint < 1 ? 0.9 : 0.55;
      ctx.fillRect(28.5, -13.2, 2, 1.4);
      if (axeGlint < 0.7) {
        ctx.fillRect(29, -14.8, 1.1, 4.4);
        ctx.fillRect(27.4, -13.1, 4.4, 1.1);
      }
      ctx.globalAlpha = 1;
    } else if (wt === 'katana') {
      // Sleek curved Katana
      ctx.fillStyle = '#18181b';
      ctx.fillRect(13.5, -4.5, 2.5, 9);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(14, -3.8, 1.5, 7.6);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(15.5, -2.2);
      ctx.quadraticCurveTo(26, -3.4, 37, -1);
      ctx.lineTo(34, 1.8);
      ctx.quadraticCurveTo(25, 0.2, 15.5, 1.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tierDef.color;
      ctx.beginPath();
      ctx.moveTo(16, -1.6);
      ctx.quadraticCurveTo(26, -2.6, 35.5, -0.6);
      ctx.lineTo(33.5, 1.1);
      ctx.quadraticCurveTo(25, -0.2, 16, 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gemHighlight ?? '#f8fafc';
      ctx.fillRect(18, -1.5, 15, 1.1);
    } else if (wt === 'dagger') {
      // Nimble short Dagger
      ctx.fillStyle = '#18181b';
      ctx.fillRect(11, -3.8, 2.2, 7.6);
      ctx.fillStyle = tierDef.accentColor;
      ctx.fillRect(11.4, -3.2, 1.4, 6.4);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(13, -2.5);
      ctx.lineTo(19, -2.5);
      ctx.lineTo(24.5, 0);
      ctx.lineTo(19, 2.5);
      ctx.lineTo(13, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tierDef.color;
      ctx.beginPath();
      ctx.moveTo(13.5, -1.6);
      ctx.lineTo(18.8, -1.6);
      ctx.lineTo(23.2, 0);
      ctx.lineTo(18.8, 1.6);
      ctx.lineTo(13.5, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.82;
      ctx.fillRect(18.5, -0.9, 3, 1);
      ctx.globalAlpha = 1;
    } else {
      // Pointed Sword with metallic bevel & glint
      ctx.fillStyle = '#52525b';
      ctx.fillRect(4, -2, 3, 4);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(13, -5.5, 3, 11);
      ctx.fillStyle = tierDef.accentColor;
      ctx.fillRect(13.5, -4.5, 2, 9);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(15, -3.4);
      ctx.lineTo(28, -3.4);
      ctx.lineTo(35.5, 0);
      ctx.lineTo(28, 3.4);
      ctx.lineTo(15, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tierDef.color;
      ctx.beginPath();
      ctx.moveTo(15.5, -2.4);
      ctx.lineTo(27.8, -2.4);
      ctx.lineTo(33.8, 0);
      ctx.lineTo(27.8, 2.4);
      ctx.lineTo(15.5, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gemHighlight ?? tierDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(16, -2.0);
      ctx.lineTo(27.8, -2.0);
      ctx.lineTo(33.2, 0);
      ctx.lineTo(27.5, -0.3);
      ctx.lineTo(16, -0.3);
      ctx.closePath();
      ctx.fill();
      const glintCycle = (this.elapsed * 2.2) % 2.4;
      const glintX = glintCycle < 1 ? 18 + glintCycle * 11 : 29;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = glintCycle < 1 ? 0.85 : 0.65;
      ctx.fillRect(glintX, -1.8, 2.2, 1.4);
      ctx.fillRect(30, -0.7, 2.5, 1.1);
      if (glintCycle < 0.7) {
        ctx.fillRect(31.5, -2.6, 1.2, 5.2);
        ctx.fillRect(29.5, -0.6, 5.2, 1.2);
      }
      ctx.globalAlpha = 1;
    }
    if (!isPick && gemColor) {
      if (infused?.evolved) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(12, -3, 5, 6);
      }
      ctx.fillStyle = gemColor;
      ctx.fillRect(13, -2, 3, 4);
    }
    ctx.restore();
  }

  private renderCaveLighting(
    ctx: CanvasRenderingContext2D,
    offsetX: number,
    offsetY: number,
  ): void {
    const biome = getBiomeForDepth(this.depth);
    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, this.viewW, this.viewH);
    lctx.fillStyle = `rgba(8, 7, 14, ${biome.ambientDarkness})`;
    lctx.fillRect(0, 0, this.viewW, this.viewH);

    // Cut out player lantern & ore/stairs lights
    lctx.globalCompositeOperation = 'destination-out';
    const lightWorldR = (this.armor.lightRadius || 155) + Math.sin(this.elapsed * 7) * 3;
    const pScreenX = this.px * this.zoom + offsetX;
    const pScreenY = this.py * this.zoom + offsetY;
    const pScreenR = lightWorldR * this.zoom;

    const grad = lctx.createRadialGradient(pScreenX, pScreenY, pScreenR * 0.18, pScreenX, pScreenY, pScreenR);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.65)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(pScreenX, pScreenY, pScreenR, 0, Math.PI * 2);
    lctx.fill();

    // Subtle light around exit ladder & stairs down
    if (this.caveGrid) {
      const spots = [
        { x: this.caveGrid.spawnX * TILE_SIZE + 16, y: (this.caveGrid.spawnY - 1) * TILE_SIZE + 16, r: 70 },
        { x: this.caveGrid.ladderDownX * TILE_SIZE + 16, y: this.caveGrid.ladderDownY * TILE_SIZE + 16, r: 75 },
      ];
      for (const s of spots) {
        const sx = s.x * this.zoom + offsetX;
        const sy = s.y * this.zoom + offsetY;
        const sr = s.r * this.zoom;
        const sg = lctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
        sg.addColorStop(0, 'rgba(0,0,0,0.85)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = sg;
        lctx.beginPath();
        lctx.arc(sx, sy, sr, 0, Math.PI * 2);
        lctx.fill();
      }
    }

    ctx.drawImage(this.lightCanvas, 0, 0);

    // Subtle warm lantern tint around the blacksmith
    const warmGrad = ctx.createRadialGradient(pScreenX, pScreenY, 8, pScreenX, pScreenY, pScreenR * 0.65);
    warmGrad.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
    warmGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = warmGrad;
    ctx.beginPath();
    ctx.arc(pScreenX, pScreenY, pScreenR * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.phase;
    document.body.dataset.backpackOpen = String(this.backpackOpen);
  }

  private pushHud(force: boolean): void {
    if (!force && !this.hudDirty && this.elapsed - this.lastHudPush < 0.12) return;
    this.hudDirty = false;
    this.lastHudPush = this.elapsed;

    const biome = getBiomeForDepth(this.depth);
    const livingBoss =
      this.isCombatZone()
        ? this.enemies.find((e) => e.isBoss && e.state !== 'ko' && e.hp > 0)
        : undefined;
    this.onHudUpdate({
      phase: this.phase,
      zone: this.zone,
      depth: this.depth,
      biomeName:
        this.zone === 'surface'
          ? 'Garden Smithy'
          : this.zone === 'space'
            ? 'Deep Space'
            : this.zone === 'spaceship'
              ? 'Alien Spaceship'
              : this.zone === 'dungeon'
                ? 'Secret Sanctum'
                : biome.name,
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      activeTool: this.activeTool,
      weapon: { ...this.weapon },
      pickaxe: { ...this.pickaxe },
      armor: { ...this.armor },
      stash: { ...this.stash },
      satchel: { ...this.satchel },
      alloys: [...this.alloys],
      essences: this.essences,
      satchelEssences: this.satchelEssences,
      gems: [...this.gems],
      satchelGems: [...this.satchelGems],
      gold: this.gold,
      backpackGear: [...this.backpackGear],
      upgrades: { ...this.upgrades },
      effectiveUpgrades: getEffectiveForgeUpgrades(this.upgrades, this.equippedRaces),
      forgeOpen: this.forgeOpen,
      furnaceOpen: this.furnaceOpen,
      gemModalOpen: this.gemModalOpen,
      backpackOpen: this.backpackOpen,
      raceModalOpen: this.raceModalOpen,
      settingsOpen: this.settingsOpen,
      settings: { ...this.settings },
      muted: sound.muted,
      prompt: this.getCurrentPrompt(),
      toastText: this.toastText,
      livingEnemiesCount: this.isCombatZone() ? countLivingEnemies(this.enemies) : 0,
      activeBoss: livingBoss
        ? {
            name: livingBoss.name,
            title: livingBoss.bossTitle ?? '',
            hp: Math.max(0, Math.ceil(livingBoss.hp)),
            maxHp: livingBoss.maxHp,
          }
        : null,
      lastDeathLostOres: this.lastDeathLostOres,
      entryDepth: this.entryDepth,
      defeatedBossDepths: [...this.defeatedBossDepths],
      orbitCount: this.orbitGear.length,
      cosmicDropCount: this.landedCosmicPickups.length,
      rollCooldown: this.rollCooldown,
      rollMaxCooldown: this.weapon.isMaster ? 0 : ROLL_COOLDOWN * this.getRaceBonuses().cooldownMult,
      abilityCooldown: this.abilityCooldown,
      abilityMaxCooldown:
        getAbilityCooldownForItem(this.weapon, WEAPON_ABILITY_COOLDOWN) * this.getRaceBonuses().cooldownMult,
      fortuneTimer: this.fortuneTimer,
      fortuneCooldown: this.fortuneCooldown,
      fortuneMaxCooldown:
        getAbilityCooldownForItem(this.pickaxe, FORTUNE_COOLDOWN) * this.getRaceBonuses().cooldownMult,
      neighborModalOpen: this.neighborModalOpen,
      activeNeighbor: this.activeNeighbor ? { ...this.activeNeighbor } : null,
      saveSlots: this.getSaveSlotSummaries(),
      cheatCodesUsed: [...this.cheatCodesUsed],
      spaceUnlocked: this.spaceUnlocked,
      lastDeathWasSpace: this.lastDeathWasSpace,
      hasCosmicEquipped: hasAnyCosmicGearEquipped(this.weapon, this.pickaxe, this.armor),
      oxygen: Math.max(0, this.oxygen),
      maxOxygen: Math.max(0, this.maxOxygen),
      spaceshipWave: this.spaceshipWave,
      spaceshipTotalWaves: SPACESHIP_TOTAL_WAVES,
      spaceshipCleared: this.spaceshipCleared,
      dungeonWave: this.dungeonWave,
      dungeonTotalWaves: 3,
      dungeonCleared: this.dungeonCleared,
      tutorialSeen: this.tutorialSeen,
      ownedRaces: [...this.ownedRaces],
      equippedRaces: [...this.equippedRaces],
      amethystOrbCount: this.amethystOrbs.length,
      amethystMaxOrbs:
        this.weapon.infusedGem?.type === 'amethyst'
          ? getAmethystMaxOrbs(this.weapon.infusedGem.level)
          : 0,
      equippedPowerLevel: computeEquippedPowerLevel(this.weapon, this.pickaxe, this.armor),
      spaceDifficultyMult: getSpaceDifficultyMult(
        computeEquippedPowerLevel(this.weapon, this.pickaxe, this.armor),
        Math.hypot(this.px / SPACE_CHUNK_SIZE, this.py / SPACE_CHUNK_SIZE),
      ).hpMult,
      stats: { ...this.stats },
    });
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      this.settings = {
        screenShake: parsed.screenShake ?? true,
        soundEnabled: parsed.soundEnabled ?? true,
        autoGodHit: parsed.autoGodHit ?? false,
        autoWhiteHot: parsed.autoWhiteHot ?? false,
        autoBullseyeQuench: parsed.autoBullseyeQuench ?? false,
        unbreakableGear: parsed.unbreakableGear ?? false,
        guaranteedOrbitReturn: parsed.guaranteedOrbitReturn ?? false,
        santaTheme: parsed.santaTheme ?? false,
      };
      sound.muted = !this.settings.soundEnabled;
    } catch {
      // ignore corrupt settings
    }
  }

  private buildSaveData(): SaveData {
    return {
      stash: { ...this.stash },
      alloys: [...this.alloys],
      essences: this.essences,
      gems: [...this.gems],
      gold: this.gold,
      backpackGear: [...this.backpackGear],
      orbitGear: [...this.orbitGear],
      landedCosmicPickups: [...this.landedCosmicPickups],
      upgrades: { ...this.upgrades },
      defeatedBossDepths: [...this.defeatedBossDepths],
      activeNeighbor: this.activeNeighbor ? { ...this.activeNeighbor } : null,
      cheatCodesUsed: [...this.cheatCodesUsed],
      spaceUnlocked: this.spaceUnlocked,
      tutorialSeen: this.tutorialSeen,
      ownedRaces: [...this.ownedRaces],
      equippedRaces: [...this.equippedRaces],
      weapon: { ...this.weapon },
      pickaxe: { ...this.pickaxe },
      armor: { ...this.armor },
      stats: { ...this.stats },
      entryDepth: this.entryDepth,
    };
  }

  private applySaveData(parsed: Partial<SaveData>): void {
    if (parsed.stash) {
      const clean = EMPTY_INVENTORY();
      for (const id of ORE_ORDER) {
        clean[id] = Number(parsed.stash[id] ?? 0);
      }
      this.stash = clean;
    }
    if (Array.isArray(parsed.alloys)) {
      this.alloys = parsed.alloys.filter(
        (a): a is ForgedAlloy =>
          Boolean(a && typeof a.id === 'string' && typeof a.name === 'string' && typeof a.forgePower === 'number'),
      );
    }
    if (typeof parsed.essences === 'number' && Number.isFinite(parsed.essences)) {
      this.essences = Math.max(0, Math.floor(parsed.essences));
    }
    if (typeof parsed.gold === 'number' && Number.isFinite(parsed.gold)) {
      this.gold = Math.max(0, Math.floor(parsed.gold));
    }
    if (Array.isArray(parsed.backpackGear)) {
      this.backpackGear = parsed.backpackGear
        .filter(
          (g): g is ForgedGearItem =>
            Boolean(g && typeof g.name === 'string' && typeof g.category === 'string'),
        )
        .map((g) => this.normalizeGearItem(g))
        .filter((g) => getGearDurability(g) > 0);
    }
    if (Array.isArray(parsed.orbitGear)) {
      this.orbitGear = parsed.orbitGear
        .filter(
          (g): g is ForgedGearItem =>
            Boolean(g && typeof g.name === 'string' && typeof g.category === 'string'),
        )
        .map((g) => this.normalizeGearItem(g));
    }
    if (Array.isArray(parsed.landedCosmicPickups)) {
      this.landedCosmicPickups = parsed.landedCosmicPickups
        .filter(
          (p): p is LandedCosmicPickup =>
            Boolean(
              p &&
                typeof p.id === 'number' &&
                typeof p.x === 'number' &&
                typeof p.y === 'number' &&
                p.item &&
                typeof p.item.name === 'string',
            ),
        )
        .map((p) => ({
          ...p,
          item: this.normalizeGearItem(makeCosmicGear(p.item)),
        }));
    }
    if (parsed.upgrades) {
      this.upgrades = {
        anvilLevel: Math.max(1, Math.min(MAX_STATION_UPGRADE_LEVEL, Math.round(parsed.upgrades.anvilLevel ?? 1))),
        hammerLevel: Math.max(1, Math.min(MAX_STATION_UPGRADE_LEVEL, Math.round(parsed.upgrades.hammerLevel ?? 1))),
        bellowsLevel: Math.max(1, Math.min(MAX_STATION_UPGRADE_LEVEL, Math.round(parsed.upgrades.bellowsLevel ?? 1))),
      };
    }
    if (Array.isArray(parsed.defeatedBossDepths)) {
      this.defeatedBossDepths = parsed.defeatedBossDepths.filter(
        (d): d is number => typeof d === 'number' && Number.isFinite(d) && d >= 1,
      );
    }
    if (parsed.activeNeighbor && typeof parsed.activeNeighbor.neighborName === 'string') {
      this.activeNeighbor = parsed.activeNeighbor;
    } else {
      this.activeNeighbor = null;
    }
    if (Array.isArray(parsed.cheatCodesUsed)) {
      this.cheatCodesUsed = Array.from(
        new Set(
          parsed.cheatCodesUsed
            .filter((c): c is string => typeof c === 'string' && GAMEPLAY_CHEAT_CODES.has(c.toUpperCase()))
            .map((c) => c.toUpperCase()),
        ),
      );
    } else {
      this.cheatCodesUsed = [];
    }
    this.spaceUnlocked = Boolean(parsed.spaceUnlocked);
    this.tutorialSeen = Boolean(parsed.tutorialSeen);
    const raceState = normalizeRaceState(parsed.ownedRaces, parsed.equippedRaces);
    this.ownedRaces = raceState.ownedRaces;
    this.equippedRaces = raceState.equippedRaces;
    if (Array.isArray(parsed.gems)) {
      this.gems = parsed.gems
        .filter(
          (g): g is SocketGem =>
            Boolean(
              g &&
                typeof g.id === 'string' &&
                typeof g.type === 'string' &&
                g.type in GEMS &&
                typeof g.level === 'number',
            ),
        )
        .map((g) => {
          const level = Math.max(1, Math.min(MAX_GEM_LEVEL, Math.round(g.level)));
          return {
            id: g.id,
            type: g.type as GemType,
            level,
            evolved: level >= MAX_GEM_LEVEL && Boolean(g.evolved),
          };
        });
    }
    if (parsed.weapon && typeof parsed.weapon.damage === 'number') {
      this.weapon = this.normalizeGearItem(parsed.weapon);
    }
    if (parsed.pickaxe && typeof parsed.pickaxe.minePower === 'number') {
      this.pickaxe = this.normalizeGearItem(parsed.pickaxe);
    }
    if (parsed.armor && typeof parsed.armor.maxHp === 'number') {
      this.armor = this.normalizeGearItem(parsed.armor);
    }
    if (typeof parsed.entryDepth === 'number') {
      this.entryDepth = Math.max(1, Math.min(MAX_CAVE_DEPTH, parsed.entryDepth));
    }
    if (parsed.stats) {
      this.stats = {
        maxDepthReached: parsed.stats.maxDepthReached ?? 1,
        oresMined: parsed.stats.oresMined ?? 0,
        monstersDefeated: parsed.stats.monstersDefeated ?? 0,
        itemsForged: parsed.stats.itemsForged ?? 0,
        alloysSmelted: parsed.stats.alloysSmelted ?? 0,
        essencesCollected: parsed.stats.essencesCollected ?? 0,
        gemsFound: parsed.stats.gemsFound ?? 0,
      };
    }
    this.syncPlayerMaxHp(false);
    this.hp = this.maxHp;
  }

  private persistSaveSlots(): void {
    try {
      localStorage.setItem(
        SAVE_SLOTS_KEY,
        JSON.stringify(this.saveSlots.slice(0, MAX_SAVE_SLOTS)),
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private loadSaveSlotsFromStorage(): void {
    try {
      const raw = localStorage.getItem(SAVE_SLOTS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this.saveSlots = parsed
        .filter(
          (s): s is StoredSaveSlot<SaveData> =>
            Boolean(
              s &&
                typeof s.id === 'string' &&
                typeof s.name === 'string' &&
                typeof s.savedAt === 'number' &&
                s.data &&
                typeof s.data === 'object',
            ),
        )
        .slice(0, MAX_SAVE_SLOTS);
    } catch {
      // ignore corrupt save slots
    }
  }

  private saveToStorage(): void {
    try {
      const payload = this.buildSaveData();
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadFromStorage(): void {
    this.loadSettings();
    this.loadSaveSlotsFromStorage();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      this.applySaveData(parsed);
    } catch {
      // ignore corrupt save
    }
  }
}
