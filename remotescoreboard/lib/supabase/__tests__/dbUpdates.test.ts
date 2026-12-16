import { describe, expect, test } from "bun:test";
import {
  computeDirtyElements,
  extractFallbackColorHex,
  stripUnsupportedColumns,
} from "../upsertHelpers";
import type { CustomElementState } from "@/store/useScoreboardStore";

const makeCounter = (id: string, content: string): CustomElementState => ({
  id,
  type: "counter",
  content,
  fontFamily: "Bebas Neue",
  fontSize: 70,
  color: "#ffffff",
  x: 900,
  y: 260,
  width: 160,
  height: 70,
  align: "center",
  rotation: 0,
  isLocked: false,
  metadata: { label: "Generator", min: 0, max: 5 },
});

describe("upsertHelpers", () => {
  test("computeDirtyElements returns only newly added or changed elements", () => {
    const a = makeCounter("id-a", "0");
    const b = makeCounter("id-b", "2");
    const prevMap = new Map<string, string>([
      ["id-a", JSON.stringify(a)],
      ["id-b", JSON.stringify(b)],
    ]);

    expect(computeDirtyElements(prevMap, [a, b])).toHaveLength(0);

    const aUpdated = { ...a, content: "1" };
    const dirty = computeDirtyElements(prevMap, [aUpdated, b]);
    expect(dirty).toHaveLength(1);
    expect(dirty[0].id).toBe("id-a");
    expect(dirty[0].content).toBe("1");
  });

  test("extractFallbackColorHex returns gradient stop hex or solidColor hex", () => {
    const gradientJson = JSON.stringify({
      version: 1,
      type: "gradient",
      solidColor: "#ffffff",
      gradient: { angle: 90, stops: [{ id: "1", offset: 0, color: "#ff00e5", opacity: 100 }] },
      shadows: [],
    });
    expect(extractFallbackColorHex(gradientJson)).toBe("#ff00e5");
    expect(extractFallbackColorHex("#06b6d4")).toBe("#06b6d4");
    expect(extractFallbackColorHex(undefined)).toBe("#ffffff");
  });

  test("stripUnsupportedColumns removes optional migration columns cleanly", () => {
    const payload = {
      id: "1",
      match_id: "m1",
      type: "counter",
      content: "0",
      pos_x: 0,
      pos_y: 0,
      width: 100,
      height: 50,
      align: "center",
      custom_font_url: "https://example.com/font.ttf",
      rotation: 15,
      metadata: { label: "Generator" },
    };

    const withoutMetadata = stripUnsupportedColumns(payload, "metadata");
    expect("metadata" in withoutMetadata).toBe(false);
    expect("rotation" in withoutMetadata).toBe(true);

    const withoutLegacy = stripUnsupportedColumns(payload, "all_optional");
    expect("metadata" in withoutLegacy).toBe(false);
    expect("rotation" in withoutLegacy).toBe(false);
    expect("custom_font_url" in withoutLegacy).toBe(false);
  });
});
