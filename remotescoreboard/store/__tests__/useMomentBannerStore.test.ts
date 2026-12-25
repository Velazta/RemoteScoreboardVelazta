import { beforeEach, describe, expect, test } from "bun:test";
import { useMomentBannerStore } from "../useMomentBannerStore";
import { DEFAULT_MOMENT_BANNER_CONFIG, normalizeMomentBannerConfig } from "@/lib/momentBannerHelpers";

describe("useMomentBannerStore", () => {
  beforeEach(() => {
    useMomentBannerStore.setState({
      config: normalizeMomentBannerConfig(DEFAULT_MOMENT_BANNER_CONFIG),
      activeTrigger: null,
      triggerQueue: [],
      lastEmittedTrigger: null,
      stopSignalNonce: 0,
      hasHydratedState: false,
    });
  });

  test("queues rapid triggers in FIFO order up to cap and deduplicates by triggerId", () => {
    const store = useMomentBannerStore.getState();
    const first = store.triggerMoment("killer-clutch-4k");
    const second = store.triggerMoment("dagger-pop");

    expect(useMomentBannerStore.getState().activeTrigger?.triggerId).toBe(first.triggerId);
    expect(useMomentBannerStore.getState().triggerQueue).toHaveLength(1);
    expect(useMomentBannerStore.getState().triggerQueue[0].triggerId).toBe(second.triggerId);

    // Duplicate received trigger should be ignored
    store.enqueueReceivedTrigger(second);
    expect(useMomentBannerStore.getState().triggerQueue).toHaveLength(1);

    // Completing first advances queue to second
    store.advanceTriggerQueue(first.triggerId);
    expect(useMomentBannerStore.getState().activeTrigger?.triggerId).toBe(second.triggerId);
    expect(useMomentBannerStore.getState().triggerQueue).toHaveLength(0);

    // Completing second returns to idle
    store.advanceTriggerQueue(second.triggerId);
    expect(useMomentBannerStore.getState().activeTrigger).toBeNull();
  });

  test("stopMoment and disableModule clear playback queue and unpin cleanly", () => {
    const store = useMomentBannerStore.getState();
    store.updateConfig({ enabled: true, pinnedSceneId: "scene-2" });
    store.triggerMoment("senter-saving");
    store.triggerMoment("saving-moment");

    store.stopMoment();
    expect(useMomentBannerStore.getState().activeTrigger).toBeNull();
    expect(useMomentBannerStore.getState().triggerQueue).toHaveLength(0);
    expect(useMomentBannerStore.getState().stopSignalNonce).toBe(1);

    store.disableModule();
    expect(useMomentBannerStore.getState().config.enabled).toBe(false);
    expect(useMomentBannerStore.getState().config.pinnedSceneId).toBeNull();
  });

  test("savedPlayers can be added, applied to active template, and removed", () => {
    const store = useMomentBannerStore.getState();
    store.setActiveTemplateId("katana-parry");
    store.addSavedPlayer({
      name: "VIBE_PRO",
      subLabel: "GRAND FINALS",
      avatarSrc: "https://example.com/vibe.png",
      avatarScale: 1.2,
      avatarOffsetX: 12,
      avatarOffsetY: -8,
      avatarRotation: 10,
    });
    const saved = useMomentBannerStore.getState().config.savedPlayers[0];
    expect(saved.name).toBe("VIBE_PRO");

    store.applySavedPlayer(saved.id);
    const tpl = useMomentBannerStore.getState().config.templates["katana-parry"];
    expect(tpl.playerName).toBe("VIBE_PRO");
    expect(tpl.playerAvatarSrc).toBe("https://example.com/vibe.png");
    expect(tpl.playerAvatarScale).toBe(1.2);
    expect(tpl.playerAvatarRotation).toBe(10);

    store.removeSavedPlayer(saved.id);
    expect(useMomentBannerStore.getState().config.savedPlayers).toHaveLength(0);
  });
});
