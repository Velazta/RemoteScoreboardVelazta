import React, { useMemo } from "react";
import * as THREE from "three";
import { interpolate, random } from "remotion";
import {
  KATANA_COLORS,
  KATANA_TIMING,
  getBladeTipAndBaseWorldPos,
} from "./constants";
import { getEmberSpriteTexture, getInkFleckTexture } from "./katanaTextures";

interface HinokamiParticles3DProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface EmberSeed {
  id: number;
  spawnFrame: number;
  lifetime: number;
  origin: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  swirlAmp: number;
  swirlFreq: number;
  size: number;
  color: string;
}

interface ArcSparkSeed {
  id: number;
  spawnFrame: number;
  lifetime: number;
  origin: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  length: number;
  thickness: number;
  color: string;
}

interface InkFleckSeed {
  id: number;
  spawnFrame: number;
  lifetime: number;
  origin: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  rotStart: number;
  rotSpeed: number;
  size: number;
}

const EMBER_COUNT = 34;
const ARC_SPARK_COUNT = 20;
const INK_FLECK_COUNT = 12;
const UP_VEC = new THREE.Vector3(0, 1, 0);

export const HinokamiParticles3D: React.FC<HinokamiParticles3DProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  const emberTex = useMemo(() => getEmberSpriteTexture(), []);
  const inkTex = useMemo(() => getInkFleckTexture(), []);

  // Re-flag canvas textures cleanly across WebGL remounts.
  useMemo(() => {
    emberTex.needsUpdate = true;
    inkTex.needsUpdate = true;
  }, [emberTex, inkTex]);

  // Precompute all 66 Hinokami particles deterministically anchored onto the exact katana arc positions.
  const { embers, arcSparks, inkFlecks } = useMemo(() => {
    const sampleArcKinematics = (sf: number, radialBias: number) => {
      const curr = getBladeTipAndBaseWorldPos(sf, fps);
      const prev = getBladeTipAndBaseWorldPos(Math.max(0, sf - 0.5), fps);
      const point = curr.base.clone().lerp(curr.tip, radialBias);
      const prevPt = prev.base.clone().lerp(prev.tip, radialBias);
      const tangent = point.clone().sub(prevPt);
      if (tangent.lengthSq() < 0.0001) {
        tangent.set(1, 0.4, 0);
      }
      tangent.normalize();
      const radialOut = curr.tip.clone().sub(curr.base).normalize();
      return { point, tangent, radialOut };
    };

    const emberList: EmberSeed[] = [];
    for (let i = 0; i < EMBER_COUNT; i++) {
      const spawnFrame =
        KATANA_TIMING.arcStart +
        random(`em-sf-${i}`) * (KATANA_TIMING.cleaveExit - KATANA_TIMING.arcStart - 2);
      const rBias = 0.42 + random(`em-rb-${i}`) * 0.72;
      const { point, tangent, radialOut } = sampleArcKinematics(spawnFrame, rBias);
      const speed = 1.6 + random(`em-sp-${i}`) * 3.8;
      const vel = tangent
        .multiplyScalar(speed * 0.65)
        .addScaledVector(radialOut, speed * (0.45 + random(`em-ro-${i}`) * 0.65));

      const colRoll = random(`em-c-${i}`);
      const color =
        colRoll < 0.35
          ? KATANA_COLORS.whiteHot
          : colRoll < 0.72
            ? KATANA_COLORS.goldCore
            : accentSecondary;

      emberList.push({
        id: i,
        spawnFrame,
        lifetime: 12 + Math.floor(random(`em-lt-${i}`) * 12),
        origin: point.add(
          new THREE.Vector3(
            (random(`em-jx-${i}`) - 0.5) * 0.35,
            (random(`em-jy-${i}`) - 0.5) * 0.35,
            (random(`em-jz-${i}`) - 0.5) * 0.25,
          ),
        ),
        vx: vel.x,
        vy: vel.y + 0.9,
        vz: vel.z + (random(`em-vz-${i}`) - 0.4) * 1.4,
        swirlAmp: 0.14 + random(`em-sa-${i}`) * 0.24,
        swirlFreq: 6 + random(`em-sq-${i}`) * 8,
        size: 0.11 + random(`em-sz-${i}`) * 0.17,
        color,
      });
    }

    const sparkList: ArcSparkSeed[] = [];
    for (let i = 0; i < ARC_SPARK_COUNT; i++) {
      const spawnFrame =
        KATANA_TIMING.arcStart +
        1 +
        random(`as-sf-${i}`) * (KATANA_TIMING.cleavePassCenter - KATANA_TIMING.arcStart);
      const rBias = 0.65 + random(`as-rb-${i}`) * 0.42;
      const { point, tangent, radialOut } = sampleArcKinematics(spawnFrame, rBias);
      const speed = 6.5 + random(`as-sp-${i}`) * 8.5;
      const vel = tangent
        .multiplyScalar(speed * 0.8)
        .addScaledVector(radialOut, speed * 0.55);

      const colRoll = random(`as-c-${i}`);
      sparkList.push({
        id: i,
        spawnFrame,
        lifetime: 8 + Math.floor(random(`as-lt-${i}`) * 7),
        origin: point,
        vx: vel.x,
        vy: vel.y,
        vz: vel.z + (random(`as-vz-${i}`) - 0.3) * 3.0,
        drag: 2.0 + random(`as-dr-${i}`) * 2.0,
        gravity: 6.5 + random(`as-gr-${i}`) * 4.0,
        length: 0.28 + random(`as-ln-${i}`) * 0.48,
        thickness: 0.01 + random(`as-th-${i}`) * 0.014,
        color:
          colRoll < 0.35
            ? KATANA_COLORS.white
            : colRoll < 0.7
              ? KATANA_COLORS.goldCore
              : colRoll < 0.9
                ? accentSecondary
                : accentPrimary,
      });
    }

    const inkList: InkFleckSeed[] = [];
    for (let i = 0; i < INK_FLECK_COUNT; i++) {
      const spawnFrame =
        KATANA_TIMING.arcStart +
        2 +
        random(`ik-sf-${i}`) * (KATANA_TIMING.arcEnd - KATANA_TIMING.arcStart);
      const rBias = 0.72 + random(`ik-rb-${i}`) * 0.48;
      const { point, tangent, radialOut } = sampleArcKinematics(spawnFrame, rBias);
      const speed = 2.4 + random(`ik-sp-${i}`) * 4.2;
      const vel = tangent
        .multiplyScalar(speed * 0.5)
        .addScaledVector(radialOut, speed * 0.85);

      inkList.push({
        id: i,
        spawnFrame,
        lifetime: 10 + Math.floor(random(`ik-lt-${i}`) * 9),
        origin: point,
        vx: vel.x,
        vy: vel.y,
        vz: vel.z + (random(`ik-vz-${i}`) - 0.4) * 1.2,
        rotStart: random(`ik-rs-${i}`) * Math.PI * 2,
        rotSpeed: (random(`ik-rv-${i}`) - 0.5) * 10,
        size: 0.16 + random(`ik-sz-${i}`) * 0.22,
      });
    }

    return { embers: emberList, arcSparks: sparkList, inkFlecks: inkList };
  }, [fps, accentPrimary, accentSecondary]);

  if (frame < KATANA_TIMING.arcStart || frame > 58) {
    return null;
  }

  return (
    <group>
      {/* 34 Swirling Hinoko Embers */}
      {embers.map((em) => {
        const local = frame - em.spawnFrame;
        if (local < 0 || local > em.lifetime) {
          return null;
        }
        const t = local / fps;
        const p = local / em.lifetime;
        const opacity = interpolate(p, [0, 0.14, 0.65, 1], [0, 1, 0.85, 0]);
        const scl = em.size * interpolate(p, [0, 0.2, 1], [0.45, 1.15, 0.18]);
        const swirlX = Math.cos(t * em.swirlFreq + em.id) * em.swirlAmp * p;
        const swirlY = Math.sin(t * em.swirlFreq + em.id) * em.swirlAmp * p;

        return (
          <mesh
            key={`em-${em.id}`}
            position={[
              em.origin.x + em.vx * t + swirlX,
              em.origin.y + em.vy * t + swirlY,
              em.origin.z + em.vz * t,
            ]}
            scale={[scl, scl, 1]}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={emberTex}
              color={em.color}
              transparent
              opacity={opacity}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* 20 Velocity-Stretched Tangential Arc Sparks */}
      {arcSparks.map((sp) => {
        const local = frame - sp.spawnFrame;
        if (local < 0 || local > sp.lifetime) {
          return null;
        }
        const t = local / fps;
        const expD = Math.exp(-sp.drag * t);
        const dragInt = (1 - expD) / sp.drag;
        const x = sp.origin.x + sp.vx * dragInt;
        const y = sp.origin.y + sp.vy * dragInt - 0.5 * sp.gravity * t * t;
        const z = sp.origin.z + sp.vz * dragInt;

        const ivx = sp.vx * expD;
        const ivy = sp.vy * expD - sp.gravity * t;
        const ivz = sp.vz * expD;
        const mag = Math.max(0.001, Math.hypot(ivx, ivy, ivz));
        const quat = new THREE.Quaternion().setFromUnitVectors(
          UP_VEC,
          new THREE.Vector3(ivx / mag, ivy / mag, ivz / mag),
        );
        const p = local / sp.lifetime;
        const opacity = interpolate(p, [0, 0.12, 0.65, 1], [0, 1, 0.9, 0]);
        const stretch = sp.length * Math.max(0.3, Math.min(1.5, mag / 9.5));

        return (
          <mesh key={`as-${sp.id}`} position={[x, y, z]} quaternion={quat}>
            <boxGeometry args={[sp.thickness, stretch, sp.thickness]} />
            <meshBasicMaterial
              color={sp.color}
              transparent
              opacity={opacity}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* 12 Swirling Sumi-e Black Ink Brush Flecks */}
      {inkFlecks.map((ik) => {
        const local = frame - ik.spawnFrame;
        if (local < 0 || local > ik.lifetime) {
          return null;
        }
        const t = local / fps;
        const p = local / ik.lifetime;
        const opacity = interpolate(p, [0, 0.15, 0.68, 1], [0, 0.94, 0.82, 0]);
        const scl = ik.size * interpolate(p, [0, 0.25, 1], [0.6, 1.15, 0.25]);

        return (
          <mesh
            key={`ik-${ik.id}`}
            position={[
              ik.origin.x + ik.vx * t,
              ik.origin.y + ik.vy * t - 1.4 * t * t,
              ik.origin.z + ik.vz * t,
            ]}
            rotation={[0, 0, ik.rotStart + ik.rotSpeed * t]}
            scale={[scl, scl * 0.65, 1]}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={inkTex}
              transparent
              opacity={opacity}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};
