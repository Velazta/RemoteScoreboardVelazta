import React from "react";
import { Easing, interpolate } from "remotion";
import { HUD_COLORS, HUD_FONT_FAMILY, STATE1_TIMING } from "./layout";

interface GlitchTextRevealProps {
  text: string;
  globalFrame: number;
  accentPrimary: string;
  fontSize?: number;
}

const GLITCH_BLOCK_INDICES = new Set([2, 4, 7, 8]);

export const GlitchTextReveal: React.FC<GlitchTextRevealProps> = ({
  text,
  globalFrame,
  accentPrimary,
  fontSize = 102,
}) => {
  const chars = text.split("");

  // Deterministic geometric glitch accents during reveal and brief hold kicks across the 1.2s hold.
  const showDecorBlocks =
    globalFrame >= STATE1_TIMING.textGlitchStart &&
    globalFrame <= STATE1_TIMING.textGlitchEnd - 3;
  const decorJitter = globalFrame % 2 === 0 ? 1 : -1;
  const isHoldKick =
    globalFrame === 82 || globalFrame === 106 || globalFrame === 126;

  return (
    <div
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        fontFamily: HUD_FONT_FAMILY,
        fontWeight: 700,
        fontStyle: "italic",
        fontSize,
        lineHeight: 0.92,
        letterSpacing: "0.025em",
        userSelect: "none",
      }}
    >
      {showDecorBlocks ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 112 + decorJitter * 10,
              top: -14,
              width: 38,
              height: 11,
              backgroundColor: HUD_COLORS.white,
              opacity:
                globalFrame < STATE1_TIMING.textGlitchStart + 8 ? 0.95 : 0.45,
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 36 - decorJitter * 12,
              bottom: -12,
              width: 48,
              height: 9,
              backgroundColor: accentPrimary,
              opacity: 0.92,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: -18,
              top: 24 + decorJitter * 6,
              width: 24,
              height: 4,
              backgroundColor: HUD_COLORS.orange,
              opacity: 0.85,
            }}
          />
        </>
      ) : null}

      {chars.map((char, index) => {
        if (char === " ") {
          return (
            <span
              key={`space-${index}`}
              style={{ display: "inline-block", width: 26 }}
            />
          );
        }

        const isPriorityGlitch = GLITCH_BLOCK_INDICES.has(index);
        const staggerOffset = (index % 5) * 2 + (isPriorityGlitch ? 1 : 0);
        const blockStart = STATE1_TIMING.textGlitchStart + staggerOffset;
        const blockDuration = isPriorityGlitch ? 4 : 2;
        const blockEnd = blockStart + blockDuration;
        const fillEnd = Math.min(blockEnd + 5, STATE1_TIMING.textGlitchEnd);

        const isVisible = globalFrame >= blockStart;
        const isBlockActive =
          globalFrame >= blockStart && globalFrame < blockEnd;
        const isRedBlock = (index + globalFrame) % 2 === 0;

        // Per-character kinetic slam on reveal (scale 1.28 -> 1.0, Y kick +14 -> 0).
        const slamProgress = interpolate(
          globalFrame,
          [blockEnd - 1, fillEnd],
          [0, 1],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          },
        );
        const charScale = interpolate(slamProgress, [0, 1], [1.26, 1]);
        const charOffsetY = interpolate(slamProgress, [0, 1], [12, 0]);
        const fillOpacity = interpolate(
          globalFrame,
          [blockEnd - 1, fillEnd],
          [0, 1],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          },
        );

        const showRgbFringe =
          (globalFrame >= blockEnd && globalFrame <= blockEnd + 2) ||
          isHoldKick;
        const charOffsetX = isBlockActive ? (index % 2 === 0 ? -3 : 3) : 0;

        return (
          <span
            key={`${char}-${index}`}
            style={{
              position: "relative",
              display: "inline-block",
              transformOrigin: "center center",
              transform: `translate(${charOffsetX}px, ${charOffsetY}px) scale(${charScale})`,
              opacity: isVisible ? 1 : 0,
            }}
          >
            {/* Brief horizontal RGB fringe echo as character locks in or during hold kicks */}
            {showRgbFringe ? (
              <>
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "inline-block",
                    color: accentPrimary,
                    transform: "translateX(-2.5px)",
                    opacity: 0.72,
                  }}
                >
                  {char}
                </span>
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "inline-block",
                    color: HUD_COLORS.cyanSplit,
                    transform: "translateX(2.5px)",
                    opacity: 0.55,
                  }}
                >
                  {char}
                </span>
              </>
            ) : null}

            {/* Outline stage before solid fill settles */}
            <span
              style={{
                display: "inline-block",
                color: "transparent",
                WebkitTextStroke: `2px ${accentPrimary}`,
                opacity: 1 - fillOpacity * 0.95,
              }}
            >
              {char}
            </span>

            {/* Solid pure white hero fill */}
            <span
              style={{
                position: "absolute",
                inset: 0,
                display: "inline-block",
                color: HUD_COLORS.white,
                opacity: fillOpacity,
                filter:
                  "drop-shadow(0 5px 12px rgba(0, 0, 0, 0.88)) drop-shadow(0 0 8px rgba(255, 255, 255, 0.16))",
              }}
            >
              {char}
            </span>

            {/* Solid glitch reveal shutter */}
            {isBlockActive ? (
              <span
                style={{
                  position: "absolute",
                  left: -3,
                  right: -3,
                  top: "4%",
                  bottom: "4%",
                  backgroundColor: isRedBlock
                    ? accentPrimary
                    : HUD_COLORS.white,
                  zIndex: 4,
                }}
              />
            ) : null}
          </span>
        );
      })}
    </div>
  );
};
