#!/usr/bin/env python3
import argparse
import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
REMOVE_BG = Path.home() / ".codex/skills/.system/imagegen/scripts/remove_chroma_key.py"


def run_remove(input_path: Path, output_path: Path) -> None:
    subprocess.run(
        [
            "python3",
            str(REMOVE_BG),
            "--input",
            str(input_path),
            "--out",
            str(output_path),
            "--auto-key",
            "border",
            "--soft-matte",
            "--transparent-threshold",
            "12",
            "--opaque-threshold",
            "220",
            "--edge-contract",
            "1",
            "--despill",
            "--force",
        ],
        cwd=ROOT,
        check=True,
    )

    # The generated sheets should leave padding around the subject, so clearing
    # a thin outer border removes residual sheet-edge artifacts without relying
    # on content-aware stabilization.
    image = Image.open(output_path).convert("RGBA")
    pixels = image.load()
    width, height = image.size
    border = 2
    for offset in range(border):
        for x in range(width):
            pixels[x, offset] = (0, 0, 0, 0)
            pixels[x, height - 1 - offset] = (0, 0, 0, 0)
        for y in range(height):
            pixels[offset, y] = (0, 0, 0, 0)
            pixels[width - 1 - offset, y] = (0, 0, 0, 0)
    image.save(output_path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, required=True, help="Directory containing per-animation experiment folders with manifest.json")
    parser.add_argument("--pack-id", required=True)
    parser.add_argument("--assets-out", type=Path, required=True)
    parser.add_argument("--public-out", type=Path, required=True)
    parser.add_argument("--modes", nargs="+", required=True)
    parser.add_argument("--skip-remove-bg", action="store_true", help="Copy already-transparent frames as-is.")
    args = parser.parse_args()

    pack_assets = args.assets_out
    pack_public = args.public_out
    for target in (pack_assets, pack_public):
        if target.exists():
            shutil.rmtree(target)
        (target / "frames").mkdir(parents=True, exist_ok=True)
        (target / "gifs").mkdir(parents=True, exist_ok=True)

    rows = []
    for mode in args.modes:
        manifest_path = args.source_root / mode / "manifest.json"
        manifest = json.loads(manifest_path.read_text())
        row = manifest["rows"][0]
        cleaned_frames = []
        for frame_path_str in row["frames"]:
            frame_path = Path(frame_path_str)
            frame_name = frame_path.name
            assets_frame = pack_assets / "frames" / frame_name
            public_frame = pack_public / "frames" / frame_name
            if args.skip_remove_bg:
                shutil.copy2(frame_path, assets_frame)
            else:
                run_remove(frame_path, assets_frame)
            shutil.copy2(assets_frame, public_frame)
            cleaned_frames.append(f"assets/sprites/avatars/{args.pack_id}/frames/{frame_name}")

        gif_name = Path(row["gif"]).name
        assets_gif = pack_assets / "gifs" / gif_name
        public_gif = pack_public / "gifs" / gif_name
        shutil.copy2(Path(row["gif"]), assets_gif)
        shutil.copy2(assets_gif, public_gif)

        rows.append(
            {
                "key": row["key"],
                "frameSize": row["frameSize"],
                "sourceBoxes": row["sourceBoxes"],
                "frames": cleaned_frames,
                "gif": f"assets/sprites/avatars/{args.pack_id}/gifs/{gif_name}",
            }
        )

    manifest = {
        "pack": args.pack_id,
        "frameSize": None,
        "normalizedSheet": None,
        "rows": rows,
    }
    for target in (pack_assets, pack_public):
        (target / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

    print(pack_assets)
    print(pack_public)


if __name__ == "__main__":
    main()
