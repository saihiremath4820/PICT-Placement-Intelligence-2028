const calendar = require("../../../shared/academicCalendar.json");

function dateKey(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? null : value;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: calendar.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = Object.fromEntries(parts.map(({ type, value: text }) => [type, text]));
  return `${part.year}-${part.month}-${part.day}`;
}

function academicPeriod(value) {
  const key = dateKey(value);
  if (!key) return "unassigned";
  return key < calendar.transitionDate ? "second_year" : "third_year";
}

function academicPeriodForDrive(drive = {}) {
  const dateBased = academicPeriod(drive.driveDate);
  if (dateBased !== "unassigned") return dateBased;
  return ["second_year", "third_year"].includes(drive.sourceAcademicPeriod)
    ? drive.sourceAcademicPeriod
    : "unassigned";
}

function withAcademicPeriod(drive) {
  const hasDriveDate = !!dateKey(drive.driveDate);
  return {
    ...drive,
    academicPeriod: academicPeriodForDrive(drive),
    academicPeriodBasisLabel: hasDriveDate
      ? "Based on recorded drive date"
      : drive.sourceAcademicPeriod
        ? (drive.academicPeriodBasis || "Based on source announcement; confirmation may be required")
        : "Drive date not recorded"
  };
}

function filterAcademicPeriod(drives, period) {
  if (!period) return drives;
  return drives.filter(drive => academicPeriodForDrive(drive) === period);
}

module.exports = { calendar, dateKey, academicPeriod, academicPeriodForDrive, withAcademicPeriod, filterAcademicPeriod };
