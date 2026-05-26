"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Clock3, ExternalLink, Pause, Play, UsersRound } from "lucide-react";
import clsx from "clsx";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { activityOptions } from "@/components/grupstudy/activity-options";
import { loadIdentity } from "@/components/grupstudy/client-state";
import type { ActivityMode, ClientIdentity, TrackingMode } from "@/components/grupstudy/types";
import {
  formatClock,
  memberAvatarPack,
  memberName,
  memberSprite,
  memberStatusText,
  statusForMode,
  timerDisplay,
} from "@/components/grupstudy/room-view-model";
import { activityRequiresRunningSession } from "@/lib/member-activity-policy";
import { companionPresenceControlPatch } from "@/lib/desktop-companion";
import { PixelSprite } from "@/components/pixel-avatar";

declare global {
  interface Window {
    grupstudyDesktop?: {
      openFullRoom: () => Promise<void>;
      openPopout: () => Promise<void>;
      moveCompanionBy?: (delta: { x: number; y: number }) => Promise<void>;
      setCompanionControlsOpen?: (open: boolean) => Promise<void>;
      setCompanionEnabled?: (enabled: boolean) => Promise<void>;
      setCompanionHideApp?: (enabled: boolean) => Promise<void>;
      setCompanionInputPassthrough?: (passthrough: boolean) => Promise<void>;
      setCompanionRoomActive?: (active: boolean) => Promise<void>;
      onCompanionCloseControls?: (callback: () => void) => () => void;
      platform: string;
    };
  }
}

function currentStopwatchSeconds(live: Doc<"roomPresence"> | undefined, now: number) {
  const base = live?.stopwatchElapsedSeconds ?? 0;
  const elapsed = live?.timerRunning && live.stopwatchStartedAt ? Math.max(0, Math.floor((now - live.stopwatchStartedAt) / 1000)) : 0;
  return base + elapsed;
}

function currentCountdownSeconds(live: Doc<"roomPresence"> | undefined, now: number) {
  const duration = live?.timerDurationSeconds ?? 25 * 60;
  const elapsed = live?.timerRunning && live.timerStartedAt ? Math.max(0, Math.floor((now - live.timerStartedAt) / 1000)) : 0;
  return Math.max(0, duration - elapsed);
}

function compactActivityLabel(mode: ActivityMode | undefined) {
  return activityOptions.find((option) => option.mode === mode)?.label ?? "Here";
}

export function PopoutCompanion() {
  const [identity, setIdentity] = useState<ClientIdentity | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const snapshot = useQuery(api.rooms.getSnapshot, identity?.roomId ? { roomId: identity.roomId } : "skip");
  const setPresence = useMutation(api.rooms.setPresence);
  const recordFocusSession = useMutation(api.rooms.recordFocusSession);

  useEffect(() => {
    setIdentity(loadIdentity());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const openFullRoom = () => {
    if (window.grupstudyDesktop) {
      void window.grupstudyDesktop.openFullRoom();
      return;
    }

    window.location.href = "/";
  };

  const members = snapshot?.members ?? [];
  const presence = snapshot?.presence ?? [];
  const profiles = snapshot?.profiles ?? [];
  const currentMember = members.find((member) => member._id === identity?.memberId);
  const currentPresence = presence.find((live) => live.memberId === identity?.memberId);
  const currentDisplay = timerDisplay(currentPresence, now);
  const currentMode = (currentPresence?.mode ?? "idle") as ActivityMode;
  const currentStatus = memberStatusText(currentPresence);
  const canControl = Boolean(identity && currentMember);

  async function patchPresence({
    mode = currentMode,
    running = Boolean(currentPresence?.timerRunning),
    trackingMode = (currentPresence?.trackingMode ?? "countdown") as TrackingMode,
    timerStartedAt,
    timerDurationSeconds,
    stopwatchStartedAt,
    stopwatchElapsedSeconds,
    focusLabel,
  }: {
    mode?: ActivityMode;
    running?: boolean;
    trackingMode?: TrackingMode;
    timerStartedAt?: number;
    timerDurationSeconds?: number;
    stopwatchStartedAt?: number;
    stopwatchElapsedSeconds?: number;
    focusLabel?: string;
  }) {
    if (!identity || !currentMember) return;
    const timerPatch = companionPresenceControlPatch(currentPresence, {
      trackingMode,
      timerStartedAt,
      timerDurationSeconds,
      stopwatchStartedAt,
      stopwatchElapsedSeconds,
    });
    await setPresence({
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: statusForMode(mode, running),
      mode,
      timerRunning: running,
      trackingMode,
      statusMessage: currentPresence?.statusMessage?.trim().slice(0, 96) ?? "",
      focusLabel: focusLabel ?? currentPresence?.focusLabel ?? "",
      ...(timerPatch.stopwatchStartedAt !== undefined ? { stopwatchStartedAt: timerPatch.stopwatchStartedAt } : {}),
      ...(timerPatch.stopwatchElapsedSeconds !== undefined ? { stopwatchElapsedSeconds: timerPatch.stopwatchElapsedSeconds } : {}),
      ...(timerPatch.timerStartedAt !== undefined ? { timerStartedAt: timerPatch.timerStartedAt } : {}),
      ...(timerPatch.timerDurationSeconds !== undefined ? { timerDurationSeconds: timerPatch.timerDurationSeconds } : {}),
    });
  }

  async function toggleTimer() {
    if (!identity || !currentMember) return;
    const trackingMode = (currentPresence?.trackingMode ?? "countdown") as TrackingMode;

    if (currentPresence?.timerRunning) {
      const pausedAt = Date.now();
      if (trackingMode === "stopwatch") {
        const elapsedSeconds = currentStopwatchSeconds(currentPresence, pausedAt);
        if (elapsedSeconds > 0) {
          await recordFocusSession({
            roomId: identity.roomId,
            memberId: identity.memberId,
            mode: currentMode,
            trackingMode,
            durationSeconds: elapsedSeconds,
            startedAt: currentPresence.stopwatchStartedAt ?? Math.max(0, pausedAt - elapsedSeconds * 1000),
            endedAt: pausedAt,
            interrupted: true,
            clientRecordId: `${identity.memberId}:${currentPresence.stopwatchStartedAt ?? pausedAt}`,
            ...(currentPresence.statusMessage ? { label: currentPresence.statusMessage.slice(0, 80) } : {}),
          });
        }
        await patchPresence({ running: false, trackingMode, mode: activityRequiresRunningSession(currentMode) ? "idle" : currentMode, stopwatchStartedAt: 0, stopwatchElapsedSeconds: elapsedSeconds, focusLabel: "" });
        return;
      }

      const remainingSeconds = currentCountdownSeconds(currentPresence, pausedAt);
      const duration = Math.max(0, (currentPresence?.timerDurationSeconds ?? 25 * 60) - remainingSeconds);
      if (duration > 0) {
        await recordFocusSession({
          roomId: identity.roomId,
          memberId: identity.memberId,
          mode: currentMode,
          trackingMode,
          durationSeconds: duration,
          startedAt: currentPresence.timerStartedAt ?? Math.max(0, pausedAt - duration * 1000),
          endedAt: pausedAt,
          interrupted: true,
          clientRecordId: `${identity.memberId}:${currentPresence.timerStartedAt ?? pausedAt}`,
          ...(currentPresence.statusMessage ? { label: currentPresence.statusMessage.slice(0, 80) } : {}),
        });
      }
      await patchPresence({ running: false, trackingMode, mode: activityRequiresRunningSession(currentMode) ? "idle" : currentMode, timerStartedAt: 0, timerDurationSeconds: remainingSeconds, focusLabel: "" });
      return;
    }

    const startedAt = Date.now();
    if (trackingMode === "stopwatch") {
      await patchPresence({ running: true, trackingMode, stopwatchStartedAt: startedAt, stopwatchElapsedSeconds: currentPresence?.stopwatchElapsedSeconds ?? 0 });
      return;
    }

    await patchPresence({
      running: true,
      trackingMode,
      timerStartedAt: startedAt,
      timerDurationSeconds: currentPresence?.timerDurationSeconds && currentPresence.timerDurationSeconds > 0 ? currentPresence.timerDurationSeconds : 25 * 60,
    });
  }

  async function chooseActivity(mode: ActivityMode) {
    if (activityRequiresRunningSession(mode) && !currentPresence?.timerRunning) return;
    await patchPresence({ mode });
  }

  return (
    <main className="min-h-screen overflow-hidden bg-shell text-ink">
      <section className="flex min-h-screen flex-col border-4 border-ink bg-paper shadow-insetPixel">
        <header className="flex items-center justify-between border-b-4 border-ink bg-white px-3 py-2">
          <div>
            <p className="font-pixel text-[10px] uppercase text-teal">Companion</p>
            <h1 className="font-pixel text-base uppercase">grupstudy</h1>
          </div>
          <button
            type="button"
            onClick={openFullRoom}
            className="grid size-10 place-items-center border-4 border-ink bg-honey shadow-pixel-sm"
            aria-label="Open full room"
          >
            <ExternalLink className="size-4" />
          </button>
        </header>

        <div className="grid gap-3 p-3">
          <section className="border-4 border-ink bg-[#d7efe7] p-3 shadow-pixel-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-pixel text-[10px] uppercase text-teal">Your timer</p>
                <div className="mt-1 flex items-center gap-2 font-pixel text-3xl tabular-nums">
                  <Clock3 className="size-5" />
                  {currentDisplay.text || "00:00"}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!canControl}
                  onClick={() => void toggleTimer()}
                  className={clsx(
                    "grid size-11 place-items-center border-4 border-ink shadow-pixel-sm disabled:cursor-not-allowed disabled:opacity-50",
                    currentPresence?.timerRunning ? "bg-[#f0a06d]" : "bg-moss text-white",
                  )}
                  aria-label={currentPresence?.timerRunning ? "Pause timer" : "Start timer"}
                >
                  {currentPresence?.timerRunning ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
                </button>
              </div>
            </div>
            <div className="mt-3 border-2 border-ink bg-white px-2 py-1 text-sm font-black text-plum">
              {canControl ? `${compactActivityLabel(currentMode)} · ${currentStatus}` : "Open the full room to join a session"}
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1">
              {activityOptions.map((option) => {
                const Icon = option.icon;
                const locked = activityRequiresRunningSession(option.mode) && !currentPresence?.timerRunning;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    disabled={!canControl || locked}
                    onClick={() => void chooseActivity(option.mode)}
                    className={clsx(
                      "grid h-9 place-items-center border-2 border-ink shadow-pixel-sm disabled:cursor-not-allowed disabled:opacity-40",
                      currentMode === option.mode ? "bg-honey" : "bg-white",
                    )}
                    aria-label={option.label}
                  >
                    <Icon className="size-4" />
                  </button>
                );
              })}
            </div>
          </section>

          <section className="min-h-0 border-4 border-ink bg-white">
            <div className="flex items-center justify-between border-b-4 border-ink px-3 py-2 font-pixel text-[11px] uppercase text-teal">
              <span className="flex items-center gap-2">
                <UsersRound className="size-4" />
                Room pulse
              </span>
              <span>{members.length} here</span>
            </div>
            <div className="grid max-h-[calc(100vh-260px)] gap-2 overflow-y-auto p-2">
              {members.length > 0 ? (
                members.map((member) => {
                  const live = presence.find((item) => item.memberId === member._id);
                  const display = timerDisplay(live, now);
                  const pack = memberAvatarPack(member, profiles);
                  const sprite = memberSprite(live, pack);
                  return (
                    <article key={member._id} className="grid grid-cols-[56px_1fr_auto] items-center gap-2 border-4 border-ink bg-paper p-2">
                      <div className="grid size-14 place-items-end border-4 border-ink bg-[#8ccfc0]">
                        <PixelSprite animation={sprite} playback={display.state === "running" ? "active" : "ambient"} className="h-12 [image-rendering:pixelated]" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black">{memberName(member, profiles)}</div>
                        <div className="mt-1 truncate text-[11px] font-black uppercase text-teal">{compactActivityLabel(live?.mode as ActivityMode | undefined)}</div>
                        <div className="mt-1 truncate text-xs font-black text-plum">{memberStatusText(live)}</div>
                      </div>
                      <div className="border-2 border-ink bg-white px-2 py-1 text-xs font-black tabular-nums">{display.text || formatClock(0)}</div>
                    </article>
                  );
                })
              ) : (
                <div className="grid min-h-40 place-items-center border-4 border-dashed border-ink bg-paper p-4 text-center text-sm font-black text-plum">
                  No active room yet
                </div>
              )}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
