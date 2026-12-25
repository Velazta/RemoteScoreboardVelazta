import { Easing, interpolate, random, spring } from "remotion";
import { z } from "zod";
import {
  STATE1_TIMING,
  STATE2_TIMING,
  STATE3_TIMING,
} from "../DaggerPopOverlay/layout";

export const CLUTCH_WIDTH = 1920;
export const CLUTCH_HEIGHT = 1080;
export const CLUTCH_FPS = 60;
export const CLUTCH_PRE_ENTRY_DURATION = 60;

// Exact parity with DaggerPopOverlay & SenterSavingOverlay: 52 + 120 + 204 + 44 = 420 frames (7.00s @ 60fps).
export const CLUTCH_BANNER_START = 52;
export const CLUTCH_BANNER_DURATION =
  STATE1_TIMING.morphEnd - STATE1_TIMING.bannerStart;
export const CLUTCH_STATE2_START = CLUTCH_BANNER_START + CLUTCH_BANNER_DURATION;
export const CLUTCH_STATE2_MOUNT_DURATION =
  STATE3_TIMING.wipeEnd - STATE2_TIMING.start;
export const CLUTCH_STATE3_START =
  CLUTCH_STATE2_START + (STATE2_TIMING.end - STATE2_TIMING.start);
export const CLUTCH_STATE3_DURATION =
  STATE3_TIMING.end - STATE3_TIMING.wipeStart;
export const CLUTCH_FULL_DURATION =
  CLUTCH_STATE3_START + CLUTCH_STATE3_DURATION;

// Compact hero 3D scale matching SenterSaving, SavingMoment, and KatanaParry footprints.
export const SKULL_STAGE_SCALE = 0.62;

// Stage 2 MPL-adapted 3-column card geometry (wider than 2-card layout so Stage 3 wipe matches cleanly).
export const KILLER_CARD_WIDTH = 1190;
export const KILLER_CARD_HEIGHT = 212;
export const KILLER_WIPE_BAND_WIDTH = 1320;

export const CLUTCH_COLORS = {
  obsidian: "#0B0C10",
  armorDark: "#1C2029",
  armorChrome: "#A8B3C4",
  boneIvory: "#B9B2A6",
  boneShadow: "#5C5650",
  socketVoid: "#040508",
  steelDark: "#1B1F28",
  steelBright: "#E6EEF8",
  crimson: "#D90429",
  orange: "#FF6B00",
  goldHot: "#FFD166",
  white: "#FFFFFF",
  coolStudioKey: "#E8F1FF",
} as const;

export const SKULL_TIMING = {
  // Phase A (0-11f): 3D Skull snaps into center stage with smoldering crimson eye sockets
  skullEntryStart: 0,
  skullEntryEnd: 11,
  // Phase B (9-17f): Heavy combat blade plunges straight down into the skull crown (ubun-ubun)
  bladeDropStart: 9,
  impaleFrame: 17,
  // Phase C (17-42f): 3-frame Hit-Stop (17-20f), jaw snap, crown crack ignition, bone chips & hero hold
  hitStopStart: 17,
  hitStopEnd: 20,
  recoilPeak: 24,
  specularSweepStart: 25,
  specularSweepEnd: 38,
  holdEnd: 42,
  // Phase D (42-58f): Snappy accelerated exit clearing cleanly as KILLER CLUTCH banner opens at f52
  exitStart: 42,
  exitEnd: 56,
} as const;

export const killerClutch4KSchema = z.object({
  preEntryOnly: z.boolean(),
  popupText: z.string(),
  topTag: z.string(),
  killCountText: z.string(),
  killLabelText: z.string(),
  playerAvatarSrc: z.string(),
  killerVideoSrc: z.string(),
  killerVideoScale: z.number().min(0.2).max(3).step(0.05),
  killerVideoOffsetX: z.number().min(-400).max(400).step(1),
  killerVideoOffsetY: z.number().min(-400).max(400).step(1),
  playerName: z.string(),
  subLabel: z.string(),
  accentPrimary: z.string(),
  accentSecondary: z.string(),
  enableAlphaOut: z.boolean(),
  debugBg: z.boolean(),
});

export type KillerClutch4KOverlayProps = z.infer<typeof killerClutch4KSchema>;

export const defaultKillerClutch4KProps: KillerClutch4KOverlayProps = {
  preEntryOnly: false,
  popupText: "KILLER CLUTCH",
  topTag: "4K ALERT",
  killCountText: "4",
  killLabelText: "KILLS",
  playerAvatarSrc: "player.png",
  killerVideoSrc: "models/butcher_idle_alpha.webm",
  killerVideoScale: 1,
  killerVideoOffsetX: 0,
  killerVideoOffsetY: 0,
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  accentPrimary: CLUTCH_COLORS.crimson,
  accentSecondary: CLUTCH_COLORS.orange,
  enableAlphaOut: true,
  debugBg: false,
};

export const getSkullShake = (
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

export interface SkullImpaleState {
  // Whole skull assembly transform
  skullPos: [number, number, number];
  skullRot: [number, number, number];
  skullScale: number;
  // Articulated lower mandible drop angle (radians) snapping open upon crown impale
  jawDropRad: number;
  // Blade vertical offset relative to skull local crown (0 = seated deep in ubun-ubun)
  bladeLocalY: number;
  bladeVisible: boolean;
  // Emissive eye flare & crown fracture crack glow [0..1+]
  eyeGlow: number;
  crackGlow: number;
  // Impact flash intensity [0..1]
  impaleFlash: number;
}

export const computeSkullImpaleState = (
  frame: number,
  fps: number,
): SkullImpaleState => {
  const f = Math.max(0, frame);

  // Phase A: Skull snaps up heroically from slightly below with weighted spring.
  const entrySpring = spring({
    frame: f,
    fps,
    config: { damping: 13, stiffness: 240, mass: 0.9 },
  });

  let sx = interpolate(entrySpring, [0, 1], [-0.2, 0]);
  let sy = interpolate(entrySpring, [0, 1], [-1.35, -0.22]);
  let sz = interpolate(entrySpring, [0, 1], [-1.2, 0.15]);
  let rx = interpolate(entrySpring, [0, 1], [0.32, 0.08]);
  let ry = interpolate(entrySpring, [0, 1], [-0.48, -0.14]);
  let rz = interpolate(entrySpring, [0, 1], [0.16, -0.05]);
  let skullScale = interpolate(entrySpring, [0, 1], [0.76, 1.0]);

  // Phase B -> C: High-velocity blade plunge straight into crown (ubun-ubun) at f17.
  const bladeVisible = f >= SKULL_TIMING.bladeDropStart;
  let bladeLocalY = 4.6;
  if (f >= SKULL_TIMING.bladeDropStart && f < SKULL_TIMING.impaleFrame) {
    const plungeP = interpolate(
      f,
      [SKULL_TIMING.bladeDropStart, SKULL_TIMING.impaleFrame],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.7, 0, 0.92, 0.2),
      },
    );
    bladeLocalY = interpolate(plungeP, [0, 1], [4.5, 0.14]);
  } else if (f >= SKULL_TIMING.impaleFrame) {
    // Deep final penetration settling right into the skull crown after hit-stop.
    const sinkP = interpolate(f, [17, 20, 23], [0.14, 0.08, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.quad),
    });
    bladeLocalY = sinkP;
  }

  // Phase C (17-42f): Hit-Stop tremor (17-20f) -> heavy downward crush recoil -> menacing hero hold.
  let jawDropRad = 0.04;
  if (f >= SKULL_TIMING.impaleFrame && f < SKULL_TIMING.hitStopEnd) {
    const vib = getSkullShake(f, SKULL_TIMING.hitStopStart, 3, 0.06, "skull-hit");
    sx += vib.x;
    sy += -0.08 + vib.y;
    rz += vib.rot;
    rx += 0.06;
    jawDropRad = interpolate(f, [17, 20], [0.04, 0.14], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (f >= SKULL_TIMING.hitStopEnd && f <= SKULL_TIMING.holdEnd) {
    const recoilSpring = spring({
      frame: f - SKULL_TIMING.hitStopEnd,
      fps,
      config: { damping: 11, stiffness: 200, mass: 1.1 },
    });
    const crushDip = interpolate(
      f,
      [20, 23, 30, 42],
      [-0.24, -0.32, -0.14, -0.18],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.out(Easing.cubic),
      },
    );
    sy = crushDip;
    sz = interpolate(recoilSpring, [0, 1], [0.42, 0.28]);
    rx = interpolate(recoilSpring, [0, 1], [0.22, 0.06]);
    // Slow menacing 3/4 turn during hero hold showing steel blade embedded in crown.
    ry = interpolate(f, [20, 42], [-0.18, 0.18], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.quad),
    });
    rz = interpolate(recoilSpring, [0, 1], [-0.14, -0.06]);
    skullScale = interpolate(recoilSpring, [0, 1], [1.06, 1.0]);

    // Jaw jolts open in silent scream on impact, settling slightly ajar.
    const jawSpring = spring({
      frame: f - SKULL_TIMING.hitStopEnd,
      fps,
      config: { damping: 10, stiffness: 210, mass: 0.9 },
    });
    jawDropRad = interpolate(jawSpring, [0, 1], [0.34, 0.22]);
  } else if (f > SKULL_TIMING.holdEnd) {
    // Phase D (42-56f): Snappy upward-back exit clearing frame cleanly for KILLER CLUTCH banner at f52.
    const exitP = interpolate(
      f,
      [SKULL_TIMING.exitStart, SKULL_TIMING.exitEnd],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: Easing.bezier(0.7, 0, 0.9, 0.2),
      },
    );
    sx = interpolate(exitP, [0, 1], [0, -0.35]);
    sy = interpolate(exitP, [0, 1], [-0.18, 4.4]);
    sz = interpolate(exitP, [0, 1], [0.28, -2.2]);
    rx = interpolate(exitP, [0, 1], [0.06, -0.45]);
    ry = interpolate(exitP, [0, 1], [0.18, 0.75]);
    rz = interpolate(exitP, [0, 1], [-0.06, 0.25]);
    skullScale = interpolate(exitP, [0, 1], [1.0, 0.78]);
    jawDropRad = 0.22;
  }

  // Smoldering eyes flare blazing Crimson-Orange right on crown impale.
  const eyeGlow = interpolate(
    f,
    [0, 10, 16.5, 17.5, 22, 42, 54],
    [0.15, 0.45, 0.55, 2.2, 1.55, 1.35, 0.4],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );

  // Hot crown fracture glow ignites strictly upon impale (f17).
  const crackGlow = interpolate(f, [16.5, 17.5, 22, 42, 54], [0, 2.0, 1.45, 0.95, 0.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const impaleFlash = interpolate(f, [16.5, 17, 19.5, 24], [0, 1, 0.75, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return {
    skullPos: [sx, sy, sz],
    skullRot: [rx, ry, rz],
    skullScale,
    jawDropRad,
    bladeLocalY,
    bladeVisible,
    eyeGlow,
    crackGlow,
    impaleFlash,
  };
};
