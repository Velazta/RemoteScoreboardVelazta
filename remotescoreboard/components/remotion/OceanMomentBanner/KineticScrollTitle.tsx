import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import {
  OCEAN_DISPLAY_FONT,
  OCEAN_THEME_COLORS,
  OCEAN_TIMING,
} from "./constants";

interface KineticScrollTitleProps {
  firstText: string;
  secondText: string;
  textScrollMode: "letter-reel" | "word-reel" | "horizontal-push";
  highlightFirstLetter: boolean;
  ribbonYellow: string;
}

const getAdaptiveFontSize = (text: string): number => {
  const len = Math.max(1, text.trim().length);
  if (len <= 4) return 238;
  if (len <= 6) return 206;
  if (len <= 8) return 170;
  if (len <= 10) return 142;
  return 120;
};

const getAntonCharWidthFactor = (ch: string): number => {
  if (ch === " ") return 0.34;
  if (ch === "I" || ch === "1" || ch === "!") return 0.33;
  if (ch === "J" || ch === "L" || ch === "T" || ch === "F") return 0.48;
  if (ch === "W" || ch === "M") return 0.78;
  return 0.56;
};

interface StyledGlyphProps {
  ch: string;
  idx: number;
  fontSize: number;
  isFirst: boolean;
  ribbonYellow: string;
  slotWidth: number;
  slotHeight: number;
  transformStyle: React.CSSProperties;
  ghostTransformStyle?: React.CSSProperties;
}

const StyledAntonGlyph: React.FC<StyledGlyphProps> = ({
  ch,
  idx,
  fontSize,
  isFirst,
  ribbonYellow,
  slotWidth,
  slotHeight,
  transformStyle,
  ghostTransformStyle,
}) => {
  const gradFillId = isFirst ? `antonYellowFill-${idx}` : `antonWhiteFill-${idx}`;
  const baselineY = slotHeight * 0.78;
  const cx = slotWidth / 2;

  const renderSvgLetter = (isGhost: boolean) => (
    <svg
      width={slotWidth}
      height={slotHeight}
      viewBox={`0 0 ${slotWidth} ${slotHeight}`}
      style={{
        overflow: "visible",
        display: "block",
        filter: isGhost
          ? undefined
          : "drop-shadow(0 0 12px rgba(108, 229, 255, 0.42))",
      }}
    >
      <defs>
        <linearGradient id={gradFillId} x1="0%" y1="0%" x2="0%" y2="100%">
          {isFirst ? (
            <>
              <stop offset="0%" stopColor="#FFF866" />
              <stop offset="46%" stopColor={ribbonYellow} />
              <stop offset="100%" stopColor="#FFB800" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="56%" stopColor="#F5FCFF" />
              <stop offset="100%" stopColor="#D6F1FF" />
            </>
          )}
        </linearGradient>
      </defs>

      {!isGhost ? (
        <text
          x={cx}
          y={baselineY + 11}
          textAnchor="middle"
          fontFamily={OCEAN_DISPLAY_FONT}
          fontSize={fontSize}
          fill={OCEAN_THEME_COLORS.textShadow}
          stroke={OCEAN_THEME_COLORS.textShadow}
          strokeWidth={Math.round(fontSize * 0.145)}
          strokeLinejoin="round"
          strokeLinecap="round"
          paintOrder="stroke fill"
          opacity="0.72"
        >
          {ch}
        </text>
      ) : null}

      <text
        x={cx}
        y={baselineY + 5}
        textAnchor="middle"
        fontFamily={OCEAN_DISPLAY_FONT}
        fontSize={fontSize}
        fill={OCEAN_THEME_COLORS.textStrokeDeep}
        stroke={OCEAN_THEME_COLORS.textStrokeDeep}
        strokeWidth={Math.round(fontSize * 0.145)}
        strokeLinejoin="round"
        strokeLinecap="round"
        paintOrder="stroke fill"
      >
        {ch}
      </text>

      <text
        x={cx}
        y={baselineY}
        textAnchor="middle"
        fontFamily={OCEAN_DISPLAY_FONT}
        fontSize={fontSize}
        fill={`url(#${gradFillId})`}
        stroke={OCEAN_THEME_COLORS.textStroke}
        strokeWidth={Math.round(fontSize * 0.125)}
        strokeLinejoin="round"
        strokeLinecap="round"
        paintOrder="stroke fill"
      >
        {ch}
      </text>
    </svg>
  );

  return (
    <div
      style={{
        position: "relative",
        width: slotWidth,
        height: slotHeight,
        flexShrink: 0,
      }}
    >
      {ghostTransformStyle ? (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            ...ghostTransformStyle,
          }}
        >
          {renderSvgLetter(true)}
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          inset: 0,
          ...transformStyle,
        }}
      >
        {renderSvgLetter(false)}
      </div>
    </div>
  );
};

export const KineticScrollTitle: React.FC<KineticScrollTitleProps> = ({
  firstText,
  secondText,
  textScrollMode,
  highlightFirstLetter,
  ribbonYellow,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const renderWordSlot = (
    text: string,
    enterStart: number,
    outStart: number,
    outEnd: number,
    wordIdx: number,
  ) => {
    const clean = text.trim().toUpperCase();
    if (!clean) return null;

    const fontSize = getAdaptiveFontSize(clean);
    const slotHeight = Math.round(fontSize * 1.24);
    const chars = clean.split("");
    const maxStagger = Math.max(0, chars.length - 1) * 5.5;

    if (frame < enterStart - 2 || frame > outEnd + maxStagger + 6) {
      return null;
    }

    const rowWrapperStyle: React.CSSProperties = {
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: Math.round(fontSize * 0.02),
      pointerEvents: "none",
      userSelect: "none",
    };

    if (textScrollMode === "horizontal-push") {
      const localIn = frame - enterStart;
      const spIn = spring({
        frame: Math.max(0, localIn),
        fps,
        config: { damping: 13, stiffness: 210, mass: 0.85 },
      });
      const pOut = interpolate(frame, [outStart, outEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.65, -0.18, 0.85, 0.15),
      });
      const xIn = interpolate(spIn, [0, 1], [116, 0]);
      const xOut = interpolate(pOut, [0, 1], [0, -124]);
      const stretchX =
        1 +
        interpolate(localIn, [0, 6, 16], [0.12, 0.05, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }) +
        Math.sin(pOut * Math.PI) * 0.12;
      const op =
        interpolate(localIn, [0, 6], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }) *
        interpolate(pOut, [0.55, 1], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

      return (
        <div
          style={{
            ...rowWrapperStyle,
            transform: `translateX(${(xIn + xOut).toFixed(2)}%) skewX(-10deg) scaleX(${stretchX.toFixed(3)})`,
            opacity: op,
          }}
        >
          {chars.map((ch, idx) => (
            <StyledAntonGlyph
              key={`hp-${wordIdx}-${idx}`}
              ch={ch}
              idx={wordIdx * 20 + idx}
              fontSize={fontSize}
              isFirst={highlightFirstLetter && idx === 0}
              ribbonYellow={ribbonYellow}
              slotWidth={Math.round(fontSize * getAntonCharWidthFactor(ch))}
              slotHeight={slotHeight}
              transformStyle={{}}
            />
          ))}
        </div>
      );
    }

    if (textScrollMode === "word-reel") {
      const localIn = frame - enterStart;
      const localOut = frame - outStart;
      const spIn = spring({
        frame: Math.max(0, localIn),
        fps,
        config: { damping: 12, stiffness: 215, mass: 0.84 },
      });
      const prevSpIn = spring({
        frame: Math.max(0, localIn - 1),
        fps,
        config: { damping: 12, stiffness: 215, mass: 0.84 },
      });
      const inVel = Math.abs(spIn - prevSpIn);

      const antDip =
        localOut >= 0 && localOut <= 8
          ? Math.sin((localOut / 8) * Math.PI) * 13
          : 0;
      const outLaunchP = interpolate(frame, [outStart + 6, outEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.64, 0, 0.88, 0.16),
      });
      const prevOutP = interpolate(frame - 1, [outStart + 6, outEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.64, 0, 0.88, 0.16),
      });
      const outVel = Math.abs(outLaunchP - prevOutP);

      const yIn = interpolate(spIn, [0, 1], [122, 0]);
      const yOut = interpolate(outLaunchP, [0, 1], [0, -132]) + antDip;

      const totalVel = Math.min(0.28, inVel * 0.95 + outVel * 1.15);
      const antSquash = antDip > 0.5 ? -0.05 * (antDip / 13) : 0;
      const scaleY = 1 + totalVel * 0.58 + antSquash;
      const scaleX = 1 - totalVel * 0.22 - antSquash * 0.7;

      const op =
        interpolate(localIn, [0, 5], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }) *
        interpolate(outLaunchP, [0.55, 1], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      const ghostOp = Math.min(0.32, totalVel * 1.75) * op;
      const ghostOffset = inVel >= outVel ? 24 : -24;

      return (
        <div style={{ ...rowWrapperStyle, transform: "skewX(-10deg)" }}>
          {chars.map((ch, idx) => (
            <StyledAntonGlyph
              key={`wr-${wordIdx}-${idx}`}
              ch={ch}
              idx={wordIdx * 20 + idx}
              fontSize={fontSize}
              isFirst={highlightFirstLetter && idx === 0}
              ribbonYellow={ribbonYellow}
              slotWidth={Math.round(fontSize * getAntonCharWidthFactor(ch))}
              slotHeight={slotHeight}
              transformStyle={{
                transform: `translateY(${(yIn + yOut).toFixed(2)}%) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`,
                opacity: op,
              }}
              ghostTransformStyle={
                ghostOp > 0.015
                  ? {
                      transform: `translateY(calc(${(yIn + yOut).toFixed(2)}% + ${ghostOffset}px)) scale(${scaleX.toFixed(3)}, ${(scaleY * 1.06).toFixed(3)})`,
                      opacity: ghostOp,
                      filter: "blur(5px)",
                    }
                  : undefined
              }
            />
          ))}
        </div>
      );
    }

    return (
      <div style={{ ...rowWrapperStyle, transform: "skewX(-10deg)" }}>
        {chars.map((ch, idx) => {
          const inDelay = idx * 5.5;
          const outDelay = idx * 4.8;
          const localIn = frame - (enterStart + inDelay);
          const localOut = frame - (outStart + outDelay);

          const spIn = spring({
            frame: Math.max(0, localIn),
            fps,
            config: { damping: 11, stiffness: 230, mass: 0.8 },
          });
          const prevSpIn = spring({
            frame: Math.max(0, localIn - 1),
            fps,
            config: { damping: 11, stiffness: 230, mass: 0.8 },
          });
          const inVel = Math.abs(spIn - prevSpIn);

          const antDip =
            localOut >= 0 && localOut <= 7
              ? Math.sin((localOut / 7) * Math.PI) * 14
              : 0;
          const launchStart = outStart + outDelay + 6;
          const launchEnd = launchStart + 16;
          const outLaunchP = interpolate(frame, [launchStart, launchEnd], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.62, 0, 0.86, 0.16),
          });
          const prevOutP = interpolate(frame - 1, [launchStart, launchEnd], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.62, 0, 0.86, 0.16),
          });
          const outVel = Math.abs(outLaunchP - prevOutP);

          const holdBlend = interpolate(localIn, [14, 28], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }) * (1 - outLaunchP);
          const waveFloatPx = Math.sin(frame * 0.065 + idx * 0.72) * 3.2 * holdBlend;

          const yIn = interpolate(spIn, [0, 1], [126, 0]);
          const yOut = interpolate(outLaunchP, [0, 1], [0, -134]) + antDip;

          const totalVel = Math.min(0.3, inVel * 0.95 + outVel * 1.15);
          const antSquash = antDip > 0.5 ? -0.055 * (antDip / 14) : 0;
          const scaleY = 1 + totalVel * 0.64 + antSquash;
          const scaleX = 1 - totalVel * 0.24 - antSquash * 0.65;

          const opIn = interpolate(localIn, [0, 5], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const opOut = interpolate(outLaunchP, [0.55, 1], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const op = opIn * opOut;

          const ghostOp = Math.min(0.34, totalVel * 1.8) * op;
          const ghostOffset = inVel >= outVel ? 24 : -24;

          return (
            <StyledAntonGlyph
              key={`lr-${wordIdx}-${idx}`}
              ch={ch}
              idx={wordIdx * 20 + idx}
              fontSize={fontSize}
              isFirst={highlightFirstLetter && idx === 0}
              ribbonYellow={ribbonYellow}
              slotWidth={Math.round(fontSize * getAntonCharWidthFactor(ch))}
              slotHeight={slotHeight}
              transformStyle={{
                transform: `translateY(calc(${(yIn + yOut).toFixed(2)}% + ${waveFloatPx.toFixed(1)}px)) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`,
                opacity: op,
              }}
              ghostTransformStyle={
                ghostOp > 0.015
                  ? {
                      transform: `translateY(calc(${(yIn + yOut).toFixed(2)}% + ${ghostOffset}px)) scale(${scaleX.toFixed(3)}, ${(scaleY * 1.07).toFixed(3)})`,
                      opacity: ghostOp,
                      filter: "blur(5px)",
                    }
                  : undefined
              }
            />
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        position: "absolute",
        left: 604,
        top: 52,
        width: 896,
        height: 336,
        overflow: "hidden",
        pointerEvents: "none",
        WebkitMaskImage:
          "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 10%, rgba(0,0,0,1) 90%, rgba(0,0,0,0) 100%)",
        maskImage:
          "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 10%, rgba(0,0,0,1) 90%, rgba(0,0,0,0) 100%)",
      }}
    >
      {renderWordSlot(
        firstText,
        OCEAN_TIMING.word1EnterStart,
        OCEAN_TIMING.scrollTransitionStart,
        OCEAN_TIMING.scrollOutEnd,
        0,
      )}
      {renderWordSlot(
        secondText,
        OCEAN_TIMING.word2EnterStart,
        OCEAN_TIMING.exitStart,
        OCEAN_TIMING.exitEnd - 10,
        1,
      )}
    </div>
  );
};
