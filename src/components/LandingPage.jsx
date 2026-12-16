import { useState } from "react";

export default function LandingPage({ onEnter, onTeaPage }) {
  const [showSignup, setShowSignup] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const palette = {
    primary: "#5a743a",
    accent: "#9cb804",
    primaryDark: "#4c6534",
    primarySoft: "#e8e2cf",
    border: "#ded7c2",
    textSoft: "#6d705f",
    heroStart: "#4c6534",
    heroEnd: "#9cb804",
  };

  const teaProducts = [
    { id: "green-tea", emoji: "🍃", mood: "Fresh & light", name: "Green Tea", price: "Rs. 299", note: "A clean, earthy tea with a fresh finish.", color: "#f0fff4" },
    { id: "blue-tea", emoji: "🫖", mood: "Floral blend", name: "Blue Tea", price: "Rs. 399", note: "A floral tea blend for a gentle, unhurried break.", color: "#eff6ff" },
    { id: "pink-tea", emoji: "🌸", mood: "Rose blend", name: "Pink Tea", price: "Rs. 399", note: "A soothing rose blend with a light floral taste.", color: "#fff0f6" },
    { id: "meetha-pan", emoji: "🌿", mood: "Pan inspired", name: "Meetha Pan", price: "Rs. 299", note: "A traditional sweet pan-inspired blend with a refreshing finish.", color: "#fefce8" },
    { id: "hormonal-multivitamin", emoji: "💜", mood: "Herbal blend", name: "Hormonal + Multi Vitamin", price: "Rs. 499", note: "Ask us for the ingredient list and serving details before ordering.", color: "#fdf4ff" },
  ];

  const packages = [
    { id: "monthly", badge: "M", name: "Monthly", duration: "1 Month", price: "Rs. 1,500", per: "per month", color: "#f3f7e9", border: "#9cb804", tag: null },
    { id: "quarterly", badge: "3M", name: "3 Months", duration: "3 Months", price: "Rs. 3,600", per: "3-month membership", color: "#edf3e2", border: "#5a743a", tag: null },
    { id: "six-months", badge: "6M", name: "6 Months", duration: "6 Months", price: "Rs. 6,000", per: "6-month membership", color: "#f0fdf4", border: "#16a34a", tag: null },
    { id: "one-year", badge: "1Y", name: "One Year", duration: "1 Year", price: "Rs. 10,000", per: "annual membership", color: "#fefce8", border: "#ca8a04", tag: null },
    { id: "protein", badge: "PRO", name: "Protein Shake", duration: "Premium", price: "Rs. 6,000", per: "Protein shake", color: "#f0fdf4", border: "#16a34a", tag: "BEST VALUE" },
    { id: "personal", badge: "PT", name: "Personal Trainer", duration: "Premium Session", price: "Rs. 5,000", per: "One-to-one trainer support", color: "#eff6ff", border: "#2563eb", tag: "PERSONAL" },
  ];
  const gymAddress = "Ansari Building, Bageerath Colony Road, Green Lake Colony Road, near Medplus, Mahbubnagar";
  const mapUrl = `https://maps.google.com/?q=${encodeURIComponent(gymAddress)}`;
  const whatsappUrl = (message = "Hi, I would like to know more about Just4You Ladies Gym.") => `https://wa.me/919014944750?text=${encodeURIComponent(message)}`;
  const openPackage = (pkg) => { setSelectedPackage(pkg.name); setShowSignup(true); };

  if (showSignup) return (
    <div style={{ minHeight: "100vh", background: "#f7f5eb", fontFamily: "'Segoe UI', sans-serif" }}>
      <nav style={{ background: "#fff", borderBottom: `1px solid ${palette.border}`, padding: "0 20px", height: 64, display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 12px rgba(93,112,68,0.08)", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12 }}>J4Y</div>
          <h1 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: palette.primaryDark }}>Just4You Ladies Gym</h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setShowSignup(false)} style={{ padding: "9px 16px", borderRadius: 10, border: `1px solid ${palette.border}`, background: "#fff", color: palette.textSoft, fontWeight: 600, cursor: "pointer", fontSize: 13 }}>Back</button>
          <button onClick={onEnter} style={{ padding: "9px 16px", borderRadius: 10, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 13 }}>Login</button>
        </div>
      </nav>

      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 20px" }}>
        <div className="signup-grid" style={{ display: "grid", gridTemplateColumns: "1fr", gap: 24 }}>
          <style>{`@media(min-width:769px){.signup-grid{grid-template-columns:1fr 1.3fr!important}}`}</style>
          <div>
            <span style={{ background: palette.primarySoft, color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>JOIN US</span>
            <h2 style={{ fontSize: 28, fontWeight: 900, margin: "12px 0 8px", lineHeight: 1.1, color: "#1e1030" }}>Choose a <span style={{ color: palette.primaryDark }}>Package</span></h2>
            <p style={{ color: palette.textSoft, fontSize: 14, lineHeight: 1.8, marginBottom: 20 }}>Review the plans and contact the trainer. Only the trainer can create new member accounts.</p>
            {packages.map((pkg) => (
              <div key={pkg.id} role="button" tabIndex={0} aria-pressed={selectedPackage === pkg.name} onClick={() => setSelectedPackage(pkg.name)} onKeyDown={(event) => event.key === "Enter" || event.key === " " ? (event.preventDefault(), setSelectedPackage(pkg.name)) : null}
                style={{ background: selectedPackage === pkg.name ? pkg.color : "#fff", border: `2px solid ${selectedPackage === pkg.name ? pkg.border : palette.border}`, borderRadius: 14, padding: "16px 20px", marginBottom: 10, cursor: "pointer", display: "flex", alignItems: "center", gap: 14, transition: "all 0.25s ease" }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: pkg.color, color: pkg.border, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 14, flexShrink: 0 }}>{pkg.badge}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2, flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "#1e1030" }}>{pkg.name}</h3>
                    {pkg.tag && <span style={{ background: pkg.border, color: "#fff", padding: "2px 8px", borderRadius: 10, fontSize: 10, fontWeight: 800 }}>{pkg.tag}</span>}
                  </div>
                  <p style={{ margin: 0, color: palette.textSoft, fontSize: 12 }}>{pkg.per}</p>
                </div>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: palette.primaryDark }}>{pkg.price}</p>
              </div>
            ))}
            <div style={{ background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, borderRadius: 14, padding: 20, color: "#fff", marginTop: 16 }}>
              <p style={{ margin: "0 0 10px", fontWeight: 800, fontSize: 15 }}>Visit Us</p>
              <p style={{ margin: "0 0 6px", opacity: 0.9, fontSize: 13, lineHeight: 1.6 }}>{gymAddress}</p>
              <p style={{ margin: "0 0 4px", opacity: 0.9, fontSize: 13 }}>Phone: +91 90149 44750</p>
              <p style={{ margin: "0 0 4px", opacity: 0.9, fontSize: 13 }}>Hours: 6:00 AM - 12:00 PM, 5:30 PM - 9:00 PM</p>
              <a href={mapUrl} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 8, color: "#fff", fontWeight: 800, fontSize: 12 }}>Get directions ↗</a>
              <span style={{ display: "block", fontSize: 11, opacity: 0.78, marginTop: 4 }}>Please confirm current hours with the trainer before visiting.</span>
            </div>
          </div>

          <div style={{ background: "#fff", border: `1px solid ${palette.border}`, borderRadius: 20, padding: 28, boxShadow: "0 8px 40px rgba(93,112,68,0.1)" }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 800, color: "#1e1030" }}>Trainer Approval Required</h2>
            <p style={{ color: palette.textSoft, fontSize: 13, marginBottom: 20 }}>Self-registration is disabled. The trainer is the only person who can add new members.</p>
            {selectedPackage && (
              <div style={{ background: palette.primarySoft, border: `1px solid ${palette.primary}`, borderRadius: 10, padding: "10px 14px", marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span style={{ color: palette.primaryDark, fontWeight: 700, fontSize: 13 }}>Selected: {selectedPackage}</span>
                <span style={{ color: palette.primaryDark, fontWeight: 800, fontSize: 15 }}>{packages.find((p) => p.name === selectedPackage)?.price}</span>
              </div>
            )}
            <div style={{ background: "#f7f5eb", borderRadius: 10, padding: "10px 14px", marginBottom: 16, border: `1px solid ${palette.border}` }}>
              <p style={{ margin: 0, fontSize: 12, color: palette.textSoft, lineHeight: 1.6 }}>Contact the trainer on WhatsApp to create your account and activate your membership.</p>
            </div>
            <a href={`https://wa.me/919014944750?text=${encodeURIComponent(`Hi, I want to join Just4You Ladies Gym${selectedPackage ? ` for the ${selectedPackage} package` : ""}. Please help me with membership.`)}`}
              target="_blank" rel="noreferrer"
              style={{ display: "block", textAlign: "center", padding: 15, borderRadius: 12, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontSize: 15, fontWeight: 800, textDecoration: "none", boxShadow: "0 4px 20px rgba(93,112,68,0.35)", marginBottom: 12 }}>
              💬 Contact Trainer on WhatsApp
            </a>
            <p style={{ textAlign: "center", color: palette.textSoft, fontSize: 13, marginTop: 14 }}>
              Already a member? <span onClick={onEnter} style={{ color: palette.primary, fontWeight: 700, cursor: "pointer" }}>Sign in</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ fontFamily: "'Segoe UI', sans-serif", color: "#1e1030", overflowX: "hidden" }}>
      <style>{`
        * { box-sizing: border-box; }
        @media(max-width:768px){
          .desktop-only{display:none!important}
          .mobile-only{display:flex!important}
          .hero-cards{grid-template-columns:1fr!important}
          .hero-pad{padding:90px 20px 40px!important}
          .hero-title{font-size:38px!important;letter-spacing:-1px!important}
          .section-pad{padding:48px 20px!important}
          .grid-2{grid-template-columns:1fr!important}
          .grid-3{grid-template-columns:1fr!important}
          .grid-6{grid-template-columns:1fr 1fr!important}
          .trainer-grid{grid-template-columns:1fr!important}
          .footer-stack{grid-template-columns:1fr!important}
          .mobile-menu-panel{display:grid!important}
        }
        @media(min-width:769px){
          .mobile-only{display:none!important}
          .grid-6{grid-template-columns:repeat(3,1fr)!important}
        }
        @media(max-width:440px){.grid-6{grid-template-columns:1fr!important}.hero-title{font-size:34px!important}}
        .hover-lift{transition:transform 0.25s ease,box-shadow 0.25s ease!important}
        .hover-lift:hover{transform:translateY(-4px)!important;box-shadow:0 20px 50px rgba(93,112,68,0.18)!important}
        .hover-btn{transition:transform 0.2s ease,opacity 0.2s ease!important}
        .hover-btn:hover{transform:translateY(-2px)!important;opacity:0.9!important}
        .tea-card{transition:transform 0.25s ease,box-shadow 0.25s ease,border-color 0.2s ease!important}
        .tea-card:hover{transform:translateY(-5px)!important;box-shadow:0 24px 60px rgba(93,112,68,0.16)!important}
        .nav-link{transition:color 0.2s ease!important}
        .nav-link:hover{color:#4c6534!important}
        .mobile-menu-panel a,.mobile-menu-panel button{font:inherit;text-align:left;text-decoration:none}
        a,button{transition:all 0.2s ease!important}
      `}</style>

      {/* NAVBAR */}
      <nav style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 100, background: "rgba(255,255,255,0.97)", backdropFilter: "blur(12px)", borderBottom: `1px solid ${palette.border}`, padding: "0 24px", height: 64, display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 24px rgba(93,112,68,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12 }}>J4Y</div>
          <h1 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: palette.primaryDark }}>Just4You Ladies Gym</h1>
        </div>
        <div className="desktop-only" style={{ display: "flex", gap: 24, alignItems: "center" }}>
          {[["Packages", "#packages"], ["About", "#about"], ["Contact", "#contact"]].map(([label, href]) => (
            <a key={label} href={href} className="nav-link" style={{ color: palette.textSoft, textDecoration: "none", fontSize: 14, fontWeight: 600 }}>{label}</a>
          ))}
          <button onClick={onTeaPage} className="hover-btn" style={{ padding: "9px 18px", borderRadius: 12, border: `2px solid ${palette.border}`, background: palette.primarySoft, color: palette.primaryDark, fontWeight: 700, cursor: "pointer", fontSize: 14 }}>🍵 Tea Orders</button>
          <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ padding: "9px 18px", borderRadius: 12, border: `2px solid ${palette.primary}`, background: "transparent", color: palette.primary, fontWeight: 700, cursor: "pointer", fontSize: 14 }}>Talk to Trainer</button>
          <button onClick={onEnter} className="hover-btn" style={{ padding: "9px 18px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 14, boxShadow: "0 10px 18px rgba(103,67,164,0.16)" }}>Login</button>
        </div>
        <div className="mobile-only" style={{ gap: 7, alignItems: "center" }}>
          <button type="button" aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen((open) => !open)} style={{ width: 40, height: 40, borderRadius: 10, border: `1px solid ${palette.border}`, background: palette.primarySoft, color: palette.primaryDark, fontWeight: 900, cursor: "pointer", fontSize: 19 }}>{mobileMenuOpen ? "×" : "☰"}</button>
          <button onClick={onEnter} style={{ padding: "9px 12px", borderRadius: 10, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}>Login</button>
        </div>
      </nav>
      {mobileMenuOpen && <nav className="mobile-menu-panel" aria-label="Mobile navigation" style={{ display: "none", position: "fixed", top: 64, left: 0, right: 0, zIndex: 99, gap: 6, padding: 14, background: "#fff", borderBottom: `1px solid ${palette.border}`, boxShadow: "0 14px 30px rgba(76,101,52,0.15)" }}>
        {[["Membership plans", "#packages"], ["About the gym", "#about"], ["Find us", "#contact"]].map(([label, href]) => <a key={href} href={href} onClick={() => setMobileMenuOpen(false)} style={{ padding: "12px 10px", color: palette.primaryDark, borderRadius: 9 }}>{label}</a>)}
        <button type="button" onClick={() => { setMobileMenuOpen(false); onTeaPage(); }} style={{ padding: 12, border: 0, borderRadius: 9, color: palette.primaryDark, background: palette.primarySoft, cursor: "pointer" }}>🍵 Tea orders</button>
        <button type="button" onClick={() => { setMobileMenuOpen(false); setShowSignup(true); }} style={{ padding: 12, border: 0, borderRadius: 9, color: palette.primaryDark, background: "#f3f7e9", cursor: "pointer" }}>Talk to a trainer</button>
      </nav>}

      {/* HERO */}
      <div style={{ minHeight: "min(900px, 100vh)", position: "relative", display: "flex", alignItems: "center", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "url(https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=1400&q=80)", backgroundSize: "cover", backgroundPosition: "center top", filter: "brightness(0.22)" }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(135deg,${palette.heroStart}ee 0%,${palette.heroEnd}aa 60%,transparent 100%)` }} />
        <div className="hero-pad" style={{ position: "relative", zIndex: 1, padding: "110px 48px 60px", width: "100%", maxWidth: 1200, margin: "0 auto" }}>
          <div className="hero-cards" style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 48, alignItems: "center" }}>

            {/* LEFT — Gym info */}
            <div>
              <div style={{ display: "inline-block", background: "rgba(255,255,255,0.15)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff", padding: "7px 15px", borderRadius: 30, fontSize: 11, fontWeight: 800, letterSpacing: 1, marginBottom: 20 }}>
                WOMEN-ONLY FITNESS · MAHBUBNAGAR
              </div>
              <h1 className="hero-title" style={{ fontSize: 62, fontWeight: 900, color: "#fff", margin: "0 0 16px", lineHeight: 1.02, letterSpacing: -2 }}>
                Find your strength<br />at Just4You.
              </h1>
              <p style={{ fontSize: 16, color: "rgba(255,255,255,0.9)", margin: "0 0 14px", lineHeight: 1.75, maxWidth: 500 }}>
                A welcoming gym for women, with trainer support and workouts shaped around your goals.
              </p>
              <p style={{ fontSize: 12, color: "rgba(255,255,255,0.72)", margin: "0 0 26px" }}>
                Bageerath Colony · Near Medplus · Mahbubnagar
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 30 }}>
                <a href="#packages" className="hover-btn" style={{ display: "inline-flex", alignItems: "center", padding: "13px 22px", borderRadius: 14, border: "none", background: "#fff", color: palette.primaryDark, fontWeight: 800, cursor: "pointer", fontSize: 14, textDecoration: "none", boxShadow: "0 10px 24px rgba(48,24,92,0.16)" }}>Explore memberships <span aria-hidden="true" style={{ marginLeft: 8 }}>→</span></a>
                <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ padding: "12px 20px", borderRadius: 14, border: "2px solid rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.12)", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 14 }}>Talk to a trainer</button>
                <a href="tel:+919014944750" className="hover-btn" style={{ padding: "12px 18px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.12)", color: "#fff", fontWeight: 700, textDecoration: "none", fontSize: 14 }}>Call now</a>
                <a href={whatsappUrl("Hi, I would like to visit Just4You Ladies Gym. Please share more details.")} target="_blank" rel="noreferrer" className="hover-btn" style={{ padding: "12px 18px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.4)", background: "rgba(255,255,255,0.12)", color: "#fff", fontWeight: 700, textDecoration: "none", fontSize: 14 }}>WhatsApp</a>
              </div>
              <div style={{ display: "flex", gap: 22, flexWrap: "wrap", color: "rgba(255,255,255,0.84)", fontSize: 12, fontWeight: 600 }}>
                <span>✓ Women-only space</span><span>✓ Personalized plans</span><span>✓ Trainer guidance</span>
              </div>
            </div>

            {/* RIGHT — clear next steps and member sign-in */}
            <div className="hover-lift" style={{ background: "rgba(255,255,255,0.96)", border: "1px solid rgba(255,255,255,0.7)", borderRadius: 24, padding: 26, boxShadow: "0 24px 70px rgba(39,18,70,0.22)" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 8, color: palette.primaryDark, fontSize: 11, fontWeight: 900, letterSpacing: 1, marginBottom: 10 }}><span style={{ width: 8, height: 8, borderRadius: 99, background: palette.primary }} /> YOUR FIRST VISIT</div>
              <h2 style={{ margin: "0 0 8px", color: "#1e1030", fontSize: 23, fontWeight: 900, lineHeight: 1.2 }}>A simple way to get started</h2>
              <p style={{ margin: "0 0 18px", color: palette.textSoft, fontSize: 13, lineHeight: 1.65 }}>Ask us about the gym, find a plan that suits you, and get started with trainer guidance.</p>
              <div style={{ background: "#f3f7e9", border: `1px solid ${palette.border}`, borderRadius: 12, padding: 12, marginBottom: 16 }}>
                <strong style={{ display: "block", color: palette.primaryDark, fontSize: 12, marginBottom: 4 }}>Visit us in Mahbubnagar</strong>
                <span style={{ display: "block", color: palette.textSoft, fontSize: 11, lineHeight: 1.5 }}>Near Medplus · Morning 6:00–12:00 · Evening 5:30–9:00</span>
                <a href={mapUrl} target="_blank" rel="noreferrer" style={{ display: "inline-block", marginTop: 7, color: palette.primaryDark, fontSize: 11, fontWeight: 800 }}>Get directions ↗</a>
              </div>
              <div style={{ display: "grid", gap: 12, marginBottom: 20 }}>
                {[["01", "Choose a membership", "Compare the available plans below."], ["02", "Talk with our trainer", "Ask questions or arrange a visit."], ["03", "Start at your pace", "Get a routine tailored to your goals."]].map(([number, title, description]) => (
                  <div key={number} style={{ display: "grid", gridTemplateColumns: "34px 1fr", gap: 10, alignItems: "start" }}>
                    <span style={{ width: 30, height: 30, borderRadius: 10, background: palette.primarySoft, color: palette.primaryDark, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900 }}>{number}</span>
                    <span><strong style={{ display: "block", color: "#1e1030", fontSize: 13 }}>{title}</strong><small style={{ display: "block", color: palette.textSoft, fontSize: 11, marginTop: 2 }}>{description}</small></span>
                  </div>
                ))}
              </div>
              <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ width: "100%", padding: 13, borderRadius: 12, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 14, marginBottom: 10 }}>Ask about joining</button>
              <p style={{ textAlign: "center", color: palette.textSoft, fontSize: 12, margin: 0 }}>Already a member? <button onClick={onEnter} style={{ border: 0, background: "transparent", color: palette.primaryDark, fontWeight: 800, cursor: "pointer", padding: 0, font: "inherit" }}>Sign in</button></p>
            </div>
          </div>
        </div>
      </div>

      {/* WELLNESS OPTIONS */}
      <div className="section-pad" style={{ padding: "56px 48px", background: "#f3f7e9" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <span style={{ background: "#e5ecd9", color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>WELLNESS OPTIONS</span>
            <h2 style={{ fontSize: 34, fontWeight: 900, margin: "14px 0 10px", color: "#1e1030" }}>Choose Your Wellness Path</h2>
            <p style={{ color: palette.textSoft, fontSize: 15, margin: 0 }}>Gym memberships, real tea leaves, and herbal blends — all in one place.</p>
          </div>
          <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
            <div className="hover-lift" style={{ background: "#fff", border: `1px solid ${palette.border}`, borderRadius: 22, padding: 28, boxShadow: "0 10px 30px rgba(93,112,68,0.08)" }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, background: "#f3f7e9", color: palette.primaryDark, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, marginBottom: 12 }}>GYM</div>
              <h3 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 900, color: "#1e1030" }}>Ladies Gym</h3>
              <p style={{ margin: "0 0 18px", color: palette.textSoft, fontSize: 14, lineHeight: 1.8 }}>Membership dates, personalized workouts and diet plans, progress tracking, and one-to-one trainer support.</p>
              <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ padding: "12px 22px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 14 }}>Talk to Trainer</button>
            </div>
            <div className="hover-lift" style={{ background: "#fff", border: `1px solid ${palette.border}`, borderRadius: 22, padding: 28, boxShadow: "0 10px 30px rgba(93,112,68,0.08)" }}>
              <div style={{ width: 54, height: 54, borderRadius: 16, background: palette.primarySoft, color: palette.primaryDark, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18, marginBottom: 12 }}>TEA</div>
              <h3 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 900, color: "#1e1030" }}>100% Real Leaf Teas & Herbal Blends</h3>
              <p style={{ margin: "0 0 18px", color: palette.textSoft, fontSize: 14, lineHeight: 1.8 }}>Explore 5 tea and herbal blend options, including green, blue, pink, meetha pan, and herbal blends.</p>
              <button onClick={onTeaPage} className="hover-btn" style={{ display: "inline-block", padding: "12px 22px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 14 }}>Open Tea Page</button>
            </div>
          </div>
        </div>
      </div>

      {/* TEA PREVIEW */}
      <div id="tea-shop" className="section-pad" style={{ padding: "80px 48px", background: "linear-gradient(180deg,#fffdf5 0%,#eff3e6 100%)" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <span style={{ background: palette.primarySoft, color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>TEA SHOP</span>
            <h2 style={{ fontSize: 36, fontWeight: 900, margin: "14px 0 10px", color: "#1e1030" }}>100% Real Leaf Teas & Herbal Blends</h2>
            <p style={{ color: palette.textSoft, fontSize: 15, margin: 0 }}>5 tea and herbal blend options — order from the dedicated tea page.</p>
          </div>
          <div className="grid-6" style={{ display: "grid", gap: 16, marginBottom: 28 }}>
            {teaProducts.map((tea) => (
              <div key={tea.id} className="tea-card hover-lift" style={{ background: "#f7f5eb", border: `1px solid ${palette.border}`, borderRadius: 22, padding: 22, boxShadow: "0 8px 24px rgba(93,112,68,0.08)", position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", right: -16, top: -16, width: 80, height: 80, borderRadius: "50%", background: "rgba(142,107,204,0.07)" }} />
                <div style={{ position: "relative", zIndex: 1 }}>
                  <div style={{ width: 52, height: 52, borderRadius: 16, background: tea.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, marginBottom: 12, border: `1px solid ${palette.border}` }}>{tea.emoji}</div>
                  <div style={{ background: palette.primarySoft, color: palette.primaryDark, borderRadius: 999, padding: "4px 10px", fontSize: 10, fontWeight: 700, display: "inline-block", marginBottom: 8 }}>{tea.mood}</div>
                  <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 900, color: "#1e1030" }}>{tea.name}</h3>
                  <p style={{ margin: "0 0 12px", color: palette.textSoft, fontSize: 12, lineHeight: 1.6 }}>{tea.note}</p>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 18, fontWeight: 900, color: palette.primary }}>{tea.price}</span>
                    <button onClick={onTeaPage} className="hover-btn" style={{ padding: "7px 14px", borderRadius: 10, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", border: "none", fontWeight: 800, fontSize: 12, cursor: "pointer" }}>Order</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ background: `linear-gradient(135deg,${palette.heroStart},${palette.heroEnd})`, borderRadius: 24, padding: 24, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", boxShadow: "0 18px 40px rgba(93,112,68,0.16)" }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, opacity: 0.86, marginBottom: 6 }}>READY TO ORDER?</div>
              <div style={{ fontSize: 22, fontWeight: 900, marginBottom: 4 }}>Visit the dedicated tea page</div>
              <div style={{ fontSize: 14, opacity: 0.9 }}>Fill details, review total, and order online or by WhatsApp.</div>
            </div>
            <button onClick={onTeaPage} className="hover-btn" style={{ padding: "14px 22px", borderRadius: 16, border: "none", background: "#fff", color: palette.primaryDark, fontWeight: 900, fontSize: 14, cursor: "pointer", boxShadow: "0 12px 24px rgba(48,24,92,0.14)" }}>
              Open Tea Page →
            </button>
          </div>
        </div>
      </div>

      {/* PACKAGES */}
      <div id="packages" className="section-pad" style={{ padding: "80px 48px", background: "#f7f5eb" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <span style={{ background: "#f3f7e9", color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>MEMBERSHIP PLANS</span>
            <h2 style={{ fontSize: 36, fontWeight: 900, margin: "14px 0 10px", color: "#1e1030" }}>Choose Your Package</h2>
            <p style={{ color: palette.textSoft, fontSize: 15 }}>Simple, transparent pricing with no hidden fees.</p>
          </div>
          <div className="grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 16 }}>
            {packages.map((pkg, i) => (
              <div key={pkg.id} className="hover-lift" style={{ background: "#fff", border: i === 2 ? `2px solid ${palette.accent}` : `1px solid ${palette.border}`, borderRadius: 20, padding: "28px 22px", textAlign: "center", boxShadow: i === 2 ? "0 12px 48px rgba(93,112,68,0.15)" : "0 4px 20px rgba(93,112,68,0.06)", position: "relative" }}>
                {pkg.tag && <div style={{ position: "absolute", top: -13, left: "50%", transform: "translateX(-50%)", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", padding: "4px 14px", borderRadius: 20, fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" }}>{pkg.tag}</div>}
                <div style={{ width: 56, height: 56, margin: "0 auto 12px", borderRadius: 16, background: pkg.color, color: pkg.border, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 18 }}>{pkg.badge}</div>
                <h3 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 6px", color: "#1e1030" }}>{pkg.name}</h3>
                <p style={{ color: palette.textSoft, fontSize: 12, margin: "0 0 16px" }}>{pkg.duration}</p>
                <span style={{ fontSize: 36, fontWeight: 900, color: palette.primaryDark }}>{pkg.price}</span>
                <p style={{ color: palette.textSoft, fontSize: 12, margin: "6px 0 20px" }}>{pkg.per}</p>
                <div style={{ textAlign: "left", marginBottom: 24 }}>
                  {(pkg.id === "personal"
                    ? ["All equipment", "Personalized workouts", "BMI tracking", "One-to-one trainer support"]
                    : ["All equipment", "Personalized workouts", "BMI tracking", i >= 1 ? "Trainer support" : null, i >= 2 ? "Protein included" : null, i >= 2 ? "Nutrition guide" : null]
                  ).filter(Boolean).map((feat) => (
                    <div key={feat} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#f3f7e9", color: palette.primaryDark, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontWeight: 800, fontSize: 10 }}>✓</div>
                      <span style={{ fontSize: 12, color: "#1e1030" }}>{feat}</span>
                    </div>
                  ))}
                </div>
                <button onClick={() => openPackage(pkg)} className="hover-btn" style={{ width: "100%", padding: "12px", borderRadius: 10, border: "none", background: i === 2 ? `linear-gradient(135deg,${palette.accent},${palette.primaryDark})` : "#f3f7e9", color: i === 2 ? "#fff" : palette.primaryDark, fontWeight: 800, cursor: "pointer", fontSize: 14 }}>
                  Ask about {pkg.name}
                </button>
              </div>
            ))}
          </div>
          <p style={{ textAlign: "center", color: palette.textSoft, fontSize: 14, marginTop: 24 }}>Call us: <strong style={{ color: palette.primaryDark }}>+91 90149 44750</strong></p>
        </div>
      </div>

      {/* ABOUT */}
      <div id="about" className="section-pad" style={{ padding: "80px 48px", background: "#fff" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div className="trainer-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "center" }}>
            <div>
              <span style={{ background: "#f3f7e9", color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>ABOUT US</span>
              <h2 style={{ fontSize: 36, fontWeight: 900, margin: "14px 0 14px", lineHeight: 1.1, color: "#1e1030" }}>A welcoming place to <span style={{ color: palette.primaryDark }}>get stronger</span></h2>
              <p style={{ color: palette.textSoft, fontSize: 14, lineHeight: 1.9, marginBottom: 24 }}>Just4You is a women-only gym in Bageerath Colony, Mahbubnagar. Explore the membership options and talk with a trainer about your goals.</p>
              {["Women-only training space", "Trainer support", "Personalized weekly workout and diet plans", "Near Medplus in Bageerath Colony"].map((text) => (
                <div key={text} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: "#f3f7e9", color: palette.primaryDark, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, flexShrink: 0 }}>✓</div>
                  <span style={{ fontSize: 14, fontWeight: 500, color: "#1e1030" }}>{text}</span>
                </div>
              ))}
            </div>
            <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {["https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=400&q=80", "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&q=80", "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&q=80", "https://images.unsplash.com/photo-1549576490-b0b4831ef60a?w=400&q=80"].map((img, i) => (
                <div key={i} className="hover-lift" style={{ borderRadius: 14, overflow: "hidden", height: 140 }}>
                  <img src={img} alt="gym" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 0.4s ease" }} onMouseEnter={e => e.target.style.transform = "scale(1.05)"} onMouseLeave={e => e.target.style.transform = "scale(1)"} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* TRAINER */}
      <div className="section-pad" style={{ padding: "80px 48px", background: "#f7f5eb" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div className="trainer-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "center" }}>
            <div className="hover-lift" style={{ borderRadius: 20, overflow: "hidden", boxShadow: "0 16px 60px rgba(93,112,68,0.15)", height: 340 }}>
              <img src="https://images.unsplash.com/photo-1594381898411-846e7d193883?w=600&q=80" alt="Trainer" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </div>
            <div>
              <span style={{ background: "#f3f7e9", color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>YOUR TRAINER</span>
              <h2 style={{ fontSize: 32, fontWeight: 900, margin: "14px 0 12px", lineHeight: 1.1, color: "#1e1030" }}>Guidance that fits <span style={{ color: palette.primaryDark }}>your goals</span></h2>
              <p style={{ color: palette.textSoft, fontSize: 14, lineHeight: 1.8, marginBottom: 20 }}>Talk with the trainer about your routine, your goals, and the support that works for you.</p>
              {["One-to-one trainer support", "Personalized workout planning", "Weekly diet plans", "Progress tracking"].map((item) => (
                <div key={item} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 22, height: 22, borderRadius: "50%", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 10, fontWeight: 800 }}>✓</div>
                  <span style={{ fontSize: 14, fontWeight: 500, color: "#1e1030" }}>{item}</span>
                </div>
              ))}
              <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ marginTop: 20, padding: "13px 28px", borderRadius: 12, border: "none", background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 14, boxShadow: "0 4px 20px rgba(93,112,68,0.35)" }}>Train With Us</button>
            </div>
          </div>
        </div>
      </div>


      {/* CONTACT */}
      <div id="contact" className="section-pad" style={{ padding: "80px 48px", background: "#f7f5eb" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div className="trainer-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "center" }}>
            <div>
              <span style={{ background: "#f3f7e9", color: palette.primaryDark, padding: "6px 16px", borderRadius: 20, fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>FIND US</span>
              <h2 style={{ fontSize: 36, fontWeight: 900, margin: "14px 0 14px", lineHeight: 1.1, color: "#1e1030" }}>Visit <span style={{ color: palette.primaryDark }}>Just4You</span></h2>
              <p style={{ color: palette.textSoft, fontSize: 14, lineHeight: 1.8, marginBottom: 24 }}>Call or message us to ask about the gym or arrange a visit.</p>
              {[["Address", gymAddress], ["Landmark", "Near Medplus"], ["Phone", "+91 90149 44750"], ["Hours", "Morning: 6:00 AM - 12:00 PM • Evening: 5:30 PM - 9:00 PM"]].map(([label, val]) => (
                <div key={label} style={{ display: "flex", gap: 14, marginBottom: 16, alignItems: "flex-start" }}>
                  <div style={{ width: 48, height: 36, borderRadius: 10, background: "#f3f7e9", color: palette.primaryDark, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, flexShrink: 0 }}>{label.slice(0, 4).toUpperCase()}</div>
                  <div>
                    <p style={{ margin: "0 0 2px", fontSize: 10, color: palette.textSoft, fontWeight: 700, letterSpacing: 0.5 }}>{label.toUpperCase()}</p>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 500, lineHeight: 1.5, color: "#1e1030" }}>{val}</p>
                  </div>
                </div>
              ))}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
                <a href={mapUrl} target="_blank" rel="noreferrer" className="hover-btn" style={{ padding: "11px 16px", borderRadius: 11, background: "#e5ecd9", color: palette.primaryDark, textDecoration: "none", fontWeight: 800, fontSize: 13 }}>Open in Maps ↗</a>
                <a href="tel:+919014944750" className="hover-btn" style={{ padding: "11px 16px", borderRadius: 11, background: "#fff", border: `1px solid ${palette.border}`, color: palette.primaryDark, textDecoration: "none", fontWeight: 800, fontSize: 13 }}>Call the gym</a>
                <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="hover-btn" style={{ padding: "11px 16px", borderRadius: 11, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", textDecoration: "none", fontWeight: 800, fontSize: 13 }}>WhatsApp us</a>
              </div>
            </div>
            <div className="hover-lift" style={{ background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, borderRadius: 20, padding: 36, textAlign: "center", color: "#fff", boxShadow: "0 24px 80px rgba(93,112,68,0.25)" }}>
              <h3 style={{ fontSize: 24, fontWeight: 900, margin: "0 0 10px" }}>Ready to Start?</h3>
              <p style={{ opacity: 0.85, fontSize: 14, marginBottom: 24, lineHeight: 1.7 }}>Tell us what you’re looking for, and our trainer can help you explore the next step.</p>
              <button onClick={() => setShowSignup(true)} className="hover-btn" style={{ width: "100%", padding: 14, borderRadius: 12, border: "none", background: "#fff", color: palette.primaryDark, fontWeight: 800, cursor: "pointer", fontSize: 15, marginBottom: 10 }}>Contact Trainer</button>
              <button onClick={onEnter} className="hover-btn" style={{ width: "100%", padding: 14, borderRadius: 12, border: "2px solid rgba(255,255,255,0.5)", background: "transparent", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 15 }}>Already a Member? Login</button>
              <div style={{ marginTop: 20, padding: 14, background: "rgba(255,255,255,0.15)", borderRadius: 10 }}>
                <p style={{ margin: "0 0 4px", fontSize: 12, opacity: 0.85 }}>Call us directly</p>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>+91 90149 44750</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div style={{ background: "#26351f", padding: "40px 24px" }}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <div className="footer-stack" style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 32, marginBottom: 32 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: `linear-gradient(135deg,${palette.accent},${palette.primaryDark})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12 }}>J4Y</div>
                <h3 style={{ margin: 0, color: "#fff", fontSize: 16, fontWeight: 900 }}>Just4You Ladies Gym</h3>
              </div>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13, lineHeight: 1.7, maxWidth: 260 }}>Mahbubnagar's women-only fitness and wellness destination.</p>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13, marginTop: 10 }}>+91 90149 44750</p>
              <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>Bageerath Colony, Mahbubnagar</p>
            </div>
            <div>
              <h4 style={{ color: "#fff", fontWeight: 700, marginBottom: 14, fontSize: 13 }}>Packages</h4>
              {packages.map((pkg) => (
                <button key={pkg.id} type="button" onClick={() => openPackage(pkg)} style={{ display: "block", border: 0, padding: 0, margin: "0 0 9px", background: "transparent", color: "rgba(255,255,255,0.72)", fontSize: 12, cursor: "pointer" }}>{pkg.name} · {pkg.price}</button>
              ))}
            </div>
            <div>
              <h4 style={{ color: "#fff", fontWeight: 700, marginBottom: 14, fontSize: 13 }}>Members</h4>
              <p style={{ margin: "0 0 8px" }}><button type="button" onClick={onEnter} style={{ border: 0, padding: 0, background: "transparent", color: "rgba(255,255,255,0.72)", fontSize: 12, cursor: "pointer" }}>Member Login</button></p>
              <p style={{ margin: "0 0 8px" }}><button type="button" onClick={() => setShowSignup(true)} style={{ border: 0, padding: 0, background: "transparent", color: "rgba(255,255,255,0.72)", fontSize: 12, cursor: "pointer" }}>Contact Trainer</button></p>
              <p style={{ margin: "0 0 8px" }}><button type="button" onClick={onTeaPage} style={{ border: 0, padding: 0, background: "transparent", color: "rgba(255,255,255,0.72)", fontSize: 12, cursor: "pointer" }}>Tea Orders</button></p>
              <p style={{ margin: "0 0 8px" }}><a href={mapUrl} target="_blank" rel="noreferrer" style={{ color: "rgba(255,255,255,0.72)", fontSize: 12 }}>Open location in Maps</a></p>
              <h4 style={{ color: "#fff", fontWeight: 700, margin: "16px 0 10px", fontSize: 13 }}>Hours</h4>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, margin: 0 }}>Daily: 6:00 AM - 12:00 PM and 5:30 PM - 9:00 PM</p>
            </div>
          </div>
          <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, margin: 0 }}>© 2026 Just4You Ladies Gym, Mahbubnagar.</p>
            <p style={{ color: "rgba(255,255,255,0.3)", fontSize: 12, margin: 0 }}>Built for women-focused fitness and wellness.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
