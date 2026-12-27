"""
Rule-Based Skill Extractor
========================
Extracts skills from profile/resume text using dictionary matching against
the known skill database. Pure rule-based approach - no NLP, no TF-IDF,
no dynamic data loading. Compatible with existing API endpoints.

Features:
- Dictionary matching against skill_database.py SKILL_ALIASES
- Confidence scoring based on exact/partial matches
- Backward-compatible with existing API endpoints (returns dicts with "skill" key)
"""

import re

from skill_database import SKILL_ALIASES

# Build lookup sets from the skill dictionary
KNOWN_SKILLS = set(SKILL_ALIASES.keys())

# Words that appear as PROPN/NNP but are NOT skills (common job terms)
NON_SKILL_TERMS = {
    "experience", "years", "work", "working", "ability", "skills", "skill",
    "knowledge", "understanding", "including", "using", "within", "across",
    "related", "team", "project", "projects", "product", "products", "client",
    "clients", "customer", "customers", "business", "company", "process",
    "processes", "systems", "system", "data", "design", "development",
    "management", "operations", "support", "services", "service", "role",
    "responsibilities", "requirements", "qualifications", "degree", "education",
    "software", "hardware", "platform", "platforms", "tools", "tool", "technologies",
    "technology", "application", "applications", "environment", "environments",
    "information", "analysis", "analytics", "solution", "solutions", "marketing",
    "finance", "financial", "health", "safety", "quality", "training", "learning",
    "communication", "leadership", "strong", "good", "ability", "demonstrated",
    "proven", "including", "etc", "additional", "other", "related", "multiple",
    "various", "general", "overall", "daily", "day", "week", "month", "year",
    "would", "will", "must", "should", "may", "help", "provide", "working",
    "users", "user", "groups", "group", "areas", "area", "functions",
    "function", "types", "type", "levels", "level", "complex", "large", "small",
    "highly", "high", "low", "based", "need", "needs", "ideal", "best", "great",
    "professional", "professionals", "technical", "technically", "result",
    "results", "outcome", "outcomes", "success", "successful", "performance",
}


def _clean_term(term):
    """Clean and normalize a candidate term."""
    if not term:
        return None
    t = term.strip().strip(".,;:()[]{}\"'")
    t = re.sub(r"\s+", " ", t)
    if len(t) < 2 or len(t) > 40:
        return None
    if t.lower() in NON_SKILL_TERMS:
        return None
    if not re.search(r"[a-z]", t.lower()):
        return None
    return t


def extract_skills(text: str) -> list[str]:
    """
    Extract skills from text using dictionary matching.
    
    Returns sorted list of skill names found in the text.
    Uses word-boundary regex matching against the skill database.
    
    Args:
        text: Profile or resume text to extract skills from
        
    Returns:
        Sorted list of unique skill names found
    """
    if not text:
        return []
    
    found = set()
    text_lower = text.lower()
    
    # Match each known skill using word-boundary regex
    for skill in KNOWN_SKILLS:
        # Use regex with word boundaries to avoid partial matches
        pattern = r"\b" + re.escape(skill.lower()) + r"\b"
        if re.search(pattern, text_lower):
            found.add(skill)
    
    # Also check for skills mentioned in "skills:" sections
    skills_section_pattern = r"(?:skills?|technologies?|tech stack|tools)\s*:\s*([^.\n]{2,200})"
    match = re.search(skills_section_pattern, text, re.IGNORECASE)
    if match:
        section = match.group(1)
        for term in re.split(r"[,;]| and | & |/", section):
            cleaned = _clean_term(term)
            if cleaned and cleaned.lower() in KNOWN_SKILLS:
                found.add(cleaned.lower())
    
    return sorted(found)


def extract_skills_with_confidence(text: str) -> dict:
    """
    Extract skills with confidence scores using dictionary matching.
    
    Returns dict compatible with existing API endpoints:
    {
        "skills": [list of skill dicts with "skill" key],
        "high_confidence": [skill names with multiple mentions],
        "medium_confidence": [skill names with single mention],
        "low_confidence": [],
        "total_skills_found": count,
        "dictionary_skills_count": count,
        "discovered_skills_count": 0,
    }
    """
    if not text:
        return {
            "skills": [],
            "high_confidence": [],
            "medium_confidence": [],
            "low_confidence": [],
            "total_skills_found": 0,
            "dictionary_skills_count": 0,
            "discovered_skills_count": 0,
        }
    
    found = extract_skills(text)
    
    # All found skills are dictionary matches (rule-based)
    # Create skill dicts compatible with routes expectations
    skill_dicts = [{"skill": s} for s in found]
    
    # Assign confidence based on mention count
    high = [s for s in found if text_lower_count(text, s) >= 2]  # multiple mentions
    medium = [s for s in found if text_lower_count(text, s) == 1]  # single mention
    
    return {
        "skills": skill_dicts,
        "high_confidence": sorted(high),
        "medium_confidence": sorted(medium),
        "low_confidence": [],
        "total_skills_found": len(found),
        "dictionary_skills_count": len(found),
        "discovered_skills_count": 0,
    }


def text_lower_count(text: str, skill: str) -> int:
    """Count approximate occurrences of skill (lowercase) in text."""
    if not text or not skill:
        return 0
    return text.lower().count(skill.lower())


# Backward-compatible alias
__all__ = ["extract_skills", "extract_skills_with_confidence"]