import type { ActivityMode, ClientIdentity, TimerChoice, TrackingMode } from "@/components/grupstudy/types";

function storageScope() {
  const explicitScope = process.env.NEXT_PUBLIC_APP_ENV?.trim();
  if (explicitScope) {
    return explicitScope;
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();
  if (!convexUrl) {
    return "default";
  }

  try {
    return new URL(convexUrl).hostname.replace(/[^a-z0-9.-]/gi, "_");
  } catch {
    return convexUrl.replace(/[^a-z0-9.-]/gi, "_");
  }
}

function scopedStorageKey(name: string) {
  return `grupstudy.${storageScope()}.${name}`;
}

export const identityKey = scopedStorageKey("identity.v1");
export const clientSessionKey = scopedStorageKey("clientSession.v1");
export const activeSessionDraftKey = scopedStorageKey("activeSession.v1");
export const inactivePresenceDraftKey = scopedStorageKey("inactivePresence.v1");
export const chatNotificationsKey = scopedStorageKey("chatNotifications.v1");
export const doNotDisturbKey = scopedStorageKey("doNotDisturb.v1");
export const soundEffectsKey = scopedStorageKey("soundEffects.v1");
export const musicSettingsKey = scopedStorageKey("musicPlayer.v1");
export const companionEnabledKey = scopedStorageKey("desktopCompanionEnabled.v1");
export const companionHideAppKey = scopedStorageKey("desktopCompanionHideApp.v1");
export const companionStateKey = scopedStorageKey("desktopCompanionState.v1");
export const offlineQueueKey = scopedStorageKey("offlineQueue.v1");

const disposableEmailDomains = new Set([
  "10minutemail.com",
  "guerrillamail.com",
  "mailinator.com",
  "tempmail.com",
  "throwawaymail.com",
  "yopmail.com",
]);

export const authPasswordRules = [
  "12+ characters",
  "uppercase and lowercase letters",
  "a number",
  "a symbol",
];

export type ActiveSessionDraft = {
  version: 1;
  roomId: string;
  memberId: string;
  profileId?: string;
  activityMode: ActivityMode;
  trackingMode: TrackingMode;
  timerDurationSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  sessionStartedAt: number;
  sessionTargetSeconds: number;
  statusMessage: string;
  clientRecordId: string;
  savedAt: number;
};

export type InactivePresenceDraft = {
  version: 1;
  roomId: string;
  memberId: string;
  profileId?: string;
  activityMode: ActivityMode;
  timerChoice: TimerChoice;
  timerDurationSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  sessionTargetSeconds: number;
  statusMessage: string;
  pausedActivityMode?: ActivityMode;
  pausedStatusMessage?: string;
  savedAt: number;
};

export function activeSessionDraftMatchesIdentity(draft: ActiveSessionDraft | null, identity: ClientIdentity | null) {
  if (!draft || !identity) return false;
  if (draft.profileId && identity.profileId) return draft.profileId === identity.profileId;
  return draft.roomId === identity.roomId && draft.memberId === identity.memberId;
}

export function shouldRestoreActiveSessionDraft({
  draft,
  identity,
  navigationType,
}: {
  draft: ActiveSessionDraft | null;
  identity: ClientIdentity | null;
  navigationType: string;
}) {
  return activeSessionDraftMatchesIdentity(draft, identity) && navigationType === "reload";
}

export function restoredActiveSessionState(draft: ActiveSessionDraft, now: number) {
  const elapsedSinceStart = Math.max(0, Math.floor((now - draft.sessionStartedAt) / 1000));
  const countdownDuration = Math.max(0, Math.floor(draft.sessionTargetSeconds || draft.timerDurationSeconds));
  return {
    activityMode: draft.activityMode,
    timerChoice: draft.trackingMode,
    timerDurationSeconds: draft.timerDurationSeconds,
    remainingSeconds: draft.trackingMode === "countdown" ? Math.max(0, countdownDuration - elapsedSinceStart) : draft.remainingSeconds,
    elapsedSeconds: draft.elapsedSeconds,
    sessionStartedAt: draft.sessionStartedAt,
    sessionTargetSeconds: draft.sessionTargetSeconds,
    statusMessage: draft.statusMessage,
    clientRecordId: draft.clientRecordId,
  };
}

export function inactivePresenceDraftMatchesIdentity(draft: InactivePresenceDraft | null, identity: ClientIdentity | null) {
  if (!draft || !identity) return false;
  if (draft.profileId && identity.profileId) return draft.profileId === identity.profileId;
  return draft.roomId === identity.roomId && draft.memberId === identity.memberId;
}

export function shouldRestoreInactivePresenceDraft({
  draft,
  identity,
  navigationType,
}: {
  draft: InactivePresenceDraft | null;
  identity: ClientIdentity | null;
  navigationType: string;
}) {
  return inactivePresenceDraftMatchesIdentity(draft, identity) && navigationType === "reload";
}

export function restoredInactivePresenceState(draft: InactivePresenceDraft) {
  return {
    activityMode: draft.activityMode,
    timerChoice: draft.timerChoice,
    timerDurationSeconds: draft.timerDurationSeconds,
    remainingSeconds: draft.remainingSeconds,
    elapsedSeconds: draft.elapsedSeconds,
    sessionTargetSeconds: draft.sessionTargetSeconds,
    statusMessage: draft.statusMessage,
    pausedActivityMode: draft.pausedActivityMode,
    pausedStatusMessage: draft.pausedStatusMessage,
  };
}

export function normalizeAuthEmail(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validateAuthEmail(email: string) {
  const [, domain] = email.split("@");
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return (
    email.length <= 254 &&
    emailPattern.test(email) &&
    Boolean(domain) &&
    !domain.includes("..") &&
    !domain.endsWith(".local") &&
    !domain.endsWith(".test") &&
    !domain.endsWith(".invalid") &&
    !disposableEmailDomains.has(domain)
  );
}

export function passwordValidationMessage(password: string) {
  if (password.length < 12) return "Password must be at least 12 characters.";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter.";
  if (!/\d/.test(password)) return "Password must include a number.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include a symbol.";
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  return "";
}

export function noticeFromError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : "";
  if (/InvalidSecret|Invalid credentials/i.test(message)) return "Password is incorrect. Try again or reset it.";
  if (/Account .* already exists|already exists/i.test(message)) return "Account already exists. Sign in or reset your password.";
  if (/Invalid code|Could not verify code/i.test(message)) return "Reset link expired or already used.";
  if (/room code not found|invite not found|room not found|invite link not found/i.test(message)) return "Invite link not found or expired";
  if (/room is closed|closed room/i.test(message)) return "Room is closed";
  if (/not authenticated/i.test(message)) return "Sign in first";
  if (/unauthorized/i.test(message)) return "Not allowed";
  return message && !message.includes("[CONVEX") ? message : fallback;
}

export function companionEnabledFromStorage(value: string | null) {
  return value !== "false";
}

export function companionHideAppFromStorage(value: string | null) {
  return value !== "false";
}

export function loadIdentity() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(identityKey);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ClientIdentity;
  } catch {
    window.localStorage.removeItem(identityKey);
    return null;
  }
}

export function saveIdentity(identity: ClientIdentity | null) {
  if (typeof window === "undefined") return;
  if (!identity) {
    window.localStorage.removeItem(identityKey);
    return;
  }
  window.localStorage.setItem(identityKey, JSON.stringify(identity));
}

export function loadActiveSessionDraft() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(activeSessionDraftKey);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as ActiveSessionDraft;
    return draft.version === 1 && draft.sessionStartedAt > 0 && draft.clientRecordId ? draft : null;
  } catch {
    window.localStorage.removeItem(activeSessionDraftKey);
    return null;
  }
}

export function loadInactivePresenceDraft() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(inactivePresenceDraftKey);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as InactivePresenceDraft;
    return draft.version === 1 ? draft : null;
  } catch {
    window.localStorage.removeItem(inactivePresenceDraftKey);
    return null;
  }
}

export function saveActiveSessionDraft(draft: ActiveSessionDraft | null) {
  if (typeof window === "undefined") return;
  if (!draft) {
    window.localStorage.removeItem(activeSessionDraftKey);
    return;
  }
  window.localStorage.setItem(activeSessionDraftKey, JSON.stringify(draft));
}

export function saveInactivePresenceDraft(draft: InactivePresenceDraft | null) {
  if (typeof window === "undefined") return;
  if (!draft) {
    window.localStorage.removeItem(inactivePresenceDraftKey);
    return;
  }
  window.localStorage.setItem(inactivePresenceDraftKey, JSON.stringify(draft));
}

export function clearActiveSessionDraft() {
  saveActiveSessionDraft(null);
}

export function clearInactivePresenceDraft() {
  saveInactivePresenceDraft(null);
}

export function getClientSessionId() {
  if (typeof window === "undefined") return "";
  const existing = window.sessionStorage.getItem(clientSessionKey);
  if (existing) return existing;
  const next = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  window.sessionStorage.setItem(clientSessionKey, next);
  return next;
}
