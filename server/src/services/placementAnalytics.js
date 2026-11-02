const { numericStats } = require("./analytics");

function normalizedStatus(value) { return String(value || "unknown").toLowerCase().replace(/[^a-z0-9]+/g, "_"); }
function uniqueRosterIds(rows) { return new Set(rows.map(row => row.studentRosterId && String(row.studentRosterId)).filter(Boolean)); }
function groupBy(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}
function distributionBands(values, bandCount = 4) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return [];
  const count = Math.min(bandCount, sorted.length);
  const size = Math.ceil(sorted.length / count);
  return Array.from({ length: count }, (_, i) => {
    const part = sorted.slice(i * size, (i + 1) * size);
    return part.length ? { band: `${part[0]}–${part[part.length - 1]}`, low: part[0], high: part[part.length - 1], count: part.length } : null;
  }).filter(Boolean);
}
function numericGroups(rows, amount, unit) {
  return [...groupBy(rows.filter(row => Number.isFinite(amount(row))), unit).entries()].map(([group, items]) => {
    const values = items.map(amount);
    return { group, ...numericStats(values), bands: distributionBands(values) };
  });
}

function selectionAnalytics(selections, offers, drives, branchByRosterId = new Map(), stageEvents = []) {
  const byCompany = new Map();
  const ensureCompany = name => {
    if (!byCompany.has(name)) byCompany.set(name, { company: name, internshipSelections: 0, shortlisted: 0, selected: 0, fullTimeOffers: 0, ppoOffers: 0, newHires: 0, ppoConversions: 0, rosterMatchedStudents: 0 });
    return byCompany.get(name);
  };
  const shortlist = selections.filter(row => normalizedStatus(row.selectionStatus).includes("shortlist"));
  const selected = selections.filter(row => /selected|offer|placed|hired|accepted/.test(normalizedStatus(row.selectionStatus)));
  const internship = selections.filter(row => String(row.selectionType || "").toLowerCase().includes("intern"));
  for (const row of selections) {
    const item = ensureCompany(row.company || "Unknown");
    if (String(row.selectionType || "").toLowerCase().includes("intern")) item.internshipSelections++;
    if (normalizedStatus(row.selectionStatus).includes("shortlist")) item.shortlisted++;
    if (/selected|offer|placed|hired|accepted/.test(normalizedStatus(row.selectionStatus))) item.selected++;
  }
  for (const row of offers) {
    const item = ensureCompany(row.company || "Unknown");
    if (row.offerType === "ppo") item.ppoOffers++;
    if (row.offerType === "full_time") item.fullTimeOffers++;
    if (row.offerType === "full_time" && row.sourceType === "new_hire") item.newHires++;
    if (row.offerType === "ppo" && row.sourceType === "ppo_conversion") item.ppoConversions++;
  }
  for (const [name, rows] of groupBy(selections.filter(row => row.studentRosterId), row => row.company || "Unknown")) {
    ensureCompany(name).rosterMatchedStudents = uniqueRosterIds(rows).size;
  }

  const statusGroups = [...groupBy(selections, row => normalizedStatus(row.selectionStatus)).entries()]
    .map(([status, rows]) => ({ status, records: rows.length, rosterMatchedStudents: uniqueRosterIds(rows).size }))
    .sort((a, b) => a.status.localeCompare(b.status));
  const offerStatusGroups = [...groupBy(offers, row => `${row.offerType || "unknown"}|${normalizedStatus(row.status)}`).entries()]
    .map(([status, rows]) => ({ status, records: rows.length, rosterMatchedStudents: uniqueRosterIds(rows).size }))
    .sort((a, b) => a.status.localeCompare(b.status));

  const internshipPairs = new Set(internship.filter(row => row.studentRosterId).map(row => `${row.studentRosterId}|${row.company}|${row.driveId}`));
  const ppoConversionRows = offers.filter(row => row.offerType === "ppo" && row.sourceType === "ppo_conversion" && row.studentRosterId && internshipPairs.has(`${row.studentRosterId}|${row.company}|${row.driveId}`));
  const convertedStudents = uniqueRosterIds(ppoConversionRows);

  const branchRows = new Map();
  const getBranch = branch => {
    if (!branchRows.has(branch)) branchRows.set(branch, { branch, internshipSelections: 0, shortlisted: 0, selected: 0, ppoOffers: 0, fullTimeOffers: 0, newHires: 0, rosterMatchedStudents: 0 });
    return branchRows.get(branch);
  };
  for (const row of selections) {
    if (row.branchAttributionStatus !== "verified_official_roster" || !row.studentRosterId) continue;
    const branch = branchByRosterId.get(String(row.studentRosterId));
    if (!branch) continue;
    const item = getBranch(branch);
    if (String(row.selectionType || "").toLowerCase().includes("intern")) item.internshipSelections++;
    if (normalizedStatus(row.selectionStatus).includes("shortlist")) item.shortlisted++;
    if (/selected|offer|placed|hired|accepted/.test(normalizedStatus(row.selectionStatus))) item.selected++;
  }
  for (const row of offers) {
    if (!row.studentRosterId) continue;
    const branch = branchByRosterId.get(String(row.studentRosterId));
    if (!branch) continue;
    const item = getBranch(branch);
    if (row.offerType === "ppo") item.ppoOffers++;
    if (row.offerType === "full_time") item.fullTimeOffers++;
    if (row.offerType === "full_time" && row.sourceType === "new_hire") item.newHires++;
  }
  for (const [branch, rows] of branchRows) {
    const ids = new Set([...selections, ...offers].filter(row => row.studentRosterId && branchByRosterId.get(String(row.studentRosterId)) === branch).map(row => String(row.studentRosterId)));
    branchRows.get(branch).rosterMatchedStudents = ids.size;
  }

  const stageGroups = new Map();
  for (const drive of drives) for (const stage of drive.stages || []) {
    const name = String(stage.name || stage.title || "Unnamed stage").trim();
    const status = normalizedStatus(stage.status);
    const key = `${name}|${status}`;
    stageGroups.set(key, (stageGroups.get(key) || 0) + 1);
  }
  const driveStageBreakdown = [...stageGroups.entries()].map(([key, drivesCount]) => {
    const [stage, status] = key.split("|");
    return { stage, status, drives: drivesCount, metric: "drives_with_stage_definition" };
  }).sort((a, b) => a.stage.localeCompare(b.stage) || a.status.localeCompare(b.status));
  const recordedStages = [...groupBy(stageEvents, row => `${String(row.stage || "Unknown").trim()}|${normalizedStatus(row.status)}`).entries()]
    .map(([key, rows]) => {
      const [stage, status] = key.split("|");
      return { stage, stageOrder: Math.min(...rows.map(row => Number.isFinite(row.stageOrder) ? row.stageOrder : 0)), status, eventRecords: rows.length, uniqueStudents: uniqueRosterIds(rows).size, metric: "recorded_student_stage_events" };
    })
    .sort((a, b) => a.stageOrder - b.stageOrder || a.stage.localeCompare(b.stage) || a.status.localeCompare(b.status));
  const recordedStageByCompany = [...groupBy(stageEvents, row => row.company || "Unknown").entries()].map(([company, rows]) => ({ company, eventRecords: rows.length, uniqueStudents: uniqueRosterIds(rows).size }));
  const recordedStageByBranch = [...groupBy(stageEvents.filter(row => row.studentRosterId && branchByRosterId.has(String(row.studentRosterId))), row => branchByRosterId.get(String(row.studentRosterId))).entries()].map(([branch, rows]) => ({ branch, eventRecords: rows.length, uniqueStudents: uniqueRosterIds(rows).size }));
  const recordedStageFunnel = [...groupBy(stageEvents, row => `${Number.isFinite(row.stageOrder) ? row.stageOrder : 0}|${String(row.stage || "Unknown").trim()}`).entries()]
    .map(([key, rows]) => {
      const separator = key.indexOf("|");
      return { stageOrder: Number(key.slice(0, separator)), stage: key.slice(separator + 1), eventRecords: rows.length, uniqueStudents: uniqueRosterIds(rows).size };
    })
    .sort((a, b) => a.stageOrder - b.stageOrder || a.stage.localeCompare(b.stage));
  const selectedStudents = uniqueRosterIds(selected);
  return {
    byCompany: [...byCompany.values()].sort((a, b) => b.fullTimeOffers + b.ppoOffers + b.selected - (a.fullTimeOffers + a.ppoOffers + a.selected) || a.company.localeCompare(b.company)),
    byBranch: [...branchRows.values()].sort((a, b) => a.branch.localeCompare(b.branch)),
    selectionStatusBreakdown: statusGroups,
    offerStatusBreakdown: offerStatusGroups,
    driveStageBreakdown,
    recordedStageBreakdown: recordedStages,
    recordedStageByCompany,
    recordedStageByBranch,
    recordedStageFunnel,
    funnel: {
      internshipSelections: internship.length,
      shortlistedRecords: shortlist.length,
      selectedRecords: selected.length,
      rosterMatchedSelectedStudents: selectedStudents.size,
      ppoOffers: offers.filter(row => row.offerType === "ppo").length,
      ppoConversionsLinkedToInternship: ppoConversionRows.length,
      uniqueStudentsConverted: convertedStudents.size,
      fullTimeOffers: offers.filter(row => row.offerType === "full_time").length,
      fullTimeNewHires: offers.filter(row => row.offerType === "full_time" && row.sourceType === "new_hire").length
    }
  };
}

function compensationAnalytics(offers, drives) {
  const exact = offers.filter(row => Number.isFinite(row.amount) && row.compensationStatus !== "not_disclosed");
  const exactKey = row => `${row.currency || "not stated"}|${row.amountUnit || "not stated"}|${row.compensationPeriod || "not stated"}`;
  const byOfferType = Object.fromEntries(["full_time", "ppo"].map(type => {
    const rows = exact.filter(row => row.offerType === type && row.compensationPeriod === "annual");
    return [type, numericGroups(rows, row => row.amount, exactKey)];
  }));
  const byHiringPath = Object.fromEntries(["new_hire", "ppo_conversion", "unknown"].map(path => {
    const rows = exact.filter(row => row.sourceType === path && row.compensationPeriod === "annual" && (path === "new_hire" ? row.offerType === "full_time" : path === "ppo_conversion" ? row.offerType === "ppo" : true));
    return [path, numericGroups(rows, row => row.amount, row => `${row.offerType}|${exactKey(row)}`)];
  }));
  const monthlyStipends = drives.filter(row => row.stipendPeriod === "monthly" && Number.isFinite(row.stipend));
  const stipendByCurrency = numericGroups(monthlyStipends, row => row.stipend, row => row.compensationCurrency || "not stated");
  const ranges = offers.filter(row => row.amount == null && row.compensationStatus !== "not_disclosed" && (Number.isFinite(row.rangeMin) || Number.isFinite(row.rangeMax))).map(row => ({ company: row.company, driveId: row.driveId, offerType: row.offerType, low: row.rangeMin ?? null, high: row.rangeMax ?? null, currency: row.currency, unit: row.amountUnit, period: row.compensationPeriod }));
  const offersWithNoAmount = offers.filter(row => row.amount == null && !Number.isFinite(row.rangeMin) && !Number.isFinite(row.rangeMax) && row.compensationStatus !== "not_disclosed");
  const undisclosed = offers.filter(row => row.compensationStatus === "not_disclosed");
  const zero = exact.filter(row => row.amount === 0);
  const driveSlots = drives.flatMap(row => [
    { amount: row.fullTimeCtc, low: row.fullTimeCtcRangeMin, high: row.fullTimeCtcRangeMax, status: row.compensationStatus },
    { amount: row.ppoCtc, low: row.ppoCtcRangeMin, high: row.ppoCtcRangeMax, status: row.compensationStatus },
    { amount: row.stipend, low: null, high: null, status: row.compensationStatus }
  ]);
  const driveExact = driveSlots.filter(row => Number.isFinite(row.amount) && row.status !== "not_disclosed");
  const driveRanges = driveSlots.filter(row => row.amount == null && row.status !== "not_disclosed" && (Number.isFinite(row.low) || Number.isFinite(row.high)));
  const driveUndisclosed = driveSlots.filter(row => row.status === "not_disclosed");
  return {
    byOfferType,
    byHiringPath,
    monthlyStipends: stipendByCurrency,
    ranges,
    disclosure: {
      offerRecords: offers.length,
      exactNumericOffers: exact.length,
      rangeOnlyOffers: ranges.length,
      missingAmountOffers: offersWithNoAmount.length,
      undisclosedOffers: undisclosed.length,
      zeroAmountOffers: zero.length,
      advertisedDriveValues: driveExact.length,
      advertisedRangeOnlyValues: driveRanges.length,
      undisclosedAdvertisedValues: driveUndisclosed.length,
      zeroAdvertisedValues: driveExact.filter(row => row.amount === 0).length,
      missingAdvertisedValues: driveSlots.filter(row => row.amount == null && !Number.isFinite(row.low) && !Number.isFinite(row.high) && row.status !== "not_disclosed").length
    }
  };
}

module.exports = { distributionBands, selectionAnalytics, compensationAnalytics };
