import { describe, expect, test } from "bun:test";
import {
  DEFAULT_ANIMATION_CONFIG,
  TEXT_ANIMATION_PRESETS,
  SCORE_ANIMATION_PRESETS,
  getScaledDurationMs,
  splitDigitsForOdometer,
  normalizeAnimationConfig,
} from "../animationHelpers";

describe("animationHelpers", () => {
  test("includes all 4 originkit text presets plus classic scramble and bonus esports presets", () => {
    const ids = TEXT_ANIMATION_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      "scramble",
      "textmorph",
      "blob-reveal",
      "scroll-reveal",
      "flip-3d",
      "glitch-slice",
      "typewriter",
      "none",
    ]);
  });

  test("includes classic slide roll plus odometer, pop-bounce, flip-3d, textmorph, scramble, and none for scores", () => {
    const ids = SCORE_ANIMATION_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      "slide",
      "odometer",
      "pop-bounce",
      "flip-3d",
      "textmorph",
      "scramble",
      "none",
    ]);
  });

  test("getScaledDurationMs scales duration cleanly by fast / normal / dramatic speed", () => {
    expect(getScaledDurationMs(220, "fast")).toBe(165);
    expect(getScaledDurationMs(220, "normal")).toBe(220);
    expect(getScaledDurationMs(220, "dramatic")).toBe(308);
  });

  test("splitDigitsForOdometer flags only digits that changed between previous and next values", () => {
    const slots = splitDigitsForOdometer("14", "15");
    expect(slots).toEqual([
      { index: 0, prevChar: "1", nextChar: "1", changed: false },
      { index: 1, prevChar: "4", nextChar: "5", changed: true },
    ]);

    const grown = splitDigitsForOdometer("9", "10");
    expect(grown).toEqual([
      { index: 0, prevChar: "", nextChar: "1", changed: true },
      { index: 1, prevChar: "9", nextChar: "0", changed: true },
    ]);
  });

  test("normalizeAnimationConfig sanitizes unknown values back to safe defaults", () => {
    const normalized = normalizeAnimationConfig({
      teamName: "blob-reveal",
      score: "invalid-preset" as never,
      customText: "scroll-reveal",
      speed: "warp" as never,
    });

    expect(normalized).toEqual({
      teamName: "blob-reveal",
      score: DEFAULT_ANIMATION_CONFIG.score,
      customText: "scroll-reveal",
      speed: "normal",
    });
  });
});
