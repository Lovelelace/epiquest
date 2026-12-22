# 0005 — Accounts and sessions

- Status: Proposed
- Date: 2026-12-14
- Issue: #94 (tracking: #93)

## Context

Until now, nobody signs in: the table identifies a user by the identifier they send themselves
when connecting to Socket.IO (demo users), and character sheet rolls are always seen "by the
owner". We need accounts to tie campaigns, characters and permissions (SEC-07) to a real
person.

The specs require a dedicated hash (SEC-04), `HttpOnly`, `Secure`, `SameSite` cookie sessions
with no token in `localStorage` (SEC-05), and an attempt limit (SEC-06). The API must also stay
usable by the mobile application (#111).

## Options considered

**Hashing**

1. **argon2id** with `@node-rs/argon2`: prebuilt binaries (no native compilation in the Docker
   image), default parameters in line with OWASP recommendations (19 MiB, 2 passes).
2. **bcrypt**: battle-tested, but limited to 72 bytes of password and less resistant to GPUs.
3. Node's `crypto.argon2`: only from Node 24 onward, while the project targets Node 22.

**Sessions**

1. **Opaque token in the database**: a random 32-byte token in a cookie; the database only
   keeps its SHA-256 hash. A session is revoked by deleting its row.
2. **Stateless signed JWT**: no database read, but impossible to revoke before it expires
   (sign-out, password changed) without a denylist, which brings back a database read.

## Decision

**argon2id** (`@node-rs/argon2`, default parameters) and **opaque token in the database**.

- **Account**: email address (sign-in identifier, stored in lowercase, unique), display name
  at the table, password hash. Password of 10 to 128 characters, with no composition rule
  (NIST SP 800-63B recommendation).
- **Session**: `sessions` table (`id`, `user_id`, `token_hash`, `created_at`, `expires_at`).
  Lasts 30 days, with no automatic extension. The plain-text token only exists in the cookie
  (or, for the mobile app, in the phone's secure storage).
- **Cookie** `epiquest_session`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `Max-Age`
  equal to the session duration. Chrome and Firefox accept a `Secure` cookie on
  `http://localhost`; for another host over HTTP (development only),
  `COOKIE_INSECURE=true` removes `Secure`.
- **Routes**: `POST /auth/register` (creates the account and opens a session), `POST /auth/login`,
  `POST /auth/logout`, `GET /auth/me`. The contracts live in `@epiquest/schemas`.
- **Errors**: a rejected sign-in always responds `INVALID_CREDENTIALS`, whether the address
  exists or not; for an unknown address, the server still verifies a password against a dummy
  hash, so that the response time gives nothing away. Sign-up responds `EMAIL_TAKEN` for an
  address already in use: we accept that this reveals that an account exists.
- **Attempt limit**: 10 sign-in attempts per email address and 30 per IP address over 15
  minutes, 5 sign-ups per IP per hour. Counters in server memory (a single instance today);
  beyond that, `429 TOO_MANY_ATTEMPTS` with `Retry-After`.
- **Password never logged**: neither in the logs nor in validation error details (the
  `password` field is never sent back).

## Consequences

- The web app calls the API with `credentials: "include"`. Locally, `localhost:3001` and
  `localhost:3000` are the same site: the `SameSite=Lax` cookie goes through. In production, the
  web app and the API will have to share the same site (subdomains of the same domain),
  otherwise `SameSite` will need revisiting.
- `SameSite=Lax` and CORS restricted to `WEB_ORIGIN` protect state-changing requests against
  cross-site request forgery (CSRF): no write route accepts `GET`.
- Attempt counters reset on restart and are not shared between instances: move them to
  PostgreSQL or Redis when the API runs on several instances.
- The mobile app uses the same sessions, without a cookie: `POST /auth/app/register` and
  `POST /auth/app/login` return the token in the response, the app keeps it in the phone's secure
  storage (`expo-secure-store`, encrypted by the Android Keystore) and sends it in an
  `Authorization: Bearer` header. The web routes still never return the token, so a script on the
  page cannot read it. A browser never adds this header by itself: these requests are not exposed
  to CSRF. The `sessions` table does not change.
- A feature's route opens to the mobile app by reading the account with `accountForHeaders`
  (cookie or bearer token) instead of `accountForCookies`: games and invitations do. On Socket.IO,
  the app sends its token in the handshake's `auth.token`, which wins over a cookie; the `/lobby`
  namespace and the game table accept it.
- The table's Socket.IO connection and the character sheet rolls will read the user from the
  session in separate issues. Until then, the demo users stay in place.
- `SESSION_SECRET` (`.env.example`) is not used: an opaque token needs no signature. It is
  removed.
- Behind a proxy (deployment), Express must trust the proxy (`trust proxy`) so that the per-IP
  limit sees the client's address rather than the proxy's.
