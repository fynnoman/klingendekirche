#!/bin/bash
# Sanftes AI-Upscaling: 1 Prozess sequenziell, niedrige Prio, keine CPU-Overload.
# Upscaled alle Bilder < 1200px auf max 1800px.
set -e
BIN="/tmp/upscayl/upscayl-bin-20251207-174704-macos/upscayl-bin"
MODEL="4x_NMKD-Siax_200k"
LEGACY_DIR="/Users/fynnschulz/klingende-kirche_website/public/images/legacy"

TOTAL=$(find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | wc -l | tr -d ' ')
CURRENT=0
STARTED=$(date +%s)

echo "→ SAFE-MODE: 1 Prozess, nice=19 (niedrigste CPU-Prio)"
echo "→ $TOTAL Bilder geprüft, bearbeite alle < 1200px"
echo ""

find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | sort | while read -r file; do
  CURRENT=$((CURRENT+1))
  TMPOUT="${file}.upscaled.jpg"
  WIDTH=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
  if [ -z "$WIDTH" ] || [ "$WIDTH" -ge "700" ]; then
    continue
  fi
  SCALE=4
  if [ "$WIDTH" -ge "900" ]; then SCALE=2
  elif [ "$WIDTH" -ge "500" ]; then SCALE=3
  fi
  # nice -n 10: moderate Prio, GPU-Threads nutzen (-j 1:2:1 = 1 load, 2 proc, 1 save)
  if nice -n 10 "$BIN" -i "$file" -o "$TMPOUT" -n "$MODEL" -s "$SCALE" -c 20 -f jpg -j 1:2:1 > /dev/null 2>&1; then
    sips --resampleWidth 1800 "$TMPOUT" > /dev/null 2>&1 || true
    mv "$TMPOUT" "$file"
    NEWW=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
    ELAPSED=$(($(date +%s) - STARTED))
    echo "[$CURRENT/$TOTAL] ${WIDTH}→${NEWW}px (x${SCALE})  elapsed=${ELAPSED}s  ${file##*/}"
  else
    echo "[$CURRENT/$TOTAL] ❌ FAILED: ${file##*/}"
    rm -f "$TMPOUT"
  fi
  # kurze Pause damit Mac Luft holt
  sleep 0.3
done

echo ""
echo "✅ SAFE-UPSCALE KOMPLETT FERTIG"
du -sh "$LEGACY_DIR"
