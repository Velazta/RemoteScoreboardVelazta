import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CLUTCH_COLORS, type SkullImpaleState } from "./constants";
import { getSkullTextureBundle } from "./skullTextures";

interface SkullAndBlade3DProps {
  state: SkullImpaleState;
  accentPrimary: string;
  accentSecondary: string;
}

// Sharp angular hard-surface tactical esports cranium (faceted armor planes, aggressive V-brow, sculpted cheek blades).
const buildTacticalCraniumGeometry = (): THREE.BufferGeometry => {
  // Moderate segment count + crisp angular sculpting gives machined PMGC/MPL trophy planes instead of a soft balloon.
  const geom = new THREE.SphereGeometry(0.94, 28, 22);
  const pos = geom.getAttribute("position") as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Tall sleek predator proportions
    x *= 0.84;
    y *= 1.06;
    z *= 1.08;

    // Sharp sagittal crown ridge along centerline (machined armored helmet-skull silhouette)
    if (y > 0.25 && Math.abs(x) < 0.24) {
      const crest = Math.cos((x / 0.24) * Math.PI * 0.5);
      y += crest * 0.08;
      z += crest * 0.05;
    }

    // Hard planar temple bevels on left/right sides (sleek tactical angularity)
    if (Math.abs(x) > 0.46 && y > -0.1 && y < 0.56) {
      const sideOver = Math.abs(x) - 0.46;
      x -= Math.sign(x) * sideOver * 0.36;
    }

    // Razor-sharp aggressive V-shaped predator brow ridge overhanging eye sockets
    if (z > 0.38 && y > 0.02 && y < 0.38 && Math.abs(x) < 0.68) {
      const vBrowY = 0.09 + Math.abs(x) * 0.28;
      const distY = Math.abs(y - vBrowY);
      if (distY < 0.16) {
        const ridge = Math.cos((distY / 0.16) * Math.PI * 0.5);
        z += ridge * 0.28;
        y -= ridge * 0.04;
      }
    }

    // Sharp swept-back angular cheek armor blades (zygomatic flare)
    if (z > 0.05 && y > -0.44 && y < -0.02) {
      for (const side of [-1, 1]) {
        const dx = (x - side * 0.5) / 0.26;
        const dy = (y + 0.22) / 0.16;
        const d = Math.hypot(dx, dy);
        if (d < 1) {
          const flare = Math.pow(Math.cos(d * Math.PI * 0.5), 0.85);
          x += side * flare * 0.18;
          z += flare * 0.17;
        }
      }
    }

    // Taper lower rear occiput sharply & recess front lower face into armored respirator maxilla
    if (y < -0.22) {
      const t = Math.min(1, (-0.22 - y) / 0.72);
      if (z < 0.05) {
        x *= 1 - t * 0.48;
        z *= 1 - t * 0.38;
      } else {
        x *= 1 - t * 0.42;
        z += t * 0.14;
      }
    }

    // Deep angular slanted eye-socket trenches
    for (const side of [-1, 1]) {
      const localX = x - side * 0.29;
      const localY = y - (-0.04 + Math.abs(x) * 0.14);
      const d = Math.hypot(localX * 0.96, localY * 1.42);
      if (z > 0.3 && d < 0.26) {
        z -= Math.cos((d / 0.26) * Math.PI * 0.5) * 0.36;
      }
    }

    // Sharp recessed nasal vent cavity
    if (z > 0.42) {
      const nd = Math.hypot(x * 2.2, (y + 0.25) * 1.65);
      if (nd < 0.22) {
        z -= Math.cos((nd / 0.22) * Math.PI * 0.5) * 0.24;
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
};

// Angular hard-surface armored mandible jaw (tactical V-chin that snaps open violently on crown impale).
const buildArmoredMandibleGeometry = (): THREE.BufferGeometry => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 0.14, -0.05),
    new THREE.Vector3(-0.4, -0.18, 0.22),
    new THREE.Vector3(-0.18, -0.34, 0.58),
    new THREE.Vector3(0, -0.39, 0.72),
    new THREE.Vector3(0.18, -0.34, 0.58),
    new THREE.Vector3(0.4, -0.18, 0.22),
    new THREE.Vector3(0.46, 0.14, -0.05),
  ]);
  // 6-sided radial cross-section gives sharp machined armor bevels instead of a soft tube!
  const geom = new THREE.TubeGeometry(curve, 24, 0.12, 6, false);
  geom.computeVertexNormals();
  return geom;
};

// Forged cyber-ritual double-beveled war-blade plunging vertically into the skull crown (ubun-ubun).
const buildWarBladeGeometry = (): THREE.BufferGeometry => {
  const segs = 28;
  const bladeTopY = 0;
  const bladeTipY = -2.35;

  const positions: number[] = [];
  const uvs: number[] = [];

  const getSlice = (t: number) => {
    const y = bladeTopY + t * (bladeTipY - bladeTopY);
    // Aggressive leaf-shaped tactical war-blade with serrated waist notch near hilt and lethal needle point
    const waistNotch = t > 0.08 && t < 0.2 ? 0.86 : 1.0;
    let halfW = 0.275 * waistNotch * (1 + Math.sin(t * Math.PI * 0.78) * 0.16);
    let halfT = 0.072 * (1 - t * 0.42);
    if (t > 0.62) {
      const tp = (t - 0.62) / 0.38;
      const ease = Math.pow(1 - tp, 0.82);
      halfW *= Math.max(0.012, ease);
      halfT *= Math.max(0.018, ease);
    }
    return {
      left: new THREE.Vector3(-halfW, y, 0),
      front: new THREE.Vector3(0, y, halfT),
      right: new THREE.Vector3(halfW, y, 0),
      back: new THREE.Vector3(0, y, -halfT),
    };
  };

  const pushQuad = (
    a0: THREE.Vector3,
    b0: THREE.Vector3,
    a1: THREE.Vector3,
    b1: THREE.Vector3,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
  ) => {
    positions.push(
      a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z,
      a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z,
    );
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const s0 = getSlice(t0);
    const s1 = getSlice(t1);
    const v0 = 1 - t0;
    const v1 = 1 - t1;
    pushQuad(s0.left, s0.front, s1.left, s1.front, 0, 0.5, v0, v1);
    pushQuad(s0.front, s0.right, s1.front, s1.right, 0.5, 1, v0, v1);
    pushQuad(s0.right, s0.back, s1.right, s1.back, 1, 0.5, v0, v1);
    pushQuad(s0.back, s0.left, s1.back, s1.left, 0.5, 0, v0, v1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
};

export const SkullAndBlade3D: React.FC<SkullAndBlade3DProps> = ({
  state,
  accentPrimary,
  accentSecondary,
}) => {
  const textures = useMemo(() => getSkullTextureBundle(), []);

  useMemo(() => {
    Object.values(textures).forEach((t) => {
      t.needsUpdate = true;
    });
  }, [textures]);

  const craniumGeom = useMemo(() => buildTacticalCraniumGeometry(), []);
  const mandibleGeom = useMemo(() => buildArmoredMandibleGeometry(), []);
  const bladeGeom = useMemo(() => buildWarBladeGeometry(), []);

  useEffect(() => {
    return () => {
      craniumGeom.dispose();
      mandibleGeom.dispose();
      bladeGeom.dispose();
    };
  }, [craniumGeom, mandibleGeom, bladeGeom]);

  // Machined dark gunmetal-titanium skull armor material (sleek esports trophy aesthetic!)
  const darkArmorMatProps = {
    map: textures.armorColorMap,
    bumpMap: textures.armorBumpMap,
    bumpScale: 0.045,
    roughnessMap: textures.armorRoughnessMap,
    roughness: 0.34,
    metalness: 0.88,
    envMapIntensity: 1.85,
  };

  // Sharp tapered metallic fang grille coordinates
  const upperFangs = [-0.25, -0.15, -0.05, 0.05, 0.15, 0.25];
  const lowerFangs = [-0.2, -0.1, 0, 0.1, 0.2];

  return (
    <group
      position={state.skullPos}
      rotation={state.skullRot}
      scale={[state.skullScale, state.skullScale, state.skullScale]}
    >
      {/* 1. MACHINED DARK-TITANIUM ARMORED CRANIUM WITH BLAZING MOLTEN CROWN FRACTURES */}
      <mesh geometry={craniumGeom} position={[0, 0.12, 0]}>
        <meshStandardMaterial
          {...darkArmorMatProps}
          emissive={accentSecondary}
          emissiveMap={textures.crackEmissiveMap}
          emissiveIntensity={0.28 + state.crackGlow * 2.25}
        />
      </mesh>

      {/* Brushed Chrome Forehead V-Crest & Cheek Trim Blades (PMGC/MPL hard-surface mechanical detailing) */}
      {[-1, 1].map((side) => (
        <group key={`trim-${side}`}>
          {/* Angled chrome brow armor flange */}
          <mesh
            position={[side * 0.34, 0.28, 0.83]}
            rotation={[0.24, side * -0.34, side * 0.28]}
          >
            <boxGeometry args={[0.42, 0.055, 0.09]} />
            <meshStandardMaterial
              color={CLUTCH_COLORS.armorChrome}
              metalness={0.95}
              roughness={0.22}
              envMapIntensity={2.0}
            />
          </mesh>

          {/* Glowing Crimson-Orange temple energy vent slit */}
          <mesh
            position={[side * 0.62, 0.12, 0.32]}
            rotation={[0, side * 1.12, side * -0.18]}
          >
            <boxGeometry args={[0.28, 0.024, 0.028]} />
            <meshStandardMaterial
              color={accentPrimary}
              emissive={accentPrimary}
              emissiveIntensity={0.8 + state.crackGlow * 2.0}
              toneMapped={false}
            />
          </mesh>

          {/* Swept angular cheek armor fin (flared outward like esports crest armor) */}
          <mesh
            position={[side * 0.56, -0.18, 0.42]}
            rotation={[0.22, side * 0.72, side * -0.26]}
          >
            <boxGeometry args={[0.42, 0.11, 0.075]} />
            <meshStandardMaterial
              color="#3A4152"
              metalness={0.92}
              roughness={0.26}
              envMapIntensity={1.9}
            />
          </mesh>

          {/* Deep Angular Predator Eye-Socket Void */}
          <mesh
            position={[side * 0.285, 0.04, 0.72]}
            rotation={[0.12, side * 0.26, side * 0.24]}
            scale={[1.25, 0.72, 0.5]}
          >
            <octahedronGeometry args={[0.22, 1]} />
            <meshStandardMaterial
              color={CLUTCH_COLORS.socketVoid}
              roughness={0.98}
              metalness={0.05}
            />
          </mesh>

          {/* Fierce Slanted Predator Eye Visor Slit (Crimson outer blaze + molten gold-orange core) */}
          <mesh
            position={[side * 0.28, 0.045, 0.81]}
            rotation={[0.08, side * 0.24, side * 0.22]}
          >
            <boxGeometry args={[0.22, 0.052, 0.04]} />
            <meshStandardMaterial
              color={accentPrimary}
              emissive={accentPrimary}
              emissiveIntensity={1.6 + state.eyeGlow * 2.4}
              toneMapped={false}
            />
          </mesh>
          <mesh
            position={[side * 0.275, 0.045, 0.835]}
            rotation={[0.08, side * 0.24, side * 0.22]}
          >
            <boxGeometry args={[0.13, 0.022, 0.03]} />
            <meshStandardMaterial
              color={CLUTCH_COLORS.goldHot}
              emissive={accentSecondary}
              emissiveIntensity={1.2 + state.eyeGlow * 2.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Razor-Cut Triangular Tactical Nasal Vent */}
      <mesh position={[0, -0.18, 0.88]} rotation={[0.12, 0, Math.PI]} scale={[0.7, 1.25, 0.45]}>
        <coneGeometry args={[0.135, 0.26, 3]} />
        <meshStandardMaterial color={CLUTCH_COLORS.socketVoid} roughness={0.96} />
      </mesh>

      {/* Armored Upper Maxilla Guard + Tapered Chrome Metallic Fangs */}
      <mesh position={[0, -0.44, 0.64]} scale={[1.06, 0.68, 0.88]}>
        <cylinderGeometry args={[0.34, 0.29, 0.22, 8]} />
        <meshStandardMaterial {...darkArmorMatProps} />
      </mesh>
      {upperFangs.map((tx, idx) => {
        const isCanine = idx === 0 || idx === upperFangs.length - 1;
        const zArc = 0.89 - Math.abs(tx) * 0.44;
        const yArc = -0.59 + Math.abs(tx) * 0.08;
        return (
          <mesh
            key={`uf-${idx}`}
            position={[tx, yArc, zArc]}
            rotation={[Math.PI + 0.08, tx * 1.4, 0]}
          >
            <coneGeometry args={[isCanine ? 0.044 : 0.036, isCanine ? 0.21 : 0.16, 4]} />
            <meshStandardMaterial
              color={CLUTCH_COLORS.steelBright}
              roughness={0.22}
              metalness={0.94}
              envMapIntensity={2.0}
            />
          </mesh>
        );
      })}

      {/* 2. ARTICULATED ARMORED LOWER MANDIBLE (Snaps open on crown impale!) */}
      <group position={[0, -0.44, 0.18]} rotation={[state.jawDropRad, 0, 0]}>
        <mesh geometry={mandibleGeom}>
          <meshStandardMaterial {...darkArmorMatProps} />
        </mesh>
        {/* Chrome V-Chin Armor Plate */}
        <mesh position={[0, -0.4, 0.76]} rotation={[0.18, 0, 0]}>
          <boxGeometry args={[0.24, 0.16, 0.08]} />
          <meshStandardMaterial
            color="#3C4456"
            metalness={0.94}
            roughness={0.24}
            envMapIntensity={1.9}
          />
        </mesh>
        {lowerFangs.map((tx, idx) => {
          const zArc = 0.68 - Math.abs(tx) * 0.44;
          return (
            <mesh
              key={`lf-${idx}`}
              position={[tx, -0.2, zArc]}
              rotation={[-0.1, tx * 1.35, 0]}
            >
              <coneGeometry args={[0.034, 0.14, 4]} />
              <meshStandardMaterial
                color="#CFD9E8"
                roughness={0.24}
                metalness={0.92}
              />
            </mesh>
          );
        })}
      </group>

      {/* 3. CYBER-RITUAL WAR-DAGGER PLUNGED STRAIGHT INTO THE UBUN-UBUN CROWN */}
      {state.bladeVisible ? (
        <group
          position={[0.04, 2.04 + state.bladeLocalY, 0.08]}
          rotation={[0.05, 0.12, -0.09]}
        >
          {/* Molten Entry Wound Ring blazing right at skull crown penetration point */}
          {state.bladeLocalY < 0.28 && state.crackGlow > 0.05 ? (
            <mesh
              position={[0, -1.04 - state.bladeLocalY, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <torusGeometry args={[0.29, 0.036, 10, 24]} />
              <meshStandardMaterial
                color={CLUTCH_COLORS.goldHot}
                emissive={accentSecondary}
                emissiveIntensity={state.crackGlow * 3.2}
                toneMapped={false}
              />
            </mesh>
          ) : null}

          {/* Forged Double-Bevel Steel War-Blade with Glowing Crimson-Orange Molten Spine */}
          <mesh geometry={bladeGeom}>
            <meshStandardMaterial
              map={textures.bladeColorMap}
              bumpMap={textures.bladeBumpMap}
              bumpScale={0.022}
              roughnessMap={textures.bladeRoughnessMap}
              roughness={0.24}
              metalness={0.96}
              envMapIntensity={2.3}
              emissive={accentSecondary}
              emissiveMap={textures.bladeEmissiveMap}
              emissiveIntensity={0.95 + state.crackGlow * 1.9}
            />
          </mesh>

          {/* Heavy Swept-Wing Esports Armored Crossguard */}
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.52, 0.14, 0.24]} />
            <meshStandardMaterial
              color="#222630"
              metalness={0.94}
              roughness={0.24}
              envMapIntensity={2.0}
            />
          </mesh>
          {/* Swept angular eagle/dagger wing guards + glowing crimson inlays */}
          {[-1, 1].map((side) => (
            <group key={`wing-${side}`}>
              <mesh
                position={[side * 0.44, -0.05, 0]}
                rotation={[0, 0, side * -0.46]}
              >
                <boxGeometry args={[0.46, 0.105, 0.18]} />
                <meshStandardMaterial
                  color="#383F4F"
                  metalness={0.95}
                  roughness={0.22}
                  envMapIntensity={2.1}
                />
              </mesh>
              <mesh
                position={[side * 0.46, -0.05, 0.095]}
                rotation={[0, 0, side * -0.46]}
              >
                <boxGeometry args={[0.34, 0.032, 0.02]} />
                <meshStandardMaterial
                  color={accentSecondary}
                  emissive={accentSecondary}
                  emissiveIntensity={1.6 + state.crackGlow * 1.5}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}

          {/* Center Crossguard Glowing Crimson Core Diamond */}
          <mesh position={[0, 0.06, 0.125]} rotation={[0, 0, Math.PI / 4]}>
            <octahedronGeometry args={[0.095, 0]} />
            <meshStandardMaterial
              color={accentPrimary}
              emissive={accentPrimary}
              emissiveIntensity={2.2 + state.crackGlow * 1.8}
              toneMapped={false}
            />
          </mesh>

          {/* Anodized Crimson & Signal Orange CNC Bolster Collars */}
          <mesh position={[0, 0.155, 0]}>
            <cylinderGeometry args={[0.135, 0.148, 0.042, 8]} />
            <meshStandardMaterial
              color={accentPrimary}
              metalness={0.85}
              roughness={0.22}
              envMapIntensity={1.8}
            />
          </mesh>
          <mesh position={[0, 0.195, 0]}>
            <cylinderGeometry args={[0.125, 0.13, 0.026, 8]} />
            <meshStandardMaterial
              color={accentSecondary}
              metalness={0.88}
              roughness={0.2}
              envMapIntensity={1.9}
            />
          </mesh>

          {/* Octagonal Machined Tactical Grip Handle */}
          <mesh position={[0, 0.62, 0]} scale={[1.1, 1, 0.76]}>
            <cylinderGeometry args={[0.112, 0.124, 0.86, 8]} />
            <meshStandardMaterial
              color="#14171F"
              bumpMap={textures.bladeBumpMap}
              bumpScale={0.028}
              roughness={0.76}
              metalness={0.32}
            />
          </mesh>
          {[0.34, 0.48, 0.62, 0.76, 0.9].map((gy, idx) => (
            <mesh
              key={`grip-${idx}`}
              position={[0, gy, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1.12, 0.78, 1]}
            >
              <torusGeometry args={[0.118, 0.016, 6, 16]} />
              <meshStandardMaterial color="#4A5366" metalness={0.92} roughness={0.26} />
            </mesh>
          ))}

          {/* Armored Crown Pommel & Glowing Crimson Shard Crystal */}
          <mesh position={[0, 1.09, 0]}>
            <cylinderGeometry args={[0.15, 0.122, 0.13, 8]} />
            <meshStandardMaterial
              color="#434B5D"
              metalness={0.95}
              roughness={0.22}
              envMapIntensity={2.0}
            />
          </mesh>
          <mesh position={[0, 1.24, 0]}>
            <octahedronGeometry args={[0.135, 0]} />
            <meshStandardMaterial
              color={accentPrimary}
              emissive={accentPrimary}
              emissiveIntensity={1.8 + state.crackGlow * 2.0}
              toneMapped={false}
            />
          </mesh>
        </group>
      ) : null}
    </group>
  );
};
