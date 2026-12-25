"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { getMatchByObsToken } from "@/lib/supabase/scoreboardService";
import { useScoreboardStore, type CustomElementState, type TeamState } from "@/store/useScoreboardStore";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { injectFontFace } from "@/lib/supabase/storage";
import { ensureGoogleFontLink } from "@/lib/fonts";
import { isValidPreviewSceneId } from "@/lib/sceneHelpers";
import { resolveReceivedFlash } from "@/lib/runningTextHelpers";
import { resolveReceivedMomentTrigger } from "@/lib/momentBannerHelpers";
import type { PreviewScene } from "@/types/scene";
import type { RunningTextConfig } from "@/types/runningText";
import type { MomentBannerConfig } from "@/types/momentBanner";

export function useScoreboardRealtime(obsToken: string) {
  const hydrateFromDatabase = useScoreboardStore((state) => state.hydrateFromDatabase);
  const nameFontFamily = useScoreboardStore((s) => s.layout.nameFontFamily);
  const nameCustomFontUrl = useScoreboardStore((s) => s.layout.nameCustomFontUrl);
  const scoreFontFamily = useScoreboardStore((s) => s.layout.scoreFontFamily);
  const scoreCustomFontUrl = useScoreboardStore((s) => s.layout.scoreCustomFontUrl);
  const setIsElementsVisible = useScoreboardStore((s) => s.setIsElementsVisible);
  const customElements = useScoreboardStore((s) => s.customElements);
  const tickerFontFamily = useRunningTextStore((s) => s.config.fontFamily);
  const tickerCustomFontUrl = useRunningTextStore((s) => s.config.customFontUrl);
  const flashMessage = useRunningTextStore((s) => s.flashMessage);
  const matchId = useScoreboardStore((s) => s.matchId);
  const layoutId = useScoreboardStore((s) => s.layout.id);
  const isMountedRef = useRef(true);
  const hasBroadcastCustomRef = useRef(false);
  const lastBroadcastCustomAtRef = useRef(0);
  const hasReceivedSceneStateRef = useRef(false);

  // Auto-clear expired running text flash message
  useEffect(() => {
    if (!flashMessage) return;
    const remaining = flashMessage.expiresAt - Date.now();
    if (remaining <= 0) {
      useRunningTextStore.getState().clearFlash();
      return;
    }
    const timer = setTimeout(() => {
      useRunningTextStore.getState().clearFlash();
    }, remaining);
    return () => clearTimeout(timer);
  }, [flashMessage]);

  // Inject custom or Google fonts whenever font config changes
  useEffect(() => {
    if (nameCustomFontUrl && nameFontFamily) {
      injectFontFace(nameFontFamily, nameCustomFontUrl);
    }
    if (scoreCustomFontUrl && scoreFontFamily) {
      injectFontFace(scoreFontFamily, scoreCustomFontUrl);
    }
    if (tickerCustomFontUrl && tickerFontFamily) {
      injectFontFace(tickerFontFamily, tickerCustomFontUrl);
    } else if (tickerFontFamily) {
      ensureGoogleFontLink(tickerFontFamily);
    }
    customElements.forEach((el) => {
      if (el.customFontUrl && el.fontFamily) {
        injectFontFace(el.fontFamily, el.customFontUrl);
      }
    });
  }, [
    nameCustomFontUrl,
    nameFontFamily,
    scoreCustomFontUrl,
    scoreFontFamily,
    tickerCustomFontUrl,
    tickerFontFamily,
    customElements,
  ]);

  // ─── CHANNEL 1: Dedicated Pure-Broadcast Channel (depends ONLY on obsToken) ───
  // Kept strictly separate from postgres_changes so matchId/layoutId hydration
  // NEVER tears down/recreates obs-${obsToken} and DB errors NEVER break live broadcasts.
  useEffect(() => {
    if (!obsToken) return;
    isMountedRef.current = true;
    hasReceivedSceneStateRef.current = false;
    const supabase = createClient();
    let retryInterval: ReturnType<typeof setInterval> | null = null;

    const requestAllLiveState = () => {
      broadcastChannel.send({ type: "broadcast", event: "request-visibility", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-custom-elements", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-team-state", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-animation-config", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-scene-state", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-ticker-state", payload: {} });
      broadcastChannel.send({ type: "broadcast", event: "request-moment-state", payload: {} });
    };

    const broadcastChannel = supabase
      .channel(`obs-${obsToken}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "visibility" }, ({ payload }) => {
        if (payload && typeof payload.isVisible === "boolean") {
          setIsElementsVisible(payload.isVisible);
        }
      })
      .on("broadcast", { event: "scene-visibility" }, ({ payload }) => {
        const next = payload as { sceneId?: unknown; isVisible?: unknown } | null;
        if (next && isValidPreviewSceneId(next.sceneId) && typeof next.isVisible === "boolean") {
          useScoreboardStore.getState().setSceneVisibility(next.sceneId, next.isVisible);
        }
      })
      .on("broadcast", { event: "scene-state" }, ({ payload }) => {
        if (Array.isArray(payload) && isMountedRef.current) {
          hasReceivedSceneStateRef.current = true;
          useScoreboardStore.getState().setScenes(payload as PreviewScene[]);
        }
      })
      .on("broadcast", { event: "ticker-state" }, ({ payload }) => {
        if (payload && typeof payload === "object" && isMountedRef.current) {
          useRunningTextStore.getState().setConfig(payload as RunningTextConfig);
        }
      })
      .on("broadcast", { event: "ticker-flash" }, ({ payload }) => {
        const resolved = resolveReceivedFlash(payload);
        if (resolved && isMountedRef.current) {
          useRunningTextStore.getState().setFlashMessage(resolved);
        }
      })
      .on("broadcast", { event: "moment-state" }, ({ payload }) => {
        if (payload && typeof payload === "object" && isMountedRef.current) {
          useMomentBannerStore.getState().setConfig(payload as MomentBannerConfig);
        }
      })
      .on("broadcast", { event: "moment-trigger" }, ({ payload }) => {
        const resolved = resolveReceivedMomentTrigger(payload);
        if (resolved && isMountedRef.current) {
          useMomentBannerStore.getState().enqueueReceivedTrigger(resolved);
        }
      })
      .on("broadcast", { event: "moment-stop" }, () => {
        if (isMountedRef.current) {
          useMomentBannerStore.getState().clearPlaybackOnly();
        }
      })
      .on("broadcast", { event: "team-state" }, ({ payload }) => {
        const next = payload as { team1?: TeamState; team2?: TeamState } | null;
        if (next && isMountedRef.current) {
          useScoreboardStore.setState((prev) => ({
            team1: next.team1 ? { ...prev.team1, ...next.team1 } : prev.team1,
            team2: next.team2 ? { ...prev.team2, ...next.team2 } : prev.team2,
          }));
        }
      })
      .on("broadcast", { event: "custom-elements" }, ({ payload }) => {
        if (Array.isArray(payload) && isMountedRef.current) {
          hasBroadcastCustomRef.current = true;
          lastBroadcastCustomAtRef.current = Date.now();
          useScoreboardStore.getState().setCustomElements(payload);
        }
      })
      .on("broadcast", { event: "animation-config" }, ({ payload }) => {
        if (payload && typeof payload === "object" && isMountedRef.current) {
          useScoreboardStore.getState().setAnimationConfig(payload);
        }
      })
      .subscribe((status, err) => {
        if (status === "SUBSCRIBED") {
          console.log(`[Realtime] ✅ Broadcast channel ready: obs-${obsToken}`);
          requestAllLiveState();
          // Retry scene/ticker handshake every 2s until dashboard replies
          if (!retryInterval) {
            retryInterval = setInterval(() => {
              if (!isMountedRef.current) return;
              const tickerReady = useRunningTextStore.getState().hasHydratedState;
              const momentReady = useMomentBannerStore.getState().hasHydratedState;
              const sceneReady = hasReceivedSceneStateRef.current;
              if (tickerReady && sceneReady && momentReady) {
                if (retryInterval) {
                  clearInterval(retryInterval);
                  retryInterval = null;
                }
                return;
              }
              if (!sceneReady) {
                broadcastChannel.send({ type: "broadcast", event: "request-scene-state", payload: {} });
              }
              if (!tickerReady) {
                broadcastChannel.send({ type: "broadcast", event: "request-ticker-state", payload: {} });
              }
              if (!momentReady) {
                broadcastChannel.send({ type: "broadcast", event: "request-moment-state", payload: {} });
              }
            }, 2000);
          }
        }
        if (status === "CHANNEL_ERROR") {
          const msg = err instanceof Error ? err.message : String(err ?? "unknown");
          console.error(`[Realtime] ❌ Broadcast channel error: ${msg}`);
        }
      });

    return () => {
      isMountedRef.current = false;
      if (retryInterval) clearInterval(retryInterval);
      supabase.removeChannel(broadcastChannel);
    };
  }, [obsToken, setIsElementsVisible]);

  // ─── CHANNEL 2: Database Hydration, Postgres Changes & Fallback Poll ───
  useEffect(() => {
    if (!obsToken) return;
    let active = true;
    const supabase = createClient();

    const fetchAndHydrate = async () => {
      try {
        const data = await getMatchByObsToken(obsToken);
        if (data && active) {
          const currentCustom = useScoreboardStore.getState().customElements;
          const dbIds = new Set((data.customElements || []).map((el) => el.id));

          const withinBroadcastGrace = Date.now() - lastBroadcastCustomAtRef.current < 2500;

          // Preserve rich in-memory gradient/metadata if DB returned fallback hex, lacks migration, or is mid-debounce
          const mergedCustom: CustomElementState[] = (data.customElements || []).map((dbEl) => {
            const currentEl = currentCustom.find((c) => c.id === dbEl.id);
            if (!currentEl) return dbEl;
            const keepColor =
              currentEl.color?.startsWith("{") && (!dbEl.color || !dbEl.color.startsWith("{"))
                ? currentEl.color
                : dbEl.color;
            const keepMetadata =
              withinBroadcastGrace && currentEl.metadata
                ? { ...dbEl.metadata, ...currentEl.metadata }
                : currentEl.metadata &&
                  Object.keys(currentEl.metadata).length > 0 &&
                  (!dbEl.metadata || Object.keys(dbEl.metadata).length === 0)
                ? currentEl.metadata
                : dbEl.metadata;
            return { ...dbEl, color: keepColor, metadata: keepMetadata };
          });

          if (hasBroadcastCustomRef.current) {
            for (const memEl of currentCustom) {
              if (
                !dbIds.has(memEl.id) &&
                (memEl.type === "counter" ||
                  memEl.type === "extra_team_name" ||
                  memEl.type === "extra_team_score")
              ) {
                mergedCustom.push(memEl);
              }
            }
          }

          hydrateFromDatabase({
            obsToken,
            ...data,
            customElements: mergedCustom,
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("[useScoreboardRealtime] fetch error:", msg);
      }
    };

    // 1. Initial data load
    fetchAndHydrate();

    // 2. Separate postgres_changes channel (isolated from broadcast channel)
    const matchFilter = matchId ? `match_id=eq.${matchId}` : undefined;
    const layoutFilter = layoutId ? `layout_id=eq.${layoutId}` : undefined;

    const dbChannel = supabase
      .channel(`obs-db-${obsToken}-${matchId ?? "init"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "teams", ...(matchFilter ? { filter: matchFilter } : {}) },
        () => {
          fetchAndHydrate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "layouts", ...(layoutId ? { filter: `id=eq.${layoutId}` } : {}) },
        () => {
          fetchAndHydrate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "layout_elements", ...(layoutFilter ? { filter: layoutFilter } : {}) },
        () => {
          fetchAndHydrate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "matches", filter: `obs_token=eq.${obsToken}` },
        () => {
          fetchAndHydrate();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "custom_elements", ...(matchFilter ? { filter: matchFilter } : {}) },
        () => {
          fetchAndHydrate();
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          fetchAndHydrate();
        }
      });

    // 3. Fallback Polling (2s) for refresh & network drop resilience
    const pollInterval = setInterval(() => {
      fetchAndHydrate();
    }, 2000);

    return () => {
      active = false;
      supabase.removeChannel(dbChannel);
      clearInterval(pollInterval);
    };
  }, [obsToken, matchId, layoutId, hydrateFromDatabase]);
}
