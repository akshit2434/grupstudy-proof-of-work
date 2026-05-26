type ActivityModeLike = "idle" | "study" | "read" | "code" | "snack" | "rest" | "away";
type TrackingModeLike = "countdown" | "stopwatch" | "status";

export type CompanionPresence = {
  mode?: ActivityModeLike;
  trackingMode?: Exclude<TrackingModeLike, "status">;
  timerRunning?: boolean;
  statusMessage?: string;
  timerStartedAt?: number;
  timerDurationSeconds?: number;
  stopwatchStartedAt?: number;
  stopwatchElapsedSeconds?: number;
};

export type CompanionControlPatch = {
  mode?: ActivityModeLike;
  trackingMode?: Exclude<TrackingModeLike, "status">;
  timerRunning?: boolean;
  statusMessage?: string;
  timerStartedAt?: number;
  timerDurationSeconds?: number;
  stopwatchStartedAt?: number;
  stopwatchElapsedSeconds?: number;
};

export type RoomTimerLocalState = {
  activityMode: ActivityModeLike;
  timerChoice: TrackingModeLike;
  timerRunning: boolean;
  sessionStartedAt: number | null;
  elapsedSeconds: number;
  remainingSeconds: number;
  timerDurationSeconds: number;
  sessionTargetSeconds: number;
  statusMessage: string;
};

export function companionPresenceControlPatch(current: CompanionPresence | undefined, patch: CompanionControlPatch) {
  const nextTrackingMode = patch.trackingMode ?? current?.trackingMode;
  const controlPatch: CompanionControlPatch = {};
  if (patch.mode !== undefined) controlPatch.mode = patch.mode;
  if (patch.trackingMode !== undefined) controlPatch.trackingMode = patch.trackingMode;
  if (patch.timerRunning !== undefined) controlPatch.timerRunning = patch.timerRunning;
  if (patch.statusMessage !== undefined) controlPatch.statusMessage = patch.statusMessage;
  if (nextTrackingMode === "stopwatch") {
    if (patch.stopwatchStartedAt !== undefined) controlPatch.stopwatchStartedAt = patch.stopwatchStartedAt;
    if (patch.stopwatchElapsedSeconds !== undefined) controlPatch.stopwatchElapsedSeconds = patch.stopwatchElapsedSeconds;
  }
  if (nextTrackingMode === "countdown") {
    if (patch.timerStartedAt !== undefined) controlPatch.timerStartedAt = patch.timerStartedAt;
    if (patch.timerDurationSeconds !== undefined) controlPatch.timerDurationSeconds = patch.timerDurationSeconds;
  }
  return controlPatch;
}

export function applyPetControlPatch(current: RoomTimerLocalState, patch: CompanionControlPatch): RoomTimerLocalState {
  const next = { ...current };
  if (patch.mode) next.activityMode = patch.mode;
  if (patch.trackingMode) next.timerChoice = patch.trackingMode;
  if (typeof patch.statusMessage === "string") next.statusMessage = patch.statusMessage;
  if (typeof patch.timerDurationSeconds === "number") {
    const duration = Math.max(60, patch.timerDurationSeconds);
    next.timerDurationSeconds = duration;
    next.sessionTargetSeconds = duration;
    next.remainingSeconds = duration;
  }
  if (typeof patch.stopwatchElapsedSeconds === "number") {
    next.elapsedSeconds = Math.max(0, patch.stopwatchElapsedSeconds);
  }
  if (typeof patch.timerRunning === "boolean") {
    next.timerRunning = patch.timerRunning;
    if (!patch.timerRunning) {
      next.sessionStartedAt = null;
    } else if (typeof patch.timerStartedAt === "number" || typeof patch.stopwatchStartedAt === "number") {
      next.sessionStartedAt = patch.timerStartedAt ?? patch.stopwatchStartedAt ?? current.sessionStartedAt;
    }
  }
  return next;
}
