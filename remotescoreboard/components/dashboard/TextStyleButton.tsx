"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { SlidersHorizontal } from "lucide-react";
import { parseTextStyle, getPreviewBackground } from "@/lib/textStyleHelper";

const TextStyleModal = dynamic(
  () => import("./TextStyleModal").then((mod) => mod.TextStyleModal),
  { ssr: false }
);

interface TextStyleButtonProps {
  label: string;
  value: string | null | undefined;
  onChange: (serializedStyle: string) => void;
  previewFontFamily?: string;
  mode?: "text" | "fill";
}

export function TextStyleButton({
  label,
  value,
  onChange,
  previewFontFamily = "Montserrat",
  mode = "text",
}: TextStyleButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const parsed = parseTextStyle(value);
  const previewBg = getPreviewBackground(parsed);
  const hasGlow = mode === "text" && parsed.shadows.some((s) => s.enabled);

  const getSubLabel = () => {
    if (parsed.type === "gradient") {
      return `Gradient (${parsed.gradient.stops.length} stops)${hasGlow ? " • Glow" : ""}`;
    }
    return `${parsed.solidColor.toUpperCase()}${hasGlow ? " • Glow" : ""}`;
  };

  return (
    <div className="flex-1 w-full font-poppins">
      <label className="block text-[13px] font-medium text-white/80 mb-2 uppercase tracking-wider">
        {label}
      </label>

      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className="flex items-center justify-between gap-3 w-full rounded-[8px] bg-[#242424] hover:bg-[#2a2a2a] border border-white/10 hover:border-white/20 px-3.5 py-3 transition-[color,background-color,border-color,transform] duration-150 cursor-pointer group text-left shadow-sm"
      >
        <div className="flex items-center gap-3 overflow-hidden min-w-0">
          {/* Visual Swatch */}
          <div
            className={`w-7 h-7 rounded-[6px] border border-white/20 shrink-0 shadow-sm transition-transform group-hover:scale-105 ${
              hasGlow ? "ring-2 ring-purple-500/60" : ""
            }`}
            style={{ background: previewBg }}
          />

          {/* Text Description */}
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold text-white truncate uppercase font-mono">
              {parsed.type === "gradient" ? "Linear Gradient" : parsed.solidColor.toUpperCase()}
            </span>
            <span className="text-[10px] text-zinc-400 font-mono truncate">
              {getSubLabel()}
            </span>
          </div>
        </div>

        {/* Right Icon */}
        <div className="flex items-center gap-1.5 text-zinc-400 group-hover:text-purple-400 transition-colors shrink-0">
          <SlidersHorizontal className="w-4 h-4" />
        </div>
      </button>

      {/* Popover / Modal — mounted lazily on demand */}
      {isModalOpen ? (
        <TextStyleModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={label}
          initialValue={value}
          onSave={onChange}
          previewFontFamily={previewFontFamily}
          mode={mode}
        />
      ) : null}
    </div>
  );
}
