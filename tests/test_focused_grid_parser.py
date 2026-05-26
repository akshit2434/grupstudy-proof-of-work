import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
BOILERPLATE_DIR = ROOT / "assets/sprites/experiments/focused-grid-v4-magenta/boilerplates"


def draw_pattern(sheet: Image.Image, box: tuple[int, int, int, int], seed: int) -> None:
    left, top, right, bottom = box
    draw = ImageDraw.Draw(sheet)
    colors = [
        (0, 255, 0),
        (0, 180, 255),
        (255, 210, 0),
        (255, 110, 40),
        (160, 255, 140),
    ]
    primary = colors[seed % len(colors)]
    accent = colors[(seed + 2) % len(colors)]
    shadow = colors[(seed + 4) % len(colors)]
    draw.rectangle((left + 12, top + 12, right - 13, bottom - 13), outline=primary, width=4)
    draw.rectangle((left + 30, top + 28, right - 31, top + 72), fill=accent)
    draw.rectangle((left + 40, bottom - 92, right - 41, bottom - 48), fill=shadow)
    mid_x = (left + right) // 2
    mid_y = (top + bottom) // 2
    draw.rectangle((mid_x - 18, top + 36, mid_x + 18, bottom - 36), fill=primary)
    draw.rectangle((left + 28, mid_y - 12, right - 28, mid_y + 12), fill=accent)


class FocusedGridParserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        subprocess.run(
            ["python3", "tools/create_magenta_grid_boilerplates.py"],
            cwd=ROOT,
            check=True,
        )

    def run_tool(self, *args):
        subprocess.run(args, cwd=ROOT, check=True)

    def test_parser_matches_every_grid_contract(self):
        for coords_path in sorted(BOILERPLATE_DIR.glob("*.coords.json")):
            with self.subTest(coords=coords_path.name):
                coords = json.loads(coords_path.read_text())
                source = Image.new("RGBA", (coords["width"], coords["height"]), (0, 0, 0, 0))

                for index, cell in enumerate(coords["cells"]):
                    draw_pattern(source, tuple(cell["sourceCellBox"]), index)

                source_dir = Path(tempfile.mkdtemp(prefix="grid-parser-source-"))
                out_dir = Path(tempfile.mkdtemp(prefix="grid-parser-out-"))
                try:
                    source_path = source_dir / "sheet.png"
                    source.save(source_path)
                    self.run_tool(
                        "python3",
                        "tools/parse_focused_grid_sheet.py",
                        str(source_path),
                        "--coords",
                        str(coords_path),
                        "--out",
                        str(out_dir),
                    )

                    for cell in coords["cells"]:
                        expected = source.crop(tuple(cell["sourceCellBox"]))
                        actual = Image.open(out_dir / "frames" / f"{coords['key']}_{cell['frame']:02d}.png").convert("RGBA")
                        self.assertEqual(actual.size, tuple(coords["outputFrameSize"]))
                        self.assertEqual(actual.tobytes(), expected.tobytes())
                finally:
                    shutil.rmtree(source_dir)
                    shutil.rmtree(out_dir)


if __name__ == "__main__":
    unittest.main()
