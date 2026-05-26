export type SessionLike = {
  memberId?: string;
  startedAt: number;
  durationSeconds: number;
};

export type LiveTimerLike = {
  memberId?: string;
  timerRunning?: boolean;
  trackingMode?: "countdown" | "stopwatch";
  timerStartedAt?: number;
  timerDurationSeconds?: number;
  stopwatchStartedAt?: number;
  stopwatchElapsedSeconds?: number;
};

export function dayStartMs(timestamp: number) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function sessionSecondsInWindow(session: SessionLike, windowStart: number, windowEnd: number) {
  const sessionStart = session.startedAt;
  const sessionEnd = session.startedAt + Math.max(0, session.durationSeconds) * 1000;
  const overlapStart = Math.max(sessionStart, windowStart);
  const overlapEnd = Math.min(sessionEnd, windowEnd);
  return Math.max(0, Math.floor((overlapEnd - overlapStart) / 1000));
}

export function recordedSecondsForWindow(sessions: SessionLike[], memberId: string | undefined, windowStart: number, windowEnd: number) {
  if (!memberId) return 0;
  return sessions
    .filter((session) => session.memberId === memberId)
    .reduce((total, session) => total + sessionSecondsInWindow(session, windowStart, windowEnd), 0);
}

export function stopwatchElapsedSeconds(args: {
  baseSeconds?: number;
  startedAt?: number | null;
  now: number;
  running: boolean;
}) {
  const base = Math.max(0, Math.floor(args.baseSeconds ?? 0));
  if (!args.running || !args.startedAt) return base;
  return base + Math.max(0, Math.floor((args.now - args.startedAt) / 1000));
}

export function countdownRemainingSeconds(args: {
  durationSeconds?: number;
  fallbackRemainingSeconds?: number;
  startedAt?: number | null;
  now?: number;
  running: boolean;
}) {
  const duration = Math.max(0, Math.floor(args.durationSeconds ?? args.fallbackRemainingSeconds ?? 0));
  if (!args.running || !args.startedAt || args.now === undefined) {
    return Math.max(0, Math.floor(args.fallbackRemainingSeconds ?? duration));
  }
  const elapsed = Math.max(0, Math.floor((args.now - args.startedAt) / 1000));
  return Math.max(0, duration - elapsed);
}

export function liveSecondsForWindow(live: LiveTimerLike | undefined, windowStart: number, now: number) {
  if (!live?.timerRunning) return 0;
  if (live.trackingMode === "stopwatch") {
    const startedAt = live.stopwatchStartedAt ?? now;
    const base = startedAt >= windowStart ? live.stopwatchElapsedSeconds ?? 0 : 0;
    const sinceStart = Math.floor((now - Math.max(startedAt, windowStart)) / 1000);
    return Math.max(0, base + sinceStart);
  }
  if (!live.timerStartedAt) return 0;
  const duration = live.timerDurationSeconds ?? 0;
  const sinceStart = Math.floor((now - Math.max(live.timerStartedAt, windowStart)) / 1000);
  return Math.max(0, Math.min(duration || Number.POSITIVE_INFINITY, sinceStart));
}
