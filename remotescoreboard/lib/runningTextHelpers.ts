import type {
  RunningTextConfig,
  RunningTextDirection,
  RunningTextDisplayMode,
  RunningTextDisplayModeMeta,
  RunningTextDockPosition,
  RunningTextMessageItem,
} from "@/types/runningText";
import { isValidPreviewSceneId } from "@/lib/sceneHelpers";
import { getPreviewBackground, hexToRgba, parseTextStyle } from "@/lib/textStyleHelper";
import { extractFallbackColorHex } from "@/lib/supabase/upsertHelpers";

export const RUNNING_TEXT_DISPLAY_MODES: readonly RunningTextDisplayModeMeta[] = [
  {
    id: "regular",
    name: "Regular",
    tag: "Clean",
    description: "Sharp broadcast strip with high legibility.",
  },
  {
    id: "glow",
    name: "Glow",
    tag: "Esports",
    description: "Neon bloom halo synced to your text fill.",
  },
  {
    id: "led-matrix",
    name: "LED Matrix",
    tag: "Work Louder",
    description: "Hardware dot-matrix bezel with crisp display scan.",
  },
  {
    id: "industrial-tape",
    name: "Industrial Tape",
    tag: "Work Louder",
    description: "High-contrast utility tape with dual hairline rails.",
  },
  {
    id: "glass-pill",
    name: "Glass Pill",
    tag: "Broadcast",
    description: "Frosted lower-third capsule with specular border.",
  },
  {
    id: "outline",
    name: "Outline",
    tag: "Hollow",
    description: "Hollow stroked display type for high-energy intros.",
  },
];

export const RUNNING_TEXT_DIRECTIONS: readonly { id: RunningTextDirection; label: string }[] = [
  { id: "left", label: "Left" },
  { id: "right", label: "Right" },
  { id: "ping-pong", label: "Ping-Pong" },
  { id: "vertical-up", label: "Vertical Up" },
];

export const RUNNING_TEXT_SEPARATORS = ["•", "//", "◆", "|", ">>"] as const;

export const DEFAULT_RUNNING_TEXT_CONFIG: RunningTextConfig = {
  enabled: false,
  isVisible: true,
  isPlaying: true,
  pinnedSceneId: null,
  dockPosition: "bottom",
  pinnedX: 40,
  pinnedY: 940,
  pinnedWidth: 1840,

  messages: [
    {
      id: "ticker-msg-1",
      text: "LIVE TOURNAMENT BROADCAST · FOLLOW FOR MATCH UPDATES",
      enabled: true,
    },
    {
      id: "ticker-msg-2",
      text: "SUPPORT THE STREAM VIA SAWERIA",
      enabled: true,
    },
  ],
  separator: "//",
  showPrefixBadge: true,
  prefixBadgeText: "LIVE",
  prefixBadgeColor: "#891BDD",

  displayMode: "led-matrix",

  direction: "left",
  speedPxPerSec: 95,
  loopGapPx: 72,
  edgeFade: true,

  textColor: "#FFFFFF",
  transparentBg: false,
  bgColor: "#141418",
  bgOpacity: 88,
  showBorder: false,
  borderColor: "#FFFFFF",
  borderOpacity: 50,
  borderRadius: 12,
  paddingY: 14,
  fontFamily: "Montserrat",
  customFontUrl: null,
  fontSize: 28,
  letterSpacingEm: 0.1,
  uppercase: true,
};

const VALID_MODES = new Set<string>(RUNNING_TEXT_DISPLAY_MODES.map((m) => m.id));
const VALID_DIRECTIONS = new Set<string>(RUNNING_TEXT_DIRECTIONS.map((d) => d.id));
const VALID_DOCKS = new Set<string>(["top", "center", "bottom"]);

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function normalizeMessages(raw: unknown): RunningTextMessageItem[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_RUNNING_TEXT_CONFIG.messages.map((m) => ({ ...m }));
  }
  const items: RunningTextMessageItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Partial<RunningTextMessageItem>;
    items.push({
      id: typeof rec.id === "string" && rec.id.trim() ? rec.id : `ticker-msg-${i + 1}`,
      text: typeof rec.text === "string" ? rec.text : "",
      enabled: typeof rec.enabled === "boolean" ? rec.enabled : true,
    });
  }
  return items.length > 0 ? items : DEFAULT_RUNNING_TEXT_CONFIG.messages.map((m) => ({ ...m }));
}

export function normalizeRunningTextConfig(raw: unknown): RunningTextConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_RUNNING_TEXT_CONFIG,
      messages: DEFAULT_RUNNING_TEXT_CONFIG.messages.map((m) => ({ ...m })),
    };
  }
  const r = raw as Partial<RunningTextConfig>;

  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_RUNNING_TEXT_CONFIG.enabled,
    isVisible: typeof r.isVisible === "boolean" ? r.isVisible : DEFAULT_RUNNING_TEXT_CONFIG.isVisible,
    isPlaying: typeof r.isPlaying === "boolean" ? r.isPlaying : DEFAULT_RUNNING_TEXT_CONFIG.isPlaying,
    pinnedSceneId: isValidPreviewSceneId(r.pinnedSceneId) ? r.pinnedSceneId : null,
    dockPosition:
      typeof r.dockPosition === "string" && VALID_DOCKS.has(r.dockPosition)
        ? (r.dockPosition as RunningTextDockPosition)
        : DEFAULT_RUNNING_TEXT_CONFIG.dockPosition,
    pinnedX: clampNumber(r.pinnedX, DEFAULT_RUNNING_TEXT_CONFIG.pinnedX, 0, 1800),
    pinnedY: clampNumber(r.pinnedY, DEFAULT_RUNNING_TEXT_CONFIG.pinnedY, 0, 1040),
    pinnedWidth: clampNumber(r.pinnedWidth, DEFAULT_RUNNING_TEXT_CONFIG.pinnedWidth, 260, 1920),

    messages: normalizeMessages(r.messages),
    separator:
      typeof r.separator === "string"
        ? r.separator.slice(0, 8)
        : DEFAULT_RUNNING_TEXT_CONFIG.separator,
    showPrefixBadge:
      typeof r.showPrefixBadge === "boolean"
        ? r.showPrefixBadge
        : DEFAULT_RUNNING_TEXT_CONFIG.showPrefixBadge,
    prefixBadgeText:
      typeof r.prefixBadgeText === "string"
        ? r.prefixBadgeText.slice(0, 24)
        : DEFAULT_RUNNING_TEXT_CONFIG.prefixBadgeText,
    prefixBadgeColor:
      typeof r.prefixBadgeColor === "string" && r.prefixBadgeColor.trim()
        ? r.prefixBadgeColor
        : DEFAULT_RUNNING_TEXT_CONFIG.prefixBadgeColor,

    displayMode:
      typeof r.displayMode === "string" && VALID_MODES.has(r.displayMode)
        ? (r.displayMode as RunningTextDisplayMode)
        : DEFAULT_RUNNING_TEXT_CONFIG.displayMode,

    direction:
      typeof r.direction === "string" && VALID_DIRECTIONS.has(r.direction)
        ? (r.direction as RunningTextDirection)
        : DEFAULT_RUNNING_TEXT_CONFIG.direction,
    speedPxPerSec: clampNumber(r.speedPxPerSec, DEFAULT_RUNNING_TEXT_CONFIG.speedPxPerSec, 20, 240),
    loopGapPx: clampNumber(r.loopGapPx, DEFAULT_RUNNING_TEXT_CONFIG.loopGapPx, 32, 240),
    edgeFade: typeof r.edgeFade === "boolean" ? r.edgeFade : DEFAULT_RUNNING_TEXT_CONFIG.edgeFade,

    textColor:
      typeof r.textColor === "string" && r.textColor.trim()
        ? r.textColor
        : DEFAULT_RUNNING_TEXT_CONFIG.textColor,
    transparentBg:
      typeof r.transparentBg === "boolean"
        ? r.transparentBg
        : DEFAULT_RUNNING_TEXT_CONFIG.transparentBg,
    bgColor:
      typeof r.bgColor === "string" && r.bgColor.trim()
        ? r.bgColor
        : DEFAULT_RUNNING_TEXT_CONFIG.bgColor,
    bgOpacity: clampNumber(r.bgOpacity, DEFAULT_RUNNING_TEXT_CONFIG.bgOpacity, 0, 100),
    showBorder:
      typeof r.showBorder === "boolean" ? r.showBorder : DEFAULT_RUNNING_TEXT_CONFIG.showBorder,
    borderColor:
      typeof r.borderColor === "string" && r.borderColor.trim()
        ? r.borderColor
        : DEFAULT_RUNNING_TEXT_CONFIG.borderColor,
    borderOpacity: clampNumber(r.borderOpacity, DEFAULT_RUNNING_TEXT_CONFIG.borderOpacity, 0, 100),
    borderRadius: clampNumber(r.borderRadius, DEFAULT_RUNNING_TEXT_CONFIG.borderRadius, 0, 999),
    paddingY: clampNumber(r.paddingY, DEFAULT_RUNNING_TEXT_CONFIG.paddingY, 8, 32),
    fontFamily:
      typeof r.fontFamily === "string" && r.fontFamily.trim()
        ? r.fontFamily
        : DEFAULT_RUNNING_TEXT_CONFIG.fontFamily,
    customFontUrl:
      typeof r.customFontUrl === "string" && r.customFontUrl.trim() ? r.customFontUrl : null,
    fontSize: clampNumber(r.fontSize, DEFAULT_RUNNING_TEXT_CONFIG.fontSize, 18, 84),
    letterSpacingEm: clampNumber(
      r.letterSpacingEm,
      DEFAULT_RUNNING_TEXT_CONFIG.letterSpacingEm,
      0,
      0.25
    ),
    uppercase: typeof r.uppercase === "boolean" ? r.uppercase : DEFAULT_RUNNING_TEXT_CONFIG.uppercase,
  };
}

export function buildActiveTickerString(
  messages: RunningTextMessageItem[],
  separator: string
): string {
  const sep = separator.trim() || "•";
  const active = messages
    .filter((m) => m.enabled && m.text.trim().length > 0)
    .map((m) => m.text.trim());
  if (active.length === 0) return "";
  return active.join(`   ${sep}   `);
}

export function getTickerBackgroundCss(bgColor: string): string {
  const parsed = parseTextStyle(bgColor);
  return getPreviewBackground(parsed);
}

export function getOutlineStrokeColor(textColor: string): string {
  return extractFallbackColorHex(textColor);
}

export function getPinnedDockPresetY(dock: RunningTextDockPosition): number {
  if (dock === "top") return 36;
  if (dock === "center") return 495;
  return 940;
}

/**
 * Returns explicit longhand border sides (never mixes React shorthand `border` with `borderTop`/`borderBottom`).
 * Respects user showBorder + borderColor + borderOpacity (0% = transparent/none).
 */
export function getTickerBorderCss(
  config: Pick<RunningTextConfig, "displayMode" | "showBorder" | "borderColor" | "borderOpacity">,
  isFlashActive: boolean
): {
  borderTop: string;
  borderRight: string;
  borderBottom: string;
  borderLeft: string;
} {
  if (isFlashActive) {
    const flashBorder = "2px solid rgba(251, 191, 36, 0.95)";
    return {
      borderTop: flashBorder,
      borderRight: flashBorder,
      borderBottom: flashBorder,
      borderLeft: flashBorder,
    };
  }

  if (!config.showBorder || config.borderOpacity <= 0) {
    return {
      borderTop: "none",
      borderRight: "none",
      borderBottom: "none",
      borderLeft: "none",
    };
  }

  const rgba = hexToRgba(config.borderColor || "#FFFFFF", config.borderOpacity);
  if (config.displayMode === "industrial-tape") {
    const rail = `2px solid ${rgba}`;
    return {
      borderTop: rail,
      borderRight: "none",
      borderBottom: rail,
      borderLeft: "none",
    };
  }

  const line = `1px solid ${rgba}`;
  return {
    borderTop: line,
    borderRight: line,
    borderBottom: line,
    borderLeft: line,
  };
}

export function getMarqueeDurationSeconds(textLength: number, speedPxPerSec: number): number {
  const safeSpeed = Math.max(20, Math.min(240, speedPxPerSec || 95));
  const approxTrackPx = Math.max(720, textLength * 18 + 260);
  const rawSeconds = approxTrackPx / safeSpeed;
  return Math.max(4, Math.round(rawSeconds * 10) / 10);
}

export function getTickerRepeatCount(activeText: string): number {
  const len = Math.max(1, activeText.trim().length);
  if (len >= 96) return 1;
  return Math.min(8, Math.max(2, Math.ceil(96 / len)));
}

export function getEnabledTickerMessages(messages: RunningTextMessageItem[]): string[] {
  return messages
    .filter((m) => m.enabled && m.text.trim().length > 0)
    .map((m) => m.text.trim());
}

export function resolveReceivedFlash(
  payload: unknown,
  now = Date.now()
): { id: string; text: string; durationMs: number; expiresAt: number } | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Partial<{ id: string; text: string; durationMs: number; expiresAt: number }>;
  if (typeof p.text !== "string" || !p.text.trim()) return null;

  const durationMs =
    typeof p.durationMs === "number" && Number.isFinite(p.durationMs)
      ? Math.round(p.durationMs)
      : typeof p.expiresAt === "number" && Number.isFinite(p.expiresAt)
      ? Math.round(p.expiresAt - now)
      : 0;

  if (durationMs <= 0) return null;
  const clampedDuration = Math.min(60000, durationMs);
  return {
    id: typeof p.id === "string" && p.id ? p.id : `flash-${now}`,
    text: p.text.trim(),
    durationMs: clampedDuration,
    expiresAt: now + clampedDuration,
  };
}

function getStorageKey(matchId: string): string {
  return `velazta_running_text_${matchId}`;
}

export function loadRunningTextConfig(matchId: string): RunningTextConfig {
  if (typeof window === "undefined" || !matchId) {
    return normalizeRunningTextConfig(DEFAULT_RUNNING_TEXT_CONFIG);
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(matchId));
    if (!raw) return normalizeRunningTextConfig(DEFAULT_RUNNING_TEXT_CONFIG);
    return normalizeRunningTextConfig(JSON.parse(raw));
  } catch {
    return normalizeRunningTextConfig(DEFAULT_RUNNING_TEXT_CONFIG);
  }
}

export function saveRunningTextConfig(matchId: string, config: RunningTextConfig): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    window.localStorage.setItem(
      getStorageKey(matchId),
      JSON.stringify(normalizeRunningTextConfig(config))
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
