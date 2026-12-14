# 04 — Code

## TypeScript

- **CODE-01** — TypeScript runs in `strict` mode everywhere. You MUST NOT disable a strictness option to make code pass.
- **CODE-02** — `any` is forbidden. Use `unknown` followed by validation or type narrowing.
- **CODE-03** — `@ts-ignore` is forbidden. `@ts-expect-error` is tolerated with a comment explaining why.
- **CODE-04** — Type assertions (`as X`) SHOULD be avoided. When they are needed, they are commented.
- **CODE-05** — Exported functions have an explicit return type.

## Formatting and lint

- **CODE-06** — Formatting is entirely handled by Prettier. Formatting is not discussed in review.
- **CODE-07** — Lint and formatting run automatically before each commit and in CI. Disabling an ESLint rule on a line requires a comment justifying the exception.

## Naming and language

- **CODE-08** — Code (variables, functions, types, files) and user-visible text are written **in English** (no translation files yet).
- **CODE-09** — Conventions:
  - `camelCase` for variables and functions, `PascalCase` for types and components, `SCREAMING_SNAKE_CASE` for global constants.
  - Files in `kebab-case.ts`, React components in `PascalCase.tsx`.
  - Prefixed booleans: `isVisible`, `hasConcentration`, `canMove`.
- **CODE-10** — Names describe the intent from the domain's point of view (`armorClass`, not `ac` or `val2`). Well-known game abbreviations are tolerated if they are documented in the glossary.

## Structure

- **CODE-11** — A function does one thing. A function longer than 50 lines SHOULD be split.
- **CODE-12** — No dead code: no commented-out code, no unused function, no orphan file. Git history keeps the rest.
- **CODE-13** — No magic values: a numeric rule (bonus, threshold, size) is a named constant or data, never a bare number in the code.
- **CODE-14** — `TODO`s are forbidden on `main`, unless they point to an open issue: `// TODO(#42): ...`.

## Errors

- **CODE-15** — You MUST NEVER silently swallow an error (empty `catch {}`).
- **CODE-16** — Expected business errors (invalid choice, forbidden action) are **explicit error types** with a stable code, not free-form strings.
- **CODE-17** — The server returns errors in a uniform `{ code, message, details? }` format. A message meant for the user is understandable by a non-developer.
- **CODE-18** — Unexpected errors never send a technical stack trace to the client in production.

## Logs

- **CODE-19** — Server logs are structured (JSON in production, human-readable in development) and have a level (`debug`, `info`, `warn`, `error`).
- **CODE-20** — You MUST NEVER log a password, token, session cookie or personal data.
- **CODE-21** — No `console.log` in merged code. Use the logger.

## Dependencies

- **CODE-22** — Every new dependency is justified in the PR: what it is for, why we don't write it ourselves, whether it is maintained, what its license is.
- **CODE-23** — The lockfile is committed, and CI installs with `--frozen-lockfile`.
- **CODE-24** — Dependency licenses MUST be compatible with the project's license.

## Performance

- **CODE-25** — Any potentially expensive computation (line of sight, probabilities, synchronization) has a reproducible performance measurement, and the result is documented.
- **CODE-26** — No optimization without a prior measurement.
