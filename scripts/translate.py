#!/usr/bin/env python3
"""Moves the site's text between _data/i18n/<code>.yml and flat JSON that is easy to translate.

    python3 scripts/translate.py out [<code>]      prints {"path": "text", ...}: every English string, or
                                                   with a code only those missing or older than the English
    python3 scripts/translate.py in <code> <file>  writes _data/i18n/<code>.yml from translated JSON files,
                                                   on top of what the language already has

Text that is the same everywhere (icons, links, the locale) is left out and copied from English.
scripts/translated/<code>.json remembers a mark of each English string as it was when translated.
"""
import hashlib, json, sys, yaml
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "_data" / "i18n"
MARKS = ROOT.parent.parent / "scripts" / "translated"
FIXED = {"icon", "link", "locale", "key", "url", "id"}


def load(code):
    path = ROOT / f"{code}.yml"
    return yaml.safe_load(path.read_text()) if path.exists() else {}


def flat(node, path=""):
    if isinstance(node, dict):
        for k, v in node.items():
            if k not in FIXED:
                yield from flat(v, f"{path}.{k}" if path else str(k))
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from flat(v, f"{path}.{i}")
    elif isinstance(node, str):
        yield path, node


def rebuild(node, words, path=""):
    if isinstance(node, dict):
        return {k: v if k in FIXED else rebuild(v, words, f"{path}.{k}" if path else str(k)) for k, v in node.items()}
    if isinstance(node, list):
        return [rebuild(v, words, f"{path}.{i}") for i, v in enumerate(node)]
    return words.get(path, node) if isinstance(node, str) else node


def mark(text):
    return hashlib.sha1(text.encode()).hexdigest()[:8]


def main():
    way, code = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
    english = dict(flat(load("en")))
    kept = MARKS / f"{code}.json"
    marks = json.loads(kept.read_text()) if code and kept.exists() else {}
    if way == "out":
        print(json.dumps({k: v for k, v in english.items() if marks.get(k) != mark(v)}, ensure_ascii=False, indent=0))
        return
    have = {k: v for k, v in flat(load(code)) if k in marks}
    for name in sys.argv[3:]:
        new = json.loads(Path(name).read_text())
        for k in new.keys() - english.keys():
            print(f"{code}: no such string {k}", file=sys.stderr)
        for k in new.keys() & english.keys():
            have[k], marks[k] = new[k], mark(english[k])
    missing = english.keys() - have.keys()
    if missing:
        print(f"{code}: {len(missing)} still English, such as {sorted(missing)[:3]}", file=sys.stderr)
    tree = rebuild(load("en"), have)
    languages = yaml.safe_load((ROOT.parent / "languages.yml").read_text())
    tree["meta"]["locale"] = next(x["hreflang"] for x in languages if x["code"] == code).replace("-", "_")
    (ROOT / f"{code}.yml").write_text(yaml.safe_dump(tree, allow_unicode=True, sort_keys=False, width=100000))
    MARKS.mkdir(exist_ok=True)
    kept.write_text(json.dumps({k: marks[k] for k in english if k in marks}, separators=(",", ":")))


if __name__ == "__main__":
    main()
