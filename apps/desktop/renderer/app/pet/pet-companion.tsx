"use client";

import type { PointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Check, Clock3, CloudRain, ExternalLink, Headphones, Hourglass, Music2, Pause, Play, Send, SkipBack, SkipForward, Sparkles, Waves, X } from "lucide-react";
import clsx from "clsx";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { activityOptions } from "@/components/grupstudy/activity-options";
import { loadIdentity, musicSettingsKey } from "@/components/grupstudy/client-state";
import type { ActivityMode, ClientIdentity, MusicPlayerSettings, TrackingMode } from "@/components/grupstudy/types";
import { formatClock, memberAvatarPack, memberSprite, statusForMode, timerDisplay } from "@/components/grupstudy/room-view-model";
import { activityRequiresRunningSession } from "@/lib/member-activity-policy";
import { companionPresenceControlPatch } from "@/lib/desktop-companion";
import { activeAudioKind, clampMixVolume, defaultMusicSettings, hasAmbientSourceEnabled, restoredMusicSettings } from "@/lib/music-player";
import { PixelSprite } from "@/components/pixel-avatar";
import lofiTrackManifest from "@/public/audio/lofi/manifest.json";

declare global {
  interface Window {
    grupstudyDesktop?: {
      openFullRoom: () => Promise<void>;
      openPopout: () => Promise<void>;
      moveCompanionBy?: (delta: { x: number; y: number }) => Promise<void>;
      setCompanionControlsOpen?: (open: boolean) => Promise<void>;
      setCompanionEnabled?: (enabled: boolean) => Promise<void>;
      setCompanionHideApp?: (enabled: boolean) => Promise<void>;
      setCompanionInputPassthrough?: (passthrough: boolean) => Promise<void>;
      setCompanionRoomActive?: (active: boolean) => Promise<void>;
      onCompanionCloseControls?: (callback: () => void) => () => void;
      platform: string;
    };
  }
}

function stopwatchSeconds(live: Doc<"roomPresence"> | undefined, now: number) {
  const base = live?.stopwatchElapsedSeconds ?? 0;
  return base + (live?.timerRunning && live.stopwatchStartedAt ? Math.max(0, Math.floor((now - live.stopwatchStartedAt) / 1000)) : 0);
}

function countdownSeconds(live: Doc<"roomPresence"> | undefined, now: number) {
  const duration = live?.timerDurationSeconds ?? 25 * 60;
  const elapsed = live?.timerRunning && live.timerStartedAt ? Math.max(0, Math.floor((now - live.timerStartedAt) / 1000)) : 0;
  return Math.max(0, duration - elapsed);
}

const petControlChannelName = "grupstudy:pet-control";
const spriteAlphaMasks = new Map<string, HTMLCanvasElement>();
const lofiTracks = lofiTrackManifest;
const fallbackMusicSettings = defaultMusicSettings(lofiTracks[0]?.id ?? "chill-lofi-inspired");
const ambientControls: Array<{
  enabledKey: keyof MusicPlayerSettings;
  icon: typeof Headphones;
  label: string;
  volumeKey: keyof MusicPlayerSettings;
}> = [
  { enabledKey: "rainEnabled", icon: CloudRain, label: "Rain", volumeKey: "rainVolume" },
  { enabledKey: "windEnabled", icon: Waves, label: "Wind", volumeKey: "windVolume" },
  { enabledKey: "noiseEnabled", icon: Sparkles, label: "Noise", volumeKey: "noiseVolume" },
];

function pointInElement(event: MouseEvent | globalThis.PointerEvent, element: HTMLElement | null) {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
}

function pointOnOpaqueSpritePixel(event: MouseEvent | globalThis.PointerEvent, spriteContainer: HTMLElement | null) {
  const image = spriteContainer?.querySelector("img");
  if (!image) return false;

  const rect = image.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return false;
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return true;

  const src = image.currentSrc || image.src;
  let canvas = spriteAlphaMasks.get(src);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return true;
    try {
      context.drawImage(image, 0, 0);
      spriteAlphaMasks.set(src, canvas);
    } catch {
      return true;
    }
  }

  const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width)));
  const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height)));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return true;
  return context.getImageData(x, y, 1, 1).data[3] > 24;
}

export function PetCompanion() {
  const [identity, setIdentity] = useState<ClientIdentity | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [popupOpen, setPopupOpen] = useState(false);
  const [optimisticPresence, setOptimisticPresence] = useState<Partial<Doc<"roomPresence">> | null>(null);
  const [draftMinutes, setDraftMinutes] = useState("25");
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicSettings, setMusicSettings] = useState<MusicPlayerSettings>(fallbackMusicSettings);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const passthroughRef = useRef<boolean | null>(null);
  const spriteRef = useRef<HTMLDivElement | null>(null);
  const snapshot = useQuery(api.rooms.getSnapshot, identity?.roomId ? { roomId: identity.roomId } : "skip");
  const setPresence = useMutation(api.rooms.setPresence);
  const recordFocusSession = useMutation(api.rooms.recordFocusSession);

  useEffect(() => {
    document.body.classList.add("pet-shell");
    setIdentity(loadIdentity());
    const localMusicSettings = window.localStorage.getItem(musicSettingsKey);
    if (localMusicSettings) {
      try {
        setMusicSettings(restoredMusicSettings(lofiTracks[0]?.id ?? fallbackMusicSettings.lofiTrackId, JSON.parse(localMusicSettings)));
      } catch {
        window.localStorage.removeItem(musicSettingsKey);
      }
    }
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const close = () => setPopupOpen(false);
    window.addEventListener("pointerdown", close);
    const unsubscribeCloseControls = window.grupstudyDesktop?.onCompanionCloseControls?.(() => setPopupOpen(false));
    return () => {
      document.body.classList.remove("pet-shell");
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", close);
      unsubscribeCloseControls?.();
    };
  }, []);

  useEffect(() => {
    void window.grupstudyDesktop?.setCompanionRoomActive?.(Boolean(identity?.roomId && identity?.memberId));
  }, [identity?.memberId, identity?.roomId]);

  const members = snapshot?.members ?? [];
  const presence = snapshot?.presence ?? [];
  const profiles = snapshot?.profiles ?? [];
  const currentMember = members.find((member) => member._id === identity?.memberId);
  const serverPresence = presence.find((live) => live.memberId === identity?.memberId);
  const mergedPresence = serverPresence && optimisticPresence
    ? { ...serverPresence, ...optimisticPresence }
    : (serverPresence ?? optimisticPresence ?? undefined);
  const currentPresence = mergedPresence as Doc<"roomPresence"> | undefined;
  const mode = (currentPresence?.mode ?? "idle") as ActivityMode;
  const trackingMode = (currentPresence?.trackingMode ?? "countdown") as TrackingMode;
  const display = timerDisplay(currentPresence, now);
  const pack = memberAvatarPack(currentMember, profiles);
  const sprite = memberSprite(currentPresence, pack);
  const typedStatus = currentPresence?.statusMessage?.trim() ?? "";
  const canControl = Boolean(identity && currentMember);
  const musicAudioKind = activeAudioKind(musicSettings);
  const musicActive = Boolean(musicAudioKind || currentPresence?.audioActive);
  const currentTrack = lofiTracks.find((track) => track.id === musicSettings.lofiTrackId) ?? lofiTracks[0];
  const setInputPassthrough = useCallback((passthrough: boolean) => {
    if (passthroughRef.current === passthrough) return;
    passthroughRef.current = passthrough;
    void window.grupstudyDesktop?.setCompanionInputPassthrough?.(passthrough);
  }, []);

  const updateCompanionInput = useCallback((event: MouseEvent | globalThis.PointerEvent) => {
    const overInteractivePixels = pointInElement(event, panelRef.current)
      || pointInElement(event, hudRef.current)
      || pointOnOpaqueSpritePixel(event, spriteRef.current);
    setInputPassthrough(!overInteractivePixels);
  }, [setInputPassthrough]);

  useEffect(() => {
    void window.grupstudyDesktop?.setCompanionControlsOpen?.(popupOpen);
    if (popupOpen) setInputPassthrough(false);
    if (!popupOpen) {
      setMusicOpen(false);
      setTimePickerOpen(false);
    }
    return () => {
      void window.grupstudyDesktop?.setCompanionControlsOpen?.(false);
    };
  }, [popupOpen, setInputPassthrough]);

  useEffect(() => {
    const update = (event: MouseEvent | globalThis.PointerEvent) => updateCompanionInput(event);
    const passthrough = () => setInputPassthrough(true);
    window.addEventListener("mousemove", update, true);
    window.addEventListener("pointermove", update, true);
    window.addEventListener("mouseleave", passthrough);
    setInputPassthrough(true);
    return () => {
      window.removeEventListener("mousemove", update, true);
      window.removeEventListener("pointermove", update, true);
      window.removeEventListener("mouseleave", passthrough);
      void window.grupstudyDesktop?.setCompanionInputPassthrough?.(false);
    };
  }, [setInputPassthrough, updateCompanionInput]);

  useEffect(() => {
    if (!serverPresence || !optimisticPresence) return;
    const timeout = window.setTimeout(() => setOptimisticPresence(null), 900);
    return () => window.clearTimeout(timeout);
  }, [optimisticPresence, serverPresence]);

  async function patchPresence(patch: {
    mode?: ActivityMode;
    running?: boolean;
    trackingMode?: TrackingMode;
    timerStartedAt?: number;
    timerDurationSeconds?: number;
    stopwatchStartedAt?: number;
    stopwatchElapsedSeconds?: number;
    statusMessage?: string;
  }) {
    if (!identity || !currentMember) return;
    const nextMode = patch.mode ?? mode;
    const nextTrackingMode = patch.trackingMode ?? trackingMode;
    const running = Boolean(patch.running ?? currentPresence?.timerRunning);
    const nextPresence = {
      ...currentPresence,
      ...patch,
      memberId: identity.memberId,
      status: statusForMode(nextMode, running),
      mode: nextMode,
      timerRunning: running,
      trackingMode: nextTrackingMode,
      statusMessage: (patch.statusMessage ?? currentPresence?.statusMessage ?? "").trim().slice(0, 96),
    };
    setOptimisticPresence(nextPresence);
    const controlPatch = companionPresenceControlPatch(currentPresence, {
      ...patch,
      mode: nextMode,
      trackingMode: patch.trackingMode,
      timerRunning: patch.running,
      statusMessage: patch.statusMessage,
    });
    try {
      const channel = new BroadcastChannel(petControlChannelName);
      channel.postMessage(controlPatch);
      channel.close();
    } catch {
      // The full room may not be open; the backend mutation still carries the change.
    }
    await setPresence({
      roomId: identity.roomId,
      memberId: identity.memberId,
      status: statusForMode(nextMode, running),
      mode: nextMode,
      timerRunning: running,
      trackingMode: nextTrackingMode,
      statusMessage: (patch.statusMessage ?? currentPresence?.statusMessage ?? "").trim().slice(0, 96),
      audioActive: currentPresence?.audioActive ?? false,
      ...(currentPresence?.audioKind ? { audioKind: currentPresence.audioKind } : {}),
      ...(patch.stopwatchStartedAt !== undefined ? { stopwatchStartedAt: patch.stopwatchStartedAt } : {}),
      ...(patch.stopwatchElapsedSeconds !== undefined ? { stopwatchElapsedSeconds: patch.stopwatchElapsedSeconds } : {}),
      ...(patch.timerStartedAt !== undefined ? { timerStartedAt: patch.timerStartedAt } : {}),
      ...(patch.timerDurationSeconds !== undefined ? { timerDurationSeconds: patch.timerDurationSeconds } : {}),
    });
  }

  function setCountdownMinutes(minutes: number) {
    const duration = Math.max(1, Math.min(23 * 60 + 59, Math.floor(minutes))) * 60;
    setDraftMinutes(String(Math.floor(duration / 60)));
    setTimePickerOpen(false);
    void patchPresence({
      trackingMode: "countdown",
      running: false,
      mode: activityRequiresRunningSession(mode) ? "idle" : mode,
      timerStartedAt: 0,
      timerDurationSeconds: duration,
      stopwatchStartedAt: 0,
    });
  }

  async function toggleTimer() {
    if (!currentPresence?.timerRunning) {
      const startedAt = Date.now();
      await patchPresence({
        running: true,
        mode: mode === "idle" ? "study" : mode,
        timerStartedAt: trackingMode === "countdown" ? startedAt : undefined,
        timerDurationSeconds: trackingMode === "countdown" ? Math.max(60, currentPresence?.timerDurationSeconds ?? 25 * 60) : undefined,
        stopwatchStartedAt: trackingMode === "stopwatch" ? startedAt : undefined,
        stopwatchElapsedSeconds: trackingMode === "stopwatch" ? currentPresence?.stopwatchElapsedSeconds ?? 0 : undefined,
      });
      return;
    }

    const endedAt = Date.now();
    const durationSeconds = trackingMode === "stopwatch" ? stopwatchSeconds(currentPresence, endedAt) : Math.max(0, (currentPresence?.timerDurationSeconds ?? 25 * 60) - countdownSeconds(currentPresence, endedAt));
    if (identity && currentMember && durationSeconds > 0) {
      await patchPresence({
        running: false,
        mode: activityRequiresRunningSession(mode) ? "idle" : mode,
        timerStartedAt: 0,
        stopwatchStartedAt: 0,
        stopwatchElapsedSeconds: trackingMode === "stopwatch" ? durationSeconds : undefined,
        timerDurationSeconds: trackingMode === "countdown" ? Math.max(60, countdownSeconds(currentPresence, endedAt)) : undefined,
      });
      void recordFocusSession({
        roomId: identity.roomId,
        memberId: identity.memberId,
        mode,
        trackingMode,
        durationSeconds,
        startedAt: currentPresence?.timerStartedAt ?? currentPresence?.stopwatchStartedAt ?? endedAt - durationSeconds * 1000,
        endedAt,
        interrupted: true,
        clientRecordId: `${identity.memberId}:${currentPresence?.timerStartedAt ?? currentPresence?.stopwatchStartedAt ?? endedAt}`,
        ...(currentPresence?.statusMessage ? { label: currentPresence.statusMessage.slice(0, 80) } : {}),
      });
      return;
    }
    await patchPresence({
      running: false,
      mode: activityRequiresRunningSession(mode) ? "idle" : mode,
      timerStartedAt: 0,
      stopwatchStartedAt: 0,
      stopwatchElapsedSeconds: trackingMode === "stopwatch" ? durationSeconds : undefined,
      timerDurationSeconds: trackingMode === "countdown" ? Math.max(60, countdownSeconds(currentPresence, endedAt)) : undefined,
    });
  }

  async function finishTimer() {
    if (!currentPresence?.timerRunning) return;
    const endedAt = Date.now();
    const durationSeconds = trackingMode === "stopwatch" ? stopwatchSeconds(currentPresence, endedAt) : Math.max(0, (currentPresence?.timerDurationSeconds ?? 25 * 60) - countdownSeconds(currentPresence, endedAt));
    await patchPresence({
      running: false,
      mode: activityRequiresRunningSession(mode) ? "idle" : mode,
      timerStartedAt: 0,
      stopwatchStartedAt: 0,
      stopwatchElapsedSeconds: trackingMode === "stopwatch" ? durationSeconds : undefined,
      timerDurationSeconds: trackingMode === "countdown" ? currentPresence?.timerDurationSeconds ?? 25 * 60 : undefined,
    });
    if (identity && currentMember && durationSeconds > 0) {
      void recordFocusSession({
        roomId: identity.roomId,
        memberId: identity.memberId,
        mode,
        trackingMode,
        durationSeconds,
        startedAt: currentPresence?.timerStartedAt ?? currentPresence?.stopwatchStartedAt ?? endedAt - durationSeconds * 1000,
        endedAt,
        interrupted: false,
        clientRecordId: `${identity.memberId}:${currentPresence?.timerStartedAt ?? currentPresence?.stopwatchStartedAt ?? endedAt}`,
        ...(currentPresence?.statusMessage ? { label: currentPresence.statusMessage.slice(0, 80) } : {}),
      });
    }
  }

  function resetTimer() {
    void patchPresence({
      running: false,
      mode: activityRequiresRunningSession(mode) ? "idle" : mode,
      timerStartedAt: 0,
      stopwatchStartedAt: 0,
      stopwatchElapsedSeconds: 0,
      timerDurationSeconds: trackingMode === "countdown" ? Math.max(60, currentPresence?.timerDurationSeconds ?? 25 * 60) : undefined,
    });
  }

  function postPetControlPatch(patch: Record<string, unknown>) {
    try {
      const channel = new BroadcastChannel(petControlChannelName);
      channel.postMessage(patch);
      channel.close();
    } catch {
      // The full room may not be open; local storage preserves the music state.
    }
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
      const normalized = hasAmbientSourceEnabled(next) ? next : { ...next, ambientPlaying: false };
      const audioKind = activeAudioKind(normalized);
      window.localStorage.setItem(musicSettingsKey, JSON.stringify(normalized));
      postPetControlPatch({ musicSettings: normalized });
      setOptimisticPresence((presence) => ({
        ...currentPresence,
        ...presence,
        audioActive: Boolean(audioKind),
        ...(audioKind ? { audioKind } : { audioKind: undefined }),
      }));
      return normalized;
    });
  }

  function chooseRelativeTrack(direction: 1 | -1) {
    const currentIndex = Math.max(0, lofiTracks.findIndex((track) => track.id === musicSettings.lofiTrackId));
    const nextIndex = (currentIndex + direction + lofiTracks.length) % lofiTracks.length;
    updateMusicSettings({ lofiTrackId: lofiTracks[nextIndex]?.id ?? lofiTracks[0]?.id ?? musicSettings.lofiTrackId });
  }

  function pointerDown(event: PointerEvent<HTMLElement>) {
    if (!pointInElement(event.nativeEvent, panelRef.current) && !pointInElement(event.nativeEvent, hudRef.current) && !pointOnOpaqueSpritePixel(event.nativeEvent, spriteRef.current)) {
      setInputPassthrough(true);
      return;
    }
    event.stopPropagation();
    dragRef.current = { pointerId: event.pointerId, x: event.screenX, y: event.screenY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.pointerId !== event.pointerId) return;
    if (event.buttons === 0) {
      dragRef.current = null;
      return;
    }
    const dx = event.screenX - drag.x;
    const dy = event.screenY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    drag.moved = true;
    drag.x = event.screenX;
    drag.y = event.screenY;
    void window.grupstudyDesktop?.moveCompanionBy?.({ x: dx, y: dy });
  }

  function pointerUp(event: PointerEvent<HTMLElement>) {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    const moved = dragRef.current.moved;
    dragRef.current = null;
    if (!moved) setPopupOpen((open) => !open);
  }

  function panelPointerUp() {
    dragRef.current = null;
  }

  function clearDrag() {
    dragRef.current = null;
  }

  return (
    <main className="h-screen overflow-hidden bg-transparent text-ink">
      <section className="relative flex h-full flex-col items-center justify-start pt-2">
        <button
          type="button"
          className={clsx("select-none text-center outline-none", popupOpen && "pointer-events-none opacity-0")}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={clearDrag}
          onLostPointerCapture={clearDrag}
          aria-label="Open avatar controls"
        >
          <div ref={hudRef} className="mx-auto w-fit max-w-[160px] border-2 border-ink bg-paper/95 px-2 py-1 text-center shadow-pixel-sm">
            <div className="flex items-center justify-center gap-1.5 font-pixel text-[11px] tabular-nums text-ink">
              {trackingMode === "stopwatch" ? <Clock3 className="size-3.5" /> : <Hourglass className="size-3.5" />}
              <span>{display.text || formatClock(0)}</span>
              {currentPresence?.audioActive ? <Headphones className="size-3.5 text-teal" /> : null}
            </div>
            {typedStatus ? <div className="mt-1 max-w-[140px] truncate text-xs font-black text-plum">{typedStatus}</div> : null}
          </div>
          <div ref={spriteRef} className="mx-auto mt-1 w-fit">
            <PixelSprite
              animation={sprite}
              playback={currentPresence?.timerRunning ? "active" : "ambient"}
              className="h-36 [image-rendering:pixelated] drop-shadow-[4px_4px_0_rgba(34,27,36,0.35)]"
              draggable={false}
            />
          </div>
        </button>

        {popupOpen ? (
          <div ref={panelRef} className="absolute left-2 right-2 top-2 z-10 border-4 border-ink bg-paper p-2 shadow-pixel" onPointerDown={(event) => event.stopPropagation()}>
            <div className="-mx-2 -mt-2 mb-2 flex cursor-grab select-none items-center justify-between gap-2 border-b-4 border-ink bg-[#7fc8b6] px-2 py-1.5 active:cursor-grabbing" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={panelPointerUp} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag}>
              <div className="flex items-center gap-2">
                {musicOpen ? (
                  <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setMusicOpen(false)} className="h-6 border-2 border-ink bg-paper px-2 font-pixel text-[8px] uppercase" aria-label="Back to quick controls">
                    Back
                  </button>
                ) : null}
                <div className="font-pixel text-[10px] uppercase">{musicOpen ? "Music controls" : "Quick controls"}</div>
              </div>
              <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setPopupOpen(false)} className="grid size-6 place-items-center border-2 border-ink bg-white" aria-label="Close avatar controls">
                <X className="size-3" />
              </button>
            </div>
            {musicOpen ? (
              <div className="border-4 border-ink bg-paper p-2 shadow-pixel-sm">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-pixel text-[9px] uppercase text-teal">
                    <Music2 className="size-3.5" />
                    Music
                  </div>
                  <div className={clsx("border-2 border-ink px-1.5 py-0.5 font-pixel text-[8px] uppercase", musicActive ? "bg-[#d7efe7] text-teal" : "bg-white text-plum")}>
                    {musicAudioKind ?? "off"}
                  </div>
                </div>
                <section className={clsx("border-2 border-ink p-1.5", musicSettings.lofiPlaying ? "bg-white" : "bg-[#e8e2d6]")}>
                  <div className="mb-1 truncate text-xs font-black">{currentTrack?.title ?? "Lofi tracks"}</div>
                  <div className="grid grid-cols-[2.25rem_1fr_2.25rem] overflow-hidden border-2 border-ink bg-paper">
                    <button type="button" onClick={() => chooseRelativeTrack(-1)} className="grid h-8 place-items-center border-r-2 border-ink" aria-label="Previous lofi track">
                      <SkipBack className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => updateMusicSettings({ lofiPlaying: !musicSettings.lofiPlaying })} className={clsx("grid h-8 place-items-center border-r-2 border-ink", musicSettings.lofiPlaying ? "bg-[#f0a06d]" : "bg-moss text-white")} aria-label={musicSettings.lofiPlaying ? "Pause lofi" : "Play lofi"}>
                      {musicSettings.lofiPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
                    </button>
                    <button type="button" onClick={() => chooseRelativeTrack(1)} className="grid h-8 place-items-center" aria-label="Next lofi track">
                      <SkipForward className="size-3.5" />
                    </button>
                  </div>
                  <select value={musicSettings.lofiTrackId} onChange={(event) => updateMusicSettings({ lofiTrackId: event.target.value })} className="mt-1.5 h-8 w-full border-2 border-ink bg-white px-1.5 text-[11px] font-black outline-none">
                    {lofiTracks.map((track) => <option key={track.id} value={track.id}>{track.title}</option>)}
                  </select>
                  <label className="mt-1.5 grid gap-1">
                    <span className="flex items-center justify-between gap-2 font-pixel text-[8px] uppercase text-teal">Lofi <span className="text-ink">{Math.round(musicSettings.lofiVolume * 100)}%</span></span>
                    <input type="range" min="0" max="1" step="0.01" value={musicSettings.lofiVolume} onChange={(event) => updateMusicSettings({ lofiVolume: Number(event.target.value) })} className="w-full accent-[#5b9854]" />
                  </label>
                </section>
                <section className={clsx("mt-1.5 border-2 border-ink p-1.5", musicSettings.ambientPlaying ? "bg-white" : "bg-[#e8e2d6]")}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="font-pixel text-[9px] uppercase text-teal">Ambient</div>
                    <button
                      type="button"
                      onClick={() => updateMusicSettings({
                        ambientPlaying: !musicSettings.ambientPlaying,
                        ...(!musicSettings.ambientPlaying && !musicSettings.rainEnabled && !musicSettings.windEnabled && !musicSettings.noiseEnabled ? { rainEnabled: true } : {}),
                      })}
                      className={clsx("flex h-7 items-center gap-1 border-2 border-ink px-2 font-pixel text-[8px] uppercase", musicSettings.ambientPlaying ? "bg-moss text-white" : "bg-paper")}
                      aria-pressed={musicSettings.ambientPlaying}
                    >
                      {musicSettings.ambientPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
                      {musicSettings.ambientPlaying ? "Pause" : "Play"}
                    </button>
                  </div>
                  <div className="grid gap-1">
                    {ambientControls.map((item) => {
                      const Icon = item.icon;
                      const enabled = Boolean(musicSettings[item.enabledKey]);
                      const volume = Number(musicSettings[item.volumeKey]);
                      return (
                        <div key={item.label} className="grid grid-cols-[1.7rem_1fr] items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateMusicSettings({
                              [item.enabledKey]: !enabled,
                              ...(!enabled ? { ambientPlaying: true } : {}),
                            } as Partial<MusicPlayerSettings>)}
                            className={clsx("relative grid size-6 place-items-center border-2 border-ink", enabled ? "bg-honey" : "bg-paper opacity-80")}
                            aria-label={`${enabled ? "Disable" : "Enable"} ${item.label}`}
                            aria-pressed={enabled}
                          >
                            <Icon className="size-3" />
                            {!enabled ? <X className="absolute size-5 text-peach" strokeWidth={3} /> : null}
                          </button>
                          <label className="min-w-0">
                            <span className="flex items-center justify-between gap-2 font-pixel text-[8px] uppercase text-teal">{item.label}<span className="text-ink">{Math.round(volume * 100)}%</span></span>
                            <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => updateMusicSettings({ [item.volumeKey]: Number(event.target.value) } as Partial<MusicPlayerSettings>)} className="w-full accent-[#5b9854]" />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : (
              <>
            <div className="flex h-10 overflow-hidden border-4 border-ink bg-white">
              <input
                value={currentPresence?.statusMessage ?? ""}
                onChange={(event) => void patchPresence({ statusMessage: event.target.value })}
                className="min-w-0 flex-1 bg-transparent px-2 text-sm font-black outline-none"
                placeholder="Status..."
                disabled={!canControl}
              />
              <button type="button" disabled={!canControl} onClick={() => void patchPresence({ statusMessage: currentPresence?.statusMessage ?? "" })} className="grid size-10 shrink-0 place-items-center bg-[#7fc8b6] shadow-[inset_4px_0_0_#221b24] disabled:opacity-40" aria-label="Share status">
                <Send className="size-4" />
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {activityOptions.filter((option) => option.mode !== "away").map((option) => {
                const Icon = option.icon;
                const locked = activityRequiresRunningSession(option.mode) && !currentPresence?.timerRunning;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    disabled={!canControl || locked}
                    onClick={() => void patchPresence({ mode: option.mode })}
                    className={clsx("grid h-7 place-items-center border-2 border-ink disabled:opacity-40", option.mode === mode ? "bg-honey" : "bg-white")}
                    aria-label={option.label}
                  >
                    <Icon className="size-3" />
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex h-10 w-full items-center overflow-hidden border-4 border-ink bg-white">
              <button
                type="button"
                disabled={!canControl}
                onClick={() => {
                  setTimePickerOpen(false);
                  setMusicOpen(true);
                }}
                className={clsx("relative grid h-full w-10 shrink-0 place-items-center shadow-[inset_-4px_0_0_#221b24] transition-colors disabled:opacity-40", musicActive ? "bg-[#d7efe7] text-teal" : "bg-white hover:bg-[#fff2bf]")}
                aria-label="Toggle music controls"
              >
                <Headphones className="size-4" />
                {musicActive ? <span className="absolute right-1 top-1 size-2 border border-ink bg-moss" /> : null}
              </button>
              <button
                type="button"
                disabled={!canControl || Boolean(currentPresence?.timerRunning)}
                onClick={() => {
                  setTimePickerOpen(false);
                  void patchPresence({ trackingMode: trackingMode === "countdown" ? "stopwatch" : "countdown", running: false });
                }}
                className="grid h-full w-10 shrink-0 place-items-center bg-[#7fc8b6] shadow-[inset_-4px_0_0_#221b24] transition-colors hover:bg-[#6ebda8] disabled:cursor-not-allowed disabled:bg-[#d8d8d8] disabled:text-[#7a6177]"
                aria-label={trackingMode === "countdown" ? "Switch to Stopwatch" : "Switch to Timer"}
              >
                {trackingMode === "countdown" ? <Hourglass className="size-4" /> : <Clock3 className="size-4" />}
              </button>
              <button
                type="button"
                disabled={!canControl}
                onClick={() => {
                  if (trackingMode === "countdown" && !currentPresence?.timerRunning) {
                    setDraftMinutes(String(Math.floor((currentPresence?.timerDurationSeconds ?? 25 * 60) / 60)));
                    setTimePickerOpen((open) => !open);
                  }
                }}
                className={clsx("h-full min-w-0 flex-1 px-2 text-center text-xl font-black tabular-nums outline-none disabled:opacity-40", trackingMode === "countdown" && !currentPresence?.timerRunning ? "hover:bg-[#fff2bf]" : "cursor-default")}
                aria-label={trackingMode === "countdown" && !currentPresence?.timerRunning ? "Set timer duration" : "Current timer"}
              >
                {display.text || formatClock(0)}
              </button>
              <button
                type="button"
                disabled={!canControl}
                onClick={() => void toggleTimer()}
                className={clsx("grid h-full w-10 shrink-0 place-items-center shadow-[inset_4px_0_0_#221b24] transition-colors disabled:opacity-40", currentPresence?.timerRunning ? "bg-[#f0a06d] hover:bg-[#e6905c]" : "bg-moss text-white hover:bg-[#5b9854]")}
                aria-label={currentPresence?.timerRunning ? "Pause timer" : "Start timer"}
              >
                {currentPresence?.timerRunning ? <Pause className="size-4" /> : <Play className="size-5" />}
              </button>
              <button type="button" disabled={!canControl} onClick={() => void finishTimer()} className="grid h-full w-10 shrink-0 place-items-center bg-moss text-white shadow-[inset_4px_0_0_#221b24] transition-colors hover:bg-[#5b9854] disabled:opacity-40" aria-label="Finish and save session">
                <Check className="size-4" />
              </button>
              <button type="button" disabled={!canControl} onClick={resetTimer} className="grid h-full w-10 shrink-0 place-items-center bg-peach shadow-[inset_4px_0_0_#221b24] transition-colors hover:bg-[#e6905c] disabled:opacity-40" aria-label="Reset without saving session">
                <X className="size-4" />
              </button>
            </div>
            {timePickerOpen && trackingMode === "countdown" ? (
              <div className="mt-1.5 border-4 border-ink bg-paper p-2 shadow-pixel">
                <div className="mb-1.5 text-xs font-black uppercase text-teal">Set timer</div>
                <div className="mb-2 grid grid-cols-5 gap-1.5">
                  {[5, 15, 25, 45, 60].map((minutes) => (
                    <button key={minutes} type="button" disabled={!canControl} onClick={() => setCountdownMinutes(minutes)} className="h-8 border-2 border-ink bg-honey text-xs font-black tabular-nums disabled:opacity-40">
                      {minutes}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <input
                    value={draftMinutes}
                    onChange={(event) => setDraftMinutes(event.target.value.replace(/\D/g, "").slice(0, 3))}
                    className="h-9 min-w-0 border-4 border-ink bg-white px-2 text-sm font-black outline-none"
                    inputMode="numeric"
                    aria-label="Timer minutes"
                  />
                  <button type="button" disabled={!canControl || !draftMinutes} onClick={() => setCountdownMinutes(Number(draftMinutes || 25))} className="h-9 border-4 border-ink bg-honey px-3 text-xs font-black uppercase shadow-pixel-sm disabled:opacity-40">
                    Set
                  </button>
                </div>
              </div>
            ) : null}
            <button type="button" onClick={() => window.grupstudyDesktop?.openFullRoom()} className="mt-1.5 flex h-9 w-full items-center justify-center gap-2 border-4 border-ink bg-honey font-pixel text-[9px] uppercase shadow-pixel-sm">
              <ExternalLink className="size-3" />
              Open app
            </button>
              </>
            )}
          </div>
        ) : null}
      </section>
    </main>
  );
}
