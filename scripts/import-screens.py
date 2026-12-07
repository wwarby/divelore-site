#!/usr/bin/env python3
"""Turns the app's App Store screenshots into web images for the site.

Usage: python3 scripts/import-screens.py ~/GIT/divelore/fastlane/screenshots/en-US
Writes assets/screens/<name>-600.webp and -1200.webp (1x and 2x of a 300 px wide phone).
"""
import pathlib
import re
import sys

from PIL import Image

src = pathlib.Path(sys.argv[1]).expanduser()
out = pathlib.Path(__file__).resolve().parent.parent / "assets" / "screens"
out.mkdir(parents=True, exist_ok=True)
for png in sorted(src.glob("iPhone69-*.png")):
    name = re.sub(r"^iPhone69-\d+-", "", png.stem)
    image = Image.open(png).convert("RGB")
    for width in (600, 1200):
        height = round(image.height * width / image.width)
        image.resize((width, height), Image.LANCZOS).save(out / f"{name}-{width}.webp", "WEBP", quality=82, method=6)
    print(name)
