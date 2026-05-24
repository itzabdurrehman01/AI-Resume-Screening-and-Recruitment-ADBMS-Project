-- Views and Materialized Views for Analytics

-- Application analytics view
CREATE OR REPLACE VIEW v_application_analytics AS
SELECT
    j.job_id,
    j.title AS job_title,
    j.department,
    COUNT(a.application_id) AS total_applications,
    COUNT(*) FILTER (WHERE a.status = 'pending') AS pending_count,
    COUNT(*) FILTER (WHERE a.status = 'shortlisted') AS shortlisted_count,
    COUNT(*) FILTER (WHERE a.status = 'hired') AS hired_count,
    COUNT(*) FILTER (WHERE a.status = 'rejected') AS rejected_count,
    ROUND(AVG(cs.overall_score), 2) AS avg_score
FROM jobs j
LEFT JOIN applications a ON a.job_id = j.job_id
LEFT JOIN candidate_scores cs ON cs.application_id = a.application_id
GROUP BY j.job_id, j.title, j.department;

-- Candidate ranking view per job
CREATE OR REPLACE VIEW v_candidate_rankings AS
SELECT
    a.application_id,
    a.job_id,
    j.title AS job_title,
    a.candidate_id,
    u.full_name AS candidate_name,
    u.email,
    a.status,
    cs.overall_score,
    cs.skill_match_score,
    cs.experience_score,
    cs.education_score,
    cs.ranking_details,
    a.applied_at,
    RANK() OVER (PARTITION BY a.job_id ORDER BY cs.overall_score DESC NULLS LAST) AS rank_position
FROM applications a
JOIN jobs j ON j.job_id = a.job_id
JOIN candidates c ON c.candidate_id = a.candidate_id
JOIN users u ON u.user_id = c.user_id
LEFT JOIN candidate_scores cs ON cs.application_id = a.application_id;

-- Monthly application trends
CREATE OR REPLACE VIEW v_monthly_applications AS
SELECT
    DATE_TRUNC('month', applied_at) AS month,
    COUNT(*) AS application_count,
    COUNT(DISTINCT candidate_id) AS unique_candidates,
    COUNT(DISTINCT job_id) AS jobs_with_applications
FROM applications
GROUP BY DATE_TRUNC('month', applied_at)
ORDER BY month DESC;

-- Top skills across candidates
CREATE OR REPLACE VIEW v_top_skills AS
SELECT
    s.skill_name,
    s.category,
    COUNT(cs.candidate_id) AS candidate_count
FROM skills s
JOIN candidate_skills cs ON cs.skill_id = s.skill_id
GROUP BY s.skill_id, s.skill_name, s.category
ORDER BY candidate_count DESC;

-- HR dashboard summary
CREATE OR REPLACE VIEW v_hr_dashboard AS
SELECT
    (SELECT COUNT(*) FROM jobs WHERE status = 'open') AS open_jobs,
    (SELECT COUNT(*) FROM applications WHERE status = 'pending') AS pending_applications,
    (SELECT COUNT(*) FROM candidates) AS total_candidates,
    (SELECT COUNT(*) FROM applications
     WHERE applied_at >= DATE_TRUNC('month', CURRENT_DATE)) AS applications_this_month,
    (SELECT COUNT(*) FROM resumes WHERE is_active = TRUE) AS active_resumes;

-- Materialized view for fast dashboard loading
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_dashboard_stats AS
SELECT
    (SELECT COUNT(*) FROM jobs WHERE status = 'open') AS open_jobs,
    (SELECT COUNT(*) FROM jobs WHERE status = 'closed') AS closed_jobs,
    (SELECT COUNT(*) FROM applications) AS total_applications,
    (SELECT COUNT(*) FROM candidates) AS total_candidates,
    (SELECT COUNT(*) FROM users WHERE is_active = TRUE) AS active_users,
    (SELECT ROUND(AVG(overall_score), 2) FROM candidate_scores) AS avg_candidate_score,
    NOW() AS refreshed_at;

-- Single-row MV: constant expression unique index enables REFRESH CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_dashboard_stats ON mv_dashboard_stats ((1));

-- Refresh function for materialized view
CREATE OR REPLACE FUNCTION refresh_dashboard_stats()
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    REFRESH MATERIALIZED VIEW mv_dashboard_stats;
END;
$$;
