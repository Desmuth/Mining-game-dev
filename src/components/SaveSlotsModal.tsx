import React, { useEffect, useState } from 'react';
import { FolderOpen, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { MAX_SAVE_SLOTS } from '../game/logic';
import type { SaveSlotSummary } from '../game/types';

export type SaveSlotsModalMode = 'manage' | 'archive_new_game';

interface SaveSlotsModalProps {
  mode: SaveSlotsModalMode;
  saveSlots: SaveSlotSummary[];
  canSaveCurrentRun: boolean;
  defaultArchiveName: string;
  onConfirmArchiveNewGame: (saveName: string, replaceSlotId?: string) => void;
  onSaveCurrentToSlot: (saveName: string, replaceSlotId?: string) => void;
  onLoadSlot: (slotId: string) => void;
  onRenameSlot: (slotId: string, newName: string) => void;
  onDeleteSlot: (slotId: string) => void;
  onClose: () => void;
}

export const SaveSlotsModal: React.FC<SaveSlotsModalProps> = ({
  mode,
  saveSlots,
  canSaveCurrentRun,
  defaultArchiveName,
  onConfirmArchiveNewGame,
  onSaveCurrentToSlot,
  onLoadSlot,
  onRenameSlot,
  onDeleteSlot,
  onClose,
}) => {
  const [archiveName, setArchiveName] = useState(defaultArchiveName);
  const [replaceSlotId, setReplaceSlotId] = useState<string>(
    saveSlots.length >= MAX_SAVE_SLOTS ? saveSlots[saveSlots.length - 1].id : '',
  );
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [quickSaveName, setQuickSaveName] = useState(defaultArchiveName);

  useEffect(() => {
    setArchiveName(defaultArchiveName);
    setQuickSaveName(defaultArchiveName);
  }, [defaultArchiveName]);

  useEffect(() => {
    if (saveSlots.length >= MAX_SAVE_SLOTS && !saveSlots.some((s) => s.id === replaceSlotId)) {
      const oldest = [...saveSlots].sort((a, b) => a.savedAt - b.savedAt)[0];
      setReplaceSlotId(oldest?.id ?? '');
    }
  }, [saveSlots, replaceSlotId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const formatTimestamp = (ms: number) => {
    try {
      return new Date(ms).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Saved';
    }
  };

  const handleSubmitArchive = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmArchiveNewGame(
      archiveName,
      saveSlots.length >= MAX_SAVE_SLOTS ? replaceSlotId : undefined,
    );
  };

  const handleCommitRename = (slotId: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      onRenameSlot(slotId, trimmed);
    }
    setEditingSlotId(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[#0b080d]/92"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-slots-title"
      data-testid="save-slots-modal"
    >
      <div className="hearth-panel w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#4d3f39]">
          <div>
            <h2 id="save-slots-title" className="font-pixel text-lg text-[#fde68a]">
              {mode === 'archive_new_game' ? 'Save Previous Game' : `Save Slots (${saveSlots.length}/${MAX_SAVE_SLOTS})`}
            </h2>
            <p className="text-xs text-[#b9afa5] mt-0.5">
              {mode === 'archive_new_game'
                ? 'Name your current progress to store it in a save slot before starting a new run.'
                : 'Name, save, load, or manage up to 3 saved adventures at any time.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save slots"
            className="hearth-slot px-3 py-1.5 flex items-center gap-1.5 text-xs text-[#e7ded3] hover:border-[#f59e0b] cursor-pointer"
          >
            <span>Close</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {mode === 'archive_new_game' && (
            <form onSubmit={handleSubmitArchive} className="hearth-slot p-4 space-y-4 border-[#f59e0b]/70">
              <div>
                <label
                  htmlFor="archive-save-name"
                  className="block font-pixel text-xs text-[#fef3c7] mb-1.5"
                >
                  Name Your Previous Save
                </label>
                <input
                  id="archive-save-name"
                  data-testid="archive-save-name-input"
                  type="text"
                  maxLength={28}
                  autoFocus
                  value={archiveName}
                  onChange={(e) => setArchiveName(e.target.value)}
                  placeholder="Enter save name..."
                  className="w-full px-3 py-2 bg-[#120e14] border-2 border-[#594a42] focus:border-[#f59e0b] text-sm text-[#fef3c7] outline-none"
                />
              </div>

              {saveSlots.length >= MAX_SAVE_SLOTS ? (
                <div className="space-y-2">
                  <div className="text-xs text-[#fca5a5] font-medium">
                    All {MAX_SAVE_SLOTS} save slots are full. Choose which slot to overwrite:
                  </div>
                  <div className="space-y-1.5">
                    {saveSlots.map((slot) => {
                      const selected = replaceSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          data-testid={`replace-slot-${slot.id}`}
                          onClick={() => setReplaceSlotId(slot.id)}
                          className={`w-full text-left px-3 py-2 border-2 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#2a2029] border-[#f59e0b]'
                              : 'bg-[#161118] border-[#3a302c] hover:border-[#6b5a52]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-pixel text-xs text-[#fef3c7] truncate">
                              {slot.name}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#b9afa5]">
                              Depth {slot.maxDepthReached} · {slot.gold}G · {slot.itemsForged} Forged
                            </div>
                          </div>
                          <span className="text-[11px] font-pixel text-[#fde68a] shrink-0">
                            {selected ? 'Overwrite' : 'Select'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#4ade80]">
                  Will be stored in Save Slot {saveSlots.length + 1} of {MAX_SAVE_SLOTS}.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="hearth-slot px-4 py-2 font-pixel text-xs text-[#d6cec4] hover:border-[#8c735f] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="confirm-archive-new-game-btn"
                  className="px-5 py-2 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer"
                >
                  Save Previous &amp; Start New
                </button>
              </div>
            </form>
          )}

          {/* Save Current Run bar when browsing slots during an active/paused session */}
          {mode === 'manage' && canSaveCurrentRun && (
            <div className="hearth-slot p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex-1">
                <label htmlFor="quick-save-name" className="block text-[11px] text-[#b9afa5] mb-1">
                  Save current progress into {saveSlots.length < MAX_SAVE_SLOTS ? 'next open slot' : 'oldest slot'}
                </label>
                <input
                  id="quick-save-name"
                  data-testid="quick-save-name-input"
                  type="text"
                  maxLength={28}
                  value={quickSaveName}
                  onChange={(e) => setQuickSaveName(e.target.value)}
                  placeholder="Save name..."
                  className="w-full px-3 py-1.5 bg-[#120e14] border border-[#594a42] focus:border-[#f59e0b] text-xs text-[#fef3c7] outline-none"
                />
              </div>
              <button
                type="button"
                data-testid="save-current-slot-btn"
                onClick={() => onSaveCurrentToSlot(quickSaveName)}
                className="px-4 py-2 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border-2 border-[#fef3c7] cursor-pointer flex items-center justify-center gap-1.5 shrink-0 sm:mt-4"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Current</span>
              </button>
            </div>
          )}

          {/* All 3 Save Slots List (hidden when archive_new_game already lists all 3 slots for overwrite) */}
          {!(mode === 'archive_new_game' && saveSlots.length >= MAX_SAVE_SLOTS) && (
          <div className="space-y-2.5">
            {Array.from({ length: MAX_SAVE_SLOTS }).map((_, idx) => {
              const slot = saveSlots[idx];
              if (!slot) {
                return (
                  <div
                    key={`empty-${idx}`}
                    data-testid={`save-slot-empty-${idx}`}
                    className="p-3.5 border border-dashed border-[#4d3f39] bg-[#141016] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-pixel text-xs text-[#8f857c]">
                        Slot {idx + 1} · Empty
                      </div>
                      <div className="text-[11px] text-[#6c625b] mt-0.5">
                        Previous games saved on New Game will appear here.
                      </div>
                    </div>
                    {mode === 'manage' && canSaveCurrentRun && (
                      <button
                        type="button"
                        data-testid={`save-to-empty-slot-${idx}`}
                        onClick={() => onSaveCurrentToSlot(quickSaveName)}
                        className="hearth-slot px-3 py-1.5 text-xs text-[#fde68a] hover:border-[#f59e0b] cursor-pointer flex items-center gap-1.5 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save Here</span>
                      </button>
                    )}
                  </div>
                );
              }

              const isEditing = editingSlotId === slot.id;
              return (
                <div
                  key={slot.id}
                  data-testid={`save-slot-card-${idx}`}
                  className="hearth-slot p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          data-testid={`rename-slot-input-${idx}`}
                          maxLength={28}
                          autoFocus
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCommitRename(slot.id);
                            if (e.key === 'Escape') setEditingSlotId(null);
                          }}
                          className="flex-1 px-2.5 py-1 bg-[#120e14] border border-[#f59e0b] text-xs text-[#fef3c7] outline-none"
                        />
                        <button
                          type="button"
                          data-testid={`save-rename-btn-${idx}`}
                          onClick={() => handleCommitRename(slot.id)}
                          className="px-2.5 py-1 bg-[#15803d] text-[#fef3c7] text-xs font-pixel border border-[#4ade80] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-xs text-[#fef3c7] truncate">
                          {slot.name}
                        </span>
                        <button
                          type="button"
                          data-testid={`rename-slot-btn-${idx}`}
                          aria-label={`Rename save ${slot.name}`}
                          onClick={() => {
                            setEditingSlotId(slot.id);
                            setEditDraft(slot.name);
                          }}
                          className="p-1 text-[#b9afa5] hover:text-[#fde68a] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="text-[11px] font-mono-num text-[#b9afa5] mt-1">
                      Depth {slot.maxDepthReached} · {slot.gold}G · {slot.itemsForged} Forged ·{' '}
                      {slot.weaponName} · {formatTimestamp(slot.savedAt)}
                    </div>
                  </div>

                  {mode === 'manage' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`load-slot-btn-${idx}`}
                        onClick={() => onLoadSlot(slot.id)}
                        className="px-3.5 py-1.5 bg-[#d97706] hover:bg-[#f59e0b] text-[#140e0a] font-pixel text-xs font-bold border border-[#fef3c7] cursor-pointer flex items-center gap-1.5"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Load</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`delete-slot-btn-${idx}`}
                        aria-label={`Delete save ${slot.name}`}
                        onClick={() => onDeleteSlot(slot.id)}
                        className="p-1.5 bg-[#2a1618] hover:bg-[#451a1d] text-[#fca5a5] border border-[#7f1d1d] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          )}
        </div>
      </div>
    </div>
  );
};
