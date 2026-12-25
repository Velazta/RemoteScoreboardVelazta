import type { PreviewSceneId } from "./scene";

export type MomentTemplateId =
  | "killer-clutch-4k"
  | "dagger-pop"
  | "katana-parry"
  | "senter-saving"
  | "saving-moment";

export interface MomentTemplateMeta {
  id: MomentTemplateId;
  name: string;
  tag: string;
  description: string;
  durationInFrames: number;
  fps: number;
  bannerStartFrame: number;
  hasKillerVideo: boolean;
  hasKillCount: boolean;
  hasTopTag: boolean;
  hasShield: boolean;
}

export interface KillerVideoPreset {
  id: string;
  label: string;
  src: string;
}

export interface MomentTemplateProps {
  popupText: string;
  topTag: string;
  killCountText: string;
  killLabelText: string;
  playerName: string;
  subLabel: string;
  playerAvatarSrc: string;
  playerAvatarScale: number;
  playerAvatarOffsetX: number;
  playerAvatarOffsetY: number;
  playerAvatarRotation: number;
  killerVideoSrc: string;
  killerVideoScale: number;
  killerVideoOffsetX: number;
  killerVideoOffsetY: number;
  killerVideoRotation: number;
  shieldSrc: string;
  accentPrimary: string;
  accentSecondary: string;
  enableAlphaOut: boolean;
}

export interface MomentPlayerPreset {
  id: string;
  name: string;
  subLabel: string;
  avatarSrc: string;
  avatarScale: number;
  avatarOffsetX: number;
  avatarOffsetY: number;
  avatarRotation: number;
}

export interface MomentBannerConfig {
  enabled: boolean;
  activeTemplateId: MomentTemplateId;
  pinnedSceneId: PreviewSceneId | null;
  pinnedX: number;
  pinnedY: number;
  pinnedWidth: number;
  lightweightMode: boolean;
  templates: Record<MomentTemplateId, MomentTemplateProps>;
  savedPlayers: MomentPlayerPreset[];
}

export interface MomentTriggerPayload {
  triggerId: string;
  triggeredAt: number;
  templateId: MomentTemplateId;
  pinnedSceneId: PreviewSceneId | null;
  pinnedX: number;
  pinnedY: number;
  pinnedWidth: number;
  lightweightMode: boolean;
  props: MomentTemplateProps;
}
