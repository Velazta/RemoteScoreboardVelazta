"use client";

import React, { useState, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  Minus,
  Eye,
  EyeOff,
  RotateCw,
  ArrowLeftRight,
  Sparkles,
  Trash2,
  Check,
  Palette,
} from "lucide-react";
import {
  TextStyleConfig,
  ColorStop,
  DropShadowEffect,
  ESPORTS_STYLE_PRESETS,
} from "@/types/textStyle";
import {
  parseTextStyle,
  serializeTextStyle,
  buildLinearGradientCss,
  getTextStyleCSS,
  getPreviewBackground,
} from "@/lib/textStyleHelper";

interface TextStyleModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialValue: string | TextStyleConfig | null | undefined;
  onSave: (serializedStyle: string) => void;
  previewFontFamily?: string;
  mode?: "text" | "fill";
}

const EMPTY_SUBSCRIBE = () => () => {};

export function TextStyleModal({
  isOpen,
  onClose,
  title = "Text Fill & Effects",
  initialValue,
  onSave,
  previewFontFamily = "Montserrat",
  mode = "text",
}: TextStyleModalProps) {
  const mounted = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false
  );
  const [config, setConfig] = useState<TextStyleConfig>(() =>
    parseTextStyle(initialValue)
  );
  const [activeStopId, setActiveStopId] = useState<string>("");
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const [originalValue, setOriginalValue] = useState<string>(() =>
    typeof initialValue === "string" && initialValue
      ? initialValue
      : serializeTextStyle(parseTextStyle(initialValue))
  );
  const gradientBarRef = useRef<HTMLDivElement>(null);

  // Sync internal state ONLY when modal transitions from closed -> open
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      const parsed = parseTextStyle(initialValue);
      setConfig(parsed);
      setOriginalValue(
        typeof initialValue === "string" && initialValue
          ? initialValue
          : serializeTextStyle(parsed)
      );
      if (parsed.gradient.stops.length > 0) {
        setActiveStopId(parsed.gradient.stops[0].id);
      }
    }
  }

  if (!isOpen || !mounted) return null;

  // Helper to update state and immediately broadcast live preview to parent
  const updateConfigAndNotify = (newConfig: TextStyleConfig) => {
    setConfig(newConfig);
    const serialized = serializeTextStyle(newConfig);
    onSave(serialized);
  };

  // Active stop helper
  const activeStop =
    config.gradient.stops.find((s) => s.id === activeStopId) ||
    config.gradient.stops[0];

  // Handlers for Solid Color
  const handleSolidColorChange = (color: string) => {
    updateConfigAndNotify({ ...config, solidColor: color });
  };

  const handleSolidOpacityChange = (opacity: number) => {
    updateConfigAndNotify({ ...config, solidOpacity: opacity });
  };

  // Handlers for Gradient
  const handleAngleChange = (angle: number) => {
    updateConfigAndNotify({
      ...config,
      gradient: { ...config.gradient, angle: ((angle % 360) + 360) % 360 },
    });
  };

  const handleReverseGradient = () => {
    updateConfigAndNotify({
      ...config,
      gradient: {
        ...config.gradient,
        stops: config.gradient.stops
          .map((s) => ({ ...s, offset: 100 - s.offset }))
          .sort((a, b) => a.offset - b.offset),
      },
    });
  };

  const handleAddStopAtOffset = (offset: number) => {
    const newId = `s_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    const newStop: ColorStop = {
      id: newId,
      offset: Math.round(Math.max(0, Math.min(100, offset))),
      color: activeStop ? activeStop.color : "#FFACF7",
      opacity: 100,
    };
    const updatedStops = [...config.gradient.stops, newStop].sort((a, b) => a.offset - b.offset);
    setActiveStopId(newId);
    updateConfigAndNotify({
      ...config,
      gradient: { ...config.gradient, stops: updatedStops },
    });
  };

  const handleGradientBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!gradientBarRef.current) return;
    const rect = gradientBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const offset = Math.round((clickX / rect.width) * 100);
    handleAddStopAtOffset(offset);
  };

  const handleUpdateStop = (id: string, updates: Partial<ColorStop>) => {
    updateConfigAndNotify({
      ...config,
      gradient: {
        ...config.gradient,
        stops: config.gradient.stops.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      },
    });
  };

  const handleDeleteStop = (id: string) => {
    if (config.gradient.stops.length <= 2) return;
    const remaining = config.gradient.stops.filter((s) => s.id !== id);
    if (activeStopId === id) {
      const nextStop = config.gradient.stops.find((s) => s.id !== id);
      if (nextStop) setActiveStopId(nextStop.id);
    }
    updateConfigAndNotify({
      ...config,
      gradient: { ...config.gradient, stops: remaining },
    });
  };

  // Handlers for Effects (Drop Shadows)
  const handleAddShadow = () => {
    const newShadow: DropShadowEffect = {
      id: `sh_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      x: 0,
      y: 0,
      blur: 12,
      color: "#FF00E5",
      opacity: 90,
      enabled: true,
    };
    updateConfigAndNotify({
      ...config,
      shadows: [...config.shadows, newShadow],
    });
  };

  const handleUpdateShadow = (id: string, updates: Partial<DropShadowEffect>) => {
    updateConfigAndNotify({
      ...config,
      shadows: config.shadows.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    });
  };

  const handleDeleteShadow = (id: string) => {
    updateConfigAndNotify({
      ...config,
      shadows: config.shadows.filter((s) => s.id !== id),
    });
  };

  const handleApplyPreset = (presetConfig: TextStyleConfig) => {
    const cloned = JSON.parse(JSON.stringify(presetConfig));
    if (cloned.gradient.stops.length > 0) {
      setActiveStopId(cloned.gradient.stops[0].id);
    }
    updateConfigAndNotify(cloned);
  };

  const handleResetToDefault = () => {
    updateConfigAndNotify(parseTextStyle(mode === "fill" ? "#141418" : "#FFFFFF"));
  };

  const handleCancel = () => {
    // Revert to original style before modal was opened
    if (originalValue) {
      onSave(originalValue);
    }
    onClose();
  };

  const handleDone = () => {
    const serialized = serializeTextStyle(config);
    onSave(serialized);
    onClose();
  };

  const livePreviewStyle = getTextStyleCSS(config);
  const liveFillPreviewBg = getPreviewBackground(config);
  const isFillMode = mode === "fill";

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-modal-backdrop font-poppins"
      onClick={handleDone}
    >
      <div
        className="relative flex flex-col w-full max-w-xl max-h-[85vh] bg-[#141416] border border-white/20 rounded-[16px] shadow-2xl overflow-hidden text-white my-auto animate-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Fixed Height & Non-Shrinking */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#1A1A1E]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/30 text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-montserrat font-bold text-sm tracking-wide text-white uppercase">
                {title}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {isFillMode
                  ? "Solid & Linear Gradient Background Fill"
                  : "Figma-style Gradient Fill & Glow Effects"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDone}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Tutup &amp; Simpan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body - Scrollable Area with min-h-0 */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-6 custom-scrollbar">
          {/* Live Preview Screen */}
          <div className="flex flex-col items-center justify-center p-6 rounded-[12px] bg-[#0A0A0C] border border-white/10 relative overflow-hidden min-h-[110px]">
            <div
              className="absolute inset-0 opacity-15 pointer-events-none"
              style={{
                backgroundImage:
                  "radial-gradient(#ffffff 1px, transparent 1px), radial-gradient(#ffffff 1px, #0A0A0C 1px)",
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0, 10px 10px",
              }}
            />
            {isFillMode ? (
              <div
                className="relative w-full max-w-md h-12 rounded-[10px] border border-white/15 shadow-inner overflow-hidden ticker-checkerboard"
              >
                <div
                  className="w-full h-full"
                  style={{ background: liveFillPreviewBg }}
                />
              </div>
            ) : (
              <div
                className="relative text-3xl sm:text-4xl font-bold tracking-widest text-center select-none"
                style={{
                  fontFamily: previewFontFamily,
                  ...livePreviewStyle,
                }}
              >
                20 VELLORA
              </div>
            )}
            <span className="text-[10px] text-zinc-500 mt-2 uppercase tracking-wider font-mono">
              Live Preview
            </span>
          </div>

          {/* FILL SECTION */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Palette className="w-4 h-4 text-purple-400" />
                Fill Mode
              </span>

              {/* Mode Toggle Tabs */}
              <div className="flex items-center bg-[#202024] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => updateConfigAndNotify({ ...config, type: "solid" })}
                  className={`px-3 py-1 rounded-[6px] text-xs font-semibold tracking-wide transition-[color,background-color,border-color,transform] duration-150 cursor-pointer ${
                    config.type === "solid"
                      ? "bg-purple-600 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Solid
                </button>
                <button
                  type="button"
                  onClick={() => updateConfigAndNotify({ ...config, type: "gradient" })}
                  className={`px-3 py-1 rounded-[6px] text-xs font-semibold tracking-wide transition-[color,background-color,border-color,transform] duration-150 cursor-pointer ${
                    config.type === "gradient"
                      ? "bg-purple-600 text-white shadow-sm"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Linear Gradient
                </button>
              </div>
            </div>

            {/* TAB: SOLID */}
            {config.type === "solid" && (
              <div className="space-y-4 bg-[#1B1B1F] p-4 rounded-[12px] border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-white/20 shrink-0 cursor-pointer shadow-md">
                    <input
                      type="color"
                      value={config.solidColor}
                      onChange={(e) => handleSolidColorChange(e.target.value)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div
                      className="w-full h-full"
                      style={{ backgroundColor: config.solidColor }}
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-[11px] text-zinc-400 uppercase tracking-wider block mb-1">
                      Hex Color
                    </label>
                    <input
                      type="text"
                      value={config.solidColor.toUpperCase()}
                      onChange={(e) => handleSolidColorChange(e.target.value)}
                      className="w-full bg-[#111113] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-mono uppercase text-white focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <div className="w-24">
                    <label className="text-[11px] text-zinc-400 uppercase tracking-wider block mb-1">
                      Opacity: {config.solidOpacity}%
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={config.solidOpacity}
                      onChange={(e) => handleSolidOpacityChange(Number(e.target.value))}
                      className="w-full h-1.5 bg-[#333] rounded-lg appearance-none cursor-pointer accent-purple-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: LINEAR GRADIENT */}
            {config.type === "gradient" && (
              <div className="space-y-4 bg-[#1B1B1F] p-4 rounded-[12px] border border-white/10">
                {/* Visual Gradient Bar with interactive stops */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] text-zinc-400 uppercase tracking-wider">
                      Gradient Bar (Click track to add stop)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddStopAtOffset(50)}
                      className="flex items-center gap-1 text-[11px] text-purple-400 hover:text-purple-300 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Stop
                    </button>
                  </div>

                  <div
                    ref={gradientBarRef}
                    onClick={handleGradientBarClick}
                    className="relative w-full h-7 rounded-lg border border-white/20 cursor-crosshair shadow-inner"
                    style={{
                      background: buildLinearGradientCss({
                        angle: 90,
                        stops: config.gradient.stops,
                      }),
                    }}
                  >
                    {/* Render Pins for Each Stop */}
                    {config.gradient.stops.map((stop) => {
                      const isSelected = stop.id === activeStopId;
                      return (
                        <div
                          key={stop.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveStopId(stop.id);
                          }}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-8 rounded-[4px] border cursor-pointer transition-transform ${
                            isSelected
                              ? "border-white ring-2 ring-purple-500 scale-110 z-20 shadow-lg"
                              : "border-black/60 opacity-90 hover:scale-105 z-10"
                          }`}
                          style={{
                            left: `${stop.offset}%`,
                            backgroundColor: stop.color,
                          }}
                          title={`Stop ${stop.offset}% (${stop.color})`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Angle & Swap Controls */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="flex items-center gap-2 bg-[#111113] border border-white/10 rounded-lg px-3 py-1.5 flex-1 min-w-[140px]">
                    <RotateCw className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-xs text-zinc-400 font-mono">Angle:</span>
                    <input
                      type="number"
                      min={0}
                      max={360}
                      value={config.gradient.angle}
                      onChange={(e) => handleAngleChange(Number(e.target.value) || 0)}
                      className="w-12 bg-transparent text-xs text-white font-mono text-center focus:outline-none"
                    />
                    <span className="text-xs text-zinc-500 font-mono">°</span>
                  </div>

                  {/* Preset Angles */}
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: "180° ↓", angle: 180 },
                      { label: "90° →", angle: 90 },
                      { label: "45° ↗", angle: 45 },
                    ].map((item) => (
                      <button
                        key={item.angle}
                        type="button"
                        onClick={() => handleAngleChange(item.angle)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                          config.gradient.angle === item.angle
                            ? "bg-purple-600 text-white"
                            : "bg-[#25252A] text-zinc-400 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={handleReverseGradient}
                      className="p-2 rounded-lg bg-[#25252A] hover:bg-[#2e2e34] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      title="Reverse Gradient Direction"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Stops Table / List (Matching Figma Inspector Image 1) */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                    <span>Gradient Stops</span>
                    <span>{config.gradient.stops.length} points</span>
                  </div>

                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                    {config.gradient.stops.map((stop) => {
                      const isSelected = stop.id === activeStopId;
                      return (
                        <div
                          key={stop.id}
                          onClick={() => setActiveStopId(stop.id)}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border transition-[color,background-color,border-color,transform] duration-150 ${
                            isSelected
                              ? "bg-purple-950/20 border-purple-500/50"
                              : "bg-[#111113] border-white/5 hover:border-white/10"
                          }`}
                        >
                          {/* Position % */}
                          <div className="flex items-center gap-1 w-16 bg-[#18181B] border border-white/10 rounded px-2 py-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={stop.offset}
                              onChange={(e) =>
                                handleUpdateStop(stop.id, {
                                  offset: Math.min(100, Math.max(0, Number(e.target.value))),
                                })
                              }
                              className="w-full bg-transparent text-xs font-mono text-center text-white focus:outline-none"
                            />
                            <span className="text-[10px] text-zinc-500 font-mono">%</span>
                          </div>

                          {/* Color Swatch & Native Picker */}
                          <div className="relative w-7 h-7 rounded border border-white/20 shrink-0 overflow-hidden cursor-pointer shadow-sm">
                            <input
                              type="color"
                              value={stop.color}
                              onChange={(e) =>
                                handleUpdateStop(stop.id, { color: e.target.value })
                              }
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                            <div
                              className="w-full h-full"
                              style={{ backgroundColor: stop.color }}
                            />
                          </div>

                          {/* Hex Code Input */}
                          <input
                            type="text"
                            value={stop.color.toUpperCase()}
                            onChange={(e) =>
                              handleUpdateStop(stop.id, { color: e.target.value })
                            }
                            className="flex-1 min-w-[70px] bg-[#18181B] border border-white/10 rounded px-2.5 py-1 text-xs font-mono uppercase text-white focus:outline-none focus:border-purple-500"
                          />

                          {/* Opacity % */}
                          <div className="flex items-center gap-1 w-16 bg-[#18181B] border border-white/10 rounded px-2 py-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={stop.opacity ?? 100}
                              onChange={(e) =>
                                handleUpdateStop(stop.id, {
                                  opacity: Math.min(100, Math.max(0, Number(e.target.value))),
                                })
                              }
                              className="w-full bg-transparent text-xs font-mono text-center text-white focus:outline-none"
                            />
                            <span className="text-[10px] text-zinc-500 font-mono">%</span>
                          </div>

                          {/* Delete Stop Button */}
                          <button
                            type="button"
                            disabled={config.gradient.stops.length <= 2}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteStop(stop.id);
                            }}
                            className="p-1 rounded text-zinc-500 hover:text-red-400 disabled:opacity-20 disabled:hover:text-zinc-500 transition-colors cursor-pointer"
                            title={
                              config.gradient.stops.length <= 2
                                ? "Gradient requires at least 2 stops"
                                : "Remove stop"
                            }
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Esports Style Presets */}
                <div className="pt-2 border-t border-white/10">
                  <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                    Esports Color Presets
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ESPORTS_STYLE_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleApplyPreset(p.style)}
                        className="flex items-center gap-2 p-2 rounded-lg bg-[#111113] hover:bg-[#202025] border border-white/5 hover:border-purple-500/40 text-left transition-[color,background-color,border-color,transform] duration-150 group cursor-pointer"
                      >
                        <div
                          className="w-5 h-5 rounded border border-white/20 shrink-0 shadow-sm"
                          style={{
                            background: buildLinearGradientCss(p.style.gradient),
                          }}
                        />
                        <span className="text-[11px] font-medium text-zinc-300 group-hover:text-white truncate">
                          {p.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* EFFECTS SECTION (MULTI-LAYER DROP SHADOW / GLOW — Text Mode Only) */}
          {!isFillMode ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                Effects (Drop Shadow &amp; Glow)
              </span>
              <button
                type="button"
                onClick={handleAddShadow}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-xs font-semibold tracking-wide transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Drop Shadow
              </button>
            </div>

            {config.shadows.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-white/10 bg-[#161619] text-center text-xs text-zinc-500">
                Belum ada efek drop shadow. Klik &quot;Add Drop Shadow&quot; di atas untuk membuat teks glowing/neon!
              </div>
            ) : (
              <div className="space-y-3">
                {config.shadows.map((shadow, index) => (
                  <div
                    key={shadow.id}
                    className={`p-3.5 rounded-[12px] border transition-[color,background-color,border-color,opacity,transform] duration-150 ${
                      shadow.enabled
                        ? "bg-[#1B1B1F] border-white/10 shadow-sm"
                        : "bg-[#141416] border-white/5 opacity-60"
                    }`}
                  >
                    {/* Shadow Layer Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateShadow(shadow.id, { enabled: !shadow.enabled })
                          }
                          className={`p-1 rounded transition-colors cursor-pointer ${
                            shadow.enabled
                              ? "text-purple-400 hover:text-purple-300"
                              : "text-zinc-600 hover:text-zinc-400"
                          }`}
                          title={shadow.enabled ? "Disable Shadow" : "Enable Shadow"}
                        >
                          {shadow.enabled ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <EyeOff className="w-4 h-4" />
                          )}
                        </button>
                        <span className="text-xs font-bold text-white tracking-wide uppercase">
                          Drop shadow #{index + 1}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteShadow(shadow.id)}
                        className="p-1 rounded text-zinc-500 hover:text-red-400 transition-colors cursor-pointer"
                        title="Delete Shadow Layer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Shadow Controls Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      {/* Color & Opacity */}
                      <div className="sm:col-span-2 flex items-center gap-2 bg-[#111113] border border-white/10 rounded-lg p-1.5">
                        <div className="relative w-6 h-6 rounded border border-white/20 shrink-0 overflow-hidden cursor-pointer">
                          <input
                            type="color"
                            value={shadow.color}
                            onChange={(e) =>
                              handleUpdateShadow(shadow.id, { color: e.target.value })
                            }
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <div
                            className="w-full h-full"
                            style={{ backgroundColor: shadow.color }}
                          />
                        </div>
                        <input
                          type="text"
                          value={shadow.color.toUpperCase()}
                          onChange={(e) =>
                            handleUpdateShadow(shadow.id, { color: e.target.value })
                          }
                          className="w-20 bg-transparent text-xs font-mono uppercase text-white focus:outline-none"
                        />
                        <span className="text-[11px] text-zinc-500 font-mono ml-auto">
                          {shadow.opacity}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={shadow.opacity}
                          onChange={(e) =>
                            handleUpdateShadow(shadow.id, {
                              opacity: Number(e.target.value),
                            })
                          }
                          className="w-16 h-1 bg-[#333] rounded appearance-none cursor-pointer accent-purple-500"
                        />
                      </div>

                      {/* X & Y Offsets */}
                      <div className="flex items-center gap-1.5 bg-[#111113] border border-white/10 rounded-lg px-2.5 py-1.5">
                        <span className="text-[11px] font-bold text-purple-400 font-mono">X</span>
                        <input
                          type="number"
                          value={shadow.x}
                          onChange={(e) =>
                            handleUpdateShadow(shadow.id, { x: Number(e.target.value) || 0 })
                          }
                          className="w-full bg-transparent text-xs text-white font-mono text-center focus:outline-none"
                        />
                        <span className="text-[11px] text-zinc-500 font-mono">px</span>
                      </div>

                      <div className="flex items-center gap-1.5 bg-[#111113] border border-white/10 rounded-lg px-2.5 py-1.5">
                        <span className="text-[11px] font-bold text-purple-400 font-mono">Y</span>
                        <input
                          type="number"
                          value={shadow.y}
                          onChange={(e) =>
                            handleUpdateShadow(shadow.id, { y: Number(e.target.value) || 0 })
                          }
                          className="w-full bg-transparent text-xs text-white font-mono text-center focus:outline-none"
                        />
                        <span className="text-[11px] text-zinc-500 font-mono">px</span>
                      </div>

                      {/* Blur Radius */}
                      <div className="sm:col-span-4 flex items-center justify-between bg-[#111113] border border-white/10 rounded-lg px-3 py-1.5">
                        <span className="text-xs text-zinc-400 font-mono">
                          Blur Radius: <strong className="text-white">{shadow.blur}px</strong>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={60}
                          value={shadow.blur}
                          onChange={(e) =>
                            handleUpdateShadow(shadow.id, {
                              blur: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-48 h-1.5 bg-[#333] rounded appearance-none cursor-pointer accent-purple-500"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          ) : null}
        </div>

        {/* Sticky Footer - Always Visible & Never Cut Off */}
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-t border-white/10 bg-[#1A1A1E]">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            {isFillMode ? "Reset ke Dark Default" : "Reset ke Solid White"}
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDone}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs tracking-wider transition-[color,background-color,border-color,transform] duration-150 shadow-[0_0_15px_rgba(168,85,247,0.4)] cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
