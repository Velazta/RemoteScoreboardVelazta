import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { DaggerPopBanner, SceneWipe } from "../DaggerPopOverlay";
import {
  CLUTCH_BANNER_DURATION,
  CLUTCH_BANNER_START,
  CLUTCH_COLORS,
  CLUTCH_PRE_ENTRY_DURATION,
  CLUTCH_STATE2_MOUNT_DURATION,
  CLUTCH_STATE2_START,
  CLUTCH_STATE3_DURATION,
  CLUTCH_STATE3_START,
  KILLER_WIPE_BAND_WIDTH,
  SKULL_STAGE_SCALE,
  SKULL_TIMING,
  type KillerClutch4KOverlayProps,
  computeSkullImpaleState,
  getSkullShake,
} from "./constants";
import { ImpaleVFX3D } from "./ImpaleVFX3D";
import { KillerFourKillsCard } from "./KillerFourKillsCard";
import { SkullAndBlade3D } from "./SkullAndBlade3D";
import { createSkullStudioEnvMap } from "./skullTextures";

export {
  CLUTCH_FPS,
  CLUTCH_FULL_DURATION,
  CLUTCH_HEIGHT,
  CLUTCH_PRE_ENTRY_DURATION,
  CLUTCH_WIDTH,
  defaultKillerClutch4KProps,
  killerClutch4KSchema,
  type KillerClutch4KOverlayProps,
} from "./constants";

interface SkullPreEntryProps {
  accentPrimary: string;
  accentSecondary: string;
}

const SkullImpaleScene: React.FC<SkullPreEntryProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, gl, scene } = useThree();

  const studioEnvMap = useMemo(() => createSkullStudioEnvMap(gl), [gl]);

  gl.setClearColor(0x000000, 0);
  scene.background = null;
  scene.environment = studioEnvMap;

  useEffect(() => {
    gl.compile(scene, camera);
    return () => {
      scene.environment = null;
      studioEnvMap.dispose();
    };
  }, [gl, scene, camera, studioEnvMap]);

  const impaleState = computeSkullImpaleState(frame, fps);

  // Dynamic esports camera push-in on impale + subtle dramatic orbit during hero hold.
  const camZ = interpolate(
    frame,
    [0, 12, 17, 22, 34, 44],
    [8.4, 8.1, 7.15, 7.4, 7.75, 8.0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const camY = interpolate(frame, [0, 16, 22, 36], [0.42, 0.56, 0.34, 0.44], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const camShake = getSkullShake(
    frame,
    SKULL_TIMING.impaleFrame,
    9,
    0.28,
    "skull-cam-shake",
  );

  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = 36;
    camera.updateProjectionMatrix();
  }
  camera.position.set(camShake.x, camY + camShake.y, camZ);
  camera.lookAt(camShake.x * 0.2, 0.3 + camShake.y * 0.2, 0.1);
  camera.rotation.z += camShake.rot;
  camera.updateMatrixWorld();

  // Dynamic crown impact flash light peaking at impale (f17-22) + moving hero specular sweep (f25-38).
  const impactLightIntensity = impaleState.impaleFlash * 38;
  const sweepProgress = interpolate(
    frame,
    [SKULL_TIMING.specularSweepStart, SKULL_TIMING.specularSweepEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const sweepIntensity = interpolate(
    frame,
    [
      SKULL_TIMING.specularSweepStart,
      SKULL_TIMING.specularSweepStart + 3,
      SKULL_TIMING.specularSweepEnd - 2,
      SKULL_TIMING.specularSweepEnd,
    ],
    [0, 26, 20, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const sweepX = interpolate(sweepProgress, [0, 1], [-3.4, 3.4]);
  const sweepY = interpolate(sweepProgress, [0, 1], [2.8, -1.2]);

  return (
    <>
      {/* 1. Cool Studio Key + Hemisphere Fill tuned for dark machined titanium & mirror-chrome bevels */}
      <hemisphereLight args={["#DCEBFF", "#1A1016", 0.72]} />
      <directionalLight
        position={[-4.2, 5.8, 5.4]}
        color={CLUTCH_COLORS.coolStudioKey}
        intensity={2.95}
      />
      <directionalLight
        position={[4.6, 2.2, 4.2]}
        color="#D8E5F8"
        intensity={1.25}
      />

      {/* 2. Aggressive Esports Dual Rim Lights (Signal Orange right + Crimson left) */}
      <directionalLight
        position={[5.8, 2.4, -3.0]}
        color={accentSecondary}
        intensity={4.8}
      />
      <directionalLight
        position={[-5.6, -2.2, -3.0]}
        color={accentPrimary}
        intensity={5.0}
      />

      {/* Uniformly scaled 3D stage keeping armored skull, war-blade, tactical halo, aura, lightning & sparks locked */}
      <group scale={[SKULL_STAGE_SCALE, SKULL_STAGE_SCALE, SKULL_STAGE_SCALE]}>
        <pointLight
          position={[0.04, 1.0, 0.95]}
          color="#FF9F45"
          intensity={impactLightIntensity > 0.1 ? impactLightIntensity : 0}
          distance={12}
          decay={1.7}
        />

        <pointLight
          position={[sweepX, sweepY, 3.6]}
          color={CLUTCH_COLORS.white}
          intensity={sweepIntensity > 0.1 ? sweepIntensity : 0}
          distance={12}
          decay={1.6}
        />

        <SkullAndBlade3D
          state={impaleState}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />

        <ImpaleVFX3D
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </group>
    </>
  );
};

// Crisp alpha-safe PMGC/MPL broadcast 2D HUD framing accents & starburst flare flanking the 3D Skull Impale (zero flat exit bar).
const BroadcastImpactHUD: React.FC<SkullPreEntryProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Sharp radial starburst flash peaking strictly on blade crown penetration (f17-21)
  const flashOp = interpolate(frame, [16.5, 17.5, 19.5, 22.5], [0, 0.92, 0.45, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const flashScale = interpolate(frame, [16.5, 22.5], [0.45, 1.65], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  // Slanted -14deg esports corner brackets snapping outward on impact (f17-46)
  const bracketSpring = spring({
    frame: Math.max(0, frame - SKULL_TIMING.impaleFrame),
    fps,
    config: { damping: 14, stiffness: 260, mass: 0.75 },
  });
  const bracketOp = interpolate(frame, [16.5, 18.5, 42, 49], [0, 0.92, 0.85, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bracketSpread = interpolate(bracketSpring, [0, 1], [175, 268]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Radial Impact Starburst centered at crown penetration point */}
      {flashOp > 0.01 ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "43%",
            width: 560,
            height: 560,
            transform: `translate(-50%, -50%) scale(${flashScale})`,
            opacity: flashOp,
            background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,209,102,0.75) 14%, rgba(255,107,0,0.42) 34%, rgba(217,4,41,0.16) 56%, rgba(217,4,41,0) 74%)`,
          }}
        />
      ) : null}

      {/* Flanking -14deg Tactical Telemetry Brackets & Diagonal Slash Accents */}
      {bracketOp > 0.01 ? (
        <svg
          width={1920}
          height={1080}
          viewBox="0 0 1920 1080"
          style={{ position: "absolute", inset: 0, opacity: bracketOp }}
        >
          {/* Left slanted bracket & telemetry ticks */}
          <g transform={`translate(${960 - bracketSpread}, 540)`}>
            <path
              d="M 42 -150 L 8 -150 L -46 150 L -12 150"
              fill="none"
              stroke={accentPrimary}
              strokeWidth="4.5"
            />
            <path
              d="M 22 -124 L 0 -124 L -38 124 L -16 124"
              fill="none"
              stroke={accentSecondary}
              strokeWidth="2"
              opacity="0.85"
            />
            <polygon points="-58,-44 -28,-44 -34,-12 -64,-12" fill={accentPrimary} />
            <polygon points="-66,8 -42,8 -46,32 -70,32" fill="#FFFFFF" opacity="0.9" />
          </g>

          {/* Right slanted bracket & telemetry ticks */}
          <g transform={`translate(${960 + bracketSpread}, 540)`}>
            <path
              d="M -12 -150 L 22 -150 L -32 150 L -66 150"
              fill="none"
              stroke={accentSecondary}
              strokeWidth="4.5"
            />
            <path
              d="M -16 -124 L 6 -124 L -32 124 L -54 124"
              fill="none"
              stroke={accentPrimary}
              strokeWidth="2"
              opacity="0.85"
            />
            <polygon points="34,-44 64,-44 58,-12 28,-12" fill={accentSecondary} />
            <polygon points="24,8 48,8 44,32 20,32" fill="#FFFFFF" opacity="0.9" />
          </g>
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

export const SkullImpalePreEntry: React.FC<SkullPreEntryProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // Clean WebGL entry (f0-2) and exit fade (f51-57) right as KILLER CLUTCH banner opens at f52 (zero flat exit bar).
  const webglOpacity = interpolate(frame, [0, 2, 51, 57], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={width}
        height={height}
        dpr={1}
        camera={{ fov: 36, position: [0, 0.42, 8.4], near: 0.1, far: 100 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          premultipliedAlpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "transparent",
          opacity: webglOpacity,
        }}
      >
        <SkullImpaleScene
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </ThreeCanvas>
      <BroadcastImpactHUD
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
      />
    </AbsoluteFill>
  );
};

export const KillerClutch4KOverlay: React.FC<
  KillerClutch4KOverlayProps & {
    skipPreEntry?: boolean;
    playerAvatarScale?: number;
    playerAvatarOffsetX?: number;
    playerAvatarOffsetY?: number;
    playerAvatarRotation?: number;
    killerVideoRotation?: number;
  }
> = ({
  preEntryOnly,
  popupText,
  topTag,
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
  enableAlphaOut,
  debugBg,
  skipPreEntry = false,
}) => {
  return (
    <AbsoluteFill>
      {debugBg ? (
        <AbsoluteFill
          style={{
            background:
              "repeating-conic-gradient(#242730 0% 25%, #1A1D24 0% 50%) 50% / 32px 32px",
          }}
        />
      ) : null}

      {/* Pre-Entry (0-60f): PMGC/MPL-Tier Armored 3D Skull Impaled at Crown + Full VFX Suite */}
      {!skipPreEntry ? (
        <Sequence durationInFrames={CLUTCH_PRE_ENTRY_DURATION}>
          <SkullImpalePreEntry
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </Sequence>
      ) : null}

      {/* Full Killer Clutch 4K Broadcast Pipeline (52-420f) */}
      {!preEntryOnly ? (
        <>
          {/* Stage 1 (52-172f): Armored Skewed KILLER CLUTCH Pop-Up Banner + Exit Morph Wipe */}
          <Sequence
            from={CLUTCH_BANNER_START}
            durationInFrames={CLUTCH_BANNER_DURATION}
          >
            <DaggerPopBanner
              popupText={popupText}
              topTag={topTag}
              bannerWidth={820}
              fontSize={94}
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
            />
          </Sequence>

          {/* Stage 2 (172-376f, mounted through wipeEnd 402f): Pure 4 KILLS + Player + killer alpha webm */}
          <Sequence
            from={CLUTCH_STATE2_START}
            durationInFrames={CLUTCH_STATE2_MOUNT_DURATION}
          >
            <KillerFourKillsCard
              killCountText={killCountText}
              killLabelText={killLabelText}
              playerAvatarSrc={playerAvatarSrc}
              playerAvatarScale={playerAvatarScale}
              playerAvatarOffsetX={playerAvatarOffsetX}
              playerAvatarOffsetY={playerAvatarOffsetY}
              playerAvatarRotation={playerAvatarRotation}
              killerVideoSrc={killerVideoSrc}
              killerVideoScale={killerVideoScale}
              killerVideoOffsetX={killerVideoOffsetX}
              killerVideoOffsetY={killerVideoOffsetY}
              killerVideoRotation={killerVideoRotation}
              playerName={playerName}
              subLabel={subLabel}
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
            />
          </Sequence>

          {/* Stage 3 (376-420f): Fast 44-Frame 3-Blade Chevron Wipe Sized to Full 3-Column Card */}
          <Sequence
            from={CLUTCH_STATE3_START}
            durationInFrames={CLUTCH_STATE3_DURATION}
          >
            <SceneWipe
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
              enableAlphaOut={enableAlphaOut}
              bandWidth={KILLER_WIPE_BAND_WIDTH}
            />
          </Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
