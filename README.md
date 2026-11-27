<p align="center">
  <img src="remotescoreboard/public/images/auth/simo-logo.png" width="120" height="120" alt="Velazta Remote Scoreboard logo">
</p>

<h1 align="center">Velazta Remote Scoreboard</h1>

<p align="center">
  <b>Real-time esports scoreboard overlay builder &amp; remote broadcast control panel.</b><br>
  Interactive 1920&times;1080 canvas preview, Figma-style gradient &amp; neon glow text styling, custom fonts,<br>
  countdown timers, and instant WebSocket sync directly to OBS Studio &amp; TikTok Live Browser Sources.
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Realtime%20Database-3ECF8E?style=flat-square&logo=supabase&logoColor=white">
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-3a3a3a?style=flat-square">
</p>

<p align="center">
  <a href="https://remote-scoreboard-velazta.vercel.app"><b>Live App</b></a> ·
  <a href="#a-look-around">A look around</a> ·
  <a href="#features">Features</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#broadcast-setup">Broadcast setup</a> ·
  <a href="#license-and-credits">License</a>
</p>

<br>

<p align="center">
  <img src="remotescoreboard/docs/images/shot-2-dashboard.jpg" alt="Velazta Remote Scoreboard Dashboard: 1920x1080 interactive canvas preview with neon gradient team names (VELLORA and 2GSWEET), animated scores, custom text labels, background uploader, OBS streaming browser source URL copy bar, and control tabs" width="100%">
  <br><sub><b>Live Broadcast Console</b>: drag-and-drop 1920&times;1080 canvas preview with neon gradient &amp; glow styling, instant OBS Browser Source link, and remote match controls.</sub>
</p>

<br>

> [!NOTE]
> **Built for live tournament operators &amp; streamers.** Control scores, team names, custom overlays,
> and countdown timers from a smartphone, tablet, or secondary PC — without touching the streaming PC
> running OBS Studio.

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <h3>⚡ Zero-delay real-time sync</h3>
      Powered by Supabase Realtime WebSockets (<code>broadcast</code> + <code>postgres_changes</code>) with fallback polling, pushing score, style, and timer updates straight to OBS without refreshing.
    </td>
    <td width="25%" valign="top">
      <h3>🎨 Figma-style text &amp; glow</h3>
      Customize team names, scores, timers, and custom text with solid fills, multi-stop linear gradients, angle rotation, esports presets, and multi-layer drop shadows.
    </td>
    <td width="25%" valign="top">
      <h3>📐 Interactive 1080p canvas</h3>
      Drag and drop any scoreboard element directly on the scaled 1920&times;1080 preview, fine-tune <code>X</code>/<code>Y</code>/<code>W</code> coordinates, upload custom backgrounds, and lock positions.
    </td>
    <td width="25%" valign="top">
      <h3>📱 Multi-device remote</h3>
      Designed as a remote control console. Hand the dashboard link to a match admin on mobile or tablet while OBS captures the clean overlay URL on the broadcast machine.
    </td>
  </tr>
</table>

<br>

## A look around

<table>
<tr>
<td width="50%" valign="top">
  <img src="remotescoreboard/docs/images/shot-1-hero.jpg" alt="Velazta Remote Scoring Overlay landing page for Violence District Tournament featuring dark minimal aesthetic and Create Custom CTA" width="100%">
  <p align="center"><sub><b>Landing &amp; Branding</b>: tournament-focused entry page with GSAP &amp; Lenis smooth motion</sub></p>
</td>
<td width="50%" valign="top">
  <img src="remotescoreboard/docs/images/shot-3-features.jpg" alt="Easy Setup visual preview with tablet overlay mockup and Main Feature cards highlighting Real-Time Sync, Custom Layout Control, and Multi-Device Access" width="100%">
  <p align="center"><sub><b>Easy Setup &amp; Core Pillars</b>: tablet broadcast preview, guided onboarding, and core capabilities</sub></p>
</td>
</tr>
</table>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Live Match Control</h3>
      Update Team 1 &amp; Team 2 names and scores in real time with animated digital-scramble text transitions and rolling score counters. Includes one-click <b>Swap Teams</b>, <b>Reset Scores</b>, <b>Reset to Default</b> (with confirmation modal), and an instant <b>Show / Hide Overlay</b> visibility toggle synced via broadcast channel.
    </td>
    <td width="50%" valign="top">
      <h3>Layout &amp; Typography Customization</h3>
      Upload your own 1920&times;1080 PNG/JPG scoreboard frame, drag elements visually or dial in exact coordinates and alignment (<code>left</code>, <code>center</code>, <code>right</code>, <code>justify</code>). Choose built-in fonts or upload custom <code>.ttf</code> / <code>.otf</code> / <code>.woff2</code> fonts that automatically inject into OBS Browser Sources.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Fill Gradients &amp; Neon Drop Shadows</h3>
      Dedicated <b>TextStyleModal</b> inspector with Solid &amp; Linear Gradient tabs, draggable multi-stop color bar, custom gradient angle, curated esports presets (<i>Cyber Magenta</i>, <i>Radiant Cyan</i>, <i>Champion Gold</i>), and multi-layer CSS <code>drop-shadow</code> effects separated cleanly for Chromium/CEF OBS compatibility.
    </td>
    <td width="50%" valign="top">
      <h3>Advanced Elements &amp; Synced Timer</h3>
      Add unlimited custom <b>Text+</b> labels (e.g., <i>GRANDFINAL</i>, <i>KILLER</i>, <i>SURVIVOR</i>, <i>SET 4</i>) with rotation and locking, plus custom <b>Image</b> overlays (sponsor logos, team badges). Includes a dedicated <b>Match Timer</b> overlay (<code>/obs/timer/[token]</code>) with Play/Pause/Reset, duration setup, and audio volume control.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Persistent Auto-Save</h3>
      Every edit is automatically debounced and persisted to Supabase PostgreSQL via Zustand state management, keeping layouts, team data, custom elements, and timers intact across browser refreshes.
    </td>
    <td width="50%" valign="top">
      <h3>Dedicated OBS Browser Sources</h3>
      Copy-ready overlay URLs (<code>/obs/[token]</code> and <code>/obs/timer/[token]</code>) with transparent backgrounds, responsive <code>16:9</code> viewport scaling, and dual WebSocket + polling resilience for uninterrupted streams.
    </td>
  </tr>
</table>

<br>

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router) &amp; [React 19](https://react.dev/) | Full-stack web UI, dashboard console, and OBS overlay routes |
| **Language** | [TypeScript 5](https://www.typescriptlang.org/) | End-to-end type safety across store, DB services, and text styles |
| **Styling &amp; Motion** | [Tailwind CSS v4](https://tailwindcss.com/), [GSAP](https://gsap.com/), [Lenis](https://lenis.darkroom.engineering/), [Lucide Icons](https://lucide.dev/) | Dark broadcast UI, smooth scroll, and live overlay transitions |
| **State Management** | [Zustand 5](https://zustand-demo.pmnd.rs/) | Reactive store for scoreboard layout, custom elements, and timer state |
| **Backend &amp; Realtime** | [Supabase](https://supabase.com/) (Auth, PostgreSQL, Storage, Realtime) | Persistent matches/layouts, font &amp; image hosting, and WebSocket sync |
| **Runtime / Tooling** | [Bun](https://bun.sh/) / Node.js | Fast package management and development scripts |

<br>

## Broadcast setup

1. Open the dashboard and sign in to access your match console.
2. Customize your scoreboard background, team colors, typography, and custom elements on the **1920&times;1080** canvas preview.
3. Copy your unique **Streaming Browser Source** URL (`/obs/[token]`) and optionally your **Match Timer** URL (`/obs/timer/[token]`).
4. Add a **Browser Source** in **OBS Studio** (or TikTok Live Studio), paste the link, and set the resolution to **`1920 x 1080`**.
5. Control scores, team names, timer playback, and overlay visibility remotely from any smartphone, tablet, or secondary PC in real time.

<br>

## License and credits

Distributed under the **MIT License**. See the repository for details.

<p align="center">
  <img src="remotescoreboard/public/images/auth/simo-logo.png" alt="Velazta Logo" width="32"><br>
  <sub>Built by <a href="https://github.com/Velazta">Velazta</a> for esports broadcasts &amp; live tournament overlays.</sub>
</p>

## Star history

[![Star History Chart](https://api.star-history.com/svg?repos=Velazta/RemoteScoreboardVelazta&type=Date&legend=top-left)](https://www.star-history.com/?repos=Velazta%2FRemoteScoreboardVelazta&type=date&legend=top-left)
