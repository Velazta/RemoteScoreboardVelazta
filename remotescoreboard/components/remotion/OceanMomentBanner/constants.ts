import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadChakraPetch } from "@remotion/google-fonts/ChakraPetch";
import { z } from "zod";

export const OCEAN_BANNER_WIDTH = 1920;
export const OCEAN_BANNER_HEIGHT = 1080;
export const OCEAN_BANNER_FPS = 60;
export const OCEAN_BANNER_TOTAL_FRAMES = 390;

export const OCEAN_CARD_WIDTH = 1660;
export const OCEAN_CARD_HEIGHT = 440;
export const OCEAN_CARD_LEFT = Math.round((OCEAN_BANNER_WIDTH - OCEAN_CARD_WIDTH) / 2);
export const OCEAN_CARD_TOP = Math.round((OCEAN_BANNER_HEIGHT - OCEAN_CARD_HEIGHT) / 2);

export const OCEAN_THEME_COLORS = {
  oceanDeep: "#0556A8",
  oceanMid: "#109AE8",
  oceanBright: "#3FD5FF",
  oceanCyan: "#7AEBFF",
  ribbonYellow: "#FFE600",
  ribbonGold: "#FFB800",
  textStroke: "#1D94E0",
  textStrokeDeep: "#1272B8",
  textShadow: "#0A4F8A",
  nameplateTop: "#0C63B8",
  nameplateMain: "#084285",
  nameplateDark: "#042552",
  nameplateBorderYellow: "#FFE600",
  topBarViolet: "#7C3AED",
  white: "#FFFFFF",
} as const;

export const OCEAN_TIMING = {
  boxEnterStart: 0,
  boxEnterEnd: 34,
  charEnterStart: 18,
  charEnterEnd: 56,
  nameplateEnterStart: 34,
  nameplateEnterEnd: 62,
  word1EnterStart: 44,
  word1EnterEnd: 92,
  shimmer1Start: 102,
  shimmer1End: 144,
  scrollTransitionStart: 164,
  scrollOutEnd: 204,
  word2EnterStart: 186,
  word2EnterEnd: 236,
  shimmer2Start: 248,
  shimmer2End: 290,
  exitStart: 348,
  exitEnd: 386,
} as const;

const antonDisplay = loadAnton("normal", {
  weights: ["400"],
  subsets: ["latin"],
});

const chakraNameplate = loadChakraPetch("normal", {
  weights: ["600", "700"],
  subsets: ["latin"],
});

export const OCEAN_DISPLAY_FONT = antonDisplay.fontFamily;
export const OCEAN_NAMEPLATE_FONT = chakraNameplate.fontFamily;

export const oceanMomentBannerSchema = z.object({
  firstText: z.string(),
  secondText: z.string(),
  playerName: z.string(),
  textScrollMode: z.enum(["letter-reel", "word-reel", "horizontal-push"]),
  highlightFirstLetter: z.boolean(),
  characterSrc: z.string(),
  characterMediaType: z.enum(["auto", "image", "video"]),
  characterScale: z.number().min(0.3).max(2.5).step(0.05),
  characterOffsetX: z.number().min(-400).max(400).step(1),
  characterOffsetY: z.number().min(-400).max(400).step(1),
  backgroundImageSrc: z.string(),
  backgroundImageOpacity: z.number().min(0).max(0.5).step(0.02),
  oceanPrimary: z.string(),
  oceanBright: z.string(),
  ribbonYellow: z.string(),
  nameplateBlue: z.string(),
  enableAlphaOut: z.boolean(),
  debugBg: z.boolean(),
});

export type OceanMomentBannerProps = z.infer<typeof oceanMomentBannerSchema>;

export const defaultOceanMomentBannerProps: OceanMomentBannerProps = {
  firstText: "FOUR",
  secondText: "KILL",
  playerName: "VELAZTA",
  textScrollMode: "letter-reel",
  highlightFirstLetter: true,
  characterSrc: "player.png",
  characterMediaType: "auto",
  characterScale: 1,
  characterOffsetX: 0,
  characterOffsetY: 0,
  backgroundImageSrc: "player.png",
  backgroundImageOpacity: 0.16,
  oceanPrimary: OCEAN_THEME_COLORS.oceanMid,
  oceanBright: OCEAN_THEME_COLORS.oceanBright,
  ribbonYellow: OCEAN_THEME_COLORS.ribbonYellow,
  nameplateBlue: OCEAN_THEME_COLORS.nameplateMain,
  enableAlphaOut: true,
  debugBg: false,
};

export const isOceanVideoSource = (
  src: string,
  mediaType: "auto" | "image" | "video",
): boolean => {
  if (mediaType === "video") return true;
  if (mediaType === "image") return false;
  return /\.(webm|mp4|mov)(\?.*)?$/i.test(src);
};
