import * as THREE from "three";
import { Easing, interpolate, random, spring } from "remotion";
import {
  STATE1_TIMING,
  STATE2_TIMING,
  STATE3_TIMING,
} from "../DaggerPopOverlay/layout";
import { z } from "zod";

export const KATANA_WIDTH = 1920;
export const KATANA_HEIGHT = 1080;
export const KATANA_FPS = 60;
export const KATANA_PRE_ENTRY_DURATION = 60;

// Reused State 1-3 assembly timings when preEntryOnly is toggled to false.
export const KATANA_BANNER_START = 52;
export const KATANA_BANNER_DURATION =
  STATE1_TIMING.morphEnd - STATE1_TIMING.bannerStart;
export const KATANA_STATE2_START = KATANA_BANNER_START + KATANA_BANNER_DURATION;
export const KATANA_STATE2_MOUNT_DURATION =
  STATE3_TIMING.wipeEnd - STATE2_TIMING.start;
export const KATANA_STATE3_START =
  KATANA_STATE2_START + (STATE2_TIMING.end - STATE2_TIMING.start);
export const KATANA_STATE3_DURATION =
  STATE3_TIMING.end - STATE3_TIMING.wipeStart;
export const KATANA_FULL_DURATION =
  KATANA_STATE3_START + KATANA_STATE3_DURATION;

export const KATANA_COLORS = {
  obsidian: "#0B0C10",
  nichirinBlack: "#0D0E12",
  steelSilver: "#E6EEF8",
  tsubaBronze: "#4A4642",
  habakiMetal: "#595146",
  crimson: "#D90429",
  orange: "#FF6B00",
  fireDeep: "#FF4500",
  goldCore: "#FFD166",
  whiteHot: "#FFF8D6",
  white: "#FFFFFF",
  steelRim: "#CFE4FF",
  enemyObsidian: "#1A0A10",
  enemyCrimson: "#9A0320",
  enemyColdWhite: "#EAF4FF",
} as const;

export const KATANA_TIMING = {
  // Phase A: Guard Snap (0-8f) & Incoming Enemy Strike (4-12f)
  guardSnapStart: 0,
  guardSnapEnd: 8,
  enemySlashStart: 4,
  parryFrame: 12,
  // Phase B: Parry Clash & 4-Frame Hit-Stop (12-17f)
  hitStopStart: 12,
  hitStopEnd: 16,
  heatIgniteStart: 15,
  heatIgniteFull: 23,
  // Phase C: Hinokami Kagura Ignition & 360 Flame-Ink Arc (17-42f)
  arcStart: 17,
  arcEnd: 42,
  // Phase D: Final -14deg Horizontal Cleave clearing frame cleanly for DAGGER POP banner at f52 (42-60f)
  cleaveStart: 42,
  cleavePassCenter: 47,
  cleaveExit: 51,
} as const;

// Uniform 3D stage scale matching SenterSavingOverlay and SavingMomentOverlay compact hero footprint.
export const KATANA_STAGE_SCALE = 0.62;

// Katana local landmarks (pivot at Tsuka grip center [0, 0, 0], +Y along blade, +X toward sharp ha edge).
export const BLADE_BASE_Y = 0.58;
export const BLADE_TIP_Y = 4.02;
export const BLADE_CURVE_SORI = 0.24;

export const getBladeCurveX = (t: number): number => {
  return -BLADE_CURVE_SORI * t * t;
};

export const BLADE_BASE_LOCAL = new THREE.Vector3(0.055, BLADE_BASE_Y + 0.06, 0);
export const BLADE_MID_LOCAL = new THREE.Vector3(
  getBladeCurveX(0.48) + 0.06,
  BLADE_BASE_Y + (BLADE_TIP_Y - BLADE_BASE_Y) * 0.48,
  0,
);
export const BLADE_TIP_LOCAL = new THREE.Vector3(
  getBladeCurveX(1),
  BLADE_TIP_Y,
  0,
);

// HUD -14deg alignment in radians for the final horizontal cleave.
export const HUD_SLANT_RAD = (-14 * Math.PI) / 180;

export const katanaParrySchema = z.object({
  preEntryOnly: z.boolean(),
  popupText: z.string(),
  topTag: z.string(),
  playerAvatarSrc: z.string(),
  playerName: z.string(),
  subLabel: z.string(),
  accentPrimary: z.string(),
  accentSecondary: z.string(),
  enableAlphaOut: z.boolean(),
  debugBg: z.boolean(),
});

export type DaggerPopKatanaOverlayProps = z.infer<typeof katanaParrySchema>;

export const defaultKatanaParryProps: DaggerPopKatanaOverlayProps = {
  preEntryOnly: false,
  popupText: "DAGGER POP",
  topTag: "STREAK ALERT",
  playerAvatarSrc: "player.png",
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  accentPrimary: KATANA_COLORS.crimson,
  accentSecondary: KATANA_COLORS.orange,
  enableAlphaOut: true,
  debugBg: false,
};

export const getKatanaShake = (
  frame: number,
  startFrame: number,
  duration: number,
  amplitude: number,
  seedPrefix: string,
): { x: number; y: number; rot: number } => {
  const local = frame - startFrame;
  if (local < 0 || local > duration) {
    return { x: 0, y: 0, rot: 0 };
  }
  const idx = Math.floor(frame);
  const decay = Math.pow(1 - local / duration, 1.5);
  const rx = (random(`${seedPrefix}-x-${idx}`) - 0.5) * 2;
  const ry = (random(`${seedPrefix}-y-${idx}`) - 0.5) * 2;
  const rr = (random(`${seedPrefix}-r-${idx}`) - 0.5) * 2;
  return {
    x: rx * amplitude * decay,
    y: ry * amplitude * decay,
    rot: rr * amplitude * 0.14 * decay,
  };
};

export interface KatanaPose {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  heatProgress: number;
  heatIntensity: number;
}

// Continuous deterministic katana kinematics (supports fractional frames for ultra-smooth 3D ribbon trail sampling).
export const computeKatanaPose = (frame: number, fps: number): KatanaPose => {
  const f = Math.max(0, frame);

  // Guard deflect stance pose (diagonal from bottom-right up-left, silver ha facing incoming top-left strike).
  const guardPos: [number, number, number] = [0.78, -1.58, 0.35];
  const guardRot: [number, number, number] = [0.16, 0.42, 0.62];

  let x = guardPos[0];
  let y = guardPos[1];
  let z = guardPos[2];
  let rx = guardRot[0];
  let ry = guardRot[1];
  let rz = guardRot[2];
  let scale = 1.0;

  if (f <= KATANA_TIMING.guardSnapEnd) {
    // Phase A (0-8f): rapid guard snap from bottom-right into deflect stance.
    const p = interpolate(f, [0, KATANA_TIMING.guardSnapEnd], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.14, 0.94, 0.24, 1),
    });
    x = interpolate(p, [0, 1], [4.1, guardPos[0]]);
    y = interpolate(p, [0, 1], [-3.4, guardPos[1]]);
    z = interpolate(p, [0, 1], [-1.4, guardPos[2]]);
    rx = interpolate(p, [0, 1], [0.55, guardRot[0]]);
    ry = interpolate(p, [0, 1], [-0.45, guardRot[1]]);
    rz = interpolate(p, [0, 1], [-0.42, guardRot[2]]);
  } else if (f < KATANA_TIMING.parryFrame) {
    // Micro anticipation settle right before parry clash (f8-12).
    const p = interpolate(
      f,
      [KATANA_TIMING.guardSnapEnd, KATANA_TIMING.parryFrame],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      },
    );
    x = guardPos[0] + interpolate(p, [0, 1], [0, -0.08]);
    y = guardPos[1] + interpolate(p, [0, 1], [0, 0.05]);
    z = guardPos[2] + interpolate(p, [0, 1], [0, 0.14]);
    rx = guardRot[0] + interpolate(p, [0, 1], [0, -0.04]);
    ry = guardRot[1] + interpolate(p, [0, 1], [0, 0.08]);
    rz = guardRot[2] + interpolate(p, [0, 1], [0, 0.05]);
  } else if (f < KATANA_TIMING.hitStopEnd) {
    // Phase B (12-16f): 4-frame Hit-Stop locked under enemy blow with high-frequency vibration.
    const vib = getKatanaShake(f, KATANA_TIMING.hitStopStart, 4, 0.042, "katana-hitstop");
    x = guardPos[0] - 0.08 + vib.x;
    y = guardPos[1] + 0.05 + vib.y;
    z = guardPos[2] + 0.14;
    rx = guardRot[0] - 0.04;
    ry = guardRot[1] + 0.08;
    rz = guardRot[2] + 0.05 + vib.rot;
  } else if (f < KATANA_TIMING.arcStart) {
    // Brief deflect kick-off into Hinokami counter-arc (f16-17).
    const p = interpolate(f, [KATANA_TIMING.hitStopEnd, KATANA_TIMING.arcStart], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    x = interpolate(p, [0, 1], [guardPos[0] - 0.08, 1.05]);
    y = interpolate(p, [0, 1], [guardPos[1] + 0.05, -1.25]);
    z = interpolate(p, [0, 1], [guardPos[2] + 0.14, 0.48]);
    rx = interpolate(p, [0, 1], [guardRot[0] - 0.04, 0.24]);
    ry = interpolate(p, [0, 1], [guardRot[1] + 0.08, 0.18]);
    rz = interpolate(p, [0, 1], [guardRot[2] + 0.05, 0.28]);
  } else if (f <= KATANA_TIMING.arcEnd) {
    // Phase C (17-42f): Hinokami Kagura wide sweeping Flame-Ink arc (bottom-right -> high overhead -> bottom-left).
    const rawP = interpolate(f, [KATANA_TIMING.arcStart, KATANA_TIMING.arcEnd], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.34, 0.04, 0.24, 1),
    });

    // Continuous 255-degree counter-clockwise wheel ending naturally on the left ready for the -14deg cleave.
    const orbitAngle = interpolate(rawP, [0, 1], [-0.48, Math.PI * 1.06]);
    const orbitRx = interpolate(rawP, [0, 0.5, 1], [1.22, 1.42, 2.35]);
    const orbitRy = interpolate(rawP, [0, 0.5, 1], [1.15, 0.92, 0.62]);

    x = Math.cos(orbitAngle) * orbitRx;
    y = Math.sin(orbitAngle) * orbitRy - 0.14;
    // Surges slightly forward across the top crest of the wheel while keeping full flame arc framed inside 1080p.
    z = 0.35 + Math.sin(rawP * Math.PI) * 0.72;

    // Blade fans radially outward along the wheel and rotates cleanly into the -14deg cleave orientation by f42.
    const wheelRz = orbitAngle - Math.PI * 0.28;
    const cleaveTargetRz = -Math.PI / 2 + HUD_SLANT_RAD;
    const alignBlend = interpolate(rawP, [0.8, 1], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    });
    rz = interpolate(alignBlend, [0, 1], [wheelRz, cleaveTargetRz]);
    rx = interpolate(alignBlend, [0, 1], [0.22 * Math.cos(orbitAngle) + 0.14, 0.14]);
    ry = interpolate(alignBlend, [0, 1], [-0.44 * Math.sin(orbitAngle) + 0.14, 0.28]);
    scale = 0.94 + Math.sin(rawP * Math.PI) * 0.06;
  } else {
    // Phase D (42-60f): Continuous C0 launch from Phase C's exact left endpoint into a blisteringly fast -14deg horizontal cleave.
    const cleaveP = interpolate(
      f,
      [KATANA_TIMING.cleaveStart, KATANA_TIMING.cleaveExit],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.55, 0.0, 0.2, 1),
      },
    );

    // Exact endpoint of Phase C at orbitAngle = 1.06 * PI, sweeping dead-center through y=0 along the -14deg seam.
    const startX = Math.cos(Math.PI * 1.06) * 2.35;
    const startY = Math.sin(Math.PI * 1.06) * 0.62 - 0.14;
    const endX = 6.2 * Math.cos(HUD_SLANT_RAD);
    const endY = 6.2 * Math.sin(HUD_SLANT_RAD) + 0.62;

    x = interpolate(cleaveP, [0, 1], [startX, endX]);
    y = interpolate(cleaveP, [0, 0.4, 1], [startY, 0.22, endY]);
    z = interpolate(cleaveP, [0, 0.45, 1], [0.35, 1.15, 0.65]);

    rz = -Math.PI / 2 + HUD_SLANT_RAD;
    rx = interpolate(cleaveP, [0, 0.5, 1], [0.14, 0.02, -0.14]);
    ry = interpolate(cleaveP, [0, 0.5, 1], [0.28, 0.08, -0.3]);
    scale = 0.96;
  }

  // Spring micro-settle weight on early Phase A entry (purely additive subtle inertia).
  const snapSpring =
    f <= 10
      ? spring({
          frame: f,
          fps,
          config: { damping: 14, stiffness: 260, mass: 0.7 },
        })
      : 1;
  const entryScale = interpolate(snapSpring, [0, 1], [0.94, 1]);

  // Progressive blade edge heat ignition starting at f15 (races from hilt v=0 to tip v=1).
  const heatProgress = interpolate(
    f,
    [KATANA_TIMING.heatIgniteStart, KATANA_TIMING.heatIgniteFull],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    },
  );
  const heatIntensity = interpolate(
    f,
    [KATANA_TIMING.heatIgniteStart, 18, 45, 53],
    [0, 1.25, 1.45, 0.4],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  return {
    position: [x, y, z],
    rotation: [rx, ry, rz],
    scale: scale * entryScale,
    heatProgress,
    heatIntensity,
  };
};

// Reusable deterministic helper computing exact world-space hilt-base, mid-blade, and kissaki tip positions for any frame.
export const getBladeTipAndBaseWorldPos = (
  frame: number,
  fps: number,
): {
  base: THREE.Vector3;
  mid: THREE.Vector3;
  tip: THREE.Vector3;
  pose: KatanaPose;
} => {
  const pose = computeKatanaPose(frame, fps);
  const euler = new THREE.Euler(
    pose.rotation[0],
    pose.rotation[1],
    pose.rotation[2],
    "XYZ",
  );
  const quat = new THREE.Quaternion().setFromEuler(euler);
  const pos = new THREE.Vector3(...pose.position);
  const scl = new THREE.Vector3(pose.scale, pose.scale, pose.scale);
  const matrix = new THREE.Matrix4().compose(pos, quat, scl);

  return {
    base: BLADE_BASE_LOCAL.clone().applyMatrix4(matrix),
    mid: BLADE_MID_LOCAL.clone().applyMatrix4(matrix),
    tip: BLADE_TIP_LOCAL.clone().applyMatrix4(matrix),
    pose,
  };
};
