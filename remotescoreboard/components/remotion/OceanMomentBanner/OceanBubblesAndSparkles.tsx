import React, { useMemo } from "react";
import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import {
  OCEAN_CARD_HEIGHT,
  OCEAN_CARD_WIDTH,
  OCEAN_THEME_COLORS,
  OCEAN_TIMING,
} from "./constants";

interface OceanBubblesAndSparklesProps {
  ribbonYellow: string;
}

interface AmbientBubble {
  id: number;
  x: number;
  y0: number;
  r: number;
  speed: number;
  wobbleAmp: number;
  wobbleFreq: number;
  phase: number;
  opacity: number;
  tier: "bokeh" | "hero" | "micro";
}

interface SplashDroplet {
  id: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  r: number;
  delay: number;
  life: number;
  isSpark: boolean;
}

interface AuraMote {
  id: number;
  x: number;
  y0: number;
  r: number;
  speed: number;
  driftAmp: number;
  phase: number;
  isGold: boolean;
}

const RealisticBubble: React.FC<{
  x: number;
  y: number;
  r: number;
  opacity: number;
  squishX: number;
  squishY: number;
  isMicro: boolean;
}> = ({ x, y, r, opacity, squishX, squishY, isMicro }) => {
  if (isMicro) {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity={opacity}>
        <circle cx={0} cy={0} r={r} fill="url(#microBubbleGrad)" stroke="#FFFFFF" strokeWidth="0.9" />
        <circle cx={-r * 0.34} cy={-r * 0.34} r={r * 0.28} fill="#FFFFFF" />
      </g>
    );
  }

  const c1x = (-r * 0.56).toFixed(1);
  const c1y = (-r * 0.14).toFixed(1);
  const c2x = (-r * 0.14).toFixed(1);
  const c2y = (-r * 0.58).toFixed(1);
  const b1x = (r * 0.18).toFixed(1);
  const b1y = (r * 0.68).toFixed(1);
  const b2x = (r * 0.66).toFixed(1);
  const b2y = (r * 0.22).toFixed(1);

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${squishX.toFixed(3)}, ${squishY.toFixed(3)})`}
      opacity={opacity}
    >
      <circle cx={0} cy={0} r={r} fill="url(#bubbleFresnelBody)" />
      <circle
        cx={0}
        cy={0}
        r={r * 0.98}
        fill="none"
        stroke="url(#bubbleIridescentRim)"
        strokeWidth={Math.max(1.4, r * 0.085)}
      />
      <path
        d={`M ${c1x} ${c1y} A ${(r * 0.62).toFixed(1)} ${(r * 0.62).toFixed(1)} 0 0 1 ${c2x} ${c2y}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={Math.max(2.2, r * 0.14)}
        strokeLinecap="round"
        opacity="0.95"
      />
      <circle
        cx={-r * 0.44}
        cy={-r * 0.44}
        r={Math.max(1.4, r * 0.11)}
        fill="#FFFFFF"
        opacity="0.96"
      />
      <circle
        cx={-r * 0.22}
        cy={-r * 0.62}
        r={Math.max(1.0, r * 0.065)}
        fill="#FFFFFF"
        opacity="0.88"
      />
      <path
        d={`M ${b1x} ${b1y} A ${(r * 0.72).toFixed(1)} ${(r * 0.72).toFixed(1)} 0 0 0 ${b2x} ${b2y}`}
        fill="none"
        stroke="#B8F6FF"
        strokeWidth={Math.max(1.6, r * 0.095)}
        strokeLinecap="round"
        opacity="0.72"
      />
    </g>
  );
};

const ModeledStarSparkle: React.FC<{
  x: number;
  y: number;
  size: number;
  variant: "gold" | "white";
  opacity: number;
  rotationDeg: number;
}> = ({ x, y, size, variant, opacity, rotationDeg }) => {
  if (opacity <= 0.02 || size <= 1) return null;

  const rx = size * 0.96;
  const ry = size * 1.26;
  const k = size * 0.115;

  const fullPath = `M 0 ${-ry} Q ${k * 0.8} ${-k * 0.9} ${rx} 0 Q ${k * 0.8} ${k * 0.9} 0 ${ry} Q ${-k * 0.8} ${k * 0.9} ${-rx} 0 Q ${-k * 0.8} ${-k * 0.9} 0 ${-ry} Z`;
  const facetTopLeft = `M 0 ${-ry} L 0 0 L ${-rx} 0 Q ${-k * 0.8} ${-k * 0.9} 0 ${-ry} Z`;
  const facetBotRight = `M ${rx} 0 Q ${k * 0.8} ${k * 0.9} 0 ${ry} L 0 0 Z`;

  const mainFill = variant === "gold" ? "url(#starGoldBody)" : "url(#starWhiteBody)";
  const brightFacet = variant === "gold" ? "#FFFCC2" : "#FFFFFF";
  const shadowFacet = variant === "gold" ? "#F5A600" : "#9EE4FF";
  const haloId = variant === "gold" ? "url(#starHaloGold)" : "url(#starHaloWhite)";

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rotationDeg.toFixed(1)})`}
      opacity={opacity}
    >
      <circle cx={0} cy={0} r={size * 1.35} fill={haloId} opacity={0.62} />

      <g transform="translate(0, 3)">
        <path
          d={fullPath}
          fill={OCEAN_THEME_COLORS.textStrokeDeep}
          stroke={OCEAN_THEME_COLORS.textStrokeDeep}
          strokeWidth={Math.max(4, size * 0.19)}
          strokeLinejoin="round"
          opacity="0.88"
        />
      </g>

      <path
        d={fullPath}
        fill={mainFill}
        stroke={OCEAN_THEME_COLORS.textStroke}
        strokeWidth={Math.max(3.2, size * 0.15)}
        strokeLinejoin="round"
        paintOrder="stroke fill"
      />

      <path d={facetTopLeft} fill={brightFacet} opacity="0.86" />
      <path d={facetBotRight} fill={shadowFacet} opacity="0.52" />

      <line
        x1={0}
        y1={-ry * 0.86}
        x2={0}
        y2={ry * 0.86}
        stroke="#FFFFFF"
        strokeWidth={Math.max(1.2, size * 0.04)}
        opacity="0.72"
      />
      <line
        x1={-rx * 0.84}
        y1={0}
        x2={rx * 0.84}
        y2={0}
        stroke="#FFFFFF"
        strokeWidth={Math.max(1.2, size * 0.04)}
        opacity="0.72"
      />

      <polygon
        points={`0,${-k * 1.4} ${k * 1.4},0 0,${k * 1.4} ${-k * 1.4},0`}
        fill="#FFFFFF"
      />
    </g>
  );
};

export const OceanBubblesAndSparkles: React.FC<OceanBubblesAndSparklesProps> = ({
  ribbonYellow,
}) => {
  const frame = useCurrentFrame();

  const bubbles = useMemo<AmbientBubble[]>(() => {
    const out: AmbientBubble[] = [];
    for (let i = 0; i < 42; i++) {
      const tier: "bokeh" | "hero" | "micro" =
        i < 6 ? "bokeh" : i < 24 ? "hero" : "micro";
      out.push({
        id: i,
        x:
          tier === "bokeh"
            ? 240 + random(`ob2-x-${i}`) * (OCEAN_CARD_WIDTH - 280)
            : 180 + random(`ob2-x-${i}`) * (OCEAN_CARD_WIDTH - 220),
        y0: random(`ob2-y-${i}`) * (OCEAN_CARD_HEIGHT + 90),
        r:
          tier === "bokeh"
            ? 28 + random(`ob2-r-${i}`) * 24
            : tier === "hero"
              ? 12 + random(`ob2-r-${i}`) * 19
              : 3.5 + random(`ob2-r-${i}`) * 6,
        speed:
          tier === "bokeh"
            ? 1.45 + random(`ob2-sp-${i}`) * 1.15
            : tier === "hero"
              ? 0.95 + random(`ob2-sp-${i}`) * 1.3
              : 1.15 + random(`ob2-sp-${i}`) * 1.55,
        wobbleAmp: tier === "micro" ? 7 + random(`ob2-wa-${i}`) * 9 : 12 + random(`ob2-wa-${i}`) * 18,
        wobbleFreq: 0.032 + random(`ob2-wf-${i}`) * 0.04,
        phase: random(`ob2-ph-${i}`) * Math.PI * 2,
        opacity:
          tier === "bokeh"
            ? 0.28 + random(`ob2-op-${i}`) * 0.2
            : tier === "hero"
              ? 0.62 + random(`ob2-op-${i}`) * 0.28
              : 0.55 + random(`ob2-op-${i}`) * 0.35,
        tier,
      });
    }
    return out;
  }, []);

  const splashDroplets = useMemo<SplashDroplet[]>(() => {
    return Array.from({ length: 26 }, (_, i) => ({
      id: i,
      startX: 660 + random(`sd-x-${i}`) * 760,
      startY: 224 + (random(`sd-y-${i}`) - 0.5) * 120,
      dx: (random(`sd-dx-${i}`) - 0.5) * 340,
      dy: -90 - random(`sd-dy-${i}`) * 180,
      r: 5 + random(`sd-r-${i}`) * 13,
      delay: Math.floor(random(`sd-d-${i}`) * 9),
      life: 24 + Math.floor(random(`sd-l-${i}`) * 18),
      isSpark: i % 3 === 0,
    }));
  }, []);

  const auraMotes = useMemo<AuraMote[]>(() => {
    return Array.from({ length: 28 }, (_, i) => ({
      id: i,
      x: 110 + random(`am-x-${i}`) * (OCEAN_CARD_WIDTH - 180),
      y0: random(`am-y-${i}`) * (OCEAN_CARD_HEIGHT + 60),
      r: 3 + random(`am-r-${i}`) * 6.5,
      speed: 0.45 + random(`am-sp-${i}`) * 0.95,
      driftAmp: 12 + random(`am-da-${i}`) * 22,
      phase: random(`am-ph-${i}`) * Math.PI * 2,
      isGold: i % 3 === 0,
    }));
  }, []);

  const sparkleIntro = interpolate(
    frame,
    [OCEAN_TIMING.word1EnterStart + 6, OCEAN_TIMING.word1EnterStart + 22],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.9)),
    },
  );

  const swapPop = interpolate(
    frame,
    [
      OCEAN_TIMING.word2EnterStart,
      OCEAN_TIMING.word2EnterStart + 8,
      OCEAN_TIMING.word2EnterStart + 24,
    ],
    [1, 1.36, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );

  const sparkleRhythm = (offset: number) => {
    const cyc = ((frame * 0.032 + offset) % (Math.PI * 2)) / (Math.PI * 2);
    const env =
      cyc < 0.16
        ? Easing.out(Easing.cubic)(cyc / 0.16)
        : cyc < 0.72
          ? 1 - (cyc - 0.16) * 0.14
          : Easing.in(Easing.cubic)(Math.max(0, 1 - (cyc - 0.72) / 0.28));
    return 0.64 + 0.36 * env;
  };

  const renderBrokenSplashArcs = (triggerFrame: number, seedKey: string) => {
    const age = frame - triggerFrame;
    if (age < 0 || age > 30) return null;
    const p = age / 30;
    const easeP = Easing.bezier(0.14, 0.94, 0.26, 1)(p);
    const op = interpolate(p, [0, 0.12, 0.55, 1], [0, 0.92, 0.55, 0]);
    const r1 = 120 + easeP * 360;
    const r2 = 90 + easeP * 290;
    return (
      <g opacity={op} key={seedKey}>
        <path
          d={`M ${(1040 - r1).toFixed(1)} 220 A ${r1.toFixed(1)} ${(r1 * 0.44).toFixed(1)} -8 0 1 ${(1040 + r1 * 0.68).toFixed(1)} ${(220 - r1 * 0.32).toFixed(1)}`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={interpolate(p, [0, 1], [8, 1.5])}
          strokeLinecap="round"
          strokeDasharray="190 65 110 80"
          strokeDashoffset={easeP * -160}
        />
        <path
          d={`M ${(1055 + r2).toFixed(1)} 232 A ${r2.toFixed(1)} ${(r2 * 0.46).toFixed(1)} 10 0 1 ${(1055 - r2 * 0.58).toFixed(1)} ${(232 + r2 * 0.34).toFixed(1)}`}
          fill="none"
          stroke={ribbonYellow}
          strokeWidth={interpolate(p, [0, 1], [6, 1.2])}
          strokeLinecap="round"
          strokeDasharray="140 75 95 70"
          strokeDashoffset={easeP * 140}
          opacity="0.88"
        />
      </g>
    );
  };

  const renderSplashDroplets = (triggerFrame: number, keyPrefix: string) => {
    const baseAge = frame - triggerFrame;
    if (baseAge < 0 || baseAge > 56) return null;
    return (
      <g key={keyPrefix}>
        {splashDroplets.map((d) => {
          const age = frame - (triggerFrame + d.delay);
          if (age < 0 || age > d.life) return null;
          const p = age / d.life;
          const easeP = Easing.bezier(0.12, 0.94, 0.24, 1)(p);
          const x = d.startX + d.dx * easeP;
          const y = d.startY + d.dy * easeP + 26 * p * p;
          const op = interpolate(p, [0, 0.14, 0.68, 1], [0, 0.94, 0.72, 0]);
          const sc = interpolate(p, [0, 0.2, 1], [0.35, 1.05, 0.3]);

          if (d.isSpark) {
            const s = d.r * 1.15 * sc;
            return (
              <polygon
                key={`${keyPrefix}-${d.id}`}
                points={`0,${-s} ${s * 0.22},0 0,${s} ${-s * 0.22},0`}
                fill={d.id % 2 === 0 ? ribbonYellow : "#FFFFFF"}
                opacity={op}
                transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${(Math.atan2(d.dy, d.dx) * 180) / Math.PI + 90})`}
              />
            );
          }

          return (
            <RealisticBubble
              key={`${keyPrefix}-${d.id}`}
              x={x}
              y={y}
              r={d.r * sc}
              opacity={op}
              squishX={1 + Math.sin(p * Math.PI * 2) * 0.08}
              squishY={1 - Math.sin(p * Math.PI * 2) * 0.08}
              isMicro={d.r * sc < 7}
            />
          );
        })}
      </g>
    );
  };

  const renderBubbleTier = (tierFilter: "bokeh" | "hero" | "micro") =>
    bubbles
      .filter((b) => b.tier === tierFilter)
      .map((b) => {
        const spanH = OCEAN_CARD_HEIGHT + 120;
        const y = (((b.y0 - frame * b.speed) % spanH) + spanH) % spanH - 60;
        const x = b.x + Math.sin(frame * b.wobbleFreq + b.phase) * b.wobbleAmp;
        const sq = Math.sin(frame * 0.11 + b.phase) * 0.065;
        return (
          <RealisticBubble
            key={`ob2-${b.id}`}
            x={x}
            y={y}
            r={b.r}
            opacity={b.opacity}
            squishX={1 + sq}
            squishY={1 - sq}
            isMicro={b.tier === "micro"}
          />
        );
      });

  const pulseA = sparkleRhythm(0.3);
  const pulseB = sparkleRhythm(1.9);
  const pulseC = sparkleRhythm(3.5);
  const pulseD = sparkleRhythm(4.9);

  return (
    <svg
      width={OCEAN_CARD_WIDTH}
      height={OCEAN_CARD_HEIGHT}
      viewBox={`0 0 ${OCEAN_CARD_WIDTH} ${OCEAN_CARD_HEIGHT}`}
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 22,
        overflow: "hidden",
        pointerEvents: "none",
      }}
    >
      <defs>
        <radialGradient id="bubbleFresnelBody" cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="56%" stopColor="#8CEEFF" stopOpacity="0.1" />
          <stop offset="82%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="94%" stopColor="#E0FAFF" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.88" />
        </radialGradient>
        <linearGradient id="bubbleIridescentRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="32%" stopColor="#8EF6FF" stopOpacity="0.88" />
          <stop offset="68%" stopColor="#FFE875" stopOpacity="0.64" />
          <stop offset="100%" stopColor="#C4B5FD" stopOpacity="0.82" />
        </linearGradient>
        <radialGradient id="microBubbleGrad" cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#9CEFFF" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.78" />
        </radialGradient>
        <linearGradient id="starGoldBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF780" />
          <stop offset="52%" stopColor={ribbonYellow} />
          <stop offset="100%" stopColor="#FFA800" />
        </linearGradient>
        <linearGradient id="starWhiteBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="62%" stopColor="#ECFAFF" />
          <stop offset="100%" stopColor="#A6E8FF" />
        </linearGradient>
        <radialGradient id="starHaloGold" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF8A6" stopOpacity="0.95" />
          <stop offset="42%" stopColor={ribbonYellow} stopOpacity="0.45" />
          <stop offset="100%" stopColor={ribbonYellow} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="starHaloWhite" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="44%" stopColor="#9EF2FF" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lensGleamHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="30%" stopColor="#D6FAFF" stopOpacity="0.75" />
          <stop offset="68%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moteCyanHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="34%" stopColor="#8CF4FF" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="moteGoldHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="34%" stopColor="#FFF078" stopOpacity="0.82" />
          <stop offset="100%" stopColor={ribbonYellow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hydroAuraRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#8CF4FF" stopOpacity="0" />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.65" />
          <stop offset="68%" stopColor="#FFE600" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
        <filter id="bubbleBokehBlur" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
      </defs>

      <g opacity={0.55 + 0.25 * Math.sin(frame * 0.06)}>
        <path
          d={`M560,${260 + Math.sin(frame * 0.04) * 14} C760,${150 + Math.cos(frame * 0.045) * 18} 1180,${310 + Math.sin(frame * 0.05) * 16} 1540,${185 + Math.cos(frame * 0.04) * 14}`}
          fill="none"
          stroke="url(#hydroAuraRibbon)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="240 120 160 110"
          strokeDashoffset={-frame * 4.5}
        />
        <path
          d={`M580,${185 + Math.cos(frame * 0.038) * 12} C820,${305 + Math.sin(frame * 0.048) * 16} 1220,${135 + Math.cos(frame * 0.042) * 16} 1560,${255 + Math.sin(frame * 0.04) * 12}`}
          fill="none"
          stroke="url(#hydroAuraRibbon)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="180 140 120 100"
          strokeDashoffset={frame * 3.8}
          opacity="0.72"
        />
      </g>

      {auraMotes.map((m) => {
        const spanH = OCEAN_CARD_HEIGHT + 80;
        const y = (((m.y0 - frame * m.speed) % spanH) + spanH) % spanH - 40;
        const x = m.x + Math.sin(frame * 0.035 + m.phase) * m.driftAmp;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(frame * 0.09 + m.phase));
        return (
          <circle
            key={`am-${m.id}`}
            cx={x}
            cy={y}
            r={m.r * (0.75 + 0.35 * twinkle)}
            fill={m.isGold ? "url(#moteGoldHalo)" : "url(#moteCyanHalo)"}
            opacity={twinkle * 0.85}
          />
        );
      })}

      {renderBubbleTier("micro")}
      {renderBubbleTier("hero")}
      <g filter="url(#bubbleBokehBlur)">{renderBubbleTier("bokeh")}</g>

      {renderBrokenSplashArcs(OCEAN_TIMING.word1EnterStart, "arc-w1")}
      {renderBrokenSplashArcs(OCEAN_TIMING.word2EnterStart - 4, "arc-w2")}
      {renderSplashDroplets(OCEAN_TIMING.word1EnterStart, "drop-w1")}
      {renderSplashDroplets(OCEAN_TIMING.word2EnterStart - 2, "drop-w2")}

      {sparkleIntro > 0.01 ? (
        <g>
          <ModeledStarSparkle
            x={576}
            y={184}
            size={36 * sparkleIntro * pulseA * swapPop}
            variant="gold"
            opacity={0.98}
            rotationDeg={Math.sin(frame * 0.055) * 9}
          />
          <ModeledStarSparkle
            x={608}
            y={258}
            size={21 * sparkleIntro * pulseB * swapPop}
            variant="gold"
            opacity={0.96}
            rotationDeg={-Math.cos(frame * 0.065) * 11}
          />

          <ModeledStarSparkle
            x={1506}
            y={138}
            size={44 * sparkleIntro * pulseC * swapPop}
            variant="white"
            opacity={0.98}
            rotationDeg={-Math.sin(frame * 0.05) * 8}
          />
          <ModeledStarSparkle
            x={1538}
            y={230}
            size={28 * sparkleIntro * pulseD * swapPop}
            variant="white"
            opacity={0.96}
            rotationDeg={Math.cos(frame * 0.06) * 10}
          />

          <g
            transform={`translate(744, 326) scale(${(0.76 + 0.34 * pulseA) * sparkleIntro})`}
            opacity={0.95}
          >
            <circle cx={0} cy={0} r={34} fill="url(#lensGleamHalo)" />
            <polygon points="-76,0 0,-3.2 76,0 0,3.2" fill="#FFFFFF" />
            <polygon points="0,-36 2.8,0 0,36 -2.8,0" fill="#FFFFFF" />
            <polygon points="-18,-18 2,-2 18,18 -2,2" fill="#CCF8FF" opacity="0.72" />
            <polygon points="18,-18 2,2 -18,18 -2,-2" fill="#CCF8FF" opacity="0.72" />
          </g>

          <g
            transform={`translate(1352, 114) scale(${(0.78 + 0.32 * pulseC) * sparkleIntro})`}
            opacity={0.96}
          >
            <circle cx={0} cy={0} r={36} fill="url(#lensGleamHalo)" />
            <polygon points="-84,0 0,-3.2 84,0 0,3.2" fill="#FFFFFF" />
            <polygon points="0,-38 2.8,0 0,38 -2.8,0" fill="#FFFFFF" />
            <polygon points="-20,-20 2,-2 20,20 -2,2" fill="#CCF8FF" opacity="0.72" />
            <polygon points="20,-20 2,2 -20,20 -2,-2" fill="#CCF8FF" opacity="0.72" />
          </g>
        </g>
      ) : null}
    </svg>
  );
};
