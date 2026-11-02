import calendar from "../../../shared/academicCalendar.json";

export function academicPeriod(value) {
  const key = dateKey(value);
  if (!key) return "unassigned";
  return key < calendar.transitionDate ? "second_year" : "third_year";
}

export function dateKey(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) return null;
    return value;
  } else {
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.valueOf())) return null;
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: calendar.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(parsed);
    const values = Object.fromEntries(parts.map(({ type, value: text }) => [type, text]));
    return `${values.year}-${values.month}-${values.day}`;
  }
}

export const academicPeriodLabel = period => calendar.periods[period] || calendar.periods.unassigned;
