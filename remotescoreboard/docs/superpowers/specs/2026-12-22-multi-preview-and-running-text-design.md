# Design Spec: Multi-Preview Panel (Max 3 OBS Sources) & Running Text Studio

**Date:** 2026-12-22
**Project:** Velazta Remote Scoreboard (`remotescoreboard`)
**Status:** Approved (2026-12-22)
**Next Milestone After Approval:** Figma UI Design (aligned with existing `REMOTE SCORING` Figma file) -> Implementation Plan

---

## 1. Intent & Why

Esports broadcast operators running tournaments through Velazta Remote Scoreboard currently have a single `1920x1080` Scoreboard Preview tied to one OBS Browser Source (`/obs/[token]`) plus a standalone countdown timer (`/obs/timer/[token]`). In real live broadcasts, operators need to drive multiple independent overlay layers in OBS (for example: Main Scoreboard on top, a secondary Player/Hook or Sponsor overlay, and a Saweria-style Running Text ticker bar) from one control console without cramming everything onto one canvas or constantly switching tabs during high-speed matches.

This spec covers two coordinated features designed to work seamlessly together:
1. **Multi-Preview Panel & Multi-OBS Sources (Max 3 Total):** Expand the dashboard preview into a tabbed multi-scene switcher capped at **3 total scenes** (`S1: Main Scoreboard` permanent + up to 2 extra scenes), each with its own `1920x1080` canvas, background image, visibility toggle, and dedicated OBS Browser Source URL.
2. **Running Text Studio (Advanced Feature):** A broadcast marquee/ticker module inspired by **Saweria** live announcements and **Work Louder (`worklouder.cc`)** industrial kinetic typography, featuring 5 structured sections (Preview, Content, Display Mode, Animation, Style) and live OBS sync.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Support up to **3 total Preview Scenes** (`S1` Main Scoreboard permanent + `S2` and `S3` optional), each producing its own independent OBS Browser Source URL.
- Keep live match operation fast: operators can view and click controls across **All Scenes** simultaneously in `Live Match Control`, while clearly seeing and changing which scene (`S1` / `S2` / `S3`) owns each custom element.
- Keep `Layout Customization` uncluttered by scoping it automatically to the currently selected Preview Scene.
- Deliver a complete **Running Text Studio** in `Advanced Feature` covering:
  1. Live Preview Strip (with transparency checkerboard toggle & OBS URL)
  2. Content (Display text + multi-message queue, separator, badge, quick shoutout)
  3. Display Mode (`Regular`, `Glow`, `LED Matrix`, `Industrial Tape`, `Glass Pill`, `Outline`)
  4. Animation (Direction, Speed, Loop Gap, Edge Fade Mask, Play/Pause)
  5. Style (Text Fill/Gradient/Shadow, Background/Opacity/Border/Radius, Font Family/Custom Upload, Font Size, Letter Spacing)
- Preserve 100% backward compatibility with existing `/obs/[token]` links and unmigrated Supabase databases.
- Provide a concrete **Figma UI Design Blueprint** so the UI can be designed in Figma first before writing code.

### Non-Goals
- Unlimited scenes (> 3).
- Multiple independent Team 1 vs Team 2 match databases inside one user session.
- Live Saweria/Trakteer webhook integration or automated donation ingestion (deferred to a future iteration).
- Video/WebM background uploads inside preview canvases.

### Anti-Goals
- **Vertical canvas bloat:** Never stack 3 full `16:9` canvases vertically on the dashboard; operators on laptops/tablets must not scroll past 3 huge previews to reach score buttons.
- **Hidden live controls:** Never force operators to switch preview tabs just to increment Team 1 score (`S1`) and a custom counter (`S2`) during a live match.
- **Silent data loss on scene delete:** Deleting `S2` or `S3` must never silently destroy elements without warning.
- **Broken OBS CEF gradients:** Never apply `background-clip: text` gradients to an outer animated wrapper where `filter: drop-shadow(...)` is applied (must preserve the existing inner-span fill + outer-wrapper shadow rule).

---

## 3. Technical Constraints & Existing System Context

- **Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Zustand, Supabase (Postgres + Storage + Realtime).
- **Shared Realtime Channel:** All dashboard hooks and OBS pages share `obs-${obsToken}` via `lib/supabase/realtimeHub.ts`. New events (`scene-state`, `request-scene-state`, `ticker-state`, `request-ticker-state`, `ticker-flash`) must register on this single hub to prevent duplicate WebSocket connections.
- **Reusable Design Components:**
  - `FontPicker` (Google Fonts + custom `.ttf`/`.otf`/`.woff2` Supabase Storage upload + `injectFontFace`) must be reused directly in Running Text Style.
  - `TextStyleButton` + `TextStyleModal` (solid, linear gradient, multi-layer drop shadow via `lib/textStyleHelper.ts`) must be reused directly for Running Text fill/effects.
- **Existing OBS Routes:**
  - `/obs/[token]` currently renders Main Scoreboard (`app/obs/[token]/page.tsx`).
  - `/obs/timer/[token]` renders standalone Match Timer (`app/obs/timer/[token]/page.tsx`).
- **Database Schema Safety:** `custom_elements.metadata` is already `jsonb`. Storing `sceneId` inside `custom_elements.metadata` requires **no breaking schema change** to `custom_elements`. Scene metadata (`scenes[]`) and Running Text config (`ticker`) should persist via Supabase with `localStorage` + Realtime Broadcast fallback so the app works smoothly even before SQL migrations are executed.
- **Motion & Accessibility:** Animations must be GPU-composited (`transform: translate3d`, `opacity`), respect `@media (prefers-reduced-motion: reduce)`, avoid `transition-all`, and meet WCAG AA contrast on dark surfaces (`#0C0C0C` / `#141416` / `#1A1A1A`).
- **Figma Workflow Note:** The currently active `figma-dev-mode-mcp-server` is read-only. Inspecting existing `REMOTE SCORING` frames works immediately; writing new frames directly into Figma requires enabling the official Figma plugin (`antigravity-plugins-partners/plugin/figma`) or building from the blueprint below.

---

## 4. Approaches Considered & Selected

### Approach 1: Dedicated Advanced Feature Slots (Rejected)
Slot 1 stays Main Scoreboard; Slots 2 & 3 are locked to built-in Advanced Feature modules (Running Text, Timer).
- *Trade-off:* Simplest logic, zero changes to `Live Match Control`, but inflexible. Operators cannot build a freeform second overlay (e.g., Player Names + Hook Counters + custom background) using `+ Add Element`.

### Approach 2: Fully Isolated Multi-Scene Pages (Rejected)
Switching Preview Tab switches the entire dashboard below (`Live Match Control` and `Layout Customization`) to only show that scene's items.
- *Trade-off:* Clean canvas isolation, but hurts live match speed because operators must switch tabs back and forth to update Main Scoreboard (`S1`) and secondary counters (`S2`) during fast gameplay.

### Approach 3: Multi-Scene Preview + Unified Live Control with Scene Tag `S1/S2/S3` *(Selected by User)*
- **Preview Panel & OBS Source Bar** use a 3-slot Tab Switcher (`S1: Main` permanent + up to 2 extra scenes `S2`, `S3`). Each tab owns its own background image, `1920x1080` canvas preview, visibility toggle, and OBS Browser Source URL.
- **Live Match Control** defaults to **`All Scenes`** view so every live button stays one click away, with filter pills (`All` / `S1` / `S2` / `S3`) and an interactive **`S1`/`S2`/`S3` badge** on every custom element card to reassign it between scenes at any time. Clicking `+ Add Element` defaults its target scene to whichever preview tab is currently active.
- **Layout Customization** automatically filters to the active preview tab so styling cards never overwhelm the operator.
- **Running Text** lives in `Advanced Feature` with its own standalone OBS Browser Source (`/obs/ticker/[token]`, mirroring Timer) **and** an optional **"Pin to Scene"** control (`Standalone` / `S1` / `S2` / `S3`) so users can either layer it independently in OBS or embed it inside one of the 3 preview canvases.

---

## 5. Detailed Design — Module A: Multi-Preview Panel & Multi-OBS Sources

### 5.1 Scene Rules & Data Model

```ts
export type PreviewSceneId = "main" | "scene-2" | "scene-3";

export interface PreviewScene {
  id: PreviewSceneId;
  slotIndex: 1 | 2 | 3;
  name: string;                  // Default: "Main Scoreboard", "Scene 2", "Scene 3"
  accentColor: string;           // S1: "#a855f7", S2: "#0BE6C4", S3: "#F59E0B"
  backgroundImageUrl: string | null;
  isVisible: boolean;            // Per-scene OBS visibility toggle
  isLockedMain: boolean;         // true only for "main" (cannot be deleted)
}
```

- **Hard Cap:** `MAX_PREVIEW_SCENES = 3`.
  - `S1` (`id: "main"`) always exists and maps to existing `layout.backgroundImageUrl`, `team1`, `team2`, `elements` (`team1_name`, `team1_score`, `team2_name`, `team2_score`), and any `customElements` whose `metadata?.sceneId` is undefined or `"main"`.
  - Adding a preview creates the lowest unused slot (`"scene-2"`, then `"scene-3"`).
  - When `scenes.length === 3`, the `+ Add Preview` button displays `3/3 Max` in a disabled state with an informative tooltip.
- **Element Ownership (`CustomElementMetadata` extension):**
  - Add `sceneId?: PreviewSceneId` to `CustomElementMetadata` (defaults to `"main"` when omitted, guaranteeing 100% backward compatibility with existing records).
  - For Extra Teams (paired `extra_team_name` + `extra_team_score` sharing `groupId`), changing the scene badge moves **both paired elements together** atomically so a team's name and score never split across two OBS sources.
- **Deleting `S2` or `S3`:**
  - Opens a confirmation dialog showing how many elements currently belong to that scene.
  - Default action *(design call)*: **"Delete Scene & Move Elements to Main (S1)"**, with an explicit secondary option **"Delete Scene & Its Elements"** if the operator wants a clean wipe.
- **Per-Scene Visibility (`Invisible / Hide` Button — User Confirmed):**
  - The `Invisible` / `Visible` toggle is **strictly scoped to the currently active scene (`activeSceneId`)**, each with its own independent event/state (`sceneVisibility[sceneId]`).
  - Clicking `Invisible` while `S1` is active hides **only `S1`** (does not affect `S2` or `S3`).
  - Clicking `Invisible` while `S2` is active hides **only `S2`**, and while `S3` is active hides **only `S3`** (each scene broadcasts and persists its own independent visibility action).
  - Button label clearly reflects the active scene (e.g., `Hide S1 in OBS` / `Hide S2 in OBS` / `Show S2 in OBS`) so operators always know which OBS source will react.
- **Reset & Style Group Scope *(design call)*:**
  - `Reset Scores` remains global across all scenes (labeled `Reset All Scores` when multiple scenes exist) so starting a new match clears every score and counter reliably.
  - `Reset ke Default` resets `S1` (Main Scoreboard) defaults only and leaves `S2`/`S3` scenes and Running Text untouched (matching current preservation of Timer and custom elements).
  - `StyleGroupBoard` groups in `Layout Customization` are strictly **per-scene**; reassigning an element from `S1` to `S2` automatically ungroups it from `S1`'s style group to avoid invisible cross-scene side effects.

### 5.2 OBS Browser Source Routing & Live Sync

- **URL Scheme (Single Renderer, Zero Drift):**
  - `S1 (Main)`: `https://<domain>/obs/<obsToken>` (unchanged; `?scene=main` also resolves identically).
  - `S2`: `https://<domain>/obs/<obsToken>?scene=scene-2`
  - `S3`: `https://<domain>/obs/<obsToken>?scene=scene-3`
- **Why query param on `/obs/[token]` instead of a separate route tree:**
  - `app/obs/[token]/page.tsx` already handles font injection, coordinate scaling (`1920x1080` -> `%`/`vh`), `AnimatedTeamName`, `AnimatedScore`, gradient fills, and drop shadows.
  - Reading `searchParams.scene` (defaulting to `"main"`) renders:
    - If `sceneId === "main"`: Main background + Team 1/2 + `customElements` with `(el.metadata?.sceneId ?? "main") === "main"` + Running Text if pinned to `"main"`.
    - If `sceneId === "scene-2" | "scene-3"`: That scene's `backgroundImageUrl` + only `customElements` where `el.metadata?.sceneId === sceneId` + Running Text if pinned to that scene.
  - Each OBS Browser Source honors its own scene's `isVisible` flag (plus a global Hide All if triggered).
- **Realtime Sync:**
  - Broadcast `scenes` array on `realtimeHub` event `"scene-state"` whenever scenes are added, renamed, deleted, background changed, or visibility toggled; respond to `"request-scene-state"` when an OBS source subscribes.

### 5.3 Dashboard UI Behavior

1. **Preview Scene Tab Bar (Top of `ScoreboardPreview`):**
   - Left side: `SCOREBOARD PREVIEW` title + active scene indicator.
   - Tab Strip: `[● S1 Main Scoreboard (4)]` `[● S2 Player Overlay (2) ✎ ×]` `[+ Add Preview (2/3)]`.
   - Clicking a tab switches the `1920x1080` interactive drag-and-drop canvas, background uploader, and `StreamingSource` URL bar below it.
   - Clicking the pencil icon (or double-clicking tab name) on `S2`/`S3` opens inline rename (Enter to save, Escape to cancel).
   - Per-scene visibility button (`Visible` / `Hidden in OBS`) lives cleanly in the preview header or control bar so operators can hide `S2` without hiding `S1`.
2. **Dynamic `StreamingSource` Bar:**
   - Displays a colored scene pill matching the active tab (e.g., purple `S1 MAIN`, cyan `S2`, amber `S3`) before the URL input.
   - Shows the active scene's exact OBS URL and `Copy Link` button.
   - Includes a compact `"All Sources (N)"` expandable pill so operators setting up OBS can quickly copy all 2–3 URLs without switching tabs.
3. **`Live Match Control` Integration:**
   - Scene Filter Pill Row at the top of `LiveControlBoard`: `[All Scenes]` (default), `[S1 Main]`, `[S2 ...]`, `[S3 ...]`.
   - `+ Add Element` button shows a subtle target cue (e.g. `Adds to S2`) matching the active preview tab (or active filter if filtered to a specific scene).
   - Every Custom Counter, Custom Text, Extra Team, and Custom Image card displays a compact clickable Scene Badge (`S1 ▾` / `S2 ▾` / `S3 ▾`) to reassign its destination OBS source in 1 click. Team 1 & Team 2 display a static `S1` badge.
   - When filtering by `S2` or `S3`, Team 1/2 cards are hidden so only relevant controls show; when `All Scenes` is active, drag-to-group panels work seamlessly across all cards.
4. **`Layout Customization` Integration:**
   - Displays a top context banner: `Editing Layout for: [● S2 · Scene 2]` with quick tab pills to jump between scenes without scrolling back up.
   - `S1` shows default Team 1/2 styling + `StyleGroupBoard` for `S1` custom elements.
   - `S2`/`S3` hide the default Team 1/2 typography cards and show only `StyleGroupBoard` + Custom Image cards owned by that scene (with an empty-state prompt if no elements are assigned to that scene yet).

---

## 6. Detailed Design — Module B: Running Text Studio (Advanced Feature)

### 6.1 Aesthetic Direction (Saweria × Work Louder)

- **Saweria Broadcast Utility:** Instant readability over gameplay, clear highlight/shoutout capability, effortless OBS Browser Source layering, clean pause/resume & show/hide controls.
- **Work Louder (`worklouder.cc`) Visual DNA:** Tactile industrial hardware display aesthetics — crisp dark bezels (`#141416`), subtle micro-grid/LED dot texture option, bold geometric uppercase typography, sharp contrasting indicator pills, continuous GPU-smooth horizontal marquee motion.

### 6.2 Module Activation & OBS Output

- Lives inside `AdvancedFeaturePanel.tsx` alongside `AnimationOptionsCard` and `Match Timer Module` (can be toggled On/Off via `"Enable Running Text"` button, persisted in `localStorage` just like Timer).
- **Standalone OBS Source (Default):** `/obs/ticker/[token]` — transparent `1920x1080` or slim custom-height OBS Browser Source (e.g. `1920x140`) rendering the ticker bar cleanly at the configured vertical dock (`bottom` / `top` / `center`).
  - **Viewport Scaling *(design call)*:** `/obs/ticker/[token]` scales `fontSize`, `paddingY`, `loopGapPx`, and `speedPxPerSec` using **width-based `vw` relative to `1920px`** (`val / 1920 * 100vw`) rather than `vh`. This guarantees identical crisp typography whether the operator sizes the OBS Browser Source to `1920x1080` full-screen or a slim `1920x140` strip.
- **Optional Pin to Preview Scene *(design call — docked & exclusive)*:**
  - Selector: `Output Mode: Standalone (/obs/ticker) | Pin to S1 | Pin to S2 | Pin to S3`.
  - When pinned to a scene, Running Text renders as a **docked full-width strip** inside that scene using `dockPosition` (`top` / `center` / `bottom`) — not a freeform draggable box — keeping `ScoreboardPreview` interaction clean.
  - Output is **exclusive** to prevent accidental duplicate tickers on stream: when pinned to `S1`/`S2`/`S3`, `/obs/ticker/[token]` stays transparent/inactive and the Studio URL bar clearly displays a badge (`Pinned to S2 — rendered inside S2 OBS Source`).

### 6.3 The 5 Structured Studio Sections

#### 1. Live Preview Strip & Output Bar
- Real-time interactive marquee preview rendering the exact active Display Mode, Animation, and Style settings.
- Quick toolbar above/beside preview:
  - **Live / Hidden in OBS** toggle button (with glowing live dot when visible).
  - **Play / Pause** motion toggle.
  - **Canvas Backdrop Switcher:** Dark (`#0C0C0C`) vs Transparency Checkerboard (to verify alpha opacity before going live in OBS).
  - **Compact OBS Source Copy Bar:** `https://<domain>/obs/ticker/<obsToken>` + `Copy Link` + `Output Mode` dropdown (`Standalone` / `Pin to S1/S2/S3`).

#### 2. Content (Display Text & Queue)
- **Message Queue:** Supports 1 primary display text out of the box, plus `+ Add Message` to chain multiple rotating ticker announcements (each item has text input, active toggle switch, and remove button).
- **Separator Picker:** Choose divider between messages / loops: `•` (Dot), `//` (Work Louder Slash), `⚡` (Esports Bolt), `◆` (Diamond), `|` (Bar), or Custom text.
- **Prefix Tag / Badge (Optional):** Toggleable left-anchored fixed label (e.g., `LIVE`, `ANNOUNCEMENT`, `SPONSOR`, `SAWERIA`) with customizable label text and accent color so the scrolling text glides out cleanly from behind the badge.
- **Quick Shoutout / Flash Message (Improvisation):** Compact input + `Send Flash (10s)` button that temporarily interrupts the ticker with a high-contrast highlighted announcement (e.g., `"MATCH POINT — TEAM VIBE"`) and automatically resumes the regular loop afterward. *(Design call: If Running Text is currently `Hidden in OBS`, triggering `Send Flash (10s)` temporarily reveals the bar for 10s Saweria-alert style and auto-hides afterward.)*

#### 3. Display Mode (6 Visual Presets)
Visual card selector with miniature live-styled previews. *(Design call: Display Modes act as **non-destructive visual render treatments** layered over the user's Style settings — switching modes to preview never wipes custom `textColor` or `fontFamily`.)*
1. **`regular`** — Clean, sharp broadcast text with high legibility.
2. **`glow`** — Neon esports bloom effect (soft outer glow derived from text color / shadow settings).
3. **`led-matrix`** *(Work Louder inspired)* — Retro-modern hardware LED display bezel with subtle dot-matrix mask overlay and crisp monospace/display feel.
4. **`industrial-tape`** *(Work Louder inspired)* — High-contrast bold uppercase utility strip with crisp top/bottom hairline rules and angled hazard/accent badge feel.
5. **`glass-pill`** — Frosted dark glass capsule (`backdrop-blur`) with soft specular border, ideal for sleek lower-third broadcasts.
6. **`outline`** — Hollow kinetic typography (`-webkit-text-stroke`) with crisp edge contrast for energetic transitions. *(Design call: When paired with a Linear Gradient fill in `TextStyleModal`, OBS CEF cannot stroke a `background-clip: text` gradient cleanly, so `outline` automatically extracts the primary gradient stop hex via `extractFallbackColorHex` for the crisp stroke color.)*

#### 4. Animation
- **Direction Selector (4 modes):**
  - `left`: Classic continuous marquee Right → Left (default).
  - `right`: Reverse continuous marquee Left → Right.
  - `ping-pong`: Smooth bounce left-to-right within the bar bounds (ideal for shorter messages).
  - `vertical-up`: Broadcast headline ticker that slides messages upward one by one with pause dwell time.
- **Speed Control:**
  - Smooth slider (`20` to `240` px/s, or duration scale for vertical mode) + 3 quick presets: `Slow`, `Normal`, `Fast`.
- **Loop Gap:** Slider (`32px` to `240px`) controlling breathing room between repeated message cycles.
- **Edge Fade Mask:** Toggle switch enabling soft alpha fade at the left and right edges (`mask-image: linear-gradient(90deg, transparent, black 6%, black 94%, transparent)`) so text never clips harshly in OBS.

#### 5. Style *(User Confirmed: Reuse Existing Components & Match Codebase Theme)*
- **Dashboard Theme Parity & Anti-Slop Discipline:** Preserve the existing dashboard background (`/images/custompage/BACKGROUND_CUSTOM.png`), `font-montserrat` / `font-poppins` typography, and `#1A1A1A/80` / `#242424` surfaces. Flatten internal sections using spacing and hairline dividers rather than nested bordered boxes; reserve glow strictly for primary focal actions.
- **Text Color & Effects:** Reuse `TextStyleButton` + `TextStyleModal` (Solid, Linear Gradient, Multi-layer Drop Shadow — inner-span gradient safe for OBS CEF).
- **Background Fill & Opacity:** Reuse `TextStyleButton` + `TextStyleModal` so operators freely choose any Solid or Linear Gradient background fill (not limited to fixed swatches), paired with a **Transparent Background toggle**, **BG Opacity slider** (`0%` – `100%`, applied to a dedicated background layer behind the text so text stays 100% crisp), Corner Radius presets (`0px` / `12px` / `999px`), Vertical Padding (`8px` – `32px`), and OBS Dock Position (`Top` / `Center` / `Bottom`).
- **Typography:** Reuse `FontPicker` (Google Fonts library + Custom `.ttf`/`.otf`/`.woff2` upload to Supabase Storage), **Font Size slider** (`18px` – `84px`), **Letter Spacing** (`0` – `0.25em`), and **Uppercase** toggle.

### 6.4 Running Text Data Model

```ts
export type RunningTextDisplayMode =
  | "regular"
  | "glow"
  | "led-matrix"
  | "industrial-tape"
  | "glass-pill"
  | "outline";

export type RunningTextDirection = "left" | "right" | "ping-pong" | "vertical-up";
export type RunningTextDockPosition = "top" | "center" | "bottom";

export interface RunningTextMessageItem {
  id: string;
  text: string;
  enabled: boolean;
}

export interface RunningTextConfig {
  enabled: boolean;
  isVisible: boolean;
  isPlaying: boolean;
  pinnedSceneId: PreviewSceneId | null;   // null = Standalone OBS Source only
  dockPosition: RunningTextDockPosition;  // Used on /obs/ticker/[token]

  // Content
  messages: RunningTextMessageItem[];
  separator: string;
  showPrefixBadge: boolean;
  prefixBadgeText: string;
  prefixBadgeColor: string;

  // Display Mode
  displayMode: RunningTextDisplayMode;

  // Animation
  direction: RunningTextDirection;
  speedPxPerSec: number;                  // 20..240
  loopGapPx: number;                      // 32..240
  edgeFade: boolean;

  // Style
  textColor: string;                      // Solid hex or serialized TextStyleConfig JSON
  transparentBg: boolean;
  bgColor: string;
  bgOpacity: number;                      // 0..100
  showBorder: boolean;
  borderColor: string;
  borderRadius: number;                   // 0..999
  paddingY: number;                       // 8..32
  fontFamily: string;
  customFontUrl: string | null;
  fontSize: number;                       // 18..84
  letterSpacingEm: number;                // 0..0.25
  uppercase: boolean;
}
```

---

## 7. Figma UI Design Blueprint (Immediate Next Step)

Before writing implementation code, we will design the UI frames following Velazta Remote Scoreboard's existing Figma visual language (`REMOTE SCORING` page):
- **Palette:** Base Canvas `#0C0C0C`, Elevated Card `#141416` / `#1A1A1A`, Subtle Border `rgba(255,255,255,0.10)`, Primary Accent `#A855F7` (Purple / S1), Secondary Accent `#0BE6C4` (Cyan / S2), Tertiary Accent `#F59E0B` (Amber / S3), Text Primary `#FFFFFF`, Text Muted `#A1A1AA`.
- **Typography:** Headings `Montserrat` (Bold/SemiBold, uppercase wide tracking), Body/Controls `Poppins`, Coordinates/URLs/Badges `JetBrains Mono`.
- **Planned Figma Frames (1440px Desktop + 1920x1080 OBS Output):**
  1. **`01 — Multi-Preview & Scene Switcher Dashboard`**:
     - `ScoreboardPreview` upgraded with the 3-tab Scene Bar (`S1 Main`, `S2 Player Overlay`, `+ Add Preview 2/3`), inline rename state, and `3/3 Max` limit state.
     - `StreamingSource` upgraded with colored Scene Pill + dynamic OBS URL + `All Sources` popover.
     - `LiveMatchControl` upgraded with Scene Filter pills (`All Scenes | S1 | S2 | S3`), `+ Add Element (→ S2)` target cue, and element card Scene Badges (`S1 ▾` / `S2 ▾`).
     - `LayoutCustomization` scoped header (`Editing Layout for: S2`).
  2. **`02 — Running Text Studio (Advanced Feature)`**:
     - Full studio card showing all 5 clear sections: (1) Live Preview Strip + Dark/Checkerboard toggle + OBS Link, (2) Content Queue + Separator + Prefix Badge + Quick Flash trigger, (3) 6-card Display Mode visual grid (`Regular`, `Glow`, `LED Matrix`, `Industrial Tape`, `Glass Pill`, `Outline`), (4) Animation controls (Direction pills, Speed slider + presets, Loop Gap, Edge Fade), (5) Style controls (Text Fill button, Background/Opacity/Border/Radius, FontPicker + Size slider).
  3. **`03 — Running Text Display Mode Showcase & OBS Outputs (1920×1080)`**:
     - Side-by-side visual renders of all 6 Running Text display modes on transparent/game backdrop + 3 simultaneous OBS Browser Source outputs (`S1 Main`, `S2 Extra`, `Ticker Standalone`).

---

## 8. Persistence, Migration & Builder Decisions

### Left to the Builder (Implementation Phase)
- Exact SQL migration schema for storing `preview_scenes` and `running_text_config` (either as dedicated tables `match_scenes` + `match_tickers` or JSONB columns on `matches` — whichever integrates cleanest with existing Supabase RLS policies while preserving `localStorage` + broadcast fallback).
- Exact CSS keyframe math for seamless dual-track marquee looping (`translate3d`) so changing `speedPxPerSec` or `messages` never causes visual jump glitches.
- Unit tests (`bun test`) covering scene cap enforcement (`<= 3`), Extra Team paired scene reassignment, orphaned element migration on scene delete, and `normalizeRunningTextConfig` bounds clamping.
