"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { injectFontFace } from "@/lib/supabase/storage";
import { ensureGoogleFontLink } from "@/lib/fonts";
import { resolveReceivedFlash } from "@/lib/runningTextHelpers";
import type { RunningTextConfig } from "@/types/runningText";

export function useRunningTextRealtime(obsToken: string) {
  const fontFamily = useRunningTextStore((s) => s.config.fontFamily);
  const customFontUrl = useRunningTextStore((s) => s.config.customFontUrl);
  const flashMessage = useRunningTextStore((s) => s.flashMessage);
  const isMountedRef = useRef(true);

  useEffect(() => {
    if (customFontUrl && fontFamily) {
      injectFontFace(fontFamily, customFontUrl);
    } else if (fontFamily) {
      ensureGoogleFontLink(fontFamily);
    }
  }, [customFontUrl, fontFamily]);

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

  useEffect(() => {
    if (!obsToken) return;
    isMountedRef.current = true;
    const supabase = createClient();
    let retryInterval: ReturnType<typeof setInterval> | null = null;

    const requestState = () => {
      channel.send({ type: "broadcast", event: "request-ticker-state", payload: {} });
    };

    const channel = supabase
      .channel(`obs-${obsToken}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "ticker-state" }, ({ payload }) => {
        if (payload && typeof payload === "object" && isMountedRef.current) {
          useRunningTextStore.getState().setConfig(payload as RunningTextConfig);
          if (retryInterval) {
            clearInterval(retryInterval);
            retryInterval = null;
          }
        }
      })
      .on("broadcast", { event: "ticker-flash" }, ({ payload }) => {
        const resolved = resolveReceivedFlash(payload);
        if (resolved && isMountedRef.current) {
          useRunningTextStore.getState().setFlashMessage(resolved);
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          requestState();
          // Retry until dashboard replies (covers OBS Browser Source opened before Dashboard finishes connecting)
          if (!retryInterval && !useRunningTextStore.getState().hasHydratedState) {
            retryInterval = setInterval(() => {
              if (!isMountedRef.current || useRunningTextStore.getState().hasHydratedState) {
                if (retryInterval) {
                  clearInterval(retryInterval);
                  retryInterval = null;
                }
                return;
              }
              requestState();
            }, 2000);
          }
        }
      });

    return () => {
      isMountedRef.current = false;
      if (retryInterval) clearInterval(retryInterval);
      supabase.removeChannel(channel);
    };
  }, [obsToken]);
}
