import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays } from "lucide-react";
import api from "../services/api";
import { academicPeriodLabel } from "../services/academicPeriod";

export default function PublicHome() {
  const [data, setData] = useState({});
  const [error, setError] = useState(false);
  useEffect(() => {
    const paths = ["/public/overview", "/public/timeline", "/public/analytics/pay", "/public/analytics/eligibility", "/public/companies?limit=5&sort=latest", "/public/updates?limit=5"];
    Promise.allSettled(paths.map(path => api.get(path))).then(results => {
      const keys = ["overview", "timeline", "pay", "eligibility", "companies", "updates"];
      const next = {};
      results.forEach((result, index) => { if (result.status === "fulfilled") next[keys[index]] = result.value.data; });
      setData(next); setError(results.every(result => result.status === "rejected"));
    });
  }, []);
  const overview = data.overview || {};
  const periodCards = [
    { key: "second_year", label: "Second-year activity", count: overview.secondYearDrives, note: "Historical drives dated before 12 June 2026" },
    { key: "third_year", label: "Third-year internship season", count: overview.thirdYearInternshipDrives, note: "Internship drives dated from 12 June 2026" }
  ];
  return <main className="public-main" id="main-content" tabIndex="-1">
    <section className="hero"><div><p className="eyebrow">PICT 2028 · PLACEMENT INTELLIGENCE</p><h1>A clearer view<br/>of the season ahead.</h1><p>Verified company activity, internship opportunities and placement information for PICT 2028.</p><div className="hero-actions"><Link className="primary-button" to="/companies">Explore companies <ArrowRight size={16}/></Link><Link className="text-link" to="/about">How information is verified</Link></div></div><aside className="hero-snapshot"><span className="eyebrow">PUBLISHED ACTIVITY</span><strong>{overview.dataAvailable ? overview.companyCount : "—"}</strong><b>Companies with published drives</b><p>{error ? "Placement information is temporarily unavailable." : overview.message || "Loading published activity…"}</p></aside></section>
    <section className="home-section"><div className="section-head"><div><p className="eyebrow">PICT 2028 CALENDAR</p><h2>Two academic periods, shown separately</h2></div><Link to="/timeline">Open recruitment timeline <ArrowRight size={14}/></Link></div><div className="period-cards">{periodCards.map(card=><Link className="period-card" key={card.key} to={`/timeline?academicPeriod=${card.key}`}><span>{academicPeriodLabel(card.key)}</span><strong>{card.count ?? "—"}</strong><small>{card.note}</small></Link>)}</div></section>
    <section className="home-section"><div className="section-head"><div><p className="eyebrow">CURRENT OPPORTUNITIES</p><h2>Internships and eligibility</h2></div><Link to="/companies?role=internship&academicPeriod=third_year">Browse third-year internships <ArrowRight size={14}/></Link></div><div className="metric-grid insight-metrics"><article className="metric-card"><span>THIRD-YEAR INTERNSHIP DRIVES</span><strong>{overview.thirdYearInternshipDrives ?? "—"}</strong></article><article className="metric-card"><span>MONTHLY STIPEND MEDIAN</span><strong>{data.pay?.monthlyStipend?.median ?? "—"}</strong><small>{data.pay?.monthlyStipend?.group || "No verified stipend data published"}</small></article><article className="metric-card"><span>DRIVES WITH CGPA CRITERIA</span><strong>{data.eligibility?.cgpaSpecified ?? "—"}</strong></article></div><p className="muted">PPO and full-time outcomes are later-stage measures. They appear only when verified records are published.</p></section>
    <section className="home-section"><div className="section-head"><div><p className="eyebrow">LATEST ON CAMPUS</p><h2>Recent placement updates</h2></div><Link to="/updates">All updates <ArrowRight size={14}/></Link></div>{data.updates?.data?.length ? <div className="updates-list">{data.updates.data.slice(0,5).map(update=><article key={update.updateId}><time>{new Date(update.occurredAt).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</time><div><b>{update.companyName} · {update.title}</b><p>{update.summary}</p></div></article>)}</div> : <div className="empty-state compact">{error ? "Updates are unavailable right now." : "No verified placement updates have been published yet."}</div>}</section>
    <section className="home-section"><div className="section-head"><div><p className="eyebrow">COMPANY DIRECTORY</p><h2>Latest companies</h2></div><Link to="/companies">All companies <ArrowRight size={14}/></Link></div>{data.companies?.data?.length ? <div className="company-grid">{data.companies.data.slice(0,5).map(company=><Link className="company-tile" key={company._id} to={`/companies/${company.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}`}><span className="company-avatar large-avatar">{company.name.slice(0,1)}</span><div><h3>{company.name}</h3><p>{company.driveCount} published drives</p></div><ArrowRight size={16}/></Link>)}</div> : <div className="empty-state compact">No companies with verified published drives yet.</div>}</section>
    <section className="home-section"><div className="section-head"><div><p className="eyebrow">SEASON AT A GLANCE</p><h2>Recruitment activity by month</h2></div><Link to="/timeline">Explore timeline <ArrowRight size={14}/></Link></div>{data.timeline?.monthly?.length ? <div className="month-strip">{data.timeline.monthly.slice(-6).map(month=><article className="metric-card" key={month.month}><CalendarDays size={16}/><span>{month.month}</span><strong>{month.total}</strong><small>published drives</small></article>)}</div> : <div className="empty-state compact">No dated drives have been published yet.</div>}</section>
    <section className="home-section recap-promo"><p className="eyebrow">THE SEASON, REPLAYED</p><h2>See verified activity as a season recap</h2><Link className="primary-button recap-cta" to="/recap">Open the recap <ArrowRight size={16}/></Link><Link className="recap-secondary-link" to="/feedback">Give feedback</Link><Link className="recap-secondary-link" to="/correction">Report a correction</Link></section>
  </main>;
}
