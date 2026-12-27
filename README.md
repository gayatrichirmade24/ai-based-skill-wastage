# SkillNirva AI

SkillNirva AI is a career-intelligence web application that combines profile and resume analysis, skill utilization insights, job-fit and ATS guidance, career recommendations, learning roadmaps, mock interviews, and a career assistant.

## What It Does

- Authenticates users with Firebase email/password and Google sign-in.
- Stores a per-user career profile and accepts PDF resumes.
- Extracts resume text and skills, then compares them with the current role or a supplied job description.
- Shows matched, missing, and underused skills with explainable skill-wastage and job-fit scores.
- Provides ATS analysis for a supplied job description, or estimated role-based ATS readiness when one is not supplied.
- Recommends roles and displays job-market insights from available live providers with local dataset fallback.
- Generates role-specific career roadmaps and supports progress tracking.
- Offers configurable mock interviews with feedback and saved results.
- Provides a context-aware career assistant, activity history, and printable/downloadable analysis reports.

Scores and recommendations are guidance based on the inputs and project rules; they are not hiring guarantees. The reported 98.66% average is based on small labeled feature test sets. See `backend/evaluate_accuracy.py` and `backend/testdata/accuracy_testdata.json` for the evaluation procedure and cases.

## Project Layout

```text
.
|-- backend/              FastAPI API, analysis logic, and data
|   |-- datasets/         Job-market and occupation data for fallback
|   |-- routes/           User, resume, analysis, roadmap, and chat endpoints
|   `-- testdata/         Labeled evaluation cases
|-- DFD_DIAGRAM.md        Data-flow diagram documentation
|-- ER_DIAGRAM.md         Database entity-relationship documentation
|-- PROJECT_REPORT.md     Project report
|-- public/               Static assets served by Vite
|-- scripts/              Project helper scripts
`-- src/                  React application
    |-- components/       Shared navigation, chat, route, and feedback UI
    |-- context/          Authentication context
    `-- pages/            Homepage and product modules
```

Generated build output, temporary imports, local environment files, and private or generated demo artifacts are intentionally excluded from Git.

## Requirements

- Node.js and npm
- Python 3.10 or newer
- MongoDB running locally or a configured MongoDB service
- A Firebase project configured in `src/context/AuthContext.jsx`
- Optional Gemini and job-search provider keys for AI and live-market integrations

## Run Locally

### Frontend

From the project root, open a terminal and run:

```powershell
npm install
npm run dev
```

Vite normally serves the app at `http://localhost:5173`.

### Backend

In a second terminal, from the project root, run:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Make sure MongoDB is running before using features that save backend data. The API is available at `http://127.0.0.1:8000`; interactive API documentation is at `http://127.0.0.1:8000/docs`.

The backend reads optional provider settings from the process environment. Set keys in the same terminal before starting the backend; never commit real keys:

```powershell
$env:GEMINI_API_KEY = "your-key"
$env:GEMINI_MODEL = "your-enabled-model"
$env:ADZUNA_APP_ID = "your-app-id"
$env:ADZUNA_APP_KEY = "your-app-key"
$env:RAPIDAPI_KEY = "your-key"
```

`backend/.env.example` documents the Gemini variables. The current backend reads environment variables directly and does not automatically load a `.env` file. Provider keys are optional; unavailable live sources use the local dataset fallback where supported.

## Quality Checks

From the project root:

```powershell
npm run build
npm run lint
```

The build creates `dist/`, which is generated output and should not be committed.

## Evaluation

Run the labeled test-data evaluation from the backend directory:

```powershell
python evaluate_accuracy.py
```

The reported feature metrics are skill-extraction average F1 and category/top-1 accuracy for ATS, recommendations, skill wastage, and job fit. The 98.66% figure is the unweighted mean of these five metrics on the current small test set, not a broad real-world system accuracy claim.

## Data and Secrets

- Keep `backend/.env`, API keys, credentials, and user resumes out of version control.
- The datasets in `backend/datasets/` are used for local market fallback and role/skill information. Retain their original source and license notices when redistributing them.
- Do not add generated user reports or real candidate information to the public repository.
