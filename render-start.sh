#!/bin/sh
set -eu

export PORT="${PORT:-10000}"
export LIBRETRANSLATE_URL="${LIBRETRANSLATE_URL:-http://127.0.0.1:5000}"
export LT_LOAD_ONLY="${LT_LOAD_ONLY:-en,pt}"
export LT_DISABLE_WEB_UI="${LT_DISABLE_WEB_UI:-true}"
export LT_UPDATE_MODELS="${LT_UPDATE_MODELS:-true}"

cleanup() {
  if [ -n "${LT_PID:-}" ]; then
    kill "$LT_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

echo "Starting LibreTranslate on 127.0.0.1:5000..."
libretranslate \
  --host 127.0.0.1 \
  --port 5000 \
  --load-only "$LT_LOAD_ONLY" \
  --disable-web-ui &
LT_PID=$!

echo "Starting My Bible on port $PORT..."
cd /app/backend
node server.js
