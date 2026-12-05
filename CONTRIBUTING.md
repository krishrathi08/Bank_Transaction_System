# Contributing

Thanks for taking a look. This is a portfolio project, but issues and pull requests are welcome.

## Setup

See the [Quick start](README.md#quick-start). You need Node.js 20+ (`.nvmrc` pins 22) and a MongoDB replica set.

## Before you open a pull request

Run the same checks CI runs:

```bash
cd backend-ledger  && npm run lint && npm test
cd frontend-ledger && npm run lint && npm test && npm run build
```

- Add or update tests for behaviour changes. Anything that moves money needs a test in `backend-ledger/tests`.
- Keep ledger writes inside `executeTransaction` / `confirmPendingTransfer`; do not write ledger entries from controllers.
- Never commit `.env` files or credentials.

## Commits and branches

- Branch from `main`, for example `fix/otp-expiry`.
- Use conventional commit prefixes: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `ci:`.
- Keep commits small and focused; explain the why in the body.

## Reporting bugs and vulnerabilities

Use the issue templates for bugs and ideas. For security problems follow [SECURITY.md](SECURITY.md) and do not open a public issue.
