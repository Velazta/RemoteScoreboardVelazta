import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import {
  CARBON_MICRO_PATTERN,
  ImpactSparks,
  TACTICAL_HAZARD_STRIP,
} from "./BroadcastFx";
import {
  HUD_CENTER_X,
  HUD_COLORS,
  SKEW_DEG,
  STATE3_TIMING,
  WIPE_BAND_CENTER_Y,
  WIPE_BAND_HEIGHT,
  WIPE_BAND_TOP,
  WIPE_BAND_WIDTH,
  WIPE_EASING,
  getWipeBladeProgress,
} from "./layout";

interface SceneWipeProps {
  accentPrimary: string;
  accentSecondary: string;
  enableAlphaOut: boolean;
  bandWidth?: number;
}

const SHUTTER_CHAMFER_CLIP =
  "polygon(0 20px, 20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%)";

// Aggressive chevron/spearhead clip that sweeps left-to-right across the wipe band.
const getChevronBladeClip = (progress: number): string => {
  const tipPct = progress * 100;
  // Leading tip pushes 7% ahead of upper/lower shoulders while moving, then flattens cleanly to 100% at lock.
  const noseLead = interpolate(progress, [0, 0.15, 0.85, 1], [0, 7, 7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shoulderPct = Math.max(0, Math.min(100, tipPct - noseLead));
  const clampedTip = Math.max(0, Math.min(100, tipPct));
  return `polygon(0% 0%, ${shoulderPct}% 0%, ${clampedTip}% 50%, ${shoulderPct}% 100%, 0% 100%)`;
};

export const SceneWipe: React.FC<SceneWipeProps> = ({
  accentPrimary,
  accentSecondary,
  enableAlphaOut,
  bandWidth = WIPE_BAND_WIDTH,
}) => {
  const localFrame = useCurrentFrame();
  const globalFrame = localFrame + STATE3_TIMING.wipeStart;
  const bandLeft = Math.round(HUD_CENTER_X - bandWidth / 2);

  const blade1Progress = getWipeBladeProgress(
    globalFrame,
    STATE3_TIMING.blade1Start,
  );
  const blade2Progress = getWipeBladeProgress(
    globalFrame,
    STATE3_TIMING.blade2Start,
  );
  const blade3Progress = getWipeBladeProgress(
    globalFrame,
    STATE3_TIMING.blade3Start,
  );
  // Trail the offset crimson ghost wireframe behind Blade 1 using the same chevron profile so it never protrudes ahead.
  const ghostProgress = getWipeBladeProgress(
    globalFrame,
    STATE3_TIMING.blade1Start + 2,
  );

  // When enableAlphaOut is true, sweep the closed shutter off right and fade cleanly to alpha 0 before the last frame.
  const exitLeftClipPct = enableAlphaOut
    ? interpolate(
        globalFrame,
        [STATE3_TIMING.alphaSweepStart, STATE3_TIMING.alphaSweepEnd],
        [0, 100],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: WIPE_EASING,
        },
      )
    : 0;

  const containerOpacity = enableAlphaOut
    ? interpolate(
        globalFrame,
        [STATE3_TIMING.alphaFadeStart, STATE3_TIMING.alphaFadeEnd],
        [1, 0],
        {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        },
      )
    : 1;

  if (containerOpacity <= 0 || exitLeftClipPct >= 100) {
    return null;
  }

  // Horizontal optical speed streaks track Blade 1's leading chevron nose across the wipe.
  const leadNoseX = bandLeft + blade1Progress * bandWidth;
  const speedStreakOpacity = interpolate(
    globalFrame,
    [
      STATE3_TIMING.wipeStart,
      STATE3_TIMING.wipeStart + 4,
      STATE3_TIMING.wipeEnd - 10,
      STATE3_TIMING.wipeEnd - 2,
    ],
    [0, 1, 0.9, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const exitStreakX =
    bandLeft + (exitLeftClipPct / 100) * bandWidth;
  const exitStreakOpacity = enableAlphaOut
    ? interpolate(exitLeftClipPct, [0, 12, 82, 100], [0, 1, 0.9, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;
  const showExitStreak =
    enableAlphaOut &&
    exitStreakOpacity > 0.01 &&
    globalFrame >= STATE3_TIMING.alphaSweepStart &&
    globalFrame <= STATE3_TIMING.alphaSweepEnd;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        opacity: containerOpacity,
      }}
    >
      {/* Offset crimson ghost frame trailing behind the chevron wipe */}
      {ghostProgress > 0 ? (
        <div
          style={{
            position: "absolute",
            left: bandLeft + 12,
            top: WIPE_BAND_TOP + 11,
            width: bandWidth,
            height: WIPE_BAND_HEIGHT,
            transform: `skewX(${SKEW_DEG}deg)`,
            clipPath: `inset(-6px 0% -6px ${exitLeftClipPct}%)`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              clipPath: getChevronBladeClip(ghostProgress),
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                clipPath: SHUTTER_CHAMFER_CLIP,
                border: `2px solid ${accentPrimary}`,
                backgroundColor: "rgba(11, 12, 16, 0.35)",
                boxSizing: "border-box",
              }}
            />
          </div>
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: bandLeft,
          top: WIPE_BAND_TOP,
          width: bandWidth,
          height: WIPE_BAND_HEIGHT,
          filter:
            "drop-shadow(0 22px 38px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 22px rgba(255, 107, 0, 0.3))",
        }}
      >
        {/* Outer skewed chamfered stage clips cleanly to the right during optional OBS alpha-out */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            transform: `skewX(${SKEW_DEG}deg)`,
            clipPath: `inset(-12px 0% -12px ${exitLeftClipPct}%)`,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              clipPath: SHUTTER_CHAMFER_CLIP,
              overflow: "hidden",
            }}
          >
            {/* Blade 1 (lead): Signal Orange spearhead chevron */}
            {blade1Progress > 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `linear-gradient(90deg, ${accentPrimary} 0%, ${accentSecondary} 34%, #FF962E 100%)`,
                  clipPath: getChevronBladeClip(blade1Progress),
                }}
              />
            ) : null}

            {/* Blade 2 (mid): Warm Cream/White spearhead chevron */}
            {blade2Progress > 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `linear-gradient(90deg, #E7DFD3 0%, ${HUD_COLORS.warmCream} 60%, ${HUD_COLORS.white} 100%)`,
                  clipPath: getChevronBladeClip(blade2Progress),
                }}
              />
            ) : null}

            {/* Blade 3 (trail): Obsidian broadcast stinger shutter locked cleanly at wipeEnd */}
            {blade3Progress > 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: HUD_COLORS.obsidian,
                  backgroundImage: `${CARBON_MICRO_PATTERN}, linear-gradient(112deg, #090A0F 0%, #140B11 62%, #240912 100%)`,
                  borderTop: `3px solid ${accentPrimary}`,
                  borderBottom: `3px solid ${accentPrimary}`,
                  borderLeft: `16px solid ${accentPrimary}`,
                  boxSizing: "border-box",
                  clipPath: getChevronBladeClip(blade3Progress),
                  display: "flex",
                  alignItems: "stretch",
                  justifyContent: "space-between",
                  overflow: "hidden",
                }}
              >
                {/* Left tactical diagonal micro-stripe inlay */}
                <div
                  style={{
                    width: 44,
                    height: "100%",
                    backgroundImage: TACTICAL_HAZARD_STRIP(
                      "rgba(217, 4, 41, 0.25)",
                    ),
                    flexShrink: 0,
                  }}
                />

                {/* Subtle etched broadcast double-chevron emblem inside dark shutter (no pause/player icons) */}
                <div
                  style={{
                    position: "absolute",
                    left: "44%",
                    top: 0,
                    bottom: 0,
                    display: "flex",
                    gap: 14,
                    opacity: 0.14,
                    pointerEvents: "none",
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: "100%",
                      backgroundColor: HUD_COLORS.white,
                    }}
                  />
                  <div
                    style={{
                      width: 12,
                      height: "100%",
                      backgroundColor: accentSecondary,
                    }}
                  />
                </div>

                {/* Upper razor specular edge */}
                <div
                  style={{
                    position: "absolute",
                    left: 16,
                    right: 0,
                    top: 0,
                    height: 2,
                    background:
                      "linear-gradient(90deg, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.16) 65%, rgba(255,255,255,0) 100%)",
                    pointerEvents: "none",
                  }}
                />

                {/* Right stepped Signal Orange + Warm Cream accent blade */}
                <div
                  style={{
                    display: "flex",
                    height: "100%",
                    gap: 5,
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      width: 18,
                      height: "100%",
                      background: `linear-gradient(180deg, #FF8A22 0%, ${accentSecondary} 100%)`,
                    }}
                  />
                  <div
                    style={{
                      width: 8,
                      height: "100%",
                      backgroundColor: HUD_COLORS.warmCream,
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Horizontal high-velocity optical speed streaks ahead/across the sweeping chevron */}
      {speedStreakOpacity > 0 ? (
        <>
          <div
            style={{
              position: "absolute",
              left: leadNoseX - 180,
              top: WIPE_BAND_CENTER_Y - 92,
              width: 320,
              height: 3.5,
              opacity: speedStreakOpacity,
              background: `linear-gradient(90deg, rgba(255,107,0,0) 0%, ${accentSecondary} 45%, ${HUD_COLORS.white} 82%, rgba(255,255,255,0) 100%)`,
              boxShadow: `0 0 12px ${accentSecondary}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: leadNoseX - 110,
              top: WIPE_BAND_CENTER_Y - 4,
              width: 280,
              height: 4,
              opacity: speedStreakOpacity * 0.95,
              background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${HUD_COLORS.white} 55%, ${accentPrimary} 88%, rgba(217,4,41,0) 100%)`,
              boxShadow: `0 0 14px ${HUD_COLORS.white}`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: leadNoseX - 220,
              top: WIPE_BAND_CENTER_Y + 86,
              width: 300,
              height: 3,
              opacity: speedStreakOpacity * 0.85,
              background: `linear-gradient(90deg, rgba(217,4,41,0) 0%, ${accentPrimary} 42%, ${accentSecondary} 80%, rgba(255,107,0,0) 100%)`,
              boxShadow: `0 0 10px ${accentPrimary}`,
            }}
          />
        </>
      ) : null}

      {/* Trailing highlight flash as shutter sweeps out right (enableAlphaOut: true) */}
      {showExitStreak ? (
        <div
          style={{
            position: "absolute",
            left: exitStreakX - 8,
            top: WIPE_BAND_TOP - 8,
            width: 10,
            height: WIPE_BAND_HEIGHT + 16,
            opacity: exitStreakOpacity,
            backgroundColor: accentSecondary,
            transform: `skewX(${SKEW_DEG}deg)`,
            boxShadow: `0 0 20px ${accentSecondary}`,
          }}
        />
      ) : null}

      <ImpactSparks
        frame={globalFrame}
        startFrame={STATE3_TIMING.wipeEnd - 6}
        duration={8}
        originX={bandLeft + bandWidth}
        originY={WIPE_BAND_CENTER_Y}
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
      />
    </div>
  );
};
