"""
AI Resume Parsing & Candidate Ranking Service
FastAPI + spaCy + scikit-learn
"""
import os
import re
import json
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from experience_dates import find_jobs, find_stated_years

app = FastAPI(
    title="Recruitment AI Service",
    description="Resume parsing and candidate ranking",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lazy-load spaCy model
_nlp = None

SKILL_KEYWORDS = {
    "python", "javascript", "java", "react", "node.js", "nodejs", "express",
    "postgresql", "sql", "mysql", "mongodb", "machine learning", "nlp",
    "docker", "kubernetes", "aws", "azure", "git", "html", "css",
    "typescript", "angular", "vue", "flask", "django", "fastapi",
    "scikit-learn", "tensorflow", "pytorch", "excel", "tableau",
}


def get_nlp():
    global _nlp
    if _nlp is None:
        try:
            import spacy
            _nlp = spacy.load("en_core_web_sm")
        except (ImportError, OSError):
            _nlp = False
    return _nlp if _nlp else None


def extract_text_from_pdf(file_path: str) -> str:
    try:
        import pdfplumber
        text_parts = []
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)
        return "\n".join(text_parts)
    except Exception as e:
        print(f"pdfplumber error: {e}")
        try:
            # Fallback to simple read if pdfplumber fails or it's actually text masquerading as PDF
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        except:
            raise HTTPException(status_code=400, detail=f"PDF parse error: {e}")


def extract_text_from_txt(file_path: str) -> str:
    try:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Text read error: {e}")


def extract_text_from_docx(file_path: str) -> str:
    try:
        import docx
        doc = docx.Document(file_path)
        return "\n".join([p.text for p in doc.paragraphs if p.text])
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"DOCX parse error: {e}")


def has_skill(text_lower: str, skill: str) -> bool:
    """A skill has to be a whole word: "JavaScript" is not Java, and "digital" is not Git.

    Version numbers (HTML5, Python3) and a js ending (ReactJS, Vue.js) still count.
    """
    return re.search(rf"(?<![a-z0-9]){re.escape(skill)}(?:\.?js)?(?![a-z+#])", text_lower) is not None


def extract_skills(text: str) -> list[str]:
    text_lower = text.lower()
    found = set()

    for skill in SKILL_KEYWORDS:
        if has_skill(text_lower, skill):
            found.add(skill.title() if skill != "node.js" else "Node.js")

    nlp = get_nlp()
    if nlp:
        doc = nlp(text[:100000])
        for ent in doc.ents:
            if ent.label_ in ("ORG", "PRODUCT") and len(ent.text) < 30:
                token = ent.text.strip()
                if token.lower() in SKILL_KEYWORDS:
                    found.add(token)

    return sorted(found)


def extract_education(text: str) -> list[dict]:
    education = []
    patterns = [
        r"(B\.?S\.?c?\.?|B\.?A\.?|M\.?S\.?c?\.?|M\.?A\.?|B\.?Tech|M\.?Tech|Ph\.?D\.?)[\s,]*([\w\s&]+)?[\s,]*([\w\s]+)?[\s,]*(\d{4})?",
        r"([\w\s]+ University|[\w\s]+ Institute|[\w\s]+ College)[\s,]*(\d{4})?",
    ]
    for line in text.split("\n"):
        line = line.strip()
        if not line:
            continue
        for pattern in patterns:
            match = re.search(pattern, line, re.IGNORECASE)
            if match:
                education.append({
                    "institution": match.group(0)[:100],
                    "degree": match.group(1) if match.lastindex >= 1 else None,
                    "field": None,
                    "year": int(match.group(match.lastindex)) if match.lastindex and match.group(match.lastindex) and match.group(match.lastindex).isdigit() else None,
                })
                break
    return education[:5]


def extract_experience(text: str) -> list[dict]:
    experience = []
    for job in find_jobs(text):
        line = job.pop("line")
        experience.append({
            "title": line[:80],
            "company": "Extracted from resume",
            "description": line[:200],
            **job,
        })
    return experience


def parse_resume_text(text: str) -> dict:
    skills = extract_skills(text)
    education = extract_education(text)
    experience = extract_experience(text)

    years_pattern = re.search(r"(\d+)\+?\s*years?", text, re.I)
    total_experience = f"{years_pattern.group(1)} years" if years_pattern else "Not specified"

    return {
        "skills": skills,
        "education": education,
        "experience": experience,
        "stated_years": find_stated_years(text),
        "total_experience": total_experience,
        "raw_text": text[:5000],
    }


class ParseRequest(BaseModel):
    file_path: str


class RankRequest(BaseModel):
    application_id: str
    job_requirements: dict
    candidate_profile: dict


@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-service", "spacy_loaded": get_nlp() is not None}


@app.post("/parse-resume")
def parse_resume(req: ParseRequest):
    file_path = req.file_path
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")

    ext = Path(file_path).suffix.lower()
    if ext == ".pdf":
        text = extract_text_from_pdf(file_path)
    elif ext == ".docx":
        text = extract_text_from_docx(file_path)
    elif ext in (".txt", ".doc"):
        text = extract_text_from_txt(file_path)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text extracted from resume")

    return parse_resume_text(text)


@app.post("/rank-candidate")
def rank_candidate(req: RankRequest):
    """AI-enhanced ranking: Skill 50% + Experience 30% + Education 20%"""
    job_skills = set(s.lower() for s in req.job_requirements.get("required_skills", []))
    candidate_skills = set(s.lower() for s in req.candidate_profile.get("skills", []))

    matched = job_skills & candidate_skills if job_skills else set()
    if job_skills:
        skill_score = (len(matched) / len(job_skills)) * 100
    else:
        skill_score = 50.0

    min_exp = float(req.job_requirements.get("min_experience_years", 0))
    candidate_exp = float(req.candidate_profile.get("experience_years", 0))
    if min_exp > 0:
        exp_score = min(100, (candidate_exp / min_exp) * 100)
    else:
        exp_score = 80.0 if candidate_exp > 0 else 50.0

    edu_count = len(req.candidate_profile.get("education", []))
    edu_score = min(100, edu_count * 33.33)

    overall = round(skill_score * 0.50 + exp_score * 0.30 + edu_score * 0.20, 2)

    return {
        "application_id": req.application_id,
        "skill_match_score": round(skill_score, 2),
        "experience_score": round(exp_score, 2),
        "education_score": round(edu_score, 2),
        "overall_score": overall,
        "ranking_details": {
            "matched_skills": list(matched) if job_skills else [],
            "formula": "Skill 50% + Experience 30% + Education 20%",
        },
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
