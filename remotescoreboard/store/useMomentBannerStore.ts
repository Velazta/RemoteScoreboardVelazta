import { create } from "zustand";
import type { PreviewSceneId } from "@/types/scene";
import type {
  MomentBannerConfig,
  MomentPlayerPreset,
  MomentTemplateId,
  MomentTemplateProps,
  MomentTriggerPayload,
} from "@/types/momentBanner";
import {
  DEFAULT_MOMENT_BANNER_CONFIG,
  DEFAULT_TEMPLATE_PROPS,
  MAX_MOMENT_QUEUE,
  normalizeMomentBannerConfig,
  normalizeTemplateProps,
} from "@/lib/momentBannerHelpers";
import { generateUUID } from "@/lib/scoreboardHelpers";

export interface MomentBannerStore {
  config: MomentBannerConfig;
  activeTrigger: MomentTriggerPayload | null;
  triggerQueue: MomentTriggerPayload[];
  lastEmittedTrigger: MomentTriggerPayload | null;
  stopSignalNonce: number;
  hasHydratedState: boolean;

  updateConfig: (patch: Partial<MomentBannerConfig>) => void;
  setConfig: (config: MomentBannerConfig) => void;
  setActiveTemplateId: (templateId: MomentTemplateId) => void;
  updateTemplateProps: (templateId: MomentTemplateId, patch: Partial<MomentTemplateProps>) => void;
  resetTemplateProps: (templateId: MomentTemplateId) => void;
  addSavedPlayer: (preset: Omit<MomentPlayerPreset, "id">) => void;
  removeSavedPlayer: (id: string) => void;
  applySavedPlayer: (id: string) => void;
  triggerMoment: (templateId?: MomentTemplateId) => MomentTriggerPayload;
  enqueueReceivedTrigger: (payload: MomentTriggerPayload) => void;
  advanceTriggerQueue: (completedTriggerId?: string) => void;
  stopMoment: () => void;
  clearPlaybackOnly: () => void;
  unpinDeletedScene: (sceneId: PreviewSceneId) => void;
  disableModule: () => void;
}

export const useMomentBannerStore = create<MomentBannerStore>((set, get) => ({
  config: normalizeMomentBannerConfig(DEFAULT_MOMENT_BANNER_CONFIG),
  activeTrigger: null,
  triggerQueue: [],
  lastEmittedTrigger: null,
  stopSignalNonce: 0,
  hasHydratedState: false,

  updateConfig: (patch) =>
    set((state) => ({
      config: normalizeMomentBannerConfig({
        ...state.config,
        ...patch,
      }),
      hasHydratedState: true,
    })),

  setConfig: (config) =>
    set({
      config: normalizeMomentBannerConfig(config),
      hasHydratedState: true,
    }),

  setActiveTemplateId: (templateId) =>
    set((state) => ({
      config: normalizeMomentBannerConfig({
        ...state.config,
        activeTemplateId: templateId,
      }),
      hasHydratedState: true,
    })),

  updateTemplateProps: (templateId, patch) =>
    set((state) => ({
      config: {
        ...state.config,
        templates: {
          ...state.config.templates,
          [templateId]: normalizeTemplateProps(templateId, {
            ...state.config.templates[templateId],
            ...patch,
          }),
        },
      },
      hasHydratedState: true,
    })),

  resetTemplateProps: (templateId) =>
    set((state) => ({
      config: {
        ...state.config,
        templates: {
          ...state.config.templates,
          [templateId]: { ...DEFAULT_TEMPLATE_PROPS[templateId] },
        },
      },
      hasHydratedState: true,
    })),

  addSavedPlayer: (preset) =>
    set((state) => {
      const trimmedName = preset.name.trim();
      if (!trimmedName) return state;
      const next: MomentPlayerPreset = {
        id: generateUUID(),
        name: trimmedName.slice(0, 32),
        subLabel: preset.subLabel.trim().slice(0, 48),
        avatarSrc: preset.avatarSrc.trim() || "/remotion/player.png",
        avatarScale: preset.avatarScale,
        avatarOffsetX: preset.avatarOffsetX,
        avatarOffsetY: preset.avatarOffsetY,
        avatarRotation: preset.avatarRotation,
      };
      return {
        config: {
          ...state.config,
          savedPlayers: [...state.config.savedPlayers.slice(-23), next],
        },
        hasHydratedState: true,
      };
    }),

  removeSavedPlayer: (id) =>
    set((state) => ({
      config: {
        ...state.config,
        savedPlayers: state.config.savedPlayers.filter((p) => p.id !== id),
      },
      hasHydratedState: true,
    })),

  applySavedPlayer: (id) =>
    set((state) => {
      const target = state.config.savedPlayers.find((p) => p.id === id);
      if (!target) return state;
      const tid = state.config.activeTemplateId;
      return {
        config: {
          ...state.config,
          templates: {
            ...state.config.templates,
            [tid]: normalizeTemplateProps(tid, {
              ...state.config.templates[tid],
              playerName: target.name,
              subLabel: target.subLabel || state.config.templates[tid].subLabel,
              playerAvatarSrc: target.avatarSrc,
              playerAvatarScale: target.avatarScale,
              playerAvatarOffsetX: target.avatarOffsetX,
              playerAvatarOffsetY: target.avatarOffsetY,
              playerAvatarRotation: target.avatarRotation,
            }),
          },
        },
        hasHydratedState: true,
      };
    }),

  triggerMoment: (templateId) => {
    const state = get();
    const targetTemplate = templateId ?? state.config.activeTemplateId;
    const payload: MomentTriggerPayload = {
      triggerId: generateUUID(),
      triggeredAt: Date.now(),
      templateId: targetTemplate,
      pinnedSceneId: state.config.pinnedSceneId,
      pinnedX: state.config.pinnedX,
      pinnedY: state.config.pinnedY,
      pinnedWidth: state.config.pinnedWidth,
      lightweightMode: false,
      props: normalizeTemplateProps(targetTemplate, state.config.templates[targetTemplate]),
    };

    set((prev) => {
      if (!prev.activeTrigger) {
        return {
          activeTrigger: payload,
          lastEmittedTrigger: payload,
        };
      }
      const nextQueue = [...prev.triggerQueue, payload].slice(0, MAX_MOMENT_QUEUE);
      return {
        triggerQueue: nextQueue,
        lastEmittedTrigger: payload,
      };
    });

    return payload;
  },

  enqueueReceivedTrigger: (payload) =>
    set((state) => {
      // Deduplicate identical triggerId
      if (
        state.activeTrigger?.triggerId === payload.triggerId ||
        state.triggerQueue.some((t) => t.triggerId === payload.triggerId)
      ) {
        return state;
      }
      if (!state.activeTrigger) {
        return { activeTrigger: payload };
      }
      return {
        triggerQueue: [...state.triggerQueue, payload].slice(0, MAX_MOMENT_QUEUE),
      };
    }),

  advanceTriggerQueue: (completedTriggerId) =>
    set((state) => {
      if (completedTriggerId && state.activeTrigger?.triggerId !== completedTriggerId) {
        return state;
      }
      if (state.triggerQueue.length === 0) {
        return { activeTrigger: null };
      }
      const [next, ...rest] = state.triggerQueue;
      return {
        activeTrigger: next,
        triggerQueue: rest,
      };
    }),

  stopMoment: () =>
    set((state) => ({
      activeTrigger: null,
      triggerQueue: [],
      stopSignalNonce: state.stopSignalNonce + 1,
    })),

  clearPlaybackOnly: () =>
    set({
      activeTrigger: null,
      triggerQueue: [],
    }),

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
        pinnedSceneId: null,
      },
      activeTrigger: null,
      triggerQueue: [],
      stopSignalNonce: state.stopSignalNonce + 1,
    })),
}));
