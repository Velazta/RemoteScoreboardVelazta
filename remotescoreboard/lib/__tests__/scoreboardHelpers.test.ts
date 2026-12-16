import { describe, expect, test } from "bun:test";
import {
  generateUUID,
  formatTime,
  clampCounterValue,
  parseCounterValue,
  groupExtraTeams,
} from "../scoreboardHelpers";

describe("scoreboardHelpers", () => {
  test("generateUUID returns valid RFC4122 v4 UUID", () => {
    const id = generateUUID();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  test("formatTime formats seconds as MM:SS and clamps negative to 00:00", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(65)).toBe("01:05");
    expect(formatTime(-10)).toBe("00:00");
  });

  test("clampCounterValue enforces min, max, and NaN fallback", () => {
    expect(clampCounterValue(-3, 0, 5)).toBe(0);
    expect(clampCounterValue(9, 0, 5)).toBe(5);
    expect(clampCounterValue("abc", 1, 5)).toBe(1);
    expect(clampCounterValue(12, 0, null)).toBe(12);
    expect(clampCounterValue("3.7", 0, 5)).toBe(3);
  });

  test("parseCounterValue parses numeric strings safely", () => {
    expect(parseCounterValue("4", 0, 5)).toBe(4);
    expect(parseCounterValue("", 0, 5)).toBe(0);
  });

  test("groupExtraTeams pairs extra_team_name and extra_team_score by groupId", () => {
    const grouped = groupExtraTeams([
      {
        id: "1",
        type: "extra_team_name",
        content: "TEAM 3",
        x: 0,
        y: 0,
        width: 200,
        height: 60,
        align: "center",
        metadata: { groupId: "g1", label: "Team 3", accentColor: "#10b981" },
      },
      {
        id: "2",
        type: "extra_team_score",
        content: "2",
        x: 220,
        y: 0,
        width: 100,
        height: 60,
        align: "center",
        metadata: { groupId: "g1", label: "Team 3", accentColor: "#10b981" },
      },
      {
        id: "3",
        type: "counter",
        content: "5",
        x: 0,
        y: 100,
        width: 120,
        height: 60,
        align: "center",
        metadata: { label: "Generator" },
      },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].groupId).toBe("g1");
    expect(grouped[0].nameEl.id).toBe("1");
    expect(grouped[0].scoreEl.id).toBe("2");
  });
});
