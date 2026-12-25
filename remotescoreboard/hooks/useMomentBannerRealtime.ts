"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { resolveReceivedMomentTrigger } from "@/lib/momentBannerHelpers";
import {
  preloadMomentConfigAssets,
  preloadMomentTemplateAssets,
  prewarmMomentObsEngine,
} from "@/components/remotion/preloadMomentAssets";
import type { MomentBannerConfig } from "@/types/momentBanner";

export function useMomentBannerRealtime(obsToken: string) {
  const isMountedRef = useRef(true);

  // Pre-warm MomentPlayer JS chunk + all 4 procedural 3D PBR texture bundles while OBS sits idle
  useEffect(() => {
    prewarmMomentObsEngine();
  }, []);

  useEffect(() => {
    if (!obsToken) return;
    isMountedRef.current = true;
    const supabase = createClient();
    let retryInterval: ReturnType<typeof setInterval> | null = null;

    const requestState = () => {
      channel.send({ type: "broadcast", event: "request-moment-state", payload: {} });
    };

    const channel = supabase
      .channel(`obs-${obsToken}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "moment-state" }, ({ payload }) => {
        if (payload && typeof payload === "object" && isMountedRef.current) {
          useMomentBannerStore.getState().setConfig(payload as MomentBannerConfig);
          preloadMomentConfigAssets(useMomentBannerStore.getState().config);
          if (retryInterval) {
            clearInterval(retryInterval);
            retryInterval = null;
          }
        }
      })
      .on("broadcast", { event: "moment-trigger" }, ({ payload }) => {
        const resolved = resolveReceivedMomentTrigger(payload);
        if (resolved && isMountedRef.current) {
          preloadMomentTemplateAssets(resolved.props, {
            includeKillerVideo: resolved.templateId === "killer-clutch-4k",
            includeShield: resolved.templateId === "saving-moment" && !resolved.lightweightMode,
          });
          useMomentBannerStore.getState().enqueueReceivedTrigger(resolved);
        }
      })
      .on("broadcast", { event: "moment-stop" }, () => {
        if (isMountedRef.current) {
          useMomentBannerStore.getState().clearPlaybackOnly();
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          requestState();
          if (!retryInterval && !useMomentBannerStore.getState().hasHydratedState) {
            retryInterval = setInterval(() => {
              if (!isMountedRef.current || useMomentBannerStore.getState().hasHydratedState) {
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
