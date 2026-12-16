# Dynamic Scoreboard Elements & Performance Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable dynamic live-scorable elements (Custom Counters like Generator + Extra Teams) in `Live Match Control`, unify layout & static overlay controls in `Layout Customization`, focus `Advanced Feature` on Timer, and harden Realtime/React performance.

**Architecture:** Extend `custom_elements` with `type: 'counter' | 'extra_team_name' | 'extra_team_score'` and a `metadata jsonb` column so all dynamic canvas items share one drag, styling, OBS rendering, and broadcast pipeline. Consolidate the 3 duplicate dashboard Supabase channels into one shared `realtimeHub`, add dirty-element diffing in `useAutoSave`, and optimize React rendering with atomic Zustand selectors, `React.memo`, and dynamic `TextStyleModal` loading.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, Zustand 5, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Bun (`bun test` for unit testing).

**Spec:** `docs/superpowers/specs/2026-12-16-dynamic-scoreboard-elements-design.md`

## Global Constraints

- Preserve existing `Team 1` / `Team 2` default cards, `Swap Teams`, `Reset to Default`, and `/obs/[token]` URL contract without breaking existing matches.
- Keep `getDropShadowFilter` on outer wrapper and `getTextFillStyle` on inner text/animated span for OBS CEF gradient compatibility.
- Do not add new third-party dependencies; use built-in `bun test` for unit tests.
- Never hardcode Supabase credentials in route handlers; read exclusively from `process.env`.
- Maintain a single shared Supabase Realtime channel per `obsToken` on the dashboard.
- All numeric counter updates must clamp safely to `[min, max]` (`min` defaults to `0`, `NaN` falls back to `min`).

## Review Focus

1. **Counter boundary & non-numeric input:** Typing empty string, negative numbers, or exceeding `max` in a counter input must clamp cleanly to `[min, max]` without producing `NaN` or breaking `AnimatedScore`.
2. **Orphaned Extra Team element on delete:** Deleting an Extra Team must remove BOTH `extra_team_name` and `extra_team_score` (sharing `groupId`) from Zustand and delete both rows from Supabase.
3. **Graceful DB degradation before SQL migration:** If `custom_elements.metadata` column or new `type` check constraint has not been migrated yet in Supabase, `upsertCustomElement` must log an actionable warning without crashing the dashboard or wiping in-memory state on OBS polling.
4. **Broadcast echo & channel cleanup:** Opening and unmounting dashboard components must cleanly ref-count and release the shared `realtimeHub` channel without leaking listeners or overwriting fresh broadcast state during polling.
5. **Reset Score semantics:** Clicking `Reset Score` must reset `team1.score`, `team2.score`, every `extra_team_score` to `0`, and every `counter` to `el.metadata?.min ?? 0` (not blindly `0` if `min` is positive), while leaving `text` and `image` elements untouched.

---

### Task 1: Shared Domain Helpers, Types & SQL Migration

**Files:**
- Create: `supabase/migrations/20261216_dynamic_scoring_elements.sql`
- Create: `lib/scoreboardHelpers.ts`
- Modify: `types/database.ts:1-82`
- Test: `lib/__tests__/scoreboardHelpers.test.ts`

**Interfaces:**
- Consumes: `types/database.ts` (`TextAlignment`)
- Produces:
  - `CustomElementType = "text" | "image" | "counter" | "extra_team_name" | "extra_team_score"` (in `types/database.ts`)
  - `CustomElementMetadata` interface (in `types/database.ts`)
  - `generateUUID(): string` (in `lib/scoreboardHelpers.ts`)
  - `formatTime(totalSeconds: number): string` (in `lib/scoreboardHelpers.ts`)
  - `clampCounterValue(raw: string | number, min?: number, max?: number | null): number` (in `lib/scoreboardHelpers.ts`)
  - `parseCounterValue(content: string, min?: number, max?: number | null): number` (in `lib/scoreboardHelpers.ts`)
  - `groupExtraTeams(elements: CustomElementState[]): Array<{ groupId: string; label: string; accentColor: string; nameEl: CustomElementState; scoreEl: CustomElementState }>` (in `lib/scoreboardHelpers.ts`)

- [ ] **Step 1: Write failing unit tests in `lib/__tests__/scoreboardHelpers.test.ts`**

```ts
import { describe, expect, test } from "bun:test";
import {
  generateUUID,
  formatTime,
  clampCounterValue,
  parseCounterValue,
  groupExtraTeams,
} from "../scoreboardHelpers";

describe("scoreboardHelpers", () => {
  test("generateUUID returns valid RFC4122 v4 UUID", () => {
    const id = generateUUID();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  test("formatTime formats seconds as MM:SS and clamps negative to 00:00", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(65)).toBe("01:05");
    expect(formatTime(-10)).toBe("00:00");
  });

  test("clampCounterValue enforces min, max, and NaN fallback", () => {
    expect(clampCounterValue(-3, 0, 5)).toBe(0);
    expect(clampCounterValue(9, 0, 5)).toBe(5);
    expect(clampCounterValue("abc", 1, 5)).toBe(1);
    expect(clampCounterValue(12, 0, null)).toBe(12);
    expect(clampCounterValue("3.7", 0, 5)).toBe(3);
  });

  test("parseCounterValue parses numeric strings safely", () => {
    expect(parseCounterValue("4", 0, 5)).toBe(4);
    expect(parseCounterValue("", 0, 5)).toBe(0);
  });

  test("groupExtraTeams pairs extra_team_name and extra_team_score by groupId", () => {
    const grouped = groupExtraTeams([
      { id: "1", type: "extra_team_name", content: "TEAM 3", x: 0, y: 0, width: 200, height: 60, align: "center", metadata: { groupId: "g1", label: "Team 3", accentColor: "#10b981" } },
      { id: "2", type: "extra_team_score", content: "2", x: 220, y: 0, width: 100, height: 60, align: "center", metadata: { groupId: "g1", label: "Team 3", accentColor: "#10b981" } },
      { id: "3", type: "counter", content: "5", x: 0, y: 100, width: 120, height: 60, align: "center", metadata: { label: "Generator" } },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].groupId).toBe("g1");
    expect(grouped[0].nameEl.id).toBe("1");
    expect(grouped[0].scoreEl.id).toBe("2");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test lib/__tests__/scoreboardHelpers.test.ts`
Expected: FAIL because `lib/scoreboardHelpers.ts` does not exist yet.

- [ ] **Step 3: Update `types/database.ts` and create `lib/scoreboardHelpers.ts` + SQL migration**

In `types/database.ts`:
- Export `CustomElementType` and `CustomElementMetadata`.
- Update `DbCustomElement.type` to `CustomElementType` and add `metadata?: CustomElementMetadata | null`.
- Align `DbMatch.status` to `"draft" | "live" | "archived" | "finished" | "paused"`.

In `lib/scoreboardHelpers.ts`:
- Implement `generateUUID`, `formatTime`, `clampCounterValue`, `parseCounterValue`, and `groupExtraTeams` using a single-pass `Map` lookup (`js-index-maps`).

In `supabase/migrations/20261216_dynamic_scoring_elements.sql`:
- Idempotently alter `public.custom_elements.color` to `TEXT`, add `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`, drop any legacy `CHECK` constraint on `custom_elements.type`, and add `custom_elements_type_check` allowing `('text', 'image', 'counter', 'extra_team_name', 'extra_team_score')`.

- [ ] **Step 4: Run tests and typecheck**

Run: `bun test lib/__tests__/scoreboardHelpers.test.ts` and `npx tsc --noEmit`
Expected: All 5 tests PASS; `tsc --noEmit` exits 0.

- [ ] **Step 5: Commit**

```bash
git add types/database.ts lib/scoreboardHelpers.ts lib/__tests__/scoreboardHelpers.test.ts supabase/migrations/20261216_dynamic_scoring_elements.sql
git commit -m "feat: add dynamic scoring types, helpers, and SQL migration"
```

---

### Task 2: Store Actions for Counters, Extra Teams & Scoped Reset

**Files:**
- Modify: `store/useScoreboardStore.ts:1-265`
- Test: `store/__tests__/useScoreboardStore.test.ts`

**Interfaces:**
- Consumes: `CustomElementType`, `CustomElementMetadata` (`types/database.ts`), `generateUUID`, `clampCounterValue`, `parseCounterValue` (`lib/scoreboardHelpers.ts`)
- Produces (on `ScoreboardStore`):
  - `addCustomElement(type: "text" | "image"): void`
  - `addCounterElement(options?: { label?: string; min?: number; max?: number | null; showLabel?: boolean }): string`
  - `addExtraTeam(options?: { name?: string; accentColor?: string }): string` (returns `groupId`; creates paired `extra_team_name` + `extra_team_score`)
  - `stepCounterElement(id: string, delta: number): void`
  - `setCounterElementValue(id: string, value: number): void`
  - `deleteExtraTeam(groupId: string): void`
  - `resetScores(): void` (resets `team1.score`, `team2.score`, `extra_team_score` to `0`, and `counter` to `metadata?.min ?? 0`)

- [ ] **Step 1: Write failing store tests in `store/__tests__/useScoreboardStore.test.ts`**

Test assertions:
- `addCounterElement({ label: "Generator", min: 0, max: 5 })` appends 1 `counter` element with `content: "0"`, `metadata.label: "Generator"`, `metadata.max: 5`.
- `stepCounterElement(id, 1)` increments `"0"` -> `"1"`; stepping past `max` clamps to `"5"`; stepping below `min` clamps to `"0"`.
- `addExtraTeam({ name: "TEAM 3" })` appends 2 elements (`extra_team_name` + `extra_team_score`) sharing the same `metadata.groupId`.
- `deleteExtraTeam(groupId)` removes both elements from `customElements` (leaving unrelated elements intact).
- `resetScores()` resets `team1.score` & `team2.score` to `0`, resets `extra_team_score` to `"0"`, resets a counter with `min: 1` to `"1"`, and leaves a `text` element (`content: "GRANDFINAL"`) unchanged.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test store/__tests__/useScoreboardStore.test.ts`
Expected: FAIL because new actions are undefined.

- [ ] **Step 3: Implement new actions in `store/useScoreboardStore.ts`**

- Replace duplicated UUID regex with `generateUUID()` from `lib/scoreboardHelpers.ts`.
- Add `metadata?: CustomElementMetadata` to `CustomElementState` and update `type: CustomElementType`.
- Implement `addCounterElement`, `addExtraTeam`, `stepCounterElement`, `setCounterElementValue`, `deleteExtraTeam` (calling `deleteCustomElementDb` for each removed element ID when `state.matchId` is set), and update `resetScores`.

- [ ] **Step 4: Run tests and typecheck**

Run: `bun test store/__tests__/useScoreboardStore.test.ts` and `npx tsc --noEmit`
Expected: PASS and exit 0.

- [ ] **Step 5: Commit**

```bash
git add store/useScoreboardStore.ts store/__tests__/useScoreboardStore.test.ts
git commit -m "feat(store): add counter and extra team actions with clamped reset"
```

---

### Task 3: Persistence, Shared Realtime Hub & Performance Hardening

**Files:**
- Create: `lib/supabase/realtimeHub.ts`
- Modify: `lib/supabase/dbUpdates.ts:77-139`
- Modify: `lib/supabase/scoreboardService.ts:194-210, 468-484`
- Modify: `hooks/useAutoSave.ts:1-205`
- Modify: `hooks/useTimerAutoSave.ts:1-109`
- Modify: `hooks/useScoreboardRealtime.ts:51-160`
- Modify: `app/auth/callback/route.ts:12-15`
- Test: `lib/supabase/__tests__/dbUpdates.test.ts`

**Interfaces:**
- Consumes: `createClient` (`lib/supabase/client.ts`), `DbCustomElement` (`types/database.ts`), `generateUUID` (`lib/scoreboardHelpers.ts`)
- Produces:
  - `getSharedObsChannel(obsToken: string): { channel: RealtimeChannel; release: () => void }` (in `lib/supabase/realtimeHub.ts` — ref-counted singleton per `obsToken`)
  - `upsertCustomElement` supporting `metadata?: CustomElementMetadata` with graceful fallback if `metadata` column is missing (`PGRST204` / `column`) or `type` check constraint rejects new types.
  - `useAutoSave` with dirty-element diffing (`prevCustomMapRef`) + instant broadcast of `team-state` (`team1`, `team2`) and `custom-elements`.
  - `useScoreboardRealtime` listening to `team-state` & `custom-elements` broadcasts, plus scoped `postgres_changes` filters once `matchId` / `layoutId` is known.

- [ ] **Step 1: Write unit tests for `dbUpdates` fallback & `realtimeHub` ref-counting**

Test assertions in `lib/supabase/__tests__/dbUpdates.test.ts`:
- Verifies serialization/fallback helper strips `metadata` when `PGRST204` / `column` error occurs and extracts primary hex when `character varying` error occurs.
- Verifies `computeDirtyElements(prevMap, nextElements)` returns only added or modified elements (0 items when identical, 1 item when 1 of 5 counters increments).

- [ ] **Step 2: Run test to verify it fails**

Run: `bun test lib/supabase/__tests__/dbUpdates.test.ts`
Expected: FAIL because helpers are not yet exported.

- [ ] **Step 3: Implement `realtimeHub`, `dbUpdates` metadata + fallbacks, `scoreboardService` metadata hydration, dirty-diff `useAutoSave`, unified `useTimerAutoSave`, filtered `useScoreboardRealtime`, and clean `auth/callback/route.ts`**

- In `app/auth/callback/route.ts:13-14`: remove hardcoded Supabase URL/key literals; use `process.env.NEXT_PUBLIC_SUPABASE_URL!` & `process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!` with missing-env guard.
- In `lib/supabase/scoreboardService.ts`: map `metadata: el.metadata ?? {}` in both `getOrCreateInitialMatch` and `getMatchByObsToken`.
- In `lib/supabase/realtimeHub.ts`: maintain a `Map<string, { channel, refCount, supabase }>` so `useAutoSave`, `useTimerAutoSave`, and `LiveMatchControl` share ONE channel per `obsToken`.
- In `hooks/useAutoSave.ts`: export pure `computeDirtyElements`, replace duplicate UUID generator with `generateUUID()`, use `getSharedObsChannel(obsToken)`, broadcast `team-state` immediately when `team1`/`team2` changes, and only upsert dirty `customElements`.
- In `hooks/useTimerAutoSave.ts`: switch to `getSharedObsChannel(obsToken)`.
- In `hooks/useScoreboardRealtime.ts`: handle `team-state` broadcast, preserve rich in-memory gradient/metadata during DB polling if DB has not migrated yet, and scope `postgres_changes` listeners to `match_id` once hydrated.

- [ ] **Step 4: Run all tests and typecheck**

Run: `bun test` and `npx tsc --noEmit`
Expected: All tests PASS; exit 0.

- [ ] **Step 5: Commit**

```bash
git add lib/supabase/realtimeHub.ts lib/supabase/dbUpdates.ts lib/supabase/scoreboardService.ts hooks/useAutoSave.ts hooks/useTimerAutoSave.ts hooks/useScoreboardRealtime.ts app/auth/callback/route.ts lib/supabase/__tests__/dbUpdates.test.ts
git commit -m "refactor(realtime): unify obs channel hub, add metadata persistence and dirty upsert diffing"
```

---

### Task 4: Live Match Control — Dynamic Counter & Extra Team Cards

**Files:**
- Create: `components/dashboard/DynamicScoringSection.tsx`
- Modify: `components/dashboard/LiveMatchControl.tsx:1-318`

**Interfaces:**
- Consumes: `useScoreboardStore` atomic selectors (`addCounterElement`, `addExtraTeam`, `stepCounterElement`, `setCounterElementValue`, `updateCustomElement`, `deleteCustomElement`, `deleteExtraTeam`), `groupExtraTeams`, `parseCounterValue` (`lib/scoreboardHelpers.ts`), `getSharedObsChannel` (`lib/supabase/realtimeHub.ts`)
- Produces:
  - `DynamicScoringSection` component (memoized sub-cards `CounterControlCard` & `ExtraTeamControlCard` + `+ Add Scoring Element` dropdown).

- [ ] **Step 1: Create `components/dashboard/DynamicScoringSection.tsx`**

- Memoize `CounterControlCard` and `ExtraTeamControlCard` (`React.memo`, `rerender-memo`).
- `CounterControlCard`: editable label input (`metadata.label`), `-` and `+` buttons calling `stepCounterElement`, direct numeric input calling `setCounterElementValue`, optional `min`/`max` quick inline controls, and delete button.
- `ExtraTeamControlCard`: renders paired `extra_team_name` (text input) + `extra_team_score` (`-` / numeric input / `+`) in the same visual language as `Team 1` / `Team 2`, with delete button calling `deleteExtraTeam(groupId)`.
- `+ Add Scoring Element` dropdown with 2 actions:
  - `Custom Counter` (default label `"Generator"`, `min: 0`, `max: null`)
  - `Extra Team` (default name `"TEAM 3"`, incrementing number based on existing extra teams)

- [ ] **Step 2: Integrate `DynamicScoringSection` & `getSharedObsChannel` into `components/dashboard/LiveMatchControl.tsx`**

- Replace standalone `supabase.channel(...)` block (`LiveMatchControl.tsx:55-76`) with `getSharedObsChannel(obsToken)`.
- Switch full-store destructuring (`LiveMatchControl.tsx:18-31`) to atomic Zustand selectors (`rerender-defer-reads`).
- Render `<DynamicScoringSection />` inside the `activeTab === "live"` branch right below the `Team 2` card.

- [ ] **Step 3: Verify TypeScript compilation**

Run: `npx tsc --noEmit`
Expected: Exit 0.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/DynamicScoringSection.tsx components/dashboard/LiveMatchControl.tsx
git commit -m "feat(dashboard): add dynamic counter and extra team controls in Live Match Control"
```

---

### Task 5: Unified Layout Customization & Focused Advanced Feature Tab

**Files:**
- Create: `components/dashboard/ElementPositionControls.tsx`
- Create: `components/dashboard/DynamicElementStyleCard.tsx`
- Modify: `components/dashboard/LayoutCustomization.tsx:1-273`
- Modify: `components/dashboard/CustomTextSettingCard.tsx:1-187`
- Modify: `components/dashboard/CustomImageSettingCard.tsx:1-229`
- Modify: `components/dashboard/TextStyleButton.tsx` (lazy-load `TextStyleModal` via `next/dynamic`)
- Modify: `components/dashboard/AdvancedFeaturePanel.tsx:1-122`
- Modify: `components/dashboard/TimerSettingCard.tsx:74-78` (use shared `formatTime`)

**Interfaces:**
- Consumes: `FontPicker`, `TextStyleButton`, `CustomTextSettingCard`, `CustomImageSettingCard`, `TimerSettingCard`, `formatTime` (`lib/scoreboardHelpers.ts`)
- Produces:
  - `ElementPositionControls` (shared `X / Y / W / Align / Lock` row used by `DynamicElementStyleCard`, `CustomTextSettingCard`, and `CustomImageSettingCard`)
  - `DynamicElementStyleCard` (font picker, `TextStyleButton`, size slider, rotation, `showLabel` toggle for `counter`, and `ElementPositionControls`)

- [ ] **Step 1: Create `ElementPositionControls.tsx` and `DynamicElementStyleCard.tsx`**

- Extract duplicated `X / Y / W`, 4-way alignment toggle, and Lock/Unlock button into `ElementPositionControls` wrapped in `React.memo`.
- Build `DynamicElementStyleCard` for `counter`, `extra_team_name`, and `extra_team_score` elements, including a `Show Label on OBS` toggle when `element.type === "counter"`.

- [ ] **Step 2: Refactor `CustomTextSettingCard.tsx`, `CustomImageSettingCard.tsx`, and lazy-load `TextStyleModal` in `TextStyleButton.tsx`**

- Replace duplicated position/alignment/lock blocks in `CustomTextSettingCard` & `CustomImageSettingCard` with `<ElementPositionControls />`.
- Dynamically import `TextStyleModal` inside `TextStyleButton.tsx` (`next/dynamic(..., { ssr: false })`, `bundle-dynamic-imports`) so the 795-line modal loads only when opened.

- [ ] **Step 3: Update `LayoutCustomization.tsx` and focus `AdvancedFeaturePanel.tsx`**

- In `LayoutCustomization.tsx`:
  - Switch to atomic Zustand selectors.
  - Add **Dynamic Scoring Elements** section listing `<DynamicElementStyleCard />` for every `counter`, `extra_team_name`, and `extra_team_score`.
  - Add **Custom Overlays (`Text+` & `Image`)** section with `+ Add Overlay` dropdown (`Text+` | `Image`) rendering `CustomTextSettingCard` & `CustomImageSettingCard`.
- In `AdvancedFeaturePanel.tsx`:
  - Remove `Text+` and `Image` creation/rendering (now cleanly owned by `Layout Customization`).
  - Keep **Match Timer** as the primary active special module with a clean Enable/Active card, plus a subtle disabled badge/info row noting upcoming V2 modules (*Animation Options* & *Separate Player Overlay*).
- In `TimerSettingCard.tsx`: reuse `formatTime` from `lib/scoreboardHelpers.ts`.

- [ ] **Step 4: Verify TypeScript compilation**

Run: `npx tsc --noEmit`
Expected: Exit 0.

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/ElementPositionControls.tsx components/dashboard/DynamicElementStyleCard.tsx components/dashboard/LayoutCustomization.tsx components/dashboard/CustomTextSettingCard.tsx components/dashboard/CustomImageSettingCard.tsx components/dashboard/TextStyleButton.tsx components/dashboard/AdvancedFeaturePanel.tsx components/dashboard/TimerSettingCard.tsx
git commit -m "feat(layout): unify dynamic scoring and overlay customization, focus Advanced Feature on Timer"
```

---

### Task 6: Canvas Preview & OBS Overlay Rendering + Final Verification

**Files:**
- Modify: `components/dashboard/ScoreboardPreview.tsx:140-500`
- Modify: `app/obs/[token]/page.tsx:155-205`
- Modify: `app/obs/timer/[token]/page.tsx:54-60` (use shared `formatTime`)

**Interfaces:**
- Consumes: `AnimatedScore`, `AnimatedTeamName`, `getTextFillStyle`, `getDropShadowFilter`, `parseCounterValue`, `formatTime`
- Produces: Unified rendering for all 5 `CustomElementType` values (`text`, `image`, `counter`, `extra_team_name`, `extra_team_score`) in both `ScoreboardPreview` and `/obs/[token]`.

- [ ] **Step 1: Update `ScoreboardPreview.tsx` for dynamic element rendering & React performance**

- Replace full-store destructuring (`ScoreboardPreview.tsx:150-160`) with atomic selectors.
- Stabilize `handlePointerDown` and `handleCustomPointerDown` by reading `useScoreboardStore.getState()` inside the callback (`[scale]` dependency only — `rerender-defer-reads`).
- Render `customElements` by `el.type`:
  - `"counter"` & `"extra_team_score"`: render `<AnimatedScore value={parseCounterValue(el.content, el.metadata?.min, el.metadata?.max)} align={el.align} style={getTextFillStyle(el.color)} />` (with optional inline label span when `el.type === "counter" && el.metadata?.showLabel`).
  - `"extra_team_name"`: render `<AnimatedTeamName value={el.content || "TEAM"} align={el.align} style={getTextFillStyle(el.color)} />`.
  - `"text"` & `"image"`: preserve existing rendering.
- Apply `accent = el.metadata?.accentColor || (el.type === "counter" ? "#06b6d4" : el.type.startsWith("extra_team") ? "#10b981" : "#eab308")` for clear canvas bounding boxes & `CoordBadge`.

- [ ] **Step 2: Mirror identical rendering logic in `app/obs/[token]/page.tsx` and reuse `formatTime` in `app/obs/timer/[token]/page.tsx`**

- In `app/obs/[token]/page.tsx:156-200`, render `"counter"`, `"extra_team_score"`, and `"extra_team_name"` with identical outer `filter: getDropShadowFilter(el.color)` + inner `style={getTextFillStyle(el.color)}` using `AnimatedScore` and `AnimatedTeamName`.
- In `app/obs/timer/[token]/page.tsx`, replace local `formatTime` with `formatTime` from `lib/scoreboardHelpers.ts`.

- [ ] **Step 3: Run full verification suite**

Run:
1. `bun test`
2. `npx tsc --noEmit`
3. `bun run lint`
Expected: All unit tests PASS, `tsc --noEmit` exits 0, lint passes without new errors.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/ScoreboardPreview.tsx app/obs/[token]/page.tsx app/obs/timer/[token]/page.tsx
git commit -m "feat(overlay): render dynamic counters and extra teams on preview canvas and OBS overlay"
```
