const { signPreview, verifyPreview } = require("./adminValidation");
const { createHash } = require("node:crypto");
const Company = require("../models/Company");
const Drive = require("../models/Drive");
const SelectionRecord = require("../models/SelectionRecord");

const normalizeCompany = value => String(value || "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const MAX_ROWS = 500;
const MAX_BYTES = 2 * 1024 * 1024;
const sourceFiles = { companies: "PICT_2028_Company_Staging_v1.1.json", drives: "PICT_2028_Detailed_Internship_Drives_v1.1.json", cohorts: "PICT_2028_Selection_Only_Cohorts_v1.1.json" };
const allowedFields = {
  companies: new Set(["companyId", "name", "normalizedName", "website", "description", "organizationType", "identityVerificationStatus", "sourceEvidence", "visibility", "publicationApprovalStatus"]),
  drives: new Set(["driveId", "companyId", "companyName", "title", "recordKind", "opportunityType", "batch", "roles", "eligibleBranchesText", "eligibleBranchesNormalized", "location", "jobDescriptionUrl", "eligibility", "stipend", "duration", "applicationUrl", "applicationDeadline", "noticePostedAt", "assessmentSchedule", "academicPeriod", "academicPeriodBasis", "applicationState", "driveDate", "sourceEvidence", "sourceStatus", "ppoMention", "notes"]),
  cohorts: null,
  source_patch: new Set(["collegeId", "recordId", "sourceFile", "sourceGroup", "sourceGroupIsBranchSpecific", "sourceMatchStatus", "selectionAnnouncementReference", "selectionAnnouncedAt", "sourceEvidence", "furtherDriveRestriction", "restrictionSourceText", "restrictionEnforcement", "officialRosterMatchStatus", "branchAttributionStatus"])
};
allowedFields.cohorts = new Set(["driveId", "companyId", "companyName", "title", "recordKind", "driveType", "batch", "academicPeriod", "periodBasis", "sourceEvidence", "note"]);
const safeObject = v => v && typeof v === "object" && !Array.isArray(v);
const clone = v => JSON.parse(JSON.stringify(v));
const sourcePayloadHash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function normalizeEvidence(value) {
  const entries = Array.isArray(value) ? value : safeObject(value) ? [value] : [];
  return entries.map(entry => ({ lineStart: entry.startLine ?? entry.lineStart, lineEnd: entry.endLine ?? entry.lineEnd, date: entry.date, messageKind: entry.kind ?? entry.messageKind }));
}
function sourceDate(value) {
  if (typeof value === "string") return value || null;
  if (safeObject(value)) return value.date || value.value || null;
  return null;
}
function normalizeSourceRecord(kind, source) {
  const raw = clone(source);
  if (kind === "companies") return {
    companyId: raw.companyId, name: raw.name, normalizedName: normalizeCompany(raw.name),
    website: typeof raw.website === "string" ? raw.website : "", description: typeof raw.description === "string" ? raw.description : "",
    organizationType: raw.organizationType || "employer", identityVerificationStatus: raw.identityVerificationStatus || "name_as_stated_in_source_pending_official_verification",
    sourceEvidence: raw.sourceEvidence || [], visibility: "campus", publicationApprovalStatus: "pending", reviewStatus: "pending_review", archived: false
  };
  if (kind === "drives") {
    const stipend = safeObject(raw.stipend) ? raw.stipend : {};
    const duration = raw.duration ?? null;
    const period = typeof stipend.period === "string" && ["monthly", "weekly", "one_time", "not_stated", "not_disclosed"].includes(stipend.period.toLowerCase()) ? stipend.period.toLowerCase() : "not_stated";
    const deadline = sourceDate(raw.applicationDeadline);
    const deadlinePassed = deadline && Date.parse(deadline) < Date.parse("2026-11-02T00:00:00+05:30");
    const basis = String(raw.academicPeriodBasis || "");
    return {
      companyId: raw.companyId, companyName: raw.companyName, driveId: raw.driveId, title: raw.title || "",
      batch: raw.batch || "2028", recordKind: "internship_drive", driveType: raw.opportunityType || "internship",
      roleTitles: Array.isArray(raw.roles) ? raw.roles.filter(v => typeof v === "string") : [],
      eligibleBranches: Array.isArray(raw.eligibleBranchesNormalized) ? raw.eligibleBranchesNormalized : [], eligibleBranchesText: raw.eligibleBranchesText || "",
      location: raw.location || "", jobDescriptionUrl: raw.jobDescriptionUrl || "", applicationUrl: raw.applicationUrl || "",
      sourceEligibility: raw.eligibility || null, sourceStipend: raw.stipend || null, sourcePpoMention: raw.ppoMention ?? null, sourceDuration: duration,
      assessmentSchedule: raw.assessmentSchedule || null, stipend: Number.isFinite(stipend.amount) ? stipend.amount : null,
      stipendPeriod: stipend.periodUnspecified ? "not_stated" : period, compensationCurrency: stipend.currency || "",
      registrationDeadline: deadline, dateAnnounced: sourceDate(raw.noticePostedAt), driveDate: sourceDate(raw.driveDate),
      applicationState: raw.applicationState || "not_stated", status: deadlinePassed || raw.applicationState === "deadline_passed" ? "closed" : "not_known",
      sourceAcademicPeriod: raw.academicPeriod || "unassigned", academicPeriodBasis: basis, periodReviewRequired: /notice posted|notice posting/i.test(basis),
      sourceEvidence: normalizeEvidence(raw.sourceEvidence), sourceReference: "", verificationStatus: "unverified", published: false,
      notes: Array.isArray(raw.notes) ? raw.notes.join("\n") : (typeof raw.notes === "string" ? raw.notes : ""), reviewStatus: "pending_review"
    };
  }
  if (kind === "cohorts") return {
    companyId: raw.companyId, companyName: raw.companyName, driveId: raw.driveId, title: raw.title || "",
    batch: raw.batch || "2028", recordKind: "selection_only", driveType: raw.driveType || "internship",
    sourceAcademicPeriod: raw.academicPeriod || "unassigned", academicPeriodBasis: raw.periodBasis || "",
    sourceEvidence: normalizeEvidence(raw.sourceEvidence), notes: raw.note || "", status: "not_known",
    verificationStatus: "unverified", published: false, reviewStatus: "pending_review"
  };
  return { ...raw, sourceEvidence: normalizeEvidence(raw.sourceEvidence) };
}

function validatePayload(kind, records) {
  if (!Array.isArray(records) || !records.length || records.length > MAX_ROWS) throw Object.assign(new Error(`Provide 1 to ${MAX_ROWS} records`), { status: 400 });
  if (Buffer.byteLength(JSON.stringify(records), "utf8") > MAX_BYTES) throw Object.assign(new Error("Import payload exceeds 2 MB"), { status: 413 });
  const ids = new Set();
  const filtered = kind === "drives" ? records.filter(row => row?.recordKind === "internship_drive") : records;
  return filtered.map((source, index) => {
    const errors = [];
    if (!safeObject(source)) return { index, value: null, errors: ["Row must be an object"] };
    const allowed = allowedFields[kind];
    if (allowed) for (const key of Object.keys(source)) if (!allowed.has(key)) errors.push(`${key} is not an allowed source field`);
    const value = normalizeSourceRecord(kind, source);
    const id = kind === "companies" ? String(value.companyId || "").trim() : kind === "source_patch" ? String(value.recordId || "").trim() : String(value.driveId || "").trim();
    if (!id) errors.push(kind === "companies" ? "companyId is required" : kind === "source_patch" ? "recordId is required" : "driveId is required");
    if (id && ids.has(id)) errors.push("Duplicate source id within this file");
    if (id) ids.add(id);
    if (kind === "companies") {
      if (!String(value.name || "").trim()) errors.push("name is required");
      if (source.normalizedName && normalizeCompany(source.normalizedName) !== value.normalizedName) errors.push("normalizedName does not match the source company name");
      value.logoUrl = "";
    } else if (kind === "drives" || kind === "cohorts") {
      if (!String(value.companyName || "").trim()) errors.push("companyName is required");
      value.batch = "2028"; value.published = false; value.reviewStatus = "pending_review";
      if (kind === "drives" && source.recordKind !== "internship_drive") errors.push("detailed drive records must have recordKind internship_drive");
      if (kind === "cohorts" && !["selection_only", "hackathon"].includes(value.recordKind)) errors.push("cohorts must be selection_only or hackathon");
      if (value.driveDate && Number.isNaN(Date.parse(value.driveDate))) errors.push("driveDate must be a valid date");
      if (value.registrationDeadline && Number.isNaN(Date.parse(value.registrationDeadline))) errors.push("registrationDeadline must be a valid date");
    } else if (kind === "source_patch") {
      if (value.collegeId !== "PICT") errors.push("collegeId must be PICT");
      if (!String(value.sourceFile || "").trim()) errors.push("sourceFile is required");
      if (!value.sourceEvidence.length) errors.push("sourceEvidence is required");
      if (value.sourceEvidence.some(e => !Number.isInteger(e.lineStart) || !Number.isInteger(e.lineEnd) || e.lineStart < 1 || e.lineEnd < e.lineStart || !e.date || Number.isNaN(Date.parse(e.date)) || typeof e.messageKind !== "string" || !e.messageKind.trim())) errors.push("sourceEvidence needs valid line range, date and messageKind");
    } else errors.push("Unsupported import kind");
    if (!errors.length && ["companies", "drives", "cohorts"].includes(kind)) value.sourcePayloadHash = sourcePayloadHash(source);
    return { index, value, errors };
  });
}

async function preview({ collegeId, kind, records }) {
  const rows = validatePayload(kind, records);
  const valid = rows.filter(row => !row.errors.length).map(row => row.value);
  const invalidRows = rows.filter(row => row.errors.length);
  const counts = { new: 0, alreadyPresent: 0, conflict: 0, invalid: invalidRows.length };
  let matchedIds = [], missingIds = [], duplicatePatchIds = [];
  if (kind === "source_patch") {
    const frequencies = new Map();
    for (const raw of records) if (safeObject(raw) && raw.recordId) frequencies.set(String(raw.recordId).trim(), (frequencies.get(String(raw.recordId).trim()) || 0) + 1);
    duplicatePatchIds = [...frequencies].filter(([, count]) => count > 1).map(([id]) => id);
    const ids = valid.filter(row => !duplicatePatchIds.includes(row.recordId)).map(row => row.recordId);
    const found = await SelectionRecord.find({ collegeId, recordId: { $in: ids } }).select("recordId sourceFile sourceEvidence selectionAnnouncementReference restrictionSourceText furtherDriveRestriction restrictionEnforcement sourceMatchStatus verificationStatus").lean();
    const byId = new Map(found.map(row => [row.recordId, row]));
    matchedIds = [...byId.keys()]; missingIds = ids.filter(id => !byId.has(id));
    const alreadyCorrect = [], wouldModify = [];
    for (const patch of valid) {
      if (!byId.has(patch.recordId) || duplicatePatchIds.includes(patch.recordId)) continue;
      const old = byId.get(patch.recordId);
      const changes = { sourceFile: patch.sourceFile, sourceEvidence: patch.sourceEvidence, selectionAnnouncementReference: patch.selectionAnnouncementReference ?? old.selectionAnnouncementReference, restrictionSourceText: patch.restrictionSourceText ?? "", furtherDriveRestriction: patch.furtherDriveRestriction ?? "", restrictionEnforcement: "record_only_requires_TPO_review", sourceMatchStatus: patch.sourceMatchStatus || "source_extracted", verificationStatus: "source_extracted" };
      const equal = Object.entries(changes).every(([key, value]) => {
        const before = old[key] ?? null;
        if (key === "sourceEvidence" && Array.isArray(before) && Array.isArray(value)) return before.length === value.length && before.every((item, i) => item.lineStart === value[i].lineStart && item.lineEnd === value[i].lineEnd && new Date(item.date).toISOString() === new Date(value[i].date).toISOString() && item.messageKind === value[i].messageKind);
        return JSON.stringify(before) === JSON.stringify(value ?? null);
      });
      (equal ? alreadyCorrect : wouldModify).push(patch.recordId);
    }
    counts.alreadyCorrect = alreadyCorrect.length; counts.wouldModify = wouldModify.length;
    const [existingSelections, sourceDriveIds] = await Promise.all([
      SelectionRecord.find({ collegeId }).select("recordId driveId").lean(),
      Drive.distinct("driveId", { collegeId, sourceCatalog: "pict_2028" })
    ]);
    const sourceDriveSet = new Set(sourceDriveIds);
    const unmappedRecordIds = existingSelections.filter(row => !sourceDriveSet.has(row.driveId)).map(row => row.recordId);
    const catalogCoverage = { sourceDriveKeys: sourceDriveIds.length, selectionRecords: existingSelections.length, mappedSelections: existingSelections.length - unmappedRecordIds.length, unmappedRecordIds };
    const token = valid.length ? signPreview(process.env.JWT_SECRET, collegeId, kind, records, Date.now() + 10 * 60 * 1000) : null;
    return { kind, requested: records.length, matched: matchedIds.length, missingIds, duplicatePatchIds, alreadyCorrect: alreadyCorrect.length, wouldModify: wouldModify.length, inserted: 0, upserted: 0, counts, catalogCoverage, errors: invalidRows.map(row => ({ row: row.index + 1, errors: row.errors })), records: valid, previewToken: token };
  }
  const keySet = kind === "companies" ? valid.map(row => row.normalizedName) : valid.map(row => row.driveId);
  const existing = kind === "companies"
    ? await Company.find({ collegeId, normalizedName: { $in: keySet } }).select("normalizedName name sourceCompanyId sourcePayloadHash").lean()
    : await Drive.find({ collegeId, driveId: { $in: keySet } }).select("driveId companyName title recordKind sourcePayloadHash").lean();
  const existingMap = new Map(existing.map(row => [kind === "companies" ? row.normalizedName : row.driveId, row]));
  const fields = ["sourcePayloadHash"];
  for (const row of valid) {
    const prior = existingMap.get(kind === "companies" ? row.normalizedName : row.driveId);
    if (!prior) counts.new++;
    else if (fields.every(field => String(prior[field] ?? "") === String(row[field] ?? ""))) counts.alreadyPresent++;
    else counts.conflict++;
  }
  const unresolvedCompanyIds = kind === "companies" ? [] : [...new Set(valid.map(row => row.companyId).filter(Boolean))];
  if (kind !== "companies" && unresolvedCompanyIds.length) {
    const linked = await Company.find({ collegeId, sourceCompanyId: { $in: unresolvedCompanyIds } }).distinct("sourceCompanyId");
    const linkedIds = new Set(linked);
    for (let i = unresolvedCompanyIds.length - 1; i >= 0; i--) if (linkedIds.has(unresolvedCompanyIds[i])) unresolvedCompanyIds.splice(i, 1);
  }
  const token = valid.length ? signPreview(process.env.JWT_SECRET, collegeId, kind, records, Date.now() + 10 * 60 * 1000) : null;
  return { kind, requested: records.length, filteredOutCount: kind === "drives" ? records.filter(row => row?.recordKind === "selection_only").length : 0, importableCount: valid.length, unresolvedCompanyIds, counts, errors: invalidRows.map(row => ({ row: row.index + 1, errors: row.errors })), records: valid, previewToken: token };
}

async function confirm({ req, kind, records, previewToken, backupReference }) {
  if (!verifyPreview(process.env.JWT_SECRET, previewToken, req.user.collegeId, kind, records)) throw Object.assign(new Error("Preview token is invalid or expired; preview the exact file again"), { status: 400 });
  const fresh = await preview({ collegeId: req.user.collegeId, kind, records });
  if (fresh.counts.invalid || fresh.counts.conflict || fresh.duplicatePatchIds?.length || fresh.missingIds?.length || fresh.unresolvedCompanyIds?.length) throw Object.assign(new Error("Catalog changed since preview or contains unresolved rows; preview again"), { status: 409 });
  if (kind === "source_patch" && (fresh.requested !== 93 || fresh.matched !== 93 || fresh.duplicatePatchIds.length || fresh.missingIds.length || fresh.catalogCoverage?.selectionRecords !== 93 || fresh.catalogCoverage?.sourceDriveKeys !== 12 || fresh.catalogCoverage?.mappedSelections !== 93)) throw Object.assign(new Error("Source repair requires 93 matched selections linked to the 12 source catalog drives"), { status: 409 });
  if (!String(backupReference || "").trim()) throw Object.assign(new Error("A verified database backup reference is required before confirmation"), { status: 428 });
  let inserted = 0, skipped = 0, modified = 0;
  const { writeAudit } = require("./audit");
  try {
  if (kind === "companies") {
    for (const row of fresh.records) {
      const exists = await Company.findOne({ collegeId: req.user.collegeId, normalizedName: row.normalizedName }).select("_id name sourceCompanyId").lean();
      if (exists) { skipped++; continue; }
      await Company.create({ collegeId: req.user.collegeId, name: row.name, normalizedName: row.normalizedName, sourceCompanyId: row.companyId, sourceCatalog: "pict_2028", sourcePayloadHash: row.sourcePayloadHash, sourceFile: sourceFiles.companies, sourceEvidence: row.sourceEvidence, organizationType: row.organizationType, identityVerificationStatus: row.identityVerificationStatus, visibility: "campus", publicationApprovalStatus: "pending", reviewStatus: "pending_review", website: row.website, description: row.description, logoUrl: "", archived: false }); inserted++;
    }
  } else if (kind === "drives" || kind === "cohorts") {
    for (const row of fresh.records) {
      if (await Drive.exists({ collegeId: req.user.collegeId, driveId: row.driveId })) { skipped++; continue; }
      const company = await Company.findOne({ collegeId: req.user.collegeId, sourceCompanyId: row.companyId }).select("_id name").lean();
      if (!company) throw Object.assign(new Error(`No imported company matches source companyId for ${row.driveId}`), { status: 409 });
      const { driveId, companyId: stableCompanyId, companyName, ...fields } = row;
      await Drive.create({ collegeId: req.user.collegeId, driveId, companyId: company._id, companyName: company.name, ...fields, sourceCatalog: "pict_2028", sourcePayloadHash: row.sourcePayloadHash, sourceFile: sourceFiles[kind], published: false, reviewStatus: "pending_review" }); inserted++;
    }
  } else if (kind === "source_patch") {
    const operations = fresh.records.map(row => { const set = { sourceFile: row.sourceFile, sourceEvidence: row.sourceEvidence, restrictionSourceText: row.restrictionSourceText || "", furtherDriveRestriction: row.furtherDriveRestriction || "", restrictionEnforcement: "record_only_requires_TPO_review", sourceMatchStatus: row.sourceMatchStatus || "source_extracted", verificationStatus: "source_extracted" }; if (Object.hasOwn(row, "selectionAnnouncementReference")) set.selectionAnnouncementReference = row.selectionAnnouncementReference; return { updateOne: { filter: { collegeId: req.user.collegeId, recordId: row.recordId }, update: { $set: set }, upsert: false } }; });
    const result = await SelectionRecord.bulkWrite(operations, { ordered: true }); modified = result.modifiedCount || 0; skipped = records.length - modified;
  }
  } catch (error) {
    const partial = { inserted, skipped, modified, upserted: 0, backupReference: String(backupReference).slice(0, 300), error: String(error.message || "Import failed").slice(0, 300) };
    await writeAudit({ req, action: "source_import_partial_failure", entityType: kind, entityId: `source-import-${Date.now()}`, summary: `Partial ${kind} import failure`, changes: partial });
    error.message = `${error.message}; partial results: ${inserted} inserted, ${skipped} skipped, ${modified} updated, 0 upserted`;
    throw error;
  }
  const summary = { inserted, skipped, modified, upserted: 0, backupReference: String(backupReference).slice(0, 300) };
  await writeAudit({ req, action: "source_import_confirm", entityType: kind, entityId: `source-import-${Date.now()}`, summary: `Confirmed ${kind} source import`, changes: summary });
  return summary;
}

module.exports = { preview, confirm, validatePayload, MAX_ROWS, MAX_BYTES };
