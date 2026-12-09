#!/usr/bin/env python3
"""Copies the species cut-outs the site shows from the app's imagery pipeline and writes
_data/species.yml (names and photo credits, for the credits page).
  python3 scripts/species.py /path/to/species/imagery
The imagery folder holds imagery.json, ranking.json and cutouts/<AphiaID>.webp (see the app
repo's tools/species). Each cut-out is resized to 560 px on its long side."""
import io, json, sys, urllib.request
from pathlib import Path
from PIL import Image

PICKS = [  # file stem (AphiaID, -2/-3 for another photo), short key used in the page
    ("137206", "green-turtle"), ("220083", "moorish-idol"), ("211773", "regal-angelfish"),
    ("218733", "raccoon-butterflyfish"), ("403462", "yellow-boxfish"), ("212783", "clark-anemonefish"),
    ("278400", "ocellaris-clownfish"), ("558499", "black-margined-nudibranch"), ("212835", "varicose-wart-slug"),
    ("558229", "anna-chromodoris"), ("210788", "day-octopus"), ("220001", "emperor-angelfish"),
    ("217426", "spotted-eagle-ray"), ("105847", "whale-shark"), ("105795", "blacktip-reef-shark"),
    ("219926", "guineafowl-puffer"), ("218278", "lyretail-anthias"), ("218184", "coral-grouper"),
    ("432297", "flamingo-tongue"), ("218710", "longfin-batfish"), ("276012", "queen-angelfish"),
    ("219874", "orangestripe-triggerfish"), ("159661", "four-eyed-butterflyfish"), ("1042871-3", "reef-manta"),
    ("218730", "threadfin-butterflyfish"), ("276025", "french-angelfish"), ("159559", "lionfish"),
    ("219928", "starry-puffer"), ("217502", "giant-moray"), ("207675", "giant-clam"),
]

# Full photos for the gallery, cropped to 4:5 round each photo's focus point, 720 px wide.
PHOTOS = ["green-turtle", "whale-shark", "reef-manta", "lyretail-anthias", "day-octopus", "emperor-angelfish"]

src = Path(sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/divelore/species/imagery")
root = Path(__file__).resolve().parent.parent
out = root / "assets/img/species"
out.mkdir(parents=True, exist_ok=True)
imagery = json.loads((src / "imagery.json").read_text())
names = {str(x["id"]): x["name"] for x in json.loads((src / "ranking.json").read_text())}
rows = []
for stem, key in PICKS:
    aphia = stem.split("-")[0]
    entry = imagery[aphia]
    option = next(o for o in entry["options"] if o.get("cutout") == f"{stem}.webp")
    photo = option["photo"]
    im = Image.open(src / "cutouts" / f"{stem}.webp").convert("RGBA")
    im.thumbnail((560, 560), Image.LANCZOS)
    im.save(out / f"{key}.webp", "WEBP", quality=82, method=6)
    if key in PHOTOS:
        req = urllib.request.Request(photo["url"], headers={"User-Agent": "divelore-site/1.0 (species credits page)"})
        full = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert("RGB")
        fx, fy = option.get("scores", {}).get("focus", [0.5, 0.5])
        cw = min(full.width, int(full.height * 4 / 5)); ch = int(cw * 5 / 4)
        left = min(max(int(fx * full.width - cw / 2), 0), full.width - cw)
        top = min(max(int(fy * full.height - ch / 2), 0), full.height - ch)
        full = full.crop((left, top, left + cw, top + ch)).resize((720, 900), Image.LANCZOS)
        (root / "assets/img/photos").mkdir(parents=True, exist_ok=True)
        full.save(root / "assets/img/photos" / f"{key}.webp", "WEBP", quality=78, method=6)
    rows.append({
        "key": key, "aphia": int(aphia), "name": names.get(aphia, entry["name"]), "sci": entry["name"],
        "w": im.width, "h": im.height, "author": photo["author"], "licence": photo["licence"],
        "licence_url": photo.get("licence_url", ""), "page": photo["page"],
    })
lines = ["# Species cut-outs on the site, written by scripts/species.py. Photos from Wikimedia Commons,",
         "# cut out by the app's imagery pipeline; credits are listed on /credits/.", ""]
for r in rows:
    lines.append(f"{r['key']}:")
    for k in ("aphia", "name", "sci", "w", "h", "author", "licence", "licence_url", "page"):
        lines.append(f"  {k}: {json.dumps(r[k], ensure_ascii=False)}")
(root / "_data/species.yml").write_text("\n".join(lines) + "\n")
print(len(rows), "species,", sum(f.stat().st_size for f in out.glob("*.webp")) // 1024, "KB")
