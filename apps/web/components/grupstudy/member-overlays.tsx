"use client";

import type { CSSProperties, ReactNode } from "react";
import { BarChart3, X } from "lucide-react";
import clsx from "clsx";
import type { Doc } from "@/convex/_generated/dataModel";
import { motionBackdrop, motionPanel } from "@/components/grupstudy/motion";
import { formatClock, formatShortDateTime } from "@/components/grupstudy/room-view-model";
import { PixelSprite } from "@/components/pixel-avatar";
import type { SpriteAnimation } from "@/lib/sprite-data";
import type { TrackingMode } from "@/components/grupstudy/types";

type AnimatedPresence = {
  mounted: boolean;
  open: boolean;
};

type TimerDisplay = {
  state: "running" | "paused" | "stopped";
  text: string;
  trackingMode?: TrackingMode;
};

type SessionHistoryItem = {
  activity: string;
  durationSeconds: number;
  endedAt?: number;
  label?: string;
  startedAt: number;
  trackingMode: string;
};

type MemberStatsCardProps = {
  barHeights: number[];
  cardToneClass: string;
  className?: string;
  display: TimerDisplay;
  joinedSeconds: number;
  name: string;
  sprite: SpriteAnimation;
  statusText: string;
  style?: CSSProperties;
  timerIcon: ReactNode;
  todaySeconds: number;
};

type MemberDetailsDialogProps = {
  action?: ReactNode;
  display: TimerDisplay;
  history: SessionHistoryItem[];
  joinedSeconds: number;
  name: string;
  onClose: () => void;
  presence: AnimatedPresence;
  sprite: SpriteAnimation;
  statusText: string;
  totalSeconds: number;
};

export function MemberStatsCard({
  barHeights,
  cardToneClass,
  className,
  display,
  joinedSeconds,
  name,
  sprite,
  statusText,
  style,
  timerIcon,
  todaySeconds,
}: MemberStatsCardProps) {
  return (
    <div style={style} className={clsx("pointer-events-none w-64 border-4 border-ink p-3 text-left text-ink shadow-pixel transition-[opacity,transform,filter] duration-200 ease-out", cardToneClass, className)}>
      <div className="flex items-center gap-3">
        <div className="grid size-12 place-items-end border-4 border-ink bg-[#8ccfc0]">
          <PixelSprite animation={sprite} className="h-10 [image-rendering:pixelated]" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-base font-black">{name}</div>
          <div className="mt-1 flex items-center gap-2 text-xs font-black text-teal">
            {timerIcon}
            <span className="tabular-nums">{display.text || formatClock(joinedSeconds)}</span>
          </div>
        </div>
      </div>
      <div className="mt-2 max-h-20 overflow-y-auto whitespace-pre-wrap break-words border-2 border-ink bg-white px-2 py-1 text-xs font-black leading-snug text-plum">
        {statusText}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-black">
        <div className="border-2 border-ink bg-white p-2">
          <div className="text-teal">Room</div>
          <div className="text-base tabular-nums">{formatClock(joinedSeconds)}</div>
        </div>
        <div className="border-2 border-ink bg-white p-2">
          <div className="text-teal">Today</div>
          <div className="text-base tabular-nums">{formatClock(todaySeconds)}</div>
        </div>
      </div>
      <div className="mt-3 border-2 border-ink bg-white p-2">
        <div className="mb-2 flex items-center gap-2 text-xs font-black text-teal">
          <BarChart3 className="size-3.5" />
          Session rhythm
        </div>
        {barHeights.length > 0 ? (
          <div className="flex h-12 items-end gap-1">
            {barHeights.map((height) => (
              <span key={height} className="w-full border border-ink bg-[#7fc8b6]" style={{ height: `${height}%` }} />
            ))}
          </div>
        ) : (
          <div className="flex h-12 items-center justify-center border-2 border-dashed border-ink text-xs font-black text-plum">
            No sessions yet
          </div>
        )}
      </div>
    </div>
  );
}

export function MemberDetailsDialog({
  action,
  display,
  history,
  joinedSeconds,
  name,
  onClose,
  presence,
  sprite,
  statusText,
  totalSeconds,
}: MemberDetailsDialogProps) {
  if (!presence.mounted) return null;

  return (
    <div className={motionBackdrop(presence.open, "fixed inset-0 z-[130] grid cursor-default place-items-center bg-[rgba(34,27,36,0.48)] p-4")} role="button" tabIndex={-1} aria-label="Close member details" onClick={onClose} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <div className={motionPanel(presence.open, "max-h-[calc(100vh-2rem)] w-full max-w-xl cursor-auto overflow-hidden border-4 border-ink bg-paper text-left shadow-pixel")} role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b-4 border-ink bg-white p-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-16 shrink-0 place-items-end border-4 border-ink bg-[#8ccfc0]">
              <PixelSprite animation={sprite} playback={display.state === "running" ? "active" : "ambient"} className="h-14 [image-rendering:pixelated]" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-pixel text-lg uppercase">{name}</div>
              <div className="mt-1 flex items-center gap-2 text-sm font-black text-teal">
                <span className="tabular-nums">{display.text || "Idle"}</span>
              </div>
            </div>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 shrink-0 place-items-center border-2 border-ink bg-paper" aria-label="Close member details">
            <X className="size-4" />
          </button>
        </div>

        <div className="grid gap-3 p-3 sm:grid-cols-3">
          <div className="border-4 border-ink bg-white p-3">
            <div className="font-pixel text-[10px] uppercase text-teal">Room time</div>
            <div className="mt-1 text-lg font-black tabular-nums">{formatClock(joinedSeconds)}</div>
          </div>
          <div className="border-4 border-ink bg-white p-3">
            <div className="font-pixel text-[10px] uppercase text-teal">Focus total</div>
            <div className="mt-1 text-lg font-black tabular-nums">{formatClock(totalSeconds)}</div>
          </div>
          <div className="border-4 border-ink bg-white p-3">
            <div className="font-pixel text-[10px] uppercase text-teal">Sessions</div>
            <div className="mt-1 text-lg font-black tabular-nums">{history.length}</div>
          </div>
        </div>

        <div className="mx-3 grid gap-3">
          <div className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words border-4 border-ink bg-white p-3 text-sm font-black leading-snug text-plum">
            {statusText}
          </div>
          {action ? <div>{action}</div> : null}
        </div>

        <div className="mt-3 border-t-4 border-ink bg-white">
          <div className="flex h-10 items-center justify-between border-b-4 border-ink px-3 font-pixel text-[11px] uppercase text-teal">
            <span>Room activity</span>
            <span>{formatClock(totalSeconds)}</span>
          </div>
          <div className="max-h-72 overflow-y-auto p-3">
            {history.length > 0 ? (
              <div className="grid gap-2">
                {history.map((item) => (
                  <div key={`${item.startedAt}-${item.activity}-${item.durationSeconds}`} className="border-4 border-ink bg-paper p-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black text-plum">{item.label || item.activity}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-black uppercase text-[#7a6177]">
                          <span>{item.activity}</span>
                          <span>{formatShortDateTime(item.startedAt)}</span>
                          <span>{formatShortDateTime(item.endedAt)}</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-sm font-black tabular-nums text-ink">
                        {formatClock(item.durationSeconds)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid h-28 place-items-center border-4 border-dashed border-ink bg-paper font-black text-plum">
                No saved sessions yet
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
