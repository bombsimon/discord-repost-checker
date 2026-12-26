FROM node:24-bookworm-slim

# https://www.remotion.dev/docs/docker
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    fonts-dejavu-core \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libgbm-dev \
    libnss3 \
    libpango-1.0-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon-dev \
    libxrandr2 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev
RUN npx remotion browser ensure

COPY --chown=node:node tsconfig.json remotion.config.ts ./
COPY --chown=node:node src ./src
RUN npx remotion bundle --out-dir=build

ENV NODE_ENV=production BUNDLE_DIRECTORY=/app/build CACHE_DIRECTORY=/tmp/cache
EXPOSE 8080
CMD ["node", "src/server/main.ts"]
