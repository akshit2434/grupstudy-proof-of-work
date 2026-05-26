export type TrackingMode = "countdown" | "stopwatch";

export const focusDurationPresets = [
  { minutes: 5, label: "5" },
  { minutes: 15, label: "15" },
  { minutes: 25, label: "25" },
  { minutes: 45, label: "45" },
  { minutes: 60, label: "60" },
] as const;

export const defaultGuestNamePlaceholder = "Maya";
const chatBottomThresholdPx = 36;
const boardNoteMinX = 2;
const boardNoteMaxX = 88;
const boardNoteMinY = 3;
const boardNoteMaxY = 84;
const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

export const helperCopy = {
  waitingForFriends: "Waiting for friends.",
  emptyChat: "No messages yet.",
  statusShared: "Shared",
  inviteCopied: "Invite copied",
  timerSet: "Timer set",
  roomNotFound: "Room not found.",
  loadingRoom: "Loading room...",
} as const;

function formatSavedDuration(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function normalizeDurationSeconds(totalSeconds: number) {
  return Math.max(60, Math.min(23 * 3600 + 59 * 60 + 59, Math.floor(totalSeconds)));
}

export function shouldShowInviteOnlyEntry(inviteCode: string, identity: unknown) {
  return Boolean(inviteCode.trim()) && !identity;
}

export function shouldPromptForGuestName({
  authLoading,
  isAuthenticated,
  hasIdentity,
  inviteCode,
  authCode,
}: {
  authLoading: boolean;
  isAuthenticated: boolean;
  hasIdentity: boolean;
  inviteCode: string;
  authCode: string;
}) {
  return !authLoading && !isAuthenticated && !hasIdentity && !inviteCode.trim() && !authCode.trim();
}

export function shouldShowRoomTimerControl(memberCount: number, timerRunning: boolean) {
  return memberCount > 1 || timerRunning;
}

export function statusInputDisabled(timerChoice: TrackingMode | "status") {
  return timerChoice === "status";
}

export function isChatAtBottom({
  scrollHeight,
  scrollTop,
  clientHeight,
}: {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}) {
  return scrollHeight - scrollTop - clientHeight < chatBottomThresholdPx;
}

export function shouldShowChatJump({
  awayFromBottom,
  unreadCount,
}: {
  awayFromBottom: boolean;
  unreadCount: number;
}) {
  return awayFromBottom || unreadCount > 0;
}

export function shouldAutoScrollChat({
  wasAtBottom,
  previousCount,
}: {
  wasAtBottom: boolean;
  previousCount: number;
}) {
  return wasAtBottom || previousCount === 0;
}

export function chatScrollRestoreMode({
  chatOpen,
  wasAtBottom,
  savedScrollTop,
}: {
  chatOpen: boolean;
  wasAtBottom: boolean;
  savedScrollTop: number | null;
}) {
  if (!chatOpen) return "none" as const;
  return wasAtBottom || savedScrollTop === null ? ("bottom" as const) : ("preserve" as const);
}

function splitGraphemes(text: string) {
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

function isEmojiGrapheme(grapheme: string) {
  if (/^[0-9#*]\uFE0F?\u20E3$/u.test(grapheme)) return true;
  if (/^\p{Regional_Indicator}{2}$/u.test(grapheme)) return true;
  return /\p{Extended_Pictographic}/u.test(grapheme);
}

export function emojiTextScale(text: string) {
  const tokens = splitGraphemes(text.trim()).filter((grapheme) => !/^\s$/u.test(grapheme));
  if (tokens.length === 0 || !tokens.every(isEmojiGrapheme)) {
    return "normal" as const;
  }
  if (tokens.length === 1) {
    return "hero" as const;
  }
  if (tokens.length < 5) {
    return "large" as const;
  }
  return "normal" as const;
}

export function boardPositionFromPointer({
  clientX,
  clientY,
  rect,
}: {
  clientX: number;
  clientY: number;
  rect: { left: number; top: number; width: number; height: number };
}) {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: boardNoteMinX, y: boardNoteMinY };
  }
  const rawX = ((clientX - rect.left) / rect.width) * 100;
  const rawY = ((clientY - rect.top) / rect.height) * 100;
  return {
    x: Math.max(boardNoteMinX, Math.min(boardNoteMaxX, rawX)),
    y: Math.max(boardNoteMinY, Math.min(boardNoteMaxY, rawY)),
  };
}

export function entryCopyForInvite(inviteCode: string) {
  if (inviteCode.trim()) {
    return {
      heading: "Join",
      nameLabel: "Your name",
      inviteLabel: "Invite link",
      submitLabel: "Enter room",
    };
  }

  return {
    heading: "My room",
    nameLabel: "Your name",
    inviteLabel: "Invite link",
    submitLabel: "Enter my room",
  };
}

export function entryExperienceCopy({
  isAuthenticated,
  accountName,
}: {
  isAuthenticated: boolean;
  accountName: string;
}) {
  const cleanName = accountName.trim();

  return {
    surface: "home",
    eyebrow: "Tiny focus rooms",
    headline: "Your room is home.",
    subcopy: "Start alone, invite friends when you want, and keep your session with you.",
    primaryAction: "Open your room",
    authAction: isAuthenticated ? "Account connected" : "Profile & sign in",
    nameMode: isAuthenticated && cleanName ? "account" : "guest",
  } as const;
}

export function sidePanelRailLayout() {
  return {
    railClass: "relative flex w-12 shrink-0 flex-col",
    itemClass: "relative grid size-12 shrink-0 place-items-center border-ink bg-paper hover:bg-honey",
    leftRailDividerClass: "pointer-events-none absolute inset-y-0 right-0 z-20 w-1 bg-ink",
    rightRailDividerClass: "pointer-events-none absolute inset-y-0 left-0 z-20 w-1 bg-ink",
    selectedClass: "bg-honey",
  } as const;
}

export function segmentedButtonShadow({ hasRightDivider, selected }: { hasRightDivider: boolean; selected: boolean }) {
  if (hasRightDivider && selected) return "shadow-[inset_-4px_0_0_#221b24,inset_0_-4px_0_rgba(0,0,0,0.1)]";
  if (hasRightDivider) return "shadow-[inset_-4px_0_0_#221b24]";
  if (selected) return "shadow-[inset_0_-4px_0_rgba(0,0,0,0.1)]";
  return "";
}

export function leftPanelContentKind(surface: "room" | "friends" | "stats") {
  if (surface === "room") return "members" as const;
  return surface;
}

export function savedSessionCopy(durationSeconds: number) {
  return `Saved ${formatSavedDuration(durationSeconds)}`;
}

export type ChatNotificationBoundary = {
  id: string;
  createdAt: number;
};

export type ChatNotificationMessageLike = {
  id: string;
  createdAt: number;
  kind: "user" | "system";
  authorMemberId?: string | null;
};

export function chatNotificationDelta<TMessage extends ChatNotificationMessageLike>({
  messages,
  previousBoundary,
  currentMemberId,
}: {
  messages: TMessage[];
  previousBoundary: ChatNotificationBoundary | null;
  currentMemberId: string | undefined | null;
}) {
  const latestMessage = messages.at(-1);
  const nextBoundary = latestMessage ? { id: latestMessage.id, createdAt: latestMessage.createdAt } : null;
  if (!previousBoundary) {
    return { nextBoundary, newMessages: [] as TMessage[], newOtherMessages: [] as TMessage[] };
  }

  const previousIndex = messages.findIndex((message) => message.id === previousBoundary.id);
  const newMessages =
    previousIndex >= 0
      ? messages.slice(previousIndex + 1)
      : messages.filter((message) => message.createdAt > previousBoundary.createdAt);
  const newOtherMessages = newMessages.filter(
    (message) => message.kind === "user" && (!currentMemberId || message.authorMemberId !== currentMemberId),
  );

  return { nextBoundary, newMessages, newOtherMessages };
}

export function chatNotificationsToggleBlocker({
  dndEnabled,
  supported,
  permission,
}: {
  dndEnabled: boolean;
  supported: boolean;
  permission: NotificationPermission;
}) {
  if (dndEnabled) return "DND is on";
  if (!supported) return "Notifications unsupported";
  if (permission === "denied") return "Notifications blocked";
  return null;
}

export function chatNotificationsEnabledFromStorage(value: string | null) {
  return value !== "false";
}

export function chatNotificationPayload(authorName: string, roomName: string | undefined, body: string) {
  const author = authorName.trim() || "Friend";
  const room = roomName?.trim() || "grupstudy";
  const cleanBody = body.trim();
  return {
    title: `${author} in ${room}`,
    body: cleanBody.length > 160 ? `${cleanBody.slice(0, 157)}...` : cleanBody,
  };
}
