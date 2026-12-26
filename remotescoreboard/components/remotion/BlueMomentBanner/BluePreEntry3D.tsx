import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import {
  Easing,
  interpolate,
  random,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { BLUE_TIMING, getBlueShake } from "./constants";

interface BluePreEntry3DProps {
  preEntryStyle: "clutch-slash" | "star-flare" | "none";
  accentPrimary: string;
  accentSecondary: string;
  accentViolet: string;
}

interface EmberSeed {
  id: number;
  orbitR: number;
  orbitAng: number;
  orbitY: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  size: number;
  stretch: number;
  lifetime: number;
  phase: number;
  tier: "streak" | "ember" | "wisp";
  colorKey: "white" | "cyan" | "blue" | "violet";
}

const SHARED_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUMETRIC_SMOKE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uCharge;
  uniform float uBlast;
  uniform float uFlash;
  uniform float uErode;
  uniform float uOpacity;
  uniform float uLayerSeed;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uViolet;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += amp * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(3.55, 2.0);
    float r = length(p);
    float edgeFade = smoothstep(1.66, 0.44, length(p * vec2(0.85, 1.18)));
    if (edgeFade < 0.004) discard;

    float swirl = (2.25 - r * 0.92) * (0.42 + uCharge * 1.25) - uBlast * 1.48 + uLayerSeed * 1.9;
    float cs = cos(swirl);
    float sn = sin(swirl);
    vec2 sp = mat2(cs, -sn, sn, cs) * p;

    float radialFlow = mix(uTime * 1.95, -uBlast * 3.15, smoothstep(0.0, 0.14, uBlast));
    vec2 dir = p / max(r, 0.001);
    vec2 flowUv = sp * 1.7 + dir * radialFlow + vec2(uLayerSeed * 4.3, -uLayerSeed * 2.7);

    vec2 q = vec2(
      fbm(flowUv + vec2(0.0, uTime * 0.55)),
      fbm(flowUv + vec2(5.2, 1.3 - uTime * 0.5))
    );
    vec2 w = vec2(
      fbm(flowUv + 2.15 * q + vec2(1.7, 9.2) + uTime * 0.42),
      fbm(flowUv + 2.15 * q + vec2(8.3, 2.8) - uTime * 0.38)
    );
    float density = fbm(flowUv + 2.45 * w);
    float innerDensity = fbm(flowUv - dir * 0.13 + 2.45 * w);
    float rimScatter = clamp((density - innerDensity) * 3.1 + 0.34, 0.0, 1.0);

    float chargeRadius = mix(1.05, 0.52, uCharge);
    float vortexEnv = exp(-r * (1.85 / max(chargeRadius, 0.38)));
    float ringRadius = 0.24 + uBlast * 1.24;
    float blastRing = exp(-pow((r - ringRadius) / (0.26 + uBlast * 0.26), 2.0));
    float cloudShape = mix(vortexEnv * 1.05, blastRing * 1.38 + vortexEnv * 0.26, smoothstep(0.0, 0.18, uBlast));

    float cutoff = mix(0.26, 0.72, uErode);
    float smoke = smoothstep(cutoff, cutoff + 0.42, density * 1.18) * cloudShape * edgeFade;
    float hotVeins = pow(smoothstep(0.46 + uErode * 0.28, 0.94, length(q) * 0.7 + density * 0.48), 2.3) * cloudShape * edgeFade;

    float coolDecay = smoothstep(0.28, 0.95, uBlast);
    vec3 darkBacking = mix(vec3(0.04, 0.08, 0.24), vec3(0.14, 0.19, 0.32), coolDecay);
    vec3 shadowPlume = mix(darkBacking, uViolet * 0.72, smoothstep(0.22, 0.85, q.x) * (1.0 - coolDecay * 0.45));
    vec3 midPlume = mix(shadowPlume, mix(uPrimary * 1.08, vec3(0.32, 0.44, 0.62), coolDecay * 0.65), smoothstep(0.26, 0.74, density));
    vec3 litEdge = mix(midPlume, uSecondary * 1.24, clamp(rimScatter * 0.78 + hotVeins * 0.85, 0.0, 1.0) * (1.0 - coolDecay * 0.4));
    vec3 finalCol = mix(litEdge, vec3(0.95, 0.99, 1.0), clamp(hotVeins * 0.62 + uFlash * 0.52 * exp(-r * 2.4), 0.0, 1.0));

    float darkContrast = smoothstep(0.18, 0.52, density) * cloudShape * edgeFade * 0.36 * (1.0 - coolDecay * 0.35);
    float alpha = clamp((smoke * 0.88 + hotVeins * 0.48 + darkContrast) * uOpacity, 0.0, 1.0);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const BROKEN_ARCS_AND_RAYS_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uCharge;
  uniform float uBlast;
  uniform float uFlash;
  uniform float uErode;
  uniform float uOpacity;
  uniform float uLightningEnabled;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uViolet;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.12;
      a *= 0.5;
    }
    return v;
  }

  float brokenWispArc(vec2 p, float targetR, float bandW, float startAng, float spanAng, float spinSpeed, float seed, float erode) {
    float r = length(p);
    float ang = atan(p.y, p.x);
    float rel = atan(sin(ang - (startAng + uTime * spinSpeed)), cos(ang - (startAng + uTime * spinSpeed)));
    float halfSpan = spanAng * 0.5;
    float arcMask = smoothstep(halfSpan, halfSpan * 0.35, abs(rel));
    float warp = (fbm(vec2(rel * 3.8 + seed, r * 4.2 - uTime * 2.4)) - 0.5) * 0.14;
    float radial = exp(-pow((r - (targetR + warp)) / max(bandW, 0.012), 2.0));
    float breakNoise = fbm(vec2(rel * 7.5 - uTime * 3.2, r * 6.0 + seed * 3.1));
    float eroded = smoothstep(0.24 + erode * 0.58, 0.42 + erode * 0.52, breakNoise * 1.15);
    return radial * arcMask * eroded;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(3.55, 2.0);
    float r = length(p);
    float ang = atan(p.y, p.x);
    float edgeFade = smoothstep(1.68, 0.52, length(p * vec2(0.85, 1.16)));
    if (edgeFade < 0.004) discard;

    float rayN1 = fbm(vec2(ang * 5.0 + uTime * 0.65, r * 1.35 - uTime * 2.1));
    float rayN2 = fbm(vec2(ang * 10.5 - uTime * 0.85, r * 2.05 - uTime * 2.9));
    float godRays = pow(clamp(rayN1 * 0.62 + rayN2 * 0.46, 0.0, 1.0), 2.6)
      * exp(-r * (1.75 - uBlast * 0.55))
      * (0.38 + uFlash * 1.15);

    float arcLife = smoothstep(0.0, 0.12, uBlast) * smoothstep(1.0, 0.18, uBlast);
    float arc1 = brokenWispArc(p * vec2(0.92, 1.12), 0.18 + uBlast * 1.28, 0.048 + uBlast * 0.04, 0.35, 2.35, 1.6, 1.1, uErode);
    float arc2 = brokenWispArc(p * vec2(1.06, 0.94), 0.14 + uBlast * 1.12, 0.042 + uBlast * 0.036, 3.25, 2.15, -1.9, 4.7, uErode * 1.05);
    float arc3 = brokenWispArc(p * vec2(0.88, 1.18), 0.22 + uBlast * 1.44, 0.034 + uBlast * 0.028, -1.15, 1.75, 2.2, 8.3, uErode * 1.12);
    float arc4 = brokenWispArc(p * vec2(1.12, 0.9), 0.12 + uBlast * 0.94, 0.052 + uBlast * 0.038, 1.85, 1.85, -1.4, 12.6, uErode * 0.92);

    float cyanArcs = (arc1 + arc3 * 0.9) * arcLife;
    float violetArcs = (arc2 * 0.95 + arc4 * 0.85) * arcLife;

    float chargeArcs = 0.0;
    if (uBlast < 0.18) {
      float chFade = (1.0 - smoothstep(0.0, 0.18, uBlast)) * smoothstep(0.04, 0.25, uCharge);
      float cr = mix(1.02, 0.24, uCharge);
      chargeArcs += brokenWispArc(p, cr, 0.032, 0.2, 1.9, 3.2, 2.3, 0.05);
      chargeArcs += brokenWispArc(p, cr * 1.24, 0.028, 2.6, 1.7, -2.8, 6.4, 0.08);
      chargeArcs += brokenWispArc(p, cr * 0.82, 0.024, 4.7, 1.6, 3.6, 9.8, 0.04);
      chargeArcs *= chFade;
    }

    float lightningGlow = 0.0;
    float lightningCore = 0.0;
    if (uLightningEnabled > 0.5) {
      float arcLimit = mix(0.88, 1.52, smoothstep(0.0, 0.32, uBlast));
      float arcEnv = smoothstep(0.05, 0.18, r) * smoothstep(arcLimit, 0.24, r);
      float snapT = floor(uTime * 30.0) * 0.37;
      for (int i = 0; i < 6; i++) {
        float fi = float(i);
        float baseAng = fi * 1.0472 + sin(fi * 3.1 + snapT * 0.4) * 0.28 + uTime * 0.32;
        float dAng = atan(sin(ang - baseAng), cos(ang - baseAng));
        float boltJitter = (fbm(vec2(r * 6.5 - uTime * 9.0, fi * 7.3 + snapT)) - 0.5) * (0.45 + r * 0.24);
        float distToBolt = abs(dAng - boltJitter) * (0.35 + r * 0.85);
        float flicker = 0.5 + 0.5 * sin(snapT * 7.3 + fi * 4.1);
        lightningCore += exp(-distToBolt * 66.0) * arcEnv * flicker;
        lightningGlow += exp(-distToBolt * 15.0) * arcEnv * flicker * 0.38;
      }
    }

    vec3 col = vec3(0.0);
    col += mix(uPrimary, uSecondary, 0.68) * godRays * 1.15;
    col += mix(uSecondary, vec3(0.96, 0.99, 1.0), 0.55) * (cyanArcs * 1.45 + chargeArcs * 1.25);
    col += mix(uViolet, uSecondary, 0.32) * violetArcs * 1.3;
    col += mix(uSecondary, vec3(1.0), 0.78) * (lightningCore * 1.45 + lightningGlow * 0.8);

    float alpha = clamp(
      (godRays * 0.72 + (cyanArcs + violetArcs) * 0.95 + chargeArcs * 0.82 + lightningCore * 1.15 + lightningGlow * 0.58)
      * edgeFade * uOpacity,
      0.0,
      1.0
    );
    if (alpha < 0.005) discard;

    vec3 outCol = clamp(col / max(alpha, 0.42), 0.0, 1.55);
    gl_FragColor = vec4(outCol, alpha);
  }
`;

const SINGULARITY_AND_SLICE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uCoreSize;
  uniform float uContactFlash;
  uniform float uSliceLine;
  uniform float uFlareStretch;
  uniform float uOpacity;
  uniform vec3 uSecondary;
  uniform vec3 uViolet;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(3.55, 2.0);
    float r = length(p);
    float ax = abs(p.x);
    float ay = abs(p.y);

    float caustic = noise(p * 12.0 + vec2(uTime * 3.8, -uTime * 3.1));
    float coreHot = exp(-r * (8.2 / max(uCoreSize, 0.1))) * (0.88 + 0.24 * caustic);
    float coreHalo = exp(-r * (3.4 / max(uCoreSize, 0.22))) * 0.62;

    float flashStarH = exp(-ay * 22.0) * exp(-ax * 2.2) * uContactFlash;
    float flashStarV = exp(-ax * 28.0) * exp(-ay * 2.6) * uContactFlash;
    float flashCore = exp(-r * 4.4) * uContactFlash * 1.15;

    float spreadX = max(0.32, uFlareStretch);
    float razorSlice = exp(-ay * 68.0) * exp(-ax / (spreadX * 1.35)) * uSliceLine * 1.35;
    float streakSoft = exp(-ay * 11.5) * exp(-ax / (spreadX * 1.15)) * 0.42;

    float vSpike = exp(-ax * 48.0) * exp(-ay * 4.6) * 0.65 * uCoreSize;
    vec2 dp = mat2(0.707, -0.707, 0.707, 0.707) * p;
    float diagSpikes = (exp(-abs(dp.y) * 52.0) * exp(-abs(dp.x) * 7.2) + exp(-abs(dp.x) * 52.0) * exp(-abs(dp.y) * 7.2)) * 0.28 * uCoreSize;

    float intensity = coreHot * 1.2 + coreHalo * 0.68 + flashStarH + flashStarV + flashCore + razorSlice + streakSoft + vSpike + diagSpikes;
    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);
    if (alpha < 0.004) discard;

    vec3 glowTint = mix(uSecondary, uViolet, smoothstep(0.22, 1.15, r) * 0.5);
    float whiteMix = clamp(coreHot * 1.15 + flashCore * 1.2 + razorSlice * 0.95 + vSpike * 0.65, 0.0, 1.0);
    vec3 col = mix(glowTint, vec3(1.0, 1.0, 1.0), whiteMix);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SOFT_SPARK_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTier;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    float core = 0.0;
    float halo = 0.0;
    if (uTier > 1.5) {
      core = exp(-r * 2.8) * 0.42;
      halo = pow(1.0 - r, 2.2) * 0.48;
    } else if (uTier > 0.5) {
      core = exp(-r * 5.8);
      halo = pow(1.0 - r, 2.6) * 0.6;
    } else {
      core = exp(-r * 4.8);
      halo = pow(1.0 - r, 2.2) * 0.72;
    }

    float alpha = clamp((core + halo) * uOpacity, 0.0, 1.0);
    if (alpha < 0.008) discard;

    vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), clamp(core * 1.12, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const Z_AXIS = new THREE.Vector3(0, 0, 1);

const BlueVolumetricPreEntryScene: React.FC<BluePreEntry3DProps> = ({
  preEntryStyle,
  accentPrimary,
  accentSecondary,
  accentViolet,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, gl, scene } = useThree();

  gl.setClearColor(0x000000, 0);
  scene.background = null;

  const smokeBackMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHARED_VERTEX,
        fragmentShader: VOLUMETRIC_SMOKE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uCharge: { value: 0 },
          uBlast: { value: 0 },
          uFlash: { value: 0 },
          uErode: { value: 0 },
          uOpacity: { value: 0 },
          uLayerSeed: { value: 0.25 },
          uPrimary: { value: new THREE.Color(accentPrimary) },
          uSecondary: { value: new THREE.Color(accentSecondary) },
          uViolet: { value: new THREE.Color(accentViolet) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    [accentPrimary, accentSecondary, accentViolet],
  );

  const smokeFrontMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHARED_VERTEX,
        fragmentShader: VOLUMETRIC_SMOKE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uCharge: { value: 0 },
          uBlast: { value: 0 },
          uFlash: { value: 0 },
          uErode: { value: 0 },
          uOpacity: { value: 0 },
          uLayerSeed: { value: 2.35 },
          uPrimary: { value: new THREE.Color(accentSecondary) },
          uSecondary: { value: new THREE.Color("#E0F7FF") },
          uViolet: { value: new THREE.Color(accentPrimary) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    [accentPrimary, accentSecondary],
  );

  const arcsMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHARED_VERTEX,
        fragmentShader: BROKEN_ARCS_AND_RAYS_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uCharge: { value: 0 },
          uBlast: { value: 0 },
          uFlash: { value: 0 },
          uErode: { value: 0 },
          uOpacity: { value: 0 },
          uLightningEnabled: { value: 1 },
          uPrimary: { value: new THREE.Color(accentPrimary) },
          uSecondary: { value: new THREE.Color(accentSecondary) },
          uViolet: { value: new THREE.Color(accentViolet) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    [accentPrimary, accentSecondary, accentViolet],
  );

  const bloomMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHARED_VERTEX,
        fragmentShader: SINGULARITY_AND_SLICE_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uCoreSize: { value: 0.45 },
          uContactFlash: { value: 0 },
          uSliceLine: { value: 0 },
          uFlareStretch: { value: 0.5 },
          uOpacity: { value: 0 },
          uSecondary: { value: new THREE.Color(accentSecondary) },
          uViolet: { value: new THREE.Color(accentViolet) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      }),
    [accentSecondary, accentViolet],
  );

  const sparkMaterials = useMemo(() => {
    const colors: Record<"white" | "cyan" | "blue" | "violet", string> = {
      white: "#FFFFFF",
      cyan: accentSecondary,
      blue: accentPrimary,
      violet: accentViolet,
    };
    const make = (hex: string, tier: number) =>
      new THREE.ShaderMaterial({
        vertexShader: SHARED_VERTEX,
        fragmentShader: SOFT_SPARK_FRAGMENT,
        uniforms: {
          uColor: { value: new THREE.Color(hex) },
          uOpacity: { value: 1 },
          uTier: { value: tier },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
    return {
      whiteStreak: make(colors.white, 0),
      cyanStreak: make(colors.cyan, 0),
      blueStreak: make(colors.blue, 0),
      violetStreak: make(colors.violet, 0),
      whiteEmber: make(colors.white, 1),
      cyanEmber: make(colors.cyan, 1),
      blueEmber: make(colors.blue, 1),
      violetEmber: make(colors.violet, 1),
      cyanWisp: make(colors.cyan, 2),
      violetWisp: make(colors.violet, 2),
    };
  }, [accentPrimary, accentSecondary, accentViolet]);

  useEffect(() => {
    gl.compile(scene, camera);
    return () => {
      smokeBackMat.dispose();
      smokeFrontMat.dispose();
      arcsMat.dispose();
      bloomMat.dispose();
      Object.values(sparkMaterials).forEach((m) => m.dispose());
    };
  }, [gl, scene, camera, smokeBackMat, smokeFrontMat, arcsMat, bloomMat, sparkMaterials]);

  const embers = useMemo<EmberSeed[]>(() => {
    return Array.from({ length: 102 }, (_, i) => {
      const ang = (i / 102) * Math.PI * 2 + (random(`ve3-a-${i}`) - 0.5) * 0.4;
      const tier: "streak" | "ember" | "wisp" =
        i % 7 === 0 ? "wisp" : i % 3 === 0 ? "ember" : "streak";
      const spd =
        tier === "streak"
          ? 6.5 + random(`ve3-s-${i}`) * 12.5
          : tier === "ember"
            ? 3.2 + random(`ve3-s-${i}`) * 6.8
            : 2.2 + random(`ve3-s-${i}`) * 4.5;
      const roll = random(`ve3-c-${i}`);
      return {
        id: i,
        orbitR: 0.8 + random(`ve3-or-${i}`) * 2.55,
        orbitAng: ang,
        orbitY: (random(`ve3-oy-${i}`) - 0.5) * 2.0,
        vx: Math.cos(ang) * spd * (tier === "streak" ? 1.62 : 1.05),
        vy: Math.sin(ang) * spd * (tier === "streak" ? 0.82 : 0.68),
        vz: (random(`ve3-vz-${i}`) - 0.25) * 5.2,
        drag:
          tier === "streak"
            ? 2.6 + random(`ve3-d-${i}`) * 2.4
            : tier === "ember"
              ? 1.7 + random(`ve3-d-${i}`) * 1.2
              : 1.3 + random(`ve3-d-${i}`) * 0.9,
        gravity: tier === "ember" ? 1.25 : tier === "wisp" ? 0.85 : 0.55,
        size:
          tier === "wisp"
            ? 0.24 + random(`ve3-sz-${i}`) * 0.26
            : tier === "ember"
              ? 0.055 + random(`ve3-sz-${i}`) * 0.09
              : 0.036 + random(`ve3-sz-${i}`) * 0.052,
        stretch: tier === "streak" ? 3.6 + random(`ve3-st-${i}`) * 6.2 : 1.0,
        lifetime:
          tier === "streak"
            ? 15 + Math.floor(random(`ve3-lt-${i}`) * 10)
            : 24 + Math.floor(random(`ve3-lt-${i}`) * 14),
        phase: random(`ve3-ph-${i}`) * Math.PI * 2,
        tier,
        colorKey:
          roll < 0.34
            ? "white"
            : roll < 0.72
              ? "cyan"
              : roll < 0.88
                ? "blue"
                : "violet",
      };
    });
  }, []);

  const camZ = interpolate(frame, [0, 22, 25, 38, 56], [8.3, 7.2, 6.55, 7.45, 8.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const shake = getBlueShake(frame, BLUE_TIMING.slashImpact, 8, 0.2, "vfx-cam");

  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = 38;
    camera.updateProjectionMatrix();
  }
  camera.position.set(shake.x, shake.y, camZ);
  camera.lookAt(shake.x * 0.14, shake.y * 0.14, 0);
  camera.rotation.z += shake.rot;
  camera.updateMatrixWorld();

  const tSec = frame / fps;
  const chargeP = interpolate(frame, [0, 23], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  const blastP = interpolate(frame, [24, 56], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  const contactFlash = interpolate(frame, [22, 24, 26, 29], [0, 1, 0.72, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sliceLine = interpolate(frame, [23, 25, 32, 39], [0, 1, 0.68, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const smokeErode = interpolate(frame, [30, 57], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.quad),
  });
  const arcErode = interpolate(frame, [26, 48], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.quad),
  });

  const smokeBackOp = interpolate(frame, [0, 8, 24, 42, 57], [0, 0.88, 0.96, 0.7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const smokeFrontOp = interpolate(frame, [10, 22, 27, 42, 55], [0, 0.32, 0.56, 0.34, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const arcsOp = interpolate(frame, [4, 15, 25, 39, 50], [0, 0.82, 1.0, 0.56, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const coreSize = interpolate(frame, [0, 21, 24, 29, 44], [0.22, 0.58, 0.92, 0.54, 0.16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const flareStretch = interpolate(frame, [0, 21, 25, 42, 54], [0.16, 0.54, 1.48, 1.85, 2.25], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const bloomOp = interpolate(frame, [0, 6, 24, 38, 54], [0, 0.82, 1.0, 0.65, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  smokeBackMat.uniforms.uTime.value = tSec;
  smokeBackMat.uniforms.uCharge.value = chargeP;
  smokeBackMat.uniforms.uBlast.value = blastP;
  smokeBackMat.uniforms.uFlash.value = contactFlash;
  smokeBackMat.uniforms.uErode.value = smokeErode;
  smokeBackMat.uniforms.uOpacity.value = smokeBackOp;

  smokeFrontMat.uniforms.uTime.value = tSec * 1.22;
  smokeFrontMat.uniforms.uCharge.value = chargeP;
  smokeFrontMat.uniforms.uBlast.value = blastP;
  smokeFrontMat.uniforms.uFlash.value = contactFlash;
  smokeFrontMat.uniforms.uErode.value = smokeErode * 1.08;
  smokeFrontMat.uniforms.uOpacity.value = smokeFrontOp;

  arcsMat.uniforms.uTime.value = tSec;
  arcsMat.uniforms.uCharge.value = chargeP;
  arcsMat.uniforms.uBlast.value = blastP;
  arcsMat.uniforms.uFlash.value = contactFlash;
  arcsMat.uniforms.uErode.value = arcErode;
  arcsMat.uniforms.uOpacity.value = arcsOp;
  arcsMat.uniforms.uLightningEnabled.value = preEntryStyle === "clutch-slash" ? 1 : 0;

  bloomMat.uniforms.uTime.value = tSec;
  bloomMat.uniforms.uCoreSize.value = coreSize;
  bloomMat.uniforms.uContactFlash.value = contactFlash;
  bloomMat.uniforms.uSliceLine.value = sliceLine;
  bloomMat.uniforms.uFlareStretch.value = flareStretch;
  bloomMat.uniforms.uOpacity.value = bloomOp;

  const blastLocal = frame - BLUE_TIMING.slashImpact;

  const getSparkMat = (em: EmberSeed) => {
    if (em.tier === "wisp") {
      return em.colorKey === "violet" ? sparkMaterials.violetWisp : sparkMaterials.cyanWisp;
    }
    if (em.tier === "ember") {
      if (em.colorKey === "white") return sparkMaterials.whiteEmber;
      if (em.colorKey === "cyan") return sparkMaterials.cyanEmber;
      if (em.colorKey === "blue") return sparkMaterials.blueEmber;
      return sparkMaterials.violetEmber;
    }
    if (em.colorKey === "white") return sparkMaterials.whiteStreak;
    if (em.colorKey === "cyan") return sparkMaterials.cyanStreak;
    if (em.colorKey === "blue") return sparkMaterials.blueStreak;
    return sparkMaterials.violetStreak;
  };

  return (
    <>
      <mesh position={[0, 0, -1.4]} scale={[12.8, 7.2, 1]} visible={smokeBackOp > 0.008}>
        <planeGeometry args={[1, 1]} />
        <primitive object={smokeBackMat} attach="material" />
      </mesh>

      <mesh position={[0, 0, -0.35]} scale={[11.8, 6.6, 1]} visible={arcsOp > 0.008}>
        <planeGeometry args={[1, 1]} />
        <primitive object={arcsMat} attach="material" />
      </mesh>

      <mesh position={[0, 0, 0.25]} scale={[11.4, 6.4, 1]} visible={bloomOp > 0.008}>
        <planeGeometry args={[1, 1]} />
        <primitive object={bloomMat} attach="material" />
      </mesh>

      {embers.map((em) => {
        if (blastLocal < 0) {
          if (em.id % 2 !== 0 || em.tier === "wisp") return null;
          const pull = interpolate(frame, [0, 23], [1.32, 0.18], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.in(Easing.cubic),
          });
          const a = em.orbitAng + frame * 0.1;
          const r = em.orbitR * pull;
          const x = Math.cos(a) * r;
          const y = em.orbitY * pull + Math.sin(frame * 0.14 + em.phase) * 0.1;
          const z = Math.sin(a) * r * 0.65;
          const op = interpolate(frame, [0, 6, 21, 23], [0, 0.92, 0.96, 0.55], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const s = em.size * 1.28 * op;
          if (s <= 0.004) return null;
          return (
            <mesh key={`em-${em.id}`} position={[x, y, z]} scale={[s, s * 1.45, 1]}>
              <planeGeometry args={[1, 1]} />
              <primitive object={getSparkMat(em)} attach="material" />
            </mesh>
          );
        }

        if (blastLocal > em.lifetime) return null;
        const t = blastLocal / fps;
        const expD = Math.exp(-em.drag * t);
        const dragInt = (1 - expD) / em.drag;

        const curlX = Math.sin(t * 7.2 + em.phase) * 0.16 * (1 - expD);
        const curlY = Math.cos(t * 5.8 + em.phase) * 0.12 * (1 - expD);
        const x = em.vx * dragInt + curlX;
        const y = em.vy * dragInt - 0.5 * em.gravity * t * t + curlY;
        const z = em.vz * dragInt;

        const ivx = em.vx * expD;
        const ivy = em.vy * expD - em.gravity * t;
        const ivz = em.vz * expD;
        const mag = Math.max(0.001, Math.hypot(ivx, ivy, ivz));

        const lp = blastLocal / em.lifetime;
        const scaleFade = interpolate(lp, [0, 0.1, 0.62, 1], [0.22, 1.0, 0.78, 0.01], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

        if (em.tier !== "streak") {
          const grow = em.tier === "wisp" ? 0.75 + lp * 1.1 : 1.0;
          const s = em.size * grow * scaleFade;
          if (s <= 0.004) return null;
          return (
            <mesh key={`em-${em.id}`} position={[x, y, z]} scale={[s, s, 1]}>
              <planeGeometry args={[1, 1]} />
              <primitive object={getSparkMat(em)} attach="material" />
            </mesh>
          );
        }

        const ang2D = Math.atan2(ivy, ivx) - Math.PI / 2;
        const w = em.size * 1.1 * scaleFade;
        const h = em.size * em.stretch * Math.max(0.28, Math.min(1.6, mag / 8.5)) * scaleFade;
        if (w <= 0.003 || h <= 0.003) return null;

        const quat = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, ang2D);
        return (
          <mesh key={`em-${em.id}`} position={[x, y, z]} quaternion={quat} scale={[w, h, 1]}>
            <planeGeometry args={[1, 1]} />
            <primitive object={getSparkMat(em)} attach="material" />
          </mesh>
        );
      })}

      <mesh position={[0, 0, 1.05]} scale={[11.2, 6.3, 1]} visible={smokeFrontOp > 0.008}>
        <planeGeometry args={[1, 1]} />
        <primitive object={smokeFrontMat} attach="material" />
      </mesh>
    </>
  );
};

export const BluePreEntry3D: React.FC<BluePreEntry3DProps> = (props) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const webglOpacity = interpolate(
    frame,
    [0, 3, BLUE_TIMING.preEntryFadeStart, BLUE_TIMING.preEntryEnd],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  if (props.preEntryStyle === "none") {
    return null;
  }

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      camera={{ fov: 38, position: [0, 0, 8.2], near: 0.1, far: 100 }}
      gl={{
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      style={{
        position: "absolute",
        inset: 0,
        backgroundColor: "transparent",
        opacity: webglOpacity,
        pointerEvents: "none",
      }}
    >
      <BlueVolumetricPreEntryScene {...props} />
    </ThreeCanvas>
  );
};
