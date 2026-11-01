import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import api from "../services/api";

export default function Login({ onSuccess }) {
  const [form, setForm] = useState({ email: "", password: "", collegeId: "PICT" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try { const res = await api.post("/auth/login", form); onSuccess(res.data.user); }
    catch (err) { setError(err.response?.data?.message || "Unable to sign in. Check the server connection."); }
    finally { setBusy(false); }
  }
  return <div className="login-screen"><div className="login-panel"><div className="brand-mark large">PI</div><p className="eyebrow">PICT · 2028 BATCH</p><h1>Placement Intelligence</h1><p className="muted">A consolidated view of placement drives, selections and branch-wise outcomes.</p><form onSubmit={submit} className="login-form"><label>College ID<input value={form.collegeId} onChange={e=>setForm({...form,collegeId:e.target.value})} required/></label><label>Email address<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required autoComplete="username"/></label><label>Password<input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required autoComplete="current-password"/></label>{error && <p className="form-error">{error}</p>}<button className="primary-button" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={17}/></button></form><div className="secure-note"><ShieldCheck size={15}/> Campus-authenticated access</div></div></div>;
}
