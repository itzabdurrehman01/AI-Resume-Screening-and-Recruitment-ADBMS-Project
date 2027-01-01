"""Finds the dates of each job in the text of a resume.

server/utils/experienceDates.js follows the same rules. Both are tested with tests/resume-cases.json.
"""
import re
from calendar import monthrange
from datetime import date

MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
MONTH = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
    r"sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?"
)
YEAR = r"(?:19|20)\d{2}"
POINT = rf"(?:{MONTH}\s*,?\s*{YEAR}|(?:0?[1-9]|1[0-2])\s*/\s*{YEAR}|{YEAR}-(?:0[1-9]|1[0-2])|{YEAR})"
RANGE = re.compile(
    rf"(?<![\w/])({POINT}|{MONTH})\s*(?:-|\u2013|\u2014|\bto\b|\buntil\b)\s*"
    rf"({POINT}|present|current|now|today|ongoing)(?![\w/])",
    re.I | re.A,
)

ROLE = re.compile(r"\b(?:developer|engineer|analyst|manager|consultant|intern)s?\b", re.I)
DEGREE = re.compile(
    r"\b(?:bachelor|master'?s|master of|b\.?sc|b\.s|m\.?sc|m\.s|[bm]s in|b\.?tech|m\.?tech|ph\.?d|diploma)\b", re.I
)
SCHOOL = re.compile(r"\b(?:university|college|institute|school)\b", re.I)
BULLET = re.compile(r"^\s*[-*\u2022\u25cf\u25aa]")
STATED = re.compile(r"(\d{1,2})\+?\s*years?\s*(?:of\s*)?(?:[a-z]+\s+){0,2}(?:experience|exp)\b", re.I | re.A)

MAX_JOBS = 10
MAX_UNDATED = 5


def _read_point(text, fallback_year=None):
    lower = text.lower()
    year_match = re.search(YEAR, lower)
    year = int(year_match.group(0)) if year_match else fallback_year
    for number, name in enumerate(MONTHS, 1):
        if lower.startswith(name):
            return year, number
    numbered = re.match(r"(\d{1,2})\s*/", lower) or re.match(r"\d{4}-(\d{2})$", lower)
    return year, int(numbered.group(1)) if numbered else None


def find_date_range(line, today=None):
    match = RANGE.search(line)
    if not match:
        return None

    is_current = not re.search(r"\d", match.group(2))
    end_year, end_month = (None, None) if is_current else _read_point(match.group(2))
    start_year, start_month = _read_point(match.group(1), end_year)
    if not start_year:
        return None

    start = date(start_year, start_month or 1, 1)
    end = None
    if end_year:
        if end_month:
            end = date(end_year, end_month, monthrange(end_year, end_month)[1])
        else:
            # "2020 - 2022" counts as two years; "2022 - 2022" can only mean within that year.
            end = date(end_year, 1, 1) if end_year > start_year else date(end_year, 12, 31)

    if start > (today or date.today()) or (end and end < start):
        return None
    return {"start_date": start.isoformat(), "end_date": end.isoformat() if end else None, "is_current": is_current}


def find_jobs(text, today=None):
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    is_job = [len(line) > 5 and bool(ROLE.search(line)) and not DEGREE.search(line) for line in lines]
    ranges = [None if DEGREE.search(line) else find_date_range(line, today) for line in lines]
    used = set()
    dates = {}

    def take(job, source):
        if source in used or not ranges[source]:
            return False
        used.add(source)
        dates[job] = ranges[source]
        return True

    # Dates on the job's own line always belong to it.
    for i, job in enumerate(is_job):
        if job:
            take(i, i)

    def ends(i):
        return is_job[i] or any(kind.search(lines[i]) for kind in (BULLET, DEGREE, SCHOOL))

    def nearby(i):
        for step in (1, -1):
            for near in (i + step, i + 2 * step):
                if not 0 <= near < len(lines) or ends(near):
                    break
                yield near

    # Otherwise look at the two lines below it, then the two lines above it.
    # Another job, a bullet point or a school ends the search.
    for i, job in enumerate(is_job):
        if not job or i in dates or BULLET.match(lines[i]):
            continue
        for near in nearby(i):
            if take(i, near):
                break

    jobs = []
    undated = 0
    for i, line in enumerate(lines):
        if not is_job[i] or len(jobs) >= MAX_JOBS:
            continue
        if i not in dates:
            if undated >= MAX_UNDATED:
                continue
            undated += 1
        jobs.append({"line": line, **dates.get(i, {"start_date": None, "end_date": None, "is_current": False})})
    return jobs


def find_stated_years(text):
    """ "3 years of experience", used only when a resume has no job dates. """
    match = STATED.search(text)
    return int(match.group(1)) if match else None
