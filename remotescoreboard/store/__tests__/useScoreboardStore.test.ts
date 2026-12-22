import { beforeEach, describe, expect, test } from "bun:test";
import { useScoreboardStore } from "../useScoreboardStore";

describe("useScoreboardStore dynamic scoring actions", () => {
  beforeEach(() => {
    useScoreboardStore.setState({
      matchId: null,
      team1: { name: "TEAM 1", score: 3, nameColor: "#ffffff", scoreColor: "#ffffff" },
      team2: { name: "TEAM 2", score: 4, nameColor: "#ffffff", scoreColor: "#ffffff" },
      customElements: [],
    });
  });

  test("addCounterElement creates counter with defaults and custom bounds", () => {
    const id = useScoreboardStore
      .getState()
      .addCounterElement({ label: "Generator", min: 0, max: 5 });

    const el = useScoreboardStore.getState().customElements.find((e) => e.id === id);
    expect(el).toBeDefined();
    expect(el?.type).toBe("counter");
    expect(el?.content).toBe("0");
    expect(el?.metadata?.label).toBe("Generator");
    expect(el?.metadata?.min).toBe(0);
    expect(el?.metadata?.max).toBe(5);
  });

  test("stepCounterElement and setCounterElementValue clamp within [min, max]", () => {
    const store = useScoreboardStore.getState();
    const id = store.addCounterElement({ label: "Generator", min: 0, max: 5 });

    store.stepCounterElement(id, 1);
    expect(useScoreboardStore.getState().customElements[0].content).toBe("1");

    store.stepCounterElement(id, 10);
    expect(useScoreboardStore.getState().customElements[0].content).toBe("5");

    store.stepCounterElement(id, -10);
    expect(useScoreboardStore.getState().customElements[0].content).toBe("0");

    store.setCounterElementValue(id, 3);
    expect(useScoreboardStore.getState().customElements[0].content).toBe("3");
  });

  test("addExtraTeam creates paired extra_team_name and extra_team_score sharing groupId", () => {
    const groupId = useScoreboardStore.getState().addExtraTeam({ name: "TEAM 3" });
    const els = useScoreboardStore.getState().customElements;

    expect(els).toHaveLength(2);
    const nameEl = els.find((e) => e.type === "extra_team_name");
    const scoreEl = els.find((e) => e.type === "extra_team_score");
    expect(nameEl?.content).toBe("TEAM 3");
    expect(scoreEl?.content).toBe("0");
    expect(nameEl?.metadata?.groupId).toBe(groupId);
    expect(scoreEl?.metadata?.groupId).toBe(groupId);
  });

  test("deleteExtraTeam removes both name and score elements for that groupId only", () => {
    const store = useScoreboardStore.getState();
    const g1 = store.addExtraTeam({ name: "TEAM 3" });
    store.addCounterElement({ label: "Generator" });

    store.deleteExtraTeam(g1);
    const remaining = useScoreboardStore.getState().customElements;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].type).toBe("counter");
  });

  test("resetScores resets default teams, extra_team_score to 0, counters to min, and keeps text intact", () => {
    const store = useScoreboardStore.getState();
    const counterId = store.addCounterElement({ label: "Round", min: 1, max: 7 });
    store.setCounterElementValue(counterId, 4);

    store.addExtraTeam({ name: "TEAM 3" });
    const extraScore = useScoreboardStore
      .getState()
      .customElements.find((e) => e.type === "extra_team_score")!;
    store.setCounterElementValue(extraScore.id, 6);

    store.addCustomElement("text");
    const textEl = useScoreboardStore
      .getState()
      .customElements.find((e) => e.type === "text")!;
    store.updateCustomElement(textEl.id, { content: "GRANDFINAL" });

    store.resetScores();
    const state = useScoreboardStore.getState();
    expect(state.team1.score).toBe(0);
    expect(state.team2.score).toBe(0);
    expect(state.customElements.find((e) => e.id === counterId)?.content).toBe("1");
    expect(state.customElements.find((e) => e.id === extraScore.id)?.content).toBe("0");
    expect(state.customElements.find((e) => e.id === textEl.id)?.content).toBe("GRANDFINAL");
  });

  test("batchUpdateCustomElements updates shared style across multiple elements atomically", () => {
    const store = useScoreboardStore.getState();
    const id1 = store.addCounterElement({ label: "Setter 1" });
    const id2 = store.addCounterElement({ label: "Setter 2" });
    const id3 = store.addCustomElement("text", { label: "Keep Unchanged" });

    store.batchUpdateCustomElements([id1, id2], {
      fontFamily: "Impact",
      fontSize: 88,
      color: "#00ffff",
    });

    const els = useScoreboardStore.getState().customElements;
    const el1 = els.find((e) => e.id === id1)!;
    const el2 = els.find((e) => e.id === id2)!;
    const el3 = els.find((e) => e.id === id3)!;

    expect(el1.fontFamily).toBe("Impact");
    expect(el1.fontSize).toBe(88);
    expect(el1.color).toBe("#00ffff");
    expect(el2.fontFamily).toBe("Impact");
    expect(el2.fontSize).toBe(88);
    expect(el2.color).toBe("#00ffff");
    expect(el3.fontFamily).toBe("Montserrat");
    expect(el3.fontSize).toBe(40);
  });
});

describe("useScoreboardStore multi-scene actions", () => {
  beforeEach(() => {
    useScoreboardStore.setState({
      matchId: null,
      activeSceneId: "main",
      scenes: [
        {
          id: "main",
          slotIndex: 1,
          name: "Main Scoreboard",
          accentColor: "#a855f7",
          backgroundImageUrl: null,
          isVisible: true,
          isLockedMain: true,
        },
      ],
      isElementsVisible: true,
      customElements: [],
    });
  });

  test("addPreviewScene caps at 3 total scenes and switches activeSceneId", () => {
    const s2 = useScoreboardStore.getState().addPreviewScene();
    expect(s2?.id).toBe("scene-2");
    expect(useScoreboardStore.getState().activeSceneId).toBe("scene-2");

    const s3 = useScoreboardStore.getState().addPreviewScene();
    expect(s3?.id).toBe("scene-3");
    expect(useScoreboardStore.getState().scenes).toHaveLength(3);

    const s4 = useScoreboardStore.getState().addPreviewScene();
    expect(s4).toBeNull();
    expect(useScoreboardStore.getState().scenes).toHaveLength(3);
  });

  test("toggleSceneVisibility toggles ONLY the targeted scene independently", () => {
    const store = useScoreboardStore.getState();
    store.addPreviewScene();
    store.addPreviewScene();

    store.toggleSceneVisibility("scene-2");
    const scenes = useScoreboardStore.getState().scenes;
    expect(scenes.find((s) => s.id === "main")?.isVisible).toBe(true);
    expect(scenes.find((s) => s.id === "scene-2")?.isVisible).toBe(false);
    expect(scenes.find((s) => s.id === "scene-3")?.isVisible).toBe(true);
    expect(useScoreboardStore.getState().isElementsVisible).toBe(true);

    store.toggleSceneVisibility("main");
    expect(useScoreboardStore.getState().isElementsVisible).toBe(false);
    expect(
      useScoreboardStore.getState().scenes.find((s) => s.id === "scene-3")?.isVisible
    ).toBe(true);
  });

  test("setElementSceneId moves Extra Team name + score pair atomically", () => {
    const store = useScoreboardStore.getState();
    store.addPreviewScene();
    store.setActiveSceneId("main");
    const groupId = store.addExtraTeam({ name: "TEAM 3" });
    const nameEl = useScoreboardStore
      .getState()
      .customElements.find((e) => e.type === "extra_team_name")!;

    useScoreboardStore.getState().setElementSceneId(nameEl.id, "scene-2");

    const pair = useScoreboardStore
      .getState()
      .customElements.filter((e) => e.metadata?.groupId === groupId);
    expect(pair).toHaveLength(2);
    expect(pair.every((e) => e.metadata?.sceneId === "scene-2")).toBe(true);
  });

  test("deletePreviewScene supports move-to-main and delete-elements while protecting main", () => {
    const store = useScoreboardStore.getState();
    store.addPreviewScene();
    const idOnS2 = store.addCounterElement({ label: "Hook Count" });
    expect(
      useScoreboardStore.getState().customElements.find((e) => e.id === idOnS2)?.metadata?.sceneId
    ).toBe("scene-2");

    useScoreboardStore.getState().deletePreviewScene("main", "delete-elements");
    expect(useScoreboardStore.getState().scenes.some((s) => s.id === "main")).toBe(true);

    useScoreboardStore.getState().deletePreviewScene("scene-2", "move-to-main");
    expect(useScoreboardStore.getState().activeSceneId).toBe("main");
    expect(useScoreboardStore.getState().scenes).toHaveLength(1);
    expect(
      useScoreboardStore.getState().customElements.find((e) => e.id === idOnS2)?.metadata?.sceneId
    ).toBe("main");

    useScoreboardStore.getState().addPreviewScene();
    const idToWipe = useScoreboardStore.getState().addCounterElement({ label: "Temp" });
    useScoreboardStore.getState().deletePreviewScene("scene-2", "delete-elements");
    expect(useScoreboardStore.getState().customElements.some((e) => e.id === idToWipe)).toBe(false);
  });
});
