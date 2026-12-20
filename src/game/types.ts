import type { RaceId } from './races';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ZoneKind = 'surface' | 'cave' | 'dungeon' | 'space' | 'spaceship';

export type OreRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythical'
  | 'celestial';

export type OreId =
  | 'coal'
  // Common
  | 'copper'
  | 'tin'
  | 'zinc'
  // Uncommon
  | 'iron'
  | 'nickel'
  | 'cobalt'
  // Rare
  | 'silver'
  | 'platinum'
  | 'titanium'
  // Epic
  | 'gold'
  | 'orichalcum'
  | 'palladium'
  // Legendary
  | 'emberite'
  | 'mythril'
  | 'adamantite'
  | 'solarite'
  // Mythical
  | 'starcore'
  | 'astralite'
  | 'voidium'
  // Space Variants (from asteroids)
  | 'stellar_iron'
  | 'lunar_silver'
  | 'solar_gold'
  | 'nebula_mythril'
  // Space Exclusive (stronger than mythicals)
  | 'celestium'
  | 'quasarite'
  | 'eternium';

export type OreInventory = Record<OreId, number>;

export interface ForgedAlloy {
  id: string;
  name: string;
  rarity: OreRarity;
  components: [OreId, OreId, OreId];
  forgePower: number;
  forgeTier: number;
  color: string;
  highlight: string;
}

export type CrucibleIngredient =
  | { kind: 'ore'; oreId: OreId }
  | { kind: 'alloy'; alloyId: string };

export type ToolSlot = 'weapon' | 'pickaxe';

export type GearCategory = 'weapon' | 'pickaxe' | 'armor';

export type WeaponType = 'sword' | 'greataxe' | 'katana' | 'dagger' | 'master';

export type GemType = 'ruby' | 'sapphire' | 'emerald' | 'topaz' | 'onyx' | 'amethyst';

export type GemElement = 'fire' | 'ice' | 'poison' | 'lightning' | 'gravity' | 'orbit';

export interface GemDef {
  id: GemType;
  name: string;
  evolvedName: string;
  element: GemElement;
  elementLabel: string;
  color: string;
  highlight: string;
  evolvedColor: string;
  evolvedHighlight: string;
  effectText: string;
  evolvedEffectText: string;
}

export interface SocketGem {
  id: string;
  type: GemType;
  level: number;
  evolved?: boolean;
}

export interface GameSettings {
  screenShake: boolean;
  soundEnabled: boolean;
  autoGodHit: boolean;
  autoWhiteHot?: boolean;
  autoBullseyeQuench?: boolean;
  unbreakableGear?: boolean;
  guaranteedOrbitReturn?: boolean;
  santaTheme?: boolean;
}

export interface ForgeUpgrades {
  anvilLevel: number; // 1..6 -> 1..6 crucible material slots
  hammerLevel: number; // 1..6 -> wider & calmer hammer strike timing bar
  bellowsLevel: number; // 1..6 -> wider & steadier heat bar sweet spot
}

export interface ForgedGearItem {
  id?: string;
  category: GearCategory;
  name: string;
  materialName: string;
  qualityLabel: string;
  qualityPoints: number;
  oreCount: number;
  unlockTier: number;
  color: string;
  accentColor: string;
  durability?: number;
  maxDurability?: number;
  isStarter?: boolean;
  isCosmic?: boolean;
  isCelestial?: boolean;
  isMaster?: boolean;
  isSpaceArmor?: boolean;
  // Weapon stats
  weaponType?: WeaponType;
  abilityWeaponType?: WeaponType;
  customArcHalf?: number;
  customSwingDuration?: number;
  damage: number;
  range: number;
  knockback: number;
  cooldown: number;
  // Pickaxe stats
  minePower: number;
  mineCooldown: number;
  dropRateMult?: number;
  // Armor stats
  maxHp: number;
  lightRadius: number;
  damageReduction?: number;
  maxOxygen?: number;
  // Elemental gem fusion (weapons)
  infusedGem?: { type: GemType; level: number; evolved?: boolean } | null;
}

export type ForgeHitGrade = 'bad' | 'ok' | 'good' | 'great' | 'perfect' | 'god';

export interface ForgeStrikeResult {
  grade: ForgeHitGrade;
  label: string;
  points: number;
  color: string;
  position: number;
}

export type ForgeHeatGrade =
  | 'cold'
  | 'tepid'
  | 'warm'
  | 'glowing'
  | 'ideal'
  | 'white_hot'
  | 'overheat';

export interface ForgeHeatResult {
  grade: ForgeHeatGrade;
  label: string;
  points: number;
  color: string;
  heatLevel: number;
  overheated: boolean;
}

export type QuenchOutcome = 'barrel' | 'dirt' | 'atmosphere';

export interface QuenchResult {
  outcome: QuenchOutcome;
  label: string;
  points: number;
  color: string;
  landingX: number;
  accuracyRatio: number; // 0 = dead center, 1 = barrel edge
}

export interface SaveSlotSummary {
  id: string;
  name: string;
  savedAt: number;
  maxDepthReached: number;
  gold: number;
  itemsForged: number;
  weaponName: string;
}

export interface OreDef {
  id: OreId;
  name: string;
  shortName: string;
  rarity: OreRarity | 'fuel';
  isFuel?: boolean;
  color: string;
  highlight: string;
  rockTint: string;
  minDepth: number;
  maxDepth: number;
  tierRequired: number;
  maxHp: number;
  dropMin: number;
  dropMax: number;
  forgePower: number;
  forgeTier: number;
}

export type EnemyKind =
  | 'slime'
  | 'bat'
  | 'beetle'
  | 'spore_caster'
  | 'magma_imp'
  | 'obsidian_golem'
  | 'crystal_wraith'
  | 'mole_king'
  | 'haywire_lawnmower'
  | 'toaster_overlord'
  | 'disco_skeleton'
  | 'knit_mech'
  | 'cosmic_duck'
  | 'void_jelly'
  | 'star_drifter'
  | 'plasma_beetle'
  | 'comet_drone'
  | 'nebula_warden'
  | 'solar_colossus'
  | 'void_leviathan'
  | 'pulsar_architect';

export type EnemyPolicy = 'hop_chaser' | 'orbiter' | 'charger' | 'ranged_kiter';

export type EnemyBehaviorState = 'idle' | 'move' | 'windup' | 'active' | 'recover' | 'ko';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  policy: EnemyPolicy;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  state: EnemyBehaviorState;
  stateTimer: number;
  hitFlashTimer: number;
  facing: number; // -1 left, 1 right
  dirX: number;
  dirY: number;
  orbitAngle: number;
  koTimer: number;
  hasToken: boolean;
  burnTimer?: number;
  burnDps?: number;
  poisonTimer?: number;
  poisonDps?: number;
  chillTimer?: number;
  freezeTimer?: number;
  gravityLockTimer?: number;
  pullTargetX?: number;
  pullTargetY?: number;
  pullTimer?: number;
  dotTickAccum?: number;
  damageReduction?: number;
  isBoss?: boolean;
  bossTitle?: string;
}

export interface OreDropEntry {
  oreId: OreId;
  amount: number;
}

export interface OreNode {
  id: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  tierRequired: number;
  drops: OreDropEntry[];
  gemDrop?: GemType | null;
  gemDropLevel?: number;
  sparkling?: boolean;
  isAsteroid?: boolean;
  isSpaceVariant?: boolean;
  hitFlashTimer: number;
  shakeTimer: number;
}

export interface Pickup {
  id: number;
  kind?: 'ore' | 'essence' | 'gem';
  oreId: OreId;
  gemType?: GemType;
  gemLevel?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  amount: number;
  age: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  fromPlayer: boolean;
}

export interface CaveTileGrid {
  depth: number;
  width: number;
  height: number;
  // 0 = floor, 1 = wall, 2 = exit ladder (to surface), 3 = stairs down (deeper)
  tiles: Uint8Array;
  spawnX: number;
  spawnY: number;
  ladderDownX: number;
  ladderDownY: number;
  secretDoorX?: number;
  secretDoorY?: number;
}

export interface DepthBiome {
  region: number;
  name: string;
  subtitle: string;
  floorPrimary: string;
  floorSecondary: string;
  wallTop: string;
  wallSide: string;
  ambientDarkness: number;
  glowColor: string;
  ores: OreId[];
  enemies: EnemyKind[];
  enemyBudget: number;
  minRocks: number;
  maxRocks: number;
}

export type NeighborReward =
  | { kind: 'gold'; amount: number }
  | { kind: 'gem'; gemType: GemType; level: number }
  | { kind: 'ore'; oreId: OreId; amount: number };

export interface NeighborRequest {
  id: string;
  neighborName: string;
  hatColor: string;
  shirtColor: string;
  skinColor: string;
  dialogue: string;
  fenceSpotIndex: number;
  requirement: {
    kind: 'exact_name' | 'botched_any' | 'weapon_type' | 'category';
    label: string;
    exactName?: string;
    weaponType?: WeaponType;
    category?: GearCategory;
  };
  reward: NeighborReward;
}

export interface InteractionPrompt {
  id:
    | 'forge'
    | 'furnace'
    | 'enter_cave'
    | 'exit_cave'
    | 'descend'
    | 'hearth'
    | 'cosmic_drop'
    | 'neighbor'
    | 'space_portal'
    | 'return_earth'
    | 'enter_spaceship'
    | 'exit_spaceship'
    | 'spaceship_chest'
    | 'enter_secret_dungeon'
    | 'exit_secret_dungeon'
    | 'race_altar';
  label: string;
  keyHint: string;
}

export interface RunStats {
  maxDepthReached: number;
  oresMined: number;
  monstersDefeated: number;
  itemsForged: number;
  alloysSmelted: number;
  essencesCollected: number;
  gemsFound: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  zone: ZoneKind;
  depth: number;
  biomeName: string;
  hp: number;
  maxHp: number;
  activeTool: ToolSlot;
  weapon: ForgedGearItem;
  pickaxe: ForgedGearItem;
  armor: ForgedGearItem;
  stash: OreInventory;
  satchel: OreInventory;
  alloys: ForgedAlloy[];
  essences: number;
  satchelEssences: number;
  gems: SocketGem[];
  satchelGems: SocketGem[];
  gold: number;
  backpackGear: ForgedGearItem[];
  upgrades: ForgeUpgrades;
  effectiveUpgrades?: ForgeUpgrades;
  forgeOpen: boolean;
  furnaceOpen: boolean;
  gemModalOpen: boolean;
  backpackOpen: boolean;
  raceModalOpen?: boolean;
  settingsOpen: boolean;
  settings: GameSettings;
  muted: boolean;
  prompt: InteractionPrompt | null;
  toastText: string | null;
  activeBoss?: { name: string; title: string; hp: number; maxHp: number } | null;
  livingEnemiesCount?: number;
  lastDeathLostOres: number;
  entryDepth?: number;
  defeatedBossDepths?: number[];
  orbitCount?: number;
  cosmicDropCount?: number;
  rollCooldown?: number;
  rollMaxCooldown?: number;
  abilityCooldown?: number;
  abilityMaxCooldown?: number;
  fortuneTimer?: number;
  fortuneCooldown?: number;
  fortuneMaxCooldown?: number;
  neighborModalOpen?: boolean;
  activeNeighbor?: NeighborRequest | null;
  saveSlots?: SaveSlotSummary[];
  cheatCodesUsed?: string[];
  spaceUnlocked?: boolean;
  lastDeathWasSpace?: boolean;
  hasCosmicEquipped?: boolean;
  oxygen?: number;
  maxOxygen?: number;
  spaceshipWave?: number;
  spaceshipTotalWaves?: number;
  spaceshipCleared?: boolean;
  dungeonWave?: number;
  dungeonTotalWaves?: number;
  dungeonCleared?: boolean;
  tutorialSeen?: boolean;
  ownedRaces?: RaceId[];
  equippedRaces?: RaceId[];
  amethystOrbCount?: number;
  amethystMaxOrbs?: number;
  equippedPowerLevel?: number;
  spaceDifficultyMult?: number;
  stats: RunStats;
}
