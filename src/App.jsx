import { lazy, Suspense, useEffect, useState } from "react";
import "./App.css";
import { supabase } from "./supabase";

const MEMBER_PROFILE_FIELDS = "id,auth_user_id,full_name,username,role,gym_id,added_by,added_by_user_id,added_by_name,added_by_role,phone,age,height,weight,goal,join_date,expiry_date,fee_status,fee_amount,fee_paid_date,package_type,payment_status,last_payment_date,last_payment_amount,created_at";

const TrainerDashboard = lazy(() => import("./components/TrainerDashboard"));
const MemberDashboard = lazy(() => import("./components/MemberDashboard"));
const Login = lazy(() => import("./components/Login"));
const LandingPage = lazy(() => import("./components/LandingPage"));
const TeaOrderPage = lazy(() => import("./components/TeaOrderPage"));

function AppShellLoader() {
  return (
    <div className="app-shell-loader">
      <div className="app-shell-loader__card">
        <div className="app-shell-loader__dot" />
        <p>Loading Just4You...</p>
      </div>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState("landing");

  useEffect(() => {
    let mounted = true;
    localStorage.removeItem("just4you_user");
    localStorage.removeItem("just4you_trainer_auth");
    async function loadProfile(session) {
      if (!session?.user) {
        if (mounted) { setUser(null); setPage("landing"); }
        return;
      }
      const { data } = await supabase.from("members").select(MEMBER_PROFILE_FIELDS).eq("auth_user_id", session.user.id).maybeSingle();
      if (!mounted) return;
      if (!data) {
        await supabase.auth.signOut();
        setUser(null);
        setPage("login");
        return;
      }
      setUser({ role: data.role === "owner" || data.role === "trainer" ? data.role : "member", data });
      setPage("app");
    }
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer database access until the auth event callback has released the auth lock.
      window.setTimeout(() => loadProfile(session), 0);
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  function handleLogin(userData) {
    setUser(userData); setPage("app");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null); setPage("landing");
  }

  return (
    <Suspense fallback={<AppShellLoader />}>
      {page === "landing" && <LandingPage onEnter={() => setPage("login")} onTeaPage={() => setPage("tea")} />}
      {page === "tea" && <TeaOrderPage onBack={() => setPage("landing")} onEnter={() => setPage("login")} />}
      {page === "login" && <Login onLogin={handleLogin} onBack={() => setPage("landing")} />}
      {page === "app" && (user?.role === "trainer" || user?.role === "owner") && <TrainerDashboard onLogout={handleLogout} user={user} />}
      {page === "app" && user?.role === "member" && <MemberDashboard member={user.data} onLogout={handleLogout} />}
    </Suspense>
  );
}

export default App;
