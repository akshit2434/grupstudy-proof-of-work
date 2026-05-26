import type { Metadata } from "next";
import { ClientOnly } from "../client-only";
import { PopoutCompanion } from "@/components/grupstudy/popout-companion";

export const metadata: Metadata = {
  title: "grupstudy companion",
  description: "A compact desktop companion for ambient room presence, timers, and status.",
};

export default function PopoutPage() {
  return (
    <ClientOnly fallback={<main className="h-screen bg-shell" />}>
      <PopoutCompanion />
    </ClientOnly>
  );
}
