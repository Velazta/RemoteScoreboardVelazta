import React from "react";
import { Easing, interpolate } from "remotion";
import { HUD_COLORS, SKEW_DEG } from "./layout";

interface SparkSeed {
  angleDeg: number;
  distance: number;
  length: number;
  thickness: number;
  delay: number;
  color: "white" | "orange" | "crimson";
}

const IMPACT_SPARKS: readonly SparkSeed[] = [
  { angleDeg: -162, distance: 260, length: 42, thickness: 3, delay: 0, color: "white" },
  { angleDeg: -148, distance: 310, length: 56, thickness: 2.5, delay: 1, color: "orange" },
  { angleDeg: -132, distance: 220, length: 30, thickness: 3, delay: 0, color: "crimson" },
  { angleDeg: -32, distance: 290, length: 48, thickness: 3, delay: 0, color: "white" },
  { angleDeg: -18, distance: 340, length: 62, thickness: 2.5, delay: 1, color: "orange" },
  { angleDeg: 14, distance: 280, length: 44, thickness: 2.5, delay: 1, color: "crimson" },
  { angleDeg: 34, distance: 230, length: 34, thickness: 3, delay: 2, color: "orange" },
  { angleDeg: 152, distance: 250, length: 38, thickness: 2.5, delay: 1, color: "crimson" },
  { angleDeg: 168, distance: 320, length: 54, thickness: 3, delay: 0, color: "white" },
  { angleDeg: -8, distance: 380, length: 68, thickness: 2, delay: 2, color: "white" },
];

interface ImpactSparksProps {
  frame: number;
  startFrame: number;
  duration: number;
  originX: number;
  originY: number;
  accentPrimary: string;
  accentSecondary: string;
}

export const ImpactSparks: React.FC<ImpactSparksProps> = ({
  frame,
  startFrame,
  duration,
  originX,
  originY,
  accentPrimary,
  accentSecondary,
}) => {
  if (frame < startFrame || frame > startFrame + duration + 3) {
    return null;
  }

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      {IMPACT_SPARKS.map((spark, index) => {
        const local = frame - (startFrame + spark.delay);
        if (local < 0 || local > duration) {
          return null;
        }
        const progress = interpolate(local, [0, duration], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const dist = interpolate(progress, [0, 1], [18, spark.distance]);
        const rad = (spark.angleDeg * Math.PI) / 180;
        const x = originX + Math.cos(rad) * dist;
        const y = originY + Math.sin(rad) * dist;
        const scaleX = interpolate(progress, [0, 0.25, 1], [0.4, 1.15, 0.15]);
        const opacity = interpolate(progress, [0, 0.15, 0.7, 1], [0, 1, 0.85, 0]);
        const fill =
          spark.color === "white"
            ? HUD_COLORS.white
            : spark.color === "orange"
              ? accentSecondary
              : accentPrimary;

        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: x - spark.length / 2,
              top: y - spark.thickness / 2,
              width: spark.length,
              height: spark.thickness,
              opacity,
              backgroundColor: fill,
              transform: `rotate(${spark.angleDeg}deg) scaleX(${scaleX})`,
              boxShadow: `0 0 8px ${fill}`,
            }}
          />
        );
      })}
    </div>
  );
};

interface EnergyWispsProps {
  width: number;
  height: number;
  progress: number;
  accentPrimary: string;
  accentSecondary: string;
  opacity: number;
}

export const EnergyWisps: React.FC<EnergyWispsProps> = ({
  width,
  height,
  progress,
  accentPrimary,
  accentSecondary,
  opacity,
}) => {
  if (opacity <= 0.01) {
    return null;
  }

  const strokeDashOffset1 = interpolate(progress, [0, 1], [920, -480]);
  const strokeDashOffset2 = interpolate(progress, [0, 1], [760, -560]);

  return (
    <svg
      width={width + 180}
      height={height + 160}
      viewBox={`0 0 ${width + 180} ${height + 160}`}
      style={{
        position: "absolute",
        left: -90,
        top: -80,
        pointerEvents: "none",
        opacity,
        overflow: "visible",
      }}
      aria-hidden
    >
      <defs>
        <linearGradient id="hud-wisp-crimson" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={accentPrimary} stopOpacity="0" />
          <stop offset="40%" stopColor={accentPrimary} stopOpacity="0.95" />
          <stop offset="72%" stopColor={HUD_COLORS.white} stopOpacity="0.95" />
          <stop offset="100%" stopColor={accentSecondary} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hud-wisp-orange" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={accentSecondary} stopOpacity="0" />
          <stop offset="50%" stopColor={accentSecondary} stopOpacity="0.9" />
          <stop offset="85%" stopColor={HUD_COLORS.white} stopOpacity="0.85" />
          <stop offset="100%" stopColor={HUD_COLORS.white} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Upper sweeping crimson-white kinetic ribbon */}
      <path
        d={`M 30 ${height + 64} C ${width * 0.28} ${height + 54}, ${width * 0.42} 28, ${width * 0.72} 42 C ${width * 0.88} 48, ${width + 50} 18, ${width + 140} 58`}
        fill="none"
        stroke="url(#hud-wisp-crimson)"
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray="340 960"
        strokeDashoffset={strokeDashOffset1}
        style={{ filter: `drop-shadow(0 0 10px ${accentPrimary})` }}
      />

      {/* Lower counter-arcing orange highlight filament */}
      <path
        d={`M 10 ${height * 0.5 + 88} C ${width * 0.34} ${height + 92}, ${width * 0.64} ${height + 24}, ${width + 130} ${height * 0.4 + 42}`}
        fill="none"
        stroke="url(#hud-wisp-orange)"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeDasharray="240 900"
        strokeDashoffset={strokeDashOffset2}
        style={{ filter: `drop-shadow(0 0 8px ${accentSecondary})` }}
      />
    </svg>
  );
};

export const CARBON_MICRO_PATTERN =
  "repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.032) 0px, rgba(255, 255, 255, 0.032) 2px, transparent 2px, transparent 8px)";

export const TACTICAL_HAZARD_STRIP = (color: string) =>
  `repeating-linear-gradient(${SKEW_DEG - 32}deg, ${color} 0px, ${color} 6px, transparent 6px, transparent 12px)`;

// Deterministic damped camera micro-shake for blade impact and lock-in hits.
export const getImpactShake = (
  frame: number,
  impactFrame: number,
  duration = 9,
  amplitude = 5,
): { x: number; y: number } => {
  const local = frame - impactFrame;
  if (local < 0 || local > duration) {
    return { x: 0, y: 0 };
  }
  const decay = Math.pow(1 - local / duration, 1.8);
  const x = Math.sin(local * 2.9) * amplitude * decay;
  const y = Math.cos(local * 3.7) * amplitude * 0.85 * decay;
  return { x, y };
};
