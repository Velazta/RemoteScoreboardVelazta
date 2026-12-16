import type { CustomElementState } from "@/store/useScoreboardStore";
import type { BoardRow } from "./panelBoard";

const STYLE_GROUPS_STORAGE_PREFIX = "velazta_style_groups_v1_";

export interface PersistedStyleGroups {
  version: 1;
  rows: BoardRow[];
}

export function isStyleGroupableElement(el: CustomElementState): boolean {
  return (
    el.type === "counter" ||
    el.type === "text" ||
    el.type === "extra_team_name" ||
    el.type === "extra_team_score"
  );
}

export function getSyncStylePatchFromLeader(
  leader: CustomElementState
): Partial<CustomElementState> {
  return {
    fontFamily: leader.fontFamily ?? "Montserrat",
    customFontUrl: leader.customFontUrl ?? null,
    fontSize: leader.fontSize ?? 40,
    color: leader.color ?? "#ffffff",
    rotation: leader.rotation ?? 0,
  };
}

export function getElementDisplayLabel(el: CustomElementState): string {
  if (el.type === "counter") {
    return `${el.metadata?.label || "Counter"} (Counter)`;
  }
  if (el.type === "text") {
    return `${el.metadata?.label || "Custom Text"} (Text)`;
  }
  if (el.type === "extra_team_name") {
    return `${el.metadata?.label || "Extra Team"} Name`;
  }
  if (el.type === "extra_team_score") {
    return `${el.metadata?.label || "Extra Team"} Score`;
  }
  return el.metadata?.label || "Image Overlay";
}

export function getDefaultStyleGroupTitle(elements: CustomElementState[]): string {
  return elements
    .map((el) => {
      if (el.type === "extra_team_name") {
        return `${el.metadata?.label || "Team"} Name`;
      }
      if (el.type === "extra_team_score") {
        return `${el.metadata?.label || "Team"} Score`;
      }
      return el.metadata?.label || (el.type === "counter" ? "Counter" : "Text");
    })
    .join(" + ");
}

export function loadPersistedStyleGroups(matchId: string | null): BoardRow[] {
  if (typeof window === "undefined" || !matchId) return [];
  try {
    const raw = localStorage.getItem(`${STYLE_GROUPS_STORAGE_PREFIX}${matchId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<PersistedStyleGroups>;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.rows)) {
      return parsed.rows;
    }
  } catch {
    // ignore corrupt localStorage
  }
  return [];
}

export function savePersistedStyleGroups(
  matchId: string | null,
  rows: BoardRow[]
): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    const payload: PersistedStyleGroups = { version: 1, rows };
    localStorage.setItem(`${STYLE_GROUPS_STORAGE_PREFIX}${matchId}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}
