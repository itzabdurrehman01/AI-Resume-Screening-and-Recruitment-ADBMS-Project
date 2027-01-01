const path = require('path');
const fs = require('fs/promises');
const db = require('../config/db');
const { parseResume } = require('../services/aiService');
const { parseResumeFromFile, extractSkills } = require('../utils/parseResumeText');

function clampText(value, maxLen) {
  if (value == null) return null;
  const sanitized = String(value)
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')
    .trim();
  return sanitized.slice(0, maxLen) || null;
}

function cleanDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

// Keeps an end date only when it makes sense with the start date.
function cleanJobDates(exp) {
  const start = cleanDate(exp?.start_date);
  const end = start ? cleanDate(exp?.end_date) : null;
  if (!start || (end && end < start)) return { start_date: null, end_date: null, is_current: false };
  return { start_date: start, end_date: end, is_current: !end && exp?.is_current === true };
}

function normalizeParsedContent(raw) {
  const parsed = raw && typeof raw === 'object' ? raw : {};

  const skills = Array.isArray(parsed.skills)
    ? [...new Set(
      parsed.skills
        .map((s) => clampText(s, 100))
        .filter(Boolean)
    )]
    : [];

  const derivedSkills = skills.length === 0 && parsed?.raw_text
    ? extractSkills(parsed.raw_text)
    : [];

  const education = Array.isArray(parsed.education)
    ? parsed.education.map((edu) => ({
      institution: clampText(edu?.institution, 200) || 'Unknown',
      degree: clampText(edu?.degree, 100),
      field: clampText(edu?.field, 100),
      year: Number.isInteger(Number(edu?.year)) ? Number(edu.year) : null,
    }))
    : [];

  const experience = Array.isArray(parsed.experience)
    ? parsed.experience.map((exp) => ({
      company: clampText(exp?.company, 200) || 'Unknown',
      title: clampText(exp?.title || exp?.role, 150) || 'Unknown Role',
      description: clampText(exp?.description, 5000),
      ...cleanJobDates(exp),
    }))
    : [];

  return {
    ...parsed,
    skills: skills.length ? skills : derivedSkills,
    education,
    experience,
    raw_text: clampText(parsed.raw_text, 5000) || '',
    parsing_meta: parsed.parsing_meta && typeof parsed.parsing_meta === 'object' ? parsed.parsing_meta : undefined,
  };
}

function buildParsingMeta(parsedContent, source) {
  const skillsCount = parsedContent.skills?.length || 0;
  const educationCount = parsedContent.education?.length || 0;
  const experienceCount = parsedContent.experience?.length || 0;
  const rawLen = parsedContent.raw_text?.length || 0;

  const quality = Math.min(
    1,
    (skillsCount * 0.1) + (educationCount * 0.12) + (experienceCount * 0.12) + (Math.min(rawLen, 2000) / 2000) * 0.35
  );

  const base = source === 'ai' ? 0.55 : source === 'manual' ? 0.7 : 0.45;
  const confidence = Math.min(0.98, Number((base + quality * 0.4).toFixed(2)));

  return {
    source,
    confidence,
    extracted_at: new Date().toISOString(),
  };
}

async function syncCandidateProfileFromParsed(client, candidateId, parsedContent) {
  await client.query('DELETE FROM candidate_skills WHERE candidate_id = $1', [candidateId]);

  if (parsedContent.skills?.length) {
    for (const skillName of parsedContent.skills) {
      const skillRes = await client.query(
        `INSERT INTO skills (skill_name) VALUES ($1)
         ON CONFLICT (skill_name) DO UPDATE SET skill_name = EXCLUDED.skill_name
         RETURNING skill_id`,
        [skillName]
      );
      await client.query(
        `INSERT INTO candidate_skills (candidate_id, skill_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [candidateId, skillRes.rows[0].skill_id]
      );
    }
  }

  await client.query('DELETE FROM education WHERE candidate_id = $1', [candidateId]);
  await client.query('DELETE FROM experience WHERE candidate_id = $1', [candidateId]);

  if (parsedContent.education?.length) {
    for (const edu of parsedContent.education) {
      await client.query(
        `INSERT INTO education (candidate_id, institution, degree, field_of_study, end_year)
         VALUES ($1, $2, $3, $4, $5)`,
        [candidateId, edu.institution, edu.degree, edu.field, edu.year]
      );
    }
  }

  if (parsedContent.experience?.length) {
    for (const exp of parsedContent.experience) {
      await client.query(
        `INSERT INTO experience (candidate_id, company_name, job_title, description, start_date, end_date, is_current)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [candidateId, exp.company, exp.title, exp.description, exp.start_date, exp.end_date, exp.is_current]
      );
    }
  }

  // Persist contact/location if present in parsed content
  try {
    const updates = [];
    const params = [];
    if (parsedContent.phone) {
      updates.push(`phone = $${params.length + 1}`);
      params.push(clampText(parsedContent.phone, 40));
    }
    if (parsedContent.location) {
      updates.push(`location = $${params.length + 1}`);
      params.push(clampText(parsedContent.location, 150));
    }
    if (updates.length) {
      // candidate_id param
      params.push(candidateId);
      await client.query(
        `UPDATE candidates SET ${updates.join(', ')}, updated_at = NOW() WHERE candidate_id = $${params.length}`,
        params
      );
    }
  } catch (err) {
    console.warn('Failed to update candidate contact details from parsed resume:', err.message);
  }
}

async function clearCandidateProfile(client, candidateId) {
  await client.query('DELETE FROM candidate_skills WHERE candidate_id = $1', [candidateId]);
  await client.query('DELETE FROM education WHERE candidate_id = $1', [candidateId]);
  await client.query('DELETE FROM experience WHERE candidate_id = $1', [candidateId]);
}

const uploadResume = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const candidateResult = await db.query(
      'SELECT candidate_id FROM candidates WHERE user_id = $1',
      [req.user.user_id]
    );
    if (!candidateResult.rows[0]) {
      return res.status(403).json({ error: 'Candidate profile required' });
    }

    const candidateId = candidateResult.rows[0].candidate_id;
    const filePath = path.resolve(process.cwd(), req.file.path);

    let parsedContent = {};
    let parseSource = 'ai';
    try {
      parsedContent = await parseResume(filePath);
      if (!parsedContent?.skills?.length && !parsedContent?.raw_text) {
        throw new Error('Empty AI response');
      }
    } catch (aiErr) {
      console.warn('AI parsing unavailable, using local parser:', aiErr.message);
      parseSource = 'local_fallback';
      try {
        parsedContent = await parseResumeFromFile(filePath);
      } catch (parseErr) {
        parsedContent = { skills: [], experience: [], education: [], raw_text: '' };
      }
    }

    parsedContent = normalizeParsedContent(parsedContent);
    parsedContent.parsing_meta = buildParsingMeta(parsedContent, parseSource);

    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      await client.query(
        'UPDATE resumes SET is_active = FALSE WHERE candidate_id = $1',
        [candidateId]
      );

      const resumeResult = await client.query(
        `INSERT INTO resumes (candidate_id, file_name, file_path, file_type, file_size, parsed_content)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          candidateId,
          req.file.originalname,
          req.file.path,
          req.file.mimetype,
          req.file.size,
          parsedContent,
        ]
      );

      await client.query('COMMIT');

      // Keep resume storage resilient: enrichment failures should not lose uploaded files.
      const enrichClient = await db.getClient();
      try {
        await enrichClient.query('BEGIN');

        await syncCandidateProfileFromParsed(enrichClient, candidateId, parsedContent);

        await enrichClient.query('COMMIT');
      } catch (enrichErr) {
        await enrichClient.query('ROLLBACK');
        console.warn('Resume enrichment partially failed:', enrichErr.message);
      } finally {
        enrichClient.release();
      }

      res.status(201).json({
        message: 'Resume uploaded and parsed',
        resume: resumeResult.rows[0],
        parsed: parsedContent,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
};

const getMyResumes = async (req, res, next) => {
  try {
    const candidateResult = await db.query(
      'SELECT candidate_id FROM candidates WHERE user_id = $1',
      [req.user.user_id]
    );
    if (!candidateResult.rows[0]) {
      return res.json([]);
    }
    const result = await db.query(
      `SELECT resume_id, file_name, file_path, file_type, file_size, parsed_content, uploaded_at, is_active
       FROM resumes WHERE candidate_id = $1 ORDER BY uploaded_at DESC`,
      [candidateResult.rows[0].candidate_id]
    );
    res.json(result.rows);
  } catch (err) {
    next(err);
  }
};

const updateMyResumeParsed = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { id } = req.params;
    const { skills, education, experience, raw_text } = req.body || {};

    const candidateResult = await client.query(
      'SELECT candidate_id FROM candidates WHERE user_id = $1',
      [req.user.user_id]
    );
    if (!candidateResult.rows[0]) {
      return res.status(403).json({ error: 'Candidate profile required' });
    }
    const candidateId = candidateResult.rows[0].candidate_id;

    const resumeResult = await client.query(
      `SELECT resume_id, parsed_content FROM resumes
       WHERE resume_id = $1 AND candidate_id = $2`,
      [id, candidateId]
    );
    if (!resumeResult.rows[0]) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    const existing = resumeResult.rows[0].parsed_content || {};
    const merged = {
      ...existing,
      ...(skills !== undefined ? { skills } : {}),
      ...(education !== undefined ? { education } : {}),
      ...(experience !== undefined ? { experience } : {}),
      ...(raw_text !== undefined ? { raw_text } : {}),
    };
    const normalized = normalizeParsedContent(merged);
    normalized.parsing_meta = buildParsingMeta(normalized, 'manual');

    await client.query('BEGIN');

    const updated = await client.query(
      `UPDATE resumes
       SET parsed_content = $1
       WHERE resume_id = $2 AND candidate_id = $3
       RETURNING resume_id, parsed_content, uploaded_at, file_name, is_active`,
      [normalized, id, candidateId]
    );

    await syncCandidateProfileFromParsed(client, candidateId, normalized);

    await client.query('COMMIT');

    res.json({
      message: 'Parsed resume data updated',
      resume: updated.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
};

const deleteMyResume = async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { id } = req.params;

    const candidateResult = await client.query(
      'SELECT candidate_id FROM candidates WHERE user_id = $1',
      [req.user.user_id]
    );
    if (!candidateResult.rows[0]) {
      return res.status(403).json({ error: 'Candidate profile required' });
    }
    const candidateId = candidateResult.rows[0].candidate_id;

    const resumeResult = await client.query(
      `SELECT resume_id, file_path FROM resumes
       WHERE resume_id = $1 AND candidate_id = $2`,
      [id, candidateId]
    );
    if (!resumeResult.rows[0]) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    const resume = resumeResult.rows[0];

    const fallbackResume = await client.query(
      `SELECT resume_id, parsed_content
       FROM resumes
       WHERE candidate_id = $1 AND resume_id <> $2
       ORDER BY uploaded_at DESC
       LIMIT 1`,
      [candidateId, id]
    );

    await client.query('BEGIN');
    await client.query(
      'UPDATE applications SET resume_id = NULL WHERE resume_id = $1',
      [id]
    );
    await client.query(
      'DELETE FROM resumes WHERE resume_id = $1 AND candidate_id = $2',
      [id, candidateId]
    );

    await client.query('UPDATE resumes SET is_active = FALSE WHERE candidate_id = $1', [candidateId]);

    if (fallbackResume.rows[0]) {
      const parsedContent = normalizeParsedContent(fallbackResume.rows[0].parsed_content || {});
      await client.query(
        'UPDATE resumes SET is_active = TRUE WHERE resume_id = $1 AND candidate_id = $2',
        [fallbackResume.rows[0].resume_id, candidateId]
      );
      await syncCandidateProfileFromParsed(client, candidateId, parsedContent);
    } else {
      await clearCandidateProfile(client, candidateId);
    }

    await client.query('COMMIT');

    if (resume.file_path) {
      const fullPath = path.resolve(process.cwd(), resume.file_path);
      await fs.unlink(fullPath).catch((err) => {
        if (err.code !== 'ENOENT') {
          console.warn('Failed to remove resume file:', err.message);
        }
      });
    }

    res.json({ message: 'Resume removed successfully' });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
};

module.exports = { uploadResume, getMyResumes, updateMyResumeParsed, deleteMyResume };
