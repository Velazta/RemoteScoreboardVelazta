"use client";

import React, { useState } from "react";
import { Play, RotateCcw, Sparkles, Type, Hash, MessageSquare } from "lucide-react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import AnimatedTeamName from "./AnimatedTeamName";
import AnimatedScore from "./AnimatedScore";
import {
  DEFAULT_ANIMATION_CONFIG,
  TEXT_ANIMATION_PRESETS,
  SCORE_ANIMATION_PRESETS,
} from "@/lib/animationHelpers";
import { getTextFillStyle, getDropShadowFilter } from "@/lib/textStyleHelper";
import type { AnimationSpeed } from "@/types/animation";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

const SAMPLE_TEAMS = ["VELLORA", "2GSWEET", "SADNESS", "ESPADA"];
const SAMPLE_CUSTOM_TEXTS = ["MATCH 2", "GRANDFINAL", "KILLER", "SURVIVOR"];

const TAG_STYLE: Record<string, string> = {
  Originkit: "bg-cyan-950/70 text-cyan-300 border-cyan-500/30",
  Classic: "bg-purple-950/70 text-purple-300 border-purple-500/30",
  Esports: "bg-amber-950/70 text-amber-300 border-amber-500/30",
  Clean: "bg-zinc-800 text-zinc-300 border-white/10",
};

const SPEED_OPTIONS: Array<{ id: AnimationSpeed; label: string; factor: string }> = [
  { id: "fast", label: "Fast", factor: "0.75x" },
  { id: "normal", label: "Normal", factor: "1.0x" },
  { id: "dramatic", label: "Dramatic", factor: "1.4x" },
];

type ChannelTab = "teamName" | "score" | "customText";

export default function AnimationOptionsCard() {
  const animationConfig = useScoreboardStore((s) => s.animationConfig);
  const setAnimationConfig = useScoreboardStore((s) => s.setAnimationConfig);
  const nameFont = useScoreboardStore((s) => s.layout.nameFontFamily);
  const scoreFont = useScoreboardStore((s) => s.layout.scoreFontFamily);
  const team1NameColor = useScoreboardStore((s) => s.team1.nameColor);
  const team1ScoreColor = useScoreboardStore((s) => s.team1.scoreColor);

  const [activeChannel, setActiveChannel] = useState<ChannelTab>("teamName");
  const [sampleTeamIdx, setSampleTeamIdx] = useState(0);
  const [sampleTextIdx, setSampleTextIdx] = useState(0);
  const [sampleScore, setSampleScore] = useState(14);
  const [replayKey, setReplayKey] = useState(0);

  const triggerPreview = (channel: ChannelTab = activeChannel) => {
    if (channel === "teamName") {
      setSampleTeamIdx((i) => (i + 1) % SAMPLE_TEAMS.length);
    } else if (channel === "customText") {
      setSampleTextIdx((i) => (i + 1) % SAMPLE_CUSTOM_TEXTS.length);
    } else {
      setSampleScore((n) => n + 1);
    }
    setReplayKey((k) => k + 1);
  };

  const handleSelectTextPreset = (
    channel: "teamName" | "customText",
    presetId: typeof animationConfig.teamName
  ) => {
    setAnimationConfig({ [channel]: presetId });
    triggerPreview(channel);
  };

  const handleSelectScorePreset = (presetId: typeof animationConfig.score) => {
    setAnimationConfig({ score: presetId });
    triggerPreview("score");
  };

  return (
    <section
      aria-label="Broadcast Animation Options"
      className="flex flex-col w-full bg-[#161618] border border-white/10 rounded-[12px] overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#1C1C20] border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <Sparkles className="w-5 h-5 text-purple-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-montserrat font-semibold text-base text-white uppercase tracking-wide">
              Text &amp; Score Animation Engine
            </h3>
            <p className="text-xs text-zinc-400 font-poppins">
              Gradient-safe broadcast presets (Originkit + Classic + Esports) synced live to OBS
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAnimationConfig(DEFAULT_ANIMATION_CONFIG)}
          className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/10 text-xs font-poppins font-medium text-zinc-300 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Presets</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-5 font-poppins">
        {/* Live Interactive Preview Stage */}
        <div className="flex flex-col items-center justify-center p-6 rounded-[10px] bg-[#0E0E10] border border-white/10 gap-4 min-h-[140px]">
          <div className="w-full flex items-center justify-center min-h-[60px] px-2">
            {activeChannel === "score" ? (
              <div
                className="text-5xl sm:text-6xl font-bold tracking-wider min-w-[140px] h-[64px]"
                style={{
                  fontFamily: scoreFont || "Bebas Neue",
                  filter: getDropShadowFilter(team1ScoreColor),
                }}
              >
                <AnimatedScore
                  value={sampleScore}
                  align="center"
                  preset={animationConfig.score}
                  speed={animationConfig.speed}
                  replayKey={replayKey}
                  style={getTextFillStyle(team1ScoreColor)}
                />
              </div>
            ) : (
              <div
                className="text-3xl sm:text-4xl font-bold tracking-widest w-full max-w-md h-[54px]"
                style={{
                  fontFamily: nameFont || "Montserrat",
                  filter: getDropShadowFilter(team1NameColor),
                }}
              >
                <AnimatedTeamName
                  value={
                    activeChannel === "teamName"
                      ? SAMPLE_TEAMS[sampleTeamIdx]
                      : SAMPLE_CUSTOM_TEXTS[sampleTextIdx]
                  }
                  align="center"
                  preset={
                    activeChannel === "teamName"
                      ? animationConfig.teamName
                      : animationConfig.customText
                  }
                  speed={animationConfig.speed}
                  replayKey={replayKey}
                  style={getTextFillStyle(team1NameColor)}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => triggerPreview(activeChannel)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-purple-600 hover:bg-purple-500 active:scale-[0.97] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer transition-[transform,background-color] duration-[140ms] ${FOCUS_RING}`}
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>
                {activeChannel === "score" ? "Test +1 Score" : "Test Live Transition"}
              </span>
            </button>

            <div className="inline-flex items-center bg-[#1C1C20] border border-white/10 rounded-[8px] p-1 gap-1">
              {SPEED_OPTIONS.map((opt) => {
                const isActive = animationConfig.speed === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setAnimationConfig({ speed: opt.id });
                      setReplayKey((k) => k + 1);
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-[6px] text-xs font-medium cursor-pointer transition-colors ${
                      isActive
                        ? "bg-white/15 text-white"
                        : "text-zinc-400 hover:text-white"
                    } ${FOCUS_RING}`}
                  >
                    {opt.label}{" "}
                    <span className="font-mono text-[10px] text-zinc-400">
                      {opt.factor}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Target Element Channel Selector */}
        <div
          role="tablist"
          aria-label="Animation target channels"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {(
            [
              {
                id: "teamName",
                label: "Team Names",
                current: animationConfig.teamName,
                Icon: Type,
              },
              {
                id: "score",
                label: "Score & Counters",
                current: animationConfig.score,
                Icon: Hash,
              },
              {
                id: "customText",
                label: "Custom Text",
                current: animationConfig.customText,
                Icon: MessageSquare,
              },
            ] as const
          ).map(({ id, label, current, Icon }) => {
            const isSelected = activeChannel === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveChannel(id)}
                className={`min-h-[48px] flex items-center justify-between gap-2 px-4 py-3 rounded-[10px] border text-left cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[#24242A] border-purple-400/70 text-white"
                    : "bg-[#1C1C20] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white"
                } ${FOCUS_RING}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? "text-purple-400" : "text-zinc-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-montserrat font-semibold uppercase tracking-wider truncate">
                    {label}
                  </span>
                </span>
                <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                  {current}
                </span>
              </button>
            );
          })}
        </div>

        {/* Preset Selection Grid */}
        {activeChannel === "score" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SCORE_ANIMATION_PRESETS.map((preset) => {
              const isSelected = animationConfig.score === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectScorePreset(preset.id)}
                  className={`flex flex-col items-start gap-2 p-4 rounded-[10px] border text-left cursor-pointer transition-[background-color,border-color,transform] duration-[140ms] active:scale-[0.98] ${
                    isSelected
                      ? "bg-purple-500/15 border-purple-400 text-white"
                      : "bg-[#1C1C20] border-white/10 text-zinc-200 hover:bg-[#232328] hover:border-white/25"
                  } ${FOCUS_RING}`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-montserrat font-semibold text-sm text-white">
                      {preset.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                        TAG_STYLE[preset.tag]
                      }`}
                    >
                      {preset.tag}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TEXT_ANIMATION_PRESETS.map((preset) => {
              const activePreset =
                activeChannel === "teamName"
                  ? animationConfig.teamName
                  : animationConfig.customText;
              const isSelected = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectTextPreset(activeChannel, preset.id)}
                  className={`flex flex-col items-start gap-2 p-4 rounded-[10px] border text-left cursor-pointer transition-[background-color,border-color,transform] duration-[140ms] active:scale-[0.98] ${
                    isSelected
                      ? "bg-purple-500/15 border-purple-400 text-white"
                      : "bg-[#1C1C20] border-white/10 text-zinc-200 hover:bg-[#232328] hover:border-white/25"
                  } ${FOCUS_RING}`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-montserrat font-semibold text-sm text-white">
                      {preset.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                        TAG_STYLE[preset.tag]
                      }`}
                    >
                      {preset.tag}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
