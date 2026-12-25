import React, { useMemo } from "react";
import { interpolate, random } from "remotion";
import { SENTER_COLORS } from "./constants";
import { getDustMoteTexture } from "./flashlightTextures";

interface BeamParticles3DProps {
  frame: number;
  fps: number;
  beamLengthScale: number;
  beamIntensity: number;
  beamFocus: number;
  accentSecondary: string;
}

interface DustMoteSeed {
  id: number;
  baseX: number;
  baseRadiusFrac: number;
  angle: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  wobbleAmp: number;
  wobbleFreq: number;
  size: number;
  twinklePhase: number;
  warmTint: boolean;
}

const DUST_MOTE_COUNT = 56;

// 56 deterministic 3D floating dust motes strictly illuminated inside the volumetric flashlight cone.
export const BeamParticles3D: React.FC<BeamParticles3DProps> = ({
  frame,
  fps,
  beamLengthScale,
  beamIntensity,
  beamFocus,
  accentSecondary,
}) => {
  const moteTex = useMemo(() => getDustMoteTexture(), []);

  useMemo(() => {
    moteTex.needsUpdate = true;
  }, [moteTex]);

  const motes = useMemo<DustMoteSeed[]>(() => {
    const list: DustMoteSeed[] = [];
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      // Bias slightly denser closer to the lens where beam radiance is strongest.
      const depthNorm = Math.pow(random(`dm-x-${i}`), 0.78);
      list.push({
        id: i,
        baseX: 0.42 + depthNorm * 6.1,
        baseRadiusFrac: 0.08 + Math.sqrt(random(`dm-r-${i}`)) * 0.86,
        angle: random(`dm-a-${i}`) * Math.PI * 2,
        driftX: (random(`dm-dx-${i}`) - 0.35) * 0.28,
        driftY: 0.08 + random(`dm-dy-${i}`) * 0.24,
        driftZ: (random(`dm-dz-${i}`) - 0.5) * 0.22,
        wobbleAmp: 0.03 + random(`dm-wa-${i}`) * 0.07,
        wobbleFreq: 2.2 + random(`dm-wf-${i}`) * 3.4,
        size: 0.035 + random(`dm-sz-${i}`) * 0.068,
        twinklePhase: random(`dm-tp-${i}`) * Math.PI * 2,
        warmTint: i % 3 !== 0,
      });
    }
    return list;
  }, []);

  if (beamLengthScale <= 0.02 || beamIntensity <= 0.02) {
    return null;
  }

  const t = frame / fps;
  const maxActiveX = beamLengthScale * 7.2;
  const focusTighten = 1 - beamFocus * 0.3;

  return (
    <group position={[1.7, 0, 0]}>
      {motes.map((m) => {
        // Compute current 3D position drifting slowly through the air.
        const coneRAtBase = (0.35 + (m.baseX / 7.4) * 2.15) * focusTighten;
        const initR = m.baseRadiusFrac * coneRAtBase;
        const px = m.baseX + m.driftX * t;
        const py =
          Math.cos(m.angle) * initR +
          m.driftY * t +
          Math.sin(t * m.wobbleFreq + m.twinklePhase) * m.wobbleAmp;
        const pz =
          Math.sin(m.angle) * initR +
          m.driftZ * t +
          Math.cos(t * m.wobbleFreq * 0.85 + m.twinklePhase) * m.wobbleAmp;

        if (px <= 0.12 || px >= maxActiveX) {
          return null;
        }

        // Strict volumetric cone illumination mask: motes brighten only inside the focused beam envelope.
        const liveConeR = (0.35 + (px / 7.4) * 2.2) * focusTighten;
        const radialDist = Math.hypot(py, pz);
        const insideMask = interpolate(
          radialDist,
          [liveConeR * 0.72, liveConeR * 1.04],
          [1, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          },
        );
        if (insideMask <= 0.02) {
          return null;
        }

        const depthFade = interpolate(px, [0.15, 0.65, 5.2, 6.8], [0, 1, 0.78, 0.15], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const twinkle = 0.62 + 0.38 * Math.sin(t * 9.5 + m.twinklePhase);
        const opacity = Math.min(
          0.95,
          insideMask * depthFade * twinkle * beamIntensity * 0.85,
        );
        if (opacity <= 0.02) {
          return null;
        }

        const scl = m.size * (0.85 + twinkle * 0.3);
        return (
          <mesh key={m.id} position={[px, py, pz]} scale={[scl, scl, 1]} renderOrder={6}>
            <planeGeometry args={[1, 1]} />
            <meshBasicMaterial
              map={moteTex}
              color={
                m.id % 5 === 0
                  ? accentSecondary
                  : m.warmTint
                    ? SENTER_COLORS.beamCoreWarm
                    : SENTER_COLORS.beamCoreWhite
              }
              transparent
              opacity={opacity}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        );
      })}
    </group>
  );
};
