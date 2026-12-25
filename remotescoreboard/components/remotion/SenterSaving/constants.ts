import * as THREE from "three";
import { Easing, interpolate, random, spring } from "remotion";
import {
  STATE1_TIMING,
  STATE2_TIMING,
  STATE3_TIMING,
} from "../DaggerPopOverlay/layout";
import { z } from "zod";

export const SENTER_WIDTH = 1920;
export const SENTER_HEIGHT = 1080;
export const SENTER_FPS = 60;
export const SENTER_PRE_ENTRY_DURATION = 60;

// Reused State 1-3 assembly timings matching DaggerPopOverlay (520f) and SavingMomentOverlay (514f).
export const SENTER_BANNER_START = 52;
export const SENTER_BANNER_DURATION =
  STATE1_TIMING.morphEnd - STATE1_TIMING.bannerStart;
export const SENTER_STATE2_START = SENTER_BANNER_START + SENTER_BANNER_DURATION;
export const SENTER_STATE2_MOUNT_DURATION =
  STATE3_TIMING.wipeEnd - STATE2_TIMING.start;
export const SENTER_STATE3_START =
  SENTER_STATE2_START + (STATE2_TIMING.end - STATE2_TIMING.start);
export const SENTER_STATE3_DURATION =
  STATE3_TIMING.end - STATE3_TIMING.wipeStart;
export const SENTER_FULL_DURATION =
  SENTER_STATE3_START + SENTER_STATE3_DURATION;

export const SENTER_COLORS = {
  obsidian: "#0B0C10",
  anodizedBody: "#181B20",
  edgeWear: "#4A505A",
  chromeMirror: "#F2F7FF",
  crimson: "#D90429",
  orange: "#FF6B00",
  warmRim: "#FF6B00",
  beamCoreWhite: "#FFFFFF",
  beamCoreWarm: "#FFF3DC",
  beamScatterGold: "#FFB85C",
  beamScatterAmber: "#FF6B00",
  coolStudioKey: "#E8F2FF",
} as const;

export const SENTER_TIMING = {
  // Phase A: Drop-In & Mechanical Bounce (0-18f)
  dropStart: 0,
  dropSettle: 18,
  // Phase B: Tactical Aim & Switch Click (18-26f)
  aimStart: 18,
  aimEnd: 24,
  switchClickStart: 23,
  switchClickPeak: 24,
  switchClickEnd: 25,
  // Phase C: Blinding Beam Ignition, Focus Burn & Power-Off Flicker (26-50f)
  beamIgniteStart: 26,
  beamFlickerDip: 27,
  beamFullOpen: 30,
  focusStart: 32,
  blindPeakStart: 35,
  blindPeakEnd: 38,
  focusEnd: 42,
  powerOffStart: 44,
  powerOffCut: 49,
  emberAfterglowEnd: 53,
  // Phase D: Snappy Exit clearing frame for SENTER SAVING banner at f52 (50-60f)
  exitStart: 50,
  exitEnd: 58,
} as const;

// HUD -14deg alignment in radians so the flashlight aim and residual light wipe match broadcast HUD geometry.
export const SENTER_HUD_SLANT_RAD = (-14 * Math.PI) / 180;

// Flashlight local axis points along +X; front lens mouth sits at x = +1.70.
export const LENS_MOUTH_LOCAL = new THREE.Vector3(1.7, 0, 0);
export const BEAM_AXIS_LOCAL = new THREE.Vector3(1, 0, 0);

export const senterSavingSchema = z.object({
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

export type SenterSavingOverlayProps = z.infer<typeof senterSavingSchema>;

export const defaultSenterSavingProps: SenterSavingOverlayProps = {
  preEntryOnly: false,
  popupText: "SENTER SAVING",
  topTag: "FLASHLIGHT SAVE",
  playerAvatarSrc: "player.png",
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  accentPrimary: SENTER_COLORS.crimson,
  accentSecondary: SENTER_COLORS.orange,
  enableAlphaOut: true,
  debugBg: false,
};

export const getSenterShake = (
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
  const decay = Math.pow(1 - local / duration, 1.4);
  const rx = (random(`${seedPrefix}-x-${idx}`) - 0.5) * 2;
  const ry = (random(`${seedPrefix}-y-${idx}`) - 0.5) * 2;
  const rr = (random(`${seedPrefix}-r-${idx}`) - 0.5) * 2;
  return {
    x: rx * amplitude * decay,
    y: ry * amplitude * decay,
    rot: rr * amplitude * 0.1 * decay,
  };
};

export interface FlashlightState {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  switchDepress: number;
  switchLedActive: number;
  reflectorGlow: number;
  beamLengthScale: number;
  beamIntensity: number;
  beamFocus: number;
  flareIntensity: number;
}

// 100% frame-deterministic flashlight pose, switch mechanics, beam ignition, focus burn, and flickers.
export const computeFlashlightState = (
  frame: number,
  fps: number,
): FlashlightState => {
  const f = Math.max(0, frame);

  // Phase A (0-18f): Drop-in from above with weighted mechanical bounce spring.
  const dropSpring = spring({
    frame: f,
    fps,
    config: { damping: 9.5, stiffness: 210, mass: 0.9 },
  });
  const rotBounceSpring = spring({
    frame: Math.max(0, f - 1),
    fps,
    config: { damping: 9.5, stiffness: 210, mass: 0.9 },
  });

  // Compact hero scale aligned with IronShield3D, Katana3D, and the 820px HUD banner footprint.
  const baseScale = 0.64;

  // Settled drop landing pose centered cleanly with full breathing room inside 1920x1080.
  const landPos: [number, number, number] = [-0.46, 0.14, 0.1];
  const landRot: [number, number, number] = [0.44, 0.4, -0.14];

  // Phase B tactical 3/4 aim pose aiming diagonally front-right along -14deg HUD slant.
  const aimPos: [number, number, number] = [-0.68, 0.12, 0.34];
  const aimRot: [number, number, number] = [0.18, -0.34, SENTER_HUD_SLANT_RAD];

  let x = interpolate(dropSpring, [0, 1], [-0.72, landPos[0]]);
  let y = interpolate(dropSpring, [0, 1], [3.65, landPos[1]]);
  let z = interpolate(dropSpring, [0, 1], [-0.75, landPos[2]]);
  let rx = interpolate(rotBounceSpring, [0, 1], [-0.75, landRot[0]]);
  let ry = interpolate(rotBounceSpring, [0, 1], [1.18, landRot[1]]);
  let rz = interpolate(rotBounceSpring, [0, 1], [0.5, landRot[2]]);
  let scale = baseScale;

  if (f > SENTER_TIMING.aimStart && f <= SENTER_TIMING.exitStart) {
    // Phase B (18-24f): snappy tactical aim rotation + subtle micro-push during Phase C burn.
    const aimP = interpolate(
      f,
      [SENTER_TIMING.aimStart, SENTER_TIMING.aimEnd],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.2, 0.95, 0.25, 1),
      },
    );
    x = interpolate(aimP, [0, 1], [landPos[0], aimPos[0]]);
    y = interpolate(aimP, [0, 1], [landPos[1], aimPos[1]]);
    z = interpolate(aimP, [0, 1], [landPos[2], aimPos[2]]);
    rx = interpolate(aimP, [0, 1], [landRot[0], aimRot[0]]);
    ry = interpolate(aimP, [0, 1], [landRot[1], aimRot[1]]);
    rz = interpolate(aimP, [0, 1], [landRot[2], aimRot[2]]);

    // Mechanical micro-jolt when thumb clicks side switch at f24.
    const clickJolt = getSenterShake(f, 23.5, 3, 0.032, "switch-jolt");
    // Subtle heroic aim micro-push during blinding focus burn (f32-42).
    const focusPush = interpolate(f, [32, 37, 44], [0, 0.1, 0.03], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    });
    const burnTremor =
      f >= 35 && f <= 39
        ? getSenterShake(f, 35, 4, 0.02, "burn-jolt")
        : { x: 0, y: 0, rot: 0 };

    x += clickJolt.x + burnTremor.x + focusPush * 0.45;
    y += clickJolt.y + burnTremor.y - focusPush * 0.12;
    z += focusPush * 0.65;
    rz += clickJolt.rot + burnTremor.rot;
    ry -= focusPush * 0.2;
    scale = baseScale + focusPush * 0.12;
  } else if (f > SENTER_TIMING.exitStart) {
    // Phase D (50-58f): snappy accelerated exit upward-left clearing stage cleanly for SENTER SAVING banner at f52.
    const exitP = interpolate(
      f,
      [SENTER_TIMING.exitStart, SENTER_TIMING.exitEnd],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.7, 0, 0.9, 0.2),
      },
    );
    x = interpolate(exitP, [0, 1], [aimPos[0], -4.5]);
    y = interpolate(exitP, [0, 1], [aimPos[1], 3.7]);
    z = interpolate(exitP, [0, 1], [aimPos[2], -1.5]);
    rx = interpolate(exitP, [0, 1], [aimRot[0], -0.45]);
    ry = interpolate(exitP, [0, 1], [aimRot[1], 0.82]);
    rz = interpolate(exitP, [0, 1], [aimRot[2], 0.42]);
    scale = interpolate(exitP, [0, 1], [baseScale, 0.5]);
  }

  // Mechanical side switch depress (f23-25) & micro LED activation.
  const switchDepress = interpolate(
    f,
    [22.5, 24, 25.5, 48, 49.5],
    [0, 1, 0.55, 0.55, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const switchLedActive = interpolate(f, [23.5, 24.5, 48.5, 50], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Volumetric beam length pop-open (4 frames f26-30) + cut off at f49.
  const beamLengthScale =
    f < SENTER_TIMING.beamIgniteStart || f >= SENTER_TIMING.powerOffCut
      ? 0
      : interpolate(
          f,
          [SENTER_TIMING.beamIgniteStart, SENTER_TIMING.beamFullOpen],
          [0.08, 1.0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.out(Easing.cubic),
          },
        );

  // Focus tighten (0 = wide cone, 1 = focused blind-burn cone on f32-42).
  const beamFocus = interpolate(f, [32, 36.5, 41, 44], [0, 1, 0.92, 0.4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });

  // Base beam intensity curve + realistic high-lumen micro-flicker (f27) & double power-off flicker (f45, f47).
  let beamIntensity = 0;
  if (f >= SENTER_TIMING.beamIgniteStart && f < SENTER_TIMING.powerOffCut) {
    const baseCurve = interpolate(
      f,
      [26, 28, 32, 36.5, 40, 44, 48.5],
      [0.85, 1.05, 1.08, 1.48, 1.32, 1.0, 0.9],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      },
    );

    // Deterministic optical flicker envelope: f27 ignition dip, f45 & f47 power-off stutters.
    let flickerMult = 1;
    if (f >= 26.8 && f <= 27.6) {
      flickerMult = 0.34;
    } else if (f >= 44.8 && f <= 45.6) {
      flickerMult = 0.22;
    } else if (f >= 46.8 && f <= 47.6) {
      flickerMult = 0.16;
    }
    beamIntensity = baseCurve * flickerMult;
  }

  // Reflector LED anticipation charge (f24-26), blinding active core (f26-49), and dying 4-frame ember afterglow (f49-53).
  const anticipationGlow = interpolate(f, [23.5, 25.5, 26], [0, 0.42, 0.7], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const afterglow = interpolate(
    f,
    [SENTER_TIMING.powerOffCut, SENTER_TIMING.emberAfterglowEnd],
    [0.52, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    },
  );
  const reflectorGlow =
    f < SENTER_TIMING.beamIgniteStart
      ? anticipationGlow
      : f < SENTER_TIMING.powerOffCut
        ? 0.9 + beamIntensity * 0.65
        : afterglow;

  // Anamorphic lens flare peaks sharply during Blind Peak (f34-41), synced to beam flickers.
  const flareIntensity =
    f >= SENTER_TIMING.beamIgniteStart && f < SENTER_TIMING.powerOffCut
      ? interpolate(f, [26, 29, 33, 36.5, 40.5, 44], [0.25, 0.38, 0.55, 1.0, 0.72, 0.32], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }) *
        (beamIntensity > 0.5 ? 1 : 0.2)
      : 0;

  return {
    position: [x, y, z],
    rotation: [rx, ry, rz],
    scale,
    switchDepress,
    switchLedActive,
    reflectorGlow,
    beamLengthScale,
    beamIntensity,
    beamFocus,
    flareIntensity,
  };
};

// Computes exact world-space lens mouth position and forward aim unit vector for dynamic bounce light & particles.
export const getFlashlightMouthWorld = (
  state: FlashlightState,
): { mouth: THREE.Vector3; forward: THREE.Vector3; quaternion: THREE.Quaternion } => {
  const euler = new THREE.Euler(
    state.rotation[0],
    state.rotation[1],
    state.rotation[2],
    "XYZ",
  );
  const quaternion = new THREE.Quaternion().setFromEuler(euler);
  const pos = new THREE.Vector3(...state.position);
  const scl = new THREE.Vector3(state.scale, state.scale, state.scale);
  const mat = new THREE.Matrix4().compose(pos, quaternion, scl);

  const mouth = LENS_MOUTH_LOCAL.clone().applyMatrix4(mat);
  const forward = BEAM_AXIS_LOCAL.clone().applyQuaternion(quaternion).normalize();
  return { mouth, forward, quaternion };
};
