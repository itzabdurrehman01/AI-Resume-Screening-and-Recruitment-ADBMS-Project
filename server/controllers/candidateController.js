const db = require('../config/db');

const updateProfile = async (req, res, next) => {
  try {
    const { phone, location, summary, fullName } = req.body;

    if (fullName) {
      await db.query('UPDATE users SET full_name = $1 WHERE user_id = $2', [fullName, req.user.user_id]);
    }

    const result = await db.query(
      `UPDATE candidates SET phone = COALESCE($1, phone), location = COALESCE($2, location),
        summary = COALESCE($3, summary)
       WHERE user_id = $4 RETURNING *`,
      [phone, location, summary, req.user.user_id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const getCandidateProfile = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT c.*, u.email, u.full_name,
        (SELECT json_agg(json_build_object('skill_name', s.skill_name, 'proficiency', cs.proficiency_level))
         FROM candidate_skills cs JOIN skills s ON s.skill_id = cs.skill_id WHERE cs.candidate_id = c.candidate_id) AS skills,
        (SELECT json_agg(e) FROM education e WHERE e.candidate_id = c.candidate_id) AS education,
        (SELECT json_agg(ex) FROM experience ex WHERE ex.candidate_id = c.candidate_id) AS experience
       FROM candidates c JOIN users u ON u.user_id = c.user_id
       WHERE c.candidate_id = $1 OR c.user_id = $2`,
      [req.params.id, req.user.user_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Candidate not found' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT c.*, u.email, u.full_name,
        (SELECT json_agg(json_build_object('skill_name', s.skill_name, 'proficiency', cs.proficiency_level))
         FROM candidate_skills cs JOIN skills s ON s.skill_id = cs.skill_id WHERE cs.candidate_id = c.candidate_id) AS skills,
        (SELECT json_agg(e ORDER BY e.end_year DESC NULLS LAST) FROM education e WHERE e.candidate_id = c.candidate_id) AS education,
        (SELECT json_agg(ex ORDER BY ex.start_date DESC NULLS LAST) FROM experience ex WHERE ex.candidate_id = c.candidate_id) AS experience
       FROM candidates c JOIN users u ON u.user_id = c.user_id
       WHERE c.user_id = $1`,
      [req.user.user_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Candidate profile not found' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
};

module.exports = { updateProfile, getCandidateProfile, getMyProfile };
