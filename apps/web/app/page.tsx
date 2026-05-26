import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientOnly } from "./client-only";
import { GrupstudyApp } from "@/components/grupstudy-app";

export const metadata: Metadata = {
  title: "grupstudy",
  description: "A tiny live study room for friends, focus status, chat, timers, and notes.",
};

export default function Home() {
  return (
    <Suspense fallback={<main className="h-screen bg-shell" />}>
      <ClientOnly fallback={<main className="h-screen bg-shell" />}>
        <GrupstudyApp />
      </ClientOnly>
    </Suspense>
  );
}
