"use client";

import React, { use, useEffect } from "react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useScoreboardRealtime } from "@/hooks/useScoreboardRealtime";
import { injectFontFace } from "@/lib/supabase/storage";
import { getTextFillStyle, getDropShadowFilter } from "@/lib/textStyleHelper";
import AnimatedScore from "@/components/dashboard/AnimatedScore";
import AnimatedTeamName from "@/components/dashboard/AnimatedTeamName";

// ---------------------------------------------------------------------------
// OBS Overlay Page — /obs/[token]
//
// Coordinate system: same as the 1920×1080 scoreboard canvas.
// X/Y stored in db are top-left anchors in the 1920×1080 space.
// We convert to %-of-viewport so OBS sees pixel-accurate positions at
// any resolution while keeping 1920×1080 as the design baseline.
// ---------------------------------------------------------------------------

const CANVAS_W = 1920;
const CANVAS_H = 1080;

interface ObsOverlayPageProps {
  params: Promise<{ token: string }>;
}

export default function ObsOverlayPage({ params }: ObsOverlayPageProps) {
  const resolvedParams = use(params);
  const obsToken = resolvedParams.token;

  useScoreboardRealtime(obsToken);

  const { layout, team1, team2, elements, customElements, isElementsVisible } = useScoreboardStore();

  // Convert absolute 1920×1080 coordinates to viewport-percentage.
  // NO vertical centering transform — anchor is the TOP-LEFT of the text box,
  // matching the behaviour in ScoreboardPreview.tsx.
  const getStyle = (key: keyof typeof elements): React.CSSProperties => {
    const el = elements[key];
    return {
      position: "absolute",
      left:      `${(el.x     / CANVAS_W) * 100}%`,
      top:       `${(el.y     / CANVAS_H) * 100}%`,
      width:     `${(el.width / CANVAS_W) * 100}%`,
      textAlign: el.align as React.CSSProperties["textAlign"],
      whiteSpace: "nowrap",
    };
  };

  // Font size: stored value is in the 1920×1080 coordinate space.
  // Converting to vh keeps the same visual proportion in OBS
  // (OBS browser source = 1920×1080 → 1 vh = 10.8 px → 90px = 8.333vh).
  const nameFontSize  = `${(layout.teamNameSize / CANVAS_H) * 100}vh`;
  const scoreFontSize = `${(layout.scoreSize    / CANVAS_H) * 100}vh`;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        html, body {
          background-color: transparent !important;
          background: transparent !important;
          overflow: hidden !important;
        }
      `}} />
      <main
        className="w-screen h-screen overflow-hidden relative"
        style={{
          backgroundColor: "transparent",
        }}
      >
      {layout.backgroundImageUrl && (
        <img
          src={layout.backgroundImageUrl}
          alt="Overlay Background"
          className="absolute inset-0 w-full h-full object-cover z-0"
          draggable={false}
        />
      )}

      <div
        className="absolute inset-0 w-full h-full z-10 transition-opacity duration-300"
        style={{
          opacity: isElementsVisible ? 1 : 0,
          pointerEvents: "none",
        }}
      >
        {/* Team 1 Name */}
        <div
          style={{
            ...getStyle("team1_name"),
            fontFamily: layout.nameFontFamily || "Montserrat",
            fontSize:   nameFontSize,
            fontWeight: 700,
            filter:     getDropShadowFilter(team1.nameColor),
          }}
        >
          <AnimatedTeamName
            value={team1.name}
            align={elements.team1_name.align as "left" | "center" | "right"}
            style={getTextFillStyle(team1.nameColor)}
          />
        </div>

        {/* Team 1 Score */}
        <div
          style={{
            ...getStyle("team1_score"),
            fontFamily: layout.scoreFontFamily || "Montserrat",
            fontSize:   scoreFontSize,
            fontWeight: 700,
            filter:     getDropShadowFilter(team1.scoreColor),
          }}
        >
          <AnimatedScore
            value={team1.score}
            align={elements.team1_score.align as "left" | "center" | "right"}
            style={getTextFillStyle(team1.scoreColor)}
          />
        </div>

        {/* Team 2 Name */}
        <div
          style={{
            ...getStyle("team2_name"),
            fontFamily: layout.nameFontFamily || "Montserrat",
            fontSize:   nameFontSize,
            fontWeight: 700,
            filter:     getDropShadowFilter(team2.nameColor),
          }}
        >
          <AnimatedTeamName
            value={team2.name}
            align={elements.team2_name.align as "left" | "center" | "right"}
            style={getTextFillStyle(team2.nameColor)}
          />
        </div>

        {/* Team 2 Score */}
        <div
          style={{
            ...getStyle("team2_score"),
            fontFamily: layout.scoreFontFamily || "Montserrat",
            fontSize:   scoreFontSize,
            fontWeight: 700,
            filter:     getDropShadowFilter(team2.scoreColor),
          }}
        >
          <AnimatedScore
            value={team2.score}
            align={elements.team2_score.align as "left" | "center" | "right"}
            style={getTextFillStyle(team2.scoreColor)}
          />
        </div>

        {/* Custom Elements (Text+ & Image) */}
        {customElements.map((el) => {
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
                <span
                  className="w-full inline-block"
                  style={{
                    textAlign: el.align as React.CSSProperties["textAlign"],
                    ...getTextFillStyle(el.color),
                  }}
                >
                  {el.content || "TEXT DEFAULT"}
                </span>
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
    </main>
    </>
  );
}
