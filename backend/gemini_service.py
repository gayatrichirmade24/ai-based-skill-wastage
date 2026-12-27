import json
import os
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dotenv import load_dotenv


# Always load backend/.env regardless of where the server is started from
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# TEST — temporarily keep these lines
print("ENV FILE:", BASE_DIR / ".env")
print("GEMINI KEY LOADED:", bool(os.getenv("GEMINI_API_KEY")))
print("GEMINI MODEL:", os.getenv("GEMINI_MODEL"))


class GeminiError(Exception):
    pass


def is_configured() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def generate_json(prompt: str, schema: dict) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise GeminiError(
            "GEMINI_API_KEY is not configured on the backend."
        )

    model = os.getenv(
        "GEMINI_MODEL",
        "gemini-3.5-flash-lite"
    )

    endpoint = (
        f"https://generativelanguage.googleapis.com/"
        f"v1beta/models/{model}:generateContent"
    )

    body = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": prompt}
                ],
            }
        ],
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": schema,
        },
    }

    request = Request(
        endpoint,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=45) as response:
            payload = json.loads(
                response.read().decode("utf-8")
            )

        text = payload["candidates"][0]["content"]["parts"][0]["text"]

        return json.loads(text)

    except HTTPError as exc:
        detail = exc.read().decode(
            "utf-8",
            errors="replace"
        )[:500]

        raise GeminiError(
            f"Gemini request failed ({exc.code}): {detail}"
        ) from exc

    except (
        URLError,
        KeyError,
        IndexError,
        json.JSONDecodeError,
    ) as exc:
        raise GeminiError(
            "Gemini did not return a valid structured response. "
            "Please try again."
        ) from exc


def generate_career_chat_response(
    user_context: dict,
    recent_history: list[dict],
    question: str,
) -> str:
    schema = {
        "type": "object",
        "properties": {
            "reply": {
                "type": "string",
                "description": "Short, clear career guidance for the student.",
            }
        },
        "required": ["reply"],
    }

    prompt = f"""
You are SkillNirva AI, a career assistant inside a skill wastage analysis website.
Answer in simple student-friendly language.
Use only the user's profile, latest analysis, roadmap, and chat history below.
Do not invent scores or skills that are not present.
Keep the answer under 120 words.
Give practical next steps when useful.

User context:
{json.dumps(user_context, default=str)}

Recent chat:
{json.dumps(recent_history, default=str)}

Student question:
{question}

Return JSON only with this shape:
{{"reply": "your answer"}}
"""

    response = generate_json(prompt, schema)
    reply = str(response.get("reply", "")).strip()

    if not reply:
        raise GeminiError("Gemini returned an empty chat response.")

    return reply
