"use client";

import type { FormEventHandler, ReactNode } from "react";
import { CircleHelp, Home, Link2, StickyNote, UserRound, Users } from "lucide-react";
import clsx from "clsx";
import { defaultGuestNamePlaceholder } from "@/lib/grupstudy-ux";
import { getSpriteAnimation, type AvatarPackId } from "@/lib/sprite-data";
import { PixelSprite } from "@/components/pixel-avatar";
import type { RoomJoinState } from "@/components/grupstudy/types";

type EntryExperience = {
  authAction: string;
  eyebrow: string;
  headline: string;
  subcopy: string;
  surface: "home";
  primaryAction: string;
};

type EntryScreenProps = {
  accountEntryName: string;
  avatarPack: AvatarPackId;
  accountPopup: ReactNode;
  authPopup: ReactNode;
  busy: string;
  displayName: string;
  entryExperience: EntryExperience;
  entryFormMode: "create" | "join";
  helpGuideModal: ReactNode;
  homeSocialPanel?: ReactNode;
  isAuthenticated: boolean;
  joinWaitMessage: string;
  liveInviteCode: string;
  newRoomJoinState: RoomJoinState;
  recentNotes?: Array<{
    note: {
      _id: string;
      body: string;
      title?: string;
      updatedAt: number;
      visibility?: "personal" | "room";
    };
    room: { name: string } | null;
  }>;
  roomName: string;
  toastStack: ReactNode;
  useAccountEntryName: boolean;
  onDisplayNameChange: (value: string) => void;
  onEntryNameEditingChange: (editing: boolean | ((current: boolean) => boolean)) => void;
  onHelpOpenChange: (open: boolean) => void;
  onInviteCodeChange: (value: string) => void;
  onJoinModeChange: (mode: "create" | "join") => void;
  onJoinWaitMessageChange: (message: string) => void;
  onNewRoomJoinStateChange: (state: RoomJoinState) => void;
  onReplaceRoute: (url: string) => void;
  onRoomNameChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onToggleAccount: () => void;
};

export function EntryScreen({
  accountEntryName,
  avatarPack,
  accountPopup,
  authPopup,
  busy,
  displayName,
  entryExperience,
  entryFormMode,
  helpGuideModal,
  homeSocialPanel,
  isAuthenticated,
  joinWaitMessage,
  liveInviteCode,
  newRoomJoinState,
  recentNotes,
  roomName,
  toastStack,
  useAccountEntryName,
  onDisplayNameChange,
  onEntryNameEditingChange,
  onHelpOpenChange,
  onInviteCodeChange,
  onJoinModeChange,
  onJoinWaitMessageChange,
  onNewRoomJoinStateChange,
  onReplaceRoute,
  onRoomNameChange,
  onSubmit,
  onToggleAccount,
}: EntryScreenProps) {
  return (
    <main className="min-h-[100dvh] w-full max-w-full overflow-hidden bg-shell text-ink">
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col px-3 py-3 sm:px-4 sm:py-5 lg:px-6">
        <header className="flex h-12 min-w-0 items-center gap-2 border-2 border-ink bg-paper px-3 shadow-pixel-sm">
          <div className="mr-auto font-pixel text-[12px] uppercase text-teal">grupstudy</div>
          <button type="button" onClick={() => onHelpOpenChange(true)} className="hidden h-8 items-center gap-2 border-2 border-ink bg-white px-3 font-pixel text-[10px] uppercase hover:bg-[#fff2bf] sm:flex">
            <CircleHelp className="size-4" />
            Guide
          </button>
          <button
            type="button"
            onClick={onToggleAccount}
            className={clsx("flex h-8 items-center gap-2 border-2 border-ink px-3 font-pixel text-[10px] uppercase hover:bg-[#fff2bf]", isAuthenticated ? "bg-[#d7efe7] text-teal" : "bg-white")}
          >
            <UserRound className="size-4" />
            {entryExperience.authAction}
          </button>
        </header>

        <div className="grid flex-1 grid-cols-1 py-3 sm:py-5 lg:grid-cols-[minmax(0,1fr)_390px]">
          <section className="relative min-h-[340px] overflow-hidden border-2 border-ink bg-[#9bcfc3] shadow-pixel sm:min-h-[460px] lg:min-h-0">
            <div className="absolute inset-x-0 bottom-0 h-[31%] border-t-2 border-ink bg-[#d59b67]" />
            <div className="absolute left-5 top-5 max-w-xl pr-5 sm:left-6 sm:top-6 sm:pr-6">
              <div className="font-pixel text-[10px] uppercase text-[#355f59]">{entryExperience.eyebrow}</div>
              <h1 className="mt-3 max-w-2xl font-pixel text-3xl uppercase leading-tight sm:text-5xl">
                {entryExperience.headline}
              </h1>
              <p className="mt-3 max-w-md text-sm font-black leading-snug text-[#2d2b34] sm:mt-4 sm:text-lg">
                {entryExperience.subcopy}
              </p>
            </div>

            <PixelSprite
              animation={getSpriteAnimation("coding_work", avatarPack)}
              playback="active"
              className="absolute bottom-[17%] left-1/2 h-44 -translate-x-1/2 [image-rendering:pixelated] sm:bottom-[21%] sm:h-72"
            />
          </section>

          <section className="border-x-2 border-b-2 border-ink bg-paper p-3 shadow-pixel sm:p-4 lg:border-l-0 lg:border-t-2">
            <div className="grid gap-4">
              <div className="grid grid-cols-2 border-2 border-ink font-pixel text-[10px] uppercase">
                <button
                  type="button"
                  onClick={() => {
                    onInviteCodeChange("");
                    onJoinModeChange("create");
                    onJoinWaitMessageChange("");
                    onReplaceRoute("/");
                  }}
                  className={clsx("flex h-11 items-center justify-center gap-2", entryFormMode === "create" ? "bg-honey" : "bg-white")}
                >
                  <Home className="size-4" />
                  My room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onJoinModeChange("join");
                    onJoinWaitMessageChange("");
                  }}
                  className={clsx("flex h-11 items-center justify-center gap-2 border-l-2 border-ink", entryFormMode === "join" ? "bg-honey" : "bg-white")}
                >
                  <Link2 className="size-4" />
                  Join link
                </button>
              </div>

              <form onSubmit={onSubmit} className="space-y-3">
                {!useAccountEntryName ? (
                  <label className="block">
                    <span className="font-pixel text-[10px] uppercase text-teal">Your name</span>
                    <input
                      value={displayName}
                      onChange={(event) => onDisplayNameChange(event.target.value)}
                      maxLength={32}
                      required
                      className="mt-2 h-12 w-full border-2 border-ink bg-white px-3 font-black outline-none"
                      placeholder={defaultGuestNamePlaceholder}
                    />
                    <p className="mt-2 text-xs font-black leading-5 text-plum">You can change this later from the profile button in the top right.</p>
                  </label>
                ) : null}

                {useAccountEntryName ? (
                  <div className="flex items-center justify-between gap-3 border-2 border-ink bg-white px-3 py-2">
                    <span className="min-w-0 truncate text-sm font-black text-plum">Creating as {accountEntryName}</span>
                    <button type="button" onClick={() => onEntryNameEditingChange(true)} className="shrink-0 font-pixel text-[9px] uppercase text-teal">
                      Edit
                    </button>
                  </div>
                ) : null}

                {entryFormMode === "join" ? (
                  <label className="block">
                    <span className="font-pixel text-[10px] uppercase text-teal">Invite link</span>
                    <input
                      value={liveInviteCode}
                      onChange={(event) => onInviteCodeChange(event.target.value)}
                      required
                      className="mt-2 h-12 w-full border-2 border-ink bg-white px-3 font-black outline-none"
                      placeholder="Paste an invite link"
                    />
                  </label>
                ) : null}

                <button
                  type="submit"
                  disabled={Boolean(busy) || (!useAccountEntryName && !displayName.trim()) || (entryFormMode === "join" && !liveInviteCode.trim())}
                  className="flex h-12 w-full items-center justify-center gap-2 border-2 border-ink bg-moss font-pixel text-[10px] uppercase text-white shadow-pixel-sm active:translate-y-1 active:shadow-none disabled:opacity-60"
                >
                  <Users className="size-4" />
                  {busy ? "Opening..." : entryFormMode === "join" ? "Join room" : "Enter my room"}
                </button>

                {joinWaitMessage ? (
                  <div className="border-2 border-ink bg-[#fff2bf] px-3 py-2 text-sm font-black text-plum">
                    {joinWaitMessage}
                  </div>
                ) : null}
              </form>
              {isAuthenticated ? (
                <div className="grid gap-3">
                  {homeSocialPanel}
                  <section className="border-2 border-ink bg-white p-3">
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2 font-pixel text-[10px] uppercase text-teal">
                        <StickyNote className="size-4 shrink-0" />
                        Past notes
                      </div>
                      <span className="shrink-0 text-xs font-black uppercase text-plum">{recentNotes?.length ?? 0}</span>
                    </div>
                    {recentNotes === undefined ? (
                      <div className="grid h-20 place-items-center border-2 border-dashed border-ink bg-paper text-sm font-black text-plum">
                        Loading notes...
                      </div>
                    ) : recentNotes.length > 0 ? (
                      <div className="grid max-h-56 gap-2 overflow-y-auto pr-1">
                        {recentNotes.map(({ note, room }) => (
                          <article key={note._id} className="border-2 border-ink bg-paper p-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="min-w-0 truncate font-pixel text-[9px] uppercase text-teal">{room?.name ?? "Past room"}</span>
                              <span className="shrink-0 text-[10px] font-black uppercase text-plum">
                                {(note.visibility ?? "personal") === "room" ? "Room" : "Private"}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-sm font-black leading-snug text-ink">{note.body || note.title || "Empty note"}</p>
                            <div className="mt-1 text-[10px] font-black uppercase text-[#7a6177]">
                              {new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(note.updatedAt))}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="grid h-20 place-items-center border-2 border-dashed border-ink bg-paper px-3 text-center text-sm font-black text-plum">
                        Your signed-in notes will show up here after a room.
                      </div>
                    )}
                  </section>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
      {authPopup}
      {accountPopup}
      {helpGuideModal}
      {toastStack}
    </main>
  );
}
