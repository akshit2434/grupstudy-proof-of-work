import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const presenceStatus = v.union(
  v.literal("online"),
  v.literal("focusing"),
  v.literal("break"),
  v.literal("idle"),
  v.literal("away"),
  v.literal("offline"),
  v.literal("reconnecting"),
);

const activityMode = v.union(
  v.literal("idle"),
  v.literal("study"),
  v.literal("read"),
  v.literal("code"),
  v.literal("snack"),
  v.literal("rest"),
  v.literal("away"),
);

const trackingMode = v.union(v.literal("countdown"), v.literal("stopwatch"));
const roomJoinState = v.union(v.literal("open"), v.literal("closed"));
const audioKind = v.union(v.literal("lofi"), v.literal("ambient"), v.literal("mixed"));
const roomKind = v.union(v.literal("personal"), v.literal("shared"));
const noteAccessKind = v.union(v.literal("owner"), v.literal("shared"));

export default defineSchema({
  ...authTables,

  profiles: defineTable({
    userId: v.optional(v.id("users")),
    defaultRoomId: v.optional(v.id("rooms")),
    username: v.optional(v.string()),
    displayName: v.string(),
    avatarPack: v.string(),
    statusMessage: v.optional(v.string()),
    statusVisibility: v.union(
      v.literal("private"),
      v.literal("roomMembers"),
      v.literal("publicByLink"),
    ),
    preferredTrackingMode: trackingMode,
    onboardingCompleted: v.boolean(),
  })
    .index("by_userId", ["userId"])
    .index("by_username", ["username"])
    .index("by_displayName", ["displayName"]),

  rooms: defineTable({
    ownerId: v.optional(v.id("profiles")),
    ownerProfileId: v.optional(v.id("profiles")),
    kind: v.optional(roomKind),
    name: v.string(),
    topic: v.optional(v.string()),
    description: v.optional(v.string()),
    visibility: v.union(
      v.literal("private"),
      v.literal("inviteOnly"),
      v.literal("publicByLink"),
    ),
    theme: v.string(),
    customizationJson: v.optional(v.string()),
    inviteCode: v.optional(v.string()),
    inviteCreatedAt: v.optional(v.number()),
    inviteExpiresAt: v.optional(v.number()),
    joinState: v.optional(roomJoinState),
    closedAt: v.optional(v.number()),
    lastActiveAt: v.optional(v.number()),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_ownerProfileId_and_kind", ["ownerProfileId", "kind"])
    .index("by_inviteCode", ["inviteCode"]),

  roomMembers: defineTable({
    roomId: v.id("rooms"),
    profileId: v.optional(v.id("profiles")),
    guestName: v.optional(v.string()),
    avatarPack: v.optional(v.string()),
    role: v.union(v.literal("owner"), v.literal("member"), v.literal("guest")),
    joinedAt: v.number(),
    lastSeenAt: v.number(),
    disconnectedAt: v.optional(v.number()),
  })
    .index("by_roomId", ["roomId"])
    .index("by_profileId", ["profileId"]),

  roomPresence: defineTable({
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    profileId: v.optional(v.id("profiles")),
    status: presenceStatus,
    mode: activityMode,
    statusMessage: v.optional(v.string()),
    focusLabel: v.optional(v.string()),
    focusTagId: v.optional(v.id("focusTags")),
    trackingMode: v.optional(trackingMode),
    timerRunning: v.boolean(),
    timerStartedAt: v.optional(v.number()),
    timerDurationSeconds: v.optional(v.number()),
    stopwatchStartedAt: v.optional(v.number()),
    stopwatchElapsedSeconds: v.optional(v.number()),
    positionX: v.optional(v.number()),
    positionY: v.optional(v.number()),
    audioActive: v.optional(v.boolean()),
    audioKind: v.optional(audioKind),
    updatedAt: v.number(),
  })
    .index("by_roomId", ["roomId"])
    .index("by_memberId", ["memberId"]),

  accountPresence: defineTable({
    profileId: v.id("profiles"),
    roomId: v.optional(v.id("rooms")),
    memberId: v.optional(v.id("roomMembers")),
    status: presenceStatus,
    mode: activityMode,
    statusMessage: v.optional(v.string()),
    focusLabel: v.optional(v.string()),
    trackingMode: v.optional(trackingMode),
    timerRunning: v.boolean(),
    timerStartedAt: v.optional(v.number()),
    timerDurationSeconds: v.optional(v.number()),
    stopwatchStartedAt: v.optional(v.number()),
    stopwatchElapsedSeconds: v.optional(v.number()),
    audioActive: v.optional(v.boolean()),
    audioKind: v.optional(audioKind),
    updatedAt: v.number(),
  })
    .index("by_profileId", ["profileId"])
    .index("by_roomId", ["roomId"]),

  roomMemberSessions: defineTable({
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    clientSessionId: v.string(),
    lastSeenAt: v.number(),
    disconnectedAt: v.optional(v.number()),
  })
    .index("by_roomId", ["roomId"])
    .index("by_memberId", ["memberId"])
    .index("by_memberId_and_clientSessionId", ["memberId", "clientSessionId"]),

  focusTags: defineTable({
    profileId: v.optional(v.id("profiles")),
    roomId: v.optional(v.id("rooms")),
    memberId: v.optional(v.id("roomMembers")),
    name: v.string(),
    color: v.string(),
    createdAt: v.optional(v.number()),
  })
    .index("by_profileId", ["profileId"])
    .index("by_roomId", ["roomId"])
    .index("by_memberId", ["memberId"]),

  focusSessions: defineTable({
    profileId: v.optional(v.id("profiles")),
    roomId: v.optional(v.id("rooms")),
    memberId: v.optional(v.id("roomMembers")),
    mode: activityMode,
    trackingMode,
    tagId: v.optional(v.id("focusTags")),
    label: v.optional(v.string()),
    durationSeconds: v.number(),
    note: v.optional(v.string()),
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    interrupted: v.boolean(),
    recoveredAt: v.optional(v.number()),
    clientRecordId: v.optional(v.string()),
  })
    .index("by_profileId_and_startedAt", ["profileId", "startedAt"])
    .index("by_roomId_and_startedAt", ["roomId", "startedAt"])
    .index("by_profileId_and_clientRecordId", ["profileId", "clientRecordId"])
    .index("by_memberId_and_clientRecordId", ["memberId", "clientRecordId"]),

  roomNotes: defineTable({
    roomId: v.id("rooms"),
    memberId: v.optional(v.id("roomMembers")),
    profileId: v.optional(v.id("profiles")),
    ownerProfileId: v.optional(v.id("profiles")),
    originRoomId: v.optional(v.id("rooms")),
    sourceNoteId: v.optional(v.id("roomNotes")),
    title: v.optional(v.string()),
    color: v.optional(v.string()),
    font: v.optional(v.string()),
    body: v.string(),
    visibility: v.optional(v.union(v.literal("personal"), v.literal("room"))),
    boardX: v.optional(v.number()),
    boardY: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_roomId", ["roomId"])
    .index("by_memberId", ["memberId"])
    .index("by_profileId", ["profileId"])
    .index("by_ownerProfileId_and_updatedAt", ["ownerProfileId", "updatedAt"])
    .index("by_originRoomId", ["originRoomId"])
    .index("by_profileId_and_updatedAt", ["profileId", "updatedAt"]),

  noteAccess: defineTable({
    noteId: v.id("roomNotes"),
    profileId: v.id("profiles"),
    kind: noteAccessKind,
    roomId: v.optional(v.id("rooms")),
    grantedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_profileId_and_updatedAt", ["profileId", "updatedAt"])
    .index("by_noteId_and_profileId", ["noteId", "profileId"])
    .index("by_noteId", ["noteId"]),

  roomMessages: defineTable({
    roomId: v.id("rooms"),
    memberId: v.optional(v.id("roomMembers")),
    profileId: v.optional(v.id("profiles")),
    guestName: v.optional(v.string()),
    kind: v.union(v.literal("user"), v.literal("system")),
    body: v.string(),
    createdAt: v.number(),
  }).index("by_roomId_and_createdAt", ["roomId", "createdAt"]),

  friendships: defineTable({
    requesterProfileId: v.id("profiles"),
    recipientProfileId: v.id("profiles"),
    profilePairKey: v.string(),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("declined")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_requesterProfileId_and_status", ["requesterProfileId", "status"])
    .index("by_recipientProfileId_and_status", ["recipientProfileId", "status"])
    .index("by_profilePairKey", ["profilePairKey"]),

  roomFriendInvites: defineTable({
    roomId: v.id("rooms"),
    senderProfileId: v.id("profiles"),
    recipientProfileId: v.id("profiles"),
    kind: v.union(v.literal("invite"), v.literal("joinRequest")),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("dismissed")),
    expiresAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_recipientProfileId_and_status", ["recipientProfileId", "status"])
    .index("by_senderProfileId_and_roomId", ["senderProfileId", "roomId"])
    .index("by_roomId_and_recipientProfileId", ["roomId", "recipientProfileId"]),

  roomJoinRequests: defineTable({
    roomId: v.id("rooms"),
    requesterProfileId: v.id("profiles"),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("declined")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_roomId", ["roomId"])
    .index("by_roomId_and_status", ["roomId", "status"])
    .index("by_roomId_and_requesterProfileId", ["roomId", "requesterProfileId"])
    .index("by_requesterProfileId_and_status", ["requesterProfileId", "status"]),

  productiveTimeResets: defineTable({
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    profileId: v.optional(v.id("profiles")),
    resetAt: v.number(),
  })
    .index("by_memberId_and_resetAt", ["memberId", "resetAt"])
    .index("by_profileId_and_resetAt", ["profileId", "resetAt"]),
});
