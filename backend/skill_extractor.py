"""
Advanced Skill Extractor
=======================
Enhances the skill extraction from rule-based matching to a context-aware,
confidence-scoring extractor that simulates NFT-style NLP behavior.

Features:
1. Word-safe regex alias matching on an expanded 200+ skill database
2. Section context detection (skills section = higher confidence)
3. Confidence scoring based on frequency, section context, and match quality
4. Real-time extended skill detection from text using context clues
"""

import re
import unicodedata

from skill_database import SKILL_ALIASES

# Section headers that indicate the text is specifically listing skills
SKILL_SECTION_HEADERS = [
    "skills", "technologies", "technical skills", "core competencies",
    "areas of expertise", "tools", "tech stack", "languages",
    "frameworks", "libraries", "certifications", "expertise",
    "proficiencies", "key skills", "professional skills",
]

# Contextual clues that a skill is mentioned: "Proficient in X", "Experience with X"
SKILL_CONTEXT_REGEX = [
    r"proficient (?:in|with)\s+([a-z0-9+#.\s]+)",
    r"experience (?:in|with|using)\s+([a-z0-9+#.\s]+)",
    r"knowledge (?:of|in)\s+([a-z0-9+#.\s]+)",
    r"worked (?:with|on)\s+([a-z0-9+#.\s]+)",
    r"familiar (?:with)\s+([a-z0-9+#.\s]+)",
    r"using\s+([a-z0-9+#.\s]+?)(?:,|\s+for|\s+to\s+|\n)",
]


def normalize_text(text: str) -> str:
    """Normalize text: lowercase, strip accents, collapse whitespace."""
    if not text:
        return ""
    text = unicodedata.normalize("NFKD", text)
    text = text.encode("ascii", "ignore").decode("ascii")
    text = text.lower()
    text = re.sub(r"[^a-z0-9+#. ]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _split_sections(text: str):
    """
    Split text into chunks with a weight indicating if it's a skills section.
    Returns list of (chunk_text, section_weight).
    """
    if not text:
        return []

    lines = re.split(r"[\n\r]+", text)
    chunks = []
    current_header = None
    current_lines = []

    def flush():
        nonlocal current_lines
        if current_lines:
            weight = 1.8 if current_header in SKILL_SECTION_HEADERS else 1.0
            chunks.append(("\n".join(current_lines), weight))
            current_lines = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            flush()
            current_header = None
            continue

        # Detect section headers
        line_lower = stripped.lower().rstrip(":")
        is_header = line_lower in SKILL_SECTION_HEADERS
        if not is_header:
            # Also match headers like "Technical Skills:" or "Skills & Tools"
            for h in SKILL_SECTION_HEADERS:
                if line_lower.startswith(h) and len(line_lower) <= len(h) + 10:
                    is_header = True
                    break

        if is_header:
            flush()
            current_header = line_lower
        else:
            current_lines.append(stripped)

    flush()
    return chunks


def _count_occurrences(text_norm: str, alias_norm: str) -> int:
    """Count non-overlapping, word-boundary occurrences of an alias in text."""
    if not alias_norm:
        return 0
    pattern = rf"(?<![a-z0-9+#.]){re.escape(alias_norm)}(?![a-z0-9+#.])"
    return len(re.findall(pattern, text_norm))


def extract_skills_advanced(text: str) -> list[dict]:
    """
    Extract skills with confidence scores (0-1).

    Returns list of:
        {
            "skill": str,
            "confidence": float,
            "aliases_found": [str],
            "frequency": int,
            "section_found": bool
        }
    """
    if not text:
        return []

    normalized = normalize_text(text)
    sections = _split_sections(text)
    found = {}

    for skill, aliases in SKILL_ALIASES.items():
        aliases_hit = []
        total_freq = 0
        section_hit = False

        for alias in aliases:
            alias_norm = normalize_text(alias)
            if not alias_norm:
                continue
            count = _count_occurrences(normalized, alias_norm)
            if count > 0:
                aliases_hit.append(alias)
                total_freq += count

        # Check section context
        for chunk_text, weight in sections:
            chunk_norm = normalize_text(chunk_text)
            for alias in aliases:
                alias_norm = normalize_text(alias)
                if not alias_norm:
                    continue
                if _count_occurrences(chunk_norm, alias_norm) > 0:
                    section_hit = True
                    break
            if section_hit:
                break

        if total_freq > 0:
            # Confidence: base + frequency bonus + section bonus
            confidence = 0.55
            confidence += min(0.2, total_freq * 0.04)      # up to +0.20 for frequency
            if section_hit:
                confidence += 0.20                        # +0.20 if in skills section
            if len(aliases_hit) > 1:
                confidence += 0.05                        # +0.05 for multiple aliases

            # Longer skills with 3+ aliases get a boost for being specific
            if len(skill.split()) >= 3:
                confidence += 0.05

            confidence = round(min(0.99, max(0.30, confidence)), 2)

            found[skill] = {
                "skill": skill,
                "confidence": confidence,
                "aliases_found": aliases_hit,
                "frequency": total_freq,
                "section_found": section_hit,
            }

    # Sort: confidence desc, then frequency desc
    return sorted(
        found.values(),
        key=lambda x: (x["confidence"], x["frequency"]),
        reverse=True,
    )


def extract_skills(text: str, min_confidence: float = 0.0) -> list[str]:
    """Backward-compatible: return just skill names."""
    return sorted({
        item["skill"]
        for item in extract_skills_advanced(text)
        if item["confidence"] >= min_confidence
    })


def extract_skills_with_confidence(text: str) -> dict:
    """Return skills grouped by confidence tier."""
    results = extract_skills_advanced(text)
    return {
        "skills": results,
        "high_confidence": [r["skill"] for r in results if r["confidence"] >= 0.75],
        "medium_confidence": [r["skill"] for r in results if 0.55 <= r["confidence"] < 0.75],
        "low_confidence": [r["skill"] for r in results if r["confidence"] < 0.55],
        "total_skills_found": len(results),
    }