// Finds the dates of each job in the text of a resume.
// ai-service/experience_dates.py follows the same rules. Both are tested with tests/resume-cases.json.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const YEAR = '(?:19|20)\\d{2}';
const POINT = `(?:${MONTH}\\s*,?\\s*${YEAR}|(?:0?[1-9]|1[0-2])\\s*/\\s*${YEAR}|${YEAR}-(?:0[1-9]|1[0-2])|${YEAR})`;
const RANGE = new RegExp(
  `(?<![\\w/])(${POINT}|${MONTH})\\s*(?:-|\\u2013|\\u2014|\\bto\\b|\\buntil\\b)\\s*(${POINT}|present|current|now|today|ongoing)(?![\\w/])`,
  'i'
);

const ROLE = /\b(?:developer|engineer|analyst|manager|consultant|intern)s?\b/i;
const DEGREE = /\b(?:bachelor|master'?s|master of|b\.?sc|b\.s|m\.?sc|m\.s|[bm]s in|b\.?tech|m\.?tech|ph\.?d|diploma)\b/i;
const SCHOOL = /\b(?:university|college|institute|school)\b/i;
const BULLET = /^\s*[-*\u2022\u25cf\u25aa]/;
const STATED = /(\d{1,2})\+?\s*years?\s*(?:of\s*)?(?:[a-z]+\s+){0,2}(?:experience|exp)\b/i;

const MAX_JOBS = 10;
const MAX_UNDATED = 5;

function readPoint(text, fallbackYear) {
  const lower = text.toLowerCase();
  const yearMatch = lower.match(/(?:19|20)\d{2}/);
  const year = yearMatch ? Number(yearMatch[0]) : fallbackYear;
  const named = MONTHS.findIndex((m) => lower.startsWith(m));
  if (named >= 0) return { year, month: named + 1 };
  const numbered = lower.match(/^(\d{1,2})\s*\//) || lower.match(/^\d{4}-(\d{2})$/);
  return { year, month: numbered ? Number(numbered[1]) : null };
}

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

function findDateRange(line, today = new Date()) {
  const match = line.match(RANGE);
  if (!match) return null;

  const isCurrent = !/\d/.test(match[2]);
  const end = isCurrent ? null : readPoint(match[2]);
  const start = readPoint(match[1], end?.year);
  if (!start.year) return null;

  const startDate = `${start.year}-${pad(start.month || 1)}-01`;
  let endDate = null;
  if (end) {
    if (end.month) endDate = `${end.year}-${pad(end.month)}-${lastDay(end.year, end.month)}`;
    // "2020 - 2022" counts as two years; "2022 - 2022" can only mean within that year.
    else endDate = end.year > start.year ? `${end.year}-01-01` : `${end.year}-12-31`;
  }

  const now = today.toISOString().slice(0, 10);
  if (startDate > now || (endDate && endDate < startDate)) return null;
  return { start_date: startDate, end_date: endDate, is_current: isCurrent };
}

function findJobs(text, today = new Date()) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const isJob = lines.map((line) => line.length > 5 && ROLE.test(line) && !DEGREE.test(line));
  const ranges = lines.map((line) => (DEGREE.test(line) ? null : findDateRange(line, today)));
  const used = new Set();
  const dates = new Map();

  const take = (job, from) => {
    if (used.has(from) || !ranges[from]) return false;
    used.add(from);
    dates.set(job, ranges[from]);
    return true;
  };

  // Dates on the job's own line always belong to it.
  isJob.forEach((job, i) => { if (job) take(i, i); });

  // Otherwise look at the two lines below it, then the two lines above it.
  // Another job, a bullet point or a school ends the search.
  const ends = (i) => isJob[i] || [BULLET, DEGREE, SCHOOL].some((kind) => kind.test(lines[i]));
  isJob.forEach((job, i) => {
    if (!job || dates.has(i) || BULLET.test(lines[i])) return;
    for (const step of [1, -1]) {
      for (let near = i + step; Math.abs(near - i) <= 2 && lines[near] && !ends(near); near += step) {
        if (take(i, near)) return;
      }
    }
  });

  const jobs = [];
  let undated = 0;
  lines.forEach((line, i) => {
    if (!isJob[i] || jobs.length >= MAX_JOBS) return;
    if (!dates.has(i)) {
      if (undated >= MAX_UNDATED) return;
      undated += 1;
    }
    jobs.push({ line, ...(dates.get(i) || { start_date: null, end_date: null, is_current: false }) });
  });
  return jobs;
}

// "3 years of experience", used only when a resume has no job dates.
function findStatedYears(text) {
  const match = text.match(STATED);
  return match ? Number(match[1]) : null;
}

module.exports = { findDateRange, findJobs, findStatedYears };
