# Bank Transaction System

[![CI](https://github.com/krishrathi08/Bank_Transaction_System/actions/workflows/ci.yml/badge.svg)](https://github.com/krishrathi08/Bank_Transaction_System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A full-stack banking demo built around an **immutable double-entry ledger**. Balances are never stored; they are computed from ledger entries, and every transfer runs inside a MongoDB transaction so money cannot be created, lost or double-spent, even under concurrent requests.

**Live demo:** https://bank-transaction-system-five.vercel.app (the API runs on Render's free tier, so the first request after a quiet period can take about a minute).

| | |
|---|---|
| ![Overview](docs/screenshots/overview.png) | ![Payments](docs/screenshots/payments.png) |
| ![Statements](docs/screenshots/statements.png) | ![Admin](docs/screenshots/admin.png) |

More screens: [login](docs/screenshots/login.png), [accounts](docs/screenshots/accounts.png), [beneficiaries](docs/screenshots/beneficiaries.png), [schedules](docs/screenshots/schedules.png), [reports](docs/screenshots/reports.png).

## Features

- **Accounts and ledger**: multiple accounts per user, append-only ledger entries (debit/credit), balances derived from the ledger, ledger entries that cannot be updated or deleted.
- **Safe transfers**: atomic multi-document transactions, idempotency keys, balance checked inside the transaction, and a version counter on the account so concurrent debits conflict and retry instead of overdrawing.
- **OTP-confirmed transfers**: a 6-digit code is emailed for every manual transfer. It is generated with `crypto.randomInt`, stored only as an HMAC, bound to one transaction, expires after 5 minutes and locks after 5 wrong attempts.
- **Fraud flags**: high-value transfers, transfers to a new payee and bursts of activity are flagged for review.
- **Beneficiaries and scheduled payments**: saved payees, one-off / weekly / monthly schedules, and a processor that is safe to run twice (deterministic idempotency keys).
- **Statements and reports**: filterable history, CSV export and PDF statements.
- **Auth**: email + password or Google Sign-In, JWT in an `httpOnly` cookie or `Authorization` header, token blacklist on logout, password reset by email, per-IP rate limiting.
- **Admin console**: platform overview, account freezing, all transactions.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5 |
| Backend | Node.js 20+, Express 5, Mongoose 9 |
| Database | MongoDB (replica set, required for transactions) |
| Email / PDF | Nodemailer, PDFKit |
| Tests | Jest, Supertest, mongodb-memory-server (backend); Vitest (frontend) |
| CI | GitHub Actions, Dependabot |
| Hosting | Vercel (frontend), Render (API), MongoDB Atlas |

## Quick start

Prerequisites: Node.js 20 or newer (`.nvmrc` pins 22) and a MongoDB **replica set** (a free [Atlas](https://www.mongodb.com/atlas) cluster works; a plain standalone `mongod` does not support transactions).

```bash
git clone https://github.com/krishrathi08/Bank_Transaction_System.git
cd Bank_Transaction_System
npm install                # root tooling (concurrently)
npm run install:all        # backend and frontend dependencies

cp backend-ledger/.env.example backend-ledger/.env
# edit backend-ledger/.env: set MONGO_URI and JWT_SECRET at minimum

npm --prefix backend-ledger run seed   # optional demo data
npm run dev                            # API on :3000, web app on :5173
```

Seeded logins (password `Demo@1234`): `admin@ledgerbank.demo`, `asha@ledgerbank.demo`, `ravi@ledgerbank.demo`.

Transfer OTPs are sent by email, so configure the `EMAIL_*` variables below if you want to complete a transfer locally. Deposits and withdrawals do not need email.

## Configuration

All backend settings live in `backend-ledger/.env` (see [`.env.example`](backend-ledger/.env.example)). The frontend needs none.

| Variable | Required | Description |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string (must be a replica set) |
| `JWT_SECRET` | yes | Secret for signing JWTs and OTP HMACs; use a long random string |
| `PORT` | no | API port, default `3000` |
| `CLIENT_URL` | no | Public frontend URL used in password-reset links |
| `TRUST_PROXY` | no | Number of reverse proxies in front of the API (default `1`) |
| `ADMIN_EMAIL` | no | Registering with this email grants the `ADMIN` role |
| `GOOGLE_CLIENT_ID` | no | Enables Google Sign-In |
| `EMAIL_USER` + `EMAIL_CLIENT_ID` / `EMAIL_CLIENT_SECRET` / `EMAIL_REFRESH_TOKEN` | for email | Gmail OAuth2 credentials |
| `EMAIL_PASS` | for email | Gmail app password, used instead of OAuth when set |
| `MONGO_DNS_SERVERS` | no | Comma-separated DNS servers for networks where Atlas SRV lookups fail |

## Scripts

| Command | Where | What it does |
|---|---|---|
| `npm run dev` | root | API and web app together |
| `npm test` | `backend-ledger` | 128 Jest tests against an in-memory replica set |
| `npm run lint` | both | ESLint |
| `npm test` | `frontend-ledger` | Vitest |
| `npm run build` | `frontend-ledger` | Production bundle |
| `npm run seed` | `backend-ledger` | Load demo users and transactions (refuses to run in production or on a non-empty database without `--force`) |

The first backend test run downloads a MongoDB binary (cached afterwards). Set `MONGO_TEST_URI` to use your own replica set instead.

## Project layout

```
backend-ledger/    Express API (controllers, services, models, middleware, tests)
frontend-ledger/   React app (screens, components, API client, styles)
docs/              Architecture, API reference, deployment guide, screenshots
.github/           CI workflow and Dependabot config
```

## Documentation

- [Architecture and transaction flow](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Contributing guide](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Changelog](CHANGELOG.md)

## Known limitations

This is a learning project, not a licensed banking system. Beyond the demo `/deposit` route (below), note that rate limiting is in memory and per process, ledger immutability is enforced by the application rather than database permissions, and the web app keeps the token in `localStorage`. The full list is in [SECURITY.md](SECURITY.md).

## A note on `/deposit`

`POST /api/transactions/deposit` lets any signed-in user add funds to their own account. That is deliberate: it is how the demo gets money into a fresh account, standing in for a real payment gateway. Remove or lock it down before using this code for anything real.

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Please report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
