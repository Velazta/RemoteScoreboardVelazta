"use client";

import React, { useState, useEffect, useRef } from "react";
import LayoutCustomization from "./LayoutCustomization";
import AdvancedFeaturePanel from "./AdvancedFeaturePanel";
import LiveControlBoard from "./LiveControlBoard";
import ResetConfirmationModal from "./ResetConfirmationModal";
import { useScoreboardStore } from "@/store/useScoreboardStore";
import { acquireObsChannel, type SharedObsChannelHandle } from "@/lib/supabase/realtimeHub";
import { DEFAULT_MAIN_SCENE, getSceneShortCode } from "@/lib/sceneHelpers";
import { Eye, EyeOff } from "lucide-react";

export default function LiveMatchControl() {
  const [activeTab, setActiveTab] = useState<"live" | "layout" | "advanced">("live");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<"caution" | "success">("caution");

  const obsToken = useScoreboardStore((s) => s.obsToken);
  const scenes = useScoreboardStore((s) => s.scenes);
  const activeSceneId = useScoreboardStore((s) => s.activeSceneId);
  const toggleSceneVisibility = useScoreboardStore((s) => s.toggleSceneVisibility);
  const resetToDefault = useScoreboardStore((s) => s.resetToDefault);

  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0] ?? DEFAULT_MAIN_SCENE;
  const activeShort = getSceneShortCode(activeScene.id);
  const isActiveSceneVisible = activeScene.isVisible;

  const channelRef = useRef<SharedObsChannelHandle | null>(null);

  const handleOpenResetModal = () => {
    setModalStep("caution");
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (!obsToken) return;
    const handle = acquireObsChannel(obsToken);

    handle.on("request-visibility", () => {
      const state = useScoreboardStore.getState();
      const mainScene = state.scenes.find((s) => s.id === "main");
      handle.send("visibility", { isVisible: mainScene ? mainScene.isVisible : state.isElementsVisible });
      handle.send("scene-state", state.scenes);
    });

    channelRef.current = handle;

    return () => {
      channelRef.current = null;
      handle.release();
    };
  }, [obsToken]);

  const handleToggleVisibility = () => {
    const nextVisible = toggleSceneVisibility(activeScene.id);
    channelRef.current?.send("scene-visibility", {
      sceneId: activeScene.id,
      isVisible: nextVisible,
    });
    if (activeScene.id === "main") {
      channelRef.current?.send("visibility", { isVisible: nextVisible });
    }
  };

  const handleConfirmReset = () => {
    resetToDefault();
    channelRef.current?.send("visibility", { isVisible: true });
    channelRef.current?.send("scene-visibility", { sceneId: "main", isVisible: true });
    setModalStep("success");
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  return (
    <div className="flex flex-col w-full h-full gap-5">
      {/* Tab Navigation (3-Tab Menu) */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="relative flex items-center gap-1.5 w-full bg-[#161618] border border-white/10 rounded-[14px] p-1.5"
      >
        <div
          aria-hidden="true"
          className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(33.333%-8px)] rounded-[10px] bg-white/10 border border-white/20 transition-transform duration-[220ms] ease-[cubic-bezier(0.77,0,0.175,1)] ${
            activeTab === "live"
              ? "translate-x-0"
              : activeTab === "layout"
              ? "translate-x-[calc(100%+6px)]"
              : "translate-x-[calc(200%+12px)]"
          }`}
        />

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "live"}
          onClick={() => setActiveTab("live")}
          className={`relative z-10 flex-1 min-h-[44px] py-3 font-montserrat font-medium text-[11px] sm:text-xs tracking-wider uppercase transition-colors rounded-[10px] text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            activeTab === "live" ? "text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          Live Match Control
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "layout"}
          onClick={() => setActiveTab("layout")}
          className={`relative z-10 flex-1 min-h-[44px] py-3 font-montserrat font-medium text-[11px] sm:text-xs tracking-wider uppercase transition-colors rounded-[10px] text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            activeTab === "layout" ? "text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          Layout Customization
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "advanced"}
          onClick={() => setActiveTab("advanced")}
          className={`relative z-10 flex-1 min-h-[44px] py-3 font-montserrat font-medium text-[11px] sm:text-xs tracking-wider uppercase transition-colors rounded-[10px] text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            activeTab === "advanced" ? "text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          Advanced Feature
        </button>
      </div>

      {activeTab === "live" ? (
        <LiveControlBoard />
      ) : activeTab === "layout" ? (
        <LayoutCustomization />
      ) : (
        <AdvancedFeaturePanel />
      )}

      {/* Action Buttons Row: Reset ke Default & Invisible/Visible Button */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
        <button
          type="button"
          onClick={handleOpenResetModal}
          className="w-full min-h-[48px] py-3.5 rounded-[10px] bg-[#1E1E22] hover:bg-[#26262b] border border-red-500/70 text-red-400 hover:text-red-300 font-poppins font-medium text-sm sm:text-base tracking-wide transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer text-center active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          Reset ke Default
        </button>

        <button
          type="button"
          onClick={handleToggleVisibility}
          title={
            isActiveSceneVisible
              ? `Sembunyikan ${activeShort} (${activeScene.name}) di OBS`
              : `Tampilkan ${activeShort} (${activeScene.name}) di OBS`
          }
          className={`w-full min-h-[48px] py-3.5 px-4 rounded-[10px] font-poppins font-medium text-sm sm:text-base tracking-wide transition-[transform,background-color,border-color,color] duration-[140ms] cursor-pointer flex items-center justify-center gap-2.5 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
            isActiveSceneVisible
              ? "bg-[#1E1E22] hover:bg-[#26262b] border border-white/10 hover:border-white/25 text-zinc-200 hover:text-white"
              : "bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/70 text-amber-300"
          }`}
        >
          {isActiveSceneVisible ? (
            <>
              <Eye className="w-5 h-5 text-zinc-300 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {scenes.length > 1 ? `Hide ${activeShort} (${activeScene.name})` : "Invisible"}
              </span>
            </>
          ) : (
            <>
              <EyeOff className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {scenes.length > 1 ? `Show ${activeShort} (${activeScene.name})` : "Visible"}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Confirmation & Success Pop-up Modal */}
      <ResetConfirmationModal
        isOpen={isModalOpen}
        step={modalStep}
        onClose={handleCloseModal}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
