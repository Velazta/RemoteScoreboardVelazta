import type {
  AnimationConfig,
  AnimationPresetMeta,
  AnimationSpeed,
  ScoreAnimationPreset,
  TextAnimationPreset,
} from "@/types/animation";

const ANIMATION_STORAGE_PREFIX = "velazta_animation_config_v1_";

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  teamName: "scramble",
  score: "slide",
  customText: "textmorph",
  speed: "normal",
};

export const TEXT_ANIMATION_PRESETS: AnimationPresetMeta<TextAnimationPreset>[] = [
  {
    id: "scramble",
    name: "Scramble Text",
    tag: "Classic",
    description: "Digital character decode locking left-to-right (Originkit + Classic)",
  },
  {
    id: "textmorph",
    name: "Text Morph",
    tag: "Originkit",
    description: "Liquid blur and scale crossfade morph between old and new text",
  },
  {
    id: "blob-reveal",
    name: "Blob Text Reveal",
    tag: "Originkit",
    description: "Organic elastic character pop-in with soft liquid blur merge",
  },
  {
    id: "scroll-reveal",
    name: "Wave Scroll Reveal",
    tag: "Originkit",
    description: "Staggered kinetic lift and unblur reveal triggered on every live update",
  },
  {
    id: "flip-3d",
    name: "3D Broadcast Flip",
    tag: "Esports",
    description: "Mechanical 3D perspective flap transition for team rosters",
  },
  {
    id: "glitch-slice",
    name: "Cyber Glitch",
    tag: "Esports",
    description: "Brief horizontal slice jitter snapping cleanly into the new label",
  },
  {
    id: "typewriter",
    name: "Typewriter",
    tag: "Esports",
    description: "Crisp sequential letter typing with an active cursor caret",
  },
  {
    id: "none",
    name: "Instant",
    tag: "Clean",
    description: "Immediate swap with zero motion delay",
  },
];

export const SCORE_ANIMATION_PRESETS: AnimationPresetMeta<ScoreAnimationPreset>[] = [
  {
    id: "slide",
    name: "Vertical Slide Roll",
    tag: "Classic",
    description: "Directional up/down vertical slide based on score increase or decrease",
  },
  {
    id: "odometer",
    name: "Slot Odometer",
    tag: "Esports",
    description: "Per-digit drum roll animating only the digits that changed",
  },
  {
    id: "pop-bounce",
    name: "Impact Pop",
    tag: "Esports",
    description: "Punchy elastic scale impact for clutch points and counters",
  },
  {
    id: "flip-3d",
    name: "3D Score Flap",
    tag: "Esports",
    description: "Stadium mechanical split-flap flip on every point change",
  },
  {
    id: "textmorph",
    name: "Blur Morph",
    tag: "Originkit",
    description: "Smooth blur crossfade morphing directly into the new number",
  },
  {
    id: "scramble",
    name: "Numeric Scramble",
    tag: "Originkit",
    description: "Rapid 0-9 digital decode before locking onto the new score",
  },
  {
    id: "none",
    name: "Instant",
    tag: "Clean",
    description: "Immediate numeric change with zero motion delay",
  },
];

const SPEED_MULTIPLIERS: Record<AnimationSpeed, number> = {
  fast: 0.75,
  normal: 1,
  dramatic: 1.4,
};

export function getSpeedMultiplier(speed: AnimationSpeed): number {
  return SPEED_MULTIPLIERS[speed] ?? 1;
}

export function getScaledDurationMs(baseMs: number, speed: AnimationSpeed): number {
  return Math.round(baseMs * getSpeedMultiplier(speed));
}

export interface OdometerDigitSlot {
  index: number;
  prevChar: string;
  nextChar: string;
  changed: boolean;
}

export function splitDigitsForOdometer(
  prevStr: string,
  nextStr: string
): OdometerDigitSlot[] {
  const maxLen = Math.max(prevStr.length, nextStr.length);
  const paddedPrev = prevStr.padStart(maxLen, " ");
  const paddedNext = nextStr.padStart(maxLen, " ");

  const slots: OdometerDigitSlot[] = [];
  for (let i = 0; i < maxLen; i++) {
    const p = paddedPrev[i] === " " ? "" : paddedPrev[i];
    const n = paddedNext[i] === " " ? "" : paddedNext[i];
    if (n === "" && p === "") continue;
    slots.push({
      index: slots.length,
      prevChar: p,
      nextChar: n,
      changed: p !== n,
    });
  }
  return slots;
}

const VALID_TEXT_PRESETS = new Set<string>(TEXT_ANIMATION_PRESETS.map((p) => p.id));
const VALID_SCORE_PRESETS = new Set<string>(SCORE_ANIMATION_PRESETS.map((p) => p.id));
const VALID_SPEEDS = new Set<string>(["fast", "normal", "dramatic"]);

export function normalizeAnimationConfig(
  raw: Partial<AnimationConfig> | null | undefined
): AnimationConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_ANIMATION_CONFIG };
  }
  return {
    teamName:
      typeof raw.teamName === "string" && VALID_TEXT_PRESETS.has(raw.teamName)
        ? (raw.teamName as TextAnimationPreset)
        : DEFAULT_ANIMATION_CONFIG.teamName,
    score:
      typeof raw.score === "string" && VALID_SCORE_PRESETS.has(raw.score)
        ? (raw.score as ScoreAnimationPreset)
        : DEFAULT_ANIMATION_CONFIG.score,
    customText:
      typeof raw.customText === "string" && VALID_TEXT_PRESETS.has(raw.customText)
        ? (raw.customText as TextAnimationPreset)
        : DEFAULT_ANIMATION_CONFIG.customText,
    speed:
      typeof raw.speed === "string" && VALID_SPEEDS.has(raw.speed)
        ? (raw.speed as AnimationSpeed)
        : DEFAULT_ANIMATION_CONFIG.speed,
  };
}

export function loadAnimationConfig(matchId: string | null): AnimationConfig {
  if (typeof window === "undefined" || !matchId) {
    return { ...DEFAULT_ANIMATION_CONFIG };
  }
  try {
    const raw = localStorage.getItem(`${ANIMATION_STORAGE_PREFIX}${matchId}`);
    if (!raw) return { ...DEFAULT_ANIMATION_CONFIG };
    return normalizeAnimationConfig(JSON.parse(raw) as Partial<AnimationConfig>);
  } catch {
    return { ...DEFAULT_ANIMATION_CONFIG };
  }
}

export function saveAnimationConfig(matchId: string | null, config: AnimationConfig): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    localStorage.setItem(`${ANIMATION_STORAGE_PREFIX}${matchId}`, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}
