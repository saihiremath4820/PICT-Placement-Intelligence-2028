import { useEffect, useState } from "react";
import { ArrowUpRight, Building2, BriefcaseBusiness, GraduationCap, Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../services/api";

const zero = { totalSelections: 0, companyCount: 0, driveCohortCount: 0, unverifiedBranchCount: 0, branchCounts: [] };
export default function Dashboard() {
  const [summary, setSummary] = useState(zero);
  const [companies, setCompanies] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { Promise.all([api.get("/analytics/summary"), api.get("/analytics/companies")]).then(([a,c]) => {setSummary(a.data);setCompanies(c.data.data || []);}).catch(() => setError("Analytics are waiting for imported selection data.")); }, []);
  const cards = [
    {label:"Named selections",value:summary.totalSelections,icon:GraduationCap,detail:"Selection records"},
    {label:"Companies",value:summary.companyCount,icon:Building2,detail:"With selection records"},
    {label:"Drive cohorts",value:summary.driveCohortCount,icon:BriefcaseBusiness,detail:"Separate recruitment drives"}
  ];
  return <div className="dashboard-page"><div className="page-heading"><div><p className="eyebrow">PLACEMENT SNAPSHOT</p><h1>Batch overview</h1><p className="muted">A clear picture of company selections across PICT branches.</p></div><span className="batch-pill">2028 BATCH</span></div>
    <div className="metric-grid">{cards.map(({label,value,icon:Icon,detail})=><section className="metric-card" key={label}><div className="metric-top"><span>{label}</span><Icon size={19}/></div><strong>{value}</strong><small>{detail}</small></section>)}</div>
    <section className="notice-strip"><Info size={18}/><div><b>Branch verification matters</b><p>{summary.unverifiedBranchCount} selection records currently have no verified branch. Branch is assigned only after an official student-roster match.</p></div></section>
    <div className="content-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h2>Branch-wise selections</h2><p className="muted">Only official roster-matched records are included.</p></div><span className="subtle-tag">VERIFIED ONLY</span></div>{summary.branchCounts.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={summary.branchCounts} margin={{top:10,right:12,left:-12,bottom:4}}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8edf3"/><XAxis dataKey="_id" axisLine={false} tickLine={false}/><YAxis allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="count" fill="#315bd6" radius={[6,6,0,0]} maxBarSize={42}/></BarChart></ResponsiveContainer></div> : <div className="empty-state"><GraduationCap size={26}/><b>No verified branch data yet</b><span>Import the official student masterlist and run roster matching.</span></div>}</section>
      <section className="panel company-panel"><div className="panel-heading"><div><h2>Top companies</h2><p className="muted">By selection records</p></div><span className="subtle-tag">COMPANY VIEW</span></div>{companies.length ? <div className="company-list">{companies.slice(0,6).map(c=><div className="company-row" key={c.company}><div className="company-avatar">{c.company.slice(0,1)}</div><div className="company-name"><b>{c.company}</b><small>{c.driveCount} drive cohorts</small></div><strong>{c.selections}</strong></div>)}</div> : <div className="empty-state compact"><Building2 size={24}/><span>Company statistics will appear after import.</span></div>}</section></div>
  </div>;
}
