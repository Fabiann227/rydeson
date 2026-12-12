# syntax=docker/dockerfile:1
#
# Takar POS. Build from the REPOSITORY ROOT (npm workspaces):
#   docker build -f apps/pos/Dockerfile -t rydeson-pos:<version> .
#
# Both stages stay on Debian (glibc) and Node 22: the better-sqlite3 binary traced at build
# time must load at run time. See docs/products/pos/03-architecture.md, section 13.4.

FROM node:22-slim AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1

# Every workspace manifest is needed for the lockfile to resolve; only this app is installed.
COPY package.json package-lock.json ./
COPY apps/pos/package.json apps/pos/
COPY apps/website/package.json apps/website/
COPY packages/design-tokens/package.json packages/design-tokens/
# --ignore-scripts: better-sqlite3 ships its binaries in the package, but npm would still run
# an implicit `node-gyp rebuild` because the package contains a binding.gyp; this image has no
# compiler. No other dependency of this app needs an install script to build.
RUN npm ci --workspace @rydeson/pos --ignore-scripts

COPY packages/design-tokens packages/design-tokens
COPY apps/pos apps/pos

# Type checking and linting run in `npm run check` before a release, not in the image build.
ENV NODE_OPTIONS=--max-old-space-size=1536 \
    POS_SKIP_TYPECHECK=1
RUN npm run build --workspace @rydeson/pos


FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=4400

# The standalone output carries its own node_modules, static assets and SQL migrations
# (scripts/copy-standalone-assets.mjs), so nothing is installed here.
COPY --from=build /repo/apps/pos/.next/standalone /repo

# The SQLite file lives on a volume mounted here; the server rebuilds it at every start.
RUN mkdir -p /data && chown node:node /data

USER node
WORKDIR /repo/apps/pos
EXPOSE 4400

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4400/api/v1/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
