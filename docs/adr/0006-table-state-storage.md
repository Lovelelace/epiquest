# 0006 — Table state storage

- Status: Proposed
- Date: 2026-12-16
- Issue: #162 (lobby and settings)

## Context

Until now the only table was the demo one, kept in the server's memory and rebuilt from the demo
map on every restart. Real games now exist: their table (map, tokens, fog, roll log) must survive
a restart or a deployment. The state already has a strict contract (`tableStateSchema`), is
small (a map of at most a few hundred cells, a few dozen tokens, the last 50 rolls) and is read
and written whole by the table gateway after each action. The maps and fog feature, with a map
editor, will come later and may split the state further.

## Options considered

1. **One JSON document per game** (`campaign_tables.state`, `jsonb`), written whole after each
   action and checked against `tableStateSchema` when read back.
2. **Normalized tables** (tokens, walls, revealed cells, rolls in their own tables).
3. **In memory with periodic snapshots**: fast, but loses the last actions on a crash, and does
   not work with several API instances.

## Decision

**One JSON document per game**, in `campaign_tables (campaign_id, state, revision, updated_at)`,
deleted with its game.

- The gateway runs a table's actions one after the other (`TaskQueues`): each reads the state
  the previous one saved, so two simultaneous actions cannot overwrite each other.
- A game nobody has played yet has no row: it gets a blank map (20 × 15 cells, fog lifted, no
  token), written at its first action.
- The stored document is validated on every read (DATA-05): a document that no longer matches
  the contract is an error, not silently repaired.
- The demo game stays in memory, with its demo users.

## Consequences

- Simple to read and write, and the contract stays the single description of the state.
- Each action rewrites the whole document (a few kilobytes): acceptable at the table's pace.
- A change to `tableStateSchema` that is not backward compatible needs a data migration of the
  stored documents.
- The action queue lives in one API instance: several instances will need a lock in the
  database (or a Redis adapter and a shared lock), as noted in ADR 0005 for the attempt
  limiters.
- The maps and fog feature may later move parts of the state (maps reused across games) to
  their own tables; this ADR will then be superseded.
