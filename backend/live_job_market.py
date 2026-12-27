"""
Live job-market demand helpers.

This module uses public/API-backed job search sources when available and keeps
the local CSV dataset as a safe fallback. The app should never fail only
because a live job API is slow, blocked, or missing credentials.
"""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from job_market import build_job_portal_links, job_market


DEFAULT_TIMEOUT = float(os.getenv("LIVE_MARKET_TIMEOUT", "4"))
MAX_JOBS_PER_PROVIDER = 12


def _fetch_json(url: str, headers: dict | None = None, timeout: float = DEFAULT_TIMEOUT):
    request = Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "SkillNirvaAI/1.0",
            **(headers or {}),
        },
    )
    with urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8", errors="replace"))


def _clean_job(item: dict, source: str) -> dict:
    return {
        "source": source,
        "title": item.get("title") or item.get("job_title") or item.get("position") or "",
        "company": item.get("company_name") or item.get("company") or item.get("employer_name") or "",
        "location": item.get("candidate_required_location") or item.get("location") or item.get("job_city") or "",
        "url": item.get("url") or item.get("job_apply_link") or item.get("job_url") or "",
    }


def _dedupe_jobs(jobs: list[dict]) -> list[dict]:
    seen = set()
    unique = []
    for job in jobs:
        key = (
            str(job.get("title", "")).lower().strip(),
            str(job.get("company", "")).lower().strip(),
            str(job.get("url", "")).lower().strip(),
        )
        if key in seen or not key[0]:
            continue
        seen.add(key)
        unique.append(job)
    return unique


def _search_remotive(role: str) -> list[dict]:
    query = urlencode({"search": role})
    data = _fetch_json(f"https://remotive.com/api/remote-jobs?{query}")
    jobs = data.get("jobs") or []
    return [_clean_job(job, "Remotive") for job in jobs[:MAX_JOBS_PER_PROVIDER]]


def _search_adzuna(role: str, location: str) -> list[dict]:
    app_id = os.getenv("ADZUNA_APP_ID")
    app_key = os.getenv("ADZUNA_APP_KEY")
    if not app_id or not app_key:
        return []

    country = os.getenv("ADZUNA_COUNTRY", "in")
    query = urlencode({
        "app_id": app_id,
        "app_key": app_key,
        "what": role,
        "where": location,
        "results_per_page": MAX_JOBS_PER_PROVIDER,
        "content-type": "application/json",
    })
    data = _fetch_json(f"https://api.adzuna.com/v1/api/jobs/{country}/search/1?{query}")
    jobs = []
    for item in data.get("results") or []:
        jobs.append({
            "source": "Adzuna",
            "title": item.get("title", ""),
            "company": (item.get("company") or {}).get("display_name", ""),
            "location": (item.get("location") or {}).get("display_name", ""),
            "url": item.get("redirect_url", ""),
        })
    return jobs


def _search_jsearch(role: str, location: str) -> list[dict]:
    api_key = os.getenv("RAPIDAPI_KEY") or os.getenv("JSEARCH_API_KEY")
    if not api_key:
        return []

    query = urlencode({
        "query": f"{role} in {location}",
        "page": "1",
        "num_pages": "1",
    })
    headers = {
        "X-RapidAPI-Key": api_key,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    }
    data = _fetch_json(f"https://jsearch.p.rapidapi.com/search?{query}", headers=headers)
    return [_clean_job(job, "JSearch") for job in (data.get("data") or [])[:MAX_JOBS_PER_PROVIDER]]


def search_live_jobs_for_role(role: str, location: str = "India") -> dict:
    """Return live job demand for one role, with provider errors isolated."""
    role = (role or "").strip()
    if not role:
        return {"role": role, "live_job_count": 0, "jobs": [], "providers": [], "errors": []}

    providers = [
        ("Adzuna", lambda: _search_adzuna(role, location)),
        ("JSearch", lambda: _search_jsearch(role, location)),
        ("Remotive", lambda: _search_remotive(role)),
    ]
    jobs = []
    used_providers = []
    errors = []

    for name, search in providers:
        try:
            provider_jobs = search()
            if provider_jobs:
                used_providers.append(name)
                jobs.extend(provider_jobs)
        except Exception as exc:
            errors.append(f"{name}: {type(exc).__name__}")

    jobs = _dedupe_jobs(jobs)
    return {
        "role": role,
        "live_job_count": len(jobs),
        "jobs": jobs[:20],
        "providers": used_providers,
        "errors": errors,
        "job_portal_links": build_job_portal_links(role, location),
    }


def get_live_market_insights(roles: list[str], location: str = "India") -> dict:
    """Build dashboard-ready market insights from live sources with dataset fallback."""
    roles = [role for role in dict.fromkeys(role.strip() for role in roles if role and role.strip())]
    checked_at = datetime.now(timezone.utc).isoformat()
    live_rows = [search_live_jobs_for_role(role, location) for role in roles[:5]]
    live_available = any(row["live_job_count"] > 0 for row in live_rows)

    if live_available:
        top_roles = sorted(
            [
                {
                    "role": row["role"],
                    "demand": row["live_job_count"],
                    "source": "Live job APIs",
                    "providers": row["providers"],
                    "jobs": row["jobs"],
                    "job_portal_links": row["job_portal_links"],
                }
                for row in live_rows
            ],
            key=lambda row: row["demand"],
            reverse=True,
        )
        providers = sorted({provider for row in live_rows for provider in row["providers"]})
        return {
            "source": "live",
            "source_label": "Live market based",
            "checked_at": checked_at,
            "location": location,
            "providers": providers,
            "top_roles": top_roles,
            "records_used": sum(row["demand"] for row in top_roles),
            "roles_analyzed": len(top_roles),
            "message": "Live demand is based on current job results from available job APIs.",
        }

    fallback_roles = []
    for role in roles[:5]:
        stats = job_market.get_role_stats(role)
        fallback_roles.append({
            "role": role,
            "demand": stats.get("job_count", 0),
            "source": "Local dataset fallback",
            "job_portal_links": build_job_portal_links(role, location),
        })

    return {
        "source": "dataset_fallback",
        "source_label": "Dataset fallback",
        "checked_at": checked_at,
        "location": location,
        "providers": [],
        "top_roles": sorted(fallback_roles, key=lambda row: row["demand"], reverse=True),
        "records_used": sum(row["demand"] for row in fallback_roles),
        "roles_analyzed": len(fallback_roles),
        "message": "Live APIs were unavailable, so SkillNirva used the local job-market dataset.",
    }
