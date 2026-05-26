# grupstudy

> Proof-of-work project, not polished product.

`grupstudy` is a guest-first shared focus room prototype built around ambient presence instead of high-pressure communication. The core idea is simple: help people feel productive together without making calls, meetings, or constant chat the default.

## What It Does

The app gives each person a live room presence with a timer, status, avatar, notes, and light chat. You can enter as a guest, start quickly, invite other people in, and keep the room feeling active through subtle shared signals instead of “always-on” social pressure.

## Why I Built It

Most shared focus tools either feel too empty or too demanding. I wanted to explore a middle ground:

- ambient presence without jumping straight into voice or video
- guest-first entry so the room comes before account friction
- live status, timer, avatar, notes, and light chat as the main collaboration surface
- a desktop companion pet that keeps the room present even when the main app is tucked away

## Core Features

- Guest-first room entry with optional account/auth flows layered on later
- Ambient room presence with live status, timer, and avatar states
- Countdown and stopwatch timers tied to room presence
- Lightweight room notes, personal notes, and light chat
- Invite-based room access and friend-oriented room recovery flows
- Desktop companion pet with transparent always-on-top behavior and quick timer controls
- Custom avatar sprite packs plus a small sprite export/stabilization toolchain

## Tech Stack

- Next.js App Router
- React 19
- TypeScript
- Tailwind CSS
- Convex for backend state, realtime presence sync, notes, invites, and auth plumbing
- Electron for the desktop wrapper and floating companion
- Bun for package management and test execution
- Python utilities for sprite parsing, export, and stabilization experiments

## Architecture

- `apps/web`: main website and room experience
- `apps/desktop`: Electron shell plus desktop renderer routes for the main room, popout, and floating pet
- `convex`: Convex-backed realtime state for rooms, presence, notes, auth, and invites
- `packages/core`: shared room/timer/identity rules used across surfaces
- `tools`: sprite pipeline helpers for parsing sheets, exporting packs, and stabilizing frames
- `assets/sprites`: source sheets, experiments, and pipeline artifacts that feed the runtime avatar packs

## Interesting Technical Decisions

- Guest-first focus rooms: the room can be the starting point, not a reward after sign-up.
- Ambient presence before calls/chats: the room uses status, timers, avatars, notes, and light chat first, with heavier communication intentionally de-emphasized.
- Timer-aware presence: “focusing”, “break”, “away”, and related states are derived from activity plus timer state rather than treated as disconnected UI flags.
- Sprite playback uses PNG frame sequences: this keeps animation crisp, deterministic, and reusable across the web room and desktop companion.
- Desktop companion as a separate surface: the floating pet uses Electron window controls and a small bridge API so the room can stay visible without the full app taking over the screen.

## Setup

1. Install dependencies:

   ```bash
   bun install
   ```

2. Copy the env template and fill in your own Convex/auth values:

   ```bash
   cp .env.example .env.local
   ```

3. Start Convex in one terminal:

   ```bash
   bunx convex dev
   ```

4. Start the web app:

   ```bash
   bun run dev
   ```

5. Optional: run the desktop shell and floating companion:

   ```bash
   bun run desktop:dev
   ```

## Known Rough Edges

- The bundled audio track is a silent placeholder so the player UI remains wired without shipping third-party binaries.
- The auth email flow is wired for real providers, but the default sender/domain values are placeholders.
- The original private git history, internal launch docs, and production deployment notes were intentionally not published.
- Some flows are clearly product explorations rather than finished UX.

## Screenshots / GIFs

### Guest-first room flow

![Guest-first room flow](docs/media/room-overview.gif)

### Shared presence, timers, statuses, and notes

![Room overview](docs/media/room-overview.png)

### Desktop companion pet

![Desktop companion](docs/media/desktop-companion.png) 

### Sprite pipeline

![Sprite pipeline](docs/media/sprite-pipeline.png)

## Public Repo Notes

This public version is meant to show the product thinking, Convex-backed realtime room mechanics, the desktop companion concept, and the sprite pipeline behind a shared focus / ambient presence product. It keeps the proof-of-work story intact while stripping out private history, internal context, and deployment details that did not belong in a public artifact.
