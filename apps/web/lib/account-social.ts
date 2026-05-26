export type AccountSocialCounts = {
  incomingFriendRequests: number;
  outgoingFriendRequests: number;
  roomInvites: number;
  unreadChats: number;
  roomJoinRequests: number;
};

export type HomeSocialSection = {
  key: "friends" | "requests" | "invites";
  label: string;
  count: number;
  tone: "ready" | "waiting" | "quiet";
};

export function accountSocialNotificationCount(counts: AccountSocialCounts) {
  return counts.incomingFriendRequests + counts.roomInvites + counts.unreadChats + counts.roomJoinRequests;
}

export function homeSocialSections(counts: {
  friendCount: number;
  incomingFriendRequests: number;
  outgoingFriendRequests: number;
  roomInvites: number;
}): HomeSocialSection[] {
  const requestCount = counts.incomingFriendRequests + counts.outgoingFriendRequests;
  return [
    {
      key: "friends",
      label: "Friends",
      count: counts.friendCount,
      tone: counts.friendCount > 0 ? "ready" : "quiet",
    },
    {
      key: "requests",
      label: "Requests",
      count: requestCount,
      tone: requestCount > 0 ? "waiting" : "quiet",
    },
    {
      key: "invites",
      label: "Room invites",
      count: counts.roomInvites,
      tone: counts.roomInvites > 0 ? "waiting" : "quiet",
    },
  ];
}

export function outgoingFriendRequestCopy(displayName: string) {
  const name = displayName.trim();
  return name ? `Waiting on ${name}` : "Waiting on friend";
}
