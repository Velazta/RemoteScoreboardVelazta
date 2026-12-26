"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw, Minus, Plus, RotateCcw } from "lucide-react";
import type { MomentTemplateId, MomentTemplateProps } from "@/types/momentBanner";

const CANVAS_W = 1920;
const CANVAS_H = 1080;

type GizmoTarget = "avatar" | "killer";
type GizmoAction = "move" | "scale" | "rotate";

interface MomentCanvasEditorOverlayProps {
  templateId: MomentTemplateId;
  props: MomentTemplateProps;
  isPlaying: boolean;
  onUpdate: (patch: Partial<MomentTemplateProps>) => void;
}

interface BoxGeometry {
  target: GizmoTarget;
  label: string;
  accent: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function getBoxGeometries(
  templateId: MomentTemplateId,
  props: MomentTemplateProps
): BoxGeometry[] {
  const avatarScale = clamp(props.playerAvatarScale, 0.4, 2.5);

  if (templateId === "ocean-moment") {
    const avatarW = 495 * avatarScale;
    const avatarH = 540 * avatarScale;
    return [
      {
        target: "avatar",
        label: "Hero Character",
        accent: "#38bdf8",
        cx: 411 + props.playerAvatarOffsetX,
        cy: 760 + props.playerAvatarOffsetY - avatarH / 2,
        w: avatarW,
        h: avatarH,
        scale: props.playerAvatarScale,
        offsetX: props.playerAvatarOffsetX,
        offsetY: props.playerAvatarOffsetY,
        rotation: props.playerAvatarRotation,
      },
    ];
  }

  if (templateId === "blue-moment") {
    const avatarW = 540 * 1.07 * avatarScale;
    const avatarH = 550 * 1.07 * avatarScale;
    return [
      {
        target: "avatar",
        label: "Hero Character",
        accent: "#38bdf8",
        cx: 960 + props.playerAvatarOffsetX,
        cy: 838 + props.playerAvatarOffsetY - avatarH / 2,
        w: avatarW,
        h: avatarH,
        scale: props.playerAvatarScale,
        offsetX: props.playerAvatarOffsetX,
        offsetY: props.playerAvatarOffsetY,
        rotation: props.playerAvatarRotation,
      },
    ];
  }

  const isKiller4K = templateId === "killer-clutch-4k";

  const avatarBase = isKiller4K
    ? { left: 733, top: 302, w: 344, h: 356 }
    : { left: 534, top: 358, w: 294, h: 340 };

  const avatarW = avatarBase.w * avatarScale;
  const avatarH = avatarBase.h * avatarScale;
  const avatarBox: BoxGeometry = {
    target: "avatar",
    label: "Player Avatar",
    accent: "#a855f7",
    cx: avatarBase.left + avatarBase.w / 2 + props.playerAvatarOffsetX,
    cy: avatarBase.top + avatarBase.h / 2 + props.playerAvatarOffsetY,
    w: avatarW,
    h: avatarH,
    scale: props.playerAvatarScale,
    offsetX: props.playerAvatarOffsetX,
    offsetY: props.playerAvatarOffsetY,
    rotation: props.playerAvatarRotation,
  };

  if (!isKiller4K) {
    return [avatarBox];
  }

  const killerBase = { left: 1081, top: 228, w: 460, h: 430 };
  const killerW = killerBase.w * clamp(props.killerVideoScale, 0.2, 3);
  const killerH = killerBase.h * clamp(props.killerVideoScale, 0.2, 3);
  const killerBox: BoxGeometry = {
    target: "killer",
    label: "Killer Video",
    accent: "#f43f5e",
    cx: killerBase.left + killerBase.w / 2 + props.killerVideoOffsetX,
    cy: killerBase.top + killerBase.h / 2 + props.killerVideoOffsetY,
    w: killerW,
    h: killerH,
    scale: props.killerVideoScale,
    offsetX: props.killerVideoOffsetX,
    offsetY: props.killerVideoOffsetY,
    rotation: props.killerVideoRotation,
  };

  return [avatarBox, killerBox];
}

export default function MomentCanvasEditorOverlay({
  templateId,
  props,
  isPlaying,
  onUpdate,
}: MomentCanvasEditorOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [canvasScale, setCanvasScale] = useState(0.5);
  const [selectedTarget, setSelectedTarget] = useState<GizmoTarget | null>("avatar");
  const [activeDrag, setActiveDrag] = useState<{
    target: GizmoTarget;
    action: GizmoAction;
  } | null>(null);

  const dragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    centerClientX: 0,
    centerClientY: 0,
    startDist: 1,
    startAngleDeg: 0,
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    rotation: 0,
  });

  // Track exact preview-to-1920 scale
  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;
    const update = () => {
      if (el.offsetWidth > 0) {
        setCanvasScale(el.offsetWidth / CANVAS_W);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Global pointer listeners while dragging / scaling / rotating
  useEffect(() => {
    if (!activeDrag) return;
    const { target, action } = activeDrag;

    const handleMove = (e: PointerEvent) => {
      const s = dragStartRef.current;

      if (action === "move") {
        const dx = (e.clientX - s.clientX) / canvasScale;
        const dy = (e.clientY - s.clientY) / canvasScale;
        if (target === "avatar") {
          onUpdate({
            playerAvatarOffsetX: Math.round(clamp(s.offsetX + dx, -300, 300)),
            playerAvatarOffsetY: Math.round(clamp(s.offsetY + dy, -300, 300)),
          });
        } else {
          onUpdate({
            killerVideoOffsetX: Math.round(clamp(s.offsetX + dx, -400, 400)),
            killerVideoOffsetY: Math.round(clamp(s.offsetY + dy, -400, 400)),
          });
        }
      } else if (action === "scale") {
        const distNow = Math.max(
          12,
          Math.hypot(e.clientX - s.centerClientX, e.clientY - s.centerClientY)
        );
        const ratio = distNow / Math.max(12, s.startDist);
        const rawScale = Math.round(s.scale * ratio * 100) / 100;
        if (target === "avatar") {
          onUpdate({ playerAvatarScale: clamp(rawScale, 0.4, 2.5) });
        } else {
          onUpdate({ killerVideoScale: clamp(rawScale, 0.2, 3) });
        }
      } else if (action === "rotate") {
        const angleNow =
          (Math.atan2(e.clientY - s.centerClientY, e.clientX - s.centerClientX) * 180) / Math.PI;
        let nextRot = s.rotation + (angleNow - s.startAngleDeg);
        // Normalize into [-180, 180]
        while (nextRot > 180) nextRot -= 360;
        while (nextRot < -180) nextRot += 360;
        if (e.shiftKey) {
          nextRot = Math.round(nextRot / 15) * 15;
        } else {
          nextRot = Math.round(nextRot);
        }
        nextRot = clamp(nextRot, -180, 180);
        if (target === "avatar") {
          onUpdate({ playerAvatarRotation: nextRot });
        } else {
          onUpdate({ killerVideoRotation: nextRot });
        }
      }
    };

    const handleUp = () => {
      setActiveDrag(null);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };

    document.body.style.userSelect = "none";
    document.body.style.cursor =
      action === "move" ? "grabbing" : action === "rotate" ? "grabbing" : "nwse-resize";
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [activeDrag, canvasScale, onUpdate]);

  // Hide gizmos cleanly while local preview playback is running
  if (isPlaying) return null;

  const boxes = getBoxGeometries(templateId, props);
  const resolvedSelected: GizmoTarget | null =
    selectedTarget && boxes.some((b) => b.target === selectedTarget) ? selectedTarget : null;
  const selectedBox = boxes.find((b) => b.target === resolvedSelected) ?? null;

  const beginInteraction = (
    e: React.PointerEvent<HTMLElement>,
    box: BoxGeometry,
    action: GizmoAction
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedTarget(box.target);

    const rect = overlayRef.current?.getBoundingClientRect();
    const centerClientX = rect ? rect.left + (box.cx / CANVAS_W) * rect.width : e.clientX;
    const centerClientY = rect ? rect.top + (box.cy / CANVAS_H) * rect.height : e.clientY;
    const startDist = Math.max(
      12,
      Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY)
    );
    const startAngleDeg =
      (Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * 180) / Math.PI;

    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      centerClientX,
      centerClientY,
      startDist,
      startAngleDeg,
      offsetX: box.offsetX,
      offsetY: box.offsetY,
      scale: box.scale,
      rotation: box.rotation,
    };
    setActiveDrag({ target: box.target, action });
  };

  const stepScale = (box: BoxGeometry, delta: number) => {
    if (box.target === "avatar") {
      onUpdate({
        playerAvatarScale: clamp(Math.round((box.scale + delta) * 100) / 100, 0.4, 2.5),
      });
    } else {
      onUpdate({
        killerVideoScale: clamp(Math.round((box.scale + delta) * 100) / 100, 0.2, 3),
      });
    }
  };

  const resetTarget = (target: GizmoTarget) => {
    if (target === "avatar") {
      onUpdate({
        playerAvatarScale: 1,
        playerAvatarOffsetX: 0,
        playerAvatarOffsetY: 0,
        playerAvatarRotation: 0,
      });
    } else {
      onUpdate({
        killerVideoScale: 1,
        killerVideoOffsetX: 0,
        killerVideoOffsetY: 0,
        killerVideoRotation: 0,
      });
    }
  };

  return (
    <div
      ref={overlayRef}
      className="absolute inset-x-0 top-0 bottom-11 z-20 pointer-events-none select-none"
    >
      {/* Scaled 1920x1080 interactive gizmo layer */}
      <div
        className="absolute top-0 left-0"
        style={{
          width: CANVAS_W,
          height: CANVAS_H,
          transform: `scale(${canvasScale})`,
          transformOrigin: "top left",
        }}
      >
        {boxes.map((box) => {
          const isSelected = resolvedSelected === box.target;
          const isDraggingThis = activeDrag?.target === box.target;
          const left = box.cx - box.w / 2;
          const top = box.cy - box.h / 2;

          return (
            <div
              key={box.target}
              onPointerDown={(e) => beginInteraction(e, box, "move")}
              className="absolute pointer-events-auto group"
              style={{
                left,
                top,
                width: box.w,
                height: box.h,
                transform: `rotate(${box.rotation}deg)`,
                transformOrigin: "center center",
                cursor: isDraggingThis && activeDrag?.action === "move" ? "grabbing" : "grab",
                outline: isSelected
                  ? `3px solid ${box.accent}`
                  : `2px dashed ${box.accent}88`,
                outlineOffset: 4,
                backgroundColor: isSelected ? `${box.accent}12` : "transparent",
              }}
            >
              {/* Unselected Hover Label */}
              {!isSelected ? (
                <span
                  className="absolute -top-9 left-0 px-2.5 py-1 rounded text-[18px] font-mono uppercase tracking-wider text-white opacity-80 group-hover:opacity-100 whitespace-nowrap pointer-events-none"
                  style={{ backgroundColor: "rgba(9,9,11,0.88)", border: `1px solid ${box.accent}` }}
                >
                  {box.label}
                </span>
              ) : null}

              {/* Selected Remotion/Figma Transform Handles */}
              {isSelected ? (
                <>
                  {/* Top Center Rotation Stem + Knob */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 -top-14 flex flex-col items-center pointer-events-auto"
                    onPointerDown={(e) => beginInteraction(e, box, "rotate")}
                    title="Drag to rotate (hold Shift for 15 deg snap)"
                  >
                    <button
                      type="button"
                      aria-label={`Rotate ${box.label}`}
                      className="w-10 h-10 rounded-full flex items-center justify-center border-2 border-[#09090b] text-white shadow-lg cursor-grab active:cursor-grabbing"
                      style={{ backgroundColor: box.accent }}
                    >
                      <RotateCw className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <div
                      className="w-[3px] h-5 pointer-events-none"
                      style={{ backgroundColor: box.accent }}
                    />
                  </div>

                  {/* 4 Corner Maximize / Minimize Scale Handles */}
                  {(
                    [
                      { key: "nw", cls: "-left-4 -top-4 cursor-nwse-resize" },
                      { key: "ne", cls: "-right-4 -top-4 cursor-nesw-resize" },
                      { key: "sw", cls: "-left-4 -bottom-4 cursor-nesw-resize" },
                      { key: "se", cls: "-right-4 -bottom-4 cursor-nwse-resize" },
                    ] as const
                  ).map((corner) => (
                    <button
                      key={corner.key}
                      type="button"
                      aria-label={`Resize ${box.label} ${corner.key}`}
                      onPointerDown={(e) => beginInteraction(e, box, "scale")}
                      title="Drag corner to scale up or down"
                      className={`absolute ${corner.cls} w-8 h-8 rounded-[6px] bg-white border-[3px] shadow-md pointer-events-auto`}
                      style={{ borderColor: box.accent }}
                    />
                  ))}
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Upright Floating Mini-Toolbar (outside scaled layer so text stays crisp) */}
      {selectedBox ? (
        <div
          className="absolute top-2.5 left-2.5 z-30 pointer-events-auto flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#111115]/92 backdrop-blur-md border border-white/15 shadow-xl font-mono text-[11px] text-zinc-200"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: selectedBox.accent }}
            aria-hidden="true"
          />
          <span className="font-semibold text-white uppercase tracking-wide mr-1">
            {selectedBox.label}
          </span>

          {boxes.length > 1 ? (
            <div className="flex items-center gap-1 pr-1.5 mr-1 border-r border-white/15">
              {boxes.map((b) => (
                <button
                  key={b.target}
                  type="button"
                  onClick={() => setSelectedTarget(b.target)}
                  className={`px-1.5 py-0.5 rounded text-[10px] uppercase cursor-pointer transition-colors ${
                    resolvedSelected === b.target
                      ? "bg-white/15 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {b.target === "avatar" ? "Avatar" : "Killer"}
                </button>
              ))}
            </div>
          ) : null}

          <button
            type="button"
            aria-label={`Decrease ${selectedBox.label} scale`}
            onClick={() => stepScale(selectedBox, -0.1)}
            className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <Minus className="w-3 h-3" aria-hidden="true" />
          </button>
          <span className="tabular-nums w-10 text-center text-white">
            {selectedBox.scale.toFixed(2)}x
          </span>
          <button
            type="button"
            aria-label={`Increase ${selectedBox.label} scale`}
            onClick={() => stepScale(selectedBox, 0.1)}
            className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
          </button>

          <span className="px-1.5 py-0.5 rounded bg-white/5 text-zinc-300 tabular-nums">
            {selectedBox.rotation}&deg;
          </span>

          <button
            type="button"
            onClick={() => resetTarget(selectedBox.target)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-zinc-200 hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
