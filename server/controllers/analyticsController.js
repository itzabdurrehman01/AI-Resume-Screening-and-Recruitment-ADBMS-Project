const db = require('../config/db');

function toLowerSet(arr) {
  return new Set((arr || []).map((x) => String(x).toLowerCase()));
}

function enrichRankingRow(row) {
  const requiredSkills = Array.isArray(row.required_skills)
    ? row.required_skills.map((s) => String(s))
    : [];
  const candidateSkills = Array.isArray(row.candidate_skills)
    ? row.candidate_skills.map((s) => String(s))
    : [];

  const candidateSet = toLowerSet(candidateSkills);
  const matched = requiredSkills.filter((s) => candidateSet.has(String(s).toLowerCase()));
  const missing = requiredSkills.filter((s) => !candidateSet.has(String(s).toLowerCase()));

  return {
    ...row,
    matched_skills: matched,
    missing_skills: missing,
    required_skills: requiredSkills,
    candidate_skills: candidateSkills,
  };
}

const getDashboard = async (req, res, next) => {
  try {
    try {
      await db.query('SELECT refresh_dashboard_stats()');
    } catch {
      try {
        await db.query('REFRESH MATERIALIZED VIEW mv_dashboard_stats');
      } catch {
        /* view may be empty on first run */
      }
    }

    const [stats, monthly, topSkills, applications] = await Promise.all([
      db.query('SELECT * FROM mv_dashboard_stats').catch(() => ({ rows: [{}] })),
      db.query('SELECT * FROM v_monthly_applications LIMIT 12'),
      db.query('SELECT * FROM v_top_skills LIMIT 10'),
      db.query('SELECT * FROM v_application_analytics'),
    ]);

    res.json({
      stats: stats.rows[0],
      monthlyTrends: monthly.rows,
      topSkills: topSkills.rows,
      jobAnalytics: applications.rows,
    });
  } catch (err) {
    next(err);
  }
};

const getRankings = async (req, res, next) => {
  try {
    const { jobId } = req.query;
    let result;
    if (jobId) {
      result = await db.query(
        `SELECT vcr.*, j.required_skills,
                r.parsed_content->'skills' AS candidate_skills,
                r.parsed_content->'parsing_meta'->>'source' AS parsing_source,
                r.parsed_content->'parsing_meta'->>'confidence' AS parsing_confidence
         FROM v_candidate_rankings vcr
         JOIN jobs j ON j.job_id = vcr.job_id
         LEFT JOIN resumes r ON r.candidate_id = vcr.candidate_id AND r.is_active = TRUE
         WHERE vcr.job_id = $1
         ORDER BY vcr.rank_position LIMIT 50`,
        [jobId]
      );
    } else {
      result = await db.query(
        `SELECT vcr.*, j.required_skills,
                r.parsed_content->'skills' AS candidate_skills,
                r.parsed_content->'parsing_meta'->>'source' AS parsing_source,
                r.parsed_content->'parsing_meta'->>'confidence' AS parsing_confidence
         FROM v_candidate_rankings vcr
         JOIN jobs j ON j.job_id = vcr.job_id
         LEFT JOIN resumes r ON r.candidate_id = vcr.candidate_id AND r.is_active = TRUE
         ORDER BY vcr.overall_score DESC NULLS LAST LIMIT 50`
      );
    }
    res.json(result.rows.map(enrichRankingRow));
  } catch (err) {
    next(err);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT al.*, u.email, u.full_name
       FROM audit_logs al
       LEFT JOIN users u ON u.user_id = al.user_id
       ORDER BY al.created_at DESC LIMIT 100`
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboard, getRankings, getAuditLogs };
