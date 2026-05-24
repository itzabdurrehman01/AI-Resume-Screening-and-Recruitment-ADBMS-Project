-- Run these in pgAdmin (Query Tool) on database: recruitment_db
-- Or: psql -h localhost -p 5432 -U postgres -d recruitment_db -f supervisor_queries.sql

-- ============ USERS & REGISTRATIONS ============
SELECT u.user_id, u.email, u.full_name, r.role_name, u.is_active, u.created_at, u.last_login
FROM users u
JOIN roles r ON r.role_id = u.role_id
ORDER BY u.created_at DESC;

-- ============ CANDIDATES ============
SELECT c.candidate_id, u.email, u.full_name, c.phone, c.location, c.created_at
FROM candidates c
JOIN users u ON u.user_id = c.user_id;

-- ============ RESUMES (metadata + parsed skills) ============
SELECT r.resume_id, u.full_name, r.file_name, r.file_path, r.file_size, r.uploaded_at, r.is_active,
       r.parsed_content->'skills' AS extracted_skills
FROM resumes r
JOIN candidates c ON c.candidate_id = r.candidate_id
JOIN users u ON u.user_id = c.user_id
ORDER BY r.uploaded_at DESC;

-- ============ JOBS ============
SELECT j.job_id, j.title, j.department, j.status, j.required_skills, u.full_name AS posted_by, j.created_at
FROM jobs j
JOIN users u ON u.user_id = j.posted_by
ORDER BY j.created_at DESC;

-- ============ APPLICATIONS + AI SCORES ============
SELECT * FROM v_candidate_rankings ORDER BY job_title, rank_position;

-- ============ AUDIT LOG (logins, uploads) ============
SELECT al.created_at, u.email, al.action, al.entity_type, al.entity_id, al.details
FROM audit_logs al
LEFT JOIN users u ON u.user_id = al.user_id
ORDER BY al.created_at DESC
LIMIT 50;

-- ============ DASHBOARD STATS ============
SELECT * FROM mv_dashboard_stats;
SELECT * FROM v_top_skills LIMIT 10;
