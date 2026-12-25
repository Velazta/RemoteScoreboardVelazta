import React from "react";
import {
  Easing,
  Html5Video,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import {
  CARBON_MICRO_PATTERN,
  TACTICAL_HAZARD_STRIP,
  getImpactShake,
} from "../DaggerPopOverlay/BroadcastFx";
import {
  COUNTER_SKEW_DEG,
  HUD_CENTER_X,
  HUD_CENTER_Y,
  HUD_COLORS,
  HUD_FONT_FAMILY,
  HUD_HEIGHT,
  HUD_WIDTH,
  SKEW_DEG,
  STATE2_TIMING,
  WIPE_MASK_BOTTOM_SKEW_OFFSET,
  WIPE_MASK_TOP_SKEW_OFFSET,
  getWipeMaskCutX,
} from "../DaggerPopOverlay/layout";
import {
  KILLER_CARD_HEIGHT,
  KILLER_CARD_WIDTH,
  KILLER_WIPE_BAND_WIDTH,
} from "./constants";

interface KillerFourKillsCardProps {
  killCountText: string;
  killLabelText: string;
  playerAvatarSrc: string;
  playerAvatarScale?: number;
  playerAvatarOffsetX?: number;
  playerAvatarOffsetY?: number;
  playerAvatarRotation?: number;
  killerVideoSrc: string;
  killerVideoScale: number;
  killerVideoOffsetX: number;
  killerVideoOffsetY: number;
  killerVideoRotation?: number;
  playerName: string;
  subLabel: string;
  accentPrimary: string;
  accentSecondary: string;
}

const CHASSIS_CHAMFER_CLIP =
  "polygon(0 20px, 20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%)";

// MPL-Adapted 3-Column Stage 2 Killer Card (Left: pure 4 KILLS, Center: Player + Nameplate below, Right: transparent killer video).
export const KillerFourKillsCard: React.FC<KillerFourKillsCardProps> = ({
  killCountText,
  killLabelText,
  playerAvatarSrc,
  playerAvatarScale = 1,
  playerAvatarOffsetX = 0,
  playerAvatarOffsetY = 0,
  playerAvatarRotation = 0,
  killerVideoSrc,
  killerVideoScale,
  killerVideoOffsetX,
  killerVideoOffsetY,
  killerVideoRotation = 0,
  playerName,
  subLabel,
  accentPrimary,
  accentSecondary,
}) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalFrame = localFrame + STATE2_TIMING.start;

  // Unified armored chassis opens left-to-right with multi-layer ghost wireframe follow-through.
  const chassisReveal = interpolate(localFrame, [0, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const ghostReveal = interpolate(localFrame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const entryShake = getImpactShake(globalFrame, STATE2_TIMING.start, 6, 3.5);

  // Column 1 (Left): MPL-style staggered pop-in for pure "4" / "KILLS" typography.
  const numSpring = spring({
    frame: Math.max(0, localFrame - 4),
    fps,
    config: { damping: 14, stiffness: 280, mass: 0.7 },
  });
  const killsSpring = spring({
    frame: Math.max(0, localFrame - 9),
    fps,
    config: { damping: 15, stiffness: 260, mass: 0.75 },
  });

  // Column 2 (Center): MPL-style upward pop-out of Roblox Player + Nameplate lock-in right underneath.
  const playerRise = spring({
    frame: Math.max(0, localFrame - 6),
    fps,
    config: { damping: 15, stiffness: 240, mass: 0.82 },
  });
  const playerHoldZoom = interpolate(
    globalFrame,
    [STATE2_TIMING.avatarSpringEnd, STATE2_TIMING.end],
    [1.0, 1.04],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const nameplateReveal = interpolate(localFrame, [10, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  // Column 3 (Right): 3D Killer Butcher emerges cleanly right after Player (MPL staggered cascade).
  const butcherRise = spring({
    frame: Math.max(0, localFrame - 11),
    fps,
    config: { damping: 15, stiffness: 220, mass: 0.88 },
  });
  const butcherOpacity = interpolate(localFrame, [11, 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Three spaced anamorphic light sweeps gliding across the armored chassis during hold.
  const sweep1 = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep1Start, STATE2_TIMING.sweep1End],
    [-0.3, 1.3],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) },
  );
  const sweep2 = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep2Start, STATE2_TIMING.sweep2End],
    [-0.3, 1.3],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) },
  );
  const sweep3 = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep3Start, STATE2_TIMING.sweep3End],
    [-0.3, 1.3],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) },
  );
  const activeSweep =
    globalFrame >= STATE2_TIMING.sweep1Start && globalFrame <= STATE2_TIMING.sweep1End
      ? sweep1
      : globalFrame >= STATE2_TIMING.sweep2Start && globalFrame <= STATE2_TIMING.sweep2End
        ? sweep2
        : globalFrame >= STATE2_TIMING.sweep3Start && globalFrame <= STATE2_TIMING.sweep3End
          ? sweep3
          : null;

  // Slanted -14deg polygon mask synchronized to Stage 3's fast 3-blade chevron wipe (bandWidth = 1320).
  const wipeCutX = getWipeMaskCutX(globalFrame, KILLER_WIPE_BAND_WIDTH);
  const fullClipPath =
    wipeCutX === null
      ? undefined
      : `polygon(${wipeCutX + WIPE_MASK_TOP_SKEW_OFFSET}px 0px, ${HUD_WIDTH + 300}px 0px, ${HUD_WIDTH + 300}px ${HUD_HEIGHT}px, ${wipeCutX - WIPE_MASK_BOTTOM_SKEW_OFFSET}px ${HUD_HEIGHT}px)`;

  const cardLeft = Math.round(HUD_CENTER_X - KILLER_CARD_WIDTH / 2);
  const cardTop = Math.round(HUD_CENTER_Y - KILLER_CARD_HEIGHT / 2 + 12);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        clipPath: fullClipPath,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: cardLeft + entryShake.x,
          top: cardTop + entryShake.y,
          width: KILLER_CARD_WIDTH,
          height: KILLER_CARD_HEIGHT,
          filter:
            "drop-shadow(0 22px 38px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 22px rgba(217, 4, 41, 0.34))",
        }}
      >
        {/* Offset Ghost Wireframe Chassis for broadcast parallax depth */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translate(13px, 11px) skewX(${SKEW_DEG}deg)`,
            clipPath: `inset(-8px ${(1 - ghostReveal) * 100}% -8px 0%)`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              clipPath: CHASSIS_CHAMFER_CLIP,
              backgroundColor: "rgba(11, 12, 16, 0.5)",
              border: `2px solid ${accentPrimary}`,
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* Main Unified -14deg Armored 3-Column Chassis + Stepped Orange/White Right Blades */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            transform: `skewX(${SKEW_DEG}deg)`,
            clipPath: `inset(-12px ${(1 - chassisReveal) * 100}% -12px 0%)`,
            display: "flex",
            alignItems: "stretch",
            gap: 7,
          }}
        >
          <div
            style={{
              position: "relative",
              flex: 1,
              isolation: "isolate",
              clipPath: CHASSIS_CHAMFER_CLIP,
              backgroundColor: HUD_COLORS.obsidian,
              backgroundImage: `${CARBON_MICRO_PATTERN}, linear-gradient(106deg, #090A0F 0%, #150A11 46%, #240914 78%, #100A10 100%)`,
              borderTop: `3px solid ${accentPrimary}`,
              borderBottom: `3px solid ${accentPrimary}`,
              borderLeft: `16px solid ${accentPrimary}`,
              boxSizing: "border-box",
              overflow: "hidden",
            }}
          >
            {/* Left tactical diagonal hazard strip inlay */}
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 36,
                backgroundImage: TACTICAL_HAZARD_STRIP("rgba(217, 4, 41, 0.3)"),
              }}
            />

            {/* Top anodized specular highlight rail */}
            <div
              style={{
                position: "absolute",
                left: 16,
                right: 0,
                top: 0,
                height: 2,
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.22) 55%, rgba(255,255,255,0) 100%)",
              }}
            />

            {/* Center & Right column backlight radial auras */}
            <div
              style={{
                position: "absolute",
                left: 365,
                top: 0,
                width: 340,
                height: "100%",
                background:
                  "radial-gradient(circle at 50% 42%, rgba(255, 107, 0, 0.36) 0%, rgba(217, 4, 41, 0.28) 48%, rgba(11, 12, 16, 0) 76%)",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 715,
                top: 0,
                width: 390,
                height: "100%",
                background:
                  "radial-gradient(circle at 50% 48%, rgba(217, 4, 41, 0.44) 0%, rgba(255, 107, 0, 0.16) 52%, rgba(11, 12, 16, 0) 78%)",
              }}
            />

            {/* Crisp glowing vertical column dividers (Left | Center | Right) */}
            <div
              style={{
                position: "absolute",
                left: 365,
                top: 16,
                bottom: 16,
                width: 2.5,
                background: `linear-gradient(180deg, rgba(255,107,0,0) 0%, ${accentSecondary} 24%, ${accentPrimary} 80%, rgba(217,4,41,0) 100%)`,
                opacity: 0.78,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 715,
                top: 16,
                bottom: 16,
                width: 2.5,
                background: `linear-gradient(180deg, rgba(255,107,0,0) 0%, ${accentSecondary} 24%, ${accentPrimary} 80%, rgba(217,4,41,0) 100%)`,
                opacity: 0.78,
              }}
            />

            {/* Periodic slanted anamorphic sheen sweep during hold */}
            {activeSweep !== null ? (
              <div
                style={{
                  position: "absolute",
                  top: -28,
                  bottom: -28,
                  left: `${activeSweep * 100}%`,
                  width: 220,
                  background:
                    "linear-gradient(90deg, rgba(255,107,0,0) 0%, rgba(255,107,0,0.28) 35%, rgba(255,255,255,0.44) 52%, rgba(217,4,41,0.24) 72%, rgba(217,4,41,0) 100%)",
                  filter: "blur(5px)",
                  mixBlendMode: "screen",
                }}
              />
            ) : null}
          </div>

          {/* Right Stepped Signal Orange Wing + Pure White Beveled Slash */}
          <div
            style={{
              position: "relative",
              width: 44,
              background: `linear-gradient(180deg, #FF8820 0%, ${accentSecondary} 55%, #C84B00 100%)`,
              clipPath:
                "polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%)",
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
              width: 14,
              backgroundColor: HUD_COLORS.white,
              clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 12px), 0 100%)",
              flexShrink: 0,
            }}
          />
        </div>

        {/* COLUMN 1 (LEFT): Pure Stacked Bold Italic "4" / "KILLS" (No small icon box) */}
        <div
          style={{
            position: "absolute",
            left: 44,
            top: 0,
            width: 320,
            height: KILLER_CARD_HEIGHT,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 3,
          }}
        >
          <div
            style={{
              fontFamily: HUD_FONT_FAMILY,
              fontWeight: 700,
              fontStyle: "italic",
              fontSize: 104,
              lineHeight: 0.8,
              letterSpacing: "0.02em",
              color: HUD_COLORS.white,
              textShadow: `0 6px 16px rgba(0,0,0,0.9), 0 0 24px ${HUD_COLORS.smokeGlow}`,
              transform: `translateY(${interpolate(numSpring, [0, 1], [18, 0])}px) scale(${interpolate(numSpring, [0, 1], [0.8, 1])})`,
              opacity: interpolate(numSpring, [0, 0.3, 1], [0, 1, 1]),
            }}
          >
            {killCountText}
          </div>

          <div
            style={{
              marginTop: 4,
              fontFamily: HUD_FONT_FAMILY,
              fontWeight: 700,
              fontStyle: "italic",
              fontSize: 80,
              lineHeight: 0.86,
              letterSpacing: "0.06em",
              background: `linear-gradient(180deg, #FFD166 0%, ${accentSecondary} 60%, #D94800 100%)`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 5px 12px rgba(0,0,0,0.9))",
              transform: `translateX(${interpolate(killsSpring, [0, 1], [-22, 0])}px)`,
              opacity: interpolate(killsSpring, [0, 0.3, 1], [0, 1, 1]),
            }}
          >
            {killLabelText}
          </div>
        </div>

        {/* COLUMN 2 (CENTER): Unmasked 2.5D Pop-Out Player Portrait rising from card bottom */}
        <div
          style={{
            position: "absolute",
            left: 368,
            bottom: 3,
            width: 344,
            height: 356,
            overflow: "hidden",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            zIndex: 4,
          }}
        >
          <Img
            src={resolveRemotionAsset(playerAvatarSrc, "/remotion/player.png")}
            style={{
              width: 310,
              height: "auto",
              objectFit: "contain",
              marginBottom: -12,
              transformOrigin: "bottom center",
              transform: `translate(${playerAvatarOffsetX}px, ${playerAvatarOffsetY + interpolate(playerRise, [0, 1], [190, 0])}px) scale(${playerHoldZoom * playerAvatarScale}) rotate(${playerAvatarRotation}deg)`,
              opacity: interpolate(playerRise, [0, 0.2, 1], [0, 1, 1]),
              filter: "drop-shadow(0 12px 22px rgba(0,0,0,0.88)) drop-shadow(0 0 14px rgba(217,4,41,0.34))",
              translate: "22.1px 236.6px",
              scale: 1.254
            }}
          />
        </div>

        {/* Center Player Nameplate Directly Underneath Player (VELAZTA + Sub-Label) */}
        <div
          style={{
            position: "absolute",
            left: 382,
            top: KILLER_CARD_HEIGHT - 12,
            width: 298,
            zIndex: 6,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            clipPath: `inset(-8px ${(1 - nameplateReveal) * 100}% -14px 0%)`,
            filter: "drop-shadow(0 12px 20px rgba(0, 0, 0, 0.92))",
          }}
        >
          <div
            style={{
              width: "100%",
              height: 50,
              transform: `skewX(${SKEW_DEG}deg)`,
              background: "linear-gradient(90deg, #0C0D13 0%, #1C0C13 54%, #0C0D13 100%)",
              borderTop: `2.5px solid ${accentSecondary}`,
              borderBottom: `2.5px solid ${accentPrimary}`,
              borderLeft: `8px solid ${accentSecondary}`,
              borderRight: `8px solid ${accentPrimary}`,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
                fontFamily: HUD_FONT_FAMILY,
                fontWeight: 700,
                fontStyle: "italic",
                fontSize: 38,
                lineHeight: 1,
                letterSpacing: "0.06em",
                color: HUD_COLORS.white,
                textTransform: "uppercase",
                whiteSpace: "nowrap",
              }}
            >
              {playerName}
            </span>
          </div>
          {subLabel ? (
            <div
              style={{
                marginTop: -1,
                padding: "2px 16px 3px",
                transform: `skewX(${SKEW_DEG}deg)`,
                backgroundColor: accentPrimary,
                borderRight: `5px solid ${accentSecondary}`,
              }}
            >
              <span
                style={{
                  display: "block",
                  transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
                  fontFamily: HUD_FONT_FAMILY,
                  fontWeight: 500,
                  fontStyle: "italic",
                  fontSize: 14,
                  lineHeight: 1.05,
                  letterSpacing: "0.14em",
                  color: HUD_COLORS.white,
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {subLabel}
              </span>
            </div>
          ) : null}
        </div>

        {/* COLUMN 3 (RIGHT): Browser-safe VP9 Alpha Html5Video */}
        <div
          style={{
            position: "absolute",
            left: 716,
            bottom: 3,
            width: 460,
            height: 430,
            overflow: "hidden",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            zIndex: 4,
          }}
        >
          <div
            style={{
              width: 392,
              aspectRatio: "654 / 708",
              transformOrigin: "bottom center",
              transform: `translate(${killerVideoOffsetX}px, ${killerVideoOffsetY + interpolate(butcherRise, [0, 1], [150, 0])}px) scale(${killerVideoScale}) rotate(${killerVideoRotation}deg)`,
              opacity: butcherOpacity,
              pointerEvents: "none",
              filter: "drop-shadow(0 12px 22px rgba(0,0,0,0.88)) drop-shadow(0 0 16px rgba(217,4,41,0.42))",
              translate: "23.3px 227.6px",
              scale: 1.343,
            }}
          >
            <Html5Video
              src={resolveRemotionAsset(killerVideoSrc, "/models/butcher_idle_alpha.webm")}
              muted
              loop
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                display: "block",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
