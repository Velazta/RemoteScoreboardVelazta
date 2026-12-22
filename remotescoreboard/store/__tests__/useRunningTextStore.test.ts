import { beforeEach, describe, expect, test } from "bun:test";
import { useRunningTextStore } from "../useRunningTextStore";
import { DEFAULT_RUNNING_TEXT_CONFIG } from "@/lib/runningTextHelpers";

describe("useRunningTextStore", () => {
  beforeEach(() => {
    useRunningTextStore.setState({
      config: {
        ...DEFAULT_RUNNING_TEXT_CONFIG,
        messages: DEFAULT_RUNNING_TEXT_CONFIG.messages.map((m) => ({ ...m })),
      },
      flashMessage: null,
      hasHydratedState: false,
    });
  });

  test("triggerFlash sets temporary flash with durationMs without mutating persistent isVisible=false", () => {
    useRunningTextStore.getState().updateConfig({ isVisible: false });
    const payload = useRunningTextStore.getState().triggerFlash("MATCH POINT", 10000);

    const state = useRunningTextStore.getState();
    expect(state.config.isVisible).toBe(false);
    expect(state.flashMessage?.text).toBe("MATCH POINT");
    expect(state.flashMessage?.durationMs).toBe(10000);
    expect(state.flashMessage?.expiresAt).toBe(payload.expiresAt);
    expect(payload.expiresAt).toBeGreaterThan(Date.now());
  });

  test("hasHydratedState flips true on setConfig so /obs/ticker avoids default placeholder flash", () => {
    expect(useRunningTextStore.getState().hasHydratedState).toBe(false);
    useRunningTextStore.getState().setConfig({ ...DEFAULT_RUNNING_TEXT_CONFIG, pinnedSceneId: "scene-2" });
    expect(useRunningTextStore.getState().hasHydratedState).toBe(true);
  });

  test("disableModule hides ticker and unpins from any scene", () => {
    useRunningTextStore.getState().updateConfig({ enabled: true, isVisible: true, pinnedSceneId: "scene-2" });
    useRunningTextStore.getState().disableModule();
    const cfg = useRunningTextStore.getState().config;
    expect(cfg.enabled).toBe(false);
    expect(cfg.isVisible).toBe(false);
    expect(cfg.pinnedSceneId).toBeNull();
  });

  test("unpinDeletedScene clears pinnedSceneId only when matching deleted scene", () => {
    useRunningTextStore.getState().updateConfig({ pinnedSceneId: "scene-2" });
    useRunningTextStore.getState().unpinDeletedScene("scene-3");
    expect(useRunningTextStore.getState().config.pinnedSceneId).toBe("scene-2");

    useRunningTextStore.getState().unpinDeletedScene("scene-2");
    expect(useRunningTextStore.getState().config.pinnedSceneId).toBeNull();
  });

  test("addMessage, updateMessage, and removeMessage maintain at least one message row", () => {
    const store = useRunningTextStore.getState();
    const initialCount = store.config.messages.length;
    store.addMessage("SAWERIA SHOUTOUT");
    expect(useRunningTextStore.getState().config.messages).toHaveLength(initialCount + 1);

    const added = useRunningTextStore.getState().config.messages.at(-1)!;
    store.updateMessage(added.id, { enabled: false, text: "UPDATED" });
    expect(useRunningTextStore.getState().config.messages.at(-1)?.text).toBe("UPDATED");
    expect(useRunningTextStore.getState().config.messages.at(-1)?.enabled).toBe(false);

    store.removeMessage(added.id);
    expect(useRunningTextStore.getState().config.messages).toHaveLength(initialCount);
  });
});
