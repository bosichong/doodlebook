# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS build

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/package.json
COPY packages/data-model/package.json packages/data-model/package.json
COPY packages/drawing-engine/package.json packages/drawing-engine/package.json
COPY packages/replay-engine/package.json packages/replay-engine/package.json
COPY packages/share-card/package.json packages/share-card/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY worker/package.json worker/package.json

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8787
ENV DATA_DIR=/data

WORKDIR /app

RUN corepack enable \
  && mkdir -p /data \
  && chown node:node /data

COPY --from=build --chown=node:node /app /app

USER node
VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || '8787') + '/api/health').then((response) => { if (!response.ok) process.exit(1); }).catch(() => process.exit(1));"]

STOPSIGNAL SIGTERM
CMD ["node", "worker/server.mjs"]
