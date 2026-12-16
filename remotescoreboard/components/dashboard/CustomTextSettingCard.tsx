"use client";

import React from "react";
import { Type, Trash2 } from "lucide-react";
import { FontPicker } from "./FontPicker";
import { TextStyleButton } from "./TextStyleButton";
import { ElementPositionControls } from "./ElementPositionControls";
import { useScoreboardStore, type CustomElementState } from "@/store/useScoreboardStore";

interface CustomTextSettingCardProps {
  element: CustomElementState;
  index: number;
}

export default function CustomTextSettingCard({ element, index }: CustomTextSettingCardProps) {
  const updateCustomElement = useScoreboardStore((s) => s.updateCustomElement);
  const deleteCustomElement = useScoreboardStore((s) => s.deleteCustomElement);
  const layoutId = useScoreboardStore((s) => s.layout.id);

  return (
    <div className="flex flex-col w-full bg-[#1A1A1A]/60 backdrop-blur-xl border border-white/10 rounded-[12px] p-6 shadow-lg space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Type className="w-5 h-5 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
          <h3 className="font-montserrat font-medium text-lg text-white uppercase tracking-wider drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]">
            {element.metadata?.label || `TEXT #${index + 1}`}
          </h3>
        </div>
      </div>

      <div className="space-y-4 font-poppins">
        <div>
          <label className="block text-[13px] font-medium text-white/80 mb-2 uppercase tracking-wider">
            TEXT
          </label>
          <textarea
            value={element.content}
            onChange={(e) => updateCustomElement(element.id, { content: e.target.value })}
            className="w-full rounded-[8px] bg-[#242424] border border-white/10 px-4 py-3.5 text-sm text-white focus:outline-none focus:border-white/30 transition-colors min-h-[100px] resize-y"
            placeholder="Type your text here... Press Enter for new line."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FontPicker
            label="FONT"
            valueFontFamily={element.fontFamily || "Montserrat"}
            valueCustomUrl={element.customFontUrl || null}
            onChange={(fontFamily, customFontUrl) =>
              updateCustomElement(element.id, { fontFamily, customFontUrl: customFontUrl || null })
            }
            layoutId={layoutId || "custom-text-fonts"}
          />

          <TextStyleButton
            label="TEXT COLOR & EFFECTS"
            value={element.color || "#ffffff"}
            onChange={(newStyle) => updateCustomElement(element.id, { color: newStyle })}
            previewFontFamily={element.fontFamily || "Montserrat"}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[13px] font-medium text-white/80 uppercase tracking-wider">
              TEXT SIZE
            </label>
            <span className="text-xs font-mono text-cyan-400 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-500/30">
              {element.fontSize || 40}px
            </span>
          </div>
          <input
            type="range"
            min={12}
            max={200}
            value={element.fontSize || 40}
            onChange={(e) => updateCustomElement(element.id, { fontSize: Number(e.target.value) })}
            className="w-full h-2 bg-[#242424] rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        <ElementPositionControls
          label="TEXT LOCATION"
          x={element.x}
          y={element.y}
          width={element.width}
          align={element.align}
          isLocked={element.isLocked}
          accentColor="#06b6d4"
          onChangeX={(x) => updateCustomElement(element.id, { x })}
          onChangeY={(y) => updateCustomElement(element.id, { y })}
          onChangeWidth={(width) => updateCustomElement(element.id, { width })}
          onChangeAlign={(align) => updateCustomElement(element.id, { align })}
          onToggleLock={() => updateCustomElement(element.id, { isLocked: !element.isLocked })}
        />

        <button
          type="button"
          onClick={() => deleteCustomElement(element.id)}
          className="w-full py-3 mt-2 rounded-[8px] border border-red-500/40 hover:border-red-500 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium text-sm transition-[color,background-color,border-color,transform] duration-150 cursor-pointer flex items-center justify-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}
