export type SpriteMode =
  | "idle"
  | "reading"
  | "coding_work"
  | "eating"
  | "offline";

export type AvatarPackId = "avatar-ivy" | "avatar-milo" | "avatar-adrian" | "avatar-nora";

type SpritePlayback = {
  holdFrame: number;
  ambientFrames: number[];
  actionFrames: number[];
  frameMs: number;
  ambientRestMs: [number, number];
  activeRestMs: [number, number];
};

export type AvatarPack = {
  id: AvatarPackId;
  label: string;
  description: string;
  accent: string;
};

export type SpriteAnimation = {
  key: SpriteMode;
  packId: AvatarPackId;
  label: string;
  shortLabel: string;
  mood: string;
  status: string;
  accent: string;
  frames: string[];
  gif: string;
  playback: SpritePlayback;
};

type SpriteAnimationTemplate = Omit<SpriteAnimation, "packId" | "frames" | "gif"> & {
  frameFiles: string[];
};

export const defaultAvatarPack: AvatarPackId = "avatar-ivy";
export const defaultSpriteMode: SpriteMode = "idle";

export const avatarPacks: AvatarPack[] = [
  {
    id: "avatar-ivy",
    label: "Ivy",
    description: "Blue cardigan, tidy notebook, warm study-room style.",
    accent: "#4f79b4",
  },
  {
    id: "avatar-milo",
    label: "Milo",
    description: "Green hoodie, round glasses, relaxed campus style.",
    accent: "#3f7f5f",
  },
  {
    id: "avatar-adrian",
    label: "Adrian",
    description: "White shirt, glasses, khaki pants, focused study-room style.",
    accent: "#4f79b4",
  },
  {
    id: "avatar-nora",
    label: "Nora",
    description: "Pink cardigan, wavy hair, calm study-room style.",
    accent: "#e7a3b4",
  },
];

const forwardSixFrameCycle = [1, 2, 3, 4, 5, 0];

const animationTemplates: SpriteAnimationTemplate[] = [
  {
    key: "idle",
    label: "Idle",
    shortLabel: "Idle",
    mood: "Ready",
    status: "Waiting for the next tiny quest.",
    accent: "#ffd166",
    frameFiles: ["idle_01.png", "idle_02.png", "idle_03.png", "idle_04.png", "idle_05.png", "idle_06.png"],
    playback: {
      holdFrame: 0,
      ambientFrames: forwardSixFrameCycle,
      actionFrames: forwardSixFrameCycle,
      frameMs: 220,
      ambientRestMs: [4200, 7600],
      activeRestMs: [2800, 5200],
    },
  },
  {
    key: "reading",
    label: "Studying",
    shortLabel: "Study",
    mood: "Study",
    status: "Studying at a cozy pace.",
    accent: "#6f8fcf",
    frameFiles: ["reading_01.png", "reading_02.png", "reading_03.png", "reading_04.png", "reading_05.png", "reading_06.png"],
    playback: {
      holdFrame: 0,
      ambientFrames: forwardSixFrameCycle,
      actionFrames: forwardSixFrameCycle,
      frameMs: 210,
      ambientRestMs: [3600, 6800],
      activeRestMs: [1900, 3400],
    },
  },
  {
    key: "coding_work",
    label: "Laptop focus",
    shortLabel: "Focus",
    mood: "Build Mode",
    status: "Keys clacking, small sparks of progress.",
    accent: "#f0a06d",
    frameFiles: [
      "coding_work_01.png",
      "coding_work_02.png",
      "coding_work_03.png",
      "coding_work_04.png",
      "coding_work_05.png",
      "coding_work_06.png",
    ],
    playback: {
      holdFrame: 0,
      ambientFrames: forwardSixFrameCycle,
      actionFrames: forwardSixFrameCycle,
      frameMs: 145,
      ambientRestMs: [3600, 7000],
      activeRestMs: [1100, 2200],
    },
  },
  {
    key: "eating",
    label: "Eating",
    shortLabel: "Snack",
    mood: "Snack Break",
    status: "A little refill before the next round.",
    accent: "#e86f68",
    frameFiles: ["eating_01.png", "eating_02.png", "eating_03.png", "eating_04.png", "eating_05.png", "eating_06.png"],
    playback: {
      holdFrame: 0,
      ambientFrames: forwardSixFrameCycle,
      actionFrames: forwardSixFrameCycle,
      frameMs: 220,
      ambientRestMs: [4200, 7600],
      activeRestMs: [2200, 4200],
    },
  },
  {
    key: "offline",
    label: "Offline or tab closed",
    shortLabel: "Away",
    mood: "Offline",
    status: "Dimmed down until the room wakes again.",
    accent: "#8da0b8",
    frameFiles: ["offline_01.png", "offline_02.png", "offline_03.png", "offline_04.png", "offline_05.png", "offline_06.png"],
    playback: {
      holdFrame: 0,
      ambientFrames: forwardSixFrameCycle,
      actionFrames: forwardSixFrameCycle,
      frameMs: 300,
      ambientRestMs: [8000, 12000],
      activeRestMs: [8000, 12000],
    },
  },
];

function isAvatarPackId(value: string): value is AvatarPackId {
  return avatarPacks.some((pack) => pack.id === value);
}

export function resolveAvatarPackId(value?: string | null): AvatarPackId {
  return value && isAvatarPackId(value) ? value : defaultAvatarPack;
}

export function getAvatarPack(value?: string | null) {
  const packId = resolveAvatarPackId(value);
  return avatarPacks.find((pack) => pack.id === packId) ?? avatarPacks[0];
}

function buildSpriteAnimation(template: SpriteAnimationTemplate, packId: AvatarPackId): SpriteAnimation {
  const basePath = `/sprites/avatars/${packId}`;
  return {
    ...template,
    packId,
    frames: template.frameFiles.map((frame) => `${basePath}/frames/${frame}`),
    gif: `${basePath}/gifs/${template.key}.gif`,
  };
}

export const spriteAnimations: SpriteAnimation[] = animationTemplates.map((template) =>
  buildSpriteAnimation(template, defaultAvatarPack),
);

export function getSpriteAnimation(mode: SpriteMode, packId?: string | null) {
  const template = animationTemplates.find((animation) => animation.key === mode) ?? animationTemplates[0];
  return buildSpriteAnimation(template, resolveAvatarPackId(packId));
}
