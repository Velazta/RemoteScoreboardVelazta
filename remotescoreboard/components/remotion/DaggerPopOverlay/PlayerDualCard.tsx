import React from "react";
import {
  Easing,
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
} from "./BroadcastFx";
import {
  AVATAR_ANCHOR_X,
  AVATAR_CARD_SIZE,
  CONNECTOR_GAP,
  CONNECTOR_HEIGHT,
  COUNTER_SKEW_DEG,
  HUD_CENTER_Y,
  HUD_COLORS,
  HUD_FONT_FAMILY,
  HUD_HEIGHT,
  HUD_WIDTH,
  NAME_CARD_HEIGHT,
  NAME_CARD_MIN_WIDTH,
  SKEW_DEG,
  STATE2_TIMING,
  WIPE_MASK_BOTTOM_SKEW_OFFSET,
  WIPE_MASK_TOP_SKEW_OFFSET,
  getWipeMaskCutX,
} from "./layout";

interface PlayerDualCardProps {
  playerAvatarSrc: string;
  playerAvatarScale?: number;
  playerAvatarOffsetX?: number;
  playerAvatarOffsetY?: number;
  playerAvatarRotation?: number;
  playerName: string;
  subLabel: string;
  accentPrimary: string;
  accentSecondary: string;
}

const AVATAR_CHAMFER_CLIP =
  "polygon(0 16px, 16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%)";

const NAME_CHAMFER_CLIP =
  "polygon(0 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%)";

export const PlayerDualCard: React.FC<PlayerDualCardProps> = ({
  playerAvatarSrc,
  playerAvatarScale = 1,
  playerAvatarOffsetX = 0,
  playerAvatarOffsetY = 0,
  playerAvatarRotation = 0,
  playerName,
  subLabel,
  accentPrimary,
  accentSecondary,
}) => {
  const localFrame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalFrame = localFrame + STATE2_TIMING.start;

  // Card 1: spring lock-in at AVATAR_ANCHOR_X + 4-frame crimson edge flash.
  const avatarSpring = spring({
    frame: localFrame,
    fps,
    config: {
      damping: 16,
      stiffness: 260,
      mass: 0.8,
    },
  });
  const avatarCardScale = interpolate(avatarSpring, [0, 1], [0.75, 1]);

  // Offset ghost wireframe trails 2 frames behind Card 1 spring for layered depth.
  const avatarGhostSpring = spring({
    frame: Math.max(0, localFrame - 2),
    fps,
    config: {
      damping: 18,
      stiffness: 240,
      mass: 0.9,
    },
  });
  const avatarGhostScale = interpolate(avatarGhostSpring, [0, 1], [0.78, 1]);

  const lockShake = getImpactShake(globalFrame, STATE2_TIMING.start, 6, 3.5);

  const edgeFlashOpacity = interpolate(
    globalFrame,
    [STATE2_TIMING.start, STATE2_TIMING.start + 1, STATE2_TIMING.avatarFlashEnd],
    [1, 0.95, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Residual morph slash exits left during the first 4 frames of State 2 so the hand-off stays flicker-free.
  const handoffSlashX = interpolate(
    globalFrame,
    [STATE2_TIMING.start, STATE2_TIMING.avatarFlashEnd],
    [AVATAR_ANCHOR_X - 42, AVATAR_ANCHOR_X - 196],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const handoffSlashOpacity = interpolate(
    globalFrame,
    [STATE2_TIMING.start, STATE2_TIMING.avatarFlashEnd],
    [0.95, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const avatarHoldZoom = interpolate(
    globalFrame,
    [STATE2_TIMING.avatarSpringEnd, STATE2_TIMING.end],
    [1.0, 1.04],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Mechanical Conduit Bridge extends fast to strike Card 2 right as it opens at frame 112.
  const connectorProgress = interpolate(
    globalFrame,
    [STATE2_TIMING.connectorStart, STATE2_TIMING.connectorEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.12, 0.96, 0.2, 1),
    },
  );

  const pulseProgress = interpolate(
    globalFrame,
    [STATE2_TIMING.connectorStart, STATE2_TIMING.nameCardStart + 4],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    },
  );
  const showConduitPulse =
    globalFrame >= STATE2_TIMING.connectorStart &&
    globalFrame <= STATE2_TIMING.nameCardStart + 4;

  // Card 2 opens via skewed clip-path wipe from the Connector Bar edge (frames 112–134).
  const nameCardReveal = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardStart, STATE2_TIMING.nameCardRevealEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );
  const nameGhostReveal = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardStart, STATE2_TIMING.nameCardRevealEnd - 4],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );

  // Badge and playerName micro-reveal / quick slide inside Card 2 (frames 116–126).
  const badgeProgress = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardStart + 4, STATE2_TIMING.nameCardStart + 12],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const nameSlideProgress = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardStart + 6, STATE2_TIMING.nameCardStart + 14],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const nameShutterProgress = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardStart + 5, STATE2_TIMING.nameCardStart + 12],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const showNameShutter =
    globalFrame >= STATE2_TIMING.nameCardStart + 5 &&
    globalFrame <= STATE2_TIMING.nameCardStart + 12;
  const showNameRgbKick =
    globalFrame >= STATE2_TIMING.nameCardStart + 11 &&
    globalFrame <= STATE2_TIMING.nameCardStart + 14;

  // Three spaced anamorphic light sweeps across Card 2 during the extended hold.
  const sweep1Progress = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep1Start, STATE2_TIMING.sweep1End],
    [-0.35, 1.35],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const sweep2Progress = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep2Start, STATE2_TIMING.sweep2End],
    [-0.35, 1.35],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const sweep3Progress = interpolate(
    globalFrame,
    [STATE2_TIMING.sweep3Start, STATE2_TIMING.sweep3End],
    [-0.35, 1.35],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const showSweep1 =
    globalFrame >= STATE2_TIMING.sweep1Start &&
    globalFrame <= STATE2_TIMING.sweep1End;
  const showSweep2 =
    globalFrame >= STATE2_TIMING.sweep2Start &&
    globalFrame <= STATE2_TIMING.sweep2End;
  const showSweep3 =
    globalFrame >= STATE2_TIMING.sweep3Start &&
    globalFrame <= STATE2_TIMING.sweep3End;

  // Animated subtle energy progress rail along bottom of Card 2 during hold.
  const holdBarWidthPct = interpolate(
    globalFrame,
    [STATE2_TIMING.nameCardRevealEnd, STATE2_TIMING.end],
    [100, 18],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const avatarLeft = AVATAR_ANCHOR_X - AVATAR_CARD_SIZE / 2;
  const avatarTop = HUD_CENTER_Y - AVATAR_CARD_SIZE / 2;
  const avatarRightEdge = avatarLeft + AVATAR_CARD_SIZE;
  const nameCardLeft = avatarRightEdge + CONNECTOR_GAP;
  const nameCardTop = HUD_CENTER_Y - NAME_CARD_HEIGHT / 2;
  const connectorOverlap = 12;

  // Slanted -14deg polygon mask keeps the Dual Card and pop-out character hidden strictly behind State 3's wipe blades.
  const wipeCutX = getWipeMaskCutX(globalFrame);
  const dualCardClipPath =
    wipeCutX === null
      ? undefined
      : `polygon(${wipeCutX + WIPE_MASK_TOP_SKEW_OFFSET}px 0px, ${HUD_WIDTH + 300}px 0px, ${HUD_WIDTH + 300}px ${HUD_HEIGHT}px, ${wipeCutX - WIPE_MASK_BOTTOM_SKEW_OFFSET}px ${HUD_HEIGHT}px)`;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        clipPath: dualCardClipPath,
      }}
    >
      {/* Mechanical Conduit Bridge with upper trace rail and energy pulse */}
      {globalFrame >= STATE2_TIMING.connectorStart ? (
        <>
          <div
            style={{
              position: "absolute",
              left: avatarRightEdge - connectorOverlap,
              top: HUD_CENTER_Y - CONNECTOR_HEIGHT / 2 - 9,
              width: CONNECTOR_GAP + connectorOverlap * 2,
              height: 2,
              transformOrigin: "left center",
              transform: `skewX(${SKEW_DEG}deg) scaleX(${connectorProgress})`,
              backgroundColor: "rgba(255, 255, 255, 0.45)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: avatarRightEdge - connectorOverlap,
              top: HUD_CENTER_Y - CONNECTOR_HEIGHT / 2,
              width: CONNECTOR_GAP + connectorOverlap * 2,
              height: CONNECTOR_HEIGHT,
              transformOrigin: "left center",
              transform: `skewX(${SKEW_DEG}deg) scaleX(${connectorProgress})`,
              background: `linear-gradient(90deg, ${accentPrimary} 0%, ${accentSecondary} 100%)`,
              boxShadow: `0 6px 16px rgba(0, 0, 0, 0.88), 0 0 14px ${HUD_COLORS.smokeGlow}`,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                height: 1.5,
                backgroundColor: "rgba(255, 255, 255, 0.65)",
              }}
            />
            {showConduitPulse ? (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: `${pulseProgress * 100 - 20}%`,
                  width: "35%",
                  background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${HUD_COLORS.white} 65%, rgba(255,255,255,0) 100%)`,
                }}
              />
            ) : null}
          </div>
          <div
            style={{
              position: "absolute",
              left: avatarRightEdge - connectorOverlap,
              top: HUD_CENTER_Y + CONNECTOR_HEIGHT / 2 + 7,
              width: (CONNECTOR_GAP + connectorOverlap * 2) * 0.65,
              height: 2,
              transformOrigin: "left center",
              transform: `skewX(${SKEW_DEG}deg) scaleX(${connectorProgress})`,
              backgroundColor: accentPrimary,
              opacity: 0.75,
            }}
          />
        </>
      ) : null}

      {/* Card 2: NAME PLAYER (right) */}
      {globalFrame >= STATE2_TIMING.nameCardStart ? (
        <div
          style={{
            position: "absolute",
            left: nameCardLeft,
            top: nameCardTop,
            minWidth: NAME_CARD_MIN_WIDTH,
            height: NAME_CARD_HEIGHT,
            filter:
              "drop-shadow(0 20px 36px rgba(0, 0, 0, 0.88)) drop-shadow(0 0 18px rgba(217, 4, 41, 0.3))",
          }}
        >
          {/* Offset ghost wireframe behind Card 2 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `translate(11px, 10px) skewX(${SKEW_DEG}deg)`,
              clipPath: `inset(-6px ${(1 - nameGhostReveal) * 100}% -6px 0%)`,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                clipPath: NAME_CHAMFER_CLIP,
                backgroundColor: "rgba(11, 12, 16, 0.45)",
                border: `2px solid ${accentPrimary}`,
                boxSizing: "border-box",
              }}
            />
          </div>

          {/* Main chamfered Card 2 shell + synced floating top sub-label */}
          <div
            style={{
              position: "relative",
              minWidth: NAME_CARD_MIN_WIDTH,
              height: NAME_CARD_HEIGHT,
              transform: `skewX(${SKEW_DEG}deg)`,
              clipPath: `inset(-32px ${(1 - nameCardReveal) * 100}% -12px 0%)`,
              display: "flex",
              alignItems: "stretch",
              gap: 6,
            }}
          >
            {/* Floating notched tactical sub-label header docked onto Card 2 top rail */}
            <div
              style={{
                position: "absolute",
                right: 60,
                top: -22,
                zIndex: 6,
                transform: `translateY(${interpolate(badgeProgress, [0, 1], [10, 0])}px)`,
                opacity: badgeProgress,
                display: "inline-flex",
                alignItems: "center",
                backgroundColor: accentPrimary,
                borderLeft: `4px solid ${HUD_COLORS.white}`,
                borderRight: `6px solid ${accentSecondary}`,
                padding: "3px 14px 3px 12px",
                boxShadow: "0 6px 16px rgba(0, 0, 0, 0.78)",
              }}
            >
              <span
                style={{
                  transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
                  fontFamily: HUD_FONT_FAMILY,
                  fontWeight: 500,
                  fontStyle: "italic",
                  fontSize: 20,
                  lineHeight: 1.05,
                  letterSpacing: "0.1em",
                  color: HUD_COLORS.white,
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {subLabel}
              </span>
            </div>
            {/* Primary anodized Obsidian body */}
            <div
              style={{
                position: "relative",
                flex: 1,
                isolation: "isolate",
                clipPath: NAME_CHAMFER_CLIP,
                backgroundColor: HUD_COLORS.obsidian,
                backgroundImage: `${CARBON_MICRO_PATTERN}, linear-gradient(108deg, #090A0F 0%, #140B11 58%, rgba(217, 4, 41, 0.38) 100%)`,
                borderTop: `2.5px solid ${accentPrimary}`,
                borderBottom: `2.5px solid ${accentPrimary}`,
                borderLeft: `12px solid ${accentPrimary}`,
                boxSizing: "border-box",
                paddingLeft: 32,
                paddingRight: 38,
                display: "flex",
                flexDirection: "column",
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
                  width: 28,
                  backgroundImage: TACTICAL_HAZARD_STRIP(
                    "rgba(217, 4, 41, 0.22)",
                  ),
                  pointerEvents: "none",
                }}
              />

              {/* Top metallic bezel specular edge */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  height: 2,
                  background:
                    "linear-gradient(90deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.16) 60%, rgba(255,255,255,0) 100%)",
                  pointerEvents: "none",
                }}
              />

              {/* Counter-skewed hero player name */}
              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  transform: `skewX(${COUNTER_SKEW_DEG}deg)`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 4,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    display: "inline-block",
                    overflow: "hidden",
                    paddingRight: 10,
                  }}
                >
                  {showNameRgbKick ? (
                    <>
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          fontFamily: HUD_FONT_FAMILY,
                          fontWeight: 700,
                          fontStyle: "italic",
                          fontSize: 70,
                          lineHeight: 0.96,
                          letterSpacing: "0.025em",
                          color: accentPrimary,
                          textTransform: "uppercase",
                          whiteSpace: "nowrap",
                          transform: "translateX(-2.5px)",
                          opacity: 0.7,
                        }}
                      >
                        {playerName}
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          fontFamily: HUD_FONT_FAMILY,
                          fontWeight: 700,
                          fontStyle: "italic",
                          fontSize: 70,
                          lineHeight: 0.96,
                          letterSpacing: "0.025em",
                          color: HUD_COLORS.cyanSplit,
                          textTransform: "uppercase",
                          whiteSpace: "nowrap",
                          transform: "translateX(2.5px)",
                          opacity: 0.55,
                        }}
                      >
                        {playerName}
                      </div>
                    </>
                  ) : null}

                  <div
                    style={{
                      fontFamily: HUD_FONT_FAMILY,
                      fontWeight: 700,
                      fontStyle: "italic",
                      fontSize: 70,
                      lineHeight: 0.96,
                      letterSpacing: "0.025em",
                      color: HUD_COLORS.white,
                      textTransform: "uppercase",
                      whiteSpace: "nowrap",
                      transform: `translateX(${interpolate(nameSlideProgress, [0, 1], [-28, 0])}px)`,
                      opacity: interpolate(
                        nameSlideProgress,
                        [0, 0.25, 1],
                        [0, 1, 1],
                      ),
                      filter:
                        "drop-shadow(0 5px 12px rgba(0, 0, 0, 0.88)) drop-shadow(0 0 8px rgba(255, 255, 255, 0.14))",
                    }}
                  >
                    {playerName}
                  </div>

                  {showNameShutter ? (
                    <div
                      style={{
                        position: "absolute",
                        top: 2,
                        bottom: 2,
                        left: `${interpolate(nameShutterProgress, [0, 0.5, 1], [0, 0, 100])}%`,
                        right: `${interpolate(nameShutterProgress, [0, 0.5, 1], [100, 0, 0])}%`,
                        backgroundColor:
                          globalFrame % 2 === 0
                            ? HUD_COLORS.white
                            : accentPrimary,
                        zIndex: 4,
                      }}
                    />
                  ) : null}
                </div>
              </div>

              {/* Dynamic bottom hold-timer energy bar */}
              <div
                style={{
                  position: "absolute",
                  left: 24,
                  right: 24,
                  bottom: 8,
                  height: 3,
                  backgroundColor: "rgba(255, 255, 255, 0.12)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${holdBarWidthPct}%`,
                    height: "100%",
                    background: `linear-gradient(90deg, ${accentPrimary} 0%, ${accentSecondary} 100%)`,
                  }}
                />
              </div>

              {/* Dual slanted anamorphic sweeps during synced hold */}
              {showSweep1 ? (
                <div
                  style={{
                    position: "absolute",
                    top: -24,
                    bottom: -24,
                    left: `${sweep1Progress * 100}%`,
                    width: 170,
                    background: `linear-gradient(90deg, rgba(255, 107, 0, 0) 0%, rgba(255, 107, 0, 0.3) 34%, rgba(255, 255, 255, 0.42) 52%, rgba(255, 107, 0, 0.18) 72%, rgba(255, 107, 0, 0) 100%)`,
                    filter: "blur(4px)",
                    mixBlendMode: "screen",
                    pointerEvents: "none",
                    zIndex: 3,
                  }}
                />
              ) : null}
              {showSweep2 ? (
                <div
                  style={{
                    position: "absolute",
                    top: -24,
                    bottom: -24,
                    left: `${sweep2Progress * 100}%`,
                    width: 170,
                    background: `linear-gradient(90deg, rgba(255, 107, 0, 0) 0%, rgba(255, 107, 0, 0.3) 34%, rgba(255, 255, 255, 0.42) 52%, rgba(255, 107, 0, 0.18) 72%, rgba(255, 107, 0, 0) 100%)`,
                    filter: "blur(4px)",
                    mixBlendMode: "screen",
                    pointerEvents: "none",
                    zIndex: 3,
                  }}
                />
              ) : null}
              {showSweep3 ? (
                <div
                  style={{
                    position: "absolute",
                    top: -24,
                    bottom: -24,
                    left: `${sweep3Progress * 100}%`,
                    width: 170,
                    background: `linear-gradient(90deg, rgba(255, 107, 0, 0) 0%, rgba(255, 107, 0, 0.3) 34%, rgba(255, 255, 255, 0.42) 52%, rgba(255, 107, 0, 0.18) 72%, rgba(255, 107, 0, 0) 100%)`,
                    filter: "blur(4px)",
                    mixBlendMode: "screen",
                    pointerEvents: "none",
                    zIndex: 3,
                  }}
                />
              ) : null}
            </div>

            {/* Right stepped Signal Orange wing + Pure White slash strip */}
            <div
              style={{
                position: "relative",
                width: 38,
                background: `linear-gradient(180deg, #FF821A 0%, ${accentSecondary} 55%, #C84B00 100%)`,
                clipPath:
                  "polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%)",
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage: TACTICAL_HAZARD_STRIP(
                    "rgba(11, 12, 16, 0.16)",
                  ),
                }}
              />
            </div>
            <div
              style={{
                width: 11,
                backgroundColor: HUD_COLORS.white,
                clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 10px), 0 100%)",
                flexShrink: 0,
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Card 1: Armored Backplate + Unmasked 2.5D Pop-Out Avatar Roblox (left) */}
      <div
        style={{
          position: "absolute",
          left: avatarLeft + lockShake.x,
          top: avatarTop + lockShake.y,
          width: AVATAR_CARD_SIZE,
          height: AVATAR_CARD_SIZE,
        }}
      >
        {/* Offset ghost wireframe + main armored backplate behind the pop-out character */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            filter:
              "drop-shadow(0 20px 36px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 20px rgba(217, 4, 41, 0.4))",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              transformOrigin: "center center",
              transform: `translate(11px, 10px) scale(${avatarGhostScale}) skewX(${SKEW_DEG}deg)`,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                clipPath: AVATAR_CHAMFER_CLIP,
                backgroundColor: "rgba(11, 12, 16, 0.45)",
                border: `2px solid ${accentPrimary}`,
                boxSizing: "border-box",
              }}
            />
          </div>

          <div
            style={{
              position: "relative",
              width: AVATAR_CARD_SIZE,
              height: AVATAR_CARD_SIZE,
              transformOrigin: "center center",
              transform: `scale(${avatarCardScale}) skewX(${SKEW_DEG}deg)`,
              clipPath: AVATAR_CHAMFER_CLIP,
              backgroundColor: HUD_COLORS.obsidian,
              backgroundImage: `${CARBON_MICRO_PATTERN}, radial-gradient(circle at 50% 42%, rgba(255, 107, 0, 0.42) 0%, rgba(217, 4, 41, 0.36) 48%, #090A0F 88%)`,
              border: `4px solid ${accentPrimary}`,
              boxSizing: "border-box",
              overflow: "hidden",
            }}
          >
            {/* Backlit diagonal energy stripe behind character cutout */}
            <div
              style={{
                position: "absolute",
                inset: -20,
                background: `linear-gradient(125deg, rgba(217, 4, 41, 0) 24%, rgba(255, 107, 0, 0.28) 48%, rgba(255, 255, 255, 0.18) 52%, rgba(217, 4, 41, 0) 72%)`,
                pointerEvents: "none",
              }}
            />

            {/* Top-right Signal Orange bracket + subtle tick behind character */}
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: 40,
                height: 8,
                zIndex: 2,
                backgroundColor: accentSecondary,
              }}
            />
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: 8,
                height: 40,
                zIndex: 2,
                backgroundColor: accentSecondary,
              }}
            />
            <div
              style={{
                position: "absolute",
                top: 10,
                left: 10,
                width: 14,
                height: 3,
                zIndex: 2,
                backgroundColor: HUD_COLORS.white,
                opacity: 0.8,
              }}
            />

            {/* Brief 4-frame crimson/white rim lock flash behind the pop-out character */}
            {edgeFlashOpacity > 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 3,
                  opacity: edgeFlashOpacity,
                  border: `7px solid ${HUD_COLORS.white}`,
                  boxShadow: `inset 0 0 32px ${accentPrimary}, inset 0 0 14px ${HUD_COLORS.white}`,
                  pointerEvents: "none",
                }}
              />
            ) : null}
          </div>
        </div>

        {/* Unmasked 2.5D pop-out character: breaks freely out top & sides, anchored flush to card bottom */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 4,
            transformOrigin: "center center",
            transform: `scale(${avatarCardScale})`,
            clipPath: "inset(-220px -140px 0px -140px)",
            pointerEvents: "none",
          }}
        >
          <Img
            src={resolveRemotionAsset(playerAvatarSrc, "/remotion/player.png")}
            style={{
              position: "absolute",
              left: (AVATAR_CARD_SIZE - 294) / 2 + 16,
              top: -80,
              width: 294,
              height: 444,
              objectFit: "contain",
              objectPosition: "top center",
              transformOrigin: "50% 62%",
              transform: `translate(${playerAvatarOffsetX}px, ${playerAvatarOffsetY + interpolate(avatarSpring, [0, 1], [22, 0])}px) scale(${avatarHoldZoom * playerAvatarScale}) rotate(${playerAvatarRotation}deg)`,
              filter: "drop-shadow(0 4px 14px rgba(0, 0, 0, 0.88)) drop-shadow(0 0 12px rgba(217, 4, 41, 0.32))",
              translate: "34.5px 36.2px",
              scale: 1.499,
              rotate: "1.6deg"
            }}
          />
        </div>

        {/* Foreground lower bezel and bottom-left orange bracket so character emerges cleanly from inside the frame */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 5,
            transformOrigin: "center center",
            transform: `scale(${avatarCardScale}) skewX(${SKEW_DEG}deg)`,
            clipPath: AVATAR_CHAMFER_CLIP,
            pointerEvents: "none",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 42,
              background:
                "linear-gradient(180deg, rgba(11, 12, 16, 0) 0%, rgba(11, 12, 16, 0.72) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 4,
              backgroundColor: accentPrimary,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: 40,
              height: 8,
              backgroundColor: accentSecondary,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: 8,
              height: 40,
              backgroundColor: accentSecondary,
            }}
          />
        </div>
      </div>

      {/* Residual State 1 crimson morph blade clearing cleanly off-left */}
      {handoffSlashOpacity > 0 ? (
        <div
          style={{
            position: "absolute",
            left: handoffSlashX - 34,
            top: HUD_CENTER_Y - AVATAR_CARD_SIZE / 2,
            width: 68,
            height: AVATAR_CARD_SIZE,
            opacity: handoffSlashOpacity,
            background: `linear-gradient(180deg, ${accentSecondary} 0%, ${accentPrimary} 40%, #9E021D 100%)`,
            borderLeft: `4px solid ${HUD_COLORS.white}`,
            transform: `skewX(${SKEW_DEG}deg)`,
            boxShadow: `0 0 24px ${accentPrimary}`,
          }}
        />
      ) : null}
    </div>
  );
};
