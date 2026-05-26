import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientOnly } from "../client-only";
import { GrupstudyApp } from "@/components/grupstudy-app";

export const metadata: Metadata = {
  title: "grupstudy desktop",
  description: "A desktop-first study room workspace.",
};

export default function DesktopPage() {
  return (
    <Suspense fallback={<main className="h-screen bg-shell" />}>
      <ClientOnly fallback={<main className="h-screen bg-shell" />}>
        <GrupstudyApp />
      </ClientOnly>
    </Suspense>
  );
}
