"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { getMatchByObsToken } from "@/lib/supabase/scoreboardService";
import { useScoreboardStore, type CustomElementState, type TeamState } from "@/store/useScoreboardStore";
import { injectFontFace } from "@/lib/supabase/storage";

export function useScoreboardRealtime(obsToken: string) {
  const hydrateFromDatabase = useScoreboardStore((state) => state.hydrateFromDatabase);
  const nameFontFamily = useScoreboardStore((s) => s.layout.nameFontFamily);
  const nameCustomFontUrl = useScoreboardStore((s) => s.layout.nameCustomFontUrl);
  const scoreFontFamily = useScoreboardStore((s) => s.layout.scoreFontFamily);
  const scoreCustomFontUrl = useScoreboardStore((s) => s.layout.scoreCustomFontUrl);
  const setIsElementsVisible = useScoreboardStore((s) => s.setIsElementsVisible);
  const customElements = useScoreboardStore((s) => s.customElements);
  const matchId = useScoreboardStore((s) => s.matchId);
  const layoutId = useScoreboardStore((s) => s.layout.id);
  const isMountedRef = useRef(true);
  const hasBroadcastCustomRef = useRef(false);

  // Inject custom or Google fonts whenever font config changes
  useEffect(() => {
    if (nameCustomFontUrl && nameFontFamily) {
      injectFontFace(nameFontFamily, nameCustomFontUrl);
    }
    if (scoreCustomFontUrl && scoreFontFamily) {
      injectFontFace(scoreFontFamily, scoreCustomFontUrl);
    }
    customElements.forEach((el) => {
      if (el.customFontUrl && el.fontFamily) {
        injectFontFace(el.fontFamily, el.customFontUrl);
      }
    });
  }, [nameCustomFontUrl, nameFontFamily, scoreCustomFontUrl, scoreFontFamily, customElements]);

  useEffect(() => {
    isMountedRef.current = true;
    const supabase = createClient();

    const fetchAndHydrate = async () => {
      try {
        const data = await getMatchByObsToken(obsToken);
        if (data && isMountedRef.current) {
          const currentCustom = useScoreboardStore.getState().customElements;
          const dbIds = new Set((data.customElements || []).map((el) => el.id));

          // Preserve rich in-memory gradient/metadata if DB returned fallback hex or lacks migration
          const mergedCustom: CustomElementState[] = (data.customElements || []).map((dbEl) => {
            const currentEl = currentCustom.find((c) => c.id === dbEl.id);
            if (!currentEl) return dbEl;
            const keepColor =
              currentEl.color?.startsWith("{") && (!dbEl.color || !dbEl.color.startsWith("{"))
                ? currentEl.color
                : dbEl.color;
            const keepMetadata =
              currentEl.metadata &&
              Object.keys(currentEl.metadata).length > 0 &&
              (!dbEl.metadata || Object.keys(dbEl.metadata).length === 0)
                ? currentEl.metadata
                : dbEl.metadata;
            return { ...dbEl, color: keepColor, metadata: keepMetadata };
          });

          // If dashboard broadcast sent dynamic counter/extra_team elements before DB migration,
          // do not wipe them during background polling.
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

    // 2. Subscribe to Realtime changes (scoped by match_id / layout_id when known)
    const matchFilter = matchId ? `match_id=eq.${matchId}` : undefined;
    const layoutFilter = layoutId ? `layout_id=eq.${layoutId}` : undefined;

    const channel = supabase
      .channel(`obs-${obsToken}`, {
        config: { broadcast: { self: false } },
      })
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
      .on("broadcast", { event: "visibility" }, ({ payload }) => {
        if (payload && typeof payload.isVisible === "boolean") {
          setIsElementsVisible(payload.isVisible);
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
          console.log(`[Realtime] ✅ Subscribed to obs-${obsToken}`);
          channel.send({ type: "broadcast", event: "request-visibility" });
          channel.send({ type: "broadcast", event: "request-custom-elements" });
          channel.send({ type: "broadcast", event: "request-team-state" });
          channel.send({ type: "broadcast", event: "request-animation-config" });
        }
        if (status === "CHANNEL_ERROR") {
          const msg = err instanceof Error ? err.message : String(err ?? "unknown");
          console.error(`[Realtime] ❌ Channel error: ${msg}`);
          fetchAndHydrate();
        }
        if (status === "TIMED_OUT") {
          console.warn("[Realtime] ⏱ Connection timed out — retrying fetch");
          fetchAndHydrate();
        }
      });

    // 3. Fallback Polling (2s) for refresh & network drop resilience
    const pollInterval = setInterval(() => {
      fetchAndHydrate();
    }, 2000);

    return () => {
      isMountedRef.current = false;
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [obsToken, matchId, layoutId]);
}
