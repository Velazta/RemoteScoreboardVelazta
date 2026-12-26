import type {
  BluePreEntryStyle,
  KillerVideoPreset,
  MomentBannerConfig,
  MomentPlayerPreset,
  MomentTemplateId,
  MomentTemplateMeta,
  MomentTemplateProps,
  MomentTriggerPayload,
  OceanTextScrollMode,
} from "@/types/momentBanner";
import { isValidPreviewSceneId } from "@/lib/sceneHelpers";

export const MOMENT_WIDTH = 1920;
export const MOMENT_HEIGHT = 1080;
export const MOMENT_FPS = 60;
export const MAX_MOMENT_QUEUE = 5;

export const MOMENT_TEMPLATES: readonly MomentTemplateMeta[] = [
  {
    id: "killer-clutch-4k",
    name: "Killer Clutch 4K",
    tag: "3-Col + Video",
    description: "3D Skull Impale intro -> Killer Clutch banner -> 4K + Player + Killer Alpha WebM card.",
    durationInFrames: 420,
    fps: 60,
    bannerStartFrame: 52,
    hasKillerVideo: true,
    hasKillCount: true,
    hasTopTag: true,
    hasShield: false,
    hasSubLabel: true,
    hasSplitTexts: false,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: false,
  },
  {
    id: "dagger-pop",
    name: "Dagger Pop",
    tag: "Classic",
    description: "3D Katana Parry intro -> Dagger Pop banner -> 2.5D Pop-Out Player Dual Card.",
    durationInFrames: 420,
    fps: 60,
    bannerStartFrame: 52,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: false,
    hasShield: false,
    hasSubLabel: true,
    hasSplitTexts: false,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: false,
  },
  {
    id: "katana-parry",
    name: "Katana Parry",
    tag: "Streak Alert",
    description: "3D Hinokami Katana Parry intro -> Tagged Streak Banner -> Player Dual Card.",
    durationInFrames: 420,
    fps: 60,
    bannerStartFrame: 52,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: true,
    hasShield: false,
    hasSubLabel: true,
    hasSplitTexts: false,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: false,
  },
  {
    id: "senter-saving",
    name: "Senter Saving",
    tag: "Flashlight",
    description: "3D Tactical Flashlight Beam intro -> Senter Saving banner -> Player Dual Card.",
    durationInFrames: 420,
    fps: 60,
    bannerStartFrame: 52,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: true,
    hasShield: false,
    hasSubLabel: true,
    hasSplitTexts: false,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: false,
  },
  {
    id: "saving-moment",
    name: "Saving Moment",
    tag: "Shield Bash",
    description: "3D Iron Shield Wall Shatter intro -> Saving Moment banner -> Player Dual Card.",
    durationInFrames: 414,
    fps: 60,
    bannerStartFrame: 46,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: true,
    hasShield: true,
    hasSubLabel: true,
    hasSplitTexts: false,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: false,
  },
  {
    id: "ocean-moment",
    name: "Ocean Moment",
    tag: "Kinetic Wave",
    description: "Hydro caustic ocean card -> kinetic scrolling title -> hero cutout & yellow nameplate.",
    durationInFrames: 390,
    fps: 60,
    bannerStartFrame: 0,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: false,
    hasShield: false,
    hasSubLabel: false,
    hasSplitTexts: true,
    hasOceanScrollMode: true,
    hasBluePreEntryStyle: false,
    supportsCharacterVideo: true,
  },
  {
    id: "blue-moment",
    name: "Blue Moment",
    tag: "3D Cryo Flare",
    description: "3D volumetric flare intro -> cryo crystal wing strip -> split perspective title & hero.",
    durationInFrames: 390,
    fps: 60,
    bannerStartFrame: 38,
    hasKillerVideo: false,
    hasKillCount: false,
    hasTopTag: false,
    hasShield: false,
    hasSubLabel: false,
    hasSplitTexts: true,
    hasOceanScrollMode: false,
    hasBluePreEntryStyle: true,
    supportsCharacterVideo: true,
  },
];

export const KILLER_VIDEO_PRESETS: readonly KillerVideoPreset[] = [
  { id: "butcher", label: "Butcher", src: "/models/butcher_idle_alpha.webm" },
  { id: "abyss-walker", label: "Abyss Walker", src: "/models/abyss_walker_idle_alpha.webm" },
  { id: "veil", label: "Veil", src: "/models/veil_idle_alpha.webm" },
  { id: "mask", label: "Mask", src: "/models/mask_idle_alpha.webm" },
  { id: "hidden", label: "Hidden", src: "/models/hidden_idle_alpha.webm" },
  { id: "jeff", label: "Jeff", src: "/models/jeff_idle_alpha.webm" },
  { id: "cure", label: "Cure", src: "/models/cure_idle_alpha.webm" },
  { id: "jason", label: "Jason", src: "/models/jason_idle_alpha.webm" },
  { id: "myers", label: "Myers", src: "/models/myers_idle_alpha.webm" },
];

export const MOMENT_ACCENT_PRESETS: ReadonlyArray<{
  name: string;
  primary: string;
  secondary: string;
}> = [
  { name: "Crimson Fire", primary: "#D90429", secondary: "#FF6B00" },
  { name: "Velazta Neon", primary: "#9333EA", secondary: "#06B6D4" },
  { name: "Gold Imperial", primary: "#DC2626", secondary: "#F59E0B" },
  { name: "Venom Emerald", primary: "#059669", secondary: "#22D3EE" },
  { name: "Cyber Magenta", primary: "#DB2777", secondary: "#38BDF8" },
];

const BASE_TEMPLATE_PROPS: MomentTemplateProps = {
  popupText: "KILLER CLUTCH",
  topTag: "4K ALERT",
  firstText: "FOUR",
  secondText: "KILL",
  oceanScrollMode: "letter-reel",
  highlightFirstLetter: true,
  bluePreEntryStyle: "star-flare",
  killCountText: "4",
  killLabelText: "KILLS",
  playerName: "VELAZTA",
  subLabel: "Manis Gang Championship",
  playerAvatarSrc: "/remotion/player.png",
  playerAvatarScale: 1,
  playerAvatarOffsetX: 0,
  playerAvatarOffsetY: 0,
  playerAvatarRotation: 0,
  killerVideoSrc: "/models/butcher_idle_alpha.webm",
  killerVideoScale: 1,
  killerVideoOffsetX: 0,
  killerVideoOffsetY: 0,
  killerVideoRotation: 0,
  shieldSrc: "/remotion/iron-shield.png",
  accentPrimary: "#D90429",
  accentSecondary: "#FF6B00",
  enableAlphaOut: true,
};

export const DEFAULT_TEMPLATE_PROPS: Record<MomentTemplateId, MomentTemplateProps> = {
  "killer-clutch-4k": {
    ...BASE_TEMPLATE_PROPS,
    popupText: "KILLER CLUTCH",
    topTag: "4K ALERT",
    killCountText: "4",
    killLabelText: "KILLS",
  },
  "dagger-pop": {
    ...BASE_TEMPLATE_PROPS,
    popupText: "DAGGER POP",
    topTag: "",
  },
  "katana-parry": {
    ...BASE_TEMPLATE_PROPS,
    popupText: "DAGGER POP",
    topTag: "STREAK ALERT",
  },
  "senter-saving": {
    ...BASE_TEMPLATE_PROPS,
    popupText: "SENTER SAVING",
    topTag: "FLASHLIGHT SAVE",
  },
  "saving-moment": {
    ...BASE_TEMPLATE_PROPS,
    popupText: "SAVING MOMENT",
    topTag: "CLUTCH SAVE",
  },
  "ocean-moment": {
    ...BASE_TEMPLATE_PROPS,
    firstText: "FOUR",
    secondText: "KILL",
    playerName: "VELAZTA",
    oceanScrollMode: "letter-reel",
    highlightFirstLetter: true,
    accentPrimary: "#109AE8",
    accentSecondary: "#3FD5FF",
  },
  "blue-moment": {
    ...BASE_TEMPLATE_PROPS,
    firstText: "FOUR",
    secondText: "KILL",
    playerName: "VELAZTA",
    bluePreEntryStyle: "star-flare",
    accentPrimary: "#2563EB",
    accentSecondary: "#38BDF8",
  },
};

export const DEFAULT_MOMENT_BANNER_CONFIG: MomentBannerConfig = {
  enabled: false,
  activeTemplateId: "killer-clutch-4k",
  pinnedSceneId: null,
  pinnedX: 0,
  pinnedY: 0,
  pinnedWidth: 1920,
  lightweightMode: false,
  templates: {
    "killer-clutch-4k": { ...DEFAULT_TEMPLATE_PROPS["killer-clutch-4k"] },
    "dagger-pop": { ...DEFAULT_TEMPLATE_PROPS["dagger-pop"] },
    "katana-parry": { ...DEFAULT_TEMPLATE_PROPS["katana-parry"] },
    "senter-saving": { ...DEFAULT_TEMPLATE_PROPS["senter-saving"] },
    "saving-moment": { ...DEFAULT_TEMPLATE_PROPS["saving-moment"] },
    "ocean-moment": { ...DEFAULT_TEMPLATE_PROPS["ocean-moment"] },
    "blue-moment": { ...DEFAULT_TEMPLATE_PROPS["blue-moment"] },
  },
  savedPlayers: [],
};

const VALID_TEMPLATE_IDS = new Set<string>(MOMENT_TEMPLATES.map((t) => t.id));

export function isValidMomentTemplateId(value: unknown): value is MomentTemplateId {
  return typeof value === "string" && VALID_TEMPLATE_IDS.has(value);
}

export function getMomentTemplateMeta(id: MomentTemplateId): MomentTemplateMeta {
  return MOMENT_TEMPLATES.find((t) => t.id === id) ?? MOMENT_TEMPLATES[0];
}

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeColor(val: unknown, fallback: string): string {
  if (typeof val === "string" && /^#[0-9a-fA-F]{3,8}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

const VALID_OCEAN_SCROLL_MODES = new Set<OceanTextScrollMode>([
  "letter-reel",
  "word-reel",
  "horizontal-push",
]);

const VALID_BLUE_PRE_ENTRY_STYLES = new Set<BluePreEntryStyle>([
  "star-flare",
  "clutch-slash",
  "none",
]);

export function normalizeTemplateProps(
  templateId: MomentTemplateId,
  raw: unknown
): MomentTemplateProps {
  const defaults = DEFAULT_TEMPLATE_PROPS[templateId];
  if (!raw || typeof raw !== "object") {
    return { ...defaults };
  }
  const r = raw as Partial<MomentTemplateProps>;
  return {
    popupText: typeof r.popupText === "string" ? r.popupText.slice(0, 40) : defaults.popupText,
    topTag: typeof r.topTag === "string" ? r.topTag.slice(0, 32) : defaults.topTag,
    firstText: typeof r.firstText === "string" ? r.firstText.slice(0, 20) : defaults.firstText,
    secondText: typeof r.secondText === "string" ? r.secondText.slice(0, 20) : defaults.secondText,
    oceanScrollMode:
      typeof r.oceanScrollMode === "string" &&
      VALID_OCEAN_SCROLL_MODES.has(r.oceanScrollMode as OceanTextScrollMode)
        ? (r.oceanScrollMode as OceanTextScrollMode)
        : defaults.oceanScrollMode,
    highlightFirstLetter:
      typeof r.highlightFirstLetter === "boolean"
        ? r.highlightFirstLetter
        : defaults.highlightFirstLetter,
    bluePreEntryStyle:
      typeof r.bluePreEntryStyle === "string" &&
      VALID_BLUE_PRE_ENTRY_STYLES.has(r.bluePreEntryStyle as BluePreEntryStyle)
        ? (r.bluePreEntryStyle as BluePreEntryStyle)
        : defaults.bluePreEntryStyle,
    killCountText:
      typeof r.killCountText === "string" ? r.killCountText.slice(0, 8) : defaults.killCountText,
    killLabelText:
      typeof r.killLabelText === "string" ? r.killLabelText.slice(0, 16) : defaults.killLabelText,
    playerName: typeof r.playerName === "string" ? r.playerName.slice(0, 32) : defaults.playerName,
    subLabel: typeof r.subLabel === "string" ? r.subLabel.slice(0, 48) : defaults.subLabel,
    playerAvatarSrc:
      typeof r.playerAvatarSrc === "string" && r.playerAvatarSrc.trim()
        ? r.playerAvatarSrc.trim()
        : defaults.playerAvatarSrc,
    playerAvatarScale: clampNumber(r.playerAvatarScale, defaults.playerAvatarScale, 0.4, 2.5),
    playerAvatarOffsetX: clampNumber(r.playerAvatarOffsetX, defaults.playerAvatarOffsetX, -300, 300),
    playerAvatarOffsetY: clampNumber(r.playerAvatarOffsetY, defaults.playerAvatarOffsetY, -300, 300),
    playerAvatarRotation: clampNumber(
      r.playerAvatarRotation,
      defaults.playerAvatarRotation,
      -180,
      180
    ),
    killerVideoSrc:
      typeof r.killerVideoSrc === "string" && r.killerVideoSrc.trim()
        ? r.killerVideoSrc.trim()
        : defaults.killerVideoSrc,
    killerVideoScale: clampNumber(r.killerVideoScale, defaults.killerVideoScale, 0.2, 3),
    killerVideoOffsetX: clampNumber(r.killerVideoOffsetX, defaults.killerVideoOffsetX, -400, 400),
    killerVideoOffsetY: clampNumber(r.killerVideoOffsetY, defaults.killerVideoOffsetY, -400, 400),
    killerVideoRotation: clampNumber(
      r.killerVideoRotation,
      defaults.killerVideoRotation,
      -180,
      180
    ),
    shieldSrc:
      typeof r.shieldSrc === "string" && r.shieldSrc.trim()
        ? r.shieldSrc.trim()
        : defaults.shieldSrc,
    accentPrimary: sanitizeColor(r.accentPrimary, defaults.accentPrimary),
    accentSecondary: sanitizeColor(r.accentSecondary, defaults.accentSecondary),
    enableAlphaOut:
      typeof r.enableAlphaOut === "boolean" ? r.enableAlphaOut : defaults.enableAlphaOut,
  };
}

function normalizeSavedPlayers(raw: unknown): MomentPlayerPreset[] {
  if (!Array.isArray(raw)) return [];
  const out: MomentPlayerPreset[] = [];
  for (let i = 0; i < raw.length && out.length < 24; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const p = item as Partial<MomentPlayerPreset>;
    if (typeof p.name !== "string" || !p.name.trim()) continue;
    out.push({
      id: typeof p.id === "string" && p.id.trim() ? p.id.trim() : `player-preset-${i + 1}`,
      name: p.name.trim().slice(0, 32),
      subLabel: typeof p.subLabel === "string" ? p.subLabel.trim().slice(0, 48) : "",
      avatarSrc:
        typeof p.avatarSrc === "string" && p.avatarSrc.trim()
          ? p.avatarSrc.trim()
          : "/remotion/player.png",
      avatarScale: clampNumber(p.avatarScale, 1, 0.4, 2.5),
      avatarOffsetX: clampNumber(p.avatarOffsetX, 0, -300, 300),
      avatarOffsetY: clampNumber(p.avatarOffsetY, 0, -300, 300),
      avatarRotation: clampNumber(p.avatarRotation, 0, -180, 180),
    });
  }
  return out;
}

export function normalizeMomentBannerConfig(raw: unknown): MomentBannerConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_MOMENT_BANNER_CONFIG,
      templates: {
        "killer-clutch-4k": { ...DEFAULT_TEMPLATE_PROPS["killer-clutch-4k"] },
        "dagger-pop": { ...DEFAULT_TEMPLATE_PROPS["dagger-pop"] },
        "katana-parry": { ...DEFAULT_TEMPLATE_PROPS["katana-parry"] },
        "senter-saving": { ...DEFAULT_TEMPLATE_PROPS["senter-saving"] },
        "saving-moment": { ...DEFAULT_TEMPLATE_PROPS["saving-moment"] },
        "ocean-moment": { ...DEFAULT_TEMPLATE_PROPS["ocean-moment"] },
        "blue-moment": { ...DEFAULT_TEMPLATE_PROPS["blue-moment"] },
      },
      savedPlayers: [],
    };
  }

  const r = raw as Partial<MomentBannerConfig>;
  const rawTemplates =
    r.templates && typeof r.templates === "object"
      ? (r.templates as Partial<Record<MomentTemplateId, unknown>>)
      : {};

  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_MOMENT_BANNER_CONFIG.enabled,
    activeTemplateId: isValidMomentTemplateId(r.activeTemplateId)
      ? r.activeTemplateId
      : DEFAULT_MOMENT_BANNER_CONFIG.activeTemplateId,
    pinnedSceneId: isValidPreviewSceneId(r.pinnedSceneId) ? r.pinnedSceneId : null,
    pinnedX: clampNumber(r.pinnedX, DEFAULT_MOMENT_BANNER_CONFIG.pinnedX, 0, 1440),
    pinnedY: clampNumber(r.pinnedY, DEFAULT_MOMENT_BANNER_CONFIG.pinnedY, 0, 810),
    pinnedWidth: clampNumber(r.pinnedWidth, DEFAULT_MOMENT_BANNER_CONFIG.pinnedWidth, 480, 1920),
    lightweightMode: false,
    templates: {
      "killer-clutch-4k": normalizeTemplateProps("killer-clutch-4k", rawTemplates["killer-clutch-4k"]),
      "dagger-pop": normalizeTemplateProps("dagger-pop", rawTemplates["dagger-pop"]),
      "katana-parry": normalizeTemplateProps("katana-parry", rawTemplates["katana-parry"]),
      "senter-saving": normalizeTemplateProps("senter-saving", rawTemplates["senter-saving"]),
      "saving-moment": normalizeTemplateProps("saving-moment", rawTemplates["saving-moment"]),
      "ocean-moment": normalizeTemplateProps("ocean-moment", rawTemplates["ocean-moment"]),
      "blue-moment": normalizeTemplateProps("blue-moment", rawTemplates["blue-moment"]),
    },
    savedPlayers: normalizeSavedPlayers(r.savedPlayers),
  };
}

export function resolveReceivedMomentTrigger(payload: unknown): MomentTriggerPayload | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Partial<MomentTriggerPayload>;
  if (!isValidMomentTemplateId(p.templateId)) return null;
  const triggerId =
    typeof p.triggerId === "string" && p.triggerId.trim()
      ? p.triggerId.trim()
      : `moment-${Date.now()}`;
  return {
    triggerId,
    triggeredAt: typeof p.triggeredAt === "number" && Number.isFinite(p.triggeredAt) ? p.triggeredAt : Date.now(),
    templateId: p.templateId,
    pinnedSceneId: isValidPreviewSceneId(p.pinnedSceneId) ? p.pinnedSceneId : null,
    pinnedX: clampNumber(p.pinnedX, 0, 0, 1440),
    pinnedY: clampNumber(p.pinnedY, 0, 0, 810),
    pinnedWidth: clampNumber(p.pinnedWidth, 1920, 480, 1920),
    lightweightMode: false,
    props: normalizeTemplateProps(p.templateId, p.props),
  };
}

export function getMomentPlaybackFrameRange(
  templateId: MomentTemplateId,
  lightweightMode: boolean
): { startFrame: number; durationInFrames: number; playbackDurationMs: number } {
  const meta = getMomentTemplateMeta(templateId);
  const startFrame = lightweightMode ? meta.bannerStartFrame : 0;
  const remainingFrames = Math.max(60, meta.durationInFrames - startFrame);
  return {
    startFrame,
    durationInFrames: meta.durationInFrames,
    playbackDurationMs: Math.ceil((remainingFrames / meta.fps) * 1000),
  };
}

function getStorageKey(matchId: string): string {
  return `velazta_moment_banner_${matchId}`;
}

export function loadMomentBannerConfig(matchId: string): MomentBannerConfig {
  if (typeof window === "undefined" || !matchId) {
    return normalizeMomentBannerConfig(DEFAULT_MOMENT_BANNER_CONFIG);
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(matchId));
    if (!raw) return normalizeMomentBannerConfig(DEFAULT_MOMENT_BANNER_CONFIG);
    return normalizeMomentBannerConfig(JSON.parse(raw));
  } catch {
    return normalizeMomentBannerConfig(DEFAULT_MOMENT_BANNER_CONFIG);
  }
}

export function saveMomentBannerConfig(matchId: string, config: MomentBannerConfig): void {
  if (typeof window === "undefined" || !matchId) return;
  try {
    window.localStorage.setItem(
      getStorageKey(matchId),
      JSON.stringify(normalizeMomentBannerConfig(config))
    );
  } catch {
    // Ignore quota or private mode errors
  }
}
