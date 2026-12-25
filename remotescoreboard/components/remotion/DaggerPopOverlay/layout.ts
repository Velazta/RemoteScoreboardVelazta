import { loadFont } from "@remotion/google-fonts/BarlowCondensed";
import { Easing, interpolate } from "remotion";
import { z } from "zod";

export const HUD_WIDTH = 1920;
export const HUD_HEIGHT = 1080;
export const HUD_FPS = 60;
// Pre-Entry 3D Katana Parry (0-60f) hands off to Banner at f52 -> 52 + 120 + 204 + 44 = 420 frames (7.00s).
export const HUD_TOTAL_FRAMES = 420;

export const HUD_CENTER_X = HUD_WIDTH / 2;
export const HUD_CENTER_Y = HUD_HEIGHT / 2;

export const SKEW_DEG = -14;
export const COUNTER_SKEW_DEG = 14;

export const AVATAR_CARD_SIZE = 204;
export const CONNECTOR_GAP = 62;
export const CONNECTOR_HEIGHT = 6;
export const NAME_CARD_MIN_WIDTH = 496;
export const NAME_CARD_HEIGHT = 136;
export const DUAL_CARD_TOTAL_WIDTH =
  AVATAR_CARD_SIZE + CONNECTOR_GAP + NAME_CARD_MIN_WIDTH;

// Center X of the left Avatar Card when the Dual Card assembly sits centered in 1920px.
export const AVATAR_ANCHOR_X = Math.round(
  (HUD_WIDTH - DUAL_CARD_TOTAL_WIDTH) / 2 + AVATAR_CARD_SIZE / 2,
);

export const BANNER_WIDTH = 760;
export const BANNER_HEIGHT = 166;

export const WIPE_BAND_WIDTH = 980;
export const WIPE_BAND_HEIGHT = 336;
export const WIPE_BAND_LEFT = Math.round(HUD_CENTER_X - WIPE_BAND_WIDTH / 2);
export const WIPE_BAND_TOP = 348;
export const WIPE_BAND_CENTER_Y = WIPE_BAND_TOP + WIPE_BAND_HEIGHT / 2;

const SKEW_TAN = Math.tan((Math.abs(SKEW_DEG) * Math.PI) / 180);
// Exact horizontal offsets at y=0 and y=HUD_HEIGHT for a -14deg slanted line pivoted at WIPE_BAND_CENTER_Y.
export const WIPE_MASK_TOP_SKEW_OFFSET = SKEW_TAN * WIPE_BAND_CENTER_Y;
export const WIPE_MASK_BOTTOM_SKEW_OFFSET =
  SKEW_TAN * (HUD_HEIGHT - WIPE_BAND_CENTER_Y);

export const HUD_COLORS = {
  obsidian: "#0B0C10",
  crimson: "#D90429",
  orange: "#FF6B00",
  warmCream: "#F5EFE6",
  white: "#FFFFFF",
  smokeGlow: "rgba(255, 65, 65, 0.55)",
  cyanSplit: "#00F0FF",
} as const;

export const STATE1_TIMING = {
  daggerStart: 0,
  daggerImpact: 14,
  daggerOvershoot: 20,
  daggerRecoil: 26,
  daggerFadeStart: 36,
  daggerEnd: 48,
  bannerStart: 42,
  bannerRevealEnd: 58,
  textGlitchStart: 50,
  textGlitchEnd: 66,
  holdEnd: 138,
  morphEnd: 162,
} as const;

export const STATE2_TIMING = {
  start: 162,
  avatarFlashEnd: 166,
  connectorStart: 168,
  nameCardStart: 172,
  avatarSpringEnd: 180,
  connectorEnd: 184,
  nameCardRevealEnd: 194,
  sweep1Start: 226,
  sweep1End: 252,
  sweep2Start: 282,
  sweep2End: 308,
  sweep3Start: 332,
  sweep3End: 356,
  end: 366,
} as const;

export const STATE3_TIMING = {
  wipeStart: 366,
  blade1Start: 366,
  blade2Start: 369,
  blade3Start: 372,
  bladeDuration: 20,
  wipeEnd: 392,
  alphaSweepStart: 390,
  alphaSweepEnd: 406,
  alphaFadeStart: 402,
  alphaFadeEnd: 408,
  end: 410,
} as const;

export const WIPE_EASING = Easing.bezier(0.75, 0, 0.25, 1);

export const getWipeBladeProgress = (
  globalFrame: number,
  bladeStart: number,
): number => {
  return interpolate(
    globalFrame,
    [bladeStart, bladeStart + STATE3_TIMING.bladeDuration],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: WIPE_EASING,
    },
  );
};

// Aligns card mask to the chevron shoulder behind Blade 1's tip so no pixels vanish before coverage.
export const getWipeMaskCutX = (
  globalFrame: number,
  bandWidth: number = WIPE_BAND_WIDTH,
): number | null => {
  if (globalFrame < STATE3_TIMING.wipeStart) {
    return null;
  }
  const leadProgress = getWipeBladeProgress(
    globalFrame,
    STATE3_TIMING.blade1Start,
  );
  if (leadProgress >= 0.99) {
    return HUD_WIDTH + 300;
  }
  const noseLead = interpolate(leadProgress, [0, 0.15, 0.85, 1], [0, 0.07, 0.07, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shoulderProgress = Math.max(0, leadProgress - noseLead);
  const bandLeft = Math.round(HUD_CENTER_X - bandWidth / 2);
  return bandLeft + shoulderProgress * bandWidth;
};

export const daggerPopSchema = z.object({
  daggerSrc: z.string(),
  popupText: z.string(),
  playerAvatarSrc: z.string(),
  playerName: z.string(),
  subLabel: z.string(),
  accentPrimary: z.string(),
  accentSecondary: z.string(),
  enableAlphaOut: z.boolean(),
  debugBg: z.boolean(),
});

export type DaggerPopOverlayProps = z.infer<typeof daggerPopSchema>;

export const defaultDaggerPopProps: DaggerPopOverlayProps = {
  daggerSrc: "dagger.png",
  popupText: "DAGGER POP",
  playerAvatarSrc: "player.png",
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  accentPrimary: HUD_COLORS.crimson,
  accentSecondary: HUD_COLORS.orange,
  enableAlphaOut: true,
  debugBg: false,
};

const barlowFontFamily =
  typeof window !== "undefined"
    ? loadFont("italic", {
        weights: ["400", "500", "700"],
        subsets: ["latin"],
      }).fontFamily
    : '"Barlow Condensed", sans-serif';

export const HUD_FONT_FAMILY = barlowFontFamily;
