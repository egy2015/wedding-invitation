#!/bin/bash
# Renders <dir>/<theme>/*.svg (from scripts/placeholder-art.py) to PNG with headless Chrome.
#   bash scripts/render-placeholders.sh <dir>
set -uo pipefail
profile=$(mktemp -d)   # own profile, so it never attaches to a running desktop Chrome
for svg in "$1"/*/*.svg; do
  size=$(grep -oE 'width="[0-9]+" height="[0-9]+"' "$svg" | head -1 | grep -oE '[0-9]+' | paste -sd,)
  google-chrome --headless=new --disable-gpu --hide-scrollbars --no-first-run --mute-audio --user-data-dir="$profile" \
    --window-size="$size" --screenshot="${svg%.svg}.png" "file://$(realpath "$svg")" >/dev/null 2>&1 || echo "gagal: $svg"
done
rm -rf "$profile"
ls "$1"/*/*.png | wc -l
