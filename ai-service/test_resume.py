import json
import unittest
from datetime import date
from pathlib import Path

from experience_dates import find_jobs, find_stated_years
from main import extract_skills

CASES = json.loads((Path(__file__).parent.parent / "tests" / "resume-cases.json").read_text(encoding="utf-8"))


class ResumeTest(unittest.TestCase):
    def test_skills(self):
        for case in CASES["skills"]:
            with self.subTest(case["text"]):
                found = {skill.lower() for skill in extract_skills(case["text"])}
                self.assertEqual(set(case["has"]) - found, set())
                self.assertEqual(set(case["not"]) & found, set())

    def test_jobs(self):
        today = date.fromisoformat(CASES["today"])
        for case in CASES["jobs"]:
            with self.subTest(case["name"]):
                jobs = find_jobs(case["text"], today)
                self.assertEqual([[j["start_date"], j["end_date"], j["is_current"]] for j in jobs], case["dates"])

    def test_stated_years(self):
        for case in CASES["stated"]:
            with self.subTest(case["text"]):
                self.assertEqual(find_stated_years(case["text"]), case["years"])


if __name__ == "__main__":
    unittest.main()
