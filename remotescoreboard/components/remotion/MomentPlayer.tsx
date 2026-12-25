"use client";

import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import type { MomentTemplateId, MomentTemplateProps } from "@/types/momentBanner";
import {
  MOMENT_FPS,
  MOMENT_HEIGHT,
  MOMENT_WIDTH,
  getMomentPlaybackFrameRange,
} from "@/lib/momentBannerHelpers";
import {
  MomentCompositionSwitch,
  type MomentCompositionInputProps,
} from "./MomentCompositionSwitch";
import { preloadMomentTemplateAssets } from "./preloadMomentAssets";

export interface MomentPlayerHandle {
  seekTo: (frame: number) => void;
  play: () => void;
  pause: () => void;
  playFromStart: () => void;
}

export interface MomentPlayerProps {
  templateId: MomentTemplateId;
  props: MomentTemplateProps;
  lightweightMode?: boolean;
  mode: "studio" | "preview-pinned" | "obs";
  debugBg?: boolean;
  initialFrame?: number;
  onEnded?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  playerHandleRef?: React.RefObject<MomentPlayerHandle | null>;
}

export default function MomentPlayer({
  templateId,
  props,
  lightweightMode = false,
  mode,
  debugBg = false,
  initialFrame,
  onEnded,
  onPlayingChange,
  playerHandleRef,
}: MomentPlayerProps) {
  const internalRef = useRef<PlayerRef>(null);
  const onEndedRef = useRef(onEnded);
  const onPlayingChangeRef = useRef(onPlayingChange);
  const [isObsReady, setIsObsReady] = useState(mode !== "obs");

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    onPlayingChangeRef.current = onPlayingChange;
  }, [onPlayingChange]);

  const frameRange = useMemo(
    () => getMomentPlaybackFrameRange(templateId, lightweightMode),
    [templateId, lightweightMode]
  );

  const resolvedInitialFrame =
    initialFrame ?? (mode === "preview-pinned" ? 240 : frameRange.startFrame);

  const inputProps = useMemo<MomentCompositionInputProps>(
    () => ({
      templateId,
      lightweightMode,
      debugBg,
      props,
    }),
    [templateId, lightweightMode, debugBg, props]
  );

  // Preload active image/video/shield textures to prevent frame-0 flicker
  useEffect(() => {
    preloadMomentTemplateAssets(props, {
      includeKillerVideo: templateId === "killer-clutch-4k",
      includeShield: templateId === "saving-moment" && !lightweightMode && mode !== "preview-pinned",
    });
  }, [templateId, props, lightweightMode, mode]);

  useImperativeHandle(
    playerHandleRef,
    () => ({
      seekTo(frame: number) {
        const clamped = Math.max(0, Math.min(frameRange.durationInFrames - 1, Math.round(frame)));
        internalRef.current?.pause();
        internalRef.current?.seekTo(clamped);
        onPlayingChangeRef.current?.(false);
      },
      play() {
        internalRef.current?.play();
      },
      pause() {
        internalRef.current?.pause();
      },
      playFromStart() {
        const p = internalRef.current;
        if (!p) return;
        p.pause();
        p.seekTo(frameRange.startFrame);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            internalRef.current?.seekTo(frameRange.startFrame);
            internalRef.current?.play();
          });
        });
      },
    }),
    [frameRange.durationInFrames, frameRange.startFrame]
  );

  // Track play/pause/ended in studio mode so on-canvas editor gizmo hides cleanly during playback
  useEffect(() => {
    if (mode !== "studio") return;
    const player = internalRef.current;
    if (!player) return;

    const handlePlay = () => onPlayingChangeRef.current?.(true);
    const handlePause = () => onPlayingChangeRef.current?.(false);
    const handleEnded = () => {
      onPlayingChangeRef.current?.(false);
      // Return to editable Player Card frame cleanly after local preview finishes
      player.seekTo(240);
    };

    player.addEventListener("play", handlePlay);
    player.addEventListener("pause", handlePause);
    player.addEventListener("ended", handleEnded);
    return () => {
      player.removeEventListener("play", handlePlay);
      player.removeEventListener("pause", handlePause);
      player.removeEventListener("ended", handleEnded);
    };
  }, [mode]);

  // In OBS mode, hold frame 0 invisible until WebGL context + shaders + fonts settle,
  // then start smooth 60fps playback from frame 0 with zero skipped pre-entry frames.
  useEffect(() => {
    if (mode !== "obs") return;
    let cancelled = false;
    let finished = false;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;
    let startCapTimer: ReturnType<typeof setTimeout> | null = null;
    let raf1 = 0;
    let raf2 = 0;
    let raf3 = 0;
    let started = false;

    const finishOnce = () => {
      if (finished || cancelled) return;
      finished = true;
      onEndedRef.current?.();
    };

    const player = internalRef.current;
    const handleEnded = () => finishOnce();
    player?.addEventListener("ended", handleEnded);

    const beginPlayback = () => {
      if (started || cancelled) return;
      started = true;
      if (startCapTimer) {
        clearTimeout(startCapTimer);
        startCapTimer = null;
      }
      const p = internalRef.current;
      if (p) {
        p.seekTo(frameRange.startFrame);
        p.play();
      }
      setIsObsReady(true);
      safetyTimer = setTimeout(finishOnce, frameRange.playbackDurationMs + 1400);
    };

    // Wait for fonts (with 250ms cap) + 3 animation frames so ThreeCanvas mounts,
    // bakes studio PMREM envMap, compiles GLSL shaders, and paints warm Frame 0.
    const fontsReady =
      typeof document !== "undefined" && document.fonts?.ready
        ? Promise.race([
            document.fonts.ready,
            new Promise<void>((resolve) => setTimeout(resolve, 220)),
          ])
        : Promise.resolve();

    void fontsReady.then(() => {
      if (cancelled) return;
      raf1 = requestAnimationFrame(() => {
        if (cancelled) return;
        raf2 = requestAnimationFrame(() => {
          if (cancelled) return;
          raf3 = requestAnimationFrame(() => {
            beginPlayback();
          });
        });
      });
    });

    // Hard cap guarantees playback starts even if OBS Browser Source throttles hidden rAF
    startCapTimer = setTimeout(beginPlayback, 360);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      cancelAnimationFrame(raf3);
      if (startCapTimer) clearTimeout(startCapTimer);
      if (safetyTimer) clearTimeout(safetyTimer);
      player?.removeEventListener("ended", handleEnded);
    };
  }, [mode, frameRange.startFrame, frameRange.playbackDurationMs]);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        opacity: isObsReady ? 1 : 0,
      }}
    >
      <Player
        ref={internalRef}
        component={MomentCompositionSwitch}
        inputProps={inputProps}
        durationInFrames={frameRange.durationInFrames}
        compositionWidth={MOMENT_WIDTH}
        compositionHeight={MOMENT_HEIGHT}
        fps={MOMENT_FPS}
        initialFrame={resolvedInitialFrame}
        autoPlay={false}
        controls={mode === "studio"}
        clickToPlay={false}
        loop={false}
        initiallyMuted={true}
        acknowledgeRemotionLicense
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "transparent",
        }}
      />
    </div>
  );
}
