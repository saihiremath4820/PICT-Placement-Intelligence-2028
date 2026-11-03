import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import api from "./services/api";
const Login = lazy(() => import("./pages/Login"));
const Selections = lazy(() => import("./pages/Selections"));
const AdminTools = lazy(() => import("./pages/AdminTools"));
const PublicAnalyticsPage = lazy(() => import("./pages/PublicAnalyticsPage"));
const PublicSelections = lazy(() => import("./pages/PublicSelections"));
import { CompanyProfile, DriveDetail, FeedbackPage, PublicLayout } from "./pages/PublicPages";
import PublicHome from "./pages/PublicHome";
import PublicCompanies from "./pages/PublicCompanies";

function Protected({user,checking,children,roles}) {
  const location=useLocation();
  if(checking)return <div className="loading-screen" role="status">Checking campus access…</div>;
  if(!user)return <Navigate to="/login" state={{from:location.pathname}} replace/>;
  if(roles&&!roles.includes(user.role))return <Navigate to="/" replace/>;
  return children;
}

export default function App() {
  const [user,setUser]=useState(null);
  const [checking,setChecking]=useState(true);
  const [backendWaking,setBackendWaking]=useState(false);
  const navigate=useNavigate();

  useEffect(()=>{
    const wakeHintTimer=setTimeout(()=>setBackendWaking(true),5000);
    api.get("/auth/me")
      .then(r=>setUser(r.data.user))
      .catch(()=>setUser(null))
      .finally(()=>{
        clearTimeout(wakeHintTimer);
        setBackendWaking(false);
        setChecking(false);
      });
    return ()=>clearTimeout(wakeHintTimer);
  },[]);

  async function logout(){
    await api.post("/auth/logout").catch(()=>{});
    setUser(null);
    navigate("/");
  }

  return <Suspense fallback={<div className="loading-screen" role="status">Loading page…</div>}>
    <Routes>
      <Route path="/login" element={user?<Navigate to="/admin" replace/>:<Login onSuccess={setUser}/>}/>
      <Route path="/admin/*" element={<Protected user={user} checking={checking} roles={["admin","tpo"]}><AdminTools/></Protected>}/>
      <Route path="/selected-students" element={<Protected user={user} checking={checking}><PublicLayout user={user} onLogout={logout}><Selections/></PublicLayout></Protected>}/>
      <Route path="/feedback" element={<PublicLayout user={user}><FeedbackPage/></PublicLayout>}/>
      <Route path="/correction" element={<PublicLayout user={user}><FeedbackPage kind="correction"/></PublicLayout>}/>
      <Route path="/companies" element={<PublicLayout user={user}><PublicCompanies/></PublicLayout>}/>
      <Route path="/companies/:slug" element={<PublicLayout user={user}><CompanyProfile user={user}/></PublicLayout>}/>
      <Route path="/drives/:driveId" element={<PublicLayout user={user}><DriveDetail/></PublicLayout>}/>
      <Route path="/selections" element={<PublicLayout user={user}><PublicSelections/></PublicLayout>}/>
      {["/branches", "/pay", "/eligibility", "/timeline", "/updates", "/recap", "/about"].map(path => (
        <Route
          key={path}
          path={path}
          element={
            <PublicLayout user={user}>
              <PublicAnalyticsPage path={path} />
            </PublicLayout>
          }
        />
      ))}
      <Route path="/" element={<PublicLayout user={user} onLogout={logout}><PublicHome/></PublicLayout>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </Suspense>;
}
