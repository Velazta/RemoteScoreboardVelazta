import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SENTER_COLORS } from "./constants";
import { getFlashlightTextureBundle } from "./flashlightTextures";

interface TacticalFlashlight3DProps {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  switchDepress: number;
  switchLedActive: number;
  reflectorGlow: number;
  accentPrimary: string;
  accentSecondary: string;
  children?: React.ReactNode;
}

// Sculpted LatheGeometry along +Y rotated to +X: 5 deep CNC cooling fins flaring into the tactical head.
const buildCoolingFinsAndHeadGeometry = (): THREE.BufferGeometry => {
  const pts: THREE.Vector2[] = [];
  const add = (r: number, x: number) => pts.push(new THREE.Vector2(r, x));

  // Transition bevel from collar (x=0.74)
  add(0.265, 0.74);
  add(0.29, 0.76);

  // 5 machined radial cooling fins stepping up from r=0.31 to r=0.405
  const finCount = 5;
  const startX = 0.77;
  const pitch = 0.088;
  for (let i = 0; i < finCount; i++) {
    const x0 = startX + i * pitch;
    const outerR = 0.315 + i * 0.022;
    const valleyR = 0.258 + i * 0.014;
    add(outerR - 0.008, x0);
    add(outerR, x0 + 0.012);
    add(outerR, x0 + 0.044);
    add(outerR - 0.008, x0 + 0.056);
    if (i < finCount - 1) {
      add(valleyR, x0 + 0.062);
      add(valleyR, x0 + pitch - 0.004);
    }
  }

  // Flared head housing & inner bezel step (x=1.22..1.66)
  add(0.39, 1.22);
  add(0.422, 1.25);
  add(0.428, 1.32);
  add(0.428, 1.62);
  add(0.415, 1.655);
  // Inner lip stepping down toward lens seat
  add(0.382, 1.655);
  add(0.382, 1.61);

  const geom = new THREE.LatheGeometry(pts, 48);
  // Rotate +Y lathe axis to flashlight +X forward axis
  geom.rotateZ(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
};

// Concave parabolic chrome mirror reflector bowl sitting cleanly inside the head cavity (x=1.15..1.63).
const buildParabolicReflectorGeometry = (): THREE.BufferGeometry => {
  const pts: THREE.Vector2[] = [];
  const segs = 22;
  const xStart = 1.15;
  const xEnd = 1.63;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = xStart + t * (xEnd - xStart);
    const r = 0.072 + 0.308 * Math.pow(t, 0.52);
    pts.push(new THREE.Vector2(r, x));
  }
  const geom = new THREE.LatheGeometry(pts, 48);
  geom.rotateZ(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
};

// Crenellated Strike Bezel with 6 real machined beveled teeth around the front rim (x=1.64..1.77).
const buildStrikeBezelToothGeometry = (): THREE.BufferGeometry => {
  const outerR = 0.426;
  const innerR = 0.376;
  const arcHalf = (Math.PI / 6) * 0.62;
  const segs = 10;

  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = -arcHalf + (i / segs) * arcHalf * 2;
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = -arcHalf + (i / segs) * arcHalf * 2;
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  // Extrude depth runs along +Z; rotate +Y so teeth project forward along +X.
  geom.rotateY(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
};

// Machined tail cap profile with chamfered end & collar step (x=-1.60..-1.24).
const buildTailCapGeometry = (): THREE.BufferGeometry => {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -1.61),
    new THREE.Vector2(0.18, -1.61),
    new THREE.Vector2(0.245, -1.56),
    new THREE.Vector2(0.258, -1.52),
    new THREE.Vector2(0.258, -1.29),
    new THREE.Vector2(0.246, -1.26),
    new THREE.Vector2(0.236, -1.24),
  ];
  const geom = new THREE.LatheGeometry(pts, 40);
  geom.rotateZ(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
};

export const TacticalFlashlight3D: React.FC<TacticalFlashlight3DProps> = ({
  position,
  rotation,
  scale = 1,
  switchDepress,
  switchLedActive,
  reflectorGlow,
  accentPrimary,
  accentSecondary,
  children,
}) => {
  const textures = useMemo(() => getFlashlightTextureBundle(), []);

  // Re-flag canvas textures across WebGL context remounts.
  useMemo(() => {
    textures.knurlAlbedoMap.needsUpdate = true;
    textures.knurlBumpMap.needsUpdate = true;
    textures.knurlRoughnessMap.needsUpdate = true;
    textures.metalAlbedoMap.needsUpdate = true;
    textures.metalBumpMap.needsUpdate = true;
    textures.metalRoughnessMap.needsUpdate = true;
    textures.ledDieMap.needsUpdate = true;
  }, [textures]);

  const headFinsGeom = useMemo(() => buildCoolingFinsAndHeadGeometry(), []);
  const reflectorGeom = useMemo(() => buildParabolicReflectorGeometry(), []);
  const bezelToothGeom = useMemo(() => buildStrikeBezelToothGeometry(), []);
  const tailCapGeom = useMemo(() => buildTailCapGeometry(), []);

  useEffect(() => {
    return () => {
      headFinsGeom.dispose();
      reflectorGeom.dispose();
      bezelToothGeom.dispose();
      tailCapGeom.dispose();
    };
  }, [headFinsGeom, reflectorGeom, bezelToothGeom, tailCapGeom]);

  const toothAngles = [0, 1, 2, 3, 4, 5].map((i) => (i * Math.PI) / 3 + Math.PI / 6);
  const tailRibAngles = Array.from({ length: 12 }, (_, i) => (i * Math.PI * 2) / 12);

  // Side switch rests on upper-front collar face (angled 38deg toward camera so thumb click is clearly visible).
  const switchAngle = 0.68;
  const switchBaseDist = 0.278;
  const switchPush = switchDepress * 0.032;

  const ledIndicatorColor =
    switchLedActive > 0.45 ? SENTER_COLORS.beamCoreWarm : accentPrimary;
  const ledIndicatorEmissive = 0.65 + switchLedActive * 4.5;

  return (
    <group
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
    >
      {/* 1. Tail Cap + 12 Fluted Grip Ribs + Machined Lanyard Ring (x = -1.65 .. -1.24) */}
      <mesh geometry={tailCapGeom}>
        <meshStandardMaterial
          map={textures.metalAlbedoMap}
          bumpMap={textures.metalBumpMap}
          bumpScale={0.014}
          roughnessMap={textures.metalRoughnessMap}
          roughness={0.55}
          metalness={0.86}
          envMapIntensity={1.55}
        />
      </mesh>
      {tailRibAngles.map((ang, i) => (
        <mesh
          key={`rib-${i}`}
          position={[
            -1.41,
            Math.cos(ang) * 0.257,
            Math.sin(ang) * 0.257,
          ]}
          rotation={[ang, 0, 0]}
        >
          <boxGeometry args={[0.21, 0.016, 0.022]} />
          <meshStandardMaterial
            color="#262B35"
            metalness={0.9}
            roughness={0.34}
            envMapIntensity={1.5}
          />
        </mesh>
      ))}
      {/* Tail tactical rubber boot */}
      <mesh position={[-1.62, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.135, 0.145, 0.045, 24]} />
        <meshStandardMaterial color="#101217" roughness={0.88} metalness={0.08} />
      </mesh>
      {/* Stainless steel lanyard loop & mount lug */}
      <mesh position={[-1.63, -0.17, 0]}>
        <boxGeometry args={[0.08, 0.07, 0.055]} />
        <meshStandardMaterial color="#3A404B" metalness={0.92} roughness={0.28} />
      </mesh>
      <mesh position={[-1.71, -0.17, 0]} rotation={[Math.PI / 2, 0.28, 0]}>
        <torusGeometry args={[0.075, 0.013, 12, 28]} />
        <meshStandardMaterial
          color="#8D98AA"
          metalness={0.98}
          roughness={0.18}
          envMapIntensity={1.8}
        />
      </mesh>

      {/* Rear anodized tactical Signal Orange accent bevel ring */}
      <mesh position={[-1.24, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.246, 0.014, 14, 42]} />
        <meshStandardMaterial
          color={accentSecondary}
          metalness={0.78}
          roughness={0.26}
          envMapIntensity={1.5}
        />
      </mesh>

      {/* 2. Main Barrel Body with 1024px Diamond Knurling PBR Maps (x = -1.24 .. +0.34) */}
      <mesh position={[-0.45, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.238, 0.238, 1.58, 48, 1]} />
        <meshStandardMaterial
          map={textures.knurlAlbedoMap}
          bumpMap={textures.knurlBumpMap}
          bumpScale={0.038}
          roughnessMap={textures.knurlRoughnessMap}
          roughness={1}
          metalness={0.86}
          envMapIntensity={1.65}
        />
      </mesh>

      {/* Machined spring-steel tactical pocket clip along lower-back of barrel */}
      <group position={[-0.36, -0.252, -0.05]} rotation={[0.2, 0, 0]}>
        <mesh position={[0, -0.025, 0]}>
          <boxGeometry args={[1.18, 0.024, 0.095]} />
          <meshStandardMaterial
            color="#2D333E"
            metalness={0.92}
            roughness={0.26}
            envMapIntensity={1.6}
          />
        </mesh>
        <mesh position={[0.56, 0.015, 0]} rotation={[0, 0, 0.35]}>
          <boxGeometry args={[0.14, 0.024, 0.095]} />
          <meshStandardMaterial color="#2D333E" metalness={0.92} roughness={0.26} />
        </mesh>
        <mesh position={[-0.58, -0.045, 0]} rotation={[0, 0, -0.28]}>
          <boxGeometry args={[0.16, 0.022, 0.088]} />
          <meshStandardMaterial color="#3A414E" metalness={0.94} roughness={0.24} />
        </mesh>
      </group>

      {/* 3. Tactical Collar & Mechanical Side Switch Assembly (x = +0.34 .. +0.76) */}
      <mesh position={[0.55, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.272, 0.258, 0.42, 40]} />
        <meshStandardMaterial
          map={textures.metalAlbedoMap}
          bumpMap={textures.metalBumpMap}
          bumpScale={0.014}
          roughnessMap={textures.metalRoughnessMap}
          roughness={0.5}
          metalness={0.88}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* Raised machined switch boss + glowing LED indicator ring + depressing rubber switch */}
      <group
        position={[
          0.55,
          Math.cos(switchAngle) * switchBaseDist,
          Math.sin(switchAngle) * switchBaseDist,
        ]}
        rotation={[switchAngle, 0, 0]}
      >
        {/* Flat machined steel switch bezel collar */}
        <mesh position={[0, -0.01, 0]}>
          <cylinderGeometry args={[0.105, 0.125, 0.048, 28]} />
          <meshStandardMaterial
            color="#363D4A"
            metalness={0.94}
            roughness={0.24}
            envMapIntensity={1.7}
          />
        </mesh>
        {/* Micro LED status ring (dim standby red -> bright active white-orange) */}
        <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.078, 0.011, 12, 32]} />
          <meshStandardMaterial
            color={ledIndicatorColor}
            emissive={ledIndicatorColor}
            emissiveIntensity={ledIndicatorEmissive}
            roughness={0.2}
            metalness={0.1}
            toneMapped={false}
          />
        </mesh>
        {/* Depressing tactical rubber click button */}
        <mesh position={[0, 0.036 - switchPush, 0]}>
          <cylinderGeometry args={[0.062, 0.068, 0.044, 24]} />
          <meshStandardMaterial
            color="#15181E"
            roughness={0.85}
            metalness={0.12}
          />
        </mesh>
      </group>

      {/* 4. Sculpted Cooling Fins (5 deep fins) + Flared Armored Head (x = +0.74 .. +1.66) */}
      <mesh geometry={headFinsGeom}>
        <meshStandardMaterial
          map={textures.metalAlbedoMap}
          bumpMap={textures.metalBumpMap}
          bumpScale={0.018}
          roughnessMap={textures.metalRoughnessMap}
          roughness={0.46}
          metalness={0.9}
          envMapIntensity={1.75}
        />
      </mesh>

      {/* Head esports dual accent ring (Crimson + Signal Orange micro trim) */}
      <mesh position={[1.23, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.408, 0.013, 14, 48]} />
        <meshStandardMaterial
          color={accentPrimary}
          metalness={0.8}
          roughness={0.24}
          envMapIntensity={1.55}
        />
      </mesh>
      <mesh position={[1.255, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.422, 0.008, 12, 48]} />
        <meshStandardMaterial
          color={accentSecondary}
          metalness={0.82}
          roughness={0.22}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* 5. Crenellated Strike Bezel (6 beveled tactical steel teeth + base ring) */}
      <mesh position={[1.645, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.405, 0.024, 14, 48]} />
        <meshStandardMaterial
          color="#3A414E"
          metalness={0.95}
          roughness={0.22}
          envMapIntensity={1.85}
        />
      </mesh>
      {toothAngles.map((ang, i) => (
        <mesh
          key={`tooth-${i}`}
          geometry={bezelToothGeom}
          position={[1.65, 0, 0]}
          rotation={[ang, 0, 0]}
        >
          <meshStandardMaterial
            color="#434B5A"
            bumpMap={textures.metalBumpMap}
            bumpScale={0.01}
            metalness={0.96}
            roughness={0.22}
            envMapIntensity={1.9}
          />
        </mesh>
      ))}

      {/* 6. Interior Parabolic Chrome Mirror Reflector (metalness 1.0, roughness 0.05) */}
      <mesh geometry={reflectorGeom}>
        <meshStandardMaterial
          color={SENTER_COLORS.chromeMirror}
          metalness={1.0}
          roughness={0.05}
          envMapIntensity={2.3}
          emissive={SENTER_COLORS.beamCoreWarm}
          emissiveIntensity={reflectorGlow * 0.85}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 7. Quad-Core LED Emitter Module at parabolic vertex (x = +1.155) */}
      <mesh position={[1.155, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.165, 0.165]} />
        <meshStandardMaterial
          map={textures.ledDieMap}
          emissiveMap={textures.ledDieMap}
          emissive={SENTER_COLORS.beamCoreWarm}
          emissiveIntensity={0.25 + reflectorGlow * 9.5}
          roughness={0.2}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* 8. Real Convex Optical Glass Lens (MeshPhysicalMaterial bulging forward along +X) */}
      <mesh
        position={[1.615, 0, 0]}
        rotation={[0, 0, -Math.PI / 2]}
        scale={[1, 0.16, 1]}
      >
        <sphereGeometry args={[0.382, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshPhysicalMaterial
          color="#EBF6FF"
          metalness={0.04}
          roughness={0.03}
          reflectivity={1.0}
          ior={1.52}
          clearcoat={1.0}
          clearcoatRoughness={0.02}
          transparent
          opacity={0.24 + Math.min(0.45, reflectorGlow * 0.22)}
          envMapIntensity={2.5}
          depthWrite={false}
        />
      </mesh>

      {/* Attached optical beam/particles mount point inside flashlight local space */}
      {children}
    </group>
  );
};
