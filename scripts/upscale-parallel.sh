#!/bin/bash
# Parallelisiertes AI-Upscaling mit 4 gleichzeitigen upscayl-bin Prozessen
set -e
BIN="/tmp/upscayl/upscayl-bin-20251207-174704-macos/upscayl-bin"
MODEL="4x_NMKD-Siax_200k"
LEGACY_DIR="/Users/fynnschulz/klingende-kirche_website/public/images/legacy"
BACKUP_DIR="/Users/fynnschulz/klingende-kirche_website/public/images/legacy-original"
PARALLEL=4

if [ ! -d "$BACKUP_DIR" ]; then
  echo "→ Backup der Originale …"
  cp -r "$LEGACY_DIR" "$BACKUP_DIR"
fi

# Wörker-Funktion für einzelne Datei
upscale_one() {
  local file="$1"
  local TMPOUT="${file}.upscaled.jpg"
  local WIDTH=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
  if [ -z "$WIDTH" ] || [ "$WIDTH" -ge "1400" ]; then
    echo "skip (${WIDTH}px): ${file##*/}"
    return 0
  fi
  local SCALE
  if [ "$WIDTH" -lt "500" ]; then SCALE=4
  elif [ "$WIDTH" -lt "900" ]; then SCALE=3
  else SCALE=2
  fi
  if "$BIN" -i "$file" -o "$TMPOUT" -n "$MODEL" -s "$SCALE" -c 20 -f jpg > /dev/null 2>&1; then
    sips --resampleWidth 1800 "$TMPOUT" > /dev/null 2>&1 || true
    mv "$TMPOUT" "$file"
    local NEWW=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
    echo "ok ${WIDTH}→${NEWW}px (x${SCALE}): ${file##*/}"
  else
    echo "FAILED: ${file##*/}"
    rm -f "$TMPOUT"
  fi
}
export BIN MODEL
export -f upscale_one

# Liste bauen und parallel durchrattern
TOTAL=$(find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | wc -l | tr -d ' ')
echo "→ Starte parallel ($PARALLEL Prozesse) für $TOTAL Dateien..."
find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | xargs -P "$PARALLEL" -I {} bash -c 'upscale_one "$@"' _ {}

echo ""
echo "✅ Fertig."
du -sh "$LEGACY_DIR"
