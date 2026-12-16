"use client";

import React, { useEffect, useRef, useState } from "react";
import type { AnimationSpeed, ScoreAnimationPreset } from "@/types/animation";
import { getScaledDurationMs, splitDigitsForOdometer } from "@/lib/animationHelpers";

interface AnimatedScoreProps {
  value: string | number;
  align?: "left" | "center" | "right" | "justify";
  className?: string;
  style?: React.CSSProperties;
  preset?: ScoreAnimationPreset;
  speed?: AnimationSpeed;
  replayKey?: number;
}

const JUSTIFY_MAP: Record<string, string> = {
  left: "flex-start",
  center: "center",
  right: "flex-end",
  justify: "space-between",
};

const DIGIT_CHARS = "0123456789";

export default function AnimatedScore({
  value,
  align = "center",
  className = "",
  style,
  preset = "slide",
  speed = "normal",
  replayKey = 0,
}: AnimatedScoreProps) {
  const [prevValueProp, setPrevValueProp] = useState(value);
  const [prevReplayKey, setPrevReplayKey] = useState(replayKey);
  const [prevPreset, setPrevPreset] = useState(preset);
  const [currentVal, setCurrentVal] = useState(value);
  const [prevVal, setPrevVal] = useState<string | number | null>(null);
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [isAnimating, setIsAnimating] = useState(false);
  const [runCounter, setRunCounter] = useState(0);
  const [scrambleText, setScrambleText] = useState(String(value));
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Derive transition state cleanly on value/preset/replayKey changes
  if (value !== prevValueProp || replayKey !== prevReplayKey || preset !== prevPreset) {
    if (typeof value === "number" && typeof currentVal === "number") {
      setDirection(value >= currentVal ? "up" : "down");
    } else if (Number(value) >= Number(currentVal)) {
      setDirection("up");
    } else {
      setDirection("down");
    }
    setPrevVal(currentVal);
    setCurrentVal(value);
    setPrevValueProp(value);
    setPrevReplayKey(replayKey);
    setPrevPreset(preset);
    setRunCounter((c) => c + 1);
    setIsAnimating(preset !== "none");
  }

  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (!isAnimating || preset === "none") return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (preset === "scramble" && !reducedMotion) {
      const target = String(currentVal);
      let frame = 0;
      const totalFrames = Math.max(4, Math.round(getScaledDurationMs(220, speed) / 28));
      intervalRef.current = setInterval(() => {
        frame += 1;
        if (frame >= totalFrames) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          intervalRef.current = null;
          setScrambleText(target);
          setIsAnimating(false);
          setPrevVal(null);
          return;
        }
        setScrambleText(
          target
            .split("")
            .map((ch) =>
              /\d/.test(ch) ? DIGIT_CHARS[Math.floor(Math.random() * DIGIT_CHARS.length)] : ch
            )
            .join("")
        );
      }, 28);

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }

    const durationMs = getScaledDurationMs(
      preset === "pop-bounce" ? 260 : preset === "textmorph" ? 280 : 220,
      speed
    );
    const timer = setTimeout(() => {
      setIsAnimating(false);
      setPrevVal(null);
    }, durationMs);

    return () => clearTimeout(timer);
  }, [isAnimating, preset, speed, currentVal, runCounter]);

  const justifyContent = JUSTIFY_MAP[align] || "center";

  // 1. Instant (none) or Scramble
  if (preset === "none" || preset === "scramble") {
    const shown = preset === "scramble" && isAnimating ? scrambleText : currentVal;
    return (
      <span
        className={`relative inline-flex items-center align-middle w-full h-full leading-none tabular-nums ${className}`}
        style={{ justifyContent }}
      >
        <span className="inline-block" style={style}>
          {shown}
        </span>
      </span>
    );
  }

  // 2. Impact Pop Bounce
  if (preset === "pop-bounce") {
    const durationMs = getScaledDurationMs(260, speed);
    return (
      <span
        className={`relative inline-flex items-center align-middle w-full h-full leading-none tabular-nums ${className}`}
        style={{ justifyContent }}
      >
        <span
          key={`pop-${runCounter}`}
          className={`inline-block ${isAnimating ? "animate-score-pop" : ""}`}
          style={{
            ...style,
            ["--anim-duration" as string]: `${durationMs}ms`,
          }}
        >
          {currentVal}
        </span>
      </span>
    );
  }

  // 3. Slot Odometer (per-digit vertical drum roll — only changed digits roll)
  if (preset === "odometer") {
    const durationMs = getScaledDurationMs(240, speed);
    const prevStr = prevVal !== null ? String(prevVal) : String(currentVal);
    const nextStr = String(currentVal);
    const slots = splitDigitsForOdometer(prevStr, nextStr);

    return (
      <span
        className={`relative inline-flex items-center align-middle w-full h-full leading-none tabular-nums ${className}`}
        style={{ justifyContent }}
      >
        {slots.map((slot) => (
          <span
            key={slot.index}
            className="relative inline-block overflow-hidden leading-none"
          >
            <span className="opacity-0 pointer-events-none select-none leading-none">
              {slot.nextChar || "0"}
            </span>
            {isAnimating && slot.changed ? (
              <>
                {slot.prevChar ? (
                  <span
                    key={`odo-old-${runCounter}-${slot.index}`}
                    className={`absolute inset-0 flex items-center justify-center leading-none ${
                      direction === "up" ? "animate-slide-up-out" : "animate-slide-down-out"
                    }`}
                    style={{ animationDuration: `${durationMs}ms` }}
                  >
                    <span className="inline-block" style={style}>
                      {slot.prevChar}
                    </span>
                  </span>
                ) : null}
                <span
                  key={`odo-new-${runCounter}-${slot.index}`}
                  className={`absolute inset-0 flex items-center justify-center leading-none ${
                    direction === "up" ? "animate-slide-up-in" : "animate-slide-down-in"
                  }`}
                  style={{ animationDuration: `${durationMs}ms` }}
                >
                  <span className="inline-block" style={style}>
                    {slot.nextChar}
                  </span>
                </span>
              </>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center leading-none">
                <span className="inline-block" style={style}>
                  {slot.nextChar}
                </span>
              </span>
            )}
          </span>
        ))}
      </span>
    );
  }

  // 4. Slide (Classic), 3D Score Flap (flip-3d), and Blur Morph (textmorph)
  const durationMs = getScaledDurationMs(preset === "textmorph" ? 280 : 220, speed);
  const outClass =
    preset === "flip-3d"
      ? "animate-flip-out"
      : preset === "textmorph"
      ? "animate-text-morph-out"
      : direction === "up"
      ? "animate-slide-up-out"
      : "animate-slide-down-out";

  const inClass =
    preset === "flip-3d"
      ? "animate-flip-in"
      : preset === "textmorph"
      ? "animate-text-morph-in"
      : direction === "up"
      ? "animate-slide-up-in"
      : "animate-slide-down-in";

  return (
    <span
      className={`relative inline-block overflow-hidden align-middle w-full h-full leading-none tabular-nums ${className}`}
    >
      <span className="opacity-0 pointer-events-none select-none relative z-[-1] leading-none">
        {currentVal}
      </span>

      {isAnimating && prevVal !== null ? (
        <>
          <span
            key={`old-${runCounter}`}
            className={`absolute left-0 right-0 top-0 bottom-0 flex items-center leading-none ${outClass}`}
            style={{
              justifyContent,
              animationDuration: `${durationMs}ms`,
              ["--anim-duration" as string]: `${durationMs}ms`,
            }}
          >
            <span className="inline-block" style={style}>
              {prevVal}
            </span>
          </span>
          <span
            key={`new-${runCounter}`}
            className={`absolute left-0 right-0 top-0 bottom-0 flex items-center leading-none ${inClass}`}
            style={{
              justifyContent,
              animationDuration: `${durationMs}ms`,
              ["--anim-duration" as string]: `${durationMs}ms`,
            }}
          >
            <span className="inline-block" style={style}>
              {currentVal}
            </span>
          </span>
        </>
      ) : (
        <span
          className="absolute left-0 right-0 top-0 bottom-0 flex items-center leading-none"
          style={{ justifyContent }}
        >
          <span className="inline-block" style={style}>
            {currentVal}
          </span>
        </span>
      )}
    </span>
  );
}
