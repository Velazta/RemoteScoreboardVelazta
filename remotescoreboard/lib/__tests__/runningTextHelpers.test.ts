import { describe, expect, it } from "bun:test";
import {
  DEFAULT_RUNNING_TEXT_CONFIG,
  RUNNING_TEXT_DISPLAY_MODES,
  normalizeRunningTextConfig,
  buildActiveTickerString,
  getTickerBackgroundCss,
  getOutlineStrokeColor,
  getMarqueeDurationSeconds,
  getTickerRepeatCount,
  getEnabledTickerMessages,
  resolveReceivedFlash,
  getTickerBorderCss,
  getPinnedDockPresetY,
} from "@/lib/runningTextHelpers";

describe("runningTextHelpers", () => {
  it("exposes all 6 display modes including Work Louder led-matrix and industrial-tape", () => {
    expect(RUNNING_TEXT_DISPLAY_MODES.map((m) => m.id)).toEqual([
      "regular",
      "glow",
      "led-matrix",
      "industrial-tape",
      "glass-pill",
      "outline",
    ]);
  });

  it("clamps numeric bounds and sanitizes unknown displayMode/direction/pinnedSceneId", () => {
    const clean = normalizeRunningTextConfig({
      displayMode: "unknown",
      direction: "diagonal",
      pinnedSceneId: "scene-9",
      speedPxPerSec: 999,
      loopGapPx: 2,
      bgOpacity: 150,
      fontSize: 4,
      paddingY: 100,
    });
    expect(clean.displayMode).toBe(DEFAULT_RUNNING_TEXT_CONFIG.displayMode);
    expect(clean.direction).toBe("left");
    expect(clean.pinnedSceneId).toBeNull();
    expect(clean.speedPxPerSec).toBe(240);
    expect(clean.loopGapPx).toBe(32);
    expect(clean.bgOpacity).toBe(100);
    expect(clean.fontSize).toBe(18);
    expect(clean.paddingY).toBe(32);
  });

  it("joins only enabled non-empty queue items with custom separator", () => {
    const joined = buildActiveTickerString(
      [
        { id: "1", text: "GRAND FINALS", enabled: true },
        { id: "2", text: "HIDDEN MSG", enabled: false },
        { id: "3", text: "SAWERIA.CO/VELAZTA", enabled: true },
      ],
      "//"
    );
    expect(joined).toBe("GRAND FINALS   //   SAWERIA.CO/VELAZTA");
  });

  it("resolves solid & gradient backgrounds via TextStyleHelper and outline fallback stroke hex", () => {
    const gradJson = JSON.stringify({
      version: 1,
      type: "gradient",
      solidColor: "#121216",
      solidOpacity: 100,
      gradient: {
        angle: 90,
        stops: [
          { id: "s1", offset: 0, color: "#a855f7", opacity: 100 },
          { id: "s2", offset: 100, color: "#0be6c4", opacity: 100 },
        ],
      },
      shadows: [],
    });
    expect(getTickerBackgroundCss(gradJson)).toContain("linear-gradient(");
    expect(getOutlineStrokeColor(gradJson)).toBe("#a855f7");
    expect(getMarqueeDurationSeconds(60, 120)).toBeGreaterThanOrEqual(4);
  });

  it("repeats short marquee strings inside each half to avoid blank gaps on 1920px OBS", () => {
    expect(getTickerRepeatCount("LIVE")).toBeGreaterThanOrEqual(4);
    expect(getTickerRepeatCount("A".repeat(120))).toBe(1);
  });

  it("extracts enabled individual headlines for vertical-up cycling", () => {
    const list = getEnabledTickerMessages([
      { id: "1", text: "HEADLINE A", enabled: true },
      { id: "2", text: "   ", enabled: true },
      { id: "3", text: "DISABLED", enabled: false },
      { id: "4", text: "HEADLINE B", enabled: true },
    ]);
    expect(list).toEqual(["HEADLINE A", "HEADLINE B"]);
  });

  it("recomputes local expiresAt from durationMs on flash receipt to prevent clock skew", () => {
    const now = 1_700_000_000_000;
    // Simulate sender clock 60 seconds behind receiver clock
    const resolved = resolveReceivedFlash(
      { id: "f1", text: "MATCH POINT", durationMs: 10000, expiresAt: now - 50000 },
      now
    );
    expect(resolved?.expiresAt).toBe(now + 10000);
    expect(resolved?.durationMs).toBe(10000);
    expect(resolveReceivedFlash({ id: "f2", text: "BAD", durationMs: 0, expiresAt: now }, now)).toBeNull();
  });

  it("clamps pinned canvas geometry and borderOpacity, defaults showBorder off, and allows empty separator", () => {
    expect(DEFAULT_RUNNING_TEXT_CONFIG.showBorder).toBe(false);
    const clean = normalizeRunningTextConfig({
      borderOpacity: 180,
      pinnedX: -50,
      pinnedY: 2000,
      pinnedWidth: 100,
      separator: "",
    });
    expect(clean.borderOpacity).toBe(100);
    expect(clean.pinnedX).toBe(0);
    expect(clean.pinnedY).toBe(1040);
    expect(clean.pinnedWidth).toBe(260);
    expect(clean.separator).toBe("");
    expect(getPinnedDockPresetY("top")).toBe(36);
    expect(getPinnedDockPresetY("center")).toBe(495);
    expect(getPinnedDockPresetY("bottom")).toBe(940);
  });

  it("returns explicit longhand border sides only (never shorthand border) and supports transparent outline", () => {
    const offStyle = getTickerBorderCss(
      { ...DEFAULT_RUNNING_TEXT_CONFIG, showBorder: false, borderColor: "#A855F7", borderOpacity: 80 },
      false
    );
    expect("border" in offStyle).toBe(false);
    expect(offStyle.borderTop).toBe("none");
    expect(offStyle.borderBottom).toBe("none");
    expect(offStyle.borderLeft).toBe("none");
    expect(offStyle.borderRight).toBe("none");

    const transparentStyle = getTickerBorderCss(
      { ...DEFAULT_RUNNING_TEXT_CONFIG, showBorder: true, borderColor: "#0BE6C4", borderOpacity: 0 },
      false
    );
    expect(transparentStyle.borderTop).toBe("none");

    const customSolid = getTickerBorderCss(
      { ...DEFAULT_RUNNING_TEXT_CONFIG, displayMode: "regular", showBorder: true, borderColor: "#0BE6C4", borderOpacity: 50 },
      false
    );
    expect(customSolid.borderTop).toBe("1px solid rgba(11, 230, 196, 0.5)");
    expect(customSolid.borderLeft).toBe("1px solid rgba(11, 230, 196, 0.5)");

    const tapeStyle = getTickerBorderCss(
      { ...DEFAULT_RUNNING_TEXT_CONFIG, displayMode: "industrial-tape", showBorder: true, borderColor: "#F59E0B", borderOpacity: 100 },
      false
    );
    expect(tapeStyle.borderTop).toBe("2px solid rgba(245, 158, 11, 1)");
    expect(tapeStyle.borderBottom).toBe("2px solid rgba(245, 158, 11, 1)");
    expect(tapeStyle.borderLeft).toBe("none");
    expect(tapeStyle.borderRight).toBe("none");
  });
});
