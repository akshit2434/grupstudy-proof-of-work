import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildInviteCode,
  closedRoomMessage,
  closedRoomSignInMessage,
  disconnectRemovalCountdownSeconds,
  disconnectCountdownSeconds,
  disconnectGraceMs,
  friendNeedsAccountMessage,
  invalidInviteMessage,
  isPastDisconnectGrace,
  normalizeInviteCode,
  pickNextOwner,
  removedByAdminMessage,
  roomRecoveryState,
} from "../apps/web/lib/room-policy";

test("invite tokens are twelve uppercase alphanumeric characters with letters and numbers", () => {
  const code = buildInviteCode("jd7a3t2h4y8k9p1q", 0);

  assert.match(code, /^[A-Z0-9]{12}$/);
  assert.match(code, /[A-Z]/);
  assert.match(code, /[0-9]/);
});

test("invite token input is normalized for lookups", () => {
  assert.equal(normalizeInviteCode(" ab-12 cd-ef-gh "), "AB12CDEFGH");
});

test("disconnect grace distinguishes tab close from short network hiccups", () => {
  const now = 1_000_000;

  assert.equal(isPastDisconnectGrace(now - disconnectGraceMs, now), true);
  assert.equal(isPastDisconnectGrace(now - disconnectGraceMs + 1, now), false);
});

test("disconnect countdown waits five seconds then counts down to removal", () => {
  const now = 100_000;

  assert.equal(disconnectCountdownSeconds(now - 4_999, now), null);
  assert.equal(disconnectCountdownSeconds(now - 5_000, now), Math.ceil((disconnectGraceMs - 5_000) / 1000));
  assert.equal(disconnectCountdownSeconds(now - disconnectGraceMs - 1, now), 0);
});

test("disconnect removal countdown is suppressed once presence is live again", () => {
  const now = 100_000;

  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - 5_000, now, presenceStatus: "offline" }), Math.ceil((disconnectGraceMs - 5_000) / 1000));
  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - 5_000, now, presenceStatus: "online" }), null);
  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - 5_000, now, presenceStatus: "focusing" }), null);
  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - 5_000, now }), Math.ceil((disconnectGraceMs - 5_000) / 1000));
});

test("disconnect removal countdown hides once the grace period has expired", () => {
  const now = 100_000;

  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - disconnectGraceMs, now, presenceStatus: "offline" }), null);
  assert.equal(disconnectRemovalCountdownSeconds({ disconnectedAt: now - disconnectGraceMs - 1, now, presenceStatus: "offline" }), null);
});

test("next room owner is the oldest remaining signed-in member, otherwise oldest guest", () => {
  const guest = { _id: "guest", joinedAt: 10 };
  const signedIn = { _id: "signed-in", profileId: "profile", joinedAt: 20 };
  const newerSignedIn = { _id: "newer", profileId: "newer-profile", joinedAt: 30 };

  assert.equal(pickNextOwner([guest, newerSignedIn, signedIn])?._id, "signed-in");
  assert.equal(pickNextOwner([guest])?._id, "guest");
  assert.equal(pickNextOwner([]), null);
});

test("room entry errors are toast-ready copy", () => {
  assert.equal(invalidInviteMessage, "Invite link not found or expired");
  assert.equal(closedRoomMessage, "Room is closed");
  assert.equal(closedRoomSignInMessage, "Room is closed. Sign in to request access.");
  assert.equal(friendNeedsAccountMessage("Maya"), "Maya needs to log in before you can add them.");
  assert.equal(removedByAdminMessage, "You were removed by the room admin.");
});

test("room recovery treats a missing member as removal instead of reconnect", () => {
  assert.equal(roomRecoveryState({ hasSnapshot: true, hasCurrentMember: true }), "ready");
  assert.equal(roomRecoveryState({ hasSnapshot: false, hasCurrentMember: false }), "recover-room");
  assert.equal(roomRecoveryState({ hasSnapshot: true, hasCurrentMember: false }), "removed");
});
