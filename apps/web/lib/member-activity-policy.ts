export type ActivityModeLike = "idle" | "study" | "read" | "code" | "snack" | "rest" | "away";
export type PresenceStatusLike = "online" | "focusing" | "break" | "idle" | "away" | "offline" | "reconnecting";
export type SpriteModeLike = "idle" | "reading" | "coding_work" | "eating" | "offline";
export type TrackingModeLike = "countdown" | "stopwatch";

export type PresenceLike = {
  mode?: ActivityModeLike;
  status?: PresenceStatusLike;
  timerRunning?: boolean;
  statusMessage?: string;
  focusLabel?: string;
};

export type SessionHistoryLike = {
  memberId?: string;
  mode: ActivityModeLike;
  trackingMode: TrackingModeLike;
  label?: string;
  durationSeconds: number;
  startedAt: number;
  endedAt?: number;
};

export type PausedSessionStateLike = {
  activityMode: ActivityModeLike;
  statusMessage: string;
};

export function activitySpriteForPresence(presence: PresenceLike | undefined): SpriteModeLike {
  if (presence?.status === "offline" || presence?.status === "away" || presence?.mode === "away") return "offline";
  if (presence?.mode === "snack") return "eating";
  if (presence?.mode === "rest") return "idle";
  if (!presence?.timerRunning) return "idle";
  if (presence.mode === "study" || presence.mode === "read") return "reading";
  if (presence.mode === "code") return "coding_work";
  return "idle";
}

export function statusCopy(presence: PresenceLike | undefined) {
  if (presence?.status === "away" || presence?.status === "offline") return "Away";
  return presence?.statusMessage?.trim() || presence?.focusLabel?.trim() || "";
}

export function shouldShowInlineStatus(args: { isMe: boolean; timerRunning?: boolean; statusMessage?: string; focusLabel?: string }) {
  const copy = args.statusMessage?.trim() || args.focusLabel?.trim();
  return Boolean(copy);
}

export function restorePausedSessionState(args: {
  activityMode: ActivityModeLike;
  statusMessage?: string;
  pausedActivityMode?: ActivityModeLike;
  pausedStatusMessage?: string;
}) {
  const nextStatusMessage = args.statusMessage?.trim() || args.pausedStatusMessage?.trim() || "";
  const shouldRestoreActivity = args.activityMode === "idle" && !!args.pausedActivityMode && activityRequiresRunningSession(args.pausedActivityMode);
  return {
    activityMode: shouldRestoreActivity ? args.pausedActivityMode! : args.activityMode,
    statusMessage: nextStatusMessage,
  };
}

export function activityDisplayName(mode: ActivityModeLike) {
  if (mode === "study" || mode === "read") return "Study";
  if (mode === "code") return "Code";
  if (mode === "snack" || mode === "rest") return "Break";
  if (mode === "away") return "Away";
  return "Here";
}

export function activityRequiresRunningSession(mode: ActivityModeLike) {
  return mode === "study" || mode === "read" || mode === "code";
}

export function sessionDefaultName(session: Pick<SessionHistoryLike, "label" | "mode">) {
  return session.label?.trim() || activityDisplayName(session.mode);
}

export function editableSessionsForMember<TSession extends SessionHistoryLike>(sessions: TSession[], memberId: string | undefined) {
  if (!memberId) return [];
  return sessions.filter((session) => session.memberId === memberId).sort((a, b) => b.startedAt - a.startedAt);
}

export function sessionHistoryForMember(sessions: SessionHistoryLike[], memberId: string | undefined) {
  return editableSessionsForMember(sessions, memberId)
    .map((session) => ({
      activity: activityDisplayName(session.mode),
      durationSeconds: session.durationSeconds,
      endedAt: session.endedAt,
      label: session.label,
      startedAt: session.startedAt,
      trackingMode: session.trackingMode,
    }));
}
