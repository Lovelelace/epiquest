# 08 — Documentation

## Principles

- **DOC-01** — Documentation is part of the product. It is written **at the same time as the code**, in the same PR, not at the end of the project.
- **DOC-02** — All documentation is versioned in `docs/`, in Markdown, and written in a single language for the whole project: English.
- **DOC-03** — A PR that changes visible behavior updates the user documentation. A PR that changes internal behavior updates the technical documentation.

## Layout of `docs/`

```
docs/
├── user/          guides for the GM and players, cheat sheets, FAQ, accessibility
├── technical/     architecture, data model, one page per module, operations
├── adr/           architecture decision log
└── glossary.md    game and project terms, with their name in the code
```

## User documentation

- **DOC-04** — It targets a non-technical person: no developer jargon, short sentences, numbered steps.
- **DOC-05** — Each flow is illustrated with up-to-date screenshots. Each image has alternative text.

## Technical documentation

- **DOC-06** — Each module has a page that explains: its role, its public interface, its implementation choices, how to test it.
- **DOC-07** — Diagrams (architecture, flows, data model) are written as text (Mermaid) so they can be versioned and reviewed in PRs.
- **DOC-08** — Code explains itself through its names. A comment explains the **why**, never the **what**. Exported package functions have a TSDoc description.

## ADR (Architecture Decision Records)

- **DOC-09** — Every structural decision (see `ARCH-17`) is recorded in a numbered ADR: `docs/adr/NNN-short-title.md`.
- **DOC-10** — An ADR is never modified after acceptance. To change a decision, write a new ADR that **supersedes** the old one, and update the old one's status.

ADR template:

```markdown
# ADR-NNN — Title

- Status: proposed | accepted | superseded by ADR-XXX
- Date: YYYY-MM-DD
- Authors:

## Context

The problem to solve and the constraints.

## Options considered

1. Option A — pros / cons
2. Option B — pros / cons

## Decision

The chosen option, in one or two sentences.

## Consequences

What the decision makes easier, what it makes harder, what to keep an eye on.
```

## Root files

- **DOC-11** — `README.md` lets a new developer run the product and the tests in **less than 15 minutes**. Any PR that changes the setup updates it.
- **DOC-12** — `CHANGELOG.md` follows the _Keep a Changelog_ format and is updated with every visible change.
