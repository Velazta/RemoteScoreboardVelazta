"use client";

import React, { useSyncExternalStore } from "react";
import { Plus, Clock, Monitor } from "lucide-react";
import TimerSettingCard from "./TimerSettingCard";
import AnimationOptionsCard from "./AnimationOptionsCard";
import RunningTextStudioCard from "./RunningTextStudioCard";
import { useRunningTextStore } from "@/store/useRunningTextStore";

const TIMER_STORAGE_KEY = "velazta_showTimer";
const TIMER_EVENT = "velazta-show-timer-change";
const TICKER_STORAGE_KEY = "velazta_showRunningText";
const TICKER_EVENT = "velazta-show-ticker-change";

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

function getFalseServerSnapshot(): boolean {
  return false;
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

  const handleAddTimer = () => {
    localStorage.setItem(TIMER_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(TIMER_EVENT));
  };

  const handleRemoveTimer = () => {
    localStorage.removeItem(TIMER_STORAGE_KEY);
    window.dispatchEvent(new Event(TIMER_EVENT));
  };

  const handleAddRunningText = () => {
    localStorage.setItem(TICKER_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(TICKER_EVENT));
    useRunningTextStore.getState().updateConfig({ enabled: true, isVisible: true });
  };

  const handleRemoveRunningText = () => {
    localStorage.removeItem(TICKER_STORAGE_KEY);
    window.dispatchEvent(new Event(TICKER_EVENT));
    useRunningTextStore.getState().disableModule();
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Live Text & Score Animation Studio */}
      <AnimationOptionsCard />

      {/* Running Text Studio Module (Saweria x Work Louder) */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="flex flex-col">
          <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
            Running Text Module
          </span>
          <span className="font-poppins text-xs text-zinc-400">
            Broadcast marquee ticker with standalone OBS source or scene pin
          </span>
        </div>

        {!showRunningText && (
          <button
            type="button"
            onClick={handleAddRunningText}
            className="flex items-center gap-2 px-5 py-3 rounded-[10px] bg-[#242424] hover:bg-[#2c2c2c] border border-amber-500/35 hover:border-amber-400/65 text-white font-poppins text-sm font-medium tracking-wide transition-[color,background-color,border-color,transform] duration-[140ms] cursor-pointer active:scale-[0.97] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Monitor className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <span>Enable Running Text</span>
            <Plus className="w-4 h-4 text-amber-400" aria-hidden="true" />
          </button>
        )}
      </div>

      {showRunningText ? (
        <RunningTextStudioCard onRemove={handleRemoveRunningText} />
      ) : (
        <div className="flex flex-col items-center justify-center p-8 border border-dashed border-white/10 rounded-xl bg-[#141414]/50 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Monitor className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-zinc-300 font-poppins">
            Running Text belum diaktifkan. Klik{" "}
            <span className="text-amber-300 font-semibold">&quot;Enable Running Text&quot;</span>{" "}
            untuk membuka studio marquee, preset display mode, dan link OBS Browser Source.
          </p>
        </div>
      )}

      {/* Match Timer Module */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <div className="flex flex-col">
          <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
            Match Timer Module
          </span>
          <span className="font-poppins text-xs text-zinc-400">
            Dedicated OBS Browser Source countdown timer
          </span>
        </div>

        {!showTimer && (
          <button
            type="button"
            onClick={handleAddTimer}
            className="flex items-center gap-2 px-5 py-3 rounded-[10px] bg-[#242424] hover:bg-[#2c2c2c] border border-cyan-500/30 hover:border-cyan-400/60 text-white font-poppins text-sm font-medium tracking-wide transition-[color,background-color,border-color,transform] duration-[140ms] cursor-pointer active:scale-[0.97] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Clock className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <span>Enable Timer</span>
            <Plus className="w-4 h-4 text-cyan-400" aria-hidden="true" />
          </button>
        )}
      </div>

      {showTimer ? (
        <TimerSettingCard onRemove={handleRemoveTimer} />
      ) : (
        <div className="flex flex-col items-center justify-center p-8 border border-dashed border-white/10 rounded-xl bg-[#141414]/50 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-zinc-300 font-poppins">
            Match Timer belum diaktifkan. Klik{" "}
            <span className="text-cyan-400 font-semibold">&quot;Enable Timer&quot;</span> untuk
            membuka kontrol dan link OBS Browser Source Timer.
          </p>
        </div>
      )}
    </div>
  );
}
