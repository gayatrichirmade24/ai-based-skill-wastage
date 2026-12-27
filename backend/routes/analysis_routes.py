from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from models import AnalyzeRequest
from ai_logic import (
    build_dashboard_report,
    calculate_job_fit,
    calculate_score,
    confidence_level,
    extract_skills as legacy_extract_skills,
    extract_skills_advanced,
    generate_career_roadmap,
    infer_role_skills,
    match_skills,
    missing_skills,
    recommend_improvements,
    recommend_jobs,
    unused_skills,
)
from nlp_extractor import extract_skills_with_confidence
from ats_scorer import calculate_ats_score
from scoring_model import (
    calculate_skill_wastage_score as advanced_wastage_score,
    calculate_job_fit_score as advanced_job_fit_score,
    estimate_automation_risk,
    estimate_skill_decay,
    get_market_demand_adjustment,
    generate_career_transition_score,
)
from job_market import (
    get_market_data_for_skills,
    get_market_stats_for_recommended_roles,
    get_hot_skills_for_dashboard,
)
from live_job_market import get_live_market_insights
from database import career_roadmap_collection, interview_collection, result_collection

router = APIRouter()


def build_role_based_ats_description(recommended_jobs: list[dict]) -> tuple[str, str]:
    if not recommended_jobs:
        return "", ""

    best_role = recommended_jobs[0]
    role = best_role.get("role", "Recommended Role")
    skills = list(dict.fromkeys(
        (best_role.get("matched_skills") or [])
        + (best_role.get("missing_skills") or [])
    ))
    skills_text = ", ".join(skills) if skills else "role related technical skills"

    description = (
        f"Job Title: {role}\n"
        f"Required skills: {skills_text}.\n"
        f"Responsibilities: Build practical projects, solve real business problems, "
        f"communicate clearly, use version control, and show measurable project outcomes.\n"
        f"Preferred profile: Candidate should show relevant projects, tools, education, "
        f"experience, and achievements for a {role} position."
    )

    return description, role


def serialize_result(result):
    result = dict(result)
    result["_id"] = str(result["_id"])
    if "created_at" in result and hasattr(result["created_at"], "isoformat"):
        result["created_at"] = result["created_at"].isoformat()
    return result


def serialize_datetime(value):
    return value.isoformat() if hasattr(value, "isoformat") else value


def skill_label(value):
    if isinstance(value, dict):
        return (
            value.get("skill")
            or value.get("name")
            or value.get("title")
            or value.get("label")
            or str(value)
        )
    return str(value)


def build_analysis_activity(result):
    result = serialize_result(result)
    return {
        "id": result.get("_id"),
        "type": "analysis",
        "title": result.get("dashboard_report", {}).get("fileName", "Skill Analysis Report"),
        "subtitle": result.get("current_role") or "Resume and skill analysis",
        "created_at": result.get("created_at"),
        "score": result.get("skill_wastage_score"),
        "score_label": "Skill Wastage",
        "secondary_score": result.get("job_fit_score"),
        "secondary_label": "Job Fit",
        "status": result.get("confidence_level", "Completed"),
        "skills": (result.get("matched_skills") or [])[:6],
        "summary": "Resume skills, current role fit, wasted skills, ATS readiness, and career recommendations were generated.",
        "raw": result,
    }


def build_interview_activity(item):
    report = item.get("report") or {}
    return {
        "id": str(item.get("_id")),
        "type": "interview",
        "title": f"{report.get('role') or item.get('role') or 'Mock Interview'} Final Result",
        "subtitle": f"{report.get('interview_type') or item.get('interview_type') or 'Mixed'} interview · {report.get('difficulty') or item.get('difficulty') or 'Medium'}",
        "created_at": serialize_datetime(item.get("completed_at") or item.get("created_at")),
        "score": report.get("overall_score"),
        "score_label": "Interview Score",
        "secondary_score": report.get("answered"),
        "secondary_label": "Answers",
        "status": "Completed",
        "skills": (report.get("strengths") or [])[:4],
        "summary": "Final mock interview score, strengths, improvement areas, and recommended practice topics were generated.",
        "raw": {
            "interview_id": str(item.get("_id")),
            **report,
            "completed_at": serialize_datetime(item.get("completed_at")),
        },
    }


def build_roadmap_activity(item):
    roadmap = item.get("roadmap") or {}
    phases = roadmap.get("phases") or []
    target_role = item.get("target_role") or roadmap.get("target_role") or "Career Roadmap"
    raw = {
        "roadmap_id": item.get("roadmap_id") or roadmap.get("roadmap_id") or str(item.get("_id")),
        "firebase_uid": item.get("firebase_uid"),
        "target_role": target_role,
        "career_goal": item.get("career_goal"),
        "created_at": serialize_datetime(item.get("created_at")),
        "updated_at": serialize_datetime(item.get("updated_at")),
        "roadmap": roadmap,
        "source": item.get("source"),
        "analysis_data": item.get("analysis_data") or {},
        "user_input": item.get("user_input") or {},
    }
    return {
        "id": item.get("roadmap_id") or roadmap.get("roadmap_id") or str(item.get("_id")),
        "type": "roadmap",
        "title": f"{target_role} Roadmap",
        "subtitle": item.get("career_goal") or "AI career roadmap",
        "created_at": serialize_datetime(item.get("created_at")),
        "score": roadmap.get("estimated_duration_weeks") or len(phases),
        "score_label": "Weeks",
        "secondary_score": len(phases),
        "secondary_label": "Phases",
        "status": roadmap.get("source", item.get("source", "Generated")),
        "skills": [
            skill_label(skill)
            for skill in (
                roadmap.get("skill_gaps")
                or item.get("analysis_data", {}).get("missing_skills")
                or []
            )
        ][:6],
        "summary": roadmap.get("summary") or "Personalized career roadmap was generated from the latest skill analysis.",
        "raw": raw,
    }


@router.post("/analyze")
def analyze(data: AnalyzeRequest):
    """
    Core AI endpoint.
    - Extracts skills from profile + resume
    - Compares possessed skills with current occupation requirements
    - Matches them
    - Calculates Skill Wastage Score
    - Recommends top 3 job roles based on resume skills
    - Stores resume_id so RESUMES can be directly linked to RESULTS
    """
    profile_text = data.profile_text or ""

    # ── ADVANCED: confidence-scored skill extraction ──
    full_text = f"{profile_text}\n{data.resume_text}"
    skill_confidence = extract_skills_with_confidence(full_text)
    resume_skills = sorted({s["skill"] for s in skill_confidence["skills"]})

    described_role_skills = legacy_extract_skills(data.job_description)
    inferred_role_skills = infer_role_skills(data.current_role)
    job_skills = sorted(set(described_role_skills) | set(inferred_role_skills))

    if not resume_skills:
        raise HTTPException(status_code=400, detail="No skills found in profile or resume. Please check your profile and uploaded PDF.")
    if not job_skills:
        raise HTTPException(status_code=400, detail="No current occupation skills found. Please complete current role in profile or add responsibility details.")

    # ── Core matching ──
    matched = match_skills(resume_skills, job_skills)
    missing = missing_skills(resume_skills, job_skills)
    unused = unused_skills(resume_skills, job_skills)

    # ── ADVANCED: enhanced scoring model ──
    score = advanced_wastage_score(resume_skills, matched, data.current_role or "")
    job_fit_score = advanced_job_fit_score(job_skills, matched)

    # ── ADVANCED: automation risk estimation ──
    automation_risk = estimate_automation_risk(data.current_role or "", resume_skills)

    # ── ADVANCED: skill decay estimation ──
    skill_decay = estimate_skill_decay(resume_skills, matched, unused)

    # ── ADVANCED: real market data for user's skills ──
    market_data = get_market_data_for_skills(resume_skills)
    market_adjustment = get_market_demand_adjustment(resume_skills, market_data)

    # ── ADVANCED: role recommendations with market stats ──
    recommended = recommend_jobs(resume_skills)
    recommended = get_market_stats_for_recommended_roles(recommended)
    recommended = generate_career_transition_score(recommended, data.current_role or "")
    live_market_insights = get_live_market_insights(
        [job.get("role", "") for job in recommended],
        "India",
    )

    # ── DYNAMIC ATS SCORE ──
    # Uses the exact pasted JD when available. Otherwise, it estimates ATS readiness
    # against the best-fit recommended role so the dashboard still gives useful guidance.
    if data.job_description and data.job_description.strip():
        ats_analysis = calculate_ats_score(data.resume_text or full_text, data.job_description)
        ats_analysis["atsMode"] = "Target job description"
        ats_analysis["atsTargetRole"] = "Pasted job description"
    else:
        role_based_description, ats_role = build_role_based_ats_description(recommended)
        ats_analysis = calculate_ats_score(data.resume_text or full_text, role_based_description)
        ats_analysis["atsMode"] = "Recommended role estimate"
        ats_analysis["atsTargetRole"] = ats_role
        ats_analysis["explanation"] = (
            f"Estimated ATS readiness for {ats_role}. Paste a real job description "
            "on the Resume page for an exact company-specific ATS score. "
            f"{ats_analysis.get('explanation', '')}"
        )

    # ── ADVANCED: hot skills for dashboard context ──
    hot_skills = get_hot_skills_for_dashboard()

    recommendations = recommend_improvements(missing, unused, job_fit_score)
    career_roadmap = generate_career_roadmap(
        recommended,
        missing,
        unused,
        job_fit_score,
    )
    dashboard_report = build_dashboard_report(
        "Uploaded Resume",
        resume_skills,
        matched,
        recommended,
        recommendations,
        career_roadmap,
    )

    result = {
        "firebase_uid": data.firebase_uid,
        "resume_id": data.resume_id,
        "resume_skills": resume_skills,
        "job_skills": job_skills,
        "current_role": data.current_role,
        "described_role_skills": described_role_skills,
        "inferred_role_skills": inferred_role_skills,
        "matched_skills": matched,
        "missing_skills": missing,
        "unused_skills": unused,
        "skill_wastage_score": score,
        "job_fit_score": job_fit_score,
        "confidence_level": confidence_level(job_fit_score),
        "automation_risk": automation_risk,
        "skill_decay": skill_decay,
        "market_data": market_data,
        "market_adjustment": market_adjustment,
        "market_insights": live_market_insights,
        "hot_skills": hot_skills,
        "skill_confidence": skill_confidence["skills"],
        "ats_analysis": ats_analysis,
        "recommended_jobs": recommended,
        "recommendations": recommendations,
        "career_roadmap": career_roadmap,
        "dashboard_report": dashboard_report,
        "created_at": datetime.now(timezone.utc),
    }

    inserted = result_collection.insert_one(result)

    return {
        "result_id": str(inserted.inserted_id),
        "resume_id": data.resume_id,
        "resume_skills": resume_skills,
        "job_skills": job_skills,
        "current_role": data.current_role,
        "described_role_skills": described_role_skills,
        "inferred_role_skills": inferred_role_skills,
        "matched_skills": matched,
        "missing_skills": missing,
        "unused_skills": unused,
        "skill_wastage_score": score,
        "job_fit_score": job_fit_score,
        "confidence_level": confidence_level(job_fit_score),
        "automation_risk": automation_risk,
        "skill_decay": skill_decay,
        "market_data": market_data,
        "market_adjustment": market_adjustment,
        "market_insights": live_market_insights,
        "hot_skills": hot_skills,
        "skill_confidence": skill_confidence["skills"],
        "ats_analysis": ats_analysis,
        "recommended_jobs": recommended,
        "recommendations": recommendations,
        "career_roadmap": career_roadmap,
        "dashboard_report": dashboard_report,
    }


@router.get("/results/{firebase_uid}")
def get_results(firebase_uid: str):
    """Fetch the latest analysis result for a user."""
    result = result_collection.find_one(
        {"firebase_uid": firebase_uid},
        sort=[("_id", -1)]   # most recent first
    )
    if not result:
        raise HTTPException(status_code=404, detail="No results found for this user.")

    return serialize_result(result)


@router.get("/history/{firebase_uid}")
def get_history(firebase_uid: str):
    """Fetch recent analysis, mock interview, and roadmap history for a user."""
    results = result_collection.find_many(
        {"firebase_uid": firebase_uid},
        sort=[("_id", -1)],
        limit=25,
    )
    interviews = interview_collection.find_many(
        {"firebase_uid": firebase_uid},
        sort=[("created_at", -1)],
        limit=25,
    )
    roadmaps = career_roadmap_collection.find_many(
        {"firebase_uid": firebase_uid},
        sort=[("created_at", -1)],
        limit=25,
    )

    activities = [build_analysis_activity(result) for result in results]
    activities.extend(
        build_interview_activity(item)
        for item in interviews
        if item.get("status") == "completed" and item.get("report")
    )
    activities.extend(build_roadmap_activity(item) for item in roadmaps)
    activities.sort(key=lambda item: str(item.get("created_at") or ""), reverse=True)

    return {
        "count": len(results),
        "results": [serialize_result(result) for result in results],
        "interviews": [
            activity["raw"]
            for activity in activities
            if activity["type"] == "interview"
        ],
        "roadmaps": [
            activity["raw"]
            for activity in activities
            if activity["type"] == "roadmap"
        ],
        "activities": activities[:50],
    }


@router.get("/recommendations/{firebase_uid}")
def get_recommendations(firebase_uid: str):
    """Fetch just the recommended jobs for a user."""
    result = result_collection.find_one(
        {"firebase_uid": firebase_uid},
        sort=[("_id", -1)]
    )
    if not result:
        raise HTTPException(status_code=404, detail="No results found.")

    return {
        "recommended_jobs": result.get("recommended_jobs", []),
        "recommendations": result.get("recommendations", []),
        "missing_skills": result.get("missing_skills", []),
        "career_roadmap": result.get("career_roadmap", {}),
    }


@router.get("/market-demand/live")
def get_live_market_demand(roles: str, location: str = "India"):
    """Fetch current market demand for comma-separated role names."""
    role_list = [role.strip() for role in roles.split(",") if role.strip()]
    if not role_list:
        raise HTTPException(status_code=400, detail="Please provide at least one role.")
    return get_live_market_insights(role_list, location)
