import React from "react";
import {
  AbsoluteFill,
  Easing,
  Html5Video,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import { BlueBackdropLayers } from "./BlueBackdropLayers";
import { BlueParticlesOverlay } from "./BlueParticlesOverlay";
import { BluePreEntry3D } from "./BluePreEntry3D";
import {
  BLUE_BANNER_WIDTH,
  BLUE_STRIP_HEIGHT,
  BLUE_STRIP_TOP,
  BLUE_TIMING,
  type BlueMomentBannerProps,
  getBlueShake,
  isVideoSource,
} from "./constants";
import { MinimalNameplate } from "./MinimalNameplate";
import { PerspectiveSplitText } from "./PerspectiveSplitText";

export {
  BLUE_BANNER_FPS,
  BLUE_BANNER_HEIGHT,
  BLUE_BANNER_TOTAL_FRAMES,
  BLUE_BANNER_WIDTH,
  blueMomentBannerSchema,
  defaultBlueMomentBannerProps,
  type BlueMomentBannerProps,
} from "./constants";

const resolveAssetUrl = (src: string): string =>
  resolveRemotionAsset(src, "/remotion/player.png");

export const BlueMomentBannerOverlay: React.FC<
  BlueMomentBannerProps & { characterRotation?: number; skipPreEntry?: boolean }
> = ({
  leftText,
  rightText,
  playerName,
  characterSrc,
  characterMediaType,
  characterScale,
  characterOffsetX,
  characterOffsetY,
  characterRotation = 0,
  backgroundImageSrc,
  backgroundImageOpacity,
  textPerspectiveDeg,
  preEntryStyle,
  accentPrimary,
  accentSecondary,
  accentViolet,
  enableAlphaOut,
  debugBg,
  skipPreEntry = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const expandProgress = interpolate(
    frame,
    [BLUE_TIMING.expandStart, BLUE_TIMING.expandEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );

  const exitProgress = enableAlphaOut
    ? interpolate(frame, [BLUE_TIMING.exitStart, BLUE_TIMING.exitEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.7, 0, 0.85, 0.25),
      })
    : 0;

  const charSpring = spring({
    frame: Math.max(0, frame - BLUE_TIMING.charRevealStart),
    fps,
    config: { damping: 18, stiffness: 155, mass: 0.95 },
  });
  const charMaskP = interpolate(
    frame,
    [BLUE_TIMING.charRevealStart, BLUE_TIMING.charRevealStart + 26],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );
  const charHoldZoom = interpolate(
    frame,
    [BLUE_TIMING.charRevealEnd, BLUE_TIMING.exitStart],
    [1, 1.028],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.sin),
    },
  );
  const charOp =
    interpolate(
      frame,
      [BLUE_TIMING.charRevealStart, BLUE_TIMING.charRevealStart + 12],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      },
    ) *
    interpolate(exitProgress, [0, 0.52], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.quad),
    });

  const charRimFlash = interpolate(
    frame,
    [BLUE_TIMING.charRevealStart, BLUE_TIMING.charRevealStart + 8, BLUE_TIMING.charRevealStart + 26],
    [0, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    },
  );

  const spikeImpactShake = getBlueShake(
    frame,
    BLUE_TIMING.spikesPierceStart + 2,
    12,
    4.2,
    "blue-spike-hit",
  );

  const charRiseY = interpolate(charSpring, [0, 1], [135, 0]) + exitProgress * 85;
  const maskEdge = interpolate(charMaskP, [0, 1], [118, -18]);
  const featheredRevealMask =
    charMaskP >= 0.995
      ? undefined
      : `linear-gradient(180deg, rgba(0,0,0,0) ${Math.max(0, maskEdge - 22)}%, rgba(0,0,0,1) ${Math.min(100, maskEdge + 10)}%)`;
  const useVideo = isVideoSource(characterSrc, characterMediaType);

  const charBoxTop = BLUE_STRIP_TOP - 118;
  const charBoxHeight = BLUE_STRIP_HEIGHT + 104;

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

      <AbsoluteFill
        style={{
          transform: `translate(${spikeImpactShake.x.toFixed(2)}px, ${spikeImpactShake.y.toFixed(2)}px)`,
        }}
      >
        <BlueBackdropLayers
          backgroundImageSrc={backgroundImageSrc}
          backgroundImageOpacity={backgroundImageOpacity}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          accentViolet={accentViolet}
          expandProgress={expandProgress}
          exitProgress={exitProgress}
        />

        <PerspectiveSplitText
          leftText={leftText}
          rightText={rightText}
          textPerspectiveDeg={textPerspectiveDeg}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          exitProgress={exitProgress}
        />

        {charOp > 0.005 && characterSrc ? (
          <div
            style={{
              position: "absolute",
              left: Math.round(BLUE_BANNER_WIDTH / 2 - 330),
              top: charBoxTop,
              width: 660,
              height: charBoxHeight,
              overflow: "hidden",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                bottom: 18,
                width: 520,
                height: 440,
                background: `radial-gradient(ellipse 56% 58% at 50% 54%, rgba(255,255,255,${0.48 + charRimFlash * 0.34}) 0%, rgba(56,189,248,${0.32 + charRimFlash * 0.3}) 42%, rgba(37,99,235,0) 74%)`,
                opacity: charOp,
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                width: 540,
                height: 550,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                transformOrigin: "bottom center",
                transform: `translate(${characterOffsetX}px, ${characterOffsetY + charRiseY}px) rotate(${characterRotation}deg) scale(${characterScale * charHoldZoom})`,
                WebkitMaskImage: featheredRevealMask,
                maskImage: featheredRevealMask,
                opacity: charOp,
                pointerEvents: "none",
                filter: `drop-shadow(0 14px 28px rgba(7, 16, 46, 0.72)) drop-shadow(0 0 ${16 + charRimFlash * 22}px rgba(56, 189, 248, ${0.52 + charRimFlash * 0.38}))`,
                translate: "0px 72.4px",
                scale: 1.07,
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

        <BlueParticlesOverlay
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          accentViolet={accentViolet}
          expandProgress={expandProgress}
          exitProgress={exitProgress}
        />

        <MinimalNameplate
          playerName={playerName}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          accentViolet={accentViolet}
          exitProgress={exitProgress}
        />
      </AbsoluteFill>

      {!skipPreEntry && preEntryStyle !== "none" ? (
        <Sequence durationInFrames={BLUE_TIMING.preEntryEnd + 2}>
          <BluePreEntry3D
            preEntryStyle={preEntryStyle}
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
            accentViolet={accentViolet}
          />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
