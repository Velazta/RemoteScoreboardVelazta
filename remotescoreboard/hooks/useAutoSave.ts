"use client";

import { useEffect, useRef } from "react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { updateTeam, updateLayout, updateElement } from "@/lib/supabase/dbUpdates";
import { acquireObsChannel, type SharedObsChannelHandle } from "@/lib/supabase/realtimeHub";
import { computeDirtyElements } from "@/lib/supabase/upsertHelpers";
import { generateUUID, UUID_V4_REGEX } from "@/lib/scoreboardHelpers";
import { loadAnimationConfig, saveAnimationConfig } from "@/lib/animationHelpers";
import { loadPreviewScenes, savePreviewScenes } from "@/lib/sceneHelpers";
import type { ElementKey } from "@/types/database";

export function useAutoSave() {
  const team1 = useScoreboardStore((s) => s.team1);
  const team2 = useScoreboardStore((s) => s.team2);
  const layout = useScoreboardStore((s) => s.layout);
  const elements = useScoreboardStore((s) => s.elements);
  const customElements = useScoreboardStore((s) => s.customElements);
  const animationConfig = useScoreboardStore((s) => s.animationConfig);
  const setAnimationConfig = useScoreboardStore((s) => s.setAnimationConfig);
  const scenes = useScoreboardStore((s) => s.scenes);
  const setScenes = useScoreboardStore((s) => s.setScenes);
  const setSavingStatus = useScoreboardStore((s) => s.setSavingStatus);
  const setCustomElements = useScoreboardStore((s) => s.setCustomElements);
  const matchId = useScoreboardStore((s) => s.matchId);
  const obsToken = useScoreboardStore((s) => s.obsToken);

  const channelRef = useRef<SharedObsChannelHandle | null>(null);
  const prevCustomSnapshotsRef = useRef<Map<string, string>>(new Map());
  const hydratedMatchIdRef = useRef<string | null>(null);
  const hydratedAnimMatchRef = useRef<string | null>(null);
  const lastAnimJsonRef = useRef<string | null>(null);
  const hydratedScenesMatchRef = useRef<string | null>(null);
  const lastScenesJsonRef = useRef<string | null>(null);

  // Shared broadcast channel for instant zero-latency sync with OBS
  useEffect(() => {
    if (!obsToken) return;

    const handle = acquireObsChannel(obsToken);
    channelRef.current = handle;

    handle.on("request-custom-elements", () => {
      handle.send("custom-elements", useScoreboardStore.getState().customElements);
    });

    handle.on("request-team-state", () => {
      const state = useScoreboardStore.getState();
      handle.send("team-state", { team1: state.team1, team2: state.team2 });
    });

    handle.on("request-animation-config", () => {
      handle.send("animation-config", useScoreboardStore.getState().animationConfig);
    });

    handle.on("request-scene-state", () => {
      handle.send("scene-state", useScoreboardStore.getState().scenes);
    });

    handle.onReady(() => {
      const state = useScoreboardStore.getState();
      handle.send("scene-state", state.scenes);
      handle.send("animation-config", state.animationConfig);
    });

    return () => {
      channelRef.current = null;
      handle.release();
    };
  }, [obsToken]);

  // Hydrate multi-preview scenes from localStorage once matchId is ready
  useEffect(() => {
    if (!matchId || hydratedScenesMatchRef.current === matchId) return;
    hydratedScenesMatchRef.current = matchId;
    const saved = loadPreviewScenes(matchId);
    const currentLayoutBg = useScoreboardStore.getState().layout.backgroundImageUrl;
    const merged = saved.map((s) =>
      s.id === "main" ? { ...s, backgroundImageUrl: currentLayoutBg ?? s.backgroundImageUrl } : s
    );
    const mergedJson = JSON.stringify(merged);
    lastScenesJsonRef.current = mergedJson;
    const currentJson = JSON.stringify(useScoreboardStore.getState().scenes);
    if (mergedJson !== currentJson) {
      setScenes(merged);
    }
    channelRef.current?.send("scene-state", merged);
  }, [matchId, setScenes]);

  // Persist & broadcast scene state on change (deadlock-free)
  useEffect(() => {
    if (!matchId || hydratedScenesMatchRef.current !== matchId) return;
    const currentJson = JSON.stringify(scenes);
    if (currentJson === lastScenesJsonRef.current) return;
    lastScenesJsonRef.current = currentJson;
    savePreviewScenes(matchId, scenes);
    channelRef.current?.send("scene-state", scenes);
  }, [scenes, matchId]);

  // Hydrate animation presets from localStorage once matchId is ready
  useEffect(() => {
    if (!matchId || hydratedAnimMatchRef.current === matchId) return;
    hydratedAnimMatchRef.current = matchId;
    const saved = loadAnimationConfig(matchId);
    const savedJson = JSON.stringify(saved);
    lastAnimJsonRef.current = savedJson;
    const currentJson = JSON.stringify(useScoreboardStore.getState().animationConfig);
    if (savedJson !== currentJson) {
      setAnimationConfig(saved);
    }
    channelRef.current?.send("animation-config", saved);
  }, [matchId, setAnimationConfig]);

  // Persist & broadcast animation config immediately on user change (deadlock-free)
  useEffect(() => {
    if (!matchId || hydratedAnimMatchRef.current !== matchId) return;
    const currentJson = JSON.stringify(animationConfig);
    if (currentJson === lastAnimJsonRef.current) return;
    lastAnimJsonRef.current = currentJson;
    saveAnimationConfig(matchId, animationConfig);
    channelRef.current?.send("animation-config", animationConfig);
  }, [animationConfig, matchId]);

  // ─── 1. Team 1 ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!team1.id || !matchId) return;

    channelRef.current?.send("team-state", {
      team1,
      team2: useScoreboardStore.getState().team2,
    });

    const timer = setTimeout(async () => {
      setSavingStatus(true);
      await updateTeam(team1.id as string, {
        name: team1.name,
        score: team1.score,
        name_color: team1.nameColor,
        score_color: team1.scoreColor,
      });
      setSavingStatus(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [team1, matchId, setSavingStatus]);

  // ─── 2. Team 2 ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!team2.id || !matchId) return;

    channelRef.current?.send("team-state", {
      team1: useScoreboardStore.getState().team1,
      team2,
    });

    const timer = setTimeout(async () => {
      setSavingStatus(true);
      await updateTeam(team2.id as string, {
        name: team2.name,
        score: team2.score,
        name_color: team2.nameColor,
        score_color: team2.scoreColor,
      });
      setSavingStatus(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [team2, matchId, setSavingStatus]);

  // ─── 3. Layout settings ───────────────────────────────────────────────────
  useEffect(() => {
    if (!layout.id || !matchId) return;

    const timer = setTimeout(async () => {
      setSavingStatus(true);
      await updateLayout(layout.id as string, {
        name_font_size: layout.teamNameSize,
        score_font_size: layout.scoreSize,
        background_image_url: layout.backgroundImageUrl,
        name_font_family: layout.nameFontFamily,
        name_custom_font_url: layout.nameCustomFontUrl,
        score_font_family: layout.scoreFontFamily,
        score_custom_font_url: layout.scoreCustomFontUrl,
      });
      setSavingStatus(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [layout, matchId, setSavingStatus]);

  // ─── 4. Element positions ─────────────────────────────────────────────────
  useEffect(() => {
    if (!layout.id || !matchId) return;

    const timer = setTimeout(async () => {
      setSavingStatus(true);
      const keys: ElementKey[] = ["team1_name", "team1_score", "team2_name", "team2_score"];

      const promises = keys.map((key) => {
        const el = elements[key];
        if (!el.id) return Promise.resolve();
        return updateElement(el.id, {
          pos_x: el.x,
          pos_y: el.y,
          width: el.width,
          height: el.height,
          align: el.align,
        });
      });

      await Promise.all(promises);
      setSavingStatus(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [elements, layout.id, matchId, setSavingStatus]);

  // ─── 5. Custom Elements (with dirty-element diffing) ──────────────────────
  useEffect(() => {
    if (!matchId) return;

    // Seed snapshots on initial hydration of a match so we don't needlessly upsert untouched rows
    if (hydratedMatchIdRef.current !== matchId) {
      hydratedMatchIdRef.current = matchId;
      prevCustomSnapshotsRef.current = new Map(
        customElements.map((el) => [el.id, JSON.stringify(el)])
      );
      return;
    }

    // Immediately broadcast to OBS overlay for zero-latency real-time sync
    channelRef.current?.send("custom-elements", customElements);

    // Sanitize any non-UUID IDs (e.g. legacy 'custom_...' IDs)
    const hasInvalidId = customElements.some((el) => !UUID_V4_REGEX.test(el.id));
    if (hasInvalidId) {
      setCustomElements(
        customElements.map((el) =>
          UUID_V4_REGEX.test(el.id) ? el : { ...el, id: generateUUID() }
        )
      );
      return;
    }

    const dirtyElements = computeDirtyElements(prevCustomSnapshotsRef.current, customElements);

    // Always prune deleted IDs from snapshot cache
    const currentIds = new Set(customElements.map((el) => el.id));
    for (const cachedId of prevCustomSnapshotsRef.current.keys()) {
      if (!currentIds.has(cachedId)) {
        prevCustomSnapshotsRef.current.delete(cachedId);
      }
    }

    if (dirtyElements.length === 0) return;

    const timerId = setTimeout(async () => {
      setSavingStatus(true);
      const { upsertCustomElement } = await import("@/lib/supabase/dbUpdates");
      await Promise.all(
        dirtyElements.map((el) =>
          upsertCustomElement({
            id: el.id,
            match_id: matchId,
            type: el.type,
            content: el.content,
            font_family: el.fontFamily,
            custom_font_url: el.customFontUrl,
            font_size: el.fontSize,
            color: el.color,
            pos_x: el.x,
            pos_y: el.y,
            width: el.width,
            height: el.height,
            align: el.align,
            rotation: el.rotation,
            is_locked: el.isLocked,
            metadata: el.metadata ?? {},
          })
        )
      );
      for (const el of dirtyElements) {
        prevCustomSnapshotsRef.current.set(el.id, JSON.stringify(el));
      }
      setSavingStatus(false);
    }, 500);

    return () => clearTimeout(timerId);
  }, [customElements, matchId, setSavingStatus, setCustomElements]);
}
