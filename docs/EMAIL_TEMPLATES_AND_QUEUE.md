# Email templates and delivery queue

Platform email content is managed from Dashboard / Email templates. Available triggers are administrator invitations, password resets, learner welcomes, and enrollment submissions or decisions. Each trigger has one editable HTML template, subject, and plain-text fallback. Templates support the placeholders shown in the editor; unknown placeholders are left as text. The logo is read from the published Site Settings logo (Cloudinary URL), with `EMAIL_LOGO_URL` as an optional fallback.

## Local setup

Apply the Prisma migration before opening the editor:

```sh
pnpm run db:migrate:deploy
```

To run the local persistent Redis service:

```sh
pnpm run redis:up
```

Then set `EMAIL_REDIS_URL=redis://localhost:6379` in the platform environment and restart the app. Leave the value empty to keep sending synchronously through Resend. Queue mode currently requires `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`.

## Production

Provision a private, persistent Redis service reachable only by the platform app. Set `EMAIL_REDIS_URL` to its authenticated URL (`rediss://` when TLS is supported), and configure `EMAIL_PROVIDER`, `RESEND_API_KEY`, and `EMAIL_FROM`. The Next.js Node server starts a BullMQ worker during instrumentation; keep the server process alive. Do not use this in a serverless deployment without a separate long-running worker process.

BullMQ retries transient failures with exponential backoff, retains recent completed/failed jobs for operational recovery, and limits delivery to two Resend requests per second. Redis job payloads contain recipient addresses and, for invitation/reset emails, action links. Restrict Redis network access and credentials accordingly. Queue mode should not be considered active in production until Redis is provisioned, the latest migration is applied, and a real delivery is verified.
