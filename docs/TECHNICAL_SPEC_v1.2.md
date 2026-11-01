# PICT 2028 Placement Intelligence Portal
## Technical Specification — Version 1.2

**Status:** Draft for implementation planning; named-selection and cross-branch analytics requirements added  
**Reference analysed:** Placed ’27 public website  
**Evidence capture date:** 1 November 2026  
**Proposed stack:** React + Vite + Tailwind CSS; Node.js + Express; MongoDB + Mongoose

---

## 1. Purpose

Build a placement information and analytics portal for the PICT 2028 batch. The portal should make company opportunities, eligibility rules, placement updates and aggregated outcomes easy to find in one place.

Placed ’27 is used as a **product and UI reference**, not as a source of code or as the source of PICT 2028 placement data. The new portal must use independently collected PICT data, its own database and its own visual identity.

### Product goals

1. Give students a clear view of companies, drives, roles, deadlines and eligibility.
2. Give the placement team a controlled way to maintain drive information and publish updates.
3. Present reliable placement analytics across all PICT 2028 branches, by branch, company, offer type and compensation type.
4. Display company-wise selected-student names and selection history with controlled visibility and verification.
5. Publish aggregate analytics publicly; show named records only to authorised audiences or after approved publication.
6. Make the system usable on phones as well as desktops.

## 2. What the REA captures establish

The captures show the reference site's **visible page structure and accessible content**. They do not establish its underlying database schema, backend endpoints, authentication rules or complete interactive behaviour. Treat the following as observed UI requirements, not as claims about its internal implementation.

| Reference page | Observed purpose / elements | Proposed PICT 2028 equivalent |
|---|---|---|
| Homepage | Batch-level placement snapshot, latest company updates and featured company links | Dashboard |
| Companies | Company statistics, company directory, search, role/year/branch filters and sort control | Companies directory |
| Company profile | Company summary, drive status, role, eligibility, duration, compensation and dates | Company detail + drive detail |
| Selections / Offers | Unique placed-student counts, offer totals, PPO and new-hire breakdowns, company rankings and internship counts | Selections analytics |
| Branches | Branch tabs, placement rate, salary summaries and branch-specific comparisons | Branch analytics |
| Pay | Average/median package metrics, highest CTC and stipend, package plots and offer listings | Compensation analytics |
| Eligibility | Common and median CGPA cut-offs, branch openness and eligibility summaries | Eligibility insights |
| Timeline | Month-by-month drives, drive types, busiest month and result waiting time | Drive timeline |
| Updates | Dated new-drive, shortlist, placed, postponed and rescheduled notices | Placement updates feed |
| Recap | Aggregated placement and offer overview | Season recap |
| About | Methodology, definitions, data limitations, privacy and correction contact | Methodology & privacy |

### Useful UI details observed

- Companies directory: a `Search companies` field and controls labelled `Role`, `Year`, `Branch` and `Sort`.
- Company directory snapshot: 91 companies; 70 had offered internships (49 with a PPO path); 27 had hired full-time; 6 were shown as offering both. The page also displayed average full-time CTC of ₹14.88 LPA and median ₹10.5 LPA.
- Selections snapshot: 334 unique students placed out of 1,052; 278 with a full-time offer or PPO; 56 with a final-year internship and no full-time offer yet; 280 full-time offers; 101 PPOs; 179 new full-time hires.
- Compensation snapshot: average CTC across full-time and PPO ₹14.43 LPA (median ₹11 LPA); average full-time CTC ₹14.88 LPA (median ₹10.5 LPA); average PPO CTC ₹14.04 LPA (median ₹11 LPA); average monthly stipend ₹37.7K (median ₹30K). The page distinguished announced packages from drives without announced selections.
- Branch snapshot: placement-rate tabs were shown for CE 39%, IT 40%, ENTC 16%, ECE 26%, AIDS 42% and ALL 32%. Branch compensation selectors showed median and average figures separately.
- Timeline snapshot: 35 internship-year drives (2 SE and 33 TE), 79 final-year drives so far, busiest month July 2026 with 24 drives, and median wait for results of 20 days.
- Eligibility snapshot: most common CGPA cut-off 6.74, median cut-off 6.86, 37 of 103 drives stated with a CGPA cut-off, and 74 of 106 drives that stated branches were open to every branch.
- Example company drive: Tarana Wireless internship with PPO; Network Software Development Intern; ENTC/ECE; minimum CGPA 8; 10th and 12th marks 80% and above; six months; ₹50,000 stipend (period not stated); conditional PPO CTC ₹16.38 LPA; dates and restrictions shown separately.

**Important:** These are values visible on the 2026 reference snapshot. Do not use them as PICT 2028 data or preload them into the production database.


## 2.1 Additional source: TY E&TC 2028 WhatsApp group export

The user-provided file `WhatsApp Chat with TY E&TC 2028.txt` was reviewed separately from the Placed ’27 REA captures. It is the source for the initial PICT 2028 named-selection dataset. The group is a multi-branch batch communication source: its `TY E&TC 2028` title identifies the WhatsApp source/channel, **not the academic branch of every student mentioned in it**. Do not classify all names from this group as ENTC. This source is distinct from the 2026 Placed ’27 statistics above.

### Extracted named selections

- **93 named internship-selection records** were extracted and every extracted full name was matched against the original chat text.
- The records cover **7 companies** and **9 distinct selection/drive cohorts**. No normalized full name is duplicated within this extract; official student identity matching is still pending.

| Company | Named selections | Separate drive/cohort breakdown |
|---|---:|---|
| Siemens | 19 | April 2026: 3; Summer 2026: 16 |
| Barclays | 31 | Hack O Hire: 19; Summer Internship: 12 |
| Mastercard | 26 | Selection cohort: 26 |
| General Mills | 7 | July 2026 drive: 7 |
| BNY | 6 | Selection-only cohort: 6 |
| Bloomberg | 2 | August 2026 drive: 2 |
| BMC Helix | 2 | Selection-only cohort: 2 |
| **Total** | **93** | **9 cohorts** |

### Drive and record coverage in the chat

The prior structured extraction contains 13 tracked records across 11 organisations: 8 detailed internship-drive notices, 4 selection-only cohorts and 1 hackathon. Selection-only cohorts are Barclays through Hack O Hire, BNY, Mastercard and BMC Helix; the export does not include their original drive specifications. Dell Futureminds is a hackathon, not an internship. No selected-student name list appears in this export for Finarkein, TUF, Dell Futureminds or Cognisphere; that means no names were found in this source, not that the organisations had no selections.

### Additional source rules to preserve

- Siemens April 2026 and Siemens Summer 2026 are separate drives and must remain separate company-page groups.
- Barclays through Hack O Hire and Barclays Summer Internship are separate selection cohorts and must remain separate.
- The source selection announcements state restrictions on further recruitment processes or further internship drives for the 93 listed names. Preserve the exact restriction scope and source wording per cohort. Do not implement a global block on all future applications based only on this historical notice; TPO confirmation is required before enforcement.
- The Cognisphere drive notice says students who secure that internship may still sit for further internship drives. No Cognisphere selected names are present in the export.
- The TUF drive notice says selected students cannot appear for further internship drives. No TUF selected names are present in the export.
- The WhatsApp export provides full names and announcement dates, but not official student IDs, roll numbers or verified branches for the 93 named records. The group contains students from multiple branches; its title must never be used as a branch value. Those identity fields and branch attribution must remain unassigned until each name is matched with the official student masterlist.

**Companion import files:** `PICT_2028_Named_Selections_Import_v1.json` and `.csv`. These are source-extracted staging files, not production-ready verified student records. They default to campus-only visibility pending official-roster matching and publication approval. Sender phone numbers, administrator contact numbers and unrelated group membership messages are excluded.

## 3. Scope

### MVP — required

- Public dashboard with approved aggregate statistics.
- Companies directory with search, filters and sorting.
- Company profile pages and their placement/internship drives.
- Drive details: role, type, eligibility, duration, compensation and important dates.
- Placement updates and a chronological timeline.
- Selections, branch and compensation analytics.
- Company-wise named selected-student lists and a searchable named-selection directory, subject to verification and visibility rules.
- Import and review of the 93 source-extracted PICT 2028 named selection records.
- Cross-branch student selection tracking and branch-wise comparison after official roster matching.
- Eligibility insights and methodology/privacy page.
- Admin login and admin dashboard.
- Admin management for companies, drives, eligibility, compensation, announcements and result records.
- CSV import with validation and a preview before committing records.
- Audit history for important admin changes.

### Later phase — optional

- Student login and personal eligible-drive view.
- Student applications and application-status tracking.
- Faculty/department coordinator access with limited permissions.
- Email or in-app reminders for deadlines and shortlist announcements.
- Exportable reports and scheduled analytics snapshots.

### Out of scope for the first release

- Public display of student names before institutional approval and the applicable student publication/consent check.
- Public display of roll numbers, phone numbers, email addresses, marksheets or individual offer letters.
- Scraping or copying Placed ’27's private data or source code.
- Automated prediction of student placement outcomes.
- Company-side recruiter accounts unless the placement team explicitly requests them.

## 4. User roles and permissions

| Role | Permissions |
|---|---|
| Public visitor | View published companies, drives, updates and aggregate analytics. May see student names only when the specific record is approved for public publication. |
| Authenticated campus user | View named selection lists marked `campus` or `public`; cannot view private identity or academic data. |
| Student | View own profile, eligibility, applications and personal selection history. Cannot view another student's private record. |
| Placement admin / TPO | Create, edit, publish and archive companies/drives; manage eligibility and compensation; import results; update selection stages; publish updates; view audit logs. |
| Faculty coordinator (later phase) | View and update only assigned drives or branch records, subject to TPO approval. |

The public UI must show aggregate counts by default. A named student-level list is visible only when the current viewer is authorised for that record; public analytics remain aggregate-only unless a specific name has been approved for public publication.

## 5. Information architecture and routes

### Public and campus routes

| Route | Page |
|---|---|
| `/` | Dashboard |
| `/companies` | Company directory |
| `/companies/:slug` | Company profile and its drives |
| `/drives/:driveId` | Full drive detail |
| `/selections` | Placement and offer analytics plus approved named-selection summaries |
| `/selected-students` | Searchable named selection directory (campus-authenticated by default) |
| `/branches` | Branch-wise placement analytics |
| `/pay` | CTC and stipend analytics |
| `/eligibility` | Eligibility insights |
| `/timeline` | Drive timeline |
| `/updates` | Announcements and placement updates |
| `/recap` | Placement season recap |
| `/about` | Methodology, definitions and privacy |

### Admin routes

| Route | Page |
|---|---|
| `/admin/login` | Admin authentication |
| `/admin` | Admin overview |
| `/admin/companies` | Company management |
| `/admin/drives` | Drive management |
| `/admin/applications` | Applicant and stage management (if applications are in scope) |
| `/admin/offers` | Offer/result management |
| `/admin/selections` | Named selection record review, import, matching and visibility approval |
| `/admin/announcements` | Updates and timeline management |
| `/admin/imports` | CSV import and validation results |
| `/admin/audit-log` | Change history |

## 6. Core workflows

### A. Publish a company and drive

1. Admin creates or selects a company.
2. Admin creates a drive and chooses its type: internship, internship with PPO, or full-time.
3. Admin enters roles, eligible branches, CGPA/marks/backlog rules, dates, duration and compensation.
4. The drive remains a draft until reviewed.
5. Admin publishes it. It then appears on the company profile, relevant public listings, timeline and updates feed.

### B. Import and verify named selection records

1. Admin uploads the staging CSV/JSON generated from the approved source chat export.
2. The system validates company and drive references, dates, duplicate records and the required selection fields.
3. Each `studentName` is matched against the official student masterlist. Exact name matches can be suggested, but ambiguous matches require manual confirmation; do not match on name alone when more than one student is possible.
4. Until matched, retain the source name as `studentNameSnapshot`; keep `studentId`, `rollNumber`, `branchId` and branch snapshots empty. Set `branchAttributionStatus` to `pending_official_student_master_match`. Do not derive a branch from `sourceGroup` (for example, do not assign ENTC just because the source group is named `TY E&TC 2028`).
5. Admin reviews the original announcement reference, selection date and further-drive restriction text, then marks the record verified.
6. Admin sets visibility per record or batch: `private`, `campus` or `public`. The default import visibility is `campus` pending publication approval.
7. Approved records appear under the matching company and drive; the same selection cohort must not be merged with a later or earlier drive from the same company.

### C. Record selection results

1. Admin imports or enters shortlist and final-result data.
2. Data is validated against students and the relevant drive.
3. Each student's stage history is recorded without overwriting earlier stages.
4. A final offer is recorded separately from the application status.
5. Approved aggregates are recalculated and published.

### D. Student views a drive

1. Student opens a company or drive page.
2. Student sees role, drive type, eligibility, compensation, duration and deadline.
3. In a later authenticated phase, the system compares the student's saved academic profile with the eligibility rules and displays eligible / not eligible / needs review.
4. If applications are enabled, the student can apply and see only their own application status.

### E. Import data

1. Admin uploads a CSV using a documented template.
2. System validates required columns, formats, duplicate keys and referenced companies/drives/students.
3. Admin sees row-level errors and a preview of additions/updates.
4. Admin confirms the import.
5. System commits valid rows and records who imported the file and when.

## 7. Data model — MongoDB collections

Use MongoDB ObjectIds for relationships. Store source and verification information for placement figures. Prefer normalized records over embedding every offer and selection inside a company document.

### `users`

- `email` (normalised, unique)
- `passwordHash`
- `role` (`admin`, `student`, `faculty`, `campus_viewer`)
- `isActive`
- `lastLoginAt`, `createdAt`, `updatedAt`

### `cohorts`

- `label` (for example, `PICT 2028`)
- `graduationYear`
- `institutionName`
- `isActive`

### `branches`

- `code` (for example, `ENTC`)
- `name`
- `departmentName`
- `isActive`

### `students` — private

- `userId` (optional until student login is introduced)
- `rollNumber` (unique within cohort)
- `fullName`
- `branchId`, `cohortId`

The branch on a student record must come from the official student masterlist, not from the WhatsApp group, the source filename or the source uploader. The 2028 portal covers every branch represented in the official cohort roster.
- `cgpa`, `tenthPercentage`, `twelfthPercentage`
- `activeBacklogs`, `yearDowns` (only if the placement cell confirms these fields are necessary)
- `createdAt`, `updatedAt`

Do not expose this collection from public API endpoints. Restrict academic and identity data to authorised placement staff and the student concerned. The 93 WhatsApp-extracted names are not yet linked to this collection; do not infer their roll numbers or branches from the group title.

### `selectionRecords` — named selection history

Use a separate collection for announced selections. A WhatsApp message announcing an internship selection is not automatically proof of a completed internship, an accepted full-time offer or a PPO.

- `studentId` (nullable until matched to the official student masterlist)
- `studentNameSnapshot` (exact full name as written in the source announcement)
- `branchIdAtSelection` and `branchCodeSnapshot` (nullable; populated from the official roster only after a confirmed student match; retain for historical reporting)
- `branchAttributionStatus`: `pending_official_student_master_match`, `matched`, `manual_review_required`, `not_found`, `corrected`
- `sourceGroup` / `sourceChannel` (provenance only; never treated as branch evidence)
- `companyId`, `driveId` (drive link may be to a `selection_only` record when the original drive notice is absent)
- `selectionType`: `internship`, `ppo`, `new_full_time_hire`, `hackathon`
- `selectionStatus`: `selected_announced`, `shortlisted`, `offer_accepted`, `completed`, `withdrawn`, `corrected`
- `selectionAnnouncedAt`, `selectionBatchReference`, `sourceReference`, `sourceFileId`
- `furtherDriveEligibility`: `restricted`, `allowed`, `not_stated`, `unknown`
- `restrictionScope`: `further_internship_drives`, `further_recruitment_processes`, `specific_drive_only`, `not_stated`
- `restrictionSourceText` (the exact rule stated in the announcement; never replace it with a generic rule)
- `verificationStatus`: `source_extracted`, `roster_matched`, `tpo_verified`, `correction_pending`, `rejected`
- `visibility`: `private`, `campus`, `public`
- `publicationApprovedBy`, `publicationApprovedAt`, `createdBy`, `updatedBy`
- timestamps

Keep the raw source name even after roster matching so a reviewer can audit spelling. Use `studentId` as the identity key after matching; do not merge two records solely because their names look alike. A student may have multiple selection records across distinct drives. Branch attribution is established only by the matched official student record. Unmatched names remain in a `Branch not verified` bucket and are excluded from branch-wise rates and counts until resolved.

### `companies`

- `name`, `slug` (unique), `logoUrl`
- `industry`, `description`, `websiteUrl`
- `isPublished`, `createdBy`, `updatedBy`
- timestamps

### `drives`

- `companyId`, `cohortId`
- `title`, `roles[]`
- `driveType`: `internship`, `internship_ppo`, `full_time`, `other`
- `recordKind`: `internship_drive`, `selection_only`, `hackathon` (keep separate from the drive type)
- `status`: `draft`, `scheduled`, `open`, `in_progress`, `shortlisting`, `completed`, `postponed`, `cancelled`
- `eligibleBranchIds[]`
- `eligibilityRules`: `minCgpa`, `minTenthPercentage`, `minTwelfthPercentage`, `maxActiveBacklogs`, `requiresNoYearDown`, `otherRulesText`
- `durationMonths`
- `announcedAt`, `registrationDeadline`, `testDate`, `interviewDates[]`, `resultDate`
- `furtherDriveEligibilityRule`: `restricted`, `allowed`, `not_stated`, `unknown`, plus source wording and scope
- `description`, `isPublished`, `createdBy`, `updatedBy`
- timestamps

Eligibility fields should allow `null` / “not disclosed”. Do not interpret missing criteria as unrestricted eligibility.

### `compensation`

- `driveId`, `companyId`
- `compensationType`: `internship_stipend`, `full_time_ctc`, `ppo_ctc`
- `amountInr` (integer amount in rupees)
- `frequency`: `monthly`, `annual`, `one_time`, `not_stated`
- `isConditional` (for example, PPO package is conditional)
- `isAdvertised` / `isConfirmed`
- `notes`, `sourceReference`, `verifiedBy`, `verifiedAt`

Keep the advertised package separate from an individual student's final accepted offer. Never assume a stipend is monthly when the period is not stated.

### `applications` (only if student applications are enabled)

- `studentId`, `driveId`
- `appliedAt`
- `eligibilitySnapshot` (criteria used when applying)
- `status`: `applied`, `under_review`, `shortlisted`, `test`, `interview`, `selected`, `waitlisted`, `rejected`, `withdrawn`
- `stageHistory[]`: stage, date, updatedBy, note
- unique index on `(studentId, driveId)`

### `offers`

- `studentId`, `driveId`, `companyId`
- `offerType`: `internship`, `ppo`, `new_full_time_hire`
- `status`: `offered`, `accepted`, `declined`, `withdrawn`, `superseded`
- `compensationId` or a controlled final-offer snapshot
- `offeredAt`, `acceptedAt`, `createdBy`

A student may have more than one offer. Do not force one offer per student. This collection is necessary to distinguish unique placed students from total offers.

### `announcements`

- `driveId` (optional for general updates)
- `type`: `new_drive`, `shortlist`, `placed`, `postponed`, `rescheduled`, `result`, `general`
- `title`, `body`, `eventAt`, `publishedAt`
- `visibility`: `public_aggregate`, `authenticated_students`, `admin_only`
- `isPublished`, `createdBy`

### `imports` and `auditLogs`

- Import record: file name, entity type, uploader, time, row counts, validation errors, commit status.
- Audit log: actor, action, entity type/id, before/after summary, timestamp.

### Analytics storage

Calculate statistics from `students`, `drives`, `applications` and `offers`. A cached aggregate or scheduled snapshot may be added for performance, but it must be reproducible from the source records. Do not manually edit derived totals.

## 8. Metric definitions and calculation rules

These definitions must be documented in the About page and used consistently across dashboard, branch, company and recap pages.

- **Unique students placed:** distinct students with at least one qualifying final offer in the selected cohort and reporting period.
- **Total offers:** count of qualifying offer records. This can be greater than unique students placed.
- **Full-time / PPO students:** distinct students with at least one final full-time or PPO offer.
- **Internship-only students:** distinct students with a final-year internship and no qualifying full-time/PPO offer at the snapshot date.
- **PPO count:** number of PPO offer records, not the number of students who ever interned.
- **New full-time hires:** number of full-time offers not arising from an internship conversion.
- **Named selection records:** count of individual source-verified selection announcements. A student selected in two different drives has two selection records.
- **Unique selected students:** distinct official `studentId` values in the selected cohort. Before the official student masterlist is matched, report the number of named source records separately; do not claim the count is a verified unique-student count.
- **Company-wise selected names:** show only records whose visibility permits the current viewer (`public` for public visitors; `campus` or `public` for authenticated campus users).
- **Branch placement rate:** distinct placed students in that branch divided by the eligible cohort size for that branch. Show numerator and denominator with the percentage.
- **Branch selection count:** distinct officially matched students with a selection record attributed to that branch, reported separately from selection-record totals (one student may have multiple records).
- **Cross-branch view:** calculate branch results across the entire PICT 2028 roster; do not restrict analytics to the branch suggested by a source group's name. Exclude unmatched branch records from branch-specific numerators and disclose the unmatched count.
- **Average and median CTC:** calculate only from disclosed, confirmed full-time/PPO package values included by the stated metric definition. Display the number of drives/offers in the calculation.
- **Monthly stipend:** include only stipend records whose pay frequency is explicitly monthly. Keep unknown or non-monthly periods separate.
- **Eligibility distributions:** use only drives with an explicitly stated value. Show the denominator, e.g. “37 of 103 drives with a stated CGPA cut-off”.

Every metric should show its cohort, reporting date, unit and denominator where relevant. Unknown values should display as “Not disclosed”, not zero.

## 9. API outline

Base path: `/api/v1`

### Public read endpoints

- `GET /public/dashboard`
- `GET /public/companies?search=&role=&year=&branch=&sort=&page=`
- `GET /public/companies/:slug`
- `GET /public/companies/:slug/selections` (returns only `public` approved names)
- `GET /public/drives?companyId=&branch=&type=&status=`
- `GET /public/drives/:driveId`
- `GET /public/selections/summary` (aggregate-only)
- `GET /campus/selections?search=&companyId=&driveId=&branchId=&dateFrom=&dateTo=` (authenticated campus access; filters by visibility and verified official branch)
- `GET /public/selected-students?search=&companyId=&driveId=&branchId=&page=` (approved public names only; branch filter applies only to verified records)
- `GET /public/branches`
- `GET /public/branches/:branchCode/analytics`
- `GET /public/pay/summary`
- `GET /public/eligibility/summary`
- `GET /public/timeline?month=&year=`
- `GET /public/updates?page=`
- `GET /public/recap`

### Authentication

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`

### Admin endpoints

- CRUD: `/admin/companies`, `/admin/drives`, `/admin/compensation`, `/admin/announcements`, `/admin/selections`
- `POST /admin/selections/import/preview`
- `POST /admin/selections/import/:importId/commit`
- `PATCH /admin/selections/:selectionId/verification`
- `PATCH /admin/selections/:selectionId/visibility`
- `POST /admin/imports/preview`
- `POST /admin/imports/:importId/commit`
- `GET /admin/imports/:importId`
- `GET /admin/audit-logs`
- Application/offer stage updates under `/admin/applications` and `/admin/offers`.

### Student endpoints — later phase

- `GET /student/me`
- `GET /student/eligible-drives`
- `GET /student/applications`
- `POST /student/drives/:driveId/apply`
- `GET /student/applications/:applicationId`
- `GET /student/me/selections` (own verified selection history only)

All endpoints must validate IDs, query parameters and payloads. Public endpoints must return aggregate-safe fields only.

## 10. Frontend structure

### Shared layout

- Responsive top navigation with a clear active state.
- Consistent page width, typography, spacing and colour tokens.
- Breadcrumbs on company and drive detail pages.
- Loading, empty, error and stale-data states.
- Accessible controls with labels and keyboard support.

### Reusable components

- `MetricCard`
- `CompanyCard`
- `CompanySelectionPanel`
- `SelectedStudentsList`
- `SelectionVisibilityBadge`
- `StudentNameSearch`
- `CompanyLogo`
- `DriveCard`
- `DriveStatusBadge`
- `EligibilitySummary`
- `CompensationTable`
- `BranchSelector`
- `FilterBar`
- `SearchInput`
- `DataTable`
- `TimelineEvent`
- `UpdateCard`
- `ChartCard`
- `DataFreshnessLabel`

### Interaction rules

- Company directory filters must combine correctly and preserve state in URL query parameters.
- Branch selection must update every metric and chart on the branch page. The branch selector must include all branches in the official PICT 2028 roster, not just ENTC.
- Cross-branch selection analytics must be calculated from the official student-to-branch mapping; never infer branch from the WhatsApp source group.
- Show unmatched names in a clearly labelled `Branch not verified` state; do not silently count them under ENTC or any other branch.
- A company card must open the corresponding company profile.
- A drive card must open a drive detail view.
- A company profile must show a `Selected students` section grouped by drive, with selection-announcement date and verification/visibility state.
- The named-selection directory must support search by student name, company and drive, plus a branch filter across all official PICT 2028 branches. The filter must use the branch linked to the student's matched official roster record; unmatched records remain separately identifiable as `Branch not verified`.
- Do not display a roll number, email, phone number, CGPA or other academic data in the selection list.
- Do not use fake controls. Every visible search, filter, tab, sort control and button must work or be clearly marked as unavailable.
- Charts must have a text/table alternative and readable labels.

## 11. Recommended technology

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| Server-state fetching/cache | TanStack Query |
| Forms and validation | React Hook Form + Zod |
| Charts | Recharts |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| Authentication | Existing JWT/auth implementation if integrating with CampusHive; otherwise secure HttpOnly cookie sessions with refresh flow |
| Testing | Vitest + React Testing Library; Supertest for API; Playwright for end-to-end flows |

**Codebase recommendation:** If CampusHive is still the main placement platform, implement this as a separate `Placement Insights` module using its existing authentication and shared student/drive data where appropriate. Do not rewrite working authentication just to add the analytics site. Keep the public read-only experience separate from student/admin permissions. If a completely independent portal is preferred, the same module boundaries and data definitions can be deployed as a separate MERN application.

## 12. Security, privacy and governance

1. Never return private student names, roll numbers, emails, phone numbers, marksheets or offer letters from public APIs. Public name display requires explicit per-record/batch publication approval and the applicable student consent/notice process.
2. Enforce role-based access on the backend; hiding an admin button in the frontend is not security.
3. Hash passwords with a modern password-hashing algorithm. Do not store plaintext passwords.
4. Prefer secure, HttpOnly, SameSite cookies for session tokens; protect state-changing requests against CSRF when cookie-based authentication is used.
5. Use HTTPS, strict CORS allowlists, Helmet, request validation, rate limits and upload size/type limits.
6. Validate CSV imports and prevent formula injection in exported CSV files.
7. Record admin changes in an audit log, especially changes to eligibility, compensation and selection outcomes.
8. Store source references and verification status for published results.
9. Obtain placement-cell approval before publishing institutional data. Clearly label unverified or provisional records. A WhatsApp group message is a source reference, not proof that a student agreed to unrestricted public publication.
10. Provide a correction workflow for company representatives, students or authorised placement staff. Support a hide/unpublish request for an individual name.
11. Do not automatically enforce historical further-drive restriction messages across all future drives. Store the exact source wording and scope; only TPO-approved current rules may drive eligibility decisions.
12. Exclude WhatsApp sender phone numbers, administrator contacts and unrelated group membership events from imported selection data.

## 13. Testing and acceptance criteria

### MVP acceptance checks

- Public visitors can open every public route without logging in.
- Companies can be searched by name and filtered by role, year and branch; sorting returns predictable results.
- Company pages show only published drives.
- Drive detail shows disclosed eligibility and compensation without inventing missing values.
- Admin can create, edit, preview and publish a drive.
- Admin can import a CSV, see row-level validation errors and commit only after confirmation.
- A student with multiple offers is counted once in unique-student metrics but each offer is counted in total offers.
- Branch rates include placed count and batch denominator.
- Average/median compensation excludes undisclosed values and has clear sample size.
- Public APIs return no student names unless the record is explicitly marked public and publication-approved.
- Campus-authenticated selection views show only `campus` or `public` records; private records remain hidden.
- Admin can import the 93-record source extract, preview duplicates and match names to the official student masterlist before publication.
- Company profiles group selected names by distinct drive; Siemens April/Summer and Barclays Hack O Hire/Summer remain separate.
- Unmatched names do not receive guessed roll numbers or branch labels.
- Records imported from `TY E&TC 2028` are not automatically assigned to ENTC.
- Branch-filtered selection results cover every branch in the official PICT 2028 roster and match official student records only.
- A record without a confirmed roster match is shown as `Branch not verified` and excluded from branch-wise percentages.
- Further-drive restrictions retain source scope and are not enforced across unrelated drives without TPO approval.
- A student can request a correction or hide their name; every visibility change is audit-logged.
- All pages are responsive and usable with keyboard navigation.
- Automated tests cover role permissions, imports, duplicate applications, offer counting and analytics aggregation.

## 14. Implementation phases

| Phase | Deliverable |
|---|---|
| 0 — Data agreement | Confirm cohort, branch list, definitions, data sources, publication approval and privacy policy. |
| 1 — Foundation | App shell, routing, design tokens, database models, API structure, test setup and admin authentication integration. |
| 2 — Company and drive core | Company directory, company profiles, drive CRUD, eligibility and compensation. |
| 2A — Named selections | Import the 93 source-extracted selection records; match against the official student masterlist; add company-wise selected-name lists and campus visibility controls. |
| 3 — Public analytics | Dashboard, aggregate selections, branch analytics, pay and eligibility summaries; public names only where approved. |
| 4 — Updates and timeline | Announcement workflow, timeline, recap and methodology pages. |
| 5 — Data operations | CSV preview/import, validation, audit logs and export. |
| 6 — Hardening | Permissions, accessibility, responsive QA, performance and deployment. |
| 7 — Optional student experience | Student login, eligible drives, applications and personal status tracking. |

## 15. Decisions to confirm before implementation

These are the only material decisions not established by the REA captures:

1. **Codebase:** Add this as a `Placement Insights` module in CampusHive (recommended if CampusHive remains active), or create a separate repository.
2. **Data owner:** Confirm who can provide and approve the official PICT 2028 student count, branches, drives, eligibility criteria and results.
3. **Student-name visibility:** Named selections are part of the product. Recommended default is campus-authenticated display while roster matching and publication approval are pending; public names are enabled only for records/batches approved for publication.
4. **Student login:** Recommended for a later phase. The first release can deliver the public portal and TPO/admin CMS first.
5. **Official status:** Confirm whether this is an independent student-built information portal or an institution-approved placement portal. The footer and data disclaimer must reflect the actual status.

---

## 16. Named selection feature — build requirements

### Student-facing experience

- Add a `Selected Students` section to every company profile. Group entries under the exact drive/cohort, not only by company name.
- Add `/selected-students` with search and filters for company, drive, selection date and branch. Branch options must be loaded from the official PICT 2028 student masterlist and cover every branch represented in that cohort. Branch filtering applies only to roster-matched records; include a separate `Branch not verified` option/count for pending matches.
- Each row shows the student's full name, verified branch (or `Branch not verified`), company, drive/role (if known), selection announcement date and a short source/verification label.
- Company selection panels must show the branch next to each student name after roster matching, allowing users to see selections from different branches in one drive.
- The student's optional profile page can show their own verified selection history; the public/campus list must not expose roll numbers or contact details.
- Company cards may show an aggregate `N named selections` count and a `View students` link when the viewer has permission.

### Admin experience

- Add a `Named Selections` workspace to the admin dashboard.
- Support CSV/JSON import preview, source cohort linking, official-roster matching across all branches, duplicate review, verification and per-record/batch visibility.
- Display the source group as provenance only. Never auto-assign its branch title to imported students.
- After a confirmed official roster match, populate the student's branch and the selection's branch snapshot; flag ambiguous or missing matches for manual review.
- Show a warning when a record belongs to a `selection_only` cohort with no original drive specification.
- Preserve source message dates and references. Admin edits must not delete the original source snapshot.
- Support hide/unpublish, correction and audit-history actions.

### Initial source extract — confirmed counts

| Company | Count | Cohort details |
|---|---:|---|
| Siemens | 19 | April 2026: 3; Summer 2026: 16 |
| Barclays | 31 | Hack O Hire: 19; Summer Internship: 12 |
| Mastercard | 26 | One selection-only cohort |
| General Mills | 7 | July 2026 drive |
| BNY | 6 | Selection-only cohort |
| Bloomberg | 2 | August 2026 drive |
| BMC Helix | 2 | Selection-only cohort |
| **Total** | **93** | **7 companies; 9 selection cohorts** |

All 93 full names in the companion extract were found in the original chat export. That validates extraction against the supplied chat, not against the official PICT student masterlist. The source is a multi-branch 2028 batch group, despite the `TY E&TC 2028` group title. At import time, set `studentId`, `rollNumber`, `branch` and branch snapshots to null until a placement administrator matches each name to the official roster. The portal must include all branches present in the official 2028 roster and support branch-wise views of these selection records. Do not treat the group title as proof that a student belongs to ENTC.

### Important data semantics

- The WhatsApp messages announce students as selected for internships. Do not automatically convert these records to completed internships, accepted PPOs or full-time offers.
- The company name alone is not a unique drive key. Keep Siemens April and Siemens Summer as separate drives; keep Barclays Hack O Hire and Barclays Summer separate.
- A `selection_only` record is a legitimate selection cohort even when role, eligibility, stipend, duration and original drive notice are absent. Display those fields as `Not shared` rather than filling them from another drive by the same company.
- Store restriction wording and scope at the cohort/selection record. The chat uses both “further recruitment processes” and “further internship drives”. Cognisphere allows students who secure that internship to continue attending further internship drives; TUF states selected students cannot. These rules must not become a platform-wide lock without TPO confirmation.
- No selected-student names were found in this chat extract for Finarkein, TUF, Dell Futureminds or Cognisphere. Do not show `0 selected` as a verified outcome; show `No selection names in the supplied source` or `No result shared`.

### Companion import files

- `PICT_2028_Named_Selections_Import_v1.1.json` — structured 93-record dataset with explicit multi-branch source semantics.
- `PICT_2028_Named_Selections_Import_v1.1.csv` — flat import format for admin review.

Both companion files use `campus` visibility, `pending` publication approval and `pending_official_student_master_match` identity status. They do not include WhatsApp phone numbers or unrelated group messages.

## Appendix A — Evidence files reviewed

The specification was prepared from the following user-provided REA JSON captures, all captured on 1 November 2026, and the separate PICT 2028 WhatsApp group export for named-selection records:

- `homepage.json`
- `companies.json`
- `companies-tarana.json`
- `selections.json`
- `branches.json`
- `pay.json`
- `eligibility.json`
- `timeline.json`
- `updates.json`
- `recap.json`
- `about.json`
- `WhatsApp Chat with TY E&TC 2028.txt` (selection names and drive notices; reviewed as a separate PICT source)

The captures include DOM and accessibility information. REA reported policy-filtered and attach-limited sections for network requests, scripts, storage and console events. Therefore, the backend architecture in this document is a proposed design for the new portal, not a reverse-engineered description of Placed ’27's private backend.

## Change log

- **v1.1 — 1 November 2026:** Added named selected-student directory, per-company selection panels, source-chat import workflow, `selectionRecords` model, visibility/verification controls, restriction-scope handling, and the verified 93-record source-extract summary.
- **v1.2 — 1 November 2026:** Clarified that the ENTC-titled WhatsApp group contains multi-branch batch information; added official-roster-based branch attribution, all-branch selection filters, cross-branch company views and analytics, and explicit safeguards against inferring ENTC from the source-group title.

## 17. Multi-branch student coverage

This portal is for the complete PICT 2028 cohort, not only ENTC. The `TY E&TC 2028` WhatsApp group is one source of updates and includes students from multiple branches.

### Required behaviour

1. **All-branch scope:** Load branch options dynamically from the official PICT 2028 student masterlist. Do not hard-code the portal to ENTC or infer the branch from a WhatsApp group name.
2. **Official attribution:** Match each selected name to the official student record before assigning a branch. Keep ambiguous and unmatched names in `Branch not verified` until an authorised admin resolves them.
3. **Directory filters:** Add branch filters to `/selected-students`, alongside company, drive and date. Include an unmatched/pending count so users can see how many records still need identity resolution.
4. **Company views:** On each company profile, show the verified branch beside each selected student's name and allow branch filtering within that company's selection cohorts.
5. **Branch analytics:** Show branch-wise selected-student counts, company breakdowns and selection trends across the full 2028 cohort. Keep `selection records` (events) separate from `unique selected students` (distinct official student IDs).
6. **Correct denominators:** Use official branch cohort totals for branch placement/selection rates. Exclude unmatched branch records from branch-specific numerators and display the unmatched count separately.
7. **Admin matching:** During import preview, show the source group separately from the branch field. After roster matching, populate `studentId`, `branchIdAtSelection` and `branchCodeSnapshot`; log manual corrections.

### Acceptance checks

- A record imported from `TY E&TC 2028` is not assigned to ENTC unless the official roster match says ENTC.
- A student confirmed as CE, IT, ECE, ENTC, AIDS or another official cohort branch appears under that branch, regardless of the WhatsApp source group.
- Selecting a branch updates all branch-scoped cards, charts, tables and company selection lists.
- Pending roster matches remain visible as unverified records but never inflate any branch's percentage or branch-specific count.
- Branch counts distinguish repeated selections by one student across multiple drives from the number of unique students selected.

