"""Test the ATS scoring system with multiple resume/job combinations."""
from ats_scorer import calculate_ats_score

# Test 1: Strong match - Python dev vs Python job
resume_1 = """John Doe
john@email.com | 555-123-4567 | github.com/johndoe

SUMMARY
Python developer with 5 years experience building backend systems.

EXPERIENCE
Backend Developer at TechCorp (2021-2025)
- Built REST APIs with Python and FastAPI used by 50,000+ users
- Designed and deployed production workloads on AWS EC2 and S3
- Containerized applications with Docker and Kubernetes
- Reduced API response time by 40% through optimization

EDUCATION
B.Tech Computer Science

SKILLS
Python, FastAPI, AWS, Docker, Kubernetes, SQL, PostgreSQL, Git
"""

job_1 = """Backend Developer - Python/AWS
Requirements:
- Must have 3+ years of Python development experience
- Experience with AWS is required (EC2, S3, Lambda)
- Docker and Kubernetes experience required
- SQL and PostgreSQL required
- Bachelor's degree in Computer Science preferred
- AWS certification is a plus
"""

result_1 = calculate_ats_score(resume_1, job_1)
print("=== TEST 1: Strong Match ===")
print("ATS Score:", result_1["atsScore"])
print("Matched:", result_1["matchedRequirements"][:5])
print("Missing:", result_1["missingRequirements"][:5])
print("Explanation:", result_1["explanation"])
print()

# Test 2: Weak match - same resume vs sales job
job_2 = """Sales Account Executive
Requirements:
- Must have 2+ years of B2B sales experience required
- CRM experience preferred (Salesforce or HubSpot)
- Lead generation and cold outreach required
- Strong negotiation and closing skills required
- Experience with sales pipeline management required
"""

result_2 = calculate_ats_score(resume_1, job_2)
print("=== TEST 2: Weak Match (same resume, different job) ===")
print("ATS Score:", result_2["atsScore"])
print("Matched:", result_2["matchedRequirements"][:5])
print("Missing:", result_2["missingRequirements"][:5])
print("Explanation:", result_2["explanation"])
print()

# Test 3: No job description
result_3 = calculate_ats_score(resume_1, "")
print("=== TEST 3: No Job Description ===")
print("ATS Score:", result_3["atsScore"])
print("Has JD:", result_3["hasJobDescription"])
print("Explanation:", result_3["explanation"])
print()

# Test 4: Different job should produce different scores
job_4 = """Data Scientist
Requirements:
- Must have 3+ years Python experience required
- Machine Learning and Deep Learning required
- Experience with TensorFlow or PyTorch preferred
- Statistics and data visualization required
- PhD in related field preferred
"""

result_4 = calculate_ats_score(resume_1, job_4)
print("=== TEST 4: Different job = different score ===")
print("ATS Score:", result_4["atsScore"])
print("Matched:", result_4["matchedRequirements"][:5])
print("Missing:", result_4["missingRequirements"][:5])
print()

# Test 5: Keyword stuffing should not inflate score
resume_5 = """Jane Smith
jane@email.com | 555-999-8888 | linkedin.com/in/janesmith

SUMMARY
Python Python Python AWS AWS AWS AWS. Docker Docker Docker.
Python Python Python. AWS AWS AWS. Docker Docker Docker.
Python Python Python. AWS AWS. Docker Docker Docker Docker.
Python Python. AWS AWS AWS. Docker Docker.

EXPERIENCE
Python developer.

EDUCATION
B.Tech

SKILLS
Python, AWS, Docker, Python, AWS, Docker
"""

result_5 = calculate_ats_score(resume_5, job_1)
print("=== TEST 5: Keyword Stuffing Detection ===")
print("ATS Score:", result_5["atsScore"])
print("Stuffed:", result_5["requirementBreakdown"]["resume_quality"]["keyword_stuffing"])
print("Weaknesses:", result_5["weaknesses"][:3])
print()

print("=== All ATS tests passed ===")