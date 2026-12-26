"use client";

import { resolveRemotionAsset } from "./resolveRemotionAsset";
import {
  getConcreteWallTextures,
  getDustPuffTexture,
  getShockwaveRingTexture,
  getTaperedStreakTexture,
  loadShieldAssets,
} from "./SavingMoment/shieldTextures";
import { SHIELD_PNG_TILT_FIX_DEG } from "./SavingMoment/constants";
import { getSkullTextureBundle } from "./KillerClutch4K/skullTextures";
import {
  getEmberSpriteTexture,
  getInkFleckTexture,
  getKatanaTextureBundle,
  getParryShockwaveTexture,
  getParryStarGlintTexture,
} from "./KatanaParry/katanaTextures";
import {
  getBokehRingTexture,
  getDustMoteTexture,
  getFlashlightTextureBundle,
} from "./SenterSaving/flashlightTextures";
import type { MomentBannerConfig, MomentTemplateProps } from "@/types/momentBanner";

const preloadedImages = new Set<string>();
const preloadedVideos = new Set<string>();
let didPrewarm3DTextures = false;
let didPrewarmObsEngine = false;

export function preloadImageUrl(src: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const resolved = resolveRemotionAsset(src, "/remotion/player.png");
  if (!resolved || preloadedImages.has(resolved)) return;
  preloadedImages.add(resolved);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = resolved;
  if (typeof img.decode === "function") {
    void img.decode().catch(() => {
      // Non-fatal decode fallback
    });
  }
}

export function preloadVideoUrl(src: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const resolved = resolveRemotionAsset(src, "/models/butcher_idle_alpha.webm");
  if (!resolved || preloadedVideos.has(resolved)) return;
  preloadedVideos.add(resolved);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.src = resolved;
  video.load();
}

export function prewarmShieldCache(shieldSrc?: string | null): void {
  if (typeof window === "undefined") return;
  const resolved = resolveRemotionAsset(shieldSrc, "/remotion/iron-shield.png");
  void loadShieldAssets(resolved, SHIELD_PNG_TILT_FIX_DEG).catch(() => {
    // Non-fatal prewarm failure
  });
}

/**
 * Stagger-bakes all procedural 3D PBR CanvasTextures while idle so the first
 * live trigger in OBS never stalls the main thread with 1024x1024 pixel loops.
 */
export function prewarmAll3DTextureBundles(): void {
  if (typeof window === "undefined" || didPrewarm3DTextures) return;
  didPrewarm3DTextures = true;

  const tasks: Array<() => void> = [
    () => {
      try {
        getSkullTextureBundle();
      } catch {
        // Non-fatal
      }
    },
    () => {
      try {
        getKatanaTextureBundle();
        getEmberSpriteTexture();
        getInkFleckTexture();
        getParryStarGlintTexture();
        getParryShockwaveTexture();
      } catch {
        // Non-fatal
      }
    },
    () => {
      try {
        getFlashlightTextureBundle();
        getDustMoteTexture();
        getBokehRingTexture();
      } catch {
        // Non-fatal
      }
    },
    () => {
      try {
        prewarmShieldCache("/remotion/iron-shield.png");
        getConcreteWallTextures();
        getDustPuffTexture();
        getShockwaveRingTexture();
        getTaperedStreakTexture();
      } catch {
        // Non-fatal
      }
    },
  ];

  tasks.forEach((task, index) => {
    window.setTimeout(task, 140 + index * 180);
  });
}

/**
 * Eagerly downloads the MomentPlayer + Three.js JS chunk and pre-bakes all 3D
 * textures while OBS sits idle, eliminating first-trigger cold-start stutter.
 */
export function prewarmMomentObsEngine(): void {
  if (typeof window === "undefined" || didPrewarmObsEngine) return;
  didPrewarmObsEngine = true;

  preloadImageUrl("/remotion/player.png");
  void import("./MomentPlayer").catch(() => {
    // Non-fatal dynamic prefetch
  });
  prewarmAll3DTextureBundles();
}

export function preloadMomentTemplateAssets(
  props: Partial<MomentTemplateProps>,
  options?: { includeShield?: boolean; includeKillerVideo?: boolean }
): void {
  if (props.playerAvatarSrc) {
    if (/\.(webm|mp4|mov)(\?.*)?$/i.test(props.playerAvatarSrc)) {
      preloadVideoUrl(props.playerAvatarSrc);
    } else {
      preloadImageUrl(props.playerAvatarSrc);
    }
  }
  if (options?.includeKillerVideo && props.killerVideoSrc) {
    preloadVideoUrl(props.killerVideoSrc);
  }
  if (options?.includeShield) {
    prewarmShieldCache(props.shieldSrc);
  }
}

export function preloadMomentConfigAssets(config: MomentBannerConfig): void {
  const activeProps = config.templates[config.activeTemplateId];
  preloadMomentTemplateAssets(activeProps, {
    includeKillerVideo: config.activeTemplateId === "killer-clutch-4k",
    includeShield: !config.lightweightMode,
  });
  for (const p of config.savedPlayers) {
    preloadImageUrl(p.avatarSrc);
  }
}
