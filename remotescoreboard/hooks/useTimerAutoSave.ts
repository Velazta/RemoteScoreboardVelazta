import { useEffect, useRef } from "react";
import { useTimerStore } from "@/store/useTimerStore";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { acquireObsChannel, type SharedObsChannelHandle } from "@/lib/supabase/realtimeHub";

// useTimerAutoSave — Dashboard-side hook
// Shares the single obs-channel via realtimeHub for zero-latency OBS sync.
export function useTimerAutoSave() {
  const timer = useTimerStore((s) => s.timer);
  const updateTimer = useTimerStore((s) => s.updateTimer);
  const obsToken = useScoreboardStore((s) => s.obsToken);
  const prevTimerRef = useRef(timer);
  const channelRef = useRef<SharedObsChannelHandle | null>(null);

  // Authoritative dashboard countdown ticker (stays alive when Timer panel is collapsed or on another tab)
  useEffect(() => {
    if (!timer.isRunning) return;
    const interval = setInterval(() => {
      const current = useTimerStore.getState().timer;
      if (current.remainingSeconds > 0) {
        updateTimer({ remainingSeconds: current.remainingSeconds - 1 });
      } else {
        updateTimer({ isRunning: false });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [timer.isRunning, updateTimer]);

  useEffect(() => {
    if (!obsToken) return;

    const handle = acquireObsChannel(obsToken);
    channelRef.current = handle;

    handle.on("request-timer-state", () => {
      handle.send("timer-state", useTimerStore.getState().timer);
    });

    return () => {
      channelRef.current = null;
      handle.release();
    };
  }, [obsToken]);

  useEffect(() => {
    if (!timer.matchId || !timer.timerToken) return;
    const prev = prevTimerRef.current;
    const remainingDiff = prev.remainingSeconds - timer.remainingSeconds;
    const isNormalTick = remainingDiff > 0 && remainingDiff <= 2;
    const isOnlyTick =
      timer.isRunning === prev.isRunning &&
      timer.durationSeconds === prev.durationSeconds &&
      timer.fontSize === prev.fontSize &&
      timer.audioVolume === prev.audioVolume &&
      timer.fontFamily === prev.fontFamily &&
      timer.customFontUrl === prev.customFontUrl &&
      timer.color === prev.color &&
      isNormalTick &&
      timer.isRunning === true;

    if (isOnlyTick) {
      prevTimerRef.current = timer;
      channelRef.current?.send("timer-tick", { remainingSeconds: timer.remainingSeconds });
      return;
    }

    prevTimerRef.current = timer;
    channelRef.current?.send("timer-state", timer);

    const timerId = setTimeout(async () => {
      const { upsertMatchTimer } = await import("@/lib/supabase/dbUpdates");
      await upsertMatchTimer({
        match_id: timer.matchId!,
        timer_token: timer.timerToken!,
        duration_seconds: timer.durationSeconds,
        remaining_seconds: timer.remainingSeconds,
        is_running: timer.isRunning,
        font_size: timer.fontSize,
        audio_volume: timer.audioVolume,
        font_family: timer.fontFamily,
        custom_font_url: timer.customFontUrl,
        color: timer.color,
      });
    }, 500);

    return () => clearTimeout(timerId);
  }, [timer]);
}
