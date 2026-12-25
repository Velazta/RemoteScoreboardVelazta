"use client";

import React, { useRef, useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Image as ImageIcon,
  UploadCloud,
  Loader2,
  Trash2,
  Lock,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { uploadBackgroundImage, injectFontFace } from "@/lib/supabase/storage";
import type { ElementKey } from "@/types/database";
import type { DeleteSceneStrategy } from "@/types/scene";
import {
  DEFAULT_MAIN_SCENE,
  MAX_PREVIEW_SCENES,
  getElementSceneId,
  getSceneShortCode,
} from "@/lib/sceneHelpers";
import { getTextFillStyle, getDropShadowFilter } from "@/lib/textStyleHelper";
import { parseCounterValue } from "@/lib/scoreboardHelpers";
import AnimatedScore from "./AnimatedScore";
import AnimatedTeamName from "./AnimatedTeamName";
import RunningTextBar from "./RunningTextBar";

const MomentPlayer = dynamic(() => import("@/components/remotion/MomentPlayer"), {
  ssr: false,
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const CANVAS_W = 1920;
const CANVAS_H = 1080;
const SNAP_THRESHOLD = 10;

type ElementMeta = {
  key: ElementKey;
  label: string;
  accent: string;
};

const ELEMENTS: ElementMeta[] = [
  { key: "team1_name",  label: "Team 1 Name",  accent: "#a855f7" },
  { key: "team1_score", label: "Team 1 Score", accent: "#a855f7" },
  { key: "team2_name",  label: "Team 2 Name",  accent: "#0BE6C4" },
  { key: "team2_score", label: "Team 2 Score", accent: "#0BE6C4" },
];

// ---------------------------------------------------------------------------
// CoordBadge — live position label shown above each draggable element
// ---------------------------------------------------------------------------
function CoordBadge({
  x,
  y,
  accent,
  dragging,
  isLocked,
  suffix,
}: {
  x: number;
  y: number;
  accent: string;
  dragging: boolean;
  isLocked?: boolean;
  suffix?: string;
}) {
  const isNearTop = y < 44;
  return (
    <div
      className="absolute pointer-events-none z-30 px-1.5 py-0.5 rounded text-[10px] tabular-nums whitespace-nowrap flex items-center gap-1 transition-opacity"
      style={{
        top: `${(y / CANVAS_H) * 100}%`,
        left: `${(x / CANVAS_W) * 100}%`,
        transform: isNearTop ? "translateY(6px)" : "translateY(calc(-100% - 4px))",
        marginLeft: isNearTop && x < 24 ? "6px" : undefined,
        backgroundColor: "rgba(9,9,11,0.92)",
        border: `1px solid ${isLocked ? "#f59e0b99" : `${accent}${dragging ? "" : "77"}`}`,
        color: isLocked ? "#fbbf24" : accent,
        opacity: dragging ? 1 : 0.75,
        fontFamily: "monospace",
      }}
    >
      {isLocked ? (
        <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
      ) : (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: accent }}
        />
      )}
      {Math.round(x)}, {Math.round(y)}
      {suffix ? ` · ${suffix}` : ""}
    </div>
  );
}

// ---------------------------------------------------------------------------
// DraggableElement — single scoreboard canvas element
// ---------------------------------------------------------------------------
function DraggableElement({
  posKey,
  accent,
  isDragging,
  onPointerDown,
  fontSize,
  dropShadowFilter,
  fontFamily,
  children,
  elements,
}: {
  posKey: ElementKey;
  accent: string;
  isDragging: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>, key: ElementKey) => void;
  fontSize: string;
  dropShadowFilter: string;
  fontFamily: string;
  children: React.ReactNode;
  elements: ReturnType<typeof useScoreboardStore.getState>["elements"];
}) {
  const el = elements[posKey];
  const isLocked = !!el.isLocked;

  return (
    <div
      onPointerDown={(e) => onPointerDown(e, posKey)}
      className="absolute whitespace-nowrap select-none"
      style={{
        left: el.x,
        top: el.y,
        width: el.width,
        textAlign: el.align as React.CSSProperties["textAlign"],
        fontFamily,
        fontSize,
        fontWeight: 700,
        filter: dropShadowFilter,
        cursor: isLocked ? "not-allowed" : isDragging ? "grabbing" : "grab",
        outline: isLocked
          ? "1px dashed rgba(245,158,11,0.35)"
          : isDragging
          ? `2px dashed ${accent}`
          : `1px dashed ${accent}55`,
        outlineOffset: 5,
        transition: isDragging ? "none" : "outline 0.15s ease",
        zIndex: isDragging ? 20 : 10,
      }}
    >
      {children}
      {isLocked && (
        <span
          className="absolute -top-3 -right-3 p-0.5 rounded bg-black/80 border border-amber-500/40 text-amber-400 pointer-events-none shadow-sm flex items-center justify-center"
          title="Element is locked"
        >
          <Lock className="w-2.5 h-2.5" />
        </span>
      )}
    </div>
  );
}

// Local-draft input for S2/S3 scene rename so spaces & full backspace work naturally
function EditableSceneNameInput({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(value);
  }

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onCommit(trimmed);
      setDraft(trimmed);
    } else {
      setDraft(value);
    }
  };

  return (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
      aria-label="Active scene name"
      maxLength={32}
      className="bg-transparent font-poppins text-xs sm:text-sm font-semibold text-white px-2 py-0.5 rounded border border-white/10 focus:border-purple-400 focus:outline-none w-44 sm:w-56"
    />
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function ScoreboardPreview() {
  const fileInputRef  = useRef<HTMLInputElement>(null);
  const containerRef  = useRef<HTMLDivElement>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const tickerDragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    x: 40,
    y: 940,
    width: 1840,
    fontSize: 28,
  });
  const momentDragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    x: 0,
    y: 0,
    width: 1920,
  });
  const [isUploading, setIsUploading] = useState(false);
  const [scale, setScale]             = useState(1);
  const [draggingKey, setDraggingKey] = useState<ElementKey | null>(null);
  const [draggingCustomId, setDraggingCustomId] = useState<string | null>(null);
  const [tickerAction, setTickerAction] = useState<null | "move" | "resize-l" | "resize-r" | "resize-br">(null);
  const [momentAction, setMomentAction] = useState<null | "move" | "resize-l" | "resize-r" | "resize-br">(null);
  const [snapGuides, setSnapGuides] = useState({ vertical: false, horizontal: false });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const layout = useScoreboardStore((s) => s.layout);
  const team1 = useScoreboardStore((s) => s.team1);
  const team2 = useScoreboardStore((s) => s.team2);
  const elements = useScoreboardStore((s) => s.elements);
  const customElements = useScoreboardStore((s) => s.customElements);
  const animationConfig = useScoreboardStore((s) => s.animationConfig);
  const scenes = useScoreboardStore((s) => s.scenes);
  const activeSceneId = useScoreboardStore((s) => s.activeSceneId);
  const setActiveSceneId = useScoreboardStore((s) => s.setActiveSceneId);
  const addPreviewScene = useScoreboardStore((s) => s.addPreviewScene);
  const renamePreviewScene = useScoreboardStore((s) => s.renamePreviewScene);
  const deletePreviewScene = useScoreboardStore((s) => s.deletePreviewScene);
  const setSceneBackgroundImageUrl = useScoreboardStore((s) => s.setSceneBackgroundImageUrl);
  const setElementPosition = useScoreboardStore((s) => s.setElementPosition);
  const updateCustomElement = useScoreboardStore((s) => s.updateCustomElement);

  const runningTextConfig = useRunningTextStore((s) => s.config);
  const runningTextFlash = useRunningTextStore((s) => s.flashMessage);
  const updateRunningTextConfig = useRunningTextStore((s) => s.updateConfig);
  const unpinDeletedScene = useRunningTextStore((s) => s.unpinDeletedScene);
  const momentConfig = useMomentBannerStore((s) => s.config);
  const updateMomentConfig = useMomentBannerStore((s) => s.updateConfig);
  const unpinDeletedMomentScene = useMomentBannerStore((s) => s.unpinDeletedScene);

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? DEFAULT_MAIN_SCENE,
    [scenes, activeSceneId]
  );
  const activeSceneIndex = Math.max(
    0,
    scenes.findIndex((s) => s.id === activeScene.id)
  );
  const isMainScene = activeScene.id === "main";
  const activeBgUrl = isMainScene
    ? layout.backgroundImageUrl ?? activeScene.backgroundImageUrl
    : activeScene.backgroundImageUrl;
  const activeSceneVisible = activeScene.isVisible;
  const activeCustomElements = useMemo(
    () => customElements.filter((el) => getElementSceneId(el.metadata) === activeScene.id),
    [customElements, activeScene.id]
  );
  const isTickerPinnedHere = runningTextConfig.pinnedSceneId === activeScene.id;
  const isMomentPinnedHere = momentConfig.pinnedSceneId === activeScene.id;
  const pinnedMomentHeight = Math.round((momentConfig.pinnedWidth * 9) / 16);

  // Inject font whenever it changes
  useEffect(() => {
    if (layout.nameCustomFontUrl && layout.nameFontFamily) {
      injectFontFace(layout.nameFontFamily, layout.nameCustomFontUrl);
    }
    if (layout.scoreCustomFontUrl && layout.scoreFontFamily) {
      injectFontFace(layout.scoreFontFamily, layout.scoreCustomFontUrl);
    }
    customElements.forEach(el => {
      if (el.customFontUrl && el.fontFamily) {
        injectFontFace(el.fontFamily, el.customFontUrl);
      }
    });
  }, [layout.nameCustomFontUrl, layout.nameFontFamily, layout.scoreCustomFontUrl, layout.scoreFontFamily, customElements]);

  // Keep scale in sync with container width via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setScale(el.offsetWidth / CANVAS_W);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Global drag handling — attaches once when draggingKey changes
  useEffect(() => {
    if (!draggingKey) return;

    const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

    const handleMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const rawX = (e.clientX - rect.left) / scale;
      const rawY = (e.clientY - rect.top)  / scale;
      let x = clamp(Math.round(rawX - dragOffsetRef.current.x), CANVAS_W);
      let y = clamp(Math.round(rawY - dragOffsetRef.current.y), CANVAS_H);

      const width = useScoreboardStore.getState().elements[draggingKey]?.width ?? 0;
      let snappedV = false;
      let snappedH = false;

      if (!e.shiftKey) {
        if (Math.abs(x + width / 2 - CANVAS_W / 2) <= SNAP_THRESHOLD) {
          x = clamp(Math.round(CANVAS_W / 2 - width / 2), CANVAS_W);
          snappedV = true;
        }
        if (Math.abs(y - CANVAS_H / 2) <= SNAP_THRESHOLD) {
          y = CANVAS_H / 2;
          snappedH = true;
        }
      }

      setSnapGuides((prev) =>
        prev.vertical === snappedV && prev.horizontal === snappedH
          ? prev
          : { vertical: snappedV, horizontal: snappedH }
      );
      setElementPosition(draggingKey, { x, y });
    };

    const handleUp = () => {
      setDraggingKey(null);
      setSnapGuides({ vertical: false, horizontal: false });
      document.body.style.userSelect  = "";
      document.body.style.cursor      = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor     = "grabbing";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup",   handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup",   handleUp);
    };
  }, [draggingKey, scale, setElementPosition]);

  // Drag handling for Custom Elements (Text+ & Image)
  useEffect(() => {
    if (!draggingCustomId) return;

    const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

    const handleMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const rawX = (e.clientX - rect.left) / scale;
      const rawY = (e.clientY - rect.top)  / scale;
      let x = clamp(Math.round(rawX - dragOffsetRef.current.x), CANVAS_W);
      let y = clamp(Math.round(rawY - dragOffsetRef.current.y), CANVAS_H);

      const width =
        useScoreboardStore.getState().customElements.find((c) => c.id === draggingCustomId)?.width ?? 0;
      let snappedV = false;
      let snappedH = false;

      if (!e.shiftKey) {
        if (Math.abs(x + width / 2 - CANVAS_W / 2) <= SNAP_THRESHOLD) {
          x = clamp(Math.round(CANVAS_W / 2 - width / 2), CANVAS_W);
          snappedV = true;
        }
        if (Math.abs(y - CANVAS_H / 2) <= SNAP_THRESHOLD) {
          y = CANVAS_H / 2;
          snappedH = true;
        }
      }

      setSnapGuides((prev) =>
        prev.vertical === snappedV && prev.horizontal === snappedH
          ? prev
          : { vertical: snappedV, horizontal: snappedH }
      );
      updateCustomElement(draggingCustomId, { x, y });
    };

    const handleUp = () => {
      setDraggingCustomId(null);
      setSnapGuides({ vertical: false, horizontal: false });
      document.body.style.userSelect  = "";
      document.body.style.cursor      = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor     = "grabbing";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup",   handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup",   handleUp);
    };
  }, [draggingCustomId, scale, updateCustomElement]);

  // Drag & Resize handling for Pinned Running Text on 1920x1080 preview canvas
  useEffect(() => {
    if (!tickerAction) return;

    const clampRange = (v: number, min: number, max: number) =>
      Math.min(Math.max(v, min), max);

    const handleMove = (e: PointerEvent) => {
      const start = tickerDragStartRef.current;
      const dx = (e.clientX - start.clientX) / scale;
      const dy = (e.clientY - start.clientY) / scale;

      if (tickerAction === "move") {
        let nextX = clampRange(Math.round(start.x + dx), 0, Math.max(0, CANVAS_W - start.width));
        let nextY = clampRange(Math.round(start.y + dy), 0, CANVAS_H - 40);
        let snappedV = false;
        let snappedH = false;

        if (!e.shiftKey) {
          if (Math.abs(nextX + start.width / 2 - CANVAS_W / 2) <= SNAP_THRESHOLD) {
            nextX = clampRange(Math.round(CANVAS_W / 2 - start.width / 2), 0, CANVAS_W - 260);
            snappedV = true;
          }
          if (Math.abs(nextY - CANVAS_H / 2) <= SNAP_THRESHOLD) {
            nextY = CANVAS_H / 2;
            snappedH = true;
          }
        }

        setSnapGuides((prev) =>
          prev.vertical === snappedV && prev.horizontal === snappedH
            ? prev
            : { vertical: snappedV, horizontal: snappedH }
        );
        updateRunningTextConfig({ pinnedX: nextX, pinnedY: nextY });
      } else if (tickerAction === "resize-r") {
        const nextWidth = clampRange(Math.round(start.width + dx), 260, CANVAS_W - start.x);
        updateRunningTextConfig({ pinnedWidth: nextWidth });
      } else if (tickerAction === "resize-l") {
        const rightEdge = start.x + start.width;
        const nextX = clampRange(Math.round(start.x + dx), 0, rightEdge - 260);
        const nextWidth = clampRange(rightEdge - nextX, 260, CANVAS_W);
        updateRunningTextConfig({ pinnedX: nextX, pinnedWidth: nextWidth });
      } else if (tickerAction === "resize-br") {
        const nextWidth = clampRange(Math.round(start.width + dx), 260, CANVAS_W - start.x);
        const nextFont = clampRange(Math.round(start.fontSize + dy * 0.25), 18, 84);
        updateRunningTextConfig({ pinnedWidth: nextWidth, fontSize: nextFont });
      }
    };

    const handleUp = () => {
      setTickerAction(null);
      setSnapGuides({ vertical: false, horizontal: false });
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor =
      tickerAction === "move"
        ? "grabbing"
        : tickerAction === "resize-br"
        ? "nwse-resize"
        : "ew-resize";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [tickerAction, scale, updateRunningTextConfig]);

  // Drag & 16:9 aspect-locked Resize handling for Pinned Moment Banner on 1920x1080 preview canvas
  useEffect(() => {
    if (!momentAction) return;

    const MIN_W = 480;
    const clampRange = (v: number, min: number, max: number) =>
      Math.min(Math.max(v, min), max);

    const handleMove = (e: PointerEvent) => {
      const start = momentDragStartRef.current;
      const dx = (e.clientX - start.clientX) / scale;
      const dy = (e.clientY - start.clientY) / scale;

      if (momentAction === "move") {
        const boxHeight = Math.round((start.width * 9) / 16);
        const maxX = Math.max(0, CANVAS_W - start.width);
        const maxY = Math.max(0, CANVAS_H - boxHeight);
        let nextX = clampRange(Math.round(start.x + dx), 0, maxX);
        let nextY = clampRange(Math.round(start.y + dy), 0, maxY);
        let snappedV = false;
        let snappedH = false;

        if (!e.shiftKey) {
          if (Math.abs(nextX + start.width / 2 - CANVAS_W / 2) <= SNAP_THRESHOLD) {
            nextX = clampRange(Math.round(CANVAS_W / 2 - start.width / 2), 0, maxX);
            snappedV = true;
          }
          if (Math.abs(nextY + boxHeight / 2 - CANVAS_H / 2) <= SNAP_THRESHOLD) {
            nextY = clampRange(Math.round(CANVAS_H / 2 - boxHeight / 2), 0, maxY);
            snappedH = true;
          }
        }

        setSnapGuides((prev) =>
          prev.vertical === snappedV && prev.horizontal === snappedH
            ? prev
            : { vertical: snappedV, horizontal: snappedH }
        );
        updateMomentConfig({ pinnedX: nextX, pinnedY: nextY });
      } else if (momentAction === "resize-r") {
        const maxWFromHeight = Math.floor(((CANVAS_H - start.y) * 16) / 9);
        const maxW = Math.max(MIN_W, Math.min(CANVAS_W - start.x, maxWFromHeight));
        const nextWidth = clampRange(Math.round(start.width + dx), MIN_W, maxW);
        updateMomentConfig({ pinnedWidth: nextWidth });
      } else if (momentAction === "resize-br") {
        const deltaFromX = dx;
        const deltaFromY = (dy * 16) / 9;
        const deltaW =
          Math.abs(deltaFromX) >= Math.abs(deltaFromY) ? deltaFromX : deltaFromY;
        const maxWFromHeight = Math.floor(((CANVAS_H - start.y) * 16) / 9);
        const maxW = Math.max(MIN_W, Math.min(CANVAS_W - start.x, maxWFromHeight));
        const nextWidth = clampRange(Math.round(start.width + deltaW), MIN_W, maxW);
        updateMomentConfig({ pinnedWidth: nextWidth });
      } else if (momentAction === "resize-l") {
        const rightEdge = start.x + start.width;
        const maxWFromHeight = Math.floor(((CANVAS_H - start.y) * 16) / 9);
        const maxW = Math.max(MIN_W, Math.min(rightEdge, maxWFromHeight));
        const nextWidth = clampRange(Math.round(start.width - dx), MIN_W, maxW);
        const nextX = clampRange(rightEdge - nextWidth, 0, Math.max(0, rightEdge - MIN_W));
        updateMomentConfig({ pinnedX: nextX, pinnedWidth: nextWidth });
      }
    };

    const handleUp = () => {
      setMomentAction(null);
      setSnapGuides({ vertical: false, horizontal: false });
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor =
      momentAction === "move"
        ? "grabbing"
        : momentAction === "resize-br"
        ? "nwse-resize"
        : "ew-resize";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [momentAction, scale, updateMomentConfig]);

  // Close Delete Scene dialog on Escape
  useEffect(() => {
    if (!deleteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDeleteModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteModalOpen]);

  const startTickerInteraction = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      action: "move" | "resize-l" | "resize-r" | "resize-br"
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const cfg = useRunningTextStore.getState().config;
      tickerDragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        x: cfg.pinnedX,
        y: cfg.pinnedY,
        width: cfg.pinnedWidth,
        fontSize: cfg.fontSize,
      };
      setTickerAction(action);
    },
    []
  );

  const startMomentInteraction = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      action: "move" | "resize-l" | "resize-r" | "resize-br"
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const cfg = useMomentBannerStore.getState().config;
      momentDragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        x: cfg.pinnedX,
        y: cfg.pinnedY,
        width: cfg.pinnedWidth,
      };
      setMomentAction(action);
    },
    []
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, key: ElementKey) => {
      if (useScoreboardStore.getState().elements[key]?.isLocked) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      dragOffsetRef.current = {
        x: (e.clientX - rect.left) / scale,
        y: (e.clientY - rect.top) / scale,
      };
      setDraggingKey(key);
    },
    [scale]
  );

  const handleCustomPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, id: string) => {
      const el = useScoreboardStore.getState().customElements.find((c) => c.id === id);
      if (el?.isLocked) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      dragOffsetRef.current = {
        x: (e.clientX - rect.left) / scale,
        y: (e.clientY - rect.top) / scale,
      };
      setDraggingCustomId(id);
    },
    [scale]
  );

  // ---- file upload helpers ----
  const processUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Harap upload file gambar (PNG, JPG, WebP).");
      return;
    }
    setIsUploading(true);
    const uploadScope = isMainScene
      ? layout.id ?? ""
      : `${layout.id ?? "scene"}-${activeScene.id}`;
    const uploadedUrl = await uploadBackgroundImage(file, uploadScope, !isMainScene);
    setIsUploading(false);
    if (uploadedUrl) {
      setSceneBackgroundImageUrl(activeScene.id, uploadedUrl);
    } else {
      alert("Gagal meng-upload gambar background ke Supabase Storage.");
    }
  };

  const handleStepScene = (delta: number) => {
    const target = scenes[activeSceneIndex + delta];
    if (target) setActiveSceneId(target.id);
  };

  const handleConfirmDeleteScene = (strategy: DeleteSceneStrategy) => {
    if (activeScene.isLockedMain) return;
    const targetId = activeScene.id;
    unpinDeletedScene(targetId);
    unpinDeletedMomentScene(targetId);
    deletePreviewScene(targetId, strategy);
    setDeleteModalOpen(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await processUpload(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processUpload(file);
  };

  // Font sizes in ABSOLUTE px — correct because elements live inside the
  // fixed 1920×1080 layer that is CSS-scaled down. cqh/vh would resolve
  // against the outer (small) container and produce wrong sizes.
  const nameFontSize  = `${layout.teamNameSize}px`;
  const scoreFontSize = `${layout.scoreSize}px`;

  const getFontFamily = (key: ElementKey) =>
    key === "team1_score" || key === "team2_score" ? (layout.scoreFontFamily || "Montserrat") : (layout.nameFontFamily || "Montserrat");

  const getContent = (key: ElementKey) => {
    if (key === "team1_name")
      return (
        <AnimatedTeamName
          value={team1.name || "TEAM 1"}
          align={elements[key].align}
          preset={animationConfig.teamName}
          speed={animationConfig.speed}
          style={getTextFillStyle(team1.nameColor)}
        />
      );
    if (key === "team2_name")
      return (
        <AnimatedTeamName
          value={team2.name || "TEAM 2"}
          align={elements[key].align}
          preset={animationConfig.teamName}
          speed={animationConfig.speed}
          style={getTextFillStyle(team2.nameColor)}
        />
      );
    if (key === "team1_score")
      return (
        <AnimatedScore
          value={team1.score}
          align={elements[key].align}
          preset={animationConfig.score}
          speed={animationConfig.speed}
          style={getTextFillStyle(team1.scoreColor)}
        />
      );
    return (
      <AnimatedScore
        value={team2.score}
        align={elements[key].align}
        preset={animationConfig.score}
        speed={animationConfig.speed}
        style={getTextFillStyle(team2.scoreColor)}
      />
    );
  };

  const getColor = (key: ElementKey): string => {
    if (key === "team1_name")  return team1.nameColor  || "#ffffff";
    if (key === "team1_score") return team1.scoreColor || "#ffffff";
    if (key === "team2_name")  return team2.nameColor  || "#ffffff";
    return team2.scoreColor || "#ffffff";
  };

  const getFontSize = (key: ElementKey) =>
    key === "team1_score" || key === "team2_score" ? scoreFontSize : nameFontSize;

  const canPrev = activeSceneIndex > 0;
  const canNext = activeSceneIndex < scenes.length - 1;
  const atSceneCap = scenes.length >= MAX_PREVIEW_SCENES;
  const activeShort = getSceneShortCode(activeScene.id);
  const isPinnedTickerShown =
    isTickerPinnedHere &&
    (activeSceneVisible || Boolean(runningTextFlash)) &&
    (runningTextConfig.isVisible || Boolean(runningTextFlash));

  return (
    <div className="relative w-full">
      {/* Desktop Carousel Arrows matching REMOTESCORING Figma layout */}
      {scenes.length > 1 ? (
        <>
          <button
            type="button"
            onClick={() => handleStepScene(-1)}
            disabled={!canPrev}
            aria-label="Previous preview scene"
            className="hidden xl:flex items-center justify-center w-11 h-11 rounded-full bg-[#16161a]/90 hover:bg-[#242429] border border-white/15 hover:border-white/35 text-white shadow-lg cursor-pointer transition-colors absolute -left-6 top-1/2 -translate-y-1/2 z-20 disabled:opacity-25 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleStepScene(1)}
            disabled={!canNext}
            aria-label="Next preview scene"
            className="hidden xl:flex items-center justify-center w-11 h-11 rounded-full bg-[#16161a]/90 hover:bg-[#242429] border border-white/15 hover:border-white/35 text-white shadow-lg cursor-pointer transition-colors absolute -right-6 top-1/2 -translate-y-1/2 z-20 disabled:opacity-25 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      ) : null}

      <div className="flex flex-col w-full rounded-[12px] border border-white/10 bg-[#1A1A1A]/80 backdrop-blur-xl p-4 sm:p-6 gap-4 sm:gap-5 shadow-lg overflow-hidden">
        {/* Header — Title on left, Scene Switcher & Add Preview (max 3) on right */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-2.5 sm:gap-3 text-white min-w-0">
            <ImageIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]" aria-hidden="true" />
            <h2 className="font-montserrat font-medium text-sm sm:text-base md:text-lg tracking-wider sm:tracking-widest uppercase leading-tight">
              OBS Preview
            </h2>
            {!activeSceneVisible ? (
              <span className="px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-300 whitespace-nowrap">
                {activeShort} Hidden in OBS
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Multi-Preview Tab Bar */}
            <div
              role="tablist"
              aria-label="OBS Preview Scenes"
              className="flex items-center gap-1 p-1 rounded-[10px] bg-[#111114] border border-white/10 overflow-x-auto max-w-full"
            >
              {scenes.map((scene) => {
                const isSelected = scene.id === activeScene.id;
                const short = getSceneShortCode(scene.id);
                const elCount =
                  customElements.filter((el) => getElementSceneId(el.metadata) === scene.id).length +
                  (scene.id === "main" ? 2 : 0);
                return (
                  <button
                    key={scene.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSceneId(scene.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-poppins whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                      isSelected
                        ? "bg-white/12 text-white border border-white/20"
                        : "text-zinc-400 hover:text-white border border-transparent"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: scene.accentColor,
                        opacity: scene.isVisible ? 1 : 0.3,
                      }}
                      aria-hidden="true"
                    />
                    <span className="font-mono font-bold text-[11px]">{short}</span>
                    <span className="hidden sm:inline max-w-[110px] truncate">{scene.name}</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-zinc-300">
                      {elCount}
                    </span>
                    {!scene.isVisible ? (
                      <span className="text-[10px] font-mono text-amber-300 uppercase">HID</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => addPreviewScene()}
              disabled={atSceneCap}
              title={atSceneCap ? "Maximum 3 preview scenes reached" : "Add new OBS preview scene"}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-xs font-poppins font-medium bg-[#242424] hover:bg-[#2c2c2c] border border-white/15 text-zinc-100 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{atSceneCap ? "Max 3/3 Scenes" : `Add Preview (${scenes.length}/${MAX_PREVIEW_SCENES})`}</span>
            </button>

            <div className="hidden sm:flex px-2.5 py-2 text-[11px] tracking-widest font-mono text-zinc-400 border border-white/10 rounded-[9px] bg-[#111114] uppercase shrink-0 whitespace-nowrap">
              1920×1080
            </div>
          </div>
        </div>

        {/* Active Scene Meta Strip: Rename, Mobile Prev/Next, Remove BG, Delete Scene */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-[#121215] border border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeScene.accentColor }}
              aria-hidden="true"
            />
            {isMainScene ? (
              <span className="font-poppins text-xs sm:text-sm font-semibold text-white truncate">
                {activeScene.name}
              </span>
            ) : (
              <EditableSceneNameInput
                key={activeScene.id}
                value={activeScene.name}
                onCommit={(next) => renamePreviewScene(activeScene.id, next)}
              />
            )}
            <span className="font-mono text-[11px] text-zinc-400 whitespace-nowrap">
              {isMainScene ? "(S1 Permanent Main)" : `(${activeShort} · Slot ${activeScene.slotIndex}/3)`}
            </span>
            {isMomentPinnedHere ? (
              <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 font-mono text-[10px] uppercase text-rose-300 whitespace-nowrap">
                Moment Banner Pinned
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {scenes.length > 1 ? (
              <div className="flex xl:hidden items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepScene(-1)}
                  disabled={!canPrev}
                  aria-label="Previous preview scene"
                  className="p-1.5 rounded-[7px] bg-[#242424] border border-white/10 text-zinc-200 cursor-pointer disabled:opacity-30"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepScene(1)}
                  disabled={!canNext}
                  aria-label="Next preview scene"
                  className="p-1.5 rounded-[7px] bg-[#242424] border border-white/10 text-zinc-200 cursor-pointer disabled:opacity-30"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {activeBgUrl ? (
              <button
                type="button"
                onClick={() => setSceneBackgroundImageUrl(activeScene.id, null)}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-poppins text-red-300 hover:text-red-200 border border-red-500/25 rounded-[7px] bg-red-500/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove BG</span>
              </button>
            ) : null}

            {!isMainScene ? (
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-poppins text-red-300 hover:text-red-200 border border-red-500/30 rounded-[7px] bg-red-500/10 hover:bg-red-500/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete Scene</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* Preview Canvas — fixed 1920×1080 layer scaled to fit container      */}
        {/* ------------------------------------------------------------------ */}
        <div
          ref={containerRef}
          className="relative w-full aspect-video rounded-[8px] bg-[#0A0A0C] border border-white/10 overflow-hidden touch-none"
          style={{ containerType: "size" }}
        >
          {/* Fixed-size inner canvas layer */}
          <div
            className="absolute top-0 left-0"
            style={{
              width: CANVAS_W,
              height: CANVAS_H,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {/* Background (hidden with scene on S2/S3; kept visible on S1 to preserve main frame graphic) */}
            <div
              className="absolute inset-0 transition-opacity duration-300"
              style={{ opacity: !isMainScene && !activeSceneVisible ? 0.15 : 1 }}
            >
              {activeBgUrl ? (
                <img
                  src={activeBgUrl}
                  alt={`${activeScene.name} Background`}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  draggable={false}
                />
              ) : (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                  style={{
                    backgroundImage: `
                      linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
                      linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
                    `,
                    backgroundSize: "80px 80px",
                  }}
                >
                  <span className="font-montserrat text-[40px] tracking-[0.08em] text-white/12 select-none pointer-events-none uppercase">
                    NO BACKGROUND UPLOADED
                  </span>
                </div>
              )}
            </div>

            {/* Draggable elements */}
            <div
              className="transition-opacity duration-300"
              style={{
                opacity: activeSceneVisible ? 1 : 0,
                pointerEvents: activeSceneVisible ? "auto" : "none",
              }}
            >
              {isMainScene
                ? ELEMENTS.map(({ key, accent }) => (
                    <DraggableElement
                      key={key}
                      posKey={key}
                      accent={accent}
                      isDragging={draggingKey === key}
                      onPointerDown={handlePointerDown}
                      fontSize={getFontSize(key)}
                      dropShadowFilter={getDropShadowFilter(getColor(key))}
                      fontFamily={getFontFamily(key)}
                      elements={elements}
                    >
                      {getContent(key)}
                    </DraggableElement>
                  ))
                : null}

              {/* Custom Elements scoped strictly to activeScene.id */}
              {activeCustomElements.map((el) => {
                const isLocked = !!el.isLocked;
                const isDragging = draggingCustomId === el.id;
                const isImage = el.type === "image";
                const isCounter = el.type === "counter" || el.type === "extra_team_score";
                const isExtraTeamName = el.type === "extra_team_name";
                const accent =
                  el.metadata?.accentColor ||
                  (el.type === "counter"
                    ? "#06b6d4"
                    : el.type === "extra_team_name" || el.type === "extra_team_score"
                    ? "#10b981"
                    : el.type === "text"
                    ? "#06b6d4"
                    : "#eab308");
                const textFill = !isImage ? getTextFillStyle(el.color) : undefined;
                const counterValue = isCounter
                  ? parseCounterValue(el.content, el.metadata?.min, el.metadata?.max)
                  : 0;

                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handleCustomPointerDown(e, el.id)}
                    className={`absolute select-none flex items-center ${el.type === "text" ? "whitespace-pre-wrap" : "whitespace-nowrap"}`}
                    style={{
                      left: el.x,
                      top: el.y,
                      width: el.width,
                      textAlign: el.align as React.CSSProperties["textAlign"],
                      fontFamily: el.fontFamily || "Montserrat",
                      fontSize: `${el.fontSize || 40}px`,
                      fontWeight: 700,
                      filter: !isImage ? getDropShadowFilter(el.color) : undefined,
                      cursor: isLocked ? "not-allowed" : isDragging ? "grabbing" : "grab",
                      outline: isLocked
                        ? "1px dashed rgba(245,158,11,0.35)"
                        : isDragging
                        ? `2px dashed ${accent}`
                        : `1px dashed ${accent}55`,
                      outlineOffset: 5,
                      transition: isDragging ? "none" : "outline 0.15s ease",
                      zIndex: isDragging ? 20 : 10,
                      transform: `rotate(${el.rotation || 0}deg)`,
                    }}
                  >
                    {el.type === "text" ? (
                      <AnimatedTeamName
                        value={el.content || "TEXT DEFAULT"}
                        align={el.align}
                        preset={animationConfig.customText}
                        speed={animationConfig.speed}
                        style={textFill}
                      />
                    ) : isExtraTeamName ? (
                      <AnimatedTeamName
                        value={el.content || "TEAM"}
                        align={el.align}
                        preset={animationConfig.teamName}
                        speed={animationConfig.speed}
                        style={textFill}
                      />
                    ) : isCounter ? (
                      el.type === "counter" && el.metadata?.showLabel ? (
                        <span
                          className="w-full inline-flex items-center gap-3"
                          style={{
                            justifyContent:
                              el.align === "left"
                                ? "flex-start"
                                : el.align === "right"
                                ? "flex-end"
                                : "center",
                          }}
                        >
                          <span className="inline-block" style={textFill}>
                            {el.metadata?.label || "COUNTER"}
                          </span>
                          <span className="inline-block min-w-[1.2em]">
                            <AnimatedScore
                              value={counterValue}
                              align="center"
                              preset={animationConfig.score}
                              speed={animationConfig.speed}
                              style={textFill}
                            />
                          </span>
                        </span>
                      ) : (
                        <AnimatedScore
                          value={counterValue}
                          align={el.align}
                          preset={animationConfig.score}
                          speed={animationConfig.speed}
                          style={textFill}
                        />
                      )
                    ) : el.content ? (
                      <img src={el.content} alt="Custom Element" className="w-full object-contain pointer-events-none" />
                    ) : (
                      <div className="w-full h-16 bg-cyan-950/40 border border-dashed border-cyan-500/40 flex items-center justify-center text-xs text-cyan-300">
                        NO IMAGE UPLOADED
                      </div>
                    )}

                    {isLocked && (
                      <span
                        className="absolute -top-3 -right-3 p-0.5 rounded bg-black/80 border border-amber-500/40 text-amber-400 pointer-events-none shadow-sm flex items-center justify-center"
                        title="Element is locked"
                      >
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Interactive Draggable & Resizable Pinned Running Text (1:1 synced to OBS) */}
            {isTickerPinnedHere ? (
              <div
                onPointerDown={(e) => startTickerInteraction(e, "move")}
                className="absolute select-none transition-opacity duration-300 group/ticker"
                style={{
                  left: runningTextConfig.pinnedX,
                  top: runningTextConfig.pinnedY,
                  width: runningTextConfig.pinnedWidth,
                  opacity: activeSceneVisible || Boolean(runningTextFlash) ? 1 : 0,
                  pointerEvents: activeSceneVisible || Boolean(runningTextFlash) ? "auto" : "none",
                  cursor: tickerAction === "move" ? "grabbing" : "grab",
                  outline:
                    tickerAction !== null
                      ? "2px dashed #f59e0b"
                      : "1px dashed rgba(245, 158, 11, 0.55)",
                  outlineOffset: 6,
                  zIndex: tickerAction !== null ? 28 : 25,
                }}
              >
                <RunningTextBar
                  config={runningTextConfig}
                  flashMessage={runningTextFlash}
                  mode="preview-pinned"
                />

                {/* Left Edge Width Resize Handle */}
                <button
                  type="button"
                  aria-label="Resize pinned running text from left edge"
                  onPointerDown={(e) => startTickerInteraction(e, "resize-l")}
                  title="Drag left edge to resize width"
                  className="absolute -left-3 top-1/2 -translate-y-1/2 w-3.5 h-12 rounded-full bg-amber-400/90 hover:bg-amber-300 border-2 border-[#0A0A0C] shadow-md cursor-ew-resize z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                />

                {/* Right Edge Width Resize Handle */}
                <button
                  type="button"
                  aria-label="Resize pinned running text from right edge"
                  onPointerDown={(e) => startTickerInteraction(e, "resize-r")}
                  title="Drag right edge to resize width"
                  className="absolute -right-3 top-1/2 -translate-y-1/2 w-3.5 h-12 rounded-full bg-amber-400/90 hover:bg-amber-300 border-2 border-[#0A0A0C] shadow-md cursor-ew-resize z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                />

                {/* Bottom-Right Corner Scale Handle (Width + Font Size) */}
                <button
                  type="button"
                  aria-label="Resize pinned running text width and font size"
                  onPointerDown={(e) => startTickerInteraction(e, "resize-br")}
                  title="Drag corner to resize width & font size"
                  className="absolute -right-3.5 -bottom-3.5 w-6 h-6 rounded-[6px] bg-amber-400 hover:bg-amber-300 border-2 border-[#0A0A0C] shadow-lg cursor-nwse-resize z-30 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span className="w-2 h-2 border-r-2 border-b-2 border-[#0A0A0C]" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {/* Interactive Draggable & 16:9 Resizable Pinned Moment Banner (1:1 synced to OBS) */}
            {isMomentPinnedHere ? (
              <div
                onPointerDown={(e) => startMomentInteraction(e, "move")}
                className="absolute select-none transition-opacity duration-200"
                style={{
                  left: momentConfig.pinnedX,
                  top: momentConfig.pinnedY,
                  width: momentConfig.pinnedWidth,
                  height: pinnedMomentHeight,
                  opacity: activeSceneVisible ? 1 : 0.72,
                  cursor: momentAction === "move" ? "grabbing" : "grab",
                  outline:
                    momentAction !== null
                      ? "3px dashed #f43f5e"
                      : "2px dashed rgba(244, 63, 94, 0.7)",
                  outlineOffset: -2,
                  zIndex: momentAction !== null ? 29 : 24,
                }}
              >
                <div className="pointer-events-none w-full h-full">
                  <MomentPlayer
                    key={momentConfig.activeTemplateId}
                    templateId={momentConfig.activeTemplateId}
                    props={momentConfig.templates[momentConfig.activeTemplateId]}
                    mode="preview-pinned"
                    initialFrame={240}
                  />
                </div>

                {/* Inset Left Edge 16:9 Resize Handle (remains visible & grabbable even at 1920x1080) */}
                <button
                  type="button"
                  aria-label="Resize pinned moment banner from left edge"
                  onPointerDown={(e) => startMomentInteraction(e, "resize-l")}
                  title="Drag left edge to resize 16:9 banner"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-16 rounded-full bg-rose-500/95 hover:bg-rose-400 border-2 border-[#0A0A0C] shadow-md cursor-ew-resize z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                />

                {/* Inset Right Edge 16:9 Resize Handle */}
                <button
                  type="button"
                  aria-label="Resize pinned moment banner from right edge"
                  onPointerDown={(e) => startMomentInteraction(e, "resize-r")}
                  title="Drag right edge to resize 16:9 banner"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-16 rounded-full bg-rose-500/95 hover:bg-rose-400 border-2 border-[#0A0A0C] shadow-md cursor-ew-resize z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                />

                {/* Inset Bottom-Right Corner 16:9 Scale Handle */}
                <button
                  type="button"
                  aria-label="Resize pinned moment banner 16:9 corner"
                  onPointerDown={(e) => startMomentInteraction(e, "resize-br")}
                  title="Drag corner to resize 16:9 banner"
                  className="absolute right-3 bottom-3 w-8 h-8 rounded-[8px] bg-rose-500 hover:bg-rose-400 border-2 border-[#0A0A0C] shadow-lg cursor-nwse-resize z-30 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                >
                  <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-white" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {/* Magnetic Center Snap Guides */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.6)] z-30 transition-opacity duration-150 ${
                snapGuides.vertical ? "opacity-100" : "opacity-0"
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2px] bg-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.6)] z-30 transition-opacity duration-150 ${
                snapGuides.horizontal ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>

          {/* Coordinate badges — sit outside scaled layer, in % space */}
          {activeSceneVisible && (
            <>
              {isMainScene
                ? ELEMENTS.map(({ key, accent }) => (
                    <CoordBadge
                      key={key}
                      x={elements[key].x}
                      y={elements[key].y}
                      accent={accent}
                      dragging={draggingKey === key}
                      isLocked={elements[key].isLocked}
                    />
                  ))
                : null}
              {activeCustomElements.map((el) => (
                <CoordBadge
                  key={el.id}
                  x={el.x}
                  y={el.y}
                  accent={
                    el.metadata?.accentColor ||
                    (el.type === "counter"
                      ? "#06b6d4"
                      : el.type === "extra_team_name" || el.type === "extra_team_score"
                      ? "#10b981"
                      : el.type === "text"
                      ? "#06b6d4"
                      : "#eab308")
                  }
                  dragging={draggingCustomId === el.id}
                  isLocked={el.isLocked}
                />
              ))}
            </>
          )}

          {isPinnedTickerShown ? (
            <CoordBadge
              x={runningTextConfig.pinnedX}
              y={runningTextConfig.pinnedY}
              accent="#f59e0b"
              dragging={tickerAction !== null}
              suffix={`TICKER W:${Math.round(runningTextConfig.pinnedWidth)} · ${runningTextConfig.fontSize}px`}
            />
          ) : null}

          {isMomentPinnedHere ? (
            <CoordBadge
              x={momentConfig.pinnedX}
              y={momentConfig.pinnedY}
              accent="#f43f5e"
              dragging={momentAction !== null}
              suffix={`MOMENT ${Math.round(momentConfig.pinnedWidth)}×${pinnedMomentHeight}`}
            />
          ) : null}
        </div>


        {/* Hidden File Input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/png, image/jpeg, image/webp"
          className="hidden"
        />

        {/* Upload Dropzone (scoped to active scene) */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          disabled={isUploading}
          className="flex flex-col items-center justify-center w-full py-4 rounded-[8px] border border-dashed border-white/10 bg-[#141414] hover:bg-white/5 hover:border-white/20 transition-[color,background-color,border-color,transform] duration-150 cursor-pointer group disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploading ? (
            <div className="flex items-center gap-2 text-zinc-300">
              <Loader2 className="w-5 h-5 animate-spin text-purple-400" aria-hidden="true" />
              <span className="font-poppins text-sm font-medium">Uploading {activeShort} background...</span>
            </div>
          ) : (
            <>
              <UploadCloud className="w-5 h-5 text-zinc-400 group-hover:text-white transition-colors mb-2" aria-hidden="true" />
              <span className="font-poppins font-medium text-sm text-zinc-300">
                {activeBgUrl
                  ? `Replace ${activeScene.name} Background`
                  : `Upload ${activeScene.name} Background`}
              </span>
              <span className="font-poppins text-[12px] text-zinc-500 mt-1">
                1920 × 1080 PNG, JPG or WebP. Drag &amp; drop or click to browse.
              </span>
            </>
          )}
        </button>
      </div>

      {/* Delete Scene Confirmation Dialog */}
      {deleteModalOpen && !isMainScene ? (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-backdrop"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-scene-title"
            className="w-full max-w-md rounded-[14px] border border-white/15 bg-[#16161A] p-5 space-y-4 shadow-2xl animate-modal-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-scene-title" className="font-montserrat text-sm font-bold uppercase tracking-wider text-white">
              Delete {activeShort} ({activeScene.name})?
            </h3>
            <p className="font-poppins text-xs text-zinc-300 leading-relaxed">
              This scene currently holds {activeCustomElements.length} custom element(s). Choose whether to move them safely back to S1 (Main Scoreboard) or delete them together with this scene.
              {isTickerPinnedHere ? (
                <span className="block mt-2 text-amber-300">
                  Running Text is currently pinned to {activeShort} and will automatically switch back to Standalone OBS output.
                </span>
              ) : null}
              {isMomentPinnedHere ? (
                <span className="block mt-2 text-rose-300">
                  Player Moment Banner is currently pinned to {activeShort} and will automatically switch back to Standalone OBS output.
                </span>
              ) : null}
            </p>
            <div className="flex flex-col gap-2 pt-1 font-poppins">
              <button
                type="button"
                onClick={() => handleConfirmDeleteScene("move-to-main")}
                className="w-full py-2.5 px-4 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Delete Scene &amp; Move Elements to S1 (Main)
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDeleteScene("delete-elements")}
                className="w-full py-2.5 px-4 rounded-[8px] bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                Delete Scene &amp; Its Elements
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="w-full py-2 px-4 rounded-[8px] text-zinc-400 hover:text-white text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
