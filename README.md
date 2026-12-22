# EpiQuest (working title)

[![CI](https://github.com/lovelelace/epiquest/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/lovelelace/epiquest/actions/workflows/ci.yml)
[![CD](https://github.com/lovelelace/epiquest/actions/workflows/cd.yml/badge.svg?branch=main)](https://github.com/lovelelace/epiquest/actions/workflows/cd.yml)

**5th edition compatible** virtual tabletop: character creation, dice, maps with fog of war and
line of sight, assisted combat, and two synchronized views (GM and players). Web and mobile
application.

> "EpiQuest" is the name of the project brief. The product's name and branding are still to be
> defined (milestone M0).

## Contents

- [Project status](#project-status)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the tests](#running-the-tests)
- [Repository structure](#repository-structure)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [AI usage](#ai-usage)
- [Licenses and attribution](#licenses-and-attribution)

## Project status

Milestone **M0 Foundations** in progress: monorepo, CI/CD, conventions and application
skeletons. Features arrive in the following milestones (see the GitHub Projects board).

| Component          | Status                                                  |
| ------------------ | ------------------------------------------------------- |
| Rules engine       | First calculations (modifiers, proficiency)             |
| Server (NestJS)    | Skeleton: `GET /health`, Socket.IO, database connection |
| Database (Drizzle) | Skeleton: empty initial migration, automatic migrations |
| Web (Next.js)      | Skeleton: home page                                     |
| Mobile application | Expo Router skeleton (Android): home screen             |
| Online environment | URL provided here after the first deployment            |

## Prerequisites

- [Node.js](https://nodejs.org/) 22 (version in `.nvmrc`)
- [pnpm](https://pnpm.io/) 10, enabled through Corepack: `corepack enable`
- Git

Or, instead of Node and pnpm: [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2.

## Installation

```bash
git clone https://github.com/lovelelace/epiquest.git
cd epiquest
corepack enable
pnpm install
cp .env.example .env
```

### With Docker

With nothing installed but Docker:

```bash
git clone https://github.com/lovelelace/epiquest.git
cd epiquest
docker compose run --rm dev          # installs dependencies and runs all tests
docker compose up -d db              # starts the development PostgreSQL database (port 5432)
docker compose run --rm dev sh       # shell with Node 22 and pnpm, sources mounted
```

### Developing in watch mode

```bash
docker compose watch                 # database, migrations, API and web with automatic reload
```

| Service    | Address               |
| ---------- | --------------------- |
| NestJS API | http://localhost:3000 |
| Web        | http://localhost:3001 |
| PostgreSQL | localhost:5432        |

Migrations are applied automatically on startup (`migrate` service), then on each new
migration. Compose copies every file changed in `packages/` and `apps/` into the container: the
API, the web app, the build and the tests restart automatically. A change to `turbo.json` or
`tsconfig.base.json` restarts the container. A change to the dependencies (root `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml`) rebuilds the image. `Ctrl+C` stops the watch.
Docker Compose 2.22 or later is required.

Without Docker: start the database (`docker compose up -d db` or a local PostgreSQL), apply the
migrations with `pnpm --filter @epiquest/db migrate`, then run `pnpm dev`. The server and the
database scripts read the root `.env` file.

The mobile application runs separately, outside Docker: see
[apps/mobile/README.md](apps/mobile/README.md).

The development database credentials are those in `.env.example`. They are only used locally.

## Running the tests

All the tests in the repository, with a single command:

```bash
pnpm test
```

Other useful commands:

| Command          | Role                                                            |
| ---------------- | --------------------------------------------------------------- |
| `pnpm lint`      | ESLint and Prettier check                                       |
| `pnpm format`    | Formats all the code with Prettier                              |
| `pnpm typecheck` | TypeScript type checking                                        |
| `pnpm build`     | Builds all packages                                             |
| `pnpm dev`       | API, web, incremental build and tests in watch mode (no mobile) |

Run the tests of a single package: `pnpm --filter @epiquest/rules test`.
Run a single test file: `pnpm --filter @epiquest/rules exec vitest run src/abilities.test.ts`.

In each app, the code is organized by feature: `src/features/<feature>/`, plus `src/shared/` for
cross-cutting code. Each `features/` folder has a README that describes the convention.

## Repository structure

```text
apps/server/       NestJS + Socket.IO API (the server is authoritative)
apps/web/          Next.js web client (App Router, Tailwind): GM and player views
apps/mobile/       Expo Android application (Expo Router)
apps/db/           Database: Drizzle schema, migrations, seed, SRD import
packages/character-guide/
                   Help for creating a character, shared by web and mobile
packages/rules/    Shared rules engine (pure TypeScript)
packages/schemas/  zod contracts shared between server, web and mobile
specs/             General development rules
docs/              User and technical documentation, decisions (ADR)
.github/           CI/CD, issue and pull request templates
```

## Documentation

- [Branching strategy and CI/CD](docs/branches-and-ci-cd.md)
- [Architecture decisions (ADR)](docs/adr/)
- User documentation: coming soon

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md): branches, commit conventions, code review.
The project follows a [code of conduct](CODE_OF_CONDUCT.md).

## AI usage

The group uses AI tools and declares it here, as required by the project brief. All generated
content is reviewed, tested and must be explainable by every member.

| Tool   | Usage                                                                               |
| ------ | ----------------------------------------------------------------------------------- |
| Claude | Initial project plan, repository skeleton (configuration, CI/CD, README, templates) |

PRs state in their description whether a significant part was produced with AI.

## Licenses and attribution

The code is distributed under the [MIT](LICENSE) license.

This product uses content from the System Reference Document 5.1 under the CC BY 4.0 license. See
[NOTICE.md](NOTICE.md) for the full attribution notice. It is neither affiliated with nor endorsed
by Wizards of the Coast.
