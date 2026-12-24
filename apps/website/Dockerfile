# syntax=docker/dockerfile:1
#
# RYDESON website. Build from the REPOSITORY ROOT (npm workspaces):
#   docker build -f apps/website/Dockerfile -t rydeson-website .
#
# Debian-based images are used on purpose: the repository pins a Node binary as an npm dev
# dependency, and that binary is built for glibc.

FROM node:22-slim AS build
WORKDIR /repo
ENV ASTRO_TELEMETRY_DISABLED=1

# Origin the site is served from. Pass --build-arg SITE_URL=https://… for a preview host.
ARG SITE_URL=https://rydeson.tech
ENV SITE_URL=$SITE_URL

# Install with only the manifests first so this layer is cached until dependencies change.
COPY package.json package-lock.json ./
COPY apps/website/package.json apps/website/
COPY apps/pos/package.json apps/pos/
COPY packages/design-tokens/package.json packages/design-tokens/
# Every workspace manifest is needed for the lockfile to resolve; only the website (and the
# root, which pins the Node binary Astro needs) is installed.
RUN npm ci --workspace @rydeson/website --include-workspace-root

COPY packages/design-tokens packages/design-tokens
COPY apps/website apps/website
RUN npm run build --workspace @rydeson/website


FROM node:22-slim AS runtime
WORKDIR /repo
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321 \
    ASTRO_TELEMETRY_DISABLED=1

# Production dependencies only; the standalone server imports them at runtime.
COPY package.json package-lock.json ./
COPY apps/website/package.json apps/website/
COPY apps/pos/package.json apps/pos/
COPY packages/design-tokens packages/design-tokens
RUN npm ci --omit=dev --workspace @rydeson/website && npm cache clean --force

COPY --from=build /repo/apps/website/dist apps/website/dist

USER node
WORKDIR /repo/apps/website
EXPOSE 4321

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "./dist/server/entry.mjs"]
