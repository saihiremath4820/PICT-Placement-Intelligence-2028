# PICT 2028 catalog import and source repair audit

Status: source-backed catalog import and provenance repair completed in the intended Atlas database. All imported catalog rows remain unpublished and pending review.

## Source package and integrity

The package archive and referenced original export were located locally. The eight required staging files were kept in the Git-ignored `private-import-staging/` directory; neither the archive nor the raw export is included in the repository.

The original chat export SHA-256 matches `manifest.json`: `dd028edd56b9cef32daf4d59c75a26ec52188025ce341094ca0d070fba5abeb7`.

Required staged files:

- `manifest.json`
- `VALIDATION_SUMMARY.json`
- `PICT_2028_Catalog_Import_Staging_v1.1.json`
- `PICT_2028_Company_Staging_v1.1.json`
- `PICT_2028_Detailed_Internship_Drives_v1.1.json`
- `PICT_2028_Selection_Only_Cohorts_v1.1.json`
- `PICT_2028_Selection_Source_Metadata_Patch_v1.1.json`
- `PICT_2028_Selection_Source_Audit_v1.1.csv`

The package validation summary records 11 companies/organisers, 8 detailed internship drives, 4 selection-only cohorts, and 93 unique metadata patches covering all referenced drive IDs. The detailed-drive file held 12 rows; the four `selection_only` entries were filtered and cross-checked against the separate cohort file.

## Backup and database counts

The target database was verified in process as `pict_placement_intelligence_2028`; its connection URI was never printed. Before writes, a private EJSON backup was verified at `data/private/atlas-backups/pict-placement-intelligence-2028-20261102T130903Z`. The backup contains all 11 collections. Every file was checked against its SHA-256, each EJSON line parsed successfully, and readable counts matched the manifest. Backup manifest SHA-256: `394d0e31362e34952012e5538d8f7b0f9b1202b8563d740a963d66faa52d3e81`.

| Collection | Before | After |
| --- | ---: | ---: |
| Companies | 0 | 11 |
| Drives | 0 | 12 |
| Selection records | 93 | 93 |
| Audit logs | 2 | 6 |

All 11 companies are `pending_review` with publication approval pending. All 12 drives/cohorts are `pending_review` and `published: false`. Past application deadlines remain closed. Missing drive dates remain unassigned for derived academic period; notice-posting-based source periods carry a review caveat. Source values such as unspecified stipend periods, unpaid status, later-to-be-shared criteria, and missing duration/date values are retained without guesses.

## Application preview and confirmed operations

Each operation used the authenticated, tenant-scoped `/api/admin/source-imports/preview` and `/confirm` routes. Each confirmation required the verified backup reference and a clean fresh preview.

| Operation | Requested | New / matched | Filtered | Conflicts / missing / invalid | Confirmed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Companies | 11 | 11 new | 0 | 0 | 11 inserted |
| Detailed drives | 12 | 8 new | 4 selection-only | 0 | 8 inserted |
| Selection-only cohorts | 4 | 4 new | 0 | 0 | 4 inserted |
| Existing selection provenance | 93 | 93 matched | n/a | 0 missing, duplicate, or invalid | 93 updated |

The provenance preview found 0 already-correct rows and 93 rows to modify. It performed 0 inserts and 0 upserts. Before and after the patch, a digest over selection identity, roster/student IDs, roll number, branch, company, drive, drive/outcome fields, visibility, and publication approval matched. Selection records stayed campus-restricted and publication-pending; no names were approved or published. The restriction text is recorded for TPO review only and does not create a global recruiting restriction.

## UI fixes

- At desktop widths the 11 primary navigation links stay visible, route selection preserves the row, the current route receives active styling, and the duplicate hamburger is hidden. Tablet navigation remains a horizontally scrollable row; the keyboard-accessible drawer is limited to small mobile widths.
- The separate bell is labelled "Latest placement updates", reads published placement updates, reports the empty state as "No new placement updates yet.", and closes with Escape or an outside click. It does not show a fabricated unread count.
- The recap panel uses a lime/dark-green inline-flex CTA with explicit no-underline link states. Feedback and correction links use the same theme and retain their destinations.
- Legacy malformed separators in analytics copy were replaced with readable punctuation, duplicate helper text was removed, and unknown source values remain explicitly unknown.

## Verification and screenshots

- Server syntax check: passed (`npm run check:server`).
- Server unit/API/auth/import tests: passed. The isolated Mongo persistence suite was skipped because `PICT_TEST_MONGO_URI` is not configured; Atlas was not used as a test database.
- Client production build: passed (`npm run build`).
- Playwright responsive suite: final full run after the two-row desktop header and recap fixes passed 201/201 across 11 viewport sizes, including the full page set. A separate focused run passed 9/9 navigation/mobile drawer/CTA interaction tests. Screenshots at all 5 requested sizes were regenerated.
- Playwright fixtures intercept public/admin API data and contain synthetic values only. No actual selection records or student names appear in screenshots.
- A live read-only public endpoint check after import returned no published companies, drives, selections, or offers; the public analytics response contained no student-name, full-name, or roll-number fields.

Representative screenshots are saved under the ignored `client/test-results/screens/` directory:

- 390px: `phone-home.png`
- 768px: `small-tablet-home.png`
- 1024px: `compact-laptop-home.png`
- 1440px: `desktop-home.png`
- 1920px: `large-desktop-home.png`
