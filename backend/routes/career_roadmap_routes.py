from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, HTTPException

from database import career_roadmap_collection, result_collection

from career_roadmap_models import (
    CareerRoadmapInput,
    CareerRoadmapCustomizeInput,
)

from gemini_service1 import (
    generate_career_roadmap,
    customize_career_roadmap,
)

from ai_logic import JOB_ROLES


router = APIRouter(
    prefix="/career-roadmap",
    tags=["Career Roadmap"],
)

ROLE_SPECIFIC_SKILLS = {
    "android": [
        "kotlin",
        "android studio",
        "jetpack compose",
        "xml layouts",
        "firebase",
        "sqlite",
        "rest api",
        "play store deployment",
    ],
    "ios": [
        "swift",
        "swiftui",
        "xcode",
        "uikit",
        "core data",
        "rest api",
        "app store deployment",
    ],
    "mobile": [
        "kotlin",
        "swift",
        "flutter",
        "react native",
        "firebase",
        "rest api",
        "mobile ui design",
    ],
    "frontend": [
        "react",
        "typescript",
        "next.js",
        "redux",
        "api integration",
        "responsive design",
        "frontend testing",
    ],
    "backend": [
        "rest api",
        "database design",
        "authentication",
        "docker",
        "postgresql",
        "api security",
        "deployment",
    ],
    "full stack": [
        "react",
        "node.js",
        "express",
        "mongodb",
        "rest api",
        "authentication",
        "deployment",
    ],
    "data analyst": [
        "sql",
        "excel",
        "power bi",
        "tableau",
        "data cleaning",
        "dashboard design",
        "statistics",
    ],
    "data scientist": [
        "python",
        "machine learning",
        "pandas",
        "numpy",
        "scikit-learn",
        "model evaluation",
        "statistics",
    ],
    "devops": [
        "linux",
        "docker",
        "kubernetes",
        "ci/cd",
        "aws",
        "monitoring",
        "terraform",
    ],
    "cloud": [
        "aws",
        "azure",
        "gcp",
        "docker",
        "kubernetes",
        "terraform",
        "cloud security",
    ],
}

def _normalize_skill_name(skill: str) -> str:
    return str(skill or "").strip().lower()


def _role_key(target_role: str) -> str:
    role = _normalize_skill_name(target_role)
    if "android" in role:
        return "android"
    if "ios" in role or "iphone" in role:
        return "ios"
    if "full" in role and "stack" in role:
        return "full stack"
    if "front" in role:
        return "frontend"
    if "back" in role:
        return "backend"
    if "analyst" in role:
        return "data analyst"
    if "scientist" in role or "machine learning" in role or "ml " in f"{role} ":
        return "data scientist"
    if "devops" in role:
        return "devops"
    if "cloud" in role:
        return "cloud"
    if "mobile" in role or "app developer" in role:
        return "mobile"
    return role


def _role_required_skills(target_role: str) -> list[str]:
    key = _role_key(target_role)
    if key in ROLE_SPECIFIC_SKILLS:
        return ROLE_SPECIFIC_SKILLS[key]

    for role, skills in JOB_ROLES.items():
        if role.lower() == target_role.lower().strip():
            return skills

    for role, skills in JOB_ROLES.items():
        if role.lower().split()[0] in target_role.lower():
            return skills

    return []


def _role_specific_missing_skills(target_role: str, current_skills: list[str], missing_skills: list[str]) -> list[str]:
    current = {_normalize_skill_name(skill) for skill in current_skills}
    existing_missing = {_normalize_skill_name(skill) for skill in missing_skills}
    enriched = list(missing_skills)

    for skill in _role_required_skills(target_role):
        normalized = _normalize_skill_name(skill)
        if normalized and normalized not in current and normalized not in existing_missing:
            enriched.append(skill)
            existing_missing.add(normalized)

    return enriched[:10]


def _generate_roadmap_with_gemini(
    roadmap_input: CareerRoadmapInput,
) -> dict:
    """Generate the roadmap with Gemini only."""
    roadmap = generate_career_roadmap(roadmap_input)
    roadmap["roadmap_id"] = str(uuid4())
    roadmap["source"] = "gemini"
    return roadmap


# ============================================================
# EXISTING MANUAL GENERATION ENDPOINT
# ============================================================

@router.post("/generate")
async def generate_roadmap(data: CareerRoadmapInput):

    try:
        print("🚀 Career roadmap request received")
        print("Target role:", data.target_role)
        print("Skills:", data.current_skills)

        role_missing_skills = _role_specific_missing_skills(
            data.target_role,
            data.current_skills,
            data.missing_skills,
        )

        roadmap_input = data.model_copy(
            update={"missing_skills": role_missing_skills}
        )

        roadmap = _generate_roadmap_with_gemini(
            roadmap_input,
        )

        print("✅ Roadmap generated using:", roadmap.get("source", "gemini"))

        career_roadmap_collection.insert_one({
            "roadmap_id": roadmap["roadmap_id"],
            "firebase_uid": data.firebase_uid,
            "target_role": data.target_role,
            "career_goal": data.career_goal,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
            "roadmap": roadmap,
            "user_input": {
                "target_role": data.target_role,
                "current_skills": data.current_skills,
                "missing_skills": role_missing_skills,
                "unused_skills": data.unused_skills,
                "job_fit_score": data.job_fit_score,
                "skill_wastage_score": data.skill_wastage_score,
                "experience_level": data.experience_level,
                "career_goal": data.career_goal,
                "learning_time": data.learning_time.model_dump(),
                "deadline": data.deadline,
                "learning_preferences": data.learning_preferences,
            },
        })

        print("✅ Roadmap saved")

        return roadmap

    except Exception as e:
        print("❌ Career roadmap error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail=f"Career roadmap generation failed: {str(e)}",
        )


# ============================================================
# GET RECOMMENDED CAREER ROLES FROM EXISTING ANALYSIS
# ============================================================

@router.get("/recommended-roles/{firebase_uid}")
async def get_recommended_roles(firebase_uid: str):

    try:
        print("🔎 Getting recommended career roles")
        print("Firebase UID:", firebase_uid)

        result = result_collection.find_one(
            {"firebase_uid": firebase_uid},
            sort=[("_id", -1)]
        )

        if not result:
            raise HTTPException(
                status_code=404,
                detail=(
                    "No analysis found. "
                    "Please analyze your resume first."
                )
            )

        recommended_jobs = result.get(
            "recommended_jobs",
            []
        )

        recommended_roles = []

        for job in recommended_jobs:

            if isinstance(job, dict):

                role = (
                    job.get("role")
                    or job.get("title")
                    or job.get("job_title")
                )

                if role:
                    recommended_roles.append(role)

            elif isinstance(job, str):

                recommended_roles.append(job)

        # Remove duplicates
        recommended_roles = list(
            dict.fromkeys(recommended_roles)
        )

        if not recommended_roles:
            raise HTTPException(
                status_code=404,
                detail=(
                    "No recommended career roles found "
                    "in the analysis."
                )
            )

        print(
            "✅ Recommended roles:",
            recommended_roles
        )

        return {
            "recommended_roles": recommended_roles,
            "current_skills": result.get(
                "resume_skills",
                []
            ),
            "missing_skills": result.get(
                "missing_skills",
                []
            ),
            "unused_skills": result.get(
                "unused_skills",
                []
            ),
            "job_fit_score": result.get(
                "job_fit_score",
                0
            ),
            "skill_wastage_score": result.get(
                "skill_wastage_score",
                0
            ),
        }

    except HTTPException:
        raise

    except Exception as e:

        print(
            "❌ Recommended roles error:",
            repr(e)
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Failed to get recommended career roles: "
                f"{str(e)}"
            ),
        )


# ============================================================
# AUTOMATIC GENERATION FROM EXISTING ANALYSIS
# ============================================================

@router.get("/generate-from-analysis/{firebase_uid}")
async def generate_roadmap_from_analysis(
    firebase_uid: str,
    selected_role: str | None = None,
):

    try:
        print("🚀 Generating roadmap from existing analysis")
        print("Firebase UID:", firebase_uid)

        # ----------------------------------------------------
        # 1. Get latest analysis result
        # ----------------------------------------------------

        result = result_collection.find_one(
            {"firebase_uid": firebase_uid},
            sort=[("_id", -1)]
        )

        if not result:
            raise HTTPException(
                status_code=404,
                detail="No analysis found. Please analyze your resume first."
            )

        print("✅ Existing analysis found")

        # ----------------------------------------------------
        # 2. Extract analysis information
        # ----------------------------------------------------

        current_skills = result.get("resume_skills", [])
        missing_skills = result.get("missing_skills", [])
        unused_skills = result.get("unused_skills", [])

        job_fit_score = result.get("job_fit_score", 0)
        skill_wastage_score = result.get("skill_wastage_score", 0)

        current_role = result.get(
            "current_role",
            "Student"
        )

        recommended_jobs = result.get(
            "recommended_jobs",
            []
        )

        # ----------------------------------------------------
        # 3. Extract all recommended career roles
        # ----------------------------------------------------

        recommended_roles = []

        for job in recommended_jobs:

            if isinstance(job, dict):

                role = (
                    job.get("role")
                    or job.get("title")
                    or job.get("job_title")
                )

                if role:
                    recommended_roles.append(role)

            elif isinstance(job, str):

                recommended_roles.append(job)

        # Remove duplicates while preserving order
        recommended_roles = list(
            dict.fromkeys(recommended_roles)
        )

        if not recommended_roles:
            raise HTTPException(
                status_code=400,
                detail="No recommended career roles found in the analysis."
            )

        # ----------------------------------------------------
        # 4. Use selected role if provided
        # ----------------------------------------------------

        if selected_role:

            matching_role = next(
                (
                    role
                    for role in recommended_roles
                    if role.lower().strip()
                    == selected_role.lower().strip()
                ),
                None,
            )

            if not matching_role:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Selected role is not one of the "
                        "recommended career roles."
                    ),
                )

            target_role = matching_role

        else:

            # If no role is selected, use the first recommended role.
            target_role = recommended_roles[0]

        print(
            "🎯 Recommended roles:",
            recommended_roles
        )

        print(
            "🎯 Selected target role:",
            target_role
        )

        print(
            "💡 Current skills:",
            current_skills
        )

        print(
            "📚 Missing skills:",
            missing_skills
        )

        print(
            "⚠️ Unused skills:",
            unused_skills
        )

        role_missing_skills = _role_specific_missing_skills(
            target_role,
            current_skills,
            missing_skills,
        )

        print(
            "🎯 Role-specific missing skills:",
            role_missing_skills
        )

        # ----------------------------------------------------
        # 5. Generate personalized roadmap quickly
        # ----------------------------------------------------

        roadmap_input = CareerRoadmapInput(
            firebase_uid=firebase_uid,
            target_role=target_role,
            current_skills=current_skills,
            missing_skills=role_missing_skills,
            unused_skills=unused_skills,
            job_fit_score=job_fit_score,
            skill_wastage_score=skill_wastage_score,
            experience_level="Beginner",
            career_goal="Job",
            learning_time={
                "hours_per_day": 2,
                "days_per_week": 5,
            },
            deadline=None,
            learning_preferences=[],
        )

        roadmap = _generate_roadmap_with_gemini(
            roadmap_input,
        )

        print("✅ Roadmap generated using:", roadmap.get("source", "gemini"))

        # ----------------------------------------------------
        # 6. Save roadmap
        # ----------------------------------------------------

        career_roadmap_collection.insert_one({
            "roadmap_id": roadmap["roadmap_id"],
            "firebase_uid": firebase_uid,
            "target_role": target_role,
            "career_goal": "Job",

            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),

            "roadmap": roadmap,

            "source": "skill_analysis",

            "analysis_data": {
                "current_role": current_role,
                "current_skills": current_skills,
                "missing_skills": role_missing_skills,
                "unused_skills": unused_skills,
                "job_fit_score": job_fit_score,
                "skill_wastage_score": skill_wastage_score,
                "recommended_jobs": recommended_jobs,
                "recommended_roles": recommended_roles,
                "selected_role": target_role,
            },
        })

        print("✅ Roadmap saved")

        return roadmap

    except HTTPException:
        raise

    except Exception as e:

        print(
            "❌ Automatic roadmap error:",
            repr(e)
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Automatic career roadmap generation "
                f"failed: {str(e)}"
            ),
        )


# ============================================================
# CUSTOMIZE ROADMAP
# ============================================================

@router.post("/customize")
async def customize_roadmap(
    data: CareerRoadmapCustomizeInput,
):

    try:

        updated_roadmap = customize_career_roadmap(
            data.roadmap,
            data.modification_request,
        )

        return updated_roadmap

    except Exception as e:

        print(
            "❌ Roadmap customization error:",
            repr(e)
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Career roadmap customization "
                f"failed: {str(e)}"
            ),
        )
