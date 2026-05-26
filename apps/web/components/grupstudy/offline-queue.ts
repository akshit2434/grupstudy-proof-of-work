import type { Id } from "@/convex/_generated/dataModel";
import type { ActivityMode, TrackingMode } from "@/components/grupstudy/types";
import { offlineQueueKey } from "@/components/grupstudy/client-state";

type PresenceStatus = "online" | "focusing" | "break" | "idle" | "away" | "offline" | "reconnecting";
type AudioKind = "lofi" | "ambient" | "mixed";
type NoteVisibility = "personal" | "room";

export type OfflinePresenceArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  status: PresenceStatus;
  mode: ActivityMode;
  statusMessage?: string;
  focusLabel?: string;
  trackingMode?: TrackingMode;
  timerRunning: boolean;
  timerStartedAt?: number;
  timerDurationSeconds?: number;
  stopwatchStartedAt?: number;
  stopwatchElapsedSeconds?: number;
  audioActive?: boolean;
  audioKind?: AudioKind;
  clientSessionId?: string;
};

export type OfflineFocusSessionArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  mode: ActivityMode;
  trackingMode: TrackingMode;
  durationSeconds: number;
  startedAt: number;
  endedAt: number;
  interrupted: boolean;
  label?: string;
  clientRecordId?: string;
};

export type OfflineNoteUpsertArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  noteId?: Id<"roomNotes">;
  clientRequestId?: string;
  title?: string;
  color?: string;
  font?: string;
  body: string;
  visibility: NoteVisibility;
  boardX?: number;
  boardY?: number;
};

export type OfflineQueueState = {
  version: 1;
  pendingPresence?: OfflinePresenceArgs;
  focusSessions: OfflineFocusSessionArgs[];
  personalNoteUpserts: OfflineNoteUpsertArgs[];
  updatedAt: number;
};

const emptyQueue = (): OfflineQueueState => ({
  version: 1,
  focusSessions: [],
  personalNoteUpserts: [],
  updatedAt: Date.now(),
});

function safeParseQueue(raw: string | null): OfflineQueueState {
  if (!raw) return emptyQueue();
  try {
    const parsed = JSON.parse(raw) as Partial<OfflineQueueState>;
    return {
      version: 1,
      pendingPresence: parsed.pendingPresence,
      focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
      personalNoteUpserts: Array.isArray(parsed.personalNoteUpserts) ? parsed.personalNoteUpserts : [],
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return emptyQueue();
  }
}

export function loadOfflineQueue() {
  if (typeof window === "undefined") return emptyQueue();
  return safeParseQueue(window.localStorage.getItem(offlineQueueKey));
}

function saveOfflineQueue(queue: OfflineQueueState) {
  if (typeof window === "undefined") return;
  const normalized = { ...queue, updatedAt: Date.now() };
  if (!normalized.pendingPresence && normalized.focusSessions.length === 0 && normalized.personalNoteUpserts.length === 0) {
    window.localStorage.removeItem(offlineQueueKey);
    return;
  }
  window.localStorage.setItem(offlineQueueKey, JSON.stringify(normalized));
}

export function offlineQueueCount(queue = loadOfflineQueue()) {
  return (queue.pendingPresence ? 1 : 0) + queue.focusSessions.length + queue.personalNoteUpserts.length;
}

export function queuePresence(args: OfflinePresenceArgs) {
  const queue = loadOfflineQueue();
  queue.pendingPresence = args;
  saveOfflineQueue(queue);
  return queue;
}

export function queueFocusSession(args: OfflineFocusSessionArgs) {
  const queue = loadOfflineQueue();
  const key = args.clientRecordId;
  queue.focusSessions = key
    ? [...queue.focusSessions.filter((item) => item.clientRecordId !== key), args]
    : [...queue.focusSessions, args];
  saveOfflineQueue(queue);
  return queue;
}

export function queuePersonalNoteUpsert(args: OfflineNoteUpsertArgs) {
  const queue = loadOfflineQueue();
  const key = args.noteId ?? args.clientRequestId;
  queue.personalNoteUpserts = key
    ? [...queue.personalNoteUpserts.filter((item) => (item.noteId ?? item.clientRequestId) !== key), args]
    : [...queue.personalNoteUpserts, args];
  saveOfflineQueue(queue);
  return queue;
}

export function removeQueuedFocusSession(clientRecordId: string | undefined) {
  const queue = loadOfflineQueue();
  if (!clientRecordId) return queue;
  queue.focusSessions = queue.focusSessions.filter((item) => item.clientRecordId !== clientRecordId);
  saveOfflineQueue(queue);
  return queue;
}

export function removeQueuedNoteUpsert(key: string | undefined) {
  const queue = loadOfflineQueue();
  if (!key) return queue;
  queue.personalNoteUpserts = queue.personalNoteUpserts.filter((item) => (item.noteId ?? item.clientRequestId) !== key);
  saveOfflineQueue(queue);
  return queue;
}

export function clearQueuedPresence() {
  const queue = loadOfflineQueue();
  queue.pendingPresence = undefined;
  saveOfflineQueue(queue);
  return queue;
}
