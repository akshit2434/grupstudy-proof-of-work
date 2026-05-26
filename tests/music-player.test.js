import assert from "node:assert/strict";
import { test } from "node:test";
import { activeAudioKind, defaultMusicSettings, restoredMusicSettings } from "../apps/web/lib/music-player.ts";

test("music player defaults start with full lofi and 80 percent output", () => {
  const settings = defaultMusicSettings("first-track");

  assert.equal(settings.lofiTrackId, "first-track");
  assert.equal(settings.lofiVolume, 1);
  assert.equal(settings.masterVolume, 0.8);
});

test("active audio kind reflects lofi, ambient, and mixed playback", () => {
  const settings = defaultMusicSettings("first-track");

  assert.equal(activeAudioKind(settings), undefined);
  assert.equal(activeAudioKind({ ...settings, lofiPlaying: true }), "lofi");
  assert.equal(activeAudioKind({ ...settings, ambientPlaying: true, rainEnabled: true }), "ambient");
  assert.equal(activeAudioKind({ ...settings, lofiPlaying: true, ambientPlaying: true, rainEnabled: true }), "mixed");
});

test("restored music settings upgrade old saved defaults without overwriting custom volumes", () => {
  assert.deepEqual(
    {
      lofiVolume: restoredMusicSettings("first-track", { lofiVolume: 0.35, masterVolume: 0.45 }).lofiVolume,
      masterVolume: restoredMusicSettings("first-track", { lofiVolume: 0.35, masterVolume: 0.45 }).masterVolume,
    },
    { lofiVolume: 1, masterVolume: 0.8 },
  );

  assert.deepEqual(
    {
      lofiVolume: restoredMusicSettings("first-track", { lofiVolume: 0.62, masterVolume: 0.71 }).lofiVolume,
      masterVolume: restoredMusicSettings("first-track", { lofiVolume: 0.62, masterVolume: 0.71 }).masterVolume,
    },
    { lofiVolume: 0.62, masterVolume: 0.71 },
  );
});
