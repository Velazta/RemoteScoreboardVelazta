import { create } from "zustand";
import type { PreviewSceneId } from "@/types/scene";
import type {
  RunningTextConfig,
  RunningTextFlashPayload,
  RunningTextMessageItem,
} from "@/types/runningText";
import {
  DEFAULT_RUNNING_TEXT_CONFIG,
  normalizeRunningTextConfig,
} from "@/lib/runningTextHelpers";
import { generateUUID } from "@/lib/scoreboardHelpers";

export interface RunningTextStore {
  config: RunningTextConfig;
  flashMessage: RunningTextFlashPayload | null;
  hasHydratedState: boolean;

  updateConfig: (patch: Partial<RunningTextConfig>) => void;
  setConfig: (config: RunningTextConfig) => void;
  addMessage: (text?: string) => void;
  updateMessage: (id: string, patch: Partial<RunningTextMessageItem>) => void;
  removeMessage: (id: string) => void;
  triggerFlash: (text: string, durationMs?: number) => RunningTextFlashPayload;
  setFlashMessage: (payload: RunningTextFlashPayload | null) => void;
  clearFlash: () => void;
  unpinDeletedScene: (sceneId: PreviewSceneId) => void;
  disableModule: () => void;
}

export const useRunningTextStore = create<RunningTextStore>((set) => ({
  config: normalizeRunningTextConfig(DEFAULT_RUNNING_TEXT_CONFIG),
  flashMessage: null,
  hasHydratedState: false,

  updateConfig: (patch) =>
    set((state) => ({
      config: normalizeRunningTextConfig({
        ...state.config,
        ...patch,
      }),
      hasHydratedState: true,
    })),

  setConfig: (config) =>
    set({
      config: normalizeRunningTextConfig(config),
      hasHydratedState: true,
    }),

  addMessage: (text = "NEW BROADCAST ANNOUNCEMENT") =>
    set((state) => ({
      config: {
        ...state.config,
        messages: [
          ...state.config.messages,
          { id: generateUUID(), text, enabled: true },
        ],
      },
      hasHydratedState: true,
    })),

  updateMessage: (id, patch) =>
    set((state) => ({
      config: {
        ...state.config,
        messages: state.config.messages.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      },
      hasHydratedState: true,
    })),

  removeMessage: (id) =>
    set((state) => {
      if (state.config.messages.length <= 1) return state;
      return {
        config: {
          ...state.config,
          messages: state.config.messages.filter((m) => m.id !== id),
        },
        hasHydratedState: true,
      };
    }),

  triggerFlash: (text, durationMs = 10000) => {
    const safeDuration = Math.max(2000, Math.min(60000, Math.round(durationMs)));
    const payload: RunningTextFlashPayload = {
      id: generateUUID(),
      text: text.trim(),
      durationMs: safeDuration,
      expiresAt: Date.now() + safeDuration,
    };
    set({ flashMessage: payload });
    return payload;
  },

  setFlashMessage: (flashMessage) => set({ flashMessage }),
  clearFlash: () => set({ flashMessage: null }),

  unpinDeletedScene: (sceneId) =>
    set((state) => {
      if (state.config.pinnedSceneId !== sceneId) return state;
      return {
        config: {
          ...state.config,
          pinnedSceneId: null,
        },
      };
    }),

  disableModule: () =>
    set((state) => ({
      config: {
        ...state.config,
        enabled: false,
        isVisible: false,
        pinnedSceneId: null,
      },
      flashMessage: null,
    })),
}));
