import React, { useMemo } from "react";
import { Easing, Img, interpolate, useCurrentFrame } from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import { ImpactSparks, getImpactShake } from "./BroadcastFx";
import {
  HUD_CENTER_X,
  HUD_CENTER_Y,
  HUD_COLORS,
  SKEW_DEG,
  STATE1_TIMING,
} from "./layout";

interface DaggerStabProps {
  daggerSrc: string;
  accentPrimary: string;
  accentSecondary: string;
}

const DAGGER_RENDER_WIDTH = 330;
const DAGGER_RENDER_HEIGHT = 440;
// dagger.png top padding is ~60/2304 of image height; pivoting at (50%, TIP_TOP_INSET) pins the blade tip at (tipX, tipY).
const TIP_TOP_INSET = 11.5;

const computeDaggerPose = (f: number) => {
  const clamped = Math.max(0, f);
  const entryProgress = interpolate(
    clamped,
    [STATE1_TIMING.daggerStart, STATE1_TIMING.daggerImpact],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.18, 0.9, 0.22, 1),
    },
  );

  let y = interpolate(entryProgress, [0, 1], [-260, HUD_CENTER_Y]);
  let sy = 1;

  if (
    clamped > STATE1_TIMING.daggerImpact &&
    clamped <= STATE1_TIMING.daggerOvershoot
  ) {
    const overshootProgress = interpolate(
      clamped,
      [STATE1_TIMING.daggerImpact, STATE1_TIMING.daggerOvershoot],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      },
    );
    y = interpolate(overshootProgress, [0, 1], [HUD_CENTER_Y, 588]);
    sy = interpolate(overshootProgress, [0, 1], [1, 1.08]);
  } else if (clamped > STATE1_TIMING.daggerOvershoot) {
    const recoilProgress = interpolate(
      clamped,
      [STATE1_TIMING.daggerOvershoot, STATE1_TIMING.daggerRecoil],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.quad),
      },
    );
    y = interpolate(recoilProgress, [0, 1], [588, 556]);
    sy = interpolate(recoilProgress, [0, 1], [1.08, 1]);
  }

  const x =
    clamped <= STATE1_TIMING.daggerImpact
      ? HUD_CENTER_X -
        (1 - entryProgress) * 155 +
        Math.sin(entryProgress * Math.PI) * 38
      : HUD_CENTER_X;

  const tilt =
    clamped <= STATE1_TIMING.daggerImpact
      ? interpolate(entryProgress, [0, 1], [28, 14])
      : 14;

  return { tipX: x, tipY: y, tiltDeg: tilt, scaleY: sy };
};

export const DaggerStab: React.FC<DaggerStabProps> = ({
  daggerSrc,
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();

  const impact = STATE1_TIMING.daggerImpact;
  const fadeStart = STATE1_TIMING.daggerFadeStart;
  const daggerEnd = STATE1_TIMING.daggerEnd;

  const pose = useMemo(() => computeDaggerPose(frame), [frame]);
  const shake = getImpactShake(frame, impact, 9, 6);

  const opacity = interpolate(frame, [fadeStart, daggerEnd], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const splitPx = interpolate(
    frame,
    [fadeStart, fadeStart + 4, daggerEnd],
    [0, 3.2, 2.2],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Tight optical star core + skewed shockwave ellipse + sharp anamorphic horizontal flare.
  const coreOpacity = interpolate(
    frame,
    [impact - 1, impact + 1, impact + 8, fadeStart - 2],
    [0, 1, 0.55, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const coreScale = interpolate(
    frame,
    [impact - 1, impact + 3, impact + 12],
    [0.2, 1.15, 0.55],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );

  const ringProgress = interpolate(frame, [impact, impact + 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ringOpacity = interpolate(
    frame,
    [impact, impact + 2, impact + 16],
    [0, 0.95, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const ringWidth = interpolate(ringProgress, [0, 1], [48, 540]);
  const ringHeight = interpolate(ringProgress, [0, 1], [14, 118]);

  const flareOpacity = interpolate(
    frame,
    [impact - 1, impact + 1, fadeStart + 3, daggerEnd - 1],
    [0, 1, 0.72, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const flareWidth = interpolate(
    frame,
    [impact, impact + 8, STATE1_TIMING.bannerStart, daggerEnd],
    [70, 1080, 1280, 820],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const flareHeight = interpolate(
    frame,
    [impact, impact + 3, fadeStart + 4, daggerEnd],
    [10, 7, 3.5, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const resolvedSrc = resolveRemotionAsset(daggerSrc, "/remotion/player.png");
  const pivotTop = pose.tipY - TIP_TOP_INSET;
  const pivotLeft = pose.tipX - DAGGER_RENDER_WIDTH / 2;
  const splitActive = frame >= fadeStart;

  // Deterministic velocity afterimages trailing behind the downward stab.
  const trailOffsets =
    frame >= 1 && frame <= impact + 1
      ? [
          { delta: 1.4, opacity: 0.36 },
          { delta: 2.8, opacity: 0.2 },
          { delta: 4.2, opacity: 0.09 },
        ]
      : [];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        transform: `translate(${shake.x}px, ${shake.y}px)`,
      }}
    >
      {/* Inline SVG color-matrix filters preserve PNG alpha while isolating RGB split and crimson ghost trails. */}
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden>
        <defs>
          <filter id="dagger-split-red">
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0.28  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="dagger-split-cyan">
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0.18  0 0 1 0 0.28  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Directional speed afterimages during descent */}
      {trailOffsets.map((trail, idx) => {
        const ghost = computeDaggerPose(frame - trail.delta);
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: ghost.tipX - DAGGER_RENDER_WIDTH / 2,
              top: ghost.tipY - TIP_TOP_INSET,
              width: DAGGER_RENDER_WIDTH,
              height: DAGGER_RENDER_HEIGHT,
              opacity: trail.opacity,
              transformOrigin: `50% ${TIP_TOP_INSET}px`,
            }}
          >
            <Img
              src={resolvedSrc}
              style={{
                width: DAGGER_RENDER_WIDTH,
                height: DAGGER_RENDER_HEIGHT,
                objectFit: "contain",
                filter: "url(#dagger-split-red) blur(1.5px)",
                transformOrigin: `50% ${TIP_TOP_INSET}px`,
                transform: `rotate(${180 + ghost.tiltDeg}deg)`,
              }}
            />
          </div>
        );
      })}

      {/* Optical impact shockwave, anamorphic lens flare, and crisp vector sparks */}
      {frame >= impact - 1 ? (
        <>
          {/* Skewed kinetic shockwave ellipse expanding on impact line */}
          {ringOpacity > 0 ? (
            <div
              style={{
                position: "absolute",
                left: HUD_CENTER_X - ringWidth / 2,
                top: HUD_CENTER_Y - ringHeight / 2,
                width: ringWidth,
                height: ringHeight,
                borderRadius: "50%",
                opacity: ringOpacity,
                border: `${interpolate(ringProgress, [0, 1], [4, 1])}px solid ${accentSecondary}`,
                boxShadow: `0 0 18px ${accentPrimary}, inset 0 0 12px ${accentPrimary}`,
                transform: `skewX(${SKEW_DEG}deg)`,
              }}
            />
          ) : null}

          {/* Tight optical star core + elliptical lens glow (avoids round orb look) */}
          {coreOpacity > 0 ? (
            <>
              <div
                style={{
                  position: "absolute",
                  left: HUD_CENTER_X - 190,
                  top: HUD_CENTER_Y - 36,
                  width: 380,
                  height: 72,
                  opacity: coreOpacity * 0.85,
                  transform: `scale(${coreScale})`,
                  background: `radial-gradient(closest-side, rgba(255, 210, 150, 0.72) 0%, rgba(255, 107, 0, 0.42) 32%, rgba(217, 4, 41, 0.14) 64%, rgba(217, 4, 41, 0) 100%)`,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: HUD_CENTER_X - 72,
                  top: HUD_CENTER_Y - 72,
                  width: 144,
                  height: 144,
                  opacity: coreOpacity,
                  transform: `scale(${coreScale})`,
                  background: `radial-gradient(closest-side, ${HUD_COLORS.white} 0%, rgba(255, 224, 175, 0.92) 14%, rgba(255, 107, 0, 0.65) 30%, rgba(217, 4, 41, 0.18) 52%, rgba(217, 4, 41, 0.03) 76%, rgba(217, 4, 41, 0) 100%)`,
                }}
              />
            </>
          ) : null}

          {/* Secondary vertical glint through blade impact */}
          {coreOpacity > 0 ? (
            <div
              style={{
                position: "absolute",
                left: HUD_CENTER_X - 3,
                top: HUD_CENTER_Y - 140,
                width: 6,
                height: 280,
                opacity: coreOpacity * 0.85,
                transform: `skewX(${SKEW_DEG}deg) scaleY(${coreScale})`,
                background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${HUD_COLORS.white} 50%, rgba(255,255,255,0) 100%)`,
                filter: `drop-shadow(0 0 8px ${accentSecondary})`,
              }}
            />
          ) : null}

          {/* Primary anamorphic horizontal trigger flare */}
          <div
            style={{
              position: "absolute",
              left: HUD_CENTER_X - flareWidth / 2,
              top: HUD_CENTER_Y - flareHeight * 1.4,
              width: flareWidth,
              height: flareHeight * 2.8,
              borderRadius: 999,
              opacity: flareOpacity * 0.65,
              background: `linear-gradient(90deg, rgba(217, 4, 41, 0) 0%, ${accentPrimary} 22%, ${accentSecondary} 50%, ${accentPrimary} 78%, rgba(217, 4, 41, 0) 100%)`,
              filter: "blur(5px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: HUD_CENTER_X - flareWidth / 2,
              top: HUD_CENTER_Y - flareHeight / 2,
              width: flareWidth,
              height: flareHeight,
              borderRadius: 999,
              opacity: flareOpacity,
              background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${accentPrimary} 14%, ${HUD_COLORS.white} 50%, ${accentSecondary} 86%, rgba(255,255,255,0) 100%)`,
              filter: `drop-shadow(0 0 10px ${accentPrimary})`,
            }}
          />

          <ImpactSparks
            frame={frame}
            startFrame={impact}
            duration={18}
            originX={HUD_CENTER_X}
            originY={HUD_CENTER_Y}
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </>
      ) : null}

      {/* Main dagger assembly */}
      <div
        style={{
          position: "absolute",
          left: pivotLeft,
          top: pivotTop,
          width: DAGGER_RENDER_WIDTH,
          height: DAGGER_RENDER_HEIGHT,
          opacity,
          transformOrigin: `50% ${TIP_TOP_INSET}px`,
          transform: `scaleY(${pose.scaleY})`,
          filter:
            "drop-shadow(0 18px 26px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 16px rgba(217, 4, 41, 0.45))",
        }}
      >
        {splitActive ? (
          <>
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: `translateX(${-splitPx}px)`,
                opacity: 0.78,
              }}
            >
              <Img
                src={resolvedSrc}
                style={{
                  width: DAGGER_RENDER_WIDTH,
                  height: DAGGER_RENDER_HEIGHT,
                  objectFit: "contain",
                  filter: "url(#dagger-split-red)",
                  transformOrigin: `50% ${TIP_TOP_INSET}px`,
                  transform: `rotate(${180 + pose.tiltDeg}deg)`,
                }}
              />
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: `translateX(${splitPx}px)`,
                opacity: 0.72,
              }}
            >
              <Img
                src={resolvedSrc}
                style={{
                  width: DAGGER_RENDER_WIDTH,
                  height: DAGGER_RENDER_HEIGHT,
                  objectFit: "contain",
                  filter: "url(#dagger-split-cyan)",
                  transformOrigin: `50% ${TIP_TOP_INSET}px`,
                  transform: `rotate(${180 + pose.tiltDeg}deg)`,
                }}
              />
            </div>
          </>
        ) : null}

        <Img
          src={resolvedSrc}
          style={{
            position: "absolute",
            inset: 0,
            width: DAGGER_RENDER_WIDTH,
            height: DAGGER_RENDER_HEIGHT,
            objectFit: "contain",
            transformOrigin: `50% ${TIP_TOP_INSET}px`,
            transform: `rotate(${180 + pose.tiltDeg}deg)`,
          }}
          hidden
        />
      </div>
    </div>
  );
};
