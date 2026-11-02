# Production deployment runbook

This runbook describes a future deployment. It does not authorize or perform deployment, database provisioning, credential creation, data migration or Atlas configuration changes.

## Build and local smoke check

1. Resolve how the currently untracked npm lockfiles will be tracked. For a deterministic release, install from committed lockfiles with `npm ci` for the root, server and client.
2. Build the image with `docker build -t pict-placement-intelligence:release-candidate .`.
3. For a local smoke environment only, provide process variables `JWT_SECRET`, `CRON_SECRET`, and optional `COLLEGE_ID`, `CLIENT_URL`, and `TRUSTED_ORIGINS`, then run `docker compose up --build`.
4. Confirm `GET http://127.0.0.1:5000/api/health` and `GET http://127.0.0.1:5000/api/ready`; readiness is successful only after the compose Mongo service is available.
5. Create a test admin only in a disposable local database, then exercise sign-in, authorization denial, public aggregate pages and admin workflows using synthetic fixtures. Do not mount real roster or selection files.

## Provider setup

The checked-in `render.yaml` is a starting Blueprint for one Docker web service and a scheduled job. Configure `PUBLISHER_URL` and all secrets in the provider dashboard. Keep `MONGO_URI` out of source control. Limit database access to the application database and required collections. Require TLS and trusted origins; set `CLIENT_URL` to the exact browser origin and configure any campus origin explicitly.

Render supports Docker-backed services and health checks in its [Blueprint specification](https://render.com/docs/blueprint-spec) and [health-check documentation](https://render.com/docs/health-checks). The scheduled publisher is configured as a cron service using the documented [cron job model](https://render.com/docs/cronjobs). Review the provider's current service/runtime limits and pricing separately before selecting a plan.

## Secrets and operations

- Secret names: `JWT_SECRET`, `CRON_SECRET`, `MONGO_URI`; configure `NODE_ENV`, `PORT`, `CLIENT_URL`, `TRUSTED_ORIGINS`, `COLLEGE_ID`, and cron-only `PUBLISHER_URL`.
- Generate unrelated high-entropy values for JWT and cron. Do not reuse development or test values. Rotate through the provider secret manager and plan for active-session invalidation when rotating JWT signing material.
- The cron publisher logs only result counts and status; never log authorization headers, secrets, student identifiers or source rows.
- Check `/api/health` for process liveness and `/api/ready` for database readiness. Configure provider alerting for unavailable health checks, repeated 5xx responses, failed cron jobs and failed backup jobs.
- Establish encrypted backups, retention, restore tests and incident contacts with the database owner. A backup is not considered verified until a restore has been tested in an isolated environment.

## Schema and rollback

No live migration is part of this deliverable. Additive fields and the new `StudentStageEvent` collection are backward-compatible at the document level, but any required production indexes must be reviewed and deployed deliberately with a backup and rollback plan. Do not run index creation or data migration automatically on web process startup. Do not reset Atlas or change the existing cluster configuration.

Deploy first to staging with synthetic fixtures. Verify authentication, role denial, admin audit records, exact-record import confirmation, anonymous public aggregates, scheduled publishing and responsive screenshots. Promote only after data owners verify source attribution and the deployment owner approves. Roll back to the last healthy image if health, access or data checks fail; preserve the database and investigate before retrying.
