import { describe, expect, test } from "bun:test";
import {
  reconcileBoardRows,
  reorderPanelToRow,
  groupPanelIntoRow,
  ungroupPanel,
  moveRowByDelta,
  renameGroupRow,
  mergeFilteredBoardRows,
  type BoardRow,
} from "../panelBoard";

describe("panelBoard engine", () => {
  test("reconcileBoardRows builds default single-item rows when empty and preserves order", () => {
    const rows = reconcileBoardRows([], ["team1", "team2", "el:gen1"]);
    expect(rows.map((r) => r.items)).toEqual([["team1"], ["team2"], ["el:gen1"]]);
  });

  test("reconcileBoardRows appends new panels and prunes deleted panels cleanly", () => {
    const existing: BoardRow[] = [
      { id: "r1", title: "Side A", items: ["team1", "el:deleted"] },
      { id: "r2", items: ["team2"] },
    ];
    const next = reconcileBoardRows(existing, ["team1", "team2", "el:new"]);
    expect(next).toHaveLength(3);
    expect(next[0].items).toEqual(["team1"]);
    // Group title clears when only 1 item remains
    expect(next[0].title).toBeUndefined();
    expect(next[1].items).toEqual(["team2"]);
    expect(next[2].items).toEqual(["el:new"]);
  });

  test("groupPanelIntoRow merges a counter or text panel into Team 1 as a grouped table row", () => {
    const rows: BoardRow[] = [
      { id: "r1", items: ["team1"] },
      { id: "r2", items: ["team2"] },
      { id: "r3", items: ["el:gen1"] },
    ];

    const grouped = groupPanelIntoRow(rows, "el:gen1", "r1");
    expect(grouped).toHaveLength(2);
    expect(grouped[0].items).toEqual(["team1", "el:gen1"]);
    expect(grouped[1].items).toEqual(["team2"]);
  });

  test("groupPanelIntoRow ignores dropping a panel onto its own current row", () => {
    const rows: BoardRow[] = [
      { id: "r1", items: ["team1", "el:gen1"] },
      { id: "r2", items: ["team2"] },
    ];
    const unchanged = groupPanelIntoRow(rows, "el:gen1", "r1");
    expect(unchanged).toEqual(rows);
  });

  test("reorderPanelToRow moves a panel to its own row before or after target row (also ungrouping if needed)", () => {
    const rows: BoardRow[] = [
      { id: "r1", title: "Team 1 Group", items: ["team1", "el:gen1"] },
      { id: "r2", items: ["team2"] },
    ];

    const afterTeam2 = reorderPanelToRow(rows, "el:gen1", "r2", "after");
    expect(afterTeam2.map((r) => r.items)).toEqual([["team1"], ["team2"], ["el:gen1"]]);
    expect(afterTeam2[0].title).toBeUndefined();

    const beforeTeam1 = reorderPanelToRow(afterTeam2, "team2", "r1", "before");
    expect(beforeTeam1.map((r) => r.items)).toEqual([["team2"], ["team1"], ["el:gen1"]]);
  });

  test("ungroupPanel extracts panel from group into a new standalone row below it", () => {
    const rows: BoardRow[] = [
      { id: "r1", title: "Side A", items: ["team1", "el:gen1", "el:txt1"] },
      { id: "r2", items: ["team2"] },
    ];

    const ungrouped = ungroupPanel(rows, "el:gen1");
    expect(ungrouped.map((r) => r.items)).toEqual([
      ["team1", "el:txt1"],
      ["el:gen1"],
      ["team2"],
    ]);
    expect(ungrouped[0].title).toBe("Side A");
  });

  test("moveRowByDelta and renameGroupRow support keyboard reorder and custom group titles", () => {
    const rows: BoardRow[] = [
      { id: "r1", items: ["team1", "team2"] },
      { id: "r2", items: ["el:gen1"] },
    ];

    const renamed = renameGroupRow(rows, "r1", "Main Match");
    expect(renamed[0].title).toBe("Main Match");

    const moved = moveRowByDelta(renamed, "r2", -1);
    expect(moved.map((r) => r.id)).toEqual(["r2", "r1"]);
  });

  test("mergeFilteredBoardRows preserves unshown scene rows when mutating inside a filtered scene", () => {
    const fullRows: BoardRow[] = [
      { id: "r1", title: "Teams", items: ["team1", "team2"] },
      { id: "r2", items: ["el:s2a"] },
      { id: "r3", items: ["el:s2b"] },
    ];
    const filteredNext: BoardRow[] = [
      { id: "r2", title: "Hooks", items: ["el:s2a", "el:s2b"] },
    ];
    const merged = mergeFilteredBoardRows(fullRows, filteredNext, ["el:s2a", "el:s2b"]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ id: "r1", title: "Teams", items: ["team1", "team2"] });
    expect(merged[1]).toEqual({ id: "r2", title: "Hooks", items: ["el:s2a", "el:s2b"] });
  });
});
