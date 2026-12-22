# syntax=docker/dockerfile:1

# Shared base image: Node 22 + pnpm through Corepack
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app

# Dependencies: only the manifests are copied to take advantage of the Docker cache
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# One manifest per package or app: add a line for each new folder
COPY apps/db/package.json apps/db/
COPY apps/mobile/package.json apps/mobile/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/character-guide/package.json packages/character-guide/
COPY packages/rules/package.json packages/rules/
COPY packages/schemas/package.json packages/schemas/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts

# Development environment: sources mounted by docker compose
FROM deps AS dev
COPY . .
CMD ["pnpm", "test"]

# Build and checks: used by CI to validate the image
FROM deps AS build
COPY . .
RUN pnpm lint && pnpm typecheck && pnpm test && pnpm build
