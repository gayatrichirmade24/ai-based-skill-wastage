"""
Advanced Scoring Model
======================
ML-style hybrid scoring that combines:

1. Weighted skill match scoring (base)
2. Skill decay / proficiency weighting
3. Automation risk estimation per role
4. Market demand adjustment (skills in demand reduce wastage)
5. Career transition opportunity scoring
"""

import re

from job_market import job_market
from skill_database import ROLE_AUTOMATION_REFERENCE

# Skill importance weights — expanded from the original
SKILL_WEIGHTS = {
    "python": 1.4, "java": 1.3, "javascript": 1.3, "typescript": 1.3,
    "react": 1.4, "node.js": 1.3, "fastapi": 1.2, "django": 1.2,
    "rest api": 1.2, "machine learning": 1.6, "deep learning": 1.6,
    "nlp": 1.4, "pandas": 1.2, "numpy": 1.2, "sql": 1.4, "mongodb": 1.3,
    "postgresql": 1.2, "aws": 1.4, "docker": 1.3, "kubernetes": 1.5,
    "git": 1.1, "communication": 0.8, "teamwork": 0.8, "leadership": 0.9,
    "docker": 1.3, "kubernetes": 1.5, "tensorflow": 1.5, "pytorch": 1.5,
    "scikit-learn": 1.3, "excel": 0.8, "power bi": 1.1, "tableau": 1.1,
    "data analysis": 1.2, "statistics": 1.2, "html": 0.9, "css": 0.9,
    "angular": 1.1, "vue": 1.1, "next.js": 1.2, "flutter": 1.2,
    "android": 1.2, "ios": 1.2, "firebase": 1.2, "linux": 1.1,
    "terraform": 1.2, "prometheus": 1.1, "grafana": 1.1,
    "selenium": 1.0, "cypress": 1.1, "jest": 1.0,
    "graphql": 1.2, "redis": 1.2, "kafka": 1.3,
    "airflow": 1.2, "elasticsearch": 1.2, "microservices": 1.2,
    "problem solving": 0.9, "project management": 0.9, "agile": 1.0,
    "scrum": 1.0, "product management": 1.1, "ui/ux": 1.0,
    "cybersecurity": 1.3, "blockchain": 1.2, "data structures": 1.2,
    "oops": 0.9, "system design": 1.3, "cloud": 1.2, "devops": 1.3,
}

DEFAULT_WEIGHT = 1.0

# Skills that reduce automation risk (irreplaceable human skills)
HUMAN_PROOF_SKILLS = {
    "communication", "leadership", "creativity", "problem solving",
    "critical thinking", "negotiation", "adaptability", "emotional intelligence",
    "project management", "teamwork", "customer service",
}

# High-automation-risk routine skills
ROUTINE_SKILLS = {
    "excel", "data entry", "ms office", "typing", "bookkeeping",
    "data processing", "customer support", "scheduling",
}


def _skill_weight(skill: str) -> float:
    return SKILL_WEIGHTS.get(skill, DEFAULT_WEIGHT)


def weighted_percent(skills: list[str], matched: list[str]) -> float:
    """Weighted % of skills matched, used in score calculation."""
    if not skills:
        return 0.0
    total = sum(_skill_weight(s) for s in skills)
    matched_w = sum(_skill_weight(s) for s in matched if s in skills)
    return round((matched_w / total) * 100, 2) if total else 0.0


def calculate_skill_wastage_score(
    resume_skills: list[str],
    matched_skills: list[str],
    current_role: str = "",
    experience_years: float = 0,
) -> float:
    """
    Enhanced Skill Wastage Score (0-100).

    Base: weighted % of skills NOT used in current occupation.
    Adjustments:
    - Experience: more experienced professionals with high wastage get slight boost
      (skills more entrenched, harder to transition)
    - Role alignment: if current role keyword isn't in most matched skills, boost
    """
    base_wastage = 100 - weighted_percent(resume_skills, matched_skills)

    # Experience adjustment
    exp_adjustment = 0
    if experience_years >= 8:
        exp_adjustment = -2  # borderline: less wastage actionable
    elif experience_years >= 4:
        exp_adjustment = 1

    role_adj = 0
    if current_role:
        role_lower = current_role.lower()
        if "frontend" in role_lower and "react" not in matched_skills:
            role_adj = 3
        elif "backend" in role_lower and "python" not in matched_skills:
            role_adj = 3
        elif "data" in role_lower and "sql" not in matched_skills:
            role_adj = 3

    return round(max(0.0, min(100.0, base_wastage + exp_adjustment + role_adj)), 2)


def calculate_job_fit_score(
    job_skills: list[str],
    matched_skills: list[str],
) -> float:
    """Weighted % of occupation-required skills found in user profile."""
    return weighted_percent(job_skills, matched_skills)


def estimate_automation_risk(current_role: str, user_skills: list[str]) -> float:
    """
    Estimate automation risk (0-100%) for a role.
    Base: role-specific risk from ROLE_AUTOMATION_REFERENCE.
    Adjustments based on user skill profile:
    - Human-proof skills reduce risk
    - Routine skills increase risk
    """
    if not current_role:
        return 30.0

    role_lower = current_role.lower()
    base_risk = 0.30

    # Match against reference roles
    best_keyword = None
    best_risk = None
    for keyword, risk in ROLE_AUTOMATION_REFERENCE.items():
        if keyword in role_lower:
            if best_risk is None or risk > best_risk:
                best_risk = risk
                best_keyword = keyword

    if best_risk is not None:
        base_risk = best_risk
    elif any(w in role_lower for w in ["engineer", "developer", "analyst"]):
        base_risk = 0.18  # technical roles generally lower risk

    # Adjust based on user skills
    user_set = set(s.lower() for s in user_skills)
    human_skills_count = len(user_set & HUMAN_PROOF_SKILLS)
    routine_skills_count = len(user_set & ROUTINE_SKILLS)

    # Human skills reduce risk by up to 12%
    adjustment = -min(0.12, human_skills_count * 0.04)
    # Routine skills increase risk by up to 15%
    adjustment += min(0.15, routine_skills_count * 0.05)

    risk = max(0.05, min(0.95, base_risk + adjustment))
    return round(risk * 100, 1)


def estimate_skill_decay(
    skills: list[str],
    matched_skills: list[str],
    unused_skills: list[str],
) -> list[dict]:
    """
    Estimate proficiency decay for underused skills.
    Each skill gets a decay score indicating how much proficiency
    may be lost from not being used in the current role.
    """
    decay = []
    for skill in unused_skills:
        weight = _skill_weight(skill)
        # Important skills decay more if unused (they're valuable)
        decay_rate = min(45, 18 + weight * 10)
        decay.append({
            "skill": skill,
            "decay_rate": round(decay_rate, 1),
            "effort_to_recover": "Low" if weight < 1.1 else "Medium" if weight < 1.3 else "High",
            "recommendation": (
                f"Use {skill} in a personal project or freelancing within 6 months "
                f"to avoid losing up to {round(decay_rate)}% proficiency."
            ),
        })
    # Sort by decay rate (most urgent first)
    decay.sort(key=lambda x: x["decay_rate"], reverse=True)
    return decay


def get_market_demand_adjustment(resume_skills: list[str], demand_data: list[dict]) -> dict:
    """
    Calculate how market demand affects skill value.
    Skills in high demand = higher career value (less wastage impact).
    """
    if not demand_data:
        return {"high_demand": [], "low_demand": [], "adjustment_note": "Market data unavailable"}

    demand_map = {d["skill"].lower(): d for d in demand_data}
    high_demand = []
    low_demand = []

    for skill in resume_skills:
        d = demand_map.get(skill.lower())
        if d and d["job_count"] > 100:
            high_demand.append({**d, "tier": "High Demand"})
        elif d and d["job_count"] <= 10:
            low_demand.append({**d, "tier": "Low Demand"})
        elif d:
            high_demand.append({**d, "tier": "Moderate Demand"})

    return {
        "high_demand": high_demand[:10],
        "low_demand": low_demand[:5],
        "adjustment_note": (
            f"{len(high_demand)} of your skills are in-demand in the real job market. "
            "Market demand is factored into your career recommendations."
        ),
    }


def confidence_level(score: float) -> str:
    if score >= 80:
        return "High"
    if score >= 55:
        return "Medium"
    return "Low"


def generate_career_transition_score(
    recommended_jobs: list[dict],
    current_role: str,
) -> list[dict]:
    """
    Calculate a transition score for each recommended role:
    How easy/hard it would be to transition from current role.
    """
    if not current_role:
        return recommended_jobs

    current_lower = current_role.lower()
    result = []
    for job in recommended_jobs:
        role = job.get("role", "").lower()
        match_pct = job.get("match_percent", 0)
        missing = job.get("missing_skills", [])

        # Transition score based on skill overlap + missing count
        base = match_pct
        missing_penalty = len(missing) * 4
        transition_score = max(0, min(100, base - missing_penalty))

        # Similarity with current role reduces transition difficulty
        current_words = set(re.findall(r"[a-z]+", current_lower))
        target_words = set(re.findall(r"[a-z]+", role))
        overlap = len(current_words & target_words)
        similarity = overlap / max(1, len(current_words))
        difficulty = "Easy" if transition_score >= 70 and similarity > 0.2 else \
                     "Moderate" if transition_score >= 45 else "Challenging"

        result.append({
            **job,
            "transition_score": round(transition_score, 2),
            "transition_difficulty": difficulty,
            "transition_reason": (
                f"Your skills map well to {job.get('role')}. "
                f"Focus on closing {len(missing)} skill gaps: {', '.join(missing[:3]) if missing else 'none found'}."
            ),
        })

    return result