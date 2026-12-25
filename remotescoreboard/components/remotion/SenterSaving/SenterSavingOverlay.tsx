import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  DaggerPopBanner,
  PlayerDualCard,
  SceneWipe,
} from "../DaggerPopOverlay";
import { BeamParticles3D } from "./BeamParticles3D";
import {
  SENTER_BANNER_DURATION,
  SENTER_BANNER_START,
  SENTER_COLORS,
  SENTER_PRE_ENTRY_DURATION,
  SENTER_STATE2_MOUNT_DURATION,
  SENTER_STATE2_START,
  SENTER_STATE3_DURATION,
  SENTER_STATE3_START,
  SENTER_TIMING,
  type SenterSavingOverlayProps,
  computeFlashlightState,
  getFlashlightMouthWorld,
  getSenterShake,
} from "./constants";
import {
  AnamorphicLensFlare3D,
  FlashlightBeam3D,
} from "./FlashlightBeam3D";
import { createFlashlightStudioEnvMap } from "./flashlightTextures";
import { TacticalFlashlight3D } from "./TacticalFlashlight3D";

export {
  SENTER_FPS,
  SENTER_FULL_DURATION,
  SENTER_HEIGHT,
  SENTER_PRE_ENTRY_DURATION,
  SENTER_WIDTH,
  defaultSenterSavingProps,
  senterSavingSchema,
  type SenterSavingOverlayProps,
} from "./constants";

interface SenterSceneProps {
  accentPrimary: string;
  accentSecondary: string;
}

const SenterSavingScene: React.FC<SenterSceneProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, gl, scene } = useThree();

  const studioEnvMap = useMemo(() => createFlashlightStudioEnvMap(gl), [gl]);

  // Enforce transparent clear color (alpha: 0) with Blender studio softbox environment reflections.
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

  const flashState = computeFlashlightState(frame, fps);
  const { mouth, forward } = getFlashlightMouthWorld(flashState);

  // Balanced hero cinematography framing the compact tactical flashlight & volumetric beam within the HUD zone.
  const camX = interpolate(frame, [0, 18, 25, 37, 50], [-0.08, -0.02, 0.24, 0.32, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const camY = interpolate(frame, [0, 18, 25, 37, 50], [0.16, 0.1, 0.1, 0.08, 0.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const camZ = interpolate(frame, [0, 18, 25, 37, 50], [7.6, 7.35, 7.05, 6.85, 7.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const camFov = interpolate(frame, [18, 26, 36.5, 44], [36, 35.6, 34.0, 36], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const blindShake = getSenterShake(
    frame,
    SENTER_TIMING.blindPeakStart,
    5,
    0.08,
    "senter-blind-shake",
  );

  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(camX + blindShake.x, camY + blindShake.y, camZ);
  camera.lookAt(0.05 + blindShake.x * 0.2, 0.0 + blindShake.y * 0.2, 0.25);
  camera.rotation.z += blindShake.rot;
  camera.updateMatrixWorld();

  // Dynamic bounce light just in front of lens mouth reflects beam radiance back onto strike bezel teeth.
  const bounceLightPos = mouth.clone().addScaledVector(forward, 0.32);
  const bounceIntensity = flashState.beamIntensity * 22 + flashState.reflectorGlow * 3.5;

  return (
    <>
      {/* 1. Cool Studio Top-Left Key Light highlighting 1024px knurling pyramids & cooling fins */}
      <directionalLight
        position={[-4.5, 5.8, 5.2]}
        color={SENTER_COLORS.coolStudioKey}
        intensity={3.3}
      />

      {/* 2. Esports Dual Rim Lights (Signal Orange right + Crimson left) matching DaggerPop & SavingMoment theme */}
      <directionalLight
        position={[4.8, 2.2, -3.6]}
        color={accentSecondary}
        intensity={3.8}
      />
      <directionalLight
        position={[-4.4, -3.8, -3.4]}
        color={accentPrimary}
        intensity={3.6}
      />

      {/* 3. Subtle Metallic Hemisphere & Right Edge Fill for smooth chrome/fin tonal gradients */}
      <hemisphereLight args={["#DCEBFF", "#1E1822", 0.85]} />
      <directionalLight
        position={[5.2, 1.8, 3.6]}
        color="#D8E8FF"
        intensity={1.15}
      />

      {/* 4. Dynamic Beam Bounce PointLight kept permanently mounted to avoid mid-animation shader recompile */}
      <pointLight
        position={[bounceLightPos.x, bounceLightPos.y, bounceLightPos.z]}
        color={SENTER_COLORS.beamCoreWarm}
        intensity={bounceIntensity > 0.1 ? bounceIntensity : 0}
        distance={6.5}
        decay={1.8}
      />

      <TacticalFlashlight3D
        position={flashState.position}
        rotation={flashState.rotation}
        scale={flashState.scale}
        switchDepress={flashState.switchDepress}
        switchLedActive={flashState.switchLedActive}
        reflectorGlow={flashState.reflectorGlow}
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
      >
        <FlashlightBeam3D
          frame={frame}
          fps={fps}
          beamLengthScale={flashState.beamLengthScale}
          beamIntensity={flashState.beamIntensity}
          beamFocus={flashState.beamFocus}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
        <BeamParticles3D
          frame={frame}
          fps={fps}
          beamLengthScale={flashState.beamLengthScale}
          beamIntensity={flashState.beamIntensity}
          beamFocus={flashState.beamFocus}
          accentSecondary={accentSecondary}
        />
      </TacticalFlashlight3D>

      <AnamorphicLensFlare3D
        mouthWorldPos={mouth}
        forwardWorldDir={forward}
        flareIntensity={flashState.flareIntensity}
        beamIntensity={flashState.beamIntensity}
        beamFocus={flashState.beamFocus}
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
        frame={frame}
        fps={fps}
      />
    </>
  );
};

export const SenterSavingPreEntry: React.FC<SenterSceneProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // Composited WebGL fade on entry (f0-2) and snappy exit (f53-58) clearing cleanly as SENTER SAVING opens at f52.
  const webglOpacity = interpolate(frame, [0, 2, 53, 58], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      camera={{ fov: 36, position: [-0.08, 0.16, 7.6], near: 0.1, far: 100 }}
      gl={{
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "transparent",
        opacity: webglOpacity,
      }}
    >
      <SenterSavingScene
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
      />
    </ThreeCanvas>
  );
};

export const SenterSavingOverlay: React.FC<
  SenterSavingOverlayProps & {
    skipPreEntry?: boolean;
    playerAvatarScale?: number;
    playerAvatarOffsetX?: number;
    playerAvatarOffsetY?: number;
    playerAvatarRotation?: number;
  }
> = ({
  preEntryOnly,
  popupText,
  topTag,
  playerAvatarSrc,
  playerAvatarScale = 1,
  playerAvatarOffsetX = 0,
  playerAvatarOffsetY = 0,
  playerAvatarRotation = 0,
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

      {/* Pre-Entry (0-60f): 3D Tactical Flashlight Drop-Bounce -> Switch Click -> Blinding Beam */}
      {!skipPreEntry ? (
        <Sequence durationInFrames={SENTER_PRE_ENTRY_DURATION}>
          <SenterSavingPreEntry
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </Sequence>
      ) : null}

      {/* Full PMGC/PMPL HUD pipeline (52-420f) matching DaggerPopOverlay and SavingMomentOverlay */}
      {!preEntryOnly ? (
        <>
          <Sequence
            from={SENTER_BANNER_START}
            durationInFrames={SENTER_BANNER_DURATION}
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
          <Sequence
            from={SENTER_STATE2_START}
            durationInFrames={SENTER_STATE2_MOUNT_DURATION}
          >
            <PlayerDualCard
              playerAvatarSrc={playerAvatarSrc}
              playerAvatarScale={playerAvatarScale}
              playerAvatarOffsetX={playerAvatarOffsetX}
              playerAvatarOffsetY={playerAvatarOffsetY}
              playerAvatarRotation={playerAvatarRotation}
              playerName={playerName}
              subLabel={subLabel}
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
            />
          </Sequence>
          <Sequence
            from={SENTER_STATE3_START}
            durationInFrames={SENTER_STATE3_DURATION}
          >
            <SceneWipe
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
              enableAlphaOut={enableAlphaOut}
            />
          </Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
