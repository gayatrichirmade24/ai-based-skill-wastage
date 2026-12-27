# SkillNirva AI 🚀
### AI-Powered Career Intelligence Platform

SkillNirva AI is an intelligent career development platform that helps users analyze their resumes, identify skill gaps, evaluate job compatibility, improve ATS readiness, and discover personalized career opportunities.

It combines AI-powered resume analysis, skill utilization insights, career recommendations, learning roadmaps, mock interviews, and an interactive career assistant.

## ✨ Features

- **User Authentication:** Firebase email/password and Google Sign-In.
- **Resume Analysis:** Upload PDF resumes and extract professional skills.
- **Skill Intelligence:** Identify matched, missing, and underutilized skills.
- **Skill Wastage Analysis:** Understand how effectively existing skills align with career goals.
- **Job-Fit Analysis:** Evaluate compatibility with target job roles.
- **ATS Analysis:** Analyze resumes against job descriptions and estimate ATS readiness.
- **Career Recommendations:** Discover suitable roles and job opportunities.
- **Career Roadmaps:** Generate personalized learning plans and track progress.
- **Mock Interviews:** Practice role-specific interviews and receive feedback.
- **AI Career Assistant:** Get context-aware career guidance.
- **Reports and History:** Access saved analyses, interview results, and downloadable reports.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, FastAPI |
| Database | MongoDB |
| Authentication | Firebase |
| AI Integration | Google Gemini API |
| Job Search | Adzuna, RapidAPI |
| API Documentation | Swagger UI |

## 📁 Project Structure

```text
SkillNirva-AI/
│
├── backend/
│   ├── datasets/
│   ├── routes/
│   ├── testdata/
│   ├── evaluate_accuracy.py
│   ├── main.py
│   └── requirements.txt
│
├── public/
├── scripts/
│
├── src/
│   ├── components/
│   ├── context/
│   └── pages/
│
├── DFD_DIAGRAM.md
├── ER_DIAGRAM.md
├── PROJECT_REPORT.md
├── package.json
└── README.md
```

## ⚙️ Requirements

- Node.js and npm
- Python 3.10+
- MongoDB
- Firebase project
- Optional: Gemini, Adzuna, and RapidAPI credentials

## 🚀 Installation and Setup

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd SkillNirva-AI
```

### 2. Install Frontend Dependencies

```bash
npm install
```

### 3. Configure Firebase

Configure your Firebase project in:

```text
src/context/AuthContext.jsx
```

Enable Email/Password and Google authentication in Firebase Console.

### 4. Set Up Backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment.

**Windows:**
```powershell
.\.venv\Scripts\Activate.ps1
```

**macOS/Linux:**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

### 5. Start Backend

Ensure MongoDB is running, then execute:

```bash
python -m uvicorn main:app --reload
```

Backend: `http://127.0.0.1:8000`

### 6. Start Frontend

Open another terminal in the project root:

```bash
npm run dev
```

Frontend: `http://localhost:5173`

## 🔑 Environment Variables

Optional API integrations can be configured using environment variables.

**Windows PowerShell:**

```powershell
$env:GEMINI_API_KEY = "your-key"
$env:GEMINI_MODEL = "your-enabled-model"
$env:ADZUNA_APP_ID = "your-app-id"
$env:ADZUNA_APP_KEY = "your-app-key"
$env:RAPIDAPI_KEY = "your-key"
```

Provider keys are optional. Supported features use local dataset fallbacks when live providers are unavailable.

The backend reads environment variables directly and does not automatically load a `.env` file.

**Never commit API keys, credentials, or user resumes to GitHub.**

## 📡 API Documentation

Once the backend is running, access interactive API documentation at:

`http://127.0.0.1:8000/docs`

## 🧪 Quality Checks

Run from the project root:

```bash
npm run build
npm run lint
```

## 📊 Evaluation

Run the backend evaluation:

```bash
cd backend
python evaluate_accuracy.py
```

Evaluation files:

- `evaluate_accuracy.py`
- `testdata/accuracy_testdata.json`

The reported **98.66% average** represents the unweighted mean of five feature-level metrics on a small labeled test set. It is not a measure of overall real-world accuracy or a guarantee of hiring success.

## 📚 Documentation

- `PROJECT_REPORT.md` – Project report
- `DFD_DIAGRAM.md` – Data Flow Diagram
- `ER_DIAGRAM.md` – Entity Relationship Diagram

---

**SkillNirva AI — Discover Your Skills. Identify Your Potential. Navigate Your Career.** 🚀
