export const getPhaseId = (phase, index) => phase?.phase_id || `phase-${index + 1}`;

const phaseLabels = (phase) =>
  [phase.stage_type, phase.phase_type, phase.category, phase.title]
    .filter(Boolean).map((label) => label.toLowerCase().replace(/[_-]/g, " ")
      .replace(/^(?:phase\s*)?\d+\s*[.:)]?\s*/, "").trim());
const phaseHeading = (phase) => phaseLabels(phase).join(" ");

const isExcluded = (phase) =>
  /\b(interview|job readiness|career readiness|job search|resume preparation|resume building)\b/.test(phaseHeading(phase)) ||
  phaseLabels(phase).some((label) =>
    /^(current skills|skill gaps?|skills? analysis|profile analysis)\b/.test(label) ||
    /^(target role|readiness)$/.test(label));

const isAdvanced = (phase) =>
  /\b(advanced|role specific|speciali[sz](?:ed|ation)|expert|mastery|in depth)\b/.test(phaseHeading(phase));

const isProject = (phase) =>
  /\b(project|capstone|portfolio|practical application|hands on application|case study)\b/.test(phaseHeading(phase));

const STAGES = [
  { id: "foundation", title: "Foundation", icon: "book" },
  { id: "development", title: "Skill Development", icon: "settings" },
  { id: "advanced", title: "Advanced / Role-Specific Skills", icon: "settings" },
  { id: "project", title: "Practical Project", icon: "document" },
];

// Stage labels are presentation categories; their contents and IDs come from the report.
export function createLearningStages(sourcePhases) {
  const learning = sourcePhases
    .map((phase, index) => ({ ...phase, phase_id: getPhaseId(phase, index) }))
    .filter((phase) => !isExcluded(phase));
  const groups = { foundation: [], development: [], advanced: [], project: [] };

  learning.forEach((phase, index) => {
    const heading = phaseHeading(phase);
    const category = index === 0 || /\b(foundation|fundamentals|basics)\b/.test(heading)
      ? "foundation"
      : isProject(phase) ? "project"
      : isAdvanced(phase) ? "advanced"
      : "development";
    groups[category].push(phase);
  });

  // Legacy reports have three skill-titled phases, each with its own practical task.
  // Use the final phase as the application stage when its title has no stage label.
  if (!groups.project.length && groups.development.length > 1) {
    const last = groups.development.at(-1);
    if (last === learning.at(-1) && last.project?.title) {
      groups.project.push(groups.development.pop());
    }
  }

  // If every phase is explicitly a learning stage, expose its final real project
  // as a separate task rather than inventing another learning phase or content.
  if (!groups.project.length) {
    const source = [...learning].reverse().find((phase) => phase.project?.title);
    if (source) {
      groups.project.push({
        phase_id: `${source.phase_id}:project`,
        title: source.project.title,
        why_this_phase: source.project.description,
        skills: source.skills,
        topics: [],
        project: source.project,
        milestone: source.milestone,
      });
    }
  }

  return STAGES.filter(({ id }) => groups[id].length)
    .map((stage) => ({ ...stage, phases: groups[stage.id] }));
}

const skillName = (skill) => typeof skill === "string" ? skill : skill?.skill;
const uniqueSkills = (items) => [...new Set(items.map(skillName).filter(Boolean))];

export function createMilestones({ roadmap, stages, completedPhases }) {
  const completed = new Set(completedPhases);
  const milestones = stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    icon: stage.icon,
    sourcePhaseIds: stage.phases.map((phase) => phase.phase_id),
    short: stage.phases.map((phase) =>
      stage.id === "project" ? phase.project?.title || phase.title : phase.title,
    ).filter(Boolean).join(", "),
    goal: stage.phases.map((phase) => phase.why_this_phase).filter(Boolean).join(" "),
    skills: uniqueSkills(stage.phases.flatMap((phase) => phase.skills || [])),
    topics: stage.phases.flatMap((phase) => phase.topics || []),
    projects: stage.phases.map((phase) => phase.project).filter(Boolean),
    milestone: stage.phases.map((phase) => phase.milestone).filter(Boolean).join(" "),
    duration: stage.phases.reduce((sum, phase) => sum + (phase.duration_weeks || 0), 0),
  }));
  const current = milestones.findIndex((milestone) =>
    milestone.sourcePhaseIds.some((id) => !completed.has(id)),
  );
  const result = milestones.map((milestone, index) => ({
    ...milestone,
    status: milestone.sourcePhaseIds.every((id) => completed.has(id)) ? "completed"
      : index === current ? "current" : index === current + 1 ? "next" : "upcoming",
  }));
  result.push({
    id: "mock-interview",
    title: "Mock Interview Preparation",
    short: roadmap.target_role
      ? `Practice interview questions for ${roadmap.target_role}`
      : "Practice role-based interview questions",
    icon: "flag",
    goal: "Prepare for your AI mock interview by revising projects, core skills, role-specific questions, and resume-based answers.",
    topics: [
      "Revise your roadmap projects and explain them clearly.",
      "Practice technical questions from your target role.",
      "Prepare HR answers using your profile and resume.",
      "Take the AI mock interview and review feedback.",
    ],
    sourcePhaseIds: [],
    status: current === -1 && milestones.length ? "completed"
      : current === milestones.length - 1 ? "next" : "upcoming",
  });
  return result;
}

export function positionsOnRoad(path, count, width, height) {
  const length = path.getTotalLength();
  return Array.from({ length: count }, (_, index) => {
    const x = width * (0.11 + (count > 1 ? index / (count - 1) : 0) * 0.81);
    let start = 0;
    let end = length;
    // The approved road progresses monotonically in X. Find the exact curve Y
    // for each evenly spaced X using the same SVG path that is rendered.
    for (let step = 0; step < 32; step += 1) {
      const midpoint = (start + end) / 2;
      if (path.getPointAtLength(midpoint).x < x) start = midpoint;
      else end = midpoint;
    }
    const point = path.getPointAtLength((start + end) / 2);
    return { left: `${x / width * 100}%`, top: `${point.y / height * 100}%` };
  });
}
