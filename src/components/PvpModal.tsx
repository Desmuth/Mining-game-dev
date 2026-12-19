import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ShieldCheck,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { GEMS } from '../game/data';
import { WEAPON_TYPE_STATS } from '../game/logic';
import {
  canStartPvpMatch,
  normalizeRoomCode,
  type PvpLoadout,
} from '../game/pvpLogic';
import type { PvpConnectionStatus, PvpNetRole } from '../game/pvpNet';
import { ElementGemIcon, WeaponIcon } from './PixelIcons';

interface PvpModalProps {
  myLoadout: PvpLoadout;
  role: PvpNetRole | null;
  status: PvpConnectionStatus;
  statusDetail: string;
  roomCode: string;
  hostLoadout: PvpLoadout | null;
  guestLoadout: PvpLoadout | null;
  noCheatsOnly: boolean;
  onUpdatePlayerName: (name: string) => void;
  onHostDuel: () => void;
  onJoinDuel: (code: string) => void;
  onToggleNoCheatsOnly: (enabled: boolean) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const LoadoutCard: React.FC<{
  title: string;
  loadout: PvpLoadout | null;
  isMe?: boolean;
}> = ({ title, loadout, isMe }) => {
  if (!loadout) {
    return (
      <div className="hearth-slot p-4 flex flex-col justify-center items-center min-h-[168px] border-dashed border-[#594a42] text-center">
        <Users className="w-7 h-7 text-[#6b5a52] mb-2" />
        <div className="font-pixel text-[10px] uppercase tracking-wider text-[#9c9188]">
          {title}
        </div>
        <p className="text-xs text-[#78716c] mt-1">Waiting for friend to join...</p>
      </div>
    );
  }

  const gemDef = loadout.gem ? GEMS[loadout.gem.type] : null;
  const wtLabel = WEAPON_TYPE_STATS[loadout.weaponType].label;

  return (
    <div
      className={`hearth-slot p-4 flex flex-col justify-between gap-3 min-h-[168px] ${
        loadout.isMaster
          ? 'border-[#facc15]/85 shadow-[0_0_14px_rgba(250,204,21,0.22)]'
          : loadout.isCosmic
            ? 'border-[#c084fc]/80 shadow-[0_0_14px_rgba(192,132,252,0.22)]'
            : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-pixel text-[10px] uppercase tracking-wider text-[#9c9188] flex items-center gap-1.5">
            <span>{title}</span>
            {isMe && <span className="text-[#f59e0b]">(You)</span>}
          </div>
          <div className="text-sm font-bold text-[#fef3c7] truncate mt-1">
            {loadout.playerName}
          </div>
        </div>

        {loadout.usedCheats ? (
          <span
            title={`Cheat codes detected: ${loadout.cheatCodesUsed.join(', ') || 'Cheat toggle active'}`}
            className="inline-flex items-center gap-1 px-2 py-1 bg-[#450a0a] border border-[#ef4444]/80 font-pixel text-[9px] text-[#fca5a5] shrink-0"
          >
            <AlertTriangle className="w-3 h-3" />
            <span>
              CHEATS{loadout.cheatCodesUsed.length > 0 ? ` (${loadout.cheatCodesUsed.length})` : ''}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#052e16] border border-[#22c55e]/70 font-pixel text-[9px] text-[#86efac] shrink-0">
            <ShieldCheck className="w-3 h-3" />
            <span>LEGIT</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 bg-[#151018] border border-[#3a302c] p-2.5">
        <WeaponIcon
          weaponType={loadout.weaponType}
          color={loadout.color}
          accent={loadout.accentColor}
          className="w-8 h-8 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div
            className={`text-xs font-semibold truncate ${
              loadout.isMaster
                ? 'text-[#fde047]'
                : loadout.isCosmic
                  ? 'text-[#f0abfc]'
                  : 'text-[#fef3c7]'
            }`}
          >
            {loadout.weaponName}
          </div>
          <div className="text-[11px] font-mono-num text-[#b9afa5] flex items-center gap-1.5 flex-wrap mt-0.5">
            <span>{wtLabel}</span>
            <span>·</span>
            <span
              className={
                loadout.isMaster
                  ? 'text-[#facc15] font-bold'
                  : loadout.isCosmic
                    ? 'text-[#38bdf8] font-bold'
                    : 'text-[#fde68a]'
              }
            >
              {loadout.qualityLabel}
            </span>
            <span>·</span>
            <span>{loadout.damage} DMG</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {gemDef && loadout.gem ? (
            <>
              <ElementGemIcon
                color={loadout.gem.evolved ? gemDef.evolvedColor : gemDef.color}
                highlight={loadout.gem.evolved ? gemDef.evolvedHighlight : gemDef.highlight}
                evolved={loadout.gem.evolved}
                className="w-4 h-4 shrink-0"
              />
              <span
                className="font-semibold truncate"
                style={{ color: loadout.gem.evolved ? gemDef.evolvedColor : gemDef.color }}
              >
                {loadout.gem.evolved ? gemDef.evolvedName : `${gemDef.name} Lv.${loadout.gem.level}`}
              </span>
            </>
          ) : (
            <span className="text-[#78716c]">No Gem Infused</span>
          )}
        </div>
        <span className="font-mono-num text-[#9c9188] shrink-0">
          {Math.round(loadout.armorDr * 100)}% DR
        </span>
      </div>
    </div>
  );
};

export const PvpModal: React.FC<PvpModalProps> = ({
  myLoadout,
  role,
  status,
  statusDetail,
  roomCode,
  hostLoadout,
  guestLoadout,
  noCheatsOnly,
  onUpdatePlayerName,
  onHostDuel,
  onJoinDuel,
  onToggleNoCheatsOnly,
  onStartMatch,
  onLeaveRoom,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  const inRoom = role !== null && (status === 'creating' || status === 'waiting' || status === 'connecting' || status === 'connected');
  const startCheck = canStartPvpMatch(hostLoadout, guestLoadout, noCheatsOnly);

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b080d]/85"
      role="dialog"
      aria-modal="true"
      data-testid="pvp-lobby-modal"
    >
      <div className="hearth-panel w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#3f332e]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#3b1c0e] border border-[#f59e0b]/70 flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5 text-[#fde68a]" />
            </div>
            <div>
              <h2 className="font-pixel text-base sm:text-lg text-[#fde68a]">
                1v1 Backyard Arena
              </h2>
              <p className="text-xs text-[#b9afa5] mt-0.5">
                Serverless PeerJS duels · Best-of-3 rounds with your equipped gear.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close PvP lobby"
            onClick={onClose}
            className="hearth-slot px-2.5 py-2 text-xs text-[#d6cec4] hover:border-[#f59e0b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Display Name */}
        {!inRoom && (
          <div className="mt-4">
            <label className="block font-pixel text-[10px] uppercase tracking-wider text-[#9c9188] mb-1.5">
              Your Duelist Name
            </label>
            <input
              type="text"
              maxLength={18}
              value={myLoadout.playerName}
              onChange={(e) => onUpdatePlayerName(e.target.value)}
              placeholder="Blacksmith"
              data-testid="pvp-name-input"
              className="w-full sm:w-72 px-3 py-2 bg-[#140e16] border border-[#594a42] text-sm text-[#fef3c7] outline-none focus:border-[#f59e0b]"
            />
          </div>
        )}

        {/* Host / Join Entry */}
        {!inRoom && (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="hearth-slot p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="font-pixel text-xs text-[#fde68a]">Host Duel</div>
                <p className="text-xs text-[#b9afa5] mt-1.5 leading-relaxed">
                  Open a private backyard ring with a short 4-letter room code and invite a friend.
                </p>
              </div>
              <button
                type="button"
                data-testid="pvp-host-btn"
                onClick={onHostDuel}
                className="w-full py-3 font-pixel text-xs bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-bold border-2 border-[#fef3c7] cursor-pointer"
              >
                Host Duel
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onJoinDuel(joinCode);
              }}
              className="hearth-slot p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="font-pixel text-xs text-[#7dd3fc]">Join Duel</div>
                <p className="text-xs text-[#b9afa5] mt-1.5">
                  Enter your friend&apos;s 4-letter room code:
                </p>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  placeholder="MOLE"
                  data-testid="pvp-code-input"
                  className="mt-2.5 w-full px-3 py-2.5 bg-[#140e16] border border-[#594a42] font-pixel text-base tracking-[0.28em] text-center uppercase text-[#fef3c7] outline-none focus:border-[#38bdf8]"
                />
              </div>
              <button
                type="submit"
                data-testid="pvp-join-btn"
                disabled={joinCode.length !== 4}
                className="w-full py-3 font-pixel text-xs bg-[#0369a1] hover:bg-[#0284c7] disabled:bg-[#27272a] disabled:text-[#71717a] disabled:border-[#3f3f46] text-[#f0f9ff] font-bold border-2 border-[#bae6fd] cursor-pointer disabled:cursor-not-allowed"
              >
                Join Duel
              </button>
            </form>
          </div>
        )}

        {/* Active Room Lobby */}
        {inRoom && (
          <div className="mt-5 space-y-4">
            <div className="hearth-slot p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-pixel text-[10px] uppercase tracking-wider text-[#9c9188]">
                  Room Code
                </div>
                <div
                  data-testid="pvp-room-code"
                  className="font-pixel text-2xl tracking-[0.25em] text-[#fde047] mt-0.5"
                >
                  {roomCode || '----'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {roomCode && (
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="hearth-slot px-3 py-2 text-xs font-pixel text-[#f5efe6] hover:border-[#f59e0b] flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="hearth-slot px-3 py-2 text-xs font-pixel text-[#fca5a5] hover:border-[#ef4444] cursor-pointer"
                >
                  Leave
                </button>
              </div>
            </div>

            {/* No-Cheats Only Toggle */}
            <div className="hearth-slot p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#fef3c7] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#4ade80]" />
                  <span>No-Cheats Only</span>
                </div>
                <p className="text-[11px] text-[#9c9188] mt-0.5">
                  Block duel start if either player redeemed gameplay cheat codes on their current save.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={noCheatsOnly}
                data-testid="pvp-nocheats-toggle"
                disabled={role !== 'host'}
                onClick={() => onToggleNoCheatsOnly(!noCheatsOnly)}
                className={`px-3 py-1.5 font-pixel text-[10px] border cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  noCheatsOnly
                    ? 'bg-[#14532d] border-[#4ade80] text-[#bbf7d0]'
                    : 'bg-[#261e20] border-[#594a42] text-[#a8a29e]'
                }`}
              >
                {noCheatsOnly ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Player Loadout Comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <LoadoutCard title="Host" loadout={hostLoadout} isMe={role === 'host'} />
              <LoadoutCard title="Challenger" loadout={guestLoadout} isMe={role === 'guest'} />
            </div>

            {/* Status & Start Duel */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-[#d6cec4]">
                {status === 'waiting' && `Share code "${roomCode}" with a friend to connect.`}
                {status === 'creating' && 'Opening PeerJS room...'}
                {status === 'connecting' && statusDetail}
                {status === 'connected' && !startCheck.ok && (
                  <span className="text-[#fca5a5]">{startCheck.reason}</span>
                )}
                {status === 'connected' && startCheck.ok && (
                  <span className="text-[#86efac]">
                    {role === 'host'
                      ? 'Both fighters ready! Press Start Duel.'
                      : 'Connected! Waiting for Host to start the duel.'}
                  </span>
                )}
              </div>

              {role === 'host' && (
                <button
                  type="button"
                  data-testid="pvp-start-duel-btn"
                  disabled={!startCheck.ok || status !== 'connected'}
                  onClick={onStartMatch}
                  className="px-6 py-3 font-pixel text-xs bg-[#d97706] hover:bg-[#f59e0b] disabled:bg-[#27272a] disabled:text-[#71717a] disabled:border-[#3f3f46] text-[#140e0a] font-bold border-2 border-[#fef3c7] cursor-pointer disabled:cursor-not-allowed"
                >
                  Start Duel
                </button>
              )}
            </div>
          </div>
        )}

        {/* My Current Loadout Preview when not in a room */}
        {!inRoom && (
          <div className="mt-5">
            <div className="font-pixel text-[10px] uppercase tracking-wider text-[#9c9188] mb-2">
              Your Equipped Loadout
            </div>
            <LoadoutCard title="Current Save" loadout={myLoadout} isMe />
          </div>
        )}

        {/* Error / Disconnect Feedback */}
        {(status === 'error' || status === 'disconnected') && statusDetail && (
          <div className="mt-4 px-3.5 py-2.5 bg-[#450a0a]/80 border border-[#ef4444]/70 text-xs text-[#fecaca]">
            {statusDetail}
          </div>
        )}
      </div>
    </div>
  );
};
