# Final implementation plan

## Scope and safeguards

Work stays on `feature/placed27-ui-full-rebuild`. Existing edits and the three untracked npm lockfiles are preserved; no reset, clean, stash, commit, merge, Atlas connection, `.env` read, or named-record import is permitted. Reference claims come only from the supplied JSON captures. Branch attribution remains tied to an official roster match.

## Work phases

1. **Capture parity audit** — map each supplied capture to visible components, data, controls, interactions, current implementation, and remaining gaps in `PLACED27_UI_PARITY_MATRIX.md`. Keep the duplicate companies captures distinct in the matrix and explain the shared URL.
2. **Domain and analytics** — finish offer provenance/relationships and only calculate selection stages from recorded evidence; add selection and compensation breakdowns with explicit missing/disclosed/zero semantics.
3. **Admin workflows and safeguards** — complete CRUD, publication and import-review flows with strict validation, role checks, idempotency and audit evidence. Keep public responses aggregate-only.
4. **Reference pages and responsive UI** — complete the recap and analytics interactions, make controls functional, lazy-load heavy pages/charts, and add automated viewport coverage where the environment supports it.
5. **Operational readiness** — remove process-local scheduling, add secured idempotent scheduled publishing, readiness/shutdown, production container/deployment guidance, safe CI and isolated Mongo integration coverage.
6. **Acceptance** — run builds, syntax/unit/API/permission/import checks, isolated MongoDB workflows and visual viewport checks if available; otherwise preserve exact blockers and a repeatable manual procedure. Reconcile every matrix row and record changed files and exact evidence in `IMPLEMENTATION_STATUS.md` and `DEPLOYMENT_READINESS.md`.

## Acceptance rules

- A route or empty state is not feature-completion evidence.
- No reference numbers or real student identities are copied into application data.
- Candidate progression metrics require explicit recorded events; drive stage definitions are not candidate funnel counts.
- Public metrics are aggregate-only and branch metrics require official roster verification.
- Mongo tests must target an isolated loopback `pict_placement_intelligence_test` database; no test may connect to Atlas or drop a non-test database.
- No deployment or live migration is performed as part of this task.

## Current acceptance limitations

- Production build, server syntax checks, unit/API/auth/import tests and the nine-size Chromium smoke suite were rerun; see `IMPLEMENTATION_STATUS.md` and `PLACED27_UI_PARITY_MATRIX.md` for exact evidence.
- The latest full test command skipped Mongo persistence because `PICT_TEST_MONGO_URI` was unset. This audit could not start a local Mongo process: no `mongod` or cached binary was available, and `mongodb-memory-server` startup remained silent for over 90 seconds under restricted networking. The prior isolated MongoDB 7.0.14 pass remains documented but was not reproduced this turn. No development or Atlas database was contacted.
- Synthetic demo seed/cleanup and populated-data visual workflows were not run because the local Mongo service was unavailable. The safe commands and manual browser procedure are in `RESPONSIVE_AND_DEMO_QA.md` and `PLACED27_UI_PARITY_MATRIX.md`.
- The existing npm lockfiles are untracked pre-existing user work and remain preserved. No commit, merge, reset, clean or stash was performed.
