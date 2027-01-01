# To use this Dockerfile, you have to set `output: 'standalone'` in your next.config.mjs file.
# From https://github.com/vercel/next.js/blob/canary/examples/with-docker/Dockerfile

FROM node:22.17.0-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# libc6-compat: required for Alpine
# python3, make, g++: required for node-gyp (canvas native module compilation)
# cairo, pango, jpeg, giflib, librsvg, pixman: required by canvas
RUN apk add --no-cache \
  libc6-compat \
  python3 \
  make \
  g++ \
  cairo-dev \
  pango-dev \
  jpeg-dev \
  giflib-dev \
  librsvg-dev \
  pixman-dev \
  pkgconfig
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json yarn.lock* package-lock.json* pnpm-lock.yaml* ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
  if [ -f yarn.lock ]; then yarn --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && corepack prepare pnpm@10 --activate && pnpm i --frozen-lockfile; \
  else echo "Lockfile not found." && exit 1; \
  fi


# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_APP_URL must be a build arg (not runtime env) because the
# auth client uses it at compile time for client-side bundles.
# Passed via docker-compose build.args so it never needs to be in .env
# at build time (avoiding .env being copied into image layers).
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

# Next.js collects completely anonymous telemetry data about general usage.
# Disable it to reduce overhead and avoid network calls during build.
ENV NEXT_TELEMETRY_DISABLED 1

# Cap Node heap at 2048 MB inside the container. 1536 MB is no longer enough for the
# webpack compile (even with experimental.webpackMemoryOptimizations); 4 GB servers
# rely on the 2 GB swapfile created by deploy/setup.sh for the OS and Docker headroom. Call next directly: the "build" script sets
# NODE_OPTIONS via cross-env, which would override this cap.
RUN --mount=type=cache,target=/app/.next/cache \
  if [ -f yarn.lock ]; then yarn run build; \
  elif [ -f package-lock.json ]; then npm run build; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && corepack prepare pnpm@10 --activate && NODE_OPTIONS="--no-deprecation --max-old-space-size=2048" pnpm exec next build --webpack; \
  else echo "Lockfile not found." && exit 1; \
  fi


# Migrator image — has full node_modules + payload CLI for running migrations
FROM base AS migrator
RUN apk add --no-cache libc6-compat python3 make g++ cairo-dev pango-dev jpeg-dev giflib-dev librsvg-dev pixman-dev pkgconfig
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
CMD ["sh", "node_modules/.bin/payload", "migrate"]

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
# Uncomment the following line in case you want to disable telemetry during runtime.
# ENV NEXT_TELEMETRY_DISABLED 1

# tini: PID 1 that forwards stop signals and reaps zombie processes
RUN apk add --no-cache tini

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Create media and resized-variant cache directories with correct ownership
RUN mkdir -p /app/media /app/.cache && chown nextjs:nodejs /app/media /app/.cache

# Remove this line if you do not have this folder
COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir .next
RUN chown nextjs:nodejs .next

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME 0.0.0.0

# Set by deploy/setup.sh; declared late so a new version keeps the layers above cached
ARG APP_VERSION=dev
ARG APP_COMMIT=
ENV APP_VERSION=$APP_VERSION APP_COMMIT=$APP_COMMIT
LABEL org.opencontainers.image.version=$APP_VERSION \
  org.opencontainers.image.revision=$APP_COMMIT

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health/ready || exit 1

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/next-config-js/output
# Exec form so signals reach Node (shell form would make sh the main process)
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server.js"]
