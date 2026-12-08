# Architecture

## Overview

```mermaid
flowchart LR
    Browser["React app (Vite)"] -- "/api/*" --> API["Express API"]
    API --> DB[("MongoDB replica set")]
    API -- "OTP, reset links, receipts" --> Mail["Gmail (Nodemailer)"]
    API -- "ID token check" --> Google["Google Sign-In"]
```

In production the React app is served by Vercel, which rewrites `/api/*` to the Express API on Render (`frontend-ledger/vercel.json`). In development, Vite proxies `/api` to `localhost:3000`, so the browser always talks to a single origin and cookies stay first-party.

## Backend layout

```
backend-ledger/
  server.js                  starts the HTTP server and connects to MongoDB
  src/app.js                 middleware, routes, 404 and error handlers
  src/routes/                one router per area (auth, accounts, transactions, ...)
  src/controllers/           request validation and response shaping
  src/services/              transaction.service (the ledger), email.service
  src/models/                Mongoose schemas
  src/middleware/            auth, rate limiting, error handling
  src/utils/                 amount validation, OTP helpers
  scripts/seed.js            demo data
  tests/                     Jest suites and helpers
```

Controllers stay thin. Everything that moves money goes through `executeTransaction` and `confirmPendingTransfer` in `src/services/transaction.service.js`, so there is one place to reason about correctness.

## Data model

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : owns
    USER ||--o{ BENEFICIARY : saves
    USER ||--o{ SCHEDULED_PAYMENT : creates
    ACCOUNT ||--o{ LEDGER_ENTRY : "has entries"
    TRANSACTION ||--|{ LEDGER_ENTRY : "produces"
    ACCOUNT ||--o{ TRANSACTION : "from / to"
    USER ||--o{ TRANSACTION : initiates
```

| Collection | Purpose |
|---|---|
| `user` | Credentials, role (`CUSTOMER` / `ADMIN`), OTP hash, bound transaction and attempt counter |
| `account` | Owner, nickname, status (`ACTIVE` / `FROZEN` / ...), `ledgerVersion` counter. **No stored balance.** |
| `transaction` | One row per money movement: type, source, status, idempotency key, fraud flag and reason |
| `ledger` | Append-only `CREDIT` / `DEBIT` entries pointing at an account and a transaction |
| `beneficiary` | Saved payees for a user |
| `scheduledPayment` | One-off, weekly or monthly transfers with `nextRunAt` |
| `blackList` | Revoked JWTs (logout), expiring automatically |

### Balances are computed

An account's balance is `sum(CREDIT) - sum(DEBIT)` over its ledger entries (`account.getBalance(session)`). There is no balance field to drift out of sync, and any balance can be audited by replaying entries.

Ledger entries are immutable at the application layer: every field is `immutable` and the update and delete hooks on the model throw. This does not stop someone with direct database access, so for a real deployment also restrict database permissions.

## Transfer flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web app
    participant A as API
    participant D as MongoDB
    participant M as Email

    U->>W: Submit transfer
    W->>A: POST /api/transactions (idempotencyKey)
    A->>D: Create transaction (PENDING_OTP)
    A->>M: Email 6-digit OTP
    A-->>W: 200 PENDING_OTP + transactionId
    U->>W: Enter OTP
    W->>A: POST /api/transactions/verify-otp
    A->>A: Check HMAC, expiry, attempts, transaction binding
    A->>D: BEGIN transaction
    A->>D: Bump ledgerVersion on source account
    A->>D: Recompute source balance, reject if insufficient
    A->>D: Insert DEBIT and CREDIT ledger entries
    A->>D: Mark transaction COMPLETED
    A->>D: COMMIT
    A-->>W: 200 COMPLETED
```

Deposits and withdrawals use the same `executeTransaction` path without the OTP step.

## Why concurrent transfers cannot overdraw

Two requests that both read a balance of 100 and each try to debit 60 would, naively, both succeed. To prevent that:

1. Inside the database transaction, the debit first does `$inc: { ledgerVersion: 1 }` on the source account. That write makes concurrent transactions on the same account conflict.
2. The loser gets a transient write conflict, and `mongoose.connection.transaction` retries it from the start.
3. On retry the balance is recomputed from the ledger, now including the winner's debit, so the second transfer fails with "insufficient balance".

`tests/concurrency.test.js` fires five concurrent 60-unit transfers from a 100-unit account and asserts exactly one succeeds.

## Idempotency

Every transaction carries a unique `idempotencyKey` (the web app sends a UUID). Replaying a request returns the existing transaction instead of creating a second one, including when two identical requests race and the loser hits the unique index. Scheduled payments use a deterministic key (`schedule-<id>-<nextRunAt>`), so processing the same due payment twice is harmless.

## OTP design

- Generated with `crypto.randomInt`, never logged.
- Stored as `HMAC-SHA256(code)` keyed by `JWT_SECRET`, so a database leak does not reveal codes.
- Bound to one transaction id; a code for transfer A cannot confirm transfer B.
- Expires after 5 minutes and is consumed on first successful use.
- At most 5 attempts before it is invalidated.

## Authentication and hardening

- Passwords hashed with bcrypt; JWT accepted from the `Authorization` header or an `httpOnly`, `sameSite=lax` cookie (`secure` in production).
- Logout adds the token to a blacklist collection.
- `helmet` headers, a 100 kb JSON body limit, and in-memory per-IP rate limits on auth and transaction routes. The limiter is per process, so run a shared store (for example Redis) if you scale to several instances.
- `trust proxy` is configurable (`TRUST_PROXY`) so the limiter sees real client IPs behind Render or Vercel.

## Frontend structure

```
frontend-ledger/src/
  App.jsx          state, data loading and event handlers
  screens/         Auth, Overview, Accounts, Payments, Beneficiaries, Schedules,
                   Statements, Reports, Admin
  components/      HudClock, OtpModal
  api/             client (fetch wrapper, error mapping) and session storage
  utils/           currency and date formatting
  styles/          CSS split by feature, imported in order from index.css
```

`App.jsx` owns state and passes explicit props to screen components. Moving to a state library or router would be a natural next step; it was left out to keep this refactor behavior-preserving.
