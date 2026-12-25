import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import {
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  KATANA_COLORS,
  KATANA_STAGE_SCALE,
  KATANA_TIMING,
  computeKatanaPose,
  getBladeTipAndBaseWorldPos,
  getKatanaShake,
} from "./constants";
import { HinokamiParticles3D } from "./HinokamiParticles3D";
import { HinokamiTrail3D } from "./HinokamiTrail3D";
import { Katana3D } from "./Katana3D";
import { createKatanaStudioEnvMap } from "./katanaTextures";
import { ParryClashVFX } from "./ParryClashVFX";

interface KatanaParryPreEntryProps {
  accentPrimary: string;
  accentSecondary: string;
}

const KatanaParryScene: React.FC<KatanaParryPreEntryProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, gl, scene } = useThree();

  const studioEnvMap = useMemo(() => createKatanaStudioEnvMap(gl), [gl]);
  const parryPoint = useMemo(
    () => getBladeTipAndBaseWorldPos(KATANA_TIMING.parryFrame, fps).mid,
    [fps],
  );

  // Enforce transparent clear color (alpha: 0) with studio steel reflections on scene.environment only.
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

  // Balanced hero cinematography framing the compact katana & Hinokami arc on par with SenterSaving & SavingMoment.
  const camX = interpolate(
    frame,
    [0, 12, 16, 28, 42, 50],
    [0.24, -0.12, -0.1, 0.36, -0.24, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const camY = interpolate(
    frame,
    [0, 12, 16, 30, 42, 50],
    [-0.38, -0.14, -0.12, 0.16, -0.04, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const camZ = interpolate(
    frame,
    [0, 11, 13, 17, 30, 42, 47, 54],
    [8.0, 7.8, 7.2, 7.55, 8.75, 8.35, 7.8, 7.95],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    },
  );
  const camFov = interpolate(
    frame,
    [0, 11, 13, 17, 30, 42, 47, 54],
    [37, 36.5, 34.0, 36.0, 40.5, 39.0, 36.5, 37.5],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  const parryShake = getKatanaShake(
    frame,
    KATANA_TIMING.parryFrame,
    8,
    0.22,
    "katana-cam-parry",
  );
  const cleaveShake = getKatanaShake(
    frame,
    KATANA_TIMING.cleavePassCenter,
    5,
    0.1,
    "katana-cam-cleave",
  );

  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(
    camX + parryShake.x + cleaveShake.x,
    camY + parryShake.y + cleaveShake.y,
    camZ,
  );
  camera.lookAt(
    (parryShake.x + cleaveShake.x) * 0.2,
    (parryShake.y + cleaveShake.y) * 0.2,
    0.18,
  );
  camera.rotation.z += parryShake.rot + cleaveShake.rot;
  camera.updateMatrixWorld();

  const katanaPose = computeKatanaPose(frame, fps);
  const bladeWorld = getBladeTipAndBaseWorldPos(frame, fps);

  // Dynamic Hinokami fire point light tracking the moving blade midpoint during Phases C & D.
  const fireLightIntensity = interpolate(
    frame,
    [15, 19, 32, 47, 54],
    [0, 20, 28, 24, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Parry flash point light peaking sharply during Hit-Stop (f12-16) then decaying cleanly.
  const parryFlashIntensity = interpolate(
    frame,
    [11, 12, 15, 18, 22],
    [0, 40, 34, 12, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return (
    <>
      {/* 1. Cool Studio Key + Hemisphere Fill + Dual Esports Rim Lights matching SenterSaving & SavingMoment */}
      <hemisphereLight args={["#DCEBFF", "#1E141C", 0.82]} />
      <directionalLight
        position={[-4.2, 5.6, 5.2]}
        color={KATANA_COLORS.steelRim}
        intensity={3.4}
      />
      <directionalLight
        position={[4.8, 2.2, -3.6]}
        color={accentSecondary}
        intensity={3.8}
      />
      <directionalLight
        position={[-4.6, -3.4, -3.2]}
        color={accentPrimary}
        intensity={3.6}
      />
      <directionalLight
        position={[4.2, 3.6, 5.8]}
        color="#EFF6FF"
        intensity={1.6}
      />

      {/* Uniformly scaled 3D stage locks blade, parry clash, flame ribbon, particles, and point lights cleanly */}
      <group scale={[KATANA_STAGE_SCALE, KATANA_STAGE_SCALE, KATANA_STAGE_SCALE]}>
        {/* 2. Dynamic Hinokami Fire PointLight kept mounted so Three.js never recompiles shaders mid-flight */}
        <pointLight
          position={[bladeWorld.mid.x, bladeWorld.mid.y, bladeWorld.mid.z + 1.1]}
          color={accentSecondary}
          intensity={fireLightIntensity > 0.05 ? fireLightIntensity : 0}
          distance={10}
          decay={1.6}
        />

        {/* 3. Parry Impact Flash PointLight kept mounted at blade contact point */}
        <pointLight
          position={[parryPoint.x, parryPoint.y, parryPoint.z + 0.85]}
          color={KATANA_COLORS.whiteHot}
          intensity={parryFlashIntensity > 0.05 ? parryFlashIntensity : 0}
          distance={9.5}
          decay={1.8}
        />

        <Katana3D
          position={katanaPose.position}
          rotation={katanaPose.rotation}
          scale={katanaPose.scale}
          heatProgress={katanaPose.heatProgress}
          heatIntensity={katanaPose.heatIntensity}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          frame={frame}
        />

        <ParryClashVFX
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />

        <HinokamiTrail3D
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />

        <HinokamiParticles3D
          frame={frame}
          fps={fps}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </group>
    </>
  );
};

// Reusable 0-60f Pre-Entry module (3D Hinokami Katana Parry cleanly clearing as DAGGER POP banner opens at f52).
export const KatanaParryPreEntry: React.FC<KatanaParryPreEntryProps> = ({
  accentPrimary,
  accentSecondary,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const webglOpacity = interpolate(frame, [0, 2, 52, 58], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      camera={{ fov: 37, position: [0.24, -0.38, 8.0], near: 0.1, far: 100 }}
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
      <KatanaParryScene
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
      />
    </ThreeCanvas>
  );
};
