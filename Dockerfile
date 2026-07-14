# Single-container production image for Render.
# LibreTranslate and the Node.js application run in the same container.
FROM libretranslate/libretranslate:latest

USER root

RUN apt-get update \
    && apt-get install -y --no-install-recommends nodejs npm tini \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY backend/package*.json ./backend/
RUN cd backend \
    && npm install --omit=dev --no-audit --no-fund --loglevel=error \
    && npm cache clean --force

COPY backend ./backend
COPY frontend ./frontend
COPY render-start.sh ./render-start.sh

RUN chmod +x /app/render-start.sh \
    && mkdir -p /app/backend/generated /var/data/generated

ENV NODE_ENV=production \
    PORT=10000 \
    GENERATED_DIR=/var/data/generated \
    LIBRETRANSLATE_URL=http://127.0.0.1:5000 \
    LIBRETRANSLATE_SOURCE=auto \
    LIBRETRANSLATE_TARGET=pt \
    LT_LOAD_ONLY=en,pt \
    LT_DISABLE_WEB_UI=true \
    LT_UPDATE_MODELS=true

EXPOSE 10000

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/app/render-start.sh"]
