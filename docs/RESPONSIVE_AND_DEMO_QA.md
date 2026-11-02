# Responsive and synthetic demo QA

## Browser acceptance sizes

The Playwright suite runs 14 public routes and the admin workspace at 360×800, 390×844, 430×932, 480×932, 768×1024, 820×1180, 1024×768, 1280×800, 1440×900, 1600×900 and 1920×1080. Run it with:

```powershell
npm --prefix client run test:e2e -- --workers=2
```

Screenshots are written under `client/test-results/screens/`. The suite uses controlled synthetic API responses and verifies route render, horizontal overflow, page errors, computed heading/body readability, filter widths, small-screen keyboard menu activation, directory search/sort URL state, quoted-CSV preview and scheduled-update time conversion. It does not verify populated database views, chart tooltips, recap playback or pixel-level capture parity. Use the manual checklist in `PLACED27_UI_PARITY_MATRIX.md` for those remaining checks.

## Isolated demo database

The demo tooling accepts only loopback MongoDB and the exact database `pict_placement_intelligence_demo`, tenant `PICT-DEMO-LOCAL`, and explicit `PICT_DEMO_MODE=true`. It does not load `.env`. Never point it at Atlas or another application database.

1. Start a local MongoDB service bound to `127.0.0.1` with database `pict_placement_intelligence_demo` available. Keep the demo database separate from development and test databases.
2. In a PowerShell process used only for the demo API, set process-scoped values: `PICT_DEMO_MODE=true`, `COLLEGE_ID=PICT-DEMO-LOCAL`, `MONGO_URI=mongodb://127.0.0.1:27017/pict_placement_intelligence_demo`, and a newly generated local-only `JWT_SECRET`. Start the API with `npm --prefix server start`. Demo mode intentionally bypasses dotenv and rejects a non-loopback or differently named database.
3. In a second PowerShell process, set `PICT_DEMO_MODE=true`, `COLLEGE_ID=PICT-DEMO-LOCAL` and `PICT_DEMO_MONGO_URI` to that same exact local URI. Run `node server/scripts/demoData.js seed` to preview the operation. It writes nothing until rerun with `--confirm`.
4. Create an admin only in the isolated demo tenant with `node server/scripts/demoData.js create-admin`; provide a synthetic name and demo-only credentials through process-scoped `PICT_DEMO_ADMIN_NAME`, `PICT_DEMO_ADMIN_EMAIL` and `PICT_DEMO_ADMIN_PASSWORD` values. Never reuse a real account or password.
5. Run the client with `VITE_DEMO_MODE=true` (PowerShell: `$env:VITE_DEMO_MODE='true'`) so the persistent synthetic-data banner is visible. Do not publish the demo instance as production.
6. Before cleanup, run `node server/scripts/demoData.js cleanup` for a count-only preview. Add `--confirm` only to delete records marked `dataOrigin=synthetic_demo` in the reserved demo tenant. Cleanup never deletes unmarked rows.

The seed contains invented companies, synthetic learner labels, synthetic drive and selection examples and workflow records. It does not contain actual student information or import the 93 prepared named selections. No seed or cleanup was run as part of this audit because a local MongoDB service/binary was unavailable. The demo commands and connection guard therefore remain documented but not exercised end to end here.

## Academic period rule

For batch 2028, derive period from the actual drive start date in `shared/academicCalendar.json` using Asia/Kolkata: before 12 June 2026 is second year; 12 June 2026 onward is third year. Missing or invalid dates are unassigned. Boundary behavior is covered by server unit tests. Keep raw dates and their source; never infer a date or branch from a message group or import timestamp.
