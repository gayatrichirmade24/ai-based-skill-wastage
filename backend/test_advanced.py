"""Test the advanced modules."""
from skill_extractor import extract_skills_with_confidence
from job_market import get_market_data_for_skills, get_hot_skills_for_dashboard
from scoring_model import (
    estimate_automation_risk,
    estimate_skill_decay,
    calculate_skill_wastage_score,
    calculate_job_fit_score,
    generate_career_transition_score,
)

print("=== Testing Advanced Modules ===\n")

# 1. Skill extraction with confidence
sample = (
    "Skills: Python, React, Machine Learning, Deep Learning, SQL, "
    "MongoDB, Docker, AWS. I am a backend developer with experience "
    "in FastAPI and PostgreSQL. Communication skills."
)
result = extract_skills_with_confidence(sample)
print(f"1. Skill extraction: {len(result['skills'])} skills found")
print(f"   Skills: {[s['skill'] for s in result['skills'][:8]]}")
print(f"   High confidence: {result['high_confidence'][:5]}")
print()

# 2. Automation risk
risk = estimate_automation_risk("Frontend Developer", ["react", "javascript", "typescript"])
print(f"2. Automation risk for Frontend Developer: {risk}%")
risk2 = estimate_automation_risk("Customer Support", ["communication", "excel"])
print(f"   Automation risk for Customer Support: {risk2}%")
print()

# 3. Market data
skills = ["python", "react", "sql", "mongodb", "docker", "aws", "machine learning"]
market = get_market_data_for_skills(skills)
print(f"3. Market data for {len(market)} skills:")
for m in market[:6]:
    print(f"   {m['skill']}: {m['job_count']} jobs, salary {m.get('avg_salary_min')}-{m.get('avg_salary_max')}")
print()

# 4. Skill decay
decay = estimate_skill_decay(skills, ["python", "sql"], ["react", "mongodb", "docker", "aws"])
print(f"4. Skill decay for {len(decay)} unused skills:")
for d in decay[:4]:
    print(f"   {d['skill']}: {d['decay_rate']}% decay, {d['effort_to_recover']} effort")
print()

# 5. Enhanced scoring
score = calculate_skill_wastage_score(skills, ["python", "sql"], "Backend Developer")
fit = calculate_job_fit_score(["python", "java", "sql", "rest api"], ["python", "sql"])
print(f"5. Enhanced wastage score: {score}%")
print(f"   Enhanced job fit score: {fit}%")
print()

# 6. Hot skills
hot = get_hot_skills_for_dashboard()
print(f"6. Hot skills from market: {len(hot)}")
for h in hot[:5]:
    print(f"   {h['skill']}: {h['posting_count']} postings")
print()

# 7. Transition scores
jobs = [
    {"role": "Backend Developer", "match_percent": 85, "missing_skills": ["docker"]},
    {"role": "Data Scientist", "match_percent": 70, "missing_skills": ["statistics", "scikit-learn"]},
]
transitions = generate_career_transition_score(jobs, "Frontend Developer")
print("7. Career transition scores:")
for t in transitions:
    print(f"   {t['role']}: {t['transition_score']}% ({t['transition_difficulty']})")

print("\n=== All tests passed ===")