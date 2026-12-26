import React from "react";
import { Easing, Img, interpolate, useCurrentFrame } from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import {
  OCEAN_CARD_HEIGHT,
  OCEAN_CARD_WIDTH,
  OCEAN_THEME_COLORS,
  OCEAN_TIMING,
} from "./constants";

interface OceanBackdropCardProps {
  backgroundImageSrc: string;
  backgroundImageOpacity: number;
  oceanPrimary: string;
  oceanBright: string;
  ribbonYellow: string;
}

const resolveAssetUrl = (src: string): string =>
  resolveRemotionAsset(src, "/remotion/player.png");

export const OceanBackdropCard: React.FC<OceanBackdropCardProps> = ({
  backgroundImageSrc,
  backgroundImageOpacity,
  oceanPrimary,
  oceanBright,
  ribbonYellow,
}) => {
  const frame = useCurrentFrame();

  const causticDrift = interpolate(frame, [0, 390], [-55, 85], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const causticPulse = 0.8 + 0.2 * Math.sin(frame * 0.055);
  const waveShiftA = Math.sin(frame * 0.045) * 34;
  const waveShiftB = Math.cos(frame * 0.038 + 1.2) * 28;
  const waveShiftC = Math.sin(frame * 0.052 + 2.5) * 22;
  const waveBobA = Math.cos(frame * 0.05) * 5;
  const waveBobB = Math.sin(frame * 0.044 + 0.9) * 4;
  const bgParallaxX = interpolate(frame, [0, 390], [-14, 18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const ribbonLeftDash = interpolate(frame, [4, 34], [1180, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const ribbonRightDash = interpolate(frame, [8, 38], [820, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const shimmer1 = interpolate(
    frame,
    [OCEAN_TIMING.shimmer1Start, OCEAN_TIMING.shimmer1End],
    [-26, 126],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const shimmer2 = interpolate(
    frame,
    [OCEAN_TIMING.shimmer2Start, OCEAN_TIMING.shimmer2End],
    [-26, 126],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const activeShimmer =
    frame >= OCEAN_TIMING.shimmer1Start && frame <= OCEAN_TIMING.shimmer1End
      ? shimmer1
      : frame >= OCEAN_TIMING.shimmer2Start && frame <= OCEAN_TIMING.shimmer2End
        ? shimmer2
        : null;

  const swapBloom = interpolate(
    frame,
    [
      OCEAN_TIMING.word2EnterStart - 4,
      OCEAN_TIMING.word2EnterStart + 4,
      OCEAN_TIMING.word2EnterStart + 24,
    ],
    [0, 0.42, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    },
  );

  const auraPulse = 0.72 + 0.28 * Math.sin(frame * 0.06);
  const leakX1 = 36 + Math.sin(frame * 0.025) * 6;
  const leakX2 = 74 + Math.cos(frame * 0.022) * 5;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        borderRadius: 22,
        overflow: "hidden",
        isolation: "isolate",
        background: `linear-gradient(118deg, ${OCEAN_THEME_COLORS.oceanDeep} 0%, ${oceanPrimary} 30%, ${oceanBright} 64%, #0B7DD1 100%)`,
        boxShadow:
          "inset 0 0 0 2.5px rgba(255, 255, 255, 0.58), inset 0 -24px 56px rgba(3, 38, 88, 0.54)",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 70% 96% at 62% 38%, rgba(255, 255, 255, 0.44) 0%, rgba(130, 236, 255, 0.22) 42%, rgba(4, 58, 124, 0.44) 100%)",
        }}
      />

      {backgroundImageSrc && backgroundImageOpacity > 0.005 ? (
        <div
          style={{
            position: "absolute",
            left: 520 + bgParallaxX,
            top: -92,
            width: 680,
            height: 640,
            opacity: backgroundImageOpacity,
            WebkitMaskImage:
              "radial-gradient(ellipse 64% 64% at 50% 48%, #000 32%, rgba(0,0,0,0) 76%)",
            maskImage:
              "radial-gradient(ellipse 64% 64% at 50% 48%, #000 32%, rgba(0,0,0,0) 76%)",
            pointerEvents: "none",
          }}
        >
          <Img
            src={resolveAssetUrl(backgroundImageSrc)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "top center",
              filter:
                "grayscale(100%) contrast(1.2) brightness(1.14) sepia(100%) hue-rotate(174deg) saturate(2.5)",
              mixBlendMode: "multiply",
            }}
          />
        </div>
      ) : null}

      <svg
        width={OCEAN_CARD_WIDTH}
        height={OCEAN_CARD_HEIGHT}
        viewBox={`0 0 ${OCEAN_CARD_WIDTH} ${OCEAN_CARD_HEIGHT}`}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <linearGradient id="oceanCausticGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.54" />
            <stop offset="52%" stopColor="#B8F4FF" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="abstractWaveBack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1496E6" stopOpacity="0.46" />
            <stop offset="50%" stopColor="#0A6DC2" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#05478E" stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id="abstractWaveMid" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#32C5FF" stopOpacity="0.42" />
            <stop offset="48%" stopColor="#0E7FD4" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#043A7A" stopOpacity="0.78" />
          </linearGradient>
          <linearGradient id="abstractWaveFront" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#0A66B8" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#032C64" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id="foamCrestGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="70%" stopColor="#BCEFFF" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id="oceanRibbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFF77A" />
            <stop offset="48%" stopColor={ribbonYellow} />
            <stop offset="100%" stopColor={OCEAN_THEME_COLORS.ribbonGold} />
          </linearGradient>
          <linearGradient id="oceanRibbonGloss" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#FFF04D" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="hydroAuraCyan" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#B8F7FF" stopOpacity="0.58" />
            <stop offset="42%" stopColor="#38BDF8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#0B7DD1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="hydroAuraGold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF799" stopOpacity="0.45" />
            <stop offset="45%" stopColor={ribbonYellow} stopOpacity="0.18" />
            <stop offset="100%" stopColor={ribbonYellow} stopOpacity="0" />
          </radialGradient>
          <pattern id="seigaihaWavePat" width="64" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M0 32 A32 32 0 0 1 64 32 M8 32 A24 24 0 0 1 56 32 M16 32 A16 16 0 0 1 48 32"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              opacity="0.11"
            />
            <path
              d="M-32 16 A32 32 0 0 1 32 16 M32 16 A32 32 0 0 1 96 16"
              fill="none"
              stroke="#BAE6FD"
              strokeWidth="1.2"
              opacity="0.09"
            />
          </pattern>
          <pattern id="oceanHalftonePat" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.35" fill="#FFFFFF" opacity="0.2" />
            <circle cx="12" cy="12" r="1" fill="#D8F8FF" opacity="0.14" />
          </pattern>
          <filter id="oceanGrainFilter">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="3"
              seed="17"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <filter id="causticBlur" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          <filter id="ribbonShadow" x="-10%" y="-15%" width="120%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#032A5C" floodOpacity="0.48" />
          </filter>
        </defs>

        <rect x="0" y="0" width={OCEAN_CARD_WIDTH} height={OCEAN_CARD_HEIGHT} fill="url(#seigaihaWavePat)" />
        <rect x="0" y="0" width={OCEAN_CARD_WIDTH} height={OCEAN_CARD_HEIGHT} fill="url(#oceanHalftonePat)" />

        <g transform={`translate(${causticDrift.toFixed(1)}, 0)`} opacity={causticPulse}>
          <polygon points="180,0 410,0 120,440 -60,440" fill="url(#oceanCausticGrad)" />
          <polygon points="520,0 715,0 440,440 275,440" fill="url(#oceanCausticGrad)" opacity="0.8" />
          <polygon points="880,0 1160,0 835,440 600,440" fill="url(#oceanCausticGrad)" opacity="0.88" />
          <polygon points="1270,0 1510,0 1225,440 1035,440" fill="url(#oceanCausticGrad)" opacity="0.72" />
        </g>

        <g filter="url(#causticBlur)" opacity={0.36 * causticPulse}>
          <path
            d={`M-60,64 Q${320 + waveShiftA},112 ${740 + waveShiftA},56 T${1560 + waveShiftA},74 L1720,0 L-60,0 Z`}
            fill="#FFFFFF"
          />
          <ellipse cx={1040 + waveShiftB * 0.5} cy={220} rx={380} ry={145} fill="url(#hydroAuraCyan)" opacity={auraPulse} />
          <ellipse cx={275} cy={250} rx={240} ry={175} fill="url(#hydroAuraCyan)" opacity={0.85 * auraPulse} />
          <ellipse cx={720 - waveShiftC * 0.6} cy={290} rx={220} ry={110} fill="url(#hydroAuraGold)" opacity={0.68 * auraPulse} />
        </g>

        <g transform={`translate(${waveShiftA.toFixed(1)}, ${waveBobA.toFixed(1)})`}>
          <path
            d="M-120,304 C70,224 220,236 335,292 C412,330 486,296 544,254 C624,196 732,226 838,284 C944,342 1068,308 1178,248 C1276,194 1396,216 1496,268 C1584,314 1664,264 1790,236 L1790,460 L-120,460 Z"
            fill="url(#abstractWaveBack)"
          />
          <path
            d="M-120,304 C70,224 220,236 335,292 C412,330 486,296 544,254 C624,196 732,226 838,284 C944,342 1068,308 1178,248 C1276,194 1396,216 1496,268 C1584,314 1664,264 1790,236"
            fill="none"
            stroke="url(#foamCrestGrad)"
            strokeWidth="4.5"
            opacity="0.72"
          />
          <path
            d="M544,254 C598,214 662,216 696,248 C662,232 612,236 574,264 Z"
            fill="#FFFFFF"
            opacity="0.58"
          />
          <path
            d="M1178,248 C1242,204 1318,208 1358,242 C1316,226 1258,230 1212,258 Z"
            fill="#FFFFFF"
            opacity="0.62"
          />
        </g>

        <g transform={`translate(${waveShiftB.toFixed(1)}, ${waveBobB.toFixed(1)})`}>
          <path
            d="M-120,348 C92,286 248,348 398,324 C512,306 588,258 672,298 C774,348 898,368 1022,318 C1132,274 1236,274 1344,328 C1448,380 1588,332 1790,282 L1790,464 L-120,464 Z"
            fill="url(#abstractWaveMid)"
          />
          <path
            d="M-120,348 C92,286 248,348 398,324 C512,306 588,258 672,298 C774,348 898,368 1022,318 C1132,274 1236,274 1344,328 C1448,380 1588,332 1790,282"
            fill="none"
            stroke="#E0F9FF"
            strokeWidth="3.2"
            opacity="0.68"
          />
          <path
            d="M352,326 C446,312 522,278 584,294 C526,298 460,322 384,336 Z"
            fill="#9CF0FF"
            opacity="0.46"
          />
          <path
            d="M1010,320 C1094,284 1178,284 1244,312 C1176,304 1106,308 1044,332 Z"
            fill="#FFFFFF"
            opacity="0.54"
          />
        </g>

        <g transform={`translate(${waveShiftC.toFixed(1)}, 0)`}>
          <path
            d="M-120,394 C150,350 370,408 640,378 C880,350 1070,414 1330,374 C1510,346 1640,368 1790,342 L1790,468 L-120,468 Z"
            fill="url(#abstractWaveFront)"
          />
          <path
            d="M-120,394 C150,350 370,408 640,378 C880,350 1070,414 1330,374 C1510,346 1640,368 1790,342"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="2.4"
            opacity="0.52"
          />
        </g>

        <g filter="url(#ribbonShadow)">
          <path
            d="M-36,304 C185,294 420,256 555,148 C616,98 652,44 686,-28"
            fill="none"
            stroke="url(#oceanRibbonGrad)"
            strokeWidth="28"
            strokeLinecap="round"
            strokeDasharray="1180"
            strokeDashoffset={ribbonLeftDash}
          />
          <path
            d="M-36,298 C185,288 418,250 552,142 C612,94 648,40 682,-30"
            fill="none"
            stroke="url(#oceanRibbonGloss)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="1180"
            strokeDashoffset={ribbonLeftDash}
          />

          <path
            d="M1190,468 C1345,402 1502,368 1700,356"
            fill="none"
            stroke="url(#oceanRibbonGrad)"
            strokeWidth="24"
            strokeLinecap="round"
            strokeDasharray="820"
            strokeDashoffset={ribbonRightDash}
          />
          <path
            d="M1190,462 C1345,396 1502,362 1700,350"
            fill="none"
            stroke="url(#oceanRibbonGloss)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="820"
            strokeDashoffset={ribbonRightDash}
          />
        </g>

        <path
          d="M1150,440 L1660,282 L1660,302 L1194,440 Z"
          fill="#FFFFFF"
          opacity="0.24"
        />

        <rect
          x="0"
          y="0"
          width={OCEAN_CARD_WIDTH}
          height={OCEAN_CARD_HEIGHT}
          filter="url(#oceanGrainFilter)"
          opacity="0.15"
          style={{ mixBlendMode: "overlay" }}
        />
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 42% 68% at ${leakX1}% 14%, rgba(255, 255, 255, 0.54) 0%, rgba(122, 235, 255, 0.26) 44%, rgba(255, 255, 255, 0) 76%), radial-gradient(ellipse 46% 74% at ${leakX2}% 82%, rgba(255, 240, 122, 0.26) 0%, rgba(56, 214, 255, 0.24) 48%, rgba(255, 255, 255, 0) 78%)`,
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.3) 0%, rgba(255, 255, 255, 0) 24%, rgba(255, 255, 255, 0) 80%, rgba(120, 232, 255, 0.24) 100%)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {swapBloom > 0.005 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse 58% 82% at 64% 50%, rgba(255, 255, 255, 0.94) 0%, rgba(122, 235, 255, 0.44) 48%, rgba(255, 230, 0, 0.16) 72%, rgba(255, 255, 255, 0) 100%)",
            mixBlendMode: "screen",
            opacity: swapBloom,
            pointerEvents: "none",
          }}
        />
      ) : null}

      {activeShimmer !== null ? (
        <div
          style={{
            position: "absolute",
            top: -70,
            bottom: -70,
            left: `${activeShimmer}%`,
            width: 280,
            transform: "skewX(-24deg)",
            background:
              "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(122,235,255,0.28) 26%, rgba(255,255,255,0.84) 50%, rgba(255,240,122,0.3) 74%, rgba(255,255,255,0) 100%)",
            filter: "blur(6px)",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      ) : null}

      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 7,
          background: `linear-gradient(90deg, ${OCEAN_THEME_COLORS.topBarViolet} 0%, #38BDF8 42%, ${ribbonYellow} 78%, #FFFFFF 100%)`,
          pointerEvents: "none",
        }}
      />
    </div>
  );
};
