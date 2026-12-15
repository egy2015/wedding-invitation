FROM node:22-alpine AS dependencies
WORKDIR /app
RUN apk add --no-cache python3 make g++
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN --mount=type=secret,id=production_env,required=true \
    set -a && . /run/secrets/production_env && set +a && \
    DEPLOY_TARGET=vps NEXT_TELEMETRY_DISABLED=1 npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1 \
    SQLITE_PATH=/app/data/wedding.sqlite ASSETS_DIR=/app/data/assets MIGRATIONS_DIR=/app/drizzle/sqlite
# Runs as the image's "node" user (uid 1000) so the bind-mounted ./data on the host stays owned by
# the host user and can be read by backup/sync scripts.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
USER node
EXPOSE 3000
CMD ["node", "server.js"]
