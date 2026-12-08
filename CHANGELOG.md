# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] - 2026-12-08

First tagged release: a cleanup and hardening pass over the original project.

### Security
- Transfer OTPs are generated with `crypto.randomInt`, stored as an HMAC, bound to a single transaction, expire after 5 minutes and lock after 5 failed attempts. Previously they could be confirmed against a different transaction.
- Fixed a race that let concurrent transfers overdraw an account. Debits now serialise through a per-account version counter inside the database transaction, and balances are re-checked on retry.
- Auth cookie is `httpOnly`, `sameSite=lax` and `secure` in production; logout clears it with matching options.
- Rate limiter keys on the real client IP (`trust proxy` configurable), no longer on a spoofable header.
- Added `helmet`, a 100 kb JSON body limit, ownership checks for scheduled payments, and enum validation for schedule and account status updates.
- Amounts are validated strictly (finite, positive, at most two decimals, capped).

### Fixed
- Account creation failed under Mongoose 9 because of a legacy `next` callback in a hook.
- Scheduled-payment processing could run the same payment twice; it now uses deterministic idempotency keys and reports per-schedule failures instead of aborting.
- Password-reset emails linked to `localhost`; they now use `CLIENT_URL`.
- The API honours the `PORT` environment variable.
- Unknown routes and unexpected errors return consistent JSON.

### Added
- Backend test suite (128 tests on an in-memory MongoDB replica set) and frontend tests (Vitest).
- ESLint configurations for both packages, EditorConfig and `.gitattributes`.
- Seed script with demo users, accounts, a beneficiary and a schedule.
- GitHub Actions CI (lint, tests, build) and Dependabot.
- README, architecture, API and deployment documents, screenshots, `SECURITY.md` and an MIT license.
- Accurate `.env.example` files documenting every variable.

### Changed
- Split the 2,400-line `App.jsx` into screen and component modules, extracted the API client, session storage and formatters, and split the stylesheet by feature. Behaviour and compiled CSS are unchanged.
- Backend controllers moved shared logic into services and utilities.

### Removed
- Committed `node_modules` and unused dependencies (`mongodb` at the root, `cookieparser`).
