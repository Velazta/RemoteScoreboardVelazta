import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { interpolate } from "remotion";
import {
  KATANA_TIMING,
  getBladeTipAndBaseWorldPos,
} from "./constants";

interface HinokamiTrail3DProps {
  frame: number;
  fps: number;
  accentPrimary: string;
  accentSecondary: string;
}

const TRAIL_SEGMENTS = 72;
const TRAIL_SPAN_FRAMES = 14;

const HINOKAMI_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Ufotable-inspired Hinokami Kagura stylized fire & crisp Sumi-e black ink shader (NormalBlending, 100% alpha-safe, zero grey feather).
const HINOKAMI_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorPrimary;
  uniform vec3 uColorSecondary;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.12 + vec2(3.1, 1.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    // vUv.x: 0 = leading katana edge, 1 = dissolving flame tail.
    // vUv.y: 0 = inner hilt anchor, 1 = outer roaring ukiyo-e flame tongues.
    float trailAge = vUv.x;
    float radial = vUv.y;

    // Multi-scale turbulent domain warp creates sharp licking anime fire crests instead of a flat tube.
    float warp = fbm(vec2(trailAge * 7.5 - uTime * 5.0, radial * 3.8)) - 0.5;
    vec2 flowUv = vec2(trailAge * 5.8 - uTime * 4.4, radial * 4.2 + warp * 1.15 - trailAge * 1.6);
    float n1 = fbm(flowUv);
    float n2 = fbm(flowUv * 2.25 + vec2(2.4, -1.8));
    float flameTex = n1 * 0.64 + n2 * 0.36;

    // Sharp tail erosion via FBM breakup (flames break into licking embers/wisps instead of fading to muddy grey).
    float headFade = smoothstep(0.0, 0.025, trailAge);
    float tailBreakup = smoothstep(trailAge * 0.92 + 0.06, trailAge * 0.92 + 0.24, flameTex + (1.0 - trailAge) * 0.55);

    // Sculpted jagged ukiyo-e silhouette crest along radial axis.
    float tongueWave = 0.16 * sin(trailAge * 26.0 - uTime * 11.0 + warp * 4.0);
    float flameReach = (0.34 + 0.62 * flameTex + tongueWave) * (1.0 - trailAge * 0.42);
    float innerCut = smoothstep(0.02, 0.16, radial + warp * 0.08);
    float sdfFlame = (flameReach - radial) * innerCut;

    // Hard anime cel-cutout silhouette (sharp crisp edges, zero muddy low-alpha grey halo).
    float solidFire = smoothstep(0.015, 0.045, sdfFlame) * headFade * tailBreakup;
    float brightBand = smoothstep(0.07, 0.16, sdfFlame) * headFade * tailBreakup;
    float hotCore =
      smoothstep(0.16, 0.32, sdfFlame) *
      smoothstep(0.68, 0.04, trailAge) *
      smoothstep(0.04, 0.2, radial) *
      smoothstep(0.66, 0.28, radial);

    // Signature Demon Slayer Sumi-e black ink calligraphy strokes: razor-crisp binary brush edge ONLY inside/on flame rim.
    float rimStroke =
      smoothstep(0.008, 0.022, sdfFlame) *
      smoothstep(0.072, 0.042, sdfFlame) *
      headFade *
      tailBreakup *
      step(0.18, radial);

    float brushWave = abs(sin((radial * 9.5 + n1 * 6.2 - trailAge * 5.2) * 3.14159));
    float innerCalligraphy =
      smoothstep(0.095, 0.035, brushWave) *
      smoothstep(0.28, 0.72, radial) *
      smoothstep(0.06, 0.22, trailAge) *
      smoothstep(0.82, 0.25, trailAge) *
      solidFire;

    float inkMask = clamp(max(rimStroke, innerCalligraphy * 0.92), 0.0, 1.0);

    // Vivid Hinokami Kagura cel-shaded palette.
    vec3 whiteHot = vec3(1.0, 0.98, 0.86);
    vec3 goldCore = vec3(1.0, 0.84, 0.36);
    vec3 inkBlack = vec3(0.043, 0.047, 0.063);

    vec3 fireCol = mix(uColorPrimary, uColorSecondary, smoothstep(0.1, 0.62, brightBand + n2 * 0.32));
    fireCol = mix(fireCol, goldCore, smoothstep(0.32, 0.72, hotCore + brightBand * 0.42));
    fireCol = mix(fireCol, whiteHot, smoothstep(0.55, 0.92, hotCore));

    // Composite jet-black Sumi-e strokes sharply into fire color with high opaque alpha.
    vec3 finalCol = mix(fireCol, inkBlack, inkMask * 0.96);
    float combinedAlpha = max(solidFire * 0.95, inkMask * 0.98);

    // Cleanly step out sub-threshold fringe so no semi-transparent grey smoke border appears on alpha export.
    float finalAlpha = clamp(smoothstep(0.08, 0.24, combinedAlpha) * uOpacity, 0.0, 1.0);
    if (finalAlpha < 0.02) {
      discard;
    }

    gl_FragColor = vec4(finalCol, finalAlpha);
  }
`;

// Tight incandescent inner core streak directly along the blade's razor cutting path (crisp alpha, zero pale fan).
const CORE_STREAK_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float ageFade = smoothstep(0.0, 0.02, vUv.x) * smoothstep(0.28, 0.04, vUv.x);
    float edgeHighlight = smoothstep(0.74, 0.93, vUv.y) * smoothstep(1.0, 0.96, vUv.y);
    float intensity = ageFade * edgeHighlight;
    float crispAlpha = smoothstep(0.18, 0.55, intensity) * uOpacity;
    if (crispAlpha < 0.02) {
      discard;
    }
    vec3 col = mix(vec3(1.0, 0.84, 0.36), vec3(1.0, 0.99, 0.92), smoothstep(0.35, 0.85, intensity));
    gl_FragColor = vec4(col, clamp(crispAlpha, 0.0, 1.0));
  }
`;

export const HinokamiTrail3D: React.FC<HinokamiTrail3DProps> = ({
  frame,
  fps,
  accentPrimary,
  accentSecondary,
}) => {
  const { fireGeom, coreGeom, fireMat, coreMat } = useMemo(() => {
    const vertCount = (TRAIL_SEGMENTS + 1) * 2;
    const indices: number[] = [];
    const uvs = new Float32Array(vertCount * 2);

    for (let i = 0; i <= TRAIL_SEGMENTS; i++) {
      const u = i / TRAIL_SEGMENTS;
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
      if (i < TRAIL_SEGMENTS) {
        const b = i * 2;
        indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }

    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
    fg.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    fg.setIndex(indices);

    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
    cg.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uvs), 2));
    cg.setIndex(indices);

    const fm = new THREE.ShaderMaterial({
      vertexShader: HINOKAMI_VERTEX_SHADER,
      fragmentShader: HINOKAMI_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uColorPrimary: { value: new THREE.Color(accentPrimary) },
        uColorSecondary: { value: new THREE.Color(accentSecondary) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    const cm = new THREE.ShaderMaterial({
      vertexShader: HINOKAMI_VERTEX_SHADER,
      fragmentShader: CORE_STREAK_FRAGMENT_SHADER,
      uniforms: {
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    return { fireGeom: fg, coreGeom: cg, fireMat: fm, coreMat: cm };
  }, [accentPrimary, accentSecondary]);

  useEffect(() => {
    return () => {
      fireGeom.dispose();
      coreGeom.dispose();
      fireMat.dispose();
      coreMat.dispose();
    };
  }, [fireGeom, coreGeom, fireMat, coreMat]);

  const trailStart = KATANA_TIMING.arcStart;
  if (frame <= trailStart + 0.5 || frame > 51) {
    return null;
  }

  // Adaptive span prevents vertex pile-up wedges on early ignition frames (f17-22) and tightens neatly during the fast horizontal cleave (f42-50).
  const cleaveTighten = interpolate(frame, [42, 48], [1, 0.42], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const activeSpan = Math.min(
    TRAIL_SPAN_FRAMES * cleaveTighten,
    Math.max(0.6, frame - trailStart),
  );

  const firePos = fireGeom.getAttribute("position") as THREE.BufferAttribute;
  const corePos = coreGeom.getAttribute("position") as THREE.BufferAttribute;

  for (let i = 0; i <= TRAIL_SEGMENTS; i++) {
    const u = i / TRAIL_SEGMENTS;
    const sampleFrame = frame - u * activeSpan;
    const { base, tip } = getBladeTipAndBaseWorldPos(sampleFrame, fps);

    // Billowing outer ukiyo-e flame crest extends beyond the blade tip while keeping the full wheel framed cleanly.
    const bladeDir = tip.clone().sub(base).normalize();
    const bloomScale = interpolate(frame, [42, 47], [1, 0.45], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const flameBloom = (0.2 + Math.sin(u * Math.PI) * 0.92) * bloomScale;
    const outerCrest = tip.clone().addScaledVector(bladeDir, flameBloom);
    const innerAnchor = base.clone().addScaledVector(bladeDir, 0.22);

    const v0 = i * 2;
    const v1 = v0 + 1;

    firePos.setXYZ(v0, innerAnchor.x, innerAnchor.y, innerAnchor.z);
    firePos.setXYZ(v1, outerCrest.x, outerCrest.y, outerCrest.z);

    corePos.setXYZ(v0, base.x, base.y, base.z);
    corePos.setXYZ(v1, tip.x, tip.y, tip.z);
  }

  firePos.needsUpdate = true;
  corePos.needsUpdate = true;
  fireGeom.computeBoundingSphere();
  coreGeom.computeBoundingSphere();

  const ribbonOpacity = interpolate(
    frame,
    [trailStart, trailStart + 2.5, 47, 51],
    [0, 1, 1, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  fireMat.uniforms.uTime.value = frame / fps;
  fireMat.uniforms.uOpacity.value = ribbonOpacity;
  coreMat.uniforms.uOpacity.value = ribbonOpacity;

  return (
    <group>
      <mesh geometry={fireGeom} material={fireMat} renderOrder={2} />
      <mesh geometry={coreGeom} material={coreMat} renderOrder={3} />
    </group>
  );
};
