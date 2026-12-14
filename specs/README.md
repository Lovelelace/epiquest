# Specs — general development rules

This folder contains the rules that **all development** must follow, whatever the feature and whoever the author: group member, new contributor or AI assistant. Feature-specific specifications are written separately.

`CONTRIBUTING.md` describes the practical steps of a contribution. This folder sets its rules.

## How to read these rules

- **MUST / MUST NOT**: mandatory rule. A PR that does not follow it is not merged.
- **SHOULD**: default rule. You may deviate from it by justifying it in the PR description.
- Each rule has an identifier (`ARCH-03`, `SEC-01`…) to cite in code review.

## Contents

| File                                                 | Content                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| [01-architecture.md](01-architecture.md)             | Code layout, boundaries between modules, dependency direction          |
| [02-data-and-contracts.md](02-data-and-contracts.md) | Shared types, validation, database, migrations                         |
| [03-git-workflow.md](03-git-workflow.md)             | Issues, branches, commits, pull requests, review, definition of "done" |
| [04-code.md](04-code.md)                             | TypeScript conventions, naming, errors, logs, dependencies             |
| [05-tests.md](05-tests.md)                           | What we test, how, and when                                            |
| [06-security.md](06-security.md)                     | Authoritative server, permissions, hidden data, secrets                |
| [07-accessibility.md](07-accessibility.md)           | WCAG 2.2 AA rules for the web and mobile                               |
| [08-documentation.md](08-documentation.md)           | User and technical documentation, ADRs                                 |

## Changing a rule

A rule is changed through a dedicated PR that only touches `specs/` and is approved by both group members. If the change is structural, it comes with an ADR (see `08-documentation.md`).
