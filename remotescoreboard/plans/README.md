# Motion & Interaction Improvement Plans

Generated via `improve-animations` audit against commit `fd3b2ec`.

| # | Plan | Severity | Status | Dependencies |
|---|---|---|---|---|
| 001 | [Motion Tokens, Reduced-Motion & Snappy Dashboard Entrances](001-motion-tokens-reduced-motion-and-dashboard-entrances.md) | HIGH | DONE | None |
| 002 | [Real Modal Entrances & Trigger-Anchored Popover Animations](002-real-modal-and-popover-origin-animations.md) | HIGH | DONE | 001 (`--ease-out` token) |
| 003 | [Snappy Score Roll, Eliminate `transition-all` & Tactile Press Feedback](003-snappy-interruptible-score-roll-and-tactile-press.md) | HIGH | DONE | 001 (`--ease-out` token) |
| 004 | [Broadcast OBS Reveal, Copy Micro-Feedback & Canvas Center Snap Guides](004-broadcast-obs-reveal-copy-microfeedback-and-canvas-snap.md) | MEDIUM | DONE | 001 (`--ease-out` token) |

## Recommended Execution Order

1. **001** first (establishes `--ease-out` / `--ease-in-out` tokens, reduced-motion guard, and fixes the 2s Header / double GSAP dashboard entrance).
2. **002** & **003** next (can run sequentially or in parallel — fixes dead modal animations, popover origins, rapid score roll, `transition-all`, and tactile press feedback).
3. **004** last (adds broadcast OBS reveal, Copy->Check micro-feedback, and 1920×1080 canvas magnetic center snap guides).
