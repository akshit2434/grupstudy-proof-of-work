import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activeSessionDraftMatchesIdentity,
  chatNotificationsKey,
  clientSessionKey,
  companionEnabledFromStorage,
  companionEnabledKey,
  companionStateKey,
  doNotDisturbKey,
  identityKey,
  inactivePresenceDraftMatchesIdentity,
  musicSettingsKey,
  noticeFromError,
  restoredInactivePresenceState,
  shouldRestoreInactivePresenceDraft,
  restoredActiveSessionState,
  soundEffectsKey,
  shouldRestoreActiveSessionDraft,
  type ActiveSessionDraft,
  type InactivePresenceDraft,
} from "../apps/web/components/grupstudy/client-state";
import type { ClientIdentity } from "../apps/web/components/grupstudy/types";
import type { Id } from "../convex/_generated/dataModel";

const identity: ClientIdentity = {
  displayName: "Ivy",
  roomId: "room-1" as Id<"rooms">,
  memberId: "member-1" as Id<"roomMembers">,
  profileId: "profile-1" as Id<"profiles">,
  inviteCode: "ROOM",
};

const draft: ActiveSessionDraft = {
  version: 1,
  roomId: identity.roomId,
  memberId: identity.memberId,
  profileId: identity.profileId,
  activityMode: "read",
  trackingMode: "countdown",
  timerDurationSeconds: 1500,
  remainingSeconds: 900,
  elapsedSeconds: 0,
  sessionStartedAt: 10_000,
  sessionTargetSeconds: 1500,
  statusMessage: "Chapter 3",
  clientRecordId: "session:10000",
  savedAt: 20_000,
};

const inactiveDraft: InactivePresenceDraft = {
  version: 1,
  roomId: identity.roomId,
  memberId: identity.memberId,
  profileId: identity.profileId,
  activityMode: "idle",
  timerChoice: "countdown",
  timerDurationSeconds: 1500,
  remainingSeconds: 900,
  elapsedSeconds: 0,
  sessionTargetSeconds: 900,
  statusMessage: "Still here",
  pausedActivityMode: "read",
  pausedStatusMessage: "Chapter 3",
  savedAt: 20_000,
};

test("active session drafts match the same account across rooms", () => {
  assert.equal(activeSessionDraftMatchesIdentity(draft, identity), true);
  assert.equal(
    activeSessionDraftMatchesIdentity(draft, {
      ...identity,
      roomId: "room-2" as Id<"rooms">,
      memberId: "member-2" as Id<"roomMembers">,
    }),
    true,
  );
  assert.equal(
    activeSessionDraftMatchesIdentity(draft, {
      ...identity,
      profileId: "profile-2" as Id<"profiles">,
      roomId: "room-2" as Id<"rooms">,
      memberId: "member-2" as Id<"roomMembers">,
    }),
    false,
  );
});

test("active session drafts restore on reload but not fresh navigation", () => {
  assert.equal(shouldRestoreActiveSessionDraft({ draft, identity, navigationType: "reload" }), true);
  assert.equal(shouldRestoreActiveSessionDraft({ draft, identity, navigationType: "navigate" }), false);
  assert.equal(shouldRestoreActiveSessionDraft({ draft, identity, navigationType: "back_forward" }), false);
});

test("restored countdown sessions keep original start and recompute remaining time", () => {
  assert.deepEqual(restoredActiveSessionState(draft, 40_000), {
    activityMode: "read",
    timerChoice: "countdown",
    timerDurationSeconds: 1500,
    remainingSeconds: 1470,
    elapsedSeconds: 0,
    sessionStartedAt: 10_000,
    sessionTargetSeconds: 1500,
    statusMessage: "Chapter 3",
    clientRecordId: "session:10000",
  });
});

test("inactive presence drafts match the same account across rooms", () => {
  assert.equal(inactivePresenceDraftMatchesIdentity(inactiveDraft, identity), true);
  assert.equal(
    inactivePresenceDraftMatchesIdentity(inactiveDraft, {
      ...identity,
      roomId: "room-2" as Id<"rooms">,
      memberId: "member-2" as Id<"roomMembers">,
    }),
    true,
  );
  assert.equal(
    inactivePresenceDraftMatchesIdentity(inactiveDraft, {
      ...identity,
      profileId: "profile-2" as Id<"profiles">,
      roomId: "room-2" as Id<"rooms">,
      memberId: "member-2" as Id<"roomMembers">,
    }),
    false,
  );
});

test("inactive presence drafts restore on reload but not fresh navigation", () => {
  assert.equal(shouldRestoreInactivePresenceDraft({ draft: inactiveDraft, identity, navigationType: "reload" }), true);
  assert.equal(shouldRestoreInactivePresenceDraft({ draft: inactiveDraft, identity, navigationType: "navigate" }), false);
  assert.equal(shouldRestoreInactivePresenceDraft({ draft: inactiveDraft, identity, navigationType: "back_forward" }), false);
});

test("restored inactive presence keeps paused activity and status state", () => {
  assert.deepEqual(restoredInactivePresenceState(inactiveDraft), {
    activityMode: "idle",
    timerChoice: "countdown",
    timerDurationSeconds: 1500,
    remainingSeconds: 900,
    elapsedSeconds: 0,
    sessionTargetSeconds: 900,
    statusMessage: "Still here",
    pausedActivityMode: "read",
    pausedStatusMessage: "Chapter 3",
  });
});

test("auth errors show recoverable password guidance", () => {
  assert.equal(
    noticeFromError(new Error("[CONVEX A(auth:signIn)] Server Error\nUncaught Error: InvalidSecret"), "Could not sign in"),
    "Password is incorrect. Try again or reset it.",
  );
  assert.equal(
    noticeFromError(new Error("Account aanya@example.com already exists"), "Could not create account"),
    "Account already exists. Sign in or reset your password.",
  );
  assert.equal(
    noticeFromError(new Error("Could not verify code"), "Could not reset password"),
    "Reset link expired or already used.",
  );
});

test("client storage keys are scoped to the active Convex environment", () => {
  for (const key of [
    identityKey,
    clientSessionKey,
    chatNotificationsKey,
    companionEnabledKey,
    companionStateKey,
    doNotDisturbKey,
    soundEffectsKey,
    musicSettingsKey,
  ]) {
    assert.match(key, /^grupstudy\.[^.]+\.([^.]+\.)+v1$/);
    assert.notEqual(key, key.replace(/^[^.]+\.[^.]+\./, "grupstudy."));
  }
});

test("desktop companion defaults on until explicitly disabled", () => {
  assert.equal(companionEnabledFromStorage(null), true);
  assert.equal(companionEnabledFromStorage("true"), true);
  assert.equal(companionEnabledFromStorage("false"), false);
  assert.equal(companionEnabledFromStorage("unexpected"), true);
});
