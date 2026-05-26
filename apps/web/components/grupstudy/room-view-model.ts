import type { Doc, Id } from "@/convex/_generated/dataModel";
import { activitySpriteForPresence, statusCopy } from "@/lib/member-activity-policy";
import { getSpriteAnimation, resolveAvatarPackId, type AvatarPackId } from "@/lib/sprite-data";
import { normalizeDurationSeconds } from "@/lib/grupstudy-ux";
import type { ActivityMode, PresenceStatus, RoomPosition, TimerVisualState, TrackingMode } from "@/components/grupstudy/types";

const shortDateTimeFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function formatClock(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function splitDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  return {
    hours: Math.floor(safeSeconds / 3600),
    minutes: Math.floor((safeSeconds % 3600) / 60),
    seconds: safeSeconds % 60,
  };
}

export function durationFromParts(hours: number, minutes: number, seconds: number) {
  return normalizeDurationSeconds(hours * 3600 + minutes * 60 + seconds);
}

export function formatShortDateTime(timestamp: number | undefined) {
  if (!timestamp) return "Now";
  return shortDateTimeFormat.format(new Date(timestamp));
}

export function statusForMode(mode: ActivityMode, timerRunning: boolean): PresenceStatus {
  if (mode === "away") return "away";
  if (mode === "snack" || mode === "rest") return "break";
  if (timerRunning && (mode === "study" || mode === "read" || mode === "code")) return "focusing";
  return mode === "idle" ? "online" : "idle";
}

export function memberName(member: Doc<"roomMembers">, profiles: Doc<"profiles">[]) {
  const profile = member.profileId ? profiles.find((item) => item._id === member.profileId) : null;
  return profile?.displayName ?? member.guestName ?? "Someone";
}

export function clampPosition(position: RoomPosition) {
  return {
    x: Math.max(4, Math.min(96, position.x)),
    y: Math.max(0, Math.min(42, position.y)),
  };
}

export function memberPosition(live: Doc<"roomPresence"> | undefined, index: number) {
  return {
    x: live?.positionX ?? 28 + ((index * 18) % 44),
    y: live?.positionY ?? 0,
  };
}

export function memberAvatarPack(member: Doc<"roomMembers"> | undefined | null, profiles: Doc<"profiles">[] = []) {
  const profile = member?.profileId ? profiles.find((item) => item._id === member.profileId) : null;
  return resolveAvatarPackId(profile?.avatarPack ?? member?.avatarPack);
}

export function personalTimerText(live: Doc<"roomPresence"> | undefined, now: number) {
  return timerDisplay(live, now).text;
}

export function timerDisplay(live: Doc<"roomPresence"> | undefined, now: number): { state: TimerVisualState; text: string; trackingMode?: TrackingMode } {
  if (!live?.trackingMode) return { state: "stopped", text: "" };
  if (live.trackingMode === "stopwatch") {
    const base = live.stopwatchElapsedSeconds ?? 0;
    const sinceStart = live.timerRunning && live.stopwatchStartedAt ? Math.max(0, Math.floor((now - live.stopwatchStartedAt) / 1000)) : 0;
    const total = base + sinceStart;
    return {
      state: live.timerRunning ? "running" : total > 0 ? "paused" : "stopped",
      text: total > 0 || live.timerRunning ? formatClock(total) : "",
      trackingMode: "stopwatch",
    };
  }
  const duration = live.timerDurationSeconds ?? 25 * 60;
  const elapsed = live.timerRunning && live.timerStartedAt ? Math.max(0, Math.floor((now - live.timerStartedAt) / 1000)) : 0;
  const remaining = Math.max(0, duration - elapsed);
  return {
    state: live.timerRunning ? "running" : duration > 0 ? "paused" : "stopped",
    text: duration > 0 || live.timerRunning ? formatClock(remaining) : "",
    trackingMode: "countdown",
  };
}

export function memberStatusText(live: Doc<"roomPresence"> | undefined) {
  return statusCopy(live) || "Here";
}

export function memberSprite(live: Doc<"roomPresence"> | undefined, pack: AvatarPackId) {
  return getSpriteAnimation(activitySpriteForPresence(live), pack);
}

export function messageAuthorName(message: Doc<"roomMessages">, profiles: Doc<"profiles">[]) {
  if (message.kind === "system") return "Room";
  return message.guestName ?? profiles.find((profile) => profile._id === message.profileId)?.displayName ?? "Someone";
}

export function messageMemberId(message: Doc<"roomMessages">, members: Doc<"roomMembers">[]) {
  if (message.memberId) return message.memberId;
  return members.find((member) => {
    if (message.profileId && member.profileId === message.profileId) return true;
    return !!message.guestName && member.guestName === message.guestName;
  })?._id;
}

export function visibleBubbleDuration(body: string) {
  return Math.min(11000, Math.max(3600, body.length * 95));
}
