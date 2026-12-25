import React, { useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, random } from "remotion";
import { BASH_COLORS, BASH_TIMING, IMPACT_POINT } from "./constants";
import {
  getDustPuffTexture,
  getShockwaveRingTexture,
  getTaperedStreakTexture,
} from "./shieldTextures";

interface ImpactParticles3DProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface SparkSeed {
  id: number;
  startFrame: number;
  lifetime: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  baseLength: number;
  thickness: number;
  colorKey: "white" | "gold" | "orange" | "crimson";
}

interface DustSeed {
  id: number;
  startFrame: number;
  duration: number;
  dx: number;
  dy: number;
  dz: number;
  startScale: number;
  endScale: number;
  rot: number;
  warm: boolean;
}

interface SpeedStreakSeed {
  id: number;
  startY: number;
  startZ: number;
  phaseOffset: number;
  length: number;
  thickness: number;
  colorKey: "white" | "orange" | "crimson";
}

const SPARK_COUNT = 44;
const DUST_COUNT = 14;
const STREAK_COUNT = 10;
const UP_VEC = new THREE.Vector3(0, 1, 0);

export const ImpactParticles3D: React.FC<ImpactParticles3DProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  const dustTexture = useMemo(() => getDustPuffTexture(), []);
  const shockwaveTexture = useMemo(() => getShockwaveRingTexture(), []);
  const streakTexture = useMemo(() => getTaperedStreakTexture(), []);

  const sparks = useMemo<SparkSeed[]>(() => {
    const list: SparkSeed[] = [];
    for (let i = 0; i < SPARK_COUNT; i++) {
      const isInitialHit = i < 14;
      const angle = random(`sp-ang-${i}`) * Math.PI * 2;
      const speed = isInitialHit
        ? 6.5 + random(`sp-spd-${i}`) * 7.5
        : 5.5 + random(`sp-spd-${i}`) * 10.5;
      const zBias = (random(`sp-zb-${i}`) - 0.25) * 8.5;

      const colorRoll = random(`sp-col-${i}`);
      const colorKey: SparkSeed["colorKey"] =
        colorRoll < 0.28
          ? "white"
          : colorRoll < 0.56
            ? "gold"
            : colorRoll < 0.84
              ? "orange"
              : "crimson";

      list.push({
        id: i,
        startFrame: isInitialHit
          ? BASH_TIMING.impactFrame
          : BASH_TIMING.shatterStart + Math.floor(random(`sp-sf-${i}`) * 3),
        lifetime: 12 + Math.floor(random(`sp-lt-${i}`) * 10),
        ox: IMPACT_POINT[0] + (random(`sp-ox-${i}`) - 0.5) * 0.45,
        oy: IMPACT_POINT[1] + (random(`sp-oy-${i}`) - 0.5) * 0.65,
        oz: IMPACT_POINT[2] + (random(`sp-oz-${i}`) - 0.5) * 0.25,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 1.2,
        vz: zBias,
        drag: 1.8 + random(`sp-dr-${i}`) * 2.2,
        gravity: 8.5 + random(`sp-gr-${i}`) * 5.0,
        baseLength: 0.34 + random(`sp-ln-${i}`) * 0.56,
        thickness: 0.009 + random(`sp-th-${i}`) * 0.013,
        colorKey,
      });
    }
    return list;
  }, []);

  const dustPuffs = useMemo<DustSeed[]>(() => {
    const list: DustSeed[] = [];
    for (let i = 0; i < DUST_COUNT; i++) {
      const angle = (i / DUST_COUNT) * Math.PI * 2 + random(`du-a-${i}`) * 0.5;
      const dist = 0.8 + random(`du-d-${i}`) * 1.9;
      list.push({
        id: i,
        startFrame: BASH_TIMING.shatterStart - 1 + (i % 3),
        duration: 14 + Math.floor(random(`du-dur-${i}`) * 6),
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist * 0.9,
        dz: (random(`du-z-${i}`) - 0.35) * 1.4,
        startScale: 0.35 + random(`du-ss-${i}`) * 0.35,
        endScale: 1.5 + random(`du-es-${i}`) * 1.25,
        rot: random(`du-r-${i}`) * Math.PI * 2,
        warm: i % 3 === 0,
      });
    }
    return list;
  }, []);

  const speedStreaks = useMemo<SpeedStreakSeed[]>(() => {
    const list: SpeedStreakSeed[] = [];
    for (let i = 0; i < STREAK_COUNT; i++) {
      const colRoll = random(`st-c-${i}`);
      list.push({
        id: i,
        startY: (random(`st-y-${i}`) - 0.5) * 3.0,
        startZ: -0.6 + random(`st-z-${i}`) * 2.4,
        phaseOffset: random(`st-p-${i}`) * 0.45,
        length: 1.5 + random(`st-l-${i}`) * 1.9,
        thickness: 0.055 + random(`st-t-${i}`) * 0.05,
        colorKey:
          colRoll < 0.3 ? "white" : colRoll < 0.7 ? "orange" : "crimson",
      });
    }
    return list;
  }, []);

  const resolveColor = (key: "white" | "gold" | "orange" | "crimson"): string => {
    if (key === "white") return BASH_COLORS.white;
    if (key === "gold") return BASH_COLORS.goldSpark;
    if (key === "orange") return accentSecondary;
    return accentPrimary;
  };

  // Phase B lunge velocity streaks (f11-20)
  const lungeProgress = interpolate(
    frame,
    [BASH_TIMING.lungeStart, BASH_TIMING.impactFrame + 1],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const showStreaks =
    frame >= BASH_TIMING.lungeStart && frame <= BASH_TIMING.impactFrame + 1;

  // Dual skewed 3D shockwave rings (f20-33 & f22-31)
  const ring1Progress = interpolate(frame, [20, 33], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ring1Opacity = interpolate(frame, [20, 22, 28, 33], [0, 0.96, 0.55, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring1Scale = interpolate(ring1Progress, [0, 1], [0.22, 4.9]);

  const ring2Progress = interpolate(frame, [22, 31], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const ring2Opacity = interpolate(frame, [22, 24, 31], [0, 0.78, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring2Scale = interpolate(ring2Progress, [0, 1], [0.18, 3.25]);

  return (
    <group>
      {/* Phase B: High-velocity lunge wind/energy streaks */}
      {showStreaks
        ? speedStreaks.map((s) => {
            const p = Math.min(1, Math.max(0, (lungeProgress - s.phaseOffset * 0.4) / 0.75));
            const x = interpolate(p, [0, 1], [-4.2, 1.4]);
            const opacity = interpolate(p, [0, 0.25, 0.8, 1], [0, 0.9, 0.8, 0]);
            if (opacity <= 0.02) {
              return null;
            }
            return (
              <mesh
                key={s.id}
                position={[x, s.startY, s.startZ]}
                rotation={[0, -0.22, -0.06]}
              >
                <planeGeometry args={[s.length, s.thickness]} />
                <meshBasicMaterial
                  map={streakTexture}
                  color={resolveColor(s.colorKey)}
                  transparent
                  opacity={opacity}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })
        : null}

      {/* Phase C/D: Skewed primary & secondary 3D shockwave rings */}
      {ring1Opacity > 0.01 ? (
        <mesh
          position={[IMPACT_POINT[0], IMPACT_POINT[1], IMPACT_POINT[2] + 0.16]}
          rotation={[0.14, -0.24, -0.24]}
          scale={[ring1Scale, ring1Scale * 0.78, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={shockwaveTexture}
            transparent
            opacity={ring1Opacity}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {ring2Opacity > 0.01 ? (
        <mesh
          position={[IMPACT_POINT[0], IMPACT_POINT[1], IMPACT_POINT[2] + 0.28]}
          rotation={[-0.12, -0.18, -0.32]}
          scale={[ring2Scale, ring2Scale * 0.84, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={shockwaveTexture}
            color={BASH_COLORS.white}
            transparent
            opacity={ring2Opacity}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* Phase D: Expanding impact dust / debris puffs */}
      {dustPuffs.map((puff) => {
        const local = frame - puff.startFrame;
        if (local < 0 || local > puff.duration) {
          return null;
        }
        const progress = interpolate(local, [0, puff.duration], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        const opacity = interpolate(progress, [0, 0.18, 0.65, 1], [0, 0.52, 0.26, 0]);
        const scale = interpolate(progress, [0, 1], [puff.startScale, puff.endScale]);
        return (
          <mesh
            key={puff.id}
            position={[
              IMPACT_POINT[0] + puff.dx * progress,
              IMPACT_POINT[1] + puff.dy * progress,
              IMPACT_POINT[2] + puff.dz * progress,
            ]}
            rotation={[0, 0, puff.rot + progress * 0.6]}
            scale={[scale, scale, 1]}
          >
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={dustTexture}
              color={puff.warm ? accentSecondary : "#6E555E"}
              transparent
              opacity={opacity * 0.85}
              depthWrite={false}
            />
          </mesh>
        );
      })}

      {/* Phase C/D: 44 ballistic metallic needle sparks oriented strictly along their instantaneous velocity */}
      {sparks.map((spark) => {
        const local = frame - spark.startFrame;
        if (local < 0 || local > spark.lifetime) {
          return null;
        }

        const t = local / fps;
        const expDrag = Math.exp(-spark.drag * t);
        const dragIntegral = (1 - expDrag) / spark.drag;

        const x = spark.ox + spark.vx * dragIntegral;
        const y = spark.oy + spark.vy * dragIntegral - 0.5 * spark.gravity * t * t;
        const z = spark.oz + spark.vz * dragIntegral;

        const ivx = spark.vx * expDrag;
        const ivy = spark.vy * expDrag - spark.gravity * t;
        const ivz = spark.vz * expDrag;
        const speedMag = Math.max(0.001, Math.hypot(ivx, ivy, ivz));

        const dir = new THREE.Vector3(ivx / speedMag, ivy / speedMag, ivz / speedMag);
        const quat = new THREE.Quaternion().setFromUnitVectors(UP_VEC, dir);

        const lifeProgress = local / spark.lifetime;
        const opacity = interpolate(lifeProgress, [0, 0.12, 0.65, 1], [0, 1, 0.9, 0]);
        const stretchLen =
          spark.baseLength *
          Math.max(0.25, Math.min(1.6, speedMag / 9.5)) *
          interpolate(lifeProgress, [0, 1], [1.1, 0.35]);

        return (
          <mesh
            key={spark.id}
            position={[x, y, z]}
            quaternion={quat}
          >
            <boxGeometry args={[spark.thickness, stretchLen, spark.thickness]} />
            <meshBasicMaterial
              color={resolveColor(spark.colorKey)}
              transparent
              opacity={opacity}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};
