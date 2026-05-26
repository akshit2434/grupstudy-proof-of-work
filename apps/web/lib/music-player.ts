import type { AudioKind, MusicPlayerSettings } from "../components/grupstudy/types";

export const defaultMusicSettings = (lofiTrackId: string): MusicPlayerSettings => ({
  lofiPlaying: false,
  lofiTrackId,
  lofiVolume: 1,
  lofiLoop: false,
  lofiShuffle: false,
  ambientPlaying: false,
  masterVolume: 0.8,
  rainEnabled: false,
  rainVolume: 0.38,
  windEnabled: false,
  windVolume: 0.42,
  noiseEnabled: false,
  noiseVolume: 0.3,
});

export function restoredMusicSettings(lofiTrackId: string, stored: Partial<MusicPlayerSettings>): MusicPlayerSettings {
  const defaults = defaultMusicSettings(lofiTrackId);
  const restored = { ...defaults, ...stored };

  return {
    ...restored,
    lofiPlaying: false,
    ambientPlaying: false,
    lofiVolume: stored.lofiVolume === undefined || stored.lofiVolume === 0.35 ? defaults.lofiVolume : clampMixVolume(stored.lofiVolume),
    masterVolume: stored.masterVolume === undefined || stored.masterVolume === 0.45 ? defaults.masterVolume : clampMixVolume(stored.masterVolume),
    rainVolume: clampMixVolume(restored.rainVolume),
    windVolume: clampMixVolume(restored.windVolume),
    noiseVolume: clampMixVolume(restored.noiseVolume),
  };
}

export function clampMixVolume(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function activeAudioKind(settings: MusicPlayerSettings): AudioKind | undefined {
  const lofi = settings.lofiPlaying && settings.lofiVolume > 0;
  const ambient = settings.ambientPlaying && (
    (settings.rainEnabled && settings.rainVolume > 0) ||
    (settings.windEnabled && settings.windVolume > 0) ||
    (settings.noiseEnabled && settings.noiseVolume > 0)
  );
  if (lofi && ambient) return "mixed";
  if (lofi) return "lofi";
  if (ambient) return "ambient";
  return undefined;
}

export function hasAmbientSourceEnabled(settings: MusicPlayerSettings) {
  return settings.rainEnabled || settings.windEnabled || settings.noiseEnabled;
}
