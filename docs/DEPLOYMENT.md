# Deployment guide

The production setup is a static frontend on **Vercel**, the API on **Render**, and the database on **MongoDB Atlas**. Any host that runs Node 20+ and can reach a MongoDB replica set will work.

## 1. Database (MongoDB Atlas)

1. Create a cluster. Atlas clusters are replica sets, which the ledger needs for transactions.
2. Create a database user and allow your API host's IP (or `0.0.0.0/0` for a demo).
3. Copy the connection string into `MONGO_URI`.

A self-hosted MongoDB must also run as a replica set (`--replSet rs0`, then `rs.initiate()`).

## 2. API (Render)

Create a **Web Service** from the repository:

| Setting | Value |
|---|---|
| Root directory | `backend-ledger` |
| Build command | `npm install` |
| Start command | `npm start` |
| Node version | 20 or newer |

Set the environment variables from the table in the [README](../README.md#configuration). For production you need at least:

- `MONGO_URI`
- `JWT_SECRET` (a long random value, for example `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
- `CLIENT_URL` (your Vercel URL, no trailing slash)
- `NODE_ENV=production` (enables `secure` cookies)
- `TRUST_PROXY=1` (Render sits behind one proxy)
- `EMAIL_*` credentials, otherwise transfers cannot send their OTP
- `ADMIN_EMAIL` and `GOOGLE_CLIENT_ID` if you want an admin and Google login

Render's free tier sleeps after inactivity; the first request after a pause is slow. `GET /api/health` is a cheap endpoint for uptime checks.

## 3. Frontend (Vercel)

Import the repository and set the root directory to `frontend-ledger`. Vercel detects Vite (`npm run build`, output `dist`). No environment variables are needed.

`frontend-ledger/vercel.json` rewrites `/api/*` to the Render service and everything else to `index.html`. If you deploy the API to a different URL, edit the `destination` in that file. Keeping the API behind the same origin is what lets the `sameSite=lax` auth cookie work.

## 4. Google Sign-In (optional)

Create an OAuth web client in Google Cloud, add your frontend URL to the authorized JavaScript origins, and set `GOOGLE_CLIENT_ID` on the API. Without it the Google button tells the user that Google sign-in is not configured.

## 5. Email (optional but needed for transfers)

Use either a Gmail OAuth2 refresh token (`EMAIL_USER`, `EMAIL_CLIENT_ID`, `EMAIL_CLIENT_SECRET`, `EMAIL_REFRESH_TOKEN`) or a Gmail app password (`EMAIL_PASS`).

## Releasing

Merging to `main` redeploys both services. Because OTPs are kept in the database and checked against a key derived from `JWT_SECRET`, rotating `JWT_SECRET` invalidates every session and any pending OTP; a plain redeploy does not. The one exception is the release that introduced hashed, transaction-bound OTPs (v1.0.0): codes issued by the previous version stop working, so users with a transfer awaiting its code have to start it again.

CI (`.github/workflows/ci.yml`) runs lint, tests and the production build on every pull request, so a green check is the gate before merging.

## Checklist before going live with real users

- Remove or restrict `POST /api/transactions/deposit`.
- Restrict database permissions so the API user cannot modify or delete ledger documents directly.
- Use a shared rate-limit store if you run more than one API instance.
- Rotate any credentials that were ever committed or shared.
