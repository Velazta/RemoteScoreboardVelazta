"use client";

import React, { useEffect, useState, useRef } from "react";
import type { AnimationSpeed, TextAnimationPreset } from "@/types/animation";
import { getScaledDurationMs } from "@/lib/animationHelpers";

interface AnimatedTeamNameProps {
  value: string;
  align?: "left" | "center" | "right" | "justify";
  className?: string;
  style?: React.CSSProperties;
  preset?: TextAnimationPreset;
  speed?: AnimationSpeed;
  replayKey?: number;
}

const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
const SCRAMBLE_SPEED_MS = 30;
const MAX_DURATION_MS = 520;

const JUSTIFY_MAP: Record<string, string> = {
  left: "flex-start",
  center: "center",
  right: "flex-end",
  justify: "space-between",
};

export default function AnimatedTeamName({
  value,
  align = "center",
  className = "",
  style,
  preset = "scramble",
  speed = "normal",
  replayKey = 0,
}: AnimatedTeamNameProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [prevValue, setPrevValue] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [runCounter, setRunCounter] = useState(0);
  const [prevPropValue, setPrevPropValue] = useState(value);
  const [prevReplayKey, setPrevReplayKey] = useState(replayKey);
  const [prevPreset, setPrevPreset] = useState(preset);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Detect prop value, preset, or replayKey changes during render (React 19 recommended pattern)
  if (value !== prevPropValue || replayKey !== prevReplayKey || preset !== prevPreset) {
    setPrevValue(prevPropValue);
    setPrevPropValue(value);
    setPrevReplayKey(replayKey);
    setPrevPreset(preset);
    setRunCounter((c) => c + 1);
    setIsTransitioning(preset !== "none");
  }

  // Scramble & Typewriter interval drivers
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (preset === "none" || reducedMotion) {
      queueMicrotask(() => {
        setDisplayValue(value);
        setIsTransitioning(false);
      });
      return;
    }

    if (preset === "scramble") {
      let iteration = 0;
      const scaledDuration = getScaledDurationMs(MAX_DURATION_MS, speed);
      const totalFrames = Math.max(1, scaledDuration / SCRAMBLE_SPEED_MS);
      const revealSpeed = Math.max(value.length / totalFrames, 0.5);

      intervalRef.current = setInterval(() => {
        setDisplayValue(
          value
            .split("")
            .map((char, index) => {
              if (char === " " || char === "\n") return char;
              if (index < iteration) return char;
              return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
            })
            .join("")
        );

        iteration += revealSpeed;
        if (iteration >= value.length) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setDisplayValue(value);
          setIsTransitioning(false);
        }
      }, SCRAMBLE_SPEED_MS);

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }

    if (preset === "typewriter") {
      let len = 0;
      const charDelay = Math.max(18, Math.round(getScaledDurationMs(42, speed)));
      queueMicrotask(() => setDisplayValue(""));

      intervalRef.current = setInterval(() => {
        len += 1;
        setDisplayValue(value.slice(0, len));
        if (len >= value.length) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setDisplayValue(value);
          setIsTransitioning(false);
        }
      }, charDelay);

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }

    // CSS-driven presets (textmorph, blob-reveal, scroll-reveal, flip-3d, glitch-slice)
    const settleMs = getScaledDurationMs(
      preset === "blob-reveal" || preset === "scroll-reveal"
        ? 380 + Math.min(value.length, 24) * 24
        : preset === "textmorph"
        ? 290
        : 260,
      speed
    );

    const timer = setTimeout(() => {
      setIsTransitioning(false);
      setPrevValue(null);
    }, settleMs);

    return () => clearTimeout(timer);
  }, [value, preset, speed, runCounter]);

  const isMultiline = value.includes("\n");
  const justifyContent = JUSTIFY_MAP[align] || "center";

  // 1. Text Morph (Originkit style: blur + scale crossfade)
  if (preset === "textmorph") {
    const durationMs = getScaledDurationMs(280, speed);
    const animVar = { "--anim-duration": `${durationMs}ms` } as React.CSSProperties;

    return (
      <span
        className={`relative flex items-center w-full h-full leading-none ${className}`}
        style={{ justifyContent }}
      >
        <span className="opacity-0 pointer-events-none select-none whitespace-pre-wrap w-full inline-block" style={{ textAlign: align }}>
          {value}
        </span>
        {isTransitioning && prevValue !== null && prevValue !== value ? (
          <span
            key={`morph-out-${runCounter}`}
            className="absolute inset-0 flex items-center animate-text-morph-out pointer-events-none"
            style={{ justifyContent, ...animVar }}
          >
            <span
              className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block`}
              style={{ textAlign: align, ...style }}
            >
              {prevValue}
            </span>
          </span>
        ) : null}
        <span
          key={`morph-in-${runCounter}`}
          className={`absolute inset-0 flex items-center ${isTransitioning ? "animate-text-morph-in" : ""}`}
          style={{ justifyContent, ...animVar }}
        >
          <span
            className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block`}
            style={{ textAlign: align, ...style }}
          >
            {value}
          </span>
        </span>
      </span>
    );
  }

  // 2. 3D Broadcast Flip
  if (preset === "flip-3d") {
    const durationMs = getScaledDurationMs(240, speed);
    return (
      <span
        className={`relative flex items-center w-full h-full leading-none ${className}`}
        style={{ justifyContent }}
      >
        <span className="opacity-0 pointer-events-none select-none whitespace-pre-wrap w-full inline-block" style={{ textAlign: align }}>
          {value}
        </span>
        {isTransitioning && prevValue !== null && prevValue !== value ? (
          <span
            key={`flip-out-${runCounter}`}
            className="absolute inset-0 flex items-center animate-flip-out pointer-events-none"
            style={{ justifyContent, animationDuration: `${durationMs}ms` }}
          >
            <span
              className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block`}
              style={{ textAlign: align, ...style }}
            >
              {prevValue}
            </span>
          </span>
        ) : null}
        <span
          key={`flip-in-${runCounter}`}
          className={`absolute inset-0 flex items-center ${isTransitioning ? "animate-flip-in" : ""}`}
          style={{ justifyContent, animationDuration: `${durationMs}ms` }}
        >
          <span
            className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block`}
            style={{ textAlign: align, ...style }}
          >
            {value}
          </span>
        </span>
      </span>
    );
  }

  // 3. Blob Text Reveal & Wave Scroll Reveal (Originkit per-character staggered kinetic reveal)
  if (preset === "blob-reveal" || preset === "scroll-reveal") {
    const isBlob = preset === "blob-reveal";
    const durationMs = getScaledDurationMs(isBlob ? 380 : 340, speed);
    const staggerMs = getScaledDurationMs(isBlob ? 26 : 22, speed);
    const animClass = isBlob ? "animate-blob-char" : "animate-scroll-wave-char";
    const lines = value.split("\n");

    return (
      <span
        key={`${preset}-${runCounter}`}
        className={`relative flex flex-col justify-center w-full h-full leading-none ${className}`}
        style={{ textAlign: align }}
      >
        {lines.map((line, lineIdx) => (
          <span
            key={lineIdx}
            className={`w-full inline-flex flex-wrap items-center ${
              !isBlob ? "overflow-hidden py-[0.06em]" : ""
            }`}
            style={{ justifyContent }}
          >
            {Array.from(line).map((char, charIdx) => (
              <span
                key={`${lineIdx}-${charIdx}`}
                className={`inline-block ${animClass}`}
                style={{
                  ...style,
                  animationDuration: `${durationMs}ms`,
                  animationDelay: `${Math.min(charIdx, 24) * staggerMs}ms`,
                }}
              >
                {char === " " ? "\u00A0" : char}
              </span>
            ))}
          </span>
        ))}
      </span>
    );
  }

  // 4. Cyber Glitch Slice
  if (preset === "glitch-slice") {
    const durationMs = getScaledDurationMs(240, speed);
    return (
      <span
        className={`relative flex items-center w-full h-full leading-none ${!isMultiline ? "overflow-hidden" : ""} ${className}`}
        style={{ justifyContent }}
      >
        <span
          key={`glitch-${runCounter}`}
          className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block animate-glitch-slice`}
          style={{
            textAlign: align,
            ...style,
            ["--anim-duration" as string]: `${durationMs}ms`,
          }}
        >
          {value}
        </span>
      </span>
    );
  }

  // 5. Scramble (Classic), Typewriter, or Instant (none)
  const textToRender = preset === "none" ? value : displayValue;
  return (
    <span
      className={`relative flex items-center w-full h-full leading-none ${!isMultiline ? "overflow-hidden" : ""} ${className}`}
      style={{ justifyContent }}
    >
      <span
        className={`${isMultiline ? "whitespace-pre-wrap" : "whitespace-nowrap"} w-full inline-block`}
        style={{
          textAlign: align,
          ...style,
        }}
      >
        {textToRender}
        {preset === "typewriter" && isTransitioning ? (
          <span className="inline-block ml-0.5 opacity-80" aria-hidden="true">
            |
          </span>
        ) : null}
      </span>
    </span>
  );
}
