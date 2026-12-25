"use client";

import React from "react";
import type { MomentTemplateId, MomentTemplateProps } from "@/types/momentBanner";
import { KillerClutch4KOverlay } from "./KillerClutch4K/KillerClutch4KOverlay";
import { DaggerPopOverlay } from "./DaggerPopOverlay";
import { DaggerPopKatanaOverlay } from "./KatanaParry/DaggerPopKatanaOverlay";
import { SenterSavingOverlay } from "./SenterSaving/SenterSavingOverlay";
import { SavingMomentOverlay } from "./SavingMoment/SavingMomentOverlay";

export type MomentCompositionInputProps = {
  templateId: MomentTemplateId;
  lightweightMode: boolean;
  debugBg?: boolean;
  props: MomentTemplateProps;
};

export const MomentCompositionSwitch: React.FC<MomentCompositionInputProps> = ({
  templateId,
  lightweightMode,
  debugBg = false,
  props,
}) => {
  switch (templateId) {
    case "killer-clutch-4k":
      return (
        <KillerClutch4KOverlay
          preEntryOnly={false}
          skipPreEntry={lightweightMode}
          popupText={props.popupText}
          topTag={props.topTag}
          killCountText={props.killCountText}
          killLabelText={props.killLabelText}
          playerAvatarSrc={props.playerAvatarSrc}
          playerAvatarScale={props.playerAvatarScale}
          playerAvatarOffsetX={props.playerAvatarOffsetX}
          playerAvatarOffsetY={props.playerAvatarOffsetY}
          playerAvatarRotation={props.playerAvatarRotation}
          killerVideoSrc={props.killerVideoSrc}
          killerVideoScale={props.killerVideoScale}
          killerVideoOffsetX={props.killerVideoOffsetX}
          killerVideoOffsetY={props.killerVideoOffsetY}
          killerVideoRotation={props.killerVideoRotation}
          playerName={props.playerName}
          subLabel={props.subLabel}
          accentPrimary={props.accentPrimary}
          accentSecondary={props.accentSecondary}
          enableAlphaOut={props.enableAlphaOut}
          debugBg={debugBg}
        />
      );

    case "dagger-pop":
      return (
        <DaggerPopOverlay
          daggerSrc="dagger.png"
          skipPreEntry={lightweightMode}
          popupText={props.popupText}
          playerAvatarSrc={props.playerAvatarSrc}
          playerAvatarScale={props.playerAvatarScale}
          playerAvatarOffsetX={props.playerAvatarOffsetX}
          playerAvatarOffsetY={props.playerAvatarOffsetY}
          playerAvatarRotation={props.playerAvatarRotation}
          playerName={props.playerName}
          subLabel={props.subLabel}
          accentPrimary={props.accentPrimary}
          accentSecondary={props.accentSecondary}
          enableAlphaOut={props.enableAlphaOut}
          debugBg={debugBg}
        />
      );

    case "katana-parry":
      return (
        <DaggerPopKatanaOverlay
          preEntryOnly={false}
          skipPreEntry={lightweightMode}
          popupText={props.popupText}
          topTag={props.topTag}
          playerAvatarSrc={props.playerAvatarSrc}
          playerAvatarScale={props.playerAvatarScale}
          playerAvatarOffsetX={props.playerAvatarOffsetX}
          playerAvatarOffsetY={props.playerAvatarOffsetY}
          playerAvatarRotation={props.playerAvatarRotation}
          playerName={props.playerName}
          subLabel={props.subLabel}
          accentPrimary={props.accentPrimary}
          accentSecondary={props.accentSecondary}
          enableAlphaOut={props.enableAlphaOut}
          debugBg={debugBg}
        />
      );

    case "senter-saving":
      return (
        <SenterSavingOverlay
          preEntryOnly={false}
          skipPreEntry={lightweightMode}
          popupText={props.popupText}
          topTag={props.topTag}
          playerAvatarSrc={props.playerAvatarSrc}
          playerAvatarScale={props.playerAvatarScale}
          playerAvatarOffsetX={props.playerAvatarOffsetX}
          playerAvatarOffsetY={props.playerAvatarOffsetY}
          playerAvatarRotation={props.playerAvatarRotation}
          playerName={props.playerName}
          subLabel={props.subLabel}
          accentPrimary={props.accentPrimary}
          accentSecondary={props.accentSecondary}
          enableAlphaOut={props.enableAlphaOut}
          debugBg={debugBg}
        />
      );

    case "saving-moment":
      return (
        <SavingMomentOverlay
          shieldSrc={props.shieldSrc}
          skipPreEntry={lightweightMode}
          popupText={props.popupText}
          topTag={props.topTag}
          playerAvatarSrc={props.playerAvatarSrc}
          playerAvatarScale={props.playerAvatarScale}
          playerAvatarOffsetX={props.playerAvatarOffsetX}
          playerAvatarOffsetY={props.playerAvatarOffsetY}
          playerAvatarRotation={props.playerAvatarRotation}
          playerName={props.playerName}
          subLabel={props.subLabel}
          accentPrimary={props.accentPrimary}
          accentSecondary={props.accentSecondary}
          enableAlphaOut={props.enableAlphaOut}
          debugBg={debugBg}
        />
      );
  }
};
