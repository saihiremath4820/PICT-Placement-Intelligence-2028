const test = require("node:test");
const assert = require("node:assert/strict");
const { academicPeriod, dateKey } = require("../src/services/academicPeriod");

test("academic period uses the PICT June 12 boundary", () => {
  assert.equal(academicPeriod("2026-06-11"), "second_year");
  assert.equal(academicPeriod("2026-06-12"), "third_year");
  assert.equal(academicPeriod("2026-06-13"), "third_year");
});

test("missing, invalid and impossible dates stay unassigned", () => {
  for (const value of [null, "", "not-a-date", "2026-02-30"]) assert.equal(academicPeriod(value), "unassigned");
});

test("timestamp is classified by its Asia/Kolkata calendar date", () => {
  assert.equal(dateKey("2026-06-11T19:00:00.000Z"), "2026-06-12");
  assert.equal(academicPeriod("2026-06-11T19:00:00.000Z"), "third_year");
});
