"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import type { SpriteAnimation } from "@/lib/sprite-data";

type PixelAvatarProps = {
  animation: SpriteAnimation;
  isRunning: boolean;
  onClick: () => void;
};

type SpritePlayback = "still" | "ambient" | "active";

type PixelSpriteProps = {
  animation: SpriteAnimation;
  playback?: SpritePlayback;
  alt?: string;
  className?: string;
  draggable?: boolean;
};

function randomBetween([min, max]: [number, number]) {
  return min + Math.floor(Math.random() * Math.max(1, max - min));
}

function safeFrameIndex(animation: SpriteAnimation, index: number) {
  return Math.max(0, Math.min(animation.frames.length - 1, index));
}

export function PixelSprite({
  animation,
  playback = "still",
  alt = "",
  className,
  draggable = false,
}: PixelSpriteProps) {
  const [frameIndex, setFrameIndex] = useState(0);
  const holdFrame = safeFrameIndex(animation, animation.playback.holdFrame);
  const activeSequence = animation.playback.actionFrames.join(",");
  const ambientSequence = animation.playback.ambientFrames.join(",");
  const frameList = animation.frames.join("|");

  useEffect(() => {
    setFrameIndex(holdFrame);
  }, [animation.key, animation.packId, holdFrame, playback]);

  useEffect(() => {
    if (playback === "still" || animation.frames.length <= 1) {
      setFrameIndex(holdFrame);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    const sequence = playback === "active" ? animation.playback.actionFrames : animation.playback.ambientFrames;
    const restMs = playback === "active" ? animation.playback.activeRestMs : animation.playback.ambientRestMs;

    const rest = (delay = randomBetween(restMs)) => {
      setFrameIndex(holdFrame);
      timer = window.setTimeout(play, delay);
    };

    const play = () => {
      let cursor = 0;
      const tick = () => {
        if (cancelled) return;
        setFrameIndex(safeFrameIndex(animation, sequence[cursor] ?? holdFrame));
        cursor += 1;
        if (cursor < sequence.length) {
          timer = window.setTimeout(tick, animation.playback.frameMs);
        } else {
          rest();
        }
      };
      tick();
    };

    rest(playback === "active" ? 250 : 900);
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [
    activeSequence,
    ambientSequence,
    animation.frames.length,
    animation.key,
    animation.packId,
    animation.playback.activeRestMs,
    animation.playback.ambientRestMs,
    animation.playback.frameMs,
    frameList,
    holdFrame,
    playback,
  ]);

  const currentFrame = animation.frames[frameIndex] ?? animation.frames[0];

  return (
    <img
      src={currentFrame}
      alt={alt}
      className={clsx("w-auto max-w-none object-contain", className)}
      draggable={draggable}
    />
  );
}

export function PixelAvatar({ animation, isRunning, onClick }: PixelAvatarProps) {

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative grid h-[min(56vw,330px)] min-h-[240px] w-full place-items-end overflow-hidden border-4 border-ink bg-[#7fc8b6] shadow-pixel outline-none transition active:translate-y-1 active:shadow-pixel-sm"
      aria-label="Cycle avatar mode"
    >
      <div className="absolute inset-x-0 top-0 h-20 bg-[#9fd7c8]" />
      <div className="absolute inset-x-0 bottom-0 h-[34%] border-t-4 border-ink bg-[#d7925f]" />
      <div className="absolute bottom-[25%] left-[8%] right-[8%] h-10 border-4 border-ink bg-[#8d5738] shadow-pixel-sm" />
      <div className="absolute bottom-[18%] left-[13%] h-16 w-5 border-x-4 border-ink bg-[#6b3d2c]" />
      <div className="absolute bottom-[18%] right-[13%] h-16 w-5 border-x-4 border-ink bg-[#6b3d2c]" />
      <div className="absolute left-5 top-5 border-4 border-ink bg-paper px-3 py-2 font-pixel text-[10px] uppercase tracking-normal text-ink shadow-pixel-sm">
        {animation.mood}
      </div>
      <div
        className="absolute right-6 top-6 size-6 border-4 border-ink"
        style={{ backgroundColor: animation.accent }}
      />
      <PixelSprite
        animation={animation}
        playback={isRunning ? "active" : "ambient"}
        className={clsx(
          "relative z-10 mb-[12%] h-[70%] max-h-64 w-auto select-none object-contain transition duration-150 [image-rendering:pixelated]",
          isRunning ? "scale-105" : "scale-100",
        )}
        draggable={false}
      />
      <div className="absolute inset-0 opacity-[0.08] [background-image:linear-gradient(#221b24_1px,transparent_1px),linear-gradient(90deg,#221b24_1px,transparent_1px)] [background-size:16px_16px]" />
      <span className="sr-only">{animation.status}</span>
    </button>
  );
}
