import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyDailyResetOptimisticUpdate,
  inaccessibleOpenRoomNoteIds,
  applyFocusSessionOptimisticUpdate,
  applyFocusSessionDeleteOptimisticUpdate,
  applyFocusSessionNameOptimisticUpdate,
  applyPresenceOptimisticUpdate,
  applyRoomNoteDeleteOptimisticUpdate,
  applyRoomNoteOptimisticUpdate,
  optimisticRoomNoteId,
} from "../apps/web/lib/grupstudy-optimistic";
import type { Id } from "../convex/_generated/dataModel";

type Snapshot = NonNullable<Parameters<typeof applyPresenceOptimisticUpdate>[0]>;
type NoteList = NonNullable<Parameters<typeof applyRoomNoteOptimisticUpdate>[0]>;

const roomId = "room-1" as Id<"rooms">;
const memberId = "member-1" as Id<"roomMembers">;

function snapshot(): Snapshot {
  return {
    room: { _id: roomId, lastActiveAt: 1000 },
    members: [{ _id: memberId, roomId, displayName: "Ivy", lastSeenAt: 1000, role: "owner" }],
    presence: [
      {
        _id: "presence-1",
        _creationTime: 1000,
        roomId,
        memberId,
        status: "focusing",
        mode: "study",
        timerRunning: true,
        timerStartedAt: 1000,
        timerDurationSeconds: 1500,
        updatedAt: 1000,
      },
    ],
    messages: [],
    sessions: [],
    profiles: [],
    joinRequests: [],
    myProfileId: null,
  } as unknown as Snapshot;
}

describe("grupstudy optimistic cache helpers", () => {
  test("pausing presence updates the loaded room snapshot immediately", () => {
    const current = snapshot();
    const next = applyPresenceOptimisticUpdate(
      current,
      {
        roomId,
        memberId,
        status: "idle",
        mode: "study",
        timerRunning: false,
        timerDurationSeconds: 780,
      },
      3000,
    );

    assert.deepEqual(next?.presence[0], {
      ...current.presence[0],
      status: "idle",
      mode: "study",
      timerRunning: false,
      timerDurationSeconds: 780,
      updatedAt: 3000,
    });
    assert.equal(next?.presence[0].updatedAt, 3000);
    assert.equal(next?.members[0].disconnectedAt, undefined);
  });

  test("saving a focus session appends it to the loaded snapshot", () => {
    const current = snapshot();
    const next = applyFocusSessionOptimisticUpdate(
      current,
      {
        roomId,
        memberId,
        mode: "study",
        trackingMode: "countdown",
        durationSeconds: 720,
        startedAt: 2000,
        endedAt: 2720,
        interrupted: false,
        label: "Chapter 4",
      },
      3000,
    );

    assert.equal(next?.sessions.length, 1);
    assert.deepEqual(next?.sessions[0], {
      _id: "optimistic:focusSessions:member-1:2720:720",
      _creationTime: 3000,
      roomId,
      memberId,
      mode: "study",
      trackingMode: "countdown",
      durationSeconds: 720,
      startedAt: 2000,
      endedAt: 2720,
      interrupted: false,
      completedAt: 2720,
      label: "Chapter 4",
    });
  });

  test("saving the same focus session record updates the loaded snapshot", () => {
    const current = applyFocusSessionOptimisticUpdate(
      snapshot(),
      {
        roomId,
        memberId,
        mode: "study",
        trackingMode: "stopwatch",
        durationSeconds: 120,
        startedAt: 2000,
        endedAt: 2120,
        interrupted: true,
        clientRecordId: "record-1",
      },
      3000,
    );
    const next = applyFocusSessionOptimisticUpdate(
      current,
      {
        roomId,
        memberId,
        mode: "study",
        trackingMode: "stopwatch",
        durationSeconds: 180,
        startedAt: 2000,
        endedAt: 2180,
        interrupted: false,
        clientRecordId: "record-1",
      },
      4000,
    );

    assert.equal(next?.sessions.length, 1);
    assert.equal(next?.sessions[0].durationSeconds, 180);
    assert.equal(next?.sessions[0].completedAt, 2180);
    assert.equal(next?.sessions[0].clientRecordId, "record-1");
  });

  test("renaming a focus session updates the loaded snapshot", () => {
    const current = applyFocusSessionOptimisticUpdate(
      snapshot(),
      {
        roomId,
        memberId,
        mode: "study",
        trackingMode: "countdown",
        durationSeconds: 720,
        startedAt: 2000,
        endedAt: 2720,
        interrupted: false,
        label: "Chapter 4",
      },
      3000,
    );
    const sessionId = current!.sessions[0]._id;
    const next = applyFocusSessionNameOptimisticUpdate(current, {
      roomId,
      memberId,
      sessionId,
      label: "Chapter 5",
    });

    assert.equal(next?.sessions[0].label, "Chapter 5");
  });

  test("deleting a focus session removes it from the loaded snapshot", () => {
    const current = applyFocusSessionOptimisticUpdate(
      snapshot(),
      {
        roomId,
        memberId,
        mode: "study",
        trackingMode: "countdown",
        durationSeconds: 720,
        startedAt: 2000,
        endedAt: 2720,
        interrupted: false,
      },
      3000,
    );
    const sessionId = current!.sessions[0]._id;
    const next = applyFocusSessionDeleteOptimisticUpdate(current, {
      roomId,
      memberId,
      sessionId,
    });

    assert.deepEqual(next?.sessions, []);
  });

  test("daily reset cache uses the mutation timestamp immediately", () => {
    const resetAt = applyDailyResetOptimisticUpdate(4000);

    assert.equal(resetAt, 4000);
  });

  test("saving a note updates the loaded note list immediately", () => {
    const notes = [
      {
        _id: "note-1",
        _creationTime: 1000,
        roomId,
        memberId,
        body: "old",
        visibility: "personal",
        updatedAt: 1000,
      },
    ] as unknown as NoteList;
    const next = applyRoomNoteOptimisticUpdate(
      notes,
      {
        roomId,
        memberId,
        noteId: "note-1" as Id<"roomNotes">,
        body: "new",
        visibility: "room",
        title: "Room notes",
        color: "#f8d66d",
        font: "mono",
      },
      3000,
    );

    assert.deepEqual(next?.[0], {
      ...notes[0],
      body: "new",
      visibility: "room",
      title: "Room notes",
      color: "#f8d66d",
      font: "mono",
      updatedAt: 3000,
    });
    assert.equal(next?.[0].updatedAt, 3000);
  });

  test("new note optimistic id can be known before the server responds", () => {
    const notes = [] as unknown as NoteList;
    const next = applyRoomNoteOptimisticUpdate(
      notes,
      {
        roomId,
        memberId,
        clientRequestId: "client-note-1",
        body: "",
        visibility: "room",
        title: "Room notes",
      },
      3000,
    );

    assert.equal(next?.[0]._id, optimisticRoomNoteId("client-note-1"));
  });

  test("new note optimistic insert keeps the clicked board position immediately", () => {
    const notes = [] as unknown as NoteList;
    const next = applyRoomNoteOptimisticUpdate(
      notes,
      {
        roomId,
        memberId,
        clientRequestId: "client-note-2",
        body: "",
        visibility: "room",
        title: "Room notes",
        boardX: 44,
        boardY: 28,
      },
      3000,
    );

    assert.equal(next?.[0].boardX, 44);
    assert.equal(next?.[0].boardY, 28);
  });

  test("deleting a note removes it from the loaded note list immediately", () => {
    const notes = [
      {
        _id: "note-1",
        _creationTime: 1000,
        roomId,
        memberId,
        body: "old",
        visibility: "personal",
        updatedAt: 1000,
      },
      {
        _id: "note-2",
        _creationTime: 1000,
        roomId,
        memberId,
        body: "keep",
        visibility: "room",
        updatedAt: 1000,
      },
    ] as unknown as NoteList;
    const next = applyRoomNoteDeleteOptimisticUpdate(notes, {
      roomId,
      memberId,
      noteId: "note-1" as Id<"roomNotes">,
    });

    assert.deepEqual(next?.map((note) => note._id), ["note-2"]);
  });

  test("open note windows close when a note disappears from the room note list", () => {
    const openIds = ["note-1", "note-2"] as Array<Id<"roomNotes">>;
    const notes = [
      {
        _id: "note-2",
        _creationTime: 1000,
        roomId,
        memberId,
        body: "still here",
        visibility: "room",
        updatedAt: 1000,
      },
    ] as unknown as NoteList;

    assert.deepEqual(inaccessibleOpenRoomNoteIds(openIds, notes, memberId), ["note-1"]);
  });

  test("open note windows close when a shared note becomes private for another member", () => {
    const openIds = ["note-1"] as Array<Id<"roomNotes">>;
    const notes = [
      {
        _id: "note-1",
        _creationTime: 1000,
        roomId,
        memberId: "member-2" as Id<"roomMembers">,
        body: "",
        title: "Private note",
        visibility: "personal",
        updatedAt: 1000,
      },
    ] as unknown as NoteList;

    assert.deepEqual(inaccessibleOpenRoomNoteIds(openIds, notes, memberId), ["note-1"]);
  });
});
