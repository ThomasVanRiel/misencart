# syntax=docker/dockerfile:1

# better-sqlite3 ships N-API prebuilds for every platform (glibc + musl, x64 + arm64), so no toolchain
# or install scripts are needed and node_modules is the same on any CPU: the build stage runs on the
# builder's own platform, and only the final stage is per target (multi-arch images without emulated builds).
FROM --platform=$BUILDPLATFORM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:26-slim
ENV NODE_ENV=production \
    DATA_DIR=/data \
    PORT=3000
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/drizzle-system ./drizzle-system
COPY --from=build /app/scripts/backup.mjs ./scripts/backup.mjs
COPY --from=build /app/scripts/reset-admin.mjs ./scripts/reset-admin.mjs
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# Migrations and seed data are applied on start (see src/hooks.server.ts).
CMD ["node", "build"]
