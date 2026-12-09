# zoopcard

A social platform built on Next.js 16 (App Router, Turbopack, Cache Components),
Postgres via Prisma, Auth.js v5, and MinIO + imgproxy for media.

## Setup

```bash
npm install
cp .env.example .env     # then fill in the values
npm run prisma -- generate
npm run prisma -- migrate dev
npm run dev
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run prisma -- <args>` | Prisma CLI, e.g. `npm run prisma -- studio` |

The scripts invoke binaries through `node node_modules/...` rather than the
`.bin` shims. A path containing `&` breaks the generated `.cmd` shims on
Windows, because `&` is a command separator in `cmd.exe` and the shim does not
quote the expanded path. `npx` is affected by the same bug and is not used here.

## Architecture notes

**Media uploads** go browser → MinIO directly. `POST /api/uploads` returns a
short-lived presigned `PUT`; the server never buffers file bytes. `PATCH`
confirms the object landed before its key may be attached to a zoop, and
`DELETE` reclaims an abandoned one.

Storage keys are server-generated as `<kind>/<userId>/<yyyy>/<mm>/<uuid>.<ext>`,
so a client can neither choose where an object lands nor reference another
user's object. The file extension is derived from the MIME type, never from the
filename, and the accepted-type allowlist is deliberately narrow (`image/svg+xml`
is excluded as scriptable).

**`Zoop.media` stores object keys, not URLs.** Delivery URLs are derived
server-side per request, so the storage host, imgproxy settings, or signing keys
can change without a data backfill.

**Images are served through imgproxy; videos are not** (imgproxy does not
transcode video), so videos get a presigned GET. See `IMGPROXY_SOURCE_MODE` in
`.env.example` for how imgproxy reaches a private bucket.

**Relative timestamps are computed after mount.** Cache Components prerenders
Client Components into the static shell, so reading `Date.now()` during render
is rejected. `ZoopCard` renders a deterministic UTC date first, then swaps in
the relative label — see `blocking-prerender-current-time-client` in the Next
docs.

## Deployment

`NEXTAUTH_URL` must exactly match the real origin. Unlike `next dev`,
`next start` enforces host matching and otherwise fails every auth request with
`UntrustedHost`.

Set `IMGPROXY_KEY` and `IMGPROXY_SALT`. Without them, URLs use `/insecure/`,
which lets anyone use your imgproxy to fetch arbitrary URLs.
