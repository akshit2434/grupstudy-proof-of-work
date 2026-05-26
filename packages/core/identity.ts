const guestNameAdjectives = [
  "Bright",
  "Calm",
  "Kind",
  "Mellow",
  "Quiet",
  "Sharp",
  "Sunny",
  "Swift",
];

const guestNameNouns = [
  "Aster",
  "Atlas",
  "Cedar",
  "Juniper",
  "Maple",
  "Nova",
  "Pixel",
  "River",
];

export const legacyDefaultDisplayName = "Friend";

export function sanitizeDisplayName(value: string | null | undefined) {
  return value?.trim().slice(0, 32) ?? "";
}

export function isLegacyDefaultDisplayName(value: string | null | undefined) {
  return sanitizeDisplayName(value).toLowerCase() === legacyDefaultDisplayName.toLowerCase();
}

export function randomGuestDisplayName(random = Math.random) {
  const adjective = guestNameAdjectives[Math.floor(random() * guestNameAdjectives.length)] ?? guestNameAdjectives[0];
  const noun = guestNameNouns[Math.floor(random() * guestNameNouns.length)] ?? guestNameNouns[0];
  return `${adjective} ${noun}`.slice(0, 32);
}

export function resolveSelfDisplayName(
  candidates: Array<string | null | undefined>,
  random = Math.random,
) {
  for (const candidate of candidates) {
    const cleanName = sanitizeDisplayName(candidate);
    if (cleanName && !isLegacyDefaultDisplayName(cleanName)) {
      return cleanName;
    }
  }
  return randomGuestDisplayName(random);
}
