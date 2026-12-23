#!/usr/bin/env python3
"""Builds the website's species catalogue from the app's species pack and its illustrations.

    python3 scripts/catalogue.py <divelore repo> <imagery manifest.json> <folder of cut-outs>

The manifest is GET /v1/species/imagery and the cut-outs are GET /v1/species/cutouts/<file>.
Writes:
  assets/data/species.json      every illustrated animal: what the grid, search and filters need
  assets/data/s/<n>.json        the rest (credit, names in other languages, range, looks), 64 files by id
  assets/data/n/<code>.json     each site language's names for them
  assets/sealife/<file>         a small picture of each, 320 px
Rerun it when new illustrations ship; unchanged pictures are left alone.
"""
import gzip, json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SMALL = 320
# Site language: the species pack's languages to look in, best first. The rest use their own code.
NAMES_IN = {"no": ["nb", "no"], "pt-BR": ["pt-br", "pt"], "pt-PT": ["pt"], "es-419": ["es"], "fr-CA": ["fr"],
            "zh-Hans": ["zh-hans", "zh-cn"], "zh-Hant": ["zh-hant", "zh-tw"], "zh-HK": ["zh-hk", "zh-hant"]}
SHARDS = 64
COLOURS = ["black", "white", "grey", "yellow", "orange", "red", "pink", "purple", "blue", "green", "brown"]
B32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def small(job):
    source, target = job
    with Image.open(source) as image:
        size = image.size
        if not target.exists():
            image = image.convert("RGBA")
            image.thumbnail((SMALL, SMALL), Image.LANCZOS)
            image.save(target, "WEBP", quality=72, method=5)
    return target.name, size


def centre(cell):
    """Latitude and longitude at the middle of a geohash cell."""
    lat, lon, even = [-90.0, 90.0], [-180.0, 180.0], True
    for letter in cell:
        value = B32.index(letter)
        for bit in (16, 8, 4, 2, 1):
            side = lon if even else lat
            middle = (side[0] + side[1]) / 2
            side[0 if value & bit else 1] = middle
            even = not even
    return (lat[0] + lat[1]) / 2, (lon[0] + lon[1]) / 2


def range_dots(cells):
    """The range as dots on a 3-degree grid: 'x.y' pairs, column and row, packed as one number each."""
    dots = set()
    for i in range(0, len(cells) - 2, 3):
        lat, lon = centre(cells[i:i + 3])
        dots.add(int((lon + 180) // 3) + 120 * int((90 - lat) // 3))
    return sorted(dots)


def main():
    app, manifest, cutouts = Path(sys.argv[1]), json.load(open(sys.argv[2])), Path(sys.argv[3])
    pack = json.load(gzip.open(app / "shared/species/species-pack.json.gz"))
    trade = {}
    path = app / "shared/species/trade-names.json"
    if path.exists():
        raw = json.load(open(path))
        trade = raw.get("names", raw) if isinstance(raw, dict) else {}
    chosen = [s for s in pack["species"]
              if str(s["id"]) in manifest["images"] and not s.get("members") and s["names"].get("en")]
    chosen.sort(key=lambda s: s.get("rank", 1e9))

    out = ROOT / "assets/sealife"
    out.mkdir(parents=True, exist_ok=True)
    files = []
    for s in chosen:
        files.append(manifest["images"][str(s["id"])])
        files += manifest["variants"].get(str(s["id"]), {}).values()
    jobs = [(cutouts / f, out / f) for f in files if (cutouts / f).exists()]
    with ProcessPoolExecutor() as pool:
        sizes = dict(pool.map(small, jobs, chunksize=16))
    for old in out.glob("*.webp"):
        if old.name not in sizes:
            old.unlink()

    codes = [c for c in re.findall(r'code: "?([\w-]+)', (ROOT / "_data/languages.yml").read_text()) if c != "en"]
    local = {code: {} for code in codes}
    groups, rows, shards = [], [], [dict() for _ in range(SHARDS)]
    for s in chosen:
        file = manifest["images"][str(s["id"])]
        if file not in sizes:
            continue
        if s["group"] not in groups:
            groups.append(s["group"])
        facts, photo, english = s.get("facts") or {}, s.get("photo") or {}, s["names"]["en"]
        also = list(dict.fromkeys(english[1:] + [n for n in trade.get(str(s["id"]), []) if isinstance(n, str)]))
        size, depth = facts.get("size") or {}, facts.get("depth") or []
        width, height = sizes[file]
        colours = "".join("%x" % COLOURS.index(c) for c in s.get("colours", []) if c in COLOURS)
        # id, name, scientific name, family, group, picture hash, width/height, colours, longest cm, depth, danger, other names
        rows.append([s["id"], english[0], s["sci"], s.get("family", ""), groups.index(s["group"]),
                     file.split("-")[1][:8], round(width / height, 2), colours, size.get("max") or 0,
                     depth, (facts.get("danger") or [""])[0], also[:6]])
        for code in codes:
            for key in NAMES_IN.get(code, [code]):
                found = s["names"].get(key) or (s.get("local") or {}).get(key)
                if found:
                    name = found if isinstance(found, str) else found[0]
                    if name != s["sci"]:
                        local[code][s["id"]] = name[:1].upper() + name[1:]
                    break
        looks = {look["form"]: look.get("look", "") for look in s.get("looks", [])}
        names = {k: v if isinstance(v, str) else v[0]
                 for source in (s.get("local") or {}, s["names"]) for k, v in source.items() if v and k != "en"}
        detail = {
            "dim": size.get("dim"), "temp": facts.get("temp"), "hab": facts.get("habitat"), "diet": facts.get("diet"),
            "status": facts.get("status"), "assessed": facts.get("assessed"), "life": facts.get("life"), "wiki": facts.get("wiki"),
            "regions": facts.get("regions"), "danger": facts.get("danger"),
            "by": photo.get("author"), "lic": photo.get("licence"), "page": photo.get("page"),
            "names": names,
            "dots": range_dots(s.get("cells", "")),
            "looks": [[form, f, looks.get(form, "")] for form, f in manifest["variants"].get(str(s["id"]), {}).items() if f in sizes],
        }
        shards[s["id"] % SHARDS][str(s["id"])] = {k: v for k, v in detail.items() if v}

    data = ROOT / "assets/data"
    (data / "s").mkdir(parents=True, exist_ok=True)
    dump = dict(ensure_ascii=False, separators=(",", ":"))
    (data / "species.json").write_text(json.dumps({"groups": groups, "colours": COLOURS, "rows": rows}, **dump))
    for n, shard in enumerate(shards):
        (data / "s" / f"{n}.json").write_text(json.dumps(shard, **dump))
    (data / "n").mkdir(exist_ok=True)
    for code, names in local.items():
        (data / "n" / f"{code}.json").write_text(json.dumps(names, **dump))
    print(f"{len(rows)} animals, {len(sizes)} pictures")


if __name__ == "__main__":
    main()
