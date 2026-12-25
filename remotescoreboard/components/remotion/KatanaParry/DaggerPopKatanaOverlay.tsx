import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import {
  DaggerPopBanner,
  PlayerDualCard,
  SceneWipe,
} from "../DaggerPopOverlay";
import {
  KATANA_BANNER_DURATION,
  KATANA_BANNER_START,
  KATANA_PRE_ENTRY_DURATION,
  KATANA_STATE2_MOUNT_DURATION,
  KATANA_STATE2_START,
  KATANA_STATE3_DURATION,
  KATANA_STATE3_START,
  type DaggerPopKatanaOverlayProps,
} from "./constants";
import { KatanaParryPreEntry } from "./KatanaParryPreEntry";

export {
  KATANA_FPS,
  KATANA_FULL_DURATION,
  KATANA_HEIGHT,
  KATANA_PRE_ENTRY_DURATION,
  KATANA_WIDTH,
  defaultKatanaParryProps,
  katanaParrySchema,
  type DaggerPopKatanaOverlayProps,
} from "./constants";

export const DaggerPopKatanaOverlay: React.FC<
  DaggerPopKatanaOverlayProps & {
    skipPreEntry?: boolean;
    playerAvatarScale?: number;
    playerAvatarOffsetX?: number;
    playerAvatarOffsetY?: number;
    playerAvatarRotation?: number;
  }
> = ({
  preEntryOnly,
  popupText,
  topTag,
  playerAvatarSrc,
  playerAvatarScale = 1,
  playerAvatarOffsetX = 0,
  playerAvatarOffsetY = 0,
  playerAvatarRotation = 0,
  playerName,
  subLabel,
  accentPrimary,
  accentSecondary,
  enableAlphaOut,
  debugBg,
  skipPreEntry = false,
}) => {
  return (
    <AbsoluteFill>
      {debugBg ? (
        <AbsoluteFill
          style={{
            background:
              "repeating-conic-gradient(#242730 0% 25%, #1A1D24 0% 50%) 50% / 32px 32px",
          }}
        />
      ) : null}

      {/* Pre-Entry (0-60f): 3D Hinokami Kagura Katana Parry unmounts WebGL cleanly after f60 */}
      {!skipPreEntry ? (
        <Sequence durationInFrames={KATANA_PRE_ENTRY_DURATION}>
          <KatanaParryPreEntry
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </Sequence>
      ) : null}

      {/* Optional full-pipeline hand-off into reused DAGGER POP Banner + State 2 & 3 when preEntryOnly is false */}
      {!preEntryOnly ? (
        <>
          <Sequence
            from={KATANA_BANNER_START}
            durationInFrames={KATANA_BANNER_DURATION}
          >
            <DaggerPopBanner
              popupText={popupText}
              topTag={topTag}
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
            />
          </Sequence>
          <Sequence
            from={KATANA_STATE2_START}
            durationInFrames={KATANA_STATE2_MOUNT_DURATION}
          >
            <PlayerDualCard
              playerAvatarSrc={playerAvatarSrc}
              playerAvatarScale={playerAvatarScale}
              playerAvatarOffsetX={playerAvatarOffsetX}
              playerAvatarOffsetY={playerAvatarOffsetY}
              playerAvatarRotation={playerAvatarRotation}
              playerName={playerName}
              subLabel={subLabel}
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
            />
          </Sequence>
          <Sequence
            from={KATANA_STATE3_START}
            durationInFrames={KATANA_STATE3_DURATION}
          >
            <SceneWipe
              accentPrimary={accentPrimary}
              accentSecondary={accentSecondary}
              enableAlphaOut={enableAlphaOut}
            />
          </Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
