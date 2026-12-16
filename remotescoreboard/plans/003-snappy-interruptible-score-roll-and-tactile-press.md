# 003 — Snappy Score Roll, Eliminate `transition-all` & Tactile Press Feedback

- **Status**: DONE
- **Commit**: fd3b2ec
- **Severity**: HIGH
- **Category**: Interruptibility / Easing / Performance / Physicality
- **Estimated scope**: 7 files, CSS + button transition cleanup

## Problem

1. `app/globals.css:58-87`: `.animate-slide-up-in/out` and `.animate-slide-down-in/out` run for **400ms** (matching `setTimeout(..., 400)` in `AnimatedScore.tsx:39`), which makes rapid `+1` score clicks feel sluggish and restart mid-flight; `.animate-flip-out` (`globals.css:81`) uses an **`ease-in`** curve (`cubic-bezier(0.55, 0.085, 0.68, 0.53)`).
2. `transition-all` is used across `TimerSettingCard.tsx` (lines 122, 197, 205, 216), `TextStyleModal.tsx` (lines 297, 308, 480, 580, 624, 783), `AdvancedFeaturePanel.tsx` (line 60), `StreamingSource.tsx` (line 52), and `CustomImageSettingCard.tsx` (line 143), causing unintended layout/shadow transitions off-GPU.
3. Score `- / +` and action buttons in `LiveControlBoard.tsx` and `LiveMatchControl.tsx` apply `active:scale-[0.98]` while only transitioning `transition-colors` (so `transform` snaps in 0ms instead of crisp tactile press feedback).

## Target

- In `app/globals.css`:
  - Update `.animate-slide-up-in/out` and `.animate-slide-down-in/out` to `220ms var(--ease-out) forwards` (`cubic-bezier(0.23, 1, 0.32, 1)`).
  - Update `.animate-flip-out` and `.animate-flip-in` to `220ms var(--ease-out) forwards` (eliminating `ease-in`).
- In `components/dashboard/AnimatedScore.tsx`:
  - Sync cleanup timeout from `400` to `220` ms so consecutive rapid `+1` clicks settle crisply without stale overlap.
- Replace every `transition-all` in the 5 dashboard files listed above with explicit properties: `transition-[color,background-color,border-color,transform] duration-150`.
- Update primary tactile buttons in `LiveControlBoard.tsx` and `LiveMatchControl.tsx` from `transition-colors` + `active:scale-[0.98]` to `transition-[transform,background-color,border-color,color] duration-[140ms] active:scale-[0.97]`.

## Repo conventions to follow

- `components/dashboard/LiveControlBoard.tsx` uses `FOCUS_RING` and explicit property transitions (`transition-[height,background-color,border-color]`).
- Motion tokens (`var(--ease-out)`) live in `app/globals.css` (from Plan `001`).

## Steps

1. Edit `app/globals.css`: change score slide keyframes duration from `0.4s cubic-bezier(0.16, 1, 0.3, 1)` to `220ms var(--ease-out)` and change `.animate-flip-out` / `.animate-flip-in` to `220ms var(--ease-out)`.
2. Edit `components/dashboard/AnimatedScore.tsx:39`: update `setTimeout(..., 400)` to `220`.
3. Replace `transition-all` with explicit GPU/color property transitions in:
   - `components/dashboard/TimerSettingCard.tsx`
   - `components/dashboard/TextStyleModal.tsx`
   - `components/dashboard/AdvancedFeaturePanel.tsx`
   - `components/dashboard/StreamingSource.tsx`
   - `components/dashboard/CustomImageSettingCard.tsx`
4. Edit `components/dashboard/LiveControlBoard.tsx` and `components/dashboard/LiveMatchControl.tsx`: add `transform` to button transition lists wherever `active:scale-[...]` is present (`transition-[transform,background-color,border-color,color] duration-[140ms] active:scale-[0.97]`).

## Boundaries

- Do NOT modify `AnimatedTeamName.tsx` scramble logic.
- Do NOT touch landing page components (`components/landing/*`).

## Verification

- **Mechanical**: `bun test`, `npx tsc --noEmit`, `git grep "transition-all" -- components/dashboard` (expected: 0 hits).
- **Feel check**:
  - Rapidly click `+` 5 times on Team 1 Score and a Custom Counter: each roll finishes cleanly in `220ms` and each button press smoothly scales down to `0.97` and snaps back.
  - Inspect Computed `transition-property` on `StreamingSource` and `TimerSettingCard` buttons: no `all`.
- **Done when**: Zero `transition-all` hits remain in `components/dashboard/` and score roll feels crisp under rapid clicking.
