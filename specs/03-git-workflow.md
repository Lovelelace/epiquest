# 03 — Git and GitHub workflow

## Issues

- **GIT-01** — All work starts with an issue on the GitHub Projects board, with an owner, a label, a status and a milestone.
- **GIT-02** — An issue MUST fit within **0.5 to 2 days** of work. Beyond that, split it.
- **GIT-03** — An issue MUST contain verifiable **acceptance criteria** ("it is done when…").
- **GIT-04** — The issue status on the board is kept up to date by its owner: _To do → In progress → In review → Done_.

## Branches

- **GIT-05** — `main` is protected and always deployable. Nobody pushes to it directly, not even for a quick fix.
- **GIT-06** — One branch per issue, named `type/number-short-description`: `feat/12-dice-parser`, `fix/34-ac-calculation`, `docs/8-readme`.
- **GIT-07** — A branch SHOULD live less than 3 days. Rebase on `main` at least once a day.

## Commits

- **GIT-08** — Commit messages follow **Conventional Commits**: `type(scope): description`, written in English, in the imperative mood and in lowercase.
  - Allowed types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `chore`, `ci`, `build`, `style`.
  - The scope is the name of the package or app: `feat(dice): ...`, `fix(web): ...`.
- **GIT-09** — A commit SHOULD contain a single logical change.
- **GIT-10** — You MUST NEVER commit a secret, a `.env` file, installed dependencies, build output or editor files. A secret committed by mistake is **revoked immediately**, then removed from the history.

## Pull requests

- **GIT-11** — Every change goes through a pull request linked to its issue (`Closes #12` in the description). Issues, pull requests and review comments are written in English.
- **GIT-12** — A PR SHOULD stay small: fewer than 400 changed lines excluding generated files. A larger PR must be justified.
- **GIT-13** — A PR MUST NOT mix several topics (feature + refactoring + dependency updates).
- **GIT-14** — The PR template is filled in completely: what changes, how to test, screenshots for every visible change.
- **GIT-15** — A PR is merged with **squash**, with a title in Conventional Commits format.

## Code review

- **GIT-16** — A PR MUST be approved by the other member and have a green CI before merging.
- **GIT-17** — A PR SHOULD be reviewed on the day it is opened.
- **GIT-18** — The reviewer checks at least: compliance with the specs, relevant tests present, accessibility, no hidden data sent to the client, up-to-date documentation.
- **GIT-19** — Review comments are about the code, never about the person. A disagreement that lasts more than one exchange is settled in person.
- **GIT-20** — Each member MUST be able to explain any code they approve.

## Definition of "done"

An issue is done when **all** of these conditions are met:

- [ ] The issue's acceptance criteria are met.
- [ ] Tests are written and pass (see `05-tests.md`).
- [ ] Lint, type checking and build pass in CI.
- [ ] Accessibility has been checked with the keyboard, and with a screen reader for a new screen (see `07-accessibility.md`).
- [ ] User and/or technical documentation is up to date.
- [ ] `CHANGELOG.md` is updated if the change is visible to a user.
- [ ] The PR is reviewed, approved and merged.
- [ ] The change works in the online environment after deployment.

## Versions

- **GIT-21** — Versions follow semantic versioning and are tagged on `main` (`v0.1.0`) at each milestone.
