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

const applyToJob = async (req, res, next) => {
  const client = await db.getClient();
  let began = false;
  try {
    const { jobId, resumeId, coverLetter } = req.body;

    if (!jobId || !resumeId) {
      return res.status(400).json({ error: 'jobId and resumeId are required' });
    }

    const candidateResult = await client.query(
      'SELECT candidate_id FROM candidates WHERE user_id = $1',
      [req.user.user_id]
    );
    if (!candidateResult.rows[0]) {
      return res.status(403).json({ error: 'Candidate profile required' });
    }
    const candidateId = candidateResult.rows[0].candidate_id;

    await client.query('BEGIN');
    began = true;
    await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');

    const appResult = await client.query(
      `SELECT submit_application($1::uuid, $2::uuid, $3::uuid, $4) AS application_id`,
      [jobId, candidateId, resumeId, coverLetter || null]
    );
    const applicationId = appResult.rows[0].application_id;

    await client.query(`SELECT calculate_candidate_score($1::uuid)`, [applicationId]);

    await client.query('COMMIT');
    began = false;

    const scoreResult = await db.query(
      'SELECT * FROM candidate_scores WHERE application_id = $1',
      [applicationId]
    );

    res.status(201).json({
      message: 'Application submitted',
      applicationId,
      score: scoreResult.rows[0] || null,
    });
  } catch (err) {
    if (began) await client.query('ROLLBACK').catch(() => {});
    if (err.message?.includes('Already applied')) {
      return res.status(409).json({ error: 'You have already applied to this job' });
    }
    if (err.message?.includes('not open')) {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  } finally {
    client.release();
  }
};

const getMyApplications = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT a.*, j.title AS job_title, j.department, j.required_skills,
              cs.overall_score, cs.skill_match_score, cs.experience_score, cs.education_score, cs.ranking_details,
              r.parsed_content->'skills' AS candidate_skills,
              r.parsed_content->'parsing_meta'->>'source' AS parsing_source,
              r.parsed_content->'parsing_meta'->>'confidence' AS parsing_confidence
       FROM applications a
       JOIN jobs j ON j.job_id = a.job_id
       JOIN candidates c ON c.candidate_id = a.candidate_id
       LEFT JOIN candidate_scores cs ON cs.application_id = a.application_id
       LEFT JOIN resumes r ON r.resume_id = a.resume_id
       WHERE c.user_id = $1
       ORDER BY a.applied_at DESC`,
      [req.user.user_id]
    );
    res.json(result.rows.map(enrichRankingRow));
  } catch (err) {
    next(err);
  }
};

const getJobApplications = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT vcr.*, j.required_skills,
              r.parsed_content->'skills' AS candidate_skills,
              r.parsed_content->'parsing_meta'->>'source' AS parsing_source,
              r.parsed_content->'parsing_meta'->>'confidence' AS parsing_confidence
       FROM v_candidate_rankings vcr
       JOIN jobs j ON j.job_id = vcr.job_id
       LEFT JOIN resumes r
         ON r.candidate_id = vcr.candidate_id
        AND r.is_active = TRUE
       WHERE vcr.job_id = $1
       ORDER BY vcr.rank_position`,
      [req.params.jobId]
    );
    res.json(result.rows.map(enrichRankingRow));
  } catch (err) {
    next(err);
  }
};

const updateApplicationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const result = await db.query(
      `UPDATE applications SET status = $1
       WHERE application_id = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Application not found' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const recalculateScore = async (req, res, next) => {
  try {
    await db.query(`SELECT calculate_candidate_score($1::uuid)`, [req.params.id]);
    const result = await db.query(
      'SELECT * FROM candidate_scores WHERE application_id = $1',
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  applyToJob,
  getMyApplications,
  getJobApplications,
  updateApplicationStatus,
  recalculateScore,
};
