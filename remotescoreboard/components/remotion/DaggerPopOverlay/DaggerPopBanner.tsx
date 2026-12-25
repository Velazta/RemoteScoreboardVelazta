import React from "react";
import {
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ImpactSparks, getImpactShake } from "./BroadcastFx";
import { GlitchTextReveal } from "./GlitchTextReveal";
import {
  AVATAR_ANCHOR_X,
  AVATAR_CARD_SIZE,
  BANNER_HEIGHT,
  BANNER_WIDTH,
  HUD_CENTER_X,
  HUD_CENTER_Y,
  HUD_COLORS,
  SKEW_DEG,
  STATE1_TIMING,
} from "./layout";
import { SkewedBanner } from "./SkewedBanner";

interface DaggerPopBannerProps {
  popupText: string;
  accentPrimary: string;
  accentSecondary: string;
  topTag?: string;
  bannerWidth?: number;
  fontSize?: number;
}

export const DaggerPopBanner: React.FC<DaggerPopBannerProps> = ({
  popupText,
  accentPrimary,
  accentSecondary,
  topTag,
  bannerWidth = BANNER_WIDTH,
  fontSize = 102,
}) => {
  // Mounted inside its state Sequence, so convert local frame back to timeline frame for parity.
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalFrame = localFrame + STATE1_TIMING.bannerStart;

  const entryClipProgress = interpolate(
    globalFrame,
    [STATE1_TIMING.bannerStart, STATE1_TIMING.bannerRevealEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );

  // Ghost wireframe chassis leads 2 frames ahead for authentic multi-layer follow-through.
  const ghostClipProgress = interpolate(
    globalFrame,
    [STATE1_TIMING.bannerStart, STATE1_TIMING.bannerRevealEnd - 3],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );

  const entryPunch = spring({
    frame: localFrame,
    fps,
    config: { damping: 14, stiffness: 280, mass: 0.7 },
  });
  const entryScale = interpolate(entryPunch, [0, 1], [0.92, 1]);
  const entryShake = getImpactShake(
    globalFrame,
    STATE1_TIMING.bannerStart + 1,
    6,
    3.5,
  );

  // Entry light sweep (f42–61) plus a secondary hold sheen sweep (f96–118) across the extended hold.
  const entrySweepProgress = interpolate(
    globalFrame,
    [STATE1_TIMING.bannerStart, STATE1_TIMING.bannerRevealEnd + 3],
    [-0.25, 1.25],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const holdSweepProgress = interpolate(globalFrame, [96, 118], [-0.25, 1.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const lightSweepProgress =
    globalFrame >= 96 && globalFrame <= 118
      ? holdSweepProgress
      : entrySweepProgress;

  const wispProgress = interpolate(
    globalFrame,
    [STATE1_TIMING.bannerStart, STATE1_TIMING.holdEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const wispOpacity = interpolate(
    globalFrame,
    [
      STATE1_TIMING.bannerStart,
      STATE1_TIMING.bannerStart + 5,
      STATE1_TIMING.holdEnd - 4,
      STATE1_TIMING.holdEnd + 4,
    ],
    [0, 0.92, 0.78, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const smokeDriftX = interpolate(
    globalFrame,
    [STATE1_TIMING.bannerStart, STATE1_TIMING.holdEnd],
    [-14, 24],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Deterministic 1px micro-jitter during aggressive hold (frames 82, 106, and 126).
  const jitterX =
    globalFrame === 82 || globalFrame === 126
      ? 1
      : globalFrame === 106
        ? -1
        : 0;
  const jitterY =
    globalFrame === 82 || globalFrame === 126
      ? -1
      : globalFrame === 106
        ? 1
        : 0;

  // Exit Morph Wipe: compress banner toward AVATAR_ANCHOR_X as diagonal blades slice right-to-left.
  const morphProgress = interpolate(
    globalFrame,
    [STATE1_TIMING.holdEnd, STATE1_TIMING.morphEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.75, 0, 0.25, 1),
    },
  );

  const bannerCenterX = interpolate(
    morphProgress,
    [0, 1],
    [HUD_CENTER_X, AVATAR_ANCHOR_X],
  );
  const bannerScaleY = interpolate(morphProgress, [0, 1], [1, 0.52]);
  const targetScaleX = AVATAR_CARD_SIZE / bannerWidth;
  const bannerScaleX = interpolate(morphProgress, [0, 1], [1, targetScaleX]);

  const exitWipeClipRightPct = interpolate(
    globalFrame,
    [STATE1_TIMING.holdEnd, STATE1_TIMING.morphEnd],
    [0, 100],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.75, 0, 0.25, 1),
    },
  );

  // Lock the multi-blade diagonal slash onto the moving cut edge and converge onto AVATAR_ANCHOR_X at morphEnd.
  const cutEdgeX =
    bannerCenterX +
    bannerWidth * bannerScaleX * (0.5 - exitWipeClipRightPct / 100);
  const anchorSettle = interpolate(morphProgress, [0.72, 1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const obsidianBladeX = interpolate(
    anchorSettle,
    [0, 1],
    [cutEdgeX + 48, AVATAR_ANCHOR_X],
  );
  const crimsonBladeX = interpolate(
    anchorSettle,
    [0, 1],
    [cutEdgeX - 20, AVATAR_ANCHOR_X - 42],
  );

  const showBlades = globalFrame >= STATE1_TIMING.holdEnd;
  const bladeHeight = interpolate(
    morphProgress,
    [0, 0.55, 1],
    [250, 286, AVATAR_CARD_SIZE],
  );
  const bladeOpacity = interpolate(
    globalFrame,
    [STATE1_TIMING.holdEnd, STATE1_TIMING.holdEnd + 3, STATE1_TIMING.morphEnd],
    [0, 1, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: bannerCenterX - bannerWidth / 2 + jitterX + entryShake.x,
          top: HUD_CENTER_Y - BANNER_HEIGHT / 2 + jitterY + entryShake.y,
          transformOrigin: "center center",
          transform: `scale(${bannerScaleX * entryScale}, ${bannerScaleY * entryScale})`,
        }}
      >
        <SkewedBanner
          width={bannerWidth}
          height={BANNER_HEIGHT}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          entryClipProgress={entryClipProgress}
          ghostClipProgress={ghostClipProgress}
          exitWipeClipRightPct={exitWipeClipRightPct}
          lightSweepProgress={lightSweepProgress}
          wispProgress={wispProgress}
          wispOpacity={wispOpacity}
          smokeDriftX={smokeDriftX}
          topTag={topTag}
        >
          <GlitchTextReveal
            text={popupText}
            globalFrame={globalFrame}
            accentPrimary={accentPrimary}
            fontSize={fontSize}
          />
        </SkewedBanner>
      </div>

      {/* Multi-blade Exit Morph Wipe slashing right-to-left into State 2's avatar slot */}
      {showBlades ? (
        <>
          {/* Razor white leading filament */}
          <div
            style={{
              position: "absolute",
              left: crimsonBladeX - 48,
              top: HUD_CENTER_Y - bladeHeight / 2 - 8,
              width: 8,
              height: bladeHeight + 16,
              opacity: bladeOpacity,
              backgroundColor: HUD_COLORS.white,
              transform: `skewX(${SKEW_DEG}deg)`,
              boxShadow: `0 0 18px ${HUD_COLORS.white}`,
            }}
          />
          {/* Leading Crimson blade + orange kinetic edge */}
          <div
            style={{
              position: "absolute",
              left: crimsonBladeX - 38,
              top: HUD_CENTER_Y - bladeHeight / 2,
              width: 82,
              height: bladeHeight,
              opacity: bladeOpacity,
              background: `linear-gradient(180deg, ${accentSecondary} 0%, ${accentPrimary} 26%, #9E021D 100%)`,
              transform: `skewX(${SKEW_DEG}deg)`,
              boxShadow: `0 0 30px ${accentPrimary}`,
            }}
          />
          {/* Trailing Obsidian blade locking into AVATAR_ANCHOR_X */}
          <div
            style={{
              position: "absolute",
              left: obsidianBladeX - 68,
              top: HUD_CENTER_Y - bladeHeight / 2,
              width: 136,
              height: bladeHeight,
              opacity: bladeOpacity,
              backgroundColor: HUD_COLORS.obsidian,
              borderLeft: `6px solid ${HUD_COLORS.white}`,
              borderRight: `4px solid ${accentSecondary}`,
              boxSizing: "border-box",
              transform: `skewX(${SKEW_DEG}deg)`,
              boxShadow: "0 16px 32px rgba(0, 0, 0, 0.9)",
            }}
          />

          {/* Horizontal kinetic slash speed streaks */}
          <div
            style={{
              position: "absolute",
              left: crimsonBladeX - 190,
              top: HUD_CENTER_Y - 58,
              width: 170,
              height: 3,
              opacity: bladeOpacity * 0.85,
              background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${HUD_COLORS.white} 100%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: crimsonBladeX - 150,
              top: HUD_CENTER_Y + 52,
              width: 140,
              height: 3,
              opacity: bladeOpacity * 0.85,
              background: `linear-gradient(90deg, rgba(255,107,0,0) 0%, ${accentSecondary} 100%)`,
            }}
          />

          <ImpactSparks
            frame={globalFrame}
            startFrame={STATE1_TIMING.morphEnd - 7}
            duration={7}
            originX={AVATAR_ANCHOR_X}
            originY={HUD_CENTER_Y}
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </>
      ) : null}
    </div>
  );
};
