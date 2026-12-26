"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import {
  Sparkles,
  Play,
  Square,
  Copy,
  Check,
  Trash2,
  UploadCloud,
  Loader2,
  RotateCcw,
  UserPlus,
  X,
  Film,
  Zap,
} from "lucide-react";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import {
  KILLER_VIDEO_PRESETS,
  MOMENT_TEMPLATES,
  getMomentTemplateMeta,
} from "@/lib/momentBannerHelpers";
import { getObsMomentUrl, getSceneShortCode } from "@/lib/sceneHelpers";
import { uploadCustomImage } from "@/lib/supabase/storage";
import { resolveRemotionAsset } from "@/components/remotion/resolveRemotionAsset";
import { prewarmAll3DTextureBundles } from "@/components/remotion/preloadMomentAssets";
import type { PreviewSceneId } from "@/types/scene";
import type { BluePreEntryStyle, OceanTextScrollMode } from "@/types/momentBanner";
import type { MomentPlayerHandle } from "@/components/remotion/MomentPlayer";
import MomentCanvasEditorOverlay from "./MomentCanvasEditorOverlay";

const MomentPlayer = dynamic(() => import("@/components/remotion/MomentPlayer"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#0B0B0E] text-xs font-mono text-zinc-400">
      Loading Remotion Player...
    </div>
  ),
});

const EMPTY_SUBSCRIBE = () => () => {};
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:ring-offset-1 focus-visible:ring-offset-[#161618]";

interface MomentBannerStudioCardProps {
  onRemove?: () => void;
  embedded?: boolean;
}

export default function MomentBannerStudioCard({
  onRemove,
  embedded = false,
}: MomentBannerStudioCardProps) {
  const config = useMomentBannerStore((s) => s.config);
  const activeTrigger = useMomentBannerStore((s) => s.activeTrigger);
  const triggerQueue = useMomentBannerStore((s) => s.triggerQueue);
  const updateConfig = useMomentBannerStore((s) => s.updateConfig);
  const setActiveTemplateId = useMomentBannerStore((s) => s.setActiveTemplateId);
  const updateTemplateProps = useMomentBannerStore((s) => s.updateTemplateProps);
  const resetTemplateProps = useMomentBannerStore((s) => s.resetTemplateProps);
  const addSavedPlayer = useMomentBannerStore((s) => s.addSavedPlayer);
  const removeSavedPlayer = useMomentBannerStore((s) => s.removeSavedPlayer);
  const applySavedPlayer = useMomentBannerStore((s) => s.applySavedPlayer);
  const triggerMoment = useMomentBannerStore((s) => s.triggerMoment);
  const stopMoment = useMomentBannerStore((s) => s.stopMoment);

  const obsToken = useScoreboardStore((s) => s.obsToken);
  const matchId = useScoreboardStore((s) => s.matchId);
  const scenes = useScoreboardStore((s) => s.scenes);

  const origin = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => window.location.origin,
    () => ""
  );

  const playerHandleRef = useRef<MomentPlayerHandle | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  const [previewBackdrop, setPreviewBackdrop] = useState<"dark" | "alpha">("alpha");
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Pre-bake procedural 3D textures while studio is open so local preview starts smooth
  useEffect(() => {
    prewarmAll3DTextureBundles();
  }, []);

  const activeTemplateId = config.activeTemplateId;
  const activeMeta = getMomentTemplateMeta(activeTemplateId);
  const activeProps = config.templates[activeTemplateId];

  const momentUrl =
    origin && obsToken
      ? getObsMomentUrl(origin, obsToken)
      : "https://velazta.live/obs/moment/...";

  const pinnedScene = config.pinnedSceneId
    ? scenes.find((s) => s.id === config.pinnedSceneId) ?? null
    : null;

  const handleCopyUrl = async () => {
    if (!obsToken) return;
    try {
      await navigator.clipboard.writeText(momentUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      console.error("Gagal menyalin link Moment Banner OBS");
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Harap upload file gambar (PNG transparan disarankan, JPG, atau WebP).");
      return;
    }
    setIsUploadingAvatar(true);
    const url = await uploadCustomImage(file, matchId || "moment-avatar");
    setIsUploadingAvatar(false);
    if (url) {
      updateTemplateProps(activeTemplateId, { playerAvatarSrc: url });
      playerHandleRef.current?.seekTo(240);
    } else {
      alert("Gagal meng-upload avatar player ke Supabase Storage.");
    }
  };

  const handleSavePlayerPreset = () => {
    addSavedPlayer({
      name: activeProps.playerName || "PLAYER",
      subLabel: activeProps.subLabel,
      avatarSrc: activeProps.playerAvatarSrc,
      avatarScale: activeProps.playerAvatarScale,
      avatarOffsetX: activeProps.playerAvatarOffsetX,
      avatarOffsetY: activeProps.playerAvatarOffsetY,
      avatarRotation: activeProps.playerAvatarRotation,
    });
  };

  const handleTriggerLive = () => {
    triggerMoment(activeTemplateId);
    playerHandleRef.current?.playFromStart();
  };

  const handleSelectTemplate = (id: typeof activeTemplateId) => {
    setIsPreviewPlaying(false);
    setActiveTemplateId(id);
  };

  return (
    <section
      aria-label="Player Moment Banner Studio"
      className={
        embedded
          ? "relative z-10 flex flex-col w-full"
          : "relative z-10 flex flex-col w-full rounded-[14px] border border-white/10 bg-[#161618]"
      }
    >
      {/* Top Studio Header (hidden when rendered inside collapsible AdvancedFeaturePanel) */}
      {!embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 rounded-t-[13px] bg-[#1C1C20] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h3 className="font-montserrat font-semibold text-sm sm:text-base text-white tracking-wider uppercase">
                Player Moment Banner
              </h3>
              <p className="font-poppins text-xs text-zinc-400">
                1920x1080 alpha moment overlays synced live to OBS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeTrigger ? (
              <span className="px-2.5 py-1.5 rounded-[7px] bg-rose-500/20 border border-rose-500/45 font-mono text-[11px] uppercase text-rose-200">
                Live in OBS{triggerQueue.length > 0 ? ` (+${triggerQueue.length})` : ""}
              </span>
            ) : null}

            <button
              type="button"
              onClick={stopMoment}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-xs font-poppins font-medium text-zinc-200 hover:text-red-200 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerLive}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-montserrat font-bold text-xs uppercase tracking-wider shadow-[0_0_18px_rgba(225,29,72,0.4)] cursor-pointer transition-[background-color,transform] duration-150 ${FOCUS_RING}`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Trigger Live ke OBS</span>
            </button>

            {onRemove ? (
              <button
                type="button"
                onClick={onRemove}
                aria-label="Disable Player Moment Banner module"
                title="Disable Moment Banner"
                className={`p-2 rounded-[8px] bg-[#242428] hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Studio Body — Clean 2-Block Hierarchy */}
      <div className="p-5 sm:p-6 space-y-6 font-poppins">
        {/* 1. TEMPLATE SELECTOR (7 Clean Centered Title-Only Cards) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {MOMENT_TEMPLATES.map((tpl) => {
            const isSel = activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={isSel}
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`min-h-[48px] flex items-center justify-center px-3 py-3 rounded-[10px] border text-center cursor-pointer transition-colors ${
                  isSel
                    ? "bg-rose-500/15 border-rose-400/75 text-white"
                    : "bg-[#202024] hover:bg-[#27272d] border-white/10 text-zinc-300 hover:text-white"
                } ${FOCUS_RING}`}
              >
                <span className="font-montserrat text-xs font-bold uppercase tracking-wide leading-tight">
                  {tpl.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* 2. INTERACTIVE VISUAL PREVIEW + OBS SOURCE */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-zinc-400">
              Drag, scale corners, or rotate{" "}
              <span className="text-zinc-200 font-medium">
                {activeMeta.hasKillerVideo ? "Avatar & Killer" : "Avatar"}
              </span>{" "}
              directly on preview
            </span>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  setPreviewBackdrop((prev) => (prev === "dark" ? "alpha" : "dark"))
                }
                className={`px-2.5 py-1.5 rounded-[7px] bg-[#242428] hover:bg-white/10 border border-white/10 font-mono text-[11px] text-zinc-300 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                {previewBackdrop === "alpha" ? "Alpha Grid" : "Dark BG"}
              </button>

              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="font-mono text-[11px] uppercase">Output:</span>
                <select
                  aria-label="Moment banner OBS output target"
                  value={config.pinnedSceneId ?? "standalone"}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateConfig({
                      pinnedSceneId: val === "standalone" ? null : (val as PreviewSceneId),
                    });
                  }}
                  className={`px-2.5 py-1.5 rounded-[7px] bg-[#242428] border border-white/15 text-xs text-white cursor-pointer ${FOCUS_RING}`}
                >
                  <option value="standalone" className="bg-[#18181c] text-white">
                    Standalone OBS Source
                  </option>
                  {scenes.map((scene) => (
                    <option
                      key={scene.id}
                      value={scene.id}
                      className="bg-[#18181c] text-white"
                    >
                      Pin to {getSceneShortCode(scene.id)} ({scene.name})
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => playerHandleRef.current?.playFromStart()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/45 font-mono text-[11px] text-purple-200 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <Play className="w-3 h-3" aria-hidden="true" />
                <span>Preview Local</span>
              </button>
            </div>
          </div>

          {/* 16:9 Live Remotion Studio Player + Direct On-Canvas Gizmo */}
          <div
            className={`relative w-full aspect-video rounded-[10px] border border-white/10 overflow-hidden ${
              previewBackdrop === "alpha" ? "ticker-checkerboard" : "bg-[#09090C]"
            }`}
          >
            <MomentPlayer
              key={activeTemplateId}
              templateId={activeTemplateId}
              props={activeProps}
              lightweightMode={false}
              mode="studio"
              initialFrame={240}
              onPlayingChange={setIsPreviewPlaying}
              playerHandleRef={playerHandleRef}
            />

            <MomentCanvasEditorOverlay
              templateId={activeTemplateId}
              props={activeProps}
              isPlaying={isPreviewPlaying}
              onUpdate={(patch) => updateTemplateProps(activeTemplateId, patch)}
            />
          </div>

          {/* Standalone OBS Link Copy Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 px-3.5 py-2.5 rounded-[8px] bg-[#242428] border border-white/10 flex items-center justify-between gap-2 min-w-0">
              <span className="font-mono text-xs text-zinc-200 truncate select-all">
                {momentUrl}
              </span>
              <span
                className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] uppercase border ${
                  pinnedScene
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                }`}
              >
                {pinnedScene
                  ? `Pinned to ${getSceneShortCode(pinnedScene.id)}`
                  : "Standalone Active"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyUrl}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#a855f7] hover:bg-[#9333ea] active:scale-95 text-white font-montserrat font-bold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(168,85,247,0.35)] cursor-pointer transition-[color,background-color,transform] duration-150 shrink-0 ${FOCUS_RING}`}
            >
              {copiedUrl ? (
                <Check className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4 animate-icon-swap" aria-hidden="true" />
              )}
              <span>{copiedUrl ? "Copied!" : "Copy Moment Link"}</span>
            </button>
          </div>

          {/* Pinned Canvas Position & Size Bar (mirrors Running Text) */}
          {pinnedScene ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <span className="text-[11px] text-rose-300 font-mono">
                Pinned on {getSceneShortCode(pinnedScene.id)} (1920x1080): drag or resize directly on OBS Preview above
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                  <span>X</span>
                  <input
                    type="number"
                    aria-label="Pinned moment banner X position"
                    min={0}
                    max={1440}
                    value={Math.round(config.pinnedX)}
                    onChange={(e) => updateConfig({ pinnedX: Number(e.target.value) || 0 })}
                    className="w-12 bg-transparent text-white text-right focus:outline-none tabular-nums"
                  />
                </label>
                <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                  <span>Y</span>
                  <input
                    type="number"
                    aria-label="Pinned moment banner Y position"
                    min={0}
                    max={810}
                    value={Math.round(config.pinnedY)}
                    onChange={(e) => updateConfig({ pinnedY: Number(e.target.value) || 0 })}
                    className="w-12 bg-transparent text-white text-right focus:outline-none tabular-nums"
                  />
                </label>
                <label className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-400">
                  <span>W</span>
                  <input
                    type="number"
                    aria-label="Pinned moment banner width"
                    min={480}
                    max={1920}
                    value={Math.round(config.pinnedWidth)}
                    onChange={(e) => updateConfig({ pinnedWidth: Number(e.target.value) || 480 })}
                    className="w-14 bg-transparent text-white text-right focus:outline-none tabular-nums"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => updateConfig({ pinnedX: 0, pinnedY: 0, pinnedWidth: 1920 })}
                  className={`px-2.5 py-1 rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/15 font-mono text-[11px] text-zinc-200 cursor-pointer transition-colors ${FOCUS_RING}`}
                >
                  Fullscreen
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* 3. COMPACT 2-COLUMN CONTENT & ASSETS EDITOR */}
        <div className="pt-5 border-t border-white/10 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left Column: Banner & Player Text */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
                Banner &amp; Player Text
              </span>
              <button
                type="button"
                onClick={() => resetTemplateProps(activeTemplateId)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#242428] hover:bg-white/10 border border-white/10 text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeMeta.hasSplitTexts ? (
                <>
                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      {activeTemplateId === "ocean-moment" ? "First Word" : "Left Text"}
                    </span>
                    <input
                      type="text"
                      value={activeProps.firstText}
                      maxLength={20}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { firstText: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      {activeTemplateId === "ocean-moment" ? "Second Word" : "Right Text"}
                    </span>
                    <input
                      type="text"
                      value={activeProps.secondText}
                      maxLength={20}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { secondText: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="space-y-1 block sm:col-span-2">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Player Name
                    </span>
                    <input
                      type="text"
                      value={activeProps.playerName}
                      maxLength={32}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { playerName: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Popup Title
                    </span>
                    <input
                      type="text"
                      value={activeProps.popupText}
                      maxLength={40}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { popupText: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>

                  {activeMeta.hasTopTag ? (
                    <label className="space-y-1 block">
                      <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                        Top Tag
                      </span>
                      <input
                        type="text"
                        value={activeProps.topTag}
                        maxLength={32}
                        onChange={(e) =>
                          updateTemplateProps(activeTemplateId, { topTag: e.target.value })
                        }
                        className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                      />
                    </label>
                  ) : null}

                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Player Name
                    </span>
                    <input
                      type="text"
                      value={activeProps.playerName}
                      maxLength={32}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { playerName: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>

                  {activeMeta.hasSubLabel ? (
                    <label className="space-y-1 block">
                      <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                        Tournament / Sub-Label
                      </span>
                      <input
                        type="text"
                        value={activeProps.subLabel}
                        maxLength={48}
                        onChange={(e) =>
                          updateTemplateProps(activeTemplateId, { subLabel: e.target.value })
                        }
                        className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-xs sm:text-sm text-white ${FOCUS_RING}`}
                      />
                    </label>
                  ) : null}
                </>
              )}

              {activeMeta.hasKillCount ? (
                <>
                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Kill Count
                    </span>
                    <input
                      type="text"
                      value={activeProps.killCountText}
                      maxLength={8}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { killCountText: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 font-mono text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                      Kill Label
                    </span>
                    <input
                      type="text"
                      value={activeProps.killLabelText}
                      maxLength={16}
                      onChange={(e) =>
                        updateTemplateProps(activeTemplateId, { killLabelText: e.target.value })
                      }
                      className={`w-full px-3 py-2 rounded-[8px] bg-[#242428] border border-white/10 text-sm text-white ${FOCUS_RING}`}
                    />
                  </label>
                </>
              ) : null}
            </div>

            {activeMeta.hasOceanScrollMode ? (
              <div className="pt-2 space-y-2.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                    Text Scroll Mode
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "letter-reel", label: "Letter Reel" },
                        { id: "word-reel", label: "Word Reel" },
                        { id: "horizontal-push", label: "Push" },
                      ] as Array<{ id: OceanTextScrollMode; label: string }>
                    ).map((opt) => {
                      const isSel = activeProps.oceanScrollMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isSel}
                          onClick={() =>
                            updateTemplateProps(activeTemplateId, { oceanScrollMode: opt.id })
                          }
                          className={`px-2.5 py-2 rounded-[7px] border font-mono text-[11px] text-center cursor-pointer transition-colors ${
                            isSel
                              ? "bg-sky-500/20 border-sky-400/70 text-white"
                              : "bg-[#242428] border-white/10 text-zinc-300 hover:text-white"
                          } ${FOCUS_RING}`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeProps.highlightFirstLetter}
                    onChange={(e) =>
                      updateTemplateProps(activeTemplateId, {
                        highlightFirstLetter: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-sky-400 cursor-pointer"
                  />
                  <span>Highlight First Letter (Yellow)</span>
                </label>
              </div>
            ) : null}

            {activeMeta.hasBluePreEntryStyle ? (
              <div className="pt-2 space-y-1.5">
                <span className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                  3D Pre-Entry Style
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "star-flare", label: "Star Flare" },
                      { id: "clutch-slash", label: "Clutch Slash" },
                      { id: "none", label: "None" },
                    ] as Array<{ id: BluePreEntryStyle; label: string }>
                  ).map((opt) => {
                    const isSel = activeProps.bluePreEntryStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() =>
                          updateTemplateProps(activeTemplateId, { bluePreEntryStyle: opt.id })
                        }
                        className={`px-2.5 py-2 rounded-[7px] border font-mono text-[11px] text-center cursor-pointer transition-colors ${
                          isSel
                            ? "bg-blue-500/20 border-blue-400/70 text-white"
                            : "bg-[#242428] border-white/10 text-zinc-300 hover:text-white"
                        } ${FOCUS_RING}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Column: Player Avatar + Quick Roster + Killer Pick */}
          <div className="space-y-4">
            <span className="block font-montserrat text-xs font-semibold uppercase tracking-widest text-zinc-300">
              Player Avatar{activeMeta.hasKillerVideo ? " & Killer Pick" : ""}
            </span>

            {/* Player Avatar Upload */}
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-[10px] border border-white/15 bg-[#0D0D11] ticker-checkerboard overflow-hidden shrink-0 flex items-center justify-center">
                {/\.(webm|mp4|mov)(\?.*)?$/i.test(activeProps.playerAvatarSrc) ? (
                  <Film className="w-5 h-5 text-sky-400" aria-hidden="true" />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resolveRemotionAsset(activeProps.playerAvatarSrc, "/remotion/player.png")}
                    alt="Player Avatar"
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarFileInputRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#242428] hover:bg-white/10 border border-white/15 text-xs font-medium text-white cursor-pointer transition-colors disabled:opacity-50 ${FOCUS_RING}`}
                  >
                    {isUploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" aria-hidden="true" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
                    )}
                    <span>{isUploadingAvatar ? "Uploading..." : "Upload Player PNG"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSavePlayerPreset}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-xs font-medium text-purple-200 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save Roster</span>
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Player avatar image URL"
                  value={activeProps.playerAvatarSrc}
                  onChange={(e) =>
                    updateTemplateProps(activeTemplateId, { playerAvatarSrc: e.target.value })
                  }
                  placeholder="/remotion/player.png or https://..."
                  className={`w-full px-3 py-1.5 rounded-[7px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-200 ${FOCUS_RING}`}
                />
              </div>
            </div>

            {/* Quick Player Roster Chips */}
            {config.savedPlayers.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {config.savedPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-[7px] bg-[#242428] border border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        applySavedPlayer(p.id);
                        playerHandleRef.current?.seekTo(240);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-zinc-100 hover:text-purple-300 cursor-pointer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveRemotionAsset(p.avatarSrc, "/remotion/player.png")}
                        alt=""
                        className="w-4 h-4 rounded object-contain bg-black/40"
                      />
                      <span className="font-mono text-[11px]">{p.name}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove saved player ${p.name}`}
                      onClick={() => removeSavedPlayer(p.id)}
                      className="p-0.5 text-zinc-500 hover:text-red-300 cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Optional Killer Alpha WebM Picker for Ocean / Blue Hero Character */}
            {activeMeta.supportsCharacterVideo ? (
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-300 uppercase tracking-wider">
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Or Use Killer Alpha WebM</span>
                </span>

                <div className="grid grid-cols-3 gap-1.5">
                  {KILLER_VIDEO_PRESETS.map((preset) => {
                    const isSel =
                      resolveRemotionAsset(activeProps.playerAvatarSrc) === preset.src;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() => {
                          updateTemplateProps(activeTemplateId, { playerAvatarSrc: preset.src });
                          playerHandleRef.current?.seekTo(240);
                        }}
                        className={`px-2 py-2 rounded-[7px] border font-mono text-[11px] text-center truncate cursor-pointer transition-colors ${
                          isSel
                            ? "bg-sky-500/20 border-sky-400/70 text-white"
                            : "bg-[#242428] border-white/10 text-zinc-300 hover:text-white"
                        } ${FOCUS_RING}`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Killer Alpha WebM Picker (Killer Clutch 4K only) */}
            {activeMeta.hasKillerVideo ? (
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-300 uppercase tracking-wider">
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Killer Pick</span>
                </span>

                <div className="grid grid-cols-3 gap-1.5">
                  {KILLER_VIDEO_PRESETS.map((preset) => {
                    const isSel =
                      resolveRemotionAsset(activeProps.killerVideoSrc) === preset.src;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSel}
                        onClick={() => {
                          updateTemplateProps(activeTemplateId, { killerVideoSrc: preset.src });
                          playerHandleRef.current?.seekTo(240);
                        }}
                        className={`px-2 py-2 rounded-[7px] border font-mono text-[11px] text-center truncate cursor-pointer transition-colors ${
                          isSel
                            ? "bg-rose-500/20 border-rose-400/70 text-white"
                            : "bg-[#242428] border-white/10 text-zinc-300 hover:text-white"
                        } ${FOCUS_RING}`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  aria-label="Custom killer alpha video URL"
                  value={activeProps.killerVideoSrc}
                  onChange={(e) =>
                    updateTemplateProps(activeTemplateId, { killerVideoSrc: e.target.value })
                  }
                  placeholder="/models/butcher_idle_alpha.webm or https://..."
                  className={`w-full px-3 py-1.5 rounded-[7px] bg-[#242428] border border-white/10 font-mono text-[11px] text-zinc-200 ${FOCUS_RING}`}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
