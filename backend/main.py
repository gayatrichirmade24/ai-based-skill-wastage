from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import interview_routes as mock_interview_routes
from routes import (
    user_routes,
    resume_routes,
    analysis_routes,
    career_roadmap_routes,
    chat_routes,
)

app = FastAPI(title="Skill Wastage Score API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(user_routes.router, tags=["Users"])
app.include_router(resume_routes.router, tags=["Resume"])
app.include_router(analysis_routes.router, tags=["Analysis"])
app.include_router(mock_interview_routes.router, tags=["Mock Interview"])
app.include_router(
    career_roadmap_routes.router,
    tags=["Career Roadmap"]
)
app.include_router(chat_routes.router, tags=["AI Career Assistant"])



@app.get("/")
def home():
    return {"message": "Skill Wastage Score Backend Running"}
