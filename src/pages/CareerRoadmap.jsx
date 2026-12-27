import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import html2canvas from "html2canvas";

import jsPDF from "jspdf";

import { useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { takeUserJson } from "../utils/userStorage";

import { BookOpen, ChartNoAxesColumnIncreasing, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, CodeXml, Download, FileText, Flag, List, MapPin, Printer, RotateCw, Route, Search, Settings, SlidersHorizontal, Target, UserRound, X } from "lucide-react";

import "./CareerRoadmap.css";
import { createLearningStages, createMilestones, getPhaseId, positionsOnRoad } from "./careerRoadmapLogic";



const API_BASE = "http://127.0.0.1:8000/career-roadmap";

const getPhaseStatus = (phase, index, completedPhases, currentIndex) =>
  completedPhases.includes(getPhaseId(phase, index)) ? "completed"
    : index === currentIndex ? "current"
    : index === currentIndex + 1 ? "next" : "upcoming";

const progressFor = (completed, total) =>

  total ? Math.round((completed / total) * 100) : 0;

const unique = (items) => {

  const seen = new Set();

  return (items || []).filter((item) => {

    const key = String(typeof item === "string" ? item : item?.skill || "")

      .trim()

      .toLowerCase();

    if (!key || seen.has(key)) return false;

    seen.add(key);

    return true;

  });

};

const topicText = (topic) =>

  typeof topic === "string" ? topic : topic?.title || topic?.name || "";

const skills = (items) => unique(items).map(skillName);

const weeksLabel = (n) => `${n} ${n === 1 ? "Week" : "Weeks"}`;

const formatGenerated = (value) => {

  let date = value ? new Date(value) : new Date();

  if (Number.isNaN(date.getTime())) date = new Date();

  return date.toLocaleDateString("en-GB", {

    day: "numeric",

    month: "short",

    year: "numeric",

  });

};

const STATUS_LABEL = {

  completed: "Completed",

  current: "Current",

  next: "Next",

  upcoming: "Upcoming",

};

const skillName = (item) => item?.skill || item;



export default function CareerRoadmap() {

  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);

  const [loadingMode, setLoadingMode] = useState("roles");

  const [roadmap, setRoadmap] = useState(null);

  const [analysis, setAnalysis] = useState(null);

  const [recommendedRoles, setRecommendedRoles] = useState([]);

  const [selectedRole, setSelectedRole] = useState("");

  const [error, setError] = useState("");

  const [selectedMilestone, setSelectedMilestone] = useState(null);

  const [showCustomize, setShowCustomize] = useState(false);

  const [customRequest, setCustomRequest] = useState("");

  const [completedPhases, setCompletedPhases] = useState([]);

  const [viewMode, setViewMode] = useState("road");

  const [focusIndex, setFocusIndex] = useState(null);

  const roadmapRef = useRef(null);



  const stages = useMemo(() => createLearningStages(roadmap?.phases || []), [roadmap]);
  const phases = useMemo(() => stages.flatMap((stage) => stage.phases), [stages]);

  const skillGaps = useMemo(() => unique(roadmap?.skill_gaps || []), [roadmap]);

  const currentSkills = useMemo(

    () => unique(analysis?.current_skills || []),

    [analysis],

  );

  const completedCount = completedPhases.filter((id) =>

    phases.some((phase, index) => getPhaseId(phase, index) === id),

  ).length;

  const currentPhaseIndex = phases.findIndex(

    (phase, index) => !completedPhases.includes(getPhaseId(phase, index)),

  );

  const safeCurrentIndex =

    currentPhaseIndex >= 0 ? currentPhaseIndex : Math.max(phases.length - 1, 0);

  const currentPhase = phases[safeCurrentIndex];

  const complete = phases.length > 0 && completedCount === phases.length;

  const progress = progressFor(completedCount, phases.length);

  const firstName =

    user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "";



  const shownIndex = phases.length

    ? Math.min(focusIndex ?? safeCurrentIndex, phases.length - 1)

    : 0;

  const shownPhase = phases[shownIndex];

  const totalWeeks =

    phases.reduce((sum, phase) => sum + (phase.duration_weeks || 0), 0);

  const currentWeek =

    phases

      .slice(0, shownIndex)

      .reduce((sum, phase) => sum + (phase.duration_weeks || 0), 0) + 1;



  const loadRecommendedRoles = useCallback(async () => {

    if (!user?.uid) return;

    try {

      setLoading(true);

      setLoadingMode("roles");

      setError("");

      const response = await fetch(`${API_BASE}/recommended-roles/${user.uid}`);

      const result = await response.json();

      if (!response.ok)

        throw new Error(

          result.detail || "Please complete your resume analysis first.",

        );

      const roles = result.recommended_roles || [];

      if (!roles.length)

        throw new Error(

          "No recommended roles found. Complete your skill analysis first.",

        );

      setAnalysis(result);

      setRecommendedRoles(roles);

    } catch (err) {

      console.error("Recommended roles error:", err);

      setError(err.message || "Unable to load recommended career roles.");

    } finally {

      setLoading(false);

    }

  }, [user?.uid]);



  useEffect(() => {

    const savedRoadmap = takeUserJson(user?.uid, "careerRoadmapReport");

    if (savedRoadmap) {

      try {

        const parsed = savedRoadmap;

        setRoadmap(parsed);

        setSelectedRole(parsed.target_role || "");

      } catch {

        // Invalid cached data falls back to the normal role-loading flow.

      } finally {}

    }

    loadRecommendedRoles();

  }, [loadRecommendedRoles, user?.uid]);



  useEffect(() => {

    if (!selectedMilestone) return undefined;

    const closeOnEscape = (event) =>

      event.key === "Escape" && setSelectedMilestone(null);

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);

  }, [selectedMilestone]);



  const generateRoadmapFromAnalysis = async (role) => {

    if (!user?.uid || !role) {

      setError(

        !user?.uid

          ? "User information is not available."

          : "Please select a career role.",

      );

      return;

    }

    setLoading(true);

    setLoadingMode("generate");

    setError("");

    try {

      const params = new URLSearchParams({ selected_role: role });

      const response = await fetch(

        `${API_BASE}/generate-from-analysis/${user.uid}?${params}`,

      );

      const result = await response.json();

      if (!response.ok)

        throw new Error(result.detail || "Failed to generate career roadmap.");

      setRoadmap(result);

      setSelectedRole(role);

      setCompletedPhases([]);

      setSelectedMilestone(null);

      setFocusIndex(null);

      window.scrollTo({ top: 0, behavior: "smooth" });

    } catch (err) {

      console.error("Career roadmap generation error:", err);

      setError(err.message || "Unable to generate your career roadmap.");

    } finally {

      setLoading(false);

    }

  };



  const handleCustomize = async () => {

    if (!customRequest.trim() || !roadmap) return;

    setLoading(true);

    setLoadingMode("customize");

    setError("");

    try {

      const response = await fetch(`${API_BASE}/customize`, {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({

          roadmap,

          modification_request: customRequest.trim(),

        }),

      });

      const result = await response.json();

      if (!response.ok)

        throw new Error(result.detail || "Failed to customize roadmap.");

      setRoadmap(result);

      setCustomRequest("");

      setShowCustomize(false);

      setCompletedPhases([]);

      setSelectedMilestone(null);

      setFocusIndex(null);

    } catch (err) {

      console.error("Customization error:", err);

      setError(err.message || "Failed to update your roadmap.");

    } finally {

      setLoading(false);

    }

  };



  const completeCurrentPhase = () => {

    if (!currentPhase || complete) return;

    const phaseId = getPhaseId(currentPhase, safeCurrentIndex);

    setCompletedPhases((previous) =>

      previous.includes(phaseId) ? previous : [...previous, phaseId],

    );

    setFocusIndex(null);

  };



  const resetRoadmap = () => {

    setRoadmap(null);

    setSelectedRole("");

    setCompletedPhases([]);

    setSelectedMilestone(null);

    setShowCustomize(false);

    setFocusIndex(null);

    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });

  };



  const downloadRoadmapPDF = async () => {

    if (!roadmapRef.current) return;

    try {

      const canvas = await html2canvas(roadmapRef.current, {

        scale: 2,

        useCORS: true,

        backgroundColor: "#f6f8fc",

        logging: false,

      });

      const pdf = new jsPDF({

        orientation: "landscape",

        unit: "mm",

        format: "a4",

      });

      const width = pdf.internal.pageSize.getWidth() - 16;

      const height = (canvas.height * width) / canvas.width;

      pdf.addImage(

        canvas.toDataURL("image/png"),

        "PNG",

        8,

        8,

        width,

        height,

        undefined,

        "FAST",

      );

      pdf.save(

        `Career-Roadmap-${(roadmap.target_role || "Role").replace(/[^a-z0-9]+/gi, "-")}.pdf`,

      );

    } catch (err) {

      console.error("PDF download error:", err);

      setError("Unable to create the PDF. Please try again.");

    }

  };



  const milestones = useMemo(

    () =>

      roadmap

        ? createMilestones({

            roadmap,

            stages,

            completedPhases,

          })

        : [],

    [roadmap, stages, completedPhases],

  );



  return (

    <div className="career-page-shell">

      {loading && loadingMode !== "roles" && (

        <LoadingOverlay mode={loadingMode} role={selectedRole} />

      )}

      <main className="career-page">

        {!roadmap ? (

          <RoleSelection

            firstName={firstName}

            roles={recommendedRoles}

            selectedRole={selectedRole}

            loading={loading}

            error={error}

            onSelect={setSelectedRole}

            onRetry={loadRecommendedRoles}

            onGenerate={generateRoadmapFromAnalysis}

          />

        ) : (

          <>

            <header className="career-toolbar">

              <div className="breadcrumb">

                <span>Dashboard</span>

                <b>›</b>

                <strong>Career Roadmap</strong>

              </div>

              <div className="toolbar-actions">

                {(roadmap.generated_at || roadmap.created_at) && <span className="generated-on">

                  <MilestoneIcon name="calendar" />

                  Generated on{" "}

                  {formatGenerated(roadmap.generated_at || roadmap.created_at)}

                </span>}

                <button

                  className="text-button"

                  title="Customize roadmap"

                  aria-label="Customize roadmap"

                  type="button"

                  onClick={() => setShowCustomize((value) => !value)}

                >

                  <MilestoneIcon name="customize" />

                </button>

                <button

                  className="text-button"

                  title="Print roadmap"

                  aria-label="Print roadmap"

                  type="button"

                  onClick={() => window.print()}

                >

                  <MilestoneIcon name="print" />

                </button>

                <button

                  className="text-button"

                  title="Download PDF"

                  aria-label="Download PDF"

                  type="button"

                  onClick={downloadRoadmapPDF}

                >

                  <MilestoneIcon name="download" />

                </button>

                <button

                  className="outline-button"

                  type="button"

                  onClick={resetRoadmap}

                >

                  <MilestoneIcon name="refresh" /> Regenerate Roadmap

                </button>

              </div>

            </header>

            {error && (

              <StatusPanel

                tone="error"

                title="Something went wrong"

                text={error}

                onAction={() => setError("")}

              />

            )}

            {showCustomize && (

              <CustomizePanel

                value={customRequest}

                loading={loading}

                onChange={setCustomRequest}

                onSubmit={handleCustomize}

              />

            )}

            <div ref={roadmapRef} className="roadmap-canvas">

              <RoleSummary

                roadmap={roadmap}

                progress={progress}

                gapCount={skillGaps.length}

                totalWeeks={totalWeeks}

                currentSkills={currentSkills}

                skillGaps={skillGaps}

              />

              <div className="roadmap-main-grid">

                <CareerRoad

                  milestones={milestones}

                  viewMode={viewMode}

                  onViewMode={setViewMode}

                  onSelect={setSelectedMilestone}

                />

                <CurrentFocus

                  phase={shownPhase}

                  phaseIndex={shownIndex}

                  total={phases.length}

                  complete={complete && focusIndex === null}

                  finalGoal={roadmap.final_goal}

                  isCurrent={shownIndex === safeCurrentIndex}

                  currentWeek={currentWeek}

                  totalWeeks={totalWeeks}

                  onPrev={() => setFocusIndex(Math.max(shownIndex - 1, 0))}

                  onNext={() =>

                    setFocusIndex(Math.min(shownIndex + 1, phases.length - 1))

                  }

                  onReturn={() => setFocusIndex(null)}

                  onComplete={completeCurrentPhase}
                  onStartMockInterview={() => navigate("/mock-interview")}

                  onViewDetails={() =>

                    setSelectedMilestone(

                      createPhaseMilestone({

                        phase: shownPhase,

                        phaseIndex: shownIndex,

                        complete: complete && focusIndex === null,

                        finalGoal: roadmap.final_goal,

                        status: getPhaseStatus(shownPhase, shownIndex, completedPhases, currentPhaseIndex),

                      }),

                    )

                  }

                />

              </div>

            </div>

          </>

        )}

      </main>

      {selectedMilestone && (

        <MilestoneDrawer

          milestone={selectedMilestone}

          onClose={() => setSelectedMilestone(null)}

        />

      )}

    </div>

  );

}



function createPhaseMilestone({ phase, phaseIndex, complete, finalGoal, status = "current" }) {

  return {

    id: phase?.phase_id || `focus-${phaseIndex + 1}`,

    title: complete

      ? "Mock Interview Preparation"

      : phase?.title || "Current Focus",

    short: complete

      ? "Prepare for your AI mock interview"

      : phase?.milestone || "Complete this phase to keep moving.",

    status: complete ? "completed" : status,

    icon: complete ? "user" : "target",

    goal: complete

      ? "Revise your projects, key skills, resume points, and role-specific questions before starting the mock interview."

      : phase?.why_this_phase ||

        "Work through the learning topics in this phase.",

    skills: unique(phase?.skills || []).map((item) => item?.skill || item),

    topics: phase?.topics || [],

    project: phase?.project,

    milestone: phase?.milestone,

    duration: phase?.duration_weeks,

  };

}



function RoleSummary({ roadmap, progress, gapCount, totalWeeks, currentSkills, skillGaps }) {

  const gapNames = skills(skillGaps);

  return (

    <section className="role-summary">

      <div className="role-identity">

        <div className="summary-icon">

          <MilestoneIcon name="code" />

        </div>

        <div>

          <span className="summary-label">Target Role</span>

          <h1>{roadmap.target_role}</h1>

          <p>

            {roadmap.summary ||

              `A personalized learning path toward ${roadmap.target_role}.`}

          </p>

          <div className="starting-point">

            <strong>Your Starting Point</strong>

            <span>

              Based on your current profile, we identified {currentSkills.length} skills and {gapCount} skill gaps for {roadmap.target_role}.

            </span>

            {!!gapNames.length && (

              <div className="starting-chips" aria-label="Missing skills">

                {gapNames.map((skill) => (

                  <span key={skill}>{skill}</span>

                ))}

              </div>

            )}

          </div>

        </div>

      </div>

      <div className="summary-stats">

        <div className="summary-stat">

          <span>Overall Progress</span>

          <div className="stat-row">

            <div

              className="progress-ring"

              style={{ "--progress": `${progress * 3.6}deg` }}

            />

            <strong>{progress}%</strong>

          </div>

        </div>

        <div className="summary-stat">

          <span>Skill Gaps</span>

          <div className="stat-row">

            <i className="stat-icon">

              <MilestoneIcon name="chart" />

            </i>

            <strong>{gapCount}</strong>

          </div>

        </div>

        <div className="summary-stat">

          <span>Estimated Duration</span>

          <div className="stat-row">

            <i className="stat-icon">

              <MilestoneIcon name="calendar" />

            </i>

            <strong>{totalWeeks ? weeksLabel(totalWeeks) : "Not available"}</strong>

          </div>

        </div>

      </div>

    </section>

  );

}



const ROAD_W = 1200;

const ROAD_H = 340;

const roadPath =

  "M40 132 C57 131 74 131 90 132 C155 136 205 177 280 183 C350 189 395 189 460 169 C525 149 595 102 660 110 C735 119 798 162 880 160 C958 158 1024 139 1080 120 C1110 110 1143 99 1170 92";

const mobileRoadPath = (count) =>
  `M31 23${Array.from({ length: Math.max(count - 1, 0) }, (_, index) => {
    const y = 23 + index * 150;
    return `C3 ${y + 67} 59 ${y + 83} 31 ${y + 150}`;
  }).join("")}`;



function CareerRoad({ milestones, viewMode, onViewMode, onSelect }) {

  const [positions, setPositions] = useState([]);
  const alignCheckpoints = useCallback((path) => {
    if (path) setPositions(positionsOnRoad(path, milestones.length, ROAD_W, ROAD_H));
  }, [milestones.length]);

  return (

    <section className="career-road-section">

      <div className="road-heading">

        <div>

          <h2>Your Career Roadmap</h2>

          <p>A personalized path to help you reach your target role</p>

        </div>

        <div className="view-toggle" role="group" aria-label="Roadmap view">

          <button

            type="button"

            className={viewMode === "road" ? "active" : ""}

            aria-pressed={viewMode === "road"}

            onClick={() => onViewMode("road")}

          >

            <MilestoneIcon name="route" />

            Roadmap View

          </button>

          <button

            type="button"

            className={viewMode === "list" ? "active" : ""}

            aria-pressed={viewMode === "list"}

            onClick={() => onViewMode("list")}

          >

            <MilestoneIcon name="list" />

            List View

          </button>

        </div>

      </div>

      {viewMode === "road" ? (

        <div className="career-road" aria-label="Career roadmap journey" style={{ "--milestone-count": milestones.length }}>

          <svg

            className="road-landscape"

            viewBox={`0 0 ${ROAD_W} ${ROAD_H}`}

            preserveAspectRatio="none"

            aria-hidden="true"

          >

            <defs>
              <linearGradient id="roadmap-mountain-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#eaf3fd" />
                <stop offset="1" stopColor="#f8fcff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="roadmap-meadow-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#e6f4ed" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path className="hill hill-back" d="M0 52 Q30 12 52 34 L100 68 Q118 81 136 60 L172 39 Q191 18 214 43 L267 93 L297 75 Q312 66 333 85 L374 88 Q396 67 414 85 L460 106 L538 47 Q554 28 574 37 Q600 10 621 36 L677 86 L752 41 Q774 20 797 42 L828 72 Q849 48 869 67 L909 94 L949 80 Q966 71 984 85 L1041 67 Q1089 48 1133 73 L1200 70 L1200 190 L0 190 Z" />
            <path className="hill hill-front" d="M0 115 Q40 100 75 120 Q108 128 141 115 Q174 93 204 117 Q222 115 239 128 L310 145 Q369 128 424 143 L481 157 Q531 143 574 123 Q611 115 650 125 Q684 112 725 128 L809 145 Q851 130 894 142 Q949 149 990 123 Q1049 111 1096 119 Q1145 73 1200 99 L1200 220 L0 220 Z" />
            {[ [266,108,1], [280,118,.8], [346,132,.75], [360,140,.6], [548,92,.95], [562,90,1], [577,97,.8], [797,68,.8], [859,89,.9], [875,98,.75], [982,107,.9], [995,116,.75] ].map(([x,y,scale], index) => (
              <g key={index} className="road-tree" transform={`translate(${x} ${y}) scale(${scale})`}>
                <path d="M0 0V24" className="tree-trunk" />
                <path d="M0-19C-5-16-10 4-7 11C-4 18 5 18 7 10C9 3 5-17 0-19Z" />
              </g>
            ))}

            <path

              className="road-shadow"

              d={roadPath}

              vectorEffect="non-scaling-stroke"

            />

            <path

              className="road-edge"

              d={roadPath}

              vectorEffect="non-scaling-stroke"

            />

            <path

              className="road-surface"

              d={roadPath}

              vectorEffect="non-scaling-stroke"

            />

            <path

              className="road-center"

              ref={alignCheckpoints}

              d={roadPath}

              vectorEffect="non-scaling-stroke"

            />

            <g className="finish-flag" transform="translate(1170 92)">
              <path d="M0 0V-52" stroke="#edab55" strokeWidth="3" />
              <path d="M2-52C12-57 16-43 28-48V-33C16-27 13-42 2-37Z" fill="#ff575d" />
              <path d="M-15-56l-6-8M0-62v-9M17-59l5-8" stroke="#f3d998" strokeWidth="1.5" />
            </g>

          </svg>

          <svg className="road-mobile" viewBox={`0 0 62 ${milestones.length * 150}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="road-edge" d={mobileRoadPath(milestones.length)} />
            <path className="road-surface" d={mobileRoadPath(milestones.length)} />
            <path className="road-center" d={mobileRoadPath(milestones.length)} />
          </svg>

          {milestones.map((milestone, index) => (

            <button

              key={milestone.id}

              type="button"

              className={`road-stop ${milestone.status}`}

              style={positions[index]}

              onClick={() => onSelect(milestone)}

              aria-label={`${milestone.title}, ${STATUS_LABEL[milestone.status]}`}

              aria-current={milestone.status === "current" ? "step" : undefined}

              title={`${milestone.title}: ${milestone.short}`}

            >

              <span className="stop-node">

                <MilestoneIcon name={milestone.status === "completed" ? "check" : milestone.icon} />

              </span>

              <span className="stop-copy">

                {milestone.status === "current" && (

                  <span className="you-are-here">

                    <b>You Are Here</b>

                    <small>{milestone.short}</small>

                  </span>

                )}

                {milestone.status === "current" && <span className="location-pin"><MilestoneIcon name="pin" /></span>}

                <b>

                  {index + 1}. {milestone.title}

                </b>

                <small>{milestone.short}</small>

                <em>{STATUS_LABEL[milestone.status]}</em>

              </span>

            </button>

          ))}

        </div>

      ) : (

        <ol className="road-list">

          {milestones.map((milestone, index) => (

            <li key={milestone.id}>

              <button

                type="button"

                className={`list-row ${milestone.status}`}

                onClick={() => onSelect(milestone)}

              >

                <span className="stop-node">

                  <MilestoneIcon name={milestone.status === "completed" ? "check" : milestone.icon} />

                </span>

                <span className="list-copy">

                  <b>

                    {index + 1}. {milestone.title}

                  </b>

                  <small>{milestone.short}</small>

                </span>

                <em>{STATUS_LABEL[milestone.status]}</em>

              </button>

            </li>

          ))}

        </ol>

      )}

    </section>

  );

}



function CurrentFocus({

  phase,

  phaseIndex,

  total,

  complete,

  finalGoal,

  isCurrent,

  currentWeek,

  totalWeeks,

  onPrev,

  onNext,

  onReturn,

  onComplete,

  onStartMockInterview,

  onViewDetails,

}) {

  const topics = (phase?.topics || []).map(topicText).filter(Boolean);

  const taskCount = phase?.project ? 1 : 0;

  const weeks = phase?.duration_weeks || 0;

  return (

    <section className="current-focus">

      <div className="focus-heading">

        <div className="focus-title">

          <span className="focus-icon">

            <MilestoneIcon name="target" />

          </span>

          <div>

            <h2>Current Focus</h2>

            <p>

              {complete

                ? "Your roadmap is complete."

                : "Complete this step to move to the next milestone"}

            </p>

          </div>

        </div>

        <div className="focus-pager">

          <span>

            {complete

              ? "Complete"

              : `Week ${currentWeek} of ${totalWeeks || total}`}

          </span>

          <button

            type="button"

            className="icon-button"

            onClick={onPrev}

            disabled={phaseIndex <= 0}

            aria-label="Previous phase"

          >

            <MilestoneIcon name="left" />

          </button>

          <button

            type="button"

            className="icon-button"

            onClick={onNext}

            disabled={phaseIndex >= total - 1}

            aria-label="Next phase"

          >

            <MilestoneIcon name="right" />

          </button>

        </div>

      </div>

      <div className="focus-content">

        <div className="focus-main">

          <div className="summary-icon">

            <MilestoneIcon name={complete ? "flag" : "code"} />

          </div>

          <div>

            <h3>

              {complete

                ? "Ready for mock interview preparation"

                : phase?.title || "Begin your roadmap"}

            </h3>

            <p>

              {complete

                ? "Your learning roadmap is complete. Now prepare for the AI mock interview using your projects, skills, resume, and target-role questions."

                : phase?.why_this_phase ||

                  phase?.milestone ||

                  "Work through the learning topics in this phase."}

            </p>

          </div>

        </div>

        <div className="focus-block">

          <i className="mini-icon">

            <MilestoneIcon name="list" />

          </i>

          <div>

            <strong>

              {topics.length} {topics.length === 1 ? "Topic" : "Topics"}

            </strong>

            {topics.length > 0 ? (

              <ol>

                {topics.slice(0, 3).map((topic, i) => (

                  <li key={`${topic}-${i}`}>{topic}</li>

                ))}

              </ol>

            ) : (

              <small>No topics in this phase</small>

            )}

          </div>

        </div>

        <div className="focus-block">

          <i className="mini-icon">

            <MilestoneIcon name="document" />

          </i>

          <div>

            <strong>

              {taskCount} Practical {taskCount === 1 ? "Task" : "Tasks"}

            </strong>

            <small>{phase?.project?.title || "No project in this phase"}</small>

          </div>

        </div>

        <div className="focus-block">

          <i className="mini-icon">

            <MilestoneIcon name="clock" />

          </i>

          <div>

            <strong className="block-label">Estimated Time</strong>

            <span className="focus-duration">{weeks ? weeksLabel(weeks) : "Not specified"}</span>

          </div>

        </div>

      </div>

      <div className="focus-footer">

        <button className="outline-button" type="button" onClick={onViewDetails}>

          <MilestoneIcon name="document" /> View Phase Details

        </button>

        {!complete &&

          (isCurrent ? (

            <button

              className="primary-button"

              type="button"

              onClick={onComplete}

            >

              <MilestoneIcon name="check" /> Mark Phase Complete

            </button>

          ) : (

            <button className="outline-button" type="button" onClick={onReturn}>

              Back to current phase

            </button>

          ))}

        {complete && (

          <button className="primary-button" type="button" onClick={onStartMockInterview}>

            <MilestoneIcon name="profile" /> Start Mock Interview

          </button>

        )}

      </div>

    </section>

  );

}



function MilestoneDrawer({ milestone, onClose }) {

  const drawerRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const drawer = drawerRef.current;
    drawer.querySelector("button")?.focus();
    document.body.style.overflow = "hidden";
    const keepFocusInDrawer = (event) => {
      if (event.key !== "Tab") return;
      const buttons = drawer.querySelectorAll("button, a[href], input, textarea, [tabindex='0']");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    drawer.addEventListener("keydown", keepFocusInDrawer);
    return () => {
      drawer.removeEventListener("keydown", keepFocusInDrawer);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return (

    <div

      className="drawer-backdrop"

      role="presentation"

      onMouseDown={(event) => event.target === event.currentTarget && onClose()}

    >

      <aside

        className="milestone-drawer"

        ref={drawerRef}

        role="dialog"

        aria-modal="true"

        aria-labelledby="milestone-title"

      >

        <div className="drawer-header">

          <div className={`drawer-icon ${milestone.status}`}>

            <MilestoneIcon name={milestone.icon} />

          </div>

          <div>

            <span>

              {STATUS_LABEL[milestone.status]}

            </span>

            <h2 id="milestone-title">{milestone.title}</h2>

          </div>

          <button

            className="icon-button"

            type="button"

            onClick={onClose}

            aria-label="Close milestone details"

          >

            <MilestoneIcon name="close" />

          </button>

        </div>

        <div className="drawer-body">

          <DetailSection title="Goal">

            <p>{milestone.goal}</p>

          </DetailSection>

          {!!milestone.skills?.length && (

            <DetailSection title="Skills">

              <div className="detail-chips">

                {milestone.skills.map((skill) => (

                  <span key={skill}>{skill}</span>

                ))}

              </div>

            </DetailSection>

          )}

          {!!milestone.topics?.length && (

            <DetailSection title="Topics">

              <ul>

                {milestone.topics.map((topic, i) => (

                  <li key={`${topicText(topic)}-${i}`}>{topicText(topic)}</li>

                ))}

              </ul>

            </DetailSection>

          )}

          {(milestone.projects || (milestone.project ? [milestone.project] : [])).map((project, index) => (

            <DetailSection title="Practical task" key={`${project.title}-${index}`}>

              <h3>{project.title}</h3>

              <p>{project.description}</p>

            </DetailSection>

          ))}

          {milestone.milestone && (

            <DetailSection title="Outcome">

              <p>{milestone.milestone}</p>

            </DetailSection>

          )}

          {!!milestone.duration && (

            <div className="drawer-duration">

              <span>Estimated time</span>

              <strong>{milestone.duration} weeks</strong>

            </div>

          )}

        </div>

      </aside>

    </div>

  );

}



function DetailSection({ title, children }) {

  return (

    <section className="detail-section">

      <h3>{title}</h3>

      {children}

    </section>

  );

}



function MilestoneIcon({ name }) {
  const icons = {
    profile: UserRound, search: Search, book: BookOpen, settings: Settings,
    document: FileText, flag: Flag, code: CodeXml, chart: ChartNoAxesColumnIncreasing,
    calendar: CalendarDays, target: Target, list: List, route: Route, clock: Clock3,
    left: ChevronLeft, right: ChevronRight, pin: MapPin, check: Check, close: X,
    customize: SlidersHorizontal, print: Printer, download: Download, refresh: RotateCw,
  };
  const Icon = icons[name] || CodeXml;
  return <Icon size={20} strokeWidth={1.8} aria-hidden="true" />;
}

function CustomizePanel({ value, loading, onChange, onSubmit }) {

  return (

    <section className="customize-panel">

      <div>

        <h2>Customize roadmap</h2>

        <p>Describe what you want to add, remove, or emphasize.</p>

      </div>

      <textarea

        value={value}

        onChange={(event) => onChange(event.target.value)}

        placeholder="Example: I already know SQL. Add more practical React projects."

      />

      <button

        className="primary-button"

        type="button"

        disabled={!value.trim() || loading}

        onClick={onSubmit}

      >

        {loading ? "Updating..." : "Update Roadmap"}

      </button>

    </section>

  );

}



function RoleSelection({

  firstName,

  roles,

  selectedRole,

  loading,

  error,

  onSelect,

  onRetry,

  onGenerate,

}) {

  return (

    <section className="role-selection">

      <div className="selection-intro">

        <span>Career Roadmap</span>

        <h1>

          {firstName

            ? `${firstName}, choose your target role`

            : "Choose your target role"}

        </h1>

        <p>Select a role recommended from your latest skill analysis.</p>

      </div>

      {loading && <LoadingCard />}

      {!loading && error && (

        <StatusPanel

          tone="error"

          title="Unable to load career options"

          text={error}

          onAction={onRetry}

        />

      )}{" "}

      {!loading && !error && !!roles.length && (

        <>

          <div className="role-options">

            {roles.map((role) => (

              <button

                key={role}

                type="button"

                className={selectedRole === role ? "selected" : ""}

                onClick={() => onSelect(role)}

              >

                <span>

                  <MilestoneIcon name="code" />

                </span>

                <strong>{role}</strong>

                <small>

                  Build a personalized path from your current skill profile.

                </small>

              </button>

            ))}

          </div>

          <div className="selection-footer">

            <button

              className="primary-button"

              type="button"

              disabled={!selectedRole}

              onClick={() => onGenerate(selectedRole)}

            >

              {selectedRole ? `Build ${selectedRole} Roadmap` : "Select a Role"}

            </button>

          </div>

        </>

      )}

    </section>

  );

}

function LoadingOverlay({ mode, role }) {

  return (

    <div className="loading-overlay" role="status">

      <div className="loading-card">

        <span className="loader" />

        <h2>

          {mode === "customize"

            ? "Updating your roadmap"

            : "Building your career roadmap"}

        </h2>

        <p>

          {mode === "customize"

            ? "Applying your requested changes."

            : `Mapping your current profile to ${role || "your target role"}.`}

        </p>

      </div>

    </div>

  );

}

function LoadingCard() {

  return (

    <div className="loading-inline">

      <span className="loader" />

      <h2>Loading your career options</h2>

      <p>Reading your latest skill analysis.</p>

    </div>

  );

}

function StatusPanel({ tone, title, text, onAction }) {

  return (

    <section className={`status-panel ${tone || ""}`}>

      <h2>{title}</h2>

      <p>{text}</p>

      {onAction && (

        <button className="outline-button" type="button" onClick={onAction}>

          Try Again

        </button>

      )}

    </section>

  );

}



