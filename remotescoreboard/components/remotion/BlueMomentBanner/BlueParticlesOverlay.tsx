import React, { useMemo } from "react";
import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import {
  BLUE_BANNER_HEIGHT,
  BLUE_BANNER_WIDTH,
  BLUE_STRIP_HEIGHT,
  BLUE_STRIP_TOP,
  BLUE_THEME_COLORS,
  BLUE_TIMING,
} from "./constants";

interface BlueParticlesOverlayProps {
  accentPrimary: string;
  accentSecondary: string;
  accentViolet: string;
  expandProgress: number;
  exitProgress: number;
}

interface CrystalDust {
  id: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  size: number;
  kind: "shard" | "needle" | "bokeh";
  angleDeg: number;
  phase: number;
  colorKey: "white" | "cyan" | "blue" | "violet";
}

interface BurstShard {
  id: number;
  side: "left" | "right";
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  gravity: number;
  size: number;
  rot0: number;
  spin: number;
  delay: number;
  life: number;
  colorKey: "white" | "cyan" | "violet";
}

interface OpticalGlintStar {
  id: number;
  x: number;
  y: number;
  radius: number;
  rayStretchX: number;
  phase: number;
  tint: "cyan" | "violet" | "white";
}

interface InwardSpeedNeedle {
  id: number;
  side: "left" | "right";
  y: number;
  tiltDeg: number;
  length: number;
  thickness: number;
  delay: number;
  colorKey: "white" | "cyan" | "violet";
}

const OpticalLensGlint: React.FC<{
  x: number;
  y: number;
  radius: number;
  rayStretchX: number;
  haloColor: string;
  coreTint: string;
  opacity: number;
  rotationDeg: number;
  gradId: string;
}> = ({
  x,
  y,
  radius,
  rayStretchX,
  haloColor,
  coreTint,
  opacity,
  rotationDeg,
  gradId,
}) => {
  if (opacity <= 0.02) return null;
  const rx = radius * rayStretchX;
  const ry = radius * 1.45;
  const diag = radius * 0.56;
  const core = radius * 0.24;

  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
      <circle cx={0} cy={0} r={radius * 1.55} fill={`url(#${gradId})`} opacity={0.78} />
      <g transform={`rotate(${rotationDeg.toFixed(1)})`}>
        <polygon
          points={`${-rx},0 0,${-core * 0.52} ${rx},0 0,${core * 0.52}`}
          fill={coreTint}
          opacity={0.92}
        />
        <polygon
          points={`0,${-ry} ${core * 0.52},0 0,${ry} ${-core * 0.52},0`}
          fill={coreTint}
          opacity={0.9}
        />
        <polygon
          points={`${-diag},${-diag} ${core * 0.28},${-core * 0.28} ${diag},${diag} ${-core * 0.28},${core * 0.28}`}
          fill={haloColor}
          opacity={0.65}
        />
        <polygon
          points={`${diag},${-diag} ${core * 0.28},${core * 0.28} ${-diag},${diag} ${-core * 0.28},${-core * 0.28}`}
          fill={haloColor}
          opacity={0.65}
        />
        <polygon
          points={`0,${-core * 1.5} ${core * 1.5},0 0,${core * 1.5} ${-core * 1.5},0`}
          fill="#FFFFFF"
        />
      </g>
    </g>
  );
};

export const BlueParticlesOverlay: React.FC<BlueParticlesOverlayProps> = ({
  accentPrimary,
  accentSecondary,
  accentViolet,
  expandProgress,
  exitProgress,
}) => {
  const frame = useCurrentFrame();

  const crystalDust = useMemo<CrystalDust[]>(() => {
    return Array.from({ length: 48 }, (_, i) => {
      const rollCol = random(`cd-col-${i}`);
      const rollKind = random(`cd-k-${i}`);
      return {
        id: i,
        baseX: 25 + random(`cd-x-${i}`) * (BLUE_BANNER_WIDTH - 50),
        baseY: BLUE_STRIP_TOP - 55 + random(`cd-y-${i}`) * (BLUE_STRIP_HEIGHT + 110),
        vx: (random(`cd-vx-${i}`) - 0.5) * 0.8,
        vy: -0.22 - random(`cd-vy-${i}`) * 0.48,
        size: 3.5 + random(`cd-sz-${i}`) * 8.2,
        kind: rollKind < 0.45 ? "shard" : rollKind < 0.78 ? "needle" : "bokeh",
        angleDeg: -38 + random(`cd-ang-${i}`) * 76,
        phase: random(`cd-ph-${i}`) * Math.PI * 2,
        colorKey:
          rollCol < 0.42
            ? "white"
            : rollCol < 0.74
              ? "cyan"
              : rollCol < 0.89
                ? "blue"
                : "violet",
      };
    });
  }, []);

  const burstShards = useMemo<BurstShard[]>(() => {
    return Array.from({ length: 24 }, (_, i) => {
      const side: "left" | "right" = i % 2 === 0 ? "left" : "right";
      const dir = side === "left" ? -1 : 1;
      const roll = random(`bs-c-${i}`);
      return {
        id: i,
        side,
        startX: BLUE_BANNER_WIDTH / 2 + dir * (40 + random(`bs-x-${i}`) * 140),
        startY: BLUE_STRIP_TOP + 90 + random(`bs-y-${i}`) * (BLUE_STRIP_HEIGHT - 180),
        dx: dir * (280 + random(`bs-dx-${i}`) * 580),
        dy: (random(`bs-dy-${i}`) - 0.56) * 260,
        gravity: 34 + random(`bs-g-${i}`) * 46,
        size: 6 + random(`bs-s-${i}`) * 11,
        rot0: random(`bs-r0-${i}`) * 360,
        spin: (random(`bs-sp-${i}`) - 0.5) * 240,
        delay: Math.floor(random(`bs-d-${i}`) * 8),
        life: 32 + Math.floor(random(`bs-l-${i}`) * 22),
        colorKey: roll < 0.45 ? "white" : roll < 0.82 ? "cyan" : "violet",
      };
    });
  }, []);

  const opticalGlints = useMemo<OpticalGlintStar[]>(() => {
    return [
      { id: 0, x: 88, y: BLUE_STRIP_TOP + 188, radius: 22, rayStretchX: 2.35, phase: 0.4, tint: "cyan" },
      { id: 1, x: 1812, y: BLUE_STRIP_TOP + 148, radius: 26, rayStretchX: 2.55, phase: 1.6, tint: "cyan" },
      { id: 2, x: 1858, y: BLUE_STRIP_TOP + 372, radius: 24, rayStretchX: 2.1, phase: 2.8, tint: "violet" },
      { id: 3, x: 252, y: BLUE_STRIP_TOP + 44, radius: 18, rayStretchX: 2.2, phase: 3.9, tint: "white" },
      { id: 4, x: 1478, y: BLUE_STRIP_TOP + 38, radius: 21, rayStretchX: 2.4, phase: 4.8, tint: "white" },
      { id: 5, x: 525, y: BLUE_STRIP_TOP - 28, radius: 17, rayStretchX: 2.0, phase: 1.1, tint: "cyan" },
      { id: 6, x: 1412, y: BLUE_STRIP_TOP - 36, radius: 19, rayStretchX: 2.2, phase: 2.2, tint: "violet" },
      { id: 7, x: 642, y: BLUE_STRIP_TOP + 454, radius: 16, rayStretchX: 2.1, phase: 5.4, tint: "white" },
    ];
  }, []);

  const inwardNeedles = useMemo<InwardSpeedNeedle[]>(() => {
    return Array.from({ length: 16 }, (_, i) => {
      const side: "left" | "right" = i % 2 === 0 ? "left" : "right";
      const roll = random(`in-c-${i}`);
      return {
        id: i,
        side,
        y: BLUE_STRIP_TOP + 40 + random(`in-y-${i}`) * (BLUE_STRIP_HEIGHT - 80),
        tiltDeg: (random(`in-t-${i}`) - 0.5) * 18,
        length: 120 + random(`in-l-${i}`) * 240,
        thickness: 1.6 + random(`in-th-${i}`) * 2.4,
        delay: Math.floor(random(`in-d-${i}`) * 14),
        colorKey: roll < 0.5 ? "white" : roll < 0.82 ? "cyan" : "violet",
      };
    });
  }, []);

  const resolveColor = (key: "white" | "cyan" | "blue" | "violet"): string => {
    if (key === "white") return BLUE_THEME_COLORS.iceWhite;
    if (key === "cyan") return accentSecondary;
    if (key === "blue") return accentPrimary;
    return accentViolet;
  };

  const ambientVisibility =
    interpolate(expandProgress, [0.22, 0.85], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    }) *
    interpolate(exitProgress, [0, 0.68], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
      }}
    >
      <svg
        width={BLUE_BANNER_WIDTH}
        height={BLUE_BANNER_HEIGHT}
        viewBox={`0 0 ${BLUE_BANNER_WIDTH} ${BLUE_BANNER_HEIGHT}`}
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <radialGradient id="glintHaloCyan" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="25%" stopColor="#BAE6FD" stopOpacity="0.82" />
            <stop offset="58%" stopColor={accentSecondary} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentPrimary} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="glintHaloViolet" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="26%" stopColor="#DDD6FE" stopOpacity="0.82" />
            <stop offset="58%" stopColor={accentViolet} stopOpacity="0.36" />
            <stop offset="100%" stopColor={accentViolet} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="glintHaloWhite" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="30%" stopColor="#E0F7FF" stopOpacity="0.72" />
            <stop offset="68%" stopColor={accentSecondary} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cryoMistCyan" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.38" />
            <stop offset="36%" stopColor={accentSecondary} stopOpacity="0.22" />
            <stop offset="72%" stopColor={accentPrimary} stopOpacity="0.08" />
            <stop offset="100%" stopColor={accentPrimary} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cryoMistViolet" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.3" />
            <stop offset="40%" stopColor={accentViolet} stopOpacity="0.18" />
            <stop offset="76%" stopColor={accentPrimary} stopOpacity="0.06" />
            <stop offset="100%" stopColor={accentViolet} stopOpacity="0" />
          </radialGradient>
          <filter id="mistSoftBlur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="26" />
          </filter>
        </defs>

        {frame >= BLUE_TIMING.expandStart && frame <= BLUE_TIMING.spikesPierceEnd + 18 ? (
          <g>
            {inwardNeedles.map((n) => {
              const startF = BLUE_TIMING.spikesPierceStart - 2 + n.delay;
              const age = frame - startF;
              if (age < 0 || age > 22) return null;
              const p = age / 22;
              const easeP = Easing.bezier(0.16, 1, 0.3, 1)(p);
              const op = interpolate(p, [0, 0.16, 0.65, 1], [0, 0.92, 0.68, 0]);
              const xStart =
                n.side === "left"
                  ? -120 + easeP * 640
                  : BLUE_BANNER_WIDTH + 120 - easeP * 640;
              const dir = n.side === "left" ? 1 : -1;
              const rad = (n.tiltDeg * Math.PI) / 180;
              const xEnd = xStart + dir * Math.cos(rad) * n.length;
              const yEnd = n.y + Math.sin(rad) * n.length;
              return (
                <line
                  key={`isn-${n.id}`}
                  x1={xStart}
                  y1={n.y}
                  x2={xEnd}
                  y2={yEnd}
                  stroke={resolveColor(n.colorKey)}
                  strokeWidth={n.thickness}
                  strokeLinecap="round"
                  opacity={op}
                />
              );
            })}
          </g>
        ) : null}

        {frame >= BLUE_TIMING.expandStart && frame <= BLUE_TIMING.expandStart + 68 ? (
          <g>
            {burstShards.map((b) => {
              const age = frame - (BLUE_TIMING.expandStart + b.delay);
              if (age < 0 || age > b.life) return null;
              const p = age / b.life;
              const travel = Easing.bezier(0.12, 0.92, 0.24, 1)(p);
              const bx = b.startX + b.dx * travel;
              const by = b.startY + b.dy * travel + b.gravity * p * p;
              const rot = b.rot0 + b.spin * travel;
              const op = interpolate(p, [0, 0.12, 0.68, 1], [0, 0.95, 0.78, 0]);
              const sc = interpolate(p, [0, 0.18, 1], [0.4, 1.0, 0.25]);
              const s = b.size * sc;
              return (
                <polygon
                  key={`bs-${b.id}`}
                  points={`0,${-s * 1.4} ${s * 0.45},0 0,${s * 1.4} ${-s * 0.45},0`}
                  fill={resolveColor(b.colorKey)}
                  stroke="#FFFFFF"
                  strokeWidth="0.7"
                  opacity={op}
                  transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                />
              );
            })}
          </g>
        ) : null}

        {ambientVisibility > 0.01 ? (
          <g opacity={ambientVisibility}>
            <g filter="url(#mistSoftBlur)">
              {[
                { id: "m0", bx: 260, by: BLUE_STRIP_TOP + 345, rx: 330, ry: 112, spd: 0.65, sink: 0.18, grad: "cryoMistCyan", ph: 0.2 },
                { id: "m1", bx: 740, by: BLUE_STRIP_TOP + 125, rx: 285, ry: 92, spd: -0.52, sink: 0.12, grad: "cryoMistViolet", ph: 1.5 },
                { id: "m2", bx: 1210, by: BLUE_STRIP_TOP + 375, rx: 345, ry: 108, spd: 0.58, sink: 0.16, grad: "cryoMistCyan", ph: 2.8 },
                { id: "m3", bx: 1640, by: BLUE_STRIP_TOP + 170, rx: 305, ry: 112, spd: -0.6, sink: 0.14, grad: "cryoMistViolet", ph: 4.1 },
                { id: "m4", bx: 960, by: BLUE_STRIP_TOP + 315, rx: 420, ry: 132, spd: 0.32, sink: 0.2, grad: "cryoMistCyan", ph: 5.2 },
              ].map((m) => {
                const elapsed = Math.max(0, frame - BLUE_TIMING.expandStart);
                const mx = m.bx + Math.sin(elapsed * 0.016 + m.ph) * 80 + elapsed * m.spd * 0.38;
                const my = m.by + Math.cos(elapsed * 0.02 + m.ph) * 22 + Math.min(34, elapsed * m.sink);
                const mop = 0.52 + 0.28 * Math.sin(elapsed * 0.032 + m.ph);
                return (
                  <ellipse
                    key={m.id}
                    cx={mx}
                    cy={my}
                    rx={m.rx}
                    ry={m.ry}
                    fill={`url(#${m.grad})`}
                    opacity={mop}
                  />
                );
              })}
            </g>

            {crystalDust.map((p) => {
              const elapsed = Math.max(0, frame - BLUE_TIMING.expandStart);
              const px =
                ((p.baseX + p.vx * elapsed + Math.sin(elapsed * 0.034 + p.phase) * 16) %
                  BLUE_BANNER_WIDTH +
                  BLUE_BANNER_WIDTH) %
                BLUE_BANNER_WIDTH;
              const bandH = BLUE_STRIP_HEIGHT + 110;
              const bandTop = BLUE_STRIP_TOP - 55;
              const py =
                bandTop +
                (((p.baseY - bandTop + p.vy * elapsed) % bandH) + bandH) % bandH;
              const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(elapsed * 0.075 + p.phase));
              const col = resolveColor(p.colorKey);
              const rot = p.angleDeg + Math.sin(elapsed * 0.028 + p.phase) * 16;

              if (p.kind === "shard") {
                const s = p.size;
                return (
                  <polygon
                    key={`cd-${p.id}`}
                    points={`0,${-s * 1.15} ${s * 0.52},0 0,${s * 1.15} ${-s * 0.52},0`}
                    fill={col}
                    stroke="#FFFFFF"
                    strokeWidth="0.6"
                    opacity={pulse * 0.86}
                    transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                  />
                );
              }
              if (p.kind === "needle") {
                const s = p.size * 2.1;
                return (
                  <polygon
                    key={`cd-${p.id}`}
                    points={`${-s},0 0,${-1.4} ${s},0 0,${1.4}`}
                    fill={col}
                    opacity={pulse * 0.8}
                    transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                  />
                );
              }
              return (
                <circle
                  key={`cd-${p.id}`}
                  cx={px}
                  cy={py}
                  r={p.size * 0.48}
                  fill={col}
                  opacity={pulse * 0.62}
                />
              );
            })}

            {opticalGlints.map((s) => {
              const cycle = ((frame * 0.028 + s.phase) % (Math.PI * 2)) / (Math.PI * 2);
              const sparkleEnv =
                cycle < 0.15
                  ? Easing.out(Easing.cubic)(cycle / 0.15)
                  : cycle < 0.72
                    ? 1.0 - (cycle - 0.15) * 0.18
                    : Easing.in(Easing.cubic)(Math.max(0, 1 - (cycle - 0.72) / 0.28));
              const vis = 0.28 + 0.72 * sparkleEnv;
              const rot = Math.sin(frame * 0.032 + s.phase) * 8;
              const gradId =
                s.tint === "violet"
                  ? "glintHaloViolet"
                  : s.tint === "white"
                    ? "glintHaloWhite"
                    : "glintHaloCyan";
              const haloCol =
                s.tint === "violet"
                  ? accentViolet
                  : s.tint === "white"
                    ? "#E0F7FF"
                    : accentSecondary;
              return (
                <OpticalLensGlint
                  key={`og-${s.id}`}
                  x={s.x}
                  y={s.y}
                  radius={s.radius * (0.72 + 0.36 * vis)}
                  rayStretchX={s.rayStretchX}
                  haloColor={haloCol}
                  coreTint="#FFFFFF"
                  opacity={vis * 0.96}
                  rotationDeg={rot}
                  gradId={gradId}
                />
              );
            })}
          </g>
        ) : null}
      </svg>
    </div>
  );
};
