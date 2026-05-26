"use client";

import { CircleHelp, Link2, Sparkles, StickyNote, TimerReset, X } from "lucide-react";
import clsx from "clsx";
import { motionBackdrop, motionPanel } from "@/components/grupstudy/motion";
import type { ToastMessage } from "@/components/grupstudy/types";

type AnimatedPresence = {
  mounted: boolean;
  open: boolean;
};

type HelpGuideModalProps = {
  presence: AnimatedPresence;
  onClose: () => void;
};

type ToastStackProps = {
  toasts: ToastMessage[];
};

export function HelpGuideModal({ presence, onClose }: HelpGuideModalProps) {
  if (!presence.mounted) return null;

  return (
    <div className={motionBackdrop(presence.open, "fixed inset-0 z-50 grid cursor-default place-items-center bg-[rgba(34,27,36,0.42)] p-4")} role="button" tabIndex={-1} aria-label="Close how to use guide" onClick={onClose} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <div className={motionPanel(presence.open, "max-h-[calc(100vh-2rem)] w-full max-w-2xl cursor-auto overflow-y-auto border-4 border-ink bg-paper p-4 text-left shadow-pixel")} role="presentation" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-pixel text-[11px] uppercase text-teal">Quick guide</div>
            <div className="font-pixel text-xl uppercase">How to grupstudy</div>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center border-2 border-ink bg-white" aria-label="Close guide">
            <X className="size-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <section className="border-4 border-ink bg-white p-3">
            <div className="mb-3 grid size-12 place-items-center border-4 border-ink bg-honey">
              <Link2 className="size-5" />
            </div>
            <div className="font-pixel text-[12px] uppercase text-teal">Bring friends in</div>
            <p className="mt-2 text-sm font-bold leading-snug text-plum">
              Copy an invite link from the top bar when you are online. Open rooms let friends step in; closed rooms send requests to the owner.
            </p>
          </section>

          <section className="border-4 border-ink bg-white p-3">
            <div className="mb-3 grid size-12 place-items-center border-4 border-ink bg-[#d7efe7]">
              <TimerReset className="size-5 text-teal" />
            </div>
            <div className="font-pixel text-[12px] uppercase text-teal">Set your vibe</div>
            <p className="mt-2 text-sm font-bold leading-snug text-plum">
              Pick study, coding, break, here, or away. Start the timer or stopwatch so your avatar and status match what you are doing.
            </p>
          </section>

          <section className="border-4 border-ink bg-white p-3">
            <div className="mb-3 grid size-12 place-items-center border-4 border-ink bg-peach">
              <StickyNote className="size-5" />
            </div>
            <div className="font-pixel text-[12px] uppercase text-teal">Use the room</div>
            <p className="mt-2 text-sm font-bold leading-snug text-plum">
              Chat on the side, pin notes to the board, drag yourself around, and click a friend to see their focus history.
            </p>
          </section>
        </div>

        <div className="mt-4 border-4 border-ink bg-[#fff8dc] p-3">
          <div className="font-pixel text-[12px] uppercase text-teal">Tiny routine</div>
          <ol className="mt-2 grid gap-2 text-sm font-black leading-snug text-ink sm:grid-cols-4">
            <li className="border-2 border-ink bg-white p-2">1. Join or create a room.</li>
            <li className="border-2 border-ink bg-white p-2">2. Invite one or two friends.</li>
            <li className="border-2 border-ink bg-white p-2">3. Choose an activity and start time.</li>
            <li className="border-2 border-ink bg-white p-2">4. Drop notes when ideas show up.</li>
          </ol>
        </div>

        <div className="mt-5 flex justify-end">
          <button type="button" onClick={onClose} className="h-12 border-4 border-ink bg-moss px-5 font-pixel text-[12px] uppercase text-white">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastStack({ toasts }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2 md:top-24" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={clsx(
            "flex min-h-12 items-center gap-2 border-4 border-ink bg-night px-3 py-2 text-sm font-black uppercase text-white shadow-pixel transition-[opacity,transform,filter] duration-200 ease-out",
            toast.exiting ? "translate-x-3 scale-[0.98] opacity-0 blur-md" : "animate-[pixel-toast-in_180ms_ease-out] translate-x-0 scale-100 opacity-100 blur-0",
          )}
        >
          <Sparkles className="size-4 shrink-0 text-honey" />
          <span className="min-w-0 break-words">{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
