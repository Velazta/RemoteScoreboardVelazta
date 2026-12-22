"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Copy,
  Check,
  Play,
  Pause,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Zap,
  Monitor,
  SlidersHorizontal,
} from "lucide-react";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import {
  RUNNING_TEXT_DIRECTIONS,
  RUNNING_TEXT_DISPLAY_MODES,
  RUNNING_TEXT_SEPARATORS,
  getPinnedDockPresetY,
} from "@/lib/runningTextHelpers";
import { getObsTickerUrl, getSceneShortCode } from "@/lib/sceneHelpers";
import type { PreviewSceneId } from "@/types/scene";
import type { RunningTextDockPosition } from "@/types/runningText";
import RunningTextBar from "./RunningTextBar";
import { TextStyleButton } from "./TextStyleButton";
import { FontPicker } from "./FontPicker";

const EMPTY_SUBSCRIBE = () => () => {};
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

interface RunningTextStudioCardProps {
  onRemove?: () => void;
}

export default function RunningTextStudioCard({ onRemove }: RunningTextStudioCardProps) {
  const config = useRunningTextStore((s) => s.config);
  const flashMessage = useRunningTextStore((s) => s.flashMessage);
  const updateConfig = useRunningTextStore((s) => s.updateConfig);
  const addMessage = useRunningTextStore((s) => s.addMessage);
  const updateMessage = useRunningTextStore((s) => s.updateMessage);
  const removeMessage = useRunningTextStore((s) => s.removeMessage);
  const triggerFlash = useRunningTextStore((s) => s.triggerFlash);

  const obsToken = useScoreboardStore((s) => s.obsToken);
  const scenes = useScoreboardStore((s) => s.scenes);
  const layoutId = useScoreboardStore((s) => s.layout.id);

  const origin = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => window.location.origin,
    () => ""
  );

  const [previewBackdrop, setPreviewBackdrop] = useState<"dark" | "alpha">("dark");
  const [flashDraft, setFlashDraft] = useState("MATCH POINT: LIVE ANNOUNCEMENT");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const tickerUrl =
    origin && obsToken
      ? getObsTickerUrl(origin, obsToken)
      : "https://velazta.live/obs/ticker/...";

  const pinnedScene = config.pinnedSceneId
    ? scenes.find((s) => s.id === config.pinnedSceneId) ?? null
    : null;

  const handleCopyTickerUrl = async () => {
    if (!obsToken) return;
    try {
      await navigator.clipboard.writeText(tickerUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      console.error("Gagal menyalin link running text");
    }
  };

  const handleSendFlash = () => {
    const trimmed = flashDraft.trim();
    if (!trimmed) return;
    triggerFlash(trimmed, 10000);
  };

  return (
    <section
      aria-label="Running Text Studio"
      className="relative z-20 flex flex-col w-full rounded-[14px] border border-white/10 bg-[#161618]"
    >
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 rounded-t-[13px] bg-[#1C1C20] border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <Monitor className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-montserrat font-semibold text-sm sm:text-base text-white tracking-wider uppercase">
              Running Text Studio
            </h3>
            <p className="font-poppins text-xs text-zinc-400">
              Live broadcast marquee ticker with standalone OBS source or scene pin
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => updateConfig({ isPlaying: !config.isPlaying })}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-xs font-poppins font-medium text-zinc-100 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            {config.isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => updateConfig({ isVisible: !config.isVisible })}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border text-xs font-poppins font-medium cursor-pointer transition-colors ${
              config.isVisible
                ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300"
                : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-300"
            } ${FOCUS_RING}`}
          >
            {config.isVisible ? (
              <>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visible in OBS</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hidden in OBS</span>
              </>
            )}
          </button>

          {onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              aria-label="Disable Running Text module"
              title="Disable Running Text"
              className={`p-2 rounded-[8px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Studio Body — Flat sections divided by hairline borders */}
      <div className="p-5 sm:p-6 space-y-7 font-poppins">
        {/* 1. LIVE RUNNING TEXT PREVIEW + OBS SOURCE */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
              1. Live Preview &amp; OBS Output
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  setPreviewBackdrop((prev) => (prev === "dark" ? "alpha" : "dark"))
                }
                className={`px-2.5 py-1.5 rounded-[7px] bg-[#242428] hover:bg-white/10 border border-white/10 font-mono text-[11px] text-zinc-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {previewBackdrop === "dark" ? "Backdrop: Dark" : "Backdrop: Alpha Grid"}
              </button>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-400">
                <span className="font-mono text-[11px] uppercase">Output:</span>
                <select
                  aria-label="Running text OBS output target"
                  value={config.pinnedSceneId ?? "standalone"}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateConfig({
                      pinnedSceneId: val === "standalone" ? null : (val as PreviewSceneId),
                    });
                  }}
                  className={`px-2.5 py-1.5 rounded-[7px] bg-[#242428] border border-white/15 text-xs text-white cursor-pointer ${FOCUS_RING}`}
                >
                  <option value="standalone" className="bg-[#18181c] text-white">
                    Standalone OBS Source
                  </option>
                  {scenes.map((scene) => (
                    <option
                      key={scene.id}
                      value={scene.id}
                      className="bg-[#18181c] text-white"
                    >
                      Pin to {getSceneShortCode(scene.id)} ({scene.name})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div
            className={`w-full min-h-[116px] rounded-[10px] border border-white/10 px-5 py-7 flex items-center justify-center overflow-x-clip overflow-y-visible ${
              previewBackdrop === "alpha" ? "ticker-checkerboard" : "bg-[#0B0B0E]"
            }`}
          >
            <RunningTextBar
              config={config}
              flashMessage={flashMessage}
              mode="preview"
            />
          </div>

          {/* Standalone OBS Link Copy Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 px-3.5 py-2.5 rounded-[8px] bg-[#242428] border border-white/10 flex items-center justify-between gap-2 min-w-0">
              <span className="font-mono text-xs text-zinc-200 truncate select-all">
                {tickerUrl}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyTickerUrl}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] active:scale-95 text-white font-montserrat font-bold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(168,85,247,0.35)] cursor-pointer transition-[color,background-color,transform] duration-150 shrink-0 ${FOCUS_RING}`}
            >
              {copiedUrl ? (
                <Check className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
              )}
              <span>{copiedUrl ? "Copied!" : "Copy Ticker Link"}</span>
            </button>
          </div>
        </div>

        {/* 2. CONTENT & MESSAGE QUEUE */}
        <div className="pt-6 border-t border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
              2. Content &amp; Message Queue
            </span>
            <button
              type="button"
              onClick={() => addMessage("NEW ANNOUNCEMENT")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-xs font-medium text-purple-200 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Message</span>
            </button>
          </div>

          <div className="space-y-2">
            {config.messages.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  aria-label={`Enable message ${idx + 1}`}
                  onChange={(e) => updateMessage(item.id, { enabled: e.target.checked })}
                  className="w-4 h-4 accent-purple-500 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => updateMessage(item.id, { text: e.target.value })}
                  placeholder={`Announcement ${idx + 1}...`}
                  className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white placeholder-zinc-500 ${FOCUS_RING}`}
                />
                {config.messages.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => removeMessage(item.id)}
                    aria-label={`Remove message ${idx + 1}`}
                    className={`p-2 rounded-[7px] text-zinc-400 hover:text-red-300 hover:bg-red-500/10 cursor-pointer transition-colors shrink-0 ${FOCUS_RING}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Separator */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-400 uppercase tracking-wider">
                Message Separator
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {RUNNING_TEXT_SEPARATORS.map((sep) => {
                  const isSel = config.separator === sep;
                  return (
                    <button
                      key={sep}
                      type="button"
                      aria-pressed={isSel}
                      onClick={() => updateConfig({ separator: sep })}
                      className={`px-3 py-1.5 rounded-[7px] font-mono text-xs border cursor-pointer transition-colors ${
                        isSel
                          ? "bg-purple-500/20 border-purple-400/60 text-white"
                          : "bg-[#242428] border-white/10 text-zinc-400 hover:text-white"
                      } ${FOCUS_RING}`}
                    >
                      {sep}
                    </button>
                  );
                })}
                <input
                  type="text"
                  value={config.separator}
                  maxLength={8}
                  aria-label="Custom separator"
                  onChange={(e) => updateConfig({ separator: e.target.value })}
                  className={`w-16 px-2.5 py-1.5 rounded-[7px] bg-[#242428] border border-white/10 font-mono text-xs text-center text-white ${FOCUS_RING}`}
                />
              </div>
            </div>

            {/* Prefix Badge */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">
                  Prefix Badge
                </span>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.showPrefixBadge}
                    onChange={(e) => updateConfig({ showPrefixBadge: e.target.checked })}
                    className="accent-purple-500 cursor-pointer"
                  />
                  <span>Show</span>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={config.prefixBadgeText}
                  maxLength={24}
                  disabled={!config.showPrefixBadge}
                  onChange={(e) => updateConfig({ prefixBadgeText: e.target.value })}
                  placeholder="LIVE"
                  className={`flex-1 min-w-0 px-3 py-1.5 rounded-[7px] bg-[#242428] border border-white/10 font-mono text-xs text-white disabled:opacity-45 ${FOCUS_RING}`}
                />
                <input
                  type="color"
                  aria-label="Prefix badge accent color"
                  value={config.prefixBadgeColor}
                  disabled={!config.showPrefixBadge}
                  onChange={(e) => updateConfig({ prefixBadgeColor: e.target.value })}
                  className="w-9 h-8 rounded-[6px] bg-[#242428] border border-white/15 cursor-pointer disabled:opacity-45"
                />
              </div>
            </div>
          </div>

          {/* Quick Shoutout / Flash (10s) */}
          <div className="pt-2 space-y-2">
            <label
              htmlFor="ticker-flash-input"
              className="block text-xs font-medium text-amber-300 uppercase tracking-wider"
            >
              Quick Broadcast Flash (Interrupts for 10s, even if hidden)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                id="ticker-flash-input"
                type="text"
                value={flashDraft}
                onChange={(e) => setFlashDraft(e.target.value)}
                placeholder="Type temporary highlight announcement..."
                className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-[8px] bg-[#242428] border border-amber-500/30 text-xs sm:text-sm text-white ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={handleSendFlash}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-amber-500 hover:bg-amber-400 active:scale-95 text-[#141416] font-montserrat font-bold text-xs uppercase tracking-wider cursor-pointer transition-[background-color,transform] duration-150 shrink-0 ${FOCUS_RING}`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send Flash (10s)</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. DISPLAY MODE */}
        <div className="pt-6 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
              3. Display Mode
            </span>
            <span className="text-xs text-zinc-400">
              Visual layer only. Preserves your font and fill colors.
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {RUNNING_TEXT_DISPLAY_MODES.map((mode) => {
              const isSelected = config.displayMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateConfig({ displayMode: mode.id })}
                  className={`flex flex-col items-start gap-1 p-3.5 rounded-[10px] border text-left cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-purple-500/15 border-purple-400/70 text-white"
                      : "bg-[#202024] hover:bg-[#26262b] border-white/10 text-zinc-200"
                  } ${FOCUS_RING}`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-montserrat text-xs font-bold uppercase tracking-wide text-white">
                      {mode.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px] text-zinc-300 shrink-0">
                      {mode.tag}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 leading-snug">
                    {mode.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. ANIMATION */}
        <div className="pt-6 border-t border-white/10 space-y-4">
          <span className="block font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
            4. Animation
          </span>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-400 uppercase tracking-wider">
                Direction
              </span>
              <div className="grid grid-cols-2 gap-2">
                {RUNNING_TEXT_DIRECTIONS.map((dir) => {
                  const isSel = config.direction === dir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      aria-pressed={isSel}
                      onClick={() => updateConfig({ direction: dir.id })}
                      className={`px-3 py-2.5 rounded-[8px] border text-xs font-medium cursor-pointer transition-colors ${
                        isSel
                          ? "bg-purple-500/20 border-purple-400/65 text-white"
                          : "bg-[#242428] border-white/10 text-zinc-400 hover:text-white"
                      } ${FOCUS_RING}`}
                    >
                      {dir.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 uppercase tracking-wider font-medium">Speed</span>
                  <div className="flex items-center gap-2">
                    {[
                      { label: "Slow", val: 55 },
                      { label: "Normal", val: 95 },
                      { label: "Fast", val: 165 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={config.speedPxPerSec === preset.val}
                        onClick={() => updateConfig({ speedPxPerSec: preset.val })}
                        className={`px-2 py-0.5 rounded font-mono text-[10px] border cursor-pointer transition-colors ${
                          config.speedPxPerSec === preset.val
                            ? "bg-purple-500/20 border-purple-400/60 text-white"
                            : "bg-[#242428] border-white/10 text-zinc-400 hover:text-white"
                        } ${FOCUS_RING}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                    <span className="font-mono text-zinc-200 tabular-nums w-14 text-right">
                      {config.speedPxPerSec} px/s
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Running text scroll speed"
                  min={20}
                  max={240}
                  value={config.speedPxPerSec}
                  onChange={(e) => updateConfig({ speedPxPerSec: Number(e.target.value) })}
                  className="w-full accent-purple-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 uppercase tracking-wider font-medium">
                    Loop Gap
                  </span>
                  <span className="font-mono text-zinc-200 tabular-nums">{config.loopGapPx}px</span>
                </div>
                <input
                  type="range"
                  aria-label="Running text loop gap"
                  min={32}
                  max={240}
                  value={config.loopGapPx}
                  onChange={(e) => updateConfig({ loopGapPx: Number(e.target.value) })}
                  className="w-full accent-purple-500 cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between py-2 px-3 rounded-[8px] bg-[#242428] border border-white/10 cursor-pointer">
                <span className="text-xs text-zinc-200">Edge Fade Mask (Smooth OBS Entry)</span>
                <input
                  type="checkbox"
                  checked={config.edgeFade}
                  onChange={(e) => updateConfig({ edgeFade: e.target.checked })}
                  className="w-4 h-4 accent-purple-500 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* 5. STYLE & TYPOGRAPHY (REUSING TextStyleButton & FontPicker) */}
        <div className="pt-6 border-t border-white/10 space-y-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-purple-400" aria-hidden="true" />
            <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
              5. Style &amp; Typography
            </span>
          </div>

          {/* Row A: Text Fill + Background Fill (reusing TextStyleButton / TextStyleModal) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <TextStyleButton
              label="Text Color & Effects"
              value={config.textColor}
              onChange={(serialized) => updateConfig({ textColor: serialized })}
              previewFontFamily={config.fontFamily}
            />

            <div className="space-y-3">
              <TextStyleButton
                label="Background Fill"
                mode="fill"
                value={config.bgColor}
                onChange={(serialized) =>
                  updateConfig({ bgColor: serialized, transparentBg: false })
                }
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.transparentBg}
                    onChange={(e) => updateConfig({ transparentBg: e.target.checked })}
                    className="w-4 h-4 accent-purple-500 cursor-pointer"
                  />
                  <span>Transparent Background</span>
                </label>

                <div className="flex items-center gap-2 flex-1 min-w-[150px] max-w-[230px]">
                  <span className="text-xs text-zinc-400 whitespace-nowrap">Opacity</span>
                  <input
                    type="range"
                    aria-label="Background fill opacity"
                    min={0}
                    max={100}
                    disabled={config.transparentBg}
                    value={config.bgOpacity}
                    onChange={(e) => updateConfig({ bgOpacity: Number(e.target.value) })}
                    className="flex-1 accent-purple-500 cursor-pointer disabled:opacity-40"
                  />
                  <span className="font-mono text-xs text-zinc-200 tabular-nums w-9 text-right">
                    {config.transparentBg ? "0%" : `${config.bgOpacity}%`}
                  </span>
                </div>
              </div>

              {/* Background Outline (User-Controlled Color & Opacity / Transparent) + Shape */}
              <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showBorder}
                      onChange={(e) =>
                        updateConfig({
                          showBorder: e.target.checked,
                          borderOpacity:
                            e.target.checked && config.borderOpacity === 0 ? 60 : config.borderOpacity,
                        })
                      }
                      className="w-4 h-4 accent-purple-500 cursor-pointer"
                    />
                    <span>Background Outline</span>
                  </label>

                  <div className="flex items-center gap-2 flex-1 min-w-[180px] justify-end">
                    <input
                      type="color"
                      aria-label="Background outline color"
                      value={config.borderColor}
                      disabled={!config.showBorder}
                      onChange={(e) => updateConfig({ borderColor: e.target.value })}
                      className="w-7 h-7 rounded-[6px] bg-[#242428] border border-white/15 cursor-pointer disabled:opacity-35 shrink-0"
                    />
                    <input
                      type="range"
                      aria-label="Background outline opacity"
                      min={0}
                      max={100}
                      disabled={!config.showBorder}
                      value={config.borderOpacity}
                      onChange={(e) => updateConfig({ borderOpacity: Number(e.target.value) })}
                      className="w-24 accent-purple-500 cursor-pointer disabled:opacity-35"
                    />
                    <span className="font-mono text-[11px] text-zinc-300 tabular-nums w-12 text-right">
                      {!config.showBorder || config.borderOpacity === 0
                        ? "Transp"
                        : `${config.borderOpacity}%`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">Corner Shape</span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: "Bar", val: 0 },
                      { label: "Card", val: 12 },
                      { label: "Pill", val: 999 },
                    ].map((rad) => {
                      const isSel = config.borderRadius === rad.val;
                      return (
                        <button
                          key={rad.label}
                          type="button"
                          aria-pressed={isSel}
                          onClick={() => updateConfig({ borderRadius: rad.val })}
                          className={`px-2.5 py-1 rounded-[6px] font-mono text-[11px] border cursor-pointer transition-colors ${
                            isSel
                              ? "bg-white/15 border-white/35 text-white"
                              : "bg-[#242428] border-white/10 text-zinc-400 hover:text-white"
                          } ${FOCUS_RING}`}
                        >
                          {rad.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row B: FontPicker (Google + Custom Upload) + Font Size + Letter Spacing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <FontPicker
              label="Running Text Font"
              valueFontFamily={config.fontFamily}
              valueCustomUrl={config.customFontUrl}
              onChange={(fontFamily, customFontUrl) =>
                updateConfig({ fontFamily, customFontUrl })
              }
              layoutId={layoutId || "ticker"}
            />

            <div className="space-y-4 pt-0.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 uppercase tracking-wider font-medium">
                    Font Size
                  </span>
                  <span className="font-mono text-zinc-200 tabular-nums">{config.fontSize}px</span>
                </div>
                <input
                  type="range"
                  aria-label="Running text font size"
                  min={18}
                  max={84}
                  value={config.fontSize}
                  onChange={(e) => updateConfig({ fontSize: Number(e.target.value) })}
                  className="w-full accent-purple-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 uppercase tracking-wider font-medium">
                    Letter Spacing
                  </span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    {config.letterSpacingEm.toFixed(2)}em
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Running text letter spacing"
                  min={0}
                  max={25}
                  value={Math.round(config.letterSpacingEm * 100)}
                  onChange={(e) =>
                    updateConfig({ letterSpacingEm: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-purple-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Row C: Uppercase, Vertical Padding, Dock Presets & Pinned Canvas Coordinates */}
          <div className="space-y-3 pt-3 border-t border-white/10 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.uppercase}
                    onChange={(e) => updateConfig({ uppercase: e.target.checked })}
                    className="w-4 h-4 accent-purple-500 cursor-pointer"
                  />
                  <span>Uppercase</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-zinc-400">Padding:</span>
                  <input
                    type="range"
                    aria-label="Running text vertical padding"
                    min={8}
                    max={32}
                    value={config.paddingY}
                    onChange={(e) => updateConfig({ paddingY: Number(e.target.value) })}
                    className="w-24 accent-purple-500 cursor-pointer"
                  />
                  <span className="font-mono text-zinc-200 tabular-nums w-8">
                    {config.paddingY}px
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-zinc-400 font-mono text-[11px] uppercase">
                  {pinnedScene ? "Snap Y:" : "OBS Dock:"}
                </span>
                {(["top", "center", "bottom"] as RunningTextDockPosition[]).map((dock) => {
                  const isSel = config.dockPosition === dock;
                  return (
                    <button
                      key={dock}
                      type="button"
                      aria-pressed={isSel}
                      onClick={() =>
                        updateConfig({
                          dockPosition: dock,
                          pinnedY: getPinnedDockPresetY(dock),
                        })
                      }
                      className={`px-2.5 py-1 rounded-[6px] font-mono text-[11px] uppercase border cursor-pointer transition-colors ${
                        isSel
                          ? "bg-purple-500/20 border-purple-400/60 text-white"
                          : "bg-[#242428] border-white/10 text-zinc-400 hover:text-white"
                      } ${FOCUS_RING}`}
                    >
                      {dock}
                    </button>
                  );
                })}
              </div>
            </div>

            {pinnedScene ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-white/10">
                <span className="text-[11px] text-amber-300 font-mono">
                  Pinned on {getSceneShortCode(pinnedScene.id)} (1920x1080): drag or resize directly on Preview canvas
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                    <span>X</span>
                    <input
                      type="number"
                      aria-label="Pinned running text X position"
                      min={0}
                      max={1800}
                      value={Math.round(config.pinnedX)}
                      onChange={(e) => updateConfig({ pinnedX: Number(e.target.value) || 0 })}
                      className="w-12 bg-transparent text-white text-right focus:outline-none tabular-nums"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                    <span>Y</span>
                    <input
                      type="number"
                      aria-label="Pinned running text Y position"
                      min={0}
                      max={1040}
                      value={Math.round(config.pinnedY)}
                      onChange={(e) => updateConfig({ pinnedY: Number(e.target.value) || 0 })}
                      className="w-12 bg-transparent text-white text-right focus:outline-none tabular-nums"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                    <span>W</span>
                    <input
                      type="number"
                      aria-label="Pinned running text width"
                      min={260}
                      max={1920}
                      value={Math.round(config.pinnedWidth)}
                      onChange={(e) => updateConfig({ pinnedWidth: Number(e.target.value) || 260 })}
                      className="w-14 bg-transparent text-white text-right focus:outline-none tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => updateConfig({ pinnedX: 40, pinnedWidth: 1840 })}
                    className={`px-2.5 py-1 rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/15 font-mono text-[11px] text-zinc-200 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    Fit Full Width
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
