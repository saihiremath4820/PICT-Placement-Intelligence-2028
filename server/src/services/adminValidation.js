const { createHash, createHmac, timingSafeEqual } = require("node:crypto");

const trim = (v, max = 500) => String(v ?? "").trim().slice(0, max);
const numberOrNull = (v) => v === "" || v === null || v === undefined ? null : Number(v);
const allowed = {
  selectionType: ["internship", "internship_selection", "ppo", "full_time", "shortlisted", "other"],
  offerType: ["ppo", "full_time"],
  sourceType: ["new_hire", "ppo_conversion", "unknown"],
  offerStatus: ["offered", "accepted", "declined", "withdrawn", "hired", "unknown"]
};

function validateImportRow(kind, row, index) {
  const errors = [];
  if (!row || typeof row !== "object" || Array.isArray(row)) return { index, value: null, errors: ["Row must be an object"] };
  let value;
  if (kind === "selections") {
    value = { recordId: trim(row.recordId, 160), studentName: trim(row.studentName || row.studentNameSnapshot, 160), company: trim(row.company, 120), driveId: trim(row.driveId, 160), driveTitleOrRole: trim(row.driveTitleOrRole, 180), selectionType: trim(row.selectionType || "internship", 40), selectionStatus: trim(row.selectionStatus || "selected_announced", 40), selectionAnnouncedAt: row.selectionAnnouncedAt || null, sourceReference: trim(row.selectionAnnouncementReference || row.sourceReference, 1000), sourceGroup: trim(row.sourceGroup, 160) };
    for (const field of ["recordId", "studentName", "company", "driveId"]) if (!value[field]) errors.push(`${field} is required`);
    if (!allowed.selectionType.includes(value.selectionType)) errors.push("selectionType is not supported");
  } else if (kind === "offers") {
    value = { recordId: trim(row.recordId, 160), studentNameSnapshot: trim(row.studentNameSnapshot || row.studentName, 160), company: trim(row.company, 120), driveId: trim(row.driveId, 160), offerType: trim(row.offerType, 30), sourceType: trim(row.sourceType || "unknown", 30), status: trim(row.status || "unknown", 30), outcomeDate: row.outcomeDate || null, amount: numberOrNull(row.amount), rangeMin: numberOrNull(row.rangeMin), rangeMax: numberOrNull(row.rangeMax), currency: trim(row.currency || "INR", 12), compensationPeriod: trim(row.compensationPeriod || "not_stated", 30), amountUnit: trim(row.amountUnit || "not_stated", 30), compensationStatus: trim(row.compensationStatus || "not_disclosed", 30), sourceReference: trim(row.sourceReference, 1000) };
    for (const field of ["recordId", "company", "driveId"]) if (!value[field]) errors.push(`${field} is required`);
    if (!allowed.offerType.includes(value.offerType)) errors.push("offerType must be ppo or full_time");
    if (!allowed.sourceType.includes(value.sourceType)) errors.push("sourceType is not supported");
    if (!allowed.offerStatus.includes(value.status)) errors.push("status is not supported");
    for (const field of ["amount", "rangeMin", "rangeMax"]) if (value[field] !== null && (!Number.isFinite(value[field]) || value[field] < 0)) errors.push(`${field} must be a non-negative number`);
    if (value.rangeMin !== null && value.rangeMax !== null && value.rangeMin > value.rangeMax) errors.push("rangeMin cannot exceed rangeMax");
  } else if (kind === "roster") {
    value = { fullName: trim(row.fullName, 160), rollNumber: trim(row.rollNumber, 80), branch: trim(row.branch, 80), batch: trim(row.batch || "2028", 20) };
    for (const field of ["fullName", "rollNumber", "branch"]) if (!value[field]) errors.push(`${field} is required`);
    if (value.batch !== "2028") errors.push("batch must be 2028");
  } else return { index, value: null, errors: ["Import kind must be selections, offers, or roster"] };
  if (value.outcomeDate && Number.isNaN(Date.parse(value.outcomeDate))) errors.push("outcomeDate must be a valid date");
  if (value.selectionAnnouncedAt && Number.isNaN(Date.parse(value.selectionAnnouncedAt))) errors.push("selectionAnnouncedAt must be a valid date");
  return { index, value, errors };
}

function rowsHash(kind, rows) { return createHash("sha256").update(JSON.stringify({ kind, rows })).digest("hex"); }
function signPreview(secret, collegeId, kind, rows, expiresAt) {
  const body = Buffer.from(JSON.stringify({ collegeId, kind, hash: rowsHash(kind, rows), expiresAt })).toString("base64url");
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function verifyPreview(secret, token, collegeId, kind, rows, now = Date.now()) {
  if (typeof token !== "string" || token.length > 2048) return false;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  let actual;
  try { actual = Buffer.from(signature, "base64url"); } catch { return false; }
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload.collegeId === collegeId && payload.kind === kind && payload.hash === rowsHash(kind, rows) && payload.expiresAt > now;
  } catch { return false; }
}

module.exports = { validateImportRow, signPreview, verifyPreview };
