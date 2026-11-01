# PICT Placement Intelligence 2028

A **new, standalone project** for exploring placement drives, company-wise selected students, and verified multi-branch placement analytics for the PICT 2028 batch. This repository is independent of CampusHive and Opportunex.

## Technology

- Frontend: React + Vite + React Router + Recharts
- Backend: Node.js + Express + MongoDB/Mongoose
- Authentication: password hashing + JWT in an HTTP-only cookie
- Data handling: official student-roster matching before branch attribution

## Main capabilities planned

1. Company and drive directory, with each drive/cohort kept distinct.
2. Named selected-student lists grouped by company and drive.
3. Search and filters for company, drive, and branch.
4. Branch-wise and company-wise placement analytics, including an explicit "Branch not verified" bucket.
5. Admin tools for importing the extracted WhatsApp selection data and official student masterlist.
6. Per-record verification and publication approval controls.

## Important data rule

The source WhatsApp group is an ENTC group, but the messages can refer to students from multiple branches. **Source group is provenance only and is never evidence of a student's branch.** `branch` remains `null` until the student's name is matched and verified against the official PICT student masterlist. Ambiguous names must be reviewed; never auto-assign based on the group title.

## Setup (Windows PowerShell)

1. Install Node.js LTS and MongoDB (local MongoDB or Atlas).
2. Copy `server/.env.example` to `server/.env` and set the values.
3. In the project root:

   ```powershell
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

4. Create the first admin account:

   ```powershell
   npm --prefix server run create-admin
   ```

   The script reads `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `COLLEGE_ID` from `server/.env`.

5. Start frontend and backend together:

   ```powershell
   npm run dev
   ```

Frontend: `http://localhost:5173`  
Backend health: `http://localhost:5000/api/health`

## Environment and security

Never commit `.env`, student source exports, official rosters, or private selection import files. The supplied 93-record selection dataset should be imported into a private database after admin review. It is deliberately not embedded in this starter codebase.

## Current implementation status

This is the initial independent project foundation: login, overview, company directory, selected-student search, admin import/review UI, authentication, data models, protected APIs, analytics and roster-matching scripts. It is not yet a production deployment. Add the official student masterlist before branch-wise totals are treated as verified.

## API and import workflow

See [`docs/API_AND_DATA_WORKFLOW.md`](docs/API_AND_DATA_WORKFLOW.md) for the initial endpoint list, import commands and roster-matching sequence. The official-roster CSV header template is in `data/templates/official-student-roster-template.csv`.
