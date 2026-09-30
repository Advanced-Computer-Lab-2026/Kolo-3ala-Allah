# Authentication (requirements 1 and 2)

The university provisions accounts; public signup is disabled. The five categories
are `normal-student`, `advising-student`, `advisor`, `coordinator`, and
`administrator`. Students use `@student.guc.edu.eg`; staff use `@guc.edu.eg`.
Only active accounts with a matching email domain can sign in. The backend
rechecks activity when creating and using a session.

## Local setup

Copy `apps/api/.env.example` to `apps/api/.env` and replace `BETTER_AUTH_SECRET`
with a random secret (at least 32 characters). One way to generate it is
`node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

Start Docker Desktop, then run `docker compose up -d` and `pnpm dev`.
The API reads `apps/api/.env` automatically. MongoDB runs on port 27017.
Mailpit receives SMTP on port 1025 and displays captured emails at
<http://localhost:8025>. It captures local messages rather than delivering them
to real GUC inboxes. Both Mailpit ports are bound to localhost.

For a real SMTP server, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`,
`SMTP_FROM`, and (if required) `SMTP_USER` and `SMTP_PASSWORD`.
Use port 465 with `SMTP_SECURE=true` for implicit TLS; port 587 with
`SMTP_SECURE=false` negotiates STARTTLS. `WEB_ORIGIN` must match the frontend
origin and `BETTER_AUTH_URL` the public auth origin. Serve production over HTTPS.

## Demo users

Run these commands from the repository root in PowerShell:

```powershell
$env:SEED_USER_PASSWORD = 'Choose-a-local-password!'
pnpm demo:init
Remove-Item Env:SEED_USER_PASSWORD
```

Run `pnpm demo:delete` separately when you want to remove seeded demo data.
`users:create` and `users:delete` remain compatible aliases for these commands.

Creation supplies one active account per category, using that password:

| Category         | Email                                       |
| ---------------- | ------------------------------------------- |
| Normal Student   | chronos.normal-student@student.guc.edu.eg   |
| Advising Student | chronos.advising-student@student.guc.edu.eg |
| Advisor          | chronos.advisor@guc.edu.eg                  |
| Coordinator      | chronos.coordinator@guc.edu.eg              |
| Administrator    | chronos.administrator@guc.edu.eg            |

The entry scripts are `scripts/create-users.ts` and `scripts/delete-users.ts`.
Both use the complete demo initializer: accounts first, then academic profiles
and welcome notifications; deletion removes the tagged dependent records before
the accounts. No running API server is needed; MongoDB must be available and the
scripts read `apps/api/.env`. Supply `SEED_USER_PASSWORD` through the shell or that
local environment file. The password must contain 8–128 characters.
Creation skips existing emails without changing their data or passwords.
Deletion removes only these five exact emails bearing the script's seed tag,
along with their credentials, sessions, and reset codes. It preserves unrelated
accounts and refuses production execution. Initialization also provides sample
academic profiles for the two tagged student accounts and a welcome notification
for each demo account, preserving existing data on repeated creation. These
remain demo records, not the workbook's complete evaluation database. See
`docs/profiles.md` and `docs/notifications.md`.

## Routes and recovery

- `POST /api/auth/sign-in/email`: GUC email and password; sets a session cookie.
- `GET /api/accounts/session`: protected current-account endpoint; returns 401
  when unauthenticated or inactive. Future API routes should use `requireAuth`.
- `POST /api/auth/email-otp/request-password-reset`: requests a reset code;
  returns the same success response for unknown and inactive accounts.
- `POST /api/auth/email-otp/reset-password`: email, six-digit OTP, new password
  (8–128 characters). Codes are hashed, expire in five minutes, are consumed
  once, and permit three incorrect guesses. Requests are also rate limited.
  A successful reset revokes previous sessions and requires a fresh login.
- `POST /api/auth/sign-out`: clears and revokes the caller's session. The
  request must carry an `Origin` matching `WEB_ORIGIN` or `BETTER_AUTH_URL`.
  A Sign out button appears on every authenticated page. Success clears the
  client query cache and returns to login; a failed request shows a notification
  and leaves the account available for retry.

The client exposes `/login` and `/reset-password`. Other paths require a session
and redirect to login with a local return destination. An API 401 redirects
protected pages to login; an unavailable backend offers a retry instead.
The authenticated landing page displays the account's own profile and notification
inbox. See `docs/profiles.md` for the profile model and workflow-status foundation
and `docs/notifications.md` for the notification adapter.

`pnpm check` covers formatting, lint, generated contract types, API and client
tests, root script types, and builds. Auth HTTP tests use Better Auth's memory
adapter and injected mail delivery; they do not require Docker. A manual
MongoDB/Mailpit smoke check requires Docker Desktop: create the demo accounts,
sign in, request a reset, open the captured code in Mailpit, reset, and sign in
with the new password.
