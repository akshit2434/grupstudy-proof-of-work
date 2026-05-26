import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  accountSocialNotificationCount,
  homeSocialSections,
  outgoingFriendRequestCopy,
  type AccountSocialCounts,
} from "../apps/web/lib/account-social";

describe("account social helpers", () => {
  test("counts waiting social notifications without outgoing requests", () => {
    const counts: AccountSocialCounts = {
      incomingFriendRequests: 2,
      outgoingFriendRequests: 4,
      roomInvites: 1,
      unreadChats: 3,
      roomJoinRequests: 1,
    };

    assert.equal(accountSocialNotificationCount(counts), 7);
  });

  test("returns compact home section metadata for signed-in accounts", () => {
    const sections = homeSocialSections({
      friendCount: 3,
      incomingFriendRequests: 1,
      outgoingFriendRequests: 2,
      roomInvites: 0,
    });

    assert.deepEqual(sections, [
      { key: "friends", label: "Friends", count: 3, tone: "ready" },
      { key: "requests", label: "Requests", count: 3, tone: "waiting" },
      { key: "invites", label: "Room invites", count: 0, tone: "quiet" },
    ]);
  });

  test("uses direct outgoing friend request copy", () => {
    assert.equal(outgoingFriendRequestCopy("Nora"), "Waiting on Nora");
    assert.equal(outgoingFriendRequestCopy(""), "Waiting on friend");
  });
});
