"""
Job Market Intelligence
======================
Loads and queries the real LinkedIn + ONET datasets to provide
live job market data: demand counts, salaries, and hot skills.
"""

import csv
import os
import re
from collections import Counter, defaultdict
from urllib.parse import quote_plus

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
LINKEDIN_DIR = os.path.join(BASE_DIR, "datasets", "linkedin")
ONET_DIR = os.path.join(BASE_DIR, "datasets", "onet")


def build_job_portal_links(role, location="India"):
    """Build live job-search links for the recommended role."""
    query = quote_plus(f"{role} {location}".strip())
    role_slug = re.sub(r"[^a-z0-9]+", "-", (role or "").lower()).strip("-")
    role_slug = role_slug or "jobs"

    return [
        {
            "portal": "LinkedIn",
            "url": f"https://www.linkedin.com/jobs/search/?keywords={query}",
            "label": "Open LinkedIn jobs",
        },
        {
            "portal": "Naukri",
            "url": f"https://www.naukri.com/{role_slug}-jobs",
            "label": "Open Naukri jobs",
        },
        {
            "portal": "Indeed",
            "url": f"https://in.indeed.com/jobs?q={query}",
            "label": "Open Indeed jobs",
        },
        {
            "portal": "Glassdoor",
            "url": f"https://www.glassdoor.co.in/Job/india-{role_slug}-jobs-SRCH_IL.0,5_IN115.htm",
            "label": "Open Glassdoor jobs",
        },
        {
            "portal": "Google Jobs",
            "url": f"https://www.google.com/search?q={query}+jobs&ibp=htl;jobs",
            "label": "Open Google Jobs",
        },
    ]


class JobMarketData:
    """Lazy-loads and caches LinkedIn + ONET datasets."""

    def __init__(self):
        self._postings = None
        self._skills_map = None
        self._onet_jobs = None
        self._onet_skills = None
        self._loaded = False

    def _ensure_loaded(self):
        if self._loaded:
            return
        self._load_postings()
        self._load_job_skills()
        self._load_onet()
        self._loaded = True

    def _load_postings(self):
        self._postings = []
        path = os.path.join(LINKEDIN_DIR, "job_postings.csv")
        if not os.path.exists(path):
            return
        try:
            with open(path, "r", encoding="utf-8") as f:
                for row in csv.DictReader(f):
                    self._postings.append({
                        "job_id": row.get("job_id", ""),
                        "title": row.get("title", ""),
                        "description": row.get("description", ""),
                        "max_salary": self._float(row.get("max_salary")),
                        "med_salary": self._float(row.get("med_salary")),
                        "min_salary": self._float(row.get("min_salary")),
                        "location": row.get("location", ""),
                        "remote_allowed": row.get("remote_allowed", ""),
                        "formatted_experience_level": row.get("formatted_experience_level", ""),
                    })
        except Exception:
            self._postings = []

    def _load_job_skills(self):
        self._skills_map = defaultdict(list)
        path = os.path.join(LINKEDIN_DIR, "job_skills.csv")
        if not os.path.exists(path):
            return
        try:
            with open(path, "r", encoding="utf-8") as f:
                for row in csv.DictReader(f):
                    job_id = row.get("job_id", "")
                    skill = row.get("skill_abr", "").strip()
                    if job_id and skill:
                        self._skills_map[job_id].append(skill)
        except Exception:
            self._skills_map = defaultdict(list)

    def _load_onet(self):
        self._onet_jobs = {}
        path = os.path.join(ONET_DIR, "occupation_data.csv")
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    for row in csv.DictReader(f):
                        code = row.get("O*NET-SOC Code", "")
                        if code:
                            self._onet_jobs[code] = {
                                "code": code,
                                "title": row.get("Title", ""),
                                "description": row.get("Description", ""),
                            }
            except Exception:
                self._onet_jobs = {}

        self._onet_skills = defaultdict(list)
        path = os.path.join(ONET_DIR, "software_skills.csv")
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    for row in csv.DictReader(f):
                        code = row.get("O*NET-SOC Code", "")
                        skill = row.get("Workplace Example", "").strip()
                        if code and skill:
                            self._onet_skills[code].append(skill)
            except Exception:
                self._onet_skills = defaultdict(list)

    @staticmethod
    def _float(value):
        if not value:
            return None
        try:
            return float(value)
        except (ValueError, TypeError):
            return None

    @staticmethod
    def _avg(values):
        if not values:
            return None
        return sum(values) / len(values)

    # ── Queries ──

    def get_skill_demand(self, skills, top_n=20):
        """Return {skill, job_count, avg_salary_min, avg_salary_max} per skill."""
        self._ensure_loaded()
        if not self._postings:
            return []
        demand = {}
        for posting in self._postings:
            text = (posting.get("title", "") + " " + posting.get("description", "")).lower()
            for skill in skills:
                pat = rf"(?<![a-z0-9+#.]){re.escape(skill.lower())}(?![a-z0-9+#.])"
                if re.search(pat, text):
                    d = demand.setdefault(skill, {"job_count": 0, "mins": [], "maxs": []})
                    d["job_count"] += 1
                    if posting.get("min_salary"):
                        d["mins"].append(posting["min_salary"])
                    if posting.get("max_salary"):
                        d["maxs"].append(posting["max_salary"])

        out = []
        for skill, d in demand.items():
            out.append({
                "skill": skill,
                "job_count": d["job_count"],
                "avg_salary_min": round(self._avg(d["mins"])) if d["mins"] else None,
                "avg_salary_max": round(self._avg(d["maxs"])) if d["maxs"] else None,
            })
        out.sort(key=lambda x: x["job_count"], reverse=True)
        return out[:top_n]

    def get_role_stats(self, role):
        """Return real market stats for a role title."""
        self._ensure_loaded()
        if not self._postings:
            return {"role": role, "job_count": 0}
        role_lower = role.lower()
        keywords = role_lower.split()
        matching = []
        for p in self._postings:
            title = p.get("title", "").lower()
            if keywords and keywords[0] in title:
                matching.append(p)

        mins = [p["min_salary"] for p in matching if p.get("min_salary")]
        maxs = [p["max_salary"] for p in matching if p.get("max_salary")]
        return {
            "role": role,
            "job_count": len(matching),
            "avg_salary_min": round(self._avg(mins)) if mins else None,
            "avg_salary_max": round(self._avg(maxs)) if maxs else None,
            "remote_count": sum(1 for p in matching if p.get("remote_allowed")),
        }

    def get_hot_skills(self, top_n=15):
        """Most in-demand skills from real postings."""
        self._ensure_loaded()
        if not self._skills_map:
            return []
        counter = Counter()
        for skills in self._skills_map.values():
            for s in skills:
                if s:
                    counter[s] += 1
        return [{"skill": s, "posting_count": c} for s, c in counter.most_common(top_n)]

    def get_onet_skills(self, title):
        """ONET software skills for a role via word-overlap matching."""
        self._ensure_loaded()
        if not title:
            return []
        tl = set(re.findall(r"[a-z]+", title.lower()))
        if not tl:
            return []
        best_code, best_score = None, 0
        for code, info in self._onet_jobs.items():
            ot = set(re.findall(r"[a-z]+", info["title"].lower()))
            if not ot:
                continue
            score = len(tl & ot) / len(tl)
            if score > best_score:
                best_score, best_code = score, code
        return self._onet_skills.get(best_code, []) if best_code and best_score >= 0.5 else []


job_market = JobMarketData()


def get_market_data_for_skills(skill_names):
    return job_market.get_skill_demand(skill_names)


def get_market_stats_for_recommended_roles(recommended_jobs):
    enhanced = []
    for job in recommended_jobs:
        role = job.get("role", "")
        stats = job_market.get_role_stats(role)
        enhanced.append({**job, **{
            "market_job_count": stats["job_count"],
            "market_avg_salary_min": stats["avg_salary_min"],
            "market_avg_salary_max": stats["avg_salary_max"],
            "market_remote_count": stats["remote_count"],
            "market_source": "Local dataset",
            "job_portal_links": build_job_portal_links(role),
        }})
    return enhanced


def get_hot_skills_for_dashboard():
    return job_market.get_hot_skills(15)


def get_onet_skills_for_role(role):
    return job_market.get_onet_skills(role)
