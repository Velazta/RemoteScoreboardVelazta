import { loadFont as loadBarlowCondensed } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as loadChakraPetch } from "@remotion/google-fonts/ChakraPetch";
import { random } from "remotion";
import { z } from "zod";

export const BLUE_BANNER_WIDTH = 1920;
export const BLUE_BANNER_HEIGHT = 1080;
export const BLUE_BANNER_FPS = 60;
export const BLUE_BANNER_TOTAL_FRAMES = 390;

export const BLUE_STRIP_HEIGHT = 480;
export const BLUE_STRIP_TOP = Math.round(
  (BLUE_BANNER_HEIGHT - BLUE_STRIP_HEIGHT) / 2,
);

export const BLUE_THEME_COLORS = {
  iceWhite: "#FFFFFF",
  frostTint: "#E8F6FF",
  skyCyan: "#38BDF8",
  electricCyan: "#00E5FF",
  electricBlue: "#2563EB",
  cobaltDeep: "#1E3A8A",
  royalViolet: "#5B21B6",
  electricViolet: "#7C3AED",
  navyGlassTop: "#0D1736",
  navyGlassBot: "#070D21",
  cyanBorder: "#7DD3FC",
} as const;

export const BLUE_TIMING = {
  preEntryStart: 0,
  slashImpact: 24,
  hitStopEnd: 26,
  preEntryFadeStart: 42,
  preEntryEnd: 58,
  expandStart: 38,
  spikesPierceStart: 44,
  spikesPierceEnd: 74,
  expandEnd: 74,
  leftTextStart: 72,
  leftTextSweepStart: 86,
  leftTextSweepEnd: 112,
  rightTextStart: 90,
  rightTextSweepStart: 104,
  rightTextSweepEnd: 130,
  charRevealStart: 100,
  charRevealEnd: 158,
  nameplateStart: 120,
  nameplateEnd: 184,
  holdShimmer1Start: 214,
  holdShimmer1End: 252,
  holdShimmer2Start: 280,
  holdShimmer2End: 318,
  exitStart: 348,
  exitEnd: 386,
} as const;

const barlowBlackItalic = loadBarlowCondensed("italic", {
  weights: ["700", "800", "900"],
  subsets: ["latin"],
});

const chakraBold = loadChakraPetch("normal", {
  weights: ["600", "700"],
  subsets: ["latin"],
});

export const BLUE_DISPLAY_FONT = barlowBlackItalic.fontFamily;
export const BLUE_NAMEPLATE_FONT = chakraBold.fontFamily;

export const blueMomentBannerSchema = z.object({
  leftText: z.string(),
  rightText: z.string(),
  playerName: z.string(),
  characterSrc: z.string(),
  characterMediaType: z.enum(["auto", "image", "video"]),
  characterScale: z.number().min(0.3).max(2.5).step(0.05),
  characterOffsetX: z.number().min(-400).max(400).step(1),
  characterOffsetY: z.number().min(-400).max(400).step(1),
  backgroundImageSrc: z.string(),
  backgroundImageOpacity: z.number().min(0).max(0.6).step(0.02),
  textPerspectiveDeg: z.number().min(15).max(45).step(1),
  preEntryStyle: z.enum(["clutch-slash", "star-flare", "none"]),
  accentPrimary: z.string(),
  accentSecondary: z.string(),
  accentViolet: z.string(),
  enableAlphaOut: z.boolean(),
  debugBg: z.boolean(),
});

export type BlueMomentBannerProps = z.infer<typeof blueMomentBannerSchema>;

export const defaultBlueMomentBannerProps: BlueMomentBannerProps = {
  leftText: "CLUTCH",
  rightText: "KILL",
  playerName: "RAVELIN",
  characterSrc: "player.png",
  characterMediaType: "auto",
  characterScale: 1,
  characterOffsetX: 0,
  characterOffsetY: 0,
  backgroundImageSrc: "player.png",
  backgroundImageOpacity: 0.28,
  textPerspectiveDeg: 34,
  preEntryStyle: "star-flare",
  accentPrimary: BLUE_THEME_COLORS.electricBlue,
  accentSecondary: BLUE_THEME_COLORS.skyCyan,
  accentViolet: BLUE_THEME_COLORS.electricViolet,
  enableAlphaOut: true,
  debugBg: false,
};

export const isVideoSource = (
  src: string,
  mediaType: "auto" | "image" | "video",
): boolean => {
  if (mediaType === "video") return true;
  if (mediaType === "image") return false;
  return /\.(webm|mp4|mov)(\?.*)?$/i.test(src);
};

export const getBlueShake = (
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
  return {
    x: (random(`${seedPrefix}-x-${idx}`) - 0.5) * 2 * amplitude * decay,
    y: (random(`${seedPrefix}-y-${idx}`) - 0.5) * 2 * amplitude * decay,
    rot: (random(`${seedPrefix}-r-${idx}`) - 0.5) * 2 * amplitude * 0.12 * decay,
  };
};
