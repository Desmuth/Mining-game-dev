import React, { useMemo, useState } from 'react';
import { Sparkles, X, Check, Lock } from 'lucide-react';
import {
  MAX_EQUIPPED_RACES,
  RACES,
  RACES_BY_RARITY,
  RACE_RARITY_META,
  RACE_ROLL_COST,
  computeRaceBonuses,
  type RaceDef,
  type RaceId,
  type RaceRarity,
} from '../game/races';
import type { HudSnapshot } from '../game/types';
import { EssenceOrbIcon } from './PixelIcons';

interface RaceModalProps {
  hud: HudSnapshot;
  onRollRace: () => { ok: boolean; race?: RaceDef; isNew?: boolean; message: string };
  onToggleEquipRace: (raceId: RaceId) => { ok: boolean; message: string };
  onClose: () => void;
}

const TIER_ORDER: RaceRarity[] = ['mythic', 'legendary', 'epic', 'rare', 'uncommon', 'common'];

const TOTAL_WEIGHT = TIER_ORDER.reduce((sum, t) => sum + RACE_RARITY_META[t].weight, 0);

function formatChance(rarity: RaceRarity): string {
  const pct = (RACE_RARITY_META[rarity].weight / TOTAL_WEIGHT) * 100;
  return pct < 1 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}

export const RaceModal: React.FC<RaceModalProps> = ({
  hud,
  onRollRace,
  onToggleEquipRace,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | RaceRarity>('all');
  const [lastRoll, setLastRoll] = useState<{ race: RaceDef; isNew: boolean } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const ownedRaces = hud.ownedRaces ?? ['human'];
  const equippedRaces = hud.equippedRaces ?? ['human'];
  const ownedSet = useMemo(() => new Set<RaceId>(ownedRaces), [ownedRaces]);
  const equippedSet = useMemo(() => new Set<RaceId>(equippedRaces), [equippedRaces]);
  const canRoll = hud.essences >= RACE_ROLL_COST;
  const combined = useMemo(() => computeRaceBonuses(equippedRaces), [equippedRaces]);

  const combinedChips = useMemo(() => {
    const chips: string[] = [];
    const dmg = Math.round((combined.damageMult - 1) * 100);
    const gem = Math.round((combined.gemDamageMult - 1) * 100);
    const def = Math.round(combined.defenseBonus * 100);
    const hp = Math.round((combined.maxHpMult - 1) * 100);
    const spd = Math.round((combined.moveSpeedMult - 1) * 100);
    const cd = Math.round((1 - combined.cooldownMult) * 100);
    const mine = Math.round((combined.minePowerMult - 1) * 100);
    const ore = Math.round((combined.oreDropMult - 1) * 100);
    const gold = Math.round((combined.goldMult - 1) * 100);
    if (dmg > 0) chips.push(`+${dmg}% DMG`);
    if (gem > 0) chips.push(`+${gem}% Gem`);
    if (def > 0) chips.push(`+${def}% DEF`);
    if (hp > 0) chips.push(`+${hp}% HP`);
    if (spd > 0) chips.push(`+${spd}% Speed`);
    if (cd > 0) chips.push(`-${cd}% CD`);
    if (mine > 0) chips.push(`+${mine}% Mining`);
    if (ore > 0) chips.push(`+${ore}% Ores`);
    if (gold > 0) chips.push(`+${gold}% Gold`);
    if (combined.forgeLevelBonus > 0) chips.push(`Forge +${combined.forgeLevelBonus} Lv`);
    if (combined.healOnKillPct > 0) {
      chips.push(`+${Math.round(combined.healOnKillPct * 100)}% HP/Kill`);
    }
    if (combined.regenPerSecPct > 0) {
      chips.push(`+${(combined.regenPerSecPct * 100).toFixed(1)}% HP/s`);
    }
    return chips;
  }, [combined]);

  const handleRoll = () => {
    const res = onRollRace();
    setFeedback(res.message);
    if (res.ok && res.race) {
      setLastRoll({ race: res.race, isNew: Boolean(res.isNew) });
    }
  };

  const handleToggle = (raceId: RaceId) => {
    const res = onToggleEquipRace(raceId);
    setFeedback(res.message);
  };

  const visibleTiers = filter === 'all' ? TIER_ORDER : [filter];

  return (
    <div
      data-testid="race-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2.5 sm:p-4"
    >
      <div className="hearth-panel w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden border-[#a855f7]/80">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#4d3f39] bg-[#1a1322]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 text-[#e879f9] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-[#f5d0fe] leading-tight">
                Race Altar
              </h2>
              <p className="text-[11px] text-[#c4b5fd] truncate">
                Unlocked {ownedRaces.length}/{Object.keys(RACES).length} · Equip up to{' '}
                {MAX_EQUIPPED_RACES} races at once
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-2.5 py-1.5 border border-[#7e22ce]/80 bg-[#2e1065]/60 flex items-center gap-1.5">
              <EssenceOrbIcon className="w-4 h-4" />
              <span
                data-testid="race-essence-count"
                className="font-mono-num text-xs font-bold text-[#f5d0fe]"
              >
                {hud.essences}
              </span>
            </div>
            <button
              type="button"
              data-testid="race-close-btn"
              onClick={onClose}
              aria-label="Close Race Altar"
              className="w-9 h-9 flex items-center justify-center border border-[#594a42] bg-[#21191d] hover:border-[#f59e0b] text-[#e7ded3] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Roll & Equipped Summary */}
        <div className="px-4 py-3 border-b border-[#4d3f39] bg-[#16101b] flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                data-testid="race-equipped-count"
                className="font-pixel text-[11px] text-[#fde68a]"
              >
                Equipped ({equippedRaces.length}/{MAX_EQUIPPED_RACES}):
              </span>
              {Array.from({ length: MAX_EQUIPPED_RACES }).map((_, idx) => {
                const id = equippedRaces[idx];
                if (!id) {
                  return (
                    <span
                      key={`empty-${idx}`}
                      className="px-2 py-0.5 text-[11px] border border-dashed border-[#594a42] text-[#78716c]"
                    >
                      Empty Slot
                    </span>
                  );
                }
                const def = RACES[id];
                const meta = RACE_RARITY_META[def.rarity];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleToggle(id)}
                    title={`Click to unequip ${def.name}`}
                    className="px-2 py-0.5 text-[11px] font-bold border cursor-pointer hover:opacity-80"
                    style={{
                      color: def.color,
                      borderColor: meta.border,
                      backgroundColor: meta.bg,
                    }}
                  >
                    {def.name} ×
                  </button>
                );
              })}
            </div>
            {combinedChips.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {combinedChips.map((chip) => (
                  <span
                    key={chip}
                    className="font-mono-num text-[10px] px-1.5 py-0.5 border border-[#4d3f39] bg-[#1f1724] text-[#d6cec4]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid="race-roll-btn"
            disabled={!canRoll}
            onClick={handleRoll}
            className={`px-4 py-2.5 font-pixel text-xs border-2 shrink-0 flex items-center justify-center gap-2 transition-colors ${
              canRoll
                ? 'bg-[#7e22ce] hover:bg-[#9333ea] border-[#f0abfc] text-[#fef3c7] cursor-pointer shadow-[0_0_16px_rgba(192,132,252,0.35)]'
                : 'bg-[#231b26] border-[#4d3f39] text-[#78716c] cursor-not-allowed'
            }`}
          >
            <EssenceOrbIcon className="w-4 h-4" />
            <span>Roll Race · {RACE_ROLL_COST}</span>
          </button>
        </div>

        {/* Last Roll Reveal / Status Feedback */}
        {(lastRoll || feedback) && (
          <div
            className="px-4 py-2 border-b border-[#4d3f39] flex items-center justify-between gap-2 text-xs"
            style={
              lastRoll
                ? {
                    backgroundColor: RACE_RARITY_META[lastRoll.race.rarity].bg,
                  }
                : { backgroundColor: '#1b141e' }
            }
          >
            <div className="flex items-center gap-2 min-w-0">
              {lastRoll && (
                <span
                  className="font-pixel text-[10px] uppercase px-1.5 py-0.5 border shrink-0"
                  style={{
                    color: RACE_RARITY_META[lastRoll.race.rarity].color,
                    borderColor: RACE_RARITY_META[lastRoll.race.rarity].border,
                  }}
                >
                  {lastRoll.isNew ? 'NEW · ' : ''}
                  {RACE_RARITY_META[lastRoll.race.rarity].label}
                </span>
              )}
              <span className="text-[#fef3c7] truncate">
                {lastRoll
                  ? `${lastRoll.race.name} — ${lastRoll.race.summary}`
                  : feedback}
              </span>
            </div>
            {lastRoll && feedback && feedback !== '' && (
              <span className="text-[11px] text-[#d6cec4] shrink-0 hidden sm:inline">
                {feedback}
              </span>
            )}
          </div>
        )}

        {/* Tier Filter Bar */}
        <div className="px-4 py-2 border-b border-[#3a2f34] bg-[#140f18] flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 text-[11px] font-pixel border cursor-pointer whitespace-nowrap ${
              filter === 'all'
                ? 'border-[#fde047] bg-[#422006] text-[#fef08a]'
                : 'border-[#4d3f39] bg-[#1d1520] text-[#b9afa5] hover:border-[#78716c]'
            }`}
          >
            All ({Object.keys(RACES).length})
          </button>
          {TIER_ORDER.map((tier) => {
            const meta = RACE_RARITY_META[tier];
            const active = filter === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setFilter(tier)}
                className="px-2.5 py-1 text-[11px] font-pixel border cursor-pointer whitespace-nowrap"
                style={{
                  borderColor: active ? meta.border : '#4d3f39',
                  backgroundColor: active ? meta.bg : '#1d1520',
                  color: active ? meta.color : '#b9afa5',
                }}
              >
                {meta.label} ({formatChance(tier)})
              </button>
            );
          })}
        </div>

        {/* Race Roster Grid */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {visibleTiers.map((tier) => {
            const meta = RACE_RARITY_META[tier];
            const ids = RACES_BY_RARITY[tier];
            return (
              <section key={tier}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-pixel text-xs uppercase tracking-wider"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#9c9188]">
                      {ids.length} {ids.length === 1 ? 'race' : 'races'} · {formatChance(tier)} roll
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ids.map((id) => {
                    const def = RACES[id];
                    const owned = ownedSet.has(id);
                    const equipped = equippedSet.has(id);
                    const capReached = !equipped && equippedRaces.length >= MAX_EQUIPPED_RACES;
                    return (
                      <div
                        key={id}
                        data-testid={`race-card-${id}`}
                        className={`p-3 border flex flex-col justify-between gap-2 transition-opacity ${
                          owned ? 'opacity-100' : 'opacity-60'
                        }`}
                        style={{
                          borderColor: equipped ? '#fde047' : owned ? meta.border : '#3f363a',
                          backgroundColor: owned ? meta.bg : '#161119',
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-pixel text-xs font-bold truncate"
                              style={{ color: owned ? def.color : '#a8a29e' }}
                            >
                              {def.name}
                            </span>
                            {equipped ? (
                              <span className="text-[10px] font-pixel px-1.5 py-0.5 bg-[#422006] border border-[#fde047] text-[#fef08a] flex items-center gap-1 shrink-0">
                                <Check className="w-3 h-3" /> ON
                              </span>
                            ) : !owned ? (
                              <Lock className="w-3.5 h-3.5 text-[#78716c] shrink-0" />
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[#e7ded3] mt-1 leading-snug">
                            {def.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!owned || capReached}
                          onClick={() => handleToggle(id)}
                          className={`w-full py-1.5 text-[11px] font-pixel border transition-colors ${
                            equipped
                              ? 'border-[#fde047] bg-[#713f12] hover:bg-[#854d0e] text-[#fef08a] cursor-pointer'
                              : owned && !capReached
                                ? 'border-[#d6cec4]/60 bg-[#1f1724]/80 hover:bg-[#32243b] text-[#fef3c7] cursor-pointer'
                                : 'border-[#3f363a] bg-[#140f17] text-[#78716c] cursor-not-allowed'
                          }`}
                        >
                          {equipped
                            ? 'Unequip'
                            : !owned
                              ? 'Locked'
                              : capReached
                                ? `Slots Full (${MAX_EQUIPPED_RACES}/${MAX_EQUIPPED_RACES})`
                                : 'Equip'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
