"use client";

import React, { useEffect, useRef, useState } from "react";
import type { RunningTextConfig, RunningTextFlashPayload } from "@/types/runningText";
import {
  buildActiveTickerString,
  getEnabledTickerMessages,
  getMarqueeDurationSeconds,
  getOutlineStrokeColor,
  getTickerBackgroundCss,
  getTickerBorderCss,
  getTickerRepeatCount,
} from "@/lib/runningTextHelpers";
import { getDropShadowFilter, getTextFillStyle, parseTextStyle } from "@/lib/textStyleHelper";

export type RunningTextRenderMode =
  | "preview"
  | "preview-pinned"
  | "obs-pinned"
  | "obs-standalone";

interface RunningTextBarProps {
  config: RunningTextConfig;
  flashMessage?: RunningTextFlashPayload | null;
  mode?: RunningTextRenderMode;
}

const CANVAS_REF_W = 1920;

export default function RunningTextBar({
  config,
  flashMessage = null,
  mode = "preview",
}: RunningTextBarProps) {
  const isFlashActive = Boolean(flashMessage && flashMessage.text.trim().length > 0);
  const shouldRender = config.isVisible || isFlashActive;
  const effectivePlaying = isFlashActive ? true : config.isPlaying;

  const enabledMessages = getEnabledTickerMessages(config.messages);
  const activeText = isFlashActive
    ? flashMessage!.text.trim()
    : buildActiveTickerString(config.messages, config.separator) || "ENTER RUNNING TEXT MESSAGE";

  const durationSec = getMarqueeDurationSeconds(activeText.length, config.speedPxPerSec);
  const verticalCycleSec = Math.max(2.6, Math.round(durationSec * 0.45 * 10) / 10);

  const [verticalIdx, setVerticalIdx] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const pingPongContentRef = useRef<HTMLDivElement>(null);
  const [pingPongEndPx, setPingPongEndPx] = useState(0);

  // Cycle individual messages cleanly in vertical-up mode
  useEffect(() => {
    if (
      !shouldRender ||
      isFlashActive ||
      config.direction !== "vertical-up" ||
      !effectivePlaying ||
      enabledMessages.length <= 1
    ) {
      return;
    }
    const timer = setInterval(() => {
      setVerticalIdx((prev) => (prev + 1) % enabledMessages.length);
    }, Math.round(verticalCycleSec * 1000));
    return () => clearInterval(timer);
  }, [
    shouldRender,
    isFlashActive,
    config.direction,
    effectivePlaying,
    enabledMessages.length,
    verticalCycleSec,
  ]);

  // Measure ping-pong travel distance dynamically so both short & long text glide cleanly within bounds
  useEffect(() => {
    if (!shouldRender || config.direction !== "ping-pong") return;
    const viewport = viewportRef.current;
    const content = pingPongContentRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      const vw = viewport.clientWidth;
      const cw = content.scrollWidth;
      if (cw > vw) {
        setPingPongEndPx(-(cw - vw));
      } else {
        setPingPongEndPx(Math.max(0, vw - cw));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(viewport);
    ro.observe(content);
    return () => ro.disconnect();
  }, [shouldRender, config.direction, activeText, config.fontSize, config.fontFamily, config.letterSpacingEm]);

  if (!shouldRender) {
    if (mode === "preview") {
      return (
        <div className="w-full py-4 px-4 text-center rounded-[8px] border border-dashed border-white/15 bg-[#121215]/70 font-mono text-xs text-zinc-400">
          Running Text is hidden in OBS. Enable visibility or trigger Send Flash to interrupt for 10s.
        </div>
      );
    }
    return null;
  }

  const useVwUnits = mode === "obs-standalone" || mode === "obs-pinned";
  const previewScale = mode === "preview" ? 0.68 : 1;

  const formatUnit = (pxValue: number, minPreviewPx?: number): string => {
    if (useVwUnits) {
      return `${((pxValue / CANVAS_REF_W) * 100).toFixed(4)}vw`;
    }
    const scaled = Math.round(pxValue * previewScale);
    return `${minPreviewPx !== undefined ? Math.max(minPreviewPx, scaled) : scaled}px`;
  };

  const fontSizeCss = formatUnit(config.fontSize, 13);
  const paddingYCss = formatUnit(config.paddingY, 8);
  const paddingXCss = formatUnit(18, 12);
  const loopGapCss = formatUnit(config.loopGapPx, 28);

  // Generous vertical glow bleed padding (scales with both fontSize and custom drop-shadow blur)
  // paired with negative margin prevents flat rectangular ("ngotak") glow clipping at any setting
  const parsedTextStyle = parseTextStyle(config.textColor);
  const maxShadowBleed = parsedTextStyle.shadows
    .filter((s) => s.enabled)
    .reduce((acc, s) => Math.max(acc, s.blur * 1.6 + Math.abs(s.y)), 0);
  const glowBleedPx = Math.max(36, Math.round(config.fontSize * 0.82), Math.ceil(maxShadowBleed));
  const glowBleedCss = formatUnit(glowBleedPx, 24);
  const negGlowBleedCss = `-${glowBleedCss}`;

  const radiusPx = config.borderRadius;
  const borderRadiusCss = radiusPx >= 999 ? "9999px" : formatUnit(radiusPx, 0);

  const strokeColor = getOutlineStrokeColor(config.textColor);
  const baseShadowFilter = getDropShadowFilter(config.textColor);

  const glowInnerCss = formatUnit(Math.max(8, Math.round(config.fontSize * 0.3)), 6);
  const glowOuterCss = formatUnit(Math.max(18, Math.round(config.fontSize * 0.65)), 12);

  const glowBoostFilter =
    !isFlashActive && (config.displayMode === "glow" || config.displayMode === "led-matrix")
      ? `drop-shadow(0 0 ${glowInnerCss} ${strokeColor}) drop-shadow(0 0 ${glowOuterCss} ${strokeColor})`
      : "";

  const flashTextFilter = isFlashActive
    ? `drop-shadow(0 0 ${formatUnit(10, 6)} rgba(255, 255, 255, 0.65))`
    : "";

  const combinedWrapperFilter =
    [isFlashActive ? flashTextFilter : baseShadowFilter, glowBoostFilter]
      .filter(Boolean)
      .join(" ") || undefined;

  const innerTextStyle: React.CSSProperties = isFlashActive
    ? { color: "#09090b" }
    : config.displayMode === "outline"
    ? {
        color: "transparent",
        WebkitTextStroke: `${useVwUnits ? "0.1vw" : mode === "preview" ? "1.3px" : "2px"} ${strokeColor}`,
      }
    : getTextFillStyle(config.textColor);

  const typographyStyle: React.CSSProperties = {
    fontFamily: config.fontFamily || "Montserrat",
    fontSize: fontSizeCss,
    fontWeight: 800,
    lineHeight: 1.24,
    letterSpacing: `${config.letterSpacingEm}em`,
    textTransform: config.uppercase ? "uppercase" : "none",
    ...innerTextStyle,
  };

  let animationCss: string | undefined;
  if (effectivePlaying) {
    if (config.direction === "left") {
      animationCss = `tickerMarqueeLeft ${durationSec}s linear infinite`;
    } else if (config.direction === "right") {
      animationCss = `tickerMarqueeRight ${durationSec}s linear infinite`;
    } else if (config.direction === "ping-pong") {
      animationCss = `tickerPingPong ${Math.max(3, durationSec * 0.65)}s ease-in-out infinite`;
    } else if (config.direction === "vertical-up") {
      animationCss = `tickerVerticalUp ${verticalCycleSec}s ease-in-out infinite`;
    }
  }

  const bgCss = isFlashActive
    ? "linear-gradient(90deg, #dc2626 0%, #f59e0b 28%, #fde047 50%, #f59e0b 72%, #dc2626 100%)"
    : getTickerBackgroundCss(config.bgColor);

  const bgLayerOpacity = isFlashActive ? 0.97 : config.transparentBg ? 0 : config.bgOpacity / 100;

  // Explicit longhand borders only (prevents React shorthand/longhand conflict errors)
  const borderStyles = getTickerBorderCss(config, isFlashActive);

  const showBadge =
    isFlashActive || (config.showPrefixBadge && config.prefixBadgeText.trim().length > 0);

  const repeatCount = getTickerRepeatCount(activeText);
  const repeatedUnits = Array.from({ length: repeatCount }, (_, i) => i);
  const verticalHeadline = isFlashActive
    ? activeText
    : enabledMessages.length > 0
    ? enabledMessages[verticalIdx % enabledMessages.length]
    : activeText;

  const isVertical = config.direction === "vertical-up";

  return (
    <div
      key={isFlashActive ? `flash-${flashMessage?.id ?? "active"}` : "steady"}
      className={`relative w-full flex items-center ${isFlashActive ? "ticker-flash-shell" : ""}`}
      style={{
        borderRadius: borderRadiusCss,
        paddingTop: paddingYCss,
        paddingBottom: paddingYCss,
        paddingLeft: paddingXCss,
        paddingRight: paddingXCss,
        gap: formatUnit(16, 10),
        overflowX: "clip",
        overflowY: "visible",
        ...borderStyles,
      }}
    >
      {/* Dedicated clipped backdrop wrapper so rounded corners clip BG/textures without slicing text glow */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 z-0 overflow-hidden pointer-events-none ${
          !isFlashActive && config.displayMode === "glass-pill" ? "ticker-mode-glass" : ""
        }`}
        style={{ borderRadius: borderRadiusCss }}
      >
        {/* Layer 0: Solid or Gradient background fill respecting bgOpacity */}
        {bgLayerOpacity > 0 ? (
          <div
            className={`absolute inset-0 ${isFlashActive ? "ticker-flash-bg" : ""}`}
            style={{
              background: bgCss,
              opacity: bgLayerOpacity,
            }}
          />
        ) : null}

        {/* Layer 1: Mode surface textures ABOVE background fill & BELOW text */}
        {!isFlashActive && config.displayMode === "led-matrix" ? (
          <div className="absolute inset-0 z-[1] ticker-mode-led" />
        ) : null}
        {!isFlashActive && config.displayMode === "industrial-tape" ? (
          <div
            className="absolute inset-0 z-[1]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(-45deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 6px, transparent 6px, transparent 12px)",
            }}
          />
        ) : null}

        {/* Flash High-Energy Diagonal Light Sweep */}
        {isFlashActive ? (
          <div
            className="absolute inset-y-0 w-1/3 z-[2] ticker-flash-sweep"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.68) 50%, transparent 100%)",
            }}
          />
        ) : null}
      </div>

      {/* Layer 10: Optional Left Prefix Badge */}
      {showBadge ? (
        <span
          className={`relative z-10 shrink-0 font-mono font-bold uppercase tracking-widest rounded-[6px] ${
            isFlashActive ? "ticker-flash-badge" : ""
          }`}
          style={{
            fontSize: formatUnit(Math.max(14, Math.round(config.fontSize * 0.56)), 11),
            paddingTop: formatUnit(5, 3),
            paddingBottom: formatUnit(5, 3),
            paddingLeft: formatUnit(12, 8),
            paddingRight: formatUnit(12, 8),
            backgroundColor: isFlashActive ? "#09090b" : config.prefixBadgeColor || "#891BDD",
            color: isFlashActive ? "#fde047" : "#ffffff",
          }}
        >
          {isFlashActive ? "" : config.prefixBadgeText.trim()}
        </span>
      ) : null}

      {/* Layer 10: Kinetic Track (vertical glow-bleed padding + negative margin stops glow box-clipping) */}
      <div
        ref={viewportRef}
        className={`relative z-10 flex-1 ${isVertical ? "overflow-hidden" : ""} ${
          config.edgeFade && !isVertical ? "ticker-edge-fade" : ""
        }`}
        style={
          isVertical
            ? {
                paddingTop: formatUnit(8, 4),
                paddingBottom: formatUnit(8, 4),
                marginTop: `-${formatUnit(8, 4)}`,
                marginBottom: `-${formatUnit(8, 4)}`,
              }
            : {
                overflowX: "clip",
                overflowY: "visible",
                paddingTop: glowBleedCss,
                paddingBottom: glowBleedCss,
                marginTop: negGlowBleedCss,
                marginBottom: negGlowBleedCss,
              }
        }
      >
        {isVertical ? (
          <div
            key={`v-${verticalIdx}-${verticalHeadline}`}
            className="ticker-track-animated w-full text-center truncate"
            style={{ animation: animationCss, filter: combinedWrapperFilter }}
          >
            <span className="inline-block" style={typographyStyle}>
              {verticalHeadline}
            </span>
          </div>
        ) : config.direction === "ping-pong" ? (
          <div
            ref={pingPongContentRef}
            className="ticker-track-animated inline-flex items-center whitespace-nowrap will-change-transform"
            style={
              {
                animation: animationCss,
                filter: combinedWrapperFilter,
                "--ticker-pp-end": `${pingPongEndPx}px`,
              } as React.CSSProperties
            }
          >
            <span className="inline-block" style={typographyStyle}>
              {activeText}
            </span>
          </div>
        ) : (
          /* Seamless dual half-tracks: each half has identical width (N * (W + paddingRight)), so -50% wraps with zero seam */
          <div
            className="ticker-track-animated inline-flex items-center whitespace-nowrap will-change-transform"
            style={{
              animation: animationCss,
              filter: combinedWrapperFilter,
            }}
          >
            <div className="inline-flex items-center shrink-0">
              {repeatedUnits.map((idx) => (
                <span
                  key={`a-${idx}`}
                  className="inline-block shrink-0"
                  style={{ ...typographyStyle, paddingRight: loopGapCss }}
                >
                  {activeText}
                </span>
              ))}
            </div>
            <div className="inline-flex items-center shrink-0" aria-hidden="true">
              {repeatedUnits.map((idx) => (
                <span
                  key={`b-${idx}`}
                  className="inline-block shrink-0"
                  style={{ ...typographyStyle, paddingRight: loopGapCss }}
                >
                  {activeText}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
