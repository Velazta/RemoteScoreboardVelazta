import { describe, expect, it } from "bun:test";
import {
  MAX_PREVIEW_SCENES,
  DEFAULT_MAIN_SCENE,
  createNextPreviewScene,
  normalizePreviewScenes,
  getElementSceneId,
  getObsSceneUrl,
} from "@/lib/sceneHelpers";

describe("sceneHelpers", () => {
  it("creates scene-2 then scene-3 and returns null once 3 scenes exist", () => {
    const s1 = [DEFAULT_MAIN_SCENE];
    const s2 = createNextPreviewScene(s1);
    expect(s2?.id).toBe("scene-2");
    expect(s2?.slotIndex).toBe(2);
    expect(s2?.isLockedMain).toBe(false);

    const s3 = createNextPreviewScene([...s1, s2!]);
    expect(s3?.id).toBe("scene-3");
    expect(s3?.slotIndex).toBe(3);

    const s4 = createNextPreviewScene([...s1, s2!, s3!]);
    expect(s4).toBeNull();
    expect(MAX_PREVIEW_SCENES).toBe(3);
  });

  it("reuses lowest unused slot when scene-2 is deleted while scene-3 exists", () => {
    const scenes = [
      DEFAULT_MAIN_SCENE,
      {
        ...DEFAULT_MAIN_SCENE,
        id: "scene-3" as const,
        slotIndex: 3 as const,
        name: "Scene 3",
        accentColor: "#F59E0B",
        isLockedMain: false,
      },
    ];
    const next = createNextPreviewScene(scenes);
    expect(next?.id).toBe("scene-2");
    expect(next?.slotIndex).toBe(2);
  });

  it("normalizePreviewScenes guarantees locked S1 main and caps at 3 unique valid scenes", () => {
    const normalized = normalizePreviewScenes([
      { id: "scene-2", name: "Player Overlay", isVisible: false },
      { id: "invalid", name: "Bogus" },
      { id: "scene-3", name: "Sponsor", isVisible: true },
    ]);
    expect(normalized[0].id).toBe("main");
    expect(normalized[0].isLockedMain).toBe(true);
    expect(normalized.map((s) => s.id)).toEqual(["main", "scene-2", "scene-3"]);
    expect(normalized[1].isVisible).toBe(false);
  });

  it("defaults missing/invalid metadata.sceneId to main and formats OBS URLs cleanly", () => {
    expect(getElementSceneId(undefined)).toBe("main");
    expect(getElementSceneId({ sceneId: "scene-2" })).toBe("scene-2");
    expect(getObsSceneUrl("https://velazta.live", "match-abc", "main")).toBe(
      "https://velazta.live/obs/match-abc"
    );
    expect(getObsSceneUrl("https://velazta.live", "match-abc", "scene-2")).toBe(
      "https://velazta.live/obs/match-abc?scene=scene-2"
    );
  });
});
