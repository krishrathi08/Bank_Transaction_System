# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately through GitHub's **Security > Report a vulnerability** form on this repository, with steps to reproduce. You can expect an acknowledgement within a few days.

## Scope and status

This is a portfolio and learning project, not a licensed banking system. It handles no real money.

Controls in place:

- Passwords hashed with bcrypt; JWTs with a 3-day lifetime, a logout blacklist, and `httpOnly` / `sameSite` / `secure` cookies.
- Transfers confirmed by a one-time code that is stored hashed, bound to one transaction, time limited and attempt limited.
- Atomic, idempotent, concurrency-safe ledger writes (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).
- Request validation on amounts, ownership checks on accounts, schedules and statements, `helmet` headers, body size limit, and per-IP rate limiting.
- Automated tests for the above, and Dependabot for dependency updates.

Known limitations:

- `POST /api/transactions/deposit` lets a user add funds to their own account. It is a demo convenience and must be removed for any real use.
- Rate limiting is in memory and per process.
- Ledger immutability is enforced by the application, not by database permissions.
- Tokens are also kept in `localStorage` by the web app for convenience, so an XSS bug would expose them.
- No account lockout after repeated failed logins beyond the IP rate limit.

## Secrets

Never commit `.env` files; they are git-ignored. If a credential has ever been committed or shared, rotate it.
