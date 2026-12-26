import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BLUE_BANNER_WIDTH,
  BLUE_NAMEPLATE_FONT,
  BLUE_STRIP_HEIGHT,
  BLUE_STRIP_TOP,
  BLUE_THEME_COLORS,
  BLUE_TIMING,
} from "./constants";

interface MinimalNameplateProps {
  playerName: string;
  accentPrimary: string;
  accentSecondary: string;
  accentViolet: string;
  exitProgress: number;
}

export const MinimalNameplate: React.FC<MinimalNameplateProps> = ({
  playerName,
  accentPrimary,
  accentSecondary,
  accentViolet,
  exitProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterP = interpolate(
    frame,
    [BLUE_TIMING.nameplateStart, BLUE_TIMING.nameplateEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );
  const popSpring = spring({
    frame: Math.max(0, frame - BLUE_TIMING.nameplateStart),
    fps,
    config: { damping: 20, stiffness: 180, mass: 0.85 },
  });

  const op =
    interpolate(enterP, [0, 0.22], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    }) *
    interpolate(exitProgress, [0, 0.48], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.quad),
    });

  if (op <= 0.005 || !playerName.trim()) {
    return null;
  }

  const clipInsetX = (1 - enterP) * 50;
  const riseY = interpolate(popSpring, [0, 1], [16, 0]) + exitProgress * 16;

  const sheenX = interpolate(frame, [220, 258], [-32, 132], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: BLUE_STRIP_TOP + BLUE_STRIP_HEIGHT - 46,
        width: BLUE_BANNER_WIDTH,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        opacity: op,
        transform: `translateY(${riseY}px)`,
        filter:
          "drop-shadow(0 14px 26px rgba(4, 10, 28, 0.85)) drop-shadow(0 0 18px rgba(56, 189, 248, 0.34))",
      }}
    >
      <div
        style={{
          position: "relative",
          minWidth: 376,
          height: 66,
          padding: "0 56px",
          transform: "skewX(-16deg)",
          clipPath: `inset(-4px ${clipInsetX}% -4px ${clipInsetX}%)`,
          background: `linear-gradient(135deg, ${BLUE_THEME_COLORS.navyGlassTop} 0%, ${BLUE_THEME_COLORS.navyGlassBot} 56%, #131B42 100%)`,
          borderTop: `1.5px solid ${BLUE_THEME_COLORS.cyanBorder}`,
          borderBottom: `1.5px solid ${accentPrimary}`,
          borderLeft: `6px solid ${accentSecondary}`,
          borderRight: `6px solid ${accentViolet}`,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(90deg, ${accentSecondary}24 0%, rgba(255,255,255,0.05) 50%, ${accentViolet}2A 100%)`,
            pointerEvents: "none",
          }}
        />

        {frame >= 220 && frame <= 258 ? (
          <div
            style={{
              position: "absolute",
              top: -8,
              bottom: -8,
              left: `${sheenX}%`,
              width: 96,
              background:
                "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0) 100%)",
              filter: "blur(3px)",
              pointerEvents: "none",
            }}
          />
        ) : null}

        <span
          style={{
            position: "relative",
            transform: "skewX(16deg)",
            fontFamily: BLUE_NAMEPLATE_FONT,
            fontWeight: 700,
            fontSize: 34,
            lineHeight: 1,
            letterSpacing: "0.2em",
            color: BLUE_THEME_COLORS.iceWhite,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            textShadow: "0 2px 12px rgba(56, 189, 248, 0.45)",
          }}
        >
          {playerName}
        </span>
      </div>
    </div>
  );
};
