#!/usr/bin/env python3
"""Makes the site's pictures from the app's own: swimming animals, dive photos, certification scenes and device screenshots.
  python3 scripts/media.py <divelore repo> <cutouts folder> <screenshots folder> <widget sheet>
Animals, photos and shots are listed in _data/media.yml. To replace a device screenshot, point its
row at the new file and run this again: every place on the site that shows it follows."""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import yaml
from PIL import Image
from small import halves

repo, cuts, shots, sheet = (Path(a) for a in sys.argv[1:5])
root = Path(__file__).resolve().parent.parent
media = yaml.safe_load((root / "_data/media.yml").read_text())
pexels = repo / "apple/DeveloperSamples/Photos"
scenes = repo / "apple/Divelore/Assets.xcassets/CertScenes"
out = root / "assets"


def save(im, path, side, q=80):
    im = im.copy()
    im.thumbnail((side, side), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=q, method=5)
    return im.size


def job(row):
    kind, key, spec = row
    if kind == "swim":
        src = next(cuts.glob(f"{spec['id']}-*.webp"))
        im = Image.open(src).convert("RGBA")
        im = im.crop(im.getbbox())
        return kind, key, save(im, out / f"swim/{key}.webp", spec.get("px", 800), 84)
    if kind == "photo":
        im = Image.open(pexels / f"{spec['file']}.jpg").convert("RGB")
        size = save(im, out / f"photo/{key}.webp", 1280, 76)
        save(im, out / f"photo/{key}-s.webp", 640, 74)
        return kind, key, size
    if kind == "shot":
        im = Image.open(shots / spec["file"]).convert("RGB")
        size = save(im, out / f"shot/{key}.webp", spec.get("px", 1600), 82)
        save(im, out / f"shot/{key}-s.webp", spec.get("px", 1600) // 2, 80)
        return kind, key, size
    if kind == "widget":
        return kind, key, save(Image.open(sheet).convert("RGB").crop(spec["box"]), out / f"widget/{key}.webp", 728, 86)
    im = Image.open(next(scenes.glob(f"{key}-card*/*.jpg"))).convert("RGB")
    return kind, key, save(im, out / f"cert/{key}.webp", 760, 80)


if __name__ == "__main__":
    rows = [(k, key, spec) for k in ("swim", "photo", "shot", "widget", "cert") for key, spec in media[k].items()]
    sizes = {}
    with ProcessPoolExecutor() as pool:
        for kind, key, (w, h) in pool.map(job, rows):
            sizes.setdefault(kind, {})[key] = {"w": w, "h": h}
    (root / "_data/sizes.json").write_text(json.dumps(sizes, indent=0, sort_keys=True) + "\n")
    halves()
    print({k: len(v) for k, v in sizes.items()})
