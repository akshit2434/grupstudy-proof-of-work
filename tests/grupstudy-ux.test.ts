import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activityRequiresRunningSession,
  activitySpriteForPresence,
  editableSessionsForMember,
  restorePausedSessionState,
  sessionDefaultName,
  sessionHistoryForMember,
  shouldShowInlineStatus,
  type SessionHistoryLike,
} from "../apps/web/lib/member-activity-policy";
import {
  boardPositionFromPointer,
  chatNotificationsEnabledFromStorage,
  chatScrollRestoreMode,
  chatNotificationDelta,
  chatNotificationsToggleBlocker,
  defaultGuestNamePlaceholder,
  emojiTextScale,
  entryExperienceCopy,
  isChatAtBottom,
  leftPanelContentKind,
  segmentedButtonShadow,
  sidePanelRailLayout,
  shouldAutoScrollChat,
  shouldPromptForGuestName,
  shouldShowChatJump,
} from "../apps/web/lib/grupstudy-ux";
import {
  isLegacyDefaultDisplayName,
  randomGuestDisplayName,
  resolveSelfDisplayName,
  sanitizeDisplayName,
} from "../packages/core/identity";
import { timerDisplay } from "../apps/web/components/grupstudy/room-view-model";
import { applyPetControlPatch, companionPresenceControlPatch } from "../apps/web/lib/desktop-companion";
import {
  countdownRemainingSeconds,
  dayStartMs,
  liveSecondsForWindow,
  recordedSecondsForWindow,
  sessionSecondsInWindow,
  stopwatchElapsedSeconds,
} from "../apps/web/lib/timer-policy";

test("default guest name placeholder is a fake name", () => {
  assert.match(defaultGuestNamePlaceholder, /^[A-Z][a-z]+$/);
});

test("entry experience copy keeps invite links on the normal home surface", () => {
  assert.deepEqual(entryExperienceCopy({ isAuthenticated: false, accountName: "" }), {
    surface: "home",
    eyebrow: "Tiny focus rooms",
    headline: "Your room is home.",
    subcopy: "Start alone, invite friends when you want, and keep your session with you.",
    primaryAction: "Open your room",
    authAction: "Profile & sign in",
    nameMode: "guest",
  });

  assert.deepEqual(entryExperienceCopy({ isAuthenticated: true, accountName: "Adrian" }), {
    surface: "home",
    eyebrow: "Tiny focus rooms",
    headline: "Your room is home.",
    subcopy: "Start alone, invite friends when you want, and keep your session with you.",
    primaryAction: "Open your room",
    authAction: "Account connected",
    nameMode: "account",
  });
});

test("guest identity helpers avoid the legacy Friend fallback", () => {
  assert.equal(sanitizeDisplayName("  Ivy  "), "Ivy");
  assert.equal(isLegacyDefaultDisplayName("Friend"), true);
  assert.equal(isLegacyDefaultDisplayName("friend"), true);
  assert.equal(resolveSelfDisplayName(["Friend", "", undefined], () => 0), "Bright Aster");
  assert.equal(resolveSelfDisplayName(["  Nora  ", "Friend"], () => 0), "Nora");
  assert.match(randomGuestDisplayName(() => 0.4), /^[A-Z][a-z]+ [A-Z][a-z]+$/);
});

test("guest name prompt only appears for first unsigned home entry", () => {
  assert.equal(
    shouldPromptForGuestName({ authLoading: false, isAuthenticated: false, hasIdentity: false, inviteCode: "", authCode: "" }),
    true,
  );
  assert.equal(
    shouldPromptForGuestName({ authLoading: true, isAuthenticated: false, hasIdentity: false, inviteCode: "", authCode: "" }),
    false,
  );
  assert.equal(
    shouldPromptForGuestName({ authLoading: false, isAuthenticated: true, hasIdentity: false, inviteCode: "", authCode: "" }),
    false,
  );
  assert.equal(
    shouldPromptForGuestName({ authLoading: false, isAuthenticated: false, hasIdentity: true, inviteCode: "", authCode: "" }),
    false,
  );
  assert.equal(
    shouldPromptForGuestName({ authLoading: false, isAuthenticated: false, hasIdentity: false, inviteCode: "ROOM123", authCode: "" }),
    false,
  );
});

test("side panel rails keep fixed icon slots from the top", () => {
  assert.deepEqual(sidePanelRailLayout(), {
    railClass: "relative flex w-12 shrink-0 flex-col",
    itemClass: "relative grid size-12 shrink-0 place-items-center border-ink bg-paper hover:bg-honey",
    leftRailDividerClass: "pointer-events-none absolute inset-y-0 right-0 z-20 w-1 bg-ink",
    rightRailDividerClass: "pointer-events-none absolute inset-y-0 left-0 z-20 w-1 bg-ink",
    selectedClass: "bg-honey",
  });
});

test("segmented button selected state preserves right divider", () => {
  assert.equal(
    segmentedButtonShadow({ hasRightDivider: true, selected: true }),
    "shadow-[inset_-4px_0_0_#221b24,inset_0_-4px_0_rgba(0,0,0,0.1)]",
  );
  assert.equal(segmentedButtonShadow({ hasRightDivider: true, selected: false }), "shadow-[inset_-4px_0_0_#221b24]");
});

test("left panel surfaces route to distinct room and friends content", () => {
  assert.equal(leftPanelContentKind("room"), "members");
  assert.equal(leftPanelContentKind("friends"), "friends");
  assert.equal(leftPanelContentKind("stats"), "stats");
});

test("chat bottom detection allows a small threshold", () => {
  assert.equal(isChatAtBottom({ scrollHeight: 1000, scrollTop: 620, clientHeight: 360 }), true);
  assert.equal(isChatAtBottom({ scrollHeight: 1000, scrollTop: 560, clientHeight: 360 }), false);
});

test("chat jump indicator appears away from bottom or with unread messages", () => {
  assert.equal(shouldShowChatJump({ awayFromBottom: false, unreadCount: 0 }), false);
  assert.equal(shouldShowChatJump({ awayFromBottom: true, unreadCount: 0 }), true);
  assert.equal(shouldShowChatJump({ awayFromBottom: false, unreadCount: 2 }), true);
});

test("chat stays pinned to bottom when new messages arrive from the bottom state", () => {
  assert.equal(shouldAutoScrollChat({ wasAtBottom: true, previousCount: 8 }), true);
  assert.equal(shouldAutoScrollChat({ wasAtBottom: false, previousCount: 0 }), true);
  assert.equal(shouldAutoScrollChat({ wasAtBottom: false, previousCount: 8 }), false);
  assert.equal(chatScrollRestoreMode({ chatOpen: true, wasAtBottom: true, savedScrollTop: 320 }), "bottom");
  assert.equal(chatScrollRestoreMode({ chatOpen: true, wasAtBottom: false, savedScrollTop: 320 }), "preserve");
  assert.equal(chatScrollRestoreMode({ chatOpen: false, wasAtBottom: true, savedScrollTop: 320 }), "none");
});

test("chat auto-scroll uses the pinned state from before a message render", () => {
  const pinnedBeforeIncomingMessage = true;
  const scrollEventAfterRender = false;

  assert.equal(shouldAutoScrollChat({ wasAtBottom: pinnedBeforeIncomingMessage, previousCount: 8 }), true);
  assert.equal(shouldAutoScrollChat({ wasAtBottom: scrollEventAfterRender, previousCount: 8 }), false);
});

test("chat notification delta is silent on first load and tracks the latest message", () => {
  const result = chatNotificationDelta({
    messages: [
      { id: "m1", createdAt: 100, kind: "user", authorMemberId: "friend" },
      { id: "m2", createdAt: 200, kind: "user", authorMemberId: "me" },
    ],
    previousBoundary: null,
    currentMemberId: "me",
  });

  assert.deepEqual(result.newOtherMessages, []);
  assert.deepEqual(result.nextBoundary, { id: "m2", createdAt: 200 });
});

test("chat notification delta only counts new user messages from other members", () => {
  const result = chatNotificationDelta({
    messages: [
      { id: "m1", createdAt: 100, kind: "user", authorMemberId: "friend" },
      { id: "m2", createdAt: 200, kind: "user", authorMemberId: "me" },
      { id: "m3", createdAt: 300, kind: "system", authorMemberId: null },
      { id: "m4", createdAt: 400, kind: "user", authorMemberId: "friend" },
      { id: "m5", createdAt: 500, kind: "user", authorMemberId: "me" },
    ],
    previousBoundary: { id: "m2", createdAt: 200 },
    currentMemberId: "me",
  });

  assert.deepEqual(result.newOtherMessages.map((message) => message.id), ["m4"]);
  assert.deepEqual(result.nextBoundary, { id: "m5", createdAt: 500 });
});

test("chat notification delta falls back to creation time if the previous message left the window", () => {
  const result = chatNotificationDelta({
    messages: [
      { id: "m10", createdAt: 1000, kind: "user", authorMemberId: "friend" },
      { id: "m11", createdAt: 1100, kind: "user", authorMemberId: "me" },
    ],
    previousBoundary: { id: "old-window-tail", createdAt: 900 },
    currentMemberId: "me",
  });

  assert.deepEqual(result.newOtherMessages.map((message) => message.id), ["m10"]);
  assert.deepEqual(result.nextBoundary, { id: "m11", createdAt: 1100 });
});

test("chat notification toggle reports local blockers before requesting permission", () => {
  assert.equal(
    chatNotificationsToggleBlocker({ dndEnabled: true, supported: true, permission: "granted" }),
    "DND is on",
  );
  assert.equal(
    chatNotificationsToggleBlocker({ dndEnabled: false, supported: false, permission: "default" }),
    "Notifications unsupported",
  );
  assert.equal(
    chatNotificationsToggleBlocker({ dndEnabled: false, supported: true, permission: "denied" }),
    "Notifications blocked",
  );
  assert.equal(
    chatNotificationsToggleBlocker({ dndEnabled: false, supported: true, permission: "default" }),
    null,
  );
});

test("chat notifications default on until the user disables them", () => {
  assert.equal(chatNotificationsEnabledFromStorage(null), true);
  assert.equal(chatNotificationsEnabledFromStorage("true"), true);
  assert.equal(chatNotificationsEnabledFromStorage("false"), false);
});

test("pet activity patches do not reset a running stopwatch", () => {
  const startedAt = 10_000;
  const current = {
    activityMode: "study" as const,
    timerChoice: "stopwatch" as const,
    timerRunning: true,
    sessionStartedAt: startedAt,
    elapsedSeconds: 0,
    remainingSeconds: 1500,
    timerDurationSeconds: 1500,
    sessionTargetSeconds: 0,
    statusMessage: "",
  };

  const petPatch = companionPresenceControlPatch(
    {
      mode: "study",
      trackingMode: "stopwatch",
      timerRunning: true,
      stopwatchStartedAt: startedAt,
      stopwatchElapsedSeconds: 0,
      statusMessage: "",
    },
    { mode: "code" },
  );

  assert.deepEqual(petPatch, { mode: "code" });
  assert.deepEqual(applyPetControlPatch(current, petPatch), {
    ...current,
    activityMode: "code",
  });
});

test("emoji-only text scales up for chat and sticky note previews", () => {
  assert.equal(emojiTextScale("🙂"), "hero");
  assert.equal(emojiTextScale("🙂 🙂 🙂"), "large");
  assert.equal(emojiTextScale("🙂🙂🙂🙂🙂"), "normal");
  assert.equal(emojiTextScale("hello 🙂"), "normal");
});

test("board click positions are clamped into the sticky note board bounds", () => {
  assert.deepEqual(
    boardPositionFromPointer({
      clientX: 60,
      clientY: 70,
      rect: { left: 10, top: 20, width: 100, height: 100 },
    }),
    { x: 50, y: 50 },
  );
  assert.deepEqual(
    boardPositionFromPointer({
      clientX: -100,
      clientY: 500,
      rect: { left: 10, top: 20, width: 100, height: 100 },
    }),
    { x: 2, y: 84 },
  );
});

test("today timer only counts the part of an overnight session after midnight", () => {
  const noon = new Date("2024-01-15T12:00:00+05:30").getTime();
  const start = dayStartMs(noon);
  const session = {
    memberId: "member-1",
    startedAt: start - 30 * 60 * 1000,
    durationSeconds: 45 * 60,
  };

  assert.equal(sessionSecondsInWindow(session, start, noon), 15 * 60);
  assert.equal(recordedSecondsForWindow([session], "member-1", start, noon), 15 * 60);
});

test("live overnight stopwatch starts today's count at midnight", () => {
  const now = new Date(2024, 0, 15, 0, 10).getTime();
  const start = dayStartMs(now);
  assert.equal(
    liveSecondsForWindow(
      {
        memberId: "member-1",
        timerRunning: true,
        trackingMode: "stopwatch",
        stopwatchStartedAt: start - 20 * 60 * 1000,
        stopwatchElapsedSeconds: 20 * 60,
      },
      start,
      now,
    ),
    10 * 60,
  );
});

test("running stopwatch display is derived from base elapsed and started-at timestamp", () => {
  assert.equal(stopwatchElapsedSeconds({ baseSeconds: 90, startedAt: 1_000, now: 6_250, running: true }), 95);
  assert.equal(stopwatchElapsedSeconds({ baseSeconds: 90, startedAt: 1_000, now: 6_250, running: false }), 90);
});

test("timer display clamps future start timestamps from sync drift", () => {
  assert.deepEqual(
    timerDisplay({ trackingMode: "stopwatch", timerRunning: true, stopwatchStartedAt: 20_000, stopwatchElapsedSeconds: 5 } as never, 10_000),
    { state: "running", text: "00:05", trackingMode: "stopwatch" },
  );
  assert.deepEqual(
    timerDisplay({ trackingMode: "countdown", timerRunning: true, timerStartedAt: 20_000, timerDurationSeconds: 60 } as never, 10_000),
    { state: "running", text: "01:00", trackingMode: "countdown" },
  );
});

test("running countdown display is derived from duration and started-at timestamp", () => {
  assert.equal(countdownRemainingSeconds({ durationSeconds: 120, startedAt: 10_000, now: 40_900, running: true }), 90);
  assert.equal(countdownRemainingSeconds({ durationSeconds: 120, startedAt: 10_000, now: 150_000, running: true }), 0);
  assert.equal(countdownRemainingSeconds({ durationSeconds: 120, fallbackRemainingSeconds: 45, running: false }), 45);
});

test("avatar activity sprite only follows selected activity while timer is running", () => {
  assert.equal(activitySpriteForPresence({ mode: "read", status: "idle", timerRunning: false }), "idle");
  assert.equal(activitySpriteForPresence({ mode: "read", status: "focusing", timerRunning: true }), "reading");
  assert.equal(activitySpriteForPresence({ mode: "away", status: "away", timerRunning: false }), "offline");
});

test("break activity sprite can animate while the timer is stopped", () => {
  assert.equal(activitySpriteForPresence({ mode: "snack", status: "break", timerRunning: false }), "eating");
});

test("productive activities require a running session", () => {
  assert.equal(activityRequiresRunningSession("read"), true);
  assert.equal(activityRequiresRunningSession("study"), true);
  assert.equal(activityRequiresRunningSession("code"), true);
  assert.equal(activityRequiresRunningSession("snack"), false);
  assert.equal(activityRequiresRunningSession("idle"), false);
});

test("inline status stays visible while paused or idle when a status exists", () => {
  assert.equal(shouldShowInlineStatus({ isMe: false, timerRunning: false, statusMessage: "Working through a long chapter" }), true);
  assert.equal(shouldShowInlineStatus({ isMe: false, timerRunning: true, statusMessage: "Working through a long chapter" }), true);
  assert.equal(shouldShowInlineStatus({ isMe: true, timerRunning: false, statusMessage: "Working through a long chapter" }), true);
});

test("resuming from pause restores the previous productive activity and status", () => {
  assert.deepEqual(
    restorePausedSessionState({
      activityMode: "idle",
      statusMessage: "Chapter 4",
      pausedActivityMode: "read",
      pausedStatusMessage: "Chapter 4",
    }),
    {
      activityMode: "read",
      statusMessage: "Chapter 4",
    },
  );
});

test("member session history keeps latest room activity first", () => {
  const sessions: SessionHistoryLike[] = [
    { memberId: "member-1", mode: "study", trackingMode: "countdown", durationSeconds: 900, startedAt: 1000, endedAt: 1900, label: "Chapter 1" },
    { memberId: "member-2", mode: "read", trackingMode: "stopwatch", durationSeconds: 120, startedAt: 2000, endedAt: 2120 },
    { memberId: "member-1", mode: "code", trackingMode: "stopwatch", durationSeconds: 300, startedAt: 3000, endedAt: 3300, label: "Fixes" },
  ];

  assert.deepEqual(sessionHistoryForMember(sessions, "member-1"), [
    { activity: "Code", durationSeconds: 300, endedAt: 3300, label: "Fixes", startedAt: 3000, trackingMode: "stopwatch" },
    { activity: "Study", durationSeconds: 900, endedAt: 1900, label: "Chapter 1", startedAt: 1000, trackingMode: "countdown" },
  ]);
});

test("editable session list only includes the current member", () => {
  const sessions: SessionHistoryLike[] = [
    { memberId: "member-1", mode: "study", trackingMode: "countdown", durationSeconds: 900, startedAt: 1000 },
    { memberId: "member-2", mode: "code", trackingMode: "stopwatch", durationSeconds: 300, startedAt: 3000 },
    { memberId: "member-1", mode: "code", trackingMode: "stopwatch", durationSeconds: 120, startedAt: 2000 },
  ];

  assert.deepEqual(editableSessionsForMember(sessions, "member-1").map((session) => session.startedAt), [2000, 1000]);
});

test("session default name prefers saved status label and falls back to activity", () => {
  assert.equal(sessionDefaultName({ mode: "code", label: "Fix mobile timer" }), "Fix mobile timer");
  assert.equal(sessionDefaultName({ mode: "read" }), "Study");
});
