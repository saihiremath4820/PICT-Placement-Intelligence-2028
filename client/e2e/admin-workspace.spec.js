import { test, expect } from "@playwright/test";

const sections = ["overview", "companies", "drives", "selections", "roster", "imports", "source-import", "updates", "review", "progress", "offers", "audit"];
const headings = { overview: "Placement operations", companies: "Companies", drives: "Drives", selections: "Internship selection review", roster: "Official roster and branch coverage", imports: "Preview an import", "source-import": "PICT source catalog and provenance", updates: "Placement updates", review: "Feedback and correction review", progress: "Candidate progress", offers: "Later-stage offers", audit: "Audit history" };

async function mockAdmin(page) {
  await page.route("http://localhost:5000/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/me")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: { id: "admin-1", fullName: "Synthetic Admin", role: "admin", collegeId: "PICT-SYNTHETIC" } }) });
    if (path.endsWith("/admin/roster/summary")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ count: 0, branches: [] }) });
    if (path.endsWith("/admin/coverage")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { outcomesComplete: false, sourceDescription: "" } }) });
    if (path.endsWith("/admin/selections/review")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ _id: "selection-1", studentNameSnapshot: "Unmatched Synthetic Student", company: "Demo Labs", driveId: "DEMO-DRIVE", driveTitleOrRole: "Intern", branchAttributionStatus: "pending_official_student_master_match", publicationApprovalStatus: "pending", selectionStatus: "selected_announced" }] }) });
    if (path.endsWith("/admin/submissions")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
    if (path.endsWith("/admin/audit")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
    if (path.endsWith("/admin/companies") || path.endsWith("/admin/drives") || path.endsWith("/admin/updates") || path.endsWith("/admin/offers") || path.endsWith("/admin/stage-events")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) });
  });
}

test.describe("admin workspace route and navigation audit", () => {
  test("every admin section is reachable directly and renders a non-blank state", async ({ page }) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await mockAdmin(page);
    for (const section of sections) {
      await page.goto(section === "overview" ? "/admin" : `/admin/${section}`);
      await expect(page.locator(".admin-page.placement-operations")).toBeVisible();
      await expect(page.getByRole("heading", { name: headings[section] }).first()).toBeVisible();
      await expect(page.locator(".admin-page")).not.toHaveText(/^\s*$/);
    }
    expect(errors).toEqual([]);
  });

  test("overview quick actions and roster review navigate to their workflows", async ({ page }) => {
    await mockAdmin(page);
    await page.goto("/admin");
    await page.getByRole("button", { name: "Add a company" }).click();
    await expect(page).toHaveURL(/\/admin\/companies$/);
    await page.goto("/admin");
    await page.getByRole("button", { name: "Create an internship drive" }).click();
    await expect(page).toHaveURL(/\/admin\/drives$/);
    await page.goto("/admin/roster");
    await page.getByRole("button", { name: "Review selections" }).click();
    await expect(page).toHaveURL(/\/admin\/selections$/);
    await expect(page.getByRole("heading", { name: "Internship selection review" })).toBeVisible();
    await expect(page.getByText("Unmatched Synthetic Student")).toBeVisible();
  });

  test("selection records with missing optional fields remain reviewable", async ({ page }) => {
    await mockAdmin(page);
    await page.goto("/admin/selections");
    await expect(page.getByRole("heading", { name: "Internship selection review" })).toBeVisible();
    await expect(page.getByText("Not specified")).toBeVisible();
    await expect(page.getByRole("button", { name: "Withhold" })).toBeVisible();
  });
});


test("PICT public archive release requires preview and explicit admin confirmation", async ({ page }) => {
  let confirmedBody;
  await mockAdmin(page);
  await page.route("http://localhost:5000/api/admin/source-publication/preview", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ready: true,
        previewToken: "synthetic-release-preview-token",
        checks: {
          companyAndOrganizerProfiles: 11,
          detailedInternshipDrives: 8,
          selectionOnlyCohortsKeptOutOfJobDirectory: 4,
          sourceSelectionRecords: 93,
          pendingCampusSelections: 92,
          withheldPrivateOrRejectedSelections: 1,
          companiesWithDetailedInternshipNotices: 7,
          sourceEvidencePresent: true,
          allApplicationDeadlinesPassed: true,
          allDrivesAlreadyClosed: true,
          driveRecordsPendingPublicReview: true,
          companyProfilesPendingPublicReview: true
        },
        companies: [
          { name: "Siemens", organizationType: "employer", identityVerificationStatus: "name_as_stated_in_source_pending_official_verification" },
          { name: "Dell Technologies", organizationType: "competition_organizer", identityVerificationStatus: "name_as_stated_in_source_pending_official_verification" }
        ],
        drives: [
          { driveId: "synthetic-drive-1", companyName: "Siemens", title: "Synthetic historical internship", academicPeriod: "third_year", academicPeriodBasis: "Synthetic test fixture", registrationDeadline: "2026-09-10T00:00:00.000Z", branchesAsStated: "All Branches", sourceEvidenceCount: 2, stipendSourceText: "INR 25,000 per month" }
        ]
      })
    });
  });
  await page.route("http://localhost:5000/api/admin/source-publication/confirm", async route => {
    confirmedBody = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Synthetic public archive release completed",
        companyAndOrganizerProfilesPublished: 11,
        detailedInternshipDrivesPublished: 8,
        selectionOnlyCohortsPublished: 0,
        studentSelectionRecordsModified: 0,
        studentNamesPublished: 0
      })
    });
  });

  await page.goto("/admin/source-import");
  await expect(page.getByRole("heading", { name: "Publish the PICT 2028 public internship archive" })).toBeVisible();
  await page.getByRole("button", { name: "Preview public release" }).click();
  await expect(page.getByText("Siemens", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Synthetic historical internship")).toBeVisible();
  const publishButton = page.getByRole("button", { name: "Publish public PICT 2028 archive" });
  await expect(publishButton).toBeDisabled();
  await page.getByLabel(/I reviewed this list and authorize publishing/).check();
  await expect(publishButton).toBeEnabled();
  await publishButton.click();
  await expect(page.getByText(/Synthetic public archive release completed/)).toBeVisible();
  expect(confirmedBody).toEqual({ previewToken: "synthetic-release-preview-token" });
});
