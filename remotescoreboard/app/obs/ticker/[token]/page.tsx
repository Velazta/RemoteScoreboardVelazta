"use client";

import React, { use } from "react";
import { useRunningTextStore } from "@/store/useRunningTextStore";
import { useRunningTextRealtime } from "@/hooks/useRunningTextRealtime";
import RunningTextBar from "@/components/dashboard/RunningTextBar";

interface ObsTickerPageProps {
  params: Promise<{ token: string }>;
}

export default function ObsTickerPage({ params }: ObsTickerPageProps) {
  const resolvedParams = use(params);
  const obsToken = resolvedParams.token;

  useRunningTextRealtime(obsToken);

  const config = useRunningTextStore((s) => s.config);
  const flashMessage = useRunningTextStore((s) => s.flashMessage);
  const hasHydratedState = useRunningTextStore((s) => s.hasHydratedState);

  // Stay transparent until real ticker-state arrives and strictly inactive while pinned to S1/S2/S3 (zero duplicate flash)
  const isStandaloneActive = hasHydratedState && config.pinnedSceneId === null;

  const dockAlignClass =
    config.dockPosition === "top"
      ? "items-start pt-[0.8vw]"
      : config.dockPosition === "center"
      ? "items-center"
      : "items-end pb-[0.8vw]";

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
        className={`w-screen h-screen overflow-hidden flex ${dockAlignClass} px-[2vw]`}
        style={{ backgroundColor: "transparent" }}
      >
        {isStandaloneActive ? (
          <div className="w-full pointer-events-none">
            <RunningTextBar
              config={config}
              flashMessage={flashMessage}
              mode="obs-standalone"
            />
          </div>
        ) : null}
      </main>
    </>
  );
}
