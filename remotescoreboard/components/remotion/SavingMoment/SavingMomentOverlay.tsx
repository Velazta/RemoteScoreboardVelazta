import React, { useEffect, useMemo, useState } from "react";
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
import { resolveRemotionAsset } from "../resolveRemotionAsset";
import {
  DaggerPopBanner,
  PlayerDualCard,
  SceneWipe,
} from "../DaggerPopOverlay";
import {
  BASH_COLORS,
  BASH_TIMING,
  IMPACT_POINT,
  SAVING_BANNER_DURATION,
  SAVING_BANNER_START,
  SAVING_STATE2_MOUNT_DURATION,
  SAVING_STATE2_START,
  SAVING_STATE3_DURATION,
  SAVING_STATE3_START,
  SHIELD_BASH_DURATION,
  SHIELD_PNG_TILT_FIX_DEG,
  SHIELD_STAGE_SCALE,
  type SavingMomentOverlayProps,
  getDeterministicShake,
} from "./constants";
import { ImpactParticles3D } from "./ImpactParticles3D";
import { ImpactWall3D } from "./ImpactWall3D";
import { IronShield3D } from "./IronShield3D";
import {
  type ShieldAssets,
  createStudioEnvMap,
  getCachedShieldAssets,
  loadShieldAssets,
} from "./shieldTextures";

export {
  SAVING_FPS,
  SAVING_HEIGHT,
  SAVING_TOTAL_FRAMES,
  SAVING_WIDTH,
  SHIELD_PNG_TILT_FIX_DEG,
  defaultSavingMomentProps,
  savingMomentSchema,
  type SavingMomentOverlayProps,
} from "./constants";

interface SavingMomentSceneProps {
  assets: ShieldAssets;
  accentPrimary: string;
  accentSecondary: string;
}

const computeShieldTransform = (frame: number, fps: number) => {
  // Phase A (0-6f): rapid stealth entry from left-rear.
  let x = -5.2;
  let y = -0.28;
  let z = -2.8;
  let rotX = 0.2;
  let rotY = 0.96;
  let rotZ = 0.16;
  let scale = 0.92;

  if (frame <= BASH_TIMING.entryEnd) {
    const p = interpolate(frame, [0, BASH_TIMING.entryEnd], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    x = interpolate(p, [0, 1], [-5.2, -1.65]);
    y = interpolate(p, [0, 1], [-0.28, -0.04]);
    z = interpolate(p, [0, 1], [-2.8, -0.75]);
    rotX = interpolate(p, [0, 1], [0.2, 0.12]);
    rotY = interpolate(p, [0, 1], [0.96, 0.56]);
    rotZ = interpolate(p, [0, 1], [0.16, 0.08]);
    scale = interpolate(p, [0, 1], [0.88, 0.96]);
  } else if (frame <= BASH_TIMING.windupEnd) {
    // Phase A (6-11f): tense shoulder pullback anticipation before the ram.
    const p = interpolate(
      frame,
      [BASH_TIMING.windupStart, BASH_TIMING.windupEnd],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.inOut(Easing.quad),
      },
    );
    x = interpolate(p, [0, 1], [-1.65, -2.28]);
    y = interpolate(p, [0, 1], [-0.04, -0.1]);
    z = interpolate(p, [0, 1], [-0.75, -1.38]);
    rotX = interpolate(p, [0, 1], [0.12, 0.22]);
    rotY = interpolate(p, [0, 1], [0.56, 0.92]);
    rotZ = interpolate(p, [0, 1], [0.08, 0.24]);
    scale = interpolate(p, [0, 1], [0.96, 0.94]);
  } else if (frame <= BASH_TIMING.impactFrame) {
    // Phase B (11-19f): explosive sudden lunge with heavy aggressive roll.
    const p = interpolate(
      frame,
      [BASH_TIMING.lungeStart, BASH_TIMING.impactFrame],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.7, 0, 0.9, 0.2),
      },
    );
    x = interpolate(p, [0, 1], [-2.28, 0.12]);
    y = interpolate(p, [0, 1], [-0.1, 0.03]);
    z = interpolate(p, [0, 1], [-1.38, 0.72]);
    rotX = interpolate(p, [0, 1], [0.22, -0.04]);
    rotY = interpolate(p, [0, 1], [0.92, -0.2]);
    rotZ = interpolate(p, [0, 1], [0.24, -0.16]);
    scale = interpolate(p, [0, 1], [0.94, 1.06]);
  } else if (frame < BASH_TIMING.shatterStart) {
    // Phase C (19-22f): 3-frame hit-stop locked at impact seam with high-frequency tremor.
    const hitTremor = getDeterministicShake(
      frame,
      BASH_TIMING.hitStopStart,
      3,
      0.045,
      "shield-hitstop",
    );
    x = 0.12 + hitTremor.x;
    y = 0.03 + hitTremor.y;
    z = 0.72;
    rotX = -0.04;
    rotY = -0.2;
    rotZ = -0.16 + hitTremor.rot;
    scale = 1.06;
  } else if (frame <= BASH_TIMING.overshootEnd) {
    // Phase D1 (22-26f): brutal overshoot punching through the shattering wall plane.
    const p = interpolate(
      frame,
      [BASH_TIMING.shatterStart, BASH_TIMING.overshootEnd],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.quad),
      },
    );
    x = interpolate(p, [0, 1], [0.12, 0.54]);
    y = interpolate(p, [0, 1], [0.03, 0.06]);
    z = interpolate(p, [0, 1], [0.72, 1.62]);
    rotX = interpolate(p, [0, 1], [-0.04, -0.06]);
    rotY = interpolate(p, [0, 1], [-0.2, -0.34]);
    rotZ = interpolate(p, [0, 1], [-0.16, -0.22]);
    scale = interpolate(p, [0, 1], [1.06, 1.08]);
  } else if (frame <= BASH_TIMING.recoilEnd) {
    // Phase D2 (26-38f): heavy metallic recoil settling heroically toward camera.
    const recoilSpring = spring({
      frame: frame - BASH_TIMING.overshootEnd,
      fps,
      config: { damping: 12, stiffness: 165, mass: 1.45 },
    });
    x = interpolate(recoilSpring, [0, 1], [0.54, -0.02]);
    y = interpolate(recoilSpring, [0, 1], [0.06, 0.0]);
    z = interpolate(recoilSpring, [0, 1], [1.62, 1.18]);
    rotX = interpolate(recoilSpring, [0, 1], [-0.06, 0.04]);
    rotY = interpolate(recoilSpring, [0, 1], [-0.34, 0.14]);
    rotZ = interpolate(recoilSpring, [0, 1], [-0.22, -0.04]);
    scale = interpolate(recoilSpring, [0, 1], [1.08, 1.02]);
  } else {
    // Phase E (38-54f): aggressive whip-slash exit clearing stage for SAVING MOMENT banner.
    const p = interpolate(frame, [BASH_TIMING.exitStart, 50], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.72, 0, 0.9, 0.28),
    });
    x = interpolate(p, [0, 1], [-0.02, 5.8]);
    y = interpolate(p, [0, 1], [0.0, 0.24]);
    z = interpolate(p, [0, 1], [1.18, 2.55]);
    rotX = interpolate(p, [0, 1], [0.04, -0.18]);
    rotY = interpolate(p, [0, 1], [0.14, -1.14]);
    rotZ = interpolate(p, [0, 1], [-0.04, -0.38]);
    scale = interpolate(p, [0, 1], [1.02, 0.9]);
  }

  return {
    position: [x, y, z] as [number, number, number],
    rotation: [rotX, rotY, rotZ] as [number, number, number],
    scale,
  };
};

const SavingMomentScene: React.FC<SavingMomentSceneProps> = ({
  assets,
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, gl, scene } = useThree();

  // Bake studio environment map synchronously on first render so frame 0 steel reflections never render dark.
  const studioEnvMap = useMemo(() => createStudioEnvMap(gl), [gl]);

  // Keep transparent WebGL clear color and null background while attaching studio metallic reflections.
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

  // Balanced hero framing aligned to SenterSavingOverlay's compact 3D scale + crisp impact camera shake.
  const camPushZ = interpolate(
    frame,
    [0, 11, 19, 25, 38, 53],
    [8.15, 8.25, 7.6, 7.45, 7.85, 8.0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const camPanX = interpolate(frame, [0, 11, 19, 28, 38], [-0.16, -0.24, 0.1, 0.03, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camShake = getDeterministicShake(
    frame,
    BASH_TIMING.hitStopStart,
    9,
    0.22,
    "cam-trauma",
  );

  camera.position.set(camPanX + camShake.x, camShake.y, camPushZ);
  camera.lookAt(camShake.x * 0.2, camShake.y * 0.2, 0.15);
  camera.rotation.z += camShake.rot;
  camera.updateMatrixWorld();

  const shieldPose = computeShieldTransform(frame, fps);

  // Dynamic lighting rig: impact flash peak (f19-23), lunge rim surge (f11-23), recoil specular sweep (f25-36).
  const impactLightIntensity = interpolate(
    frame,
    [18, 19, 21, 23, 29],
    [0, 42, 46, 26, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const impactGlow = interpolate(frame, [18, 20, 23, 28], [0, 1, 0.72, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rimSurge = interpolate(frame, [10, 15, 22, 32], [4.0, 6.8, 5.8, 4.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const sweepProgress = interpolate(
    frame,
    [BASH_TIMING.specularSweepStart, BASH_TIMING.specularSweepEnd],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    },
  );
  const sweepLightIntensity = interpolate(
    frame,
    [
      BASH_TIMING.specularSweepStart,
      BASH_TIMING.specularSweepStart + 3,
      BASH_TIMING.specularSweepEnd - 2,
      BASH_TIMING.specularSweepEnd,
    ],
    [0, 20, 16, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const sweepX = interpolate(sweepProgress, [0, 1], [-3.4, 3.4]);
  const sweepY = interpolate(sweepProgress, [0, 1], [2.4, -1.8]);

  return (
    <>
      {/* 1. Cool Studio Key Light + Hemisphere Fill matching SenterSaving & KatanaParry PBR studio rig */}
      <hemisphereLight args={["#DCEBFF", "#1E1822", 0.85]} />
      <directionalLight
        position={[-4.2, 5.2, 5.8]}
        color={BASH_COLORS.coolSteelKey}
        intensity={3.1}
      />
      <directionalLight
        position={[4.8, 1.8, 3.8]}
        color="#D8E8FF"
        intensity={1.15}
      />

      {/* 2. Esports Dual Rim Lights (Signal Orange right + Crimson left) carving beveled gunmetal edges */}
      <directionalLight
        position={[5.8, 2.2, -3.2]}
        color={accentSecondary}
        intensity={rimSurge}
      />
      <directionalLight
        position={[-5.4, -2.8, -3.0]}
        color={accentPrimary}
        intensity={4.2}
      />

      {/* Uniformly scaled 3D stage locks shield, concrete barrier, shatter physics, sparks, and dynamic lights together */}
      <group scale={[SHIELD_STAGE_SCALE, SHIELD_STAGE_SCALE, SHIELD_STAGE_SCALE]}>
        {/* 3. Moving specular sweep light kept mounted so Three.js never recompiles shaders mid-flight */}
        <pointLight
          position={[sweepX, sweepY, 3.6]}
          color={BASH_COLORS.white}
          intensity={sweepLightIntensity > 0.05 ? sweepLightIntensity : 0}
          distance={10}
          decay={1.6}
        />

        {/* 4. Dynamic impact flash light kept mounted at collision hit-stop */}
        <pointLight
          position={[IMPACT_POINT[0], IMPACT_POINT[1], IMPACT_POINT[2] + 0.65]}
          color="#FFE6C4"
          intensity={impactLightIntensity > 0.05 ? impactLightIntensity : 0}
          distance={9.5}
          decay={1.8}
        />

        <ImpactWall3D
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />

        <IronShield3D
          assets={assets}
          position={shieldPose.position}
          rotation={shieldPose.rotation}
          scale={shieldPose.scale}
          impactGlow={impactGlow}
          accentSecondary={accentSecondary}
        />

        <ImpactParticles3D
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </group>
    </>
  );
};

export const SavingMomentOverlay: React.FC<
  SavingMomentOverlayProps & {
    skipPreEntry?: boolean;
    playerAvatarScale?: number;
    playerAvatarOffsetX?: number;
    playerAvatarOffsetY?: number;
    playerAvatarRotation?: number;
  }
> = ({
  shieldSrc,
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
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const resolvedShieldUrl = resolveRemotionAsset(shieldSrc, "/remotion/iron-shield.png");
  const syncCachedAssets = skipPreEntry
    ? null
    : getCachedShieldAssets(resolvedShieldUrl, SHIELD_PNG_TILT_FIX_DEG);
  const [loadedAssets, setLoadedAssets] = useState<ShieldAssets | null>(null);
  const assets = syncCachedAssets ?? loadedAssets;

  useEffect(() => {
    if (skipPreEntry || syncCachedAssets) return;
    let active = true;
    loadShieldAssets(resolvedShieldUrl, SHIELD_PNG_TILT_FIX_DEG)
      .then((loaded) => {
        if (active) {
          setLoadedAssets(loaded);
        }
      })
      .catch((err) => {
        console.warn("[SavingMomentOverlay] shield PBR asset load warning:", err);
      });

    return () => {
      active = false;
    };
  }, [resolvedShieldUrl, skipPreEntry, syncCachedAssets]);

  // Fade the composited 3D canvas cleanly on entry (f0-3) and exit (f45-51) as SAVING MOMENT opens at f46.
  const webglFadeOpacity = interpolate(frame, [0, 3, 45, 51], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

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

      {/* Pre-Entry (0-54f): 3D Shield Bash unmounts WebGL cleanly after f54 so States 1-3 render fast */}
      {!skipPreEntry ? (
        <Sequence durationInFrames={SHIELD_BASH_DURATION}>
          {assets ? (
            <ThreeCanvas
              width={width}
              height={height}
              dpr={1}
              camera={{ fov: 36, position: [-0.16, 0, 8.15], near: 0.1, far: 100 }}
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
                opacity: webglFadeOpacity,
              }}
            >
              <SavingMomentScene
                assets={assets}
                accentPrimary={accentPrimary}
                accentSecondary={accentSecondary}
              />
            </ThreeCanvas>
          ) : null}
        </Sequence>
      ) : null}

      {/* State 1 (46-166f): Reused Armored Skewed Banner ("SAVING MOMENT") + Exit Morph Wipe */}
      <Sequence from={SAVING_BANNER_START} durationInFrames={SAVING_BANNER_DURATION}>
        <DaggerPopBanner
          popupText={popupText}
          topTag={topTag}
          bannerWidth={820}
          fontSize={94}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </Sequence>

      {/* State 2 (166-370f, mounted through wipeEnd 414f): Reused 2.5D Pop-Out Dual Card */}
      <Sequence
        from={SAVING_STATE2_START}
        durationInFrames={SAVING_STATE2_MOUNT_DURATION}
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

      {/* State 3 (370-514f): Reused Chevron Spearhead Wipe, Broadcast Shutter Hold & Alpha Out */}
      <Sequence from={SAVING_STATE3_START} durationInFrames={SAVING_STATE3_DURATION}>
        <SceneWipe
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          enableAlphaOut={enableAlphaOut}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
