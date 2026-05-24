/**
 * Smoke test for core API flows. Run: node scripts/testApi.mjs
 */
const BASE = 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`${res.status} ${path}: ${data.error || text}`);
  return data;
}

async function main() {
  console.log('1. Health check...');
  await request('/health');

  const suffix = Date.now();
  console.log('2. Register candidate...');
  const cand = await request('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `cand_${suffix}@test.com`,
      password: 'Test123!',
      fullName: 'Test Candidate',
      role: 'candidate',
    }),
  });

  console.log('3. Register HR...');
  const hr = await request('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `hr_${suffix}@test.com`,
      password: 'Test123!',
      fullName: 'Test HR',
      role: 'hr',
    }),
  });

  console.log('4. Create job...');
  const job = await request('/jobs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hr.token}`,
    },
    body: JSON.stringify({
      title: 'Full Stack Dev',
      description: 'React and Node developer needed',
      department: 'IT',
      requiredSkills: ['Python', 'React', 'PostgreSQL'],
      minExperienceYears: 1,
    }),
  });

  console.log('5. Upload resume...');
  const fs = await import('fs');
  const path = await import('path');
  const { fileURLToPath } = await import('url');
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const resumePath = path.join(dir, '../uploads/test-resume.txt');
  const fileBuf = fs.readFileSync(resumePath);
  const form = new FormData();
  form.append('resume', new Blob([fileBuf], { type: 'text/plain' }), 'test-resume.txt');

  const uploadRes = await fetch(`${BASE}/resumes/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cand.token}` },
    body: form,
  });
  const upload = await uploadRes.json();
  if (!uploadRes.ok) throw new Error(upload.error);

  console.log('   Skills:', upload.parsed?.skills?.join(', ') || 'none');

  console.log('6. Apply to job...');
  const app = await request('/applications', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cand.token}`,
    },
    body: JSON.stringify({
      jobId: job.job_id,
      resumeId: upload.resume.resume_id,
    }),
  });

  console.log('   Score:', app.score?.overall_score, '%');
  console.log('\nAll tests passed!');
}

main().catch((err) => {
  console.error('\nTest failed:', err.message);
  process.exit(1);
});
