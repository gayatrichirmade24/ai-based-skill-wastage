"""Transparent, resume-aware mock interview endpoints.

Questions are selected locally so the module works without an external AI key.  The
structure is intentionally compatible with replacing the question/evaluation helpers
with an LLM provider later.
"""
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, HTTPException

from ai_logic import JOB_ROLES, extract_skills
from database import interview_collection
from gemini_service import GeminiError, generate_json, is_configured
from models import InterviewAnswerRequest, InterviewFinishRequest, InterviewStartRequest

router = APIRouter(prefix="/interviews")

ROLE_QUESTIONS = {
    "Frontend Developer": [
        "Tell me about a user interface you built. What problem did it solve and how did you measure success?",
        "How would you improve the performance of a React page that feels slow?",
        "Describe how you make an accessible, responsive component.",
    ],
    "Backend Developer": [
        "Walk me through the design of an API you have built, including validation and error handling.",
        "How would you investigate a slow database-backed endpoint?",
        "Describe a trade-off you made when designing data storage for a project.",
    ],
    "Data Scientist": [
        "Describe a data project from problem definition through evaluation of the final model.",
        "How do you check data quality before training a model?",
        "How would you explain precision and recall to a non-technical stakeholder?",
    ],
    "default": [
        "Please introduce yourself and connect your experience to this role.",
        "Describe a challenging project. What was your approach and outcome?",
        "Tell me about a time you learned a new skill to solve a problem.",
    ],
}


def question_set(role: str, skills: list[str], resume_text: str, job_description: str, count: int) -> list[str]:
    base = list(ROLE_QUESTIONS.get(role, ROLE_QUESTIONS["default"]))
    role_skills = JOB_ROLES.get(role, [])
    all_skills = sorted(set(skills) | set(extract_skills(resume_text)))
    relevant = [skill for skill in all_skills if skill.lower() in role_skills]
    if relevant:
        base.insert(1, f"Your resume mentions {relevant[0]}. Explain a project where you used it and the result.")
    if job_description.strip():
        requirement_skills = extract_skills(job_description)
        target = requirement_skills[0] if requirement_skills else "the responsibilities in the job description"
        base.insert(2, f"This job description highlights {target}. How does your experience prepare you for it?")
    base.append("What questions would you ask us about this role, team, or success measures?")
    return base[:max(3, min(count, 8))]


def gemini_questions(role: str, experience_level: str, skills: list[str], resume_text: str, job_description: str, count: int, interview_type: str = "Mixed", difficulty: str = "Medium", target_company: str = "") -> list[str]:
    schema = {
        "type": "object", "properties": {"questions": {"type": "array", "items": {"type": "string"}, "minItems": count, "maxItems": count}},
        "required": ["questions"]
    }
    prompt = f"""You are an expert, fair mock interviewer. Create exactly {count} open-ended interview questions.
Target role: {role}
Target company: {target_company or "Not specified"}
Experience level: {experience_level}
Interview type: {interview_type}
Difficulty: {difficulty}
Candidate skills: {', '.join(skills) or 'Not provided'}
Resume text: {resume_text[:12000] or 'Not provided'}
Job description: {job_description[:12000] or 'Not provided'}
Ask role-specific questions based on the candidate's evidence. Include technical and behavioural questions. Do not ask discriminatory, medical, personal, or salary questions. Return only JSON matching the schema."""
    result = generate_json(prompt, schema)
    questions = [item.strip() for item in result.get("questions", []) if isinstance(item, str) and item.strip()]
    if len(questions) != count:
        raise GeminiError("Gemini returned an incomplete question set. Please try again.")
    return questions


def evaluate(answer: str, question: str) -> dict:
    words = [word.strip(".,!?;:()[]{}\"").lower() for word in answer.split() if word.strip()]
    word_count = len(words)
    lower = answer.lower()
    question_terms = {word.strip(".,!?;:").lower() for word in question.split() if len(word) > 4}
    relevance = min(100, round(35 + min(35, len(question_terms & set(words)) * 10) + min(30, word_count / 4)))
    structure = min(100, 35 + sum(token in lower for token in ["situation", "task", "action", "result", "because", "therefore"]) * 11)
    clarity = min(100, 35 + min(40, word_count / 3) + (10 if any(char in answer for char in ".,!?") else 0))
    technical = min(100, 30 + sum(token in lower for token in ["api", "database", "model", "test", "metric", "algorithm", "performance", "security", "react", "python", "sql"]) * 12)
    communication = clarity
    confidence = min(100, round(45 + min(40, word_count / 3) + (10 if any(token in lower for token in ["I built", "I implemented", "I solved", "I decided"]) else 0)))
    problem_solving = min(100, 35 + sum(token in lower for token in ["approach", "trade-off", "debug", "solution", "reason", "because", "result"]) * 9)
    scores = {"technical": technical, "communication": communication, "relevance": relevance, "confidence": confidence, "clarity": round(clarity), "problem_solving": problem_solving}
    overall = round(sum(scores.values()) / len(scores))
    tips = []
    if word_count < 45:
        tips.append("Add more detail: state the context, your specific action, and the outcome.")
    if structure < 60:
        tips.append("Use a STAR structure: Situation, Task, Action, Result.")
    if technical < 55:
        tips.append("Name the tools, decisions, trade-offs, or metrics that support your answer.")
    if not tips:
        tips.append("Strong answer. Make it even more memorable with one measurable result.")
    return {"scores": scores, "overall": overall, "tips": tips[:2], "word_count": word_count}


def follow_up_question(question: str, answer: str, score: int = 70) -> str:
    """Create an adaptive follow-up without requiring an API key."""
    lower = answer.lower()
    if score >= 85:
        if any(token in lower for token in ["performance", "slow", "latency", "scale"]):
            return "You handled the performance trade-off well. Now assume the traffic increases tenfold. What would you change first, and why?"
        return "Good answer. What edge case or trade-off could make your approach fail, and how would you handle it?"
    if score < 70:
        if any(token in lower for token in ["team", "stakeholder", "client", "manager"]):
            return "Can you walk me through one specific situation, what you personally did, and what happened as a result?"
        return "Let's make that more concrete. Can you give one specific example and explain the steps you personally took?"
    if any(token in lower for token in ["problem", "challenge", "issue", "bug", "error"]):
        return "What was the most difficult part of that problem, and how did you verify that your solution worked?"
    return "Can you give one specific example, including your individual contribution and a measurable outcome?"


def gemini_follow_up(question: str, answer: str, role: str, score: int = 70) -> str:
    schema = {"type": "object", "properties": {"question": {"type": "string"}}, "required": ["question"]}
    prompt = f"""Act as a {role} interviewer. Write one concise, challenging but supportive follow-up question.
    Original question: {question}
    Candidate answer: {answer}
    The previous answer scored {score}/100. If the score is below 70, ask a clarifying/scaffolding follow-up. If it is 85 or higher, ask a deeper trade-off or edge-case question. Otherwise probe one missing detail. Do not repeat the original question. Return only JSON."""
    result = generate_json(prompt, schema)
    follow_up = result.get("question", "").strip()
    if not follow_up:
        raise GeminiError("Gemini did not generate a follow-up question.")
    return follow_up


def gemini_evaluate(question: str, answer: str, role: str, interview_type: str = "Mixed", difficulty: str = "Medium", target_company: str = "") -> dict:
    schema = {
        "type": "object",
        "properties": {
            "scores": {"type": "object", "properties": {key: {"type": "integer", "minimum": 0, "maximum": 100} for key in ["technical", "communication", "relevance", "confidence", "clarity", "problem_solving"]}, "required": ["technical", "communication", "relevance", "confidence", "clarity", "problem_solving"]},
            "tips": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 3},
        }, "required": ["scores", "tips"]
    }
    prompt = f"""Evaluate this mock-interview answer for a {role} role. Target company context: {target_company or "Not specified"}. Interview type: {interview_type}. Difficulty: {difficulty}. Be constructive and evidence-based.
Question: {question}
Answer: {answer}
Score technical knowledge, communication, relevance, confidence, clarity, and problem-solving from 0-100. Treat confidence only as an observable answer-delivery proxy such as decisiveness, specificity, and ownership; do not infer emotion, personality, health, or other sensitive traits. Give one to three practical improvement tips. Return only JSON."""
    result = generate_json(prompt, schema)
    scores = result["scores"]
    return {"scores": scores, "overall": round(sum(scores.values()) / len(scores)), "tips": result["tips"], "word_count": len(answer.split())}


@router.post("/start")
def start_interview(data: InterviewStartRequest):
    try:
        ai_enabled = is_configured()
        questions = gemini_questions(data.role, data.experience_level, data.skills, data.resume_text, data.job_description, data.question_count, data.interview_type, data.difficulty, data.target_company) if ai_enabled else question_set(data.role, data.skills, data.resume_text, data.job_description, data.question_count)
    except GeminiError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    interview = {
        "_id": str(uuid4()), "firebase_uid": data.firebase_uid, "role": data.role,
        "experience_level": data.experience_level, "interview_type": data.interview_type, "difficulty": data.difficulty, "target_company": data.target_company, "skills": data.skills,
        "resume_text": data.resume_text, "job_description": data.job_description,
        "questions": questions, "question_types": ["main"] * len(questions),
        "counter_questions_remaining": 2, "ai_enabled": ai_enabled, "answers": [], "current_index": 0,
        "status": "in_progress", "created_at": datetime.now(timezone.utc),
    }
    inserted = interview_collection.insert_one(interview)
    return {"interview_id": str(inserted.inserted_id), "question": questions[0], "total_questions": len(questions) + 2, "ai_mode": "Gemini" if ai_enabled else "Local fallback (add GEMINI_API_KEY to enable Gemini)"}


@router.post("/{interview_id}/answer")
def submit_answer(interview_id: str, data: InterviewAnswerRequest):
    interview = interview_collection.find_one({"_id": interview_id})
    if not interview or interview.get("status") != "in_progress":
        raise HTTPException(status_code=404, detail="Active interview not found.")
    index = interview["current_index"]
    try:
        feedback = gemini_evaluate(interview["questions"][index], data.answer.strip(), interview["role"], interview.get("interview_type", "Mixed"), interview.get("difficulty", "Medium"), interview.get("target_company", "")) if interview.get("ai_enabled") else evaluate(data.answer.strip(), interview["questions"][index])
    except GeminiError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    question_type = interview.get("question_types", ["main"] * len(interview["questions"]))[index]
    interview["answers"].append({"question": interview["questions"][index], "answer": data.answer.strip(), "feedback": feedback, "type": question_type})
    interview["current_index"] += 1
    # Adaptive follow-up: strong answers get a deeper probe, weaker answers get clarification.
    if question_type == "main" and interview.get("counter_questions_remaining", 0) > 0:
        next_index = interview["current_index"]
        score = int(feedback.get("overall", 70))
        try:
            counter = gemini_follow_up(interview["questions"][index], data.answer.strip(), interview["role"], score) if interview.get("ai_enabled") else follow_up_question(interview["questions"][index], data.answer.strip(), score)
        except GeminiError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        interview["questions"].insert(next_index, counter)
        interview["question_types"].insert(next_index, "counter")
        interview["counter_questions_remaining"] -= 1
    finished = interview["current_index"] >= len(interview["questions"])
    if finished:
        interview["status"] = "ready_to_finish"
    interview_collection.replace_one({"_id": interview_id}, interview)
    return {"feedback": feedback, "is_complete": finished, "next_question": None if finished else interview["questions"][interview["current_index"]], "total_questions": len(interview["questions"])}


@router.post("/{interview_id}/finish")
def finish_interview(interview_id: str, data: InterviewFinishRequest):
    interview = interview_collection.find_one({"_id": interview_id})
    if not interview or interview.get("firebase_uid") != data.firebase_uid:
        raise HTTPException(status_code=404, detail="Interview not found.")
    answers = interview.get("answers", [])
    if not answers:
        raise HTTPException(status_code=400, detail="Submit at least one answer before finishing.")
    dimensions = ["technical", "communication", "relevance", "confidence", "clarity", "problem_solving"]
    scores = {key: round(sum(item["feedback"]["scores"][key] for item in answers) / len(answers)) for key in dimensions}
    overall = round(sum(scores.values()) / len(scores))
    strengths = [key.replace("_", " ").title() for key, value in scores.items() if value >= 65]
    improvements = [key.replace("_", " ").title() for key, value in scores.items() if value < 65]
    recommended_topics = []
    if scores.get("technical", 100) < 65:
        recommended_topics.extend(["Core technical concepts", f"{interview['role']} fundamentals"])
    if scores.get("problem_solving", 100) < 65:
        recommended_topics.append("Problem-solving and trade-offs")
    if scores.get("communication", 100) < 65 or scores.get("clarity", 100) < 65:
        recommended_topics.append("Structured communication and STAR answers")
    if scores.get("relevance", 100) < 65:
        recommended_topics.append("Answering the exact question with evidence")
    report = {"overall_score": overall, "scores": scores, "strengths": strengths or ["Interview participation"], "improvement_areas": improvements or ["Continue practising concise examples"], "recommended_topics": list(dict.fromkeys(recommended_topics)) or ["Role-specific interview practice"], "answered": len(answers), "role": interview["role"], "interview_type": interview.get("interview_type", "Mixed"), "difficulty": interview.get("difficulty", "Medium"), "target_company": interview.get("target_company", ""), "answers": answers}
    interview["status"] = "completed"; interview["report"] = report; interview["completed_at"] = datetime.now(timezone.utc)
    interview_collection.replace_one({"_id": interview_id}, interview)
    return report


@router.get("/history/{firebase_uid}")
def interview_history(firebase_uid: str):
    items = interview_collection.find_many({"firebase_uid": firebase_uid}, sort=[("created_at", -1)], limit=20)
    completed = [item.get("report") | {"interview_id": str(item.get("_id")), "completed_at": item.get("completed_at")} for item in items if item.get("status") == "completed" and item.get("report")]
    return {"interviews": completed}
