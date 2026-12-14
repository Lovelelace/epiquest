# Branches and CI/CD

## Branches

| Branch                       | Role                                 | Protection                      | Deployment               |
| ---------------------------- | ------------------------------------ | ------------------------------- | ------------------------ |
| `main`                       | Production: what is online           | PR required, 1 review, green CI | Automatic on every merge |
| `develop`                    | Feature integration                  | PR required, 1 review, green CI | None                     |
| `feat/*`, `fix/*`, `docs/*`… | One branch per issue, from `develop` | None                            | None                     |

No direct push is allowed to `main` or `develop`.

## Lifecycle

```text
feat/42-dice-parser ──PR──▶ develop ──release PR──▶ main ──▶ deployment
```

1. Features are merged into `develop` (squash merge).
2. At the end of each milestone, or as soon as a stable version is ready, a `develop → main` PR
   is opened (merge commit, to keep the feature history).
3. Merging into `main` triggers the deployment, then a SemVer tag is added: `v0.1.0` (M0),
   `v0.2.0` (M1), … `v1.0.0` (final defense).
4. An urgent fix starts from `main` (`hotfix/…`), is merged into `main`, then ported back to
   `develop`.

## Pipelines

| Workflow                    | Trigger                                         | Steps                                                                                                                        |
| --------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                    | Every PR (including stacked), push to `develop` | Locked install, lint, types, tests, build; commit message check; secret scan (gitleaks); Docker image build (`build` target) |
| `cd.yml`                    | Push to `main`, or manual run                   | Same checks, then deployment through the `DEPLOY_HOOK_URL` secret (GitHub `production` environment)                          |
| `dependabot-auto-merge.yml` | PR opened by Dependabot                         | Approves and enables auto-merge (squash) for minor and patch updates; major updates still need review                        |

Pipeline secrets are stored in **Settings → Secrets and variables → Actions**, never in the
code. Until the hosting provider is chosen, the deployment step shows a warning and does
nothing.

Coming next: Android APK build as an artifact (M1), end-to-end tests and automated
accessibility audit (axe) in CI, publishing the documentation on GitHub Pages.

## Dependency updates (Dependabot)

Dependabot checks npm dependencies and GitHub Actions every Monday at 6 a.m. and opens at
most one grouped PR per category against `develop`:

- npm, minor and patch updates: approved by the `github-actions` bot, then merged
  automatically as soon as all required checks are green;
- npm, major updates: a PR to review and merge by hand (risk of breaking changes);
- GitHub Actions: one grouped PR, merged automatically if it only contains minor or patch
  updates, otherwise to be reviewed.

This requires two repository settings: **Settings → General → Allow auto-merge** and
**Settings → Actions → General → Allow GitHub Actions to create and approve pull requests**.

## Required checks

In **Settings → Branches**, the `main` and `develop` rules require the checks
`Lint, types, tests, build`, `Docker image`, `Conventional Commits` and `Secret scan`. A PR whose
pipeline fails cannot be merged.
