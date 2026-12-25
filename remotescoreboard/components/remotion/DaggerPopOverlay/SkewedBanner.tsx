import React from "react";
import {
  CARBON_MICRO_PATTERN,
  EnergyWisps,
  TACTICAL_HAZARD_STRIP,
} from "./BroadcastFx";
import {
  COUNTER_SKEW_DEG,
  HUD_COLORS,
  HUD_FONT_FAMILY,
  SKEW_DEG,
} from "./layout";

interface SkewedBannerProps {
  width: number;
  height: number;
  accentPrimary: string;
  accentSecondary: string;
  entryClipProgress: number;
  ghostClipProgress: number;
  exitWipeClipRightPct?: number;
  lightSweepProgress: number;
  wispProgress: number;
  wispOpacity: number;
  smokeDriftX?: number;
  topTag?: string;
  children: React.ReactNode;
}

const CHAMFER_CLIP =
  "polygon(0 18px, 18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%)";

export const SkewedBanner: React.FC<SkewedBannerProps> = ({
  width,
  height,
  accentPrimary,
  accentSecondary,
  entryClipProgress,
  ghostClipProgress,
  exitWipeClipRightPct = 0,
  lightSweepProgress,
  wispProgress,
  wispOpacity,
  smokeDriftX = 0,
  topTag = "STREAK ALERT",
  children,
}) => {
  const rightClipPct = Math.max(
    (1 - entryClipProgress) * 100,
    exitWipeClipRightPct,
  );
  const ghostRightClipPct = Math.max(
    (1 - ghostClipProgress) * 100,
    exitWipeClipRightPct,
  );
  const sweepLeftPx = lightSweepProgress * width - 160;

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        filter: `drop-shadow(0 20px 36px rgba(0, 0, 0, 0.88)) drop-shadow(0 0 20px ${HUD_COLORS.smokeGlow})`,
      }}
    >
      {/* Offset ghost wireframe chassis moves 2-3f ahead/behind for broadcast parallax depth */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(13px, 11px) skewX(${SKEW_DEG}deg)`,
          clipPath: `inset(-8px ${ghostRightClipPct}% -8px 0%)`,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            clipPath: CHAMFER_CLIP,
            backgroundColor: "rgba(11, 12, 16, 0.52)",
            border: `2px solid ${accentPrimary}`,
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* Main chamfered multi-layer broadcast chassis + synced top telemetry notch */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          transform: `skewX(${SKEW_DEG}deg)`,
          clipPath: `inset(-32px ${rightClipPct}% -16px 0%)`,
          display: "flex",
          alignItems: "stretch",
          gap: 7,
        }}
      >
        {/* Stepped top-left HUD telemetry tag docked flush past the 18px chamfer */}
        <div
          style={{
            position: "absolute",
            left: 34,
            top: -21,
            zIndex: 5,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            backgroundColor: accentPrimary,
            borderRight: `6px solid ${accentSecondary}`,
            padding: "2px 14px 3px 12px",
            boxShadow: "0 6px 14px rgba(0, 0, 0, 0.7)",
          }}
        >
          <span
            style={{
              transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
              fontFamily: HUD_FONT_FAMILY,
              fontWeight: 400,
              fontStyle: "italic",
              fontSize: 16,
              lineHeight: 1.05,
              letterSpacing: "0.14em",
              color: HUD_COLORS.white,
              textTransform: "uppercase",
            }}
          >
            {topTag}
          </span>
        </div>
        {/* Primary gunmetal-crimson core plate */}
        <div
          style={{
            position: "relative",
            flex: 1,
            isolation: "isolate",
            clipPath: CHAMFER_CLIP,
            backgroundColor: HUD_COLORS.obsidian,
            backgroundImage: `${CARBON_MICRO_PATTERN}, linear-gradient(108deg, #090A0F 0%, #150A10 54%, ${accentPrimary} 142%)`,
            borderTop: `3px solid ${accentPrimary}`,
            borderBottom: `3px solid ${accentPrimary}`,
            borderLeft: `16px solid ${accentPrimary}`,
            boxSizing: "border-box",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {/* Left tactical diagonal micro-stripe inlay */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: 34,
              backgroundImage: TACTICAL_HAZARD_STRIP("rgba(217, 4, 41, 0.24)"),
              pointerEvents: "none",
            }}
          />

          {/* Ambient crimson smoke edge glow */}
          <div
            style={{
              position: "absolute",
              inset: -24,
              background: `radial-gradient(ellipse at ${48 + smokeDriftX}% 88%, ${HUD_COLORS.smokeGlow} 0%, rgba(217, 4, 41, 0.16) 46%, rgba(11, 12, 16, 0) 76%)`,
              pointerEvents: "none",
            }}
          />

          {/* Anodized inner top metallic specular rim */}
          <div
            style={{
              position: "absolute",
              left: 16,
              right: 0,
              top: 0,
              height: 2,
              background:
                "linear-gradient(90deg, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* Bottom tactical tick line */}
          <div
            style={{
              position: "absolute",
              left: 24,
              right: 24,
              bottom: 6,
              height: 2,
              background: `linear-gradient(90deg, ${accentSecondary} 0%, rgba(255,107,0,0.25) 35%, rgba(255,255,255,0) 80%)`,
              pointerEvents: "none",
            }}
          />

          {/* Counter-skewed typography slot */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
              paddingLeft: 18,
              paddingRight: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {children}
          </div>

          {/* Left-to-right light & smoke sweep with screen blend inside isolated opaque body */}
          {lightSweepProgress > -0.25 && lightSweepProgress < 1.25 ? (
            <div
              style={{
                position: "absolute",
                top: -28,
                bottom: -28,
                left: sweepLeftPx,
                width: 300,
                background: `linear-gradient(90deg, rgba(255, 65, 65, 0) 0%, ${HUD_COLORS.smokeGlow} 30%, rgba(255, 255, 255, 0.8) 52%, ${HUD_COLORS.smokeGlow} 72%, rgba(255, 65, 65, 0) 100%), radial-gradient(closest-side, rgba(255, 255, 255, 0.58) 0%, ${HUD_COLORS.smokeGlow} 48%, rgba(255, 65, 65, 0) 100%)`,
                filter: "blur(5px)",
                mixBlendMode: "screen",
                pointerEvents: "none",
                zIndex: 3,
              }}
            />
          ) : null}
        </div>

        {/* Right stepped Signal Orange double-wing + Pure White beveled slash */}
        <div
          style={{
            position: "relative",
            width: 52,
            background: `linear-gradient(180deg, #FF821A 0%, ${accentSecondary} 55%, #C84B00 100%)`,
            clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%)",
            flexShrink: 0,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: TACTICAL_HAZARD_STRIP("rgba(11, 12, 16, 0.16)"),
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: 4,
              backgroundColor: HUD_COLORS.white,
            }}
          />
        </div>
        <div
          style={{
            width: 15,
            backgroundColor: HUD_COLORS.white,
            clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 12px), 0 100%)",
            flexShrink: 0,
          }}
        />
      </div>

      {/* Organic SVG kinetic energy wisps curling around the banner */}
      <EnergyWisps
        width={width}
        height={height}
        progress={wispProgress}
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
        opacity={wispOpacity}
      />
    </div>
  );
};
