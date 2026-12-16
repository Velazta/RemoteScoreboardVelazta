import type { CustomElementMetadata, CustomElementType, TextAlignment } from "@/types/database";

export interface GroupableCustomElement {
  id: string;
  matchId?: string;
  type: CustomElementType;
  content: string;
  fontFamily?: string;
  customFontUrl?: string | null;
  fontSize?: number;
  color?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  align: TextAlignment;
  rotation?: number;
  isLocked?: boolean;
  metadata?: CustomElementMetadata;
}

export interface GroupedExtraTeam<T extends GroupableCustomElement = GroupableCustomElement> {
  groupId: string;
  label: string;
  accentColor: string;
  nameEl: T;
  scoreEl: T;
}

export const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function clampCounterValue(
  raw: string | number,
  min = 0,
  max: number | null = null
): number {
  const safeMin = Number.isFinite(min) ? Math.trunc(min) : 0;
  const parsed = typeof raw === "number" ? raw : Number.parseFloat(String(raw).trim());
  if (!Number.isFinite(parsed)) {
    return safeMin;
  }
  const intVal = Math.trunc(parsed);
  const clampedLow = Math.max(safeMin, intVal);
  if (max !== null && max !== undefined && Number.isFinite(max)) {
    return Math.min(Math.trunc(max), clampedLow);
  }
  return clampedLow;
}

export function parseCounterValue(
  content: string,
  min = 0,
  max: number | null = null
): number {
  return clampCounterValue(content, min, max);
}

export function groupExtraTeams<T extends GroupableCustomElement>(
  elements: T[]
): GroupedExtraTeam<T>[] {
  const groups = new Map<string, { nameEl?: T; scoreEl?: T }>();

  for (const el of elements) {
    if (el.type !== "extra_team_name" && el.type !== "extra_team_score") {
      continue;
    }
    const groupId = el.metadata?.groupId;
    if (!groupId) continue;

    let entry = groups.get(groupId);
    if (!entry) {
      entry = {};
      groups.set(groupId, entry);
    }

    if (el.type === "extra_team_name") {
      entry.nameEl = el;
    } else {
      entry.scoreEl = el;
    }
  }

  const result: GroupedExtraTeam<T>[] = [];
  for (const [groupId, entry] of groups.entries()) {
    if (entry.nameEl && entry.scoreEl) {
      result.push({
        groupId,
        label: entry.nameEl.metadata?.label || entry.scoreEl.metadata?.label || "Extra Team",
        accentColor:
          entry.nameEl.metadata?.accentColor ||
          entry.scoreEl.metadata?.accentColor ||
          "#10b981",
        nameEl: entry.nameEl,
        scoreEl: entry.scoreEl,
      });
    }
  }

  return result;
}
