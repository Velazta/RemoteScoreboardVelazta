"use client";

import { useEffect, useRef } from "react";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { acquireObsChannel, type SharedObsChannelHandle } from "@/lib/supabase/realtimeHub";
import {
  getMomentPlaybackFrameRange,
  loadMomentBannerConfig,
  saveMomentBannerConfig,
} from "@/lib/momentBannerHelpers";

const BROADCAST_THROTTLE_MS = 45;

export function useMomentBannerAutoSave() {
  const matchId = useScoreboardStore((s) => s.matchId);
  const obsToken = useScoreboardStore((s) => s.obsToken);
  const config = useMomentBannerStore((s) => s.config);
  const activeTrigger = useMomentBannerStore((s) => s.activeTrigger);
  const lastEmittedTrigger = useMomentBannerStore((s) => s.lastEmittedTrigger);
  const stopSignalNonce = useMomentBannerStore((s) => s.stopSignalNonce);
  const setConfig = useMomentBannerStore((s) => s.setConfig);
  const advanceTriggerQueue = useMomentBannerStore((s) => s.advanceTriggerQueue);

  const channelRef = useRef<SharedObsChannelHandle | null>(null);
  const hydratedMatchRef = useRef<string | null>(null);
  const lastPersistedJsonRef = useRef<string | null>(null);
  const lastSentAtRef = useRef(0);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastBroadcastTriggerIdRef = useRef<string | null>(null);
  const lastStopNonceRef = useRef(stopSignalNonce);

  // Share the single obs-${obsToken} realtime channel
  useEffect(() => {
    if (!obsToken) return;
    const handle = acquireObsChannel(obsToken);
    channelRef.current = handle;

    const pushState = () => {
      handle.send("moment-state", useMomentBannerStore.getState().config);
    };

    handle.on("request-moment-state", pushState);
    handle.onReady(pushState);

    return () => {
      if (trailingTimerRef.current) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      channelRef.current = null;
      handle.release();
    };
  }, [obsToken]);

  // Hydrate persisted moment config once matchId resolves
  useEffect(() => {
    if (!matchId || hydratedMatchRef.current === matchId) return;
    hydratedMatchRef.current = matchId;
    const saved = loadMomentBannerConfig(matchId);
    const savedJson = JSON.stringify(saved);
    lastPersistedJsonRef.current = savedJson;

    const currentJson = JSON.stringify(useMomentBannerStore.getState().config);
    if (savedJson !== currentJson) {
      setConfig(saved);
    }
    channelRef.current?.send("moment-state", saved);
  }, [matchId, setConfig]);

  // Persist & broadcast on every user edit (leading-instant + 45ms trailing throttle)
  useEffect(() => {
    if (!matchId || hydratedMatchRef.current !== matchId) return;
    const currentJson = JSON.stringify(config);
    if (currentJson === lastPersistedJsonRef.current) return;
    lastPersistedJsonRef.current = currentJson;

    const flush = () => {
      const latest = useMomentBannerStore.getState().config;
      lastSentAtRef.current = Date.now();
      saveMomentBannerConfig(matchId, latest);
      channelRef.current?.send("moment-state", latest);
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

  // Broadcast every newly triggered Moment Banner immediately
  useEffect(() => {
    if (!lastEmittedTrigger) return;
    if (lastBroadcastTriggerIdRef.current === lastEmittedTrigger.triggerId) return;
    lastBroadcastTriggerIdRef.current = lastEmittedTrigger.triggerId;
    channelRef.current?.send("moment-trigger", lastEmittedTrigger);
  }, [lastEmittedTrigger]);

  // Broadcast Stop / Clear signal to OBS immediately
  useEffect(() => {
    if (stopSignalNonce === lastStopNonceRef.current) return;
    lastStopNonceRef.current = stopSignalNonce;
    channelRef.current?.send("moment-stop", { stoppedAt: Date.now() });
  }, [stopSignalNonce]);

  // Keep Dashboard's local LIVE/Queue indicator synced with playback duration
  useEffect(() => {
    if (!activeTrigger) return;
    const { playbackDurationMs } = getMomentPlaybackFrameRange(
      activeTrigger.templateId,
      activeTrigger.lightweightMode
    );
    const timer = setTimeout(() => {
      advanceTriggerQueue(activeTrigger.triggerId);
    }, playbackDurationMs + 350);
    return () => clearTimeout(timer);
  }, [activeTrigger, advanceTriggerQueue]);
}
