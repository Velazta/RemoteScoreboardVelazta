# 001 — Motion Tokens, Reduced-Motion Support & Snappy Dashboard Entrances

- **Status**: DONE
- **Commit**: fd3b2ec
- **Severity**: HIGH
- **Category**: Purpose & Duration / Accessibility / Cohesion & Tokens
- **Estimated scope**: 5 files, focused motion refactor

## Problem

1. **No shared motion tokens or reduced-motion rules** in `app/globals.css:11-96`. Built-in easings and hardcoded curves are scattered, and `@media (prefers-reduced-motion: reduce)` is missing completely.
2. **2-second Header slide-down on every load** in `components/common/header.tsx:16-22` delays the navigation bar on `/dashboard`:

```tsx
/* components/common/header.tsx:16-22 — current */
if (headerRef.current) {
    gsap.fromTo(
        headerRef.current,
        { opacity: 0, y: -100 },
        { opacity: 1, y: 0, duration: 2, ease: "power3.out" }
    );
}
```

3. **Double-stacked GSAP entrance on `/dashboard`** in `app/dashboard/page.tsx:21-29` (800ms + 150ms stagger) AND `components/dashboard/LiveMatchControl.tsx:26-34` (450ms + 80ms stagger) delays operator readiness.
4. **Global Lenis smooth-scroll** in `components/SmoothScroll.tsx:5-16` runs unconditionally on `/dashboard` (where operators expect crisp native wheel response), on `/obs/*` (which never scrolls), and ignores `prefers-reduced-motion: reduce`.
5. **Tab indicator slider** in `components/dashboard/LiveMatchControl.tsx:88` uses built-in `ease-out` instead of strong `--ease-in-out` for on-screen movement.

## Target

- Define canonical Emil Kowalski motion tokens in `app/globals.css`:

```css
:root {
  --background: #0C0C0C;
  --foreground: #ededed;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --duration-press: 140ms;
  --duration-popover: 160ms;
  --duration-ui: 220ms;
}
```

- Add `@media (prefers-reduced-motion: reduce)` in `app/globals.css` that preserves subtle opacity fades (`180ms ease`) while eliminating positional sliding/flipping and pausing decorative marquees.
- Remove the 2-second Header entrance delay (`opacity: 1` immediately on `/dashboard`, fast `0.24s` fade/slide only on landing when reduced-motion is off).
- Remove the duplicate GSAP entrance from `components/dashboard/LiveMatchControl.tsx`, and tighten `app/dashboard/page.tsx` entrance to `0.24s` (`y: 12`, stagger `0.04s`, gated by `prefers-reduced-motion`).
- Disable `ReactLenis` in `components/SmoothScroll.tsx` when pathname starts with `/dashboard` or `/obs` or when `prefers-reduced-motion: reduce` matches.
- Use `ease-[cubic-bezier(0.77,0,0.175,1)]` (`var(--ease-in-out)`) on the tab indicator in `components/dashboard/LiveMatchControl.tsx:88`.

## Repo conventions to follow

- Global CSS custom properties and `@keyframes` live in `app/globals.css`.
- `components/dashboard/LiveMatchControl.tsx:27` already shows the `window.matchMedia("(prefers-reduced-motion: reduce)")` guard pattern.

## Steps

1. Edit `app/globals.css`:
   - Add `--ease-out`, `--ease-in-out`, `--ease-drawer`, `--duration-press`, `--duration-popover`, and `--duration-ui` inside `:root`.
   - Append a `@media (prefers-reduced-motion: reduce)` block that replaces slide/flip animations with a `180ms ease` opacity fade (`@keyframes reducedFadeIn { from { opacity: 0; } to { opacity: 1; } }`) and sets `.animate-marquee, .animate-marquee-pingpong { animation: none; }`.
2. Edit `components/common/header.tsx`:
   - Remove inline `style={{ opacity: 0 }}` on `<header>`.
   - Check `window.location.pathname.startsWith("/dashboard")` and `window.matchMedia("(prefers-reduced-motion: reduce)").matches`; skip GSAP animation completely on `/dashboard` or reduced motion, and use `{ opacity: 0, y: -16 } -> { opacity: 1, y: 0, duration: 0.24, ease: "power3.out" }` elsewhere.
3. Edit `app/dashboard/page.tsx`:
   - Gate `gsap.fromTo` on `!window.matchMedia("(prefers-reduced-motion: reduce)").matches`, using `{ opacity: 0, y: 12 } -> { opacity: 1, y: 0, duration: 0.24, stagger: 0.04, ease: "power3.out" }`.
4. Edit `components/dashboard/LiveMatchControl.tsx`:
   - Remove the redundant `gsap` import and entrance `useEffect` (lines 11 and 26-34).
   - Update the 3-tab slider indicator (`line 88`) to `transition-transform duration-[220ms] ease-[cubic-bezier(0.77,0,0.175,1)]`.
5. Edit `components/SmoothScroll.tsx`:
   - Read `usePathname()` from `next/navigation`. If `pathname?.startsWith("/dashboard")` or `pathname?.startsWith("/obs")`, render `<>{children}</>` directly without `ReactLenis`.
   - Also bypass `ReactLenis` when `prefers-reduced-motion: reduce` is active (safe via `useSyncExternalStore` or `options={{ lerp: 0.08, duration: 1.2, smoothWheel: true }}` only on landing routes).

## Boundaries

- Do NOT modify landing page sections (`components/landing/*`).
- Do NOT add new npm packages.
- Do NOT change any data fetching or Zustand store logic.

## Verification

- **Mechanical**: `bun test`, `npx tsc --noEmit`, `npx eslint app/dashboard/page.tsx components/common/header.tsx components/dashboard/LiveMatchControl.tsx components/SmoothScroll.tsx` -> all exit `0` with `0` errors.
- **Feel check**:
  - Open `/dashboard`: header and dashboard cards are interactive in under `250ms` with no sluggish 2-second drop-in.
  - Switch between `Live Match Control`, `Layout Customization`, and `Advanced Feature`: the sliding pill moves smoothly along `cubic-bezier(0.77, 0, 0.175, 1)`.
  - Scroll `/dashboard` with mouse wheel: instant native scroll (no Lenis lag).
  - Toggle `prefers-reduced-motion: reduce` in DevTools Rendering panel: positional entrances stop, opacity feedback remains.
- **Done when**: All checks above pass and no `duration: 2` GSAP entrance remains on `Header`.
