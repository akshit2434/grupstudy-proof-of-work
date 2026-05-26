#!/usr/bin/env python3
import argparse
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PROMPT_ROOT = ROOT / "assets/sprites/prompts/focused-grid-v4-magenta"


def read_text(path: Path) -> str:
    return path.read_text().strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--character", required=True, help="Character prompt file stem under characters/")
    parser.add_argument("--animation", help="Animation prompt file stem under animations/")
    parser.add_argument("--base", default="base", help="Base prompt file stem under focused-grid-v4-magenta/")
    parser.add_argument("--reference", action="store_true", help="Render the base character reference prompt instead of an animation prompt.")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()

    character_path = PROMPT_ROOT / "characters" / f"{args.character}.md"
    character_text = read_text(character_path)

    if args.reference:
        base_path = PROMPT_ROOT / "base-character-reference.md"
        prompt = read_text(base_path).replace("{{CHARACTER_DETAILS}}", character_text)
    else:
        if not args.animation:
            raise SystemExit("--animation is required unless --reference is used.")
        base_path = PROMPT_ROOT / f"{args.base}.md"
        animation_path = PROMPT_ROOT / "animations" / f"{args.animation}.md"
        prompt = (
            read_text(base_path)
            .replace("{{CHARACTER_DETAILS}}", character_text)
            .replace("{{ANIMATION_DETAILS}}", read_text(animation_path))
        )

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(prompt.strip() + "\n")
    print(args.out)


if __name__ == "__main__":
    main()
