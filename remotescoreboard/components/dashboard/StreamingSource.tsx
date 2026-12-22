"use client";

import React, { useState, useSyncExternalStore } from "react";
import { Radio, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { DEFAULT_MAIN_SCENE, getObsSceneUrl, getSceneShortCode } from "@/lib/sceneHelpers";

const EMPTY_SUBSCRIBE = () => () => {};

export default function StreamingSource() {
  const obsToken = useScoreboardStore((state) => state.obsToken);
  const scenes = useScoreboardStore((state) => state.scenes);
  const activeSceneId = useScoreboardStore((state) => state.activeSceneId);

  const origin = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => window.location.origin,
    () => ""
  );

  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? DEFAULT_MAIN_SCENE;
  const activeShort = getSceneShortCode(activeScene.id);
  const obsUrl =
    origin && obsToken
      ? getObsSceneUrl(origin, obsToken, activeScene.id)
      : "https://velazta.live/obs/...";

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAllSources, setShowAllSources] = useState(false);

  const handleCopy = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      console.error("Gagal menyalin link");
    }
  };

  return (
    <div className="flex flex-col w-full rounded-xl border border-white/10 bg-[#1A1A1A]/80 backdrop-blur-xl p-6 gap-3 shadow-lg">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-white flex-wrap">
          <Radio className="w-6 h-6 shrink-0 drop-shadow-[0_0_8px_rgba(255,255,255,0.6)]" aria-hidden="true" />
          <h2 className="font-montserrat font-medium text-lg tracking-widest uppercase">
            Streaming Browser Source
          </h2>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] font-mono text-xs font-semibold border"
            style={{
              borderColor: `${activeScene.accentColor}66`,
              backgroundColor: `${activeScene.accentColor}1a`,
              color: activeScene.accentColor,
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: activeScene.accentColor }}
              aria-hidden="true"
            />
            {activeShort} · {activeScene.name}
          </span>
        </div>

        {scenes.length > 1 ? (
          <button
            type="button"
            onClick={() => setShowAllSources((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#242424] hover:bg-[#2c2c2c] border border-white/10 text-xs font-poppins text-zinc-300 cursor-pointer transition-colors"
          >
            <span>All Sources ({scenes.length})</span>
            {showAllSources ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {/* Subtitle */}
      <p className="font-poppins text-[13px] text-zinc-400">
        Add this link as a Browser Source in OBS (1920 × 1080). Switching preview scenes above automatically switches to that scene&apos;s dedicated OBS URL.
      </p>

      {/* Active Scene Input & Copy Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full mt-1">
        <div className="flex-1 px-4 py-3.5 rounded-[8px] bg-[#242424] border border-white/10 flex items-center justify-between gap-2 min-w-0">
          <span className="font-mono text-xs text-zinc-200 w-full select-all truncate overflow-hidden">
            {obsUrl}
          </span>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(obsUrl, "active")}
          className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] active:scale-95 transition-[color,background-color,border-color,transform] duration-150 text-white font-montserrat font-bold text-sm shadow-[0_0_15px_rgba(168,85,247,0.4)] cursor-pointer whitespace-nowrap shrink-0"
        >
          {copiedId === "active" ? (
            <Check key="check" className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
          ) : (
            <Copy key="copy" className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
          )}
          {copiedId === "active" ? "Copied!" : "Copy Link"}
        </button>
      </div>

      {/* Collapsible All Sources Quick List */}
      {showAllSources && scenes.length > 1 ? (
        <div className="pt-3 mt-1 border-t border-white/10 space-y-2">
          {scenes.map((scene) => {
            const short = getSceneShortCode(scene.id);
            const url =
              origin && obsToken
                ? getObsSceneUrl(origin, obsToken, scene.id)
                : "https://velazta.live/obs/...";
            const isCopied = copiedId === scene.id;
            return (
              <div
                key={scene.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] bg-[#141416] border border-white/10"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0"
                    style={{
                      backgroundColor: `${scene.accentColor}20`,
                      color: scene.accentColor,
                    }}
                  >
                    {short}
                  </span>
                  <span className="font-mono text-xs text-zinc-300 truncate">{url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(url, scene.id)}
                  className="shrink-0 px-2.5 py-1 rounded-[6px] bg-[#242424] hover:bg-[#2f2f2f] border border-white/10 text-xs font-poppins text-zinc-200 cursor-pointer transition-colors"
                >
                  {isCopied ? "Copied!" : "Copy"}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
