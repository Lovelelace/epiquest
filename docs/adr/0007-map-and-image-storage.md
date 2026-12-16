# 0007 — Map and image storage

- Status: Proposed
- Date: 2026-12-16
- Issue: #135, #138 (tracking: #89)

## Context

The GM prepares several maps per campaign (the demo campaign needs three) and gives each one a
background image. Today the only map is the one inside the table state: `TableState.map`, saved
as one JSON document per campaign in `table_states` (#160). There is no map library and no
image.

Two constraints shape the choice:

- **Hosting is not chosen yet.** Free offers often have no persistent disk: a file written by
  the server disappears at the next deployment.
- **The player view never receives hidden information, "even in the data received by the
  browser"** (brief, SEC-08). A background image shows the whole map, the areas still in the fog
  included. Hiding them in the browser is not enough: anyone can open the image.

## Options considered

Where the images live:

1. **PostgreSQL** (`bytea` column): one service to back up, works on any host.
2. **Server disk** (a Docker volume): simple, but lost on hosts without a persistent disk.
3. **Object storage** (S3-compatible): the usual choice at scale, but one more service, more
   secrets and a provider to choose before the hosting.

What the players receive:

- **A. The full image**, masked by the browser: forbidden by the brief.
- **B. An image masked by the server**: every cell still in the fog is painted over before
  sending, again when the revealed cells change.
- **C. One tile per cell**, cut at upload: only the tiles of revealed cells are served. No image
  processing during play, but up to 10,000 tiles and as many requests for a 100 × 100 map.

## Decision

Option 1 and option B.

**Maps.** A `maps` table, owned by a new `maps` feature (DATA-11): `id` (UUID), `campaign_id`,
`name`, `columns`, `rows`, `walls` (JSON, validated by the wall schema when read back, doors
included), `background_image_id` (nullable), `created_at`, `updated_at`. No foreign key to
campaigns until they are stored (TODO(#50), as for `table_states`).

**A map and the table.** Placing a map on the table copies it into the table state, which keeps
its id and its image id, and resets the fog. What changes during play (an opened door, a wall
added on the fly, the fog) stays in the table state and its save points. The `maps` row stays
the prepared version: editing it does not change a table already showing it.

**Images.** A `map_images` table: `id`, `campaign_id`, `data` (`bytea`), `width`, `height`,
`byte_size`, `sha256`, `created_at`. Upload over HTTP (multipart), by the GM of the campaign
only (SEC-07):

- at most 10 MB received; PNG, JPEG or WebP recognized from the file's first bytes, not its
  name (SEC-16);
- decoded with `sharp`, at most 8,192 pixels per side (protects against images that are small
  on disk but huge once decoded);
- stored **re-encoded as WebP**: metadata such as a photo's location is dropped, and a file
  that only pretends to be an image is rejected;
- at most 20 images per campaign.

**Serving.** The GM gets the original image. The players get the active map's image with every
cell outside the revealed area painted like the fog. The revealed cells come from
`projectForPlayers`, which stays the only filter (SEC-09). The player view carries a version of
the image (derived from the revealed cells): the browser asks again only when it changes. The
server keeps the last masked images in memory.

**Demo images.** Under a free license or made by the group, credited, versioned in the repository
and loaded by the idempotent seed (DATA-14, DATA-17).

## Consequences

- `sharp` becomes a server dependency. It is already in the lockfile through Next.js, and ships
  ready-made binaries for the Docker image (`node:22-bookworm-slim`).
- The database grows with the images. Re-encoded as WebP, a map image usually weighs between a few
  hundred KB and 1 MB; with 20 images per campaign, the database stays within a free offer.
- With automatic fog, the masked image can change after every move. Its cost has to be measured
  (CODE-25) when it is built. If it is too slow, tiles (option C) are the fallback.
- The image covers the whole grid: the editor shows the image's proportions so that cells stay
  square.
- Order of the PRs: contracts in `@epiquest/schemas` alone (DATA-03), then the migration (after
  #160 and its migrations 0010 and 0011), the routes, and the editor page.
- Layers, decor elements and the hexagonal grid (#139) will extend the `maps` row and get their
  own ADR.
