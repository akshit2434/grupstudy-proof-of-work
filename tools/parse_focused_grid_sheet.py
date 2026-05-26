#!/usr/bin/env python3
import argparse
import json
from pathlib import Path

from PIL import Image


def to_transparent_gif_frame(frame: Image.Image) -> Image.Image:
    frame = frame.convert("RGBA")
    alpha = frame.getchannel("A")
    opaque = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    opaque.alpha_composite(frame)
    quantized = opaque.convert("RGB").quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    palette = quantized.getpalette() or []
    palette = palette[:765] + [0, 0, 0]
    palette.extend([0] * (768 - len(palette)))
    quantized.putpalette(palette)
    pixels = quantized.load()
    for y in range(frame.height):
        for x in range(frame.width):
            if alpha.getpixel((x, y)) == 0:
                pixels[x, y] = 255
    quantized.info["transparency"] = 255
    return quantized


def key_to_alpha(frame: Image.Image, key_color: tuple[int, int, int]) -> Image.Image:
    frame = frame.convert("RGBA")
    pixels = frame.load()
    for y in range(frame.height):
        for x in range(frame.width):
            r, g, b, a = pixels[x, y]
            if (r, g, b) == key_color:
                pixels[x, y] = (0, 0, 0, 0)
            else:
                pixels[x, y] = (r, g, b, 255 if a else 0)
    return frame


def normalize_frame_alpha(frame: Image.Image, key_color: tuple[int, int, int] | None) -> Image.Image:
    if key_color is None:
        return frame.convert("RGBA")
    return key_to_alpha(frame, key_color)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("sheet", type=Path)
    parser.add_argument("--coords", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--duration", type=int, default=180)
    args = parser.parse_args()

    coords = json.loads(args.coords.read_text())
    source = Image.open(args.sheet).convert("RGBA")
    expected_size = (coords["width"], coords["height"])
    if source.size != expected_size:
        raise SystemExit(f"Sheet size {source.size} does not match expected {expected_size}.")

    background_color = coords.get("backgroundColor")
    key_color = (
        tuple(int(background_color.lstrip("#")[index:index + 2], 16) for index in (0, 2, 4))
        if background_color
        else None
    )
    cells = sorted(coords["cells"], key=lambda cell: (cell["frame"], cell["row"], cell["column"]))
    output_dir = args.out
    frames_dir = output_dir / "frames"
    gifs_dir = output_dir / "gifs"
    frames_dir.mkdir(parents=True, exist_ok=True)
    gifs_dir.mkdir(parents=True, exist_ok=True)

    frames = []
    frame_paths = []
    source_boxes = []
    for cell in cells:
        box = tuple(cell["sourceCellBox"])
        frame = normalize_frame_alpha(source.crop(box), key_color)
        frame_path = frames_dir / f"{coords['key']}_{cell['frame']:02d}.png"
        frame.save(frame_path)
        frames.append(frame)
        frame_paths.append(str(frame_path))
        source_boxes.append(list(box))

    gif_frames = [to_transparent_gif_frame(frame) for frame in frames]
    gif_path = gifs_dir / f"{coords['key']}.gif"
    gif_frames[0].save(
        gif_path,
        save_all=True,
        append_images=gif_frames[1:],
        duration=args.duration,
        loop=0,
        transparency=255,
        disposal=2,
    )

    frame_width, frame_height = coords["outputFrameSize"]
    normalized = Image.new("RGBA", (coords["columns"] * frame_width, coords["rows"] * frame_height), (0, 0, 0, 0))
    for cell, frame in zip(cells, frames):
        normalized.alpha_composite(frame, (cell["column"] * frame_width, cell["row"] * frame_height))
    normalized_path = output_dir / "normalized-sheet.png"
    normalized.save(normalized_path)

    manifest = {
        "source": str(args.sheet),
        "coords": str(args.coords),
        "frameSize": coords["outputFrameSize"],
        "normalizedSheet": str(normalized_path),
        "rows": [
            {
                "key": coords["key"],
                "frameSize": coords["outputFrameSize"],
                "sourceBoxes": source_boxes,
                "frames": frame_paths,
                "gif": str(gif_path),
            }
        ],
    }
    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    print(manifest_path)


if __name__ == "__main__":
    main()
