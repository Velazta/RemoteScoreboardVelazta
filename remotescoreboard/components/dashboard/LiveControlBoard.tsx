"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Hash,
  Users,
  Type,
  Image as ImageIcon,
  UploadCloud,
  Loader2,
  Trash2,
  RotateCcw,
  GripVertical,
  Pencil,
  Check,
  Columns2,
  Ungroup,
  ArrowLeftRight,
} from "lucide-react";
import { uploadCustomImage } from "@/lib/supabase/storage";
import { useScoreboardStore, type CustomElementState } from "@/store/useScoreboardStore";
import type { PreviewScene, PreviewSceneId } from "@/types/scene";
import { getElementSceneId, getSceneShortCode } from "@/lib/sceneHelpers";
import {
  clampCounterValue,
  groupExtraTeams,
  parseCounterValue,
  type GroupedExtraTeam,
} from "@/lib/scoreboardHelpers";
import {
  reconcileBoardRows,
  groupPanelIntoRow,
  reorderPanelToRow,
  ungroupPanel,
  moveRowByDelta,
  renameGroupRow,
  mergeFilteredBoardRows,
  loadPersistedBoardLayout,
  savePersistedBoardLayout,
  type BoardRow,
} from "@/lib/panelBoard";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

/* -------------------------------------------------------------------------- */
/* EditablePanelTitle — inline rename with keyboard Enter / Escape support    */
/* -------------------------------------------------------------------------- */
const EditablePanelTitle = React.memo(function EditablePanelTitle({
  value,
  fallback,
  onSave,
  accentColor,
  size = "md",
}: {
  value: string;
  fallback: string;
  onSave: (next: string) => void;
  accentColor?: string;
  size?: "sm" | "md";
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
    const trimmed = draft.trim();
    onSave(trimmed || fallback);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(value);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        {accentColor ? (
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
        ) : null}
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
              cancel();
            }
          }}
          aria-label="Edit panel title"
          autoComplete="off"
          className={`min-w-0 flex-1 rounded-[6px] bg-[#242428] border border-purple-400/70 px-2.5 py-1 text-white font-montserrat font-medium ${
            size === "sm" ? "text-xs" : "text-base"
          } ${FOCUS_RING}`}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={commit}
          aria-label="Save panel title"
          className={`p-1.5 rounded-[6px] bg-purple-600 hover:bg-purple-500 text-white cursor-pointer transition-colors ${FOCUS_RING}`}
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
      title="Click to rename panel"
      className={`group flex items-center gap-2.5 min-w-0 text-left rounded-[6px] px-1.5 py-1 -ml-1.5 hover:bg-white/5 cursor-pointer transition-colors ${FOCUS_RING}`}
    >
      {accentColor ? (
        <span
          className="w-3 h-3 rounded-full shrink-0"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
      ) : null}
      <span
        className={`font-montserrat font-semibold text-white tracking-wide truncate ${
          size === "sm" ? "text-xs uppercase" : "text-base sm:text-lg"
        }`}
      >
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
/* PanelHeaderActions — drag handle + keyboard/mobile group/ungroup + delete  */
/* -------------------------------------------------------------------------- */
function PanelHeaderActions({
  panelId,
  rowId,
  isGrouped,
  availableGroupTargets,
  onDragHandlePointerDown,
  onDragHandlePointerUp,
  onGroupWith,
  onUngroup,
  onReset,
  onDelete,
  deleteLabel,
}: {
  panelId: string;
  rowId: string;
  isGrouped: boolean;
  availableGroupTargets: Array<{ rowId: string; label: string }>;
  onDragHandlePointerDown: () => void;
  onDragHandlePointerUp: () => void;
  onGroupWith: (panelId: string, targetRowId: string) => void;
  onUngroup: (panelId: string) => void;
  onReset?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!groupMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setGroupMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGroupMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [groupMenuOpen]);

  const targets = availableGroupTargets.filter((t) => t.rowId !== rowId);

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {/* Group / Ungroup tap & keyboard alternative */}
      {isGrouped ? (
        <button
          type="button"
          onClick={() => onUngroup(panelId)}
          aria-label="Ungroup panel"
          title="Ungroup to separate row"
          className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Ungroup className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : targets.length > 0 ? (
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setGroupMenuOpen((prev) => !prev)}
            aria-label="Group panel into table"
            aria-expanded={groupMenuOpen}
            title="Group with another panel"
            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <Columns2 className="w-4 h-4" aria-hidden="true" />
          </button>
          {groupMenuOpen ? (
            <div className="absolute right-0 top-full mt-1.5 w-52 bg-[#1A1A1E] border border-white/15 rounded-[10px] shadow-xl p-1.5 z-50 origin-top-right animate-popover-in">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Group Into Row
              </div>
              {targets.map((target) => (
                <button
                  key={target.rowId}
                  type="button"
                  onClick={() => {
                    onGroupWith(panelId, target.rowId);
                    setGroupMenuOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-[6px] text-xs text-zinc-200 hover:bg-white/10 hover:text-white truncate cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  {target.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {onReset ? (
        <button
          type="button"
          onClick={onReset}
          aria-label="Reset counter value"
          title="Reset counter"
          className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : null}

      {onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          aria-label={deleteLabel || "Delete panel"}
          title={deleteLabel || "Delete panel"}
          className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 text-zinc-300 hover:text-red-400 cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      ) : null}

      {/* Drag handle — arms card dragging without interfering with text selection */}
      <button
        type="button"
        onPointerDown={onDragHandlePointerDown}
        onPointerUp={() => setTimeout(onDragHandlePointerUp, 0)}
        aria-label="Drag panel to reorder or group"
        title="Drag to reorder (drop on lines) or group (drop on center of another panel)"
        className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white cursor-grab active:cursor-grabbing touch-none transition-colors ${FOCUS_RING}`}
      >
        <GripVertical className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ReorderDropZone — dedicated between-row slot (separate from group event)   */
/* -------------------------------------------------------------------------- */
function ReorderDropZone({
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
          Drop here to reorder row
        </span>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main LiveControlBoard                                                      */
/* -------------------------------------------------------------------------- */
export default function LiveControlBoard() {
  const matchId = useScoreboardStore((s) => s.matchId);
  const team1 = useScoreboardStore((s) => s.team1);
  const team2 = useScoreboardStore((s) => s.team2);
  const customElements = useScoreboardStore((s) => s.customElements);
  const scenes = useScoreboardStore((s) => s.scenes);
  const activeSceneId = useScoreboardStore((s) => s.activeSceneId);

  const setTeam1Name = useScoreboardStore((s) => s.setTeam1Name);
  const setTeam1Score = useScoreboardStore((s) => s.setTeam1Score);
  const setTeam2Name = useScoreboardStore((s) => s.setTeam2Name);
  const setTeam2Score = useScoreboardStore((s) => s.setTeam2Score);
  const swapTeams = useScoreboardStore((s) => s.swapTeams);
  const resetScores = useScoreboardStore((s) => s.resetScores);

  const addCounterElement = useScoreboardStore((s) => s.addCounterElement);
  const addCustomElement = useScoreboardStore((s) => s.addCustomElement);
  const addExtraTeam = useScoreboardStore((s) => s.addExtraTeam);
  const stepCounterElement = useScoreboardStore((s) => s.stepCounterElement);
  const setCounterElementValue = useScoreboardStore((s) => s.setCounterElementValue);
  const updateCustomElement = useScoreboardStore((s) => s.updateCustomElement);
  const setElementSceneId = useScoreboardStore((s) => s.setElementSceneId);
  const deleteCustomElement = useScoreboardStore((s) => s.deleteCustomElement);
  const deleteExtraTeam = useScoreboardStore((s) => s.deleteExtraTeam);

  const [sceneFilter, setSceneFilter] = useState<"all" | PreviewSceneId>("all");
  const filterExists = sceneFilter === "all" || scenes.some((s) => s.id === sceneFilter);
  const effectiveFilter: "all" | PreviewSceneId = filterExists ? sceneFilter : "all";
  const hasMultiScenes = scenes.length > 1;
  const addTargetSceneId: PreviewSceneId =
    effectiveFilter !== "all" ? effectiveFilter : activeSceneId;
  const addTargetSceneShort = getSceneShortCode(addTargetSceneId);

  // Reset stale sceneFilter when a filtered scene is deleted so recreating that slot later won't hijack view
  useEffect(() => {
    if (!filterExists) {
      queueMicrotask(() => setSceneFilter("all"));
    }
  }, [filterExists]);

  const [addDropdownOpen, setAddDropdownOpen] = useState(false);
  const addDropdownRef = useRef<HTMLDivElement>(null);

  // Persisted board layout & custom panel titles for team1/team2
  const [savedRows, setSavedRows] = useState<BoardRow[]>([]);
  const [panelTitles, setPanelTitles] = useState<Record<string, string>>({});
  const loadedMatchRef = useRef<string | null>(null);

  // Drag state — separated into Reorder drop zones vs Center Group target
  const [armedPanelId, setArmedPanelId] = useState<string | null>(null);
  const [draggingPanelId, setDraggingPanelId] = useState<string | null>(null);
  const [groupHoverRowId, setGroupHoverRowId] = useState<string | null>(null);
  const [reorderHoverKey, setReorderHoverKey] = useState<string | null>(null);

  // Load persisted board layout when matchId resolves
  useEffect(() => {
    if (!matchId || loadedMatchRef.current === matchId) return;
    loadedMatchRef.current = matchId;
    const persisted = loadPersistedBoardLayout(matchId);
    queueMicrotask(() => {
      setSavedRows(persisted.rows);
      setPanelTitles(persisted.panelTitles);
    });
  }, [matchId]);

  // Close Add Element dropdown on outside click or Escape
  useEffect(() => {
    if (!addDropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (addDropdownRef.current && !addDropdownRef.current.contains(e.target as Node)) {
        setAddDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddDropdownOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [addDropdownOpen]);

  // Build indexed lookup maps for all live-controllable panels
  const extraTeams = useMemo(() => groupExtraTeams(customElements), [customElements]);
  const extraTeamMap = useMemo(() => {
    const map = new Map<string, GroupedExtraTeam<CustomElementState>>();
    for (const g of extraTeams) {
      map.set(`extra:${g.groupId}`, g);
    }
    return map;
  }, [extraTeams]);

  const elementMap = useMemo(() => {
    const map = new Map<string, CustomElementState>();
    for (const el of customElements) {
      if (el.type === "counter" || el.type === "text" || el.type === "image") {
        map.set(`el:${el.id}`, el);
      }
    }
    return map;
  }, [customElements]);

  const activePanelIds = useMemo(() => {
    const ids: string[] = [];
    if (effectiveFilter === "all" || effectiveFilter === "main") {
      ids.push("team1", "team2");
    }
    for (const g of extraTeams) {
      const targetScene = getElementSceneId(g.nameEl.metadata);
      if (effectiveFilter === "all" || targetScene === effectiveFilter) {
        ids.push(`extra:${g.groupId}`);
      }
    }
    for (const el of customElements) {
      if (el.type === "counter" || el.type === "text" || el.type === "image") {
        const targetScene = getElementSceneId(el.metadata);
        if (effectiveFilter === "all" || targetScene === effectiveFilter) {
          ids.push(`el:${el.id}`);
        }
      }
    }
    return ids;
  }, [extraTeams, customElements, effectiveFilter]);

  const rows = useMemo(
    () => reconcileBoardRows(savedRows, activePanelIds),
    [savedRows, activePanelIds]
  );

  const commitLayout = useCallback(
    (nextRows: BoardRow[], nextTitles?: Record<string, string>) => {
      const titlesToSave = nextTitles ?? panelTitles;
      const mergedRows =
        effectiveFilter === "all"
          ? nextRows
          : mergeFilteredBoardRows(savedRows, nextRows, activePanelIds);
      setSavedRows(mergedRows);
      if (nextTitles) setPanelTitles(nextTitles);
      savePersistedBoardLayout(matchId, {
        version: 1,
        rows: mergedRows,
        panelTitles: titlesToSave,
      });
    },
    [matchId, panelTitles, effectiveFilter, savedRows, activePanelIds]
  );

  const getPanelDisplayName = useCallback(
    (panelId: string): string => {
      if (panelId === "team1") return panelTitles.team1 || "Team 1";
      if (panelId === "team2") return panelTitles.team2 || "Team 2";
      const extra = extraTeamMap.get(panelId);
      if (extra) return extra.label;
      const el = elementMap.get(panelId);
      if (el) {
        return (
          el.metadata?.label ||
          (el.type === "counter"
            ? "Counter"
            : el.type === "image"
            ? "Image Overlay"
            : "Custom Text")
        );
      }
      return "Panel";
    },
    [panelTitles, extraTeamMap, elementMap]
  );

  const availableGroupTargets = useMemo(
    () =>
      rows.map((row) => ({
        rowId: row.id,
        label:
          row.title ||
          row.items.map((id) => getPanelDisplayName(id)).join(" + "),
      })),
    [rows, getPanelDisplayName]
  );

  // Handlers for board mutations
  const handleGroupWith = useCallback(
    (panelId: string, targetRowId: string) => {
      commitLayout(groupPanelIntoRow(rows, panelId, targetRowId));
    },
    [rows, commitLayout]
  );

  const handleReorderTo = useCallback(
    (panelId: string, targetRowId: string, position: "before" | "after") => {
      commitLayout(reorderPanelToRow(rows, panelId, targetRowId, position));
    },
    [rows, commitLayout]
  );

  const handleUngroup = useCallback(
    (panelId: string) => {
      commitLayout(ungroupPanel(rows, panelId));
    },
    [rows, commitLayout]
  );

  const handleMoveRow = useCallback(
    (rowId: string, delta: -1 | 1) => {
      commitLayout(moveRowByDelta(rows, rowId, delta));
    },
    [rows, commitLayout]
  );

  const handleRenameGroup = useCallback(
    (rowId: string, title: string) => {
      commitLayout(renameGroupRow(rows, rowId, title));
    },
    [rows, commitLayout]
  );

  const handleRenameStaticPanel = useCallback(
    (panelId: "team1" | "team2", nextTitle: string) => {
      commitLayout(rows, { ...panelTitles, [panelId]: nextTitle });
    },
    [rows, panelTitles, commitLayout]
  );

  const handleRenameExtraTeam = useCallback(
    (group: GroupedExtraTeam<CustomElementState>, nextLabel: string) => {
      updateCustomElement(group.nameEl.id, {
        metadata: { ...group.nameEl.metadata, label: nextLabel },
      });
      updateCustomElement(group.scoreEl.id, {
        metadata: { ...group.scoreEl.metadata, label: nextLabel },
      });
    },
    [updateCustomElement]
  );

  const clearDragState = useCallback(() => {
    setArmedPanelId(null);
    setDraggingPanelId(null);
    setGroupHoverRowId(null);
    setReorderHoverKey(null);
  }, []);

  // Add Element actions (target filtered scene when filtered, otherwise active preview scene)
  const handleAddCounter = () => {
    const count = customElements.filter((el) => el.type === "counter").length;
    const label = count === 0 ? "Generator" : `Counter ${count + 1}`;
    addCounterElement({ label, min: 0, max: null, showLabel: false, sceneId: addTargetSceneId });
    setAddDropdownOpen(false);
  };

  const handleAddCustomText = () => {
    const count = customElements.filter((el) => el.type === "text").length;
    addCustomElement("text", {
      label: `Custom Text ${count + 1}`,
      content: "CUSTOM TEXT",
      sceneId: addTargetSceneId,
    });
    setAddDropdownOpen(false);
  };

  const [uploadingImageId, setUploadingImageId] = useState<string | null>(null);

  const handleAddImageOverlay = () => {
    const count = customElements.filter((el) => el.type === "image").length;
    addCustomElement("image", {
      label: `Image ${count + 1}`,
      content: "",
      sceneId: addTargetSceneId,
    });
    setAddDropdownOpen(false);
  };

  const handleAddExtraTeam = () => {
    addExtraTeam({ sceneId: addTargetSceneId });
    setAddDropdownOpen(false);
  };

  const renderSceneBadge = (elementId: string | null, currentSceneId: PreviewSceneId) => {
    if (!hasMultiScenes) return null;
    const sc: PreviewScene | undefined = scenes.find((s) => s.id === currentSceneId) ?? scenes[0];
    const accent = sc?.accentColor ?? "#a855f7";
    const short = getSceneShortCode(currentSceneId);

    if (!elementId) {
      return (
        <span
          className="px-2 py-0.5 rounded-[6px] font-mono text-[10px] font-bold uppercase border shrink-0"
          style={{
            borderColor: `${accent}55`,
            backgroundColor: `${accent}18`,
            color: accent,
          }}
        >
          {short}
        </span>
      );
    }

    return (
      <select
        aria-label="Target OBS preview scene"
        value={currentSceneId}
        onChange={(e) => setElementSceneId(elementId, e.target.value as PreviewSceneId)}
        className={`px-2 py-1 rounded-[6px] font-mono text-[11px] font-bold bg-[#141418] border cursor-pointer shrink-0 ${FOCUS_RING}`}
        style={{
          borderColor: `${accent}66`,
          color: accent,
        }}
      >
        {scenes.map((scene) => (
          <option key={scene.id} value={scene.id} className="bg-[#18181c] text-white">
            {getSceneShortCode(scene.id)}: {scene.name}
          </option>
        ))}
      </select>
    );
  };

  // Render a single panel body (flat when grouped inside a table row, card-styled when standalone)
  const renderPanelCell = (panelId: string, rowId: string, isGrouped: boolean) => {
    const isBeingDragged = draggingPanelId === panelId;
    const dragProps = {
      draggable: armedPanelId === panelId,
      onDragStart: (e: React.DragEvent) => {
        e.dataTransfer.setData("text/plain", panelId);
        e.dataTransfer.effectAllowed = "move";
        setDraggingPanelId(panelId);
      },
      onDragEnd: clearDragState,
    };

    const cellClass = `flex flex-col min-w-0 p-5 sm:p-6 transition-opacity ${
      isBeingDragged ? "opacity-45" : "opacity-100"
    }`;

    /* ── TEAM 1 ─────────────────────────────────────────────────────────── */
    if (panelId === "team1") {
      const title = panelTitles.team1 || "Team 1";
      return (
        <div key={panelId} {...dragProps} className={cellClass}>
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <EditablePanelTitle
                value={title}
                fallback="Team 1"
                accentColor="#a855f7"
                onSave={(next) => handleRenameStaticPanel("team1", next)}
              />
              {renderSceneBadge(null, "main")}
            </div>
            <PanelHeaderActions
              panelId={panelId}
              rowId={rowId}
              isGrouped={isGrouped}
              availableGroupTargets={availableGroupTargets}
              onDragHandlePointerDown={() => setArmedPanelId(panelId)}
              onDragHandlePointerUp={() => setArmedPanelId(null)}
              onGroupWith={handleGroupWith}
              onUngroup={handleUngroup}
            />
          </div>

          <div className="space-y-4 font-poppins">
            <div>
              <label
                htmlFor="team1-name-input"
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Team Name
              </label>
              <input
                id="team1-name-input"
                type="text"
                autoComplete="off"
                value={team1.name}
                onChange={(e) => setTeam1Name(e.target.value)}
                className={`w-full rounded-[8px] bg-[#242428] border border-white/10 px-4 py-3 text-sm text-white transition-colors ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label
                htmlFor="team1-score-input"
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Score
              </label>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTeam1Score(team1.score - 1)}
                  aria-label={`Decrease ${title} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-white transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  -
                </button>
                <input
                  id="team1-score-input"
                  type="number"
                  inputMode="numeric"
                  value={team1.score}
                  onChange={(e) => setTeam1Score(Number(e.target.value))}
                  className={`flex-1 min-w-0 h-12 sm:h-14 rounded-[8px] bg-[#242428] border border-white/10 text-center font-montserrat font-bold text-xl text-white tabular-nums transition-colors ${FOCUS_RING}`}
                />
                <button
                  type="button"
                  onClick={() => setTeam1Score(team1.score + 1)}
                  aria-label={`Increase ${title} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-white transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* ── TEAM 2 ─────────────────────────────────────────────────────────── */
    if (panelId === "team2") {
      const title = panelTitles.team2 || "Team 2";
      return (
        <div key={panelId} {...dragProps} className={cellClass}>
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <EditablePanelTitle
                value={title}
                fallback="Team 2"
                accentColor="#eab308"
                onSave={(next) => handleRenameStaticPanel("team2", next)}
              />
              {renderSceneBadge(null, "main")}
            </div>
            <PanelHeaderActions
              panelId={panelId}
              rowId={rowId}
              isGrouped={isGrouped}
              availableGroupTargets={availableGroupTargets}
              onDragHandlePointerDown={() => setArmedPanelId(panelId)}
              onDragHandlePointerUp={() => setArmedPanelId(null)}
              onGroupWith={handleGroupWith}
              onUngroup={handleUngroup}
            />
          </div>

          <div className="space-y-4 font-poppins">
            <div>
              <label
                htmlFor="team2-name-input"
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Team Name
              </label>
              <input
                id="team2-name-input"
                type="text"
                autoComplete="off"
                value={team2.name}
                onChange={(e) => setTeam2Name(e.target.value)}
                className={`w-full rounded-[8px] bg-[#242428] border border-white/10 px-4 py-3 text-sm text-white transition-colors ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label
                htmlFor="team2-score-input"
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Score
              </label>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setTeam2Score(team2.score - 1)}
                  aria-label={`Decrease ${title} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-[#eab308] hover:bg-[#ca8a04] active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  -
                </button>
                <input
                  id="team2-score-input"
                  type="number"
                  inputMode="numeric"
                  value={team2.score}
                  onChange={(e) => setTeam2Score(Number(e.target.value))}
                  className={`flex-1 min-w-0 h-12 sm:h-14 rounded-[8px] bg-[#242428] border border-white/10 text-center font-montserrat font-bold text-xl text-white tabular-nums transition-colors ${FOCUS_RING}`}
                />
                <button
                  type="button"
                  onClick={() => setTeam2Score(team2.score + 1)}
                  aria-label={`Increase ${title} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-[#eab308] hover:bg-[#ca8a04] active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* ── EXTRA TEAM ─────────────────────────────────────────────────────── */
    const extraGroup = extraTeamMap.get(panelId);
    if (extraGroup) {
      const scoreVal = parseCounterValue(extraGroup.scoreEl.content, 0, null);
      return (
        <div key={panelId} {...dragProps} className={cellClass}>
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <EditablePanelTitle
                value={extraGroup.label}
                fallback="Extra Team"
                accentColor={extraGroup.accentColor}
                onSave={(next) => handleRenameExtraTeam(extraGroup, next)}
              />
              {renderSceneBadge(extraGroup.nameEl.id, getElementSceneId(extraGroup.nameEl.metadata))}
            </div>
            <PanelHeaderActions
              panelId={panelId}
              rowId={rowId}
              isGrouped={isGrouped}
              availableGroupTargets={availableGroupTargets}
              onDragHandlePointerDown={() => setArmedPanelId(panelId)}
              onDragHandlePointerUp={() => setArmedPanelId(null)}
              onGroupWith={handleGroupWith}
              onUngroup={handleUngroup}
              onDelete={() => deleteExtraTeam(extraGroup.groupId)}
              deleteLabel={`Delete ${extraGroup.label}`}
            />
          </div>

          <div className="space-y-4 font-poppins">
            <div>
              <label
                htmlFor={`extra-name-${extraGroup.groupId}`}
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Team Name
              </label>
              <input
                id={`extra-name-${extraGroup.groupId}`}
                type="text"
                autoComplete="off"
                value={extraGroup.nameEl.content}
                onChange={(e) =>
                  updateCustomElement(extraGroup.nameEl.id, { content: e.target.value })
                }
                className={`w-full rounded-[8px] bg-[#242428] border border-white/10 px-4 py-3 text-sm text-white transition-colors ${FOCUS_RING}`}
              />
            </div>

            <div>
              <label
                htmlFor={`extra-score-${extraGroup.groupId}`}
                className="block text-xs font-semibold text-zinc-300 mb-2 uppercase tracking-wider"
              >
                Score
              </label>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => stepCounterElement(extraGroup.scoreEl.id, -1)}
                  aria-label={`Decrease ${extraGroup.label} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  -
                </button>
                <input
                  id={`extra-score-${extraGroup.groupId}`}
                  type="number"
                  inputMode="numeric"
                  value={scoreVal}
                  onChange={(e) =>
                    setCounterElementValue(extraGroup.scoreEl.id, Number(e.target.value))
                  }
                  className={`flex-1 min-w-0 h-12 sm:h-14 rounded-[8px] bg-[#242428] border border-white/10 text-center font-montserrat font-bold text-xl text-white tabular-nums transition-colors ${FOCUS_RING}`}
                />
                <button
                  type="button"
                  onClick={() => stepCounterElement(extraGroup.scoreEl.id, 1)}
                  aria-label={`Increase ${extraGroup.label} score`}
                  className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-emerald-500 hover:bg-emerald-400 active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* ── CUSTOM COUNTER / CUSTOM TEXT ───────────────────────────────────── */
    const customEl = elementMap.get(panelId);
    if (!customEl) return null;

    if (customEl.type === "counter") {
      const min = customEl.metadata?.min ?? 0;
      const max = customEl.metadata?.max ?? null;
      const label = customEl.metadata?.label || "Custom Counter";
      const accent = customEl.metadata?.accentColor || "#06b6d4";
      const currentValue = parseCounterValue(customEl.content, min, max);

      return (
        <div key={panelId} {...dragProps} className={cellClass}>
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <EditablePanelTitle
                value={label}
                fallback="Custom Counter"
                accentColor={accent}
                onSave={(next) =>
                  updateCustomElement(customEl.id, {
                    metadata: { ...customEl.metadata, label: next },
                  })
                }
              />
              {renderSceneBadge(customEl.id, getElementSceneId(customEl.metadata))}
            </div>
            <PanelHeaderActions
              panelId={panelId}
              rowId={rowId}
              isGrouped={isGrouped}
              availableGroupTargets={availableGroupTargets}
              onDragHandlePointerDown={() => setArmedPanelId(panelId)}
              onDragHandlePointerUp={() => setArmedPanelId(null)}
              onGroupWith={handleGroupWith}
              onUngroup={handleUngroup}
              onReset={() => setCounterElementValue(customEl.id, min)}
              onDelete={() => deleteCustomElement(customEl.id)}
              deleteLabel={`Delete ${label}`}
            />
          </div>

          <div className="space-y-4 font-poppins">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`counter-val-${customEl.id}`}
                className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
              >
                Count
              </label>
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <label htmlFor={`counter-max-${customEl.id}`}>Max:</label>
                <input
                  id={`counter-max-${customEl.id}`}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  value={max ?? ""}
                  onChange={(e) => {
                    const trimmed = e.target.value.trim();
                    const nextMax =
                      trimmed === "" ? null : Math.max(min, Math.trunc(Number(trimmed) || min));
                    const clamped = clampCounterValue(currentValue, min, nextMax);
                    updateCustomElement(customEl.id, {
                      content: String(clamped),
                      metadata: { ...customEl.metadata, max: nextMax },
                    });
                  }}
                  placeholder="No limit"
                  className={`w-20 rounded-[6px] bg-[#242428] border border-white/10 px-2 py-1 text-center text-xs text-white tabular-nums ${FOCUS_RING}`}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => stepCounterElement(customEl.id, -1)}
                aria-label={`Decrease ${label}`}
                className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-cyan-500 hover:bg-cyan-400 active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
              >
                -
              </button>
              <input
                id={`counter-val-${customEl.id}`}
                type="number"
                inputMode="numeric"
                value={currentValue}
                onChange={(e) => setCounterElementValue(customEl.id, Number(e.target.value))}
                className={`flex-1 min-w-0 h-12 sm:h-14 rounded-[8px] bg-[#242428] border border-white/10 text-center font-montserrat font-bold text-xl text-white tabular-nums transition-colors ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={() => stepCounterElement(customEl.id, 1)}
                aria-label={`Increase ${label}`}
                className={`flex-shrink-0 w-14 sm:w-20 h-12 sm:h-14 rounded-[8px] bg-cyan-500 hover:bg-cyan-400 active:scale-[0.97] flex items-center justify-center font-bold text-2xl text-[#141416] transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer touch-manipulation ${FOCUS_RING}`}
              >
                +
              </button>
            </div>
          </div>
        </div>
      );
    }

    /* ── CUSTOM IMAGE (Live Upload & Swap in Live Match Control) ────────── */
    if (customEl.type === "image") {
      const imgLabel = customEl.metadata?.label || "Image Overlay";
      const imgAccent = customEl.metadata?.accentColor || "#eab308";
      const isUploading = uploadingImageId === customEl.id;

      return (
        <div key={panelId} {...dragProps} className={cellClass}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <EditablePanelTitle
                value={imgLabel}
                fallback="Image Overlay"
                accentColor={imgAccent}
                onSave={(next) =>
                  updateCustomElement(customEl.id, {
                    metadata: { ...customEl.metadata, label: next },
                  })
                }
              />
              {renderSceneBadge(customEl.id, getElementSceneId(customEl.metadata))}
            </div>
            <PanelHeaderActions
              panelId={panelId}
              rowId={rowId}
              isGrouped={isGrouped}
              availableGroupTargets={availableGroupTargets}
              onDragHandlePointerDown={() => setArmedPanelId(panelId)}
              onDragHandlePointerUp={() => setArmedPanelId(null)}
              onGroupWith={handleGroupWith}
              onUngroup={handleUngroup}
              onDelete={() => deleteCustomElement(customEl.id)}
              deleteLabel={`Delete ${imgLabel}`}
            />
          </div>

          <div className="space-y-3 font-poppins">
            <label
              htmlFor={`live-img-upload-${customEl.id}`}
              className={`flex items-center justify-between w-full min-h-[44px] px-4 py-2.5 rounded-[8px] bg-[#242428] border border-white/10 hover:border-white/25 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-200 truncate">
                {isUploading ? (
                  <Loader2 className="w-4 h-4 text-amber-400 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <UploadCloud className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {isUploading
                    ? "Uploading…"
                    : customEl.content
                    ? "Replace Image"
                    : "Upload Image"}
                </span>
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300 bg-white/5 px-2.5 py-1 rounded">
                Browse
              </span>
              <input
                id={`live-img-upload-${customEl.id}`}
                type="file"
                accept="image/png, image/jpeg, image/webp, image/svg+xml"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!file.type.startsWith("image/")) {
                    alert("Harap upload file gambar (PNG, JPG, WebP, SVG).");
                    return;
                  }
                  setUploadingImageId(customEl.id);
                  const url = await uploadCustomImage(file, customEl.id);
                  setUploadingImageId(null);
                  if (url) {
                    updateCustomElement(customEl.id, { content: url });
                  } else {
                    alert("Gagal meng-upload gambar ke Supabase Storage.");
                  }
                }}
              />
            </label>

            {customEl.content ? (
              <div className="w-full h-20 rounded-[8px] bg-[#111113] border border-white/10 p-2 flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={customEl.content}
                  alt={imgLabel}
                  width={160}
                  height={64}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : null}
          </div>
        </div>
      );
    }

    /* ── CUSTOM TEXT (Live Editable in Live Match Control) ──────────────── */
    const textLabel = customEl.metadata?.label || "Custom Text";
    const textAccent = customEl.metadata?.accentColor || "#38bdf8";

    return (
      <div key={panelId} {...dragProps} className={cellClass}>
        <div className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <EditablePanelTitle
              value={textLabel}
              fallback="Custom Text"
              accentColor={textAccent}
              onSave={(next) =>
                updateCustomElement(customEl.id, {
                  metadata: { ...customEl.metadata, label: next },
                })
              }
            />
            {renderSceneBadge(customEl.id, getElementSceneId(customEl.metadata))}
          </div>
          <PanelHeaderActions
            panelId={panelId}
            rowId={rowId}
            isGrouped={isGrouped}
            availableGroupTargets={availableGroupTargets}
            onDragHandlePointerDown={() => setArmedPanelId(panelId)}
            onDragHandlePointerUp={() => setArmedPanelId(null)}
            onGroupWith={handleGroupWith}
            onUngroup={handleUngroup}
            onDelete={() => deleteCustomElement(customEl.id)}
            deleteLabel={`Delete ${textLabel}`}
          />
        </div>

        <div className="space-y-2 font-poppins">
          <label
            htmlFor={`custom-text-${customEl.id}`}
            className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider"
          >
            Live Text Content
          </label>
          <textarea
            id={`custom-text-${customEl.id}`}
            value={customEl.content}
            onChange={(e) => updateCustomElement(customEl.id, { content: e.target.value })}
            placeholder="Type live overlay text…"
            rows={2}
            className={`w-full rounded-[8px] bg-[#242428] border border-white/10 px-4 py-3 text-sm text-white resize-y transition-colors ${FOCUS_RING}`}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full gap-4">
      {/* Top Action Toolbar: positioned cleanly between Tab Navigation and Team 1 */}
      <div className="flex flex-wrap items-center justify-between gap-3 w-full bg-[#161618] border border-white/10 rounded-[12px] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={swapTeams}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-200 hover:text-white font-poppins text-xs sm:text-sm font-medium transition-colors cursor-pointer touch-manipulation ${FOCUS_RING}`}
          >
            <ArrowLeftRight className="w-4 h-4 text-zinc-300" aria-hidden="true" />
            <span>Swap Teams</span>
          </button>

          <button
            type="button"
            onClick={resetScores}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#242428] hover:bg-red-500/15 border border-red-500/35 hover:border-red-500/60 text-red-400 hover:text-red-300 font-poppins text-xs sm:text-sm font-medium transition-colors cursor-pointer touch-manipulation ${FOCUS_RING}`}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{hasMultiScenes ? "Reset All Scores" : "Reset Score"}</span>
          </button>
        </div>

        {/* Add Element Dropdown */}
        <div className="relative" ref={addDropdownRef}>
          <button
            type="button"
            onClick={() => setAddDropdownOpen((prev) => !prev)}
            aria-expanded={addDropdownOpen}
            aria-haspopup="menu"
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-purple-600 hover:bg-purple-500 text-white font-poppins text-xs sm:text-sm font-semibold tracking-wide transition-colors cursor-pointer touch-manipulation ${FOCUS_RING}`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{hasMultiScenes ? `Add Element (${addTargetSceneShort})` : "Add Element"}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${
                addDropdownOpen ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {addDropdownOpen ? (
            <div
              role="menu"
              className="absolute top-full right-0 mt-2 w-64 bg-[#1A1A1E] border border-white/15 rounded-[12px] shadow-2xl p-1.5 z-50 origin-top-right animate-popover-in"
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleAddCounter}
                className={`flex items-center justify-between w-full px-3.5 py-3 rounded-[8px] hover:bg-white/10 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-sm text-white font-medium">Custom Counter</div>
                  <div className="text-xs text-zinc-400">Generator, Round, or Kills</div>
                </div>
                <Hash className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleAddCustomText}
                className={`flex items-center justify-between w-full px-3.5 py-3 rounded-[8px] hover:bg-white/10 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-sm text-white font-medium">Custom Text</div>
                  <div className="text-xs text-zinc-400">Live match title, role, or set</div>
                </div>
                <Type className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleAddExtraTeam}
                className={`flex items-center justify-between w-full px-3.5 py-3 rounded-[8px] hover:bg-white/10 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-sm text-white font-medium">Extra Team</div>
                  <div className="text-xs text-zinc-400">Team Name and Score pair</div>
                </div>
                <Users className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleAddImageOverlay}
                className={`flex items-center justify-between w-full px-3.5 py-3 rounded-[8px] hover:bg-white/10 text-left transition-colors cursor-pointer ${FOCUS_RING}`}
              >
                <div className="min-w-0 pr-2">
                  <div className="text-sm text-white font-medium">Custom Image</div>
                  <div className="text-xs text-zinc-400">Sponsor logo, badge, or icon</div>
                </div>
                <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Scene Filter Bar (visible when 2+ preview scenes exist) */}
      {hasMultiScenes ? (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#161618] border border-white/10">
          <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400 mr-1">
            Scene Filter:
          </span>
          <button
            type="button"
            aria-pressed={effectiveFilter === "all"}
            onClick={() => setSceneFilter("all")}
            className={`px-3 py-1.5 rounded-[7px] text-xs font-poppins font-medium transition-colors cursor-pointer border ${
              effectiveFilter === "all"
                ? "bg-white/12 text-white border-white/25"
                : "bg-transparent text-zinc-400 hover:text-white border-white/10"
            } ${FOCUS_RING}`}
          >
            All Scenes
          </button>
          {scenes.map((scene) => {
            const isSel = effectiveFilter === scene.id;
            const short = getSceneShortCode(scene.id);
            return (
              <button
                key={scene.id}
                type="button"
                aria-pressed={isSel}
                onClick={() => setSceneFilter(scene.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-xs font-poppins font-medium transition-colors cursor-pointer border ${
                  isSel
                    ? "bg-white/12 text-white border-white/25"
                    : "bg-transparent text-zinc-400 hover:text-white border-white/10"
                } ${FOCUS_RING}`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: scene.accentColor }}
                  aria-hidden="true"
                />
                <span>
                  {short} · {scene.name}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Dynamic Panel Rows with Separated Reorder Lines & Center Group Drop Zones */}
      {rows.length === 0 ? (
        <div className="p-8 rounded-[12px] border border-dashed border-white/10 bg-[#161618]/70 text-center font-poppins text-xs text-zinc-400">
          No control panels assigned to this scene yet. Click &quot;Add Element&quot; above or reassign an existing card badge to this scene.
        </div>
      ) : null}
      <div className="flex flex-col w-full">
        {rows.map((row, rowIndex) => {
          const isGrouped = row.items.length > 1;
          const canAcceptGroup =
            draggingPanelId !== null && !row.items.includes(draggingPanelId);
          const isGroupHovered = canAcceptGroup && groupHoverRowId === row.id;
          const defaultGroupTitle = row.items.map((id) => getPanelDisplayName(id)).join(" + ");

          const gridColsClass =
            row.items.length === 1
              ? "grid-cols-1"
              : row.items.length === 2
              ? "grid-cols-1 md:grid-cols-2"
              : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3";

          const beforeKey = `before:${row.id}`;
          const afterKey = `after:${row.id}`;

          return (
            <React.Fragment key={row.id}>
              {rowIndex === 0 ? (
                <ReorderDropZone
                  isDraggingAny={draggingPanelId !== null}
                  isActive={reorderHoverKey === beforeKey}
                  onDragOver={(e) => {
                    if (!draggingPanelId) return;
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
                    const panelId = e.dataTransfer.getData("text/plain") || draggingPanelId;
                    if (panelId) handleReorderTo(panelId, row.id, "before");
                    clearDragState();
                  }}
                />
              ) : null}

              {/* Row / Grouped Table Container (Center Zone = Group Event) */}
              <section
                aria-label={row.title || defaultGroupTitle}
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
                  const panelId = e.dataTransfer.getData("text/plain") || draggingPanelId;
                  if (panelId) handleGroupWith(panelId, row.id);
                  clearDragState();
                }}
                className={`relative flex flex-col w-full bg-[#161618] border rounded-[12px] overflow-hidden transition-colors ${
                  isGroupHovered
                    ? "border-cyan-400 ring-2 ring-cyan-400/50 bg-[#182226]"
                    : "border-white/10"
                }`}
              >
                {/* Live Group Drop Overlay Banner */}
                {isGroupHovered ? (
                  <div className="px-4 py-2 bg-cyan-500/20 border-b border-cyan-400/40 flex items-center justify-between text-xs font-montserrat font-semibold text-cyan-200 pointer-events-none">
                    <span>Drop to group into table with {row.title || defaultGroupTitle}</span>
                    <Columns2 className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  </div>
                ) : null}

                {/* Grouped Table Header Bar (only shown when 2+ panels are grouped together) */}
                {isGrouped ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#1E1E22] border-b border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Columns2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                      <EditablePanelTitle
                        value={row.title || defaultGroupTitle}
                        fallback={defaultGroupTitle}
                        size="sm"
                        onSave={(next) => handleRenameGroup(row.id, next)}
                      />
                      <span className="text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                        ({row.items.length})
                      </span>
                    </div>

                    {/* Keyboard-accessible row reordering */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={rowIndex === 0}
                        onClick={() => handleMoveRow(row.id, -1)}
                        aria-label="Move grouped row up"
                        className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={rowIndex === rows.length - 1}
                        onClick={() => handleMoveRow(row.id, 1)}
                        aria-label="Move grouped row down"
                        className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors ${FOCUS_RING}`}
                      >
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Responsive Flat Table Grid (No Nested Boxes) */}
                <div
                  className={`grid ${gridColsClass} ${
                    isGrouped ? "divide-y md:divide-y-0 md:divide-x divide-white/10" : ""
                  }`}
                >
                  {row.items.map((panelId) => renderPanelCell(panelId, row.id, isGrouped))}
                </div>
              </section>

              {/* Reorder Drop Zone after every row */}
              <ReorderDropZone
                isDraggingAny={draggingPanelId !== null}
                isActive={reorderHoverKey === afterKey}
                onDragOver={(e) => {
                  if (!draggingPanelId) return;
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
                  const panelId = e.dataTransfer.getData("text/plain") || draggingPanelId;
                  if (panelId) handleReorderTo(panelId, row.id, "after");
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
