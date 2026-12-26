import React from "react";
import {
  AbsoluteFill,
  Easing,
  Html5Video,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import {
  OCEAN_CARD_HEIGHT,
  OCEAN_CARD_LEFT,
  OCEAN_CARD_TOP,
  OCEAN_CARD_WIDTH,
  OCEAN_NAMEPLATE_FONT,
  OCEAN_THEME_COLORS,
  OCEAN_TIMING,
  type OceanMomentBannerProps,
  isOceanVideoSource,
} from "./constants";
import { KineticScrollTitle } from "./KineticScrollTitle";
import { OceanBackdropCard } from "./OceanBackdropCard";
import { OceanBubblesAndSparkles } from "./OceanBubblesAndSparkles";

export {
  OCEAN_BANNER_FPS,
  OCEAN_BANNER_HEIGHT,
  OCEAN_BANNER_TOTAL_FRAMES,
  OCEAN_BANNER_WIDTH,
  defaultOceanMomentBannerProps,
  oceanMomentBannerSchema,
  type OceanMomentBannerProps,
} from "./constants";

const resolveAssetUrl = (src: string): string =>
  resolveRemotionAsset(src, "/remotion/player.png");

export const OceanMomentBannerOverlay: React.FC<
  OceanMomentBannerProps & { characterRotation?: number }
> = ({
  firstText,
  secondText,
  playerName,
  textScrollMode,
  highlightFirstLetter,
  characterSrc,
  characterMediaType,
  characterScale,
  characterOffsetX,
  characterOffsetY,
  characterRotation = 0,
  backgroundImageSrc,
  backgroundImageOpacity,
  oceanPrimary,
  oceanBright,
  ribbonYellow,
  nameplateBlue,
  enableAlphaOut,
  debugBg,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const boxSpring = spring({
    frame,
    fps,
    config: { damping: 13, stiffness: 185, mass: 0.88 },
  });
  const exitP = enableAlphaOut
    ? interpolate(frame, [OCEAN_TIMING.exitStart, OCEAN_TIMING.exitEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.68, -0.18, 0.86, 0.16),
      })
    : 0;

  const boxScaleX =
    interpolate(boxSpring, [0, 1], [0.76, 1]) * interpolate(exitP, [0, 1], [1, 0.82]);
  const boxScaleY =
    interpolate(boxSpring, [0, 1], [0.68, 1]) * interpolate(exitP, [0, 1], [1, 0.14]);
  const boxOpacity =
    interpolate(frame, [0, 8], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    interpolate(exitP, [0.58, 1], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  if (boxOpacity <= 0.005) {
    return debugBg ? (
      <AbsoluteFill
        style={{
          background:
            "repeating-conic-gradient(#1E2538 0% 25%, #141926 0% 50%) 50% / 32px 32px",
        }}
      />
    ) : null;
  }

  const charLocal = Math.max(0, frame - OCEAN_TIMING.charEnterStart);
  const charSpring = spring({
    frame: charLocal,
    fps,
    config: { damping: 10.5, stiffness: 195, mass: 0.86 },
  });
  const prevCharSpring = spring({
    frame: Math.max(0, charLocal - 1),
    fps,
    config: { damping: 10.5, stiffness: 195, mass: 0.86 },
  });
  const charVel = charSpring - prevCharSpring;

  const swapHopLocal = frame - OCEAN_TIMING.word2EnterStart;
  const swapHop =
    swapHopLocal >= 0 && swapHopLocal <= 24
      ? Math.sin((swapHopLocal / 24) * Math.PI) * -15
      : 0;
  const idleBlend = interpolate(
    frame,
    [OCEAN_TIMING.charEnterEnd - 6, OCEAN_TIMING.charEnterEnd + 16],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const waveBobY = Math.sin((frame - OCEAN_TIMING.charEnterEnd) * 0.068) * 6.5 * idleBlend;
  const waveTiltDeg = Math.sin((frame - OCEAN_TIMING.charEnterEnd) * 0.052) * 1.4 * idleBlend;

  const charY = interpolate(charSpring, [0, 1], [165, 0]) + waveBobY + swapHop;
  const squashFactor = Math.max(-0.1, Math.min(0.12, charVel * 1.35));
  const charScaleX = (1 - squashFactor * 0.72) * characterScale;
  const charScaleY = (1 + squashFactor * 0.88) * characterScale;
  const charOp = interpolate(
    frame,
    [OCEAN_TIMING.charEnterStart, OCEAN_TIMING.charEnterStart + 9],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const nameLocal = Math.max(0, frame - OCEAN_TIMING.nameplateEnterStart);
  const nameSpring = spring({
    frame: nameLocal,
    fps,
    config: { damping: 12, stiffness: 225, mass: 0.78 },
  });
  const nameOp = interpolate(
    frame,
    [OCEAN_TIMING.nameplateEnterStart, OCEAN_TIMING.nameplateEnterStart + 8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const nameSheenX = interpolate(frame, [106, 144], [-35, 135], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const nameSheen2X = interpolate(frame, [250, 286], [-35, 135], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const activeNameSheen =
    frame >= 106 && frame <= 144
      ? nameSheenX
      : frame >= 250 && frame <= 286
        ? nameSheen2X
        : null;

  const useVideo = isOceanVideoSource(characterSrc, characterMediaType);

  return (
    <AbsoluteFill>
      {debugBg ? (
        <AbsoluteFill
          style={{
            background:
              "repeating-conic-gradient(#1E2538 0% 25%, #141926 0% 50%) 50% / 32px 32px",
          }}
        />
      ) : null}

      <div
        style={{
          position: "absolute",
          left: OCEAN_CARD_LEFT,
          top: OCEAN_CARD_TOP,
          width: OCEAN_CARD_WIDTH,
          height: OCEAN_CARD_HEIGHT,
          opacity: boxOpacity,
          transform: `scale(${boxScaleX.toFixed(4)}, ${boxScaleY.toFixed(4)})`,
          transformOrigin: "center center",
          filter:
            "drop-shadow(0 24px 48px rgba(3, 24, 58, 0.68)) drop-shadow(0 0 28px rgba(56, 189, 248, 0.36))",
        }}
      >
        <OceanBackdropCard
          backgroundImageSrc={backgroundImageSrc}
          backgroundImageOpacity={backgroundImageOpacity}
          oceanPrimary={oceanPrimary}
          oceanBright={oceanBright}
          ribbonYellow={ribbonYellow}
        />

        <OceanBubblesAndSparkles ribbonYellow={ribbonYellow} />

        <KineticScrollTitle
          firstText={firstText}
          secondText={secondText}
          textScrollMode={textScrollMode}
          highlightFirstLetter={highlightFirstLetter}
          ribbonYellow={ribbonYellow}
        />

        {charOp > 0.005 && characterSrc ? (
          <div
            style={{
              position: "absolute",
              left: 16,
              bottom: 0,
              width: 530,
              height: OCEAN_CARD_HEIGHT + 132,
              overflow: "hidden",
              borderBottomLeftRadius: 22,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                bottom: 24,
                width: 470,
                height: 440,
                background:
                  "radial-gradient(ellipse 56% 56% at 50% 52%, rgba(255,255,255,0.48) 0%, rgba(122,235,255,0.34) 38%, rgba(255,230,0,0.16) 62%, rgba(16,154,232,0) 78%)",
                opacity: charOp * (0.78 + 0.22 * Math.sin(frame * 0.08)),
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />

            <svg
              width={530}
              height={440}
              viewBox="0 0 530 440"
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                opacity: charOp * 0.65,
                pointerEvents: "none",
              }}
            >
              <ellipse
                cx="265"
                cy="270"
                rx="188"
                ry="86"
                transform={`rotate(${(-14 + Math.sin(frame * 0.04) * 3).toFixed(1)} 265 270)`}
                fill="none"
                stroke="#B8F7FF"
                strokeWidth="3.5"
                strokeDasharray="150 95 85 110"
                strokeDashoffset={-frame * 3.6}
                strokeLinecap="round"
              />
              <ellipse
                cx="265"
                cy="282"
                rx="154"
                ry="68"
                transform={`rotate(${(10 + Math.cos(frame * 0.045) * 3).toFixed(1)} 265 282)`}
                fill="none"
                stroke={ribbonYellow}
                strokeWidth="2.4"
                strokeDasharray="110 130 70 90"
                strokeDashoffset={frame * 3.1}
                strokeLinecap="round"
                opacity="0.72"
              />
            </svg>

            <div
              style={{
                width: 495,
                height: 540,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                transformOrigin: "bottom center",
                transform: `translate(${characterOffsetX}px, ${(characterOffsetY + charY).toFixed(1)}px) rotate(${(waveTiltDeg + characterRotation).toFixed(2)}deg) scale(${charScaleX.toFixed(3)}, ${charScaleY.toFixed(3)})`,
                opacity: charOp,
                pointerEvents: "none",
                filter: "drop-shadow(0 16px 26px rgba(3, 24, 56, 0.7)) drop-shadow(0 0 20px rgba(108, 229, 255, 0.36))",
                color: "#000000",
              }}
            >
              {useVideo ? (
                <Html5Video
                  src={resolveAssetUrl(characterSrc)}
                  muted
                  loop
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    objectPosition: "bottom center",
                    display: "block",
                  }}
                />
              ) : (
                <Img
                  src={resolveAssetUrl(characterSrc)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    objectPosition: "bottom center",
                    display: "block",
                  }}
                />
              )}
            </div>
          </div>
        ) : null}

        {nameOp > 0.005 && playerName.trim() ? (
          <div
            style={{
              position: "absolute",
              left: 54,
              bottom: 24,
              minWidth: 374,
              height: 82,
              padding: "0 46px",
              borderRadius: 16,
              background: `linear-gradient(135deg, ${OCEAN_THEME_COLORS.nameplateTop} 0%, ${nameplateBlue} 54%, ${OCEAN_THEME_COLORS.nameplateDark} 100%)`,
              border: `3.5px solid ${ribbonYellow}`,
              boxShadow:
                "0 8px 0 #021C40, 0 16px 32px rgba(2, 16, 44, 0.74), 0 0 22px rgba(255, 230, 0, 0.28), inset 0 2px 0 rgba(255, 255, 255, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              opacity: nameOp,
              transformOrigin: "left bottom",
              transform: `scale(${interpolate(nameSpring, [0, 1], [0.55, 1]).toFixed(4)}) rotate(${interpolate(nameSpring, [0, 1], [-4, -1.2]).toFixed(2)}deg)`,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 14,
                background: `linear-gradient(180deg, #FFF780 0%, ${ribbonYellow} 55%, ${OCEAN_THEME_COLORS.ribbonGold} 100%)`,
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                bottom: 0,
                width: 10,
                background: "linear-gradient(180deg, #A6F2FF 0%, #38BDF8 100%)",
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "46%",
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 100%)",
                pointerEvents: "none",
              }}
            />

            {activeNameSheen !== null ? (
              <div
                style={{
                  position: "absolute",
                  top: -12,
                  bottom: -12,
                  left: `${activeNameSheen}%`,
                  width: 105,
                  transform: "skewX(-22deg)",
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,244,122,0.52) 48%, rgba(255,255,255,0) 100%)",
                  filter: "blur(3px)",
                  pointerEvents: "none",
                }}
              />
            ) : null}

            <span
              style={{
                position: "relative",
                fontFamily: OCEAN_NAMEPLATE_FONT,
                fontWeight: 700,
                fontSize: 42,
                lineHeight: 1,
                letterSpacing: "0.14em",
                color: OCEAN_THEME_COLORS.white,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                textShadow:
                  "0 3px 0 rgba(3, 24, 58, 0.92), 0 0 14px rgba(255, 230, 0, 0.36)",
              }}
            >
              {playerName}
            </span>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
