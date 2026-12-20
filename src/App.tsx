import { useEffect, useRef, useState } from 'react';
import { BackpackModal } from './components/BackpackModal';
import { ForgeModal } from './components/ForgeModal';
import { FurnaceModal } from './components/FurnaceModal';
import { GameHud } from './components/GameHud';
import { GameOverModal } from './components/GameOverModal';
import { GemForgeModal } from './components/GemForgeModal';
import { NeighborModal } from './components/NeighborModal';
import { PauseModal } from './components/PauseModal';
import { PvpArena } from './components/PvpArena';
import { PvpModal } from './components/PvpModal';
import { RaceModal } from './components/RaceModal';
import { SaveSlotsModal, type SaveSlotsModalMode } from './components/SaveSlotsModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TutorialOverlay } from './components/TutorialOverlay';
import {
  EMPTY_INVENTORY,
  STARTER_ARMOR,
  STARTER_PICKAXE,
  STARTER_WEAPON,
} from './game/data';
import { detectTouchMobileDevice } from './game/device';
import { GameEngine } from './game/engine';
import { DEFAULT_FORGE_UPGRADES } from './game/logic';
import {
  buildPvpLoadout,
  canStartPvpMatch,
  normalizeRoomCode,
  type PvpLoadout,
} from './game/pvpLogic';
import {
  PvpNetworkClient,
  type PvpConnectionStatus,
  type PvpNetRole,
  type PvpWireMessage,
} from './game/pvpNet';
import type { RaceId } from './game/races';
import type {
  CrucibleIngredient,
  ForgedAlloy,
  ForgedGearItem,
  HudSnapshot,
  OreId,
  ToolSlot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  zone: 'surface',
  depth: 1,
  entryDepth: 1,
  biomeName: 'Garden Smithy',
  hp: 85,
  maxHp: 85,
  activeTool: 'pickaxe',
  weapon: { ...STARTER_WEAPON },
  pickaxe: { ...STARTER_PICKAXE },
  armor: { ...STARTER_ARMOR },
  stash: EMPTY_INVENTORY(),
  satchel: EMPTY_INVENTORY(),
  alloys: [],
  essences: 0,
  satchelEssences: 0,
  gems: [],
  satchelGems: [],
  gold: 0,
  backpackGear: [],
  upgrades: DEFAULT_FORGE_UPGRADES(),
  forgeOpen: false,
  furnaceOpen: false,
  gemModalOpen: false,
  backpackOpen: false,
  settingsOpen: false,
  settings: {
    screenShake: true,
    soundEnabled: true,
    autoGodHit: false,
    autoWhiteHot: false,
    autoBullseyeQuench: false,
    unbreakableGear: false,
    guaranteedOrbitReturn: false,
    santaTheme: false,
  },
  muted: false,
  prompt: null,
  toastText: null,
  livingEnemiesCount: 0,
  activeBoss: null,
  lastDeathLostOres: 0,
  defeatedBossDepths: [],
  rollCooldown: 0,
  rollMaxCooldown: 2,
  abilityCooldown: 0,
  abilityMaxCooldown: 5,
  neighborModalOpen: false,
  activeNeighbor: null,
  saveSlots: [],
  stats: {
    maxDepthReached: 1,
    oresMined: 0,
    monstersDefeated: 0,
    itemsForged: 0,
    alloysSmelted: 0,
    essencesCollected: 0,
    gemsFound: 0,
  },
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [hasSave, setHasSave] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(() => detectTouchMobileDevice());
  const [backpackTab, setBackpackTab] = useState<'inventory' | 'upgrades'>('inventory');
  const [saveSlotsModalMode, setSaveSlotsModalMode] = useState<SaveSlotsModalMode | null>(null);

  // 1v1 PvP state (serverless PeerJS WebRTC)
  const [pvpOpen, setPvpOpen] = useState(false);
  const [pvpInMatch, setPvpInMatch] = useState(false);
  const [pvpPlayerName, setPvpPlayerName] = useState(() => {
    try {
      return localStorage.getItem('hearth_hollow_pvp_name') || 'Blacksmith';
    } catch {
      return 'Blacksmith';
    }
  });
  const [pvpRole, setPvpRole] = useState<PvpNetRole | null>(null);
  const [pvpStatus, setPvpStatus] = useState<PvpConnectionStatus>('idle');
  const [pvpStatusDetail, setPvpStatusDetail] = useState('');
  const [pvpRoomCode, setPvpRoomCode] = useState('');
  const [pvpHostLoadout, setPvpHostLoadout] = useState<PvpLoadout | null>(null);
  const [pvpGuestLoadout, setPvpGuestLoadout] = useState<PvpLoadout | null>(null);
  const [pvpNoCheatsOnly, setPvpNoCheatsOnly] = useState(false);
  const [pvpMatchSanta, setPvpMatchSanta] = useState(false);

  const pvpNetRef = useRef<PvpNetworkClient | null>(null);
  const myPvpLoadout = buildPvpLoadout(
    pvpPlayerName,
    hud.weapon,
    hud.armor,
    hud.settings,
    hud.cheatCodesUsed ?? [],
  );
  const myLoadoutRef = useRef<PvpLoadout>(myPvpLoadout);
  const hostLoadoutRef = useRef<PvpLoadout | null>(pvpHostLoadout);
  const guestLoadoutRef = useRef<PvpLoadout | null>(pvpGuestLoadout);
  const noCheatsOnlyRef = useRef<boolean>(pvpNoCheatsOnly);
  const pvpRoleRef = useRef<PvpNetRole | null>(pvpRole);
  const santaThemeRef = useRef<boolean>(Boolean(hud.settings.santaTheme));

  myLoadoutRef.current = myPvpLoadout;
  hostLoadoutRef.current = pvpHostLoadout;
  guestLoadoutRef.current = pvpGuestLoadout;
  noCheatsOnlyRef.current = pvpNoCheatsOnly;
  pvpRoleRef.current = pvpRole;
  santaThemeRef.current = Boolean(hud.settings.santaTheme);

  useEffect(() => {
    const syncDevice = () => setIsTouchDevice(detectTouchMobileDevice());
    syncDevice();
    const mql = window.matchMedia?.('(pointer: coarse)');
    mql?.addEventListener?.('change', syncDevice);
    return () => {
      mql?.removeEventListener?.('change', syncDevice);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setHasSave(engine.hasSavedProgress());
    engine.startLoop();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(false);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
      pvpNetRef.current?.cleanup();
      pvpNetRef.current = null;
    };
  }, []);

  const ensurePvpNet = (): PvpNetworkClient => {
    if (pvpNetRef.current) return pvpNetRef.current;
    const client = new PvpNetworkClient({
      onStatus: (status, detail) => {
        setPvpStatus(status);
        setPvpStatusDetail(detail ?? '');
        if (status === 'waiting' && detail) {
          setPvpRoomCode(detail);
        }
        if (status === 'connected') {
          if (client.roomCode) setPvpRoomCode(client.roomCode);
          if (client.role === 'guest') {
            client.send({ type: 'lobby:hello', loadout: myLoadoutRef.current });
          } else if (client.role === 'host') {
            const hl = myLoadoutRef.current;
            setPvpHostLoadout(hl);
            client.send({
              type: 'lobby:state',
              hostLoadout: hl,
              guestLoadout: guestLoadoutRef.current,
              noCheatsOnly: noCheatsOnlyRef.current,
            });
          }
        }
      },
      onMessage: (msg: PvpWireMessage) => {
        if (msg.type === 'lobby:hello') {
          if (pvpRoleRef.current === 'host') {
            const hl = myLoadoutRef.current;
            setPvpHostLoadout(hl);
            setPvpGuestLoadout(msg.loadout);
            client.send({
              type: 'lobby:state',
              hostLoadout: hl,
              guestLoadout: msg.loadout,
              noCheatsOnly: noCheatsOnlyRef.current,
            });
          }
        } else if (msg.type === 'lobby:state') {
          setPvpHostLoadout(msg.hostLoadout);
          setPvpGuestLoadout(msg.guestLoadout);
          setPvpNoCheatsOnly(msg.noCheatsOnly);
        } else if (msg.type === 'match:start') {
          setPvpHostLoadout(msg.hostLoadout);
          setPvpGuestLoadout(msg.guestLoadout);
          setPvpMatchSanta(msg.santaTheme);
          setPvpOpen(false);
          setPvpInMatch(true);
        } else if (msg.type === 'lobby:return') {
          setPvpInMatch(false);
          setPvpOpen(true);
        } else {
          // Real-time match messages forwarded straight to mounted PvpArena
          window.dispatchEvent(new CustomEvent('hh-pvp-msg', { detail: msg }));
        }
      },
      onPeerClose: () => {
        setPvpGuestLoadout((prev) => (pvpRoleRef.current === 'host' ? null : prev));
        setPvpInMatch(false);
        setPvpOpen(true);
      },
    });
    pvpNetRef.current = client;
    return client;
  };

  const handleOpenPvp = () => {
    setPvpHostLoadout(myLoadoutRef.current);
    setPvpGuestLoadout(null);
    setPvpRole(null);
    setPvpStatus('idle');
    setPvpStatusDetail('');
    setPvpRoomCode('');
    setPvpOpen(true);
  };

  const handleUpdatePvpName = (name: string) => {
    setPvpPlayerName(name);
    try {
      localStorage.setItem('hearth_hollow_pvp_name', name);
    } catch {
      // ignore storage errors
    }
    const updated = buildPvpLoadout(
      name,
      hud.weapon,
      hud.armor,
      hud.settings,
      hud.cheatCodesUsed ?? [],
    );
    if (pvpRoleRef.current === 'host') {
      setPvpHostLoadout(updated);
      if (pvpNetRef.current?.isConnected()) {
        pvpNetRef.current.send({
          type: 'lobby:state',
          hostLoadout: updated,
          guestLoadout: guestLoadoutRef.current,
          noCheatsOnly: noCheatsOnlyRef.current,
        });
      }
    } else if (pvpRoleRef.current === 'guest') {
      setPvpGuestLoadout(updated);
      if (pvpNetRef.current?.isConnected()) {
        pvpNetRef.current.send({ type: 'lobby:hello', loadout: updated });
      }
    } else {
      setPvpHostLoadout(updated);
    }
  };

  const handleHostDuel = () => {
    const net = ensurePvpNet();
    setPvpRole('host');
    setPvpHostLoadout(myLoadoutRef.current);
    setPvpGuestLoadout(null);
    net.host();
  };

  const handleJoinDuel = (code: string) => {
    const net = ensurePvpNet();
    setPvpRole('guest');
    setPvpRoomCode(normalizeRoomCode(code));
    setPvpGuestLoadout(myLoadoutRef.current);
    net.join(code);
  };

  const handleToggleNoCheatsOnly = (enabled: boolean) => {
    setPvpNoCheatsOnly(enabled);
    if (pvpRoleRef.current === 'host' && pvpNetRef.current?.isConnected()) {
      pvpNetRef.current.send({
        type: 'lobby:state',
        hostLoadout: myLoadoutRef.current,
        guestLoadout: guestLoadoutRef.current,
        noCheatsOnly: enabled,
      });
    }
  };

  const handleStartPvpMatch = () => {
    if (pvpRoleRef.current !== 'host') return;
    const hl = myLoadoutRef.current;
    const gl = guestLoadoutRef.current;
    const gate = canStartPvpMatch(hl, gl, noCheatsOnlyRef.current);
    if (!gate.ok || !gl) return;
    const santa = santaThemeRef.current;
    setPvpHostLoadout(hl);
    setPvpGuestLoadout(gl);
    setPvpMatchSanta(santa);
    setPvpOpen(false);
    setPvpInMatch(true);
    pvpNetRef.current?.send({
      type: 'match:start',
      hostLoadout: hl,
      guestLoadout: gl,
      santaTheme: santa,
    });
  };

  const handleLeavePvpRoom = () => {
    pvpNetRef.current?.cleanup();
    pvpNetRef.current = null;
    setPvpRole(null);
    setPvpStatus('idle');
    setPvpStatusDetail('');
    setPvpRoomCode('');
    setPvpHostLoadout(myLoadoutRef.current);
    setPvpGuestLoadout(null);
    setPvpInMatch(false);
  };

  const handleClosePvp = () => {
    handleLeavePvpRoom();
    setPvpOpen(false);
  };

  const handlePvpBackToLobby = () => {
    pvpNetRef.current?.send({ type: 'lobby:return' });
    setPvpInMatch(false);
    setPvpOpen(true);
  };

  const handlePvpExit = () => {
    handleLeavePvpRoom();
    setPvpOpen(false);
  };

  const handleContinue = () => {
    engineRef.current?.startGame(false);
  };

  const handleNewGame = () => {
    if (engineRef.current?.hasSavedProgress()) {
      setSaveSlotsModalMode('archive_new_game');
      return;
    }
    engineRef.current?.startGame(true);
    setHasSave(false);
  };

  const handleConfirmArchiveNewGame = (saveName: string, replaceSlotId?: string) => {
    engineRef.current?.archiveAndStartNewGame(saveName, replaceSlotId);
    setHasSave(false);
    setSaveSlotsModalMode(null);
  };

  const handleSaveCurrentToSlot = (saveName: string, replaceSlotId?: string) => {
    engineRef.current?.saveCurrentToSlot(saveName, replaceSlotId);
  };

  const handleLoadSaveSlot = (slotId: string) => {
    const ok = engineRef.current?.loadSaveSlot(slotId) ?? false;
    if (ok) {
      setHasSave(engineRef.current?.hasSavedProgress() ?? false);
      setSaveSlotsModalMode(null);
    }
  };

  const handleRenameSaveSlot = (slotId: string, newName: string) => {
    engineRef.current?.renameSaveSlotById(slotId, newName);
  };

  const handleDeleteSaveSlot = (slotId: string) => {
    engineRef.current?.deleteSaveSlotById(slotId);
  };

  const handleSelectTool = (tool: ToolSlot) => {
    engineRef.current?.setActiveTool(tool);
  };

  const handleInteract = () => {
    engineRef.current?.interact();
  };

  const handleRopeHome = () => {
    engineRef.current?.triggerRopeHome();
  };

  const handleRoll = () => {
    engineRef.current?.triggerRoll();
  };

  const handleAbility = () => {
    engineRef.current?.triggerWeaponAbility();
  };

  const handleOpenForge = () => {
    engineRef.current?.setForgeOpen(true);
  };

  const handleCloseForge = () => {
    engineRef.current?.setForgeOpen(false);
  };

  const handleOpenFurnace = () => {
    engineRef.current?.setFurnaceOpen(true);
  };

  const handleCloseFurnace = () => {
    engineRef.current?.setFurnaceOpen(false);
  };

  const handleOpenGems = () => {
    engineRef.current?.setGemModalOpen(true);
  };

  const handleCloseGems = () => {
    engineRef.current?.setGemModalOpen(false);
  };

  const handleOpenRaces = () => {
    engineRef.current?.setRaceModalOpen(true);
  };

  const handleCloseRaces = () => {
    engineRef.current?.setRaceModalOpen(false);
  };

  const handleRollRace = () => {
    const res = engineRef.current?.rollNewRace();
    if (!res) {
      return { ok: false, message: 'Need 50 Monster Essences to roll a race!' };
    }
    setHasSave(true);
    return {
      ok: true,
      race: res.race,
      isNew: res.isNew,
      message: res.isNew
        ? `Unlocked ${res.race.name}!`
        : `Rolled ${res.race.name} (already owned).`,
    };
  };

  const handleToggleEquipRace = (raceId: RaceId) => {
    const res = engineRef.current?.toggleEquipRace(raceId) ?? {
      ok: false,
      message: 'Engine not ready.',
    };
    if (res.ok) setHasSave(true);
    return res;
  };

  const handleOpenBackpack = (initialTab: 'inventory' | 'upgrades' = 'inventory') => {
    setBackpackTab(initialTab);
    engineRef.current?.setBackpackOpen(true);
  };

  const handleCloseBackpack = () => {
    engineRef.current?.setBackpackOpen(false);
  };

  const handleStoreInBackpack = (item: ForgedGearItem) => {
    if (engineRef.current?.storeForgedInBackpack(item)) {
      setHasSave(true);
    }
  };

  const handleEquipBackpackGear = (index: number) => {
    if (engineRef.current?.equipBackpackGear(index)) {
      setHasSave(true);
    }
  };

  const handleSellOre = (oreId: OreId, amount: number) => {
    if (engineRef.current?.sellOre(oreId, amount)) {
      setHasSave(true);
    }
  };

  const handleSellBackpackGear = (index: number) => {
    if (engineRef.current?.sellBackpackGear(index)) {
      setHasSave(true);
    }
  };

  const handleUpgradeStation = (station: 'anvil' | 'hammer' | 'bellows') => {
    if (engineRef.current?.upgradeForgeStation(station)) {
      setHasSave(true);
    }
  };

  const handleUpgradeBagGem = (gemId: string) => {
    if (engineRef.current?.upgradeBagGem(gemId)) {
      setHasSave(true);
    }
  };

  const handleUpgradeWeaponGem = () => {
    if (engineRef.current?.upgradeWeaponGem()) {
      setHasSave(true);
    }
  };

  const handleFuseGem = (gemId: string) => {
    if (engineRef.current?.fuseGem(gemId)) {
      setHasSave(true);
    }
  };

  const handleEvolveBagGem = (gemId: string) => {
    if (engineRef.current?.evolveBagGem(gemId)) {
      setHasSave(true);
    }
  };

  const handleEvolveWeaponGem = () => {
    if (engineRef.current?.evolveWeaponGem()) {
      setHasSave(true);
    }
  };

  const handleSmeltAlloy = (selectedOres: OreId[]): ForgedAlloy | null => {
    const alloy = engineRef.current?.smeltAlloyAtFurnace(selectedOres) ?? null;
    if (alloy) setHasSave(true);
    return alloy;
  };

  const handleStartForge = (ingredients: CrucibleIngredient[]) => {
    const ok = engineRef.current?.startForgeSession(ingredients) ?? false;
    if (ok) setHasSave(true);
    return ok;
  };

  const handleCompleteForge = (item: ForgedGearItem) => {
    engineRef.current?.recordForgeComplete(item, false);
    setHasSave(true);
  };

  const handleOrbitLost = (lostBlueprint: ForgedGearItem) => {
    engineRef.current?.recordOrbitLost(lostBlueprint);
    setHasSave(true);
  };

  const handleOverheatForge = (salvagedAlloys: ForgedAlloy[]) => {
    engineRef.current?.recordForgeOverheat(salvagedAlloys);
    setHasSave(true);
  };

  const handleEquipForged = (item: ForgedGearItem) => {
    engineRef.current?.equipForgedItem(item, true);
    setHasSave(true);
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handlePause = () => {
    engineRef.current?.setPaused(true);
  };

  const handleResume = () => {
    engineRef.current?.setPaused(false);
  };

  const handleTitle = () => {
    setHasSave(engineRef.current?.hasSavedProgress() ?? false);
    engineRef.current?.returnToTitle();
  };

  const handleWakeAtHearth = () => {
    engineRef.current?.wakeAtHearth();
  };

  const handleOpenSettings = () => {
    engineRef.current?.setSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    engineRef.current?.setSettingsOpen(false);
  };

  const handleToggleScreenShake = (enabled: boolean) => {
    engineRef.current?.setScreenShake(enabled);
  };

  const handleToggleSound = (enabled: boolean) => {
    engineRef.current?.setSoundEnabled(enabled);
  };

  const handleToggleAutoGodHit = (enabled: boolean) => {
    engineRef.current?.setAutoGodHit(enabled);
  };

  const handleToggleAutoWhiteHot = (enabled: boolean) => {
    engineRef.current?.setAutoWhiteHot(enabled);
  };

  const handleToggleAutoBullseyeQuench = (enabled: boolean) => {
    engineRef.current?.setAutoBullseyeQuench(enabled);
  };

  const handleToggleUnbreakableGear = (enabled: boolean) => {
    engineRef.current?.setUnbreakableGear(enabled);
  };

  const handleToggleGuaranteedOrbitReturn = (enabled: boolean) => {
    engineRef.current?.setGuaranteedOrbitReturn(enabled);
  };

  const handleToggleSantaTheme = (enabled: boolean) => {
    engineRef.current?.setSantaTheme(enabled);
  };

  const handleCloseNeighborModal = () => {
    engineRef.current?.setNeighborModalOpen(false);
  };

  const handleFulfillNeighbor = (
    source: 'backpack' | 'weapon' | 'pickaxe' | 'armor',
    backpackIndex?: number,
  ) => {
    engineRef.current?.fulfillNeighborRequest(source, backpackIndex);
  };

  const handleDismissNeighbor = () => {
    engineRef.current?.dismissNeighborRequest();
  };

  const handleSetEntryDepth = (depth: number) => {
    engineRef.current?.setEntryDepth(depth);
  };

  const handleRedeemCode = (code: string) => {
    const res = engineRef.current?.redeemCode(code) ?? {
      ok: false,
      code: '',
      nextStash: hud.stash,
      nextSettings: hud.settings,
      nextGems: hud.gems,
      nextEssences: hud.essences,
      nextMaxDepthReached: hud.stats.maxDepthReached,
      message: 'Engine not ready.',
    };
    if (res.ok) {
      setHasSave(engineRef.current?.hasSavedProgress() ?? false);
    }
    return res;
  };

  const handleTouchMove = (x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  };

  const handleTouchAttackHeld = (held: boolean) => {
    engineRef.current?.setTouchAttackHeld(held);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#120e14]">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="game-canvas"
        aria-label="Hearth and Hollow 2D pixel game canvas"
        className="block w-full h-full pixel-canvas outline-none cursor-crosshair touch-none"
      />

      {hud.phase === 'title' && !pvpInMatch && (
        <TitleScreen
          hasSavedProgress={hasSave}
          maxDepthReached={hud.stats.maxDepthReached}
          saveSlotCount={(hud.saveSlots ?? []).length}
          isTouchDevice={isTouchDevice}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenPvp={handleOpenPvp}
          onOpenSaveSlots={() => setSaveSlotsModalMode('manage')}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          isTouchDevice={isTouchDevice}
          onSelectTool={handleSelectTool}
          onRoll={handleRoll}
          onAbility={handleAbility}
          onInteract={handleInteract}
          onRopeHome={handleRopeHome}
          onOpenForge={handleOpenForge}
          onOpenFurnace={handleOpenFurnace}
          onOpenGems={handleOpenGems}
          onOpenRaces={handleOpenRaces}
          onOpenBackpack={() => handleOpenBackpack('inventory')}
          onOpenSettings={handleOpenSettings}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {hud.phase === 'playing' &&
        hud.tutorialSeen === false &&
        !hud.forgeOpen &&
        !hud.furnaceOpen &&
        !hud.gemModalOpen &&
        !hud.backpackOpen &&
        !hud.raceModalOpen &&
        !hud.settingsOpen &&
        !hud.neighborModalOpen && (
          <TutorialOverlay onDismiss={() => engineRef.current?.completeTutorial()} />
        )}

      {hud.phase === 'playing' &&
        !hud.forgeOpen &&
        !hud.furnaceOpen &&
        !hud.gemModalOpen &&
        !hud.backpackOpen &&
        !hud.raceModalOpen &&
        !hud.settingsOpen &&
        isTouchDevice && (
        <TouchControls
          hud={hud}
          onMove={handleTouchMove}
          onAttackHeld={handleTouchAttackHeld}
          onRoll={handleRoll}
          onAbility={handleAbility}
          onSelectTool={handleSelectTool}
          onInteract={handleInteract}
          onRopeHome={handleRopeHome}
        />
      )}

      {hud.phase === 'playing' && hud.furnaceOpen && (
        <FurnaceModal
          hud={hud}
          onSmeltAlloy={handleSmeltAlloy}
          onSwitchToAnvil={handleOpenForge}
          onClose={handleCloseFurnace}
        />
      )}

      {hud.phase === 'playing' && hud.gemModalOpen && (
        <GemForgeModal
          hud={hud}
          onUpgradeBagGem={handleUpgradeBagGem}
          onUpgradeWeaponGem={handleUpgradeWeaponGem}
          onEvolveBagGem={handleEvolveBagGem}
          onEvolveWeaponGem={handleEvolveWeaponGem}
          onFuseGem={handleFuseGem}
          onSwitchToAnvil={handleOpenForge}
          onClose={handleCloseGems}
        />
      )}

      {hud.phase === 'playing' && hud.raceModalOpen && (
        <RaceModal
          hud={hud}
          onRollRace={handleRollRace}
          onToggleEquipRace={handleToggleEquipRace}
          onClose={handleCloseRaces}
        />
      )}

      {hud.phase === 'playing' && hud.backpackOpen && (
        <BackpackModal
          hud={hud}
          initialTab={backpackTab}
          onEquipGear={handleEquipBackpackGear}
          onSellGear={handleSellBackpackGear}
          onSellOre={handleSellOre}
          onUpgradeStation={handleUpgradeStation}
          onOpenForge={handleOpenForge}
          onClose={handleCloseBackpack}
        />
      )}

      {hud.phase === 'playing' && hud.forgeOpen && (
        <ForgeModal
          hud={hud}
          onStartForge={handleStartForge}
          onCompleteForge={handleCompleteForge}
          onOrbitLost={handleOrbitLost}
          onOverheatForge={handleOverheatForge}
          onEquipItem={handleEquipForged}
          onStoreInBackpack={handleStoreInBackpack}
          onSwitchToFurnace={handleOpenFurnace}
          onSwitchToGems={handleOpenGems}
          onOpenUpgrades={() => handleOpenBackpack('upgrades')}
          onClose={handleCloseForge}
        />
      )}

      {hud.neighborModalOpen && hud.activeNeighbor && (
        <NeighborModal
          neighbor={hud.activeNeighbor}
          hud={hud}
          onFulfill={handleFulfillNeighbor}
          onDismiss={handleDismissNeighbor}
          onClose={handleCloseNeighborModal}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          saveSlotCount={(hud.saveSlots ?? []).length}
          onResume={handleResume}
          onOpenSaveSlots={() => setSaveSlotsModalMode('manage')}
          onOpenSettings={handleOpenSettings}
          onRestart={handleNewGame}
          onTitle={handleTitle}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onWakeAtHearth={handleWakeAtHearth}
          onNewRun={handleNewGame}
        />
      )}

      {hud.settingsOpen && (
        <SettingsModal
          settings={hud.settings}
          entryDepth={hud.entryDepth ?? 1}
          maxDepthReached={hud.stats.maxDepthReached}
          onToggleScreenShake={handleToggleScreenShake}
          onToggleSound={handleToggleSound}
          onToggleAutoGodHit={handleToggleAutoGodHit}
          onToggleAutoWhiteHot={handleToggleAutoWhiteHot}
          onToggleAutoBullseyeQuench={handleToggleAutoBullseyeQuench}
          onToggleUnbreakableGear={handleToggleUnbreakableGear}
          onToggleGuaranteedOrbitReturn={handleToggleGuaranteedOrbitReturn}
          onToggleSantaTheme={handleToggleSantaTheme}
          onSetEntryDepth={handleSetEntryDepth}
          onRedeemCode={handleRedeemCode}
          onClose={handleCloseSettings}
        />
      )}

      {saveSlotsModalMode && (
        <SaveSlotsModal
          mode={saveSlotsModalMode}
          saveSlots={hud.saveSlots ?? []}
          canSaveCurrentRun={hasSave || hud.phase === 'playing' || hud.phase === 'paused'}
          defaultArchiveName={`Depth ${hud.stats.maxDepthReached} Smithy`}
          onConfirmArchiveNewGame={handleConfirmArchiveNewGame}
          onSaveCurrentToSlot={handleSaveCurrentToSlot}
          onLoadSlot={handleLoadSaveSlot}
          onRenameSlot={handleRenameSaveSlot}
          onDeleteSlot={handleDeleteSaveSlot}
          onClose={() => setSaveSlotsModalMode(null)}
        />
      )}

      {pvpOpen && !pvpInMatch && (
        <PvpModal
          myLoadout={myPvpLoadout}
          role={pvpRole}
          status={pvpStatus}
          statusDetail={pvpStatusDetail}
          roomCode={pvpRoomCode}
          hostLoadout={pvpHostLoadout}
          guestLoadout={pvpGuestLoadout}
          noCheatsOnly={pvpNoCheatsOnly}
          onUpdatePlayerName={handleUpdatePvpName}
          onHostDuel={handleHostDuel}
          onJoinDuel={handleJoinDuel}
          onToggleNoCheatsOnly={handleToggleNoCheatsOnly}
          onStartMatch={handleStartPvpMatch}
          onLeaveRoom={handleLeavePvpRoom}
          onClose={handleClosePvp}
        />
      )}

      {pvpInMatch && pvpRole && pvpHostLoadout && pvpGuestLoadout && pvpNetRef.current && (
        <PvpArena
          role={pvpRole}
          hostLoadout={pvpHostLoadout}
          guestLoadout={pvpGuestLoadout}
          santaTheme={pvpMatchSanta}
          isTouchDevice={isTouchDevice}
          muted={hud.muted}
          screenShake={hud.settings.screenShake}
          net={pvpNetRef.current}
          roomCode={pvpRoomCode}
          onToggleMute={handleToggleMute}
          onBackToLobby={handlePvpBackToLobby}
          onExit={handlePvpExit}
        />
      )}
    </main>
  );
}
