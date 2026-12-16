# 004 — Broadcast OBS Reveal, Copy Micro-Feedback & Canvas Center Snap Guides

- **Status**: DONE
- **Commit**: fd3b2ec
- **Severity**: MEDIUM
- **Category**: Missed Opportunities / Craft Polish
- **Estimated scope**: 4 files, additive high-craft broadcast polish

## Problem

1. **Copy Link micro-feedback** (`components/dashboard/StreamingSource.tsx:54` and `components/dashboard/TimerSettingCard.tsx:159`): swapping `Copy` -> `Check` happens as a hard instant cut with no confirmation transition.
2. **OBS Show/Hide Overlay** (`app/obs/[token]/page.tsx:81`): toggling `Visible / Invisible` uses only `transition-opacity duration-300`, feeling flat compared to broadcast-grade esports overlays.
3. **Canvas dragging in `ScoreboardPreview.tsx:189-250`**: dragging elements on the `1920x1080` preview gives coordinates, but has no magnetic center snap (`X = 960` center-axis / `Y = 540` middle-axis) or visual guide line, making symmetric esports layouts slow to align by eye.

## Target

1. **Blur-masked icon swap (`160ms var(--ease-out)`)** in `app/globals.css` (`.animate-icon-swap`: `from { opacity: 0; transform: scale(0.75); filter: blur(2px); } to { opacity: 1; transform: scale(1); filter: blur(0); }`), applied to the `Check` / `Copy` icons in `StreamingSource.tsx` and `TimerSettingCard.tsx`.
2. **Broadcast OBS reveal (`260ms var(--ease-out)`)** in `app/obs/[token]/page.tsx:80-86`: transition `opacity` + `transform` (`translateY(0)` when visible, `translateY(-10px)` when hidden) using `transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]` (GPU-only, zero layout cost in CEF/OBS).
3. **Magnetic Center Snap + Visual Guides (`ScoreboardPreview.tsx`)**:
   - While dragging any element (core or custom), if the element's horizontal center (`x + width / 2`) is within `10px` of `CANVAS_W / 2` (`960`), snap `x` to `Math.round(CANVAS_W / 2 - width / 2)` and display a subtle vertical cyan center hairline (`opacity: 1`, `transition-opacity duration-120`).
   - If the element's vertical top/center (`y`) is within `10px` of `CANVAS_H / 2` (`540`), snap `y` to `540` and display a horizontal center hairline.
   - Guide lines fade cleanly (`opacity-0` -> `opacity-100`, `pointer-events-none`) and clear immediately on `pointerup`.

## Repo conventions to follow

- `ScoreboardPreview.tsx` uses `CANVAS_W = 1920`, `CANVAS_H = 1080`, and reads live store state inside drag callbacks via `useScoreboardStore.getState()`.
- Keep `filter: blur()` strictly `<= 2px` (`AUDIT.md` performance rule: never > 20px).

## Steps

1. Add `@keyframes iconSwapIn` and `.animate-icon-swap` (`160ms var(--ease-out) both`) to `app/globals.css`, with reduced-motion override dropping scale/blur to opacity fade.
2. Edit `components/dashboard/StreamingSource.tsx` and `components/dashboard/TimerSettingCard.tsx`: wrap the `Check` and `Copy` icons with `key={copied ? "check" : "copy"}` and `className="w-4 h-4 animate-icon-swap"`.
3. Edit `app/obs/[token]/page.tsx:80-86`: upgrade the overlay visibility wrapper to `transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]` with `transform: isElementsVisible ? "translateY(0)" : "translateY(-10px)"`.
4. Edit `components/dashboard/ScoreboardPreview.tsx`:
   - Add `snapGuides` state (`{ vertical: boolean; horizontal: boolean }`).
   - Apply `10px` center-snap threshold inside both `handleMove` drag handlers (snapping element center `x + width / 2` to `960` and `y` to `540`, clearing guides on `handleUp`).
   - Render 2 lightweight `pointer-events-none` hairlines (`left: 50%` and `top: 50%`) inside the `1920x1080` canvas layer with `transition-opacity duration-150`.

## Boundaries

- Do NOT modify `useScoreboardRealtime.ts` or any Supabase broadcast payloads.
- Do NOT break gradient `getTextFillStyle` / `getDropShadowFilter` layering in `ScoreboardPreview.tsx` or `app/obs/[token]/page.tsx`.
- Holding `Shift` (or dragging > 10px away) must smoothly break out of snap without sticking.

## Verification

- **Mechanical**: `bun test`, `npx tsc --noEmit`, `npx eslint app/obs/[token]/page.tsx components/dashboard/ScoreboardPreview.tsx components/dashboard/StreamingSource.tsx` -> exit `0`.
- **Feel check**:
  - Click `Copy Link` in Streaming Browser Source and Timer Card: `Copy` -> `Check` swaps with a crisp `160ms` blur-masked pop.
  - Toggle `Invisible / Visible` while viewing `/obs/[token]`: overlay glides subtly (`10px`) + fades in `260ms`.
  - Drag a Counter or Team Name near the horizontal center of `ScoreboardPreview`: it snaps cleanly to center with a crisp vertical cyan hairline that disappears on release.
- **Done when**: All three polish upgrades work smoothly with zero TypeScript/lint errors and zero layout shift.
