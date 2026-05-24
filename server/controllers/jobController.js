const db = require('../config/db');

const createJob = async (req, res, next) => {
  try {
    const {
      title, description, department, location, employmentType,
      minExperienceYears, salaryMin, salaryMax, requiredSkills, closingDate,
    } = req.body;

    const result = await db.query(
      `INSERT INTO jobs (posted_by, title, description, department, location,
        employment_type, min_experience_years, salary_min, salary_max,
        required_skills, closing_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        req.user.user_id, title, description, department, location,
        employmentType || 'full-time', minExperienceYears || 0,
        salaryMin, salaryMax, JSON.stringify(requiredSkills || []), closingDate,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const getJobs = async (req, res, next) => {
  try {
    const { status = 'open', limit = 50, offset = 0 } = req.query;
    const result = await db.query(
      `SELECT j.*, u.full_name AS posted_by_name
       FROM jobs j
       JOIN users u ON u.user_id = j.posted_by
       WHERE ($1::text IS NULL OR j.status = $1)
       ORDER BY j.created_at DESC
       LIMIT $2 OFFSET $3`,
      [status === 'all' ? null : status, limit, offset]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

const getJobById = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT j.*, u.full_name AS posted_by_name
       FROM jobs j JOIN users u ON u.user_id = j.posted_by
       WHERE j.job_id = $1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const updateJob = async (req, res, next) => {
  try {
    const { status, title, description } = req.body;
    const result = await db.query(
      `UPDATE jobs SET
        status = COALESCE($1, status),
        title = COALESCE($2, title),
        description = COALESCE($3, description)
       WHERE job_id = $4 AND posted_by = $5
       RETURNING *`,
      [status, title, description, req.params.id, req.user.user_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found or unauthorized' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const deleteJob = async (req, res, next) => {
  try {
    const result = await db.query(
      `UPDATE jobs SET status = 'closed' WHERE job_id = $1 AND posted_by = $2 RETURNING job_id`,
      [req.params.id, req.user.user_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Job not found' });
    res.json({ message: 'Job closed successfully' });
  } catch (err) {
    next(err);
  }
};

module.exports = { createJob, getJobs, getJobById, updateJob, deleteJob };
