const express = require("express");
const mongoose = require("mongoose");
const rateLimit = require("express-rate-limit");
const { requireAuth, requireRoles } = require("../middleware/auth");
const Company = require("../models/Company");
const Drive = require("../models/Drive");
const SelectionRecord = require("../models/SelectionRecord");
const StudentRoster = require("../models/StudentRoster");
const OfferRecord = require("../models/OfferRecord");
const StudentStageEvent = require("../models/StudentStageEvent");
const PlacementUpdate = require("../models/PlacementUpdate");
const AuditLog = require("../models/AuditLog");
const BatchCoverage = require("../models/BatchCoverage");
const { normalizeName } = require("../services/rosterMatcher");
const { validateImportRow, signPreview, verifyPreview } = require("../services/adminValidation");
const { writeAudit } = require("../services/audit");
const pictSourceImport = require("../services/pictSourceImport");

const router = express.Router();
router.use(requireAuth, requireRoles("admin", "tpo"));
const importRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: "Import rate limit reached. Try again later." } });
const companyFields = ["name", "website", "description", "logoUrl", "archived"];
const driveFields = ["companyId", "driveId", "title", "batch", "recordKind", "driveType", "roleTitles", "recruitmentYear", "studentSeason", "status", "announcedAt", "dateAnnounced", "registrationOpenAt", "registrationDeadline", "driveDate", "resultDate", "eligibleBranches", "allBranchesEligible", "minimumCgpa", "tenthPercentage", "twelfthPercentage", "backlogRule", "activeBacklogsAllowed", "backlogHistoryAllowed", "maximumBacklogsAllowed", "genderRestriction", "roleEligibility", "otherEligibilityRules", "eligibilitySource", "verificationStatus", "jobDescription", "openings", "duration", "location", "workMode", "stipend", "stipendPeriod", "ppoOffered", "ppoCtc", "ppoCtcRangeMin", "ppoCtcRangeMax", "ppoCtcConditions", "fullTimeCtc", "fullTimeCtcRangeMin", "fullTimeCtcRangeMax", "compensationCurrency", "fullTimeCtcPeriod", "ppoCtcPeriod", "ctcUnit", "compensationStatus", "stages", "sourceReference", "sourceAdminNote", "furtherDriveRestriction", "restrictionScope", "eligibilitySourceReference", "published", "notes"];
const updateFields = ["batch", "companyId", "companyName", "driveId", "driveRecordId", "category", "title", "summary", "occurredAt", "scheduledAt", "sourceReference", "status"];
function pick(body, fields) { const o = {}; for (const key of fields) if (body && Object.hasOwn(body, key)) o[key] = body[key]; return o; }
function validateText(body, required) { return required.filter((key) => typeof body[key] !== "string" || !body[key].trim()); }
function normalizeCompany(name) { return String(name || "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
function badDate(v) { return v != null && v !== "" && Number.isNaN(Date.parse(v)); }
async function linkOffer(req, offer) {
  const normalized = normalizeCompany(offer.company);
  offer.companyId = null;
  offer.driveRecordId = null;
  const company = await Company.findOne({ collegeId:req.user.collegeId, normalizedName:normalized }).select("_id name").lean();
  if (company) offer.companyId = company._id;
  const drive = await Drive.findOne({ collegeId:req.user.collegeId, batch:"2028", driveId:offer.driveId, archived:{$ne:true} }).select("_id companyName companyId").lean();
  if (drive) {
    if (normalizeCompany(drive.companyName)!==normalized) throw Object.assign(new Error("Offer company does not match the linked drive"),{status:400});
    offer.driveRecordId=drive._id;
    if (!offer.companyId) offer.companyId=drive.companyId||null;
  }
  return offer;
}
async function linkSelection(req, offer) {
  if (!offer.studentRosterId || offer.selectionRecordId) return offer;
  const match = await SelectionRecord.findOne({ collegeId:req.user.collegeId, batch:"2028", company:offer.company, driveId:offer.driveId, studentRosterId:offer.studentRosterId }).select("_id").lean();
  if (match) offer.selectionRecordId=match._id;
  return offer;
}

async function pictPublicReleaseSnapshot(collegeId) {
  if (collegeId !== "PICT") throw Object.assign(new Error("This public archive release is restricted to the PICT tenant"), { status: 403 });
  const drives = await Drive.find({
    collegeId, batch: "2028", sourceCatalog: "pict_2028",
    recordKind: "internship_drive", archived: { $ne: true }
  }).sort({ companyName: 1, driveId: 1 }).lean();
  const companies = await Company.find({
    collegeId, sourceCatalog: "pict_2028", archived: { $ne: true }
  }).sort({ name: 1 }).lean();
  const [totalSelections, pendingCampusSelections, withheldSelections, selectionOnlyCohorts] = await Promise.all([
    SelectionRecord.countDocuments({ collegeId, batch: "2028", sourceMatchStatus: "matched_in_original_chat_export" }),
    SelectionRecord.countDocuments({ collegeId, batch: "2028", sourceMatchStatus: "matched_in_original_chat_export", visibility: "campus", publicationApprovalStatus: "pending" }),
    SelectionRecord.countDocuments({ collegeId, batch: "2028", sourceMatchStatus: "matched_in_original_chat_export", $or: [{ visibility: "private" }, { publicationApprovalStatus: "rejected" }] }),
    Drive.countDocuments({ collegeId, batch: "2028", sourceCatalog: "pict_2028", recordKind: "selection_only", archived: { $ne: true } })
  ]);
  const linkedCompanyNames = [...new Set(drives.map(d => d.companyName))].sort();
  const companyNames = companies.map(co => co.name).sort();
  const allHaveEvidence = drives.every(d => Array.isArray(d.sourceEvidence) && d.sourceEvidence.length > 0);
  const allDeadlinesPassed = drives.every(d => d.registrationDeadline && new Date(d.registrationDeadline).valueOf() < Date.now());
  const allClosed = drives.every(d => d.status === "closed" && d.applicationState === "deadline_passed");
  const allPending = drives.every(d => d.published === false && d.reviewStatus === "pending_review" && d.verificationStatus === "unverified");
  const allCompaniesPending = companies.every(co => co.visibility === "campus" && co.publicationApprovalStatus === "pending" && co.reviewStatus === "pending_review");
  const manifest = {
    collegeId, batch: "2028",
    companyIds: companies.map(co => String(co._id)).sort(),
    companyNames: companies.map(co => co.name).sort(),
    drives: drives.map(d => ({
      id: String(d._id), driveId: d.driveId, companyName: d.companyName,
      sourcePayloadHash: d.sourcePayloadHash || "", published: d.published,
      reviewStatus: d.reviewStatus, verificationStatus: d.verificationStatus,
      registrationDeadline: d.registrationDeadline || null,
      evidenceCount: Array.isArray(d.sourceEvidence) ? d.sourceEvidence.length : 0
    })),
    totalSelections, pendingCampusSelections, withheldSelections, selectionOnlyCohorts
  };
  const ready = drives.length === 8 && companies.length === 11 && linkedCompanyNames.length === 7
    && companyNames.length === 11 && allHaveEvidence && allDeadlinesPassed && allClosed && allPending && allCompaniesPending
    && totalSelections === 93 && pendingCampusSelections === 92 && withheldSelections === 1
    && selectionOnlyCohorts === 4;
  return {
    manifest, drives, companies, ready,
    checks: {
      detailedInternshipDrives: drives.length, companyAndOrganizerProfiles: companies.length,
      companiesWithDetailedInternshipNotices: linkedCompanyNames.length, sourceEvidencePresent: allHaveEvidence,
      allApplicationDeadlinesPassed: allDeadlinesPassed, allDrivesAlreadyClosed: allClosed,
      driveRecordsPendingPublicReview: allPending, companyProfilesPendingPublicReview: allCompaniesPending,
      sourceSelectionRecords: totalSelections, pendingCampusSelections: pendingCampusSelections,
      withheldPrivateOrRejectedSelections: withheldSelections,
      selectionOnlyCohortsKeptOutOfJobDirectory: selectionOnlyCohorts
    }
  };
}

function publicReleaseDrivePatch(drive) {
  const eligibility = drive.sourceEligibility || {};
  const criteria = Array.isArray(eligibility.academicCriteria) ? eligibility.academicCriteria : [];
  const value = metric => {
    const item = criteria.find(row => row.metric === metric);
    return item && Number.isFinite(Number(item.value)) ? Number(item.value) : null;
  };
  const stipendSource = drive.sourceStipend || {};
  const stipendPeriod = stipendSource.period === "month" ? "monthly"
    : stipendSource.period === "week" ? "weekly"
    : stipendSource.period === "one_time" ? "one_time" : "not_stated";
  const notes = String(drive.notes || "");
  const restrictions = [];
  if (notes.includes("Students who have secured an on-campus internship are not eligible.")) restrictions.push("Students who have secured an on-campus internship are not eligible.");
  if (notes.includes("Selected students cannot appear for further internship drives.")) restrictions.push("Selected students cannot appear for further internship drives.");
  const otherCriteria = [
    ...criteria.filter(row => row.metric === "codeforces_rating").map(row => row.sourceText).filter(Boolean),
    eligibility.companyCriteriaText || ""
  ].filter(Boolean).join(" ");
  const evidenceLines = (drive.sourceEvidence || []).map(row => row.lineStart + "-" + row.lineEnd).join(", ");
  return {
    published: true, reviewStatus: "reviewed", verificationStatus: "source_checked",
    status: "closed", applicationState: "deadline_passed",
    allBranchesEligible: /^All\s+(Branches|UG)$/i.test(String(drive.eligibleBranchesText || "").trim()),
    minimumCgpa: value("cgpa"), tenthPercentage: value("10th_percentage"),
    twelfthPercentage: value("12th_percentage") ?? value("12th_or_diploma_percentage"),
    backlogRule: eligibility.backlogRule?.sourceText || "",
    duration: typeof drive.sourceDuration === "string" ? drive.sourceDuration : "",
    stipend: typeof stipendSource.amount === "number" && Number.isFinite(stipendSource.amount) ? stipendSource.amount : null,
    stipendPeriod, compensationCurrency: stipendSource.currency || "INR",
    ppoOffered: typeof drive.sourcePpoMention === "string" && drive.sourcePpoMention.trim() ? drive.sourcePpoMention : "not_stated",
    otherEligibilityRules: otherCriteria,
    furtherDriveRestriction: restrictions.join(" "),
    restrictionScope: restrictions.length ? drive.companyName + " notice only; not a batch-wide rule." : "",
    eligibilitySource: "Source-cited student-shared notice; official TPO confirmation may still be pending.",
    sourceReference: evidenceLines ? "Supplied PICT 2028 placement chat; source message lines " + evidenceLines + "." : "Supplied PICT 2028 placement source; line evidence not available."
  };
}

router.get("/companies", async (req,res,next)=>{ try { const q={collegeId:req.user.collegeId}; if(req.query.archived!=="true")q.archived={$ne:true}; const data=await Company.find(q).sort({name:1}).limit(500).lean();res.json({data}); }catch(e){next(e);} });

// Source-derived PICT catalog and provenance workflows are isolated from the
// legacy selection import, which must never be used to reinsert these records.
router.post("/source-imports/preview", importRateLimit, async (req,res,next)=>{try{const {kind,records}=req.body||{};if(req.user.collegeId!=="PICT")return res.status(403).json({message:"This source import is restricted to the PICT tenant"});if(!["companies","drives","cohorts","source_patch"].includes(kind))return res.status(400).json({message:"Unsupported source import operation"});const result=await pictSourceImport.preview({collegeId:req.user.collegeId,kind,records});res.json(result);}catch(e){next(e);}});
router.post("/source-imports/confirm", importRateLimit, async (req,res,next)=>{try{const {kind,records,previewToken,backupReference}=req.body||{};if(req.user.collegeId!=="PICT")return res.status(403).json({message:"This source import is restricted to the PICT tenant"});if(!["companies","drives","cohorts","source_patch"].includes(kind)||!Array.isArray(records))return res.status(400).json({message:"Invalid source import confirmation"});const result=await pictSourceImport.confirm({req,kind,records,previewToken,backupReference});res.json({message:"Source import confirmed",...result});}catch(e){next(e);}});

router.post("/companies", async(req,res,next)=>{try{const b=pick(req.body,companyFields);if(validateText(b,["name"]).length)return res.status(400).json({message:"Company name is required"});if(b.website&&!/^https?:\/\//i.test(b.website))return res.status(400).json({message:"Website must start with http:// or https://"});const row=await Company.create({collegeId:req.user.collegeId,...b,normalizedName:normalizeCompany(b.name)});await writeAudit({req,action:"create",entityType:"Company",entityId:row._id,summary:`Created company ${row.name}`});res.status(201).json({data:row});}catch(e){if(e.code===11000)return res.status(409).json({message:"A company with that name already exists"});next(e);}});
router.patch("/companies/:id",async(req,res,next)=>{try{const b=pick(req.body,companyFields);delete b.archived;if(!Object.keys(b).length)return res.status(400).json({message:"No editable company fields supplied"});if(b.name){b.normalizedName=normalizeCompany(b.name);}if(b.website&&!/^https?:\/\//i.test(b.website))return res.status(400).json({message:"Website must start with http:// or https://"});const row=await Company.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},b,{returnDocument:"after",runValidators:true});if(!row)return res.status(404).json({message:"Company not found"});await writeAudit({req,action:"update",entityType:"Company",entityId:row._id,summary:`Updated company ${row.name}`,changes:Object.keys(b)});res.json({data:row});}catch(e){next(e);}});
router.post("/companies/:id/archive",async(req,res,next)=>{try{if(req.body?.confirmed!==true)return res.status(400).json({message:"Set confirmed=true to archive this company"});const row=await Company.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},{$set:{archived:true}},{returnDocument:"after"});if(!row)return res.status(404).json({message:"Company not found"});await Drive.updateMany({collegeId:req.user.collegeId,companyId:row._id},{$set:{published:false}});await writeAudit({req,action:"archive",entityType:"Company",entityId:row._id,summary:`Archived company ${row.name}`});res.json({data:row});}catch(e){next(e);}});

router.get("/drives",async(req,res,next)=>{try{const q={collegeId:req.user.collegeId};if(req.query.batch)q.batch=String(req.query.batch).slice(0,20);if(req.query.companyId)q.companyId=req.query.companyId;if(req.query.archived!=="true")q.archived={$ne:true};const data=await Drive.find(q).sort({driveDate:-1,createdAt:-1}).limit(500).lean();res.json({data});}catch(e){next(e);}});
async function drivePayload(req,res){const b=pick(req.body,driveFields);if(validateText(b,["driveId"]).length)return res.status(400).json({message:"driveId is required"});if(b.batch&&String(b.batch)!=="2028")return res.status(400).json({message:"This portal only accepts batch 2028 records"});if(b.companyId){const co=await Company.findOne({_id:b.companyId,collegeId:req.user.collegeId,archived:{$ne:true}}).lean();if(!co)return res.status(400).json({message:"Choose an active company in this college"});b.companyName=co.name;}else if(req.body.companyName){const co=await Company.findOne({collegeId:req.user.collegeId,normalizedName:normalizeCompany(req.body.companyName),archived:{$ne:true}}).lean();if(!co)return res.status(400).json({message:"Create or select a company first"});b.companyId=co._id;b.companyName=co.name;}else return res.status(400).json({message:"companyId is required"});for(const field of ["announcedAt","dateAnnounced","registrationOpenAt","registrationDeadline","driveDate","resultDate"])if(badDate(b[field]))return res.status(400).json({message:`${field} must be a valid date`});if(b.minimumCgpa!=null&&(Number(b.minimumCgpa)<0||Number(b.minimumCgpa)>10))return res.status(400).json({message:"minimumCgpa must be between 0 and 10"});for(const f of ["eligibleBranches","roleTitles","stages"])if(b[f]!=null&&!Array.isArray(b[f]))return res.status(400).json({message:`${f} must be a list`});return b;}
router.post("/drives",async(req,res,next)=>{try{const b=await drivePayload(req,res);if(!b||res.headersSent)return;const row=await Drive.create({collegeId:req.user.collegeId,batch:"2028",...b});await writeAudit({req,action:"create",entityType:"Drive",entityId:row._id,summary:`Created drive ${row.driveId} for ${row.companyName}`});res.status(201).json({data:row});}catch(e){if(e.code===11000)return res.status(409).json({message:"driveId already exists for this college"});next(e);}});
router.patch("/drives/:id",async(req,res,next)=>{try{const b=await drivePayload(req,res);if(!b||res.headersSent)return;delete b.batch;const row=await Drive.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},b,{returnDocument:"after",runValidators:true});if(!row)return res.status(404).json({message:"Drive not found"});await writeAudit({req,action:"update",entityType:"Drive",entityId:row._id,summary:`Updated drive ${row.driveId}`,changes:Object.keys(b)});res.json({data:row});}catch(e){next(e);}});
router.post("/drives/:id/archive",async(req,res,next)=>{try{if(req.body?.confirmed!==true)return res.status(400).json({message:"Set confirmed=true to archive this drive"});const row=await Drive.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},{$set:{published:false,archived:true}},{returnDocument:"after"});if(!row)return res.status(404).json({message:"Drive not found"});await writeAudit({req,action:"archive",entityType:"Drive",entityId:row._id,summary:`Archived drive ${row.driveId}`});res.json({data:row});}catch(e){next(e);}});

router.get("/updates",async(req,res,next)=>{try{const data=await PlacementUpdate.find({collegeId:req.user.collegeId,batch:"2028"}).sort({occurredAt:-1}).limit(500).lean();res.json({data});}catch(e){next(e);}});
router.post("/updates",async(req,res,next)=>{try{const b=pick(req.body,updateFields);const missing=validateText(b,["companyName","category","title","summary"]);if(missing.length)return res.status(400).json({message:`Required fields missing: ${missing.join(", ")}`});if(badDate(b.occurredAt)||!b.occurredAt)return res.status(400).json({message:"occurredAt must be a valid date"});if(b.status==="scheduled"&&(!b.scheduledAt||badDate(b.scheduledAt)||Date.parse(b.scheduledAt)<=Date.now()))return res.status(400).json({message:"Scheduled updates need a future scheduledAt date"});if(b.companyId){const co=await Company.findOne({_id:b.companyId,collegeId:req.user.collegeId}).lean();if(!co)return res.status(400).json({message:"Company not found"});b.companyName=co.name;}const updateId=`UPD-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;const row=await PlacementUpdate.create({collegeId:req.user.collegeId,updateId,batch:"2028",...b,createdBy:req.user._id,updatedBy:req.user._id,publishedAt:b.status==="published"?new Date():null});await writeAudit({req,action:b.status==="published"?"publish":"create",entityType:"PlacementUpdate",entityId:row._id,summary:`${b.status} update ${row.updateId}`});res.status(201).json({data:row});}catch(e){next(e);}});
router.patch("/updates/:id",async(req,res,next)=>{try{const b=pick(req.body,updateFields);const old=await PlacementUpdate.findOne({_id:req.params.id,collegeId:req.user.collegeId});if(!old)return res.status(404).json({message:"Update not found"});if(b.status==="scheduled"&&(!b.scheduledAt||badDate(b.scheduledAt)||Date.parse(b.scheduledAt)<=Date.now()))return res.status(400).json({message:"Scheduled updates need a future scheduledAt date"});if(b.companyId){const co=await Company.findOne({_id:b.companyId,collegeId:req.user.collegeId}).lean();if(!co)return res.status(400).json({message:"Company not found"});b.companyName=co.name;}if(b.status==="published"&&old.status!=="published")b.publishedAt=new Date();if(b.status==="archived")b.publishedAt=old.publishedAt; b.updatedBy=req.user._id;Object.assign(old,b);await old.save();await writeAudit({req,action:b.status==="published"?"publish":b.status==="archived"?"archive":"update",entityType:"PlacementUpdate",entityId:old._id,summary:`${old.status} update ${old.updateId}`,changes:Object.keys(b)});res.json({data:old});}catch(e){next(e);}});

router.get("/offers",async(req,res,next)=>{try{const q={collegeId:req.user.collegeId,batch:"2028"};if(req.query.company)q.company=String(req.query.company).slice(0,120);if(req.query.driveId)q.driveId=String(req.query.driveId).slice(0,160);const page=Math.max(1,parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,parseInt(req.query.limit,10)||30));const [data,total]=await Promise.all([OfferRecord.find(q).sort({outcomeDate:-1,company:1}).skip((page-1)*limit).limit(limit).lean(),OfferRecord.countDocuments(q)]);res.json({data,total,page,limit,totalPages:Math.ceil(total/limit)});}catch(e){next(e);}});
router.get("/stage-events",async(req,res,next)=>{try{const q={collegeId:req.user.collegeId,batch:"2028"};if(req.query.company)q.company=String(req.query.company).slice(0,120);if(req.query.driveId)q.driveId=String(req.query.driveId).slice(0,160);if(req.query.verificationStatus)q.verificationStatus=String(req.query.verificationStatus);const page=Math.max(1,parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,parseInt(req.query.limit,10)||30));const [data,total]=await Promise.all([StudentStageEvent.find(q).sort({occurredAt:-1,createdAt:-1}).skip((page-1)*limit).limit(limit).lean(),StudentStageEvent.countDocuments(q)]);res.json({data,total,page,limit,totalPages:Math.ceil(total/limit)});}catch(e){next(e);}});
router.post("/stage-events",async(req,res,next)=>{try{const b=pick(req.body,["eventId","studentRosterId","selectionRecordId","company","driveId","stage","stageOrder","status","occurredAt","sourceReference","verificationStatus","visibility","publicationApprovalStatus"]);for(const f of ["eventId","studentRosterId","company","driveId","stage"])if(!b[f])return res.status(400).json({message:`${f} is required`});if(b.occurredAt&&badDate(b.occurredAt))return res.status(400).json({message:"occurredAt must be a valid date"});const student=await StudentRoster.findOne({_id:b.studentRosterId,collegeId:req.user.collegeId,batch:"2028"}).select("_id").lean();if(!student)return res.status(400).json({message:"Student must be a verified roster identity"});const company=await Company.findOne({collegeId:req.user.collegeId,normalizedName:normalizeName(b.company),archived:{$ne:true}}).select("_id name").lean();if(!company)return res.status(400).json({message:"Company must match an active company"});const drive=await Drive.findOne({collegeId:req.user.collegeId,batch:"2028",driveId:b.driveId,companyId:company._id,archived:{$ne:true}}).select("_id").lean();if(!drive)return res.status(400).json({message:"Drive must belong to the selected company"});if(b.selectionRecordId&&!await SelectionRecord.exists({_id:b.selectionRecordId,collegeId:req.user.collegeId,batch:"2028",studentRosterId:b.studentRosterId,company:b.company,driveId:b.driveId}))return res.status(400).json({message:"Selection record must match this roster identity and drive"});const row=await StudentStageEvent.create({collegeId:req.user.collegeId,batch:"2028",...b,companyId:company._id,driveRecordId:drive._id,createdBy:req.user._id});await writeAudit({req,action:"create",entityType:"StudentStageEvent",entityId:row._id,summary:"Created candidate stage event",changes:["stage","stageOrder","status","studentRosterId","driveId"]});res.status(201).json({data:row});}catch(e){if(e.code===11000)return res.status(409).json({message:"eventId already exists"});next(e);}});
router.patch("/stage-events/:id",async(req,res,next)=>{try{const b=pick(req.body,["stage","stageOrder","status","occurredAt","sourceReference","verificationStatus","visibility","publicationApprovalStatus"]);if(!Object.keys(b).length)return res.status(400).json({message:"No editable stage-event fields supplied"});if(b.occurredAt&&badDate(b.occurredAt))return res.status(400).json({message:"occurredAt must be a valid date"});const row=await StudentStageEvent.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId,batch:"2028"},b,{returnDocument:"after",runValidators:true});if(!row)return res.status(404).json({message:"Stage event not found"});await writeAudit({req,action:"update",entityType:"StudentStageEvent",entityId:row._id,summary:"Updated candidate stage event",changes:Object.keys(b)});res.json({data:row});}catch(e){next(e);}});
router.post("/offers",async(req,res,next)=>{try{const b=pick(req.body,["recordId","studentRosterId","studentNameSnapshot","companyId","company","driveId","selectionRecordId","offerType","sourceType","status","outcomeDate","amount","rangeMin","rangeMax","currency","compensationPeriod","amountUnit","compensationStatus","sourceReference","verificationStatus","visibility","publicationApprovalStatus"]);for(const f of ["recordId","company","driveId","offerType"])if(!b[f])return res.status(400).json({message:`${f} is required`});if(!["ppo","full_time"].includes(b.offerType))return res.status(400).json({message:"offerType must be ppo or full_time"});await linkOffer(req,b);if(b.studentRosterId){const student=await StudentRoster.findOne({_id:b.studentRosterId,collegeId:req.user.collegeId,batch:"2028"}).select("_id fullName").lean();if(!student)return res.status(400).json({message:"Student must be a verified roster identity"});if(!b.studentNameSnapshot)b.studentNameSnapshot=student.fullName;}await linkSelection(req,b);const row=await OfferRecord.create({collegeId:req.user.collegeId,batch:"2028",...b,visibility:b.visibility||"campus",publicationApprovalStatus:b.publicationApprovalStatus||"pending"});await writeAudit({req,action:"create",entityType:"OfferRecord",entityId:row._id,summary:`Created ${row.offerType} outcome ${row.recordId}`});res.status(201).json({data:row});}catch(e){if(e.code===11000)return res.status(409).json({message:"recordId already exists"});next(e);}});
router.patch("/offers/:id",async(req,res,next)=>{try{const b=pick(req.body,["company","driveId","studentRosterId","studentNameSnapshot","offerType","sourceType","status","outcomeDate","amount","rangeMin","rangeMax","currency","compensationPeriod","amountUnit","compensationStatus","sourceReference","verificationStatus"]);if(b.company&&b.driveId)await linkOffer(req,b);if(b.studentRosterId){const student=await StudentRoster.findOne({_id:b.studentRosterId,collegeId:req.user.collegeId,batch:"2028"}).select("_id fullName").lean();if(!student)return res.status(400).json({message:"Student must be a verified roster identity"});if(!b.studentNameSnapshot)b.studentNameSnapshot=student.fullName;}if(b.company&&b.driveId)await linkSelection(req,b);const row=await OfferRecord.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},b,{returnDocument:"after",runValidators:true});if(!row)return res.status(404).json({message:"Offer not found"});await writeAudit({req,action:"update",entityType:"OfferRecord",entityId:row._id,summary:`Updated offer ${row.recordId}`,changes:Object.keys(b)});res.json({data:row});}catch(e){next(e);}});
router.patch("/offers/:id/approval",async(req,res,next)=>{try{const {publicationApprovalStatus,visibility}=req.body||{};if(!["pending","approved","rejected"].includes(publicationApprovalStatus)||!['campus','public','private'].includes(visibility))return res.status(400).json({message:"Invalid approval or visibility"});const row=await OfferRecord.findOneAndUpdate({_id:req.params.id,collegeId:req.user.collegeId},{publicationApprovalStatus,visibility,publicationApprovedBy:publicationApprovalStatus==="approved"?req.user._id:null,publicationApprovedAt:publicationApprovalStatus==="approved"?new Date():null},{returnDocument:"after",runValidators:true});if(!row)return res.status(404).json({message:"Offer not found"});await writeAudit({req,action:"offer_approval",entityType:"OfferRecord",entityId:row._id,summary:`Set offer ${row.recordId} ${publicationApprovalStatus}/${visibility}`});res.json({data:row});}catch(e){next(e);}});

router.post("/imports/preview",importRateLimit,async(req,res,next)=>{try{const {kind,records}=req.body||{};if(!["selections","offers","roster"].includes(kind)||!Array.isArray(records)||!records.length)return res.status(400).json({message:"Provide kind (selections, offers, roster) and a non-empty records array"});if(records.length>5000)return res.status(413).json({message:"Preview is limited to 5,000 rows"});const rows=records.map((r,i)=>validateImportRow(kind,r,i));const seen=new Set();for(const row of rows){if(row.errors.length)continue;const id=kind==="roster"?row.value.rollNumber:row.value.recordId;const key=kind==="roster"?`${row.value.batch}:${id}`:id;if(seen.has(key))row.errors.push("Duplicate key within this file");else seen.add(key);}const valid=rows.filter(r=>!r.errors.length).map(r=>r.value);let existing=[];if(kind==="selections"){const ids=valid.map(x=>x.recordId);existing=await SelectionRecord.find({collegeId:req.user.collegeId,recordId:{$in:ids}}).distinct("recordId");}else if(kind==="offers"){existing=await OfferRecord.find({collegeId:req.user.collegeId,recordId:{$in:valid.map(x=>x.recordId)}}).distinct("recordId");}else{const ids=valid.map(x=>x.rollNumber);existing=await StudentRoster.find({collegeId:req.user.collegeId,batch:"2028",rollNumber:{$in:ids}}).distinct("rollNumber");}const token=valid.length?signPreview(process.env.JWT_SECRET,req.user.collegeId,kind,valid,Date.now()+10*60*1000):null;res.json({kind,total:records.length,validCount:valid.length,errorCount:rows.filter(r=>r.errors.length).length,existingCount:existing.length,errors:rows.filter(r=>r.errors.length).map(r=>({row:r.index+1,errors:r.errors})),duplicates:existing,previewRecords:valid,previewToken:token,expiresInSeconds:600});}catch(e){next(e);}});
router.post("/imports/confirm",importRateLimit,async(req,res,next)=>{try{const {kind,records,previewToken}=req.body||{};if(!["selections","offers","roster"].includes(kind)||!Array.isArray(records)||!verifyPreview(process.env.JWT_SECRET,previewToken,req.user.collegeId,kind,records))return res.status(400).json({message:"Preview token is invalid or expired; preview this exact file again"});let result;if(kind==="selections"){const docs=records.map(v=>({collegeId:req.user.collegeId,batch:"2028",recordId:v.recordId,studentNameSnapshot:v.studentName,studentId:null,studentRosterId:null,rollNumber:null,branch:null,branchAttributionStatus:"pending_official_student_master_match",company:v.company,driveId:v.driveId,driveTitleOrRole:v.driveTitleOrRole,selectionType:v.selectionType,selectionStatus:v.selectionStatus,selectionAnnouncedAt:v.selectionAnnouncedAt||null,selectionAnnouncementReference:v.sourceReference,sourceGroup:v.sourceGroup,sourceGroupIsBranchSpecific:false,visibility:"campus",publicationApprovalStatus:"pending"}));const r=await SelectionRecord.bulkWrite(docs.map(d=>({updateOne:{filter:{collegeId:req.user.collegeId,recordId:d.recordId},update:{$setOnInsert:d},upsert:true}})),{ordered:false});result={inserted:r.upsertedCount,existing:r.matchedCount};}
else if(kind==="offers"){const docs=[];for(const v of records){let studentRosterId=null;if(v.studentNameSnapshot){const matches=await StudentRoster.find({collegeId:req.user.collegeId,batch:"2028",normalizedName:normalizeName(v.studentNameSnapshot)}).select("_id").limit(2).lean();if(matches.length===1)studentRosterId=matches[0]._id;}const linked=await linkOffer(req,{...v});const linkedSelection=await linkSelection(req,{...v,studentRosterId});docs.push({...v,collegeId:req.user.collegeId,batch:"2028",studentRosterId,selectionRecordId:linkedSelection.selectionRecordId||null,companyId:linked.companyId||null,driveRecordId:linked.driveRecordId||null,visibility:"campus",publicationApprovalStatus:"pending"});}const r=await OfferRecord.bulkWrite(docs.map(d=>({updateOne:{filter:{collegeId:req.user.collegeId,recordId:d.recordId},update:{$setOnInsert:d},upsert:true}})),{ordered:false});result={inserted:r.upsertedCount,existing:r.matchedCount};}
else{const docs=records.map(v=>({collegeId:req.user.collegeId,batch:v.batch,fullName:v.fullName,normalizedName:normalizeName(v.fullName),rollNumber:v.rollNumber,branch:v.branch,importedBy:req.user._id,sourceFile:"official student masterlist"}));const r=await StudentRoster.bulkWrite(docs.map(d=>({updateOne:{filter:{collegeId:d.collegeId,batch:d.batch,rollNumber:d.rollNumber},update:{$set:d},upsert:true}})),{ordered:false});result={inserted:r.upsertedCount,updated:r.modifiedCount};}
await writeAudit({req,action:"import_confirm",entityType:kind,entityId:`batch-${Date.now()}`,summary:`Confirmed ${kind} import: ${records.length} rows`,changes:result});res.status(201).json({message:"Import confirmed",...result});}catch(e){next(e);}});

router.get("/audit",async(req,res,next)=>{try{const page=Math.max(1,parseInt(req.query.page,10)||1),limit=Math.min(100,Math.max(1,parseInt(req.query.limit,10)||50));const [data,total]=await Promise.all([AuditLog.find({collegeId:req.user.collegeId}).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).populate("actorId","fullName role").lean(),AuditLog.countDocuments({collegeId:req.user.collegeId})]);res.json({data,total,page,limit,totalPages:Math.ceil(total/limit)});}catch(e){next(e);}});
router.get("/coverage",async(req,res,next)=>{try{const data=await BatchCoverage.findOne({collegeId:req.user.collegeId,batch:"2028"}).lean();res.json({data:data||{batch:"2028",outcomesComplete:false,sourceDescription:""}});}catch(e){next(e);}});
router.put("/coverage",async(req,res,next)=>{try{if(typeof req.body?.outcomesComplete!=="boolean")return res.status(400).json({message:"outcomesComplete must be true or false"});const data=await BatchCoverage.findOneAndUpdate({collegeId:req.user.collegeId,batch:"2028"},{outcomesComplete:req.body.outcomesComplete,sourceDescription:String(req.body.sourceDescription||"").slice(0,1000),updatedBy:req.user._id},{returnDocument:"after",upsert:true,runValidators:true});await writeAudit({req,action:"coverage_update",entityType:"BatchCoverage",entityId:data._id,summary:`Set outcome data completeness to ${data.outcomesComplete}`});res.json({data});}catch(e){next(e);}});

router.get("/source-publication/preview", async (req,res,next)=>{try{
  const snapshot=await pictPublicReleaseSnapshot(req.user.collegeId);
  const previewToken=snapshot.ready?signPreview(process.env.JWT_SECRET,req.user.collegeId,"pict_public_release",snapshot.manifest,Date.now()+10*60*1000):null;
  res.json({
    ready:snapshot.ready, checks:snapshot.checks,
    companies:snapshot.companies.map(co=>({name:co.name,organizationType:co.organizationType,identityVerificationStatus:co.identityVerificationStatus})),
    drives:snapshot.drives.map(d=>({
      driveId:d.driveId,companyName:d.companyName,title:d.title,academicPeriod:d.sourceAcademicPeriod,
      academicPeriodBasis:d.academicPeriodBasis,driveDate:d.driveDate||null,noticeDate:d.dateAnnounced||d.announcedAt||null,
      registrationDeadline:d.registrationDeadline,applicationState:d.applicationState,status:d.status,
      branchesAsStated:d.eligibleBranchesText,sourceEvidenceCount:d.sourceEvidence?.length||0,
      stipendSourceText:d.sourceStipend?.sourceText||"Not disclosed"
    })),
    studentDataPolicy:"No individual student names, roll numbers or branches are exposed by this public release. The 92 pending source records are used only for anonymous company-level counts with small groups suppressed. The one private/rejected selection stays excluded.",
    cohortPolicy:"Four selection-only cohorts are not published as internship opportunities.",
    publicationPolicy:"Only eight detailed historical internship notices and their seven linked company profiles will be made public. They remain labelled source-checked, not officially TPO-verified.",
    previewToken
  });
}catch(e){next(e);}});

router.post("/source-publication/confirm", async (req,res,next)=>{let session=null;try{
  if(req.user.collegeId!=="PICT")return res.status(403).json({message:"This release is restricted to the PICT tenant"});
  const snapshot=await pictPublicReleaseSnapshot(req.user.collegeId);
  if(!snapshot.ready)return res.status(409).json({message:"The source catalog no longer matches the expected release manifest. Refresh the preview and review the differences."});
  if(!verifyPreview(process.env.JWT_SECRET,req.body?.previewToken,req.user.collegeId,"pict_public_release",snapshot.manifest))return res.status(400).json({message:"Release preview expired or does not match the current catalog. Preview again."});
  session=await mongoose.startSession();
  let changedCompanies=0,changedDrives=0;
  await session.withTransaction(async()=>{
    const companyResult=await Company.updateMany(
      {_id:{$in:snapshot.companies.map(co=>co._id)},collegeId:req.user.collegeId,sourceCatalog:"pict_2028",visibility:"campus",publicationApprovalStatus:"pending",reviewStatus:"pending_review"},
      {$set:{visibility:"public",publicationApprovalStatus:"approved",reviewStatus:"reviewed"}},
      {session}
    );
    if(companyResult.matchedCount!==11||companyResult.modifiedCount!==11)throw Object.assign(new Error("Company publication count changed; release rolled back"),{status:409});
    changedCompanies=companyResult.modifiedCount;
    for(const drive of snapshot.drives){
      const result=await Drive.updateOne(
        {_id:drive._id,collegeId:req.user.collegeId,sourceCatalog:"pict_2028",recordKind:"internship_drive",published:false,reviewStatus:"pending_review",verificationStatus:"unverified",archived:{$ne:true}},
        {$set:publicReleaseDrivePatch(drive)},
        {session,runValidators:true}
      );
      if(result.matchedCount!==1||result.modifiedCount!==1)throw Object.assign(new Error("Drive " + drive.driveId + " changed during release; transaction rolled back"),{status:409});
      changedDrives+=result.modifiedCount;
    }
    await AuditLog.create([
      {collegeId:req.user.collegeId,dataOrigin:"production",actorId:req.user._id,actorLabel:req.user.fullName||"",action:"public_catalog_release",entityType:"Company",entityId:"pict-2028-source-cited-company-catalog",summary:"Published eleven source-listed company/organiser profiles; identity verification remains separately labelled as pending.",changes:{publishedCompanies:snapshot.companies.map(co=>co.name),count:changedCompanies,identityVerificationStatus:"unchanged_pending_official_verification",companiesWithDetailedInternshipNotices:7,selectionOnlyCompanyEntries:["BMC Helix","BNY","Mastercard"],competitionOrganizerEntries:["Dell Technologies"]}},
      {collegeId:req.user.collegeId,dataOrigin:"production",actorId:req.user._id,actorLabel:req.user.fullName||"",action:"public_drive_release",entityType:"Drive",entityId:"pict-2028-historical-internship-notices",summary:"Published eight source-checked historical internship notices. All remain closed; four selection-only cohorts were not published as opportunity listings.",changes:{publishedDriveIds:snapshot.drives.map(d=>d.driveId),count:changedDrives,applicationState:"deadline_passed",status:"closed",driveDate:"left unchanged where not supplied",sourceEvidence:"preserved",studentSelectionRecords:"unchanged"}}
    ],{session,ordered:true});
  });
  res.json({message:"Public PICT 2028 source-cited archive released",companyAndOrganizerProfilesPublished:changedCompanies,detailedInternshipDrivesPublished:changedDrives,selectionOnlyCohortsPublished:0,studentSelectionRecordsModified:0,studentNamesPublished:0});
}catch(e){next(e);}finally{if(session)await session.endSession();}});

module.exports = router;
