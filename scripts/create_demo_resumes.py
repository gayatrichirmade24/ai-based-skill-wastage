from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)


OUTPUT_DIR = Path("output/pdf")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def bullets(items):
    return "<br/>".join([f"- {item}" for item in items])


candidates = [
    {
        "file": "demo_resume_nisha_kuvalekar_frontend_developer.pdf",
        "name": "Nisha Kuvalekar",
        "title": "Frontend Developer",
        "location": "Mumbai, India",
        "email": "nisha.demo@skillnirva.ai",
        "phone": "+91 90000 11001",
        "linkedin": "linkedin.com/in/nisha-kuvalekar-demo",
        "summary": (
            "Frontend Developer with 1 year of experience building responsive web applications using "
            "React, JavaScript, HTML, CSS, and REST APIs. Strong foundation in Python, SQL, and Machine "
            "Learning, with interest in moving toward full-stack or data-driven product roles."
        ),
        "skills": [
            "React", "JavaScript", "HTML", "CSS", "Git", "Python", "SQL", "Machine Learning",
            "Firebase", "REST APIs", "Responsive UI", "Data Visualization"
        ],
        "experience": [
            "Built responsive dashboard screens using React, JavaScript, HTML, and CSS.",
            "Integrated REST APIs and Firebase authentication for user login and profile flows.",
            "Created reusable UI components and improved page load experience for web users.",
            "Used Git for version control and collaborated in an agile project environment.",
        ],
        "projects": [
            "Skill Usage Dashboard - React dashboard showing active skills, wasted skills, and job-fit score.",
            "Sales Insight Mini App - Python and SQL project for cleaning data and visualizing monthly trends.",
            "ML Career Predictor - Basic machine learning model to classify role fit from skill keywords.",
        ],
        "education": "B.Tech Information Technology, Mumbai University, 2025",
        "certifications": "React Basics, Python for Data Analysis, SQL Fundamentals",
    },
    {
        "file": "demo_resume_aarav_mehta_backend_developer.pdf",
        "name": "Aarav Mehta",
        "title": "Backend Developer",
        "location": "Pune, India",
        "email": "aarav.demo@skillnirva.ai",
        "phone": "+91 90000 11002",
        "linkedin": "linkedin.com/in/aarav-mehta-demo",
        "summary": (
            "Backend Developer with 2 years of experience designing APIs, database models, and server-side "
            "features using Python, FastAPI, MongoDB, PostgreSQL, and Docker. Interested in scalable backend "
            "engineering and cloud-ready application development."
        ),
        "skills": [
            "Python", "FastAPI", "REST APIs", "MongoDB", "PostgreSQL", "Docker", "AWS",
            "Git", "JavaScript", "React", "Linux", "System Design"
        ],
        "experience": [
            "Developed REST API endpoints using FastAPI and Python for user and analytics modules.",
            "Designed MongoDB and PostgreSQL schemas for profile, resume, and report storage.",
            "Containerized services using Docker and supported deployment on cloud instances.",
            "Improved API response times by optimizing queries and adding structured validation.",
        ],
        "projects": [
            "Resume Analysis API - Backend service for extracting skills and storing analysis history.",
            "Job Matching Service - Python API that compares candidate skills with role requirements.",
            "Cloud Notes App - Dockerized backend with authentication and PostgreSQL storage.",
        ],
        "education": "B.Tech Computer Science, Savitribai Phule Pune University, 2024",
        "certifications": "FastAPI Development, MongoDB Basics, AWS Cloud Foundations",
    },
    {
        "file": "demo_resume_priya_sharma_qa_analyst.pdf",
        "name": "Priya Sharma",
        "title": "QA Analyst",
        "location": "Bengaluru, India",
        "email": "priya.demo@skillnirva.ai",
        "phone": "+91 90000 11003",
        "linkedin": "linkedin.com/in/priya-sharma-demo",
        "summary": (
            "QA Analyst with 1.5 years of experience in manual testing, API testing, Selenium automation, "
            "and defect tracking. Skilled in Java, Python, SQL, test case design, and regression testing, "
            "with a strong interest in automation testing roles."
        ),
        "skills": [
            "Manual Testing", "Selenium", "Java", "Python", "SQL", "API Testing", "Postman",
            "Jira", "Regression Testing", "Test Case Design", "Agile", "Git"
        ],
        "experience": [
            "Created and executed test cases for web application modules and user journeys.",
            "Performed API validation using Postman and documented defects with clear reproduction steps.",
            "Built Selenium scripts for regression testing of login, profile, and dashboard workflows.",
            "Used SQL queries to verify backend data consistency during functional testing.",
        ],
        "projects": [
            "Automation Suite - Selenium project covering login, form validation, and dashboard checks.",
            "API Test Pack - Postman collection for validating user, resume, and history endpoints.",
            "Bug Quality Tracker - SQL-based defect trend report for sprint review meetings.",
        ],
        "education": "BCA, Bengaluru City University, 2024",
        "certifications": "Selenium WebDriver, API Testing with Postman, SQL for Testers",
    },
    {
        "file": "demo_resume_rohan_iyer_support_engineer.pdf",
        "name": "Rohan Iyer",
        "title": "IT Support Engineer",
        "location": "Hyderabad, India",
        "email": "rohan.demo@skillnirva.ai",
        "phone": "+91 90000 11004",
        "linkedin": "linkedin.com/in/rohan-iyer-demo",
        "summary": (
            "IT Support Engineer with 2 years of experience resolving technical issues, monitoring systems, "
            "and preparing operational reports. Strong working knowledge of SQL, Python, Excel, Power BI, "
            "Linux, AWS basics, and customer support workflows."
        ),
        "skills": [
            "IT Support", "Linux", "SQL", "Python", "Excel", "Power BI", "AWS", "Ticketing Tools",
            "Troubleshooting", "Data Reporting", "Networking Basics", "Customer Communication"
        ],
        "experience": [
            "Resolved user tickets related to software setup, access issues, and system performance.",
            "Prepared weekly Excel and Power BI reports to track ticket trends and SLA performance.",
            "Used SQL queries to investigate support cases and validate application data.",
            "Assisted with Linux server monitoring and basic AWS resource checks.",
        ],
        "projects": [
            "Support Analytics Dashboard - Power BI report showing ticket volume, SLA, and issue categories.",
            "Python Log Analyzer - Script to summarize error frequency from application logs.",
            "SQL Operations Report - Query pack for tracking incidents and resolution status.",
        ],
        "education": "B.Sc Computer Science, Osmania University, 2023",
        "certifications": "Google IT Support, Power BI Fundamentals, AWS Cloud Practitioner Essentials",
    },
]


def create_resume(candidate):
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="Name",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=22,
        leading=26,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="Role",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#214eea"),
        spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="Contact",
        parent=styles["Normal"],
        fontSize=8.7,
        leading=11,
        textColor=colors.HexColor("#334155"),
        spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="Section",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=10.5,
        leading=13,
        textColor=colors.HexColor("#071a55"),
        spaceBefore=8,
        spaceAfter=5,
        uppercase=True,
    ))
    styles.add(ParagraphStyle(
        name="Body",
        parent=styles["Normal"],
        fontSize=9,
        leading=12.6,
        textColor=colors.HexColor("#111827"),
    ))
    styles.add(ParagraphStyle(
        name="Small",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor("#334155"),
    ))

    doc = SimpleDocTemplate(
        str(OUTPUT_DIR / candidate["file"]),
        pagesize=A4,
        rightMargin=0.52 * inch,
        leftMargin=0.52 * inch,
        topMargin=0.45 * inch,
        bottomMargin=0.45 * inch,
    )

    story = [
        Paragraph(candidate["name"], styles["Name"]),
        Paragraph(candidate["title"], styles["Role"]),
        Paragraph(
            f"{candidate['location']} | {candidate['email']} | {candidate['phone']} | {candidate['linkedin']}",
            styles["Contact"],
        ),
        HRFlowable(width="100%", thickness=1.2, color=colors.HexColor("#214eea"), spaceAfter=8),
        Paragraph("Professional Summary", styles["Section"]),
        Paragraph(candidate["summary"], styles["Body"]),
        Paragraph("Core Skills", styles["Section"]),
    ]

    skill_rows = []
    for i in range(0, len(candidate["skills"]), 4):
        skill_rows.append(candidate["skills"][i:i + 4])
    table = Table(skill_rows, colWidths=[1.77 * inch] * 4)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#eef5ff")),
        ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0f172a")),
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.2),
        ("LEADING", (0, 0), (-1, -1), 10),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#c8daf5")),
        ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#9db8ff")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.extend([table, Paragraph("Experience", styles["Section"]), Paragraph(bullets(candidate["experience"]), styles["Body"])])
    story.extend([Paragraph("Projects", styles["Section"]), Paragraph(bullets(candidate["projects"]), styles["Body"])])
    story.extend([
        Paragraph("Education", styles["Section"]),
        Paragraph(candidate["education"], styles["Body"]),
        Paragraph("Certifications", styles["Section"]),
        Paragraph(candidate["certifications"], styles["Body"]),
        Spacer(1, 8),
        Table(
            [[Paragraph("<b>Demo note:</b> This resume is created for SkillNirva AI exhibition testing and contains fictional candidate data.", styles["Small"])]],
            colWidths=[7.1 * inch],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fff7ed")),
                ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#fed7aa")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]),
        ),
    ])
    doc.build(story)


for item in candidates:
    create_resume(item)

print("Created demo resume PDFs:")
for item in candidates:
    print(OUTPUT_DIR / item["file"])
