import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import {
  buildInviteCode,
  closedRoomMessage,
  closedRoomRequestSentMessage,
  closedRoomSignInMessage,
  friendNeedsAccountMessage,
  invalidInviteMessage,
  inviteLinkTtlMs,
  isPastDisconnectGrace,
  isPresenceStale,
  normalizeInviteCode,
  pickNextOwner,
  stalePresenceMs,
} from "../packages/core/room-policy";
import { resolveSelfDisplayName } from "../packages/core/identity";

const activityMode = v.union(
  v.literal("idle"),
  v.literal("study"),
  v.literal("read"),
  v.literal("code"),
  v.literal("snack"),
  v.literal("rest"),
  v.literal("away"),
);

const presenceStatus = v.union(
  v.literal("online"),
  v.literal("focusing"),
  v.literal("break"),
  v.literal("idle"),
  v.literal("away"),
  v.literal("offline"),
  v.literal("reconnecting"),
);

const trackingMode = v.union(v.literal("countdown"), v.literal("stopwatch"));
const noteVisibility = v.union(v.literal("personal"), v.literal("room"));
const roomInviteKind = v.union(v.literal("invite"), v.literal("joinRequest"));
const roomJoinState = v.union(v.literal("open"), v.literal("closed"));
const audioKind = v.union(v.literal("lofi"), v.literal("ambient"), v.literal("mixed"));
const statusVisibility = v.union(v.literal("private"), v.literal("roomMembers"), v.literal("publicByLink"));
const roomKind = v.union(v.literal("personal"), v.literal("shared"));

const tagColors = ["#ffd166", "#7fc8b6", "#f0a06d", "#b784d7", "#6f8fcf", "#e86f68"] as const;
const roomTtlMs = 24 * 60 * 60 * 1000;
const roomFriendInviteTtlMs = 30 * 60 * 1000;
const roomFriendNudgeCooldownMs = 12 * 1000;
const defaultAvatarPack = "avatar-ivy";
const avatarPacks = ["avatar-ivy", "avatar-milo", "avatar-adrian", "avatar-nora"] as const;

function normalizeAvatarPack(value: string | undefined) {
  const trimmed = value?.trim().slice(0, 48);
  return trimmed && avatarPacks.includes(trimmed as (typeof avatarPacks)[number]) ? trimmed : defaultAvatarPack;
}

async function getProfileAvatarPack(ctx: QueryCtx | MutationCtx, profileId: Id<"profiles"> | null) {
  if (!profileId) return defaultAvatarPack;
  const profile = await ctx.db.get(profileId);
  return normalizeAvatarPack(profile?.avatarPack);
}

function clampBoardNotePosition(position: { x: number; y: number }) {
  return {
    boardX: Math.max(2, Math.min(88, position.x)),
    boardY: Math.max(3, Math.min(84, position.y)),
  };
}

async function getAuthProfileId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) {
    return null;
  }

  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  return profile?._id ?? null;
}

function profilePairKey(profileIdA: Id<"profiles">, profileIdB: Id<"profiles">) {
  return [profileIdA, profileIdB].sort().join(":");
}

async function getOrCreateProfile(ctx: MutationCtx, displayName: string) {
  const userId = await getAuthUserId(ctx);
  if (!userId) {
    return null;
  }

  const existing = await ctx.db
    .query("profiles")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .unique();
  if (existing) {
    const patch = {
      ...(existing.displayName !== displayName ? { displayName } : {}),
      ...(normalizeAvatarPack(existing.avatarPack) !== existing.avatarPack ? { avatarPack: defaultAvatarPack } : {}),
    };
    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(existing._id, patch);
    }
    return existing._id;
  }

  return await ctx.db.insert("profiles", {
    userId,
    displayName,
    avatarPack: defaultAvatarPack,
    statusVisibility: "roomMembers",
    preferredTrackingMode: "countdown",
    onboardingCompleted: true,
  });
}

async function grantNoteAccess(ctx: MutationCtx, noteId: Id<"roomNotes">, profileId: Id<"profiles">, kind: "owner" | "shared", roomId: Id<"rooms"> | undefined, now = Date.now()) {
  const existing = await ctx.db
    .query("noteAccess")
    .withIndex("by_noteId_and_profileId", (q) => q.eq("noteId", noteId).eq("profileId", profileId))
    .unique();
  if (existing) {
    await ctx.db.patch(existing._id, { kind, roomId, updatedAt: now });
    return existing._id;
  }
  return await ctx.db.insert("noteAccess", {
    noteId,
    profileId,
    kind,
    ...(roomId ? { roomId } : {}),
    grantedAt: now,
    updatedAt: now,
  });
}

async function revokeSharedNoteAccess(ctx: MutationCtx, noteId: Id<"roomNotes">, ownerProfileId: Id<"profiles"> | undefined) {
  const grants = await ctx.db.query("noteAccess").withIndex("by_noteId", (q) => q.eq("noteId", noteId)).take(100);
  await Promise.all(
    grants
      .filter((grant) => grant.kind === "shared" && grant.profileId !== ownerProfileId)
      .map((grant) => ctx.db.delete(grant._id)),
  );
}

async function shareRoomNoteWithMembers(ctx: MutationCtx, note: Doc<"roomNotes">, now = Date.now()) {
  const ownerProfileId = note.ownerProfileId ?? note.profileId;
  if (!ownerProfileId) return;
  await grantNoteAccess(ctx, note._id, ownerProfileId, "owner", note.roomId, now);
  if ((note.visibility ?? "personal") !== "room") {
    await revokeSharedNoteAccess(ctx, note._id, ownerProfileId);
    return;
  }
  const members = await ctx.db.query("roomMembers").withIndex("by_roomId", (q) => q.eq("roomId", note.roomId)).take(80);
  await Promise.all(
    members
      .flatMap((member) => (member.profileId && member.profileId !== ownerProfileId ? [member.profileId] : []))
      .map((profileId) => grantNoteAccess(ctx, note._id, profileId, "shared", note.roomId, now)),
  );
}

async function ensurePersonalRoomForProfile(ctx: MutationCtx, profileId: Id<"profiles">, displayName: string, now = Date.now()) {
  const profile = await ctx.db.get(profileId);
  if (!profile) throw new Error("Profile not found");
  if (profile.defaultRoomId) {
    const existing = await ctx.db.get(profile.defaultRoomId);
    if (existing) return existing._id;
  }
  const existingPersonalRoom = await ctx.db
    .query("rooms")
    .withIndex("by_ownerProfileId_and_kind", (q) => q.eq("ownerProfileId", profileId).eq("kind", "personal"))
    .unique();
  if (existingPersonalRoom) {
    await ctx.db.patch(profileId, { defaultRoomId: existingPersonalRoom._id });
    return existingPersonalRoom._id;
  }
  const roomId = await ctx.db.insert("rooms", {
    ownerId: profileId,
    ownerProfileId: profileId,
    kind: "personal",
    name: `${displayName}'s room`,
    visibility: "inviteOnly",
    joinState: "open",
    theme: "tiny-desk",
    customizationJson: "{}",
    lastActiveAt: now,
  });
  await Promise.all([
    ctx.db.patch(profileId, { defaultRoomId: roomId }),
  ]);
  return roomId;
}

async function ensureRoomMembership(ctx: MutationCtx, roomId: Id<"rooms">, profileId: Id<"profiles"> | null, displayName: string, role: "owner" | "member" | "guest", now = Date.now()) {
  const reusable = profileId
    ? (await ctx.db.query("roomMembers").withIndex("by_profileId", (q) => q.eq("profileId", profileId)).take(20)).find((member) => member.roomId === roomId)
    : null;
  if (reusable) {
    await ctx.db.patch(reusable._id, {
      lastSeenAt: now,
      disconnectedAt: undefined,
      avatarPack: await getProfileAvatarPack(ctx, profileId),
    });
    return reusable._id;
  }
  return await ctx.db.insert("roomMembers", {
    roomId,
    avatarPack: await getProfileAvatarPack(ctx, profileId),
    role,
    joinedAt: now,
    lastSeenAt: now,
    ...(profileId ? { profileId } : { guestName: displayName }),
  });
}

async function upsertDefaultPresence(ctx: MutationCtx, roomId: Id<"rooms">, memberId: Id<"roomMembers">, profileId: Id<"profiles"> | undefined, now = Date.now()) {
  const existing = await ctx.db.query("roomPresence").withIndex("by_memberId", (q) => q.eq("memberId", memberId)).unique();
  if (existing) {
    await ctx.db.patch(existing._id, {
      status: "online",
      timerRunning: existing.timerRunning,
      updatedAt: now,
      ...(profileId ? { profileId } : {}),
    });
    return existing._id;
  }
  return await ctx.db.insert("roomPresence", {
    roomId,
    memberId,
    status: "online",
    mode: "idle",
    timerRunning: false,
    positionX: 48,
    positionY: 0,
    updatedAt: now,
    ...(profileId ? { profileId } : {}),
  });
}

async function requireAuthProfileId(ctx: MutationCtx, displayName?: string) {
  const profileId = await getOrCreateProfile(ctx, resolveSelfDisplayName([displayName]));
  if (!profileId) {
    throw new Error("Not authenticated");
  }
  return profileId;
}

async function getRoomMember(ctx: QueryCtx | MutationCtx, roomId: Id<"rooms">, memberId: Id<"roomMembers">) {
  const member = await ctx.db.get(memberId);
  if (!member || member.roomId !== roomId) {
    throw new Error("Room member not found");
  }
  return member;
}

async function getMemberDisplayName(ctx: QueryCtx | MutationCtx, member: Doc<"roomMembers">) {
  if (member.profileId) {
    const profile = await ctx.db.get(member.profileId);
    return profile?.displayName ?? member.guestName ?? "Someone";
  }
  if (member.guestName) {
    return member.guestName;
  }
  return "Someone";
}

async function deleteRoomBundle(ctx: MutationCtx, roomId: Id<"rooms">) {
  const [members, memberSessions, joinRequests, presence, notes, messages, tags, focusSessions] = await Promise.all([
    ctx.db.query("roomMembers").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("roomMemberSessions").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(200),
    ctx.db.query("roomJoinRequests").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("roomPresence").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("roomNotes").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("roomMessages").withIndex("by_roomId_and_createdAt", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("focusTags").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(100),
    ctx.db.query("focusSessions").withIndex("by_roomId_and_startedAt", (q) => q.eq("roomId", roomId)).take(200),
  ]);
  const noteAccess = await Promise.all(notes.map((note) => ctx.db.query("noteAccess").withIndex("by_noteId", (q) => q.eq("noteId", note._id)).take(100)));
  await Promise.all([...memberSessions, ...joinRequests, ...presence, ...noteAccess.flat(), ...notes, ...messages, ...tags, ...focusSessions, ...members].map((row) => ctx.db.delete(row._id)));
  await ctx.db.delete(roomId);
}

async function deleteRoomMember(ctx: MutationCtx, memberId: Id<"roomMembers">) {
  const [presence, sessions] = await Promise.all([
    ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", memberId))
      .unique(),
    ctx.db
      .query("roomMemberSessions")
      .withIndex("by_memberId", (q) => q.eq("memberId", memberId))
      .take(50),
  ]);
  await Promise.all([
    ...(presence ? [ctx.db.delete(presence._id)] : []),
    ...sessions.map((session) => ctx.db.delete(session._id)),
  ]);
  await ctx.db.delete(memberId);
}

async function upsertMemberSession(ctx: MutationCtx, roomId: Id<"rooms">, memberId: Id<"roomMembers">, clientSessionId: string | undefined, now: number) {
  const cleanId = clientSessionId?.trim().slice(0, 96);
  if (!cleanId) return;
  const existing = await ctx.db
    .query("roomMemberSessions")
    .withIndex("by_memberId_and_clientSessionId", (q) => q.eq("memberId", memberId).eq("clientSessionId", cleanId))
    .unique();
  if (existing) {
    await ctx.db.patch(existing._id, { lastSeenAt: now, disconnectedAt: undefined });
    return;
  }
  await ctx.db.insert("roomMemberSessions", {
    roomId,
    memberId,
    clientSessionId: cleanId,
    lastSeenAt: now,
  });
}

async function reconcileRoomAfterMemberLeft(ctx: MutationCtx, roomId: Id<"rooms">, departedMember?: Doc<"roomMembers">) {
  const room = await ctx.db.get(roomId);
  if (!room) {
    return { deletedRoom: true };
  }

  const remainingMembers = await ctx.db
    .query("roomMembers")
    .withIndex("by_roomId", (q) => q.eq("roomId", roomId))
    .take(40);
  if (remainingMembers.length === 0) {
    await deleteRoomBundle(ctx, roomId);
    return { deletedRoom: true };
  }

  const ownerStillPresent = remainingMembers.some((member) => member.role === "owner");
  if (!ownerStillPresent || departedMember?.role === "owner") {
    const nextOwner = pickNextOwner(remainingMembers);
    if (nextOwner) {
      await ctx.db.patch(nextOwner._id, { role: "owner" });
      await ctx.db.patch(roomId, {
        lastActiveAt: Date.now(),
        ...(nextOwner.profileId ? { ownerId: nextOwner.profileId } : {}),
      });
      await ctx.db.insert("roomMessages", {
        roomId,
        kind: "system",
        body: `${await getMemberDisplayName(ctx, nextOwner)} is room admin now.`,
        createdAt: Date.now(),
        ...(nextOwner.profileId ? { profileId: nextOwner.profileId } : {}),
        ...(nextOwner.guestName ? { guestName: nextOwner.guestName } : {}),
      });
    }
  }

  return { deletedRoom: false };
}

async function pruneDisconnectedMembers(ctx: MutationCtx, roomId: Id<"rooms">, now: number) {
  const members = await ctx.db
    .query("roomMembers")
    .withIndex("by_roomId", (q) => q.eq("roomId", roomId))
    .take(40);
  for (const member of members) {
    const [presence, sessions] = await Promise.all([
      ctx.db
        .query("roomPresence")
        .withIndex("by_memberId", (q) => q.eq("memberId", member._id))
        .unique(),
      ctx.db
        .query("roomMemberSessions")
        .withIndex("by_memberId", (q) => q.eq("memberId", member._id))
        .take(50),
    ]);
    await Promise.all(
      sessions
        .filter((session) => isPastDisconnectGrace(session.disconnectedAt, now) || now - session.lastSeenAt > stalePresenceMs)
        .map((session) => ctx.db.delete(session._id)),
    );
    if (isPastDisconnectGrace(member.disconnectedAt, now)) {
      const displayName = await getMemberDisplayName(ctx, member);
      await deleteRoomMember(ctx, member._id);
      const result = await reconcileRoomAfterMemberLeft(ctx, roomId, member);
      if (result.deletedRoom) {
        return { deletedRoom: true };
      }
      await ctx.db.insert("roomMessages", {
        roomId,
        kind: "system",
        body: `${displayName} left.`,
        createdAt: now,
        ...(member.profileId ? { profileId: member.profileId } : {}),
        ...(member.guestName ? { guestName: member.guestName } : {}),
      });
      continue;
    }
    if (presence && isPresenceStale(presence.updatedAt, now)) {
      await ctx.db.patch(presence._id, {
        status: "offline",
        timerRunning: false,
        updatedAt: now,
      });
    }
  }
  return { deletedRoom: false };
}

async function allocateInviteCode(ctx: MutationCtx, roomId: Id<"rooms">, now = Date.now()) {
  for (let salt = 0; salt < 16; salt += 1) {
    const inviteCode = buildInviteCode(`${roomId}:${now}:${Math.random().toString(36).slice(2)}`, salt);
    const existing = await ctx.db
      .query("rooms")
      .withIndex("by_inviteCode", (q) => q.eq("inviteCode", inviteCode))
      .unique();
    if (!existing || existing._id === roomId) {
      return inviteCode;
    }
  }
  throw new Error("Could not create room code");
}

async function rotateRoomInviteLink(ctx: MutationCtx, roomId: Id<"rooms">, now = Date.now()) {
  const inviteCode = await allocateInviteCode(ctx, roomId, now);
  const inviteExpiresAt = now + inviteLinkTtlMs;
  await ctx.db.patch(roomId, { inviteCode, inviteCreatedAt: now, inviteExpiresAt });
  return { inviteCode, inviteExpiresAt };
}

async function sweepInactiveRoomsBatch(ctx: MutationCtx) {
  const now = Date.now();
  const rooms = await ctx.db.query("rooms").take(40);
  let deleted = 0;
  for (const room of rooms) {
    const pruned = await pruneDisconnectedMembers(ctx, room._id, now);
    if (pruned.deletedRoom) {
      deleted += 1;
      continue;
    }
    const liveRoom = await ctx.db.get(room._id);
    if (!liveRoom) {
      deleted += 1;
      continue;
    }
    const members = await ctx.db
      .query("roomMembers")
      .withIndex("by_roomId", (q) => q.eq("roomId", room._id))
      .take(40);
    if (members.length === 0 || members.every((member) => now - member.lastSeenAt > roomTtlMs)) {
      await deleteRoomBundle(ctx, room._id);
      deleted += 1;
    }
  }
  return deleted;
}

export const createRoom = mutation({
  args: {
    displayName: v.string(),
    roomName: v.optional(v.string()),
    joinState: v.optional(roomJoinState),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const profileId = await getOrCreateProfile(ctx, args.displayName);
    const avatarPack = await getProfileAvatarPack(ctx, profileId);
    const roomId = await ctx.db.insert("rooms", {
      name: args.roomName?.trim() || `${args.displayName}'s room`,
      kind: "shared",
      visibility: "inviteOnly",
      joinState: args.joinState ?? "open",
      theme: "tiny-desk",
      customizationJson: "{}",
      lastActiveAt: now,
      ...(profileId ? { ownerId: profileId, ownerProfileId: profileId } : {}),
    });

    const memberId = await ctx.db.insert("roomMembers", {
      roomId,
      avatarPack,
      role: "owner",
      joinedAt: now,
      lastSeenAt: now,
      ...(profileId ? { profileId } : { guestName: args.displayName }),
    });

    await ctx.db.insert("roomPresence", {
      roomId,
      memberId,
      status: "online",
      mode: "idle",
      timerRunning: false,
      positionX: 48,
      positionY: 0,
      updatedAt: now,
      ...(profileId ? { profileId } : {}),
    });

    await ctx.db.insert("roomMessages", {
      roomId,
      kind: "system",
      body: `${args.displayName} opened the room.`,
      createdAt: now,
      ...(profileId ? { profileId } : { guestName: args.displayName }),
    });

    return { roomId, memberId, inviteCode: "", profileId: profileId ?? undefined };
  },
});

export const ensureMyRoom = mutation({
  args: {
    displayName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const displayName = resolveSelfDisplayName([args.displayName]);
    const profileId = await getOrCreateProfile(ctx, displayName);

    if (!profileId) {
      const roomId = await ctx.db.insert("rooms", {
        kind: "personal",
        name: "My room",
        visibility: "inviteOnly",
        joinState: "open",
        theme: "tiny-desk",
        customizationJson: "{}",
        lastActiveAt: now,
      });
      const memberId = await ensureRoomMembership(ctx, roomId, null, displayName, "owner", now);
      await upsertDefaultPresence(ctx, roomId, memberId, undefined, now);
      return { roomId, memberId, inviteCode: "", profileId: undefined, homeRoomId: roomId, homeInviteCode: "" };
    }

    const roomId = await ensurePersonalRoomForProfile(ctx, profileId, displayName, now);
    const room = await ctx.db.get(roomId);
    const memberId = await ensureRoomMembership(ctx, roomId, profileId, displayName, "owner", now);
    await upsertDefaultPresence(ctx, roomId, memberId, profileId, now);
    await ctx.db.patch(roomId, { lastActiveAt: now });
    return {
      roomId,
      memberId,
      inviteCode: room?.inviteCode ?? "",
      profileId,
      homeRoomId: roomId,
      homeInviteCode: room?.inviteCode ?? "",
    };
  },
});

export const createRoomInviteLink = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    await getRoomMember(ctx, args.roomId, args.memberId);
    return await rotateRoomInviteLink(ctx, args.roomId);
  },
});

export const claimCurrentMember = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    displayName: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const profileId = await requireAuthProfileId(ctx, args.displayName);
    const profile = await ctx.db.get(profileId);
    const displayName = profile?.displayName ?? resolveSelfDisplayName([args.displayName]);
    const avatarPack = normalizeAvatarPack(profile?.avatarPack);

    await ctx.db.patch(member._id, {
      profileId,
      avatarPack,
      lastSeenAt: now,
      disconnectedAt: undefined,
    });

    const presence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", member._id))
      .unique();
    if (presence) {
      await ctx.db.patch(presence._id, { profileId, updatedAt: now });
    }

    const room = await ctx.db.get(args.roomId);
    if (room && !room.ownerId && member.role === "owner") {
      await ctx.db.patch(room._id, { ownerId: profileId });
    }

    return { profileId, displayName, avatarPack };
  },
});

export const joinByInvite = mutation({
  args: {
    inviteCode: v.string(),
    displayName: v.string(),
    previousMemberId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await sweepInactiveRoomsBatch(ctx);
    const inviteCode = normalizeInviteCode(args.inviteCode);
    if (!inviteCode) {
      return { ok: false, message: invalidInviteMessage };
    }
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_inviteCode", (q) => q.eq("inviteCode", inviteCode))
      .unique();
    if (!room || !room.inviteExpiresAt || room.inviteExpiresAt <= now) {
      return { ok: false, message: invalidInviteMessage };
    }

    const profileId = await getOrCreateProfile(ctx, args.displayName);
    const profileAvatarPack = await getProfileAvatarPack(ctx, profileId);
    const previousMemberId = args.previousMemberId ? ctx.db.normalizeId("roomMembers", args.previousMemberId) : null;
    const previousMember = previousMemberId ? await ctx.db.get(previousMemberId) : null;
    const existingMember = profileId
      ? await ctx.db
          .query("roomMembers")
          .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
          .take(20)
      : [];
    const reusable =
      previousMember?.roomId === room._id
        ? previousMember
        : existingMember.find((member) => member.roomId === room._id);
    if ((room.joinState ?? "open") === "closed" && !reusable) {
      if (!profileId) {
        return { ok: false, authRequired: true, message: closedRoomSignInMessage };
      }
      const existingRequest = await ctx.db
        .query("roomJoinRequests")
        .withIndex("by_roomId_and_requesterProfileId", (q) => q.eq("roomId", room._id).eq("requesterProfileId", profileId))
        .unique();
      if (existingRequest?.status !== "accepted") {
        if (!existingRequest) {
          await ctx.db.insert("roomJoinRequests", {
            roomId: room._id,
            requesterProfileId: profileId,
            status: "pending",
            createdAt: now,
            updatedAt: now,
          });
        } else if (existingRequest.status === "declined") {
          await ctx.db.patch(existingRequest._id, { status: "pending", updatedAt: now });
        }
        return { ok: false, waitlisted: true, message: closedRoomRequestSentMessage };
      }
    }

    const memberId =
      reusable?._id ??
      (await ctx.db.insert("roomMembers", {
        roomId: room._id,
        avatarPack: profileId ? profileAvatarPack : defaultAvatarPack,
        role: "guest",
        joinedAt: now,
        lastSeenAt: now,
        ...(profileId ? { profileId } : { guestName: args.displayName }),
      }));

    const existingPresence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", memberId))
      .unique();
    if (existingPresence) {
      await ctx.db.patch(existingPresence._id, {
        status: "online",
        positionX: existingPresence.positionX ?? 58,
        positionY: existingPresence.positionY ?? 0,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("roomPresence", {
        roomId: room._id,
        memberId,
        status: "online",
        mode: "idle",
        timerRunning: false,
        positionX: 38 + (now % 24),
        positionY: 0,
        updatedAt: now,
        ...(profileId ? { profileId } : {}),
      });
    }

    await ctx.db.patch(memberId, {
      lastSeenAt: now,
      disconnectedAt: undefined,
      avatarPack: profileId ? profileAvatarPack : normalizeAvatarPack(reusable?.avatarPack),
      ...(profileId ? { profileId } : { guestName: args.displayName }),
    });
    await ctx.db.patch(room._id, { lastActiveAt: now });
    if (!reusable) {
      await ctx.db.insert("roomMessages", {
        roomId: room._id,
        kind: "system",
        body: `${args.displayName} joined.`,
        createdAt: now,
        ...(profileId ? { profileId } : { guestName: args.displayName }),
      });
    }

    const homeRoomId = profileId ? await ensurePersonalRoomForProfile(ctx, profileId, args.displayName, now) : undefined;
    const homeRoom = homeRoomId ? await ctx.db.get(homeRoomId) : null;
    return {
      ok: true,
      roomId: room._id,
      memberId,
      inviteCode: room.inviteCode,
      profileId: profileId ?? undefined,
      homeRoomId,
      homeInviteCode: homeRoom?.inviteCode ?? "",
    };
  },
});

export const getSnapshot = query({
  args: {
    roomId: v.string(),
  },
  handler: async (ctx, args) => {
    const roomId = ctx.db.normalizeId("rooms", args.roomId);
    if (!roomId) {
      return null;
    }
    const room = await ctx.db.get(roomId);
    if (!room) {
      return null;
    }

    const [members, presence, messages, roomSessions, joinRequests] = await Promise.all([
      ctx.db.query("roomMembers").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(40),
      ctx.db.query("roomPresence").withIndex("by_roomId", (q) => q.eq("roomId", roomId)).take(40),
      ctx.db.query("roomMessages").withIndex("by_roomId_and_createdAt", (q) => q.eq("roomId", roomId)).order("desc").take(30),
      ctx.db.query("focusSessions").withIndex("by_roomId_and_startedAt", (q) => q.eq("roomId", roomId)).order("desc").take(200),
      ctx.db.query("roomJoinRequests").withIndex("by_roomId_and_status", (q) => q.eq("roomId", roomId).eq("status", "pending")).order("desc").take(30),
    ]);
    const profileIds = members.flatMap((member) => (member.profileId ? [member.profileId] : []));
    const requestProfileIds = joinRequests.map((request) => request.requesterProfileId);
    const profiles = await Promise.all([...new Set([...profileIds, ...requestProfileIds])].map((profileId) => ctx.db.get(profileId)));
    const profileMap = new Map(profiles.filter((profile) => profile !== null).map((profile) => [profile._id, profile]));
    const myProfileId = await getAuthProfileId(ctx);
    const profileSessions = await Promise.all(
      [...new Set(profileIds)].map((profileId) =>
        ctx.db
          .query("focusSessions")
          .withIndex("by_profileId_and_startedAt", (q) => q.eq("profileId", profileId))
          .order("desc")
          .take(80),
      ),
    );
    const sessionMap = new Map<string, Doc<"focusSessions">>();
    for (const session of [...roomSessions, ...profileSessions.flat()]) {
      sessionMap.set(session._id, session);
    }
    const sessions = [...sessionMap.values()].sort((a, b) => a.startedAt - b.startedAt).slice(-240);

    return {
      room,
      members,
      presence,
      profiles: profiles.filter((profile) => profile !== null),
      messages: messages.reverse(),
      sessions,
      joinRequests: joinRequests.flatMap((request) => {
        const profile = profileMap.get(request.requesterProfileId);
        return profile ? [{ request, profile }] : [];
      }),
      myProfileId,
    };
  },
});

export const setPresence = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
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
    clientSessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const presence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", args.memberId))
      .unique();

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
      ...(args.stopwatchElapsedSeconds !== undefined
        ? { stopwatchElapsedSeconds: args.stopwatchElapsedSeconds }
        : {}),
      ...(args.audioActive !== undefined ? { audioActive: args.audioActive } : {}),
      ...(args.audioKind !== undefined ? { audioKind: args.audioKind } : {}),
    };

    if (presence) {
      await ctx.db.patch(presence._id, patch);
    } else {
      await ctx.db.insert("roomPresence", {
        roomId: args.roomId,
        memberId: args.memberId,
        ...patch,
        ...(member.profileId ? { profileId: member.profileId } : {}),
      });
    }
    if (member.profileId) {
      const accountPresence = await ctx.db
        .query("accountPresence")
        .withIndex("by_profileId", (q) => q.eq("profileId", member.profileId!))
        .unique();
      const accountPatch = {
        roomId: args.roomId,
        memberId: args.memberId,
        ...patch,
      };
      if (accountPresence) {
        await ctx.db.patch(accountPresence._id, accountPatch);
      } else {
        await ctx.db.insert("accountPresence", {
          profileId: member.profileId,
          ...accountPatch,
        });
      }
    }
    await upsertMemberSession(ctx, args.roomId, args.memberId, args.clientSessionId, now);
    await ctx.db.patch(args.memberId, { lastSeenAt: now, disconnectedAt: undefined });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
  },
});

export const markMemberInactive = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await getRoomMember(ctx, args.roomId, args.memberId);
    const presence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", args.memberId))
      .unique();
    if (presence) {
      await ctx.db.patch(presence._id, {
        status: "offline",
        timerRunning: false,
        updatedAt: now,
      });
    }
    await ctx.db.patch(args.memberId, { lastSeenAt: now });
  },
});

export const markMemberDisconnected = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    clientSessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await getRoomMember(ctx, args.roomId, args.memberId);
    const cleanSessionId = args.clientSessionId?.trim().slice(0, 96);
    if (cleanSessionId) {
      const session = await ctx.db
        .query("roomMemberSessions")
        .withIndex("by_memberId_and_clientSessionId", (q) => q.eq("memberId", args.memberId).eq("clientSessionId", cleanSessionId))
        .unique();
      if (session) {
        await ctx.db.patch(session._id, { lastSeenAt: now, disconnectedAt: now });
      } else {
        await ctx.db.insert("roomMemberSessions", {
          roomId: args.roomId,
          memberId: args.memberId,
          clientSessionId: cleanSessionId,
          lastSeenAt: now,
          disconnectedAt: now,
        });
      }
      const sessions = await ctx.db
        .query("roomMemberSessions")
        .withIndex("by_memberId", (q) => q.eq("memberId", args.memberId))
        .take(50);
      const hasActiveSiblingSession = sessions.some((item) => {
        if (item.clientSessionId === cleanSessionId) return false;
        if (isPastDisconnectGrace(item.disconnectedAt, now)) return false;
        return now - item.lastSeenAt <= stalePresenceMs;
      });
      if (hasActiveSiblingSession) return;
    }
    const presence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", args.memberId))
      .unique();
    if (presence) {
      await ctx.db.patch(presence._id, {
        status: "offline",
        timerRunning: false,
        updatedAt: now,
      });
    }
    await ctx.db.patch(args.memberId, { lastSeenAt: now, disconnectedAt: now });
  },
});

export const setRoomJoinState = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    joinState: roomJoinState,
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    if (member.role !== "owner") {
      throw new Error("Only the room admin can change this");
    }
    const now = Date.now();
    await ctx.db.patch(args.roomId, {
      joinState: args.joinState,
      lastActiveAt: now,
      ...(args.joinState === "closed" ? { closedAt: now } : {}),
    });
    await ctx.db.insert("roomMessages", {
      roomId: args.roomId,
      kind: "system",
      body: `Room is ${args.joinState}.`,
      createdAt: now,
      ...(member.profileId ? { profileId: member.profileId } : {}),
      ...(member.guestName ? { guestName: member.guestName } : {}),
    });
    return { joinState: args.joinState };
  },
});

export const kickMember = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    targetMemberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const admin = await getRoomMember(ctx, args.roomId, args.memberId);
    if (admin.role !== "owner") {
      throw new Error("Only the room admin can kick members");
    }
    if (args.memberId === args.targetMemberId) {
      throw new Error("The room admin cannot kick themselves");
    }
    const target = await getRoomMember(ctx, args.roomId, args.targetMemberId);
    if (target.role === "owner") {
      throw new Error("Cannot kick the room admin");
    }

    const displayName = await getMemberDisplayName(ctx, target);
    await deleteRoomMember(ctx, target._id);
    await reconcileRoomAfterMemberLeft(ctx, args.roomId, target);
    const now = Date.now();
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    await ctx.db.insert("roomMessages", {
      roomId: args.roomId,
      kind: "system",
      body: `${displayName} was removed by the room admin.`,
      createdAt: now,
      ...(admin.profileId ? { profileId: admin.profileId } : {}),
      ...(admin.guestName ? { guestName: admin.guestName } : {}),
    });
    return { kicked: true };
  },
});

export const kickAllMembers = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const admin = await getRoomMember(ctx, args.roomId, args.memberId);
    if (admin.role !== "owner") {
      throw new Error("Only the room admin can remove everyone");
    }
    const members = await ctx.db.query("roomMembers").withIndex("by_roomId", (q) => q.eq("roomId", args.roomId)).take(80);
    const targets = members.filter((member) => member._id !== args.memberId);
    await Promise.all(targets.map((member) => deleteRoomMember(ctx, member._id)));
    const now = Date.now();
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    await ctx.db.insert("roomMessages", {
      roomId: args.roomId,
      kind: "system",
      body: "Everyone else was removed by the room admin.",
      createdAt: now,
      ...(admin.profileId ? { profileId: admin.profileId } : {}),
      ...(admin.guestName ? { guestName: admin.guestName } : {}),
    });
    return { kicked: targets.length };
  },
});

export const leaveRoom = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const displayName = await getMemberDisplayName(ctx, member);
    await deleteRoomMember(ctx, args.memberId);
    const result = await reconcileRoomAfterMemberLeft(ctx, args.roomId, member);
    if (result.deletedRoom) return result;

    await ctx.db.insert("roomMessages", {
      roomId: args.roomId,
      kind: "system",
      body: `${displayName} left.`,
      createdAt: Date.now(),
      ...(member.profileId ? { profileId: member.profileId } : {}),
      ...(member.guestName ? { guestName: member.guestName } : {}),
    });
    return { deletedRoom: false };
  },
});

export const sweepInactiveRooms = mutation({
  args: {},
  handler: async (ctx) => {
    return await sweepInactiveRoomsBatch(ctx);
  },
});

export const updateMemberSettings = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    displayName: v.string(),
    avatarPack: v.string(),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const displayName = args.displayName.trim().slice(0, 32);
    if (!displayName) {
      throw new Error("Name cannot be empty");
    }
    const avatarPack = normalizeAvatarPack(args.avatarPack);

    if (member.profileId) {
      await ctx.db.patch(member.profileId, { displayName, avatarPack });
      await ctx.db.patch(member._id, { avatarPack, lastSeenAt: Date.now() });
    } else {
      await ctx.db.patch(member._id, { guestName: displayName, avatarPack, lastSeenAt: Date.now() });
    }

    return { displayName, avatarPack };
  },
});

export const updateMyProfileSettings = mutation({
  args: {
    displayName: v.string(),
    avatarPack: v.string(),
    statusMessage: v.optional(v.string()),
    statusVisibility,
    preferredTrackingMode: trackingMode,
  },
  handler: async (ctx, args) => {
    const displayName = args.displayName.trim().slice(0, 32);
    if (!displayName) {
      throw new Error("Name cannot be empty");
    }
    const profileId = await requireAuthProfileId(ctx, displayName);
    const avatarPack = normalizeAvatarPack(args.avatarPack);
    const statusMessage = args.statusMessage?.trim().slice(0, 80);
    const patch = {
      displayName,
      avatarPack,
      statusMessage: statusMessage ?? "",
      statusVisibility: args.statusVisibility,
      preferredTrackingMode: args.preferredTrackingMode,
    };
    await ctx.db.patch(profileId, patch);

    const recentMembers = await ctx.db
      .query("roomMembers")
      .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
      .take(20);
    await Promise.all(recentMembers.map((member) => ctx.db.patch(member._id, { avatarPack, lastSeenAt: Date.now() })));

    return { profileId, displayName, avatarPack };
  },
});

export const updatePosition = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    positionX: v.number(),
    positionY: v.number(),
  },
  handler: async (ctx, args) => {
    await getRoomMember(ctx, args.roomId, args.memberId);
    const presence = await ctx.db
      .query("roomPresence")
      .withIndex("by_memberId", (q) => q.eq("memberId", args.memberId))
      .unique();
    const positionX = Math.max(4, Math.min(96, args.positionX));
    const positionY = Math.max(0, Math.min(40, args.positionY));
    if (presence) {
      await ctx.db.patch(presence._id, { positionX, positionY, updatedAt: Date.now() });
    }
    await ctx.db.patch(args.memberId, { lastSeenAt: Date.now() });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
  },
});

export const recordFocusSession = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    mode: activityMode,
    trackingMode,
    durationSeconds: v.number(),
    startedAt: v.number(),
    endedAt: v.number(),
    interrupted: v.boolean(),
    label: v.optional(v.string()),
    clientRecordId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const durationSeconds = Math.max(0, Math.floor(args.durationSeconds));
    if (durationSeconds <= 0) {
      return null;
    }
    const clientRecordId = args.clientRecordId?.trim().slice(0, 96);
    const existing = clientRecordId
      ? member.profileId
        ? await ctx.db
            .query("focusSessions")
            .withIndex("by_profileId_and_clientRecordId", (q) => q.eq("profileId", member.profileId).eq("clientRecordId", clientRecordId))
            .unique()
        : await ctx.db
            .query("focusSessions")
            .withIndex("by_memberId_and_clientRecordId", (q) => q.eq("memberId", args.memberId).eq("clientRecordId", clientRecordId))
            .unique()
      : null;
    const patch = {
      roomId: args.roomId,
      memberId: args.memberId,
      mode: args.mode,
      trackingMode: args.trackingMode,
      durationSeconds,
      startedAt: args.startedAt,
      endedAt: args.endedAt,
      interrupted: args.interrupted,
      ...(!args.interrupted ? { completedAt: args.endedAt } : {}),
      ...(args.label ? { label: args.label.slice(0, 80) } : {}),
      ...(member.profileId ? { profileId: member.profileId } : {}),
      ...(clientRecordId ? { clientRecordId } : {}),
    };
    let sessionId;
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      sessionId = existing._id;
    } else {
      sessionId = await ctx.db.insert("focusSessions", patch);
    }
    await ctx.db.patch(args.memberId, { lastSeenAt: Date.now() });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return sessionId;
  },
});

export const renameFocusSession = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    sessionId: v.id("focusSessions"),
    label: v.string(),
  },
  handler: async (ctx, args) => {
    await getRoomMember(ctx, args.roomId, args.memberId);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.roomId !== args.roomId) {
      throw new Error("Session not found");
    }
    if (session.memberId !== args.memberId) {
      throw new Error("Cannot rename another member's session");
    }
    const label = args.label.trim().slice(0, 80);
    await ctx.db.patch(session._id, { label });
    const now = Date.now();
    await ctx.db.patch(args.memberId, { lastSeenAt: now });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    return session._id;
  },
});

export const deleteFocusSession = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    sessionId: v.id("focusSessions"),
  },
  handler: async (ctx, args) => {
    await getRoomMember(ctx, args.roomId, args.memberId);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.roomId !== args.roomId) {
      throw new Error("Session not found");
    }
    if (session.memberId !== args.memberId) {
      throw new Error("Cannot delete another member's session");
    }
    await ctx.db.delete(session._id);
    const now = Date.now();
    await ctx.db.patch(args.memberId, { lastSeenAt: now });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    return { deleted: true };
  },
});

export const recordFocusSessionBeacon = internalMutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    mode: activityMode,
    trackingMode,
    durationSeconds: v.number(),
    startedAt: v.number(),
    endedAt: v.number(),
    interrupted: v.boolean(),
    label: v.optional(v.string()),
    clientRecordId: v.string(),
    clientSessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const durationSeconds = Math.max(0, Math.floor(args.durationSeconds));
    if (durationSeconds <= 0) return null;
    const clientRecordId = args.clientRecordId.trim().slice(0, 96);
    const existing = member.profileId
      ? await ctx.db
          .query("focusSessions")
          .withIndex("by_profileId_and_clientRecordId", (q) => q.eq("profileId", member.profileId).eq("clientRecordId", clientRecordId))
          .unique()
      : await ctx.db
          .query("focusSessions")
          .withIndex("by_memberId_and_clientRecordId", (q) => q.eq("memberId", args.memberId).eq("clientRecordId", clientRecordId))
          .unique();
    const patch = {
      roomId: args.roomId,
      memberId: args.memberId,
      mode: args.mode,
      trackingMode: args.trackingMode,
      durationSeconds,
      startedAt: args.startedAt,
      endedAt: args.endedAt,
      interrupted: args.interrupted,
      ...(!args.interrupted ? { completedAt: args.endedAt } : {}),
      ...(args.label ? { label: args.label.slice(0, 80) } : {}),
      ...(member.profileId ? { profileId: member.profileId } : {}),
      clientRecordId,
    };
    let sessionId;
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      sessionId = existing._id;
    } else {
      sessionId = await ctx.db.insert("focusSessions", patch);
    }
    const now = Date.now();
    if (args.clientSessionId) {
      await upsertMemberSession(ctx, args.roomId, args.memberId, args.clientSessionId, now);
    }
    await ctx.db.patch(args.memberId, { lastSeenAt: now });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    return sessionId;
  },
});

export const sendMessage = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const body = args.body.trim();
    const now = Date.now();
    if (!body) {
      throw new Error("Message cannot be empty");
    }
    if (body.length > 500) {
      throw new Error("Message is too long");
    }

    const recent = await ctx.db
      .query("roomMessages")
      .withIndex("by_roomId_and_createdAt", (q) => q.eq("roomId", args.roomId))
      .order("desc")
      .take(8);
    const duplicate = recent.find((message) => {
      if (message.kind !== "user" || message.body !== body || now - message.createdAt > 1600) return false;
      if (message.memberId) return message.memberId === args.memberId;
      if (member.profileId && message.profileId === member.profileId) return true;
      return !!member.guestName && message.guestName === member.guestName;
    });
    if (duplicate) {
      return duplicate._id;
    }

    return await ctx.db.insert("roomMessages", {
      roomId: args.roomId,
      memberId: args.memberId,
      kind: "user",
      body,
      createdAt: now,
      ...(member.profileId ? { profileId: member.profileId } : {}),
      ...(member.guestName ? { guestName: member.guestName } : {}),
    });
  },
});

export const listFriends = query({
  args: {},
  handler: async (ctx) => {
    const myProfileId = await getAuthProfileId(ctx);
    if (!myProfileId) {
      return { profileId: null, friends: [], incoming: [], outgoing: [], roomInvites: [] };
    }

    const [sentAccepted, receivedAccepted, incoming, outgoing, roomInvites] = await Promise.all([
      ctx.db
        .query("friendships")
        .withIndex("by_requesterProfileId_and_status", (q) => q.eq("requesterProfileId", myProfileId).eq("status", "accepted"))
        .take(100),
      ctx.db
        .query("friendships")
        .withIndex("by_recipientProfileId_and_status", (q) => q.eq("recipientProfileId", myProfileId).eq("status", "accepted"))
        .take(100),
      ctx.db
        .query("friendships")
        .withIndex("by_recipientProfileId_and_status", (q) => q.eq("recipientProfileId", myProfileId).eq("status", "pending"))
        .take(50),
      ctx.db
        .query("friendships")
        .withIndex("by_requesterProfileId_and_status", (q) => q.eq("requesterProfileId", myProfileId).eq("status", "pending"))
        .take(50),
      ctx.db
        .query("roomFriendInvites")
        .withIndex("by_recipientProfileId_and_status", (q) => q.eq("recipientProfileId", myProfileId).eq("status", "pending"))
        .order("desc")
        .take(30),
    ]);

    const accepted = [...sentAccepted, ...receivedAccepted];
    const friendIds = accepted.map((friendship) =>
      friendship.requesterProfileId === myProfileId ? friendship.recipientProfileId : friendship.requesterProfileId,
    );
    const requestProfileIds = [...incoming, ...outgoing].flatMap((request) => [
      request.requesterProfileId,
      request.recipientProfileId,
    ]);
    const inviteProfileIds = roomInvites.map((invite) => invite.senderProfileId);
    const profileIds = [...new Set([...friendIds, ...requestProfileIds, ...inviteProfileIds])];
    const profiles = await Promise.all(profileIds.map((profileId) => ctx.db.get(profileId)));
    const profileMap = new Map(profiles.filter((profile) => profile !== null).map((profile) => [profile._id, profile]));
    const rooms = await Promise.all(roomInvites.map((invite) => ctx.db.get(invite.roomId)));
    const friendPresence = await Promise.all(
      friendIds.map(async (profileId) => {
        const friendMembers = await ctx.db
          .query("roomMembers")
          .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
          .take(20);
        const latestMember = friendMembers.reduce<Doc<"roomMembers"> | null>((latest, member) => (
          !latest || member.lastSeenAt > latest.lastSeenAt ? member : latest
        ), null);
        if (!latestMember) {
          return { profileId, member: null, presence: null, room: null };
        }
        const [presence, room] = await Promise.all([
          ctx.db
            .query("roomPresence")
            .withIndex("by_memberId", (q) => q.eq("memberId", latestMember._id))
            .unique(),
          ctx.db.get(latestMember.roomId),
        ]);
        return { profileId, member: latestMember, presence, room };
      }),
    );
    const friendPresenceMap = new Map(friendPresence.map((item) => [item.profileId, item]));
    const myProfile = await ctx.db.get(myProfileId);

    return {
      profileId: myProfileId,
      myProfile,
      friends: friendIds.flatMap((profileId) => {
        const profile = profileMap.get(profileId);
        const live = friendPresenceMap.get(profileId);
        return profile
          ? [{
              profile,
              friendship: accepted.find((item) => item.profilePairKey === profilePairKey(myProfileId, profileId)),
              presence: live?.presence ?? null,
              room: live?.room ?? null,
              member: live?.member ?? null,
            }]
          : [];
      }),
      incoming: incoming.flatMap((request) => {
        const profile = profileMap.get(request.requesterProfileId);
        return profile ? [{ request, profile }] : [];
      }),
      outgoing: outgoing.flatMap((request) => {
        const profile = profileMap.get(request.recipientProfileId);
        return profile ? [{ request, profile }] : [];
      }),
      roomInvites: roomInvites.flatMap((invite, index) => {
        const profile = profileMap.get(invite.senderProfileId);
        const room = rooms[index];
        const expired = (invite.expiresAt ?? invite.createdAt + roomFriendInviteTtlMs) <= Date.now();
        return profile ? [{ invite, profile, room, expired, closed: room === null || room.joinState === "closed" }] : [];
      }),
    };
  },
});

export const requestFriend = mutation({
  args: {
    displayName: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const myProfileId = await requireAuthProfileId(ctx);
    const displayName = args.displayName.trim().slice(0, 32);
    if (!displayName) {
      throw new Error("Enter a friend's display name");
    }

    const matches = await ctx.db
      .query("profiles")
      .withIndex("by_displayName", (q) => q.eq("displayName", displayName))
      .take(5);
    const recipient = matches.find((profile) => profile._id !== myProfileId);
    if (!recipient) {
      throw new Error(friendNeedsAccountMessage(displayName));
    }

    const pairKey = profilePairKey(myProfileId, recipient._id);
    const existing = await ctx.db
      .query("friendships")
      .withIndex("by_profilePairKey", (q) => q.eq("profilePairKey", pairKey))
      .unique();
    if (existing) {
      if (existing.status === "declined") {
        if (now - existing.updatedAt < 60 * 60 * 1000) {
          throw new Error("Try again later");
        }
        await ctx.db.patch(existing._id, {
          requesterProfileId: myProfileId,
          recipientProfileId: recipient._id,
          status: "pending",
          createdAt: now,
          updatedAt: now,
        });
      }
      return existing._id;
    }

    const recentOutgoing = await ctx.db
      .query("friendships")
      .withIndex("by_requesterProfileId_and_status", (q) => q.eq("requesterProfileId", myProfileId).eq("status", "pending"))
      .take(20);
    if (recentOutgoing.length >= 20) {
      throw new Error("Too many pending friend requests");
    }

    return await ctx.db.insert("friendships", {
      requesterProfileId: myProfileId,
      recipientProfileId: recipient._id,
      profilePairKey: pairKey,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const respondToFriendRequest = mutation({
  args: {
    friendshipId: v.id("friendships"),
    accept: v.boolean(),
  },
  handler: async (ctx, args) => {
    const myProfileId = await requireAuthProfileId(ctx);
    const friendship = await ctx.db.get(args.friendshipId);
    if (!friendship || friendship.recipientProfileId !== myProfileId) {
      throw new Error("Friend request not found");
    }
    await ctx.db.patch(friendship._id, {
      status: args.accept ? "accepted" : "declined",
      updatedAt: Date.now(),
    });
    return friendship._id;
  },
});

export const cancelFriendRequest = mutation({
  args: {
    friendshipId: v.id("friendships"),
  },
  handler: async (ctx, args) => {
    const myProfileId = await requireAuthProfileId(ctx);
    const friendship = await ctx.db.get(args.friendshipId);
    if (!friendship || friendship.requesterProfileId !== myProfileId || friendship.status !== "pending") {
      throw new Error("Friend request not found");
    }
    await ctx.db.patch(friendship._id, {
      status: "declined",
      updatedAt: Date.now(),
    });
    return friendship._id;
  },
});

export const removeFriend = mutation({
  args: {
    friendshipId: v.id("friendships"),
  },
  handler: async (ctx, args) => {
    const myProfileId = await requireAuthProfileId(ctx);
    const friendship = await ctx.db.get(args.friendshipId);
    if (
      !friendship ||
      friendship.status !== "accepted" ||
      (friendship.requesterProfileId !== myProfileId && friendship.recipientProfileId !== myProfileId)
    ) {
      throw new Error("Friend not found");
    }
    await ctx.db.patch(friendship._id, {
      status: "declined",
      updatedAt: Date.now(),
    });
    return friendship._id;
  },
});

export const sendRoomFriendInvite = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    recipientProfileId: v.id("profiles"),
    kind: roomInviteKind,
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const senderProfileId = await requireAuthProfileId(ctx);
    if (member.profileId !== senderProfileId) {
      throw new Error("Unauthorized");
    }
    if (args.recipientProfileId === senderProfileId) {
      throw new Error("Choose a friend");
    }
    const recipientProfile = await ctx.db.get(args.recipientProfileId);
    if (!recipientProfile) {
      throw new Error("Friend not found");
    }

    const pairKey = profilePairKey(senderProfileId, args.recipientProfileId);
    const friendship = await ctx.db
      .query("friendships")
      .withIndex("by_profilePairKey", (q) => q.eq("profilePairKey", pairKey))
      .unique();
    if (friendship?.status !== "accepted") {
      throw new Error("You can only invite friends");
    }

    const existing = await ctx.db
      .query("roomFriendInvites")
      .withIndex("by_roomId_and_recipientProfileId", (q) =>
        q.eq("roomId", args.roomId).eq("recipientProfileId", args.recipientProfileId),
      )
      .take(10);
    const recent = existing.find((invite) => invite.status === "pending" && invite.kind === args.kind && now - invite.updatedAt < roomFriendNudgeCooldownMs);
    if (recent) {
      return recent._id;
    }

    return await ctx.db.insert("roomFriendInvites", {
      roomId: args.roomId,
      senderProfileId,
      recipientProfileId: args.recipientProfileId,
      kind: args.kind,
      status: "pending",
      expiresAt: now + roomFriendInviteTtlMs,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const respondToRoomFriendInvite = mutation({
  args: {
    inviteId: v.id("roomFriendInvites"),
    accept: v.boolean(),
  },
  handler: async (ctx, args) => {
    const myProfileId = await requireAuthProfileId(ctx);
    const invite = await ctx.db.get(args.inviteId);
    if (!invite || invite.recipientProfileId !== myProfileId) {
      throw new Error("Room invite not found");
    }
    const room = await ctx.db.get(invite.roomId);
    const expired = (invite.expiresAt ?? invite.createdAt + roomFriendInviteTtlMs) <= Date.now();
    if (args.accept && (!room || expired || room.joinState === "closed")) {
      await ctx.db.patch(invite._id, {
        status: "dismissed",
        updatedAt: Date.now(),
      });
      return { inviteCode: null, expired: true, closed: room?.joinState === "closed" };
    }
    await ctx.db.patch(invite._id, {
      status: args.accept ? "accepted" : "dismissed",
      updatedAt: Date.now(),
    });
    if (!args.accept || !room) {
      return { inviteCode: null, expired: false, closed: false };
    }
    const link = await rotateRoomInviteLink(ctx, room._id);
    return { inviteCode: link.inviteCode, expired: false, closed: false };
  },
});

export const respondToRoomJoinRequest = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    requestId: v.id("roomJoinRequests"),
    accept: v.boolean(),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    if (member.role !== "owner") {
      throw new Error("Only the room admin can respond");
    }
    const request = await ctx.db.get(args.requestId);
    if (!request || request.roomId !== args.roomId || request.status !== "pending") {
      throw new Error("Join request not found");
    }
    const now = Date.now();
    await ctx.db.patch(request._id, {
      status: args.accept ? "accepted" : "declined",
      updatedAt: now,
    });
    if (args.accept) {
      const profile = await ctx.db.get(request.requesterProfileId);
      await ctx.db.insert("roomMessages", {
        roomId: args.roomId,
        kind: "system",
        body: `${profile?.displayName ?? "Someone"} can join now.`,
        createdAt: now,
        ...(profile ? { profileId: profile._id } : {}),
      });
    }
    return request._id;
  },
});

export const listTags = query({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const member = await ctx.db.get(args.memberId);
    if (!member || member.roomId !== args.roomId) {
      return [];
    }
    const [roomTags, memberTags, profileTags] = await Promise.all([
      ctx.db.query("focusTags").withIndex("by_roomId", (q) => q.eq("roomId", args.roomId)).take(40),
      ctx.db.query("focusTags").withIndex("by_memberId", (q) => q.eq("memberId", args.memberId)).take(40),
      member.profileId
        ? ctx.db.query("focusTags").withIndex("by_profileId", (q) => q.eq("profileId", member.profileId!)).take(40)
        : Promise.resolve([]),
    ]);

    const tags = [...roomTags, ...memberTags, ...profileTags];
    return tags.filter((tag, index) => tags.findIndex((candidate) => candidate._id === tag._id) === index);
  },
});

export const createTag = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    name: v.string(),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const name = args.name.trim().slice(0, 28);
    if (!name) {
      throw new Error("Tag needs a name");
    }
    const color = args.color ?? tagColors[name.length % tagColors.length];
    return await ctx.db.insert("focusTags", {
      name,
      color,
      roomId: args.roomId,
      memberId: args.memberId,
      createdAt: Date.now(),
      ...(member.profileId ? { profileId: member.profileId } : {}),
    });
  },
});

export const listNotes = query({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const member = await ctx.db.get(args.memberId);
    if (!member || member.roomId !== args.roomId) {
      return [];
    }
    const notes = await ctx.db
      .query("roomNotes")
      .withIndex("by_roomId", (q) => q.eq("roomId", args.roomId))
      .take(80);

    return notes.map((note) => {
      const mine = note.memberId === args.memberId || (member.profileId && (note.ownerProfileId ?? note.profileId) === member.profileId);
      if ((note.visibility ?? "personal") === "personal" && !mine) {
        return {
          ...note,
          title: "Private note",
          body: "",
        };
      }
      return note;
    });
  },
});

export const listMyRecentNotes = query({
  args: {
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const profileId = await getAuthProfileId(ctx);
    if (!profileId) {
      return [];
    }
    const ownedNotes = await ctx.db
      .query("roomNotes")
      .withIndex("by_ownerProfileId_and_updatedAt", (q) => q.eq("ownerProfileId", profileId))
      .order("desc")
      .take(80);
    const accessRows = await ctx.db
      .query("noteAccess")
      .withIndex("by_profileId_and_updatedAt", (q) => q.eq("profileId", profileId))
      .order("desc")
      .take(80);
    const sharedNotes = await Promise.all(accessRows.map((access) => ctx.db.get(access.noteId)));
    const noteMap = new Map<string, Doc<"roomNotes">>();
    for (const note of [...ownedNotes, ...sharedNotes]) {
      if (!note) continue;
      noteMap.set(note._id, note);
    }
    const needle = args.search?.trim().toLowerCase();
    const notes = [...noteMap.values()]
      .filter((note) => {
        if (!needle) return true;
        return `${note.title ?? ""}\n${note.body}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 40);
    const rooms = await Promise.all(notes.map((note) => ctx.db.get(note.roomId)));
    return notes.map((note, index) => ({
      note,
      room: rooms[index]
        ? {
            _id: rooms[index]!._id,
            name: rooms[index]!.name,
            joinState: rooms[index]!.joinState ?? "open",
          }
        : null,
    }));
  },
});

export const listMyRoomHistory = query({
  args: {},
  handler: async (ctx) => {
    const profileId = await getAuthProfileId(ctx);
    if (!profileId) return [];

    const memberships = await ctx.db
      .query("roomMembers")
      .withIndex("by_profileId", (q) => q.eq("profileId", profileId))
      .take(40);
    const profileSessions = await ctx.db
      .query("focusSessions")
      .withIndex("by_profileId_and_startedAt", (q) => q.eq("profileId", profileId))
      .order("desc")
      .take(600);
    const sessionsByRoom = new Map<string, typeof profileSessions>();
    for (const session of profileSessions) {
      if (!session.roomId) continue;
      sessionsByRoom.set(session.roomId, [...(sessionsByRoom.get(session.roomId) ?? []), session]);
    }

    const entries = await Promise.all(
      memberships.map(async (membership) => {
        const room = await ctx.db.get(membership.roomId);
        if (!room) return null;
        const members = await ctx.db.query("roomMembers").withIndex("by_roomId", (q) => q.eq("roomId", room._id)).take(40);
        const profileIds = members.flatMap((member) => (member.profileId ? [member.profileId] : []));
        const profiles = await Promise.all([...new Set(profileIds)].map((memberProfileId) => ctx.db.get(memberProfileId)));
        const profileMap = new Map(profiles.filter((profile) => profile !== null).map((profile) => [profile._id, profile]));
        const mySessions = sessionsByRoom.get(room._id) ?? [];
        const latestSessionAt = mySessions[0]?.startedAt ?? 0;
        const totalSeconds = mySessions.reduce((total, session) => total + Math.max(0, Math.floor(session.durationSeconds)), 0);
        return {
          room: {
            _id: room._id,
            name: room.name,
            kind: room.kind ?? "shared",
            ownerProfileId: room.ownerProfileId,
            joinState: room.joinState ?? "open",
            closedAt: room.closedAt,
            lastActiveAt: room.lastActiveAt,
            inviteCode: room.inviteCode,
          },
          membership: {
            _id: membership._id,
            joinedAt: membership.joinedAt,
            lastSeenAt: membership.lastSeenAt,
            role: membership.role,
          },
          members: members.map((member) => {
            const profile = member.profileId ? profileMap.get(member.profileId) : null;
            return {
              _id: member._id,
              displayName: profile?.displayName ?? member.guestName ?? "Someone",
              role: member.role,
              joinedAt: member.joinedAt,
              lastSeenAt: member.lastSeenAt,
            };
          }),
          sessions: mySessions.map((session) => ({
            _id: session._id,
            mode: session.mode,
            trackingMode: session.trackingMode,
            label: session.label,
            durationSeconds: session.durationSeconds,
            startedAt: session.startedAt,
            endedAt: session.endedAt,
            interrupted: session.interrupted,
          })),
          totalSeconds,
          lastActivityAt: Math.max(room.lastActiveAt ?? 0, membership.lastSeenAt, latestSessionAt),
        };
      }),
    );

    return entries
      .flatMap((entry) => (entry ? [entry] : []))
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt);
  },
});

export const upsertNote = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    noteId: v.optional(v.id("roomNotes")),
    clientRequestId: v.optional(v.string()),
    title: v.optional(v.string()),
    color: v.optional(v.string()),
    font: v.optional(v.string()),
    body: v.string(),
    visibility: noteVisibility,
    boardX: v.optional(v.number()),
    boardY: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const ownerProfileId = member.profileId;
    const title = args.title?.trim().slice(0, 80);
    const color = args.color?.trim().slice(0, 32);
    const font = args.font?.trim().slice(0, 32);
    const body = args.body.slice(0, 5000);
    const now = Date.now();

    if (args.noteId) {
      const note = await ctx.db.get(args.noteId);
      if (!note || note.roomId !== args.roomId) {
        throw new Error("Note not found");
      }
      const mine = note.memberId === args.memberId || (ownerProfileId && (note.ownerProfileId ?? note.profileId) === ownerProfileId);
      if ((note.visibility ?? "personal") === "personal" && !mine) {
        throw new Error("Cannot edit another member's personal note");
      }
      if (!mine && (note.visibility ?? "personal") !== args.visibility) {
        throw new Error("Only the note creator can change visibility");
      }
      await ctx.db.patch(note._id, {
        body,
        visibility: args.visibility,
        updatedAt: now,
        ...(ownerProfileId ? { ownerProfileId } : {}),
        ...(title ? { title } : {}),
        ...(color ? { color } : {}),
        ...(font ? { font } : {}),
        ...(args.boardX !== undefined && args.boardY !== undefined
          ? clampBoardNotePosition({ x: args.boardX, y: args.boardY })
          : {}),
      });
      const updated = await ctx.db.get(note._id);
      if (updated) await shareRoomNoteWithMembers(ctx, updated, now);
      return note._id;
    }

    const noteId = await ctx.db.insert("roomNotes", {
      roomId: args.roomId,
      memberId: args.memberId,
      body,
      visibility: args.visibility,
      updatedAt: now,
      originRoomId: args.roomId,
      ...(title ? { title } : {}),
      ...(color ? { color } : {}),
      ...(font ? { font } : {}),
      ...(args.boardX !== undefined && args.boardY !== undefined
        ? clampBoardNotePosition({ x: args.boardX, y: args.boardY })
        : {}),
      ...(member.profileId ? { profileId: member.profileId, ownerProfileId: member.profileId } : {}),
    });
    const note = await ctx.db.get(noteId);
    if (note) await shareRoomNoteWithMembers(ctx, note, now);
    return noteId;
  },
});

export const updateNoteBoardPosition = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    noteId: v.id("roomNotes"),
    boardX: v.number(),
    boardY: v.number(),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const note = await ctx.db.get(args.noteId);
    if (!note || note.roomId !== args.roomId) {
      throw new Error("Note not found");
    }
    const mine = note.memberId === args.memberId || (member.profileId && (note.ownerProfileId ?? note.profileId) === member.profileId);
    if ((note.visibility ?? "personal") === "personal" && !mine) {
      throw new Error("Cannot move another member's personal note");
    }
    await ctx.db.patch(note._id, clampBoardNotePosition({ x: args.boardX, y: args.boardY }));
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return note._id;
  },
});

export const deleteNote = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
    noteId: v.id("roomNotes"),
  },
  handler: async (ctx, args) => {
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    const note = await ctx.db.get(args.noteId);
    if (!note || note.roomId !== args.roomId) {
      throw new Error("Note not found");
    }
    const mine = note.memberId === args.memberId || (member.profileId && (note.ownerProfileId ?? note.profileId) === member.profileId);
    if ((note.visibility ?? "personal") === "personal" && !mine) {
      throw new Error("Cannot delete another member's personal note");
    }
    const grants = await ctx.db.query("noteAccess").withIndex("by_noteId", (q) => q.eq("noteId", note._id)).take(100);
    await Promise.all(grants.map((grant) => ctx.db.delete(grant._id)));
    await ctx.db.delete(note._id);
    return { deleted: true };
  },
});

export const resetDailyProductiveTime = mutation({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const member = await getRoomMember(ctx, args.roomId, args.memberId);
    await ctx.db.insert("productiveTimeResets", {
      roomId: args.roomId,
      memberId: args.memberId,
      resetAt: now,
      ...(member.profileId ? { profileId: member.profileId } : {}),
    });
    return { resetAt: now };
  },
});

export const getDailyProductiveReset = query({
  args: {
    roomId: v.id("rooms"),
    memberId: v.id("roomMembers"),
  },
  handler: async (ctx, args) => {
    const member = await ctx.db.get(args.memberId);
    if (!member || member.roomId !== args.roomId) {
      return null;
    }
    const resets = await ctx.db
      .query("productiveTimeResets")
      .withIndex("by_memberId_and_resetAt", (q) => q.eq("memberId", args.memberId))
      .order("desc")
      .take(1);
    return resets[0]?.resetAt ?? null;
  },
});
