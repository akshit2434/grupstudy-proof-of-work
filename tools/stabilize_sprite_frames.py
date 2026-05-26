#!/usr/bin/env python3
import argparse
import json
import math
import shutil
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont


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


MODES = ["idle", "reading", "coding_work", "eating", "offline"]
TRAIL_COLORS = [
    (239, 71, 111, 90),
    (255, 209, 102, 90),
    (6, 214, 160, 90),
    (17, 138, 178, 90),
    (131, 56, 236, 90),
    (255, 127, 80, 90),
]


@dataclass
class StabilizeResult:
    frames: list[Image.Image]
    shifts: list[tuple[int, int]]
    before: dict
    after: dict


def alpha_mask(frame: Image.Image, threshold: int = 8) -> Image.Image:
    alpha = frame.convert("RGBA").getchannel("A")
    return alpha.point(lambda value: 255 if value > threshold else 0, "L")


def bbox_center(frame: Image.Image) -> tuple[float, float] | None:
    bbox = alpha_mask(frame).getbbox()
    if not bbox:
        return None
    left, top, right, bottom = bbox
    return ((left + right) / 2, (top + bottom) / 2)


def bbox_center_stddev(frames: list[Image.Image]) -> dict:
    centers = [center for frame in frames if (center := bbox_center(frame)) is not None]
    if not centers:
        return {"x": 0.0, "y": 0.0, "combined": 0.0}
    mean_x = sum(center[0] for center in centers) / len(centers)
    mean_y = sum(center[1] for center in centers) / len(centers)
    std_x = math.sqrt(sum((center[0] - mean_x) ** 2 for center in centers) / len(centers))
    std_y = math.sqrt(sum((center[1] - mean_y) ** 2 for center in centers) / len(centers))
    return {"x": std_x, "y": std_y, "combined": math.sqrt(std_x**2 + std_y**2)}


def shift_image(image: Image.Image, dx: int, dy: int) -> Image.Image:
    image = image.convert("RGBA")
    shifted = Image.new("RGBA", image.size, (0, 0, 0, 0))
    width, height = image.size
    source_left = max(0, -dx)
    source_top = max(0, -dy)
    source_right = min(width, width - dx)
    source_bottom = min(height, height - dy)
    if source_right <= source_left or source_bottom <= source_top:
        return shifted
    target_left = max(0, dx)
    target_top = max(0, dy)
    crop = image.crop((source_left, source_top, source_right, source_bottom))
    shifted.alpha_composite(crop, (target_left, target_top))
    return shifted


def shifted_bbox_inside(mask: Image.Image, dx: int, dy: int) -> bool:
    bbox = mask.getbbox()
    if not bbox:
        return True
    left, top, right, bottom = bbox
    width, height = mask.size
    return left + dx >= 0 and top + dy >= 0 and right + dx <= width and bottom + dy <= height


def overlap_count(left: Image.Image, right: Image.Image) -> int:
    return ImageChops.multiply(left, right).histogram()[255]


def shift_mask(mask: Image.Image, dx: int, dy: int) -> Image.Image:
    shifted = Image.new("L", mask.size, 0)
    width, height = mask.size
    source_left = max(0, -dx)
    source_top = max(0, -dy)
    source_right = min(width, width - dx)
    source_bottom = min(height, height - dy)
    if source_right <= source_left or source_bottom <= source_top:
        return shifted
    target_left = max(0, dx)
    target_top = max(0, dy)
    shifted.paste(mask.crop((source_left, source_top, source_right, source_bottom)), (target_left, target_top))
    return shifted


def median(values: list[float]) -> float:
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2


def build_stable_anchor(masks: list[Image.Image]) -> Image.Image:
    centers = []
    for mask in masks:
        bbox = mask.getbbox()
        if bbox:
            left, top, right, bottom = bbox
            centers.append(((left + right) / 2, (top + bottom) / 2))
    if not centers:
        return Image.new("L", masks[0].size, 0)

    target_x = median([center[0] for center in centers])
    target_y = median([center[1] for center in centers])
    rough_masks = []
    for mask, center in zip(masks, centers):
        rough_masks.append(shift_mask(mask, round(target_x - center[0]), round(target_y - center[1])))

    width, height = masks[0].size
    counts = [0] * (width * height)
    for mask in rough_masks:
        for index, value in enumerate(mask.tobytes()):
            if value:
                counts[index] += 1

    threshold = max(2, math.ceil(len(masks) * 0.55))
    data = bytes(255 if count >= threshold else 0 for count in counts)
    return Image.frombytes("L", (width, height), data)


def best_shift_to_anchor(mask: Image.Image, anchor: Image.Image, search_radius: int) -> tuple[int, int]:
    if not mask.getbbox() or not anchor.getbbox():
        return (0, 0)

    factor = 4
    coarse_mask = mask.resize((max(1, mask.width // factor), max(1, mask.height // factor)), Image.Resampling.NEAREST)
    coarse_anchor = anchor.resize(coarse_mask.size, Image.Resampling.NEAREST)
    coarse_radius = max(1, math.ceil(search_radius / factor))
    best = (0, 0)
    best_score = -1_000_000_000
    for dy in range(-coarse_radius, coarse_radius + 1):
        for dx in range(-coarse_radius, coarse_radius + 1):
            score = overlap_count(shift_mask(coarse_mask, dx, dy), coarse_anchor) - abs(dx) - abs(dy)
            if score > best_score:
                best_score = score
                best = (dx * factor, dy * factor)

    refine_radius = factor + 2
    best_refined = best
    best_score = -1_000_000_000
    for dy in range(best[1] - refine_radius, best[1] + refine_radius + 1):
        for dx in range(best[0] - refine_radius, best[0] + refine_radius + 1):
            if abs(dx) > search_radius or abs(dy) > search_radius:
                continue
            if not shifted_bbox_inside(mask, dx, dy):
                continue
            score = overlap_count(shift_mask(mask, dx, dy), anchor) - (abs(dx) + abs(dy)) * 3
            if score > best_score:
                best_score = score
                best_refined = (dx, dy)
    return best_refined


def anchor_overlap_ratio(frames: list[Image.Image], anchor: Image.Image) -> float:
    anchor_area = max(1, anchor.histogram()[255])
    overlaps = [overlap_count(alpha_mask(frame), anchor) / anchor_area for frame in frames]
    return sum(overlaps) / len(overlaps)


def stabilize_frames(frames: list[Image.Image], search_radius: int = 24) -> StabilizeResult:
    rgba_frames = [frame.convert("RGBA") for frame in frames]
    masks = [alpha_mask(frame) for frame in rgba_frames]
    anchor = build_stable_anchor(masks)
    shifts = [best_shift_to_anchor(mask, anchor, search_radius) for mask in masks]
    shifted = [shift_image(frame, dx, dy) for frame, (dx, dy) in zip(rgba_frames, shifts)]
    return StabilizeResult(
        frames=shifted,
        shifts=shifts,
        before={
            "bboxCenterStddev": bbox_center_stddev(rgba_frames),
            "anchorOverlapRatio": anchor_overlap_ratio(rgba_frames, anchor),
        },
        after={
            "bboxCenterStddev": bbox_center_stddev(shifted),
            "anchorOverlapRatio": anchor_overlap_ratio(shifted, anchor),
        },
    )


def mode_frames(frames_dir: Path, mode: str) -> list[Path]:
    return sorted(frames_dir.glob(f"{mode}_*.png"))


def save_gif(frames: list[Image.Image], path: Path, duration: int) -> None:
    gif_frames = [to_transparent_gif_frame(frame) for frame in frames]
    path.parent.mkdir(parents=True, exist_ok=True)
    gif_frames[0].save(
        path,
        save_all=True,
        append_images=gif_frames[1:],
        duration=duration,
        loop=0,
        transparency=255,
        disposal=2,
    )


def onion_trail(frames: list[Image.Image]) -> Image.Image:
    trail = Image.new("RGBA", frames[0].size, (0, 0, 0, 0))
    for index, frame in enumerate(frames):
        color = TRAIL_COLORS[index % len(TRAIL_COLORS)]
        mask = alpha_mask(frame)
        layer = Image.new("RGBA", frame.size, color)
        trail.alpha_composite(Image.composite(layer, Image.new("RGBA", frame.size, (0, 0, 0, 0)), mask))
    return trail


def write_diagnostics(mode_results: dict, diagnostics_dir: Path) -> None:
    diagnostics_dir.mkdir(parents=True, exist_ok=True)
    font = ImageFont.load_default()
    panel_w = 360
    panel_h = 300
    margin = 18
    canvas = Image.new(
        "RGBA",
        (margin + 2 * (panel_w + margin), margin + len(mode_results) * (panel_h + margin)),
        (248, 245, 236, 255),
    )
    draw = ImageDraw.Draw(canvas)
    for row, (mode, data) in enumerate(mode_results.items()):
        y = margin + row * (panel_h + margin)
        before = ImageOpsContain(data["beforeTrail"], (panel_w, panel_h - 28))
        after = ImageOpsContain(data["afterTrail"], (panel_w, panel_h - 28))
        draw.text((margin, y), f"{mode} before", fill=(20, 20, 20), font=font)
        draw.text((margin + panel_w + margin, y), f"{mode} after", fill=(20, 20, 20), font=font)
        canvas.alpha_composite(before, (margin, y + 24))
        canvas.alpha_composite(after, (margin + panel_w + margin, y + 24))
    canvas.save(diagnostics_dir / "stabilization-onion-contact.png")


def ImageOpsContain(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    image = image.convert("RGBA")
    image.thumbnail(size, Image.Resampling.NEAREST)
    return image


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-pack", type=Path, required=True)
    parser.add_argument("--out-pack", type=Path, required=True)
    parser.add_argument("--modes", nargs="+", default=MODES)
    parser.add_argument("--search-radius", type=int, default=24)
    parser.add_argument("--duration", type=int, default=180)
    parser.add_argument("--diagnostics-dir", type=Path)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()

    source_frames = args.source_pack / "frames"
    out_frames = args.out_pack / "frames"
    out_gifs = args.out_pack / "gifs"
    if args.out_pack.exists():
        shutil.rmtree(args.out_pack)
    out_frames.mkdir(parents=True, exist_ok=True)
    out_gifs.mkdir(parents=True, exist_ok=True)

    report = {}
    diagnostic_data = {}
    for mode in args.modes:
        paths = mode_frames(source_frames, mode)
        if not paths:
            continue
        frames = [Image.open(path).convert("RGBA") for path in paths]
        result = stabilize_frames(frames, search_radius=args.search_radius)
        for source_path, frame in zip(paths, result.frames):
            frame.save(out_frames / source_path.name)
        save_gif(result.frames, out_gifs / f"{mode}.gif", args.duration)
        report[mode] = {
            "shifts": result.shifts,
            "before": result.before,
            "after": result.after,
        }
        diagnostic_data[mode] = {
            "beforeTrail": onion_trail(frames),
            "afterTrail": onion_trail(result.frames),
        }

    source_manifest = args.source_pack / "manifest.json"
    if source_manifest.exists():
        shutil.copy2(source_manifest, args.out_pack / "manifest.json")

    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, indent=2) + "\n")
    if args.diagnostics_dir:
        write_diagnostics(diagnostic_data, args.diagnostics_dir)

    print(args.out_pack)


if __name__ == "__main__":
    main()
