# Contributing

Thank you for contributing. This guide describes how a contribution goes, from the issue to the
merge.

## Workflow

1. **One issue per task.** Every task has an issue in GitHub Projects, with an owner, a label,
   a priority and a milestone. No issue, no code.
2. **One branch per issue**, created from `develop`:
   `git switch develop && git pull && git switch -c feat/42-dice-parser`
3. **Commits in [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) format**,
   checked by a local hook and by CI.
4. **A pull request to `develop`**, linked to the issue (`Closes #42`), with the template filled
   in.
5. **A review** by at least one other member and a green CI before merging.
6. **Squash merge**, then delete the branch.

The full strategy (branches, releases, deployment) is described in
[docs/branches-and-ci-cd.md](docs/branches-and-ci-cd.md).

## Branch naming

`<type>/<issue-number>-<short-description>`, for example `feat/42-dice-parser`,
`fix/57-door-fog`, `docs/12-gm-guide`.

## Commit messages

```text
<type>(<optional scope>): <description in the imperative mood, in English>
```

Accepted types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`,
`style`, `revert`. Examples:

```text
feat(rules): add proficiency bonus by level
fix(sync): never send hidden tokens to player view
docs: add dice notation cheat sheet
```

Issues, pull requests and review comments are also written in English.

## Before opening a PR

```bash
pnpm lint
pnpm typecheck
pnpm test
```

The `pre-commit` hook automatically formats and fixes the changed files.

## Definition of "done"

- The code is tested (unit or functional) and CI is green.
- The relevant user or technical documentation is up to date.
- The interface is usable with the keyboard and a screen reader, with compliant contrast.
- No secrets, no non-free licensed content.
- Any group member can explain the code.

## AI usage

AI is allowed. Generated code follows the same rules as the rest (tests, review, security).
State in the PR when a significant part was produced with AI.
