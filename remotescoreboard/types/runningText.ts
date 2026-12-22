import type { PreviewSceneId } from "./scene";

export type RunningTextDisplayMode =
  | "regular"
  | "glow"
  | "led-matrix"
  | "industrial-tape"
  | "glass-pill"
  | "outline";

export type RunningTextDirection = "left" | "right" | "ping-pong" | "vertical-up";

export type RunningTextDockPosition = "top" | "center" | "bottom";

export interface RunningTextMessageItem {
  id: string;
  text: string;
  enabled: boolean;
}

export interface RunningTextDisplayModeMeta {
  id: RunningTextDisplayMode;
  name: string;
  tag: string;
  description: string;
}

export interface RunningTextConfig {
  enabled: boolean;
  isVisible: boolean;
  isPlaying: boolean;
  pinnedSceneId: PreviewSceneId | null;
  dockPosition: RunningTextDockPosition;
  pinnedX: number;
  pinnedY: number;
  pinnedWidth: number;

  messages: RunningTextMessageItem[];
  separator: string;
  showPrefixBadge: boolean;
  prefixBadgeText: string;
  prefixBadgeColor: string;

  displayMode: RunningTextDisplayMode;

  direction: RunningTextDirection;
  speedPxPerSec: number;
  loopGapPx: number;
  edgeFade: boolean;

  textColor: string;
  transparentBg: boolean;
  bgColor: string;
  bgOpacity: number;
  showBorder: boolean;
  borderColor: string;
  borderOpacity: number;
  borderRadius: number;
  paddingY: number;
  fontFamily: string;
  customFontUrl: string | null;
  fontSize: number;
  letterSpacingEm: number;
  uppercase: boolean;
}

export interface RunningTextFlashPayload {
  id: string;
  text: string;
  durationMs: number;
  expiresAt: number;
}
