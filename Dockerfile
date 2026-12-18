# syntax=docker/dockerfile:1

FROM dhi.io/bun:1-alpine-dev AS base
WORKDIR /app

# Shared Bun install command. Bun's install cache can retain a truncated
# tarball across builds; retry once against a cleaned cache so a poisoned entry
# costs one slow build. Prisma's platform detection doesn't recognize DHI's
# os-release as Alpine, so explicitly download the musl schema engine.
# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    export PRISMA_CLI_BINARY_TARGETS="$(bun -e 'process.stdout.write(process.arch === "arm64" ? "linux-musl-arm64-openssl-3.0.x" : "linux-musl-openssl-3.0.x")')" \
    && (bun install --frozen-lockfile || (rm -rf /root/.bun/install/cache && bun install --frozen-lockfile))

# Generate Prisma client
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN bunx prisma generate

# Production-only node_modules are assembled after the Next build; see
# scripts/build-prisma-runtime.mjs. This keeps the runtime image from shipping
# the full dev + app dependency tree twice.

# Rebuild the source code only when needed
# Next.js 16 assumes a Node runtime for builds (Bun's node shim can hit an
# undici interceptor bug), so run the build on Node 26 while using Bun for installs.
FROM dhi.io/node:26.15.1-alpine3.23-dev AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/prisma ./prisma
COPY --from=deps /app/app/generated/prisma ./app/generated/prisma
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV DOCKER_BUILD=1
ENV BETTER_AUTH_SECRET="build-time-placeholder-must-be-32-chars-long"

RUN node node_modules/next/dist/bin/next build
RUN node scripts/build-prisma-runtime.mjs

# Production image, copy all the files and run next
FROM dhi.io/node:26.15.1-alpine3.23 AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
# Cap V8 heap/young-gen and libuv worker threads to keep the container small.
ENV NODE_OPTIONS="--max-old-space-size=384 --max-semi-space-size=4"
ENV UV_THREADPOOL_SIZE=2

# Hardened runtime images run as the non-root `node` user (uid 1000) and include
# no shell, package manager, or curl. Health checks use Node's fetch.
COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

# Prisma's schema engine needs OpenSSL shared libraries, which the hardened
# runtime image omits. Copy them from the builder (same Alpine/musl arch).
COPY --from=builder /usr/lib/libssl.so.3 /usr/lib/libssl.so.3
COPY --from=builder /usr/lib/libcrypto.so.3 /usr/lib/libcrypto.so.3

# Copy Prisma schema, config, and only the Prisma CLI runtime deps needed for
# migrations. The destination node_modules already holds Next's traced deps.
COPY --from=builder --chown=node:node /app/prisma-runtime/node_modules/ ./node_modules/
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./
COPY --chown=node:node scripts/docker-entrypoint.mjs ./docker-entrypoint.mjs

USER node

EXPOSE 3000

HEALTHCHECK --interval=60s --timeout=10s --start-period=15s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status===200||r.status===401?0:1)).catch(()=>process.exit(1))"]

CMD ["node", "docker-entrypoint.mjs"]
