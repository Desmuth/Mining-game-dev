import React, { useRef, useState } from 'react';
import { Wind, Zap } from 'lucide-react';
import { WEAPON_TYPE_STATS, getWeaponType } from '../game/logic';
import type { HudSnapshot, ToolSlot } from '../game/types';
import { PickaxeIcon, WeaponIcon } from './PixelIcons';

interface TouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onAttackHeld: (held: boolean) => void;
  onRoll: () => void;
  onAbility: () => void;
  onSelectTool: (tool: ToolSlot) => void;
  onInteract: () => void;
  onRopeHome: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  onMove,
  onAttackHeld,
  onRoll,
  onAbility,
  onSelectTool,
  onInteract,
  onRopeHome,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const [attackPressed, setAttackPressed] = useState(false);

  const weapon = hud.weapon;
  const pickaxe = hud.pickaxe;
  const weaponType = getWeaponType(weapon);
  const isHoldingPick = hud.activeTool === 'pickaxe';
  const effectiveAbilityType = weapon.abilityWeaponType ?? weaponType;
  const abilityShort = isHoldingPick
    ? 'Fortune'
    : effectiveAbilityType === 'sword'
      ? 'Dash'
      : effectiveAbilityType === 'greataxe'
        ? 'Spin'
        : effectiveAbilityType === 'katana'
          ? 'Blink'
          : 'Throw';
  const abilityLabel = isHoldingPick ? 'Fortune' : WEAPON_TYPE_STATS[effectiveAbilityType].abilityName;
  const rollCd = hud.rollCooldown ?? 0;
  const rollIsMaster = Boolean(weapon.isMaster);
  const abilityCd = isHoldingPick ? (hud.fortuneCooldown ?? 0) : (hud.abilityCooldown ?? 0);
  const activeIsMaster = isHoldingPick ? Boolean(pickaxe.isMaster) : Boolean(weapon.isMaster);
  const fortuneActive = (hud.fortuneTimer ?? 0) > 0;

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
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
    // Small deadzone of 12% so resting thumb doesn't drift
    if (Math.hypot(normX, normY) < 0.12) {
      onMove(0, 0);
    } else {
      onMove(normX, normY);
    }
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setAttackPressed(true);
    onAttackHeld(true);
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setAttackPressed(false);
    onAttackHeld(false);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-4 pb-4 sm:px-7 sm:pb-6 touch-none select-none"
      data-testid="touch-controls"
    >
      {/* Left Thumb: Virtual Analog Joystick */}
      <div
        ref={baseRef}
        data-testid="touch-joystick"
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
        {/* Subtle cardinal crosshairs */}
        <div className="absolute inset-4 rounded-full border border-[#594a42]/45 pointer-events-none" />
        <div
          data-testid="touch-joystick-knob"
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

      {/* Right Thumb: Contextual Interact, Rope Home, Big Round Roll & Ability, Tool Swap & Primary Swing/Mine */}
      <div className="pointer-events-auto flex flex-col items-end gap-3 touch-none">
        {(hud.prompt ||
          hud.zone === 'cave' ||
          hud.zone === 'space' ||
          hud.zone === 'spaceship' ||
          hud.zone === 'dungeon') && (
          <div className="flex items-center gap-2.5">
            {(hud.zone === 'cave' ||
              hud.zone === 'space' ||
              hud.zone === 'spaceship' ||
              hud.zone === 'dungeon') && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={
                  hud.zone === 'spaceship'
                    ? 'Exit Ship'
                    : hud.zone === 'dungeon'
                      ? 'Exit Sanctum'
                      : 'Go Home'
                }
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onRopeHome();
                }}
                className="hearth-panel px-4 py-3 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-pixel text-[#bae6fd] active:border-[#38bdf8] whitespace-nowrap touch-none"
              >
                {hud.zone === 'spaceship'
                  ? 'Exit Ship'
                  : hud.zone === 'dungeon'
                    ? 'Exit Sanctum'
                    : hud.zone === 'space'
                      ? 'Go Home'
                      : 'Rope Home'}
              </button>
            )}
            {hud.prompt && (
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onInteract();
                }}
                className="px-5 py-3.5 sm:px-6 sm:py-4 bg-[#d97706] active:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs sm:text-sm font-bold border-2 border-[#fef3c7] shadow-lg whitespace-nowrap touch-none"
              >
                {hud.prompt.label}
              </button>
            )}
          </div>
        )}

        {/* Top Combat Arc: Big Circular Roll & Weapon Ability Buttons */}
        <div className="flex items-end gap-3 sm:gap-4 pr-1">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-roll-btn"
            disabled={!rollIsMaster && rollCd > 0}
            aria-label="Dodge Roll"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onRoll();
            }}
            className={`w-19 h-19 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-transform touch-none ${
              !rollIsMaster && rollCd > 0
                ? 'bg-[#17212b]/85 border-[#475569] text-[#94a3b8] opacity-75'
                : 'bg-[#0369a1] active:bg-[#0284c7] active:scale-95 border-[#bae6fd] text-[#f0f9ff] shadow-[0_0_18px_rgba(56,189,248,0.4)]'
            }`}
          >
            <Wind className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="font-pixel text-[10px] sm:text-xs font-bold pixel-text-shadow leading-none">
              Roll
            </span>
            <span className="font-mono-num text-[10px] sm:text-[11px] font-bold leading-none mt-0.5">
              {rollIsMaster ? '∞' : rollCd > 0 ? `${rollCd.toFixed(1)}s` : 'GO'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-ability-btn"
            disabled={!activeIsMaster && abilityCd > 0}
            aria-label={`Use ${abilityLabel}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onAbility();
            }}
            className={`w-19 h-19 sm:w-23 sm:h-23 rounded-full flex flex-col items-center justify-center gap-0.5 border-3 shadow-lg transition-transform touch-none ${
              !activeIsMaster && abilityCd > 0
                ? 'bg-[#261c14]/85 border-[#594a42] text-[#a8a29e] opacity-75'
                : isHoldingPick
                  ? 'bg-[#15803d] active:bg-[#16a34a] active:scale-95 border-[#fef08a] text-[#fefce8] shadow-[0_0_18px_rgba(74,222,128,0.45)]'
                  : 'bg-[#7e22ce] active:bg-[#9333ea] active:scale-95 border-[#f0abfc] text-[#fef3c7] shadow-[0_0_18px_rgba(192,132,252,0.45)]'
            }`}
          >
            <Zap className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="font-pixel text-[10px] sm:text-xs font-bold pixel-text-shadow leading-none">
              {abilityShort}
            </span>
            <span className="font-mono-num text-[10px] sm:text-[11px] font-bold leading-none mt-0.5">
              {isHoldingPick && fortuneActive
                ? `${Math.ceil(hud.fortuneTimer ?? 0)}s`
                : activeIsMaster
                  ? '∞'
                  : abilityCd > 0
                    ? `${abilityCd.toFixed(1)}s`
                    : 'OK'}
            </span>
          </button>
        </div>

        {/* Bottom Combat Row: Big Swap Tool & Giant Primary Swing/Mine Button */}
        <div className="flex items-end gap-3 sm:gap-4">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-swap-tool-btn"
            aria-label={`Swap tool (current: ${hud.activeTool === 'weapon' ? weapon.name : pickaxe.name})`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.blur();
              onSelectTool(hud.activeTool === 'weapon' ? 'pickaxe' : 'weapon');
            }}
            className="hearth-panel w-17 h-17 sm:w-21 sm:h-21 rounded-2xl flex flex-col items-center justify-center gap-1 border-2 active:border-[#f59e0b] active:scale-95 transition-transform touch-none"
          >
            {hud.activeTool === 'weapon' ? (
              <WeaponIcon
                weaponType={weaponType}
                color={weapon.color}
                accent={weapon.accentColor}
                className="w-8 h-8 sm:w-9 sm:h-9"
              />
            ) : (
              <PickaxeIcon color={pickaxe.color} accent={pickaxe.accentColor} className="w-8 h-8 sm:w-9 sm:h-9" />
            )}
            <span className="font-pixel text-[10px] sm:text-xs text-[#fde68a] leading-none">
              {hud.activeTool === 'weapon' ? 'Wep' : 'Pick'}
            </span>
          </button>

          {/* Primary Swing / Mine Button */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-attack-btn"
            aria-label={hud.activeTool === 'weapon' ? 'Attack with Weapon' : 'Mine with Pickaxe'}
            onPointerDown={handleAttackDown}
            onPointerUp={handleAttackUp}
            onPointerCancel={handleAttackUp}
            className="w-23 h-23 sm:w-27 sm:h-27 rounded-full flex flex-col items-center justify-center gap-1 border-3 border-[#fef3c7] shadow-[0_0_20px_rgba(245,158,11,0.45)] touch-none"
            style={{
              backgroundColor: attackPressed ? '#f59e0b' : '#b45309',
              transform: attackPressed ? 'scale(0.94)' : 'scale(1)',
            }}
          >
            {hud.activeTool === 'weapon' ? (
              <WeaponIcon
                weaponType={weaponType}
                color={weapon.color}
                accent={weapon.accentColor}
                className="w-9 h-9 sm:w-11 sm:h-11"
              />
            ) : (
              <PickaxeIcon color={pickaxe.color} accent={pickaxe.accentColor} className="w-9 h-9 sm:w-11 sm:h-11" />
            )}
            <span className="font-pixel text-xs sm:text-sm font-bold text-[#fef3c7] pixel-text-shadow leading-none">
              {hud.activeTool === 'weapon' ? 'Slash' : 'Mine'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
