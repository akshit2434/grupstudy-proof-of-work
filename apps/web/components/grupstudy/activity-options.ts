import type { ComponentType } from "react";
import { BookOpen, Coffee, Code2, DoorOpen, Sparkles } from "lucide-react";
import type { ActivityMode } from "@/components/grupstudy/types";
import type { SpriteMode } from "@/lib/sprite-data";

export const activityOptions: Array<{
  mode: ActivityMode;
  sprite: SpriteMode;
  label: string;
  verb: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { mode: "read", sprite: "reading", label: "Study", verb: "studying", icon: BookOpen },
  { mode: "code", sprite: "coding_work", label: "Code", verb: "coding", icon: Code2 },
  { mode: "snack", sprite: "eating", label: "Break", verb: "on break", icon: Coffee },
  { mode: "idle", sprite: "idle", label: "Here", verb: "around", icon: Sparkles },
  { mode: "away", sprite: "offline", label: "Away", verb: "away", icon: DoorOpen },
];
