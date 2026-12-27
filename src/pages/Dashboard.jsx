import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { readUserJson, writeUserJson } from "../utils/userStorage";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const API_BASE = "http://127.0.0.1:8000";

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function scoreMeaning(score) {
  if (score <= 30) return { label: "Good", tone: "good", text: "Your current role is using most of your skills." };
  if (score <= 60) return { label: "Moderate", tone: "warn", text: "Some useful skills are not used enough in your current role." };
  return { label: "High wastage", tone: "bad", text: "Many of your skills are not visible in your current role." };
}

function fitMeaning(score) {
  if (score >= 80) return { label: "Strong match", tone: "good", text: "Your role matches your profile well." };
  if (score >= 55) return { label: "Medium match", tone: "warn", text: "Your role uses some skills, but better alignment is possible." };
  return { label: "Weak match", tone: "bad", text: "Your current role is not using many of your strengths." };
}

function demandMeaning(score, source) {
  const prefix = source === "live" ? "Live job posts" : "Market records";
  if (score >= 70) return { label: "Good demand", tone: "good", text: `${prefix} show strong demand for your matching roles and skills.` };
  if (score >= 45) return { label: "Moderate demand", tone: "warn", text: `${prefix} show useful demand, but stronger role alignment can improve it.` };
  return { label: "Low demand", tone: "bad", text: `${prefix} show limited demand for the current skill-role match.` };
}

function atsMeaning(score, hasAts) {
  if (!hasAts) return { label: "Needs JD", tone: "warn", text: "Paste a job description to compare resume keywords, sections, and skill coverage." };
  return fitMeaning(score);
}

function normalizeRoles(roleMatches = []) {
  return roleMatches.map((role, index) => ({
    title: role.title || role.role || "Recommended Role",
    match: num(role.match ?? role.match_percent),
    skillMatch: num(role.skillMatch ?? role.skill_match_percent ?? role.match),
    marketScore: num(role.marketScore ?? role.market_score),
    demand: num(role.marketDemand ?? role.market_demand ?? role.companies),
    demandLevel: role.demandLevel || role.demand_level || "Mapped from dataset",
    source: role.source || "Skill mapping",
    marketSkills: role.marketTopSkills || role.market_top_skills || [],
    missingSkills: role.missingSkills || role.missing_skills || [],
    jobLinks: role.jobPortalLinks || role.job_portal_links || buildJobPortalLinks(role.title || role.role || "Recommended Role"),
    locations: role.topLocations || role.top_locations || [],
    tag: index === 0 ? "Best option" : index === 1 ? "Strong option" : "Explore",
  }));
}

function buildJobPortalLinks(roleTitle) {
  const query = encodeURIComponent(`${roleTitle} India`);
  const slug = String(roleTitle || "jobs").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "jobs";
  return [
    { portal: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?keywords=${query}` },
    { portal: "Naukri", url: `https://www.naukri.com/${slug}-jobs` },
    { portal: "Indeed", url: `https://in.indeed.com/jobs?q=${query}` },
    { portal: "Glassdoor", url: `https://www.glassdoor.co.in/Job/india-${slug}-jobs-SRCH_IL.0,5_IN115.htm` },
    { portal: "Google Jobs", url: `https://www.google.com/search?q=${query}+jobs&ibp=htl;jobs` },
  ];
}

function normalizeRecommendations(items = []) {
  return items.map((item, index) => {
    if (typeof item === "string") {
      return { title: item.split(":")[0] || "Recommended action", action: item, priority: index < 2 ? "High" : "Medium" };
    }
    return {
      title: item.title || "Recommended action",
      action: item.action || item.why || "Improve this area to increase career fit.",
      priority: item.priority || "Medium",
    };
  });
}

function reportFromResult(result, existing = {}) {
  const dashboard = result.dashboard_report || {};
  return {
    ...dashboard,
    fileName: existing.fileName || result.file_name || "Uploaded Resume",
    resultId: result._id || result.result_id,
    raw: result,
  };
}

function resumeIdeas(report) {
  const raw = report.raw || {};
  const unused = raw.unused_skills || report.skills?.filter((s) => s.status !== "active").map((s) => s.name) || [];
  const missing = raw.missing_skills || [];
  const matched = raw.matched_skills || report.skills?.filter((s) => s.status === "active").map((s) => s.name) || [];
  const ideas = [];
  if (unused.length) ideas.push(`Show ${unused.slice(0, 2).join(" and ")} using projects, GitHub, or measurable resume points.`);
  if (missing.length) ideas.push(`Add one small project or certificate for ${missing.slice(0, 2).join(" and ")}.`);
  if (matched.length) ideas.push(`Strengthen active skills like ${matched.slice(0, 2).join(" and ")} with numbers and outcomes.`);
  ideas.push("Add portfolio, GitHub, or live demo links for your strongest work.");
  return ideas.slice(0, 4);
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState("summary");
  const [ready, setReady] = useState(false);
  const [report, setReport] = useState(() => readUserJson(user?.uid, "skillReport"));
  const [historyResults, setHistoryResults] = useState([]);
  const [liveMarket, setLiveMarket] = useState(null);
  const profile = readUserJson(user?.uid, "userProfile", {});
  const reportUserId = report?.raw?.firebase_uid;

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 150);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    setReport(readUserJson(user?.uid, "skillReport"));
    setHistoryResults([]);
    setLiveMarket(null);
  }, [user?.uid]);

  useEffect(() => {
    const uid = user?.uid || reportUserId;
    if (!uid) return;

    let cancelled = false;
    fetch(`${API_BASE}/results/${uid}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((latestResult) => {
        if (!latestResult || cancelled) return;
        setReport((currentReport) => {
          const freshReport = reportFromResult(latestResult, currentReport || {});
          writeUserJson(uid, "skillReport", freshReport);
          return freshReport;
        });
      })
      .catch(() => {
        // Keep cached report if backend is not running.
      });

    fetch(`${API_BASE}/history/${uid}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((historyData) => {
        if (!historyData || cancelled) return;
        setHistoryResults(historyData.results || []);
      })
      .catch(() => {
        setHistoryResults([]);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid, reportUserId]);

  useEffect(() => {
    if (!report) return;
    const roles = normalizeRoles(report.roleMatches || []);
    const roleNames = roles.map((role) => role.title).filter(Boolean).slice(0, 5);
    if (!roleNames.length) return;

    let cancelled = false;
    const query = encodeURIComponent(roleNames.join(","));
    fetch(`${API_BASE}/market-demand/live?roles=${query}&location=India`)
      .then((response) => (response.ok ? response.json() : null))
      .then((marketData) => {
        if (!marketData || cancelled) return;
        setLiveMarket(marketData);
      })
      .catch(() => {
        setLiveMarket(null);
      });

    return () => {
      cancelled = true;
    };
  }, [report?.resultId, report?.raw?._id]);

  const data = useMemo(() => {
    if (!report) return null;
    const skills = report.skills || [];
    const roles = normalizeRoles(report.roleMatches || []);
    const jobFit = num(report.raw?.job_fit_score ?? report.jobFitScore ?? roles[0]?.match);
    const wastage = num(report.wastageIndex ?? report.raw?.skill_wastage_score);
    const marketScores = roles.map((role) => num(role.marketScore)).filter((score) => score > 0);
    const market = num(report.raw?.market_demand_score ?? report.marketDemandScore, marketScores[0] || roles[0]?.match || 0);
    const growthFallback = Math.round((jobFit + Math.max(0, 100 - wastage) + market) / 3);
    const growth = num(report.raw?.career_growth_score ?? report.careerGrowthScore, growthFallback);
    const roadmap = report.careerRoadmap || report.raw?.career_roadmap || {};
    return {
      skills,
      roles,
      jobFit,
      wastage,
      market,
      growth,
      roadmap,
      marketInsights: liveMarket || report.marketInsights || report.raw?.market_insights || {},
      ats: report.atsAnalysis || report.raw?.ats_analysis || {},
      recommendations: normalizeRecommendations(report.recommendations || []),
      resumeIdeas: resumeIdeas(report),
      radar: skills.map((s) => ({
        skill: s.name.length > 12 ? s.name.slice(0, 12) : s.name,
        fullName: s.name,
        proficiency: num(s.proficiency),
        utilization: Math.max(0, num(s.proficiency) - num(s.wastage)),
      })),
      pie: [
        { name: "Underused", value: wastage },
        { name: "Used", value: Math.max(0, 100 - wastage) },
      ],
    };
  }, [report, liveMarket]);

  if (!report || !data) {
    return (
      <main className="dash empty">
        <style>{css}</style>
        <section className="emptyCard">
          <p className="eyebrow">Dashboard</p>
          <h1>No report yet</h1>
          <p>Complete your profile and upload your resume to generate your skill utilization report.</p>
          <button onClick={() => navigate("/upload")}>Upload Resume</button>
        </section>
      </main>
    );
  }

  const name = user?.displayName || profile?.name || "User";
  const firstName = name.split(" ")[0];
  const currentRole = profile?.job || profile?.profession || "Current role";
  const wastageInfo = scoreMeaning(data.wastage);
  const fitInfo = fitMeaning(data.jobFit);
  const active = num(report.activeCount);
  const underused = num(report.underusedCount);
  const wasted = num(report.wastedCount, data.skills.filter((skill) => skill.status !== "active" && num(skill.wastage) > 60).length);
  const total = num(report.totalSkills, data.skills.length);
  const bestRole = data.roles[0];
  const resultTitle = data.wastage > 60 ? "High skill wastage detected" : data.wastage > 30 ? "Moderate skill wastage detected" : "Good skill utilization";
  const atsScore = data.ats?.atsScore;
  const hasAts = Number.isFinite(Number(atsScore));
  const atsInfo = atsMeaning(Number(atsScore), hasAts);
  const atsTone = atsInfo.tone;
  const marketInfo = demandMeaning(data.market, data.marketInsights?.source);
  const skillCountInfo = {
    label: `${active} active / ${underused + wasted} underused`,
    tone: "blue",
    text: "Skills found from your profile and resume. Active skills are clearly useful in the current role.",
  };
  const raw = report.raw || {};
  const activeSkills = raw.matched_skills || data.skills.filter((skill) => skill.status === "active").map((skill) => skill.name);
  const missingSkills = raw.missing_skills || bestRole?.missingSkills || [];
  const topWastedSkills = data.skills
    .filter((skill) => skill.status !== "active" || num(skill.wastage) > 50)
    .sort((a, b) => num(b.wastage) - num(a.wastage))
    .slice(0, 3);
  const marketSkillSet = new Set((data.marketInsights.top_skills || data.marketInsights.high_demand_skills || data.roles.flatMap((role) => role.marketSkills || [])).map((skill) => String(skill).toLowerCase()));
  const highSkill = data.skills.filter((skill) => num(skill.proficiency) >= 75);
  const matrix = {
    strength: highSkill.filter((skill) => marketSkillSet.has(skill.name.toLowerCase()) && num(skill.wastage) <= 45).slice(0, 3),
    wasted: highSkill.filter((skill) => num(skill.wastage) > 45).slice(0, 3),
    learn: missingSkills.slice(0, 3).map((name) => ({ name, reason: "High value for recommended roles" })),
    low: data.skills.filter((skill) => num(skill.proficiency) < 75 && !marketSkillSet.has(skill.name.toLowerCase())).slice(0, 3),
  };
  const currentResultId = report.resultId || raw._id || raw.result_id;
  const previousResult = historyResults.find((item) => String(item._id) !== String(currentResultId));
  const previousWastage = previousResult ? num(previousResult.skill_wastage_score ?? previousResult.dashboard_report?.wastageIndex) : null;
  const improvement = previousWastage !== null ? Math.round((previousWastage - data.wastage) * 100) / 100 : null;
  const futureRole = data.roles[1]?.title || "Specialized Software Role";
  const healthItems = [
    { label: "Current role fit", value: fitInfo.label, tone: fitInfo.tone, detail: "Job fit score" },
    { label: "Skill wastage risk", value: wastageInfo.label, tone: wastageInfo.tone, detail: "Lower is better" },
    { label: "Market opportunity", value: marketInfo.label, tone: marketInfo.tone, detail: data.marketInsights?.source === "live" ? "Live market" : "Dataset market" },
    { label: "Resume readiness", value: atsInfo.label, tone: atsTone, detail: "ATS readiness" },
  ];
  const scoreExplanations = [
    {
      title: "Skill Wastage",
      value: `${data.wastage}%`,
      status: wastageInfo.label,
      tone: wastageInfo.tone,
      text: "Shows how much of your detected skill strength is not clearly used in your current role.",
      formula: "Higher wastage = more unused or underused skills",
    },
    {
      title: "Job Fit",
      value: `${data.jobFit}%`,
      status: fitInfo.label,
      tone: fitInfo.tone,
      text: "Compares your profile and resume skills with the role requirements found by the system.",
      formula: "Higher fit = stronger current-role alignment",
    },
    {
      title: "ATS Readiness",
      value: hasAts ? `${atsScore}%` : "Not set",
      status: atsInfo.label,
      tone: atsTone,
      text: atsInfo.text,
      formula: "Uses keywords, required skills, and resume section quality",
    },
    {
      title: "Market Demand",
      value: `${data.market}%`,
      status: marketInfo.label,
      tone: marketInfo.tone,
      text: marketInfo.text,
      formula: data.marketInsights?.source === "live" ? "Based on live job demand when available" : "Based on stored job-market records",
    },
    {
      title: "Skills Found",
      value: total,
      status: skillCountInfo.label,
      tone: "blue",
      text: skillCountInfo.text,
      formula: "Extracted from profile, resume text, and saved analysis",
    },
    {
      title: "Best Role Match",
      value: `${bestRole?.match || 0}%`,
      status: bestRole?.title || "Recommended role",
      tone: "blue",
      text: "Ranks roles by skill overlap, missing skills, and available market signal.",
      formula: "Higher match = better fit for next career direction",
    },
  ];

  const printReport = () => {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(`
      <html><head><title>SkillNirva Report</title><style>
      body{font-family:Arial,sans-serif;color:#111827;padding:30px;line-height:1.5} h1{margin-bottom:4px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:20px 0}.card{border:1px solid #dbeafe;border-radius:10px;padding:14px;background:#f8faff}.score{font-size:26px;font-weight:800;color:#2563eb}@media print{button{display:none}}
      </style></head><body>
      <button onclick="window.print()" style="float:right;padding:10px 14px;background:#2563eb;color:#fff;border:0;border-radius:8px;font-weight:700">Save as PDF</button>
      <h1>SkillNirva AI Report</h1><p>${name} | ${currentRole}</p>
      <div class="grid"><div class="card"><div class="score">${data.wastage}%</div><b>Skill Wastage</b><p>${wastageInfo.text}</p></div><div class="card"><div class="score">${data.jobFit}%</div><b>Job Fit</b><p>${fitInfo.text}</p></div><div class="card"><div class="score">${data.market}%</div><b>Market Demand</b><p>Value of your skills in job data.</p></div><div class="card"><div class="score">${data.growth}%</div><b>Career Growth</b><p>Potential for better role alignment.</p></div></div>
      <h2>Best Role</h2><p>${bestRole?.title || "No role found"} - ${bestRole?.match || 0}% match</p>
      <h2>Skills To Improve</h2><p>${(bestRole?.missingSkills || []).join(", ") || "No major missing skills."}</p>
      <h2>Recommendations</h2><ul>${data.recommendations.map((r) => `<li><b>${r.title}:</b> ${r.action}</li>`).join("")}</ul>
      </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 300);
  };

  return (
    <main className="dash">
      <style>{css}</style>

      <section className="hero">
        <div>
          <p className="heroLabel">Dashboard</p>
          <h1>Welcome back, {firstName}</h1>
          <p>This report explains your skills in simple language: what is used, what is underused, and which career role fits better.</p>
        </div>
        <div className="heroCards">
          <HeroCard label="Skill Wastage" value={`${data.wastage}%`} tone={wastageInfo.tone} hint={wastageInfo.label} />
          <HeroCard label="Job Fit" value={`${data.jobFit}%`} tone={fitInfo.tone} hint={fitInfo.label} />
          <HeroCard label="Skills Found" value={total} tone="blue" hint={skillCountInfo.label} />
          <button className="downloadBtn" onClick={printReport}>Download Report</button>
        </div>
      </section>

      <section className="body">
        <nav className="tabs">
          {[["summary", "Summary"], ["skills", "Skills"], ["roles", "Career Roles"], ["mock", "Mock Interview"], ["roadmap", "Career Roadmap"]].map(([id, label]) => (
            <button key={id} onClick={() => (id === "mock" ? navigate("/mock-interview") : id === "roadmap" ? navigate("/career-roadmap") : setTab(id))} className={tab === id ? "on" : ""}>{label}</button>
          ))}
        </nav>

        {tab === "summary" && (
          <div className="stack">
            <section className={`executivePanel ${wastageInfo.tone}`}>
              <div className="verdictBlock">
                <p className="eyebrow">Career intelligence report</p>
                <h2>{resultTitle}</h2>
                <p>{wastageInfo.text} The system found <b>{total}</b> skills, but only <b>{active}</b> are clearly used in your current role.</p>
                <div className="scoreScale"><span>0-30 Good</span><span>31-60 Moderate</span><span>61-100 High wastage</span></div>
              </div>
              <div className="nextRoleBlock">
                <span>Best next direction</span>
                <h3>{bestRole?.title || "Career role not available"}</h3>
                <p>{bestRole?.match || 0}% role match using resume, profile, and market demand.</p>
                <button type="button" onClick={() => setTab("roles")}>View Career Roles</button>
              </div>
              <div className="metricStrip">
                <MiniMetric label="Skill Wastage" value={`${data.wastage}%`} tone={wastageInfo.tone} hint="Lower is better" />
                <MiniMetric label="Current Role Fit" value={`${data.jobFit}%`} tone={fitInfo.tone} hint={fitInfo.label} />
                <MiniMetric label="ATS Score" value={hasAts ? `${atsScore}%` : "Not set"} tone={atsTone} hint={atsInfo.label} />
                <MiniMetric label="Market Demand" value={`${data.market}%`} tone={marketInfo.tone} hint={marketInfo.label} />
              </div>
            </section>

            <section className="healthGrid">
              {healthItems.map((item) => <HealthItem key={item.label} item={item} />)}
            </section>

            <section className="panel scoreExplainPanel">
              <div className="sectionHead">
                <div>
                  <p className="eyebrow">Score explanations</p>
                  <h3>Every number has a reason</h3>
                </div>
                <span>Explainable AI view</span>
              </div>
              <div className="scoreExplainGrid">
                {scoreExplanations.map((item) => <ScoreExplain key={item.title} item={item} />)}
              </div>
            </section>

            <section className="plainGrid two dashboardExplainGrid">
              <div className="panel whyPanel">
                <p className="eyebrow">Why this score?</p>
                <h3>Explainable result</h3>
                <ul className="simpleList">
                  <li>{topWastedSkills.length ? `${topWastedSkills.map((skill) => skill.name).join(", ")} are present but not clearly used in ${currentRole}.` : "Most detected skills are aligned with your current role."}</li>
                  <li>{activeSkills.length ? `${activeSkills.slice(0, 4).join(", ")} are active skills used in your current role.` : "Active skills will appear after the system finds current-role matches."}</li>
                  <li>{missingSkills.length ? `${missingSkills.slice(0, 3).join(", ")} can improve your match for ${bestRole?.title || "the target role"}.` : "No major missing skill was found for the recommended role."}</li>
                </ul>
              </div>
              <div className="panel careerMovePanel">
                <p className="eyebrow">Best career move</p>
                <h3>{bestRole?.title || "Recommended role"}</h3>
                <p>{bestRole?.title || "This role"} is the current best fit. {futureRole} may use more of your skills as you improve the missing skills.</p>
                <div className="pathPreview"><span>{currentRole}</span><b /> <span>{bestRole?.title || "Better fit role"}</span><b /> <span>{futureRole}</span></div>
              </div>
            </section>

            <section className="plainGrid two progressAndWaste">
              <div className="panel progressPanel">
                <p className="eyebrow">Before vs after progress</p>
                <h3>{previousWastage !== null ? `${improvement >= 0 ? improvement : Math.abs(improvement)}% ${improvement >= 0 ? "improvement" : "increase in wastage"}` : "Progress starts from next analysis"}</h3>
                <div className="progressCompare">
                  <div><span>Previous</span><strong>{previousWastage !== null ? `${previousWastage}%` : "No previous report"}</strong></div>
                  <div><span>Current</span><strong>{data.wastage}%</strong></div>
                </div>
              </div>
              <div className="panel wastedPanel">
                <p className="eyebrow">Top 3 wasted skills</p>
                <h3>Biggest skill opportunities</h3>
                <div className="wastedList">{topWastedSkills.map((skill) => <SkillIssue key={skill.name} skill={skill} />)}</div>
              </div>
            </section>

            <section className="panel matrixPanel">
              <p className="eyebrow">Skill value matrix</p>
              <h3>Skill strength vs market demand</h3>
              <div className="matrixGrid">
                <MatrixCell title="Career strength" label="High skill + high demand" items={matrix.strength} tone="good" />
                <MatrixCell title="Wasted opportunity" label="High skill + low current use" items={matrix.wasted} tone="bad" />
                <MatrixCell title="Learn next" label="Low skill + high demand" items={matrix.learn} tone="warn" />
                <MatrixCell title="Low priority" label="Low skill + low demand" items={matrix.low} tone="blue" />
              </div>
            </section>

            <section className="panel atsReadinessPanel">
              <p className="eyebrow">Resume readiness / ATS</p>
              <div className="atsReadinessTop"><h3>{hasAts ? `${atsScore}% ATS readiness` : "ATS not calculated"}</h3><span className={`atsBadgeSmall ${atsTone}`}>{hasAts ? fitMeaning(Number(atsScore)).label : "Needs job description"}</span></div>
              {data.ats?.atsMode && <p className="atsModeNote">{data.ats.atsMode} {data.ats.atsTargetRole ? `for ${data.ats.atsTargetRole}` : ""}</p>}
              <div className="atsColumns">
                <div><b>Strengths</b><ul>{(data.ats?.strengths || ["Resume text is readable and usable for analysis."]).slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ul></div>
                <div><b>Weaknesses</b><ul>{(data.ats?.weaknesses || data.ats?.missingRequirements || ["Paste a job description for missing keyword detection."]).slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ul></div>
              </div>
            </section>

            <section className="featureLaunch">
              <FeatureCard
                title="AI Mock Interview"
                label="Practice"
                text="Start a role-based interview, answer questions, and get feedback on clarity, relevance, and technical depth."
                button="Start Interview"
                tone="interview"
                onClick={() => navigate("/mock-interview")}
              />
              <FeatureCard
                title="AI Career Roadmap"
                label="Plan"
                text="Create a personalized learning path using your skills, target role, timeline, and learning style."
                button="Create Roadmap"
                tone="roadmapLaunch"
                onClick={() => navigate("/career-roadmap")}
              />
            </section>

            <section className="plainGrid two">
              <div className="panel chartCard">
                <p className="eyebrow">Skill usage split</p>
                <h3>Used vs underused skills</h3>
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart><Pie data={data.pie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82}><Cell fill="#ef4444" /><Cell fill="#2563eb" /></Pie><Legend /><Tooltip /></PieChart>
                </ResponsiveContainer>
              </div>
              <div className="panel improvementCard">
                <div className="atsHeader">
                  <div>
                    <p className="eyebrow">Resume improvement</p>
                    <h3>ATS and resume clarity</h3>
                  </div>
                  <div className={`atsBadge ${atsTone}`}><strong>{hasAts ? `${atsScore}%` : "Not set"}</strong><span>ATS score</span></div>
                </div>
                {data.ats?.atsMode && <p className="atsModeNote">{data.ats.atsMode} {data.ats.atsTargetRole ? `for ${data.ats.atsTargetRole}` : ""}</p>}
                <p className="atsNote">{hasAts ? data.ats.explanation : data.ats?.explanation || "Paste a target job description on the Resume page to calculate ATS match accurately."}</p>
                <ul className="simpleList">{(data.ats?.recommendations?.length ? data.ats.recommendations : data.resumeIdeas).slice(0, 4).map((idea) => <li key={idea}>{idea}</li>)}</ul>
              </div>
            </section>

          </div>
        )}

        {tab === "skills" && (
          <div className="stack">
            <section className="skillIntro">
              <div>
                <p className="eyebrow">Skill understanding</p>
                <h2>Which skills are actually used, and which ones are being wasted?</h2>
                <p>Green cards are used in the current role. Yellow cards need stronger proof. Red cards are valuable skills that are not clearly used in the current occupation.</p>
              </div>
              <div className="skillMiniStats">
                <span><b>{active}</b> Active</span>
                <span><b>{underused}</b> Underused</span>
                <span><b>{wasted}</b> Wasted</span>
              </div>
            </section>
            <section className="panel chartPanel">
              <p className="eyebrow">Skill chart</p>
              <h2>Blue shows your skill strength. Orange shows how much the current role uses it.</h2>
              <ResponsiveContainer width="100%" height={320}>
                <RadarChart data={data.radar}><PolarGrid /><PolarAngleAxis dataKey="skill" tick={{ fontSize: 11 }} /><Radar name="Skill strength" dataKey="proficiency" stroke="#2563eb" fill="#2563eb" fillOpacity={0.12} /><Radar name="Used in role" dataKey="utilization" stroke="#f97316" fill="#f97316" fillOpacity={0.12} /><Legend /><Tooltip /></RadarChart>
              </ResponsiveContainer>
            </section>
            <section className="skillGrid">{data.skills.map((s) => <Skill key={s.name} skill={s} ready={ready} />)}</section>
          </div>
        )}

        {tab === "roles" && (
          <div className="stack">
            <section className="conclusion">
              <div><p className="eyebrow">Career recommendation</p><h2>{bestRole?.title || "Recommended role"}</h2><p>This role is suggested because it matches your skills and has demand in the job-market dataset.</p></div>
              <div className="bigScore blue"><strong>{bestRole?.match || 0}%</strong><span>Role match</span><small>Skill fit + missing skill gap + market signal</small></div>
            </section>
            <MarketInsights insights={data.marketInsights} roles={data.roles} />
            <section className="roleList">{data.roles.map((r) => <Role key={r.title} role={r} />)}</section>
            <section className="panel">
              <p className="eyebrow">Role comparison</p>
              <ResponsiveContainer width="100%" height={250}><BarChart data={data.roles} layout="vertical" margin={{ left: 0, right: 20 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" domain={[0, 100]} /><YAxis dataKey="title" type="category" width={150} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="match" fill="#2563eb" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer>
            </section>
          </div>
        )}

      </section>
    </main>
  );
}

function HeroCard({ label, value, tone, hint }) { return <div className={`heroCard ${tone}`}><strong>{value}</strong><span>{label}</span>{hint && <small>{hint}</small>}</div>; }
function ExplainCard({ title, value, text, tone }) { return <div className={`explain ${tone}`}><p>{title}</p><strong>{value}</strong><span>{text}</span></div>; }
function ScoreCard({ title, value, info, tone }) { return <div className={`scoreCard ${tone}`}><p>{title}</p><strong>{value}</strong><span>{info}</span></div>; }
function MiniMetric({ label, value, tone, hint }) { return <div className={`miniMetric ${tone}`}><strong>{value}</strong><span>{label}</span>{hint && <small>{hint}</small>}</div>; }
function HealthItem({ item }) { return <article className={`healthItem ${item.tone}`}><span>{item.label}</span><strong>{item.value}</strong>{item.detail && <small>{item.detail}</small>}</article>; }
function ScoreExplain({ item }) { return <article className={`scoreExplainCard ${item.tone}`}><div><span>{item.title}</span><strong>{item.value}</strong></div><b>{item.status}</b><p>{item.text}</p><small>{item.formula}</small></article>; }
function SkillIssue({ skill }) { return <article className="skillIssue"><b>{skill.name}</b><span>{num(skill.wastage)}% wasted</span><p>Valuable in your profile, but not clearly used in the current role.</p></article>; }
function MatrixCell({ title, label, items, tone }) { return <article className={`matrixCell ${tone}`}><span>{label}</span><h4>{title}</h4><p>{items.length ? items.map((item) => item.name || item).join(", ") : "No major item"}</p></article>; }
function FeatureCard({ title, label, text, button, tone, onClick }) { return <article className={`featureCard ${tone}`}><div><span>{label}</span><h3>{title}</h3><p>{text}</p></div><button type="button" onClick={onClick}>{button}</button></article>; }
function Skill({ skill, ready }) {
  const wastage = num(skill.wastage);
  const isActive = skill.status === "active";
  const status = isActive ? "Active" : wastage > 60 ? "Wasted" : "Underused";
  const tone = isActive ? "activeSkill" : wastage > 60 ? "wastedSkill" : "underusedSkill";
  const meaning = isActive ? "Used in current role" : wastage > 60 ? "Useful, but not used enough" : "Needs stronger proof";
  return <article className={`skill ${tone}`}><div><b>{skill.name}</b><span className={`skillBadge ${tone}`}>{status}</span></div><p className="skillMeaning">{meaning}</p><ProgressBar label="Skill strength" value={num(skill.proficiency)} color="#2563eb" ready={ready} /><ProgressBar label="Wastage" value={wastage} color={isActive ? "#16a34a" : wastage > 60 ? "#ef4444" : "#f59e0b"} ready={ready} /><p>{skill.reason}</p></article>;
}
function MarketInsights({ insights = {}, roles = [] }) {
  const topRoles = insights.top_roles || roles.slice(0, 3).map((role) => ({ role: role.title, demand: role.demand, skills: role.marketSkills }));
  const topSkills = insights.top_skills || insights.high_demand_skills || [...new Set(roles.flatMap((role) => role.marketSkills || []))];
  const records = num(insights.total_market_records_used || insights.records_used || topRoles.reduce((sum, role) => sum + num(role.demand), 0));
  const roleCount = num(insights.total_roles_analyzed || insights.roles_analyzed || roles.length);
  const isLive = insights.source === "live";
  const sourceLabel = insights.source_label || (isLive ? "Live market based" : "Dataset based");
  const providerText = isLive && insights.providers?.length ? ` Sources: ${insights.providers.join(", ")}.` : "";
  return <section className="marketPanel">
    <div className="marketHeader">
      <div><p className="eyebrow">Market insights</p><h2>{isLive ? "What live job-market demand says" : "What the real job-market dataset says"}</h2><p>{insights.message || "The system compares your skills with role demand, so recommendations are based on your profile plus market value."}{providerText}</p></div>
      <div className={`marketBadge ${isLive ? "live" : ""}`}>{sourceLabel}</div>
    </div>
    <div className="marketStats">
      <div><strong>{records || (isLive ? "Live" : "CSV")}</strong><span>{isLive ? "Live jobs found" : "Job records checked"}</span></div>
      <div><strong>{roleCount || roles.length}</strong><span>Career roles analyzed</span></div>
      <div><strong>{topRoles[0]?.role || roles[0]?.title || "Role demand"}</strong><span>Highest demand match</span></div>
    </div>
    <div className="marketContent">
      <div>
        <h3>Top matching market roles</h3>
        <div className="marketRows">{topRoles.slice(0, 4).map((role, index) => <div className="marketRow" key={`${role.role}-${index}`}><span>{role.role}</span><b>{num(role.demand) || roles[index]?.match || 0}</b></div>)}</div>
      </div>
      <div>
        <h3>Skills with market value</h3>
        <div className="marketSkills">{topSkills.slice(0, 10).map((skill) => <span key={skill}>{skill}</span>)}</div>
      </div>
    </div>
  </section>;
}
function ProgressBar({ label, value, color, ready }) { return <div className="miniBar"><div><span>{label}</span><b style={{ color }}>{value}%</b></div><i><em style={{ width: ready ? `${Math.min(100, value)}%` : 0, background: color }} /></i></div>; }
function Role({ role }) { return <article className="role"><div><h3>{role.title}</h3><p>{role.demand ? `${role.demand.toLocaleString()} market records` : "Matched from skills"} | {role.demandLevel}</p><p className="scoreReason">Role match combines your skill overlap, missing skill gap, and market demand signal.</p>{role.marketSkills.length > 0 && <p>Skills demanded: {role.marketSkills.slice(0, 5).join(", ")}</p>}{role.missingSkills.length > 0 && <p className="warnText">Learn next: {role.missingSkills.slice(0, 3).join(", ")}</p>}<div className="jobPortalLinks">{role.jobLinks.slice(0, 5).map((link) => <a key={link.portal} href={link.url} target="_blank" rel="noreferrer">{link.portal}</a>)}</div></div><div className="roleScore"><strong>{role.match}%</strong><span>{role.tag}</span><small>Explainable match</small></div></article>; }
const css = `
*{box-sizing:border-box}.dash{min-height:100vh;background:#eef4fb;color:#0f172a;font-family:'Plus Jakarta Sans',Inter,system-ui,sans-serif}.hero{background:linear-gradient(135deg,#1d4ed8,#2563eb 60%,#17a2b8);padding:92px 7vw 42px;display:flex;justify-content:space-between;gap:24px}.hero h1{margin:0 0 8px;color:white;font-size:clamp(1.8rem,3vw,2.7rem)}.hero p{color:rgba(255,255,255,.78);max-width:620px;line-height:1.6}.heroLabel,.eyebrow{margin:0 0 8px;color:#8fa3c1;font-size:.72rem;font-weight:900;letter-spacing:.08em;text-transform:uppercase}.heroLabel{color:rgba(255,255,255,.75)}.heroCards{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;max-width:560px}.heroCard{min-width:112px;padding:13px 15px;border:1px solid rgba(255,255,255,.35);border-radius:12px;background:rgba(255,255,255,.12);color:white}.heroCard strong{display:block;font-size:1.35rem}.heroCard span{font-size:.72rem;opacity:.85}.heroCard.good strong{color:#86efac}.heroCard.warn strong{color:#fbbf24}.heroCard.bad strong{color:#fecaca}.heroCard.blue strong{color:#bfdbfe}.hero button{border:1px solid rgba(255,255,255,.45);background:transparent;color:white;border-radius:12px;padding:12px 16px;font-weight:800;cursor:pointer}.body{max-width:1180px;margin:0 auto;padding:24px 28px 70px}.tabs{display:flex;gap:6px;background:white;border:1px solid #dbe3ef;border-radius:12px;padding:6px;margin-bottom:18px}.tabs button{border:0;background:transparent;border-radius:9px;padding:9px 18px;font-weight:800;color:#64748b;cursor:pointer}.tabs button.on{background:#2563eb;color:white}.stack{display:grid;gap:16px}.conclusion,.panel,.explain,.scoreCard,.skill,.role,.road,.emptyCard,.skillIntro,.marketPanel{background:white;border:1px solid #dbe3ef;border-radius:14px;box-shadow:0 2px 8px rgba(15,23,42,.04)}.conclusion{padding:22px;display:flex;align-items:center;justify-content:space-between;gap:18px}.conclusion h2,.skillIntro h2,.marketPanel h2{margin:0 0 8px;font-size:1.15rem}.conclusion p,.skillIntro p,.marketPanel p{margin:0;color:#64748b;line-height:1.6}.bigScore{min-width:130px;text-align:center;border-radius:12px;padding:14px;border:1px solid #dbe3ef}.bigScore strong{display:block;font-size:1.7rem}.bigScore span{font-size:.75rem;font-weight:900;color:#64748b}.bigScore.good{background:#dcfce7;color:#059669}.bigScore.warn{background:#fef3c7;color:#b45309}.bigScore.bad{background:#fee2e2;color:#dc2626}.bigScore.blue{background:#eff6ff;color:#2563eb}.plainGrid{display:grid;gap:14px}.plainGrid.three{grid-template-columns:1fr 1fr 1.4fr}.plainGrid.four{grid-template-columns:repeat(4,1fr)}.plainGrid.two{grid-template-columns:1fr 1fr}.explain,.scoreCard,.panel{padding:18px}.explain p,.scoreCard p{margin:0 0 8px;color:#64748b;font-size:.75rem;font-weight:900;text-transform:uppercase}.explain strong,.scoreCard strong{display:block;font-size:1.55rem;color:#2563eb}.explain span,.scoreCard span{display:block;margin-top:5px;color:#64748b;line-height:1.45;font-size:.8rem}.explain.good,.scoreCard.good{background:#ecfdf5;border-color:#86efac}.explain.warn,.scoreCard.warn{background:#fffbeb;border-color:#fcd34d}.explain.bad,.scoreCard.bad{background:#fef2f2;border-color:#fca5a5}.explain.blue,.scoreCard.blue{background:#eff6ff;border-color:#bfdbfe}.simpleList{margin:0;padding-left:18px;color:#475569;line-height:1.7}.actionList,.roleList,.roadmap{display:grid;gap:12px}.action{border:1px solid #e2e8f0;border-radius:12px;padding:14px}.action div{display:flex;justify-content:space-between;gap:10px}.action span{font-size:.7rem;border-radius:999px;padding:3px 8px;background:#eff6ff;color:#2563eb;font-weight:900}.action p{margin:8px 0 0;color:#64748b;line-height:1.5}.skillIntro{padding:20px;display:flex;align-items:center;justify-content:space-between;gap:18px;background:linear-gradient(135deg,#fff,#f8fbff)}.skillMiniStats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;min-width:330px}.skillMiniStats span{border:1px solid #dbe3ef;background:#f8fafc;border-radius:12px;padding:12px;text-align:center;color:#64748b;font-size:.75rem;font-weight:800}.skillMiniStats b{display:block;font-size:1.35rem;color:#2563eb}.chartPanel h2{margin:0 0 10px;font-size:1rem}.skillGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:14px}.skill{padding:15px;position:relative;overflow:hidden}.skill:before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:#94a3b8}.skill.activeSkill:before{background:#16a34a}.skill.underusedSkill:before{background:#f59e0b}.skill.wastedSkill:before{background:#ef4444}.skill.activeSkill{border-color:#bbf7d0;background:linear-gradient(180deg,#ffffff,#f0fdf4)}.skill.underusedSkill{border-color:#fde68a;background:linear-gradient(180deg,#ffffff,#fffbeb)}.skill.wastedSkill{border-color:#fecaca;background:linear-gradient(180deg,#ffffff,#fef2f2)}.skill>div:first-child{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}.skill b{font-size:.92rem;text-transform:capitalize}.skillBadge{font-size:.68rem;border-radius:999px;padding:4px 8px;font-weight:900;white-space:nowrap}.skillBadge.activeSkill{background:#dcfce7;color:#059669}.skillBadge.underusedSkill{background:#fef3c7;color:#b45309}.skillBadge.wastedSkill{background:#fee2e2;color:#dc2626}.skillMeaning{margin:8px 0 4px!important;color:#334155!important;font-weight:800}.skill p{font-size:.75rem;color:#64748b;line-height:1.5}.miniBar{margin-top:10px}.miniBar div{display:flex;justify-content:space-between;font-size:.72rem;color:#64748b}.miniBar i{display:block;height:7px;background:#edf2f7;border-radius:999px;overflow:hidden;margin-top:5px}.miniBar em{display:block;height:100%;border-radius:999px;transition:width .8s}.marketPanel{padding:20px}.marketHeader{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}.marketBadge{border:1px solid #bfdbfe;background:#eff6ff;color:#2563eb;border-radius:999px;padding:7px 12px;font-size:.75rem;font-weight:900;white-space:nowrap}.marketStats{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:12px;margin:16px 0}.marketStats div{border:1px solid #dbe3ef;border-radius:12px;background:#f8fafc;padding:14px}.marketStats strong{display:block;color:#0f172a;font-size:1.15rem}.marketStats span{display:block;color:#64748b;font-size:.75rem;font-weight:800;margin-top:4px}.marketContent{display:grid;grid-template-columns:1fr 1fr;gap:16px}.marketContent h3{margin:0 0 10px;font-size:.9rem}.marketRows{display:grid;gap:8px}.marketRow{display:flex;justify-content:space-between;align-items:center;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;background:white}.marketRow span{font-weight:800}.marketRow b{color:#2563eb}.marketSkills{display:flex;gap:8px;flex-wrap:wrap}.marketSkills span{background:#eef6ff;border:1px solid #bfdbfe;color:#2563eb;border-radius:999px;padding:7px 10px;font-size:.75rem;font-weight:900}.role{padding:17px;display:flex;justify-content:space-between;gap:18px;align-items:center}.role h3{margin:0 0 5px}.role p{margin:4px 0;color:#64748b;font-size:.78rem}.warnText{color:#b45309!important}.roleScore{text-align:right;min-width:90px}.roleScore strong{display:block;font-size:1.6rem;color:#2563eb}.roleScore span{font-size:.72rem;color:#64748b;font-weight:900}.road{padding:18px;display:grid;grid-template-columns:125px 1fr;gap:16px}.week{border:1px solid #dbe3ef;background:#f8fafc;border-radius:12px;padding:12px;text-align:center;height:max-content}.week b{display:block;color:#2563eb}.week span{font-size:.72rem;color:#64748b;font-weight:900}.road h3{margin:0 0 8px}.road p{margin:7px 0;color:#64748b;line-height:1.55}.success{color:#059669!important}.empty{display:grid;place-items:center;padding:40px}.emptyCard{max-width:460px;padding:30px;text-align:center}.emptyCard p{color:#64748b}.emptyCard button{border:0;background:#2563eb;color:white;border-radius:10px;padding:11px 18px;font-weight:800}@media(max-width:900px){.hero,.conclusion,.role,.skillIntro,.marketHeader{flex-direction:column;align-items:flex-start}.heroCards{justify-content:flex-start}.plainGrid.three,.plainGrid.four,.plainGrid.two,.marketStats,.marketContent{grid-template-columns:1fr}.skillMiniStats{min-width:0;width:100%}.road{grid-template-columns:1fr}}@media(max-width:600px){.body{padding:18px 14px 50px}.hero{padding:86px 18px 34px}.tabs{overflow-x:auto}.heroCard{min-width:46%}.skillMiniStats{grid-template-columns:1fr}}
.resultHero{display:flex;align-items:stretch;justify-content:space-between;gap:20px;padding:24px;border-radius:18px;border:1px solid #dbe3ef;background:linear-gradient(135deg,#ffffff,#f8fbff);box-shadow:0 14px 32px rgba(37,99,235,.08)}.resultHero.good{border-color:#86efac;background:linear-gradient(135deg,#ffffff,#ecfdf5)}.resultHero.warn{border-color:#fcd34d;background:linear-gradient(135deg,#ffffff,#fffbeb)}.resultHero.bad{border-color:#fca5a5;background:linear-gradient(135deg,#ffffff,#fef2f2)}.resultCopy h2{font-size:1.45rem;margin:0 0 8px}.resultCopy p{max-width:720px;color:#475569}.scoreScale{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.scoreScale span{background:white;border:1px solid #dbe3ef;border-radius:999px;padding:7px 10px;color:#475569;font-size:.75rem;font-weight:900}.resultScore{min-width:158px;border-radius:16px;background:white;border:1px solid #dbe3ef;display:grid;place-items:center;text-align:center;padding:18px}.resultScore strong{font-size:2rem;color:#ef4444}.resultHero.good .resultScore strong{color:#059669}.resultHero.warn .resultScore strong{color:#b45309}.resultScore span{font-size:.78rem;font-weight:900;color:#64748b}.insightCards .explain strong{font-size:1.35rem}.scoreBoard{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.scoreBoard .scoreCard{min-height:145px;border-radius:16px}.scoreBoard .scoreCard strong{font-size:1.8rem}.chartCard h3,.improvementCard h3,.actionPanel h3{margin:0 0 12px;font-size:1rem}.atsHeader{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.atsBadge{border:1px solid #dbe3ef;border-radius:14px;min-width:104px;padding:10px;text-align:center;background:#f8fafc}.atsBadge strong{display:block;font-size:1.25rem}.atsBadge span{font-size:.68rem;color:#64748b;font-weight:900}.atsBadge.good{background:#ecfdf5;border-color:#86efac;color:#059669}.atsBadge.warn{background:#fffbeb;border-color:#fcd34d;color:#b45309}.atsBadge.bad{background:#fef2f2;border-color:#fca5a5;color:#dc2626}.atsNote{margin:0 0 10px;color:#64748b;line-height:1.5;font-size:.82rem}.improvementCard .simpleList li{margin-bottom:8px}.actionPanel{padding:20px}.action{background:#fff}.action b{color:#0f172a}.action span{background:#eef6ff}.marketPanel{background:linear-gradient(135deg,#ffffff,#f8fbff)}@media(max-width:900px){.resultHero,.atsHeader{flex-direction:column;align-items:flex-start}.resultScore{width:100%}.scoreBoard{grid-template-columns:1fr 1fr}}@media(max-width:600px){.scoreBoard{grid-template-columns:1fr}.scoreScale span{width:100%;text-align:center}}


.hero{padding:48px 7vw 34px;align-items:center}.hero h1{font-size:clamp(2rem,3.4vw,3.2rem);letter-spacing:0}.hero>div:first-child{max-width:680px}.heroCards{display:grid;grid-template-columns:repeat(2,minmax(150px,1fr));gap:12px;min-width:430px}.heroCard{min-width:0;min-height:92px;border-radius:14px;padding:16px;background:rgba(255,255,255,.13);display:flex;flex-direction:column;justify-content:center}.heroCard strong{font-size:1.5rem}.downloadBtn{grid-column:1/-1;min-height:54px;background:white!important;color:#1d4ed8!important;border:0!important;box-shadow:0 12px 28px rgba(15,23,42,.16);font-size:.95rem}.body{max-width:1120px;margin-top:-20px}.tabs{box-shadow:0 10px 24px rgba(15,23,42,.06)}.resultHero{padding:26px 28px;align-items:center}.resultCopy{display:grid;gap:10px}.resultCopy h2{font-size:1.55rem}.directionCard{display:inline-grid;gap:2px;align-self:start;margin-top:2px;border:1px solid #dbe3ef;background:white;border-radius:14px;padding:12px 16px}.directionCard span{color:#64748b;font-size:.72rem;font-weight:900;text-transform:uppercase}.directionCard b{color:#1d4ed8;font-size:1.05rem}.directionCard small{color:#64748b;font-weight:800}.resultScore{min-width:150px;min-height:150px}.resultScore strong{font-size:2.15rem}.scoreScale span{padding:8px 12px}.insightCards{grid-template-columns:1fr 1fr 1.2fr}.scoreBoard{grid-template-columns:repeat(4,minmax(0,1fr))}.scoreBoard .scoreCard{min-height:126px;padding:16px}.scoreBoard .scoreCard strong{font-size:1.55rem}.scoreBoard .scoreCard span{font-size:.78rem}.plainGrid.two{align-items:stretch}.panel{border-radius:16px}.action{border-radius:14px;background:#fbfdff}.marketPanel{border-radius:16px}.skill{border-radius:16px}@media(max-width:1100px){.hero{padding-left:5vw;padding-right:5vw}.heroCards{min-width:380px}.body{padding-left:20px;padding-right:20px}}@media(max-width:900px){.hero{padding-top:34px}.heroCards{min-width:0;width:100%;grid-template-columns:1fr 1fr}.resultHero{align-items:stretch}.insightCards,.scoreBoard{grid-template-columns:1fr 1fr}}@media(max-width:600px){.heroCards,.insightCards,.scoreBoard{grid-template-columns:1fr}.resultHero{padding:20px}.resultScore{min-height:120px}.directionCard{width:100%}}


.hero{min-height:320px;padding:46px 7vw 56px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(420px,.75fr);align-items:center}.hero h1{max-width:720px}.heroCards{width:100%;max-width:560px;min-width:0;grid-template-columns:repeat(3,1fr);align-self:center}.heroCard{min-height:86px;padding:14px 16px}.heroCard strong{font-size:1.45rem}.downloadBtn{min-height:52px}.body{margin-top:-28px}.tabs{max-width:100%;justify-content:flex-start}.tabs button{min-width:126px}.resultHero{border-radius:20px}.featureLaunch{display:grid;grid-template-columns:1fr 1fr;gap:16px}.featureCard{position:relative;overflow:hidden;min-height:178px;border:1px solid #dbe3ef;border-radius:18px;padding:22px;background:white;box-shadow:0 10px 28px rgba(15,23,42,.06);display:flex;justify-content:space-between;gap:18px;align-items:flex-end}.featureCard:before{content:"";position:absolute;inset:0 0 auto 0;height:5px;background:#2563eb}.featureCard.interview{background:linear-gradient(135deg,#ffffff,#eff6ff)}.featureCard.roadmapLaunch{background:linear-gradient(135deg,#ffffff,#ecfdf5)}.featureCard.roadmapLaunch:before{background:#059669}.featureCard span{display:inline-block;margin-bottom:10px;border-radius:999px;padding:5px 9px;background:#eef6ff;color:#2563eb;font-size:.7rem;font-weight:900;text-transform:uppercase}.featureCard.roadmapLaunch span{background:#dcfce7;color:#059669}.featureCard h3{margin:0 0 8px;font-size:1.2rem}.featureCard p{margin:0;color:#64748b;line-height:1.55;max-width:560px}.featureCard button{border:0;border-radius:12px;padding:12px 16px;background:#2563eb;color:white;font-weight:900;white-space:nowrap;cursor:pointer}.featureCard.roadmapLaunch button{background:#059669}.scoreBoard{grid-template-columns:repeat(4,minmax(0,1fr))}.scoreBoard .scoreCard{box-shadow:0 8px 22px rgba(15,23,42,.05)}@media(max-width:1100px){.hero{grid-template-columns:1fr;gap:24px}.heroCards{max-width:100%}}@media(max-width:760px){.heroCards{grid-template-columns:1fr}.featureLaunch{grid-template-columns:1fr}.featureCard{flex-direction:column;align-items:flex-start}.featureCard button{width:100%}.tabs button{min-width:max-content}.body{margin-top:-18px}}


.dash{background:#eef4fb}.hero{min-height:280px;padding:42px 7vw 72px;background:radial-gradient(circle at 80% 10%,rgba(45,212,191,.45),transparent 30%),linear-gradient(135deg,#1639a8,#2563eb 55%,#0f9eaa);grid-template-columns:minmax(0,1.25fr) minmax(390px,.7fr)}.hero h1{font-size:clamp(2.35rem,4vw,4.1rem);line-height:1.04}.hero p{font-size:1.02rem}.heroCards{grid-template-columns:repeat(3,1fr);gap:10px}.heroCard{min-height:78px;background:rgba(255,255,255,.16);backdrop-filter:blur(10px);border-color:rgba(255,255,255,.28)}.heroCard strong{font-size:1.35rem}.heroCard span{font-weight:800}.downloadBtn{grid-column:1/-1;background:#fff!important;color:#1d4ed8!important;min-height:48px;border-radius:14px!important}.body{max-width:1160px;margin-top:-42px}.tabs{border-radius:18px;padding:8px;display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.tabs button{border-radius:12px;white-space:nowrap}.executivePanel{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(280px,.65fr);gap:18px;padding:22px;border:1px solid #dbe3ef;border-radius:22px;background:#fff;box-shadow:0 18px 46px rgba(15,23,42,.08)}.executivePanel.bad{border-color:#fecaca}.executivePanel.warn{border-color:#fde68a}.executivePanel.good{border-color:#bbf7d0}.verdictBlock{padding:10px 6px}.verdictBlock h2{margin:0 0 10px;font-size:1.75rem;letter-spacing:0}.verdictBlock p{max-width:680px;color:#475569;line-height:1.65;font-size:.98rem}.nextRoleBlock{border:1px solid #bfdbfe;background:linear-gradient(135deg,#eff6ff,#fff);border-radius:18px;padding:20px;display:flex;flex-direction:column;justify-content:space-between}.nextRoleBlock span{font-size:.72rem;font-weight:900;color:#2563eb;text-transform:uppercase;letter-spacing:.08em}.nextRoleBlock h3{margin:10px 0 6px;font-size:1.45rem;color:#0f172a}.nextRoleBlock p{margin:0 0 18px;color:#64748b;line-height:1.5}.nextRoleBlock button{border:0;border-radius:12px;background:#2563eb;color:white;padding:12px 14px;font-weight:900;cursor:pointer}.metricStrip{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.miniMetric{border:1px solid #dbe3ef;border-radius:16px;padding:14px 16px;background:#f8fafc}.miniMetric strong{display:block;font-size:1.35rem}.miniMetric span{display:block;margin-top:3px;color:#64748b;font-size:.75rem;font-weight:900}.miniMetric.bad strong{color:#ef4444}.miniMetric.warn strong{color:#b45309}.miniMetric.good strong{color:#059669}.miniMetric.blue strong{color:#2563eb}.featureLaunch{grid-template-columns:1fr 1fr}.featureCard{min-height:158px;border-radius:22px;padding:24px;align-items:center}.featureCard h3{font-size:1.35rem}.featureCard button{box-shadow:0 10px 20px rgba(37,99,235,.18)}.plainGrid.two{grid-template-columns:1fr 1.15fr}.chartCard,.improvementCard,.actionPanel{box-shadow:0 12px 30px rgba(15,23,42,.06);border-radius:20px}.actionPanel h3{font-size:1.2rem}.action{display:block;border-radius:16px;padding:16px 18px}.actionList{grid-template-columns:1fr 1fr}.action p{font-size:.82rem}.scoreScale{margin-top:18px}.scoreScale span{border-radius:12px;background:#f8fafc}@media(max-width:980px){.hero{grid-template-columns:1fr}.heroCards{max-width:none}.executivePanel{grid-template-columns:1fr}.metricStrip{grid-template-columns:1fr 1fr}.plainGrid.two,.actionList,.featureLaunch{grid-template-columns:1fr}}@media(max-width:600px){.hero{padding:30px 18px 58px}.hero h1{font-size:2.2rem}.heroCards,.metricStrip{grid-template-columns:1fr}.body{padding-left:14px;padding-right:14px}.executivePanel{padding:16px}.verdictBlock h2{font-size:1.35rem}}


.healthGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.healthItem{border:1px solid #dbe3ef;border-radius:16px;background:white;padding:16px;box-shadow:0 8px 22px rgba(15,23,42,.05)}.healthItem span{display:block;color:#64748b;font-size:.72rem;font-weight:900;text-transform:uppercase}.healthItem strong{display:block;margin-top:8px;font-size:1.05rem}.healthItem.good strong{color:#059669}.healthItem.warn strong{color:#b45309}.healthItem.bad strong{color:#dc2626}.healthItem.blue strong{color:#2563eb}.dashboardExplainGrid .panel,.progressAndWaste .panel,.priorityAndAts .panel,.matrixPanel,.actionPlanPanel{border-radius:22px;box-shadow:0 12px 30px rgba(15,23,42,.06)}.whyPanel h3,.careerMovePanel h3,.progressPanel h3,.wastedPanel h3,.matrixPanel h3,.priorityPanel h3,.atsReadinessPanel h3,.actionPlanPanel h3{margin:0 0 12px;font-size:1.15rem}.careerMovePanel p{color:#64748b;line-height:1.6}.pathPreview{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:16px}.pathPreview span{border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:999px;padding:8px 10px;font-size:.75rem;font-weight:900}.pathPreview b{width:22px;height:2px;background:#93c5fd}.progressCompare{display:grid;grid-template-columns:1fr 1fr;gap:12px}.progressCompare div{border:1px solid #dbe3ef;border-radius:14px;background:#f8fafc;padding:14px}.progressCompare span{display:block;color:#64748b;font-size:.72rem;font-weight:900}.progressCompare strong{font-size:1.35rem;color:#2563eb}.wastedList{display:grid;gap:10px}.skillIssue{border:1px solid #fee2e2;background:#fff7f7;border-radius:14px;padding:12px}.skillIssue b{display:block;text-transform:capitalize}.skillIssue span{color:#dc2626;font-size:.75rem;font-weight:900}.skillIssue p{margin:6px 0 0;color:#64748b;font-size:.78rem;line-height:1.45}.matrixGrid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.matrixCell{border:1px solid #dbe3ef;border-radius:16px;padding:16px;background:#f8fafc}.matrixCell span{display:block;color:#64748b;font-size:.7rem;font-weight:900;text-transform:uppercase}.matrixCell h4{margin:8px 0;font-size:1rem}.matrixCell p{margin:0;color:#475569;font-size:.82rem;line-height:1.5;text-transform:capitalize}.matrixCell.good{background:#ecfdf5;border-color:#86efac}.matrixCell.warn{background:#fffbeb;border-color:#fcd34d}.matrixCell.bad{background:#fef2f2;border-color:#fca5a5}.matrixCell.blue{background:#eff6ff;border-color:#bfdbfe}.priorityList{display:grid;gap:10px}.priorityItem{border:1px solid #e2e8f0;border-radius:14px;padding:13px;background:#fbfdff}.priorityItem div{display:flex;justify-content:space-between;gap:10px}.priorityItem b{text-transform:capitalize}.priorityItem span{border-radius:999px;background:#eff6ff;color:#2563eb;padding:3px 8px;font-size:.68rem;font-weight:900}.priorityItem p{margin:8px 0 4px;color:#64748b;font-size:.8rem;line-height:1.45}.priorityItem small{color:#334155;font-weight:800}.atsReadinessTop{display:flex;align-items:center;justify-content:space-between;gap:12px}.atsBadgeSmall{border-radius:999px;padding:6px 10px;font-size:.72rem;font-weight:900}.atsBadgeSmall.good{background:#dcfce7;color:#059669}.atsBadgeSmall.warn{background:#fef3c7;color:#b45309}.atsBadgeSmall.bad{background:#fee2e2;color:#dc2626}.atsColumns{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}.atsColumns b{display:block;margin-bottom:6px}.atsColumns ul{margin:0;padding-left:18px;color:#64748b;font-size:.78rem;line-height:1.55}.actionPlanPanel{display:grid;grid-template-columns:1fr repeat(3,max-content);align-items:center;gap:12px;background:#0f172a;color:white;padding:20px;border:1px solid #1e293b}.actionPlanPanel .eyebrow{color:#93c5fd}.actionPlanPanel h3{color:white}.actionPlanPanel button{border:1px solid rgba(255,255,255,.18);border-radius:12px;background:#2563eb;color:white;padding:12px 14px;font-weight:900;cursor:pointer}.actionPlanPanel button:first-of-type{background:white;color:#1d4ed8}@media(max-width:980px){.tabs{display:flex;overflow-x:auto}.healthGrid,.matrixGrid{grid-template-columns:1fr 1fr}.actionPlanPanel{grid-template-columns:1fr}.actionPlanPanel button{width:100%}.atsColumns{grid-template-columns:1fr}}@media(max-width:600px){.healthGrid,.matrixGrid,.progressCompare{grid-template-columns:1fr}.pathPreview b{display:none}}


/* Final dashboard alignment pass */
.hero{padding:92px 7vw 76px!important;min-height:354px!important;align-items:center!important}.hero h1{margin-top:0!important}.heroCards{align-self:center!important;transform:translateY(2px);gap:12px!important}.heroCard{min-height:90px!important}.downloadBtn{min-height:58px!important}.body{margin-top:-34px!important}.tabs{height:auto;min-height:64px;align-items:center;box-shadow:0 14px 34px rgba(15,23,42,.10)!important}.tabs button{height:44px;display:flex;align-items:center;justify-content:center}.stack{margin-top:4px}@media(max-width:1100px){.hero{padding-top:86px!important;grid-template-columns:1fr!important}.heroCards{transform:none}}@media(max-width:760px){.hero{padding:84px 18px 58px!important}.body{margin-top:-26px!important}.tabs{min-height:58px}.tabs button{height:40px}}

/* Live job portal links and ATS mode label */
.jobPortalLinks{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.jobPortalLinks a{border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:999px;padding:7px 10px;font-size:.72rem;font-weight:900;text-decoration:none}.jobPortalLinks a:hover{background:#2563eb;color:white}.atsModeNote{margin:6px 0 12px;color:#1d4ed8;font-size:.78rem;font-weight:900}

/* SkillNirva high-contrast visual pass */
.dash{background:linear-gradient(180deg,#f6faff,#eef5ff)!important;color:#07111f!important}
.hero{background:radial-gradient(circle at 84% 14%,rgba(251,191,36,.24),transparent 24%),linear-gradient(135deg,#071a55 0%,#214eea 55%,#14b8a6 100%)!important}
.hero p{color:rgba(255,255,255,.92)!important}.heroLabel{color:rgba(255,255,255,.84)!important}.heroCard{background:rgba(255,255,255,.19)!important;border-color:rgba(255,255,255,.42)!important;box-shadow:0 16px 34px rgba(7,17,31,.12)}.heroCard span{color:rgba(255,255,255,.92)!important}.downloadBtn{color:#07111f!important;background:linear-gradient(135deg,#fff,#f7fbff)!important}
.tabs{border-color:#c8daf5!important}.tabs button{color:#243449!important}.tabs button.on{background:linear-gradient(135deg,#214eea,#14b8a6)!important;color:#fff!important;box-shadow:0 8px 18px rgba(33,78,234,.22)}
.conclusion,.panel,.explain,.scoreCard,.skill,.role,.road,.emptyCard,.skillIntro,.marketPanel,.executivePanel,.featureCard,.healthItem,.matrixCell,.priorityItem,.action{border-color:#c8daf5!important;box-shadow:0 12px 30px rgba(15,35,86,.08)!important}
.conclusion p,.skillIntro p,.marketPanel p,.role p,.road p,.action p,.featureCard p,.careerMovePanel p,.skill p,.skillIssue p,.priorityItem p,.atsColumns ul,.atsNote{color:#334155!important}
.eyebrow,.scoreCard p,.explain p,.healthItem span,.miniMetric span,.marketStats span,.roleScore span,.bigScore span,.atsBadge span,.progressCompare span,.matrixCell span{color:#475569!important}
.scoreCard strong,.explain strong,.roleScore strong,.marketRow b,.week b,.progressCompare strong,.miniMetric.blue strong{color:#214eea!important}
.marketBadge,.marketSkills span,.jobPortalLinks a,.pathPreview span,.priorityItem span{background:#eaf2ff!important;border-color:#b8cbff!important;color:#214eea!important}
.marketBadge.live{background:#dcfce7!important;border-color:#86efac!important;color:#059669!important}
.nextRoleBlock,.marketPanel,.skillIntro,.resultHero{background:linear-gradient(135deg,#ffffff,#f6faff)!important}
.nextRoleBlock span{color:#214eea!important}.nextRoleBlock button,.featureCard button,.actionPlanPanel button,.emptyCard button{background:linear-gradient(135deg,#214eea,#14b8a6)!important;color:#fff!important}
.featureCard:before{background:linear-gradient(90deg,#214eea,#14b8a6,#fbbf24)!important}
.resultCopy h2,.verdictBlock h2,.panel h3,.marketPanel h2,.skillIntro h2{color:#07111f!important}

/* Consistent explainable score cards */
.heroCard small,.miniMetric small,.healthItem small,.roleScore small,.bigScore small{display:block;margin-top:6px;color:rgba(255,255,255,.82);font-size:.66rem;font-weight:800;line-height:1.25}.miniMetric small,.healthItem small,.roleScore small,.bigScore small{color:#475569}.sectionHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:14px}.sectionHead h3{margin:0;font-size:1.15rem;color:#07111f}.sectionHead>span{border:1px solid #b8cbff;background:#eaf2ff;color:#214eea;border-radius:999px;padding:7px 11px;font-size:.72rem;font-weight:900;white-space:nowrap}.scoreExplainGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.scoreExplainCard{border:1px solid #c8daf5;background:#fff;border-radius:16px;padding:15px;box-shadow:0 10px 24px rgba(15,35,86,.06)}.scoreExplainCard div{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.scoreExplainCard div span{color:#475569;font-size:.72rem;font-weight:900;text-transform:uppercase}.scoreExplainCard strong{font-size:1.35rem;color:#214eea}.scoreExplainCard>b{display:block;margin-top:8px;color:#07111f;font-size:.9rem}.scoreExplainCard p{margin:8px 0 9px;color:#334155!important;font-size:.8rem;line-height:1.48}.scoreExplainCard small{display:block;border-top:1px solid #e5edf8;padding-top:8px;color:#64748b;font-size:.72rem;font-weight:800;line-height:1.35}.scoreExplainCard.good{background:#f0fdf4;border-color:#86efac}.scoreExplainCard.warn{background:#fffbeb;border-color:#fcd34d}.scoreExplainCard.bad{background:#fff7f7;border-color:#fca5a5}.scoreExplainCard.blue{background:#f6faff}.scoreExplainCard.good strong{color:#059669}.scoreExplainCard.warn strong{color:#b45309}.scoreExplainCard.bad strong{color:#dc2626}.scoreReason{border-left:3px solid #214eea;padding-left:9px;color:#334155!important;font-weight:800!important}.roleScore{border:1px solid #c8daf5;border-radius:14px;background:#f7fbff;padding:12px}.bigScore{display:grid;gap:2px}.bigScore small{max-width:160px;line-height:1.35}.healthItem{display:grid;align-content:start;gap:2px}.healthItem small{font-size:.72rem}@media(max-width:980px){.scoreExplainGrid{grid-template-columns:1fr 1fr}}@media(max-width:600px){.sectionHead{flex-direction:column}.scoreExplainGrid{grid-template-columns:1fr}}

`;
