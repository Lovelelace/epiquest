# 06 — Security

## The server is authoritative

- **SEC-01** — The client is never trusted. Every action is revalidated by the server: permissions, consistency with the game state, allowed values.
- **SEC-02** — Randomness that affects the game is drawn **server-side**, with a cryptographically secure generator (`crypto.randomInt`). `Math.random` is forbidden for this purpose.
- **SEC-03** — The client MUST NEVER send a computed result (damage, roll total) that the server would accept as is. It sends an intent, the server computes.

## Authentication and sessions

- **SEC-04** — Passwords are hashed with a dedicated algorithm (argon2id or bcrypt). Never stored in plain text or reversibly.
- **SEC-05** — Sessions use `HttpOnly`, `Secure` and `SameSite` cookies, or short-lived tokens. No token in `localStorage`. The mobile app keeps its session token in the phone's secure storage (`expo-secure-store`), never in plain files (ADR 0005).
- **SEC-06** — Authentication routes are rate limited.

## Permissions

- **SEC-07** — Every route and every real-time event checks, **server-side**, that the user is allowed to act on the targeted resource (campaign membership, GM or player role, character ownership). Hiding a button in the interface is not a protection.

## Hidden information

- **SEC-08** — Information a user must not see MUST NEVER be sent to them, even if the interface does not display it. This applies to HTTP responses, WebSocket messages, metadata and error messages.
- **SEC-09** — Filtering is done on the server, in a single function per recipient type, tested (see `TEST-07`). You MUST NOT filter client-side.
- **SEC-10** — By default, data is **hidden**. Making data visible to players is an explicit choice in the code.

## Secrets and configuration

- **SEC-11** — No secrets in the code, tests, committed configuration files or Git history. Secrets go through environment variables.
- **SEC-12** — `.env.example` lists every required variable, with a comment and a harmless example value.
- **SEC-13** — CI and deployment secrets are stored in GitHub secrets.

## Protection against common risks (OWASP Top 10)

- **SEC-14** — Database queries only through the ORM or parameterized queries. Never SQL built by concatenation.
- **SEC-15** — All user-entered content (notes, names, descriptions) is escaped when displayed. No `dangerouslySetInnerHTML` without sanitization (DOMPurify).
- **SEC-16** — Files uploaded by users (map images, documents) are limited in size and type. Their type is checked from their content, not their extension.
- **SEC-17** — Security headers are enabled (helmet or equivalent), and CORS is restricted to known origins.
- **SEC-18** — Dependencies are monitored (Dependabot) and critical alerts are handled first.
