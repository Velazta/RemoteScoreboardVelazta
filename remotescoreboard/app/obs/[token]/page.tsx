"use client";

import React, { Suspense, use, useEffect } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { useScoreboardRealtime } from "@/hooks/useScoreboardRealtime";
import { getTextFillStyle, getDropShadowFilter } from "@/lib/textStyleHelper";
import { parseCounterValue } from "@/lib/scoreboardHelpers";
import { getElementSceneId, isValidPreviewSceneId } from "@/lib/sceneHelpers";
import type { PreviewSceneId } from "@/types/scene";
import AnimatedScore from "@/components/dashboard/AnimatedScore";
import AnimatedTeamName from "@/components/dashboard/AnimatedTeamName";
import RunningTextBar from "@/components/dashboard/RunningTextBar";
import { prewarmMomentObsEngine } from "@/components/remotion/preloadMomentAssets";

const MomentPlayer = dynamic(() => import("@/components/remotion/MomentPlayer"), {
  ssr: false,
});

// ---------------------------------------------------------------------------
// OBS Overlay Page — /obs/[token]?scene=main|scene-2|scene-3
//
// Coordinate system: same as the 1920x1080 scoreboard canvas.
// X/Y stored in db are top-left anchors in the 1920x1080 space.
// ---------------------------------------------------------------------------

const CANVAS_W = 1920;
const CANVAS_H = 1080;

interface ObsOverlayPageProps {
  params: Promise<{ token: string }>;
}

function ObsOverlayCanvas({ obsToken }: { obsToken: string }) {
  useScoreboardRealtime(obsToken);

  const searchParams = useSearchParams();
  const rawScene = searchParams.get("scene");
  const sceneId: PreviewSceneId = isValidPreviewSceneId(rawScene) ? rawScene : "main";
  const isMainScene = sceneId === "main";

  const {
    layout,
    team1,
    team2,
    elements,
    customElements,
    animationConfig,
    scenes,
    isElementsVisible,
  } = useScoreboardStore();
  const runningTextConfig = useRunningTextStore((s) => s.config);
  const runningTextFlash = useRunningTextStore((s) => s.flashMessage);
  const momentConfig = useMomentBannerStore((s) => s.config);
  const activeMomentTrigger = useMomentBannerStore((s) => s.activeTrigger);
  const advanceMomentQueue = useMomentBannerStore((s) => s.advanceTriggerQueue);

  const targetScene = scenes.find((s) => s.id === sceneId);
  const isSceneVisible = targetScene
    ? targetScene.isVisible
    : isMainScene
    ? isElementsVisible
    : true;
  const sceneBgUrl = isMainScene
    ? layout.backgroundImageUrl ?? targetScene?.backgroundImageUrl ?? null
    : targetScene?.backgroundImageUrl ?? null;

  const sceneCustomElements = customElements.filter(
    (el) => getElementSceneId(el.metadata) === sceneId
  );

  const isTickerPinnedHere = runningTextConfig.pinnedSceneId === sceneId;
  const isPinnedTickerVisible = isTickerPinnedHere && (isSceneVisible || Boolean(runningTextFlash));
  const effectiveMomentScene =
    activeMomentTrigger?.pinnedSceneId !== undefined
      ? activeMomentTrigger.pinnedSceneId
      : momentConfig.pinnedSceneId;
  const isMomentPinnedHere = effectiveMomentScene === sceneId && activeMomentTrigger !== null;
  const momentPinnedX = activeMomentTrigger?.pinnedX ?? momentConfig.pinnedX;
  const momentPinnedY = activeMomentTrigger?.pinnedY ?? momentConfig.pinnedY;
  const momentPinnedWidth = activeMomentTrigger?.pinnedWidth ?? momentConfig.pinnedWidth;

  // Idle pre-warm Three.js + Remotion + 3D textures ONLY on the scene where Moment Banner is pinned
  useEffect(() => {
    if (momentConfig.pinnedSceneId === sceneId) {
      prewarmMomentObsEngine();
    }
  }, [momentConfig.pinnedSceneId, sceneId]);

  const getStyle = (key: keyof typeof elements): React.CSSProperties => {
    const el = elements[key];
    return {
      position: "absolute",
      left: `${(el.x / CANVAS_W) * 100}%`,
      top: `${(el.y / CANVAS_H) * 100}%`,
      width: `${(el.width / CANVAS_W) * 100}%`,
      textAlign: el.align as React.CSSProperties["textAlign"],
      whiteSpace: "nowrap",
    };
  };

  const nameFontSize = `${(layout.teamNameSize / CANVAS_H) * 100}vh`;
  const scoreFontSize = `${(layout.scoreSize / CANVAS_H) * 100}vh`;

  return (
    <main
      className="w-screen h-screen overflow-hidden relative"
      style={{
        backgroundColor: "transparent",
      }}
    >
      {/* Background: on S2/S3 fades out together with scene visibility; on S1 stays visible */}
      {sceneBgUrl && (
        <img
          src={sceneBgUrl}
          alt="Overlay Background"
          className="absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-[260ms]"
          style={{ opacity: !isMainScene && !isSceneVisible ? 0 : 1 }}
          draggable={false}
        />
      )}

      <div
        className="absolute inset-0 w-full h-full z-10 transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]"
        style={{
          opacity: isSceneVisible ? 1 : 0,
          transform: isSceneVisible ? "translateY(0)" : "translateY(-10px)",
          pointerEvents: "none",
        }}
      >
        {/* Default Team 1 & Team 2 (S1 Main Scoreboard only) */}
        {isMainScene ? (
          <>
            <div
              style={{
                ...getStyle("team1_name"),
                fontFamily: layout.nameFontFamily || "Montserrat",
                fontSize: nameFontSize,
                fontWeight: 700,
                filter: getDropShadowFilter(team1.nameColor),
              }}
            >
              <AnimatedTeamName
                value={team1.name}
                align={elements.team1_name.align}
                preset={animationConfig.teamName}
                speed={animationConfig.speed}
                style={getTextFillStyle(team1.nameColor)}
              />
            </div>

            <div
              style={{
                ...getStyle("team1_score"),
                fontFamily: layout.scoreFontFamily || "Montserrat",
                fontSize: scoreFontSize,
                fontWeight: 700,
                filter: getDropShadowFilter(team1.scoreColor),
              }}
            >
              <AnimatedScore
                value={team1.score}
                align={elements.team1_score.align}
                preset={animationConfig.score}
                speed={animationConfig.speed}
                style={getTextFillStyle(team1.scoreColor)}
              />
            </div>

            <div
              style={{
                ...getStyle("team2_name"),
                fontFamily: layout.nameFontFamily || "Montserrat",
                fontSize: nameFontSize,
                fontWeight: 700,
                filter: getDropShadowFilter(team2.nameColor),
              }}
            >
              <AnimatedTeamName
                value={team2.name}
                align={elements.team2_name.align}
                preset={animationConfig.teamName}
                speed={animationConfig.speed}
                style={getTextFillStyle(team2.nameColor)}
              />
            </div>

            <div
              style={{
                ...getStyle("team2_score"),
                fontFamily: layout.scoreFontFamily || "Montserrat",
                fontSize: scoreFontSize,
                fontWeight: 700,
                filter: getDropShadowFilter(team2.scoreColor),
              }}
            >
              <AnimatedScore
                value={team2.score}
                align={elements.team2_score.align}
                preset={animationConfig.score}
                speed={animationConfig.speed}
                style={getTextFillStyle(team2.scoreColor)}
              />
            </div>
          </>
        ) : null}

        {/* Custom Elements assigned to this scene */}
        {sceneCustomElements.map((el) => {
          const style: React.CSSProperties = {
            position: "absolute",
            left: `${(el.x / CANVAS_W) * 100}%`,
            top: `${(el.y / CANVAS_H) * 100}%`,
            width: `${(el.width / CANVAS_W) * 100}%`,
            textAlign: el.align as React.CSSProperties["textAlign"],
          };

          if (el.type === "text") {
            return (
              <div
                key={el.id}
                className="flex items-center"
                style={{
                  ...style,
                  fontFamily: el.fontFamily || "Montserrat",
                  fontSize: `${((el.fontSize || 40) / CANVAS_H) * 100}vh`,
                  fontWeight: 700,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  whiteSpace: "pre-wrap",
                  filter: getDropShadowFilter(el.color),
                }}
              >
                <AnimatedTeamName
                  value={el.content || "TEXT DEFAULT"}
                  align={el.align}
                  preset={animationConfig.customText}
                  speed={animationConfig.speed}
                  style={getTextFillStyle(el.color)}
                />
              </div>
            );
          }

          if (el.type === "extra_team_name") {
            return (
              <div
                key={el.id}
                className="flex items-center"
                style={{
                  ...style,
                  fontFamily: el.fontFamily || "Montserrat",
                  fontSize: `${((el.fontSize || 70) / CANVAS_H) * 100}vh`,
                  fontWeight: 700,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  whiteSpace: "nowrap",
                  filter: getDropShadowFilter(el.color),
                }}
              >
                <AnimatedTeamName
                  value={el.content || "TEAM"}
                  align={el.align}
                  preset={animationConfig.teamName}
                  speed={animationConfig.speed}
                  style={getTextFillStyle(el.color)}
                />
              </div>
            );
          }

          if (el.type === "counter" || el.type === "extra_team_score") {
            const textFill = getTextFillStyle(el.color);
            const numericVal = parseCounterValue(el.content, el.metadata?.min, el.metadata?.max);
            return (
              <div
                key={el.id}
                className="flex items-center"
                style={{
                  ...style,
                  fontFamily: el.fontFamily || "Bebas Neue",
                  fontSize: `${((el.fontSize || 70) / CANVAS_H) * 100}vh`,
                  fontWeight: 700,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  whiteSpace: "nowrap",
                  filter: getDropShadowFilter(el.color),
                }}
              >
                {el.type === "counter" && el.metadata?.showLabel ? (
                  <span
                    className="w-full inline-flex items-center gap-[0.3em]"
                    style={{
                      justifyContent:
                        el.align === "left"
                          ? "flex-start"
                          : el.align === "right"
                          ? "flex-end"
                          : "center",
                    }}
                  >
                    <span className="inline-block" style={textFill}>
                      {el.metadata?.label || "COUNTER"}
                    </span>
                    <span className="inline-block min-w-[1.2em]">
                      <AnimatedScore
                        value={numericVal}
                        align="center"
                        preset={animationConfig.score}
                        speed={animationConfig.speed}
                        style={textFill}
                      />
                    </span>
                  </span>
                ) : (
                  <AnimatedScore
                    value={numericVal}
                    align={el.align}
                    preset={animationConfig.score}
                    speed={animationConfig.speed}
                    style={textFill}
                  />
                )}
              </div>
            );
          }

          return (
            <div key={el.id} style={{ ...style, transform: `rotate(${el.rotation || 0}deg)` }}>
              {el.content && (
                <img src={el.content} alt="Custom Element" className="w-full object-contain" />
              )}
            </div>
          );
        })}
      </div>

      {/* Pinned Running Text Bar — exact 1920x1080 coordinates synced 1:1 with Preview; Flash interrupts even if scene is hidden */}
      {isTickerPinnedHere ? (
        <div
          className="absolute z-20 pointer-events-none transition-opacity duration-[260ms]"
          style={{
            left: `${(runningTextConfig.pinnedX / CANVAS_W) * 100}%`,
            top: `${(runningTextConfig.pinnedY / CANVAS_H) * 100}%`,
            width: `${(runningTextConfig.pinnedWidth / CANVAS_W) * 100}%`,
            opacity: isPinnedTickerVisible ? 1 : 0,
          }}
        >
          <RunningTextBar
            config={runningTextConfig}
            flashMessage={runningTextFlash}
            mode="obs-pinned"
          />
        </div>
      ) : null}

      {/* Pinned Player Moment Banner — exact 1920x1080 16:9 position & size synced 1:1 with Preview */}
      {isMomentPinnedHere && activeMomentTrigger ? (
        <div
          className="absolute z-30 pointer-events-none"
          style={{
            left: `${(momentPinnedX / CANVAS_W) * 100}%`,
            top: `${(momentPinnedY / CANVAS_H) * 100}%`,
            width: `${(momentPinnedWidth / CANVAS_W) * 100}%`,
            aspectRatio: "16 / 9",
          }}
        >
          <MomentPlayer
            key={activeMomentTrigger.triggerId}
            templateId={activeMomentTrigger.templateId}
            props={activeMomentTrigger.props}
            lightweightMode={activeMomentTrigger.lightweightMode}
            mode="obs"
            onEnded={() => advanceMomentQueue(activeMomentTrigger.triggerId)}
          />
        </div>
      ) : null}
    </main>
  );
}

export default function ObsOverlayPage({ params }: ObsOverlayPageProps) {
  const resolvedParams = use(params);
  const obsToken = resolvedParams.token;

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        html, body {
          background-color: transparent !important;
          background: transparent !important;
          overflow: hidden !important;
        }
      `,
        }}
      />
      <Suspense fallback={null}>
        <ObsOverlayCanvas obsToken={obsToken} />
      </Suspense>
    </>
  );
}
