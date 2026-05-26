# grupstudy

> Proof-of-work project, not polished product.

`grupstudy` is a guest-first shared focus room prototype built around lightweight presence instead of high-pressure communication. The core idea is simple: let people feel together while they work, without forcing calls, meetings, or constant chat.

## What It Does

The app gives each person a small room presence, a timer, a status, and a place to leave notes. You can enter as a guest, start a session quickly, invite other people in, and keep the room feeling alive through subtle presence states instead of “always-on” social pressure.

## Why I Built It

Most remote study or coworking tools either feel too empty or too demanding. I wanted to explore a middle ground:

- shared presence without jumping straight into voice or video
- guest-first entry so the room comes before account friction
- timers, statuses, and notes as the main collaboration surface
- a playful desktop companion that keeps the room present even when the main app is tucked away

## Core Features

- Guest-first room entry with optional account/auth flows layered on later
- Shared presence states for studying, reading, coding, breaks, away time, and reconnecting
- Countdown and stopwatch timers tied to room presence
- Lightweight room notes and personal notes
- Invite-based room access and friend-oriented room recovery flows
- Desktop companion pet with transparent always-on-top behavior and quick timer controls
- Sanitized demo sprite packs plus a small sprite export/stabilization toolchain

## Tech Stack

- Next.js App Router
- React 19
- TypeScript
- Tailwind CSS
- Convex for backend state, realtime sync, and auth plumbing
- Electron for the desktop wrapper and floating companion
- Bun for package management and test execution
- Python utilities for sprite parsing, export, and stabilization experiments

## Architecture

- `apps/web`: main website and room experience
- `apps/desktop`: Electron shell plus desktop renderer routes for the main room, popout, and floating pet
- `convex`: realtime backend for rooms, presence, notes, auth, and invites
- `packages/core`: shared room/timer/identity rules used across surfaces
- `tools`: sprite pipeline helpers for parsing sheets, exporting packs, and stabilizing frames
- `assets/demo-sprites`: sanitized generated source sheets used to replace private art in this public repo

## Interesting Technical Decisions

- Guest-first focus rooms: the app is designed so a room can be the starting point, not a reward after sign-up.
- Shared presence without calls/chats as the default: the room uses ambient states, timers, and notes first, with heavier communication intentionally de-emphasized.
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

- This repo ships with sanitized demo sprites, not the original private source art.
- The bundled audio track is a silent placeholder so the player UI remains wired without shipping third-party binaries.
- The auth email flow is wired for real providers, but the default sender/domain values are placeholders.
- The original private git history, internal launch docs, and production deployment notes were intentionally not published.
- Some flows are clearly product explorations rather than finished UX.

## Screenshots / GIF Placeholders

- `docs/media/room-overview.gif` — main web room walkthrough
- `docs/media/desktop-companion.png` — floating desktop pet and quick controls
- `docs/media/sprite-pipeline.png` — demo sprite sheets plus exported frame packs

## Public Repo Notes

This public version is meant to show product thinking, UI systems work, realtime room mechanics, the desktop companion concept, and the sprite pipeline. It is intentionally presented as a proof-of-work artifact rather than a production-ready app.
