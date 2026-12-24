#!/usr/bin/env python3
"""Makes the half-size copies (-s.webp) of the animals and the hand signals that phones are sent.
  python3 scripts/small.py
Run it after adding or changing a picture in assets/swim or assets/signals. scripts/media.py does it for you."""
from pathlib import Path
from PIL import Image

assets = Path(__file__).resolve().parent.parent / "assets"


def halves():
    n = 0
    for folder, quality in (("swim", 78), ("signals", 74)):
        for path in sorted((assets / folder).glob("*.webp")):
            if path.stem.endswith("-s"):
                continue
            im = Image.open(path)
            im.resize((round(im.width / 2), round(im.height / 2)), Image.LANCZOS).save(path.with_name(f"{path.stem}-s.webp"), "WEBP", quality=quality, method=6)
            n += 1
    return n


if __name__ == "__main__":
    print(f"{halves()} pictures halved")
