import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { avatarPacks, getSpriteAnimation, spriteAnimations } from "../apps/web/lib/sprite-data";

function unique(values) {
  return Array.from(new Set(values)).sort((left, right) => left - right);
}

describe("sprite animation playback data", () => {
  test("uses one ordered forward pass from the held frame in ambient and active sequences", () => {
    for (const pack of avatarPacks) {
      for (const defaultAnimation of spriteAnimations) {
        const animation = getSpriteAnimation(defaultAnimation.key, pack.id);
        const allFrames = animation.frames.map((_, index) => index);
        const orderedPassFromHold = allFrames.slice(1).concat(animation.playback.holdFrame);
        const sequences = [animation.playback.ambientFrames, animation.playback.actionFrames];

        for (const sequence of sequences) {
          expect(sequence).toEqual(orderedPassFromHold);
          expect(sequence.at(-1)).toBe(animation.playback.holdFrame);
          expect(unique(sequence)).toEqual(allFrames);
          expect(sequence.length).toBe(animation.frames.length);

          for (const frame of sequence) {
            expect(frame).toBeGreaterThanOrEqual(0);
            expect(frame).toBeLessThan(animation.frames.length);
          }
        }

        for (const frame of animation.frames) {
          expect(existsSync(join(process.cwd(), "apps", "web", "public", frame))).toBe(true);
        }
      }
    }
  });
});
