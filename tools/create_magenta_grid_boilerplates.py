#!/usr/bin/env python3
import json
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "assets/sprites/experiments/focused-grid-v4-magenta/boilerplates"

MAGENTA = "#ff00ff"
BLACK = "#000000"

LAYOUTS = [
    {
        "key": "idle",
        "name": "focused-grid-v4-magenta-idle",
        "orientation": "portrait",
        "width": 1024,
        "height": 1536,
        "columns": 2,
        "rows": 3,
        "gutterX": 2,
        "gutterY": 3,
        "viewHint": "standing slight isometric front-side view",
    },
    {
        "key": "reading",
        "name": "focused-grid-v4-magenta-reading",
        "orientation": "portrait",
        "width": 1024,
        "height": 1536,
        "columns": 2,
        "rows": 3,
        "gutterX": 2,
        "gutterY": 3,
        "viewHint": "full-body slight isometric front-side reading pose",
    },
    {
        "key": "coding_work",
        "name": "focused-grid-v4-magenta-coding_work",
        "orientation": "landscape",
        "width": 1536,
        "height": 1024,
        "columns": 3,
        "rows": 2,
        "gutterX": 3,
        "gutterY": 2,
        "viewHint": "seated slight isometric front-side desk view",
    },
    {
        "key": "eating",
        "name": "focused-grid-v4-magenta-eating",
        "orientation": "landscape",
        "width": 1536,
        "height": 1024,
        "columns": 3,
        "rows": 2,
        "gutterX": 3,
        "gutterY": 2,
        "viewHint": "seated slight isometric front-side table view",
    },
    {
        "key": "offline",
        "name": "focused-grid-v4-magenta-offline",
        "orientation": "portrait",
        "width": 1024,
        "height": 1536,
        "columns": 2,
        "rows": 3,
        "gutterX": 2,
        "gutterY": 3,
        "viewHint": "full-body slight isometric dimmed standing or seated-away view",
    },
]


def axis_segments(total: int, count: int, gutter: int) -> list[tuple[int, int]]:
    interior = total - gutter * (count - 1)
    base = interior // count
    remainder = interior % count
    sizes = [base + (1 if index < remainder else 0) for index in range(count)]
    start = 0
    segments = []
    for index, size in enumerate(sizes):
        end = start + size
        segments.append((start, end))
        if index < count - 1:
            start = end + gutter
    return segments


def build_boilerplate(layout: dict) -> dict:
    width = layout["width"]
    height = layout["height"]
    col_segments = axis_segments(width, layout["columns"], layout["gutterX"])
    row_segments = axis_segments(height, layout["rows"], layout["gutterY"])

    image = Image.new("RGB", (width, height), MAGENTA)
    draw = ImageDraw.Draw(image)

    for column in range(layout["columns"] - 1):
        left = col_segments[column][1]
        right = left + layout["gutterX"] - 1
        draw.rectangle((left, 0, right, height - 1), fill=BLACK)

    for row in range(layout["rows"] - 1):
        top = row_segments[row][1]
        bottom = top + layout["gutterY"] - 1
        draw.rectangle((0, top, width - 1, bottom), fill=BLACK)

    out_path = OUT_DIR / f"{layout['key']}-boilerplate-v4-magenta-{width}x{height}.png"
    coords_path = out_path.with_suffix(".coords.json")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    image.save(out_path)

    cells = []
    frame = 1
    for row_index, (top, bottom) in enumerate(row_segments):
        for column_index, (left, right) in enumerate(col_segments):
            cells.append(
                {
                    "row": row_index,
                    "column": column_index,
                    "key": layout["key"],
                    "frame": frame,
                    "sourceCellBox": [left, top, right, bottom],
                }
            )
            frame += 1

    frame_width = col_segments[0][1] - col_segments[0][0]
    frame_height = row_segments[0][1] - row_segments[0][0]
    coords = {
        "name": layout["name"],
        "key": layout["key"],
        "boilerplate": str(out_path.relative_to(ROOT)),
        "width": width,
        "height": height,
        "orientation": layout["orientation"],
        "columns": layout["columns"],
        "rows": layout["rows"],
        "frames": len(cells),
        "gridColor": BLACK,
        "backgroundColor": MAGENTA,
        "backgroundPattern": {"type": "solid", "color": MAGENTA},
        "gutterX": layout["gutterX"],
        "gutterY": layout["gutterY"],
        "outputFrameSize": [frame_width, frame_height],
        "viewHint": layout["viewHint"],
        "cells": cells,
        "animations": [{"key": layout["key"], "frames": len(cells)}],
    }
    coords_path.write_text(json.dumps(coords, indent=2) + "\n")
    return {
        "key": layout["key"],
        "boilerplate": out_path,
        "coords": coords_path,
        "frameSize": [frame_width, frame_height],
        "sheetSize": [width, height],
    }


def main() -> None:
    manifest = [build_boilerplate(layout) for layout in LAYOUTS]
    summary_path = OUT_DIR / "manifest.json"
    summary_path.write_text(
        json.dumps(
            [
                {
                    "key": item["key"],
                    "boilerplate": str(item["boilerplate"].relative_to(ROOT)),
                    "coords": str(item["coords"].relative_to(ROOT)),
                    "frameSize": item["frameSize"],
                    "sheetSize": item["sheetSize"],
                }
                for item in manifest
            ],
            indent=2,
        )
        + "\n"
    )
    print(summary_path)


if __name__ == "__main__":
    main()
