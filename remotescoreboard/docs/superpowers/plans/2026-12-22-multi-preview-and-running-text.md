# Multi-Preview Panel (Max 3 OBS Sources) & Running Text Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a 3-scene max Multi-Preview Panel with independent per-scene OBS Browser Sources and per-scene `Invisible` actions, plus a Saweria x Work Louder Running Text Studio in Advanced Feature reusing Velazta's existing `TextStyleButton`, `FontPicker`, and dashboard visual system.

**Architecture:** Extend `useScoreboardStore` with `scenes[]` (hard-capped at 3: `main`, `scene-2`, `scene-3`) and `activeSceneId`, store element ownership inside existing `custom_elements.metadata.sceneId` (zero breaking DB schema changes), and add a dedicated `useRunningTextStore` + shared `RunningTextBar` renderer driven over the single `obs-${obsToken}` channel in `realtimeHub.ts`. Multi-scene OBS rendering extends `/obs/[token]?scene=<sceneId>` while standalone Running Text lives at `/obs/ticker/[token]` with `vw` scaling relative to `1920px`.

**Tech Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Zustand, Supabase (Realtime + Storage + Postgres), Bun test runner.

**Spec:** `docs/superpowers/specs/2026-12-22-multi-preview-and-running-text-design.md`

## Global Constraints

- Hard scene cap: `MAX_PREVIEW_SCENES = 3` total (`"main"` permanent `S1` + optional `"scene-2"` `S2` and `"scene-3"` `S3`).
- Per-scene `Invisible`: Toggling visibility acts ONLY on the currently active scene (`S1`, `S2`, or `S3`) via independent per-scene state and broadcast payload (`{ sceneId, isVisible }`).
- Dashboard theme parity (`antislop-ui`): Keep `app/dashboard/page.tsx` background (`/images/custompage/BACKGROUND_CUSTOM.png`), `font-montserrat` / `font-poppins` typography, and `#1A1A1A/80` / `#161618` / `#242424` surfaces. Flatten internal studio sections with spacing and `border-white/10` hairline dividers (no nested bordered boxes), reserve glow for primary CTA/preview only, zero decorative pulsing dots, zero emoji icons, zero `transition-all`, zero em dashes in UI copy.
- Style control reuse: Running Text Studio MUST reuse `TextStyleButton` (`TextStyleModal`) for BOTH **Text Color & Effects** AND **Background Fill** (solid or linear gradient, paired with a `0-100%` opacity slider on a dedicated background layer), and reuse `FontPicker` (Google Fonts + custom `.ttf/.otf/.woff2` upload) for typography.
- OBS CEF gradient rule: Apply `getTextFillStyle(...)` strictly on the innermost text `<span>` and `getDropShadowFilter(...)` on the outer wrapper; `outline` mode with a gradient extracts the first stop hex via `extractFallbackColorHex`.
- Backward compatibility: `/obs/[token]` without `?scene=` renders `S1` (`"main"`) identically to today; unmigrated Supabase databases fall back cleanly via `localStorage` + Realtime Broadcast.
- Verification gate: `bun test`, `bun run lint` (0 errors), `npx tsc --noEmit` (0 errors), and `bun run build` (exit 0) must all pass before completion.

## Review Focus

1. **Extra Team atomic scene routing:** Reassigning an Extra Team (`extra_team_name` + `extra_team_score` sharing `groupId`) to `S2` or `S3` must move BOTH paired elements together so name and score never split across two OBS sources.
2. **Deleting a scene with pinned Running Text or elements:** Deleting `S2` or `S3` must unpin Running Text back to standalone (`pinnedSceneId: null`), reset `activeSceneId` to `"main"`, reset any active filter pointing to the deleted scene, and either move elements to `"main"` or delete them based on user choice.
3. **Hidden scene independence across OBS tabs:** Toggling `Invisible` while `S2` is active must hide `/obs/[token]?scene=scene-2` without affecting `/obs/[token]` (`S1`) or `/obs/[token]?scene=scene-3`.
4. **Running Text `Send Flash (10s)` while Hidden in OBS:** Triggering a 10s flash when `ticker.isVisible === false` must temporarily reveal the ticker bar for 10s and automatically return to hidden without mutating the persistent `isVisible: false` toggle.
5. **Exclusive Output Mode & `vw` Scaling on `/obs/ticker/[token]`:** Pinning Running Text to `S1`/`S2`/`S3` must render `/obs/ticker/[token]` completely transparent (no duplicate overlapping tickers on stream), and standalone `/obs/ticker/[token]` must scale cleanly by `1920px` width (`vw`) on both `1920x1080` and slim `1920x140` OBS Browser Sources.

---

## File Structure Overview

- **Types & Pure Helpers:**
  - `types/scene.ts` (new) — `PreviewSceneId`, `PreviewScene`, `DeleteSceneStrategy`
  - `types/runningText.ts` (new) — `RunningTextDisplayMode`, `RunningTextDirection`, `RunningTextDockPosition`, `RunningTextMessageItem`, `RunningTextConfig`, `RunningTextFlashPayload`
  - `types/database.ts` (modify) — add `sceneId?: PreviewSceneId` to `CustomElementMetadata`
  - `lib/sceneHelpers.ts` (new) + `lib/__tests__/sceneHelpers.test.ts` (new)
  - `lib/runningTextHelpers.ts` (new) + `lib/__tests__/runningTextHelpers.test.ts` (new)
- **State, Realtime & Persistence:**
  - `store/useScoreboardStore.ts` (modify) + `store/__tests__/useScoreboardStore.test.ts` (modify)
  - `store/useRunningTextStore.ts` (new) + `store/__tests__/useRunningTextStore.test.ts` (new)
  - `lib/supabase/realtimeHub.ts` (modify)
  - `hooks/useAutoSave.ts` (modify)
  - `hooks/useScoreboardRealtime.ts` (modify)
  - `hooks/useRunningTextAutoSave.ts` (new)
  - `hooks/useRunningTextRealtime.ts` (new)
- **Dashboard UI & Shared Renderer:**
  - `app/globals.css` (modify) — GPU marquee keyframes & display mode surface classes
  - `components/dashboard/RunningTextBar.tsx` (new) — shared renderer for Studio Preview, Pinned Scene, and OBS
  - `components/dashboard/RunningTextStudioCard.tsx` (new) — 5-section Running Text Studio reusing `TextStyleButton` + `FontPicker`
  - `components/dashboard/ScoreboardPreview.tsx` (modify) — `< >` carousel + 3-scene switcher + per-scene BG + pinned ticker
  - `components/dashboard/StreamingSource.tsx` (modify) — dynamic active-scene OBS URL + All Sources drawer
  - `components/dashboard/LiveMatchControl.tsx` (modify) — strictly per-scene `Invisible` button
  - `components/dashboard/LiveControlBoard.tsx` (modify) — scene filter pills + clickable `S1/S2/S3` routing badges + active-scene target on `+ Add Element`
  - `components/dashboard/LayoutCustomization.tsx` (modify) & `components/dashboard/StyleGroupBoard.tsx` (modify) — per-scene scoping
  - `components/dashboard/AdvancedFeaturePanel.tsx` (modify) & `app/dashboard/page.tsx` (modify)
- **OBS Routes:**
  - `app/obs/[token]/page.tsx` (modify) — `?scene=` multi-scene filter, per-scene visibility, pinned ticker
  - `app/obs/ticker/[token]/page.tsx` (new) — standalone `vw`-scaled Running Text OBS source

---

### Task 1: Scene Types, Helpers & Normalization

**Files:**
- Create: `types/scene.ts`
- Modify: `types/database.ts:10-17`
- Create: `lib/sceneHelpers.ts`
- Test: `lib/__tests__/sceneHelpers.test.ts`

**Interfaces:**
- Consumes: `CustomElementMetadata` from `types/database.ts`
- Produces:
  - `PreviewSceneId = "main" | "scene-2" | "scene-3"`
  - `PreviewScene`, `DeleteSceneStrategy = "move-to-main" | "delete-elements"`
  - `MAX_PREVIEW_SCENES = 3`, `DEFAULT_MAIN_SCENE: PreviewScene`
  - `createNextPreviewScene(existing: PreviewScene[]): PreviewScene | null`
  - `normalizePreviewScenes(raw: unknown): PreviewScene[]`
  - `getElementSceneId(metadata?: CustomElementMetadata | null): PreviewSceneId`
  - `getObsSceneUrl(origin: string, obsToken: string, sceneId: PreviewSceneId): string`
  - `loadPreviewScenes(matchId: string): PreviewScene[]`
  - `savePreviewScenes(matchId: string, scenes: PreviewScene[]): void`

- [ ] **Step 1: Write the failing test in `lib/__tests__/sceneHelpers.test.ts`**

```ts
import { describe, expect, it } from "bun:test";
import {
  MAX_PREVIEW_SCENES,
  DEFAULT_MAIN_SCENE,
  createNextPreviewScene,
  normalizePreviewScenes,
  getElementSceneId,
  getObsSceneUrl,
} from "@/lib/sceneHelpers";

describe("sceneHelpers", () => {
  it("creates scene-2 then scene-3 and returns null once 3 scenes exist", () => {
    const s1 = [DEFAULT_MAIN_SCENE];
    const s2 = createNextPreviewScene(s1);
    expect(s2?.id).toBe("scene-2");
    expect(s2?.slotIndex).toBe(2);
    expect(s2?.isLockedMain).toBe(false);

    const s3 = createNextPreviewScene([...s1, s2!]);
    expect(s3?.id).toBe("scene-3");
    expect(s3?.slotIndex).toBe(3);

    const s4 = createNextPreviewScene([...s1, s2!, s3!]);
    expect(s4).toBeNull();
    expect(MAX_PREVIEW_SCENES).toBe(3);
  });

  it("reuses lowest unused slot when scene-2 is deleted while scene-3 exists", () => {
    const scenes = [
      DEFAULT_MAIN_SCENE,
      { ...DEFAULT_MAIN_SCENE, id: "scene-3" as const, slotIndex: 3 as const, name: "Scene 3", isLockedMain: false },
    ];
    const next = createNextPreviewScene(scenes);
    expect(next?.id).toBe("scene-2");
    expect(next?.slotIndex).toBe(2);
  });

  it("normalizePreviewScenes guarantees locked S1 main and caps at 3 unique valid scenes", () => {
    const normalized = normalizePreviewScenes([
      { id: "scene-2", name: "Player Overlay", isVisible: false },
      { id: "invalid", name: "Bogus" },
      { id: "scene-3", name: "Sponsor", isVisible: true },
    ]);
    expect(normalized[0].id).toBe("main");
    expect(normalized[0].isLockedMain).toBe(true);
    expect(normalized.map((s) => s.id)).toEqual(["main", "scene-2", "scene-3"]);
    expect(normalized[1].isVisible).toBe(false);
  });

  it("defaults missing/invalid metadata.sceneId to main and formats OBS URLs cleanly", () => {
    expect(getElementSceneId(undefined)).toBe("main");
    expect(getElementSceneId({ sceneId: "scene-2" })).toBe("scene-2");
    expect(getObsSceneUrl("https://velazta.live", "match-abc", "main")).toBe("https://velazta.live/obs/match-abc");
    expect(getObsSceneUrl("https://velazta.live", "match-abc", "scene-2")).toBe(
      "https://velazta.live/obs/match-abc?scene=scene-2"
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test lib/__tests__/sceneHelpers.test.ts`
Expected: FAIL with module not found `@/lib/sceneHelpers`.

- [ ] **Step 3: Implement `types/scene.ts`, update `types/database.ts`, and implement `lib/sceneHelpers.ts`**

- Create `types/scene.ts` exporting `PreviewSceneId`, `PreviewScene`, `DeleteSceneStrategy`.
- Update `CustomElementMetadata` in `types/database.ts` to add `sceneId?: PreviewSceneId`.
- Implement `lib/sceneHelpers.ts` with `MAX_PREVIEW_SCENES = 3`, accent palette (`main: "#a855f7"`, `scene-2: "#0BE6C4"`, `scene-3: "#F59E0B"`), `createNextPreviewScene`, `normalizePreviewScenes`, `getElementSceneId`, `getObsSceneUrl`, and SSR-safe `loadPreviewScenes` / `savePreviewScenes` keyed by `velazta_preview_scenes_${matchId}`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test lib/__tests__/sceneHelpers.test.ts`
Expected: 4 pass, 0 fail.

---

### Task 2: Running Text Types, Helpers & Normalization

**Files:**
- Create: `types/runningText.ts`
- Create: `lib/runningTextHelpers.ts`
- Test: `lib/__tests__/runningTextHelpers.test.ts`

**Interfaces:**
- Consumes: `PreviewSceneId` from `types/scene.ts`, `parseTextStyle` & `getPreviewBackground` from `lib/textStyleHelper.ts`, `extractFallbackColorHex` from `lib/supabase/upsertHelpers.ts`
- Produces:
  - `RunningTextDisplayMode = "regular" | "glow" | "led-matrix" | "industrial-tape" | "glass-pill" | "outline"`
  - `RunningTextDirection = "left" | "right" | "ping-pong" | "vertical-up"`
  - `RunningTextDockPosition = "top" | "center" | "bottom"`
  - `RunningTextMessageItem`, `RunningTextConfig`, `RunningTextFlashPayload`
  - `DEFAULT_RUNNING_TEXT_CONFIG: RunningTextConfig`, `RUNNING_TEXT_DISPLAY_MODES`
  - `normalizeRunningTextConfig(raw: unknown): RunningTextConfig`
  - `buildActiveTickerString(messages: RunningTextMessageItem[], separator: string): string`
  - `getTickerBackgroundCss(bgColor: string): string`
  - `getOutlineStrokeColor(textColor: string): string`
  - `getMarqueeDurationSeconds(textLength: number, speedPxPerSec: number): number`
  - `loadRunningTextConfig(matchId: string): RunningTextConfig`
  - `saveRunningTextConfig(matchId: string, config: RunningTextConfig): void`

- [ ] **Step 1: Write the failing test in `lib/__tests__/runningTextHelpers.test.ts`**

```ts
import { describe, expect, it } from "bun:test";
import {
  DEFAULT_RUNNING_TEXT_CONFIG,
  RUNNING_TEXT_DISPLAY_MODES,
  normalizeRunningTextConfig,
  buildActiveTickerString,
  getTickerBackgroundCss,
  getOutlineStrokeColor,
  getMarqueeDurationSeconds,
} from "@/lib/runningTextHelpers";

describe("runningTextHelpers", () => {
  it("exposes all 6 display modes including Work Louder led-matrix and industrial-tape", () => {
    expect(RUNNING_TEXT_DISPLAY_MODES.map((m) => m.id)).toEqual([
      "regular",
      "glow",
      "led-matrix",
      "industrial-tape",
      "glass-pill",
      "outline",
    ]);
  });

  it("clamps numeric bounds and sanitizes unknown displayMode/direction/pinnedSceneId", () => {
    const clean = normalizeRunningTextConfig({
      displayMode: "unknown",
      direction: "diagonal",
      pinnedSceneId: "scene-9",
      speedPxPerSec: 999,
      loopGapPx: 2,
      bgOpacity: 150,
      fontSize: 4,
      paddingY: 100,
    });
    expect(clean.displayMode).toBe(DEFAULT_RUNNING_TEXT_CONFIG.displayMode);
    expect(clean.direction).toBe("left");
    expect(clean.pinnedSceneId).toBeNull();
    expect(clean.speedPxPerSec).toBe(240);
    expect(clean.loopGapPx).toBe(32);
    expect(clean.bgOpacity).toBe(100);
    expect(clean.fontSize).toBe(18);
    expect(clean.paddingY).toBe(32);
  });

  it("joins only enabled non-empty queue items with custom separator", () => {
    const joined = buildActiveTickerString(
      [
        { id: "1", text: "GRAND FINALS", enabled: true },
        { id: "2", text: "HIDDEN MSG", enabled: false },
        { id: "3", text: "SAWERIA.CO/VELAZTA", enabled: true },
      ],
      "//"
    );
    expect(joined).toBe("GRAND FINALS   //   SAWERIA.CO/VELAZTA");
  });

  it("resolves solid & gradient backgrounds via TextStyleHelper and outline fallback stroke hex", () => {
    const gradJson = JSON.stringify({
      version: 1,
      type: "gradient",
      solidColor: "#121216",
      solidOpacity: 100,
      gradient: {
        angle: 90,
        stops: [
          { id: "s1", offset: 0, color: "#a855f7", opacity: 100 },
          { id: "s2", offset: 100, color: "#0be6c4", opacity: 100 },
        ],
      },
      shadows: [],
    });
    expect(getTickerBackgroundCss(gradJson)).toContain("linear-gradient(");
    expect(getOutlineStrokeColor(gradJson)).toBe("#a855f7");
    expect(getMarqueeDurationSeconds(60, 120)).toBeGreaterThanOrEqual(4);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test lib/__tests__/runningTextHelpers.test.ts`
Expected: FAIL with module not found `@/lib/runningTextHelpers`.

- [ ] **Step 3: Implement `types/runningText.ts` and `lib/runningTextHelpers.ts`**

- Implement all exported types, constants, clamps (`speedPxPerSec`: `20..240`, `loopGapPx`: `32..240`, `bgOpacity`: `0..100`, `borderRadius`: `0..999`, `paddingY`: `8..32`, `fontSize`: `18..84`, `letterSpacingEm`: `0..0.25`), `getTickerBackgroundCss` delegating to `getPreviewBackground(parseTextStyle(bgColor))`, `getOutlineStrokeColor` delegating to `extractFallbackColorHex(textColor)`, and SSR-safe `localStorage` persistence keyed by `velazta_running_text_${matchId}`.

- [ ] **Step 4: Run test to verify it passes**

Run: `bun test lib/__tests__/runningTextHelpers.test.ts`
Expected: 4 pass, 0 fail.

---

### Task 3: Multi-Scene & Running Text Stores, Realtime Hub & Auto-Save Sync

**Files:**
- Modify: `store/useScoreboardStore.ts`
- Create: `store/useRunningTextStore.ts`
- Modify: `lib/supabase/realtimeHub.ts:15-21`
- Modify: `hooks/useAutoSave.ts`
- Modify: `hooks/useScoreboardRealtime.ts`
- Create: `hooks/useRunningTextAutoSave.ts`
- Create: `hooks/useRunningTextRealtime.ts`
- Modify: `store/__tests__/useScoreboardStore.test.ts`
- Create: `store/__tests__/useRunningTextStore.test.ts`

**Interfaces:**
- Consumes: `lib/sceneHelpers.ts`, `lib/runningTextHelpers.ts`, `lib/supabase/realtimeHub.ts`
- Produces:
  - In `useScoreboardStore`:
    - `scenes: PreviewScene[]`, `activeSceneId: PreviewSceneId`
    - `setActiveSceneId(sceneId: PreviewSceneId): void`
    - `setScenes(scenes: PreviewScene[]): void`
    - `addPreviewScene(): PreviewScene | null` (enforces `<= 3`, switches `activeSceneId` to newly created scene)
    - `renamePreviewScene(sceneId: PreviewSceneId, name: string): void`
    - `deletePreviewScene(sceneId: PreviewSceneId, strategy: DeleteSceneStrategy): void` (blocks deleting `"main"`, resets `activeSceneId` to `"main"`)
    - `setSceneBackgroundImageUrl(sceneId: PreviewSceneId, url: string | null): void` (syncs `layout.backgroundImageUrl` when `sceneId === "main"`)
    - `setSceneVisibility(sceneId: PreviewSceneId, visible: boolean): void` & `toggleSceneVisibility(sceneId: PreviewSceneId): boolean` (strictly independent per scene; keeps legacy `isElementsVisible` mirrored to `S1`'s `isVisible`)
    - `setElementSceneId(elementId: string, sceneId: PreviewSceneId): void` (if element is `extra_team_name` or `extra_team_score` with `groupId`, moves BOTH paired elements atomically)
    - `addCounterElement`, `addCustomElement`, `addExtraTeam`: accept optional `sceneId` and default to `state.activeSceneId`
  - In `useRunningTextStore`:
    - `config: RunningTextConfig`, `flashMessage: RunningTextFlashPayload | null`
    - `updateConfig(patch: Partial<RunningTextConfig>): void`
    - `setConfig(config: RunningTextConfig): void`
    - `addMessage(text?: string): void`, `updateMessage(id: string, patch: Partial<RunningTextMessageItem>): void`, `removeMessage(id: string): void`
    - `triggerFlash(text: string, durationMs?: number): RunningTextFlashPayload`, `clearFlash(): void`
    - `unpinDeletedScene(sceneId: PreviewSceneId): void`
  - In `realtimeHub.ts`: add `"request-scene-state"`, `"request-ticker-state"` to `KNOWN_DASHBOARD_EVENTS`.

- [ ] **Step 1: Write failing store tests in `store/__tests__/useScoreboardStore.test.ts` and `store/__tests__/useRunningTextStore.test.ts`**

Add tests covering:
1. Adding scenes caps at 3 (`S1`, `S2`, `S3`) and switches `activeSceneId`.
2. `toggleSceneVisibility("scene-2")` hides ONLY `scene-2` while `main` and `scene-3` stay `isVisible: true`.
3. `setElementSceneId` on an `extra_team_name` moves BOTH `extra_team_name` and its paired `extra_team_score` with the same `groupId` to `scene-2`.
4. `deletePreviewScene("scene-2", "move-to-main")` migrates `scene-2` elements to `"main"` and switches `activeSceneId` to `"main"`; `"delete-elements"` removes them.
5. `useRunningTextStore`: `triggerFlash("MATCH POINT", 10000)` sets `flashMessage` with `expiresAt > Date.now()` without mutating `config.isVisible`, and `unpinDeletedScene("scene-2")` clears `pinnedSceneId` to `null`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `bun test store/__tests__/useScoreboardStore.test.ts store/__tests__/useRunningTextStore.test.ts`
Expected: FAIL because new store actions/file do not exist yet.

- [ ] **Step 3: Implement store updates, `realtimeHub.ts`, and auto-save / realtime hooks**

- Update `store/useScoreboardStore.ts` preserving all existing actions and keeping `isElementsVisible` synced with `scenes[0].isVisible` (`"main"`). Note: `resetToDefault` resets `S1` defaults only and preserves `S2`/`S3`.
- Create `store/useRunningTextStore.ts`.
- Update `lib/supabase/realtimeHub.ts` to register `"request-scene-state"` and `"request-ticker-state"`.
- Update `hooks/useAutoSave.ts`: hydrate `scenes` from `loadPreviewScenes(matchId)` cleanly (guarded with `pendingScenesSnapshotRef` so hydration never clobbers `localStorage`), sync `main`'s `backgroundImageUrl` with `layout.backgroundImageUrl`, persist & broadcast `"scene-state"`, and respond to `"request-scene-state"`.
- Update `hooks/useScoreboardRealtime.ts`: listen for `"scene-state"`, `"scene-visibility"`, `"ticker-state"`, `"ticker-flash"`, and request `"request-scene-state"` + `"request-ticker-state"` on `SUBSCRIBED`. Also inject `runningText.customFontUrl` via `injectFontFace` when pinned to a scene!
- Create `hooks/useRunningTextAutoSave.ts` (hydrates from `localStorage` per `matchId` with hydration guard, persists & broadcasts `"ticker-state"`, responds to `"request-ticker-state"`, broadcasts `"ticker-flash"`).
- Create `hooks/useRunningTextRealtime.ts` (for `/obs/ticker/[token]`: acquires `obs-${obsToken}` channel, listens for `"ticker-state"` + `"ticker-flash"`, requests `"request-ticker-state"` on `SUBSCRIBED`, injects Google/Custom font via `injectFontFace`, auto-clears expired flash timer).

- [ ] **Step 4: Run tests to verify they pass**

Run: `bun test store/__tests__/useScoreboardStore.test.ts store/__tests__/useRunningTextStore.test.ts`
Expected: All tests pass, 0 fail.

---

### Task 4: Multi-Preview Panel (`< >` Carousel + 3-Tab Switcher) & Dynamic `StreamingSource`

**Files:**
- Modify: `components/dashboard/ScoreboardPreview.tsx`
- Modify: `components/dashboard/StreamingSource.tsx`

**Interfaces:**
- Consumes: `useScoreboardStore` (`scenes`, `activeSceneId`, `setActiveSceneId`, `addPreviewScene`, `renamePreviewScene`, `deletePreviewScene`, `setSceneBackgroundImageUrl`), `useRunningTextStore` (`config`, `flashMessage`, `unpinDeletedScene`), `getElementSceneId`, `getObsSceneUrl`, `RunningTextBar` (from Task 6 — or mount cleanly once Task 6 lands; keep prop boundary clean)
- Produces: Multi-scene interactive `ScoreboardPreview` with `< >` arrows & scene switcher, and dynamic `StreamingSource` bar.

- [ ] **Step 1: Upgrade `ScoreboardPreview.tsx` header, `< >` carousel arrows, scene meta strip, and per-scene canvas filtering**

- Keep exact existing Velazta `#1A1A1A/80` glass card shell, `1920x1080` aspect-video canvas, drag-and-drop snap engine, and upload dropzone.
- Add left/right `< >` carousel buttons flanking the preview card on desktop (plus compact prev/next buttons inside the header on mobile `< lg`) matching Figma `1:1424` and `6:24`.
- Add the Scene Tab Bar (`S1 Main`, `S2 ...`, `S3 ...`) + `+ Add Preview (N/3)` button (disabled at `3/3 Max`) + inline editable scene name & delete button with 2-option confirmation modal (`Move Elements to S1 (Main)` vs `Delete Scene & Its Elements`) on `S2`/`S3`; deleting a scene also calls `useRunningTextStore.getState().unpinDeletedScene(sceneId)`.
- Filter canvas rendering by `activeSceneId`:
  - `activeSceneId === "main"`: renders `main` background + Team 1/2 + `customElements` where `getElementSceneId(el.metadata) === "main"`.
  - `activeSceneId === "scene-2" | "scene-3"`: renders that scene's own `backgroundImageUrl` (uploading background saves to that scene via `uploadBackgroundImage` + `setSceneBackgroundImageUrl`) + only `customElements` assigned to that scene.
- Respect `activeScene.isVisible` independently on the preview canvas with a clear per-scene hidden banner (`S2 Hidden in OBS`).

- [ ] **Step 2: Upgrade `StreamingSource.tsx` to follow `activeSceneId` dynamically**

- Display a colored active scene pill (`S1 MAIN` purple / `S2` cyan / `S3` amber), live `VISIBLE` / `HIDDEN` chip, active scene OBS URL via `getObsSceneUrl(origin, obsToken, activeSceneId)`, existing Velazta purple `Copy Link` button, and a collapsible `View All Sources (N)` drawer listing every active scene URL with one-click copy.

- [ ] **Step 3: Verify TypeScript & ESLint on touched files**

Run: `npx tsc --noEmit; npx eslint components/dashboard/ScoreboardPreview.tsx components/dashboard/StreamingSource.tsx`
Expected: 0 TypeScript errors, 0 ESLint errors.

---

### Task 5: Unified `LiveMatchControl` (Per-Scene `Invisible` + Scene Filter & Badges) & Scoped `LayoutCustomization`

**Files:**
- Modify: `components/dashboard/LiveMatchControl.tsx`
- Modify: `components/dashboard/LiveControlBoard.tsx`
- Modify: `components/dashboard/LayoutCustomization.tsx`
- Modify: `components/dashboard/StyleGroupBoard.tsx`

**Interfaces:**
- Consumes: `useScoreboardStore` (`scenes`, `activeSceneId`, `toggleSceneVisibility`, `setElementSceneId`), `getElementSceneId`, `realtimeHub.ts` (`scene-visibility` + `scene-state` broadcast)
- Produces: Independent per-scene `Invisible` toggle in `LiveMatchControl`, unified `All Scenes / S1 / S2 / S3` live console with scene badges in `LiveControlBoard`, and active-scene-scoped `LayoutCustomization` & `StyleGroupBoard`.

- [ ] **Step 1: Update `LiveMatchControl.tsx` for strictly per-scene `Invisible` button**

- Wire the bottom `Invisible / Visible` button to `toggleSceneVisibility(activeSceneId)` ONLY.
- Broadcast `{ sceneId: activeSceneId, isVisible: nextVisible }` on `"scene-visibility"` (plus legacy `"visibility"` when `activeSceneId === "main"` for backward compatibility) and respond to `"request-visibility"` with current `scenes` visibility map.
- Update button label to explicitly identify the active scene (`Hide S1 (Main Scoreboard)` / `Show S2 (Player Overlay)`), styled cleanly with real state feedback and zero `transition-all`.

- [ ] **Step 2: Update `LiveControlBoard.tsx` with Scene Filter Pills & Clickable Element Scene Badges**

- Add Scene Filter Pills (`All Scenes` default, plus each active scene `S1`, `S2`, `S3`) cleanly above the board.
- Update `+ Add Element` menu header/buttons to indicate target scene (`Adds to S2`) and pass `activeSceneId` into `addCounterElement`, `addCustomElement`, and `addExtraTeam`.
- Render a compact `<select>` scene pill (`S1` / `S2` / `S3`) in the header of each Custom Counter, Custom Text, Extra Team, and Custom Image card wired to `setElementSceneId(el.id, nextSceneId)` (Team 1 & Team 2 display a static `S1` badge). When filtered to `S2`/`S3`, hide Team 1 & Team 2 cards.

- [ ] **Step 3: Scope `LayoutCustomization.tsx` and `StyleGroupBoard.tsx` to `activeSceneId`**

- Display a clean context header at the top of `LayoutCustomization` showing the active scene (`Customizing: S2 · Player Overlay`) with compact scene switch pills so operators don't have to scroll up.
- Render Team 1 & Team 2 Styling card only when `activeSceneId === "main"`.
- Pass `sceneId={activeSceneId}` into `StyleGroupBoard` and filter `imageOverlays` by `getElementSceneId(el.metadata) === activeSceneId`.
- Partition `StyleGroupBoard` persisted rows per scene key (`velazta_style_groups_${matchId}_${sceneId}`) so moving an element to another scene automatically detaches it from the old scene's style group cleanly.

- [ ] **Step 4: Verify TypeScript, ESLint & unit tests**

Run: `bun test; npx tsc --noEmit; npx eslint components/dashboard/LiveMatchControl.tsx components/dashboard/LiveControlBoard.tsx components/dashboard/LayoutCustomization.tsx components/dashboard/StyleGroupBoard.tsx`
Expected: All tests pass, 0 TS errors, 0 ESLint errors.

---

### Task 6: Shared `RunningTextBar` Renderer & GPU Marquee CSS Keyframes

**Files:**
- Modify: `app/globals.css`
- Create: `components/dashboard/RunningTextBar.tsx`
- Modify: `components/dashboard/ScoreboardPreview.tsx` (mount pinned `RunningTextBar` when `ticker.pinnedSceneId === activeSceneId`)

**Interfaces:**
- Consumes: `RunningTextConfig`, `RunningTextFlashPayload` from `types/runningText.ts`; `buildActiveTickerString`, `getTickerBackgroundCss`, `getOutlineStrokeColor`, `getMarqueeDurationSeconds` from `lib/runningTextHelpers.ts`; `getTextFillStyle`, `getDropShadowFilter` from `lib/textStyleHelper.ts`
- Produces: `<RunningTextBar config={config} flashMessage={flashMessage} mode="preview" | "obs-standalone" | "obs-pinned" />`

- [ ] **Step 1: Add GPU-composited marquee keyframes & Work Louder display mode utility classes to `app/globals.css`**

- Add `@keyframes ticker-marquee-left`, `ticker-marquee-right`, `ticker-ping-pong`, `ticker-vertical-up`, `.ticker-edge-fade`, `.ticker-mode-led` (subtle hardware dot-matrix overlay), `.ticker-mode-tape` (crisp top/bottom utility rails), `.ticker-mode-glass` (frosted broadcast capsule), and `@media (prefers-reduced-motion: reduce)` pause/opacity fallback.

- [ ] **Step 2: Create `components/dashboard/RunningTextBar.tsx`**

- Handle visibility & flash override cleanly: render when `config.isVisible || isFlashActive`; if `!config.isVisible && !isFlashActive`, return `null` on OBS modes (or honest hidden-state placeholder in `preview` mode).
- Separate background paint onto an absolute inset layer (`background: getTickerBackgroundCss(config.bgColor)`, `opacity: config.bgOpacity / 100`) behind the content layer so BOTH solid AND linear gradient backgrounds chosen via `TextStyleButton` honor `bgOpacity` without dimming text!
- Apply `getDropShadowFilter(config.textColor)` on outer text track wrapper and `getTextFillStyle(config.textColor)` directly on the innermost text `<span>` (OBS CEF safe). In `outline` display mode, set `color: "transparent"` and `WebkitTextStroke: "1.5px " + getOutlineStrokeColor(config.textColor)`.
- Scaling modes:
  - `"obs-standalone"`: scale `fontSize`, `paddingY`, `loopGapPx` using `vw` relative to `1920px` (`(val / 1920) * 100 + "vw"`).
  - `"obs-pinned"`: scale using `vh`/`%` inside `1920x1080` canvas docked to `top` / `center` / `bottom`.
  - `"preview"`: scale cleanly in `px` for the dashboard preview strip.

- [ ] **Step 3: Mount docked `RunningTextBar` inside `ScoreboardPreview.tsx` when `ticker.pinnedSceneId === activeSceneId`**

- Render inside the preview canvas container docked to `top` / `center` / `bottom` (`pointer-events-none`) so operators immediately see the live pinned bar inside `S1`, `S2`, or `S3`.

- [ ] **Step 4: Verify TypeScript & ESLint**

Run: `npx tsc --noEmit; npx eslint components/dashboard/RunningTextBar.tsx components/dashboard/ScoreboardPreview.tsx`
Expected: 0 TS errors, 0 ESLint errors.

---

### Task 7: Running Text Studio UI (`RunningTextStudioCard`) & Dashboard Wiring

**Files:**
- Create: `components/dashboard/RunningTextStudioCard.tsx`
- Modify: `components/dashboard/AdvancedFeaturePanel.tsx`
- Modify: `app/dashboard/page.tsx`

**Interfaces:**
- Consumes: `useRunningTextStore`, `useScoreboardStore` (`obsToken`, `scenes`, `layout.id`), `RunningTextBar`, `TextStyleButton`, `FontPicker`, `RUNNING_TEXT_DISPLAY_MODES`, `useRunningTextAutoSave`
- Produces: Full 5-section Running Text Studio mounted inside `AdvancedFeaturePanel` and auto-saved/broadcast from `app/dashboard/page.tsx`.

- [ ] **Step 1: Build `components/dashboard/RunningTextStudioCard.tsx` following `antislop-ui` & Velazta dashboard design parity**

- Single top-level card (`bg-[#1A1A1A]/80 border border-white/10 rounded-[14px]`) separated internally by whitespace and hairline `border-t border-white/10` dividers (NO nested bordered boxes inside bordered boxes!).
- **Section 1 — Live Running Text Preview:** `<RunningTextBar mode="preview" />` inside a clean stage with `Dark / Alpha Grid` backdrop switcher, `Play/Pause`, `Visible/Hidden in OBS`, `Output Mode` selector (`Standalone OBS Link` | `Pin to S1` | `Pin to S2` | `Pin to S3`), and standalone `/obs/ticker/[obsToken]` copy bar (with clear `Pinned to S2` exclusive badge when pinned).
- **Section 2 — Content & Message Queue:** Message list with enable checkbox, text input, `+ Add Message`, delete item, Separator buttons (`•`, `//`, `◆`, `|`, custom), optional Prefix Badge toggle + text input, and `Quick Broadcast Flash (10s)` input + button calling `triggerFlash(msg, 10000)`.
- **Section 3 — Display Mode:** 6 selectable cards (`Regular`, `Glow`, `LED Matrix`, `Industrial Tape`, `Glass Pill`, `Outline`) with crisp active border and clear label/subtitle (non-destructive).
- **Section 4 — Animation:** 4 Direction buttons (`Left`, `Right`, `Ping-Pong`, `Vertical Up`), `Speed` slider (`20–240 px/s`) + 3 quick presets (`Slow`, `Normal`, `Fast`), `Loop Gap` slider (`32–240px`), and `Edge Fade Mask` toggle.
- **Section 5 — Style & Typography (STRICTLY REUSING EXISTING COMPONENTS):**
  - **Text Color & Effects:** `<TextStyleButton label="Text Color & Effects" value={config.textColor} onChange={(v) => updateConfig({ textColor: v })} previewFontFamily={config.fontFamily} />`
  - **Background Fill & Opacity:** `<TextStyleButton label="Background Fill" value={config.bgColor} onChange={(v) => updateConfig({ bgColor: v, transparentBg: false })} />` paired with **Transparent Background** toggle + **Background Opacity** slider (`0–100%`) + Corner Radius presets (`0px` / `12px` / `999px`) + Vertical Padding slider (`8–32px`) + OBS Dock (`Top` / `Center` / `Bottom`).
  - **Typography:** `<FontPicker label="Running Text Font" valueFontFamily={config.fontFamily} valueCustomUrl={config.customFontUrl} onChange={(fontFamily, customFontUrl) => updateConfig({ fontFamily, customFontUrl })} layoutId={layoutId || "ticker"} />`, **Font Size** slider (`18–84px`), **Letter Spacing** slider, and **Uppercase** toggle.

- [ ] **Step 2: Wire `RunningTextStudioCard` into `AdvancedFeaturePanel.tsx` and `useRunningTextAutoSave()` into `app/dashboard/page.tsx`**

- Add `Enable Running Text` / remove toggle in `AdvancedFeaturePanel.tsx` persisted via `useSyncExternalStore` (matching the exact `Match Timer Module` pattern, zero `set-state-in-effect`).
- Call `useRunningTextAutoSave()` alongside `useAutoSave()` and `useTimerAutoSave()` inside `app/dashboard/page.tsx` (keep `/images/custompage/BACKGROUND_CUSTOM.png` and existing dashboard styling untouched).

- [ ] **Step 3: Verify TypeScript & ESLint**

Run: `npx tsc --noEmit; npx eslint components/dashboard/RunningTextStudioCard.tsx components/dashboard/AdvancedFeaturePanel.tsx app/dashboard/page.tsx`
Expected: 0 TS errors, 0 ESLint errors.

---

### Task 8: OBS Overlay Multi-Scene & Standalone Ticker Routes + Full Verification Gate

**Files:**
- Modify: `app/obs/[token]/page.tsx`
- Create: `app/obs/ticker/[token]/page.tsx`

**Interfaces:**
- Consumes: `useScoreboardRealtime`, `useRunningTextRealtime`, `useScoreboardStore`, `useRunningTextStore`, `getElementSceneId`, `RunningTextBar`
- Produces: Multi-scene `/obs/[token]?scene=main|scene-2|scene-3` and standalone `/obs/ticker/[token]` OBS Browser Sources.

- [ ] **Step 1: Upgrade `app/obs/[token]/page.tsx` to support `?scene=` multi-scene output**

- Read `scene` query param via `useSearchParams()` (wrapped in `<Suspense>` inside the page component for Next.js 16 static/dynamic compliance!), normalizing to `"main" | "scene-2" | "scene-3"` (default `"main"`).
- Resolve `activeScene` from `scenes` store; use `activeScene.backgroundImageUrl` (or `layout.backgroundImageUrl` for `"main"`) and `activeScene.isVisible` for independent visibility fading!
- Render Team 1 & Team 2 ONLY when `sceneId === "main"`.
- Filter `customElements` strictly by `getElementSceneId(el.metadata) === sceneId`.
- If `runningText.pinnedSceneId === sceneId`, render `<RunningTextBar mode="obs-pinned" />` docked to `top` / `center` / `bottom`.

- [ ] **Step 2: Create `app/obs/ticker/[token]/page.tsx` for standalone Running Text OBS Source**

- Transparent `html, body` styles (matching `app/obs/[token]/page.tsx`), invokes `useRunningTextRealtime(token)`.
- Exclusive output check: if `config.pinnedSceneId !== null`, render empty transparent container so no duplicate overlapping ticker appears on stream.
- Otherwise render `<RunningTextBar config={config} flashMessage={flashMessage} mode="obs-standalone" />` aligned to `config.dockPosition` (`items-start` / `items-center` / `items-end`) with full `vw` scaling.

- [ ] **Step 3: Run Full Verification Gate (Tests + Lint + TypeScript + Production Build)**

Run:
```powershell
bun test; Write-Host "TEST_EXIT=$LASTEXITCODE"; bun run lint; Write-Host "LINT_EXIT=$LASTEXITCODE"; npx tsc --noEmit; Write-Host "TSC_EXIT=$LASTEXITCODE"; bun run build; Write-Host "BUILD_EXIT=$LASTEXITCODE"
```
Expected:
- `TEST_EXIT=0` (all existing 30 tests + all new scene/ticker/store tests pass, 0 fail)
- `LINT_EXIT=0` (0 ESLint errors across the whole repo)
- `TSC_EXIT=0` (0 TypeScript errors)
- `BUILD_EXIT=0` (`next build` succeeds cleanly with `/obs/[token]` and `/obs/ticker/[token]` compiled)
