"use client";

import React, { useMemo } from "react";
import {
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Lock,
  Unlock,
  Image as ImageIcon,
} from "lucide-react";
import { FontPicker } from "./FontPicker";
import { TextStyleButton } from "./TextStyleButton";
import StyleGroupBoard from "./StyleGroupBoard";
import CustomImageSettingCard from "./CustomImageSettingCard";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { DEFAULT_MAIN_SCENE, getElementSceneId, getSceneShortCode } from "@/lib/sceneHelpers";
import type { ElementKey, TextAlignment } from "@/types/database";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

export default function LayoutCustomization() {
  const layout = useScoreboardStore((s) => s.layout);
  const team1NameColor = useScoreboardStore((s) => s.team1.nameColor);
  const team1ScoreColor = useScoreboardStore((s) => s.team1.scoreColor);
  const elements = useScoreboardStore((s) => s.elements);
  const customElements = useScoreboardStore((s) => s.customElements);
  const scenes = useScoreboardStore((s) => s.scenes);
  const activeSceneId = useScoreboardStore((s) => s.activeSceneId);
  const setActiveSceneId = useScoreboardStore((s) => s.setActiveSceneId);
  const setTeamNameSize = useScoreboardStore((s) => s.setTeamNameSize);
  const setScoreSize = useScoreboardStore((s) => s.setScoreSize);
  const setTeamColor = useScoreboardStore((s) => s.setTeamColor);
  const setNameFont = useScoreboardStore((s) => s.setNameFont);
  const setScoreFont = useScoreboardStore((s) => s.setScoreFont);
  const setElementPosition = useScoreboardStore((s) => s.setElementPosition);

  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? DEFAULT_MAIN_SCENE;
  const isMainScene = activeScene.id === "main";

  const sceneCustomElements = useMemo(
    () => customElements.filter((el) => getElementSceneId(el.metadata) === activeScene.id),
    [customElements, activeScene.id]
  );

  const imageOverlays = useMemo(
    () => sceneCustomElements.filter((el) => el.type === "image"),
    [sceneCustomElements]
  );

  const handleAlignChange = (key: ElementKey, align: TextAlignment) => {
    setElementPosition(key, { align });
  };

  const handlePosChange = (key: ElementKey, field: "x" | "y" | "width", val: string) => {
    const num = Number(val) || 0;
    setElementPosition(key, { [field]: num });
  };

  const handleToggleLock = (key: ElementKey) => {
    setElementPosition(key, { isLocked: !elements[key]?.isLocked });
  };

  return (
    <div className="flex flex-col w-full gap-6">
      {/* Multi-Scene Layout Context Header */}
      {scenes.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[12px] bg-[#161618] border border-white/10">
          <div className="flex items-center gap-2.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: activeScene.accentColor }}
              aria-hidden="true"
            />
            <span className="font-montserrat text-xs font-semibold uppercase tracking-wider text-white">
              Customizing {getSceneShortCode(activeScene.id)} · {activeScene.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {scenes.map((scene) => {
              const isSel = scene.id === activeScene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  aria-pressed={isSel}
                  onClick={() => setActiveSceneId(scene.id)}
                  className={`px-2.5 py-1 rounded-[7px] font-mono text-xs cursor-pointer transition-colors border ${
                    isSel
                      ? "bg-white/12 text-white border-white/25"
                      : "bg-transparent text-zinc-400 hover:text-white border-white/10"
                  } ${FOCUS_RING}`}
                >
                  {getSceneShortCode(scene.id)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Default Team 1 & Team 2 Shared Styling + Positioning (S1 Main only) */}
      {isMainScene ? (
        <section
          aria-label="Team 1 and Team 2 Font Settings"
          className="flex flex-col w-full bg-[#161618] border border-white/10 rounded-[12px] overflow-hidden"
        >
        <div className="flex items-center gap-3 px-5 py-4 bg-[#1C1C20] border-b border-white/10">
          <Type className="w-5 h-5 text-purple-400 shrink-0" aria-hidden="true" />
          <h3 className="font-montserrat font-semibold text-base text-white tracking-wide uppercase">
            Team 1 &amp; Team 2 Styling
          </h3>
        </div>

        <div className="p-5 sm:p-6 space-y-6 font-poppins">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FontPicker
              label="Team Name Font"
              valueFontFamily={layout.nameFontFamily}
              valueCustomUrl={layout.nameCustomFontUrl}
              onChange={setNameFont}
              layoutId={layout.id || ""}
            />
            <FontPicker
              label="Score Font"
              valueFontFamily={layout.scoreFontFamily}
              valueCustomUrl={layout.scoreCustomFontUrl}
              onChange={setScoreFont}
              layoutId={layout.id || ""}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <label
                  htmlFor="team-name-size-slider"
                  className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
                >
                  Team Name Size
                </label>
                <span className="text-xs font-mono tabular-nums text-purple-300 bg-purple-950/50 px-2 py-0.5 rounded border border-purple-500/30">
                  {layout.teamNameSize}px
                </span>
              </div>
              <input
                id="team-name-size-slider"
                type="range"
                min="10"
                max="200"
                value={layout.teamNameSize}
                onChange={(e) => setTeamNameSize(Number(e.target.value))}
                className="w-full h-2 bg-[#242428] rounded-lg appearance-none cursor-pointer accent-[#a855f7]"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label
                  htmlFor="score-size-slider"
                  className="text-xs font-semibold text-zinc-300 uppercase tracking-wider"
                >
                  Score Size
                </label>
                <span className="text-xs font-mono tabular-nums text-purple-300 bg-purple-950/50 px-2 py-0.5 rounded border border-purple-500/30">
                  {layout.scoreSize}px
                </span>
              </div>
              <input
                id="score-size-slider"
                type="range"
                min="10"
                max="200"
                value={layout.scoreSize}
                onChange={(e) => setScoreSize(Number(e.target.value))}
                className="w-full h-2 bg-[#242428] rounded-lg appearance-none cursor-pointer accent-[#a855f7]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 w-full">
            <TextStyleButton
              label="TEAM NAME COLOR & EFFECTS"
              value={team1NameColor || "#ffffff"}
              onChange={(newStyle) => {
                setTeamColor("team1", "name", newStyle);
                setTeamColor("team2", "name", newStyle);
              }}
              previewFontFamily={layout.nameFontFamily || "Montserrat"}
            />
            <TextStyleButton
              label="SCORE COLOR & EFFECTS"
              value={team1ScoreColor || "#ffffff"}
              onChange={(newStyle) => {
                setTeamColor("team1", "score", newStyle);
                setTeamColor("team2", "score", newStyle);
              }}
              previewFontFamily={layout.scoreFontFamily || "Montserrat"}
            />
          </div>

          {/* Core Element Positioning inside the same unified Team 1 & 2 card */}
          <div className="pt-4 border-t border-white/10">
            <div className="text-[11px] font-montserrat font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Core Element Positions
            </div>
            <div className="divide-y divide-white/10">
              {(["team1_name", "team1_score", "team2_name", "team2_score"] as ElementKey[]).map(
                (key) => {
                  const el = elements[key];
                  const isLocked = !!el.isLocked;
                  const isTeam1 = key.startsWith("team1");
                  const accentColor = isTeam1 ? "#a855f7" : "#eab308";
                  const labelText = key.replace("_", " ").toUpperCase();

                  return (
                    <div
                      key={key}
                      className="flex flex-col lg:flex-row lg:items-center justify-between w-full gap-3 py-3.5 first:pt-1 last:pb-0"
                    >
                      <div className="lg:w-44 flex items-center gap-2 shrink-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: accentColor }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-montserrat font-semibold text-zinc-200 uppercase tracking-wider">
                          {labelText}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
                          <label
                            htmlFor={`${key}-x`}
                            className="text-xs font-bold shrink-0"
                            style={{ color: accentColor }}
                          >
                            X
                          </label>
                          <input
                            id={`${key}-x`}
                            type="number"
                            inputMode="numeric"
                            value={el.x}
                            disabled={isLocked}
                            onChange={(e) => handlePosChange(key, "x", e.target.value)}
                            className={`w-full min-w-0 bg-transparent text-center text-sm text-white font-mono tabular-nums disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
                          />
                        </div>

                        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
                          <label
                            htmlFor={`${key}-y`}
                            className="text-xs font-bold shrink-0"
                            style={{ color: accentColor }}
                          >
                            Y
                          </label>
                          <input
                            id={`${key}-y`}
                            type="number"
                            inputMode="numeric"
                            value={el.y}
                            disabled={isLocked}
                            onChange={(e) => handlePosChange(key, "y", e.target.value)}
                            className={`w-full min-w-0 bg-transparent text-center text-sm text-white font-mono tabular-nums disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
                          />
                        </div>

                        <div className="flex items-center gap-1.5 bg-[#242428] border border-white/10 rounded-[8px] px-2.5 py-2 min-w-0">
                          <label
                            htmlFor={`${key}-w`}
                            className="text-xs font-bold shrink-0"
                            style={{ color: accentColor }}
                          >
                            W
                          </label>
                          <input
                            id={`${key}-w`}
                            type="number"
                            inputMode="numeric"
                            value={el.width}
                            disabled={isLocked}
                            onChange={(e) => handlePosChange(key, "width", e.target.value)}
                            className={`w-full min-w-0 bg-transparent text-center text-sm text-white font-mono tabular-nums disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS_RING}`}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
                        <div className="flex items-center rounded-[8px] bg-[#242428] border border-white/10 p-1 gap-0.5">
                          {(["left", "center", "right", "justify"] as TextAlignment[]).map(
                            (alignType) => {
                              const isActive = el.align === alignType;
                              const IconComp =
                                alignType === "left"
                                  ? AlignLeft
                                  : alignType === "center"
                                  ? AlignCenter
                                  : alignType === "right"
                                  ? AlignRight
                                  : AlignJustify;

                              return (
                                <button
                                  key={alignType}
                                  type="button"
                                  disabled={isLocked}
                                  aria-label={`Align ${alignType} for ${labelText}`}
                                  aria-pressed={isActive}
                                  onClick={() => handleAlignChange(key, alignType)}
                                  className={`min-h-[32px] min-w-[32px] flex items-center justify-center rounded-[5px] transition-colors cursor-pointer ${
                                    isLocked ? "opacity-40 cursor-not-allowed" : ""
                                  } ${
                                    isActive
                                      ? isTeam1
                                        ? "bg-[#a855f7] text-white"
                                        : "bg-[#eab308] text-[#141416]"
                                      : "text-zinc-400 hover:text-white"
                                  } ${FOCUS_RING}`}
                                >
                                  <IconComp className="w-4 h-4" aria-hidden="true" />
                                </button>
                              );
                            }
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleLock(key)}
                          aria-label={isLocked ? `Unlock ${labelText}` : `Lock ${labelText}`}
                          title={isLocked ? "Unlock position" : "Lock position"}
                          className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-[8px] border transition-colors cursor-pointer ${
                            isLocked
                              ? "bg-amber-500/15 text-amber-300 border-amber-400/50"
                              : "bg-[#242428] text-zinc-300 border-white/10 hover:text-white"
                          } ${FOCUS_RING}`}
                        >
                          {isLocked ? (
                            <Lock className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Unlock className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </section>
      ) : null}

      {/* Drag-to-Group Unified Style Board for Dynamic Counters, Custom Texts & Extra Teams */}
      <StyleGroupBoard key={activeScene.id} sceneId={activeScene.id} />

      {/* Empty state for extra scenes when no elements are assigned */}
      {!isMainScene && sceneCustomElements.length === 0 ? (
        <div className="p-8 rounded-[12px] border border-dashed border-white/10 bg-[#161618]/70 text-center font-poppins text-xs text-zinc-400">
          No elements assigned to {getSceneShortCode(activeScene.id)} ({activeScene.name}) yet. Switch to Live Match Control to add elements or move a card&apos;s badge to {getSceneShortCode(activeScene.id)}.
        </div>
      ) : null}

      {/* Custom Image Overlays (scoped to active scene) */}
      {imageOverlays.length > 0 ? (
        <div className="flex flex-col w-full space-y-4 pt-2">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h3 className="font-montserrat font-semibold text-sm uppercase tracking-wider text-zinc-200">
              Image Overlays ({imageOverlays.length})
            </h3>
          </div>
          {imageOverlays.map((el, index) => (
            <CustomImageSettingCard key={el.id} element={el} index={index} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
