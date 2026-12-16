# Design Spec: Dynamic Scoreboard Scoring Elements & Layout Refactor (V1)

**Date:** 2026-12-16  
**Scope:** Main Scoreboard (`/dashboard` & `/obs/[token]`)  
**Status:** Ready for Review

---

## 1. Intent & Why

Velazta Remote Scoreboard currently locks live match scoring to two fixed teams (`Team 1` and `Team 2`, each with a Name and Score) backed by strict constraints in `teams` and `layout_elements`. Asymmetric esports broadcasts (such as *Violence District* / *Dead by Daylight*-style tournaments) require additional live counters on the main scoreboard — e.g., **Generator** counters — as well as the flexibility to add extra teams beyond two, while keeping styling and canvas positioning unified in **Layout Customization** and reserving **Advanced Feature** for specialized modules like **Timer**.

---

## 2. Goals, Non-Goals & Deferred (V2)

### Goals (In Scope — V1)
1. **Dynamic Live Scoring Elements in `Live Match Control`:**
   - Keep `Team 1` and `Team 2` as default cards so existing matches, `Swap Teams`, and `Reset Score` remain intact.
   - Add an **`+ Add Element`** action in `Live Match Control` supporting:
     - **Custom Counter** (e.g., `GENERATOR`): editable label (dashboard reference + optional display on OBS), `- / +` step buttons, direct numeric input, optional `min` / `max` bounds (default `min: 0`, `max: null`), and delete action.
     - **Extra Team** (e.g., `Team 3`): single operator card in `Live Match Control` containing Team Name + `- / +` Score, backed by two independently positionable canvas elements (`extra_team_name` + `extra_team_score`) linked via `metadata.groupId`.
   - `Reset Score` resets Team 1, Team 2, Extra Team scores, and Custom Counters back to their `min` (default `0`).
2. **Unified `Layout Customization`:**
   - Keep default Team 1 & Team 2 Font Settings, Sizes, Colors/Effects, and Positioning.
   - Automatically list every **Custom Counter** and **Extra Team** (`Name` & `Score`) so operators can configure Font, Size, Gradient/Drop Shadow (`TextStyleButton`), `X / Y / W`, Alignment, Rotation, and Lock — and drag them directly on the `1920x1080` `ScoreboardPreview` canvas.
   - Relocate static **`Text+`** and **`Image`** overlay creation/cards into `Layout Customization` (under a dedicated *Custom Overlays* section) so all visual elements live in one tab.
3. **Focused `Advanced Feature` Tab:**
   - Keep `Advanced Feature` dedicated to special broadcast tools — starting with **Match Timer** (cleanly toggleable without being mixed with static text/images).
4. **Realtime & React Performance Hardening (`investigate-first` + `vercel-react-best-practices`):**
   - Consolidate the 3 duplicate `supabase.channel("obs-" + obsToken)` connections (`LiveMatchControl.tsx`, `useAutoSave.ts`, `useTimerAutoSave.ts`) into a single shared `realtimeHub`.
   - Broadcast `customElements` (including new counters & extra teams) and score updates with zero latency to `/obs/[token]`.
   - Use dirty-element diffing in `useAutoSave` so editing 1 counter only upserts that element instead of all elements.
   - Apply selective Zustand selectors, `React.memo` on element cards/canvas nodes, stable pointer-down callbacks via `useScoreboardStore.getState()`, and `next/dynamic` for `TextStyleModal`.
   - Add `match_id` filter on `postgres_changes` listeners in `useScoreboardRealtime` to prevent cross-match refetching.

### Non-Goals / Deferred (V2 Backlog)
- **Custom Player Overlay (`/obs/players/[token]`):** Separate OBS Browser Source for per-player name + hook counter — explicitly deferred to V2.
- **Animation Options Panel:** Configurable counting / text lettering animation presets inside `Advanced Feature` — deferred to V2.
- **Multi-Match / Preset Library:** Switching between multiple saved matches or exporting layout JSON — deferred to V2.

---

## 3. Architectural Approaches Considered

| Approach | Description | Trade-offs |
|---|---|---|
| **Approach A (Selected): Extend `custom_elements` with `counter` / `extra_team_name` / `extra_team_score` + `metadata jsonb`** | Reuse `custom_elements` as the unified dynamic canvas table, add `metadata jsonb NOT NULL DEFAULT '{}'::jsonb`, and relax any `type` check constraint via an idempotent SQL migration. | **Pros:** Single coordinate/drag/OBS/broadcast pipeline, minimal RLS surface, zero duplication across canvas & OBS rendering, instant compatibility with `TextStyleButton` and `AnimatedScore`.<br>**Cons:** Requires 1 SQL migration on Supabase (mitigated by graceful fallback if `metadata` column is not yet applied). |
| **Approach B (Rejected): New `scoring_elements` & `extra_teams` tables** | Create separate normalized tables for dynamic counters and extra teams. | **Pros:** Strict relational separation.<br>**Cons:** Doubles CRUD functions, doubles realtime subscriptions & polling joins, doubles drag/canvas rendering loops, and requires new RLS policies for every table. |

---

## 4. Data Model & Contracts

### 4.1 SQL Migration (`supabase/migrations/20261216_dynamic_scoring_elements.sql`)
- Expand `public.custom_elements.color` to `TEXT` (idempotent with `20261023_alter_custom_elements_color.sql`).
- Add `metadata jsonb NOT NULL DEFAULT '{}'::jsonb` to `public.custom_elements` if not exists.
- Drop any legacy `CHECK` constraint restricting `custom_elements.type` to `('text', 'image')` and replace with:
  `CHECK (type IN ('text', 'image', 'counter', 'extra_team_name', 'extra_team_score'))`.

### 4.2 TypeScript Types (`types/database.ts` & `store/useScoreboardStore.ts`)
```ts
export type CustomElementType =
  | "text"
  | "image"
  | "counter"
  | "extra_team_name"
  | "extra_team_score";

export interface CustomElementMetadata {
  label?: string;       // Operator-facing label, e.g. "Generator", "Team 3"
  min?: number;         // Counter lower bound (default 0)
  max?: number | null;  // Counter upper bound (null = unlimited)
  showLabel?: boolean;  // Whether OBS renders "LABEL: 0" or just "0"
  groupId?: string;     // Links extra_team_name + extra_team_score into 1 Live Match Control card
  accentColor?: string; // Card/canvas indicator color (e.g. "#06b6d4", "#10b981")
}
```
- `CustomElementState` adds `type: CustomElementType` and `metadata?: CustomElementMetadata`.
- For `type === "counter"` and `type === "extra_team_score"`:
  - `content` stores the numeric value as a string (`"0"`, `"5"`), rendered with `AnimatedScore` (supporting rolling transitions + gradient/drop-shadow).
  - If `type === "counter"` and `metadata?.showLabel` is `true`, canvas & OBS render the label beside/above the animated counter value.
- For `type === "extra_team_name"`:
  - `content` stores the team name string, rendered with `AnimatedTeamName` (digital scramble + gradient/drop-shadow).

---

## 5. UI Structure & Ownership Boundaries

1. **Tab 1 — `Live Match Control` (`components/dashboard/LiveMatchControl.tsx`)**
   - Default `Team 1` card, `Swap Teams` / `Reset Score` bar, default `Team 2` card.
   - Dynamic Scoring section (`components/dashboard/DynamicScoringSection.tsx`):
     - Renders grouped `ExtraTeamControlCard` (paired `extra_team_name` + `extra_team_score` by `groupId`) and standalone `CounterControlCard` (`type === "counter"`).
     - Includes **`+ Add Scoring Element`** dropdown (`Counter (e.g. Generator)` | `Extra Team`).
2. **Tab 2 — `Layout Customization` (`components/dashboard/LayoutCustomization.tsx`)**
   - Default Team 1 & Team 2 Font Settings, Sizes, Colors/Effects, & Positioning.
   - **Dynamic Scoring Layout** section: renders styling & position cards for every `counter`, `extra_team_name`, and `extra_team_score`.
   - **Custom Overlays (`Text+` & `Image`)** section: includes **`+ Add Overlay`** dropdown (`Text+` | `Image`) and renders `CustomTextSettingCard` & `CustomImageSettingCard`.
   - Shared `components/dashboard/ElementPositionControls.tsx` eliminates duplicated `X / Y / W / Align / Lock` UI.
3. **Tab 3 — `Advanced Feature` (`components/dashboard/AdvancedFeaturePanel.tsx`)**
   - Dedicated to **Match Timer** (`TimerSettingCard`) with clean Enable/Remove toggle and placeholder roadmap note for V2 (*Animation Options* & *Player Overlay Source*).
4. **Canvas & OBS Overlay (`ScoreboardPreview.tsx` & `app/obs/[token]/page.tsx`)**
   - Render `counter` & `extra_team_score` via `AnimatedScore` with `getDropShadowFilter` + `getTextFillStyle`.
   - Render `extra_team_name` via `AnimatedTeamName` with `getDropShadowFilter` + `getTextFillStyle`.
   - Dragging works seamlessly for all `CustomElementType` entries on the `1920x1080` canvas.

---

## 6. Boundaries & Constraints

- **Always do:** Preserve existing Team 1 / Team 2 DB columns & OBS URL (`/obs/[token]`); validate numeric bounds (`min` / `max`, finite integer fallback); run `bun test` and `npx tsc --noEmit` before completion.
- **Ask first:** Breaking changes to existing `teams`, `layouts`, or `match_timers` tables; adding new npm packages.
- **Never do:** Hardcode Supabase credentials in route handlers; subscribe to the same `obs-${obsToken}` channel multiple times on the same page; regress OBS CEF gradient text rendering (`getDropShadowFilter` outer + `getTextFillStyle` inner).

---

## 7. Verification Criteria

- Adding a **Counter** (`Generator`) in `Live Match Control` immediately renders on `ScoreboardPreview`, increments/decrements cleanly with `min`/`max` clamping, updates `/obs/[token]` in real time via broadcast, and persists across page refresh.
- Adding an **Extra Team** creates 1 operator card in `Live Match Control` and 2 independently draggable elements (`Name` & `Score`) on `ScoreboardPreview` / `Layout Customization` / `/obs/[token]`; deleting the Extra Team deletes both elements from store and DB.
- `Reset Score` resets Team 1, Team 2, Extra Team scores, and Counters to their lower bound (`min ?? 0`).
- `Text+` and `Image` overlays are accessible from `Layout Customization`; `Advanced Feature` stays cleanly focused on `Timer`.
- All unit tests (`bun test`) and TypeScript checks (`npx tsc --noEmit`) pass with zero errors.
