#!/usr/bin/env bash
# Makes the film of the sea's surface for the home page (assets/sea), on a Mac: scripts/waves/render.sh
#   A still to look at first:  scripts/waves/render.sh still <seconds> <out.png> [wide|tall]
# waves.metal is the sea, waves.swift the camera and the waves, encode.swift the squeezing. Every wave turns a whole
# number of times in 12 seconds, so the film loops exactly; assets/js/surface.js plays it.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p scratch assets/sea
swiftc -O scripts/waves/waves.swift -o scratch/waves 2>/dev/null; swiftc -O scripts/waves/encode.swift -o scratch/encode 2>/dev/null
if [ "${1:-}" = still ]; then exec scratch/waves "${4:-wide}" still "$2" "$3"; fi
new="scratch/sea-$(date +%s)"; mkdir "$new"
one() { # name width height hevc-kbit h264-kbit
  SPP=20 scratch/waves "$1" film "$new/$1.mov"
  scratch/waves "$1" still 0 "$new/$1.png"
  scratch/encode "$new/$1.mov" "$new/$1-hevc.mp4" hevc "$2" "$3" "$4"
  scratch/encode "$new/$1.mov" "$new/$1.mp4" h264 "$2" "$3" "$5"
  cwebp -quiet -q 80 "$new/$1.png" -o "$new/$1.webp"
  mv "$new/$1".webp "$new/$1".mp4 "$new/$1"-hevc.mp4 assets/sea/
}
HEVC_WIDE=${HEVC_WIDE:-3200} H264_WIDE=${H264_WIDE:-4500}
one wide 2560 1440 "$HEVC_WIDE" "$H264_WIDE"
one tall 1080 1920 "${HEVC_TALL:-1600}" "${H264_TALL:-2600}"
echo "Masters are in $new (several GB): trash them when you're happy."; ls -la assets/sea
