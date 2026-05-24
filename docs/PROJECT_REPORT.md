# Project Report

## Title
**AI-Powered Resume Screening and Recruitment Management System using React, Node.js, PostgreSQL, and NLP**

## Problem Statement
Traditional recruitment processes involve manual resume screening, inconsistent candidate evaluation, and slow search across large applicant pools. HR teams need intelligent tools to parse resumes, rank candidates objectively, and leverage database-level search and analytics.

## Solution
A full-stack recruitment platform with:
- React frontend for candidates and HR
- Node.js/Express REST API with JWT authentication
- PostgreSQL with advanced ADBMS features
- Python FastAPI AI service for NLP resume parsing and ranking

## Architecture

```
React Frontend (port 3000)
        ↓ HTTP
Node.js Express API (port 5000)
        ↓                    ↓ HTTP
PostgreSQL Database    Python AI Service (port 8000)
```

## PostgreSQL Advanced Features Implemented

| Feature | Implementation |
|---------|------------------|
| Full-text search | `to_tsvector`, `to_tsquery`, GIN indexes, `search_resumes()` |
| Triggers | Audit logging, search vector updates, notifications |
| Stored procedures/functions | `calculate_candidate_score`, `submit_application` |
| Transactions | Serializable isolation on application submit |
| Views | `v_candidate_rankings`, `v_application_analytics`, etc. |
| Materialized views | `mv_dashboard_stats` with refresh procedure |
| Indexing | B-tree + GIN indexes on key columns |
| JSONB | `parsed_content`, `required_skills`, `ranking_details` |
| Audit logging | `audit_logs` + triggers |

## AI Ranking Formula
- **Skill Match:** 50%
- **Experience:** 30%
- **Education:** 20%

## Security
- bcrypt password hashing (12 rounds)
- JWT bearer authentication
- Role-based access (candidate, hr, admin)
- Transaction-safe application submission

## Database Schema
See `database/schema.sql` and `docs/ERD.md`.

## Sample SQL Queries
See `database/stored_procedures.sql`, `database/views.sql`, and `docs/QUERY_OPTIMIZATION.md`.
