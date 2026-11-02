# Deployment readiness

**Status: not approved for production deployment.** No deployment was performed. This is an operational checklist and configuration audit only.

## Present configuration

- `Dockerfile` builds the Vite client and runs the Express/Mongoose API as the non-root Node user. The Express process serves the built SPA and retains `/api` routes.
- `/api/health` is liveness; `/api/ready` returns unavailable until Mongoose is connected. Docker and the Render Blueprint use readiness.
- The process has SIGINT/SIGTERM handling. Scheduled publication is no longer tied to a process-local timer; the external cron publisher calls an idempotent, bearer-secret-protected endpoint.
- `compose.yaml` binds the app and MongoDB ports to loopback and uses a named local volume. It needs operator-supplied process variables for secrets.
- `.dockerignore` excludes environment files, imports, uploads, captures and repository metadata.
- `.github/workflows/acceptance.yml` defines builds, server tests against a MongoDB 8 service, Playwright viewport checks and whitespace validation. No GitHub Actions run has been observed from this workspace.
- The Render Blueprint contains a web service and a five-minute scheduled publisher. Render documents Blueprint Docker services, health checks, secret placeholders, and cron services in its [Blueprint reference](https://render.com/docs/blueprint-spec), [health-check guide](https://render.com/docs/health-checks), and [cron job guide](https://render.com/docs/cronjobs).

## Environment variable names

Configure values in the hosting provider secret manager. Never place secret values in this document or a checked-in file.

| Name | Purpose |
|---|---|
| `NODE_ENV` | Set to `production` for the deployed app. |
| `PORT` | HTTP listener port; hosting provider may set this. |
| `MONGO_URI` | Least-privilege application user connection to the intended database. |
| `JWT_SECRET` | Random secret of at least 32 characters; required at production startup. |
| `CRON_SECRET` | Separate random secret of at least 32 characters for scheduled publishing. |
| `CLIENT_URL` | Exact trusted browser origin when cross-origin access is required. |
| `TRUSTED_ORIGINS` | Optional comma-separated exact origins for approved campus deployments. |
| `COLLEGE_ID` | Tenant identifier used by the portal. |
| `PUBLISHER_URL` | Public or private application base URL for the scheduled job; cron service only. |

## Blockers before go-live

1. The actual package lockfiles are currently untracked user files. A clean Git checkout will not contain them until the repository owner decides to track them. CI and Docker use `npm install` to resolve from manifests in that state; reproducible locked installation is not established.
2. The earlier audit recorded MongoDB persistence, role isolation, imports, audit trails, directory summaries and scheduled publication passing against ephemeral loopback MongoDB 7.0.14 at `pict_placement_intelligence_test`. The latest rerun skipped this case because no test URI was configured; an in-memory MongoDB startup could not fetch/find a local binary. The committed workflow's MongoDB 8 service has no run result yet.
3. The Playwright suite passed locally against Chromium with public/admin screenshots and 196 checks at all 11 requested viewport sizes (360×800 through 1920×1080, including 480px and 1600px). The GitHub workflow has not run and produced no artifact link.
4. No official PICT 2028 roster, completeness declaration, published outcomes, compensation or drive timeline is available for reconciliation. Do not publish computed placement rates before source review and coverage sign-off.
5. Authentication, production origins, role scopes and support/contact ownership need deployment-owner review against the intended campus identity process.

## Safe database rollout

- Do not point deployment validation at the existing Atlas or development database.
- Provision a dedicated test database and a production database using the database operator's approved process. Use separate least-privilege credentials. Runtime requires only application CRUD on its database; it should not receive account administration privileges.
- Back up and verify a restorable snapshot before any production schema/index operation. Define retention and restore ownership with the database operator.
- The new stage-event collection is additive and contains no migrated student data. No live migration was run. Index creation/verification remains an explicit operator rollout step; review index impact and execute during a maintenance window against a backed-up target.
- Never run destructive integration cleanup against anything except the exact loopback `pict_placement_intelligence_test` database. The test suite does not call `dropDatabase`.
- Roll back the container to the previous image if health or data checks fail. No automated Atlas reset, cluster mutation or startup migration is configured.

## Release gates

1. Owner decides how the three current untracked lockfiles enter version control.
2. A clean checkout passes CI, including MongoDB 8 persistence and Playwright runs at the nine sizes documented in the parity matrix.
3. Review captured screenshots and audit every remaining partial matrix row against reference evidence.
4. Complete security review of origin policy, cookie settings, secret rotation, role permissions and production error/log handling.
5. Validate backups and restore drill; configure provider secrets; run a staging deployment with synthetic records only.
6. Reconcile source data, keep all 93 named selection records out until explicitly approved, and obtain an official branch roster before enabling branch rates.
7. Obtain deployment owner authorization before production rollout. No production go-live is claimed here.
