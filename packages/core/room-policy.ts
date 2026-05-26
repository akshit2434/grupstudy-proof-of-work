export const inviteCodeLength = 12;
export const inviteLinkTtlMs = 30 * 60_000;
export const disconnectCountdownDelayMs = 5_000;
export const disconnectGraceMs = 90_000;
export const stalePresenceMs = 10 * 60_000;
export const invalidInviteMessage = "Invite link not found or expired";
export const closedRoomMessage = "Room is closed";
export const closedRoomSignInMessage = "Room is closed. Sign in to request access.";
export const closedRoomRequestSentMessage = "Request sent. Waiting for room admin.";
export const removedByAdminMessage = "You were removed by the room admin.";

type OwnerCandidate = {
  _id: string;
  profileId?: string;
  joinedAt: number;
};

function hashString(value: string) {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

export function normalizeInviteCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, inviteCodeLength);
}

export function buildInviteCode(seed: string, salt: number) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const raw = `${hashString(`${seed}:${salt}`).toString(36).toUpperCase()}${hashString(`${salt}:${seed}`).toString(36).toUpperCase()}`;
  const chars = Array.from({ length: inviteCodeLength }, (_, index) => {
    const char = raw[index] ?? alphabet[(hashString(seed) + salt + index) % alphabet.length];
    return /[A-Z0-9]/.test(char) ? char : alphabet[index];
  });

  if (!chars.some((char) => /[A-Z]/.test(char))) {
    chars[0] = alphabet[(hashString(seed) + salt) % 24];
  }
  if (!chars.some((char) => /[0-9]/.test(char))) {
    chars[inviteCodeLength - 1] = String(2 + ((hashString(seed) + salt) % 8));
  }

  return chars.join("");
}

export function isPastDisconnectGrace(disconnectedAt: number | undefined, now: number) {
  return typeof disconnectedAt === "number" && now - disconnectedAt >= disconnectGraceMs;
}

export function disconnectCountdownSeconds(disconnectedAt: number | undefined, now: number) {
  if (typeof disconnectedAt !== "number") return null;
  const elapsed = now - disconnectedAt;
  if (elapsed < disconnectCountdownDelayMs) return null;
  return Math.max(0, Math.ceil((disconnectGraceMs - elapsed) / 1000));
}

export function disconnectRemovalCountdownSeconds({
  disconnectedAt,
  now,
  presenceStatus,
}: {
  disconnectedAt: number | undefined;
  now: number;
  presenceStatus?: string;
}) {
  if (presenceStatus && presenceStatus !== "offline") return null;
  const seconds = disconnectCountdownSeconds(disconnectedAt, now);
  return seconds === 0 ? null : seconds;
}

export function isPresenceStale(updatedAt: number | undefined, now: number) {
  return typeof updatedAt !== "number" || now - updatedAt > stalePresenceMs;
}

export function friendNeedsAccountMessage(displayName: string) {
  const name = displayName.trim().slice(0, 32) || "They";
  return `${name} needs to log in before you can add them.`;
}

export function pickNextOwner<T extends OwnerCandidate>(members: T[]) {
  const sorted = members.toSorted((a, b) => a.joinedAt - b.joinedAt);
  return sorted.find((member) => Boolean(member.profileId)) ?? sorted[0] ?? null;
}

export function roomRecoveryState({
  hasSnapshot,
  hasCurrentMember,
}: {
  hasSnapshot: boolean;
  hasCurrentMember: boolean;
}) {
  if (!hasSnapshot) return "recover-room" as const;
  if (!hasCurrentMember) return "removed" as const;
  return "ready" as const;
}
