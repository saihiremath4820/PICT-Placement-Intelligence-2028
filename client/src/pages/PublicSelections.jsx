import { useEffect, useState } from "react";
import api from "../services/api";

function Metric({ label, value, note }) {
  return <article className="metric-card"><span>{label}</span><strong>{value ?? "—"}</strong>{note && <small>{note}</small>}</article>;
}

export default function PublicSelections() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/public/selection-summary")
      .then(response => { if (active) { setData(response.data); setError(false); } })
      .catch(() => { if (active) { setData({ dataAvailable: false }); setError(true); } });
    return () => { active = false; };
  }, []);

  if (!data) return <main className="public-main"><div className="empty-state" role="status">Loading selection summary…</div></main>;

  return <main className="public-main">
    <section className="page-heading">
      <div>
        <p className="eyebrow">PICT 2028 · SOURCE-REPORTED ACTIVITY</p>
        <h1>Internship selection summary</h1>
        <p className="muted">A privacy-safe overview of selection announcements recorded from the supplied student-shared source.</p>
      </div>
      <span className="batch-pill">PICT · 2028</span>
    </section>

    <section className="panel data-definition" aria-label="Important data notice">
      <b>Important: these are source-reported announcements, not official placement outcomes.</b>
      <p>Student names were extracted from source announcements but are not shown on this public page. The records are still being matched against the official PICT student roster. A selection announcement does not prove that an internship was completed, that a PPO was offered, or that full-time employment was accepted.</p>
    </section>

    {error ? <div className="empty-state"><b>Selection summary is temporarily unavailable.</b><span>Please refresh the page and try again.</span></div> : <>
      <div className="metric-grid public-metrics insight-metrics">
        <Metric label="RECORDS INCLUDED IN ANONYMOUS PUBLIC COUNTS" value={data.sourceReportedSelectionRecords} note="Only anonymous aggregates are displayed" />
        <Metric label="OFFICIAL ROSTER-MATCHED RECORDS" value={data.rosterMatchedRecords} note="Only confirmed student identities count here" />
        <Metric label="SMALL COHORT RECORDS NOT ITEMIZED" value={data.suppressedRecordCount} note="Groups smaller than five are combined" />
        <Metric label="PPO / FULL-TIME OFFER RECORDS" value={data.publicLaterStageOfferRecords} note="Later-stage outcomes are tracked separately" />
      </div>

      <section className="panel">
        <h2>Selection announcements by company</h2>
        <p className="muted">Only company groups containing at least {data.minimumPublicGroupSize} source-reported records are itemized. Smaller cohorts are withheld from this breakdown to reduce the chance of identifying an individual from a small group.</p>
        {data.cohorts?.length ? <div className="method-list">{data.cohorts.map(row =>
          <article className="insight-row" key={row.company}>
            <h3>{row.company}</h3>
            <p>{row.records} source-reported selection records</p>
          </article>
        )}</div> : <div className="empty-state compact">No company groups meet the public itemization threshold.</div>}
        {data.suppressedCohortCount > 0 && <p className="muted data-definition">{data.suppressedCohortCount} smaller company cohorts ({data.suppressedRecordCount} records) are not itemized.</p>}
      </section>

      <section className="panel">
        <h2>What is and is not included</h2>
        <ul>
          <li>Public visitors can browse anonymous company-level counts only.</li>
          <li>Student names, roll numbers, email addresses and branch assignments are not returned by the public API.</li>
          <li>Branch analytics require a verified official student-roster match.</li>
          <li>PPO and full-time outcomes will appear only when separate, verified offer records are added and approved.</li>
        </ul>
      </section>
    </>}
  </main>;
}
