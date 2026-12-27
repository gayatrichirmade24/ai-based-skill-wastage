from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

from database import (
    career_roadmap_collection,
    chat_history_collection,
    result_collection,
    users_collection,
)
from gemini_service import generate_career_chat_response


router = APIRouter(prefix="/api/chat", tags=["AI Career Assistant"])


class ChatRequest(BaseModel):
    message: str
    conversation_id: str | None = None


def get_authenticated_uid(x_firebase_uid: str | None):
    if not x_firebase_uid:
        raise HTTPException(status_code=401, detail="Missing authenticated user.")
    return x_firebase_uid


def compact_recommended_roles(recommended_jobs):
    roles = []
    for job in recommended_jobs or []:
        if isinstance(job, dict):
            role = job.get("role") or job.get("title") or job.get("job_title")
            if role:
                roles.append({
                    "role": role,
                    "match_percent": job.get("match_percent") or job.get("match"),
                    "missing_skills": job.get("missing_skills") or job.get("missingSkills") or [],
                })
        elif isinstance(job, str):
            roles.append({"role": job})
    return roles[:5]


def compact_roadmap(roadmap):
    if not isinstance(roadmap, dict):
        return None

    weekly_plan = roadmap.get("weekly_plan") or []
    phases = roadmap.get("phases") or []

    return {
        "target_role": roadmap.get("target_role"),
        "duration": roadmap.get("duration") or roadmap.get("total_duration"),
        "summary": roadmap.get("summary"),
        "priority_skills": roadmap.get("priority_skills", [])[:8],
        "phases": [
            {
                "name": phase.get("name"),
                "goal": phase.get("goal"),
                "weeks": phase.get("weeks"),
            }
            for phase in phases[:5]
            if isinstance(phase, dict)
        ],
        "next_steps": [
            {
                "focus": step.get("focus"),
                "action": step.get("action"),
                "priority": step.get("priority"),
            }
            for step in weekly_plan[:4]
            if isinstance(step, dict)
        ],
    }


def build_user_context(firebase_uid: str):
    profile = users_collection.find_one({"firebase_uid": firebase_uid}) or {}
    result = result_collection.find_one(
        {"firebase_uid": firebase_uid},
        sort=[("_id", -1)],
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="No skill analysis found. Please upload and analyze your resume first.",
        )

    roadmap = career_roadmap_collection.find_one(
        {"firebase_uid": firebase_uid},
        sort=[("_id", -1)],
    )

    return {
        "profile": {
            "name": profile.get("name"),
        },
        "analysis": {
            "current_role": result.get("current_role"),
            "resume_skills": result.get("resume_skills", []),
            "matched_skills": result.get("matched_skills", []),
            "missing_skills": result.get("missing_skills", []),
            "unused_skills": result.get("unused_skills", []),
            "skill_wastage_score": result.get("skill_wastage_score"),
            "job_fit_score": result.get("job_fit_score"),
            "confidence_level": result.get("confidence_level"),
            "recommended_roles": compact_recommended_roles(result.get("recommended_jobs", [])),
            "recommendations": result.get("recommendations", [])[:6],
            "career_roadmap": compact_roadmap(
                result.get("career_roadmap") or (roadmap or {}).get("roadmap")
            ),
        },
    }


def recent_messages(firebase_uid: str, conversation_id: str):
    messages = chat_history_collection.find_many(
        {
            "user_id": firebase_uid,
            "conversation_id": conversation_id,
        },
        sort=[("timestamp", -1)],
        limit=6,
    )
    return [
        {
            "role": item.get("role"),
            "message": item.get("message"),
        }
        for item in reversed(messages)
    ]


@router.post("")
def chat(data: ChatRequest, x_firebase_uid: str | None = Header(default=None)):
    firebase_uid = get_authenticated_uid(x_firebase_uid)
    message = data.message.strip()

    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    conversation_id = data.conversation_id or str(uuid4())
    context = build_user_context(firebase_uid)
    history = recent_messages(firebase_uid, conversation_id)
    timestamp = datetime.now(timezone.utc)

    chat_history_collection.insert_one({
        "user_id": firebase_uid,
        "conversation_id": conversation_id,
        "role": "user",
        "message": message,
        "timestamp": timestamp,
    })

    try:
        reply = generate_career_chat_response(
            user_context=context,
            recent_history=history,
            question=message,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"AI Career Assistant failed: {str(exc)}",
        ) from exc

    chat_history_collection.insert_one({
        "user_id": firebase_uid,
        "conversation_id": conversation_id,
        "role": "assistant",
        "message": reply,
        "timestamp": datetime.now(timezone.utc),
    })

    return {
        "conversation_id": conversation_id,
        "reply": reply,
    }
