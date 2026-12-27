import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { writeUserJson } from "../utils/userStorage";

const API_BASE = "http://127.0.0.1:8000";

function scoreLabel(score) {
  const value = Number(score || 0);
  if (value <= 30) return { text: "Good", tone: "good" };
  if (value <= 60) return { text: "Moderate", tone: "warn" };
  return { text: "High Wastage", tone: "bad" };
}

function interviewLabel(score) {
  const value = Number(score || 0);
  if (value >= 80) return { text: "Strong", tone: "good" };
  if (value >= 60) return { text: "Practice More", tone: "warn" };
  return { text: "Needs Focus", tone: "bad" };
}

function typeMeta(type) {
  if (type === "interview") return { label: "Mock Interview", icon: "MI", tone: "purple" };
  if (type === "roadmap") return { label: "Career Roadmap", icon: "RM", tone: "green" };
  return { label: "Skill Analysis", icon: "SA", tone: "blue" };
}

function formatDate(value) {
  if (!value) return "Recent activity";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Recent activity" : date.toLocaleString();
}

function skillLabel(value) {
  if (value && typeof value === "object") {
    return value.skill || value.name || value.title || value.label || "Skill";
  }
  return String(value);
}

export default function History() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    async function loadHistory() {
      if (!user?.uid) return;
      setLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_BASE}/history/${user.uid}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Could not load history.");
        setActivities(data.activities || []);
      } catch (err) {
        setError(err.message || "Could not load history.");
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, [user?.uid]);

  const visibleItems = useMemo(() => (
    filter === "all" ? activities : activities.filter((item) => item.type === filter)
  ), [activities, filter]);

  const counts = useMemo(() => ({
    all: activities.length,
    analysis: activities.filter((item) => item.type === "analysis").length,
    interview: activities.filter((item) => item.type === "interview").length,
    roadmap: activities.filter((item) => item.type === "roadmap").length,
  }), [activities]);

  const openItem = (item) => {
    if (item.type === "interview") {
      writeUserJson(user?.uid, "mockInterviewReport", item.raw);
      navigate("/mock-interview");
      return;
    }

    if (item.type === "roadmap") {
      writeUserJson(user?.uid, "careerRoadmapReport", item.raw?.roadmap || item.raw);
      navigate("/career-roadmap");
      return;
    }

    const report = {
      ...item.raw?.dashboard_report,
      resultId: item.raw?._id,
      raw: item.raw,
    };
    writeUserJson(user?.uid, "skillReport", report);
    navigate("/dashboard");
  };

  return (
    <main className="historyPage">
      <style>{css}</style>

      <section className="historyHero">
        <div>
          <p className="eyebrow">History</p>
          <h1>Saved activity</h1>
          <p>Open reports, interviews, and roadmaps from one clean timeline.</p>
        </div>
        <div className="heroStats">
          <Stat label="Reports" value={counts.analysis} />
          <Stat label="Interviews" value={counts.interview} />
          <Stat label="Roadmaps" value={counts.roadmap} />
        </div>
      </section>

      <section className="historyBody">
        <nav className="filters">
          {[
            ["all", "All"],
            ["analysis", "Skill Analysis"],
            ["interview", "Mock Interview"],
            ["roadmap", "Career Roadmap"],
          ].map(([id, label]) => (
            <button key={id} className={filter === id ? "active" : ""} onClick={() => setFilter(id)}>
              {label} <span>{counts[id]}</span>
            </button>
          ))}
        </nav>

        {loading && <EmptyCard text="Loading your complete history..." />}
        {error && <EmptyCard text={error} error />}

        {!loading && !error && visibleItems.length === 0 && (
          <section className="emptyCard">
            <h2>No activity found</h2>
            <p>Run analysis, finish a mock interview, or generate a roadmap. It will appear here automatically.</p>
            <button onClick={() => navigate("/upload")}>Analyze Resume</button>
          </section>
        )}

        {!loading && !error && visibleItems.length > 0 && (
          <section className="timeline">
            {visibleItems.map((item) => (
              <HistoryCard key={`${item.type}-${item.id}`} item={item} onOpen={() => openItem(item)} />
            ))}
          </section>
        )}
      </section>
    </main>
  );
}

function Stat({ label, value }) {
  return <article><strong>{value}</strong><span>{label}</span></article>;
}

function EmptyCard({ text, error }) {
  return <section className={`emptyCard ${error ? "error" : ""}`}>{text}</section>;
}

function HistoryCard({ item, onOpen }) {
  const meta = typeMeta(item.type);
  const label = item.type === "interview"
    ? interviewLabel(item.score)
    : item.type === "analysis"
      ? scoreLabel(item.score)
      : { text: item.status || "Generated", tone: "good" };
  const buttonText = item.type === "interview"
    ? "View Final Result"
    : item.type === "roadmap"
      ? "Open Roadmap"
      : "View Report";

  return (
    <article className="historyCard">
      <div className={`typeIcon ${meta.tone}`}>{meta.icon}</div>
      <div className="historyMain">
        <div className="historyTop">
          <span className={`typePill ${meta.tone}`}>{meta.label}</span>
          <span className="dateText">{formatDate(item.created_at)}</span>
        </div>
        <h2>{item.title}</h2>
        {item.skills?.length > 0 && (
          <div className="chips">
            {item.skills.slice(0, 3).map((skill, index) => {
              const label = skillLabel(skill);
              return <span key={`${label}-${index}`}>{label}</span>;
            })}
          </div>
        )}
      </div>
      <div className="historyScore">
        <strong>{item.score ?? "-"}</strong>
        <span>{item.score_label}</span>
        {item.secondary_score !== undefined && item.secondary_score !== null && (
          <small>{item.secondary_score} {item.secondary_label}</small>
        )}
        <em className={label.tone}>{label.text}</em>
      </div>
      <button className="openBtn" onClick={onOpen}>{buttonText}</button>
    </article>
  );
}

const css = `
*{box-sizing:border-box}.historyPage{min-height:100vh;background:linear-gradient(180deg,#f6faff,#eef5ff);color:#07111f;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif}.historyHero{background:radial-gradient(circle at 84% 12%,rgba(251,191,36,.25),transparent 24%),linear-gradient(135deg,#071a55,#214eea 58%,#14b8a6);padding:102px 7vw 66px;display:flex;align-items:flex-end;justify-content:space-between;gap:28px}.eyebrow{margin:0 0 10px;color:rgba(255,255,255,.86);font-size:.72rem;font-weight:900;letter-spacing:.1em;text-transform:uppercase}.historyHero h1{margin:0;color:white;font-size:clamp(2rem,4vw,3.6rem);letter-spacing:0;line-height:1.05}.historyHero p{max-width:560px;color:rgba(255,255,255,.92);line-height:1.55;font-size:.98rem}.heroStats{display:grid;grid-template-columns:repeat(3,112px);gap:10px}.heroStats article{border:1px solid rgba(255,255,255,.38);border-radius:14px;background:rgba(255,255,255,.18);padding:14px;color:white;backdrop-filter:blur(10px);box-shadow:0 16px 34px rgba(7,17,31,.1)}.heroStats strong{display:block;font-size:1.55rem}.heroStats span{font-size:.74rem;font-weight:800;color:rgba(255,255,255,.9)}.historyBody{max-width:1160px;margin:-30px auto 0;padding:0 28px 70px}.filters{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:white;border:1px solid #c8daf5;border-radius:18px;padding:8px;box-shadow:0 14px 34px rgba(15,35,86,.12);margin-bottom:16px}.filters button{border:0;background:transparent;border-radius:12px;padding:13px 12px;color:#243449;font-weight:900;cursor:pointer}.filters button.active{background:linear-gradient(135deg,#214eea,#14b8a6);color:white}.filters span{margin-left:6px;border-radius:999px;background:#eaf2ff;color:#214eea;padding:2px 7px;font-size:.7rem}.filters button.active span{background:rgba(255,255,255,.22);color:white}.timeline{display:grid;gap:10px}.historyCard{display:grid;grid-template-columns:44px minmax(0,1fr) 126px max-content;gap:14px;align-items:center;background:white;border:1px solid #c8daf5;border-radius:17px;padding:14px 16px;box-shadow:0 10px 24px rgba(15,35,86,.07)}.typeIcon{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-weight:900;font-size:.78rem}.typeIcon.blue{background:#eaf2ff;color:#214eea}.typeIcon.purple{background:#f5f3ff;color:#7c3aed}.typeIcon.green{background:#ecfdf5;color:#059669}.historyTop{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.typePill{border-radius:999px;padding:5px 9px;font-size:.66rem;font-weight:900}.typePill.blue{background:#eaf2ff;color:#214eea}.typePill.purple{background:#f5f3ff;color:#7c3aed}.typePill.green{background:#ecfdf5;color:#059669}.dateText{font-size:.72rem;color:#475569;font-weight:800}.historyCard h2{margin:0;font-size:1rem;color:#07111f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.historyCard p{margin:0;color:#334155;line-height:1.45;font-size:.84rem}.chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.chips span{border:1px solid #b8cbff;background:#eaf2ff;color:#214eea;border-radius:999px;padding:4px 9px;font-size:.68rem;font-weight:900}.historyScore{border:1px solid #c8daf5;border-radius:14px;background:#f7fbff;padding:10px;text-align:center}.historyScore strong{display:block;font-size:1.45rem;color:#214eea;line-height:1}.historyScore span,.historyScore small{display:block;color:#475569;font-size:.68rem;font-weight:900;line-height:1.2}.historyScore em{display:inline-block;margin-top:7px;border-radius:999px;padding:4px 8px;font-size:.66rem;font-style:normal;font-weight:900}.historyScore em.good{background:#dcfce7;color:#059669}.historyScore em.warn{background:#fef3c7;color:#b45309}.historyScore em.bad{background:#fee2e2;color:#dc2626}.openBtn,.emptyCard button{border:0;border-radius:12px;background:linear-gradient(135deg,#214eea,#14b8a6);color:white;padding:11px 15px;font-weight:900;cursor:pointer;box-shadow:0 8px 18px rgba(33,78,234,.18);white-space:nowrap}.emptyCard{background:white;border:1px solid #c8daf5;border-radius:18px;padding:30px;color:#334155;box-shadow:0 12px 30px rgba(15,35,86,.08)}.emptyCard.error{border-color:#fca5a5;background:#fff7f7;color:#dc2626}.emptyCard h2{margin:0 0 8px;color:#07111f}.emptyCard p{line-height:1.6}@media(max-width:980px){.historyHero{flex-direction:column;align-items:flex-start}.heroStats,.filters{grid-template-columns:1fr 1fr}.historyCard{grid-template-columns:44px 1fr}.historyScore,.openBtn{grid-column:2}.historyScore{text-align:left}.openBtn{width:max-content}}@media(max-width:620px){.historyHero{padding:92px 20px 58px}.historyBody{padding:0 14px 50px}.heroStats,.filters{grid-template-columns:1fr}.historyCard{grid-template-columns:1fr}.typeIcon,.historyScore,.openBtn{grid-column:auto}.historyCard h2{white-space:normal}.openBtn{width:100%}}
`;
