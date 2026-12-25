import type { CustomElementMetadata } from "@/types/database";
import type { PreviewScene, PreviewSceneId } from "@/types/scene";

export const MAX_PREVIEW_SCENES = 3;

export const SCENE_SLOT_META: Record<
  PreviewSceneId,
  { slotIndex: 1 | 2 | 3; shortCode: "S1" | "S2" | "S3"; defaultName: string; accentColor: string }
> = {
  main: {
    slotIndex: 1,
    shortCode: "S1",
    defaultName: "Main Scoreboard",
    accentColor: "#a855f7",
  },
  "scene-2": {
    slotIndex: 2,
    shortCode: "S2",
    defaultName: "Scene 2",
    accentColor: "#0BE6C4",
  },
  "scene-3": {
    slotIndex: 3,
    shortCode: "S3",
    defaultName: "Scene 3",
    accentColor: "#F59E0B",
  },
};

export const DEFAULT_MAIN_SCENE: PreviewScene = {
  id: "main",
  slotIndex: 1,
  name: SCENE_SLOT_META.main.defaultName,
  accentColor: SCENE_SLOT_META.main.accentColor,
  backgroundImageUrl: null,
  isVisible: true,
  isLockedMain: true,
};

const VALID_SCENE_IDS: readonly PreviewSceneId[] = ["main", "scene-2", "scene-3"];

export function isValidPreviewSceneId(value: unknown): value is PreviewSceneId {
  return typeof value === "string" && (VALID_SCENE_IDS as readonly string[]).includes(value);
}

export function getSceneShortCode(sceneId: PreviewSceneId): "S1" | "S2" | "S3" {
  return SCENE_SLOT_META[sceneId].shortCode;
}

export function getElementSceneId(metadata?: CustomElementMetadata | null): PreviewSceneId {
  if (metadata && isValidPreviewSceneId(metadata.sceneId)) {
    return metadata.sceneId;
  }
  return "main";
}

export function createNextPreviewScene(existing: PreviewScene[]): PreviewScene | null {
  if (existing.length >= MAX_PREVIEW_SCENES) return null;
  const usedIds = new Set(existing.map((s) => s.id));

  for (const candidateId of ["scene-2", "scene-3"] as const) {
    if (!usedIds.has(candidateId)) {
      const meta = SCENE_SLOT_META[candidateId];
      return {
        id: candidateId,
        slotIndex: meta.slotIndex,
        name: meta.defaultName,
        accentColor: meta.accentColor,
        backgroundImageUrl: null,
        isVisible: true,
        isLockedMain: false,
      };
    }
  }
  return null;
}

export function normalizePreviewScenes(raw: unknown): PreviewScene[] {
  const byId = new Map<PreviewSceneId, PreviewScene>();
  byId.set("main", { ...DEFAULT_MAIN_SCENE });

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Partial<PreviewScene>;
      if (!isValidPreviewSceneId(rec.id)) continue;
      const meta = SCENE_SLOT_META[rec.id];
      const trimmedName = typeof rec.name === "string" ? rec.name.trim() : "";
      byId.set(rec.id, {
        id: rec.id,
        slotIndex: meta.slotIndex,
        name: rec.id === "main" ? SCENE_SLOT_META.main.defaultName : trimmedName || meta.defaultName,
        accentColor:
          typeof rec.accentColor === "string" && rec.accentColor.startsWith("#")
            ? rec.accentColor
            : meta.accentColor,
        backgroundImageUrl:
          typeof rec.backgroundImageUrl === "string" && rec.backgroundImageUrl.length > 0
            ? rec.backgroundImageUrl
            : null,
        isVisible: typeof rec.isVisible === "boolean" ? rec.isVisible : true,
        isLockedMain: rec.id === "main",
      });
    }
  }

  return VALID_SCENE_IDS.filter((id) => byId.has(id))
    .slice(0, MAX_PREVIEW_SCENES)
    .map((id) => byId.get(id)!);
}

export function getObsSceneUrl(origin: string, obsToken: string, sceneId: PreviewSceneId): string {
  const baseOrigin = origin.replace(/\/+$/, "");
  const baseUrl = `${baseOrigin}/obs/${obsToken}`;
  return sceneId === "main" ? baseUrl : `${baseUrl}?scene=${sceneId}`;
}

export function getObsTickerUrl(origin: string, obsToken: string): string {
  const baseOrigin = origin.replace(/\/+$/, "");
  return `${baseOrigin}/obs/ticker/${obsToken}`;
}

export function getObsMomentUrl(origin: string, obsToken: string): string {
  const baseOrigin = origin.replace(/\/+$/, "");
  return `${baseOrigin}/obs/moment/${obsToken}`;
}

function getStorageKey(matchId: string): string {
  return `velazta_preview_scenes_${matchId}`;
}

export function loadPreviewScenes(matchId: string): PreviewScene[] {
  if (typeof window === "undefined" || !matchId) return [{ ...DEFAULT_MAIN_SCENE }];
  try {
    const raw = window.localStorage.getItem(getStorageKey(matchId));
    if (!raw) return [{ ...DEFAULT_MAIN_SCENE }];
    return normalizePreviewScenes(JSON.parse(raw));
  } catch {
    return [{ ...DEFAULT_MAIN_SCENE }];
  }
}

export function savePreviewScenes(matchId: string, scenes: PreviewScene[]): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    window.localStorage.setItem(getStorageKey(matchId), JSON.stringify(normalizePreviewScenes(scenes)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
