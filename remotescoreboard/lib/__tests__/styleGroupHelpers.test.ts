import { describe, expect, test } from "bun:test";
import {
  reconcileBoardRows,
  groupPanelIntoRow,
  reorderPanelToRow,
  ungroupPanel,
  renameGroupRow,
  type BoardRow,
} from "../panelBoard";
import {
  getSyncStylePatchFromLeader,
  getDefaultStyleGroupTitle,
  isStyleGroupableElement,
} from "../styleGroupHelpers";
import type { CustomElementState } from "@/store/useScoreboardStore";

const makeEl = (
  id: string,
  type: CustomElementState["type"],
  overrides: Partial<CustomElementState> = {}
): CustomElementState => ({
  id,
  type,
  content: type === "counter" ? "0" : "TEXT",
  fontFamily: "Bebas Neue",
  customFontUrl: "https://example.com/font.otf",
  fontSize: 80,
  color: "#ff00ff",
  x: 100,
  y: 200,
  width: 160,
  height: 60,
  align: "center",
  rotation: 12,
  isLocked: false,
  metadata: { label: "Setter", accentColor: "#06b6d4" },
  ...overrides,
});

describe("styleGroupHelpers", () => {
  test("isStyleGroupableElement accepts text, counter, extra_team_name, extra_team_score and excludes image", () => {
    expect(isStyleGroupableElement(makeEl("1", "counter"))).toBe(true);
    expect(isStyleGroupableElement(makeEl("2", "text"))).toBe(true);
    expect(isStyleGroupableElement(makeEl("3", "extra_team_name"))).toBe(true);
    expect(isStyleGroupableElement(makeEl("4", "extra_team_score"))).toBe(true);
    expect(isStyleGroupableElement(makeEl("5", "image"))).toBe(false);
  });

  test("getSyncStylePatchFromLeader copies visual style properties without overwriting position or content", () => {
    const leader = makeEl("leader", "counter", {
      fontFamily: "Delight Bold",
      customFontUrl: "https://cdn.test/delight.otf",
      fontSize: 96,
      color: '{"version":1,"type":"gradient"}',
      rotation: 5,
      x: 500,
      y: 600,
    });

    const patch = getSyncStylePatchFromLeader(leader);
    expect(patch).toEqual({
      fontFamily: "Delight Bold",
      customFontUrl: "https://cdn.test/delight.otf",
      fontSize: 96,
      color: '{"version":1,"type":"gradient"}',
      rotation: 5,
    });
    expect("x" in patch).toBe(false);
    expect("y" in patch).toBe(false);
    expect("content" in patch).toBe(false);
  });

  test("getDefaultStyleGroupTitle summarizes grouped elements cleanly", () => {
    const a = makeEl("a", "counter", { metadata: { label: "Setter 1" } });
    const b = makeEl("b", "counter", { metadata: { label: "Setter 2" } });
    expect(getDefaultStyleGroupTitle([a, b])).toBe("Setter 1 + Setter 2");
  });

  test("reconcile + group + ungroup works seamlessly for layout style group rows", () => {
    const rows: BoardRow[] = reconcileBoardRows([], ["a", "b", "c"]);
    const grouped = groupPanelIntoRow(rows, "b", rows[0].id);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].items).toEqual(["a", "b"]);

    const renamed = renameGroupRow(grouped, grouped[0].id, "Setter Style");
    expect(renamed[0].title).toBe("Setter Style");

    const extracted = reorderPanelToRow(renamed, "b", renamed[1].id, "after");
    expect(extracted.map((r) => r.items)).toEqual([["a"], ["c"], ["b"]]);

    const regrouped = groupPanelIntoRow(extracted, "c", extracted[0].id);
    const ungrouped = ungroupPanel(regrouped, "c");
    expect(ungrouped.map((r) => r.items)).toEqual([["a"], ["c"], ["b"]]);
  });
});
