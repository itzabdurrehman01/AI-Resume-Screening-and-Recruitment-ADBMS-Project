# AI-Powered Resume Screening & Recruitment Management System

**ADBMS Project** — React, Node.js, PostgreSQL, Python NLP

Enterprise recruitment platform with AI resume parsing, candidate ranking, PostgreSQL full-text search, triggers, stored procedures, materialized views, and analytics dashboards.

## Architecture

```
React Frontend (3000) → Node.js API (5000) → PostgreSQL
                              ↓
                      Python AI Service (8000)
```

## Project Structure

```
├── database/          # PostgreSQL schema, triggers, procedures, views
├── server/            # Node.js + Express API
├── ai-service/        # Python FastAPI + NLP
├── client/            # React + Vite frontend
└── docs/              # ERD, query optimization, project report
```

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Python 3.10+
- (Optional) spaCy model: `python -m spacy download en_core_web_sm`

## Quick Start (Windows — one click)

Double-click **`start-app.bat`** in the project folder.

It will:
1. Install dependencies (first run only)
2. Set up the database (first run only)
3. Open 3 windows: Database, API, Frontend
4. Open http://localhost:3000 in your browser

To stop everything, run **`stop-app.bat`**.

## Database

This project uses **PostgreSQL**.

| Setting | Value |
|---------|--------|
| Engine | **PostgreSQL 18** (embedded via npm for local dev) |
| Database name | `recruitment_db` |
| Host / Port | `localhost:15432` |
| User / Password | `postgres` / `password` |
| Data files on disk | `data/pg/` (project folder) |
| Connection string | `postgresql://postgres:password@localhost:15432/recruitment_db` |

All users, jobs, resumes, applications, scores, and audit logs are stored in PostgreSQL tables (see `database/schema.sql`). You can switch to a full PostgreSQL install by changing `DATABASE_URL` in `server/.env` and running `npm run db:init` in `server/`.

## Manual Start

### 1. Database (automatic embedded PostgreSQL — no separate install needed)

```bash
cd server
npm install
npm run db:setup    # First time only: downloads PG + creates schema
npm run db:start    # Keep running in a separate terminal
```

Or use your own PostgreSQL and set `DATABASE_URL` in `server/.env`, then run `npm run db:init`.

### 2. Backend API

```bash
cd server
npm install
npm run dev
```

API: http://localhost:5000/api/health

### 3. AI Service

```bash
cd ai-service
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
python -m spacy download en_core_web_sm   # optional
python main.py
```

AI: http://localhost:8000/health

### 4. Frontend

```bash
cd client
npm install
npm run dev
```

App: http://localhost:3000

## Publishing to GitHub

To publish this workspace to a new GitHub repository, use the helper scripts in `scripts/`.

PowerShell (Windows):
```powershell
cd "d:\Important Documents\ADBMS Project"
scripts\create_github_repo.ps1
```

Bash (macOS / Linux / WSL):
```bash
cd "d:\Important Documents\ADBMS Project"
./scripts/create_github_repo.sh
```

Both scripts will try to use the GitHub CLI (`gh`). If `gh` is not installed, the scripts will print the git commands to run manually.

## User Roles

| Role | Capabilities |
|------|-------------|
| **Candidate** | Register, upload resume, apply to jobs, view application status & AI scores |
| **HR/Admin** | Post jobs, full-text resume search, view rankings, analytics dashboard |

## PostgreSQL ADBMS Features

| Feature | File |
|---------|------|
| 3NF Schema | `database/schema.sql` |
| Indexes (B-tree + GIN) | `database/schema.sql` |
| Full-text search | `database/stored_procedures.sql` |
| Triggers & audit logs | `database/triggers.sql` |
| Stored functions | `database/stored_procedures.sql` |
| Views & materialized views | `database/views.sql` |
| Transactions | `server/controllers/applicationController.js` |
| Query optimization docs | `docs/QUERY_OPTIMIZATION.md` |

## AI Ranking Formula

| Factor | Weight |
|--------|--------|
| Skill match | 50% |
| Experience | 30% |
| Education | 20% |

Experience is counted from the job dates in the resume. Overlapping jobs count once. If a resume has no job dates, the number of years it states is used instead.

Resumes uploaded before job dates were saved have to be uploaded again. On an existing database, run `database/stored_procedures.sql` once to update the scoring function.

## Tests

```bash
cd server && npm test
cd ai-service && python test_resume.py
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login (JWT) |
| POST | `/api/resumes/upload` | Upload & parse resume |
| GET | `/api/jobs` | List jobs |
| POST | `/api/jobs` | Create job (HR) |
| POST | `/api/applications` | Apply to job |
| GET | `/api/search/resumes?q=` | Full-text resume search |
| GET | `/api/analytics/dashboard` | HR analytics |
| GET | `/api/analytics/rankings` | Candidate rankings |

## Backup

```bash
pg_dump -U postgres -d recruitment_db -F c -f backup.dump
pg_restore -U postgres -d recruitment_db -c backup.dump
```

## Documentation

- [ER Diagram](docs/ERD.md)
- [Query Optimization](docs/QUERY_OPTIMIZATION.md)
- [Project Report](docs/PROJECT_REPORT.md)

## Development Timeline

| Week | Focus |
|------|-------|
| 1 | Planning + ERD |
| 2 | PostgreSQL schema |
| 3-5 | Backend + Auth + Uploads |
| 6-7 | AI parsing + Ranking |
| 8-9 | Frontend dashboards |
| 10 | Full-text search |
| 11-12 | Testing + Documentation |

## License

Academic project — ADBMS coursework.
