"use client";

import React, { use } from "react";
import dynamic from "next/dynamic";
import { useMomentBannerStore } from "@/store/useMomentBannerStore";
import { useMomentBannerRealtime } from "@/hooks/useMomentBannerRealtime";

const MomentPlayer = dynamic(() => import("@/components/remotion/MomentPlayer"), {
  ssr: false,
});

interface ObsMomentPageProps {
  params: Promise<{ token: string }>;
}

export default function ObsMomentPage({ params }: ObsMomentPageProps) {
  const resolvedParams = use(params);
  const obsToken = resolvedParams.token;

  useMomentBannerRealtime(obsToken);

  const pinnedSceneId = useMomentBannerStore((s) => s.config.pinnedSceneId);
  const activeTrigger = useMomentBannerStore((s) => s.activeTrigger);
  const advanceTriggerQueue = useMomentBannerStore((s) => s.advanceTriggerQueue);

  // Exclusive output: stays 100% transparent if pinned to S1/S2/S3 (self-contained trigger avoids race)
  const effectivePinnedScene =
    activeTrigger?.pinnedSceneId !== undefined
      ? activeTrigger.pinnedSceneId
      : pinnedSceneId;
  const shouldPlayStandalone = effectivePinnedScene === null && activeTrigger !== null;

  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        html, body {
          background-color: transparent !important;
          background: transparent !important;
          overflow: hidden !important;
          margin: 0 !important;
          padding: 0 !important;
        }
      `,
        }}
      />
      <main
        className="w-screen h-screen overflow-hidden relative"
        style={{ backgroundColor: "transparent" }}
      >
        {shouldPlayStandalone && activeTrigger ? (
          <div className="absolute inset-0 w-full h-full pointer-events-none">
            <MomentPlayer
              key={activeTrigger.triggerId}
              templateId={activeTrigger.templateId}
              props={activeTrigger.props}
              lightweightMode={activeTrigger.lightweightMode}
              mode="obs"
              onEnded={() => advanceTriggerQueue(activeTrigger.triggerId)}
            />
          </div>
        ) : null}
      </main>
    </>
  );
}
