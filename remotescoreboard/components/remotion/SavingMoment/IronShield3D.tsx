import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { BASH_COLORS, SHIELD_DEPTH } from "./constants";
import type { ShieldAssets } from "./shieldTextures";

interface IronShield3DProps {
  assets: ShieldAssets;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  opacity?: number;
  impactGlow?: number;
  accentSecondary: string;
}

// Re-buckets extruded triangles into 3 clean groups: 0=front textured plate, 1=bevel/sides, 2=rear armor plate.
const buildShieldExtrudeGeometry = (assets: ShieldAssets): THREE.BufferGeometry => {
  const bevelThickness = 0.03;
  const extrudeDepth = Math.max(0.06, SHIELD_DEPTH - bevelThickness * 2);

  const raw = new THREE.ExtrudeGeometry(assets.shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 8,
  });

  raw.translate(0, 0, -extrudeDepth / 2);
  raw.computeVertexNormals();

  const posAttr = raw.getAttribute("position");
  const normAttr = raw.getAttribute("normal");
  const { minX, maxX, minY, maxY, uMin, uMax, vMin, vMax } = assets.uvBounds;
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);

  const buckets = {
    front: { pos: [] as number[], norm: [] as number[], uv: [] as number[] },
    edge: { pos: [] as number[], norm: [] as number[], uv: [] as number[] },
    back: { pos: [] as number[], norm: [] as number[], uv: [] as number[] },
  };

  for (let i = 0; i < posAttr.count; i += 3) {
    const avgNz =
      (normAttr.getZ(i) + normAttr.getZ(i + 1) + normAttr.getZ(i + 2)) / 3;
    const target =
      avgNz > 0.78
        ? buckets.front
        : avgNz < -0.78
          ? buckets.back
          : buckets.edge;

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const x = posAttr.getX(idx);
      const y = posAttr.getY(idx);
      const z = posAttr.getZ(idx);
      const nx = normAttr.getX(idx);
      const ny = normAttr.getY(idx);
      const nz = normAttr.getZ(idx);

      target.pos.push(x, y, z);
      target.norm.push(nx, ny, nz);

      if (target === buckets.front) {
        const tx = Math.max(0, Math.min(1, (x - minX) / spanX));
        const ty = Math.max(0, Math.min(1, (y - minY) / spanY));
        target.uv.push(uMin + tx * (uMax - uMin), vMin + ty * (vMax - vMin));
      } else {
        target.uv.push(x * 0.75 + z * 2.4, y * 0.75);
      }
    }
  }

  raw.dispose();

  const mergedPos = [
    ...buckets.front.pos,
    ...buckets.edge.pos,
    ...buckets.back.pos,
  ];
  const mergedNorm = [
    ...buckets.front.norm,
    ...buckets.edge.norm,
    ...buckets.back.norm,
  ];
  const mergedUv = [
    ...buckets.front.uv,
    ...buckets.edge.uv,
    ...buckets.back.uv,
  ];

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(mergedPos, 3));
  geom.setAttribute("normal", new THREE.Float32BufferAttribute(mergedNorm, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(mergedUv, 2));

  const frontCount = buckets.front.pos.length / 3;
  const edgeCount = buckets.edge.pos.length / 3;
  const backCount = buckets.back.pos.length / 3;

  geom.clearGroups();
  geom.addGroup(0, frontCount, 0);
  geom.addGroup(frontCount, edgeCount, 1);
  geom.addGroup(frontCount + edgeCount, backCount, 2);
  geom.computeBoundingSphere();
  return geom;
};

export const IronShield3D: React.FC<IronShield3DProps> = ({
  assets,
  position,
  rotation,
  scale = 1,
  opacity = 1,
  impactGlow = 0,
  accentSecondary,
}) => {
  const geometry = useMemo(() => buildShieldExtrudeGeometry(assets), [assets]);

  const materials = useMemo(() => {
    // Re-flag canvas textures when remounted across WebGL context lifecycles (e.g. Studio scrubbing).
    assets.colorMap.needsUpdate = true;
    assets.bumpMap.needsUpdate = true;
    assets.roughnessMap.needsUpdate = true;
    assets.metalnessMap.needsUpdate = true;
    assets.gunmetalBumpMap.needsUpdate = true;

    const frontMat = new THREE.MeshStandardMaterial({
      map: assets.colorMap,
      bumpMap: assets.bumpMap,
      bumpScale: 0.055,
      roughnessMap: assets.roughnessMap,
      roughness: 1,
      metalnessMap: assets.metalnessMap,
      metalness: 0.92,
      envMapIntensity: 1.35,
      emissive: new THREE.Color(accentSecondary),
      emissiveIntensity: 0,
    });

    const edgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(BASH_COLORS.gunmetalEdge),
      bumpMap: assets.gunmetalBumpMap,
      bumpScale: 0.025,
      roughness: 0.3,
      metalness: 0.94,
      envMapIntensity: 1.5,
      emissive: new THREE.Color(accentSecondary),
      emissiveIntensity: 0,
    });

    const backMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(BASH_COLORS.gunmetalDark),
      bumpMap: assets.gunmetalBumpMap,
      bumpScale: 0.02,
      roughness: 0.38,
      metalness: 0.88,
      envMapIntensity: 1.2,
    });

    return [frontMat, edgeMat, backMat];
  }, [assets, accentSecondary]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      materials.forEach((m) => m.dispose());
    };
  }, [geometry, materials]);

  // Synchronize deterministic per-frame opacity and impact rim emissive before Three.js renders.
  const isFading = opacity < 0.995;
  for (let i = 0; i < materials.length; i++) {
    const mat = materials[i];
    mat.transparent = isFading;
    mat.opacity = opacity;
    mat.depthWrite = !isFading;
    if (i === 0) {
      mat.emissiveIntensity = impactGlow * 0.22;
    } else if (i === 1) {
      mat.emissiveIntensity = impactGlow * 0.72;
    }
  }

  if (opacity <= 0.005) {
    return null;
  }

  const rearZ = -(SHIELD_DEPTH / 2 + 0.025);
  const braceW = assets.worldWidth * 0.62;

  return (
    <group
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
    >
      {/* Main beveled 3D extruded iron shield body */}
      <mesh geometry={geometry} material={materials} />

      {/* Rear forged steel reinforcement ribs & grip brace (visible during oblique entry/wind-up) */}
      <mesh position={[0, 0.34, rearZ]}>
        <boxGeometry args={[braceW, 0.14, 0.05]} />
        <meshStandardMaterial
          color="#161922"
          metalness={0.9}
          roughness={0.34}
          transparent={isFading}
          opacity={opacity}
          depthWrite={!isFading}
        />
      </mesh>
      <mesh position={[0, -0.34, rearZ]}>
        <boxGeometry args={[braceW, 0.14, 0.05]} />
        <meshStandardMaterial
          color="#161922"
          metalness={0.9}
          roughness={0.34}
          transparent={isFading}
          opacity={opacity}
          depthWrite={!isFading}
        />
      </mesh>
      <mesh position={[0, 0, rearZ - 0.055]}>
        <boxGeometry args={[0.16, 0.68, 0.08]} />
        <meshStandardMaterial
          color="#242A37"
          metalness={0.85}
          roughness={0.42}
          transparent={isFading}
          opacity={opacity}
          depthWrite={!isFading}
        />
      </mesh>
    </group>
  );
};
