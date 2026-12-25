import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  BLADE_BASE_Y,
  BLADE_TIP_Y,
  KATANA_COLORS,
  getBladeCurveX,
} from "./constants";
import { getKatanaTextureBundle } from "./katanaTextures";

interface Katana3DProps {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  heatProgress: number;
  heatIntensity: number;
  accentPrimary: string;
  accentSecondary: string;
  frame: number;
}

// Lofted Shinogi-Zukuri curved katana blade geometry with sharp diamond ridge, mune spine, and razor kissaki tip.
const buildCurvedKatanaBladeGeometry = (normalInflation = 0): THREE.BufferGeometry => {
  const segments = 48;
  const bladeLen = BLADE_TIP_Y - BLADE_BASE_Y;

  const positions: number[] = [];
  const uvs: number[] = [];

  // 5-vertex closed cross-section (spine back -> shinogi back -> sharp ha -> shinogi front -> spine front).
  // Split into hard-faceted quads per facet strip so specular light snaps sharply off the shinogi ridge.
  const getSlice = (t: number) => {
    const y = BLADE_BASE_Y + t * bladeLen;
    const cx = getBladeCurveX(t);

    // Subtle taper along nagasa, then sharp curved kissaki point over final 13%.
    let halfW = 0.092 * (1 - t * 0.16);
    let halfT = 0.028 * (1 - t * 0.24);
    if (t > 0.87) {
      const kp = (t - 0.87) / 0.13;
      const kissakiEase = Math.pow(1 - kp, 0.72);
      halfW *= Math.max(0.02, kissakiEase);
      halfT *= Math.max(0.03, kissakiEase);
    }

    const inf = normalInflation;
    // Cross-section points in local space: +X is sharp cutting edge (ha), -X is thick spine (mune).
    const ha = new THREE.Vector3(cx + halfW + inf, y, 0);
    const shinogiFront = new THREE.Vector3(
      cx - halfW * 0.22,
      y,
      halfT + inf,
    );
    const muneFront = new THREE.Vector3(
      cx - halfW - inf,
      y,
      halfT * 0.62 + inf * 0.6,
    );
    const muneBack = new THREE.Vector3(
      cx - halfW - inf,
      y,
      -halfT * 0.62 - inf * 0.6,
    );
    const shinogiBack = new THREE.Vector3(
      cx - halfW * 0.22,
      y,
      -halfT - inf,
    );

    return { ha, shinogiFront, muneFront, muneBack, shinogiBack };
  };

  const pushTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    uva: [number, number],
    uvb: [number, number],
    uvc: [number, number],
  ) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
  };

  const pushQuad = (
    a0: THREE.Vector3,
    b0: THREE.Vector3,
    a1: THREE.Vector3,
    b1: THREE.Vector3,
    uA: number,
    uB: number,
    v0: number,
    v1: number,
  ) => {
    pushTri(a0, b0, b1, [uA, v0], [uB, v0], [uB, v1]);
    pushTri(a0, b1, a1, [uA, v0], [uB, v1], [uA, v1]);
  };

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const s0 = getSlice(t0);
    const s1 = getSlice(t1);

    // Front bevel: shinogi -> sharp cutting edge (ha, u: 0.42 -> 1.0)
    pushQuad(s0.shinogiFront, s0.ha, s1.shinogiFront, s1.ha, 0.42, 1.0, t0, t1);
    // Front flat: mune -> shinogi (u: 0.06 -> 0.42)
    pushQuad(
      s0.muneFront,
      s0.shinogiFront,
      s1.muneFront,
      s1.shinogiFront,
      0.06,
      0.42,
      t0,
      t1,
    );
    // Spine (mune): muneBack -> muneFront (u: 0.0 -> 0.06)
    pushQuad(
      s0.muneBack,
      s0.muneFront,
      s1.muneBack,
      s1.muneFront,
      0.0,
      0.06,
      t0,
      t1,
    );
    // Back flat: shinogiBack -> muneBack (u: 0.42 -> 0.06)
    pushQuad(
      s0.shinogiBack,
      s0.muneBack,
      s1.shinogiBack,
      s1.muneBack,
      0.42,
      0.06,
      t0,
      t1,
    );
    // Back bevel: ha -> shinogiBack (u: 1.0 -> 0.42)
    pushQuad(s0.ha, s0.shinogiBack, s1.ha, s1.shinogiBack, 1.0, 0.42, t0, t1);
  }

  // Close kissaki apex cleanly so close-up tip never looks hollow
  const tipSlice = getSlice(1);
  const apex = new THREE.Vector3(getBladeCurveX(1), BLADE_TIP_Y + 0.03, 0);
  pushTri(tipSlice.shinogiFront, tipSlice.ha, apex, [0.42, 1], [1, 1], [1, 1]);
  pushTri(tipSlice.muneFront, tipSlice.shinogiFront, apex, [0.06, 1], [0.42, 1], [0.5, 1]);
  pushTri(tipSlice.muneBack, tipSlice.muneFront, apex, [0, 1], [0.06, 1], [0.2, 1]);
  pushTri(tipSlice.shinogiBack, tipSlice.muneBack, apex, [0.42, 1], [0.06, 1], [0.5, 1]);
  pushTri(tipSlice.ha, tipSlice.shinogiBack, apex, [1, 1], [0.42, 1], [1, 1]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  return geom;
};

// Octagonal beveled tsuba handguard with 4 carved tactical cutouts matching gunmetal-bronze aesthetic.
const buildTsubaGeometry = (): THREE.BufferGeometry => {
  const shape = new THREE.Shape();
  const sides = 8;
  const rx = 0.255;
  const ry = 0.215;

  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  // Four subtle traditional sukashi vent slots around the tsuba body
  const slotAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (const sa of slotAngles) {
    const hole = new THREE.Path();
    const dist = 0.145;
    const cx = Math.cos(sa) * dist;
    const cy = Math.sin(sa) * dist * 0.85;
    hole.absellipse(cx, cy, 0.036, 0.022, 0, Math.PI * 2, false, sa + Math.PI / 2);
    shape.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geom.translate(0, 0, -0.019);
  // Orient flat disc perpendicular to blade +Y axis
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
};

// Slightly curved oval tsuka (handle) geometry running from kashira (-0.68) to fuchi (+0.44).
const buildCurvedTsukaGeometry = (): THREE.BufferGeometry => {
  const radialSegs = 20;
  const heightSegs = 16;
  const yStart = -0.68;
  const yEnd = 0.44;
  const rx = 0.088;
  const rz = 0.056;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let h = 0; h <= heightSegs; h++) {
    const v = h / heightSegs;
    const y = yStart + v * (yEnd - yStart);
    // Gentle counter-curve matching the blade's sori flow
    const cx = -0.035 * Math.pow(1 - v, 2);
    // Slight ergonomic waist taper near center of tsuka
    const waist = 1 - Math.sin(v * Math.PI) * 0.07;

    for (let r = 0; r <= radialSegs; r++) {
      const u = r / radialSegs;
      const theta = u * Math.PI * 2;
      positions.push(
        cx + Math.cos(theta) * rx * waist,
        y,
        Math.sin(theta) * rz * waist,
      );
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let h = 0; h < heightSegs; h++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = h * stride + r;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
};

const HEAT_EDGE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Alpha-safe NormalBlending progressive heat glow tracing the serrated silver hamon edge from hilt to tip.
const HEAT_EDGE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uHeatProgress;
  uniform float uHeatIntensity;
  uniform float uTime;
  uniform vec3 uAccentPrimary;
  uniform vec3 uAccentSecondary;
  varying vec2 vUv;

  float hamonWave(float v) {
    float w1 = sin(v * 46.0) * 0.055;
    float w2 = sin(v * 98.0 + 1.1) * 0.024;
    float ser = abs(sin(v * 28.0)) * 0.032;
    return 0.67 + w1 + w2 - ser;
  }

  void main() {
    if (uHeatProgress <= 0.001 || uHeatIntensity <= 0.001) {
      discard;
    }

    // Progressive wave climbing from hilt (v=0) toward kissaki tip (v=1).
    float climbMask = smoothstep(uHeatProgress + 0.04, uHeatProgress - 0.14, vUv.y);
    float ignFront = exp(-pow((vUv.y - uHeatProgress) / 0.065, 2.0)) * step(0.01, uHeatProgress) * step(uHeatProgress, 0.99);

    float hamonU = hamonWave(vUv.y);
    float edgeMask = smoothstep(hamonU - 0.05, hamonU + 0.04, vUv.x);
    float razorCore = smoothstep(0.84, 0.99, vUv.x);

    float flicker = 0.88 + 0.12 * sin(vUv.y * 32.0 - uTime * 22.0);
    float heat = clamp((edgeMask * climbMask + ignFront * edgeMask * 0.9) * flicker, 0.0, 1.0);

    vec3 moltenGold = vec3(1.0, 0.84, 0.36);
    vec3 whiteHot = vec3(1.0, 0.98, 0.88);

    vec3 col = mix(uAccentPrimary, uAccentSecondary, smoothstep(0.15, 0.55, heat));
    col = mix(col, moltenGold, smoothstep(0.48, 0.85, razorCore * climbMask + ignFront * 0.6));
    col = mix(col, whiteHot, smoothstep(0.75, 1.0, razorCore * climbMask));

    float alpha = clamp(heat * uHeatIntensity * 0.92, 0.0, 1.0);
    if (alpha < 0.01) {
      discard;
    }
    gl_FragColor = vec4(col * (1.0 + uHeatIntensity * 0.35), alpha);
  }
`;

export const Katana3D: React.FC<Katana3DProps> = ({
  position,
  rotation,
  scale = 1,
  heatProgress,
  heatIntensity,
  accentPrimary,
  accentSecondary,
  frame,
}) => {
  const textures = useMemo(() => getKatanaTextureBundle(), []);

  const bladeGeom = useMemo(() => buildCurvedKatanaBladeGeometry(0), []);
  const heatShellGeom = useMemo(() => buildCurvedKatanaBladeGeometry(0.0025), []);
  const tsubaGeom = useMemo(() => buildTsubaGeometry(), []);
  const tsukaGeom = useMemo(() => buildCurvedTsukaGeometry(), []);

  const heatMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: HEAT_EDGE_VERTEX_SHADER,
      fragmentShader: HEAT_EDGE_FRAGMENT_SHADER,
      uniforms: {
        uHeatProgress: { value: 0 },
        uHeatIntensity: { value: 0 },
        uTime: { value: 0 },
        uAccentPrimary: { value: new THREE.Color(accentPrimary) },
        uAccentSecondary: { value: new THREE.Color(accentSecondary) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
  }, [accentPrimary, accentSecondary]);

  // Re-flag canvas textures when remounted across WebGL context lifecycles.
  useMemo(() => {
    textures.bladeColorMap.needsUpdate = true;
    textures.bladeRoughnessMap.needsUpdate = true;
    textures.bladeMetalnessMap.needsUpdate = true;
    textures.bladeBumpMap.needsUpdate = true;
    textures.tsubaBumpMap.needsUpdate = true;
    textures.tsukaColorMap.needsUpdate = true;
    textures.tsukaBumpMap.needsUpdate = true;
    textures.tsukaRoughnessMap.needsUpdate = true;
  }, [textures]);

  useEffect(() => {
    return () => {
      bladeGeom.dispose();
      heatShellGeom.dispose();
      tsubaGeom.dispose();
      tsukaGeom.dispose();
      heatMaterial.dispose();
    };
  }, [bladeGeom, heatShellGeom, tsubaGeom, tsukaGeom, heatMaterial]);

  // Deterministic per-frame shader uniform update before Three.js renders.
  heatMaterial.uniforms.uHeatProgress.value = heatProgress;
  heatMaterial.uniforms.uHeatIntensity.value = heatIntensity;
  heatMaterial.uniforms.uTime.value = frame / 60;

  return (
    <group
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
    >
      {/* Main Black Nichirin curved blade with chrome serrated hamon */}
      <mesh geometry={bladeGeom}>
        <meshStandardMaterial
          map={textures.bladeColorMap}
          roughnessMap={textures.bladeRoughnessMap}
          roughness={1}
          metalnessMap={textures.bladeMetalnessMap}
          metalness={1}
          bumpMap={textures.bladeBumpMap}
          bumpScale={0.018}
          envMapIntensity={1.55}
          emissive={KATANA_COLORS.fireDeep}
          emissiveIntensity={heatProgress * heatIntensity * 0.08}
        />
      </mesh>

      {/* Progressive Hinokami Kagura glowing heat-edge shell along serrated ha */}
      {heatProgress > 0.005 && heatIntensity > 0.005 ? (
        <mesh geometry={heatShellGeom} material={heatMaterial} />
      ) : null}

      {/* Habaki (tapered forged gunmetal-brass blade collar at base of nagasa) */}
      <mesh position={[-0.005, 0.56, 0]} scale={[1.05, 1, 0.44]}>
        <cylinderGeometry args={[0.105, 0.115, 0.13, 8]} />
        <meshStandardMaterial
          color={KATANA_COLORS.habakiMetal}
          metalness={0.9}
          roughness={0.28}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Tsuba (beveled octagonal weathered gunmetal-bronze handguard) */}
      <mesh geometry={tsubaGeom} position={[0, 0.47, 0]}>
        <meshStandardMaterial
          color={KATANA_COLORS.tsubaBronze}
          bumpMap={textures.tsubaBumpMap}
          bumpScale={0.014}
          metalness={0.86}
          roughness={0.34}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Fuchi (upper handle metal collar + esports Crimson/Orange micro trim matching TacticalFlashlight3D) */}
      <mesh position={[-0.002, 0.425, 0]} scale={[1.04, 1, 0.66]}>
        <cylinderGeometry args={[0.092, 0.09, 0.055, 16]} />
        <meshStandardMaterial
          color={KATANA_COLORS.tsubaBronze}
          metalness={0.88}
          roughness={0.32}
        />
      </mesh>
      <mesh position={[-0.002, 0.452, 0]} scale={[1.08, 1, 0.68]}>
        <cylinderGeometry args={[0.094, 0.094, 0.014, 16]} />
        <meshStandardMaterial
          color={accentPrimary}
          metalness={0.82}
          roughness={0.24}
          envMapIntensity={1.6}
        />
      </mesh>
      <mesh position={[-0.004, 0.506, 0]} scale={[1.08, 1, 0.48]}>
        <cylinderGeometry args={[0.112, 0.112, 0.012, 8]} />
        <meshStandardMaterial
          color={accentSecondary}
          metalness={0.84}
          roughness={0.22}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* Tsuka (curved oval handle with black tsuka-ito diamond wrap & silver samegawa studs) */}
      <mesh geometry={tsukaGeom}>
        <meshStandardMaterial
          map={textures.tsukaColorMap}
          bumpMap={textures.tsukaBumpMap}
          bumpScale={0.032}
          roughnessMap={textures.tsukaRoughnessMap}
          roughness={0.95}
          metalness={0.32}
          envMapIntensity={1.0}
        />
      </mesh>

      {/* Kashira (forged gunmetal-bronze pommel cap at handle base) */}
      <mesh position={[-0.035, -0.7, 0]} scale={[1.02, 1, 0.66]}>
        <cylinderGeometry args={[0.088, 0.072, 0.075, 16]} />
        <meshStandardMaterial
          color={KATANA_COLORS.tsubaBronze}
          metalness={0.88}
          roughness={0.32}
        />
      </mesh>
    </group>
  );
};
