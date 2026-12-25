"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import {
  Plus,
  Clock,
  Monitor,
  Sparkles,
  ChevronDown,
  Play,
  Pause,
  Eye,
  EyeOff,
  Square,
  Zap,
  Trash2,
  RotateCcw,
  ChevronsUpDown,
} from "lucide-react";
import TimerSettingCard from "./TimerSettingCard";
import AnimationOptionsCard from "./AnimationOptionsCard";
import RunningTextStudioCard from "./RunningTextStudioCard";
import MomentBannerStudioCard from "./MomentBannerStudioCard";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { useTimerStore } from "@/store/useTimerStore";
import { DEFAULT_ANIMATION_CONFIG } from "@/lib/animationHelpers";
import { getSceneShortCode } from "@/lib/sceneHelpers";
import { formatTime } from "@/lib/scoreboardHelpers";

const TIMER_STORAGE_KEY = "velazta_showTimer";
const TIMER_EVENT = "velazta-show-timer-change";
const TICKER_STORAGE_KEY = "velazta_showRunningText";
const TICKER_EVENT = "velazta-show-ticker-change";
const MOMENT_STORAGE_KEY = "velazta_showMomentBanner";
const MOMENT_EVENT = "velazta-show-moment-change";
const OPEN_PANELS_STORAGE_KEY = "velazta_adv_open_panels_v1";
const OPEN_PANELS_EVENT = "velazta-adv-open-panels-change";

type ModuleKey = "animation" | "moment" | "ticker" | "timer";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

function subscribeShowTimer(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(TIMER_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(TIMER_EVENT, onStoreChange);
  };
}

function getShowTimerSnapshot(): boolean {
  return localStorage.getItem(TIMER_STORAGE_KEY) === "true";
}

function subscribeShowTicker(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(TICKER_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(TICKER_EVENT, onStoreChange);
  };
}

function getShowTickerSnapshot(): boolean {
  return localStorage.getItem(TICKER_STORAGE_KEY) === "true";
}

function subscribeShowMoment(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(MOMENT_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(MOMENT_EVENT, onStoreChange);
  };
}

function getShowMomentSnapshot(): boolean {
  return localStorage.getItem(MOMENT_STORAGE_KEY) === "true";
}

function subscribeOpenPanels(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(OPEN_PANELS_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(OPEN_PANELS_EVENT, onStoreChange);
  };
}

function getOpenPanelsRawSnapshot(): string {
  return localStorage.getItem(OPEN_PANELS_STORAGE_KEY) ?? "[]";
}

function getEmptyArrayJson(): string {
  return "[]";
}

function getFalseServerSnapshot(): boolean {
  return false;
}

function parseOpenPanels(raw: string): Set<ModuleKey> {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(
        parsed.filter(
          (k): k is ModuleKey =>
            k === "animation" || k === "moment" || k === "ticker" || k === "timer"
        )
      );
    }
  } catch {
    // Ignore malformed localStorage value
  }
  return new Set();
}

function writeOpenPanels(next: Set<ModuleKey>): void {
  localStorage.setItem(OPEN_PANELS_STORAGE_KEY, JSON.stringify(Array.from(next)));
  window.dispatchEvent(new Event(OPEN_PANELS_EVENT));
}

interface CollapsibleModuleProps {
  title: string;
  icon: React.ReactNode;
  statusBadge?: React.ReactNode;
  actions?: React.ReactNode;
  isOpen: boolean;
  canExpand: boolean;
  onToggle: () => void;
  zIndexClass?: string;
  children?: React.ReactNode;
}

function CollapsibleModule({
  title,
  icon,
  statusBadge,
  actions,
  isOpen,
  canExpand,
  onToggle,
  zIndexClass = "z-10",
  children,
}: CollapsibleModuleProps) {
  return (
    <section
      aria-label={title}
      className={`relative ${zIndexClass} flex flex-col w-full rounded-[14px] border border-white/10 bg-[#161618]`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 bg-[#1C1C20] ${
          isOpen && canExpand ? "rounded-t-[13px] border-b border-white/10" : "rounded-[13px]"
        }`}
      >
        <button
          type="button"
          onClick={canExpand ? onToggle : undefined}
          aria-expanded={canExpand ? isOpen : undefined}
          disabled={!canExpand}
          className={`flex items-center gap-2.5 min-w-0 flex-1 text-left ${
            canExpand ? "cursor-pointer group" : "cursor-default"
          } ${FOCUS_RING} rounded-[6px]`}
        >
          {canExpand ? (
            <ChevronDown
              className={`w-4 h-4 text-zinc-400 group-hover:text-white shrink-0 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-white" : ""
              }`}
              aria-hidden="true"
            />
          ) : (
            <span className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span className="shrink-0">{icon}</span>
          <h3 className="font-montserrat font-semibold text-xs sm:text-sm text-white uppercase tracking-wider truncate">
            {title}
          </h3>
          {statusBadge ? <span className="shrink-0">{statusBadge}</span> : null}
        </button>

        {actions ? (
          <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>
        ) : null}
      </div>

      {isOpen && canExpand ? children : null}
    </section>
  );
}

export default function AdvancedFeaturePanel() {
  const showTimer = useSyncExternalStore(
    subscribeShowTimer,
    getShowTimerSnapshot,
    getFalseServerSnapshot
  );

  const showRunningText = useSyncExternalStore(
    subscribeShowTicker,
    getShowTickerSnapshot,
    getFalseServerSnapshot
  );

  const showMomentBanner = useSyncExternalStore(
    subscribeShowMoment,
    getShowMomentSnapshot,
    getFalseServerSnapshot
  );

  const openPanelsRaw = useSyncExternalStore(
    subscribeOpenPanels,
    getOpenPanelsRawSnapshot,
    getEmptyArrayJson
  );
  const openPanels = useMemo(() => parseOpenPanels(openPanelsRaw), [openPanelsRaw]);

  const setAnimationConfig = useScoreboardStore((s) => s.setAnimationConfig);
  const runningTextConfig = useRunningTextStore((s) => s.config);
  const updateRunningTextConfig = useRunningTextStore((s) => s.updateConfig);
  const momentConfig = useMomentBannerStore((s) => s.config);
  const activeMomentTrigger = useMomentBannerStore((s) => s.activeTrigger);
  const momentQueueCount = useMomentBannerStore((s) => s.triggerQueue.length);
  const triggerMoment = useMomentBannerStore((s) => s.triggerMoment);
  const stopMoment = useMomentBannerStore((s) => s.stopMoment);
  const timer = useTimerStore((s) => s.timer);
  const updateTimer = useTimerStore((s) => s.updateTimer);

  const togglePanel = (key: ModuleKey) => {
    const next = new Set(openPanels);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    writeOpenPanels(next);
  };

  const setPanelOpen = (key: ModuleKey, open: boolean) => {
    const next = new Set(openPanels);
    if (open) {
      next.add(key);
    } else {
      next.delete(key);
    }
    writeOpenPanels(next);
  };

  const handleCollapseAll = () => {
    writeOpenPanels(new Set());
  };

  const handleAddTimer = () => {
    localStorage.setItem(TIMER_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(TIMER_EVENT));
    setPanelOpen("timer", true);
  };

  const handleRemoveTimer = () => {
    localStorage.removeItem(TIMER_STORAGE_KEY);
    window.dispatchEvent(new Event(TIMER_EVENT));
    updateTimer({ isRunning: false });
    setPanelOpen("timer", false);
  };

  const handleAddRunningText = () => {
    localStorage.setItem(TICKER_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(TICKER_EVENT));
    useRunningTextStore.getState().updateConfig({ enabled: true, isVisible: true });
    setPanelOpen("ticker", true);
  };

  const handleRemoveRunningText = () => {
    localStorage.removeItem(TICKER_STORAGE_KEY);
    window.dispatchEvent(new Event(TICKER_EVENT));
    useRunningTextStore.getState().disableModule();
    setPanelOpen("ticker", false);
  };

  const handleAddMomentBanner = () => {
    localStorage.setItem(MOMENT_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(MOMENT_EVENT));
    useMomentBannerStore.getState().updateConfig({ enabled: true });
    setPanelOpen("moment", true);
  };

  const handleRemoveMomentBanner = () => {
    localStorage.removeItem(MOMENT_STORAGE_KEY);
    window.dispatchEvent(new Event(MOMENT_EVENT));
    useMomentBannerStore.getState().disableModule();
    setPanelOpen("moment", false);
  };

  const openCount =
    (openPanels.has("animation") ? 1 : 0) +
    (showMomentBanner && openPanels.has("moment") ? 1 : 0) +
    (showRunningText && openPanels.has("ticker") ? 1 : 0) +
    (showTimer && openPanels.has("timer") ? 1 : 0);

  return (
    <div className="flex flex-col w-full space-y-3">
      {/* Compact Header Strip with Quick Collapse All */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="font-poppins text-xs text-zinc-400">
          Klik header modul untuk buka atau tutup panel editor.
        </span>
        {openCount > 0 ? (
          <button
            type="button"
            onClick={handleCollapseAll}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#202024] hover:bg-white/10 border border-white/10 font-mono text-[11px] text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <ChevronsUpDown className="w-3 h-3" aria-hidden="true" />
            <span>Collapse All</span>
          </button>
        ) : null}
      </div>

      {/* 1. TEXT & SCORE ANIMATION ENGINE */}
      <CollapsibleModule
        title="Text & Score Animation Engine"
        icon={<Sparkles className="w-4 h-4 text-purple-400" aria-hidden="true" />}
        isOpen={openPanels.has("animation")}
        canExpand={true}
        onToggle={() => togglePanel("animation")}
        zIndexClass="z-10"
        actions={
          openPanels.has("animation") ? (
            <button
              type="button"
              onClick={() => setAnimationConfig(DEFAULT_ANIMATION_CONFIG)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-[#242428] hover:bg-white/10 border border-white/10 text-xs font-poppins font-medium text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          ) : null
        }
      >
        <AnimationOptionsCard embedded />
      </CollapsibleModule>

      {/* 2. PLAYER MOMENT BANNER */}
      <CollapsibleModule
        title="Player Moment Banner"
        icon={<Sparkles className="w-4 h-4 text-rose-400" aria-hidden="true" />}
        isOpen={openPanels.has("moment")}
        canExpand={showMomentBanner}
        onToggle={() => togglePanel("moment")}
        zIndexClass="z-20"
        statusBadge={
          showMomentBanner ? (
            activeMomentTrigger ? (
              <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/45 font-mono text-[10px] uppercase text-rose-200">
                Live{momentQueueCount > 0 ? ` +${momentQueueCount}` : ""}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] uppercase text-zinc-400">
                {momentConfig.pinnedSceneId
                  ? `Pin ${getSceneShortCode(momentConfig.pinnedSceneId)}`
                  : "Standalone"}
              </span>
            )
          ) : (
            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] uppercase text-zinc-500">
              Off
            </span>
          )
        }
        actions={
          showMomentBanner ? (
            <>
              <button
                type="button"
                onClick={stopMoment}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-xs font-poppins font-medium text-zinc-200 hover:text-red-200 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                <span>Stop</span>
              </button>
              <button
                type="button"
                onClick={() => triggerMoment(momentConfig.activeTemplateId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-montserrat font-bold text-[11px] uppercase tracking-wider cursor-pointer transition-[background-color,transform] duration-150 ${FOCUS_RING}`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Trigger Live</span>
              </button>
              <button
                type="button"
                onClick={handleRemoveMomentBanner}
                aria-label="Disable Player Moment Banner module"
                title="Disable Moment Banner"
                className={`p-1.5 rounded-[7px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAddMomentBanner}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] bg-[#242428] hover:bg-[#2c2c32] border border-rose-500/35 hover:border-rose-400/65 text-white font-poppins text-xs font-medium cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span>Enable</span>
              <Plus className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
            </button>
          )
        }
      >
        <MomentBannerStudioCard embedded onRemove={handleRemoveMomentBanner} />
      </CollapsibleModule>

      {/* 3. RUNNING TEXT STUDIO */}
      <CollapsibleModule
        title="Running Text Studio"
        icon={<Monitor className="w-4 h-4 text-amber-400" aria-hidden="true" />}
        isOpen={openPanels.has("ticker")}
        canExpand={showRunningText}
        onToggle={() => togglePanel("ticker")}
        zIndexClass="z-30"
        statusBadge={
          showRunningText ? (
            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] uppercase text-zinc-400">
              {runningTextConfig.pinnedSceneId
                ? `Pin ${getSceneShortCode(runningTextConfig.pinnedSceneId)}`
                : "Standalone"}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] uppercase text-zinc-500">
              Off
            </span>
          )
        }
        actions={
          showRunningText ? (
            <>
              <button
                type="button"
                onClick={() =>
                  updateRunningTextConfig({ isPlaying: !runningTextConfig.isPlaying })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] bg-[#242428] hover:bg-white/10 border border-white/10 text-xs font-poppins font-medium text-zinc-100 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {runningTextConfig.isPlaying ? (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  updateRunningTextConfig({ isVisible: !runningTextConfig.isVisible })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] border text-xs font-poppins font-medium cursor-pointer transition-colors ${
                  runningTextConfig.isVisible
                    ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/35 text-emerald-300"
                    : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-300"
                } ${FOCUS_RING}`}
              >
                {runningTextConfig.isVisible ? (
                  <>
                    <Eye className="w-3 h-3" aria-hidden="true" />
                    <span>Visible</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                    <span>Hidden</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRemoveRunningText}
                aria-label="Disable Running Text module"
                title="Disable Running Text"
                className={`p-1.5 rounded-[7px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAddRunningText}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] bg-[#242428] hover:bg-[#2c2c32] border border-amber-500/35 hover:border-amber-400/65 text-white font-poppins text-xs font-medium cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span>Enable</span>
              <Plus className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            </button>
          )
        }
      >
        <RunningTextStudioCard embedded onRemove={handleRemoveRunningText} />
      </CollapsibleModule>

      {/* 4. MATCH TIMER */}
      <CollapsibleModule
        title="Match Timer"
        icon={<Clock className="w-4 h-4 text-cyan-400" aria-hidden="true" />}
        isOpen={openPanels.has("timer")}
        canExpand={showTimer}
        onToggle={() => togglePanel("timer")}
        zIndexClass="z-10"
        statusBadge={
          showTimer ? (
            <span
              className={`px-2 py-0.5 rounded font-mono text-[11px] tabular-nums border ${
                timer.isRunning
                  ? "bg-cyan-500/15 border-cyan-400/45 text-cyan-300"
                  : "bg-white/5 border-white/10 text-zinc-300"
              }`}
            >
              {formatTime(timer.remainingSeconds)}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] uppercase text-zinc-500">
              Off
            </span>
          )
        }
        actions={
          showTimer ? (
            <>
              <button
                type="button"
                onClick={() => updateTimer({ isRunning: !timer.isRunning })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] border text-xs font-poppins font-medium cursor-pointer transition-colors ${
                  timer.isRunning
                    ? "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-300"
                    : "bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/40 text-cyan-300"
                } ${FOCUS_RING}`}
              >
                {timer.isRunning ? (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Start</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRemoveTimer}
                aria-label="Disable Match Timer module"
                title="Disable Match Timer"
                className={`p-1.5 rounded-[7px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAddTimer}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] bg-[#242428] hover:bg-[#2c2c32] border border-cyan-500/35 hover:border-cyan-400/65 text-white font-poppins text-xs font-medium cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span>Enable</span>
              <Plus className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
            </button>
          )
        }
      >
        <TimerSettingCard embedded onRemove={handleRemoveTimer} />
      </CollapsibleModule>
    </div>
  );
}
