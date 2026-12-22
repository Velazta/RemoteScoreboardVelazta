"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GripVertical,
  Layers,
  Link2,
  Ungroup,
  Trash2,
  ChevronUp,
  ChevronDown,
  Pencil,
  Check,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Lock,
  Unlock,
} from "lucide-react";
import { FontPicker } from "./FontPicker";
import { TextStyleButton } from "./TextStyleButton";
import { useScoreboardStore, type CustomElementState } from "@/store/useScoreboardStore";
import type { TextAlignment } from "@/types/database";
import type { PreviewSceneId } from "@/types/scene";
import { getElementSceneId } from "@/lib/sceneHelpers";
import {
  reconcileBoardRows,
  groupPanelIntoRow,
  reorderPanelToRow,
  ungroupPanel,
  moveRowByDelta,
  renameGroupRow,
  type BoardRow,
} from "@/lib/panelBoard";
import {
  isStyleGroupableElement,
  getSyncStylePatchFromLeader,
  getElementDisplayLabel,
  getDefaultStyleGroupTitle,
  loadPersistedStyleGroups,
  savePersistedStyleGroups,
} from "@/lib/styleGroupHelpers";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

const ALIGNMENTS: Array<{
  type: TextAlignment;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: "left", label: "Align left", Icon: AlignLeft },
  { type: "center", label: "Align center", Icon: AlignCenter },
  { type: "right", label: "Align right", Icon: AlignRight },
  { type: "justify", label: "Justify", Icon: AlignJustify },
];

function getElementAccent(el: CustomElementState): string {
  if (el.metadata?.accentColor) return el.metadata.accentColor;
  if (el.type === "counter") return "#06b6d4";
  if (el.type === "text") return "#38bdf8";
  return "#10b981";
}

/* -------------------------------------------------------------------------- */
/* Inline Editable Title for Style Groups & Single Elements                   */
/* -------------------------------------------------------------------------- */
const EditableStyleTitle = React.memo(function EditableStyleTitle({
  value,
  fallback,
  onSave,
}: {
  value: string;
  fallback: string;
  onSave: (next: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  const startEdit = () => {
    setDraft(value);
    setEditing(true);
    requestAnimationFrame(() => inputRef.current?.select());
  };

  const commit = () => {
    onSave(draft.trim() || fallback);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setDraft(value);
              setEditing(false);
            }
          }}
          aria-label="Edit style group name"
          autoComplete="off"
          className={`min-w-0 flex-1 rounded-[6px] bg-[#242428] border border-cyan-400/70 px-2.5 py-1 text-sm text-white font-montserrat font-semibold ${FOCUS_RING}`}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={commit}
          aria-label="Save style group name"
          className={`p-1.5 rounded-[6px] bg-cyan-500 hover:bg-cyan-400 text-[#141416] cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={startEdit}
      aria-label={`Rename ${value}`}
      title="Click to rename"
      className={`group flex items-center gap-2 min-w-0 text-left rounded-[6px] px-1.5 py-1 -ml-1.5 hover:bg-white/5 cursor-pointer transition-colors ${FOCUS_RING}`}
    >
      <span className="font-montserrat font-semibold text-sm sm:text-base text-white uppercase tracking-wide truncate">
        {value}
      </span>
      <Pencil
        className="w-3.5 h-3.5 text-zinc-400 opacity-70 group-hover:opacity-100 group-hover:text-white shrink-0 transition-opacity"
        aria-hidden="true"
      />
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* Compact Position Row for an Element inside a Style Card                    */
/* -------------------------------------------------------------------------- */
const CompactPositionRow = React.memo(function CompactPositionRow({
  element,
  isGrouped,
  isBeingDragged,
  isArmed,
  onArmDrag,
  onDisarmDrag,
  onDragStart,
  onDragEnd,
  onUpdate,
  onUngroup,
  onDelete,
}: {
  element: CustomElementState;
  isGrouped: boolean;
  isBeingDragged: boolean;
  isArmed: boolean;
  onArmDrag: () => void;
  onDisarmDrag: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onUpdate: (id: string, patch: Partial<CustomElementState>) => void;
  onUngroup: (id: string) => void;
  onDelete: (el: CustomElementState) => void;
}) {
  const isLocked = Boolean(element.isLocked);
  const accent = getElementAccent(element);
  const displayLabel = getElementDisplayLabel(element);

  return (
    <div
      draggable={isArmed}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 py-3.5 first:pt-2 last:pb-0 transition-opacity ${
        isBeingDragged ? "opacity-45" : "opacity-100"
      }`}
    >
      {/* Element Identity + Drag Handle (allows dragging out of group) */}
      <div className="flex items-center gap-2.5 min-w-0 lg:w-52 shrink-0">
        {isGrouped ? (
          <button
            type="button"
            onPointerDown={onArmDrag}
            onPointerUp={() => setTimeout(onDisarmDrag, 0)}
            aria-label={`Drag ${displayLabel} out of style group`}
            title="Drag onto a divider line to separate style, or onto another card to move"
            className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors ${FOCUS_RING}`}
          >
            <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ) : null}
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: accent }}
          aria-hidden="true"
        />
        <span className="text-xs font-montserrat font-semibold text-zinc-200 uppercase tracking-wider truncate">
          {displayLabel}
        </span>
      </div>

      {/* X, Y, W inputs */}
      <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
          <label
            htmlFor={`pos-x-${element.id}`}
            className="text-xs font-bold shrink-0"
            style={{ color: accent }}
          >
            X
          </label>
          <input
            id={`pos-x-${element.id}`}
            type="number"
            inputMode="numeric"
            value={element.x}
            disabled={isLocked}
            onChange={(e) => onUpdate(element.id, { x: Number(e.target.value) || 0 })}
            className={`w-full min-w-0 bg-transparent text-sm text-white font-mono tabular-nums text-center disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
          />
        </div>

        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
          <label
            htmlFor={`pos-y-${element.id}`}
            className="text-xs font-bold shrink-0"
            style={{ color: accent }}
          >
            Y
          </label>
          <input
            id={`pos-y-${element.id}`}
            type="number"
            inputMode="numeric"
            value={element.y}
            disabled={isLocked}
            onChange={(e) => onUpdate(element.id, { y: Number(e.target.value) || 0 })}
            className={`w-full min-w-0 bg-transparent text-sm text-white font-mono tabular-nums text-center disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
          />
        </div>

        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
          <label
            htmlFor={`pos-w-${element.id}`}
            className="text-xs font-bold shrink-0"
            style={{ color: accent }}
          >
            W
          </label>
          <input
            id={`pos-w-${element.id}`}
            type="number"
            inputMode="numeric"
            value={element.width}
            disabled={isLocked}
            onChange={(e) => onUpdate(element.id, { width: Number(e.target.value) || 0 })}
            className={`w-full min-w-0 bg-transparent text-sm text-white font-mono tabular-nums text-center disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
          />
        </div>
      </div>

      {/* Alignment + Lock + Ungroup + Delete */}
      <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
        <div className="flex items-center bg-[#242428] border border-white/10 rounded-[8px] p-1 gap-0.5">
          {ALIGNMENTS.map(({ type, label, Icon }) => {
            const isActive = element.align === type;
            return (
              <button
                key={type}
                type="button"
                disabled={isLocked}
                aria-label={`${label} for ${displayLabel}`}
                aria-pressed={isActive}
                onClick={() => onUpdate(element.id, { align: type })}
                className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-[5px] transition-colors cursor-pointer ${
                  isLocked ? "opacity-40 cursor-not-allowed" : ""
                } ${
                  isActive
                    ? "bg-cyan-500/20 text-cyan-300"
                    : "text-zinc-400 hover:text-white"
                } ${FOCUS_RING}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onUpdate(element.id, { isLocked: !isLocked })}
          aria-label={isLocked ? `Unlock ${displayLabel}` : `Lock ${displayLabel}`}
          title={isLocked ? "Unlock position" : "Lock position"}
          className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-[8px] border transition-colors cursor-pointer ${
            isLocked
              ? "bg-amber-500/15 border-amber-400/50 text-amber-300"
              : "bg-[#242428] border-white/10 text-zinc-300 hover:text-white"
          } ${FOCUS_RING}`}
        >
          {isLocked ? (
            <Lock className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Unlock className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {isGrouped ? (
          <button
            type="button"
            onClick={() => onUngroup(element.id)}
            aria-label={`Ungroup ${displayLabel} into separate style`}
            title="Separate into its own style card"
            className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer ${FOCUS_RING}`}
          >
            <Ungroup className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onDelete(element)}
          aria-label={`Delete ${displayLabel}`}
          title={`Delete ${displayLabel}`}
          className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 text-zinc-300 hover:text-red-400 transition-colors cursor-pointer ${FOCUS_RING}`}
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});

/* -------------------------------------------------------------------------- */
/* Reorder Divider Zone between Style Cards                                   */
/* -------------------------------------------------------------------------- */
function StyleReorderZone({
  isDraggingAny,
  isActive,
  onDragOver,
  onDragLeave,
  onDrop,
}: {
  isDraggingAny: boolean;
  isActive: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}) {
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`w-full flex items-center justify-center rounded-[8px] transition-[height,background-color,border-color] duration-150 ${
        isDraggingAny ? "h-7 my-0.5" : "h-2"
      } ${
        isActive
          ? "bg-cyan-500/15 border border-dashed border-cyan-400"
          : isDraggingAny
          ? "border border-dashed border-white/10 hover:border-cyan-400/50"
          : "border border-transparent"
      }`}
    >
      {isActive ? (
        <span className="text-[11px] font-montserrat font-semibold uppercase tracking-wider text-cyan-300 select-none pointer-events-none">
          Drop here as independent style card
        </span>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Link Style Menu (tap & keyboard alternative to drag-to-group)              */
/* -------------------------------------------------------------------------- */
function LinkStyleMenu({
  sourceElementId,
  sourceRowId,
  targets,
  onMergeInto,
}: {
  sourceElementId: string;
  sourceRowId: string;
  targets: Array<{ rowId: string; label: string }>;
  onMergeInto: (elementId: string, targetRowId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const validTargets = targets.filter((t) => t.rowId !== sourceRowId);
  if (validTargets.length === 0) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Merge style with another card"
        aria-expanded={open}
        title="Merge into shared style group"
        className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
      >
        <Link2 className="w-4 h-4" aria-hidden="true" />
      </button>

      {open ? (
        <div className="absolute right-0 top-full mt-1.5 w-56 bg-[#1A1A1E] border border-white/15 rounded-[10px] shadow-2xl p-1.5 z-50 origin-top-right animate-popover-in">
          <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Share Style With
          </div>
          {validTargets.map((target) => (
            <button
              key={target.rowId}
              type="button"
              onClick={() => {
                onMergeInto(sourceElementId, target.rowId);
                setOpen(false);
              }}
              className={`w-full text-left px-2.5 py-2 rounded-[6px] text-xs text-zinc-200 hover:bg-white/10 hover:text-white truncate cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              {target.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main StyleGroupBoard                                                       */
/* -------------------------------------------------------------------------- */
export default function StyleGroupBoard({ sceneId = "main" }: { sceneId?: PreviewSceneId }) {
  const matchId = useScoreboardStore((s) => s.matchId);
  const layoutId = useScoreboardStore((s) => s.layout.id);
  const customElements = useScoreboardStore((s) => s.customElements);
  const updateCustomElement = useScoreboardStore((s) => s.updateCustomElement);
  const batchUpdateCustomElements = useScoreboardStore((s) => s.batchUpdateCustomElements);
  const deleteCustomElement = useScoreboardStore((s) => s.deleteCustomElement);
  const deleteExtraTeam = useScoreboardStore((s) => s.deleteExtraTeam);

  const storageScopeId = matchId ? (sceneId === "main" ? matchId : `${matchId}:${sceneId}`) : null;
  const [savedRows, setSavedRows] = useState<BoardRow[]>([]);
  const loadedScopeRef = useRef<string | null>(null);

  const [armedElementId, setArmedElementId] = useState<string | null>(null);
  const [draggingElementId, setDraggingElementId] = useState<string | null>(null);
  const [groupHoverRowId, setGroupHoverRowId] = useState<string | null>(null);
  const [reorderHoverKey, setReorderHoverKey] = useState<string | null>(null);

  useEffect(() => {
    if (!storageScopeId || loadedScopeRef.current === storageScopeId) return;
    loadedScopeRef.current = storageScopeId;
    const loaded = loadPersistedStyleGroups(storageScopeId);
    queueMicrotask(() => setSavedRows(loaded));
  }, [storageScopeId]);

  const groupableElements = useMemo(
    () =>
      customElements.filter(
        (el) => isStyleGroupableElement(el) && getElementSceneId(el.metadata) === sceneId
      ),
    [customElements, sceneId]
  );

  const elementById = useMemo(() => {
    const map = new Map<string, CustomElementState>();
    for (const el of groupableElements) {
      map.set(el.id, el);
    }
    return map;
  }, [groupableElements]);

  const activeIds = useMemo(
    () => groupableElements.map((el) => el.id),
    [groupableElements]
  );

  const rows = useMemo(
    () => reconcileBoardRows(savedRows, activeIds),
    [savedRows, activeIds]
  );

  const commitRows = useCallback(
    (nextRows: BoardRow[]) => {
      setSavedRows(nextRows);
      savePersistedStyleGroups(storageScopeId, nextRows);
    },
    [storageScopeId]
  );

  const clearDragState = useCallback(() => {
    setArmedElementId(null);
    setDraggingElementId(null);
    setGroupHoverRowId(null);
    setReorderHoverKey(null);
  }, []);

  const handleMergeElementIntoRow = useCallback(
    (elementId: string, targetRowId: string) => {
      const targetRow = rows.find((r) => r.id === targetRowId);
      const leaderEl = targetRow ? elementById.get(targetRow.items[0]) : undefined;

      const nextRows = groupPanelIntoRow(rows, elementId, targetRowId);
      commitRows(nextRows);

      // Sync the incoming element's visual style to the target group's leader immediately
      if (leaderEl && targetRow && !targetRow.items.includes(elementId)) {
        batchUpdateCustomElements([elementId], getSyncStylePatchFromLeader(leaderEl));
      }
    },
    [rows, elementById, commitRows, batchUpdateCustomElements]
  );

  const handleReorderElement = useCallback(
    (elementId: string, targetRowId: string, position: "before" | "after") => {
      commitRows(reorderPanelToRow(rows, elementId, targetRowId, position));
    },
    [rows, commitRows]
  );

  const handleUngroupElement = useCallback(
    (elementId: string) => {
      commitRows(ungroupPanel(rows, elementId));
    },
    [rows, commitRows]
  );

  const handleMoveRow = useCallback(
    (rowId: string, delta: -1 | 1) => {
      commitRows(moveRowByDelta(rows, rowId, delta));
    },
    [rows, commitRows]
  );

  const handleDeleteElement = useCallback(
    (el: CustomElementState) => {
      if (
        (el.type === "extra_team_name" || el.type === "extra_team_score") &&
        el.metadata?.groupId
      ) {
        deleteExtraTeam(el.metadata.groupId);
      } else {
        deleteCustomElement(el.id);
      }
    },
    [deleteCustomElement, deleteExtraTeam]
  );

  const targetOptions = useMemo(
    () =>
      rows.map((row) => {
        const members = row.items
          .map((id) => elementById.get(id))
          .filter((el): el is CustomElementState => Boolean(el));
        return {
          rowId: row.id,
          label: row.title || getDefaultStyleGroupTitle(members),
        };
      }),
    [rows, elementById]
  );

  if (groupableElements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 rounded-[12px] border border-dashed border-white/10 bg-[#161618] text-center space-y-2">
        <Layers className="w-5 h-5 text-zinc-400" aria-hidden="true" />
        <p className="text-sm text-zinc-300 font-poppins">
          Belum ada elemen tambahan.
        </p>
        <p className="text-xs text-zinc-400 font-poppins max-w-md">
          Tambahkan Custom Counter, Custom Text, atau Extra Team dari tab Live Match Control, lalu atur dan grupkan style-nya di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full space-y-3">
      <div className="flex flex-col gap-1 pt-1">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-cyan-400" aria-hidden="true" />
          <h3 className="font-montserrat font-semibold text-sm uppercase tracking-wider text-zinc-200">
            Dynamic Elements Styling &amp; Position
          </h3>
        </div>
        <p className="text-xs text-zinc-400 font-poppins">
          Drag a card handle onto another card to share 1 Font, Color &amp; Size setting across multiple elements, while keeping each position independent.
        </p>
      </div>

      <div className="flex flex-col w-full">
        {rows.map((row, rowIndex) => {
          const members = row.items
            .map((id) => elementById.get(id))
            .filter((el): el is CustomElementState => Boolean(el));
          if (members.length === 0) return null;

          const leader = members[0];
          const memberIds = members.map((m) => m.id);
          const isGrouped = members.length > 1;
          const counterMembers = members.filter((m) => m.type === "counter");
          const allCountersShowLabel =
            counterMembers.length > 0 &&
            counterMembers.every((m) => Boolean(m.metadata?.showLabel));

          const defaultTitle = isGrouped
            ? getDefaultStyleGroupTitle(members)
            : getElementDisplayLabel(leader);
          const cardTitle = isGrouped
            ? row.title || defaultTitle
            : leader.metadata?.label || getElementDisplayLabel(leader);

          const canAcceptGroup =
            draggingElementId !== null && !row.items.includes(draggingElementId);
          const isGroupHovered = canAcceptGroup && groupHoverRowId === row.id;

          const beforeKey = `before:${row.id}`;
          const afterKey = `after:${row.id}`;

          return (
            <React.Fragment key={row.id}>
              {rowIndex === 0 ? (
                <StyleReorderZone
                  isDraggingAny={draggingElementId !== null}
                  isActive={reorderHoverKey === beforeKey}
                  onDragOver={(e) => {
                    if (!draggingElementId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setGroupHoverRowId(null);
                    setReorderHoverKey(beforeKey);
                  }}
                  onDragLeave={() => {
                    if (reorderHoverKey === beforeKey) setReorderHoverKey(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const elId = e.dataTransfer.getData("text/plain") || draggingElementId;
                    if (elId) handleReorderElement(elId, row.id, "before");
                    clearDragState();
                  }}
                />
              ) : null}

              <section
                aria-label={cardTitle}
                draggable={!isGrouped && armedElementId === leader.id}
                onDragStart={(e) => {
                  if (isGrouped) return;
                  e.dataTransfer.setData("text/plain", leader.id);
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingElementId(leader.id);
                }}
                onDragEnd={clearDragState}
                onDragOver={(e) => {
                  if (!canAcceptGroup) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setReorderHoverKey(null);
                  if (groupHoverRowId !== row.id) setGroupHoverRowId(row.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    if (groupHoverRowId === row.id) setGroupHoverRowId(null);
                  }
                }}
                onDrop={(e) => {
                  if (!canAcceptGroup) return;
                  e.preventDefault();
                  const elId = e.dataTransfer.getData("text/plain") || draggingElementId;
                  if (elId) handleMergeElementIntoRow(elId, row.id);
                  clearDragState();
                }}
                className={`flex flex-col w-full bg-[#161618] border rounded-[12px] overflow-hidden transition-colors ${
                  isGroupHovered
                    ? "border-cyan-400 ring-2 ring-cyan-400/50 bg-[#182226]"
                    : "border-white/10"
                } ${
                  !isGrouped && draggingElementId === leader.id ? "opacity-45" : "opacity-100"
                }`}
              >
                {/* Drop-to-Group Banner */}
                {isGroupHovered ? (
                  <div className="px-5 py-2.5 bg-cyan-500/20 border-b border-cyan-400/40 flex items-center justify-between text-xs font-montserrat font-semibold text-cyan-200 pointer-events-none">
                    <span>Drop to share 1 style setting with {cardTitle}</span>
                    <Link2 className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  </div>
                ) : null}

                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#1C1C20] border-b border-white/10">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isGrouped ? (
                      <Layers className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: getElementAccent(leader) }}
                        aria-hidden="true"
                      />
                    )}
                    <EditableStyleTitle
                      value={cardTitle}
                      fallback={defaultTitle}
                      onSave={(next) => {
                        if (isGrouped) {
                          commitRows(renameGroupRow(rows, row.id, next));
                        } else {
                          updateCustomElement(leader.id, {
                            metadata: { ...leader.metadata, label: next },
                          });
                        }
                      }}
                    />
                    {isGrouped ? (
                      <span className="text-[11px] font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded shrink-0 tabular-nums">
                        {members.length} linked
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isGrouped ? (
                      <LinkStyleMenu
                        sourceElementId={leader.id}
                        sourceRowId={row.id}
                        targets={targetOptions}
                        onMergeInto={handleMergeElementIntoRow}
                      />
                    ) : null}

                    <button
                      type="button"
                      disabled={rowIndex === 0}
                      onClick={() => handleMoveRow(row.id, -1)}
                      aria-label="Move style card up"
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      disabled={rowIndex === rows.length - 1}
                      onClick={() => handleMoveRow(row.id, 1)}
                      aria-label="Move style card down"
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {!isGrouped ? (
                      <button
                        type="button"
                        onPointerDown={() => setArmedElementId(leader.id)}
                        onPointerUp={() => setTimeout(() => setArmedElementId(null), 0)}
                        aria-label={`Drag ${cardTitle} to group style or reorder`}
                        title="Drag onto another card to share style, or onto a line to reorder"
                        className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-grab active:cursor-grabbing touch-none transition-colors ${FOCUS_RING}`}
                      >
                        <GripVertical className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Shared Style Controls (1 setting controls all linked elements!) */}
                <div className="p-5 sm:p-6 space-y-5 font-poppins">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FontPicker
                      label={isGrouped ? "SHARED FONT" : "FONT"}
                      valueFontFamily={leader.fontFamily || "Montserrat"}
                      valueCustomUrl={leader.customFontUrl || null}
                      onChange={(fontFamily, customFontUrl) =>
                        batchUpdateCustomElements(memberIds, {
                          fontFamily,
                          customFontUrl: customFontUrl || null,
                        })
                      }
                      layoutId={layoutId || "dynamic-scoring-fonts"}
                    />

                    <TextStyleButton
                      label={isGrouped ? "SHARED COLOR & EFFECTS" : "COLOR & EFFECTS"}
                      value={leader.color || "#ffffff"}
                      onChange={(newStyle) =>
                        batchUpdateCustomElements(memberIds, { color: newStyle })
                      }
                      previewFontFamily={leader.fontFamily || "Montserrat"}
                    />
                  </div>

                  {/* Shared Size & Rotation Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor={`size-slider-${row.id}`}
                          className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
                        >
                          {isGrouped ? "Shared Text Size" : "Text Size"}
                        </label>
                        <span className="text-xs font-mono tabular-nums text-cyan-300 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-500/30">
                          {leader.fontSize || 70}px
                        </span>
                      </div>
                      <input
                        id={`size-slider-${row.id}`}
                        type="range"
                        min={12}
                        max={200}
                        value={leader.fontSize || 70}
                        onChange={(e) =>
                          batchUpdateCustomElements(memberIds, {
                            fontSize: Number(e.target.value),
                          })
                        }
                        className="w-full h-2 bg-[#242428] rounded-lg appearance-none cursor-pointer accent-cyan-400"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor={`rot-slider-${row.id}`}
                          className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
                        >
                          {isGrouped ? "Shared Rotation" : "Rotation"}
                        </label>
                        <span className="text-xs font-mono tabular-nums text-cyan-300 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-500/30">
                          {leader.rotation || 0}°
                        </span>
                      </div>
                      <input
                        id={`rot-slider-${row.id}`}
                        type="range"
                        min={0}
                        max={360}
                        value={leader.rotation || 0}
                        onChange={(e) =>
                          batchUpdateCustomElements(memberIds, {
                            rotation: Number(e.target.value),
                          })
                        }
                        className="w-full h-2 bg-[#242428] rounded-lg appearance-none cursor-pointer accent-cyan-400"
                      />
                    </div>
                  </div>

                  {/* Shared Counter Show Label Toggle (only when card includes counter(s)) */}
                  {counterMembers.length > 0 ? (
                    <label
                      htmlFor={`show-label-${row.id}`}
                      className="flex items-center justify-between px-4 py-3 rounded-[8px] bg-[#242428] border border-white/10 hover:border-white/20 cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="text-xs font-semibold text-white uppercase tracking-wider">
                          Show Counter Label on OBS Overlay
                        </div>
                        <div className="text-xs text-zinc-400">
                          {counterMembers.length > 1
                            ? `Applies to all ${counterMembers.length} counters in this style group`
                            : `Displays "${counterMembers[0].metadata?.label || "Counter"}" next to the count`}
                        </div>
                      </div>
                      <input
                        id={`show-label-${row.id}`}
                        type="checkbox"
                        checked={allCountersShowLabel}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          batchUpdateCustomElements(
                            counterMembers.map((m) => m.id),
                            (el) => ({
                              metadata: { ...el.metadata, showLabel: checked },
                            })
                          );
                        }}
                        className="w-4 h-4 accent-cyan-400 cursor-pointer"
                      />
                    </label>
                  ) : null}

                  {/* Individual Position & Alignment Rows */}
                  <div className="pt-2 border-t border-white/10">
                    <div className="text-[11px] font-montserrat font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                      {isGrouped
                        ? `Individual Positions (${members.length} elements)`
                        : "Position & Alignment"}
                    </div>
                    <div className="divide-y divide-white/10">
                      {members.map((member) => (
                        <CompactPositionRow
                          key={member.id}
                          element={member}
                          isGrouped={isGrouped}
                          isBeingDragged={draggingElementId === member.id}
                          isArmed={armedElementId === member.id}
                          onArmDrag={() => setArmedElementId(member.id)}
                          onDisarmDrag={() => setArmedElementId(null)}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.setData("text/plain", member.id);
                            e.dataTransfer.effectAllowed = "move";
                            setDraggingElementId(member.id);
                          }}
                          onDragEnd={clearDragState}
                          onUpdate={updateCustomElement}
                          onUngroup={handleUngroupElement}
                          onDelete={handleDeleteElement}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              <StyleReorderZone
                isDraggingAny={draggingElementId !== null}
                isActive={reorderHoverKey === afterKey}
                onDragOver={(e) => {
                  if (!draggingElementId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setGroupHoverRowId(null);
                  setReorderHoverKey(afterKey);
                }}
                onDragLeave={() => {
                  if (reorderHoverKey === afterKey) setReorderHoverKey(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const elId = e.dataTransfer.getData("text/plain") || draggingElementId;
                  if (elId) handleReorderElement(elId, row.id, "after");
                  clearDragState();
                }}
              />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
