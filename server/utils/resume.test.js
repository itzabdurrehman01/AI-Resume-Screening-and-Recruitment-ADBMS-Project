const test = require('node:test');
const assert = require('node:assert');
const cases = require('../../tests/resume-cases.json');
const { extractSkills } = require('./parseResumeText');
const { findJobs, findStatedYears } = require('./experienceDates');

for (const c of cases.skills) {
  test(`skills: ${c.text}`, () => {
    const found = extractSkills(c.text).map((s) => s.toLowerCase());
    for (const skill of c.has) assert.ok(found.includes(skill), `${skill} is missing`);
    for (const skill of c.not) assert.ok(!found.includes(skill), `${skill} should not be found`);
  });
}

for (const c of cases.jobs) {
  test(`jobs: ${c.name}`, () => {
    const jobs = findJobs(c.text, new Date(cases.today));
    assert.deepStrictEqual(jobs.map((j) => [j.start_date, j.end_date, j.is_current]), c.dates);
  });
}

for (const c of cases.stated) {
  test(`stated years: ${c.text}`, () => assert.strictEqual(findStatedYears(c.text), c.years));
}
