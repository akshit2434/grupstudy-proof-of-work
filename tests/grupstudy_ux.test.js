import { describe, expect, test } from "bun:test";
import {
  entryCopyForInvite,
  focusDurationPresets,
  helperCopy,
  normalizeDurationSeconds,
  savedSessionCopy,
  statusInputDisabled,
  shouldShowInviteOnlyEntry,
  shouldShowRoomTimerControl,
} from "../apps/web/lib/grupstudy-ux";

describe("grupstudy UX helpers", () => {
  test("uses friend-first entry copy when an invite is present", () => {
    expect(shouldShowInviteOnlyEntry("ROOM123", null)).toBe(true);
    expect(entryCopyForInvite("ROOM123")).toEqual({
      heading: "Join",
      nameLabel: "Your name",
      inviteLabel: "Invite link",
      submitLabel: "Enter room",
    });
  });

  test("keeps duration presets short and clamps custom duration", () => {
    expect(focusDurationPresets.map((preset) => preset.minutes)).toEqual([5, 15, 25, 45, 60]);
    expect(normalizeDurationSeconds(0)).toBe(60);
    expect(normalizeDurationSeconds(24 * 60 * 60)).toBe(23 * 3600 + 59 * 60 + 59);
    expect(normalizeDurationSeconds(25 * 60)).toBe(25 * 60);
  });

  test("keeps empty-state and action copy brief", () => {
    expect(helperCopy.waitingForFriends).toBe("Waiting for friends.");
    expect(helperCopy.emptyChat).toBe("No messages yet.");
    expect(helperCopy.statusShared).toBe("Shared");
  });

  test("saves sessions automatically with short confirmation copy", () => {
    expect(savedSessionCopy(25 * 60)).toBe("Saved 25:00");
    expect(savedSessionCopy(42 * 60 + 13)).toBe("Saved 42:13");
  });

  test("only shows room timer when it is socially relevant", () => {
    expect(shouldShowRoomTimerControl(1, false)).toBe(false);
    expect(shouldShowRoomTimerControl(1, true)).toBe(true);
    expect(shouldShowRoomTimerControl(2, false)).toBe(true);
  });

  test("status input stays available while idle and only locks in status-only mode", () => {
    expect(statusInputDisabled("countdown")).toBe(false);
    expect(statusInputDisabled("stopwatch")).toBe(false);
    expect(statusInputDisabled("status")).toBe(true);
  });
});
