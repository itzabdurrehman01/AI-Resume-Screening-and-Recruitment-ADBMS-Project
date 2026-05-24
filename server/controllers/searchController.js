const db = require('../config/db');

const searchResumes = async (req, res, next) => {
  try {
    const { q, limit = 20 } = req.query;
    if (!q) return res.status(400).json({ error: 'Search query required' });

    const result = await db.query(
      'SELECT * FROM search_resumes($1, $2)',
      [q, parseInt(limit, 10)]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

const searchJobs = async (req, res, next) => {
  try {
    const { q, limit = 20 } = req.query;
    if (!q) return res.status(400).json({ error: 'Search query required' });

    const result = await db.query(
      'SELECT * FROM search_jobs($1, $2)',
      [q, parseInt(limit, 10)]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

const filterCandidates = async (req, res, next) => {
  try {
    const { skill, location, minScore } = req.query;
    let query = `
      SELECT DISTINCT c.candidate_id, u.full_name, u.email, c.location,
             ARRAY_AGG(DISTINCT s.skill_name) AS skills
      FROM candidates c
      JOIN users u ON u.user_id = c.user_id
      LEFT JOIN candidate_skills cs ON cs.candidate_id = c.candidate_id
      LEFT JOIN skills s ON s.skill_id = cs.skill_id
      WHERE 1=1`;
    const params = [];
    let idx = 1;

    if (skill) {
      query += ` AND LOWER(s.skill_name) LIKE $${idx}`;
      params.push(`%${skill.toLowerCase()}%`);
      idx++;
    }
    if (location) {
      query += ` AND LOWER(c.location) LIKE $${idx}`;
      params.push(`%${location.toLowerCase()}%`);
      idx++;
    }
    query += ' GROUP BY c.candidate_id, u.full_name, u.email, c.location';

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

module.exports = { searchResumes, searchJobs, filterCandidates };
