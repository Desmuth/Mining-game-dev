import React, { useEffect, useRef, useState } from 'react';
import {
  Gamepad2,
  LogOut,
  RotateCcw,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { sound } from '../game/audio';
import { GEMS } from '../game/data';
import { WEAPON_TYPE_STATS, getGemElementalDamage } from '../game/logic';
import {
  PVP_ARENA_H,
  PVP_ARENA_W,
  PVP_PAD_BOTTOM,
  PVP_PAD_TOP,
  PVP_PAD_X,
  PVP_ROUNDS_TO_WIN,
  computePvpCameraTarget,
  computePvpRivalIndicator,
  createInitialPvpState,
  getPvpCameraZoom,
  pvpScreenToWorld,
  stepPvpSimulation,
  triggerPvpAbility,
  triggerPvpRoll,
  type PvpCameraState,
  type PvpFighterState,
  type PvpInputState,
  type PvpLoadout,
  type PvpMatchState,
  type PvpSide,
} from '../game/pvpLogic';
import type { PvpNetworkClient, PvpWireMessage } from '../game/pvpNet';
import { getPlayerSprite } from '../game/sprites';
import { ElementGemIcon, WeaponIcon } from './PixelIcons';

interface PvpArenaProps {
  role: PvpSide;
  hostLoadout: PvpLoadout;
  guestLoadout: PvpLoadout;
  santaTheme: boolean;
  isTouchDevice?: boolean;
  muted?: boolean;
  screenShake?: boolean;
  net: PvpNetworkClient;
  roomCode: string;
  onToggleMute?: () => void;
  onBackToLobby: () => void;
  onExit: () => void;
}

interface LocalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

interface LocalFloat {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ArenaHudView {
  phase: PvpMatchState['phase'];
  roundNumber: number;
  hostWins: number;
  guestWins: number;
  roundWinner: PvpMatchState['roundWinner'];
  matchWinner: PvpMatchState['matchWinner'];
  phaseTimer: number;
  hostHp: number;
  hostMaxHp: number;
  guestHp: number;
  guestMaxHp: number;
  myRollCd: number;
  myAbilityCd: number;
  hostStatuses: string[];
  guestStatuses: string[];
  rematchHostReady: boolean;
  rematchGuestReady: boolean;
}

const JOYSTICK_MAX_RADIUS = 44;

function fighterStatuses(f: PvpFighterState): string[] {
  const list: string[] = [];
  if (f.burnTimer > 0) list.push('BURN');
  if (f.freezeTimer > 0) list.push('FROZEN');
  else if (f.chillTimer > 0) list.push('SLOW');
  if (f.poisonTimer > 0) list.push('POISON');
  if (f.gravityLockTimer > 0) list.push('LOCKED');
  return list;
}

function drawWeaponSprite(
  ctx: CanvasRenderingContext2D,
  f: PvpFighterState,
  loadout: PvpLoadout,
  elapsed: number,
): void {
  const wt = loadout.weaponType;
  const gemDef = loadout.gem ? GEMS[loadout.gem.type] : null;
  const gemColor = gemDef ? (loadout.gem?.evolved ? gemDef.evolvedColor : gemDef.color) : null;
  const gemHl = gemDef ? (loadout.gem?.evolved ? gemDef.evolvedHighlight : gemDef.highlight) : null;

  let angle = f.facing > 0 ? -0.35 : Math.PI + 0.35;
  if (f.spinTimer > 0) {
    angle = elapsed * 20;
  } else if (f.swingTimer > 0) {
    const t = 1 - f.swingTimer / Math.max(0.01, f.swingDuration);
    angle = f.swingAngle + (t - 0.45) * 2.1;
    if (t > 0.14 && t < 0.8) {
      ctx.save();
      ctx.strokeStyle = loadout.isMaster
        ? '#facc15'
        : loadout.isCosmic
          ? '#e879f9'
          : (gemColor ?? loadout.accentColor);
      ctx.lineWidth = wt === 'greataxe' ? 5 : loadout.isMaster || loadout.isCosmic ? 4 : 3;
      ctx.globalAlpha = 0.82;
      const arcR = wt === 'greataxe' ? 44 : wt === 'dagger' ? 22 : wt === 'katana' ? 30 : 32;
      ctx.beginPath();
      ctx.arc(0, 0, arcR, f.swingAngle - 0.72, f.swingAngle + 0.72);
      ctx.stroke();
      ctx.restore();
    }
  } else if (f.swingCooldown > 0 && f.swingRecoveryTotal > 0.015) {
    const recT = Math.min(1, Math.max(0, 1 - f.swingCooldown / f.swingRecoveryTotal));
    const eased = recT * recT * (3 - 2 * recT);
    const endAngle = f.swingAngle + 0.55 * 2.1;
    const idleAngle = f.facing > 0 ? -0.35 : Math.PI + 0.35;
    let diff = idleAngle - endAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    angle = endAngle + diff * eased;
  }

  ctx.save();
  ctx.rotate(angle);
  const haftLen = wt === 'greataxe' ? 22 : wt === 'dagger' ? 10 : 14;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(6, -1.5, haftLen, 3);

  if (wt === 'greataxe') {
    // Symmetrical medieval double-sided battle axe
    ctx.fillStyle = '#451a03';
    ctx.fillRect(3.5, -2.5, 3, 5);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(21, -3.4, 5, 6.8);
    ctx.fillStyle = loadout.accentColor;
    ctx.fillRect(22, -2.2, 3, 4.4);

    // Top spear finial spike
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(26, -2.4);
    ctx.lineTo(34.5, 0);
    ctx.lineTo(26, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = loadout.accentColor;
    ctx.beginPath();
    ctx.moveTo(26.2, -1.2);
    ctx.lineTo(32.2, 0);
    ctx.lineTo(26.2, 1.2);
    ctx.closePath();
    ctx.fill();

    // Twin crescent blades
    for (const sgn of [-1, 1] as const) {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(21.5, sgn * 3);
      ctx.quadraticCurveTo(18.5, sgn * 9.5, 13.5, sgn * 13.5);
      ctx.quadraticCurveTo(23.5, sgn * 19, 32.5, sgn * 13);
      ctx.quadraticCurveTo(27.5, sgn * 8.5, 25, sgn * 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = loadout.color;
      ctx.beginPath();
      ctx.moveTo(22.2, sgn * 3.8);
      ctx.quadraticCurveTo(19.8, sgn * 9, 15.8, sgn * 12.2);
      ctx.quadraticCurveTo(23.5, sgn * 16.8, 30.6, sgn * 12);
      ctx.quadraticCurveTo(26.2, sgn * 8.2, 24.4, sgn * 3.8);
      ctx.closePath();
      ctx.fill();
    }
    if (gemColor) {
      ctx.fillStyle = gemColor;
      ctx.fillRect(22.5, -1.6, 2.8, 3.2);
    }
  } else if (wt === 'katana') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(16, -4.5, 2.5, 9);
    ctx.fillStyle = loadout.accentColor;
    ctx.fillRect(16.5, -3.5, 1.5, 7);
    ctx.fillStyle = loadout.color;
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.lineTo(35, -3.2);
    ctx.lineTo(37, -1.8);
    ctx.lineTo(18, 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = gemHl ?? '#f8fafc';
    ctx.fillRect(19, -1.5, 14, 1);
  } else if (wt === 'dagger') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(13, -3.5, 2.5, 7);
    ctx.fillStyle = loadout.color;
    ctx.beginPath();
    ctx.moveTo(15, -2.5);
    ctx.lineTo(25, 0);
    ctx.lineTo(15, 2.5);
    ctx.closePath();
    ctx.fill();
    if (gemColor) {
      ctx.fillStyle = gemColor;
      ctx.fillRect(15.5, -1, 4, 2);
    }
  } else {
    // Sword
    ctx.fillStyle = '#18181b';
    ctx.fillRect(16, -5.5, 3, 11);
    ctx.fillStyle = loadout.accentColor;
    ctx.fillRect(16.6, -4.4, 1.8, 8.8);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(18.5, -3.2, 16.5, 6.4);
    ctx.fillStyle = loadout.color;
    ctx.fillRect(19, -2.2, 14.5, 4.4);
    ctx.fillStyle = gemHl ?? '#f8fafc';
    ctx.fillRect(20, -1, 12, 1.6);
    if (gemColor) {
      ctx.fillStyle = gemColor;
      ctx.fillRect(16.2, -1.6, 2.4, 3.2);
    }
  }
  ctx.restore();
}

export const PvpArena: React.FC<PvpArenaProps> = ({
  role,
  hostLoadout,
  guestLoadout,
  santaTheme,
  isTouchDevice = false,
  muted = false,
  screenShake = true,
  net,
  roomCode,
  onToggleMute,
  onBackToLobby,
  onExit,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);

  const stateRef = useRef<PvpMatchState>(createInitialPvpState(hostLoadout, guestLoadout));
  const remoteInputRef = useRef<PvpInputState>({
    moveX: 0,
    moveY: 0,
    aimX: PVP_ARENA_W / 2,
    aimY: PVP_ARENA_H / 2,
    attackHeld: false,
  });
  const localInputRef = useRef<PvpInputState>({
    moveX: 0,
    moveY: 0,
    aimX: role === 'host' ? PVP_ARENA_W - 210 : 210,
    aimY: PVP_ARENA_H / 2 + 16,
    attackHeld: false,
  });
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchAttackHeldRef = useRef(false);
  const canvasAttackHeldRef = useRef(false);
  const aimModeRef = useRef<'pointer' | 'move'>('move');
  const lastMoveDirRef = useRef<{ x: number; y: number }>({
    x: role === 'host' ? 1 : -1,
    y: 0,
  });
  const keysRef = useRef<Set<string>>(new Set());
  const seenFloatIdsRef = useRef<Set<number>>(new Set());
  const seenBurstIdsRef = useRef<Set<number>>(new Set());
  const particlesRef = useRef<LocalParticle[]>([]);
  const floatsRef = useRef<LocalFloat[]>([]);
  const lastSendTimeRef = useRef(0);
  const lastHudSyncRef = useRef(0);
  const shakeTraumaRef = useRef(0);
  const screenShakeRef = useRef(screenShake);
  screenShakeRef.current = screenShake;

  const myInitFighter = role === 'host' ? stateRef.current.host : stateRef.current.guest;
  const cameraRef = useRef<PvpCameraState>({
    x: myInitFighter.x,
    y: myInitFighter.y,
    zoom: typeof window !== 'undefined' ? getPvpCameraZoom(window.innerWidth) : 2.25,
  });
  const viewportRef = useRef<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? Math.max(320, window.innerWidth) : 1280,
    h: typeof window !== 'undefined' ? Math.max(240, window.innerHeight) : 720,
  });

  const [showTouchControls, setShowTouchControls] = useState(isTouchDevice);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [attackPressed, setAttackPressed] = useState(false);

  const [hud, setHud] = useState<ArenaHudView>(() => {
    const s = stateRef.current;
    return {
      phase: s.phase,
      roundNumber: s.roundNumber,
      hostWins: s.hostWins,
      guestWins: s.guestWins,
      roundWinner: s.roundWinner,
      matchWinner: s.matchWinner,
      phaseTimer: s.phaseTimer,
      hostHp: s.host.hp,
      hostMaxHp: s.host.maxHp,
      guestHp: s.guest.hp,
      guestMaxHp: s.guest.maxHp,
      myRollCd: 0,
      myAbilityCd: 0,
      hostStatuses: [],
      guestStatuses: [],
      rematchHostReady: false,
      rematchGuestReady: false,
    };
  });

  useEffect(() => {
    if (isTouchDevice) setShowTouchControls(true);
  }, [isTouchDevice]);

  const myLoadout = role === 'host' ? hostLoadout : guestLoadout;
  const oppLoadout = role === 'host' ? guestLoadout : hostLoadout;
  const myWeaponCfg = WEAPON_TYPE_STATS[myLoadout.weaponType];
  const myWeaponGem = myLoadout.gem ? GEMS[myLoadout.gem.type] : null;
  const myWeaponElemDmg = myLoadout.gem ? getGemElementalDamage(myLoadout.gem) : 0;
  const abilityShort =
    myLoadout.weaponType === 'sword'
      ? 'Dash'
      : myLoadout.weaponType === 'greataxe'
        ? 'Spin'
        : myLoadout.weaponType === 'katana' || myLoadout.weaponType === 'master'
          ? 'Blink'
          : 'Throw';

  const consumeEventsIntoFx = (s: PvpMatchState) => {
    for (const fe of s.floatEvents) {
      if (seenFloatIdsRef.current.has(fe.id)) continue;
      seenFloatIdsRef.current.add(fe.id);
      floatsRef.current.push({
        x: fe.x,
        y: fe.y,
        text: fe.text,
        color: fe.color,
        life: 0.78,
        maxLife: 0.78,
      });
      if (fe.text.includes('IMPLODE')) {
        sound.playGravityImplosion();
        shakeTraumaRef.current = Math.min(1, shakeTraumaRef.current + 0.45);
      } else if (fe.text.includes('REFLECT')) {
        sound.playGravityPulse(false);
        shakeTraumaRef.current = Math.min(1, shakeTraumaRef.current + 0.22);
      } else if (fe.text.includes('DODGED')) {
        sound.playRoll();
      } else if (fe.text.includes('-')) {
        sound.playEnemyHit(false);
        shakeTraumaRef.current = Math.min(1, shakeTraumaRef.current + 0.16);
      }
    }
    for (const be of s.burstEvents) {
      if (seenBurstIdsRef.current.has(be.id)) continue;
      seenBurstIdsRef.current.add(be.id);
      for (let i = 0; i < be.count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 145;
        particlesRef.current.push({
          x: be.x,
          y: be.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 2 === 0 ? be.colorA : be.colorB,
          life: 0.25 + Math.random() * 0.25,
          maxLife: 0.5,
          size: 2 + Math.random() * 3,
        });
      }
    }
    if (seenFloatIdsRef.current.size > 400) seenFloatIdsRef.current.clear();
    if (seenBurstIdsRef.current.size > 400) seenBurstIdsRef.current.clear();
  };

  useEffect(() => {
    const onArenaMsg = (e: Event) => {
      const msg = (e as CustomEvent<PvpWireMessage>).detail;
      if (!msg) return;
      if (role === 'host') {
        if (msg.type === 'match:input') {
          remoteInputRef.current = msg.input;
        } else if (msg.type === 'match:action') {
          remoteInputRef.current = msg.input;
          if (msg.action === 'roll') {
            triggerPvpRoll(stateRef.current, 'guest', msg.input, Boolean(guestLoadout.isMaster));
          } else {
            triggerPvpAbility(stateRef.current, 'guest', msg.input, hostLoadout, guestLoadout);
          }
        } else if (msg.type === 'match:rematch_ready' && msg.side === 'guest') {
          stateRef.current.rematchGuestReady = true;
        }
      } else {
        if (msg.type === 'match:snapshot') {
          const prevRound = stateRef.current.roundNumber;
          if (msg.state.roundNumber !== prevRound) {
            seenFloatIdsRef.current.clear();
            seenBurstIdsRef.current.clear();
            floatsRef.current = [];
            particlesRef.current = [];
            shakeTraumaRef.current = 0;
          }
          stateRef.current = msg.state;
          consumeEventsIntoFx(msg.state);
        }
      }
    };
    window.addEventListener('hh-pvp-msg', onArenaMsg);
    return () => window.removeEventListener('hh-pvp-msg', onArenaMsg);
  }, [role, hostLoadout, guestLoadout]);

  const buildFreshLocalInput = (): PvpInputState => {
    const s = stateRef.current;
    const me = role === 'host' ? s.host : s.guest;
    const input = { ...localInputRef.current };
    if (aimModeRef.current === 'move') {
      input.aimX = me.x + lastMoveDirRef.current.x * 80;
      input.aimY = me.y + lastMoveDirRef.current.y * 80;
    }
    return input;
  };

  const performRoll = () => {
    const input = buildFreshLocalInput();
    if (role === 'host') {
      if (triggerPvpRoll(stateRef.current, 'host', input, Boolean(hostLoadout.isMaster))) {
        sound.playRoll();
      }
    } else {
      sound.playRoll();
      net.send({ type: 'match:action', action: 'roll', input });
    }
  };

  const performAbility = () => {
    const input = buildFreshLocalInput();
    if (role === 'host') {
      if (triggerPvpAbility(stateRef.current, 'host', input, hostLoadout, guestLoadout)) {
        sound.playAbility(hostLoadout.weaponType);
      }
    } else {
      sound.playAbility(guestLoadout.weaponType);
      net.send({ type: 'match:action', action: 'ability', input });
    }
  };

  const handleRematch = () => {
    if (role === 'host') {
      stateRef.current.rematchHostReady = true;
    } else {
      stateRef.current.rematchGuestReady = true;
      net.send({ type: 'match:rematch_ready', side: 'guest' });
    }
  };

  // Virtual analog joystick handlers (identical feel to normal TouchControls)
  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOYSTICK_MAX_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;

    setKnob({ x: kx, y: ky, active: true });

    const normX = kx / JOYSTICK_MAX_RADIUS;
    const normY = ky / JOYSTICK_MAX_RADIUS;
    if (Math.hypot(normX, normY) < 0.12) {
      touchMoveRef.current = { x: 0, y: 0 };
    } else {
      touchMoveRef.current = { x: normX, y: normY };
      aimModeRef.current = 'move';
    }
  };

  const resetStick = () => {
    stickPointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    touchMoveRef.current = { x: 0, y: 0 };
  };

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  const handleSlashButtonDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setAttackPressed(true);
    touchAttackHeldRef.current = true;
    localInputRef.current.attackHeld = true;
  };

  const handleSlashButtonUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setAttackPressed(false);
    touchAttackHeldRef.current = false;
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyR') {
        performRoll();
      } else if (e.code === 'KeyF') {
        performAbility();
      } else if (e.code === 'KeyM') {
        onToggleMute?.();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
      touchMoveRef.current = { x: 0, y: 0 };
      touchAttackHeldRef.current = false;
      canvasAttackHeldRef.current = false;
      localInputRef.current.attackHeld = false;
      setAttackPressed(false);
      resetStick();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  });

  // Main real-time loop with full-viewport zoomed-in camera following your fighter
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const handleResize = () => {
      const w = Math.max(320, container.clientWidth || window.innerWidth);
      const h = Math.max(240, container.clientHeight || window.innerHeight);
      viewportRef.current = { w, h };
      canvas.width = w;
      canvas.height = h;
      cameraRef.current.zoom = getPvpCameraZoom(w);
      ctx.imageSmoothingEnabled = false;
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();

    const syncMoveFromInputs = () => {
      const k = keysRef.current;
      let mx = touchMoveRef.current.x;
      let my = touchMoveRef.current.y;
      if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
      if (k.has('KeyW') || k.has('ArrowUp')) my -= 1;
      if (k.has('KeyS') || k.has('ArrowDown')) my += 1;

      const mLen = Math.hypot(mx, my);
      if (mLen > 1) {
        mx /= mLen;
        my /= mLen;
      }
      localInputRef.current.moveX = mx;
      localInputRef.current.moveY = my;

      if (mLen > 0.12) {
        const nl = Math.hypot(mx, my);
        lastMoveDirRef.current = { x: mx / nl, y: my / nl };
      }

      if (aimModeRef.current === 'move') {
        const s = stateRef.current;
        const me = role === 'host' ? s.host : s.guest;
        localInputRef.current.aimX = me.x + lastMoveDirRef.current.x * 80;
        localInputRef.current.aimY = me.y + lastMoveDirRef.current.y * 80;
      }

      localInputRef.current.attackHeld =
        k.has('Space') || canvasAttackHeldRef.current || touchAttackHeldRef.current;
    };

    const renderArena = (s: PvpMatchState, dt: number) => {
      const { w: viewW, h: viewH } = viewportRef.current;
      const me = role === 'host' ? s.host : s.guest;
      const rival = role === 'host' ? s.guest : s.host;
      const rivalLoadout = role === 'host' ? guestLoadout : hostLoadout;

      // Smoothly follow your fighter at normal-mode close zoom
      const cam = cameraRef.current;
      cam.zoom = getPvpCameraZoom(viewW);
      const target = computePvpCameraTarget(me.x, me.y, viewW, viewH, cam.zoom);
      const lerp = 1 - Math.exp(-10 * dt);
      cam.x += (target.x - cam.x) * lerp;
      cam.y += (target.y - cam.y) * lerp;

      // Screen shake decay
      shakeTraumaRef.current = Math.max(0, shakeTraumaRef.current - dt * 2.1);
      const shakeAmt =
        screenShakeRef.current && shakeTraumaRef.current > 0
          ? shakeTraumaRef.current * shakeTraumaRef.current * 8
          : 0;
      const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * 2 * shakeAmt : 0;
      const shakeY = shakeAmt > 0 ? (Math.random() - 0.5) * 2 * shakeAmt : 0;

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = santaTheme ? '#dbeafe' : '#2d5a34';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(
        Math.round(viewW / 2 + shakeX),
        Math.round(viewH / 2 + shakeY),
      );
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      // Extended garden ground outside the sparring ring so zoomed-in edges never hit void
      const ext = 380;
      const tile = 32;
      const startX = -Math.ceil(ext / tile) * tile;
      const startY = -Math.ceil(ext / tile) * tile;
      const endX = PVP_ARENA_W + ext;
      const endY = PVP_ARENA_H + ext;
      for (let y = startY; y < endY; y += tile) {
        for (let x = startX; x < endX; x += tile) {
          if (((Math.floor(x / tile) + Math.floor(y / tile)) & 1) === 0) {
            ctx.fillStyle = santaTheme ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.05)';
            ctx.fillRect(x, y, tile, tile);
          }
        }
      }

      // Cozy backyard flowers / snow tufts around the ring perimeter
      const yardDeco = [
        [24, 150, '#fde047'],
        [18, 290, '#f472b6'],
        [28, 430, '#93c5fd'],
        [PVP_ARENA_W - 28, 165, '#f472b6'],
        [PVP_ARENA_W - 22, 320, '#fde047'],
        [PVP_ARENA_W - 30, 445, '#a7f3d0'],
        [180, PVP_ARENA_H - 18, '#fde047'],
        [460, PVP_ARENA_H - 22, '#f472b6'],
        [750, PVP_ARENA_H - 16, '#93c5fd'],
        [150, 32, '#a7f3d0'],
        [480, 26, '#fde047'],
        [810, 34, '#f472b6'],
      ] as const;
      for (const [fx, fy, col] of yardDeco) {
        ctx.fillStyle = santaTheme ? '#94a3b8' : '#166534';
        ctx.fillRect(fx - 3, fy + 2, 6, 3);
        ctx.fillStyle = santaTheme ? '#f8fafc' : col;
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }

      // Side hedges / berry bushes outside the stone wall
      const bushes = [
        [-22, 110],
        [-24, 240],
        [-20, 380],
        [-22, 490],
        [PVP_ARENA_W + 6, 120],
        [PVP_ARENA_W + 8, 260],
        [PVP_ARENA_W + 6, 410],
      ];
      for (const [bx, by] of bushes) {
        ctx.fillStyle = santaTheme ? '#334155' : '#14532d';
        ctx.fillRect(bx, by, 20, 16);
        ctx.fillStyle = santaTheme ? '#cbd5e1' : '#166534';
        ctx.fillRect(bx + 2, by + 1, 16, 11);
        ctx.fillStyle = santaTheme ? '#ffffff' : '#22c55e';
        ctx.fillRect(bx + 3, by + 2, 12, 4);
      }

      // Wooden garden fence across top
      const fenceY = PVP_PAD_TOP - 28;
      ctx.fillStyle = santaTheme ? '#92613a' : '#7c4d2b';
      ctx.fillRect(-12, fenceY + 6, PVP_ARENA_W + 24, 6);
      ctx.fillRect(-12, fenceY + 18, PVP_ARENA_W + 24, 6);
      for (let x = -8; x < PVP_ARENA_W + 16; x += 28) {
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(x, fenceY, 8, 28);
        ctx.fillStyle = santaTheme ? '#f8fafc' : '#9a6539';
        ctx.fillRect(x + 1, fenceY + 1, 6, 4);
      }

      // Stone border around backyard sparring ring
      ctx.fillStyle = '#292228';
      ctx.fillRect(
        PVP_PAD_X - 8,
        PVP_PAD_TOP - 8,
        PVP_ARENA_W - PVP_PAD_X * 2 + 16,
        PVP_ARENA_H - PVP_PAD_TOP - PVP_PAD_BOTTOM + 16,
      );
      ctx.fillStyle = '#52484d';
      ctx.fillRect(
        PVP_PAD_X - 4,
        PVP_PAD_TOP - 4,
        PVP_ARENA_W - PVP_PAD_X * 2 + 8,
        PVP_ARENA_H - PVP_PAD_TOP - PVP_PAD_BOTTOM + 8,
      );

      // Dirt sparring pit
      const arenaW = PVP_ARENA_W - PVP_PAD_X * 2;
      const arenaH = PVP_ARENA_H - PVP_PAD_TOP - PVP_PAD_BOTTOM;
      ctx.fillStyle = santaTheme ? '#e2e8f0' : '#7a593a';
      ctx.fillRect(PVP_PAD_X, PVP_PAD_TOP, arenaW, arenaH);
      ctx.fillStyle = santaTheme ? '#cbd5e1' : '#6c4e32';
      for (let i = 0; i < 48; i++) {
        const px = PVP_PAD_X + ((i * 73) % (arenaW - 24)) + 10;
        const py = PVP_PAD_TOP + ((i * 137) % (arenaH - 20)) + 8;
        ctx.fillRect(px, py, 8, 5);
      }

      // Chalk duel markings
      ctx.save();
      ctx.strokeStyle = santaTheme ? 'rgba(56, 189, 248, 0.4)' : 'rgba(254, 243, 199, 0.32)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(PVP_ARENA_W / 2, PVP_PAD_TOP + 12);
      ctx.lineTo(PVP_ARENA_W / 2, PVP_ARENA_H - PVP_PAD_BOTTOM - 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PVP_ARENA_W / 2, PVP_PAD_TOP + arenaH / 2, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Corner torches / braziers
      const corners = [
        [PVP_PAD_X + 18, PVP_PAD_TOP + 18],
        [PVP_ARENA_W - PVP_PAD_X - 18, PVP_PAD_TOP + 18],
        [PVP_PAD_X + 18, PVP_ARENA_H - PVP_PAD_BOTTOM - 18],
        [PVP_ARENA_W - PVP_PAD_X - 18, PVP_ARENA_H - PVP_PAD_BOTTOM - 18],
      ];
      for (const [cx, cy] of corners) {
        const glow = 1 + Math.sin(s.elapsed * 7 + cx) * 0.14;
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38 * glow);
        grad.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
        grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, 38 * glow, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#27272a';
        ctx.fillRect(cx - 5, cy - 3, 10, 8);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(cx - 3, cy - 7, 6, 6);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 2, cy - 6, 4, 3);
      }

      // Hazards
      for (const h of s.hazards) {
        const alpha = Math.min(1, h.life / 0.5);
        ctx.save();
        if (h.kind === 'lava') {
          ctx.globalAlpha = 0.72 * alpha;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 4, h.radius, h.radius * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.ellipse(h.x, h.y + 4, h.radius * 0.55, h.radius * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (h.kind === 'ice_pillar') {
          ctx.globalAlpha = 0.85 * alpha;
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(h.x - 10, h.y - 26, 20, 32);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(h.x - 5, h.y - 30, 10, 34);
        } else if (h.kind === 'toxic_cloud') {
          ctx.globalAlpha = 0.42 * alpha;
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (h.kind === 'thunder_cloud') {
          ctx.globalAlpha = 0.2 * alpha;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.9 * alpha;
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(h.x - 18, h.y - 36, 36, 12);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(h.x - 4, h.y - 32, 8, 4);
        } else if (h.kind === 'gravity_pulse') {
          const prog = 1 - Math.max(0, h.life / h.maxLife);
          ctx.globalAlpha = 0.85 * (1 - prog * 0.7);
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(h.x, h.y, Math.max(8, h.radius * (1 - prog * 0.7)), 0, Math.PI * 2);
          ctx.stroke();
        } else if (h.kind === 'onyx_implosion') {
          const prog = 1 - Math.max(0, h.life / h.maxLife);
          ctx.globalAlpha = 0.45 + prog * 0.45;
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.radius * (1 - prog * 0.3), 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath();
          ctx.arc(h.x, h.y, Math.max(4, 22 * (1 - prog * 0.7)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Blink Slash FX trails
      for (const fx of s.blinkFx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fx.life / fx.maxLife);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Fighters (Y-sorted)
      const order: Array<[PvpFighterState, PvpLoadout]> =
        s.host.y <= s.guest.y
          ? [
              [s.host, hostLoadout],
              [s.guest, guestLoadout],
            ]
          : [
              [s.guest, guestLoadout],
              [s.host, hostLoadout],
            ];

      for (const [f, lo] of order) {
        ctx.save();
        ctx.translate(Math.round(f.x), Math.round(f.y));

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 14, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle player ring under your feet for instant clarity in close combat
        if (f.side === role) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 13, 17, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Cosmic / Master aura
        if (lo.isCosmic) {
          const p = 1 + Math.sin(s.elapsed * 5) * 0.08;
          ctx.strokeStyle = 'rgba(232,121,249,0.7)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 10, 20 * p, 9 * p, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (lo.isMaster) {
          const p = 1 + Math.sin(s.elapsed * 5.5) * 0.08;
          ctx.strokeStyle = 'rgba(250,204,21,0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 10, 20 * p, 9 * p, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (f.rollTimer > 0) {
          ctx.globalAlpha = 0.72;
          ctx.rotate((1 - f.rollTimer / 0.28) * Math.PI * 2 * f.facing);
        }

        const walkFrame: 0 | 1 =
          Math.hypot(f.vx, f.vy) > 12 ? (Math.floor(f.walkDist / 12) % 2 === 0 ? 0 : 1) : 0;
        const sprite = getPlayerSprite(walkFrame, lo.armorColor, lo.armorAccent);
        ctx.save();
        ctx.scale(f.facing, 1);
        ctx.drawImage(sprite, -16, -16, 32, 32);
        ctx.restore();

        if (f.hurtFlashTimer > 0) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(-13, -13, 26, 26);
        }
        if (f.freezeTimer > 0) {
          ctx.fillStyle = 'rgba(125,211,252,0.5)';
          ctx.fillRect(-14, -14, 28, 28);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-14, -14, 28, 28);
        }
        ctx.restore();

        // Weapon overlay in world coords
        ctx.save();
        ctx.translate(Math.round(f.x), Math.round(f.y));
        drawWeaponSprite(ctx, f, lo, s.elapsed);
        ctx.restore();

        // Compact nameplate + overhead HP bar
        const tagY = Math.round(f.y - 31);
        const barW = 42;
        ctx.fillStyle = '#09090b';
        ctx.fillRect(Math.round(f.x - barW / 2 - 1), tagY, barW + 2, 6);
        ctx.fillStyle = f.side === role ? '#22c55e' : '#ef4444';
        ctx.fillRect(
          Math.round(f.x - barW / 2),
          tagY + 1,
          Math.round(barW * Math.max(0, f.hp / Math.max(1, f.maxHp))),
          4,
        );
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.side === role ? '#fef3c7' : '#fca5a5';
        ctx.fillText(lo.playerName, Math.round(f.x), tagY - 3);
      }

      // Boomerang Daggers
      for (const dg of s.daggers) {
        ctx.save();
        ctx.translate(Math.round(dg.x), Math.round(dg.y));
        ctx.rotate(dg.rotation);
        ctx.fillStyle = '#18181b';
        ctx.fillRect(-9, -3, 18, 6);
        ctx.fillStyle = dg.isCosmic ? '#c084fc' : dg.color;
        ctx.fillRect(-7, -2, 14, 4);
        ctx.fillStyle = dg.accentColor;
        ctx.fillRect(4, -1.5, 5, 3);
        ctx.restore();
      }

      // Lightning Arcs
      for (const arc of s.lightningArcs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(arc.x1, arc.y1);
        ctx.lineTo(
          (arc.x1 + arc.x2) / 2 + (Math.random() - 0.5) * 18,
          (arc.y1 + arc.y2) / 2 + (Math.random() - 0.5) * 18,
        );
        ctx.lineTo(arc.x2, arc.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        ctx.restore();
      }

      // Floating Damage / Status Popups
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (const fl of floatsRef.current) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
        ctx.fillStyle = '#09090b';
        ctx.fillText(fl.text, Math.round(fl.x + 1), Math.round(fl.y + 1));
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, Math.round(fl.x), Math.round(fl.y));
        ctx.restore();
      }

      ctx.restore(); // End world camera transform

      // Soft ambient snowfall overlay in screen space when Santa theme is active
      if (santaTheme) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 197 + s.elapsed * (18 + (i % 5) * 6)) % (viewW + 40)) - 20;
          const sy = ((i * 131 + s.elapsed * (34 + (i % 4) * 9)) % (viewH + 40)) - 20;
          ctx.fillRect(Math.round(sx), Math.round(sy), i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
        }
      }

      // Edge-of-screen rival pointer when zoomed-in camera leaves rival out of view
      const indicator = computePvpRivalIndicator(rival.x, rival.y, viewW, viewH, cam, 48);
      if (indicator) {
        ctx.save();
        ctx.translate(Math.round(indicator.x), Math.round(indicator.y));
        ctx.save();
        ctx.rotate(indicator.angle);
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -9);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#09090b';
        ctx.fillText(rivalLoadout.playerName, 1, 22);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(rivalLoadout.playerName, 0, 21);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      syncMoveFromInputs();

      if (role === 'host') {
        const s = stateRef.current;
        stepPvpSimulation(
          s,
          localInputRef.current,
          remoteInputRef.current,
          hostLoadout,
          guestLoadout,
          dt,
        );
        consumeEventsIntoFx(s);

        if (now - lastSendTimeRef.current >= 32) {
          lastSendTimeRef.current = now;
          net.send({ type: 'match:snapshot', state: s });
          s.floatEvents = [];
          s.burstEvents = [];
        }
      } else {
        if (now - lastSendTimeRef.current >= 32) {
          lastSendTimeRef.current = now;
          net.send({ type: 'match:input', input: localInputRef.current });
        }
      }

      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        if (p.life <= 0) particlesRef.current.splice(i, 1);
      }
      for (let i = floatsRef.current.length - 1; i >= 0; i--) {
        const fl = floatsRef.current[i];
        fl.life -= dt;
        fl.y -= 34 * dt;
        if (fl.life <= 0) floatsRef.current.splice(i, 1);
      }

      renderArena(stateRef.current, dt);

      if (now - lastHudSyncRef.current >= 70) {
        lastHudSyncRef.current = now;
        const s = stateRef.current;
        const me = role === 'host' ? s.host : s.guest;
        setHud({
          phase: s.phase,
          roundNumber: s.roundNumber,
          hostWins: s.hostWins,
          guestWins: s.guestWins,
          roundWinner: s.roundWinner,
          matchWinner: s.matchWinner,
          phaseTimer: s.phaseTimer,
          hostHp: Math.ceil(s.host.hp),
          hostMaxHp: s.host.maxHp,
          guestHp: Math.ceil(s.guest.hp),
          guestMaxHp: s.guest.maxHp,
          myRollCd: me.rollCooldown,
          myAbilityCd: me.abilityCooldown,
          hostStatuses: fighterStatuses(s.host),
          guestStatuses: fighterStatuses(s.guest),
          rematchHostReady: s.rematchHostReady,
          rematchGuestReady: s.rematchGuestReady,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [role, hostLoadout, guestLoadout, santaTheme, net]);

  const updateAimFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const world = pvpScreenToWorld(
      clientX - rect.left,
      clientY - rect.top,
      rect.width,
      rect.height,
      cameraRef.current,
    );
    aimModeRef.current = 'pointer';
    localInputRef.current.aimX = world.x;
    localInputRef.current.aimY = world.y;
  };

  const didIWinMatch = hud.matchWinner === role;
  const myRematchReady = role === 'host' ? hud.rematchHostReady : hud.rematchGuestReady;
  const oppRematchReady = role === 'host' ? hud.rematchGuestReady : hud.rematchHostReady;
  const hostDrPct = Math.round(hostLoadout.armorDr * 100);
  const guestDrPct = Math.round(guestLoadout.armorDr * 100);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-30 bg-[#120e14] select-none overflow-hidden touch-none"
      data-testid="pvp-arena"
    >
      {/* Full-viewport zoomed-in backyard canvas */}
      <canvas
        ref={canvasRef}
        data-testid="pvp-canvas"
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse') {
            updateAimFromPointer(e.clientX, e.clientY);
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') {
            updateAimFromPointer(e.clientX, e.clientY);
            if (e.button === 2) {
              performAbility();
            } else {
              canvasAttackHeldRef.current = true;
              localInputRef.current.attackHeld = true;
            }
          }
        }}
        onPointerUp={() => {
          canvasAttackHeldRef.current = false;
        }}
        onPointerCancel={() => {
          canvasAttackHeldRef.current = false;
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="block w-full h-full cursor-crosshair pixel-canvas touch-none"
      />

      {/* Top HUD Overlay: HP Bars + Best-of-3 Score + Utility Icons */}
      <div className="fixed inset-x-0 top-0 z-20 pointer-events-none flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-2 p-2 sm:p-4">
        <div className="flex-1 flex items-start gap-1.5 sm:gap-3 min-w-0 max-w-4xl">
          {/* Host HP Panel */}
          <div className="hearth-panel flex-1 min-w-0 px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs">
              <span className="font-bold text-[#fde68a] truncate">
                {hostLoadout.playerName} {role === 'host' ? '(You)' : ''}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {hostDrPct > 0 && (
                  <span className="hidden md:inline font-mono-num text-[9px] font-bold px-1 py-0.5 border border-[#60a5fa]/60 bg-[#0f1c2e] text-[#bae6fd]">
                    {hostDrPct}% DR
                  </span>
                )}
                <span className="font-mono-num text-[#fef3c7] font-bold">
                  {hud.hostHp}/{hud.hostMaxHp}
                </span>
              </div>
            </div>
            <div className="h-2.5 sm:h-3 bg-[#130e14] border border-[#4d3f39] mt-1 overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.max(0, (hud.hostHp / Math.max(1, hud.hostMaxHp)) * 100)}%`,
                  backgroundColor: role === 'host' ? '#22c55e' : '#ef4444',
                }}
              />
            </div>
            {hud.hostStatuses.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 mt-1">
                {hud.hostStatuses.map((st) => (
                  <span
                    key={st}
                    className="px-1.5 py-0.5 bg-[#272025] border border-[#594a42] font-pixel text-[8px] text-[#fde68a]"
                  >
                    {st}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Best-of-3 Round Badge */}
          <div className="hearth-panel shrink-0 flex flex-col items-center px-2 py-1.5 sm:px-3.5 sm:py-2">
            <div className="font-pixel text-[9px] sm:text-[10px] text-[#f59e0b] uppercase tracking-wider whitespace-nowrap">
              R{hud.roundNumber} · {roomCode}
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 mt-1">
              <div className="flex items-center gap-1">
                {Array.from({ length: PVP_ROUNDS_TO_WIN }).map((_, i) => (
                  <span
                    key={`hw-${i}`}
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 ${
                      i < hud.hostWins
                        ? 'bg-[#facc15] border-[#fef9c3]'
                        : 'bg-[#1c161b] border-[#594a42]'
                    }`}
                  />
                ))}
              </div>
              <Swords className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#d6cec4]" />
              <div className="flex items-center gap-1">
                {Array.from({ length: PVP_ROUNDS_TO_WIN }).map((_, i) => (
                  <span
                    key={`gw-${i}`}
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 ${
                      i < hud.guestWins
                        ? 'bg-[#facc15] border-[#fef9c3]'
                        : 'bg-[#1c161b] border-[#594a42]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Guest HP Panel */}
          <div className="hearth-panel flex-1 min-w-0 px-2 py-1.5 sm:px-3 sm:py-2">
            <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-xs">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono-num text-[#fef3c7] font-bold">
                  {hud.guestHp}/{hud.guestMaxHp}
                </span>
                {guestDrPct > 0 && (
                  <span className="hidden md:inline font-mono-num text-[9px] font-bold px-1 py-0.5 border border-[#60a5fa]/60 bg-[#0f1c2e] text-[#bae6fd]">
                    {guestDrPct}% DR
                  </span>
                )}
              </div>
              <span className="font-bold text-[#7dd3fc] truncate">
                {guestLoadout.playerName} {role === 'guest' ? '(You)' : ''}
              </span>
            </div>
            <div className="h-2.5 sm:h-3 bg-[#130e14] border border-[#4d3f39] mt-1 overflow-hidden flex justify-end">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.max(0, (hud.guestHp / Math.max(1, hud.guestMaxHp)) * 100)}%`,
                  backgroundColor: role === 'guest' ? '#22c55e' : '#ef4444',
                }}
              />
            </div>
            {hud.guestStatuses.length > 0 && (
              <div className="flex flex-wrap items-center justify-end gap-1 mt-1">
                {hud.guestStatuses.map((st) => (
                  <span
                    key={st}
                    className="px-1.5 py-0.5 bg-[#272025] border border-[#594a42] font-pixel text-[8px] text-[#7dd3fc]"
                  >
                    {st}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Utility Controls (matching normal GameHud) */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            tabIndex={-1}
            data-testid="pvp-controls-toggle"
            aria-label={showTouchControls ? 'Hide joystick and touch buttons' : 'Show joystick and touch buttons'}
            title={showTouchControls ? 'Switch to Desktop Controls' : 'Show Joystick & Touch Buttons'}
            onClick={(e) => {
              e.currentTarget.blur();
              setShowTouchControls((prev) => !prev);
            }}
            className={`hearth-panel w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center transition-colors cursor-pointer ${
              showTouchControls
                ? 'border-[#f59e0b] text-[#fde68a]'
                : 'text-[#e7ded3] hover:text-[#fde68a] hover:border-[#f59e0b]'
            }`}
          >
            <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          {onToggleMute && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute [M]' : 'Mute [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="hearth-panel w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center text-[#e7ded3] hover:text-[#fde68a] hover:border-[#f59e0b] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            data-testid="pvp-exit-btn"
            aria-label="Exit duel"
            title="Exit Duel"
            onClick={(e) => {
              e.currentTarget.blur();
              onExit();
            }}
            className="hearth-panel px-2.5 h-10 sm:px-3.5 sm:h-11 flex items-center gap-1.5 text-xs font-pixel text-[#fca5a5] hover:border-[#ef4444] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>

      {/* Countdown Overlay */}
      {hud.phase === 'countdown' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center pointer-events-none">
          <div className="font-pixel text-5xl sm:text-7xl text-[#fde047] drop-shadow-[0_4px_0_#140e0a]">
            {hud.phaseTimer > 0.55 ? Math.ceil(hud.phaseTimer - 0.35) : 'FIGHT!'}
          </div>
          <div className="font-pixel text-xs text-[#fef3c7] mt-2 pixel-text-shadow">
            {myLoadout.weaponName} vs {oppLoadout.weaponName}
          </div>
        </div>
      )}

      {/* Round End Banner */}
      {hud.phase === 'round_end' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#0b080d]/55 pointer-events-none">
          <div className="hearth-panel px-8 py-6 text-center">
            <div className="font-pixel text-xs text-[#f59e0b] uppercase">
              Round {hud.roundNumber} Complete
            </div>
            <div className="font-pixel text-2xl sm:text-3xl text-[#fef3c7] mt-2">
              {hud.roundWinner === 'draw'
                ? 'DOUBLE KO!'
                : hud.roundWinner === role
                  ? 'ROUND WIN!'
                  : 'ROUND LOST'}
            </div>
          </div>
        </div>
      )}

      {/* Match End Victory / Defeat Banner + Rematch */}
      {hud.phase === 'match_end' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b080d]/72 p-4">
          <div className="hearth-panel w-full max-w-md p-6 text-center space-y-4">
            <Trophy
              className={`w-12 h-12 mx-auto ${didIWinMatch ? 'text-[#facc15]' : 'text-[#94a3b8]'}`}
            />
            <div>
              <div className="font-pixel text-xs text-[#9c9188] uppercase">
                Best of 3 Complete · {hud.hostWins} – {hud.guestWins}
              </div>
              <h2
                data-testid="pvp-match-result"
                className={`font-pixel text-3xl mt-1 ${
                  didIWinMatch ? 'text-[#fde047]' : 'text-[#f87171]'
                }`}
              >
                {didIWinMatch ? 'VICTORY!' : 'DEFEAT'}
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                type="button"
                data-testid="pvp-rematch-btn"
                disabled={myRematchReady}
                onClick={handleRematch}
                className="w-full sm:w-auto px-6 py-3 font-pixel text-xs bg-[#d97706] hover:bg-[#f59e0b] disabled:bg-[#14532d] disabled:border-[#4ade80] disabled:text-[#bbf7d0] text-[#140e0a] font-bold border-2 border-[#fef3c7] flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{myRematchReady ? 'Waiting for Rival...' : 'Rematch'}</span>
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="w-full sm:w-auto px-4 py-3 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#f5efe6] border-2 border-[#6b5a52] cursor-pointer"
              >
                Lobby
              </button>
              <button
                type="button"
                onClick={onExit}
                className="w-full sm:w-auto px-4 py-3 font-pixel text-xs bg-[#241e26] hover:bg-[#332a36] text-[#fca5a5] border-2 border-[#6b5a52] cursor-pointer"
              >
                Exit
              </button>
            </div>
            {oppRematchReady && !myRematchReady && (
              <div className="text-xs text-[#86efac]">
                {oppLoadout.playerName} wants a rematch!
              </div>
            )}
          </div>
        </div>
      )}

      {/* Normal Mode Touch Controls: Virtual Analog Joystick + Big Round Roll, Ability & Giant Slash */}
      {showTouchControls && hud.phase !== 'match_end' && (
        <div
          className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6 touch-none select-none"
          data-testid="pvp-touch-controls"
        >
          {/* Left Thumb: Virtual Analog Joystick */}
          <div
            ref={stickBaseRef}
            data-testid="pvp-touch-joystick"
            role="application"
            aria-label="Virtual movement joystick"
            onPointerDown={handleStickPointerDown}
            onPointerMove={handleStickPointerMove}
            onPointerUp={handleStickPointerUp}
            onPointerCancel={handleStickPointerUp}
            className="pointer-events-auto relative w-30 h-30 sm:w-36 sm:h-36 rounded-full flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
            style={{
              backgroundColor: 'rgba(24, 20, 26, 0.72)',
              border: '3px solid rgba(145, 118, 96, 0.8)',
              boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.6), 0 4px 14px rgba(0,0,0,0.45)',
            }}
          >
            <div className="absolute inset-4 rounded-full border border-[#594a42]/45 pointer-events-none" />
            <div
              data-testid="pvp-touch-joystick-knob"
              className="w-13 h-13 sm:w-16 sm:h-16 rounded-full pointer-events-none transition-transform duration-75"
              style={{
                transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
                backgroundColor: knob.active ? '#f59e0b' : '#b45309',
                border: '3px solid #fef3c7',
                boxShadow: knob.active
                  ? '0 0 16px rgba(245, 158, 11, 0.6)'
                  : '0 3px 8px rgba(0,0,0,0.6)',
              }}
            />
          </div>

          {/* Right Thumb: Big Round Roll & Ability + Giant Primary Slash Button */}
          <div className="pointer-events-auto flex flex-col items-end gap-3 touch-none">
            <div className="flex items-end gap-3 sm:gap-4 pr-1">
              <button
                type="button"
                tabIndex={-1}
                data-testid="pvp-roll-btn"
                disabled={hud.myRollCd > 0}
                aria-label="Dodge Roll"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  performRoll();
                }}
                className={`w-19 h-19 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-transform touch-none ${
                  hud.myRollCd > 0
                    ? 'bg-[#17212b]/85 border-[#475569] text-[#94a3b8] opacity-75'
                    : 'bg-[#0369a1] active:bg-[#0284c7] active:scale-95 border-[#bae6fd] text-[#f0f9ff] shadow-[0_0_18px_rgba(56,189,248,0.4)] cursor-pointer'
                }`}
              >
                <Wind className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="font-pixel text-[10px] sm:text-xs font-bold pixel-text-shadow leading-none">
                  Roll
                </span>
                <span className="font-mono-num text-[10px] sm:text-[11px] font-bold leading-none mt-0.5">
                  {hud.myRollCd > 0 ? `${hud.myRollCd.toFixed(1)}s` : 'GO'}
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="pvp-ability-btn"
                disabled={!myLoadout.isMaster && hud.myAbilityCd > 0}
                aria-label={`Use ${myWeaponCfg.abilityName}`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  performAbility();
                }}
                className={`w-19 h-19 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-transform touch-none ${
                  !myLoadout.isMaster && hud.myAbilityCd > 0
                    ? 'bg-[#261c14]/85 border-[#594a42] text-[#a8a29e] opacity-75'
                    : myLoadout.isMaster
                      ? 'bg-[#a16207] active:bg-[#ca8a04] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_20px_rgba(250,204,21,0.55)] cursor-pointer'
                      : 'bg-[#7e22ce] active:bg-[#9333ea] active:scale-95 border-[#f0abfc] text-[#fef3c7] shadow-[0_0_18px_rgba(192,132,252,0.45)] cursor-pointer'
                }`}
              >
                <Zap className="w-6 h-6 sm:w-7 sm:h-7" />
                <span className="font-pixel text-[10px] sm:text-xs font-bold pixel-text-shadow leading-none">
                  {abilityShort}
                </span>
                <span className="font-mono-num text-[10px] sm:text-[11px] font-bold leading-none mt-0.5">
                  {myLoadout.isMaster
                    ? '∞'
                    : hud.myAbilityCd > 0
                      ? `${hud.myAbilityCd.toFixed(1)}s`
                      : 'OK'}
                </span>
              </button>
            </div>

            <div className="flex items-end gap-3 sm:gap-4">
              {/* Giant Primary Slash Button */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="pvp-slash-btn"
                aria-label={`Attack with ${myLoadout.weaponName}`}
                onPointerDown={handleSlashButtonDown}
                onPointerUp={handleSlashButtonUp}
                onPointerCancel={handleSlashButtonUp}
                className="w-23 h-23 sm:w-27 sm:h-27 rounded-full flex flex-col items-center justify-center gap-1 border-3 border-[#fef3c7] shadow-[0_0_20px_rgba(245,158,11,0.45)] touch-none cursor-pointer"
                style={{
                  backgroundColor: attackPressed ? '#f59e0b' : '#b45309',
                  transform: attackPressed ? 'scale(0.94)' : 'scale(1)',
                }}
              >
                <WeaponIcon
                  weaponType={myLoadout.weaponType}
                  color={myLoadout.color}
                  accent={myLoadout.accentColor}
                  className="w-9 h-9 sm:w-11 sm:h-11"
                />
                <span className="font-pixel text-xs sm:text-sm font-bold text-[#fef3c7] pixel-text-shadow leading-none">
                  Slash
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Normal Mode Desktop Bottom HUD: Equipped Weapon Card + Big Round Roll & Ability Buttons */}
      {!showTouchControls && hud.phase !== 'match_end' && (
        <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between p-4 gap-3">
          <div className="hidden md:block text-xs text-[#c7bdb3] bg-[#140e16]/75 px-3 py-2 border border-[#3f332e]">
            WASD / Arrows Move · Click or Space Slash · Shift Roll · F / Right-Click Ability · M Mute
          </div>

          <div className="flex items-end gap-3 pointer-events-auto ml-auto">
            {/* Equipped Weapon Card (matching GameHud) */}
            <div
              className={`hearth-slot-active ${
                myLoadout.isMaster
                  ? 'ring-1 ring-[#facc15]/90 shadow-[0_0_14px_rgba(250,204,21,0.4)]'
                  : myLoadout.isCosmic
                    ? 'ring-1 ring-[#c084fc]/80 shadow-[0_0_12px_rgba(192,132,252,0.35)]'
                    : ''
              } px-4 py-3.5 flex items-center gap-3`}
            >
              <WeaponIcon
                weaponType={myLoadout.weaponType}
                color={myLoadout.color}
                accent={myLoadout.accentColor}
                className="w-7 h-7"
              />
              <div className="text-left leading-tight">
                <div className="text-sm font-semibold text-[#fef3c7] whitespace-nowrap flex items-center gap-1.5">
                  <span
                    className={
                      myLoadout.isMaster
                        ? 'text-[#fde047]'
                        : myLoadout.isCosmic
                          ? 'text-[#f0abfc]'
                          : ''
                    }
                  >
                    {myLoadout.weaponName}
                  </span>
                  {myWeaponGem && myLoadout.gem && (
                    <ElementGemIcon
                      color={
                        myLoadout.gem.evolved ? myWeaponGem.evolvedColor : myWeaponGem.color
                      }
                      highlight={
                        myLoadout.gem.evolved
                          ? myWeaponGem.evolvedHighlight
                          : myWeaponGem.highlight
                      }
                      evolved={myLoadout.gem.evolved}
                      className="w-4 h-4 shrink-0"
                    />
                  )}
                </div>
                <div className="text-xs text-[#b9afa5] font-mono-num whitespace-nowrap mt-0.5">
                  <span
                    className={
                      myLoadout.isMaster
                        ? 'text-[#facc15] font-bold'
                        : myLoadout.isCosmic
                          ? 'text-[#38bdf8] font-bold'
                          : ''
                    }
                  >
                    {myLoadout.qualityLabel}
                  </span>{' '}
                  · {myLoadout.damage} DMG
                  {myWeaponGem && myWeaponElemDmg > 0 && (
                    <span
                      style={{
                        color: myLoadout.gem?.evolved
                          ? myWeaponGem.evolvedColor
                          : myWeaponGem.color,
                      }}
                    >
                      {' '}
                      +{myWeaponElemDmg} {myWeaponGem.elementLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="pvp-roll-btn"
              tabIndex={-1}
              disabled={hud.myRollCd > 0}
              title="Dodge Roll with brief i-frames [Shift / R] (2s cooldown)"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                performRoll();
              }}
              className={`w-21 h-21 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-all whitespace-nowrap shrink-0 ${
                hud.myRollCd > 0
                  ? 'bg-[#17212b]/85 border-[#475569] text-[#94a3b8] opacity-75 cursor-not-allowed'
                  : 'bg-[#0369a1] hover:bg-[#0284c7] active:scale-95 border-[#bae6fd] text-[#f0f9ff] shadow-[0_0_18px_rgba(56,189,248,0.4)] cursor-pointer'
              }`}
            >
              <Wind className="w-6 h-6 sm:w-7 sm:h-7" />
              <span className="font-pixel text-[11px] font-bold leading-none pixel-text-shadow">
                Roll
              </span>
              <span className="font-mono-num text-[11px] font-bold leading-none mt-0.5">
                {hud.myRollCd > 0 ? `${hud.myRollCd.toFixed(1)}s` : '[Shift]'}
              </span>
            </button>

            <button
              type="button"
              data-testid="pvp-ability-btn"
              tabIndex={-1}
              disabled={!myLoadout.isMaster && hud.myAbilityCd > 0}
              title={
                myLoadout.isMaster
                  ? `${myWeaponCfg.abilityName}: ${myWeaponCfg.abilityDesc} [F / Right-Click] (Master: No cooldown!)`
                  : `${myWeaponCfg.abilityName}: ${myWeaponCfg.abilityDesc} [F / Right-Click] (5s cooldown)`
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                performAbility();
              }}
              className={`w-21 h-21 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-all whitespace-nowrap shrink-0 ${
                !myLoadout.isMaster && hud.myAbilityCd > 0
                  ? 'bg-[#261c14]/85 border-[#594a42] text-[#a8a29e] opacity-75 cursor-not-allowed'
                  : myLoadout.isMaster
                    ? 'bg-[#a16207] hover:bg-[#ca8a04] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_20px_rgba(250,204,21,0.55)] cursor-pointer'
                    : 'bg-[#7e22ce] hover:bg-[#9333ea] active:scale-95 border-[#f0abfc] text-[#fef3c7] shadow-[0_0_18px_rgba(192,132,252,0.45)] cursor-pointer'
              }`}
            >
              <Zap className="w-6 h-6 sm:w-7 sm:h-7" />
              <span className="font-pixel text-[11px] font-bold leading-none pixel-text-shadow">
                {abilityShort}
              </span>
              <span className="font-mono-num text-[11px] font-bold leading-none mt-0.5">
                {myLoadout.isMaster
                  ? '∞ [F]'
                  : hud.myAbilityCd > 0
                    ? `${hud.myAbilityCd.toFixed(1)}s`
                    : '[F]'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
