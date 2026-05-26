import type { Metadata } from "next";
import { ClientOnly } from "../client-only";
import { PetCompanion } from "./pet-companion";

export const metadata: Metadata = {
  title: "grupstudy avatar",
  description: "Floating desktop avatar companion.",
};

export default function PetPage() {
  return (
    <ClientOnly fallback={<main className="h-screen bg-transparent" />}>
      <PetCompanion />
    </ClientOnly>
  );
}
