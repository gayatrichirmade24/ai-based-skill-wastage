import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Homepage() {
  const { user } = useAuth();

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", background: "#fff", color: "#0f172a", overflowX: "hidden" }}>
      <style>{`
        .float-badge { animation: float 3s ease-in-out infinite; }
        .float-badge-2 { animation: float 3s ease-in-out infinite; animation-delay: 1.5s; }
        .feature-card { transition: transform 0.25s, box-shadow 0.25s; position: relative; overflow: hidden; }
        .feature-card:hover { transform: translateY(-6px); box-shadow: 0 22px 54px rgba(12,31,102,0.16); border-color:#9db8ff !important; }
        .feature-card::after { content:''; position:absolute; top:0; left:0; right:0; height:4px; background:linear-gradient(90deg,#214eea,#14b8a6,#fbbf24); border-radius:20px 20px 0 0; }
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.6;transform:scale(0.8)} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(28px)} to{opacity:1;transform:translateY(0)} }
        .hero-text { animation: fadeUp 0.8s ease both; }
        .hero-visual { animation: fadeUp 0.8s 0.2s ease both; }
        .pulse-dot { animation: pulse 2s infinite; }
        .hero-showcase { position: relative; }
        .hero-showcase::before { content:''; position:absolute; inset:18px 18px auto auto; width:130px; height:130px; border-radius:50%; background:rgba(251,191,36,.18); filter:blur(28px); }
        .hero-showcase::after { display:none; }
        .career-bot-card { position: relative; animation: float 4s ease-in-out infinite; }
        .bot-head { animation: botGlow 2.8s ease-in-out infinite; }
        .bot-eye { width: 9px; height: 9px; border-radius: 50%; background:#5eead4; box-shadow:0 0 12px rgba(94,234,212,.9); display:block; }
        .bot-eye { animation: blink 3.6s infinite; }
        .bot-antenna { animation: antenna 2.4s ease-in-out infinite; transform-origin: bottom center; }
        .bot-antenna span { position:absolute; top:-9px; left:50%; width:14px; height:14px; transform:translateX(-50%); border-radius:50%; background:#fbbf24; box-shadow:0 0 16px rgba(251,191,36,.8); }
        .bot-body span { width:14px; height:14px; border-radius:50%; background:#214eea; box-shadow:0 0 0 6px rgba(33,78,234,.12); display:block; }
        .laptop-base { position:absolute; left:-10px; right:-10px; bottom:-10px; height:12px; border-radius:0 0 14px 14px; background:#dbeafe; }
        .bot-laptop i { position:absolute; left:-12px; right:-12px; bottom:-12px; height:12px; border-radius:0 0 14px 14px; background:#dbeafe; }
        .bot-books span:first-child, .bot-books span:last-child { position:absolute; left:0; right:0; height:13px; border-radius:4px; border:2px solid rgba(255,255,255,.6); }
        .bot-books span:first-child { bottom:14px; background:#fbbf24; }
        .bot-books span:last-child { bottom:0; background:#ef4444; width:88%; left:10%; }
        .bot-plant b { position:absolute; left:11px; bottom:0; width:28px; height:26px; border-radius:5px 5px 10px 10px; background:#eaf2ff; border:2px solid rgba(255,255,255,.7); }
        .bot-plant i { position:absolute; bottom:22px; width:18px; height:36px; border-radius:18px 18px 0 18px; background:#22c55e; transform-origin:bottom center; }
        .bot-plant i:nth-child(1) { left:5px; transform:rotate(-28deg); background:#16a34a; }
        .bot-plant i:nth-child(2) { left:17px; height:44px; transform:rotate(4deg); background:#4ade80; }
        .bot-plant i:nth-child(3) { left:28px; transform:rotate(30deg); background:#22c55e; }
        .action-chip { position:absolute; z-index:8; display:flex; align-items:center; gap:6px; border:1px solid rgba(255,255,255,.32); background:rgba(255,255,255,.16); color:#fff; border-radius:999px; padding:5px 8px; font-size:.54rem; font-weight:900; box-shadow:0 12px 28px rgba(7,26,85,.16); backdrop-filter:blur(10px); animation: chipFloat 3.2s ease-in-out infinite; pointer-events:none; }
        .action-chip i { width:6px; height:6px; border-radius:50%; background:#5eead4; box-shadow:0 0 12px rgba(94,234,212,.9); }
        .action-chip.two { animation-delay:.8s; }
        .action-chip.three { animation-delay:1.6s; }
        @keyframes botGlow { 0%,100%{box-shadow:0 18px 38px rgba(7,26,85,.2)} 50%{box-shadow:0 22px 54px rgba(94,234,212,.28)} }
        @keyframes blink { 0%,92%,100%{transform:scaleY(1)} 95%{transform:scaleY(.12)} }
        @keyframes antenna { 0%,100%{transform:rotate(-4deg)} 50%{transform:rotate(6deg)} }
        @keyframes chipFloat { 0%,100%{transform:translateY(0);opacity:.92} 50%{transform:translateY(-8px);opacity:1} }
        @media(max-width:960px){
          .hero-inner { grid-template-columns: 1fr !important; padding: 110px 28px 80px !important; }
          .hero-visual-wrap { display: none !important; }
          .hero-showcase { grid-template-columns: 1fr !important; }
          .hero-showcase::after { display:none !important; }
          .features-grid { grid-template-columns: 1fr 1fr !important; }
          .stats-inner { grid-template-columns: repeat(2,1fr) !important; }
          .steps-grid { grid-template-columns: repeat(2,1fr) !important; }
          .steps-line { display: none !important; }
        }
        @media(max-width:600px){
          .features-grid { grid-template-columns: 1fr !important; }
          .stats-inner { grid-template-columns: 1fr 1fr !important; }
          .steps-grid { grid-template-columns: 1fr 1fr !important; }
        }
      `}</style>

      {/* HERO */}
      <section style={S.hero}>
        <div className="float-badge" style={{ ...S.floatBadge, top: 130, right: 60 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#16a34a", flexShrink: 0 }} />
          Skill Usage Insights
        </div>
        <div className="float-badge-2" style={{ ...S.floatBadge, bottom: 170, right: 40 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#f97316", flexShrink: 0 }} />
          98.66% System Accuracy
        </div>

        <div className="hero-inner" style={S.heroInner}>
          <div className="hero-text">
            <div style={S.heroBadge}>
              <span className="pulse-dot" style={{ width: 6, height: 6, background: "#5eead4", borderRadius: "50%", display: "inline-block", flexShrink: 0 }} />
              AI Career Intelligence Platform
            </div>
            <h1 style={S.heroTitle}>
              Turn Your Skills Into<br />
              Your <em style={{ fontStyle: "normal", color: "#fbbf24" }}>Next Career Move.</em>
            </h1>
            <p style={S.heroSubtitle}>
              Discover how your skills align with the job market. Get personalized career insights, job-fit analysis, skill-gap recommendations, and actionable career paths — all in one place.
            </p>
            {user ? (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <Link to="/dashboard" style={S.btnPrimary}>Go to Dashboard</Link>
                <a href="#how" style={S.btnGhost}>Learn More</a>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <Link to="/signup" style={S.btnPrimary}>Get Started Free</Link>
                <Link to="/login" style={S.btnSecondary}>Login</Link>
                <a href="#how" style={S.btnGhost}>Learn More</a>
              </div>
            )}
          </div>

          <div className="hero-visual hero-visual-wrap" style={{ display: "flex", justifyContent: "center" }}>
            <div style={S.heroCard}>
              <div style={S.magnifyIcon}>🔍</div>
              <h3 style={{ color: "#fff", fontSize: "1.2rem", fontWeight: 700, marginBottom: 8 }}>Career Intelligence Report</h3>
              <p style={{ color: "rgba(255,255,255,0.9)", fontSize: "0.88rem", lineHeight: 1.6, marginBottom: 20 }}>
                Get a clear breakdown of active skills, wasted skills, job fit, ATS readiness, and better career roles.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 20 }}>
                <span style={S.skillTag}>React - Active</span>
                {["Python - Underused", "SQL - High Value", "TypeScript - Learn Next"].map(s => (
                  <span key={s} style={{ ...S.skillTag, background: "rgba(251,191,36,0.22)", borderColor: "rgba(251,191,36,0.55)", color: "#fde68a" }}>{s}</span>
                ))}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {[{ n: "65%", l: "Wastage" }, { n: "81%", l: "Job Fit" }, { n: "98.66%", l: "Accuracy" }].map(s => (
                  <div key={s.l} style={S.statBox}>
                    <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "#fff" }}>{s.n}</div>
                    <div style={{ fontSize: "0.68rem", color: "rgba(255,255,255,0.82)", marginTop: 2 }}>{s.l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, lineHeight: 0 }}>
          <svg viewBox="0 0 1440 80" preserveAspectRatio="none" fill="white" style={{ display: "block", width: "100%", height: 80 }}>
            <path d="M0,40 C360,80 1080,0 1440,40 L1440,80 L0,80 Z" />
          </svg>
        </div>
      </section>

      {/* STATS BAND */}
      <div style={S.statsBand}>
        <div className="stats-inner" style={S.statsInner}>
          {[
            { num: "98.66", suffix: "%", label: "System Accuracy" },
            { num: "5",     suffix: "",  label: "AI Evaluation Modules" },
            { num: "3",     suffix: "",  label: "Career Support Tools" },
            { num: "360",   suffix: "°", label: "Career Analysis" },
          ].map(s => (
            <div key={s.label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: "2.8rem", fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
                <span style={{ color: "#fff" }}>{s.num}</span>
                <span style={{ color: "#fbbf24" }}>{s.suffix}</span>
              </div>
              <div style={{ color: "rgba(255,255,255,0.9)", fontSize: "0.9rem", marginTop: 10, fontWeight: 700 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* FEATURES */}
      <section id="features" style={{ padding: "96px 0", background: "#fff" }}>
        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 48px" }}>
          <div style={{ textAlign: "center", marginBottom: 56 }}>
            <div style={S.sectionTag}>Why Choose Us</div>
            <h2 style={S.sectionTitle}>Everything You Need to Grow</h2>
            <p style={{ color: "#334155", fontSize: "1rem", lineHeight: 1.7, maxWidth: 500, margin: "0 auto" }}>
              From resume parsing to personalized reskilling paths — we've got your career covered.
            </p>
          </div>
          <div className="features-grid" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 24 }}>
            {[
              { icon: "📄", title: "Resume AI Parser", desc: "Upload your PDF resume and our AI instantly extracts all your skills, experience, and qualifications accurately." },
              { icon: "📊", title: "Skill Gap Analysis", desc: "See exactly which skills are being used vs wasted — with detailed matching against current job market demand." },
              { icon: "🎯", title: "Career Suggestions", desc: "Get AI-powered recommendations for jobs that best match your full skill set, including roles you haven't considered." },
              { icon: "🚀", title: "Reskilling Roadmap", desc: "Personalized learning paths with curated courses to upskill into higher-paying roles in the Indian market." },
              { icon: "🤝", title: "Employer Connect", desc: "Get matched with 500+ hiring partners actively looking for your skill profile — direct applications, no middlemen." },
              { icon: "🔒", title: "Private & Secure", desc: "Your resume data stays private. We never share your personal information without explicit consent." },
            ].map(f => (
              <div key={f.title} className="feature-card" style={S.featureCard}>
                <div style={S.featIcon}>{f.icon}</div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#07111f", marginBottom: 10 }}>{f.title}</h3>
                <p style={{ fontSize: "0.88rem", color: "#334155", lineHeight: 1.65, margin: 0 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" style={{ padding: "96px 0", background: "linear-gradient(180deg,#f7fbff,#eef5ff)" }}>
        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 48px" }}>
          <div style={{ textAlign: "center", marginBottom: 56 }}>
            <div style={S.sectionTag}>Simple Process</div>
            <h2 style={S.sectionTitle}>How It Works</h2>
            <p style={{ color: "#334155", fontSize: "1rem", lineHeight: 1.7, maxWidth: 420, margin: "0 auto" }}>
              Four simple steps to unlock your full career potential.
            </p>
          </div>
          <div className="steps-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 24, position: "relative" }}>
            <div className="steps-line" style={{ position: "absolute", top: 34, left: "12.5%", right: "12.5%", height: 3, background: "linear-gradient(90deg,#214eea,#14b8a6)", zIndex: 0 }} />
            {[
              { n: 1, title: "Complete Profile", desc: "Add education, current role, experience, and skills." },
              { n: 2, title: "Upload Resume", desc: "The system extracts skills and resume details automatically." },
              { n: 3, title: "Analyze Skill Usage", desc: "It compares your skills with your current role and market demand." },
              { n: 4, title: "Improve Career Path", desc: "Get dashboard insights, ATS score, roadmap, chatbot, and mock interview support." },
            ].map(s => (
              <div key={s.n} style={{ textAlign: "center", position: "relative", zIndex: 1, padding: "0 8px" }}>
                <div style={S.stepNum}>{s.n}</div>
                <h4 style={{ fontSize: "1rem", fontWeight: 800, color: "#07111f", marginBottom: 8 }}>{s.title}</h4>
                <p style={{ fontSize: "0.85rem", color: "#334155", lineHeight: 1.6, margin: 0 }}>{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section style={{ padding: "96px 48px", background: "#fff", textAlign: "center" }}>
          <div style={S.ctaBox}>
            <h2 style={{ fontSize: "2rem", fontWeight: 800, color: "#fff", marginBottom: 14, letterSpacing: "-0.03em", position: "relative", zIndex: 1 }}>
              Ready to Unlock Your Full Potential?
            </h2>
            <p style={{ color: "rgba(255,255,255,0.88)", fontSize: "1rem", lineHeight: 1.65, marginBottom: 36, position: "relative", zIndex: 1 }}>
              Join over 10 lakh professionals who've discovered their true career potential with AI-powered skill analysis.
            </p>
            <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap", position: "relative", zIndex: 1 }}>
              <Link to="/signup" style={S.btnPrimary}>Get Started Free</Link>
              <a href="#how" style={S.btnSecondary}>Learn More</a>
            </div>
          </div>
        </section>
      )}

      {/* FOOTER */}
      <footer style={{ background: "#0f172a", color: "rgba(255,255,255,0.6)", padding: "40px 48px", textAlign: "center", fontSize: "0.85rem" }}>
        © 2026 <span style={{ color: "#fff", fontWeight: 600 }}>SkillNirva AI</span> · Built for India's Workforce · Privacy Policy · Terms
      </footer>
    </div>
  );
}

const S = {
  hero: {
    minHeight: "100vh",
    background: "radial-gradient(circle at 78% 22%, rgba(251,191,36,.24), transparent 22%), linear-gradient(135deg, #071a55 0%, #214eea 52%, #14b8a6 100%)",
    position: "relative", overflow: "hidden",
    display: "flex", alignItems: "center",
  },
  heroInner: {
    position: "relative", zIndex: 2,
    maxWidth: 1160, margin: "0 auto", padding: "120px 48px 100px",
    display: "grid", gridTemplateColumns: "1fr 1fr", gap: 64, alignItems: "center",
    width: "100%",
  },
  heroVisualWrap: {
    display: "flex",
    justifyItems: "center",
    justifyContent: "center",
    alignContent: "center",
  },
  heroShowcase: {
    width: "100%",
    maxWidth: 660,
    minHeight: 350,
    borderRadius: 32,
    padding: "30px 32px",
    background: "linear-gradient(145deg,rgba(255,255,255,.20),rgba(255,255,255,.08))",
    border: "1px solid rgba(255,255,255,.32)",
    boxShadow: "0 30px 80px rgba(0,0,0,.22)",
    backdropFilter: "blur(16px)",
    overflow: "hidden",
    display: "grid",
    gridTemplateColumns: "1.05fr .8fr",
    gap: 34,
    alignItems: "start",
  },
  illustrationSide: {
    minHeight: 218,
    display: "grid",
    placeItems: "start center",
    position: "relative",
    zIndex: 2,
    paddingTop: 0,
  },
  heroBadge: {
    display: "inline-flex", alignItems: "center", gap: 8,
    background: "rgba(255,255,255,0.17)", border: "1px solid rgba(255,255,255,0.42)",
    color: "#fff", fontSize: "0.76rem", fontWeight: 800, letterSpacing: "0.06em",
    padding: "6px 14px", borderRadius: 20, marginBottom: 24, textTransform: "uppercase",
  },
  heroTitle: {
    fontSize: "clamp(2.2rem,4vw,3.4rem)", fontWeight: 800, lineHeight: 1.15,
    color: "#fff", letterSpacing: "-0.03em", marginBottom: 20,
  },
  heroSubtitle: {
    fontSize: "1rem", color: "rgba(255,255,255,0.92)",
    lineHeight: 1.75, marginBottom: 36, maxWidth: 440,
  },
  heroCard: {
    background: "linear-gradient(160deg,rgba(255,255,255,0.22),rgba(255,255,255,0.1))", border: "1px solid rgba(255,255,255,0.36)",
    borderRadius: 24, padding: "32px 28px", backdropFilter: "blur(12px)",
    width: "100%", maxWidth: 400,
    boxShadow: "0 24px 60px rgba(0,0,0,0.2)",
    position: "relative",
    zIndex: 2,
  },
  botCard: {
    width: "100%",
    maxWidth: "none",
    minHeight: 210,
    borderRadius: 24,
    padding: "6px 8px 8px",
    background: "transparent",
    border: "0",
    backdropFilter: "none",
    boxShadow: "none",
    position: "relative",
    overflow: "visible",
  },
  handNote: {
    position: "absolute",
    top: -2,
    left: 18,
    color: "#fff",
    fontSize: ".84rem",
    lineHeight: 1.08,
    fontWeight: 800,
    transform: "rotate(-7deg)",
    letterSpacing: "0.01em",
    textShadow: "0 8px 18px rgba(7,26,85,.28)",
  },
  botScene: {
    position: "relative",
    minHeight: 200,
    display: "grid",
    placeItems: "center",
    paddingTop: 2,
    transform: "scale(.76)",
    transformOrigin: "top center",
  },
  botGlow: {
    position: "absolute",
    width: 188,
    height: 132,
    borderRadius: "50%",
    background: "radial-gradient(circle,rgba(94,234,212,.42),rgba(33,78,234,.14),transparent 70%)",
    filter: "blur(6px)",
    top: 50,
  },
  botAntenna: {
    position: "absolute",
    top: 34,
    left: "50%",
    width: 4,
    height: 24,
    background: "#dbeafe",
    borderRadius: 999,
    zIndex: 3,
  },
  botHead: {
    width: 108,
    height: 84,
    borderRadius: "28px 28px 34px 34px",
    background: "linear-gradient(180deg,#f8fbff,#9dd7ff)",
    border: "3px solid rgba(255,255,255,.9)",
    position: "relative",
    zIndex: 4,
    display: "grid",
    placeItems: "center",
  },
  botFace: {
    width: 72,
    height: 40,
    borderRadius: 18,
    background: "linear-gradient(135deg,#071a55,#0f2b63)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    boxShadow: "inset 0 0 18px rgba(94,234,212,.22)",
  },
  botSmile: {
    width: 18,
    height: 10,
    borderBottom: "3px solid #5eead4",
    borderRadius: "0 0 18px 18px",
    marginTop: 5,
  },
  botEarLeft: {
    position: "absolute",
    left: -18,
    top: 28,
    width: 26,
    height: 34,
    borderRadius: 999,
    background: "linear-gradient(180deg,#eaf2ff,#60a5fa)",
    border: "3px solid rgba(255,255,255,.85)",
  },
  botEarRight: {
    position: "absolute",
    right: -18,
    top: 28,
    width: 26,
    height: 34,
    borderRadius: 999,
    background: "linear-gradient(180deg,#eaf2ff,#60a5fa)",
    border: "3px solid rgba(255,255,255,.85)",
  },
  botBody: {
    width: 72,
    height: 52,
    borderRadius: "24px 24px 18px 18px",
    background: "linear-gradient(180deg,#eaf2ff,#4f8df8)",
    border: "3px solid rgba(255,255,255,.86)",
    marginTop: -4,
    position: "relative",
    zIndex: 3,
    display: "grid",
    placeItems: "center",
  },
  laptop: {
    position: "absolute",
    left: 12,
    bottom: 20,
    width: 106,
    height: 62,
    borderRadius: "12px 12px 8px 8px",
    background: "linear-gradient(145deg,#1d4ed8,#38bdf8)",
    border: "2px solid rgba(255,255,255,.55)",
    zIndex: 5,
    color: "#fff",
    fontSize: ".66rem",
    fontWeight: 900,
    display: "grid",
    placeItems: "center",
    boxShadow: "0 18px 34px rgba(7,26,85,.28)",
  },
  books: {
    position: "absolute",
    right: 44,
    bottom: 22,
    width: 70,
    height: 32,
    zIndex: 5,
  },
  plant: {
    position: "absolute",
    right: 8,
    bottom: 26,
    width: 44,
    height: 68,
    zIndex: 5,
  },
  magnifyIcon: {
    width: 58, height: 58, background: "rgba(255,255,255,0.18)",
    borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center",
    marginBottom: 18, fontSize: 26,
  },
  skillTag: {
    background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.38)",
    color: "#fff", padding: "5px 12px", borderRadius: 20, fontSize: "0.77rem", fontWeight: 700,
  },
  statBox: {
    flex: 1, background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,.16)", borderRadius: 12, padding: "12px 8px", textAlign: "center",
  },
  floatBadge: {
    position: "absolute", background: "#fff", borderRadius: 12,
    padding: "10px 16px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
    display: "flex", alignItems: "center", gap: 8,
    fontSize: "0.8rem", fontWeight: 600, color: "#0f172a", whiteSpace: "nowrap", zIndex: 3,
  },
  btnPrimary: {
    background: "linear-gradient(135deg,#f97316,#fbbf24)", color: "#07111f",
    padding: "13px 28px", borderRadius: 10, fontWeight: 700, fontSize: "0.92rem",
    border: "none", boxShadow: "0 4px 20px rgba(249,115,22,0.4)",
    display: "inline-block",
  },
  btnSecondary: {
    background: "rgba(255,255,255,0.15)", color: "#fff",
    padding: "13px 28px", borderRadius: 10, fontWeight: 600, fontSize: "0.92rem",
    border: "1px solid rgba(255,255,255,0.35)", display: "inline-block",
  },
  btnGhost: {
    background: "transparent", color: "#fff",
    padding: "13px 24px", borderRadius: 10, fontWeight: 600, fontSize: "0.92rem",
    border: "1px solid rgba(255,255,255,0.3)", display: "inline-block",
  },
  statsBand: {
    background: "linear-gradient(135deg, #071a55, #214eea)",
    padding: "64px 48px",
  },
  statsInner: {
    maxWidth: 1160, margin: "0 auto",
    display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 40, alignItems: "center",
  },
  sectionTag: {
    display: "inline-block", background: "#eaf2ff", color: "#214eea",
    fontSize: "0.76rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em",
    padding: "6px 16px", borderRadius: 20, marginBottom: 14,
  },
  sectionTitle: {
    fontSize: "clamp(1.8rem,3vw,2.4rem)", fontWeight: 800,
    letterSpacing: "-0.03em", color: "#07111f", marginBottom: 12,
  },
  featureCard: {
    background: "linear-gradient(180deg,#ffffff,#f6faff)", borderRadius: 20, padding: "32px 26px",
    border: "1px solid #c8daf5", boxShadow: "0 12px 30px rgba(15,35,86,.07)",
  },
  featIcon: {
    width: 52, height: 52, borderRadius: 13,
    background: "linear-gradient(135deg, #214eea, #14b8a6)",
    display: "flex", alignItems: "center", justifyContent: "center",
    marginBottom: 18, fontSize: 22,
    boxShadow: "0 6px 16px rgba(37,99,235,0.25)",
  },
  stepNum: {
    width: 70, height: 70, borderRadius: "50%",
    background: "linear-gradient(135deg, #214eea, #14b8a6)",
    display: "flex", alignItems: "center", justifyContent: "center",
    margin: "0 auto 18px", fontSize: "1.35rem", fontWeight: 800, color: "#fff",
    boxShadow: "0 8px 24px rgba(37,99,235,0.3)",
    border: "4px solid #fff",
  },
  ctaBox: {
    maxWidth: 700, margin: "0 auto",
    background: "linear-gradient(135deg, #071a55, #214eea 65%, #14b8a6)",
    borderRadius: 28, padding: "64px 56px",
    position: "relative", overflow: "hidden",
    boxShadow: "0 32px 72px rgba(26,58,143,0.25)",
  },
};
