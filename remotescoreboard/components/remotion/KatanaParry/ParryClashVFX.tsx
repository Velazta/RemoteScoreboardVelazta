import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Easing, interpolate, random } from "remotion";
import {
  KATANA_COLORS,
  KATANA_TIMING,
  getBladeTipAndBaseWorldPos,
} from "./constants";
import {
  getParryShockwaveTexture,
  getParryStarGlintTexture,
} from "./katanaTextures";

interface ParryClashVFXProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface DeflectedShard {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  sx: number;
  sy: number;
  color: string;
}

interface ParrySpark {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  length: number;
  thickness: number;
  lifetime: number;
  color: string;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);

const ENEMY_SLASH_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Menacing Obsidian + Deep Crimson + sharp silver-white enemy strike arc (harmonized with HUD palette, alpha-safe).
const ENEMY_SLASH_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uOpacity;
  uniform vec3 uAccentPrimary;
  varying vec2 vUv;

  void main() {
    // u runs along the curved arc from origin (0) to leading razor tip (1).
    float head = uProgress;
    float tail = max(0.0, uProgress - 0.56);
    float alongMask = smoothstep(tail, tail + 0.24, vUv.x) * smoothstep(head + 0.02, head - 0.05, vUv.x);

    // Cross-profile: razor silver-white core near outer cutting edge (vUv.y ~ 0.72), dark obsidian-crimson aura behind.
    float distCore = abs(vUv.y - 0.72);
    float core = smoothstep(0.16, 0.02, distCore);
    float outerBand = smoothstep(0.5, 0.06, abs(vUv.y - 0.55));
    float inkTrim = smoothstep(0.08, 0.01, abs(vUv.y - 0.92)) * 0.85;

    // Taper width sharply toward head and tail
    float taper = sin(clamp((vUv.x - tail) / max(0.01, head - tail), 0.0, 1.0) * 3.14159);
    float body = outerBand * smoothstep(0.0, 0.25, taper);

    vec3 deepObsidian = vec3(0.08, 0.04, 0.06);
    vec3 coldWhite = vec3(0.95, 0.97, 1.0);
    vec3 blackInk = vec3(0.04, 0.04, 0.06);

    vec3 col = mix(deepObsidian, uAccentPrimary, smoothstep(0.15, 0.68, body));
    col = mix(col, coldWhite, core);
    col = mix(col, blackInk, inkTrim * (1.0 - core));

    float alpha = clamp((body * 0.92 + core + inkTrim * 0.75) * alongMask * uOpacity, 0.0, 1.0);
    if (alpha < 0.01) {
      discard;
    }
    gl_FragColor = vec4(col, alpha);
  }
`;

// Builds a razor-curved 3D ribbon slashing down from top-left straight onto the parry contact point.
const buildEnemyArcGeometry = (parryPt: THREE.Vector3): THREE.BufferGeometry => {
  const segs = 32;
  const start = new THREE.Vector3(-4.6, 3.1, -0.35);
  const ctrl = new THREE.Vector3(-2.1, 2.35, 0.65);
  const end = parryPt.clone().add(new THREE.Vector3(0.18, -0.14, 0.08));
  const curve = new THREE.QuadraticBezierCurve3(start, ctrl, end);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = curve.getPoint(u);
    const tangent = curve.getTangent(u).normalize();
    const perp = new THREE.Vector3(-tangent.y, tangent.x, 0.15).normalize();
    const halfW = 0.24 * Math.sin(u * Math.PI * 0.88 + 0.12) + 0.06;

    const p0 = pt.clone().addScaledVector(perp, -halfW);
    const p1 = pt.clone().addScaledVector(perp, halfW);
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(u, 0, u, 1);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
};

export const ParryClashVFX: React.FC<ParryClashVFXProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  // Pin parry contact strictly to the blade's exact 3D mid-point at f12.
  const parryPoint = useMemo(
    () => getBladeTipAndBaseWorldPos(KATANA_TIMING.parryFrame, fps).mid,
    [fps],
  );

  const starTexture = useMemo(() => getParryStarGlintTexture(), []);
  const ringTexture = useMemo(() => getParryShockwaveTexture(), []);
  const enemyArcGeom = useMemo(() => buildEnemyArcGeometry(parryPoint), [parryPoint]);

  const enemySlashMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: ENEMY_SLASH_VERT,
      fragmentShader: ENEMY_SLASH_FRAG,
      uniforms: {
        uProgress: { value: 0 },
        uOpacity: { value: 1 },
        uAccentPrimary: { value: new THREE.Color(accentPrimary) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
  }, [accentPrimary]);

  const deflectedShards = useMemo<DeflectedShard[]>(() => {
    const out: DeflectedShard[] = [];
    for (let i = 0; i < 10; i++) {
      // Ricochet predominantly back toward top-left and outward from blade normal.
      const ang = Math.PI * 0.42 + (random(`ds-a-${i}`) - 0.5) * 2.1;
      const spd = 6.5 + random(`ds-s-${i}`) * 8.5;
      const roll = random(`ds-c-${i}`);
      out.push({
        id: i,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: (random(`ds-z-${i}`) - 0.2) * 5.2,
        spinX: (random(`ds-rx-${i}`) - 0.5) * 18,
        spinY: (random(`ds-ry-${i}`) - 0.5) * 18,
        spinZ: (random(`ds-rz-${i}`) - 0.5) * 22,
        sx: 0.16 + random(`ds-sx-${i}`) * 0.28,
        sy: 0.04 + random(`ds-sy-${i}`) * 0.06,
        color:
          roll < 0.35
            ? KATANA_COLORS.enemyColdWhite
            : roll < 0.74
              ? accentPrimary
              : KATANA_COLORS.enemyObsidian,
      });
    }
    return out;
  }, [accentPrimary]);

  const parrySparks = useMemo<ParrySpark[]>(() => {
    const out: ParrySpark[] = [];
    for (let i = 0; i < 24; i++) {
      const ang = random(`ps-a-${i}`) * Math.PI * 2;
      const spd = 7.5 + random(`ps-s-${i}`) * 11.5;
      const roll = random(`ps-c-${i}`);
      out.push({
        id: i,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 1.0,
        vz: (random(`ps-z-${i}`) - 0.25) * 7.5,
        drag: 2.2 + random(`ps-d-${i}`) * 2.0,
        gravity: 7.5 + random(`ps-g-${i}`) * 4.5,
        length: 0.32 + random(`ps-l-${i}`) * 0.55,
        thickness: 0.011 + random(`ps-t-${i}`) * 0.015,
        lifetime: 9 + Math.floor(random(`ps-lt-${i}`) * 7),
        color:
          roll < 0.42
            ? KATANA_COLORS.white
            : roll < 0.75
              ? KATANA_COLORS.goldCore
              : roll < 0.9
                ? accentSecondary
                : accentPrimary,
      });
    }
    return out;
  }, [accentPrimary, accentSecondary]);

  useEffect(() => {
    return () => {
      enemyArcGeom.dispose();
      enemySlashMat.dispose();
    };
  }, [enemyArcGeom, enemySlashMat]);

  // Incoming enemy threat slash progression (f4-13, visibly streaks across top-left on f8-11 before slamming blade at f12).
  const showEnemySlash = frame >= KATANA_TIMING.enemySlashStart && frame <= 14;
  if (showEnemySlash) {
    enemySlashMat.uniforms.uProgress.value = interpolate(
      frame,
      [KATANA_TIMING.enemySlashStart, KATANA_TIMING.parryFrame],
      [0.08, 1.0],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.32, 0.0, 0.78, 0.28),
      },
    );
    enemySlashMat.uniforms.uOpacity.value = interpolate(
      frame,
      [KATANA_TIMING.enemySlashStart, 6, KATANA_TIMING.parryFrame, 14],
      [0, 1, 1, 0],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      },
    );
  }

  // Blinding diamond cross-star parry glint (f12-19, peaks during 4-frame hit-stop).
  const glintOpacity = interpolate(frame, [11.5, 12, 15.5, 19], [0, 1, 0.92, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const glintScale = interpolate(frame, [12, 13.5, 16, 19], [0.55, 3.6, 3.1, 1.1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const glintSpin = interpolate(frame, [12, 19], [-0.24, 0.14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Skewed 3D parry shockwave rings (f12-23).
  const ring1P = interpolate(frame, [12, 23], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ring1Opacity = interpolate(frame, [12, 13, 19, 23], [0, 1, 0.52, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring1Scale = interpolate(ring1P, [0, 1], [0.22, 4.1]);

  const ring2P = interpolate(frame, [13.5, 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const ring2Opacity = interpolate(frame, [13.5, 15, 22], [0, 0.8, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ring2Scale = interpolate(ring2P, [0, 1], [0.18, 2.75]);

  const deflectLocal = frame - KATANA_TIMING.parryFrame;

  return (
    <group>
      {/* Phase A: Incoming Enemy Threat Slash */}
      {showEnemySlash ? (
        <mesh geometry={enemyArcGeom} material={enemySlashMat} />
      ) : null}

      {/* Phase B: Blinding Diamond Cross-Star Parry Glint at exact blade contact point */}
      {glintOpacity > 0.01 ? (
        <mesh
          position={[parryPoint.x, parryPoint.y, parryPoint.z + 0.25]}
          rotation={[0, 0, glintSpin]}
          scale={[glintScale, glintScale, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={starTexture}
            transparent
            opacity={glintOpacity}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* Phase B: Dual skewed 3D Parry Shockwave Rings */}
      {ring1Opacity > 0.01 ? (
        <mesh
          position={[parryPoint.x, parryPoint.y, parryPoint.z + 0.14]}
          rotation={[0.28, -0.32, -0.24]}
          scale={[ring1Scale, ring1Scale * 0.72, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={ringTexture}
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
          position={[parryPoint.x, parryPoint.y, parryPoint.z + 0.22]}
          rotation={[-0.2, 0.24, -0.32]}
          scale={[ring2Scale, ring2Scale * 0.8, 1]}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={ringTexture}
            color={KATANA_COLORS.white}
            transparent
            opacity={ring2Opacity}
            side={THREE.DoubleSide}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ) : null}

      {/* Phase B: Shattered enemy energy shards ricocheting off the katana */}
      {deflectLocal >= 0 && deflectLocal <= 10
        ? deflectedShards.map((s) => {
            const t = deflectLocal / fps;
            const opacity = interpolate(deflectLocal, [0, 2, 10], [0.95, 0.9, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const scl = interpolate(deflectLocal, [0, 10], [1, 0.18], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <mesh
                key={s.id}
                position={[
                  parryPoint.x + s.vx * t,
                  parryPoint.y + s.vy * t - 2.5 * t * t,
                  parryPoint.z + s.vz * t,
                ]}
                rotation={[s.spinX * t, s.spinY * t, s.spinZ * t]}
                scale={[scl, scl, scl]}
              >
                <boxGeometry args={[s.sx, s.sy, 0.025]} />
                <meshBasicMaterial
                  color={s.color}
                  transparent
                  opacity={opacity}
                  toneMapped={false}
                  depthWrite={false}
                />
              </mesh>
            );
          })
        : null}

      {/* Phase B: 24 sharp metallic parry clash sparks */}
      {deflectLocal >= 0 && deflectLocal <= 17
        ? parrySparks.map((sp) => {
            if (deflectLocal > sp.lifetime) {
              return null;
            }
            const t = deflectLocal / fps;
            const expD = Math.exp(-sp.drag * t);
            const dragInt = (1 - expD) / sp.drag;
            const x = parryPoint.x + sp.vx * dragInt;
            const y = parryPoint.y + sp.vy * dragInt - 0.5 * sp.gravity * t * t;
            const z = parryPoint.z + sp.vz * dragInt;

            const ivx = sp.vx * expD;
            const ivy = sp.vy * expD - sp.gravity * t;
            const ivz = sp.vz * expD;
            const mag = Math.max(0.001, Math.hypot(ivx, ivy, ivz));
            const quat = new THREE.Quaternion().setFromUnitVectors(
              UP_VEC,
              new THREE.Vector3(ivx / mag, ivy / mag, ivz / mag),
            );
            const lp = deflectLocal / sp.lifetime;
            const opacity = interpolate(lp, [0, 0.12, 0.65, 1], [0, 1, 0.92, 0]);
            const stretch = sp.length * Math.max(0.3, Math.min(1.5, mag / 10));

            return (
              <mesh key={sp.id} position={[x, y, z]} quaternion={quat}>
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
          })
        : null}
    </group>
  );
};
