import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SENTER_COLORS, SENTER_HUD_SLANT_RAD } from "./constants";
import { getBokehRingTexture } from "./flashlightTextures";

interface FlashlightBeam3DProps {
  frame: number;
  fps: number;
  beamLengthScale: number;
  beamIntensity: number;
  beamFocus: number;
  accentPrimary: string;
  accentSecondary: string;
}

interface AnamorphicLensFlare3DProps {
  mouthWorldPos: THREE.Vector3;
  forwardWorldDir: THREE.Vector3;
  flareIntensity: number;
  beamIntensity: number;
  beamFocus: number;
  accentPrimary: string;
  accentSecondary: string;
  frame: number;
  fps: number;
}

const VOLUMETRIC_CONE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// View-dependent Fresnel soft volumetric cone with longitudinal attenuation and animated god-ray light shafts.
// Uses alpha-safe NormalBlending with explicit smooth alpha over alpha:0 WebGL canvas.
const VOLUMETRIC_CONE_FRAG = /* glsl */ `
  uniform vec3 uNearColor;
  uniform vec3 uFarColor;
  uniform float uIntensity;
  uniform float uOpacityScale;
  uniform float uFresnelPower;
  uniform float uFalloffPower;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    if (uIntensity <= 0.005) {
      discard;
    }

    // vUv.y = 0 at lens mouth, 1 at far tip.
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float ndotv = abs(dot(N, V));

    // View-dependent Fresnel edge softness eliminates hard polygonal cone borders.
    float fresnelSoft = pow(clamp(ndotv, 0.0, 1.0), uFresnelPower);

    // Smooth entry past strike bezel teeth + natural inverse-power longitudinal fade.
    float mouthEntry = smoothstep(0.0, 0.045, vUv.y);
    float longFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), uFalloffPower);

    // Subtle shifting volumetric god-ray light shafts running down the cone axis.
    float angle = vUv.x * 6.283185;
    float shaft1 = noise(vec2(cos(angle) * 2.8 + uTime * 0.45, sin(angle) * 2.8 + vUv.y * 1.4 - uTime * 0.6));
    float shaft2 = noise(vec2(cos(angle) * 6.0 - uTime * 0.35, sin(angle) * 6.0 + vUv.y * 2.2 - uTime * 0.9));
    float godRays = 0.72 + 0.28 * (shaft1 * 0.65 + shaft2 * 0.35);

    vec3 col = mix(uNearColor, uFarColor, smoothstep(0.0, 0.85, vUv.y));
    float alpha = clamp(fresnelSoft * mouthEntry * longFade * godRays * uOpacityScale * uIntensity, 0.0, 0.96);

    gl_FragColor = vec4(col, alpha);
  }
`;

const ANAMORPHIC_FLARE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Compact optical lens-mouth flare harmonized to broadcast Crimson/Signal Orange/White palette.
const ANAMORPHIC_FLARE_FRAG = /* glsl */ `
  uniform float uIntensity;
  uniform float uFocus;
  uniform float uTime;
  uniform vec3 uAccentPrimary;
  uniform vec3 uAccentSecondary;
  varying vec2 vUv;

  void main() {
    if (uIntensity <= 0.005) {
      discard;
    }

    vec2 p = (vUv - 0.5) * 2.0; // [-1..1]
    float ax = abs(p.x);
    float ay = abs(p.y);

    // Compact horizontal optical glint peaking around lens mouth without slicing across the dark barrel.
    float streakLen = mix(0.55, 0.92, uFocus);
    float horizFalloff = pow(clamp(1.0 - ax / streakLen, 0.0, 1.0), 2.8);
    float coreStreak = exp(-ay * 44.0) * horizFalloff * 0.88;
    float midStreak = exp(-ay * 14.0) * pow(clamp(1.0 - ax / (streakLen * 0.82), 0.0, 1.0), 3.1) * 0.5;

    // Subtle crimson/orange esports chromatic edge bloom replacing unrelated cyan tint.
    float dispPrimary = exp(-abs(p.y - 0.025) * 26.0) * smoothstep(0.06, 0.36, ax) * horizFalloff * 0.58;
    float dispSecondary = exp(-abs(p.y + 0.025) * 24.0) * smoothstep(0.05, 0.34, ax) * horizFalloff * 0.68;

    // Blinding central circular star hotspot + crisp vertical needle.
    float dist = length(vec2(p.x * 1.75, p.y * 1.15));
    float centerCore = exp(-dist * 7.2);
    float vertNeedle = exp(-ax * 52.0) * exp(-ay * 5.8) * 0.44;

    float shimmer = 0.94 + 0.06 * sin(uTime * 36.0);

    vec3 whiteHot = vec3(1.0, 0.985, 0.94);
    vec3 warmGold = vec3(1.0, 0.84, 0.48);

    float energy = (centerCore * 1.18 + coreStreak + midStreak + vertNeedle) * shimmer;
    vec3 col = mix(warmGold, whiteHot, smoothstep(0.2, 0.78, centerCore + coreStreak));
    col = mix(col, uAccentSecondary, clamp(dispSecondary * 0.78, 0.0, 0.62));
    col = mix(col, uAccentPrimary, clamp(dispPrimary * 0.72, 0.0, 0.52));

    float alpha = clamp((energy + dispPrimary * 0.38 + dispSecondary * 0.42) * uIntensity, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

// Helper builds open-ended volumetric cone oriented along +X with origin strictly at lens mouth (x=0).
const buildBeamConeGeometry = (
  nearR: number,
  farR: number,
  length: number,
): THREE.BufferGeometry => {
  const geom = new THREE.CylinderGeometry(farR, nearR, length, 56, 1, true);
  geom.rotateZ(-Math.PI / 2);
  geom.translate(length / 2, 0, 0);
  geom.computeVertexNormals();
  return geom;
};

export const FlashlightBeam3D: React.FC<FlashlightBeam3DProps> = ({
  frame,
  fps,
  beamLengthScale,
  beamIntensity,
  beamFocus,
  accentPrimary,
  accentSecondary,
}) => {
  const { outerGeom, midGeom, coreGeom, outerMat, midMat, coreMat } = useMemo(() => {
    const og = buildBeamConeGeometry(0.37, 2.7, 8.2);
    const mg = buildBeamConeGeometry(0.31, 1.58, 7.2);
    const cg = buildBeamConeGeometry(0.21, 0.74, 5.8);

    const makeConeMat = (
      nearHex: string,
      farHex: string,
      opacityScale: number,
      fresnelPower: number,
      falloffPower: number,
    ) =>
      new THREE.ShaderMaterial({
        vertexShader: VOLUMETRIC_CONE_VERT,
        fragmentShader: VOLUMETRIC_CONE_FRAG,
        uniforms: {
          uNearColor: { value: new THREE.Color(nearHex) },
          uFarColor: { value: new THREE.Color(farHex) },
          uIntensity: { value: 0 },
          uOpacityScale: { value: opacityScale },
          uFresnelPower: { value: fresnelPower },
          uFalloffPower: { value: falloffPower },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
      });

    return {
      outerGeom: og,
      midGeom: mg,
      coreGeom: cg,
      // Outer haze echoes the Crimson/Signal Orange HUD smoke glow while core stays blinding tactical white.
      outerMat: makeConeMat(accentSecondary, accentPrimary, 0.46, 2.35, 1.5),
      midMat: makeConeMat(SENTER_COLORS.beamScatterGold, accentSecondary, 0.68, 2.05, 1.65),
      coreMat: makeConeMat(
        SENTER_COLORS.beamCoreWhite,
        SENTER_COLORS.beamCoreWarm,
        0.92,
        1.8,
        1.9,
      ),
    };
  }, [accentPrimary, accentSecondary]);

  useEffect(() => {
    return () => {
      outerGeom.dispose();
      midGeom.dispose();
      coreGeom.dispose();
      outerMat.dispose();
      midMat.dispose();
      coreMat.dispose();
    };
  }, [outerGeom, midGeom, coreGeom, outerMat, midMat, coreMat]);

  if (beamLengthScale <= 0.01 || beamIntensity <= 0.01) {
    return null;
  }

  const time = frame / fps;
  // Focus tighten narrows outer scatter radius while surging inner blinding core density.
  const outerRadiusScale = 1 - beamFocus * 0.32;
  const midRadiusScale = 1 - beamFocus * 0.26;
  const coreRadiusScale = 1 - beamFocus * 0.14;

  outerMat.uniforms.uIntensity.value = beamIntensity;
  outerMat.uniforms.uTime.value = time;
  midMat.uniforms.uIntensity.value = beamIntensity * (1 + beamFocus * 0.22);
  midMat.uniforms.uTime.value = time;
  coreMat.uniforms.uIntensity.value = beamIntensity * (1 + beamFocus * 0.45);
  coreMat.uniforms.uTime.value = time;

  return (
    <group position={[1.66, 0, 0]}>
      {/* Layer 1: Outer atmospheric golden-amber volumetric scatter cone */}
      <mesh
        geometry={outerGeom}
        material={outerMat}
        scale={[beamLengthScale, outerRadiusScale, outerRadiusScale]}
        renderOrder={2}
      />
      {/* Layer 2: Mid focused warm-white beam cone */}
      <mesh
        geometry={midGeom}
        material={midMat}
        scale={[beamLengthScale, midRadiusScale, midRadiusScale]}
        renderOrder={3}
      />
      {/* Layer 3: Inner blinding white-gold hot core beam */}
      <mesh
        geometry={coreGeom}
        material={coreMat}
        scale={[beamLengthScale, coreRadiusScale, coreRadiusScale]}
        renderOrder={4}
      />
    </group>
  );
};

// Compact optical flare & bokeh halo anchored just ahead of the lens mouth.
export const AnamorphicLensFlare3D: React.FC<AnamorphicLensFlare3DProps> = ({
  mouthWorldPos,
  forwardWorldDir,
  flareIntensity,
  beamIntensity,
  beamFocus,
  accentPrimary,
  accentSecondary,
  frame,
  fps,
}) => {
  const bokehTex = useMemo(() => getBokehRingTexture(), []);

  useMemo(() => {
    bokehTex.needsUpdate = true;
  }, [bokehTex]);

  const flareMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: ANAMORPHIC_FLARE_VERT,
      fragmentShader: ANAMORPHIC_FLARE_FRAG,
      uniforms: {
        uIntensity: { value: 0 },
        uFocus: { value: 0 },
        uTime: { value: 0 },
        uAccentPrimary: { value: new THREE.Color(accentPrimary) },
        uAccentSecondary: { value: new THREE.Color(accentSecondary) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
  }, [accentPrimary, accentSecondary]);

  useEffect(() => {
    return () => {
      flareMat.dispose();
    };
  }, [flareMat]);

  if (flareIntensity <= 0.01 && beamIntensity <= 0.01) {
    return null;
  }

  flareMat.uniforms.uIntensity.value = flareIntensity;
  flareMat.uniforms.uFocus.value = beamFocus;
  flareMat.uniforms.uTime.value = frame / fps;

  // Sized proportionally to compact flashlight (scale 0.64) and nudged forward past strike bezel.
  const flareOrigin = mouthWorldPos.clone().addScaledVector(forwardWorldDir, 0.14);
  const flareWidth = 2.05 + beamFocus * 1.4;
  const flareHeight = 0.82 + beamFocus * 0.34;
  const bokehScale = 0.54 + beamFocus * 0.42;
  const bokehOpacity = flareIntensity * (0.2 + beamFocus * 0.28);

  return (
    <group position={[flareOrigin.x, flareOrigin.y, flareOrigin.z + 0.12]}>
      {/* Delicate warm-gold optical bokeh halo right around lens mouth during blind peak */}
      {bokehOpacity > 0.01 ? (
        <mesh scale={[bokehScale, bokehScale, 1]} renderOrder={8}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={bokehTex}
            color={SENTER_COLORS.beamCoreWarm}
            transparent
            opacity={bokehOpacity}
            depthWrite={false}
            depthTest={false}
            toneMapped={false}
          />
        </mesh>
      ) : null}

      {/* Secondary offset Signal Orange optical ghost along -14deg beam axis */}
      {bokehOpacity > 0.14 ? (
        <mesh
          position={[0.62, -0.16, 0.04]}
          scale={[bokehScale * 0.4, bokehScale * 0.4, 1]}
          renderOrder={9}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={bokehTex}
            color={accentSecondary}
            transparent
            opacity={bokehOpacity * 0.52}
            depthWrite={false}
            depthTest={false}
            toneMapped={false}
          />
        </mesh>
      ) : null}

      {/* Compact Anamorphic Optical Glint tilted subtly along -14deg HUD slant */}
      {flareIntensity > 0.01 ? (
        <mesh
          rotation={[0, 0, SENTER_HUD_SLANT_RAD * 0.5]}
          scale={[flareWidth, flareHeight, 1]}
          material={flareMat}
          renderOrder={10}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ) : null}
    </group>
  );
};
