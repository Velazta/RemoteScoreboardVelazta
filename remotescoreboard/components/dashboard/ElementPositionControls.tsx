"use client";

import React from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Lock,
  Unlock,
} from "lucide-react";
import type { TextAlignment } from "@/types/database";

interface ElementPositionControlsProps {
  label?: string;
  x: number;
  y: number;
  width: number;
  align: TextAlignment;
  isLocked?: boolean;
  accentColor?: string;
  onChangeX: (x: number) => void;
  onChangeY: (y: number) => void;
  onChangeWidth: (width: number) => void;
  onChangeAlign: (align: TextAlignment) => void;
  onToggleLock: () => void;
}

const ALIGNMENTS: Array<{
  type: TextAlignment;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: "left", Icon: AlignLeft },
  { type: "center", Icon: AlignCenter },
  { type: "right", Icon: AlignRight },
  { type: "justify", Icon: AlignJustify },
];

export const ElementPositionControls = React.memo(function ElementPositionControls({
  label = "LOCATION",
  x,
  y,
  width,
  align,
  isLocked = false,
  accentColor = "#06b6d4",
  onChangeX,
  onChangeY,
  onChangeWidth,
  onChangeAlign,
  onToggleLock,
}: ElementPositionControlsProps) {
  return (
    <div>
      <label className="block text-[13px] font-medium text-white/80 mb-2 uppercase tracking-wider">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 flex-1 min-w-[70px] bg-[#242424] border border-white/10 rounded-[8px] px-3 py-2">
          <span className="text-xs font-bold" style={{ color: accentColor }}>
            X
          </span>
          <input
            type="number"
            value={x}
            disabled={isLocked}
            onChange={(e) => onChangeX(Number(e.target.value) || 0)}
            className="w-full bg-transparent text-sm text-white font-mono text-center focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-1 min-w-[70px] bg-[#242424] border border-white/10 rounded-[8px] px-3 py-2">
          <span className="text-xs font-bold" style={{ color: accentColor }}>
            Y
          </span>
          <input
            type="number"
            value={y}
            disabled={isLocked}
            onChange={(e) => onChangeY(Number(e.target.value) || 0)}
            className="w-full bg-transparent text-sm text-white font-mono text-center focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-1 min-w-[70px] bg-[#242424] border border-white/10 rounded-[8px] px-3 py-2">
          <span className="text-xs font-bold" style={{ color: accentColor }}>
            W
          </span>
          <input
            type="number"
            value={width}
            disabled={isLocked}
            onChange={(e) => onChangeWidth(Number(e.target.value) || 0)}
            className="w-full bg-transparent text-sm text-white font-mono text-center focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed"
          />
        </div>

        <div className="flex items-center bg-[#242424] border border-white/10 rounded-[8px] p-1 gap-1">
          {ALIGNMENTS.map(({ type, Icon }) => {
            const isActive = align === type;
            return (
              <button
                key={type}
                type="button"
                disabled={isLocked}
                onClick={() => onChangeAlign(type)}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  isLocked ? "opacity-40 cursor-not-allowed" : ""
                } ${
                  isActive
                    ? "bg-cyan-500/20 text-cyan-400"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleLock}
          className={`p-2.5 rounded-[8px] border transition-colors cursor-pointer ${
            isLocked
              ? "bg-amber-500/10 border-amber-500/40 text-amber-400"
              : "bg-[#242424] border-white/10 text-zinc-400 hover:text-white"
          }`}
          title={isLocked ? "Unlock Element" : "Lock Element"}
        >
          {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
});
