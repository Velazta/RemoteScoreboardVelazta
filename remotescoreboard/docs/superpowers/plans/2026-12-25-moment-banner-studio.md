# Player Moment Banner Studio (Remotion Live Overlay) Implementation Plan

**Goal:** Integrate 5 real-time PMGC/MLBB-style Remotion 1920x1080@60fps alpha-transparent player moment overlays into Velazta Remote Scoreboard with an interactive editable Preview Studio in Advanced Feature, instant Supabase Realtime Broadcast sync, Standalone `/obs/moment/[token]` source, and exclusive Pin-to-Scene (`S1`/`S2`/`S3`) support.

**Architecture:**
- Client-side real-time playback using `@remotion/player@4.0.551` + `remotion@4.0.551` + `@remotion/three@4.0.551` + `@react-three/fiber@9.8.2` + `three@0.188.0` + `zod@4.6.7`, loaded strictly via `next/dynamic(..., { ssr: false })` to preserve Next.js 16 Turbopack SSR safety and fast Dashboard load.
- Copy only lean alpha assets (~21.1 MB total): 9 `*_alpha.webm` killer models (`public/models/`) + default `player.png` & `iron-shield.png` (`public/remotion/`). Exclude 115 MB `.mp4` files.
- Port compositions into `components/remotion/` with browser-safe adaptations:
  - `resolveRemotionAsset(src)` replacing `staticFile(src)` for both Supabase public HTTPS URLs and local `/models/...` & `/remotion/...` paths.
  - Replace `<Interactive.Div>` + `<OffthreadVideo>` in `KillerFourKillsCard.tsx` with `<div>` + `<Html5Video muted loop />` while preserving calibrated framing and adding optional `playerAvatarScale/OffsetX/OffsetY` + `skipPreEntry` lightweight mode.
  - Remove `delayRender`/`cancelRender` crashes in browser playback of `SavingMomentOverlay.tsx` and pre-warm `loadShieldAssets()` when OBS mounts idle.
- Reuse existing single WebSocket `obs-${obsToken}` channel (`lib/supabase/realtimeHub.ts`) with `"request-moment-state"`, `"moment-state"`, `"moment-trigger"`, `"moment-stop"`.
- Support 5 separate templates: `killer-clutch-4k` (420f), `dagger-pop` (420f), `katana-parry` (420f), `senter-saving` (420f), `saving-moment` (414f).
- FIFO trigger queue (max 5) + unique `triggerId` + Force Stop/Clear button + exclusive output mode (`Standalone` vs `Pin to S1/S2/S3`).

## Tasks
1. **Packages & Assets:** Install Remotion/Three/R3F/Zod packages (`bun add`), copy 9 `*_alpha.webm` to `public/models/` and default PNGs to `public/remotion/`.
2. **Remotion Compositions & `MomentPlayer`:** Port `DaggerPopOverlay`, `KatanaParry`, `KillerClutch4K`, `SenterSaving`, `SavingMoment` into `components/remotion/`, add `resolveRemotionAsset.ts`, and build client-only `MomentPlayer.tsx` + `MomentOverlayRuntime.tsx`.
3. **Types, Helpers, Store & TDD Tests:** Create `types/momentBanner.ts`, `lib/momentBannerHelpers.ts`, `store/useMomentBannerStore.ts`, `lib/__tests__/momentBannerHelpers.test.ts`, `store/__tests__/useMomentBannerStore.test.ts`, and add `getObsMomentUrl` to `lib/sceneHelpers.ts`.
4. **Realtime Sync:** Add `"request-moment-state"` to `lib/supabase/realtimeHub.ts`, create `hooks/useMomentBannerAutoSave.ts` and `hooks/useMomentBannerRealtime.ts`, extend `hooks/useScoreboardRealtime.ts` to receive `moment-state`/`moment-trigger`/`moment-stop`, and mount `useMomentBannerAutoSave()` in `app/dashboard/page.tsx`.
5. **Dashboard Studio UI:** Build `components/dashboard/MomentBannerStudioCard.tsx` (antislop-ui single `#161618` card, 16:9 editable `<Player>` with Stage Jump pills `Intro 3D / Banner / Player Card / Exit Wipe / Play 7s`, 5-template selector, dynamic props + avatar upload + 9 killer picker + scale/offset sliders + accent colors + lightweight mode + exclusive output selector + Trigger Live / Stop buttons) and integrate into `components/dashboard/AdvancedFeaturePanel.tsx`.
6. **OBS Output Routes & Scene Pinning:** Create `app/obs/moment/[token]/page.tsx` (100% transparent idle, 0% idle GPU, auto-preload, exclusive output guard), wire pinned Moment Banner overlay into `app/obs/[token]/page.tsx` & `components/dashboard/ScoreboardPreview.tsx`, and run full verification gate (`bun test`, `bun run lint`, `npx tsc --noEmit`, `bun run build`).
