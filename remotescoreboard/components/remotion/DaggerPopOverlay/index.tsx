import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import {
  KATANA_BANNER_DURATION,
  KATANA_BANNER_START,
  KATANA_PRE_ENTRY_DURATION,
  KATANA_STATE2_MOUNT_DURATION,
  KATANA_STATE2_START,
  KATANA_STATE3_DURATION,
  KATANA_STATE3_START,
} from "../KatanaParry/constants";
import { KatanaParryPreEntry } from "../KatanaParry/KatanaParryPreEntry";
import { DaggerPopBanner } from "./DaggerPopBanner";
import { DaggerPopOverlayProps } from "./layout";
import { PlayerDualCard } from "./PlayerDualCard";
import { SceneWipe } from "./SceneWipe";

export { DaggerPopBanner } from "./DaggerPopBanner";
export { PlayerDualCard } from "./PlayerDualCard";
export { SceneWipe } from "./SceneWipe";
export {
  AVATAR_ANCHOR_X,
  HUD_CENTER_X,
  HUD_CENTER_Y,
  HUD_FPS,
  HUD_HEIGHT,
  HUD_TOTAL_FRAMES,
  HUD_WIDTH,
  STATE1_TIMING,
  STATE2_TIMING,
  STATE3_TIMING,
  daggerPopSchema,
  defaultDaggerPopProps,
  type DaggerPopOverlayProps,
} from "./layout";

export const DaggerPopOverlay: React.FC<
  DaggerPopOverlayProps & {
    skipPreEntry?: boolean;
    playerAvatarScale?: number;
    playerAvatarOffsetX?: number;
    playerAvatarOffsetY?: number;
    playerAvatarRotation?: number;
  }
> = ({
  popupText,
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

      {/* Pre-Entry (0-60f): 3D Hinokami Kagura Katana Parry (unmounts WebGL cleanly after f60) */}
      {!skipPreEntry ? (
        <Sequence durationInFrames={KATANA_PRE_ENTRY_DURATION}>
          <KatanaParryPreEntry
            accentPrimary={accentPrimary}
            accentSecondary={accentSecondary}
          />
        </Sequence>
      ) : null}

      {/* State 1 (52-172f): Armored DAGGER POP Banner + Exit Morph Wipe opening over the burning slash seam */}
      <Sequence
        from={KATANA_BANNER_START}
        durationInFrames={KATANA_BANNER_DURATION}
      >
        <DaggerPopBanner
          popupText={popupText}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
        />
      </Sequence>

      {/* State 2 (172-376f, mounted through wipeEnd 420f): 2.5D Pop-Out Dual Card */}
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

      {/* State 3 (376-520f): Multi-Layer Chevron Wipe, Broadcast Shutter Hold & Optional Alpha Out */}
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
    </AbsoluteFill>
  );
};
