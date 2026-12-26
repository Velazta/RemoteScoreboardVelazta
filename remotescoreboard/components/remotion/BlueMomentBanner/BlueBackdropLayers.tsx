import React, { useMemo } from "react";
import {
  Easing,
  Img,
  interpolate,
  random,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import {
  BLUE_BANNER_HEIGHT,
  BLUE_BANNER_WIDTH,
  BLUE_STRIP_HEIGHT,
  BLUE_STRIP_TOP,
  BLUE_THEME_COLORS,
  BLUE_TIMING,
} from "./constants";

interface BlueBackdropLayersProps {
  backgroundImageSrc: string;
  backgroundImageOpacity: number;
  accentPrimary: string;
  accentSecondary: string;
  accentViolet: string;
  expandProgress: number;
  exitProgress: number;
}

interface PiercingSpikeDef {
  id: string;
  tipX: number;
  tipY: number;
  dirDeg: number;
  length: number;
  halfWidth: number;
  delay: number;
  travelDist: number;
  tone: "ice" | "cyan" | "cobalt" | "violet";
  opacity: number;
  layer: "back" | "front";
}

const resolveAssetUrl = (src: string): string =>
  resolveRemotionAsset(src, "/remotion/player.png");

const OUTER_PAD_Y = BLUE_STRIP_TOP;
const OUTER_SVG_HEIGHT = BLUE_BANNER_HEIGHT;
const Y_SHIFT = OUTER_PAD_Y - 110;

const ABSTRACT_WING_CLIP_PATH =
  "polygon(" +
  "1.8% 22%, 7.5% 11%, 15.5% 13%, 22.8% 4.5%, 34.5% 7.5%, 44.0% 2.5%, " +
  "50.0% 6.5%, 56.0% 2.5%, 65.5% 7.5%, 77.2% 4.5%, 84.5% 13%, 92.5% 11%, 98.2% 22%, " +
  "95.2% 37%, 99.4% 48%, 94.8% 61%, 97.8% 76%, 90.2% 88%, 81.0% 85%, " +
  "72.5% 95%, 61.5% 91.5%, 50.0% 97%, 38.5% 91.5%, 27.5% 95%, 19.0% 85%, " +
  "9.8% 88%, 2.2% 76%, 5.2% 61%, 0.6% 48%, 4.8% 37%" +
  ")";

const buildSpearPoints = (
  tipX: number,
  tipY: number,
  dirDeg: number,
  length: number,
  halfWidth: number,
): { full: string; brightFacet: string; coreLine: [number, number, number, number] } => {
  const rad = (dirDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const px = -dy;
  const py = dx;

  const baseX = tipX - dx * length;
  const baseY = tipY - dy * length;
  const shX = tipX - dx * (length * 0.78);
  const shY = tipY - dy * (length * 0.78);

  const leftX = shX + px * halfWidth;
  const leftY = shY + py * halfWidth;
  const rightX = shX - px * halfWidth;
  const rightY = shY - py * halfWidth;

  const full = `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${baseX.toFixed(1)},${baseY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`;
  const brightFacet = `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${baseX.toFixed(1)},${baseY.toFixed(1)}`;
  return {
    full,
    brightFacet,
    coreLine: [tipX, tipY, baseX, baseY],
  };
};

export const BlueBackdropLayers: React.FC<BlueBackdropLayersProps> = ({
  backgroundImageSrc,
  backgroundImageOpacity,
  accentPrimary,
  accentSecondary,
  accentViolet,
  expandProgress,
  exitProgress,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const piercingSpikes = useMemo<PiercingSpikeDef[]>(() => {
    return [
      { id: "L1", tipX: 355, tipY: 220, dirDeg: 14, length: 420, halfWidth: 26, delay: 0, travelDist: 320, tone: "ice", opacity: 0.94, layer: "front" },
      { id: "L2", tipX: 430, tipY: 318, dirDeg: 4, length: 465, halfWidth: 32, delay: 2, travelDist: 360, tone: "cobalt", opacity: 0.92, layer: "back" },
      { id: "L3", tipX: 295, tipY: 360, dirDeg: -3, length: 340, halfWidth: 16, delay: 4, travelDist: 290, tone: "cyan", opacity: 0.95, layer: "front" },
      { id: "L4", tipX: 410, tipY: 432, dirDeg: -11, length: 445, halfWidth: 28, delay: 3, travelDist: 350, tone: "violet", opacity: 0.9, layer: "back" },
      { id: "L5", tipX: 330, tipY: 505, dirDeg: -19, length: 390, halfWidth: 24, delay: 6, travelDist: 310, tone: "cyan", opacity: 0.92, layer: "front" },
      { id: "L6", tipX: 245, tipY: 168, dirDeg: 24, length: 315, halfWidth: 18, delay: 5, travelDist: 265, tone: "violet", opacity: 0.88, layer: "front" },
      { id: "L7", tipX: 520, tipY: 555, dirDeg: -24, length: 410, halfWidth: 20, delay: 8, travelDist: 330, tone: "ice", opacity: 0.9, layer: "front" },
      { id: "L8", tipX: 215, tipY: 274, dirDeg: 9, length: 270, halfWidth: 11, delay: 7, travelDist: 225, tone: "ice", opacity: 0.95, layer: "front" },
      { id: "L9", tipX: 465, tipY: 145, dirDeg: 32, length: 280, halfWidth: 16, delay: 9, travelDist: 245, tone: "cyan", opacity: 0.85, layer: "back" },
      { id: "L10", tipX: 260, tipY: 565, dirDeg: -28, length: 320, halfWidth: 15, delay: 10, travelDist: 255, tone: "cobalt", opacity: 0.88, layer: "front" },

      { id: "R1", tipX: 1565, tipY: 215, dirDeg: 166, length: 420, halfWidth: 26, delay: 1, travelDist: 320, tone: "ice", opacity: 0.94, layer: "front" },
      { id: "R2", tipX: 1490, tipY: 316, dirDeg: 176, length: 465, halfWidth: 32, delay: 3, travelDist: 360, tone: "cobalt", opacity: 0.92, layer: "back" },
      { id: "R3", tipX: 1620, tipY: 364, dirDeg: 183, length: 340, halfWidth: 16, delay: 5, travelDist: 290, tone: "cyan", opacity: 0.96, layer: "front" },
      { id: "R4", tipX: 1515, tipY: 436, dirDeg: 191, length: 455, halfWidth: 29, delay: 4, travelDist: 355, tone: "violet", opacity: 0.9, layer: "back" },
      { id: "R5", tipX: 1585, tipY: 510, dirDeg: 199, length: 395, halfWidth: 24, delay: 7, travelDist: 315, tone: "cyan", opacity: 0.93, layer: "front" },
      { id: "R6", tipX: 1685, tipY: 174, dirDeg: 155, length: 325, halfWidth: 19, delay: 6, travelDist: 270, tone: "violet", opacity: 0.9, layer: "front" },
      { id: "R7", tipX: 1405, tipY: 560, dirDeg: 204, length: 420, halfWidth: 21, delay: 8, travelDist: 330, tone: "ice", opacity: 0.9, layer: "front" },
      { id: "R8", tipX: 1705, tipY: 280, dirDeg: 171, length: 275, halfWidth: 11, delay: 8, travelDist: 230, tone: "ice", opacity: 0.95, layer: "front" },
      { id: "R9", tipX: 1665, tipY: 568, dirDeg: 208, length: 325, halfWidth: 15, delay: 11, travelDist: 265, tone: "cobalt", opacity: 0.88, layer: "front" },

      { id: "TR1", tipX: 1215, tipY: 165, dirDeg: 146, length: 380, halfWidth: 24, delay: 4, travelDist: 290, tone: "ice", opacity: 0.92, layer: "front" },
      { id: "TR2", tipX: 1355, tipY: 145, dirDeg: 152, length: 440, halfWidth: 22, delay: 6, travelDist: 320, tone: "cyan", opacity: 0.94, layer: "front" },
      { id: "TR3", tipX: 1495, tipY: 128, dirDeg: 158, length: 420, halfWidth: 18, delay: 9, travelDist: 300, tone: "violet", opacity: 0.9, layer: "back" },
      { id: "TL1", tipX: 695, tipY: 158, dirDeg: 34, length: 360, halfWidth: 22, delay: 5, travelDist: 280, tone: "ice", opacity: 0.88, layer: "back" },
      { id: "TL2", tipX: 555, tipY: 132, dirDeg: 26, length: 390, halfWidth: 18, delay: 7, travelDist: 290, tone: "cyan", opacity: 0.9, layer: "front" },

      { id: "BL1", tipX: 645, tipY: 572, dirDeg: -26, length: 385, halfWidth: 20, delay: 7, travelDist: 290, tone: "violet", opacity: 0.9, layer: "front" },
      { id: "BR1", tipX: 1275, tipY: 572, dirDeg: 206, length: 385, halfWidth: 20, delay: 7, travelDist: 290, tone: "violet", opacity: 0.9, layer: "front" },
    ];
  }, []);

  const expandInsetPct = (1 - expandProgress) * 50;
  const exitInsetPct = exitProgress * 50;
  const sideInsetPct = Math.max(expandInsetPct, exitInsetPct);

  const stripScaleY =
    interpolate(expandProgress, [0, 0.35, 1], [0.18, 1.02, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }) *
    interpolate(exitProgress, [0, 0.72, 1], [1, 0.92, 0.06], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.quad),
    });

  const bgParallaxX = interpolate(frame, [38, 360], [-18, 22], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shardDrift = interpolate(frame, [38, 360], [0, 44], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const shimmer1 = interpolate(
    frame,
    [BLUE_TIMING.holdShimmer1Start, BLUE_TIMING.holdShimmer1End],
    [-28, 128],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const shimmer2 = interpolate(
    frame,
    [BLUE_TIMING.holdShimmer2Start, BLUE_TIMING.holdShimmer2End],
    [-28, 128],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const activeShimmer =
    frame >= BLUE_TIMING.holdShimmer1Start && frame <= BLUE_TIMING.holdShimmer1End
      ? shimmer1
      : frame >= BLUE_TIMING.holdShimmer2Start && frame <= BLUE_TIMING.holdShimmer2End
        ? shimmer2
        : null;

  const expandRayOp = interpolate(frame, [38, 48, 72, 92], [0, 0.95, 0.48, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });

  const stripOpacity =
    interpolate(expandProgress, [0, 0.09], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }) *
    interpolate(exitProgress, [0.82, 1], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

  if (stripOpacity <= 0.005) {
    return null;
  }

  const renderSpikeGroup = (layerFilter: "back" | "front") =>
    piercingSpikes
      .filter((s) => s.layer === layerFilter)
      .map((s) => {
        const startF = BLUE_TIMING.spikesPierceStart + s.delay;
        const pSpring = spring({
          frame: Math.max(0, frame - startF),
          fps,
          config: { damping: 18, stiffness: 175, mass: 0.9 },
        });
        const inOp = interpolate(frame, [startF, startF + 8], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.quad),
        });
        const outOp = interpolate(exitProgress, [0, 0.58], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const finalOp = inOp * outOp * s.opacity;
        if (finalOp <= 0.01) return null;

        const phase = random(`sp-ph-${s.id}`) * Math.PI * 2;
        const settleBlend = interpolate(frame, [startF + 14, startF + 32], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const breathe = Math.sin((frame - startF) * 0.055 + phase) * 3.8 * settleBlend;

        const offsetAlongDir =
          (1 - pSpring) * -s.travelDist + exitProgress * -s.travelDist * 1.2 + breathe;
        const rad = (s.dirDeg * Math.PI) / 180;
        const curTipX = s.tipX + Math.cos(rad) * offsetAlongDir;
        const curTipY = s.tipY + Y_SHIFT + Math.sin(rad) * offsetAlongDir;

        const geom = buildSpearPoints(curTipX, curTipY, s.dirDeg, s.length * 0.88, s.halfWidth);
        const fillId =
          s.tone === "ice"
            ? "url(#spikeIceGrad)"
            : s.tone === "cyan"
              ? "url(#spikeCyanGrad)"
              : s.tone === "cobalt"
                ? "url(#spikeCobaltGrad)"
                : "url(#spikeVioletGrad)";
        const edgeColor =
          s.tone === "violet" ? "#C4B5FD" : s.tone === "cobalt" ? "#7DD3FC" : "#FFFFFF";

        return (
          <g key={s.id} opacity={finalOp}>
            <polygon
              points={geom.full}
              fill={fillId}
              stroke={edgeColor}
              strokeWidth="1.25"
              strokeLinejoin="miter"
            />
            <polygon
              points={geom.brightFacet}
              fill="#FFFFFF"
              opacity={s.tone === "ice" ? 0.5 : 0.26}
            />
            <line
              x1={geom.coreLine[0]}
              y1={geom.coreLine[1]}
              x2={geom.coreLine[2]}
              y2={geom.coreLine[3]}
              stroke="#FFFFFF"
              strokeWidth={s.halfWidth > 22 ? 1.8 : 1.1}
              opacity="0.7"
            />
          </g>
        );
      });

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: BLUE_BANNER_WIDTH,
        height: OUTER_SVG_HEIGHT,
        opacity: stripOpacity,
        pointerEvents: "none",
      }}
    >
      <svg
        width={BLUE_BANNER_WIDTH}
        height={OUTER_SVG_HEIGHT}
        viewBox={`0 0 ${BLUE_BANNER_WIDTH} ${OUTER_SVG_HEIGHT}`}
        style={{
          position: "absolute",
          inset: 0,
          filter: "drop-shadow(0 18px 34px rgba(4, 10, 32, 0.8))",
        }}
      >
        <defs>
          <linearGradient id="spikeIceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#BAE6FD" stopOpacity="0.82" />
            <stop offset="100%" stopColor={accentSecondary} stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="spikeCyanGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.95" />
            <stop offset="45%" stopColor={accentSecondary} stopOpacity="0.88" />
            <stop offset="100%" stopColor={accentPrimary} stopOpacity="0.36" />
          </linearGradient>
          <linearGradient id="spikeCobaltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accentSecondary} stopOpacity="0.92" />
            <stop offset="48%" stopColor={accentPrimary} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="spikeVioletGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.92" />
            <stop offset="45%" stopColor={accentViolet} stopOpacity="0.88" />
            <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.58" />
          </linearGradient>
          <linearGradient id="outerCrownWing" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentViolet} stopOpacity="0.88" />
            <stop offset="50%" stopColor={accentPrimary} stopOpacity="0.76" />
            <stop offset="100%" stopColor={accentSecondary} stopOpacity="0.88" />
          </linearGradient>
        </defs>

        <g
          style={{
            transform: `scaleX(${interpolate(expandProgress, [0, 1], [0.06, 1]) * (1 - exitProgress * 0.92)}) scaleY(${stripScaleY})`,
            transformOrigin: `${BLUE_BANNER_WIDTH / 2}px ${OUTER_SVG_HEIGHT / 2}px`,
          }}
        >
          <g transform={`translate(0, ${Y_SHIFT})`}>
            <polygon
              points="390,126 525,68 650,128 530,148"
              fill="url(#spikeCyanGrad)"
              opacity="0.8"
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            <polygon
              points="1260,126 1415,62 1565,124 1425,148"
              fill="url(#spikeVioletGrad)"
              opacity="0.84"
              stroke="#BAE6FD"
              strokeWidth="1.2"
            />
            <polygon
              points="270,564 560,554 715,612 435,596"
              fill="url(#outerCrownWing)"
              opacity="0.9"
            />
            <polygon
              points="1650,564 1360,554 1205,612 1485,596"
              fill="url(#outerCrownWing)"
              opacity="0.9"
            />
            <polygon points="10,275 112,244 82,286" fill="#FFFFFF" opacity="0.86" />
            <polygon points="1910,275 1808,244 1838,286" fill="#FFFFFF" opacity="0.86" />
            <polygon points="28,452 138,426 105,468" fill={accentSecondary} opacity="0.82" />
            <polygon points="1892,452 1782,426 1815,468" fill={accentSecondary} opacity="0.82" />
          </g>
        </g>

        {renderSpikeGroup("back")}
      </svg>

      <div
        style={{
          position: "absolute",
          left: 0,
          top: OUTER_PAD_Y,
          width: BLUE_BANNER_WIDTH,
          height: BLUE_STRIP_HEIGHT,
          transform: `scaleY(${stripScaleY})`,
          transformOrigin: "center center",
          clipPath:
            sideInsetPct > 0.05
              ? `inset(-96px ${sideInsetPct}% -96px ${sideInsetPct}%)`
              : undefined,
          filter:
            "drop-shadow(0 24px 48px rgba(4, 10, 32, 0.84)) drop-shadow(0 0 28px rgba(56, 189, 248, 0.4))",
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            overflow: "hidden",
            isolation: "isolate",
            clipPath: ABSTRACT_WING_CLIP_PATH,
            background: `radial-gradient(ellipse 64% 96% at 50% 48%, #FFFFFF 0%, #DFF4FF 24%, #8ED8FF 52%, ${accentPrimary} 86%, #142264 100%)`,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(104deg, rgba(84, 28, 172, 0.56) 0%, rgba(30, 64, 175, 0.28) 24%, rgba(255, 255, 255, 0) 48%, rgba(56, 189, 248, 0.16) 72%, rgba(91, 33, 182, 0.58) 100%)",
            }}
          />

          {backgroundImageSrc && backgroundImageOpacity > 0.005 ? (
            <div
              style={{
                position: "absolute",
                inset: 0,
                overflow: "hidden",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 165 + bgParallaxX,
                  top: -115,
                  width: 700,
                  height: 700,
                  opacity: backgroundImageOpacity,
                  WebkitMaskImage:
                    "radial-gradient(ellipse 68% 66% at 50% 48%, #000 38%, rgba(0,0,0,0) 79%)",
                  maskImage:
                    "radial-gradient(ellipse 68% 66% at 50% 48%, #000 38%, rgba(0,0,0,0) 79%)",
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
                      "grayscale(100%) contrast(1.32) brightness(1.04) sepia(100%) hue-rotate(192deg) saturate(2.9)",
                    mixBlendMode: "multiply",
                    scale: 0.982,
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  left: 195 + bgParallaxX * 1.35,
                  top: -102,
                  width: 680,
                  height: 680,
                  opacity: backgroundImageOpacity * 0.72,
                  clipPath: "polygon(18% 0%, 46% 0%, 26% 100%, 0% 100%)",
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
                      "grayscale(100%) contrast(1.4) brightness(1.18) sepia(100%) hue-rotate(180deg) saturate(3.2)",
                    mixBlendMode: "multiply",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  right: 145 - bgParallaxX * 0.85,
                  top: -96,
                  width: 650,
                  height: 650,
                  opacity: backgroundImageOpacity * 0.74,
                  transform: "scaleX(-1)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 66% 64% at 50% 50%, #000 34%, rgba(0,0,0,0) 78%)",
                  maskImage:
                    "radial-gradient(ellipse 66% 64% at 50% 50%, #000 34%, rgba(0,0,0,0) 78%)",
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
                      "grayscale(100%) contrast(1.26) brightness(1.08) sepia(100%) hue-rotate(198deg) saturate(2.7)",
                    mixBlendMode: "multiply",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  right: 175 - bgParallaxX * 1.25,
                  top: -84,
                  width: 640,
                  height: 640,
                  opacity: backgroundImageOpacity * 0.58,
                  transform: "scaleX(-1)",
                  clipPath: "polygon(52% 0%, 78% 0%, 58% 100%, 34% 100%)",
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
                      "grayscale(100%) contrast(1.36) brightness(1.16) sepia(100%) hue-rotate(212deg) saturate(3.1)",
                    mixBlendMode: "multiply",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(96deg, rgba(29, 78, 216, 0.28) 0%, rgba(56, 189, 248, 0.14) 50%, rgba(124, 58, 237, 0.26) 100%)",
                  mixBlendMode: "color",
                }}
              />
            </div>
          ) : null}

          <svg
            width={BLUE_BANNER_WIDTH}
            height={BLUE_STRIP_HEIGHT}
            viewBox={`0 0 ${BLUE_BANNER_WIDTH} ${BLUE_STRIP_HEIGHT}`}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <defs>
              <linearGradient id="crystalFacetA" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={accentPrimary} stopOpacity="0.54" />
                <stop offset="52%" stopColor={accentSecondary} stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="crystalFacetB" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={accentViolet} stopOpacity="0.62" />
                <stop offset="48%" stopColor={accentPrimary} stopOpacity="0.34" />
                <stop offset="100%" stopColor="#E0F7FF" stopOpacity="0.08" />
              </linearGradient>
              <linearGradient id="iceSlashBeam" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="innerRimViolet" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={accentViolet} />
                <stop offset="52%" stopColor={accentPrimary} />
                <stop offset="100%" stopColor={accentSecondary} />
              </linearGradient>
            </defs>

            <g transform={`translate(${-shardDrift * 0.42}, 0)`}>
              <polygon points="-90,480 280,0 475,0 115,480" fill="url(#crystalFacetA)" />
              <polygon points="150,480 540,0 620,0 245,480" fill="#FFFFFF" opacity="0.28" />
              <polygon points="405,480 745,0 825,0 495,480" fill="url(#crystalFacetB)" opacity="0.55" />
              <line x1="280" y1="0" x2="115" y2="480" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.48" />
              <line x1="540" y1="0" x2="245" y2="480" stroke="#BAE6FD" strokeWidth="1.2" opacity="0.55" />
            </g>

            <g transform={`translate(${shardDrift * 0.46}, 0)`}>
              <polygon points="1050,480 1390,0 1555,0 1235,480" fill="url(#crystalFacetA)" />
              <polygon points="1290,480 1645,0 1735,0 1390,480" fill="#FFFFFF" opacity="0.34" />
              <polygon points="1510,480 1895,0 2020,0 1665,480" fill="url(#crystalFacetB)" />
              <line x1="1390" y1="0" x2="1235" y2="480" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.52" />
              <line x1="1645" y1="0" x2="1390" y2="480" stroke="#E0F7FF" strokeWidth="1.3" opacity="0.58" />
            </g>

            <g opacity={expandRayOp}>
              <polygon points="960,240 -60,55 -60,165" fill="url(#iceSlashBeam)" opacity="0.78" />
              <polygon points="960,240 -60,305 -60,415" fill="url(#iceSlashBeam)" opacity="0.65" />
              <polygon points="960,240 1980,45 1980,165" fill="url(#iceSlashBeam)" opacity="0.78" />
              <polygon points="960,240 1980,305 1980,425" fill="url(#iceSlashBeam)" opacity="0.68" />
              <polygon points="960,240 410,0 620,0" fill="#FFFFFF" opacity="0.46" />
              <polygon points="960,240 1300,0 1510,0" fill="#FFFFFF" opacity="0.46" />
            </g>

            <polygon points="15,356 640,262 630,278 15,378" fill={accentPrimary} opacity="0.58" />
            <polygon points="15,382 575,296 568,306 15,394" fill="#FFFFFF" opacity="0.82" />
            <polygon points="1905,274 1265,364 1275,382 1905,296" fill={accentSecondary} opacity="0.68" />
            <polygon points="1905,250 1310,336 1318,346 1905,264" fill="#FFFFFF" opacity="0.86" />

            <polygon points="120,446 665,432 720,468 180,472" fill="url(#innerRimViolet)" opacity="0.88" />
            <polygon points="1800,446 1255,432 1200,468 1740,472" fill="url(#innerRimViolet)" opacity="0.88" />
            <polygon points="145,442 662,428 668,432 145,446" fill="#FFFFFF" opacity="0.92" />
            <polygon points="1775,442 1258,428 1252,432 1775,446" fill={BLUE_THEME_COLORS.electricCyan} />

            <g opacity="0.18" stroke="#1E3A8A" strokeWidth="1.8">
              {Array.from({ length: 8 }, (_, idx) => (
                <line
                  key={`cfl-${idx}`}
                  x1={70 + idx * 24}
                  y1={460}
                  x2={175 + idx * 24}
                  y2={330}
                />
              ))}
              {Array.from({ length: 8 }, (_, idx) => (
                <line
                  key={`cfr-${idx}`}
                  x1={1650 + idx * 24}
                  y1={145}
                  x2={1755 + idx * 24}
                  y2={20}
                />
              ))}
            </g>
          </svg>

          {activeShimmer !== null ? (
            <div
              style={{
                position: "absolute",
                top: -40,
                bottom: -40,
                left: `${activeShimmer}%`,
                width: 280,
                transform: "skewX(-22deg)",
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(56,189,248,0.28) 32%, rgba(255,255,255,0.62) 50%, rgba(124,58,237,0.24) 72%, rgba(255,255,255,0) 100%)",
                filter: "blur(7px)",
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          ) : null}
        </div>
      </div>

      <svg
        width={BLUE_BANNER_WIDTH}
        height={OUTER_SVG_HEIGHT}
        viewBox={`0 0 ${BLUE_BANNER_WIDTH} ${OUTER_SVG_HEIGHT}`}
        style={{
          position: "absolute",
          inset: 0,
          filter: "drop-shadow(0 0 12px rgba(56, 189, 248, 0.45))",
        }}
      >
        <g
          style={{
            transform: `scaleY(${stripScaleY})`,
            transformOrigin: `${BLUE_BANNER_WIDTH / 2}px ${OUTER_SVG_HEIGHT / 2}px`,
            clipPath:
              sideInsetPct > 0.05
                ? `inset(0px ${sideInsetPct}% 0px ${sideInsetPct}%)`
                : undefined,
          }}
        >
          <g transform={`translate(0, ${Y_SHIFT})`}>
            <polyline
              points="35,215 144,162 298,172 438,131 662,146 845,122 960,141 1075,122 1258,146 1482,131 1622,172 1776,162 1885,215"
              fill="none"
              stroke="#0A1336"
              strokeWidth="5.4"
              opacity="0.58"
            />
            <polyline
              points="35,215 144,162 298,172 438,131 662,146 845,122 960,141 1075,122 1258,146 1482,131 1622,172 1776,162 1885,215"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              opacity="0.94"
            />
            <polyline
              points="42,475 188,532 365,518 528,566 739,549 960,575 1181,549 1392,566 1555,518 1732,532 1878,475"
              fill="none"
              stroke="#0A1336"
              strokeWidth="5.4"
              opacity="0.58"
            />
            <polyline
              points="42,475 188,532 365,518 528,566 739,549 960,575 1181,549 1392,566 1555,518 1732,532 1878,475"
              fill="none"
              stroke={BLUE_THEME_COLORS.electricCyan}
              strokeWidth="2.4"
              opacity="0.9"
            />
          </g>
        </g>

        {renderSpikeGroup("front")}
      </svg>
    </div>
  );
};
