import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai

from career_roadmap_models import (
    CareerRoadmapInput,
    CareerRoadmapOutput,
)

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY is not configured")


client = genai.Client(api_key=GEMINI_API_KEY)


# def generate_career_roadmap(data: CareerRoadmapInput):

#     prompt = f"""
# You are an AI Career Mentor.

# Create a practical, personalized career roadmap for this user.

# USER:
# Target Role: {data.target_role}
# Current Skills: {", ".join(data.current_skills)}
# Experience: {data.experience_level}
# Career Goal: {data.career_goal}
# Learning Time: {data.learning_time.hours_per_day} hours/day,
# {data.learning_time.days_per_week} days/week
# Deadline: {data.deadline if data.deadline else "No deadline"}
# Preferences: {
#     ", ".join(data.learning_preferences)
#     if data.learning_preferences
#     else "No specific preference"
# }

# INSTRUCTIONS:

# 1. Identify the important skills needed for the target role.
# 2. Compare them with the user's current skills.
# 3. Identify only realistic skill gaps.
# 4. Mark gaps as HIGH, MEDIUM, or LOW priority.
# 5. Do not recommend beginner learning for skills the user already knows.
# 6. Create 3-5 logical learning phases.
# 7. Adapt the roadmap to the user's available learning time.
# 8. Consider experience level, career goal, deadline, and preferences.
# 9. Give one practical project for each major phase.
# 10. Give measurable milestones.
# 11. Briefly explain why each phase is needed.
# 12. Give a realistic total duration.
# 13. Keep descriptions concise and job-oriented.

# IMPORTANT:
# - Be personalized, not generic.
# - Avoid unnecessary explanations.
# - Keep each phase concise.
# - Return ONLY valid JSON matching the provided schema.
# """

#     print("🤖 Sending roadmap request to Gemini...")
#     print("🎯 Target role:", data.target_role)

#     try:

#         interaction = client.interactions.create(
#             model="gemini-3.6-flash",
#             input=prompt,

#             # ⭐ MAIN SPEED OPTIMIZATION
#             generation_config={
#                 "thinking_level": "low"
#             },

#             response_format={
#                 "type": "text",
#                 "mime_type": "application/json",
#                 "schema": CareerRoadmapOutput.model_json_schema(),
#             },
#         )

#     except Exception as e:

#         print("❌ Gemini API request failed:")
#         print(repr(e))

#         raise RuntimeError(
#             f"Gemini API request failed: {str(e)}"
#         )

#     print("📡 Gemini interaction status:", interaction.status)

#     if interaction.status != "completed":
#         raise RuntimeError(
#             f"Gemini interaction failed with status: "
#             f"{interaction.status}"
#         )

#     output_text = interaction.output_text

#     print("✅ Gemini response received")
#     print("Response length:", len(output_text))

#     if not output_text:
#         raise RuntimeError(
#             "Gemini returned an empty response"
#         )

#     try:

#         roadmap = CareerRoadmapOutput.model_validate_json(
#             output_text
#         )

#     except Exception as e:

#         print("❌ Gemini JSON validation failed")
#         print(output_text)

#         raise RuntimeError(
#             f"Gemini returned invalid roadmap JSON: {str(e)}"
#         )

#     print("✅ Roadmap JSON validated successfully")

#     return roadmap.model_dump()




def generate_career_roadmap(data: CareerRoadmapInput):

    prompt = f"""
You are an AI Career Mentor integrated into an AI-based Skill Wastage
Detection and Career Guidance System.

Create a practical, personalized career roadmap based on the user's
EXISTING SKILL ANALYSIS.

USER PROFILE / ANALYSIS:

Target Recommended Role:
{data.target_role}

Current Skills:
{", ".join(data.current_skills) if data.current_skills else "Not available"}

Missing Skills Identified by Skill Analysis:
{", ".join(data.missing_skills) if data.missing_skills else "None identified"}

Unused / Underutilized Skills:
{", ".join(data.unused_skills) if data.unused_skills else "None identified"}

Job-Fit Score:
{data.job_fit_score}%

Skill Wastage Score:
{data.skill_wastage_score}%

Experience Level:
{data.experience_level}

Career Goal:
{data.career_goal}

Learning Time:
{data.learning_time.hours_per_day} hours/day,
{data.learning_time.days_per_week} days/week

Deadline:
{data.deadline if data.deadline else "No deadline"}

Preferences:
{
    ", ".join(data.learning_preferences)
    if data.learning_preferences
    else "No specific preference"
}


IMPORTANT PURPOSE:

This roadmap is NOT a generic career roadmap.

It is the next step after the system's Skill Analysis Engine.

The Skill Analysis Engine has already identified:
- skills the user currently possesses,
- missing skills,
- unused or underutilized skills,
- job-fit score,
- skill-wastage score,
- and the recommended career role.

Your task is to convert these analysis results into an
ACTIONABLE LEARNING ROADMAP.


INSTRUCTIONS:

1. Focus primarily on the identified missing skills.

2. Use the unused or underutilized skills to suggest ways the user
   can apply them in projects or the target role.

3. Do NOT recommend beginner-level learning for skills the user
   already possesses.

4. If an existing skill requires advanced knowledge for the target
   role, recommend only the relevant advanced topics.

5. Prioritize skills according to their importance for the
   recommended target role.

6. Mark skill gaps as HIGH, MEDIUM, or LOW priority.

7. Create 3-5 logical learning phases.

8. Order the phases from foundational missing skills to
   practical job-ready skills.

9. Give one practical project for each major phase.

10. Projects should combine the user's existing skills with the
    missing skills wherever possible.

11. Give measurable milestones for every phase.

12. Briefly explain why each phase is needed for the target role.

13. Adapt the roadmap to the user's available learning time.

14. Keep the roadmap realistic for the user's experience level.

15. Make the roadmap job-oriented and actionable.

16. Give a realistic total duration.

17. Keep descriptions concise.

18. Do not repeat the user's existing skills as beginner topics
    unless they are specifically required at an advanced level.


PERSONALIZATION RULE:

The roadmap must clearly address the user's identified skill gaps.

For example, if the user already knows Python and SQL but is missing
Node.js and REST APIs for a Full Stack Developer role, do NOT create
a roadmap that starts with "Learn Python and SQL".

Instead, focus on Node.js, REST APIs, backend development, integration,
projects, portfolio preparation, and interview readiness.


IMPORTANT:

- Be personalized, not generic.
- Use the provided Skill Analysis results as the primary source.
- Do not invent missing skills that contradict the analysis.
- Avoid unnecessary explanations.
- Keep each phase concise.
- Return ONLY valid JSON matching the provided schema.
"""

    current_skills = data.current_skills[:10]
    missing_skills = data.missing_skills[:3]
    unused_skills = data.unused_skills[:3]

    prompt = f"""
Generate a concise career roadmap in JSON using the user's current Skill Analysis.

Target role: {data.target_role}
Current skills: {", ".join(current_skills) if current_skills else "Not available"}
Missing skills: {", ".join(missing_skills) if missing_skills else "None"}
Unused skills: {", ".join(unused_skills) if unused_skills else "None"}
Job fit score: {data.job_fit_score}%
Skill wastage score: {data.skill_wastage_score}%

Create exactly 3 phases.
Each phase must include: phase_id, title, duration_weeks, skills, topics, project, milestone, why_this_phase.
Use only role-specific content for {data.target_role}.
Keep every field short.
Use at most 3 skill_gaps.
Use at most 3 next_steps.
Return JSON only matching the provided schema.
"""

    print("🤖 Sending roadmap request to Gemini...")
    print("🎯 Target role:", data.target_role)
    print("📚 Missing skills:", data.missing_skills)
    print("⚠️ Unused skills:", data.unused_skills)
    print("📊 Job fit score:", data.job_fit_score)
    print("📉 Skill wastage score:", data.skill_wastage_score)

    try:

        interaction = client.interactions.create(
            model=GEMINI_MODEL,
            input=prompt,

            generation_config={
                "thinking_level": "low"
            },

            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": CareerRoadmapOutput.model_json_schema(),
            },
        )

    except Exception as e:

        print("❌ Gemini API request failed:")
        print(repr(e))

        raise RuntimeError(
            f"Gemini API request failed: {str(e)}"
        )

    print("📡 Gemini interaction status:", interaction.status)

    if interaction.status != "completed":
        raise RuntimeError(
            f"Gemini interaction failed with status: "
            f"{interaction.status}"
        )

    output_text = interaction.output_text

    print("✅ Gemini response received")
    print("Response length:", len(output_text))

    if not output_text:
        raise RuntimeError(
            "Gemini returned an empty response"
        )

    try:

        roadmap = CareerRoadmapOutput.model_validate_json(
            output_text
        )

    except Exception as e:

        print("❌ Gemini JSON validation failed")
        print(output_text)

        raise RuntimeError(
            f"Gemini returned invalid roadmap JSON: {str(e)}"
        )

    print("✅ Roadmap JSON validated successfully")

    roadmap_data = roadmap.model_dump()
    roadmap_data["skill_gaps"] = roadmap_data.get("skill_gaps", [])[:3]
    roadmap_data["phases"] = roadmap_data.get("phases", [])[:3]
    roadmap_data["next_steps"] = roadmap_data.get("next_steps", [])[:3]

    return roadmap_data




def customize_career_roadmap(
    roadmap: CareerRoadmapOutput,
    modification_request: str,
):

    prompt = f"""
You are an AI Career Mentor.

The user already has a personalized career roadmap.

The user wants to modify it.

EXISTING ROADMAP:

{roadmap.model_dump_json(indent=2)}


USER'S MODIFICATION REQUEST:

{modification_request}


YOUR TASK:

Modify the existing roadmap according to the user's request.

IMPORTANT RULES:

1. Preserve the target role unless the user explicitly asks to change it.

2. Preserve the career goal unless the user explicitly asks to change it.

3. Keep the roadmap personalized.

4. Do not remove useful skills without a good reason.

5. If the user says they already know a skill, reduce or remove unnecessary
   beginner-level content related to that skill.

6. If the user asks for more projects, add practical projects that match
   their target role and current level.

7. If the user asks to skip something, actually remove or reduce that
   content from the roadmap.

8. If the user asks to change the learning pace, adjust phase durations
   accordingly.

9. Keep the roadmap logically ordered.

10. Update skill gaps, phases, projects, milestones, summary,
    personalization, and next steps whenever necessary.

11. Do not blindly follow a request if it would make the roadmap
    unrealistic. Keep the result practical.

12. Keep the same roadmap_id.

Return ONLY valid JSON matching the provided schema.
"""

    print("🤖 Sending roadmap customization request to Gemini...")

    try:

        interaction = client.interactions.create(
            model=GEMINI_MODEL,
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": CareerRoadmapOutput.model_json_schema(),
            },
        )

    except Exception as e:

        print("❌ Gemini customization request failed:")
        print(repr(e))

        raise RuntimeError(
            f"Gemini customization request failed: {str(e)}"
        )


    if interaction.status != "completed":

        raise RuntimeError(
            f"Gemini customization failed with status: "
            f"{interaction.status}"
        )


    try:

        updated_roadmap = CareerRoadmapOutput.model_validate_json(
            interaction.output_text
        )

    except Exception as e:

        print("❌ Customized roadmap JSON validation failed")
        print(interaction.output_text)

        raise RuntimeError(
            f"Invalid customized roadmap JSON: {str(e)}"
        )


    # Application controls these fields.
    updated_roadmap = updated_roadmap.model_copy(
        update={
            "roadmap_id": roadmap.roadmap_id,
            "target_role": roadmap.target_role,
            "career_goal": roadmap.career_goal,
        }
    )

    return updated_roadmap.model_dump()
