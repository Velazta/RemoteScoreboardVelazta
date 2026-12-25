import { random } from "remotion";
import { z } from "zod";
import {
  STATE1_TIMING,
  STATE2_TIMING,
  STATE3_TIMING,
} from "../DaggerPopOverlay";

export const SAVING_WIDTH = 1920;
export const SAVING_HEIGHT = 1080;
export const SAVING_FPS = 60;

// Timeline assembly: 3D Shield Bash pre-entry (0-54f) seamlessly hands off into reused State 1-3 HUD sequences.
export const SHIELD_BASH_DURATION = 54;
export const SAVING_BANNER_START = 46;
export const SAVING_BANNER_DURATION =
  STATE1_TIMING.morphEnd - STATE1_TIMING.bannerStart;
export const SAVING_STATE2_START = SAVING_BANNER_START + SAVING_BANNER_DURATION;
export const SAVING_STATE2_MOUNT_DURATION =
  STATE3_TIMING.wipeEnd - STATE2_TIMING.start;
export const SAVING_STATE3_START =
  SAVING_STATE2_START + (STATE2_TIMING.end - STATE2_TIMING.start);
export const SAVING_STATE3_DURATION =
  STATE3_TIMING.end - STATE3_TIMING.wipeStart;
export const SAVING_TOTAL_FRAMES =
  SAVING_STATE3_START + SAVING_STATE3_DURATION;

// Configurable straightening fix (deg) for the diagonally tilted iron-shield.png source.
export const SHIELD_PNG_TILT_FIX_DEG = -35;

export const SHIELD_ASSET_PATH = "assets/iron-shield.png";
export const SHIELD_WORLD_HEIGHT = 2.65;
export const SHIELD_DEPTH = 0.2;
// Uniform 3D stage scale matching SenterSavingOverlay and KatanaParry compact hero footprint.
export const SHIELD_STAGE_SCALE = 0.62;

export const BASH_COLORS = {
  obsidian: "#0B0C10",
  gunmetalDark: "#1B1F29",
  gunmetalEdge: "#2A303E",
  concreteDark: "#1B1E26",
  concreteMid: "#2D3342",
  crimson: "#D90429",
  orange: "#FF6B00",
  goldSpark: "#FFD166",
  white: "#FFFFFF",
  coolSteelKey: "#E8F2FF",
} as const;

export const BASH_TIMING = {
  // Phase A: Stealth Entry (0-6f) & Wind-Up Anticipation (6-11f)
  entryStart: 0,
  entryEnd: 6,
  windupStart: 6,
  windupEnd: 11,
  // Phase B: Explosive Sudden Lunge / Ram (11-19f)
  lungeStart: 11,
  impactFrame: 19,
  // Phase C: Heavy Collision & 3-Frame Hit-Stop (19-22f)
  hitStopStart: 19,
  hitStopEnd: 22,
  // Phase D: Wall Shatter, Shockwave, Sparks & Heavy Recoil (22-38f)
  shatterStart: 22,
  overshootEnd: 26,
  specularSweepStart: 25,
  specularSweepEnd: 36,
  recoilEnd: 38,
  // Phase E: Exit Hand-off Trigger (38-54f)
  exitStart: 38,
  exitEnd: 54,
} as const;

export const WALL_REST_POS: readonly [number, number, number] = [0.52, -0.02, 0.28];
export const WALL_REST_ROT: readonly [number, number, number] = [0.04, -0.28, -0.07];
export const WALL_WIDTH = 2.48;
export const WALL_HEIGHT = 2.78;
export const WALL_DEPTH = 0.28;

export const IMPACT_POINT: readonly [number, number, number] = [0.24, 0.04, 0.72];

export const savingMomentSchema = z.object({
  shieldSrc: z.string(),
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

export type SavingMomentOverlayProps = z.infer<typeof savingMomentSchema>;

export const defaultSavingMomentProps: SavingMomentOverlayProps = {
  shieldSrc: SHIELD_ASSET_PATH,
  popupText: "SAVING MOMENT",
  topTag: "CLUTCH SAVE",
  playerAvatarSrc: "player.png",
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  accentPrimary: BASH_COLORS.crimson,
  accentSecondary: BASH_COLORS.orange,
  enableAlphaOut: true,
  debugBg: false,
};

// Deterministic trauma shake driven purely by frame index and Remotion random(seed).
export const getDeterministicShake = (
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
  const decay = Math.pow(1 - local / duration, 1.55);
  const rx = (random(`${seedPrefix}-x-${frame}`) - 0.5) * 2;
  const ry = (random(`${seedPrefix}-y-${frame}`) - 0.5) * 2;
  const rr = (random(`${seedPrefix}-r-${frame}`) - 0.5) * 2;
  return {
    x: rx * amplitude * decay,
    y: ry * amplitude * decay,
    rot: rr * amplitude * 0.12 * decay,
  };
};
