import { useState } from "react";
import { supabase } from "../supabase";
import { authEmailForUsername } from "../authIdentity";

const LOGIN_PROFILE_FIELDS = "id,auth_user_id,full_name,username,role,gym_id,added_by,added_by_user_id,added_by_name,added_by_role,phone,age,height,weight,goal,join_date,expiry_date,fee_status,fee_amount,fee_paid_date,package_type,payment_status,last_payment_date,last_payment_amount,created_at";

export default function Login({ onLogin, onBack }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  async function handleLogin() {
    setError("");
    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password) {
      setError("Enter your username and password to sign in.");
      return;
    }
    setLoading(true);

    try {
      const { data: authData, error: loginError } = await supabase.auth.signInWithPassword({
        email: authEmailForUsername(cleanUsername),
        password,
      });
      if (loginError || !authData?.user) throw loginError || new Error("Invalid username or password.");
      const { data: profile, error: profileError } = await supabase.from("members")
        .select(LOGIN_PROFILE_FIELDS)
        .eq("auth_user_id", authData.user.id)
        .maybeSingle();
      if (profileError || !profile) {
        await supabase.auth.signOut();
        throw profileError || new Error("This login is not linked to an active Just4You account.");
      }
      onLogin({ role: profile.role === "owner" || profile.role === "trainer" ? profile.role : "member", data: profile });
    } catch (loginError) {
      if (loginError?.message?.includes("Invalid login credentials") || loginError?.message?.includes("Invalid username or password")) setError("That username and password don’t match. Check them and try again.");
      else setError("We couldn’t sign you in right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#f3f7e9,#f7f5eb,#edf3e2)", display: "flex", flexDirection: "column", fontFamily: "'Segoe UI',sans-serif" }}>
      <style>{`
        @media(min-width:769px){
          .login-wrap{flex-direction:row!important}
          .login-left{display:flex!important}
          .login-right{padding:48px!important}
        }
        @media(max-width:768px){
          .login-left{display:none!important}
          .login-right{padding:32px 20px!important;min-height:100vh}
        }
      `}</style>

      <div className="login-wrap" style={{ display: "flex", flex: 1 }}>
        <div className="login-left" style={{ flex: 1, background: "linear-gradient(160deg,#9cb804,#5a743a)", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 48 }}>
          <div style={{ textAlign: "center", color: "#fff" }}>
            <div style={{ fontSize: 64, marginBottom: 14 }}>🌸</div>
            <h1 style={{ fontSize: 36, fontWeight: 900, margin: "0 0 8px" }}>Just4You</h1>
            <h2 style={{ fontSize: 18, fontWeight: 400, margin: "0 0 28px", opacity: 0.85 }}>Ladies Gym · Mahbubnagar</h2>
            <div style={{ width: 50, height: 2, background: "rgba(255,255,255,0.4)", margin: "0 auto 28px" }} />
            <p style={{ fontSize: 14, opacity: 0.8, lineHeight: 1.7, maxWidth: 240 }}>Your fitness journey starts here. Track your progress, hit your goals. 💪</p>
            <div style={{ marginTop: 36, display: "flex", flexDirection: "column", gap: 14 }}>
              {["BMI & Weight Tracking", "Personalized Workout Plans", "Weekly Diet Plans", "Fee & Membership Tracking"].map((feature) => (
                <div key={feature} style={{ display: "flex", alignItems: "center", gap: 10, opacity: 0.9 }}>
                  <div style={{ width: 18, height: 18, borderRadius: "50%", background: "rgba(255,255,255,0.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>✓</div>
                  <span style={{ fontSize: 13 }}>{feature}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="login-right" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
          <div style={{ width: "100%", maxWidth: 380 }}>
            <button onClick={onBack} style={{ background: "none", border: "none", color: "#526313", cursor: "pointer", fontSize: 14, marginBottom: 20, padding: 0, fontWeight: 600 }}>← Back to Home</button>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: "#1e1030", marginBottom: 6 }}>Welcome back 👋</h2>
            <p style={{ color: "#6d705f", fontSize: 14, marginBottom: 28 }}>Sign in to your account</p>

            <form onSubmit={(event) => { event.preventDefault(); handleLogin(); }}>
            <label htmlFor="login-username" style={{ fontSize: 12, fontWeight: 600, color: "#1e1030", display: "block", marginBottom: 6 }}>Username</label>
            <input
              id="login-username"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(""); }}
              placeholder="Enter your username"
              autoComplete="username"
              required
              style={{ width: "100%", padding: "13px 16px", borderRadius: 12, border: "2px solid #d8d4bf", background: "#fff", color: "#1e1030", fontSize: 14, boxSizing: "border-box", marginBottom: 16 }}
            />

            <label htmlFor="login-password" style={{ fontSize: 12, fontWeight: 600, color: "#1e1030", display: "block", marginBottom: 6 }}>Password</label>
            <div style={{ position: "relative", marginBottom: 24 }}>
              <input
                id="login-password"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                style={{ width: "100%", padding: "13px 46px 13px 16px", borderRadius: 12, border: "2px solid #d8d4bf", background: "#fff", color: "#1e1030", fontSize: 14, boxSizing: "border-box" }}
              />
              <button type="button" aria-label={showPass ? "Hide password" : "Show password"} onClick={() => setShowPass(!showPass)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#526313", fontSize: 15 }}>
                {showPass ? "🙈" : "👁️"}
              </button>
            </div>

            {error && <div role="alert" style={{ background: "#fff0f0", border: "1px solid #fca5a5", borderRadius: 10, padding: "12px 14px", marginBottom: 16, color: "#dc2626", fontSize: 13 }}>{error}</div>}

            <button type="submit" disabled={loading} style={{ width: "100%", padding: 15, borderRadius: 12, border: "none", background: "linear-gradient(135deg,#9cb804,#5a743a)", color: "#fff", fontSize: 15, fontWeight: 700, cursor: loading ? "wait" : "pointer", opacity: loading ? 0.75 : 1, boxShadow: "0 4px 20px rgba(93,112,68,0.35)" }}>
              {loading ? "Signing in..." : "Sign In →"}
            </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
