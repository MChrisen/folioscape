#!/usr/bin/env bash
# Starts Chromium in full-screen kiosk mode once the Folioscape server is ready.
# Waits up to 60 seconds for /api/health so power-loss reboots never land on ERR_CONNECTION_REFUSED.

set -euo pipefail

# FOLIOSCAPE_SERVER: another address when the server runs elsewhere, such as http://192.168.1.10:8787 for Home Assistant.
# FOLIOSCAPE_SCREEN: what this screen is called in Home Assistant and on the phone. Letters, digits and hyphens.
SERVER="${FOLIOSCAPE_SERVER:-http://127.0.0.1:8787}"
URL="${FOLIOSCAPE_URL:-$SERVER/?screen=${FOLIOSCAPE_SCREEN:-Wall}}"
HEALTH_URL="${FOLIOSCAPE_HEALTH_URL:-$SERVER/api/health}"
WAIT_SECONDS="${FOLIOSCAPE_WAIT_SECONDS:-60}"
CACHE_DIR="${FOLIOSCAPE_CACHE_DIR:-/tmp/chromium-cache}"

ready=0
for ((i = 0; i < WAIT_SECONDS; i++)); do
  if curl -fsS --max-time 2 "$HEALTH_URL" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done

if ((ready == 0)); then
  echo "folioscape-kiosk-start: server did not answer at $HEALTH_URL within ${WAIT_SECONDS}s" >&2
  exit 1
fi

BROWSER="$(command -v chromium || command -v chromium-browser || true)"
if [[ -z "$BROWSER" ]]; then
  echo "folioscape-kiosk-start: chromium is not installed" >&2
  exit 1
fi

mkdir -p "$CACHE_DIR"

exec "$BROWSER" \
  --kiosk \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --no-first-run \
  --check-for-update-interval=31536000 \
  --password-store=basic \
  --disk-cache-dir="$CACHE_DIR" \
  --disk-cache-size=67108864 \
  --ozone-platform-hint=auto \
  --enable-gpu-rasterization \
  --enable-zero-copy \
  --ignore-gpu-blocklist \
  "$URL"
