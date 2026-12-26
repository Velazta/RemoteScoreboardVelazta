import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BLUE_BANNER_WIDTH,
  BLUE_DISPLAY_FONT,
  BLUE_STRIP_HEIGHT,
  BLUE_STRIP_TOP,
  BLUE_TIMING,
} from "./constants";

interface PerspectiveSplitTextProps {
  leftText: string;
  rightText: string;
  textPerspectiveDeg: number;
  accentPrimary: string;
  accentSecondary: string;
  exitProgress: number;
}

interface OpticalTextMetrics {
  fontSize: number;
  scaleX: number;
  letterSpacingEm: number;
}

const estimateCondensedUnits = (raw: string): number => {
  const s = raw.trim().toUpperCase();
  if (!s) return 1.5;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === " ") total += 0.24;
    else if (ch === "I" || ch === "1" || ch === "!") total += 0.27;
    else if (ch === "L" || ch === "J" || ch === "T" || ch === "F") total += 0.41;
    else if (ch === "M" || ch === "W") total += 0.65;
    else total += 0.49;
  }
  return Math.max(1.15, total);
};

const computeBalancedPairMetrics = (
  leftText: string,
  rightText: string,
): { left: OpticalTextMetrics; right: OpticalTextMetrics } => {
  const TARGET_SPAN_PX = 535;
  const computeOne = (text: string): OpticalTextMetrics => {
    const clean = text.trim();
    const charCount = Math.max(1, clean.length);
    const units = estimateCondensedUnits(clean);
    const rawSize = TARGET_SPAN_PX / units;
    const fontSize = Math.round(Math.max(132, Math.min(244, rawSize)));
    const naturalWidth = units * fontSize;
    const deficitRatio = TARGET_SPAN_PX / Math.max(1, naturalWidth);

    const letterSpacingEm =
      deficitRatio > 1.04 && charCount >= 2
        ? Math.min(0.085, (deficitRatio - 1) * 0.16)
        : 0.022;

    const widthWithTracking = naturalWidth + Math.max(0, charCount - 1) * letterSpacingEm * fontSize;
    const scaleX = Math.max(0.86, Math.min(1.24, TARGET_SPAN_PX / Math.max(1, widthWithTracking)));

    return { fontSize, scaleX, letterSpacingEm };
  };

  return {
    left: computeOne(leftText),
    right: computeOne(rightText),
  };
};

export const PerspectiveSplitText: React.FC<PerspectiveSplitTextProps> = ({
  leftText,
  rightText,
  textPerspectiveDeg,
  accentPrimary,
  accentSecondary,
  exitProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const { left: leftMetrics, right: rightMetrics } = computeBalancedPairMetrics(
    leftText,
    rightText,
  );

  const leftSpring = spring({
    frame: Math.max(0, frame - BLUE_TIMING.leftTextStart),
    fps,
    config: { damping: 18, stiffness: 165, mass: 0.92 },
  });
  const rightSpring = spring({
    frame: Math.max(0, frame - BLUE_TIMING.rightTextStart),
    fps,
    config: { damping: 18, stiffness: 165, mass: 0.92 },
  });

  const leftOp =
    interpolate(frame, [BLUE_TIMING.leftTextStart, BLUE_TIMING.leftTextStart + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    }) *
    interpolate(exitProgress, [0, 0.55], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.quad),
    });

  const rightOp =
    interpolate(frame, [BLUE_TIMING.rightTextStart, BLUE_TIMING.rightTextStart + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    }) *
    interpolate(exitProgress, [0, 0.55], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.quad),
    });

  const leftRotY = interpolate(leftSpring, [0, 1], [textPerspectiveDeg + 20, textPerspectiveDeg]);
  const rightRotY = interpolate(
    rightSpring,
    [0, 1],
    [-(textPerspectiveDeg + 20), -textPerspectiveDeg],
  );
  const leftTx = interpolate(leftSpring, [0, 1], [-175, 0]) - exitProgress * 145;
  const rightTx = interpolate(rightSpring, [0, 1], [175, 0]) + exitProgress * 145;
  const leftScale = interpolate(leftSpring, [0, 1], [0.88, 1]);
  const rightScale = interpolate(rightSpring, [0, 1], [0.88, 1]);

  const holdBlend = interpolate(frame, [BLUE_TIMING.rightTextStart + 20, BLUE_TIMING.rightTextStart + 44], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const floatLeftY = Math.sin(frame * 0.045) * 2.2 * holdBlend;
  const floatRightY = Math.sin(frame * 0.045 + 0.9) * 2.2 * holdBlend;

  const leftSweep = interpolate(
    frame,
    [BLUE_TIMING.leftTextSweepStart, BLUE_TIMING.leftTextSweepEnd],
    [-35, 135],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const rightSweep = interpolate(
    frame,
    [BLUE_TIMING.rightTextSweepStart, BLUE_TIMING.rightTextSweepEnd],
    [-35, 135],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );

  const cobaltExtrusionShadow = [
    "0 2px 0 #1E40AF",
    "0 5px 0 #1D4ED8",
    "0 8px 0 #1E3A8A",
    "0 12px 0 rgba(12, 20, 66, 0.94)",
    "0 18px 28px rgba(6, 12, 38, 0.72)",
    "0 0 24px rgba(56, 189, 248, 0.56)",
  ].join(", ");

  const renderWord = (
    text: string,
    metrics: OpticalTextMetrics,
    sweepPct: number | null,
    side: "left" | "right",
  ) => {
    const sharedTypeStyle: React.CSSProperties = {
      display: "block",
      fontFamily: BLUE_DISPLAY_FONT,
      fontWeight: 900,
      fontStyle: "italic",
      fontSize: metrics.fontSize,
      lineHeight: 0.86,
      letterSpacing: `${metrics.letterSpacingEm}em`,
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      transform: `scaleX(${metrics.scaleX})`,
      transformOrigin: side === "left" ? "right center" : "left center",
    };

    return (
      <div style={{ position: "relative", display: "inline-block" }}>
        <span
          style={{
            ...sharedTypeStyle,
            color: "#FFFFFF",
            WebkitTextStroke: `3px ${accentPrimary}`,
            textShadow: cobaltExtrusionShadow,
          }}
        >
          {text}
        </span>

        <span
          aria-hidden="true"
          style={{
            ...sharedTypeStyle,
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 44%, #DBF2FF 74%, #A5D8FF 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            pointerEvents: "none",
          }}
        >
          {text}
        </span>

        {sweepPct !== null ? (
          <div
            style={{
              position: "absolute",
              inset: "-16px -32px",
              overflow: "hidden",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${sweepPct}%`,
                width: 155,
                transform: "skewX(-20deg)",
                background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${accentSecondary}66 32%, rgba(255,255,255,0.95) 52%, ${accentSecondary}44 74%, rgba(255,255,255,0) 100%)`,
                mixBlendMode: "screen",
                filter: "blur(3px)",
              }}
            />
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: BLUE_STRIP_TOP,
        width: BLUE_BANNER_WIDTH,
        height: BLUE_STRIP_HEIGHT,
        perspective: "1320px",
        perspectiveOrigin: "50% 50%",
        transformStyle: "preserve-3d",
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      {leftOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            left: 118,
            top: 0,
            width: 716,
            height: BLUE_STRIP_HEIGHT,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: 18,
            transformOrigin: "right center",
            transform: `translate3d(${leftTx}px, ${floatLeftY}px, 0) rotateY(${leftRotY}deg) rotateZ(-2.2deg) skewX(-8deg) scale(${leftScale})`,
            opacity: leftOp,
          }}
        >
          {renderWord(
            leftText,
            leftMetrics,
            frame >= BLUE_TIMING.leftTextSweepStart && frame <= BLUE_TIMING.leftTextSweepEnd
              ? leftSweep
              : null,
            "left",
          )}
        </div>
      ) : null}

      {rightOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            right: 118,
            top: 0,
            width: 716,
            height: BLUE_STRIP_HEIGHT,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-start",
            paddingLeft: 18,
            transformOrigin: "left center",
            transform: `translate3d(${rightTx}px, ${floatRightY}px, 0) rotateY(${rightRotY}deg) rotateZ(2.2deg) skewX(-8deg) scale(${rightScale})`,
            opacity: rightOp,
          }}
        >
          {renderWord(
            rightText,
            rightMetrics,
            frame >= BLUE_TIMING.rightTextSweepStart && frame <= BLUE_TIMING.rightTextSweepEnd
              ? rightSweep
              : null,
            "right",
          )}
        </div>
      ) : null}
    </div>
  );
};
