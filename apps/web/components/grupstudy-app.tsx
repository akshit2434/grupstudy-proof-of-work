"use client";

import type { CSSProperties, FormEvent, MouseEvent, PointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useRouter, useSearchParams } from "next/navigation";
import lofiTrackManifest from "@/public/audio/lofi/manifest.json";
import {
  Bell,
  BellOff,
  Check,
  CircleHelp,
  CloudRain,
  Clock3,
  Copy,
  DoorOpen,
  Headphones,
  Hourglass,
  Lock,
  Link2,
  LogOut,
  Mail,
  MessageCircle,
  Minus,
  Moon,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  StickyNote,
  TimerReset,
  Trash2,
  Unlock,
  UserRound,
  UserX,
  UserPlus,
  Users,
  X,
  ChevronDown,
  Waves,
} from "lucide-react";
import clsx from "clsx";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { activityOptions } from "@/components/grupstudy/activity-options";
import {
  activeSessionDraftMatchesIdentity,
  authPasswordRules,
  clearActiveSessionDraft,
  clearInactivePresenceDraft,
  musicSettingsKey,
  chatNotificationsKey,
  doNotDisturbKey,
  companionEnabledFromStorage,
  companionEnabledKey,
  companionHideAppFromStorage,
  companionHideAppKey,
  getClientSessionId,
  loadActiveSessionDraft,
  loadInactivePresenceDraft,
  loadIdentity,
  inactivePresenceDraftMatchesIdentity,
  normalizeAuthEmail,
  noticeFromError,
  passwordValidationMessage,
  restoredActiveSessionState,
  restoredInactivePresenceState,
  saveActiveSessionDraft,
  saveInactivePresenceDraft,
  saveIdentity,
  shouldRestoreActiveSessionDraft,
  shouldRestoreInactivePresenceDraft,
  soundEffectsKey,
  validateAuthEmail,
  type ActiveSessionDraft,
  type InactivePresenceDraft,
} from "@/components/grupstudy/client-state";
import {
  clearQueuedPresence,
  loadOfflineQueue,
  offlineQueueCount,
  queueFocusSession,
  queuePersonalNoteUpsert,
  queuePresence,
  removeQueuedFocusSession,
  removeQueuedNoteUpsert,
  type OfflineFocusSessionArgs,
  type OfflineNoteUpsertArgs,
  type OfflinePresenceArgs,
} from "@/components/grupstudy/offline-queue";
import { motionBackdrop, motionPanel } from "@/components/grupstudy/motion";
import { EntryScreen } from "@/components/grupstudy/entry-screen";
import { MemberDetailsDialog, MemberStatsCard } from "@/components/grupstudy/member-overlays";
import { HelpGuideModal, ToastStack } from "@/components/grupstudy/overlays";
import { PixelTooltip } from "@/components/grupstudy/pixel-tooltip";
import { useAnimatedPresence } from "@/components/grupstudy/use-animated-presence";
import {
  applyDailyResetOptimisticUpdate,
  applyFocusSessionDeleteOptimisticUpdate,
  applyFocusSessionOptimisticUpdate,
  applyFocusSessionNameOptimisticUpdate,
  applyPresenceOptimisticUpdate,
  applyRoomNoteDeleteOptimisticUpdate,
  applyRoomNoteOptimisticUpdate,
  applyRoomNotePositionOptimisticUpdate,
  inaccessibleOpenRoomNoteIds,
  optimisticRoomNoteId,
} from "@/lib/grupstudy-optimistic";
import {
  clampPosition,
  durationFromParts,
  formatClock,
  formatShortDateTime,
  memberAvatarPack,
  memberName,
  memberPosition,
  memberSprite,
  memberStatusText,
  messageAuthorName,
  messageMemberId,
  personalTimerText,
  splitDuration,
  statusForMode,
  timerDisplay,
  visibleBubbleDuration,
} from "@/components/grupstudy/room-view-model";
import type {
  ActivityMode,
  AuthFlow,
  ClientIdentity,
  LeftPanelSurface,
  MobilePanelTab,
  NoteWindow,
  PresenceStatus,
  PresenceTimerPatch,
  RoomJoinState,
  RoomPosition,
  RightPanelSurface,
  StatsAnchor,
  TimerChoice,
  TrackingMode,
  TimerVisualState,
  ToastMessage,
  MusicPlayerSettings,
} from "@/components/grupstudy/types";
import {
  accountSocialNotificationCount,
  homeSocialSections,
  outgoingFriendRequestCopy,
  type AccountSocialCounts,
} from "@/lib/account-social";
import {
  boardPositionFromPointer,
  chatNotificationDelta,
  chatNotificationsEnabledFromStorage,
  chatNotificationsToggleBlocker,
  chatScrollRestoreMode,
  chatNotificationPayload,
  emojiTextScale,
  entryExperienceCopy,
  focusDurationPresets,
  helperCopy,
  isChatAtBottom,
  leftPanelContentKind,
  normalizeDurationSeconds,
  savedSessionCopy,
  segmentedButtonShadow,
  sidePanelRailLayout,
  statusInputDisabled as statusInputDisabledForTimerChoice,
  shouldAutoScrollChat,
  shouldPromptForGuestName,
  shouldShowChatJump,
} from "@/lib/grupstudy-ux";
import {
  isLegacyDefaultDisplayName,
  randomGuestDisplayName,
  resolveSelfDisplayName,
  sanitizeDisplayName,
} from "@/packages/core/identity";
import type { ChatNotificationBoundary } from "@/lib/grupstudy-ux";
import { disconnectRemovalCountdownSeconds, removedByAdminMessage, roomRecoveryState } from "@/lib/room-policy";
import {
  activityRequiresRunningSession,
  editableSessionsForMember,
  restorePausedSessionState,
  sessionDefaultName,
  sessionHistoryForMember,
  shouldShowInlineStatus,
} from "@/lib/member-activity-policy";
import {
  countdownRemainingSeconds,
  dayStartMs,
  liveSecondsForWindow,
  recordedSecondsForWindow,
  stopwatchElapsedSeconds,
} from "@/lib/timer-policy";
import {
  avatarPacks,
  defaultAvatarPack,
  getSpriteAnimation,
  resolveAvatarPackId,
  type AvatarPackId,
} from "@/lib/sprite-data";
import {
  activeAudioKind,
  clampMixVolume,
  defaultMusicSettings as createDefaultMusicSettings,
  hasAmbientSourceEnabled,
  restoredMusicSettings,
} from "@/lib/music-player";
import { applyPetControlPatch } from "@/lib/desktop-companion";
import { PixelSprite } from "@/components/pixel-avatar";

const tagPalette = ["#ffd166", "#7fc8b6", "#f0a06d", "#b784d7", "#6f8fcf", "#e86f68"];
const noteColorOptions = ["#ffd166", "#fff2bf", "#f0a06d", "#f7a8b8", "#b784d7", "#7fc8b6", "#9fd7f1", "#ffffff"] as const;
const noteFontOptions = [
  { id: "hand", label: "Hand", family: "\"Comic Sans MS\", \"Bradley Hand\", cursive" },
  { id: "clean", label: "Clean", family: "Arial, Helvetica, sans-serif" },
  { id: "mono", label: "Mono", family: "\"Courier New\", monospace" },
  { id: "pixel", label: "Pixel", family: "var(--font-pixel), monospace" },
] as const;
type NoteFontId = (typeof noteFontOptions)[number]["id"];
const defaultNoteWindowHeight = 360;
const avatarGravityUnitsPerMs = 0.075;
type SoundEffect = "click" | "toggle" | "open" | "close" | "success" | "notice" | "message" | "error" | "delete" | "timerDone";
type AvatarAlphaMask = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};
type AvatarForwardableEvent = PointerEvent<HTMLElement> | MouseEvent<HTMLElement>;
type NoteDraftSyncState = {
  bodyDirty?: boolean;
  bodyValue?: string;
  titleDirty?: boolean;
  titleValue?: string;
};
type AccountStatusVisibility = "private" | "roomMembers" | "publicByLink";

type LofiTrack = {
  id: string;
  title: string;
  artist: string;
  src: string;
  sourceUrl: string;
  license: string;
};

function RoomSplash({ avatarPack, children, offline = false }: { avatarPack: AvatarPackId; children?: ReactNode; offline?: boolean }) {
  return (
    <div className="relative grid min-h-[100dvh] overflow-hidden bg-shell p-6 text-ink">
      <div className="absolute inset-x-0 bottom-0 h-[28%] border-t-4 border-ink bg-[#d59b67]" />
      <section className="relative z-10 m-auto flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative h-44 w-44">
          <div className="absolute bottom-4 left-1/2 h-8 w-28 -translate-x-1/2 border-4 border-ink bg-[rgba(34,27,36,0.12)]" />
          <PixelSprite
            animation={getSpriteAnimation(offline ? "idle" : "coding_work", avatarPack)}
            playback="active"
            className="absolute inset-x-0 bottom-6 mx-auto h-36 animate-[splash-bob_1100ms_ease-in-out_infinite] [image-rendering:pixelated]"
          />
        </div>
        <div className="mt-3 h-px w-full overflow-hidden bg-[rgba(34,27,36,0.18)]">
          <div className="h-px w-1/2 animate-[splash-line_1050ms_ease-in-out_infinite] bg-ink" />
        </div>
      </section>
      {children}
      <style>{`
        @keyframes splash-line {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(220%); }
        }
        @keyframes splash-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-7px); }
        }
      `}</style>
    </div>
  );
}

const lofiTracks = lofiTrackManifest as LofiTrack[];
const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
const authLinkSuccessKey = "grupstudy:auth-link-success";
const petControlChannelName = "grupstudy:pet-control";

const defaultMusicSettings = createDefaultMusicSettings(lofiTracks[0].id);

function isProbablyNetworkError(error: unknown) {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /network|fetch|offline|failed to fetch|disconnected|websocket/i.test(message);
}

function inviteTokenFromInput(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.searchParams.get("invite") ?? parsed.pathname.split("/").filter(Boolean).at(-1) ?? trimmed;
  } catch {
    return trimmed;
  }
}

function createLocalIdentity(name: string, clientSessionId: string): ClientIdentity {
  const suffix = clientSessionId || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return {
    displayName: name,
    roomId: `local:${suffix}` as Id<"rooms">,
    memberId: `local-member:${suffix}` as Id<"roomMembers">,
    homeRoomId: `local:${suffix}` as Id<"rooms">,
    inviteCode: "",
  };
}

function createLocalSnapshot(identity: ClientIdentity) {
  const now = Date.now();
  return {
    room: {
      _id: identity.roomId,
      name: "My room",
      kind: "personal",
      visibility: "inviteOnly",
      joinState: "open",
      theme: "tiny-desk",
      customizationJson: "{}",
      inviteCode: "",
    },
    members: [{
      _id: identity.memberId,
      roomId: identity.roomId,
      role: "owner",
      guestName: identity.displayName,
      joinedAt: now,
      lastSeenAt: now,
      avatarPack: defaultAvatarPack,
    }],
    presence: [{
      _id: `local-presence:${identity.memberId}`,
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: "online",
      mode: "idle",
      timerRunning: false,
      positionX: 48,
      positionY: 0,
      updatedAt: now,
    }],
    messages: [],
    sessions: [],
    profiles: [],
    joinRequests: [],
  } as any;
}

function emojiPreviewClassName(text: string, surface: "chat" | "bubble" | "note-list" | "note-board") {
  const scale = emojiTextScale(text);
  if (surface === "chat") {
    if (scale === "hero") return "text-4xl leading-none sm:text-5xl";
    if (scale === "large") return "text-2xl leading-tight sm:text-3xl";
    return "text-base leading-snug";
  }
  if (surface === "bubble") {
    if (scale === "hero") return "text-4xl leading-none";
    if (scale === "large") return "text-2xl leading-tight";
    return "text-sm leading-snug";
  }
  if (surface === "note-list") {
    if (scale === "hero") return "text-4xl leading-none sm:text-5xl";
    if (scale === "large") return "text-2xl leading-tight sm:text-3xl";
    return "text-base leading-snug";
  }
  if (scale === "hero") return "text-3xl leading-none sm:text-4xl";
  if (scale === "large") return "text-xl leading-tight sm:text-2xl";
  return "text-[11px] leading-tight sm:text-xs";
}

type NoiseColor = "white" | "pink" | "brown";

function makeSeamlessNoiseBuffer(context: AudioContext, seconds: number, color: NoiseColor, edgeFadeSeconds = 1.2) {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
  const data = buffer.getChannelData(0);
  let pink0 = 0;
  let pink1 = 0;
  let pink2 = 0;
  let pink3 = 0;
  let pink4 = 0;
  let pink5 = 0;
  let pink6 = 0;
  let brown = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    if (color === "pink") {
      pink0 = 0.99886 * pink0 + white * 0.0555179;
      pink1 = 0.99332 * pink1 + white * 0.0750759;
      pink2 = 0.969 * pink2 + white * 0.153852;
      pink3 = 0.8665 * pink3 + white * 0.3104856;
      pink4 = 0.55 * pink4 + white * 0.5329522;
      pink5 = -0.7616 * pink5 - white * 0.016898;
      data[index] = (pink0 + pink1 + pink2 + pink3 + pink4 + pink5 + pink6 + white * 0.5362) * 0.11;
      pink6 = white * 0.115926;
    } else if (color === "brown") {
      brown = (brown + white * 0.02) / 1.02;
      data[index] = brown * 3.5;
    } else {
      data[index] = white;
    }
  }
  let peak = 0;
  for (let index = 0; index < data.length; index += 1) {
    peak = Math.max(peak, Math.abs(data[index]));
  }
  if (peak > 1) {
    const scale = 1 / peak;
    for (let index = 0; index < data.length; index += 1) {
      data[index] *= scale;
    }
  }
  const fadeSamples = Math.min(Math.floor(context.sampleRate * edgeFadeSeconds), Math.floor(data.length / 3));
  for (let index = 0; index < fadeSamples; index += 1) {
    const tailIndex = data.length - fadeSamples + index;
    const target = data[(index + 1) % fadeSamples];
    const mix = (index + 1) / fadeSamples;
    data[tailIndex] = data[tailIndex] * (1 - mix) + target * mix;
  }
  data[data.length - 1] = data[0];
  return buffer;
}

type AtmosphereLayer = {
  category: "rain" | "wind" | "noise";
  volume: number;
  filterType: BiquadFilterType;
  frequency: number;
  q: number;
  pan: number;
  panDriftDepth: number;
  panDriftHz: number;
  gainDriftDepth: number;
  gainDriftHz: number;
  seconds: number;
  startOffset: number;
  color: NoiseColor;
};

type AmbienceAudioController = {
  update: (settings: MusicPlayerSettings) => void;
  stop: () => void;
};

function smoothGain(context: AudioContext, param: AudioParam, value: number, seconds = 0.08) {
  const now = context.currentTime;
  param.cancelScheduledValues(now);
  param.setTargetAtTime(Math.max(0.0001, value), now, seconds);
}

function ambientCategoryVolume(settings: MusicPlayerSettings, category: AtmosphereLayer["category"]) {
  if (!settings.ambientPlaying) return 0;
  if (category === "rain") return settings.rainEnabled ? clampMixVolume(settings.rainVolume) : 0;
  if (category === "wind") return settings.windEnabled ? clampMixVolume(settings.windVolume) : 0;
  return settings.noiseEnabled ? clampMixVolume(settings.noiseVolume) : 0;
}

function startAmbienceAudio(context: AudioContext, settings: MusicPlayerSettings) {
  const started: Array<{ stop: () => void }> = [];
  const master = context.createGain();
  const categoryGains: Record<AtmosphereLayer["category"], GainNode> = {
    rain: context.createGain(),
    wind: context.createGain(),
    noise: context.createGain(),
  };
  const now = context.currentTime;
  const masterVolume = clampMixVolume(settings.masterVolume);
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(Math.max(0.0001, masterVolume), now + 0.9);
  for (const [category, gain] of Object.entries(categoryGains) as Array<[AtmosphereLayer["category"], GainNode]>) {
    gain.gain.setValueAtTime(Math.max(0.0001, ambientCategoryVolume(settings, category)), now);
    gain.connect(master);
  }
  master.connect(context.destination);

  function addAtmosphereLayer({
    category,
    volume,
    filterType,
    frequency,
    q,
    pan,
    panDriftDepth,
    panDriftHz,
    gainDriftDepth,
    gainDriftHz,
    seconds,
    startOffset,
    color,
  }: AtmosphereLayer) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const driftGain = context.createGain();
    const panner = context.createStereoPanner();
    const panLfo = context.createOscillator();
    const panLfoGain = context.createGain();
    const gainLfo = context.createOscillator();
    const gainLfoGain = context.createGain();
    source.buffer = makeSeamlessNoiseBuffer(context, seconds, color);
    source.loop = true;
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = clampMixVolume(volume);
    driftGain.gain.value = 1 - gainDriftDepth / 2;
    panner.pan.value = pan;
    panLfo.frequency.value = panDriftHz;
    panLfoGain.gain.value = panDriftDepth;
    gainLfo.frequency.value = gainDriftHz;
    gainLfoGain.gain.value = gainDriftDepth / 2;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(driftGain);
    driftGain.connect(panner);
    panLfo.connect(panLfoGain);
    panLfoGain.connect(panner.pan);
    gainLfo.connect(gainLfoGain);
    gainLfoGain.connect(driftGain.gain);
    panner.connect(categoryGains[category]);
    source.start(now, startOffset);
    panLfo.start(now);
    gainLfo.start(now + 0.37);
    started.push({
      stop: () => {
        const stopAt = context.currentTime + 0.7;
        source.stop(stopAt);
        panLfo.stop(stopAt);
        gainLfo.stop(stopAt);
        window.setTimeout(() => {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
          driftGain.disconnect();
          panner.disconnect();
          panLfo.disconnect();
          panLfoGain.disconnect();
          gainLfo.disconnect();
          gainLfoGain.disconnect();
        }, 850);
      },
    });
  }

  const rainLayers: AtmosphereLayer[] = [
    {
      category: "rain",
      volume: 0.2,
      filterType: "bandpass",
      frequency: 1850,
      q: 0.85,
      pan: -0.12,
      panDriftDepth: 0.12,
      panDriftHz: 0.018,
      gainDriftDepth: 0.18,
      gainDriftHz: 0.011,
      seconds: 53,
      startOffset: 17,
      color: "pink",
    },
    {
      category: "rain",
      volume: 0.11,
      filterType: "highpass",
      frequency: 3600,
      q: 0.42,
      pan: 0.18,
      panDriftDepth: 0.1,
      panDriftHz: 0.014,
      gainDriftDepth: 0.12,
      gainDriftHz: 0.008,
      seconds: 59,
      startOffset: 31,
      color: "white",
    },
    {
      category: "rain",
      volume: 0.08,
      filterType: "lowpass",
      frequency: 760,
      q: 0.48,
      pan: 0.04,
      panDriftDepth: 0.18,
      panDriftHz: 0.009,
      gainDriftDepth: 0.22,
      gainDriftHz: 0.006,
      seconds: 67,
      startOffset: 43,
      color: "brown",
    },
  ];
  rainLayers.forEach(addAtmosphereLayer);

  const windLayers: AtmosphereLayer[] = [
    {
      category: "wind",
      volume: 0.5,
      filterType: "lowpass",
      frequency: 260,
      q: 0.58,
      pan: 0.14,
      panDriftDepth: 0.28,
      panDriftHz: 0.013,
      gainDriftDepth: 0.34,
      gainDriftHz: 0.007,
      seconds: 61,
      startOffset: 29,
      color: "brown",
    },
    {
      category: "wind",
      volume: 0.2,
      filterType: "bandpass",
      frequency: 720,
      q: 0.36,
      pan: -0.18,
      panDriftDepth: 0.22,
      panDriftHz: 0.01,
      gainDriftDepth: 0.24,
      gainDriftHz: 0.005,
      seconds: 71,
      startOffset: 47,
      color: "pink",
    },
  ];
  windLayers.forEach(addAtmosphereLayer);

  const noiseLayers: AtmosphereLayer[] = [
    {
      category: "noise",
      volume: 0.42,
      filterType: "lowpass",
      frequency: 640,
      q: 0.5,
      pan: 0,
      panDriftDepth: 0.08,
      panDriftHz: 0.009,
      gainDriftDepth: 0.12,
      gainDriftHz: 0.006,
      seconds: 47,
      startOffset: 11,
      color: "pink",
    },
    {
      category: "noise",
      volume: 0.2,
      filterType: "lowpass",
      frequency: 180,
      q: 0.45,
      pan: 0.02,
      panDriftDepth: 0.04,
      panDriftHz: 0.004,
      gainDriftDepth: 0.08,
      gainDriftHz: 0.003,
      seconds: 73,
      startOffset: 37,
      color: "brown",
    },
  ];
  noiseLayers.forEach(addAtmosphereLayer);

  function update(nextSettings: MusicPlayerSettings) {
    smoothGain(context, master.gain, clampMixVolume(nextSettings.masterVolume), 0.08);
    smoothGain(context, categoryGains.rain.gain, ambientCategoryVolume(nextSettings, "rain"), 0.08);
    smoothGain(context, categoryGains.wind.gain, ambientCategoryVolume(nextSettings, "wind"), 0.08);
    smoothGain(context, categoryGains.noise.gain, ambientCategoryVolume(nextSettings, "noise"), 0.08);
  }

  function stop() {
    const stopAt = context.currentTime + 0.55;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), context.currentTime);
    master.gain.exponentialRampToValueAtTime(0.0001, stopAt);
    for (const node of [...started].reverse()) {
      try {
        node.stop();
      } catch {
        // Nodes may already be stopped during rapid slider changes.
      }
    }
    window.setTimeout(() => {
      for (const gain of Object.values(categoryGains)) {
        gain.disconnect();
      }
      master.disconnect();
    }, 750);
  }

  return { update, stop };
}

export function GrupstudyApp() {
  const searchParams = useSearchParams();
  const { replace } = useRouter();
  const routeInviteCode = searchParams.get("invite") ?? "";
  const routeAuthCode = searchParams.get("code") ?? "";
  const routeAuthEmail = searchParams.get("email") ?? "";
  const routeAuthFlow = searchParams.get("authFlow") ?? "";
  const [identity, setIdentity] = useState<ClientIdentity | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [diarySearch, setDiarySearch] = useState("");
  const [newRoomJoinState, setNewRoomJoinState] = useState<RoomJoinState>("open");
  const [inviteCode, setInviteCode] = useState("");
  const [joinWaitMessage, setJoinWaitMessage] = useState("");
  const [roomRecoveryMessage, setRoomRecoveryMessage] = useState("");
  const [joinMode, setJoinMode] = useState<"create" | "join">("create");
  const [activityMode, setActivityMode] = useState<ActivityMode>("idle");
  const [timerChoice, setTimerChoice] = useState<TimerChoice>("countdown");
  const [timerDurationSeconds, setTimerDurationSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [sessionTargetSeconds, setSessionTargetSeconds] = useState(25 * 60);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [draftHours, setDraftHours] = useState(0);
  const [draftMinutes, setDraftMinutes] = useState(25);
  const [draftSeconds, setDraftSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [rightPanelSurface, setRightPanelSurface] = useState<RightPanelSurface>("chat");
  const [leftPanelSurface, setLeftPanelSurface] = useState<LeftPanelSurface>("room");
  const [authOpen, setAuthOpen] = useState(false);
  const [authFlow, setAuthFlow] = useState<AuthFlow>("signIn");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [busy, setBusy] = useState("");
  const [inviteLinkCopyState, setInviteLinkCopyState] = useState<"idle" | "copied">("idle");
  const [now, setNow] = useState(() => Date.now());
  const [personalNoteBody, setPersonalNoteBody] = useState("");
  const [roomNoteBody, setRoomNoteBody] = useState("");
  const [notesDirty, setNotesDirty] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [entryNameEditing, setEntryNameEditing] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [avatarPack, setAvatarPack] = useState(defaultAvatarPack);
  const [pendingAvatarPack, setPendingAvatarPack] = useState<AvatarPackId | null>(null);
  const [avatarPackBusy, setAvatarPackBusy] = useState<AvatarPackId | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [guestNamePromptOpen, setGuestNamePromptOpen] = useState(false);
  const [leftPanelExpanded, setLeftPanelExpanded] = useState(false);
  const [rightPanelExpanded, setRightPanelExpanded] = useState(false);
  const [bottomPanelExpanded, setBottomPanelExpanded] = useState(true);
  const [mobilePanelExpanded, setMobilePanelExpanded] = useState(false);
  const [mobilePanelTab, setMobilePanelTab] = useState<MobilePanelTab>("chat");
  const [selectedMemberId, setSelectedMemberId] = useState<Id<"roomMembers"> | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<Id<"roomMembers"> | null>(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [friendName, setFriendName] = useState("");
  const [friendBusy, setFriendBusy] = useState("");
  const [accountSettingsBusy, setAccountSettingsBusy] = useState(false);
  const [accountStatusMessage, setAccountStatusMessage] = useState("");
  const [accountStatusVisibility, setAccountStatusVisibility] = useState<AccountStatusVisibility>("roomMembers");
  const [accountPreferredTrackingMode, setAccountPreferredTrackingMode] = useState<TrackingMode>("countdown");
  const [expandedHistoryRoomId, setExpandedHistoryRoomId] = useState<string | null>(null);
  const [chatNotificationsEnabled, setChatNotificationsEnabled] = useState(false);
  const [dndEnabled, setDndEnabled] = useState(false);
  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState(true);
  const [isDesktopRuntime, setIsDesktopRuntime] = useState(false);
  const [companionEnabled, setCompanionEnabled] = useState(true);
  const [companionHideApp, setCompanionHideApp] = useState(true);
  const [offlineMode, setOfflineMode] = useState(() => (typeof navigator === "undefined" ? false : !navigator.onLine));
  const [offlinePendingCount, setOfflinePendingCount] = useState(() => (typeof window === "undefined" ? 0 : offlineQueueCount()));
  const [offlineSyncing, setOfflineSyncing] = useState(false);
  const [ambienceOpen, setAmbienceOpen] = useState(false);
  const [musicSettings, setMusicSettings] = useState<MusicPlayerSettings>(defaultMusicSettings);
  const [lofiCurrentTime, setLofiCurrentTime] = useState(0);
  const [lofiDuration, setLofiDuration] = useState(0);
  const [dailyResetConfirmOpen, setDailyResetConfirmOpen] = useState(false);
  const [todaySessionsOpen, setTodaySessionsOpen] = useState(false);
  const [discardSessionConfirmOpen, setDiscardSessionConfirmOpen] = useState(false);
  const [localDailyResetAt, setLocalDailyResetAt] = useState<number | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sentNudgeUntil, setSentNudgeUntil] = useState<Record<string, number>>({});
  const legacyGuestRenameAttemptedRef = useRef(false);
  const [openNoteIds, setOpenNoteIds] = useState<Array<Id<"roomNotes">>>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [noteTitleDrafts, setNoteTitleDrafts] = useState<Record<string, string>>({});
  const [sessionNameDrafts, setSessionNameDrafts] = useState<Record<string, string>>({});
  const [noteWindows, setNoteWindows] = useState<Record<string, NoteWindow>>({});
  const [dragNote, setDragNote] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [boardNotePositions, setBoardNotePositions] = useState<Record<string, { x: number; y: number }>>({});
  const [dragBoardNote, setDragBoardNote] = useState<{ id: Id<"roomNotes">; dx: number; dy: number; moved: boolean; position: RoomPosition } | null>(null);
  const [dragDiaryNoteId, setDragDiaryNoteId] = useState<Id<"roomNotes"> | null>(null);
  const [unreadChats, setUnreadChats] = useState(0);
  const [chatAwayFromBottom, setChatAwayFromBottom] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localPosition, setLocalPosition] = useState<RoomPosition | null>(null);
  const [statsAnchor, setStatsAnchor] = useState<StatsAnchor | null>(null);
  const dragOffsetRef = useRef<RoomPosition>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);
  const pausedSessionRef = useRef<{ activityMode: ActivityMode; statusMessage: string } | null>(null);
  const avatarDraggingRef = useRef(false);
  const boardNoteDragMovedRef = useRef(false);
  const boardNoteDragStartRef = useRef<{ x: number; y: number } | null>(null);
  const boardNoteDragPositionRef = useRef<RoomPosition | null>(null);
  const dragPointerTargetRef = useRef<HTMLElement | null>(null);
  const pendingDragPositionRef = useRef<RoomPosition | null>(null);
  const dragAnimationFrameRef = useRef<number | null>(null);
  const timerFinishHandledRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatLastScrollTopRef = useRef<number | null>(null);
  const lastPositionSyncRef = useRef(0);
  const lastAudioPresenceRef = useRef("");
  const lastInteractionRef = useRef(Date.now());
  const awayMarkedRef = useRef(false);
  const lastReconnectKeyRef = useRef("");
  const roomRecoveryKeyRef = useRef("");
  const noteSaveTimersRef = useRef<Record<string, number>>({});
  const noteDraftSyncRef = useRef<Record<string, NoteDraftSyncState>>({});
  const statusShareTimerRef = useRef<number | null>(null);
  const lastAutoSharedStatusRef = useRef("");
  const previousMessageCountRef = useRef(0);
  const chatMessageBoundaryRef = useRef<ChatNotificationBoundary | null>(null);
  const chatNotificationRoomRef = useRef<string | null>(null);
  const chatWasAtBottomRef = useRef(true);
  const previousAuthStateRef = useRef<boolean | null>(null);
  const authCodeHandledRef = useRef("");
  const defaultRoomOpenAttemptRef = useRef(false);
  const toastIdRef = useRef(0);
  const statsHideTimerRef = useRef<number | null>(null);
  const clientSessionIdRef = useRef("");
  const currentSessionRecordIdRef = useRef<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const ambienceContextRef = useRef<AudioContext | null>(null);
  const ambienceAudioRef = useRef<AmbienceAudioController | null>(null);
  const lofiAudioRef = useRef<HTMLAudioElement | null>(null);
  const avatarAlphaMasksRef = useRef<Map<string, AvatarAlphaMask>>(new Map());

  const { signIn, signOut } = useAuthActions() ?? {
    signIn: async () => {
      throw new Error("Auth is not available yet.");
    },
    signOut: async () => {},
  };
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const ensureMyRoom = useMutation(api.rooms.ensureMyRoom);
  const createRoomInviteLink = useMutation(api.rooms.createRoomInviteLink);
  const joinByInvite = useMutation(api.rooms.joinByInvite);
  const claimCurrentMember = useMutation(api.rooms.claimCurrentMember);
  const setPresenceMutation = useMutation(api.rooms.setPresence).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.getSnapshot, { roomId: args.roomId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.getSnapshot, { roomId: args.roomId }, applyPresenceOptimisticUpdate(current, args));
    }
  });
  const sendMessage = useMutation(api.rooms.sendMessage);
  const recordFocusSessionMutation = useMutation(api.rooms.recordFocusSession).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.getSnapshot, { roomId: args.roomId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.getSnapshot, { roomId: args.roomId }, applyFocusSessionOptimisticUpdate(current, args));
    }
  });
  const renameFocusSession = useMutation(api.rooms.renameFocusSession).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.getSnapshot, { roomId: args.roomId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.getSnapshot, { roomId: args.roomId }, applyFocusSessionNameOptimisticUpdate(current, args));
    }
  });
  const deleteFocusSession = useMutation(api.rooms.deleteFocusSession).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.getSnapshot, { roomId: args.roomId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.getSnapshot, { roomId: args.roomId }, applyFocusSessionDeleteOptimisticUpdate(current, args));
    }
  });
  const upsertNoteMutation = useMutation(api.rooms.upsertNote).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId }, applyRoomNoteOptimisticUpdate(current, args));
    }
  });
  const updateNoteBoardPosition = useMutation(api.rooms.updateNoteBoardPosition).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId }, applyRoomNotePositionOptimisticUpdate(current, args));
    }
  });
  const deleteNoteMutation = useMutation(api.rooms.deleteNote).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.listNotes, { roomId: args.roomId, memberId: args.memberId }, applyRoomNoteDeleteOptimisticUpdate(current, args));
    }
  });
  const requestFriend = useMutation(api.rooms.requestFriend);
  const respondToFriendRequest = useMutation(api.rooms.respondToFriendRequest);
  const cancelFriendRequestMutation = useMutation(api.rooms.cancelFriendRequest);
  const removeFriendMutation = useMutation(api.rooms.removeFriend);
  const sendRoomFriendInvite = useMutation(api.rooms.sendRoomFriendInvite);
  const respondToRoomFriendInvite = useMutation(api.rooms.respondToRoomFriendInvite);
  const respondToRoomJoinRequest = useMutation(api.rooms.respondToRoomJoinRequest);
  const resetDailyProductiveTime = useMutation(api.rooms.resetDailyProductiveTime).withOptimisticUpdate((localStore, args) => {
    const current = localStore.getQuery(api.rooms.getDailyProductiveReset, { roomId: args.roomId, memberId: args.memberId });
    if (current !== undefined) {
      localStore.setQuery(api.rooms.getDailyProductiveReset, { roomId: args.roomId, memberId: args.memberId }, applyDailyResetOptimisticUpdate());
    }
  });
  const updateMemberSettings = useMutation(api.rooms.updateMemberSettings);
  const updateMyProfileSettings = useMutation(api.rooms.updateMyProfileSettings);
  const updatePosition = useMutation(api.rooms.updatePosition);
  const leaveRoomMutation = useMutation(api.rooms.leaveRoom);
  const markMemberInactive = useMutation(api.rooms.markMemberInactive);
  const markMemberDisconnected = useMutation(api.rooms.markMemberDisconnected);
  const setRoomJoinState = useMutation(api.rooms.setRoomJoinState);
  const kickMemberMutation = useMutation(api.rooms.kickMember);
  const kickAllMembersMutation = useMutation(api.rooms.kickAllMembers);
  const sweepInactiveRooms = useMutation(api.rooms.sweepInactiveRooms);

  const isLocalRoom = identity?.roomId.startsWith("local:") ?? false;
  const remoteSnapshot = useQuery(api.rooms.getSnapshot, identity?.roomId && !isLocalRoom ? { roomId: identity.roomId } : "skip");
  const localSnapshot = useMemo(() => (identity && isLocalRoom ? createLocalSnapshot(identity) : undefined), [identity, isLocalRoom]) as typeof remoteSnapshot;
  const snapshot = isLocalRoom ? localSnapshot : remoteSnapshot;
  const friendsState = useQuery(api.rooms.listFriends, isAuthenticated ? {} : "skip");
  const recentNotes = useQuery(api.rooms.listMyRecentNotes, isAuthenticated ? { search: diarySearch } : "skip");
  const roomHistory = useQuery(api.rooms.listMyRoomHistory, isAuthenticated ? {} : "skip");
  const roomReady = snapshot !== undefined && snapshot !== null;
  const members = snapshot?.members ?? [];
  const profiles = snapshot?.profiles ?? [];
  const presence = snapshot?.presence ?? [];
  const currentMember = members.find((member) => member._id === identity?.memberId);
  const currentPresence = presence.find((item) => item.memberId === identity?.memberId);
  const dailyResetAt = useQuery(
    api.rooms.getDailyProductiveReset,
    identity?.roomId && currentMember && !isLocalRoom ? { roomId: identity.roomId, memberId: currentMember._id } : "skip",
  );
  const notes = useQuery(
    api.rooms.listNotes,
    identity?.roomId && currentMember && !isLocalRoom ? { roomId: identity.roomId, memberId: currentMember._id } : "skip",
  );

  const refreshOfflinePendingCount = useCallback(() => {
    setOfflinePendingCount(offlineQueueCount());
  }, []);

  const setPresence = useCallback(
    async (args: OfflinePresenceArgs) => {
      if (String(args.roomId).startsWith("local:")) return null;
      if (offlineMode || (typeof navigator !== "undefined" && !navigator.onLine)) {
        queuePresence(args);
        refreshOfflinePendingCount();
        return null;
      }
      try {
        return await setPresenceMutation(args);
      } catch (error) {
        if (!isProbablyNetworkError(error)) throw error;
        setOfflineMode(true);
        queuePresence(args);
        refreshOfflinePendingCount();
        showNotice("Presence saved offline", "toggle");
        return null;
      }
    },
    [offlineMode, refreshOfflinePendingCount, setPresenceMutation],
  );

  const recordFocusSession = useCallback(
    async (args: OfflineFocusSessionArgs) => {
      if (String(args.roomId).startsWith("local:")) {
        showNotice("Session stays on this device until you reconnect", "toggle");
        return null;
      }
      if (offlineMode || (typeof navigator !== "undefined" && !navigator.onLine)) {
        queueFocusSession(args);
        refreshOfflinePendingCount();
        showNotice("Session queued offline", "toggle");
        return null;
      }
      try {
        return await recordFocusSessionMutation(args);
      } catch (error) {
        if (!isProbablyNetworkError(error)) throw error;
        setOfflineMode(true);
        queueFocusSession(args);
        refreshOfflinePendingCount();
        showNotice("Session queued offline", "toggle");
        return null;
      }
    },
    [offlineMode, recordFocusSessionMutation, refreshOfflinePendingCount],
  );

  const upsertNote = useCallback(
    async (args: OfflineNoteUpsertArgs) => {
      if (String(args.roomId).startsWith("local:")) {
        showNotice("Personal note stays on this device until you reconnect", "toggle");
        return (args.clientRequestId ?? args.noteId ?? `note:${Date.now()}:${Math.random().toString(36).slice(2)}`) as Id<"roomNotes">;
      }
      const canQueue = args.visibility === "personal";
      if (offlineMode || (typeof navigator !== "undefined" && !navigator.onLine)) {
        if (!canQueue) throw new Error("Room notes need a connection.");
        const clientRequestId = args.clientRequestId ?? args.noteId ?? `note:${Date.now()}:${Math.random().toString(36).slice(2)}`;
        queuePersonalNoteUpsert({ ...args, clientRequestId });
        refreshOfflinePendingCount();
        showNotice("Personal note saved offline", "toggle");
        return clientRequestId as Id<"roomNotes">;
      }
      try {
        return await upsertNoteMutation(args);
      } catch (error) {
        if (!canQueue || !isProbablyNetworkError(error)) throw error;
        const clientRequestId = args.clientRequestId ?? args.noteId ?? `note:${Date.now()}:${Math.random().toString(36).slice(2)}`;
        setOfflineMode(true);
        queuePersonalNoteUpsert({ ...args, clientRequestId });
        refreshOfflinePendingCount();
        showNotice("Personal note saved offline", "toggle");
        return clientRequestId as Id<"roomNotes">;
      }
    },
    [offlineMode, refreshOfflinePendingCount, upsertNoteMutation],
  );

  useEffect(() => {
    const updateOnline = () => setOfflineMode(!navigator.onLine);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    updateOnline();
    refreshOfflinePendingCount();
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [refreshOfflinePendingCount]);

  useEffect(() => {
    if (!identity?.roomId.startsWith("local:") || offlineMode || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    void openMyRoom("Back online", identity.displayName);
  }, [identity?.roomId, identity?.displayName, offlineMode]);

  useEffect(() => {
    if (isLocalRoom || offlineMode || offlineSyncing || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    const queue = loadOfflineQueue();
    if (offlineQueueCount(queue) === 0) return;
    let cancelled = false;
    setOfflineSyncing(true);
    void (async () => {
      try {
        for (const session of queue.focusSessions) {
          if (cancelled) return;
          await recordFocusSessionMutation(session);
          removeQueuedFocusSession(session.clientRecordId);
          refreshOfflinePendingCount();
        }
        for (const note of queue.personalNoteUpserts) {
          if (cancelled) return;
          await upsertNoteMutation(note);
          removeQueuedNoteUpsert(note.noteId ?? note.clientRequestId);
          refreshOfflinePendingCount();
        }
        if (queue.pendingPresence && !cancelled) {
          await setPresenceMutation(queue.pendingPresence);
          clearQueuedPresence();
          refreshOfflinePendingCount();
        }
        if (!cancelled) showNotice("Offline changes synced", "success");
      } catch (error) {
        if (!cancelled && isProbablyNetworkError(error)) setOfflineMode(true);
        if (!cancelled && !isProbablyNetworkError(error)) showNotice("Some offline changes need attention", "error");
      } finally {
        if (!cancelled) {
          setOfflineSyncing(false);
          refreshOfflinePendingCount();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLocalRoom, offlineMode, offlineSyncing, recordFocusSessionMutation, refreshOfflinePendingCount, setPresenceMutation, upsertNoteMutation]);

  const currentActivity = activityOptions.find((option) => option.mode === activityMode);
  const liveInviteCode = inviteCode || routeInviteCode;
  const entryMode = joinMode;
  const visibleElapsedSeconds = stopwatchElapsedSeconds({
    baseSeconds: elapsedSeconds,
    startedAt: sessionStartedAt,
    now,
    running: timerRunning && timerChoice === "stopwatch",
  });
  const visibleRemainingSeconds = countdownRemainingSeconds({
    durationSeconds: sessionTargetSeconds || timerDurationSeconds,
    fallbackRemainingSeconds: remainingSeconds,
    startedAt: sessionStartedAt,
    now,
    running: timerRunning && timerChoice === "countdown",
  });
  const timerSeconds = timerChoice === "countdown" ? visibleRemainingSeconds : visibleElapsedSeconds;
  const currentRoomJoinState = (snapshot?.room.joinState ?? "open") as RoomJoinState;
  const canManageRoom = currentMember?.role === "owner";
  const currentRoomIsOpen = currentRoomJoinState === "open";
  const roomAccessLabel = currentRoomIsOpen ? "Room is open" : "Room is closed";
  const roomAccessTooltip = canManageRoom
    ? `${roomAccessLabel}. Click to ${currentRoomIsOpen ? "close" : "open"}.`
    : roomAccessLabel;
  const onlineCount = presence.filter((item) => item.status !== "offline").length;
  const sessions = snapshot?.sessions ?? [];
  const joinRequests = snapshot?.joinRequests ?? [];
  const selectedMember = members.find((member) => member._id === selectedMemberId) ?? currentMember ?? members[0];
  const currentDailyResetAt = Math.max(typeof dailyResetAt === "number" ? dailyResetAt : 0, localDailyResetAt ?? 0) || null;
  const pendingFriendRequests = friendsState?.incoming.length ?? 0;
  const outgoingFriendRequests = friendsState?.outgoing.length ?? 0;
  const pendingRoomInvites = friendsState?.roomInvites.length ?? 0;
  const waitingRoomJoinRequests = canManageRoom ? joinRequests.length : 0;
  const socialCounts: AccountSocialCounts = {
    incomingFriendRequests: pendingFriendRequests,
    outgoingFriendRequests,
    roomInvites: pendingRoomInvites,
    unreadChats,
    roomJoinRequests: waitingRoomJoinRequests,
  };
  const waitingNotificationCount = accountSocialNotificationCount(socialCounts);
  const roomActivityCount = unreadChats + waitingRoomJoinRequests + pendingFriendRequests + pendingRoomInvites;
  const notificationCount = dndEnabled ? 0 : waitingNotificationCount;
  const chatPanelOpen = Boolean((rightPanelExpanded && rightPanelSurface === "chat") || (mobilePanelExpanded && mobilePanelTab === "chat"));
  const panelRailLayout = sidePanelRailLayout();
  const hasOtherMembers = members.some((member) => member._id !== identity?.memberId);
  const showKickAllAction = Boolean(canManageRoom && hasOtherMembers);
  const inHomeRoom = Boolean(identity?.homeRoomId && identity.homeRoomId === identity.roomId);
  const showRoomExitAction = showKickAllAction || !inHomeRoom;
  const roomHeading = snapshot?.room.kind === "personal" && inHomeRoom ? "My room" : snapshot?.room.name;
  const accountName = profileName.trim() || friendsState?.myProfile?.displayName || (currentMember ? memberName(currentMember, profiles) : displayName || "Account");
  const accountAvatarPack = avatarPack;
  const entryExperience = entryExperienceCopy({
    isAuthenticated,
    accountName,
  });
  const entryFormMode = entryMode;
  const accountEntryName = friendsState?.myProfile?.displayName ?? "";
  const accountSocialSections = homeSocialSections({
    friendCount: friendsState?.friends.length ?? 0,
    incomingFriendRequests: pendingFriendRequests,
    outgoingFriendRequests,
    roomInvites: pendingRoomInvites,
  });
  const useAccountEntryName = Boolean(isAuthenticated && accountEntryName && !entryNameEditing);
  const notificationPresence = useAnimatedPresence(notificationsOpen);
  const authPresence = useAnimatedPresence(Boolean(authOpen && !isAuthenticated));
  const accountPresence = useAnimatedPresence(accountOpen);
  const guestNamePromptPresence = useAnimatedPresence(guestNamePromptOpen);
  const settingsPresence = useAnimatedPresence(settingsOpen);
  const helpPresence = useAnimatedPresence(helpOpen);
  const detailPresence = useAnimatedPresence(Boolean(detailMemberId));
  const timePickerPresence = useAnimatedPresence(timePickerOpen);
  const ambiencePresence = useAnimatedPresence(ambienceOpen);
  const mobilePanelPresence = useAnimatedPresence(mobilePanelExpanded);
  const ambienceAudioKind = activeAudioKind(musicSettings);
  const ambienceAudioActive = Boolean(ambienceAudioKind);
  const messages = useMemo(() => {
    const seen = new Set<string>();
    return (snapshot?.messages ?? []).filter((message) => {
      const author = message.memberId ?? message.profileId ?? message.guestName ?? "room";
      const bucket = Math.floor(message.createdAt / 1600);
      const key = `${message.kind}:${author}:${message.body}:${bucket}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [snapshot?.messages]);
  const latestBubbles = useMemo(() => {
    const byMember = new Map<Id<"roomMembers">, Doc<"roomMessages">>();
    for (const message of messages) {
      if (message.kind !== "user") continue;
      if (now - message.createdAt > visibleBubbleDuration(message.body)) continue;
      const memberId = messageMemberId(message, members);
      if (memberId && !byMember.has(memberId)) byMember.set(memberId, message);
    }
    return byMember;
  }, [members, messages, now]);
  const focusedStatsMemberId = statsAnchor && !statsAnchor.exiting ? statsAnchor.memberId : null;

  function showNotice(message: string, sound: SoundEffect | null = "notice") {
    if (sound) playSound(sound);
    const id = toastIdRef.current + 1;
    toastIdRef.current = id;
    setToasts((current) => [...current.slice(-2), { id, message, exiting: false }]);
    window.setTimeout(() => {
      setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, exiting: true } : toast)));
    }, 2000);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 2200);
  }

  function playSound(kind: SoundEffect, options: { force?: boolean } = {}) {
    if ((!options.force && !soundEffectsEnabled) || typeof window === "undefined") return;
    const AudioContextCtor = window.AudioContext;
    if (!AudioContextCtor) return;
    const context = audioContextRef.current ?? new AudioContextCtor();
    audioContextRef.current = context;
    if (context.state === "suspended") void context.resume();
    const patterns: Record<SoundEffect, Array<{ delay: number; duration: number; frequency: number; gain: number; type?: OscillatorType }>> = {
      click: [{ delay: 0, duration: 0.045, frequency: 460, gain: 0.018, type: "square" }],
      toggle: [
        { delay: 0, duration: 0.045, frequency: 520, gain: 0.018, type: "square" },
        { delay: 0.055, duration: 0.055, frequency: 680, gain: 0.014, type: "triangle" },
      ],
      open: [
        { delay: 0, duration: 0.05, frequency: 540, gain: 0.018, type: "triangle" },
        { delay: 0.06, duration: 0.07, frequency: 720, gain: 0.016, type: "triangle" },
      ],
      close: [
        { delay: 0, duration: 0.045, frequency: 520, gain: 0.015, type: "triangle" },
        { delay: 0.05, duration: 0.06, frequency: 340, gain: 0.013, type: "square" },
      ],
      success: [
        { delay: 0, duration: 0.055, frequency: 620, gain: 0.02, type: "triangle" },
        { delay: 0.06, duration: 0.065, frequency: 780, gain: 0.018, type: "triangle" },
        { delay: 0.13, duration: 0.08, frequency: 980, gain: 0.014, type: "sine" },
      ],
      notice: [
        { delay: 0, duration: 0.055, frequency: 660, gain: 0.017, type: "triangle" },
        { delay: 0.06, duration: 0.065, frequency: 520, gain: 0.012, type: "triangle" },
      ],
      message: [
        { delay: 0, duration: 0.055, frequency: 880, gain: 0.026, type: "triangle" },
        { delay: 0.07, duration: 0.08, frequency: 1175, gain: 0.021, type: "sine" },
      ],
      error: [
        { delay: 0, duration: 0.075, frequency: 230, gain: 0.019, type: "sawtooth" },
        { delay: 0.085, duration: 0.08, frequency: 180, gain: 0.014, type: "square" },
      ],
      delete: [
        { delay: 0, duration: 0.055, frequency: 260, gain: 0.017, type: "square" },
        { delay: 0.06, duration: 0.085, frequency: 150, gain: 0.014, type: "square" },
      ],
      timerDone: [
        { delay: 0, duration: 0.22, frequency: 660, gain: 0.025, type: "sine" },
        { delay: 0.24, duration: 0.22, frequency: 880, gain: 0.022, type: "triangle" },
        { delay: 0.48, duration: 0.28, frequency: 990, gain: 0.02, type: "sine" },
        { delay: 0.9, duration: 0.22, frequency: 660, gain: 0.022, type: "sine" },
        { delay: 1.14, duration: 0.22, frequency: 880, gain: 0.02, type: "triangle" },
        { delay: 1.38, duration: 0.32, frequency: 990, gain: 0.018, type: "sine" },
        { delay: 1.86, duration: 0.18, frequency: 760, gain: 0.018, type: "triangle" },
        { delay: 2.08, duration: 0.34, frequency: 1040, gain: 0.016, type: "sine" },
      ],
    };
    const startAt = context.currentTime;
    for (const tone of patterns[kind]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = startAt + tone.delay;
      const end = start + tone.duration;
      oscillator.type = tone.type ?? "triangle";
      oscillator.frequency.setValueAtTime(tone.frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.gain, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  }

  useEffect(() => {
    if (authLoading) return;
    const authLinkSuccess = window.sessionStorage.getItem(authLinkSuccessKey) === "true";
    if (authLinkSuccess) {
      window.sessionStorage.removeItem(authLinkSuccessKey);
      showNotice(isAuthenticated ? "Account connected" : "Could not finish sign-in. Try again.", isAuthenticated ? "success" : "error");
    } else if (previousAuthStateRef.current === false && isAuthenticated) {
      showNotice("Account connected", "success");
    }
    previousAuthStateRef.current = isAuthenticated;
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    if (!routeAuthCode || authCodeHandledRef.current === routeAuthCode) return;
    if (routeAuthFlow === "reset") {
      setAuthFlow("resetVerification");
      setAuthOpen(true);
      setAccountOpen(false);
      return;
    }
    authCodeHandledRef.current = routeAuthCode;
    setAuthOpen(false);
    setAccountOpen(false);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("code");
    params.delete("email");
    params.delete("authFlow");
    const nextQuery = params.toString();
    const nextUrl = nextQuery ? `/?${nextQuery}` : "/";
    type AuthCodeSignIn = (provider: undefined, params: { code: string }) => Promise<{ signingIn: boolean; redirect?: URL }>;
    const signInWithAuthCode = signIn as unknown as AuthCodeSignIn;
    const authEmail = normalizeAuthEmail(routeAuthEmail);
    const canVerifyPasswordEmail = validateAuthEmail(authEmail);

    void (async () => {
      try {
        const result = canVerifyPasswordEmail
          ? await signIn("password", { email: authEmail, code: routeAuthCode, flow: "email-verification" })
          : await signInWithAuthCode(undefined, { code: routeAuthCode });
        if (result.signingIn) {
          window.sessionStorage.setItem(authLinkSuccessKey, "true");
          window.location.replace(nextUrl);
          return;
        }
        showNotice("Sign-in link expired or already used", "error");
      } catch {
        showNotice("Sign-in link expired or already used", "error");
      } finally {
        window.history.replaceState({}, "", nextUrl);
      }
    })();
  }, [routeAuthCode, routeAuthEmail, routeAuthFlow, searchParams, signIn]);

  function displayAvatarPack(member: Doc<"roomMembers"> | undefined | null) {
    if (member?._id === identity?.memberId) {
      return pendingAvatarPack ?? avatarPack;
    }
    return memberAvatarPack(member, profiles);
  }

  function presenceTimerPatchFor(running: boolean, at = Date.now()): PresenceTimerPatch {
    if (timerChoice === "status") return {};
    if (timerChoice === "stopwatch") {
      return {
        stopwatchStartedAt: running ? (sessionStartedAt ?? at) : 0,
        stopwatchElapsedSeconds: running ? elapsedSeconds : currentStopwatchSeconds(at),
      };
    }
    return {
      timerStartedAt: running ? (sessionStartedAt ?? at) : 0,
      timerDurationSeconds: running ? (sessionTargetSeconds || timerDurationSeconds) : currentCountdownSeconds(at),
    };
  }

  function effectivePresenceFor(member: Doc<"roomMembers">, live: Doc<"roomPresence"> | undefined) {
    if (member._id !== identity?.memberId) return live;
    const running = timerRunning && timerChoice !== "status";
    const timerPatch = presenceTimerPatchFor(running, now);
    return {
      ...(live ?? {
        _id: "local-presence",
        _creationTime: now,
        roomId: identity.roomId,
        memberId: member._id,
        updatedAt: now,
      }),
      mode: activityMode,
      status: statusForMode(activityMode, timerRunning),
      timerRunning: running,
      ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
      ...timerPatch,
      statusMessage,
      audioActive: ambienceAudioActive,
      ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
    } as Doc<"roomPresence">;
  }

  useEffect(() => {
    clientSessionIdRef.current = getClientSessionId();
    const stored = loadIdentity();
    const activeDraft = loadActiveSessionDraft();
    const inactiveDraft = loadInactivePresenceDraft();
    const navigationEntry = performance.getEntriesByType("navigation")[0];
    const navigationType = typeof PerformanceNavigationTiming !== "undefined" && navigationEntry instanceof PerformanceNavigationTiming
      ? navigationEntry.type
      : "";
    const invite = routeInviteCode;
    if (routeAuthCode && routeAuthFlow !== "reset") {
      setAuthOpen(false);
      return;
    }
    const notificationsEnabled = chatNotificationsEnabledFromStorage(window.localStorage.getItem(chatNotificationsKey));
    const localDndEnabled = window.localStorage.getItem(doNotDisturbKey) === "true";
    const localSoundEnabled = window.localStorage.getItem(soundEffectsKey);
    const localCompanionEnabled = companionEnabledFromStorage(window.localStorage.getItem(companionEnabledKey));
    const localCompanionHideApp = companionHideAppFromStorage(window.localStorage.getItem(companionHideAppKey));
    const localMusicSettings = window.localStorage.getItem(musicSettingsKey);
    setChatNotificationsEnabled(notificationsEnabled);
    setDndEnabled(localDndEnabled);
    setSoundEffectsEnabled(localSoundEnabled === null ? true : localSoundEnabled === "true");
    setCompanionEnabled(localCompanionEnabled);
    setCompanionHideApp(localCompanionHideApp);
    setIsDesktopRuntime(Boolean(window.grupstudyDesktop));
    void window.grupstudyDesktop?.setCompanionEnabled?.(localCompanionEnabled);
    void window.grupstudyDesktop?.setCompanionHideApp?.(localCompanionHideApp);
    if (localMusicSettings) {
      try {
        setMusicSettings(restoredMusicSettings(lofiTracks[0].id, JSON.parse(localMusicSettings)));
      } catch {
        window.localStorage.removeItem(musicSettingsKey);
      }
    }
    if (authLoading) return;
    if (invite) {
      setInviteCode(invite);
      setJoinMode("join");
      setAuthOpen(false);
      if (stored && (stored.inviteCode === invite || stored.roomId === invite)) {
        if (shouldRestoreActiveSessionDraft({ draft: activeDraft, identity: stored, navigationType })) {
          const restored = restoredActiveSessionState(activeDraft!, Date.now());
          setActivityMode(restored.activityMode);
          setTimerChoice(restored.timerChoice);
          setTimerDurationSeconds(restored.timerDurationSeconds);
          setRemainingSeconds(restored.remainingSeconds);
          setElapsedSeconds(restored.elapsedSeconds);
          setSessionStartedAt(restored.sessionStartedAt);
          setSessionTargetSeconds(restored.sessionTargetSeconds);
          setStatusMessage(restored.statusMessage);
          setTimerRunning(true);
          currentSessionRecordIdRef.current = restored.clientRecordId;
          clearInactivePresenceDraft();
        } else if (shouldRestoreInactivePresenceDraft({ draft: inactiveDraft, identity: stored, navigationType })) {
          const restored = restoredInactivePresenceState(inactiveDraft!);
          setActivityMode(restored.activityMode);
          setTimerChoice(restored.timerChoice);
          setTimerDurationSeconds(restored.timerDurationSeconds);
          setRemainingSeconds(restored.remainingSeconds);
          setElapsedSeconds(restored.elapsedSeconds);
          setSessionStartedAt(null);
          setSessionTargetSeconds(restored.sessionTargetSeconds);
          setStatusMessage(restored.statusMessage);
          setTimerRunning(false);
          pausedSessionRef.current = restored.pausedActivityMode
            ? {
                activityMode: restored.pausedActivityMode,
                statusMessage: restored.pausedStatusMessage ?? restored.statusMessage,
              }
            : null;
        } else if (activeSessionDraftMatchesIdentity(activeDraft, stored)) {
          const recovered = focusSessionFromDraft(activeDraft!);
          clearActiveSessionDraft();
          if (recovered) void recordFocusSession(recovered);
        }
        setIdentity(stored);
        setDisplayName(stored.displayName);
      } else {
        saveIdentity(null);
      }
      return;
    }

    if (stored) {
      if (typeof navigator !== "undefined" && navigator.onLine && !stored.roomId.startsWith("local:")) {
        void openMyRoom(undefined, stored.displayName);
        return;
      }
      if (shouldRestoreActiveSessionDraft({ draft: activeDraft, identity: stored, navigationType })) {
        const restored = restoredActiveSessionState(activeDraft!, Date.now());
        setActivityMode(restored.activityMode);
        setTimerChoice(restored.timerChoice);
        setTimerDurationSeconds(restored.timerDurationSeconds);
        setRemainingSeconds(restored.remainingSeconds);
        setElapsedSeconds(restored.elapsedSeconds);
        setSessionStartedAt(restored.sessionStartedAt);
        setSessionTargetSeconds(restored.sessionTargetSeconds);
        setStatusMessage(restored.statusMessage);
        setTimerRunning(true);
        currentSessionRecordIdRef.current = restored.clientRecordId;
        clearInactivePresenceDraft();
      } else if (shouldRestoreInactivePresenceDraft({ draft: inactiveDraft, identity: stored, navigationType })) {
        const restored = restoredInactivePresenceState(inactiveDraft!);
        setActivityMode(restored.activityMode);
        setTimerChoice(restored.timerChoice);
        setTimerDurationSeconds(restored.timerDurationSeconds);
        setRemainingSeconds(restored.remainingSeconds);
        setElapsedSeconds(restored.elapsedSeconds);
        setSessionStartedAt(null);
        setSessionTargetSeconds(restored.sessionTargetSeconds);
        setStatusMessage(restored.statusMessage);
        setTimerRunning(false);
        pausedSessionRef.current = restored.pausedActivityMode
          ? {
              activityMode: restored.pausedActivityMode,
              statusMessage: restored.pausedStatusMessage ?? restored.statusMessage,
            }
          : null;
      } else if (activeSessionDraftMatchesIdentity(activeDraft, stored)) {
        const recovered = focusSessionFromDraft(activeDraft!);
        clearActiveSessionDraft();
        if (recovered) void recordFocusSession(recovered);
      }
      setIdentity(stored);
      setDisplayName(stored.displayName);
    } else if (!defaultRoomOpenAttemptRef.current) {
      defaultRoomOpenAttemptRef.current = true;
      if (shouldPromptForGuestName({
        authLoading,
        isAuthenticated,
        hasIdentity: false,
        inviteCode: routeInviteCode,
        authCode: routeAuthCode,
      })) {
        setGuestNamePromptOpen(true);
      } else {
        void openMyRoom();
      }
    }
    void sweepInactiveRooms();
  }, [authLoading, isAuthenticated, routeAuthCode, routeAuthFlow, routeInviteCode]);

  useEffect(() => {
    if (!identity || !isAuthenticated || !currentMember || currentMember.profileId) return;
    if (identity.roomId.startsWith("local:")) {
      void openMyRoom("Synced your room", identity.displayName);
      return;
    }
    void claimCurrentMember({
      roomId: identity.roomId,
      memberId: identity.memberId,
      displayName: identity.displayName,
    }).then((result) => {
      const nextIdentity = { ...identity, displayName: result.displayName, profileId: result.profileId };
      setIdentity(nextIdentity);
      setDisplayName(result.displayName);
      saveIdentity(nextIdentity);
    }).catch((error) => {
      setAuthError(noticeFromError(error, "Could not link account"));
    });
  }, [claimCurrentMember, currentMember, identity, isAuthenticated]);

  useEffect(() => {
    const profile = friendsState?.myProfile;
    if (!profile) return;
    setProfileName(profile.displayName);
    setDisplayName(profile.displayName);
    setAvatarPack(resolveAvatarPackId(profile.avatarPack));
    setAccountStatusMessage(profile.statusMessage ?? "");
    setAccountStatusVisibility((profile.statusVisibility ?? "roomMembers") as AccountStatusVisibility);
    setAccountPreferredTrackingMode((profile.preferredTrackingMode ?? "countdown") as TrackingMode);
  }, [friendsState?.myProfile]);

  useEffect(() => {
    if (isAuthenticated || identity || displayName.trim()) return;
    const starterName = randomGuestDisplayName();
    setDisplayName(starterName);
    setProfileName(starterName);
  }, [displayName, identity, isAuthenticated]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(musicSettingsKey, JSON.stringify(musicSettings));
  }, [musicSettings]);

  useEffect(() => {
    if (!musicSettings.ambientPlaying) {
      ambienceAudioRef.current?.stop();
      ambienceAudioRef.current = null;
      return;
    }
    if (typeof window === "undefined") return;
    const AudioContextCtor = window.AudioContext;
    if (!AudioContextCtor) return;
    const context = ambienceContextRef.current ?? new AudioContextCtor();
    ambienceContextRef.current = context;
    if (context.state === "suspended") void context.resume();
    ambienceAudioRef.current = startAmbienceAudio(context, musicSettings);
    return () => {
      ambienceAudioRef.current?.stop();
      ambienceAudioRef.current = null;
    };
  }, [musicSettings.ambientPlaying]);

  useEffect(() => {
    ambienceAudioRef.current?.update(musicSettings);
  }, [musicSettings]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const track = lofiTracks.find((item) => item.id === musicSettings.lofiTrackId) ?? lofiTracks[0];
    const audio = lofiAudioRef.current ?? new Audio();
    lofiAudioRef.current = audio;
    const srcChanged = !audio.src.endsWith(track.src);
    if (srcChanged) {
      audio.src = track.src;
      audio.currentTime = 0;
    }
    audio.loop = musicSettings.lofiLoop;
    audio.volume = clampMixVolume(musicSettings.masterVolume) * clampMixVolume(musicSettings.lofiVolume);
    const handleEnded = () => {
      setMusicSettings((current) => {
        if (!current.lofiPlaying || current.lofiTrackId !== track.id) return current;
        const currentIndex = lofiTracks.findIndex((item) => item.id === current.lofiTrackId);
        const nextIndex = current.lofiShuffle
          ? Math.floor(Math.random() * lofiTracks.length)
          : (currentIndex + 1) % lofiTracks.length;
        return { ...current, lofiTrackId: lofiTracks[nextIndex]?.id ?? lofiTracks[0].id };
      });
    };
    const updateLofiTime = () => {
      setLofiCurrentTime(Number.isFinite(audio.currentTime) ? audio.currentTime : 0);
      setLofiDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("timeupdate", updateLofiTime);
    audio.addEventListener("loadedmetadata", updateLofiTime);
    audio.addEventListener("durationchange", updateLofiTime);
    updateLofiTime();
    if (musicSettings.lofiPlaying) {
      void audio.play().catch(() => {
        setMusicSettings((current) => ({ ...current, lofiPlaying: false }));
      });
    } else {
      audio.pause();
    }
    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("timeupdate", updateLofiTime);
      audio.removeEventListener("loadedmetadata", updateLofiTime);
      audio.removeEventListener("durationchange", updateLofiTime);
    };
  }, [musicSettings]);

  useEffect(() => {
    return () => {
      ambienceAudioRef.current?.stop();
      lofiAudioRef.current?.pause();
      void ambienceContextRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!identity || !currentMember) return;
    const audioPresenceKey = `${identity.roomId}:${identity.memberId}:${ambienceAudioActive}:${ambienceAudioKind ?? "none"}`;
    if (lastAudioPresenceRef.current === audioPresenceKey) return;
    lastAudioPresenceRef.current = audioPresenceKey;
    const running = timerRunning && timerChoice !== "status";
    void setPresence({
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: statusForMode(activityMode, timerRunning),
      mode: activityMode,
      timerRunning: running,
      clientSessionId: clientSessionIdRef.current,
      statusMessage: statusMessage.trim().slice(0, 96),
      audioActive: ambienceAudioActive,
      ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
      ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
      ...presenceTimerPatchFor(running),
    });
  }, [activityMode, ambienceAudioActive, ambienceAudioKind, currentMember, elapsedSeconds, identity, remainingSeconds, sessionStartedAt, sessionTargetSeconds, setPresence, statusMessage, timerChoice, timerDurationSeconds, timerRunning]);

  useEffect(() => {
    if (!isAuthenticated) setAccountOpen(false);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isDesktopRuntime) return;
    void window.grupstudyDesktop?.setCompanionRoomActive?.(Boolean(identity?.roomId && identity?.memberId));
  }, [identity?.memberId, identity?.roomId, isDesktopRuntime]);

  useEffect(() => {
    if (!isDesktopRuntime || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(petControlChannelName);
    channel.onmessage = (event: MessageEvent<Partial<{
      mode: ActivityMode;
      trackingMode: TrackingMode;
      timerRunning: boolean;
      statusMessage: string;
      timerStartedAt: number;
      timerDurationSeconds: number;
      stopwatchStartedAt: number;
      stopwatchElapsedSeconds: number;
      musicSettings: MusicPlayerSettings;
    }>>) => {
      const patch = event.data;
      if (patch.musicSettings) {
        setMusicSettings(patch.musicSettings);
      }
      const next = applyPetControlPatch({
        activityMode,
        timerChoice,
        timerRunning,
        sessionStartedAt,
        elapsedSeconds,
        remainingSeconds,
        timerDurationSeconds,
        sessionTargetSeconds,
        statusMessage,
      }, patch);
      if (next.activityMode !== activityMode) setActivityMode(next.activityMode);
      if (next.timerChoice !== timerChoice) setTimerChoice(next.timerChoice);
      if (next.timerRunning !== timerRunning) setTimerRunning(next.timerRunning);
      if (next.sessionStartedAt !== sessionStartedAt) setSessionStartedAt(next.sessionStartedAt);
      if (next.elapsedSeconds !== elapsedSeconds) setElapsedSeconds(next.elapsedSeconds);
      if (next.remainingSeconds !== remainingSeconds) setRemainingSeconds(next.remainingSeconds);
      if (next.timerDurationSeconds !== timerDurationSeconds) setTimerDurationSeconds(next.timerDurationSeconds);
      if (next.sessionTargetSeconds !== sessionTargetSeconds) setSessionTargetSeconds(next.sessionTargetSeconds);
      if (next.statusMessage !== statusMessage) setStatusMessage(next.statusMessage);
    };
    return () => channel.close();
  }, [activityMode, elapsedSeconds, isDesktopRuntime, remainingSeconds, sessionStartedAt, sessionTargetSeconds, statusMessage, timerChoice, timerDurationSeconds, timerRunning]);

  useEffect(() => {
    if (!chatNotificationsEnabled) return;
    const supported = typeof Notification !== "undefined";
    const blocker = chatNotificationsToggleBlocker({
      dndEnabled,
      supported,
      permission: supported ? Notification.permission : "default",
    });
    if (!blocker) return;
    setChatNotificationsEnabled(false);
    window.localStorage.setItem(chatNotificationsKey, "false");
  }, [chatNotificationsEnabled, dndEnabled]);

  useEffect(() => {
    if (!identity || snapshot === undefined) return;
    const recovery = roomRecoveryState({
      hasSnapshot: snapshot !== null,
      hasCurrentMember: Boolean(currentMember),
    });
    if (recovery === "ready") {
      roomRecoveryKeyRef.current = "";
      setRoomRecoveryMessage("");
      return;
    }
    const recoveryKey = `${identity.roomId}:${identity.memberId}:${recovery}`;
    if (roomRecoveryKeyRef.current === recoveryKey) return;
    roomRecoveryKeyRef.current = recoveryKey;
    if (recovery === "removed") {
      setRoomRecoveryMessage("");
      void openMyRoom("Returned to your room");
      showNotice(removedByAdminMessage, "error");
      return;
    }
    void recoverRoomConnection("Room unavailable");
  }, [currentMember, identity, snapshot]);

  useEffect(() => {
    if (!identity || !currentMember) return;
    setProfileName(memberName(currentMember, profiles));
    const currentAvatarPack = memberAvatarPack(currentMember, profiles);
    if (pendingAvatarPack && currentAvatarPack === pendingAvatarPack) {
      setPendingAvatarPack(null);
      setAvatarPack(currentAvatarPack);
      return;
    }
    setAvatarPack(pendingAvatarPack ?? currentAvatarPack);
  }, [currentMember, identity, pendingAvatarPack, profiles]);

  useEffect(() => {
    if (isAuthenticated || !identity || !currentMember || currentMember.profileId) return;
    if (legacyGuestRenameAttemptedRef.current) return;
    const needsRepair = isLegacyDefaultDisplayName(identity.displayName) || isLegacyDefaultDisplayName(currentMember.guestName);
    if (!needsRepair) return;

    legacyGuestRenameAttemptedRef.current = true;
    const nextName = randomGuestDisplayName();
    setDisplayName(nextName);
    setProfileName(nextName);

    void updateMemberSettings({
      roomId: identity.roomId,
      memberId: identity.memberId,
      displayName: nextName,
      avatarPack,
    }).then((result) => {
      const nextIdentity = { ...identity, displayName: result.displayName };
      setIdentity(nextIdentity);
      setDisplayName(result.displayName);
      setProfileName(result.displayName);
      saveIdentity(nextIdentity);
      showNotice("Starter name refreshed. Change it anytime from Profile.", "success");
    }).catch(() => {
      legacyGuestRenameAttemptedRef.current = false;
    });
  }, [avatarPack, currentMember, identity, isAuthenticated, updateMemberSettings]);

  useEffect(() => {
    if (!selectedMemberId && currentMember) {
      setSelectedMemberId(currentMember._id);
    }
  }, [currentMember, selectedMemberId]);

  useEffect(() => {
    if (!identity || localPosition || !currentPresence) return;
    setLocalPosition(memberPosition(currentPresence, members.findIndex((member) => member._id === identity.memberId)));
  }, [currentPresence, identity, localPosition, members]);

  useEffect(() => {
    if (!notes) return;
    const openIds = new Set(openNoteIds);
    setNoteDrafts((current) => {
      let next = current;
      for (const note of notes) {
        const key = note._id;
        const sync = noteDraftSyncRef.current[key];
        if (!openIds.has(key) || sync?.bodyDirty || current[key] === note.body) continue;
        if (next === current) next = { ...current };
        next[key] = note.body;
      }
      return next;
    });
    setNoteTitleDrafts((current) => {
      let next = current;
      for (const note of notes) {
        const key = note._id;
        const sync = noteDraftSyncRef.current[key];
        const serverTitle = note.title ?? ((note.visibility ?? "personal") === "personal" ? "Private note" : "Room note");
        if (!openIds.has(key) || sync?.titleDirty || current[key] === serverTitle) continue;
        if (next === current) next = { ...current };
        next[key] = serverTitle;
      }
      return next;
    });
  }, [notes, openNoteIds]);

  useEffect(() => {
    if (!notes || !currentMember || openNoteIds.length === 0) return;
    const inaccessibleIds = inaccessibleOpenRoomNoteIds(openNoteIds, notes, currentMember._id);
    if (inaccessibleIds.length === 0) return;
    const inaccessibleSet = new Set(inaccessibleIds);
    for (const noteId of inaccessibleIds) {
      for (const timerKey of [`${noteId}:body`, `${noteId}:title`]) {
        if (noteSaveTimersRef.current[timerKey]) {
          window.clearTimeout(noteSaveTimersRef.current[timerKey]);
          delete noteSaveTimersRef.current[timerKey];
        }
      }
      delete noteDraftSyncRef.current[noteId];
    }
    setOpenNoteIds((current) => current.filter((noteId) => !inaccessibleSet.has(noteId)));
    setNoteDrafts((current) => {
      const next = { ...current };
      inaccessibleIds.forEach((noteId) => delete next[noteId]);
      return next;
    });
    setNoteTitleDrafts((current) => {
      const next = { ...current };
      inaccessibleIds.forEach((noteId) => delete next[noteId]);
      return next;
    });
    setNoteWindows((current) => {
      const next = { ...current };
      inaccessibleIds.forEach((noteId) => delete next[noteId]);
      return next;
    });
    showNotice(inaccessibleIds.length === 1 ? "Note is no longer available" : "Some notes are no longer available", "close");
  }, [currentMember, notes, openNoteIds]);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    if (timerRunning || timerChoice !== "countdown") return;
    if (remainingSeconds <= 0) setRemainingSeconds(timerDurationSeconds);
    if (sessionTargetSeconds <= 0) setSessionTargetSeconds(timerDurationSeconds);
  }, [remainingSeconds, sessionTargetSeconds, timerChoice, timerDurationSeconds, timerRunning]);

  const sharePresence = useCallback(
    async (running = timerRunning, timerPatch: PresenceTimerPatch = {}) => {
      if (!identity) return;
      const timerFields = timerChoice !== "status" ? presenceTimerPatchFor(running) : {};
      const nextMode = running || !activityRequiresRunningSession(activityMode) ? activityMode : "idle";
      const args = {
        roomId: identity.roomId,
        memberId: identity.memberId,
        status: statusForMode(nextMode, running),
        mode: nextMode,
        timerRunning: running && timerChoice !== "status",
        clientSessionId: clientSessionIdRef.current,
        statusMessage: statusMessage.trim().slice(0, 96),
        audioActive: ambienceAudioActive,
        ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
        ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
        ...timerFields,
        ...timerPatch,
      };
      await setPresence(args);
    },
    [activityMode, ambienceAudioActive, ambienceAudioKind, elapsedSeconds, identity, remainingSeconds, sessionStartedAt, sessionTargetSeconds, setPresence, statusMessage, timerChoice, timerDurationSeconds, timerRunning],
  );

  useEffect(() => {
    if (timerRunning || !activityRequiresRunningSession(activityMode)) return;
    setActivityMode("idle");
    if (!identity || !currentMember) return;
    void setPresence({
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: "online",
      mode: "idle",
      timerRunning: false,
      clientSessionId: clientSessionIdRef.current,
      statusMessage: statusMessage.trim().slice(0, 96),
      audioActive: ambienceAudioActive,
      ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
      ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
      ...presenceTimerPatchFor(false),
    });
  }, [activityMode, ambienceAudioActive, ambienceAudioKind, currentMember, identity, setPresence, statusMessage, timerChoice, timerRunning]);

  useEffect(() => {
    if (statusShareTimerRef.current !== null) {
      window.clearTimeout(statusShareTimerRef.current);
      statusShareTimerRef.current = null;
    }
    if (!identity || !currentMember || !timerRunning || timerChoice === "status") return;
    const cleanStatus = statusMessage.trim().slice(0, 96);
    const statusKey = `${identity.roomId}:${identity.memberId}:${cleanStatus}`;
    if (lastAutoSharedStatusRef.current === statusKey) return;
    statusShareTimerRef.current = window.setTimeout(() => {
      statusShareTimerRef.current = null;
      lastAutoSharedStatusRef.current = statusKey;
      void sharePresence(true, { statusMessage: cleanStatus });
    }, 1800);
    return () => {
      if (statusShareTimerRef.current !== null) {
        window.clearTimeout(statusShareTimerRef.current);
        statusShareTimerRef.current = null;
      }
    };
  }, [currentMember, identity, sharePresence, statusMessage, timerChoice, timerRunning]);

  useEffect(() => {
    if (!identity) return;
    if (timerRunning) {
      persistActiveSessionDraft(now);
      clearInactivePresenceDraft();
    } else {
      clearActiveSessionDraft();
      persistInactivePresenceDraft(now);
    }
  }, [activityMode, elapsedSeconds, identity, now, remainingSeconds, sessionStartedAt, sessionTargetSeconds, statusMessage, timerChoice, timerDurationSeconds, timerRunning]);

  useEffect(() => {
    if (!identity) return;
    const heartbeat = window.setInterval(() => {
      void sharePresence();
    }, 20000);
    return () => window.clearInterval(heartbeat);
  }, [identity, sharePresence]);

  useEffect(() => {
    if (!identity || !currentMember) return;
    const reconnectKey = `${identity.roomId}:${identity.memberId}:${clientSessionIdRef.current}`;
    if (lastReconnectKeyRef.current === reconnectKey) return;
    lastReconnectKeyRef.current = reconnectKey;
    awayMarkedRef.current = false;
    void sharePresence();
  }, [currentMember, identity, sharePresence]);

  useEffect(() => {
    if (!identity) return;
    const sweep = window.setInterval(() => {
      void sweepInactiveRooms();
    }, 10000);
    return () => window.clearInterval(sweep);
  }, [identity, sweepInactiveRooms]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia("(max-width: 767px)").matches) return;
    setBottomPanelExpanded(false);
  }, []);

  useEffect(() => {
    if (!identity) return;
    function markInteraction() {
      lastInteractionRef.current = Date.now();
      if (awayMarkedRef.current && !timerRunning) {
        awayMarkedRef.current = false;
        void setPresence({
          roomId: identity!.roomId,
          memberId: identity!.memberId,
          status: "online",
          mode: activityMode,
          timerRunning: false,
          clientSessionId: clientSessionIdRef.current,
          statusMessage: statusMessage.trim().slice(0, 96),
        });
      }
    }
    const checkIdle = window.setInterval(() => {
      if (timerRunning || awayMarkedRef.current || Date.now() - lastInteractionRef.current < 3 * 60 * 1000) return;
      awayMarkedRef.current = true;
      void setPresence({
        roomId: identity.roomId,
        memberId: identity.memberId,
        status: "away",
        mode: "idle",
        timerRunning: false,
        clientSessionId: clientSessionIdRef.current,
        statusMessage: statusMessage.trim().slice(0, 96),
      });
    }, 30000);
    window.addEventListener("pointerdown", markInteraction);
    window.addEventListener("keydown", markInteraction);
    window.addEventListener("touchstart", markInteraction, { passive: true });
    return () => {
      window.clearInterval(checkIdle);
      window.removeEventListener("pointerdown", markInteraction);
      window.removeEventListener("keydown", markInteraction);
      window.removeEventListener("touchstart", markInteraction);
    };
  }, [activityMode, identity, setPresence, statusMessage, timerRunning]);

  useEffect(() => {
    if (!identity) return;
    function markDisconnected(event?: Event) {
      if ("persisted" in (event ?? {}) && (event as PageTransitionEvent).persisted) return;
      if (timerRunning) {
        persistActiveSessionDraft();
      } else {
        persistInactivePresenceDraft();
      }
      sendCurrentSessionBeacon(true);
      void markMemberDisconnected({ roomId: identity!.roomId, memberId: identity!.memberId, clientSessionId: clientSessionIdRef.current });
    }
    function recordHiddenSession() {
      if (document.visibilityState !== "hidden") return;
      if (timerRunning) {
        persistActiveSessionDraft();
      } else {
        persistInactivePresenceDraft();
      }
      sendCurrentSessionBeacon(true);
    }
    document.addEventListener("visibilitychange", recordHiddenSession);
    window.addEventListener("pagehide", markDisconnected);
    window.addEventListener("beforeunload", markDisconnected);
    return () => {
      document.removeEventListener("visibilitychange", recordHiddenSession);
      window.removeEventListener("pagehide", markDisconnected);
      window.removeEventListener("beforeunload", markDisconnected);
    };
  }, [activityMode, currentDailyResetAt, elapsedSeconds, identity, markMemberDisconnected, remainingSeconds, sessionStartedAt, sessionTargetSeconds, statusMessage, timerChoice, timerDurationSeconds, timerRunning]);

  const syncPosition = useCallback((nextPosition: RoomPosition, options: { force?: boolean } = {}) => {
    if (!identity) return;
    const position = clampPosition(nextPosition);
    setLocalPosition(position);
    const nowMs = Date.now();
    if (!options.force && nowMs - lastPositionSyncRef.current < 120) return;
    lastPositionSyncRef.current = nowMs;
    void updatePosition({
      roomId: identity.roomId,
      memberId: identity.memberId,
      positionX: position.x,
      positionY: position.y,
    });
  }, [identity, updatePosition]);

  useEffect(() => {
    if (!timerRunning || timerChoice !== "countdown") {
      timerFinishHandledRef.current = false;
      return;
    }
    if (visibleRemainingSeconds > 0 || timerFinishHandledRef.current) return;
    timerFinishHandledRef.current = true;
    const endedAt = Date.now();
    const duration = sessionTargetSeconds || timerDurationSeconds;
    pausedSessionRef.current = null;
    setRemainingSeconds(0);
    setTimerRunning(false);
    if (activityRequiresRunningSession(activityMode)) setActivityMode("idle");
    setStatusMessage("");
    setSessionStartedAt(null);
    setSessionTargetSeconds(timerDurationSeconds);
    playSound("timerDone", { force: true });
    void recordCurrentSession(duration, false, endedAt);
    currentSessionRecordIdRef.current = null;
    clearActiveSessionDraft();
    void sharePresence(false, { timerStartedAt: 0, timerDurationSeconds: 0, statusMessage: "", focusLabel: "" });
    showNotice(savedSessionCopy(duration), null);
  }, [activityMode, sessionTargetSeconds, sharePresence, timerChoice, timerDurationSeconds, timerRunning, visibleRemainingSeconds]);

  useEffect(() => {
    if (!identity || dragging) return;
    const activeIdentity = identity;
    let frame = 0;
    let lastFrame = performance.now();
    function fall(timestamp: number) {
      const delta = Math.min(32, timestamp - lastFrame);
      lastFrame = timestamp;
      setLocalPosition((current) => {
        if (!current || current.y <= 0) return current;
        const next = clampPosition({ ...current, y: Math.max(0, current.y - delta * avatarGravityUnitsPerMs) });
        const nowMs = Date.now();
        if (next.y <= 0 || nowMs - lastPositionSyncRef.current > 180) {
          lastPositionSyncRef.current = nowMs;
          void updatePosition({
            roomId: activeIdentity.roomId,
            memberId: activeIdentity.memberId,
            positionX: next.x,
            positionY: next.y,
          });
        }
        return next;
      });
      frame = window.requestAnimationFrame(fall);
    }
    frame = window.requestAnimationFrame(fall);
    return () => window.cancelAnimationFrame(frame);
  }, [dragging, identity, updatePosition]);

  useEffect(() => {
    if (!identity || timerRunning) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
      event.preventDefault();
      const base = localPosition ?? memberPosition(currentPresence, 0);
      void syncPosition({ ...base, x: base.x + (event.key === "ArrowLeft" ? -4 : 4) });
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentPresence, identity, localPosition, syncPosition, timerRunning]);

  useEffect(() => {
    if (!notes || notesDirty) return;
    const personal = notes.find((note) => (note.visibility ?? "personal") === "personal");
    const room = notes.find((note) => note.visibility === "room");
    setPersonalNoteBody(personal?.body ?? "");
    setRoomNoteBody(room?.body ?? "");
  }, [notes, notesDirty]);

  useEffect(() => {
    return () => {
      Object.values(noteSaveTimersRef.current).forEach((timer) => window.clearTimeout(timer));
      if (statusShareTimerRef.current !== null) {
        window.clearTimeout(statusShareTimerRef.current);
      }
      if (dragAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(dragAnimationFrameRef.current);
      }
      if (statsHideTimerRef.current !== null) {
        window.clearTimeout(statsHideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const activeRoomId = identity?.roomId ?? null;
    if (chatNotificationRoomRef.current !== activeRoomId) {
      chatNotificationRoomRef.current = activeRoomId;
      chatMessageBoundaryRef.current = null;
      previousMessageCountRef.current = 0;
      chatLastScrollTopRef.current = null;
      chatWasAtBottomRef.current = true;
      setUnreadChats(0);
      setChatAwayFromBottom(false);
    }
    const previousCount = previousMessageCountRef.current;
    const nextCount = messages.length;
    const wasAtBottomBeforeMessages = chatWasAtBottomRef.current;
    const delta = chatNotificationDelta({
      messages: messages.map((message) => ({
        id: message._id,
        createdAt: message.createdAt,
        kind: message.kind,
        authorMemberId: messageMemberId(message, members) ?? null,
        source: message,
      })),
      previousBoundary: chatMessageBoundaryRef.current,
      currentMemberId: identity?.memberId,
    });
    const newestOtherMessage = delta.newOtherMessages.at(-1)?.source;
    const newOtherMessageCount = delta.newOtherMessages.length;
    const hasNewMessages = nextCount > previousCount || delta.newMessages.length > 0;
    previousMessageCountRef.current = nextCount;
    chatMessageBoundaryRef.current = delta.nextBoundary;
    if (!hasNewMessages) return;
    if (!dndEnabled && newestOtherMessage) {
      const pageIsActive = typeof document !== "undefined" && document.visibilityState === "visible" && document.hasFocus();
      const shouldSurface = !pageIsActive || !chatPanelOpen;
      if (shouldSurface) playSound("message");
      if (chatNotificationsEnabled && shouldSurface && typeof Notification !== "undefined" && Notification.permission === "granted") {
        const author = messageAuthorName(newestOtherMessage, profiles);
        const payload = chatNotificationPayload(author, snapshot?.room.name, newestOtherMessage.body);
        try {
          new Notification(payload.title, {
            body: payload.body,
            tag: `grupstudy-${identity?.roomId}-${newestOtherMessage._id}`,
            silent: false,
          });
        } catch {
          setChatNotificationsEnabled(false);
          window.localStorage.setItem(chatNotificationsKey, "false");
        }
      }
    }
    window.requestAnimationFrame(() => {
      const container = chatScrollRef.current;
      if (!container) {
        if (newOtherMessageCount > 0) setUnreadChats((count) => count + newOtherMessageCount);
        return;
      }
      if (shouldAutoScrollChat({ wasAtBottom: wasAtBottomBeforeMessages, previousCount })) {
        container.scrollTop = container.scrollHeight;
        chatLastScrollTopRef.current = container.scrollTop;
        setChatAwayFromBottom(false);
        setUnreadChats(0);
      } else if (newOtherMessageCount > 0) {
        setUnreadChats((count) => count + newOtherMessageCount);
        setChatAwayFromBottom(true);
      }
    });
  }, [chatNotificationsEnabled, chatPanelOpen, dndEnabled, identity?.memberId, identity?.roomId, members, messages, messages.length, profiles, snapshot?.room.name]);

  useEffect(() => {
    const chatOpen = Boolean(
      identity &&
        ((rightPanelExpanded && rightPanelSurface === "chat") || (mobilePanelExpanded && mobilePanelTab === "chat")),
    );
    if (!chatOpen) return;
    window.requestAnimationFrame(() => {
      const container = chatScrollRef.current;
      if (!container) return;
      const savedScrollTop = chatLastScrollTopRef.current;
      const restoreMode = chatScrollRestoreMode({
        chatOpen,
        wasAtBottom: chatWasAtBottomRef.current,
        savedScrollTop,
      });
      if (restoreMode === "bottom") {
        container.scrollTop = container.scrollHeight;
      } else if (restoreMode === "preserve" && savedScrollTop !== null) {
        container.scrollTop = savedScrollTop;
      }
      chatLastScrollTopRef.current = container.scrollTop;
      const atBottom = isChatAtBottom(container);
      chatWasAtBottomRef.current = atBottom;
      setChatAwayFromBottom(!atBottom);
      if (atBottom) setUnreadChats(0);
    });
  }, [identity, messages.length, mobilePanelExpanded, mobilePanelTab, rightPanelExpanded, rightPanelSurface]);

  function updateChatScrollState() {
    const container = chatScrollRef.current;
    if (!container) return;
    chatLastScrollTopRef.current = container.scrollTop;
    const atBottom = isChatAtBottom(container);
    chatWasAtBottomRef.current = atBottom;
    setChatAwayFromBottom(!atBottom);
    if (atBottom) {
      setUnreadChats(0);
    }
  }

  function scrollChatToBottom() {
    const container = chatScrollRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    chatLastScrollTopRef.current = container.scrollHeight;
    chatWasAtBottomRef.current = true;
    setChatAwayFromBottom(false);
    setUnreadChats(0);
  }

  function resetRoomUiState() {
    roomRecoveryKeyRef.current = "";
    setSelectedMemberId(null);
    setDetailMemberId(null);
    setOpenNoteIds([]);
    setUnreadChats(0);
    setChatAwayFromBottom(false);
  }

  function identityFromRoomResult(
    result: {
      roomId: Id<"rooms">;
      memberId: Id<"roomMembers">;
      inviteCode?: string;
      profileId?: Id<"profiles">;
      homeRoomId?: Id<"rooms">;
      homeInviteCode?: string;
    },
    name: string,
  ): ClientIdentity {
    return {
      displayName: name,
      roomId: result.roomId,
      memberId: result.memberId,
      inviteCode: result.inviteCode ?? "",
      ...(result.profileId ? { profileId: result.profileId } : {}),
      ...(result.homeRoomId ? { homeRoomId: result.homeRoomId } : {}),
      ...(result.homeInviteCode ? { homeInviteCode: result.homeInviteCode } : {}),
    };
  }

  async function openMyRoom(reason?: string, preferredName?: string) {
    const cleanName = resolveSelfDisplayName([preferredName, profileName, displayName, accountEntryName]);
    setBusy("home");
    try {
      const result = await ensureMyRoom({ displayName: cleanName });
      const nextIdentity = identityFromRoomResult(result, cleanName);
      resetRoomUiState();
      saveIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setDisplayName(cleanName);
      setProfileName(cleanName);
      setInviteCode("");
      setJoinMode("create");
      setNewRoomJoinState("open");
      replace("/");
      await setPresence({
        roomId: nextIdentity.roomId,
        memberId: nextIdentity.memberId,
        status: statusForMode(activityMode, timerRunning),
        mode: activityMode,
        timerRunning: timerRunning && timerChoice !== "status",
        clientSessionId: clientSessionIdRef.current,
        statusMessage: statusMessage.trim().slice(0, 96),
        audioActive: ambienceAudioActive,
        ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
        ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
        ...presenceTimerPatchFor(timerRunning && timerChoice !== "status"),
      });
      if (reason) showNotice(reason, "success");
      return nextIdentity;
    } catch (error) {
      if (isProbablyNetworkError(error)) {
        const nextIdentity = createLocalIdentity(cleanName, clientSessionIdRef.current);
        resetRoomUiState();
        saveIdentity(nextIdentity);
        setIdentity(nextIdentity);
        setDisplayName(cleanName);
        setProfileName(cleanName);
        setInviteCode("");
        setJoinMode("create");
        setOfflineMode(true);
        replace("/");
        showNotice("Offline room opened", "toggle");
        return nextIdentity;
      }
      showNotice(noticeFromError(error, "Could not open your room"), "error");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function submitGuestNamePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = sanitizeDisplayName(profileName || displayName);
    if (!cleanName) {
      showNotice("Name cannot be empty", "error");
      return;
    }
    setDisplayName(cleanName);
    setProfileName(cleanName);
    setGuestNamePromptOpen(false);
    defaultRoomOpenAttemptRef.current = true;
    await openMyRoom(undefined, cleanName);
  }

  async function recoverRoomConnection(reason: string) {
    const currentIdentity = identity;
    if (!currentIdentity) return;
    setRoomRecoveryMessage(`${reason}. Reconnecting...`);
    try {
      const result = await joinByInvite({
        inviteCode: currentIdentity.inviteCode,
        displayName: currentIdentity.displayName,
        previousMemberId: currentIdentity.memberId,
      });
      if ("ok" in result && !result.ok) {
        throw new Error(result.message ?? "Could not rejoin room");
      }
      if (!result.roomId || !result.memberId) {
        throw new Error("Could not rejoin room");
      }
      const nextIdentity = identityFromRoomResult(
        {
          roomId: result.roomId,
          memberId: result.memberId,
          inviteCode: result.inviteCode ?? currentIdentity.inviteCode,
          profileId: result.profileId,
          homeRoomId: result.homeRoomId,
          homeInviteCode: result.homeInviteCode,
        },
        currentIdentity.displayName,
      );
      saveIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setSelectedMemberId(nextIdentity.memberId);
      setRoomRecoveryMessage("");
      replace("/");
      await setPresence({
        roomId: nextIdentity.roomId,
        memberId: nextIdentity.memberId,
        status: statusForMode(activityMode, timerRunning),
        mode: activityMode,
        timerRunning: timerRunning && timerChoice !== "status",
        clientSessionId: clientSessionIdRef.current,
        statusMessage: statusMessage.trim().slice(0, 96),
        audioActive: ambienceAudioActive,
        ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
        ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
        ...presenceTimerPatchFor(timerRunning && timerChoice !== "status"),
      });
      showNotice("Reconnected to room", "success");
    } catch (error) {
      setRoomRecoveryMessage("");
      resetRoomUiState();
      await openMyRoom();
      setNewRoomJoinState("open");
      setTimerRunning(false);
      replace("/");
      showNotice(`${noticeFromError(error, "Network issue. Room left.")} Back in your room.`, "error");
    }
  }

  async function enterRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = (displayName.trim() || accountEntryName.trim()).slice(0, 32);
    if (!cleanName) return;
    const shouldJoinRoom = entryFormMode === "join";
    const inviteToken = inviteTokenFromInput(liveInviteCode);

    setBusy(shouldJoinRoom ? "join" : "home");
    try {
      const previousIdentity = loadIdentity();
      const result = await (shouldJoinRoom
        ? joinByInvite({
            inviteCode: inviteToken,
            displayName: cleanName,
            ...(previousIdentity?.inviteCode === inviteToken || previousIdentity?.roomId === inviteToken
              ? { previousMemberId: previousIdentity.memberId }
              : {}),
          })
        : ensureMyRoom({
            displayName: cleanName,
          }));
      if ("ok" in result && !result.ok) {
        if ("authRequired" in result && result.authRequired) {
          setAuthOpen(true);
          setAuthFlow("signIn");
        }
        if ("waitlisted" in result && result.waitlisted) {
          setJoinWaitMessage(result.message ?? "Request sent.");
        }
        showNotice(result.message ?? "Could not open room", "error");
        return;
      }
      if (!result.roomId || !result.memberId) {
        showNotice("Could not open room", "error");
        return;
      }
      const nextIdentity = identityFromRoomResult(
        {
          roomId: result.roomId,
          memberId: result.memberId,
          inviteCode: result.inviteCode ?? "",
          profileId: result.profileId,
          homeRoomId: "homeRoomId" in result ? result.homeRoomId : undefined,
          homeInviteCode: "homeInviteCode" in result ? result.homeInviteCode : undefined,
        },
        cleanName,
      );
      saveIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setJoinWaitMessage("");
      replace(shouldJoinRoom ? `/?invite=${inviteToken}` : "/");
      await setPresence({
        roomId: nextIdentity.roomId,
        memberId: nextIdentity.memberId,
        status: "online",
        mode: "idle",
        timerRunning: false,
        clientSessionId: clientSessionIdRef.current,
      });
    } catch (error) {
      if (!shouldJoinRoom && isProbablyNetworkError(error)) {
        const nextIdentity = createLocalIdentity(cleanName, clientSessionIdRef.current);
        resetRoomUiState();
        saveIdentity(nextIdentity);
        setIdentity(nextIdentity);
        setDisplayName(cleanName);
        setProfileName(cleanName);
        setOfflineMode(true);
        replace("/");
        showNotice("Offline room opened", "toggle");
        return;
      }
      const message = noticeFromError(error, "Could not open room");
      if (shouldJoinRoom) setJoinWaitMessage(message);
      showNotice(message, "error");
    } finally {
      setBusy("");
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    const formData = new FormData(event.currentTarget);
    const email = normalizeAuthEmail(formData.get("email"));
    const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
    const confirmPassword = typeof formData.get("confirmPassword") === "string" ? String(formData.get("confirmPassword")) : "";
    if (!validateAuthEmail(email)) {
      playSound("error");
      setAuthError("Use a real email address you can verify.");
      return;
    }
    if (authFlow === "signUp" || authFlow === "resetVerification") {
      const passwordError = passwordValidationMessage(password);
      if (passwordError) {
        playSound("error");
        setAuthError(passwordError);
        return;
      }
      if (password !== confirmPassword) {
        playSound("error");
        setAuthError("Enter the same password twice.");
        return;
      }
    }
    setAuthSubmitting(true);
    try {
      const result = authFlow === "reset"
        ? await signIn("password", { email, flow: "reset", redirectTo: "/?authFlow=reset" })
        : authFlow === "resetVerification"
          ? await signIn("password", { email, code: routeAuthCode, newPassword: password, flow: "reset-verification" })
          : await signIn("password", { email, password, flow: authFlow, redirectTo: "/" });
      if (!result.signingIn) {
        showNotice(authFlow === "reset" ? "Check your email for a reset link" : "Check your email to finish signing in", "success");
        if (authFlow === "reset") setAuthFlow("signIn");
        return;
      }
      if (authFlow === "resetVerification") {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("code");
        params.delete("email");
        params.delete("authFlow");
        const nextQuery = params.toString();
        replace(nextQuery ? `/?${nextQuery}` : "/");
      }
      setAuthOpen(false);
      setAccountOpen(false);
      previousAuthStateRef.current = true;
      showNotice("Account connected", "success");
    } catch (error) {
      playSound("error");
      setAuthError(noticeFromError(error, "Could not sign in"));
    } finally {
      setAuthSubmitting(false);
    }
  }

  function toggleAuthFlow() {
    playSound("toggle");
    setAuthError("");
    setAuthFlow((value) => (value === "signIn" ? "signUp" : "signIn"));
  }

  function toggleAccount() {
    if (authLoading) return;
    setNotificationsOpen(false);
    setAuthOpen(false);
    playSound(accountOpen ? "close" : "open");
    setAccountOpen((value) => !value);
  }

  async function signOutOfAccount() {
    setAccountOpen(false);
    await signOut();
    showNotice("Signed out");
  }

  function currentStopwatchSeconds(at = Date.now()) {
    return stopwatchElapsedSeconds({
      baseSeconds: elapsedSeconds,
      startedAt: sessionStartedAt,
      now: at,
      running: timerRunning && timerChoice === "stopwatch",
    });
  }

  function currentCountdownSeconds(at = Date.now()) {
    return countdownRemainingSeconds({
      durationSeconds: sessionTargetSeconds || timerDurationSeconds,
      fallbackRemainingSeconds: remainingSeconds,
      startedAt: sessionStartedAt,
      now: at,
      running: timerRunning && timerChoice === "countdown",
    });
  }

  function ensureCurrentSessionRecordId(startedAt = sessionStartedAt ?? Date.now()) {
    if (!currentSessionRecordIdRef.current) {
      currentSessionRecordIdRef.current = `${clientSessionIdRef.current || "session"}:${startedAt}`;
    }
    return currentSessionRecordIdRef.current;
  }

  function activeSessionDraft(at = Date.now()): ActiveSessionDraft | null {
    if (!identity || !sessionStartedAt || timerChoice === "status") return null;
    return {
      version: 1,
      roomId: identity.roomId,
      memberId: identity.memberId,
      ...(identity.profileId ? { profileId: identity.profileId } : {}),
      activityMode,
      trackingMode: timerChoice,
      timerDurationSeconds,
      remainingSeconds: currentCountdownSeconds(at),
      elapsedSeconds: timerChoice === "stopwatch" ? elapsedSeconds : 0,
      sessionStartedAt,
      sessionTargetSeconds: sessionTargetSeconds || timerDurationSeconds,
      statusMessage: statusMessage.trim().slice(0, 96),
      clientRecordId: ensureCurrentSessionRecordId(sessionStartedAt),
      savedAt: at,
    };
  }

  function inactivePresenceDraft(at = Date.now()): InactivePresenceDraft | null {
    if (!identity || timerRunning) return null;
    return {
      version: 1,
      roomId: identity.roomId,
      memberId: identity.memberId,
      ...(identity.profileId ? { profileId: identity.profileId } : {}),
      activityMode,
      timerChoice,
      timerDurationSeconds,
      remainingSeconds,
      elapsedSeconds,
      sessionTargetSeconds,
      statusMessage: statusMessage.trim().slice(0, 96),
      pausedActivityMode: pausedSessionRef.current?.activityMode,
      pausedStatusMessage: pausedSessionRef.current?.statusMessage,
      savedAt: at,
    };
  }

  function persistActiveSessionDraft(at = Date.now()) {
    const draft = activeSessionDraft(at);
    if (draft) saveActiveSessionDraft(draft);
    return draft;
  }

  function persistInactivePresenceDraft(at = Date.now()) {
    const draft = inactivePresenceDraft(at);
    if (draft) saveInactivePresenceDraft(draft);
    return draft;
  }

  function focusSessionFromDraft(draft: ActiveSessionDraft, interrupted = true) {
    const endedAt = draft.savedAt;
    const rawDurationSeconds = draft.trackingMode === "stopwatch"
      ? draft.elapsedSeconds + Math.max(0, Math.floor((endedAt - draft.sessionStartedAt) / 1000))
      : Math.max(0, (draft.sessionTargetSeconds || draft.timerDurationSeconds) - Math.max(0, draft.remainingSeconds));
    const durationSeconds = Math.max(0, Math.floor(rawDurationSeconds));
    if (durationSeconds <= 0) return null;
    return {
      roomId: draft.roomId as Id<"rooms">,
      memberId: draft.memberId as Id<"roomMembers">,
      mode: draft.activityMode,
      trackingMode: draft.trackingMode,
      durationSeconds,
      startedAt: draft.sessionStartedAt,
      endedAt,
      interrupted,
      clientRecordId: draft.clientRecordId,
      ...(draft.statusMessage.trim() ? { label: draft.statusMessage.trim().slice(0, 96) } : {}),
    };
  }

  function currentProductiveSession(at = Date.now(), interrupted = true) {
    if (!identity || !sessionStartedAt || timerChoice === "status") return null;
    const durationSeconds = timerChoice === "stopwatch"
      ? currentStopwatchSeconds(at)
      : Math.max(0, (sessionTargetSeconds || timerDurationSeconds) - currentCountdownSeconds(at));
    if (durationSeconds <= 0) return null;
    const recordedStartedAt = currentDailyResetAt && sessionStartedAt < currentDailyResetAt ? currentDailyResetAt : sessionStartedAt;
    const recordedDurationSeconds = Math.max(0, Math.min(durationSeconds, Math.floor((at - recordedStartedAt) / 1000)));
    if (recordedDurationSeconds <= 0) return null;
    return {
      roomId: identity.roomId,
      memberId: identity.memberId,
      mode: activityMode,
      trackingMode: timerChoice === "stopwatch" ? "stopwatch" : "countdown",
      durationSeconds: recordedDurationSeconds,
      startedAt: recordedStartedAt,
      endedAt: at,
      interrupted,
      clientRecordId: ensureCurrentSessionRecordId(sessionStartedAt),
      clientSessionId: clientSessionIdRef.current,
      ...(statusMessage.trim() ? { label: statusMessage.trim().slice(0, 96) } : {}),
    };
  }

  function sendCurrentSessionBeacon(interrupted = true) {
    if (!convexSiteUrl || typeof navigator === "undefined" || !navigator.sendBeacon) return false;
    const session = currentProductiveSession(Date.now(), interrupted);
    if (!session) return false;
    return navigator.sendBeacon(`${convexSiteUrl}/record-focus-session`, new Blob([JSON.stringify(session)], { type: "text/plain" }));
  }

  async function startPersonalTimer() {
    const startedAt = Date.now();
    const resumedSession = restorePausedSessionState({
      activityMode,
      statusMessage,
      pausedActivityMode: pausedSessionRef.current?.activityMode,
      pausedStatusMessage: pausedSessionRef.current?.statusMessage,
    });
    const nextActivityMode = resumedSession.activityMode as ActivityMode;
    const nextStatusMessage = resumedSession.statusMessage.slice(0, 96);
    timerFinishHandledRef.current = false;
    const baseElapsed = timerChoice === "stopwatch" ? currentStopwatchSeconds(startedAt) : elapsedSeconds;
    const duration = timerChoice === "countdown" ? (currentCountdownSeconds(startedAt) > 0 ? currentCountdownSeconds(startedAt) : timerDurationSeconds) : 0;
    if (timerChoice === "stopwatch") setElapsedSeconds(baseElapsed);
    if (timerChoice === "countdown" && remainingSeconds <= 0) setRemainingSeconds(duration);
    if (nextActivityMode !== activityMode) setActivityMode(nextActivityMode);
    if (nextStatusMessage !== statusMessage) setStatusMessage(nextStatusMessage);
    setSessionStartedAt(startedAt);
    setSessionTargetSeconds(timerChoice === "stopwatch" ? baseElapsed : duration);
    setTimerRunning(true);
    const clientRecordId = ensureCurrentSessionRecordId(startedAt);
    if (identity && timerChoice !== "status") {
      saveActiveSessionDraft({
        version: 1,
        roomId: identity.roomId,
        memberId: identity.memberId,
        ...(identity.profileId ? { profileId: identity.profileId } : {}),
        activityMode: nextActivityMode,
        trackingMode: timerChoice,
        timerDurationSeconds,
        remainingSeconds: timerChoice === "countdown" ? duration : remainingSeconds,
        elapsedSeconds: timerChoice === "stopwatch" ? baseElapsed : 0,
        sessionStartedAt: startedAt,
        sessionTargetSeconds: timerChoice === "stopwatch" ? baseElapsed : duration,
        statusMessage: nextStatusMessage,
        clientRecordId,
        savedAt: startedAt,
      });
    }
    pausedSessionRef.current = null;
    if (identity) {
      await setPresence({
        roomId: identity.roomId,
        memberId: identity.memberId,
        status: statusForMode(nextActivityMode, true),
        mode: nextActivityMode,
        timerRunning: timerChoice !== "status",
        clientSessionId: clientSessionIdRef.current,
        statusMessage: nextStatusMessage,
        audioActive: ambienceAudioActive,
        ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
        ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
        ...(timerChoice === "stopwatch"
          ? { stopwatchStartedAt: startedAt, stopwatchElapsedSeconds: baseElapsed }
          : { timerStartedAt: startedAt, timerDurationSeconds: duration }),
      });
    }
    showNotice(timerChoice === "stopwatch" ? "Stopwatch started" : "Timer started", "success");
  }

  function openTimePicker() {
    if (timerChoice !== "countdown" || timerRunning) return;
    playSound("open");
    const parts = splitDuration(remainingSeconds > 0 ? remainingSeconds : timerDurationSeconds);
    setDraftHours(parts.hours);
    setDraftMinutes(parts.minutes);
    setDraftSeconds(parts.seconds);
    setTimePickerOpen(true);
  }

  function applyTimePicker() {
    const nextDuration = durationFromParts(draftHours, draftMinutes, draftSeconds);
    setTimerDurationSeconds(nextDuration);
    setRemainingSeconds(nextDuration);
    setSessionTargetSeconds(nextDuration);
    setTimePickerOpen(false);
    showNotice("Timer set", "success");
  }

  function applyPresetDuration(minutes: number) {
    const nextDuration = normalizeDurationSeconds(minutes * 60);
    setTimerDurationSeconds(nextDuration);
    setRemainingSeconds(nextDuration);
    setSessionTargetSeconds(nextDuration);
    const parts = splitDuration(nextDuration);
    setDraftHours(parts.hours);
    setDraftMinutes(parts.minutes);
    setDraftSeconds(parts.seconds);
    showNotice(helperCopy.timerSet, "toggle");
  }

  function updateTimePart(setter: (value: number) => void, value: string, max: number) {
    const parsed = Number(value);
    setter(Number.isFinite(parsed) ? Math.max(0, Math.min(max, Math.floor(parsed))) : 0);
  }

  async function recordCurrentSession(durationSeconds: number, interrupted: boolean, endedAt = Date.now()) {
    if (!identity || durationSeconds <= 0) return;
    const startedAt = sessionStartedAt ?? Math.max(0, endedAt - durationSeconds * 1000);
    const recordedStartedAt = currentDailyResetAt && startedAt < currentDailyResetAt ? currentDailyResetAt : startedAt;
    const recordedDurationSeconds = Math.max(0, Math.min(durationSeconds, Math.floor((endedAt - recordedStartedAt) / 1000)));
    if (recordedDurationSeconds <= 0) return;
    await recordFocusSession({
      roomId: identity.roomId,
      memberId: identity.memberId,
      mode: activityMode,
      trackingMode: timerChoice === "stopwatch" ? "stopwatch" : "countdown",
      durationSeconds: recordedDurationSeconds,
      startedAt: recordedStartedAt,
      endedAt,
      interrupted,
      clientRecordId: ensureCurrentSessionRecordId(startedAt),
      ...(statusMessage.trim() ? { label: statusMessage.trim().slice(0, 96) } : {}),
    });
  }

  async function chooseActivity(nextMode: ActivityMode) {
    if (activityRequiresRunningSession(nextMode) && !timerRunning) {
      showNotice("Start a session before choosing that activity", "error");
      return;
    }
    if (nextMode !== activityMode) playSound("toggle");
    setActivityMode(nextMode);
    if (!identity) return;
    const running = timerRunning && timerChoice !== "status";
    await setPresence({
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: statusForMode(nextMode, running),
      mode: nextMode,
      timerRunning: running,
      clientSessionId: clientSessionIdRef.current,
      statusMessage: statusMessage.trim().slice(0, 96),
      audioActive: ambienceAudioActive,
      ...(ambienceAudioKind ? { audioKind: ambienceAudioKind } : {}),
      ...(timerChoice !== "status" ? { trackingMode: timerChoice } : {}),
      ...presenceTimerPatchFor(running),
    });
  }

  function positionFromPointer(event: PointerEvent<HTMLElement>, offset: RoomPosition = { x: 0, y: 0 }) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const floorY = rect.top + rect.height * 0.71;
    return clampPosition({
      x: ((event.clientX - rect.left) / rect.width) * 100 + offset.x,
      y: ((floorY - event.clientY) / rect.height) * 100 + offset.y,
    });
  }

  function avatarElementPixelIsOpaque(element: HTMLElement, clientX: number, clientY: number) {
    const image = element.querySelector("img");
    if (!image) return true;
    const rect = image.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return true;
    }
    if (!image.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0) return true;
    const src = image.currentSrc || image.src;
    let mask = avatarAlphaMasksRef.current.get(src);
    if (!mask) {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return true;
      try {
        context.drawImage(image, 0, 0);
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        mask = { width: canvas.width, height: canvas.height, data: imageData.data };
        avatarAlphaMasksRef.current.set(src, mask);
      } catch {
        return true;
      }
    }
    const x = Math.max(0, Math.min(mask.width - 1, Math.floor(((clientX - rect.left) / rect.width) * mask.width)));
    const y = Math.max(0, Math.min(mask.height - 1, Math.floor(((clientY - rect.top) / rect.height) * mask.height)));
    return mask.data[(y * mask.width + x) * 4 + 3] > 24;
  }

  function avatarPixelIsOpaque(event: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>) {
    return avatarElementPixelIsOpaque(event.currentTarget, event.clientX, event.clientY);
  }

  function syncAvatarPointerHitTesting(clientX: number, clientY: number) {
    const targets = stageRef.current?.querySelectorAll<HTMLElement>("[data-avatar-hit-target]");
    if (!targets) return;
    for (const target of targets) {
      const root = target.closest<HTMLElement>("[data-avatar-hit-root]") ?? target;
      const transparent = !avatarDraggingRef.current && !avatarElementPixelIsOpaque(target, clientX, clientY);
      root.style.pointerEvents = transparent ? "none" : "";
      if (transparent) {
        const memberId = target.dataset.avatarMemberId as Id<"roomMembers"> | undefined;
        if (memberId) hideStatsCard(memberId);
      }
    }
  }

  function resetAvatarPointerHitTesting() {
    stageRef.current
      ?.querySelectorAll<HTMLElement>("[data-avatar-hit-root]")
      .forEach((target) => {
        target.style.pointerEvents = "";
      });
  }

  function forwardTransparentAvatarEvent(event: AvatarForwardableEvent) {
    if (avatarDraggingRef.current || avatarPixelIsOpaque(event)) return false;
    const root = event.currentTarget.closest("[data-avatar-hit-root]") ?? event.currentTarget;
    const target = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find((element): element is HTMLElement => element instanceof HTMLElement && !root.contains(element));
    event.preventDefault();
    event.stopPropagation();
    if (!target) return true;

    const mouseInit = {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: event.clientX,
      clientY: event.clientY,
      screenX: event.screenX,
      screenY: event.screenY,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      button: event.button,
      buttons: event.buttons,
    };
    if ("pointerId" in event && typeof window.PointerEvent !== "undefined") {
      target.dispatchEvent(new window.PointerEvent(event.type, {
        ...mouseInit,
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        isPrimary: event.isPrimary,
        width: event.width,
        height: event.height,
        pressure: event.pressure,
        tangentialPressure: event.tangentialPressure,
        tiltX: event.tiltX,
        tiltY: event.tiltY,
        twist: event.twist,
      }));
    } else {
      target.dispatchEvent(new window.MouseEvent(event.type, mouseInit));
    }
    return true;
  }

  function beginDrag(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (forwardTransparentAvatarEvent(event)) return;
    if (!identity) return;
    const pointerPosition = positionFromPointer(event);
    if (!pointerPosition) return;
    const live = currentPresence;
    const current = localPosition ?? memberPosition(live, members.findIndex((member) => member._id === identity.memberId));
    dragOffsetRef.current = { x: current.x - pointerPosition.x, y: current.y - pointerPosition.y };
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    dragMovedRef.current = false;
    pendingDragPositionRef.current = current;
    dragPointerTargetRef.current = event.currentTarget;
    avatarDraggingRef.current = true;
    hideStatsCard(identity.memberId);
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    if (!dragging) return;
    const start = dragStartRef.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) {
      dragMovedRef.current = true;
    }
    const position = positionFromPointer(event, dragOffsetRef.current);
    if (!position) return;
    pendingDragPositionRef.current = position;
    if (dragAnimationFrameRef.current !== null) return;
    dragAnimationFrameRef.current = window.requestAnimationFrame(() => {
      dragAnimationFrameRef.current = null;
      const pending = pendingDragPositionRef.current;
      if (pending) syncPosition(pending);
    });
  }

  function endDrag(event: PointerEvent<HTMLElement>) {
    if (!dragging) return;
    if (dragAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(dragAnimationFrameRef.current);
      dragAnimationFrameRef.current = null;
    }
    const finalPosition = pendingDragPositionRef.current;
    if (finalPosition) syncPosition(finalPosition, { force: true });
    pendingDragPositionRef.current = null;
    avatarDraggingRef.current = false;
    setDragging(false);
    resetAvatarPointerHitTesting();
    const target = dragPointerTargetRef.current;
    if (target?.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    dragPointerTargetRef.current = null;
  }

  function openMemberDetails(memberId: Id<"roomMembers">) {
    playSound("open");
    setSelectedMemberId(memberId);
    setDetailMemberId(memberId);
  }

  function handleAvatarClick(memberId: Id<"roomMembers">, event?: MouseEvent<HTMLElement>) {
    if (event && forwardTransparentAvatarEvent(event)) return;
    if (dragMovedRef.current) {
      window.setTimeout(() => {
        dragMovedRef.current = false;
      }, 0);
      return;
    }
    openMemberDetails(memberId);
  }

  function handleAvatarPointerMove(memberId: Id<"roomMembers">, event: PointerEvent<HTMLElement>, suppressHoverStats: boolean) {
    if (suppressHoverStats || (avatarDraggingRef.current && memberId === identity?.memberId)) {
      hideStatsCard(memberId);
      return;
    }
    if (forwardTransparentAvatarEvent(event)) {
      hideStatsCard(memberId);
      return;
    }
    placeStatsCard(memberId, event.currentTarget);
  }

  function handleAvatarPointerPassthrough(event: PointerEvent<HTMLElement>) {
    forwardTransparentAvatarEvent(event);
  }

  function handleStagePointerMoveCapture(event: PointerEvent<HTMLElement>) {
    syncAvatarPointerHitTesting(event.clientX, event.clientY);
  }

  async function pausePersonalTimer() {
    const pausedAt = Date.now();
    const stopwatchSeconds = currentStopwatchSeconds(pausedAt);
    const countdownSeconds = currentCountdownSeconds(pausedAt);
    const pauseDuration = timerChoice === "stopwatch"
      ? stopwatchSeconds
      : Math.max(0, (sessionTargetSeconds || timerDurationSeconds) - countdownSeconds);
    const nextStatusMessage = statusMessage.trim().slice(0, 96);
    void recordCurrentSession(pauseDuration, true, pausedAt);
    pausedSessionRef.current = {
      activityMode,
      statusMessage: nextStatusMessage,
    };
    clearActiveSessionDraft();
    setTimerRunning(false);
    if (activityRequiresRunningSession(activityMode)) setActivityMode("idle");
    setSessionStartedAt(null);
    if (timerChoice === "stopwatch") {
      setElapsedSeconds(stopwatchSeconds);
      setSessionTargetSeconds(stopwatchSeconds);
    } else {
      setRemainingSeconds(countdownSeconds);
      setSessionTargetSeconds(countdownSeconds);
    }
    await sharePresence(
      false,
      timerChoice === "stopwatch"
        ? { stopwatchStartedAt: 0, stopwatchElapsedSeconds: stopwatchSeconds, statusMessage: nextStatusMessage, focusLabel: "" }
        : { timerStartedAt: 0, timerDurationSeconds: countdownSeconds, statusMessage: nextStatusMessage, focusLabel: "" },
    );
    showNotice("Paused", "toggle");
  }

  async function saveAndResetPersonalTimer() {
    const endedAt = Date.now();
    const duration = timerChoice === "stopwatch"
      ? currentStopwatchSeconds(endedAt)
      : Math.max(0, (sessionTargetSeconds || timerDurationSeconds) - currentCountdownSeconds(endedAt));
    if (duration > 0) {
      await recordCurrentSession(duration, false, endedAt);
    }
    currentSessionRecordIdRef.current = null;
    pausedSessionRef.current = null;
    clearActiveSessionDraft();
    setTimerRunning(false);
    if (activityRequiresRunningSession(activityMode)) setActivityMode("idle");
    setSessionStartedAt(null);
    setSessionTargetSeconds(timerDurationSeconds);
    setElapsedSeconds(0);
    setRemainingSeconds(timerDurationSeconds);
    setStatusMessage("");
    await sharePresence(
      false,
      timerChoice === "stopwatch"
        ? { stopwatchStartedAt: 0, stopwatchElapsedSeconds: 0, statusMessage: "", focusLabel: "" }
        : { timerStartedAt: 0, timerDurationSeconds: 0, statusMessage: "", focusLabel: "" },
    );
    showNotice(duration > 0 ? savedSessionCopy(duration) : "Reset", duration > 0 ? "success" : "toggle");
  }

  async function discardPersonalTimer() {
    currentSessionRecordIdRef.current = null;
    pausedSessionRef.current = null;
    clearActiveSessionDraft();
    setDiscardSessionConfirmOpen(false);
    setTimerRunning(false);
    if (activityRequiresRunningSession(activityMode)) setActivityMode("idle");
    setSessionStartedAt(null);
    setSessionTargetSeconds(timerDurationSeconds);
    setElapsedSeconds(0);
    setRemainingSeconds(timerDurationSeconds);
    setStatusMessage("");
    await sharePresence(
      false,
      timerChoice === "stopwatch"
        ? { stopwatchStartedAt: 0, stopwatchElapsedSeconds: 0, statusMessage: "", focusLabel: "" }
        : { timerStartedAt: 0, timerDurationSeconds: 0, statusMessage: "", focusLabel: "" },
    );
    showNotice("Session reset without saving", "delete");
  }

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identity || !messageBody.trim() || sendingMessage) return;
    if (offlineMode) {
      showNotice("Chat needs a connection", "error");
      return;
    }
    const body = messageBody.trim();
    setSendingMessage(true);
    setMessageBody("");
    try {
      await sendMessage({
        roomId: identity.roomId,
        memberId: identity.memberId,
        body,
      });
    } finally {
      setSendingMessage(false);
    }
  }

  async function saveNotes(visibility: "personal" | "room") {
    if (!identity || !notes) return;
    if (offlineMode && visibility === "room") {
      showNotice("Room notes need a connection", "error");
      return;
    }
    const existing = notes.find((note) => (note.visibility ?? "personal") === visibility);
    const body = visibility === "personal" ? personalNoteBody : roomNoteBody;
    const noteId = await upsertNote({
      roomId: identity.roomId,
      memberId: identity.memberId,
      body,
      visibility,
      ...(existing ? { noteId: existing._id } : {}),
      title: visibility === "personal" ? "My room notes" : "Room notes",
    });
    setNotesDirty(false);
    showNotice("Saved", "success");
    return noteId;
  }

  function openNote(note: Doc<"roomNotes">) {
    const key = note._id;
    playSound("open");
    setMobilePanelExpanded(false);
    setOpenNoteIds((current) => (current.includes(note._id) ? current : [...current, note._id]));
    setNoteDrafts((current) => ({ ...current, [key]: current[key] ?? note.body }));
    setNoteTitleDrafts((current) => ({ ...current, [key]: current[key] ?? noteTitle(note) }));
    setNoteWindows((current) => ({
      ...current,
      [key]: current[key] ?? {
        x: 34 + (openNoteIds.length % 3) * 4,
        y: 18 + (openNoteIds.length % 3) * 5,
        width: 300,
        height: defaultNoteWindowHeight,
        collapsed: false,
      },
    }));
  }

  function reconcileOptimisticNoteId(optimisticNoteId: Id<"roomNotes">, noteId: Id<"roomNotes">) {
    if (optimisticNoteId === noteId) return;
    setOpenNoteIds((current) => current.map((id) => (id === optimisticNoteId ? noteId : id)));
    const optimisticSync = noteDraftSyncRef.current[optimisticNoteId];
    if (optimisticSync) {
      noteDraftSyncRef.current[noteId] = noteDraftSyncRef.current[noteId] ?? optimisticSync;
      delete noteDraftSyncRef.current[optimisticNoteId];
    }
    setNoteDrafts((current) => {
      if (!(optimisticNoteId in current)) return current;
      const next = { ...current, [noteId]: current[noteId] ?? current[optimisticNoteId] };
      delete next[optimisticNoteId];
      return next;
    });
    setNoteTitleDrafts((current) => {
      if (!(optimisticNoteId in current)) return current;
      const next = { ...current, [noteId]: current[noteId] ?? current[optimisticNoteId] };
      delete next[optimisticNoteId];
      return next;
    });
    setNoteWindows((current) => {
      if (!(optimisticNoteId in current)) return current;
      const next = { ...current, [noteId]: current[noteId] ?? current[optimisticNoteId] };
      delete next[optimisticNoteId];
      return next;
    });
  }

  function createNewNote(visibility: "personal" | "room", boardPosition?: RoomPosition) {
    if (!identity) return;
    const body = "";
    const title = visibility === "personal" ? "Private note" : "Room note";
    const color = noteColorOptions[0];
    const font = noteFontOptions[0].id;
    const clientRequestId = `${identity.memberId}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    const optimisticNoteId = optimisticRoomNoteId(clientRequestId);
    setMobilePanelExpanded(false);
    playSound("open");
    setOpenNoteIds((current) => (current.includes(optimisticNoteId) ? current : [...current, optimisticNoteId]));
    setNoteDrafts((current) => ({ ...current, [optimisticNoteId]: body }));
    setNoteTitleDrafts((current) => ({ ...current, [optimisticNoteId]: title }));
    setNoteWindows((current) => ({
      ...current,
      [optimisticNoteId]: current[optimisticNoteId] ?? {
        x: 34 + (openNoteIds.length % 3) * 4,
        y: 18 + (openNoteIds.length % 3) * 5,
        width: 300,
        height: defaultNoteWindowHeight,
        collapsed: false,
      },
    }));
    void upsertNote({
      roomId: identity.roomId,
      memberId: identity.memberId,
      clientRequestId,
      body,
      visibility,
      title,
      color,
      font,
      ...(boardPosition ? { boardX: boardPosition.x, boardY: boardPosition.y } : {}),
    })
      .then((noteId) => reconcileOptimisticNoteId(optimisticNoteId, noteId))
      .catch((error) => {
        setOpenNoteIds((current) => current.filter((id) => id !== optimisticNoteId));
        setNoteDrafts((current) => {
          const next = { ...current };
          delete next[optimisticNoteId];
          return next;
        });
        setNoteTitleDrafts((current) => {
          const next = { ...current };
          delete next[optimisticNoteId];
          return next;
        });
        setNoteWindows((current) => {
          const next = { ...current };
          delete next[optimisticNoteId];
          return next;
        });
        showNotice(noticeFromError(error, "Could not create note"), "error");
      });
  }

  function placeDiaryNoteOnBoard(note: Doc<"roomNotes">, boardPosition: RoomPosition) {
    if (!identity) return;
    const clientRequestId = `${identity.memberId}:diary:${note._id}:${Date.now()}`;
    const optimisticNoteId = optimisticRoomNoteId(clientRequestId);
    playSound("open");
    void upsertNote({
      roomId: identity.roomId,
      memberId: identity.memberId,
      clientRequestId,
      body: noteDrafts[note._id] ?? note.body,
      visibility: "personal",
      title: noteTitle(note),
      color: note.color,
      font: note.font,
      boardX: boardPosition.x,
      boardY: boardPosition.y,
    })
      .then((noteId) => reconcileOptimisticNoteId(optimisticNoteId, noteId))
      .catch((error) => showNotice(noticeFromError(error, "Could not place note"), "error"));
  }

  function updateNoteDraft(note: Doc<"roomNotes">, body: string) {
    if (!identity) return;
    const key = note._id;
    const timerKey = `${key}:body`;
    const sync = noteDraftSyncRef.current[key] ?? {};
    sync.bodyDirty = true;
    sync.bodyValue = body;
    noteDraftSyncRef.current[key] = sync;
    setNoteDrafts((current) => ({ ...current, [key]: body }));
    if (noteSaveTimersRef.current[timerKey]) {
      window.clearTimeout(noteSaveTimersRef.current[timerKey]);
    }
    noteSaveTimersRef.current[timerKey] = window.setTimeout(() => {
      const latestDraft = noteDraftSyncRef.current[key];
      void upsertNote({
        roomId: identity.roomId,
        memberId: identity.memberId,
        noteId: note._id,
        body,
        visibility: note.visibility ?? "personal",
        title: latestDraft?.titleValue ?? noteTitleDrafts[key] ?? note.title ?? ((note.visibility ?? "personal") === "personal" ? "Private note" : "Room note"),
        color: note.color,
        font: note.font,
      })
        .then(() => {
          const latest = noteDraftSyncRef.current[key];
          if (latest?.bodyValue === body) {
            latest.bodyDirty = false;
            delete latest.bodyValue;
            setNoteDrafts((current) => {
              if (!(key in current)) return current;
              const next = { ...current };
              delete next[key];
              return next;
            });
          }
        })
        .catch((error) => {
          const latest = noteDraftSyncRef.current[key];
          if (latest?.bodyValue === body) {
            latest.bodyDirty = false;
            delete latest.bodyValue;
            setNoteDrafts((current) => {
              if (!(key in current)) return current;
              const next = { ...current };
              delete next[key];
              return next;
            });
          }
          showNotice(noticeFromError(error, "Could not update note"), "error");
        });
      delete noteSaveTimersRef.current[timerKey];
    }, 520);
  }

  function updateNoteTitle(note: Doc<"roomNotes">, title: string) {
    if (!identity || note.memberId !== identity.memberId) return;
    const key = note._id;
    const timerKey = `${key}:title`;
    const sync = noteDraftSyncRef.current[key] ?? {};
    sync.titleDirty = true;
    sync.titleValue = title;
    noteDraftSyncRef.current[key] = sync;
    setNoteTitleDrafts((current) => ({ ...current, [key]: title }));
    if (noteSaveTimersRef.current[timerKey]) {
      window.clearTimeout(noteSaveTimersRef.current[timerKey]);
    }
    noteSaveTimersRef.current[timerKey] = window.setTimeout(() => {
      const latestDraft = noteDraftSyncRef.current[key];
      void upsertNote({
        roomId: identity.roomId,
        memberId: identity.memberId,
        noteId: note._id,
        body: latestDraft?.bodyValue ?? noteDrafts[key] ?? note.body,
        visibility: note.visibility ?? "personal",
        title,
        color: note.color,
        font: note.font,
      })
        .then(() => {
          const latest = noteDraftSyncRef.current[key];
          if (latest?.titleValue === title) {
            latest.titleDirty = false;
            delete latest.titleValue;
            setNoteTitleDrafts((current) => {
              if (!(key in current)) return current;
              const next = { ...current };
              delete next[key];
              return next;
            });
          }
        })
        .catch((error) => {
          const latest = noteDraftSyncRef.current[key];
          if (latest?.titleValue === title) {
            latest.titleDirty = false;
            delete latest.titleValue;
            setNoteTitleDrafts((current) => {
              if (!(key in current)) return current;
              const next = { ...current };
              delete next[key];
              return next;
            });
          }
          showNotice(noticeFromError(error, "Could not update note"), "error");
        });
      delete noteSaveTimersRef.current[timerKey];
    }, 420);
  }

  function updateNoteStyle(note: Doc<"roomNotes">, patch: { color?: string; font?: NoteFontId }) {
    if (!identity || note.memberId !== identity.memberId) return;
    playSound("toggle");
    void upsertNote({
      roomId: identity.roomId,
      memberId: identity.memberId,
      noteId: note._id,
      body: noteDrafts[note._id] ?? note.body,
      visibility: note.visibility ?? "personal",
      title: noteTitle(note),
      color: patch.color ?? note.color ?? noteColor(note),
      font: patch.font ?? note.font ?? noteFont(note).id,
    }).catch((error) => showNotice(noticeFromError(error, "Could not update note"), "error"));
  }

  function deleteOpenNote(note: Doc<"roomNotes">) {
    if (!identity) return;
    const key = note._id;
    for (const timerKey of [`${key}:body`, `${key}:title`]) {
      if (!noteSaveTimersRef.current[timerKey]) continue;
      window.clearTimeout(noteSaveTimersRef.current[timerKey]);
      delete noteSaveTimersRef.current[timerKey];
    }
    delete noteDraftSyncRef.current[key];
    const previousDraft = noteDrafts[key] ?? note.body;
    const previousTitleDraft = noteTitleDrafts[key];
    const previousWindow = noteWindows[key];
    setOpenNoteIds((current) => current.filter((id) => id !== note._id));
    setNoteDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setNoteTitleDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setNoteWindows((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    showNotice("Note deleted", "delete");
    void deleteNoteMutation({
      roomId: identity.roomId,
      memberId: identity.memberId,
      noteId: note._id,
    }).catch((error) => {
      setOpenNoteIds((current) => (current.includes(note._id) ? current : [...current, note._id]));
      setNoteDrafts((current) => ({ ...current, [key]: previousDraft }));
      if (previousTitleDraft !== undefined) {
        setNoteTitleDrafts((current) => ({ ...current, [key]: previousTitleDraft }));
      }
      if (previousWindow) {
        setNoteWindows((current) => ({ ...current, [key]: previousWindow }));
      }
      showNotice(noticeFromError(error, "Could not delete note"), "error");
    });
  }

  function beginNoteDrag(event: PointerEvent<HTMLElement>, noteId: Id<"roomNotes">) {
    event.preventDefault();
    const key = noteId;
    const win = noteWindows[key];
    if (!win) return;
    setDragNote({ id: key, dx: event.clientX - win.x, dy: event.clientY - win.y });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveNoteDrag(event: PointerEvent<HTMLElement>) {
    if (!dragNote) return;
    event.preventDefault();
    setNoteWindows((current) => ({
      ...current,
      ...(current[dragNote.id]
        ? {
            [dragNote.id]: {
              ...current[dragNote.id],
              x: Math.max(
                8,
                Math.min(
                  window.innerWidth - Math.min(current[dragNote.id].width, window.innerWidth - 24) - 12,
                  event.clientX - dragNote.dx,
                ),
              ),
              y: Math.max(
                8,
                Math.min(
                  window.innerHeight - (current[dragNote.id].collapsed ? 48 : Math.min(current[dragNote.id].height, window.innerHeight - 24)) - 12,
                  event.clientY - dragNote.dy,
                ),
              ),
            },
          }
        : {}),
    }));
  }

  function endNoteDrag(event: PointerEvent<HTMLElement>) {
    if (!dragNote) return;
    setDragNote(null);
    event.currentTarget.releasePointerCapture(event.pointerId);
  }

  function fallbackBoardPosition(noteId: string) {
    const seed = [...noteId].reduce((total, char, index) => total + char.charCodeAt(0) * (index + 7), 0);
    return {
      x: 6 + (seed % 78),
      y: 8 + ((seed * 3) % 68),
    };
  }

  function boardPositionFor(note: Doc<"roomNotes">) {
    const key = note._id;
    const saved = boardNotePositions[key];
    if (saved) return saved;
    if (note.boardX !== undefined && note.boardY !== undefined) {
      return { x: note.boardX, y: note.boardY };
    }
    return fallbackBoardPosition(key);
  }

  function beginBoardNoteDrag(event: PointerEvent<HTMLElement>, note: Doc<"roomNotes">) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const position = boardPositionFor(note);
    const left = rect.left + (position.x / 100) * rect.width;
    const top = rect.top + (position.y / 100) * rect.height;
    boardNoteDragMovedRef.current = false;
    boardNoteDragStartRef.current = { x: event.clientX, y: event.clientY };
    boardNoteDragPositionRef.current = position;
    setDragBoardNote({ id: note._id, dx: event.clientX - left, dy: event.clientY - top, moved: false, position });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveBoardNoteDrag(event: PointerEvent<HTMLElement>) {
    if (!dragBoardNote) return;
    const rect = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const start = boardNoteDragStartRef.current;
    const movedEnough = start ? Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6 : true;
    if (!movedEnough) return;
    const nextPosition = {
      x: Math.max(2, Math.min(88, ((event.clientX - dragBoardNote.dx - rect.left) / rect.width) * 100)),
      y: Math.max(3, Math.min(84, ((event.clientY - dragBoardNote.dy - rect.top) / rect.height) * 100)),
    };
    if (!dragBoardNote.moved) {
      boardNoteDragMovedRef.current = true;
    }
    boardNoteDragPositionRef.current = nextPosition;
    setDragBoardNote((current) => (current ? { ...current, moved: true, position: nextPosition } : current));
    setBoardNotePositions((current) => ({
      ...current,
      [dragBoardNote.id]: nextPosition,
    }));
  }

  function endBoardNoteDrag(event: PointerEvent<HTMLElement>) {
    if (!dragBoardNote) return;
    const position = boardNoteDragPositionRef.current ?? dragBoardNote.position;
    const moved = boardNoteDragMovedRef.current || dragBoardNote.moved;
    if (identity && position && moved) {
      void updateNoteBoardPosition({
        roomId: identity.roomId,
        memberId: identity.memberId,
        noteId: dragBoardNote.id,
        boardX: position.x,
        boardY: position.y,
      });
    }
    boardNoteDragPositionRef.current = null;
    boardNoteDragStartRef.current = null;
    setDragBoardNote(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  async function copyInviteLink() {
    if (!identity) return;
    if (offlineMode || identity.roomId.startsWith("local:")) {
      showNotice("Invite links need a connection", "error");
      return;
    }
    try {
      const result = await createRoomInviteLink({ roomId: identity.roomId, memberId: identity.memberId });
      const inviteUrl = `${window.location.origin}/?invite=${encodeURIComponent(result.inviteCode)}`;
      await navigator.clipboard.writeText(inviteUrl);
      setInviteLinkCopyState("copied");
      showNotice(helperCopy.inviteCopied, "success");
      window.setTimeout(() => setInviteLinkCopyState("idle"), 1400);
    } catch (error) {
      showNotice(noticeFromError(error, "Could not create invite link"), "error");
    }
  }

  async function toggleChatNotifications() {
    const nextEnabled = !chatNotificationsEnabled;
    const supported = typeof Notification !== "undefined";
    if (nextEnabled) {
      const blocker = chatNotificationsToggleBlocker({
        dndEnabled,
        supported,
        permission: supported ? Notification.permission : "default",
      });
      if (blocker) {
        setChatNotificationsEnabled(false);
        window.localStorage.setItem(chatNotificationsKey, "false");
        showNotice(blocker, "error");
        return;
      }
      try {
        if (Notification.permission === "default") {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") {
            setChatNotificationsEnabled(false);
            window.localStorage.setItem(chatNotificationsKey, "false");
            showNotice("Notifications blocked", "error");
            return;
          }
        }
      } catch {
        setChatNotificationsEnabled(false);
        window.localStorage.setItem(chatNotificationsKey, "false");
        showNotice("Notifications blocked", "error");
        return;
      }
    }
    setChatNotificationsEnabled(nextEnabled);
    window.localStorage.setItem(chatNotificationsKey, String(nextEnabled));
    showNotice(nextEnabled ? "Chat notifications on" : "Chat notifications off", nextEnabled ? "success" : "notice");
  }

  async function submitFriendRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAuthenticated) {
      setAuthOpen(true);
      setAuthFlow("signIn");
      showNotice("Log in first to send friend requests", "error");
      return;
    }
    if (!friendName.trim() || friendBusy) return;
    setFriendBusy("friend");
    try {
      await requestFriend({ displayName: friendName.trim() });
      setFriendName("");
      showNotice("Friend request sent", "success");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not add friend"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function respondFriend(friendshipId: Id<"friendships">, accept: boolean) {
    setFriendBusy(friendshipId);
    try {
      await respondToFriendRequest({ friendshipId, accept });
      showNotice(accept ? "Friend added" : "Request declined", accept ? "success" : "close");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not respond"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function cancelOutgoingFriendRequest(friendshipId: Id<"friendships">) {
    setFriendBusy(friendshipId);
    try {
      await cancelFriendRequestMutation({ friendshipId });
      showNotice("Request cancelled", "close");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not cancel request"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function removeFriendship(friendshipId: Id<"friendships">, displayName: string) {
    if (!window.confirm(`Remove ${displayName} from friends?`)) return;
    setFriendBusy(friendshipId);
    try {
      await removeFriendMutation({ friendshipId });
      showNotice("Friend removed", "delete");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not remove friend"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function saveAccountSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = profileName.trim();
    if (!displayName) {
      showNotice("Name cannot be empty", "error");
      return;
    }
    setAccountSettingsBusy(true);
    try {
      const result = await updateMyProfileSettings({
        displayName,
        avatarPack,
        statusMessage: accountStatusMessage,
        statusVisibility: accountStatusVisibility,
        preferredTrackingMode: accountPreferredTrackingMode,
      });
      setProfileName(result.displayName);
      setDisplayName(result.displayName);
      setAvatarPack(resolveAvatarPackId(result.avatarPack));
      if (identity) {
        const nextIdentity = { ...identity, displayName: result.displayName };
        setIdentity(nextIdentity);
        saveIdentity(nextIdentity);
      }
      showNotice("Account saved", "success");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not save account"), "error");
    } finally {
      setAccountSettingsBusy(false);
    }
  }

  async function saveGuestProfileSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identity) return;
    const displayName = sanitizeDisplayName(profileName);
    if (!displayName) {
      showNotice("Name cannot be empty", "error");
      return;
    }

    setAccountSettingsBusy(true);
    try {
      const result = await updateMemberSettings({
        roomId: identity.roomId,
        memberId: identity.memberId,
        displayName,
        avatarPack,
      });
      const nextIdentity = { ...identity, displayName: result.displayName };
      setIdentity(nextIdentity);
      setDisplayName(result.displayName);
      setProfileName(result.displayName);
      setAvatarPack(resolveAvatarPackId(result.avatarPack));
      saveIdentity(nextIdentity);
      showNotice("Profile saved", "success");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not save profile"), "error");
    } finally {
      setAccountSettingsBusy(false);
    }
  }

  function openAuthFromProfile(nextFlow: AuthFlow) {
    setAccountOpen(false);
    setAuthError("");
    setAuthFlow(nextFlow);
    setAuthOpen(true);
  }

  async function sendFriendToRoom(recipientProfileId: Id<"profiles">, kind: "invite" | "joinRequest") {
    const blockKey = `${recipientProfileId}:${kind}`;
    if (!identity || friendBusy || (sentNudgeUntil[blockKey] ?? 0) > Date.now()) return;
    setFriendBusy(recipientProfileId);
    try {
      await sendRoomFriendInvite({
        roomId: identity.roomId,
        memberId: identity.memberId,
        recipientProfileId,
        kind,
      });
      setSentNudgeUntil((current) => ({ ...current, [blockKey]: Date.now() + 12_000 }));
      showNotice(kind === "invite" ? "Invite sent" : "Asked to join", "success");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not send"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function respondRoomInvite(inviteId: Id<"roomFriendInvites">, accept: boolean) {
    setFriendBusy(inviteId);
    try {
      const result = await respondToRoomFriendInvite({ inviteId, accept });
      if (accept) {
        if (!result.inviteCode) {
          showNotice(result.closed ? "Room is closed" : "Invite expired", "error");
          return;
        }
        const cleanName = resolveSelfDisplayName([displayName, accountEntryName]);
        const joinResult = await joinByInvite({
          inviteCode: result.inviteCode,
          displayName: cleanName,
          ...(identity ? { previousMemberId: identity.memberId } : {}),
        });
        if ("ok" in joinResult && !joinResult.ok) {
          showNotice(joinResult.message ?? "Could not join room", "error");
          return;
        }
        if (!joinResult.roomId || !joinResult.memberId) {
          showNotice("Could not join room", "error");
          return;
        }
        const nextIdentity = identityFromRoomResult(
          {
            roomId: joinResult.roomId,
            memberId: joinResult.memberId,
            inviteCode: joinResult.inviteCode ?? result.inviteCode,
            profileId: joinResult.profileId,
            homeRoomId: joinResult.homeRoomId,
            homeInviteCode: joinResult.homeInviteCode,
          },
          cleanName,
        );
        saveIdentity(nextIdentity);
        setIdentity(nextIdentity);
        setDisplayName(cleanName);
        replace("/");
        showNotice("Joined room", "success");
      } else {
        showNotice("Invite dismissed", "close");
      }
    } catch (error) {
      showNotice(noticeFromError(error, "Could not respond"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function respondRoomJoin(requestId: Id<"roomJoinRequests">, accept: boolean) {
    if (!identity || !canManageRoom) return;
    setFriendBusy(requestId);
    try {
      await respondToRoomJoinRequest({
        roomId: identity.roomId,
        memberId: identity.memberId,
        requestId,
        accept,
      });
      showNotice(accept ? "Join request accepted" : "Join request declined", accept ? "success" : "close");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not respond"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  function toggleNoteVisibility(note: Doc<"roomNotes">) {
    if (!identity || note.memberId !== identity.memberId) return;
    const nextVisibility = (note.visibility ?? "personal") === "personal" ? "room" : "personal";
    showNotice(nextVisibility === "personal" ? "Made private" : "Shared to room", "toggle");
    void upsertNote({
      roomId: identity.roomId,
      memberId: identity.memberId,
      noteId: note._id,
      body: noteDrafts[note._id] ?? note.body,
      visibility: nextVisibility,
      title: noteTitle(note),
      color: note.color,
      font: note.font,
    }).catch((error) => showNotice(noticeFromError(error, "Could not update note"), "error"));
  }

  function resetDailyTotal() {
    if (!identity) return;
    const resetAt = Date.now();
    const previousLocalResetAt = localDailyResetAt;
    setLocalDailyResetAt(resetAt);
    setDailyResetConfirmOpen(false);
    showNotice("Daily time reset", "delete");
    void resetDailyProductiveTime({ roomId: identity.roomId, memberId: identity.memberId })
      .then((result) => setLocalDailyResetAt(result.resetAt))
      .catch((error) => {
        setLocalDailyResetAt(previousLocalResetAt);
        showNotice(noticeFromError(error, "Could not reset daily time"), "error");
      });
  }

  function saveSessionName(session: Doc<"focusSessions">) {
    if (!identity) return;
    const label = (sessionNameDrafts[session._id] ?? sessionDefaultName(session)).trim().slice(0, 80);
    if (label === (session.label ?? "")) return;
    void renameFocusSession({
      roomId: identity.roomId,
      memberId: identity.memberId,
      sessionId: session._id,
      label,
    })
      .then(() => showNotice("Session renamed", "success"))
      .catch((error) => showNotice(noticeFromError(error, "Could not rename session"), "error"));
  }

  function removeFocusSession(session: Doc<"focusSessions">) {
    if (!identity) return;
    void deleteFocusSession({
      roomId: identity.roomId,
      memberId: identity.memberId,
      sessionId: session._id,
    })
      .then(() => showNotice("Session deleted", "delete"))
      .catch((error) => showNotice(noticeFromError(error, "Could not delete session"), "error"));
  }

  async function toggleDnd() {
    const next = !dndEnabled;
    setDndEnabled(next);
    window.localStorage.setItem(doNotDisturbKey, String(next));
    if (next) {
      setChatNotificationsEnabled(false);
      window.localStorage.setItem(chatNotificationsKey, "false");
    }
    showNotice(next ? "DND on" : "DND off", "toggle");
  }

  function toggleSoundEffects() {
    const next = !soundEffectsEnabled;
    setSoundEffectsEnabled(next);
    window.localStorage.setItem(soundEffectsKey, String(next));
    if (next) {
      window.setTimeout(() => playSound("success", { force: true }), 0);
    }
    showNotice(next ? "Sounds on" : "Sounds muted", next ? "success" : null);
  }

  function toggleCompanion() {
    const next = !companionEnabled;
    setCompanionEnabled(next);
    window.localStorage.setItem(companionEnabledKey, String(next));
    void window.grupstudyDesktop?.setCompanionEnabled?.(next);
    showNotice(next ? "Floating avatar on" : "Floating avatar off", "toggle");
  }

  function toggleCompanionHideApp() {
    const next = !companionHideApp;
    setCompanionHideApp(next);
    window.localStorage.setItem(companionHideAppKey, String(next));
    void window.grupstudyDesktop?.setCompanionHideApp?.(next);
    showNotice(next ? "App hides with avatar" : "App stays visible", "toggle");
  }

  function updateMusicSettings(patch: Partial<MusicPlayerSettings>) {
    setMusicSettings((current) => {
      const next = {
        ...current,
        ...patch,
        ...(patch.masterVolume !== undefined ? { masterVolume: clampMixVolume(patch.masterVolume) } : {}),
        ...(patch.lofiVolume !== undefined ? { lofiVolume: clampMixVolume(patch.lofiVolume) } : {}),
        ...(patch.rainVolume !== undefined ? { rainVolume: clampMixVolume(patch.rainVolume) } : {}),
        ...(patch.windVolume !== undefined ? { windVolume: clampMixVolume(patch.windVolume) } : {}),
        ...(patch.noiseVolume !== undefined ? { noiseVolume: clampMixVolume(patch.noiseVolume) } : {}),
      };
      return hasAmbientSourceEnabled(next) ? next : { ...next, ambientPlaying: false };
    });
  }

  function currentLofiTrack() {
    return lofiTracks.find((track) => track.id === musicSettings.lofiTrackId) ?? lofiTracks[0];
  }

  function chooseRelativeTrack(direction: 1 | -1) {
    setMusicSettings((current) => {
      const currentIndex = Math.max(0, lofiTracks.findIndex((track) => track.id === current.lofiTrackId));
      const nextIndex = current.lofiShuffle
        ? Math.floor(Math.random() * lofiTracks.length)
        : (currentIndex + direction + lofiTracks.length) % lofiTracks.length;
      return { ...current, lofiTrackId: lofiTracks[nextIndex]?.id ?? lofiTracks[0].id };
    });
  }

  function restartLofiTrack() {
    const audio = lofiAudioRef.current;
    if (audio) audio.currentTime = 0;
  }

  function seekLofiTrack(value: number) {
    const audio = lofiAudioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(lofiDuration || 0, value));
    setLofiCurrentTime(audio.currentTime);
  }

  async function toggleRoomOpen() {
    if (!identity || !canManageRoom) {
      showNotice("Only the room admin can change this", "error");
      return;
    }
    const nextState: RoomJoinState = currentRoomJoinState === "open" ? "closed" : "open";
    try {
      await setRoomJoinState({
        roomId: identity.roomId,
        memberId: identity.memberId,
        joinState: nextState,
      });
      showNotice(nextState === "open" ? "Room opened" : "Room closed", "toggle");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not update room"), "error");
    }
  }

  async function kickRoomMember(targetMember: Doc<"roomMembers">) {
    if (!identity || !canManageRoom || targetMember._id === identity.memberId) return;
    const targetName = memberName(targetMember, profiles);
    if (!window.confirm(`Remove ${targetName} from this room?`)) return;
    setFriendBusy(targetMember._id);
    try {
      await kickMemberMutation({
        roomId: identity.roomId,
        memberId: identity.memberId,
        targetMemberId: targetMember._id,
      });
      setDetailMemberId(null);
      showNotice(`${targetName} removed`, "delete");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not remove member"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function kickEveryoneFromRoom() {
    if (!identity || !canManageRoom || !showKickAllAction) return;
    if (!window.confirm("Remove everyone else from this room? They will return to their own rooms.")) return;
    setFriendBusy("kick-all");
    try {
      const result = await kickAllMembersMutation({
        roomId: identity.roomId,
        memberId: identity.memberId,
      });
      showNotice(result.kicked > 0 ? "Everyone else was removed" : "No one else was here", "delete");
    } catch (error) {
      showNotice(noticeFromError(error, "Could not remove everyone"), "error");
    } finally {
      setFriendBusy("");
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identity) return;
    const displayName = sanitizeDisplayName(profileName);
    if (!displayName) {
      showNotice("Name cannot be empty", "error");
      return;
    }
    const result = await updateMemberSettings({
      roomId: identity.roomId,
      memberId: identity.memberId,
      displayName,
      avatarPack,
    });
    const nextIdentity = { ...identity, displayName: result.displayName };
    setIdentity(nextIdentity);
    setDisplayName(result.displayName);
    saveIdentity(nextIdentity);
    setSettingsOpen(false);
    showNotice("Settings saved", "success");
  }

  async function chooseAvatarPack(nextPack: AvatarPackId) {
    setAvatarPack(nextPack);
    setPendingAvatarPack(nextPack);
    if (!identity || !currentMember) return;
    setAvatarPackBusy(nextPack);
    try {
      const result = await updateMemberSettings({
        roomId: identity.roomId,
        memberId: identity.memberId,
        displayName: profileName,
        avatarPack: nextPack,
      });
      const nextIdentity = { ...identity, displayName: result.displayName };
      setIdentity(nextIdentity);
      setDisplayName(result.displayName);
      saveIdentity(nextIdentity);
      showNotice("Avatar updated", "success");
    } catch (error) {
      setPendingAvatarPack(null);
      setAvatarPack(memberAvatarPack(currentMember, profiles));
      showNotice(noticeFromError(error, "Could not update avatar"), "error");
    } finally {
      setAvatarPackBusy(null);
    }
  }

  async function leaveRoom() {
    const currentIdentity = identity;
    const inHomeRoom = Boolean(currentIdentity?.homeRoomId && currentIdentity.homeRoomId === currentIdentity.roomId);
    if (currentIdentity && !inHomeRoom) {
      await leaveRoomMutation({ roomId: currentIdentity.roomId, memberId: currentIdentity.memberId });
      await openMyRoom("Returned to your room");
      return;
    }
    await openMyRoom();
  }

  function timerStateIcon(display: { state: TimerVisualState; trackingMode?: TrackingMode }) {
    if (display.state === "running") {
      return display.trackingMode === "countdown" ? <Hourglass className="size-4" /> : <Clock3 className="size-4" />;
    }
    if (display.state === "paused") return <Pause className="size-4" />;
    return <Square className="size-3.5" />;
  }

  function presenceDotClass(status?: PresenceStatus) {
    if (status === "focusing") return "bg-moss shadow-[0_0_0_3px_#ffd166]";
    if (status === "break") return "bg-peach animate-pulse";
    if (status === "away" || status === "offline") return "bg-plum opacity-50";
    if (status === "reconnecting") return "bg-honey animate-pulse";
    return "bg-[#7fc8b6]";
  }

  function presenceToneClass(live: Doc<"roomPresence"> | undefined, surface: "label" | "card" = "label") {
    const display = timerDisplay(live, now);
    if (live?.status === "away" || live?.status === "offline") {
      return surface === "card" ? "bg-[#eee7ef]" : "bg-[#f3edf3]";
    }
    if (display.state === "running") {
      return surface === "card" ? "bg-[#d7efe7]" : "bg-[#e3f6ef]";
    }
    if (display.state === "paused") {
      return surface === "card" ? "bg-[#fff2bf]" : "bg-[#fff7d8]";
    }
    return surface === "card" ? "bg-paper" : "bg-paper";
  }

  function todayStartMs() {
    return dayStartMs(now);
  }

  function sessionsForMember(memberId: Id<"roomMembers"> | undefined) {
    if (!memberId) return [];
    return sessions.filter((session) => session.memberId === memberId);
  }

  function todaySecondsFor(memberId: Id<"roomMembers"> | undefined, live: Doc<"roomPresence"> | undefined) {
    const start = todayStartMs();
    const resetStart = memberId === identity?.memberId && currentDailyResetAt ? Math.max(start, currentDailyResetAt) : start;
    const recorded = recordedSecondsForWindow(sessions, memberId, resetStart, now);
    return recorded + liveSecondsForWindow(live, resetStart, now);
  }

  function recordedTodaySecondsFor(memberId: Id<"roomMembers"> | undefined, excludeClientRecordId?: string | null) {
    const start = todayStartMs();
    const resetStart = memberId === identity?.memberId && currentDailyResetAt ? Math.max(start, currentDailyResetAt) : start;
    const includedSessions = excludeClientRecordId
      ? sessions.filter((session) => session.clientRecordId !== excludeClientRecordId)
      : sessions;
    return recordedSecondsForWindow(includedSessions, memberId, resetStart, now);
  }

  function currentUnsavedProductiveSeconds() {
    if (!sessionStartedAt || timerChoice === "status") return 0;
    const resetStart = currentDailyResetAt ? Math.max(todayStartMs(), currentDailyResetAt) : todayStartMs();
    if (timerChoice === "stopwatch") {
      if (sessionStartedAt >= resetStart) return Math.max(0, visibleElapsedSeconds);
      return Math.max(0, Math.floor((now - resetStart) / 1000));
    }
    const elapsed = Math.max(0, (sessionTargetSeconds || timerDurationSeconds) - visibleRemainingSeconds);
    if (sessionStartedAt >= resetStart) return elapsed;
    const sinceStart = Math.floor((now - resetStart) / 1000);
    return Math.max(0, Math.min(elapsed, sinceStart));
  }

  const myTodaySeconds = recordedTodaySecondsFor(identity?.memberId, sessionStartedAt ? currentSessionRecordIdRef.current : null) + currentUnsavedProductiveSeconds();
  const myEditableSessions = editableSessionsForMember(sessions, identity?.memberId);
  const hasSessionProgress = timerChoice === "stopwatch"
    ? visibleElapsedSeconds > 0 || elapsedSeconds > 0 || sessionStartedAt !== null
    : visibleRemainingSeconds !== timerDurationSeconds || sessionStartedAt !== null;
  const statusInputDisabled = statusInputDisabledForTimerChoice(timerChoice);

  function memberColor(memberId: Id<"roomMembers"> | undefined) {
    const index = Math.max(0, members.findIndex((member) => member._id === memberId));
    return tagPalette[index % tagPalette.length];
  }

  function noteColor(note: Doc<"roomNotes">) {
    return noteColorOptions.find((color) => color === note.color) ?? noteColorOptions[0];
  }

  function noteFont(note: Doc<"roomNotes">) {
    return noteFontOptions.find((font) => font.id === note.font) ?? noteFontOptions[0];
  }

  function noteTitle(note: Doc<"roomNotes">) {
    return noteTitleDrafts[note._id] ?? note.title ?? ((note.visibility ?? "personal") === "personal" ? "Private note" : "Room note");
  }

  function friendPresenceLabel(friend: NonNullable<typeof friendsState>["friends"][number]) {
    const live = friend.presence;
    if (!live || live.status === "offline") return "Offline";
    const roomName = friend.room?.name ? ` in ${friend.room.name}` : "";
    if (live.status === "focusing") return `Focusing${roomName}`;
    if (live.status === "break") return `On break${roomName}`;
    if (live.status === "away") return `Away${roomName}`;
    return `Available${roomName}`;
  }

  function isNudgeBlocked(profileId: Id<"profiles">, kind: "invite" | "joinRequest") {
    return (sentNudgeUntil[`${profileId}:${kind}`] ?? 0) > now;
  }

  function sessionBarsFor(memberId: Id<"roomMembers"> | undefined) {
    const recent = sessionsForMember(memberId).slice(-7);
    if (recent.length === 0) return [];
    const maxDuration = Math.max(...recent.map((session) => session.durationSeconds), 60);
    return recent.map((session) => Math.max(12, Math.round((session.durationSeconds / maxDuration) * 100)));
  }

  function renderHomeSocialPanel() {
    if (!isAuthenticated) return null;
    return (
      <section className="border-2 border-ink bg-white p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 font-pixel text-[10px] uppercase text-teal">
            <Users className="size-4 shrink-0" />
            Friends
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {accountSocialSections.map((section) => (
              <span
                key={section.key}
                className={clsx(
                  "border-2 border-ink px-1.5 py-0.5 text-[10px] font-black uppercase",
                  section.tone === "waiting" ? "bg-honey" : section.tone === "ready" ? "bg-[#d7efe7]" : "bg-paper text-plum",
                )}
              >
                {section.count}
              </span>
            ))}
          </div>
        </div>

        {friendsState === undefined ? (
          <div className="grid h-20 place-items-center border-2 border-dashed border-ink bg-paper text-sm font-black text-plum">
            Loading friends...
          </div>
        ) : (
          <div className="grid gap-2">
            {(friendsState.friends.length > 0) ? (
              <div className="grid max-h-36 gap-1 overflow-y-auto pr-1">
                {friendsState.friends.slice(0, 6).map((friend) => {
                  const friendship = friend.friendship;
                  return (
                    <div key={friend.profile._id} className="grid grid-cols-[minmax(0,1fr)_32px] items-center gap-1 border-2 border-ink bg-paper p-2 text-xs font-black">
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className={clsx("size-2.5 shrink-0 border-2 border-ink", presenceDotClass(friend.presence?.status as PresenceStatus | undefined))} />
                          <span className="truncate">{friend.profile.displayName}</span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-plum">{friendPresenceLabel(friend)}</div>
                      </div>
                      {friendship ? (
                        <button type="button" onClick={() => void removeFriendship(friendship._id, friend.profile.displayName)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label={`Remove ${friend.profile.displayName}`}>
                          <UserX className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="border-2 border-dashed border-ink bg-paper px-3 py-3 text-center text-sm font-black text-plum">
                Add a friend by display name from the account menu.
              </div>
            )}

            {(friendsState.incoming.length > 0 || friendsState.outgoing.length > 0 || friendsState.roomInvites.length > 0) ? (
              <div className="grid gap-1">
                {friendsState.incoming.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_28px_28px] items-center gap-1 border-2 border-ink bg-[#fff2bf] p-2 text-xs font-black">
                    <span className="truncate">{profile.displayName} sent a friend request</span>
                    <button type="button" onClick={() => void respondFriend(request._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white" aria-label="Accept friend request">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondFriend(request._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Decline friend request">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {friendsState.outgoing.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_28px] items-center gap-1 border-2 border-ink bg-white p-2 text-xs font-black">
                    <span className="truncate">{outgoingFriendRequestCopy(profile.displayName)}</span>
                    <button type="button" onClick={() => void cancelOutgoingFriendRequest(request._id)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Cancel friend request">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {friendsState.roomInvites.map(({ invite, profile, room, expired, closed }) => (
                  <div key={invite._id} className={clsx("grid grid-cols-[minmax(0,1fr)_28px_28px] items-center gap-1 border-2 border-ink p-2 text-xs font-black", expired || closed ? "bg-[#e8dfcf] text-plum" : "bg-honey")}>
                    <span className="truncate">{profile.displayName} invited you to {room?.name ?? "a room"}</span>
                    <button type="button" disabled={expired || closed} onClick={() => void respondRoomInvite(invite._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white disabled:opacity-40" aria-label="Accept room invite">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondRoomInvite(invite._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Dismiss room invite">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </section>
    );
  }

  function renderNotificationCenter() {
    if (!notificationPresence.mounted) return null;
    return (
      <>
        <button type="button" tabIndex={-1} className="fixed inset-0 z-[60] cursor-default bg-transparent" aria-label="Dismiss notifications" onClick={() => { playSound("close"); setNotificationsOpen(false); }} />
        <div className={motionPanel(notificationPresence.open, "fixed right-3 top-[84px] z-[70] w-[min(420px,calc(100vw-1.5rem))] border-4 border-ink bg-paper shadow-pixel")}>
          <div className="flex h-12 items-center justify-between border-b-4 border-ink bg-honey px-3">
            <div className="font-pixel text-[12px] uppercase">Notifs</div>
            <button type="button" onClick={() => { playSound("close"); setNotificationsOpen(false); }} className="grid size-8 place-items-center border-2 border-ink bg-white" aria-label="Close notifications">
              <X className="size-4" />
            </button>
          </div>
          <div className="max-h-[70dvh] overflow-y-auto p-3">
            <button
              type="button"
              onClick={() => void toggleDnd()}
              className={clsx("mb-3 flex h-11 w-full items-center justify-between border-4 border-ink px-3 text-sm font-black uppercase", dndEnabled ? "bg-night text-white" : "bg-white")}
            >
              <span className="flex items-center gap-2">
                <Moon className="size-4" />
                DND
              </span>
              <span>{dndEnabled ? "On" : "Off"}</span>
            </button>

            {unreadChats > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setRightPanelSurface("chat");
                  setRightPanelExpanded(true);
                  setMobilePanelTab("chat");
                  setMobilePanelExpanded(true);
                  setNotificationsOpen(false);
                  scrollChatToBottom();
                }}
                className="mb-2 flex w-full items-center justify-between border-2 border-ink bg-[#fff2bf] p-2 text-left text-sm font-black"
              >
                <span>{unreadChats} unread chat {unreadChats === 1 ? "message" : "messages"}</span>
                <MessageCircle className="size-4" />
              </button>
            ) : null}

            {(friendsState?.incoming.length ?? 0) > 0 ? (
              <div className="mb-2 space-y-1">
                {friendsState?.incoming.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 border-2 border-ink bg-[#fff2bf] p-2 text-xs font-black">
                    <span className="truncate">{profile.displayName} sent a friend request</span>
                    <button type="button" onClick={() => void respondFriend(request._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white" aria-label="Accept friend">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondFriend(request._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Decline friend">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {(friendsState?.roomInvites.length ?? 0) > 0 ? (
              <div className="space-y-1">
                {friendsState?.roomInvites.map(({ invite, profile, room, expired, closed }) => (
                  <div key={invite._id} className={clsx("grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 border-2 border-ink p-2 text-xs font-black", expired || closed ? "bg-[#e8dfcf] text-plum" : "bg-honey")}>
                    <span className="truncate">
                      {expired || closed
                        ? `${profile.displayName}'s room invite expired`
                        : `${profile.displayName} ${invite.kind === "invite" ? "invited you" : "asked you to join"}: ${room?.name ?? "Room"}`}
                    </span>
                    <button type="button" disabled={expired || closed} onClick={() => void respondRoomInvite(invite._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white disabled:opacity-40" aria-label="Join room">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondRoomInvite(invite._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Dismiss invite">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {canManageRoom && joinRequests.length > 0 ? (
              <div className="mt-2 space-y-1">
                {joinRequests.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 border-2 border-ink bg-[#fff2bf] p-2 text-xs font-black">
                    <span className="truncate">{profile.displayName} wants to join</span>
                    <button type="button" onClick={() => void respondRoomJoin(request._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white" aria-label="Accept room join request">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondRoomJoin(request._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Decline room join request">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {waitingNotificationCount === 0 ? (
              <div className="border-2 border-dashed border-ink p-3 text-sm font-black text-plum">
                Nothing waiting.
              </div>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  function renderAuthPopup() {
    if (!authPresence.mounted) return null;
    const authTitle = authFlow === "signIn"
      ? "Sign in"
      : authFlow === "signUp"
        ? "Create account"
        : authFlow === "reset"
          ? "Reset password"
          : "Set new password";
    const needsPassword = authFlow !== "reset";
    const needsPasswordConfirmation = authFlow === "signUp" || authFlow === "resetVerification";
    const passwordPlaceholder = authFlow === "resetVerification" ? "New password" : "Password";
    const submitLabel = authFlow === "signIn"
      ? "Sign in"
      : authFlow === "signUp"
        ? "Create"
        : authFlow === "reset"
          ? "Send reset link"
          : "Save password";
    return (
      <>
        <button type="button" tabIndex={-1} className={motionBackdrop(authPresence.open, "fixed inset-0 z-[75] cursor-default bg-[rgba(34,27,36,0.28)]")} aria-label="Dismiss sign in" onClick={() => setAuthOpen(false)} />
        <div className={motionPanel(authPresence.open, "fixed right-3 top-[84px] z-[80] w-[min(420px,calc(100vw-1.5rem))] border-4 border-ink bg-paper shadow-pixel")}>
          <div className="flex h-12 items-center justify-between border-b-4 border-ink bg-[#fff2bf] px-3">
            <div className="font-pixel text-[12px] uppercase">{authTitle}</div>
            <PixelTooltip label="Close" align="right">
              <button type="button" onClick={() => setAuthOpen(false)} className="grid size-8 place-items-center border-2 border-ink bg-white" aria-label="Close sign in">
                <X className="size-4" />
              </button>
            </PixelTooltip>
          </div>
          <form onSubmit={submitAuth} className="space-y-3 p-3">
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              inputMode="email"
              maxLength={254}
              defaultValue={authFlow === "resetVerification" ? routeAuthEmail : ""}
              placeholder="Email"
              className="h-12 w-full border-4 border-ink bg-white px-3 font-black outline-none"
            />
            {needsPassword ? (
              <input
                name="password"
                type="password"
                autoComplete={authFlow === "signIn" ? "current-password" : "new-password"}
                required
                minLength={needsPasswordConfirmation ? 12 : undefined}
                placeholder={passwordPlaceholder}
                className="h-12 w-full border-4 border-ink bg-white px-3 font-black outline-none"
              />
            ) : null}
            {needsPasswordConfirmation ? (
              <>
                <input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  placeholder="Enter password again"
                  className="h-12 w-full border-4 border-ink bg-white px-3 font-black outline-none"
                />
                <p className="text-xs font-bold leading-5 text-plum">Password needs {authPasswordRules.join(", ")}.</p>
              </>
            ) : null}
            {authFlow === "reset" ? (
              <p className="text-xs font-bold leading-5 text-plum">We will email a reset link if this account exists.</p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleAuthFlow}
                className="h-11 border-4 border-ink bg-white font-pixel text-[10px] uppercase"
              >
                {authFlow === "signIn" ? "Create account" : "Sign in"}
              </button>
              <button disabled={authSubmitting} className="h-11 border-4 border-ink bg-plum font-pixel text-[10px] uppercase text-white disabled:cursor-wait disabled:opacity-70">
                {submitLabel}
              </button>
            </div>
            {authFlow === "signIn" ? (
              <button type="button" onClick={() => { setAuthError(""); setAuthFlow("reset"); }} className="w-full text-center font-pixel text-[9px] uppercase text-teal">
                Forgot password?
              </button>
            ) : authFlow === "reset" || authFlow === "resetVerification" ? (
              <button type="button" onClick={() => { setAuthError(""); setAuthFlow("signIn"); }} className="w-full text-center font-pixel text-[9px] uppercase text-teal">
                Back to sign in
              </button>
            ) : null}
            {authError ? <p className="text-sm font-bold text-[#b13b3b]">{authError}</p> : null}
          </form>
        </div>
      </>
    );
  }

  function renderAccountPopup() {
    if (!accountPresence.mounted) return null;
    return (
      <>
        <button type="button" tabIndex={-1} className={motionBackdrop(accountPresence.open, "fixed inset-0 z-[75] cursor-default bg-[rgba(34,27,36,0.22)]")} aria-label="Dismiss account menu" onClick={() => setAccountOpen(false)} />
        <div className={motionPanel(accountPresence.open, "fixed right-3 top-[84px] z-[80] w-[min(440px,calc(100vw-1.5rem))] border-4 border-ink bg-paper shadow-pixel")}>
          <div className="flex h-12 items-center justify-between border-b-4 border-ink bg-[#d7efe7] px-3">
            <div className="font-pixel text-[12px] uppercase">{isAuthenticated ? "Account" : "Profile"}</div>
            <PixelTooltip label="Close" align="right">
              <button type="button" onClick={() => setAccountOpen(false)} className="grid size-8 place-items-center border-2 border-ink bg-white" aria-label="Close account menu">
                <X className="size-4" />
              </button>
            </PixelTooltip>
          </div>
          <div className="max-h-[78dvh] space-y-3 overflow-y-auto p-3">
            <form onSubmit={isAuthenticated ? saveAccountSettings : saveGuestProfileSettings} className="space-y-3 border-2 border-ink bg-white p-3">
              <div className="font-pixel text-[10px] uppercase text-teal">{isAuthenticated ? "Signed in" : "Profile"}</div>
              <label className="block">
                <span className="font-pixel text-[9px] uppercase text-plum">Display name</span>
                <input
                  value={profileName}
                  onChange={(event) => setProfileName(event.target.value)}
                  maxLength={32}
                  className="mt-1 h-10 w-full border-2 border-ink bg-paper px-2 text-sm font-black outline-none"
                />
              </label>
              <p className="text-xs font-black leading-5 text-plum">
                {isAuthenticated
                  ? "This is the name people see across your rooms, diary, and friends."
                  : "This is the name people see in rooms. You can change it anytime from this profile button."}
              </p>
              <div className="grid grid-cols-2 gap-1">
                {avatarPacks.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setAvatarPack(pack.id)}
                    className={clsx("h-9 border-2 border-ink px-1 font-pixel text-[8px] uppercase", avatarPack === pack.id ? "bg-honey" : "bg-paper")}
                    aria-pressed={avatarPack === pack.id}
                  >
                    {pack.label}
                  </button>
                ))}
              </div>
              <button disabled={accountSettingsBusy || !profileName.trim()} className="h-10 w-full border-4 border-ink bg-moss font-pixel text-[10px] uppercase text-white disabled:opacity-50">
                {accountSettingsBusy ? "Saving..." : isAuthenticated ? "Save account" : "Save profile"}
              </button>
            </form>
            {!isAuthenticated ? (
              <section className="space-y-3 border-2 border-ink bg-white p-3">
                <div className="font-pixel text-[10px] uppercase text-teal">Keep this across devices</div>
                <p className="text-xs font-black leading-5 text-plum">
                  Sign in when you want your name, diary, friends, and rooms to follow your account.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => openAuthFromProfile("signIn")} className="h-10 border-2 border-ink bg-white font-pixel text-[10px] uppercase">
                    Sign in
                  </button>
                  <button type="button" onClick={() => openAuthFromProfile("signUp")} className="h-10 border-2 border-ink bg-honey font-pixel text-[10px] uppercase">
                    Create account
                  </button>
                </div>
              </section>
            ) : null}
            {isAuthenticated ? (
              <>
                <form onSubmit={submitFriendRequest} className="grid grid-cols-[minmax(0,1fr)_44px] border-4 border-ink bg-white">
              <input
                value={friendName}
                onChange={(event) => setFriendName(event.target.value)}
                maxLength={32}
                className="h-11 min-w-0 px-2 text-sm font-black outline-none"
                placeholder="Friend display name"
              />
              <button disabled={!friendName.trim() || Boolean(friendBusy)} className="grid h-11 place-items-center shadow-[inset_4px_0_0_#221b24] bg-[#7fc8b6] disabled:opacity-50" aria-label="Add friend">
                <UserPlus className="size-4" />
              </button>
                </form>
                <section className="border-2 border-ink bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="font-pixel text-[10px] uppercase text-teal">Room history</div>
                <span className="text-xs font-black uppercase text-plum">{roomHistory?.length ?? 0}</span>
              </div>
              {roomHistory === undefined ? (
                <div className="grid h-20 place-items-center border-2 border-dashed border-ink bg-paper text-sm font-black text-plum">
                  Loading rooms...
                </div>
              ) : roomHistory.length > 0 ? (
                <div className="grid max-h-72 gap-2 overflow-y-auto pr-1">
                  {roomHistory.map((entry) => {
                    const expanded = expandedHistoryRoomId === entry.room._id;
                    return (
                      <article key={entry.room._id} className="border-2 border-ink bg-paper">
                        <button
                          type="button"
                          onClick={() => setExpandedHistoryRoomId(expanded ? null : entry.room._id)}
                          className="w-full p-2 text-left"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate font-pixel text-[10px] uppercase text-teal">{entry.room.name}</div>
                              <div className="mt-1 truncate text-xs font-black text-plum">
                                {entry.members.map((member) => member.displayName).join(", ") || "Only you"}
                              </div>
                            </div>
                            <div className="shrink-0 text-right text-xs font-black tabular-nums">
                              <div>{formatClock(entry.totalSeconds)}</div>
                              <div className="mt-1 uppercase text-[#7a6177]">{entry.sessions.length} sessions</div>
                            </div>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-black uppercase text-[#7a6177]">
                            <span>Joined {formatShortDateTime(entry.membership.joinedAt)}</span>
                            <span>Last {formatShortDateTime(entry.lastActivityAt)}</span>
                            <span>{entry.room.joinState}</span>
                          </div>
                        </button>
                        {expanded ? (
                          <div className="border-t-2 border-ink bg-white p-2">
                            <div className="mb-2 grid gap-1 text-[11px] font-black text-plum">
                              <div>Name: {entry.room.name}</div>
                              <div>People: {entry.members.map((member) => `${member.displayName} (${member.role})`).join(", ")}</div>
                              {entry.room.closedAt ? <div>Closed: {formatShortDateTime(entry.room.closedAt)}</div> : null}
                            </div>
                            {entry.sessions.length > 0 ? (
                              <div className="grid gap-1">
                                {entry.sessions.map((session) => (
                                  <div key={session._id} className="border-2 border-ink bg-paper p-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="truncate text-xs font-black text-ink">{session.label?.trim() || sessionDefaultName(session)}</div>
                                        <div className="mt-1 text-[10px] font-black uppercase text-[#7a6177]">
                                          {session.mode} · {session.trackingMode} · {formatShortDateTime(session.startedAt)}
                                          {session.endedAt ? ` - ${formatShortDateTime(session.endedAt)}` : ""}
                                        </div>
                                      </div>
                                      <span className="shrink-0 text-xs font-black tabular-nums">{formatClock(session.durationSeconds)}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="border-2 border-dashed border-ink bg-paper p-3 text-center text-sm font-black text-plum">
                                No saved sessions in this room.
                              </div>
                            )}
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="grid h-20 place-items-center border-2 border-dashed border-ink bg-paper px-3 text-center text-sm font-black text-plum">
                  Rooms you join while signed in will show up here.
                </div>
              )}
                </section>
                {(friendsState?.friends.length ?? 0) > 0 ? (
              <div className="max-h-44 space-y-1 overflow-y-auto">
                {friendsState?.friends.map((friend) => (
                  <div key={friend.profile._id} className="grid grid-cols-[minmax(0,1fr)_32px_32px] items-center gap-1 border-2 border-ink bg-white p-2 text-xs font-black">
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={clsx("size-2.5 shrink-0 border-2 border-ink", presenceDotClass(friend.presence?.status as PresenceStatus | undefined))} />
                        <span className="truncate">{friend.profile.displayName}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-plum">{friendPresenceLabel(friend)}</div>
                    </div>
                    <button type="button" disabled={!identity || isNudgeBlocked(friend.profile._id, "invite")} onClick={() => void sendFriendToRoom(friend.profile._id, "invite")} className="grid size-7 place-items-center border-2 border-ink bg-honey disabled:opacity-45" aria-label="Invite friend here">
                      <Mail className="size-3.5" />
                    </button>
                    <button type="button" disabled={!friend.friendship || friendBusy === friend.friendship._id} onClick={() => friend.friendship ? void removeFriendship(friend.friendship._id, friend.profile.displayName) : undefined} className="grid size-7 place-items-center border-2 border-ink bg-peach disabled:opacity-45" aria-label="Remove friend">
                      <UserX className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
                ) : null}
                {(friendsState?.outgoing.length ?? 0) > 0 ? (
              <div className="space-y-1">
                <div className="font-pixel text-[10px] uppercase text-teal">Sent requests</div>
                {friendsState?.outgoing.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_32px] items-center gap-1 border-2 border-ink bg-white p-2 text-xs font-black">
                    <span className="truncate">{outgoingFriendRequestCopy(profile.displayName)}</span>
                    <button type="button" disabled={friendBusy === request._id} onClick={() => void cancelOutgoingFriendRequest(request._id)} className="grid size-7 place-items-center border-2 border-ink bg-peach disabled:opacity-45" aria-label="Cancel friend request">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
                ) : null}
                {identity && (friendsState?.friends.length ?? 0) > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  className="flex h-10 items-center justify-center gap-2 border-2 border-ink bg-honey font-pixel text-[9px] uppercase"
                >
                  <Bell className="size-4" />
                  Notifs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobilePanelTab("friends");
                    setMobilePanelExpanded(true);
                    setAccountOpen(false);
                  }}
                  className="flex h-10 items-center justify-center gap-2 border-2 border-ink bg-[#7fc8b6] font-pixel text-[9px] uppercase"
                >
                  <Users className="size-4" />
                  Friends pane
                </button>
              </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => void signOutOfAccount()}
                  className="flex h-11 w-full items-center justify-center gap-2 border-4 border-ink bg-peach font-pixel text-[10px] uppercase shadow-pixel-sm active:translate-y-1 active:shadow-none"
                >
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  function renderGuestNamePrompt() {
    if (!guestNamePromptPresence.mounted) return null;
    return (
      <div className={motionBackdrop(guestNamePromptPresence.open, "fixed inset-0 z-[90] grid place-items-center bg-[rgba(34,27,36,0.42)] p-4")}>
        <form
          onSubmit={submitGuestNamePrompt}
          className={motionPanel(guestNamePromptPresence.open, "w-full max-w-sm border-4 border-ink bg-paper p-4 text-left shadow-pixel")}
        >
          <div className="font-pixel text-lg uppercase text-ink">Choose your name</div>
          <p className="mt-2 text-sm font-black leading-5 text-plum">
            This is what people will see when you invite them in.
          </p>
          <label className="mt-4 block">
            <span className="font-pixel text-[10px] uppercase text-teal">Your name</span>
            <input
              value={profileName}
              onChange={(event) => {
                setProfileName(event.target.value);
                setDisplayName(event.target.value);
              }}
              autoFocus
              maxLength={32}
              className="mt-2 h-12 w-full border-4 border-ink bg-white px-3 text-base font-black outline-none"
            />
          </label>
          <button disabled={Boolean(busy) || !profileName.trim()} className="mt-4 h-12 w-full border-4 border-ink bg-moss font-pixel text-[11px] uppercase text-white disabled:cursor-wait disabled:opacity-60">
            {busy ? "Opening..." : "Enter your room"}
          </button>
        </form>
      </div>
    );
  }

  function placeStatsCard(memberId: Id<"roomMembers">, element: HTMLElement) {
    if (
      typeof window !== "undefined" &&
      (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(max-width: 767px)").matches)
    ) return;
    if (statsHideTimerRef.current !== null) {
      window.clearTimeout(statsHideTimerRef.current);
      statsHideTimerRef.current = null;
    }
    const rect = element.getBoundingClientRect();
    const cardWidth = 256;
    const cardHeight = 252;
    const gap = 12;
    const margin = 8;
    const showLeft = rect.left + rect.width / 2 > window.innerWidth / 2;
    const preferredLeft = showLeft ? rect.left - cardWidth - gap : rect.right + gap;
    const left = Math.max(margin, Math.min(window.innerWidth - cardWidth - margin, preferredLeft));
    const preferredTop = rect.top + rect.height / 2 - cardHeight / 2;
    const top = Math.max(margin, Math.min(window.innerHeight - cardHeight - margin, preferredTop));
    setStatsAnchor({ memberId, left, top, exiting: false });
  }

  function hideStatsCard(memberId: Id<"roomMembers">) {
    setStatsAnchor((current) => {
      if (!current || current.memberId !== memberId) return current;
      return { ...current, exiting: true };
    });
    if (statsHideTimerRef.current !== null) {
      window.clearTimeout(statsHideTimerRef.current);
    }
    statsHideTimerRef.current = window.setTimeout(() => {
      setStatsAnchor((current) => (current?.memberId === memberId && current.exiting ? null : current));
      statsHideTimerRef.current = null;
    }, 180);
  }

  function renderMemberStatsCard(member: Doc<"roomMembers">, live: Doc<"roomPresence"> | undefined, className = "", style?: CSSProperties) {
    const display = timerDisplay(live, now);
    const joinedSeconds = Math.max(0, Math.floor((now - member.joinedAt) / 1000));
    return (
      <MemberStatsCard
        barHeights={sessionBarsFor(member._id)}
        cardToneClass={presenceToneClass(live, "card")}
        className={className}
        display={display}
        joinedSeconds={joinedSeconds}
        name={memberName(member, profiles)}
        sprite={memberSprite(live, displayAvatarPack(member))}
        statusText={memberStatusText(live)}
        style={style}
        timerIcon={timerStateIcon(display)}
        todaySeconds={todaySecondsFor(member._id, live)}
      />
    );
  }

  function renderFloatingStatsCard() {
    if (!statsAnchor) return null;
    const member = members.find((item) => item._id === statsAnchor.memberId);
    if (!member) return null;
    const live = presence.find((item) => item.memberId === member._id);
    return renderMemberStatsCard(
      member,
      live,
      clsx(
        "fixed z-[120]",
        statsAnchor.exiting
          ? "translate-y-1 scale-[0.98] opacity-0 blur-md"
          : "animate-[pixel-panel-in_160ms_ease-out] translate-y-0 scale-100 opacity-100 blur-0",
      ),
      { left: statsAnchor.left, top: statsAnchor.top },
    );
  }

  function renderMemberDetailsDialog() {
    const member = members.find((item) => item._id === detailMemberId);
    if (!member) return null;
    const rawLive = presence.find((item) => item.memberId === member._id);
    const live = effectivePresenceFor(member, rawLive);
    const display = timerDisplay(live, now);
    const history = sessionHistoryForMember(sessions, member._id);
    return (
      <MemberDetailsDialog
        action={canManageRoom && member._id !== identity?.memberId ? (
          <button
            type="button"
            onClick={() => void kickRoomMember(member)}
            disabled={friendBusy === member._id}
            className="flex h-11 w-full items-center justify-center gap-2 border-4 border-ink bg-peach font-pixel text-[10px] uppercase shadow-pixel-sm transition-colors hover:bg-[#df6059] disabled:opacity-60"
          >
            <UserX className="size-4" />
            {friendBusy === member._id ? "Removing..." : "Kick from room"}
          </button>
        ) : null}
        display={display}
        history={history}
        joinedSeconds={Math.max(0, Math.floor((now - member.joinedAt) / 1000))}
        name={memberName(member, profiles)}
        onClose={() => setDetailMemberId(null)}
        presence={detailPresence}
        sprite={memberSprite(live, displayAvatarPack(member))}
        statusText={memberStatusText(live)}
        totalSeconds={history.reduce((total, item) => total + item.durationSeconds, 0)}
      />
    );
  }

  function renderMusicPanel() {
    if (!ambiencePresence.mounted) return null;
    const track = currentLofiTrack();
    const ambientSliders: Array<{
      enabledKey: keyof MusicPlayerSettings;
      icon: typeof Headphones;
      label: string;
      volumeKey: keyof MusicPlayerSettings;
    }> = [
      { enabledKey: "rainEnabled", icon: CloudRain, label: "Rain", volumeKey: "rainVolume" },
      { enabledKey: "windEnabled", icon: Waves, label: "Wind", volumeKey: "windVolume" },
      { enabledKey: "noiseEnabled", icon: Sparkles, label: "White noise", volumeKey: "noiseVolume" },
    ];
    return (
      <div className={motionBackdrop(ambiencePresence.open, "fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4")} role="button" tabIndex={-1} aria-label="Close music player" onClick={() => { playSound("close"); setAmbienceOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setAmbienceOpen(false); } }}>
        <div className={motionPanel(ambiencePresence.open, "max-h-[calc(100vh-2rem)] w-full max-w-2xl cursor-auto overflow-y-auto border-4 border-ink bg-paper shadow-pixel")} role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
          <div className="flex items-center justify-between gap-3 border-b-4 border-ink bg-white p-3">
            <div className="flex items-center gap-2 font-pixel text-sm uppercase text-teal">
              <Music2 className="size-5" />
              Music player
            </div>
            <button type="button" onClick={() => { playSound("close"); setAmbienceOpen(false); }} className="grid size-9 place-items-center border-2 border-ink bg-paper" aria-label="Close music player">
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-3 p-3">
            <div className="border-4 border-ink bg-night p-3 text-white">
              <label className="grid gap-2">
                <span className="flex items-center justify-between gap-3 font-pixel text-[10px] uppercase">
                  Output volume
                  <span>{Math.round(musicSettings.masterVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={musicSettings.masterVolume}
                  onChange={(event) => updateMusicSettings({ masterVolume: Number(event.target.value) })}
                  className="w-full accent-[#ffd166]"
                />
              </label>
            </div>

            <section className={clsx("border-4 border-ink p-3", musicSettings.lofiPlaying ? "bg-white" : "bg-[#e8e2d6]")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-pixel text-[11px] uppercase text-teal">Lofi tracks</div>
                  <div className="mt-1 truncate text-lg font-black">{track.title}</div>
                  <div className="truncate text-xs font-black uppercase text-plum">{track.artist} · {track.license}</div>
                </div>
                <div className={clsx("shrink-0 border-4 border-ink px-3 py-2 font-pixel text-[9px] uppercase", musicSettings.lofiPlaying ? "bg-[#d7efe7] text-teal" : "bg-paper text-plum")}>
                  {musicSettings.lofiPlaying ? "Playing" : "Paused"}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-[1fr_1.35fr_1fr] border-4 border-ink bg-paper">
                <button type="button" onClick={() => chooseRelativeTrack(-1)} className="grid h-12 place-items-center border-r-4 border-ink" aria-label="Previous lofi track"><SkipBack className="size-5" /></button>
                <button type="button" onClick={() => updateMusicSettings({ lofiPlaying: !musicSettings.lofiPlaying })} className={clsx("grid h-12 place-items-center border-r-4 border-ink", musicSettings.lofiPlaying ? "bg-[#f0a06d]" : "bg-moss text-white")} aria-label={musicSettings.lofiPlaying ? "Pause lofi" : "Play lofi"}>
                  {musicSettings.lofiPlaying ? <Pause className="size-5" /> : <Play className="size-6" />}
                </button>
                <button type="button" onClick={() => chooseRelativeTrack(1)} className="grid h-12 place-items-center" aria-label="Next lofi track"><SkipForward className="size-5" /></button>
              </div>
              <label className="mt-3 grid gap-2">
                <span className="flex items-center justify-between gap-3 font-pixel text-[10px] uppercase text-teal">
                  Position
                  <span className="text-ink">{formatClock(lofiCurrentTime)} / {lofiDuration > 0 ? formatClock(lofiDuration) : "--:--"}</span>
                </span>
                <input
                  type="range"
                  min="0"
                  max={Math.max(1, Math.floor(lofiDuration))}
                  step="1"
                  value={Math.min(Math.floor(lofiCurrentTime), Math.max(1, Math.floor(lofiDuration)))}
                  onChange={(event) => seekLofiTrack(Number(event.target.value))}
                  className="w-full accent-[#5b9854]"
                />
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button type="button" onClick={restartLofiTrack} className="flex h-9 items-center justify-center gap-2 border-4 border-ink bg-white font-pixel text-[9px] uppercase" aria-label="Restart lofi"><TimerReset className="size-3.5" />Restart</button>
                <button type="button" onClick={() => updateMusicSettings({ lofiLoop: !musicSettings.lofiLoop })} className={clsx("flex h-9 items-center justify-center gap-2 border-4 border-ink font-pixel text-[9px] uppercase", musicSettings.lofiLoop ? "bg-honey" : "bg-white")} aria-label="Loop lofi" aria-pressed={musicSettings.lofiLoop}><Repeat className="size-3.5" />Loop</button>
                <button type="button" onClick={() => updateMusicSettings({ lofiShuffle: !musicSettings.lofiShuffle })} className={clsx("flex h-9 items-center justify-center gap-2 border-4 border-ink font-pixel text-[9px] uppercase", musicSettings.lofiShuffle ? "bg-honey" : "bg-white")} aria-label="Shuffle lofi" aria-pressed={musicSettings.lofiShuffle}><Shuffle className="size-3.5" />Shuffle</button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <label className="block">
                  <span className="font-pixel text-[10px] uppercase text-teal">Track</span>
                  <select value={musicSettings.lofiTrackId} onChange={(event) => updateMusicSettings({ lofiTrackId: event.target.value })} className="mt-2 h-11 w-full border-4 border-ink bg-paper px-2 text-sm font-black outline-none">
                    {lofiTracks.map((item) => <option key={item.id} value={item.id}>{item.title} · {item.artist}</option>)}
                  </select>
                </label>
              </div>
              <label className="mt-3 grid gap-2">
                <span className="flex items-center justify-between gap-3 font-pixel text-[10px] uppercase text-teal">Lofi volume <span className="text-ink">{Math.round(musicSettings.lofiVolume * 100)}%</span></span>
                <input type="range" min="0" max="1" step="0.01" value={musicSettings.lofiVolume} onChange={(event) => updateMusicSettings({ lofiVolume: Number(event.target.value) })} className="w-full accent-[#5b9854]" />
              </label>
            </section>

            <section className={clsx("border-4 border-ink p-3", musicSettings.ambientPlaying ? "bg-white" : "bg-[#e8e2d6]")}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="font-pixel text-[11px] uppercase text-teal">Ambient generator</div>
                <button
                  type="button"
                  onClick={() => updateMusicSettings({
                    ambientPlaying: !musicSettings.ambientPlaying,
                    ...(!musicSettings.ambientPlaying && !musicSettings.rainEnabled && !musicSettings.windEnabled && !musicSettings.noiseEnabled ? { rainEnabled: true } : {}),
                  })}
                  className={clsx("flex h-9 items-center gap-2 border-2 border-ink px-3 font-pixel text-[9px] uppercase", musicSettings.ambientPlaying ? "bg-moss text-white" : "bg-paper")}
                  aria-pressed={musicSettings.ambientPlaying}
                >
                  {musicSettings.ambientPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  {musicSettings.ambientPlaying ? "Pause" : "Play"}
                </button>
              </div>
              <div className="grid gap-2">
              {ambientSliders.map((item) => {
                const Icon = item.icon;
                const enabled = Boolean(musicSettings[item.enabledKey]);
                const volume = Number(musicSettings[item.volumeKey]);
                return (
                  <div key={item.label} className={clsx("grid gap-2 border-4 border-ink p-3", enabled ? "bg-white" : "bg-paper opacity-80")}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateMusicSettings({
                          [item.enabledKey]: !enabled,
                          ...(!enabled ? { ambientPlaying: true } : {}),
                        } as Partial<MusicPlayerSettings>)}
                        className={clsx("relative grid size-8 place-items-center border-2 border-ink", enabled ? "bg-honey" : "bg-paper")}
                        aria-label={`${enabled ? "Disable" : "Enable"} ${item.label}`}
                        aria-pressed={enabled}
                      >
                        <Icon className="size-4" />
                        {!enabled ? <X className="absolute size-7 text-peach" strokeWidth={3} /> : null}
                      </button>
                      <label className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-3 font-pixel text-[10px] uppercase text-teal">
                          {item.label}
                          <span className="text-ink">{Math.round(volume * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={volume}
                          onChange={(event) => updateMusicSettings({ [item.volumeKey]: Number(event.target.value) } as Partial<MusicPlayerSettings>)}
                          className="mt-2 w-full accent-[#5b9854]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  function renderRoomMembersPanel() {
    return (
      <>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="border-b-4 border-ink bg-paper p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="font-pixel text-[11px] uppercase text-teal">Members</div>
              <div className="border-2 border-ink bg-white px-2 py-1 text-xs font-black uppercase text-plum">
                {members.length} here
              </div>
            </div>
            {canManageRoom && joinRequests.length > 0 ? (
              <div className="space-y-1">
                {joinRequests.map(({ request, profile }) => (
                  <div key={request._id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 border-2 border-ink bg-[#fff2bf] p-2 text-xs font-black">
                    <span className="truncate">{profile.displayName} wants in</span>
                    <button type="button" onClick={() => void respondRoomJoin(request._id, true)} className="grid size-7 place-items-center border-2 border-ink bg-moss text-white" aria-label="Accept room join request">
                      <Check className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => void respondRoomJoin(request._id, false)} className="grid size-7 place-items-center border-2 border-ink bg-peach" aria-label="Decline room join request">
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              ) : null}
          </div>
          {members.map((member) => {
            const rawLive = presence.find((item) => item.memberId === member._id);
            const live = effectivePresenceFor(member, rawLive);
            const display = timerDisplay(live, now);
            const sprite = memberSprite(live, displayAvatarPack(member));
            const isMe = member._id === identity?.memberId;
            const selected = selectedMember?._id === member._id;
            const showInlineStatus = shouldShowInlineStatus({
              isMe,
              timerRunning: live?.timerRunning,
              statusMessage: live?.statusMessage,
              focusLabel: live?.focusLabel,
            });
            return (
              <button
                key={member._id}
                type="button"
                onClick={() => setSelectedMemberId(member._id)}
                onPointerEnter={(event) => placeStatsCard(member._id, event.currentTarget)}
                onPointerMove={(event) => placeStatsCard(member._id, event.currentTarget)}
                onPointerLeave={() => hideStatsCard(member._id)}
                onFocus={(event) => placeStatsCard(member._id, event.currentTarget)}
                onBlur={() => hideStatsCard(member._id)}
                className={clsx(
                  "relative grid w-full grid-cols-[70px_minmax(0,1fr)] gap-3 border-b-4 border-ink px-3 py-3 text-left text-base",
                  isMe && "bg-honey",
                  selected && "shadow-[inset_4px_0_0_#221b24]",
                )}
              >
                <div className="relative grid size-[70px] place-items-end border-4 border-ink bg-[#8ccfc0]">
                  {live?.audioActive ? (
                    <span className="absolute right-1 top-1 grid size-6 place-items-center border-2 border-ink bg-[#d7efe7] text-teal shadow-pixel-sm" aria-label="Listening to music">
                      <Headphones className="size-3.5" />
                    </span>
                  ) : null}
                  <PixelSprite animation={sprite} className="h-16 [image-rendering:pixelated]" />
                </div>
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={clsx("size-3 shrink-0 border-2 border-ink", presenceDotClass(live?.status as PresenceStatus | undefined))} />
                    <span className="truncate text-lg font-black">{memberName(member, profiles)} {isMe ? "(you)" : ""}</span>
                    {member.role === "owner" ? <span className="shrink-0 border-2 border-ink bg-honey px-1 text-[10px] font-black uppercase">Admin</span> : null}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm font-black text-teal">
                    <span className={clsx("grid size-6 shrink-0 place-items-center border-2 border-ink", display.state === "running" ? "bg-moss text-white" : display.state === "paused" ? "bg-honey" : "bg-white")}>
                      {timerStateIcon(display)}
                    </span>
                    <span className="truncate tabular-nums">{display.text || "Idle"}</span>
                  </div>
                  {showInlineStatus ? <p className="mt-1 line-clamp-2 text-sm font-bold text-plum">{memberStatusText(live)}</p> : null}
                </div>
              </button>
            );
          })}
          {members.length <= 1 ? (
            <div className="border-b-2 border-[rgba(34,27,36,0.28)] bg-[#fff8dc] px-4 py-3 text-sm font-bold text-[#7a6177]">
              Only you are here.
            </div>
          ) : null}
        </div>
        <div className="border-t-4 border-ink bg-[#fff2bf] px-3 py-2 font-pixel text-[9px] uppercase text-plum">
          Hover or focus a player to view stats.
        </div>
      </>
    );
  }

  function renderFriendsPanel() {
    if (!isAuthenticated) {
      return (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <div className="border-2 border-dashed border-ink bg-paper p-3 text-sm font-black text-plum">
            Sign in to see friends.
          </div>
        </div>
      );
    }

    if (friendsState === undefined) {
      return (
        <div className="grid min-h-0 flex-1 place-items-center p-3 font-pixel text-[11px] uppercase text-plum">
          Loading friends...
        </div>
      );
    }

    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="font-pixel text-[11px] uppercase text-teal">Friends</div>
          <div className="border-2 border-ink bg-white px-2 py-1 text-xs font-black uppercase text-plum">
            {friendsState.friends.length}
          </div>
        </div>
        {friendsState.friends.length > 0 ? (
          <div className="grid gap-2">
            {friendsState.friends.map((friend) => (
              <div key={friend.profile._id} className="grid grid-cols-[minmax(0,1fr)_32px_32px] items-center gap-1 border-2 border-ink bg-white p-2 text-xs font-black">
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={clsx("size-2.5 shrink-0 border-2 border-ink", presenceDotClass(friend.presence?.status as PresenceStatus | undefined))} />
                    <span className="truncate">{friend.profile.displayName}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-plum">{friendPresenceLabel(friend)}</div>
                </div>
                <button type="button" disabled={!identity || isNudgeBlocked(friend.profile._id, "invite")} onClick={() => void sendFriendToRoom(friend.profile._id, "invite")} className="grid size-7 place-items-center border-2 border-ink bg-honey disabled:opacity-45" aria-label={`Invite ${friend.profile.displayName} here`}>
                  <Mail className="size-3.5" />
                </button>
                <button type="button" disabled={!friend.friendship || friendBusy === friend.friendship._id} onClick={() => friend.friendship ? void removeFriendship(friend.friendship._id, friend.profile.displayName) : undefined} className="grid size-7 place-items-center border-2 border-ink bg-peach disabled:opacity-45" aria-label={`Remove ${friend.profile.displayName}`}>
                  <UserX className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="border-2 border-dashed border-ink bg-paper p-3 text-sm font-black text-plum">
            No friends yet.
          </div>
        )}
      </div>
    );
  }

  function renderChatPanel() {
    return (
      <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)_auto]">
        <div className="flex h-10 items-center justify-between border-b-4 border-ink bg-[#fff8dc] px-3 text-xs font-black uppercase">
          <span>{unreadChats > 0 ? `${unreadChats} unread` : "Room chat"}</span>
          <PixelTooltip label={chatNotificationsEnabled ? "Chat on" : "Chat off"} align="right">
            <button
              type="button"
              onClick={() => void toggleChatNotifications()}
              className={clsx("grid size-7 place-items-center border-2 border-ink", chatNotificationsEnabled ? "bg-honey" : "bg-white")}
              aria-label={chatNotificationsEnabled ? "Disable chat notifications" : "Enable chat notifications"}
            >
              {chatNotificationsEnabled ? <Bell className="size-4" /> : <BellOff className="size-4" />}
            </button>
          </PixelTooltip>
        </div>
        <div ref={chatScrollRef} onScroll={updateChatScrollState} className="relative min-h-0 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <div className="border-y-4 border-ink py-4 text-base font-black text-plum">
              {helperCopy.emptyChat}
            </div>
          ) : null}
          {messages.map((message) => {
            const authorId = messageMemberId(message, members);
            const mine = authorId === identity?.memberId;
            const authorMember = members.find((member) => member._id === authorId);
            const authorPresence = presence.find((item) => item.memberId === authorId);
            const sprite = memberSprite(authorPresence, displayAvatarPack(authorMember));
            if (message.kind === "system") {
              return (
                <div key={message._id} className="mx-auto my-2 max-w-[86%] border-4 border-ink bg-[#fff2bf] px-3 py-2 text-center text-sm font-black text-plum">
                  {message.body}
                </div>
              );
            }
            return (
              <div key={message._id} className={clsx("mb-3 flex items-end gap-2", mine && "justify-end")}>
                {!mine ? (
                  <div className="grid size-10 shrink-0 place-items-end border-4 border-ink bg-[#8ccfc0]">
                    <PixelSprite animation={sprite} className="h-9 [image-rendering:pixelated]" />
                  </div>
                ) : null}
                <div className={clsx("max-w-[78%] border-4 border-ink px-3 py-2 shadow-pixel-sm", mine ? "bg-honey" : "bg-white")}>
                  <div className="text-xs font-black uppercase text-teal">
                    {mine ? "You" : authorMember ? memberName(authorMember, profiles) : messageAuthorName(message, profiles)}
                  </div>
                  <p className={clsx("mt-1 font-bold", emojiPreviewClassName(message.body, "chat"))}>{message.body}</p>
                </div>
              </div>
            );
          })}
          {shouldShowChatJump({ awayFromBottom: chatAwayFromBottom, unreadCount: unreadChats }) ? (
            <button
              type="button"
              onClick={scrollChatToBottom}
              className="sticky bottom-2 left-1/2 z-10 mx-auto flex -translate-x-0 items-center gap-2 border-4 border-ink bg-honey px-3 py-2 text-sm font-black shadow-pixel"
            >
              <ChevronDown className="size-4" />
              {unreadChats > 0 ? `${unreadChats} unread` : "Latest"}
            </button>
          ) : null}
        </div>
        <form onSubmit={submitMessage} className="grid grid-cols-[minmax(0,1fr)_56px] border-t-4 border-ink">
          <input
            value={messageBody}
            onChange={(event) => setMessageBody(event.target.value)}
            maxLength={500}
            className="h-14 shadow-[inset_-4px_0_0_#221b24] bg-white px-3 text-base font-bold outline-none"
            placeholder="Message..."
          />
          <button disabled={sendingMessage || !messageBody.trim()} className="grid h-14 place-items-center bg-moss text-white disabled:opacity-60" aria-label="Send message">
            <Send className="size-5" />
          </button>
        </form>
      </div>
    );
  }

  function renderNotesPanel() {
    const diaryNotes = recentNotes ?? [];
    return (
      <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden p-3">
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 font-pixel text-[12px] uppercase text-teal">
              <StickyNote className="size-4 shrink-0" />
              Diary
            </div>
            <button type="button" onClick={() => void createNewNote("personal")} className="grid size-9 place-items-center border-4 border-ink bg-[#7fc8b6]" aria-label="New private note">
              <Plus className="size-4" />
            </button>
          </div>
          <input
            value={diarySearch}
            onChange={(event) => setDiarySearch(event.target.value)}
            className="h-11 border-4 border-ink bg-white px-3 text-sm font-black outline-none"
            placeholder="Search notes..."
          />
        </div>
        <div className="grid min-h-0 content-start gap-3 overflow-y-auto">
          {!isAuthenticated ? (
            <div className="border-y-4 border-ink py-4 text-base font-black text-plum">
              Sign in to keep a diary across rooms.
            </div>
          ) : recentNotes === undefined ? (
            <div className="border-y-4 border-ink py-4 text-base font-black text-plum">
              Loading diary...
            </div>
          ) : diaryNotes.length === 0 ? (
            <div className="border-y-4 border-ink py-4 text-base font-black text-plum">
              No diary notes found.
            </div>
          ) : null}
          {diaryNotes.map(({ note, room }) => {
            const diaryNote = note as Doc<"roomNotes">;
            const privateNote = (note.visibility ?? "personal") === "personal";
            const mine = note.memberId === identity?.memberId || (identity?.profileId && (note.ownerProfileId ?? note.profileId) === identity.profileId);
            const owner = members.find((member) => member._id === note.memberId);
            const preview = privateNote && !mine ? "Locked" : (noteDrafts[note._id] ?? note.body) || "Empty note";
            return (
              <button
                key={note._id}
                type="button"
                draggable={!privateNote || mine}
                onDragStart={(event) => {
                  if (privateNote && !mine) {
                    event.preventDefault();
                    return;
                  }
                  setDragDiaryNoteId(diaryNote._id);
                  event.dataTransfer.effectAllowed = "copy";
                }}
                onDragEnd={() => setDragDiaryNoteId(null)}
                onClick={() => {
                  if (!privateNote || mine) openNote(diaryNote);
                }}
                className={clsx(
                  "w-full border-4 border-ink p-3 text-left shadow-pixel-sm",
                  privateNote ? "bg-[#fff2bf]" : "bg-white",
                  privateNote && !mine && "cursor-default",
                )}
              >
                <div className="flex items-center gap-2 text-sm font-black uppercase text-teal">
                  <StickyNote className="size-4" />
                  {privateNote ? (mine ? "Private" : `${owner ? memberName(owner, profiles) : "Someone"}'s private note`) : "Room"}
                </div>
                <p className={clsx("mt-2 line-clamp-3 font-bold", emojiPreviewClassName(preview, "note-list"))}>{preview}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-black uppercase text-[#7a6177]">
                  <span>{room?.name ?? "Past room"}</span>
                  <span>Updated {formatShortDateTime(note.updatedAt)}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderNotesBoard() {
    const boardNotes = (notes ?? []).toSorted((a, b) => b.updatedAt - a.updatedAt).slice(0, 12);
    return (
      <div className="absolute left-1/2 top-[12%] z-[6] h-[34vh] min-h-[230px] w-[min(680px,74vw)] -translate-x-1/2 border-8 border-[#6a3f2c] bg-[#213b31] p-3 text-[#f7e6bd] shadow-pixel lg:top-[9%] lg:h-[38vh] lg:min-h-[300px] lg:w-[min(760px,52vw)]">
        <div
          role="button"
          tabIndex={0}
          className="relative h-full w-full overflow-hidden border-2 border-[rgba(247,230,189,0.28)] bg-[radial-gradient(circle_at_20%_20%,rgba(255,248,220,0.08),transparent_30%),#1b332a]"
          onDragOver={(event) => {
            if (!dragDiaryNoteId) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }}
          onDrop={(event) => {
            if (!dragDiaryNoteId) return;
            event.preventDefault();
            const diaryEntry = recentNotes?.find(({ note }) => note._id === dragDiaryNoteId);
            const rect = event.currentTarget.getBoundingClientRect();
            setDragDiaryNoteId(null);
            if (!diaryEntry) return;
            placeDiaryNoteOnBoard(
              diaryEntry.note as Doc<"roomNotes">,
              boardPositionFromPointer({
                clientX: event.clientX,
                clientY: event.clientY,
                rect,
              }),
            );
          }}
          onPointerDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.pointerType === "mouse" && event.button !== 0) return;
            const rect = event.currentTarget.getBoundingClientRect();
            void createNewNote(
              "room",
              boardPositionFromPointer({
                clientX: event.clientX,
                clientY: event.clientY,
                rect,
              }),
            );
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            void createNewNote("room");
          }}
        >
          {boardNotes.length === 0 ? (
            <button type="button" onClick={() => void createNewNote("room")} className="absolute left-4 top-4 grid aspect-square h-20 place-items-center border-2 border-dashed border-[#f7e6bd] p-2 text-center text-xs font-black leading-tight">
              First note
            </button>
          ) : null}
          {boardNotes.map((note) => {
            const privateNote = (note.visibility ?? "personal") === "personal";
            const mine = note.memberId === identity?.memberId;
            const position = boardPositionFor(note);
            const owner = members.find((member) => member._id === note.memberId);
            const preview = (noteDrafts[note._id] ?? note.body) || "Empty note";
            return (
            <button
              key={note._id}
              type="button"
              aria-disabled={privateNote && !mine}
              onClick={() => {
                if (boardNoteDragMovedRef.current) {
                  boardNoteDragMovedRef.current = false;
                  return;
                }
                if (!privateNote || mine) openNote(note);
              }}
              onPointerDown={(event) => beginBoardNoteDrag(event, note)}
              onPointerMove={moveBoardNoteDrag}
              onPointerUp={endBoardNoteDrag}
              onPointerCancel={endBoardNoteDrag}
              className={clsx(
                "group/note absolute grid aspect-square h-16 cursor-grab place-items-center overflow-hidden border-4 border-ink px-0 pb-0 pt-2 shadow-pixel-sm active:cursor-grabbing sm:h-20",
                privateNote ? "rounded-none" : "text-center",
                privateNote && mine && "border-dotted text-center",
              )}
              style={{
                left: `${position.x}%`,
                top: `${position.y}%`,
                backgroundColor: noteColor(note),
                fontFamily: privateNote ? undefined : noteFont(note).family,
              }}
              aria-label={privateNote && !mine ? `${owner ? memberName(owner, profiles) : "Someone"}'s private note` : "Open note"}
            >
              <span className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-[95] hidden -translate-x-1/2 whitespace-nowrap border-2 border-ink bg-night px-2 py-1 font-pixel text-[9px] uppercase text-white shadow-pixel-sm group-hover/note:block group-focus-visible/note:block">
                {privateNote && !mine ? "Private note" : "Open note"}
              </span>
              {privateNote && !mine ? (
                <StickyNote className="size-7 sm:h-8 sm:w-8" />
              ) : (
                <span className={clsx("line-clamp-4 max-h-full max-w-full break-words font-black text-ink [overflow-wrap:anywhere]", emojiPreviewClassName(preview, "note-board"))}>{preview}</span>
              )}
            </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderNoteWindows() {
    return openNoteIds.map((noteId) => {
      const note = notes?.find((item) => item._id === noteId);
      if (!note) return null;
      const key = note._id;
      const win = noteWindows[key] ?? { x: 40, y: 120, width: 300, height: defaultNoteWindowHeight, collapsed: false };
      const privateNote = (note.visibility ?? "personal") === "personal";
      const mine = note.memberId === identity?.memberId;
      return (
        <div
          key={note._id}
          className="fixed z-[90] flex max-h-[calc(100dvh-1.5rem)] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden border-4 border-ink shadow-pixel"
          style={{
            left: `min(${win.x}px, calc(100vw - 1.5rem - min(${win.width}px, calc(100vw - 1.5rem))))`,
            top: `min(${win.y}px, calc(100dvh - 1.5rem - ${win.collapsed ? 48 : win.height}px))`,
            width: `min(${win.width}px, calc(100vw - 1.5rem))`,
            height: win.collapsed ? 48 : `min(${win.height}px, calc(100dvh - 1.5rem))`,
            resize: win.collapsed ? "none" : "both",
            backgroundColor: noteColor(note),
          }}
        >
          <div
            className="touch-none select-none border-b-4 border-ink bg-honey cursor-grab active:cursor-grabbing"
            onPointerDown={(event) => beginNoteDrag(event, note._id)}
            onPointerMove={moveNoteDrag}
            onPointerUp={endNoteDrag}
            onPointerCancel={endNoteDrag}
          >
            <div className="flex h-11 items-center gap-2 px-3">
              <StickyNote className="size-4 shrink-0" />
              <input
                value={noteTitle(note)}
                onPointerDown={(event) => event.stopPropagation()}
                onChange={(event) => updateNoteTitle(note, event.target.value)}
                readOnly={!mine}
                maxLength={80}
                className="min-w-0 flex-1 border-2 border-ink bg-white px-2 py-1 text-sm font-black uppercase outline-none read-only:bg-transparent read-only:border-transparent"
                aria-label="Note title"
              />
              {mine ? (
                <PixelTooltip label={privateNote ? "Share" : "Private"} align="right">
                  <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => void toggleNoteVisibility(note)}
                    className={clsx("h-7 border-2 border-ink px-2 text-xs font-black uppercase transition-colors", privateNote ? "bg-white hover:bg-[#fff2bf]" : "bg-[#7fc8b6] hover:bg-[#6ebda8]")}
                  >
                    {privateNote ? "Private" : "Room"}
                  </button>
                </PixelTooltip>
              ) : null}
              <PixelTooltip label="Delete" align="right">
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => void deleteOpenNote(note)}
                  className="grid size-7 place-items-center border-2 border-ink bg-[#f0a06d] transition-colors hover:bg-[#df6059]"
                  aria-label="Delete note"
                >
                  <Trash2 className="size-4" />
                </button>
              </PixelTooltip>
              <PixelTooltip label={win.collapsed ? "Expand" : "Minimize"} align="right">
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() =>
                    setNoteWindows((current) => ({
                      ...current,
                      [key]: {
                        ...win,
                        collapsed: !win.collapsed,
                        height: win.collapsed ? Math.max(win.height, defaultNoteWindowHeight) : win.height,
                      },
                    }))
                  }
                  className="grid size-7 place-items-center border-2 border-ink bg-white transition-colors hover:bg-[#fff2bf]"
                  aria-label={win.collapsed ? "Expand note" : "Minimize note"}
                >
                  <Minus className="size-4" />
                </button>
              </PixelTooltip>
              <PixelTooltip label="Close" align="right">
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => setOpenNoteIds((current) => current.filter((id) => id !== note._id))}
                  className="grid size-7 place-items-center border-2 border-ink bg-white transition-colors hover:bg-[#fff2bf]"
                  aria-label="Close note"
                >
                  <Plus className="size-4 rotate-45" />
                </button>
              </PixelTooltip>
            </div>
            {!win.collapsed && mine ? (
              <div className="grid gap-2 border-t-2 border-ink bg-[rgba(255,255,255,0.45)] px-3 py-2 sm:grid-cols-[minmax(0,1fr)_120px]">
                <div className="flex min-w-0 items-center gap-1">
                  {noteColorOptions.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => updateNoteStyle(note, { color })}
                      className={clsx("size-7 border-2 border-ink", noteColor(note) === color && "shadow-[inset_0_0_0_3px_#221b24]")}
                      style={{ backgroundColor: color }}
                      aria-label={`Set note color ${color}`}
                    />
                  ))}
                </div>
                <select
                  value={noteFont(note).id}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={(event) => updateNoteStyle(note, { font: event.target.value as NoteFontId })}
                  className="h-8 border-2 border-ink bg-white px-2 text-xs font-black uppercase outline-none"
                  aria-label="Note font"
                >
                  {noteFontOptions.map((font) => (
                    <option key={font.id} value={font.id}>{font.label}</option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
          {!win.collapsed ? (
            <textarea
              value={noteDrafts[key] ?? note.body}
              onChange={(event) => updateNoteDraft(note, event.target.value)}
              className="min-h-0 flex-1 resize-none bg-transparent p-4 text-lg leading-relaxed outline-none"
              style={{ fontFamily: noteFont(note).family }}
              placeholder={privateNote ? "Private notes..." : "Room notes..."}
            />
          ) : null}
        </div>
      );
    });
  }

  const authPopup = renderAuthPopup();
  const accountPopup = renderAccountPopup();
  const guestNamePrompt = renderGuestNamePrompt();
  const homeSocialPanel = renderHomeSocialPanel();
  const helpGuideModal = <HelpGuideModal presence={helpPresence} onClose={() => setHelpOpen(false)} />;
  const toastStack = <ToastStack toasts={toasts} />;

  if (!identity && !routeInviteCode) {
    return (
      <RoomSplash avatarPack={accountAvatarPack} offline={offlineMode}>
        {guestNamePrompt}
        {authPopup}
        {accountPopup}
        {helpGuideModal}
        {toastStack}
      </RoomSplash>
    );
  }

  if (!identity) {
    return (
      <EntryScreen
        accountEntryName={accountEntryName}
        avatarPack={accountAvatarPack}
        accountPopup={accountPopup}
        authPopup={authPopup}
        busy={busy}
        displayName={displayName}
        entryExperience={entryExperience}
        entryFormMode={entryFormMode}
        helpGuideModal={helpGuideModal}
        homeSocialPanel={homeSocialPanel}
        isAuthenticated={isAuthenticated}
        joinWaitMessage={joinWaitMessage}
        liveInviteCode={liveInviteCode}
        newRoomJoinState={newRoomJoinState}
        recentNotes={recentNotes}
        roomName={roomName}
        toastStack={toastStack}
        useAccountEntryName={useAccountEntryName}
        onDisplayNameChange={setDisplayName}
        onEntryNameEditingChange={setEntryNameEditing}
        onHelpOpenChange={setHelpOpen}
        onInviteCodeChange={setInviteCode}
        onJoinModeChange={setJoinMode}
        onJoinWaitMessageChange={setJoinWaitMessage}
        onNewRoomJoinStateChange={setNewRoomJoinState}
        onReplaceRoute={replace}
        onRoomNameChange={setRoomName}
        onSubmit={enterRoom}
        onToggleAccount={toggleAccount}
      />
    );
  }

  if (snapshot === undefined) {
    return (
      <RoomSplash avatarPack={accountAvatarPack} offline={offlineMode}>
        {authPopup}
        {accountPopup}
        {helpGuideModal}
        {toastStack}
      </RoomSplash>
    );
  }

  const leftPanelKind = leftPanelContentKind(leftPanelSurface);
  const leftPanelContent = leftPanelExpanded
    ? leftPanelKind === "stats"
      ? selectedMember
        ? renderMemberStatsCard(selectedMember, presence.find((item) => item.memberId === selectedMember._id), "m-3")
        : null
      : leftPanelKind === "friends"
        ? renderFriendsPanel()
        : renderRoomMembersPanel()
    : null;
  const notesBoard = renderNotesBoard();
  const rightPanelContent = rightPanelExpanded ? (rightPanelSurface === "chat" ? renderChatPanel() : renderNotesPanel()) : null;
  const mobilePanelContent = mobilePanelTab === "friends" ? renderFriendsPanel() : mobilePanelTab === "chat" ? renderChatPanel() : renderNotesPanel();
  const noteWindowStack = renderNoteWindows();
  const notificationCenter = renderNotificationCenter();
  const floatingStatsCard = renderFloatingStatsCard();
  const memberDetailsDialog = renderMemberDetailsDialog();
  const ambiencePanel = renderMusicPanel();

  return (
    <main className="h-[100dvh] w-full max-w-full overflow-hidden bg-shell text-[16px] text-ink">
      <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)]">
        <header className="flex h-16 min-w-0 items-center gap-2 border-b-4 border-ink bg-paper px-3 sm:h-[76px] sm:gap-3 sm:px-4">
          <div className="mr-auto min-w-0">
            <p className="font-pixel text-[10px] uppercase text-teal sm:text-[12px]">grupstudy</p>
            <h1 className="truncate font-pixel text-lg uppercase leading-tight sm:text-2xl">{roomHeading ?? "My room"}</h1>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            {(offlineMode || offlinePendingCount > 0 || offlineSyncing) ? (
              <PixelTooltip label={offlineMode ? "Working offline" : offlineSyncing ? "Syncing offline changes" : "Offline changes pending"}>
                <div className={clsx("flex h-12 cursor-default select-none items-center gap-2 border-4 border-ink px-3 font-pixel text-[10px] uppercase shadow-pixel-sm", offlineMode ? "bg-peach" : "bg-honey")}>
                  {offlineSyncing ? "Syncing" : offlineMode ? "Offline" : "Queued"}
                  {offlinePendingCount > 0 ? <span className="text-ink">{offlinePendingCount}</span> : null}
                </div>
              </PixelTooltip>
            ) : null}
            <PixelTooltip label="People here">
              <div className="flex h-12 cursor-default select-none items-center gap-2 border-4 border-ink bg-white px-3 font-pixel text-[12px] uppercase text-teal shadow-pixel-sm">
                <Users className="size-5" />
                {onlineCount || 1}
              </div>
            </PixelTooltip>
          </div>

          <div className="hidden h-12 items-stretch overflow-hidden border-4 border-ink bg-white shadow-pixel-sm sm:flex">
            <PixelTooltip label={inviteLinkCopyState === "copied" ? "Link copied" : "Copy invite link"} className="h-full">
              <button
                type="button"
                onClick={() => void copyInviteLink()}
                className="flex h-full items-center gap-2 bg-honey px-3 font-pixel text-[11px] uppercase transition-colors hover:bg-[#f2bf56]"
                aria-label="Copy invite link"
              >
                {inviteLinkCopyState === "copied" ? <Check className="size-5" /> : <Link2 className="size-5" />}
                {inviteLinkCopyState === "copied" ? "Copied" : "Invite"}
              </button>
            </PixelTooltip>
          </div>

          <div className="flex h-10 shrink-0 items-stretch overflow-hidden border-4 border-ink bg-white shadow-pixel-sm sm:h-12">
            <PixelTooltip label={dndEnabled ? "DND on" : "Notifications"} className="h-full">
              <button
                type="button"
                onClick={() => {
                  playSound(notificationsOpen ? "close" : "open");
                  setNotificationsOpen((value) => !value);
                }}
                className={clsx("relative grid h-full w-10 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-white transition-colors hover:bg-[#fff2bf] sm:w-12", dndEnabled && "bg-night text-white hover:bg-night")}
                aria-label="Open notifications"
              >
                <Bell className="size-5" />
                {notificationCount > 0 ? (
                  <span className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center border-2 border-ink bg-peach px-1 text-[10px] font-black text-ink">
                    {notificationCount > 9 ? "9+" : notificationCount}
                  </span>
                ) : null}
              </button>
            </PixelTooltip>
            <PixelTooltip label={roomAccessTooltip} className="h-full">
              <button
                type="button"
                onClick={() => void toggleRoomOpen()}
                disabled={!canManageRoom}
                className={clsx("hidden h-full w-10 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-white transition-colors hover:bg-[#fff2bf] disabled:cursor-default disabled:opacity-70 sm:grid sm:w-12", currentRoomIsOpen ? "text-teal" : "bg-night text-white hover:bg-night")}
                aria-label={roomAccessLabel}
                aria-pressed={currentRoomIsOpen}
              >
                {currentRoomIsOpen ? <Unlock className="size-5" /> : <Lock className="size-5" />}
              </button>
            </PixelTooltip>
            <PixelTooltip label="Settings" className="h-full">
              <button
                type="button"
                onClick={() => {
                  playSound("open");
                  setSettingsOpen(true);
                }}
                className="grid h-full w-10 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-white transition-colors hover:bg-[#fff2bf] sm:w-12"
                aria-label="Settings"
              >
                <Settings className="size-5" />
              </button>
            </PixelTooltip>
            <PixelTooltip label="How to use" className="h-full">
              <button
                type="button"
                onClick={() => {
                  playSound("open");
                  setHelpOpen(true);
                }}
                className="hidden h-full w-10 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-white text-teal transition-colors hover:bg-[#fff2bf] sm:grid sm:w-12"
                aria-label="How to use grupstudy"
              >
                <CircleHelp className="size-5" />
              </button>
            </PixelTooltip>
            <PixelTooltip label={authLoading ? "Checking" : isAuthenticated ? "Account" : "Profile & sign in"} className="h-full">
              <button
                type="button"
                onClick={toggleAccount}
                disabled={authLoading}
                className={clsx("grid h-full w-10 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-white transition-colors hover:bg-[#fff2bf] disabled:cursor-wait disabled:opacity-70 sm:w-12", isAuthenticated && "bg-[#d7efe7] text-teal")}
                aria-label={authLoading ? "Checking account" : "Open profile menu"}
                aria-expanded={accountOpen}
              >
                {authLoading ? <Hourglass className="size-5" /> : <UserRound className="size-5" />}
              </button>
            </PixelTooltip>
            {showRoomExitAction ? (
              <PixelTooltip label={showKickAllAction ? "Kick all" : "Return home"} align="right" className="h-full">
                <button
                  type="button"
                  onClick={() => void (showKickAllAction ? kickEveryoneFromRoom() : leaveRoom())}
                  className="grid h-full w-10 place-items-center bg-peach transition-colors hover:bg-[#df6059] sm:w-12"
                  aria-label={showKickAllAction ? "Kick everyone from room" : "Return to your room"}
                >
                  {showKickAllAction ? <UserX className="size-5" /> : <DoorOpen className="size-5" />}
                </button>
              </PixelTooltip>
            ) : null}
          </div>
        </header>

        {roomRecoveryMessage ? (
          <div className="border-b-4 border-ink bg-[#fff2bf] px-4 py-2 text-center text-sm font-black text-plum">
            {roomRecoveryMessage}
          </div>
        ) : null}

        {!roomReady ? (
          <section className="grid min-h-0 place-items-center p-6 font-pixel text-base uppercase">
            {roomRecoveryMessage || helperCopy.roomNotFound}
          </section>
        ) : (
          <section className="flex min-h-0 flex-col overflow-hidden w-full h-full relative">
            <div className="flex-1 relative flex flex-col lg:flex-row min-h-0">
              <aside
                className={clsx(
                  "hidden flex-shrink-0 transition-all duration-300 ease-in-out border-ink bg-[#fff8dc] border-b-4 lg:flex lg:border-b-0 lg:border-r-4 lg:border-y-0 overflow-hidden relative lg:absolute lg:left-0 lg:top-0 lg:bottom-0 lg:z-20 lg:shadow-[4px_0_0_rgba(0,0,0,0.1)]",
                  leftPanelExpanded ? "h-[30vh] lg:h-auto lg:w-[340px]" : "h-12 lg:h-auto lg:w-12",
                )}
              >
                <div className={panelRailLayout.railClass}>
                  {([
                    { key: "room" as const, label: "Room", icon: Users, badge: waitingRoomJoinRequests },
                    { key: "friends" as const, label: "Friends", icon: UserPlus, badge: pendingFriendRequests + pendingRoomInvites },
                    { key: "stats" as const, label: "Stats", icon: TimerReset, badge: 0 },
                  ]).map((item, index) => {
                    const selected = leftPanelExpanded && leftPanelSurface === item.key;
                    const Icon = selected ? X : item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          playSound(selected ? "close" : leftPanelExpanded ? "toggle" : "open");
                          if (selected) {
                            setLeftPanelExpanded(false);
                            return;
                          }
                          setLeftPanelSurface(item.key);
                          setLeftPanelExpanded(true);
                        }}
                        className={clsx(
                          panelRailLayout.itemClass,
                          index > 0 && "border-t-2",
                          selected && panelRailLayout.selectedClass,
                        )}
                        aria-label={`${selected ? "Collapse" : "Open"} ${item.label}`}
                        aria-pressed={selected}
                      >
                        <Icon className="size-4" />
                        {item.badge > 0 ? (
                          <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center border-2 border-ink bg-peach px-1 text-[9px] font-black">
                            {item.badge > 9 ? "9+" : item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                  {leftPanelExpanded ? <span className={panelRailLayout.leftRailDividerClass} /> : null}
                </div>
                <div className={clsx("flex min-h-0 flex-1 flex-col transition-opacity duration-300 w-[288px]", leftPanelExpanded ? "opacity-100" : "opacity-0 pointer-events-none")}>
                  {leftPanelContent}
                </div>
              </aside>
            <div className="flex min-w-0 flex-1 flex-col bg-[#8ccfc0] min-h-0 overflow-hidden relative z-10 lg:w-full">
              <div
                ref={stageRef}
                tabIndex={0}
                className="relative min-h-0 flex-1 overflow-hidden outline-none"
                onPointerMoveCapture={handleStagePointerMoveCapture}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onPointerLeave={resetAvatarPointerHitTesting}
              >
                <div className="absolute inset-x-0 bottom-0 h-[31%] border-t-4 border-ink bg-[#d7955f]" />
                {notesBoard}

                <div
                  className={clsx(
                    "pointer-events-none absolute inset-0 z-[16] bg-[rgba(34,27,36,0.24)] backdrop-blur-[1.5px] transition-[opacity,filter] duration-200 ease-out",
                    focusedStatsMemberId ? "opacity-100" : "opacity-0",
                  )}
                />

                {members.map((member, index) => {
                  const rawLive = presence.find((item) => item.memberId === member._id);
                  const isMe = member._id === identity.memberId;
                  const live = effectivePresenceFor(member, rawLive);
                  const statsFocused = focusedStatsMemberId === member._id;
                  const statsDimmed = Boolean(focusedStatsMemberId && !statsFocused);
                  const sprite = memberSprite(live, displayAvatarPack(member));
                  const display = timerDisplay(live, now);
                  const position = isMe && localPosition ? localPosition : memberPosition(live, index);
                  const name = memberName(member, profiles);
                  const statusLine = memberStatusText(live);
                  const disconnectCountdown = disconnectRemovalCountdownSeconds({
                    disconnectedAt: member.disconnectedAt,
                    now,
                    presenceStatus: live?.status,
                  });
                  const showInlineStatus = shouldShowInlineStatus({
                    isMe,
                    timerRunning: live?.timerRunning,
                    statusMessage: live?.statusMessage,
                    focusLabel: live?.focusLabel,
                  });
                  const bubble = latestBubbles.get(member._id);
                  const movingMyAvatar = isMe && (dragging || (localPosition?.y ?? 0) > 0);
                  const suppressHoverStats = dragging && isMe;
                  return (
                    <div
                      key={member._id}
                      data-avatar-hit-root
                      className={clsx(
                        "group/member absolute grid -translate-x-1/2 justify-items-center transition-[left,bottom,filter,opacity,transform] duration-100 ease-linear",
                        movingMyAvatar && "transition-none will-change-[left,bottom,transform]",
                        isMe ? "z-[32]" : statsFocused ? "z-[26] scale-[1.02]" : "z-[18]",
                        statsDimmed && "opacity-75 blur-[1.5px] brightness-[0.72] saturate-[0.85]",
                      )}
                      style={{
                        left: `${position.x}%`,
                        bottom: `calc(21% + ${position.y}%)`,
                      }}
                    >
                      {bubble ? (
                        <div
                          className={clsx(
                            "mb-2 max-w-[240px] animate-[chat-pop_280ms_ease-out] border-4 border-ink bg-white px-3 py-2 text-center font-black shadow-pixel",
                            emojiPreviewClassName(bubble.body, "bubble"),
                          )}
                        >
                          {bubble.body}
                        </div>
                      ) : null}
                      <div className={clsx("mb-2 max-w-[220px] border-4 border-ink px-3 py-2 text-center shadow-pixel-sm", presenceToneClass(live))}>
                        <div className="flex items-center justify-center gap-2">
                          <span className={clsx("size-3 shrink-0 border-2 border-ink", presenceDotClass(live?.status as PresenceStatus | undefined))} />
                          <span className="truncate text-lg font-black">{name}</span>
                          {live?.audioActive ? (
                            <span className="grid size-6 shrink-0 place-items-center border-2 border-ink bg-[#d7efe7] text-teal shadow-pixel-sm" aria-label="Listening to music">
                              <Headphones className="size-3.5" />
                            </span>
                          ) : null}
                        </div>
                        {disconnectCountdown !== null ? (
                          <div className="mt-1 border-2 border-ink bg-night px-2 py-1 font-pixel text-[9px] uppercase text-white">
                            Removing in {disconnectCountdown}s
                          </div>
                        ) : null}
                        <div className="mt-1 flex items-center justify-center gap-2 text-base font-black text-teal">
                          <span className={clsx("grid size-6 place-items-center border-2 border-ink", display.state === "running" ? "bg-moss text-white" : display.state === "paused" ? "bg-honey" : "bg-white")}>
                            {timerStateIcon(display)}
                          </span>
                          <span className="truncate tabular-nums">{display.text || "Idle"}</span>
                        </div>
                        {showInlineStatus ? <div className="mt-1 max-w-[190px] truncate text-sm font-bold text-plum">{statusLine}</div> : null}
                      </div>
                      <div
                        role="button"
                        tabIndex={0}
                        data-avatar-hit-target
                        data-avatar-member-id={member._id}
                        className={clsx("relative outline-none", isMe && "cursor-grab active:cursor-grabbing")}
                        style={{ touchAction: isMe ? "none" : undefined }}
                        onClick={(event) => handleAvatarClick(member._id, event)}
                        onKeyDown={(event) => {
                          if (event.key !== "Enter" && event.key !== " ") return;
                          event.preventDefault();
                          handleAvatarClick(member._id);
                        }}
                        onPointerEnter={(event) => handleAvatarPointerMove(member._id, event, suppressHoverStats)}
                        onPointerMove={(event) => handleAvatarPointerMove(member._id, event, suppressHoverStats)}
                        onPointerUp={handleAvatarPointerPassthrough}
                        onPointerCancel={handleAvatarPointerPassthrough}
                        onPointerLeave={suppressHoverStats ? undefined : () => hideStatsCard(member._id)}
                        onPointerDown={isMe ? beginDrag : handleAvatarPointerPassthrough}
                        aria-label={`Open ${name}'s stats`}
                      >
                        <PixelSprite
                          animation={sprite}
                          playback={display.state === "running" ? "active" : "ambient"}
                          className="h-[11.5rem] select-none [image-rendering:pixelated] sm:h-[16.5rem]"
                          draggable={false}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <aside
              className={clsx(
                "hidden flex-shrink-0 flex-row-reverse transition-all duration-300 ease-in-out border-ink bg-paper border-t-4 lg:flex lg:border-t-0 lg:border-l-4 lg:border-y-0 overflow-hidden relative lg:absolute lg:right-0 lg:top-0 lg:bottom-0 lg:z-20 lg:shadow-[-4px_0_0_rgba(0,0,0,0.1)]",
                rightPanelExpanded ? "h-[40vh] lg:h-auto lg:w-[428px]" : "h-12 lg:h-auto lg:w-12",
              )}
            >
              <div className={panelRailLayout.railClass}>
                {([
                  { key: "chat" as const, label: "Chat", icon: MessageCircle, badge: roomActivityCount },
                  { key: "diary" as const, label: "Diary", icon: StickyNote, badge: 0 },
                ]).map((item, index) => {
                  const selected = rightPanelExpanded && rightPanelSurface === item.key;
                  const Icon = selected ? X : item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        playSound(selected ? "close" : rightPanelExpanded ? "toggle" : "open");
                        if (selected) {
                          setRightPanelExpanded(false);
                          return;
                        }
                        setRightPanelSurface(item.key);
                        setRightPanelExpanded(true);
                      }}
                      className={clsx(
                        panelRailLayout.itemClass,
                        index > 0 && "border-t-2",
                        selected && panelRailLayout.selectedClass,
                      )}
                      aria-label={`${selected ? "Collapse" : "Open"} ${item.label}`}
                      aria-pressed={selected}
                    >
                      <Icon className="size-4" />
                      {item.badge > 0 ? (
                        <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center border-2 border-ink bg-peach px-1 text-[9px] font-black">
                          {item.badge > 9 ? "9+" : item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
                {rightPanelExpanded ? <span className={panelRailLayout.rightRailDividerClass} /> : null}
              </div>

              <div className={clsx("flex min-h-0 flex-1 flex-col transition-opacity duration-300 w-[376px]", rightPanelExpanded ? "opacity-100" : "opacity-0 pointer-events-none")}>
                {rightPanelContent}
              </div>
            </aside>
            <button
              type="button"
              onClick={() => {
                playSound("open");
                setMobilePanelExpanded(true);
              }}
              className="absolute bottom-3 right-3 z-30 grid size-12 place-items-center border-4 border-ink bg-paper shadow-pixel lg:hidden"
              aria-label="Open room tools"
            >
              <MessageCircle className="size-5" />
              {roomActivityCount > 0 ? (
                <span className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center border-2 border-ink bg-peach px-1 text-[10px] font-black">
                  {roomActivityCount > 9 ? "9+" : roomActivityCount}
                </span>
              ) : null}
            </button>

            {mobilePanelPresence.mounted ? (
              <div
                className={motionBackdrop(mobilePanelPresence.open, "fixed inset-0 z-[70] grid place-items-center bg-[rgba(34,27,36,0.42)] p-3 lg:hidden")}
                role="button"
                tabIndex={-1}
                aria-label="Dismiss room tools"
                onClick={() => { playSound("close"); setMobilePanelExpanded(false); }}
                onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setMobilePanelExpanded(false); } }}
              >
                <div
                  className={motionPanel(mobilePanelPresence.open, "flex h-[92dvh] max-h-[calc(100dvh-1.5rem)] w-full max-w-md cursor-auto flex-col overflow-hidden border-4 border-ink bg-paper text-left shadow-pixel")}
                  role="presentation"
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <div className="flex h-12 shrink-0 items-center justify-between border-b-4 border-ink bg-[#7fc8b6] px-3">
                    <div className="font-pixel text-[12px] uppercase">Room tools</div>
                    <button type="button" onClick={() => { playSound("close"); setMobilePanelExpanded(false); }} className="grid size-8 place-items-center border-2 border-ink bg-white" aria-label="Close room tools">
                      <X className="size-4" />
                    </button>
                  </div>
                  <div className="grid h-11 shrink-0 grid-cols-3 border-b-4 border-ink text-xs font-black uppercase">
                    {(["friends", "chat", "diary"] as MobilePanelTab[]).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => { if (mobilePanelTab !== tab) playSound("toggle"); setMobilePanelTab(tab); }}
                        className={clsx("relative shadow-[inset_-4px_0_0_#221b24] last:shadow-none", mobilePanelTab === tab ? "bg-honey" : "bg-paper")}
                      >
                        {tab === "friends" ? "members" : tab}
                        {tab === "chat" && unreadChats > 0 ? (
                          <span className="ml-1 inline-grid min-w-5 place-items-center border-2 border-ink bg-peach px-1 text-[10px]">{unreadChats > 9 ? "9+" : unreadChats}</span>
                        ) : null}
                        {tab === "friends" && waitingRoomJoinRequests > 0 ? (
                          <span className="ml-1 inline-grid min-w-5 place-items-center border-2 border-ink bg-peach px-1 text-[10px]">{waitingRoomJoinRequests > 9 ? "9+" : waitingRoomJoinRequests}</span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                  <div className="flex min-h-[260px] flex-1 flex-col overflow-hidden">
                    {mobilePanelContent}
                  </div>
                </div>
              </div>
            ) : null}
            </div>

            <div className="relative z-30 flex flex-shrink-0 flex-col border-t-4 border-ink bg-paper">
              <button
                type="button"
                onClick={() => {
                  playSound(bottomPanelExpanded ? "close" : "open");
                  setBottomPanelExpanded((value) => {
                    const next = !value;
                    if (next) setMobilePanelExpanded(false);
                    return next;
                  });
                }}
                className="flex h-8 items-center justify-center border-b-4 border-ink bg-[#7fc8b6] transition-colors hover:bg-[#6ebda8]"
                aria-label={bottomPanelExpanded ? "Collapse focus controls" : "Open focus controls"}
              >
                <ChevronDown className={clsx("size-5 transition-transform duration-300", !bottomPanelExpanded && "rotate-180")} />
              </button>
              <div className={clsx("transition-all duration-300 ease-in-out overflow-hidden", bottomPanelExpanded ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0")}>
                <div className="flex flex-col items-center gap-2 p-2 sm:gap-3 sm:p-3 xl:flex-row xl:gap-4">
                  {/* Left group: Activity + Status */}
                  <div className="flex w-full min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:gap-3 xl:w-auto">
                    {/* Activity Icons */}
                    <div className="grid w-full shrink-0 grid-cols-4 overflow-hidden border-4 border-ink bg-white sm:flex sm:w-auto">
                      {activityOptions.slice(0, 4).map((option, index) => {
                        const Icon = option.icon;
                        const locked = activityRequiresRunningSession(option.mode) && !timerRunning;
                        const selected = activityMode === option.mode;
                        return (
                          <PixelTooltip key={option.mode} label={locked ? "Start a session first" : option.label}>
                            <button
                              type="button"
                              aria-disabled={locked}
                              onClick={() => void chooseActivity(option.mode)}
                              className={clsx(
                                "grid h-11 w-full place-items-center transition-colors sm:size-12",
                                segmentedButtonShadow({ hasRightDivider: index < 3, selected }),
                                locked && "cursor-not-allowed opacity-45",
                                selected ? "bg-honey" : "hover:bg-[#f2f2f2]",
                              )}
                              aria-label={option.label}
                            >
                              <Icon className="size-5" />
                            </button>
                          </PixelTooltip>
                        );
                      })}
                    </div>

                    {/* Status Message */}
                    <form
                      className="flex min-w-0 flex-[1_1_12rem] overflow-hidden border-4 border-ink bg-white"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (statusInputDisabled) {
                          showNotice("Status-only mode does not share a room status", "error");
                          return;
                        }
                        void sharePresence(timerRunning);
                        showNotice(helperCopy.statusShared, "success");
                      }}
                    >
                      <input
                        value={statusMessage}
                        onChange={(event) => setStatusMessage(event.target.value)}
                        readOnly={statusInputDisabled}
                        maxLength={96}
                        className={clsx("h-11 min-w-0 flex-1 bg-transparent px-3 text-base font-black outline-none sm:h-12", statusInputDisabled && "cursor-not-allowed text-[#7a6177]")}
                        placeholder={statusInputDisabled ? "Unavailable in status-only mode" : "Status..."}
                      />
                      <PixelTooltip label="Share" align="right">
                        <button
                          type="submit"
                          aria-disabled={statusInputDisabled}
                          className={clsx("grid size-11 shrink-0 place-items-center shadow-[inset_4px_0_0_#221b24] transition-colors sm:size-12", statusInputDisabled ? "cursor-not-allowed bg-[#d8d8d8] text-[#7a6177]" : "bg-[#7fc8b6] hover:bg-[#6ebda8]")}
                          aria-label="Share status"
                        >
                          <Send className="size-5" />
                        </button>
                      </PixelTooltip>
                    </form>

                  </div>

                  {/* Right group: Timer */}
                  <div className="flex w-full shrink-0 flex-col gap-2 sm:w-[396px] md:w-[430px] xl:w-[448px]">
                    <PixelTooltip label="View sessions" align="right">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("open");
                          setTodaySessionsOpen(true);
                        }}
                        className="flex h-10 w-full items-center justify-between border-4 border-ink bg-[#fff8dc] px-3 text-sm font-black uppercase shadow-pixel-sm"
                        aria-label="Open today's sessions"
                      >
                        <span>Today</span>
                        <span className="tabular-nums">{formatClock(myTodaySeconds)}</span>
                      </button>
                    </PixelTooltip>
                    <div className="relative w-full">
                    <div className="flex h-12 w-full items-center overflow-hidden border-4 border-ink bg-white">
                      <PixelTooltip label={ambienceAudioActive ? "Music playing" : "Music player"} className="h-full">
                        <button
                          type="button"
                          onClick={() => {
                            playSound(ambienceOpen ? "close" : "open");
                            setAmbienceOpen((value) => !value);
                          }}
                          className={clsx("relative grid h-full w-12 shrink-0 place-items-center shadow-[inset_-4px_0_0_#221b24] transition-colors", ambienceAudioActive ? "bg-[#d7efe7] text-teal" : "bg-white hover:bg-[#fff2bf]")}
                          aria-label="Open music player"
                          aria-pressed={ambienceAudioActive}
                        >
                          <Headphones className="size-5" />
                          {ambienceAudioActive ? <span className="absolute right-1 top-1 size-2 border border-ink bg-moss" /> : null}
                        </button>
                      </PixelTooltip>
                      <PixelTooltip label={timerRunning ? "Pause to switch" : timerChoice === "countdown" ? "Stopwatch" : "Timer"} className="h-full">
                        <button
                          type="button"
                          disabled={timerRunning}
                          onClick={() => {
                            if (timerRunning) return;
                            playSound("toggle");
                            setTimePickerOpen(false);
                            setTimerChoice(timerChoice === "countdown" ? "stopwatch" : "countdown");
                          }}
                          className="grid h-full w-12 shrink-0 place-items-center shadow-[inset_-4px_0_0_#221b24] bg-[#7fc8b6] transition-colors hover:bg-[#6ebda8] disabled:cursor-not-allowed disabled:bg-[#d8d8d8] disabled:text-[#7a6177]"
                          aria-label={timerChoice === "countdown" ? "Switch to Stopwatch" : "Switch to Timer"}
                        >
                          {timerChoice === "countdown" ? <Hourglass className="size-5" /> : <Clock3 className="size-5" />}
                        </button>
                      </PixelTooltip>
                      <PixelTooltip label={timerChoice === "countdown" && !timerRunning ? "Set time" : "Current time"} className="h-full min-w-[8.5rem] flex-1 shrink-0">
                        <button
                          type="button"
                          onClick={openTimePicker}
                          className={clsx(
                            "h-full w-full px-3 text-center text-2xl font-black tabular-nums outline-none",
                            timerChoice === "countdown" && !timerRunning ? "hover:bg-[#fff2bf]" : "cursor-default",
                          )}
                          aria-label={timerChoice === "countdown" && !timerRunning ? "Set timer duration" : "Current timer"}
                        >
                          {formatClock(timerSeconds)}
                        </button>
                      </PixelTooltip>
                      <PixelTooltip label={timerRunning ? "Pause" : "Start"} className="h-full">
                        <button
                          type="button"
                          onClick={() => {
                            setTimePickerOpen(false);
                            void (timerRunning ? pausePersonalTimer() : startPersonalTimer());
                          }}
                          className={clsx("grid h-full w-12 shrink-0 place-items-center shadow-[inset_4px_0_0_#221b24] transition-colors", timerRunning ? "bg-[#f0a06d] hover:bg-[#e6905c]" : "bg-moss hover:bg-[#5b9854] text-white")}
                          aria-label={timerRunning ? "Pause timer" : "Start timer"}
                        >
                          {timerRunning ? <Pause className="size-5" /> : <Play className="size-6" />}
                        </button>
                      </PixelTooltip>
                      <PixelTooltip label="Finish and save" className="h-full">
                        <button
                          type="button"
                          onClick={() => {
                            setTimePickerOpen(false);
                            void saveAndResetPersonalTimer();
                          }}
                          className="grid h-full w-12 shrink-0 place-items-center shadow-[inset_4px_0_0_#221b24] bg-moss text-white hover:bg-[#5b9854] transition-colors"
                          aria-label="Finish and save session"
                        >
                          <Check className="size-5" />
                        </button>
                      </PixelTooltip>
                      <PixelTooltip label="Reset without saving" align="right" className="h-full">
                        <button
                          type="button"
                          onClick={() => {
                            setTimePickerOpen(false);
                            if (!hasSessionProgress) {
                              void discardPersonalTimer();
                              return;
                            }
                            playSound("open");
                            setDiscardSessionConfirmOpen(true);
                          }}
                          className="grid h-full w-12 shrink-0 place-items-center shadow-[inset_4px_0_0_#221b24] bg-peach hover:bg-[#e6905c] transition-colors"
                          aria-label="Reset without saving session"
                        >
                          <X className="size-5" />
                        </button>
                      </PixelTooltip>
                    </div>
                    {timePickerPresence.mounted ? (
                      <>
                        <button type="button" tabIndex={-1} className="fixed inset-0 z-[70] cursor-default bg-transparent" aria-label="Close timer picker" onClick={() => setTimePickerOpen(false)} />
                        <div className={motionPanel(timePickerPresence.open, "fixed bottom-28 right-4 z-[80] w-[min(336px,calc(100vw-2rem))] border-4 border-ink bg-paper p-3 shadow-pixel lg:right-[400px]")}>
                          <div className="mb-2 text-sm font-black uppercase text-teal">Set timer</div>
                          <div className="mb-3 grid grid-cols-5 gap-2">
                            {focusDurationPresets.map((preset) => (
                              <button
                                key={preset.minutes}
                                type="button"
                                onClick={() => applyPresetDuration(preset.minutes)}
                                className="h-9 border-4 border-ink bg-honey text-sm font-black tabular-nums"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <label className="block">
                              <span className="text-xs font-black uppercase text-plum">Hours</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={23}
                                value={draftHours}
                                onChange={(event) => updateTimePart(setDraftHours, event.target.value, 23)}
                                className="mt-1 h-12 w-full border-4 border-ink bg-white px-2 text-center text-xl font-black tabular-nums outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-black uppercase text-plum">Minutes</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={59}
                                value={draftMinutes}
                                onChange={(event) => updateTimePart(setDraftMinutes, event.target.value, 59)}
                                className="mt-1 h-12 w-full border-4 border-ink bg-white px-2 text-center text-xl font-black tabular-nums outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-black uppercase text-plum">Seconds</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={59}
                                value={draftSeconds}
                                onChange={(event) => updateTimePart(setDraftSeconds, event.target.value, 59)}
                                className="mt-1 h-12 w-full border-4 border-ink bg-white px-2 text-center text-xl font-black tabular-nums outline-none"
                              />
                            </label>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => { playSound("close"); setTimePickerOpen(false); }} className="h-10 border-4 border-ink bg-white text-sm font-black uppercase">
                              Close
                            </button>
                            <button type="button" onClick={applyTimePicker} className="h-10 border-4 border-ink bg-honey text-sm font-black uppercase shadow-pixel-sm">
                              Set
                            </button>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {noteWindowStack}
      {ambiencePanel}
      {notificationCenter}
      {authPopup}
      {accountPopup}
      {toastStack}
      {floatingStatsCard}
      {memberDetailsDialog}
      {helpGuideModal}

      {todaySessionsOpen ? (
        <div className="fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4" role="button" tabIndex={-1} aria-label="Close sessions" onClick={() => { playSound("close"); setTodaySessionsOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setTodaySessionsOpen(false); } }}>
          <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-2xl cursor-auto flex-col border-4 border-ink bg-paper text-left shadow-pixel" role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b-4 border-ink bg-[#7fc8b6] px-4 py-3">
              <div>
                <div className="font-pixel text-xl uppercase">My sessions</div>
                <div className="mt-1 text-sm font-black text-plum">Today: {formatClock(myTodaySeconds)}</div>
              </div>
              <button type="button" onClick={() => { playSound("close"); setTodaySessionsOpen(false); }} className="grid size-9 shrink-0 place-items-center border-2 border-ink bg-white" aria-label="Close sessions">
                <X className="size-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {myEditableSessions.length > 0 ? (
                <div className="space-y-3">
                  {myEditableSessions.map((session) => {
                    const activity = sessionDefaultName({ ...session, label: "" });
                    const draftValue = sessionNameDrafts[session._id] ?? sessionDefaultName(session);
                    return (
                      <div key={session._id} className="border-4 border-ink bg-white p-3 shadow-pixel-sm">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase text-teal">
                          <span>{activity}</span>
                          <span>{formatShortDateTime(session.startedAt)} · {formatClock(session.durationSeconds)}</span>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                          <label className="min-w-0">
                            <span className="sr-only">Session name</span>
                            <input
                              value={draftValue}
                              onChange={(event) => setSessionNameDrafts((current) => ({ ...current, [session._id]: event.target.value }))}
                              onBlur={() => saveSessionName(session)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  event.currentTarget.blur();
                                }
                              }}
                              maxLength={80}
                              className="h-11 w-full border-4 border-ink bg-paper px-3 text-base font-black outline-none"
                              placeholder={activity}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => removeFocusSession(session)}
                            className="grid h-11 place-items-center border-4 border-ink bg-peach px-3 font-pixel text-[11px] uppercase"
                            aria-label="Delete session"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border-4 border-ink bg-white p-6 text-center font-black text-plum">No saved sessions of yours yet</div>
              )}
            </div>
            <div className="grid gap-2 border-t-4 border-ink p-3 sm:grid-cols-[1fr_auto]">
              <button type="button" onClick={() => { playSound("open"); setDailyResetConfirmOpen(true); }} className="h-11 border-4 border-ink bg-[#fff8dc] px-3 font-pixel text-[11px] uppercase">
                Reset today counter
              </button>
              <button type="button" onClick={() => { playSound("close"); setTodaySessionsOpen(false); }} className="h-11 border-4 border-ink bg-white px-3 font-pixel text-[11px] uppercase">
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {discardSessionConfirmOpen ? (
        <div className="fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4" role="button" tabIndex={-1} aria-label="Close reset session confirmation" onClick={() => { playSound("close"); setDiscardSessionConfirmOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setDiscardSessionConfirmOpen(false); } }}>
          <div className="w-full max-w-sm cursor-auto border-4 border-ink bg-paper p-4 text-left shadow-pixel" role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <div className="font-pixel text-xl uppercase">Reset session?</div>
            <p className="mt-3 text-base font-bold leading-snug text-plum">
              This will reset the current session. It will not be saved to today&apos;s sessions.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { playSound("close"); setDiscardSessionConfirmOpen(false); }} className="h-12 border-4 border-ink bg-white font-pixel text-[12px] uppercase">
                No
              </button>
              <button type="button" onClick={() => void discardPersonalTimer()} className="h-12 border-4 border-ink bg-peach font-pixel text-[12px] uppercase">
                Yes
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {dailyResetConfirmOpen ? (
        <div className="fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4" role="button" tabIndex={-1} aria-label="Close reset confirmation" onClick={() => { playSound("close"); setDailyResetConfirmOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setDailyResetConfirmOpen(false); } }}>
          <div className="w-full max-w-sm cursor-auto border-4 border-ink bg-paper p-4 text-left shadow-pixel" role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <div className="font-pixel text-xl uppercase">Reset today?</div>
            <p className="mt-3 text-base font-bold leading-snug text-plum">
              This hides today&apos;s recorded productive time before now. Saved sessions stay in history.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { playSound("close"); setDailyResetConfirmOpen(false); }} className="h-12 border-4 border-ink bg-white font-pixel text-[12px] uppercase">
                Cancel
              </button>
              <button type="button" onClick={() => void resetDailyTotal()} className="h-12 border-4 border-ink bg-peach font-pixel text-[12px] uppercase">
                Reset
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {settingsPresence.mounted ? (
        <div className={motionBackdrop(settingsPresence.open, "fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4")} role="button" tabIndex={-1} aria-label="Close settings" onClick={() => { playSound("close"); setSettingsOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") { playSound("close"); setSettingsOpen(false); } }}>
          <form onSubmit={saveSettings} role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} className={motionPanel(settingsPresence.open, "max-h-[calc(100vh-2rem)] w-full max-w-lg cursor-auto overflow-y-auto border-4 border-ink bg-paper p-4 text-left shadow-pixel")}>
            <div className="flex items-center justify-between gap-3">
              <div className="font-pixel text-xl uppercase">Settings</div>
              <button type="button" onClick={() => { playSound("close"); setSettingsOpen(false); }} className="grid size-9 place-items-center border-2 border-ink bg-white" aria-label="Close settings">
                <X className="size-4" />
              </button>
            </div>

            <section className="mt-4 border-4 border-ink bg-white p-3">
              <div className="font-pixel text-[12px] uppercase text-teal">{isAuthenticated ? "Cloud profile" : "Profile"}</div>
              <label className="mt-3 block">
                <span className="font-pixel text-[11px] uppercase text-plum">Name</span>
                <input value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={32} className="mt-2 h-12 w-full border-4 border-ink bg-paper px-3 text-base font-black outline-none" />
              </label>
              <div className="mt-4">
                <div className="font-pixel text-[11px] uppercase text-plum">Avatar</div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {avatarPacks.map((pack) => (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => void chooseAvatarPack(pack.id)}
                      className={clsx(
                        "flex h-24 items-center gap-2 border-4 border-ink px-2 text-left font-black",
                        avatarPack === pack.id ? "bg-honey shadow-pixel-sm" : "bg-white",
                      )}
                      disabled={avatarPackBusy === pack.id}
                      aria-pressed={avatarPack === pack.id}
                    >
                      <PixelSprite animation={getSpriteAnimation("idle", pack.id)} className="h-16 shrink-0 [image-rendering:pixelated]" />
                      <span className="min-w-0 truncate">{pack.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="mt-3 border-4 border-ink bg-white p-3">
              <div className="font-pixel text-[12px] uppercase text-teal">Local preferences</div>
              <div className="mt-3 grid gap-2">
                <button
                  type="button"
                  onClick={toggleSoundEffects}
                  className={clsx("flex h-12 items-center justify-between border-4 border-ink px-3 font-pixel text-[11px] uppercase", soundEffectsEnabled ? "bg-honey" : "bg-white")}
                  aria-pressed={soundEffectsEnabled}
                >
                  <span>Sound effects</span>
                  <span>{soundEffectsEnabled ? "On" : "Off"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleChatNotifications()}
                  className={clsx("flex h-12 items-center justify-between border-4 border-ink px-3 font-pixel text-[11px] uppercase", chatNotificationsEnabled ? "bg-honey" : "bg-white")}
                  aria-pressed={chatNotificationsEnabled}
                >
                  <span>Chat alerts</span>
                  {chatNotificationsEnabled ? <Bell className="size-4" /> : <BellOff className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleDnd()}
                  className={clsx("flex h-12 items-center justify-between border-4 border-ink px-3 font-pixel text-[11px] uppercase", dndEnabled ? "bg-night text-white" : "bg-white")}
                  aria-pressed={dndEnabled}
                >
                  <span>DND</span>
                  <Moon className="size-4" />
                </button>
                {isDesktopRuntime ? (
                  <>
                    <button
                      type="button"
                      onClick={toggleCompanion}
                      className={clsx("flex h-12 items-center justify-between border-4 border-ink px-3 font-pixel text-[11px] uppercase", companionEnabled ? "bg-honey" : "bg-white")}
                      aria-pressed={companionEnabled}
                    >
                      <span>Floating avatar</span>
                      <span>{companionEnabled ? "On" : "Off"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleCompanionHideApp}
                      className={clsx("flex h-12 items-center justify-between border-4 border-ink px-3 font-pixel text-[11px] uppercase", companionHideApp ? "bg-honey" : "bg-white")}
                      aria-pressed={companionHideApp}
                    >
                      <span>Hide app with avatar</span>
                      <span>{companionHideApp ? "On" : "Off"}</span>
                    </button>
                  </>
                ) : null}
              </div>
            </section>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { playSound("close"); setSettingsOpen(false); }} className="h-12 border-4 border-ink bg-white font-pixel text-[12px] uppercase">
                Close
              </button>
              <button className="h-12 border-4 border-ink bg-moss font-pixel text-[12px] uppercase text-white">
                Save
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </main>
  );
}
