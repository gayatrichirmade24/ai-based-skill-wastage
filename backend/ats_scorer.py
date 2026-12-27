"""
Dynamic ATS Scorer
==================
Evidence-based ATS scoring that adapts to each specific job description.

The score is calculated deterministically from structured evidence:
1. Extract requirements from the job description (required/preferred skills,
   experience, education, certifications, keywords)
2. Compare resume against each requirement (full/partial/missing)
3. Evaluate resume quality signals (sections, quantifiable achievements,
   ATS formatting, keyword stuffing)
4. Calculate final score from weighted evidence

The scoring model adapts to the requirements extracted from each job
description. A job emphasizing Python/AWS/Docker will weight those
requirements differently than a job emphasizing sales/CRM/leadership.
"""

import re
from collections import Counter

from skill_database import SKILL_ALIASES

# ─────────────────────────────────────────────────────────────
# Requirement extraction from job description
# ─────────────────────────────────────────────────────────────

REQUIRED_MARKERS = [
    "must have", "must-have", "required", "requirement", "essential",
    "minimum", "you will need", "you need", "we need", "we require",
    "is required", "are required", "mandatory", "prerequisite",
]

PREFERRED_MARKERS = [
    "preferred", "nice to have", "nice-to-have", "plus", "bonus",
    "good to have", "good-to-have", "desired", "ideal", "beneficial",
    "advantage", "favorable", "a plus", "would be great",
]

RESPONSIBILITY_MARKERS = [
    "responsible for", "responsibilities", "will work on", "will build",
    "will develop", "will manage", "will lead", "will collaborate",
    "you will", "duties include", "day-to-day", "what you'll do",
    "what you will do", "role involves", "in this role",
]

DEGREE_PATTERNS = [
    r"bachelor(?:'s| of)?\s*(?:degree\s*)?(?:in\s*)?([a-z\s]+)",
    r"master(?:'s| of)?\s*(?:degree\s*)?(?:in\s*)?([a-z\s]+)",
    r"ph\.?d(?:\.)?\s*(?:degree\s*)?(?:in\s*)?([a-z\s]+)",
    r"m\.?b\.?a(?:\.)?",
    r"b\.?s\.?c(?:\.)?",
    r"b\.?t?e?c?h(?:\.)?",
    r"m\.?s\.?c(?:\.)?",
    r"m\.?t?e?c?h(?:\.)?",
    r"associate(?:'s| of)?\s*(?:degree\s*)?(?:in\s*)?([a-z\s]+)",
    r"high school diploma",
    r"undergraduate",
    r"graduate degree",
    r"postgraduate",
]

CERTIFICATION_PATTERNS = [
    r"certified\s+([a-z0-9\s+#.-]+)",
    r"certification\s+in\s+([a-z0-9\s+#.-]+)",
    r"certificate\s+in\s+([a-z0-9\s+#.-]+)",
    r"([a-z0-9\s+#.-]+)\s+certification",
    r"([a-z0-9\s+#.-]+)\s+certified",
]

EXPERIENCE_PATTERNS = [
    r"(\d+)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*experience",
    r"experience\s*(?:of|with)?\s*(\d+)\+?\s*(?:years?|yrs?)",
    r"at least\s*(\d+)\s*(?:years?|yrs?)",
    r"minimum\s*of\s*(\d+)\s*(?:years?|yrs?)",
]

# Sections used for resume completeness evaluation
RESUME_SECTION_KEYWORDS = {
    "summary": ["summary", "profile", "objective", "about me", "professional summary"],
    "experience": ["experience", "work experience", "employment", "professional experience", "work history"],
    "education": ["education", "academic", "qualifications"],
    "skills": ["skills", "technical skills", "core competencies", "technologies", "tools"],
    "projects": ["projects", "personal projects", "portfolio", "key projects"],
    "certifications": ["certifications", "certificates", "licenses"],
    "achievements": ["achievements", "accomplishments", "awards", "honors"],
}

QUANTIFIABLE_PATTERNS = [
    r"\d+%",
    r"\$\s?\d+[kKmMbB]?",
    r"\d+\s*(?:users?|clients?|customers?|students?)",
    r"\d+\s*(?:projects?|features?|products?)",
    r"\d+\s*(?:teams?|members?|people?)",
    r"reduced?\s+by\s+\d+%",
    r"increased?\s+by\s+\d+%",
    r"improved?\s+by\s+\d+%",
    r"grew\s+by\s+\d+%",
    r"cut\s+by\s+\d+%",
    r"save[d]?\s+\$\s?\d+",
    r"generated?\s+\$\s?\d+",
    r"led\s+(?:a\s+)?team\s+of\s+\d+",
    r"managed\s+(?:a\s+)?(?:budget|project)\s+of\s+\$?\s?\d+",
]

ATS_UNFRIENDLY_PATTERNS = [
    r"<table", r"<img", r"<image", r"<div", r"<span", r"<style",
    r"<script", r"<iframe", r"<object", r"<embed",
]

# Common words that should not be treated as keywords
STOP_WORDS = {
    "the", "and", "for", "with", "you", "will", "our", "your", "this",
    "that", "have", "has", "are", "was", "were", "been", "being",
    "from", "into", "over", "under", "through", "during", "before",
    "after", "between", "about", "against", "within", "without",
    "experience", "years", "work", "working", "ability", "skills",
    "skill", "knowledge", "understanding", "including", "using",
    "across", "related", "team", "project", "projects", "product",
    "products", "client", "clients", "customer", "customers",
    "business", "company", "process", "processes", "systems",
    "system", "data", "design", "development", "management",
    "operations", "support", "services", "service", "role",
    "responsibilities", "requirements", "qualifications", "degree",
    "education", "software", "hardware", "platform", "platforms",
    "tools", "tool", "technologies", "technology", "application",
    "applications", "environment", "environments", "information",
    "analysis", "analytics", "solution", "solutions", "marketing",
    "finance", "financial", "health", "safety", "quality", "training",
    "learning", "communication", "leadership", "strong", "good",
    "demonstrated", "proven", "including", "etc", "additional",
    "other", "related", "multiple", "various", "general", "overall",
    "daily", "day", "week", "month", "year", "would", "must",
    "should", "may", "help", "provide", "working", "users", "user",
    "groups", "group", "areas", "area", "functions", "function",
    "types", "type", "levels", "level", "complex", "large", "small",
    "highly", "high", "low", "based", "need", "needs", "ideal",
    "best", "great", "professional", "professionals", "technical",
    "technically", "result", "results", "outcome", "outcomes",
    "success", "successful", "performance", "join", "looking",
    "seeking", "hiring", "position", "candidate", "candidates",
    "applicant", "applicants", "apply", "application", "job",
    "career", "opportunity", "opportunities", "company", "team",
    "department", "organization", "organizations", "industry",
    "industries", "field", "area", "areas", "level", "levels",
    "senior", "junior", "mid", "entry", "full-time", "part-time",
    "remote", "hybrid", "onsite", "on-site", "location", "salary",
    "benefits", "perks", "culture", "values", "mission", "vision",
    "growth", "development", "learning", "mentorship", "training",
    "collaboration", "problem-solving", "problem solving",
    "critical thinking", "attention to detail", "time management",
    "organizational", "interpersonal", "analytical", "written",
    "verbal", "oral", "presentation", "presentations", "reporting",
    "reports", "documentation", "documents", "meetings", "stakeholders",
    "stakeholder", "cross-functional", "multitasking", "prioritization",
    "deadlines", "deadline", "fast-paced", "dynamic", "environments",
    "agile", "scrum", "waterfall", "methodology", "methodologies",
    "best practices", "industry-standard", "cutting-edge",
    "world-class", "top-tier", "high-quality", "high-performance",
    "scalable", "scalability", "reliable", "reliability", "secure",
    "security", "efficient", "efficiency", "effective", "effectiveness",
    "innovative", "innovation", "creative", "creativity", "strategic",
    "strategy", "operational", "execution", "delivery", "deliverables",
    "milestones", "timeline", "timelines", "budget", "budgets",
    "resources", "resource", "vendor", "vendors", "partners", "partner",
    "internal", "external", "global", "local", "national", "international",
    "diverse", "inclusive", "inclusion", "equity", "belonging", "wellness",
    "flexibility", "flexible", "autonomy", "ownership", "accountability",
    "initiative", "proactive", "self-motivated", "motivated", "driven",
    "passionate", "enthusiastic", "dedicated", "committed", "reliable",
    "dependable", "trustworthy", "honest", "integrity", "respect",
    "professionalism", "etiquette", "conduct", "behavior", "attitude",
    "mindset", "perspective", "outlook", "approach", "method", "methods",
    "technique", "techniques", "practice", "practices", "standard",
    "standards", "guideline", "guidelines", "policy", "policies",
    "procedure", "procedures", "protocol", "protocols", "compliance",
    "regulatory", "regulation", "regulations", "legal", "ethical",
    "ethics", "governance", "risk", "risks", "mitigation", "mitigate",
    "assessment", "assessments", "evaluation", "evaluations", "review",
    "reviews", "audit", "audits", "inspection", "inspections",
    "monitoring", "monitor", "tracking", "track", "measurement",
    "measurements", "metrics", "kpis", "kpi", "benchmarks", "benchmark",
    "targets", "target", "goals", "goal", "objectives", "objective",
    "outcomes", "impact", "value", "benefit", "advantages", "strength",
    "strengths", "weakness", "opportunity", "threat", "insights",
    "insight", "findings", "finding", "conclusions", "conclusion",
    "recommendations", "recommendation", "suggestions", "suggestion",
    "feedback", "input", "contributions", "contribution", "involvement",
    "participation", "engagement", "cooperation", "coordination",
    "coordinate", "facilitate", "facilitation", "organize", "organizing",
    "planning", "plan", "plans", "schedule", "schedules", "scheduling",
    "prioritize", "prioritizing", "delegate", "delegation", "supervise",
    "supervision", "oversee", "oversight", "direct", "direction",
    "guide", "guidance", "mentor", "mentoring", "coach", "coaching",
    "train", "training", "develop", "developing", "development",
    "implement", "implementation", "implementing", "execute", "execution",
    "launch", "launching", "launched", "deliver", "delivering",
    "delivered", "build", "building", "built", "create", "creating",
    "created", "design", "designing", "designed", "develop", "developed",
    "maintain", "maintaining", "maintained", "support", "supporting",
    "supported", "manage", "managing", "managed", "lead", "leading",
    "led", "drive", "driving", "drove", "improve", "improving",
    "improved", "optimize", "optimizing", "optimized", "enhance",
    "enhancing", "enhanced", "streamline", "streamlining", "streamlined",
    "automate", "automating", "automated", "integrate", "integrating",
    "integrated", "deploy", "deploying", "deployed", "test", "testing",
    "tested", "analyze", "analyzing", "analyzed", "research",
    "researching", "researched", "investigate", "investigating",
    "investigated", "evaluate", "evaluating", "evaluated", "assess",
    "assessing", "assessed", "review", "reviewing", "reviewed",
    "monitor", "monitoring", "monitored", "track", "tracking", "tracked",
    "report", "reporting", "reported", "document", "documenting",
    "documented", "communicate", "communicating", "communicated",
    "present", "presenting", "presented", "negotiate", "negotiating",
    "negotiated", "sell", "selling", "sold", "market", "marketing",
    "marketed", "promote", "promoting", "promoted", "advertise",
    "advertising", "recruit", "recruiting", "hired", "onboard",
    "onboarding", "retain", "retaining", "retention", "acquisition",
    "acquire", "revenue", "profit", "profits", "profitability",
    "sales", "leads", "lead generation", "conversion", "conversions",
    "funnel", "funnels", "pipeline", "pipelines", "forecast",
    "forecasting", "quota", "quotas", "territory", "account", "accounts",
    "enterprise", "smb", "mid-market", "prospecting", "outbound",
    "inbound", "cold calling", "cold outreach", "email", "emails",
    "campaign", "campaigns", "newsletter", "newsletters", "content",
    "blog", "blogs", "social media", "instagram", "facebook", "twitter",
    "youtube", "tiktok", "seo", "sem", "ppc", "google ads",
    "google analytics", "spreadsheets", "spreadsheet", "powerpoint",
    "outlook", "teams", "slack", "zoom", "meetings", "calls",
    "presentations", "proposals", "proposal", "contracts", "contract",
    "negotiations", "negotiation", "closing", "close", "closed",
    "renewals", "renewal", "upsell", "upselling", "cross-sell",
    "churn", "loyalty", "satisfaction", "nps", "csat", "survey",
    "surveys", "testimonials", "referrals", "referral", "networking",
    "network", "events", "event", "conferences", "conference",
    "webinars", "webinar", "workshops", "workshop", "seminars",
    "seminar", "trade shows", "exhibitions", "sponsorships",
    "partnerships", "partnership", "alliances", "alliance",
    "fundraising", "funding", "investors", "investor",
    "venture capital", "private equity", "stock", "stocks",
    "equity", "shares", "dividends", "earnings", "ebitda", "gaap",
    "ifrs", "tax", "taxes", "taxation", "internal controls",
    "financial statements", "balance sheet", "income statement",
    "cash flow", "budgeting", "bookkeeping", "payroll",
    "accounts payable", "accounts receivable", "general ledger",
    "journal entries", "reconciliation", "fixed assets", "inventory",
    "cost of goods", "gross margin", "net margin", "operating margin",
    "working capital", "liquidity", "solvency", "leverage", "debt",
    "capital", "assets", "liabilities", "shareholders", "board",
    "executive", "executives", "ceo", "cfo", "coo", "cto", "cio",
    "cmo", "chro", "vp", "vice president", "director", "directors",
    "head", "heads", "manager", "managers", "supervisor", "supervisors",
    "lead", "leads", "mid-level", "entry-level", "intern", "interns",
    "internship", "internships", "graduate", "graduates", "undergraduate",
    "undergraduates", "postgraduate", "postgraduates", "phd",
    "doctorate", "master", "masters", "bachelor", "bachelors",
    "associate", "diploma", "diplomas", "certificate", "certificates",
    "certification", "certifications", "license", "licenses",
    "licensure", "accreditation", "accreditations", "degree", "degrees",
    "major", "majors", "minor", "minors", "gpa", "honors", "honours",
    "scholarship", "scholarships", "fellowship", "fellowships",
    "research", "publications", "publication", "papers", "paper",
    "journals", "journal", "posters", "poster", "thesis", "dissertation",
    "capstone", "co-op", "apprenticeship", "apprenticeships",
    "volunteer", "volunteering", "volunteered", "community",
    "communities", "nonprofit", "charity", "charities", "philanthropy",
    "social impact", "sustainability", "environmental", "esg", "csr",
    "accessibility", "wellness", "mental health", "physical health",
    "safety", "ergonomics", "compensation", "salary", "bonus",
    "bonuses", "equity", "stock options", "401k", "retirement",
    "pension", "insurance", "health insurance", "dental", "vision",
    "life insurance", "disability", "paid time off", "pto", "vacation",
    "holidays", "sick leave", "parental leave", "maternity leave",
    "paternity leave", "flexible hours", "remote work", "work from home",
    "hybrid work", "relocation", "sign-on bonus", "signing bonus",
    "performance bonus", "annual bonus", "commission", "commissions",
    "incentives", "incentive", "options", "rsu", "rsus", "esop",
    "profit sharing", "revenue sharing", "offer", "offers",
    "hiring process", "interview", "interviews", "interviewing",
    "orientation", "career growth", "career path", "promotion",
    "promotions", "advancement", "advancements", "progression",
    "succession", "performance review", "annual review", "quarterly review",
    "one-on-one", "one on one", "check-in", "check in", "check-ins",
    "buddy", "buddies", "peer", "peers", "colleague", "colleagues",
    "coworker", "coworkers", "co-worker", "teammate", "teammates",
    "team member", "team members", "staff", "employees", "employee",
    "workforce", "talent", "talent acquisition", "recruiting",
    "recruitment", "offboarding", "employee engagement",
    "employee satisfaction", "employee retention", "turnover",
    "attrition", "absenteeism", "productivity", "quality assurance",
    "quality control", "continuous improvement", "lean", "six sigma",
    "kaizen", "kanban", "sprint", "sprints", "backlog", "backlogs",
    "epic", "epics", "story", "stories", "user story", "user stories",
    "acceptance criteria", "definition of done", "retrospective",
    "retrospectives", "standup", "stand-ups", "daily standup",
    "sprint planning", "sprint review", "sprint retrospective",
    "product owner", "scrum master", "agile coach", "project manager",
    "program manager", "portfolio manager", "product manager",
    "business analyst", "systems analyst", "data analyst",
    "data scientist", "data engineer", "ml engineer",
    "machine learning engineer", "software engineer", "software developer",
    "frontend developer", "front-end developer", "backend developer",
    "back-end developer", "full stack developer", "full-stack developer",
    "devops engineer", "site reliability engineer", "sre",
    "cloud engineer", "cloud architect", "solutions architect",
    "enterprise architect", "technical architect", "security engineer",
    "security analyst", "penetration tester", "ethical hacker",
    "network engineer", "network administrator", "systems administrator",
    "database administrator", "dba", "data architect", "data modeler",
    "business intelligence", "bi", "reporting analyst", "etl developer",
    "data warehouse", "data warehousing", "data lake", "data pipeline",
    "data pipelines", "data integration", "data governance",
    "data quality", "data privacy", "data security", "data protection",
    "gdpr", "ccpa", "hipaa", "sox", "pci", "pci-dss", "iso",
    "iso 27001", "soc", "soc 2", "nist", "cobit", "itil",
    "change management", "incident management", "problem management",
    "service management", "service desk", "help desk", "ticketing",
    "tickets", "sla", "slas", "dashboards", "dashboard", "reports",
    "trends", "trend", "patterns", "pattern", "anomalies", "anomaly",
    "correlation", "causation", "regression", "classification",
    "clustering", "prediction", "predictions", "forecasting",
    "optimization", "simulation", "simulations", "modeling",
    "modelling", "models", "model", "algorithms", "algorithm",
    "statistics", "statistical", "probability", "hypothesis",
    "hypotheses", "testing", "a/b testing", "ab testing",
    "experimentation", "experiments", "experiment", "sampling",
    "sample", "samples", "questionnaires", "questionnaire",
    "focus groups", "focus group", "ethnography", "user research",
    "usability", "usability testing", "user testing", "user interviews",
    "user feedback", "user journey", "user experience", "ux",
    "user interface", "ui", "interaction design", "visual design",
    "graphic design", "branding", "brand", "identity", "logo",
    "logos", "typography", "layout", "layouts", "wireframes",
    "wireframe", "prototypes", "prototype", "mockups", "mockup",
    "storyboards", "storyboard", "user flows", "user flow",
    "information architecture", "ia", "wcag", "responsive design",
    "mobile-first", "design systems", "design system", "component library",
    "design tokens", "figma", "sketch", "adobe xd", "invision",
    "zeplin", "framer", "webflow", "photoshop", "illustrator",
    "indesign", "after effects", "premiere", "final cut", "blender",
    "maya", "3ds max", "cinema 4d", "unity", "unreal", "godot",
    "game design", "game development", "level design", "character design",
    "environment design", "animation", "animations", "motion graphics",
    "vfx", "visual effects", "rendering", "shaders", "lighting",
    "texturing", "rigging", "modeling", "sculpting", "zbrush",
    "substance", "houdini", "nuke", "compositing", "color grading",
    "sound design", "audio engineering", "music production",
    "video editing", "film editing", "post-production", "cinematography",
    "photography", "videography", "scriptwriting", "screenwriting",
    "copywriting", "editing", "proofreading", "fact-checking",
    "journalism", "news", "media", "publishing", "editorial",
    "content strategy", "content creation", "content marketing",
    "content management", "cms", "wordpress", "shopify", "squarespace",
    "wix", "ghost", "medium", "substack", "email marketing",
    "email campaigns", "drip campaigns", "marketing automation",
    "hubspot", "marketo", "pardot", "salesforce", "pipedrive",
    "activecampaign", "mailchimp", "klaviyo", "sendgrid", "customer.io",
    "braze", "segment", "amplitude", "mixpanel", "heap", "fullstory",
    "hotjar", "optimizely", "vwo", "google optimize",
    "google tag manager", "gtm", "universal analytics",
    "adobe analytics", "snowplow", "looker", "tableau", "power bi",
    "qlik", "metabase", "superset", "redash", "grafana", "kibana",
    "splunk", "datadog", "new relic", "dynatrace", "appdynamics",
    "prometheus", "jaeger", "zipkin", "opentelemetry", "elastic",
    "elasticsearch", "logstash", "beats", "filebeat", "metricbeat",
    "fluentd", "fluentbit", "vector", "loki", "tempo", "mimir",
    "thanos", "cortex", "influxdb", "timescaledb", "clickhouse",
    "druid", "pinot", "kudu", "hbase", "cassandra", "scylla",
    "dynamodb", "couchbase", "couchdb", "rethinkdb", "arangodb",
    "orientdb", "neo4j", "janusgraph", "amazon neptune",
    "azure cosmos db", "google firestore", "google bigtable",
    "google spanner", "cockroachdb", "yugabytedb", "tidb",
    "vitess", "planet scale", "supabase", "firebase", "realm",
    "sqlite", "duckdb", "motherduck", "polars", "pandas",
    "numpy", "scipy", "scikit-learn", "scikit learn", "sklearn",
    "tensorflow", "pytorch", "keras", "jax", "mxnet", "caffe",
    "theano", "chainer", "paddlepaddle", "huggingface", "transformers",
    "langchain", "llamaindex", "openai", "gpt", "gpt-3", "gpt-4",
    "claude", "gemini", "bard", "llama", "mistral", "falcon",
    "stable diffusion", "dall-e", "midjourney", "whisper", "bert",
    "roberta", "electra", "albert", "distilbert", "t5", "bart",
    "pegasus", "gpt-neo", "gpt-j", "gpt-neox", "bloom", "opt",
    "palm", "vicuna", "alpaca", "qlora", "lora", "peft",
    "rlhf", "instruction tuning", "fine-tuning", "fine tuning",
    "prompt engineering", "prompting", "embeddings",
    "vector databases", "vector db", "pinecone", "weaviate",
    "qdrant", "milvus", "chroma", "faiss", "semantic search",
    "recommendation systems", "recommender systems", "personalization",
    "ranking", "search", "information retrieval", "natural language processing",
    "computer vision", "image processing", "object detection",
    "image segmentation", "face recognition", "ocr", "speech recognition",
    "text-to-speech", "speech-to-text", "machine translation",
    "sentiment analysis", "named entity recognition", "ner",
    "text classification", "topic modeling", "summarization",
    "question answering", "chatbots", "conversational ai",
    "virtual assistants", "recommendation engines", "fraud detection",
    "anomaly detection", "predictive maintenance", "demand forecasting",
    "supply chain", "logistics", "inventory management",
    "warehouse management", "order fulfillment", "procurement",
    "sourcing", "vendor management", "supplier management",
    "contract management", "purchase orders", "rfp", "rfq",
    "bidding", "tenders", "negotiation", "cost reduction",
    "cost savings", "cost optimization", "margin improvement",
    "revenue growth", "top-line growth", "bottom-line growth",
    "market share", "market expansion", "geographic expansion",
    "new market entry", "product launch", "product launches",
    "go-to-market", "gtm", "sales strategy", "pricing strategy",
    "pricing", "discounting", "bundling", "cross-selling",
    "down-selling", "churn reduction", "loyalty programs",
    "customer lifetime value", "clv", "ltv", "customer acquisition cost",
    "cac", "return on investment", "roi", "return on ad spend", "roas",
    "customer effort score", "ces", "first contact resolution",
    "fcr", "average handle time", "aht", "service level",
    "call center", "contact center", "zendesk", "freshdesk",
    "intercom", "drift", "livechat", "crisp", "gorgias", "kustomer",
    "salesforce service cloud", "dynamics 365", "servicenow",
    "jira service management", "atlassian", "jira", "confluence",
    "trello", "asana", "monday", "clickup", "notion", "linear",
    "basecamp", "wrike", "smartsheet", "airtable", "coda",
    "google workspace", "google docs", "google sheets", "google slides",
    "google drive", "google calendar", "gmail", "microsoft 365",
    "microsoft teams", "sharepoint", "onedrive", "outlook",
    "powerpoint", "excel", "word", "access", "publisher",
    "visio", "project", "power automate", "power apps",
    "power virtual agents", "copilot", "azure", "aws", "gcp",
    "google cloud", "amazon web services", "microsoft azure",
    "alibaba cloud", "oracle cloud", "ibm cloud", "sap", "oracle",
    "workday", "snowflake", "databricks", "teradata", "vertica",
    "greenplum", "redshift", "bigquery", "synapse", "dbt",
    "airflow", "prefect", "dagster", "luigi", "azkaban",
    "oozie", "nifi", "kafka", "confluent", "pulsar", "rabbitmq",
    "activemq", "kinesis", "pub/sub", "event hub", "eventbridge",
    "sqs", "sns", "celery", "rq", "sidekiq", "bull", "agenda",
    "node-cron", "cron", "scheduler", "schedulers", "batch processing",
    "stream processing", "real-time processing", "lambda", "serverless",
    "functions", "cloud functions", "azure functions", "aws lambda",
    "google cloud functions", "kubernetes", "k8s", "docker",
    "containers", "containerization", "podman", "containerd", "cri-o",
    "openshift", "rancher", "helm", "kustomize", "istio", "linkerd",
    "consul", "envoy", "nginx", "traefik", "haproxy", "apache",
    "caddy", "varnish", "terraform", "pulumi", "ansible", "chef",
    "puppet", "saltstack", "cloudformation", "cdk",
    "serverless framework", "sam", "jenkins", "gitlab ci",
    "github actions", "circleci", "travis", "bamboo", "teamcity",
    "azure pipelines", "aws codebuild", "codefresh", "argo",
    "argo cd", "flux", "spinnaker", "octopus", "buildkite",
    "drone", "woodpecker", "gitea", "gitlab", "github", "bitbucket",
    "git", "svn", "mercurial", "perforce", "monorepo", "nx",
    "turborepo", "lerna", "yarn", "npm", "pnpm", "bun", "webpack",
    "vite", "rollup", "esbuild", "parcel", "gulp", "grunt",
    "babel", "typescript", "javascript", "python", "java", "c",
    "c++", "c#", "go", "golang", "rust", "swift", "kotlin",
    "scala", "ruby", "php", "perl", "lua", "r", "matlab",
    "julia", "haskell", "clojure", "elixir", "erlang", "dart",
    "flutter", "react native", "ionic", "xamarin", "android",
    "ios", "objective-c", "react", "angular", "vue", "svelte",
    "solid", "qwik", "preact", "lit", "ember", "backbone",
    "jquery", "htmx", "alpine", "tailwind", "bootstrap",
    "material ui", "mui", "chakra", "ant design", "semantic ui",
    "bulma", "foundation", "pure", "sass", "scss", "less",
    "stylus", "postcss", "css", "html", "redux", "mobx",
    "zustand", "recoil", "jotai", "valtio", "react query",
    "tanstack query", "swr", "apollo", "relay", "urql", "graphql",
    "rest", "rest api", "grpc", "websocket", "socket.io",
    "socketio", "sse", "webhook", "webhooks", "oauth", "oauth2",
    "jwt", "saml", "openid", "sso", "ldap", "active directory",
    "kerberos", "tls", "ssl", "https", "http", "tcp", "udp",
    "ip", "dns", "dhcp", "nat", "vpn", "firewall", "proxy",
    "load balancer", "cdn", "edge computing", "microservices",
    "monolith", "service mesh", "api gateway", "event-driven",
    "message queue", "caching", "cache", "redis", "memcached",
    "cd", "ci", "ci/cd", "devops", "observability", "logging",
    "tracing", "alerting", "incident response", "on-call",
    "postmortem", "blameless", "chaos engineering", "load testing",
    "stress testing", "performance testing", "benchmarking",
    "profiling", "debugging", "troubleshooting", "root cause analysis",
    "code review", "pair programming", "tdd", "test-driven development",
    "bdd", "behavior-driven development", "unit testing",
    "integration testing", "e2e testing", "end-to-end testing",
    "regression testing", "smoke testing", "acceptance testing",
    "manual testing", "automation testing", "test automation",
    "selenium", "cypress", "playwright", "puppeteer", "jest",
    "mocha", "chai", "jasmine", "karma", "vitest",
    "testing library", "enzyme", "react testing library",
    "pytest", "unittest", "junit", "testng", "nunit", "xunit",
    "mstest", "ginkgo", "cucumber", "gherkin", "allure",
    "reportportal", "testrail", "qtest", "zephyr", "xray",
    "postman", "insomnia", "swagger", "openapi", "raml",
    "api blueprint", "soap", "wsdl", "xml", "json", "yaml",
    "toml", "csv", "parquet", "avro", "orc", "protobuf",
    "thrift", "flatbuffers", "messagepack", "bson", "base64",
    "url encoding", "html encoding", "unicode", "utf-8", "ascii",
    "regex", "regular expression", "regular expressions",
    "data structures", "algorithms", "complexity analysis",
    "big o", "time complexity", "space complexity", "sorting",
    "searching", "hashing", "trees", "graphs", "linked lists",
    "stacks", "queues", "heaps", "tries", "dynamic programming",
    "greedy algorithms", "divide and conquer", "backtracking",
    "recursion", "iteration", "pointers", "memory management",
    "garbage collection", "concurrency", "parallelism", "threads",
    "processes", "async", "await", "promises", "callbacks",
    "event loop", "streams", "buffers", "sockets", "file i/o",
    "database", "databases", "sql", "nosql", "rdbms", "orm",
    "sqlalchemy", "hibernate", "entity framework", "django orm",
    "prisma", "sequelize", "knex", "typeorm", "mongoose",
    "mongodb", "mongoose", "postgresql", "postgres", "mysql",
    "mariadb", "sql server", "db2", "couchbase", "supabase",
    "vertica", "greenplum", "snowflake", "bigquery", "redshift",
    "databricks", "teradata", "synapse", "dbt", "airflow",
    "prefect", "dagster", "luigi", "kafka", "confluent",
    "pulsar", "rabbitmq", "redis", "celery", "elasticsearch",
    "opensearch", "solr", "splunk", "kibana", "grafana",
    "prometheus", "datadog", "new relic", "dynatrace",
    "appdynamics", "jaeger", "zipkin", "opentelemetry",
    "kubernetes", "k8s", "docker", "containerd", "podman",
    "openshift", "rancher", "helm", "istio", "linkerd",
    "consul", "envoy", "nginx", "haproxy", "traefik",
    "terraform", "pulumi", "ansible", "chef", "puppet",
    "cloudformation", "cdk", "serverless", "lambda", "functions",
    "azure functions", "cloud functions", "ec2", "s3", "rds",
    "dynamodb", "lambda", "api gateway", "cloudwatch",
    "iam", "vpc", "route 53", "cloudfront", "sns", "sqs",
    "s3", "ec2", "eks", "ecs", "fargate", "cloud9",
    "codebuild", "codedeploy", "codepipeline", "codecommit",
    "cloudformation", "terraform", "ansible", "jenkins",
    "github actions", "gitlab ci", "circleci", "travis ci",
    "azure devops", "aws codebuild", "jenkins", "teamcity",
    "bamboo", "buildkite", "drone", "argo", "flux",
    "microservices", "monolith", "serverless", "event-driven",
    "event driven", "message queue", "pub-sub", "pub sub",
    "stream processing", "batch processing", "cron", "scheduler",
    "etl", "data pipeline", "data pipelines", "data lake",
    "data warehouse", "data warehousing", "datalake", "delta lake",
    "lakehouse", "kafka", "pulsar", "rabbitmq", "kinesis",
    "pub/sub", "sqs", "sns", "eventbridge", "activemq",
    "celery", "rq", "sidekiq", "bull", "agenda",
    "web scraping", "scrapy", "beautifulsoup", "beautiful soup",
    "selenium", "playwright", "puppeteer", "httpx", "requests",
    "urllib", "aiohttp", "asyncio", "requests-html", "newspaper",
    "feedparser", "rss", "api", "apis", "rest api", "restful",
    "graphql", "grpc", "websocket", "socket.io", "webhook",
    "json", "xml", "yaml", "csv", "parquet", "avro", "orc",
    "protobuf", "thrift", "messagepack", "bson", "pickle",
    "sql", "nosql", "mysql", "postgresql", "postgres", "sqlite",
    "mongodb", "mongo", "dynamodb", "cassandra", "redis",
    "elasticsearch", "neo4j", "arango", "couch", "supabase",
    "firebase", "sqlalchemy", "peewee", "django orm",
    "hibernate", "prisma", "sequelize", "typeorm", "knex",
    "mongoose", "redis-py", "boto3", "aws sdk", "google-cloud",
    "azure-sdk", "requests", "httpx", "aiohttp", "urllib3",
    "pydantic", "fastapi", "flask", "django", "spring", "spring boot",
    "express", "next.js", "nuxt", "gatsby", "astro", "remix",
    "sveltekit", "blazor", "rails", "laravel", "symfony",
    "codeigniter", "cake", "phoenix", "actix", "rocket",
    "axum", "tower", "poetry", "pip", "conda", "uv",
    "maven", "gradle", "sbt", "cargo", "go mod", "bundler",
    "composer", "nuget", "cocoapods", "swift package manager",
    "docker-compose", "docker compose", "compose", "makefile",
    "cmake", "bazel", "meson", "ninja", "autotools",
    "linux", "ubuntu", "centos", "debian", "fedora", "redhat",
    "arch", "alpine", "bash", "zsh", "shell", "powershell",
    "cmd", "batch", "scripting", "awk", "sed", "grep",
    "find", "xargs", "systemctl", "cron", "systemd", "journalctl",
    "permissions", "chmod", "chown", "sudo", "root", "users",
    "groups", "processes", "memory", "cpu", "disk", "io",
    "networking", "tcp/ip", "dns", "dhcp", "http", "https",
    "ssl", "tls", "vpn", "firewall", "iptables", "ufw",
    "selinux", "apparmor", "security", "auditing", "logging",
    "monitoring", "alerting", "metric", "metrics", "logging",
    "tracing", "observability", "sre", "devops", "qa",
    "quality assurance", "testing", "test", "automation",
    "manual testing", "regression", "smoke", "integration",
    "unit", "e2e", "load", "stress", "performance", "benchmark",
    "profiling", "debugging", "troubleshooting", "support",
    "customer support", "customer service", "help desk", "support engineer",
    "technical support", "tier", "tiers", "escalation", "ticket",
    "ticketing", "sla", "kcs", "wikipedia", "kb", "knowledge base",
    "docs", "documentation", "runbook", "playbook", "guide",
    "how-to", "tutorial", "walkthrough", "training", "onboarding",
    "mentoring", "coaching", "leadership", "management",
    "communication", "collaboration", "teamwork", "problem solving",
    "critical thinking", "creativity", "innovation", "adaptability",
    "flexibility", "resilience", "perseverance", "determination",
    "motivation", "drive", "ambition", "passion", "enthusiasm",
    "positive attitude", "professionalism", "integrity", "honesty",
    "reliability", "dependability", "accountability", "ownership",
    "initiative", "proactivity", "self-starter", "self motivation",
    "time management", "organization", "prioritization", "planning",
    "decision making", "judgment", "attention to detail", "accuracy",
    "precision", "consistency", "follow-through", "follow up",
    "presentation skills", "public speaking", "written communication",
    "verbal communication", "interpersonal skills", "emotional intelligence",
    "empathy", "active listening", "feedback", "negotiation",
    "conflict resolution", "persuasion", "influence", "selling",
    "sales", "marketing", "client management", "customer relationship",
    "relationship building", "networking", "business development",
    "partnership development", "strategic thinking", "analytical skills",
    "research skills", "data analysis", "reporting", "forecasting",
    "budgeting", "financial analysis", "cost analysis", "risk assessment",
    "project planning", "project execution", "project delivery",
    "stakeholder management", "vendor management", "resource allocation",
    "scope management", "schedule management", "cost management",
    "quality management", "change management", "risk management",
    "issue management", "dependency management", "milestone tracking",
    "status reporting", "team leadership", "team building",
    "performance management", "goal setting", "succession planning",
    "talent development", "training delivery", "workshop facilitation",
    "presentation creation", "slide design", "data storytelling",
    "visual communication", "report writing", "proposal writing",
    "grant writing", "technical writing", "copywriting", "content creation",
    "editorial", "proofreading", "editing", "research", "literature review",
    "methodology", "statistical analysis", "data visualization",
    "dashboard design", "kpi reporting", "business intelligence",
    "data modeling", "data architecture", "data governance",
    "data security", "data privacy", "compliance", "regulatory",
    "internal audit", "external audit", "risk assessment",
    "enterprise risk", "fraud prevention", "internal controls",
    "process improvement", "lean", "six sigma", "continuous improvement",
    "kaizen", "value stream mapping", "standard work", "5s",
    "root cause", "fishbone", "pareto", "control charts",
    "run charts", "capability analysis", "spc", "dmaic",
    "pdca", "kaizen events", "gemba", "hoshin", "balanced scorecard",
    "okr", "kpi", "metric", "metrics", "benchmark", "benchmarks",
    "competitor analysis", "market research", "customer research",
    "user research", "voice of customer", "interview", "survey",
    "focus group", "observation", "usability test", "a/b test",
    "experiment", "pilot", "prototype", "mvvp", "mvp",
    "roadmap", "roadmaps", "backlog", "prioritization",
    "requirements gathering", "requirements analysis", "specification",
    "user stories", "use cases", "sequence diagram", "state diagram",
    "class diagram", "er diagram", "uml", "flowchart", "wireframe",
    "mockup", "prototype", "high fidelity", "low fidelity",
    "design thinking", "design sprint", "workshop", "ideation",
    "brainstorm", "brainstorming", "affinity diagram", "persona",
    "user journey map", "service blueprint", "customer journey",
    "touchpoint", "pain point", "opportunity", "insight",
    "recommendation", "implement", "roll out", "launch", "go-live",
    "deploy", "release", "train", "coach", "support",
    "maintain", "enhance", "optimize", "streamline", "refactor",
    "test", "fix", "troubleshoot", "diagnose", "debug",
    "code", "program", "develop", "build", "engineer",
    "architect", "design", "create", "deliver", "ship",
    "release", "publish", "iterate", "pivot", "scale",
    "grow", "expand", "diversify", "transform", "modernize",
    "migrate", "integrate", "unify", "harmonize", "consolidate",
    "automate", "digitize", "digitalize", "accelerate", "drive",
    "lead", "manage", "supervise", "direct", "coordinate",
    "facilitate", "enable", "empower", "mentor", "coach",
    "train", "teach", "educate", "guide", "advise", "consult",
    "influence", "persuade", "negotiate", "collaborate",
    "communicate", "present", "write", "document", "report",
    "analyze", "evaluate", "assess", "measure", "track",
    "monitor", "review", "audit", "inspect", "verify",
    "validate", "confirm", "test", "check", "ensure", "guarantee",
    "achieve", "accomplish", "attain", "reach", "exceed",
    "surpass", "outperform", "win", "succeed", "prosper",
}

# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def _normalize(text: str) -> str:
    """Lowercase and collapse whitespace."""
    if not text:
        return ""
    return re.sub(r"\s+", " ", text.lower()).strip()


def _word_count(text: str) -> int:
    return len(re.findall(r"\b[a-z0-9+#.-]+\b", _normalize(text)))


def _find_skill_in_text(text: str, skill: str) -> bool:
    """Check if a skill appears in text with word boundaries."""
    text_lower = _normalize(text)
    for alias in SKILL_ALIASES.get(skill, [skill]):
        escaped = re.escape(alias.lower())
        if re.search(rf"(?<![a-z0-9+#.]){escaped}(?![a-z0-9+#.])", text_lower):
            return True
    return False


def _find_keyword_in_text(text: str, keyword: str) -> bool:
    """Check if a keyword appears in text with word boundaries."""
    text_lower = _normalize(text)
    escaped = re.escape(keyword.lower())
    return re.search(rf"(?<![a-z0-9+#.]){escaped}(?![a-z0-9+#.])", text_lower) is not None


def _count_skill_mentions(text: str, skill: str) -> int:
    """Count how many times a skill is mentioned in the resume."""
    text_lower = _normalize(text)
    total = 0
    for alias in SKILL_ALIASES.get(skill, [skill]):
        escaped = re.escape(alias.lower())
        total += len(re.findall(rf"(?<![a-z0-9+#.]){escaped}(?![a-z0-9+#.])", text_lower))
    return total


def _detect_keyword_stuffing(text: str) -> list[str]:
    """
    Detect keywords repeated unnaturally (3+ times in short text).
    Returns list of stuffed skills.
    """
    word_count = _word_count(text)
    if word_count < 50:
        return []
    text_lower = _normalize(text)
    stuffed = []
    for skill in SKILL_ALIASES:
        count = _count_skill_mentions(text_lower, skill)
        # If a skill is mentioned 4+ times OR appears in every ~20 words
        if count >= 4 or (count > 1 and count * 20 >= word_count):
            stuffed.append(skill)
    return stuffed[:8]


# ─────────────────────────────────────────────────────────────
# 1. Requirement extraction
# ─────────────────────────────────────────────────────────────

def extract_job_requirements(job_description: str) -> dict:
    """
    Extract structured requirements from a job description.
    
    Returns:
    {
        "required_skills": [{"skill": str, "markers": [str]}],
        "preferred_skills": [{"skill": str, "markers": [str]}],
        "responsibilities": [str],
        "required_experience": float | None,
        "education": [str],
        "certifications": [str],
        "keywords": [str],
        "has_required_section": bool,
        "has_preferred_section": bool,
    }
    """
    if not job_description or not job_description.strip():
        return {}

    jd_lower = _normalize(job_description)
    sentences = re.split(r"(?<=[.!?])\s+|\n+", job_description)

    required_skills = []
    preferred_skills = []
    responsibilities = []
    education = []
    certifications = []

    for sentence in sentences:
        sent_lower = _normalize(sentence)
        if len(sent_lower) < 5:
            continue

        is_required = any(mark in sent_lower for mark in REQUIRED_MARKERS)
        is_preferred = any(mark in sent_lower for mark in PREFERRED_MARKERS)
        is_responsibility = any(mark in sent_lower for mark in RESPONSIBILITY_MARKERS)

        # Find skills in this sentence
        for skill in SKILL_ALIASES:
            if _find_skill_in_text(sent_lower, skill):
                entry = {"skill": skill, "markers": []}
                if is_required:
                    entry["markers"].append("required")
                    required_skills.append(entry)
                elif is_preferred:
                    entry["markers"].append("preferred")
                    preferred_skills.append(entry)
                elif is_responsibility:
                    entry["markers"].append("responsibility")
                    responsibilities.append(entry)

        # Detect education
        for pattern in DEGREE_PATTERNS:
            m = re.search(pattern, sent_lower)
            if m:
                deg = m.group(0).strip() if m.group(0) else ""
                if deg and deg not in education:
                    education.append(deg)
                break

        # Detect certifications
        for pattern in CERTIFICATION_PATTERNS:
            m = re.search(pattern, sent_lower)
            if m:
                cert = m.group(0).strip()
                # Clean leading bullets/dashes from bullet-point extraction
                cert = re.sub(r"^[-*•\s]+", "", cert)
                if len(cert) > 3 and cert not in certifications:
                    certifications.append(cert)

    # Extract required experience
    required_experience = None
    for pattern in EXPERIENCE_PATTERNS:
        m = re.search(pattern, jd_lower)
        if m:
            try:
                required_experience = float(m.group(1))
                break
            except (ValueError, IndexError):
                continue

    # Extract keywords: skill terms + important words
    keywords = []
    for skill in SKILL_ALIASES:
        if _find_skill_in_text(jd_lower, skill):
            keywords.append(skill)

    # Deduplicate skills while preserving order
    def _dedupe(items):
        seen = set()
        result = []
        for item in items:
            key = item["skill"]
            if key not in seen:
                seen.add(key)
                result.append(item)
        return result

    required_skills = _dedupe(required_skills)
    preferred_skills = _dedupe(preferred_skills)

    return {
        "required_skills": required_skills,
        "preferred_skills": preferred_skills,
        "responsibilities": responsibilities,
        "required_experience": required_experience,
        "education": education,
        "certifications": certifications,
        "keywords": sorted(set(keywords)),
        "has_required_section": bool(required_skills),
        "has_preferred_section": bool(preferred_skills),
    }


# ─────────────────────────────────────────────────────────────
# 2. Resume quality evaluation
# ─────────────────────────────────────────────────────────────

def evaluate_resume_quality(resume_text: str) -> dict:
    """Evaluate resume structure and ATS-friendliness."""
    if not resume_text or not resume_text.strip():
        return {
            "word_count": 0,
            "sections_found": [],
            "sections_missing": [],
            "quantifiable_achievements": 0,
            "has_contact_info": False,
            "ats_unfriendly": False,
            "keyword_stuffing": [],
            "section_score": 0,
        }

    text_lower = _normalize(resume_text)
    word_count = _word_count(resume_text)

    # Detect common resume sections from both headings and inline text.
    # Many PDF parsers return headings as plain uppercase words on their own line.
    sections_found = []
    normalized_lines = [re.sub(r"[^a-z0-9+#. ]+", "", line.lower()).strip() for line in resume_text.splitlines()]
    for section, keywords in RESUME_SECTION_KEYWORDS.items():
        for kw in keywords:
            keyword = kw.lower()
            heading_match = any(line == keyword or line.startswith(f"{keyword} ") for line in normalized_lines)
            inline_match = _find_keyword_in_text(text_lower, keyword)
            if heading_match or inline_match:
                sections_found.append(section)
                break

    sections_missing = ["experience", "education", "skills"]
    for s in sections_found:
        if s in sections_missing:
            sections_missing.remove(s)

    # Count quantifiable achievements
    quantifiable = 0
    for pattern in QUANTIFIABLE_PATTERNS:
        quantifiable += len(re.findall(pattern, resume_text))

    # Simple contact info check
    has_contact = bool(
        re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", resume_text) or
        re.search(r"\b\d{3}[-.)]\s?\d{3}[-.]\d{4}\b", resume_text) or
        re.search(r"github\.com/|linkedin\.com/", resume_text, re.IGNORECASE)
    )

    # ATS-friendly check
    ats_unfriendly = any(re.search(p, resume_text, re.IGNORECASE) for p in ATS_UNFRIENDLY_PATTERNS)

    # Keyword stuffing detection
    stuffed = _detect_keyword_stuffing(resume_text)

    # Section score: core sections matter most; optional sections add a small bonus.
    core_sections = {"summary", "experience", "education", "skills"}
    optional_sections = set(RESUME_SECTION_KEYWORDS) - core_sections
    core_found = len(core_sections.intersection(sections_found))
    optional_found = len(optional_sections.intersection(sections_found))
    section_score = min(100, (core_found / len(core_sections)) * 85 + min(15, optional_found * 5))

    return {
        "word_count": word_count,
        "sections_found": sections_found,
        "sections_missing": sections_missing,
        "quantifiable_achievements": quantifiable,
        "has_contact_info": has_contact,
        "ats_unfriendly": ats_unfriendly,
        "keyword_stuffing": stuffed,
        "section_score": section_score,
    }


# ─────────────────────────────────────────────────────────────
# 3. Requirement matching
# ─────────────────────────────────────────────────────────────

def match_requirements(job_reqs: dict, resume_text: str) -> dict:
    """
    Compare resume against extracted job requirements.
    
    Returns:
    {
        "matched": [dict],
        "partially_matched": [dict],
        "missing": [dict],
    }
    Each item: {"requirement": str, "type": str, "evidence": str}
    """
    matched = []
    partially_matched = []
    missing = []

    resume_lower = _normalize(resume_text)

    # Skills: required
    for req in job_reqs.get("required_skills", []):
        skill = req["skill"]
        count = _count_skill_mentions(resume_lower, skill)
        if count >= 1:
            matched.append({
                "requirement": skill,
                "type": "required_skill",
                "evidence": f"'{skill}' found {count} time(s) in resume",
            })
        else:
            missing.append({
                "requirement": skill,
                "type": "required_skill",
                "evidence": f"'{skill}' not found in resume",
            })

    # Skills: preferred
    for req in job_reqs.get("preferred_skills", []):
        skill = req["skill"]
        count = _count_skill_mentions(resume_lower, skill)
        if count >= 1:
            matched.append({
                "requirement": skill,
                "type": "preferred_skill",
                "evidence": f"'{skill}' found {count} times in resume",
            })
        else:
            missing.append({
                "requirement": skill,
                "type": "preferred_skill",
                "evidence": f"'{skill}' not found in resume",
            })

    # Responsibilities
    for req in job_reqs.get("responsibilities", []):
        skill = req["skill"]
        if _find_skill_in_text(resume_lower, skill):
            matched.append({
                "requirement": skill,
                "type": "responsibility",
                "evidence": f"'{skill}' found in resume responsibilities context",
            })
        else:
            missing.append({
                "requirement": skill,
                "type": "responsibility",
                "evidence": f"Could not confirm '{skill}' in resume",
            })

    # Experience
    required_exp = job_reqs.get("required_experience")
    if required_exp:
        exp_in_resume = None
        for pattern in EXPERIENCE_PATTERNS:
            m = re.search(pattern, resume_lower)
            if m:
                try:
                    exp_in_resume = float(m.group(1))
                    break
                except (ValueError, IndexError):
                    continue
        if exp_in_resume is not None and exp_in_resume >= required_exp:
            matched.append({
                "requirement": f"{required_exp:g}+ years of experience",
                "type": "experience",
                "evidence": f"Resume shows {exp_in_resume:g} years of experience",
            })
        elif exp_in_resume is not None:
            partially_matched.append({
                "requirement": f"{required_exp:g}+ years of experience",
                "type": "experience",
                "evidence": f"Resume shows {exp_in_resume:g} years, below the {required_exp:g}+ required",
            })
        else:
            missing.append({
                "requirement": f"{required_exp:g}+ years of experience",
                "type": "experience",
                "evidence": "No explicit years of experience found in resume",
            })

    # Education
    for edu in job_reqs.get("education", []):
        edu_key = edu.split(" in ")[0] if " in " in edu else edu
        # Check for degree keywords
        found = False
        for kw in ["bachelor", "master", "phd", "ph.d", "mba", "b.sc", "b.tech", "m.sc", "m.tech", "associate"]:
            if kw in edu_key and _find_keyword_in_text(resume_lower, kw):
                matched.append({
                    "requirement": edu,
                    "type": "education",
                    "evidence": f"Resume mentions '{kw}' matching '{edu}'",
                })
                found = True
                break
        if not found:
            partially_matched.append({
                "requirement": edu,
                "type": "education",
                "evidence": f"'Education requirement '{edu}' not explicitly mentioned in resume",
            })

    # Certifications
    for cert in job_reqs.get("certifications", []):
        cert_clean = cert.strip()
        if len(cert_clean) > 3 and _find_keyword_in_text(resume_lower, cert_clean):
            matched.append({
                "requirement": cert_clean,
                "type": "certification",
                "evidence": f"Certification '{cert_clean}' found in resume",
            })
        else:
            missing.append({
                "requirement": cert_clean,
                "type": "certification",
                "evidence": f"Certification '{cert_clean}' not found in resume",
            })

    return {
        "matched": matched,
        "partially_matched": partially_matched,
        "missing": missing,
    }


# ─────────────────────────────────────────────────────────────
# 4. Score calculation
# ─────────────────────────────────────────────────────────────

def calculate_ats_score(
    resume_text: str,
    job_description: str,
) -> dict:
    """
    Calculate a dynamic, evidence-based ATS score for a resume against
    a specific job description.

    Returns:
    {
        "atsScore": float (0-100),
        "matchedRequirements": [str],
        "partiallyMatchedRequirements": [str],
        "missingRequirements": [str],
        "keywordAnalysis": {"matched": [str], "missing": [str]},
        "strengths": [str],
        "weaknesses": [str],
        "recommendations": [str],
        "explanation": str,
        "requirementBreakdown": {...},
        "hasJobDescription": bool,
    }
    """
    # Handle empty job description gracefully
    if not job_description or not job_description.strip():
        return {
            "atsScore": None,
            "matchedRequirements": [],
            "partiallyMatchedRequirements": [],
            "missingRequirements": [],
            "keywordAnalysis": {"matched": [], "missing": []},
            "strengths": [],
            "weaknesses": [],
            "recommendations": [],
            "explanation": "Add a job description to calculate your ATS match score.",
            "hasJobDescription": False,
        }

    job_reqs = extract_job_requirements(job_description)
    match_result = match_requirements(job_reqs, resume_text)
    quality = evaluate_resume_quality(resume_text)

    matched = match_result["matched"]
    partially_matched = match_result["partially_matched"]
    missing = match_result["missing"]

    # ── Weights based on requirement types ──
    # Required skills carry the most weight. Preferred less. Responsibilities the least.
    type_weights = {
        "required_skill": 1.0,
        "preferred_skill": 0.6,
        "responsibility": 0.4,
        "experience": 0.8,
        "education": 0.7,
        "certification": 0.7,
    }

    total_weight = 0.0
    earned_weight = 0.0

    for item in matched:
        w = type_weights.get(item["type"], 0.5)
        total_weight += w
        earned_weight += w

    for item in partially_matched:
        w = type_weights.get(item["type"], 0.5)
        total_weight += w
        earned_weight += w * 0.5  # partial credit

    for item in missing:
        total_weight += type_weights.get(item["type"], 0.5)

    # ── Resume quality score (0-100) ──
    quality_score = quality["section_score"]

    # Contact info bonus
    if quality["has_contact_info"]:
        quality_score = min(100, quality_score + 5)

    # Quantifiable achievements bonus
    quant_bonus = min(10, quality["quantifiable_achievements"] * 2)
    quality_score = min(100, quality_score + quant_bonus)

    # ATS-unfriendly penalty
    if quality["ats_unfriendly"]:
        quality_score = max(0, quality_score - 15)

    # Keyword stuffing penalty
    if quality["keyword_stuffing"]:
        quality_score = max(0, quality_score - min(20, len(quality["keyword_stuffing"]) * 5))

    # ── Final score: weighted mix of match + quality ──
    if total_weight > 0:
        match_score = (earned_weight / total_weight) * 100
    else:
        # No explicit requirements found - fall back to keyword overlap
        resume_keywords = set(job_reqs.get("keywords", []))
        resume_skills_found = [
            k for k in job_reqs.get("keywords", [])
            if _find_skill_in_text(resume_text, k)
        ]
        if resume_keywords:
            match_score = (len(resume_skills_found) / len(resume_keywords)) * 100
        else:
            match_score = 50  # neutral when no requirements detected

    # 70% match + 30% quality
    final_score = round(match_score * 0.7 + quality_score * 0.3, 1)
    final_score = max(0, min(100, final_score))

    # ── Build outputs ──
    matched_names = [m["requirement"] for m in matched]
    partial_names = [m["requirement"] for m in partially_matched]
    missing_names = [m["requirement"] for m in missing]

    keyword_analysis = {
        "matched": matched_names[:10],
        "missing": missing_names[:10],
    }

    # Strengths
    strengths = []
    if matched_names:
        strengths.append(f"Strongly matches {len(matched_names)} job requirement(s): {', '.join(matched_names[:5])}")
    if quality["sections_found"]:
        strengths.append(f"Resume includes key sections: {', '.join(quality['sections_found'][:5])}")
    if quality["quantifiable_achievements"] > 0:
        strengths.append(f"Contains {quality['quantifiable_achievements']} quantifiable achievement(s) that ATS systems recognize")
    if quality["has_contact_info"]:
        strengths.append("Contact information is present and ATS-readable")
    if not quality["ats_unfriendly"]:
        strengths.append("Resume uses ATS-friendly formatting (no complex tables/images)")

    # Weaknesses
    weaknesses = []
    if missing_names:
        weaknesses.append(f"Missing {len(missing_names)} requirement(s): {', '.join(missing_names[:5])}")
    if partial_names:
        weaknesses.append(f"Partially matches {len(partial_names)} requirement(s): {', '.join(partial_names[:5])}")
    if "experience" in quality["sections_missing"]:
        weaknesses.append("No work experience section detected")
    if "education" in quality["sections_missing"]:
        weaknesses.append("No education section detected")
    if "skills" in quality["sections_missing"]:
        weaknesses.append("No dedicated skills section detected")
    if quality["keyword_stuffing"]:
        weaknesses.append(f"Keyword stuffing detected: {', '.join(quality['keyword_stuffing'][:4])} appear unnaturally frequently")
    if quality["ats_unfriendly"]:
        weaknesses.append("Resume contains ATS-unfriendly formatting that may cause parsing issues")

    # Recommendations
    recommendations = []
    for item in missing[:4]:
        recommendations.append(f"Add evidence of '{item['requirement']}' to your resume with a specific project or achievement.")
    for item in partial_names[:3]:
        recommendations.append(f"Strengthen '{item}' by adding more context - mention specific projects, tools, or outcomes.")
    if quality["quantifiable_achievements"] < 3:
        recommendations.append("Add more quantifiable achievements (percentages, costs, counts) to strengthen ATS keywords.")
    if "summary" not in quality["sections_found"]:
        recommendations.append("Add a professional summary at the top of your resume with 3-4 key skills matching this role.")
    if "projects" not in quality["sections_found"]:
        recommendations.append("Add a projects section to showcase how you applied your skills in practice.")
    if quality["keyword_stuffing"]:
        recommendations.append("Reduce repetitive keyword usage and instead describe real accomplishments that naturally include those terms.")
    if not recommendations:
        recommendations.append("Your resume is well-aligned with this role. Consider tailoring it further with specific achievements relevant to the job description.")

    # Explanation
    if final_score >= 75:
        explanation = f"Strong match for this role. You match {len(matched_names)} key requirement(s) with good resume structure."
    elif final_score >= 50:
        explanation = f"Moderate match for this role. You match {len(matched_names)} requirement(s) but are missing {len(missing_names)}."
    else:
        explanation = f"Weak match for this role. You are missing {len(missing_names)} key requirement(s): {', '.join(missing_names[:4])}."
    if missing_names:
        explanation += f" Missing: {', '.join(missing_names[:4])}."
    if quality["keyword_stuffing"]:
        explanation += " Keyword stuffing detected which reduces the score."

    return {
        "atsScore": final_score,
        "matchedRequirements": matched_names,
        "partiallyMatchedRequirements": partial_names,
        "missingRequirements": missing_names,
        "keywordAnalysis": keyword_analysis,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "recommendations": recommendations,
        "explanation": explanation,
        "requirementBreakdown": {
            "matched": matched,
            "partially_matched": partially_matched,
            "missing": missing,
            "job_requirements": job_reqs,
            "resume_quality": quality,
        },
        "hasJobDescription": True,
    }


__all__ = ["extract_job_requirements", "match_requirements", "evaluate_resume_quality", "calculate_ats_score"]