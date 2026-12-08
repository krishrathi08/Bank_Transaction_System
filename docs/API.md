# API reference

Base path: `/api`. All bodies are JSON. Money amounts are plain numbers (or numeric strings) with at most two decimals, greater than zero and at most 1,000,000,000.

## Authentication

Send the JWT returned by login/register either as `Authorization: Bearer <token>` or through the `token` cookie the API sets (`httpOnly`, `sameSite=lax`, `secure` in production, valid for 3 days). Routes marked **Auth** need one of these; **Admin** also needs the `ADMIN` role.

Errors look like `{ "message": "..." }` with a matching HTTP status (400 validation, 401 unauthenticated, 403 forbidden, 404 not found, 429 rate limited, 500 unexpected).

Rate limits (per client IP, per process): auth routes 10 requests/minute, transaction routes 20 requests/minute.

## Health

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | - | `{ status, db }`; `status` is `ok` or `degraded` |

## Auth

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/auth/register` | `email`, `password`, `name` | Create a user (the email in `ADMIN_EMAIL` becomes `ADMIN`) and return `{ user, token }` |
| POST | `/api/auth/login` | `email`, `password` | Return `{ user, token }` and set the cookie |
| POST | `/api/auth/google` | `credential` | Sign in with a Google ID token |
| GET | `/api/auth/google/config` | - | `{ clientId }` for the frontend, empty when Google login is off |
| POST | `/api/auth/logout` | - | Blacklist the token and clear the cookie |
| POST | `/api/auth/forgot-password` | `email` | Email a reset link (same response whether or not the user exists) |
| POST | `/api/auth/reset-password` | `token`, `password` | Set a new password |

## Accounts

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/accounts` | Auth | Open a new account |
| GET | `/api/accounts` | Auth | List your accounts |
| GET | `/api/accounts/balance/:accountId` | Auth | Current balance, computed from the ledger |
| GET | `/api/accounts/statement/:accountId?limit=50` | Auth | Ledger entries with running balance |
| PATCH | `/api/accounts/:accountId` | Auth | Rename: `{ nickname }` |

## Transactions

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/transactions` | `fromAccount`, `toAccount`, `amount`, `idempotencyKey`, `note?` | Start a transfer. Returns `status: "PENDING_OTP"` and the transaction; an OTP is emailed |
| POST | `/api/transactions/verify-otp` | `transactionId`, `otp` | Confirm the transfer with the 6-digit code. Completes the transfer |
| POST | `/api/transactions/deposit` | `toAccount`, `amount`, `idempotencyKey`, `note?` | Add funds to your own account (demo feature, see below) |
| POST | `/api/transactions/withdrawal` | `fromAccount`, `amount`, `idempotencyKey`, `note?` | Withdraw from your own account |
| GET | `/api/transactions` | query: `status`, `type`, `accountId`, `flagged`, `startDate`, `endDate`, `minAmount`, `maxAmount`, `limit` (default 100) | Your transactions, newest first |
| GET | `/api/transactions/alerts/fraud` | - | Your flagged transactions |

All of these require **Auth**. Reusing an `idempotencyKey` returns the original transaction instead of creating a new one.

OTP rules: the code expires after 5 minutes, is tied to one transaction, and is invalidated after 5 wrong attempts.

`/deposit` exists so a fresh demo account can be funded without a payment gateway. Any signed-in user can call it for their own account, so remove or restrict it for real use.

`POST /api/transactions/system/initial-funds` is an internal route for the system user (`authSystemUserMiddleware`) and is not part of the web app.

## Beneficiaries

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/beneficiaries` | `accountId`, `nickname`, `bankName?` | Save a payee |
| GET | `/api/beneficiaries` | - | List your payees |
| DELETE | `/api/beneficiaries/:beneficiaryId` | - | Remove a payee |

## Scheduled payments

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/api/schedules` | `fromAccount`, `toAccount`, `amount`, `note?`, `frequency` (`ONCE` / `WEEKLY` / `MONTHLY`), `nextRunAt` | Create a schedule; you must own the source account |
| GET | `/api/schedules` | - | List your schedules |
| PATCH | `/api/schedules/:scheduleId/status` | `status` (`ACTIVE` / `PAUSED` / `COMPLETED`) | Pause, resume or complete |
| POST | `/api/schedules/process-due` | - | Run your due schedules now. Safe to call repeatedly; returns the processed and failed lists |

## Reports

| Method | Path | Description |
|---|---|---|
| GET | `/api/reports/summary` | Totals for transfers, deposits, withdrawals and flagged items |
| GET | `/api/reports/transactions.csv` | CSV export; accepts the same filters as `GET /api/transactions` |
| GET | `/api/reports/statement/pdf/:accountId` | PDF statement for an account you own |

## Admin

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/api/admin/overview` | - | Platform totals, recent users and accounts |
| GET | `/api/admin/transactions` | - | Recent transactions across all users |
| PATCH | `/api/admin/accounts/:accountId/status` | `status` (`ACTIVE` / `FROZEN` / `CLOSED`) | Change an account's status |

All admin routes require **Admin**.
