import unittest

from PIL import Image, ImageDraw

from tools.stabilize_sprite_frames import bbox_center_stddev, stabilize_frames


def make_frame(dx=0, dy=0, moving_dot=None):
    image = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rectangle((30 + dx, 22 + dy, 66 + dx, 76 + dy), fill=(20, 40, 80, 255))
    draw.rectangle((38 + dx, 76 + dy, 45 + dx, 84 + dy), fill=(20, 40, 80, 255))
    draw.rectangle((52 + dx, 76 + dy, 59 + dx, 84 + dy), fill=(20, 40, 80, 255))
    if moving_dot:
        x, y = moving_dot
        draw.rectangle((x + dx, y + dy, x + dx + 3, y + dy + 3), fill=(240, 180, 80, 255))
    return image


class SpriteStabilizerTest(unittest.TestCase):
    def test_translation_only_stabilization_reduces_synthetic_jitter(self):
        frames = [
            make_frame(0, 0, (68, 34)),
            make_frame(4, -3, (69, 34)),
            make_frame(-5, 2, (70, 35)),
            make_frame(3, 5, (69, 35)),
            make_frame(-2, -4, (68, 36)),
            make_frame(1, 3, (70, 34)),
        ]

        before = bbox_center_stddev(frames)
        result = stabilize_frames(frames, search_radius=10)
        after = bbox_center_stddev(result.frames)

        self.assertLess(after["combined"], before["combined"] * 0.45)
        self.assertEqual([frame.size for frame in result.frames], [frame.size for frame in frames])
        self.assertTrue(all(abs(dx) <= 10 and abs(dy) <= 10 for dx, dy in result.shifts))


if __name__ == "__main__":
    unittest.main()
