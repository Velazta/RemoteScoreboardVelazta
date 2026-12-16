"use client";

import React, { useSyncExternalStore } from "react";
import { Plus, Clock, Users } from "lucide-react";
import TimerSettingCard from "./TimerSettingCard";
import AnimationOptionsCard from "./AnimationOptionsCard";

const TIMER_STORAGE_KEY = "velazta_showTimer";
const TIMER_EVENT = "velazta-show-timer-change";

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

function getShowTimerServerSnapshot(): boolean {
  return false;
}

export default function AdvancedFeaturePanel() {
  const showTimer = useSyncExternalStore(
    subscribeShowTimer,
    getShowTimerSnapshot,
    getShowTimerServerSnapshot
  );

  const handleAddTimer = () => {
    localStorage.setItem(TIMER_STORAGE_KEY, "true");
    window.dispatchEvent(new Event(TIMER_EVENT));
  };

  const handleRemoveTimer = () => {
    localStorage.removeItem(TIMER_STORAGE_KEY);
    window.dispatchEvent(new Event(TIMER_EVENT));
  };

  return (
    <div className="flex flex-col w-full space-y-6">
      {/* Live Text & Score Animation Studio */}
      <AnimationOptionsCard />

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

      {/* Remaining V2 Module Roadmap Indicator */}
      <div className="flex items-start gap-3 p-4 rounded-[12px] bg-[#141414]/60 border border-white/5 opacity-80">
        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
          <Users className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-montserrat text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Player Overlay Source
            </span>
            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/5 text-zinc-400">
              Coming Soon
            </span>
          </div>
          <p className="text-xs text-zinc-400 font-poppins mt-1">
            Separate OBS Browser Source for player names and hook counters.
          </p>
        </div>
      </div>
    </div>
  );
}
