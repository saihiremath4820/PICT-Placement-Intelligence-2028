# Admin Workspace Acceptance Matrix

Branch: `feature/placed27-ui-full-rebuild`
Audit date: 2 November 2026

The admin workspace is mounted at `/admin/*`. Every section below is available through a direct deep link and the shared tab navigation. Synthetic fixtures were used for browser verification; no Atlas or development database was modified.

| Screen / action | Entry point | API | Rendering | Navigation | Responsive | Result |
|---|---|---|---|---|---|---|
| Overview dashboard and attention links | `/admin`, Overview tab | `GET /admin/companies`, `/drives`, `/selections/review`, `/submissions`, `/audit`, `/coverage`, `/roster/summary` | Empty and populated-safe states | Quick actions and attention links route to the corresponding section | Tested in existing 11-viewport suite | PASS |
| Companies list/create/edit/archive | Companies tab, Overview → Add a company | `GET/POST/PATCH /admin/companies`, `POST /admin/companies/:id/archive` | Validation and retry alert states are rendered | Direct `/admin/companies` and tab navigation | Existing responsive admin suite; action workflow not visually populated | NOT VERIFIED |
| Drives list/create/edit/archive | Drives tab, Overview → Create an internship drive | `GET/POST/PATCH /admin/drives`, `POST /admin/drives/:id/archive` | Company relationship and eligibility form fields render | Direct `/admin/drives` and tab navigation | Existing responsive admin suite; action workflow not visually populated | NOT VERIFIED |
| Internship selection review | Selections tab, Overview → selections | `GET /admin/selections/review`, `PATCH /admin/selections/:id/approval` | Missing company/drive/student/branch fields render as pending or not specified; approval controls are disabled until official roster match | Direct `/admin/selections` works | Browser-tested at representative admin viewport; broader responsive suite covers workspace | PASS |
| Roster & Coverage | Roster tab | `GET/PUT /admin/coverage`, `GET /admin/roster/summary` | Empty roster, branch coverage, validation and save states render | Review selections and roster import buttons navigate correctly | Existing responsive admin suite | PASS |
| Review selections from Roster & Coverage | Roster → Review selections | Same selection review APIs | Selection review queue renders without blank screen | Navigates to `/admin/selections` and activates the tab | Browser-tested | PASS |
| Imports preview/confirm | Imports tab, Overview → Preview an import | `POST /admin/imports/preview`, `POST /admin/imports/confirm` | CSV/JSON parse, errors, duplicates, preview and explicit confirmation | Direct `/admin/imports` | Quoted CSV workflow tested; responsive shell covered | PASS |
| Placement updates | Updates tab, Overview → Write a placement update | `GET/POST/PATCH /admin/updates/:id` | Draft, schedule, publish and archive controls render with retry/error state | Direct `/admin/updates` | Scheduled update workflow tested; responsive shell covered | PASS |
| Feedback/correction review | Review tab, Overview → Review submissions | `GET /admin/submissions`, `PATCH /admin/submissions/:id` | Empty, pending and reviewed states render | Direct `/admin/review` | Responsive shell covered | NOT VERIFIED |
| Candidate progress | Progress tab | `GET/POST/PATCH /admin/stage-events/:id` | Form and empty list render | Direct `/admin/progress` | Responsive shell covered | NOT VERIFIED |
| Later-stage offers | Offers tab | `GET/POST/PATCH /admin/offers/:id`, `PATCH /admin/offers/:id/approval` | Offer and compensation fields render; optional student links remain safe | Direct `/admin/offers` | Responsive shell covered | NOT VERIFIED |
| Audit history | Audit tab | `GET /admin/audit` | Empty and filtered audit states render | Direct `/admin/audit` | Responsive shell covered | NOT VERIFIED |
| Admin authentication and role gate | `/admin/*` through `Protected` | `GET /auth/me` | Loading, unauthenticated redirect and role denial are handled by the existing auth gate | Refresh/deep link supported | Existing auth tests | PASS |
| Shared runtime error boundary | Any admin section | N/A | Runtime exceptions show a retryable error panel instead of a blank page | Reload action available | Responsive shell covered | PASS |

## Root causes fixed

1. Selection and offer records are allowed to have missing optional relationships and fields. The shared `labelFor` formatter called `.replace()` on `undefined`, throwing during render. It is now null-safe and displays “Not specified”.
2. Roster review used local tab state only. Deep links and refreshes could reopen the overview, making the review action appear broken. Admin tabs now map to `/admin/<section>` URLs, and Roster → Review selections navigates to `/admin/selections`.
3. A shared admin error boundary now renders a retryable error state for any unexpected render exception.

## Browser evidence

- `npm --prefix client run test:e2e -- e2e/admin-workspace.spec.js --workers=1 --reporter=line`: **3 passed**.
- Existing responsive admin suite: **196 checks passed** in the final serial run across 11 viewport sizes.
- Synthetic fixtures included empty collections and a selection with missing optional fields. No real selection records were imported or modified.

## Not verified / blocked

- Company, drive, offer, progress, feedback and audit mutation workflows were not rerun against isolated MongoDB in this audit because `PICT_TEST_MONGO_URI` is not configured and no local Mongo service is available.
- Populated screenshots for every admin action and full 360/390/430/768/1024/1280/1440/1920 action-by-action review remain manual follow-ups; the existing responsive suite verifies shell rendering and overflow.
- Authorization behavior remains covered by the existing server/auth tests; no authentication implementation was changed.
