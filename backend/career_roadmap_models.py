from datetime import date
from typing import List, Optional, Literal

from pydantic import BaseModel, Field


class LearningTime(BaseModel):
    hours_per_day: int = Field(ge=1, le=12)
    days_per_week: int = Field(ge=1, le=7)


# class CareerRoadmapInput(BaseModel):

#     firebase_uid: str

#     target_role: str = Field(min_length=2, max_length=100)

#     current_skills: List[str] = Field(
#         min_length=1,
#         description="Skills the user already has"
#     )

#     experience_level: Literal[
#         "Beginner",
#         "Intermediate",
#         "Advanced"
#     ]

#     career_goal: Literal[
#         "Internship",
#         "Job",
#         "Career Switch",
#         "Interview Preparation"
#     ]

#     learning_time: LearningTime

#     deadline: Optional[date] = None

#     learning_preferences: List[str] = Field(
#         default_factory=list
#     )



class CareerRoadmapInput(BaseModel):

    firebase_uid: str

    target_role: str = Field(
        min_length=2,
        max_length=100
    )

    current_skills: List[str] = Field(
        default_factory=list,
        description="Skills extracted from the user's existing analysis"
    )

    missing_skills: List[str] = Field(
        default_factory=list,
        description="Skills identified as missing by skill analysis"
    )

    unused_skills: List[str] = Field(
        default_factory=list,
        description="Skills identified as unused or underutilized"
    )

    job_fit_score: float = 0

    skill_wastage_score: float = 0

    experience_level: Literal[
        "Beginner",
        "Intermediate",
        "Advanced"
    ] = "Beginner"

    career_goal: Literal[
        "Internship",
        "Job",
        "Career Switch",
        "Interview Preparation"
    ] = "Job"

    learning_time: LearningTime = Field(
        default_factory=lambda: LearningTime(
            hours_per_day=2,
            days_per_week=5
        )
    )

    deadline: Optional[date] = None

    learning_preferences: List[str] = Field(
        default_factory=list
    )


class SkillGap(BaseModel):
    skill: str
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    reason: str


class Project(BaseModel):
    title: str
    description: str


class RoadmapPhase(BaseModel):
    phase_id: str
    title: str
    duration_weeks: int = Field(ge=1)
    skills: List[str]
    topics: List[str]
    project: Project
    milestone: str
    why_this_phase: str


class Personalization(BaseModel):
    current_level: str
    available_hours_per_week: int
    focus: str


class CareerRoadmapOutput(BaseModel):
    roadmap_id: str
    target_role: str
    career_goal: str
    estimated_duration_weeks: int = Field(ge=1)

    summary: str

    personalization: Personalization

    skill_gaps: List[SkillGap]

    phases: List[RoadmapPhase]

    final_goal: str

    next_steps: List[str]

class CareerRoadmapCustomizeInput(BaseModel):
    roadmap: CareerRoadmapOutput

    modification_request: str = Field(
        min_length=3,
        max_length=2000
    )