# 02 — Login and Authentication

## 1. Web UI authentication (what the browser app does)

The camera's own web UI is a Vue 2 + Element UI SPA served from `/doc/`.
It does **not** use classic Digest for its XHRs. It uses the ISAPI
*session login* flow:

1. `GET /ISAPI/Security/sessionLogin/capabilities?username=admin&random=<hex>`
   Returns an XML document with `sessionID`, `challenge`, `salt`,
   `iterations` (100) and `isIrreversible` — i.e. SHA-256 password derivation.
2. The client hashes the password per the challenge (100 iterations, salted).
3. `POST /ISAPI/Security/sessionLogin?timeStamp=<ms>` with a `<SessionLogin>`
   body containing the hashed password and `sessionID`.
4. Every later request carries the session id in a `SessionTag` header.
   No cookie jar is used.
5. `GET /ISAPI/Security/sessionLogout` ends the session.

There is also a `POST /ISAPI/Security/token?format=json` path used by newer
UI variants, and `/ISAPI/Security/challenge` for a challenge refresh.

**None of the values above (sessionID, challenge, salt, SessionTag) are
recorded in this repository.** They are short-lived per-session secrets.

## 2. Server-side authentication (what this project uses)

The discovered session flow is only needed because the **browser** cannot do
Digest ergonomically. A server-side client can, and it works:

- `GET /ISAPI/System/deviceInfo` with HTTP **Digest** (RFC 7616, MD5, `qop=auth`)
  → `200 OK`.
- All other `/ISAPI/*` reads and writes accept the same Digest credentials.

Verified read and write paths (see `09-test-results.md`). This is simpler,
stateless, and avoids reimplementing the UI's challenge hashing.

Implementation: `src/lib/camera/digest.ts` — a small Digest client that
answers the `401` challenge once, caches the nonce state, and increments `nc`.

## 3. Application login (protects this controller)

The controller itself is password protected, independent of the camera:

| Item | Detail |
| --- | --- |
| Password | `APP_PASSWORD` in `.env.local` (not the camera password) |
| Session | HMAC-SHA256 signed, stateless cookie `hc_session` |
| Lifetime | 12 hours |
| Cookie flags | `HttpOnly`, `SameSite=Lax`, `Path=/` |
| Rate limit | 5 attempts burst, 1 per 12 s refill, per client |
| CSRF | `Origin` (or `Sec-Fetch-Site`) must match the app host on every mutation |

Camera credentials never leave the Next.js server: the browser talks only to
`/api/camera/*`, and those routes attach Digest auth server-side.
