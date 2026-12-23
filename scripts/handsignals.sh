#!/bin/bash
# Makes the website's hand-signal clips from the app's: H.264 (every browser plays it), 640 px, no sound.
#   scripts/handsignals.sh <divelore repo>
set -euo pipefail
SRC="$1/shared/handsignals"
OUT="$(cd "$(dirname "$0")/.." && pwd)/assets/signals"
mkdir -p "$OUT"
one() {
  id="$(basename "$1" -light.mp4)"; id="${id#signal-}"
  [ -s "$2/$id.mp4" ] || ffmpeg -nostdin -loglevel error -y -i "$1" -an -vf "scale=640:-2:flags=lanczos" -c:v libx264 -preset medium -crf 27 \
    -pix_fmt yuv420p -threads 1 -movflags +faststart "$2/$id.mp4"
  [ -s "$2/$id.webp" ] || ffmpeg -nostdin -loglevel error -y -i "${1%-light.mp4}.webp" -vf "scale=640:-2:flags=lanczos" -quality 72 "$2/$id.webp"
}
export -f one
ls "$SRC"/signal-*-light.mp4 | xargs -P "$(nproc)" -I{} bash -c 'one "$1" "$2"' _ {} "$OUT"
