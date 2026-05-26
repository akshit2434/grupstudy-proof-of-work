import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type { ActivityMode, AudioKind, PresenceStatus, TrackingMode } from "@/components/grupstudy/types";

type Snapshot = NonNullable<FunctionReturnType<typeof api.rooms.getSnapshot>>;
type NoteList = FunctionReturnType<typeof api.rooms.listNotes>;

type PresenceArgs = {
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
};

type FocusSessionArgs = {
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

type FocusSessionNameArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  sessionId: Id<"focusSessions">;
  label: string;
};

type FocusSessionDeleteArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  sessionId: Id<"focusSessions">;
};

type NoteUpsertArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  noteId?: Id<"roomNotes">;
  clientRequestId?: string;
  title?: string;
  color?: string;
  font?: string;
  body: string;
  visibility: "personal" | "room";
  boardX?: number;
  boardY?: number;
};

type NotePositionArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  noteId: Id<"roomNotes">;
  boardX: number;
  boardY: number;
};

type NoteDeleteArgs = {
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  noteId: Id<"roomNotes">;
};

function optimisticId<TableName extends "roomPresence" | "focusSessions" | "roomNotes">(tableName: TableName, seed: string) {
  return `optimistic:${tableName}:${seed}` as Id<TableName>;
}

export function optimisticRoomNoteId(seed: string) {
  return optimisticId("roomNotes", seed);
}

export function applyPresenceOptimisticUpdate(snapshot: Snapshot | null | undefined, args: PresenceArgs, now = Date.now()) {
  if (!snapshot) return snapshot;
  const existing = snapshot.presence.find((item) => item.memberId === args.memberId);
  const patch = {
    status: args.status,
    mode: args.mode,
    timerRunning: args.timerRunning,
    updatedAt: now,
    ...(args.statusMessage !== undefined ? { statusMessage: args.statusMessage } : {}),
    ...(args.focusLabel !== undefined ? { focusLabel: args.focusLabel } : {}),
    ...(args.trackingMode !== undefined ? { trackingMode: args.trackingMode } : {}),
    ...(args.timerStartedAt !== undefined ? { timerStartedAt: args.timerStartedAt } : {}),
    ...(args.timerDurationSeconds !== undefined ? { timerDurationSeconds: args.timerDurationSeconds } : {}),
    ...(args.stopwatchStartedAt !== undefined ? { stopwatchStartedAt: args.stopwatchStartedAt } : {}),
    ...(args.stopwatchElapsedSeconds !== undefined ? { stopwatchElapsedSeconds: args.stopwatchElapsedSeconds } : {}),
    ...(args.audioActive !== undefined ? { audioActive: args.audioActive } : {}),
    ...(args.audioKind !== undefined ? { audioKind: args.audioKind } : {}),
  };
  const presence = existing
    ? snapshot.presence.map((item) => (item.memberId === args.memberId ? { ...item, ...patch } : item))
    : [
        ...snapshot.presence,
        {
          _id: optimisticId("roomPresence", `${args.memberId}:${now}`),
          _creationTime: now,
          roomId: args.roomId,
          memberId: args.memberId,
          ...patch,
        } as Doc<"roomPresence">,
      ];
  const members = snapshot.members.map((member) =>
    member._id === args.memberId
      ? {
          ...member,
          lastSeenAt: now,
          disconnectedAt: undefined,
        }
      : member,
  );
  return {
    ...snapshot,
    room: { ...snapshot.room, lastActiveAt: now },
    members,
    presence,
  };
}

export function applyFocusSessionOptimisticUpdate(snapshot: Snapshot | null | undefined, args: FocusSessionArgs, now = Date.now()) {
  if (!snapshot || args.durationSeconds <= 0) return snapshot;
  const member = snapshot.members.find((item) => item._id === args.memberId);
  const existing = args.clientRecordId ? snapshot.sessions.find((item) => item.clientRecordId === args.clientRecordId) : null;
  const session = {
    _id: existing?._id ?? optimisticId("focusSessions", args.clientRecordId ?? `${args.memberId}:${args.endedAt}:${args.durationSeconds}`),
    _creationTime: existing?._creationTime ?? now,
    roomId: args.roomId,
    memberId: args.memberId,
    mode: args.mode,
    trackingMode: args.trackingMode,
    durationSeconds: Math.max(0, Math.floor(args.durationSeconds)),
    startedAt: args.startedAt,
    endedAt: args.endedAt,
    interrupted: args.interrupted,
    ...(!args.interrupted ? { completedAt: args.endedAt } : {}),
    ...(args.label ? { label: args.label.slice(0, 80) } : {}),
    ...(member?.profileId ? { profileId: member.profileId } : {}),
    ...(args.clientRecordId ? { clientRecordId: args.clientRecordId } : {}),
  } as Doc<"focusSessions">;
  const sessions = existing
    ? snapshot.sessions.map((item) => (item._id === existing._id ? session : item))
    : [...snapshot.sessions, session].slice(-200);
  return {
    ...snapshot,
    room: { ...snapshot.room, lastActiveAt: now },
    members: snapshot.members.map((item) => (item._id === args.memberId ? { ...item, lastSeenAt: now } : item)),
    sessions,
  };
}

export function applyFocusSessionNameOptimisticUpdate(snapshot: Snapshot | null | undefined, args: FocusSessionNameArgs, now = Date.now()) {
  if (!snapshot) return snapshot;
  const label = args.label.trim().slice(0, 80);
  return {
    ...snapshot,
    room: { ...snapshot.room, lastActiveAt: now },
    members: snapshot.members.map((item) => (item._id === args.memberId ? { ...item, lastSeenAt: now } : item)),
    sessions: snapshot.sessions.map((session) =>
      session._id === args.sessionId && session.roomId === args.roomId
        ? { ...session, label }
        : session,
    ),
  };
}

export function applyFocusSessionDeleteOptimisticUpdate(snapshot: Snapshot | null | undefined, args: FocusSessionDeleteArgs, now = Date.now()) {
  if (!snapshot) return snapshot;
  return {
    ...snapshot,
    room: { ...snapshot.room, lastActiveAt: now },
    members: snapshot.members.map((item) => (item._id === args.memberId ? { ...item, lastSeenAt: now } : item)),
    sessions: snapshot.sessions.filter((session) => session._id !== args.sessionId),
  };
}

export function applyDailyResetOptimisticUpdate(now = Date.now()) {
  return now;
}

export function applyRoomNoteOptimisticUpdate(notes: NoteList | undefined, args: NoteUpsertArgs, now = Date.now()) {
  if (!notes) return notes;
  const title = args.title?.trim().slice(0, 80);
  const body = args.body.slice(0, 5000);
  const color = args.color?.trim().slice(0, 32);
  const font = args.font?.trim().slice(0, 32);
  if (!args.noteId) {
    return [
      ...notes,
      {
        _id: optimisticRoomNoteId(args.clientRequestId ?? `${args.memberId}:${now}`),
        _creationTime: now,
        roomId: args.roomId,
        memberId: args.memberId,
        body,
        visibility: args.visibility,
        updatedAt: now,
        ...(title ? { title } : {}),
        ...(color ? { color } : {}),
        ...(font ? { font } : {}),
        ...(args.boardX !== undefined && args.boardY !== undefined ? { boardX: args.boardX, boardY: args.boardY } : {}),
      } as Doc<"roomNotes">,
    ];
  }
  return notes.map((note) =>
    note._id === args.noteId
      ? {
          ...note,
          body,
          visibility: args.visibility,
          updatedAt: now,
          ...(title ? { title } : {}),
          ...(color ? { color } : {}),
          ...(font ? { font } : {}),
          ...(args.boardX !== undefined && args.boardY !== undefined ? { boardX: args.boardX, boardY: args.boardY } : {}),
        }
      : note,
  );
}

export function applyRoomNotePositionOptimisticUpdate(notes: NoteList | undefined, args: NotePositionArgs) {
  if (!notes) return notes;
  return notes.map((note) => (note._id === args.noteId ? { ...note, boardX: args.boardX, boardY: args.boardY } : note));
}

export function applyRoomNoteDeleteOptimisticUpdate(notes: NoteList | undefined, args: NoteDeleteArgs) {
  if (!notes) return notes;
  return notes.filter((note) => note._id !== args.noteId);
}

export function inaccessibleOpenRoomNoteIds(
  openNoteIds: Array<Id<"roomNotes">>,
  notes: NoteList | undefined,
  currentMemberId: Id<"roomMembers"> | undefined,
) {
  if (!notes || !currentMemberId) return [];
  return openNoteIds.filter((noteId) => {
    const note = notes.find((item) => item._id === noteId);
    if (!note) return true;
    return (note.visibility ?? "personal") === "personal" && note.memberId !== currentMemberId;
  });
}
