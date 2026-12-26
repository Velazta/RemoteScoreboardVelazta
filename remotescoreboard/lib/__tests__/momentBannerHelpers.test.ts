import { describe, expect, it } from "bun:test";
import {
  DEFAULT_MOMENT_BANNER_CONFIG,
  KILLER_VIDEO_PRESETS,
  MOMENT_TEMPLATES,
  normalizeMomentBannerConfig,
  resolveReceivedMomentTrigger,
  getMomentPlaybackFrameRange,
} from "@/lib/momentBannerHelpers";
import { resolveRemotionAsset } from "@/components/remotion/resolveRemotionAsset";
import { getObsMomentUrl } from "@/lib/sceneHelpers";

describe("momentBannerHelpers", () => {
  it("exposes all 7 separate templates and all 9 alpha WebM killer presets", () => {
    expect(MOMENT_TEMPLATES.map((t) => t.id)).toEqual([
      "killer-clutch-4k",
      "dagger-pop",
      "katana-parry",
      "senter-saving",
      "saving-moment",
      "ocean-moment",
      "blue-moment",
    ]);
    expect(KILLER_VIDEO_PRESETS).toHaveLength(9);
    for (const k of KILLER_VIDEO_PRESETS) {
      expect(k.src).toContain("_alpha.webm");
    }
  });

  it("clamps scale/offset bounds and sanitizes unknown templateId/pinnedSceneId/colors", () => {
    const clean = normalizeMomentBannerConfig({
      activeTemplateId: "unknown-tpl",
      pinnedSceneId: "scene-99",
      pinnedX: -40,
      pinnedY: 9999,
      pinnedWidth: 100,
      templates: {
        "killer-clutch-4k": {
          killerVideoScale: 99,
          killerVideoOffsetX: -999,
          killerVideoOffsetY: 999,
          killerVideoRotation: 540,
          playerAvatarScale: 0.01,
          playerAvatarRotation: -999,
          accentPrimary: "not-a-color",
        },
      },
    });
    expect(clean.activeTemplateId).toBe(DEFAULT_MOMENT_BANNER_CONFIG.activeTemplateId);
    expect(clean.pinnedSceneId).toBeNull();
    expect(clean.pinnedX).toBe(0);
    expect(clean.pinnedY).toBe(810);
    expect(clean.pinnedWidth).toBe(480);
    expect(clean.templates["killer-clutch-4k"].killerVideoScale).toBe(3);
    expect(clean.templates["killer-clutch-4k"].killerVideoOffsetX).toBe(-400);
    expect(clean.templates["killer-clutch-4k"].killerVideoOffsetY).toBe(400);
    expect(clean.templates["killer-clutch-4k"].killerVideoRotation).toBe(180);
    expect(clean.templates["killer-clutch-4k"].playerAvatarScale).toBe(0.4);
    expect(clean.templates["killer-clutch-4k"].playerAvatarRotation).toBe(-180);
    expect(clean.templates["killer-clutch-4k"].accentPrimary).toBe("#D90429");
  });

  it("resolves Supabase HTTPS URLs and legacy local Remotion paths cleanly", () => {
    expect(resolveRemotionAsset("https://abc.supabase.co/storage/v1/object/public/backgrounds/p.png")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/backgrounds/p.png"
    );
    expect(resolveRemotionAsset("player.png")).toBe("/remotion/player.png");
    expect(resolveRemotionAsset("assets/iron-shield.png")).toBe("/remotion/iron-shield.png");
    expect(resolveRemotionAsset("models/butcher_idle_alpha.webm")).toBe("/models/butcher_idle_alpha.webm");
    expect(getObsMomentUrl("https://velazta.live/", "tok123")).toBe(
      "https://velazta.live/obs/moment/tok123"
    );
  });

  it("validates received trigger payloads and computes lightweight playback frame ranges", () => {
    expect(resolveReceivedMomentTrigger({ templateId: "bogus" })).toBeNull();
    const ok = resolveReceivedMomentTrigger({
      triggerId: "tr-1",
      templateId: "saving-moment",
      pinnedSceneId: "scene-2",
      pinnedX: 120,
      pinnedY: 80,
      pinnedWidth: 1280,
      props: { playerName: "APEX", playerAvatarRotation: 15 },
    });
    expect(ok?.triggerId).toBe("tr-1");
    expect(ok?.pinnedSceneId).toBe("scene-2");
    expect(ok?.pinnedX).toBe(120);
    expect(ok?.pinnedWidth).toBe(1280);
    expect(ok?.props.playerName).toBe("APEX");
    expect(ok?.props.playerAvatarRotation).toBe(15);

    const fullRange = getMomentPlaybackFrameRange("saving-moment", false);
    expect(fullRange.startFrame).toBe(0);
    expect(fullRange.durationInFrames).toBe(414);

    const lightRange = getMomentPlaybackFrameRange("saving-moment", true);
    expect(lightRange.startFrame).toBe(46);
    expect(lightRange.playbackDurationMs).toBeLessThan(fullRange.playbackDurationMs);

    const oceanRange = getMomentPlaybackFrameRange("ocean-moment", false);
    expect(oceanRange.durationInFrames).toBe(390);
    const blueRange = getMomentPlaybackFrameRange("blue-moment", false);
    expect(blueRange.durationInFrames).toBe(390);
  });

  it("normalizes Ocean Moment and Blue Moment split-text and style options cleanly", () => {
    const clean = normalizeMomentBannerConfig({
      activeTemplateId: "ocean-moment",
      templates: {
        "ocean-moment": {
          firstText: "TRIPLE",
          secondText: "KILL",
          oceanScrollMode: "word-reel",
          highlightFirstLetter: false,
        },
        "blue-moment": {
          firstText: "CLUTCH",
          secondText: "ACE",
          bluePreEntryStyle: "clutch-slash",
        },
      },
    });
    expect(clean.activeTemplateId).toBe("ocean-moment");
    expect(clean.templates["ocean-moment"].firstText).toBe("TRIPLE");
    expect(clean.templates["ocean-moment"].secondText).toBe("KILL");
    expect(clean.templates["ocean-moment"].oceanScrollMode).toBe("word-reel");
    expect(clean.templates["ocean-moment"].highlightFirstLetter).toBe(false);
    expect(clean.templates["blue-moment"].firstText).toBe("CLUTCH");
    expect(clean.templates["blue-moment"].secondText).toBe("ACE");
    expect(clean.templates["blue-moment"].bluePreEntryStyle).toBe("clutch-slash");
  });
});
