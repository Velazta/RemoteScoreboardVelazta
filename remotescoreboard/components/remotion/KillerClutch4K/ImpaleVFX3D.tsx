import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, random, spring } from "remotion";
import { CLUTCH_COLORS, SKULL_TIMING } from "./constants";
import { getSkullTextureBundle } from "./skullTextures";

interface ImpaleVFX3DProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface ShardSeed {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  sx: number;
  sy: number;
  sz: number;
  lifetime: number;
}

interface ImpaleSparkSeed {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  length: number;
  thickness: number;
  lifetime: number;
  colorKey: "white" | "gold" | "orange" | "crimson";
}

interface EmberSeed {
  id: number;
  startX: number;
  startY: number;
  startZ: number;
  driftX: number;
  riseSpeed: number;
  wobbleFreq: number;
  wobblePhase: number;
  size: number;
  delay: number;
  lifetime: number;
  colorKey: "gold" | "orange" | "crimson";
}

interface PlungeStreakSeed {
  id: number;
  x: number;
  z: number;
  length: number;
  thickness: number;
  phaseOffset: number;
  colorKey: "white" | "orange" | "crimson";
}

interface LightningBoltSeed {
  id: number;
  segments: Array<{
    pos: [number, number, number];
    quat: THREE.Quaternion;
    len: number;
    thickness: number;
  }>;
  phaseSeed: number;
  colorKey: "white" | "orange" | "crimson";
}

const CROWN_EPICENTER: readonly [number, number, number] = [0.02, 0.84, 0.22];
const UP_VEC = new THREE.Vector3(0, 1, 0);

// Alpha-safe GLSL shader for volumetric Crimson-Orange Plasma & Dark Smoke Aura behind the skull (NormalBlending).
const AURA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBurst;
  uniform float uOpacity;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.08 + vec2(2.3, 1.9);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 0.98) discard;

    float ang = atan(p.y, p.x);
    // Polar radial flame-energy rays + swirling dark smoke vortex
    vec2 polarUv = vec2(ang * 2.2 + r * 2.8 - uTime * 2.6, r * 4.4 - uTime * 4.2);
    float n1 = fbm(polarUv);
    float n2 = fbm(polarUv * 2.1 + vec2(1.8, -2.5));
    float rays = pow(0.5 + 0.5 * sin(ang * 10.0 + n1 * 4.5 - uTime * 3.8), 2.2);

    float outerMask = smoothstep(0.95, 0.14, r + (n1 - 0.5) * 0.24);
    float burstRadius = mix(0.68, 0.96, uBurst);
    float energyField = outerMask * smoothstep(burstRadius, 0.08, r) * (0.42 + 0.58 * n1 + rays * 0.38 * uBurst);

    float coreGlow = smoothstep(0.58, 0.04, r) * (0.55 + 0.45 * n2);
    float darkSmoke = smoothstep(0.88, 0.22, r) * smoothstep(0.32, 0.72, n1);

    vec3 smokeDark = vec3(0.045, 0.048, 0.068);
    vec3 goldHot = vec3(1.0, 0.88, 0.48);

    vec3 col = mix(smokeDark, uPrimary, smoothstep(0.14, 0.55, energyField));
    col = mix(col, uSecondary, smoothstep(0.36, 0.78, energyField + rays * 0.28 * uBurst));
    col = mix(col, goldHot, smoothstep(0.45, 0.88, coreGlow * uBurst));

    float alpha = clamp(max(darkSmoke * 0.62, energyField * 0.92 + coreGlow * 0.45 * uBurst), 0.0, 1.0);
    alpha *= smoothstep(0.96, 0.62, r) * uOpacity;
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

// 100% deterministic, alpha-safe AAA PMGC/MPL 3D VFX stack for the Skull Crown Impale.
export const ImpaleVFX3D: React.FC<ImpaleVFX3DProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  const textures = useMemo(() => getSkullTextureBundle(), []);

  useMemo(() => {
    textures.shockwaveMap.needsUpdate = true;
    textures.shockwaveCrimsonMap.needsUpdate = true;
    textures.streakMap.needsUpdate = true;
  }, [textures]);

  const auraMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: AURA_VERTEX_SHADER,
      fragmentShader: AURA_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uBurst: { value: 0 },
        uOpacity: { value: 0 },
        uPrimary: { value: new THREE.Color(accentPrimary) },
        uSecondary: { value: new THREE.Color(accentSecondary) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
  }, [accentPrimary, accentSecondary]);

  useEffect(() => {
    return () => {
      auraMaterial.dispose();
    };
  }, [auraMaterial]);

  // Update GLSL uniforms deterministically every frame (no useFrame delta accumulation).
  const auraBurst = interpolate(frame, [16, 18.5, 28, 44], [0.15, 1.0, 0.65, 0.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const auraOpacity = interpolate(frame, [0, 8, 17, 42, 54], [0, 0.58, 0.96, 0.78, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  auraMaterial.uniforms.uTime.value = frame / fps;
  auraMaterial.uniforms.uBurst.value = auraBurst;
  auraMaterial.uniforms.uOpacity.value = auraOpacity;
  auraMaterial.uniforms.uPrimary.value.set(accentPrimary);
  auraMaterial.uniforms.uSecondary.value.set(accentSecondary);

  const armorShards = useMemo<ShardSeed[]>(() => {
    return Array.from({ length: 18 }, (_, i) => {
      const ang = (i / 18) * Math.PI * 2 + (random(`sh-a-${i}`) - 0.5) * 0.4;
      const spd = 2.8 + random(`sh-s-${i}`) * 5.2;
      return {
        id: i,
        vx: Math.cos(ang) * spd,
        vy: 3.0 + random(`sh-vy-${i}`) * 4.8,
        vz: Math.sin(ang) * spd * 0.85 + 0.9,
        spinX: (random(`sh-rx-${i}`) - 0.5) * 20,
        spinY: (random(`sh-ry-${i}`) - 0.5) * 20,
        spinZ: (random(`sh-rz-${i}`) - 0.5) * 18,
        sx: 0.08 + random(`sh-sx-${i}`) * 0.14,
        sy: 0.05 + random(`sh-sy-${i}`) * 0.09,
        sz: 0.03 + random(`sh-sz-${i}`) * 0.05,
        lifetime: 16 + Math.floor(random(`sh-lt-${i}`) * 12),
      };
    });
  }, []);

  const sparks = useMemo<ImpaleSparkSeed[]>(() => {
    return Array.from({ length: 48 }, (_, i) => {
      const ang = random(`is-a-${i}`) * Math.PI * 2;
      const spd = 5.4 + random(`is-s-${i}`) * 10.5;
      const roll = random(`is-c-${i}`);
      return {
        id: i,
        vx: Math.cos(ang) * spd,
        vy: 1.5 + random(`is-vy-${i}`) * 8.2,
        vz: Math.sin(ang) * spd * 0.8 + 1.4,
        drag: 1.9 + random(`is-d-${i}`) * 2.2,
        gravity: 8.8 + random(`is-g-${i}`) * 4.5,
        length: 0.32 + random(`is-l-${i}`) * 0.54,
        thickness: 0.013 + random(`is-t-${i}`) * 0.015,
        lifetime: 12 + Math.floor(random(`is-lt-${i}`) * 12),
        colorKey:
          roll < 0.25
            ? "white"
            : roll < 0.52
              ? "gold"
              : roll < 0.8
                ? "orange"
                : "crimson",
      };
    });
  }, []);

  const embers = useMemo<EmberSeed[]>(() => {
    return Array.from({ length: 22 }, (_, i) => {
      const ang = random(`em-a-${i}`) * Math.PI * 2;
      const rad = 0.4 + random(`em-r-${i}`) * 1.9;
      const roll = random(`em-c-${i}`);
      return {
        id: i,
        startX: Math.cos(ang) * rad,
        startY: -0.9 + random(`em-y-${i}`) * 1.8,
        startZ: -0.3 + random(`em-z-${i}`) * 1.2,
        driftX: (random(`em-dx-${i}`) - 0.5) * 1.1,
        riseSpeed: 1.4 + random(`em-rs-${i}`) * 2.4,
        wobbleFreq: 4 + random(`em-wf-${i}`) * 5,
        wobblePhase: random(`em-wp-${i}`) * Math.PI * 2,
        size: 0.028 + random(`em-sz-${i}`) * 0.045,
        delay: Math.floor(random(`em-dl-${i}`) * 10),
        lifetime: 22 + Math.floor(random(`em-lt-${i}`) * 14),
        colorKey: roll < 0.35 ? "gold" : roll < 0.72 ? "orange" : "crimson",
      };
    });
  }, []);

  const plungeStreaks = useMemo<PlungeStreakSeed[]>(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const roll = random(`ps-c-${i}`);
      return {
        id: i,
        x: (random(`ps-x-${i}`) - 0.5) * 1.65,
        z: (random(`ps-z-${i}`) - 0.35) * 1.0,
        length: 1.5 + random(`ps-l-${i}`) * 1.7,
        thickness: 0.048 + random(`ps-t-${i}`) * 0.048,
        phaseOffset: random(`ps-p-${i}`) * 0.35,
        colorKey: roll < 0.35 ? "white" : roll < 0.72 ? "orange" : "crimson",
      };
    });
  }, []);

  // 6 Procedural 3D jagged lightning bolts erupting outward from the impaled crown
  const lightningBolts = useMemo<LightningBoltSeed[]>(() => {
    return Array.from({ length: 6 }, (_, b) => {
      const baseAngle = (b / 6) * Math.PI * 2 + 0.32;
      const numPts = 6;
      const pts: THREE.Vector3[] = [
        new THREE.Vector3(CROWN_EPICENTER[0], CROWN_EPICENTER[1], CROWN_EPICENTER[2]),
      ];
      for (let s = 1; s < numPts; s++) {
        const frac = s / (numPts - 1);
        const radius = frac * (1.75 + random(`lb-r-${b}`) * 0.65);
        const jitterA = (random(`lb-ja-${b}-${s}`) - 0.5) * 0.42;
        const px = CROWN_EPICENTER[0] + Math.cos(baseAngle + jitterA) * radius;
        const py =
          CROWN_EPICENTER[1] +
          Math.sin(baseAngle + jitterA) * radius * 0.85 -
          frac * 0.45 +
          (random(`lb-jy-${b}-${s}`) - 0.5) * 0.3;
        const pz = CROWN_EPICENTER[2] + (random(`lb-jz-${b}-${s}`) - 0.35) * 0.7;
        pts.push(new THREE.Vector3(px, py, pz));
      }
      const segments: LightningBoltSeed["segments"] = [];
      for (let s = 0; s < pts.length - 1; s++) {
        const a = pts[s];
        const c = pts[s + 1];
        const mid = a.clone().add(c).multiplyScalar(0.5);
        const dir = c.clone().sub(a);
        const len = Math.max(0.01, dir.length());
        const quat = new THREE.Quaternion().setFromUnitVectors(
          UP_VEC,
          dir.clone().normalize(),
        );
        segments.push({
          pos: [mid.x, mid.y, mid.z],
          quat,
          len,
          thickness: (1 - s / pts.length) * 0.036 + 0.014,
        });
      }
      return {
        id: b,
        segments,
        phaseSeed: b * 17,
        colorKey: b % 3 === 0 ? "white" : b % 3 === 1 ? "orange" : "crimson",
      };
    });
  }, []);

  const resolveColor = (key: "white" | "gold" | "orange" | "crimson"): string => {
    if (key === "white") return CLUTCH_COLORS.white;
    if (key === "gold") return CLUTCH_COLORS.goldHot;
    if (key === "orange") return accentSecondary;
    return accentPrimary;
  };

  // 1. Tactical Kill-Crest Halo Rings transform (snaps in f0-14, kicks outward on f17 impale, retracts cleanly f44-55)
  const haloSpring = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 230, mass: 0.85 },
  });
  const haloImpactKick = interpolate(frame, [16.5, 19, 27], [1.0, 1.18, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const haloExitScale = interpolate(frame, [42, 54], [1, 0.35], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const haloScale = interpolate(haloSpring, [0, 1], [0.45, 1.0]) * haloImpactKick * haloExitScale;
  const haloOpacity = interpolate(frame, [0, 5, 43, 53], [0, 0.94, 0.9, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const outerRingRot = interpolate(frame, [0, 56], [-0.45, 0.95]);
  const innerRingRot = interpolate(frame, [0, 56], [0.8, -1.35]);

  // 2. Pre-Impact Vertical Laser Sightline & Crown Lock-On Diamond (f3-18)
  const laserOp = interpolate(frame, [3, 7, 16, 19], [0, 0.85, 0.95, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const reticleScale = interpolate(frame, [4, 16.5], [1.9, 0.58], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // 3. Vertical Guillotine Plasma Cleave Pillar (f12-23) + Speed Streaks (f9-19)
  const cleaveOp = interpolate(frame, [12, 16.5, 18.5, 23], [0, 0.65, 0.98, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cleaveWidth = interpolate(frame, [12, 17, 23], [0.12, 0.52, 0.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const plungeProgress = interpolate(
    frame,
    [SKULL_TIMING.bladeDropStart, SKULL_TIMING.impaleFrame + 1],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const showStreaks =
    frame >= SKULL_TIMING.bladeDropStart && frame <= SKULL_TIMING.impaleFrame + 1;

  // 4. Triple Staggered 3D Shockwave Rings (f17-34)
  const ring1P = interpolate(frame, [17, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ring1Op = interpolate(frame, [17, 18.5, 25, 30], [0, 0.98, 0.56, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring1Scl = interpolate(ring1P, [0, 1], [0.3, 4.9]);

  const ring2P = interpolate(frame, [18.5, 31], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ring2Op = interpolate(frame, [18.5, 20, 27, 31], [0, 0.92, 0.45, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring2Scl = interpolate(ring2P, [0, 1], [0.35, 4.2]);

  const ring3P = interpolate(frame, [17.5, 33], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const ring3Op = interpolate(frame, [17.5, 19.5, 28, 33], [0, 0.78, 0.28, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring3Scl = interpolate(ring3P, [0, 1], [0.8, 5.4]);

  const impaleLocal = frame - SKULL_TIMING.impaleFrame;

  return (
    <group>
      {/* LAYER 1: 3D Volumetric Crimson-Orange Plasma & Dark Smoke Aura behind Skull */}
      {auraOpacity > 0.01 ? (
        <mesh position={[0, 0.15, -1.05]} scale={[6.6, 6.6, 1]}>
          <planeGeometry args={[1, 1]} />
          <primitive object={auraMaterial} attach="material" />
        </mesh>
      ) : null}

      {/* LAYER 2: 3D Armored PMGC/MPL Tactical Kill-Crest Halo Rings behind Skull */}
      {haloOpacity > 0.01 ? (
        <group position={[0, 0.16, -0.78]} scale={[haloScale, haloScale, haloScale]}>
          {/* Outer Segmented Gunmetal & Crimson Broadcast Ring */}
          <group rotation={[0, 0, outerRingRot]}>
            {[0, 1, 2, 3].map((q) => (
              <group key={`arc-q-${q}`} rotation={[0, 0, (q * Math.PI) / 2]}>
                <mesh>
                  <ringGeometry args={[1.82, 1.98, 20, 1, 0.14, 0.92]} />
                  <meshStandardMaterial
                    color="#2D3342"
                    metalness={0.9}
                    roughness={0.28}
                    transparent
                    opacity={haloOpacity}
                    side={THREE.DoubleSide}
                  />
                </mesh>
                <mesh position={[0, 0, 0.02]}>
                  <ringGeometry args={[1.99, 2.05, 20, 1, 0.2, 0.78]} />
                  <meshBasicMaterial
                    color={q % 2 === 0 ? accentPrimary : accentSecondary}
                    transparent
                    opacity={haloOpacity}
                    side={THREE.DoubleSide}
                    toneMapped={false}
                    depthWrite={false}
                  />
                </mesh>
              </group>
            ))}

            {/* 12 Radial Tactical Telemetry Ticks */}
            {Array.from({ length: 12 }, (_, t) => {
              const a = (t / 12) * Math.PI * 2;
              return (
                <mesh
                  key={`tick-${t}`}
                  position={[Math.cos(a) * 2.16, Math.sin(a) * 2.16, 0.01]}
                  rotation={[0, 0, a]}
                >
                  <planeGeometry args={[t % 3 === 0 ? 0.24 : 0.12, t % 3 === 0 ? 0.045 : 0.025]} />
                  <meshBasicMaterial
                    color={t % 3 === 0 ? CLUTCH_COLORS.white : accentSecondary}
                    transparent
                    opacity={haloOpacity * 0.9}
                    side={THREE.DoubleSide}
                    toneMapped={false}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
          </group>

          {/* Inner Counter-Rotating Signal-Orange Precision Targeting Ring + 4 Cardinal Chevrons */}
          <group rotation={[0, 0, innerRingRot]}>
            {[0, 1, 2, 3].map((q) => (
              <mesh key={`in-arc-${q}`} rotation={[0, 0, (q * Math.PI) / 2 + 0.35]}>
                <ringGeometry args={[1.44, 1.49, 18, 1, 0, 1.05]} />
                <meshBasicMaterial
                  color={accentSecondary}
                  transparent
                  opacity={haloOpacity * 0.85}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            ))}
            {[0, 1, 2, 3].map((q) => {
              const a = (q * Math.PI) / 2;
              return (
                <mesh
                  key={`chev-${q}`}
                  position={[Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0.03]}
                  rotation={[0, 0, a + Math.PI / 2]}
                >
                  <coneGeometry args={[0.085, 0.2, 3]} />
                  <meshBasicMaterial
                    color={q % 2 === 0 ? accentPrimary : CLUTCH_COLORS.goldHot}
                    transparent
                    opacity={haloOpacity}
                    toneMapped={false}
                    depthWrite={false}
                  />
                </mesh>
              );
            })}
          </group>
        </group>
      ) : null}

      {/* LAYER 3: Pre-Impact Vertical Laser Sightline & Crown Lock-On Diamond (f3-18) */}
      {laserOp > 0.01 ? (
        <group>
          <mesh position={[CROWN_EPICENTER[0], 2.55, CROWN_EPICENTER[2]]} rotation={[0, 0, -0.09]}>
            <planeGeometry args={[0.045, 3.9]} />
            <meshBasicMaterial
              color={accentPrimary}
              transparent
              opacity={laserOp * 0.9}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[CROWN_EPICENTER[0], CROWN_EPICENTER[1] + 0.08, CROWN_EPICENTER[2] + 0.05]}
            rotation={[Math.PI * 0.42, 0, frame * 0.14]}
            scale={[reticleScale, reticleScale, 1]}
          >
            <ringGeometry args={[0.42, 0.48, 4]} />
            <meshBasicMaterial
              color={accentSecondary}
              transparent
              opacity={laserOp}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      ) : null}

      {/* LAYER 4: Vertical Guillotine Plasma Cleave Pillar + 14 Plunge Speed Streaks */}
      {cleaveOp > 0.01 ? (
        <group position={[CROWN_EPICENTER[0], 1.75, CROWN_EPICENTER[2] - 0.04]} rotation={[0, 0, -0.09]}>
          <mesh>
            <planeGeometry args={[cleaveWidth * 2.4, 5.2]} />
            <meshBasicMaterial
              color={accentPrimary}
              transparent
              opacity={cleaveOp * 0.45}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[cleaveWidth * 1.25, 5.0]} />
            <meshBasicMaterial
              color={accentSecondary}
              transparent
              opacity={cleaveOp * 0.78}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <planeGeometry args={[cleaveWidth * 0.45, 4.8]} />
            <meshBasicMaterial
              color={CLUTCH_COLORS.white}
              transparent
              opacity={cleaveOp}
              side={THREE.DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      ) : null}

      {showStreaks
        ? plungeStreaks.map((s) => {
            const p = Math.min(1, Math.max(0, (plungeProgress - s.phaseOffset * 0.4) / 0.75));
            const y = interpolate(p, [0, 1], [4.5, 0.55]);
            const op = interpolate(p, [0, 0.25, 0.8, 1], [0, 0.92, 0.82, 0]);
            if (op <= 0.02) return null;
            return (
              <mesh
                key={`ps-${s.id}`}
                position={[s.x, y, s.z]}
                rotation={[0, 0, -Math.PI / 2 - 0.09]}
              >
                <planeGeometry args={[s.length, s.thickness]} />
                <meshBasicMaterial
                  map={textures.streakMap}
                  color={resolveColor(s.colorKey)}
                  transparent
                  opacity={op}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })
        : null}

      {/* LAYER 5: Triple Staggered 3D Shockwave Rings (White-Orange Crown + Jagged Crimson + Front Blast Halo) */}
      {ring1Op > 0.01 ? (
        <mesh
          position={[CROWN_EPICENTER[0], CROWN_EPICENTER[1], CROWN_EPICENTER[2]]}
          rotation={[Math.PI * 0.42, 0.08, -0.14]}
          scale={[ring1Scl, ring1Scl, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={textures.shockwaveMap}
            transparent
            opacity={ring1Op}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {ring2Op > 0.01 ? (
        <mesh
          position={[CROWN_EPICENTER[0], CROWN_EPICENTER[1] + 0.06, CROWN_EPICENTER[2] + 0.04]}
          rotation={[Math.PI * 0.34, -0.16, frame * 0.06]}
          scale={[ring2Scl, ring2Scl, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={textures.shockwaveCrimsonMap}
            transparent
            opacity={ring2Op}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {ring3Op > 0.01 ? (
        <mesh
          position={[0, 0.2, -0.35]}
          rotation={[0, 0, -0.24]}
          scale={[ring3Scl, ring3Scl, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={textures.shockwaveMap}
            color={accentSecondary}
            transparent
            opacity={ring3Op}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* LAYER 6: 6 Procedural 3D Jagged Crimson-Orange Lightning Bolts crackling off Crown (f17-33) */}
      {impaleLocal >= 0 && impaleLocal <= 16
        ? lightningBolts.map((bolt) => {
            const flicker = random(`lbf-${bolt.id}-${Math.floor(frame / 2)}`);
            if (impaleLocal > 5 && flicker < 0.36) return null;
            const boltOp = interpolate(impaleLocal, [0, 2, 11, 16], [1, 1, 0.72, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <group key={`bolt-${bolt.id}`}>
                {bolt.segments.map((seg, sIdx) => (
                  <mesh
                    key={`bs-${bolt.id}-${sIdx}`}
                    position={seg.pos}
                    quaternion={seg.quat}
                  >
                    <boxGeometry args={[seg.thickness, seg.len * 1.05, seg.thickness]} />
                    <meshBasicMaterial
                      color={resolveColor(bolt.colorKey)}
                      transparent
                      opacity={boltOp}
                      toneMapped={false}
                      depthWrite={false}
                    />
                  </mesh>
                ))}
              </group>
            );
          })
        : null}

      {/* LAYER 7A: 18 Dark-Titanium & Crimson Armor Shards tumbling in 3D physics */}
      {impaleLocal >= 0 && impaleLocal <= 28
        ? armorShards.map((chip) => {
            if (impaleLocal > chip.lifetime) return null;
            const t = impaleLocal / fps;
            const p = impaleLocal / chip.lifetime;
            const op = interpolate(p, [0, 0.1, 0.74, 1], [0, 1, 0.92, 0]);
            const scl = interpolate(p, [0, 1], [1, 0.28]);
            return (
              <mesh
                key={`sh-${chip.id}`}
                position={[
                  CROWN_EPICENTER[0] + chip.vx * t,
                  CROWN_EPICENTER[1] + chip.vy * t - 6.8 * t * t,
                  CROWN_EPICENTER[2] + chip.vz * t,
                ]}
                rotation={[chip.spinX * t, chip.spinY * t, chip.spinZ * t]}
                scale={[scl, scl, scl]}
              >
                <octahedronGeometry args={[chip.sx, 0]} />
                <meshStandardMaterial
                  color={chip.id % 3 === 0 ? accentPrimary : "#3C4456"}
                  emissive={chip.id % 3 === 0 ? accentSecondary : "#000000"}
                  emissiveIntensity={chip.id % 3 === 0 ? 1.4 : 0}
                  roughness={0.32}
                  metalness={0.9}
                  transparent={op < 0.99}
                  opacity={op}
                />
              </mesh>
            );
          })
        : null}

      {/* LAYER 7B: 48 Velocity-Stretched Metallic & Crimson-Orange Impale Sparks */}
      {impaleLocal >= 0 && impaleLocal <= 24
        ? sparks.map((sp) => {
            if (impaleLocal > sp.lifetime) return null;
            const t = impaleLocal / fps;
            const expD = Math.exp(-sp.drag * t);
            const dragInt = (1 - expD) / sp.drag;
            const x = CROWN_EPICENTER[0] + sp.vx * dragInt;
            const y = CROWN_EPICENTER[1] + sp.vy * dragInt - 0.5 * sp.gravity * t * t;
            const z = CROWN_EPICENTER[2] + sp.vz * dragInt;

            const ivx = sp.vx * expD;
            const ivy = sp.vy * expD - sp.gravity * t;
            const ivz = sp.vz * expD;
            const mag = Math.max(0.001, Math.hypot(ivx, ivy, ivz));
            const quat = new THREE.Quaternion().setFromUnitVectors(
              UP_VEC,
              new THREE.Vector3(ivx / mag, ivy / mag, ivz / mag),
            );
            const lp = impaleLocal / sp.lifetime;
            const op = interpolate(lp, [0, 0.1, 0.68, 1], [0, 1, 0.92, 0]);
            const stretch = sp.length * Math.max(0.3, Math.min(1.65, mag / 9.2));

            return (
              <mesh key={`is-${sp.id}`} position={[x, y, z]} quaternion={quat}>
                <boxGeometry args={[sp.thickness, stretch, sp.thickness]} />
                <meshBasicMaterial
                  color={resolveColor(sp.colorKey)}
                  transparent
                  opacity={op}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })
        : null}

      {/* LAYER 7C: 22 Floating Glowing Embers (Hinoko) swirling upward during hero hold */}
      {impaleLocal >= 0 && impaleLocal <= 34
        ? embers.map((em) => {
            const age = impaleLocal - em.delay;
            if (age < 0 || age > em.lifetime) return null;
            const t = age / fps;
            const p = age / em.lifetime;
            const op = interpolate(p, [0, 0.16, 0.7, 1], [0, 1, 0.88, 0]);
            const x =
              em.startX +
              em.driftX * t +
              Math.sin(t * em.wobbleFreq + em.wobblePhase) * 0.16;
            const y = em.startY + em.riseSpeed * t;
            const z = em.startZ;
            const scl = interpolate(p, [0, 0.4, 1], [0.6, 1.1, 0.2]);

            return (
              <mesh
                key={`em-${em.id}`}
                position={[x, y, z]}
                rotation={[t * 4, t * 5, t * 3]}
                scale={[scl, scl, scl]}
              >
                <octahedronGeometry args={[em.size, 0]} />
                <meshBasicMaterial
                  color={resolveColor(em.colorKey)}
                  transparent
                  opacity={op}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })
        : null}
    </group>
  );
};
