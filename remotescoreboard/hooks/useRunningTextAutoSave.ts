"use client";

import { useEffect, useRef } from "react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { acquireObsChannel, type SharedObsChannelHandle } from "@/lib/supabase/realtimeHub";
import { loadRunningTextConfig, saveRunningTextConfig } from "@/lib/runningTextHelpers";
import { injectFontFace } from "@/lib/supabase/storage";
import { ensureGoogleFontLink } from "@/lib/fonts";

const BROADCAST_THROTTLE_MS = 45;

export function useRunningTextAutoSave() {
  const matchId = useScoreboardStore((s) => s.matchId);
  const obsToken = useScoreboardStore((s) => s.obsToken);
  const config = useRunningTextStore((s) => s.config);
  const flashMessage = useRunningTextStore((s) => s.flashMessage);
  const setConfig = useRunningTextStore((s) => s.setConfig);
  const clearFlash = useRunningTextStore((s) => s.clearFlash);

  const channelRef = useRef<SharedObsChannelHandle | null>(null);
  const hydratedMatchRef = useRef<string | null>(null);
  const lastPersistedJsonRef = useRef<string | null>(null);
  const lastSentAtRef = useRef(0);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Share the single obs-${obsToken} realtime channel
  useEffect(() => {
    if (!obsToken) return;
    const handle = acquireObsChannel(obsToken);
    channelRef.current = handle;

    const pushCurrentState = () => {
      const state = useRunningTextStore.getState();
      handle.send("ticker-state", state.config);
      if (state.flashMessage && state.flashMessage.expiresAt > Date.now()) {
        handle.send("ticker-flash", state.flashMessage);
      }
    };

    handle.on("request-ticker-state", pushCurrentState);
    // Push live state immediately once WebSocket finishes subscribing
    handle.onReady(pushCurrentState);

    return () => {
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      channelRef.current = null;
      handle.release();
    };
  }, [obsToken]);

  // Hydrate persisted running text config once matchId resolves
  useEffect(() => {
    if (!matchId || hydratedMatchRef.current === matchId) return;
    hydratedMatchRef.current = matchId;
    const saved = loadRunningTextConfig(matchId);
    const savedJson = JSON.stringify(saved);
    lastPersistedJsonRef.current = savedJson;

    const currentJson = JSON.stringify(useRunningTextStore.getState().config);
    if (savedJson !== currentJson) {
      setConfig(saved);
    }
    channelRef.current?.send("ticker-state", saved);
  }, [matchId, setConfig]);

  // Persist & broadcast on every real user edit (leading-instant + 45ms trailing throttle for smooth 60fps drag/resize)
  useEffect(() => {
    if (!matchId || hydratedMatchRef.current !== matchId) return;
    const currentJson = JSON.stringify(config);
    if (currentJson === lastPersistedJsonRef.current) return;
    lastPersistedJsonRef.current = currentJson;

    const flush = () => {
      const latest = useRunningTextStore.getState().config;
      lastSentAtRef.current = Date.now();
      saveRunningTextConfig(matchId, latest);
      channelRef.current?.send("ticker-state", latest);
    };

    const elapsed = Date.now() - lastSentAtRef.current;
    if (elapsed >= BROADCAST_THROTTLE_MS) {
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      flush();
    } else if (!trailingTimerRef.current) {
      trailingTimerRef.current = setTimeout(() => {
        trailingTimerRef.current = null;
        flush();
      }, BROADCAST_THROTTLE_MS - elapsed);
    }
  }, [config, matchId]);

  // Inject custom uploaded font or Google Font in dashboard preview immediately
  useEffect(() => {
    if (config.customFontUrl && config.fontFamily) {
      injectFontFace(config.fontFamily, config.customFontUrl);
    } else if (config.fontFamily) {
      ensureGoogleFontLink(config.fontFamily);
    }
  }, [config.customFontUrl, config.fontFamily]);

  // Broadcast temporary flash message and auto-clear locally when expired
  useEffect(() => {
    if (!flashMessage) return;
    channelRef.current?.send("ticker-flash", flashMessage);
    const remaining = flashMessage.expiresAt - Date.now();
    if (remaining <= 0) {
      clearFlash();
      return;
    }
    const timer = setTimeout(() => {
      clearFlash();
    }, remaining);
    return () => clearTimeout(timer);
  }, [flashMessage, clearFlash]);
}
