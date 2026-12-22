import { create } from "zustand";
import type { CustomElementMetadata, CustomElementType } from "@/types/database";
import type { AnimationConfig } from "@/types/animation";
import type { DeleteSceneStrategy, PreviewScene, PreviewSceneId } from "@/types/scene";
import { DEFAULT_ANIMATION_CONFIG, normalizeAnimationConfig } from "@/lib/animationHelpers";
import {
  DEFAULT_MAIN_SCENE,
  createNextPreviewScene,
  getElementSceneId,
  normalizePreviewScenes,
} from "@/lib/sceneHelpers";
import {
  clampCounterValue,
  generateUUID,
  parseCounterValue,
} from "@/lib/scoreboardHelpers";

export interface TeamState {
  id?: string;
  name: string;
  score: number;
  nameColor: string;
  scoreColor: string;
}

export interface ElementPositionState {
  id?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  align: "left" | "center" | "right" | "justify";
  isLocked?: boolean;
}

export interface LayoutConfigState {
  id?: string;
  name: string;
  backgroundImageUrl: string | null;
  nameFontFamily: string;
  nameCustomFontUrl: string | null;
  scoreFontFamily: string;
  scoreCustomFontUrl: string | null;
  teamNameSize: number;
  scoreSize: number;
}

export interface CustomElementState {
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
  align: "left" | "center" | "right" | "justify";
  rotation?: number;
  isLocked?: boolean;
  metadata?: CustomElementMetadata;
}

export interface ScoreboardStore {
  matchId: string | null;
  obsToken: string | null;
  status: "live" | "finished" | "paused";
  team1: TeamState;
  team2: TeamState;
  layout: LayoutConfigState;
  elements: {
    team1_name: ElementPositionState;
    team1_score: ElementPositionState;
    team2_name: ElementPositionState;
    team2_score: ElementPositionState;
  };
  customElements: CustomElementState[];
  animationConfig: AnimationConfig;
  scenes: PreviewScene[];
  activeSceneId: PreviewSceneId;
  isLoading: boolean;
  isSaving: boolean;
  lastSavedAt: Date | null;

  setMatchId: (id: string, obsToken: string) => void;
  setMatchStatus: (status: "live" | "finished" | "paused") => void;
  setActiveSceneId: (sceneId: PreviewSceneId) => void;
  setScenes: (scenes: PreviewScene[]) => void;
  addPreviewScene: () => PreviewScene | null;
  renamePreviewScene: (sceneId: PreviewSceneId, name: string) => void;
  deletePreviewScene: (sceneId: PreviewSceneId, strategy: DeleteSceneStrategy) => void;
  setSceneBackgroundImageUrl: (sceneId: PreviewSceneId, url: string | null) => void;
  setSceneVisibility: (sceneId: PreviewSceneId, visible: boolean) => void;
  toggleSceneVisibility: (sceneId: PreviewSceneId) => boolean;
  setElementSceneId: (elementId: string, sceneId: PreviewSceneId) => void;
  setTeam1Name: (name: string) => void;
  setTeam1Score: (score: number) => void;
  setTeam2Name: (name: string) => void;
  setTeam2Score: (score: number) => void;
  swapTeams: () => void;
  resetScores: () => void;
  resetToDefault: () => void;
  setBackgroundImageUrl: (url: string | null) => void;
  setNameFont: (fontFamily: string, customFontUrl: string | null) => void;
  setScoreFont: (fontFamily: string, customFontUrl: string | null) => void;
  setTeamNameSize: (size: number) => void;
  setScoreSize: (size: number) => void;
  setTeamColor: (teamSlot: "team1" | "team2", type: "name" | "score", color: string) => void;
  isElementsVisible: boolean;
  setIsElementsVisible: (visible: boolean) => void;
  toggleElementsVisible: () => void;
  setElementPosition: (
    key: "team1_name" | "team1_score" | "team2_name" | "team2_score",
    pos: Partial<ElementPositionState>
  ) => void;
  
  // Custom Elements & Dynamic Scoring actions
  addCustomElement: (
    type: "text" | "image",
    options?: { label?: string; content?: string; sceneId?: PreviewSceneId }
  ) => string;
  addCounterElement: (options?: {
    label?: string;
    min?: number;
    max?: number | null;
    showLabel?: boolean;
    accentColor?: string;
    sceneId?: PreviewSceneId;
  }) => string;
  addExtraTeam: (options?: {
    name?: string;
    accentColor?: string;
    sceneId?: PreviewSceneId;
  }) => string;
  stepCounterElement: (id: string, delta: number) => void;
  setCounterElementValue: (id: string, value: number) => void;
  updateCustomElement: (id: string, pos: Partial<CustomElementState>) => void;
  batchUpdateCustomElements: (
    ids: string[],
    patch:
      | Partial<CustomElementState>
      | ((el: CustomElementState) => Partial<CustomElementState>)
  ) => void;
  deleteCustomElement: (id: string) => void;
  deleteExtraTeam: (groupId: string) => void;
  setCustomElements: (elements: CustomElementState[]) => void;
  setAnimationConfig: (patch: Partial<AnimationConfig>) => void;

  hydrateFromDatabase: (data: {
    matchId: string;
    obsToken: string;
    status?: string;
    team1: TeamState;
    team2: TeamState;
    layout: LayoutConfigState;
    elements: ScoreboardStore["elements"];
    customElements?: CustomElementState[];
  }) => void;
  setSavingStatus: (isSaving: boolean) => void;
}

const initialElements: ScoreboardStore["elements"] = {
  team1_name: { x: 300, y: 150, width: 300, height: 60, align: "center", isLocked: false },
  team1_score: { x: 650, y: 150, width: 120, height: 60, align: "center", isLocked: false },
  team2_name: { x: 1320, y: 150, width: 300, height: 60, align: "center", isLocked: false },
  team2_score: { x: 1150, y: 150, width: 120, height: 60, align: "center", isLocked: false },
};

export const useScoreboardStore = create<ScoreboardStore>((set) => ({
  matchId: null,
  obsToken: "match-tqq02a",
  status: "live",
  isElementsVisible: true,
  team1: { name: "SADNESS", score: 0, nameColor: "#ffffff", scoreColor: "#ffffff" },
  team2: { name: "NBA", score: 0, nameColor: "#ffffff", scoreColor: "#ffffff" },
  layout: {
    name: "Default Esports Layout",
    backgroundImageUrl: null,
    nameFontFamily: "Montserrat",
    nameCustomFontUrl: null,
    scoreFontFamily: "Bebas Neue",
    scoreCustomFontUrl: null,
    teamNameSize: 90,
    scoreSize: 90,
  },
  elements: initialElements,
  customElements: [],
  animationConfig: { ...DEFAULT_ANIMATION_CONFIG },
  scenes: [{ ...DEFAULT_MAIN_SCENE }],
  activeSceneId: "main",
  isLoading: false,
  isSaving: false,
  lastSavedAt: null,

  setMatchId: (id, obsToken) => set({ matchId: id, obsToken }),
  setMatchStatus: (status) => set({ status }),
  setActiveSceneId: (sceneId) =>
    set((state) => ({
      activeSceneId: state.scenes.some((s) => s.id === sceneId) ? sceneId : "main",
    })),
  setScenes: (rawScenes) =>
    set((state) => {
      const normalized = normalizePreviewScenes(rawScenes);
      const mainScene = normalized.find((s) => s.id === "main") ?? DEFAULT_MAIN_SCENE;
      const activeStillExists = normalized.some((s) => s.id === state.activeSceneId);
      return {
        scenes: normalized,
        activeSceneId: activeStillExists ? state.activeSceneId : "main",
        isElementsVisible: mainScene.isVisible,
      };
    }),
  addPreviewScene: () => {
    let created: PreviewScene | null = null;
    set((state) => {
      const next = createNextPreviewScene(state.scenes);
      if (!next) return state;
      created = next;
      return {
        scenes: normalizePreviewScenes([...state.scenes, next]),
        activeSceneId: next.id,
      };
    });
    return created;
  },
  renamePreviewScene: (sceneId, name) =>
    set((state) => {
      if (sceneId === "main") return state;
      const trimmed = name.trim();
      if (!trimmed) return state;
      return {
        scenes: state.scenes.map((s) => (s.id === sceneId ? { ...s, name: trimmed } : s)),
      };
    }),
  deletePreviewScene: (sceneId, strategy) =>
    set((state) => {
      if (sceneId === "main") return state;
      const remainingScenes = state.scenes.filter((s) => s.id !== sceneId);
      let nextCustom = state.customElements;

      if (strategy === "delete-elements") {
        const toDelete = state.customElements.filter(
          (el) => getElementSceneId(el.metadata) === sceneId
        );
        if (state.matchId && toDelete.length > 0) {
          import("@/lib/supabase/dbUpdates")
            .then((m) =>
              Promise.all(toDelete.map((el) => m.deleteCustomElementDb(el.id)))
            )
            .catch((err) => console.error("[ScoreboardStore] deletePreviewScene DB cleanup error:", err));
        }
        nextCustom = state.customElements.filter(
          (el) => getElementSceneId(el.metadata) !== sceneId
        );
      } else {
        nextCustom = state.customElements.map((el) =>
          getElementSceneId(el.metadata) === sceneId
            ? { ...el, metadata: { ...el.metadata, sceneId: "main" } }
            : el
        );
      }

      return {
        scenes: remainingScenes,
        activeSceneId: state.activeSceneId === sceneId ? "main" : state.activeSceneId,
        customElements: nextCustom,
      };
    }),
  setSceneBackgroundImageUrl: (sceneId, url) =>
    set((state) => ({
      scenes: state.scenes.map((s) =>
        s.id === sceneId ? { ...s, backgroundImageUrl: url } : s
      ),
      layout: sceneId === "main" ? { ...state.layout, backgroundImageUrl: url } : state.layout,
    })),
  setSceneVisibility: (sceneId, visible) =>
    set((state) => ({
      scenes: state.scenes.map((s) => (s.id === sceneId ? { ...s, isVisible: visible } : s)),
      isElementsVisible: sceneId === "main" ? visible : state.isElementsVisible,
    })),
  toggleSceneVisibility: (sceneId) => {
    let nextVisible = true;
    set((state) => {
      const target = state.scenes.find((s) => s.id === sceneId);
      nextVisible = target ? !target.isVisible : true;
      return {
        scenes: state.scenes.map((s) =>
          s.id === sceneId ? { ...s, isVisible: nextVisible } : s
        ),
        isElementsVisible: sceneId === "main" ? nextVisible : state.isElementsVisible,
      };
    });
    return nextVisible;
  },
  setElementSceneId: (elementId, sceneId) =>
    set((state) => {
      if (!state.scenes.some((s) => s.id === sceneId)) return state;
      const target = state.customElements.find((el) => el.id === elementId);
      if (!target) return state;

      const pairedGroupId =
        (target.type === "extra_team_name" || target.type === "extra_team_score") &&
        target.metadata?.groupId
          ? target.metadata.groupId
          : null;

      return {
        customElements: state.customElements.map((el) => {
          const shouldMove = pairedGroupId
            ? el.metadata?.groupId === pairedGroupId
            : el.id === elementId;
          if (!shouldMove) return el;
          return {
            ...el,
            metadata: {
              ...el.metadata,
              sceneId,
            },
          };
        }),
      };
    }),
  setIsElementsVisible: (isElementsVisible) =>
    set((state) => ({
      isElementsVisible,
      scenes: state.scenes.map((s) =>
        s.id === "main" ? { ...s, isVisible: isElementsVisible } : s
      ),
    })),
  toggleElementsVisible: () =>
    set((state) => {
      const next = !state.isElementsVisible;
      return {
        isElementsVisible: next,
        scenes: state.scenes.map((s) => (s.id === "main" ? { ...s, isVisible: next } : s)),
      };
    }),
  setTeam1Name: (name) => set((state) => ({ team1: { ...state.team1, name } })),
  setTeam1Score: (score) => set((state) => ({ team1: { ...state.team1, score: Math.max(0, score) } })),
  setTeam2Name: (name) => set((state) => ({ team2: { ...state.team2, name } })),
  setTeam2Score: (score) => set((state) => ({ team2: { ...state.team2, score: Math.max(0, score) } })),
  swapTeams: () =>
    set((state) => ({
      team1: { ...state.team2, id: state.team1.id },
      team2: { ...state.team1, id: state.team2.id },
    })),
  resetScores: () =>
    set((state) => ({
      team1: { ...state.team1, score: 0 },
      team2: { ...state.team2, score: 0 },
      customElements: state.customElements.map((el) => {
        if (el.type === "extra_team_score") {
          return { ...el, content: "0" };
        }
        if (el.type === "counter") {
          const resetVal = clampCounterValue(el.metadata?.min ?? 0, el.metadata?.min ?? 0, el.metadata?.max ?? null);
          return { ...el, content: String(resetVal) };
        }
        return el;
      }),
    })),
  resetToDefault: () =>
    set((state) => ({
      isElementsVisible: true,
      team1: {
        ...state.team1,
        name: "TEAM 1",
        score: 0,
        nameColor: "#ffffff",
        scoreColor: "#ffffff",
      },
      team2: {
        ...state.team2,
        name: "TEAM 2",
        score: 0,
        nameColor: "#ffffff",
        scoreColor: "#ffffff",
      },
      layout: {
        ...state.layout,
        name: "Default Esports Layout",
        backgroundImageUrl: null,
        nameFontFamily: "Montserrat",
        nameCustomFontUrl: null,
        scoreFontFamily: "Bebas Neue",
        scoreCustomFontUrl: null,
        teamNameSize: 90,
        scoreSize: 90,
      },
      elements: {
        team1_name: { ...initialElements.team1_name, id: state.elements.team1_name.id },
        team1_score: { ...initialElements.team1_score, id: state.elements.team1_score.id },
        team2_name: { ...initialElements.team2_name, id: state.elements.team2_name.id },
        team2_score: { ...initialElements.team2_score, id: state.elements.team2_score.id },
      },
      scenes: state.scenes.map((s) =>
        s.id === "main" ? { ...s, backgroundImageUrl: null, isVisible: true } : s
      ),
      // Note: customElements, extra scenes (S2/S3), timer & running text remain untouched by resetToDefault
    })),
  setBackgroundImageUrl: (backgroundImageUrl) =>
    set((state) => ({
      layout: { ...state.layout, backgroundImageUrl },
      scenes: state.scenes.map((s) =>
        s.id === "main" ? { ...s, backgroundImageUrl } : s
      ),
    })),
  setNameFont: (fontFamily, customFontUrl) => set((state) => ({ layout: { ...state.layout, nameFontFamily: fontFamily, nameCustomFontUrl: customFontUrl } })),
  setScoreFont: (fontFamily, customFontUrl) => set((state) => ({ layout: { ...state.layout, scoreFontFamily: fontFamily, scoreCustomFontUrl: customFontUrl } })),
  setTeamNameSize: (teamNameSize) => set((state) => ({ layout: { ...state.layout, teamNameSize } })),
  setScoreSize: (scoreSize) => set((state) => ({ layout: { ...state.layout, scoreSize } })),
  setTeamColor: (teamSlot, type, color) =>
    set((state) => {
      const key = type === "name" ? "nameColor" : "scoreColor";
      return { [teamSlot]: { ...state[teamSlot], [key]: color } };
    }),
  setElementPosition: (key, pos) =>
    set((state) => ({
      elements: {
        ...state.elements,
        [key]: { ...state.elements[key], ...pos },
      },
    })),

  // Custom elements & dynamic scoring actions
  addCustomElement: (type, options) => {
    const id = generateUUID();
    set((state) => {
      const targetSceneId = options?.sceneId ?? state.activeSceneId ?? "main";
      const sameTypeCount = state.customElements.filter((el) => el.type === type).length;
      const newEl: CustomElementState = {
        id,
        type,
        content: options?.content ?? (type === "text" ? "TEXT DEFAULT" : ""),
        fontFamily: "Montserrat",
        fontSize: 40,
        color: "#ffffff",
        x: 300,
        y: 300 + sameTypeCount * 60,
        width: 300,
        height: 60,
        align: "center",
        isLocked: false,
        metadata:
          type === "text"
            ? {
                label: options?.label || `Custom Text ${sameTypeCount + 1}`,
                accentColor: "#38bdf8",
                sceneId: targetSceneId,
              }
            : {
                label: options?.label || `Image ${sameTypeCount + 1}`,
                accentColor: "#eab308",
                sceneId: targetSceneId,
              },
      };
      return { customElements: [...state.customElements, newEl] };
    });
    return id;
  },

  addCounterElement: (options) => {
    const id = generateUUID();
    const min = options?.min ?? 0;
    const max = options?.max ?? null;
    const initialVal = clampCounterValue(min, min, max);
    set((state) => {
      const targetSceneId = options?.sceneId ?? state.activeSceneId ?? "main";
      const existingCounters = state.customElements.filter((el) => el.type === "counter").length;
      const newEl: CustomElementState = {
        id,
        type: "counter",
        content: String(initialVal),
        fontFamily: state.layout.scoreFontFamily || "Bebas Neue",
        customFontUrl: state.layout.scoreCustomFontUrl ?? null,
        fontSize: 70,
        color: "#ffffff",
        x: 900,
        y: 260 + existingCounters * 80,
        width: 160,
        height: 70,
        align: "center",
        rotation: 0,
        isLocked: false,
        metadata: {
          label: options?.label || `Counter ${existingCounters + 1}`,
          min,
          max,
          showLabel: options?.showLabel ?? false,
          accentColor: options?.accentColor || "#06b6d4",
          sceneId: targetSceneId,
        },
      };
      return { customElements: [...state.customElements, newEl] };
    });
    return id;
  },

  addExtraTeam: (options) => {
    const groupId = generateUUID();
    const nameId = generateUUID();
    const scoreId = generateUUID();
    set((state) => {
      const targetSceneId = options?.sceneId ?? state.activeSceneId ?? "main";
      const existingGroups = new Set(
        state.customElements
          .filter((el) => el.type === "extra_team_name" && el.metadata?.groupId)
          .map((el) => el.metadata!.groupId!)
      );
      const teamNumber = existingGroups.size + 3;
      const teamLabel = `Team ${teamNumber}`;
      const teamName = options?.name || `TEAM ${teamNumber}`;
      const accentColor = options?.accentColor || "#10b981";
      const offsetY = 260 + existingGroups.size * 90;

      const nameEl: CustomElementState = {
        id: nameId,
        type: "extra_team_name",
        content: teamName,
        fontFamily: state.layout.nameFontFamily || "Montserrat",
        customFontUrl: state.layout.nameCustomFontUrl ?? null,
        fontSize: state.layout.teamNameSize || 70,
        color: "#ffffff",
        x: 300,
        y: offsetY,
        width: 300,
        height: 60,
        align: "center",
        rotation: 0,
        isLocked: false,
        metadata: {
          label: teamLabel,
          groupId,
          accentColor,
          sceneId: targetSceneId,
        },
      };

      const scoreEl: CustomElementState = {
        id: scoreId,
        type: "extra_team_score",
        content: "0",
        fontFamily: state.layout.scoreFontFamily || "Bebas Neue",
        customFontUrl: state.layout.scoreCustomFontUrl ?? null,
        fontSize: state.layout.scoreSize || 70,
        color: "#ffffff",
        x: 650,
        y: offsetY,
        width: 120,
        height: 60,
        align: "center",
        rotation: 0,
        isLocked: false,
        metadata: {
          label: teamLabel,
          groupId,
          accentColor,
          sceneId: targetSceneId,
          min: 0,
          max: null,
        },
      };

      return { customElements: [...state.customElements, nameEl, scoreEl] };
    });
    return groupId;
  },

  stepCounterElement: (id, delta) =>
    set((state) => ({
      customElements: state.customElements.map((el) => {
        if (el.id !== id) return el;
        const min = el.metadata?.min ?? 0;
        const max = el.metadata?.max ?? null;
        const current = parseCounterValue(el.content, min, max);
        const next = clampCounterValue(current + delta, min, max);
        return { ...el, content: String(next) };
      }),
    })),

  setCounterElementValue: (id, value) =>
    set((state) => ({
      customElements: state.customElements.map((el) => {
        if (el.id !== id) return el;
        const min = el.metadata?.min ?? 0;
        const max = el.metadata?.max ?? null;
        const next = clampCounterValue(value, min, max);
        return { ...el, content: String(next) };
      }),
    })),

  updateCustomElement: (id, pos) =>
    set((state) => ({
      customElements: state.customElements.map((el) => (el.id === id ? { ...el, ...pos } : el)),
    })),

  batchUpdateCustomElements: (ids, patch) =>
    set((state) => {
      if (ids.length === 0) return state;
      const targetIds = new Set(ids);
      return {
        customElements: state.customElements.map((el) => {
          if (!targetIds.has(el.id)) return el;
          const nextPatch = typeof patch === "function" ? patch(el) : patch;
          return { ...el, ...nextPatch };
        }),
      };
    }),

  deleteCustomElement: (id) =>
    set((state) => {
      if (state.matchId) {
        import("@/lib/supabase/dbUpdates").then((m) => m.deleteCustomElementDb(id));
      }
      return {
        customElements: state.customElements.filter((el) => el.id !== id),
      };
    }),

  deleteExtraTeam: (groupId) =>
    set((state) => {
      const toDelete = state.customElements.filter((el) => el.metadata?.groupId === groupId);
      if (state.matchId && toDelete.length > 0) {
        import("@/lib/supabase/dbUpdates").then((m) =>
          Promise.all(toDelete.map((el) => m.deleteCustomElementDb(el.id)))
        );
      }
      return {
        customElements: state.customElements.filter((el) => el.metadata?.groupId !== groupId),
      };
    }),

  setCustomElements: (customElements) => set({ customElements }),

  setAnimationConfig: (patch) =>
    set((state) => ({
      animationConfig: normalizeAnimationConfig({
        ...state.animationConfig,
        ...patch,
      }),
    })),

  hydrateFromDatabase: (data) =>
    set((state) => ({
      matchId: data.matchId,
      obsToken: data.obsToken,
      status: (data.status as ScoreboardStore["status"]) ?? "live",
      team1: data.team1,
      team2: data.team2,
      layout: data.layout,
      elements: data.elements,
      customElements: data.customElements ?? [],
      scenes: state.scenes.map((s) =>
        s.id === "main"
          ? { ...s, backgroundImageUrl: data.layout.backgroundImageUrl }
          : s
      ),
      isLoading: false,
    })),
  setSavingStatus: (isSaving) => set({ isSaving, lastSavedAt: isSaving ? null : new Date() }),
}));