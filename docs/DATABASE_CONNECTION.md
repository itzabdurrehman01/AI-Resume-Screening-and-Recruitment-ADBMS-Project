# Database Connection — Your Laptop PostgreSQL

## What you have installed

| Service | Port | Version |
|---------|------|---------|
| **postgresql-x64-16** (use this) | **5432** | PostgreSQL 16.4 |
| postgresql-x64-18 | 5433 | PostgreSQL 18 |

The app is configured to use **PostgreSQL 16 on port 5432**.

## Connection settings (pgAdmin)

| Field | Value |
|-------|--------|
| Host | `localhost` |
| Port | `5432` |
| Database | `recruitment_db` |
| Username | `postgres` |
| Password | Your install password (detected: often `admin` on this PC) |

## Where data is stored

### In PostgreSQL (`recruitment_db`)

| Data | Table(s) |
|------|----------|
| Logins / registrations | `users`, `roles`, `candidates` |
| Passwords | `users.password_hash` only (bcrypt, not readable) |
| Resumes (metadata + parsed text) | `resumes`, `skills`, `candidate_skills`, `education`, `experience` |
| Jobs | `jobs`, `job_skills` |
| Applications | `applications`, `candidate_scores` |
| Activity log | `audit_logs` |
| Notifications | `notifications` |

### On disk (files)

| Data | Folder |
|------|--------|
| Uploaded CV/PDF files | `server/uploads/` |

### PostgreSQL data files (system)

Windows service data directory (managed by PostgreSQL, not edited manually):

```
C:\Program Files\PostgreSQL\16\data\
```

## Show data to supervisor

1. **pgAdmin** → Servers → PostgreSQL 16 → Databases → `recruitment_db` → Query Tool  
2. Open and run: `database/supervisor_queries.sql`  
3. Or demo the **website** after `start-app.bat` (data reads from same database)

## App configuration

File: `server/.env`

```
DATABASE_URL=postgresql://postgres:admin@localhost:5432/recruitment_db
```

Change `admin` if your postgres password is different.

## Commands

```powershell
cd server
node scripts/detectDb.js YOUR_PASSWORD    # find working port/password
node scripts/initLocalDb.js               # create tables if missing
node scripts/initLocalDb.js --reset       # rebuild all tables (deletes data)
npm run dev                               # start API (uses .env)
```
