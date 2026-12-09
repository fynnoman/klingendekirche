#!/bin/bash
# AI-Upscaling für alle Legacy-Bilder via Real-ESRGAN (Upscayl-Bin, lokal, GPU, kostenlos)
# Ersetzt die Originale, backup landet in /public/images/legacy-original/

set -e
BIN="/tmp/upscayl/upscayl-bin-20251207-174704-macos/upscayl-bin"
MODEL="4x_NMKD-Siax_200k"
LEGACY_DIR="/Users/fynnschulz/klingende-kirche_website/public/images/legacy"
BACKUP_DIR="/Users/fynnschulz/klingende-kirche_website/public/images/legacy-original"

if [ ! -x "$BIN" ]; then
  echo "❌ upscayl-bin nicht gefunden unter $BIN"
  exit 1
fi

# Backup falls noch nicht da
if [ ! -d "$BACKUP_DIR" ]; then
  echo "→ Backup der Originale nach $BACKUP_DIR …"
  cp -r "$LEGACY_DIR" "$BACKUP_DIR"
fi

TOTAL=$(find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | wc -l | tr -d ' ')
CURRENT=0
STARTED=$(date +%s)

echo "→ Upscale $TOTAL Bilder mit $MODEL ..."
echo ""

find "$LEGACY_DIR" -type f \( -name "*.jpg" -o -name "*.png" \) | while read -r file; do
  CURRENT=$((CURRENT+1))
  TMPOUT="${file}.upscaled.jpg"
  WIDTH=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
  if [ -z "$WIDTH" ] || [ "$WIDTH" -ge "1400" ]; then
    echo "[$CURRENT/$TOTAL] skip (${WIDTH}px): ${file#$LEGACY_DIR/}"
    continue
  fi
  # Scale wählen: unter 500px → 4x, 500-900 → 3x reichen, 900-1400 → 2x
  if [ "$WIDTH" -lt "500" ]; then SCALE=4
  elif [ "$WIDTH" -lt "900" ]; then SCALE=3
  else SCALE=2
  fi
  # AI-Upscale durch Real-ESRGAN, c=20 = gute JPEG-Kompression
  if "$BIN" -i "$file" -o "$TMPOUT" -n "$MODEL" -s "$SCALE" -c 20 -f jpg -j 2:4:2 > /dev/null 2>&1; then
    # Zusätzlich: auf max 1800px breit via sips cappen (für Dateigröße)
    sips --resampleWidth 1800 "$TMPOUT" > /dev/null 2>&1 || true
    mv "$TMPOUT" "$file"
    NEWW=$(sips -g pixelWidth "$file" 2>/dev/null | tail -1 | awk '{print $2}')
    ELAPSED=$(($(date +%s) - STARTED))
    AVG=$(awk "BEGIN{if($CURRENT>0) print $ELAPSED/$CURRENT; else print 0}")
    REMAIN=$(awk "BEGIN{print int(($TOTAL-$CURRENT)*$AVG/60)}")
    echo "[$CURRENT/$TOTAL] ${WIDTH}→${NEWW}px (x${SCALE})  (~${REMAIN}min)  ${file#$LEGACY_DIR/}"
  else
    echo "[$CURRENT/$TOTAL] ❌ FAILED: ${file#$LEGACY_DIR/}"
    rm -f "$TMPOUT"
  fi
done

echo ""
echo "✅ Fertig."
du -sh "$LEGACY_DIR"
