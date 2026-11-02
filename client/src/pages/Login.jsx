import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import api from "../services/api";

export default function Login({ onSuccess }) {
  const [form, setForm] = useState({ email: "", password: "", collegeId: "PICT" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waitingForServer, setWaitingForServer] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const wakeHintTimer = setTimeout(() => setWaitingForServer(true), 5000);

    try {
      const res = await api.post("/auth/login", form);
      onSuccess(res.data.user);
    } catch (err) {
      const message = err.response?.data?.message
        || (err.code === "ECONNABORTED"
          ? "The server is taking too long to respond. Please try again in a moment."
          : "Unable to reach the server. Check your connection and retry.");
      setError(message);
    } finally {
      clearTimeout(wakeHintTimer);
      setWaitingForServer(false);
      setBusy(false);
    }
  }

  return <div className="login-screen"><div className="login-panel">
    <div className="brand-mark large">PI</div>
    <p className="eyebrow">PICT · 2028 BATCH</p>
    <h1>Placement Intelligence</h1>
    <p className="muted">A consolidated view of placement drives, selections and branch-wise outcomes.</p>
    <form onSubmit={submit} className="login-form">
      <label>College ID<input value={form.collegeId} onChange={e=>setForm({...form,collegeId:e.target.value})} required/></label>
      <label>Email address<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required autoComplete="username"/></label>
      <label>Password<input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required autoComplete="current-password"/></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {busy && waitingForServer && <p className="muted" role="status">The backend may be waking after inactivity. Keep this page open; the first response can take around a minute on the free hosting plan.</p>}
      <button className="primary-button" disabled={busy}>{busy ? "Connecting…" : "Sign in"}<ArrowRight size={17}/></button>
    </form>
    <div className="secure-note"><ShieldCheck size={15}/> Campus-authenticated access</div>
  </div></div>;
}
