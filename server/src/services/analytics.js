function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
function numericStats(values) {
  const valid = values.filter(Number.isFinite);
  return valid.length ? { count: valid.length, average: valid.reduce((s, n) => s + n, 0) / valid.length, median: median(valid), highest: Math.max(...valid), lowest: Math.min(...valid) } : { count: 0, average: null, median: null, highest: null, lowest: null };
}
function countsBy(values, key) {
  return values.reduce((out, row) => { const k = row[key] || "unknown"; out[k] = (out[k] || 0) + 1; return out; }, {});
}
function resultWaitDays(drives) {
  return drives.filter(d => d.driveClosedAt && d.resultDate).map(d => (new Date(d.resultDate) - new Date(d.driveClosedAt)) / 86400000).filter(n => Number.isFinite(n) && n >= 0);
}
module.exports = { median, numericStats, countsBy, resultWaitDays };
