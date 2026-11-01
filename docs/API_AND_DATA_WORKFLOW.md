# API and data workflow (starter)

All application endpoints use the college-scoped signed-in session unless stated otherwise. Admin/TPO users can inspect pending records for review. Students only see campus-visible records after publication approval.

## Health and authentication

- `GET /api/health` — API health check.
- `POST /api/auth/login` — `{ email, password, collegeId }`; creates an HTTP-only session cookie.
- `POST /api/auth/logout` — clears the session.
- `GET /api/auth/me` — returns the current user.

## Selection directory

- `GET /api/selections?company=&branch=&driveId=&search=&page=&limit=` — paginated campus selection records. Use `branch=unverified` for records not matched to the official roster.
- `GET /api/selections/companies` — company filter options.
- `GET /api/selections/branches` — branches verified against the roster.

## Analytics

- `GET /api/analytics/summary` — total selection records, companies, drive cohorts, verified branch counts and unverified count.
- `GET /api/analytics/companies` — company-wise selection and drive cohort counts.

## Admin / TPO

- `GET /api/admin/selections/review` — admin/TPO review queue.
- `POST /api/admin/selections/import` — JSON body `{ "records": [...] }`; insert-only import (existing record IDs are not overwritten).
- `POST /api/admin/roster/import` — JSON body `{ "csv": "..." }`; imports the official roster CSV.
- `PATCH /api/admin/selections/:id/approval` — body `{ publicationApprovalStatus, visibility }` to record publication approval.

## Import order

1. Configure `server/.env` and create an administrator.
2. Import the source-extracted named selections using `npm --prefix server run import-selections -- path/to/PICT_2028_Named_Selections_Import_v1.1.json`.
3. Obtain the official PICT batch-2028 student masterlist with `fullName,rollNumber,branch,batch` columns.
4. Sign in as admin/TPO, open **Admin tools**, import the official roster CSV, and run roster matching. The matching endpoint can also be called directly.
5. Review ambiguous/no-match cases. Do not guess a branch from the source group's name.
6. Review per-record visibility and publication approval before publishing names to the campus workspace.

The source group is retained only as provenance. It is explicitly marked non-branch-specific. The current matching algorithm uses exact normalized names; it does not use fuzzy matching to silently guess identity.
