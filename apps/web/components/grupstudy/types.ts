import type { Id } from "@/convex/_generated/dataModel";

export type ActivityMode = "idle" | "study" | "read" | "code" | "snack" | "rest" | "away";
export type PresenceStatus = "online" | "focusing" | "break" | "idle" | "away" | "offline" | "reconnecting";
export type TrackingMode = "countdown" | "stopwatch";
export type TimerChoice = TrackingMode | "status";
export type RoomTab = "chat" | "notes";
export type RightPanelSurface = "chat" | "diary";
export type LeftPanelSurface = "room" | "friends" | "stats";
export type AuthFlow = "signIn" | "signUp" | "reset" | "resetVerification";
export type RoomJoinState = "open" | "closed";
export type AudioKind = "lofi" | "ambient" | "mixed";

export type PresenceTimerPatch = {
  timerStartedAt?: number;
  timerDurationSeconds?: number;
  stopwatchStartedAt?: number;
  stopwatchElapsedSeconds?: number;
  statusMessage?: string;
  focusLabel?: string;
};

export type MusicPlayerSettings = {
  lofiPlaying: boolean;
  lofiTrackId: string;
  lofiVolume: number;
  lofiLoop: boolean;
  lofiShuffle: boolean;
  ambientPlaying: boolean;
  masterVolume: number;
  rainEnabled: boolean;
  rainVolume: number;
  windEnabled: boolean;
  windVolume: number;
  noiseEnabled: boolean;
  noiseVolume: number;
};

export type RoomPosition = {
  x: number;
  y: number;
};

export type MobilePanelTab = "friends" | "chat" | "diary";
export type TimerVisualState = "running" | "paused" | "stopped";

export type NoteWindow = {
  x: number;
  y: number;
  width: number;
  height: number;
  collapsed: boolean;
};

export type ToastMessage = {
  id: number;
  message: string;
  exiting: boolean;
};

export type StatsAnchor = {
  memberId: Id<"roomMembers">;
  left: number;
  top: number;
  exiting: boolean;
};

export type ClientIdentity = {
  displayName: string;
  roomId: Id<"rooms">;
  memberId: Id<"roomMembers">;
  profileId?: Id<"profiles">;
  homeRoomId?: Id<"rooms">;
  homeInviteCode?: string;
  inviteCode: string;
};
