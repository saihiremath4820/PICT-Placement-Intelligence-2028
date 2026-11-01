import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { BarChart3, Building2, GraduationCap, LayoutDashboard, LogOut, Search, ShieldCheck } from "lucide-react";
import api from "./services/api";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Selections from "./pages/Selections";
import Companies from "./pages/Companies";
import AdminTools from "./pages/AdminTools";

function Shell({ user, onLogout }) {
  const nav = [
    { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/selections", label: "Selected students", icon: GraduationCap },
    { to: "/companies", label: "Companies", icon: Building2 },
    ...(user.role === "admin" || user.role === "tpo" ? [{ to: "/admin", label: "Admin tools", icon: ShieldCheck }] : [])
  ];
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">PI</div><div><strong>Placement Intelligence</strong><small>PICT · Batch 2028</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav>{nav.map(({to,label,icon:Icon,end}) => <NavLink key={to} to={to} end={end} className={({isActive}) => isActive ? "nav-link active" : "nav-link"}><Icon size={18}/><span>{label}</span></NavLink>)}</nav>
      {user.role === "admin" || user.role === "tpo" ? <div className="admin-note"><ShieldCheck size={17}/><span>Administrator access</span></div> : null}
      <div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{user.fullName?.slice(0,1)?.toUpperCase() || "U"}</div><div className="user-meta"><b>{user.fullName}</b><small>{user.role}</small></div><button className="icon-button" onClick={onLogout} title="Log out"><LogOut size={17}/></button></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumbs">PICT 2028 <span>/</span> Placement Intelligence</div><div className="topbar-right"><span className="live-dot"/> Campus workspace</div></header><div className="page-content"><Routes><Route path="/" element={<Dashboard/>}/><Route path="/selections" element={<Selections/>}/><Route path="/companies" element={<Companies/>}/>{(user.role === "admin" || user.role === "tpo") && <Route path="/admin" element={<AdminTools/>}/>}<Route path="*" element={<Dashboard/>}/></Routes></div></main>
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();
  useEffect(() => { api.get("/auth/me").then(r => setUser(r.data.user)).catch(() => setUser(null)).finally(() => setChecking(false)); }, []);
  async function logout() { await api.post("/auth/logout").catch(() => {}); setUser(null); navigate("/login"); }
  if (checking) return <div className="loading-screen">Loading Placement Intelligence…</div>;
  if (!user) return <Routes><Route path="*" element={<Login onSuccess={setUser}/>}/></Routes>;
  return <Shell user={user} onLogout={logout}/>;
}
