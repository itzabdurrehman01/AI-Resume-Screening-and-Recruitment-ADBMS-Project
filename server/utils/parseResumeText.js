const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const SKILL_KEYWORDS = [
  'python', 'javascript', 'java', 'react', 'node.js', 'nodejs', 'express',
  'postgresql', 'sql', 'mysql', 'mongodb', 'machine learning', 'html', 'css',
  'typescript', 'angular', 'vue', 'flask', 'django', 'fastapi', 'git',
  'c++', 'c#', 'aws', 'azure', 'docker', 'kubernetes', 'pandas', 'numpy',
  'power bi', 'tableau', 'tensorflow', 'pytorch', 'redis', 'graphql',
];

function extractSkills(text) {
  const lower = text.toLowerCase();
  const found = new Set();
  for (const skill of SKILL_KEYWORDS) {
    if (lower.includes(skill)) {
      found.add(skill === 'node.js' ? 'Node.js' : skill.charAt(0).toUpperCase() + skill.slice(1));
    }
  }
  return [...found];
}

function extractExperience(text) {
  const items = [];
  const yearsMatch = text.match(/(\d+)\+?\s*years?\s*(?:of\s*)?(?:experience|exp)/i);
  const totalYears = yearsMatch ? parseInt(yearsMatch[1], 10) : 0;

  for (const line of text.split('\n')) {
    if (/developer|engineer|analyst|manager|consultant|intern/i.test(line) && line.trim().length > 5) {
      items.push({
        title: line.trim().slice(0, 80),
        company: 'From resume',
        description: line.trim().slice(0, 200),
        years: totalYears,
      });
      if (items.length >= 5) break;
    }
  }
  return items;
}

function extractEducation(text) {
  const items = [];
  for (const line of text.split('\n')) {
    if (/university|college|institute|bsc|b\.s|m\.s|bachelor|master|phd/i.test(line) && line.trim().length > 5) {
      const yearMatch = line.match(/\b(19|20)\d{2}\b/);
      items.push({
        institution: line.trim().slice(0, 100),
        degree: null,
        field: null,
        year: yearMatch ? parseInt(yearMatch[0], 10) : null,
      });
      if (items.length >= 5) break;
    }
  }
  return items;
}

async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (ext === '.txt') {
      return fs.readFileSync(filePath, { encoding: 'utf8' });
    }

    if (ext === '.pdf') {
      const data = await pdfParse(fs.readFileSync(filePath));
      return data?.text || '';
    }

    if (ext === '.docx') {
      const data = await mammoth.extractRawText({ path: filePath });
      return data?.value || '';
    }

    // .doc parsing is unreliable without external conversion tools.
    return '';
  } catch {
    return '';
  }
}

async function parseResumeFromFile(filePath) {
  const text = await extractTextFromFile(filePath);

  if (!text.trim()) {
    return {
      skills: [],
      education: [],
      experience: [],
      total_experience: 'Not specified',
      raw_text: '',
    };
  }

  const skills = extractSkills(text);
  const experience = extractExperience(text);
  const education = extractEducation(text);
  const yearsMatch = text.match(/(\d+)\+?\s*years?/i);

  return {
    skills,
    education,
    experience,
    total_experience: yearsMatch ? `${yearsMatch[1]} years` : 'Not specified',
    raw_text: text.slice(0, 5000),
  };
}

module.exports = { parseResumeFromFile, extractSkills };
