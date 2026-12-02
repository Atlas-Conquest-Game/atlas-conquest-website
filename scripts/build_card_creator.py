"""Build the assets the Card Creator page (site/card-creator.html) reads.

    site/assets/creator/art/<slug>.webp   every card's full square artwork, 800 px, from Artwork/
    site/assets/creator/art/manifest.json the slugs that have art, so the page never asks for a missing file
    site/assets/creator/frames/*.webp     card borders (one per patron), stat plates, mana gem, token frames
    site/assets/creator/layout.json       where each element sits on the 200x280 card, from the Unity prefabs

Art is re-encoded only when the source PNG changes (hashes in art/sources.json), so the daily
data refresh can run this cheaply. Frames and layout change only when the card prefabs do: export
them from the Unity editor (the sprites at their full sprite rect, plus the prefab rect dump) into a
folder and pass it with --frames.

    python scripts/build_card_creator.py
    python scripts/build_card_creator.py --frames "<export dir>"
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
ARTWORK_DIR = REPO_ROOT / "Artwork"
OUT_DIR = REPO_ROOT / "site" / "assets" / "creator"
ART_DIR = OUT_DIR / "art"
FRAMES_DIR = OUT_DIR / "frames"

ART_SIZE = 800
ART_QUALITY = 78

# Exported sprite -> (output name, longest side in px). Borders keep their native 1200x1575.
FRAME_SPRITES = {
    **{f"border-{p}": (f"border-{p}", None) for p in (
        "neutral", "skaal", "grenalia", "lucia", "archaeon", "mechanus", "shadis", "adora", "treasure")},
    "gem-cost": ("gem-cost", 360),
    "stat-power": ("stat-power", 480),
    "stat-speed": ("stat-speed", 480),
    "stat-health": ("stat-health", 360),
    "stat-durability": ("stat-durability", 360),
    "stat-dominion": ("stat-dominion", 360),
    "stat-intellect": ("stat-intellect", 360),
    "spell-icon": ("spell-icon", 400),
    "token-ring": ("token-ring", None),
    "token-ring-mask": ("token-ring-mask", None),
    "token-commander": ("token-commander", None),
    "token-commander-mask": ("token-commander-mask", None),
}


def slugify(name: str) -> str:
    """Same rule as slugify() in site/js/card-creator.js."""
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’]", "", name.lower())))


def _sha(path: Path) -> str:
    return hashlib.sha1(path.read_bytes()).hexdigest()


def build_art() -> None:
    ART_DIR.mkdir(parents=True, exist_ok=True)
    sources_path = ART_DIR / "sources.json"
    sources = json.loads(sources_path.read_text()) if sources_path.exists() else {}
    slugs = []
    written = 0
    for src in sorted(ARTWORK_DIR.glob("*.png")):
        slug = slugify(src.stem)
        slugs.append(slug)
        out = ART_DIR / f"{slug}.webp"
        digest = _sha(src)
        if out.exists() and sources.get(slug) == digest:
            continue
        with Image.open(src) as im:
            im = im.convert("RGB")
            if im.width != im.height:
                side = min(im.size)
                left, top = (im.width - side) // 2, (im.height - side) // 2
                im = im.crop((left, top, left + side, top + side))
            im = im.resize((ART_SIZE, ART_SIZE), Image.LANCZOS)
            im.save(out, "WEBP", quality=ART_QUALITY, method=6)
        sources[slug] = digest
        written += 1
    for stale in set(sources) - set(slugs):
        (ART_DIR / f"{stale}.webp").unlink(missing_ok=True)
        del sources[stale]
    sources_path.write_text(json.dumps(dict(sorted(sources.items())), indent=0) + "\n")
    (ART_DIR / "manifest.json").write_text(json.dumps(slugs, separators=(",", ":")) + "\n")
    print(f"art: {len(slugs)} cards, {written} re-encoded")


def build_frames(export_dir: Path) -> None:
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    for name, (out_name, longest) in FRAME_SPRITES.items():
        with Image.open(export_dir / f"{name}.png") as im:
            im = im.convert("RGBA")
            if longest and max(im.size) > longest:
                scale = longest / max(im.size)
                im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
            lossless = name.endswith("-mask")
            im.save(FRAMES_DIR / f"{out_name}.webp", "WEBP", quality=90, method=6, lossless=lossless)
    layout = json.loads((export_dir / "layout.json").read_text(encoding="utf-8"))
    (OUT_DIR / "layout.json").write_text(json.dumps(layout, indent=1) + "\n", encoding="utf-8")
    print(f"frames: {len(FRAME_SPRITES)} sprites + layout.json")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--frames", type=Path, help="folder with the Unity sprite export and layout.json")
    parser.add_argument("--skip-art", action="store_true")
    args = parser.parse_args()
    if args.frames:
        build_frames(args.frames)
    if not args.skip_art:
        build_art()


if __name__ == "__main__":
    main()
